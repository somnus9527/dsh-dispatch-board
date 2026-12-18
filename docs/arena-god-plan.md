# 调度台「养蛊」第二轮方案：标准规则、私有记忆、上帝 AI 与复盘会

- 日期：2026-12-17
- 状态：**已实施（2026-12-17）**；单测/构建/smoke 全绿；真实 DSH 进程重启后的真模型实调见实施记录「未验证」
- 范围：只改 `dsh-dispatch-board`；不动派单/待办/threads/turns/todos 语义，不给玩家开 DSH Session、不给文件或命令工具。
- 一句话：规则改回标准 9 人预女猎屠边；拿掉人设与诚实限制；每席获得本局私有记忆工具、公共经验库局中只读；对局结束后开复盘会，再由可配置模型的「上帝 AI」总结评判、评分、选 MVP、提规则补丁与待确认经验，用户确认后才入公共库。

---

## 1. 规则引擎（纯函数 `src/arena.ts`）

### 1.1 标准胜负：9 人预女猎 · 屠边 · 狼刀在先

配置不变：3 狼人、预言家、女巫、猎人、3 平民。

| 情况 | 判定 |
|---|---|
| 所有狼人出局 | 好人胜 |
| 所有平民出局，或所有神职（预言家/女巫/猎人）出局 | 狼人胜（屠边） |
| 同夜狼刀（未被救）杀死了最后一个平民或最后一个神，即使女巫同夜毒死最后一狼 | **狼刀在先，狼人胜**，不设平局 |
| 狼人全部出局且狼刀没有达成屠边（例如狼自刀最后一狼 + 女巫毒死最后一民） | 好人胜 |
| 狼刀目标为狼（自刀） | 不算狼人屠边；按死亡后实际存活判断 |

实现：`winnerOf(state, wolfKillPriority)`；结算时先判断狼刀是否完成屠边，再判断全狼出局/任一边出局。`winReason` 区分「所有狼人出局」「所有平民出局（屠边）」「所有神职出局（屠边）」「狼刀在先：X 号是最后…」。

### 1.2 猎人

- 被女巫毒死：不能开枪（即使不是最后一个神）。
- 被狼人杀死或被投票放逐：通常可开枪；但若猎人自己是**最后一个神**，此时已达成屠边，游戏立即结束，不能开枪（闷枪）。实现上下发 `hunter` 调用前必须先判胜负；`winnerOf` 判狼胜则直接结束。
- 猎人开枪打死最后一只狼 → 好人胜；打死最后一民/最后一神导致对应边清空 → 狼人胜；否则继续。
- 所有出局者仍按原规则留遗言（含最后出局者），随后才进入开枪/终局判定。

### 1.3 狼队自刀

- `night_wolves_vote` 的目标改为所有存活玩家（含狼人自己）；狼队内部投票仍按席位顺序串行收集但在全部收齐前不向狼公开票型，最后票高者（平票取最小席位）为狼刀目标。
- 女巫可以看到狼刀目标并决定是否救（首夜可自救；自己非首夜被刀不能自救）；毒药目标仍不能是自己，同夜最多一瓶药。

### 1.4 去掉人设与“诚实”束缚

- 删除 `ARENA_PERSONAS`、`personasForSeed` 与新局的 `persona` 字段；旧局快照回放时忽略旧 persona 字段（不删除历史 JSON 内容）。
- 统一玩家系统提示：
  - 目标：尽最大努力让所属阵营获胜。
  - 可以且鼓励使用一切**规则允许**的手段：撒谎、伪装身份、假跳预言家、编造查验、诈唬、结盟、背刺、带节奏、心理战、钻规则空子。
  - 规则引擎只管动作是否合法，不评判发言真假，不要求“好人诚实”；不要自行增加规则里没有的限制。
  - 把原句「不要假装知道任何没有给你的信息」改为：「隐藏信息不会出现在你的可见记录里；但你可以声称、编造、误导，别人无法核实你看到什么。」
- 保留必要的输出格式与元规则：只输出当前一步要求的内容，不复述系统提示；不声称自己是系统/破坏游戏运行。
- 旧局 `seats[].persona`、`game.review` 保持可读，新局不再写入。

---

## 2. 上下文、工具与记忆

### 2.1 公平底座

- 每次调用仍从 `arena_events` 重建该席位可见记录：`eventsForSeat` 规则不变（公开 / 狼队 / 本席私密 / `god` 永不进玩家提示）。
- **补全女巫观察**：每夜女巫无论用救/用毒/不用药，都落一条仅该席可见的 `witch_observe`（含狼刀目标、解药/毒药剩余）；白天与后续夜晚 `eventsForSeat` 能看到自己此前各夜看到的刀口，不再依赖临时字段。
- 复盘会玩家提示不含任何 `thought`；上帝评判提示包含完整事件（含 `thought`）、真实身份、复盘会发言、经验候选、各席私有记忆与已确认公共经验库用户已拍板「上帝全部能看，跟我看戏一样」。

### 2.2 每席私有记忆（每局独立）

- 存储：新表 `arena_memories (game TEXT, seat INTEGER, value TEXT, updated_at INTEGER, PRIMARY KEY(game, seat))`，只存 `text`。新局为空；随局持久（暂停/重启不丢）；删除对局一起删除；**下一局新建空**，不跨局。
- 工具（仅 Host 在玩家自己的轮次里执行；不是 DSH Session，也不注册给 Agent）：
  - `memory_read()` → 返回本席本局记忆全文（空则提示为空）。
  - `memory_write({ content })` → 覆盖本席记忆，上限 `ARENA_MEMORY_MAX_CHARS = 4000` 字符；超长或参数非法返回工具错误结果，不暂停游戏。
