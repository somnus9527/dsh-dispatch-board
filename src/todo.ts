/**
 * Pure todo helpers shared by the board and the node tests: the report
 * template registry, prompt composition, status mapping, and run derivation.
 *
 * No React and no runtime imports here: Node 24 strips these types directly,
 * so a test imports this module as the bundle does.
 */

export type TodoStage = 'open' | 'done' | 'dropped'
export type TodoRunStatus = 'queued' | 'running' | 'needs-input' | 'succeeded' | 'failed' | 'cancelled'
export type TodoDerivedState = 'done' | 'dropped' | 'running' | 'waiting' | 'failed' | 'implemented' | 'cancelled' | 'idle'

export interface TodoSource {
  kind: 'session' | 'manual' | 'im'
  sessionId?: string
  workspaceId?: string
  channel?: string
  chatId?: string
  messageId?: string
  senderId?: string
}

export interface TodoPolicy {
  model: string
  effort: string
  permission: string
  agentPreset: string
  report: { enabled: boolean; templateId: string }
  /** Reserved; not read or written in phase one. */
  schedule?: unknown
  retry?: unknown
  notify?: unknown
  approval?: unknown
}

export interface Todo {
  v: 1
  id: string
  title: string
  goal: string
  context?: string
  prohibitions?: string
  acceptance?: string
  workspaceId?: string
  workspacePath?: string
  source: TodoSource
  createdAt: number
  updatedAt: number
  dueAt?: number
  rerunnable: boolean
  stage: TodoStage
  policy: TodoPolicy
}

export interface TodoBriefSnapshot {
  title: string
  goal: string
  context?: string
  prohibitions?: string
  acceptance?: string
  workspaceId?: string
  workspacePath?: string
}

export interface TodoReportTemplate {
  id: string
  name: string
  version: number
  body: string
}

export interface ResolvedTodoPolicy {
  model: string
  effort: string
  permission: string
  agentPreset: string
  report: { enabled: boolean; template: TodoReportTemplate | null }
}

export interface TodoFailure {
  kind: string
  message: string
}

export interface TodoRun {
  v: 1
  id: string
  todoId: string
  trigger: string
  launch: 'direct' | 'composer'
  createdAt: number
  status: TodoRunStatus
  threadId?: string
  startTurnId?: string
  sessionId?: string
  brief: TodoBriefSnapshot
  policy: ResolvedTodoPolicy
  prompt: string
  report?: string
  failure?: TodoFailure
  startedAt?: number
  endedAt?: number
}

export const TODO_STAGES: readonly TodoStage[] = ['open', 'done', 'dropped']
export const TODO_RUN_STATUSES: readonly TodoRunStatus[] = ['queued', 'running', 'needs-input', 'succeeded', 'failed', 'cancelled']
export const ACTIVE_TODO_RUN_STATUSES: ReadonlySet<TodoRunStatus> = new Set(['queued', 'running', 'needs-input'] as TodoRunStatus[])
export const DEFAULT_REPORT_TEMPLATE_ID = 'builtin:standard'
export const MAX_TODO_TITLE = 72
export const TODO_LIST_LIMIT = 20

/** The built-in standard report template (plan §7.3). */
export const STANDARD_REPORT_TEMPLATE: TodoReportTemplate = {
  id: 'builtin:standard',
  name: '标准实施报告',
  version: 1,
  body: [
    '完成后请在最后一条消息按以下格式汇报：',
    '结论：完成 / 部分完成 / 阻塞',
    '改动：涉及的文件与要点',
    '验证：跑过的命令与结果',
    '遗留：需要我决策的事',
    '交接：给下一个会话的最小上下文（目标、约束、已确认决策、关键文件、下一步）',
  ].join('\n'),
}

/**
 * The report-template registry.
 *
 * Todo stores only `templateId`; a run snapshots the whole template. Adding a
 * custom template later means adding to this registry (or a same-shaped source)
 * without changing Todo/TodoRun records.
 */
const reportTemplates = new Map<string, TodoReportTemplate>([
  [STANDARD_REPORT_TEMPLATE.id, STANDARD_REPORT_TEMPLATE],
])

