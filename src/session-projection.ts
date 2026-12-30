/**
 * Pure projection of a Session's durable event log onto one dispatch card.
 *
 * A Session is the source of truth.  A card owns a persistent list of turns;
 * this module folds authoritative Session events into that list and derives
 * the displayed status from the Session's own state.  It has no DOM, React or
 * transport dependencies, so live following, log catch-up, boot recovery and
 * history backfill all run through the same reducer.
 */
import { goalRoundOf, settleTurnOutcome } from './turn-reconcile.ts'
import type { GoalRoundIdentity } from './turn-reconcile.ts'
import { answerFromBlocks } from './turn-recovery.ts'

export type TurnOrigin = 'board' | 'user' | 'goal' | 'system' | 'legacy'
export type TurnStatus = 'queued' | 'running' | 'needs-input' | 'done' | 'failed' | 'stopped'
export type DisplayStatus = TurnStatus | 'syncing' | 'unknown' | 'settling'

/** Durable sync cursor and optional diagnostics kept on one card. */
export interface ThreadSync {
  /** Highest Session event seq already folded into this card's turns. */
  cursor: number
  /** First event seq this card started mirroring from. */
  startSeq?: number
  /** Last successful authority/projection sync time. */
  syncedAt?: number
  /** Last authoritative running sample (offline display/diagnostic only). */
  running?: boolean
  /** Last authoritative pending-input sample (offline display/diagnostic only). */
  pending?: boolean
  /** True when history could not be read back to the card's own anchor. */
  incomplete?: boolean
}

export interface ProjectionSteer {
  text: string
  at: number
  /** Log position of the steered user/message when known. */
  seq?: number
}

/** One projected turn.  The client's richer Turn is structurally compatible. */
export interface ProjectionTurn {
  id: string
  task: string
  status: TurnStatus
  createdAt: number
  startedAt?: number
  endedAt?: number
  report?: string
  error?: string
  requestId?: string
  agentTurn?: number
  /**
   * Turn number announced by `turn/start` for a queued local prompt, before
   * its own `user/message` confirms the request id.  Display-only head start:
   * a mismatching message rolls the turn back to queued.
   */
  provisionalAgentTurn?: number
  /** The provisional start was disproved; the local prompt still waits for its real turn. */
  provisionalRejected?: boolean
  promptSeq?: number
  endReason?: string
  stopRequestedAt?: number
  goalId?: string
  goalRevision?: number
  goalRound?: number
  steering?: boolean
  steerAtTurn?: number | null
  steers?: ProjectionSteer[]
  resumeOf?: string
  sessionContinues?: { since: number }
  origin?: TurnOrigin
  sourceKind?: string
  projectionComplete?: boolean
  [key: string]: any
}

export interface ProjectionState {
  turns: ProjectionTurn[]
  currentAgentTurn?: number
  /** Whether the Session log is currently inside an open agent turn. */
  currentTurnOpen?: boolean
  cursor?: number
  /** Assistant text blocks per turn id, keyed by their event seq. */
  answers?: Record<string, Record<number, string>>
  /** A historical gap means newly reconstructed turns are not complete. */
  incomplete?: boolean
}

export interface ProjectionContext {
  sessionId?: string
  now?: number
  /** Deterministic/random id factory for newly claimed turns. */
  newId?: () => string
  /** Allow historical seq gaps (backfill/tail recovery); mark state incomplete. */
  allowGaps?: boolean
  /** Context is a historical replay rather than live execution. */
  backfill?: boolean
  turnFailedLabel?: string
  noOutputLabel?: string
  missingTaskLabel?: string
  userTaskFallback?: string
  goalTaskFallback?: string
  systemTaskFallback?: string
}

export type UserMessageAction = 'bind' | 'steer' | 'new-user' | 'new-goal' | 'new-system' | 'context' | 'ignore'

export interface UserMessageClassification {
  action: UserMessageAction
  turnId?: string
  goal?: GoalRoundIdentity
  sourceKind?: string
  /** The matched turn is already terminal: the event is a replay, not new work. */
  terminal?: boolean
  reason?: string
}

export interface ProjectionGap {
  expected: number
  actual: number
}

export interface ProjectionApplyResult {
  state: ProjectionState
  changed: boolean
  cursor: number | undefined
  gap?: ProjectionGap
  classification?: UserMessageClassification
  /** Turn the event bound, settled, steered or created. */
  turnId?: string
  createdTurnId?: string
  settledTurnId?: string
  removedTurnIds?: string[]
  steered?: boolean
  eventType: string
}

export interface OverlayAuthority {
  known: boolean
  running?: boolean
  pending?: boolean
  queueLength?: number
  syncing?: boolean
  interrupted?: boolean
  unknown?: boolean
  error?: string
  syncedAt?: number
}

export interface StatusOverlay {
  status: DisplayStatus
  kind: 'needs-input' | 'running' | 'queued' | 'settling' | 'terminal' | 'syncing' | 'unknown'
  syncing: boolean
  settling: boolean
  unknown: boolean
  runningPlaceholder: boolean
  incomplete: boolean
  interrupted: boolean
  queueLength: number
  reason: string
  terminalTurn?: ProjectionTurn
}

const PURE_CONTEXT_KINDS: ReadonlySet<string> = new Set([
  'time-context',
  'runtime-context',
  'skill-catalog',
  'agent-instructions',
  'model-selection',
  'tmux-context',
  'session-reference',
  'skill-invocation',
  'plan-mode',
  'user-approval',
  'tool-registry',
  'plugin',
])

