/**
 * Read-only audit stages for 记忆体检.
 *
 * Snapshot normalization, deterministic structural checks, exact/near
 * duplicates, claim extraction + injected-LLM pair judgement, value tiering,
 * recall regression and tombstone resurrection detection. This module never
 * writes to OV: all official writes live in host/ovmem-exec.js.
 */
import { createHash } from 'node:crypto'
import {
  OVMEM_DEFAULT_SETTINGS, buildRelationPrompt,
  diffSnapshots, evaluateGolden, exactDuplicateGroups, extractClaims, extractFindUris,
  fileNameOf, findNearDuplicatePairs, findResurrectionCandidates, isPlaceholderContent,
  memoryTypeOf, normalizeText, parseMemoryContent, parseRelationOutput, findingFingerprint,
  relationSeverity, stableHash, structuralFindings, titleFromContent, tokenEstimate,
  valueScore, clip, compactText,
} from './ovmem.js'

export function sha256Text(text) {
  return createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex')
}

function errorMessage(error) { return String(error?.message ?? error ?? 'unknown error') }
function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }

/** Collect every file URI under the connection's scope roots via official fs/tree. */
export async function collectSnapshotFiles(adapter, roots, options = {}) {
  const limit = Math.max(1, Number(options.maxItems ?? OVMEM_DEFAULT_SETTINGS.maxItems))
  const seen = new Set()
  const duplicates = []
  const files = []
  const errors = []
  let truncated = false
  for (const root of Array.isArray(roots) ? roots : []) {
    if (typeof root !== 'string' || !root.startsWith('viking://')) continue
    try {
      const entries = await adapter.listTree(root, { signal: options.signal })
      const dirs = []
      for (const entry of entries) {
        if (!isRecord(entry) || typeof entry.uri !== 'string') continue
        if (entry.isDir === true) { dirs.push(entry.uri); continue }
        if (seen.has(entry.uri)) {
          if (!duplicates.includes(entry.uri)) duplicates.push(entry.uri)
          continue
        }
        if (files.length >= limit) { truncated = true; break }
        seen.add(entry.uri)
        files.push({ uri: entry.uri, size: Number(entry.size ?? 0), modTime: entry.modTime ?? entry.mtime ?? null, relPath: entry.rel_path ?? '', name: entry.name ?? '' })
      }
      if (truncated) break
    } catch (error) {
      errors.push({ root, message: errorMessage(error), code: error?.code ?? 'tree-failed' })
    }
  }
  files.sort((a, b) => a.uri.localeCompare(b.uri))
  return { files, errors, truncated, duplicates, roots: (Array.isArray(roots) ? roots : []).slice() }
}

/** Read all files with bounded concurrency; read failures become items so they surface as broken findings. */
export async function collectSnapshotItems(adapter, roots, options = {}) {
  const collected = await collectSnapshotFiles(adapter, roots, options)
  const concurrency = Math.max(1, Math.min(12, Number(options.concurrency ?? 6)))
  const items = []
  let index = 0
  let finished = 0
  const signal = options.signal
  async function worker() {
    while (true) {
      if (signal?.aborted) return
      const current = index
      index += 1
      const file = collected.files[current]
      if (file === undefined) return
      const type = memoryTypeOf(file.uri)
      try {
        const read = await adapter.readContent(file.uri, { signal })
        const parsed = parseMemoryContent(read.content)
        const body = parsed.body
        const rawHash = sha256Text(read.content)
        items.push({
          uri: file.uri,
          type,
          title: titleFromContent(file.uri, body, parsed.fields),
          body,
          raw: read.content,
          rawHash,
          normHash: stableHash(normalizeText(body)),
          size: Number(file.size ?? read.bytes ?? read.content.length),
          mtime: file.modTime,
          tokens: tokenEstimate(body),
          fields: parsed.fields,
          fieldsError: parsed.fieldsError,
          readError: '',
          truncated: read.truncated === true,
          fetchedAt: Date.now(),
        })
      } catch (error) {
        const message = errorMessage(error)
        items.push({
          uri: file.uri, type, title: fileNameOf(file.uri), body: '', raw: '', rawHash: '', normHash: '',
          size: Number(file.size ?? 0), mtime: file.modTime, tokens: 0, fields: {}, fieldsError: '',
          readError: message, fetchedAt: Date.now(),
        })
      }
      finished += 1
      if (typeof options.onProgress === 'function') {
        options.onProgress({ phase: 'read', done: finished, total: collected.files.length, uri: file.uri })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, collected.files.length)) }, () => worker()))
  items.sort((a, b) => a.uri.localeCompare(b.uri))
  return { items, errors: collected.errors, truncated: collected.truncated, duplicates: collected.duplicates, roots: collected.roots, totalFiles: collected.files.length }
}

