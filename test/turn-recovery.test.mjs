/**
 * Pure-function tests for recovering a turn's ending from its Session log.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { answerFromBlocks, recoverTurnOutcome } from '../src/turn-recovery.ts'

const textOf = event => event?.data?.message?.content?.find(part => part?.type === 'text')?.text ?? ''

const assistant = (seq, text) => ({
  type: 'assistant/message',
  seq,
  data: { message: { content: [{ type: 'text', text }] } },
})

test('recoverTurnOutcome closes a completed turn with its own answer', () => {
  const events = [
    { type: 'user/message', seq: 10, data: { content: [{ type: 'text', text: '做点什么' }] } },
    assistant(11, '先改这里。'),
    { type: 'turn/end', seq: 12, time: 1_700_000_000_500, data: { turn: 4, reason: { kind: 'completed' } } },
  ]
  assert.deepEqual(recoverTurnOutcome({ promptSeq: 10, agentTurn: 4 }, events, textOf), {
    reason: 'completed',
    answer: '先改这里。',
    endedAt: 1_700_000_000_500,
  })
})

test('recoverTurnOutcome keeps the ending reason and error', () => {
  const events = [
    { type: 'user/message', seq: 10, data: {} },
    assistant(11, '做到一半。'),
    { type: 'turn/end', seq: 12, time: 20, data: { turn: 2, reason: { kind: 'error', error: { message: 'boom' } } } },
  ]
  assert.deepEqual(recoverTurnOutcome({ promptSeq: 10, agentTurn: 2 }, events, textOf), {
    reason: 'error',
    error: 'boom',
    answer: '做到一半。',
    endedAt: 20,
  })
})

test('recoverTurnOutcome refuses a log without this turn\'s ending', () => {
  const events = [
    { type: 'user/message', seq: 10, data: {} },
    assistant(11, '还没结束。'),
  ]
  assert.equal(recoverTurnOutcome({ promptSeq: 10, agentTurn: 4 }, events, textOf), undefined)
  // An ending before the turn's own prompt belongs to an earlier turn.
  const earlier = [
    { type: 'turn/end', seq: 9, time: 10, data: { turn: 3, reason: { kind: 'completed' } } },
    { type: 'user/message', seq: 10, data: {} },
  ]
  assert.equal(recoverTurnOutcome({ promptSeq: 10, agentTurn: 4 }, earlier, textOf), undefined)
  // A different host turn's ending does not close this one.
  const other = [
    { type: 'user/message', seq: 10, data: {} },
    { type: 'turn/end', seq: 12, time: 20, data: { turn: 5, reason: { kind: 'completed' } } },
  ]
  assert.equal(recoverTurnOutcome({ promptSeq: 10, agentTurn: 4 }, other, textOf), undefined)
  assert.equal(recoverTurnOutcome({}, events, textOf), undefined)
})

test('answerFromBlocks merges a short closing line into a long answer', () => {
  const merged = answerFromBlocks(new Map([
    [1, '第一段：'.padEnd(260, '长')],
    [2, '收尾。'],
  ]))
  assert.ok(merged.endsWith('收尾。'))
  assert.ok(merged.includes('第一段：'))
  assert.equal(answerFromBlocks(new Map()), '')
  assert.equal(answerFromBlocks(new Map([[1, '只有一段。']])), '只有一段。')
})