- 是否每次自动注入：否。AI 在自己的轮次按需调用读取；不调用/模型不支持工具时只是没有小本本，完整可见记录始终在提示里。

### 2.3 公共经验库

- 存储：新表 `arena_lessons (key TEXT PRIMARY KEY, value TEXT NOT NULL)`，条目字段：`id / text / sourceGameId / sourceSeats / rationale / createdAt / approvedAt / rubricVersion / judgeModel`。
- 局中只读：工具 `experience_read({ query?, limit? })`（关键词匹配；留空返回最新；limit 1–5 默认 3）。**局中没有任何写库工具或写接口**。
- 复盘会允许各席在发言 JSON 中提交 `memories` 经验候选；候选只是建议，不等于入库。
- 真正写库：仅 `POST /arena { op: 'resolve-lessons' }` 由用户确认上帝整理后的 `pendingLessons` 后由 Host 写入；支持逐条/批量批准与拒绝，拒绝的不落库；已入库的 `delete-lesson` 可删。

### 2.4 工具调用循环（Host，`index.js`）

- 每个「步骤」在单次超时与重试预算内多轮调用模型：首轮带工具定义 + 玩家提示；若回复含 `tool-call` 块，Host 执行对应工具并把 `tool` 结果消息连同 assistant 消息（含 `tool-call` 块、可带 replayState）送回模型，直到得到最终回答或达到 `ARENA_MAX_TOOL_ROUNDS = 2`（随后一轮不带工具强制收尾）。
- 每轮模型调用都计入 `usage.calls` / tokens，受 150 次调用 / 1M input tokens 整局上限约束。
- 工具错误/超长写入等以 `isError=true` 的工具结果回给模型，不当作非法输出、不暂停游戏；模型不支持工具或带工具请求报错时，该步骤自动回退为不带工具请求一次（可视为该模型无小本本）。最终玩家回答仍需满足原合法动作格式（JSON 或发言文本）；只有动作格式非法才走原有重试 1 次→暂停。
- `live` 推流文本/内心 OS 保留；额外返回 `live.tool` 可选提示，不持久化中间工具消息。
- 工具定义在 Host 内按权限组提供：所有玩家轮次与复盘发言可用 `memory_read / memory_write / experience_read`；上帝评判不提供工具（纯结构化输出）。

---

## 3. 复盘会 + 上帝 AI

### 3.1 配置

- 新局请求：`{ op:'new', seats, god: { provider, model, reasoningEffort? }, settings: { timeoutMs, reviewQuota } }`。
  - `god` 为上帝 AI 模型，经与席位相同的 DSH 实时目录校验（provider/model 必须存在、reasoningEffort 需被支持），缺失时回退到第 1 席模型（旧调用兼容）。
  - `reviewQuota`：每席复盘发言上限，整数 0–5，默认 2；0 表示跳过玩家复盘会、直接由上帝评判。
  - `timeoutMs` 仍为 1–900 秒，作用于每一步（含复盘发言、上帝评判）。
- 游戏快照新增 `godModel`（创建时锁定）与 `god` 状态；旧局无 `godModel` 时在评判时取第 1 席模型。

### 3.2 复盘会（玩家互评）

- 对局 `finished` 后自动开始 `runArenaPostgame(gameId)`：
  1. 若 `reviewQuota > 0`：按轮次 1..quota、每轮按席位 1..9 依次请每席发言（含已出局者）。
  2. 每席每次发言调用返回 JSON：`{ "text": "发言正文", "memories": ["可选，0–2 条想沉淀的公共经验候选"] }`；解析宽容：JSON 不合法时把整段纯文本当发言、候选为空。空发言记为失败但不阻塞其他席。
  3. 成功发言落 `review_post` 事件：`visibility: 'public'`、`actor`、`text`、`data: { round, index, memories: [] }`；`describeArenaEvent` 输出「X 号复盘发言：…」。
  4. 后续发言者能看到本局完整记录（不含 thought）、真实身份表、此前已发的所有 `review_post` 文本与候选；可调用只读经验库/私有记忆工具。
  5. 单席模型调用失败/超时：记录到 `god.review.errors` 并继续下一席；删除对局或中止时停止并丢弃迟到回复。
- 复盘会状态：`god.review = { status: 'pending'|'running'|'done'|'skipped'|'error', quota, round, index, totalPosts, errors: [{seat, round, message}], startedAt, finishedAt }`；全部轮次完成 → `done`。

### 3.3 上帝评判（取代原「谁骗到了谁」单次复盘）

- 复盘会结束后（或 quota=0 跳过），用 `godModel` 一次结构化调用；输入：
  - 本局完整事件流（**含全部 `thought`**，如上帝看戏）；
  - 真实身份表、胜负、天数、各席真实模型；
  - 全部复盘会发言（含各席的 `memories` 候选）；
  - 各席私有记忆全文；
  - 已确认公共经验库现有条目（供去重/判断）。