/**
 * Incremental (daily) snapshot: list first, reuse unchanged items by
 * uri + size + modTime, and only read changed/new files. If mtimes are not
 * reliable (or there is no previous snapshot) the caller falls back to a full read.
 */
export async function collectIncrementalSnapshotItems(adapter, roots, previousItems, options = {}) {
  const collected = await collectSnapshotFiles(adapter, roots, options)
  const previousByUri = new Map((previousItems ?? []).map(item => [item.uri, item]))
  const unreliable = collected.files.some(file => !Number.isFinite(Date.parse(String(file.modTime ?? ''))))
  if ((previousItems ?? []).length === 0 || unreliable) {
    return {
      fallbackFull: true, reason: (previousItems ?? []).length === 0 ? 'no-previous' : 'unreliable-mtime',
      items: [], errors: collected.errors, truncated: collected.truncated, duplicates: collected.duplicates,
      roots: collected.roots, totalFiles: collected.files.length, reused: 0, read: 0,
    }
  }
  const items = []
  const toRead = []
  let reused = 0
  for (const file of collected.files) {
    const previous = previousByUri.get(file.uri)
    const previousMtime = typeof previous?.mtime === 'string' ? previous.mtime : (typeof previous?.mtime === 'number' ? new Date(previous.mtime).toISOString() : '')
    const sameSize = previous !== undefined && Number(file.size) === Number(previous.size)
    const sameMtime = previous !== undefined && previousMtime.length > 0 && Number.isFinite(Date.parse(String(file.modTime ?? '')))
      && Date.parse(previousMtime) === Date.parse(String(file.modTime))
    if (sameSize && sameMtime && previous.readError === '' && previous.truncated !== true && typeof previous.raw === 'string') {
      items.push({ ...previous, mtime: file.modTime, size: Number(file.size) })
      reused += 1
    } else {
      toRead.push(file)
    }
  }
  const readItems = []
  const concurrency = Math.max(1, Math.min(12, Number(options.concurrency ?? 6)))
  let index = 0
  let finished = 0
  const signal = options.signal
  async function worker() {
    while (true) {
      if (signal?.aborted) return
      const current = index
      index += 1
      const file = toRead[current]
      if (file === undefined) return
      const type = memoryTypeOf(file.uri)
      try {
        const read = await adapter.readContent(file.uri, { signal })
        const parsed = parseMemoryContent(read.content)
        readItems.push({
          uri: file.uri, type,
          title: titleFromContent(file.uri, parsed.body, parsed.fields),
          body: parsed.body, raw: read.content, rawHash: sha256Text(read.content),
          normHash: stableHash(normalizeText(parsed.body)),
          size: Number(file.size ?? read.bytes ?? read.content.length), mtime: file.modTime,
          tokens: tokenEstimate(parsed.body), fields: parsed.fields, fieldsError: parsed.fieldsError,
          readError: '', truncated: read.truncated === true, fetchedAt: Date.now(),
        })
      } catch (error) {
        readItems.push({
          uri: file.uri, type, title: fileNameOf(file.uri), body: '', raw: '', rawHash: '', normHash: '',
          size: Number(file.size ?? 0), mtime: file.modTime, tokens: 0, fields: {}, fieldsError: '',
          readError: errorMessage(error), fetchedAt: Date.now(),
        })
      }
      finished += 1
      if (typeof options.onProgress === 'function') options.onProgress({ phase: 'read', done: finished + reused, total: collected.files.length, reused, read: finished })
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, toRead.length)) }, () => worker()))
  items.push(...readItems)
  items.sort((a, b) => a.uri.localeCompare(b.uri))
  return {
    items, errors: collected.errors, truncated: collected.truncated, duplicates: collected.duplicates,
    roots: collected.roots, totalFiles: collected.files.length, reused, read: readItems.length, fallbackFull: false,
  }
}

