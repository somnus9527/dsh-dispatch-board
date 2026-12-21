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
import { execFileSync } from 'node:child_process'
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
  let authProvider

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

  const baseCtx = {
    // Cordis exposes injected services as properties; `get` is the optional read.
    sandboxPolicy,
    workspaceRegistry: registry,
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      if (name === 'sandboxPolicy') return sandboxPolicy
      if (name === 'workspaceRegistry') return registry
      if (name === 'connection') return baseCtx.connection
      if (name === 'connection.authentication') return baseCtx.connection?.authentication
      return undefined
    },
    logger: { warn() {}, debug() {} },
    effect(fn) {
      const disposer = fn()
      return () => { if (typeof disposer === 'function') disposer() }
    },
    inject(deps, callback) {
      if (deps.every(name => baseCtx.get(name) !== undefined)) callback(viewFor(deps))
      return () => {}
    },
    on(name, listener) {
      const list = events.get(name) ?? []
      list.push(listener)
      events.set(name, list)
      return () => {}
    },
    connection: {
      ...(options.auth ? {
        createPeer() { return { principal: { kind: 'owner' }, dispose() {} } },
        authentication: {
          register(provider) { authProvider = provider; return async () => {} },
        },
      } : {}),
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

  /**
   * Mirrors Cordis' inject gate for the nested authentication service: reading
   * `connection.authentication` throws unless the reading fiber declared it.
   * Without this, a direct read from the main fiber would pass the tests while
   * failing the real Host with "without inject".
   */
  const viewFor = (deps) => new Proxy(baseCtx, {
    get(target, prop, receiver) {
      if (prop === 'connection' && target.connection !== undefined) {
        return new Proxy(target.connection, {
          get(connection, key) {
            if (key === 'authentication' && !deps.includes('connection.authentication')) {
              throw new Error('cannot get property "connection.authentication" without inject')
            }
            return Reflect.get(connection, key, connection)
          },
        })
      }
      return Reflect.get(target, prop, receiver)
    },
  })

  apply(viewFor(['connection', 'sandboxPolicy', 'workspaceRegistry']), options.config)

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

  return { home, routes, call, emit, grants, authProvider: () => authProvider }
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
    '/api/dispatch-board/todo-control',
    '/api/dispatch-board/todo-proposals',
    '/api/dispatch-board/todo-refinements',
    '/api/dispatch-board/todo-runs',
    '/api/dispatch-board/todos',
    '/api/dispatch-board/turns/append',
    '/api/dispatch-board/workspace-git',
    '/api/dispatch-board/write',
  ])
  assert.deepEqual(h.routes.get('/api/dispatch-board/roots')[0].methods.sort(), ['GET', 'POST'])
})