/** Look up one template by id; returns a fresh snapshot copy. */
export function findTodoReportTemplate(id: string): TodoReportTemplate | undefined {
  const template = reportTemplates.get(id)
  return template === undefined ? undefined : { ...template }
}

/** All templates, in registration order; copies so callers cannot mutate the registry. */
export function listTodoReportTemplates(): TodoReportTemplate[] {
  return [...reportTemplates.values()].map(template => ({ ...template }))
}

/** Register or replace a template. Returns a disposer that restores the previous entry. */
export function registerTodoReportTemplate(template: TodoReportTemplate): () => void {
  const previous = reportTemplates.get(template.id)
  reportTemplates.set(template.id, { ...template })
  return () => {
    if (previous === undefined) reportTemplates.delete(template.id)
    else reportTemplates.set(template.id, previous)
  }
}

function todoText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

/** First non-empty line of a goal, clipped for the card title. */
export function deriveTodoTitle(goal: string): string {
  const line = goal.split(/\r?\n/).map(part => part.trim()).find(part => part.length > 0) ?? goal.trim()
  return line.length > MAX_TODO_TITLE ? `${line.slice(0, MAX_TODO_TITLE)}…` : line
}

/** Normalize one policy document the Host returned. */
export function normalizeTodoPolicy(raw: any): TodoPolicy {
  const out: any = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
  for (const field of ['model', 'effort', 'permission', 'agentPreset']) {
    out[field] = typeof out[field] === 'string' ? out[field] : ''
  }
  const report = out.report !== null && typeof out.report === 'object' && !Array.isArray(out.report)
    ? { ...out.report }
    : {}
  report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true
  report.templateId = typeof report.templateId === 'string' && report.templateId.length > 0
    ? report.templateId
    : DEFAULT_REPORT_TEMPLATE_ID
  out.report = report
  return out as TodoPolicy
}

/** Normalize one stored todo from a Host snapshot; invalid records are dropped. */
export function normalizeTodo(raw: any): Todo | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.goal !== 'string' || raw.goal.trim().length === 0) return undefined
  const goal = raw.goal.trim()
  const out: any = { ...raw }
  out.v = 1
  out.id = raw.id
  out.goal = goal
  out.title = todoText(raw.title) ?? deriveTodoTitle(goal)
  out.source = raw.source !== null && typeof raw.source === 'object' ? { ...raw.source, kind: ['session', 'manual', 'im'].includes(raw.source.kind) ? raw.source.kind : 'manual' } : { kind: 'manual' }
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  out.rerunnable = raw.rerunnable === true
  out.stage = TODO_STAGES.includes(raw.stage) ? raw.stage : 'open'
  out.policy = normalizeTodoPolicy(raw.policy)
  for (const field of ['context', 'prohibitions', 'acceptance']) {
    if (todoText(raw[field]) === undefined) delete out[field]
    else out[field] = raw[field].trim()
  }
  for (const field of ['workspaceId', 'workspacePath']) {
    if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field]
  }
  if (!(typeof raw.dueAt === 'number' && Number.isFinite(raw.dueAt))) delete out.dueAt
  return out as Todo
}

/** Normalize the policy snapshot of one run. */
export function normalizeResolvedPolicy(raw: any): ResolvedTodoPolicy {
  const out: any = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
  for (const field of ['model', 'effort', 'permission', 'agentPreset']) {
    out[field] = typeof out[field] === 'string' ? out[field] : ''
  }
  const report = out.report !== null && typeof out.report === 'object' ? { ...out.report } : {}
  report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true
  report.template = report.template !== null && typeof report.template === 'object' ? { ...report.template } : null
  out.report = report
  return out as ResolvedTodoPolicy
}

