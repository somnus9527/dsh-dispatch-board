/**
 * Pure arena rules: standard 屠边 win conditions, 狼刀在先, hunter edge cases,
 * wolf self-knife, per-seat information boundaries, tool-era prompts, and the
 * post-game review / God reply parsers.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ARENA_CURRENT_RULE_VERSION,
  ARENA_MAX_CALLS,
  ARENA_MAX_DAYS,
  ARENA_MAX_INPUT_TOKENS,
  ARENA_OPTIONAL_TITLES,
  ARENA_RULE_MANUAL_V1,
  ARENA_RULE_MANUAL_V2,
  ARENA_RULE_MANUAL_V6,
  ARENA_RULE_SEEDS,
  ARENA_RUBRIC_VERSION,
  ARENA_RULESET,
  ARENA_TIER_MIN_GAMES,
  arenaRulesVersionOf,
  arenaTierForAverage,
  applyArenaReply,
  arenaWinReason,
  buildArenaGodPrompt,
  buildArenaPrompt,
  buildArenaReviewPostPrompt,
  createArena,
  defaultSeatNames,
  describeArenaEvent,
  eventsForSeat,
  nextArenaCall,
  parseArenaGodReply,
  parseArenaReply,
  parseArenaReviewPost,
  rolesForSeed,
  seatPlayer,
  summarizeArenaRatings,
  winnerOf,
  wolfKillCompletesEdge,
} from '../src/arena.ts'

function seats() {
  return defaultSeatNames().map((name, index) => ({
    seat: index + 1,
    name,
    model: { provider: 'provider-a', model: `model-${index % 2 === 0 ? 'a' : 'b'}` },
  }))
}

function simpleReply(call) {
  if (call.kind === 'wolf_chat' || call.kind === 'speech' || call.kind === 'last_words') return '随便说两句。'
  if (call.kind === 'witch') return JSON.stringify({ save: false, poison: null })
  if (call.kind === 'hunter') return JSON.stringify({ target: null })
  return JSON.stringify({ target: call.targets[0] ?? null })
}

function step(state, events, raw) {
  const call = nextArenaCall(state)
  assert.ok(call, 'a call is pending')
  const parsed = parseArenaReply(call, raw)
  assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.error)
  const result = applyArenaReply(state, events, call, parsed.value)
  events.push(...result.events)
  return result.state
}

function drainLastWords(state, events) {
  let guard = 0
  while (nextArenaCall(state)?.kind === 'last_words') {
    assert.ok(guard++ < 40)
    state = step(state, events, '遗言一句。')
  }
  return state
}

function nextAliveSeatForTest(state, seat) {
  for (let offset = 1; offset <= 9; offset += 1) {
    const candidate = ((seat - 1 + offset) % 9) + 1
    if (state.players.find(player => player.seat === candidate)?.alive === true) return candidate
  }
  return null
}

function fullGame(seed) {
  const created = createArena({ seed, seats: seats() })
  let state = created.state
  const events = created.events.slice()
  let guard = 0
  for (;;) {
    const call = nextArenaCall(state)
    if (call === null) break
    guard += 1
    assert.ok(guard < 2000, 'the game cannot loop forever')
    state = step(state, events, simpleReply(call))
  }
  return { state, events }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function preparedWitchNight(seed) {
  const created = createArena({ seed, seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  const witch = state.players.find(player => player.role === 'witch')
  state.phase = 'night_witch'
  state.day = 1
  state.antidoteLeft = true
  state.poisonLeft = true
  state.wolfTarget = null
  state.savedByWitch = false
  state.poisonTarget = null
  state.lastWords = []
  state.lastWordsIndex = 0
  state.lastWordsResume = null
  return { state, events, witch }
}

function witchCall(state, witch, extra = {}) {
  return {
    kind: 'witch', seat: witch.seat, day: state.day,
    targets: state.players.filter(player => player.alive && player.seat !== witch.seat).map(player => player.seat),
    victim: state.wolfTarget, canSave: state.wolfTarget !== null && state.antidoteLeft,
    canPoison: state.poisonLeft, ...extra,
  }
}

function onlyAlive(state, seatsToKeep) {
  const keep = new Set(seatsToKeep)
  for (const player of state.players) player.alive = keep.has(player.seat)
}

test('roles are a deterministic 3 wolf + 3 god + 3 villager shuffle, without personas', () => {
  const first = rolesForSeed('same-seed')
  assert.deepEqual(first, rolesForSeed('same-seed'))
  const counts = Object.fromEntries(['wolf', 'seer', 'witch', 'hunter', 'villager'].map(role => [role, first.filter(item => item === role).length]))
  assert.deepEqual(counts, { wolf: 3, seer: 1, witch: 1, hunter: 1, villager: 3 })
  assert.notDeepEqual(rolesForSeed('another-seed'), first)
  const { state } = createArena({ seed: 'seats', seats: seats() })
  assert.equal(Object.prototype.hasOwnProperty.call(state.seats[0], 'persona'), false)
})

test('a fresh game opens with the first living wolf chat and nine living seats', () => {
  const { state } = createArena({ seed: 'opening', seats: seats() })
  assert.equal(state.ruleset, ARENA_RULESET)
  assert.equal(state.day, 1)
  assert.equal(state.phase, 'night_wolves_chat')
  assert.equal(state.players.length, 9)
  const call = nextArenaCall(state)
  assert.equal(call.kind, 'wolf_chat')
  assert.equal(seatPlayer(state, call.seat).role, 'wolf')
  assert.deepEqual(state.players.filter(player => player.alive).map(player => player.seat), [1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.ok(ARENA_MAX_DAYS > 0 && ARENA_MAX_CALLS > 0 && ARENA_MAX_INPUT_TOKENS > 0)
})

test('scripted 9-player games finish under 屠边 with public, never-duplicated last words for dead seats', () => {
  const winners = new Set()
  for (let index = 0; index < 24; index += 1) {
    const { state, events } = fullGame(`full-${index}`)
    assert.equal(state.phase, 'ended')
    assert.ok(state.winner === 'wolves' || state.winner === 'good')
    winners.add(state.winner)
    assert.ok(events.some(event => event.kind === 'night_start'))
    assert.ok(events.some(event => event.kind === 'speech'))
    assert.ok(events.some(event => event.kind === 'vote_result'))
    assert.ok(events.some(event => event.kind === 'winner'))
    assert.ok(events.filter(event => event.kind === 'speech').every(event => event.visibility === 'public'))
    assert.ok(events.filter(event => event.kind === 'last_words').every(event => event.visibility === 'public'))
    const deadSeats = state.players.filter(player => !player.alive).map(player => player.seat).sort((a, b) => a - b)
    const lastWordSeats = events.filter(event => event.kind === 'last_words').map(event => event.actor).sort((a, b) => a - b)
    assert.equal(new Set(lastWordSeats).size, lastWordSeats.length, 'a seat speaks at most one last word')
    for (const seat of lastWordSeats) assert.ok(deadSeats.includes(seat), 'only a dead seat may speak last words')
    const winnerIndex = events.findIndex(item => item.kind === 'winner')
    for (let index = 0; index < events.length; index += 1) {
      if (events[index].kind === 'last_words') assert.ok(index < winnerIndex, 'no last word may follow the result')
    }
    assert.equal(typeof state.winReason, 'string')
    assert.ok(state.winReason.length > 0)
  }
  assert.ok(winners.size >= 1)
})

test('winnerOf uses 屠边: either all villagers or all gods out means wolves win', () => {
  const { state } = createArena({ seed: 'winner-edge', seats: seats() })
  const base = clone(state)
  assert.equal(winnerOf(base), null)
  const noVillagers = clone(base)
  for (const player of noVillagers.players) if (player.role === 'villager') player.alive = false
  assert.equal(winnerOf(noVillagers), 'wolves')
  const noGods = clone(base)
  for (const player of noGods.players) if (['seer', 'witch', 'hunter'].includes(player.role)) player.alive = false
  assert.equal(winnerOf(noGods), 'wolves')
  const noWolves = clone(base)
  for (const player of noWolves.players) if (player.role === 'wolf') player.alive = false
  assert.equal(winnerOf(noWolves), 'good')
  // With only one wolf alive and all gods + villagers alive, no parity ending happens.
  const oneWolf = clone(base)
  let skipped = false
  for (const player of oneWolf.players) if (player.role === 'wolf' && !skipped) skipped = true; else if (player.role === 'wolf') player.alive = false
  assert.equal(winnerOf(oneWolf), null)
})

test('狼刀在先: wolf kill wipes the last villager even when the witch poisons the last wolf that night', () => {
  const { state, events, witch } = preparedWitchNight('wolf-priority')
  const wolf = state.players.find(player => player.role === 'wolf')
  const lastVillager = state.players.find(player => player.role === 'villager')
  const keep = state.players.filter(player => player.role !== 'wolf' || player.seat === wolf.seat).map(player => player.seat)
  onlyAlive(state, keep.filter(seat => {
    const player = seatPlayer(state, seat)
    return player.role !== 'villager' || player.seat === lastVillager.seat
  }))
  // Make the wolf the only wolf alive, keep gods alive (witch included) and only one villager.
  for (const player of state.players) {
    if (player.role === 'wolf' && player.seat !== wolf.seat) player.alive = false
    if (player.role === 'villager' && player.seat !== lastVillager.seat) player.alive = false
  }
  witch.alive = true
  state.wolfTarget = lastVillager.seat
  state.savedByWitch = false
  const reply = { save: false, poison: wolf.seat }
  assert.equal(witchCall(state, witch).canPoison, true)
  const result = applyArenaReply(state, events, witchCall(state, witch), reply)
  let next = result.state
  const allEvents = [...events, ...result.events]
  assert.equal(wolfKillCompletesEdge(next), true)
  assert.equal(winnerOf(next, true), 'wolves')
  next = drainLastWords(next, allEvents)
  assert.equal(next.winner, 'wolves')
  assert.match(next.winReason, /狼刀在先/)
  assert.equal(seatPlayer(next, wolf.seat).alive, false)
  assert.equal(seatPlayer(next, lastVillager.seat).alive, false)
})

test('self-knife is legal for wolves and killing the last wolf gives good the win when no wolf edge was completed', () => {
  const { state, events, witch } = preparedWitchNight('wolf-self-kill')
  const wolves = state.players.filter(player => player.role === 'wolf')
  const lastWolf = wolves[0]
  for (const player of state.players) {
    if (player.role === 'wolf' && player.seat !== lastWolf.seat) player.alive = false
  }
  state.wolfTarget = lastWolf.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: null })
  let next = result.state
  const allEvents = [...events, ...result.events]
  assert.equal(seatPlayer(next, lastWolf.seat).alive, false)
  next = drainLastWords(next, allEvents)
  assert.equal(next.winner, 'good')
  assert.equal(next.winReason, '所有狼人都已出局')
})

test('self-knife of the last wolf plus poison on the last villager is a good win (wolf knife did not complete an edge)', () => {
  const { state, events, witch } = preparedWitchNight('self-kill-poison')
  const wolves = state.players.filter(player => player.role === 'wolf')
  const lastWolf = wolves[0]
  const lastVillager = state.players.find(player => player.role === 'villager')
  for (const player of state.players) {
    if (player.role === 'wolf' && player.seat !== lastWolf.seat) player.alive = false
    if (player.role === 'villager' && player.seat !== lastVillager.seat) player.alive = false
  }
  state.wolfTarget = lastWolf.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: lastVillager.seat })
  let next = result.state
  const allEvents = [...events, ...result.events]
  assert.equal(wolfKillCompletesEdge(next), false)
  next = drainLastWords(next, allEvents)
  assert.equal(next.winner, 'good')
})

test('wolf vote targets include living wolves so the team can self-knife', () => {
  const created = createArena({ seed: 'self-knife-target-list', seats: seats() })
  let state = created.state
  const events = created.events.slice()
  for (let guard = 0; guard < 40 && nextArenaCall(state)?.kind !== 'wolf_vote'; guard += 1) state = step(state, events, simpleReply(nextArenaCall(state)))
  const call = nextArenaCall(state)
  assert.equal(call.kind, 'wolf_vote')
  const alive = state.players.filter(player => player.alive).map(player => player.seat)
  assert.deepEqual(call.targets, alive)
  assert.ok(call.targets.includes(call.seat), 'a wolf may target itself')
  for (const player of state.players) if (player.role === 'wolf') assert.ok(call.targets.includes(player.seat))
})

test('a wolf-killed hunter who is not the last god gets last words then a shot prompt', () => {
  const { state, events, witch } = preparedWitchNight('hunter-shot')
  const hunter = state.players.find(player => player.role === 'hunter')
  state.wolfTarget = hunter.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: null })
  let next = result.state
  const allEvents = [...events, ...result.events]
  while (next.phase === 'last_words') next = step(next, allEvents, '遗言一句。')
  const call = nextArenaCall(next)
  assert.equal(call.kind, 'hunter')
  assert.equal(call.seat, hunter.seat)
  assert.ok(allEvents.some(event => event.kind === 'last_words' && event.actor === hunter.seat))
})

test('a poisoned hunter cannot shoot even when not the last god', () => {
  const { state, events, witch } = preparedWitchNight('poisoned-hunter')
  const hunter = state.players.find(player => player.role === 'hunter')
  const villager = state.players.find(player => player.role === 'villager')
  state.wolfTarget = villager.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: hunter.seat })
  let next = result.state
  const allEvents = [...events, ...result.events]
  while (next.phase === 'last_words') next = step(next, allEvents, '遗言一句。')
  assert.notEqual(next.phase, 'hunter')
  assert.equal(next.phase, 'day_speech')
  assert.equal(allEvents.some(event => event.kind === 'hunter_shot'), false)
  assert.equal(allEvents.some(event => event.kind === 'last_words' && event.actor === hunter.seat), true)
})

test('a hunter who is the last god killed at night is 闷枪 and immediate victory skips words and shot', () => {
  const { state, events, witch } = preparedWitchNight('last-god-hunter')
  const hunter = state.players.find(player => player.role === 'hunter')
  for (const player of state.players) {
    if (player.role === 'seer' || player.role === 'witch') player.alive = false
  }
  witch.alive = true // the witch must act this night; after acting she is still alive in state, so remove below after?
  // We only need the wolf kill to remove the last god (hunter); make the other gods dead, but the witch call itself is not a death.
  state.wolfTarget = hunter.seat
  state.savedByWitch = false
  // The witch is alive as the caller; kill her only via poison cannot target self. Instead poison is null and we
  // mark the other gods dead except the witch isn't allowed as an actor then. Use the witch alive for the call, then
  // wolves' kill must wipe gods including the witch: choose the witch as the last god instead? For the hunter-as-last-god
  // case we keep the witch dead in state and still call her action directly (pure engine function).
  for (const player of state.players) if (player.role === 'witch') player.alive = false
  const call = { kind: 'witch', seat: witch.seat, day: 1, targets: [hunter.seat], victim: hunter.seat, canSave: false, canPoison: false }
  const result = applyArenaReply(state, events, call, { save: false, poison: null })
  let next = result.state
  const allEvents = [...events, ...result.events]
  while (next.phase === 'last_words') next = step(next, allEvents, '遗言一句。')
  assert.equal(next.winner, 'wolves')
  assert.equal(next.phase, 'ended')
  assert.equal(nextArenaCall(next), null)
  assert.equal(allEvents.some(event => event.kind === 'hunter_shot'), false)
  assert.equal(allEvents.some(event => event.kind === 'last_words' && event.actor === hunter.seat), false)
  assert.match(next.winReason, /神职/)
})

test('a hunter who is the last god and is exiled is 闷枪: wolves win before any shot', () => {
  const created = createArena({ seed: 'exile-last-god', seats: seats() })
  let state = clone(created.state)
  const events = created.events.slice()
  const hunter = state.players.find(player => player.role === 'hunter')
  for (const player of state.players) if (player.role === 'seer' || player.role === 'witch') player.alive = false
  state.phase = 'day_vote'
  state.day = 2
  state.voteOrder = state.players.filter(player => player.alive).map(player => player.seat)
  state.voteIndex = 0
  state.votes = {}
  state.lastWords = []
  state.lastWordsIndex = 0
  state.lastWordsResume = null
  // Everyone alive votes the hunter out.
  while (nextArenaCall(state)?.kind === 'vote') {
    const call = nextArenaCall(state)
    const result = applyArenaReply(state, events, call, { target: hunter.seat })
    events.push(...result.events)
    state = result.state
  }
  assert.equal(state.phase, 'ended', 'the exile result itself ends the game before any last words')
  assert.equal(state.winner, 'wolves')
  assert.equal(state.phase, 'ended')
  assert.equal(events.some(event => event.kind === 'hunter_shot'), false)
  assert.equal(events.some(event => event.kind === 'last_words' && event.actor === hunter.seat), false)
  assert.match(state.winReason, /神职/)
})

test('hunter shots resolve standard 屠边: shot on last wolf is good win, shot on last villager is wolf win', () => {
  for (const targetRole of ['wolf', 'villager']) {
    const created = createArena({ seed: `hunter-shot-${targetRole}`, seats: seats() })
    let state = clone(created.state)
    const events = created.events.slice()
    const hunter = state.players.find(player => player.role === 'hunter')
    for (const player of state.players) if (player.role === 'wolf') player.alive = false
    const remainingWolf = created.state.players.find(player => player.role === 'wolf')
    remainingWolf.alive = true
    // Make the other gods (except hunter) dead so hunter is a god but already dead below; keep a villager alive for the wolf-shot case.
    for (const player of state.players) {
      if (player.role === 'seer' || player.role === 'witch') player.alive = false
      if (targetRole === 'wolf' && player.seat === remainingWolf.seat) player.alive = true
      if (player.role === 'wolf') player.alive = player.seat === remainingWolf.seat
    }
    // We want after the shot: wolves all dead for 'wolf'; villagers all dead for 'villager'.
    const villagers = state.players.filter(player => player.role === 'villager')
    if (targetRole === 'villager') {
      for (const villager of villagers) villager.alive = villager.seat === villagers[0].seat
      // keep another god alive so the state before the shot has not already ended by gods
      state.players.find(player => player.role === 'seer').alive = true
      remainingWolf.alive = true
      // no other wolf alive
    } else {
      // all villagers alive; after killing the last wolf wolves become zero -> good
      for (const villager of villagers) villager.alive = true
      // no other wolf alive
    }
    hunter.alive = false
    state.phase = 'hunter'
    state.hunterShooter = hunter.seat
    state.hunterDone = true
    state.hunterResume = 'next_night'
    state.lastWords = []
    state.lastWordsIndex = 0
    state.lastWordsResume = null
    const target = targetRole === 'wolf' ? remainingWolf.seat : villagers[0].seat
    const call = { kind: 'hunter', seat: hunter.seat, day: 2, targets: state.players.filter(player => player.alive && player.seat !== hunter.seat).map(player => player.seat) }
    assert.ok(call.targets.includes(target))
    const result = applyArenaReply(state, events, call, { target })
    let next = result.state
    events.push(...result.events)
    next = drainLastWords(next, events)
    assert.equal(next.winner, targetRole === 'wolf' ? 'good' : 'wolves', `target ${targetRole}`)
  }
})

test('witch observation is written while the antidote is available (even without using a potion) for that witch seat only', () => {
  const { state, events, witch } = preparedWitchNight('witch-observe')
  const villager = state.players.find(player => player.role === 'villager')
  state.wolfTarget = villager.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: null })
  const observe = result.events.find(event => event.kind === 'witch_observe')
  assert.ok(observe, 'expected witch_observe event')
  assert.equal(observe.visibility, `seat:${witch.seat}`)
  assert.equal(observe.data.victim, villager.seat)
  assert.match(describeArenaEvent(observe), new RegExp(`看到狼队今晚袭击了 ${villager.seat} 号`))
  const allEvents = [...events, ...result.events]
  const laterEvents = allEvents
  const nonWitch = state.players.find(player => player.role === 'seer')
  assert.equal(eventsForSeat(laterEvents, result.state, witch.seat).some(event => event.kind === 'witch_observe'), true)
  assert.equal(eventsForSeat(laterEvents, result.state, nonWitch.seat).some(event => event.kind === 'witch_observe'), false)
  const prompt = buildArenaPrompt(result.state, laterEvents, { kind: 'speech', seat: witch.seat, day: 1, targets: [] })
  assert.match(prompt.user, new RegExp(`你看到狼队今晚袭击了 ${villager.seat} 号`))
  const otherPrompt = buildArenaPrompt(result.state, laterEvents, { kind: 'speech', seat: nonWitch.seat, day: 1, targets: [] })
  assert.doesNotMatch(otherPrompt.user, new RegExp(`看到狼队今晚袭击了 ${villager.seat} 号`))
})

test('a seat prompt never contains another seat private information and never contains personas or honesty limits', () => {
  const { state } = createArena({ seed: 'prompt-flow', seats: seats() })
  const wolf = state.players.find(player => player.role === 'wolf')
  const seer = state.players.find(player => player.role === 'seer')
  const villager = state.players.find(player => player.role === 'villager')
  const events = [
    { day: 1, kind: 'speech', visibility: 'public', text: 'PUBLIC_SPEECH' },
    { day: 1, kind: 'wolf_chat', visibility: 'wolves', text: 'WOLF_SECRET' },
    { day: 1, kind: 'seer_result', visibility: `seat:${seer.seat}`, data: { target: wolf.seat, isWolf: true } },
    { day: 1, kind: 'thought', visibility: 'god', actor: wolf.seat, text: 'INNER_SECRET' },
  ]
  const villagerPrompt = buildArenaPrompt(state, events, { kind: 'speech', seat: villager.seat, day: 1, targets: [] })
  assert.match(villagerPrompt.user, /PUBLIC_SPEECH/)
  assert.doesNotMatch(villagerPrompt.user, /WOLF_SECRET/)
  assert.doesNotMatch(villagerPrompt.user, /你查验了/)
  assert.doesNotMatch(villagerPrompt.user, /INNER_SECRET/)
  assert.doesNotMatch(villagerPrompt.user, /你的人设|不要假装知道任何没有给你的信息/)
  assert.match(villagerPrompt.user, /可以自由撒谎/)
  assert.match(villagerPrompt.user, /钻规则漏洞/)
  assert.match(villagerPrompt.system, /撒谎/)
  assert.match(villagerPrompt.system, /简体中文/)

  const wolfPrompt = buildArenaPrompt(state, events, { kind: 'wolf_chat', seat: wolf.seat, day: 1, targets: [] })
  assert.match(wolfPrompt.user, /WOLF_SECRET/)
  assert.match(wolfPrompt.user, /你的狼队友/)
  assert.doesNotMatch(wolfPrompt.user, /你查验了/)
  assert.doesNotMatch(wolfPrompt.user, /INNER_SECRET/)

  const seerPrompt = buildArenaPrompt(state, events, { kind: 'seer', seat: seer.seat, day: 1, targets: [1, 2] })
  assert.match(seerPrompt.user, /你查验了/)
  assert.doesNotMatch(seerPrompt.user, /WOLF_SECRET/)
})

test('parseArenaReply accepts fenced JSON and rejects illegal targets or double potions', () => {
  const call = { kind: 'vote', seat: 1, day: 2, targets: [2, 3] }
  assert.deepEqual(parseArenaReply(call, '```json\n{"target": 2}\n```'), { ok: true, value: { target: 2 } })
  assert.deepEqual(parseArenaReply(call, '{"target": null}'), { ok: true, value: { target: null } })
  assert.equal(parseArenaReply(call, '{"target": 9}').ok, false)
  assert.equal(parseArenaReply(call, '不是 JSON').ok, false)
  const witchCall = { kind: 'witch', seat: 4, day: 1, targets: [2, 3], victim: 2, canSave: true, canPoison: true }
  assert.equal(parseArenaReply(witchCall, '{"save": true, "poison": 3}').ok, false)
  assert.equal(parseArenaReply(witchCall, '{"save": false, "poison": 2}').ok, true)
  assert.equal(parseArenaReply({ kind: 'speech', seat: 1, day: 1, targets: [] }, '   ').ok, false)
})

test('review-post prompt/parser: later speakers see earlier posts and candidates; plain prose still works', () => {
  const created = createArena({ seed: 'review-prompt', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  events.push({ seq: 1, day: 1, kind: 'speech', visibility: 'public', actor: 1, text: '我在游戏里说的话' })
  events.push({ seq: 2, day: 1, kind: 'thought', visibility: 'god', actor: 2, text: '内心 OS 不该给玩家看' })
  events.push({ seq: 3, day: 1, kind: 'review_post', visibility: 'public', actor: 2, text: '我第一轮复盘发言', data: { round: 1, memories: ['经验候选A'] } })
  const prompt = buildArenaReviewPostPrompt(state, events, 3, 2, 2)
  assert.match(prompt.user, /复盘会已发表内容/)
  assert.match(prompt.user, /我第一轮复盘发言/)
  assert.match(prompt.user, /经验候选A/)
  assert.match(prompt.user, /第 2 \/ 2 轮/)
  assert.doesNotMatch(prompt.user, /内心 OS 不该给玩家看/)
  assert.match(prompt.user, /真实身份表/)
  const parsed = parseArenaReviewPost('```json\n{"text":"我的复盘","memories":["记一条","记两条","第三条会丢"]}\n```')
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.text, '我的复盘')
  assert.deepEqual(parsed.value.memories, ['记一条', '记两条'])
  assert.deepEqual(parseArenaReviewPost('就是一段没有 JSON 的纯文本复盘'), { ok: true, value: { text: '就是一段没有 JSON 的纯文本复盘', memories: [] } })
  assert.equal(parseArenaReviewPost('   ').ok, false)
})

test('God prompt includes thoughts, review posts, memories, library and the scoring rubric', () => {
  const created = createArena({ seed: 'god-prompt', seats: seats() })
  const state = clone(created.state)
  state.winner = 'wolves'
  state.winReason = '所有平民已出局（屠边）'
  const events = [
    { seq: 1, day: 1, kind: 'thought', visibility: 'god', actor: 2, text: 'ONLY_GOD_SEES_THIS_THOUGHT' },
    { seq: 2, day: 1, kind: 'review_post', visibility: 'public', actor: 2, text: '复盘发言BODY', data: { round: 1, memories: ['候选经验BODY'] } },
  ]
  const prompt = buildArenaGodPrompt(state, events, {
    memories: [{ seat: 2, text: '私有记忆BODY' }],
    lessons: [{ id: 'l1', text: '已有公共经验BODY' }],
  })
  assert.match(prompt.user, /ONLY_GOD_SEES_THIS_THOUGHT/)
  assert.match(prompt.user, /复盘发言BODY/)
  assert.match(prompt.user, /候选经验BODY/)
  assert.match(prompt.user, /私有记忆BODY/)
  assert.match(prompt.user, /已有公共经验BODY/)
  assert.match(prompt.user, /6\.0 分/)
  assert.match(prompt.user, /2\.0 分/)
  assert.match(prompt.user, new RegExp(ARENA_RUBRIC_VERSION))
  assert.match(prompt.user, /MVP/)
  assert.match(prompt.user, /SVP/)
  for (const item of ARENA_OPTIONAL_TITLES) assert.match(prompt.user, new RegExp(item.title))
  assert.match(prompt.user, /必须好人阵营，第一轮就在推理中精准找到三狼/)
  assert.match(prompt.user, /狼王：必须狼人阵营/)
  assert.match(prompt.user, /带领狼人阵营取得胜利/)
  assert.match(prompt.system, /简体中文/)
})

test('parseArenaGodReply validates scores, MVP/SVP sides, optional titles and caps lists', () => {
  const baseScores = Array.from({ length: 9 }, (_, index) => ({ seat: index + 1, score: index === 2 ? 10 : 7.5, comment: '表现不错' }))
  const good = {
    summary: '好人输了，狼人藏得好。',
    scores: baseScores,
    mvp: 3,
    svp: 2,
    titles: [
      { title: '破局者', seat: 3, reason: '关键时刻指出正确方向' },
      { title: '小丑', seat: 7, reason: '骚操作带来负面作用' },
    ],
    loopholes: [{ summary: '空刀漏洞', evidenceSeqs: [4, 8], proposedRule: '增加空刀规则。' }],
    lessons: [{ text: '悍跳要找逻辑支点。', rationale: '可复用', sourceSeats: [3] }],
  }
  const parsed = parseArenaGodReply('```json\n' + JSON.stringify(good) + '\n```')
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.mvp, 3)
  assert.equal(parsed.value.svp, 2)
  assert.deepEqual(parsed.value.titles, good.titles)
  assert.equal(parsed.value.scores.length, 9)
  assert.equal(parsed.value.scores[2].score, 10)

  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, scores: good.scores.slice(0, 8) })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, scores: good.scores.map((item, index) => index === 8 ? { ...item, seat: 1 } : item) })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, scores: baseScores.map(item => item.seat === 1 ? { ...item, score: 7.3 } : item) })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, scores: baseScores.map(item => item.seat === 1 ? { ...item, score: 11 } : item) })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, mvp: 10 })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, svp: 0 })).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, svp: 3 })).ok, false, 'MVP and SVP can never be the same seat')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, summary: '' })).ok, false)
  assert.equal(parseArenaGodReply('not json').ok, false)

  const minimal = parseArenaGodReply(JSON.stringify({ summary: '总结', scores: good.scores, mvp: 3, svp: 2 }))
  assert.equal(minimal.ok, true)
  assert.deepEqual(minimal.value.titles, [])
  assert.deepEqual(minimal.value.loopholes, [])
  assert.deepEqual(minimal.value.lessons, [])

  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, titles: [{ title: '天选打工人', seat: 1, reason: '' }] })).ok, false, 'unknown title rejected')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, titles: [{ title: '混子', seat: 1, reason: '' }, { title: '混子', seat: 2, reason: '' }] })).ok, false, 'each optional title is unique per game')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...good, titles: [{ title: '混子', seat: 10, reason: '' }] })).ok, false)

  // When the full state is supplied, the win/loss base and camp constraints are enforced.
  const state = createArena({ seed: 'god-score-side', seats: seats() }).state
  state.winner = 'good'
  const wolfSeats = state.players.filter(player => player.role === 'wolf').map(player => player.seat)
  const goodSeats = state.players.filter(player => player.role !== 'wolf').map(player => player.seat)
  const mvpGood = goodSeats[0]
  const svpWolf = wolfSeats[0]
  const alignedScores = baseScores.map(item => ({
    ...item,
    score: wolfSeats.includes(item.seat) ? (item.seat === svpWolf ? 6 : 4) : (item.seat === mvpGood ? 10 : 7.5),
  }))
  const aligned = { ...good, scores: alignedScores, mvp: mvpGood, svp: svpWolf, titles: [] }
  assert.equal(parseArenaGodReply(JSON.stringify(aligned), state).ok, true)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, mvp: svpWolf }), state).ok, false, 'MVP must come from the winning side')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, svp: mvpGood }), state).ok, false, 'SVP must come from the losing side')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, scores: alignedScores.map(item => item.seat === svpWolf ? { ...item, score: 7.5 } : item) }), state).ok, false, 'a losing player above 6 is rejected')
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, scores: alignedScores.map(item => item.seat === mvpGood ? { ...item, score: 5.5 } : item) }), state).ok, false, 'a winning player below 6 is rejected')

  // 天命之子 is good-camp-only; 狼王 is wolf-camp-only.
  const chosen = { ...aligned, titles: [{ title: '天命之子', seat: mvpGood, reason: '首轮精准找到三狼' }] }
  assert.equal(parseArenaGodReply(JSON.stringify(chosen), state).ok, true)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, titles: [{ title: '天命之子', seat: svpWolf, reason: 'x' }] }), state).ok, false)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, titles: [{ title: '狼王', seat: svpWolf, reason: '神之一手' }] }), state).ok, true)
  assert.equal(parseArenaGodReply(JSON.stringify({ ...aligned, titles: [{ title: '狼王', seat: mvpGood, reason: 'x' }] }), state).ok, false)

  // One seat may stack several optional titles and may also be MVP or SVP.
  const stacked = {
    ...aligned,
    titles: [
      { title: '破局者', seat: mvpGood, reason: '给阵营正确方向' },
      { title: '小丑', seat: mvpGood, reason: '同时也有骚操作' },
      { title: '混子', seat: svpWolf, reason: '对阵营无帮助' },
      { title: '骑墙派', seat: svpWolf, reason: '没有自己的判断' },
    ],
  }
  assert.equal(parseArenaGodReply(JSON.stringify(stacked), state).ok, true)
})

test('rule seeds v1/v2/v6: self-knife and no-kill stay legal and v6 pins the standard-flow rulebook', () => {
  assert.equal(ARENA_CURRENT_RULE_VERSION, 6)
  assert.deepEqual(ARENA_RULE_SEEDS.map(item => item.version), [1, 2, 6])
  assert.doesNotMatch(ARENA_RULE_MANUAL_V1, /空刀/)
  assert.match(ARENA_RULE_MANUAL_V1, /自刀/)
  assert.match(ARENA_RULE_MANUAL_V2, /空刀/)
  assert.match(ARENA_RULE_MANUAL_V2, /自刀/)
  assert.match(ARENA_RULE_MANUAL_V2, /最后一个神职.*不能再开枪/)
  assert.match(ARENA_RULE_MANUAL_V6, /自爆/)
  assert.match(ARENA_RULE_MANUAL_V6, /PK/)
  assert.match(ARENA_RULE_MANUAL_V6, /立即结束对局/)
  assert.match(ARENA_RULE_MANUAL_V6, /不再获知当夜的狼刀目标/)
  assert.doesNotMatch(ARENA_RULE_MANUAL_V6, /所有出局玩家.*都会.*遗言/)

  const created = createArena({ seed: 'no-kill-game', seats: seats() })
  let state = created.state
  const events = created.events.slice()
  assert.equal(arenaRulesVersionOf(state), 6)
  assert.equal(state.rulesText, ARENA_RULE_MANUAL_V6)
  const chat = nextArenaCall(state)
  assert.equal(chat.kind, 'wolf_chat')
  assert.match(buildArenaPrompt(state, events, chat).user, /空刀/)
  while (nextArenaCall(state)?.kind === 'wolf_chat') state = step(state, events, '今晚空刀，谁也不刀。')
  let nullVotes = 0
  for (;;) {
    const call = nextArenaCall(state)
    if (call?.kind !== 'wolf_vote') break
    assert.equal(call.canNoKill, true)
    const prompt = buildArenaPrompt(state, events, call).user
    assert.match(prompt, /可选目标：\d+(?:、\d+)*/)
    assert.match(prompt, /\{"target": null\}/)
    state = step(state, events, '{"target":null}')
    nullVotes += 1
  }
  assert.equal(nullVotes, 3)
  assert.equal(state.wolfTarget, null)
  const wolfTargetEvent = events.findLast(event => event.kind === 'wolf_target')
  assert.deepEqual(wolfTargetEvent.data.votes, Object.fromEntries(
    state.players.filter(player => player.role === 'wolf').map(player => [String(player.seat), null]),
  ))
  assert.match(describeArenaEvent(wolfTargetEvent), /空刀/)

  const seerCall = nextArenaCall(state)
  assert.equal(seerCall.kind, 'seer')
  state = step(state, events, JSON.stringify({ target: seerCall.targets[0] }))
  const witchCall = nextArenaCall(state)
  assert.equal(witchCall.kind, 'witch')
  assert.equal(witchCall.victim, null)
  assert.equal(witchCall.canSave, false)
  assert.match(buildArenaPrompt(state, events, witchCall).user, /今晚狼队没有袭击目标/)
  state = step(state, events, '{"save":false,"poison":null}')
  assert.equal(state.phase, 'day_speech')
  const dawn = events.findLast(event => event.kind === 'dawn')
  assert.deepEqual(dawn.data.deaths, [])
  assert.match(describeArenaEvent(dawn), /平安夜/)

  // A tie between "空刀" and a seat is a no-kill; self-knife targets remain available.
  const tie = createArena({ seed: 'no-kill-tie', seats: seats() }).state
  const alive = tie.players.filter(player => player.role === 'wolf')
  tie.players.find(player => player.seat === alive[2].seat).alive = false
  tie.phase = 'night_wolves_vote'
  tie.wolfVoteIndex = 1
  tie.wolfVotes = { [String(alive[0].seat)]: null }
  const tieEvents = [{ day: 1, kind: 'night_start', visibility: 'public' }]
  const lastWolfVote = nextArenaCall(tie)
  assert.equal(lastWolfVote.kind, 'wolf_vote')
  assert.ok(lastWolfVote.targets.includes(lastWolfVote.seat), 'a living wolf may target itself')
  const tieResult = applyArenaReply(tie, tieEvents, lastWolfVote, parseArenaReply(lastWolfVote, JSON.stringify({ target: lastWolfVote.seat })).value)
  assert.equal(tieResult.state.wolfTarget, null)
  assert.deepEqual(tieResult.events.at(-1).data.votes, { [String(alive[0].seat)]: null, [String(lastWolfVote.seat)]: lastWolfVote.seat })
})

