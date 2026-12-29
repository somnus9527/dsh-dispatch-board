/**
 * Unit tests for the per-Session mirror: single-flight reconciliation, cursor
 * catch-up, gap recovery, reconnect without failing turns, authority overlay
 * inputs and dispose/generation safety.  All IO is a small injected fake.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { SessionMirror } from '../src/session-mirror.ts'

const at = 1_700_000_000_000
const ev = (type, seq, data, time = at + seq) => ({ type, seq, time, data })
const user = (seq, rpcId, text) => ev('user/message', seq, {
  role: 'user', source: { ...(rpcId ? { kind: 'user', rpcId } : {}) }, content: [{ type: 'text', text }],
})
const start = (seq, turn) => ev('turn/start', seq, { turn })
const end = (seq, turn, kind = 'completed') => ev('turn/end', seq, { turn, reason: { kind } })
const assistant = (seq, turn, text) => ev('assistant/message', seq, {
  turn, step: 1, message: { role: 'assistant', content: [{ type: 'text', text }] },
})
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

/** Fake remote with durable log, controllable state and simple followers. */
function makeRemote(log = []) {
  const stateCalls = []
  const eventsCalls = []
  const followCalls = []
  let head = log.length > 0 ? Math.max(...log.map(event => event.seq)) : -1
  let running = false
  let pendingInput = []
  let queue = []
  let stateMap = {}
  let failState = 0
  let holdFollow = false
  const followers = new Set()
  const emit = (event) => {
    log.push(event)
    head = Math.max(head, event.seq)
    for (const follower of [...followers]) follower(event)
  }
  const remote = {
    async state(request) {
      stateCalls.push(request)
      if (failState > 0) {
        failState -= 1
        throw new Error('state unavailable')
      }
      if (requests.holdState) await requests.holdState.promise
      return {
        ok: true,
        value: {
          cursor: head,
          active: running || queue.length > 0,
          running,
          queue: running || queue.length > 0 ? queue.slice() : null,
          pendingInput: pendingInput.slice(),
          ...(stateMap[request.sessionId] ?? {}),
        },
      }
    },
    async events(request) {
      eventsCalls.push(request)
      const through = typeof request.throughSeq === 'number' ? request.throughSeq : head
      let list = log.filter(event => event.seq <= through)
      if (typeof request.beforeSeq === 'number') list = list.filter(event => event.seq < request.beforeSeq)
      const size = request.maxMessages ?? 50
      const page = list.slice(-size)
      const earliest = list.length > page.length ? list[list.length - page.length - 1]?.seq : undefined
      return {
        ok: true,
        value: {
          records: page.map(event => ({ type: 'event', event })),
          hasMore: list.length > page.length,
          cursor: through,
          ...(earliest === undefined ? {} : {}),
        },
      }
    },
    async *follow(request, signal) {
      followCalls.push(request)
      const records = log.map(event => ({ type: 'event', event }))
      yield {
        type: 'snapshot', cursor: head, records, hasMore: false, header: { id: request.address.sessionId }, projections: {},
      }
      if (requests.followFailures > 0) {
        requests.followFailures -= 1
        throw new Error('stream dropped')
      }
      const backlog = []
      const listener = event => backlog.push(event)
      followers.add(listener)
      try {
        while (true) {
          if (signal?.aborted || holdFollow) return
          if (backlog.length > 0) {
            yield { type: 'event', event: backlog.shift() }
            continue
          }
          await tick(4)
        }
      } finally {
        followers.delete(listener)
      }
    },
  }
  const requests = {
    stateCalls, eventsCalls, followCalls, log, emit,
    holdState: undefined, followFailures: 0,
    setState(patch) { stateMap = patch },
    setRunning(value) { running = value },
    setPending(value) { pendingInput = value },
    setQueue(value) { queue = value },
    setHead(value) { head = value },
    failNextState(count = 1) { failState = count },
    closeFollowers() { for (const f of [...followers]) followers.delete(f) },
    setHoldFollow(value) { holdFollow = value },
  }
  return Object.assign(requests, { state: remote.state, events: remote.events, follow: remote.follow })
}

