/**
 * Read a turn's ending back out of its Session log.
 *
 * A panel reload loses the live event stream, so a card's turn can stay
 * `running` after the Session already ended. The log still holds that turn's
 * `turn/end` and assistant messages; this module picks the outcome without
 * touching the live tracking state.
 */

/**
 * Answer-tail length, in characters, under which the turn's previous prose
 * block stays part of the answer.
 *
 * A model that delivers a file (or answers a question) often writes the answer
 * beside its last tool call and closes with one short sentence. Treating only
 * the closing sentence as the answer loses the body; a body written before a
 * tool call is long, while a closing sentence is not, so the previous block
 * joins an answer this short.
 */
const ANSWER_TAIL_MERGE_CHARS = 400

/**
 * Shortest earlier block that counts as an answer body rather than narration.
 *
 * Only a real body is worth keeping when the closing sentence is short; a
 * one-line lead-in that happens to be longer than a terse sign-off must stay
 * out of the reply.
 */
const ANSWER_TAIL_MERGE_MIN_PREVIOUS = 200

/**
 * Pick a turn's answer from its assistant text blocks.
 * @param blocks - text keyed by log sequence, in any order.
 * @returns the answer, or an empty string when the turn wrote none.
 */
export function answerFromBlocks(blocks: ReadonlyMap<number, string>): string {
  const texts = [...blocks.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([, text]) => text.trim())
    .filter(text => text.length > 0)
  const tail = texts.at(-1)
  if (tail === undefined) return ''
  const previous = texts.length > 1 ? texts.at(-2) : undefined
  if (tail.length < ANSWER_TAIL_MERGE_CHARS && previous !== undefined
    && previous.length >= ANSWER_TAIL_MERGE_MIN_PREVIOUS && previous.length > tail.length) {
    return `${previous}\n\n${tail}`
  }
  return tail
}

/** Ledger fields the recovery needs from one turn. */
export interface RecoverableTurn {
  readonly promptSeq?: number
  readonly agentTurn?: number
}

/** What the log says about one turn's ending. */
export interface RecoveredOutcome {
  readonly reason: string
  readonly error?: string
  readonly answer: string
  readonly endedAt: number
}

/**
 * Fold one turn's ending out of its Session log.
 *
 * Only a `turn/end` after the turn's own prompt closes it; a log that stops
 * short yields no outcome, so the caller keeps the card running instead of
 * inventing a result.
 * @param turn - ledger turn to resolve.
 * @param events - log events, oldest first.
 * @param textOf - extracts an assistant message's text.
 * @returns the ending, or undefined when the log does not contain it.
 */
export function recoverTurnOutcome(
  turn: RecoverableTurn,
  events: readonly any[],
  textOf: (event: any) => string,
): RecoveredOutcome | undefined {
  const start = turn.promptSeq
  if (typeof start !== 'number') return undefined
  let end: any
  for (const event of events) {
    if (event?.type !== 'turn/end') continue
    if (typeof event.seq !== 'number' || event.seq <= start) continue
    if (turn.agentTurn !== undefined && event.data?.turn !== turn.agentTurn) continue
    end = event
    break
  }
  if (end === undefined) return undefined
  const blocks = new Map<number, string>()
  for (const event of events) {
    if (event?.type !== 'assistant/message') continue
    if (typeof event.seq !== 'number' || event.seq <= start || event.seq >= end.seq) continue
    const text = textOf(event)
    if (text !== '') blocks.set(event.seq, text)
  }
  const reason = typeof end.data?.reason?.kind === 'string' ? end.data.reason.kind : 'completed'
  const message = end.data?.reason?.error?.message
  return {
    reason,
    ...(typeof message === 'string' && message.length > 0 ? { error: message } : {}),
    answer: answerFromBlocks(blocks),
    endedAt: typeof end.time === 'number' ? end.time : Date.now(),
  }
}