test('legacy v1 games keep numeric-only wolf votes; newer rules text is pinned per game', () => {
  const legacy = createArena({
    seed: 'legacy-v1', seats: seats(),
    rule: { version: 1, text: ARENA_RULE_MANUAL_V1 },
  }).state
  legacy.phase = 'night_wolves_vote'
  legacy.wolfVoteIndex = 0
  legacy.wolfVotes = {}
  const call = nextArenaCall(legacy)
  assert.equal(call.kind, 'wolf_vote')
  assert.equal(call.canNoKill, false)
  assert.equal(parseArenaReply(call, '{"target":null}').ok, false)
  const prompt = buildArenaPrompt(legacy, [], call).user
  assert.doesNotMatch(prompt, /空刀/)
  assert.match(prompt, /当前规则版本：v1/)
  assert.throws(() => applyArenaReply(legacy, [], call, { target: null }), /no-kill is not allowed/)

  const customText = `${ARENA_RULE_MANUAL_V2}\n\n【v9 补充规则】\n这是测试用的附加裁定。`
  const pinned = createArena({ seed: 'pinned-v9', seats: seats(), rule: { version: 9, text: customText } }).state
  assert.equal(arenaRulesVersionOf(pinned), 9)
  const pinnedCall = nextArenaCall(pinned)
  const pinnedPrompt = buildArenaPrompt(pinned, [], pinnedCall)
  assert.match(pinnedPrompt.user, /当前规则版本：v9/)
  assert.match(pinnedPrompt.user, /这是测试用的附加裁定/)
})

