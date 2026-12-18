/**
 * dsh-dispatch-board — Host half.
 *
 * Owns the board ledger in one SQLite database under the Harness home and
 * serves it to the panel over authenticated exact Fetch routes on the shared
 * `/api` channel. The panel never writes `localStorage`; when these routes are
 * unavailable it says so and keeps the session in memory instead of pretending
 * the ledger was saved.
 *
 * The database is opened here rather than through `ctx.storageDomain`: the
 * shipped desktop application composes only the `json` backend, so a domain
 * routed to `sqlite` cannot resolve there. `node:sqlite` ships with the runtime
 * the Harness host runs on, and the schema is two row tables plus one meta
 * table, all written inside a transaction.
 */
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { appendFileSync, chmodSync, existsSync, mkdirSync, realpathSync, statSync, truncateSync } from 'node:fs'
import { dirname, isAbsolute, join, sep } from 'node:path'
import { homedir } from 'node:os'
import {
  TODO_DEFAULT_TIMEOUT_MS, TODO_MAX_TIMEOUT_MS, TODO_MIN_TIMEOUT_MS, TODO_RETRY_MAX_LIMIT,
  briefFromTodo, composeTodoPrompt, resolveTodoPolicy,
} from './host/todo.js'
import {
  TODO_AUTO_TICK_MS, autoRequestId, analyzeTodoAutoTurn, mayAutoRetry,
  planTodoAutoTick, todoAutoRetryDelayMs,
} from './host/todo-auto.js'
import {
  ARENA_CALL_TIMEOUT_MS, ARENA_LESSON_MAX_CHARS, ARENA_LESSON_READ_MAX, ARENA_MAX_CALLS, ARENA_MAX_DAYS,
  ARENA_MAX_INPUT_TOKENS, ARENA_MAX_TOOL_ROUNDS, ARENA_MEMORY_MAX_CHARS, ARENA_RETRY_LIMIT,
  ARENA_REVIEW_DEFAULT_QUOTA, ARENA_REVIEW_MAX_QUOTA, ARENA_REVIEW_MIN_QUOTA, ARENA_RUBRIC_VERSION,
  ARENA_SEAT_COUNT, ARENA_TIMEOUT_MAX_MS, ARENA_TIMEOUT_MIN_MS, applyArenaReply, buildArenaGodPrompt,
  buildArenaPrompt, buildArenaReviewPostPrompt, createArena, nextArenaCall, parseArenaGodReply,
  parseArenaReply, parseArenaReviewPost, ARENA_RULE_SEEDS, summarizeArenaRatings, arenaRulesVersionOf,
} from './host/arena.js'

export const name = 'dsh-dispatch-board'
export const inject = ['connection']

/** Route prefix below `/api`; must match the client's request URLs. */
const API = '/api/dispatch-board'
/** Bumped when the wire payload changes shape. */
const API_VERSION = 1
/** Per-request operation cap; the panel splits larger batches. */
const MAX_OPS = 400
/** Most additional directories one workspace may attach. */
const MAX_ROOTS = 32
/** Stages a durable Todo can be in; implementation progress is derived from runs. */
const TODO_STAGES = ['open', 'done', 'dropped']
/** One implementation run's lifecycle; mapped from the panel turn status. */
const TODO_RUN_STATUSES = ['queued', 'running', 'needs-input', 'succeeded', 'failed', 'cancelled']
const TODO_ACTIVE_RUN_STATUSES = new Set(['queued', 'running', 'needs-input'])
const TODO_SCHEDULE_STATES = ['armed', 'blocked', 'fired', 'missed', 'cancelled']
/** Built-in report template id; future templates extend the same registry shape. */
const DEFAULT_REPORT_TEMPLATE_ID = 'builtin:standard'
/** Longest title derived from a goal's first line. */
const TODO_TITLE_MAX = 72

/** A rejected todo / run request: carries the HTTP status and a stable error code. */
class TodoRequestError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'TodoRequestError'
    this.code = code
    this.status = status
  }
}

/** Whether a value is a plain JSON object. */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Reject keys a write does not accept, so a typo never silently disappears. */
function rejectUnknownFields(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new TodoRequestError('bad-field', `${label}: unknown field "${key}"`)
  }
}

/** Validate one optional text field; an empty string clears it. */
function todoText(value, label, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new TodoRequestError('bad-field', `${label} is required`)
    return undefined
  }
  if (typeof value !== 'string') throw new TodoRequestError('bad-field', `${label} must be a string`)
  const text = value.trim()
  if (text.length === 0) {
    if (required) throw new TodoRequestError('bad-field', `${label} must not be empty`)
    return undefined
  }
  return text
}

/** A title derived from the goal's first non-empty line. */
function deriveTodoTitle(goal) {
  const line = String(goal).split(/\r?\n/).map(part => part.trim()).find(part => part.length > 0) ?? String(goal).trim()
  return line.length > TODO_TITLE_MAX ? `${line.slice(0, TODO_TITLE_MAX)}…` : line
}

/** The full default policy document. */
function defaultTodoPolicy() {
  return {
    model: '',
    effort: '',
    permission: '',
    agentPreset: '',
    retry: { max: 0 },
    timeoutMs: TODO_DEFAULT_TIMEOUT_MS,
    unattended: { allowHighPermission: false },
    report: { enabled: true, templateId: DEFAULT_REPORT_TEMPLATE_ID },
  }
}

/**
 * Normalize a stored policy, filling defaults and keeping unknown fields.
 * @param raw - stored policy document.
 * @returns a complete policy document.
 */
function normalizeStoredTodoPolicy(raw) {
  const out = isRecord(raw) ? { ...raw } : {}
  for (const field of ['model', 'effort', 'permission', 'agentPreset']) {
    out[field] = typeof out[field] === 'string' ? out[field] : ''
  }
  const report = isRecord(out.report) ? { ...out.report } : {}
  report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true
  report.templateId = typeof report.templateId === 'string' && report.templateId.length > 0
    ? report.templateId
    : DEFAULT_REPORT_TEMPLATE_ID
  out.report = report
  const retry = isRecord(out.retry) ? out.retry : {}
  out.retry = {
    max: Number.isInteger(retry.max) && retry.max >= 0 ? Math.min(retry.max, TODO_RETRY_MAX_LIMIT) : 0,
  }
  out.timeoutMs = Number.isInteger(out.timeoutMs)
    && out.timeoutMs >= TODO_MIN_TIMEOUT_MS && out.timeoutMs <= TODO_MAX_TIMEOUT_MS
    ? out.timeoutMs
    : TODO_DEFAULT_TIMEOUT_MS
  const unattended = isRecord(out.unattended) ? out.unattended : {}
  out.unattended = { allowHighPermission: unattended.allowHighPermission === true }
  return out
}

/**
 * Apply a validated policy patch to a stored policy.
 * Only the phase-one fields are writable; unknown stored fields survive.
 */
function applyTodoPolicyPatch(current, patch) {
  if (!isRecord(patch)) throw new TodoRequestError('bad-field', 'policy must be an object')
  rejectUnknownFields(patch, new Set([
    'model', 'effort', 'permission', 'agentPreset', 'report', 'retry', 'timeoutMs', 'unattended',
  ]), 'policy')
  const next = { ...current }
  for (const field of ['model', 'effort', 'permission', 'agentPreset']) {
    if (!Object.hasOwn(patch, field)) continue
    if (typeof patch[field] !== 'string') throw new TodoRequestError('bad-field', `policy.${field} must be a string`)
    next[field] = patch[field].trim()
  }
  if (Object.hasOwn(patch, 'report')) {
    const report = patch.report
    if (!isRecord(report)) throw new TodoRequestError('bad-field', 'policy.report must be an object')
    rejectUnknownFields(report, new Set(['enabled', 'templateId']), 'policy.report')
    const merged = { ...next.report }
    if (Object.hasOwn(report, 'enabled')) {
      if (typeof report.enabled !== 'boolean') throw new TodoRequestError('bad-field', 'policy.report.enabled must be a boolean')
      merged.enabled = report.enabled
    }
    if (Object.hasOwn(report, 'templateId')) {
      if (typeof report.templateId !== 'string' || report.templateId.trim().length === 0) {
        throw new TodoRequestError('bad-field', 'policy.report.templateId must be a non-empty string')
      }
      merged.templateId = report.templateId.trim()
    }
    next.report = merged
  }
  if (Object.hasOwn(patch, 'retry')) {
    const retry = patch.retry
    if (!isRecord(retry)) throw new TodoRequestError('bad-field', 'policy.retry must be an object')
    rejectUnknownFields(retry, new Set(['max']), 'policy.retry')
    const merged = isRecord(next.retry) ? { ...next.retry } : {}
    if (Object.hasOwn(retry, 'max')) {
      if (!Number.isInteger(retry.max) || retry.max < 0 || retry.max > TODO_RETRY_MAX_LIMIT) {
        throw new TodoRequestError('bad-field', `policy.retry.max must be an integer from 0 to ${TODO_RETRY_MAX_LIMIT}`)
      }
      merged.max = retry.max
    }
    next.retry = merged
  }
  if (Object.hasOwn(patch, 'timeoutMs')) {
    const value = patch.timeoutMs
    if (!Number.isInteger(value) || value < TODO_MIN_TIMEOUT_MS || value > TODO_MAX_TIMEOUT_MS) {
      throw new TodoRequestError('bad-field', `policy.timeoutMs must be an integer from ${TODO_MIN_TIMEOUT_MS} to ${TODO_MAX_TIMEOUT_MS}`)
    }
    next.timeoutMs = value
  }
  if (Object.hasOwn(patch, 'unattended')) {
    const unattended = patch.unattended
    if (!isRecord(unattended)) throw new TodoRequestError('bad-field', 'policy.unattended must be an object')
    rejectUnknownFields(unattended, new Set(['allowHighPermission']), 'policy.unattended')
    const merged = isRecord(next.unattended) ? { ...next.unattended } : {}
    if (Object.hasOwn(unattended, 'allowHighPermission')) {
      if (typeof unattended.allowHighPermission !== 'boolean') {
        throw new TodoRequestError('bad-field', 'policy.unattended.allowHighPermission must be a boolean')
      }
      merged.allowHighPermission = unattended.allowHighPermission
    }
    next.unattended = merged
  }
  // A new permission preset invalidates an earlier high-permission opt-in.
  if (Object.hasOwn(patch, 'permission') && next.permission !== current.permission
    && !Object.hasOwn(patch, 'unattended')) {
    next.unattended = { ...(isRecord(next.unattended) ? next.unattended : {}), allowHighPermission: false }
  }
  return next
}

/** Normalize a stored source; unknown shapes fall back to manual rather than fail the read. */
function normalizeTodoSource(raw) {
  if (!isRecord(raw)) return { kind: 'manual' }
  if (raw.kind === 'session' || raw.kind === 'manual' || raw.kind === 'im') return { ...raw }
  return { kind: 'manual' }
}

/**
 * Normalize one stored Todo; a record without an id or goal is unusable and is skipped.
 * Unknown fields are kept so later fields do not break older readers.
 */
function normalizeStoredTodo(raw) {
  if (!isRecord(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.goal !== 'string' || raw.goal.trim().length === 0) return undefined
  const goal = raw.goal.trim()
  const out = { ...raw, v: 1, id: raw.id, goal }
  out.title = typeof raw.title === 'string' && raw.title.trim().length > 0 ? raw.title.trim() : deriveTodoTitle(goal)
  for (const field of ['context', 'prohibitions', 'acceptance']) {
    if (typeof raw[field] === 'string' && raw[field].trim().length > 0) out[field] = raw[field].trim()
    else delete out[field]
  }
  for (const field of ['workspaceId', 'workspacePath']) {
    if (typeof raw[field] === 'string' && raw[field].length > 0) out[field] = raw[field]
    else delete out[field]
  }
  out.source = normalizeTodoSource(raw.source)
  out.createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  if (Number.isFinite(raw.dueAt)) out.dueAt = raw.dueAt
  else delete out.dueAt
  out.rerunnable = raw.rerunnable === true
  out.stage = TODO_STAGES.includes(raw.stage) ? raw.stage : 'open'
  out.policy = normalizeStoredTodoPolicy(raw.policy)
  return out
}

/** Normalize a stored run; a record without an id or todoId is unusable. */
function normalizeStoredTodoRun(raw) {
  if (!isRecord(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  const out = { ...raw, v: 1, id: raw.id, todoId: raw.todoId }
  out.trigger = raw.trigger === 'schedule' || raw.trigger === 'retry' ? raw.trigger : 'manual'
  out.launch = raw.launch === 'composer' ? 'composer' : 'direct'
  out.createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.status = TODO_RUN_STATUSES.includes(raw.status) ? raw.status : 'queued'
  for (const field of ['threadId', 'startTurnId', 'sessionId']) {
    if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field]
  }
  out.brief = isRecord(raw.brief) ? raw.brief : { title: '', goal: '' }
  out.policy = normalizeStoredResolvedPolicy(raw.policy)
  out.prompt = typeof raw.prompt === 'string' ? raw.prompt : ''
  if (typeof raw.report === 'string') out.report = raw.report
  else delete out.report
  if (isRecord(raw.failure)) {
    out.failure = {
      ...raw.failure,
      kind: typeof raw.failure.kind === 'string' ? raw.failure.kind : 'failed',
      message: typeof raw.failure.message === 'string' ? raw.failure.message : '',
    }
  } else {
    delete out.failure
  }
  for (const field of ['startedAt', 'endedAt', 'scheduledFor', 'nextRetryAt']) {
    if (Number.isFinite(raw[field])) out[field] = raw[field]
    else delete out[field]
  }
  if (!(Number.isInteger(raw.retryIndex) && raw.retryIndex >= 0)) delete out.retryIndex
  if (typeof raw.retryOf !== 'string' || raw.retryOf.length === 0) delete out.retryOf
  if (Array.isArray(raw.steps)) {
    out.steps = []
    for (const item of raw.steps.slice(0, 20)) {
      if (!isRecord(item) || typeof item.summary !== 'string') continue
      if (item.kind !== 'tool' && item.kind !== 'note') continue
      out.steps.push({
        kind: item.kind,
        ...(typeof item.name === 'string' && item.name.length > 0 ? { name: item.name } : {}),
        summary: item.summary.slice(0, 200),
      })
    }
  } else {
    delete out.steps
  }
  return out
}

/** Normalize a stored one-shot schedule; invalid records are skipped. */
function normalizeStoredSchedule(raw) {
  if (!isRecord(raw)) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return undefined
  if (!TODO_SCHEDULE_STATES.includes(raw.state)) return undefined
  const out = { ...raw, v: 1, todoId: raw.todoId, at: raw.at, state: raw.state }
  out.createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  if (Number.isFinite(raw.firedAt)) out.firedAt = raw.firedAt
  else delete out.firedAt
  if (typeof raw.runId !== 'string' || raw.runId.length === 0) delete out.runId
  if (isRecord(raw.reason) && typeof raw.reason.code === 'string' && typeof raw.reason.message === 'string') {
    out.reason = { code: raw.reason.code, message: raw.reason.message }
  } else {
    delete out.reason
  }
  return out
}

/** Normalize the policy snapshot stored on a run. */
function normalizeStoredResolvedPolicy(raw) {
  const out = isRecord(raw) ? { ...raw } : {}
  for (const field of ['model', 'effort', 'permission', 'agentPreset']) {
    out[field] = typeof out[field] === 'string' ? out[field] : ''
  }
  const report = isRecord(out.report) ? { ...out.report } : {}
  report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true
  report.template = isRecord(report.template) ? report.template : null
  out.report = report
  const retry = isRecord(out.retry) ? out.retry : {}
  out.retry = {
    max: Number.isInteger(retry.max) && retry.max >= 0 ? Math.min(retry.max, TODO_RETRY_MAX_LIMIT) : 0,
  }
  out.timeoutMs = Number.isInteger(out.timeoutMs)
    && out.timeoutMs >= TODO_MIN_TIMEOUT_MS && out.timeoutMs <= TODO_MAX_TIMEOUT_MS
    ? out.timeoutMs
    : TODO_DEFAULT_TIMEOUT_MS
  const unattended = isRecord(out.unattended) ? out.unattended : {}
  out.unattended = { allowHighPermission: unattended.allowHighPermission === true }
  return out
}

/** Whether `child` is `parent` itself or lies below it. */
function within(parent, child) {
  if (parent === sep) return child.startsWith(sep)
  return child === parent || child.startsWith(parent.endsWith(sep) ? parent : `${parent}${sep}`)
}

/**
 * Canonical directory for a path the panel supplied.
 * @param value - absolute path from a directory picker or a text field.
 * @returns the real path, or undefined when it is not an absolute existing directory.
 */
function canonicalDirectory(value) {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0')) return undefined
  if (!isAbsolute(value)) return undefined
  let real
  try {
    real = realpathSync(value)
    if (!statSync(real).isDirectory()) return undefined
  } catch {
    return undefined
  }
  return real
}

/**
 * Validate one `roots` write.
 *
 * Read-only entries are recorded but never granted, so the only honest
 * placement is outside every writable directory: a read-only entry that
 * overlaps the workspace or a writable entry would silently stay writable.
 * @param body - decoded request body.
 * @returns the canonical main path and entries, or an error code with the offending value.
 */
function validateRoots(body) {
  const main = canonicalDirectory(body?.path)
  if (main === undefined) return { error: 'bad-path', detail: String(body?.path ?? '') }
  if (!Array.isArray(body?.roots)) return { error: 'bad-root', detail: 'roots must be an array' }
  if (body.roots.length > MAX_ROOTS) return { error: 'bad-root', detail: `at most ${MAX_ROOTS} directories` }
  const roots = []
  const seen = new Set()
  for (const entry of body.roots) {
    const real = canonicalDirectory(entry?.path)
    if (real === undefined) return { error: 'bad-root', detail: String(entry?.path ?? '') }
    if (entry?.mode !== 'rw' && entry?.mode !== 'ro') return { error: 'bad-root', detail: String(entry?.path ?? '') }
    if (real === main) return { error: 'bad-root', detail: real }
    if (seen.has(real)) return { error: 'bad-root', detail: real }
    seen.add(real)
    roots.push({ path: real, mode: entry.mode })
  }
  for (const entry of roots) {
    if (entry.mode !== 'ro') continue
    if (within(entry.path, main) || within(main, entry.path)) {
      return { error: 'bad-root', detail: entry.path }
    }
    for (const other of roots) {
      if (other.mode !== 'rw') continue
      if (within(entry.path, other.path) || within(other.path, entry.path)) {
        return { error: 'bad-root', detail: entry.path }
      }
    }
  }
  return { path: main, roots }
}

/** Reject a record that could not have come from the ledger serializer. */
function assertRecord(record, label) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError(`${label}: expected an object`)
  }
  if (typeof record.id !== 'string' || record.id.length === 0) {
    throw new TypeError(`${label}: missing id`)
  }
}

/** JSON response helper. */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/** Read a JSON body, tolerating only an empty body. */
async function readJson(request) {
  const text = await request.text()
  if (text.length === 0) return {}
  return JSON.parse(text)
}

/** SQLite file for one Harness home. */
function ledgerPath(ctx) {
  const homePath = ctx.get?.('dshHomePath')
  if (typeof homePath === 'function') return homePath('storages', 'dispatch-board.db')
  const home = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return join(home, 'storages', 'dispatch-board.db')
}

/** Cap of the host diagnostics log; older bytes are dropped on the next write. */
const HOST_LOG_LIMIT = 256 * 1024

/**
 * Append one diagnostics line beside the ledger.
 *
 * The desktop application does not surface host-plugin failures anywhere the
 * user can see, so a route that answers 503 or a plugin that never applies
 * leaves no trace without this file.
 * @param ctx - plugin context, used for the Harness home.
 * @param message - line to record.
 * @returns nothing; a failed write is not worth reporting.
 */
function hostLog(ctx, message) {
  try {
    const file = join(dirname(ledgerPath(ctx)), 'dispatch-board.host.log')
    if (existsSync(file) && statSync(file).size > HOST_LOG_LIMIT) truncateSync(file, 0)
    appendFileSync(file, `${new Date().toISOString()} ${process.pid} ${message}\n`)
  } catch {
    // Diagnostics must never fail the plugin.
  }
}