/** Normalize one stored run from a Host snapshot. */
export function normalizeTodoRun(raw: any): TodoRun | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  const out: any = { ...raw }
  out.v = 1
  out.id = raw.id
  out.todoId = raw.todoId
  out.trigger = typeof raw.trigger === 'string' && raw.trigger.length > 0 ? raw.trigger : 'manual'
  out.launch = raw.launch === 'composer' ? 'composer' : 'direct'
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.status = TODO_RUN_STATUSES.includes(raw.status) ? raw.status : 'queued'
  for (const field of ['threadId', 'startTurnId', 'sessionId']) {
    if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field]
  }
  out.brief = raw.brief !== null && typeof raw.brief === 'object' && !Array.isArray(raw.brief)
    ? {
      title: typeof raw.brief.title === 'string' ? raw.brief.title : '',
      goal: typeof raw.brief.goal === 'string' ? raw.brief.goal : '',
      ...['context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath'].reduce((acc: any, field) => {
        if (typeof raw.brief[field] === 'string' && raw.brief[field].length > 0) acc[field] = raw.brief[field]
        return acc
      }, {}),
    }
    : { title: '', goal: '' }
  out.policy = normalizeResolvedPolicy(raw.policy)
  out.prompt = typeof raw.prompt === 'string' ? raw.prompt : ''
  if (typeof raw.report === 'string') out.report = raw.report
  else delete out.report
  if (raw.failure !== null && typeof raw.failure === 'object') {
    out.failure = {
      kind: typeof raw.failure.kind === 'string' ? raw.failure.kind : 'failed',
      message: typeof raw.failure.message === 'string' ? raw.failure.message : '',
    }
  } else {
    delete out.failure
  }
  for (const field of ['startedAt', 'endedAt']) {
    if (!(typeof raw[field] === 'number' && Number.isFinite(raw[field]))) delete out[field]
  }
  return out as TodoRun
}

/** Resolve a Todo's default policy into the run snapshot, including the template body. */
export function resolveTodoPolicy(policy: TodoPolicy): ResolvedTodoPolicy {
  return {
    model: policy.model,
    effort: policy.effort,
    permission: policy.permission,
    agentPreset: policy.agentPreset,
    report: {
      enabled: policy.report.enabled,
      template: findTodoReportTemplate(policy.report.templateId) ?? null,
    },
  }
}

/** The brief snapshot of a Todo at launch time (no source / stage / timestamps). */
export function briefFromTodo(todo: Todo): TodoBriefSnapshot {
  return {
    title: todo.title,
    goal: todo.goal,
    ...(todo.context === undefined ? {} : { context: todo.context }),
    ...(todo.prohibitions === undefined ? {} : { prohibitions: todo.prohibitions }),
    ...(todo.acceptance === undefined ? {} : { acceptance: todo.acceptance }),
    ...(todo.workspaceId === undefined ? {} : { workspaceId: todo.workspaceId }),
    ...(todo.workspacePath === undefined ? {} : { workspacePath: todo.workspacePath }),
  }
}

/**
 * Compose the prompt one todo run sends.
 *
 * This is a separate entry from the ordinary dispatch prompt: it wraps the
 * brief in a fixed envelope and appends the snapshot template body when the
 * report is enabled. Ordinary dispatches never call this.
 */
export function composeTodoPrompt(brief: TodoBriefSnapshot, policy: ResolvedTodoPolicy): string {
  const sections: string[] = [`# 调度台待办：${brief.title}`, '## 目标', brief.goal]
  if (typeof brief.context === 'string' && brief.context.length > 0) sections.push('## 关键上下文', brief.context)
  if (typeof brief.prohibitions === 'string' && brief.prohibitions.length > 0) sections.push('## 禁止项', brief.prohibitions)
  if (typeof brief.acceptance === 'string' && brief.acceptance.length > 0) sections.push('## 验收标准', brief.acceptance)
  if (typeof brief.workspacePath === 'string' && brief.workspacePath.length > 0) sections.push('## 工作区', brief.workspacePath)
  let prompt = sections.join('\n\n')
  if (policy.report.enabled && policy.report.template !== null) {
    prompt += `\n\n## 实施报告\n${policy.report.template.body}`
  }
  return prompt
}

/** Map the panel's turn status to a run status (plan §3.2). */
export function mapTodoRunStatus(status: string): TodoRunStatus {
  switch (status) {
    case 'queued': return 'queued'
    case 'running': return 'running'
    case 'needs-input': return 'needs-input'
    case 'done': return 'succeeded'
    case 'failed': return 'failed'
    case 'stopped': return 'cancelled'
    default: return 'failed'
  }
}