export function makeFinding(connectionId, runId, raw, now = Date.now()) {
  const finding = { ...raw }
  finding.connectionId = connectionId
  finding.runId = runId
  finding.source = finding.source ?? 'plugin'
  finding.status = finding.status ?? 'open'
  finding.severity = ['info', 'warn', 'high'].includes(finding.severity) ? finding.severity : 'info'
  finding.confidence = Math.max(0, Math.min(1, Number(finding.confidence ?? 0.5)))
  finding.evidence = isRecord(finding.evidence) ? finding.evidence : {}
  finding.createdAt = finding.createdAt ?? now
  finding.updatedAt = now
  return finding
}

export function assignFindingFingerprint(finding) {
  const fingerprint = findingFingerprint(finding)
  finding.fingerprint = fingerprint
  finding.id = finding.id ?? `f_${createHash('sha1').update(`${finding.connectionId}\u0000${fingerprint}`).digest('hex')}`
  return finding
}

export function buildSnapshotMeta({ id, connectionId, runId, roots, items, errors, truncated, totalFiles, previousItems, createdAt = Date.now() }) {
  const diff = diffSnapshots(previousItems ?? [], items)
  const tokens = items.reduce((sum, item) => sum + Number(item.tokens ?? 0), 0)
  return {
    id, connectionId, runId, createdAt, roots,
    count: items.length, failed: items.filter(item => item.readError.length > 0).length,
    truncated: truncated === true, totalFiles,
    tokens,
    diff,
    errors,
    source: 'official-http',
  }
}

export function structuralStage(items, extra = {}) {
  return structuralFindings(items, extra)
}

export function duplicateFindings(items, options = {}) {
  const threshold = Number(options.nearDupThreshold ?? OVMEM_DEFAULT_SETTINGS.nearDupThreshold)
  const maxFindings = Math.max(1, Number(options.maxFindings ?? OVMEM_DEFAULT_SETTINGS.maxFindings))
  const findings = []
  const byUri = new Map(items.map(item => [item.uri, item]))
  const exact = exactDuplicateGroups(items)
  for (const group of exact) {
    const first = byUri.get(group.uris[0])
    const second = byUri.get(group.uris[1])
    findings.push({
      type: 'dup-exact', severity: 'warn', confidence: 1,
      title: `完全重复：${first?.title ?? group.title}（${group.uris.length} 条）`,
      summary: `规范化正文完全一致：${group.uris.length} 个 URI 共用同一内容哈希 ${group.hash}。执行交给官方 compile memory。`,
      proposedAction: 'compile-memory',
      evidence: {
        a: { uri: group.uris[0], excerpt: clip(first?.body ?? '', 240), hash: first?.rawHash ?? '' },
        b: { uri: group.uris[1], excerpt: clip(second?.body ?? '', 240), hash: second?.rawHash ?? '' },
        group: group.uris, similarity: 1, hash: group.hash,
      },
    })
    if (findings.length >= maxFindings) break
  }
  if (findings.length < maxFindings) {
    const pairs = findNearDuplicatePairs(items, { threshold, maxPairs: Math.max(1, Math.min(200, maxFindings - findings.length)) })
    for (const pair of pairs) {
      const a = byUri.get(pair.a)
      const b = byUri.get(pair.b)
      if (a === undefined || b === undefined) continue
      findings.push({
        type: 'dup-near', severity: 'warn', confidence: pair.similarity,
        title: `近似重复（${Math.round(pair.similarity * 100)}%）：${a.title} ↔ ${b.title}`,
        summary: `文本指纹相似度 ${pair.similarity}（阈值 ${threshold}）。是否合并由官方整理决定，插件不自行合并。`,
        proposedAction: 'compile-memory',
        evidence: {
          a: { uri: a.uri, excerpt: clip(a.body, 240), hash: a.rawHash ?? '' },
          b: { uri: b.uri, excerpt: clip(b.body, 240), hash: b.rawHash ?? '' },
          similarity: pair.similarity,
        },
      })
      if (findings.length >= maxFindings) break
    }
  }
  return { findings, exactGroups: exact }
}

