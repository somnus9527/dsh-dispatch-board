# 调度台任务卡跟随 Session 权威状态实施方案

- 日期：2026-12-21
- 基线：`a29567b`（设计起点；实施提交基线为 `e019578`，`main` 已包含停止本轮/设置弹层修复与方案文档）
- 状态：已实施（A–D 代码/单测/smoke/只读真机核验完成；Host 侧原子轮次写补强见 §15.6；交互式真机动态验收见 §15 残留项）
- 关联待办：[session-mirror-todo.md](./session-mirror-todo.md)

## 1. 背景与根因

2026-12-21，LanoxWeb国内战任务卡（thread `4a420851-43df-4e30-a2d1-6e9ea4567ed0`，Session `session-fdfd8a3f-66a9-4fbf-9dcb-c6965776067d`）出现不同步：

- Session 实际有 turn 1–5：turn 1/2/4 为卡片自己派发，turn 3 为后台子 agent 完成后自动唤醒，turn 5 为 16:28:48 外部用户输入的“现在回到要调整的部分……”（rpcId `668c59f1-84ff-4575-88a7-d214f7dce9ee`）。
- 调度台账本只记录了 agentTurn 1、2、4；turn 3、5 完全缺失。
- turn 4 在 16:25:36 正常 `completed` 后，`finishTurn()` 因卡片没有活跃轮次调用 `releaseTracking()`，终止了 `session.follow`；turn 5 开始时卡片已不在监听。
- 即使仍在监听，`consumeTurnEvent()` 对未知 rpcId 的 `user/message` 只清 `activeTurn`、记 `foreignPrompt` 并返回，不会新建 turn。
- 面板级 `sessionStatus` 订阅只调用 `reconcilePending()` / `reconcileSessionContinues()` / `reconcileIdleTurns()`；`reconcileSessionContinues()` 只对“卡片自己这一轮以 `error` 结束”生效。turn 4 是 `completed`，因此没有任何路径把已完成卡片重新置为运行中。
- 之后同一张卡在 16:35 通过卡片自己的发送链路继续的 turn 6，以及 16:41 的 turn 7，账本都正常记录；说明卡片自有路径没坏，坏的是“卡片只把自己派发的轮次当自己的，且只在自己有活跃轮次时跟随 Session”。

历史上 12-11「本轮报错后 Session 仍在跑」用 `sessionContinues` 标记，12-19「goal 把刚停止的 Session 拉起」用 `goalRoundOf/pickGoalTurn` + 权威 `turn/end` 修复；都只覆盖“卡片当前还有一轮未结”的窄场景。本次要把模型统一为“绑定 Session 的持久化镜像”。

## 2. 目标与硬不变量

### 2.1 不变量

1. **状态一致**：所有者卡片展示状态必须能由绑定 Session 的权威状态解释：
   - 有待确认交互（approval/question）→ `needs-input`；
   - 否则 Session `running` 或有待执行队列 → 运行中/排队中；
   - 否则 Session 空闲，且末轮已按权威 `turn/end` 收尾 → 完成/失败/已停止；
   - Session 不存在/状态读取失败 → 显示“状态未知 / 同步中 / 会话不可用”，绝不拿旧终态或旧运行态冒充最新事实。
2. **轮次完整**：绑定 Session 的每个权威 agent turn（`turn/start` 到 `turn/end`）在所有者卡片中有且只有一条对应 `Turn` 记录。来源可以是本卡派发、外部用户、goal、子 agent 唤醒、系统续跑；注入上下文不算独立 turn。
3. **动作真实**：本地发送/重试/取消排队/停止只能先写“待确认动作/乐观进行态”，不得自行落终态。终态只来自权威 `turn/end`、Host 明确拒绝、或“Session 已空闲且日志确认已结束”的对账。

### 2.2 保证范围

- 只要调度台面板挂载且 Host 可访问，卡片状态与 Session 实际状态必须收敛一致；网络抖动期间显示同步中，不显示错误终态。
- 面板关闭/插件重载/页面切后台期间状态不保证实时演算，但下一次挂载、可见、重连时必须先对账再展示终态；账本中的 cursor 让补账有界且幂等。
- 多客户端同时挂载时，卡片结果最终一致：同一 Session 的外部轮次只由一个确定的所有者卡认领；rev 冲突不能让已发出的 prompt 在卡片上消失。

## 3. 数据模型

现有 `Thread` / `Turn`（`src/client.tsx` 顶部类型及 `normalizeThread` / `normalizeTurn`）增量扩展；保持旧账本可读，新增字段可选并由 normalizer 补齐默认值。

### 3.1 Thread

```ts
interface ThreadSync {
  /** 已应用到卡片投影的最大 Session 事件 seq。 */
  cursor: number
  /** 本卡开始镜像的起点 seq；新绑定卡从 0/首个事件起。 */
  startSeq?: number
  /** 最近一次对账成功时间。 */
  syncedAt?: number
  /** 最近一次权威状态采样（可选，仅用于离线展示与诊断）。 */
  running?: boolean
  pending?: boolean
}

interface Thread {
  // ...现有字段
  sync?: ThreadSync
}
```

### 3.2 Turn

```ts
type TurnOrigin = 'board' | 'user' | 'goal' | 'system' | 'legacy'

interface Turn {
  // ...现有字段 requestId/agentTurn/promptSeq/goalId/goalRevision/goalRound/status/report/error/changes
  /** 该轮由什么来源开启；旧账本缺失时按 requestId/agentTurn/goalId 推断或标 legacy。 */
  origin?: TurnOrigin
  /** 系统唤醒类轮次的来源标签，如 subagent-settled；只做展示。 */
  sourceKind?: string
  /** 是否投影已完整追上该轮（如起始事件被历史压缩缺失时可为 false）。 */
  projectionComplete?: boolean
}
```

