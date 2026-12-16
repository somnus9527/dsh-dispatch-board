/**
 * Pure-function tests for todo prompt composition, report template snapshots,
 * run status mapping, and the panel's derived run/todo state.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_TODO_RUN_STATUSES,
  DEFAULT_REPORT_TEMPLATE_ID,
  STANDARD_REPORT_TEMPLATE,
  briefFromTodo,
  composeTodoPrompt,
  deriveTodoRunPatch,
  deriveTodoState,
  findTodoReportTemplate,
  mapTodoRunStatus,
  normalizeTodo,
  normalizeTodoRun,
  normalizeTodoSchedule,
  registerTodoReportTemplate,
  resolveTodoPolicy,
} from '../src/todo.ts'

const TEMPLATE = { ...STANDARD_REPORT_TEMPLATE }
const policy = (overrides = {}) => ({
  model: '',
  effort: '',
  permission: '',
  agentPreset: '',
  report: { enabled: true, template: TEMPLATE },
  ...overrides,
})

const todo = (overrides = {}) => ({
  v: 1,
  id: 't1',
  title: '修复登录',
  goal: '让登录恢复',
  source: { kind: 'manual' },
  createdAt: 1,
  updatedAt: 2,
  rerunnable: false,
  stage: 'open',
  policy: {
    model: '', effort: '', permission: '', agentPreset: '',
    report: { enabled: true, templateId: DEFAULT_REPORT_TEMPLATE_ID },
  },
  ...overrides,
})

test('the built-in standard template matches the agreed body and is snapshotted', () => {
  assert.equal(STANDARD_REPORT_TEMPLATE.id, 'builtin:standard')
  assert.equal(STANDARD_REPORT_TEMPLATE.name, '标准实施报告')
  assert.equal(STANDARD_REPORT_TEMPLATE.version, 1)
  for (const line of ['完成后请在最后一条消息按以下格式汇报：', '结论：完成 / 部分完成 / 阻塞', '改动：涉及的文件与要点', '验证：跑过的命令与结果', '遗留：需要我决策的事', '交接：给下一个会话的最小上下文']) {
    assert.ok(STANDARD_REPORT_TEMPLATE.body.includes(line), line)
  }
  const copy = findTodoReportTemplate('builtin:standard')
  copy.body = 'changed'
  assert.equal(findTodoReportTemplate('builtin:standard').body, STANDARD_REPORT_TEMPLATE.body, 'callers get copies')
  assert.equal(findTodoReportTemplate('missing'), undefined)
})

test('the template registry accepts a later custom template and restoring it', () => {
  const dispose = registerTodoReportTemplate({ id: 'custom:short', name: '短报告', version: 3, body: '只说结论' })
  try {
    assert.deepEqual(findTodoReportTemplate('custom:short'), { id: 'custom:short', name: '短报告', version: 3, body: '只说结论' })
    const resolved = resolveTodoPolicy(todo({ policy: { ...todo().policy, report: { enabled: true, templateId: 'custom:short' } } }).policy)
    assert.equal(resolved.report.template.id, 'custom:short')
    assert.match(composeTodoPrompt(briefFromTodo(todo()), resolved), /只说结论$/)
  } finally {
    dispose()
  }
  assert.equal(findTodoReportTemplate('custom:short'), undefined)
})

test('composeTodoPrompt includes only present brief sections and the template at the end', () => {
  const brief = {
    title: '修复登录',
    goal: '让登录恢复',
    context: '错误在 auth.ts',
    prohibitions: '不要改 DSH',
    acceptance: '测试全绿',
    workspaceId: 'w1',
    workspacePath: '/ws/one',
  }
  const prompt = composeTodoPrompt(brief, policy())
  assert.match(prompt, /^# 调度台待办：修复登录/)
  assert.match(prompt, /## 目标\n+让登录恢复/)
  assert.match(prompt, /## 关键上下文\n+错误在 auth\.ts/)
  assert.match(prompt, /## 禁止项\n+不要改 DSH/)
  assert.match(prompt, /## 验收标准\n+测试全绿/)
  assert.match(prompt, /## 工作区\n+\/ws\/one/)
  assert.ok(prompt.endsWith(STANDARD_REPORT_TEMPLATE.body), 'the template body ends the prompt')
  assert.equal(prompt.split(STANDARD_REPORT_TEMPLATE.body).length - 1, 1)

  const minimal = composeTodoPrompt({ title: '小', goal: '做' }, policy())
  assert.doesNotMatch(minimal, /关键上下文|禁止项|验收标准|工作区/)
  assert.ok(minimal.includes(STANDARD_REPORT_TEMPLATE.body))
})

test('report.enabled=false removes the template but keeps the brief', () => {
  const prompt = composeTodoPrompt(briefFromTodo(todo()), policy({ report: { enabled: false, template: TEMPLATE } }))
  assert.match(prompt, /## 目标\n+让登录恢复/)
  assert.equal(prompt.includes(STANDARD_REPORT_TEMPLATE.body), false)
  assert.doesNotMatch(prompt, /实施报告/)
})

test('the prompt uses the template snapshot carried in the run policy, not the registry', () => {
  const custom = { id: 'custom:x', name: 'X', version: 9, body: '旧的模板正文' }
  const prompt = composeTodoPrompt({ title: 't', goal: 'g' }, policy({ report: { enabled: true, template: custom } }))
  assert.ok(prompt.endsWith('旧的模板正文'))
  assert.equal(prompt.includes(STANDARD_REPORT_TEMPLATE.body), false)
})

test('resolveTodoPolicy snapshots the template and keeps the todo defaults verbatim', () => {
  const source = {
    model: 'p/m', effort: 'high', permission: 'workspace-write', agentPreset: 'standard',
    report: { enabled: true, templateId: 'builtin:standard' },
  }
  const resolved = resolveTodoPolicy(source)
  assert.equal(resolved.model, 'p/m')
  assert.equal(resolved.effort, 'high')
  assert.equal(resolved.permission, 'workspace-write')
  assert.equal(resolved.agentPreset, 'standard')
  assert.equal(resolved.report.template.id, 'builtin:standard')
  assert.equal(resolved.report.template.version, 1)
  assert.equal(resolved.report.enabled, true)
  assert.notEqual(resolved.report.template, STANDARD_REPORT_TEMPLATE, 'snapshot is a copy')
  const unknown = resolveTodoPolicy({ ...source, report: { enabled: true, templateId: 'gone' } })
  assert.equal(unknown.report.template, null)
  assert.equal(ACTIVE_TODO_RUN_STATUSES.has('queued'), true)
  assert.equal(ACTIVE_TODO_RUN_STATUSES.has('succeeded'), false)
})

test('turn status maps to run status including needs-input and stopped', () => {
  assert.equal(mapTodoRunStatus('queued'), 'queued')
  assert.equal(mapTodoRunStatus('running'), 'running')
  assert.equal(mapTodoRunStatus('needs-input'), 'needs-input')
  assert.equal(mapTodoRunStatus('done'), 'succeeded')
  assert.equal(mapTodoRunStatus('failed'), 'failed')
  assert.equal(mapTodoRunStatus('stopped'), 'cancelled')
})

const run = (overrides = {}) => ({
  v: 1,
  id: 'r1',
  todoId: 't1',
  trigger: 'manual',
  launch: 'direct',
  createdAt: 100,
  status: 'queued',
  threadId: 'th1',
  startTurnId: 'turn1',
  brief: { title: 't', goal: 'g' },
  policy: policy(),
  prompt: 'p',
  ...overrides,
})

test('a queued run moves to running, then succeeds with its report and endedAt', () => {
  const queued = run()
  const running = deriveTodoRunPatch(queued, {
    status: 'running',
    sessionId: 's1',
    turns: [{ id: 'turn1', status: 'running', startedAt: 120, createdAt: 110 }],
  })
  assert.deepEqual(running, { status: 'running', sessionId: 's1', startedAt: 120 })
  const afterRunning = { ...queued, ...running }
  const done = deriveTodoRunPatch(afterRunning, {
    status: 'done',
    sessionId: 's1',
    turns: [{ id: 'turn1', status: 'done', report: '最终报告', startedAt: 120, endedAt: 300, createdAt: 110 }],
  })
  assert.deepEqual(done, { status: 'succeeded', report: '最终报告', endedAt: 300 })
  const afterDone = { ...afterRunning, ...done }
  assert.equal(deriveTodoRunPatch(afterDone, {
    status: 'done',
    sessionId: 's1',
    turns: [{ id: 'turn1', status: 'done', report: '最终报告', startedAt: 120, endedAt: 300, createdAt: 110 }],
  }), null, 'no diff, no write')
})

test('failed runs record the failure reason and cancel maps to cancelled', () => {
  const started = run({ status: 'running', sessionId: 's1', startedAt: 120 })
  const failed = deriveTodoRunPatch(started, {
    status: 'failed',
    turns: [{ id: 'turn1', status: 'failed', error: 'boom', endReason: 'error', endedAt: 200 }],
  })
  assert.equal(failed.status, 'failed')
  assert.deepEqual(failed.failure, { kind: 'error', message: 'boom' })
  assert.equal(failed.endedAt, 200)

  const next = { ...started, ...failed }
  const stopped = deriveTodoRunPatch(next, {
    status: 'stopped',
    turns: [{ id: 'turn1', status: 'stopped', endReason: 'aborted', endedAt: 220, report: '半截' }],
  })
  assert.equal(stopped.status, 'cancelled')
  assert.equal(stopped.failure, null)
  assert.equal(stopped.report, '半截')
  assert.equal(stopped.endedAt, 220)
})

test('needs-input is an active run state and a later continuation refreshes the same run', () => {
  const waiting = run({ status: 'needs-input', sessionId: 's1', startedAt: 120, endedAt: 300, report: 'old' })
  const resumed = deriveTodoRunPatch(waiting, {
    status: 'running',
    turns: [{ id: 'turn1', status: 'done', report: 'old', endedAt: 300 }, { id: 'turn2', status: 'running' }],
  })
  assert.equal(resumed.status, 'running')
  assert.equal(resumed.endedAt, null)
  const doneAgain = deriveTodoRunPatch({ ...waiting, ...resumed }, {
    status: 'done',
    turns: [
      { id: 'turn1', status: 'done', report: 'old', endedAt: 300 },
      { id: 'turn2', status: 'done', report: 'new', endedAt: 500 },
    ],
  })
  assert.equal(doneAgain.report, 'new')
  assert.equal(doneAgain.endedAt, 500)
})

test('a failed turn keeps an earlier report snapshot', () => {
  const previous = run({ status: 'running', report: '之前的答复', sessionId: 's1', startedAt: 120 })
  const patch = deriveTodoRunPatch(previous, {
    status: 'failed',
    turns: [
      { id: 'turn1', status: 'done', report: '之前的答复', endedAt: 300 },
      { id: 'turn2', status: 'failed', error: 'later error', endReason: 'error', endedAt: 400 },
    ],
  })
  assert.equal(patch.status, 'failed')
  assert.equal('report' in patch, false, 'the existing report survives')
  assert.equal(patch.failure.message, 'later error')
})

test('deriveTodoState combines stage and runs as the card requires', () => {
  const t = todo()
  assert.equal(deriveTodoState(t, []).state, 'idle')
  assert.equal(deriveTodoState(t, [run({ status: 'running' })]).state, 'running')
  assert.equal(deriveTodoState(t, [run({ status: 'needs-input' })]).state, 'waiting')
  assert.equal(deriveTodoState(t, [run({ status: 'failed' })]).state, 'failed')
  assert.equal(deriveTodoState(t, [run({ status: 'succeeded' })]).state, 'implemented')
  assert.equal(deriveTodoState(t, [run({ status: 'cancelled' })]).state, 'cancelled')
  assert.equal(deriveTodoState({ ...t, stage: 'done' }, [run({ status: 'running' })]).state, 'done')
  assert.equal(deriveTodoState({ ...t, stage: 'dropped' }, []).state, 'dropped')
  const succeeded = deriveTodoState(t, [run({ status: 'succeeded' }), run({ id: 'r2', status: 'failed', createdAt: 200 })])
  assert.equal(succeeded.state, 'failed', 'the latest run wins over an older success when open')
  const active = deriveTodoState(t, [run({ status: 'succeeded' }), run({ id: 'r2', status: 'queued', createdAt: 200 })])
  assert.equal(active.state, 'running')
  assert.equal(active.activeRun.id, 'r2')
})

test('normalizers fill defaults, keep unknown fields, and drop invalid records', () => {
  const normalized = normalizeTodo({ id: 'x', goal: '  g  ', stage: 'weird', policy: {}, extra: 1 })
  assert.equal(normalized.goal, 'g')
  assert.equal(normalized.title, 'g')
  assert.equal(normalized.stage, 'open')
  assert.equal(normalized.policy.report.enabled, true)
  assert.equal(normalized.policy.report.templateId, 'builtin:standard')
  assert.equal(normalized.extra, 1)
  assert.equal(normalizeTodo({ id: 'x' }), undefined)
  assert.equal(normalizeTodo({ goal: 'g' }), undefined)

  const runValue = normalizeTodoRun({ id: 'r', todoId: 't', policy: {}, brief: { title: 't', goal: 'g' }, sentinel: true })
  assert.equal(runValue.status, 'queued')
  assert.equal(runValue.launch, 'direct')
  assert.equal(runValue.policy.report.template, null)
  assert.equal(runValue.sentinel, true)
  assert.equal(normalizeTodoRun({ id: 'r' }), undefined)
})


test('phase-two policy, schedule and run fields normalize with safe defaults', () => {
  const normalized = normalizeTodo({ id: 'x', goal: 'g' })
  assert.deepEqual(normalized.policy.retry, { max: 0 })
  assert.equal(normalized.policy.timeoutMs, 3_600_000)
  assert.deepEqual(normalized.policy.unattended, { allowHighPermission: false })
  const custom = normalizeTodo({ id: 'x', goal: 'g', policy: { retry: { max: 999 }, timeoutMs: 5, unattended: { allowHighPermission: true } } })
  assert.deepEqual(custom.policy.retry, { max: 20 })
  assert.equal(custom.policy.timeoutMs, 3_600_000, 'out-of-range timeout falls back')
  assert.deepEqual(custom.policy.unattended, { allowHighPermission: true })

  const run = normalizeTodoRun({
    id: 'r', todoId: 't', trigger: 'retry', scheduledFor: 11, retryOf: 'r0', retryIndex: 2,
    nextRetryAt: 22, steps: [{ kind: 'tool', name: 'bash', summary: 'x'.repeat(300) }, { kind: 'bogus', summary: 'no' }],
  })
  assert.equal(run.trigger, 'retry')
  assert.equal(run.scheduledFor, 11)
  assert.equal(run.retryOf, 'r0')
  assert.equal(run.retryIndex, 2)
  assert.equal(run.nextRetryAt, 22)
  assert.deepEqual(run.steps, [{ kind: 'tool', name: 'bash', summary: 'x'.repeat(200) }])
  assert.equal(normalizeTodoRun({ id: 'r', todoId: 't', trigger: 'weird' }).trigger, 'manual')

  const schedule = normalizeTodoSchedule({ todoId: 't', at: 123, state: 'armed', createdAt: 1, updatedAt: 2 })
  assert.equal(schedule.state, 'armed')
  assert.equal(schedule.createdAt, 1)
  assert.equal(normalizeTodoSchedule({ todoId: 't', at: 123, state: 'nope' }), undefined)
  assert.equal(normalizeTodoSchedule({ todoId: 't', at: 'soon', state: 'armed' }), undefined)
})
