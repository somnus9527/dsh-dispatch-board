/**
 * Host arena tests: standard rules through the runner, model routing,
 * per-seat memory tools, post-game review meeting, God judgment/MVP/ratings,
 * public lesson confirmation, deletion and recovery. LLM calls are deterministic
 * fakes; no network is used.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'

const { apply } = await import(pathToFileURL(join(import.meta.dirname, '..', 'index.js')).href)

const sleep = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms))

async function waitFor(check, label, timeoutMs = 8000) {
  const start = Date.now()
  for (;;) {
    const value = await check()
    if (value) return value
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`)
    await sleep(2)
  }
}

function promptText(options) {
  return (options.messages ?? []).flatMap(message => message.content ?? [])
    .filter(block => block?.type === 'text')
    .map(block => block.text)
    .join('\n')
}

function targetsOf(text) {
  const match = text.match(/可选目标：(\d+(?:、\d+)*)/)
  return match === null ? [] : match[1].split('、').map(Number)
}

const GOD_REPLY = {
  summary: '上帝总结：胜方与败方都已评出最佳，MVP 与 SVP 各有其人。',
  scores: Array.from({ length: 9 }, (_, index) => ({ seat: index + 1, score: index === 2 ? 10 : 7.5, comment: '按表现打分' })),
  mvp: 1,
  svp: 2,
  titles: [],
  loopholes: [{ summary: '示例规则漏洞', evidenceSeqs: [1], proposedRule: '补充示例裁定。' }],
  lessons: [
    { text: '上帝整理后的经验一：先听发言再站边。', rationale: '通用经验', sourceSeats: [2, 5] },
    { text: '上帝整理后的经验二：悍跳要给出完整验人逻辑。', rationale: '可复用', sourceSeats: [3] },
  ],
}

/** A valid, if unimaginative, reply for whichever prompt this is. */
function defaultReply(text, call) {
  if (text.includes('极短的连通性测试')) return 'OK'
  if (call?.isGod) {
    const winnerWolves = /胜方：狼人阵营/.test(text)
    const sideOf = (seat) => {
      const roleMatch = text.match(new RegExp(`^${seat} 号 [^\\n]*?：([^（\\n]+)（`, 'm'))
      const role = roleMatch === null ? '' : roleMatch[1].trim()
      return role === '狼人' ? 'wolves' : 'good'
    }
    const winners = Array.from({ length: 9 }, (_, index) => index + 1).filter(seat => (sideOf(seat) === 'wolves') === winnerWolves)
    const losers = Array.from({ length: 9 }, (_, index) => index + 1).filter(seat => (sideOf(seat) === 'wolves') !== winnerWolves)
    const mvp = winners.includes(3) ? 3 : winners[0]
    const svp = losers.includes(3) ? 3 : losers[0]
    const scores = Array.from({ length: 9 }, (_, index) => {
      const seat = index + 1
      const won = winners.includes(seat)
      return { seat, score: won ? (seat === mvp ? 10 : 7.5) : (seat === svp ? 6 : 4), comment: '按表现打分' }
    })
    return JSON.stringify({
      ...GOD_REPLY, scores, mvp, svp,
      titles: [{ title: '破局者', seat: mvp, reason: '在关键回合给出正确方向' }],
    })
  }
  if (call?.isReviewPost) return JSON.stringify({ text: '复盘发言：这局各有失误，下一局注意听发言。', memories: ['复盘候选：先听发言再站边'] })
  if (text.includes('现在是狼队夜间密谈')) return '狼队友，今晚先刀 5 号试试。'
  if (text.includes('决定狼队今晚袭击谁')) return JSON.stringify({ target: targetsOf(text)[0] })
  if (text.includes('请选择今晚查验的玩家')) return JSON.stringify({ target: targetsOf(text)[0] })
  if (text.includes('请留一句遗言')) return '我留一句遗言：别信 9 号。'
  if (text.includes('轮到你发言')) return '我先听前面的，暂时没有更多信息。'
  if (text.includes('请投票放逐一名存活玩家')) return JSON.stringify({ target: targetsOf(text)[0] })
  if (text.includes('你已出局。可以开枪')) return JSON.stringify({ target: targetsOf(text)[0] ?? null })
  if (text.includes('你今夜的选择')) return JSON.stringify({ save: false, poison: null })
  throw new Error(`stub model cannot classify prompt: ${text.slice(0, 160)}`)
}

