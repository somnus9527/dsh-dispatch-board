# 调度台任务卡 Session 镜像改造实施待办

- 方案：[session-mirror-plan.md](./session-mirror-plan.md)
- 基线：`a29567b`（停止本轮/设置弹层修复已提交推送，未打 tag）
- 状态：已实施（A–D 自动化与只读真机核验通过；D6 交互式真机动态验收保留为人工项，详见方案 §15）。完成项已勾选，验证/偏差证据回写在方案 §15。
- 约束：不发布、不打 tag、不自动 push；保持现有 202 项单测与 smoke 全绿；旧账本兼容。

## 0. 开工前检查

- [x] **T0.1** 确认 `git status` 干净、HEAD 基于 `a29567b`，阅读方案 §1–§14 并确认无产品口径新增变更。
- [x] **T0.2** 重新跑基线：`pnpm test`、`pnpm smoke`、`pnpm build`（构建后 `git diff --stat` 确认仅预期产物）。
- [x] **T0.3** 阅读并标注改造落点：`src/client.tsx` 中 `Thread/Turn`、`normalizeThread/Turn`、`ledgerRows/flushLedger/applyLedgerState`、`start/watchPendingInteractions/reconcilePending/reconcileSessionContinues/reconcileIdleTurns`、`resumeAll/reconcileBootTurns/recoverBootTurn`、`followEvents/ensureTracking/releaseTracking/ensureQueuePoll/pollInput`、`consumeTurnEvent/turnOfEvent/turnOfLiveEvent/finishTurn/markStreamFailed`、`startTurn/reply/stop/dropTurns/retry/redispatch`。
- [x] **T0.4** 建立验收样本只读快照：LanoxWeb 卡 thread `4a420851-43df-4e30-a2d1-6e9ea4567ed0` / session `session-fdfd8a3f-66a9-4fbf-9dcb-c6965776067d`，现有账本 agentTurn 1/2/4/6/7，Session 实际 turn 1–7（缺 3、5）。记录 rpcId `668c59f1-84ff-4575-88a7-d214f7dce9ee`（turn5）。

## 1. 批次 A：纯投影器（无 UI 行为变化）

- [x] **A1** 新建 `src/session-projection.ts`（纯 TS，无 DOM/React 依赖），定义：
  - `TurnOrigin = 'board'|'user'|'goal'|'system'|'legacy'`
  - `ThreadSync = {cursor:number; startSeq?:number; syncedAt?:number; running?:boolean; pending?:boolean}`
  - `ProjectionState = {turns: TurnLike[]; currentAgentTurn?: number; cursor?: number}`
  - `ProjectionContext = {sessionId, now?}`
- [x] **A2** 实现身份匹配/去重函数：按 `requestId===rpcId` → goal 身份 → `agentTurn` → 同轮 steer；`pickOwnerThread`/owner 规则保持在 Board，但 projector 必须输出稳定 `origin/requestId/agentTurn/promptSeq/goal*`。
- [x] **A3** 实现事件 reducer `applySessionEvent`：
  - `turn/start` 记录当前 agentTurn；
  - `user/message` 全分类：本卡 rpcId 绑定、外部 user 新轮、同轮 steer 追加 steers、goal（含上轮已 done 后再开新 goal 轮）、`subagent-settled/agent-message` 等系统唤醒新开轮、纯注入类不建轮只折上下文、未知新来源保守建占位轮；
  - `assistant/message`、`tool/call`、`tool/result`、`workspace/changes` 按 agentTurn 归属；
  - `turn/end` 按 agentTurn 结算（复用 `settleTurnOutcome`），缺失前置轮时先用批内日志补建最小轮再结算；无可恢复信息时产出明确终态/不完整标记，绝不保持 running；
  - 注入上下文也推进 cursor，重复 seq 幂等，乱序/缺口报告 `gap` 不直接应用。
