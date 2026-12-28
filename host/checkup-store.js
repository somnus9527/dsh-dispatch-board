/**
 * SQLite ledger + artifact store for 降智测试.
 *
 * All tables are new, namespaced `checkup_*`, in the existing dispatch-board.db.
 * Raw events, audit conclusions and human reviews are append-only. Attempt and
 * job rows are snapshots of in-flight state; once terminal they are not edited.
 * Large evidence bytes live beside the ledger under checkup-artifacts/ and the
 * database keeps only ids, hashes, byte lengths and metadata.
 */
import { randomUUID, createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync, chmodSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { CHECKUP_DEFAULT_SELECTED_QUESTIONS } from './checkup.js'

export class CheckupError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'CheckupError'
    this.code = code
    this.status = status
  }
}

export const CHECKUP_DEFAULT_CONFIG = Object.freeze({
  rev: 0,
  defaultParallel: 3,
  attemptBudgetMs: 600000,
  selectedModels: [],
  selectedQuestionIds: [...CHECKUP_DEFAULT_SELECTED_QUESTIONS],
  auditModel: null,
  updatedAt: 0,
})

function json(value) { return JSON.stringify(value) }
function parse(value, fallback) { try { return value === undefined || value === null ? fallback : JSON.parse(value) } catch { return fallback } }

