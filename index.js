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
import { chmodSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'

export const name = 'dsh-dispatch-board'
export const inject = ['connection']

/** Route prefix below `/api`; must match the client's request URLs. */
const API = '/api/dispatch-board'
/** Bumped when the wire payload changes shape. */
const API_VERSION = 1
/** Per-request operation cap; the panel splits larger batches. */
const MAX_OPS = 400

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
  return { db, upsert, remove, readRows: rows, meta, global, setMeta, count, transaction }
}

export function apply(ctx) {
  let ledger

  /** Open once per process; a failure leaves the routes answering 503. */
  const open = () => {
    if (ledger !== undefined) return ledger
    try {
      ledger = openLedger(ledgerPath(ctx))
      return ledger
    } catch (error) {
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

  const route = (path, methods, handler) => ctx.effect(() => ctx.connection.fetch.register({
    path: `${API}${path}`,
    methods,
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const opened = open()
        if (opened === null) return json({ ok: false, error: 'storage-unavailable', api: API_VERSION }, 503)
        return await handler(request, opened)
      } catch (error) {
        return json({ ok: false, error: String(error?.message ?? error), api: API_VERSION }, 500)
      }
    },
  }), `dispatch-board: route ${path}`)

  route('/health', ['GET'], async () => json({ ok: true, api: API_VERSION }))

  // Whole ledger snapshot. `rev` lets the panel detect a competing writer.
  route('/state', ['GET'], async (_request, opened) => json({
    ok: true,
    api: API_VERSION,
    global: opened.global(),
    threads: opened.readRows('threads'),
    turns: opened.readRows('turns'),
  }))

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