- [x] **A4** 实现 `projectStatusOverlay(projection, authority)`：
  - 输入权威 `{known, running, pending, queueLength}` 和 turns；
  - 输出 `needs-input > running > syncing/unknown > terminal`（含 `syncingTurns`、`settling`、`unknown` 等可判定结果），以及用于 UI 的占位“运行中·同步轮次”。
- [x] **A5** 实现 cursor 补账规划纯函数：给定 `{from, head, pages, hasGap}` 产出顺序/完整性/缺口状态（分页 IO 留给 SessionMirror）。
- [x] **A6** 新建 `test/session-projection.test.mjs`，表驱动覆盖方案 §7、§13.1 全部分支：外部 user、steer、goal 多轮/上轮 done 后 goal、subagent-settled、各注入 kind、未知 kind、assistant/tool/end 无前置轮、重复/乱序/缺口、completed/error/aborted、状态覆盖 running/pending/idle/unknown/queue。
- [x] **A7** 扩充 `test/turn-reconcile.test.mjs` / `test/turn-recovery.test.mjs` 仅做兼容性回归（如需要），保证旧 helper 行为不变。
- [x] **A8** 批次 A 门：`pnpm test` 全绿（≥ 原 202 项 + 新增）；未改 `client.js` 行为（若尚未接入）。

## 2. 批次 B：SessionMirror 与状态覆盖接入 Board

- [x] **B1** `src/client.tsx` 的 `Thread`/`Turn` 增加方案 §3 字段；`normalizeThread/normalizeTurn/ledgerRows/signature`（如有签名）与持久化读写支持 `sync/origin/sourceKind/projectionComplete`；旧记录缺省推断 `legacy`，不破坏旧账本加载。
- [x] **B2** 新建 `src/session-mirror.ts`（依赖注入 remote、clock、onPatch 等）：
  - Map key=`sessionId`，single-flight `reconcileSession(sessionId)`；generation 防旧结果覆盖；dispose 清理；
  - `ensure(sessionId)`：权威 `session.state` + `sessionStatus`；running/pending/未收尾/pending 本地动作则保持/启动，idle 且 cursor 已到末尾则释放 follow；
  - 分页补账 `remote.session.events({address, throughSeq: state.cursor, beforeSeq, maxMessages})`，覆盖到 `Thread.sync.cursor`；有界预算耗尽/历史压缩设 `projectionComplete:false` 并标缺口；
  - `remote.session.follow` 实时消费：`seq<=cursor` 忽略、连续应用、缺口触发补账、断流指数退避重连；不得用断流直接写 turn failed。
- [x] **B3** Board 改造为按 Session 镜像：`start()`、`watchPendingInteractions`、`finishTurn`、`ensureTracking/releaseTracking` 等不再以 `hasActiveTurn(thread)` 决定是否跟随；`sessionStatus` 变化触发状态重新派生+必要时 reconcile。
- [x] **B4** 状态覆盖接入 UI：所有状态读取（卡片状态点、筛选/计数、`canFile`、停止按钮可见性、活跃判断）走派生状态；新增 zh/en i18n 文案（同步中、状态未知、历史不完整等）；权威 running 时即便 turns 暂时为空也展示运行中占位。
- [x] **B5** `consumeTurnEvent/turnOfEvent/turnOfLiveEvent/fold*` 接入 projector 结果；删除/停用“未知用户 rpcId 只清 activeTurn 不建轮”“`sessionContinues` 仅 error 覆盖”的窄逻辑，保留兼容字段读取。
- [x] **B6** `markStreamFailed` 不直接标 failed；改同步错误状态+重连/对账，真实失败仅由权威 `turn/end error` 或 idle 兜底说明。
- [x] **B7** 旧 `sessionContinues` 行为迁移：已有 error 轮标记在 idle 清除；新的通用续跑由镜像模型承担，不出现双状态；goal 现有 `goalRoundOf/pickGoalTurn` 兼容/被统一规则替代并验证 1210bd7 场景。
- [x] **B8** 扩 `smoke.mjs`：完成卡被 Session 外部 prompt 拉起→即时运行中→结束新 turn 含 report/changes；unknown rpc 同轮 steer 不重复；goal 跨轮/上轮 done 后再 goal；子 agent 唤醒开系统轮；注入不建轮；运行中 reload/断流重连；inactive/未知状态展示。
- [x] **B9** 批次 B 门：`pnpm build && pnpm test && pnpm smoke && git diff --check` 全过，原 202 项不回归。