test('God prompt receives the pinned rule version and separates review, loopholes and lessons', () => {
  const created = createArena({ seed: 'god-separation', seats: seats() })
  created.state.winner = 'wolves'
  created.state.winReason = '所有平民已出局（屠边）'
  const prompt = buildArenaGodPrompt(created.state, [], { memories: [], lessons: [] })
  assert.match(prompt.user, /本局采用的规则（v6/)
  assert.match(prompt.user, /空刀/)
  assert.match(prompt.user, /自爆/)
  assert.match(prompt.user, /PK/)
  assert.match(prompt.user, /最后一个神职.*不能再开枪/)
  assert.match(prompt.user, /summary 只写对局复盘与评判，不要在里面复述、夹带规则漏洞提案或待确认经验/)
  assert.match(prompt.user, /规则漏洞只写进 loopholes；公共经验只写进 lessons/)
  assert.match(prompt.system, /你的职责分三块，彼此独立/)
})

test('v6 immediate victory: poisoning the last wolf ends at dawn with no last words, no extra call and no night', () => {
  const { state: base, events: baseEvents, witch } = preparedWitchNight('v6-immediate-poison')
  const state = clone(base)
  const events = baseEvents.slice()
  const wolves = state.players.filter(player => player.role === 'wolf')
  const lastWolf = wolves[0]
  for (const wolf of wolves.slice(1)) wolf.alive = false
  const villager = state.players.find(player => player.role === 'villager')
  state.wolfTarget = villager.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: lastWolf.seat })
  const next = result.state
  const allEvents = [...events, ...result.events]
  assert.equal(next.players.find(player => player.seat === lastWolf.seat).alive, false)
  assert.equal(next.phase, 'ended')
  assert.equal(next.winner, 'good')
  assert.equal(nextArenaCall(next), null)
  assert.equal(allEvents.some(event => event.kind === 'last_words'), false)
  assert.equal(result.events.at(-1).kind, 'winner', 'the winner event follows the dawn with no intervening call')
  assert.equal(result.events.filter(event => event.kind === 'winner').length, 1)
  assert.equal(result.events.some(event => event.kind === 'night_start'), false, 'no next night is started')
})

