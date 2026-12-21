/**
 * Host todo store tests: the SQLite rows behind `/todos` and `/todo-runs`,
 * their validation, the snapshot invariants, and compatibility with an
 * existing ledger file written by earlier versions.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'

const { apply } = await import(pathToFileURL(join(import.meta.dirname, '..', 'index.js')).href)

/** One host harness with the route map and the ledger file path. */
function harness(options = {}) {
  const routes = new Map()
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-todo-host-'))
  const ctx = {
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      if (name === 'workspaceRegistry') return { list: () => options.workspaces ?? [] }
      if (name === 'sandboxPolicy') return undefined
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
    on() { return () => {} },
    connection: {
      fetch: {
        register(route) {
          assert.ok(!routes.has(route.path), `route ${route.path} registered twice`)
          routes.set(route.path, [route])
          return () => {}
        },
      },
    },
  }
  apply(ctx)

  const call = async (path, { method = 'GET', body } = {}) => {
    const candidates = routes.get(`/api/dispatch-board${path}`) ?? []
    const route = candidates.find(candidate => candidate.methods.includes(method))
    assert.ok(route, `route ${method} ${path} should be registered`)
    const request = new Request(`http://localhost/api/dispatch-board${path}`, {
      method,
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }
  return { home, routes, call, file: join(home, 'storages', 'dispatch-board.db') }
}

/** Add one Todo through the panel route and return it. */
async function addTodo(h, fields = {}) {
  const reply = await h.call('/todos', { method: 'POST', body: { op: 'add', goal: '把待办做完', ...fields } })
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  return reply.body.todo
}

/** One valid resolved policy for a run. */
const POLICY = {
  model: 'provider/model-a',
  effort: 'high',
  permission: 'workspace-write',
  agentPreset: 'standard',
  retry: { max: 0 },
  timeoutMs: 3_600_000,
  unattended: { allowHighPermission: false },
  report: { enabled: true, template: { id: 'builtin:standard', name: '标准实施报告', version: 1, body: '模板正文' } },
}

test('opening an older ledger keeps its rows and adds the todo tables', async () => {
  const h = harness()
  const dir = join(h.home, 'storages')
  mkdirSync(dir, { recursive: true })
  const old = new DatabaseSync(h.file)
  old.exec(`
    CREATE TABLE threads (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE turns (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE roots (path TEXT PRIMARY KEY, value TEXT NOT NULL);
  `)
  old.prepare('INSERT INTO threads (key, value) VALUES (?, ?)').run('t1', JSON.stringify({ id: 't1', title: '旧卡' }))
  old.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('rev', JSON.stringify(1))
  old.close()

  // The lazy ledger opener now opens that pre-existing file for the first time.
  const fresh = await h.call('/state')
  assert.equal(fresh.status, 200)
  assert.deepEqual(fresh.body.threads, [{ id: 't1', title: '旧卡' }])
  const tables = new DatabaseSync(h.file)
  const names = tables.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(row => row.name)
  tables.close()
  for (const name of ['todos', 'todo_runs', 'todo_idempotency', 'threads', 'turns', 'meta', 'roots']) {
    assert.ok(names.includes(name), `table ${name} exists`)
  }
})

test('a todo round trips through add, update, stage, and reopen', async () => {
  const h = harness()
  const empty = await h.call('/todos')
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.body, { ok: true, api: 1, todos: [], runs: [], schedules: [], refinements: [], proposals: [], auto: { available: false } })

  const added = await addTodo(h, {
    title: '  第一版标题  ',
    context: '上下文',
    prohibitions: '禁止项',
    acceptance: '验收',
    workspaceId: 'w1',
    workspacePath: '/tmp/w1',
    dueAt: 1_800_000_000_000,
    rerunnable: true,
    policy: { model: 'p/m', effort: 'high', permission: 'workspace-write', report: { enabled: false } },
  })
  assert.equal(added.v, 1)
  assert.equal(added.title, '第一版标题')
  assert.equal(added.goal, '把待办做完')
  assert.equal(added.stage, 'open')
  assert.equal(added.rerunnable, true)
  assert.deepEqual(added.source, { kind: 'manual' })
  assert.equal(added.policy.report.enabled, false)
  assert.equal(added.policy.report.templateId, 'builtin:standard')
  assert.equal(added.policy.agentPreset, '')
  assert.equal(added.dueAt, 1_800_000_000_000)

  const before = added.updatedAt
  await new Promise(resolve => setTimeout(resolve, 2))
  const updated = await h.call('/todos', { method: 'POST', body: { op: 'update', id: added.id, patch: { goal: '改过的目标', context: null } } })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.todo.goal, '改过的目标')
  assert.equal(updated.body.todo.title, '第一版标题', 'an edited title is not overwritten')
  assert.equal('context' in updated.body.todo, false, 'null clears an optional field')
  assert.equal(updated.body.todo.prohibitions, '禁止项', 'other fields survive a patch')
  assert.ok(updated.body.todo.updatedAt > before)

  const clearedWorkspace = await h.call('/todos', { method: 'POST', body: { op: 'update', id: added.id, patch: { workspaceId: null, workspacePath: null, dueAt: null } } })
  assert.equal(clearedWorkspace.status, 200)
  assert.equal('workspaceId' in clearedWorkspace.body.todo, false)
  assert.equal('dueAt' in clearedWorkspace.body.todo, false)

  const stage = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: added.id, stage: 'done' } })
  assert.equal(stage.status, 200)
  assert.equal(stage.body.todo.stage, 'done')
  const reopened = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: added.id, stage: 'open' } })
  assert.equal(reopened.body.todo.stage, 'open')

  const listed = await h.call('/todos')
  assert.equal(listed.body.todos.length, 1)
  assert.equal(listed.body.todos[0].id, added.id)
})