## 3. 批次 C：本地动作与多客户端冲突自愈

- [x] **C1** 审核所有本地入口 `dispatch/reply/appendTurn/retry/refineTodo/startTodoImplementationFromRefine/startTurn`：创建 pending turn 记录 `requestId`、持久化；仅 `queued/starting/running` 非终态；不得自行 complete/fail（除确认未准入）。
- [x] **C2** `session.prompt` 超时/网络错误：先查 `session.state.queue` 与日志是否出现 requestId/rpcId；已出现→绑定权威轮；队列有→queued；确认都无→failed/timeout 可重试且不重复派发；smoke 覆盖。
- [x] **C3** `stop()` 回归：保留 `stopRequestedAt` 等待权威 `turn/end`、completed 覆盖停止请求、错误回滚仅归属本次请求、失败可重试提示；状态覆盖下运行中按钮/停止仍可用。`dropTurns/cancelQueuedTurn/steerQueuedTurn` 同理按 Host 队列/权威事件确认；不回归刚推送的 a29567b 修复。
- [x] **C4** `flushLedger` 的 `rev-conflict`：捕获本地未确认 turns/动作（requestId/agentTurn/pending），读取 Host 新状态后合并重试；若写入权被别端取得，立即对该 session `reconcileSession`，由日志补回已发出的 prompt；不能 `applyLedgerState` 无声吞掉刚发轮次。
- [x] **C5** smoke 增：两个 Board 实例并发写冲突+已发 prompt 最终一致；prompt 返回网络错但日志已接收；取消排队/停止失败/停止请求被 completed 覆盖；多客户端外部 prompt 只 owner 认领。
- [x] **C6** 批次 C 门：`pnpm build && pnpm test && pnpm smoke && git diff --check` 全过。

## 4. 批次 D：启动恢复、对账触发与历史回填

- [x] **D1** `start()/resumeAll()`：ledger boot 后对所有带 `sessionId` 的绑定卡读权威 state，cursor 落后或 running/pending 即对账；不仅恢复账本里原本 running 的轮。
- [x] **D2** 触发源：`sessionStatus` 变化、`visibilitychange` 可见、`online`、Host 重连、插件 reapply、本地动作完成、已知 running Session 每 10–15s 轻量 state 采样（single-flight、只 running/未终态）；空闲历史卡不轮询日志；切后台/不可见降频。记录防抖/generation/dispose。
- [x] **D3** 旧 `recoverBootTurn/reconcileBootTurns/reconcileIdleTurns` 与新 projector/mirror 协调：保留 idle 双确认兜底；日志不可读/压缩缺口时落明确 terminal/unknown 说明，不永久 running、不伪造成功。
- [x] **D4** 历史回填：对绑定到可读 Session 的旧卡从可用起点重放合并（只补缺失/未结算，不覆盖既有 report）；实现/触发一次性或惰性 backfill，标记 `projectionComplete:false` 的缺口展示提示。
- [x] **D5** 真机验收 LanoxWeb 样本：账本补出 turn 3（system，16:16:39–16:16:51 completed）和 turn 5（user，rpcId `668c59f1…`，16:28:48–16:31:44 completed，任务文本“现在回到要调整的部分…”及回答）；turn 1/2/4/6/7 保留不重复；卡片当前状态与 Session 一致。用只读查询/界面核验并记录证据，不伪造数据。
- [ ] **D6** 真机动态验收：新测试卡完成→Session 原生输入外部 prompt→卡片即运行中并新增轮→结束 done+回复；外部轮中刷新/重建插件→挂载后完整恢复；走卡片自己“继续”仍正常；双窗口冲突最终一致。
  - **部分完成/保留人工项**：自动化 smoke M1–M12 已覆盖等价流程；真机仅只读核验当前 LanoxWeb 账本/日志（§15.4）。未向用户真实 Session 注入测试 prompt 或创建真实测试会话，未做交互式双窗口真机操作。
