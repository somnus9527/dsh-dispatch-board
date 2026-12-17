/**
 * Pure helpers for phase-two todo automation: due-work planning, retry
 * backoff, and reading one automatic run out of its Session event log.
 *
 * No React and no runtime imports. The Host imports the generated
 * host/todo-auto.js copy (node scripts/build-host.mjs); tests exercise this
 * TypeScript source directly.
 */

/** Poll interval for due plans and pending retries. */
export const TODO_AUTO_TICK_MS = 15_000
/** A plan more than this late is recorded missed instead of run. */
export const TODO_AUTO_CATCHUP_MS = 24 * 60 * 60 * 1000
/** First automatic retry waits one minute; every later one doubles. */
export const TODO_AUTO_RETRY_BASE_MS = 60_000
/** Upper bound for one retry delay. */
export const TODO_AUTO_RETRY_MAX_MS = 15 * 60_000
/** The most steps kept in a run snapshot. */
export const TODO_AUTO_MAX_STEPS = 20
/** Width of one step summary. */
export const TODO_AUTO_STEP_CHARS = 200
/** How many assistant notes the step snapshot keeps beside tool calls. */
export const TODO_AUTO_MAX_NOTES = 5

/** Failure kinds that may be retried automatically (plan §4.7). */
export const TODO_AUTO_RETRYABLE_FAILURES: ReadonlySet<string> = new Set(['error', 'dispatch', 'interrupted'])

/** Stable request id for the prompt one run sends; also makes a crash-resume prompt idempotent. */
export function autoRequestId(runId: string): string {
  return `todo-run:${runId}`
}

/** Delay before the next automatic retry after a run with this retryIndex failed. */
export function todoAutoRetryDelayMs(retryIndex: number): number {
  const index = Number.isFinite(retryIndex) ? Math.max(0, Math.floor(retryIndex)) : 0
  return Math.min(TODO_AUTO_RETRY_BASE_MS * 2 ** Math.min(index, 20), TODO_AUTO_RETRY_MAX_MS)
}

/** The exact shape of every block two plan functions share. */
export interface TodoAutoReason {
  code: string
  message: string
}

/** One action proposed by the pure due-work planner. */
export type TodoAutoPlanAction =
  | { kind: 'missed'; todoId: string; at: number; reason: TodoAutoReason }
  | { kind: 'blocked'; todoId: string; at: number; reason: TodoAutoReason }
  | { kind: 'claim-schedule'; todoId: string; at: number }
  | { kind: 'claim-retry'; todoId: string; runId: string; nextRetryAt: number }
  | { kind: 'stop-retry'; todoId: string; runId: string; reason: TodoAutoReason }

export interface TodoAutoPlanInput {
  now: number
  todos: readonly any[]
  runs: readonly any[]
  schedules: readonly any[]
  /** Workspace ids (or workspace rows) that exist right now. */
  workspaces: readonly any[]
  /** Selectable permission preset values. */
  permissions: readonly string[]
  /** Whether the integration-backed `auto` (auto review) preset is live. */
  autoReviewAvailable?: boolean
  catchupMs?: number
}

const ACTIVE_RUNS: ReadonlySet<string> = new Set(['queued', 'running', 'needs-input'])
const AUTO_TRIGGERS: ReadonlySet<string> = new Set(['schedule', 'retry'])
const LOW_UNATTENDED_PERMISSIONS: ReadonlySet<string> = new Set(['', 'read-only', 'workspace-write'])

/** Whether one run is an active automatic run (the shared workspace queue only counts these). */
export function isActiveAutoRun(run: any): boolean {
  return run !== null && typeof run === 'object'
    && AUTO_TRIGGERS.has(run.trigger)
    && ACTIVE_RUNS.has(run.status)
}

/** The workspace id an event's run was dispatched to; the brief snapshot is authoritative. */
function runWorkspace(run: any): string | undefined {
  const id = run?.brief?.workspaceId
  return typeof id === 'string' && id.length > 0 ? id : undefined
}

/** The newest run of one todo, by creation time (id breaks same-millisecond ties deterministically). */
function newestRunOf(runs: readonly any[], todoId: string): any | undefined {
  let best: any
  for (const run of runs) {
    if (run?.todoId !== todoId) continue
    if (best === undefined || run.createdAt > best.createdAt
      || (run.createdAt === best.createdAt && String(run.id) > String(best.id))) best = run
  }
  return best
}

function reason(code: string, message: string): TodoAutoReason {
  return { code, message }
}

function workspaceIdsOf(input: readonly any[]): Set<string> {
  const ids = new Set<string>()
  for (const entry of input ?? []) {
    if (typeof entry === 'string' && entry.length > 0) ids.add(entry)
    else if (entry !== null && typeof entry === 'object') {
      const id = typeof entry.workspaceId === 'string' ? entry.workspaceId : entry.id
      if (typeof id === 'string' && id.length > 0) ids.add(id)
    }
  }
  return ids
}

