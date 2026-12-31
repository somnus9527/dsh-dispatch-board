/**
 * SQLite ledger + artifact/secret store for 记忆体检 (ovmem).
 *
 * Every table uses the `ovmem_` prefix inside the existing dispatch-board.db;
 * no existing table is touched. Rows are scoped by connection_id: one
 * connection is one OV deployment + one account identity. Large snapshots,
 * backups and original memory content live beside the ledger under
 * ovmem-artifacts/<connection_id>/; secrets live in a separate 0600 file and
 * are never stored in SQLite or returned through the API.
 */
import { randomUUID, createHash } from 'node:crypto'
import {
  mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, rmSync, renameSync, statSync,
} from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { OVMEM_DEFAULT_SETTINGS, OVMEM_SECRETS_FILE, proposalFindingIds } from './ovmem.js'

export class OvmemError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'OvmemError'
    this.code = code
    this.status = status
  }
}

function json(value) { return JSON.stringify(value) }
function parse(value, fallback) { try { return value === undefined || value === null ? fallback : JSON.parse(value) } catch { return fallback } }
function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)) }
function sha1(text) { return createHash('sha1').update(String(text)).digest('hex') }
export function ovmemFindingId(connectionId, fingerprint) { return `f_${sha1(`${connectionId}\u0000${fingerprint}`)}` }

