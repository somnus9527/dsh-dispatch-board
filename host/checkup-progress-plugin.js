/**
 * Read-only progress observer loaded into a 降智测试 headless child through
 * the per-attempt patch. DSH's `--json` projection deliberately publishes only
 * committed messages, so a long first reasoning step otherwise looks frozen.
 * This plugin listens to the runtime's live assistant stream and appends
 * reasoning/text deltas to a sidecar NDJSON file for the parent to tail.
 *
 * It exposes no tools, never edits the conversation, and never changes the
 * final result: the committed `--json` projection remains authoritative.
 */
import { openSync, writeSync, closeSync } from 'node:fs'

export const name = 'checkup-progress-observer'

export function apply(ctx, config = {}) {
  const file = typeof config?.file === 'string' ? config.file : ''
  if (file.length === 0) return
  let fd = null
  try { fd = openSync(file, 'a', 0o600) } catch { return }
  const write = (record) => {
    if (fd === null) return
    try { writeSync(fd, `${JSON.stringify(record)}\n`) } catch { try { closeSync(fd) } catch {} ; fd = null }
  }
  ctx.effect?.(() => () => { if (fd !== null) { try { closeSync(fd) } catch {} ; fd = null } }, 'dispatch-board: checkup progress observer')
  write({ type: 'ready', pid: process.pid, at: Date.now() })
  let step = null
  let turn = null
  ctx.on('agent/assistant-stream', ({ frame }) => {
    if (frame === null || typeof frame !== 'object') return
    if (frame.type === 'start') {
      step = Number.isInteger(frame.step) ? frame.step : step
      turn = Number.isInteger(frame.turn) ? frame.turn : turn
      write({ type: 'stream_start', stream: String(frame.attemptId ?? ''), step, turn, at: Date.now() })
      return
    }
    if (frame.type === 'end') {
      write({ type: 'stream_end', stream: String(frame.attemptId ?? ''), step, turn, outcome: String(frame.outcome?.kind ?? ''), eventType: frame.outcome?.kind === 'committed' ? String(frame.outcome?.eventType ?? '') : undefined, at: Date.now() })
      return
    }
    if (frame.type !== 'chunk') return
    const chunk = frame.chunk
    if (chunk === null || typeof chunk !== 'object' || typeof chunk.text !== 'string' || chunk.text.length === 0) return
    if (chunk.type !== 'reasoning-delta' && chunk.type !== 'text-delta') return
    write({
      type: 'delta', stream: String(frame.attemptId ?? ''), step, turn,
      channel: chunk.type === 'reasoning-delta' ? 'reasoning' : 'text',
      text: chunk.text, at: typeof frame.time === 'number' ? frame.time : Date.now(),
    })
  })
}