### 3.3 身份与去重

- 一张卡的一个 `Turn` 对应 Session 的一个权威 agent turn（`agentTurn`）。
- 匹配优先级：
  1. `requestId === event.data.source.rpcId`（自己派发或外部用户 prompt 的确定身份）；
  2. `goalId + goalRevision + goalRound`（goal 内部跟进）；
  3. `agentTurn`（工具/助手/结束事件一律按 `event.data.turn` 归轮；`turn/start` 声明当前 agentTurn）；
  4. 同一 agentTurn 内后到的 `user/message` 若不是本卡已有 `requestId` 且轮已存在，按 steer/补充输入归入该轮 `steers`。
- 新认领 turn 的 id 可以保持随机 UUID，但必须用上述身份按键去重；重放、快照重复、多客户端同时投影不得生成两条。
- `createdAt` 取权威事件 time（缺失时 Date.now）；`order` 保持卡片内显示顺序（按 agentTurn 递增/既有规则）。

### 3.4 所有者卡

沿用 `cardForSession(sessionId)`：同一 Session 绑定多张卡时，优先最新的未收纳（open）卡，否则最新已收纳卡；只有所有者卡认领新 turn。若认领到来时所有者卡是 `filed`，按现有“续接还原”规则取消 filed 或至少更新后回到任务流。非所有者卡保持历史快照，不再各自追踪，避免重复轮次与写冲突。

## 4. 显示状态与轮次投影分层

这是本次的核心架构变化，拆成两层：

### 4.1 权威状态覆盖层（先于/独立于日志）

新增 Session 级运行态表（客户端内存即可，持久化只作离线展示）：

- 来源：
  - `uiSession.sessionStatus`（Map<sessionId,{running,pendingInteraction,...}>）；
  - `remote.session.state({sessionId})` 返回 `{cursor,active,running,queue,pendingInput}`；
  - `follow` 事件与对账结果。
- 派生展示状态（卡片所有者）：

```text
if 存在该 Session 待确认交互或 state.pendingInput 非空 → needs-input
else if 权威 running === true 或 state.queue 非空        → running（可细分 queued）
else if 权威状态未知（还没拿到 baseline / 读取失败）      → syncing/unknown（不写终态）
else（权威 idle）：
  以已投影末轮的权威 turn/end 结果为准（done/failed/stopped）
  若本地仍有未结算 active turn → “收尾同步中”，立即对账；不得继续宣称 running
```

- 卡片“状态点/筛选/计数/停止按钮/可收纳判断”等全部以派生状态为准，不再只读 `threadStatus(thread.turns)`。
- 权威 running 但 turn 列表暂时为空/落后：先展示 **运行中 · 正在同步轮次…** 占位；事件补齐后替换，绝不显示“已完成”。
- 权威 idle 但本地有未收尾 turn：展示 **收尾同步中**，触发 `reconcileSession(sessionId)`；确认结束原因后落终态；日志不可读/历史缺口时落 `stopped` + 明确原因（“会话已停止且未取回结束事件”），或标记 `projectionComplete:false`，不永远转圈。
- 状态读取短暂失败保留最后已知状态并带“同步中断，最后同步于…”，后台重试；不能让 UI 误以为刚刚完成。

### 4.2 轮次投影层（日志 → turns）

纯函数 reducer 负责把权威事件按序折叠为卡片 turns；所有实时流、补账、启动恢复、一次性历史回填共用同一 reducer。

## 5. SessionMirror：每 Session 一个同步器

用 `SessionMirror`（客户端内存管理器）替代“每卡按 `hasActiveTurn` 维持 follow”的旧模型：

### 5.1 生命周期

- 以 `sessionId` 为 key（不是 thread.id），保存 `{threadId(owner), followToken, cursor, syncingPromise, generation, lastError, retryTimer}`。
- **挂载条件**（任一成立即保持或启动）：
  - 该 Session 权威 `running` 或队列非空；
  - 该 Session 有待确认交互；
  - 卡片有未结算的本地动作/active turn需要确认；
  - 正在执行补账/回填。
- **释放条件**：权威 idle、投影已追到 `state.cursor`、所有 turn 终态、无 pending 本地动作。释放实时流但保留 `sessionStatus` 轻量订阅；下次 running 变化、可见性/重连、周期检查再启动。
- 一个 Session 同时只有一个 in-flight 对账/补账（single-flight）；generation 防止旧异步结果覆盖新状态；dispose 时全部取消并清理 timer。

### 5.2 首次/重新挂起流程

1. 读 `remote.session.state({sessionId})` 得权威 `cursor/running/queue/pendingInput`。
2. 若本地 `sync.cursor` 存在且 `< state.cursor`：分页补事件（见 §6）。
3. 若本地无 cursor（新绑定/旧卡首次升级）：确定起点：
   - 已有记录的最早 turn：从其 `promptSeq`/所属 `agentTurn` 前一个 turn 边界开始；
   - 旧卡没有任何可靠锚点：从最近完整 turn 窗口（`events` 分页/turnWindow）重建最近轮次，能补多少补多少；缺失历史标 `projectionComplete:false`，不伪造。
4. 补完后打开 `remote.session.follow({ address:{kind:'session',sessionId}, activate:true, maxMessages, turnWindow })` 收实时；快照的 `cursor` 与本地 cursor 对账，快照重复事件忽略。
5. 持久化投影与 cursor 后，再根据最新 `state` 校正状态覆盖层。

### 5.3 实时流处理

