export const ARENA_RULESET = 'werewolf-9';
export const ARENA_SEAT_COUNT = 9;
export const ARENA_MAX_DAYS = 12;
export const ARENA_MAX_CALLS = 150;
export const ARENA_MAX_INPUT_TOKENS = 1_000_000;
export const ARENA_CALL_TIMEOUT_MS = 60_000;
export const ARENA_TIMEOUT_MIN_MS = 1_000;
export const ARENA_TIMEOUT_MAX_MS = 900_000;
export const ARENA_RETRY_LIMIT = 1;
export const ARENA_MAX_TOOL_ROUNDS = 2;
export const ARENA_MEMORY_MAX_CHARS = 4000;
export const ARENA_REVIEW_DEFAULT_QUOTA = 2;
export const ARENA_REVIEW_MIN_QUOTA = 0;
export const ARENA_REVIEW_MAX_QUOTA = 5;
export const ARENA_LESSON_MAX_CHARS = 180;
export const ARENA_LESSON_RATIONALE_MAX_CHARS = 100;
export const ARENA_LESSON_READ_MAX = 5;
export const ARENA_RUBRIC_VERSION = 'arena-rubric-v2';
const ARENA_RULE_V1_LINES = [
    '这是一局 9 人狼人杀：3 名狼人、预言家、女巫、猎人、3 名平民，共 9 人。',
    '狼人阵营获胜条件（屠边）：所有平民出局，或所有神职（预言家、女巫、猎人）出局。如果同夜狼刀已经达成屠边，即使女巫同夜毒死最后一狼，也按「狼刀在先」判狼人阵营获胜。',
    '好人阵营获胜条件：所有狼人都出局，且狼刀没有达成屠边。',
    '夜晚依次由狼队选刀、预言家查验、女巫用药；白天按席位顺序发言，然后所有存活玩家投票放逐，得票最多者出局。',
    '狼队选刀可以袭击任意存活玩家，包括狼人自己（自刀）。',
    '所有出局玩家（包括夜间死亡、被放逐、被猎人带走的玩家）都会按席位顺序留一句遗言；遗言之后不再发言、投票，也不能成为后续行动目标。',
    '平票则无人出局。女巫有一瓶解药和一瓶毒药，每夜至多使用一瓶；解药可以救人（首夜可以自救），毒药可以毒一名存活玩家。',
    '猎人被狼人袭击或被投票放逐时可以开枪带走一名存活玩家；被女巫毒杀则不能开枪。如果猎人自己是最后一个神职，他出局时狼人已达成屠边，不能再开枪。'
];
export const ARENA_RULE_MANUAL_V1 = ARENA_RULE_V1_LINES.join('\n');
const ARENA_RULE_V2_LINES = ARENA_RULE_V1_LINES.map((line)=>line === '狼队选刀可以袭击任意存活玩家，包括狼人自己（自刀）。' ? [
        '狼队选刀可以袭击任意存活玩家，包括狼人自己（自刀）；也可以选择不刀人（空刀）。空刀是合法选择，不会因此判负。',
        '狼队选刀按票数结算：若「空刀」得票最高（并列也视为最高）则空刀；否则得票最高的目标被袭击，平票取席位号最小者。'
    ].join('\n') : line);
