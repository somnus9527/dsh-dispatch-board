/** Pure tests for goal-round attribution and authoritative terminal folding. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { goalRoundOf, pickGoalTurn, settleTurnOutcome, turnCanReconcile } from '../src/turn-reconcile.ts'

test('goalRoundOf reads only valid internal goal identities', () => {
  assert.deepEqual(goalRoundOf({ data: { source: { kind: 'goal', goalId: 'g1', revision: 2, round: 3 } } }), {
    goalId: 'g1', revision: 2, round: 3,
  })
  assert.equal(goalRoundOf({ data: { source: { kind: 'user', rpcId: 'r1' } } }), undefined)
  assert.equal(goalRoundOf({ data: { source: { kind: 'goal', goalId: 'g1', revision: 0, round: 1 } } }), undefined)
})

test('pickGoalTurn prefers the live card turn over a queued turn', () => {
  const queued = { id: 'queued', status: 'queued', createdAt: 20 }
  const running = { id: 'running', status: 'running', createdAt: 10 }
  assert.equal(pickGoalTurn([queued, running]), running)
  assert.equal(turnCanReconcile({ status: 'stopped', stopRequestedAt: 30 }), true)
})

test('settleTurnOutcome overrides an optimistic stop with the Session ending', () => {
  const turn = { status: 'running', stopRequestedAt: 100, report: 'old' }
  settleTurnOutcome(turn, { reason: 'completed', endedAt: 200, answer: '真实完成' })
  assert.deepEqual(turn, { status: 'done', endReason: 'completed', endedAt: 200, report: '真实完成' })
})

test('settleTurnOutcome keeps aborted as stopped and records failures', () => {
  const stopped = { status: 'running', stopRequestedAt: 1 }
  settleTurnOutcome(stopped, { reason: 'aborted', endedAt: 2 })
  assert.equal(stopped.status, 'stopped')
  const failed = { status: 'running' }
  settleTurnOutcome(failed, { reason: 'error', endedAt: 3, error: 'boom' })
  assert.deepEqual(failed, { status: 'failed', endReason: 'error', endedAt: 3, error: 'boom' })
})