export function extractAllClaims(items) {
  const claims = []
  const seen = new Set()
  for (const item of items) {
    if (item.readError) continue
    const extracted = extractClaims({ ...item, fields: item.fields ?? {} })
    for (const claim of extracted) {
      const id = `c_${createHash('sha1').update(`${claim.uri}\u0000${claim.predicate}\u0000${claim.sentence}`).digest('hex').slice(0, 20)}`
      if (seen.has(id)) continue
      seen.add(id)
      claims.push({ ...claim, id })
    }
  }
  return claims
}

export function supersededFindings(items) {
  const findings = []
  for (const item of items) {
    if (item.readError) continue
    const fields = isRecord(item.fields) ? item.fields : {}
    const supersededBy = typeof fields.superseded_by === 'string' ? fields.superseded_by.trim() : ''
    const status = typeof fields.status === 'string' ? fields.status.toLowerCase() : ''
    if (supersededBy.length > 0 || ['superseded', 'archived'].includes(status)) {
      if (['archived', 'tombstone', 'deleted'].includes(status) && supersededBy.length === 0) continue
      findings.push({
        type: 'superseded', severity: 'warn', confidence: 0.95,
        title: `已被取代：${item.title}`,
        summary: supersededBy.length > 0 ? `元数据 superseded_by=${supersededBy}` : `元数据 status=${status}`,
        proposedAction: 'archive-memory',
        evidence: {
          a: { uri: item.uri, excerpt: clip(item.body, 240), hash: item.rawHash ?? '' },
          ...(supersededBy ? { b: { uri: supersededBy, excerpt: '', hash: '' } } : {}),
          supersededBy: supersededBy || null,
        },
      })
    }
  }
  return findings
}

/** Explicit stale evidence only (metadata status/valid_until); never age-based for preferences. */
export function staleFindings(items, options = {}) {
  const now = Number(options.now ?? Date.now())
  const staleStatuses = new Set(['stale', 'expired', 'obsolete', 'deprecated'])
  const findings = []
  for (const item of items) {
    if (item.readError) continue
    const fields = isRecord(item.fields) ? item.fields : {}
    const status = typeof fields.status === 'string' ? fields.status.toLowerCase() : ''
    const validUntilRaw = typeof fields.valid_until === 'string' ? fields.valid_until : (typeof fields.validUntil === 'string' ? fields.validUntil : '')
    let reason = ''
    if (staleStatuses.has(status)) reason = `元数据 status=${status}`
    else if (validUntilRaw.length > 0) {
      const until = Date.parse(validUntilRaw)
      if (Number.isFinite(until) && until < now) reason = `元数据 valid_until=${validUntilRaw} 已过期`
    }
    if (reason.length === 0) continue
    findings.push({
      type: 'stale', severity: 'warn', confidence: 0.9,
      title: `已过期：${item.title}`,
      summary: reason,
      proposedAction: 'archive-memory',
      evidence: {
        a: { uri: item.uri, excerpt: clip(item.body, 240), hash: item.rawHash ?? '', status: status || null, validUntil: validUntilRaw || null },
        reason,
      },
    })
  }
  return findings
}