/** Whether a user/message source is an injected context block, never a turn. */
export function isPureContextKind(kind: string | undefined): boolean {
  if (typeof kind !== 'string' || kind.length === 0) return false
  if (kind.startsWith('plugin:')) return true
  return PURE_CONTEXT_KINDS.has(kind)
}

/** Whether a stored turn has not reached an authoritative terminal state. */
export function turnIsActive(turn: any): boolean {
  return turn?.status === 'queued' || turn?.status === 'running' || turn?.status === 'needs-input'
}

function cloneState(state: ProjectionState): ProjectionState {
  const turns = state.turns.map(turn => ({
    ...turn,
    ...(Array.isArray(turn.steers) ? { steers: turn.steers.map(line => ({ ...line })) } : {}),
  }))
  const answers: Record<string, Record<number, string>> = {}
  for (const [id, blocks] of Object.entries(state.answers ?? {})) answers[id] = { ...blocks }
  return {
    turns,
    ...(state.currentAgentTurn === undefined ? {} : { currentAgentTurn: state.currentAgentTurn }),
    ...(state.currentTurnOpen === true ? { currentTurnOpen: true } : {}),
    ...(state.cursor === undefined ? {} : { cursor: state.cursor }),
    answers,
    ...(state.incomplete === true ? { incomplete: true } : {}),
  }
}

function eventTime(event: any, ctx: ProjectionContext): number {
  return typeof event?.time === 'number' && Number.isFinite(event.time) ? event.time : (ctx.now ?? Date.now())
}

function sourceOf(event: any): any {
  const source = event?.data?.source
  return source !== null && typeof source === 'object' ? source : {}
}

function sourceKindOf(source: any): string {
  return typeof source?.kind === 'string' ? source.kind : ''
}

function rpcIdOf(source: any): string | undefined {
  return typeof source?.rpcId === 'string' && source.rpcId.length > 0 ? source.rpcId : undefined
}