function makeLlm(options = {}) {
  const calls = []
  const handler = options.handler ?? ((text, call) => defaultReply(text, call))
  const llm = {
    listProviders() {
      return [{ id: 'prov-a', name: 'Provider A' }, { id: 'prov-b', name: 'Provider B' }]
    },
    async listModels(provider) {
      return provider === 'prov-a' || provider === 'prov-b'
        ? [{ id: 'm1', name: 'Model 1' }, { id: 'm2', name: 'Model 2' }]
        : []
    },
    ...(options.resolveModelInfo === undefined ? {} : { resolveModelInfo: options.resolveModelInfo }),
    stream(request) {
      const userText = promptText(request)
      const isGod = userText.includes('【评分表（arena-rubric-v2）】') && userText.includes('【输出格式】')
      const isReviewPost = userText.includes('【复盘会已发表内容】') && userText.includes('【游戏结果】')
      const seatMatch = userText.match(/你的席位：(\d+) 号/) ?? (isReviewPost ? userText.match(/你是 (\d+) 号 /) : null)
      const toolMessages = (request.messages ?? []).filter(message => message.role === 'tool')
      const call = {
        provider: request.provider,
        model: request.model,
        reasoningEffort: request.reasoningEffort,
        signal: request.signal,
        seat: seatMatch === null ? null : Number(seatMatch[1]),
        userText,
        isGod,
        isReviewPost,
        review: isGod || isReviewPost,
        tools: Array.isArray(request.tools) ? request.tools : [],
        messages: request.messages ?? [],
        toolMessages,
        lastToolText: toolMessages.at(-1)?.content?.map(block => block.type === 'text' ? block.text : '').join('') ?? null,
      }
      calls.push(call)
      return (async function* fakeStream() {
        if (request.signal?.aborted) throw new DOMException('aborted', 'AbortError')
        const reply = await handler(userText, call, calls.length, request)
        if (request.signal?.aborted) throw new DOMException('aborted', 'AbortError')
        const thought = options.reasoning?.(userText, call, calls.length)
        if (typeof thought === 'string' && thought.length > 0) {
          yield { type: 'block-start', index: 0, blockType: 'reasoning' }
          yield { type: 'reasoning-delta', index: 0, text: thought.slice(0, Math.min(6, thought.length)) }
          if (thought.length > 6) yield { type: 'reasoning-delta', index: 0, text: thought.slice(6) }
          yield { type: 'block-end', index: 0, block: { type: 'reasoning', text: thought } }
        }
        if (reply !== null && typeof reply === 'object' && Array.isArray(reply.toolCalls)) {
          for (let index = 0; index < reply.toolCalls.length; index += 1) {
            const toolCall = reply.toolCalls[index]
            const id = toolCall.id ?? `call-${index + 1}`
            const args = typeof toolCall.arguments === 'string' ? toolCall.arguments : JSON.stringify(toolCall.arguments ?? {})
            yield { type: 'block-start', index, blockType: 'tool-call' }
            yield { type: 'tool-call-delta', index, id, name: toolCall.name, argumentsDelta: args }
            yield { type: 'block-end', index, block: { type: 'tool-call', id, name: toolCall.name, arguments: args } }
          }
          yield { type: 'usage', usage: { inputTokens: 123, outputTokens: 45 } }
          yield { type: 'finish', reason: { kind: 'tool-calls' } }
          return
        }
        const text = typeof reply === 'string' ? reply : reply.text
        yield { type: 'text-delta', index: typeof thought === 'string' ? 1 : 0, text }
        yield { type: 'usage', usage: { inputTokens: 123, outputTokens: 45 } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  return { llm, calls }
}

function harness(options = {}) {
  const routes = new Map()
  const home = options.home ?? mkdtempSync(join(tmpdir(), 'dispatch-board-arena-host-'))
  const llm = options.llm ?? null
  const ctx = {
    get(name) {
      if (name === 'dshHomePath') return (...parts) => join(home, ...parts)
      if (name === 'llm') return llm ?? undefined
      if (name === 'workspaceRegistry') return { list: () => [] }
      return undefined
    },
    logger: { warn() {}, debug() {} },
    effect(fn) {
      const disposer = fn()
      return () => { if (typeof disposer === 'function') disposer() }
    },
    inject(deps, callback) {
      if (deps.every(name => ctx.get(name) !== undefined)) callback(ctx)
      return () => {}
    },
    connection: {
      fetch: {
        register(route) {
          assert.ok(!routes.has(route.path), `route ${route.path} registered twice`)
          routes.set(route.path, [route])
          return () => {}
        },
      },
    },
  }
  if (llm !== null) ctx.llm = llm
  apply(ctx)
  const call = async (path, { method = 'GET', body } = {}) => {
    const pathname = path.split('?')[0]
    const candidates = routes.get(`/api/dispatch-board${pathname}`) ?? []
    const route = candidates.find(candidate => candidate.methods.includes(method))
    assert.ok(route, `route ${method} ${path} should be registered`)
    const request = new Request(`http://localhost/api/dispatch-board${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    })
    const response = await route.fetch(request)
    return { status: response.status, body: await response.json() }
  }
  return { home, call, routes }
}

function arenaSeats() {
  return Array.from({ length: 9 }, (_, index) => ({
    seat: index + 1,
    name: `玩家${index + 1}`,
    model: index % 2 === 0
      ? { provider: 'prov-a', model: 'm1' }
      : { provider: 'prov-b', model: 'm2' },
  }))
}

/** By default God uses prov-b/m2, distinct from seat 1 (prov-a/m1). */
async function startGame(h, extra = {}) {
  const reply = await h.call('/arena', {
    method: 'POST',
    body: { op: 'new', seats: arenaSeats(), god: { provider: 'prov-b', model: 'm2' }, ...extra },
  })
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  assert.equal(reply.body.ok, true)
  return reply.body
}

async function fetchGame(h, id) {
  const reply = await h.call(`/arena?gameId=${id}`)
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  return reply.body
}

async function waitJudged(h, id, label = 'finished game and God judgment') {
  return waitFor(async () => {
    const body = await fetchGame(h, id)
    return body.game.status === 'finished' && body.game.god?.judge?.status === 'done' ? body : null
  }, label)
}

test('without ctx.llm the arena page is readable but new games are unavailable', async () => {
  const h = harness()
  const empty = await h.call('/arena')
  assert.equal(empty.status, 200)
  assert.equal(empty.body.available, false)
  assert.deepEqual(empty.body.games, [])
  assert.deepEqual(empty.body.lessons, [])
  const created = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: arenaSeats() } })
  assert.equal(created.status, 503)
  assert.equal(created.body.error, 'model-unavailable')
})

test('a full game runs standard rules, a 2-round review meeting, then God judgment with ratings and pending lessons', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  assert.equal(created.game.status, 'running')
  assert.equal(created.game.settings.reviewQuota, 2)
  assert.deepEqual(created.game.godModel, { provider: 'prov-b', model: 'm2' })
  assert.equal(created.events[0].kind, 'night_start')

  const done = await waitJudged(h, id)
  assert.equal(done.games.length, 1)
  assert.equal(done.games[0].status, 'finished')
  assert.ok(done.game.state.winner === 'wolves' || done.game.state.winner === 'good')
  assert.equal(done.game.review, null, 'the old seat-1 single review must not run')
  assert.equal(done.game.god.review.status, 'done')
  assert.equal(done.game.god.review.quota, 2)
  assert.equal(done.game.god.review.totalPosts, 18)
  assert.equal(done.game.god.judge.status, 'done')
  assert.equal(done.game.god.judge.rubricVersion, 'arena-rubric-v2')
  assert.match(done.game.god.judge.summary, /上帝总结/)
  assert.equal(done.game.god.judge.scores.length, 9)
  const judge = done.game.god.judge
  const sideOfSeat = seat => done.game.state.players.find(player => player.seat === seat).role === 'wolf' ? 'wolves' : 'good'
  assert.equal(typeof judge.mvp, 'number')
  assert.equal(typeof judge.svp, 'number')
  assert.notEqual(judge.mvp, judge.svp)
  assert.equal(sideOfSeat(judge.mvp), done.game.state.winner)
  assert.notEqual(sideOfSeat(judge.svp), done.game.state.winner)
  assert.equal(judge.titles.length, 1)
  assert.equal(judge.titles[0].title, '破局者')
  assert.equal(judge.titles[0].seat, judge.mvp)
  assert.equal(done.game.god.judge.loopholes[0].evidenceSeqs[0], 1)
  assert.equal(done.game.god.judge.pendingLessons.length, 2)
  assert.equal(done.game.god.status, 'awaiting-confirm')

  assert.equal(done.events[0].seq, 1)
  for (let i = 1; i < done.events.length; i += 1) assert.ok(done.events[i].seq > done.events[i - 1].seq)
  const kinds = new Set(done.events.map(event => event.kind))
  for (const kind of ['night_start', 'wolf_chat', 'seer_result', 'speech', 'last_words', 'vote_result', 'winner', 'review_post']) {
    assert.ok(kinds.has(kind), `missing ${kind}`)
  }
  const reviewPosts = done.events.filter(event => event.kind === 'review_post')
  assert.equal(reviewPosts.length, 18)
  assert.ok(reviewPosts.every(event => event.visibility === 'public' && Array.isArray(event.data.memories) && event.data.memories.length === 1))
  assert.equal(reviewPosts[0].actor, 1)
  assert.equal(reviewPosts[0].data.round, 1)
  assert.equal(reviewPosts[8].data.round, 1)
  assert.equal(reviewPosts[9].data.round, 2)
  assert.ok(done.game.usage.calls > 18 + 18 + 1, 'tool-era usage counts review and God calls')

  // God model is the configured prov-b/m2, not seat 1's model.
  const godCalls = fake.calls.filter(call => call.isGod)
  assert.equal(godCalls.length, 1)
  assert.equal(godCalls[0].provider, 'prov-b')
  assert.equal(godCalls[0].model, 'm2')
  assert.equal(godCalls[0].seat, null)

  // Every player/review call followed that seat's provider/model.
  for (const call of fake.calls.filter(item => item.seat !== null)) {
    assert.equal(call.provider, call.seat % 2 === 1 ? 'prov-a' : 'prov-b')
    assert.equal(call.model, call.seat % 2 === 1 ? 'm1' : 'm2')
  }
  // Later review posts can see earlier review posts and truth, not inner OS.
  const secondPostSeat2 = fake.calls.find(call => call.isReviewPost && call.seat === 2 && call.userText.includes('第 2 / 2 轮'))
  assert.ok(secondPostSeat2 !== undefined)
  assert.match(secondPostSeat2.userText, /复盘发言：这局各有失误/)
  assert.match(secondPostSeat2.userText, /真实身份表/)
  assert.doesNotMatch(secondPostSeat2.userText, /SECRET_THOUGHT/)

  // Ratings: 9 per-seat rows with model/role/game/score/MVP/judge fields.
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const rows = db.prepare('SELECT seat, value FROM arena_ratings WHERE game = ? ORDER BY seat').all(id).map(row => ({ seat: row.seat, ...JSON.parse(row.value) }))
  db.close()
  assert.equal(rows.length, 9)
  assert.equal(rows.filter(row => row.isMvp).length, 1)
  assert.equal(rows.filter(row => row.isSvp).length, 1)
  assert.equal(rows.find(row => row.isMvp).seat, judge.mvp)
  assert.equal(rows.find(row => row.isSvp).seat, judge.svp)
  for (const row of rows) {
    assert.equal(row.gameId, id)
    assert.ok(['wolf', 'seer', 'witch', 'hunter', 'villager'].includes(row.role))
    assert.ok(['wolves', 'good'].includes(row.side))
    assert.equal(typeof row.score, 'number')
    assert.equal(row.judgeProvider, 'prov-b')
    assert.equal(row.judgeModel, 'm2')
    assert.equal(row.rubricVersion, 'arena-rubric-v2')
    assert.equal(row.rulesetVersion, 'werewolf-9')
    assert.equal(row.rulesVersion, 6)
    assert.equal(row.provider, row.seat % 2 === 1 ? 'prov-a' : 'prov-b')
    assert.ok(row.rationale === undefined)
    assert.ok(Array.isArray(row.titles))
    assert.equal(typeof row.isSvp, 'boolean')
    if (row.seat === judge.mvp) assert.deepEqual(row.titles, ['破局者'])
    else assert.deepEqual(row.titles, [])
  }

  // The task ledger is untouched.
  const state = await h.call('/state')
  assert.deepEqual(state.body.threads, [])
  assert.deepEqual(state.body.turns, [])
  const todos = await h.call('/todos')
  assert.deepEqual(todos.body.todos, [])
})

test('gameplay prompts never contain another seat private event; God sees the inner OS and review prompts do not', async () => {
  const fake = makeLlm({
    reasoning: (text, call) => call.seat === null ? undefined : `SECRET_THOUGHT_${call.seat}`,
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  const roles = new Map(created.game.state.players.map(player => [player.seat, player.role]))
  const done = await waitJudged(h, id)
  const villagerSeat = [...roles].find(([, role]) => role === 'villager')[0]
  const seerSeat = [...roles].find(([, role]) => role === 'seer')[0]
  for (const call of fake.calls.filter(item => item.seat === villagerSeat && !item.isReviewPost)) {
    assert.doesNotMatch(call.userText, /你查验了\s*\d+\s*号/)
    assert.doesNotMatch(call.userText, /狼队密聊/)
    assert.doesNotMatch(call.userText, /你的狼队友/)
    assert.doesNotMatch(call.userText, /SECRET_THOUGHT/)
  }
  assert.ok(fake.calls.some(call => call.seat === seerSeat && !call.isReviewPost && call.userText.includes('你的身份')))
  assert.ok(done.events.some(event => event.kind === 'thought' && event.visibility === 'god' && event.actor === seerSeat))
  // Player review prompts get the full game record except any thought.
  for (const call of fake.calls.filter(item => item.isReviewPost)) {
    assert.doesNotMatch(call.userText, /SECRET_THOUGHT/)
  }
  // God sees everything: all players' inner OS plus review posts, memories, library prompt sections.
  const godCall = fake.calls.find(call => call.isGod)
  assert.ok(godCall !== undefined)
  assert.match(godCall.userText, /SECRET_THOUGHT_/)
  assert.match(godCall.userText, /复盘发言：这局各有失误/)
  assert.match(godCall.userText, /各席私有记忆/)
  assert.match(godCall.userText, /已确认公共经验库/)
})

test('seats and God models are validated against the live catalog before a game starts', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const unknownProvider = arenaSeats()
  unknownProvider[3].model = { provider: 'not-a-provider', model: 'm1' }
  const badProvider = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: unknownProvider, god: { provider: 'prov-b', model: 'm2' } } })
  assert.equal(badProvider.status, 400)
  assert.equal(badProvider.body.error, 'model-unavailable')
  assert.match(badProvider.body.detail, /第 4 席/)

  const unknownModel = arenaSeats()
  unknownModel[6].model = { provider: 'prov-b', model: 'nope' }
  const badModel = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: unknownModel, god: { provider: 'prov-b', model: 'm2' } } })
  assert.equal(badModel.status, 400)
  assert.equal(badModel.body.error, 'model-unavailable')
  assert.match(badModel.body.detail, /第 7 席/)

  const badGod = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: arenaSeats(), god: { provider: 'prov-a', model: 'missing' } } })
  assert.equal(badGod.status, 400)
  assert.equal(badGod.body.error, 'model-unavailable')
  assert.match(badGod.body.detail, /上帝 AI/)
  assert.equal(fake.calls.length, 0, 'a rejected setup never calls a model')

  const badQuota = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: arenaSeats(), god: { provider: 'prov-b', model: 'm2' }, settings: { reviewQuota: 6 } } })
  assert.equal(badQuota.status, 400)
  assert.equal(badQuota.body.error, 'bad-settings')
  assert.equal(fake.calls.length, 0)
})

test('preflight probes each distinct selected route once and blocks the game on a failed probe', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const passed = await h.call('/arena', {
    method: 'POST',
    body: { op: 'new', preflight: true, seats: arenaSeats(), god: { provider: 'prov-b', model: 'm2' }, settings: { reviewQuota: 0 } },
  })
  assert.equal(passed.status, 200, JSON.stringify(passed.body))
  assert.equal(passed.body.preflight.ok, true)
  assert.equal(passed.body.preflight.results.length, 2, 'duplicate seat routes are probed once')
  assert.equal(fake.calls.filter(call => call.userText.includes('极短的连通性测试')).length, 2)

  const broken = makeLlm({
    handler(text, call) {
      if (text.includes('极短的连通性测试') && call.provider === 'prov-b') throw new Error('provider offline')
      return defaultReply(text, call)
    },
  })
  const brokenHost = harness({ llm: broken.llm })
  const failed = await brokenHost.call('/arena', {
    method: 'POST',
    body: { op: 'new', preflight: true, seats: arenaSeats(), god: { provider: 'prov-b', model: 'm2' } },
  })
  assert.equal(failed.status, 200, JSON.stringify(failed.body))
  assert.equal(failed.body.preflight.ok, false)
  assert.equal(failed.body.game, undefined)
  assert.equal(failed.body.preflight.results.find(item => item.provider === 'prov-b').ok, false)
  const empty = await brokenHost.call('/arena')
  assert.deepEqual(empty.body.games, [])
})

test('a missing God model defaults to seat 1 and reviewQuota 0 skips the meeting then judges directly', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const reply = await h.call('/arena', {
    method: 'POST',
    body: { op: 'new', seats: arenaSeats(), settings: { reviewQuota: 0, timeoutMs: 90_000 } },
  })
  assert.equal(reply.status, 200, JSON.stringify(reply.body))
  assert.deepEqual(reply.body.game.godModel, { provider: 'prov-a', model: 'm1' })
  const done = await waitJudged(h, reply.body.game.id)
  assert.equal(done.game.god.review.status, 'skipped')
  assert.equal(done.events.filter(event => event.kind === 'review_post').length, 0)
  assert.equal(done.game.god.judge.status, 'done')
  const godCalls = fake.calls.filter(call => call.isGod)
  assert.equal(godCalls.length, 1)
  assert.equal(godCalls[0].provider, 'prov-a')
  assert.equal(godCalls[0].model, 'm1')
})

test('invalid action output retries once, pauses visibly, and resumes on the same step', async () => {
  let broken = true
  const fake = makeLlm({
    handler(text, call) {
      if (broken && text.includes('决定狼队今晚袭击谁')) return '这不是 JSON'
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  const paused = await waitFor(async () => {
    const reply = await fetchGame(h, id)
    return reply.game.status === 'paused' ? reply : null
  }, 'paused game')
  assert.equal(paused.game.pauseReason.kind, 'invalid-output')
  assert.match(paused.game.pauseReason.message, /没有给出合法格式/)
  const wolfVotes = fake.calls.filter(call => call.userText.includes('决定狼队今晚袭击谁'))
  assert.equal(wolfVotes.length, 2, 'one attempt plus one retry')
  broken = false
  const resumed = await h.call('/arena', { method: 'POST', body: { op: 'resume', id } })
  assert.equal(resumed.status, 200, JSON.stringify(resumed.body))
  await waitJudged(h, id, 'judged after retry')
})

test('pause aborts the in-flight ask and resume restarts the same step', async () => {
  let release
  let blockFirst = true
  const gate = new Promise(resolve => { release = resolve })
  const fake = makeLlm({
    async handler(text, call) {
      if (blockFirst) {
        blockFirst = false
        await gate
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  await waitFor(() => fake.calls.length === 1, 'first in-flight stream')
  const paused = await h.call('/arena', { method: 'POST', body: { op: 'pause', id } })
  assert.equal(paused.status, 200, JSON.stringify(paused.body))
  assert.equal(paused.body.game.status, 'paused')
  assert.equal(paused.body.game.pauseReason.kind, 'user')
  release()
  await sleep(10)
  const afterAbort = await fetchGame(h, id)
  assert.equal(afterAbort.game.status, 'paused')
  assert.equal(afterAbort.game.state.phase, 'night_wolves_chat')
  const resumed = await h.call('/arena', { method: 'POST', body: { op: 'resume', id } })
  assert.equal(resumed.status, 200, JSON.stringify(resumed.body))
  await waitJudged(h, id, 'judged after resume')
  assert.ok(fake.calls.filter(call => call.userText.includes('现在是狼队夜间密谈')).length >= 2)
})

test('abort ends the game and a late in-flight reply is never committed', async () => {
  let release
  let blockFirst = true
  const gate = new Promise(resolve => { release = resolve })
  const fake = makeLlm({
    async handler(text, call) {
      if (blockFirst) { blockFirst = false; await gate }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  await waitFor(() => fake.calls.length === 1, 'first in-flight stream')
  const before = (await fetchGame(h, id)).events.length
  const aborted = await h.call('/arena', { method: 'POST', body: { op: 'abort', id } })
  assert.equal(aborted.status, 200, JSON.stringify(aborted.body))
  assert.equal(aborted.body.game.status, 'aborted')
  release()
  await sleep(20)
  const after = await fetchGame(h, id)
  assert.equal(after.game.status, 'aborted')
  assert.equal(after.events.length, before, 'the late reply must not append an event')
  assert.equal(after.game.state.phase, 'night_wolves_chat')
  assert.equal((await h.call('/arena', { method: 'POST', body: { op: 'resume', id } })).status, 400)
  const fresh = await startGame(h)
  assert.equal(fresh.game.status, 'running', 'an aborted game no longer blocks a new one')
})

test('review meeting failure of one seat is recorded without pausing the game or blocking other seats', async () => {
  let failedOnce = false
  const fake = makeLlm({
    handler(text, call) {
      if (call.isReviewPost && call.seat === 4 && call.userText.includes('第 1 / 2 轮') && !failedOnce) {
        failedOnce = true
        throw new Error('复盘席 4 单次失败')
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const done = await waitJudged(h, created.game.id)
  assert.equal(done.game.god.review.status, 'done')
  assert.equal(done.game.god.review.errors.length, 1)
  assert.equal(done.game.god.review.errors[0].seat, 4)
  assert.equal(done.game.god.review.totalPosts, 17)
  assert.equal(done.game.god.judge.status, 'done')
})

test('God judgment format failure becomes a retryable error and retry succeeds without changing the finished game', async () => {
  let broken = true
  const fake = makeLlm({
    handler(text, call) {
      if (call.isGod && broken) return JSON.stringify({ summary: '缺少分数', scores: [], mvp: 1 })
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  const failed = await waitFor(async () => {
    const body = await fetchGame(h, id)
    return body.game.status === 'finished' && body.game.god?.judge?.status === 'error' ? body : null
  }, 'God judgment error')
  assert.match(failed.game.god.judge.error, /scores|覆盖|9/)
  assert.equal(failed.game.god.status, 'error')
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  assert.equal(Number(db.prepare('SELECT COUNT(*) AS total FROM arena_ratings WHERE game = ?').get(id).total), 0)
  db.close()
  broken = false
  const retried = await h.call('/arena', { method: 'POST', body: { op: 'review', id } })
  assert.equal(retried.status, 200, JSON.stringify(retried.body))
  const done = await waitJudged(h, id)
  assert.equal(done.game.status, 'finished')
  assert.equal(done.game.god.judge.status, 'done')
  assert.equal(fake.calls.filter(call => call.isReviewPost).length, 18, 'review posts are not repeated on God retry')
  assert.equal(fake.calls.filter(call => call.isGod).length, 2)
})

test('confirming and rejecting pending lessons only writes approved entries into the public library; delete removes one', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  const done = await waitJudged(h, id)
  const pending = done.game.god.judge.pendingLessons
  assert.equal(pending.length, 2)
  assert.deepEqual(done.lessons, [], 'pending lessons are not public before confirmation')

  const first = pending[0].id
  const second = pending[1].id
  const confirmed = await h.call('/arena', { method: 'POST', body: { op: 'resolve-lessons', id, approve: [first], reject: [second] } })
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body))
  assert.equal(confirmed.body.lessons.length, 1)
  assert.equal(confirmed.body.lessons[0].id, first)
  assert.equal(confirmed.body.lessons[0].text, pending[0].text)
  assert.equal(confirmed.body.lessons[0].rationale, pending[0].rationale)
  assert.deepEqual(confirmed.body.lessons[0].sourceSeats, pending[0].sourceSeats)
  assert.equal(confirmed.body.lessons[0].sourceGameId, id)
  assert.equal(confirmed.body.lessons[0].judgeProvider, 'prov-b')
  assert.equal(confirmed.body.lessons[0].judgeModel, 'm2')
  assert.equal(confirmed.body.lessons[0].rubricVersion, 'arena-rubric-v2')
  assert.ok(confirmed.body.lessons[0].approvedAt > 0)
  assert.deepEqual(confirmed.body.game.god.judge.pendingLessons, [])
  assert.equal(confirmed.body.game.god.status, 'awaiting-confirm', 'the rule proposal is a separate approval and was not touched')
  assert.deepEqual(confirmed.body.game.god.lessonDecision.approved, [first])
  assert.deepEqual(confirmed.body.game.god.lessonDecision.rejected, [second])
  const ignoredRule = await h.call('/arena', { method: 'POST', body: { op: 'resolve-loopholes', id, index: 0, decision: 'reject' } })
  assert.equal(ignoredRule.status, 200, JSON.stringify(ignoredRule.body))
  assert.equal(ignoredRule.body.game.god.status, 'done')
  assert.equal(ignoredRule.body.ruleVersions.length, 3, 'rejecting a loophole publishes no rule version')
  assert.deepEqual(ignoredRule.body.game.god.ruleDecision.rejected.map(item => item.index), [0])
  const listed = await h.call('/arena')
  assert.equal(listed.body.lessons.length, 1)
  const again = await h.call('/arena', { method: 'POST', body: { op: 'resolve-lessons', id, approve: [first] } })
  assert.equal(again.status, 400)
  assert.equal(again.body.error, 'no-pending')

  const deleted = await h.call('/arena', { method: 'POST', body: { op: 'delete-lesson', lessonId: first } })
  assert.equal(deleted.status, 200, JSON.stringify(deleted.body))
  assert.deepEqual(deleted.body.lessons, [])
})

test('rule loopholes are a separate confirmation: accepting publishes a version, later games pin it, old games and ratings keep theirs', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  assert.equal(created.game.state.rulesVersion, 6)
  assert.match(created.game.state.rulesText, /空刀/)
  assert.match(created.game.state.rulesText, /自刀/)
  assert.match(created.game.state.rulesText, /自爆/)
  const done = await waitJudged(h, id)
  assert.deepEqual(done.ruleVersions.map(item => item.version), [1, 2, 6])
  assert.equal(done.ruleVersions[0].text.includes('空刀'), false, 'v1 stays the historical rulebook')
  assert.match(done.ruleVersions[1].text, /空刀/)
  assert.match(done.ruleVersions[2].text, /自爆/)
  assert.equal(done.game.god.status, 'awaiting-confirm')
  assert.equal(done.game.god.ruleDecision, undefined)
  assert.equal(done.statistics.totalGames, 1)
  assert.equal(done.statistics.totalRatings, 9)
  assert.equal(done.statistics.models.length, 2, 'two provider/model groups before reasoning split')

  const judgePrompt = fake.calls.filter(call => call.isGod).at(-1)
  assert.match(judgePrompt.userText, /本局采用的规则（v6/)
  assert.match(judgePrompt.userText, /空刀/)
  assert.match(judgePrompt.userText, /自爆/)
  assert.match(judgePrompt.userText, /三类内容必须分开输出/)
  const wolfPrompt = fake.calls.find(call => call.userText.includes('决定狼队今晚袭击谁'))
  assert.match(wolfPrompt.userText, /也可以选择不刀人（空刀）/)
  assert.match(wolfPrompt.userText, /"target": null/)

  const proposal = done.game.god.judge.loopholes[0]
  const accepted = await h.call('/arena', { method: 'POST', body: { op: 'resolve-loopholes', id, index: 0, decision: 'accept' } })
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body))
  assert.equal(accepted.body.game.god.ruleDecision.accepted.length, 1)
  assert.equal(accepted.body.game.god.ruleDecision.accepted[0].index, 0)
  assert.equal(accepted.body.game.god.ruleDecision.accepted[0].version, 7)
  assert.equal(accepted.body.game.god.status, 'awaiting-confirm', 'pending lessons still keep the God flow open')
  assert.deepEqual(accepted.body.ruleVersions.map(item => item.version), [1, 2, 6, 7])
  const acceptedVersion = accepted.body.ruleVersions.at(-1)
  assert.equal(acceptedVersion.source, 'god-loophole')
  assert.equal(acceptedVersion.sourceGameId, id)
  assert.equal(acceptedVersion.sourceLoopholeIndex, 0)
  assert.equal(acceptedVersion.baseVersion, 6)
  assert.deepEqual(acceptedVersion.evidenceSeqs, [1])
  assert.equal(acceptedVersion.change, proposal.summary)
  assert.equal(acceptedVersion.proposedRule, proposal.proposedRule)
  assert.match(acceptedVersion.text, /【v7 补充规则】/)
  assert.ok(acceptedVersion.text.includes(proposal.proposedRule))
  assert.equal(accepted.body.game.state.rulesVersion, 6, 'the judged game stays pinned to its original rules')
  assert.equal(accepted.body.game.state.rulesText, done.ruleVersions.at(-1).text)
  assert.equal(accepted.body.game.god.judge.pendingLessons.length, 2, 'accepting a rule does not confirm lessons')
  assert.equal(accepted.body.game.god.lessonDecision, undefined)

  const again = await h.call('/arena', { method: 'POST', body: { op: 'resolve-loopholes', id, index: 0, decision: 'accept' } })
  assert.equal(again.status, 400)
  assert.equal(again.body.error, 'rule-already-decided')

  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const ratingRules = db.prepare('SELECT value FROM arena_ratings WHERE game = ?').all(id)
    .map(row => JSON.parse(row.value).rulesVersion)
  db.close()
  assert.deepEqual(ratingRules, Array.from({ length: 9 }, () => 6))

  const second = await startGame(h)
  assert.equal(second.game.state.rulesVersion, 7)
  assert.ok(second.game.state.rulesText.includes(proposal.proposedRule))
  const secondDone = await waitJudged(h, second.game.id)
  assert.equal(secondDone.game.state.rulesVersion, 7)
  assert.equal(secondDone.ruleVersions.at(-1).version, 7)
  const secondJudgePrompt = fake.calls.filter(call => call.isGod).at(-1)
  assert.match(secondJudgePrompt.userText, /本局采用的规则（v7/)
  assert.match(secondJudgePrompt.userText, /添加补充示例裁定|补充示例裁定/)
})

test('existing v1–v5 rulebooks are preserved byte-for-byte while the shipped v6 seed is backfilled once', async () => {
  const home = mkdtempSync(join(tmpdir(), 'dispatch-board-arena-migrate-'))
  mkdirSync(join(home, 'storages'), { recursive: true })
  const dbPath = join(home, 'storages', 'dispatch-board.db')
  const db = new DatabaseSync(dbPath)
  db.exec('CREATE TABLE arena_rule_versions (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  const old = Array.from({ length: 5 }, (_, index) => ({
    version: index + 1,
    title: `历史规则 v${index + 1}`,
    change: '此前已落库并确认的规则',
    source: index === 0 ? 'base' : index === 1 ? 'rule-update' : 'god-loophole',
    text: `历史规则正文 v${index + 1}，不得改写。`,
    createdAt: 1000 + index,
  }))
  const insert = db.prepare('INSERT INTO arena_rule_versions (key, value) VALUES (?, ?)')
  for (const version of old) insert.run(String(version.version), JSON.stringify(version))
  db.close()

  const h = harness({ home })
  const first = await h.call('/arena')
  assert.equal(first.status, 200)
  assert.deepEqual(first.body.ruleVersions.map(item => item.version), [1, 2, 3, 4, 5, 6])
  for (const previous of old) {
    assert.deepEqual(first.body.ruleVersions.find(item => item.version === previous.version), previous)
  }
  const v6 = first.body.ruleVersions.find(item => item.version === 6)
  assert.equal(v6.source, 'rule-update')
  assert.match(v6.text, /自爆/)
  assert.match(v6.text, /平票 PK/)
  assert.match(v6.text, /不再获知当夜的狼刀目标/)

  const second = await h.call('/arena')
  assert.deepEqual(second.body.ruleVersions, first.body.ruleVersions, 'the backfill is idempotent')
  const check = new DatabaseSync(dbPath, { readOnly: true })
  const rows = check.prepare('SELECT key, value FROM arena_rule_versions ORDER BY CAST(key AS INTEGER)').all()
  check.close()
  assert.equal(rows.length, 6)
  for (const previous of old) {
    assert.deepEqual(JSON.parse(rows[previous.version - 1].value), previous)
  }
})

test('memory tools: each seat has a private per-game memory; writes are capped and do not pause; tools count as calls', async () => {
  const memoryContent = '记住：3 号可疑，先听 5 号发言。'
  const toolCalls = []
  let armed = true
  let writerSeat = null
  const fake = makeLlm({
    handler(text, call, index, request) {
      if (armed && !call.isGod && !call.isReviewPost && call.seat !== null && !call.userText.includes('复盘会') && call.toolMessages.length === 0) {
        armed = false
        writerSeat = call.seat
        return { toolCalls: [{ id: 'call-write', name: 'memory_write', arguments: JSON.stringify({ content: memoryContent }) }] }
      }
      if (!call.isGod && !call.isReviewPost && call.seat === writerSeat && call.toolMessages.length > 0 && call.lastToolText?.includes('已写入你的私有记忆')) {
        toolCalls.push(call)
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  // Let the first wolf chat complete its tool loop, then inspect while the game is running or finished.
  const done = await waitJudged(h, id)
  assert.equal(toolCalls.length, 1)
  assert.ok(writerSeat >= 1 && writerSeat <= 9)
  assert.match(toolCalls[0].lastToolText, /已写入你的私有记忆/)
  const memories = done.memories
  assert.equal(memories.length, 1)
  assert.equal(memories[0].seat, writerSeat)
  assert.equal(memories[0].text, memoryContent)
  assert.ok(toolCalls[0].messages.some(message => message.role === 'assistant' && message.content.some(block => block.type === 'tool-call' && block.name === 'memory_write')))
  assert.ok(toolCalls[0].messages.some(message => message.role === 'tool' && message.isError === false))
  // The God prompt sees the private memory (God sees everything like the spectator); review prompts do not auto-inject it.
  assert.match(fake.calls.find(call => call.isGod).userText, /记住：3 号可疑/)
  for (const call of fake.calls.filter(item => item.isReviewPost)) assert.doesNotMatch(call.userText, /记住：3 号可疑/)
  // The tool round counted as an extra model call and tokens in the game usage.
  assert.ok(done.game.usage.calls > 20)
  // A fresh game starts with empty seat memories, and there is no route to write memory for another seat.
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  assert.equal(Number(db.prepare('SELECT COUNT(*) AS total FROM arena_memories WHERE game = ?').get(id).total), 1)
  db.close()
})

test('memory tool errors (too long / bad args) are returned to the model without pausing the game', async () => {
  let errorResult = null
  let armed = true
  const fake = makeLlm({
    handler(text, call) {
      if (armed && !call.isGod && !call.isReviewPost && call.seat !== null && !text.includes('复盘会') && call.toolMessages.length === 0) {
        armed = false
        return { toolCalls: [{ name: 'memory_write', arguments: JSON.stringify({ content: 'x'.repeat(4001) }) }] }
      }
      if (!call.isGod && !call.isReviewPost && call.seat !== null && !text.includes('复盘会') && call.toolMessages.length > 0 && call.lastToolText?.includes('最多 4000 字')) {
        errorResult = call.lastToolText
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const done = await waitJudged(h, created.game.id)
  assert.match(errorResult, /最多 4000 字/)
  assert.deepEqual(done.memories, [])
  assert.equal(done.game.god.judge.status, 'done')
})

test('public experience library is read-only in gameplay via experience_read; new games see only confirmed entries', async () => {
  let armed = true
  let readCalls = []
  const fake = makeLlm({
    handler(text, call) {
      if (armed && !call.isGod && !call.isReviewPost && call.seat !== null && !call.userText.includes('复盘会') && call.toolMessages.length === 0) {
        armed = false
        return { toolCalls: [{ name: 'experience_read', arguments: JSON.stringify({ query: '经验' }) }] }
      }
      if (!call.isGod && !call.isReviewPost && call.seat !== null && call.toolMessages.length > 0 && call.lastToolText?.startsWith('公共经验库')) {
        readCalls.push(call)
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  // Game 1: empty library; no tool writes are possible.
  const first = await startGame(h)
  const firstDone = await waitJudged(h, first.game.id)
  assert.equal(readCalls.length, 1)
  assert.match(readCalls[0].lastToolText, /没有匹配的已确认条目|目前为空/)
  // Confirm one lesson from game 1.
  const pending = firstDone.game.god.judge.pendingLessons
  const approved = await h.call('/arena', { method: 'POST', body: { op: 'resolve-lessons', id: first.game.id, approve: [pending[0].id] } })
  assert.equal(approved.status, 200)
  // Game 2: its God prompt also sees the approved library, and seat 1 can read it via tool.
  armed = true
  const second = await startGame(h)
  const secondDone = await waitJudged(h, second.game.id)
  const secondGod = fake.calls.filter(call => call.isGod).at(-1)
  assert.match(secondGod.userText, /上帝整理后的经验一/)
  assert.equal(readCalls.length, 2)
  assert.match(readCalls[1].lastToolText, /上帝整理后的经验一/)
  assert.equal(secondDone.game.status, 'finished')
})

test('settings: per-game timeout and review quota are stored, listed, adjustable while live, and validated', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const created = await startGame(h, { settings: { timeoutMs: 120_000, reviewQuota: 1 } })
  const id = created.game.id
  assert.equal(created.game.settings.timeoutMs, 120_000)
  assert.equal(created.game.settings.reviewQuota, 1)
  const listed = await h.call('/arena')
  assert.equal(listed.body.games.find(game => game.id === id)?.timeoutMs, 120_000)
  assert.equal(listed.body.games.find(game => game.id === id)?.reviewQuota, 1)
  const updated = await h.call('/arena', { method: 'POST', body: { op: 'settings', id, settings: { timeoutMs: 180_000, reviewQuota: 3 } } })
  assert.equal(updated.status, 200, JSON.stringify(updated.body))
  assert.equal(updated.body.game.settings.timeoutMs, 180_000)
  assert.equal(updated.body.game.settings.reviewQuota, 3)
  const tooSmall = await h.call('/arena', { method: 'POST', body: { op: 'settings', id, settings: { timeoutMs: 500 } } })
  assert.equal(tooSmall.status, 400)
  assert.equal(tooSmall.body.error, 'bad-settings')
  assert.match(tooSmall.body.detail, /1–900 秒/)
  const badQuota = await h.call('/arena', { method: 'POST', body: { op: 'settings', id, settings: { reviewQuota: -1 } } })
  assert.equal(badQuota.status, 400)
  const still = await fetchGame(h, id)
  assert.equal(still.game.settings.timeoutMs, 180_000)
  assert.equal(still.game.settings.reviewQuota, 3)
  await waitJudged(h, id)
})

test('a slow call pauses at the configured timeout threshold and resumes after raising it', async () => {
  let blockFirst = true
  const fake = makeLlm({
    handler(text, call) {
      if (blockFirst && text.includes('现在是狼队夜间密谈')) {
        blockFirst = false
        return new Promise((_, reject) => {
          if (call.signal?.aborted) { reject(new DOMException('aborted', 'AbortError')); return }
          call.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
        })
      }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h, { settings: { timeoutMs: 1_000, reviewQuota: 0 } })
  const id = created.game.id
  const paused = await waitFor(async () => {
    const reply = await fetchGame(h, id)
    return reply.game.status === 'paused' ? reply : null
  }, 'timeout pause', 5000)
  assert.equal(paused.game.pauseReason.kind, 'timeout')
  assert.match(paused.game.pauseReason.message, /超过 1 秒/)
  const raised = await h.call('/arena', { method: 'POST', body: { op: 'settings', id, settings: { timeoutMs: 60_000 } } })
  assert.equal(raised.status, 200, JSON.stringify(raised.body))
  assert.equal(raised.body.game.status, 'paused', 'raising the threshold does not auto-resume')
  const resumed = await h.call('/arena', { method: 'POST', body: { op: 'resume', id } })
  assert.equal(resumed.status, 200, JSON.stringify(resumed.body))
  await waitJudged(h, id, 'judged after raising timeout')
})

test('reasoning effort choices are validated for seats and God', async () => {
  const fake = makeLlm({
    async resolveModelInfo(provider, model) {
      return model === 'm1'
        ? { provider, id: model, reasoning: { efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }], defaultEffort: 'low' } }
        : { provider, id: model, reasoning: { efforts: [{ id: 'low', name: '低' }], defaultEffort: 'low' } }
    },
  })
  const h = harness({ llm: fake.llm })
  const seats = arenaSeats()
  seats[0].model.reasoningEffort = 'high'
  seats[1].model.reasoningEffort = 'bogus'
  const bad = await h.call('/arena', { method: 'POST', body: { op: 'new', seats, god: { provider: 'prov-b', model: 'm2' } } })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.error, 'bad-reasoning')
  assert.match(bad.body.detail, /第 2 席/)
  assert.equal(fake.calls.length, 0)
  delete seats[1].model.reasoningEffort
  const badGod = await h.call('/arena', { method: 'POST', body: { op: 'new', seats, god: { provider: 'prov-b', model: 'm2', reasoningEffort: 'bogus' } } })
  assert.equal(badGod.status, 400)
  assert.equal(badGod.body.error, 'bad-reasoning')
  assert.match(badGod.body.detail, /上帝 AI/)
  const ok = await h.call('/arena', { method: 'POST', body: { op: 'new', seats, god: { provider: 'prov-b', model: 'm2', reasoningEffort: 'low' }, settings: { timeoutMs: 90_000, reviewQuota: 0 } } })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  assert.equal(ok.body.game.state.seats[0].model.reasoningEffort, 'high')
  assert.equal(ok.body.game.godModel.reasoningEffort, 'low')
  const done = await waitJudged(h, ok.body.game.id)
  const playerCalls = fake.calls.filter(call => call.seat !== null && !call.isReviewPost && !call.isGod)
  assert.ok(playerCalls.length > 0)
  assert.ok(playerCalls.filter(call => call.seat === 1).every(call => call.reasoningEffort === 'high'))
  const godCall = fake.calls.find(call => call.isGod)
  assert.equal(godCall.reasoningEffort, 'low')
  assert.equal(done.game.status, 'finished')
})

test('reasoning deltas become god-only thoughts and never enter player prompts; review thoughts also stay god-only', async () => {
  const fake = makeLlm({
    reasoning: (text, call) => call.seat === null ? undefined : `SECRET_THOUGHT_${call.seat}_${call.isReviewPost ? 'review' : 'game'}`,
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h, { settings: { reviewQuota: 1 } })
  const done = await waitJudged(h, created.game.id)
  const thoughts = done.events.filter(event => event.kind === 'thought')
  assert.ok(thoughts.length > 10, `expected thoughts, saw ${thoughts.length}`)
  assert.ok(thoughts.some(event => event.data?.call === 'review_post'), 'review thoughts should be recorded god-only')
  for (const event of thoughts) {
    assert.equal(event.visibility, 'god')
    assert.equal(typeof event.actor, 'number')
    assert.match(event.text, /^SECRET_THOUGHT_\d+_(game|review)$/)
  }
  for (const call of fake.calls.filter(item => item.seat !== null && !item.isReviewPost && !item.isGod)) {
    assert.doesNotMatch(call.userText, /SECRET_THOUGHT/, 'inner OS must never leak into a player prompt')
  }
  const review = fake.calls.filter(call => call.isReviewPost)
  assert.ok(review.length > 0)
  for (const call of review) assert.doesNotMatch(call.userText, /SECRET_THOUGHT/)
  const godCall = fake.calls.find(call => call.isGod)
  assert.match(godCall.userText, /SECRET_THOUGHT_\d+_game/)
  assert.match(godCall.userText, /SECRET_THOUGHT_\d+_review/)
})

test('review quota controls round count and each review turn is a seat call; quota 1 gives 9 posts', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const created = await startGame(h, { settings: { reviewQuota: 1 } })
  const done = await waitJudged(h, created.game.id)
  const posts = done.events.filter(event => event.kind === 'review_post')
  assert.equal(posts.length, 9)
  assert.deepEqual(posts.map(event => event.actor), [1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.ok(posts.every(event => event.data.round === 1))
  const reviewCalls = fake.calls.filter(call => call.isReviewPost)
  assert.equal(reviewCalls.length, 9)
  assert.equal(new Set(reviewCalls.map(call => call.seat)).size, 9)
})

test('deleting a finished game removes its snapshot, timeline, memories and ratings but keeps confirmed public lessons', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const finishGame = async () => {
    const created = await startGame(h, { settings: { reviewQuota: 1 } })
    const done = await waitJudged(h, created.game.id)
    return done
  }
  const first = await finishGame()
  const id = first.game.id
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const count = table => Number(db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total)
  const gameEvents = gameId => Number(db.prepare('SELECT COUNT(*) AS total FROM arena_events WHERE game = ?').get(gameId).total)
  const gameRatings = gameId => Number(db.prepare('SELECT COUNT(*) AS total FROM arena_ratings WHERE game = ?').get(gameId).total)
  assert.equal(count('arena_games'), 1)
  assert.equal(gameEvents(id) > 0, true)
  assert.equal(gameRatings(id), 9)
  const pending = first.game.god.judge.pendingLessons
  const approved = await h.call('/arena', { method: 'POST', body: { op: 'resolve-lessons', id, approve: [pending[0].id], reject: [pending[1].id] } })
  assert.equal(approved.status, 200)
  const removed = await h.call('/arena', { method: 'POST', body: { op: 'delete', id } })
  assert.equal(removed.status, 200, JSON.stringify(removed.body))
  assert.equal(removed.body.deleted, id)
  assert.deepEqual(removed.body.games, [])
  assert.equal(removed.body.activeGameId, null)
  assert.equal(count('arena_games'), 0)
  assert.equal(gameEvents(id), 0)
  assert.equal(gameRatings(id), 0)
  assert.equal(count('arena_lessons'), 1, 'confirmed public lessons survive deleting the source game')
  assert.equal((await h.call(`/arena?gameId=${id}`)).status, 404)
  const list = await h.call('/arena')
  assert.equal(list.body.lessons.length, 1)
  db.close()
})

test('deleting a running game aborts the in-flight ask, leaves no residue and unblocks a fresh game', async () => {
  let release
  let blockFirst = true
  const gate = new Promise(resolve => { release = resolve })
  const fake = makeLlm({
    async handler(text, call) {
      if (blockFirst) { blockFirst = false; await gate }
      return defaultReply(text, call)
    },
  })
  const h = harness({ llm: fake.llm })
  const created = await startGame(h)
  const id = created.game.id
  await waitFor(() => fake.calls.length === 1, 'first in-flight stream')
  const removed = await h.call('/arena', { method: 'POST', body: { op: 'delete', id } })
  assert.equal(removed.status, 200, JSON.stringify(removed.body))
  release()
  await sleep(20)
  const list = await h.call('/arena')
  assert.deepEqual(list.body.games, [])
  const db = new DatabaseSync(join(h.home, 'storages', 'dispatch-board.db'))
  const count = table => Number(db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total)
  assert.equal(count('arena_games'), 0)
  assert.equal(count('arena_events'), 0)
  assert.equal(count('arena_ratings'), 0)
  db.close()
  const fresh = await startGame(h, { settings: { reviewQuota: 0 } })
  assert.equal(fresh.game.status, 'running')
  await waitJudged(h, fresh.game.id)
})

test('a game left running by an earlier host process is interrupted, then resumable', async () => {
  let release
  let blockFirst = true
  const gate = new Promise(resolve => { release = resolve })
  const fake = makeLlm({
    async handler(text, call) {
      if (blockFirst) { blockFirst = false; await gate }
      return defaultReply(text, call)
    },
  })
  const firstHost = harness({ llm: fake.llm })
  const created = await startGame(firstHost, { settings: { reviewQuota: 0 } })
  const id = created.game.id
  await waitFor(() => fake.calls.length === 1, 'first in-flight stream')
  const nextLlm = makeLlm()
  const nextHost = harness({ llm: nextLlm.llm, home: firstHost.home })
  const swept = await fetchGame(nextHost, id)
  assert.equal(swept.game.status, 'interrupted')
  assert.equal(swept.game.pauseReason.kind, 'interrupted')
  release()
  await sleep(20)
  const still = await fetchGame(nextHost, id)
  assert.equal(still.game.status, 'interrupted', 'a late reply must not revive an interrupted game')
  const resumed = await nextHost.call('/arena', { method: 'POST', body: { op: 'resume', id } })
  assert.equal(resumed.status, 200, JSON.stringify(resumed.body))
  await waitJudged(nextHost, id, 'judged after restart resume')
  assert.ok(nextLlm.calls.length > 0)
})

test('only one unfinished game is allowed and an aborted game does not block a new one', async () => {
  const fake = makeLlm()
  const h = harness({ llm: fake.llm })
  const first = await startGame(h)
  await h.call('/arena', { method: 'POST', body: { op: 'pause', id: first.game.id } })
  const second = await h.call('/arena', { method: 'POST', body: { op: 'new', seats: arenaSeats(), god: { provider: 'prov-b', model: 'm2' } } })
  assert.equal(second.status, 409)
  assert.equal(second.body.error, 'arena-active')
})