- 每个 frame event 按 `seq` 检查连续性：`seq <= cursor` 忽略；`seq === cursor+1` 正常折叠；`seq > cursor+1` 暂停应用，登记缺口，走日志补洞后再继续。
- 断流/异常：只记录同步错误、保留权威状态覆盖、退避重连（如 500ms 起指数退避至 5s/10s），绝不直接 `markStreamFailed()` 把运行中轮次写 `failed`；只有权威 `turn/end error` 才 failed。
- 连续失败且 Session 状态也不可达：卡片显示“同步中断/状态未知”，不是旧的 done/running。
- 每次应用批次：更新 turns 与 `Thread.sync.cursor` 一起（至少 cursor 不能先于数据写入），再 emit/save；崩溃恢复时允许少量重复重放，由身份去重吸收。

## 6. 补日志算法（cursor catch-up）

DSH `remote.session.events` 支持向后分页（`beforeSeq` / `throughSeq` / `maxMessages` / `turnWindow`）；`follow` 打开快照只含尾部窗口且不保证从 cursor 开始。

```text
async reconcileSession(sessionId):
  state = await remote.session.state({sessionId})   // cursor, running, queue, pendingInput
  loop (有界，最多 N 圈直到 cursor 稳定):
    thread = ownerThread(sessionId); if none return
    from = thread.sync?.cursor
    if from === undefined: bootstrapProjection(thread, state)
    else if from < state.cursor:
      pages = []
      before = undefined
      do:
        page = await remote.session.events({address, throughSeq: state.cursor, beforeSeq: before, maxMessages: PAGE})
        events = page.records.map(r => r.event).filter(e => e.seq > from)
        prepend(page.events)
        before = page.events[0].seq
      while (page.hasMore && before > from+1 && budget remains)
      if before > from+1: GAP → 标记缺口；尝试 turnWindow 重建最近状态；旧事件不可得则标 projectionComplete=false
      apply events ascending by seq with projector
      thread.sync.cursor = max(seq applied, state.cursor 若已无缺口)
    // 如果补账期间 state.cursor 又前进，再读 state
  // 状态覆盖：running/pending/idle 与投影一致性检查
```

- `events` 页统一通过 `readTurnEvents` 类似的调用封装，带超时与预算；预算耗尽不能声称 complete。
- 重放按 `seq` 排序、去重。
- 历史压缩导致的缺口：状态仍由覆盖层保证正确；详情缺口在卡片/轮次上显式标记，不回退成错误终态。

## 7. 事件分类与轮次归属规则

`consumeTurnEvent` 统一通过 projector 处理（或拆为独立模块 `src/session-projection.ts`，Board 只负责调度和 UI 状态）。

| 事件 | 条件 | 处理 |
|---|---|---|
| `turn/start` | 总有 | 记录当前 `agentTurn = data.turn`；关联已存在同轮；无轮不急着建，等待首个归属消息；同时更新权威状态 running 依据 |
| `user/message` | `source.rpcId` 命中某 turn.requestId | 绑定 `promptSeq/agentTurn`，若 turn 非终态则 `running`、`startedAt ??= time`；若该 turn 已终态（重放旧事件）忽略 |
| `user/message` | `source.kind === 'user'`、未知 rpcId、同一 agentTurn 无卡轮 | **新建 turn**：`origin:'user'`，`task` 取用户文本（过滤上下文块），`requestId=rpcId`，`agentTurn=当前`，`promptSeq=event.seq`，`status='running'`，`startedAt=event.time` |
| `user/message` | `source.kind === 'user'`、未知 rpcId、同一 agentTurn 已有活跃卡轮 | 视为 steer/插话：追加到该轮 `steers`（现有结构），不新建 turn；若是重放重复则去重 |
| `user/message` | goal identity 有效（`goalRoundOf` 返回） | 查找同 `goalId+revision+round` 的 turn；无则新建 `origin:'goal'` turn（即使上一轮已 done/stopped，只要 goal 又开了新 turn 也要接住）；更新 goal 字段；同轮重复忽略 |
| `user/message` | `source.kind` 为 `subagent-settled` / `agent-message` 等会触发新 agentTurn 的来源 | 如果该 agentTurn 尚无 turn 且不是当前运行轮的注入上下文：新建 `origin:'system'` turn，`task` 可写来源摘要（如“后台子任务回执续跑”），绑定 agentTurn/promptSeq；若只是同一轮内注入则折叠过程上下文 |
| `user/message` | `time-context` / `runtime-context` / `skill-catalog` / `agent-instructions` / `plugin:*` / `model-selection` / 其他纯上下文 | 不新建 turn、不改 running/终态；只 `foldContextRow` 到当前活跃轮（无活跃轮则忽略） |
| `user/message` | 未知来源且 Session 因它开了新 turn | 新建 `origin:'system'`/`'legacy'` 占位，标 `sourceKind`；原则：不能因为不认识就漏掉一个真实 Session turn |
| `assistant/message` | `data.turn` 或当前 active | 归对应 turn 折叠回答/过程；若该 turn 尚未建（快照从轮中开始）创建占位轮或等待同一批次前序事件补齐 |
| `tool/call` / `tool/result` / `workspace/changes` | `data.turn` / callId | 按 agentTurn 归对应 turn；过程行只对活跃轮；changes 绑定对应 turn |
| `turn/end` | `data.turn` | 找 `agentTurn===data.turn` 的 turn（activeTurn 仅辅助），调用 `settleTurnOutcome`：completed→done、error→failed、aborted→stopped；写 endedAt/endReason/report/error；若该轮从未建过，先从日志重建最小轮（user/message/assistant/tool/changes 同 turn）再落终态；无事件可重建时至少落一条“历史未完整取回”终态，不留 running |
| 流控制 `ready`/未知事件 |  | 忽略未知 frame，不影响状态 |