test('add derives a title from the goal and defaults the policy', async () => {
  const h = harness()
  const reply = await h.call('/todos', { method: 'POST', body: { op: 'add', goal: '\n  第一条目标  \n第二行' } })
  assert.equal(reply.status, 200)
  const todo = reply.body.todo
  assert.equal(todo.title, '第一条目标')
  assert.deepEqual(todo.policy, {
    model: '',
    effort: '',
    permission: '',
    agentPreset: '',
    retry: { max: 0 },
    timeoutMs: 3_600_000,
    unattended: { allowHighPermission: false },
    report: { enabled: true, templateId: 'builtin:standard' },
  })
  assert.equal(todo.rerunnable, false)
})

test('policy patches merge and new writes reject unknown fields', async () => {
  const h = harness()
  const todo = await addTodo(h, { policy: { model: 'a/b', report: { enabled: true } } })
  const patched = await h.call('/todos', {
    method: 'POST',
    body: { op: 'update', id: todo.id, patch: { policy: { report: { enabled: false }, permission: 'read-only' } } },
  })
  assert.equal(patched.status, 200)
  assert.equal(patched.body.todo.policy.model, 'a/b')
  assert.equal(patched.body.todo.policy.permission, 'read-only')
  assert.equal(patched.body.todo.policy.report.enabled, false)
  assert.equal(patched.body.todo.policy.report.templateId, 'builtin:standard')

  const direct = await h.call('/todos', { method: 'POST', body: { op: 'update', id: todo.id, title: '直传字段' } })
  assert.equal(direct.status, 200)
  assert.equal(direct.body.todo.title, '直传字段')

  const unknown = await h.call('/todos', { method: 'POST', body: { op: 'update', id: todo.id, patch: { bogus: 1 } } })
  assert.equal(unknown.status, 400)
  assert.equal(unknown.body.error, 'bad-field')
  const unknownAdd = await h.call('/todos', { method: 'POST', body: { op: 'add', goal: 'x', priority: 1 } })
  assert.equal(unknownAdd.status, 400)
  assert.equal(unknownAdd.body.error, 'bad-field')
  const badPolicy = await h.call('/todos', { method: 'POST', body: { op: 'add', goal: 'x', policy: { bogus: 1 } } })
  assert.equal(badPolicy.status, 400)
})

test('validation rejects empty goals, bad stages, timestamps, and unknown ids', async () => {
  const h = harness()
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'add', goal: '   ' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'add' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'add', goal: 'x', dueAt: 'tomorrow' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'add', goal: 'x', rerunnable: 'yes' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'add', goal: 'x', stage: 'running' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'wat' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'update', id: 'missing', patch: { goal: 'x' } } })).status, 404)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'stage', id: 'missing', stage: 'done' } })).status, 404)
  assert.equal((await h.call('/todos', { method: 'POST', body: '{not json' })).status, 400)
})