/** The subset of a Thread/Turn the run derivation reads. */
export interface TodoRunSyncTurn {
  id: string
  status: string
  report?: string
  error?: string
  endReason?: string
  startedAt?: number
  endedAt?: number
  createdAt?: number
}

export interface TodoRunSyncState {
  /** The thread's displayed status: queued / running / needs-input / done / failed / stopped. */
  status: string
  sessionId?: string
  turns: TodoRunSyncTurn[]
}

/**
 * Derive the run patch from its thread's current state.
 *
 * Returns only fields that differ, or null. `report` is the latest non-empty
 * reply snapshot in the thread; a failure keeps an existing report. The patch
 * uses null for fields that should be cleared (endedAt while active, failure
 * after recovery).
 */
export function deriveTodoRunPatch(run: TodoRun, state: TodoRunSyncState): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {}
  const status = mapTodoRunStatus(state.status)
  if (status !== run.status) patch.status = status
  if (typeof state.sessionId === 'string' && state.sessionId.length > 0 && state.sessionId !== run.sessionId) {
    patch.sessionId = state.sessionId
  }
  const turns = state.turns
  const start = turns.find(turn => turn.id === run.startTurnId) ?? turns[0]
  if (run.startedAt === undefined && start !== undefined) {
    const startedAt = start.startedAt ?? start.createdAt
    if (typeof startedAt === 'number' && Number.isFinite(startedAt)) patch.startedAt = startedAt
  }
  const latest = turns[turns.length - 1]
  if (latest !== undefined) {
    for (let index = turns.length - 1; index >= 0; index -= 1) {
      const report = turns[index]?.report
      if (typeof report === 'string' && report.length > 0) {
        if (report !== run.report) patch.report = report
        break
      }
    }
    if (status === 'failed') {
      const failure: TodoFailure = {
        kind: typeof latest.endReason === 'string' && latest.endReason.length > 0 ? latest.endReason : 'failed',
        message: typeof latest.error === 'string' ? latest.error : '',
      }
      if (run.failure === undefined || run.failure.kind !== failure.kind || run.failure.message !== failure.message) {
        patch.failure = failure
      }
    } else if (run.failure !== undefined) {
      patch.failure = null
    }
  }
  const terminal = status === 'succeeded' || status === 'failed' || status === 'cancelled'
  if (terminal) {
    const endedAt = latest?.endedAt ?? run.endedAt ?? Date.now()
    if (run.endedAt !== endedAt) patch.endedAt = endedAt
  } else if (run.endedAt !== undefined) {
    patch.endedAt = null
  }
  return Object.keys(patch).length === 0 ? null : patch
}

/** Derived card state of one Todo from its immutable stage and its run history. */
export function deriveTodoState(todo: Todo, runs: readonly TodoRun[]): {
  state: TodoDerivedState
  latestRun?: TodoRun
  activeRun?: TodoRun
} {
  const own = runs.filter(run => run.todoId === todo.id).slice().sort((a, b) => b.createdAt - a.createdAt)
  const latestRun = own[0]
  const activeRun = own.find(run => ACTIVE_TODO_RUN_STATUSES.has(run.status))
  if (todo.stage === 'done') return { state: 'done', ...(latestRun === undefined ? {} : { latestRun }), ...(activeRun === undefined ? {} : { activeRun }) }
  if (todo.stage === 'dropped') return { state: 'dropped', ...(latestRun === undefined ? {} : { latestRun }), ...(activeRun === undefined ? {} : { activeRun }) }
  if (activeRun !== undefined) {
    return {
      state: activeRun.status === 'needs-input' ? 'waiting' : 'running',
      latestRun,
      activeRun,
    }
  }
  if (latestRun !== undefined && latestRun.status === 'failed') return { state: 'failed', latestRun }
  if (own.some(run => run.status === 'succeeded')) return { state: 'implemented', ...(latestRun === undefined ? {} : { latestRun }) }
  if (latestRun !== undefined && latestRun.status === 'cancelled') return { state: 'cancelled', latestRun }
  return latestRun === undefined ? { state: 'idle' } : { state: 'idle', latestRun }
}

/** Whether a Todo carries a workspace and can therefore be implemented. */
export function todoReady(todo: Todo): boolean {
  return typeof todo.workspaceId === 'string' && todo.workspaceId.length > 0
}