补充规则：

- **每个 agentTurn 一行 turn**：goal/系统唤醒新开 agentTurn 时，即使其承载同一目标，也作为卡上的新轮（带 origin/tag），使卡片状态天然保持 running 到真正结束。
- `activeTurn` 只作 UI 当前轮高亮/归属辅助，不能作为漏事件的借口；所有结束事件按 `agentTurn` 或 rpcId 能独立匹配。
- 注入上下文事件 `seq` 也推进 cursor，避免每次对账反复扫描它们。

## 8. 本地动作、停止与多客户端冲突

### 8.1 发送/回复/重试

- `dispatch/reply/appendTurn/retry/refine` 等所有入口创建本地 pending turn，记录 `requestId`，调用 `session.prompt({mode:'queue', requestId,...})` 之前先写入内存并尝试持久化。
- prompt 返回 ok：等 `turn/start`/`user/message` 权威事件把它变 running；在等待期间可显示“启动中/运行中（同步中）”，但不得写 done。
- prompt 明确拒绝：若确认 Host 未接收（错误码/state/queue/日志均无该 rpcId）才标 failed；网络超时等不确定结果时进入对账：日志出现该 rpcId → 正常绑定；队列有 → queued；两者都无 → 标 failed/timeout 并允许重试，但不重复自动发送。
- `dropTurns` 取消排队：Host 队列移除成功可视为权威未执行；失败保留 queued 等待对账。`stop()` 保持现有 `stopRequestedAt` + 权威 `turn/end`；修复停止失败回滚不覆盖已到终态。不得回归本轮已修停止按钮/ goal 暂停功能。
- steer 的外部/本地排队行按 rpcId 匹配，不重复建轮。

### 8.2 rev-conflict 不能吞轮次

现状：两个面板/窗口同时写时，失败方 `flushLedger` 收到 `rev-conflict` 后 `applyLedgerState` 直接替换内存；若本地刚创建并已发出 prompt 的 turn 还没进 Host 账本，就被消失。修复方针：

- `flushLedger` 冲突时先抓取本地“未确认动作/乐观 turns”（带 requestId、agentTurn 或 pending 标志），读 Host 最新状态并合并后再重试写；不要直接丢弃。
- 即使合并失败，该 Session 的 `SessionMirror` 必须立刻 `reconcileSession`；刚发出的 prompt 在日志有 `rpcid=requestId` 则会被 projector 以外部/自有轮重新认领，卡片最终恢复正确。
- 可选加固（若 G1 仍不足）：Host 增加按轮次/按 requestId 的原子 append/update 路由，或把 SessionMirror 提升到 Host 单写者；本阶段至少做到“冲突后自愈 + 不留幽灵 running/done”。

## 9. 重启、可见性、周期对账

触发 `reconcileSession` 的时机：

1. 面板 `start()` 完成 ledger boot 后：对所有有 `sessionId` 的绑定卡（不只账本里已有 running 的卡）做一次轻量状态核对，必要时补账。
2. `uiSession.sessionStatus` 变化：比较权威状态与每张绑定卡派生状态，不一致或 running 时排入对账。
3. `follow` 断流重连、seq 缺口。
4. 本地 `prompt/stop/retry/queue update/steer` 返回后。
5. `document.visibilitychange` 变可见、`window.online`、Host 重连、插件重新 apply（`start/resumeAll`）。
6. 对已知 running 的 Session 每 10–15s 轻量 `state` 采样（single-flight；只对当前绑定且未终态/运行中的）；每张已释放的空闲卡不轮询日志。
7. 周期/操作前校验（如收纳前）强制对账，避免把实际仍运行的卡收纳。

旧 `resumeAll` / `recoverBootTurn` / `reconcileIdleTurns` 的职责合并/保留为兜底：

- `resumeAll` 除恢复 inherited running turn 外，还要把 `cursor` 补齐、对 running Session 启动 mirror。
- `reconcileBootTurns` 可复用 projector 重放日志，而不是只靠 `recoverTurnOutcome` 抓最后一个 end。
- `reconcileIdleTurns` 保留双确认兜底，防止日志不可读时永久 running。
- `markStreamFailed` 不再直接把 turn 置 failed；改为标记 sync error + 重连；确需兜底用 idle 对账。

## 10. 历史回填

上线后一次性/后台惰性回填：

- 对每个绑定到可读 Session 的卡：从 `sync.startSeq` 或最早可定位的记录开始重放可用日志，按 `agentTurn/rpcId/goal` 合并进 turns；已有终态轮不覆盖报告；缺失的补上。
- 本机回归样本 LanoxWeb 卡应收敛为：
  - agentTurn 1、2、4：原有记录保持；
  - 补 agentTurn 3（system/subagent 唤醒，16:16:39–16:16:51，completed）；
  - 补 agentTurn 5（origin user，rpcId `668c59f1-84ff-4575-88a7-d214f7dce9ee`，16:28:48.530–16:31:44.388，completed，task“现在回到要调整的部分…”，report 为 turn 5 最终回答）；
  - agentTurn 6、7 不重复。
- 无法回读的历史（Session 已删除或日志压缩超出范围）不伪造；显示“历史记录不完整”标记。

## 11. 拆模块与代码落点

现有 `src/client.tsx` 为 2.6 万行单文件，为可测试性先抽纯逻辑：

