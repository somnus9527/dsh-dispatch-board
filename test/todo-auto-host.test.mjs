/**
 * Host-side automation tests with fake DSH services: claim -> create Session
 * -> model/permission/approval -> prompt -> track -> snapshot -> retry.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { autoRequestId } from '../src/todo-auto.ts'

const { apply } = await import(pathToFileURL(join(import.meta.dirname, '..', 'index.js')).href)
process.env.DSH_DISPATCH_BOARD_AUTO_TICK_MS = '5'

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

/** A scriptable stand-in for the composed DSH Host services. */
function createFakeServices(options = {}) {
  const calls = []
  const sessions = new Map()
  const approvalPolicies = new Map()
  const activePermissions = new Map()
  const guards = []
  const outcomes = [...(options.outcomes ?? [])]
  const workspaces = options.workspaces ?? [{ id: 'w1', title: '工作区一', path: '/tmp/w1' }]
  let sessionSeq = 0

  const agentFor = session => ({ id: session.id, session: { id: session.id } })

  const addEvent = (session, type, data) => {
    const event = { type, seq: session.nextSeq++, time: Date.now(), data }
    session.events.push(event)
    return event
  }

  const complete = (session, outcome) => {
    const turn = session.turn
    if (outcome.kind === 'completed') {
      if (outcome.tool !== false) {
        addEvent(session, 'tool/call', {
          turn, step: 1, callId: `call-${turn}`, name: 'read_file', arguments: JSON.stringify({ path: 'src/a.ts', limit: 100 }),
        })
      }
      addEvent(session, 'assistant/message', {
        turn, step: 1,
        message: { role: 'assistant', content: [
          { type: 'reasoning', text: 'private reasoning' },
          { type: 'text', text: outcome.text ?? '完成报告' },
        ] },
      })
      addEvent(session, 'turn/end', { turn, reason: { kind: 'completed' } })
    } else if (outcome.kind === 'error') {
      addEvent(session, 'turn/end', { turn, reason: { kind: 'error', error: { message: outcome.message ?? 'boom', code: 'test' } } })
    } else if (outcome.kind === 'aborted-user') {
      addEvent(session, 'turn/end', { turn, reason: { kind: 'aborted', reason: { kind: 'user' } } })
    }
    session.running = false
    session.pendingInput = []
  }

  const services = {
    calls,
    sessions,
    guards,
    workspaces,
    workspaceRegistry: {
      list() { return workspaces.map(row => ({ ...row, sessionIds: [] })) },
      get(id) { return workspaces.find(row => row.id === id) },
    },
    tools: {
      register() { return () => {} },
      guard(fn) { guards.push(fn); return () => { const index = guards.indexOf(fn); if (index >= 0) guards.splice(index, 1) } },
      checkGuards(exec) {
        for (const guard of guards) {
          const reason = guard(exec)
          if (reason !== undefined) return reason
        }
        return undefined
      },
    },
    permissionPresets: {
      catalog() {
        return {
          options: (options.permissions ?? ['read-only', 'workspace-write', 'danger-full-access']).map(value => ({ value, name: value })),
          defaultOptions: [],
          defaultPreset: 'workspace-write',
        }
      },
      set(session, name) {
        calls.push({ name: 'permissionPresets.set', preset: name, sessionId: session.id })
        activePermissions.set(session.id, name)
      },
      current(session) { return activePermissions.get(session.id) ?? '' },
    },
    approval: {
      setPolicy(agent, policy) {
        calls.push({ name: 'approval.setPolicy', policy, sessionId: agent.id })
        approvalPolicies.set(agent.id, policy)
      },
      overrideOf(session) { return approvalPolicies.get(session.id) },
    },
    agents: {
      get(id) { return sessions.has(id) ? agentFor(sessions.get(id)) : undefined },
    },
    sessionController: {
      async modelCatalog() { return { default: null, groups: [], failures: [], routableProviders: [] } },
      async create(request) {
        calls.push({ name: 'create', request })
        if (typeof options.hooks?.create === 'function') await options.hooks.create(request)
        const id = request.sessionId ?? `session-fake-${++sessionSeq}`
        if (sessions.has(id)) throw new Error(`session ${id} already exists`)
        const session = { id, workspaceId: request.workspaceId, agentPreset: request.agentPreset, events: [], nextSeq: 0, turn: 0, running: false, pendingInput: [], requestIds: new Set(), guardAtPrompt: undefined, canceled: 0 }
        sessions.set(id, session)
        return { sessionId: id, ...(request.agentPreset === undefined ? {} : { agentPreset: request.agentPreset }) }
      },
      async selectModel(request) {
        calls.push({ name: 'selectModel', request })
        return { selected: { provider: request.provider, model: request.model, ...(request.reasoningEffort === undefined ? {} : { reasoningEffort: request.reasoningEffort }) } }
      },
      async prompt(request, signal) {
        calls.push({ name: 'prompt', requestId: request.requestId, sessionId: request.sessionId })
        const session = sessions.get(request.sessionId)
        if (session === undefined) throw new Error('prompt: session not found')
        if (session.requestIds.has(request.requestId)) return { accepted: true }
        session.requestIds.add(request.requestId)
        session.guardAtPrompt = services.tools.checkGuards({ agent: agentFor(session), name: 'ask_user_question', arguments: {}, callId: 'fake-check' })
        const outcome = outcomes.shift() ?? { kind: 'completed' }
        session.turn += 1
        addEvent(session, 'turn/start', { turn: session.turn })
        addEvent(session, 'user/message', {
          role: 'user', content: [{ type: 'text', text: request.content?.[0]?.text ?? '' }],
          source: { kind: 'user', rpcId: request.requestId },
        })
        if (outcome.kind === 'pending-input') {
          session.running = true
          session.pendingInput = ['question']
        } else if (outcome.kind === 'hang') {
          session.running = true
        } else if (outcome.delayMs !== undefined) {
          session.running = true
          setTimeout(() => complete(session, outcome), outcome.delayMs)
        } else {
          complete(session, outcome)
        }
        return { accepted: true }
      },
      async state(request, signal) {
        const session = sessions.get(request.sessionId)
        if (session === undefined) throw new Error(`session ${request.sessionId} not found`)
        return {
          cursor: session.events.length === 0 ? -1 : session.events[session.events.length - 1].seq,
          active: true, running: session.running, queue: [], pendingInput: [...session.pendingInput],
        }
      },
      async events(request, signal) {
        const sessionId = request.address?.sessionId
        const session = sessions.get(sessionId)
        if (session === undefined) throw new Error(`session ${sessionId} not found`)
        const before = request.beforeSeq === undefined ? Infinity : request.beforeSeq
        const records = session.events.filter(event => event.seq < before).map(event => ({ type: 'event', event }))
        return { cursor: session.events.length === 0 ? -1 : session.events[session.events.length - 1].seq, records, hasMore: false }
      },
      async wait(request, signal) {
        const session = sessions.get(request.sessionId)
        if (session === undefined) throw new Error(`session ${request.sessionId} not found`)
        const startedAt = Date.now()
        const budget = Math.min(request.timeoutMs ?? 50, 50)
        while (session.running && Date.now() - startedAt < budget && !signal?.aborted) await delay(3)
        return {
          reason: session.pendingInput.length > 0 ? 'input-required' : session.running ? 'timeout' : 'idle',
          state: await this.state(request, signal),
          output: { records: [], truncated: false },
        }
      },
      async cancel(request) {
        calls.push({ name: 'cancel', sessionId: request.sessionId })
        const session = sessions.get(request.sessionId)
        if (typeof services.cancelBehavior === 'function') {
          const behavior = await services.cancelBehavior(request, session)
          if (behavior instanceof Error) throw behavior
          if (behavior !== undefined) return behavior
        }
        if (session !== undefined && session.running) {
          session.canceled += 1
          session.running = false
          session.pendingInput = []
          addEvent(session, 'turn/end', { turn: session.turn, reason: { kind: 'aborted', reason: { kind: 'user' } } })
        }
        return { accepted: true }
      },
      async resolveAgent(sessionId) {
        const session = sessions.get(sessionId)
        if (session === undefined) return { error: { code: 'session/not-found', message: 'not found' } }
        return { agent: agentFor(session) }
      },
    },
  }
  services.cancelBehavior = options.cancelBehavior
  return services
}