test('atomic turn append merges concurrent writers, dedupes identity and never lets a replay erase a terminal report', async () => {
  const h = harness()
  const imported = await h.call('/import', {
    method: 'POST',
    body: {
      threads: [{ id: 'thread-a', title: 'A', updatedAt: 100 }],
      turns: [],
      global: { settings: {}, ui: {} },
    },
  })
  assert.equal(imported.status, 200)
  assert.equal(imported.body.ok, true)

  // Client A appends a local turn with a stale rev, no baseRev gate.
  const first = await h.call('/turns/append', {
    method: 'POST',
    body: {
      rev: 0,
      thread: { id: 'thread-a', title: 'A', updatedAt: 200 },
      turns: [{ id: 'a-local', threadId: 'thread-a', order: 0, task: '派发 A', requestId: 'rpc-a', status: 'queued', createdAt: 200 }],
    },
  })
  assert.equal(first.status, 200)
  assert.equal(first.body.ok, true)
  assert.equal(first.body.rev, imported.body.rev + 1)
  assert.equal(first.body.changed, true)

  // Client B, using the old rev, appends a different turn to the same card.
  const second = await h.call('/turns/append', {
    method: 'POST',
    body: {
      rev: 1,
      thread: { id: 'thread-a', title: 'A', updatedAt: 300 },
      turns: [{ id: 'b-local', threadId: 'thread-a', order: 1, task: '外部 B', requestId: 'rpc-b', status: 'running', createdAt: 300 }],
    },
  })
  assert.equal(second.status, 200)
  assert.equal(second.body.ok, true)
  assert.equal(second.body.rev, first.body.rev + 1)
  let state = await h.call('/state')
  assert.deepEqual(state.body.turns.map(row => row.id).sort(), ['a-local', 'b-local'])
  assert.equal(state.body.threads.find(row => row.id === 'thread-a').updatedAt, 300)

  // Authoritative completion lands.
  const done = await h.call('/turns/append', {
    method: 'POST',
    body: {
      thread: { id: 'thread-a', title: 'A', updatedAt: 400 },
      turns: [{ id: 'a-local', threadId: 'thread-a', order: 0, task: '派发 A', requestId: 'rpc-a', status: 'done', report: '最终回答', agentTurn: 2, endedAt: 420, endReason: 'completed' }],
    },
  })
  assert.equal(done.status, 200)
  assert.equal(done.body.turns[0].status, 'done')
  assert.equal(done.body.turns[0].report, '最终回答')

  // Another client already projected the same requestId with a different
  // local row id and an older active state: it maps to the canonical row and
  // cannot resurrect running or wipe the report.
  const replay = await h.call('/turns/append', {
    method: 'POST',
    body: {
      thread: { id: 'thread-a', title: 'A', updatedAt: 500 },
      turns: [{ id: 'a-other', threadId: 'thread-a', task: '派发 A', requestId: 'rpc-a', status: 'running', createdAt: 250 }],
    },
  })
  assert.equal(replay.status, 200)
  assert.equal(replay.body.turns[0].id, 'a-local')
  assert.equal(replay.body.turns[0].status, 'done')
  assert.equal(replay.body.turns[0].report, '最终回答')
  const staleFailed = await h.call('/turns/append', {
    method: 'POST',
    body: {
      turns: [{ id: 'a-local', threadId: 'thread-a', requestId: 'rpc-a', status: 'failed', error: 'old failure', task: '派发 A' }],
    },
  })
  assert.equal(staleFailed.status, 200)
  assert.equal(staleFailed.body.turns[0].status, 'done')
  assert.equal(staleFailed.body.turns[0].report, '最终回答')
  assert.equal(staleFailed.body.turns[0].error, undefined)
  state = await h.call('/state')
  assert.equal(state.body.turns.filter(row => row.threadId === 'thread-a').length, 2)

  // A newer turn by agentTurn identity merges in place too, and the thread
  // carrying a new turn is unfiled.
  await h.call('/write', {
    method: 'POST',
    body: {
      baseRev: state.body.global.rev,
      ops: [{ table: 'threads', key: 'thread-a', value: { id: 'thread-a', title: 'A', updatedAt: 500, filed: true, filedAt: 501 } }],
    },
  })
  const third = await h.call('/turns/append', {
    method: 'POST',
    body: {
      thread: { id: 'thread-a', title: 'A', updatedAt: 600 },
      turns: [
        { id: 'c-local', threadId: 'thread-a', order: 2, task: '目标续跑', status: 'running', agentTurn: 3, goalId: 'g', goalRevision: 1, goalRound: 1, createdAt: 600 },
      ],
    },
  })
  assert.equal(third.status, 200)
  assert.equal(third.body.thread.filed, undefined)
  assert.equal(third.body.thread.filedAt, undefined)
  assert.equal(third.body.thread.updatedAt, 600)

  // Malformed or mixed-thread requests never enter a transaction.
  for (const body of [
    undefined,
    {},
    { turns: [] },
    { turns: [{ id: '', threadId: 'thread-a' }] },
    { turns: [{ id: 'x', threadId: 'thread-a' }, { id: 'y', threadId: 'thread-b' }] },
    { turns: [{ id: 'x', threadId: 'unknown-thread' }] },
  ]) {
    const reply = await h.call('/turns/append', { method: 'POST', body })
    assert.equal(reply.status, 400, JSON.stringify(body))
    assert.equal(reply.body.ok, false)
  }
})

