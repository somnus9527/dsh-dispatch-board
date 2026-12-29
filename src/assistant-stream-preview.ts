/**
 * Bounded, display-only preview of one live assistant attempt.
 *
 * DSH publishes process-local reasoning/text deltas before it commits the
 * authoritative assistant/message.  The dispatch board mirrors those deltas
 * only to show progress; nothing in this module is durable, counted as a
 * process fact, or used to assemble the final answer.
 */

export interface AssistantStreamPreview {
  attemptId: string
  /** Revision of the latest frame folded into this preview. */
  revision: number
  turn: number
  step: number
  /** Dense index expected for the next live chunk. */
  nextIndex: number
  reasoning: string
  text: string
  updatedAt: number
}

export interface AssistantPreviewUpdate {
  preview: AssistantStreamPreview | undefined
  /** Whether the visible preview changed and the card should repaint (possibly throttled). */
  changed: boolean
}

/** Keep only the tail of each channel: the preview is for "what is it doing now", not history. */
export const ASSISTANT_PREVIEW_MAX_CHARS = 2000

function tailText(current: string, addition: string): string {
  if (addition.length === 0) return current
  const next = current + addition
  if (next.length <= ASSISTANT_PREVIEW_MAX_CHARS) return next
  let start = next.length - ASSISTANT_PREVIEW_MAX_CHARS
  // Do not begin on the low half of a surrogate pair.
  const code = next.charCodeAt(start)
  if (code >= 0xdc00 && code <= 0xdfff) start += 1
  return next.slice(start)
}

function asText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function startState(frame: any, now: number): AssistantStreamPreview | undefined {
  if (!frame || frame.type !== 'start') return undefined
  if (typeof frame.attemptId !== 'string' || frame.attemptId.length === 0) return undefined
  if (typeof frame.turn !== 'number' || !Number.isInteger(frame.turn) || frame.turn < 0) return undefined
  if (typeof frame.step !== 'number' || !Number.isInteger(frame.step) || frame.step < 0) return undefined
  return {
    attemptId: frame.attemptId,
    revision: typeof frame.revision === 'number' && Number.isFinite(frame.revision) ? frame.revision : 0,
    turn: frame.turn,
    step: frame.step,
    nextIndex: 0,
    reasoning: '',
    text: '',
    updatedAt: now,
  }
}

/** Fold one visible delta without changing the dense chunk counter. */
function appendVisible(preview: AssistantStreamPreview, chunk: any): boolean {
  if (!chunk || typeof chunk !== 'object') return false
  if (chunk.type === 'reasoning-delta') {
    const text = asText(chunk.text)
    if (text === undefined || text.length === 0) return false
    preview.reasoning = tailText(preview.reasoning, text)
    return true
  }
  if (chunk.type === 'text-delta') {
    const text = asText(chunk.text)
    if (text === undefined || text.length === 0) return false
    preview.text = tailText(preview.text, text)
    return true
  }
  return false
}

/**
 * Apply one live assistant-stream frame from `remote.session.follow`.
 *
 * Start replaces any previous attempt.  Chunks are accepted only at the dense
 * index; a real gap drops the preview rather than showing a misleading mix.
 * End always retires a matching attempt, and a committed durable
 * `assistant/message` independently clears it on the Board side.
 */
export function applyAssistantStreamFrame(
  current: AssistantStreamPreview | undefined,
  frame: any,
  now: number,
): AssistantPreviewUpdate {
  if (!frame || typeof frame !== 'object') return { preview: current, changed: false }
  if (frame.type === 'start') {
    const next = startState(frame, now)
    return next === undefined ? { preview: current, changed: false } : { preview: next, changed: true }
  }
  if (frame.type === 'chunk') {
    if (current === undefined || frame.attemptId !== current.attemptId) {
      return { preview: current, changed: false }
    }
    if (typeof frame.index !== 'number' || !Number.isInteger(frame.index) || frame.index < 0) {
      return { preview: current, changed: false }
    }
    if (frame.index < current.nextIndex) return { preview: current, changed: false }
    if (frame.index > current.nextIndex) return { preview: undefined, changed: true }
    current.nextIndex += 1
    if (typeof frame.revision === 'number' && Number.isFinite(frame.revision)) current.revision = frame.revision
    const visible = appendVisible(current, frame.chunk)
    if (visible) {
      current.updatedAt = typeof frame.time === 'number' && Number.isFinite(frame.time) && frame.time > 0
        ? frame.time
        : now
    }
    return { preview: current, changed: visible }
  }
  if (frame.type === 'end') {
    if (current === undefined || frame.attemptId !== current.attemptId) {
      return { preview: current, changed: false }
    }
    return { preview: undefined, changed: true }
  }
  return { preview: current, changed: false }
}

/** Expand the compact detached stream records carried by a reconnect baseline. */
function expandBaselineStream(stream: readonly any[], limit: number): any[] {
  const chunks: any[] = []
  for (const record of stream) {
    if (chunks.length >= limit) break
    if (!record || typeof record !== 'object') continue
    if (record.type === 'reasoning-chunks' || record.type === 'text-chunks') {
      const texts = Array.isArray(record.texts) ? record.texts : []
      const type = record.type === 'reasoning-chunks' ? 'reasoning-delta' : 'text-delta'
      for (const text of texts) {
        if (chunks.length >= limit) break
        chunks.push({ type, text: typeof text === 'string' ? text : '' })
      }
    } else if (record.type === 'tool-call-chunks') {
      const members = Array.isArray(record.args) ? record.args : []
      for (let index = 0; index < members.length && chunks.length < limit; index += 1) {
        chunks.push({ type: 'tool-call-delta' })
      }
    } else if (record.type === 'chunk') {
      chunks.push(record.chunk)
    }
  }
  return chunks.slice(0, limit)
}

/**
 * Rebuild an active attempt preview from the opening snapshot baseline.
 *
 * The baseline carries only the compact stream members already represented by
 * `nextIndex`; later live chunks continue from that index.  Missing or
 * malformed baselines simply mean no preview until the next attempt starts.
 */
export function previewFromAssistantBaseline(baseline: any, now: number): AssistantStreamPreview | undefined {
  const attempt = baseline?.activeAttempt
  if (!attempt || typeof attempt !== 'object') return undefined
  const preview = startState({
    type: 'start',
    attemptId: attempt.attemptId,
    revision: baseline.revision,
    turn: attempt.turn,
    step: attempt.step,
  }, now)
  if (preview === undefined) return undefined
  const count = typeof attempt.nextIndex === 'number' && Number.isInteger(attempt.nextIndex) && attempt.nextIndex >= 0
    ? attempt.nextIndex
    : 0
  if (count === 0) return preview
  const stream = Array.isArray(attempt.stream) ? attempt.stream : []
  for (const chunk of expandBaselineStream(stream, count)) {
    preview.nextIndex += 1
    appendVisible(preview, chunk)
  }
  return preview
}
