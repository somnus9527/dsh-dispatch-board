/**
 * The agent-facing half of todos: the optional `dispatch_todo` tool and the
 * `dispatch-todo` skill registration, driven through a minimal Host harness.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const { apply } = await import(pathToFileURL(join(import.meta.dirname, '..', 'index.js')).href)

const WORKSPACES = [
  { id: 'w1', title: '一号工作区', path: '/ws/one', sessionIds: ['s1'] },
  { id: 'w2', title: '二号工作区', path: '/ws/two', sessionIds: ['s2'] },
]

/** Host harness with fake tools/skills registries and a workspace registry. */
function harness(options = {}) {
  const routes = new Map()
  const tools = new Map()
  const skills = new Map()
  const disposers = []
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-todo-tool-'))
  const toolsService = options.tools === false ? undefined : {
    register(tool) {
      tools.set(tool.name, tool)
      return () => { tools.delete(tool.name) }
    },
  }
  const skillsService = options.skills === false ? undefined : {
    register(skill) {
      skills.set(skill.name, skill)
      return () => { skills.delete(skill.name) }
    },
  }
  const registry = {
    list: () => options.workspaces ?? WORKSPACES,
    ...(options.environments === undefined ? {} : { environments: options.environments }),
  }
  const services = {
    workspaceRegistry: registry,
    ...(toolsService === undefined ? {} : { tools: toolsService }),
    ...(skillsService === undefined ? {} : { skills: skillsService }),
  }
  const ctx = {
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      return services[name]
    },
    logger: { warn() {}, debug() {} },
    effect(fn) {
      const disposer = fn()
      if (typeof disposer === 'function') disposers.push(disposer)
      return () => { if (typeof disposer === 'function') disposer() }
    },
    inject(deps, callback) {
      if (deps.every(name => services[name] !== undefined)) {
        const scope = { ...ctx, ...services }
        callback(scope)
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
  // In Cordis a mounted service is also a property on the scoped context.
  if (toolsService !== undefined) ctx.tools = toolsService
  if (skillsService !== undefined) ctx.skills = skillsService
  ctx.workspaceRegistry = registry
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

  const tool = tools.get('dispatch_todo')
  let autoCall = 0
  /** Call the tool for one Session (which supplies its workspace by cwd). */
  const invoke = (args, { sessionId = 's1', cwd = '/ws/one', callId, source = true } = {}) => {
    assert.ok(tool, 'dispatch_todo should be registered')
    const agent = source
      ? { session: { id: sessionId, header: { cwd } } }
      : undefined
    autoCall += 1
    return tool.execute(args, { callId: callId ?? `auto-${autoCall}`, ...(agent === undefined ? {} : { agent }) })
  }
  return { home, routes, call, tool, tools, skills, invoke, services, ctx, disposers }
}

test('tools and skills are optional: the ledger routes still apply without their services', async () => {
  const h = harness({ tools: false, skills: false })
  assert.equal(h.tools.size, 0)
  assert.equal(h.skills.size, 0)
  const reply = await h.call('/todos')
  assert.equal(reply.status, 200)
  assert.deepEqual(reply.body.todos, [])
})

test('the tool and skill register with the phase-one contracts', () => {
  const h = harness()
  assert.equal(h.tools.size, 1)
  assert.equal(h.skills.size, 1)
  const tool = h.tools.get('dispatch_todo')
  assert.equal(tool.name, 'dispatch_todo')
  assert.equal(tool.host, 'independent')
  assert.equal(tool.parameters.type, 'object')
  assert.deepEqual(tool.parameters.properties.action.enum, ['add', 'list', 'get', 'update', 'propose', 'complete', 'drop', 'reopen'])
  assert.equal(typeof tool.execute, 'function')
  assert.equal(typeof tool.output.render, 'function')
  assert.deepEqual(tool.output.render({}, { text: 'hi' }), [{ type: 'text', text: 'hi' }])
  assert.match(tool.description, /todo_write/)

  const skill = h.skills.get('dispatch-todo')
  assert.equal(skill.name, 'dispatch-todo')
  assert.deepEqual(skill.invocation, { userInvocable: true, modelInvocable: true })
  assert.match(skill.description, /调度台待办/)
  assert.match(skill.description, /确认/)
  assert.match(skill.content, /dispatch_todo/)
  assert.match(skill.content, /todo_write/)
  assert.match(skill.content, /workspace: null/)
  assert.match(skill.content, /引用文本/)
  assert.match(skill.content, /不要立刻调用/)
  assert.match(skill.content, /确认/)
  assert.match(skill.content, /合理推断/)
  assert.doesNotMatch(skill.content, /schedule|approval/)
})

test('disposing the plugin scope removes the tool and skill registrations', () => {
  const h = harness()
  assert.equal(h.tools.has('dispatch_todo'), true)
  assert.equal(h.skills.has('dispatch-todo'), true)
  for (const dispose of h.disposers.slice().reverse()) dispose()
  assert.equal(h.tools.size, 0, 'the tool registration is cleaned up')
  assert.equal(h.skills.size, 0, 'the skill registration is cleaned up')
})

test('add defaults to the calling session workspace and records its source', async () => {
  const h = harness()
  const out = await h.invoke({ action: 'add', goal: '整理发布清单', context: '来自会话' })
  assert.equal(out.ok, true)
  assert.equal(out.action, 'add')
  assert.equal(out.title, '整理发布清单')
  assert.equal(out.workspaceId, 'w1')
  assert.equal(out.ready, true)
  assert.match(out.text, /整理发布清单/)
  const listed = await h.call('/todos')
  assert.equal(listed.body.todos.length, 1)
  const todo = listed.body.todos[0]
  assert.equal(todo.id, out.id)
  assert.equal(todo.workspaceId, 'w1')
  assert.equal(todo.workspacePath, '/ws/one')
  assert.deepEqual(todo.source, { kind: 'session', sessionId: 's1', workspaceId: 'w1' })
  assert.equal(todo.policy.report.enabled, true)
})

test('0.4 workspace records resolve todo paths by membership and default environment', async () => {
  const h = harness({
    workspaces: [
      { id: 'w-other', title: '另一个工作区', defaultEnvironmentId: 'env-other', sessionIds: ['s-other'] },
      { id: 'w-owner', title: '所属工作区', defaultEnvironmentId: 'env-owner', sessionIds: ['s-owner'] },
    ],
    environments: {
      mainDirectory(id) {
        if (id === 'env-other') return '/ws/shared'
        if (id === 'env-owner') return '/ws/owner'
        throw new Error(`unknown environment ${id}`)
      },
    },
  })
  const fromSession = await h.invoke(
    { action: 'add', goal: '按会话归属补选工作区' },
    { sessionId: 's-owner', cwd: '/ws/shared' },
  )
  assert.equal(fromSession.workspaceId, 'w-owner')
  assert.equal((await h.call('/todos')).body.todos[0].workspacePath, '/ws/owner')
  const byPath = await h.invoke({ action: 'add', goal: '按新路径选工作区', workspace: '/ws/owner' }, { source: false })
  assert.equal(byPath.workspaceId, 'w-owner')
  assert.equal((await h.call('/todos')).body.todos[1].workspacePath, '/ws/owner')
})

test('add without an agent leaves source, workspace, and readiness empty', async () => {
  const h = harness()
  const out = await h.invoke({ action: 'add', goal: '手动待办' }, { source: false })
  assert.equal(out.ready, false)
  assert.equal('workspaceId' in out, false)
  const todo = (await h.call('/todos')).body.todos[0]
  assert.deepEqual(todo.source, { kind: 'session' })
  assert.equal('workspaceId' in todo, false)
})

test('workspace resolves by id, title, path, and null clears it', async () => {
  const h = harness()
  const byTitle = await h.invoke({ action: 'add', goal: 'a', workspace: '二号工作区' })
  assert.equal(byTitle.workspaceId, 'w2')
  const byPath = await h.invoke({ action: 'add', goal: 'b', workspace: '/ws/two' }, { callId: 'call-2' })
  assert.equal(byPath.workspaceId, 'w2')
  const byId = await h.invoke({ action: 'add', goal: 'c', workspace: 'w1' }, { callId: 'call-3' })
  assert.equal(byId.workspaceId, 'w1')
  const empty = await h.invoke({ action: 'add', goal: 'd', workspace: null }, { callId: 'call-4' })
  assert.equal(empty.ready, false)

  const missing = await h.invoke({ action: 'add', goal: 'e', workspace: '不存在' }, { callId: 'call-5' })
    .then(() => null, error => error)
  assert.ok(missing instanceof Error)
  assert.match(missing.message, /找不到工作区/)
  assert.match(missing.message, /一号工作区/)
  assert.match(missing.message, /w1/)

  const updated = await h.invoke({ action: 'update', id: byId.id, workspace: 'w2' })
  assert.equal(updated.ok, true)
  const afterSet = (await h.call('/todos')).body.todos.find(todo => todo.id === byId.id)
  assert.equal(afterSet.workspaceId, 'w2')
  await h.invoke({ action: 'update', id: byId.id, workspace: null })
  const afterClear = (await h.call('/todos')).body.todos.find(todo => todo.id === byId.id)
  assert.equal('workspaceId' in afterClear, false)
  assert.equal('workspacePath' in afterClear, false)
})

test('a repeated callId returns the original todo; another call or session adds one', async () => {
  const h = harness()
  const first = await h.invoke({ action: 'add', goal: '只记一次' }, { callId: 'same' })
  const second = await h.invoke({ action: 'add', goal: '只记一次' }, { callId: 'same' })
  assert.equal(second.id, first.id)
  assert.match(second.text, /已存在|未重复创建/)
  assert.equal((await h.call('/todos')).body.todos.length, 1)

  const nextCall = await h.invoke({ action: 'add', goal: '只记一次' }, { callId: 'other' })
  assert.notEqual(nextCall.id, first.id)
  const nextSession = await h.invoke({ action: 'add', goal: '只记一次' }, { sessionId: 's2', cwd: '/ws/two', callId: 'same' })
  assert.notEqual(nextSession.id, first.id)
  assert.equal((await h.call('/todos')).body.todos.length, 3)
})

test('add validation errors are plain, explicit messages with no stack', async () => {
  const h = harness()
  const bad = async (args) => {
    try {
      await h.invoke(args)
      return null
    } catch (error) {
      return error
    }
  }
  const missingGoal = await bad({ action: 'add' })
  assert.match(missingGoal.message, /goal/)
  const emptyGoal = await bad({ action: 'add', goal: '   ' })
  assert.match(emptyGoal.message, /goal/)
  const unknown = await bad({ action: 'add', goal: 'x', priority: 'high' })
  assert.match(unknown.message, /priority/)
  const sourceArg = await bad({ action: 'add', goal: 'x', source: 'im' })
  assert.match(sourceArg.message, /source/)
  const stageAdd = await bad({ action: 'add', goal: 'x', stage: 'open' })
  assert.match(stageAdd.message, /stage/)
  const modelArg = await bad({ action: 'add', goal: 'x', model: 'a/b' })
  assert.match(modelArg.message, /model/)
  const action = await bad({ action: 'nope' })
  assert.match(action.message, /未知 action/)
  const dueAt = await bad({ action: 'add', goal: 'x', dueAt: 'soon' })
  assert.match(dueAt.message, /dueAt/)
})

test('get returns the full brief; list is filtered, newest first, and bounded', async () => {
  const h = harness()
  for (let i = 0; i < 25; i += 1) {
    await h.invoke({ action: 'add', goal: `目标 ${i}`, title: `标题 ${i}` }, { callId: `c${i}` })
  }
  await new Promise(resolve => setTimeout(resolve, 5))
  const added = await h.invoke({ action: 'add', goal: '第 25 条', title: '最后一条' }, { callId: 'c25' })
  const list = await h.invoke({ action: 'list' })
  assert.equal(list.total, 26)
  assert.equal(list.todos.length, 20, 'list output is bounded')
  assert.equal(list.todos[0].id, added.id, 'newest first')
  assert.equal(list.todos[0].title, '最后一条')
  assert.ok(list.todos.every(item => item.stage === 'open'))
  assert.match(list.text, /显示前 20 条/)

  await h.invoke({ action: 'complete', id: added.id })
  assert.equal((await h.invoke({ action: 'list' })).total, 25)
  assert.equal((await h.invoke({ action: 'list', stage: 'done' })).total, 1)
  assert.equal((await h.invoke({ action: 'list', stage: 'all' })).total, 26)

  const detail = await h.invoke({ action: 'get', id: added.id })
  assert.equal(detail.id, added.id)
  assert.equal(detail.todo.goal, '第 25 条')
  assert.match(detail.text, /目标/)
  assert.match(detail.text, /未选择|工作区/)
  assert.equal(detail.todo.title, '最后一条')
})

test('list stage validation and missing ids report errors', async () => {
  const h = harness()
  await assert.rejects(() => h.invoke({ action: 'list', stage: 'bogus' }), /stage/)
  await assert.rejects(() => h.invoke({ action: 'get', id: 'missing' }), /不存在/)
  await assert.rejects(() => h.invoke({ action: 'get' }), /缺少参数「id」/)
  await assert.rejects(() => h.invoke({ action: 'update', id: 'missing', goal: 'x' }), /不存在/)
  const added = await h.invoke({ action: 'add', goal: 'x' })
  await assert.rejects(() => h.invoke({ action: 'update', id: added.id }), /至少需要一项/)
  await assert.rejects(() => h.invoke({ action: 'get', id: 'x', goal: 'y' }), /不适用于 get/)
})

test('update patches fields and reports toggles report.enabled without touching other policy', async () => {
  const h = harness()
  const added = await h.invoke({ action: 'add', goal: '第一版', context: '背景', prohibitions: '别动', acceptance: '通过测试' })
  const before = (await h.call('/todos')).body.todos[0]
  const updated = await h.invoke({
    action: 'update', id: added.id, title: '新标题', goal: '新版目标', context: null,
    prohibitions: '不要改 DSH', acceptance: '测试全绿', rerunnable: true, report: false, dueAt: 1_700_000_000_000,
  })
  assert.equal(updated.action, 'update')
  const todo = (await h.call('/todos')).body.todos.find(item => item.id === added.id)
  assert.equal(todo.title, '新标题')
  assert.equal(todo.goal, '新版目标')
  assert.equal('context' in todo, false)
  assert.equal(todo.prohibitions, '不要改 DSH')
  assert.equal(todo.acceptance, '测试全绿')
  assert.equal(todo.rerunnable, true)
  assert.equal(todo.dueAt, 1_700_000_000_000)
  assert.equal(todo.policy.report.enabled, false)
  assert.equal(todo.policy.report.templateId, 'builtin:standard')
  assert.equal(todo.policy.model, before.policy.model)
  await assert.rejects(() => h.invoke({ action: 'update', id: added.id, goal: '   ' }), /goal/)
})

test('complete, drop, and reopen move stages; an active run blocks closing', async () => {
  const h = harness()
  const a = await h.invoke({ action: 'add', goal: 'a' })
  assert.equal((await h.invoke({ action: 'complete', id: a.id })).stage, 'done')
  assert.equal((await h.invoke({ action: 'reopen', id: a.id })).stage, 'open')
  assert.equal((await h.invoke({ action: 'drop', id: a.id })).stage, 'dropped')

  const b = await h.invoke({ action: 'add', goal: 'b', title: '将实施' })
  const runReply = await h.call('/todo-runs', { method: 'POST', body: { op: 'create', todoId: b.id, launch: 'direct', prompt: 'go' } })
  assert.equal(runReply.status, 200)
  await assert.rejects(() => h.invoke({ action: 'complete', id: b.id }), /进行中|active run/)
  await assert.rejects(() => h.invoke({ action: 'drop', id: b.id }), /进行中|active run/)

  const list = await h.invoke({ action: 'list' })
  const item = list.todos.find(todo => todo.id === b.id)
  assert.equal(item.runStatus, 'queued')
})

/** Open a refinement for one todo and bind it to the tool's default Session. */
async function openRefinement(h, todoId, sessionId = 's1') {
  const created = await h.call('/todo-refinements', { method: 'POST', body: { op: 'create', todoId, prompt: '请细化这个待办' } })
  assert.equal(created.status, 200, JSON.stringify(created.body))
  const bound = await h.call('/todo-refinements', {
    method: 'POST', body: { op: 'update', id: created.body.refinement.id, patch: { sessionId, threadId: `th-${todoId}`, startTurnId: 'turn-1' } },
  })
  assert.equal(bound.status, 200, JSON.stringify(bound.body))
  return bound.body.refinement
}

test('propose creates a pending brief proposal but never writes the todo', async () => {
  const h = harness()
  const added = await h.invoke({ action: 'add', goal: '旧目标', context: '旧上下文' })
  const todo = (await h.call('/todos')).body.todos[0]

  await assert.rejects(h.invoke({ action: 'propose', id: added.id, goal: '新目标' }), /细化会话/)
  await openRefinement(h, added.id)

  const out = await h.invoke({ action: 'propose', id: added.id, goal: '新目标', context: null })
  assert.equal(out.ok, true)
  assert.equal(out.action, 'propose')
  assert.equal(typeof out.proposalId, 'string')
  assert.match(out.text, /确认/)
  assert.match(out.text, /没有改变/)

  const snap = await h.call('/todos')
  assert.equal(snap.body.todos[0].goal, '旧目标', 'propose must not touch the todo')
  assert.equal(snap.body.todos[0].context, '旧上下文')
  assert.equal(snap.body.proposals.length, 1)
  const proposal = snap.body.proposals[0]
  assert.equal(proposal.status, 'pending')
  assert.equal(proposal.baseRev, todo.rev)
  assert.equal(proposal.schema, undefined)
  const byField = Object.fromEntries(proposal.changes.map(change => [change.field, change]))
  assert.equal(byField.goal.before, '旧目标')
  assert.equal(byField.goal.after, '新目标')
  assert.equal(byField.context.before, '旧上下文')
  assert.equal(byField.context.after, null)

  const decided = await h.call('/todo-proposals', { method: 'POST', body: { op: 'decide', id: proposal.id, accept: true } })
  assert.equal(decided.status, 200, JSON.stringify(decided.body))
  assert.equal(decided.body.proposal.status, 'accepted')
  assert.equal(decided.body.todo.goal, '新目标')
  assert.equal('context' in decided.body.todo, false, 'null clears an optional field')
  assert.equal(decided.body.todo.rev, todo.rev + 1)
  assert.equal(decided.body.proposal.appliedRev, decided.body.todo.rev)
  assert.match(decided.body.proposal.appliedRev === undefined ? '' : 'ok', /ok/)
})

test('propose is refused outside its refinement session or with an unknown todo', async () => {
  const h = harness()
  const added = await h.invoke({ action: 'add', goal: '一条待办' })
  await openRefinement(h, added.id, 's1')
  await assert.rejects(h.invoke({ action: 'propose', id: added.id, goal: 'x' }, { sessionId: 's2', cwd: '/ws/two' }), /细化会话/)
  await assert.rejects(h.invoke({ action: 'propose', id: 'missing', goal: 'x' }), /细化的是待办/)
  await assert.rejects(h.invoke({ action: 'propose', id: added.id }), /至少需要一项/)
})

test('a proposal is stale after the rev moved and a rejection leaves the todo unchanged', async () => {
  const h = harness()
  const added = await h.invoke({ action: 'add', goal: '原始目标' })
  await openRefinement(h, added.id)
  const first = await h.invoke({ action: 'propose', id: added.id, goal: '提案目标' })
  // Someone edits the todo while the confirmation card is still pending.
  await h.invoke({ action: 'update', id: added.id, goal: '手动改过的目标' })
  const stale = await h.call('/todo-proposals', { method: 'POST', body: { op: 'decide', id: first.proposalId, accept: true } })
  assert.equal(stale.status, 200)
  assert.equal(stale.body.stale, true)
  assert.equal(stale.body.proposal.status, 'stale')
  assert.equal((await h.call('/todos')).body.todos[0].goal, '手动改过的目标')

  const second = await h.invoke({ action: 'propose', id: added.id, context: '补上下文' })
  assert.equal(second.ok, true)
  const rejected = await h.call('/todo-proposals', { method: 'POST', body: { op: 'decide', id: second.proposalId, accept: false } })
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.proposal.status, 'rejected')
  assert.equal('context' in (await h.call('/todos')).body.todos[0], false)
})

test('propose can fill a missing workspace but never replaces one already bound', async () => {
  const h = harness()
  const added = await h.invoke({ action: 'add', goal: '无空间待办', workspace: null })
  await openRefinement(h, added.id)
  const out = await h.invoke({ action: 'propose', id: added.id, workspace: '二号工作区' })
  const snap = await h.call('/todos')
  const proposal = snap.body.proposals[0]
  assert.equal(proposal.status, 'pending')
  const change = proposal.changes[0]
  assert.equal(change.field, 'workspace')
  assert.equal(change.afterWorkspaceId, 'w2')
  assert.equal(change.afterWorkspacePath, '/ws/two')
  const decided = await h.call('/todo-proposals', { method: 'POST', body: { op: 'decide', id: out.proposalId, accept: true } })
  assert.equal(decided.body.todo.workspaceId, 'w2')
  assert.equal(decided.body.todo.workspacePath, '/ws/two')
  await assert.rejects(h.invoke({ action: 'propose', id: added.id, workspace: 'w1' }), /已经绑定工作区/)
})