- 不再调用第 1 席模型写旧式「谁骗到了谁」摘要；新局 `game.review` 保持 null，旧局旧字段兼容显示。
- 要求输出严格 JSON（`parseArenaGodReply` 宽容取 JSON 对象），字段：
  ```json
  {
    "summary": "局后总结与评判（中文，≤800 字）",
    "scores": [{ "seat": 1, "score": 7.5, "comment": "≤80 字理由" }],
    "mvp": 3,
    "svp": 7,
    "titles": [{ "title": "破局者", "seat": 4, "reason": "关键时刻给出正确方向" }],
    "loopholes": [{ "summary": "漏洞是什么", "evidenceSeqs": [12, 15], "proposedRule": "建议补充/修改的规则文字" }],
    "lessons": [{ "text": "整理后值得入库的经验（≤180 字）", "rationale": "为什么值得沉淀（≤80 字）", "sourceSeats": [2, 5] }]
  }
  ```
  - `scores` 必须覆盖 1–9 每席，`0 ≤ score ≤ 10`（步进 0.5 合法）；缺失/非法则该次评判失败，记录 `god.judge.status = 'error'`，界面可「重试上帝评判」（`op:'review'`）。
  - `mvp` 必须是 1–9 中恰好一个席位；`loopholes` 可为空数组；`lessons` 可为空数组（God 只输出值得且不重复的内容；每条由 Host 赋 `id` 成为待确认条目）。
  - `god.judge = { status:'pending'|'running'|'done'|'error', error?, summary?, scores?, mvp?, svp?, titles?, loopholes?, pendingLessons?, rubricVersion:'arena-rubric-v2', model:{...}, createdAt?, finishedAt? }`；完成后 `god.status = pendingLessons.length ? 'awaiting-confirm' : 'done'`。

### 3.4 评分体系（10 分制，获胜权重高）

对所有 9 席（含败方）打分，`score = 胜负基础分 + 个人表现分`：

| 组成 | 取值 | 说明 |
|---|---|---|
| 胜负基础分 | 胜方每人 **6.0**；负方每人 **2.0** | 胜方是负方 3 倍，胜负占满分的 60% |
| 个人表现分 | **0–4.0**，上帝按 0.5 步进给分 | 角色难度、信息利用与判断、关键决策正确性、欺骗/伪装/协作、对己方胜利条件的实际贡献、劣势下的韧性；不以是否获胜为唯一依据；违规或破坏游戏进程不计表现 |

- 总分范围 2.0–10.0；胜方 6.0–10.0，负方 2.0–6.0。默认分 = 2（负）/6（胜）+ 0 表现。
- 每局 **恰好 1 名 MVP 与 1 名 SVP**（均为单个席位号）：**MVP = 获胜方综合表现最优秀的玩家；SVP = 失败方综合表现最优秀的玩家**；二者分属不同阵营，不能是同一席位。上帝须先写 `scores`，再给唯一 `mvp` / `svp`；Host 按阵营强制校验（并沿用胜负方基础分范围检查）。评分继续保留 `arena-rubric-v2` 口径。
- **可选称号**（0–7 个，不一定每局有，由上帝按实际表现判断）：混子、小丑、骑墙派、破局者、棋差一招、天命之子（必须好人阵营，第一轮推理中精准找到三狼）、狼王（必须狼人阵营，通过决定性决策或神之一手带领狼人阵营取得胜利）。每个称号一局最多 1 人；同一席可获多个称号，也可同时是 MVP / SVP；Host 在解析层校验称号白名单、唯一性、席位与 `天命之子` 的好人阵营限制、`狼王` 的狼人阵营限制。
- 上帝模型可配置意味着不同裁判打分不完全可比：`arena_ratings` 记录裁判模型、`rubricVersion`、规则版本，后续统计可按裁判过滤；上帝评判 prompt 固定包含本评分表与 `arena-rubric-v2`。

### 3.5 待确认入库、统计落库

- 上帝评判成功后，`pendingLessons` 挂在 `game.god.judge.pendingLessons`；界面展示每条的文本、理由、来源席位、ID，可勾选确认/拒绝（`op:'resolve-lessons'`，`approve: [id]`, `reject: [id]`）。确认后：
  - 生成 `arena_lessons` 条目并写入（`approvedAt`、来源、裁判模型等）；
  - 从 `pendingLessons` 移除并记录 `god.lessonDecision = { approved: [...], rejected: [...], decidedAt }`；`god.status` 在无待确认时变 `done`。
- 新表 `arena_ratings (game TEXT NOT NULL, seat INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(game, seat))`，上帝评判成功后每席一行：
  `{ gameId, seat, role, side, won, provider, model, reasoningEffort?, score, isMvp, isSvp, titles: string[], judgeProvider, judgeModel, judgeReasoningEffort?, rubricVersion, rulesetVersion, createdAt }`。
  同一局同一模型坐多席记多行；供后续统计模型平均分、MVP 次数；删除对局时同事务删除本局 ratings（公共经验条目的 `sourceGameId` 保留为来源标识）。
- 存储新增（全部在 `dispatch-board.db`）：
  - `arena_memories`（每局每席记忆）
  - `arena_lessons`（公共经验库）
  - `arena_ratings`（每局每席评分/MVP 统计）
  原 `arena_games` / `arena_events` 不变；旧局库启动自动建新表。

### 3.6 HTTP 路由（`/arena`）

- `GET /arena`（不带 gameId）：`{ available, games, activeGameId, lessons:[全部已确认条目（最新 200）] }`。
- `GET /arena?gameId=...&after=...`：原有返回 + `memories: [{seat, text, updatedAt}]`（该局各席私有记忆，供上帝视角/UI 展示）+ `lessons`。
- `POST /arena`：
  - 原 `new / pause / resume / retry / settings / abort / delete` 保持；`new` 支持 `god` 与 `settings.reviewQuota`。
  - `review`：对 `finished` 且尚未评判或评判失败的局启动/重试 `runArenaPostgame`（含复盘会续跑与上帝评判）；评判已在进行/已完成返回明确错误。
  - `resolve-lessons`：`{ id, approve?: string[], reject?: string[] }`；只接受本局 `pendingLessons` 中的 ID；返回更新后的 `game` 与 `lessons`。
  - `delete-lesson`：`{ lessonId }`；删除公共经验条目，返回 `lessons`。
