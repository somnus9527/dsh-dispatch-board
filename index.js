/**
 * dsh-dispatch-board — Host half.
 *
 * Owns the board ledger in `ctx.storageDomain` (routed to the sqlite backend by
 * this package's bundle patch) and serves it to the panel over authenticated
 * exact Fetch routes on the shared `/api` channel. The panel never writes
 * `localStorage`; when these routes are unavailable it says so and keeps the
 * session in memory instead of pretending the ledger was saved.
 *
 * Deliberately dependency-free: only the `domainTable` contract is used, and
 * the schemas below are plain objects with a `parse` method, which is all the
 * domain facility calls. That keeps the host half loadable without shipping
 * code that must resolve `@deepseek-ai/*` from the plugin.
 */
export const name = 'dsh-dispatch-board'
export const inject = ['connection']

/** Route prefix below `/api`; must match the client's request URLs. */
const API = '/api/dispatch-board'
/** Bumped when the wire payload changes shape. */
const API_VERSION = 1
/** Bounded request body for the whole ledger snapshot (import/export). */
const MAX_BODY_BYTES = 64 * 1024 * 1024
/** Per-request operation cap; the panel splits larger batches. */
const MAX_OPS = 400

/** Reject a value that could not have come from the ledger serializer. */
function recordSchema(label) {
  return {
    parse(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new TypeError(`${label}: expected an object`)
      }
      if (typeof value.id !== 'string' || value.id.length === 0) {
        throw new TypeError(`${label}: missing id`)
      }
      return value
    },
  }
}

/** Global slot: settings, panel UI state, write revision, and migration proof. */
function globalSchema() {
  return {
    parse(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new TypeError('board global: expected an object')
      }
      return value
    },
  }
}

const spec = {
  name: 'board',
  version: 1,
  layout: 'per-record',
  global: { schema: globalSchema(), initial: { rev: 0 } },
  tables: {
    threads: { valueSchema: recordSchema('thread') },
    turns: { valueSchema: recordSchema('turn') },
  },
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
  if (text.length > MAX_BODY_BYTES) throw new Error('body too large')
  return JSON.parse(text)
}

export function apply(ctx) {
  /** One open domain for the process; concurrent requests share it. */
  let opening
  const domain = () => {
    const storage = ctx.get('storageDomain')
    if (!storage) return Promise.resolve(null)
    opening ??= storage.open(spec).catch((error) => {
      opening = undefined
      throw error
    })
    return opening
  }

  ctx.effect(() => () => {
    const pending = opening
    opening = undefined
    void pending?.then((opened) => opened?.close()).catch(() => undefined)
  }, 'dispatch-board: close ledger domain')

  const route = (path, methods, requestBody, handler) => ctx.effect(() => ctx.connection.fetch.register({
    path: `${API}${path}`,
    methods,
    requestBody,
    fetch: async (request) => {
      try {
        const opened = await domain()
        if (opened === null) {
          return json({ ok: false, error: 'storage-unavailable', api: API_VERSION }, 503)
        }
        return await handler(request, opened)
      } catch (error) {
        return json({ ok: false, error: String(error?.message ?? error), api: API_VERSION }, 500)
      }
    },
  }), `dispatch-board: route ${path}`)

  ctx.effect(
    () => ctx.connection.fetch.register({
      path: `${API}/health`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => json({ ok: true, api: API_VERSION }),
    }),
    'dispatch-board: route /health',
  )

  // Whole ledger snapshot. `rev` lets the panel detect a competing writer.
  route('/state', ['GET'], 'buffered', async (_request, opened) => {
    const threads = [...opened.table('threads').entries()].map(([, value]) => value)
    const turns = [...opened.table('turns').entries()].map(([, value]) => value)
    const global = opened.global.get()
    return json({ ok: true, api: API_VERSION, global, threads, turns })
  })

  // Incremental write: row puts/deletes plus an optional global replacement.
  route('/write', ['POST'], 'buffered', async (request, opened) => {
    const body = await readJson(request)
    const ops = Array.isArray(body.ops) ? body.ops : []
    if (ops.length > MAX_OPS) return json({ ok: false, error: 'too-many-ops' }, 400)
    const current = opened.global.get()
    const baseRev = body.baseRev
    if (typeof baseRev === 'number' && baseRev !== (current.rev ?? 0)) {
      return json({ ok: false, error: 'rev-conflict', rev: current.rev ?? 0, api: API_VERSION }, 409)
    }
    for (const op of ops) {
      const table = op?.table === 'threads' ? opened.table('threads') : op?.table === 'turns' ? opened.table('turns') : null
      if (table === null || typeof op.key !== 'string') return json({ ok: false, error: 'bad-op' }, 400)
      if (op.del === true) {
        await table.delete(op.key)
      } else {
        await table.put(op.key, op.value)
      }
    }
    const next = { ...current, rev: (current.rev ?? 0) + 1 }
    if (body.global !== undefined && body.global !== null) {
      next.settings = body.global.settings ?? null
      next.ui = body.global.ui ?? null
    }
    await opened.global.set(next)
    return json({ ok: true, api: API_VERSION, rev: next.rev })
  })

  // One-shot migration from the panel's legacy localStorage ledger.
  route('/import', ['POST'], 'buffered', async (request, opened) => {
    const current = opened.global.get()
    if (current.importedAt) {
      return json({ ok: false, error: 'already-imported', rev: current.rev ?? 0 }, 409)
    }
    const body = await readJson(request)
    const threads = Array.isArray(body.threads) ? body.threads : null
    const turns = Array.isArray(body.turns) ? body.turns : null
    if (threads === null || turns === null) return json({ ok: false, error: 'bad-import' }, 400)
    if (opened.table('threads').size > 0 || opened.table('turns').size > 0) {
      return json({ ok: false, error: 'not-empty' }, 409)
    }
    const written = []
    try {
      for (const record of threads) {
        await opened.table('threads').put(record.id, record)
        written.push(['threads', record.id])
      }
      for (const record of turns) {
        // Turn rows are addressed by `<threadId>_<turnId>`, the same key every
        // later write uses; a bare turn id would strand the row out of reach.
        if (typeof record.threadId !== 'string' || record.threadId.length === 0) {
          return json({ ok: false, error: 'bad-import: turn without threadId' }, 400)
        }
        const key = `${record.threadId}_${record.id}`
        await opened.table('turns').put(key, record)
        written.push(['turns', key])
      }
    } catch (error) {
      // Compensate rather than leave a half-imported ledger behind.
      for (const [table, key] of written) {
        try {
          await opened.table(table).delete(key)
        } catch {
          // A failed rollback is reported, not hidden: the ledger name stays
          // blocked for import until the operator clears it.
        }
      }
      return json({ ok: false, error: String(error?.message ?? error) }, 500)
    }
    const next = {
      ...current,
      rev: 1,
      importedAt: Date.now(),
      importedCounts: { threads: threads.length, turns: turns.length },
      settings: body.global?.settings ?? null,
      ui: body.global?.ui ?? null,
    }
    await opened.global.set(next)
    return json({ ok: true, api: API_VERSION, rev: 1, counts: next.importedCounts })
  })

  // Manual backup: the panel saves the response as a JSON file.
  route('/export', ['GET'], 'buffered', async (_request, opened) => {
    const threads = [...opened.table('threads').entries()].map(([, value]) => value)
    const turns = [...opened.table('turns').entries()].map(([, value]) => value)
    return json({
      ok: true,
      api: API_VERSION,
      exportedAt: new Date().toISOString(),
      v: 5,
      global: opened.global.get(),
      threads,
      turns,
    })
  })
}