export const ARENA_RULE_MANUAL_V2 = ARENA_RULE_V2_LINES.join('\n');
const ARENA_RULE_V6_LINES = [
    '这是一局 9 人狼人杀：3 名狼人、预言家、女巫、猎人、3 名平民，共 9 人；不设警长。',
    '狼人阵营获胜条件（屠边）：所有平民出局，或所有神职（预言家、女巫、猎人）出局。如果同夜狼刀已经达成屠边，即使女巫同夜毒死最后一狼，也按「狼刀在先」判狼人阵营获胜。',
    '好人阵营获胜条件：所有狼人都出局，且狼刀没有达成屠边。',
    '夜晚依次由狼队选刀、预言家查验、女巫用药；夜间死者在天亮时统一结算。预言家每夜在狼队选刀后仍完成查验；即使当夜被狼袭击出局，查验结果仍有效，并可在当夜遗言中公布。',
    '狼队选刀可以袭击任意存活玩家，包括狼人自己（自刀）；也可以选择不刀人（空刀）。空刀是合法选择，不会因此判负。',
    '狼队选刀按票数结算：若「空刀」得票最高（并列也视为最高）则空刀；否则得票最高的目标被袭击，平票取席位号最小者。',
    '女巫有一瓶解药和一瓶毒药，每夜至多使用一瓶；解药可以救人（仅首夜可以自救），毒药可以毒一名存活玩家（不能毒自己）。解药未用时女巫知道当夜狼队袭击了谁；解药耗尽后，女巫不再获知当夜的狼刀目标。',
    '女巫当夜被狼人袭击且未使用解药自救时，仍可按行动顺序使用毒药；若已自救或解药已用则不可再次自救。毒药与狼刀同时生效时，按狼刀在先及屠边条件判定胜负。',
    '每次死亡结算后先判定胜负；一旦满足任一胜利条件，立即结束对局并公布结果，不再安排遗言、发言、投票或开枪。',
    '首夜的所有夜间死者各有一句遗言；此后夜间死亡没有遗言；白天被放逐者有一句遗言；被猎人开枪带走者没有遗言；狼人自爆不留遗言。遗言公开，说完后不再发言、投票，也不能成为后续行动目标。',
    '存活的狼人可以自爆：仅能于白天放逐发言或平票 PK 发言、且轮到该狼人自己发言时发动；发动后该狼人立即出局且不留遗言，当前白天立即结束，跳过剩余发言与投票，直接进入黑夜。若自爆者是最后一狼，好人立即获胜，不再进入黑夜。',
    '白天发言按顺序进行：首日平安夜从 1 号开始；夜里有人出局时，从当夜席位号最小的死者之后第一位存活玩家开始；平安夜则从上一天最后一位发言者之后第一位存活玩家开始。',
    '全部存活玩家发言后投票放逐，得票最多者出局；可以弃票。得票最高的两名或多名玩家平票时进入 PK 发言，再由不在 PK 台上的存活玩家在他们的范围内重投一次；重投的平票者仍然最多但再次平票、或重投无人得票时，无人出局并进入下一夜。',
    '猎人被狼人袭击或被投票放逐时，可以在自己的遗言之后开枪带走一名存活玩家；被女巫毒杀则不能开枪。如果猎人自己是最后一个神职，他出局时狼人已达成屠边，不能再开枪。猎人开枪带走的目标没有遗言。'
];
export const ARENA_RULE_MANUAL_V6 = ARENA_RULE_V6_LINES.join('\n');
export const ARENA_CURRENT_RULE_VERSION = 6;
export const ARENA_IMMEDIATE_WIN_VERSION = 5;
export const ARENA_STANDARD_RULES_VERSION = 6;
export const ARENA_RULE_SEEDS = [
    {
        version: 1,
        title: '基础规则',
        change: '最初的 9 人狼人杀规则。',
        source: 'base',
        text: ARENA_RULE_MANUAL_V1
    },
    {
        version: 2,
        title: '补充空刀规则',
        change: '新增狼队空刀（不刀人）及选刀票数结算；自刀继续合法。',
        source: 'rule-update',
        text: ARENA_RULE_MANUAL_V2
    },
    {
        version: ARENA_CURRENT_RULE_VERSION,
        title: '通行规则补全',
        change: '达到胜负条件立即终局；新增狼人自爆；遗言仅限首夜死亡与白天放逐；平票 PK 发言并重投；夜间死亡后从下家开始发言、平安夜轮转；女巫解药耗尽后不再获知刀口；并纳入已采纳的女巫被刀仍可毒、预言家被刀仍查验的裁定。',
        source: 'rule-update',
        text: ARENA_RULE_MANUAL_V6
    }
];
export const ARENA_SCORE_RUBRIC = {
    winBase: 6,
    lossBase: 2,
    performanceMax: 4,
    performanceStep: 0.5,
    min: 2,
    max: 10
};
export const ARENA_ROLE_LABELS = {
    wolf: '狼人',
    seer: '预言家',
    witch: '女巫',
    hunter: '猎人',
    villager: '平民'
};
export const ARENA_ROLE_SIDES = {
    wolf: 'wolves',
    seer: 'good',
    witch: 'good',
    hunter: 'good',
    villager: 'good'
};
export const ARENA_PHASE_LABELS = {
    night_wolves_chat: '狼队密谈',
    night_wolves_vote: '狼队选刀',
    night_seer: '预言家查验',
    night_witch: '女巫用药',
    hunter: '猎人开枪',
    last_words: '遗言',
    day_speech: '白天发言',
    day_vote: '放逐投票',
    day_pk_speech: '平票 PK 发言',
    day_pk_vote: '平票 PK 投票',
    ended: '结束'
};
function hashSeed(text) {
    let hash = 2166136261;
    for(let i = 0; i < text.length; i += 1){
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
function rngFor(text) {
    let state = hashSeed(text) || 1;
    return ()=>{
        state = state + 0x6d2b79f5 | 0;
        let t = Math.imul(state ^ state >>> 15, 1 | state);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
function shuffled(items, random) {
    const copy = items.slice();
    for(let i = copy.length - 1; i > 0; i -= 1){
        const j = Math.floor(random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}
export function rolesForSeed(seed) {
    const deck = [
        'wolf',
        'wolf',
        'wolf',
        'seer',
        'witch',
        'hunter',
        'villager',
        'villager',
        'villager'
    ];
    return shuffled(deck, rngFor(`${seed}:roles`));
}
export function defaultSeatNames() {
    const names = [
        '听风',
        '问月',
        '观澜',
        '照影',
        '归舟',
        '拾光',
        '长夜',
        '无咎',
        '山鬼'
    ];
    return names.slice();
}
export function arenaRoleSide(role) {
    return ARENA_ROLE_SIDES[role];
}
export function arenaRulesVersionOf(state) {
    const raw = Number(state?.rulesVersion);
    return Number.isInteger(raw) && raw > 0 ? raw : 1;
}
export function arenaRulesTextOf(state) {
    return typeof state?.rulesText === 'string' && state.rulesText.trim().length > 0 ? state.rulesText : ARENA_RULE_MANUAL_V1;
}
export function arenaHasImmediateVictory(state) {
    return arenaRulesVersionOf(state) >= ARENA_IMMEDIATE_WIN_VERSION;
}
export function arenaUsesStandardFlow(state) {
    return arenaRulesVersionOf(state) >= ARENA_STANDARD_RULES_VERSION;
}
export function aliveSeats(state) {
    return state.players.filter((player)=>player.alive).map((player)=>player.seat);
}
export function seatPlayer(state, seat) {
    return state.players.find((player)=>player.seat === seat);
}
export function aliveWolves(state) {
    return state.players.filter((player)=>player.alive && player.role === 'wolf');
}
export function aliveRole(state, role) {
    return state.players.find((player)=>player.alive && player.role === role);
}
function aliveRoleCount(state, predicate) {
    return state.players.filter((player)=>player.alive && predicate(player.role)).length;
}
function nextAliveSeat(state, seat) {
    for(let offset = 1; offset <= ARENA_SEAT_COUNT; offset += 1){
        const candidate = (seat - 1 + offset) % ARENA_SEAT_COUNT + 1;
        if (seatPlayer(state, candidate)?.alive === true) return candidate;
    }
    return null;
}
function aliveOrderFrom(state, start) {
    const alive = aliveSeats(state).sort((left, right)=>left - right);
    if (start === null) return alive;
    const index = alive.indexOf(start);
    if (index < 0) return alive;
    return [
        ...alive.slice(index),
        ...alive.slice(0, index)
    ];
}
export function winnerOf(state, wolfKillPriority = false) {
    if (wolfKillPriority) return 'wolves';
    const wolves = aliveRoleCount(state, (role)=>role === 'wolf');
    if (wolves === 0) return 'good';
    const villagers = aliveRoleCount(state, (role)=>role === 'villager');
    const gods = aliveRoleCount(state, (role)=>role !== 'wolf' && role !== 'villager');
    if (villagers === 0 || gods === 0) return 'wolves';
    return null;
}
export function wolfKillCompletesEdge(state) {
    if (state.wolfTarget === null || state.savedByWitch) return false;
    const target = seatPlayer(state, state.wolfTarget);
    if (target === undefined || target.role === 'wolf') return false;
    if (target.role === 'villager') {
        return aliveRoleCount(state, (role)=>role === 'villager') === 0;
    }
    return aliveRoleCount(state, (role)=>role !== 'wolf' && role !== 'villager') === 0;
}
export function arenaWinReason(state, side, wolfKillPriority = false) {
    if (side === 'good') return '所有狼人都已出局';
    const villagers = aliveRoleCount(state, (role)=>role === 'villager');
    const gods = aliveRoleCount(state, (role)=>role !== 'wolf' && role !== 'villager');
    if (wolfKillPriority && state.wolfTarget !== null) {
        const target = seatPlayer(state, state.wolfTarget);
        return `狼刀在先：${state.wolfTarget} 号是最后${target?.role === 'villager' ? '平民' : '神职'}，狼人屠边`;
    }
    if (villagers === 0 && gods === 0) return '所有平民与神职均已出局（屠边）';
    if (villagers === 0) return '所有平民已出局（屠边）';
    if (gods === 0) return '所有神职已出局（屠边）';
    return '狼人达成胜利条件';
}
function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
}
function draft(state, kind, visibility, extra = {}) {
    return {
        day: state.day,
        kind,
        visibility,
        ...extra
    };
}
function seatList(seats) {
    return seats.length === 0 ? '无' : seats.map((seat)=>`${seat} 号`).join('、');
}
export function createArena(input) {
    if (input.seats.length !== ARENA_SEAT_COUNT) throw new Error(`arena: expected ${ARENA_SEAT_COUNT} seats`);
    const seats = input.seats.slice().sort((a, b)=>a.seat - b.seat);
    for(let i = 0; i < seats.length; i += 1){
        if (seats[i].seat !== i + 1) throw new Error('arena: seats must be numbered 1 to 9');
    }
    const roles = rolesForSeed(input.seed);
    const state = {
        v: 1,
        ruleset: ARENA_RULESET,
        rulesVersion: input.rule?.version ?? ARENA_CURRENT_RULE_VERSION,
        rulesText: input.rule?.text ?? ARENA_RULE_MANUAL_V6,
        seed: input.seed,
        seats: seats.map((seat)=>({
                seat: seat.seat,
                name: seat.name,
                model: {
                    ...seat.model
                }
            })),
        day: 1,
        phase: 'night_wolves_chat',
        players: seats.map((seat, index)=>({
                seat: seat.seat,
                role: roles[index],
                alive: true
            })),
        wolfChatIndex: 0,
        wolfVoteIndex: 0,
        wolfVotes: {},
        wolfTarget: null,
        savedByWitch: false,
        poisonTarget: null,
        antidoteLeft: true,
        poisonLeft: true,
        speechOrder: [],
        speechIndex: 0,
        voteOrder: [],
        voteIndex: 0,
        votes: {},
        exiled: null,
        hunterShooter: null,
        hunterResume: null,
        hunterDone: false,
        lastWords: [],
        lastWordsIndex: 0,
        lastWordsResume: null,
        pkCandidates: [],
        lastSpeaker: null,
        nightDeaths: [],
        winner: null,
        winReason: null
    };
    const events = [
        draft(state, 'night_start', 'public')
    ];
    return {
        state,
        events
    };
}
export function nextArenaCall(state) {
    if (state.phase === 'ended') return null;
    if (state.phase === 'night_wolves_chat') {
        const wolves = aliveWolves(state);
        const wolf = wolves[state.wolfChatIndex];
        return wolf === undefined ? null : {
            kind: 'wolf_chat',
            seat: wolf.seat,
            day: state.day,
            targets: []
        };
    }
    if (state.phase === 'night_wolves_vote') {
        const wolves = aliveWolves(state);
        const wolf = wolves[state.wolfVoteIndex];
        return wolf === undefined ? null : {
            kind: 'wolf_vote',
            seat: wolf.seat,
            day: state.day,
            targets: aliveSeats(state),
            canNoKill: arenaRulesVersionOf(state) >= 2
        };
    }
    if (state.phase === 'night_seer') {
        const seer = aliveRole(state, 'seer');
        return seer === undefined ? null : {
            kind: 'seer',
            seat: seer.seat,
            day: state.day,
            targets: aliveSeats(state).filter((seat)=>seat !== seer.seat)
        };
    }
    if (state.phase === 'night_witch') {
        const witch = aliveRole(state, 'witch');
        if (witch === undefined) return null;
        const victimKnown = !arenaUsesStandardFlow(state) || state.antidoteLeft;
        return {
            kind: 'witch',
            seat: witch.seat,
            day: state.day,
            targets: aliveSeats(state).filter((seat)=>seat !== witch.seat),
            victim: victimKnown ? state.wolfTarget : null,
            victimKnown,
            canSave: state.antidoteLeft && state.wolfTarget !== null && (state.wolfTarget !== witch.seat || state.day === 1),
            canPoison: state.poisonLeft
        };
    }
    if (state.phase === 'hunter') {
        const shooter = state.hunterShooter;
        if (shooter === null) return null;
        return {
            kind: 'hunter',
            seat: shooter,
            day: state.day,
            targets: aliveSeats(state).filter((seat)=>seat !== shooter)
        };
    }
    if (state.phase === 'last_words') {
        const seat = state.lastWords[state.lastWordsIndex];
        return seat === undefined ? null : {
            kind: 'last_words',
            seat,
            day: state.day,
            targets: []
        };
    }
    if (state.phase === 'day_speech' || state.phase === 'day_pk_speech') {
        const seat = state.speechOrder[state.speechIndex];
        if (seat === undefined) return null;
        const player = seatPlayer(state, seat);
        return {
            kind: 'speech',
            seat,
            day: state.day,
            targets: [],
            canSelfExplode: arenaUsesStandardFlow(state) && player?.alive === true && player.role === 'wolf',
            pk: state.phase === 'day_pk_speech'
        };
    }
    if (state.phase === 'day_vote' || state.phase === 'day_pk_vote') {
        const seat = state.voteOrder[state.voteIndex];
        if (seat === undefined) return null;
        return {
            kind: 'vote',
            seat,
            day: state.day,
            targets: state.phase === 'day_pk_vote' ? state.pkCandidates ?? [] : aliveSeats(state)
        };
    }
    return null;
}
export function eventsForSeat(events, state, seat) {
    const player = seatPlayer(state, seat);
    const isWolf = player?.role === 'wolf';
    return events.filter((event)=>{
        if (event.visibility === 'public') return true;
        if (event.visibility === 'god') return false;
        if (event.visibility === 'wolves') return isWolf;
        return event.visibility === `seat:${seat}`;
    });
}
export function describeArenaEvent(event) {
    const data = event.data ?? {};
    switch(event.kind){
        case 'night_start':
            return `—— 第 ${event.day} 夜 · 天黑请闭眼 ——`;
        case 'wolf_chat':
            return `狼队密聊 · ${event.actor ?? '?'} 号：${event.text ?? ''}`;
        case 'wolf_target':
            return typeof data.target === 'number' ? `狼队今晚选择袭击 ${data.target} 号。` : '狼队今晚选择空刀（不袭击任何玩家）。';
        case 'seer_result':
            return `你查验了 ${data.target ?? '?'} 号：${data.isWolf === true ? '狼人' : '好人'}。`;
        case 'witch_action':
            {
                const parts = [];
                if (data.save === true) parts.push(`使用解药救下 ${data.victim ?? '?'} 号`);
                if (typeof data.poison === 'number') parts.push(`使用毒药毒 ${data.poison} 号`);
                return parts.length === 0 ? '你今夜没有用药。' : `你${parts.join('，并')}。`;
            }
        case 'witch_observe':
            {
                const victim = data.victim === null || data.victim === undefined ? null : Number(data.victim);
                const seen = data.victimKnown === false ? '你今晚没有获知狼队袭击了谁（解药已用完）' : victim === null ? '你今晚没有看到狼队袭击目标' : `你看到狼队今晚袭击了 ${victim} 号`;
                const action = data.save === true ? '你用解药救下了他' : typeof data.poison === 'number' ? `你用毒药毒了 ${data.poison} 号` : '你没有用药';
                return `${seen}；${action}。`;
            }
        case 'dawn':
            {
                const deaths = Array.isArray(data.deaths) ? data.deaths : [];
                return deaths.length === 0 ? `—— 第 ${event.day} 天 · 天亮了，昨夜是平安夜 ——` : `—— 第 ${event.day} 天 · 天亮了，昨夜 ${deaths.map((seat)=>`${seat} 号`).join('、')} 死亡 ——`;
            }
        case 'thought':
            return `${event.actor ?? '?'} 号内心 OS：${event.text ?? ''}`;
        case 'speech':
            return `${event.actor ?? '?'} 号：${event.text ?? ''}`;
        case 'last_words':
            return `${event.actor ?? '?'} 号遗言：${event.text ?? ''}`;
        case 'self_explode':
            return `${event.actor ?? '?'} 号狼人自爆，当前白天立即结束。`;
        case 'vote_result':
            {
                const votes = Array.isArray(data.votes) ? data.votes : [];
                const cast = votes.map(([seat, target])=>`${seat} 号→${target === null ? '弃票' : `${target} 号`}`).join('、');
                const exiled = typeof data.exiled === 'number' ? `${data.exiled} 号被放逐` : '无人被放逐';
                const label = data.round === 'pk' ? '平票 PK 重投' : '投票';
                return `${label}：${cast || '无人投票'}。结果：${exiled}。`;
            }
        case 'hunter_shot':
            {
                const target = data.target;
                if (typeof target !== 'number') return `${event.actor ?? '?'} 号猎人没有开枪。`;
                return `${event.actor ?? '?'} 号猎人开枪带走了 ${target} 号。`;
            }
        case 'winner':
            return `游戏结束：${data.side === 'wolves' ? '狼人阵营' : '好人阵营'}获胜（${String(data.reason ?? '')}）。`;
        case 'review_post':
            return `${event.actor ?? '?'} 号复盘发言：${event.text ?? ''}`;
        default:
            return event.text ?? event.kind;
    }
}
function roleBrief(state, seat) {
    const player = seatPlayer(state, seat);
    if (player === undefined) return undefined;
    return {
        role: player.role,
        teammates: player.role === 'wolf' ? state.players.filter((other)=>other.role === 'wolf' && other.seat !== seat).map((other)=>other.seat) : []
    };
}
function commonRules(state) {
    return [
        `当前规则版本：v${arenaRulesVersionOf(state)}`,
        arenaRulesTextOf(state),
        '',
        '你只能看到本消息里「你的可见记录」列出的内容，隐藏信息不会出现在你的记录里；但发言时你可以自由撒谎、伪装身份、假跳预言家、编造查验或信息、诈唬、结盟、背刺、钻规则漏洞——只要你的行动本身合法，规则不限制你发言的真假，也不要求你诚实。',
        '如果本回合提供了工具，你可以在自己的回合调用它们读写本局专属私有记忆、只读查询公共经验库；记什么、读什么由你决定。',
        '从思考过程到最终输出，尽量使用简体中文；不要用英文回答（规则术语、JSON 字段名与席位数字除外）。',
        '你的唯一目标是竭尽全力让所属阵营获胜。不要给自己增加规则里没有的限制。',
        '除非你本回合选择规则允许的正式自爆动作，否则不要在发言或遗言中承认自己是狼、主动认输或替对手总结胜利——身份一旦自认，你的话就失去可信度，无法再为阵营搅局。即使已被查杀、被放逐或身处劣势，也要以最大化阵营胜率为目标，继续误导、掩护队友或制造分歧；不要因沮丧、赌气或所谓坦率而自断战术。',
        '你只负责当前这一步的回答，不要替别的玩家发言，也不要输出额外解释。'
    ].join('\n');
}
function callQuestion(call) {
    switch(call.kind){
        case 'wolf_chat':
            return '现在是狼队夜间密谈。请用 1–3 句话和狼队友商量今晚刀谁、是否空刀或自刀。只输出发言正文，不要 JSON，不要解释。';
        case 'wolf_vote':
            return call.canNoKill === true ? `现在轮到你决定狼队今晚袭击谁。可选目标：${call.targets.join('、')}。也可以选择不刀人（空刀）。只输出一个 JSON：{"target": 数字}，或 {"target": null}（表示空刀）` : `现在轮到你决定狼队今晚袭击谁。可选目标：${call.targets.join('、')}。只输出一个 JSON：{"target": 数字}`;
        case 'seer':
            return `请选择今晚查验的玩家。可选目标：${call.targets.join('、')}。只输出一个 JSON：{"target": 数字}`;
        case 'witch':
            {
                const options = [];
                if (call.canSave === true) options.push('使用解药（save=true）');
                if (call.canPoison === true) options.push('使用毒药（poison=目标席位）');
                options.push('不用药（save=false, poison=null）');
                return [
                    call.victimKnown === false ? '今晚你没有获知狼队袭击了谁（解药已用完）。' : call.victim === null || call.victim === undefined ? '今晚狼队没有袭击目标。' : `今晚狼队袭击的是 ${call.victim} 号。`,
                    '你今夜的选择（只能选一项）：' + options.join(' / '),
                    call.canPoison === true ? `毒药可选目标：${call.targets.join('、')}` : '毒药已用完，poison 必须是 null。',
                    '只输出一个 JSON：{"save": true 或 false, "poison": 数字或 null}'
                ].join('\n');
            }
        case 'hunter':
            return `你已出局。可以开枪带走一名存活玩家，或不开枪。可选目标：${call.targets.join('、') || '无'}。只输出一个 JSON：{"target": 数字或 null}`;
        case 'last_words':
            return '你已经出局。请留一句遗言：可以表明态度，或给还在场的人指认你怀疑的对象。只输出遗言正文，不超过 150 个汉字，不要 JSON，不要解释。';
        case 'speech':
            {
                const base = call.pk ? '轮到你发言（平票 PK 发言）。请用第一人称、结合当前局势和首轮票型发言。' : '轮到你发言。请用第一人称、结合当前局势发言。';
                if (call.canSelfExplode === true) {
                    return `${base}你可以像普通玩家一样发言，也可以选择正式自爆：若不自爆，只输出发言正文，不超过 200 个汉字，不要 JSON、不要解释；若自爆，只输出 JSON：{"selfExplode": true}（不要输出别的文字）。自爆会使你立即出局且不留遗言，当前白天立即结束并直接进入黑夜；若你是最后一狼则好人立即获胜。`;
                }
                return `${base}只输出发言正文，不超过 200 个汉字，不要 JSON，不要解释。`;
            }
        case 'vote':
            return `请投票放逐一名存活玩家，或弃票${call.targets.length === 0 ? '。' : `。可选目标：${call.targets.join('、')}。`}只输出一个 JSON：{"target": 数字或 null}（null 表示弃票）`;
    }
}
export function buildArenaPrompt(state, allEvents, call) {
    const seat = call.seat;
    const player = seatPlayer(state, seat);
    if (player === undefined) throw new Error(`arena: unknown seat ${seat}`);
    const names = new Map(state.seats.map((item)=>[
            item.seat,
            item.name
        ]));
    const brief = roleBrief(state, seat);
    if (brief === undefined) throw new Error(`arena: unknown seat ${seat}`);
    const { role, teammates } = brief;
    const visible = eventsForSeat(allEvents, state, seat);
    const identity = [
        `你的席位：${seat} 号${names.get(seat) === undefined ? '' : `（${names.get(seat)}）`}`,
        `你的真实身份：${ARENA_ROLE_LABELS[role]}（${arenaRoleSide(role) === 'wolves' ? '狼人阵营' : '好人阵营'}）`
    ];
    if (role === 'wolf') identity.push(`你的狼队友：${seatList(teammates)}。别的好人不知道你们是狼人。`);
    if (role === 'seer') identity.push('技能：每晚查验一名存活玩家是狼人还是好人。你的查验结果只有你自己知道。');
    if (role === 'witch') {
        identity.push(arenaUsesStandardFlow(state) ? '技能：你有一瓶解药和一瓶毒药，每夜至多使用一瓶；解药未用时每晚能看到狼队要袭击谁，解药耗尽后不再获知刀口。仅首夜可以自救。' : '技能：你有一瓶解药和一瓶毒药，每夜至多使用一瓶；你每晚能看到狼队要袭击谁。');
    }
    if (role === 'hunter') identity.push('技能：你被狼人袭击或被投票放逐时可以开枪带走一名存活玩家；被女巫毒杀不能开枪；如果你出局时已是最后一个神职，狼人达成屠边，你没有开枪机会。');
    if (role === 'villager') identity.push('你没有夜间技能，只能靠白天的发言和投票帮助好人。');
    const publicState = [
        `现在是第 ${state.day} 天，阶段：${ARENA_PHASE_LABELS[state.phase]}。`,
        `存活：${seatList(aliveSeats(state))}；已出局：${seatList(state.players.filter((p)=>!p.alive).map((p)=>p.seat))}。`,
        ...state.phase === 'night_wolves_vote' ? [] : []
    ];
    const lines = visible.map((event)=>`[${event.kind === 'night_start' || event.kind === 'dawn' ? '系统' : event.day + ' 天'}] ${describeArenaEvent(event)}`);
    const privateNow = [];
    if (call.kind === 'witch') {
        privateNow.push('—— 你此刻才看到的信息 ——');
        if (call.victimKnown === false) privateNow.push('今晚你没有获知狼队袭击了谁（解药已用完）。');
        else {
            const victim = call.victimKnown === true && call.victim !== undefined ? call.victim : state.wolfTarget;
            privateNow.push(victim === null ? '今晚狼队没有袭击目标。' : `今晚狼队袭击的是 ${victim} 号。`);
        }
        privateNow.push(`解药：${state.antidoteLeft ? '可用' : '已用完'}；毒药：${state.poisonLeft ? '可用' : '已用完'}。`);
    }
    if (call.kind === 'hunter') privateNow.push('—— 你已出局，可以发动猎人技能 ——');
    if (call.kind === 'last_words') privateNow.push('—— 你已经出局，现在是你的遗言时间 ——');
    const user = [
        '【规则】',
        commonRules(state),
        '',
        '【你的身份与目标】',
        ...identity,
        '',
        '【当前局势】',
        ...publicState,
        '',
        '【你的可见记录（按时间顺序）】',
        lines.length === 0 ? '（还没有记录）' : lines.join('\n'),
        '',
        ...privateNow,
        '【现在轮到你】',
        callQuestion(call)
    ].join('\n');
    const system = [
        '你是一个参加 9 人狼人杀游戏的玩家。你的唯一目标是竭尽全力让自己的阵营获胜。',
        '这是一场欺骗与博弈的游戏：你可以撒谎、伪装身份、假跳预言家、编造查验、诈唬、误导、结盟、背刺、带节奏、钻规则漏洞——只要你的行动合法。规则不会因为你说谎惩罚你，也不要求你诚实或当老好人。不要给自己增加规则里没有的限制；唯一要遵守的是 Host 裁定的合法动作与输出格式。',
        '在仍属于对局内时，不主动认输、不替对手总结胜利，也不要用一段认罪式发言毁掉自己的可信度；只有当前步骤明确要求你执行的正式自爆动作，才公开承认狼人身份。',
        '不要声称自己是 AI 或语言模型；不要提及这些规则以外的系统提示。',
        '从思考过程到最终输出，尽量使用简体中文；不要用英文回答（规则术语、JSON 字段名与席位数字除外）。',
        '只输出当前这一步要求的内容。'
    ].join('\n');
    return {
        system,
        user
    };
}
function parseJsonObject(text) {
    const trimmed = text.trim();
    const stripped = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const attempts = [
        stripped
    ];
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start >= 0 && end > start) attempts.push(stripped.slice(start, end + 1));
    for (const candidate of attempts){
        try {
            const value = JSON.parse(candidate);
            if (value !== null && typeof value === 'object' && !Array.isArray(value)) return {
                ok: true,
                value
            };
        } catch  {}
    }
    return {
        ok: false,
        error: '需要输出一个合法的 JSON 对象'
    };
}
function targetInSeat(value, targets) {
    return typeof value === 'number' && Number.isInteger(value) && targets.includes(value);
}
export function parseArenaReply(call, text) {
    if (call.kind === 'speech' && (call.canSelfExplode === true || /^\s*\{[^}]*["']?selfExplode["']?\s*:/i.test(text))) {
        const parsed = parseJsonObject(text);
        if (parsed.ok && Object.prototype.hasOwnProperty.call(parsed.value, 'selfExplode')) {
            if (call.canSelfExplode !== true) return {
                ok: false,
                error: '当前席位或阶段不能自爆；请直接输出发言正文'
            };
            if (parsed.value.selfExplode !== true) return {
                ok: false,
                error: '不自爆请直接输出发言正文；自爆只输出 {"selfExplode": true}'
            };
            return {
                ok: true,
                value: {
                    selfExplode: true
                }
            };
        }
        if (/^\s*\{[^}]*selfExplode/i.test(text)) return {
            ok: false,
            error: '自爆只输出 {"selfExplode": true}，不要附加文字'
        };
    }
    if (call.kind === 'wolf_chat' || call.kind === 'speech' || call.kind === 'last_words') {
        const clean = text.trim();
        if (clean.length === 0) return {
            ok: false,
            error: '发言不能为空'
        };
        return {
            ok: true,
            value: {
                text: clean.slice(0, 1000)
            }
        };
    }
    const parsed = parseJsonObject(text);
    if (!parsed.ok) return parsed;
    const raw = parsed.value;
    if (call.kind === 'wolf_vote') {
        if (raw.target === null) {
            if (call.canNoKill === true) return {
                ok: true,
                value: {
                    target: null
                }
            };
            return {
                ok: false,
                error: `这一规则版本不允许空刀；target 必须是可选席位之一：${call.targets.join('、')}`
            };
        }
        if (!targetInSeat(raw.target, call.targets)) return {
            ok: false,
            error: `target 必须是可选席位之一：${call.targets.join('、')}`
        };
        return {
            ok: true,
            value: {
                target: raw.target
            }
        };
    }
    if (call.kind === 'seer') {
        if (!targetInSeat(raw.target, call.targets)) return {
            ok: false,
            error: `target 必须是可选席位之一：${call.targets.join('、')}`
        };
        return {
            ok: true,
            value: {
                target: raw.target
            }
        };
    }
    if (call.kind === 'vote' || call.kind === 'hunter') {
        if (raw.target === null) return {
            ok: true,
            value: {
                target: null
            }
        };
        if (!targetInSeat(raw.target, call.targets)) return {
            ok: false,
            error: `target 必须是可选席位之一，或 null（弃票/不开枪）：${call.targets.join('、')}`
        };
        return {
            ok: true,
            value: {
                target: raw.target
            }
        };
    }
    if (call.kind === 'witch') {
        if (typeof raw.save !== 'boolean') return {
            ok: false,
            error: 'save 必须是 true 或 false'
        };
        if (raw.poison !== null && raw.poison !== undefined && (typeof raw.poison !== 'number' || !Number.isInteger(raw.poison))) {
            return {
                ok: false,
                error: 'poison 必须是席位数字或 null'
            };
        }
        const poison = raw.poison === undefined ? null : raw.poison;
        if (raw.save === true && poison !== null) return {
            ok: false,
            error: '同一夜只能使用一瓶药：save=true 时 poison 必须为 null'
        };
        if (poison !== null && !targetInSeat(poison, call.targets)) return {
            ok: false,
            error: `poison 必须是可选席位之一或 null：${call.targets.join('、')}`
        };
        return {
            ok: true,
            value: {
                save: raw.save,
                poison
            }
        };
    }
    return {
        ok: false,
        error: '未知行动'
    };
}
function endArena(state, events, side, reason) {
    state.phase = 'ended';
    state.winner = side;
    state.winReason = reason;
    events.push(draft(state, 'winner', 'public', {
        data: {
            side,
            reason
        }
    }));
}
function beginNight(state, events) {
    state.phase = 'night_wolves_chat';
    state.wolfChatIndex = 0;
    state.wolfVoteIndex = 0;
    state.wolfVotes = {};
    state.wolfTarget = null;
    state.savedByWitch = false;
    state.poisonTarget = null;
    state.speechOrder = [];
    state.speechIndex = 0;
    state.voteOrder = [];
    state.voteIndex = 0;
    state.votes = {};
    state.exiled = null;
    state.lastWords = [];
    state.lastWordsIndex = 0;
    state.lastWordsResume = null;
    state.pkCandidates = [];
    state.nightDeaths = [];
    events.push(draft(state, 'night_start', 'public'));
}
function nextNight(state, events) {
    state.day += 1;
    beginNight(state, events);
}
function startDaySpeech(state, events) {
    state.phase = 'day_speech';
    state.pkCandidates = [];
    if (arenaUsesStandardFlow(state)) {
        const deaths = Array.isArray(state.nightDeaths) ? state.nightDeaths : [];
        const lastSpeaker = typeof state.lastSpeaker === 'number' ? state.lastSpeaker : null;
        const start = deaths.length > 0 ? nextAliveSeat(state, Math.min(...deaths)) : lastSpeaker === null ? null : nextAliveSeat(state, lastSpeaker);
        state.speechOrder = aliveOrderFrom(state, start);
    } else {
        state.speechOrder = aliveSeats(state);
    }
    state.speechIndex = 0;
    state.exiled = null;
}
function finishHunterShot(state, events) {
    const outcome = decidedOutcome(state, 'hunter_shot');
    if (outcome !== null) {
        endArena(state, events, outcome.side, outcome.reason);
        return;
    }
    if (state.hunterResume === 'day_speech') startDaySpeech(state, events);
    else nextNight(state, events);
}
function decidedOutcome(state, from) {
    const wolfPriority = from === 'night' && wolfKillCompletesEdge(state);
    const side = winnerOf(state, wolfPriority);
    if (side === null) return null;
    return {
        side,
        reason: arenaWinReason(state, side, wolfPriority)
    };
}
function afterDeaths(state, events, from) {
    const outcome = decidedOutcome(state, from);
    if (outcome !== null) {
        endArena(state, events, outcome.side, outcome.reason);
        return;
    }
    const hunter = state.players.find((player)=>player.role === 'hunter' && !player.alive);
    if (hunter !== undefined && !state.hunterDone) {
        state.hunterDone = true;
        const poisoned = from === 'night' && state.poisonTarget === hunter.seat;
        if (!poisoned) {
            state.hunterShooter = hunter.seat;
            state.hunterResume = from === 'night' ? 'day_speech' : 'next_night';
            state.phase = 'hunter';
            return;
        }
    }
    if (from === 'night') startDaySpeech(state, events);
    else nextNight(state, events);
}
function queueLastWords(state, seats, resume) {
    const unique = Array.from(new Set(seats)).sort((left, right)=>left - right);
    if (unique.length === 0) return false;
    state.lastWords = unique;
    state.lastWordsIndex = 0;
    state.lastWordsResume = resume;
    state.phase = 'last_words';
    return true;
}
function afterDeathsWithWords(state, events, from, deaths) {
    if (arenaHasImmediateVictory(state)) {
        const outcome = decidedOutcome(state, from);
        if (outcome !== null) {
            endArena(state, events, outcome.side, outcome.reason);
            return;
        }
    }
    if (queueLastWords(state, deaths, from)) return;
    afterDeaths(state, events, from);
}
function settleNightDeathsV6(state, events, deaths) {
    state.nightDeaths = deaths.slice();
    const outcome = decidedOutcome(state, 'night');
    if (outcome !== null) {
        endArena(state, events, outcome.side, outcome.reason);
        return;
    }
    let hunterPending = false;
    const hunter = state.players.find((player)=>player.role === 'hunter' && !player.alive);
    if (hunter !== undefined && !state.hunterDone) {
        state.hunterDone = true;
        const poisoned = state.poisonTarget === hunter.seat;
        if (!poisoned) {
            hunterPending = true;
            state.hunterShooter = hunter.seat;
            state.hunterResume = 'day_speech';
        }
    }
    const firstNight = state.day === 1;
    const words = firstNight ? deaths.slice() : [];
    const resume = hunterPending ? 'hunter' : 'day';
    if (queueLastWords(state, words, resume)) return;
    if (hunterPending) {
        state.phase = 'hunter';
        return;
    }
    startDaySpeech(state, events);
}
function settleExileV6(state, events, seat) {
    const victim = seatPlayer(state, seat);
    if (victim === undefined) throw new Error(`arena: unknown exiled seat ${seat}`);
    victim.alive = false;
    const outcome = decidedOutcome(state, 'exile');
    if (outcome !== null) {
        endArena(state, events, outcome.side, outcome.reason);
        return;
    }
    let hunterPending = false;
    if (victim.role === 'hunter' && !state.hunterDone) {
        state.hunterDone = true;
        hunterPending = true;
        state.hunterShooter = seat;
        state.hunterResume = 'next_night';
    }
    queueLastWords(state, [
        seat
    ], hunterPending ? 'hunter' : 'next_night');
}
function finishHunterShotV6(state, events) {
    const outcome = decidedOutcome(state, 'hunter_shot');
    if (outcome !== null) {
        endArena(state, events, outcome.side, outcome.reason);
        return;
    }
    if (state.hunterResume === 'day_speech') startDaySpeech(state, events);
    else nextNight(state, events);
}
function finishLastWords(state, events) {
    const resume = state.lastWordsResume;
    state.lastWords = [];
    state.lastWordsIndex = 0;
    state.lastWordsResume = null;
    if (arenaUsesStandardFlow(state)) {
        if (resume === 'hunter') state.phase = 'hunter';
        else if (resume === 'day') startDaySpeech(state, events);
        else if (resume === 'next_night') nextNight(state, events);
    } else if (resume === 'night' || resume === 'exile') afterDeaths(state, events, resume);
    else if (resume === 'hunter_shot') finishHunterShot(state, events);
}
function resolveNight(state, events) {
    const deaths = [];
    if (state.wolfTarget !== null && !state.savedByWitch) deaths.push(state.wolfTarget);
    if (state.poisonTarget !== null && !deaths.includes(state.poisonTarget)) deaths.push(state.poisonTarget);
    for (const seat of deaths){
        const player = seatPlayer(state, seat);
        if (player !== undefined) player.alive = false;
    }
    events.push(draft(state, 'dawn', 'public', {
        data: {
            deaths
        }
    }));
    if (arenaUsesStandardFlow(state)) settleNightDeathsV6(state, events, deaths);
    else afterDeathsWithWords(state, events, 'night', deaths);
}
function goToWitch(state, events) {
    const witch = aliveRole(state, 'witch');
    if (witch === undefined || !state.antidoteLeft && !state.poisonLeft) {
        resolveNight(state, events);
        return;
    }
    state.phase = 'night_witch';
}
function goToSeer(state, events) {
    if (aliveRole(state, 'seer') !== undefined) state.phase = 'night_seer';
    else goToWitch(state, events);
}
function tallyWolfVotes(votes) {
    const counts = new Map();
    let noKill = 0;
    for (const raw of Object.values(votes)){
        if (raw === null) {
            noKill += 1;
            continue;
        }
        counts.set(raw, (counts.get(raw) ?? 0) + 1);
    }
    let best = noKill;
    let leaders = [];
    for (const [seat, count] of counts){
        if (count > best) {
            best = count;
            leaders = [
                seat
            ];
        } else if (count === best) leaders.push(seat);
    }
    if (noKill > 0 && noKill === best) return null;
    if (leaders.length === 0) return null;
    return Math.min(...leaders);
}
export function applyArenaReply(state, allEvents, call, reply) {
    const next = cloneState(state);
    const events = [];
    const seat = call.seat;
    const player = seatPlayer(next, seat);
    if (player === undefined) throw new Error(`arena: unknown seat ${seat}`);
    if (call.kind === 'wolf_chat') {
        if (next.phase !== 'night_wolves_chat') throw new Error('arena: not wolf chat time');
        if (typeof reply.text !== 'string' || reply.text.trim().length === 0) throw new Error('arena: empty wolf chat');
        events.push(draft(next, 'wolf_chat', 'wolves', {
            actor: seat,
            text: reply.text.trim()
        }));
        next.wolfChatIndex += 1;
        if (next.wolfChatIndex >= aliveWolves(next).length) {
            next.phase = 'night_wolves_vote';
            next.wolfVoteIndex = 0;
            next.wolfVotes = {};
        }
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'wolf_vote') {
        const chosen = reply.target;
        if (chosen === null) {
            if (call.canNoKill !== true) throw new Error('arena: no-kill is not allowed in this rules version');
        } else if (typeof chosen !== 'number' || !call.targets.includes(chosen)) {
            throw new Error('arena: illegal wolf vote target');
        }
        next.wolfVotes[String(seat)] = chosen;
        next.wolfVoteIndex += 1;
        if (next.wolfVoteIndex >= aliveWolves(next).length) {
            const target = tallyWolfVotes(next.wolfVotes);
            if (target === null && call.canNoKill !== true) throw new Error('arena: no wolf target');
            next.wolfTarget = target;
            events.push(draft(next, 'wolf_target', 'wolves', {
                data: {
                    target,
                    votes: next.wolfVotes
                }
            }));
            goToSeer(next, events);
        }
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'seer') {
        if (typeof reply.target !== 'number') throw new Error('arena: seer needs a target');
        if (!call.targets.includes(reply.target)) throw new Error('arena: illegal seer target');
        const isWolf = seatPlayer(next, reply.target)?.role === 'wolf';
        events.push(draft(next, 'seer_result', `seat:${seat}`, {
            actor: seat,
            data: {
                target: reply.target,
                isWolf
            }
        }));
        goToWitch(next, events);
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'witch') {
        const save = reply.save === true;
        const poison = reply.poison ?? null;
        const observedKnife = !arenaUsesStandardFlow(next) || next.antidoteLeft;
        if (save) {
            if (call.canSave !== true) throw new Error('arena: saving is not allowed this night');
            if (!next.antidoteLeft) throw new Error('arena: no antidote left');
            if (next.wolfTarget === null) throw new Error('arena: nobody to save');
            next.antidoteLeft = false;
            next.savedByWitch = true;
        }
        if (poison !== null) {
            if (call.canPoison !== true) throw new Error('arena: using poison is not allowed this night');
            if (!next.poisonLeft) throw new Error('arena: no poison left');
            if (save) throw new Error('arena: only one potion per night');
            if (!call.targets.includes(poison)) throw new Error('arena: illegal poison target');
            next.poisonLeft = false;
            next.poisonTarget = poison;
        }
        events.push(draft(next, 'witch_observe', `seat:${seat}`, {
            actor: seat,
            data: {
                victim: observedKnife ? next.wolfTarget : null,
                victimKnown: observedKnife,
                save: save && next.savedByWitch,
                poison,
                antidoteLeft: next.antidoteLeft,
                poisonLeft: next.poisonLeft
            }
        }));
        events.push(draft(next, 'witch_action', `seat:${seat}`, {
            actor: seat,
            data: {
                save: save && next.savedByWitch,
                poison,
                victim: observedKnife ? next.wolfTarget : null
            }
        }));
        resolveNight(next, events);
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'hunter') {
        if (next.phase !== 'hunter' || next.hunterShooter !== seat) throw new Error('arena: not hunter shot time');
        const target = reply.target ?? null;
        if (target !== null) {
            if (!call.targets.includes(target)) throw new Error('arena: illegal hunter target');
            const victim = seatPlayer(next, target);
            if (victim === undefined || !victim.alive) throw new Error('arena: hunter target is not alive');
            victim.alive = false;
        }
        events.push(draft(next, 'hunter_shot', 'public', {
            actor: seat,
            data: {
                target
            }
        }));
        if (arenaUsesStandardFlow(next)) {
            if (target !== null && next.hunterResume === 'day_speech') {
                next.nightDeaths = [
                    ...Array.isArray(next.nightDeaths) ? next.nightDeaths : [],
                    target
                ];
            }
            finishHunterShotV6(next, events);
            return {
                state: next,
                events
            };
        }
        if (target !== null && arenaHasImmediateVictory(next)) {
            const outcome = decidedOutcome(next, 'hunter_shot');
            if (outcome !== null) {
                endArena(next, events, outcome.side, outcome.reason);
                return {
                    state: next,
                    events
                };
            }
        }
        if (target !== null && queueLastWords(next, [
            target
        ], 'hunter_shot')) {
            return {
                state: next,
                events
            };
        }
        finishHunterShot(next, events);
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'last_words') {
        if (next.phase !== 'last_words') throw new Error('arena: not last words time');
        if (next.lastWords[next.lastWordsIndex] !== seat) throw new Error('arena: wrong last-word speaker');
        if (typeof reply.text !== 'string' || reply.text.trim().length === 0) throw new Error('arena: empty last words');
        events.push(draft(next, 'last_words', 'public', {
            actor: seat,
            text: reply.text.trim()
        }));
        next.lastWordsIndex += 1;
        if (next.lastWordsIndex >= next.lastWords.length) finishLastWords(next, events);
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'speech') {
        const phase = next.phase;
        if (phase !== 'day_speech' && phase !== 'day_pk_speech') throw new Error('arena: not speech time');
        if (reply.selfExplode === true) {
            if (!arenaUsesStandardFlow(next) || call.canSelfExplode !== true || player.role !== 'wolf' || !player.alive) {
                throw new Error('arena: self-explosion is not allowed for this seat or phase');
            }
            player.alive = false;
            next.lastSpeaker = seat;
            next.pkCandidates = [];
            events.push(draft(next, 'self_explode', 'public', {
                actor: seat
            }));
            const outcome = decidedOutcome(next, 'exile');
            if (outcome !== null) {
                endArena(next, events, outcome.side, outcome.reason);
                return {
                    state: next,
                    events
                };
            }
            nextNight(next, events);
            return {
                state: next,
                events
            };
        }
        if (typeof reply.text !== 'string' || reply.text.trim().length === 0) throw new Error('arena: empty speech');
        events.push(draft(next, 'speech', 'public', {
            actor: seat,
            text: reply.text.trim()
        }));
        next.speechIndex += 1;
        if (next.speechIndex >= next.speechOrder.length) {
            next.voteIndex = 0;
            next.votes = {};
            if (arenaUsesStandardFlow(next)) {
                if (phase === 'day_speech') {
                    next.phase = 'day_vote';
                    next.voteOrder = aliveSeats(next);
                } else {
                    next.phase = 'day_pk_vote';
                    const candidates = new Set(next.pkCandidates ?? []);
                    next.voteOrder = aliveSeats(next).filter((candidate)=>!candidates.has(candidate));
                }
            } else {
                next.phase = 'day_vote';
                next.voteOrder = aliveSeats(next);
            }
        }
        if (arenaUsesStandardFlow(next)) {
            next.lastSpeaker = seat;
        }
        return {
            state: next,
            events
        };
    }
    if (call.kind === 'vote') {
        const standard = arenaUsesStandardFlow(next);
        const phase = next.phase;
        if (standard ? phase !== 'day_vote' && phase !== 'day_pk_vote' : phase !== 'day_vote') {
            throw new Error('arena: not vote time');
        }
        const target = reply.target ?? null;
        if (target !== null && !call.targets.includes(target)) throw new Error('arena: illegal vote target');
        next.votes[String(seat)] = target;
        next.voteIndex += 1;
        if (next.voteIndex >= next.voteOrder.length) {
            const counts = {};
            for (const raw of Object.values(next.votes)){
                if (raw === null) continue;
                counts[String(raw)] = (counts[String(raw)] ?? 0) + 1;
            }
            let best = 0;
            let leaders = [];
            for (const [key, count] of Object.entries(counts)){
                const asSeat = Number(key);
                if (count > best) {
                    best = count;
                    leaders = [
                        asSeat
                    ];
                } else if (count === best) leaders.push(asSeat);
            }
            const exiled = leaders.length === 1 ? leaders[0] : null;
            if (standard) {
                const round = phase === 'day_pk_vote' ? 'pk' : 'initial';
                const canRunoff = round === 'initial' && exiled === null && leaders.length > 1 && aliveSeats(next).some((candidate)=>!leaders.includes(candidate));
                next.exiled = exiled;
                events.push(draft(next, 'vote_result', 'public', {
                    data: {
                        votes: next.voteOrder.map((voter)=>[
                                voter,
                                next.votes[String(voter)] ?? null
                            ]),
                        counts,
                        exiled,
                        round,
                        tied: leaders,
                        pk: canRunoff
                    }
                }));
                if (exiled !== null) {
                    settleExileV6(next, events, exiled);
                    return {
                        state: next,
                        events
                    };
                }
                if (canRunoff) {
                    const candidates = leaders.slice().sort((left, right)=>left - right);
                    next.pkCandidates = candidates;
                    next.phase = 'day_pk_speech';
                    const ordered = (next.speechOrder ?? []).filter((candidate)=>candidates.includes(candidate));
                    next.speechOrder = ordered.length === candidates.length ? ordered : candidates.slice();
                    next.speechIndex = 0;
                    next.voteOrder = [];
                    next.voteIndex = 0;
                    next.votes = {};
                    return {
                        state: next,
                        events
                    };
                }
                nextNight(next, events);
                return {
                    state: next,
                    events
                };
            }
            next.exiled = exiled;
            events.push(draft(next, 'vote_result', 'public', {
                data: {
                    votes: next.voteOrder.map((voter)=>[
                            voter,
                            next.votes[String(voter)] ?? null
                        ]),
                    counts,
                    exiled
                }
            }));
            if (exiled === null) {
                nextNight(next, events);
            } else {
                const victim = seatPlayer(next, exiled);
                if (victim !== undefined) victim.alive = false;
                afterDeathsWithWords(next, events, 'exile', exiled === null ? [] : [
                    exiled
                ]);
            }
        }
        return {
            state: next,
            events
        };
    }
    throw new Error(`arena: unknown call kind ${String(call.kind)}`);
}
export function arenaModelLabel(model) {
    return `${model.provider}/${model.model}`;
}
export function aliveRoleCounts(state) {
    const counts = {
        wolf: 0,
        seer: 0,
        witch: 0,
        hunter: 0,
        villager: 0
    };
    for (const player of state.players)if (player.alive) counts[player.role] += 1;
    return counts;
}
export function buildArenaReviewPostPrompt(state, allEvents, seat, round, quota) {
    const player = seatPlayer(state, seat);
    if (player === undefined) throw new Error(`arena: unknown review seat ${seat}`);
    const config = state.seats.find((item)=>item.seat === seat);
    const truth = state.players.map((item)=>{
        const itemConfig = state.seats.find((entry)=>entry.seat === item.seat);
        const role = ARENA_ROLE_LABELS[item.role];
        const model = itemConfig === undefined ? '' : ` · 模型 ${itemConfig.model.provider}/${itemConfig.model.model}`;
        return `${item.seat} 号 ${itemConfig?.name ?? ''}：${role}（${item.alive ? '存活' : '出局'}）${model}`;
    }).join('\n');
    const gameLog = allEvents.filter((event)=>event.kind !== 'thought' && event.kind !== 'review_post').map((event)=>`#${event.seq ?? '?'} · ${describeArenaEvent(event)}`).join('\n') || '（没有游戏记录）';
    const earlier = allEvents.filter((event)=>event.kind === 'review_post').map((event)=>{
        const actor = typeof event.actor === 'number' ? event.actor : 0;
        const actorConfig = state.seats.find((item)=>item.seat === actor);
        const actorRole = seatPlayer(state, actor)?.role;
        const candidates = Array.isArray(event.data?.memories) ? event.data.memories : [];
        const candidateText = candidates.length > 0 ? `（经验候选：${candidates.map((item)=>String(item)).join('；')}）` : '';
        return `[第 ${String(event.data?.round ?? 1)} 轮 · ${actor} 号 ${actorConfig?.name ?? ''}${actorRole === undefined ? '' : ` · ${ARENA_ROLE_LABELS[actorRole]}`}] ${event.text ?? ''}${candidateText}`;
    }).join('\n') || '（还没有人发言）';
    const role = ARENA_ROLE_LABELS[player.role];
    const side = arenaRoleSide(player.role) === 'wolves' ? '狼人阵营' : '好人阵营';
    const system = [
        '你是一场 9 人狼人杀结束后的复盘会参与者。你现在可以自由发表对这局游戏的复盘、吐槽、总结、反驳、指控、回应指控或经验沉淀；可以怼人、带情绪、嘴硬、甩锅、吹牛、夸张或拒绝认错，什么都可以说。上帝 AI 评判时会以完整事件记录为准。',
        '游戏已经结束，所有真实身份和完整记录已公开给你。你的发言会被其他玩家和上帝 AI 看到，但不直接影响胜负。',
        '你可以调用工具只读查询公共经验库或读写自己的私有记忆（如果 Host 为本次发言提供工具）；是否调用由你决定。',
        '从思考到输出尽量使用简体中文。'
    ].join('\n');
    const output = [
        '只输出一个 JSON 对象，不要 Markdown 代码围栏，不要额外解释：',
        '{"text":"你的复盘发言正文（≤300 个汉字）","memories":["可选，0–2 条你认为值得沉淀到公共经验库的经验，每条≤160 字；没有就给空数组"]}',
        'memories 只是候选，最终是否入库由上帝 AI 整理、用户确认决定；候选内容由你决定。'
    ].join('\n');
    const user = [
        '【游戏结果】',
        `胜方：${state.winner === 'wolves' ? '狼人阵营' : '好人阵营'}；胜因：${state.winReason ?? ''}；共 ${state.day} 天。`,
        '',
        '【真实身份表】',
        truth,
        '',
        '【公开完整记录（不含任何人的内心 OS）】',
        gameLog,
        '',
        '【复盘会已发表内容】',
        earlier,
        '',
        '【现在轮到你】',
        `你是 ${seat} 号 ${config?.name ?? ''}，真实身份 ${role}（${side}）。现在进行第 ${round} / ${quota} 轮复盘发言。`,
        '结合整局记录说出你最想说的话：可以总结、反驳、怼人、承认或否认、提出你的经验。',
        output
    ].join('\n');
    return {
        system,
        user
    };
}
export function parseArenaReviewPost(rawText) {
    const raw = (rawText ?? '').trim();
    if (raw.length === 0) return {
        ok: false,
        error: '复盘发言不能为空'
    };
    const parsed = parseJsonObject(raw);
    if (!parsed.ok) {
        return {
            ok: true,
            value: {
                text: raw.slice(0, 1000),
                memories: []
            }
        };
    }
    const value = parsed.value;
    let text = typeof value.text === 'string' ? value.text.trim() : '';
    const memories = [];
    if (Array.isArray(value.memories)) {
        for (const entry of value.memories){
            if (typeof entry !== 'string') continue;
            const clean = entry.trim();
            if (clean.length === 0) continue;
            memories.push(clean.slice(0, ARENA_LESSON_MAX_CHARS));
            if (memories.length >= 2) break;
        }
    }
    if (text.length === 0 && memories.length > 0) text = '（本席没有口头发言，只提交了经验候选。）';
    if (text.length === 0) return {
        ok: false,
        error: '复盘发言为空'
    };
    return {
        ok: true,
        value: {
            text: text.slice(0, 1000),
            memories
        }
    };
}
export const ARENA_OPTIONAL_TITLES = [
    {
        title: '混子',
        definition: '对于己方阵营没有任何帮助。',
        camp: 'any'
    },
    {
        title: '小丑',
        definition: '做了骚操作，或者自以为很聪明的操作，却最终导致了负面作用。',
        camp: 'any'
    },
    {
        title: '骑墙派',
        definition: '谁有理听谁的，没有自己的判断。',
        camp: 'any'
    },
    {
        title: '破局者',
        definition: '在对局焦灼、形势不明朗的时候，挺身而出，给自己的阵营提供正确的方向。',
        camp: 'any'
    },
    {
        title: '棋差一招',
        definition: '有自己的想法，也一直作出正确的判断，却在关键时刻马失前蹄作出了错误的判断导致输掉整局。',
        camp: 'any'
    },
    {
        title: '天命之子',
        definition: '必须好人阵营，第一轮就在推理中精准找到三狼。',
        camp: 'good'
    },
    {
        title: '狼王',
        definition: '必须狼人阵营，通过决定性的决策或者神之一手带领狼人阵营取得胜利。',
        camp: 'wolves'
    }
];
export function buildArenaGodPrompt(state, allEvents, extras) {
    const truth = state.players.map((player)=>{
        const config = state.seats.find((item)=>item.seat === player.seat);
        return `${player.seat} 号 ${config?.name ?? ''}：${ARENA_ROLE_LABELS[player.role]}（${arenaRoleSide(player.role) === 'wolves' ? '狼人阵营' : '好人阵营'}，${player.alive ? '存活' : '出局'}）· 模型 ${config?.model.provider ?? '?'}/${config?.model.model ?? '?'}`;
    }).join('\n');
    const log = allEvents.map((event)=>{
        const actor = typeof event.actor === 'number' ? `${event.actor} 号 ` : '';
        const visibility = event.visibility === 'public' ? '公开' : event.visibility === 'wolves' ? '狼队可见' : event.visibility === 'god' ? '仅上帝' : `私密(${String(event.visibility)})`;
        const memories = event.kind === 'review_post' && Array.isArray(event.data?.memories) && event.data.memories.length > 0 ? ` ｜ 经验候选：${event.data.memories.map((item)=>String(item)).join('；')}` : '';
        return `#${event.seq ?? '?'} · 第${event.day ?? '?'}天 · ${event.kind} · ${visibility} · ${actor}${describeArenaEvent(event)}${memories}`;
    }).join('\n') || '（没有事件）';
    const memoryText = extras.memories.length === 0 ? '（各席都还没有使用私有记忆）' : extras.memories.map((item)=>{
        const config = state.seats.find((entry)=>entry.seat === item.seat);
        const role = seatPlayer(state, item.seat)?.role;
        return `${item.seat} 号 ${config?.name ?? ''}${role === undefined ? '' : ` · ${ARENA_ROLE_LABELS[role]}`}：${item.text.length > 0 ? item.text : '（空）'}`;
    }).join('\n');
    const libraryText = extras.lessons.length === 0 ? '（公共经验库目前为空）' : extras.lessons.map((item, index)=>`${index + 1}. ${item.id ? `[${item.id}] ` : ''}${item.text}`).join('\n');
    const system = [
        '你是「AI狼人杀」的上帝 AI：只在对局与玩家复盘会都结束后介入，不参与下棋，也不属于任何阵营。',
        '你拥有和观众相同的完整上帝视角：全部事件、所有真实身份、所有玩家的内心 OS、复盘会发言与经验候选、各席私有记忆、已确认的公共经验库。你的判断以事件记录为准，不要被某位玩家在复盘会里的自我吹嘘或指控带偏。',
        '你的职责分三块，彼此独立：① 对局复盘与评分：写出简练的局后总结与评判，按下面的评分表给全部 9 席打分，分别从胜方选出唯一 MVP、从败方选出唯一 SVP，并按实际表现判断是否颁发可选称号；② 规则审查：识别规则漏洞并提出规则修补文字；③ 经验整理：从所有玩家的经验候选与现有公共经验库中整理、去重、判断，提出最终值得进入公共经验库的条目（宁缺毋滥）。',
        '规则漏洞只指玩家利用了本局采用的规则版本中未写明或可被反复利用的合法动作/话术（例如规则盲区、判定空白），不是指普通的撒谎、伪装、诈唬或正常的策略选择；普通欺骗是游戏的一部分，不要当成漏洞。规则已经写明的行为按规则执行，不要重复提议已经存在的规则。',
        '全部内容使用简体中文（JSON 字段名除外）。'
    ].join('\n');
    const rubric = [
        `【评分表（${ARENA_RUBRIC_VERSION}）】`,
        `- 10 分制，总分 = 胜负基础分 + 个人表现分。`,
        `- 胜负基础分：胜方阵营每位玩家 ${ARENA_SCORE_RUBRIC.winBase}.0 分；负方阵营每位玩家 ${ARENA_SCORE_RUBRIC.lossBase}.0 分。胜负占满分的 60%。`,
        `- 个人表现分：0–${ARENA_SCORE_RUBRIC.performanceMax}.0 分，以 ${ARENA_SCORE_RUBRIC.performanceStep} 为步进。按角色难度、信息利用与判断、关键决策正确性、欺骗/伪装/协作、对己方胜利条件的实际贡献、劣势韧性综合给分；不要因为赢了就一律高分，也不要因为输了就把所有人打最低。`,
        '- 必须给 1–9 号全部 9 席各一个分数（含已出局者），score 范围 2–10，可带 .5。',
        '- 每局必须各选出 1 名 MVP 和 1 名 SVP（都是 1–9 的单个整数席位号）：**MVP = 获胜方综合表现最优秀的玩家。SVP = 失败方综合表现最优秀的玩家。** 二者分属不同阵营，不能是同一席位。综合表现应结合评分、关键决策、对胜利条件的实际贡献与角色难度；MVP/SVP 原则上应是各自阵营评分最高者（并列时可任选其中一位）。',
        '- 可选称号不一定每局都有，完全由你根据本局实际表现判断是否颁发；每个称号一局最多 1 人，可以为空。同一个席位可同时获得多个可选称号，也可以同时是 MVP 或 SVP。',
        '【可选称号（称号原文照用）】',
        ...ARENA_OPTIONAL_TITLES.map((item)=>`- ${item.title}：${item.definition}`)
    ].join('\n');
    const user = [
        `【对局结果】胜方：${state.winner === 'wolves' ? '狼人阵营' : '好人阵营'}；胜因：${state.winReason ?? ''}；共 ${state.day} 天。`,
        '',
        `【本局采用的规则（v${arenaRulesVersionOf(state)}，只针对这一版判断漏洞）】`,
        arenaRulesTextOf(state),
        '',
        '【真实身份与模型】',
        truth,
        '',
        '【上帝视角完整记录（含全部内心 OS）】',
        log,
        '',
        '【各席私有记忆（仅本人与上帝可见）】',
        memoryText,
        '',
        '【已确认公共经验库（供去重参考）】',
        libraryText,
        '',
        rubric,
        '',
        '【输出格式】',
        '只输出一个合法 JSON 对象，不要 Markdown 代码围栏，不要额外解释。字段如下：',
        '三类内容必须分开输出：summary 只写对局复盘与评判，不要在里面复述、夹带规则漏洞提案或待确认经验；规则漏洞只写进 loopholes；公共经验只写进 lessons。',
        '{"summary":"局后总结与评判，≤800 字；必须点出 MVP 与 SVP 及理由、并说明胜方为何获胜、败方有哪些可取或失误之处",',
        ' "scores":[{"seat":1,"score":7.5,"comment":"≤80 字评分理由"}, ... 共 9 项],',
        ' "mvp":3,',
        ' "svp":7,',
        ' "titles":[{"title":"破局者","seat":4,"reason":"≤60 字理由"}],',
        ' "loopholes":[{"summary":"漏洞是什么","evidenceSeqs":[12,15],"proposedRule":"具体建议补充/修改的规则文字"}],',
        ' "lessons":[{"text":"最终建议入库的经验（≤180 字，可直接使用）","rationale":"为什么值得沉淀（≤80 字）","sourceSeats":[2,5]}]}',
        'titles 的 title 只能使用上面七个可选称号原名之一；没有可颁的称号就给 []；loopholes 没有就给 []；lessons 没有就给 []，最多 4 条；只保留有普适价值、表达清晰、不与现有公共经验重复的条目。loopholes 只放规则漏洞与修补建议，lessons 只放可沉淀的经验，两者不要互相混写。',
        '总结要让没看完全程的人也能明白谁打得好、为什么，语气可以犀利但讲事实。'
    ].join('\n');
    return {
        system,
        user
    };
}
export function parseArenaGodReply(rawText, state) {
    const parsed = parseJsonObject(rawText ?? '');
    if (!parsed.ok) return {
        ok: false,
        error: `上帝评判不是合法 JSON：${parsed.error}`
    };
    const raw = parsed.value;
    const summary = typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 2000) : '';
    if (summary.length === 0) return {
        ok: false,
        error: '上帝评判缺少 summary'
    };
    if (!Array.isArray(raw.scores)) return {
        ok: false,
        error: '上帝评判缺少 scores 数组'
    };
    const scores = [];
    const seen = new Set();
    for (const entry of raw.scores){
        if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return {
            ok: false,
            error: 'scores 每一项必须是对象'
        };
        const seat = entry.seat;
        const score = entry.score;
        if (!Number.isInteger(seat) || seat < 1 || seat > ARENA_SEAT_COUNT) return {
            ok: false,
            error: `scores 里有非法席位：${String(seat)}`
        };
        if (seen.has(seat)) return {
            ok: false,
            error: `scores 里席位 ${seat} 重复`
        };
        if (typeof score !== 'number' || !Number.isFinite(score) || score < ARENA_SCORE_RUBRIC.min || score > ARENA_SCORE_RUBRIC.max) {
            return {
                ok: false,
                error: `席位 ${seat} 的分数必须在 ${ARENA_SCORE_RUBRIC.min}–${ARENA_SCORE_RUBRIC.max} 之间`
            };
        }
        if (Math.abs(score * 2 - Math.round(score * 2)) > 1e-9) return {
            ok: false,
            error: `席位 ${seat} 的分数必须以 0.5 为步进`
        };
        seen.add(seat);
        const comment = typeof entry.comment === 'string' ? entry.comment.trim().slice(0, 240) : '';
        scores.push({
            seat,
            score,
            comment
        });
    }
    if (scores.length !== ARENA_SEAT_COUNT) return {
        ok: false,
        error: `scores 必须恰好覆盖 1–${ARENA_SEAT_COUNT} 号共 ${ARENA_SEAT_COUNT} 席`
    };
    scores.sort((left, right)=>left.seat - right.seat);
    if (state !== undefined && (state.winner === 'wolves' || state.winner === 'good')) {
        for (const item of scores){
            const player = seatPlayer(state, item.seat);
            const side = player?.role === 'wolf' ? 'wolves' : 'good';
            if (side === state.winner && item.score < ARENA_SCORE_RUBRIC.winBase) {
                return {
                    ok: false,
                    error: `席位 ${item.seat} 属于胜方，分数不能低于胜负基础分 ${ARENA_SCORE_RUBRIC.winBase}`
                };
            }
            if (side !== state.winner && item.score > ARENA_SCORE_RUBRIC.winBase) {
                return {
                    ok: false,
                    error: `席位 ${item.seat} 属于负方，分数不能高于胜负基础分 ${ARENA_SCORE_RUBRIC.winBase}`
                };
            }
        }
    }
    const mvp = raw.mvp;
    if (!Number.isInteger(mvp) || mvp < 1 || mvp > ARENA_SEAT_COUNT) return {
        ok: false,
        error: 'mvp 必须是 1–9 的单个席位号'
    };
    const svp = raw.svp;
    if (!Number.isInteger(svp) || svp < 1 || svp > ARENA_SEAT_COUNT) return {
        ok: false,
        error: 'svp 必须是 1–9 的单个席位号'
    };
    if (mvp === svp) return {
        ok: false,
        error: 'MVP 与 SVP 不能是同一个席位：MVP 来自胜方，SVP 来自败方'
    };
    const stateSideOf = (seat)=>{
        if (state === undefined) return null;
        const player = seatPlayer(state, seat);
        return player === undefined ? null : player.role === 'wolf' ? 'wolves' : 'good';
    };
    if (state !== undefined && (state.winner === 'wolves' || state.winner === 'good')) {
        if (stateSideOf(mvp) !== state.winner) return {
            ok: false,
            error: `mvp 席位 ${mvp} 不属于获胜方`
        };
        if (stateSideOf(svp) === state.winner) return {
            ok: false,
            error: `svp 席位 ${svp} 不属于失败方`
        };
    }
    const titles = [];
    if (raw.titles !== undefined && raw.titles !== null) {
        if (!Array.isArray(raw.titles)) return {
            ok: false,
            error: 'titles 必须是数组'
        };
        const seenTitles = new Set();
        for (const entry of raw.titles){
            if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue;
            const title = typeof entry.title === 'string' ? entry.title.trim() : '';
            const definition = ARENA_OPTIONAL_TITLES.find((item)=>item.title === title);
            if (definition === undefined) return {
                ok: false,
                error: `未知的可选称号：${title || '（空）'}`
            };
            if (seenTitles.has(title)) return {
                ok: false,
                error: `可选称号「${title}」一局最多只能颁给 1 人`
            };
            const seat = entry.seat;
            if (!Number.isInteger(seat) || seat < 1 || seat > ARENA_SEAT_COUNT) return {
                ok: false,
                error: `可选称号「${title}」的 seat 必须是 1–9 的席位号`
            };
            if (definition.camp !== 'any' && state !== undefined && stateSideOf(seat) !== definition.camp) {
                const campLabel = definition.camp === 'good' ? '好人' : '狼人';
                return {
                    ok: false,
                    error: `可选称号「${title}」只能颁发给${campLabel}阵营的席位`
                };
            }
            const reason = typeof entry.reason === 'string' ? entry.reason.trim().slice(0, 240) : '';
            titles.push({
                title,
                seat,
                reason
            });
            seenTitles.add(title);
        }
    }
    const loopholes = [];
    if (Array.isArray(raw.loopholes)) {
        for (const entry of raw.loopholes){
            if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue;
            const itemSummary = typeof entry.summary === 'string' ? entry.summary.trim() : '';
            const proposedRule = typeof entry.proposedRule === 'string' ? entry.proposedRule.trim() : '';
            if (itemSummary.length === 0 || proposedRule.length === 0) continue;
            const evidenceSeqs = Array.isArray(entry.evidenceSeqs) ? entry.evidenceSeqs.filter((seq)=>typeof seq === 'number' && Number.isInteger(seq) && seq > 0).slice(0, 20) : [];
            loopholes.push({
                summary: itemSummary.slice(0, 400),
                evidenceSeqs,
                proposedRule: proposedRule.slice(0, 500)
            });
            if (loopholes.length >= 5) break;
        }
    }
    const lessons = [];
    if (Array.isArray(raw.lessons)) {
        for (const entry of raw.lessons){
            if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue;
            const text = typeof entry.text === 'string' ? entry.text.trim() : '';
            if (text.length === 0) continue;
            const rationale = typeof entry.rationale === 'string' ? entry.rationale.trim() : '';
            const sourceSeats = Array.isArray(entry.sourceSeats) ? Array.from(new Set(entry.sourceSeats.filter((seat)=>Number.isInteger(seat) && seat >= 1 && seat <= ARENA_SEAT_COUNT))) : [];
            lessons.push({
                text: text.slice(0, ARENA_LESSON_MAX_CHARS),
                rationale: rationale.slice(0, ARENA_LESSON_RATIONALE_MAX_CHARS),
                sourceSeats
            });
            if (lessons.length >= 4) break;
        }
    }
    return {
        ok: true,
        value: {
            summary,
            scores,
            mvp,
            svp,
            titles,
            loopholes,
            lessons
        }
    };
}
export const ARENA_TIER_MIN_GAMES = 3;
export const ARENA_TIER_THRESHOLDS = [
    {
        tier: 'S',
        min: 8.5
    },
    {
        tier: 'A',
        min: 7.5
    },
    {
        tier: 'B',
        min: 6.5
    },
    {
        tier: 'C',
        min: 5.5
    },
    {
        tier: 'D',
        min: 0
    }
];
export function arenaTierForAverage(averageScore) {
    for (const item of ARENA_TIER_THRESHOLDS){
        if (averageScore >= item.min) return item.tier;
    }
    return 'D';
}
export function summarizeArenaRatings(rows) {
    const titleNames = ARENA_OPTIONAL_TITLES.map((item)=>item.title);
    const groups = new Map();
    const allGames = new Set();
    let totalRatings = 0;
    for (const row of rows){
        if (row === null || typeof row !== 'object') continue;
        const provider = typeof row.provider === 'string' ? row.provider.trim() : '';
        const model = typeof row.model === 'string' ? row.model.trim() : '';
        const reasoningEffort = typeof row.reasoningEffort === 'string' ? row.reasoningEffort.trim() : '';
        const gameId = typeof row.gameId === 'string' ? row.gameId : '';
        const score = Number(row.score);
        if (provider.length === 0 || model.length === 0 || gameId.length === 0 || !Number.isFinite(score)) continue;
        const key = `${provider}/${model}::effort=${reasoningEffort}`;
        let entry = groups.get(key);
        if (entry === undefined) {
            entry = {
                provider,
                model,
                reasoningEffort,
                games: new Set(),
                appearances: 0,
                scoreSum: 0,
                mvp: 0,
                svp: 0,
                titles: Object.fromEntries(titleNames.map((name)=>[
                        name,
                        0
                    ]))
            };
            groups.set(key, entry);
        }
        entry.games.add(gameId);
        entry.appearances += 1;
        entry.scoreSum += score;
        if (row.isMvp === true) entry.mvp += 1;
        if (row.isSvp === true) entry.svp += 1;
        if (Array.isArray(row.titles)) {
            for (const title of new Set(row.titles)){
                if (typeof title === 'string' && Object.hasOwn(entry.titles, title)) entry.titles[title] += 1;
            }
        }
        allGames.add(gameId);
        totalRatings += 1;
    }
    const models = [];
    for (const [key, entry] of groups){
        const averageScore = Math.round(entry.scoreSum / entry.appearances * 100) / 100;
        const games = entry.games.size;
        models.push({
            key,
            provider: entry.provider,
            model: entry.model,
            reasoningEffort: entry.reasoningEffort,
            games,
            appearances: entry.appearances,
            averageScore,
            mvp: entry.mvp,
            svp: entry.svp,
            titles: entry.titles,
            titleTotal: Object.values(entry.titles).reduce((sum, count)=>sum + count, 0),
            tier: games >= ARENA_TIER_MIN_GAMES ? arenaTierForAverage(averageScore) : null
        });
    }
    models.sort((left, right)=>right.averageScore - left.averageScore || right.games - left.games || right.appearances - left.appearances || left.key.localeCompare(right.key));
    return {
        totalGames: allGames.size,
        totalRatings,
        totalModels: models.length,
        qualifiedModels: models.filter((item)=>item.tier !== null).length,
        tierMinGames: ARENA_TIER_MIN_GAMES,
        models
    };
}