export function createOvmemStore(db, artifactsDir, options = {}) {
  const resolvedArtifacts = resolve(artifactsDir)
  const secretsPath = resolve(options.secretsPath ?? join(dirname(resolvedArtifacts), OVMEM_SECRETS_FILE))
  mkdirSync(resolvedArtifacts, { recursive: true, mode: 0o700 })
  mkdirSync(dirname(secretsPath), { recursive: true, mode: 0o700 })
  db.exec(`
    CREATE TABLE IF NOT EXISTS ovmem_connections (id TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ovmem_settings (connection_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (connection_id, key));
    CREATE TABLE IF NOT EXISTS ovmem_runs (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_runs_connection ON ovmem_runs(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_events (run_id TEXT NOT NULL, seq INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (run_id, seq));
    CREATE TABLE IF NOT EXISTS ovmem_findings (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, run_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_findings_connection ON ovmem_findings(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_proposals (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_proposals_connection ON ovmem_proposals(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_snapshots (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_snapshots_connection ON ovmem_snapshots(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_memory_items (connection_id TEXT NOT NULL, uri TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (connection_id, uri));
    CREATE TABLE IF NOT EXISTS ovmem_claims (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_claims_connection ON ovmem_claims(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_lifecycle (connection_id TEXT NOT NULL, uri TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (connection_id, uri));
    CREATE TABLE IF NOT EXISTS ovmem_embeddings (connection_id TEXT NOT NULL, uri TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (connection_id, uri));
    CREATE TABLE IF NOT EXISTS ovmem_changes (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_changes_connection ON ovmem_changes(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_tombstones (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_tombstones_connection ON ovmem_tombstones(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_golden_queries (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_golden_connection ON ovmem_golden_queries(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_eval_runs (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_eval_connection ON ovmem_eval_runs(connection_id);
    CREATE TABLE IF NOT EXISTS ovmem_artifacts (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ovmem_artifacts_connection ON ovmem_artifacts(connection_id);
  `)

  const stmt = {
    readConnection: db.prepare('SELECT value FROM ovmem_connections WHERE id = ?'),
    readConnections: db.prepare('SELECT value FROM ovmem_connections ORDER BY rowid'),
    writeConnection: db.prepare('INSERT INTO ovmem_connections (id, value) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    deleteConnection: db.prepare('DELETE FROM ovmem_connections WHERE id = ?'),
    readSetting: db.prepare('SELECT value FROM ovmem_settings WHERE connection_id = ? AND key = ?'),
    writeSetting: db.prepare('INSERT INTO ovmem_settings (connection_id, key, value) VALUES (?, ?, ?) ON CONFLICT(connection_id, key) DO UPDATE SET value = excluded.value'),
    deleteSettings: db.prepare('DELETE FROM ovmem_settings WHERE connection_id = ?'),
    writeRun: db.prepare('INSERT INTO ovmem_runs (id, connection_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readRun: db.prepare('SELECT value FROM ovmem_runs WHERE id = ?'),
    readRuns: db.prepare('SELECT value FROM ovmem_runs WHERE connection_id = ? ORDER BY rowid DESC'),
    maxSeq: db.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM ovmem_events WHERE run_id = ?'),
    writeEvent: db.prepare('INSERT INTO ovmem_events (run_id, seq, value) VALUES (?, ?, ?)'),
    readEvents: db.prepare('SELECT value FROM ovmem_events WHERE run_id = ? AND seq > ? ORDER BY seq LIMIT ?'),
    writeFinding: db.prepare('INSERT INTO ovmem_findings (id, connection_id, run_id, value) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET run_id = excluded.run_id, value = excluded.value'),
    readFinding: db.prepare('SELECT value FROM ovmem_findings WHERE id = ?'),
    readFindings: db.prepare('SELECT value FROM ovmem_findings WHERE connection_id = ? ORDER BY rowid'),
    deleteFinding: db.prepare('DELETE FROM ovmem_findings WHERE id = ?'),
    writeProposal: db.prepare('INSERT INTO ovmem_proposals (id, connection_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readProposal: db.prepare('SELECT value FROM ovmem_proposals WHERE id = ?'),
    readProposals: db.prepare('SELECT value FROM ovmem_proposals WHERE connection_id = ? ORDER BY rowid DESC'),
    writeSnapshot: db.prepare('INSERT INTO ovmem_snapshots (id, connection_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readSnapshot: db.prepare('SELECT value FROM ovmem_snapshots WHERE id = ?'),
    readSnapshots: db.prepare('SELECT value FROM ovmem_snapshots WHERE connection_id = ? ORDER BY rowid DESC'),
    deleteSnapshot: db.prepare('DELETE FROM ovmem_snapshots WHERE id = ?'),
    deleteItems: db.prepare('DELETE FROM ovmem_memory_items WHERE connection_id = ?'),
    writeItem: db.prepare('INSERT INTO ovmem_memory_items (connection_id, uri, value) VALUES (?, ?, ?) ON CONFLICT(connection_id, uri) DO UPDATE SET value = excluded.value'),
    readItem: db.prepare('SELECT value FROM ovmem_memory_items WHERE connection_id = ? AND uri = ?'),
    readItems: db.prepare('SELECT value FROM ovmem_memory_items WHERE connection_id = ? ORDER BY rowid'),
    deleteItemsForConn: db.prepare('DELETE FROM ovmem_memory_items WHERE connection_id = ?'),
    deleteClaims: db.prepare('DELETE FROM ovmem_claims WHERE connection_id = ?'),
    writeClaim: db.prepare('INSERT INTO ovmem_claims (id, connection_id, value) VALUES (?, ?, ?)'),
    readClaims: db.prepare('SELECT value FROM ovmem_claims WHERE connection_id = ? ORDER BY rowid'),
    deleteLifecycle: db.prepare('DELETE FROM ovmem_lifecycle WHERE connection_id = ?'),
    writeLifecycle: db.prepare('INSERT INTO ovmem_lifecycle (connection_id, uri, value) VALUES (?, ?, ?) ON CONFLICT(connection_id, uri) DO UPDATE SET value = excluded.value'),
    readLifecycle: db.prepare('SELECT value FROM ovmem_lifecycle WHERE connection_id = ? ORDER BY rowid'),
    deleteEmbeddings: db.prepare('DELETE FROM ovmem_embeddings WHERE connection_id = ?'),
    writeEmbedding: db.prepare('INSERT INTO ovmem_embeddings (connection_id, uri, value) VALUES (?, ?, ?) ON CONFLICT(connection_id, uri) DO UPDATE SET value = excluded.value'),
    readEmbeddings: db.prepare('SELECT value FROM ovmem_embeddings WHERE connection_id = ? ORDER BY rowid'),
    writeChange: db.prepare('INSERT INTO ovmem_changes (id, connection_id, value) VALUES (?, ?, ?)'),
    readChange: db.prepare('SELECT value FROM ovmem_changes WHERE id = ?'),
    readChanges: db.prepare('SELECT value FROM ovmem_changes WHERE connection_id = ? ORDER BY rowid DESC'),
    writeTombstone: db.prepare('INSERT INTO ovmem_tombstones (id, connection_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readTombstone: db.prepare('SELECT value FROM ovmem_tombstones WHERE id = ?'),
    readTombstones: db.prepare('SELECT value FROM ovmem_tombstones WHERE connection_id = ? ORDER BY rowid DESC'),
    deleteTombstone: db.prepare('DELETE FROM ovmem_tombstones WHERE id = ?'),
    writeGolden: db.prepare('INSERT INTO ovmem_golden_queries (id, connection_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readGolden: db.prepare('SELECT value FROM ovmem_golden_queries WHERE id = ?'),
    readGoldens: db.prepare('SELECT value FROM ovmem_golden_queries WHERE connection_id = ? ORDER BY rowid'),
    deleteGolden: db.prepare('DELETE FROM ovmem_golden_queries WHERE id = ?'),
    writeEval: db.prepare('INSERT INTO ovmem_eval_runs (id, connection_id, value) VALUES (?, ?, ?)'),
    readEval: db.prepare('SELECT value FROM ovmem_eval_runs WHERE id = ?'),
    readEvals: db.prepare('SELECT value FROM ovmem_eval_runs WHERE connection_id = ? ORDER BY rowid DESC'),
    writeArtifact: db.prepare('INSERT INTO ovmem_artifacts (id, connection_id, value) VALUES (?, ?, ?)'),
    readArtifact: db.prepare('SELECT connection_id, value FROM ovmem_artifacts WHERE id = ?'),
    deleteArtifact: db.prepare('DELETE FROM ovmem_artifacts WHERE id = ?'),
    readArtifacts: db.prepare('SELECT value FROM ovmem_artifacts WHERE connection_id = ? ORDER BY rowid DESC'),
  }

  function tx(work) {
    db.exec('BEGIN IMMEDIATE')
    try { const result = work(); db.exec('COMMIT'); return result } catch (error) { try { db.exec('ROLLBACK') } catch { /* ignore */ } throw error }
  }

  // -- secure secrets file (0600, Host side only) -------------------------
  function loadSecrets() {
    try {
      if (!existsSync(secretsPath)) return {}
      const parsed = JSON.parse(readFileSync(secretsPath, 'utf8'))
      return parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {}
    } catch { return {} }
  }
  function saveSecrets(entries) {
    mkdirSync(dirname(secretsPath), { recursive: true, mode: 0o700 })
    const tmp = `${secretsPath}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(tmp, JSON.stringify({ version: 1, entries }, null, 2), { mode: 0o600 })
    try { chmodSync(tmp, 0o600) } catch { /* best effort */ }
    renameSync(tmp, secretsPath)
    try { chmodSync(secretsPath, 0o600) } catch { /* best effort */ }
  }
  function setSecret(connectionId, value) {
    const entries = loadSecrets()
    entries[connectionId] = String(value)
    saveSecrets(entries)
  }
  function hasSecret(connectionId) {
    const entries = loadSecrets()
    return typeof entries[connectionId] === 'string' && entries[connectionId].length > 0
  }
  function removeSecret(connectionId) {
    const entries = loadSecrets()
    if (connectionId in entries) { delete entries[connectionId]; saveSecrets(entries) }
  }
  function setEmbeddingSecret(connectionId, value) {
    const entries = loadSecrets()
    entries[`embedding:${connectionId}`] = String(value)
    saveSecrets(entries)
  }
  function hasEmbeddingSecret(connectionId) {
    const entries = loadSecrets()
    return typeof entries[`embedding:${connectionId}`] === 'string' && entries[`embedding:${connectionId}`].length > 0
  }
  function getEmbeddingSecret(connectionId) {
    const entries = loadSecrets()
    return typeof entries[`embedding:${connectionId}`] === 'string' ? entries[`embedding:${connectionId}`] : ''
  }
  function removeEmbeddingSecret(connectionId) {
    const entries = loadSecrets()
    if (`embedding:${connectionId}` in entries) { delete entries[`embedding:${connectionId}`]; saveSecrets(entries) }
  }
  function resolveSecret(connection) {
    if (!connection || connection.authMode === 'dev') return ''
    const ref = typeof connection.authRef === 'string' ? connection.authRef : ''
    if (ref.startsWith('env:')) return String(process.env[ref.slice(4)] ?? '')
    if (ref.startsWith('store:')) return String(loadSecrets()[ref.slice(6)] ?? '')
    if (connection.id) return String(loadSecrets()[connection.id] ?? '')
    return ''
  }
  function secretsFileMode() {
    try { return existsSync(secretsPath) ? statSync(secretsPath).mode & 0o777 : null } catch { return null }
  }

  // -- connections --------------------------------------------------------
  function listConnections() { return stmt.readConnections.all().map(row => JSON.parse(row.value)) }
  function getConnection(id) { const row = stmt.readConnection.get(id); return row ? JSON.parse(row.value) : undefined }
  function saveConnection(connection) {
    stmt.writeConnection.run(connection.id, json(connection))
    return connection
  }
  function deleteConnection(id) {
    tx(() => {
      const runs = db.prepare('SELECT id FROM ovmem_runs WHERE connection_id = ?').all(id)
      const deleteEvents = db.prepare('DELETE FROM ovmem_events WHERE run_id = ?')
      for (const row of runs) deleteEvents.run(row.id)
      for (const table of ['ovmem_runs', 'ovmem_findings', 'ovmem_proposals', 'ovmem_snapshots', 'ovmem_memory_items', 'ovmem_claims', 'ovmem_lifecycle', 'ovmem_embeddings', 'ovmem_changes', 'ovmem_tombstones', 'ovmem_golden_queries', 'ovmem_eval_runs', 'ovmem_artifacts', 'ovmem_settings']) {
        db.prepare(`DELETE FROM ${table} WHERE connection_id = ?`).run(id)
      }
      stmt.deleteConnection.run(id)
    })
    removeSecret(id)
    removeEmbeddingSecret(id)
    if (/^[A-Za-z0-9_-]{1,100}$/.test(String(id))) {
      try { rmSync(join(resolvedArtifacts, id), { recursive: true, force: true }) } catch { /* best effort */ }
    }
  }

  // -- settings / suppressions -------------------------------------------
  function getSettings(connectionId) {
    const row = stmt.readSetting.get(connectionId, 'settings')
    const stored = parse(row?.value, {})
    return { ...clone(OVMEM_DEFAULT_SETTINGS), ...stored, rev: Number.isInteger(stored.rev) ? stored.rev : 0 }
  }
  function saveSettings(connectionId, patch, expectedRev) {
    const current = getSettings(connectionId)
    if (!Number.isInteger(expectedRev) || expectedRev !== current.rev) throw new OvmemError('conflict', '设置已被修改，请刷新后重试', 409)
    const next = { ...current, ...patch, rev: current.rev + 1, updatedAt: Date.now() }
    stmt.writeSetting.run(connectionId, 'settings', json(next))
    return next
  }
  function getSuppressions(connectionId) {
    return parse(stmt.readSetting.get(connectionId, 'suppressions')?.value, {})
  }
  function setSuppression(connectionId, type, suppressed, reason = '') {
    const current = getSuppressions(connectionId)
    if (suppressed) current[type] = { at: Date.now(), reason: String(reason ?? '').slice(0, 200) }
    else delete current[type]
    stmt.writeSetting.run(connectionId, 'suppressions', json(current))
    return current
  }
  function getFreshnessCheckpoint(connectionId) {
    return parse(stmt.readSetting.get(connectionId, 'freshness')?.value, null)
  }
  function saveFreshnessCheckpoint(connectionId, checkpoint) {
    stmt.writeSetting.run(connectionId, 'freshness', json(checkpoint))
    return checkpoint
  }

  // -- runs / events ------------------------------------------------------
  function saveRun(run) { stmt.writeRun.run(run.id, run.connectionId, json(run)); return run }
  function getRun(id) { const row = stmt.readRun.get(id); return row ? JSON.parse(row.value) : undefined }
  function listRuns(connectionId, limit = 20) { return stmt.readRuns.all(connectionId).slice(0, Math.max(1, Math.min(200, limit))).map(row => JSON.parse(row.value)) }
  function listActiveRuns() { return db.prepare("SELECT value FROM ovmem_runs ORDER BY rowid").all().map(row => JSON.parse(row.value)).filter(run => ['queued', 'running', 'cancelling'].includes(run.status)) }
  function appendEvent(runId, payload, now = Date.now()) {
    const seq = Number(stmt.maxSeq.get(runId)?.seq ?? 0) + 1
    const value = { seq, at: now, ...payload }
    stmt.writeEvent.run(runId, seq, json(value))
    return value
  }
  function listEvents(runId, after = 0, limit = 400) {
    const rows = stmt.readEvents.all(runId, after, limit + 1)
    const hasMore = rows.length > limit
    const values = rows.slice(0, limit).map(row => JSON.parse(row.value))
    return { events: values, seq: values.length > 0 ? values[values.length - 1].seq : after, hasMore }
  }

  // -- snapshots / items --------------------------------------------------
  function saveSnapshot(snapshot) { stmt.writeSnapshot.run(snapshot.id, snapshot.connectionId, json(snapshot)); return snapshot }
  function getSnapshot(id) { const row = stmt.readSnapshot.get(id); return row ? JSON.parse(row.value) : undefined }
  function listSnapshots(connectionId, limit = 20) { return stmt.readSnapshots.all(connectionId).slice(0, Math.max(1, Math.min(1000, limit))).map(row => JSON.parse(row.value)) }
  function deleteSnapshot(id) { stmt.deleteSnapshot.run(id) }
  function replaceItems(connectionId, items) {
    tx(() => {
      stmt.deleteItems.run(connectionId)
      for (const item of items) stmt.writeItem.run(connectionId, item.uri, json(item))
    })
    return items.length
  }
  function listItems(connectionId) { return stmt.readItems.all(connectionId).map(row => JSON.parse(row.value)) }
  function getItem(connectionId, uri) { const row = stmt.readItem.get(connectionId, uri); return row ? JSON.parse(row.value) : undefined }
  function replaceClaims(connectionId, claims) {
    tx(() => {
      stmt.deleteClaims.run(connectionId)
      for (const claim of claims) stmt.writeClaim.run(claim.id ?? randomUUID(), connectionId, json(claim))
    })
    return claims.length
  }
  function listClaims(connectionId) { return stmt.readClaims.all(connectionId).map(row => JSON.parse(row.value)) }
  function replaceLifecycle(connectionId, entries) {
    tx(() => {
      stmt.deleteLifecycle.run(connectionId)
      for (const entry of entries ?? []) {
        if (typeof entry?.uri !== 'string' || entry.uri.length === 0) continue
        stmt.writeLifecycle.run(connectionId, entry.uri, json({ ...entry, connectionId }))
      }
    })
    return (entries ?? []).length
  }
  function listLifecycle(connectionId) { return stmt.readLifecycle.all(connectionId).map(row => JSON.parse(row.value)) }
  function replaceEmbeddings(connectionId, entries) {
    tx(() => {
      stmt.deleteEmbeddings.run(connectionId)
      for (const entry of entries ?? []) {
        if (typeof entry?.uri !== 'string' || entry.uri.length === 0) continue
        stmt.writeEmbedding.run(connectionId, entry.uri, json({ ...entry, connectionId }))
      }
    })
    return (entries ?? []).length
  }
  function listEmbeddings(connectionId) { return stmt.readEmbeddings.all(connectionId).map(row => JSON.parse(row.value)) }

  // -- findings -----------------------------------------------------------
  function saveFinding(finding) { stmt.writeFinding.run(finding.id, finding.connectionId, finding.runId, json(finding)); return finding }
  function getFinding(id) { const row = stmt.readFinding.get(id); return row ? JSON.parse(row.value) : undefined }
  function listFindings(connectionId, status) {
    const values = stmt.readFindings.all(connectionId).map(row => JSON.parse(row.value))
    return status ? values.filter(finding => finding.status === status) : values
  }
  function upsertFindings(connectionId, runId, findings, now = Date.now()) {
    const incomingIds = new Set(findings.map(finding => finding.id))
    const result = { added: 0, updated: 0, removed: 0, reopened: 0 }
    tx(() => {
      const previousOpen = listFindings(connectionId, 'open')
      const previousStale = listFindings(connectionId, 'stale')
      // Legacy data: a proposal that failed before touching OV (stale target,
      // unavailable capability, …) used to leave its findings accepted. On
      // the next audit those findings get fresh evidence: reopen the ones
      // still reported and drop the obsolete ones, unless a newer active
      // proposal already owns the finding.
      const proposals = listProposals(connectionId)
      const activeBindings = new Set()
      const failedPreflight = new Map()
      for (const proposal of proposals) {
        if (['proposed', 'approved', 'executing', 'applied'].includes(proposal.status)) {
          for (const findingId of proposalFindingIds(proposal)) activeBindings.add(findingId)
          continue
        }
        if (proposal.status !== 'failed' || proposal.rollbackAvailable === true) continue
        for (const findingId of proposalFindingIds(proposal)) failedPreflight.set(findingId, proposal)
      }
      const detach = (proposal, findingId) => {
        const remaining = proposalFindingIds(proposal).filter(id => id !== findingId)
        proposal.findingIds = remaining
        proposal.findingId = remaining[0]
        saveProposal({ ...proposal, findingIds: remaining, findingId: remaining[0], updatedAt: now })
      }
      for (const finding of findings) {
        const existing = getFinding(finding.id)
        if (existing === undefined) result.added += 1
        else {
          result.updated += 1
          finding.createdAt = existing.createdAt ?? finding.createdAt
          if (existing.status === 'accepted' && failedPreflight.has(finding.id) && !activeBindings.has(finding.id)) {
            result.reopened += 1
            detach(failedPreflight.get(finding.id), finding.id)
          } else {
            if (['accepted', 'rejected', 'applied', 'dismissed'].includes(existing.status)) finding.status = existing.status
            if (existing.resolution) finding.resolution = existing.resolution
          }
        }
        finding.connectionId = connectionId
        finding.runId = runId
        finding.updatedAt = now
        finding.createdAt = finding.createdAt ?? now
        finding.status = finding.status ?? 'open'
        saveFinding(finding)
      }
      for (const [findingId, proposal] of failedPreflight) {
        if (incomingIds.has(findingId)) continue
        if (activeBindings.has(findingId)) continue
        const prior = getFinding(findingId)
        if (!prior || prior.connectionId !== connectionId || prior.status !== 'accepted') continue
        detach(proposal, findingId)
        stmt.deleteFinding.run(findingId)
        result.removed += 1
      }
      for (const prior of previousOpen) {
        if (incomingIds.has(prior.id)) continue
        stmt.deleteFinding.run(prior.id)
        result.removed += 1
      }
      // Stale findings describe the previous audit's evidence; a fresh audit
      // replaces them (same id when the content is back, new id otherwise).
      for (const prior of previousStale) {
        if (incomingIds.has(prior.id)) continue
        stmt.deleteFinding.run(prior.id)
        result.removed += 1
      }
    })
    return result
  }
  function updateFinding(id, patch, now = Date.now()) {
    const existing = getFinding(id)
    if (existing === undefined) throw new OvmemError('not-found', '该发现不存在', 404)
    const next = { ...existing, ...patch, id: existing.id, connectionId: existing.connectionId, updatedAt: now }
    saveFinding(next)
    return next
  }
  function deleteFinding(id) { stmt.deleteFinding.run(id) }
  function countOpenFindings(connectionId) { return listFindings(connectionId, 'open').length }

  // -- proposals / changes / tombstones ----------------------------------
  function saveProposal(proposal) { stmt.writeProposal.run(proposal.id, proposal.connectionId, json(proposal)); return proposal }
  function getProposal(id) { const row = stmt.readProposal.get(id); return row ? JSON.parse(row.value) : undefined }
  function listProposals(connectionId, status) {
    const values = stmt.readProposals.all(connectionId).map(row => JSON.parse(row.value))
    return status ? values.filter(proposal => proposal.status === status) : values
  }
  function appendChange(change) { stmt.writeChange.run(change.id, change.connectionId, json(change)); return change }
  function getChange(id) { const row = stmt.readChange.get(id); return row ? JSON.parse(row.value) : undefined }
  function listChanges(connectionId, limit = 100) { return stmt.readChanges.all(connectionId).slice(0, Math.max(1, Math.min(500, limit))).map(row => JSON.parse(row.value)) }
  function saveTombstone(tombstone) { stmt.writeTombstone.run(tombstone.id, tombstone.connectionId, json(tombstone)); return tombstone }
  function getTombstone(id) { const row = stmt.readTombstone.get(id); return row ? JSON.parse(row.value) : undefined }
  function listTombstones(connectionId) { return stmt.readTombstones.all(connectionId).map(row => JSON.parse(row.value)) }
  function deleteTombstone(id) { stmt.deleteTombstone.run(id) }

  // -- golden queries / eval runs ---------------------------------------
  function saveGolden(query) { stmt.writeGolden.run(query.id, query.connectionId, json(query)); return query }
  function getGolden(id) { const row = stmt.readGolden.get(id); return row ? JSON.parse(row.value) : undefined }
  function listGoldens(connectionId) { return stmt.readGoldens.all(connectionId).map(row => JSON.parse(row.value)) }
  function deleteGolden(id, connectionId) {
    const row = stmt.readGolden.get(id)
    if (!row) return false
    const value = JSON.parse(row.value)
    if (connectionId !== undefined && value.connectionId !== connectionId) return false
    stmt.deleteGolden.run(id)
    return true
  }
  function appendEvalRun(evalRun) { stmt.writeEval.run(evalRun.id, evalRun.connectionId, json(evalRun)); return evalRun }
  function getEvalRun(id) { const row = stmt.readEval.get(id); return row ? JSON.parse(row.value) : undefined }
  function listEvalRuns(connectionId, limit = 20) { return stmt.readEvals.all(connectionId).slice(0, Math.max(1, Math.min(100, limit))).map(row => JSON.parse(row.value)) }

  // -- artifacts ----------------------------------------------------------
  function artifactPath(record) {
    const rel = String(record?.path ?? '')
    if (!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(rel) || rel.split('/').includes('..')) throw new OvmemError('bad-artifact', '非法产物路径', 400)
    const absolute = resolve(resolvedArtifacts, rel)
    if (absolute !== resolvedArtifacts && !absolute.startsWith(resolvedArtifacts + sep)) throw new OvmemError('bad-artifact', '产物路径越界', 400)
    return absolute
  }
  function writeArtifact({ connectionId, kind, ext = 'json', mime = 'application/json', data, name, meta }) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(String(connectionId ?? ''))) throw new OvmemError('bad-connection', '连接 id 不合法', 400)
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(typeof data === 'string' ? data : JSON.stringify(data ?? null, null, 2))
    const sha256 = createHash('sha256').update(buffer).digest('hex')
    const id = randomUUID()
    const safeKind = String(kind ?? 'artifact').replace(/[^a-z0-9_-]/gi, '-').slice(0, 40) || 'artifact'
    const safeExt = /^[a-z0-9]{1,12}$/i.test(String(ext ?? '')) ? String(ext).toLowerCase() : 'bin'
    const rel = `${connectionId}/${safeKind}/${Date.now().toString(36)}-${id.slice(0, 8)}.${safeExt}`
    const absolute = artifactPath({ path: rel })
    mkdirSync(dirname(absolute), { recursive: true, mode: 0o700 })
    writeFileSync(absolute, buffer, { mode: 0o600 })
    const record = {
      id, connectionId, kind: safeKind, name: name ?? basename(rel), path: rel, mime,
      sha256, bytes: buffer.length, at: Date.now(), ...(meta ? { meta } : {}),
    }
    stmt.writeArtifact.run(id, connectionId, json(record))
    return record
  }
  function getArtifactRecord(id) {
    const row = stmt.readArtifact.get(id)
    if (!row) return undefined
    return { ...JSON.parse(row.value), connectionId: row.connection_id }
  }
  function readArtifact(id, connectionId) {
    const record = getArtifactRecord(id)
    if (record === undefined) return undefined
    if (connectionId !== undefined && record.connectionId !== connectionId) return undefined
    const absolute = artifactPath(record)
    if (!existsSync(absolute)) return { ...record, missing: true }
    return { ...record, data: readFileSync(absolute) }
  }
  function listArtifacts(connectionId) { return stmt.readArtifacts.all(connectionId).map(row => JSON.parse(row.value)) }
  function deleteArtifact(id, connectionId) {
    const record = getArtifactRecord(id)
    if (!record) return false
    if (connectionId !== undefined && record.connectionId !== connectionId) return false
    stmt.deleteArtifact.run(id)
    try { rmSync(artifactPath(record), { force: true }) } catch { /* best effort */ }
    return true
  }

  return {
    db, artifactsDir: resolvedArtifacts, secretsPath, tx,
    setSecret, hasSecret, removeSecret, resolveSecret, secretsFileMode,
    setEmbeddingSecret, hasEmbeddingSecret, getEmbeddingSecret, removeEmbeddingSecret,
    listConnections, getConnection, saveConnection, deleteConnection,
    getSettings, saveSettings, getSuppressions, setSuppression, getFreshnessCheckpoint, saveFreshnessCheckpoint,
    saveRun, getRun, listRuns, listActiveRuns, appendEvent, listEvents,
    saveSnapshot, getSnapshot, listSnapshots, deleteSnapshot, replaceItems, listItems, getItem,
    replaceClaims, listClaims,
    replaceLifecycle, listLifecycle,
    replaceEmbeddings, listEmbeddings,
    saveFinding, getFinding, listFindings, upsertFindings, updateFinding, deleteFinding, countOpenFindings,
    saveProposal, getProposal, listProposals,
    appendChange, getChange, listChanges,
    saveTombstone, getTombstone, listTombstones, deleteTombstone,
    saveGolden, getGolden, listGoldens, deleteGolden, appendEvalRun, getEvalRun, listEvalRuns,
    writeArtifact, getArtifactRecord, readArtifact, deleteArtifact, listArtifacts, artifactPath,
  }
}
