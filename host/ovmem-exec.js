/**
 * Proposal state machine, approved official execution and rollback for 记忆体检.
 *
 * Writes to OV happen only here and only after an explicit approval call.
 * Every mutation is preceded by a stale-hash check and a local backup (plus an
 * official snapshot when the connection supports it), followed by read-back
 * verification. Official `ov compile memory` must report a task id; its task is
 * polled to a terminal state and `errors` is inspected before anything is
 * called successful. Failures keep a backup and expose rollback.
 */
import { randomUUID, createHash } from 'node:crypto'
import {
  proposalForFinding, proposalApprovalCheck, transitionProposal, validateProposalPatch,
  riskForAction, scopeDirForUri, clip, fileNameOf, parseMemoryContent, normalizeText, stableHash,
  isPlaceholderContent, OVMEM_DEFAULT_SETTINGS, isCoreOrIdentityMemory, mergeMemoryMetadata,
  validateProposalMetadata, proposalFindingIds, sameCompileIntent,
} from './ovmem.js'
import { OvmemError } from './ovmem-store.js'

function sha256(text) { return createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex') }
function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function errorMessage(error) { return String(error?.message ?? error ?? 'unknown error') }
function compactError(error) { return { code: typeof error?.code === 'string' ? error.code : 'error', message: errorMessage(error).slice(0, 600) } }
function defaultSleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }
function nowIso(ms) { return new Date(ms).toISOString() }
/** v0.4.x create mode may drop trailing newlines on read; tolerate only that. */
function sameTextIgnoringTrailingNewlines(a, b) {
  const left = String(a ?? '').replace(/\r\n/g, '\n').replace(/\n+$/, '')
  const right = String(b ?? '').replace(/\r\n/g, '\n').replace(/\n+$/, '')
  return left === right
}

export function extractCompileResult(task) {
  const queue = [task]
  const visited = new Set()
  while (queue.length > 0) {
    const current = queue.shift()
    if (!isRecord(current) || visited.has(current)) continue
    visited.add(current)
    if (Array.isArray(current.adds) || Array.isArray(current.updates) || Array.isArray(current.deletes) || Array.isArray(current.errors)) {
      return {
        adds: Array.isArray(current.adds) ? current.adds.filter(uri => typeof uri === 'string') : [],
        updates: Array.isArray(current.updates) ? current.updates.filter(uri => typeof uri === 'string') : [],
        deletes: Array.isArray(current.deletes) ? current.deletes.filter(uri => typeof uri === 'string') : [],
        errors: Array.isArray(current.errors) ? current.errors.map(entry => isRecord(entry) ? (entry.message ?? JSON.stringify(entry)) : String(entry)) : [],
        memoryType: current.memory_type ?? null,
        traceId: current.trace_id ?? null,
        totalAdds: Number(current.total_adds ?? 0),
        totalUpdates: Number(current.total_updates ?? 0),
        totalDeletes: Number(current.total_deletes ?? 0),
      }
    }
    for (const value of Object.values(current)) {
      if (isRecord(value)) queue.push(value)
      else if (Array.isArray(value)) for (const entry of value) if (isRecord(entry)) queue.push(entry)
    }
  }
  return null
}