1. `src/session-projection.ts`（新，纯 TS 无 DOM/React）：
   - 类型 `TurnOrigin/SyncCursor/ProjectionEvent/ProjectionState`；
   - `classifyUserMessage(event, currentTurns, currentAgentTurn)`；
   - `applySessionEvent(state, event, meta) → {state, changed, cursor}`；
   - `adoptTurnFromEvent`、`mergeTurnIdentities`、`projectStateOverlay`；
   - 复用 `goalRoundOf/turnCanReconcile/settleTurnOutcome`（`src/turn-reconcile.ts`）以及 `answerFromBlocks`（`src/turn-recovery.ts`）。
2. `src/session-mirror.ts`（新，可与 Board 依赖注入协作）：single-flight 补账、事件分类调度、流重连、可见性触发；把 `remote.session.*`、时钟、emit/save 回调注入，便于单测。
3. `src/client.tsx`：
   - `Thread/Turn` 类型、`normalizeThread/normalizeTurn`、`ledgerRows` 等持久化字段支持；
   - `Board.start/watchPendingInteractions/finishTurn/followEvents/ensureTracking/releaseTracking/resumeAll/reconcile*` 改接 SessionMirror 与状态覆盖；
   - `composeTurnEvent` 旧逻辑替换为 projector；UI 状态派生函数、i18n（zh/en）新增同步文案；
   - 保留旧字段兼容，旧 `sessionContinues/stopRequestedAt/goal*` 行为不能回归。
4. `src/turn-reconcile.ts` / `src/turn-recovery.ts`：可保留并扩展类型，不重复实现结算。
5. 测试：
   - 新 `test/session-projection.test.mjs`（表驱动覆盖 §7 全部分支与去重/幂等）；
   - 新 `test/session-mirror.test.mjs`（cursor 补页、缺口、重连、single-flight、状态覆盖）；
   - 扩充 `test/turn-reconcile.test.mjs`、`test/turn-recovery.test.mjs` 回归；
   - 扩充 `smoke.mjs` 假 remote：完整卡片/完成态外部消息/事件流重连/重载/rev conflict 等集成断言；
   - 现有 `test/workspace-git.test.mjs` 等保持通过。
6. 文档：更新 `README.md` 行为说明（当前 L285 附近“仅 error 续跑”口径与 L333 轮次归属口径）、必要时更新 `docs/turn-cards-plan.md` 链接本方案。

## 12. 实施顺序（建议 4 个可独立验证的批次）

### 批次 A：纯投影器 + 测试（无 UI 行为变化）

- 新建 `src/session-projection.ts`；
- 实现所有事件分类/认领/结算/幂等/缺口标记纯函数；
- 新单测覆盖表驱动；
- 门：`pnpm test` 全绿，原有 202 项不退化。

### 批次 B：SessionMirror + 状态覆盖接入 Board

- 数据模型/normalizer/持久化字段；初始化 sync；
- SessionMirror 管理单 Session follow、cursor 补账、缺口/重连；
- 状态覆盖派生：running/pending/idle/unknown；UI/i18n/停止按钮/canFile 等适配；
- 移除旧 `markStreamFailed` 直接失败、旧被动忽略未知 user prompt；
- smoke 加外部 prompt、goal/system、断流、重载用例；
- 门：`pnpm build && pnpm test && pnpm smoke` 通过，旧行为 fixture 全过。

### 批次 C：本地动作与冲突自愈

- prompt 超时确认、pending 合并、rev-conflict 保留并重试；
- `reply/dispatch/retry/stop/dropTurns/steer` 全走新状态机；
- smoke 增双客户端 rev-conflict/超时对账用例；
- 门：同上，错误路径测试全绿。

### 批次 D：启动恢复、可见性对账与历史回填

- `start/resumeAll` 对全部绑定卡对账、visible/online 触发、running 短轮询；
- 背景/惰性回填旧卡，LanoxWeb turn3/turn5 真机验收；
- 更新 README/本方案状态/待办勾选；
- 门：真机按 §13 验收，`pnpm test`、`pnpm smoke`、`pnpm build`、`git diff --check` 全过。未获明确要求前不发布版本、不打 tag、不自动 push。

## 13. 验收矩阵

### 13.1 自动化单测

- 未知 `user/message` 在无活跃轮时建 `origin:'user'` 新轮，且 `task/requestId/agentTurn/promptSeq/startedAt` 正确；
- 未知 `user/message` 在已有同 agentTurn 活跃轮时进 steers 不建重复轮；
- goal 正常/跨多个 goal round/上一轮已 done 后 goal 再次开轮/无 goalId 的坏数据；
- `subagent-settled` 新开 agentTurn → 系统轮；同一轮内注入上下文 → 不建轮；
- 所有注入 source kind 不建轮；未知新 agentTurn 来源保守建占位轮；
- `turn/end` 按 agentTurn 结算 completed/error/aborted/max-tokens；无前置轮的 end 也能补建结算；找不到不误杀其他轮；
- 重放同 seq/快照重复/乱序缺口 → 不重复、不丢；
- 状态覆盖：running+空投影→运行中占位；pending→needs-input；idle+未收尾→收尾同步中→终态；未知→syncing 不误报；
- cursor 分页/预算不足/历史压缩/流断线重连；
- 同 Session 多卡仅 owner 认领；旧账本迁移兼容。

### 13.2 smoke 集成（假 remote）

- 已完成卡 + Session 原生输入框发新 prompt → 立刻运行中/同步轮次，结束后新 turn 含报告、changes、时间；
- 运行中面板重载/插件重载/切后台期间完整外部 turn → 再挂载补出完整轮次且不重复；
- 外部 prompt 排队/steer、goal 续跑、子 agent 唤醒自动开轮、审批提问 needs-input；
- rev-conflict 双面板、prompt 超时后日志确认、stream drop、会话不可用；
- 原停止/goal/队列/重试/收纳/审批测试不回归（`smoke.mjs` cards done/stopped 等 fixture）。