function makeThread(sessionId, turns = [], extra = {}) {
  return { id: `thread-${sessionId}`, sessionId, turns, updatedAt: at, ...extra }
}

function makeMirror(remote, thread, extra = {}) {
  const patches = []
  const applied = []
  const mirror = new SessionMirror({
    remote,
    getOwnerThread: id => (thread && thread.sessionId === id ? thread : undefined),
    getStatus: extra.getStatus,
    onApplyEvent: (sessionId, owner, event, result, info) => applied.push({ sessionId, owner, event, result, info }),
    onPatch: (sessionId, owner, info) => patches.push({ sessionId, owner, info }),
    createId: (() => { let n = 0; return () => `new-${++n}` })(),
    pageSize: extra.pageSize ?? 2,
    followRetryBaseMs: 5,
    followRetryMaxMs: 20,
    stateRetryBaseMs: 5,
    stateRetryMaxMs: 20,
    ...extra.options,
  })
  return { mirror, patches, applied }
}

test('reconcileSession is single-flight and coalesces a queued pass', async () => {
  const remote = makeRemote()
  const thread = makeThread('s1', [{ id: 't1', task: '旧', status: 'done', createdAt: at, report: 'ok' }])
  remote.setRunning(false)
  const hold = deferred()
  remote.holdState = hold
  const { mirror, patches } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  const first = mirror.reconcileSession('s1')
  const second = mirror.reconcileSession('s1')
  assert.equal(first, second)
  assert.equal(remote.stateCalls.length, 1)
  hold.resolve()
  await first
  await tick(5)
  assert.equal(remote.stateCalls.length, 1)
  assert.equal(thread.sync.cursor, -1)
  assert.ok(mirror.authority('s1')?.known)
  assert.ok(patches.length > 0)
  mirror.dispose()
  remote.holdState = undefined
})

test('cursor catch-up pages backwards, applies in order, dedupes and advances cursor', async () => {
  const log = [
    start(0, 1), user(1, 'rpc-1', '第一轮'), assistant(2, 1, '完成一'), end(3, 1),
    start(4, 2), user(5, 'rpc-2', '第二轮'), assistant(6, 2, '完成二'), end(7, 2),
  ]
  const remote = makeRemote(log)
  remote.setRunning(false)
  const thread = makeThread('s1', [
    { id: 't1', task: '第一轮', status: 'done', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, report: '已有报告', origin: 'board' },
  ], { sync: { cursor: -1, startSeq: 0 } })
  const { mirror } = makeMirror(remote, thread, { options: { pageSize: 2 } })
  await mirror.reconcileSession('s1')
  assert.equal(thread.sync.cursor, 7)
  assert.equal(thread.turns.length, 2)
  assert.equal(thread.turns[0].id, 't1')
  assert.equal(thread.turns[0].report, '已有报告', 'an existing authoritative terminal report is preserved')
  assert.equal(thread.turns[1].requestId, 'rpc-2')
  assert.equal(thread.turns[1].status, 'done')
  assert.equal(thread.turns[1].report, '完成二')
  assert.ok(remote.eventsCalls.some(call => call.throughSeq === 7))
  assert.ok(remote.eventsCalls.some(call => typeof call.beforeSeq === 'number'))
  // Replaying the same catch-up is a no-op.
  const before = JSON.stringify(thread.turns)
  await mirror.reconcileSession('s1')
  assert.equal(JSON.stringify(thread.turns), before)
  assert.equal(thread.sync.cursor, 7)
  mirror.dispose()
})