/** One opened ledger: schema, row accessors, and the transaction seam. */
function openLedger(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  // The ledger holds prompts and reply text; keep it owner-only like the
  // Harness home itself.
  try {
    chmodSync(file, 0o600)
  } catch {
    // A filesystem without POSIX modes keeps the default.
  }
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = NORMAL')
  db.exec(`
    CREATE TABLE IF NOT EXISTS threads (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS turns (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS roots (path TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS todos (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS todo_runs (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS todo_idempotency (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS todo_schedules (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS arena_games (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS arena_events (game TEXT NOT NULL, seq INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (game, seq));
    CREATE TABLE IF NOT EXISTS arena_memories (game TEXT NOT NULL, seat INTEGER NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (game, seat));
    CREATE TABLE IF NOT EXISTS arena_lessons (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS arena_ratings (game TEXT NOT NULL, seat INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (game, seat));
    CREATE TABLE IF NOT EXISTS arena_rule_versions (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `)
  const upsert = {
    threads: db.prepare('INSERT INTO threads (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
    turns: db.prepare('INSERT INTO turns (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  }
  const remove = {
    threads: db.prepare('DELETE FROM threads WHERE key = ?'),
    turns: db.prepare('DELETE FROM turns WHERE key = ?'),
  }
  const readRows = {
    threads: db.prepare('SELECT key, value FROM threads'),
    turns: db.prepare('SELECT key, value FROM turns'),
  }
  const readMeta = db.prepare('SELECT key, value FROM meta')
  const writeMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const readRoots = db.prepare('SELECT path, value FROM roots')
  const readOneRoot = db.prepare('SELECT value FROM roots WHERE path = ?')
  const writeRoot = db.prepare('INSERT INTO roots (path, value) VALUES (?, ?) ON CONFLICT(path) DO UPDATE SET value = excluded.value')
  const removeRoot = db.prepare('DELETE FROM roots WHERE path = ?')
  const count = {
    threads: db.prepare('SELECT COUNT(*) AS total FROM threads'),
    turns: db.prepare('SELECT COUNT(*) AS total FROM turns'),
  }
  const transaction = (work) => {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      try {
        db.exec('ROLLBACK')
      } catch {
        // A failed rollback leaves the transaction open; the next write fails
        // loudly instead of silently mixing with a half-applied batch.
      }
      throw error
    }
  }
  const rows = (table) => readRows[table].all().map((row) => JSON.parse(row.value))
  const meta = () => {
    const result = {}
    for (const row of readMeta.all()) result[row.key] = JSON.parse(row.value)
    return result
  }
  const global = () => {
    const stored = meta()
    return {
      rev: typeof stored.rev === 'number' ? stored.rev : 0,
      ...(stored.settings === undefined ? {} : { settings: stored.settings }),
      ...(stored.ui === undefined ? {} : { ui: stored.ui }),
      ...(stored.importedAt === undefined ? {} : { importedAt: stored.importedAt }),
      ...(stored.importedCounts === undefined ? {} : { importedCounts: stored.importedCounts }),
    }
  }
  const setMeta = (entries) => {
    for (const [key, value] of Object.entries(entries)) writeMeta.run(key, JSON.stringify(value))
  }
  /** Every workspace's attached directories, keyed by canonical main path. */
  const allRoots = () => {
    const result = {}
    for (const row of readRoots.all()) result[row.path] = JSON.parse(row.value)
    return result
  }
  /** Attached directories of one workspace; empty when none were stored. */
  const rootsOf = (path) => {
    const row = readOneRoot.get(path)
    return row === undefined ? [] : JSON.parse(row.value)
  }
  /** Replace one workspace's list; an empty list removes the row. */
  const setRoots = (path, list) => {
    if (list.length === 0) removeRoot.run(path)
    else writeRoot.run(path, JSON.stringify(list))
  }
  const todo = {
    readTodos: db.prepare('SELECT key, value FROM todos'),
    readRuns: db.prepare('SELECT key, value FROM todo_runs'),
    readTodo: db.prepare('SELECT value FROM todos WHERE key = ?'),
    readRun: db.prepare('SELECT value FROM todo_runs WHERE key = ?'),
    writeTodo: db.prepare('INSERT INTO todos (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
    writeRun: db.prepare('INSERT INTO todo_runs (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
    readIdempotency: db.prepare('SELECT value FROM todo_idempotency WHERE key = ?'),
    writeIdempotency: db.prepare('INSERT INTO todo_idempotency (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
    readSchedules: db.prepare('SELECT key, value FROM todo_schedules'),
    readSchedule: db.prepare('SELECT value FROM todo_schedules WHERE key = ?'),
    writeSchedule: db.prepare('INSERT INTO todo_schedules (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  }
  return { db, upsert, remove, readRows: rows, meta, global, setMeta, count, transaction, allRoots, rootsOf, setRoots, todo }
}

const TODO_ADD_FIELDS = new Set([
  'goal', 'title', 'context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath',
  'dueAt', 'rerunnable', 'policy', 'stage',
])
const TODO_UPDATE_FIELDS = new Set([
  'goal', 'title', 'context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath',
  'dueAt', 'rerunnable', 'policy',
])
const TODO_RUN_CREATE_FIELDS = new Set([
  'todoId', 'trigger', 'launch', 'brief', 'policy', 'prompt', 'threadId', 'startTurnId', 'sessionId',
])
const TODO_RUN_UPDATE_FIELDS = new Set([
  'status', 'threadId', 'startTurnId', 'sessionId', 'report', 'failure', 'startedAt', 'endedAt',
  'nextRetryAt', 'steps',
])
const TODO_BRIEF_FIELDS = new Set([
  'title', 'goal', 'context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath',
])

/**
 * The one write/read seam for todos, runs, and tool idempotency.
 *
 * Routes and the agent tool both call these functions so validation, snapshot
 * shapes, and the active-run invariants live in one place. Records are JSON
 * rows in the shared ledger; a malformed row is reported and skipped instead
 * of taking the whole snapshot down.
 * @param opened - an open ledger from {@link openLedger}.
 * @param onBadRecord - diagnostics sink for unreadable rows.
 * @returns the todo store.
 */
function createTodoStore(opened, onBadRecord) {
  const stmt = opened.todo
  const bad = (message) => {
    try {
      onBadRecord?.(message)
    } catch {
      // Diagnostics never fail a read.
    }
  }
  const parse = (row, normalize, label, key) => {
    if (row === undefined) return undefined
    let raw
    try {
      raw = JSON.parse(row.value)
    } catch {
      bad(`${label} ${key ?? '?'}: invalid JSON; skipped`)
      return undefined
    }
    const record = normalize(raw)
    if (record === undefined) bad(`${label} ${key ?? '?'}: invalid record; skipped`)
    return record
  }
  const readAll = (statement, normalize, label) => {
    const result = []
    for (const row of statement.all()) {
      const record = parse(row, normalize, label, row.key)
      if (record !== undefined) result.push(record)
    }
    return result
  }
  const listTodos = () => readAll(stmt.readTodos, normalizeStoredTodo, 'todo')
    .sort((left, right) => right.updatedAt - left.updatedAt)
  const listRuns = () => readAll(stmt.readRuns, normalizeStoredTodoRun, 'todo run')
    .sort((left, right) => right.createdAt - left.createdAt)
  const getTodo = (id) => {
    const row = stmt.readTodo.get(id)
    return parse(row, normalizeStoredTodo, 'todo', id)
  }
  const getRun = (id) => {
    const row = stmt.readRun.get(id)
    return parse(row, normalizeStoredTodoRun, 'todo run', id)
  }
  const activeRunOf = (todoId) => listRuns().find(run => run.todoId === todoId && TODO_ACTIVE_RUN_STATUSES.has(run.status))
  const listSchedules = () => readAll(stmt.readSchedules, normalizeStoredSchedule, 'todo schedule')
    .sort((left, right) => left.at - right.at)
  const getSchedule = (todoId) => parse(stmt.readSchedule.get(todoId), normalizeStoredSchedule, 'todo schedule', todoId)
  const writeSchedule = (schedule) => {
    stmt.writeSchedule.run(schedule.todoId, JSON.stringify(schedule))
    return schedule
  }
  const AUTO_TRIGGERS = new Set(['schedule', 'retry'])
  /** Remove every unclaimed retry marker of one Todo (manual action supersedes them). */
  const clearPendingRetry = (todoId) => {
    for (const run of listRuns()) {
      if (run.todoId !== todoId || run.nextRetryAt === undefined) continue
      const next = { ...run }
      delete next.nextRetryAt
      stmt.writeRun.run(next.id, JSON.stringify(next))
    }
  }
  /** An active automatic run in one workspace blocks another automatic claim there. */
  const workspaceHasActiveAuto = (workspaceId) => listRuns().some(run => (
    AUTO_TRIGGERS.has(run.trigger)
    && TODO_ACTIVE_RUN_STATUSES.has(run.status)
    && run.brief?.workspaceId === workspaceId
  ))

  /** Validate and default a policy supplied when a Todo is created. */
  const newTodoPolicy = (input) => {
    const base = defaultTodoPolicy()
    if (input === undefined) return base
    if (!isRecord(input)) throw new TodoRequestError('bad-field', 'policy must be an object')
    return applyTodoPolicyPatch(base, input)
  }

  /** Validate a brief snapshot for one run; absent means "take the Todo's current brief". */
  const briefForRun = (raw, todo) => {
    if (raw === undefined) {
      return {
        title: todo.title,
        goal: todo.goal,
        ...(todo.context === undefined ? {} : { context: todo.context }),
        ...(todo.prohibitions === undefined ? {} : { prohibitions: todo.prohibitions }),
        ...(todo.acceptance === undefined ? {} : { acceptance: todo.acceptance }),
        ...(todo.workspaceId === undefined ? {} : { workspaceId: todo.workspaceId }),
        ...(todo.workspacePath === undefined ? {} : { workspacePath: todo.workspacePath }),
      }
    }
    if (!isRecord(raw)) throw new TodoRequestError('bad-field', 'brief must be an object')
    rejectUnknownFields(raw, TODO_BRIEF_FIELDS, 'brief')
    const goal = todoText(raw.goal, 'brief.goal', { required: true })
    const title = todoText(raw.title, 'brief.title') ?? deriveTodoTitle(goal)
    const brief = { title, goal }
    for (const field of ['context', 'prohibitions', 'acceptance']) {
      const text = todoText(raw[field], `brief.${field}`)
      if (text !== undefined) brief[field] = text
    }
    for (const field of ['workspaceId', 'workspacePath']) {
      const value = todoText(raw[field], `brief.${field}`)
      if (value !== undefined) brief[field] = value
    }
    return brief
  }

  /** Validate one report template snapshot. */
  const templateSnapshot = (raw) => {
    if (raw === null) return null
    if (!isRecord(raw)) throw new TodoRequestError('bad-field', 'policy.report.template must be an object or null')
    rejectUnknownFields(raw, new Set(['id', 'name', 'version', 'body']), 'policy.report.template')
    const id = todoText(raw.id, 'policy.report.template.id', { required: true })
    const name = todoText(raw.name, 'policy.report.template.name', { required: true })
    const body = typeof raw.body === 'string' ? raw.body : todoText(raw.body, 'policy.report.template.body', { required: true })
    if (typeof raw.body !== 'string') throw new TodoRequestError('bad-field', 'policy.report.template.body must be a string')
    if (!Number.isFinite(raw.version)) throw new TodoRequestError('bad-field', 'policy.report.template.version must be a number')
    return { id, name, version: raw.version, body }
  }

  /** Validate the resolved policy snapshot a run is started with. */
  const resolvedPolicyForRun = (raw, todoPolicy) => {
    const source = raw === undefined ? {} : raw
    if (!isRecord(source)) throw new TodoRequestError('bad-field', 'policy must be an object')
    rejectUnknownFields(source, new Set([
      'model', 'effort', 'permission', 'agentPreset', 'report', 'retry', 'timeoutMs', 'unattended',
    ]), 'policy')
    const policy = {
      model: typeof source.model === 'string' ? source.model : todoPolicy.model,
      effort: typeof source.effort === 'string' ? source.effort : todoPolicy.effort,
      permission: typeof source.permission === 'string' ? source.permission : todoPolicy.permission,
      agentPreset: typeof source.agentPreset === 'string' ? source.agentPreset : todoPolicy.agentPreset,
      retry: { max: Number.isInteger(todoPolicy.retry?.max) ? todoPolicy.retry.max : 0 },
      timeoutMs: Number.isInteger(todoPolicy.timeoutMs) ? todoPolicy.timeoutMs : TODO_DEFAULT_TIMEOUT_MS,
      unattended: { allowHighPermission: todoPolicy.unattended?.allowHighPermission === true },
      report: { enabled: todoPolicy.report.enabled, template: null },
    }
    if (source.report !== undefined) {
      if (!isRecord(source.report)) throw new TodoRequestError('bad-field', 'policy.report must be an object')
      rejectUnknownFields(source.report, new Set(['enabled', 'template']), 'policy.report')
      if (Object.hasOwn(source.report, 'enabled')) {
        if (typeof source.report.enabled !== 'boolean') throw new TodoRequestError('bad-field', 'policy.report.enabled must be a boolean')
        policy.report.enabled = source.report.enabled
      }
      if (Object.hasOwn(source.report, 'template')) {
        policy.report.template = templateSnapshot(source.report.template)
      }
    }
    if (source.retry !== undefined) {
      if (!isRecord(source.retry)) throw new TodoRequestError('bad-field', 'policy.retry must be an object')
      rejectUnknownFields(source.retry, new Set(['max']), 'policy.retry')
      if (Object.hasOwn(source.retry, 'max')) {
        if (!Number.isInteger(source.retry.max) || source.retry.max < 0 || source.retry.max > TODO_RETRY_MAX_LIMIT) {
          throw new TodoRequestError('bad-field', `policy.retry.max must be an integer from 0 to ${TODO_RETRY_MAX_LIMIT}`)
        }
        policy.retry.max = source.retry.max
      }
    }
    if (source.timeoutMs !== undefined) {
      if (!Number.isInteger(source.timeoutMs) || source.timeoutMs < TODO_MIN_TIMEOUT_MS || source.timeoutMs > TODO_MAX_TIMEOUT_MS) {
        throw new TodoRequestError('bad-field', `policy.timeoutMs must be an integer from ${TODO_MIN_TIMEOUT_MS} to ${TODO_MAX_TIMEOUT_MS}`)
      }
      policy.timeoutMs = source.timeoutMs
    }
    if (source.unattended !== undefined) {
      if (!isRecord(source.unattended)) throw new TodoRequestError('bad-field', 'policy.unattended must be an object')
      rejectUnknownFields(source.unattended, new Set(['allowHighPermission']), 'policy.unattended')
      if (Object.hasOwn(source.unattended, 'allowHighPermission')) {
        if (typeof source.unattended.allowHighPermission !== 'boolean') {
          throw new TodoRequestError('bad-field', 'policy.unattended.allowHighPermission must be a boolean')
        }
        policy.unattended.allowHighPermission = source.unattended.allowHighPermission
      }
    }
    return policy
  }

  /** Add one Todo; the write entry (route or tool) supplies its source. */
  const addTodo = (input, source) => {
    if (!isRecord(input)) throw new TodoRequestError('bad-body', 'todo add must be an object')
    rejectUnknownFields(input, TODO_ADD_FIELDS, 'todo add')
    const goal = todoText(input.goal, 'goal', { required: true })
    const title = todoText(input.title, 'title') ?? deriveTodoTitle(goal)
    if (input.stage !== undefined && !TODO_STAGES.includes(input.stage)) {
      throw new TodoRequestError('bad-stage', `stage must be one of ${TODO_STAGES.join(', ')}`)
    }
    if (input.rerunnable !== undefined && typeof input.rerunnable !== 'boolean') {
      throw new TodoRequestError('bad-field', 'rerunnable must be a boolean')
    }
    if (input.dueAt !== undefined && input.dueAt !== null
      && (typeof input.dueAt !== 'number' || !Number.isFinite(input.dueAt))) {
      throw new TodoRequestError('bad-field', 'dueAt must be a finite timestamp')
    }
    const now = Date.now()
    const todo = {
      v: 1,
      id: randomUUID(),
      title,
      goal,
      ...(todoText(input.context, 'context') === undefined ? {} : { context: todoText(input.context, 'context') }),
      ...(todoText(input.prohibitions, 'prohibitions') === undefined ? {} : { prohibitions: todoText(input.prohibitions, 'prohibitions') }),
      ...(todoText(input.acceptance, 'acceptance') === undefined ? {} : { acceptance: todoText(input.acceptance, 'acceptance') }),
      ...(todoText(input.workspaceId, 'workspaceId') === undefined ? {} : { workspaceId: todoText(input.workspaceId, 'workspaceId') }),
      ...(todoText(input.workspacePath, 'workspacePath') === undefined ? {} : { workspacePath: todoText(input.workspacePath, 'workspacePath') }),
      source: normalizeTodoSource(source),
      createdAt: now,
      updatedAt: now,
      ...(typeof input.dueAt === 'number' ? { dueAt: input.dueAt } : {}),
      rerunnable: input.rerunnable === true,
      stage: input.stage === undefined ? 'open' : input.stage,
      policy: newTodoPolicy(input.policy),
    }
    stmt.writeTodo.run(todo.id, JSON.stringify(todo))
    return todo
  }

  /** Patch only the supplied fields of one Todo. */
  const updateTodo = (id, patch) => {
    if (typeof id !== 'string' || id.length === 0) throw new TodoRequestError('bad-field', 'id is required')
    if (!isRecord(patch)) throw new TodoRequestError('bad-body', 'todo update patch must be an object')
    rejectUnknownFields(patch, TODO_UPDATE_FIELDS, 'todo update')
    if (Object.keys(patch).length === 0) throw new TodoRequestError('bad-field', 'todo update requires at least one field')
    const current = getTodo(id)
    if (current === undefined) throw new TodoRequestError('not-found', `待办 ${id} 不存在`, 404)
    const next = { ...current }
    if (Object.hasOwn(patch, 'goal')) next.goal = todoText(patch.goal, 'goal', { required: true })
    for (const field of ['context', 'prohibitions', 'acceptance']) {
      if (!Object.hasOwn(patch, field)) continue
      const text = todoText(patch[field], field)
      if (text === undefined) delete next[field]
      else next[field] = text
    }
    for (const field of ['workspaceId', 'workspacePath']) {
      if (!Object.hasOwn(patch, field)) continue
      const text = todoText(patch[field], field)
      if (text === undefined) delete next[field]
      else next[field] = text
    }
    if (Object.hasOwn(patch, 'dueAt')) {
      if (patch.dueAt === null || patch.dueAt === undefined) delete next.dueAt
      else if (typeof patch.dueAt !== 'number' || !Number.isFinite(patch.dueAt)) {
        throw new TodoRequestError('bad-field', 'dueAt must be a finite timestamp')
      } else next.dueAt = patch.dueAt
    }
    if (Object.hasOwn(patch, 'rerunnable')) {
      if (typeof patch.rerunnable !== 'boolean') throw new TodoRequestError('bad-field', 'rerunnable must be a boolean')
      next.rerunnable = patch.rerunnable
    }
    if (Object.hasOwn(patch, 'policy')) next.policy = applyTodoPolicyPatch(current.policy, patch.policy)
    if (Object.hasOwn(patch, 'title')) {
      next.title = todoText(patch.title, 'title') ?? deriveTodoTitle(next.goal)
    } else if (Object.hasOwn(patch, 'goal') && current.title === deriveTodoTitle(current.goal)) {
      // An auto-derived title follows the goal until the human edits it.
      next.title = deriveTodoTitle(next.goal)
    }
    next.updatedAt = Date.now()
    stmt.writeTodo.run(next.id, JSON.stringify(next))
    // Editing the brief or strategy is a human takeover: a retry queued for
    // the old content no longer matches what the user asked for.
    clearPendingRetry(next.id)
    return next
  }

  /** Move a Todo between its three human stages. An active run keeps it from closing. */
  const stageTodo = (id, stage) => {
    if (typeof id !== 'string' || id.length === 0) throw new TodoRequestError('bad-field', 'id is required')
    if (!TODO_STAGES.includes(stage)) {
      throw new TodoRequestError('bad-stage', `stage must be one of ${TODO_STAGES.join(', ')}`)
    }
    const current = getTodo(id)
    if (current === undefined) throw new TodoRequestError('not-found', `待办 ${id} 不存在`, 404)
    if (stage !== 'open') {
      const active = activeRunOf(id)
      if (active !== undefined) {
        throw new TodoRequestError('active-run', `待办 ${id} 已有进行中的实施（${active.id}），请先等待结束或停止后再改阶段`, 409)
      }
    }
    const now = Date.now()
    const next = { ...current, stage, updatedAt: now }
    stmt.writeTodo.run(next.id, JSON.stringify(next))
    if (stage !== 'open') {
      const schedule = getSchedule(id)
      if (schedule !== undefined && schedule.state === 'armed') {
        writeSchedule({ ...schedule, state: 'cancelled', updatedAt: now })
      }
      clearPendingRetry(id)
    }
    return next
  }

  /** Create one implementation run snapshot; enforce the phase-one run invariants. */
  const createRun = (input) => {
    if (!isRecord(input)) throw new TodoRequestError('bad-body', 'run create must be an object')
    rejectUnknownFields(input, TODO_RUN_CREATE_FIELDS, 'todo run create')
    const todoId = todoText(input.todoId, 'todoId', { required: true })
    const todo = getTodo(todoId)
    if (todo === undefined) throw new TodoRequestError('not-found', `待办 ${todoId} 不存在`, 404)
    const runs = listRuns()
    const active = runs.find(run => run.todoId === todoId && TODO_ACTIVE_RUN_STATUSES.has(run.status))
    if (active !== undefined) {
      throw new TodoRequestError('active-run', `待办 ${todoId} 已有进行中的实施（${active.id}），同一时间只能有一个活动 run`, 409)
    }
    if (todo.rerunnable !== true && runs.some(run => run.todoId === todoId && run.status === 'succeeded')) {
      throw new TodoRequestError('not-rerunnable', `待办 ${todoId} 已成功实施过；需先开启「可重复执行」才能再次实施`, 409)
    }
    const trigger = input.trigger === undefined ? 'manual' : input.trigger
    if (trigger !== 'manual') throw new TodoRequestError('bad-field', 'trigger must be manual in this phase')
    const launch = input.launch
    if (launch !== 'direct' && launch !== 'composer') {
      throw new TodoRequestError('bad-field', 'launch must be direct or composer')
    }
    if (typeof input.prompt !== 'string') throw new TodoRequestError('bad-field', 'prompt must be a string')
    const bind = {}
    for (const field of ['threadId', 'startTurnId', 'sessionId']) {
      if (input[field] === undefined || input[field] === null) continue
      if (typeof input[field] !== 'string' || input[field].length === 0) {
        throw new TodoRequestError('bad-field', `${field} must be a non-empty string`)
      }
      bind[field] = input[field]
    }
    if (bind.threadId !== undefined && runs.some(run => run.threadId === bind.threadId)) {
      throw new TodoRequestError('thread-taken', `线程 ${bind.threadId} 已绑定另一条待办的实施`, 409)
    }
    const run = {
      v: 1,
      id: randomUUID(),
      todoId,
      trigger,
      launch,
      createdAt: Date.now(),
      status: 'queued',
      ...bind,
      brief: briefForRun(input.brief, todo),
      policy: resolvedPolicyForRun(input.policy, todo.policy),
      prompt: input.prompt,
    }
    stmt.writeRun.run(run.id, JSON.stringify(run))
    // Starting a manual run cancels a pending automatic retry.
    clearPendingRetry(todoId)
    return run
  }

  /** Build the immutable snapshot one automatic run carries from the current Todo. */
  const automaticRun = (todo, trigger, extra, now = Date.now()) => {
    const brief = briefFromTodo(todo)
    const policy = resolveTodoPolicy(todo.policy)
    return {
      v: 1,
      id: randomUUID(),
      todoId: todo.id,
      trigger,
      launch: 'direct',
      createdAt: now,
      status: 'queued',
      ...extra,
      brief,
      policy,
      prompt: composeTodoPrompt(brief, policy),
    }
  }

  /** Arm or re-arm one Todo's single one-shot plan. */
  const armSchedule = (todoId, at, now = Date.now()) => {
    if (typeof todoId !== 'string' || todoId.length === 0) throw new TodoRequestError('bad-field', 'id is required')
    if (typeof at !== 'number' || !Number.isFinite(at) || at <= now) {
      throw new TodoRequestError('bad-field', 'at must be a finite timestamp in the future')
    }
    return opened.transaction(() => {
      let todo = getTodo(todoId)
      if (todo === undefined) throw new TodoRequestError('not-found', `待办 ${todoId} 不存在`, 404)
      // An automatic run cannot inherit the session default; pin the safe
      // workspace-write preset when the Todo has no explicit permission.
      if (!todo.policy.permission) {
        todo = { ...todo, policy: { ...todo.policy, permission: 'workspace-write' }, updatedAt: now }
        stmt.writeTodo.run(todo.id, JSON.stringify(todo))
      }
      const existing = getSchedule(todoId)
      const schedule = {
        v: 1,
        todoId,
        at,
        state: 'armed',
        createdAt: existing === undefined ? now : existing.createdAt,
        updatedAt: now,
      }
      writeSchedule(schedule)
      // Arming a new plan is also a human takeover of a pending retry.
      clearPendingRetry(todoId)
      return { schedule, todo }
    })
  }

  /** Cancel an armed plan. A plan already past armed is left as its terminal record. */
  const unschedule = (todoId, now = Date.now()) => {
    if (typeof todoId !== 'string' || todoId.length === 0) throw new TodoRequestError('bad-field', 'id is required')
    const current = getSchedule(todoId)
    if (current === undefined) throw new TodoRequestError('not-found', `待办 ${todoId} 没有定时计划`, 404)
    if (current.state !== 'armed') return current
    return writeSchedule({ ...current, state: 'cancelled', updatedAt: now })
  }

  /** Move one still-armed plan to a terminal state (missed/blocked) exactly once. */
  const transitionSchedule = (todoId, expectedAt, state, extra = {}) => opened.transaction(() => {
    const current = getSchedule(todoId)
    if (current === undefined || current.state !== 'armed' || current.at !== expectedAt) return undefined
    return writeSchedule({ ...current, ...extra, state, updatedAt: Date.now() })
  })

  /** Atomically claim a due plan: create its queued run and mark the plan fired. */
  const claimScheduledRun = (todoId, at, now = Date.now()) => opened.transaction(() => {
    const schedule = getSchedule(todoId)
    if (schedule === undefined || schedule.state !== 'armed' || schedule.at !== at) return undefined
    const todo = getTodo(todoId)
    if (todo === undefined || todo.stage !== 'open') return undefined
    const runs = listRuns()
    if (runs.some(run => run.todoId === todoId && TODO_ACTIVE_RUN_STATUSES.has(run.status))) return undefined
    if (todo.workspaceId !== undefined && workspaceHasActiveAuto(todo.workspaceId)) return undefined
    const run = automaticRun(todo, 'schedule', { scheduledFor: at }, now)
    stmt.writeRun.run(run.id, JSON.stringify(run))
    writeSchedule({ ...schedule, state: 'fired', firedAt: now, updatedAt: now, runId: run.id })
    return run
  })

  /** Atomically claim one due retry into a fresh run and clear the old marker. */
  const claimRetryRun = (runId, now = Date.now()) => opened.transaction(() => {
    const previous = getRun(runId)
    if (previous === undefined || previous.status !== 'failed' || typeof previous.nextRetryAt !== 'number') return undefined
    if (previous.nextRetryAt > now || !AUTO_TRIGGERS.has(previous.trigger)) return undefined
    const all = listRuns()
    const newest = all.filter(run => run.todoId === previous.todoId)
      .sort((left, right) => (right.createdAt - left.createdAt) || String(right.id).localeCompare(String(left.id)))[0]
    if (newest?.id !== previous.id) return undefined
    const todo = getTodo(previous.todoId)
    if (todo === undefined || todo.stage !== 'open') return undefined
    if (all.some(run => run.todoId === previous.todoId && TODO_ACTIVE_RUN_STATUSES.has(run.status))) return undefined
    if (todo.workspaceId !== undefined && workspaceHasActiveAuto(todo.workspaceId)) return undefined
    const retryIndex = (Number.isInteger(previous.retryIndex) ? previous.retryIndex : 0) + 1
    const run = automaticRun(todo, 'retry', { retryOf: previous.id, retryIndex }, now)
    stmt.writeRun.run(run.id, JSON.stringify(run))
    const cleared = { ...previous }
    delete cleared.nextRetryAt
    stmt.writeRun.run(cleared.id, JSON.stringify(cleared))
    return run
  })

  /** Patch a run's lifecycle fields; its brief / policy / prompt snapshot never changes. */
  const updateRun = (id, patch) => {
    if (typeof id !== 'string' || id.length === 0) throw new TodoRequestError('bad-field', 'id is required')
    if (!isRecord(patch)) throw new TodoRequestError('bad-body', 'run update patch must be an object')
    rejectUnknownFields(patch, TODO_RUN_UPDATE_FIELDS, 'todo run update')
    if (Object.keys(patch).length === 0) throw new TodoRequestError('bad-field', 'run update requires at least one field')
    const current = getRun(id)
    if (current === undefined) throw new TodoRequestError('not-found', `实施记录 ${id} 不存在`, 404)
    const next = { ...current }
    if (Object.hasOwn(patch, 'status')) {
      if (!TODO_RUN_STATUSES.includes(patch.status)) {
        throw new TodoRequestError('bad-status', `status must be one of ${TODO_RUN_STATUSES.join(', ')}`)
      }
      next.status = patch.status
    }
    for (const field of ['threadId', 'startTurnId', 'sessionId']) {
      if (!Object.hasOwn(patch, field)) continue
      if (patch[field] === null) {
        delete next[field]
        continue
      }
      if (typeof patch[field] !== 'string' || patch[field].length === 0) {
        throw new TodoRequestError('bad-field', `${field} must be a non-empty string or null`)
      }
      if (field === 'threadId' && patch[field] !== current.threadId) {
        const taken = listRuns().some(run => run.id !== id && run.threadId === patch[field])
        if (taken) throw new TodoRequestError('thread-taken', `线程 ${patch[field]} 已绑定另一条待办的实施`, 409)
      }
      next[field] = patch[field]
    }
    if (Object.hasOwn(patch, 'report')) {
      if (patch.report === null) delete next.report
      else if (typeof patch.report !== 'string') throw new TodoRequestError('bad-field', 'report must be a string or null')
      else next.report = patch.report
    }
    if (Object.hasOwn(patch, 'failure')) {
      if (patch.failure === null) delete next.failure
      else {
        if (!isRecord(patch.failure)) throw new TodoRequestError('bad-field', 'failure must be an object or null')
        rejectUnknownFields(patch.failure, new Set(['kind', 'message']), 'failure')
        next.failure = {
          kind: typeof patch.failure.kind === 'string' ? patch.failure.kind : 'failed',
          message: typeof patch.failure.message === 'string' ? patch.failure.message : '',
        }
      }
    }
    for (const field of ['startedAt', 'endedAt', 'nextRetryAt']) {
      if (!Object.hasOwn(patch, field)) continue
      if (patch[field] === null) delete next[field]
      else if (typeof patch[field] !== 'number' || !Number.isFinite(patch[field])) {
        throw new TodoRequestError('bad-field', `${field} must be a finite timestamp or null`)
      } else next[field] = patch[field]
    }
    if (Object.hasOwn(patch, 'steps')) {
      if (patch.steps === null) delete next.steps
      else {
        if (!Array.isArray(patch.steps)) throw new TodoRequestError('bad-field', 'steps must be an array or null')
        if (patch.steps.length > 20) throw new TodoRequestError('bad-field', 'steps may contain at most 20 entries')
        const steps = []
        for (const item of patch.steps) {
          if (!isRecord(item)) throw new TodoRequestError('bad-field', 'steps entries must be objects')
          rejectUnknownFields(item, new Set(['kind', 'name', 'summary']), 'step')
          if (item.kind !== 'tool' && item.kind !== 'note') throw new TodoRequestError('bad-field', 'step.kind must be tool or note')
          if (typeof item.summary !== 'string') throw new TodoRequestError('bad-field', 'step.summary must be a string')
          if (item.name !== undefined && typeof item.name !== 'string') throw new TodoRequestError('bad-field', 'step.name must be a string')
          steps.push({
            kind: item.kind,
            ...(typeof item.name === 'string' && item.name.length > 0 ? { name: item.name } : {}),
            summary: item.summary.slice(0, 200),
          })
        }
        next.steps = steps
      }
    }
    stmt.writeRun.run(next.id, JSON.stringify(next))
    return next
  }

  /** Look up a todo id remembered for one tool add call. */
  const findIdempotent = (key) => {
    const row = stmt.readIdempotency.get(key)
    if (row === undefined) return undefined
    try {
      const parsed = JSON.parse(row.value)
      const id = typeof parsed === 'string' ? parsed : parsed?.todoId
      return typeof id === 'string' && id.length > 0 ? id : undefined
    } catch {
      bad(`idempotency ${key}: invalid JSON; ignored`)
      return undefined
    }
  }

  /**
   * Add a Todo exactly once for one tool call. A retried call returns the
   * original record; the lookup, add, and key write share one transaction.
   */
  const addTodoIdempotent = (key, input, source) => {
    const transaction = () => {
      const existingId = findIdempotent(key)
      if (existingId !== undefined) {
        const existing = getTodo(existingId)
        if (existing !== undefined) return { todo: existing, reused: true }
      }
      const todo = addTodo(input, source)
      stmt.writeIdempotency.run(key, JSON.stringify(todo.id))
      return { todo, reused: false }
    }
    return opened.transaction(transaction)
  }

  return {
    snapshot: () => ({ todos: listTodos(), runs: listRuns(), schedules: listSchedules() }),
    listTodos,
    listRuns,
    listSchedules,
    getTodo,
    getRun,
    getSchedule,
    addTodo,
    updateTodo,
    stageTodo,
    armSchedule,
    unschedule,
    transitionSchedule,
    claimScheduledRun,
    claimRetryRun,
    createRun,
    updateRun,
    findIdempotent,
    addTodoIdempotent,
  }
}

// -- agent tool + skill ------------------------------------------------------

const TODO_TOOL_NAME = 'dispatch_todo'
const TODO_SKILL_NAME = 'dispatch-todo'
/** Rows `list` returns before it summarises the rest. */
const TODO_LIST_LIMIT = 20
const TODO_TOOL_ACTIONS = ['add', 'list', 'get', 'update', 'complete', 'drop', 'reopen']
const TODO_TOOL_FIELDS = [
  'action', 'id', 'title', 'goal', 'context', 'prohibitions', 'acceptance', 'workspace',
  'dueAt', 'rerunnable', 'report', 'stage',
]
const TODO_TOOL_FIELDS_BY_ACTION = {
  add: ['goal', 'title', 'context', 'prohibitions', 'acceptance', 'workspace', 'dueAt', 'rerunnable', 'report'],
  list: ['stage'],
  get: ['id'],
  update: ['id', 'title', 'goal', 'context', 'prohibitions', 'acceptance', 'workspace', 'dueAt', 'rerunnable', 'report'],
  complete: ['id'],
  drop: ['id'],
  reopen: ['id'],
}

/** Raw JSON Schema of `dispatch_todo`'s arguments. */
const TODO_TOOL_PARAMETERS = {
  type: 'object',
  required: ['action'],
  additionalProperties: false,
  properties: {
    action: {
      type: 'string',
      enum: TODO_TOOL_ACTIONS,
      description: 'The operation: add a brief, list/get todos, update content, or complete/drop/reopen.',
    },
    id: {
      type: 'string',
      description: 'Todo id; required by get, update, complete, drop, and reopen.',
    },
    title: {
      type: 'string',
      description: 'Short list title. Omit on add to derive it from the goal; an empty or null title also re-derives it.',
    },
    goal: {
      type: 'string',
      description: 'Required on add: one clear sentence stating what should be achieved. On update, the replacement goal.',
    },
    context: {
      oneOf: [{ type: 'string' }, { type: 'null' }],
      description: 'Key context the implementer must know. Only state facts already known. On update, null clears it.',
    },
    prohibitions: {
      oneOf: [{ type: 'string' }, { type: 'null' }],
      description: 'Explicit things not to do. On update, null clears it.',
    },
    acceptance: {
      oneOf: [{ type: 'string' }, { type: 'null' }],
      description: 'How the result will be accepted. On update, null clears it.',
    },
    workspace: {
      oneOf: [{ type: 'string' }, { type: 'null' }],
      description: 'Registered workspace as id, title, or path. On add, omit to use the current session workspace; null leaves it empty. On update, omit to keep it; null clears it.',
    },
    dueAt: {
      oneOf: [{ type: 'number' }, { type: 'null' }],
      description: 'Due time in epoch milliseconds; display and sorting only, never a trigger.',
    },
    rerunnable: {
      type: 'boolean',
      description: 'Whether a new run is allowed after a successful run. Defaults to false.',
    },
    report: {
      type: 'boolean',
      description: 'Whether implementation should ask for the built-in structured report. Defaults to true.',
    },
    stage: {
      type: 'string',
      enum: ['open', 'done', 'dropped', 'all'],
      description: 'list only: filter by stage. Defaults to open.',
    },
  },
}

/** Canonical result shape of `dispatch_todo`. */
const TODO_TOOL_OUTPUT = {
  type: 'object',
  required: ['ok', 'action', 'text'],
  properties: {
    ok: { type: 'boolean' },
    action: { type: 'string' },
    text: { type: 'string' },
    id: { type: 'string' },
    title: { type: 'string' },
    workspaceId: { type: 'string' },
    ready: { type: 'boolean' },
    stage: { type: 'string' },
    total: { type: 'number' },
    todos: { type: 'array' },
    todo: { type: 'object' },
  },
}

/** Milliseconds rendered as a compact local date, or a dash. */
function todoDate(ts) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return '—'
  try {
    return new Date(ts).toLocaleString('zh-CN', { hour12: false })
  } catch {
    return new Date(ts).toISOString()
  }
}

/** One-line strategy summary shown by `get`. */
function todoPolicyText(policy) {
  const parts = []
  parts.push(policy.model.length > 0
    ? `模型 ${policy.model}${policy.effort.length > 0 ? ` / ${policy.effort}` : ''}`
    : `模型 沿用默认${policy.effort.length > 0 ? ` / ${policy.effort}` : ''}`)
  parts.push(policy.permission.length > 0 ? `权限 ${policy.permission}` : '权限 沿用默认')
  parts.push(policy.agentPreset.length > 0 ? `Agent 预设 ${policy.agentPreset}` : 'Agent 预设 沿用默认')
  parts.push(`报告 ${policy.report.enabled ? `开启（${policy.report.templateId}）` : '关闭'}`)
  return parts.join('；')
}

/** The latest run of one Todo from the store's newest-first list. */
function latestTodoRun(runs, todoId) {
  return runs.find(run => run.todoId === todoId)
}

/** Full text for `get`; context fields are shown verbatim. */
function todoDetailText(todo, runs) {
  const lines = [
    `待办「${todo.title}」`,
    `id: ${todo.id}`,
    `阶段: ${todo.stage}`,
    `目标: ${todo.goal}`,
  ]
  for (const [label, field] of [['上下文', 'context'], ['禁止项', 'prohibitions'], ['验收标准', 'acceptance']]) {
    if (typeof todo[field] === 'string' && todo[field].length > 0) lines.push(`${label}: ${todo[field]}`)
  }
  lines.push(`工作区: ${todo.workspaceId === undefined ? '未选择（未就绪）' : `${todo.workspaceId}${todo.workspacePath ? ` (${todo.workspacePath})` : ''}`}`)
  lines.push(`来源: ${todo.source?.kind ?? 'manual'}${todo.source?.sessionId ? ` (${todo.source.sessionId})` : ''}`)
  lines.push(`创建时间: ${todoDate(todo.createdAt)}；更新时间: ${todoDate(todo.updatedAt)}；截止: ${todo.dueAt === undefined ? '—' : todoDate(todo.dueAt)}`)
  lines.push(`可重复实施: ${todo.rerunnable ? '是' : '否'}`)
  lines.push(`策略: ${todoPolicyText(todo.policy)}`)
  const own = runs.filter(run => run.todoId === todo.id)
  if (own.length === 0) lines.push('实施记录: 无')
  else {
    lines.push(`实施记录（${own.length} 条）:`)
    for (const run of own.slice(0, 5)) {
      lines.push(`- ${run.status}${run.launch ? ` / ${run.launch}` : ''} / ${todoDate(run.createdAt)}${run.failure ? ` / ${run.failure.kind}: ${run.failure.message}` : ''}`)
    }
    if (own.length > 5) lines.push(`- …更早的 ${own.length - 5} 条未展开`)
  }
  return lines.join('\n')
}

/** Resolve a workspace name/id/path against the registered workspaces. */
function resolveWorkspaceRow(rows, value) {
  const needle = value.trim()
  const matches = []
  for (const row of rows) {
    if (row.workspaceId === needle || row.title === needle || row.path === needle) {
      if (!matches.some(item => item.workspaceId === row.workspaceId)) matches.push(row)
    }
  }
  const candidates = () => {
    if (rows.length === 0) return '（没有已注册工作区）'
    const shown = rows.slice(0, 8).map(row => `${row.title || row.workspaceId} [${row.workspaceId}] ${row.path}`).join('；')
    return rows.length > 8 ? `${shown}；…共 ${rows.length} 个` : shown
  }
  if (matches.length === 1) return matches[0]
  if (matches.length === 0) throw new Error(`找不到工作区「${needle}」。可用候选：${candidates()}`)
  throw new Error(`工作区「${needle}」有 ${matches.length} 个同名候选，请改用 id 或路径：${matches.map(row => `${row.title} [${row.workspaceId}] ${row.path}`).join('；')}`)
}

/** Read the registered workspaces, tolerating a missing registry. */
async function readWorkspaceRows(ctx) {
  try {
    const registry = ctx.get?.('workspaceRegistry') ?? ctx.workspaceRegistry
    if (registry === undefined || registry === null || typeof registry.list !== 'function') return []
    const listed = await registry.list()
    if (!Array.isArray(listed)) return []
    const rows = []
    for (const item of listed) {
      const workspaceId = typeof item?.id === 'string' ? item.id : typeof item?.workspaceId === 'string' ? item.workspaceId : ''
      if (workspaceId.length === 0) continue
      let sessionIds = []
      try {
        const value = item.sessionIds
        if (Array.isArray(value)) sessionIds = value
      } catch {
        // A workspace without a readable session list still resolves by id/path.
      }
      rows.push({
        workspaceId,
        title: typeof item?.title === 'string' ? item.title : '',
        path: typeof item?.path === 'string' ? item.path : '',
        sessionIds: sessionIds.filter(id => typeof id === 'string'),
      })
    }
    return rows
  } catch {
    return []
  }
}

/** The registered workspace the calling Agent's Session belongs to, if any. */
function sessionWorkspaceRow(rows, ctx, exec) {
  const session = exec?.agent?.session
  if (session === undefined || session === null) return undefined
  let cwd = typeof session.header?.cwd === 'string' ? session.header.cwd : undefined
  if (cwd === undefined) {
    try {
      const workingDirectory = ctx.get?.('workingDirectory')
      if (workingDirectory !== undefined && typeof workingDirectory.get === 'function') {
        const value = workingDirectory.get(session)
        if (typeof value === 'string' && value.length > 0) cwd = value
      }
    } catch {
      // No working directory service: the Session header is the fallback.
    }
  }
  if (typeof cwd === 'string' && cwd.length > 0) {
    const byPath = rows.find(row => row.path === cwd)
    if (byPath !== undefined) return byPath
  }
  const sessionId = session.id
  if (typeof sessionId === 'string' && sessionId.length > 0) {
    const bySession = rows.find(row => row.sessionIds.includes(sessionId))
    if (bySession !== undefined) return bySession
  }
  return undefined
}

/** Validate the tool arguments and narrow each action's allowed fields. */
function validateTodoToolArgs(args) {
  if (!isRecord(args)) throw new Error('dispatch_todo 参数必须是一个对象')
  const action = args.action
  if (typeof action !== 'string' || !TODO_TOOL_ACTIONS.includes(action)) {
    throw new Error(`未知 action「${String(action)}」；可用：${TODO_TOOL_ACTIONS.join(' / ')}`)
  }
  for (const key of Object.keys(args)) {
    if (!TODO_TOOL_FIELDS.includes(key)) throw new Error(`未知参数「${key}」`)
    if (key !== 'action' && !TODO_TOOL_FIELDS_BY_ACTION[action].includes(key)) {
      throw new Error(`参数「${key}」不适用于 ${action}`)
    }
  }
  const textArg = (key, { allowNull = false, required = false, nonEmpty = false } = {}) => {
    if (!Object.hasOwn(args, key)) {
      if (required) throw new Error(`缺少参数「${key}」`)
      return undefined
    }
    const value = args[key]
    if (value === null && allowNull) return null
    if (typeof value !== 'string') throw new Error(`参数「${key}」必须是字符串${allowNull ? '或 null' : ''}`)
    if ((nonEmpty || required) && value.trim().length === 0) throw new Error(`参数「${key}」不能为空`)
    return value
  }
  if (action === 'add') {
    return {
      action,
      goal: textArg('goal', { required: true, nonEmpty: true }),
      title: textArg('title', { allowNull: true }),
      context: textArg('context', { allowNull: true }),
      prohibitions: textArg('prohibitions', { allowNull: true }),
      acceptance: textArg('acceptance', { allowNull: true }),
      workspace: textArg('workspace', { allowNull: true }),
      ...fieldIfOwn(args, 'dueAt', { allowNull: true, number: true }),
      ...fieldIfOwn(args, 'rerunnable', { boolean: true }),
      ...fieldIfOwn(args, 'report', { boolean: true }),
    }
  }
  if (action === 'list') {
    const stage = args.stage === undefined ? 'open' : args.stage
    if (!['open', 'done', 'dropped', 'all'].includes(stage)) {
      throw new Error('stage 过滤只能是 open / done / dropped / all')
    }
    return { action, stage }
  }
  const id = textArg('id', { required: true, nonEmpty: true })
  if (action === 'get') return { action, id }
  if (action === 'complete' || action === 'drop' || action === 'reopen') return { action, id }
  const update = {
    action,
    id,
    ...fieldIfOwn(args, 'title', { allowNull: true, text: true }),
    ...fieldIfOwn(args, 'goal', { text: true }),
    ...fieldIfOwn(args, 'context', { allowNull: true, text: true }),
    ...fieldIfOwn(args, 'prohibitions', { allowNull: true, text: true }),
    ...fieldIfOwn(args, 'acceptance', { allowNull: true, text: true }),
    ...fieldIfOwn(args, 'workspace', { allowNull: true, text: true }),
    ...fieldIfOwn(args, 'dueAt', { allowNull: true, number: true }),
    ...fieldIfOwn(args, 'rerunnable', { boolean: true }),
    ...fieldIfOwn(args, 'report', { boolean: true }),
  }
  if (Object.keys(update).length <= 2) throw new Error('update 至少需要一项要改的字段')
  return update
}

/** Copy an optional argument when it is present, validating its type. */
function fieldIfOwn(args, key, { allowNull = false, number = false, boolean = false, text = false } = {}) {
  if (!Object.hasOwn(args, key)) return {}
  const value = args[key]
  if (value === null) {
    if (allowNull) return { [key]: null }
    throw new Error(`参数「${key}」不能为 null`)
  }
  if (number) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`参数「${key}」必须是有限数字`)
    return { [key]: value }
  }
  if (boolean) {
    if (typeof value !== 'boolean') throw new Error(`参数「${key}」必须是布尔值`)
    return { [key]: value }
  }
  if (text && typeof value !== 'string') throw new Error(`参数「${key}」必须是字符串`)
  return { [key]: value }
}

/**
 * Build the `dispatch_todo` tool definition without any DSH package import.
 *
 * The tool and the panel routes share the same store. It only manages the
 * brief; it never executes a todo or stores files. Errors are plain messages
 * so the model sees the reason instead of an internal stack.
 * @param storeOf - returns the current todo store, or null when storage is down.
 * @param ctx - Host plugin context (workspace registry, working directory).
 * @returns the raw ToolDefinition.
 */
function createTodoTool(storeOf, ctx) {
  const execute = async (args, exec) => {
    const input = validateTodoToolArgs(args)
    const store = storeOf()
    if (store === null) throw new Error('调度台待办存储不可用（Host 账本未就绪）')
    if (input.action === 'list') {
      const { todos, runs } = store.snapshot()
      const filtered = todos
        .filter(todo => input.stage === 'all' || todo.stage === input.stage)
        .slice()
        .sort((left, right) => right.updatedAt - left.updatedAt)
      const shown = filtered.slice(0, TODO_LIST_LIMIT)
      const items = shown.map((todo) => {
        const run = latestTodoRun(runs, todo.id)
        return {
          id: todo.id,
          title: todo.title,
          stage: todo.stage,
          updatedAt: todo.updatedAt,
          ...(run === undefined ? {} : { runStatus: run.status }),
        }
      })
      const lines = [`待办 ${filtered.length} 条（筛选: ${input.stage}）${filtered.length > shown.length ? `，显示前 ${shown.length} 条` : ''}`]
      for (const item of items) {
        lines.push(`- [${item.stage}] ${item.title} · id=${item.id}${item.runStatus ? ` · 最新实施=${item.runStatus}` : ''} · 更新=${todoDate(item.updatedAt)}`)
      }
      if (filtered.length === 0) lines.push('（没有待办）')
      return { ok: true, action: 'list', text: lines.join('\n'), total: filtered.length, todos: items }
    }
    if (input.action === 'get') {
      const todo = store.getTodo(input.id)
      if (todo === undefined) throw new Error(`待办 ${input.id} 不存在`)
      const { runs } = store.snapshot()
      return { ok: true, action: 'get', id: todo.id, title: todo.title, todo, text: todoDetailText(todo, runs) }
    }
    if (input.action === 'add') {
      const rows = await readWorkspaceRows(ctx)
      const sessionRow = sessionWorkspaceRow(rows, ctx, exec)
      let chosen
      if (input.workspace === undefined) chosen = sessionRow
      else if (input.workspace === null) chosen = undefined
      else chosen = resolveWorkspaceRow(rows, input.workspace)
      const payload = { goal: input.goal }
      if (input.title !== undefined && input.title !== null) payload.title = input.title
      for (const field of ['context', 'prohibitions', 'acceptance']) {
        if (input[field] !== undefined && input[field] !== null) payload[field] = input[field]
      }
      if (chosen !== undefined) {
        payload.workspaceId = chosen.workspaceId
        payload.workspacePath = chosen.path
      }
      if (input.dueAt !== undefined && input.dueAt !== null) payload.dueAt = input.dueAt
      if (input.rerunnable !== undefined) payload.rerunnable = input.rerunnable
      if (input.report !== undefined) payload.policy = { report: { enabled: input.report } }
      const sessionId = typeof exec?.agent?.session?.id === 'string' && exec.agent.session.id.length > 0
        ? exec.agent.session.id
        : undefined
      const source = {
        kind: 'session',
        ...(sessionId === undefined ? {} : { sessionId }),
        ...(sessionRow === undefined ? {} : { workspaceId: sessionRow.workspaceId }),
      }
      const callId = typeof exec?.callId === 'string' && exec.callId.length > 0 ? exec.callId : undefined
      let todo
      let reused = false
      if (callId === undefined) {
        todo = store.addTodo(payload, source)
      } else {
        const key = `tool:${sessionId ?? 'global'}:${callId}`
        const result = store.addTodoIdempotent(key, payload, source)
        todo = result.todo
        reused = result.reused
      }
      const ready = todo.workspaceId !== undefined
      const workspaceNote = ready ? '已带 workspace' : '未带 workspace（未就绪，需在面板补选后才能实施）'
      return {
        ok: true,
        action: 'add',
        id: todo.id,
        title: todo.title,
        ...(todo.workspaceId === undefined ? {} : { workspaceId: todo.workspaceId }),
        ready,
        text: `${reused ? '已存在同一次调用的待办，未重复创建：' : '已记到调度台待办：'}「${todo.title}」，id=${todo.id}，${workspaceNote}。`,
      }
    }
    if (input.action === 'update') {
      const rows = await readWorkspaceRows(ctx)
      const patch = {}
      if (Object.hasOwn(input, 'title')) patch.title = input.title === null ? '' : input.title
      if (Object.hasOwn(input, 'goal')) {
        if (typeof input.goal !== 'string' || input.goal.trim().length === 0) throw new Error('goal 不能为空')
        patch.goal = input.goal
      }
      for (const field of ['context', 'prohibitions', 'acceptance']) {
        if (Object.hasOwn(input, field)) patch[field] = input[field] === null ? null : input[field]
      }
      if (Object.hasOwn(input, 'workspace')) {
        if (input.workspace === null) {
          patch.workspaceId = null
          patch.workspacePath = null
        } else {
          const row = resolveWorkspaceRow(rows, input.workspace)
          patch.workspaceId = row.workspaceId
          patch.workspacePath = row.path
        }
      }
      if (Object.hasOwn(input, 'dueAt')) patch.dueAt = input.dueAt
      if (Object.hasOwn(input, 'rerunnable')) patch.rerunnable = input.rerunnable
      if (Object.hasOwn(input, 'report')) patch.policy = { report: { enabled: input.report } }
      const todo = store.updateTodo(input.id, patch)
      return {
        ok: true,
        action: 'update',
        id: todo.id,
        title: todo.title,
        stage: todo.stage,
        text: `已更新待办「${todo.title}」（id=${todo.id}，阶段 ${todo.stage}）。`,
      }
    }
    const stage = input.action === 'complete' ? 'done' : input.action === 'drop' ? 'dropped' : 'open'
    const todo = store.stageTodo(input.id, stage)
    const verb = input.action === 'complete' ? '标记为已完成' : input.action === 'drop' ? '已放弃' : '已重新打开'
    return {
      ok: true,
      action: input.action,
      id: todo.id,
      title: todo.title,
      stage: todo.stage,
      text: `待办「${todo.title}」（id=${todo.id}）${verb}。`,
    }
  }
  return {
    name: TODO_TOOL_NAME,
    description: '管理调度台（dsh-dispatch-board）的持久待办清单：添加跨会话保存、之后可在调度台面板「实施」的任务简报，或查看、更新、完成、放弃、恢复已有待办。只在用户明确要求管理调度台待办（如「记到待办 / 收件箱 / 以后做」）时调用。收到「记到待办」时先结合上下文和引用文本归纳一份草案，用一条消息向用户确认，确认后再调用 add；用户明确说「直接记 / 不用确认」时除外。不要用它记录当前会话的任务计划——那是原生 todo_write。本工具只管理待办本身，不执行任务，不接收模型、权限、预设或报告模板。',
    parameters: TODO_TOOL_PARAMETERS,
    host: 'independent',
    output: {
      schema: TODO_TOOL_OUTPUT,
      render(_args, value) {
        return [{ type: 'text', text: String(value?.text ?? '') }]
      },
    },
    execute,
  }
}

/** Runtime skill body: the field conventions and examples; the tool is the only write path. */
const TODO_SKILL_DESCRIPTION = '把事项记到调度台待办清单、查看或更新已有待办时使用。只在用户明确要求管理调度台待办时使用；收到添加请求时先给出草案并等用户确认再写入；不要用它记录当前会话的任务计划（原生 todo_write）。'
const TODO_SKILL_CONTENT = `调度台待办（dispatch-todo）是跨会话持久保存、之后可以从调度台面板卡片点「实施」启动派单的任务简报，和当前会话的原生任务计划（todo_write）不是一回事。操作都走 \`dispatch_todo\` 工具。

## 什么时候用

- 用户说「记一下 / 记到待办 / 收件箱 / 以后做 / 改一下那条待办 / 那条待办做完了」等，明确指调度台待办时。
- 用户只是让你们这个会话做一件事、或让你记当前会话的步骤计划时，不要用本技能或 \`dispatch_todo\`；用原生 \`todo_write\`（如果确实需要计划）。

## 收到「记到待办」时：先收集信息并确认，再写入

用户常常正在一个还没结束的会话里，丢来一段**引用文本**加一句「记到调度台待办」或「记到待办」。这句话就是全部输入，不要要求用户按模板重写，也不要反问一串字段。

1. 先收集信息：读懂用户消息和被引用的文字，结合当前会话已经出现的事实（在做什么、发现了什么问题、涉及的文件/位置、已确认的口径、还缺什么）归纳：
   - \`goal\`：一句话写清要解决的问题或要达成的结果（必填）；
   - \`title\`：列表里的短名字（可省略，省略时由目标首行派生）；
   - \`context\`：关键上下文，如问题现象、文件/位置、相关讨论；
   - \`prohibitions\`：明确不做的事；
   - \`acceptance\`：怎样算完成 / 验收；
   - \`workspace\`：默认当前会话的工作区；能明确判断属于另一个已注册工作区时，可按其 id、标题或路径填写。
   也可以根据已知信息补 \`dueAt\`、\`rerunnable\`、\`report\`。
2. 这些字段由你从会话上下文里**合理推断**，不必等用户逐个提供；但只写有依据的内容，不要编造会话里没有的事实或代码位置。拿不准的字段就留空并跳过，不要为了补字段额外问一串问题。
3. **不要立刻调用 \`add\`。** 先用一条简短消息把草案列给用户确认，例如：
   「将按以下信息记入调度台待办：标题：…；目标：…；上下文：…；禁止项：…；验收标准：…；工作区：…。确认吗？」
   消息要一眼能扫完，方便用户直接改某一行或说「确认」。只有用户明确说「直接记 / 不用确认」时才可跳过确认。
4. 用户确认后，调用 \`dispatch_todo\` 的 \`add\`，参数用确认后的最终字段；用户改了哪项就改哪项，不要丢。
5. 写入成功后只回一句：标题、id、是否已带 workspace。不要复述整段字段。

## 字段口径

- \`goal\` 必填；\`title\`、\`context\`、\`prohibitions\`、\`acceptance\`、\`dueAt\` 都可空。
- \`workspace\` 默认取当前会话的工作区。用户明确说这条不属于任何工作区时传 \`null\`；也可以传已注册工作区的 id、标题或路径，找不到时工具会列出候选。没有 workspace 的待办不可实施，面板会显示「未就绪」。
- \`dueAt\`：毫秒时间戳，只在能确定时间时传；只用于显示和排序，不会自动启动。
- \`rerunnable\`：成功之后是否允许再次实施，默认 \`false\`（失败/取消后仍可重新实施）。
- \`report\`：是否要求实施者按内置标准模板给出报告，默认 \`true\`。
- 模型、推理强度、Agent 预设、权限档和报告模板本阶段只能在调度台面板里设置，工具不接收。
- 来源、创建/更新时间、阶段由系统记录；add 不接受 source/createdAt/updatedAt/stage。工具只管理待办，不保存文件，也不执行待办。

## 其他操作与回话

- 查看：\`list\` 默认只列 open（按更新时间倒序，最多 20 条，带 id/标题/阶段/最新实施状态）；\`stage\` 可设为 \`done\`、\`dropped\` 或 \`all\`。\`get\` 才返回全文，仅在需要时用。
- 修改：\`update\`（至少给一项；可空字段传空字符串或 \`null\` 清除，\`workspace: null\` 清空工作区）。更改已有待办内容前，同样先把改动后的草案让用户确认。
- 阶段：\`complete\` / \`drop\` / \`reopen\`。只有用户明确要求时才改阶段；实施成功也不会自动把待办标成 done。
- 同一次工具调用重试（同一个 callId）不会新增第二条待办。
`


/**
 * Grant each Session its workspace's attached directories.
 *
 * The grant is a per-Session runtime effect owned by the policy service: it
 * applies under `workspace-write`, to operations resolved after it, and only
 * to that Session. Read-only entries are recorded but never granted, and a
 * grant is rebuilt whenever its Session is created again (resume included).
 * @param ctx - Host context that owns the registrations.
 * @param open - lazy ledger opener; a closed ledger grants nothing.
 * @returns a notifier the routes call after one workspace's list changed.
 */
function installWritableRootGrants(ctx, open) {
  let changed = () => {}

  ctx.inject(['sandboxPolicy', 'workspaceRegistry'], (scope) => {
    const policy = scope.sandboxPolicy
    const registry = scope.workspaceRegistry
    // dsh 0.2 has no per-Session grants; the routes still serve the lists so a
    // later upgrade keeps them, and the panel hides the directory controls.
    if (typeof policy?.registerWritableRoot !== 'function' || typeof registry?.list !== 'function') return

    /** Live grants: Session -> the workspace path, entry signature, and disposers. */
    const grants = new Map()

    const release = (session) => {
      const grant = grants.get(session)
      if (grant === undefined) return
      for (const dispose of grant.dispose) {
        try {
          dispose()
        } catch {
          // A registration that is already gone needs no second removal.
        }
      }
      grants.delete(session)
    }

    /** The registered workspace whose main directory is this Session's directory. */
    const mainPathOf = (session) => {
      const list = registry.list()
      const cwd = session?.header?.cwd
      const byPath = cwd === undefined ? undefined : list.find((item) => item.path === cwd)
      if (byPath !== undefined) return byPath.path
      // A Session whose Workspace was already removed from the registry still
      // keeps the directory it was opened in; grants are keyed by that path.
      return list.find((item) => item.sessionIds?.includes(session.id))?.path ?? cwd
    }

    /** Register the writable entries a Session's workspace attaches, once. */
    const sync = (session) => {
      const path = mainPathOf(session)
      const dirs = path === undefined
        ? []
        : (open()?.rootsOf(path) ?? []).filter((entry) => entry.mode === 'rw')
      const signature = dirs.map((entry) => entry.path).join('\0')
      const current = grants.get(session)
      if (current !== undefined && current.path === path && current.signature === signature) return
      release(session)
      if (dirs.length === 0) return
      const dispose = []
      for (const entry of dirs) {
        try {
          dispose.push(policy.registerWritableRoot(session, entry.path))
        } catch (error) {
          ctx.logger?.warn?.(`dispatch-board: cannot grant ${entry.path}: ${error?.message ?? error}`)
        }
      }
      grants.set(session, { path, signature, dispose })
    }

    scope.on('agent/created', ({ agent }) => {
      if (agent?.session !== undefined) sync(agent.session)
    })
    scope.on('agent/disposed', ({ agent }) => {
      if (agent?.session !== undefined) release(agent.session)
    })

    changed = (path) => {
      for (const [session, grant] of grants) {
        if (grant.path === path) sync(session)
      }
    }
  })

  return (path) => changed(path)
}


/**
 * The Host-side automated executor: one cadence tick claims due plans /
 * retries, drives one fresh Session per run, tracks its turn, and writes
 * the final snapshot back without depending on the panel.
 *
 * @param options - live service scope, ledger opener, lazy store, and log sink.
 * @returns the runner's start/stop and tick surface.
 */
function createTodoAutoRunner({ scope, ledger, getStore, log }) {
  const safeLog = (message) => {
    try { log(message) } catch { /* diagnostics never fail a tick */ }
  }
  const tickMs = (() => {
    const raw = Number(process.env.DSH_DISPATCH_BOARD_AUTO_TICK_MS)
    return Number.isFinite(raw) && raw >= 5 ? raw : TODO_AUTO_TICK_MS
  })()
  let stopped = false
  let started = false
  let timer = null
  let ticking = false
  let guardDispose = null
  const unattended = new Set()
  const driving = new Set()
  const aborts = new Map()

  const sleep = (ms, signal) => new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason ?? new Error('aborted')); return }
    const onAbort = () => { clearTimeout(timeout); reject(signal.reason ?? new Error('aborted')) }
    const timeout = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve() }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })

  const readPermissionOptions = () => {
    try {
      const catalog = scope.permissionPresets.catalog()
      if (!catalog || !Array.isArray(catalog.options)) return null
      return catalog.options.map(option => String(option.value)).filter(value => value.length > 0)
    } catch (error) {
      safeLog(`auto: permission catalog failed: ${error?.message ?? error}`)
      return null
    }
  }

  /** Read enough of the Session's newest history to cover its current turn. */
  const readAutoEvents = async (sessionId, signal) => {
    let page = await scope.sessionController.events({
      address: { kind: 'session', sessionId }, maxMessages: 500,
    }, signal)
    let events = page.records.map(record => record.event)
    // A long tool-driven turn can push the prompt message out of the newest
    // page. Page backwards a few times; auto run Sessions start empty, so this
    // still stays bounded.
    let fetched = 1
    while (page.hasMore && fetched < 5) {
      const earliest = events[0]?.seq
      if (!Number.isInteger(earliest) || earliest <= 0) break
      page = await scope.sessionController.events({
        address: { kind: 'session', sessionId }, maxMessages: 500, beforeSeq: earliest,
      }, signal)
      events = [...page.records.map(record => record.event), ...events]
      fetched += 1
    }
    return events
  }

  /** The DSH guard denies tools that would wait for a human on unattended Sessions only. */
  const installGuard = () => {
    guardDispose = scope.tools.guard((exec) => {
      const sessionId = exec?.agent?.session?.id ?? exec?.agent?.id
      if (typeof sessionId !== 'string' || !unattended.has(sessionId)) return undefined
      if (exec.name === 'ask_user_question' || exec.name === 'exit_plan_mode') {
        return '调度台无人值守实施不允许调用需要人回答的工具'
      }
      return undefined
    })
  }

  const bumpRev = (opened) => {
    const current = opened.global()
    opened.setMeta({ rev: (typeof current.rev === 'number' ? current.rev : 0) + 1 })
  }

  /** Add the same ledger card a manual todo launch creates, exactly once. */
  const ensureAutoCard = (run, sessionId, agent) => {
    if (run.threadId !== undefined && run.startTurnId !== undefined) return run
    const opened = ledger()
    if (!opened) return run
    const threadId = run.threadId ?? `todo-thread-${run.id}`
    const turnId = run.startTurnId ?? `todo-turn-${run.id}`
    let workspaceTitle = run.brief.workspaceId ?? ''
    try {
      const workspace = scope.workspaceRegistry?.get?.(run.brief.workspaceId)
      if (typeof workspace?.title === 'string' && workspace.title.length > 0) workspaceTitle = workspace.title
      else if (typeof workspace?.name === 'string' && workspace.name.length > 0) workspaceTitle = workspace.name
    } catch { /* the id is an honest fallback title */ }
    const now = Date.now()
    opened.transaction(() => {
      const threadRows = opened.readRows('threads')
      if (!threadRows.some(row => row?.id === threadId)) {
        opened.upsert.threads.run(threadId, JSON.stringify({
          id: threadId,
          workspaceId: run.brief.workspaceId ?? '',
          workspaceTitle,
          title: run.brief.title || run.brief.goal || '待办实施',
          mode: 'new',
          sessionId,
          ...(run.policy.agentPreset ? { agentPreset: run.policy.agentPreset } : {}),
          createdAt: now,
          updatedAt: now,
        }))
      }
      const turnRows = opened.readRows('turns')
      if (!turnRows.some(row => row?.threadId === threadId && row?.id === turnId)) {
        opened.upsert.turns.run(`${threadId}_${turnId}`, JSON.stringify({
          id: turnId,
          task: run.prompt,
          status: 'queued',
          createdAt: now,
          requestId: autoRequestId(run.id),
          threadId,
          order: 0,
        }))
      }
      bumpRev(opened)
    })
    const updated = getStore().updateRun(run.id, { threadId, startTurnId: turnId })
    safeLog(`auto: card created for run ${run.id} (${threadId}/${turnId})`)
    return updated
  }

  /** Patch only the auto-run card's turn and bump the ledger revision. */
  const patchAutoCard = (run, patch) => {
    if (run.threadId === undefined || run.startTurnId === undefined) return
    const opened = ledger()
    if (!opened) return
    try {
      opened.transaction(() => {
        const rows = opened.readRows('turns')
        const row = rows.find(item => item?.threadId === run.threadId && item?.id === run.startTurnId)
        if (row !== undefined) {
          const next = { ...row, ...patch }
          for (const [key, value] of Object.entries(patch)) if (value === undefined) delete next[key]
          opened.upsert.turns.run(`${run.threadId}_${run.startTurnId}`, JSON.stringify(next))
        }
        const threads = opened.readRows('threads')
        const thread = threads.find(item => item?.id === run.threadId)
        if (thread !== undefined) {
          opened.upsert.threads.run(run.threadId, JSON.stringify({ ...thread, updatedAt: Date.now() }))
        }
        bumpRev(opened)
      })
    } catch (error) {
      safeLog(`auto: card patch failed for run ${run.id}: ${error?.message ?? error}`)
    }
  }

  /** Stop treating one Session as unattended and put its default approval policy back. */
  const releaseUnattended = (run) => {
    const sessionId = run.sessionId
    if (typeof sessionId !== 'string' || sessionId.length === 0) return
    unattended.delete(sessionId)
    try {
      const agent = scope.agents.get(sessionId)
      if (agent === undefined) return
      // Re-selecting the same preset restores its own approval default (usually
      // ask) only for a user continuation; the automatic run is already over.
      scope.permissionPresets.set(agent.session, run.policy.permission || 'workspace-write')
    } catch (error) {
      safeLog(`auto: could not restore permission for ${sessionId}: ${error?.message ?? error}`)
    }
  }

  const failFromError = async (run, error, extra = {}) => {
    const message = error?.message ?? String(error)
    await recordFailure(run, { kind: extra.kind ?? 'dispatch', message }, {
      endedAt: Date.now(), ...(extra.report === undefined ? {} : { report: extra.report }),
      ...(extra.steps === undefined ? {} : { steps: extra.steps }),
      ...(extra.startedAt === undefined ? {} : { startedAt: extra.startedAt }),
      ...(extra.agentTurn === undefined ? {} : { agentTurn: extra.agentTurn }),
      ...(extra.promptSeq === undefined ? {} : { promptSeq: extra.promptSeq }),
    })
  }

  const recordSuccess = async (run, analysis) => {
    const store = getStore()
    if (!store) return
    const endedAt = analysis.endedAt ?? Date.now()
    try {
      store.updateRun(run.id, {
        status: 'succeeded', endedAt,
        ...(analysis.report === undefined ? {} : { report: analysis.report }),
        ...(analysis.steps === undefined ? {} : { steps: analysis.steps }),
        ...(analysis.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      })
    } catch (error) {
      safeLog(`auto: success write failed for ${run.id}: ${error?.message ?? error}`)
      return
    }
    patchAutoCard(run, {
      status: 'done', endedAt, endReason: 'completed',
      ...(analysis.report === undefined ? {} : { report: analysis.report }),
      ...(analysis.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      ...(analysis.turnNumber === undefined ? {} : { agentTurn: analysis.turnNumber }),
      ...(analysis.promptSeq === undefined ? {} : { promptSeq: analysis.promptSeq }),
    })
    releaseUnattended(run)
    safeLog(`auto: run ${run.id} succeeded`)
  }

  /** After a retryable failure, set the marker the scheduler will claim later. */
  const maybeQueueRetry = (runId, endedAt) => {
    const store = getStore()
    if (!store) return
    const run = store.getRun(runId)
    if (!run || !mayAutoRetry(run)) return
    const todo = store.getTodo(run.todoId)
    const max = Number.isInteger(todo?.policy?.retry?.max)
      ? todo.policy.retry.max
      : (Number.isInteger(run.policy.retry?.max) ? run.policy.retry.max : 0)
    const retryIndex = Number.isInteger(run.retryIndex) ? run.retryIndex : 0
    if (retryIndex >= max) return
    const nextRetryAt = endedAt + todoAutoRetryDelayMs(retryIndex)
    try {
      store.updateRun(run.id, { nextRetryAt })
      safeLog(`auto: run ${run.id} will retry at ${new Date(nextRetryAt).toISOString()}`)
    } catch (error) {
      safeLog(`auto: retry scheduling failed for ${run.id}: ${error?.message ?? error}`)
    }
  }

  const recordFailure = async (run, failure, extra = {}) => {
    const store = getStore()
    if (!store) return
    const endedAt = extra.endedAt ?? Date.now()
    try {
      store.updateRun(run.id, {
        status: 'failed', failure, endedAt,
        ...(extra.report === undefined ? {} : { report: extra.report }),
        ...(extra.steps === undefined ? {} : { steps: extra.steps }),
        ...(extra.startedAt === undefined ? {} : { startedAt: extra.startedAt }),
      })
    } catch (error) {
      safeLog(`auto: failure write failed for ${run.id}: ${error?.message ?? error}`)
      return
    }
    patchAutoCard(run, {
      status: 'failed', error: failure.message, endReason: failure.kind, endedAt,
      ...(extra.report === undefined ? {} : { report: extra.report }),
      ...(extra.startedAt === undefined ? {} : { startedAt: extra.startedAt }),
      ...(extra.agentTurn === undefined ? {} : { agentTurn: extra.agentTurn }),
      ...(extra.promptSeq === undefined ? {} : { promptSeq: extra.promptSeq }),
    })
    releaseUnattended(run)
    maybeQueueRetry(run.id, endedAt)
    safeLog(`auto: run ${run.id} failed (${failure.kind}): ${failure.message}`)
  }

  const recordCancelled = async (run, analysis) => {
    const store = getStore()
    if (!store) return
    const endedAt = analysis?.endedAt ?? Date.now()
    try {
      store.updateRun(run.id, {
        status: 'cancelled', endedAt,
        ...(analysis?.report === undefined ? {} : { report: analysis.report }),
        ...(analysis?.steps === undefined ? {} : { steps: analysis.steps }),
        ...(analysis?.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      })
    } catch (error) {
      safeLog(`auto: cancel write failed for ${run.id}: ${error?.message ?? error}`)
      return
    }
    patchAutoCard(run, {
      status: 'stopped', endReason: 'aborted', endedAt,
      ...(analysis?.report === undefined ? {} : { report: analysis.report }),
      ...(analysis?.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      ...(analysis?.turnNumber === undefined ? {} : { agentTurn: analysis.turnNumber }),
      ...(analysis?.promptSeq === undefined ? {} : { promptSeq: analysis.promptSeq }),
    })
    releaseUnattended(run)
    safeLog(`auto: run ${run.id} was cancelled`)
  }

  const cancelQuietly = async (sessionId) => {
    try { scope.sessionController.cancel({ sessionId }) } catch (error) {
      safeLog(`auto: cancel failed for ${sessionId}: ${error?.message ?? error}`)
    }
  }

  /**
   * Apply this run's model, permission preset and approval policy, then put
   * its guard-protected Session into the unattended set.
   */
  const configureSession = async (run, agent, signal) => {
    const sessionId = agent.id
    if (run.policy.model.length > 0) {
      const slash = run.policy.model.indexOf('/')
      if (slash <= 0 || slash === run.policy.model.length - 1) {
        throw new Error(`模型「${run.policy.model}」格式不对，需要 provider/model`)
      }
      const provider = run.policy.model.slice(0, slash)
      const model = run.policy.model.slice(slash + 1)
      await scope.sessionController.selectModel({
        sessionId, provider, model,
        ...(run.policy.effort.length > 0 ? { reasoningEffort: run.policy.effort } : {}),
      })
    }
    // Order matters: selecting a preset resets approval to the preset's own
    // value, so pin `never` after the permission switch.
    const permission = run.policy.permission || 'workspace-write'
    scope.permissionPresets.set(agent.session, permission)
    scope.approval.setPolicy(agent, 'never')
    unattended.add(sessionId)
  }

  /** Load (or create) the Session for one queued run; idempotent across restarts. */
  const ensureSession = async (run, signal) => {
    let current = run
    if (typeof current.sessionId !== 'string' || current.sessionId.length === 0) {
      current = getStore().updateRun(current.id, { sessionId: `session-${randomUUID()}` })
    }
    const sessionId = current.sessionId
    let agent = scope.agents.get(sessionId)
    if (agent !== undefined) return { run: current, agent, created: false }
    let exists = false
    try {
      await scope.sessionController.state({ sessionId }, signal)
      exists = true
    } catch {
      exists = false
    }
    if (exists) {
      const resolved = await scope.sessionController.resolveAgent(sessionId)
      if (resolved?.agent !== undefined) return { run: current, agent: resolved.agent, created: false }
      throw new Error(resolved?.error?.message ?? resolved?.error?.code ?? `无法恢复 Session ${sessionId}`)
    }
    const created = await scope.sessionController.create({
      workspaceId: current.brief.workspaceId,
      sessionId,
      ...(current.policy.agentPreset.length > 0 ? { agentPreset: current.policy.agentPreset } : {}),
    })
    if (created && typeof created.sessionId === 'string' && created.sessionId !== sessionId) {
      current = getStore().updateRun(current.id, { sessionId: created.sessionId })
    }
    agent = scope.agents.get(created?.sessionId ?? sessionId)
    if (agent === undefined) {
      const resolved = await scope.sessionController.resolveAgent(created?.sessionId ?? sessionId)
      agent = resolved?.agent
    }
    if (agent === undefined) throw new Error('Session 已创建，但当前进程没有可用的 Agent')
    return { run: current, agent, created: true }
  }

  /** Dispatch one queued auto run: Session, settings, card, prompt, then watch. */
  const startDispatch = async (runId, signal) => {
    let run = getStore().getRun(runId)
    if (!run || run.status !== 'queued' || !['schedule', 'retry'].includes(run.trigger)) return
    let ensured
    try {
      ensured = await ensureSession(run, signal)
    } catch (error) {
      if (signal.aborted) return
      await failFromError(run, error)
      return
    }
    if (signal.aborted) return
    run = ensured.run
    const agent = ensured.agent
    try {
      await configureSession(run, agent, signal)
    } catch (error) {
      if (signal.aborted) return
      await failFromError(run, error, { kind: 'dispatch' })
      return
    }
    run = ensureAutoCard(run, agent.id, agent)
    try {
      await scope.sessionController.prompt({
        sessionId: agent.id,
        requestId: autoRequestId(run.id),
        mode: 'queue',
        content: [{ type: 'text', text: run.prompt }],
      }, signal)
    } catch (error) {
      if (signal.aborted) return
      await failFromError(run, error, { kind: 'dispatch' })
      return
    }
    if (signal.aborted) return
    try {
      getStore().updateRun(run.id, { status: 'running', startedAt: Date.now() })
    } catch (error) {
      safeLog(`auto: could not mark run ${run.id} running: ${error?.message ?? error}`)
    }
    patchAutoCard(run, { status: 'running', startedAt: Date.now() })
    run = getStore().getRun(run.id) ?? run
    await watchAutoRun(run.id, signal)
  }

  /** Handle a run seen as `running` when the plugin starts or reloads. */
  const resumeRunning = async (runId, signal) => {
    let run = getStore().getRun(runId)
    if (!run || run.status !== 'running' || !['schedule', 'retry'].includes(run.trigger)) return
    if (typeof run.sessionId !== 'string' || run.sessionId.length === 0) {
      return startDispatch(runId, signal)
    }
    let state
    try {
      state = await scope.sessionController.state({ sessionId: run.sessionId }, signal)
    } catch (error) {
      if (signal.aborted) return
      await failFromError(run, error, { kind: 'error' })
      return
    }
    if (state.pendingInput?.length > 0) {
      await cancelQuietly(run.sessionId)
      await recordFailure(run, { kind: 'needs-human', message: '会话需要人工输入，已停止自动实施' }, { endedAt: Date.now() })
      return
    }
    let analysis
    try {
      analysis = analyzeTodoAutoTurn(await readAutoEvents(run.sessionId, signal), autoRequestId(run.id))
    } catch (error) {
      if (signal.aborted) return
      await failFromError(run, error, { kind: 'error' })
      return
    }
    if (analysis.found && analysis.complete) {
      await settleFromAnalysis(run, analysis)
      return
    }
    if (!state.running) {
      await recordFailure(run, { kind: 'interrupted', message: 'Host 重启后会话已停止，未等到回合结束' }, {
        endedAt: Date.now(),
        ...(analysis.report === undefined ? {} : { report: analysis.report }),
        ...(analysis.steps === undefined ? {} : { steps: analysis.steps }),
        ...(analysis.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      })
      return
    }
    // The Agent is live (a plugin reload, not a process restart). Re-enter
    // the unattended set so the fresh guard denies interactive tools.
    unattended.add(run.sessionId)
    try {
      const agent = scope.agents.get(run.sessionId)
      if (agent !== undefined && scope.approval.overrideOf?.(agent.session) !== 'never') {
        scope.approval.setPolicy(agent, 'never')
      }
    } catch (error) {
      safeLog(`auto: resume guard setup failed for ${run.id}: ${error?.message ?? error}`)
    }
    await watchAutoRun(runId, signal)
  }

  /** Turn one complete analysis into success/failure/cancelled plus snapshot. */
  const settleFromAnalysis = async (run, analysis) => {
    if (analysis.outcome === 'succeeded') return recordSuccess(run, analysis)
    if (analysis.outcome === 'cancelled') return recordCancelled(run, analysis)
    return recordFailure(run, analysis.failure ?? { kind: 'error', message: 'Session turn failed' }, {
      endedAt: analysis.endedAt,
      ...(analysis.report === undefined ? {} : { report: analysis.report }),
      ...(analysis.steps === undefined ? {} : { steps: analysis.steps }),
      ...(analysis.startedAt === undefined ? {} : { startedAt: analysis.startedAt }),
      ...(analysis.turnNumber === undefined ? {} : { agentTurn: analysis.turnNumber }),
      ...(analysis.promptSeq === undefined ? {} : { promptSeq: analysis.promptSeq }),
    })
  }

  /** The core tracking loop: wait for quiescence while enforcing timeout and pending input. */
  const watchAutoRun = async (runId, signal) => {
    let lastAnalysis
    for (;;) {
      if (stopped || signal.aborted) return
      const run = getStore().getRun(runId)
      if (!run) return
      if (run.status !== 'running' && run.status !== 'needs-input') return
      if (typeof run.sessionId !== 'string' || run.sessionId.length === 0) return
      const timeoutMs = Number.isInteger(run.policy.timeoutMs) ? run.policy.timeoutMs : TODO_DEFAULT_TIMEOUT_MS
      const deadline = (run.startedAt ?? run.createdAt) + timeoutMs
      if (Date.now() >= deadline) {
        await cancelQuietly(run.sessionId)
        await recordFailure(run, { kind: 'timeout', message: `自动实施超过 ${Math.round(timeoutMs / 60000)} 分钟已取消` }, {
          endedAt: Date.now(),
          ...(lastAnalysis?.report === undefined ? {} : { report: lastAnalysis.report }),
          ...(lastAnalysis?.steps === undefined ? {} : { steps: lastAnalysis.steps }),
        })
        return
      }
      let state
      try {
        state = await scope.sessionController.state({ sessionId: run.sessionId }, signal)
      } catch (error) {
        if (stopped || signal.aborted) return
        await failFromError(run, error, { kind: 'error' })
        return
      }
      if (state.pendingInput?.length > 0) {
        await cancelQuietly(run.sessionId)
        await recordFailure(run, { kind: 'needs-human', message: '会话需要人工输入，已停止自动实施' }, { endedAt: Date.now() })
        return
      }
      let analysis
      try {
        analysis = analyzeTodoAutoTurn(await readAutoEvents(run.sessionId, signal), autoRequestId(runId))
      } catch (error) {
        if (stopped || signal.aborted) return
        await failFromError(run, error, { kind: 'error' })
        return
      }
      lastAnalysis = analysis
      if (analysis.found && analysis.complete) {
        await settleFromAnalysis(run, analysis)
        return
      }
      const remaining = deadline - Date.now()
      if (remaining <= 0) continue
      if (state.running) {
        try {
          await scope.sessionController.wait({
            sessionId: run.sessionId,
            timeoutMs: Math.max(1, Math.min(remaining, 15_000)),
            maxMessages: 1,
          }, signal)
        } catch (error) {
          if (stopped || signal.aborted) return
          // A wait deadline is a normal loop boundary. Other read errors are
          // logged and retried until the run's own timeout decides.
          safeLog(`auto: wait failed for ${runId}: ${error?.message ?? error}`)
          try { await sleep(Math.min(1000, Math.max(50, remaining))) } catch { return }
        }
      } else {
        try { await sleep(Math.max(50, Math.min(500, remaining))) } catch { return }
      }
    }
  }

  /** One run's full lifecycle from claim to terminal state. */
  const driveRun = (runId) => {
    if (stopped || driving.has(runId)) return
    const run = getStore()?.getRun(runId)
    if (!run || !['schedule', 'retry'].includes(run.trigger)) return
    if (!TODO_ACTIVE_RUN_STATUSES.has(run.status)) return
    driving.add(runId)
    const controller = new AbortController()
    aborts.set(runId, controller)
    const task = (async () => {
      try {
        if (run.status === 'queued') await startDispatch(runId, controller.signal)
        else await resumeRunning(runId, controller.signal)
      } catch (error) {
        if (stopped || controller.signal.aborted) return
        const current = getStore()?.getRun(runId)
        if (current && TODO_ACTIVE_RUN_STATUSES.has(current.status)) {
          await failFromError(current, error, { kind: 'error' })
        } else {
          safeLog(`auto: drive error ${runId}: ${error?.message ?? error}`)
        }
      } finally {
        driving.delete(runId)
        aborts.delete(runId)
      }
    })()
    void task
  }

  const recoverActiveRuns = async () => {
    if (stopped) return
    const store = getStore()
    if (!store) return
    for (const run of store.listRuns()) {
      if (!['schedule', 'retry'].includes(run.trigger)) continue
      if (!TODO_ACTIVE_RUN_STATUSES.has(run.status)) continue
      if (!driving.has(run.id)) driveRun(run.id)
    }
  }

  const tick = async () => {
    if (stopped || ticking) return
    ticking = true
    try {
      const store = getStore()
      if (!store) return
      const snapshot = store.snapshot()
      const pendingRetry = snapshot.runs.some(run => typeof run.nextRetryAt === 'number')
      const armed = snapshot.schedules.some(schedule => schedule.state === 'armed')
      if (!pendingRetry && !armed) return
      const workspaces = await readWorkspaceRows(scope)
      const permissions = readPermissionOptions()
      if (permissions === null) return
      const plan = planTodoAutoTick({
        now: Date.now(),
        todos: snapshot.todos,
        runs: snapshot.runs,
        schedules: snapshot.schedules,
        workspaces: workspaces.map(row => row.workspaceId),
        permissions,
        autoReviewAvailable: permissions.includes('auto'),
      })
      for (const action of plan.actions) {
        try {
          if (action.kind === 'missed' || action.kind === 'blocked') {
            const changed = store.transitionSchedule(action.todoId, action.at, action.kind, { reason: action.reason })
            if (changed !== undefined) safeLog(`auto: schedule ${action.todoId} ${action.kind}: ${action.reason.code} ${action.reason.message}`)
          } else if (action.kind === 'stop-retry') {
            store.updateRun(action.runId, { nextRetryAt: null })
            safeLog(`auto: retry ${action.runId} stopped: ${action.reason.code} ${action.reason.message}`)
          } else if (action.kind === 'claim-schedule') {
            const run = store.claimScheduledRun(action.todoId, action.at)
            if (run !== undefined) driveRun(run.id)
          } else if (action.kind === 'claim-retry') {
            const run = store.claimRetryRun(action.runId)
            if (run !== undefined) driveRun(run.id)
          }
        } catch (error) {
          safeLog(`auto: action ${action.kind} failed: ${error?.message ?? error}`)
        }
      }
    } catch (error) {
      safeLog(`auto: tick failed: ${error?.message ?? error}`)
    } finally {
      ticking = false
    }
  }

  const start = () => {
    if (started || stopped) return
    started = true
    try { installGuard() } catch (error) { safeLog(`auto: guard registration failed: ${error?.message ?? error}`) }
    timer = setInterval(() => { void tick() }, tickMs)
    timer.unref?.()
    void recoverActiveRuns()
    void tick()
  }

  const stop = () => {
    if (stopped) return
    stopped = true
    if (timer !== null) clearInterval(timer)
    timer = null
    for (const controller of aborts.values()) {
      try { controller.abort() } catch { /* already gone */ }
    }
    aborts.clear()
    unattended.clear()
    try { guardDispose?.() } catch { /* registration already gone */ }
    guardDispose = null
  }

  return {
    start,
    stop,
    tick,
    recoverActiveRuns,
    available: () => !stopped,
  }
}

/** A rejected arena operation: a stable code plus the HTTP status to report. */
class ArenaRequestError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'ArenaRequestError'
    this.code = code
    this.status = status
  }
}

/**
 * Arena tables on the shared ledger connection. Games and their events are
 * isolated from the dispatch/todo tables; nothing here touches `/state`.
 */
function createArenaStore(opened, onBadRecord) {
  const db = opened.db
  const listRows = db.prepare('SELECT key, value FROM arena_games')
  const readGame = db.prepare('SELECT value FROM arena_games WHERE key = ?')
  const writeGame = db.prepare('INSERT INTO arena_games (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const removeGame = db.prepare('DELETE FROM arena_games WHERE key = ?')
  const readEvents = db.prepare('SELECT value FROM arena_events WHERE game = ? AND seq > ? ORDER BY seq')
  const readMaxSeq = db.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM arena_events WHERE game = ?')
  const writeEvent = db.prepare('INSERT INTO arena_events (game, seq, value) VALUES (?, ?, ?)')
  const removeEvents = db.prepare('DELETE FROM arena_events WHERE game = ?')
  const readMemory = db.prepare('SELECT value FROM arena_memories WHERE game = ? AND seat = ?')
  const writeMemory = db.prepare('INSERT INTO arena_memories (game, seat, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(game, seat) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
  const readMemories = db.prepare('SELECT seat, value, updated_at FROM arena_memories WHERE game = ? ORDER BY seat')
  const removeMemories = db.prepare('DELETE FROM arena_memories WHERE game = ?')
  const readLessonRows = db.prepare('SELECT key, value FROM arena_lessons')
  const writeLesson = db.prepare('INSERT INTO arena_lessons (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const removeLesson = db.prepare('DELETE FROM arena_lessons WHERE key = ?')
  const readRatingRows = db.prepare('SELECT seat, value FROM arena_ratings WHERE game = ? ORDER BY seat')
  const writeRating = db.prepare('INSERT INTO arena_ratings (game, seat, value) VALUES (?, ?, ?) ON CONFLICT(game, seat) DO UPDATE SET value = excluded.value')
  const removeRatings = db.prepare('DELETE FROM arena_ratings WHERE game = ?')
  const readAllRatingRows = db.prepare('SELECT value FROM arena_ratings')
  const readRuleVersionRows = db.prepare('SELECT value FROM arena_rule_versions ORDER BY CAST(key AS INTEGER)')
  const writeRuleVersion = db.prepare('INSERT INTO arena_rule_versions (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const writeSeedRuleVersion = db.prepare('INSERT INTO arena_rule_versions (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING')

  const parseGameRow = (row) => {
    if (row === undefined) return undefined
    try {
      const value = JSON.parse(row.value)
      if (!isRecord(value) || typeof value.id !== 'string' || value.id.length === 0) throw new Error('missing id')
      return value
    } catch (error) {
      try { onBadRecord?.(`arena game ${row.key}: ${error?.message ?? error}`) } catch { /* diagnostics never fail */ }
      return undefined
    }
  }
  const listGames = () => {
    const games = []
    for (const row of listRows.all()) {
      const game = parseGameRow(row)
      if (game !== undefined) games.push(game)
    }
    return games.sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))
  }
  const getGame = (id) => parseGameRow(readGame.get(id))
  const saveGame = (game) => writeGame.run(game.id, JSON.stringify(game))
  const deleteGame = (id) => opened.transaction(() => {
    removeEvents.run(id)
    removeMemories.run(id)
    removeRatings.run(id)
    removeGame.run(id)
  })
  const listEvents = (id, after = 0) => {
    const events = []
    for (const row of readEvents.all(id, after)) {
      try { events.push(JSON.parse(row.value)) } catch (error) {
        try { onBadRecord?.(`arena event ${id}#${events.length + after + 1}: ${error?.message ?? error}`) } catch { /* ignore */ }
      }
    }
    return events
  }
  /** Append drafts with the next seq and one shared wall-clock timestamp. */
  const appendEvents = (id, drafts) => {
    let seq = Number(readMaxSeq.get(id)?.seq ?? 0)
    const at = Date.now()
    const saved = []
    for (const value of drafts) {
      seq += 1
      const event = { ...value, seq, at }
      writeEvent.run(id, seq, JSON.stringify(event))
      saved.push(event)
    }
    return saved
  }
  const getMemory = (gameId, seat) => {
    const row = readMemory.get(gameId, seat)
    if (row === undefined) return { text: '', updatedAt: null }
    try {
      const value = JSON.parse(row.value)
      return { text: typeof value?.text === 'string' ? value.text : '', updatedAt: Number(value?.updatedAt) || null }
    } catch {
      return { text: typeof row.value === 'string' ? row.value : '', updatedAt: null }
    }
  }
  const setMemory = (gameId, seat, text) => {
    const now = Date.now()
    writeMemory.run(gameId, seat, JSON.stringify({ text, updatedAt: now }), now)
    return { text, updatedAt: now }
  }
  const listMemories = (gameId) => {
    const memories = []
    for (const row of readMemories.all(gameId)) {
      try {
        const value = JSON.parse(row.value)
        memories.push({ seat: Number(row.seat), text: typeof value?.text === 'string' ? value.text : '', updatedAt: Number(value?.updatedAt ?? row.updated_at) || null })
      } catch {
        memories.push({ seat: Number(row.seat), text: String(row.value ?? ''), updatedAt: Number(row.updated_at) || null })
      }
    }
    return memories
  }
  const listLessons = () => {
    const lessons = []
    for (const row of readLessonRows.all()) {
      try {
        const value = JSON.parse(row.value)
        if (typeof value?.id === 'string' && typeof value?.text === 'string') lessons.push(value)
      } catch (error) {
        try { onBadRecord?.(`arena lesson ${row.key}: ${error?.message ?? error}`) } catch { /* diagnostics never fail */ }
      }
    }
    return lessons.sort((left, right) => (Number(right.approvedAt) || 0) - (Number(left.approvedAt) || 0)).slice(0, 200)
  }
  const addLesson = (lesson) => {
    writeLesson.run(lesson.id, JSON.stringify(lesson))
    return lesson
  }
  const deleteLesson = (id) => {
    removeLesson.run(id)
    return listLessons()
  }
  const saveRatings = (gameId, rows) => {
    removeRatings.run(gameId)
    for (const row of rows) writeRating.run(gameId, row.seat, JSON.stringify(row))
  }
  const listRatings = (gameId) => {
    const ratings = []
    for (const row of readRatingRows.all(gameId)) {
      try { ratings.push(JSON.parse(row.value)) } catch { /* ignore broken row */ }
    }
    return ratings
  }
  const readRuleVersions = () => {
    const versions = []
    for (const row of readRuleVersionRows.all()) {
      try {
        const value = JSON.parse(row.value)
        if (Number.isInteger(value?.version) && value.version > 0
          && typeof value?.text === 'string' && value.text.length > 0) versions.push(value)
      } catch (error) {
        try { onBadRecord?.(`arena rule version ${row.key}: ${error?.message ?? error}`) } catch { /* ignore */ }
      }
    }
    return versions.sort((left, right) => left.version - right.version)
  }
  /**
   * Keep shipped rulebook seeds available even in an existing database. A
   * newer seed (v6 standard-flow update) is backfilled once, while every
   * already-pinned or God-accepted version stays byte-for-byte untouched.
   */
  const ensureRuleVersions = () => {
    const current = readRuleVersions()
    const present = new Set(current.map(version => version.version))
    const missing = ARENA_RULE_SEEDS.filter(seed => !present.has(seed.version))
    if (missing.length === 0) return current
    const now = Date.now()
    const seeded = missing.map((seed, index) => ({
      ...seed,
      createdAt: now - (missing.length - 1 - index),
    }))
    opened.transaction(() => {
      for (const version of seeded) writeSeedRuleVersion.run(String(version.version), JSON.stringify(version))
    })
    return readRuleVersions()
  }
  const listRuleVersions = () => ensureRuleVersions()
  const latestRuleVersion = () => {
    const versions = listRuleVersions()
    return versions[versions.length - 1]
  }
  const addRuleVersion = (version) => {
    writeRuleVersion.run(String(version.version), JSON.stringify(version))
    return version
  }
  const arenaStatistics = () => {
    const ratings = []
    for (const row of readAllRatingRows.all()) {
      try { ratings.push(JSON.parse(row.value)) } catch { /* ignore broken row */ }
    }
    return summarizeArenaRatings(ratings)
  }
  return {
    listGames, getGame, saveGame, deleteGame, listEvents, appendEvents,
    getMemory, setMemory, listMemories, listLessons, addLesson, deleteLesson, saveRatings, listRatings,
    listRuleVersions, latestRuleVersion, addRuleVersion, arenaStatistics,
  }
}

/** Structural validation for the nine seat configs posted by the arena setup. */
function normalizeArenaModelRef(raw, label) {
  if (!isRecord(raw)) throw new ArenaRequestError('bad-model', `${label}缺少模型`)
  const provider = typeof raw.provider === 'string' ? raw.provider.trim() : ''
  const model = typeof raw.model === 'string' ? raw.model.trim() : ''
  if (provider.length === 0 || model.length === 0) {
    throw new ArenaRequestError('bad-model', `${label}的 provider/model 不能为空`)
  }
  if (provider.length > 160 || model.length > 240) throw new ArenaRequestError('bad-model', `${label}的模型名太长了`)
  const reasoningEffort = typeof raw.reasoningEffort === 'string' ? raw.reasoningEffort.trim() : ''
  return { provider, model, ...(reasoningEffort.length > 0 ? { reasoningEffort } : {}) }
}

function normalizeArenaSeatsInput(input) {
  if (!Array.isArray(input)) throw new ArenaRequestError('bad-seats', 'seats 必须是 9 个席位的数组')
  if (input.length !== ARENA_SEAT_COUNT) throw new ArenaRequestError('bad-seats', `需要恰好 ${ARENA_SEAT_COUNT} 个席位`)
  const seen = new Set()
  const seats = []
  for (const raw of input) {
    if (!isRecord(raw)) throw new ArenaRequestError('bad-seats', '每个席位必须是一个对象')
    if (!Number.isInteger(raw.seat) || raw.seat < 1 || raw.seat > ARENA_SEAT_COUNT) {
      throw new ArenaRequestError('bad-seats', '席位号必须是 1 到 9 的整数')
    }
    if (seen.has(raw.seat)) throw new ArenaRequestError('bad-seats', `席位 ${raw.seat} 重复了`)
    seen.add(raw.seat)
    const name = typeof raw.name === 'string' ? raw.name.trim() : ''
    if (name.length > 24) throw new ArenaRequestError('bad-seats', `席位 ${raw.seat} 的名字不能超过 24 个字`)
    seats.push({
      seat: raw.seat,
      name: name.length > 0 ? name : `席位 ${raw.seat}`,
      model: normalizeArenaModelRef(raw.model, `席位 ${raw.seat} `),
    })
  }
  return seats.sort((left, right) => left.seat - right.seat)
}

/** Validate the adjustable arena knobs sent with a new game or a live update. */
function normalizeArenaSettingsInput(input, options = {}) {
  const forNew = options.forNew === true
  if (input === undefined || input === null) {
    if (forNew) return { timeoutMs: ARENA_CALL_TIMEOUT_MS, reviewQuota: ARENA_REVIEW_DEFAULT_QUOTA }
    return { timeoutMs: ARENA_CALL_TIMEOUT_MS }
  }
  if (!isRecord(input)) throw new ArenaRequestError('bad-settings', 'settings 必须是一个对象')
  const settings = {}
  const timeoutMs = input.timeoutMs
  if (timeoutMs === undefined) {
    if (forNew) settings.timeoutMs = ARENA_CALL_TIMEOUT_MS
  } else {
    if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || !Number.isInteger(timeoutMs)) {
      throw new ArenaRequestError('bad-settings', '单步超时必须是整数毫秒')
    }
    if (timeoutMs < ARENA_TIMEOUT_MIN_MS || timeoutMs > ARENA_TIMEOUT_MAX_MS) {
      throw new ArenaRequestError('bad-settings', `单步超时必须在 ${ARENA_TIMEOUT_MIN_MS / 1000}–${ARENA_TIMEOUT_MAX_MS / 1000} 秒之间`)
    }
    settings.timeoutMs = timeoutMs
  }
  const reviewQuota = input.reviewQuota
  if (reviewQuota === undefined) {
    if (forNew) settings.reviewQuota = ARENA_REVIEW_DEFAULT_QUOTA
  } else {
    if (!Number.isInteger(reviewQuota) || reviewQuota < ARENA_REVIEW_MIN_QUOTA || reviewQuota > ARENA_REVIEW_MAX_QUOTA) {
      throw new ArenaRequestError('bad-settings', `每席复盘次数必须是 ${ARENA_REVIEW_MIN_QUOTA}–${ARENA_REVIEW_MAX_QUOTA} 的整数`)
    }
    settings.reviewQuota = reviewQuota
  }
  return settings
}

/** Per-game timeout knob; old snapshots without settings keep the 60s default. */
function arenaTimeoutMsOf(game) {
  const raw = Number(game?.settings?.timeoutMs)
  return Number.isFinite(raw) && raw >= ARENA_TIMEOUT_MIN_MS && raw <= ARENA_TIMEOUT_MAX_MS
    ? raw
    : ARENA_CALL_TIMEOUT_MS
}

/** Per-seat review-meeting quota; old snapshots without it get the default. */
function arenaReviewQuotaOf(game) {
  const raw = Number(game?.settings?.reviewQuota)
  return Number.isInteger(raw) && raw >= ARENA_REVIEW_MIN_QUOTA && raw <= ARENA_REVIEW_MAX_QUOTA
    ? raw
    : ARENA_REVIEW_DEFAULT_QUOTA
}

/** Loophole proposals the user has neither accepted nor ignored yet. */
function arenaPendingLoopholeIndexes(game) {
  const loopholes = game?.god?.judge?.loopholes
  if (!Array.isArray(loopholes)) return []
  const decision = isRecord(game?.god?.ruleDecision) ? game.god.ruleDecision : {}
  const decided = new Set()
  for (const item of [...(Array.isArray(decision.accepted) ? decision.accepted : []), ...(Array.isArray(decision.rejected) ? decision.rejected : [])]) {
    const index = typeof item === 'number' ? item : item?.index
    if (Number.isInteger(index)) decided.add(index)
  }
  return loopholes.map((_, index) => index).filter(index => !decided.has(index))
}

/** `done` only after both confirmation queues (rules and lessons) are empty. */
function refreshArenaGodStatus(game) {
  if (!isRecord(game?.god) || !isRecord(game.god.judge) || game.god.judge.status !== 'done') return
  const pendingLessons = Array.isArray(game.god.judge.pendingLessons) ? game.god.judge.pendingLessons.length : 0
  game.god.status = pendingLessons > 0 || arenaPendingLoopholeIndexes(game).length > 0
    ? 'awaiting-confirm'
    : 'done'
}

/** Keep the list response small; the full state only travels for a selected game. */
function summarizeArenaGame(game) {
  const state = isRecord(game.state) ? game.state : {}
  return {
    id: game.id,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
    startedAt: game.startedAt ?? null,
    endedAt: game.endedAt ?? null,
    status: game.status,
    day: state.day,
    phase: state.phase,
    winner: state.winner ?? null,
    winReason: state.winReason ?? null,
    usage: game.usage ?? { calls: 0, inputTokens: 0, outputTokens: 0 },
    timeoutMs: arenaTimeoutMsOf(game),
    reviewQuota: arenaReviewQuotaOf(game),
    pauseReason: game.pauseReason ?? null,
    review: isRecord(game.review)
      ? { status: game.review.status, error: game.review.error ?? null }
      : null,
    god: isRecord(game.god)
      ? {
          status: game.god.status ?? null,
          review: isRecord(game.god.review) ? { status: game.god.review.status } : null,
          judge: isRecord(game.god.judge) ? { status: game.god.judge.status, error: game.god.judge.error ?? null } : null,
        }
      : null,
  }
}

/** Pick the game the arena panel should focus when it does not name one. */
function activeArenaGameId(games) {
  return games.find(game =>
    game.status === 'running' || game.status === 'paused' || game.status === 'interrupted')?.id
    ?? games[0]?.id ?? null
}

export function apply(ctx) {
  hostLog(ctx, `apply: connection=${typeof ctx.connection?.fetch?.register}`)
  let ledger
  let todoStore
  let autoRunner = null
  let arenaStore
  let arenaRuntime = null
  /** gameId -> AbortController of the runner currently asking the model. */
  const arenaActive = new Map()
  /** gameId -> AbortController of the review-meeting / God-judgment runner. */
  const arenaPostgame = new Map()
  /** gameId -> partial stream text shown as the current step while it generates. */
  const arenaLive = new Map()

  /** Open once per process; a failure leaves the routes answering 503. */
  const open = () => {
    if (ledger !== undefined) return ledger
    try {
      ledger = openLedger(ledgerPath(ctx))
      hostLog(ctx, `ledger open: ${ledgerPath(ctx)} threads=${ledger.count.threads.get().total} turns=${ledger.count.turns.get().total}`)
      return ledger
    } catch (error) {
      hostLog(ctx, `ledger open failed: ${error?.message ?? error}`)
      ctx.logger?.warn?.(`dispatch-board: cannot open ledger: ${error?.message ?? error}`)
      return null
    }
  }

  ctx.effect(() => () => {
    try { autoRunner?.stop() } catch { /* already stopped */ }
    autoRunner = null
    try {
      for (const controller of arenaActive.values()) controller.abort()
    } catch { /* best effort */ }
    arenaActive.clear()
    arenaLive.clear()
    arenaRuntime = null
    arenaStore = undefined
    try {
      ledger?.db.close()
    } catch {
      // Closing an already-closed database is not worth reporting.
    }
    ledger = undefined
    todoStore = undefined
  }, 'dispatch-board: close ledger')

  /** The todo store over the one open ledger; null when storage is unavailable. */
  const store = () => {
    const opened = open()
    if (opened === null) return null
    if (todoStore === undefined) {
      todoStore = createTodoStore(opened, (message) => hostLog(ctx, `todo store: ${message}`))
    }
    return todoStore
  }

  /** Notify live Sessions after one workspace's directory list changed. */
  const rootsChanged = installWritableRootGrants(ctx, open)

  /** Paths already claimed in this process: a repeat would abort `apply`. */
  const claimed = new Set()
  const route = (path, methods, handler) => {
    if (claimed.has(path)) {
      hostLog(ctx, `route ${path} declared twice; the second registration was skipped`)
      return
    }
    claimed.add(path)
    return ctx.effect(() => ctx.connection.fetch.register({
    path: `${API}${path}`,
    methods,
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const opened = open()
        if (opened === null) return json({ ok: false, error: 'storage-unavailable', api: API_VERSION }, 503)
        return await handler(request, opened)
      } catch (error) {
        hostLog(ctx, `route ${path} failed: ${error?.message ?? error}`)
        return json({ ok: false, error: String(error?.message ?? error), api: API_VERSION }, 500)
      }
    },
    }), `dispatch-board: route ${path}`)
  }

  route('/health', ['GET'], async () => json({ ok: true, api: API_VERSION }))

  /** One JSON write body, refusing malformed or non-object input with a clear code. */
  const readTodoBody = async (request) => {
    let body
    try {
      body = await readJson(request)
    } catch {
      throw new TodoRequestError('bad-json', 'request body must be valid JSON')
    }
    if (!isRecord(body)) throw new TodoRequestError('bad-body', 'request body must be a JSON object')
    return body
  }

  /** Map a rejected todo request to its status and code; unexpected errors stay 500. */
  const todoReply = async (work) => {
    try {
      return json({ ok: true, api: API_VERSION, ...(await work()) })
    } catch (error) {
      if (error instanceof TodoRequestError) {
        hostLog(ctx, `todo request rejected: ${error.code}: ${error.message}`)
        return json({ ok: false, error: error.code, detail: error.message, api: API_VERSION }, error.status)
      }
      throw error
    }
  }

  // Durable todos + their implementation runs (full snapshot for the panel).
  route('/todos', ['GET', 'POST'], async (request) => todoReply(async () => {
    const current = store()
    if (current === null) throw new TodoRequestError('storage-unavailable', 'ledger is unavailable', 503)
    if (request.method === 'GET') {
      return { ...current.snapshot(), auto: { available: autoRunner !== null && autoRunner.available() } }
    }
    const body = await readTodoBody(request)
    const op = body.op
    if (op === 'add') {
      const { op: _op, ...input } = body
      return { todo: current.addTodo(input, { kind: 'manual' }) }
    }
    if (op === 'stage') {
      const { op: _op, id, stage, ...extra } = body
      if (Object.keys(extra).length > 0) {
        throw new TodoRequestError('bad-field', `todo stage: unknown field "${Object.keys(extra)[0]}"`)
      }
      return { todo: current.stageTodo(id, stage) }
    }
    if (op === 'update') {
      const { op: _op, id, patch, ...direct } = body
      let fields = patch
      if (fields === undefined) fields = direct
      else if (Object.keys(direct).length > 0) {
        throw new TodoRequestError('bad-field', 'todo update takes patch or direct fields, not both')
      }
      return { todo: current.updateTodo(id, fields) }
    }
    if (op === 'schedule') {
      const { op: _op, id, at, ...extra } = body
      if (Object.keys(extra).length > 0) {
        throw new TodoRequestError('bad-field', `todo schedule: unknown field "${Object.keys(extra)[0]}"`)
      }
      const result = current.armSchedule(id, at)
      return { schedule: result.schedule, todo: result.todo }
    }
    if (op === 'unschedule') {
      const { op: _op, id, ...extra } = body
      if (Object.keys(extra).length > 0) {
        throw new TodoRequestError('bad-field', `todo unschedule: unknown field "${Object.keys(extra)[0]}"`)
      }
      return { schedule: current.unschedule(id) }
    }
    throw new TodoRequestError('bad-op', 'op must be add, update, stage, schedule, or unschedule')
  }))

  // Implementation runs: create a snapshot first, then patch its lifecycle.
  route('/todo-runs', ['POST'], async (request) => todoReply(async () => {
    const current = store()
    if (current === null) throw new TodoRequestError('storage-unavailable', 'ledger is unavailable', 503)
    const body = await readTodoBody(request)
    if (body.op === 'create') {
      const { op: _op, ...input } = body
      return { run: current.createRun(input) }
    }
    if (body.op === 'update') {
      const { op: _op, id, patch, ...direct } = body
      let fields = patch
      if (fields === undefined) fields = direct
      else if (Object.keys(direct).length > 0) {
        throw new TodoRequestError('bad-field', 'run update takes patch or direct fields, not both')
      }
      return { run: current.updateRun(id, fields) }
    }
    throw new TodoRequestError('bad-op', 'op must be create or update')
  }))

  // Whole ledger snapshot. `rev` lets the panel detect a competing writer.
  route('/state', ['GET'], async (_request, opened) => json({
    ok: true,
    api: API_VERSION,
    global: opened.global(),
    threads: opened.readRows('threads'),
    turns: opened.readRows('turns'),
  }))

  /** Whether this host can grant a Session extra writable directories. */
  const grantsSupported = () => typeof ctx.get?.('sandboxPolicy')?.registerWritableRoot === 'function'

  // Attached directories of every workspace, keyed by canonical main path.
  //
  // Both verbs share ONE registration: the exact-route registry is keyed by
  // path alone and throws on a second registration of the same path, which
  // would abort `apply` before any ledger route existed.
  route('/roots', ['GET', 'POST'], async (request, opened) => {
    if (request.method === 'GET') {
      return json({ ok: true, api: API_VERSION, supported: grantsSupported(), roots: opened.allRoots() })
    }
    const body = await readJson(request)
    const checked = validateRoots(body)
    if (checked.error !== undefined) {
      return json({ ok: false, error: checked.error, detail: checked.detail, api: API_VERSION }, 400)
    }
    opened.setRoots(checked.path, checked.roots)
    rootsChanged(checked.path)
    return json({ ok: true, api: API_VERSION, supported: grantsSupported(), roots: opened.allRoots() })
  })

  // Incremental write: row puts/deletes plus an optional settings/UI document.
  route('/write', ['POST'], async (request, opened) => {
    const body = await readJson(request)
    const ops = Array.isArray(body.ops) ? body.ops : []
    if (ops.length > MAX_OPS) return json({ ok: false, error: 'too-many-ops' }, 400)
    const current = opened.global()
    if (typeof body.baseRev === 'number' && body.baseRev !== current.rev) {
      return json({ ok: false, error: 'rev-conflict', rev: current.rev, api: API_VERSION }, 409)
    }
    for (const op of ops) {
      if (op?.table !== 'threads' && op?.table !== 'turns') return json({ ok: false, error: 'bad-op' }, 400)
      if (typeof op.key !== 'string' || op.key.length === 0) return json({ ok: false, error: 'bad-op' }, 400)
    }
    const next = current.rev + 1
    opened.transaction(() => {
      for (const op of ops) {
        if (op.del === true) opened.remove[op.table].run(op.key)
        else opened.upsert[op.table].run(op.key, JSON.stringify(op.value))
      }
      const entries = { rev: next }
      if (body.global !== undefined && body.global !== null) {
        entries.settings = body.global.settings ?? null
        entries.ui = body.global.ui ?? null
      }
      opened.setMeta(entries)
    })
    return json({ ok: true, api: API_VERSION, rev: next })
  })

  // One-shot migration from the panel's legacy localStorage ledger.
  route('/import', ['POST'], async (request, opened) => {
    const current = opened.global()
    if (current.importedAt !== undefined) {
      return json({ ok: false, error: 'already-imported', rev: current.rev }, 409)
    }
    if (opened.count.threads.get().total > 0 || opened.count.turns.get().total > 0) {
      return json({ ok: false, error: 'not-empty' }, 409)
    }
    const body = await readJson(request)
    const threads = Array.isArray(body.threads) ? body.threads : null
    const turns = Array.isArray(body.turns) ? body.turns : null
    if (threads === null || turns === null) return json({ ok: false, error: 'bad-import' }, 400)
    for (const record of threads) assertRecord(record, 'thread')
    for (const record of turns) {
      assertRecord(record, 'turn')
      // Turn rows are addressed by `<threadId>_<turnId>`, the key every later
      // write uses; a bare turn id would strand the row out of reach.
      if (typeof record.threadId !== 'string' || record.threadId.length === 0) {
        return json({ ok: false, error: 'bad-import: turn without threadId' }, 400)
      }
    }
    opened.transaction(() => {
      for (const record of threads) opened.upsert.threads.run(record.id, JSON.stringify(record))
      for (const record of turns) {
        opened.upsert.turns.run(`${record.threadId}_${record.id}`, JSON.stringify(record))
      }
      opened.setMeta({
        rev: 1,
        importedAt: Date.now(),
        importedCounts: { threads: threads.length, turns: turns.length },
        settings: body.global?.settings ?? null,
        ui: body.global?.ui ?? null,
      })
    })
    return json({
      ok: true,
      api: API_VERSION,
      rev: 1,
      counts: { threads: threads.length, turns: turns.length },
    })
  })

  // ── 养蛊 / arena ────────────────────────────────────────────────────────
  // A game is a deterministic rules state plus an event log. The Host owns
  // the loop; the panel only reads snapshots and sends explicit controls.
  // The LLM is called directly (ctx.llm) — never as a Session/Agent.
  const arena = () => {
    const opened = open()
    if (opened === null) return null
    if (arenaStore === undefined) {
      arenaStore = createArenaStore(opened, (message) => hostLog(ctx, `arena store: ${message}`))
    }
    return arenaStore
  }
  const arenaAvailable = () =>
    arenaRuntime !== null && typeof arenaRuntime.llm?.stream === 'function'

  const readArenaBody = async (request) => {
    let body
    try {
      body = await readJson(request)
    } catch {
      throw new ArenaRequestError('bad-json', 'request body must be valid JSON')
    }
    if (!isRecord(body)) throw new ArenaRequestError('bad-body', 'request body must be a JSON object')
    return body
  }

  const arenaReply = async (work) => {
    try {
      return json({ ok: true, api: API_VERSION, ...(await work()) })
    } catch (error) {
      if (error instanceof ArenaRequestError) {
        hostLog(ctx, `arena request rejected: ${error.code}: ${error.message}`)
        return json({ ok: false, error: error.code, detail: error.message, api: API_VERSION }, error.status)
      }
      throw error
    }
  }

  /** Validate every seat's provider/model against the live DSH catalog. */
  const verifyArenaModels = async (llm, seats) => {
    let providers
    try {
      providers = await llm.listProviders()
    } catch (error) {
      throw new ArenaRequestError('model-unavailable', `读取 DSH 模型目录失败：${error?.message ?? error}`, 503)
    }
    if (!Array.isArray(providers)) throw new ArenaRequestError('model-unavailable', 'DSH 模型目录不可用', 503)
    const providerIds = new Set(providers.map(provider => String(provider?.id ?? '')))
    const byProvider = new Map()
    const effortCache = new Map()
    const resolveModelInfo = typeof llm.resolveModelInfo === 'function' ? llm.resolveModelInfo.bind(llm) : null
    for (const seat of seats) {
      const label = typeof seat.label === 'string' && seat.label.length > 0 ? seat.label : `第 ${seat.seat} 席`
      const providerId = seat.model.provider
      if (!providerIds.has(providerId)) {
        throw new ArenaRequestError('model-unavailable', `${label}的 provider「${providerId}」不在 DSH 当前可用模型目录里`)
      }
      if (!byProvider.has(providerId)) {
        try {
          byProvider.set(providerId, await llm.listModels(providerId))
        } catch (error) {
          throw new ArenaRequestError('model-unavailable', `读取 provider「${providerId}」的模型列表失败：${error?.message ?? error}`)
        }
      }
      const models = byProvider.get(providerId)
      if (!Array.isArray(models) || !models.some(model => String(model?.id ?? '') === seat.model.model)) {
        throw new ArenaRequestError('model-unavailable', `${label}的模型「${providerId}/${seat.model.model}」不在 DSH 当前可用模型目录里`)
      }
      if (typeof seat.model.reasoningEffort === 'string' && seat.model.reasoningEffort.length > 0 && resolveModelInfo !== null) {
        const key = `${providerId}/${seat.model.model}`
        let info = effortCache.get(key)
        if (info === undefined) {
          try {
            info = await resolveModelInfo(providerId, seat.model.model)
          } catch {
            info = null
          }
          effortCache.set(key, info)
        }
        const efforts = Array.isArray(info?.reasoning?.efforts) ? info.reasoning.efforts : []
        if (!efforts.some(effort => String(effort?.id ?? '') === seat.model.reasoningEffort)) {
          throw new ArenaRequestError(
            'bad-reasoning',
            `${label}的推理等级「${seat.model.reasoningEffort}」不被模型 ${providerId}/${seat.model.model} 支持`,
          )
        }
      }
    }
  }

  const arenaSeatOf = (game, seat) =>
    Array.isArray(game?.state?.seats) ? game.state.seats.find(item => item.seat === seat) : undefined

  /** A model that rejects tools is remembered for the rest of this Host process. */
  const arenaNoToolModels = new Set()

  /**
   * One raw generation round: collect text, reasoning, tool calls and the
   * assistant content blocks needed to continue a native tool loop.
   */
  const arenaStreamRound = async (llm, model, prompt, messages, tools, signal) => {
    const options = {
      provider: model.provider,
      model: model.model,
      system: prompt.system,
      messages,
      signal,
    }
    if (Array.isArray(tools) && tools.length > 0) options.tools = tools
    if (typeof model.reasoningEffort === 'string' && model.reasoningEffort.length > 0) {
      options.reasoningEffort = model.reasoningEffort
    }
    const byIndex = new Map()
    let usage = null
    let finish = null
    let replayState
    for await (const chunk of llm.stream(options)) {
      if (chunk === null || chunk === undefined) continue
      if (chunk.type === 'block-start' && typeof chunk.index === 'number') {
        if (!byIndex.has(chunk.index)) {
          byIndex.set(chunk.index, chunk.blockType === 'tool-call'
            ? { type: 'tool-call', id: '', name: '', arguments: '' }
            : { type: chunk.blockType === 'reasoning' ? 'reasoning' : 'text', text: '' })
        }
      } else if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        const index = Number.isInteger(chunk.index) ? chunk.index : 0
        const block = byIndex.get(index) ?? { type: 'text', text: '' }
        if (block.type === 'text') block.text += chunk.text
        byIndex.set(index, block)
      } else if (chunk.type === 'reasoning-delta' && typeof chunk.text === 'string') {
        const index = Number.isInteger(chunk.index) ? chunk.index : 0
        const block = byIndex.get(index) ?? { type: 'reasoning', text: '' }
        if (block.type === 'reasoning') block.text += chunk.text
        byIndex.set(index, block)
      } else if (chunk.type === 'tool-call-delta' && typeof chunk.argumentsDelta === 'string') {
        const index = Number.isInteger(chunk.index) ? chunk.index : 0
        const block = byIndex.get(index) ?? { type: 'tool-call', id: '', name: '', arguments: '' }
        if (block.type === 'tool-call') {
          if (typeof chunk.id === 'string' && chunk.id.length > 0) block.id = chunk.id
          if (typeof chunk.name === 'string' && chunk.name.length > 0) block.name = chunk.name
          block.arguments += chunk.argumentsDelta
        }
        byIndex.set(index, block)
      } else if (chunk.type === 'block-end' && chunk.block !== null && typeof chunk.block === 'object') {
        const index = Number.isInteger(chunk.index) ? chunk.index : byIndex.size
        const source = chunk.block
        if (source.type === 'text' && typeof source.text === 'string') {
          byIndex.set(index, { type: 'text', text: source.text })
        } else if (source.type === 'reasoning' && typeof source.text === 'string') {
          byIndex.set(index, { type: 'reasoning', text: source.text })
        } else if (source.type === 'tool-call' && typeof source.name === 'string') {
          byIndex.set(index, {
            type: 'tool-call',
            id: typeof source.id === 'string' ? source.id : '',
            name: source.name,
            arguments: typeof source.arguments === 'string' ? source.arguments : JSON.stringify(source.arguments ?? {}),
          })
        }
      } else if (chunk.type === 'usage' && isRecord(chunk.usage)) {
        usage = chunk.usage
      } else if (chunk.type === 'finish') {
        finish = chunk.reason ?? null
        if (chunk.replayState !== undefined) replayState = chunk.replayState
      }
    }
    if (finish !== null && (finish.kind === 'error' || finish.kind === 'aborted')) {
      const failure = isRecord(finish.failure) ? finish.failure : {}
      const error = new Error(typeof failure.message === 'string' && failure.message.length > 0 ? failure.message : `模型调用${finish.kind}`)
      if (typeof failure.code === 'string') error.code = failure.code
      throw error
    }
    const blocks = [...byIndex.entries()].sort((left, right) => left[0] - right[0]).map(([, block]) => block)
    for (const block of blocks) {
      if (block.type === 'tool-call' && (typeof block.id !== 'string' || block.id.length === 0)) block.id = randomUUID()
    }
    const text = blocks.filter(block => block.type === 'text').map(block => block.text).join('')
    const reasoning = blocks.filter(block => block.type === 'reasoning').map(block => block.text).join('')
    const toolCalls = blocks
      .filter(block => block.type === 'tool-call' && block.name.length > 0)
      .map(block => ({ id: block.id, name: block.name, arguments: block.arguments || '{}' }))
    const inputTokens = typeof usage?.inputTokens === 'number' && Number.isFinite(usage.inputTokens) ? usage.inputTokens : 0
    const outputTokens = typeof usage?.outputTokens === 'number' && Number.isFinite(usage.outputTokens) ? usage.outputTokens : 0
    return { text, reasoning, blocks, toolCalls, finish, replayState, inputTokens, outputTokens }
  }

  /**
   * One player/God turn. Without tools this is the old one-shot stream. With
   * tools it runs a bounded native tool-call loop: execute the Host-side tool,
   * append the assistant tool-call message and tool result, and ask again.
   */
  const arenaStream = async (llm, seat, prompt, signal, onProgress, toolOptions = {}) => {
    const model = seat.model
    const modelKey = `${model.provider}/${model.model}`
    const messages = [{ role: 'user', content: [{ type: 'text', text: prompt.user }] }]
    const tools = Array.isArray(toolOptions.tools) ? toolOptions.tools : []
    const maxToolRounds = Number.isInteger(toolOptions.maxToolRounds) ? toolOptions.maxToolRounds : ARENA_MAX_TOOL_ROUNDS
    let toolRoundsLeft = tools.length > 0 && !arenaNoToolModels.has(modelKey) ? maxToolRounds : 0
    let accumulatedReasoning = ''
    let inputTokens = 0
    let outputTokens = 0
    let calls = 0
    try {
      for (;;) {
        const useTools = toolRoundsLeft > 0
        let result
        try {
          result = await arenaStreamRound(llm, model, prompt, messages, useTools ? tools : undefined, signal)
        } catch (error) {
          // Only a provider that rejected the tool declarations gets the
          // no-tools fallback. Ordinary failures must surface as errors
          // instead of silently calling the model twice.
          const message = `${error?.code ?? ''} ${error?.message ?? error}`
          const mentionsTool = /tool|function/i.test(message)
          const rejectsTool = /not\s+support|does\s+not\s+support|doesn't\s+support|unsupported|not\s+allowed|not\s+permitted|(?:tool|function)\s+(?:is\s+)?(?:unknown|invalid)|(?:unknown|invalid)\s+(?:tool|function)/i.test(message)
          if (useTools && calls === 0 && !signal?.aborted && mentionsTool && rejectsTool) {
            arenaNoToolModels.add(modelKey)
            toolRoundsLeft = 0
            continue
          }
          throw error
        }
        calls += 1
        inputTokens += result.inputTokens
        outputTokens += result.outputTokens
        accumulatedReasoning += result.reasoning
        onProgress?.({ text: result.text, reasoning: accumulatedReasoning, round: calls - 1 })
        if (useTools && result.toolCalls.length > 0) {
          // Keep the provider transcript faithful so the next round can replay signatures.
          const validReplay = result.replayState !== null && typeof result.replayState === 'object'
            && Array.isArray(result.replayState.blocks)
            && result.replayState.blocks.length === result.blocks.length
            ? result.replayState
            : undefined
          messages.push({
            id: randomUUID(),
            role: 'assistant',
            content: result.blocks.map(block => {
              if (block.type === 'reasoning') return { type: 'reasoning', text: block.text }
              if (block.type === 'tool-call') return { type: 'tool-call', id: block.id, name: block.name, arguments: block.arguments }
              return { type: 'text', text: block.text }
            }),
            source: { kind: 'model', provider: model.provider, model: model.model, ...(validReplay === undefined ? {} : { replayState: validReplay }) },
          })
          for (const toolCall of result.toolCalls) {
            let outcome
            try {
              outcome = await toolOptions.executeTool(toolCall.name, toolCall.arguments)
            } catch (error) {
              outcome = { text: `工具执行失败：${error?.message ?? error}`, isError: true }
            }
            messages.push({
              id: randomUUID(),
              role: 'tool',
              toolCallId: toolCall.id,
              isError: outcome.isError === true,
              content: [{ type: 'text', text: outcome.text }],
              source: { kind: 'tool', callId: toolCall.id },
            })
          }
          toolRoundsLeft -= 1
          continue
        }
        return { text: result.text, reasoning: accumulatedReasoning, inputTokens, outputTokens, calls }
      }
    } catch (error) {
      error.arenaUsage = { inputTokens, outputTokens, calls }
      throw error
    }
  }

  /** Record usage for one logical step; tool rounds and retries each add calls. */
  const addArenaUsageBatch = (gameId, usage) => {
    const store = arena()
    if (store === null) return undefined
    const game = store.getGame(gameId)
    if (game === undefined) return undefined
    const current = isRecord(game.usage) ? game.usage : {}
    game.usage = {
      calls: (Number(current.calls) || 0) + (Number(usage?.calls) || 0),
      inputTokens: (Number(current.inputTokens) || 0) + (Number(usage?.inputTokens) || 0),
      outputTokens: (Number(current.outputTokens) || 0) + (Number(usage?.outputTokens) || 0),
    }
    game.updatedAt = Date.now()
    store.saveGame(game)
    return game
  }

  /** Add one completed model call to a game's running usage (keeps status untouched). */
  const addArenaUsage = (gameId, inputTokens, outputTokens) => {
    return addArenaUsageBatch(gameId, { calls: 1, inputTokens, outputTokens })
  }

  /** Visibility-preserving list of a game's events for a prompt. */
  const arenaEventsFor = (game) => {
    const store = arena()
    return store === null ? [] : store.listEvents(game.id, 0)
  }

  /** Stop an in-flight model call from writing into the current game. */
  const abortArenaRunner = (gameId) => {
    const controller = arenaActive.get(gameId)
    if (controller !== undefined) {
      try { controller.abort() } catch { /* already aborted */ }
      arenaActive.delete(gameId)
    }
    const postgame = arenaPostgame.get(gameId)
    if (postgame !== undefined) {
      try { postgame.abort() } catch { /* already aborted */ }
      arenaPostgame.delete(gameId)
    }
    arenaLive.delete(gameId)
  }

  /**
   * Transition a running game to suspended. User pause, format exhaustion and
   * budget exhaustion all leave a clearly named reason on the snapshot.
   */
  const pauseArenaGame = (gameId, reason) => {
    const store = arena()
    if (store === null) return undefined
    const game = store.getGame(gameId)
    if (game === undefined || game.status !== 'running') return game
    game.status = 'paused'
    game.pauseReason = { ...reason, at: Date.now() }
    game.updatedAt = Date.now()
    store.saveGame(game)
    abortArenaRunner(gameId)
    return game
  }

  /**
   * Native tools offered to arena players on their own turns. They are
   * executed by this Host loop, not registered as DSH agent tools.
   */
  const ARENA_MEMORY_TOOLS = [
    {
      name: 'memory_read',
      description: '读取你本局专属的私有记忆本全文。只有你自己能读写它；每局开局为空。',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
    {
      name: 'memory_write',
      description: `覆盖写入你本局专属的私有记忆本，内容由你决定（任何想记下的信息、判断或计划）。上限 ${ARENA_MEMORY_MAX_CHARS} 字；写空字符串等于清空。`,
      parameters: {
        type: 'object',
        properties: { content: { type: 'string', description: `新的私有记忆全文，最多 ${ARENA_MEMORY_MAX_CHARS} 字` } },
        required: ['content'],
        additionalProperties: false,
      },
    },
    {
      name: 'experience_read',
      description: '只读查询已确认的公共经验库（往期玩家经上帝整理、用户确认后留下的经验）。局中不能写公共经验库。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '关键词；留空返回最新条目' },
          limit: { type: 'integer', minimum: 1, maximum: ARENA_LESSON_READ_MAX, description: `最多返回几条，默认 3，最多 ${ARENA_LESSON_READ_MAX}` },
        },
        additionalProperties: false,
      },
    },
  ]

  const executeArenaTool = async (gameId, seat, name, rawArguments) => {
    const store = arena()
    if (store === null) return { text: '存储暂不可用。', isError: true }
    let args = {}
    if (typeof rawArguments === 'string' && rawArguments.trim().length > 0) {
      try {
        const parsed = JSON.parse(rawArguments)
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('需要 JSON 对象')
        args = parsed
      } catch (error) {
        return { text: `工具参数不是合法 JSON 对象：${error?.message ?? error}`, isError: true }
      }
    }
    if (name === 'memory_read') {
      const memory = store.getMemory(gameId, seat)
      const header = memory.text.length === 0 ? '你的私有记忆本目前是空的。' : `你的私有记忆（${memory.text.length}/${ARENA_MEMORY_MAX_CHARS} 字）：`
      return { text: memory.text.length === 0 ? header : `${header}\n${memory.text}`, isError: false }
    }
    if (name === 'memory_write') {
      if (typeof args.content !== 'string') return { text: 'memory_write 需要 content 字符串参数。', isError: true }
      const content = args.content.trim()
      if (content.length > ARENA_MEMORY_MAX_CHARS) {
        return { text: `私有记忆最多 ${ARENA_MEMORY_MAX_CHARS} 字，本次写入 ${content.length} 字，没有保存；请精简后重写。`, isError: true }
      }
      store.setMemory(gameId, seat, content)
      return { text: content.length === 0 ? '私有记忆已清空。' : `已写入你的私有记忆（${content.length}/${ARENA_MEMORY_MAX_CHARS} 字）。`, isError: false }
    }
    if (name === 'experience_read') {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const rawLimit = args.limit
      const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= ARENA_LESSON_READ_MAX ? rawLimit : 3
      const lessons = store.listLessons()
      const matched = lessons.filter(lesson => query.length === 0 || String(lesson.text ?? '').toLowerCase().includes(query) || String(lesson.rationale ?? '').toLowerCase().includes(query))
      if (matched.length === 0) return { text: '公共经验库里没有匹配的已确认条目。', isError: false }
      const lines = matched.slice(0, limit).map((lesson, index) => `${index + 1}. ${String(lesson.text ?? '')}${typeof lesson.rationale === 'string' && lesson.rationale.length > 0 ? `（理由：${lesson.rationale}）` : ''}`)
      return { text: `公共经验库（往期经验，仅供参考，不是本局规则；${matched.length > limit ? `共 ${matched.length} 条匹配，显示前 ${limit} 条` : `${matched.length} 条`}）：\n${lines.join('\n')}`, isError: false }
    }
    return { text: `未知工具：${String(name)}`, isError: true }
  }

  const arenaPlayerToolOptions = (gameId, seat) => ({
    tools: ARENA_MEMORY_TOOLS,
    maxToolRounds: ARENA_MAX_TOOL_ROUNDS,
    executeTool: (name, args) => executeArenaTool(gameId, seat, name, args),
  })

  /** The runner: one serial loop per game, committing only after a full step. */
  const runArenaGame = async (gameId, controller) => {
    const runtime = arenaRuntime
    const opened = open()
    if (runtime === null || opened === null) return
    const store = arena()
    if (store === null) return
    try {
      for (;;) {
        if (controller.signal.aborted) return
        const game = store.getGame(gameId)
        if (game === undefined || game.status !== 'running') return
        const call = nextArenaCall(game.state)
        if (call === null) {
          // Defensive only: a consistent state sets `ended` only with a winner.
          if (game.state?.winner !== null && game.state?.phase === 'ended') {
            game.status = 'finished'
            game.endedAt = game.endedAt ?? Date.now()
            game.updatedAt = Date.now()
            store.saveGame(game)
            void runArenaPostgame(gameId)
          }
          return
        }
        const usageNow = isRecord(game.usage) ? game.usage : {}
        if (game.state.day > ARENA_MAX_DAYS) {
          pauseArenaGame(gameId, { kind: 'limit', message: `已超过本局 ${ARENA_MAX_DAYS} 天的上限` })
          return
        }
        if ((Number(usageNow.calls) || 0) >= ARENA_MAX_CALLS) {
          pauseArenaGame(gameId, { kind: 'limit', message: `已达到本局 ${ARENA_MAX_CALLS} 次模型调用的上限` })
          return
        }
        if ((Number(usageNow.inputTokens) || 0) >= ARENA_MAX_INPUT_TOKENS) {
          pauseArenaGame(gameId, { kind: 'limit', message: `已达到本局 ${ARENA_MAX_INPUT_TOKENS} input tokens 的上限` })
          return
        }
        const seat = arenaSeatOf(game, call.seat)
        if (seat === undefined) {
          pauseArenaGame(gameId, { kind: 'error', message: `第 ${call.seat} 席没有配置` })
          return
        }
        const events = arenaEventsFor(game)
        const prompt = buildArenaPrompt(game.state, events, call)
        const timeoutMs = arenaTimeoutMsOf(game)
        let parsed = null
        let lastError = ''
        let finalReasoning = ''
        for (let attempt = 0; attempt <= ARENA_RETRY_LIMIT; attempt += 1) {
          if (controller.signal.aborted) return
          const askPrompt = attempt === 0
            ? prompt
            : {
                system: prompt.system,
                user: `${prompt.user}\n\n【格式纠正】上一次回复不合法：${lastError}\n请只按上面要求的格式重新回答；不要解释。`,
              }
          const live = { seat: call.seat, kind: call.kind, text: '', reasoning: '', startedAt: Date.now() }
          arenaLive.set(gameId, live)
          const timeoutSignal = AbortSignal.timeout(timeoutMs)
          const askSignal = AbortSignal.any([controller.signal, timeoutSignal])
          let result
          try {
            result = await arenaStream(
              runtime.llm, seat, askPrompt, askSignal,
              (snapshot) => { live.text = snapshot.text; live.reasoning = snapshot.reasoning },
              arenaPlayerToolOptions(gameId, call.seat),
            )
          } catch (error) {
            if (error?.arenaUsage !== undefined) addArenaUsageBatch(gameId, error.arenaUsage)
            arenaLive.delete(gameId)
            if (controller.signal.aborted) return
            if (timeoutSignal.aborted) {
              pauseArenaGame(gameId, { kind: 'timeout', message: `第 ${call.seat} 号这一步超过 ${Math.round(timeoutMs / 1000)} 秒没有返回，已暂停` })
              return
            }
            pauseArenaGame(gameId, { kind: 'model-error', message: `第 ${call.seat} 号这一步的模型调用失败：${error?.message ?? error}` })
            return
          }
          arenaLive.delete(gameId)
          if (controller.signal.aborted) return
          addArenaUsageBatch(gameId, result)
          parsed = parseArenaReply(call, result.text)
          if (parsed.ok) {
            finalReasoning = typeof result.reasoning === 'string' ? result.reasoning.trim() : ''
            break
          }
          lastError = parsed.error
        }
        if (parsed === null || !parsed.ok) {
          if (controller.signal.aborted) return
          pauseArenaGame(gameId, { kind: 'invalid-output', message: `第 ${call.seat} 号这一步没有给出合法格式：${lastError}` })
          return
        }
        if (controller.signal.aborted) return
        const latest = store.getGame(gameId)
        if (latest === undefined || latest.status !== 'running') return
        let applied
        try {
          applied = applyArenaReply(latest.state, store.listEvents(gameId, 0), call, parsed.value)
        } catch (error) {
          pauseArenaGame(gameId, { kind: 'invalid-output', message: `第 ${call.seat} 号的行动不合法：${error?.message ?? error}` })
          return
        }
        const now = Date.now()
        latest.state = applied.state
        latest.updatedAt = now
        const finished = applied.state.phase === 'ended' && applied.state.winner !== null
        if (finished) {
          latest.status = 'finished'
          latest.endedAt = now
          latest.pauseReason = null
        }
        const drafts = []
        if (finalReasoning.length > 0) {
          drafts.push({
            day: call.day,
            kind: 'thought',
            visibility: 'god',
            actor: call.seat,
            text: finalReasoning.slice(0, 40_000),
            data: { call: call.kind },
          })
        }
        drafts.push(...applied.events)
        opened.transaction(() => {
          store.appendEvents(gameId, drafts)
          store.saveGame(latest)
        })
        if (finished) {
          void runArenaPostgame(gameId)
          return
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        try { pauseArenaGame(gameId, { kind: 'error', message: `AI狼人杀运行失败：${error?.message ?? error}` }) } catch { /* best effort */ }
      }
      hostLog(ctx, `arena run ${gameId} failed: ${error?.message ?? error}`)
    } finally {
      arenaLive.delete(gameId)
      if (arenaActive.get(gameId) === controller) arenaActive.delete(gameId)
    }
  }

  const startArenaRunner = (gameId) => {
    if (arenaActive.has(gameId)) return
    if (!arenaAvailable()) return
    const controller = new AbortController()
    arenaActive.set(gameId, controller)
    void runArenaGame(gameId, controller).catch((error) => {
      hostLog(ctx, `arena runner crashed: ${error?.message ?? error}`)
      if (arenaActive.get(gameId) === controller) arenaActive.delete(gameId)
    })
  }

  const arenaGodModelOf = (game) => {
    const raw = isRecord(game?.godModel) ? game.godModel : null
    if (raw !== null && typeof raw.provider === 'string' && raw.provider.length > 0 && typeof raw.model === 'string' && raw.model.length > 0) {
      return {
        provider: raw.provider,
        model: raw.model,
        ...(typeof raw.reasoningEffort === 'string' && raw.reasoningEffort.length > 0 ? { reasoningEffort: raw.reasoningEffort } : {}),
      }
    }
    const fallback = arenaSeatOf(game, 1)?.model
    if (fallback === undefined) return null
    return {
      provider: fallback.provider,
      model: fallback.model,
      ...(typeof fallback.reasoningEffort === 'string' && fallback.reasoningEffort.length > 0 ? { reasoningEffort: fallback.reasoningEffort } : {}),
    }
  }

  const advanceArenaReview = (review, quota) => {
    review.seatIndex += 1
    if (review.seatIndex >= ARENA_SEAT_COUNT) {
      if (review.round >= quota) {
        review.status = 'done'
        review.finishedAt = Date.now()
      } else {
        review.round += 1
        review.seatIndex = 0
      }
    }
  }

  /**
   * Post-game pipeline: all-seat review meeting (quota posts per seat, each
   * may submit lesson candidates), then the configured God AI judges with the
   * complete god log (inner OS included), scores every seat, picks one MVP,
   * reports rule loopholes and proposes lessons for user confirmation.
   */
  const runArenaPostgame = async (gameId) => {
    const runtime = arenaRuntime
    const opened = open()
    const store = arena()
    if (runtime === null || opened === null || store === null) return
    if (arenaPostgame.has(gameId)) return
    let probe = store.getGame(gameId)
    if (probe === undefined || probe.status !== 'finished') return
    if (isRecord(probe.god) && (probe.god.status === 'done' || probe.god.status === 'awaiting-confirm')) return
    const controller = new AbortController()
    arenaPostgame.set(gameId, controller)
    try {
      let game = store.getGame(gameId)
      if (game === undefined || game.status !== 'finished') return
      if (!isRecord(game.god)) {
        const quota = arenaReviewQuotaOf(game)
        const now = Date.now()
        game.god = {
          model: arenaGodModelOf(game),
          status: quota > 0 ? 'meeting' : 'judging',
          review: {
            status: quota > 0 ? 'running' : 'skipped',
            quota,
            round: 1,
            seatIndex: 0,
            totalPosts: 0,
            errors: [],
            startedAt: quota > 0 ? now : null,
            finishedAt: quota > 0 ? null : now,
          },
          judge: { status: 'pending' },
        }
        game.updatedAt = now
        store.saveGame(game)
      }
      if (game.god.judge?.status === 'done') return
      const quota = arenaReviewQuotaOf(game)
      if (quota === 0 && game.god.review?.status !== 'skipped' && game.god.review?.status !== 'done') {
        game.god.review = { status: 'skipped', quota: 0, round: 0, seatIndex: 0, totalPosts: 0, errors: [], startedAt: null, finishedAt: Date.now() }
        game.god.status = 'judging'
        game.updatedAt = Date.now()
        store.saveGame(game)
      }
      if (quota > 0 && game.god.review?.status !== 'done' && game.god.review?.status !== 'skipped') {
        game.god.review = {
          ...(isRecord(game.god.review) ? game.god.review : {}),
          status: 'running',
          quota,
          round: Math.max(1, Number(game.god.review?.round) || 1),
          seatIndex: Math.max(0, Math.min(ARENA_SEAT_COUNT - 1, Number(game.god.review?.seatIndex) || 0)),
          totalPosts: Number(game.god.review?.totalPosts) || 0,
          errors: Array.isArray(game.god.review?.errors) ? game.god.review.errors.slice(-40) : [],
        }
        game.god.status = 'meeting'
        game.updatedAt = Date.now()
        store.saveGame(game)
        for (;;) {
          if (controller.signal.aborted) return
          game = store.getGame(gameId)
          if (game === undefined || game.status !== 'finished') return
          const review = game.god?.review
          if (!isRecord(review) || review.status === 'done' || review.status === 'skipped') break
          if (review.round > quota) {
            review.status = 'done'
            review.finishedAt = Date.now()
            game.god.status = 'judging'
            game.updatedAt = Date.now()
            store.saveGame(game)
            break
          }
          if (review.seatIndex >= ARENA_SEAT_COUNT) {
            review.round += 1
            review.seatIndex = 0
            if (review.round > quota) {
              review.status = 'done'
              review.finishedAt = Date.now()
              game.god.status = 'judging'
            }
            game.updatedAt = Date.now()
            store.saveGame(game)
            continue
          }
          const seatNo = review.seatIndex + 1
          const seat = arenaSeatOf(game, seatNo)
          const eventList = store.listEvents(gameId, 0)
          let prompt
          try {
            prompt = buildArenaReviewPostPrompt(game.state, eventList, seatNo, review.round, quota)
          } catch (error) {
            review.errors = [...review.errors.slice(-40), { seat: seatNo, round: review.round, message: `复盘提示词构造失败：${error?.message ?? error}` }]
            advanceArenaReview(review, quota)
            if (review.status === 'done') game.god.status = 'judging'
            game.updatedAt = Date.now()
            store.saveGame(game)
            continue
          }
          if (seat === undefined) {
            review.errors = [...review.errors.slice(-40), { seat: seatNo, round: review.round, message: `第 ${seatNo} 席没有模型配置` }]
            advanceArenaReview(review, quota)
            if (review.status === 'done') game.god.status = 'judging'
            game.updatedAt = Date.now()
            store.saveGame(game)
            continue
          }
          const live = { seat: seatNo, kind: 'review_post', text: '', reasoning: '', startedAt: Date.now() }
          arenaLive.set(gameId, live)
          const timeoutSignal = AbortSignal.timeout(arenaTimeoutMsOf(game))
          const askSignal = AbortSignal.any([controller.signal, timeoutSignal])
          let result = null
          let callError = null
          try {
            result = await arenaStream(
              runtime.llm, seat, prompt, askSignal,
              (snapshot) => { live.text = snapshot.text; live.reasoning = snapshot.reasoning },
              arenaPlayerToolOptions(gameId, seatNo),
            )
          } catch (error) {
            callError = error
            if (error?.arenaUsage !== undefined) addArenaUsageBatch(gameId, error.arenaUsage)
          }
          arenaLive.delete(gameId)
          if (controller.signal.aborted) return
          game = store.getGame(gameId)
          if (game === undefined || game.status !== 'finished') return
          const current = game.god.review
          if (callError !== null) {
            current.errors = [...current.errors.slice(-40), { seat: seatNo, round: current.round, message: String(callError?.message ?? callError) }]
            advanceArenaReview(current, quota)
            if (current.status === 'done') game.god.status = 'judging'
            game.updatedAt = Date.now()
            store.saveGame(game)
            continue
          }
          addArenaUsageBatch(gameId, result)
          game = store.getGame(gameId)
          if (game === undefined || game.status !== 'finished') return
          const reviewState = game.god.review
          const parsedPost = parseArenaReviewPost(typeof result.text === 'string' ? result.text : '')
          const drafts = []
          if (typeof result.reasoning === 'string' && result.reasoning.trim().length > 0) {
            drafts.push({
              day: game.state.day,
              kind: 'thought',
              visibility: 'god',
              actor: seatNo,
              text: result.reasoning.trim().slice(0, 40_000),
              data: { call: 'review_post', round: reviewState.round },
            })
          }
          if (parsedPost.ok) {
            drafts.push({
              day: game.state.day,
              kind: 'review_post',
              visibility: 'public',
              actor: seatNo,
              text: parsedPost.value.text,
              data: { round: reviewState.round, memories: parsedPost.value.memories },
            })
            reviewState.totalPosts = (Number(reviewState.totalPosts) || 0) + 1
          } else {
            reviewState.errors = [...reviewState.errors.slice(-40), { seat: seatNo, round: reviewState.round, message: parsedPost.error }]
          }
          advanceArenaReview(reviewState, quota)
          if (reviewState.status === 'done') game.god.status = 'judging'
          game.updatedAt = Date.now()
          opened.transaction(() => {
            if (drafts.length > 0) store.appendEvents(gameId, drafts)
            store.saveGame(game)
          })
        }
      }

      // ── God judgment ─────────────────────────────────────────────────────
      game = store.getGame(gameId)
      if (game === undefined || game.status !== 'finished' || controller.signal.aborted) return
      if (game.god.judge?.status === 'done') return
      const godModel = arenaGodModelOf(game)
      if (godModel === null) {
        game.god.judge = { status: 'error', model: null, rubricVersion: ARENA_RUBRIC_VERSION, error: '没有可用的上帝模型', failedAt: Date.now() }
        game.god.status = 'error'
        game.updatedAt = Date.now()
        store.saveGame(game)
        return
      }
      game.god.judge = { status: 'running', model: godModel, rubricVersion: ARENA_RUBRIC_VERSION, startedAt: Date.now() }
      game.god.status = 'judging'
      game.updatedAt = Date.now()
      store.saveGame(game)
      const prompt = buildArenaGodPrompt(game.state, store.listEvents(gameId, 0), {
        memories: store.listMemories(gameId).filter(item => item.text.trim().length > 0),
        lessons: store.listLessons(),
      })
      const judgeSeat = { seat: 0, name: '上帝', model: godModel }
      const live = { seat: null, kind: 'god_judge', text: '', reasoning: '', startedAt: Date.now() }
      arenaLive.set(gameId, live)
      const timeoutSignal = AbortSignal.timeout(arenaTimeoutMsOf(game))
      const askSignal = AbortSignal.any([controller.signal, timeoutSignal])
      let result = null
      let judgeError = null
      try {
        result = await arenaStream(
          runtime.llm, judgeSeat, prompt, askSignal,
          (snapshot) => { live.text = snapshot.text; live.reasoning = snapshot.reasoning },
          {},
        )
      } catch (error) {
        judgeError = error
        if (error?.arenaUsage !== undefined) addArenaUsageBatch(gameId, error.arenaUsage)
      }
      arenaLive.delete(gameId)
      if (controller.signal.aborted) return
      const afterJudge = store.getGame(gameId)
      if (afterJudge === undefined || afterJudge.status !== 'finished') return
      if (judgeError !== null) {
        afterJudge.god.judge = { status: 'error', model: godModel, rubricVersion: ARENA_RUBRIC_VERSION, error: String(judgeError?.message ?? judgeError), failedAt: Date.now() }
        afterJudge.god.status = 'error'
        afterJudge.updatedAt = Date.now()
        store.saveGame(afterJudge)
        return
      }
      addArenaUsageBatch(gameId, result)
      const latest = store.getGame(gameId)
      if (latest === undefined || latest.status !== 'finished') return
      const parsedGod = parseArenaGodReply(typeof result.text === 'string' ? result.text : '', latest.state)
      if (!parsedGod.ok) {
        latest.god.judge = { status: 'error', model: godModel, rubricVersion: ARENA_RUBRIC_VERSION, error: parsedGod.error, failedAt: Date.now() }
        latest.god.status = 'error'
        latest.updatedAt = Date.now()
        store.saveGame(latest)
        return
      }
      const now = Date.now()
      const pendingLessons = parsedGod.value.lessons.map(item => ({
        id: `lesson-${randomUUID()}`,
        text: item.text,
        rationale: item.rationale,
        sourceSeats: item.sourceSeats,
        sourceGameId: gameId,
        createdAt: now,
      }))
      latest.god.judge = {
        status: 'done',
        model: godModel,
        rubricVersion: ARENA_RUBRIC_VERSION,
        summary: parsedGod.value.summary,
        scores: parsedGod.value.scores,
        mvp: parsedGod.value.mvp,
        svp: parsedGod.value.svp,
        titles: parsedGod.value.titles,
        loopholes: parsedGod.value.loopholes,
        pendingLessons,
        createdAt: now,
        finishedAt: now,
      }
      refreshArenaGodStatus(latest)
      latest.updatedAt = now
      const ratings = parsedGod.value.scores.map(score => {
        const player = latest.state.players.find(item => item.seat === score.seat)
        const config = arenaSeatOf(latest, score.seat)
        const side = player?.role === 'wolf' ? 'wolves' : 'good'
        return {
          gameId,
          seat: score.seat,
          role: player?.role ?? null,
          side,
          won: latest.state.winner === side,
          provider: config?.model?.provider ?? '',
          model: config?.model?.model ?? '',
          ...(typeof config?.model?.reasoningEffort === 'string' && config.model.reasoningEffort.length > 0 ? { reasoningEffort: config.model.reasoningEffort } : {}),
          score: score.score,
          comment: score.comment,
          isMvp: score.seat === parsedGod.value.mvp,
          isSvp: score.seat === parsedGod.value.svp,
          titles: parsedGod.value.titles.filter(item => item.seat === score.seat).map(item => item.title),
          judgeProvider: godModel.provider,
          judgeModel: godModel.model,
          ...(typeof godModel.reasoningEffort === 'string' && godModel.reasoningEffort.length > 0 ? { judgeReasoningEffort: godModel.reasoningEffort } : {}),
          rubricVersion: ARENA_RUBRIC_VERSION,
          rulesetVersion: latest.state.ruleset,
          rulesVersion: arenaRulesVersionOf(latest.state),
          createdAt: now,
        }
      })
      opened.transaction(() => {
        store.saveGame(latest)
        store.saveRatings(gameId, ratings)
      })
    } catch (error) {
      if (!controller.signal.aborted) {
        try {
          const fresh = store.getGame(gameId)
          if (fresh !== undefined) {
            if (!isRecord(fresh.god)) {
              fresh.god = {
                model: arenaGodModelOf(fresh),
                status: 'error',
                review: { status: 'skipped', quota: 0, round: 0, seatIndex: 0, totalPosts: 0, errors: [], startedAt: null, finishedAt: Date.now() },
                judge: { status: 'error', error: String(error?.message ?? error), model: arenaGodModelOf(fresh), rubricVersion: ARENA_RUBRIC_VERSION, failedAt: Date.now() },
              }
            } else {
              fresh.god.status = 'error'
              if (isRecord(fresh.god.review) && fresh.god.review.status === 'running') fresh.god.review.status = 'error'
              if (isRecord(fresh.god.judge) && fresh.god.judge.status === 'running') fresh.god.judge = { ...fresh.god.judge, status: 'error', error: String(error?.message ?? error) }
              if (!isRecord(fresh.god.judge)) fresh.god.judge = { status: 'error', error: String(error?.message ?? error), model: arenaGodModelOf(fresh), rubricVersion: ARENA_RUBRIC_VERSION, failedAt: Date.now() }
            }
            fresh.updatedAt = Date.now()
            store.saveGame(fresh)
          }
        } catch { /* best effort */ }
        hostLog(ctx, `arena postgame ${gameId} failed: ${error?.message ?? error}`)
      }
    } finally {
      arenaLive.delete(gameId)
      if (arenaPostgame.get(gameId) === controller) arenaPostgame.delete(gameId)
    }
  }

  route('/arena', ['GET', 'POST'], async (request, opened) => arenaReply(async () => {
    const store = arena()
    if (store === null) throw new ArenaRequestError('storage-unavailable', 'ledger is unavailable', 503)
    sweepArenaInterrupted()
    if (request.method === 'GET') {
      const url = new URL(request.url)
      const gameId = url.searchParams.get('gameId') ?? ''
      const afterRaw = Number(url.searchParams.get('after') ?? '0')
      const after = Number.isFinite(afterRaw) && afterRaw > 0 ? Math.floor(afterRaw) : 0
      const all = store.listGames()
      const activeGameId = activeArenaGameId(all)
      let detail
      if (gameId.length > 0) {
        const game = store.getGame(gameId)
        if (game === undefined) throw new ArenaRequestError('not-found', '对局不存在', 404)
        detail = { game, events: store.listEvents(gameId, after), memories: store.listMemories(gameId) }
      }
      const live = gameId.length > 0 ? arenaLive.get(gameId) : null
      return {
        available: arenaAvailable(),
        games: all.map(summarizeArenaGame),
        activeGameId,
        lessons: store.listLessons(),
        ruleVersions: store.listRuleVersions(),
        statistics: store.arenaStatistics(),
        ...(detail ?? {}),
        ...(live === undefined || live === null ? {} : { live }),
      }
    }

    const body = await readArenaBody(request)
    const op = body.op
    if (op === 'delete-lesson') {
      if (typeof body.lessonId !== 'string' || body.lessonId.length === 0) {
        throw new ArenaRequestError('bad-lesson-id', '缺少要删除的公共经验 id')
      }
      const lessons = store.deleteLesson(body.lessonId)
      return { lessons, games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'new') {
      if (!arenaAvailable()) {
        throw new ArenaRequestError('model-unavailable', '当前部署没有可用的模型服务，AI狼人杀开不了局', 503)
      }
      const blocking = store.listGames().find(game =>
        game.status === 'running' || game.status === 'paused' || game.status === 'interrupted')
      if (blocking !== undefined) {
        throw new ArenaRequestError('arena-active', '还有一局没有结束，先继续或中止它再开新局', 409)
      }
      const seats = normalizeArenaSeatsInput(body.seats)
      const settings = normalizeArenaSettingsInput(body.settings, { forNew: true })
      const godModel = body.god === undefined || body.god === null
        ? { ...seats[0].model }
        : normalizeArenaModelRef(body.god, '上帝 AI ')
      await verifyArenaModels(arenaRuntime.llm, [...seats, { seat: 0, label: '上帝 AI ', model: godModel }])
      const now = Date.now()
      const rule = store.latestRuleVersion()
      const { state, events } = createArena({
        seed: randomUUID(), seats,
        rule: { version: rule.version, text: rule.text },
      })
      const game = {
        v: 1,
        id: `arena-${randomUUID()}`,
        createdAt: now,
        updatedAt: now,
        startedAt: now,
        endedAt: null,
        status: 'running',
        state,
        usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
        settings,
        godModel,
        pauseReason: null,
        review: null,
      }
      opened.transaction(() => {
        store.saveGame(game)
        store.appendEvents(game.id, events)
      })
      const initial = store.listEvents(game.id, 0)
      startArenaRunner(game.id)
      return { game: store.getGame(game.id) ?? game, events: initial }
    }

    if (typeof body.id !== 'string' || body.id.length === 0) {
      throw new ArenaRequestError('bad-id', '缺少对局 id')
    }
    const game = store.getGame(body.id)
    if (game === undefined) throw new ArenaRequestError('not-found', '对局不存在', 404)

    if (op === 'pause') {
      if (game.status !== 'running') throw new ArenaRequestError('not-running', '只有进行中的局可以暂停')
      pauseArenaGame(game.id, { kind: 'user', message: '已暂停，点继续接着跑这一局' })
      return { game: store.getGame(game.id), games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'resume' || op === 'retry') {
      if (game.status !== 'paused' && game.status !== 'interrupted') {
        throw new ArenaRequestError('not-paused', '只有暂停或中断的局可以继续')
      }
      if (!arenaAvailable()) throw new ArenaRequestError('model-unavailable', '当前部署没有可用的模型服务，AI狼人杀开不了局', 503)
      const other = store.listGames().find(item => item.id !== game.id
        && (item.status === 'running' || item.status === 'paused' || item.status === 'interrupted'))
      if (other !== undefined) throw new ArenaRequestError('arena-active', '还有另一局没有结束', 409)
      game.status = 'running'
      game.pauseReason = null
      game.updatedAt = Date.now()
      store.saveGame(game)
      startArenaRunner(game.id)
      return { game: store.getGame(game.id), games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'settings') {
      if (game.status === 'finished' || game.status === 'aborted') {
        throw new ArenaRequestError('not-configurable', '这局已经结束了，不能再改阈值')
      }
      const settings = normalizeArenaSettingsInput(body.settings)
      game.settings = { ...(isRecord(game.settings) ? game.settings : {}), ...settings }
      game.updatedAt = Date.now()
      store.saveGame(game)
      return { game: store.getGame(game.id), games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'abort') {
      if (game.status !== 'running' && game.status !== 'paused' && game.status !== 'interrupted') {
        throw new ArenaRequestError('not-active', '这局已经结束了')
      }
      game.status = 'aborted'
      game.endedAt = Date.now()
      game.updatedAt = Date.now()
      game.pauseReason = null
      store.saveGame(game)
      abortArenaRunner(game.id)
      return { game: store.getGame(game.id), games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'review') {
      if (game.status !== 'finished') throw new ArenaRequestError('not-finished', '只有已结束的局可以开始上帝评判')
      if (arenaPostgame.has(game.id)) throw new ArenaRequestError('review-exists', '上帝评判正在生成')
      if (isRecord(game.god) && (game.god.status === 'awaiting-confirm' || game.god.judge?.status === 'done')) {
        throw new ArenaRequestError('review-exists', '这局的上帝评判已经完成')
      }
      if (isRecord(game.god)) {
        if (isRecord(game.god.review) && game.god.review.status === 'running') game.god.review.status = 'paused'
        if (isRecord(game.god.judge) && game.god.judge.status === 'running') {
          game.god.judge = { ...game.god.judge, status: 'error', error: '上一次上帝评判没有正常结束，重新生成' }
        }
      }
      game.updatedAt = Date.now()
      store.saveGame(game)
      void runArenaPostgame(game.id)
      return { game: store.getGame(game.id), games: store.listGames().map(summarizeArenaGame) }
    }
    if (op === 'resolve-lessons') {
      const judge = game.god?.judge
      if (!isRecord(judge) || judge.status !== 'done' || !Array.isArray(judge.pendingLessons) || judge.pendingLessons.length === 0) {
        throw new ArenaRequestError('no-pending', '这局目前没有待确认的经验条目')
      }
      const approveIds = Array.isArray(body.approve) ? body.approve.filter(id => typeof id === 'string' && id.length > 0) : []
      const rejectIds = Array.isArray(body.reject) ? body.reject.filter(id => typeof id === 'string' && id.length > 0) : []
      if (approveIds.length === 0 && rejectIds.length === 0) {
        throw new ArenaRequestError('bad-lessons', '请选择要确认入库或忽略的条目')
      }
      if (approveIds.some(id => rejectIds.includes(id))) {
        throw new ArenaRequestError('bad-lessons', '同一条经验不能同时批准和拒绝')
      }
      const pending = judge.pendingLessons
      const pendingIds = new Set(pending.map(item => item.id))
      const unknown = [...approveIds, ...rejectIds].filter(id => !pendingIds.has(id))
      if (unknown.length > 0) throw new ArenaRequestError('bad-lessons', '有待确认列表里不存在的条目')
      const now = Date.now()
      const approvedLessons = pending
        .filter(item => approveIds.includes(item.id))
        .map(item => ({
          id: item.id,
          text: item.text,
          rationale: typeof item.rationale === 'string' ? item.rationale : '',
          sourceSeats: Array.isArray(item.sourceSeats) ? item.sourceSeats : [],
          sourceGameId: game.id,
          createdAt: item.createdAt ?? now,
          approvedAt: now,
          judgeProvider: judge.model?.provider ?? '',
          judgeModel: judge.model?.model ?? '',
          rubricVersion: judge.rubricVersion ?? ARENA_RUBRIC_VERSION,
        }))
      const removeIds = new Set([...approveIds, ...rejectIds])
      judge.pendingLessons = pending.filter(item => !removeIds.has(item.id))
      game.god.lessonDecision = { approved: approveIds, rejected: rejectIds, decidedAt: now }
      refreshArenaGodStatus(game)
      game.updatedAt = now
      opened.transaction(() => {
        for (const lesson of approvedLessons) store.addLesson(lesson)
        store.saveGame(game)
      })
      return {
        game: store.getGame(game.id),
        lessons: store.listLessons(),
        ruleVersions: store.listRuleVersions(),
        statistics: store.arenaStatistics(),
        games: store.listGames().map(summarizeArenaGame),
      }
    }
    if (op === 'resolve-loopholes') {
      const judge = game.god?.judge
      if (!isRecord(judge) || judge.status !== 'done' || !Array.isArray(judge.loopholes) || judge.loopholes.length === 0) {
        throw new ArenaRequestError('no-pending-rules', '这局目前没有待确认的规则漏洞提案')
      }
      const index = body.index
      if (!Number.isInteger(index) || index < 0 || index >= judge.loopholes.length) {
        throw new ArenaRequestError('bad-loophole', '规则漏洞提案的 index 无效')
      }
      const decision = body.decision
      if (decision !== 'accept' && decision !== 'reject') {
        throw new ArenaRequestError('bad-rule-decision', 'decision 只能是 accept 或 reject')
      }
      const pendingIndexes = arenaPendingLoopholeIndexes(game)
      if (!pendingIndexes.includes(index)) {
        throw new ArenaRequestError('rule-already-decided', '这条规则漏洞提案已经处理过了')
      }
      const loophole = judge.loopholes[index]
      const now = Date.now()
      const previous = isRecord(game.god.ruleDecision) ? game.god.ruleDecision : {}
      const accepted = Array.isArray(previous.accepted) ? previous.accepted.slice() : []
      const rejected = Array.isArray(previous.rejected) ? previous.rejected.slice() : []
      let newVersion = null
      if (decision === 'accept') {
        const latest = store.latestRuleVersion()
        const versionNumber = latest.version + 1
        newVersion = {
          version: versionNumber,
          title: '上帝规则补丁',
          source: 'god-loophole',
          change: loophole.summary,
          text: `${latest.text}\n\n【v${versionNumber} 补充规则】\n${loophole.proposedRule}`,
          createdAt: now,
          acceptedAt: now,
          sourceGameId: game.id,
          sourceLoopholeIndex: index,
          evidenceSeqs: Array.isArray(loophole.evidenceSeqs) ? loophole.evidenceSeqs : [],
          proposedRule: loophole.proposedRule,
          baseVersion: latest.version,
        }
        accepted.push({ index, version: versionNumber, decidedAt: now })
      } else {
        rejected.push({ index, decidedAt: now })
      }
      game.god.ruleDecision = { accepted, rejected, decidedAt: now }
      refreshArenaGodStatus(game)
      game.updatedAt = now
      opened.transaction(() => {
        if (newVersion !== null) store.addRuleVersion(newVersion)
        store.saveGame(game)
      })
      return {
        game: store.getGame(game.id),
        ruleVersions: store.listRuleVersions(),
        statistics: store.arenaStatistics(),
        games: store.listGames().map(summarizeArenaGame),
      }
    }
    if (op === 'delete') {
      abortArenaRunner(game.id)
      store.deleteGame(game.id)
      const games = store.listGames()
      return {
        deleted: game.id,
        games: games.map(summarizeArenaGame),
        activeGameId: activeArenaGameId(games),
        ruleVersions: store.listRuleVersions(),
        statistics: store.arenaStatistics(),
      }
    }
    throw new ArenaRequestError('bad-op', 'op must be new, pause, resume, retry, settings, abort, review, resolve-lessons, resolve-loopholes, delete-lesson, or delete')
  }))

  // Swept lazily on the first arena request: applying the plugin itself must
  // stay lazy (tests and old ledgers may create their tables after apply).
  // A fresh apply has no live runner, so any row still saying `running` was
  // interrupted with the previous process — sweep even without an llm service.
  let arenaSwept = false
  const sweepArenaInterrupted = () => {
    if (arenaSwept) return
    arenaSwept = true
    try {
      const store = arena()
      if (store === null) return
      for (const game of store.listGames()) {
        if (game.status === 'running') {
          game.status = 'interrupted'
          game.pauseReason = { kind: 'interrupted', message: 'DSH 在这局进行中退出；点继续可以接着跑', at: Date.now() }
          game.updatedAt = Date.now()
          store.saveGame(game)
        } else if (game.status === 'finished' && isRecord(game.god)) {
          let changed = false
          if (isRecord(game.god.review) && game.god.review.status === 'running') {
            game.god.review.status = 'paused'
            changed = true
          }
          if (isRecord(game.god.judge) && game.god.judge.status === 'running') {
            game.god.judge = { ...game.god.judge, status: 'error', error: 'DSH 在上帝评判中退出；点重试上帝评判', failedAt: Date.now() }
            changed = true
          } else if (isRecord(game.god.judge) && game.god.judge.status === 'done') {
            // Older ledgers only tracked pending lessons; a rule proposal may
            // still be waiting even though god.status says done.
            const before = game.god.status
            refreshArenaGodStatus(game)
            if (game.god.status !== before) changed = true
          }
          if (changed) {
            if (game.god.status === 'judging' || game.god.status === 'meeting') game.god.status = 'error'
            game.updatedAt = Date.now()
            store.saveGame(game)
          }
        }
      }
    } catch (error) {
      hostLog(ctx, `arena interrupted scan failed: ${error?.message ?? error}`)
    }
  }

  // The arena runner needs the DSH llm service but is optional: without it
  // the page can still replay old games and says why a new one cannot start.
  ctx.inject(['llm'], (scope) => {
    if (arenaRuntime !== null) return
    const llm = scope.llm ?? scope.get?.('llm')
    if (llm === undefined || llm === null) return
    arenaRuntime = { llm }
    scope.effect(() => () => {
      try {
        for (const controller of arenaActive.values()) controller.abort()
        for (const controller of arenaPostgame.values()) controller.abort()
      } catch { /* already gone */ }
      arenaActive.clear()
      arenaPostgame.clear()
      arenaLive.clear()
      arenaRuntime = null
    }, 'dispatch-board: arena runtime')
  })

  hostLog(ctx, `routes registered: ${[...claimed].join(' ')}`)

  // Automated todo execution is optional: it exists only when the Host
  // composes the Session controller and the policy surfaces. Otherwise the
  // panel still works and simply reports that automatic implementation is
  // unavailable.
  ctx.inject(['sessionController', 'agents', 'permissionPresets', 'approval', 'tools', 'workspaceRegistry'], (scope) => {
    if (autoRunner !== null) return
    const runner = createTodoAutoRunner({ scope, ledger: open, getStore: store, log: (message) => hostLog(ctx, message) })
    autoRunner = runner
    scope.effect(() => () => {
      runner.stop()
      if (autoRunner === runner) autoRunner = null
    }, 'dispatch-board: todo automation')
    runner.start()
    hostLog(ctx, `todo automation: started (tick ${TODO_AUTO_TICK_MS}ms)`)
  })

  // Optional agent surfaces: tools and skills are not hard dependencies of
  // this plugin. A deployment that composes neither keeps the ledger routes
  // and the panel; each registration is scoped through its own injection.
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools
    if (tools === undefined || tools === null || typeof tools.register !== 'function') return
    scope.effect(() => tools.register(createTodoTool(store, ctx)), 'dispatch-board: dispatch_todo tool')
    hostLog(ctx, 'tools: dispatch_todo registered')
  })
  ctx.inject(['skills'], (scope) => {
    const skills = scope.skills
    if (skills === undefined || skills === null || typeof skills.register !== 'function') return
    scope.effect(() => skills.register({
      name: TODO_SKILL_NAME,
      description: TODO_SKILL_DESCRIPTION,
      content: TODO_SKILL_CONTENT,
      invocation: { userInvocable: true, modelInvocable: true },
    }), 'dispatch-board: dispatch-todo skill')
    hostLog(ctx, 'skills: dispatch-todo registered')
  })

  // Manual backup: the panel saves the response as a JSON file.
  route('/export', ['GET'], async (_request, opened) => json({
    ok: true,
    api: API_VERSION,
    exportedAt: new Date().toISOString(),
    global: opened.global(),
    threads: opened.readRows('threads'),
    turns: opened.readRows('turns'),
  }))
}