### 13.3 真机验收（本机样本）

1. LanoxWeb 卡自动回填 turn3、turn5；卡片当前与 Session `state.running` 同步；
2. 新开一张测试卡：完成一次 → Session 侧发一条外部 prompt → 卡片显示运行中并新增轮、结束 done+回复；再次走卡片“继续”也正常；
3. 在外部轮运行中关闭/刷新面板或重建插件 → 重开后轮次与终态一致；
4. 同 Session 开两个面板窗口制造 rev-conflict → 两边最终一致，无丢轮/假完成/永久 running。

## 14. 明确不做 / 暂缓

- 不在本方案中发布版本、打 tag、改 npm 发布版本号；发布按用户另行指令。
- 不重构无关的 arena/todo/浏览器/设置弹层逻辑。
- 第一版足够时不做 Host 侧常驻镜像服务；先客户端 SessionMirror + cursor 补账 + 状态覆盖。若验收发现离线/多客户端仍无法满足 G1，再把同一 projector 提升为 Host 单写者（可复用纯函数）。
- 不伪造不可恢复历史内容；不确定状态显式展示“同步中/未知/不完整”。

## 附录 A：可直接复制给新 session 的实施交接 prompt

```text
你在 /Users/somnuszyy9527/workspace/test/dsh-dispatch-board（仓库 dsh-dispatch-board，单仓，当前基线 main a29567b 之后）实施“任务卡跟随 Session 权威状态”改造。

先完整阅读：
- docs/session-mirror-plan.md（本方案，权威设计）
- docs/session-mirror-todo.md（逐项待办与验收清单）
- 现有相关代码：src/client.tsx（Board、Thread/Turn、normalizeThread/Turn、finishTurn、consumeTurnEvent、followEvents、ensureTracking/releaseTracking、resumeAll/reconcile*、flushLedger/applyLedgerState、startTurn/reply/stop/retry/dropTurns）、src/turn-reconcile.ts、src/turn-recovery.ts、smoke.mjs、test/turn-reconcile.test.mjs、test/turn-recovery.test.mjs、README.md 中卡片状态/续跑/轮次归属说明。

按 todo 清单顺序完成批次 A→D：
1. 先建纯函数 src/session-projection.ts（所有 Session 事件分类、认领、去重、结算、状态覆盖）和表驱动单测。
2. 建 SessionMirror：一个 Session 一个同步器，权威 running/pending/idle 驱动重新挂流，cursor 分页补洞、断线重连、idx 幂等；状态覆盖层保证 running 时不显示旧终态。
3. 接入 Board 持久化/规范化/UI/i18n，统一所有来源（本卡派发、外部用户、goal、系统/子 agent 唤醒、注入上下文）轮次归属；本地动作/停止/排队不得自行落终态；rev-conflict 后合并并通过日志对账自愈。
4. 启动恢复、可见性/重连对账、周期状态检查；回填 LanoxWeb 样本（thread 4a420851... 的 turn3、turn5，不重复 turn6/7）；更新 README。
5. 每批跑 pnpm test、pnpm smoke、pnpm build（最后再构建）、git diff --check；按 docs/session-mirror-plan.md §13 验收；未获指示不要发布、不要打 tag、不要 push；遇到与方案冲突的真实 API 约束先记录证据再调整并在方案/待办中回写。
```


## 15. 实施记录（2026-12-21）

### 15.1 落地文件

- `src/session-projection.ts`：纯 TS（无 DOM/React）投影器。`applySessionEvent` / `classifyUserMessage` / `projectStatusOverlay` / `planCatchUp`（别名 `planCursorCatchUp`）/ `mergeTurnIdentities` / `adoptTurnFromEvent` / `turnIsActive`。含 turn/start 追踪、rpcId/goal/agentTurn 认领、同活跃轮 steer、纯注入上下文过滤、系统唤醒轮、assistant/tool/workspace 事件归属、权威 turn/end 结算、重复 seq 幂等、缺口标记与状态覆盖优先级。
- `src/session-mirror.ts`：`SessionMirror`（依赖注入 remote/clock/callbacks）。以 sessionId 为 key、single-flight 合并；权威 `state` + 分页 `events(throughSeq/beforeSeq/maxMessages)` 补账；首次历史回填按已有 `promptSeq`/`requestId` 锚点选起点（`since` / `request` / `recent`）；`follow` 快照与实时帧去重；断流指数退避重连且不写 failed；状态读失败保留最后已知并退避重试；generation/dispose 防晚到结果；`authority()` 输出展示覆盖。
- `src/client.tsx`：`Thread` 增加 `sync`，`Turn` 增加 `origin/sourceKind/projectionComplete`、steer 增 `seq`；规范化/持久化/运行期 `syncView`（不落账本）。Board 接 SessionMirror：绑定所有者的全量对账、状态变化/visible/online/12 秒运行会话采样触发、本地动作确认、`start`/`resumeAll` 恢复、canFile/状态标签/筛选计数走派生状态；删除旧 `consumeTurnEvent`/`turnOfEvent`/`finishTurn`，`markStreamFailed` 只触发对账。`flushLedger` rev-conflict 捕获本地 pending/dirty 未持久化 turns + 原对象身份，合并 Host 快照、立即对相关 Session `reconcile` 并重试保存。`dispose` 后不再排写账本，避免旧实例覆盖新实例。
- `smoke.mjs`：fake remote 改为每 Session 独立 seq/日志，`state` 从日志和队列推导；follow 快照+实时帧；events 支持 throughSeq 分页；write 做 baseRev CAS 冲突检测；按批次释放旧 Board 的 ctx effects 防 reload 测试串台；新增 M1–M12 场景（见 15.3）。
- `test/session-projection.test.mjs` 26 项、`test/session-mirror.test.mjs` 10 项；原 `test/turn-reconcile.test.mjs` / `test/turn-recovery.test.mjs` / 其余旧单测保持通过。