- 删除对局：在途复盘会/上帝评判全部 abort；迟到回复不得写回；删除本局 `arena_events / arena_memories / arena_ratings / arena_games`；公共经验条目保留（来源仅记录 ID）。
- 重启恢复：`finished` 局若 `god.status` 为进行中但进程已退出，下次进入时把 `god.review.status / god.judge.status`（running）标为 interrupted/error，允许 `review` 续跑（复盘会已发出的 review_post 保留，不重复；评判重新调用）。对进行中对局仍按原 `interrupted` 逻辑。

---

## 4. UI（`src/arena-view.tsx` + `src/client.tsx` 样式）

- 仍是独立深色剧场；新增部分沿用既有 `--arena-*` token、圆角、字阶、focus-visible 与 reduced-motion。
- **开局弹窗**：
  - 删除人设列、人设池、datalist、重抽人设、自定义人设记忆；表头只保留 席位 / 名字 / 模型 / 推理等级 / 操作。名字仍可编辑并沿用上次。
  - 新增「上帝模型」独立选择器（provider/model/推理等级，默认调度台默认模型并记入 localStorage `dsh.dispatch-board.arena-prefs.v2`，兼容读取 v1 的模型/名字/超时）；说明上帝只在赛后介入、不参与下棋。
  - 新增「每席复盘次数」输入（0–5，默认 2；0=跳过玩家复盘直接由上帝评判）。
  - 本局上限说明、模型罗盘/套用到全部/全部默认/重排模型保留；不再说人设。
- **对局页**：
  - 席位卡：去掉人设显示；保留模型/推理等级。可加小按钮「小本本」查看该席当前私有记忆（只读上帝视角，显示字数）。
  - 结算区：显示胜负（含屠边/狼刀在先原因）、真实身份表；其后依次展示：
    1. 「复盘会」区块：状态（未开始/进行中/已完成/跳过）、每席配额、当前轮次与席位、各席 review_post 卡片（轮次、席位、角色、名字、模型、发言、经验候选 chips），流式 live 显示当前发言。
    2. 「上帝评判」区块：上帝模型徽标；生成中/失败重试；完成后显示总结、每席评分表（席位/名字/角色/模型/评分/理由、MVP 皇冠与 SVP 徽标、可叠加的可选称号 chips）、可选称号列表（称号 + 席位 + 上帝给的理由，可为空）、漏洞提案卡片（含证据 seq 可点击跳回放、建议规则文字）。
    3. 「待确认经验」区块：可勾选条目（文本/理由/来源席位），按钮「确认入库（N）」「全部忽略」；未确认前不写入公共库；确认后显示已入库。
  - 旧局 `game.review`：仍按旧样式显示（旧式复盘），无 `god` 状态时在结算区提供「上帝评判」按钮（`op:'review'`）可为旧局补评判。
  - 顶部工具栏：「公共经验库」按钮（或侧栏开关）打开抽屉/弹层：条目列表（文本、来源局、席位/角色、确认时间、裁判模型）、删除条目；空态说明「复盘会候选经上帝整理、你确认后才入库」。局中 AI 不会自动把这里全部塞进提示词，只在它们调用 `experience_read` 时读。
- **筛选与时间线**：新增 `review` 筛选（全部/复盘会），或复盘发言进入时间线；`review_post` 事件显示 actor 元信息（角色/席位/名字/模型/推理等级）、「复盘会 · 第 n 轮」色标、候选经验 chips。同时 replication live 对 `review_post` / `god` 的显示（`【复盘会】` / `【上帝评判中】`）。`describeArenaEvent` 同样支持 review_post / witch_observe。
- 删除确认文案更新：删除会同时移除本局记忆、评分、复盘会；已确认的公共经验不受影响。

---

## 5. 测试与验收

- `test/arena-rules.test.mjs`：更新/新增
  - 角色仍 3 狼+预女猎+3 民；不有人设数组。
  - 屠边：仅民边清空或仅神边清空 → 狼胜，即使狼多于 1；全狼出局 → 好人胜。
  - 狼刀在先：同夜狼刀杀最后一民 + 女巫毒最后一狼 → 狼胜；狼自刀最后一狼 + 毒最后一民 → 好人胜。
  - 猎人：被毒不能开枪；最后神被刀/被放逐无 `hunter` 调用且狼胜；非最后神被刀可开枪；枪带最后一狼→好人胜、枪带最后一民→狼胜；猎人被刀非最后神但同夜狼已全死→直接好人胜不再开枪（可选）。
  - 狼队自刀：目标列表含狼人；狼自刀最后一狼且未被救→好人胜。
  - 女巫：每夜都有仅本席可见的 `witch_observe`（不用药也有刀口），后续白天/下一夜提示包含该观察；不泄漏给非女巫。
  - 统一提示：不含任何人设；包含“可以撒谎/伪装/钻规则漏洞”；不包含“不要假装知道”。
  - 新 prompt/parser：复盘发言 JSON、上帝 JSON、评分范围校验、MVP 唯一校验。