test('malformed stored rows are skipped and logged while valid rows still load', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const db = new DatabaseSync(h.file)
  db.prepare('INSERT INTO todos (key, value) VALUES (?, ?)').run('bad-json', '{oops')
  db.prepare('INSERT INTO todos (key, value) VALUES (?, ?)').run('bad-shape', JSON.stringify({ v: 1, id: 'bad-shape' }))
  db.prepare('UPDATE todos SET value = ? WHERE key = ?').run(
    JSON.stringify({ ...todo, futureField: { kept: true }, policy: { ...todo.policy, futurePolicy: 7 } }), todo.id,
  )
  db.close()
  const listed = await h.call('/todos')
  assert.equal(listed.status, 200)
  assert.equal(listed.body.todos.length, 1)
  assert.deepEqual(listed.body.todos[0].futureField, { kept: true })
  assert.equal(listed.body.todos[0].policy.futurePolicy, 7)
  const log = readFileSync(join(h.home, 'storages', 'dispatch-board.host.log'), 'utf8')
  assert.match(log, /todo store: todo bad-json: invalid JSON/)
  assert.match(log, /todo store: todo bad-shape: invalid record/)
})

test('a run snapshots brief, policy, prompt, and binds one thread', async () => {
  const h = harness()
  const todo = await addTodo(h, { title: '待办标题', context: '背景', workspaceId: 'w1', workspacePath: '/tmp/w1', policy: { model: 'p/m', report: { enabled: true } } })
  const created = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: '完整提示词', policy: POLICY },
  })
  assert.equal(created.status, 200, JSON.stringify(created.body))
  const run = created.body.run
  assert.equal(run.v, 1)
  assert.equal(run.status, 'queued')
  assert.equal(run.trigger, 'manual')
  assert.equal(run.launch, 'direct')
  assert.equal(run.prompt, '完整提示词')
  assert.equal(run.brief.title, '待办标题')
  assert.equal(run.brief.goal, '把待办做完')
  assert.equal(run.brief.context, '背景')
  assert.equal(run.brief.workspaceId, 'w1')
  assert.deepEqual(run.policy, POLICY)

  const patched = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'update', id: run.id, patch: { status: 'running', threadId: 'th1', startTurnId: 'turn1', sessionId: 's1', startedAt: 10 } },
  })
  assert.equal(patched.status, 200)
  assert.equal(patched.body.run.threadId, 'th1')
  assert.equal(patched.body.run.startedAt, 10)
  const snapshot = await h.call('/todos')
  assert.equal(snapshot.body.runs.length, 1)
  assert.equal(snapshot.body.runs[0].threadId, 'th1')

  // Editing the todo later never changes the run snapshot.
  await h.call('/todos', { method: 'POST', body: { op: 'update', id: todo.id, patch: { goal: '新目标', title: '新标题', policy: { model: 'other/model' } } } })
  const after = await h.call('/todos')
  assert.equal(after.body.runs[0].brief.goal, '把待办做完')
  assert.equal(after.body.runs[0].brief.title, '待办标题')
  assert.equal(after.body.runs[0].policy.model, 'provider/model-a')
  assert.equal(after.body.todos[0].goal, '新目标')
})

test('an todo has at most one active run and an active run blocks stage changes', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const first = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: 'a' } })
  assert.equal(first.status, 200)
  const second = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: 'b' } })
  assert.equal(second.status, 409)
  assert.equal(second.body.error, 'active-run')

  const blocked = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'done' } })
  assert.equal(blocked.status, 409)
  assert.equal(blocked.body.error, 'active-run')
  const dropped = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'dropped' } })
  assert.equal(dropped.status, 409)

  // A terminal run releases the todo again.
  await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: first.body.run.id, patch: { status: 'failed', endedAt: 20, failure: { kind: 'error', message: 'boom' } } } })
  const retry = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'composer', prompt: 'c' } })
  assert.equal(retry.status, 200, JSON.stringify(retry.body))
  assert.equal(retry.body.run.launch, 'composer')
  const nowDone = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'done' } })
  assert.equal(nowDone.status, 409, 'the retry is active too')
})

test('a successful run needs rerunnable, and a thread carries only one todo run', async () => {
  const h = harness()
  const a = await addTodo(h)
  const b = await addTodo(h, { goal: '另一条' })
  const first = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: a.id, launch: 'direct', prompt: 'a' } })
  const runId = first.body.run.id
  await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: runId, patch: { status: 'succeeded', threadId: 'th1', endedAt: 30 } } })
  const again = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: a.id, launch: 'direct', prompt: 'again' } })
  assert.equal(again.status, 409)
  assert.equal(again.body.error, 'not-rerunnable')

  await h.call('/todos', { method: 'POST', body: { op: 'update', id: a.id, patch: { rerunnable: true } } })
  const allowed = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: a.id, launch: 'direct', prompt: 'again' } })
  assert.equal(allowed.status, 200)

  const stolen = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: b.id, launch: 'direct', prompt: 'b', threadId: 'th1' } })
  assert.equal(stolen.status, 409)
  assert.equal(stolen.body.error, 'thread-taken')
  const rebind = await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: allowed.body.run.id, patch: { threadId: 'th1' } } })
  assert.equal(rebind.status, 409)
  assert.equal(rebind.body.error, 'thread-taken')
})

