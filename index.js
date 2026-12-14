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
  return { db, upsert, remove, readRows: rows, meta, global, setMeta, count, transaction, allRoots, rootsOf, setRoots }
}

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
  }, 'dispatch-board: close ledger')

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