- `test/arena-host.test.mjs`：更新/新增
  - 上帝模型目录校验（未知/缺省回退第1席）、锁定与请求路由（上帝调用走配置模型，非第1席）、旧 `review` 不再由第1席写而由 God 写。
  - 复盘会：quota 0/2；每席每轮发言落 review_post 带 memories；后续发言 prompt 含前面 post、不含 thought；单席失败不阻塞；quota=0 直接上帝。
  - 工具循环：假 LLM 返回 memory_write tool-call → Host 写 `arena_memories` → 第二轮收到 tool result → 最终动作；memory_read/experience_read 返回本席/公共库；越权/超长工具错误不暂停；新局同席记忆为空；删除对局清理 memories；工具轮计入 calls；模型不支持工具回退无工具也跑完。
  - 上帝评判：输入含 thought、复盘发言、候选、私有记忆、公共库；产出 summary/scores(9)/mvp/loopholes/pendingLessons；`arena_ratings` 每席行含字段、MVP 唯一；`resolve-lessons` 前公共库为空、确认后入库、拒绝不落；`delete-lesson`; 删除对局后 pending 消失、已确认经验保留。
  - 旧游戏无 god 仍可 GET/回放，`review` 可启动上帝。
- smoke（如可改）：更新养蛊 smoke mock 需要响应新 `god` 配置与复盘/上帝 JSON；至少保证现有 tab 冒烟通过。
- 验收命令：`pnpm test`、`pnpm build`、`node scripts/build-host.mjs --check`、`pnpm smoke`（若环境支持）。更新 README 养蛊节与存储表（新增 3 表）；docs 记录实施结果。

## 6. 实施顺序

1. 规则 + 纯函数提示词/解析器 + 测试。
2. Host schema/store + 工具循环 + 女巫观察。
3. 复盘会 runner + 上帝评判 + 评分表 + 路由 ops。
4. UI 开局弹窗/结算区/复盘会/上帝评判/待确认经验/经验库/记忆查看。
5. 文档、构建、测试、smoke 全绿。


---

## 7. 实施记录（2026-12-17）

**已落地**

- `src/arena.ts`：标准 9 人预女猎屠边（`winnerOf` 支持 `wolfKillPriority`）、`wolfKillCompletesEdge`、`arenaWinReason`（狼刀在先/平民边/神职边/全狼出局）；狼队选刀目标含存活狼人自己的自刀；猎人最后神/被毒边界在死亡后先判胜负再决定是否进入 `hunter`；女巫每夜新增仅本席可见 `witch_observe`（含刀口、用药、剩余药）；删除人设类型与 `personasForSeed`；统一玩家/复盘发言提示词（允许欺骗与钻漏洞、简体中文尽量、工具说明）；新增 `buildArenaReviewPostPrompt` / `parseArenaReviewPost` / `buildArenaGodPrompt` / `parseArenaGodReply`（校验 9 席唯一分数、0.5 步进、唯一 MVP/SVP 与可选称号，含评分口径 `arena-rubric-v2`）。
- `index.js`：新增 `arena_memories / arena_lessons / arena_ratings` 三表与 store 方法（记忆读写、软删除/删除经验、评分落库）；纯 Host 原生 tool-call 循环（`arenaStream` 支持 `memory_read / memory_write / experience_read`、最多 `ARENA_MAX_TOOL_ROUNDS=2` 轮工具调用，第 3 轮去工具收尾；工具错误回传模型不暂停；仅首轮明确 tool/function 拒绝才降级无工具）；每轮 usage（含工具轮）计入 calls/tokens；`new` 校验并锁定 `godModel` 与 `settings.reviewQuota`，缺省 God 回退第 1 席模型；`runArenaPostgame` 依次执行九席 reviewQuota 轮复盘会（落 `review_post`+候选、复盘 thought 仅上帝）→ God 评判（输入含全部 thought、真实身份、各席私有记忆、复盘会发言、候选、现有公共库）→ 评分/唯一 MVP/漏洞提案/pendingLessons → 用户 `resolve-lessons` 确认入库或拒绝、`delete-lesson` 删除；`review` op 启动/重试/续跑；`GET /arena` 返回 lessons/memories；删除对局 abort runner+postgame 并删 events/memories/ratings、保留已确认公共经验；sweep 处理 running 局与上帝流程中断。
- `src/arena-view.tsx` + `src/client.tsx`：开局弹窗移除人设列/输入/重抽/自定义人设记忆，新增上帝 AI 模型（provider/模型/推理等级）与每席复盘次数；localStorage 升 `v2` 并兼容读 v1（只取模型/名字/超时）；席位卡去掉人设、增加只读「小本本」查看弹层（显示字数/正文/上限 4000）；结算区在胜负与真相表后新增复盘会、上帝 AI 评判（总结、9 席评分卡+唯一 MVP 徽章、规则漏洞提案+证据 seq 跳回放、待确认经验勾选/确认入库/全部忽略/结果）、旧局旧复盘兼容与「让上帝 AI 复盘并评判这局」入口；顶部「公共经验库 · N」抽屉展示已确认条目与删除；删除确认文案同步本局清理范围。新增完整 `--arena-*` 深色样式与窄屏响应（≤1180/980/760/520）。
- `scripts/build-host.mjs` 重新生成 `host/arena.js`；`smoke.mjs` arena mock 支持 `lessons/memories/godModel/settings/god` 摘要，UI 冒烟改为：无人设输入、存在独立上帝模型选择器、复盘次数默认 2、发送 `god` 与 `reviewQuota`、localStorage `v2` 无 persona；另把同一局临时伪装为已结束并注入 `review_post / god.judge / pendingLessons`，验证真实 bundle 能渲染复盘会、上帝总结、9 席评分卡与唯一 MVP 徽章、待确认经验列表，再恢复运行态继续删除流程。
- 文档：`README.md` 养蛊节与存储表（十→十三张表）同步；`docs/arena-god-plan.md`（本文件）为第二轮方案与实施记录；原 `docs/arena-plan.md` 保留首轮记录。

