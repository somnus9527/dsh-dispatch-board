/**
 * 记忆体检 orchestration engine.
 *
 * Owns connection CRUD/probing, the read-only audit pipeline, run locks,
 * cancellation/recovery, proposal actions and the Host-alive scheduler. It
 * never opens a port or starts a service; everything lives inside the
 * dispatch-board Host plugin.
 */
import { randomUUID } from 'node:crypto'
import {
  OVMEM_PRODUCT_ZH, buildClaimPairs, capabilityRows, connectionWarning, normalizeModelRef,
  validateConnectionInput, validateGoldenInput, validateSettingsPatch, isPlaceholderContent,
  OVMEM_DEFAULT_SETTINGS, buildCanonicalDraftPrompt, parseCanonicalDraftOutput, canonicalMetadataForFinding,
  claimPairKey, proposalFindingIds,
} from './ovmem.js'
import { OvmemError } from './ovmem-store.js'
import { createOvmemAdapter } from './ovmem-adapter.js'
import {
  buildSnapshotMeta, collectIncrementalSnapshotItems, collectSnapshotItems, duplicateFindings, extractAllClaims, finalizeStageFindings,
  judgeClaimPairs, recallStage, resurrectionStage, sha256Text, staleFindings, structuralStage, supersededFindings, summarizeFindings, valueStage,
} from './ovmem-audit.js'
import { createOvmemExecutor } from './ovmem-exec.js'
import { createOpenAiEmbeddingClient, findSemanticPairs } from './ovmem-embedding.js'

function errorMessage(error) { return String(error?.message ?? error ?? 'unknown error') }
function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function isAbort(error) { return error?.name === 'AbortError' || error?.code === 'ABORT_ERR' || error?.code === 'aborted' || error?.name === 'OvmemAbort' }

async function mapLimit(items, limit, worker) {
  let next = 0
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const at = next++
      await worker(items[at], at)
    }
  })
  await Promise.all(runners)
}

/**
 * Evidence entries a finding was built from. Only entries with both a URI and
 * the audited hash can be verified; `resurrect-suspect` deliberately points
 * b at an archived tombstone, so only its live side (`a`) counts.
 */
function findingEvidenceRefs(finding) {
  const refs = []
  const seen = new Set()
  const add = (entry) => {
    if (!isRecord(entry)) return
    const uri = typeof entry.uri === 'string' ? entry.uri : ''
    const hash = typeof entry.hash === 'string' ? entry.hash : ''
    if (uri.length === 0 || hash.length === 0 || seen.has(uri)) return
    seen.add(uri)
    refs.push({ uri, hash })
  }
  const evidence = isRecord(finding?.evidence) ? finding.evidence : {}
  add(evidence.a)
  if (finding?.type !== 'resurrect-suspect') add(evidence.b)
  return refs
}

function freshnessOf(refs, current) {
  const changed = []
  const missing = []
  for (const ref of refs) {
    const now = current.get(ref.uri)
    if (now === undefined) continue
    if (now.error) missing.push(ref.uri)
    else if (now.hash !== ref.hash) changed.push(ref.uri)
  }
  return { stale: changed.length + missing.length > 0, changed, missing }
}

function publicConnection(connection, store) {
  if (!connection) return null
  const copy = JSON.parse(JSON.stringify(connection))
  delete copy.apiKey
  delete copy.secret
  return {
    ...copy,
    hasSecret: store.hasSecret(connection.id),
    warning: connectionWarning(connection),
  }
}

function summarizeRun(run) {
  if (!run) return null
  const copy = JSON.parse(JSON.stringify(run))
  if (copy.report && Array.isArray(copy.report.findings)) {
    // Findings live in ovmem_findings; keep only the report summary.
    delete copy.report.findings
  }
  return copy
}

function summarizeItem(item) {
  return {
    uri: item.uri, type: item.type, title: item.title, size: item.size ?? 0, mtime: item.mtime ?? null,
    tokens: item.tokens ?? 0, rawHash: item.rawHash ?? '', normHash: item.normHash ?? '',
    fields: item.fields ?? {}, fieldsError: item.fieldsError ?? '', readError: item.readError ?? '',
    truncated: item.truncated === true, preview: String(item.body ?? '').slice(0, 600), value: item.value ?? null,
  }
}