### 15.2 与方案的真实 API 对照/偏差

- 实际 `remote.session.state` 返回 `{ok:true,value:{cursor,active,running,queue,pendingInput}}`；空 Session `cursor=-1`，`queue` 为空时可为 `null`，队列 row 用 `rpcId` 与 prompt `requestId` 对齐。`pendingInput` 是数组（smoke 据此及 status table 推导 needs-input）。
- `remote.session.events` 分页用 `{address,beforeSeq,throughSeq,maxMessages}`；分页按尾部切片补 `beforeSeq` 直到覆盖游标或预算耗尽。首次历史回填遇到旧账本无锚点/压缩/超预算时显式 `incomplete=true` / `projectionComplete:false`，不伪造。
- `remote.session.follow` 帧为 snapshot `{type:'snapshot',records:[{event}],cursor,...}` 与 live `{type:'event',event}`；`assistant/message` 用 `data.turn`，“user/message” 以 `source.kind,rpcId,goalId/revision/round` 分类。`turn/end` 主要是 `{turn,reason:{kind,...}}`。
- 纯注入 kind：`time-context/runtime-context/skill-catalog/agent-instructions/model-selection/tmux-context/session-reference/skill-invocation/plan-mode/user-approval/tool-registry/plugin*` 等不建轮；`subagent-settled`/`agent-message`/schedule/webhook/goal 等在新 agentTurn 时建对应来源轮；同一 agentTurn 内后到上下文折叠。
- `session.state.running===false` 而本地仍有未收尾 active turn 时覆盖层显示 settling（不显示旧 done/旧 running），由对账补日志；idle 双确认兜底扩展到挂载后运行轮：先强制 `mirror.ensure` 再确认权威 idle/日志，仍无 ending 才 stopped+明确原因（历史 incomplete 时提示历史不完整）。队列轮询只在确认队列无行且权威空闲/日志无身份时才标 queueLost。
- 第一版客户端实现曾以客户端合并未确认/未持久化轮次并重试写；2026-12-21 追加 Host `/turns/append` 原子归并路由与 prompt 前有界首轮持久化（§15.6）。`/write` 仍保留全局 revision CAS；不以 localStorage 覆盖。

### 15.3 自动化验证

- `pnpm test`：**239 项通过、0 失败**（原 202 + session-projection 26 + session-mirror 10 + Host 原子轮次写 1；Host 测试 15 项全过）。
- `pnpm smoke`：**exit 0**。原有 202 项覆盖的停止失败/停止被 completed 覆盖、goal 暂停、队列取消/插话、审批提问、重载恢复等保持全绿；新增 M1–M12：
  - M1 完成卡被 Session 外部 prompt 拉起→running→新增 user 轮并落 reply/report；
  - M2 运行中 unknown rpcId 插话进 steers，不重复建轮；
  - M3 goal round 1→done→round 2 仍按 goal 身份各一轮；
  - M4 `subagent-settled` 系统轮 + 同轮注入上下文不建轮；
  - M5 旧账本缺 turn2 回填，保留已有 turn1/3 原报告；
  - M6 同 Session 两卡仅最新 open owner 认领新轮；
  - M7 state 读失败→unknown 非旧 done；authority running 空投影显示「运行中 · 正在同步轮次…」；online 恢复后回 done；
  - M8 prompt RPC 网络错误/超时但日志已接收→从日志确认、成单轮不重发；M9 Cancel queue Host 拒绝保留 queued 不伪造 stopped，二次确认取消；
  - M10 模拟别端先 bump rev + 写卡，本端 rev-conflict 保留并合并已发轮次、别端行未丢、最终 done；
  - M11 follow 首帧抛错不 failed、退避重连后收尾；M12 运行中重载/晚到结尾恢复。
- `pnpm build`：成功生成 `client.js`；`git diff --check` 最终门通过后本地提交（未 push、未 tag、未发布版本）。
- 单测 `node --test test/session-projection.test.mjs test/session-mirror.test.mjs`：36 项通过。

### 15.4 LanoxWeb 真机样本只读证据（D5）

只读路径：`~/.dsh/storages/dispatch-board.db`（`node:sqlite` readOnly）与 `~/.dsh/sessions/--Users-somnuszyy9527-workspace-dealkeys-lanox-web-cn--/session-fdfd8a3f-66a9-4fbf-9dcb-c6965776067d/session.v4.jsonl.zstd`（`zstd -dc` 只读解压）。未手工改写用户 SQLite 或 Session 日志；运行中的面板加载新 bundle 后自动对账并落库，最终账本：