export function createOvmemExecutor(deps) {
  const store = deps.store
  const getAdapter = deps.getAdapter
  const log = deps.log ?? (() => {})
  const now = deps.now ?? (() => Date.now())
  const sleep = deps.sleep ?? defaultSleep
  const newId = deps.newId ?? (() => randomUUID())
  const pollIntervalMs = deps.pollIntervalMs ?? 1500
  const maxPollMs = deps.maxPollMs ?? 10 * 60 * 1000
  const runningConnections = new Set()

  function requireConnection(connectionId) {
    const connection = store.getConnection(connectionId)
    if (!connection) throw new OvmemError('connection-not-found', '连接不存在', 404)
    return connection
  }

  function requireProposal(id) {
    const proposal = store.getProposal(id)
    if (!proposal) throw new OvmemError('proposal-not-found', '提案不存在', 404)
    return proposal
  }

  function setProposal(proposal, patch) {
    Object.assign(proposal, patch, { updatedAt: now() })
    store.saveProposal(proposal)
    return proposal
  }

  function setFindingStatus(findingId, status, extra = {}) {
    if (!findingId) return undefined
    try {
      return store.updateFinding(findingId, { status, ...extra }, now())
    } catch { return undefined }
  }

  /** Status updates apply to every finding sharing the proposal. */
  function setProposalFindings(proposal, status, extra = {}) {
    for (const findingId of proposalFindingIds(proposal)) setFindingStatus(findingId, status, extra)
  }

  function auditEvent(runId, payload) {
    if (!runId) return
    try { store.appendEvent(runId, payload, now()) } catch { /* run may be gone */ }
  }

  // -- proposal creation / editing / rejection ---------------------------
  function createProposal(connectionId, findingId, patch = {}) {
    const finding = store.getFinding(findingId)
    if (!finding || finding.connectionId !== connectionId) throw new OvmemError('finding-not-found', '该发现不存在', 404)
    if (finding.status === 'rejected' || finding.status === 'dismissed') throw new OvmemError('finding-closed', '该发现已被驳回或忽略，请重新体检后再处理', 409)
    if (finding.type === 'official-health' || (finding.proposedAction === 'none' && finding.type === 'broken')) {
      throw new OvmemError('no-action', '这类发现没有可执行的写操作，只能查看或忽略', 400)
    }
    // Reuse an open proposal for the same finding.
    const existing = store.listProposals(connectionId).find(item => proposalFindingIds(item).includes(findingId) && ['proposed', 'approved', 'executing', 'applied'].includes(item.status))
    if (existing) return existing
    const base = proposalForFinding(finding, now())
    base.id = `p_${newId()}`
    if (patch.action !== undefined) {
      if (!['local-archive', 'mark-reviewed'].includes(patch.action)) throw new OvmemError('bad-proposal', '只能创建发现默认动作对应的提案', 400)
      base.action = patch.action
      base.needsContent = false
      base.content = ''
    }
    for (const key of ['scope', 'instruction', 'content', 'summary']) if (patch[key] !== undefined) base[key] = patch[key]
    if (patch.metadata !== undefined) {
      const metadataCheck = validateProposalMetadata(patch.metadata)
      if (!metadataCheck.ok) throw new OvmemError('bad-proposal', metadataCheck.error, 400)
      base.metadata = { ...(base.metadata ?? {}), ...patch.metadata }
    }
    if (patch.args !== undefined) base.args = patch.args
    if (base.action === 'compile-memory' && base.args === undefined) {
      const defaultArgs = store.getSettings(connectionId).compileArgs
      if (defaultArgs !== null && defaultArgs !== undefined) base.args = defaultArgs
    }
    if (typeof base.content === 'string' && base.content.trim().length > 0) base.needsContent = false
    if (base.action !== 'rewrite-memory' && base.action !== 'compile-memory' && base.needsContent === true) base.needsContent = false
    base.risk = riskForAction(base.action)
    if (base.action === 'rewrite-memory') {
      const targetItem = base.targetUri ? store.getItem(connectionId, base.targetUri) : undefined
      const core = isCoreOrIdentityMemory({
        uri: base.targetUri,
        title: targetItem?.title ?? finding.title,
        body: targetItem?.body ?? '',
        excerpt: finding.evidence?.a?.excerpt ?? '',
      })
      if (core.core) base.risk = 'L2'
    }
    const check = validateProposalPatch(base.action, base, { allowEmptyContent: base.needsContent === true })
    if (!check.ok && !(base.action === 'rewrite-memory' && base.needsContent === true)) throw new OvmemError('bad-proposal', check.error, 400)
    if (base.expectedHashes && Object.keys(base.expectedHashes).length === 0 && finding.evidence?.a?.hash) base.expectedHashes = { [finding.evidence.a.uri]: finding.evidence.a.hash }
    if (base.action === 'compile-memory') {
      // One official compile is a whole-directory consolidation, so all
      // findings asking for the same scope + instruction + args share one
      // proposal (and one approval) instead of queueing duplicate compiles.
      const shareable = store.listProposals(connectionId).find(item => item.status === 'proposed' && sameCompileIntent(item, base))
      if (shareable) {
        const findingIds = proposalFindingIds(shareable)
        if (!findingIds.includes(findingId)) findingIds.push(findingId)
        const expectedHashes = { ...(shareable.expectedHashes ?? {}) }
        const hashUri = finding.evidence?.a?.uri
        const hash = finding.evidence?.a?.hash
        if (typeof hashUri === 'string' && hashUri.length > 0 && typeof hash === 'string' && hash.length > 0) expectedHashes[hashUri] = hash
        const secondUri = finding.evidence?.b?.uri
        const secondHash = finding.evidence?.b?.hash
        if (['dup-exact', 'dup-near'].includes(finding.type) && typeof secondUri === 'string' && secondUri.length > 0 && typeof secondHash === 'string' && secondHash.length > 0) expectedHashes[secondUri] = secondHash
        const next = { ...shareable, findingIds, expectedHashes, updatedAt: now() }
        store.saveProposal(next)
        setFindingStatus(findingId, 'accepted', { proposalId: next.id })
        return next
      }
    }
    store.saveProposal(base)
    setFindingStatus(findingId, 'accepted', { proposalId: base.id })
    return base
  }

  function updateProposal(proposalId, patch = {}) {
    const proposal = requireProposal(proposalId)
    if (proposal.status !== 'proposed') throw new OvmemError('bad-state', '只有待审批的提案可以修改', 409)
    const next = { ...proposal }
    for (const key of ['scope', 'instruction', 'content', 'summary', 'args']) if (patch[key] !== undefined) next[key] = patch[key]
    if (patch.metadata !== undefined) {
      const metadataCheck = validateProposalMetadata(patch.metadata)
      if (!metadataCheck.ok) throw new OvmemError('bad-proposal', metadataCheck.error, 400)
      next.metadata = { ...(next.metadata ?? {}), ...patch.metadata }
    }
    if (typeof next.content === 'string' && next.content.trim().length > 0 && proposal.action === 'rewrite-memory') next.needsContent = false
    const check = validateProposalPatch(next.action, next)
    if (!check.ok && !(next.action === 'rewrite-memory' && String(next.content ?? '').trim().length === 0)) throw new OvmemError('bad-proposal', check.error, 400)
    if (next.action === 'rewrite-memory' && String(next.content ?? '').trim().length === 0) next.needsContent = true
    return setProposal(proposal, next)
  }

  function rejectFinding(connectionId, findingId, reason = '') {
    const finding = store.getFinding(findingId)
    if (!finding || finding.connectionId !== connectionId) throw new OvmemError('finding-not-found', '该发现不存在', 404)
    return store.updateFinding(findingId, { status: 'rejected', resolution: { reason: String(reason || '未说明').slice(0, 200), at: now() } }, now())
  }

  function dismissType(connectionId, type, reason = '') {
    if (typeof type !== 'string' || type.length === 0) throw new OvmemError('bad-type', '缺少发现类型', 400)
    store.setSuppression(connectionId, type, true, reason)
    let count = 0
    for (const finding of store.listFindings(connectionId, 'open')) {
      if (finding.type !== type) continue
      store.updateFinding(finding.id, { status: 'dismissed', resolution: { reason: String(reason || '忽略此类').slice(0, 200), at: now() } }, now())
      count += 1
    }
    return { type, dismissed: count }
  }

  function approveProposal(proposalId, input = {}) {
    const proposal = requireProposal(proposalId)
    if (input && typeof input.content === 'string' && proposal.action === 'rewrite-memory' && proposal.status === 'proposed') {
      proposal.content = input.content
      if (input.content.trim().length > 0) proposal.needsContent = false
    }
    const check = proposalApprovalCheck(proposal, input)
    if (!check.ok) throw new OvmemError('approval-denied', check.error, 400)
    if (proposal.risk === 'L2' && input?.confirm !== true) throw new OvmemError('confirm-required', 'L2 操作必须逐条确认', 400)
    proposal.status = transitionProposal(proposal.status, 'approve')
    proposal.approvedAt = now()
    proposal.approvedBy = typeof input?.operator === 'string' ? input.operator.slice(0, 80) : 'local-user'
    proposal.confirmed = input?.confirm === true
    setProposal(proposal, {})
    return proposal
  }

  function rejectProposal(proposalId) {
    const proposal = requireProposal(proposalId)
    if (proposal.status !== 'proposed') throw new OvmemError('bad-state', '只有待审批的提案可以驳回', 409)
    proposal.status = transitionProposal(proposal.status, 'reject')
    setProposal(proposal, {});
    setProposalFindings(proposal, 'rejected', { resolution: { reason: '提案已驳回', at: now() } })
    return proposal
  }

  function checkTargetHash(connection, proposal) {
    const targetUri = proposal.targetUri || proposal.evidence?.a?.uri
    if (!targetUri) return { ok: false, error: '缺少目标 URI' }
    const expected = proposal.expectedHashes && typeof proposal.expectedHashes === 'object' ? proposal.expectedHashes[targetUri] : ''
    return { ok: true, uri: targetUri, expected: typeof expected === 'string' ? expected : '' }
  }

  async function backupTarget(connectionId, adapter, proposal, uris) {
    const items = []
    for (const uri of uris) {
      try {
        const read = await adapter.readContent(uri)
        items.push({ uri, existed: true, raw: read.content, hash: sha256(read.content) })
      } catch (error) {
        const code = String(error?.code ?? '')
        const status = Number(error?.status ?? 0)
        if (code === 'NOT_FOUND' || status === 404) items.push({ uri, existed: false, raw: '', hash: '' })
        else throw error
      }
    }
    const artifact = store.writeArtifact({
      connectionId, kind: 'backup', ext: 'json', mime: 'application/json',
      data: JSON.stringify({ version: 1, proposalId: proposal.id, at: now(), items }, null, 2),
      name: `backup ${proposal.id}.json`, meta: { proposalId: proposal.id, uris },
    })
    return { artifact, items }
  }

  async function backupScope(connectionId, adapter, proposal, scope) {
    const stored = store.listItems(connectionId).filter(item => item.uri.startsWith(scope))
    const items = stored.map(item => ({ uri: item.uri, existed: true, raw: item.raw ?? item.body ?? '', hash: item.rawHash || sha256(item.raw ?? item.body ?? '') }))
    const uris = new Set(items.map(item => item.uri))
    for (const uri of Object.keys(proposal.expectedHashes ?? {})) {
      if (uris.has(uri)) continue
      try {
        const read = await adapter.readContent(uri)
        items.push({ uri, existed: true, raw: read.content, hash: sha256(read.content) })
        uris.add(uri)
      } catch (error) {
        const status = Number(error?.status ?? 0)
        if (String(error?.code ?? '') === 'NOT_FOUND' || status === 404) {
          items.push({ uri, existed: false, raw: '', hash: '' })
          uris.add(uri)
        } else throw error
      }
    }
    const artifact = store.writeArtifact({
      connectionId, kind: 'backup', ext: 'json', mime: 'application/json',
      data: JSON.stringify({ version: 1, proposalId: proposal.id, scope, at: now(), items }, null, 2),
      name: `backup-scope ${proposal.id}.json`, meta: { proposalId: proposal.id, scope, count: items.length },
    })
    return { artifact, items }
  }

  async function tryOfficialSnapshot(adapter, connection, message, paths) {
    if (connection?.probe?.snapshot?.status !== 'available') return { attempted: false, ok: false, reason: '官方快照不可用，已使用本地受影响条目备份' }
    try {
      const result = await adapter.snapshotCommit(message, paths)
      const commit = typeof result === 'string' ? result : (result?.commit_oid ?? result?.commit ?? result?.oid ?? result?.id ?? null)
      return { attempted: true, ok: true, commit: typeof commit === 'string' ? commit : null, result: isRecord(result) ? clip(JSON.stringify(result), 800) : null }
    } catch (error) {
      return { attempted: true, ok: false, reason: `官方快照创建失败，已保留本地备份继续：${errorMessage(error).slice(0, 300)}` }
    }
  }

  async function verifyContent(adapter, uri, expectedHash, expectedRaw) {
    try {
      const read = await adapter.readContent(uri)
      const actual = sha256(read.content)
      const ok = actual === expectedHash || (typeof expectedRaw === 'string' && sameTextIgnoringTrailingNewlines(read.content, expectedRaw))
      return { ok, actual, expected: expectedHash }
    } catch (error) {
      return { ok: false, error: compactError(error) }
    }
  }

  async function verifyMissing(adapter, uri) {
    try {
      await adapter.readContent(uri)
      return { ok: false, reason: '删除后仍能读到目标内容' }
    } catch (error) {
      const status = Number(error?.status ?? 0)
      const code = String(error?.code ?? '')
      if (status === 404 || code === 'NOT_FOUND') return { ok: true }
      return { ok: false, reason: `删除后回读失败：${errorMessage(error).slice(0, 200)}` }
    }
  }

  async function pollTask(adapter, taskId, signal) {
    const started = now()
    let last = null
    while (true) {
      if (signal?.aborted) return { ok: false, timedOut: false, aborted: true, last, message: '轮询已取消' }
      try {
        last = await adapter.taskStatus(taskId)
      } catch (error) {
        return { ok: false, timedOut: false, last, message: `任务状态查询失败：${errorMessage(error).slice(0, 300)}` }
      }
      const status = String(last?.status ?? last?.state ?? last?.task_status ?? '').toLowerCase()
      if (['completed', 'success', 'succeeded', 'done'].includes(status)) return { ok: true, terminal: 'completed', last }
      if (['failed', 'error', 'cancelled', 'canceled'].includes(status)) return { ok: false, terminal: status, last, message: `官方任务终态为 ${status}` }
      if (now() - started > maxPollMs) return { ok: false, timedOut: true, last, message: `官方任务轮询超时（${maxPollMs} ms），task_id=${taskId}` }
      await sleep(Math.max(0, pollIntervalMs))
    }
  }

  async function executeArchiveLike(connectionId, connection, adapter, proposal, action) {
    const target = checkTargetHash(connection, proposal)
    if (!target.ok) return failBeforeMutation(proposal, target.error)
    let read
    try { read = await adapter.readContent(target.uri) } catch (error) {
      const status = Number(error?.status ?? 0)
      if (status === 404 || String(error?.code ?? '') === 'NOT_FOUND') return failBeforeMutation(proposal, '这条记忆在体检之后已被删除，所以这次改动没有执行；请重新体检后再试', 'stale-target')
      throw error
    }
    const currentHash = sha256(read.content)
    if (target.expected && currentHash !== target.expected) return failBeforeMutation(proposal, '这条记忆在体检之后被改过，内容和当时不一样了，所以这次改动没有执行；请重新体检后再试', 'stale-target')
    const { artifact, items } = await backupTarget(connectionId, adapter, proposal, [target.uri])
    const parsed = parseMemoryContent(read.content)
    const snapshot = await tryOfficialSnapshot(adapter, connection, `ovmem archive ${proposal.id}`, [target.uri])
    let mutationError = null
    let verified = false
    try {
      await adapter.deleteUri(target.uri)
      const check = await verifyMissing(adapter, target.uri)
      verified = check.ok
      if (!check.ok) mutationError = check.reason
    } catch (error) {
      mutationError = errorMessage(error)
    }
    if (mutationError !== null) {
      return finishChange(proposal, {
        kind: action, result: 'failed', errors: [mutationError.slice(0, 500)], backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { uri: target.uri, hash: currentHash, title: parsed.fields?.topic ?? fileNameOf(target.uri), excerpt: clip(parsed.body, 200) },
        after: { uri: target.uri, deleted: verified, expected: 'official-delete' },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const tombstoneId = `t_${newId()}`
    store.saveTombstone({
      id: tombstoneId, connectionId, uri: target.uri, title: parsed.fields?.topic ?? fileNameOf(target.uri),
      rawHash: currentHash, normHash: stableHash(normalizeText(parsed.body)),
      body: parsed.body, raw: read.content, reason: proposal.summary ?? action, archivedAt: now(),
      proposalId: proposal.id, artifactId: artifact.id,
    })
    return finishChange(proposal, {
      kind: action, result: 'applied', errors: [],
      backupArtifactId: artifact.id, snapshotCommit: snapshot.ok ? snapshot.commit : null,
      snapshotNote: snapshot.ok ? null : snapshot.reason,
      before: { uri: target.uri, hash: currentHash, title: parsed.fields?.topic ?? fileNameOf(target.uri), excerpt: clip(parsed.body, 200) },
      after: { uri: target.uri, deleted: true, tombstoneId, artifactId: artifact.id },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  function failBeforeMutation(proposal, message, code = 'preflight-failed') {
    const change = appendFailedChange(proposal, { kind: proposal.action, result: 'failed', errors: [message], rollbackAvailable: false, before: null, after: null })
    setProposal(proposal, { status: 'failed', errors: [message], errorCode: code, changeId: change.id, rollbackAvailable: false })
    // Nothing was touched: return the findings to open so the freshness check
    // can tell the still-valid ones (adopt again) from the outdated ones, and
    // detach the dead proposal so it no longer shows up on their cards.
    setProposalFindings(proposal, 'open', { resolution: undefined, proposalId: undefined, changeId: undefined })
    setProposal(proposal, { findingIds: [], findingId: undefined })
    return { proposal: requireProposal(proposal.id), change, result: 'failed', error: message }
  }

  function appendFailedChange(proposal, patch) {
    const change = {
      id: `ch_${newId()}`, connectionId: proposal.connectionId, at: now(), proposalId: proposal.id,
      findingId: proposal.findingId ?? null, findingIds: proposalFindingIds(proposal), action: proposal.action, risk: proposal.risk,
      operator: proposal.approvedBy === 'auto-L0' ? 'auto-L0' : 'user',
      taskId: null, errors: [], ...patch,
    }
    store.appendChange(change)
    return change
  }

  function finishChange(proposal, patch) {
    const change = appendFailedChange(proposal, patch)
    const applied = patch.result === 'applied'
    setProposal(proposal, {
      status: applied ? 'applied' : 'failed',
      changeId: change.id,
      errors: patch.errors ?? [],
      rollbackAvailable: patch.rollbackAvailable === true,
      taskId: patch.taskId ?? proposal.taskId ?? null,
      result: patch.after ?? null,
    })
    setProposalFindings(proposal, applied ? 'applied' : (patch.findingStatusAfter ?? 'accepted'), { changeId: change.id })
    return { proposal: requireProposal(proposal.id), change, result: patch.result }
  }

  async function executeLocalArchive(connectionId, adapter, proposal) {
    const uri = proposal.targetUri
    if (!uri) return failBeforeMutation(proposal, '缺少目标 URI')
    const stored = store.getItem(connectionId, uri)
    let raw = stored?.raw ?? stored?.body ?? ''
    let hash = stored?.rawHash ?? sha256(raw)
    let title = stored?.title ?? fileNameOf(uri)
    let body = stored?.body ?? raw
    if (raw.length === 0) {
      try {
        const read = await adapter.readContent(uri)
        raw = read.content; hash = sha256(raw)
        const parsed = parseMemoryContent(raw); body = parsed.body; title = parsed.body ? (parsed.fields?.topic ?? fileNameOf(uri)) : title
      } catch (error) { return failBeforeMutation(proposal, `读取目标失败：${errorMessage(error).slice(0, 300)}`) }
    }
    const artifact = store.writeArtifact({
      connectionId, kind: 'archive', ext: 'json', mime: 'application/json',
      data: JSON.stringify({ version: 1, uri, title, raw, rawHash: hash, archivedAt: now(), proposalId: proposal.id, reason: proposal.summary ?? 'local-archive' }, null, 2),
      name: `archive ${fileNameOf(uri) || 'item'}`, meta: { uri, proposalId: proposal.id },
    })
    const tombstoneId = `t_${newId()}`
    store.saveTombstone({
      id: tombstoneId, connectionId, uri, title, rawHash: hash,
      normHash: stored?.normHash ?? stableHash(normalizeText(body)), body, raw, reason: proposal.summary ?? 'local-archive',
      archivedAt: now(), proposalId: proposal.id, artifactId: artifact.id, localOnly: true,
    })
    return finishChange(proposal, {
      kind: 'local-archive', result: 'applied', errors: [], backupArtifactId: artifact.id,
      snapshotCommit: null, snapshotNote: 'L0 本地动作：不写入 OV，无需官方快照',
      before: { uri, hash, title, excerpt: clip(body, 200) },
      after: { uri, archivedLocally: true, tombstoneId, artifactId: artifact.id },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  async function executeRewrite(connectionId, connection, adapter, proposal) {
    const target = proposal.targetUri
    if (!target) return failBeforeMutation(proposal, '缺少目标 URI')
    const bodyContent = String(proposal.content ?? '')
    if (bodyContent.trim().length === 0) return failBeforeMutation(proposal, '改写内容为空，请先「改一改」填写内容')
    let content = bodyContent
    if (proposal.metadata && typeof proposal.metadata === 'object' && Object.keys(proposal.metadata).length > 0) {
      const metadataCheck = validateProposalMetadata(proposal.metadata)
      if (!metadataCheck.ok) return failBeforeMutation(proposal, metadataCheck.error)
      content = mergeMemoryMetadata(bodyContent, proposal.metadata)
    }
    if (content.length > 2 * 1024 * 1024) return failBeforeMutation(proposal, '改写内容超过 2MB 上限')
    let existing = null
    try { existing = await adapter.readContent(target) } catch (error) {
      const status = Number(error?.status ?? 0)
      if (!(status === 404 || String(error?.code ?? '') === 'NOT_FOUND')) return failBeforeMutation(proposal, `读取目标失败：${errorMessage(error).slice(0, 300)}`)
    }
    const beforeHash = existing === null ? '' : sha256(existing.content)
    const expected = proposal.expectedHashes?.[target] ?? ''
    if (existing !== null && expected && beforeHash !== expected) return failBeforeMutation(proposal, '这条记忆在体检之后被改过，内容和当时不一样了，所以这次改写没有执行；请重新体检后再试', 'stale-target')
    if (existing === null && expected) return failBeforeMutation(proposal, '这条记忆在体检之后已被删除，所以这次改写没有执行；请重新体检后再试', 'stale-target')
    const { artifact } = await backupTarget(connectionId, adapter, proposal, [target])
    const snapshot = await tryOfficialSnapshot(adapter, connection, `ovmem rewrite ${proposal.id}`, [target])
    const expectedHash = sha256(content)
    let writeError = null
    try {
      await adapter.writeContent(target, content, { mode: existing === null ? 'create' : 'replace', wait: false })
    } catch (error) { writeError = errorMessage(error) }
    if (writeError !== null) {
      return finishChange(proposal, {
        kind: 'rewrite-memory', result: 'failed', errors: [writeError.slice(0, 500)], backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: existing === null ? { uri: target, existed: false } : { uri: target, hash: beforeHash, excerpt: clip(existing.content, 200) },
        after: { uri: target, expectedHash },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const verify = await verifyContent(adapter, target, expectedHash, content)
    if (!verify.ok) {
      return finishChange(proposal, {
        kind: 'rewrite-memory', result: 'failed', errors: [`回读校验失败：${JSON.stringify(verify)}`], backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: existing === null ? { uri: target, existed: false } : { uri: target, hash: beforeHash, excerpt: clip(existing.content, 200) },
        after: { uri: target, hash: verify.actual ?? null, expectedHash },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    return finishChange(proposal, {
      kind: 'rewrite-memory', result: 'applied', errors: [], backupArtifactId: artifact.id,
      snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
      before: existing === null ? { uri: target, existed: false } : { uri: target, hash: beforeHash, excerpt: clip(existing.content, 200) },
      after: { uri: target, hash: expectedHash, bytes: Buffer.byteLength(content, 'utf8'), ...(proposal.metadata ? { metadata: proposal.metadata } : {}) },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  async function executeCompile(connectionId, connection, adapter, proposal) {
    const scope = String(proposal.scope ?? '')
    const check = validateProposalPatch('compile-memory', { scope, instruction: proposal.instruction ?? '', args: proposal.args })
    if (!check.ok) return failBeforeMutation(proposal, check.error)
    if (connection.probe?.compileMemory?.status !== 'available') {
      return failBeforeMutation(proposal, connection.probe?.compileMemory?.detail || '该连接不支持官方整理（ov compile memory 未探测为可用）', 'official-compile-unavailable')
    }
    // Preflight: re-read every affected evidence URI and compare audit hashes.
    for (const [uri, expected] of Object.entries(proposal.expectedHashes ?? {})) {
      if (!expected) continue
      try {
        const read = await adapter.readContent(uri)
        if (sha256(read.content) !== expected) return failBeforeMutation(proposal, `这条记忆在体检之后被改过，内容和当时不一样了，所以这次整理没有执行：${uri}。请重新体检后再试。`, 'stale-target')
      } catch (error) {
        return failBeforeMutation(proposal, `这条记忆现在读不到（可能已被删除或移走），所以这次整理没有执行：${uri}。请重新体检后再试。（${errorMessage(error).slice(0, 200)}）`, 'stale-target')
      }
    }
    const { artifact, items } = await backupScope(connectionId, adapter, proposal, scope)
    const snapshot = await tryOfficialSnapshot(adapter, connection, `ovmem before compile ${proposal.id}`, [scope])
    let taskId = ''
    try {
      const result = await adapter.compileMemory({ to: scope, instruction: proposal.instruction, args: proposal.args ?? undefined })
      taskId = typeof result?.taskId === 'string' ? result.taskId : ''
    } catch (error) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', errors: [`官方整理调用失败：${errorMessage(error).slice(0, 400)}`],
        backupArtifactId: artifact.id, snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length }, after: { taskId: null },
        rollbackAvailable: snapshot.ok === true, findingStatusAfter: 'accepted',
      })
    }
    if (taskId.length === 0) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', errors: ['官方整理未返回 task_id，无法轮询与校验；请人工核对'],
        backupArtifactId: artifact.id, snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length }, after: { taskId: null },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const polled = await pollTask(adapter, taskId, deps.signal)
    if (!polled.ok) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', taskId,
        errors: [polled.message ?? '官方任务未成功完成'],
        backupArtifactId: artifact.id, snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length }, after: { taskId, task: polled.last ?? null, terminal: polled.terminal ?? null, timedOut: polled.timedOut === true },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const task = polled.last
    const compile = extractCompileResult(task)
    if (compile === null) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', taskId, errors: ['官方任务 completed 但未找到 adds/updates/deletes/errors 结果，不视为成功'],
        backupArtifactId: artifact.id, snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length }, after: { taskId, task: task ?? null },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const errors = compile.errors.slice()
    const changed = [...compile.adds, ...compile.updates, ...compile.deletes]
    const outside = changed.filter(uri => !uri.startsWith(scope.endsWith('/') ? scope : `${scope}/`))
    if (outside.length > 0) errors.push(`官方返回了 --to 范围外的变更：${outside.slice(0, 5).join(', ')}`)
    if (errors.length > 0) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', taskId, errors: errors.slice(0, 30), backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length },
        after: { taskId, adds: compile.adds, updates: compile.updates, deletes: compile.deletes, counts: { adds: compile.adds.length, updates: compile.updates.length, deletes: compile.deletes.length }, errors: compile.errors, memoryType: compile.memoryType, traceId: compile.traceId },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    // Read-back verification of changed URIs (bounded).
    const verifyErrors = []
    const limit = 100
    for (const uri of [...compile.adds, ...compile.updates].slice(0, limit)) {
      try { await adapter.readContent(uri) } catch (error) { verifyErrors.push(`新增/更新条目回读失败：${uri}`) }
    }
    for (const uri of compile.deletes.slice(0, limit)) {
      const check = await verifyMissing(adapter, uri)
      if (!check.ok) verifyErrors.push(`删除条目回读仍存在：${uri}`)
    }
    if (verifyErrors.length > 0) {
      return finishChange(proposal, {
        kind: 'compile-memory', result: 'failed', taskId, errors: verifyErrors.slice(0, 20), backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
        before: { scope, backedUpItems: items.length },
        after: { taskId, adds: compile.adds, updates: compile.updates, deletes: compile.deletes, counts: { adds: compile.adds.length, updates: compile.updates.length, deletes: compile.deletes.length } },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    return finishChange(proposal, {
      kind: 'compile-memory', result: 'applied', taskId, errors: [], backupArtifactId: artifact.id,
      snapshotCommit: snapshot.ok ? snapshot.commit : null, snapshotNote: snapshot.ok ? null : snapshot.reason,
      before: { scope, backedUpItems: items.length, expectedHashes: proposal.expectedHashes ?? {} },
      after: {
        taskId, adds: compile.adds, updates: compile.updates, deletes: compile.deletes,
        counts: { adds: compile.adds.length, updates: compile.updates.length, deletes: compile.deletes.length },
        errors: [], memoryType: compile.memoryType, traceId: compile.traceId,
      },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  async function executeRestoreArchive(connectionId, connection, adapter, proposal) {
    const tombstoneId = proposal.tombstoneId ?? proposal.payload?.tombstoneId
    const tombstone = tombstoneId ? store.getTombstone(tombstoneId) : store.listTombstones(connectionId).find(item => item.uri === proposal.targetUri && !item.restoredAt)
    if (!tombstone || tombstone.connectionId !== connectionId) return failBeforeMutation(proposal, '找不到可恢复的归档记录')
    const uri = tombstone.uri
    const content = typeof tombstone.raw === 'string' ? tombstone.raw : (typeof tombstone.body === 'string' ? tombstone.body : '')
    if (content.trim().length === 0) return failBeforeMutation(proposal, '归档记录缺少原始正文，无法恢复')
    const { artifact } = await backupTarget(connectionId, adapter, proposal, [uri])
    const snapshot = await tryOfficialSnapshot(adapter, connection, `ovmem restore ${proposal.id}`, [uri])
    const expectedHash = sha256(content)
    let writeError = null
    try { await adapter.writeContent(uri, content, { mode: 'create', wait: false }) } catch (error) { writeError = errorMessage(error) }
    if (writeError !== null) {
      return finishChange(proposal, {
        kind: 'restore-archive', result: 'failed', errors: [writeError.slice(0, 500)], backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, before: { uri, existed: false }, after: { uri, expectedHash, restoredFromTombstone: tombstone.id },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    const verify = await verifyContent(adapter, uri, expectedHash, content)
    if (!verify.ok) {
      return finishChange(proposal, {
        kind: 'restore-archive', result: 'failed', errors: ['恢复后回读校验失败'], backupArtifactId: artifact.id,
        snapshotCommit: snapshot.ok ? snapshot.commit : null, before: { uri, existed: false }, after: { uri, actual: verify.actual ?? null, expectedHash, restoredFromTombstone: tombstone.id },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    store.saveTombstone({ ...tombstone, restoredAt: now(), restoredByProposal: proposal.id })
    return finishChange(proposal, {
      kind: 'restore-archive', result: 'applied', errors: [], backupArtifactId: artifact.id,
      snapshotCommit: snapshot.ok ? snapshot.commit : null, before: { uri, existed: false },
      after: { uri, hash: expectedHash, restoredFromTombstone: tombstone.id, restoredAt: now() },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  async function executeRestoreSnapshot(connectionId, connection, adapter, proposal) {
    const sourceCommit = proposal.payload?.sourceCommit ?? proposal.sourceCommit
    const projectDir = proposal.payload?.projectDir ?? proposal.projectDir ?? proposal.scope
    if (!sourceCommit || !projectDir) return failBeforeMutation(proposal, 'restore-snapshot 需要 sourceCommit 与 projectDir')
    if (connection.probe?.snapshot?.status !== 'available') return failBeforeMutation(proposal, '该连接不支持官方快照恢复', 'snapshot-unavailable')
    const { artifact } = await backupScope(connectionId, adapter, proposal, projectDir)
    // Capture the pre-restore state as a forward snapshot so rollback restores
    // what existed before this restore, not the source snapshot again.
    const preSnapshot = await tryOfficialSnapshot(adapter, connection, `ovmem before snapshot restore ${proposal.id}`, [projectDir])
    let result
    try { result = await adapter.snapshotRestore(sourceCommit, projectDir, { dryRun: false, message: `ovmem rollback ${proposal.id}` }) } catch (error) {
      return finishChange(proposal, {
        kind: 'restore-snapshot', result: 'failed', errors: [errorMessage(error).slice(0, 500)], backupArtifactId: artifact.id,
        snapshotCommit: preSnapshot.ok ? preSnapshot.commit : null, snapshotNote: preSnapshot.ok ? null : preSnapshot.reason,
        before: { projectDir }, after: { sourceCommit, dryRun: false },
        rollbackAvailable: true, findingStatusAfter: 'accepted',
      })
    }
    return finishChange(proposal, {
      kind: 'restore-snapshot', result: 'applied', errors: [], backupArtifactId: artifact.id,
      snapshotCommit: preSnapshot.ok ? preSnapshot.commit : null, snapshotNote: preSnapshot.ok ? null : preSnapshot.reason,
      before: { projectDir }, after: { projectDir, sourceCommit, result: isRecord(result) ? result : null },
      rollbackAvailable: true, findingStatusAfter: 'applied',
    })
  }

  async function executeMarkReviewed(proposal) {
    return finishChange(proposal, {
      kind: 'mark-reviewed', result: 'applied', errors: [], rollbackAvailable: false,
      before: { findingId: proposal.findingId ?? null }, after: { reviewed: true, at: now() },
      findingStatusAfter: 'applied',
    })
  }

  async function runApproved(proposalId) {
    let proposal = requireProposal(proposalId)
    if (proposal.status !== 'approved') throw new OvmemError('bad-state', '提案尚未批准或已执行', 409)
    const connectionId = proposal.connectionId
    if (runningConnections.has(connectionId)) {
      proposal = setProposal(proposal, { status: 'failed', errors: ['该连接已有执行中的提案，请等待其完成'], rollbackAvailable: false })
      return { proposal, result: 'failed', error: 'connection-busy' }
    }
    runningConnections.add(connectionId)
    try {
      proposal.status = transitionProposal(proposal.status, 'execute')
      setProposal(proposal, { startedAt: now() })
      const connection = requireConnection(connectionId)
      const adapter = await getAdapter(connection)
      let outcome
      switch (proposal.action) {
        case 'local-archive': outcome = await executeLocalArchive(connectionId, adapter, proposal); break
        case 'compile-memory': outcome = await executeCompile(connectionId, connection, adapter, proposal); break
        case 'archive-memory': outcome = await executeArchiveLike(connectionId, connection, adapter, proposal, 'archive-memory'); break
        case 'delete-memory':
          if (proposal.risk !== 'L2' || proposal.confirmed !== true) {
            outcome = failBeforeMutation(proposal, 'L2 删除必须逐条确认')
            break
          }
          outcome = await executeArchiveLike(connectionId, connection, adapter, proposal, 'delete-memory'); break
        case 'rewrite-memory': outcome = await executeRewrite(connectionId, connection, adapter, proposal); break
        case 'restore-archive': outcome = await executeRestoreArchive(connectionId, connection, adapter, proposal); break
        case 'restore-snapshot': outcome = await executeRestoreSnapshot(connectionId, connection, adapter, proposal); break
        case 'mark-reviewed': outcome = await executeMarkReviewed(proposal); break
        default: outcome = failBeforeMutation(proposal, `不支持的提案动作 ${proposal.action}`)
      }
      return outcome
    } catch (error) {
      const message = errorMessage(error).slice(0, 500)
      log(`execute ${proposalId} failed: ${message}`)
      const change = appendFailedChange(requireProposal(proposalId), { kind: proposal.action, result: 'failed', errors: [message], rollbackAvailable: Boolean(requireProposal(proposalId).rollbackAvailable) })
      const failed = setProposal(requireProposal(proposalId), { status: 'failed', errors: [message], changeId: change.id })
      setProposalFindings(failed, 'accepted', { resolution: { reason: message, at: now() } })
      return { proposal: failed, change, result: 'failed', error: message }
    } finally {
      runningConnections.delete(connectionId)
    }
  }

  async function rollbackChange(changeId) {
    const change = store.getChange(changeId)
    if (!change) throw new OvmemError('change-not-found', '变更记录不存在', 404)
    if (!['applied', 'failed'].includes(change.result)) throw new OvmemError('not-applied', '只有已应用或执行失败的变更可以回滚', 409)
    if (change.kind === 'rollback') throw new OvmemError('bad-rollback', '回滚记录不能再次回滚', 400)
    if (change.rollbackAvailable !== true) throw new OvmemError('no-rollback', '该变更没有可用的备份或快照，不能回滚', 400)
    const already = store.listChanges(change.connectionId, 500).some(item => item.kind === 'rollback' && item.rolledBackChangeId === changeId && item.result === 'applied')
    if (already) throw new OvmemError('already-rolled-back', '该变更已经回滚过', 409)
    const connection = requireConnection(change.connectionId)
    if (runningConnections.has(change.connectionId)) throw new OvmemError('busy', '该连接已有执行中的操作', 409)
    runningConnections.add(change.connectionId)
    const errors = []
    let result = 'applied'
    let restored = []
    try {
      if (change.kind === 'compile-memory' || change.kind === 'restore-snapshot') {
        // Compile changed several files; per-item local backup restores all known ones, and
        // the official snapshot is the primary whole-scope fallback.
        const adapter = await getAdapter(connection)
        let snapshotOk = false
        if (change.snapshotCommit && connection.probe?.snapshot?.status === 'available') {
          try {
            await adapter.snapshotRestore(change.snapshotCommit, change.before?.scope ?? change.before?.projectDir ?? '', { dryRun: false, message: `ovmem rollback change ${changeId}` })
            snapshotOk = true
          } catch (error) { errors.push(`官方快照恢复失败：${errorMessage(error).slice(0, 300)}`) }
        }
        if (!snapshotOk) {
          // Local per-item restore using the backup artifact.
          const artifact = change.backupArtifactId ? store.readArtifact(change.backupArtifactId, change.connectionId) : undefined
          if (!artifact || artifact.missing === true) errors.push('本地备份产物缺失，无法回滚')
          else {
            const backup = JSON.parse(artifact.data.toString('utf8'))
            const backupUris = new Set()
            for (const item of backup.items ?? []) {
              backupUris.add(item.uri)
              try {
                if (item.existed) {
                  await adapter.writeContent(item.uri, item.raw, { mode: 'replace', wait: false })
                  const verify = await verifyContent(adapter, item.uri, item.hash, item.raw)
                  if (!verify.ok) errors.push(`回滚后回读不一致：${item.uri}`)
                } else {
                  await adapter.deleteUri(item.uri)
                  const check = await verifyMissing(adapter, item.uri)
                  if (!check.ok) errors.push(`回滚删除校验失败：${item.uri}`)
                }
                restored.push(item.uri)
              } catch (error) { errors.push(`回滚条目失败 ${item.uri}：${errorMessage(error).slice(0, 200)}`) }
            }
            // compile may create brand-new files that were not in the pre-run
            // backup; remove those adds as part of the local rollback too.
            const addedUris = Array.isArray(change.after?.adds) ? change.after.adds : []
            for (const uri of addedUris) {
              if (typeof uri !== 'string' || uri.length === 0 || backupUris.has(uri)) continue
              try {
                await adapter.deleteUri(uri)
              } catch (error) {
                const status = Number(error?.status ?? 0)
                if (status === 404 || String(error?.code ?? '') === 'NOT_FOUND') continue
                errors.push(`回滚删除新增条目失败 ${uri}：${errorMessage(error).slice(0, 200)}`)
                continue
              }
              const check = await verifyMissing(adapter, uri)
              if (!check.ok) errors.push(`回滚删除新增条目校验失败：${uri}`)
              else restored.push(uri)
            }
          }
        } else {
          restored.push(change.before?.scope ?? change.before?.projectDir ?? '')
        }
      } else {
        const adapter = await getAdapter(connection)
        const artifact = change.backupArtifactId ? store.readArtifact(change.backupArtifactId, change.connectionId) : undefined
        if (!artifact || artifact.missing === true) throw new Error('本地备份产物缺失，无法回滚')
        const backup = JSON.parse(artifact.data.toString('utf8'))
        for (const item of backup.items ?? []) {
          if (item.existed) {
            await adapter.writeContent(item.uri, item.raw, { mode: 'replace', wait: false })
            const verify = await verifyContent(adapter, item.uri, item.hash, item.raw)
            if (!verify.ok) errors.push(`回滚后回读不一致：${item.uri}`)
          } else {
            await adapter.deleteUri(item.uri)
            const check = await verifyMissing(adapter, item.uri)
            if (!check.ok) errors.push(`回滚删除校验失败：${item.uri}`)
          }
          restored.push(item.uri)
        }
        if (change.after?.tombstoneId) {
          try { store.deleteTombstone(change.after.tombstoneId) } catch { /* ignore */ }
        }
        if (change.action === 'restore-archive' || change.after?.restoredFromTombstone) {
          const tombstone = change.after?.restoredFromTombstone ? store.getTombstone(change.after.restoredFromTombstone) : undefined
          if (tombstone) store.saveTombstone({ ...tombstone, restoredAt: undefined, rollbackAt: now() })
        }
      }
    } catch (error) {
      errors.push(errorMessage(error).slice(0, 400))
    } finally {
      runningConnections.delete(change.connectionId)
    }
    if (errors.length > 0) result = 'failed'
    const rollbackChange = {
      id: `ch_${newId()}`, connectionId: change.connectionId, at: now(), kind: 'rollback',
      rolledBackChangeId: changeId, proposalId: change.proposalId ?? null, findingId: change.findingId ?? null,
      findingIds: Array.isArray(change.findingIds) ? change.findingIds : (change.findingId ? [change.findingId] : []),
      action: 'rollback', risk: change.risk ?? 'L1', operator: 'user',
      taskId: change.taskId ?? null, before: change.after ?? null, after: { restored, sourceChangeId: changeId },
      errors, backupArtifactId: change.backupArtifactId ?? null, snapshotCommit: change.snapshotCommit ?? null,
      result, rollbackAvailable: false,
    }
    store.appendChange(rollbackChange)
    const proposal = change.proposalId ? store.getProposal(change.proposalId) : undefined
    if (result === 'applied') {
      if (proposal) setProposal(proposal, { status: 'rolled_back', rolledBackAt: now(), rollbackChangeId: rollbackChange.id })
      const findingIds = Array.isArray(change.findingIds) ? change.findingIds : (change.findingId ? [change.findingId] : [])
      for (const findingId of findingIds) setFindingStatus(findingId, 'open', { changeId: null, resolution: { reason: '已回滚，重新待处理', at: now() } })
    } else if (proposal) {
      setProposal(proposal, { errors: [`回滚失败：${errors.join('；').slice(0, 500)}`] })
    }
    return { change: rollbackChange, result, errors, restored }
  }

  async function createAndRun(connectionId, { action, findingId, patch = {}, approve = true, input = {} }) {
    let proposal
    if (findingId) {
      proposal = createProposal(connectionId, findingId, { ...patch, ...(action && action !== 'auto' ? {} : {}) })
    } else {
      proposal = proposalForFinding({ type: 'manual', evidence: {}, title: patch.summary ?? '手动提案', connectionId }, now())
      proposal.id = `p_${newId()}`
      proposal.connectionId = connectionId
      proposal.action = action
      proposal.risk = riskForAction(action)
      Object.assign(proposal, patch)
      if (typeof proposal.content === 'string' && proposal.content.trim().length > 0) proposal.needsContent = false
      if (proposal.action !== 'rewrite-memory') proposal.needsContent = false
      proposal.status = 'proposed'
      store.saveProposal(proposal)
    }
    if (!approve) return { proposal }
    const approved = approveProposal(proposal.id, input)
    const outcome = await runApproved(approved.id)
    return { proposal: outcome.proposal, change: outcome.change, result: outcome.result, error: outcome.error }
  }

  return {
    isRunning: (connectionId) => runningConnections.has(connectionId),
    createProposal, updateProposal, rejectFinding, dismissType,
    approveProposal, rejectProposal, runApproved, rollbackChange, createAndRun,
    extractCompileResult,
  }
}