test('control bearer provider accepts the configured bearer only for POST the exact control route', async () => {
  const tokenDir = mkdtempSync(join(tmpdir(), 'dispatch-board-control-token-'))
  const tokenFile = join(tokenDir, 'control.token')
  writeFileSync(tokenFile, 'control-test-secret\n', { mode: 0o600 })
  const configured = harness({
    auth: true,
    config: { todoControl: { enabled: true, bearerFile: tokenFile } },
  })
  const provider = configured.authProvider()
  assert.ok(provider)
  const facts = (method, path, authorization) => ({
    method,
    url: `http://x${path}`,
    headers: authorization === undefined ? {} : { authorization },
  })
  // The scoped credential yields an owner peer for its one exact route.
  const accepted = provider.authenticate(facts('POST', '/api/dispatch-board/todo-control', 'Bearer control-test-secret'))
  assert.equal(accepted?.principal.kind, 'owner')
  assert.equal(provider.authenticate({
    method: 'POST',
    url: '/api/dispatch-board/todo-control',
    headers: new Headers({ authorization: 'Bearer control-test-secret' }),
  })?.principal.kind, 'owner')
  // Same bearer is rejected on every other method, path, and query form so it
  // can never become a general owner credential.
  for (const request of [
    facts('GET', '/api/dispatch-board/todo-control', 'Bearer control-test-secret'),
    facts('PUT', '/api/dispatch-board/todo-control', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-control/', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-control?x=1', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-control#frag', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/health', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todos', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-runs', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-refinements', 'Bearer control-test-secret'),
    facts('GET', '/api/dispatch-board/state', 'Bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-control', 'Bearer wrong'),
    facts('POST', '/api/dispatch-board/todo-control', 'Bearer control-test-secret-extra'),
    facts('POST', '/api/dispatch-board/todo-control', 'bearer control-test-secret'),
    facts('POST', '/api/dispatch-board/todo-control', 'Bearer '),
    facts('POST', '/api/dispatch-board/todo-control', undefined),
    { method: 'POST', url: 'http://x/api/dispatch-board/todo-control', headers: { authorization: ['Bearer control-test-secret'] } },
    { method: 'POST', url: 'http://x/api/dispatch-board/todo-control', headers: { authorization: [] } },
    { url: 'http://x/api/dispatch-board/todo-control', headers: { authorization: 'Bearer control-test-secret' } },
    { method: 'POST', headers: { authorization: 'Bearer control-test-secret' } },
  ]) {
    assert.equal(provider.authenticate(request), undefined, JSON.stringify(request))
  }
})

test('a configured control bearer still loads the ledger when the nested auth service is missing', async () => {
  const tokenDir = mkdtempSync(join(tmpdir(), 'dispatch-board-control-token-'))
  const tokenFile = join(tokenDir, 'control.token')
  writeFileSync(tokenFile, 'control-test-secret\n', { mode: 0o600 })
  const h = harness({
    auth: false,
    config: { todoControl: { enabled: true, bearerFile: tokenFile } },
  })
  assert.ok(h.routes.has('/api/dispatch-board/health'))
  assert.equal(h.authProvider(), undefined)
  const reply = await h.call('/health')
  assert.equal(reply.status, 200)
  assert.equal(reply.body.ok, true)
})

test('todo-control rejects requests without the dedicated bearer', async () => {
  const previous = process.env.DSH_DISPATCH_BOARD_CONTROL_BEARER
  delete process.env.DSH_DISPATCH_BOARD_CONTROL_BEARER
  try {
    const h = harness()
    const reply = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: 'todo-1' } })
    assert.equal(reply.status, 401)
    assert.equal(reply.body.error, 'unauthorized')
    assert.equal(typeof reply.body.requestId, 'string')
    assert.equal(JSON.stringify(reply.body).includes('control-test-secret'), false)
  } finally {
    if (previous === undefined) delete process.env.DSH_DISPATCH_BOARD_CONTROL_BEARER
    else process.env.DSH_DISPATCH_BOARD_CONTROL_BEARER = previous
  }
})