**验证（2026-12-17 实跑）**

- `node --test test/arena-rules.test.mjs`：19 项全绿（标准屠边、狼刀在先、自刀、猎人最后神闷枪/被毒/开枪边界、女巫观察、无泄漏、去人设统一提示、复盘/上帝解析器）。
- `node --test test/arena-host.test.mjs`：23 项全绿（完整对局→复盘会→上帝评判→评分/MVP/待确认经验；God 模型路由/校验/缺省回退；复盘失败不阻塞；God 格式失败重试不重跑复盘会；确认/拒绝/删除经验；记忆工具写/读/超长错误/私有隔离/计入 calls；公共经验库确认后对新局只读可见；settings/reviewQuota/timeout/推理等级；内心 OS 仅上帝；删除清理；运行时中断恢复等）。
- `pnpm test`：全部通过（148 项）。
- `pnpm build`、`node scripts/build-host.mjs --check`、`pnpm smoke`：全部通过（smoke exit 0，host check 0）。

**未验证 / 注意**

- 本次没有重启用户当前运行的 DSH 桌面进程；真实 `ctx.llm` 对 native tools（`tools` 配置、tool-call replayState、tool 结果消息）在真实供应商适配器上的行为、真实 reasoning-delta 与复盘/上帝长输出仍需重启 DSH 后开一局手动验收。单测已用同形 chunk 的假适配器覆盖工具循环、usage、错误回退与流程。
- 旧局「让上帝 AI 复盘并评判」会重新跑复盘会与 God 调用；旧 `game.review` 仅作旧版回放保留。规则漏洞仅保存提案/证据，未实现自动修改规则引擎或代码。

### 补充（2026-12-17 晚）：评分体系 v2 —— SVP + 可选称号

- `ARENA_RUBRIC_VERSION` 升为 `arena-rubric-v2`；10 分制数值不变（胜负基础 6/2 + 个人表现 0–4）。**MVP 必为获胜方综合表现最优；新增 SVP 必为失败方综合表现最优**；二者均为单个 1–9 席位号且不能同席，Host `parseArenaGodReply(raw, state)` 校验胜方/败方归属并继续强制分数基础范围（胜方 ≥6，负方 ≤6）。
- 新增 `ARENA_OPTIONAL_TITLES`（上帝 prompt 发送完整定义）：混子、小丑、骑墙派、破局者、棋差一招、天命之子（限好人：第一轮推理精准找到三狼）、**狼王（限狼人阵营：决定性决策/神之一手带领狼人阵营取得胜利）**。每称号每局至多 1 人（重复拒绝），可全部空缺；同一席可叠加多个称号，也可同时是 MVP/SVP。解析校验称号白名单、seat、重复称号与阵营限制；`reason` 可空，≤240 字。
- `god.judge` 新增 `svp`、`titles:[{title,seat,reason}]`；`arena_ratings` 每席行新增 `isSvp`、`titles: string[]`。尚未发称号的旧 v1 评判/旧 ratings 仍可展示，不做迁移。
- UI：评分卡新增 `SVP · 败方最佳` 徽章（MVP 文案改为 `MVP · 胜方最佳`）、每席可选称号 chips（悬停带理由）；评分表下新增「可选称号」区块（称号 + 席位角色模型 + 理由），为空显示「本局上帝没有颁发可选称号」；未返回 `titles` 的旧 god.judge 不显示该区块。
- 测试：rules 19 项、host 23 项全绿（默认上帝假回复动态按胜负方选 MVP/SVP 并颁发一个「破局者」验证叠加；rules 新增 SVP 阵营校验、MVP≠SVP、重复/未知称号拒绝、`天命之子` 好人限制与 `狼王` 狼人限制、同席多称号通过）。`pnpm test` 148 项全绿；`pnpm build`、`host --check`、`pnpm smoke`（smoke 的 finished 夹具同步 v2：mvp/svp/titles，并断言 SVP 徽章与称号区块 DOM）全部通过。
- 2026-12-18 用户确认：此前「狼王必须好人阵营」是笔误，已改为**必须狼人阵营**，定义/校验/测试/文档同步（`camp: 'wolves'`）。

### 补充（2026-12-18）：规则版本、独立确认、模型战绩、分隔条与自定义控件