export function createCheckupStore(db, artifactsDir) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS checkup_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS checkup_questions (id TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS checkup_runs (id TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS checkup_jobs (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS checkup_jobs_run ON checkup_jobs(run_id);
    CREATE TABLE IF NOT EXISTS checkup_attempts (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, job_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS checkup_attempts_job ON checkup_attempts(job_id);
    CREATE TABLE IF NOT EXISTS checkup_events (run_id TEXT NOT NULL, seq INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (run_id, seq));
    CREATE TABLE IF NOT EXISTS checkup_audits (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, job_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS checkup_audits_job ON checkup_audits(job_id);
    CREATE TABLE IF NOT EXISTS checkup_reviews (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, job_id TEXT NOT NULL, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS checkup_reviews_job ON checkup_reviews(job_id);
    CREATE TABLE IF NOT EXISTS checkup_artifacts (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, attempt_id TEXT, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS checkup_artifacts_run ON checkup_artifacts(run_id);
  `)
  artifactsDir = resolve(artifactsDir)
  mkdirSync(artifactsDir, { recursive: true, mode: 0o700 })

  const stmt = {
    readSettings: db.prepare("SELECT value FROM checkup_settings WHERE key = 'config'"),
    writeSettings: db.prepare("INSERT INTO checkup_settings (key, value) VALUES ('config', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"),
    readQuestions: db.prepare('SELECT value FROM checkup_questions ORDER BY rowid'),
    readQuestion: db.prepare('SELECT value FROM checkup_questions WHERE id = ?'),
    writeQuestion: db.prepare('INSERT INTO checkup_questions (id, value) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    deleteQuestion: db.prepare('DELETE FROM checkup_questions WHERE id = ?'),
    readRuns: db.prepare('SELECT value FROM checkup_runs ORDER BY rowid DESC'),
    readRun: db.prepare('SELECT value FROM checkup_runs WHERE id = ?'),
    writeRun: db.prepare('INSERT INTO checkup_runs (id, value) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readJobs: db.prepare('SELECT value FROM checkup_jobs WHERE run_id = ? ORDER BY rowid'),
    readJob: db.prepare('SELECT value FROM checkup_jobs WHERE id = ?'),
    writeJob: db.prepare('INSERT INTO checkup_jobs (id, run_id, value) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readAttempts: db.prepare('SELECT value FROM checkup_attempts WHERE job_id = ? ORDER BY rowid'),
    readRunAttempts: db.prepare('SELECT value FROM checkup_attempts WHERE run_id = ? ORDER BY rowid'),
    readAttempt: db.prepare('SELECT value FROM checkup_attempts WHERE id = ?'),
    writeAttempt: db.prepare('INSERT INTO checkup_attempts (id, run_id, job_id, value) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value'),
    readAudits: db.prepare('SELECT value FROM checkup_audits WHERE job_id = ? ORDER BY rowid'),
    readAudit: db.prepare('SELECT value FROM checkup_audits WHERE id = ?'),
    readRunAudits: db.prepare('SELECT value FROM checkup_audits WHERE run_id = ? ORDER BY rowid'),
    writeAudit: db.prepare('INSERT INTO checkup_audits (id, run_id, job_id, value) VALUES (?, ?, ?, ?)'),
    readReviews: db.prepare('SELECT value FROM checkup_reviews WHERE job_id = ? ORDER BY rowid'),
    readReview: db.prepare('SELECT value FROM checkup_reviews WHERE id = ?'),
    readRunReviews: db.prepare('SELECT value FROM checkup_reviews WHERE run_id = ? ORDER BY rowid'),
    writeReview: db.prepare('INSERT INTO checkup_reviews (id, run_id, job_id, value) VALUES (?, ?, ?, ?)'),
    readArtifact: db.prepare('SELECT run_id, attempt_id, value FROM checkup_artifacts WHERE id = ?'),
    readRunArtifacts: db.prepare('SELECT value FROM checkup_artifacts WHERE run_id = ? ORDER BY rowid'),
    writeArtifact: db.prepare('INSERT INTO checkup_artifacts (id, run_id, attempt_id, value) VALUES (?, ?, ?, ?)'),
    maxSeq: db.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM checkup_events WHERE run_id = ?'),
    writeEvent: db.prepare('INSERT INTO checkup_events (run_id, seq, value) VALUES (?, ?, ?)'),
    readEvents: db.prepare('SELECT value FROM checkup_events WHERE run_id = ? AND seq > ? ORDER BY seq LIMIT ?'),
  }

  function tx(work) {
    db.exec('BEGIN IMMEDIATE')
    try { const result = work(); db.exec('COMMIT'); return result } catch (error) { try { db.exec('ROLLBACK') } catch {} ; throw error }
  }

  // -- configuration -----------------------------------------------------
  function getConfig() {
    const row = stmt.readSettings.get()
    const stored = parse(row?.value, {})
    return {
      ...CHECKUP_DEFAULT_CONFIG,
      ...stored,
      selectedModels: Array.isArray(stored.selectedModels) ? stored.selectedModels : [],
      selectedQuestionIds: Array.isArray(stored.selectedQuestionIds) ? stored.selectedQuestionIds : [...CHECKUP_DEFAULT_SELECTED_QUESTIONS],
      auditModel: stored.auditModel && typeof stored.auditModel === 'object' ? stored.auditModel : null,
    }
  }

  function saveConfig(patch, expectedRev) {
    const current = getConfig()
    if (!Number.isInteger(expectedRev) || expectedRev !== current.rev) throw new CheckupError('conflict', '配置已被修改，请刷新后重试', 409)
    const next = { ...current, ...patch, rev: current.rev + 1, updatedAt: Date.now() }
    stmt.writeSettings.run(json(next))
    return next
  }

  // -- question bank -----------------------------------------------------
  function listQuestions() { return stmt.readQuestions.all().map(row => JSON.parse(row.value)) }
  function getQuestion(id) { const row = stmt.readQuestion.get(id); return row ? JSON.parse(row.value) : undefined }
  function ensureDefaultQuestions(makeDefaults) {
    if (stmt.readQuestions.all().length > 0) return
    tx(() => { for (const question of makeDefaults()) stmt.writeQuestion.run(question.id, json(question)) })
  }
  function saveQuestion(question) { stmt.writeQuestion.run(question.id, json(question)); return question }
  function deleteQuestion(id) { stmt.deleteQuestion.run(id) }

  // -- runs / jobs / attempts -------------------------------------------
  function createRun(run, jobs) {
    return tx(() => {
      stmt.writeRun.run(run.id, json(run))
      for (const job of jobs) stmt.writeJob.run(job.id, run.id, json(job))
    })
  }
  function getRun(id) { const row = stmt.readRun.get(id); return row ? JSON.parse(row.value) : undefined }
  function listRuns() { return stmt.readRuns.all().map(row => JSON.parse(row.value)) }
  function saveRun(run) { stmt.writeRun.run(run.id, json(run)); return run }
  function listJobs(runId) { return stmt.readJobs.all(runId).map(row => JSON.parse(row.value)) }
  function listAllJobs() { return db.prepare('SELECT value FROM checkup_jobs ORDER BY rowid').all().map(row => JSON.parse(row.value)) }
  function getJob(id) { const row = stmt.readJob.get(id); return row ? JSON.parse(row.value) : undefined }
  function saveJob(job) { stmt.writeJob.run(job.id, job.runId, json(job)); return job }
  function listAttempts(jobId) { return stmt.readAttempts.all(jobId).map(row => JSON.parse(row.value)) }
  function listRunAttempts(runId) { return stmt.readRunAttempts.all(runId).map(row => JSON.parse(row.value)) }
  function getAttempt(id) { const row = stmt.readAttempt.get(id); return row ? JSON.parse(row.value) : undefined }
  function saveAttempt(attempt) { stmt.writeAttempt.run(attempt.id, attempt.runId, attempt.jobId, json(attempt)); return attempt }
  function appendAudit(audit) { stmt.writeAudit.run(audit.id, audit.runId, audit.jobId, json(audit)); return audit }
  function listAudits(jobId) { return stmt.readAudits.all(jobId).map(row => JSON.parse(row.value)) }
  function listRunAudits(runId) { return stmt.readRunAudits.all(runId).map(row => JSON.parse(row.value)) }
  function getAudit(id) { const row = stmt.readAudit.get(id); return row ? JSON.parse(row.value) : undefined }
  function appendReview(review) { stmt.writeReview.run(review.id, review.runId, review.jobId, json(review)); return review }
  function listReviews(jobId) { return stmt.readReviews.all(jobId).map(row => JSON.parse(row.value)) }
  function listRunReviews(runId) { return stmt.readRunReviews.all(runId).map(row => JSON.parse(row.value)) }
  function getReview(id) { const row = stmt.readReview.get(id); return row ? JSON.parse(row.value) : undefined }

  // -- append-only events -------------------------------------------------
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
  function maxEventSeq(runId) { return Number(stmt.maxSeq.get(runId)?.seq ?? 0) }

  // -- artifacts ----------------------------------------------------------
  function artifactPath(record) {
    const rel = String(record?.path ?? '')
    if (!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(rel) || rel.split('/').includes('..')) throw new CheckupError('bad-artifact', '非法产物路径', 400)
    const absolute = resolve(artifactsDir, rel)
    if (absolute !== artifactsDir && !absolute.startsWith(artifactsDir + sep)) throw new CheckupError('bad-artifact', '产物路径越界', 400)
    return absolute
  }
  /** Store bytes once under the ledger-side artifacts directory and index them. */
  function writeArtifact({ runId, attemptId = null, kind, ext, mime, data, name, meta }) {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.isBuffer(data?.buffer) ? data : Buffer.from(data)
    const sha256 = createHash('sha256').update(buffer).digest('hex')
    const id = randomUUID()
    const safeExt = /^[a-z0-9]{1,10}$/i.test(String(ext ?? '')) ? String(ext).toLowerCase() : 'bin'
    const dir = attemptId ? `${runId}/${attemptId}` : runId
    const rel = `${dir}/${Date.now().toString(36)}-${id.slice(0, 8)}-${kind}.${safeExt}`
    const absolute = artifactPath({ path: rel })
    mkdirSync(dirname(absolute), { recursive: true, mode: 0o700 })
    writeFileSync(absolute, buffer, { mode: 0o600 })
    const record = { id, runId, attemptId, kind, name: name ?? `${kind}.${safeExt}`, path: rel, mime, sha256, bytes: buffer.length, at: Date.now(), ...(meta ? { meta } : {}) }
    stmt.writeArtifact.run(id, runId, attemptId, json(record))
    return { id, kind, name: record.name, mime, sha256, bytes: record.bytes, ...(meta ?? {}) }
  }
  function getArtifactRecord(id) {
    const row = stmt.readArtifact.get(id); if (!row) return undefined
    const record = JSON.parse(row.value)
    return { ...record, runId: row.run_id, attemptId: row.attempt_id }
  }
  function readArtifact(id) {
    const record = getArtifactRecord(id); if (!record) return undefined
    const absolute = artifactPath(record)
    if (!existsSync(absolute)) return { ...record, missing: true }
    return { ...record, data: readFileSync(absolute) }
  }
  function listRunArtifacts(runId) { return stmt.readRunArtifacts.all(runId).map(row => JSON.parse(row.value)) }

  return {
    db, artifactsDir, tx,
    getConfig, saveConfig,
    listQuestions, getQuestion, ensureDefaultQuestions, saveQuestion, deleteQuestion,
    createRun, getRun, listRuns, saveRun, listJobs, listAllJobs, getJob, saveJob,
    listAttempts, listRunAttempts, getAttempt, saveAttempt,
    appendAudit, listAudits, listRunAudits, getAudit,
    appendReview, listReviews, listRunReviews, getReview,
    appendEvent, listEvents, maxEventSeq,
    writeArtifact, getArtifactRecord, readArtifact, listRunArtifacts, artifactPath,
  }
}