export async function judgeClaimPairs({ pairs, items, llmCall, maxCalls = OVMEM_DEFAULT_SETTINGS.maxLlmCalls, threshold = OVMEM_DEFAULT_SETTINGS.conflictConfidence, signal, onProgress }) {
  const byUri = new Map(items.map(item => [item.uri, item]))
  const findings = []
  const errors = []
  let calls = 0
  let budgetExceeded = false
  for (const pair of pairs) {
    if (signal?.aborted) break
    if (calls >= maxCalls) { budgetExceeded = true; break }
    const prompt = buildRelationPrompt(pair)
    calls += 1
    let text
    try {
      text = await llmCall({ system: prompt.system, user: prompt.user, signal })
    } catch (error) {
      if (error?.code === 'token-budget') { budgetExceeded = true; break }
      errors.push({ stage: 'llm', uriA: pair.a.uri, uriB: pair.b.uri, message: errorMessage(error).slice(0, 300) })
      if (typeof onProgress === 'function') onProgress({ phase: 'llm', calls, maxCalls, error: true })
      continue
    }
    const parsed = parseRelationOutput(text)
    if (typeof onProgress === 'function') onProgress({ phase: 'llm', calls, maxCalls, relation: parsed.ok ? parsed.relation : 'invalid' })
    if (!parsed.ok) {
      errors.push({ stage: 'llm-parse', uriA: pair.a.uri, uriB: pair.b.uri, message: String(parsed.error ?? '输出无法解析').slice(0, 300) })
      continue
    }
    const itemA = byUri.get(pair.a.uri)
    const itemB = byUri.get(pair.b.uri)
    const evidence = {
      a: { uri: pair.a.uri, excerpt: clip(pair.a.sentence, 300), hash: itemA?.rawHash ?? '', authority: pair.a.authority, sentence: pair.a.sentence },
      b: { uri: pair.b.uri, excerpt: clip(pair.b.sentence, 300), hash: itemB?.rawHash ?? '', authority: pair.b.authority, sentence: pair.b.sentence },
      relation: parsed.relation, modelEvidence: parsed.evidence ?? '', pairScore: pair.score ?? null,
    }
    if (parsed.relation === 'contradicts') {
      if (parsed.confidence < threshold) {
        if (parsed.confidence >= 0.45) findings.push({ type: 'low-confidence', severity: 'info', confidence: parsed.confidence, title: `低置信冲突候选：${compactText(pair.a.subject).slice(0, 40)}`, summary: `模型认为可能矛盾（置信度 ${parsed.confidence} < 阈值 ${threshold}），不自动处理，仅提示人工复核。`, proposedAction: 'mark-reviewed', evidence })
        continue
      }
      const severity = relationSeverity('contradicts', parsed.confidence, pair.a, pair.b, threshold)
      findings.push({ type: 'conflict', severity, confidence: parsed.confidence, title: `冲突：${compactText(pair.a.subject).slice(0, 48)}`, summary: parsed.evidence || '两条记忆不能同时成立。', proposedAction: 'rewrite-memory', evidence, subtype: 'claim-contradiction' })
    } else if (parsed.relation === 'supersedes') {
      if (parsed.confidence < threshold) {
        if (parsed.confidence >= 0.45) findings.push({ type: 'low-confidence', severity: 'info', confidence: parsed.confidence, title: `低置信取代候选：${compactText(pair.a.subject).slice(0, 40)}`, summary: `模型认为可能被取代（置信度 ${parsed.confidence} < 阈值 ${threshold}）。`, proposedAction: 'mark-reviewed', evidence })
        continue
      }
      const severity = relationSeverity('supersedes', parsed.confidence, pair.a, pair.b, threshold)
      findings.push({ type: 'superseded', severity, confidence: parsed.confidence, title: `疑似被取代：${compactText(pair.b.subject).slice(0, 48)}`, summary: parsed.evidence || 'claim_a 比 claim_b 更新或更权威。', proposedAction: 'archive-memory', evidence, subtype: 'claim-supersedes' })
    }
  }
  return { findings, errors, calls, budgetExceeded }
}