test('bootstrap backfills missing historical turns and keeps existing turns intact', async () => {
  const log = [
    start(0, 1), user(1, 'r1', '一'), assistant(2, 1, '答一'), end(3, 1),
    start(4, 2), user(5, 'r2', '二'), assistant(6, 2, '答二'), end(7, 2),
    start(8, 3), user(9, null, '唤醒'), assistant(10, 3, '答三'), end(11, 3),
    start(12, 4), user(13, 'r4', '四'), assistant(14, 4, '答四'), end(15, 4),
  ]
  // The third turn is a system wake without rpcId.
  log[9] = ev('user/message', 9, { source: { kind: 'subagent-settled', summary: '子代理完成' }, content: [{ type: 'text', text: 'settled' }] })
  const remote = makeRemote(log)
  remote.setRunning(false)
  const thread = makeThread('s1', [
    { id: 't1', task: '一', status: 'done', createdAt: at, requestId: 'r1', agentTurn: 1, promptSeq: 1, report: '原答一', endReason: 'completed', origin: 'board' },
    { id: 't4', task: '四', status: 'done', createdAt: at, requestId: 'r4', agentTurn: 4, promptSeq: 13, report: '原答四', endReason: 'completed', origin: 'board' },
  ])
  const { mirror } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  assert.deepEqual(thread.turns.map(turn => turn.agentTurn), [1, 2, 3, 4])
  assert.equal(thread.turns[0].report, '原答一')
  assert.equal(thread.turns[3].report, '原答四')
  assert.equal(thread.turns[1].requestId, 'r2')
  assert.equal(thread.turns[2].origin, 'system')
  assert.equal(thread.turns[2].sourceKind, 'subagent-settled')
  assert.equal(thread.sync.cursor, 15)
  assert.equal(thread.sync.incomplete, undefined)
  mirror.dispose()
})

test('bounded catch-up marks an incomplete gap but still applies the available tail', async () => {
  const log = []
  for (let turn = 1; turn <= 6; turn += 1) {
    const base = (turn - 1) * 4
    log.push(start(base, turn), user(base + 1, `rpc-${turn}`, `第${turn}轮`), assistant(base + 2, turn, `答${turn}`), end(base + 3, turn))
  }
  const remote = makeRemote(log)
  remote.setRunning(false)
  const thread = makeThread('s1', [{ id: 't1', task: '第1轮', status: 'done', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, report: '答1', endReason: 'completed' }], {
    sync: { cursor: 3, startSeq: 0 },
  })
  const { mirror } = makeMirror(remote, thread, { options: { pageSize: 3, catchUpPages: 2 } })
  await mirror.reconcileSession('s1')
  assert.equal(thread.sync.cursor, 23)
  assert.equal(thread.sync.incomplete, true)
  assert.ok(thread.turns.length > 1)
  assert.ok(thread.turns.some(turn => turn.agentTurn === 6))
  mirror.dispose()
})

test('live follow snapshot duplicate is ignored, and turn/end refreshes authority to idle', async () => {
  const log = [start(0, 1), user(1, 'rpc-1', '任务')]
  const remote = makeRemote(log)
  remote.setRunning(true)
  const thread = makeThread('s1', [
    { id: 't1', task: '任务', status: 'running', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, origin: 'board' },
  ], { sync: { cursor: 1, startSeq: 0 } })
  const { mirror, applied } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  await tick(15)
  assert.equal(thread.sync.cursor, 1)
  // The follower snapshot replayed seq 0/1 but neither duplicated anything.
  remote.emit(assistant(2, 1, '完成'))
  remote.emit(end(3, 1))
  remote.setRunning(false)
  await tick(40)
  assert.equal(thread.sync.cursor, 3)
  assert.equal(thread.turns.length, 1)
  assert.equal(thread.turns[0].status, 'done')
  assert.equal(thread.turns[0].report, '完成')
  const doneApplications = applied.filter(item => item.event.seq === 3)
  assert.equal(doneApplications.length, 1)
  assert.ok(mirror.authority('s1')?.running === false)
  mirror.dispose()
})

