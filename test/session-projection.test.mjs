/**
 * Table-driven tests for the pure Session -> card projector.
 * Every rule in docs/session-mirror-plan.md §7 / §13.1 is exercised here
 * without DOM, React or a transport.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  adoptTurnFromEvent,
  applySessionEvent,
  classifyUserMessage,
  isPureContextKind,
  mergeTurnIdentities,
  planCatchUp,
  projectStatusOverlay,
  userMessageText,
} from '../src/session-projection.ts'

const at = 1_700_000_000_000
const ev = (type, seq, data, time = at + seq) => ({ type, seq, time, data })
const userMsg = (seq, kind, rpcId, text, extra = {}) => ev('user/message', seq, {
  role: 'user',
  source: { kind, ...(rpcId === undefined ? {} : { rpcId }), ...extra.source },
  content: [{ type: 'text', text }],
  ...extra.data,
})
const assistant = (seq, turn, text, extra = {}) => ev('assistant/message', seq, {
  turn, step: 1,
  message: { role: 'assistant', content: [{ type: 'text', text }, ...(extra.content ?? [])] },
  ...extra.data,
})
const turnStart = (seq, turn) => ev('turn/start', seq, { turn })
const turnEnd = (seq, turn, kind = 'completed', extra = {}) => ev('turn/end', seq, {
  turn, reason: { kind, ...(kind === 'error' ? { error: { message: extra.message ?? 'boom' } } : {}) }, ...extra.data,
})

function run(state, events, ctx = {}) {
  let current = state
  let last
  for (const event of events) {
    last = applySessionEvent(current, event, ctx)
    current = last.state
  }
  return { state: current, last }
}

test('turn/start records the current agent turn and does not create a turn alone', () => {
  const res = applySessionEvent({ turns: [] }, turnStart(0, 3))
  assert.equal(res.changed, true)
  assert.equal(res.state.currentAgentTurn, 3)
  assert.equal(res.state.turns.length, 0)
  assert.equal(res.cursor, 0)
})

test('turn/start provisionally claims the sole queued local prompt while awaiting its message', () => {
  const local = {
    id: 'local', task: '派单', status: 'queued', createdAt: at, startedAt: at,
    requestId: 'rpc-local', origin: 'board',
  }
  const started = applySessionEvent({ turns: [local] }, turnStart(0, 4))
  assert.equal(started.state.turns.length, 1)
  assert.equal(started.state.turns[0].status, 'running')
  assert.equal(started.state.turns[0].provisionalAgentTurn, 4)
  assert.equal(started.state.turns[0].agentTurn, undefined, 'not authoritative until the message confirms')
  assert.equal(started.state.turns[0].provisionalRejected, undefined)
  const overlay = projectStatusOverlay(started.state, { known: true, running: true })
  assert.equal(overlay.runningPlaceholder, false, 'the provisional local turn clears the syncing placeholder')

  const followed = run(started.state, [userMsg(1, 'user', 'rpc-local', '派单')])
  assert.equal(followed.state.turns.length, 1, 'the matching message binds rather than creating a second turn')
  assert.equal(followed.state.turns[0].status, 'running')
  assert.equal(followed.state.turns[0].agentTurn, 4)
  assert.equal(followed.state.turns[0].provisionalAgentTurn, undefined)
  assert.equal(followed.state.turns[0].provisionalRejected, undefined)
  assert.equal(followed.state.turns[0].promptSeq, 1)
})

test('turn/start does not guess when more than one local prompt is queued', () => {
  const turns = [
    { id: 'a', task: 'a', status: 'queued', createdAt: at, requestId: 'rpc-a', origin: 'board' },
    { id: 'b', task: 'b', status: 'queued', createdAt: at + 1, requestId: 'rpc-b', origin: 'board' },
  ]
  const res = applySessionEvent({ turns }, turnStart(0, 2))
  assert.equal(res.state.turns.every(turn => turn.status === 'queued'), true)
  assert.equal(res.state.turns.every(turn => turn.provisionalAgentTurn === undefined), true)
  assert.equal(projectStatusOverlay(res.state, { known: true, running: true }).runningPlaceholder, true)
})

test('an external user message disproves the provisional claim without corrupting either turn', () => {
  const local = {
    id: 'local', task: '本地派单', status: 'queued', createdAt: at,
    requestId: 'rpc-local', origin: 'board',
  }
  const started = applySessionEvent({ turns: [local] }, turnStart(0, 4))
  const external = applySessionEvent(started.state, userMsg(1, 'user', 'rpc-other', '外部先发的消息'))
  assert.equal(external.state.turns.length, 2)
  const mine = external.state.turns.find(turn => turn.id === 'local')
  const theirs = external.state.turns.find(turn => turn.id !== 'local')
  assert.equal(mine.status, 'queued')
  assert.equal(mine.provisionalAgentTurn, 4)
  assert.equal(mine.provisionalRejected, true)
  assert.equal(mine.requestId, 'rpc-local')
  assert.equal(theirs.status, 'running')
  assert.equal(theirs.requestId, 'rpc-other')
  assert.equal(theirs.agentTurn, 4)
  assert.equal(theirs.origin, 'user')

  // The local prompt really starts in the next agent turn; the new start
  // reclaims it and its own message confirms the identity.
  const nextStart = applySessionEvent(external.state, turnStart(2, 5))
  const reclaimed = nextStart.state.turns.find(turn => turn.id === 'local')
  assert.equal(reclaimed.status, 'running')
  assert.equal(reclaimed.provisionalAgentTurn, 5)
  assert.equal(reclaimed.provisionalRejected, undefined)
  const confirmed = applySessionEvent({ ...nextStart.state, currentTurnOpen: false, currentAgentTurn: undefined }, userMsg(3, 'user', 'rpc-local', '本地派单'))
  const settledMine = confirmed.state.turns.find(turn => turn.id === 'local')
  assert.equal(settledMine.agentTurn, 5)
  assert.equal(settledMine.promptSeq, 3)
  assert.equal(settledMine.provisionalAgentTurn, undefined)
})

test('turn/end settles a provisional local claim when the turn ended before its prompt was written', () => {
  const local = {
    id: 'local', task: '本地派单', status: 'queued', createdAt: at, startedAt: at,
    stopRequestedAt: at + 5,
    requestId: 'rpc-local', origin: 'board',
  }
  const started = applySessionEvent({ turns: [local] }, turnStart(0, 6))
  const ended = applySessionEvent(started.state, turnEnd(1, 6, 'aborted'))
  assert.equal(ended.state.turns.length, 1, 'no second missing-history placeholder for the same agent turn')
  const mine = ended.state.turns.find(turn => turn.id === 'local')
  assert.equal(mine.status, 'stopped')
  assert.equal(mine.agentTurn, 6)
  assert.equal(mine.endReason, 'aborted')
  assert.equal(mine.task, '本地派单')
  assert.equal(mine.provisionalAgentTurn, undefined)
  assert.equal(mine.provisionalRejected, undefined)
  assert.equal(mine.stopRequestedAt, undefined)
  assert.equal(mine.projectionComplete, undefined)
  assert.equal(ended.settledTurnId, 'local')
  const overlay = projectStatusOverlay(ended.state, { known: true, running: false })
  assert.equal(overlay.status, 'stopped')
  assert.equal(overlay.incomplete, false)
})

test('a disproved provisional claim stays queued when the external turn ends', () => {
  const local = {
    id: 'local', task: '本地派单', status: 'queued', createdAt: at,
    requestId: 'rpc-local', origin: 'board',
  }
  const started = applySessionEvent({ turns: [local] }, turnStart(0, 6))
  const external = applySessionEvent(started.state, userMsg(1, 'user', 'rpc-other', '外部先发的消息'))
  const ended = applySessionEvent(external.state, turnEnd(2, 6, 'completed'))
  const mine = ended.state.turns.find(turn => turn.id === 'local')
  assert.equal(mine.status, 'queued')
  assert.equal(mine.provisionalRejected, true)
  assert.notEqual(ended.settledTurnId, 'local')
  const other = ended.state.turns.find(turn => turn.id !== 'local')
  assert.equal(other.status, 'done')
  assert.equal(other.agentTurn, 6)
  assert.equal(other.requestId, 'rpc-other')
})

test('injected context after turn/start leaves the provisional claim waiting for the user message', () => {
  const local = {
    id: 'local', task: '派单', status: 'queued', createdAt: at,
    requestId: 'rpc-local', origin: 'board',
  }
  const started = applySessionEvent({ turns: [local] }, turnStart(0, 2))
  const ctx = applySessionEvent(started.state, userMsg(1, 'time-context', undefined, '当前时间'))
  assert.equal(ctx.state.turns.length, 1)
  assert.equal(ctx.state.turns[0].status, 'running')
  assert.equal(ctx.state.turns[0].provisionalAgentTurn, 2)
  assert.equal(ctx.state.turns[0].provisionalRejected, undefined)
  // A non-pure source kind is still injected context while the announced turn
  // is open; it must neither create a system turn nor reject the local claim.
  const agentCtx = applySessionEvent(ctx.state, userMsg(2, 'agent', undefined, '项目约定'))
  assert.equal(agentCtx.state.turns.length, 1)
  assert.equal(agentCtx.classification?.action, 'context')
  assert.equal(agentCtx.state.turns[0].provisionalAgentTurn, 2)
  assert.equal(agentCtx.state.turns[0].provisionalRejected, undefined)
  const confirmed = applySessionEvent(agentCtx.state, userMsg(3, 'user', 'rpc-local', '派单'))
  assert.equal(confirmed.state.turns[0].provisionalAgentTurn, undefined)
  assert.equal(confirmed.state.turns[0].promptSeq, 3)
})

test('unknown user rpcId outside a turn opens an origin=user turn with full identity', () => {
  const event = userMsg(4, 'user', 'rpc-ext-1', '外部输入的任务')
  const res = applySessionEvent({ turns: [], currentAgentTurn: 2 }, event)
  assert.equal(res.changed, true)
  assert.equal(res.createdTurnId, res.turnId)
  assert.equal(res.state.turns.length, 1)
  const turn = res.state.turns[0]
  assert.equal(turn.origin, 'user')
  assert.equal(turn.task, '外部输入的任务')
  assert.equal(turn.requestId, 'rpc-ext-1')
  assert.equal(turn.agentTurn, 2)
  assert.equal(turn.promptSeq, 4)
  assert.equal(turn.status, 'running')
  assert.equal(turn.startedAt, event.time)
  assert.equal(turn.projectionComplete, true)
})

test('user message content filters non-text blocks when deriving the task', () => {
  const event = ev('user/message', 1, {
    source: { kind: 'user', rpcId: 'rpc-img' },
    content: [{ type: 'image', data: 'x' }, { type: 'text', text: '看这张图' }],
  })
  assert.equal(userMessageText(event), '看这张图')
  const turn = applySessionEvent({ turns: [] }, event).state.turns[0]
  assert.equal(turn.task, '看这张图')
})

test('known requestId binds a queued card turn without overwriting its clock', () => {
  const turn = {
    id: 't1', task: '本卡派发', status: 'queued', createdAt: at, startedAt: at - 5,
    requestId: 'rpc-board', origin: 'board',
  }
  const res = applySessionEvent({ turns: [turn], currentAgentTurn: 4 }, userMsg(10, 'user', 'rpc-board', '本卡派发'))
  assert.equal(res.state.turns.length, 1)
  const bound = res.state.turns[0]
  assert.equal(bound.status, 'running')
  assert.equal(bound.promptSeq, 10)
  assert.equal(bound.agentTurn, 4)
  assert.equal(bound.startedAt, at - 5)
  assert.notEqual(bound.id, undefined)
})

test('a replay of an already terminal turn ignores the old user message', () => {
  const turn = {
    id: 't1', task: '旧任务', status: 'done', createdAt: at, report: '旧回复', endReason: 'completed',
    requestId: 'rpc-old', agentTurn: 1, promptSeq: 5, origin: 'board',
  }
  const res = applySessionEvent({ turns: [turn] }, userMsg(5, 'user', 'rpc-old', '旧任务'))
  assert.equal(res.changed, false)
  assert.equal(res.state.turns[0].status, 'done')
  assert.equal(res.state.turns[0].report, '旧回复')
})

test('unknown rpcId in the same active agentTurn steers instead of creating a turn', () => {
  const state = {
    turns: [{ id: 't1', task: '正在跑', status: 'running', createdAt: at, agentTurn: 1, promptSeq: 1, origin: 'board' }],
    currentAgentTurn: 1,
  }
  const first = applySessionEvent(state, userMsg(5, 'user', 'rpc-steer', '先改这个'))
  assert.equal(first.state.turns.length, 1)
  assert.equal(first.steered, true)
  assert.deepEqual(first.state.turns[0].steers, [{ text: '先改这个', at: at + 5, seq: 5 }])
  assert.equal(first.state.turns[0].status, 'running')
  // A replayed copy at a later seq is folded once, not appended twice.
  const second = applySessionEvent(first.state, { ...userMsg(5, 'user', 'rpc-steer', '先改这个'), seq: 6, time: at + 6 })
  assert.equal(second.state.turns.length, 1)
  assert.equal(second.state.turns[0].steers.length, 2) // different seq = a real second steer
  const third = applySessionEvent(second.state, { ...userMsg(5, 'user', 'rpc-steer', '先改这个'), seq: 7, time: at + 6 })
  assert.equal(third.changed, false, 'same text at the same timestamp is treated as a duplicate replay')
})

test('steered queued row is promoted into the active turn and removed from the queue', () => {
  const state = {
    turns: [
      { id: 'live', task: '跑着', status: 'running', createdAt: at, agentTurn: 2, promptSeq: 1, origin: 'board' },
      { id: 'queued', task: '插一句', status: 'queued', createdAt: at + 1, requestId: 'rpc-q', steering: true, steerAtTurn: 2, origin: 'board' },
    ],
    currentAgentTurn: 2,
  }
  const res = applySessionEvent(state, userMsg(6, 'user', 'rpc-q', '插一句'))
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.state.turns[0].id, 'live')
  assert.deepEqual(res.state.turns[0].steers?.[0]?.text, '插一句')
  assert.deepEqual(res.removedTurnIds, ['queued'])
})

test('steering row whose turn already ended becomes its own running turn', () => {
  const state = {
    turns: [
      { id: 'live', task: '早已结束', status: 'done', createdAt: at, agentTurn: 1, promptSeq: 1, origin: 'board' },
      { id: 'queued', task: '下一轮', status: 'queued', createdAt: at + 1, requestId: 'rpc-q', steering: true, steerAtTurn: 1, origin: 'board' },
    ],
    currentAgentTurn: 2,
  }
  const res = applySessionEvent(state, userMsg(9, 'user', 'rpc-q', '下一轮'))
  assert.equal(res.state.turns.length, 2)
  const turn = res.state.turns.find(item => item.id === 'queued')
  assert.equal(turn.status, 'running')
  assert.equal(turn.agentTurn, 2)
  assert.equal(turn.promptSeq, 9)
  assert.equal(turn.steering, undefined)
})

test('goal rounds attribute by identity, open new rounds after a done turn, and survive bad data', () => {
  const goal = (seq, round, text, revision = 1) => ev('user/message', seq, {
    role: 'user',
    source: { kind: 'goal', goalId: 'g1', revision, round },
    content: [{ type: 'text', text }],
  })
  const first = run({ turns: [] }, [turnStart(0, 1), goal(1, 1, '继续目标')])
  assert.equal(first.state.turns.length, 1)
  assert.equal(first.state.turns[0].origin, 'goal')
  assert.deepEqual([first.state.turns[0].goalId, first.state.turns[0].goalRevision, first.state.turns[0].goalRound], ['g1', 1, 1])
  // Same goal identity replay binds the existing turn.
  const replay = applySessionEvent(first.state, goal(1, 1, '继续目标'))
  assert.equal(replay.changed, false)
  assert.equal(replay.state.turns.length, 1)
  // Previous turn is done, a new goal round opens a new turn.
  const done = run(first.state, [turnEnd(2, 1), turnStart(3, 2), goal(4, 2, '第二轮继续')])
  assert.equal(done.state.turns.length, 2)
  assert.equal(done.state.turns[1].origin, 'goal')
  assert.equal(done.state.turns[1].goalRound, 2)
  assert.equal(done.state.turns[1].status, 'running')
  // Bad goal identity (missing goalId) does not crash or invent goal fields.
  const bad = run({ turns: [] }, [turnStart(0, 1), userMsg(1, 'goal', undefined, '坏数据', { source: { goalId: '', revision: 1, round: 1 } })])
  assert.equal(bad.state.turns.length, 1)
  assert.equal(bad.state.turns[0].goalId, undefined)
  assert.equal(bad.state.turns[0].origin, 'system')
})

test('malformed goal inside an active turn is folded as context, not a second turn', () => {
  const state = {
    turns: [{ id: 't1', task: '在跑', status: 'running', createdAt: at, agentTurn: 1, promptSeq: 1, origin: 'board' }],
    currentAgentTurn: 1,
  }
  const res = applySessionEvent(state, ev('user/message', 2, {
    source: { kind: 'goal', goalId: '', revision: 1, round: 1 }, content: [{ type: 'text', text: 'bad' }],
  }))
  assert.equal(res.changed, false)
  assert.equal(res.classification.action, 'context')
  assert.equal(res.state.turns.length, 1)
})

test('subagent-settled and agent-message wake new system turns with source labels', () => {
  const settled = ev('user/message', 1, {
    role: 'user',
    source: { kind: 'subagent-settled', summary: '后台子任务回执续跑', senderSessionId: 'child-1' },
    content: [{ type: 'text', text: 'Background subagent finished' }],
  })
  const res = run({ turns: [] }, [turnStart(0, 4), settled])
  assert.equal(res.state.turns.length, 1)
  const turn = res.state.turns[0]
  assert.equal(turn.origin, 'system')
  assert.equal(turn.sourceKind, 'subagent-settled')
  assert.equal(turn.agentTurn, 4)
  assert.equal(turn.task, '后台子任务回执续跑')
  assert.equal(turn.status, 'running')
  // Same turn injection is not a second turn.
  const inTurn = applySessionEvent(res.state, ev('user/message', 2, {
    source: { kind: 'agent-message', form: 'relay', senderSessionId: 'child-2' },
    content: [{ type: 'text', text: 'Agent child-2 sent a message: hi' }],
  }))
  assert.equal(inTurn.state.turns.length, 1)
  assert.equal(inTurn.changed, false)
  assert.equal(inTurn.classification.action, 'context')
  // A new agentTurn opened by agent-message creates another system turn.
  const nextTurn = run(res.state, [turnEnd(2, 4), turnStart(3, 5), ev('user/message', 4, {
    source: { kind: 'agent-message', form: 'relay', senderSessionId: 'child-3' },
    content: [{ type: 'text', text: 'Agent child-3 sent a message: next' }],
  })])
  assert.equal(nextTurn.state.turns.length, 2)
  assert.equal(nextTurn.state.turns[1].origin, 'system')
  assert.equal(nextTurn.state.turns[1].sourceKind, 'agent-message')
  assert.equal(nextTurn.state.turns[1].agentTurn, 5)
})

test('pure injected context kinds never create turns and still advance the cursor', () => {
  const kinds = [
    'time-context', 'runtime-context', 'skill-catalog', 'agent-instructions', 'model-selection',
    'tmux-context', 'session-reference', 'skill-invocation', 'plan-mode', 'user-approval',
    'plugin', 'plugin:goal', 'plugin:custom/x',
  ]
  for (const kind of kinds) {
    assert.equal(isPureContextKind(kind), true, `${kind} should be pure context`)
    const res = applySessionEvent({ turns: [], currentAgentTurn: 2 }, userMsg(3, kind, undefined, 'ctx'))
    assert.equal(res.state.turns.length, 0, `${kind} must not create a turn`)
    assert.equal(res.changed, false)
    assert.equal(res.cursor, 3, `${kind} must still advance the cursor`)
  }
  // Context inside a running turn folds there without touching its status.
  const state = {
    turns: [{ id: 't1', task: '在跑', status: 'running', createdAt: at, agentTurn: 2, promptSeq: 1, origin: 'board' }],
    currentAgentTurn: 2,
  }
  const res = applySessionEvent(state, userMsg(4, 'time-context', undefined, 'time'))
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.state.turns[0].status, 'running')
})

test('unknown new source creates a conservative system placeholder; unknown inside a live turn is context', () => {
  const wake = ev('user/message', 1, {
    source: { kind: 'mystery-wake', label: '神秘唤醒' },
    content: [{ type: 'text', text: 'wake up' }],
  })
  const res = run({ turns: [], currentAgentTurn: 7 }, [turnStart(0, 7), wake])
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.state.turns[0].origin, 'system')
  assert.equal(res.state.turns[0].sourceKind, 'mystery-wake')
  assert.equal(res.state.turns[0].agentTurn, 7)
  assert.ok(res.state.turns[0].task.length > 0)
  const inTurn = applySessionEvent(res.state, ev('user/message', 2, {
    source: { kind: 'mystery-context' }, content: [{ type: 'text', text: 'mid-turn' }],
  }))
  assert.equal(inTurn.state.turns.length, 1)
  assert.equal(inTurn.classification.action, 'context')
})

test('assistant with no prior turn creates an incomplete placeholder and answers are assembled at end', () => {
  const longBody = `## 结论\n\n${'正文很长。'.repeat(80)}`
  const events = [
    assistant(20, 6, longBody, { content: [] }),
    assistant(21, 6, '收尾。'),
    turnEnd(22, 6),
  ]
  const { state } = run({ turns: [] }, events)
  assert.equal(state.turns.length, 1)
  const turn = state.turns[0]
  assert.equal(turn.agentTurn, 6)
  assert.equal(turn.status, 'done')
  assert.equal(turn.endReason, 'completed')
  assert.equal(turn.projectionComplete, false)
  assert.ok(turn.report.includes('正文很长'))
  assert.ok(turn.report.endsWith('收尾。'))
  assert.ok(turn.endedAt === at + 22)
})

test('assistant in an active unpinned turn binds its agentTurn instead of creating a duplicate', () => {
  const state = {
    turns: [{ id: 'seed', task: '长轮', status: 'running', createdAt: at, requestId: 'rpc-cut', origin: 'board' }],
  }
  const res = run(state, [assistant(500, 7, '已经写了一半的结论'), turnEnd(501, 7)])
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.state.turns[0].id, 'seed')
  assert.equal(res.state.turns[0].agentTurn, 7)
  assert.equal(res.state.turns[0].status, 'done')
  assert.equal(res.state.turns[0].report, '已经写了一半的结论')
})

test('existing authoritative terminal turn keeps its report across replay', () => {
  const state = {
    turns: [{
      id: 't1', task: '旧轮', status: 'done', createdAt: at, agentTurn: 2, promptSeq: 1,
      endReason: 'completed', report: '原报告', origin: 'board',
    }],
  }
  const res = run(state, [assistant(2, 2, '新文本'), turnEnd(3, 2)])
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.state.turns[0].report, '原报告')
  assert.equal(res.state.turns[0].status, 'done')
})

test('turn/end maps completed/error/aborted/max-tokens and never kills another turn', () => {
  const state = {
    turns: [
      { id: 't1', task: 'a', status: 'running', createdAt: at, agentTurn: 1, promptSeq: 1, origin: 'board' },
      { id: 't2', task: 'b', status: 'running', createdAt: at + 2, agentTurn: 2, promptSeq: 2, origin: 'board' },
    ],
    currentAgentTurn: 2,
  }
  const err = applySessionEvent(state, turnEnd(3, 2, 'error', { message: 'boom' }))
  assert.equal(err.state.turns[0].status, 'running')
  assert.equal(err.state.turns[1].status, 'failed')
  assert.equal(err.state.turns[1].error, 'boom')
  const abort = applySessionEvent(err.state, turnEnd(4, 1, 'aborted'))
  assert.equal(abort.state.turns[0].status, 'stopped')
  assert.equal(abort.state.turns[0].endReason, 'aborted')
  const maxTokens = applySessionEvent({
    turns: [{ id: 't3', task: 'c', status: 'running', createdAt: at, agentTurn: 3, promptSeq: 5, origin: 'board' }],
  }, turnEnd(6, 3, 'max-tokens'))
  assert.equal(maxTokens.state.turns[0].status, 'done')
  assert.equal(maxTokens.state.turns[0].endReason, 'max-tokens')
})

test('turn/end without any prior events creates a minimal terminal turn and does not stay running', () => {
  const res = applySessionEvent({ turns: [] }, turnEnd(9, 5, 'completed'))
  assert.equal(res.state.turns.length, 1)
  const turn = res.state.turns[0]
  assert.equal(turn.agentTurn, 5)
  assert.equal(turn.status, 'done')
  assert.equal(turn.projectionComplete, false)
  assert.equal(turn.endReason, 'completed')
})

test('turn/end with ambiguous unpinned turns does not close either turn', () => {
  const state = {
    turns: [
      { id: 'a', task: 'a', status: 'running', createdAt: at, origin: 'user' },
      { id: 'b', task: 'b', status: 'running', createdAt: at + 1, origin: 'user' },
    ],
  }
  const res = applySessionEvent(state, turnEnd(3, 4))
  assert.equal(res.state.turns[0].status, 'running')
  assert.equal(res.state.turns[1].status, 'running')
  assert.equal(res.state.turns.length, 3)
  assert.equal(res.state.turns[2].agentTurn, 4)
  assert.equal(res.state.turns[2].status, 'done')
})

test('tool events bind by agentTurn and unknown events advance the cursor', () => {
  const state = {
    turns: [{ id: 't1', task: 'a', status: 'running', createdAt: at, agentTurn: 1, promptSeq: 1, origin: 'board' }],
  }
  const res = run(state, [
    ev('tool/call', 2, { turn: 1, callId: 'c1', name: 'bash', arguments: '{}' }),
    ev('tool/result', 3, { turn: 1, callId: 'c1', message: { toolCallId: 'c1' } }),
    ev('workspace/changes', 4, { turn: 1 }),
    ev('some/unknown', 5, {}),
  ])
  assert.equal(res.state.turns.length, 1)
  assert.equal(res.last.cursor, 5)
  assert.equal(res.last.changed, false)
})

test('duplicate seq is ignored and a live gap is reported without applying', () => {
  const first = applySessionEvent({ turns: [] }, turnStart(0, 1))
  const dup = applySessionEvent(first.state, turnStart(0, 9))
  assert.equal(dup.changed, false)
  assert.equal(dup.state.currentAgentTurn, 1)
  const gap = applySessionEvent(first.state, turnStart(3, 2))
  assert.equal(gap.changed, false)
  assert.deepEqual(gap.gap, { expected: 1, actual: 3 })
  assert.equal(gap.state.currentAgentTurn, 1)
  assert.equal(gap.cursor, 0)
  // Bounded historical catch-up accepts available tail events and marks the gap.
  const allow = applySessionEvent(first.state, assistant(4, 2, 'tail'), { allowGaps: true })
  assert.equal(allow.changed, true)
  assert.equal(allow.state.incomplete, true)
  assert.equal(allow.state.turns[0].projectionComplete, false)
})

test('classifyUserMessage returns stable actions for each source family', () => {
  const turns = [{ id: 'live', task: 'x', status: 'running', createdAt: at, agentTurn: 1, promptSeq: 1, requestId: 'rpc-live', origin: 'board' }]
  assert.equal(classifyUserMessage(userMsg(2, 'user', undefined, 'steer'), turns, 1).action, 'steer')
  assert.equal(classifyUserMessage(userMsg(2, 'user', 'rpc-new', 'new'), [], undefined).action, 'new-user')
  assert.equal(classifyUserMessage(userMsg(2, 'time-context', undefined, 'ctx'), turns, 1).action, 'context')
  assert.equal(classifyUserMessage(userMsg(2, 'subagent-settled', undefined, 'done'), [], 2).action, 'new-system')
  assert.equal(classifyUserMessage(userMsg(2, 'user', 'rpc-live', 'bind'), turns, 1).action, 'bind')
})

test('status overlay enforces pending > running > syncing/unknown > terminal', () => {
  const turns = [{ id: 't1', task: 'done', status: 'done', createdAt: at, report: 'ok' }]
  assert.equal(projectStatusOverlay({ turns }, { known: true, pending: true, running: true }).status, 'needs-input')
  const runningEmpty = projectStatusOverlay({ turns: [] }, { known: true, running: true })
  assert.equal(runningEmpty.status, 'running')
  assert.equal(runningEmpty.runningPlaceholder, true)
  const queued = projectStatusOverlay({ turns }, { known: true, running: false, queueLength: 2 })
  assert.equal(queued.status, 'queued')
  assert.equal(queued.queueLength, 2)
  assert.equal(projectStatusOverlay({ turns }, { known: false, syncing: true }).status, 'syncing')
  const unknown = projectStatusOverlay({ turns }, { known: false, error: 'offline' })
  assert.equal(unknown.status, 'unknown')
  assert.equal(unknown.unknown, true)
  assert.equal(projectStatusOverlay({ turns }, { known: true, interrupted: true }).interrupted, true)
  const settling = projectStatusOverlay({ turns: [{ ...turns[0], status: 'running' }] }, { known: true, running: false })
  assert.equal(settling.kind, 'settling')
  assert.equal(settling.settling, true)
  assert.equal(projectStatusOverlay({ turns }, { known: true, running: false }).status, 'done')
  assert.equal(projectStatusOverlay({ turns: [{ ...turns[0], status: 'failed' }] }, { known: true }).status, 'failed')
  assert.equal(projectStatusOverlay({ turns: [{ ...turns[0], status: 'stopped' }] }, { known: true }).status, 'stopped')
  const incomplete = projectStatusOverlay({ turns: [{ ...turns[0], projectionComplete: false }] }, { known: true })
  assert.equal(incomplete.incomplete, true)
  assert.equal(incomplete.status, 'done')
})

test('planCatchUp sorts and dedupes pages, reports gaps and completeness', () => {
  const pages = [
    { records: [{ event: { seq: 4, type: 'x' } }, { event: { seq: 5, type: 'x' } }], hasMore: true },
    { records: [{ event: { seq: 2, type: 'x' } }, { event: { seq: 3, type: 'x' } }], hasMore: false },
  ]
  const plan = planCatchUp({ from: 1, head: 5, pages })
  assert.deepEqual(plan.events.map(event => event.seq), [2, 3, 4, 5])
  assert.equal(plan.complete, true)
  assert.equal(plan.cursor, 5)
  assert.equal(plan.gap, undefined)
  const gapPlan = planCatchUp({ from: 1, head: 6, pages })
  assert.ok(gapPlan.gap)
  assert.equal(gapPlan.gap.from, 6)
  assert.equal(gapPlan.complete, false)
  const middle = planCatchUp({ from: 0, head: 5, pages: [{ records: [{ event: { seq: 1 } }, { event: { seq: 4 } }, { event: { seq: 5 } }] }] })
  assert.deepEqual(middle.gap, { from: 2, to: 3 })
  assert.equal(middle.complete, false)
  const empty = planCatchUp({ from: -1, head: -1, pages: [] })
  assert.equal(empty.complete, true)
  assert.equal(empty.cursor, -1)
})

test('mergeTurnIdentities keeps one turn per identity and prefers the complete terminal record', () => {
  const merged = mergeTurnIdentities([
    { id: 'a', task: '旧', status: 'running', createdAt: at, requestId: 'rpc-1', origin: 'board' },
    { id: 'b', task: '旧', status: 'done', createdAt: at, requestId: 'rpc-1', agentTurn: 3, promptSeq: 4, report: '完成', origin: 'board' },
    { id: 'c', task: '另一轮', status: 'done', createdAt: at + 1, agentTurn: 4, report: '第二个', origin: 'board' },
  ])
  assert.equal(merged.length, 2)
  assert.equal(merged[0].status, 'done')
  assert.equal(merged[0].report, '完成')
  assert.equal(merged[1].id, 'c')
})

test('adoptTurnFromEvent reconstructs a standalone turn from a single event', () => {
  const fromUser = adoptTurnFromEvent(userMsg(1, 'user', 'rpc-1', '独立'))
  assert.equal(fromUser.origin, 'user')
  assert.equal(fromUser.task, '独立')
  const fromEnd = adoptTurnFromEvent(turnEnd(9, 2))
  assert.equal(fromEnd.status, 'done')
  assert.equal(fromEnd.projectionComplete, false)
  assert.equal(adoptTurnFromEvent({ type: 'unknown' }), undefined)
})