/** Text blocks of one user/message content, filtering non-text context parts. */
export function userMessageText(event: any): string {
  const content = event?.data?.content
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .filter((part: any) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
}

function assistantText(event: any): string {
  const content = event?.data?.message?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((part: any) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
}

function summaryOfSource(source: any): string {
  const candidates = [
    source?.summary,
    source?.notice,
    source?.producer?.name,
    source?.producer?.label,
    source?.label,
    source?.name,
    source?.kind,
  ]
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim()
  }
  return ''
}

function shortText(text: string, max = 160): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

function effectiveAgentTurn(event: any, state: ProjectionState): number | undefined {
  const declared = event?.data?.turn
  if (typeof declared === 'number' && Number.isInteger(declared)) return declared
  return state.currentAgentTurn
}

function findTurn(state: ProjectionState, id: string | undefined): ProjectionTurn | undefined {
  if (id === undefined) return undefined
  return state.turns.find(turn => turn.id === id)
}

function makeId(state: ProjectionState, event: any, ctx: ProjectionContext): string {
  let id = ctx.newId !== undefined
    ? ctx.newId()
    : `turn-${typeof event?.seq === 'number' ? event.seq : state.turns.length + 1}`
  if (typeof id !== 'string' || id.length === 0) id = `turn-${state.turns.length + 1}`
  if (!state.turns.some(turn => turn.id === id)) return id
  let suffix = 2
  while (state.turns.some(turn => turn.id === `${id}-${suffix}`)) suffix += 1
  return `${id}-${suffix}`
}

function missingTask(ctx: ProjectionContext): string {
  return ctx.missingTaskLabel ?? '（历史记录未完整取回）'
}

function completeFlag(state: ProjectionState, ctx: ProjectionContext): boolean {
  return state.incomplete !== true && !(ctx.backfill === true && state.incomplete === true)
}

function newTurnForAgent(
  state: ProjectionState,
  agentTurn: number | undefined,
  event: any,
  ctx: ProjectionContext,
): number | undefined {
  if (agentTurn === undefined) return undefined
  const existing = state.turns.find(turn => turn.agentTurn === agentTurn)
  if (existing !== undefined) {
    // A persistent currentAgentTurn can trail a completed turn when the next
    // turn/start was cut out of an opening window.  Never reuse an ended turn.
    if (!turnIsActive(existing)) {
      if (state.currentAgentTurn === agentTurn) delete state.currentAgentTurn
      return undefined
    }
    return agentTurn
  }
  return agentTurn
}

/**
 * Classify one `user/message` against the card and its current agent turn.
 * The classification is pure; applySessionEvent carries out the mutation.
 */
export function classifyUserMessage(
  event: any,
  currentTurns: readonly ProjectionTurn[],
  currentAgentTurn?: number,
  currentTurnOpen = false,
): UserMessageClassification {
  const source = sourceOf(event)
  const kind = sourceKindOf(source)
  const rpcId = rpcIdOf(source)
  const seq = typeof event?.seq === 'number' ? event.seq : undefined
  const declared = typeof event?.data?.turn === 'number' && Number.isInteger(event.data.turn)
    ? event.data.turn
    : currentAgentTurn
  const turns = currentTurns as ProjectionTurn[]

  if (rpcId !== undefined) {
    const matched = turns.find(turn => turn.requestId === rpcId)
    if (matched !== undefined) {
      return {
        action: 'bind',
        turnId: matched.id,
        ...(turnIsActive(matched) ? {} : { terminal: true }),
        reason: 'requestId',
      }
    }
  }
  if (seq !== undefined) {
    const byPromptSeq = turns.find(turn => turn.promptSeq === seq)
    if (byPromptSeq !== undefined) {
      return {
        action: 'bind',
        turnId: byPromptSeq.id,
        ...(turnIsActive(byPromptSeq) ? {} : { terminal: true }),
        reason: 'promptSeq',
      }
    }
  }
  const goal = goalRoundOf(event)
  if (goal !== undefined) {
    const matched = turns.find(turn => turn.goalId === goal.goalId
      && turn.goalRevision === goal.revision && turn.goalRound === goal.round)
    if (matched !== undefined) {
      return {
        action: 'bind',
        turnId: matched.id,
        goal,
        ...(turnIsActive(matched) ? {} : { terminal: true }),
        reason: 'goal',
      }
    }
    return { action: 'new-goal', goal, sourceKind: kind }
  }
  const provisional = declared === undefined
    ? undefined
    : turns.find(turn => turn.provisionalAgentTurn === declared
      && turn.provisionalRejected !== true
      && turn.agentTurn === undefined
      && turn.status === 'running')
  const current = declared === undefined
    ? undefined
    : turns.find(turn => turn.agentTurn === declared && turnIsActive(turn))
    ?? turns.find(turn => turn.agentTurn === declared)
    ?? provisional
  const currentActive = current !== undefined
    && (turnIsActive(current) || (currentTurnOpen && declared === currentAgentTurn && current.agentTurn === declared))
  if (isPureContextKind(kind)) {
    return {
      action: 'context',
      ...(current !== undefined && turnIsActive(current) ? { turnId: current.id } : {}),
      sourceKind: kind,
      reason: 'injected-context',
    }
  }
  if (kind === 'user') {
    if (current !== undefined && currentActive) {
      return { action: 'steer', turnId: current.id, sourceKind: kind, reason: 'same-agent-turn' }
    }
    return { action: 'new-user', sourceKind: kind, reason: rpcId === undefined ? 'user-no-rpc' : 'unknown-rpc' }
  }
  // Goal with malformed identity or any other non-user source: when it lands
  // inside a running agent turn it is an injected message, not a new turn.
  if (current !== undefined && currentActive) {
    return { action: 'context', turnId: current.id, sourceKind: kind || 'unknown', reason: 'active-turn-injection' }
  }
  return {
    action: 'new-system',
    sourceKind: kind || 'unknown',
    reason: kind === '' ? 'unknown-source' : 'system-wake',
  }
}

function bindTurn(
  state: ProjectionState,
  turn: ProjectionTurn,
  event: any,
  ctx: ProjectionContext,
  goal: GoalRoundIdentity | undefined,
  rpcId: string | undefined,
  agentTurn: number | undefined,
): { changed: boolean; removedTurnIds?: string[]; steered?: boolean; turnId: string } {
  // A terminal turn is a replay: identity binding must not resurrect it or
  // overwrite its answer.
  if (!turnIsActive(turn)) return { changed: false, turnId: turn.id }
  if (turn.steering === true) {
    const live = state.turns.find(candidate => candidate.id !== turn.id
      && (candidate.status === 'running' || candidate.status === 'needs-input')
      && (agentTurn === undefined || candidate.agentTurn === undefined || candidate.agentTurn === agentTurn))
    if (live !== undefined) {
      const at = eventTime(event, ctx)
      const seq = typeof event?.seq === 'number' ? event.seq : undefined
      const duplicate = (live.steers ?? []).some(line => (seq !== undefined && line.seq === seq)
        || (line.text === turn.task && line.at === at))
      const before = JSON.stringify(live.steers ?? [])
      if (!duplicate) live.steers = [...(live.steers ?? []), { text: turn.task, at, ...(seq === undefined ? {} : { seq }) }]
      const index = state.turns.findIndex(candidate => candidate.id === turn.id)
      if (index >= 0) state.turns.splice(index, 1)
      if (state.answers !== undefined) delete state.answers[turn.id]
      return { changed: true, removedTurnIds: [turn.id], steered: !duplicate || before !== JSON.stringify(live.steers ?? []), turnId: live.id }
    }
    delete turn.steering
    delete turn.steerAtTurn
  }
  let changed = false
  const set = <K extends keyof ProjectionTurn>(key: K, value: ProjectionTurn[K]): void => {
    if (turn[key] !== value) {
      turn[key] = value
      changed = true
    }
  }
  if (rpcId !== undefined) set('requestId', rpcId)
  if (agentTurn !== undefined) set('agentTurn', agentTurn)
  if (typeof event?.seq === 'number' && (turn.promptSeq === undefined || turn.promptSeq === event.seq)) {
    set('promptSeq', event.seq)
  }
  if (goal !== undefined) {
    set('goalId', goal.goalId)
    set('goalRevision', goal.revision)
    set('goalRound', goal.round)
  }
  if (turn.status === 'queued') set('status', 'running')
  if (turn.provisionalAgentTurn !== undefined) {
    delete turn.provisionalAgentTurn
    changed = true
  }
  if (turn.provisionalRejected === true) {
    delete turn.provisionalRejected
    changed = true
  }
  const time = eventTime(event, ctx)
  if (turn.startedAt === undefined) set('startedAt', time)
  return { changed, turnId: turn.id }
}

function ensureAgentTurn(
  state: ProjectionState,
  agentTurn: number | undefined,
  event: any,
  ctx: ProjectionContext,
  create: 'none' | 'placeholder',
): { turn: ProjectionTurn | undefined; changed: boolean; created: boolean; bound: boolean } {
  if (agentTurn !== undefined) {
    const existing = state.turns.find(turn => turn.agentTurn === agentTurn)
    if (existing !== undefined) return { turn: existing, changed: false, created: false, bound: false }
  }
  const unpinned = state.turns.filter(turn => turn.agentTurn === undefined && turnIsActive(turn)
    && turn.provisionalAgentTurn === undefined)
  if (unpinned.length === 1 && agentTurn !== undefined) {
    const turn = unpinned[0] as ProjectionTurn
    turn.agentTurn = agentTurn
    if (state.currentAgentTurn === undefined) state.currentAgentTurn = agentTurn
    return { turn, changed: true, created: false, bound: true }
  }
  if (create === 'none') return { turn: undefined, changed: false, created: false, bound: false }
  if (agentTurn === undefined) return { turn: undefined, changed: false, created: false, bound: false }
  const time = eventTime(event, ctx)
  const turn: ProjectionTurn = {
    id: makeId(state, event, ctx),
    task: missingTask(ctx),
    status: 'running',
    createdAt: time,
    startedAt: time,
    agentTurn,
    origin: 'legacy',
    sourceKind: 'assistant-placeholder',
    projectionComplete: false,
  }
  state.turns.push(turn)
  if (state.currentAgentTurn === undefined) state.currentAgentTurn = agentTurn
  return { turn, changed: true, created: true, bound: false }
}

/**
 * Fold one authoritative Session event into a card's projection.
 *
 * The returned state is a new object; unchanged events return the input state.
 * Events at or before the cursor are ignored (idempotent replay), and a live
 * event past `cursor + 1` is reported as a gap without being applied unless
 * `ctx.allowGaps` is set for bounded historical catch-up.
 */
export function applySessionEvent(
  state: ProjectionState,
  event: any,
  ctx: ProjectionContext = {},
): ProjectionApplyResult {
  const eventType = typeof event?.type === 'string' ? event.type : ''
  const seq = typeof event?.seq === 'number' && Number.isFinite(event.seq) ? event.seq : undefined
  const cursor = state.cursor
  if (seq !== undefined && cursor !== undefined && seq <= cursor) {
    return { state, changed: false, cursor, eventType }
  }
  if (seq !== undefined && cursor !== undefined && seq > cursor + 1 && ctx.allowGaps !== true) {
    return {
      state,
      changed: false,
      cursor,
      gap: { expected: cursor + 1, actual: seq },
      eventType,
    }
  }
  const next = cloneState(state)
  if (seq !== undefined && cursor !== undefined && seq > cursor + 1 && ctx.allowGaps === true) {
    next.incomplete = true
  }
  if (ctx.backfill === true && (state.incomplete === true || ctx.allowGaps !== true)) {
    // Backfill callers signal incomplete history through state.incomplete or
    // allowGaps.  A complete backfill keeps complete flags.
  }
  const cursorNext = seq === undefined ? next.cursor : Math.max(next.cursor ?? -1, seq)
  if (cursorNext !== undefined) next.cursor = cursorNext
  const base: ProjectionApplyResult = { state: next, changed: false, cursor: cursorNext, eventType }

  if (eventType === 'turn/start') {
    const turnNumber = event?.data?.turn
    if (typeof turnNumber === 'number' && Number.isInteger(turnNumber)) {
      let changed = false
      if (next.currentAgentTurn !== turnNumber) {
        next.currentAgentTurn = turnNumber
        changed = true
      }
      if (next.currentTurnOpen !== true) {
        next.currentTurnOpen = true
        changed = true
      }
      // A freshly announced agent turn can be the prompt this panel just
      // queued.  Claim it provisionally only when the local candidate is
      // unambiguous; the later user/message with our rpcId confirms it, while
      // any other message rolls the claim back without touching the turn.
      const candidates = next.turns.filter(turn => turn.status === 'queued'
        && turn.agentTurn === undefined
        && typeof turn.requestId === 'string'
        && (turn.provisionalAgentTurn === undefined || turn.provisionalRejected === true))
      if (candidates.length === 1) {
        const local = candidates[0] as ProjectionTurn
        local.provisionalAgentTurn = turnNumber
        delete local.provisionalRejected
        local.status = 'running'
        changed = true
      }
      if (changed) return { ...base, changed: true }
    }
    return base
  }

  if (eventType === 'user/message') {
    const source = sourceOf(event)
    const kind = sourceKindOf(source)
    const rpcId = rpcIdOf(source)
    // `turn/start` has no request identity.  If the first substantive message
    // in the provisionally claimed turn belongs to another request, the claim
    // was wrong: put the local turn back in the queue before classifying the
    // event, so the newcomer cannot be folded into it as a steer.
    if (!isPureContextKind(kind)) {
      const claimed = effectiveAgentTurn(event, next)
      if (claimed !== undefined) {
        const provisional = next.turns.find(turn => turn.provisionalAgentTurn === claimed
          && turn.provisionalRejected !== true && turn.agentTurn === undefined)
        const userPrompt = kind === 'user' || kind === 'goal' || rpcId !== undefined
        if (provisional !== undefined && userPrompt && (rpcId === undefined || rpcId !== provisional.requestId)) {
          provisional.status = 'queued'
          provisional.provisionalRejected = true
          base.changed = true
        }
      }
    }
    const goal = goalRoundOf(event)
    const classification = classifyUserMessage(event, next.turns, effectiveAgentTurn(event, next), next.currentTurnOpen === true)
    const result: ProjectionApplyResult = { ...base, classification }
    if (classification.action === 'ignore') return result
    if (classification.action === 'bind') {
      const turn = findTurn(next, classification.turnId)
      if (turn === undefined) return result
      if (classification.goal !== undefined || goal !== undefined) {
        // fallthrough to bind with goal identity
      }
      const bound = bindTurn(
        next, turn, event, ctx, goal ?? classification.goal, rpcId,
        effectiveAgentTurn(event, next) ?? turn.provisionalAgentTurn,
      )
      return {
        ...result,
        changed: base.changed === true || bound.changed,
        turnId: bound.turnId,
        ...(bound.removedTurnIds === undefined ? {} : { removedTurnIds: bound.removedTurnIds }),
        ...(bound.steered === true ? { steered: true } : {}),
      }
    }
    if (classification.action === 'steer') {
      const turn = findTurn(next, classification.turnId)
      const logOpenTarget = turn !== undefined && next.currentTurnOpen === true
        && turn.agentTurn === next.currentAgentTurn
      if (turn === undefined || (!turnIsActive(turn) && !logOpenTarget)) return result
      const text = userMessageText(event)
      const time = eventTime(event, ctx)
      const duplicate = (turn.steers ?? []).some(line => (seq !== undefined && line.seq === seq)
        || (line.text === text && line.at === time))
      if (!duplicate) {
        turn.steers = [...(turn.steers ?? []), { text, at: time, ...(seq === undefined ? {} : { seq }) }]
        return { ...result, changed: true, turnId: turn.id, steered: true }
      }
      return { ...result, turnId: turn.id, steered: true }
    }
    if (classification.action === 'context') {
      // Injected context never creates a turn or changes its terminal state.
      // If an older build mis-created an unattributed system placeholder for
      // this exact message, drop it while replaying the log.
      if (seq !== undefined) {
        const before = next.turns.length
        next.turns = next.turns.filter(turn => !(turn.origin === 'system'
          && turn.requestId === undefined && turn.agentTurn === undefined
          && turn.promptSeq === seq && !turnIsActive(turn)))
        if (next.turns.length !== before) {
          return { ...result, state: next, changed: true }
        }
      }
      return result
    }
    if (classification.action === 'new-goal' && goal !== undefined) {
      const candidate = effectiveAgentTurn(event, next)
      const agentTurn = newTurnForAgent(next, candidate, event, ctx)
      const time = eventTime(event, ctx)
      const text = userMessageText(event)
      const turn: ProjectionTurn = {
        id: makeId(next, event, ctx),
        task: text.length > 0 ? text : (summaryOfSource(source) || ctx.goalTaskFallback || '继续目标'),
        status: 'running',
        createdAt: time,
        startedAt: time,
        goalId: goal.goalId,
        goalRevision: goal.revision,
        goalRound: goal.round,
        origin: 'goal',
        sourceKind: kind,
        ...(agentTurn === undefined ? {} : { agentTurn }),
        ...(seq === undefined ? {} : { promptSeq: seq }),
        ...(rpcId === undefined ? {} : { requestId: rpcId }),
        projectionComplete: completeFlag(next, ctx),
      }
      next.turns.push(turn)
      return { ...result, state: next, changed: true, turnId: turn.id, createdTurnId: turn.id, classification }
    }
    if (classification.action === 'new-user') {
      const candidate = effectiveAgentTurn(event, next)
      const agentTurn = newTurnForAgent(next, candidate, event, ctx)
      const time = eventTime(event, ctx)
      const text = userMessageText(event)
      const turn: ProjectionTurn = {
        id: makeId(next, event, ctx),
        task: text.length > 0 ? text : (ctx.userTaskFallback ?? '（用户消息）'),
        status: 'running',
        createdAt: time,
        startedAt: time,
        origin: 'user',
        sourceKind: kind,
        ...(rpcId === undefined ? {} : { requestId: rpcId }),
        ...(agentTurn === undefined ? {} : { agentTurn }),
        ...(seq === undefined ? {} : { promptSeq: seq }),
        projectionComplete: completeFlag(next, ctx),
      }
      next.turns.push(turn)
      return { ...result, state: next, changed: true, turnId: turn.id, createdTurnId: turn.id }
    }
    if (classification.action === 'new-system') {
      const candidate = effectiveAgentTurn(event, next)
      const agentTurn = newTurnForAgent(next, candidate, event, ctx)
      if (agentTurn === undefined && next.currentAgentTurn !== undefined
        && next.turns.some(turn => turn.agentTurn === next.currentAgentTurn)) {
        delete next.currentAgentTurn
      }
      const time = eventTime(event, ctx)
      const text = userMessageText(event)
      const summary = summaryOfSource(source)
      const task = summary.length > 0
        ? shortText(summary)
        : (text.length > 0 ? shortText(text) : (ctx.systemTaskFallback ?? '会话唤醒'))
      const turn: ProjectionTurn = {
        id: makeId(next, event, ctx),
        task,
        status: 'running',
        createdAt: time,
        startedAt: time,
        origin: 'system',
        sourceKind: kind || 'unknown',
        ...(agentTurn === undefined ? {} : { agentTurn }),
        ...(seq === undefined ? {} : { promptSeq: seq }),
        ...(rpcId === undefined ? {} : { requestId: rpcId }),
        projectionComplete: completeFlag(next, ctx),
      }
      next.turns.push(turn)
      return { ...result, state: next, changed: true, turnId: turn.id, createdTurnId: turn.id }
    }
    return result
  }

  if (eventType === 'assistant/message') {
    const agentTurn = effectiveAgentTurn(event, next)
    const found = ensureAgentTurn(next, agentTurn, event, ctx, 'placeholder')
    let turn = found.turn
    if (turn === undefined) return base
    if (!turnIsActive(turn)) return base
    let changed = found.changed
    if (turn.agentTurn === undefined && agentTurn !== undefined) {
      turn.agentTurn = agentTurn
      changed = true
    }
    if (turn.status === 'queued') {
      turn.status = 'running'
      changed = true
    }
    turn.startedAt ??= eventTime(event, ctx)
    const text = assistantText(event)
    if (text.length > 0) {
      const blocks = next.answers?.[turn.id] ?? {}
      if (seq === undefined) {
        blocks[-1] = text
        changed = true
      } else if (blocks[seq] !== text) {
        blocks[seq] = text
        changed = true
      }
      next.answers = { ...(next.answers ?? {}), [turn.id]: blocks }
    }
    return {
      ...base,
      state: next,
      changed,
      ...(found.created ? { createdTurnId: turn.id, turnId: turn.id } : { turnId: turn.id }),
    }
  }

  if (eventType === 'tool/call' || eventType === 'tool/result' || eventType === 'developer/message') {
    const agentTurn = effectiveAgentTurn(event, next)
    const found = ensureAgentTurn(next, agentTurn, event, ctx, eventType === 'developer/message' ? 'none' : 'placeholder')
    return {
      ...base,
      state: found.turn === undefined ? next : { ...next, turns: next.turns },
      changed: found.changed,
      ...(found.turn === undefined ? {} : { turnId: found.turn.id }),
      ...(found.created && found.turn !== undefined ? { createdTurnId: found.turn.id } : {}),
    }
  }

  if (eventType === 'workspace/changes') {
    const agentTurn = effectiveAgentTurn(event, next)
    let changed = false
    let turnId: string | undefined
    if (agentTurn !== undefined) {
      const existing = next.turns.find(turn => turn.agentTurn === agentTurn)
      if (existing !== undefined) turnId = existing.id
      else {
        const unpinned = next.turns.filter(turn => turn.agentTurn === undefined && turnIsActive(turn)
          && turn.provisionalAgentTurn === undefined)
        if (unpinned.length === 1) {
          const turn = unpinned[0] as ProjectionTurn
          turn.agentTurn = agentTurn
          changed = true
          turnId = turn.id
        }
      }
    }
    return { ...base, state: next, changed, ...(turnId === undefined ? {} : { turnId }) }
  }

  if (eventType === 'turn/end') {
    const turnNumber = event?.data?.turn
    let turn: ProjectionTurn | undefined
    let matchedBy = ''
    if (typeof turnNumber === 'number') {
      // An unconfirmed claim cannot be settled by this ending.  Keep the
      // local prompt queued and let the ending belong to its real owner.
      const provisional = next.turns.find(candidate => candidate.provisionalAgentTurn === turnNumber
        && candidate.provisionalRejected !== true && candidate.agentTurn === undefined)
      if (provisional !== undefined) {
        const owner = next.turns.find(candidate => candidate !== provisional
          && candidate.agentTurn === turnNumber)
        if (owner === undefined) {
          // The announced turn ended without ever writing its own user/message
          // (for example a cancel during step preparation, before the prompt
          // was committed to the transcript).  Nothing disproved the claim in
          // between, so this ending is the provisional prompt's own outcome:
          // settle it instead of leaving it queued forever and inventing a
          // second "history incomplete" placeholder for the same agent turn.
          provisional.agentTurn = turnNumber
          delete provisional.provisionalAgentTurn
          if (provisional.status === 'queued') provisional.status = 'running'
          turn = provisional
          matchedBy = 'provisional'
        } else {
          provisional.status = 'queued'
          provisional.provisionalRejected = true
          base.changed = true
        }
      }
    }
    if (turn === undefined && typeof turnNumber === 'number') {
      turn = next.turns.find(candidate => candidate.agentTurn === turnNumber)
      if (turn !== undefined) matchedBy = 'agentTurn'
    }
    if (turn === undefined) {
      // An opening window can cut the turn/start; attach the ending to the one
      // open unpinned turn when that is unambiguous, never to another turn.
      const unpinned = next.turns.filter(candidate => candidate.agentTurn === undefined && turnIsActive(candidate)
        && candidate.provisionalAgentTurn === undefined)
      if (unpinned.length === 1) {
        turn = unpinned[0]
        if (typeof turnNumber === 'number') turn.agentTurn = turnNumber
        matchedBy = 'unpinned'
      }
    }
    let created = false
    if (turn === undefined) {
      const time = eventTime(event, ctx)
      turn = {
        id: makeId(next, event, ctx),
        task: missingTask(ctx),
        status: 'running',
        createdAt: time,
        startedAt: time,
        ...(typeof turnNumber === 'number' ? { agentTurn: turnNumber } : {}),
        origin: 'legacy',
        sourceKind: 'turn-end-without-start',
        projectionComplete: false,
      }
      next.turns.push(turn)
      created = true
      matchedBy = 'created'
    }
    next.currentTurnOpen = false
    if (!turnIsActive(turn) && turn.endReason !== undefined) {
      return created ? { ...base, state: next, changed: true, turnId: turn.id, createdTurnId: turn.id, settledTurnId: turn.id } : base
    }
    const reasonRaw = event?.data?.reason?.kind
    const reason = typeof reasonRaw === 'string' ? reasonRaw : 'completed'
    const outcomeReason = reason === 'aborted' || reason === 'interrupted' ? 'aborted'
      : reason === 'error' ? 'error' : reason
    const blocks = next.answers?.[turn.id] ?? {}
    const answer = answerFromBlocks(new Map(Object.entries(blocks).map(([key, value]) => [Number(key), value])))
    const message = event?.data?.reason?.error?.message
    const previousReport = typeof turn.report === 'string' && turn.report.length > 0 ? turn.report : undefined
    const preserveReport = previousReport !== undefined && outcomeReason !== 'error'
    settleTurnOutcome(turn, {
      reason: outcomeReason,
      endedAt: eventTime(event, ctx),
      answer: preserveReport ? undefined : answer,
      ...(typeof message === 'string' && message.length > 0 ? { error: message } : {}),
      failedLabel: ctx.turnFailedLabel ?? '本轮出错',
      noOutputLabel: ctx.noOutputLabel ?? '（本轮完成，没有文本输出）',
    })
    if (preserveReport) turn.report = previousReport
    if (next.answers !== undefined) delete next.answers[turn.id]
    if (matchedBy === 'created') turn.projectionComplete = false
    void created
    return {
      ...base,
      state: next,
      changed: true,
      turnId: turn.id,
      ...(created ? { createdTurnId: turn.id } : {}),
      settledTurnId: turn.id,
    }
  }

  // Unknown events still advance the cursor so catch-up cannot spin on them.
  return base
}

/**
 * Derive the display status of a card from the Session authority and the
 * projected turns.  This is the only status policy the UI should read.
 */
export function projectStatusOverlay(
  projection: ProjectionState | { turns: readonly ProjectionTurn[]; incomplete?: boolean } | readonly ProjectionTurn[],
  authority: OverlayAuthority,
): StatusOverlay {
  const turns: readonly ProjectionTurn[] = Array.isArray(projection)
    ? projection as readonly ProjectionTurn[]
    : ((projection as any)?.turns ?? [])
  const incomplete = (Array.isArray(projection) ? false : (projection as any)?.incomplete === true)
    || turns.some(turn => turn.projectionComplete === false)
  const queueLength = typeof authority.queueLength === 'number' && authority.queueLength > 0
    ? authority.queueLength
    : 0
  const base = {
    syncing: authority.syncing === true,
    settling: false,
    unknown: false,
    runningPlaceholder: false,
    incomplete,
    interrupted: authority.interrupted === true,
    queueLength,
  }
  if (authority.pending === true) {
    return { ...base, status: 'needs-input', kind: 'needs-input', reason: 'pending-input' }
  }
  if (!authority.known) {
    const unknown = authority.unknown === true || authority.error !== undefined
    return {
      ...base,
      status: unknown ? 'unknown' : 'syncing',
      kind: unknown ? 'unknown' : 'syncing',
      syncing: true,
      unknown,
      reason: unknown ? 'authority-unknown' : 'authority-pending',
    }
  }
  const lastTurn = turns.length > 0 ? turns[turns.length - 1] : undefined
  const rejectedUnlanded = lastTurn !== undefined && lastTurn.status === 'failed'
    && lastTurn.agentTurn === undefined && lastTurn.promptSeq === undefined
    && lastTurn.requestId !== undefined
    && !turns.some(turn => turnIsActive(turn) || turn.stopRequestedAt !== undefined)
  if (rejectedUnlanded) {
    // A Host-refused prompt never entered any agent turn; its explicit
    // rejection is terminal for this card even while other Session work runs.
    return { ...base, status: 'failed', kind: 'terminal', terminalTurn: lastTurn, reason: 'host-rejected' }
  }
  if (authority.running === true || queueLength > 0) {
    const running = authority.running === true
    const active = turns.some(turn => turn.status === 'running' || turn.status === 'needs-input'
      || turn.status === 'queued' || turn.stopRequestedAt !== undefined)
    return {
      ...base,
      status: running ? 'running' : 'queued',
      kind: running ? 'running' : 'queued',
      runningPlaceholder: !active || !turns.some(turn => turn.status === 'running' || turn.status === 'needs-input'),
      reason: running ? 'session-running' : 'queued-input',
    }
  }
  // Authority is known idle.
  const activeTurns = turns.filter(turn => turnIsActive(turn) || turn.stopRequestedAt !== undefined)
  if (activeTurns.length > 0) {
    return {
      ...base,
      status: 'settling',
      kind: 'settling',
      settling: true,
      syncing: true,
      reason: 'unsettled-turn',
    }
  }
  const terminalTurn = turns.length > 0 ? turns[turns.length - 1] : undefined
  let status: DisplayStatus = 'done'
  if (terminalTurn !== undefined) {
    if (terminalTurn.status === 'failed') status = 'failed'
    else if (terminalTurn.status === 'stopped') status = 'stopped'
    else status = 'done'
  }
  return {
    ...base,
    status,
    kind: 'terminal',
    terminalTurn,
    syncing: base.syncing || base.interrupted,
    reason: 'idle-terminal',
  }
}

/** One fetched events page, as returned by remote.session.events. */
export interface CatchUpPageInput {
  readonly events?: readonly any[]
  readonly records?: readonly any[]
  readonly hasMore?: boolean
  readonly cursor?: number
}

export interface CatchUpPlanInput {
  readonly from?: number
  readonly head: number
  readonly pages?: readonly CatchUpPageInput[]
  /** Explicit signal when the reader gave up before reaching the requested cut. */
  readonly hasGap?: boolean
  readonly budgetExhausted?: boolean
}

export interface CatchUpPlan {
  readonly events: any[]
  readonly cursor: number
  readonly complete: boolean
  readonly gap?: { from: number; to: number }
  readonly hadMore: boolean
  readonly pagesUsed: number
}

function eventsOfPage(page: CatchUpPageInput): any[] {
  if (Array.isArray(page.events)) return page.events.slice()
  if (Array.isArray(page.records)) {
    return page.records.map((record: any) => record?.event ?? record).filter(Boolean)
  }
  return []
}

/**
 * Plan and normalize a bounded cursor catch-up from fetched pages.
 * The IO stays in SessionMirror; this function makes ordering, de-duplication,
 * gap detection and completeness deterministic and testable.
 */
export function planCatchUp(input: CatchUpPlanInput): CatchUpPlan {
  const from = typeof input.from === 'number' ? input.from : -1
  const head = input.head
  const pages = input.pages ?? []
  const bySeq = new Map<number, any>()
  let hadMore = false
  for (const page of pages) {
    if (page?.hasMore === true) hadMore = true
    for (const event of eventsOfPage(page)) {
      if (!event || typeof event.seq !== 'number' || !Number.isFinite(event.seq)) continue
      if (event.seq > from && event.seq <= head && !bySeq.has(event.seq)) bySeq.set(event.seq, event)
    }
  }
  const events = [...bySeq.entries()].sort((left, right) => left[0] - right[0]).map(([, event]) => event)
  let gap: { from: number; to: number } | undefined
  if (input.hasGap === true) gap = { from: from + 1, to: head }
  else if (head > from) {
    if (events.length === 0) gap = { from: from + 1, to: head }
    else {
      const expectedStart = from + 1
      const first = events[0].seq as number
      if (first > expectedStart) gap = { from: expectedStart, to: first - 1 }
      else {
        for (let index = 1; index < events.length; index += 1) {
          const previous = events[index - 1].seq as number
          const current = events[index].seq as number
          if (current > previous + 1) {
            gap = { from: previous + 1, to: current - 1 }
            break
          }
        }
        if (gap === undefined) {
          const last = events[events.length - 1].seq as number
          if (last < head) gap = { from: last + 1, to: head }
        }
      }
    }
  }
  const budgetExhausted = input.budgetExhausted === true || (hadMore && pages.length > 0 && gap === undefined && false)
  const complete = gap === undefined && !budgetExhausted
  let cursor = from
  if (head <= from) cursor = Math.max(from, head)
  else if (events.length > 0) {
    const last = events[events.length - 1].seq as number
    cursor = last === head ? head : last
  }
  return {
    events,
    cursor,
    complete,
    ...(gap === undefined ? {} : { gap }),
    hadMore,
    pagesUsed: pages.length,
  }
}

/** Alias matching the wording of the implementation plan. */
export const planCursorCatchUp = planCatchUp

/**
 * Merge turns that name the same authoritative identity, preserving the richer
 * terminal record and the first occurrence position.
 */
export function mergeTurnIdentities<T extends ProjectionTurn>(turns: readonly T[]): T[] {
  const out: T[] = []
  const keyIndex = new Map<string, number>()
  const identityOf = (turn: T): string => {
    if (typeof turn.requestId === 'string' && turn.requestId.length > 0) return `rpc:${turn.requestId}`
    if (typeof turn.goalId === 'string' && Number.isInteger(turn.goalRevision) && Number.isInteger(turn.goalRound)) {
      return `goal:${turn.goalId}:${turn.goalRevision}:${turn.goalRound}`
    }
    if (typeof turn.agentTurn === 'number') return `agent:${turn.agentTurn}`
    return `id:${turn.id}`
  }
  const score = (turn: T): number => {
    let value = 0
    if (!turnIsActive(turn)) value += 100
    if (typeof turn.report === 'string' && turn.report.length > 0) value += 20
    if (typeof turn.promptSeq === 'number') value += 10
    if (typeof turn.agentTurn === 'number') value += 5
    if (turn.origin !== undefined && turn.origin !== 'legacy') value += 2
    return value
  }
  for (const turn of turns) {
    const key = identityOf(turn)
    const existingIndex = keyIndex.get(key)
    if (existingIndex === undefined) {
      keyIndex.set(key, out.length)
      out.push({ ...turn })
      continue
    }
    const existing = out[existingIndex] as T
    const winner = score(turn) > score(existing) ? turn : existing
    const loser = winner === existing ? turn : existing
    const merged: T = { ...loser, ...winner }
    for (const valueKey of ['requestId', 'agentTurn', 'promptSeq', 'goalId', 'goalRevision', 'goalRound', 'report', 'error', 'endedAt', 'endReason', 'changes', 'resumeOf']) {
      if ((merged as any)[valueKey] === undefined && (loser as any)[valueKey] !== undefined) {
        ;(merged as any)[valueKey] = (loser as any)[valueKey]
      }
    }
    if (Array.isArray(loser.steers) && loser.steers.length > 0) {
      merged.steers = [...(winner.steers ?? []), ...loser.steers]
    }
    out[existingIndex] = merged
  }
  return out
}

/**
 * Adopt a single event as a standalone turn description.
 * Useful for boot-time reconstruction when only one ending event is readable.
 */
export function adoptTurnFromEvent(event: any, ctx: ProjectionContext = {}): ProjectionTurn | undefined {
  if (!event || typeof event.type !== 'string') return undefined
  const empty: ProjectionState = { turns: [] }
  if (event.type === 'user/message') {
    const result = applySessionEvent(empty, event, ctx)
    const created = result.state.turns[0]
    return created === undefined ? undefined : created
  }
  if (event.type === 'turn/end') {
    const result = applySessionEvent(empty, event, ctx)
    return result.state.turns[0]
  }
  return undefined
}