export function createOvmemEngine(deps) {
  const store = deps.store
  const log = deps.log ?? (() => {})
  const now = deps.now ?? (() => Date.now())
  const sleep = deps.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const getLlm = deps.getLlm ?? (() => null)
  const getFetchImpl = deps.getFetchImpl ?? (() => globalThis.fetch)
  const getExecImpl = deps.getExecImpl ?? (() => undefined)
  const getEmbeddingFetchImpl = deps.getEmbeddingFetchImpl ?? (() => globalThis.fetch)
  const pollIntervalMs = deps.pollIntervalMs ?? 1500
  const maxPollMs = deps.maxPollMs ?? 10 * 60 * 1000
  const activeRuns = new Map() // connectionId -> { runId, controller }
  const runPromises = new Map() // runId -> Promise
  const batchRunning = new Set()
  let readyDone = false
  let closing = false
  let schedulerTimer = null
  let schedulerCatchup = true
  let lastSchedulerTick = 0

  function adapterFor(connection) {
    const secret = store.resolveSecret(connection)
    if (connection.authMode !== 'dev' && secret.length === 0) throw new OvmemError('missing-secret', '该连接没有可用的 API key 引用（可能环境变量为空或密钥已删除）', 400)
    const settings = store.getSettings(connection.id)
    return createOvmemAdapter({
      connection, secret,
      fetchImpl: getFetchImpl(connection),
      execImpl: getExecImpl(connection),
      sleep, log: (message) => log(message),
      maxConcurrent: settings.maxConcurrentRequests,
      maxRetries: settings.maxRetries,
    })
  }

  function pruneSnapshots(connectionId, currentSnapshotId, settings) {
    try {
      const all = store.listSnapshots(connectionId, 1000)
      const keepCount = Math.max(1, Number(settings.snapshotRetentionCount ?? 10))
      const keepDays = Math.max(1, Number(settings.snapshotRetentionDays ?? 30))
      const cutoff = now() - keepDays * 86400000
      let removed = 0
      all.forEach((snapshot, index) => {
        if (snapshot.id === currentSnapshotId) return
        const keep = index < keepCount && Number(snapshot.createdAt ?? 0) >= cutoff
        if (keep) return
        if (snapshot.artifact?.id) store.deleteArtifact(snapshot.artifact.id, connectionId)
        store.deleteSnapshot(snapshot.id)
        removed += 1
      })
      return removed
    } catch (error) {
      log(`ovmem snapshot prune failed: ${errorMessage(error)}`)
      return 0
    }
  }

  const executor = createOvmemExecutor({
    store,
    getAdapter: async (connection) => adapterFor(connection),
    log,
    now, sleep, pollIntervalMs, maxPollMs,
  })

  // -- readiness / recovery ------------------------------------------------
  function ready() {
    if (readyDone) return
    readyDone = true
    try {
      for (const run of store.listActiveRuns()) {
        const next = { ...run, status: 'interrupted', finishedAt: now(), error: 'Host 重启或上次运行中断，未完成的体检已标记 interrupted，可重新发起。', currentStage: run.currentStage ?? null }
        if (Array.isArray(next.stages)) next.stages = next.stages.map(stage => stage.status === 'running' ? { ...stage, status: 'interrupted' } : stage)
        store.saveRun(next)
        try { store.appendEvent(run.id, { type: 'run', status: 'interrupted', message: next.error }, now()) } catch { /* ignore */ }
      }
      for (const connection of store.listConnections()) {
        for (const proposal of store.listProposals(connection.id)) {
          if (proposal.status === 'executing') {
            store.saveProposal({ ...proposal, status: 'failed', errors: [...(proposal.errors ?? []), 'Host 重启中断执行；请核对 OV 实际状态后选择回滚或重新体检'], updatedAt: now() })
          } else if (proposal.status === 'approved') {
            store.saveProposal({ ...proposal, status: 'proposed', approvedAt: undefined, updatedAt: now() })
          }
        }
        // Older versions left findings accepted when a proposal failed before
        // touching OV. Nothing happened, so put them back to open unless a
        // newer active proposal already owns them; freshness decides the rest.
        const proposals = store.listProposals(connection.id)
        const activeFindings = new Set()
        for (const proposal of proposals) {
          if (!['proposed', 'approved', 'executing', 'applied'].includes(proposal.status)) continue
          for (const findingId of proposalFindingIds(proposal)) activeFindings.add(findingId)
        }
        for (const proposal of proposals) {
          if (proposal.status !== 'failed' || proposal.rollbackAvailable === true) continue
          const findingIds = proposalFindingIds(proposal)
          if (findingIds.length === 0) continue
          for (const findingId of findingIds) {
            if (activeFindings.has(findingId)) continue
            const finding = store.getFinding(findingId)
            if (!finding || finding.connectionId !== connection.id || finding.status !== 'accepted') continue
            store.updateFinding(findingId, { status: 'open', resolution: undefined, proposalId: undefined, changeId: undefined }, now())
          }
          // A pre-mutation failure is history, not a live proposal: stop
          // attaching it to findings and keep it out of the pending cards.
          store.saveProposal({ ...proposal, findingIds: [], findingId: undefined, updatedAt: now() })
        }
      }
    } catch (error) {
      log(`ovmem recovery failed: ${errorMessage(error)}`)
    }
  }

  // -- connections ---------------------------------------------------------
  function listConnections() {
    ready()
    return store.listConnections().map(connection => ({
      ...publicConnection(connection, store),
      pendingFindings: store.countOpenFindings(connection.id),
      capabilities: capabilityRows(connection.probe ?? null),
    }))
  }

  function getConnectionPublic(id) {
    const connection = store.getConnection(id)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    return {
      ...publicConnection(connection, store),
      pendingFindings: store.countOpenFindings(id),
      capabilities: capabilityRows(connection.probe ?? null),
    }
  }

  function saveConnection(input) {
    ready()
    const existingId = typeof input?.id === 'string' && input.id.length > 0 ? input.id : undefined
    const existing = existingId ? store.getConnection(existingId) : undefined
    if (existingId && !existing) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const validated = validateConnectionInput(input, existing, now())
    if (!validated.ok) throw new OvmemError('bad-connection', validated.error ?? '连接参数不合法', 400)
    const connection = validated.connection
    const id = existing?.id ?? `conn_${randomUUID()}`
    connection.id = id
    if (validated.apiKey !== undefined) {
      store.setSecret(id, validated.apiKey)
      connection.authRef = `store:${id}`
    } else if (connection.authMode === 'dev') {
      store.removeSecret(id)
      connection.authRef = ''
    } else if (connection.authRef === 'store:pending') {
      connection.authRef = `store:${id}`
    }
    const changedEndpoint = existing !== undefined && (existing.endpoint !== connection.endpoint || existing.kind !== connection.kind || existing.authMode !== connection.authMode || existing.authRef !== connection.authRef)
    const changedScope = existing !== undefined && JSON.stringify(existing.scopeRoots ?? []) !== JSON.stringify(connection.scopeRoots ?? [])
    if (existing === undefined || changedEndpoint || changedScope || validated.apiKey !== undefined) {
      connection.probe = null
      if (existing === undefined) connection.scopeRoots = connection.scopeRoots ?? []
    } else {
      connection.probe = existing.probe ?? null
      connection.scopeRoots = Array.isArray(connection.scopeRoots) && connection.scopeRoots.length > 0
        ? connection.scopeRoots
        : (existing.scopeRoots?.length ? existing.scopeRoots : connection.scopeRoots)
    }
    store.saveConnection(connection)
    return getConnectionPublic(id)
  }

  async function probeConnection(id) {
    ready()
    const connection = store.getConnection(id)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    let adapter
    try { adapter = adapterFor(connection) } catch (error) {
      // dev mode without secret can still probe; missing secret is a real error.
      throw error
    }
    let probe
    try { probe = await adapter.probe() } catch (error) {
      probe = { at: now(), healthy: false, errors: { probe: { code: error?.code ?? 'error', message: errorMessage(error).slice(0, 500) } }, warnings: connectionWarning(connection) ? [connectionWarning(connection)] : [] }
    }
    const scopeRoots = Array.isArray(probe.scopeRoots) && probe.scopeRoots.length > 0 ? probe.scopeRoots : (connection.scopeRoots ?? [])
    const next = { ...connection, probe, scopeRoots, updatedAt: now() }
    store.saveConnection(next)
    return { connection: getConnectionPublic(id), probe }
  }

  function deleteConnection(id) {
    ready()
    if (activeRuns.has(id) || executor.isRunning(id) || batchRunning.has(id)) throw new OvmemError('busy', '该连接有任务正在执行，不能删除', 409)
    if (!store.getConnection(id)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    store.deleteConnection(id)
    return { deleted: id }
  }

  // -- settings / golden / proposals --------------------------------------
  function saveSettings(connectionId, patch, expectedRev) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const { embeddingApiKey, ...rest } = isRecord(patch) ? patch : {}
    const check = validateSettingsPatch(rest)
    if (!check.ok) throw new OvmemError('bad-settings', check.error ?? '设置不合法', 400)
    if (typeof embeddingApiKey === 'string' && embeddingApiKey.trim().length > 0) store.setEmbeddingSecret(connectionId, embeddingApiKey.trim())
    const current = store.getSettings(connectionId)
    const merged = { ...current, ...rest }
    if (merged.embeddingEnabled === true) {
      const embedding = isRecord(merged.embedding) ? merged.embedding : {}
      if (typeof embedding.baseUrl !== 'string' || embedding.baseUrl.trim().length === 0 || typeof embedding.model !== 'string' || embedding.model.trim().length === 0) {
        throw new OvmemError('bad-settings', '启用 embedding 聚类需要配置 baseUrl 与 model', 400)
      }
      const envName = String(embedding.apiKeyEnv ?? '').trim().replace(/^env:/, '')
      const hasKey = store.hasEmbeddingSecret(connectionId) || envName.length > 0
      if (!hasKey) throw new OvmemError('bad-settings', '启用 embedding 聚类需要配置 API key（Host 侧保存）或 apiKeyEnv', 400)
    }
    const next = store.saveSettings(connectionId, rest, expectedRev)
    return next
  }

  function saveGolden(connectionId, input) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const validated = validateGoldenInput(input, now())
    if (!validated.ok) throw new OvmemError('bad-golden', validated.error ?? 'golden 查询不合法', 400)
    const query = validated.query
    const existing = query.id ? store.getGolden(query.id) : undefined
    if (existing && existing.connectionId !== connectionId) throw new OvmemError('golden-not-found', '该 golden 查询不存在', 404)
    const id = existing?.id ?? `g_${randomUUID()}`
    const record = { ...query, id, connectionId, createdAt: existing?.createdAt ?? now(), updatedAt: now() }
    store.saveGolden(record)
    return record
  }

  function deleteGolden(connectionId, id) {
    ready()
    if (!store.deleteGolden(id, connectionId)) throw new OvmemError('golden-not-found', '该 golden 查询不存在', 404)
    return { deleted: id }
  }

  function createProposal(connectionId, findingId, patch) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    return executor.createProposal(connectionId, findingId, patch ?? {})
  }

  /**
   * Compare pending findings / proposed proposals with the live OpenViking
   * content and act on the verdict: a finding whose own evidence changed or
   * vanished moves to `stale`; a proposed proposal with any stale reference is
   * invalidated (`stale`), while its fresh members reopen so they can be
   * adopted again. `updated` counts status changes the UI should reload.
   */
  async function refreshFreshness(connectionId) {
    ready()
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const adapter = adapterFor(connection)
    const findings = store.listFindings(connectionId).filter(finding => ['open', 'accepted', 'stale'].includes(finding.status))
    const allProposals = store.listProposals(connectionId)
    const proposals = allProposals.filter(proposal => proposal.status === 'proposed')
    const ownedByActive = new Set()
    for (const proposal of allProposals) {
      if (!['proposed', 'approved', 'executing', 'applied'].includes(proposal.status)) continue
      for (const findingId of proposalFindingIds(proposal)) ownedByActive.add(findingId)
    }
    const refsByFinding = new Map()
    const current = new Map()
    const uris = new Set()
    for (const finding of findings) {
      const refs = findingEvidenceRefs(finding)
      refsByFinding.set(finding.id, refs)
      for (const ref of refs) uris.add(ref.uri)
    }
    const proposalRefs = new Map()
    for (const proposal of proposals) {
      const refs = Object.entries(isRecord(proposal.expectedHashes) ? proposal.expectedHashes : {})
        .filter(([, hash]) => typeof hash === 'string' && hash.length > 0)
        .map(([uri, hash]) => ({ uri, hash }))
      proposalRefs.set(proposal.id, refs)
      for (const ref of refs) uris.add(ref.uri)
    }
    await mapLimit([...uris], 4, async (uri) => {
      try {
        const read = await adapter.readContent(uri)
        current.set(uri, { hash: sha256Text(read.content) })
      } catch (error) {
        current.set(uri, { error: errorMessage(error).slice(0, 200) })
      }
    })
    const checkedAt = now()
    let updated = 0
    const findingResults = {}
    for (const finding of findings) findingResults[finding.id] = freshnessOf(refsByFinding.get(finding.id) ?? [], current)
    const proposalResults = {}
    for (const proposal of proposals) {
      const findingIds = proposalFindingIds(proposal)
      const verdict = freshnessOf(proposalRefs.get(proposal.id) ?? [], current)
      for (const findingId of findingIds) {
        const findingVerdict = findingResults[findingId]
        if (findingVerdict?.stale !== true) continue
        verdict.stale = true
        for (const uri of findingVerdict.changed) if (!verdict.changed.includes(uri)) verdict.changed.push(uri)
        for (const uri of findingVerdict.missing) if (!verdict.missing.includes(uri)) verdict.missing.push(uri)
      }
      proposalResults[proposal.id] = verdict
    }
    const processed = new Set()
    const clearLink = { resolution: undefined, proposalId: undefined, changeId: undefined }
    const markStale = (finding, verdict) => {
      store.updateFinding(finding.id, {
        status: 'stale',
        invalid: { reason: 'stale-target', changed: verdict.changed, missing: verdict.missing, at: checkedAt },
        ...clearLink,
      }, checkedAt)
      updated += 1
    }
    const reopen = (finding) => {
      store.updateFinding(finding.id, { status: 'open', invalid: undefined, ...clearLink }, checkedAt)
      updated += 1
    }
    for (const proposal of proposals) {
      const verdict = proposalResults[proposal.id]
      if (verdict.stale !== true) continue
      const findingIds = proposalFindingIds(proposal)
      const message = `系统判定已失效：这批整理涉及的内容在体检之后变了（${verdict.changed.length} 条被改过，${verdict.missing.length} 条被删掉或读不到），提案已自动作废；请重新体检后再生成。`
      store.saveProposal({
        ...proposal, status: 'stale', findingIds: [], findingId: undefined, updatedAt: checkedAt,
        errors: [...(proposal.errors ?? []), message].slice(-10),
        invalid: { reason: 'stale-target', changed: verdict.changed, missing: verdict.missing, at: checkedAt },
      })
      updated += 1
      for (const findingId of findingIds) {
        processed.add(findingId)
        const finding = store.getFinding(findingId)
        if (!finding || finding.status !== 'accepted') continue
        const own = findingResults[findingId]
        if (own?.stale === true) markStale(finding, own)
        else reopen(finding)
      }
    }
    for (const finding of findings) {
      if (processed.has(finding.id)) continue
      const verdict = findingResults[finding.id] ?? { stale: false, changed: [], missing: [] }
      if (finding.status === 'stale') {
        if (verdict.stale !== true) reopen(finding)
        continue
      }
      if (finding.status === 'accepted') {
        // A fresh proposed proposal or one already approved/executing/applied
        // still owns the finding; leave it alone.
        if (ownedByActive.has(finding.id)) continue
        if (verdict.stale === true) markStale(finding, verdict)
        else reopen(finding)
        continue
      }
      if (verdict.stale === true) markStale(finding, verdict)
    }
    const runs = store.listRuns(connectionId, 20)
    const latest = runs.find(run => run.status === 'done') ?? runs[0] ?? null
    const checkpoint = { checkedAt, runId: latest?.id ?? null, finishedAt: latest?.finishedAt ?? null }
    store.saveFreshnessCheckpoint(connectionId, checkpoint)
    return { connectionId, checkedAt, updated, freshnessCheck: checkpoint, findings: findingResults, proposals: proposalResults }
  }

  /** Throw a plain-language stale error before a proposal is created. */
  async function assertFindingFresh(connectionId, findingId) {
    const finding = store.getFinding(findingId)
    if (!finding || finding.connectionId !== connectionId) return
    const refs = findingEvidenceRefs(finding)
    if (refs.length === 0) return
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const adapter = adapterFor(connection)
    const current = new Map()
    await mapLimit(refs, 2, async (ref) => {
      try {
        const read = await adapter.readContent(ref.uri)
        current.set(ref.uri, { hash: sha256Text(read.content) })
      } catch (error) {
        current.set(ref.uri, { error: errorMessage(error).slice(0, 200) })
      }
    })
    const verdict = freshnessOf(refs, current)
    if (!verdict.stale) return
    const reasons = []
    if (verdict.changed.length > 0) reasons.push(`${verdict.changed.length} 条被改过`)
    if (verdict.missing.length > 0) reasons.push(`${verdict.missing.length} 条被删掉或读不到`)
    throw new OvmemError('stale-finding', `这条发现已经过时：体检之后相关记忆有${reasons.join('、')}，不能采纳。请重新体检后再试。`, 409)
  }

  async function createFreshProposal(connectionId, findingId, patch) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    await assertFindingFresh(connectionId, findingId)
    return executor.createProposal(connectionId, findingId, patch ?? {})
  }

  function updateProposal(proposalId, patch, connectionId) {
    ready()
    const proposal = store.getProposal(proposalId)
    if (!proposal) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    if (connectionId && proposal.connectionId !== connectionId) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    return executor.updateProposal(proposalId, patch ?? {})
  }

  function approveProposal(connectionId, proposalId, input = {}) {
    ready()
    const proposal = store.getProposal(proposalId)
    if (!proposal) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    if (proposal.connectionId !== connectionId) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    if (activeRuns.has(connectionId) || executor.isRunning(connectionId) || batchRunning.has(connectionId)) throw new OvmemError('busy', '当前有体检或整理正在执行，请等它完成后再试', 409)
    const approved = executor.approveProposal(proposalId, input)
    const promise = executor.runApproved(proposalId).catch((error) => {
      log(`ovmem execute ${proposalId} failed: ${errorMessage(error)}`)
      const current = store.getProposal(proposalId)
      if (current && current.status === 'approved') store.saveProposal({ ...current, status: 'failed', errors: [errorMessage(error).slice(0, 500)], updatedAt: now() })
      return { proposal: store.getProposal(proposalId), result: 'failed', error: errorMessage(error) }
    })
    runPromises.set(`exec:${proposalId}`, promise)
    promise.finally(() => runPromises.delete(`exec:${proposalId}`))
    if (input?.wait === true) return promise
    return { proposal: store.getProposal(proposalId), started: true }
  }

  function rejectProposal(proposalId, connectionId) {
    ready()
    const proposal = store.getProposal(proposalId)
    if (!proposal) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    if (connectionId && proposal.connectionId !== connectionId) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    return executor.rejectProposal(proposalId)
  }

  function rejectFinding(connectionId, findingId, reason) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    return executor.rejectFinding(connectionId, findingId, reason)
  }

  function dismissType(connectionId, type, reason) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    return executor.dismissType(connectionId, type, reason)
  }

  function createRestoreProposal(connectionId, tombstoneId) {
    ready()
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const tombstone = store.getTombstone(tombstoneId)
    if (!tombstone || tombstone.connectionId !== connectionId) throw new OvmemError('tombstone-not-found', '归档记录不存在', 404)
    if (tombstone.restoredAt) throw new OvmemError('already-restored', '该归档记录已恢复过', 409)
    const existing = store.listProposals(connectionId).find(item => item.action === 'restore-archive' && item.tombstoneId === tombstoneId && ['proposed', 'approved', 'executing', 'applied'].includes(item.status))
    if (existing) return existing
    const proposal = {
      id: `p_${randomUUID()}`, connectionId, findingId: null, action: 'restore-archive', risk: 'L1',
      status: 'proposed', targetUri: tombstone.uri, scope: '', content: '', needsContent: false,
      tombstoneId, expectedHashes: {}, summary: `恢复归档：${tombstone.title}`, proposedBy: 'plugin',
      createdAt: now(), updatedAt: now(), errors: [],
    }
    store.saveProposal(proposal)
    return proposal
  }

  async function createDeleteProposal(connectionId, uri, reason = '') {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const item = typeof uri === 'string' ? store.getItem(connectionId, uri) : undefined
    if (!item) throw new OvmemError('item-not-found', '快照中没有这条记忆，请先体检', 404)
    const existing = store.listProposals(connectionId).find(proposal => proposal.action === 'delete-memory' && proposal.targetUri === uri && ['proposed', 'approved', 'executing'].includes(proposal.status))
    if (existing) return existing
    const created = await executor.createAndRun(connectionId, {
      action: 'delete-memory',
      patch: {
        targetUri: uri,
        expectedHashes: item.rawHash ? { [uri]: item.rawHash } : {},
        summary: `删除记忆：${item.title}${reason ? `（${String(reason).slice(0, 120)}）` : ''}`,
        content: '',
      },
      approve: false,
    })
    return created.proposal
  }

  function createRestoreSnapshotProposal(connectionId, input = {}) {
    ready()
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    if (connection.probe?.snapshot?.status !== 'available') throw new OvmemError('snapshot-unavailable', connection.probe?.snapshot?.detail || '该连接不支持官方快照恢复', 400)
    const sourceCommit = typeof input.sourceCommit === 'string' ? input.sourceCommit.trim() : ''
    const projectDir = typeof input.projectDir === 'string' ? input.projectDir.trim() : ''
    if (!/^[A-Za-z0-9._-]{4,160}$/.test(sourceCommit)) throw new OvmemError('bad-commit', 'sourceCommit 格式不合法', 400)
    if (!projectDir.startsWith('viking://')) throw new OvmemError('bad-scope', 'projectDir 必须是 viking:// URI', 400)
    const roots = (connection.scopeRoots?.length ? connection.scopeRoots : (connection.probe?.scopeRoots ?? []))
    const inScope = roots.some(root => typeof root === 'string' && (projectDir === root || projectDir.startsWith(root.endsWith('/') ? root : `${root}/`)))
    if (!inScope) throw new OvmemError('out-of-scope', 'projectDir 不在该连接的 scopeRoots 内，拒绝跨范围快照恢复', 400)
    const existing = store.listProposals(connectionId).find(proposal => proposal.action === 'restore-snapshot' && proposal.targetUri === projectDir && proposal.sourceCommit === sourceCommit && ['proposed', 'approved', 'executing'].includes(proposal.status))
    if (existing) return existing
    const reason = typeof input.reason === 'string' ? input.reason.slice(0, 200) : ''
    const proposal = {
      id: `p_${randomUUID()}`, connectionId, findingId: null, action: 'restore-snapshot', risk: 'L1',
      status: 'proposed', targetUri: projectDir, scope: projectDir, content: '', needsContent: false,
      sourceCommit, projectDir, payload: { sourceCommit, projectDir }, expectedHashes: {},
      summary: `恢复官方快照 ${sourceCommit.slice(0, 10)}… → ${projectDir}${reason ? `（${reason}）` : ''}`,
      proposedBy: 'plugin', createdAt: now(), updatedAt: now(), errors: [],
    }
    store.saveProposal(proposal)
    return proposal
  }

  async function generateCanonicalDraft(connectionId, proposalId) {
    ready()
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const proposal = store.getProposal(proposalId)
    if (!proposal || proposal.connectionId !== connectionId) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    if (proposal.action !== 'rewrite-memory') throw new OvmemError('bad-proposal', '只有改写提案可以生成 canonical 草稿', 400)
    if (proposal.status !== 'proposed') throw new OvmemError('bad-state', '只有待审批的提案可以生成草稿', 409)
    const finding = proposal.findingId ? store.getFinding(proposal.findingId) : undefined
    const itemA = proposal.targetUri ? store.getItem(connectionId, proposal.targetUri) : undefined
    const itemBUri = finding?.evidence?.b?.uri
    const itemB = itemBUri ? store.getItem(connectionId, itemBUri) : undefined
    if (!itemA && !itemB) throw new OvmemError('item-not-found', '快照中没有该提案关联的原文，请重新体检', 404)
    const settings = store.getSettings(connectionId)
    const { call, reason } = createLlmCall(settings)
    if (call === null) throw new OvmemError('model-unavailable', reason || '未配置可用的审计模型', 400)
    const prompt = buildCanonicalDraftPrompt({
      finding: finding ?? { type: proposal.action, title: proposal.summary ?? 'canonical 草稿', summary: '' },
      itemA: itemA ?? { uri: proposal.targetUri ?? '', title: '', body: '' },
      itemB: itemB ?? {},
    })
    let text
    try { text = await call({ system: prompt.system, user: prompt.user }) } catch (error) {
      throw new OvmemError('draft-failed', `生成草稿失败：${errorMessage(error).slice(0, 300)}`, 502)
    }
    const parsed = parseCanonicalDraftOutput(text)
    if (!parsed.ok) throw new OvmemError('bad-draft', parsed.error ?? '模型草稿不可用', 502)
    const metadata = proposal.metadata && Object.keys(proposal.metadata).length > 0
      ? proposal.metadata
      : canonicalMetadataForFinding({ type: 'conflict', confidence: finding?.confidence ?? proposal.confidence ?? 0.8 }, now())
    const next = {
      ...proposal, content: parsed.content, needsContent: false, metadata,
      draftGeneratedAt: now(), draftModel: settings.model ?? null, updatedAt: now(),
    }
    store.saveProposal(next)
    return next
  }

  async function rollbackChange(connectionId, changeId) {
    ready()
    const change = store.getChange(changeId)
    if (!change) throw new OvmemError('change-not-found', '变更记录不存在', 404)
    if (change.connectionId !== connectionId) throw new OvmemError('change-not-found', '变更记录不存在', 404)
    if (activeRuns.has(connectionId) || batchRunning.has(connectionId)) throw new OvmemError('busy', '该连接有任务正在执行', 409)
    return executor.rollbackChange(changeId)
  }

  function undoFinding(connectionId, findingId, proposalId) {
    ready()
    const finding = store.getFinding(findingId)
    if (!finding || finding.connectionId !== connectionId) throw new OvmemError('finding-not-found', '该发现不存在', 404)
    const pid = proposalId || finding.proposalId
    if (pid) {
      const proposal = store.getProposal(pid)
      if (proposal && proposal.connectionId === connectionId) {
        if (proposal.status === 'proposed') {
          const remaining = proposalFindingIds(proposal).filter(id => id !== findingId)
          if (remaining.length === 0) {
            store.saveProposal({ ...proposal, status: 'rejected', findingIds: [], updatedAt: now(), errors: [...(proposal.errors ?? []), 'undo'] })
          } else {
            const next = { ...proposal, findingIds: remaining, updatedAt: now() }
            if (next.findingId === findingId) next.findingId = remaining[0]
            store.saveProposal(next)
          }
        } else if (['approved', 'executing', 'applied'].includes(proposal.status)) {
          throw new OvmemError('not-undoable', '已批准或执行的提案不能撤销，请使用回滚', 409)
        }
      }
    }
    return store.updateFinding(findingId, { status: 'open', resolution: undefined, proposalId: undefined, changeId: undefined }, now())
  }

  function undoDismissType(connectionId, type) {
    ready()
    if (typeof type !== 'string' || type.length === 0) throw new OvmemError('bad-type', '缺少发现类型', 400)
    store.setSuppression(connectionId, type, false)
    let restored = 0
    for (const finding of store.listFindings(connectionId, 'dismissed')) {
      if (finding.type !== type) continue
      if (finding.resolution?.reason && finding.resolution.reason !== '忽略此类') continue
      store.updateFinding(finding.id, { status: 'open', resolution: undefined }, now())
      restored += 1
    }
    return { type, restored }
  }

  function batchApproveProposals(connectionId, proposalIds, input = {}) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    if (activeRuns.has(connectionId) || executor.isRunning(connectionId) || batchRunning.has(connectionId)) throw new OvmemError('busy', '当前有体检或整理正在执行，请等它完成后再试', 409)
    if (!Array.isArray(proposalIds) || proposalIds.length === 0) throw new OvmemError('bad-proposals', '至少选择一个提案', 400)
    const unique = [...new Set(proposalIds.map(String))]
    for (const id of unique) {
      const proposal = store.getProposal(id)
      if (!proposal || proposal.connectionId !== connectionId) throw new OvmemError('proposal-not-found', '提案不存在', 404)
      if (proposal.status !== 'proposed') throw new OvmemError('bad-state', '只有待审批的提案可以批量批准', 409)
      if ((proposal.risk ?? 'L1') === 'L2') throw new OvmemError('l2-requires-confirm', 'L2 操作必须逐条确认，不能批量批准', 400)
    }
    const work = async () => {
      batchRunning.add(connectionId)
      const results = []
      try {
        for (const id of unique) {
          const current = store.getProposal(id)
          if (!current || current.status !== 'proposed') { results.push({ proposalId: id, result: 'skipped', errors: ['状态已变化'] }); continue }
          try {
            const approved = executor.approveProposal(id, { operator: typeof input.operator === 'string' ? input.operator : 'local-user' })
            const outcome = await executor.runApproved(approved.id)
            results.push({ proposalId: id, result: outcome.result, errors: outcome.proposal?.errors ?? (outcome.error ? [outcome.error] : []) })
          } catch (error) {
            results.push({ proposalId: id, result: 'failed', errors: [errorMessage(error).slice(0, 400)] })
          }
        }
        return { results, applied: results.filter(entry => entry.result === 'applied').length, failed: results.filter(entry => entry.result !== 'applied').length }
      } finally {
        batchRunning.delete(connectionId)
      }
    }
    if (input.wait === true) return work()
    const promise = work().catch(error => { log(`ovmem batch approve failed: ${errorMessage(error)}`); return { results: [], applied: 0, failed: unique.length, error: errorMessage(error) } })
    runPromises.set(`batch:${connectionId}:${now()}`, promise)
    promise.finally(() => { for (const key of runPromises.keys()) if (key.startsWith(`batch:${connectionId}:`)) runPromises.delete(key) })
    return { started: true, proposalIds: unique }
  }

  async function testConnectionInput(input) {
    ready()
    const existingId = typeof input?.id === 'string' && input.id.length > 0 ? input.id : undefined
    const existing = existingId ? store.getConnection(existingId) : undefined
    if (existingId && !existing) throw new OvmemError('connection-not-found', '连接不存在', 404)
    const validated = validateConnectionInput(input, existing, now())
    if (!validated.ok) throw new OvmemError('bad-connection', validated.error ?? '连接参数不合法', 400)
    let secret = validated.apiKey ?? ''
    if (secret.length === 0) {
      const ref = validated.connection.authRef
      if (ref.startsWith('env:')) secret = String(process.env[ref.slice(4)] ?? '')
      else if (existing) secret = store.resolveSecret(existing)
      else if (ref.startsWith('store:')) secret = store.resolveSecret(validated.connection)
    }
    const connection = { ...validated.connection, id: existing?.id ?? 'draft' }
    if (connection.authMode === 'dev') secret = ''
    if (connection.authMode !== 'dev' && secret.length === 0) throw new OvmemError('missing-secret', '该连接没有可用的 API key 引用', 400)
    const settings = store.getSettings(existing?.id ?? 'draft')
    const adapter = createOvmemAdapter({
      connection, secret, fetchImpl: getFetchImpl(connection), execImpl: getExecImpl(connection), sleep, log: (message) => log(message),
      maxConcurrent: settings.maxConcurrentRequests, maxRetries: settings.maxRetries,
    })
    const probe = await adapter.probe()
    return {
      connection: {
        ...connection, probe, hasSecret: secret.length > 0,
        warning: connectionWarning(connection), capabilities: capabilityRows(probe),
      },
      probe,
    }
  }

  // -- audit pipeline ------------------------------------------------------
  function createLlmCall(settings, signal, budget = null) {
    const ref = normalizeModelRef(settings.model)
    if (ref === null) return { call: null, reason: '未配置审计模型（设置 → 模型）' }
    const llm = getLlm()
    if (!llm || typeof llm.stream !== 'function') return { call: null, reason: 'DSH 模型服务当前不可用' }
    const call = async ({ system, user, signal: callSignal }) => {
      if (budget !== null && budget.maxTokens > 0 && budget.used >= budget.maxTokens) {
        budget.exceeded = true
        throw Object.assign(new Error('token budget exceeded'), { code: 'token-budget' })
      }
      const options = {
        ...ref, system,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        ...((callSignal ?? signal) ? { signal: callSignal ?? signal } : {}),
      }
      let text = ''
      const blocks = new Map()
      for await (const chunk of llm.stream(options)) {
        if (chunk === null || chunk === undefined) continue
        if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
          const index = Number.isInteger(chunk.index) ? chunk.index : 0
          blocks.set(index, (blocks.get(index) ?? '') + chunk.text)
        } else if (chunk.type === 'block-end' && isRecord(chunk.block) && chunk.block.type === 'text' && typeof chunk.block.text === 'string') {
          const index = Number.isInteger(chunk.index) ? chunk.index : 0
          blocks.set(index, chunk.block.text)
        } else if (chunk.type === 'text' && typeof chunk.text === 'string') {
          blocks.set(0, (blocks.get(0) ?? '') + chunk.text)
        } else if (chunk.type === 'usage' && isRecord(chunk.usage)) {
          const input = Number(chunk.usage.inputTokens ?? 0) || 0
          const output = Number(chunk.usage.outputTokens ?? 0) || 0
          const total = Number(chunk.usage.totalTokens ?? 0) || (input + output)
          if (budget !== null) {
            budget.used += Math.max(0, total)
            budget.inputTokens += input
            budget.outputTokens += output
            if (budget.maxTokens > 0 && budget.used >= budget.maxTokens) budget.exceeded = true
          }
        }
      }
      const ordered = [...blocks.entries()].filter(([, value]) => value.length > 0).sort((a, b) => a[0] - b[0]).map(([, value]) => value)
      return ordered[0] ?? ''
    }
    return { call, reason: '' }
  }

  function makeStageRunner(run, emit) {
    const stages = []
    async function stage(name, work) {
      if (run.status === 'cancelling') throw Object.assign(new Error('cancelled'), { name: 'OvmemAbort', code: 'aborted' })
      const record = { name, status: 'running', startedAt: now(), detail: null }
      stages.push(record)
      run.stages = stages
      run.currentStage = name
      store.saveRun(run)
      emit({ type: 'stage', stage: name, status: 'running' })
      try {
        const detail = await work((progress) => {
          record.detail = progress
          store.saveRun(run)
          emit({ type: 'progress', stage: name, ...progress })
        })
        record.status = 'done'
        record.finishedAt = now()
        if (detail !== undefined) record.detail = detail
        emit({ type: 'stage', stage: name, status: 'done', detail: record.detail })
        store.saveRun(run)
        return detail
      } catch (error) {
        if (isAbort(error) || run.status === 'cancelling') {
          record.status = 'cancelled'
          record.finishedAt = now()
          run.stages = stages
          emit({ type: 'stage', stage: name, status: 'cancelled' })
          store.saveRun(run)
          throw error
        }
        record.status = 'failed'
        record.error = errorMessage(error).slice(0, 500)
        record.finishedAt = now()
        run.errors = [...(run.errors ?? []), { stage: name, message: record.error }]
        emit({ type: 'stage', stage: name, status: 'failed', error: record.error })
        store.saveRun(run)
        return { failed: true, error: record.error }
      }
    }
    return { stage, stages }
  }

  async function processAudit(runId, connectionId, options, controller) {
    const signal = controller.signal
    const run = store.getRun(runId)
    if (!run) return
    const connection = store.getConnection(connectionId)
    const adapter = adapterFor(connection)
    const settings = store.getSettings(connectionId)
    const lastEmit = { at: 0 }
    const emit = (payload) => {
      try { store.appendEvent(runId, payload, now()) } catch { /* ignore */ }
    }
    const { stage } = makeStageRunner(run, emit)
    let snapshotMeta = null
    let items = []
    let duplicateUris = []
    let semanticPairs = []
    let allRawFindings = []
    // Run-scoped staging: nothing is persisted until every stage has
    // succeeded. A cancelled/failed/interrupted audit must not leave a
    // snapshot artifact or half-updated per-connection state behind.
    let stagedEmbeddings = null
    let stagedClaims = null
    let stagedLifecycle = null
    let stagedEvalRun = null
    let pendingFindings = null
    let pendingReport = null
    const suppression = store.getSuppressions(connectionId)
    const filteredRaw = (raws) => raws.filter(raw => suppression[raw.type] === undefined)
    try {
      emit({ type: 'run', status: 'running' })
      await stage('snapshot', async (progress) => {
        const roots = (connection.scopeRoots?.length ? connection.scopeRoots : (connection.probe?.scopeRoots ?? []))
        if (roots.length === 0) throw new Error('未发现可用作用域根；请先探测连接或在连接中确认 scopeRoots')
        const fullScan = options.full !== false
        const deep = options.deep === true
        const previous = store.listItems(connectionId)
        let lastProgress = 0
        const onProgress = (info) => {
          if (now() - lastProgress < 400 && info.done < info.total) return
          lastProgress = now()
          progress({ done: info.done, total: info.total, ...(info.reused !== undefined ? { reused: info.reused } : {}) })
        }
        let collected
        let mode
        let fallbackReason = ''
        if (fullScan === false && previous.length > 0) {
          const incremental = await collectIncrementalSnapshotItems(adapter, roots, previous, { maxItems: settings.maxItems, signal, onProgress })
          if (incremental.fallbackFull) {
            collected = await collectSnapshotItems(adapter, roots, { maxItems: settings.maxItems, signal, onProgress })
            mode = 'full-fallback'
            fallbackReason = incremental.reason ?? 'unreliable-mtime'
          } else {
            collected = incremental
            mode = 'incremental'
          }
        } else {
          collected = await collectSnapshotItems(adapter, roots, { maxItems: settings.maxItems, signal, onProgress })
          mode = deep ? 'deep' : 'full'
        }
        if (signal.aborted) throw Object.assign(new Error('cancelled'), { name: 'OvmemAbort', code: 'aborted' })
        items = collected.items
        duplicateUris = collected.duplicates ?? []
        const snapshotId = `snap_${randomUUID()}`
        snapshotMeta = buildSnapshotMeta({
          id: snapshotId, connectionId, runId, createdAt: now(),
          roots: collected.roots, items, errors: collected.errors,
          truncated: collected.truncated, totalFiles: collected.totalFiles, previousItems: previous,
        })
        snapshotMeta.mode = mode
        snapshotMeta.read = collected.read ?? items.length
        snapshotMeta.reused = collected.reused ?? 0
        if (fallbackReason) snapshotMeta.fallbackReason = fallbackReason
        run.snapshotId = snapshotId
        run.mode = mode
        run.incremental = { reused: snapshotMeta.reused, read: snapshotMeta.read, ...(fallbackReason ? { fallbackReason } : {}) }
        run.coverage = { total: items.length, readable: items.filter(item => !item.readError).length }
        emit({ type: 'snapshot', id: snapshotId, count: items.length, diff: snapshotMeta.diff, truncated: collected.truncated, errors: collected.errors.length, mode, reused: snapshotMeta.reused, read: snapshotMeta.read })
        return {
          count: items.length, failed: snapshotMeta.failed, truncated: snapshotMeta.truncated, mode,
          reused: snapshotMeta.reused, read: snapshotMeta.read,
          diff: { added: snapshotMeta.diff.added.length, modified: snapshotMeta.diff.modified.length, removed: snapshotMeta.diff.removed.length },
        }
      })

      await stage('official-stats', async () => {
        const healthFindings = []
        const isHealthError = (error) => {
          const status = Number(error?.status ?? 0)
          const code = String(error?.code ?? '')
          return status >= 500 || ['network', 'timeout'].includes(code)
        }
        try {
          const observer = await adapter.observerSystem()
          const components = isRecord(observer?.components) ? observer.components : {}
          const badComponents = Object.entries(components)
            .filter(([, value]) => isRecord(value) && (value.is_healthy === false || value.has_errors === true))
            .map(([name]) => name)
          const errors = Array.isArray(observer?.errors) ? observer.errors.slice(0, 10).map(String) : []
          run.observer = { ok: true, healthy: observer?.is_healthy === true, badComponents, errors }
          if (observer?.is_healthy === false || badComponents.length > 0 || errors.length > 0) {
            const detail = errors.slice(0, 3).join('；') || `异常组件：${badComponents.join(', ')}`
            healthFindings.push({
              type: 'official-health', severity: 'warn', confidence: 0.95,
              title: '官方观测异常', summary: detail, proposedAction: 'none', source: 'official',
              evidence: { a: { uri: '', excerpt: detail.slice(0, 300) }, observer: { healthy: false, badComponents, errors } },
            })
          }
        } catch (error) {
          const clean = { ok: false, error: errorMessage(error).slice(0, 300), code: error?.code ?? 'error', status: Number(error?.status ?? 0) }
          run.observer = clean
          if (isHealthError(error)) {
            healthFindings.push({
              type: 'official-health', severity: 'warn', confidence: 0.85,
              title: '官方观测读取失败', summary: clean.error, proposedAction: 'none', source: 'official',
              evidence: { a: { uri: '', excerpt: clean.error }, observer: clean },
            })
          }
        }
        let statsStatus = 'available'
        try {
          const stats = await adapter.statsMemories()
          run.officialStats = { status: 'available', at: now(), totalMemories: stats?.totalMemories ?? null, summary: stats }
        } catch (error) {
          const status = error?.status === 403 || error?.code === 'PERMISSION_DENIED' ? 'forbidden' : 'unavailable'
          statsStatus = status
          run.officialStats = { status, at: now(), detail: status === 'forbidden' ? '当前凭证无权读取官方统计' : '该连接不支持官方统计', error: errorMessage(error).slice(0, 300) }
          if (isHealthError(error)) {
            healthFindings.push({
              type: 'official-health', severity: 'warn', confidence: 0.85,
              title: '官方统计读取失败', summary: errorMessage(error).slice(0, 300), proposedAction: 'none', source: 'official',
              evidence: { a: { uri: '', excerpt: errorMessage(error).slice(0, 300) }, code: error?.code ?? 'error', status: Number(error?.status ?? 0) },
            })
          }
        }
        allRawFindings.push(...filteredRaw(healthFindings))
        return { status: statsStatus, totalMemories: run.officialStats?.totalMemories ?? null, detail: run.officialStats?.detail, findings: healthFindings.length }
      })

      await stage('structural', async () => {
        const raw = structuralStage(items, {
          readFailures: items.filter(item => item.readError).map(item => ({ uri: item.uri, error: item.readError })),
          duplicateUris,
        })
        allRawFindings.push(...filteredRaw(raw))
        return { findings: raw.length }
      })

      let exactGroups = []
      let nearPairs = []
      await stage('duplicates', async () => {
        const result = duplicateFindings(items, settings)
        exactGroups = result.exactGroups
        nearPairs = result.findings.map(finding => ({ a: finding.evidence.a.uri, b: finding.evidence.b.uri, similarity: finding.evidence.similarity ?? 1 }))
        allRawFindings.push(...filteredRaw(result.findings))
        return { exactGroups: exactGroups.length, nearPairs: nearPairs.length }
      })

      await stage('embedding', async () => {
        const embedding = isRecord(settings.embedding) ? settings.embedding : {}
        const skip = (reason) => {
          run.embedding = { skipped: true, reason }
          return { skipped: true, reason }
        }
        if (settings.embeddingEnabled !== true) return skip('未启用 embedding 聚类（设置中开启并配置 OpenAI 兼容模型后生效）')
        const baseUrl = String(embedding.baseUrl ?? '').trim()
        const model = String(embedding.model ?? '').trim()
        const dimensions = Math.max(0, Number(embedding.dimensions ?? 0) || 0)
        const envName = String(embedding.apiKeyEnv ?? '').trim().replace(/^env:/, '')
        const apiKey = envName.length > 0 ? String(process.env[envName] ?? '') : store.getEmbeddingSecret(connectionId)
        if (baseUrl.length === 0 || model.length === 0) return skip('embedding 已启用但未配置 baseUrl / model')
        if (apiKey.length === 0) return skip(envName.length > 0 ? `embedding 环境变量 ${envName} 为空` : '未配置 embedding API key')
        const limit = Math.max(10, Math.min(2000, Number(settings.embeddingMaxItems ?? 600) || 600))
        const eligible = items.filter(item => !item.readError && String(item.body ?? '').trim().length >= 12 && !isPlaceholderContent(item.body)).slice(0, limit)
        if (eligible.length === 0) return skip('没有可计算 embedding 的条目')
        const cached = new Map(store.listEmbeddings(connectionId).map(entry => [entry.uri, entry]))
        const vectors = new Map()
        const entries = []
        const missing = []
        let reused = 0
        for (const item of eligible) {
          const existing = cached.get(item.uri)
          if (existing && existing.model === model && existing.hash === item.rawHash && Array.isArray(existing.vector) && existing.vector.length > 0 && (dimensions <= 0 || existing.vector.length === dimensions)) {
            vectors.set(item.uri, existing.vector)
            entries.push({ ...existing, model, updatedAt: now() })
            reused += 1
          } else {
            missing.push(item)
          }
        }
        let calls = 0
        let tokens = 0
        let actualDims = dimensions
        if (missing.length > 0) {
          try {
            const client = createOpenAiEmbeddingClient({
              baseUrl, model, dimensions, apiKey, fetchImpl: getEmbeddingFetchImpl(connection), sleep,
            })
            const result = await client.embed(missing.map(item => `${item.title}\n${String(item.body ?? '').slice(0, 3000)}`))
            calls = result.calls
            tokens = result.tokens
            missing.forEach((item, index) => {
              const vector = result.vectors[index]
              if (!Array.isArray(vector)) throw new Error(`embedding 返回缺少第 ${index} 条向量`)
              actualDims = vector.length
              vectors.set(item.uri, vector)
              entries.push({ uri: item.uri, model, hash: item.rawHash, dim: vector.length, vector, updatedAt: now() })
            })
          } catch (error) {
            const message = errorMessage(error).slice(0, 400)
            run.embedding = { skipped: true, error: message, model, baseUrl, items: eligible.length, cached: reused }
            log(`ovmem embedding skipped: ${message}`)
            return { skipped: true, error: message }
          }
        }
        stagedEmbeddings = entries
        const threshold = Math.min(0.99, Math.max(0.5, Number(settings.embeddingThreshold ?? 0.82) || 0.82))
        const localPairKeys = new Set(nearPairs.map(pair => [pair.a, pair.b].sort().join('\u0000')))
        const rawPairs = findSemanticPairs(eligible, vectors, { threshold, maxPairs: Math.max(10, Math.min(100, (Number(settings.maxPairs) || 40) * 2)) })
        const rawSemanticPairs = rawPairs.filter(pair => !localPairKeys.has([pair.a, pair.b].sort().join('\u0000')))
        const maxSemanticPairs = Math.max(10, Math.min(100, Number(settings.maxValueFindings ?? 50) || 50))
        semanticPairs = rawSemanticPairs.slice(0, maxSemanticPairs)
        const byUri = new Map(items.map(item => [item.uri, item]))
        const rawFindings = []
        for (const pair of semanticPairs) {
          const a = byUri.get(pair.a)
          const b = byUri.get(pair.b)
          if (!a || !b) continue
          rawFindings.push({
            type: 'dup-near', subtype: 'embedding', severity: 'warn', confidence: pair.similarity,
            title: `语义相似（${Math.round(pair.similarity * 100)}%）：${a.title} ↔ ${b.title}`,
            summary: `embedding 余弦相似度 ${pair.similarity}（模型 ${model}，阈值 ${threshold}）。仅作候选，合并/拆分交给官方 compile memory。`,
            proposedAction: 'compile-memory',
            evidence: {
              a: { uri: a.uri, excerpt: String(a.body ?? '').slice(0, 240), hash: a.rawHash ?? '' },
              b: { uri: b.uri, excerpt: String(b.body ?? '').slice(0, 240), hash: b.rawHash ?? '' },
              similarity: pair.similarity, embedding: { model, threshold, dimensions: actualDims },
            },
          })
        }
        allRawFindings.push(...filteredRaw(rawFindings))
        run.embedding = {
          skipped: false, model, dimensions: actualDims, threshold, items: eligible.length,
          cached: reused, embedded: missing.length, calls, tokens, pairs: semanticPairs.length, findings: rawFindings.length,
        }
        return { skipped: false, model, dimensions: actualDims, items: eligible.length, embedded: missing.length, cached: reused, pairs: semanticPairs.length, findings: rawFindings.length }
      })

      let claimsCount = 0
      await stage('claims-conflicts', async (progress) => {
        const claims = extractAllClaims(items)
        stagedClaims = claims
        claimsCount = claims.length
        const tokenBudget = { maxTokens: Math.max(0, Number(settings.maxTokensPerRun ?? 0) || 0), used: 0, inputTokens: 0, outputTokens: 0, exceeded: false }
        const { call, reason } = createLlmCall(settings, signal, tokenBudget)
        if (call === null) return { claims: claims.length, skipped: true, reason }
        let pairs = buildClaimPairs(claims, { maxPairs: settings.maxPairs })
        if (semanticPairs.length > 0) {
          const claimsByUri = new Map()
          for (const claim of claims) {
            const list = claimsByUri.get(claim.uri) ?? []
            list.push(claim)
            claimsByUri.set(claim.uri, list)
          }
          const extraPairs = []
          for (const semantic of semanticPairs) {
            const left = (claimsByUri.get(semantic.a) ?? []).slice(0, 2)
            const right = (claimsByUri.get(semantic.b) ?? []).slice(0, 2)
            for (const claimA of left) for (const claimB of right) if (claimA.uri !== claimB.uri) extraPairs.push({ a: claimA, b: claimB, score: semantic.similarity + 0.5 })
          }
          if (extraPairs.length > 0) {
            const seen = new Set()
            const combined = [...extraPairs, ...pairs].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
            pairs = []
            for (const pair of combined) {
              const key = claimPairKey(pair.a, pair.b)
              if (seen.has(key)) continue
              seen.add(key)
              pairs.push(pair)
              if (pairs.length >= settings.maxPairs) break
            }
          }
        }
        if (pairs.length === 0) return { claims: claims.length, pairs: 0, calls: 0 }
        let lastProgress = 0
        const judged = await judgeClaimPairs({
          pairs, items, llmCall: call, maxCalls: settings.maxLlmCalls, threshold: settings.conflictConfidence, signal,
          onProgress: (info) => {
            if (now() - lastProgress < 400 && info.calls < (settings.maxLlmCalls ?? 0)) return
            lastProgress = now()
            progress({ calls: info.calls, maxCalls: settings.maxLlmCalls })
          },
        })
        allRawFindings.push(...filteredRaw(judged.findings))
        run.llm = {
          calls: judged.calls, budgetExceeded: judged.budgetExceeded || tokenBudget.exceeded, errors: judged.errors.slice(0, 20), pairs: pairs.length,
          tokens: { input: tokenBudget.inputTokens, output: tokenBudget.outputTokens, total: tokenBudget.used },
          maxTokens: tokenBudget.maxTokens, tokenBudgetExceeded: tokenBudget.exceeded,
        }
        return {
          claims: claims.length, pairs: pairs.length, calls: judged.calls, findings: judged.findings.length,
          budgetExceeded: judged.budgetExceeded || tokenBudget.exceeded, errors: judged.errors.length,
          tokens: tokenBudget.used, tokenBudgetExceeded: tokenBudget.exceeded,
        }
      })

      await stage('stale-lifecycle', async () => {
        const superseded = filteredRaw(supersededFindings(items))
        const stale = filteredRaw(staleFindings(items, { now: now() }))
        const resurrections = filteredRaw(resurrectionStage(store.listTombstones(connectionId), items).findings)
        allRawFindings.push(...superseded, ...stale, ...resurrections)
        return { superseded: superseded.length, stale: stale.length, resurrection: resurrections.length }
      })

      await stage('value', async () => {
        const existingLifecycle = store.listLifecycle(connectionId)
        const latestEval = store.listEvalRuns(connectionId, 1)[0]
        const recalledUris = latestEval && Array.isArray(latestEval.rows)
          ? [...new Set(latestEval.rows.flatMap(row => Array.isArray(row.returned) ? row.returned : []).filter(uri => typeof uri === 'string'))]
          : []
        const result = valueStage(items, {
          now: now(), eventColdDays: settings.eventColdDays, exactGroups, nearPairs,
          maxValueFindings: settings.maxValueFindings,
          graceDays: settings.graceDays, lifecycle: existingLifecycle, connectionId, runId, recalledUris,
        })
        stagedLifecycle = result.lifecycle
        allRawFindings.push(...filteredRaw(result.findings))
        return { scored: result.scored, findings: result.findings.length, truncated: result.truncated, candidates: result.candidateCount, waiting: result.waiting }
      })

      await stage('recall-eval', async () => {
        const goldens = store.listGoldens(connectionId)
        const evalResult = await recallStage(adapter, goldens, {
          defaultK: settings.goldenK, scopeRoots: connection.scopeRoots?.length ? connection.scopeRoots : (connection.probe?.scopeRoots ?? []), signal,
        })
        const evalRun = { id: `eval_${randomUUID()}`, connectionId, runId, createdAt: now(), ...evalResult }
        stagedEvalRun = evalRun
        run.eval = { skipped: evalResult.skipped, hitAtK: evalResult.hitAtK, mrr: evalResult.mrr, evaluated: evalResult.evaluated, total: evalResult.total, queryErrors: evalResult.queryErrors?.length ?? 0, reason: evalResult.reason ?? null }
        return { skipped: evalResult.skipped === true, hitAtK: evalResult.hitAtK, mrr: evalResult.mrr, evaluated: evalResult.evaluated, errors: evalResult.queryErrors?.length ?? 0 }
      })

      await stage('report', async () => {
        if (signal.aborted) throw Object.assign(new Error('cancelled'), { name: 'OvmemAbort', code: 'aborted' })
        let raws = allRawFindings
        const maxFindings = Math.max(10, settings.maxFindings ?? 400)
        if (raws.length > maxFindings) {
          const rank = { high: 3, warn: 2, info: 1 }
          raws = raws.slice().sort((a, b) => (rank[b.severity] ?? 0) - (rank[a.severity] ?? 0) || (b.confidence ?? 0) - (a.confidence ?? 0)).slice(0, maxFindings)
        }
        const finalized = finalizeStageFindings(connectionId, runId, raws, now())
        // Deduplicate by deterministic id, keeping the highest severity/confidence.
        const byId = new Map()
        for (const finding of finalized) {
          const existing = byId.get(finding.id)
          if (!existing || (finding.confidence ?? 0) > (existing.confidence ?? 0)) byId.set(finding.id, finding)
        }
        const findings = [...byId.values()]
        const readErrors = items.filter(item => item.readError).length
        const typeCounts = {}
        for (const item of items) typeCounts[item.type] = (typeCounts[item.type] ?? 0) + 1
        const tierCounts = { hot: 0, warm: 0, cold: 0, archive: 0 }
        for (const item of items) if (item.value && item.value.tier in tierCounts) tierCounts[item.value.tier] += 1
        const appliedChanges = store.listChanges(connectionId, 500).filter(change => change.result === 'applied' && change.kind !== 'rollback').length
        const duplicateFindingsCount = findings.filter(finding => finding.type === 'dup-exact' || finding.type === 'dup-near').length
        const consistencyCount = findings.filter(finding => ['conflict', 'superseded', 'misclassified', 'broken', 'resurrect-suspect'].includes(finding.type)).length
        const openFindings = store.listFindings(connectionId, 'open')
        const report = {
          generatedAt: now(),
          rulesVersion: 'ovmem-rules-v1',
          connectionId,
          snapshotId: run.snapshotId ?? null,
          counts: { items: items.length, readable: items.length - readErrors, readErrors, tokens: items.reduce((sum, item) => sum + Number(item.tokens ?? 0), 0), claims: claimsCount, findings: findings.length, pending: openFindings.length, appliedChanges },
          coverage: { total: items.length, readable: items.length - readErrors, ratio: items.length > 0 ? Math.round(((items.length - readErrors) / items.length) * 1000) / 1000 : null },
          health: {
            indexOfficial: { officialStats: run.officialStats ?? null, observer: run.observer ?? connection.probe?.observer ?? null, findings: findings.filter(finding => finding.type === 'official-health').length, note: '官方读数与插件估算分开标注；官方统计不可用时仅显示插件估算' },
            consistency: { findings: consistencyCount, readErrors, placeholder: findings.filter(finding => finding.type === 'broken' && /占位/.test(finding.title)).length },
            redundancy: { exactGroups: exactGroups.length, nearPairs: nearPairs.length, findings: duplicateFindingsCount },
            recall: run.eval ?? { skipped: true, reason: '未执行召回回归' },
          },
          pluginEstimate: {
            items: items.length, distinctTypes: typeCounts, typeCounts, tierCounts,
            unreadable: readErrors,
            note: '插件估算（非官方口径）：条目数来自官方 fs/tree + content/read 的只读快照；价值分与重复候选为本地规则。',
          },
          officialStats: run.officialStats ?? null,
          llm: run.llm ?? null,
          embedding: run.embedding ?? null,
          mode: run.mode ?? null,
          incremental: run.incremental ?? null,
          suppressions: Object.keys(suppression),
          diff: snapshotMeta?.diff ?? { added: [], modified: [], removed: [] },
        }
        pendingFindings = findings
        pendingReport = report
        return { findings: findings.length, pending: openFindings.length }
      })

      if (signal.aborted || run.status === 'cancelling') throw Object.assign(new Error('cancelled'), { name: 'OvmemAbort', code: 'aborted' })

      // Final commit point. Everything below is synchronous and runs only
      // after all stages succeeded; cancelling before this point leaves no
      // artifact files and no replaced per-connection tables.
      let committedArtifact = null
      let committedSnapshotId = null
      try {
        if (snapshotMeta !== null) {
          committedArtifact = store.writeArtifact({
            connectionId, kind: 'snapshot', ext: 'json', mime: 'application/json',
            data: JSON.stringify({ version: 1, snapshotId: snapshotMeta.id, connectionId, createdAt: snapshotMeta.createdAt, items }),
            name: `snapshot ${snapshotMeta.id}.json`, meta: { snapshotId: snapshotMeta.id },
          })
          snapshotMeta.artifact = { id: committedArtifact.id, sha256: committedArtifact.sha256, bytes: committedArtifact.bytes }
          store.saveSnapshot(snapshotMeta)
          committedSnapshotId = snapshotMeta.id
        }
        if (snapshotMeta !== null) store.replaceItems(connectionId, items)
        if (stagedEmbeddings !== null) store.replaceEmbeddings(connectionId, stagedEmbeddings)
        if (stagedClaims !== null) store.replaceClaims(connectionId, stagedClaims)
        if (stagedLifecycle !== null) store.replaceLifecycle(connectionId, stagedLifecycle)
        if (stagedEvalRun !== null) store.appendEvalRun(stagedEvalRun)
        const upsert = store.upsertFindings(connectionId, runId, pendingFindings ?? [], now())
        if (pendingReport !== null) {
          pendingReport.upsert = upsert
          run.report = pendingReport
          emit({ type: 'report', report: { ...pendingReport, diff: { added: pendingReport.diff.added.length, modified: pendingReport.diff.modified.length, removed: pendingReport.diff.removed.length } } })
          const reportStage = (run.stages ?? []).find(record => record.name === 'report')
          if (reportStage?.detail) Object.assign(reportStage.detail, { added: upsert.added, updated: upsert.updated, removed: upsert.removed })
        }
        if (snapshotMeta !== null) {
          const pruned = pruneSnapshots(connectionId, snapshotMeta.id, settings)
          const snapStage = (run.stages ?? []).find(record => record.name === 'snapshot')
          if (snapStage?.detail) snapStage.detail.prunedSnapshots = pruned
        }
        store.saveRun(run)
      } catch (error) {
        if (committedSnapshotId !== null) { try { store.deleteSnapshot(committedSnapshotId) } catch { /* best effort */ } }
        if (committedArtifact !== null) { try { store.deleteArtifact(committedArtifact.id, connectionId) } catch { /* best effort */ } }
        throw error
      }

      // Optional explicit L0 authorization: local archive copies only, never OV writes.
      if (settings.autoL0 === true && !signal.aborted) {
        try {
          const open = store.listFindings(connectionId, 'open').filter(finding => finding.type === 'low-value').slice(0, 20)
          for (const finding of open) {
            const proposal = executor.createProposal(connectionId, finding.id, { action: 'local-archive' })
            const approved = executor.approveProposal(proposal.id, { operator: 'auto-L0' })
            await executor.runApproved(approved.id)
          }
        } catch (error) {
          run.errors = [...(run.errors ?? []), { stage: 'auto-l0', message: errorMessage(error).slice(0, 300) }]
        }
      }
      if (settings.autoL0MarkReviewed === true && !signal.aborted) {
        try {
          const open = store.listFindings(connectionId, 'open').filter(finding => finding.type === 'low-confidence').slice(0, 20)
          for (const finding of open) {
            const proposal = executor.createProposal(connectionId, finding.id, {})
            if (proposal.risk !== 'L0' || proposal.action !== 'mark-reviewed') continue
            const approved = executor.approveProposal(proposal.id, { operator: 'auto-L0' })
            await executor.runApproved(approved.id)
          }
        } catch (error) {
          run.errors = [...(run.errors ?? []), { stage: 'auto-l0-mark-reviewed', message: errorMessage(error).slice(0, 300) }]
        }
      }

      run.status = 'done'
      run.finishedAt = now()
      run.currentStage = null
      store.saveRun(run)
      emit({ type: 'run', status: 'done' })
    } catch (error) {
      if (isAbort(error) || run.status === 'cancelling') {
        run.status = closing ? 'interrupted' : 'cancelled'
        run.finishedAt = now()
        run.currentStage = null
        run.error = closing ? 'Host 关闭时运行被中止，已标记 interrupted' : '用户取消'
        store.saveRun(run)
        emit({ type: 'run', status: run.status })
      } else {
        run.status = 'failed'
        run.finishedAt = now()
        run.currentStage = null
        run.error = errorMessage(error).slice(0, 600)
        run.errors = [...(run.errors ?? []), { stage: 'run', message: run.error }]
        store.saveRun(run)
        emit({ type: 'run', status: 'failed', error: run.error })
      }
    } finally {
      const active = activeRuns.get(connectionId)
      if (active && active.runId === runId) activeRuns.delete(connectionId)
    }
  }

  function startAudit(connectionId, options = {}) {
    ready()
    if (!store.getConnection(connectionId)) throw new OvmemError('connection-not-found', '连接不存在', 404)
    if (activeRuns.has(connectionId) || executor.isRunning(connectionId) || batchRunning.has(connectionId)) throw new OvmemError('busy', '该连接已有体检或执行任务正在运行', 409)
    const run = {
      id: `run_${randomUUID()}`, connectionId, kind: 'audit', trigger: options.trigger ?? 'manual', status: 'running',
      createdAt: now(), startedAt: now(), finishedAt: null, currentStage: 'starting', stages: [],
      options: { full: options.full !== false }, errors: [], report: null, snapshotId: null,
    }
    store.saveRun(run)
    store.appendEvent(run.id, { type: 'run', status: 'running', trigger: run.trigger }, now())
    const controller = new AbortController()
    activeRuns.set(connectionId, { runId: run.id, controller })
    const promise = processAudit(run.id, connectionId, options, controller).catch((error) => {
      log(`ovmem run ${run.id} failed: ${errorMessage(error)}`)
      const current = store.getRun(run.id)
      if (current) store.saveRun({ ...current, status: 'failed', finishedAt: now(), error: errorMessage(error).slice(0, 500) })
    }).finally(() => {
      runPromises.delete(run.id)
    })
    runPromises.set(run.id, promise)
    return summaries(run.id)
  }

  function summaries(runId) {
    const run = store.getRun(runId)
    return summarizeRun(run)
  }

  async function runAuditNow(connectionId, options = {}) {
    const started = startAudit(connectionId, options)
    return waitForRun(started.id)
  }

  async function waitForRun(runId) {
    const promise = runPromises.get(runId)
    if (promise) await promise
    const run = store.getRun(runId)
    if (!run) throw new OvmemError('run-not-found', '体检记录不存在', 404)
    return summarizeRun(run)
  }

  function cancelRun(runId) {
    ready()
    const run = store.getRun(runId)
    if (!run) throw new OvmemError('run-not-found', '体检记录不存在', 404)
    if (!['queued', 'running'].includes(run.status)) {
      if (run.status === 'cancelling') return summarizeRun(run)
      throw new OvmemError('bad-state', '该体检已结束，不能取消', 409)
    }
    run.status = 'cancelling'
    store.saveRun(run)
    try { store.appendEvent(runId, { type: 'run', status: 'cancelling' }, now()) } catch { /* ignore */ }
    const active = activeRuns.get(run.connectionId)
    if (active && active.runId === runId) active.controller.abort()
    return summarizeRun(store.getRun(runId))
  }

  function getRunEvents(runId, after = 0, limit = 400) {
    const run = store.getRun(runId)
    if (!run) throw new OvmemError('run-not-found', '体检记录不存在', 404)
    return { run: summarizeRun(run), ...store.listEvents(runId, after, limit) }
  }

  // -- state / views -------------------------------------------------------
  function listItemsPage(connectionId, options = {}) {
    let items = store.listItems(connectionId)
    const type = typeof options.type === 'string' ? options.type : ''
    const tier = typeof options.tier === 'string' ? options.tier : ''
    const query = typeof options.q === 'string' ? options.q.trim().toLowerCase() : ''
    const tag = typeof options.tag === 'string' ? options.tag.trim().toLowerCase() : ''
    if (type) items = items.filter(item => item.type === type)
    if (tier) items = items.filter(item => item.value?.tier === tier)
    if (query) items = items.filter(item => `${item.uri}\n${item.title}\n${String(item.body ?? '').slice(0, 1200)}`.toLowerCase().includes(query))
    if (tag) {
      items = items.filter(item => {
        const raw = item.fields?.tags ?? item.fields?.tag
        const tags = Array.isArray(raw) ? raw.map(String) : (typeof raw === 'string' ? raw.split(/[,\s]+/) : [])
        return tags.some(entry => entry.toLowerCase().includes(tag))
      })
    }
    const total = items.length
    const offset = Math.max(0, Number(options.offset ?? 0) || 0)
    const limit = Math.max(1, Math.min(500, Number(options.limit ?? 100) || 100))
    return { total, offset, limit, items: items.slice(offset, offset + limit).map(summarizeItem) }
  }

  function getItemDetail(connectionId, uri) {
    const item = store.getItem(connectionId, uri)
    if (!item) throw new OvmemError('item-not-found', '快照中没有这条记忆', 404)
    return { item: { ...summarizeItem(item), body: item.body ?? '', raw: item.raw ?? item.body ?? '' } }
  }

  function readSnapshotArchive(connectionId, snapshotId) {
    const snapshot = store.getSnapshot(snapshotId)
    if (!snapshot || snapshot.connectionId !== connectionId) throw new OvmemError('snapshot-not-found', '快照不存在', 404)
    const artifactId = snapshot.artifact?.id
    if (!artifactId) throw new OvmemError('snapshot-artifact-missing', '该快照没有留存完整内容归档', 404)
    const artifact = store.readArtifact(artifactId, connectionId)
    if (!artifact || artifact.missing === true) throw new OvmemError('snapshot-artifact-missing', '快照归档文件缺失或已被清理', 404)
    let parsed
    try { parsed = JSON.parse(artifact.data.toString('utf8')) } catch { throw new OvmemError('bad-snapshot-archive', '快照归档无法解析', 500) }
    return { snapshot, items: Array.isArray(parsed.items) ? parsed.items : [] }
  }

  function getSnapshotDetail(connectionId, snapshotId) {
    ready()
    const { snapshot, items } = readSnapshotArchive(connectionId, snapshotId)
    return {
      snapshot,
      items: items.map(item => ({ ...summarizeItem(item), body: item.body ?? '', raw: item.raw ?? item.body ?? '' })),
    }
  }

  function compareSnapshots(connectionId, fromId, toId) {
    ready()
    const from = readSnapshotArchive(connectionId, fromId)
    const to = readSnapshotArchive(connectionId, toId)
    const mapFrom = new Map(from.items.map(item => [item.uri, item]))
    const mapTo = new Map(to.items.map(item => [item.uri, item]))
    const added = []
    const removed = []
    const modified = []
    for (const [uri, item] of mapTo) {
      const before = mapFrom.get(uri)
      if (before === undefined) { added.push({ uri, title: item.title ?? '' }); continue }
      const beforeHash = before.rawHash ?? before.normHash ?? ''
      const afterHash = item.rawHash ?? item.normHash ?? ''
      if (beforeHash !== afterHash || before.body !== item.body) {
        modified.push({
          uri, title: item.title ?? before.title ?? '', fromHash: beforeHash, toHash: afterHash,
          fromExcerpt: String(before.body ?? '').slice(0, 240), toExcerpt: String(item.body ?? '').slice(0, 240),
        })
      }
    }
    for (const [uri, item] of mapFrom) if (!mapTo.has(uri)) removed.push({ uri, title: item.title ?? '' })
    return {
      connectionId,
      from: { id: from.snapshot.id, createdAt: from.snapshot.createdAt, count: from.snapshot.count ?? from.items.length },
      to: { id: to.snapshot.id, createdAt: to.snapshot.createdAt, count: to.snapshot.count ?? to.items.length },
      counts: { added: added.length, removed: removed.length, modified: modified.length },
      added, removed, modified,
    }
  }

  function getState(connectionId, options = {}) {
    ready()
    const serverTimezone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local' } catch { return 'local' } })()
    const serverUtcOffsetMinutes = -new Date().getTimezoneOffset()
    const connections = listConnections()
    const selectedId = typeof connectionId === 'string' && connectionId.length > 0 ? connectionId : (connections[0]?.id ?? null)
    const connection = selectedId !== null && connections.some(item => item.id === selectedId) ? getConnectionPublic(selectedId) : null
    if (connection === null) {
      return { connections, connection: null, settings: null, runs: [], findings: [], proposals: [], snapshots: [], items: { total: 0, offset: 0, limit: 0, items: [] }, tombstones: [], changes: [], golden: [], evalRuns: [], activeRun: null, serverTimezone, serverUtcOffsetMinutes, freshnessCheck: null }
    }
    const runs = store.listRuns(selectedId, 20).map(summarizeRun)
    const active = activeRuns.get(selectedId)
    const activeRun = active ? summarizeRun(store.getRun(active.runId)) : (runs.find(run => ['running', 'queued', 'cancelling'].includes(run.status)) ?? null)
    const findings = store.listFindings(selectedId)
    const statusFilter = typeof options.findingsStatus === 'string' && options.findingsStatus.length > 0 ? options.findingsStatus : undefined
    return {
      connections,
      connection,
      settings: store.getSettings(selectedId),
      hasEmbeddingSecret: store.hasEmbeddingSecret(selectedId),
      suppressions: store.getSuppressions(selectedId),
      runs,
      activeRun,
      latestRun: runs.find(run => run.status === 'done') ?? runs[0] ?? null,
      freshnessCheck: store.getFreshnessCheckpoint(selectedId),
      findings: statusFilter ? findings.filter(finding => finding.status === statusFilter) : findings,
      proposals: store.listProposals(selectedId),
      snapshots: store.listSnapshots(selectedId, 10),
      items: listItemsPage(selectedId, { offset: options.itemsOffset ?? 0, limit: options.itemsLimit ?? 100, type: options.itemsType, tier: options.itemsTier, q: options.itemsQuery, tag: options.itemsTag }),
      tombstones: store.listTombstones(selectedId),
      changes: store.listChanges(selectedId, 100),
      golden: store.listGoldens(selectedId),
      evalRuns: store.listEvalRuns(selectedId, 10),
      artifacts: store.listArtifacts(selectedId).slice(0, 50).map(record => ({ ...record, path: undefined })),
      serverTimezone,
      serverUtcOffsetMinutes,
    }
  }

  // -- scheduler -----------------------------------------------------------
  function parseHm(value, fallback) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value ?? ''))
    if (!match) return fallback
    return Number(match[1]) * 60 + Number(match[2])
  }
  function isBackupWindow(date) {
    const minutes = date.getHours() * 60 + date.getMinutes()
    return minutes >= 3 * 60 + 15 && minutes <= 3 * 60 + 45
  }
  function schedulerTick(options = {}) {
    ready()
    if (closing) return { started: [], skipped: ['closing'] }
    const date = options.now instanceof Date ? options.now : new Date(options.now ?? now())
    const catchup = options.catchup === true
    const started = []
    const skipped = []
    if (isBackupWindow(date) && catchup !== true) return { started, skipped: ['backup-window'] }
    const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const weekStart = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay())
    const weekKey = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const minutes = date.getHours() * 60 + date.getMinutes()
    for (const connection of store.listConnections()) {
      const settings = store.getSettings(connection.id)
      if (settings.scheduleEnabled !== true) continue
      if (activeRuns.has(connection.id) || executor.isRunning(connection.id)) { skipped.push(`${connection.id}:busy`); continue }
      const state = isRecord(settings.scheduleState) ? settings.scheduleState : {}
      let trigger = null
      if (settings.monthlyEnabled === true && date.getDate() === Number(settings.monthlyDay) && minutes >= parseHm(settings.monthlyTime, 600) && state.monthlyKey !== monthKey) trigger = 'schedule-monthly'
      else if (settings.weeklyEnabled === true && date.getDay() === Number(settings.weeklyDay) && minutes >= parseHm(settings.weeklyTime, 600) && state.weeklyKey !== weekKey) trigger = 'schedule-weekly'
      else if (settings.dailyEnabled === true && state.dailyKey !== dayKey && (minutes >= parseHm(settings.dailyTime, 600) || catchup === true)) trigger = 'schedule-daily'
      if (trigger === null) continue
      try {
        startAudit(connection.id, { trigger, full: trigger !== 'schedule-daily', deep: trigger === 'schedule-monthly' })
        const nextState = {
          ...state,
          ...(trigger === 'schedule-daily' ? { dailyKey: dayKey } : {}),
          ...(trigger === 'schedule-weekly' ? { weeklyKey: weekKey, dailyKey: dayKey } : {}),
          ...(trigger === 'schedule-monthly' ? { monthlyKey: monthKey, weeklyKey: weekKey, dailyKey: dayKey } : {}),
          lastTriggerAt: now(), lastTrigger: trigger,
        }
        store.saveSettings(connection.id, { scheduleState: nextState }, settings.rev)
        started.push({ connectionId: connection.id, trigger })
      } catch (error) {
        skipped.push(`${connection.id}:${errorMessage(error).slice(0, 120)}`)
      }
    }
    return { started, skipped }
  }

  function startScheduler(options = {}) {
    if (schedulerTimer !== null) return
    const intervalMs = Math.max(1000, Number(options.intervalMs ?? 60000))
    schedulerTimer = setInterval(() => {
      if (Date.now() - lastSchedulerTick < Math.min(intervalMs, 5000)) return
      lastSchedulerTick = Date.now()
      try {
        schedulerTick({ catchup: schedulerCatchup })
        schedulerCatchup = false
      } catch (error) { log(`ovmem scheduler tick failed: ${errorMessage(error)}`) }
    }, intervalMs)
    schedulerTimer.unref?.()
    // Kick a catch-up tick soon after startup (Host-alive only, no new service).
    const kick = setTimeout(() => {
      try {
        schedulerTick({ catchup: schedulerCatchup })
        schedulerCatchup = false
      } catch (error) { log(`ovmem scheduler kick failed: ${errorMessage(error)}`) }
    }, 1500)
    kick.unref?.()
  }

  function stopScheduler() {
    if (schedulerTimer !== null) { clearInterval(schedulerTimer); schedulerTimer = null }
  }

  function shutdown() {
    closing = true
    stopScheduler()
    for (const { controller, runId } of activeRuns.values()) {
      try { controller.abort() } catch { /* ignore */ }
      const run = store.getRun(runId)
      if (run && ['running', 'cancelling', 'queued'].includes(run.status)) {
        const next = { ...run, status: 'interrupted', finishedAt: now(), error: 'Host 关闭时运行被中止，已标记 interrupted' }
        if (Array.isArray(next.stages)) next.stages = next.stages.map(stage => stage.status === 'running' ? { ...stage, status: 'interrupted' } : stage)
        try { store.saveRun(next) } catch { /* ignore */ }
      }
    }
    activeRuns.clear()
  }

  return {
    store, executor,
    ready, shutdown,
    listConnections, getConnection: getConnectionPublic, saveConnection, probeConnection, deleteConnection,
    getSettings: (connectionId) => store.getSettings(connectionId),
    saveSettings, saveGolden, deleteGolden,
    startAudit, runAuditNow, waitForRun, cancelRun, getRunEvents,
    createProposal, createFreshProposal, refreshFreshness, updateProposal, approveProposal, rejectProposal, rejectFinding, dismissType,
    createRestoreProposal, createDeleteProposal, createRestoreSnapshotProposal, generateCanonicalDraft, rollbackChange,
    undoFinding, undoDismissType, batchApproveProposals, testConnectionInput,
    listItemsPage, getItemDetail, getSnapshotDetail, compareSnapshots, getState,
    schedulerTick, startScheduler, stopScheduler,
  }
}