test('fresh mount replays an active turn from its prompt without moving the durable cursor', async () => {
  const toolCall = ev('tool/call', 4, { turn: 1, callId: 'call-1', name: 'bash', arguments: '{"command":"pwd"}' })
  const toolResult = ev('tool/result', 5, {
    turn: 1, callId: 'call-1', message: { toolCallId: 'call-1', isError: false }, meta: {},
  })
  const log = [
    start(0, 1),
    user(1, 'rpc-1', '长任务'),
    assistant(2, 1, '先检查目录'),
    ev('context/injected', 3, { hint: 'not a turn event' }),
    toolCall,
    toolResult,
  ]
  const remote = makeRemote(log)
  remote.setRunning(true)
  const thread = makeThread('s-active', [
    { id: 't1', task: '长任务', status: 'running', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, origin: 'board' },
  ], { sync: { cursor: 5, startSeq: 0 } })
  const replays = []
  let replayed = false
  const { mirror } = makeMirror(remote, thread, {
    options: {
      pageSize: 2,
      needsProcessReplay: (_id, _thread, turn) => turn.id === 't1' && !replayed,
      onProcessReplay: (_id, _thread, turn, events) => {
        replayed = true
        replays.push({ turnId: turn.id, seqs: events.map(event => event.seq) })
      },
    },
  })
  await mirror.reconcileSession('s-active')
  assert.equal(thread.sync.cursor, 5, 'process replay must not rewind or advance the projection cursor')
  assert.equal(thread.turns[0].status, 'running')
  assert.deepEqual(replays, [{ turnId: 't1', seqs: [1, 2, 3, 4, 5] }],
    'events from promptSeq through the cursor arrive once, oldest first, across pages')
  assert.ok(remote.eventsCalls.every(call => call.throughSeq === 5))
  assert.ok(remote.eventsCalls.some(call => call.beforeSeq !== undefined), 'the replay paginates backwards')

  // The board marks the turn hydrated in its callback, so later polls do not replay it again.
  await mirror.reconcileSession('s-active')
  assert.equal(replays.length, 1)
  assert.equal(thread.turns.length, 1, 'display replay never re-applies events to the projection')
  mirror.dispose()
})

test('follow opts into assistant-stream, forwards its baseline first, then live frames, and resets on drop', async () => {
  const log = [start(0, 2), user(1, 'rpc-live', '看实时输出')]
  const remote = makeRemote(log)
  remote.setRunning(true)
  const thread = makeThread('s-stream', [
    { id: 't-live', task: '看实时输出', status: 'running', createdAt: at, requestId: 'rpc-live', agentTurn: 2, promptSeq: 1, origin: 'board' },
  ], { sync: { cursor: 1, startSeq: 0 } })
  const requests = []
  const seen = []
  const baseline = {
    revision: 7,
    activeAttempt: {
      attemptId: 'attempt-live', turn: 2, step: 3, nextIndex: 1, startedAfterSeq: 1,
      stream: [{ type: 'reasoning-chunks', time0: at, index: 0, dt: [], texts: ['已有思考'] }],
    },
  }
  remote.follow = async function* (request, signal) {
    requests.push(request)
    yield {
      type: 'snapshot', cursor: 1, records: log.map(event => ({ type: 'event', event })),
      hasMore: false, projections: {}, assistantStream: baseline,
    }
    yield { type: 'assistant-stream', frame: { type: 'chunk', attemptId: 'attempt-live', revision: 8, index: 1, time: at + 10, chunk: { type: 'text-delta', text: '开始回答' } } }
    yield { type: 'assistant-stream', frame: { type: 'end', attemptId: 'attempt-live', revision: 9, index: 2, outcome: { kind: 'abandoned' } } }
    await tick(20)
    if (signal?.aborted) return
  }
  const { mirror } = makeMirror(remote, thread, {
    options: {
      pageSize: 50,
      onAssistantStreamBaseline: (_id, value) => seen.push(['baseline', value.revision]),
      onAssistantStream: (_id, frame) => seen.push(['frame', frame.type, frame.index ?? null]),
      onAssistantStreamReset: () => seen.push(['reset']),
    },
  })
  await mirror.reconcileSession('s-stream')
  await tick(80)
  assert.equal(requests.length >= 1, true)
  assert.equal(requests.every(request => request.assistantStream === true), true,
    'every follow opening must opt into process-local assistant frames')
  assert.deepEqual(seen.slice(0, 4), [['baseline', 7], ['frame', 'chunk', 1], ['frame', 'end', 2], ['reset']],
    'baseline follows the durable snapshot, then live frames arrive in order and a stream drop clears the preview')
  assert.equal(thread.turns.length, 1, 'preview frames never alter the durable turn projection')
  assert.equal(thread.sync.cursor, 1)
  mirror.dispose()
})