test('todo-control validates bearer before parsing and rejects unknown op or extra ids', async () => {
  const tokenDir = mkdtempSync(join(tmpdir(), 'dispatch-board-control-token-'))
  const tokenFile = join(tokenDir, 'control.token')
  writeFileSync(tokenFile, 'control-test-secret\n', { mode: 0o600 })
  const h = harness({ config: { todoControl: { enabled: true, bearerFile: tokenFile } } })
  const call = async (authorization, body, headers = {}) => {
    const route = h.routes.get('/api/dispatch-board/todo-control')[0]
    const request = new Request('http://localhost/api/dispatch-board/todo-control', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
        ...(authorization === undefined ? {} : { authorization }),
        ...headers,
      },
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }
  // Missing/wrong bearer always wins over malformed or probing bodies.
  for (const authorization of [undefined, '', 'Bearer wrong', 'control-test-secret']) {
    const reply = await call(authorization, { op: 'cancel', id: 'missing-id', extra: true })
    assert.equal(reply.status, 401)
    assert.equal(reply.body.ok, false)
    assert.equal(reply.body.error, 'unauthorized')
    assert.equal(JSON.stringify(reply.body).includes('control-test-secret'), false)
  }
  // Sibling routes are covered above: the provider returns undefined for
  // them, so without a browser cookie ConnectionAuthentication rejects them.
  const auth = 'Bearer control-test-secret'
  const valid = async (body, headers = {}) => {
    const route = h.routes.get('/api/dispatch-board/todo-control')[0]
    const request = new Request('http://localhost/api/dispatch-board/todo-control', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'content-type': 'application/json', authorization: auth, ...headers },
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }
  for (const body of [
    { op: 'update', id: 'todo-1' },
    { op: 'add', id: 'todo-1' },
    { op: 'cancel', id: 'todo-1', run_id: 'run-1' },
    { op: 'cancel', id: 'todo-1', runId: 'run-1' },
    { op: 'cancel', id: 'todo-1', thread_id: 'thread-1' },
    { op: 'cancel', id: 'todo-1', turn_id: 'turn-1' },
    { op: 'cancel', id: 'todo-1', sessionId: 'session-1' },
    { op: 'cancel', id: 'todo-1', schedule: 'cancel' },
    { op: 'cancel', id: '' },
    { op: 'cancel', id: '   ' },
    { op: 'cancel' },
    { op: 'cancel', id: 7 },
    { id: 'todo-1' },
    [],
    'not json',
  ]) {
    const reply = await valid(body)
    assert.equal(reply.status, 400, JSON.stringify(reply.body))
    assert.equal(reply.body.ok, false)
    assert.equal(typeof reply.body.requestId, 'string')
    assert.equal(JSON.stringify(reply.body).includes('control-test-secret'), false)
  }
  const echo = await valid({ op: 'cancel', id: 'missing-todo' }, { 'x-request-id': 'qqtrace-123' })
  assert.equal(echo.status, 503)
  assert.equal(echo.body.error, 'runner-unavailable')
  assert.equal(echo.body.requestId, 'qqtrace-123')
  assert.equal(JSON.stringify(echo.body).includes('control-test-secret'), false)
})

test('GET /roots reports capability and stored lists', async () => {
  const h = harness()
  const reply = await h.call('/roots')
  assert.equal(reply.status, 200)
  assert.equal(reply.body.ok, true)
  assert.equal(reply.body.supported, true)
  assert.deepEqual(reply.body.roots, {})
})

test('GET /workspace-git reads registered main directories and degrades quietly', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dispatch-board-git-'))
  const repo = directory(root, 'repo')
  execFileSync('git', ['init', '-b', 'main', repo], { stdio: 'ignore' })
  execFileSync('git', ['-C', repo, 'config', 'user.email', 'test@example.com'])
  execFileSync('git', ['-C', repo, 'config', 'user.name', 'Dispatch Board Test'])
  writeFileSync(join(repo, 'a.txt'), 'one\n')
  execFileSync('git', ['-C', repo, 'add', 'a.txt'])
  execFileSync('git', ['-C', repo, 'commit', '-m', 'first commit'], { stdio: 'ignore' })
  writeFileSync(join(repo, 'a.txt'), 'two\n')
  writeFileSync(join(repo, 'new.txt'), 'new\n')
  const plain = directory(root, 'plain')
  const missing = join(root, 'gone')
  const h = harness({
    workspaces: [
      { id: 'w-repo', title: 'repo', path: repo, sessionIds: [] },
      { id: 'w-plain', title: 'plain', path: plain, sessionIds: [] },
      { id: 'w-gone', title: 'gone', path: missing, sessionIds: [] },
    ],
  })

  const reply = await h.call('/workspace-git')
  assert.equal(reply.status, 200)
  assert.equal(reply.body.ok, true)
  const git = reply.body.workspaces['w-repo']
  assert.equal(git.state, 'git')
  assert.equal(git.branch, 'main')
  assert.equal(git.detached, false)
  assert.equal(git.changes, 2)
  assert.match(git.commit.hash, /^[0-9a-f]{4,}$/)
  assert.equal(git.commit.subject, 'first commit')
  assert.ok(git.commit.committedAt > 0)
  assert.deepEqual(reply.body.workspaces['w-plain'], { state: 'non-git' })
  assert.deepEqual(reply.body.workspaces['w-gone'], { state: 'missing' })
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