test('run patches validate status, types, and never change the snapshot', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const created = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: '原文' } })
  const id = created.body.run.id

  assert.equal((await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id, patch: { status: 'bogus' } } })).status, 400)
  assert.equal((await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id, patch: { prompt: '改掉' } } })).status, 400)
  assert.equal((await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id, patch: { brief: {} } } })).status, 400)
  assert.equal((await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id, patch: { startedAt: 'now' } } })).status, 400)
  assert.equal((await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: 'missing', patch: { status: 'running' } } })).status, 404)

  const done = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'update', id, patch: { status: 'succeeded', report: '最终报告', endedAt: 99 } },
  })
  assert.equal(done.status, 200)
  assert.equal(done.body.run.status, 'succeeded')
  assert.equal(done.body.run.report, '最终报告')
  assert.equal(done.body.run.endedAt, 99)
  assert.equal(done.body.run.prompt, '原文')
  const cleared = await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id, patch: { report: null, failure: null, endedAt: null } } })
  assert.equal(cleared.status, 200)
  assert.equal('report' in cleared.body.run, false)
  assert.equal('failure' in cleared.body.run, false)
  assert.equal('endedAt' in cleared.body.run, false)
})

test('schedule ops validate at, pin workspace-write, rearm, and cancel', async () => {
  const h = harness()
  const todo = await addTodo(h, { goal: '定时任务' })
  const at = Date.now() + 60_000
  const armed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at } })
  assert.equal(armed.status, 200, JSON.stringify(armed.body))
  assert.equal(armed.body.schedule.state, 'armed')
  assert.equal(armed.body.schedule.at, at)
  assert.equal(armed.body.todo.policy.permission, 'workspace-write', 'an empty permission is pinned for preflight')

  const snapshot = await h.call('/todos')
  assert.equal(snapshot.body.schedules.length, 1)
  assert.equal(snapshot.body.schedules[0].todoId, todo.id)

  const later = at + 30_000
  const rearmed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: later } })
  assert.equal(rearmed.status, 200)
  assert.equal(rearmed.body.schedule.at, later)
  assert.equal(rearmed.body.schedule.state, 'armed')

  const cancelled = await h.call('/todos', { method: 'POST', body: { op: 'unschedule', id: todo.id } })
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.body.schedule.state, 'cancelled')
  const again = await h.call('/todos', { method: 'POST', body: { op: 'unschedule', id: todo.id } })
  assert.equal(again.status, 200)
  assert.equal(again.body.schedule.state, 'cancelled', 'cancelling a terminal plan is idempotent')

  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() - 1 } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: 'soon' } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: 'missing', at } })).status, 404)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at, extra: 1 } })).status, 400)
  assert.equal((await h.call('/todos', { method: 'POST', body: { op: 'unschedule', id: 'missing' } })).status, 404)
})

test('closing or editing a todo cancels an armed plan and clears a pending retry', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const at = Date.now() + 60_000
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at } })
  const done = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'done' } })
  assert.equal(done.status, 200)
  let snapshot = await h.call('/todos')
  assert.equal(snapshot.body.schedules[0].state, 'cancelled')
  assert.equal(snapshot.body.schedules[0].at, at)

  const second = await addTodo(h, { goal: '第二条' })
  const created = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: second.id, launch: 'direct', prompt: 'x' } })
  const run = created.body.run
  await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: run.id, patch: { status: 'failed', failure: { kind: 'error', message: 'x' }, endedAt: 10, nextRetryAt: Date.now() + 60_000 } } })
  snapshot = await h.call('/todos')
  assert.equal(typeof snapshot.body.runs.find(item => item.id === run.id).nextRetryAt, 'number')

  const edited = await h.call('/todos', { method: 'POST', body: { op: 'update', id: second.id, patch: { title: '改过了' } } })
  assert.equal(edited.status, 200)
  snapshot = await h.call('/todos')
  assert.equal('nextRetryAt' in snapshot.body.runs.find(item => item.id === run.id), false)

  // Put a marker back, then a manual run clears it too.
  await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: run.id, patch: { nextRetryAt: Date.now() + 60_000 } } })
  const manual = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: second.id, launch: 'direct', prompt: 'again' } })
  assert.equal(manual.status, 200, JSON.stringify(manual.body))
  snapshot = await h.call('/todos')
  assert.equal('nextRetryAt' in snapshot.body.runs.find(item => item.id === run.id), false)
})