/** One HTTP-route harness around the real Host plugin and fake services. */
function harness(options = {}) {
  const routes = new Map()
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-auto-'))
  const controlTokenFile = options.controlBearer === undefined ? '' : join(home, 'control.token')
  if (controlTokenFile.length > 0) writeFileSync(controlTokenFile, `${options.controlBearer}\n`, { mode: 0o600 })
  const disposers = []
  const services = createFakeServices(options)
  const ctx = {
    ...services,
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      if (name === 'workspaceRegistry') return services.workspaceRegistry
      return services[name]
    },
    logger: { warn() {}, debug() {}, error() {} },
    effect(fn) {
      const result = fn()
      if (typeof result === 'function') disposers.push(result)
      return () => {}
    },
    inject(deps, callback) {
      if (deps.every(name => ctx.get(name) !== undefined)) {
        const result = callback(ctx)
        if (typeof result === 'function') disposers.push(result)
      }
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
  apply(ctx, controlTokenFile.length > 0 ? {
    todoControl: { enabled: true, bearerFile: controlTokenFile },
  } : undefined)

  const call = async (path, { method = 'GET', body, headers = {}, bearer = options.controlBearer } = {}) => {
    const candidates = routes.get(`/api/dispatch-board${path}`) ?? []
    const route = candidates.find(candidate => candidate.methods.includes(method))
    assert.ok(route, `route ${method} ${path} should be registered`)
    const requestHeaders = {
      ...headers,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
    }
    const request = new Request(`http://localhost/api/dispatch-board${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(Object.keys(requestHeaders).length > 0 ? { headers: requestHeaders } : {}),
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }

  const addTodo = async (fields = {}) => {
    const reply = await call('/todos', {
      method: 'POST',
      body: { op: 'add', goal: '执行自动任务', workspaceId: 'w1', workspacePath: '/tmp/w1', ...fields },
    })
    assert.equal(reply.status, 200, JSON.stringify(reply.body))
    return reply.body.todo
  }

  const waitFor = async (check, label, timeoutMs = 4000) => {
    const started = Date.now()
    for (;;) {
      const value = await check()
      if (value) return value
      if (Date.now() - started > timeoutMs) {
        let log = ''
        try { log = readFileSync(join(home, 'storages', 'dispatch-board.host.log'), 'utf8').slice(-4000) } catch {}
        const snapshot = await call('/todos')
        throw new Error(`timed out waiting for ${label}; calls=${JSON.stringify(services.calls.map(c => ({ name: c.name, sessionId: c.sessionId ?? c.request?.sessionId ?? c.request?.sessionId, reqId: c.requestId }))).slice(-1500)}; log=${log.slice(-2000)}`)
      }
      await delay(10)
    }
  }

  const dispose = async () => {
    for (const disposer of disposers.reverse()) { try { disposer() } catch {} }
    disposers.length = 0
  }

  return { home, routes, call, addTodo, waitFor, dispose, services }
}

test('a due plan is claimed, dispatched, tracked and settled without the panel', async (t) => {
  const h = harness({ outcomes: [{ kind: 'completed', text: '结论：已完成\n验证：ok', delayMs: 15, tool: true }] })
  t.after(async () => { await h.dispose() })

  const todo = await h.addTodo({
    title: '自动实施', policy: { model: 'deepseek-account/deepseek-flash', effort: 'high', permission: 'workspace-write', retry: { max: 0 }, timeoutMs: 60_000 },
  })
  const at = Date.now() + 30
  const armed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at } })
  assert.equal(armed.status, 200, JSON.stringify(armed.body))
  assert.equal(armed.body.schedule.state, 'armed')
  assert.equal(armed.body.schedule.at, at)

  const snapshot = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    const run = reply.body.runs[0]
    return run?.status === 'succeeded' ? reply.body : undefined
  }, 'automatic run success')

  assert.equal(snapshot.auto.available, true)
  assert.equal(snapshot.runs.length, 1, 'the fired plan produces exactly one run')
  assert.equal(snapshot.schedules.length, 1)
  const schedule = snapshot.schedules[0]
  assert.equal(schedule.state, 'fired')
  assert.equal(schedule.at, at)
  assert.equal(schedule.runId, snapshot.runs[0].id)
  assert.equal(typeof schedule.firedAt, 'number')

  const run = snapshot.runs[0]
  assert.equal(run.trigger, 'schedule')
  assert.equal(run.scheduledFor, at)
  assert.equal(run.status, 'succeeded')
  assert.equal(run.report, '结论：已完成\n验证：ok')
  assert.ok(run.endedAt >= run.startedAt)
  assert.equal(typeof run.sessionId, 'string')
  assert.equal(typeof run.threadId, 'string')
  assert.equal(typeof run.startTurnId, 'string')
  assert.deepEqual(run.steps, [
    { kind: 'tool', name: 'read_file', summary: 'src/a.ts' },
    { kind: 'note', summary: '结论：已完成 验证：ok' },
  ])
  assert.equal(run.prompt.includes('## 实施报告'), true)
  assert.equal(snapshot.todos[0].stage, 'open', 'success never marks the todo done')

  const names = h.services.calls.map(call => call.name)
  const ci = names.indexOf('create')
  const si = names.indexOf('selectModel')
  const pi = names.indexOf('permissionPresets.set')
  const ai = names.indexOf('approval.setPolicy')
  const qi = names.indexOf('prompt')
  assert.ok(ci >= 0 && ci < si && si < pi && pi < ai && ai < qi, names.join(' '))
  const create = h.services.calls[ci]
  assert.equal(create.request.workspaceId, 'w1')
  assert.equal(create.request.sessionId, run.sessionId)
  const selected = h.services.calls[si].request
  assert.deepEqual([selected.provider, selected.model, selected.reasoningEffort], ['deepseek-account', 'deepseek-flash', 'high'])
  assert.equal(h.services.calls[pi].preset, 'workspace-write')
  assert.equal(h.services.calls[ai].policy, 'never')
  assert.equal(h.services.calls[qi].requestId, autoRequestId(run.id))
  assert.equal(h.services.sessions.get(run.sessionId).guardAtPrompt.includes('不允许'), true)
  assert.equal(h.services.guards.length, 1, 'the guard itself stays registered')
  assert.equal(h.services.tools.checkGuards({ agent: { id: run.sessionId, session: { id: run.sessionId } }, name: 'ask_user_question' }), undefined,
    'the finished Session is no longer in the unattended set')
  const permissionSets = h.services.calls.filter(call => call.name === 'permissionPresets.set')
  assert.equal(permissionSets.at(-1).preset, 'workspace-write', 'the preset is restored for a later manual continuation')

  const ledger = await h.call('/state')
  const thread = ledger.body.threads.find(row => row.id === run.threadId)
  const turn = ledger.body.turns.find(row => row.id === run.startTurnId)
  assert.ok(thread, 'the automatic run has a task-card thread row')
  assert.equal(thread.title, '自动实施')
  assert.equal(thread.workspaceId, 'w1')
  assert.equal(thread.sessionId, run.sessionId)
  assert.ok(turn, 'the automatic run has its turn row')
  assert.equal(turn.requestId, autoRequestId(run.id))
  assert.equal(turn.status, 'done')
  assert.equal(turn.report, run.report)
  assert.equal(turn.threadId, run.threadId)
})

test('a high-permission plan blocks until the todo opts in, then a new arm runs it', async (t) => {
  const h = harness({ outcomes: [{ kind: 'completed', text: '高权限完成', tool: false }] })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ policy: { permission: 'danger-full-access', retry: { max: 0 }, timeoutMs: 60_000 } })
  const armed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  assert.equal(armed.status, 200)

  const blocked = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.schedules[0]?.state === 'blocked' ? reply.body : undefined
  }, 'high-permission blocked')
  assert.equal(blocked.schedules[0].reason.code, 'high-permission-not-allowed')
  assert.equal(blocked.runs.length, 0, 'blocked plans create no run')

  const opted = await h.call('/todos', {
    method: 'POST', body: { op: 'update', id: todo.id, patch: { policy: { unattended: { allowHighPermission: true } } } },
  })
  assert.equal(opted.status, 200)
  const rearmed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  assert.equal(rearmed.status, 200)
  assert.equal(rearmed.body.schedule.state, 'armed')

  const done = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'succeeded' ? reply.body : undefined
  }, 'high-permission retry after opt-in')
  assert.equal(done.runs.length, 1)
  assert.equal(done.runs[0].trigger, 'schedule')
})

test('a failed run gets a backoff marker and the next tick claims a fresh retry run', async (t) => {
  const h = harness({
    outcomes: [
      { kind: 'error', message: '第一次失败', tool: false },
      { kind: 'completed', text: '第二次成功', tool: false },
    ],
  })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ policy: { permission: 'workspace-write', retry: { max: 1 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  const failed = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'failed' ? reply.body : undefined
  }, 'first run failure')
  const first = failed.runs[0]
  assert.equal(first.failure.kind, 'error')
  assert.equal(first.nextRetryAt, first.endedAt + 60_000)
  await delay(30)
  const beforeDue = await h.call('/todos')
  assert.equal(beforeDue.body.runs.length, 1, 'the retry is not due for a minute')

  // Move the marker into the past to avoid sleeping a real minute.
  const forced = await h.call('/todo-runs', { method: 'POST', body: { op: 'update', id: first.id, patch: { nextRetryAt: Date.now() - 1 } } })
  assert.equal(forced.status, 200)
  const second = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs.length === 2 && reply.body.runs.some(run => run.id !== first.id && run.status === 'succeeded')
      ? reply.body : undefined
  }, 'retry success')
  const retryRun = second.runs.find(run => run.id !== first.id)
  assert.equal(retryRun.trigger, 'retry')
  assert.equal(retryRun.retryOf, first.id)
  assert.equal(retryRun.retryIndex, 1)
  assert.notEqual(retryRun.sessionId, first.sessionId)
  assert.notEqual(retryRun.threadId, first.threadId)
  const oldRun = second.runs.find(run => run.id === first.id)
  assert.equal('nextRetryAt' in oldRun, false, 'the old marker was cleared on claim')
  assert.equal(second.runs.length, 2)
})

test('pending input ends the run as needs-human, cancels it, and does not retry', async (t) => {
  const h = harness({ outcomes: [{ kind: 'pending-input', tool: false }] })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ policy: { permission: 'workspace-write', retry: { max: 2 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  const body = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'failed' ? reply.body : undefined
  }, 'needs-human failure')
  const run = body.runs[0]
  assert.equal(run.failure.kind, 'needs-human')
  assert.equal('nextRetryAt' in run, false)
  assert.equal(h.services.calls.some(call => call.name === 'cancel' && call.sessionId === run.sessionId), true)
  assert.equal(h.services.tools.checkGuards({ agent: { id: run.sessionId, session: { id: run.sessionId } }, name: 'ask_user_question' }), undefined)
})

test('Host control cancellation calls session.cancel, closes only the active run, and is idempotent', async (t) => {
  const h = harness({ outcomes: [{ kind: 'hang', tool: false }], controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '可取消实施', policy: { permission: 'workspace-write', retry: { max: 0 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  const running = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'running' ? reply.body : undefined
  }, 'run running')
  const run = running.runs[0]
  const cancelled = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id.slice(0, 12) } })
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body))
  assert.equal(cancelled.body.result.status, 'cancelled')
  assert.equal(cancelled.body.result.runId, run.id)
  assert.equal(typeof cancelled.body.requestId, 'string')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1)
  const after = await h.call('/todos')
  assert.equal(after.body.runs[0].status, 'cancelled')
  assert.equal(after.body.schedules[0].state, 'fired', 'cancelling a run does not cancel its fired schedule')
  const state = await h.call('/state')
  assert.equal(state.body.threads.length, 1, 'the task card remains')
  assert.equal(state.body.turns.length, 1, 'the turn history remains')

  const repeated = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id } })
  assert.equal(repeated.status, 200)
  assert.equal(repeated.body.result.status, 'already-terminal')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1, 'repeat is idempotent')
})

test('todo-control bearer is scoped to the route and reports 404/409 distinctly', async (t) => {
  const h = harness({ controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const first = await h.addTodo({ title: '歧义一' })
  const second = await h.addTodo({ title: '歧义二' })
  // Rename ids directly so both share a prefix; no run is created.
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const renameTodo = (from, to) => {
    const row = db.prepare('SELECT value FROM todos WHERE key = ?').get(from)
    const value = JSON.parse(row.value)
    value.id = to
    db.prepare('DELETE FROM todos WHERE key = ?').run(from)
    db.prepare('INSERT INTO todos (key, value) VALUES (?, ?)').run(to, JSON.stringify(value))
  }
  renameTodo(first.id, 'amb-1')
  renameTodo(second.id, 'amb-2')
  db.close()

  for (const bearer of [null, '', 'wrong-bearer', 'auto-control-secret-extra']) {
    const reply = await h.call('/todo-control', {
      method: 'POST', bearer, body: { op: 'cancel', id: 'amb-1', runId: 'ignored' },
    })
    assert.equal(reply.status, 401, JSON.stringify(reply.body))
    assert.equal(reply.body.ok, false)
    assert.equal(reply.body.error, 'unauthorized')
    assert.equal(typeof reply.body.requestId, 'string')
  }
  // Wrong bearer never reaches id resolution, even for an ambiguous prefix.
  const unauthorized = await h.call('/todo-control', {
    method: 'POST', bearer: 'wrong-bearer', body: { op: 'cancel', id: 'amb' },
  })
  assert.equal(unauthorized.status, 401)

  const missing = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: 'does-not-exist' }, headers: { 'x-request-id': 'qqtrace-404' },
  })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.ok, false)
  assert.equal(missing.body.error, 'not-found')
  assert.equal(missing.body.requestId, 'qqtrace-404')

  const ambiguous = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: 'amb' }, headers: { 'x-request-id': 'qqtrace-409' },
  })
  assert.equal(ambiguous.status, 409)
  assert.equal(ambiguous.body.ok, false)
  assert.equal(ambiguous.body.error, 'ambiguous-id')
  assert.equal(ambiguous.body.requestId, 'qqtrace-409')
  assert.notEqual(missing.body.error, ambiguous.body.error)

  const log = readFileSync(join(h.home, 'storages', 'dispatch-board.host.log'), 'utf8')
  for (const text of [JSON.stringify(missing.body), JSON.stringify(ambiguous.body), log]) {
    assert.equal(text.includes('auto-control-secret'), false, 'the bearer must never be echoed or logged')
  }
  // Ambiguous and unauthorized calls did not mutate either todo.
  const listed = await h.call('/todos')
  assert.deepEqual(listed.body.todos.map(todo => todo.id).sort(), ['amb-1', 'amb-2'])
})

test('cancelling a queued automatic run prevents prompt and never marks it running', async (t) => {
  let releaseCreate
  const createGate = new Promise(resolve => { releaseCreate = resolve })
  const h = harness({
    outcomes: [{ kind: 'completed', text: '不应被派发' }],
    hooks: { create: () => createGate },
    controlBearer: 'auto-control-secret',
  })
  t.after(async () => {
    releaseCreate?.()
    await h.dispose()
  })
  const todo = await h.addTodo({ title: '排队取消', policy: { permission: 'workspace-write', retry: { max: 0 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 20 } })
  await h.waitFor(() => h.services.calls.some(call => call.name === 'create'), 'queued run entering create')
  const queued = (await h.call('/todos')).body.runs[0]
  assert.equal(queued.status, 'queued')

  const reply = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-queued' },
  })
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  assert.equal(reply.body.ok, true)
  assert.equal(reply.body.requestId, 'qqtrace-queued')
  assert.equal(reply.body.result.requestId, 'qqtrace-queued')
  assert.equal(reply.body.result.status, 'cancelled')
  assert.equal(reply.body.result.runId, queued.id)
  assert.equal(reply.body.result.todoId, todo.id)
  assert.equal(reply.body.result.previousStatus, 'queued')
  assert.equal(h.services.calls.some(call => call.name === 'cancel'), false, 'queued runs have no session turn to cancel')

  releaseCreate()
  await delay(40)
  const after = await h.call('/todos')
  assert.equal(after.body.runs.length, 1)
  assert.equal(after.body.runs[0].status, 'cancelled')
  assert.equal(after.body.schedules[0].state, 'fired', 'the fired schedule record is unchanged')
  assert.equal(h.services.calls.some(call => call.name === 'prompt'), false, 'cancelled queued run is never prompted')
  assert.equal(h.services.calls.some(call => call.name === 'cancel'), false)
})

test('retry-cleared clears only the pending retry marker and leaves the terminal run', async (t) => {
  const h = harness({ controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '待重试' })
  const created = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: '执行' },
  })
  assert.equal(created.status, 200, JSON.stringify(created.body))
  const run = created.body.run
  const failed = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'update', id: run.id, patch: { status: 'failed', nextRetryAt: Date.now() + 60_000 } },
  })
  assert.equal(failed.status, 200, JSON.stringify(failed.body))
  assert.equal(typeof failed.body.run.nextRetryAt, 'number')

  const cleared = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-retry' },
  })
  assert.equal(cleared.status, 200, JSON.stringify(cleared.body))
  assert.equal(cleared.body.ok, true)
  assert.equal(cleared.body.requestId, 'qqtrace-retry')
  assert.equal(cleared.body.result.status, 'retry-cleared')
  assert.equal(cleared.body.result.runId, run.id)
  assert.equal(cleared.body.result.todoId, todo.id)
  assert.equal(cleared.body.result.previousStatus, 'failed')
  assert.equal(h.services.calls.some(call => call.name === 'cancel'), false)
  const after = await h.call('/todos')
  assert.equal(after.body.runs[0].status, 'failed')
  assert.equal('nextRetryAt' in after.body.runs[0], false)
  assert.equal(after.body.todos[0].stage, 'open', 'clearing a retry does not change the todo stage')

  const repeated = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id } })
  assert.equal(repeated.status, 200)
  assert.equal(repeated.body.result.status, 'already-terminal')
  assert.equal(repeated.body.result.runId, run.id)
  assert.equal(repeated.body.result.previousStatus, 'failed')
  assert.equal(h.services.calls.some(call => call.name === 'cancel'), false)
})

test('needs-input cancellation calls session.cancel once and preserves an armed schedule', async (t) => {
  const h = harness({ controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '待确认实施' })
  const at = Date.now() + 60 * 60 * 1000
  const armed = await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at } })
  assert.equal(armed.status, 200, JSON.stringify(armed.body))
  const created = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', sessionId: 'session-needs', prompt: '执行' },
  })
  assert.equal(created.status, 200, JSON.stringify(created.body))
  const run = created.body.run
  const waiting = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'update', id: run.id, patch: { status: 'needs-input', startedAt: Date.now() } },
  })
  assert.equal(waiting.status, 200, JSON.stringify(waiting.body))

  const reply = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id.slice(0, 8) }, headers: { 'x-request-id': 'qqtrace-needs' },
  })
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  assert.equal(reply.body.result.status, 'cancelled')
  assert.equal(reply.body.result.previousStatus, 'needs-input')
  assert.equal(reply.body.result.runId, run.id)
  assert.equal(reply.body.result.todoId, todo.id)
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1)
  assert.equal(h.services.calls.find(call => call.name === 'cancel').sessionId, 'session-needs')

  const after = await h.call('/todos')
  assert.equal(after.body.runs[0].status, 'cancelled')
  const schedule = after.body.schedules.find(row => row.todoId === todo.id)
  assert.equal(schedule.state, 'armed', 'cancelling the active run does not cancel the schedule')
  assert.equal(schedule.at, at)

  const repeated = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id } })
  assert.equal(repeated.status, 200)
  assert.equal(repeated.body.result.status, 'already-terminal')
  assert.equal(repeated.body.result.previousStatus, 'cancelled')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1, 'repeat never calls session.cancel again')
})

test('session.cancel failure is an explicit failure and leaves the active run untouched', async (t) => {
  const h = harness({ outcomes: [{ kind: 'hang', tool: false }], controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '取消失败', policy: { permission: 'workspace-write', retry: { max: 0 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 20 } })
  const running = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'running' ? reply.body : undefined
  }, 'run running')
  const run = running.runs[0]

  h.services.cancelBehavior = () => new Error('session cancel exploded')
  const failed = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-cancelfail' },
  })
  assert.equal(failed.status, 502, JSON.stringify(failed.body))
  assert.equal(failed.body.ok, false, 'a failed session.cancel must never be wrapped as ok:true')
  assert.equal(failed.body.error, 'session-cancel-failed')
  assert.equal(failed.body.requestId, 'qqtrace-cancelfail')
  assert.equal(failed.body.result.status, 'cancel-failed')
  assert.equal(failed.body.result.requestId, 'qqtrace-cancelfail')
  assert.equal(failed.body.result.todoId, todo.id)
  assert.equal(failed.body.result.runId, run.id)
  assert.equal(failed.body.result.previousStatus, 'running')
  assert.equal((await h.call('/todos')).body.runs[0].status, 'running', 'the run stays active after a failed cancel')
  assert.equal((await h.call('/state')).body.turns[0].status, 'running', 'the task card is not stopped')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1)
  assert.equal(JSON.stringify(failed.body).includes('auto-control-secret'), false)
  const log = readFileSync(join(h.home, 'storages', 'dispatch-board.host.log'), 'utf8')
  assert.equal(log.includes('auto-control-secret'), false, 'host log never contains the bearer')
  assert.equal(log.includes('session cancel exploded'), true, 'host log records the failure cause')

  // A non-throwing but unaccepted cancel is also a failure.
  h.services.cancelBehavior = () => ({ accepted: false })
  const refused = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id } })
  assert.equal(refused.status, 502)
  assert.equal(refused.body.ok, false)
  assert.equal(refused.body.error, 'session-cancel-failed')
  assert.equal((await h.call('/todos')).body.runs[0].status, 'running')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 2)

  h.services.cancelBehavior = undefined
  const succeeded = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-retryok' },
  })
  assert.equal(succeeded.status, 200, JSON.stringify(succeeded.body))
  assert.equal(succeeded.body.ok, true)
  assert.equal(succeeded.body.result.status, 'cancelled')
  assert.equal(succeeded.body.result.previousStatus, 'running')
  assert.equal(succeeded.body.requestId, 'qqtrace-retryok')
  assert.equal((await h.call('/todos')).body.runs[0].status, 'cancelled')
  assert.equal((await h.call('/state')).body.turns[0].status, 'stopped')
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 3)
})

test('multiple active runs are rejected with 409 and nothing is modified', async (t) => {
  const h = harness({ controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '双活动' })
  const first = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: '第一轮' },
  })
  assert.equal(first.status, 200)
  const settled = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'update', id: first.body.run.id, patch: { status: 'failed', endedAt: Date.now() } },
  })
  assert.equal(settled.status, 200)
  const second = await h.call('/todo-runs', {
    method: 'POST', body: { op: 'create', todoId: todo.id, launch: 'direct', prompt: '第二轮' },
  })
  assert.equal(second.status, 200)
  // Force a second active row to exist so the invariant breach is exercised.
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const row = db.prepare('SELECT value FROM todo_runs WHERE key = ?').get(first.body.run.id)
  const value = JSON.parse(row.value)
  value.status = 'running'
  value.endedAt = Date.now()
  value.sessionId = 'session-one'
  db.prepare('UPDATE todo_runs SET value = ? WHERE key = ?').run(JSON.stringify(value), first.body.run.id)
  db.close()

  const reply = await h.call('/todo-control', {
    method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-multi' },
  })
  assert.equal(reply.status, 409, JSON.stringify(reply.body))
  assert.equal(reply.body.ok, false)
  assert.equal(reply.body.error, 'multiple-active-runs')
  assert.equal(reply.body.requestId, 'qqtrace-multi')
  const after = await h.call('/todos')
  assert.deepEqual(after.body.runs.map(run => run.status).sort(), ['queued', 'running'])
  assert.equal(h.services.calls.some(call => call.name === 'cancel'), false, 'no session.cancel for an inconsistent ledger')
})

test('concurrent cancellation calls session.cancel once and the later call reports already-terminal', async (t) => {
  const h = harness({ outcomes: [{ kind: 'hang', tool: false }], controlBearer: 'auto-control-secret' })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ title: '并发取消', policy: { permission: 'workspace-write', retry: { max: 0 }, timeoutMs: 60_000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 20 } })
  const running = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'running' ? reply.body : undefined
  }, 'run running')
  const run = running.runs[0]
  // Hold the first cancellation inside session.cancel so both requests overlap.
  h.services.cancelBehavior = async () => { await delay(40); return undefined }
  const [left, right] = await Promise.all([
    h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-a' } }),
    h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id }, headers: { 'x-request-id': 'qqtrace-b' } }),
  ])
  assert.equal(left.status, 200)
  assert.equal(right.status, 200)
  assert.deepEqual([left.body.result.status, right.body.result.status].sort(), ['already-terminal', 'cancelled'])
  assert.notEqual(left.body.requestId, right.body.requestId)
  const cancelled = left.body.result.status === 'cancelled' ? left : right
  const later = cancelled === left ? right : left
  assert.equal(cancelled.body.result.runId, run.id)
  assert.equal(cancelled.body.result.previousStatus, 'running')
  assert.equal(later.body.result.previousStatus, 'cancelled')
  assert.equal(later.body.requestId === 'qqtrace-a' || later.body.requestId === 'qqtrace-b', true)
  assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1, 'concurrent callers share one session.cancel')
  const after = await h.call('/todos')
  assert.equal(after.body.runs[0].status, 'cancelled')
  const state = await h.call('/state')
  assert.equal(state.body.threads.length, 1)
  assert.equal(state.body.turns.length, 1)
  assert.equal(state.body.turns[0].status, 'stopped')
})

test('late automatic completion cannot overwrite a cancelled run', async (t) => {
  for (const outcome of [
    { kind: 'completed', text: '迟到的成功', delayMs: 90 },
    { kind: 'error', message: '迟到的失败', delayMs: 90 },
  ]) {
    const h = harness({ outcomes: [outcome], controlBearer: 'auto-control-secret' })
    try {
      const todo = await h.addTodo({ title: '迟到结果', policy: { permission: 'workspace-write', retry: { max: 2 }, timeoutMs: 60_000 } })
      await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 20 } })
      const running = await h.waitFor(async () => {
        const reply = await h.call('/todos')
        return reply.body.runs[0]?.status === 'running' ? reply.body : undefined
      }, 'run running')
      const run = running.runs[0]
      const reply = await h.call('/todo-control', { method: 'POST', body: { op: 'cancel', id: todo.id } })
      assert.equal(reply.status, 200, JSON.stringify(reply.body))
      assert.equal(reply.body.result.status, 'cancelled')
      await delay(160)
      const after = await h.call('/todos')
      assert.equal(after.body.runs.length, 1, 'late outcome must not create a retry run')
      assert.equal(after.body.runs[0].status, 'cancelled', 'late success/failure must not overwrite cancelled')
      assert.equal('nextRetryAt' in after.body.runs[0], false)
      assert.equal(h.services.calls.filter(call => call.name === 'cancel').length, 1)
      const state = await h.call('/state')
      assert.equal(state.body.turns[0].status, 'stopped')
      void run
    } finally {
      await h.dispose()
    }
  }
})

test('an automatic run that exceeds its timeout is cancelled and fails as timeout without retry', async (t) => {
  const h = harness({ outcomes: [{ kind: 'hang', tool: false }] })
  t.after(async () => { await h.dispose() })
  const todo = await h.addTodo({ policy: { permission: 'workspace-write', retry: { max: 2 }, timeoutMs: 1000 } })
  await h.call('/todos', { method: 'POST', body: { op: 'schedule', id: todo.id, at: Date.now() + 25 } })
  const body = await h.waitFor(async () => {
    const reply = await h.call('/todos')
    return reply.body.runs[0]?.status === 'failed' ? reply.body : undefined
  }, 'timeout failure', 5000)
  const run = body.runs[0]
  assert.equal(run.failure.kind, 'timeout')
  assert.equal('nextRetryAt' in run, false)
  assert.equal(h.services.calls.some(call => call.name === 'cancel' && call.sessionId === run.sessionId), true)
})