test('stream drop does not mark a running turn failed and reconnect catches up the durable log', async () => {
  const log = [start(0, 1), user(1, 'rpc-1', '长任务')]
  const remote = makeRemote(log)
  remote.setRunning(true)
  remote.followFailures = 1
  const thread = makeThread('s1', [
    { id: 't1', task: '长任务', status: 'running', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, origin: 'board' },
  ], { sync: { cursor: 1, startSeq: 0 } })
  const { mirror, patches } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  await tick(12)
  assert.equal(thread.turns[0].status, 'running', 'a dropped stream must never fabricate failed')
  assert.ok(mirror.authority('s1')?.known)
  // While disconnected the Session finishes; recovery reads it from the log.
  remote.emit(assistant(2, 1, '重连后的回复'))
  remote.emit(end(3, 1))
  remote.setRunning(false)
  await tick(60)
  assert.equal(thread.sync.cursor, 3)
  assert.equal(thread.turns.length, 1)
  assert.equal(thread.turns[0].status, 'done')
  assert.equal(thread.turns[0].report, '重连后的回复')
  assert.ok(patches.some(patch => patch.info.error === 'stream dropped'))
  mirror.dispose()
})

test('state read failure keeps the last authority with interrupted flag; initial failure is unknown and retries', async () => {
  const remote = makeRemote()
  remote.setRunning(true)
  const thread = makeThread('s1', [
    { id: 't1', task: '跑', status: 'running', createdAt: at, requestId: 'rpc-1', origin: 'board' },
  ], { sync: { cursor: -1, startSeq: 0 } })
  const { mirror } = makeMirror(remote, thread)
  // First ever read fails: no last known state.
  remote.failNextState(1)
  await mirror.reconcileSession('s1')
  let authority = mirror.authority('s1')
  assert.equal(authority.known, false)
  assert.equal(authority.unknown, true)
  assert.equal(thread.turns[0].status, 'running')
  await tick(25)
  authority = mirror.authority('s1')
  assert.equal(authority.known, true)
  assert.equal(authority.running, true)
  // A later read failure retains the last known running state and marks interruption.
  remote.failNextState(1)
  await mirror.reconcileSession('s1')
  authority = mirror.authority('s1')
  assert.equal(authority.known, true)
  assert.equal(authority.running, true)
  assert.equal(authority.interrupted, true)
  assert.equal(thread.turns[0].status, 'running')
  mirror.dispose()
})

test('live event gap pauses application and is filled by durable catch-up', async () => {
  const log = [start(0, 1), user(1, 'rpc-1', '任务')]
  const remote = makeRemote(log)
  remote.setRunning(true)
  const thread = makeThread('s1', [
    { id: 't1', task: '任务', status: 'running', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, origin: 'board' },
  ], { sync: { cursor: 1, startSeq: 0 } })
  const { mirror } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  await tick(10)
  // The stream delivers a later event first; seq 2 is only in the log by the
  // time the mirror reconciles the gap.
  // Emit seq 3 directly to followers without seq 2 present yet.
  remote.log.push(ev('user/message', 2, { source: { kind: 'time-context' }, content: [{ type: 'text', text: 'ctx' }] }))
  remote.setHead(2)
  // Push seq 3 through emit (log already has 2).
  remote.emit(assistant(3, 1, '答案'))
  await tick(40)
  assert.equal(thread.sync.cursor, 3)
  assert.equal(thread.turns[0].report, undefined, 'assistant alone does not settle the turn')
  remote.emit(end(4, 1))
  remote.setRunning(false)
  await tick(40)
  assert.equal(thread.sync.cursor, 4)
  assert.equal(thread.turns[0].status, 'done')
  assert.equal(thread.turns[0].report, '答案')
  mirror.dispose()
})

