/**
 * Pure phase-two helpers: due-work planning, retry backoff and reading one
 * automatic run's turn from its Session event log.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  TODO_AUTO_CATCHUP_MS,
  TODO_AUTO_MAX_STEPS,
  analyzeTodoAutoTurn,
  autoRequestId,
  mayAutoRetry,
  planTodoAutoTick,
  todoAutoRetryDelayMs,
  todoAutoSteps,
} from '../src/todo-auto.ts'

const NOW = 1_800_000_000_000

function todo(overrides = {}) {
  return {
    id: 't1', title: 'T', goal: 'G', stage: 'open', workspaceId: 'w1', rerunnable: false,
    policy: {
      model: 'p/m', effort: '', agentPreset: '', permission: 'workspace-write',
      retry: { max: 2 }, timeoutMs: 3_600_000, unattended: { allowHighPermission: false },
      report: { enabled: true, templateId: 'builtin:standard' },
    },
    ...overrides,
  }
}
const run = (overrides = {}) => ({
  id: 'r1', todoId: 't1', trigger: 'schedule', status: 'failed', createdAt: NOW - 10,
  brief: { title: 'T', goal: 'G', workspaceId: 'w1' }, policy: todo().policy,
  ...overrides,
})
const schedule = (overrides = {}) => ({
  todoId: 't1', at: NOW, state: 'armed', createdAt: NOW - 100, updatedAt: NOW - 100, ...overrides,
})
function plan(extra = {}) {
  return planTodoAutoTick({
    now: NOW, todos: [todo()], runs: [], schedules: [schedule()],
    workspaces: ['w1'], permissions: ['read-only', 'workspace-write', 'danger-full-access'],
    ...extra,
  }).actions
}

test('retry backoff doubles from one minute and caps at fifteen', () => {
  assert.equal(todoAutoRetryDelayMs(0), 60_000)
  assert.equal(todoAutoRetryDelayMs(1), 120_000)
  assert.equal(todoAutoRetryDelayMs(2), 240_000)
  assert.equal(todoAutoRetryDelayMs(3), 480_000)
  assert.equal(todoAutoRetryDelayMs(4), 900_000)
  assert.equal(todoAutoRetryDelayMs(99), 900_000)
  assert.equal(todoAutoRetryDelayMs(-1), 60_000)
})

test('a due plan is claimed once, and the 24h boundary is inclusive', () => {
  assert.deepEqual(plan(), [{ kind: 'claim-schedule', todoId: 't1', at: NOW }])
  assert.deepEqual(plan({ now: NOW + TODO_AUTO_CATCHUP_MS }), [{ kind: 'claim-schedule', todoId: 't1', at: NOW }])
  assert.equal(plan({ now: NOW + TODO_AUTO_CATCHUP_MS + 1 })[0].kind, 'missed')
  assert.deepEqual(plan({ schedules: [schedule({ at: NOW + 1 })] }), [])
})

test('missed wins over a precondition that changed after the deadline', () => {
  const actions = plan({
    now: NOW + TODO_AUTO_CATCHUP_MS + 1,
    todos: [todo({ stage: 'done' })],
    workspaces: [],
  })
  assert.equal(actions[0].kind, 'missed')
  assert.equal(actions[0].reason.code, 'missed')
})

test('precondition failures become blocked plans with a stable code', () => {
  assert.equal(plan({ workspaces: [] })[0].kind, 'blocked')
  assert.equal(plan({ workspaces: [] })[0].reason.code, 'workspace-unavailable')
  assert.equal(plan({ todos: [todo({ workspaceId: undefined })] })[0].reason.code, 'workspace-unavailable')
  assert.equal(plan({ permissions: ['read-only'] })[0].reason.code, 'permission-unavailable')
  assert.equal(plan({ todos: [todo({ stage: 'done' })] })[0].reason.code, 'todo-not-open')

  const high = todo()
  high.policy.permission = 'danger-full-access'
  assert.equal(plan({ todos: [high] })[0].reason.code, 'high-permission-not-allowed')
  high.policy.unattended.allowHighPermission = true
  assert.equal(plan({ todos: [high] })[0].kind, 'claim-schedule')

  const auto = todo()
  auto.policy.permission = 'auto'
  auto.policy.unattended.allowHighPermission = true
  assert.equal(plan({ todos: [auto], permissions: ['workspace-write', 'auto'], autoReviewAvailable: false })[0].reason.code, 'auto-review-unavailable')
  assert.equal(plan({ todos: [auto], permissions: ['workspace-write', 'auto'], autoReviewAvailable: true })[0].kind, 'claim-schedule')

  const succeeded = run({ status: 'succeeded' })
  assert.equal(plan({ runs: [succeeded] })[0].reason.code, 'not-rerunnable')
  assert.equal(plan({ todos: [todo({ rerunnable: true })], runs: [succeeded] })[0].kind, 'claim-schedule')
})

test('a busy todo or an active automatic run in the workspace waits for a later tick', () => {
  const active = run({ id: 'a1', status: 'running', trigger: 'schedule' })
  assert.deepEqual(plan({ runs: [active] }), [], 'same todo active')
  assert.deepEqual(plan({ runs: [run({ id: 'a2', todoId: 't2', status: 'running', brief: { title: 'x', goal: 'g', workspaceId: 'w1' } })] }), [])
  // A manual run does not sit in the automatic workspace queue.
  assert.deepEqual(plan({ runs: [run({ id: 'm1', todoId: 't2', status: 'running', trigger: 'manual', brief: { title: 'x', goal: 'g', workspaceId: 'w1' } })] })[0].kind, 'claim-schedule')
})

test('different workspaces claim together; one workspace claims only its earliest plan', () => {
  const second = todo({ id: 't2', workspaceId: 'w2' })
  const later = schedule({ todoId: 't2', at: NOW + 10 })
  let actions = plan({ now: NOW + 10, todos: [todo(), second], schedules: [schedule(), later], workspaces: ['w1', 'w2'] })
  assert.deepEqual(actions.map(action => [action.kind, action.todoId]), [['claim-schedule', 't1'], ['claim-schedule', 't2']])

  const otherSame = todo({ id: 't2', workspaceId: 'w1' })
  actions = plan({ now: NOW + 10, todos: [todo(), otherSame], schedules: [schedule(), later], workspaces: ['w1', 'w2'] })
  assert.deepEqual(actions.map(action => [action.kind, action.todoId]), [['claim-schedule', 't1']])
})

test('a due retry is claimed only from the newest failed automatic run', () => {
  const failed = run({ nextRetryAt: NOW })
  assert.deepEqual(plan({ runs: [failed], schedules: [] }), [{ kind: 'claim-retry', todoId: 't1', runId: 'r1', nextRetryAt: NOW }])
  assert.deepEqual(plan({ runs: [failed], schedules: [schedule({ at: NOW + 1000 })] })[0].kind, 'claim-retry')

  const newer = run({ id: 'r2', trigger: 'manual', status: 'failed', createdAt: NOW - 1 })
  assert.equal(plan({ runs: [failed, newer], schedules: [] })[0].kind, 'stop-retry')

  const exhausted = run({ nextRetryAt: NOW, retryIndex: 2, policy: { ...todo().policy, retry: { max: 2 } } })
  assert.equal(plan({ runs: [exhausted], schedules: [] })[0].reason.code, 'retry-limit')
  assert.equal(plan({ runs: [failed], todos: [todo({ rerunnable: false })], schedules: [] })[0].kind, 'claim-retry')
})

test('mayAutoRetry accepts only the plan-named transient failure kinds on automatic runs', () => {
  for (const kind of ['error', 'dispatch', 'interrupted']) {
    assert.equal(mayAutoRetry(run({ failure: { kind, message: '' } })), true)
  }
  for (const kind of ['needs-human', 'timeout', 'cancelled', 'blocked', 'max-tokens']) {
    assert.equal(mayAutoRetry(run({ failure: { kind, message: '' } })), false)
  }
  assert.equal(mayAutoRetry(run({ trigger: 'manual', failure: { kind: 'error', message: '' } })), false)
})

function event(type, seq, data, time = NOW + seq) {
  return { type, seq, time, data }
}
function outcomeEvents(outcome = { kind: 'completed' }) {
  return [
    event('turn/start', 1, { turn: 1 }),
    event('user/message', 2, { role: 'user', content: [{ type: 'text', text: 'prompt' }], source: { kind: 'user', rpcId: 'todo-run:r1' } }),
    event('tool/call', 3, { name: 'read_file', arguments: JSON.stringify({ path: 'src/a.ts', offset: 1 }) }),
    event('assistant/message', 4, { message: { role: 'assistant', content: [{ type: 'reasoning', text: 'hmm' }, { type: 'text', text: '结论：完成' }] } }),
    event('turn/end', 5, { turn: 1, reason: outcome }),
  ]
}

test('a completed turn yields its text report, bounded steps, and times', () => {
  const analysis = analyzeTodoAutoTurn(outcomeEvents(), autoRequestId('r1'))
  assert.equal(analysis.found, true)
  assert.equal(analysis.complete, true)
  assert.equal(analysis.outcome, 'succeeded')
  assert.equal(analysis.report, '结论：完成')
  assert.equal(analysis.turnNumber, 1)
  assert.equal(analysis.startedAt, NOW + 1)
  assert.equal(analysis.endedAt, NOW + 5)
  assert.deepEqual(analysis.steps, [
    { kind: 'tool', name: 'read_file', summary: 'src/a.ts' },
    { kind: 'note', summary: '结论：完成' },
  ])
  assert.equal(analyzeTodoAutoTurn(outcomeEvents(), 'someone-else').found, false)
  assert.equal(analyzeTodoAutoTurn(outcomeEvents().slice(0, 4), autoRequestId('r1')).complete, false)
})

test('failed and cancelled turn endings map to distinct failure kinds', () => {
  const error = analyzeTodoAutoTurn(outcomeEvents({ kind: 'error', error: { message: 'boom' } }), autoRequestId('r1'))
  assert.deepEqual(error.failure, { kind: 'error', message: 'boom' })
  const aborted = analyzeTodoAutoTurn(outcomeEvents({ kind: 'aborted', reason: { kind: 'user' } }), autoRequestId('r1'))
  assert.equal(aborted.outcome, 'cancelled')
  const interrupted = analyzeTodoAutoTurn(outcomeEvents({ kind: 'aborted', reason: { kind: 'disposed' } }), autoRequestId('r1'))
  assert.equal(interrupted.failure.kind, 'interrupted')
  assert.equal(analyzeTodoAutoTurn(outcomeEvents({ kind: 'max-tokens' }), autoRequestId('r1')).failure.kind, 'max-tokens')
  assert.equal(analyzeTodoAutoTurn(outcomeEvents({ kind: 'blocked' }), autoRequestId('r1')).failure.kind, 'blocked')
})

test('step summaries are clipped and capped, and never copy the transcript', () => {
  const big = 'x'.repeat(1000)
  const events = [
    ...Array.from({ length: 30 }, (_, index) => event('tool/call', index + 1, { name: 'bash', arguments: JSON.stringify({ command: big }) })),
    event('assistant/message', 31, { message: { content: [{ type: 'text', text: 'note' }] } }),
  ]
  const steps = todoAutoSteps(events)
  assert.equal(steps.length, TODO_AUTO_MAX_STEPS)
  assert.equal(steps[0].summary.length, 200)
  assert.ok(steps[0].summary.endsWith('…'))
  assert.ok(steps.every(step => step.summary.length <= 200))
})