- [x] **D7** 更新 `README.md`（§卡片状态/续跑口径 L285 附近、§轮次归属 L333 附近、状态覆盖与 cursor 对账说明）与 `docs/turn-cards-plan.md`（若有旧结论冲突，加已由 session-mirror-plan 取代的注记）；回写本方案/待办状态与验证记录。
- [x] **D8** 最终门：`pnpm build`、`pnpm test`、`pnpm smoke`、`git diff --check` 全过；`git status` 只含预期文件；本地提交但未获指示不打 tag、不 push、不改版本发布。

## 5. 交付物

- [x] **E1** 代码：`src/session-projection.ts`、`src/session-mirror.ts`、`src/client.tsx` 改造、必要 i18n、`client.js` 重建产物。
- [x] **E2** 测试：`test/session-projection.test.mjs`、`test/session-mirror.test.mjs`（如拆分）、扩充 `smoke.mjs` 与旧 helper 回归。
- [x] **E3** 文档：`README.md` 更新、本待办勾选、方案实施记录（含发现/偏差/真机证据）。
- [x] **E4** 向用户回报：基线/改动 commit、验证结果、未发布/未打 tag、剩余风险（或 Host side 后续加固建议）。


## 6. 收口记录（2026-12-21）

- 基线：实施开始于 `e019578`（方案文档提交；设计起点 `a29567b`）。最终改动见 `git status`/本地提交（未 push、未打 tag、未发布版本）。
- 单元测试：`pnpm test` 239 pass / 0 fail（旧 202 + 新 projection 26 + mirror 10 + Host 原子写测试 1）；两个新会话镜像测试文件单独 36 pass，Host 测试 15 pass。
- 构建/集成：`pnpm build` 成功；`pnpm smoke` exit 0（原回归全绿 + M1–M12 外部轮/steer/goal/system/backfill/owner/unknown/确认超时/取消失败/rev-conflict/断流/重载）；`git diff --check` 干净。
- 真机只读：LanoxWeb thread `4a420851-43df-4e30-a2d1-6e9ea4567ed0` 最终 11 轮（原 1/2/4/6/7 保留，补 3/5，后续真实 8–11 也完整），sync.cursor=1166，running=false/pending=false；详见方案 §15.4。
- 偏差/残留：真实 API `session.state`/`events`/`follow` 形状按方案 §15.2 记录；D6 交互式真机动态验收保留人工。Host 侧原子轮次写已在追加批次直接实施（见 §7 / 方案 §15.6）；仍不迁移为 Host 常驻镜像/单写者，旧客户端整行写与未调用新路由的场景仍有 last-write-wins 边界（残留见方案 §15.5）。


## 7. Host 侧原子轮次写补强（2026-12-21 追加完成）

- [x] **H1** Host 新增 `POST api/dispatch-board/turns/append`：SQLite 事务内按 id/requestId/agentTurn 归并，终态报告保护，active 不回退，steers 合并，thread updatedAt 取最大 / 新轮解除 filed，变化才 bump rev，不依赖 baseRev。实现与边界记录在方案 §15.6。
- [x] **H2** 客户端 `startTurn` prompt 前有界原子写首轮（旧 Host 404/超时回退）；`flushLedger` rev-conflict 先原子 upsert pending/dirty 轮再 fetch/合并/镜像对账/重试。
- [x] **H3** `smoke.mjs` fake Host 支持 `/turns/append` 与 afterAtomic 钩子；M10 断言实际命中 rev-conflict 后双方行保留、最后 done。`test/host.test.mjs` 增加原子合并/去重/终态保护/坏请求测试；门禁全绿（详见方案 §15.6）。
- [ ] **仍保留的人工/边界项**：D6 交互式真机动态验收；Host 常驻镜像/单写者迁移（不在第一版范围）。
