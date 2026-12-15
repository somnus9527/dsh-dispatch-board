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
  return out
}

/**
 * Apply a validated policy patch to a stored policy.
 * Only the phase-one fields are writable; unknown stored fields survive.
 */
function applyTodoPolicyPatch(current, patch) {
  if (!isRecord(patch)) throw new TodoRequestError('bad-field', 'policy must be an object')
  rejectUnknownFields(patch, new Set(['model', 'effort', 'permission', 'agentPreset', 'report']), 'policy')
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
  out.trigger = typeof raw.trigger === 'string' && raw.trigger.length > 0 ? raw.trigger : 'manual'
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
  for (const field of ['startedAt', 'endedAt']) {
    if (Number.isFinite(raw[field])) out[field] = raw[field]
    else delete out[field]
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
    rejectUnknownFields(source, new Set(['model', 'effort', 'permission', 'agentPreset', 'report']), 'policy')
    const policy = {
      model: typeof source.model === 'string' ? source.model : todoPolicy.model,
      effort: typeof source.effort === 'string' ? source.effort : todoPolicy.effort,
      permission: typeof source.permission === 'string' ? source.permission : todoPolicy.permission,
      agentPreset: typeof source.agentPreset === 'string' ? source.agentPreset : todoPolicy.agentPreset,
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
    const next = { ...current, stage, updatedAt: Date.now() }
    stmt.writeTodo.run(next.id, JSON.stringify(next))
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
    return run
  }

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
    for (const field of ['startedAt', 'endedAt']) {
      if (!Object.hasOwn(patch, field)) continue
      if (patch[field] === null) delete next[field]
      else if (typeof patch[field] !== 'number' || !Number.isFinite(patch[field])) {
        throw new TodoRequestError('bad-field', `${field} must be a finite timestamp or null`)
      } else next[field] = patch[field]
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
    snapshot: () => ({ todos: listTodos(), runs: listRuns() }),
    listTodos,
    listRuns,
    getTodo,
    getRun,
    addTodo,
    updateTodo,
    stageTodo,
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

export function apply(ctx) {
  hostLog(ctx, `apply: connection=${typeof ctx.connection?.fetch?.register}`)
  let ledger
  let todoStore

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
    if (request.method === 'GET') return current.snapshot()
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
    throw new TodoRequestError('bad-op', 'op must be add, update, or stage')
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

  hostLog(ctx, `routes registered: ${[...claimed].join(' ')}`)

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
