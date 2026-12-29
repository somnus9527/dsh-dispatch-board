import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ASSISTANT_PREVIEW_MAX_CHARS,
  applyAssistantStreamFrame,
  previewFromAssistantBaseline,
} from '../src/assistant-stream-preview.ts'

const at = 1_700_000_000_000
const start = (revision = 1, attemptId = 'attempt-1', turn = 2, step = 3) => ({
  type: 'start', attemptId, revision, turn, step,
})
const chunk = (index, content, revision = index + 2, attemptId = 'attempt-1', time = at + index) => ({
  type: 'chunk', attemptId, revision, index, time, chunk: content,
})

test('live deltas build bounded reasoning and text previews while counting every chunk', () => {
  let update = applyAssistantStreamFrame(undefined, start(), at)
  assert.equal(update.changed, true)
  assert.equal(update.preview?.attemptId, 'attempt-1')
  assert.equal(update.preview?.nextIndex, 0)
  assert.equal(update.preview?.reasoning, '')

  update = applyAssistantStreamFrame(update.preview, chunk(0, { type: 'reasoning-delta', text: '先查' }), at + 10)
  update = applyAssistantStreamFrame(update.preview, chunk(1, { type: 'tool-call-delta', argumentsDelta: '{' }), at + 11)
  update = applyAssistantStreamFrame(update.preview, chunk(2, { type: 'reasoning-delta', text: '日志' }), at + 12)
  update = applyAssistantStreamFrame(update.preview, chunk(3, { type: 'text-delta', text: '结论是' }), at + 13)
  update = applyAssistantStreamFrame(update.preview, chunk(4, { type: 'text-delta', text: '正常' }), at + 14)
  assert.equal(update.preview?.reasoning, '先查日志')
  assert.equal(update.preview?.text, '结论是正常')
  assert.equal(update.preview?.nextIndex, 5)
  assert.equal(update.preview?.revision, 6)
  assert.equal(update.preview?.updatedAt, at + 4, 'activity time follows the newest visible model chunk')

  // Tool-call fragments advance the dense index but never leak into preview text.
  assert.equal(applyAssistantStreamFrame(update.preview, chunk(5, { type: 'tool-call-delta', argumentsDelta: '"x":1' }), at + 15).changed, false)
  // A duplicate index is ignored without corrupting the accumulated text.
  const duplicate = applyAssistantStreamFrame(update.preview, chunk(4, { type: 'text-delta', text: '重复' }), at + 16)
  assert.equal(duplicate.changed, false)
  assert.equal(duplicate.preview?.text, '结论是正常')
})

test('a chunk gap or mismatched attempt drops the preview instead of showing a false mix', () => {
  let update = applyAssistantStreamFrame(undefined, start(), at)
  update = applyAssistantStreamFrame(update.preview, chunk(0, { type: 'text-delta', text: '第一段' }), at + 1)
  const stale = applyAssistantStreamFrame(update.preview, chunk(2, { type: 'text-delta', text: '跳过了' }), at + 2)
  assert.equal(stale.preview, undefined)
  assert.equal(stale.changed, true)
  const wrongAttempt = applyAssistantStreamFrame(
    { ...update.preview },
    chunk(1, { type: 'text-delta', text: '别处' }, 3, 'other-attempt'),
    at + 3,
  )
  assert.equal(wrongAttempt.changed, false)
  assert.equal(wrongAttempt.preview?.text, '第一段')
})

test('end retires only its own attempt and a new start replaces the old preview', () => {
  let update = applyAssistantStreamFrame(undefined, start(), at)
  update = applyAssistantStreamFrame(update.preview, chunk(0, { type: 'text-delta', text: '生成中' }), at + 1)
  const ended = applyAssistantStreamFrame(update.preview, { type: 'end', attemptId: 'attempt-1', revision: 3, index: 1, outcome: { kind: 'committed', eventType: 'assistant/message', seq: 9 } }, at + 2)
  assert.equal(ended.preview, undefined)
  assert.equal(ended.changed, true)
  const wrongEnd = applyAssistantStreamFrame(update.preview, { type: 'end', attemptId: 'other', revision: 3, index: 1, outcome: { kind: 'abandoned' } }, at + 3)
  assert.equal(wrongEnd.preview, update.preview)
  assert.equal(wrongEnd.changed, false)
  const restarted = applyAssistantStreamFrame(update.preview, start(8, 'attempt-2'), at + 4)
  assert.equal(restarted.preview?.attemptId, 'attempt-2')
  assert.equal(restarted.preview?.reasoning, '')
  assert.equal(restarted.preview?.text, '')
  assert.equal(restarted.preview?.nextIndex, 0)
})

test('preview keeps only a bounded tail per channel', () => {
  let update = applyAssistantStreamFrame(undefined, start(), at)
  const head = '开头不应保留'
  update = applyAssistantStreamFrame(update.preview, chunk(0, { type: 'reasoning-delta', text: head }), at + 1)
  update = applyAssistantStreamFrame(update.preview, chunk(1, { type: 'reasoning-delta', text: '思'.repeat(ASSISTANT_PREVIEW_MAX_CHARS + 200) }), at + 2)
  assert.equal(update.preview.reasoning.length, ASSISTANT_PREVIEW_MAX_CHARS)
  assert.equal(update.preview.reasoning.endsWith('思'.repeat(50)), true)
  assert.equal(update.preview.reasoning.includes(head), false)
})

test('reconnect baseline rebuilds compact reasoning/text/tool-call records and continues at nextIndex', () => {
  const baseline = {
    revision: 7,
    activeAttempt: {
      attemptId: 'attempt-old', turn: 2, step: 3, nextIndex: 4, startedAfterSeq: 20,
      stream: [
        { type: 'reasoning-chunks', time0: at, index: 0, dt: [1], texts: ['思', '考'] },
        { type: 'text-chunks', time0: at + 3, index: 1, dt: [1], texts: ['答'] },
        { type: 'tool-call-chunks', time0: at + 5, index: 2, dt: [], id: 'call-1', args: ['{'] },
      ],
    },
  }
  let update = { preview: previewFromAssistantBaseline(baseline, at + 10), changed: true }
  assert.equal(update.preview?.attemptId, 'attempt-old')
  assert.equal(update.preview?.reasoning, '思考')
  assert.equal(update.preview?.text, '答')
  assert.equal(update.preview?.nextIndex, 4)
  assert.equal(update.preview?.revision, 7)
  update = applyAssistantStreamFrame(update.preview, chunk(4, { type: 'text-delta', text: '案' }, 8, 'attempt-old'), at + 11)
  assert.equal(update.preview?.text, '答案')
  assert.equal(update.preview?.nextIndex, 5)
  assert.equal(previewFromAssistantBaseline({ revision: 7 }, at), undefined)
})
