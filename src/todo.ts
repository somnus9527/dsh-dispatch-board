/**
 * Pure todo helpers shared by the board and the node tests: the report
 * template registry, prompt composition, status mapping, and run derivation.
 *
 * No React and no runtime imports here. Tests and the client bundle read this
 * TypeScript source; the Host entry imports the generated host/todo.js copy
 * (node scripts/build-host.mjs) because Node refuses to strip types inside
 * node_modules, where a normal plugin install lives.
 */

export type TodoStage = 'open' | 'done' | 'dropped'
export type TodoRunStatus = 'queued' | 'running' | 'needs-input' | 'succeeded' | 'failed' | 'cancelled'
export type TodoDerivedState = 'done' | 'dropped' | 'running' | 'waiting' | 'failed' | 'implemented' | 'cancelled' | 'idle'
export type TodoRunTrigger = 'manual' | 'schedule' | 'retry'
export type TodoScheduleState = 'armed' | 'blocked' | 'fired' | 'missed' | 'cancelled'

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
  /** Failure retries for automatic runs (0 means never retry). */
  retry: { max: number }
  /** Timeout of one automatic run in milliseconds. */
  timeoutMs: number
  /** Explicit opt-in for the two high-permission presets. */
  unattended: { allowHighPermission: boolean }
  /** Reserved; scheduling state lives outside the editable policy. */
  schedule?: unknown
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
  /** Monotonic fixture for confirm-time CAS; older records read as 0. */
  rev: number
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
  retry: { max: number }
  timeoutMs: number
  unattended: { allowHighPermission: boolean }
  report: { enabled: boolean; template: TodoReportTemplate | null }
}

/** One bounded excerpt kept beside an automatic run. */
export interface TodoRunStep {
  kind: 'tool' | 'note'
  name?: string
  summary: string
}

/** One durable one-shot schedule (one per todo at most). */
export interface TodoSchedule {
  v: 1
  todoId: string
  at: number
  state: TodoScheduleState
  createdAt: number
  updatedAt: number
  firedAt?: number
  runId?: string
  reason?: { code: string; message: string }
}

export interface TodoFailure {
  kind: string
  message: string
}

export interface TodoRun {
  v: 1
  id: string
  todoId: string
  trigger: TodoRunTrigger
  launch: 'direct' | 'composer' | 'refine'
  /** Present when this implementation continues a refinement session. */
  refinementId?: string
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
  scheduledFor?: number
  retryOf?: string
  retryIndex?: number
  nextRetryAt?: number
  steps?: TodoRunStep[]
}

/** One read-only refinement conversation; it is not an implementation run. */
export type TodoRefinementStatus = 'active' | 'converted' | 'failed' | 'closed'

export interface TodoRefinement {
  v: 1
  id: string
  todoId: string
  createdAt: number
  updatedAt: number
  status: TodoRefinementStatus
  brief: TodoBriefSnapshot
  baseRev: number
  prompt: string
  threadId?: string
  sessionId?: string
  startTurnId?: string
  /** The implementation run this refinement was converted into. */
  runId?: string
  error?: string
}

/** Fields a refinement proposal may change. Policy fields are never writable here. */
export type TodoProposalField = 'title' | 'goal' | 'context' | 'prohibitions' | 'acceptance' | 'workspace'

export interface TodoProposalChange {
  field: TodoProposalField
  /** Human-readable current value; null means the field is empty. */
  before: string | null
  /** Human-readable proposed value; null clears an optional text field. */
  after: string | null
  /** Present only for `workspace`: the registered workspace to bind. */
  afterWorkspaceId?: string
  afterWorkspacePath?: string
}

export type TodoProposalStatus = 'pending' | 'accepted' | 'rejected' | 'superseded' | 'stale'

export interface TodoProposal {
  v: 1
  id: string
  todoId: string
  refinementId: string
  sessionId?: string
  baseRev: number
  createdAt: number
  updatedAt: number
  status: TodoProposalStatus
  changes: TodoProposalChange[]
  summary?: string
  decidedAt?: number
  appliedRev?: number
  error?: string
}

export const TODO_STAGES: readonly TodoStage[] = ['open', 'done', 'dropped']
export const TODO_RUN_STATUSES: readonly TodoRunStatus[] = ['queued', 'running', 'needs-input', 'succeeded', 'failed', 'cancelled']
export const TODO_SCHEDULE_STATES: readonly TodoScheduleState[] = ['armed', 'blocked', 'fired', 'missed', 'cancelled']
export const ACTIVE_TODO_RUN_STATUSES: ReadonlySet<TodoRunStatus> = new Set(['queued', 'running', 'needs-input'] as TodoRunStatus[])
export const DEFAULT_REPORT_TEMPLATE_ID = 'builtin:standard'
export const MAX_TODO_TITLE = 72
export const TODO_LIST_LIMIT = 20
export const TODO_DEFAULT_TIMEOUT_MS = 60 * 60 * 1000
export const TODO_MIN_TIMEOUT_MS = 1000
export const TODO_MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000
export const TODO_RETRY_MAX_LIMIT = 20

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
  normalizePolicyExtras(out)
  return out as TodoPolicy
}

