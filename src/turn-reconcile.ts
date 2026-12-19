/**
 * Small, dependency-free helpers for reconciling a dispatch card with the
 * Session's authoritative turn events.
 *
 * Goal rounds do not carry the dispatch board's ordinary request id.  The
 * helpers here keep that attribution and the terminal-state fold in one place
 * so an optimistic stop cannot permanently hide a later completed turn.
 */

export interface GoalRoundIdentity {
  goalId: string
  revision: number
  round: number
}

/** Read the goal-round identity from a Session user/message event. */
export function goalRoundOf(event: any): GoalRoundIdentity | undefined {
  const source = event?.data?.source
  if (source?.kind !== 'goal') return undefined
  if (typeof source.goalId !== 'string' || source.goalId.length === 0) return undefined
  if (!Number.isInteger(source.revision) || source.revision < 1) return undefined
  if (!Number.isInteger(source.round) || source.round < 1) return undefined
  return { goalId: source.goalId, revision: source.revision, round: source.round }
}

/** Whether a stored turn can still absorb an authoritative Session event. */
export function turnCanReconcile(turn: any): boolean {
  return turn?.status === 'queued' || turn?.status === 'running' || turn?.status === 'needs-input'
    || turn?.stopRequestedAt !== undefined
}

/** Pick the card turn that owns an untagged internal goal round. */
export function pickGoalTurn(turns: readonly any[]): any | undefined {
  const active = turns.filter(turnCanReconcile)
  if (active.length === 0) return undefined
  const live = active.filter(turn => turn.status === 'running' || turn.status === 'needs-input')
  const pool = live.length > 0 ? live : active
  return pool.reduce((best, turn) => (turn.createdAt > best.createdAt ? turn : best), pool[0])
}

/** Apply one authoritative `turn/end` outcome to a card turn in place. */
export function settleTurnOutcome(turn: any, outcome: {
  reason: string
  endedAt: number
  answer?: string
  error?: string
  failedLabel?: string
  noOutputLabel?: string
}): void {
  delete turn.stopRequestedAt
  turn.endReason = outcome.reason
  turn.endedAt = outcome.endedAt
  if (outcome.reason === 'aborted') {
    turn.status = 'stopped'
    if (typeof outcome.answer === 'string' && outcome.answer.length > 0) turn.report = outcome.answer
    return
  }
  if (outcome.reason === 'error') {
    turn.status = 'failed'
    if (typeof outcome.answer === 'string' && outcome.answer.length > 0) turn.report = outcome.answer
    turn.error = typeof outcome.error === 'string' && outcome.error.length > 0
      ? outcome.error
      : (outcome.failedLabel ?? 'turn failed')
    return
  }
  turn.status = 'done'
  turn.report = typeof outcome.answer === 'string' && outcome.answer.length > 0
    ? outcome.answer
    : (outcome.noOutputLabel ?? 'no output')
}
