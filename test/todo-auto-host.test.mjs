/**
 * Host-side automation tests with fake DSH services: claim -> create Session
 * -> model/permission/approval -> prompt -> track -> snapshot -> retry.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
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
      cancel(request) {
        calls.push({ name: 'cancel', sessionId: request.sessionId })
        const session = sessions.get(request.sessionId)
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
  return services
}

/** One HTTP-route harness around the real Host plugin and fake services. */
function harness(options = {}) {
  const routes = new Map()
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-auto-'))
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
  apply(ctx)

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