/** Fill the phase-two policy defaults on an already-cloned policy object. */
function normalizePolicyExtras(out: any): void {
  const retry = out.retry !== null && typeof out.retry === 'object' && !Array.isArray(out.retry) ? out.retry : {}
  out.retry = {
    max: Number.isInteger(retry.max) && retry.max >= 0 ? Math.min(retry.max, TODO_RETRY_MAX_LIMIT) : 0,
  }
  out.timeoutMs = Number.isInteger(out.timeoutMs)
    && out.timeoutMs >= TODO_MIN_TIMEOUT_MS && out.timeoutMs <= TODO_MAX_TIMEOUT_MS
    ? out.timeoutMs
    : TODO_DEFAULT_TIMEOUT_MS
  const unattended = out.unattended !== null && typeof out.unattended === 'object' && !Array.isArray(out.unattended)
    ? out.unattended
    : {}
  out.unattended = { allowHighPermission: unattended.allowHighPermission === true }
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
  out.rev = Number.isInteger(raw.rev) && raw.rev >= 0 ? raw.rev : 0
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
  normalizePolicyExtras(out)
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
  out.trigger = raw.trigger === 'schedule' || raw.trigger === 'retry' ? raw.trigger : 'manual'
  out.launch = raw.launch === 'composer' ? 'composer' : (raw.launch === 'refine' ? 'refine' : 'direct')
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.status = TODO_RUN_STATUSES.includes(raw.status) ? raw.status : 'queued'
  for (const field of ['threadId', 'startTurnId', 'sessionId', 'refinementId']) {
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
  for (const field of ['startedAt', 'endedAt', 'scheduledFor', 'nextRetryAt']) {
    if (!(typeof raw[field] === 'number' && Number.isFinite(raw[field]))) delete out[field]
  }
  if (!(Number.isInteger(raw.retryIndex) && raw.retryIndex >= 0)) delete out.retryIndex
  if (typeof raw.retryOf !== 'string' || raw.retryOf.length === 0) delete out.retryOf
  if (Array.isArray(raw.steps)) {
    const steps: TodoRunStep[] = []
    for (const item of raw.steps.slice(0, 20)) {
      if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
      if (typeof item.summary !== 'string') continue
      const kind = item.kind === 'note' ? 'note' : item.kind === 'tool' ? 'tool' : undefined
      if (kind === undefined) continue
      steps.push({
        kind,
        ...(typeof item.name === 'string' && item.name.length > 0 ? { name: item.name } : {}),
        summary: item.summary.slice(0, 200),
      })
    }
    out.steps = steps
  } else {
    delete out.steps
  }
  return out as TodoRun
}

/** Normalize one schedule snapshot; malformed records are ignored. */
export function normalizeTodoSchedule(raw: any): TodoSchedule | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return undefined
  if (!TODO_SCHEDULE_STATES.includes(raw.state)) return undefined
  const out: any = { ...raw, v: 1, todoId: raw.todoId, at: raw.at, state: raw.state }
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  if (!(typeof raw.firedAt === 'number' && Number.isFinite(raw.firedAt))) delete out.firedAt
  if (typeof raw.runId !== 'string' || raw.runId.length === 0) delete out.runId
  if (raw.reason !== null && typeof raw.reason === 'object' && !Array.isArray(raw.reason)
    && typeof raw.reason.code === 'string' && typeof raw.reason.message === 'string') {
    out.reason = { code: raw.reason.code, message: raw.reason.message }
  } else {
    delete out.reason
  }
  return out as TodoSchedule
}