/**
 * Decide what one scheduler tick would do.
 *
 * Pure: the same data always gives the same actions. The sort is by due time
 * (then type and todo id) so a busy workspace takes its earliest candidate and
 * at most one automatic run is claimed per workspace per tick. A precondition
 * failure becomes `blocked` for a one-time plan and `stop-retry` for a retry;
 * a busy todo/workspace simply leaves the plan armed for the next tick.
 */
export function planTodoAutoTick(input: TodoAutoPlanInput): { actions: TodoAutoPlanAction[] } {
  const now = input.now
  const catchupMs = input.catchupMs ?? TODO_AUTO_CATCHUP_MS
  const todos = new Map<string, any>()
  for (const todo of input.todos ?? []) if (typeof todo?.id === 'string') todos.set(todo.id, todo)
  const runs = input.runs ?? []
  const workspaceIds = workspaceIdsOf(input.workspaces ?? [])
  const permissionValues = new Set(input.permissions ?? [])
  const autoReviewAvailable = input.autoReviewAvailable ?? permissionValues.has('auto')

  type Candidate = {
    type: 'schedule' | 'retry'
    dueAt: number
    todoId: string
    at?: number
    runId?: string
  }
  const candidates: Candidate[] = []
  for (const schedule of input.schedules ?? []) {
    if (schedule?.state !== 'armed' || typeof schedule.at !== 'number') continue
    if (schedule.at > now) continue
    candidates.push({ type: 'schedule', dueAt: schedule.at, todoId: schedule.todoId, at: schedule.at })
  }
  for (const run of runs) {
    if (run?.status !== 'failed' || typeof run.nextRetryAt !== 'number' || run.nextRetryAt > now) continue
    if (!AUTO_TRIGGERS.has(run.trigger)) continue
    if (newestRunOf(runs, run.todoId)?.id !== run.id) {
      // A newer run superseded this retry. Clear the marker instead of waking forever.
      candidates.push({ type: 'retry', dueAt: run.nextRetryAt, todoId: run.todoId, runId: run.id })
      continue
    }
    candidates.push({ type: 'retry', dueAt: run.nextRetryAt, todoId: run.todoId, runId: run.id })
  }
  candidates.sort((left, right) => left.dueAt - right.dueAt
    || (left.type === right.type ? 0 : left.type === 'schedule' ? -1 : 1)
    || left.todoId.localeCompare(right.todoId))

  const actions: TodoAutoPlanAction[] = []
  const handledTodos = new Set<string>()
  const busyWorkspaces = new Set<string>()
  for (const run of runs) {
    if (!isActiveAutoRun(run)) continue
    const ws = runWorkspace(run)
    if (ws !== undefined) busyWorkspaces.add(ws)
  }

  for (const candidate of candidates) {
    if (handledTodos.has(candidate.todoId)) continue
    const todo = todos.get(candidate.todoId)
    const newest = newestRunOf(runs, candidate.todoId)

    if (candidate.type === 'retry') {
      // The run that carries a pending retry is not the newest anymore:
      // drop its marker (a newer run owns the todo's future now).
      if (newest === undefined || newest.id !== candidate.runId) {
        actions.push({
          kind: 'stop-retry', todoId: candidate.todoId, runId: candidate.runId!,
          reason: reason('superseded', '已有更新的实施记录，旧的重试标记已清除'),
        })
        handledTodos.add(candidate.todoId)
        continue
      }
      if (todo === undefined) {
        actions.push({
          kind: 'stop-retry', todoId: candidate.todoId, runId: candidate.runId!,
          reason: reason('todo-missing', '待办不存在，自动重试已取消'),
        })
        handledTodos.add(candidate.todoId)
        continue
      }
    }

    // Missed precedes preconditions (plan §4.2): a plan over 24h late is
    // missed even if its todo or workspace became unavailable since.
    if (candidate.type === 'schedule' && now - candidate.dueAt > catchupMs) {
      actions.push({
        kind: 'missed', todoId: candidate.todoId, at: candidate.at!,
        reason: reason('missed', '距计划时间超过 24 小时，已错过'),
      })
      handledTodos.add(candidate.todoId)
      continue
    }

    if (candidate.type === 'retry') {
      const retryRun = runs.find(run => run?.id === candidate.runId)
      const max = todo?.policy?.retry?.max
      const retryIndex = Number.isInteger(retryRun?.retryIndex) ? retryRun.retryIndex : 0
      if (Number.isInteger(max) && retryIndex + 1 > max) {
        actions.push({
          kind: 'stop-retry', todoId: candidate.todoId, runId: candidate.runId!,
          reason: reason('retry-limit', '已达到失败自动重试次数上限'),
        })
        handledTodos.add(candidate.todoId)
        continue
      }
    }

    let blocked: TodoAutoReason | undefined
    if (todo === undefined) blocked = reason('todo-missing', '待办不存在，计划无法执行')
    else if (todo.stage !== 'open') blocked = reason('todo-not-open', '待办不在未完成阶段，计划无法执行')
    else if (typeof todo.workspaceId !== 'string' || todo.workspaceId.length === 0 || !workspaceIds.has(todo.workspaceId)) {
      blocked = reason('workspace-unavailable', '工作区未就绪（未选择或已从注册表移除）')
    } else {
      const permission = typeof todo.policy?.permission === 'string' && todo.policy.permission.length > 0
        ? todo.policy.permission
        : 'workspace-write'
      if (!permissionValues.has(permission)) {
        blocked = reason('permission-unavailable', `权限档「${permission}」不可用`)
      } else if (!LOW_UNATTENDED_PERMISSIONS.has(permission) && todo.policy?.unattended?.allowHighPermission !== true) {
        blocked = reason('high-permission-not-allowed', '该权限档需要先在待办中勾选「允许无人值守执行」')
      } else if (permission === 'auto' && !autoReviewAvailable) {
        blocked = reason('auto-review-unavailable', '自动审查不可用，无法使用 auto 权限档')
      } else if (todo.rerunnable !== true && runs.some(run => run?.todoId === todo.id && run.status === 'succeeded')) {
        blocked = reason('not-rerunnable', '待办已成功实施过，需先开启「可重复执行」')
      }
    }

    if (blocked !== undefined) {
      if (candidate.type === 'schedule') {
        actions.push({ kind: 'blocked', todoId: candidate.todoId, at: candidate.at!, reason: blocked })
      } else {
        actions.push({
          kind: 'stop-retry', todoId: candidate.todoId, runId: candidate.runId!, reason: blocked,
        })
      }
      handledTodos.add(candidate.todoId)
      continue
    }

    const workspace = (todo?.workspaceId as string | undefined) ?? ''
    const activeForTodo = runs.some(run => run?.todoId === candidate.todoId && ACTIVE_RUNS.has(run.status))
    if (activeForTodo) continue
    if (workspace.length > 0 && busyWorkspaces.has(workspace)) continue

    if (candidate.type === 'schedule') {
      actions.push({ kind: 'claim-schedule', todoId: candidate.todoId, at: candidate.at! })
    } else {
      actions.push({
        kind: 'claim-retry', todoId: candidate.todoId, runId: candidate.runId!, nextRetryAt: candidate.dueAt,
      })
    }
    handledTodos.add(candidate.todoId)
    if (workspace.length > 0) busyWorkspaces.add(workspace)
  }
  return { actions }
}