test('the HTTP run-create route never accepts a forged automatic trigger', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const reply = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: 'x', trigger: 'schedule' },
  })
  assert.equal(reply.status, 400)
  assert.match(reply.body.detail, /manual/)
  assert.equal((await h.call('/todos')).body.runs.length, 0)
})

test('todo rev advances on every write and survives a reread', async () => {
  const h = harness()
  const todo = await addTodo(h)
  assert.equal(todo.rev, 1)
  const updated = await h.call('/todos', { method: 'POST', body: { op: 'update', id: todo.id, patch: { context: '新上下文' } } })
  assert.equal(updated.body.todo.rev, 2)
  const staged = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'done' } })
  assert.equal(staged.body.todo.rev, 3)
  const reopened = await h.call('/todos', { method: 'POST', body: { op: 'stage', id: todo.id, stage: 'open' } })
  assert.equal(reopened.body.todo.rev, 4)
  const listed = await h.call('/todos')
  assert.equal(listed.body.todos[0].rev, 4)
})

test('a refinement is a separate record; converting it creates one same-thread run', async () => {
  const h = harness()
  const todo = await addTodo(h, { workspaceId: 'w1', workspacePath: '/tmp/w1' })
  const created = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'create', todoId: todo.id, prompt: '请细化这个待办' },
  })
  assert.equal(created.status, 200, JSON.stringify(created.body))
  const refinement = created.body.refinement
  assert.equal(refinement.status, 'active')
  assert.equal(refinement.baseRev, todo.rev)
  assert.equal(refinement.brief.goal, todo.goal)
  assert.equal(refinement.prompt, '请细化这个待办')
  assert.equal((await h.call('/todos')).body.runs.length, 0, 'refinement creates no TodoRun')

  const second = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'create', todoId: todo.id, prompt: '再来一条' },
  })
  assert.equal(second.status, 409)
  assert.equal(second.body.error, 'active-refinement')

  const bound = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'update', id: refinement.id, patch: { threadId: 'th1', sessionId: 's1', startTurnId: 'turn1' } },
  })
  assert.equal(bound.status, 200)
  assert.equal(bound.body.refinement.threadId, 'th1')

  const wrong = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'create', todoId: todo.id, launch: 'refine', prompt: '开始实施', threadId: 'th-other', startTurnId: 'turn2', sessionId: 's1', refinementId: refinement.id },
  })
  assert.equal(wrong.status, 400, 'a refine run must keep the refinement thread and session')

  const run = await h.call('/todo-runs', {
    method: 'POST',
    body: { op: 'create', todoId: todo.id, launch: 'refine', prompt: '开始实施', threadId: 'th1', startTurnId: 'turn2', sessionId: 's1', refinementId: refinement.id },
  })
  assert.equal(run.status, 200, JSON.stringify(run.body))
  assert.equal(run.body.run.launch, 'refine')
  assert.equal(run.body.run.refinementId, refinement.id)
  assert.equal(run.body.run.threadId, 'th1')
  assert.equal(run.body.run.startTurnId, 'turn2')
  const after = await h.call('/todos')
  assert.equal(after.body.refinements[0].status, 'converted')
  assert.equal(after.body.refinements[0].runId, run.body.run.id)
  assert.equal(after.body.runs.length, 1)

  const again = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'create', todoId: todo.id, prompt: '再来一次' },
  })
  assert.equal(again.status, 409)
  assert.equal(again.body.error, 'active-run')
})

test('closing a refinement keeps its record and lets a new one start after the run ends', async () => {
  const h = harness()
  const todo = await addTodo(h)
  const first = await h.call('/todo-refinements', { method: 'POST', body: { op: 'create', todoId: todo.id, prompt: '第一轮' } })
  const closed = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'update', id: first.body.refinement.id, patch: { status: 'closed' } },
  })
  assert.equal(closed.status, 200)
  assert.equal(closed.body.refinement.status, 'closed')
  const again = await h.call('/todo-refinements', { method: 'POST', body: { op: 'create', todoId: todo.id, prompt: '第二轮' } })
  assert.equal(again.status, 200)
  assert.equal((await h.call('/todos')).body.refinements.length, 2, 'closed records stay readable')
})