/** Resolve a Todo's default policy into the run snapshot, including the template body. */
export function resolveTodoPolicy(policy: TodoPolicy): ResolvedTodoPolicy {
  const normalized = normalizeTodoPolicy(policy)
  return {
    model: normalized.model,
    effort: normalized.effort,
    permission: normalized.permission,
    agentPreset: normalized.agentPreset,
    retry: { max: normalized.retry.max },
    timeoutMs: normalized.timeoutMs,
    unattended: { allowHighPermission: normalized.unattended.allowHighPermission },
    report: {
      enabled: normalized.report.enabled,
      template: findTodoReportTemplate(normalized.report.templateId) ?? null,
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

/** Normalize a stored refinement record; invalid rows are dropped. */
export function normalizeTodoRefinement(raw: any): TodoRefinement | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  const out: any = { ...raw, v: 1, id: raw.id, todoId: raw.todoId }
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  out.status = ['active', 'converted', 'failed', 'closed'].includes(raw.status) ? raw.status : 'active'
  const brief = raw.brief !== null && typeof raw.brief === 'object' && !Array.isArray(raw.brief) ? raw.brief : {}
  out.brief = {
    title: typeof brief.title === 'string' ? brief.title : '',
    goal: typeof brief.goal === 'string' ? brief.goal : '',
  }
  for (const field of ['context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath']) {
    if (typeof brief[field] === 'string' && brief[field].length > 0) out.brief[field] = brief[field]
  }
  out.baseRev = Number.isInteger(raw.baseRev) && raw.baseRev >= 0 ? raw.baseRev : 0
  out.prompt = typeof raw.prompt === 'string' ? raw.prompt : ''
  for (const field of ['threadId', 'sessionId', 'startTurnId', 'runId', 'error']) {
    if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field]
  }
  return out as TodoRefinement
}

/** Normalize one stored brief-change proposal; malformed entries are dropped. */
export function normalizeTodoProposal(raw: any): TodoProposal | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined
  if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined
  if (typeof raw.refinementId !== 'string' || raw.refinementId.length === 0) return undefined
  const fields: readonly TodoProposalField[] = ['title', 'goal', 'context', 'prohibitions', 'acceptance', 'workspace']
  if (!Array.isArray(raw.changes) || raw.changes.length === 0) return undefined
  const changes: TodoProposalChange[] = []
  for (const item of raw.changes) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
    if (!fields.includes(item.field)) continue
    if (!(item.before === null || typeof item.before === 'string')) continue
    if (!(item.after === null || typeof item.after === 'string')) continue
    const change: TodoProposalChange = { field: item.field, before: item.before, after: item.after }
    if (item.field === 'workspace') {
      if (typeof item.afterWorkspaceId !== 'string' || item.afterWorkspaceId.length === 0) continue
      if (typeof item.afterWorkspacePath !== 'string' || item.afterWorkspacePath.length === 0) continue
      change.afterWorkspaceId = item.afterWorkspaceId
      change.afterWorkspacePath = item.afterWorkspacePath
    }
    changes.push(change)
  }
  if (changes.length === 0) return undefined
  const statuses: readonly TodoProposalStatus[] = ['pending', 'accepted', 'rejected', 'superseded', 'stale']
  const out: any = { ...raw, v: 1, id: raw.id, todoId: raw.todoId, refinementId: raw.refinementId }
  out.baseRev = Number.isInteger(raw.baseRev) && raw.baseRev >= 0 ? raw.baseRev : 0
  out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt
  out.status = statuses.includes(raw.status) ? raw.status : 'pending'
  out.changes = changes
  for (const field of ['sessionId', 'summary', 'error']) {
    if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field]
  }
  for (const field of ['decidedAt', 'appliedRev']) {
    if (typeof raw[field] !== 'number' || !Number.isFinite(raw[field])) delete out[field]
  }
  return out as TodoProposal
}

/**
 * Compose the ONLY prompt a refinement session gets from the board.
 *
 * It is sent on the first turn only. All later turns are the human's own
 * replies: the conversation history already carries this context.
 */
export function composeTodoRefinePrompt(todo: Todo): string {
  const brief = briefFromTodo(todo)
  const sections: string[] = [
    '# 调度台待办：细化',
    '这一次是「细化」，不是实施：只讨论并把待办说清楚。不要修改工作区文件，不要运行会写文件的命令，不要创建实施记录，也不要声称已经完成待办。',
    `## 待办 brief（rev ${todo.rev}）`,
    `标题：${brief.title}`,
    `目标：${brief.goal}`,
  ]
  const optional: Array<[string, string | undefined]> = [
    ['关键上下文', brief.context],
    ['禁止项', brief.prohibitions],
    ['验收标准', brief.acceptance],
  ]
  for (const [label, value] of optional) {
    sections.push(`${label}：${typeof value === 'string' && value.length > 0 ? value : '（未填写）'}`)
  }
  sections.push(typeof brief.workspacePath === 'string' && brief.workspacePath.length > 0
    ? `## 工作区
已绑定工作区：${brief.workspacePath}。可以只读查看代码，让建议有依据。`
    : '## 工作区\n这条待办没有绑定工作区：不要假装读过代码或项目文件，只依据上面的 brief 讨论。')
  sections.push(`## 你要做的事
1. 指出还需要细化的地方：目标、范围、上下文、禁止项、验收标准里哪里含糊、缺失或互相矛盾。
2. 列出需要用户拍板的问题：每个问题给 2–4 个选项和一个推荐，并说明取舍。
3. 给出其它建议：风险、拆解、验证办法等。`)
  sections.push(`## 如果要改 brief
如果 brief 本身该补或该改，调用 dispatch_todo 工具的 propose 动作，只提交要改的字段（title / goal / context / prohibitions / acceptance / workspace）。它会生成一张用户确认卡，用户确认后才会写入；不要用 update 直接改待办，也不要在没确认时说已经改好。`)
  return sections.join('\n\n')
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
/** Whether a refinement reply is the explicit "start implementing" command. */
export function isTodoImplementCommand(text: string): boolean {
  return /^(?:开始)?实施[。.!！]?$/u.test(text.trim())
}

export function todoReady(todo: Todo): boolean {
  return typeof todo.workspaceId === 'string' && todo.workspaceId.length > 0
}