test('v5 persisted immediate-victory rule also stops before words for an already running old game', () => {
  const { state, events, witch } = preparedWitchNight('v5-immediate-poison')
  state.rulesVersion = 5
  state.rulesText = `${ARENA_RULE_MANUAL_V2}\n\n【v5 补充规则】\n先判胜负。`
  const wolves = state.players.filter(player => player.role === 'wolf')
  for (const wolf of wolves.slice(1)) wolf.alive = false
  state.wolfTarget = state.players.find(player => player.role === 'villager').seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: wolves[0].seat })
  assert.equal(result.state.phase, 'ended')
  assert.equal(result.state.winner, 'good')
  assert.equal(result.events.some(event => event.kind === 'last_words'), false)
})

test('v6 immediate victory: exiling the last wolf announces the result before any last words', () => {
  const created = createArena({ seed: 'v6-immediate-exile', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  const wolves = state.players.filter(player => player.role === 'wolf')
  const lastWolf = wolves[0]
  for (const wolf of wolves.slice(1)) wolf.alive = false
  state.day = 2
  state.phase = 'day_vote'
  state.voteOrder = state.players.filter(player => player.alive).map(player => player.seat)
  state.voteIndex = 0
  state.votes = {}
  state.lastWords = []
  state.lastWordsIndex = 0
  state.lastWordsResume = null
  for (;;) {
    const call = nextArenaCall(state)
    if (call?.kind !== 'vote') break
    const result = applyArenaReply(state, events, call, { target: lastWolf.seat })
    events.push(...result.events)
    state.phase = result.state.phase
    Object.assign(state, result.state)
  }
  assert.equal(state.phase, 'ended')
  assert.equal(state.winner, 'good')
  assert.equal(nextArenaCall(state), null)
  assert.equal(events.some(event => event.kind === 'last_words'), false)
  assert.equal(events.at(-1).kind, 'winner')
})

test('v6 last-word window: first-night deaths speak, later-night deaths do not, and the next speaker follows the dead', () => {
  const { state: base, events: baseEvents, witch } = preparedWitchNight('v6-later-night')
  const state = clone(base)
  const events = baseEvents.slice()
  state.day = 2
  state.antidoteLeft = false
  state.poisonLeft = true
  const villager = state.players.find(player => player.role === 'villager' && player.alive)
  state.wolfTarget = villager.seat
  state.savedByWitch = false
  const result = applyArenaReply(state, events, witchCall(state, witch), { save: false, poison: null })
  const next = result.state
  assert.equal(next.phase, 'day_speech')
  assert.equal(next.winner, null)
  assert.equal(result.events.some(event => event.kind === 'last_words'), false)
  assert.equal(next.players.find(player => player.seat === villager.seat).alive, false)
  const expectedStart = nextAliveSeatForTest(next, villager.seat)
  assert.equal(next.speechOrder[0], expectedStart)
  assert.deepEqual(next.speechOrder.slice().sort((a, b) => a - b), next.players.filter(player => player.alive).map(player => player.seat))
})

test('v6 speech rotation: a peaceful night starts after the previous last speaker; the first peaceful day starts at seat 1', () => {
  const first = preparedWitchNight('v6-rotation-first-day')
  first.state.wolfTarget = null
  first.state.savedByWitch = false
  const firstResult = applyArenaReply(first.state, first.events, witchCall(first.state, first.witch), { save: false, poison: null })
  assert.equal(firstResult.state.phase, 'day_speech')
  assert.deepEqual(firstResult.state.speechOrder, [1, 2, 3, 4, 5, 6, 7, 8, 9])

  const later = preparedWitchNight('v6-rotation-peace')
  later.state.day = 2
  later.state.antidoteLeft = false
  later.state.poisonLeft = true
  later.state.wolfTarget = null
  later.state.lastSpeaker = 5
  const result = applyArenaReply(later.state, later.events, witchCall(later.state, later.witch), { save: false, poison: null })
  assert.equal(result.state.phase, 'day_speech')
  assert.deepEqual(result.state.speechOrder, [6, 7, 8, 9, 1, 2, 3, 4, 5])
})

test('v6 witch info: antidote available sees the knife; once spent calls, prompts and observations stop disclosing it', () => {
  const { state: base, events: baseEvents, witch } = preparedWitchNight('v6-witch-forgets')
  const state = clone(base)
  const events = baseEvents.slice()
  const villager = state.players.find(player => player.role === 'villager')
  state.day = 2
  state.antidoteLeft = false
  state.poisonLeft = true
  state.wolfTarget = villager.seat
  state.savedByWitch = false
  const call = nextArenaCall(state)
  assert.equal(call.kind, 'witch')
  assert.equal(call.victimKnown, false)
  assert.equal(call.victim, null)
  const prompt = buildArenaPrompt(state, events, call)
  assert.match(prompt.user, /没有获知狼队袭击了谁/)
  assert.doesNotMatch(prompt.user, new RegExp(`今晚狼队袭击的是 ${villager.seat} 号`))
  assert.match(prompt.user, /解药耗尽后不再获知刀口/)
  const result = applyArenaReply(state, events, call, { save: false, poison: null })
  const observe = result.events.find(event => event.kind === 'witch_observe')
  assert.ok(observe)
  assert.equal(observe.data.victimKnown, false)
  assert.equal(observe.data.victim, null)
  assert.match(describeArenaEvent(observe), /没有获知狼队袭击了谁/)
  assert.doesNotMatch(describeArenaEvent(observe), new RegExp(`袭击了 ${villager.seat} 号`))
  // The following day's witch-visible history still must not contain the hidden knife.
  const resultEvents = [...events, ...result.events]
  const laterPrompt = buildArenaPrompt(result.state, resultEvents, { kind: 'speech', seat: witch.seat, day: result.state.day, targets: [] })
  assert.doesNotMatch(laterPrompt.user, new RegExp(`狼队今晚袭击了 ${villager.seat} 号`))
})

test('v6 self-explosion: an alive wolf may explode on its speech turn, skips the rest of day and vote, and enters night', () => {
  const created = createArena({ seed: 'v6-self-explode', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  const wolf = state.players.find(player => player.role === 'wolf')
  state.phase = 'day_speech'
  state.speechOrder = [wolf.seat, ...state.players.filter(player => player.alive && player.seat !== wolf.seat).map(player => player.seat)]
  state.speechIndex = 0
  state.day = 2
  const call = nextArenaCall(state)
  assert.equal(call.kind, 'speech')
  assert.equal(call.canSelfExplode, true)
  assert.equal(call.pk, false)
  const prompt = buildArenaPrompt(state, events, call)
  assert.match(prompt.user, /可以选择正式自爆/)
  assert.match(prompt.user, /\{"selfExplode": true\}/)
  const parsed = parseArenaReply(call, '```json\n{"selfExplode": true}\n```')
  assert.deepEqual(parsed, { ok: true, value: { selfExplode: true } })
  assert.equal(parseArenaReply(call, '{"selfExplode": false}').ok, false)
  const result = applyArenaReply(state, events, call, parsed.value)
  const next = result.state
  assert.equal(next.players.find(player => player.seat === wolf.seat).alive, false)
  assert.equal(next.phase, 'night_wolves_chat')
  assert.equal(next.day, state.day + 1)
  assert.deepEqual(next.lastWords, [])
  assert.equal(next.lastWordsResume, null)
  assert.equal(result.events.some(event => event.kind === 'speech'), false)
  assert.equal(result.events.some(event => event.kind === 'vote_result'), false)
  assert.equal(result.events.some(event => event.kind === 'last_words'), false)
  assert.equal(result.events[0].kind, 'self_explode')
  assert.equal(result.events[0].actor, wolf.seat)
  assert.equal(result.events[0].visibility, 'public')
  assert.equal(result.events.at(-1).kind, 'night_start')
  assert.equal(result.events.at(-1).day, state.day + 1)
  assert.match(describeArenaEvent(result.events[0]), new RegExp(`${wolf.seat} 号狼人自爆`))
  // A non-wolf gets no self-explosion offer and cannot submit the marker.
  const villager = next.players.find(player => player.alive && player.role !== 'wolf')
  const nonWolf = { kind: 'speech', seat: villager.seat, day: next.day, targets: [], canSelfExplode: false, pk: false }
  assert.equal(parseArenaReply(nonWolf, '{"selfExplode": true}').ok, false)
  const illegal = clone(next)
  illegal.phase = 'day_speech'
  illegal.speechOrder = [villager.seat]
  illegal.speechIndex = 0
  assert.throws(() => applyArenaReply(illegal, events, nonWolf, { selfExplode: true }), /self-explosion is not allowed/)
})

test('v6 self-explode: the last wolf exploding immediately gives good the win with no night and no last words', () => {
  const created = createArena({ seed: 'v6-self-explode-last', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  const wolves = state.players.filter(player => player.role === 'wolf')
  for (const wolf of wolves.slice(1)) wolf.alive = false
  const lastWolf = wolves[0]
  state.phase = 'day_speech'
  state.speechOrder = [lastWolf.seat]
  state.speechIndex = 0
  const call = nextArenaCall(state)
  const result = applyArenaReply(state, events, call, { selfExplode: true })
  assert.equal(result.state.phase, 'ended')
  assert.equal(result.state.winner, 'good')
  assert.equal(nextArenaCall(result.state), null)
  assert.equal(result.events.some(event => event.kind === 'last_words'), false)
  assert.equal(result.events.some(event => event.kind === 'night_start'), false)
  assert.equal(result.events.at(-1).kind, 'winner')
})

test('v6 tie PK: tied top seats speak, only non-PK survivors revote among them, and a unique revote winner is exiled', () => {
  const created = createArena({ seed: 'v6-pk-runoff', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  state.day = 2
  state.phase = 'day_vote'
  state.speechOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  state.voteOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  state.voteIndex = 0
  state.votes = {}
  for (const call of (() => {
    const calls = []
    const targetFor = seat => seat <= 4 ? 1 : seat <= 8 ? 2 : null
    let nextCall = nextArenaCall(state)
    while (nextCall?.kind === 'vote') {
      calls.push(nextCall)
      const result = applyArenaReply(state, events, nextCall, { target: targetFor(nextCall.seat) })
      events.push(...result.events)
      Object.assign(state, result.state)
      nextCall = nextArenaCall(state)
    }
    return calls
  })()) assert.equal(call.kind, 'vote')
  assert.equal(state.phase, 'day_pk_speech')
  assert.deepEqual(state.pkCandidates, [1, 2])
  assert.deepEqual(state.speechOrder, [1, 2])
  const firstRound = events.findLast(event => event.kind === 'vote_result')
  assert.equal(firstRound.data.round, 'initial')
  assert.equal(firstRound.data.pk, true)
  assert.deepEqual(firstRound.data.tied, [1, 2])
  assert.equal(firstRound.data.exiled, null)

  for (;;) {
    const call = nextArenaCall(state)
    if (call?.kind !== 'speech') break
    assert.equal(call.pk, true)
    assert.deepEqual([1, 2].includes(call.seat), true)
    const result = applyArenaReply(state, events, call, { text: 'PK 发言。' })
    events.push(...result.events)
    Object.assign(state, result.state)
  }
  assert.equal(state.phase, 'day_pk_vote')
  assert.deepEqual(state.voteOrder, [3, 4, 5, 6, 7, 8, 9])
  const pkVoters = []
  for (;;) {
    const call = nextArenaCall(state)
    if (call?.kind !== 'vote') break
    assert.deepEqual(call.targets, [1, 2])
    pkVoters.push(call.seat)
    const target = call.seat === 3 || call.seat === 4 || call.seat === 5 || call.seat === 6 ? 2 : call.seat === 7 || call.seat === 8 ? 1 : null
    const result = applyArenaReply(state, events, call, { target })
    events.push(...result.events)
    Object.assign(state, result.state)
  }
  assert.deepEqual(pkVoters, [3, 4, 5, 6, 7, 8, 9])
  assert.equal(state.exiled, 2)
  const lastVote = events.findLast(event => event.kind === 'vote_result')
  assert.equal(lastVote.data.round, 'pk')
  assert.equal(lastVote.data.exiled, 2)
  assert.equal(state.phase, 'last_words')
  assert.equal(nextArenaCall(state).seat, 2)
})

test('v6 tie PK: a second tie or an all-abstain revote exiles nobody and goes to the next night', () => {
  for (const mode of ['tie', 'abstain']) {
    const created = createArena({ seed: `v6-pk-${mode}`, seats: seats() })
    const state = clone(created.state)
    const events = created.events.slice()
    state.day = 2
    state.phase = 'day_vote'
    state.speechOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    state.voteOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    state.voteIndex = 0
    state.votes = {}
    const initialTarget = seat => seat <= 4 ? 1 : seat <= 8 ? 2 : null
    for (;;) {
      const call = nextArenaCall(state)
      if (call?.kind !== 'vote') break
      const result = applyArenaReply(state, events, call, { target: initialTarget(call.seat) })
      events.push(...result.events)
      Object.assign(state, result.state)
    }
    assert.equal(state.phase, 'day_pk_speech')
    for (;;) {
      const call = nextArenaCall(state)
      if (call?.kind !== 'speech') break
      const result = applyArenaReply(state, events, call, { text: 'PK 再表水。' })
      events.push(...result.events)
      Object.assign(state, result.state)
    }
    assert.equal(state.phase, 'day_pk_vote')
    for (;;) {
      const call = nextArenaCall(state)
      if (call?.kind !== 'vote') break
      const target = mode === 'abstain' ? null : call.seat <= 5 ? 1 : call.seat <= 8 ? 2 : null
      const result = applyArenaReply(state, events, call, { target })
      events.push(...result.events)
      Object.assign(state, result.state)
    }
    assert.equal(state.exiled, null)
    assert.equal(state.phase, 'night_wolves_chat')
    assert.equal(state.day, 3)
    const lastVote = events.findLast(event => event.kind === 'vote_result')
    assert.equal(lastVote.data.round, 'pk')
    assert.equal(lastVote.data.exiled, null)
    assert.equal(events.some(event => event.kind === 'last_words'), false)
    if (mode === 'tie') assert.deepEqual(lastVote.data.tied, [1, 2])
    else assert.deepEqual(lastVote.data.tied, [])
  }
})

test('v6 hunter shot victim gets no last words; a nonterminal shot resumes the day', () => {
  const created = createArena({ seed: 'v6-hunter-shot-no-words', seats: seats() })
  const state = clone(created.state)
  const events = created.events.slice()
  const hunter = state.players.find(player => player.role === 'hunter')
  const villager = state.players.find(player => player.role === 'villager')
  // Keep all roles alive except the hunter is already dead and waiting to shoot.
  hunter.alive = false
  state.day = 2
  state.phase = 'hunter'
  state.hunterShooter = hunter.seat
  state.hunterDone = true
  state.hunterResume = 'next_night'
  state.lastWords = []
  state.lastWordsIndex = 0
  state.lastWordsResume = null
  state.nightDeaths = []
  const call = { kind: 'hunter', seat: hunter.seat, day: 2, targets: state.players.filter(player => player.alive && player.seat !== hunter.seat).map(player => player.seat) }
  const result = applyArenaReply(state, events, call, { target: villager.seat })
  assert.equal(result.state.players.find(player => player.seat === villager.seat).alive, false)
  assert.equal(result.events.some(event => event.kind === 'last_words'), false)
  assert.equal(result.state.phase, 'night_wolves_chat')
  assert.equal(result.state.day, 3)
  assert.equal(result.events.some(event => event.kind === 'hunter_shot' && event.data.target === villager.seat), true)
})

test('v6 prompt guidance rejects surrender and self-outing outside the formal explosion action', () => {
  const state = createArena({ seed: 'v6-no-surrender-prompt', seats: seats() }).state
  const wolf = state.players.find(player => player.role === 'wolf')
  const call = { kind: 'last_words', seat: wolf.seat, day: 2, targets: [] }
  const prompt = buildArenaPrompt(state, [], call)
  assert.match(prompt.user, /不要在发言或遗言中承认自己是狼/)
  assert.match(prompt.user, /身份一旦自认，你的话就失去可信度/)
  assert.match(prompt.user, /正式自爆动作/)
  assert.match(prompt.system, /不主动认输/)
})

test('v6 randomized legal trajectories always terminate cleanly with no actions or words after victory', () => {
  const stats = { good: 0, wolves: 0, explosions: 0, pk: 0 }
  for (let index = 0; index < 200; index += 1) {
    let state = 0x9e3779b9 ^ (index + 1)
    const random = () => {
      state = Math.imul(state, 1664525) + 1013904223 | 0
      return (state >>> 0) / 4294967296
    }
    const { state: initial, events: initialEvents } = createArena({ seed: `v6-fuzz-${index}`, seats: seats() })
    let current = initial
    const events = initialEvents.slice()
    for (let steps = 0; steps < 1000; steps += 1) {
      const call = nextArenaCall(current)
      if (call === null) break
      assert.ok(steps < 999, `seed ${index} did not terminate`)
      let raw
      if (call.kind === 'wolf_chat') raw = '今晚讨论一下。'
      else if (call.kind === 'last_words') raw = '遗言一句。'
      else if (call.kind === 'speech') {
        raw = call.canSelfExplode === true && random() < 0.12
          ? '{"selfExplode":true}'
          : call.pk === true ? 'PK 发言。' : '普通发言。'
      } else if (call.kind === 'witch') {
        const save = call.canSave === true && random() < 0.4
        const poison = save || call.canPoison !== true || call.targets.length === 0 || random() >= 0.35
          ? null : call.targets[Math.floor(random() * call.targets.length)]
        raw = JSON.stringify({ save, poison })
      } else if (call.kind === 'hunter') {
        const target = call.targets.length > 0 && random() < 0.75
          ? call.targets[Math.floor(random() * call.targets.length)] : null
        raw = JSON.stringify({ target })
      } else {
        let target = null
        if (call.kind === 'wolf_vote' && call.canNoKill === true && random() < 0.15) target = null
        else if (call.targets.length > 0 && (call.kind === 'seer' || random() < (call.kind === 'vote' ? 0.12 : 0.95))) {
          target = call.targets[Math.floor(random() * call.targets.length)]
        }
        raw = JSON.stringify({ target })
      }
      const parsed = parseArenaReply(call, raw)
      assert.equal(parsed.ok, true, parsed.ok ? '' : `${call.kind}: ${parsed.error}`)
      const result = applyArenaReply(current, events, call, parsed.value)
      for (const event of result.events) {
        if (event.kind === 'self_explode') stats.explosions += 1
        if (event.kind === 'vote_result' && event.data?.pk === true) stats.pk += 1
      }
      current = result.state
      events.push(...result.events)
      assert.equal(current.phase === 'ended', current.winner !== null, 'winner and ended phase must be atomic')
    }
    assert.equal(current.phase, 'ended')
    assert.ok(current.winner === 'good' || current.winner === 'wolves')
    assert.equal(nextArenaCall(current), null)
    assert.deepEqual(current.lastWords, [])
    const winnerIndex = events.findIndex(event => event.kind === 'winner')
    assert.ok(winnerIndex > 0 && winnerIndex === events.length - 1, 'the winner event is the final event of the game')
    stats[current.winner] += 1
  }
  assert.ok(stats.good > 0 && stats.wolves > 0, 'both sides should win some random legal games')
  assert.ok(stats.explosions > 0 && stats.pk > 0, 'the random trajectories should exercise self-explosion and tie PK')
})

test('model statistics: split by reasoning effort, seat-weighted average, titles counted, tier gated by distinct games', () => {
  const row = (gameId, score, extra = {}) => ({
    gameId, provider: 'prov-a', model: 'm1', reasoningEffort: 'high', score,
    isMvp: false, isSvp: false, titles: [], ...extra,
  })
  const rows = [
    row('g1', 9, { seat: 1, isMvp: true, titles: ['破局者'] }),
    row('g1', 7, { seat: 2, titles: ['小丑'] }),
    row('g2', 8.5, { seat: 1 }),
    row('g3', 9, { seat: 1 }),
    row('g1', 10, { seat: 3, reasoningEffort: 'low' }),
    row('g2', 10, { seat: 3, reasoningEffort: 'low' }),
    row('g1', 6, { seat: 4, model: 'm2', titles: ['混子'] }),
    row('g2', 6, { seat: 4, model: 'm2' }),
    row('g3', 6, { seat: 4, model: 'm2' }),
    row('g1', 10, { seat: 5, provider: 'prov-b' }),
    row('g2', 10, { seat: 5, provider: 'prov-b' }),
    row('g3', 10, { seat: 5, provider: 'prov-b' }),
  ]
  const stats = summarizeArenaRatings(rows)
  assert.equal(ARENA_TIER_MIN_GAMES, 3)
  assert.equal(stats.totalGames, 3)
  assert.equal(stats.totalRatings, rows.length)
  assert.equal(stats.totalModels, 4)
  assert.equal(stats.qualifiedModels, 3)
  const find = (provider, model, effort) => stats.models.find(item =>
    item.provider === provider && item.model === model && item.reasoningEffort === effort)
  const high = find('prov-a', 'm1', 'high')
  assert.equal(high.games, 3)
  assert.equal(high.appearances, 4)
  assert.equal(high.averageScore, 8.38)
  assert.equal(high.tier, 'A')
  assert.equal(high.mvp, 1)
  assert.equal(high.titleTotal, 2)
  assert.equal(high.titles.破局者, 1)
  assert.equal(high.titles.小丑, 1)
  assert.equal(high.titles.混子, 0)

  const low = find('prov-a', 'm1', 'low')
  assert.equal(low.games, 2)
  assert.equal(low.appearances, 2)
  assert.equal(low.averageScore, 10)
  assert.equal(low.tier, null, 'two games is not enough to enter a tier')
  assert.equal(find('prov-a', 'm2', 'high').tier, 'C')
  assert.equal(find('prov-a', 'm2', 'high').averageScore, 6)
  assert.equal(find('prov-b', 'm1', 'high').tier, 'S')
  assert.equal(find('prov-b', 'm1', 'high').averageScore, 10)
  assert.deepEqual(stats.models.map(item => item.averageScore), [10, 10, 8.38, 6])
  assert.equal(arenaTierForAverage(8.5), 'S')
  assert.equal(arenaTierForAverage(7.5), 'A')
  assert.equal(arenaTierForAverage(6.5), 'B')
  assert.equal(arenaTierForAverage(5.5), 'C')
  assert.equal(arenaTierForAverage(5.49), 'D')
  assert.deepEqual(summarizeArenaRatings([]), {
    totalGames: 0, totalRatings: 0, totalModels: 0, qualifiedModels: 0, tierMinGames: 3, models: [],
  })
})