export function valueStage(items, options = {}) {
  const now = Number(options.now ?? Date.now())
  const eventColdDays = Number(options.eventColdDays ?? OVMEM_DEFAULT_SETTINGS.eventColdDays)
  const graceDays = Math.max(0, Number(options.graceDays ?? OVMEM_DEFAULT_SETTINGS.graceDays))
  const maxValueFindings = Math.max(0, Number(options.maxValueFindings ?? OVMEM_DEFAULT_SETTINGS.maxValueFindings))
  const previous = options.lifecycle instanceof Map
    ? options.lifecycle
    : new Map(Array.isArray(options.lifecycle)
      ? options.lifecycle.map(entry => [entry.uri, entry])
      : Object.entries(options.lifecycle ?? {}))
  const recalledUris = new Set(Array.isArray(options.recalledUris) ? options.recalledUris : [])
  const duplicateCounts = new Map()
  for (const group of options.exactGroups ?? []) for (const uri of group.uris) duplicateCounts.set(uri, (duplicateCounts.get(uri) ?? 0) + group.uris.length - 1)
  for (const pair of options.nearPairs ?? []) {
    duplicateCounts.set(pair.a, (duplicateCounts.get(pair.a) ?? 0) + 1)
    duplicateCounts.set(pair.b, (duplicateCounts.get(pair.b) ?? 0) + 1)
  }
  const candidates = []
  const lifecycle = []
  let waiting = 0
  for (const item of items) {
    if (item.readError) continue
    const previousEntry = previous.get(item.uri)
    const value = valueScore(item, { now, eventColdDays, duplicateCount: duplicateCounts.get(item.uri) ?? 0 })
    item.value = value
    const emptyOrPlaceholder = isPlaceholderContent(item.body) || String(item.body ?? '').trim().length === 0
    const ageDays = typeof item.mtime === 'number' ? (now - item.mtime) / 86400000 : (typeof item.mtime === 'string' && Number.isFinite(Date.parse(item.mtime)) ? (now - Date.parse(item.mtime)) / 86400000 : null)
    const staleEvent = item.type === 'events' && ageDays !== null && ageDays > eventColdDays
    const lowTier = value.tier === 'archive' || value.tier === 'cold'
    const recalled = recalledUris.has(item.uri)
    let candidateSince = null
    let observedDays = 0
    let ready = false
    if (lowTier) {
      candidateSince = recalled ? now : (Number.isFinite(Number(previousEntry?.candidateSince)) ? Number(previousEntry.candidateSince) : now)
      observedDays = Math.max(0, (now - candidateSince) / 86400000)
      ready = staleEvent || recalled === false && (graceDays <= 0 || observedDays >= graceDays)
      if (recalled) ready = false
    } else {
      ready = staleEvent
    }
    value.grace = lowTier ? {
      candidateSince, graceDays, observedDays: Math.round(observedDays * 100) / 100,
      readyAt: candidateSince + graceDays * 86400000, ready, recalled,
    } : null
    const transitions = Array.isArray(previousEntry?.transitions) ? previousEntry.transitions.slice(-20) : []
    if (previousEntry?.lastTier && previousEntry.lastTier !== value.tier) {
      transitions.push({ at: now, from: previousEntry.lastTier, to: value.tier, score: value.score })
    }
    lifecycle.push({
      connectionId: options.connectionId ?? previousEntry?.connectionId ?? null,
      uri: item.uri,
      firstSeenAt: Number.isFinite(Number(previousEntry?.firstSeenAt)) ? Number(previousEntry.firstSeenAt) : now,
      lastSeenAt: now,
      lastRunId: options.runId ?? previousEntry?.lastRunId ?? null,
      lastTier: value.tier,
      candidateSince,
      candidateTier: lowTier ? value.tier : null,
      observedDays: Math.round(observedDays * 100) / 100,
      transitions,
    })
    if (emptyOrPlaceholder) continue
    if (lowTier || staleEvent) {
      if (ready) candidates.push({ item, value, ageDays, staleEvent, candidateSince, observedDays })
      else waiting += 1
    }
  }
  candidates.sort((a, b) => (a.value.score - b.value.score) || a.item.uri.localeCompare(b.item.uri))
  const findings = []
  for (const { item, value, ageDays, staleEvent, candidateSince, observedDays } of candidates.slice(0, maxValueFindings)) {
    const age = ageDays === null ? '未知' : `${Math.round(ageDays)} 天`
    const title = staleEvent ? `事件超过 ${eventColdDays} 天：${item.title}` : `低价值候选（${value.tier} · ${value.score}）：${item.title}`
    const graceNote = staleEvent ? '' : `观察 ${Math.round(observedDays)}/${graceDays} 天（首次候选 ${new Date(candidateSince).toISOString().slice(0, 10)}）。`
    findings.push({
      type: 'low-value', severity: 'info', confidence: staleEvent ? 0.9 : 0.65,
      title, summary: `建议档位 ${value.tier}（插件估算价值分 ${value.score}/100）。${graceNote}事件只建议冷档，不按年龄删除偏好；最终归档/删除需人工确认。因素：${value.factors.join('；')}`,
      proposedAction: 'archive-memory',
      evidence: {
        a: { uri: item.uri, excerpt: clip(item.body, 240), hash: item.rawHash ?? '', mtime: item.mtime ?? null },
        score: value.score, tier: value.tier, factors: value.factors, ageDays: ageDays === null ? null : Math.round(ageDays), staleEvent,
        lifecycle: { candidateSince, graceDays, observedDays: Math.round(observedDays * 100) / 100, ready: true },
      },
    })
  }
  return { findings, scored: items.length, truncated: candidates.length > findings.length, candidateCount: candidates.length + waiting, waiting, lifecycle }
}