/** Extract the model-facing prose of one assistant message (reasoning blocks excluded). */
export function assistantMessageText(message: any): string {
  const blocks = message?.content
  if (!Array.isArray(blocks)) return ''
  const parts: string[] = []
  for (const block of blocks) {
    if (block?.type === 'text' && typeof block.text === 'string' && block.text.length > 0) parts.push(block.text)
  }
  return parts.join('\n').trim()
}

function clipStep(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** A short one-line view of one tool call's raw JSON arguments. */
export function summarizeToolArguments(raw: unknown, max = TODO_AUTO_STEP_CHARS): string {
  if (typeof raw !== 'string') return ''
  let text = raw
  try {
    const parsed = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const key of ['command', 'cmd', 'file_path', 'filePath', 'path', 'pattern', 'query', 'url', 'goal']) {
        const value = (parsed as Record<string, unknown>)[key]
        if (typeof value === 'string' && value.trim().length > 0) { text = value; break }
      }
    }
  } catch {
    // Not JSON: summarize the raw text.
  }
  return clipStep(text, max)
}

/** Bounded tool/note excerpts for a run snapshot (never a transcript copy). */
export function todoAutoSteps(events: readonly any[]): Array<{ kind: 'tool' | 'note'; name?: string; summary: string }> {
  const steps: Array<{ kind: 'tool' | 'note'; name?: string; summary: string }> = []
  let notes = 0
  for (const event of events) {
    if (steps.length >= TODO_AUTO_MAX_STEPS) break
    if (event?.type === 'tool/call') {
      const name = typeof event.data?.name === 'string' && event.data.name.length > 0 ? event.data.name : 'tool'
      steps.push({ kind: 'tool', name, summary: summarizeToolArguments(event.data?.arguments) })
    } else if (event?.type === 'assistant/message' && notes < TODO_AUTO_MAX_NOTES) {
      const text = assistantMessageText(event.data?.message)
      if (text.length > 0) {
        steps.push({ kind: 'note', summary: clipStep(text, TODO_AUTO_STEP_CHARS) })
        notes += 1
      }
    }
  }
  return steps
}