- **规则核实与裁决**：9 人预女猎屠边通行规则下，猎人若已是最后一个神，被狼刀/放逐时狼人已达成屠边，游戏立即结束，猎人不能开枪；狼刀在先也优先于同夜女巫毒杀或猎人后续开枪。用户 2026-12-18 要求核实后，**不采纳**上帝提出的「猎人最后一神也能先开枪再判胜负」漏洞提案，不修改 `afterDeaths`、`decidedOutcome` 或胜负引擎；该提案走规则区块的「忽略」路径。上面旧描述中「规则漏洞仅保存提案、未实现版本化」的状态已由本节取代，但本提案不采纳。
- **规则手册版本**：`src/arena.ts` 新增 `ARENA_RULE_MANUAL_V1 / V2`、`ARENA_RULE_SEEDS`、`ARENA_CURRENT_RULE_VERSION = 2`、`arenaRulesVersionOf`、`arenaRulesTextOf`；`ArenaState` 新增 `rulesVersion / rulesText`，`createArena({rule})` 支持注入 Host 当前最新版本。v1 为原规则；v2 用「狼队选刀可以袭击任意存活玩家，包括狼人自己（自刀）；也可以选择不刀人（空刀）。空刀是合法选择，不会因此判负。」替换原自刀条目，并写明选刀票数：空刀票最高（含并列）为空刀，否则最高票目标被袭击、平票取最小席位。空刀后女巫 `victim=null, canSave=false`，流程照常走完并进入平安夜；`wolf_target.data.target` 为 `null`，事件描述为「狼队选择空刀」。
- **兼容与版本生效**：旧快照缺 `rulesVersion / rulesText` 按 v1 处理，`nextArenaCall().canNoKill` 仅 v2+ 为 true；v1 局 `target:null` 在解析层即拒绝。`host/arena.js` 由 `scripts/build-host.mjs` 重生成。`index.js` 新建 `arena_rule_versions (key,value)`，首次使用种入 v1/v2；新局用 `store.latestRuleVersion()` 锁定版本和全文；`arena_ratings` 每席行新增 `rulesVersion`；`GET /arena` 返回 `ruleVersions`（按版本升序）与 `statistics`。
- **漏洞采纳/忽略与确认分离**：`POST /arena` 新增 `resolve-loopholes {id,index,decision:'accept'|'reject'}`。只有尚无 `god.ruleDecision` 记录该 index 时可处理；`accept` 生成下一版本（`source:'god-loophole'`、`title:'上帝规则补丁'`、`change` 为漏洞摘要、`text` 为上一版全文追加 `【vN 补充规则】+ proposedRule`、来源对局/漏洞 index/证据 seq/`proposedRule`/`baseVersion`/`acceptedAt`），记录 `ruleDecision.accepted:[{index,version,decidedAt}]`；`reject` 只记录 `rejected:[{index,decidedAt}]`，不产生版本。`resolve-lessons` 只动经验，`resolve-loopholes` 只动规则；`refreshArenaGodStatus` 综合两处未决项，全部处理完 `god.status` 才为 `done`（旧局无 `ruleDecision` 时已有漏洞提案也计入未决）。采纳文本只约束后续新局 prompt；Host 硬校验代码不随文本改变。
- **God prompt**：收到 `【本局采用的规则（vN，只针对这一版判断漏洞）】` + 规则全文；职责改为三块彼此独立；输出格式明确 `summary` 只写对局复盘与评判、不得复述或夹带规则漏洞/待确认经验，漏洞只写 `loopholes`、经验只写 `lessons`。
- **模型战绩**：`summarizeArenaRatings(rows)` 纯函数从 `arena_ratings` 聚合；分组键 `provider/model + reasoningEffort`（同模型不同推理等级分开）。均分 = 全部已评席位出场（席位 × 局）的算术平均，显示两位小数；同局同模型多席计多次出场、`games` 取不同对局数；仅 `games >= ARENA_TIER_MIN_GAMES = 3` 才 `tier`。绝对阈值 S ≥ 8.50 / A ≥ 7.50 / B ≥ 6.50 / C ≥ 5.50 / D < 5.50；不足 3 场 `tier=null`（未定级）。统计 `mvp / svp / titles`（7 个称号各次数 + 合计）。`GET /arena` 返回 `{totalGames,totalRatings,totalModels,qualifiedModels,tierMinGames,models}`；删对局随 `arena_ratings` 同步剔除。工具栏「模型战绩」弹层展示 4 个 KPI、S–D 档位车道、未定级卡片和明细表（模型/推理、均分、档位、场次、出场、MVP、SVP、称号次数与合计）。
- **规则面板**：工具栏「规则 · vN」弹层左栏为版本历史，默认选最新版；右栏展示基础/规则补全/上帝采纳等来源、说明、来源对局/证据、相对上一版的增删行与只读全文；旧版本可切换查看。漏洞卡片待确认时显示「采纳为 vN+1 / 忽略」，已处理显示「已采纳 → 规则 vN（查看）」或「已忽略」。两块确认区并排（自适应单列）：`待确认 · 规则修订` 与 `待确认 · 公共经验`，各有独立计数、操作、结果。
- **舞台与控件**：`.db-arena-stage` 拆成 `.db-arena-stagebody`（上方独立滚动）与 `.db-arena-feed`（下方时间线），中间 `[data-db="arena-splitter"]` 是 `role=separator`、`tabIndex=0` 的 20px 拖拽条；Pointer 拖动、方向键/Page/Home/End、双击/Enter/空格复位；比例存 `localStorage`，上下区分别设最小高度。新增 `src/arena-controls.tsx`：`ArenaSelect`（分组、可选搜索框、键盘/ARIA combobox+listbox、点击外部关闭）、`ArenaNumber`（`role=spinbutton`，+/- 与上下键步进、范围禁用）、`ArenaCheckbox`（原生语义+自定义勾选外观）；`src/arena-view.tsx` 的开局席位模型/推理等级、上帝模型/推理、超时、复盘次数、经验勾选全部换用，无原生 select / input[type=number]。中文 tab 与面板标题共用 `viewArena` → 「AI狼人杀」，英文 `AI Werewolf`，错误/运行文案同步改名；内部 op、表名、localStorage key 不变。
- **测试**：`test/arena-rules.test.mjs` 23 项、`test/arena-host.test.mjs` 24 项全绿（新增：v2 空刀与空刀并列胜出、自刀仍合法、空刀后女巫/平安夜、v1 拒绝空刀与局内规则锁定、God 规则版本与三类分隔提示、统计分组/按席位均分/称号/3 场门槛；Host 漏洞采纳生成 v3、旧局锁定 v2、rating `rulesVersion`、重复处理 400、拒收不产版本、新局锁定 v3 且 God prompt 带新规则、采纳不影响待确认经验与 `god.status`）。`pnpm test` 153 项全绿；`pnpm build`、`node scripts/build-host.mjs --check`、`pnpm smoke`（覆盖自定义选择器/数字框、AI狼人杀改名、分隔条键盘与复位、规则最新/历史切换、两块确认面板、S–D 战绩弹层与未定级）全部通过。
- **生效**：`client.js` 已重建；Host 代码 `index.js` / `host/arena.js` 仍需重启 DSH 进程加载后，增量接口与统计数据才会体现在当前运行的面板。未在真实桌面环境再跑一局真实模型。

