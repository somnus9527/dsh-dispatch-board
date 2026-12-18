/**
 * Host-half tests: the `/roots` routes, their canonical-path validation, and
 * the per-Session grants they drive.
 *
 * The Host half is plain JavaScript (its shared todo helpers are generated
 * copies of src/todo*.ts), so the test drives it through a minimal
 * Cordis-shaped context instead of a boot.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const { apply } = await import(pathToFileURL(join(import.meta.dirname, '..', 'index.js')).href)

/** One harness: routes, services, and the events the plugin subscribed to. */
function harness(options = {}) {
  const routes = new Map()
  const events = new Map()
  const grants = []
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-host-'))

  const registry = {
    list: () => options.workspaces ?? [],
  }
  const sandboxPolicy = options.sandboxPolicy ?? {
    registerWritableRoot(session, directory) {
      const grant = { session, directory, disposed: false }
      grants.push(grant)
      return () => { grant.disposed = true }
    },
  }

  const ctx = {
    // Cordis exposes injected services as properties; `get` is the optional read.
    sandboxPolicy,
    workspaceRegistry: registry,
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      if (name === 'sandboxPolicy') return sandboxPolicy
      if (name === 'workspaceRegistry') return registry
      return undefined
    },
    logger: { warn() {}, debug() {} },
    effect(fn) {
      const disposer = fn()
      return () => { if (typeof disposer === 'function') disposer() }
    },
    inject(deps, callback) {
      if (deps.every(name => ctx.get(name) !== undefined)) callback(ctx)
      return () => {}
    },
    on(name, listener) {
      const list = events.get(name) ?? []
      list.push(listener)
      events.set(name, list)
      return () => {}
    },
    connection: {
      fetch: {
        // Mirrors the real registry: one registration per path, and a repeat
        // throws. A second `/roots` registration used to abort `apply` and take
        // every later ledger route with it, so the double must fail here too.
        register(route) {
          assert.ok(!routes.has(route.path), `route ${route.path} registered twice`)
          routes.set(route.path, [route])
          return () => {}
        },
      },
    },
  }

  apply(ctx)

  /** Call one registered route the way the gateway does. */
  const call = async (path, { method = 'GET', body } = {}) => {
    const candidates = routes.get(`/api/dispatch-board${path}`) ?? []
    const route = candidates.find(candidate => candidate.methods.includes(method))
    assert.ok(route, `route ${method} ${path} should be registered`)
    const request = new Request(`http://localhost/api/dispatch-board${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }

  /** Fire one lifecycle event at the plugin. */
  const emit = (name, payload) => {
    for (const listener of events.get(name) ?? []) listener(payload)
  }

  return { home, routes, call, emit, grants }
}

/** Create one absolute directory under a fresh temp root. */
function directory(root, name) {
  const path = join(root, name)
  mkdirSync(path, { recursive: true })
  return path
}

test('apply registers every ledger route exactly once', async () => {
  const h = harness()
  const paths = [...h.routes.keys()].sort()
  assert.deepEqual(paths, [
    '/api/dispatch-board/arena',
    '/api/dispatch-board/export',
    '/api/dispatch-board/health',
    '/api/dispatch-board/import',
    '/api/dispatch-board/roots',
    '/api/dispatch-board/state',
    '/api/dispatch-board/todo-runs',
    '/api/dispatch-board/todos',
    '/api/dispatch-board/write',
  ])
  assert.deepEqual(h.routes.get('/api/dispatch-board/roots')[0].methods.sort(), ['GET', 'POST'])
})

test('GET /roots reports capability and stored lists', async () => {
  const h = harness()
  const reply = await h.call('/roots')
  assert.equal(reply.status, 200)
  assert.equal(reply.body.ok, true)
  assert.equal(reply.body.supported, true)
  assert.deepEqual(reply.body.roots, {})
})

test('POST /roots stores canonical directories and returns the whole map', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const extra = directory(h.home, 'extra')
  const reply = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: extra, mode: 'rw' }] },
  })
  assert.equal(reply.status, 200)
  assert.deepEqual(reply.body.roots[main], [{ path: extra, mode: 'rw' }])
  const again = await h.call('/roots')
  assert.deepEqual(again.body.roots[main], [{ path: extra, mode: 'rw' }])
})

test('POST /roots rejects a missing main directory, a file, and a duplicate', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const file = join(h.home, 'note.txt')
  writeFileSync(file, 'x')

  assert.equal((await h.call('/roots', { method: 'POST', body: { path: join(h.home, 'nope'), roots: [] } })).status, 400)
  assert.equal((await h.call('/roots', { method: 'POST', body: { path: file, roots: [] } })).status, 400)
  assert.equal((await h.call('/roots', { method: 'POST', body: { path: 'relative/path', roots: [] } })).status, 400)

  const extra = directory(h.home, 'extra')
  const duplicate = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: extra, mode: 'rw' }, { path: extra, mode: 'ro' }] },
  })
  assert.equal(duplicate.status, 400)
  assert.equal(duplicate.body.error, 'bad-root')
})

test('a symlinked directory is stored by its real path', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const real = directory(h.home, 'real')
  const link = join(h.home, 'link')
  symlinkSync(real, link)
  const reply = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: link, mode: 'rw' }] },
  })
  assert.equal(reply.status, 200)
  assert.deepEqual(reply.body.roots[main], [{ path: real, mode: 'rw' }])
})

test('a read-only directory inside the workspace or a writable one is refused', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const inside = directory(main, 'packages')
  const writable = directory(h.home, 'writable')
  const writableChild = directory(writable, 'child')

  const inMain = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: inside, mode: 'ro' }] },
  })
  assert.equal(inMain.status, 400)

  const inWritable = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: writable, mode: 'rw' }, { path: writableChild, mode: 'ro' }] },
  })
  assert.equal(inWritable.status, 400)

  const fine = await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: writable, mode: 'rw' }] },
  })
  assert.equal(fine.status, 200)
})

test('agent/created grants writable directories and agent/disposed revokes them', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const rw = directory(h.home, 'rw')
  const ro = directory(h.home, 'ro')
  await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: rw, mode: 'rw' }, { path: ro, mode: 'ro' }] },
  })

  const session = { id: 's1', header: { cwd: main } }
  h.emit('agent/created', { agent: { session } })
  assert.deepEqual(h.grants.map(grant => grant.directory), [rw], 'only the writable entry is granted')

  h.emit('agent/disposed', { agent: { session } })
  assert.equal(h.grants[0].disposed, true, 'disposal removes the grant')
})

test('a workspace with no attached directories grants nothing', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const session = { id: 's2', header: { cwd: main } }
  h.emit('agent/created', { agent: { session } })
  assert.deepEqual(h.grants, [])
})

test('changing the list re-registers a live Session', async () => {
  const h = harness()
  const main = directory(h.home, 'main')
  const first = directory(h.home, 'first')
  const second = directory(h.home, 'second')

  const session = { id: 's3', header: { cwd: main } }
  await h.call('/roots', { method: 'POST', body: { path: main, roots: [{ path: first, mode: 'rw' }] } })
  h.emit('agent/created', { agent: { session } })
  assert.deepEqual(h.grants.map(grant => grant.directory), [first])

  await h.call('/roots', {
    method: 'POST',
    body: { path: main, roots: [{ path: first, mode: 'rw' }, { path: second, mode: 'rw' }] },
  })
  assert.equal(h.grants[0].disposed, true, 'the old registration is replaced')
  assert.deepEqual(h.grants.slice(1).map(grant => grant.directory), [first, second])
})