export interface TodoAutoTurnAnalysis {
  found: boolean
  complete?: boolean
  turnNumber?: number
  promptSeq?: number
  startedAt?: number
  endedAt?: number
  outcome?: 'succeeded' | 'failed' | 'cancelled'
  failure?: { kind: string; message: string }
  report?: string
  steps?: Array<{ kind: 'tool' | 'note'; name?: string; summary: string }>
}

/**
 * Correlate one automatic run's requestId with its turn in a Session event
 * list, then classify its end. An event list that ends before turn/end is an
 * incomplete (still running) turn, not a failure.
 */
export function analyzeTodoAutoTurn(events: readonly any[], requestId: string): TodoAutoTurnAnalysis {
  const promptIndex = events.findIndex(event => event?.type === 'user/message' && event.data?.source?.rpcId === requestId)
  if (promptIndex < 0) return { found: false }
  const prompt = events[promptIndex]

  let turnStartIndex = -1
  for (let index = promptIndex; index >= 0; index -= 1) {
    if (events[index]?.type === 'turn/start') { turnStartIndex = index; break }
  }
  const turnNumber = turnStartIndex >= 0 ? events[turnStartIndex].data?.turn : undefined
  let turnEndIndex = -1
  for (let index = promptIndex + 1; index < events.length; index += 1) {
    const event = events[index]
    if (event?.type !== 'turn/end') continue
    if (turnNumber !== undefined && event.data?.turn !== turnNumber) continue
    turnEndIndex = index
    break
  }

  const scope = events.slice(turnStartIndex >= 0 ? turnStartIndex : promptIndex, turnEndIndex >= 0 ? turnEndIndex + 1 : events.length)
  let report: string | undefined
  for (let index = scope.length - 1; index >= 0; index -= 1) {
    const event = scope[index]
    if (event?.type !== 'assistant/message') continue
    const text = assistantMessageText(event.data?.message)
    if (text.length > 0) { report = text; break }
  }
  const steps = todoAutoSteps(scope)
  const base: TodoAutoTurnAnalysis = {
    found: true,
    ...(turnNumber === undefined ? {} : { turnNumber }),
    promptSeq: prompt.seq,
    ...(turnStartIndex >= 0 && typeof events[turnStartIndex]?.time === 'number' ? { startedAt: events[turnStartIndex].time } : {}),
    ...(report === undefined ? {} : { report }),
    steps,
  }
  if (turnEndIndex < 0) return { ...base, complete: false }

  const end = events[turnEndIndex]
  const termination = end.data?.reason ?? {}
  const endedAt = typeof end.time === 'number' ? end.time : Date.now()
  if (termination.kind === 'completed') return { ...base, complete: true, endedAt, outcome: 'succeeded' }
  if (termination.kind === 'aborted' && termination.reason?.kind === 'user') {
    return { ...base, complete: true, endedAt, outcome: 'cancelled' }
  }
  if (termination.kind === 'aborted') {
    return {
      ...base, complete: true, endedAt, outcome: 'failed',
      failure: { kind: 'interrupted', message: `Session aborted (${termination.reason?.kind ?? 'unknown'})` },
    }
  }
  if (termination.kind === 'error') {
    return {
      ...base, complete: true, endedAt, outcome: 'failed',
      failure: {
        kind: 'error',
        message: typeof termination.error?.message === 'string' && termination.error.message.length > 0
          ? termination.error.message
          : 'Session turn failed',
      },
    }
  }
  if (termination.kind === 'max-tokens') {
    return { ...base, complete: true, endedAt, outcome: 'failed', failure: { kind: 'max-tokens', message: '模型达到最大输出限制，回合结束' } }
  }
  if (termination.kind === 'blocked') {
    return { ...base, complete: true, endedAt, outcome: 'failed', failure: { kind: 'blocked', message: 'Session turn was blocked' } }
  }
  const kind = typeof termination.kind === 'string' && termination.kind.length > 0 ? termination.kind : 'error'
  return { ...base, complete: true, endedAt, outcome: 'failed', failure: { kind, message: `Session turn ended: ${kind}` } }
}

/** Whether a failed automatic run may be retried automatically. */
export function mayAutoRetry(run: any): boolean {
  return (run?.trigger === 'schedule' || run?.trigger === 'retry')
    && run?.status === 'failed'
    && run?.failure !== undefined
    && TODO_AUTO_RETRYABLE_FAILURES.has(run.failure.kind)
}