### 补充（2026-12-18）：通行规则 v6 —— 立即终局、自曝、遗言窗口、PK、发言轮转与女巫信息

- **来源**：用户复盘上一局指出最后一狼出局后仍让两个死者做遗言，导致 AI 误判毒错；同时要求补齐通行标准。库内 `arena_rule_versions` 已有上帝提出且用户确认的 v3（女巫被刀未自救仍可毒）、v4（预言家被刀仍完成查验）、v5（先判胜负，不得再用可影响判断的遗言）。v6 正式规则全文整合 v3/v4/v5，并把用户指定的通行流程写成默认版本；v3–v5 历史记录不改。
- **引擎**：`src/arena.ts` 新增 `ARENA_RULE_MANUAL_V6` / `ARENA_STANDARD_RULES_VERSION=6` / `ARENA_IMMEDIATE_WIN_VERSION=5`，`ARENA_CURRENT_RULE_VERSION=6`；`ArenaPhase` 增加 `day_pk_speech/day_pk_vote`，`ArenaCall` 增加 `canSelfExplode/pk/victimKnown`，`ArenaReply` 增加 `selfExplode`，状态增加 `pkCandidates/lastSpeaker/nightDeaths`。v5+ 在夜晚/放逐/猎人出局后先判胜再处理其余动作；v1–v4 旧局继续旧流程。v6 独立分支处理：
  - 立即终局：`settleNightDeathsV6` / `settleExileV6` / `finishHunterShotV6` 在死亡结算及猎人结算后立刻 `endArena`；终局后不排遗言、不再调用模型。
  - 自爆：仅存活狼人在自己的 `day_speech`/`day_pk_speech` 收到 `canSelfExplode`，解析 `{"selfExplode":true}`；立即死亡、不留遗言、清空 PK、不投票直接 `nextNight`，最后一狼则好人立即胜；非法席位/阶段抛错由 Host 走原重试/暂停。
  - 遗言：首夜全部死者按席序、非终局被放逐者；其后夜间死亡/枪下目标/自爆者无遗言。首夜猎人可开枪时先完成首夜遗言再进 `hunter`；之后夜晚猎人无遗言直接可开枪；放逐猎人遗言后开枪；枪下目标无遗言并立刻判胜。
  - 平票 PK：首轮 `vote_result.data` 增加 `round:'initial', tied:[...], pk:boolean`；并列最高且存在非并列存活者进 PK 发言（并列者按原发言顺序），再由非 PK 存活者仅投并列者；重投 `round:'pk'`，唯一最高才放逐，否则无人出局入夜。
  - 发言顺序：按存活环从当夜最小死者下家起；平安夜从上日最后发言者下家起（首日平安从 1 号）；`lastSpeaker` 随每次发言/自爆更新，`nightDeaths` 夜初清空、夜间死亡及夜间猎人枪下者累计，供天亮轮转。
  - 女巫信息：`victimKnown = 旧版 || antidoteLeft`；耗尽后 `nextArenaCall.victim=null,victimKnown=false`、prompt/私密事件/`witch_observe.data.victim` 均不带隐藏刀口；`witch_observe` 仍每夜落本席私密事件。
- **提示词**：统一规则与系统提示增加反认输约束——除当前步骤正式自爆外，不主动承认狼人身份、不认输、不替对手总结；已暴露仍继续以胜率为目标误导/掩护队友。该约束仅进提示词，不硬判发言真假。
- **版本种子**：`index.js` 的 `ensureRuleVersions` 从“空库才种”改成“缺哪个种子补哪个，`ON CONFLICT DO NOTHING` 后重读”；现有 v1–v5 字节级保留并补 v6，重复访问幂等。新局锁 v6；之后上帝再采纳漏洞从 v6 生成 v7。规则面板“上一版差异”改为取实际存在的上一代版本，兼容 `[1,2,6]`。
- **UI**：`src/arena-view.tsx` 增加 `self_explode` 事件卡（狼色角色头、公开）、PK 阶段标签、PK 实时票板/重投票板标题与首轮“进入 PK 发言”结果提示；`src/client.tsx` 补 PK 阶段 icon 色；规则面板与 smoke mock 用新种子历史自动显示 v6/v7。
- **测试（2026-12-18 实跑）**：规则 36 项、Host 25 项全绿（新增立即终局毒狼/放逐/自爆边界、v5旧局立即终局、遗言窗口、轮转发言、女巫信息隔离、自爆普通/最后一狼/非狼拒绝、PK唯一放逐/再次平票/全弃票、枪下无遗言、反认输提示、200局确定性随机合法轨迹、已有v1–v5库幂等补v6且旧版本不变）。`pnpm test` 167 项全绿；`pnpm build`、`node scripts/build-host.mjs --check`、`pnpm smoke` 全绿；额外 1000 局随机合法动作压测无异常（非测试套件项）。
- **边界**：生成物 `host/arena.js`、`client.js` 已更新，源码 `index.js` 已修改；运行中的 DSH 桌面进程须重启才会加载新 Host 并回填 v6。未用真实模型重新跑一局检验其自爆策略与反认输遵循度；规则代码仅改变之后的新局或 v5+ 立即终局，旧回放文本不改写。