test('idle authority releases follow, and status change reopens it for an external prompt', async () => {
  const remote = makeRemote([start(0, 1), user(1, 'rpc-1', '旧任务'), assistant(2, 1, '旧答'), end(3, 1)])
  remote.setRunning(false)
  const thread = makeThread('s1', [
    { id: 't1', task: '旧任务', status: 'done', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, report: '旧答', endReason: 'completed', origin: 'board' },
  ], { sync: { cursor: 3, startSeq: 0 } })
  let liveStatus = { running: false, pending: false }
  const { mirror } = makeMirror(remote, thread, { getStatus: () => liveStatus, options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  await tick(10)
  assert.equal(remote.followCalls.length, 0, 'an idle finished card must not hold a stream')
  // An external prompt starts a new turn; the Session UI status wakes the mirror.
  remote.emit(start(4, 2))
  remote.emit(user(5, 'rpc-ext', '外部新任务'))
  remote.emit(assistant(6, 2, '外部回答'))
  remote.setRunning(true)
  liveStatus = { running: true, pending: false }
  await mirror.reconcileSession('s1')
  await tick(15)
  assert.equal(remote.followCalls.length, 1)
  await tick(10)
  assert.equal(thread.turns.length, 2)
  assert.equal(thread.turns[1].origin, 'user')
  assert.equal(thread.turns[1].requestId, 'rpc-ext')
  remote.emit(end(7, 2))
  remote.setRunning(false)
  liveStatus = { running: false, pending: false }
  await tick(40)
  assert.equal(thread.turns[1].status, 'done')
  assert.equal(thread.turns[1].report, '外部回答')
  assert.ok(mirror.authority('s1')?.running === false)
  mirror.dispose()
})

test('context-only next-step queue does not keep a finished Session queued', async () => {
  const remote = makeRemote([start(0, 1), user(1, 'rpc-1', '已完成任务'), assistant(2, 1, '完成'), end(3, 1)])
  remote.setRunning(false)
  remote.setQueue([
    { id: 'ctx-1', placement: 'context', content: [{ type: 'text', text: '<context>' }] },
  ])
  const thread = makeThread('s1', [
    { id: 't1', task: '已完成任务', status: 'done', createdAt: at, requestId: 'rpc-1', agentTurn: 1, promptSeq: 1, report: '完成', endReason: 'completed', origin: 'board' },
  ], { sync: { cursor: 3, startSeq: 0 } })
  const { mirror } = makeMirror(remote, thread, { options: { pageSize: 50 } })
  await mirror.reconcileSession('s1')
  const authority = mirror.authority('s1')
  assert.equal(authority.known, true)
  assert.equal(authority.running, false)
  assert.equal(authority.queueLength, 0, 'automatic context injection is not pending work')
  assert.equal(remote.followCalls.length, 0, 'a context-only queue must leave an idle card released')

  // A real queued prompt (and a legacy item without placement) still counts,
  // so a Session that actually has work pending remains protected.
  remote.setQueue([
    { id: 'ctx-2', placement: 'context', content: [] },
    { id: 'q-1', placement: 'queued', content: [] },
    { id: 'legacy-1', content: [] },
  ])
  await mirror.reconcileSession('s1')
  assert.equal(mirror.authority('s1').queueLength, 2)
  mirror.dispose()
})

test('dispose aborts the stream and ignores late reconciliation results', async () => {
  const remote = makeRemote()
  remote.setRunning(true)
  const thread = makeThread('s1', [{ id: 't1', task: 'x', status: 'running', createdAt: at, requestId: 'rpc-1', origin: 'board' }], {
    sync: { cursor: -1, startSeq: 0 },
  })
  const hold = deferred()
  remote.holdState = hold
  const { mirror, patches } = makeMirror(remote, thread)
  const pending = mirror.reconcileSession('s1')
  mirror.dispose()
  hold.resolve()
  await pending
  await tick(10)
  assert.equal(thread.sync.cursor, -1)
  assert.equal(patches.at(-1)?.info.stateChanged, true)
  remote.holdState = undefined
})