- thread `4a420851-43df-4e30-a2d1-6e9ea4567ed0`：`sync={cursor:1166,startSeq:10,syncedAt:…,running:false,pending:false}`，turns **11** 条，日志 seq 0..1166 共 1167 事件，重放 `currentTurnOpen=false`，无重复/无占位。
- 保留原账本轮：agentTurn 1、2、4、6、7（report 长度分别 3052、2929、971、5201、3128）；补出 agentTurn 3（`origin:'system', sourceKind:'subagent-settled', promptSeq:351, reportLen:426`，起止 `2026-12-21T08:16:39.780Z–08:16:51.245Z`）与 agentTurn 5（`origin:'user', rpcId:'668c59f1-84ff-4575-88a7-d214f7dce9ee', promptSeq:563, task:'现在回到要调整的部分…', reportLen:16471`，起止 `2026-12-21T08:28:55.225Z–08:31:44.388Z`）。
- 同一 Session 在本日后续真实发生的 turn 8–11（promptSeq 1007/1016/1051/1147，rpcId 8fee91f6/49a74f5f/8e286ed3/91dc5bb8，reportLen 753/889/1161/2880）也在账本中且报告完整；不是伪造/重复。初始样本仅 1/2/4/6/7 与缺失 3/5 的对照结论仍成立，最终快照为 11 个真实权威轮。
- 验证时中间构建曾误建过 system/user 占位行；已在最终实现中于 reducer 重放及启动迁移清理，并重建/重载后只读确认最终库为上述 11 条干净记录（没有保留中间污染；也未手工删用户数据）。

### 15.5 残留风险/未完成项

- **D6 交互式真机动态验收未在用户真实运行环境执行**：为避免向用户真实 Session 注入测试 prompt/创建真实会话，未走“真机新卡外部 prompt/双窗口操作”；对应链路以 M1–M12 smoke 与单测覆盖，真机仅做上节只读核验。需要人工验收时可按 §13.3 在测试工作区执行。
- Host 侧原子轮次追加/合并路由已在 2026-12-21 补强（§15.6）：新客户端在 prompt 前原子写首轮、冲突时原子重发 pending/dirty 轮；仍不迁移为 Host 常驻 SessionMirror/单写者，旧客户端（未调用新路由）的整行写仍可能被 last-write-wins 覆盖；但新路由链路的已发首轮/card 在客户端崩溃或并发整行冲突下不会消失。未执行交互式真机 D6（见上）。
- 历史窗口被压缩/预算外且日志不可读时只能显式显示不完整/已停止原因，不能恢复不存在的正文；符合“不伪造”边界。


### 15.6 Host 侧原子轮次写补强（2026-12-21 追加）

针对 §15.5 的 Host 残留项直接实施（不改变 Host 仍为账本持久化单写者、Session 镜像仍为客户端投影的边界）：

- `index.js` 新增 `POST api/dispatch-board/turns/append`（在现有认证 route 注册内，与 `/write` 同级）：
  - body `{thread?, turns:[…]}`（也兼容单个 `turn`）；校验 JSON、对象、单线程内最多 64 个 turn、`id/threadId` 必填、禁止混合 thread；有 `thread` 时校验 `thread.id===threadId`；无 thread 且库内无卡时返回 `thread-missing`。
  - 在一个 SQLite `BEGIN IMMEDIATE` 事务里按现有 turns 的 `id` → `requestId` → `agentTurn` 寻找规范行：命中则原地合并（不同本地 id 会归并到已有规范 `id`），未命中才插入；`order` 缺失时分配到末尾。
  - `mergeLedgerTurn`：终态（done/failed/stopped）为主，active replay 只补身份/steers/changes/attachments 等可加字段，不能复活/抹掉 report/error/endedAt；同状态 done 缺 report 时可补，failed 缺 error 可补；权威 `done` 且有 report 可修复旧的 failed/stopped 占位；active 状态不允许 running/needs-input→queued 回退；steers 按 seq 或 text+at 去重合并。`mergeLedgerThread`：非破坏性合并卡元数据、`updatedAt` 取最大、新增轮且 incoming 非 filed 时清掉旧 `filed/filedAt`；线程行不接收 `turns` 数组。
  - 只有实际变化才 bump `meta.rev`；返回最新 `rev/changed/turns/thread`。不要求全局 `baseRev` 相同（请求里的 `rev` 仅诊断），因此两个客户端并发各写不同轮不会 rev-conflict/last-write-wins；同一身份重复写幂等。
- `src/client.tsx`：
  - `startTurn` 在 prompt RPC 之前调用 `persistTurnAtomically(thread,turn)`：把当前卡行与 queued 首轮写入 `/turns/append`（1.5s 有界；失败/404/离线忽略并继续已有 debounced `/write` 路径，兼容旧 Host）。成功后更新本地 `ledgerRev`，随后正常保存与发送；写回前崩溃不会丢卡/丢首轮。
  - `flushLedger` 遇 `rev-conflict` 时，先对 `captureLocalPending()` 的每张卡调用 `persistPendingAtomically` 再读 Host 快照合并/对账，然后重试。原 `/write` API 与旧版 Host/旧账本完全兼容。
  - `ledgerRequest` 支持可选 timeout（原有调用默认 15s 不变）。
- `smoke.mjs`：fake Host 实现 `/turns/append` 同样的事务/去重/终态保护语义；新增 `afterAtomic` 钩子，让 M10 在原子首轮写成功之后模拟别端立即 bump rev 并写自己的卡，确保后续整行 `/write` 确实命中 `rev-conflict`（断言 `boardHost.conflicts >= 1`），最终两端行均保留且本卡轮次 done/回复一致。
- `test/host.test.mjs`：路由清单加入 `/turns/append`；新增一条覆盖并发双客户端不同 rev 追加保留、同 requestId 不同本地 id 归并、done report 不被 active/failed 重放覆盖、agentTurn 归并、thread 元数据 max updatedAt/新轮解除 filed、6 种坏请求 400 的 Host 测试。Host 测试 15 项全过；`pnpm test` 239 项全过。
- 仍未做：不把 SessionMirror 移进 Host；不发生面板/旧客户端调用新路由时仍按旧 last-write-wins；未做交互式真机 D6。