export function resurrectionStage(tombstones, items, options = {}) {
  const candidates = findResurrectionCandidates((tombstones ?? []).map(tombstone => ({ ...tombstone })), items, options)
  const findings = candidates.map(({ tombstone, item, similarity, reason }) => ({
    type: 'resurrect-suspect', severity: 'warn', confidence: Math.min(1, 0.7 + similarity * 0.3),
    title: `疑似复活已归档记忆：${item.title}`,
    summary: `${reason}（相似度 ${similarity}）。不自动删除新条目，请确认恢复还是重新归档。`,
    proposedAction: 'archive-memory',
    evidence: {
      a: { uri: item.uri, excerpt: clip(item.body, 240), hash: item.rawHash ?? '', mtime: item.mtime ?? null },
      b: { uri: tombstone.uri ?? '', excerpt: clip(tombstone.body ?? tombstone.content ?? '', 240), hash: tombstone.rawHash ?? '', archivedAt: tombstone.archivedAt ?? null },
      similarity, tombstoneId: tombstone.id ?? null, reason,
    },
    subtype: 'resurrect-suspect',
  }))
  return { findings, candidates: findings.length }
}

export async function recallStage(adapter, goldens, options = {}) {
  const k = Math.max(1, Math.min(50, Number(options.defaultK ?? 5)))
  const at = Date.now()
  if (!Array.isArray(goldens) || goldens.length === 0) {
    return { ...evaluateGolden([], {}, k), skipped: true, reason: '未配置 golden 查询集，本次跳过召回回归。', at, k, queryErrors: [] }
  }
  const resultsByQuery = {}
  const queryErrors = []
  for (const golden of goldens) {
    if (options.signal?.aborted) break
    try {
      const raw = await adapter.find(golden.query, Math.max(1, Number(golden.k ?? k)), options.scopeRoots ?? [], { signal: options.signal, contextType: options.contextType })
      resultsByQuery[golden.id] = extractFindUris(raw)
    } catch (error) {
      queryErrors.push({ id: golden.id, query: golden.query, message: errorMessage(error).slice(0, 300) })
      resultsByQuery[golden.id] = []
    }
  }
  const evaluation = evaluateGolden(goldens, resultsByQuery, k)
  return { ...evaluation, skipped: false, at, k, queryErrors }
}

export function summarizeFindings(findings) {
  const byType = {}
  const bySeverity = { high: 0, warn: 0, info: 0 }
  const pending = findings.filter(finding => finding.status === 'open').length
  for (const finding of findings) {
    byType[finding.type] = (byType[finding.type] ?? 0) + 1
    if (finding.severity in bySeverity) bySeverity[finding.severity] += 1
  }
  return { total: findings.length, pending, byType, bySeverity }
}

export function finalizeStageFindings(connectionId, runId, raws, now = Date.now()) {
  return raws.map(raw => assignFindingFingerprint(makeFinding(connectionId, runId, raw, now)))
}
