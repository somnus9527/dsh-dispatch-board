# 调度台待办第二阶段：一次性定时自动实施与无人值守（方案 + 实施清单）

- 日期：2026-12-15
- 状态：**已确认并实施（2026-12-16）**；实施记录见 §11
- 前置：[docs/todo-plan.md](./todo-plan.md) 的第一阶段（手动实施）已实施
- 一句话：待办可以在 DSH 运行期间按约定的一次性时间自动开一次实施；面板关着也能跑完并把状态、报告落库；无人值守时的权限、审批、超时、重试都有明确边界。

---

## 0. 读代码后的现状判断

| 事实 | 位置 |
|---|---|
| 第一阶段的「实施」全在客户端：待办卡按钮 → `board.createTodoRun` → `board.dispatch` → `applyControls` / `session.prompt`，再靠 `threads` 里的轮次状态派生 run 状态 | [`src/client.tsx`](../src/client.tsx) 的 `TodoCard.launch`、`Board.dispatch`、`reconcileTodoRuns` |
| Host 半边目前只有账本 store、路由、`dispatch_todo` 工具、`dispatch-todo` skill，**没有主动派发能力** | [`index.js`](../index.js) 的 `createTodoStore`、`apply` |
| `TodoPolicy.schedule` / `retry` / `notify` / `approval` 只是预留字段，代码不读不写；`createRun` 明确拒绝 `trigger !== 'manual'`；`TodoRun.trigger` 目前只会是 `manual` | [`index.js`](../index.js) `createRun`；[`src/todo.ts`](../src/todo.ts) `TodoPolicy` / `TodoRun` |
| 已知限制（第一阶段接受）：**面板关闭期间 run 状态和报告快照不落库**，下次打开面板才按 session 日志补写 | [docs/todo-plan.md](./todo-plan.md) §7.2、§11 |
| 当前安装的 DSH 0.3.0-rc.2 有这些 Host 服务：`sessionController`（`create` / `selectModel` / `prompt` / `state` / `wait` / `observeState` / `follow` / `cancel`）、`agents`、`sessions`（`flush`）、`permissionPresets`、`approval`、`commands`、`tools`（含 `guard`）、`workspaceRegistry`、`timer` | `cordis_inspect` Host Service 目录（当前运行时核对） |
| `sessionController.prompt` 对同一个 `requestId` 是幂等的：同一会话里已有这个 `requestId` 的 user 消息时，直接返回 `accepted: true`，不再投一遍 | DSH `dsh-api-session-controller` 的 `prompt` / `hasPromptRequest` 实现 |
| 权限档是「sandbox + approval」的组合；`auto` 是自动审查集成注册的保留档，自动审查缺省关闭；`auto + approval never` 是官方支持的组合（只读/工作区写档也一样可以通过 `approval.setPolicy` 固定 `never`） | `permissionPresets` / `dsh-experimental-auto-review` README |
| DSH 自带 `ctx.schedule` 有一次性和周期任务、重启补发、`new_once` 目标、投递回执 | DSH `dsh-schedule` 文档 + 源码 |

由此得到三个结论：

1. 只加一个定时器是不够的。**自动实施要求把「发起、跟踪、落状态/报告」从面板搬到 Host**；否则关掉面板就什么都不会发生。
2. 不直接用 `ctx.schedule` 的语义做待办调度：它过点就按自己的规则补发，没有「超过 24h 记 missed 不执行」、没有同 workspace 自动 run 串行排队、没有待办权限预检，也不产出 TodoRun 快照。**调度状态机放在插件自己的 Host 半边**，原生 schedule 只当参考。
3. 「Host 能不能完整重走客户端的创建会话 → 设置模型/权限 → 发 prompt」是最大不确定项，**开工第一件事是 spike，验证通过后才铺调度器**（见 §8 S0）。

---

## 1. 第二阶段范围

**做成**

1. 一次性定时启动（只做 `at` 这一种；没有周期）。
2. Host 侧调度：面板关闭也按点触发；重启后补跑 / 判 `missed`；同一计划只触发一次；同 workspace 自动 run 串行。
3. Host 侧发起和跟踪自动 run：新建会话、应用模型/强度/预设/权限、发送 `composeTodoPrompt` 的文本、跟踪本轮状态，落 `report` 快照与 `endedAt`。
4. 无人值守安全：审批策略固定 `never`、权限预检、禁止会等人回应的交互工具、运行超时。
5. 失败自动重试（默认 0 次；每次重试是一条新的 run）。
6. 面板：设置/修改/取消定时，设重试次数与超时，显示定时状态、blocked 原因、重试信息。
7. 兼容、测试与文档。

**明确不做**

- 周期任务（每天/每周/cron/rrule）。
- 按消息、Decision 或全局规则触发待办；不接 Decision 模型。
- IM 通知、IM 审批桥、IM 入站建待办（`notify` / `approval` 字段继续只留不读）。
- 自定义报告模板 UI、日历视图、硬删除、多端同步、多 Host 调度。
- 不改普通派单的 prompt 行为和第一阶段手动实施的语义。

---

## 2. 口径

### 2.1 已确认 / 沿用的口径

- **一次性定时**：每个待办同一时间只有一条计划；触发后即消费掉（`fired`），要再定时就重新设时间。
- **补跑**：到点时 DSH 没运行或电脑睡了，下次启动时补跑一次；**距计划时间超过 24h 则记 `missed`，不执行**。
- **自动并发**：同一 workspace 的自动 run 串行排队，不同 workspace 可并行；**手动触发不受队列限制**，但面板提示同 workspace 有自动任务在跑。
- **权限**：沿用 DSH 原生四档；自动触发**默认只允许只读、工作区内修改两档**；自动审查（无沙箱）、完全权限必须由待办显式放行。
- **审批**：自动 run 创建后把审批策略固定为 `never`；手动 run 的原生审批不变。
- **不接 Decision**：需要上下文判断时用 DSH 官方自动审查（`auto` + `never`）；环境没启用自动审查时预检直接失败，不静默降级。
- **失败重试**：默认 0 次；每次重试都是独立的新 run。
- **报告**：完整过程仍以 session log 为准；SQLite 存最终回复快照 + 有限的关键步骤摘录，不复制整份 transcript。
- **完成语义**：run 成功不自动把待办标 `done`；`rerunnable` 的语义不变。

### 2.2 本方案拟定的默认值（有异议再改）

| 项 | 默认 |
|---|---|
| 调度 tick | 15 秒；apply 时立即扫一次 |
| 单次自动 run 超时 | **60 分钟**，按待办可调（`timeoutMs`） |
| 自动重试退避 | 第 n 次失败后等 `min(60s × 2^n, 15min)`（1m / 2m / 4m…最大 15m） |
| 高权限放行 | 每个待办一个「允许该权限档无人值守执行」勾选，默认关；不设全局开关 |
| 到点但前置条件不满足 | 记 `blocked` + 原因，**不创建 run**；不发生 `missed`；重新设时间才能再触发 |
| 到点但已有活动 run / 同 workspace 有自动 run | 保持 `armed` 等下一次 tick（不做 `blocked`） |
| 手动实施 | 不自动取消已定时的计划；到点按当时状态重新判断。**手动实施会取消尚未到期的自动重试** |
| 待办改成 `done` / `dropped` | 自动取消 `armed` 的计划 |
| 时间存法 | SQLite 存 epoch 毫秒；面板按本地时区显示和输入（`datetime-local`） |

---

## 3. 数据模型（增量，不改旧表）

### 3.1 新表 `todo_schedules`

一条待办至多一条计划（key = `todoId`）。调度状态不是可编辑的策略默认值：**不放在 `TodoPolicy` 里**，避免编辑待办或两个窗口互相覆盖时把状态改坏。旧记录里的 `policy.schedule` 不读也不报错。

```ts
type TodoScheduleState = 'armed' | 'blocked' | 'fired' | 'missed' | 'cancelled'

interface TodoSchedule {
  v: 1
  todoId: string
  at: number                 // 计划触发时间，epoch ms
  state: TodoScheduleState
  createdAt: number
  updatedAt: number
  firedAt?: number
  runId?: string             // fired 时对应的 TodoRun
  reason?: { code: string; message: string }  // blocked 的原因
}
```

```sql
CREATE TABLE IF NOT EXISTS todo_schedules (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

### 3.2 `TodoPolicy` 正式化的字段

```ts
interface TodoPolicy {
  // ...现有字段不动...
  retry: { max: number }                     // 默认 { max: 0 }
  timeoutMs: number                          // 自动 run 的单次时长上限；默认 60 * 60_000
  unattended: { allowHighPermission: boolean } // 默认 false
  notify?: unknown                            // 继续只留
  approval?: unknown                          // 继续只留
}
```

- 原来的 `TodoPolicy.schedule` 占位不再使用（改由 `todo_schedules` 承载）。
- `resolveTodoPolicy` 快照里一并带上 `retry` / `timeoutMs`（run 保留启动时的实际策略快照）。

### 3.3 `TodoRun` 新增字段

```ts
interface TodoRun {
  // ...现有字段不动...
  trigger: 'manual' | 'schedule' | 'retry'
  scheduledFor?: number      // 这次 run 对应的计划时间（schedule 触发）
  retryOf?: string           // 上一条失败 run 的 id
  retryIndex?: number        // 首次为 0；第 1 次重试为 1，依此类推
  nextRetryAt?: number       // 失败后等待自动重试的时间；被认领或人工干预后清掉
  steps?: Array<{ kind: 'tool' | 'note'; name?: string; summary: string }>
                             // 关键步骤摘录；最多 ~20 条，每条摘要截断到 ~200 字
}
```

- run 状态仍是 `queued / running / needs-input / succeeded / failed / cancelled`；**不新增 `missed` 状态**——`missed` 是计划的终态，不是 run。
- 自动 run 不会留 `needs-input`：一旦发现会话在等人（审批/提问）→ 结束为 `failed`，`failure.kind = 'needs-human'`。
- `failure.kind` 在现有 `{kind, message}` 上扩展分类：`dispatch`、`error`、`needs-human`、`timeout`、`cancelled`、`interrupted` 等。
- 老 record 缺字段时 normalize 补默认（retry 0、timeout 默认值、unattended false），**不升数据版本号**（仍是 `v: 1`，纯增量字段）。

---

## 4. 调度状态机与 Host 执行

### 4.1 计划状态转换

```
arm(at)            -> armed
armed   at <= now  -> fired      （事务里同时创建 queued run）
armed   now-at > 24h -> missed   （不创建 run）
armed   前置条件失败 -> blocked  （不创建 run，记 reason）
armed   同 todo/同 workspace 忙 -> 仍 armed，下个 tick 再判
armed/blocked -> cancelled       （用户取消 / 待办 done / dropped）
任意状态 + 设新 at      -> armed
```

- `blocked` 是这一次计划的终态；用户改期 = 设新的 `at`，重新 `armed`。
- 用户点「实施」仍走原手动路径；手动已成功的待办（且 `rerunnable=false`）到期 → `blocked`，原因写「已成功实施过，需先开启可重复执行」。

### 4.2 tick 的判定顺序（纯函数，可单测）

每个 tick 输入 `now`、todos、schedules、runs、可用的 workspace / permission 目录，输出「该标 missed / blocked / 留给下次 / 认领成 run」：

1. 过滤 `state === 'armed' && at <= now`，按 `at` 升序。
2. `now - at > 24h` → `missed`。
3. 前置条件：
   - todo 存在且 `stage === 'open'`；
   - workspace 仍存在；
   - `permission` preset 仍可用（空按 `workspace-write` 处理，写回实际值）；
   - 选了 `auto` / 完全权限时 `unattended.allowHighPermission === true`；选了 `auto` 还要确认自动审查确实可用；
   - 没有成功过、或 `rerunnable === true`。
   任一不满足 → `blocked` + 明确 code/message。
4. 忙：该 todo 有活动 run，或存在同 workspace 的**自动**活动 run（`trigger` 是 `schedule` 或 `retry` 且状态是 `queued/running/needs-input`）→ 本 tick 不动。
5. 都不挡 → **一个 SQLite 事务里**：创建 `queued` run（快照 brief / policy / prompt，`trigger: 'schedule'`, `scheduledFor: at`），把 schedule 改成 `fired`（写 `runId`、`firedAt`）。事务外再发起真实会话。
6. 同一 tick 内同 workspace 最多认领一条；不同 workspace 可以在同一 tick 各领一条。

### 4.3 同 workspace 串行

- 判断用 run 快照里的 `brief.workspaceId`（不是待办当前值），所以改 workspace 不会破坏正在跑的队列。
- 手动 run 不排队：按钮照常可用；若同 workspace 有自动 run 在活动，卡片上给一句**非阻断**提示「同一 workspace 有自动任务在跑，手动实施仍可进行」。
- 队列等待期间如果 `now - at > 24h`，仍按 §4.2 的 missed 规则处理。

### 4.4 Host 发起一次自动 run

1. `sessionController.create({ workspaceId, sessionId, agentPreset })` 新建会话（没有 `agentPreset` 就用默认）。
   - **先 mint sessionId 并写进 run，再调用 create**；崩溃后重启用同一个 sessionId 续，不另开第二条会话。
2. `sessionController.selectModel`（有 model / effort 时，格式同客户端：`provider/model` + `reasoningEffort`）。
3. 应用 `permission`：走与客户端同样的权限入口（`/permission <preset>` 或 `permissionPresets`），然后 `approval.setPolicy(agent, 'never')` 把审批策略压成 never。**顺序必须是先选权限档、再压 approval**（选档会重置审批 knob）。
4. 把该 session 加入「无人值守会话集合」，`tools.guard` 对该集合拦截 `ask_user_question`、`exit_plan_mode`（会等人回应的工具）；返回明确的拒绝原因。
5. `sessionController.prompt({ sessionId, requestId: 'todo-run:' + run.id, mode: 'queue', content: [{ type: 'text', text: run.prompt }] })`。
   - requestId 固定到 run，**同一条 run 重试 prompt 不会发第二遍**（DSH 自己按 requestId 去重）。
6. 写一条与手动实施同形的 `threads` / `turns` 账本记录（标题用待办标题，turn 带 `requestId`），把 `threadId` / `startTurnId` / `sessionId` 写回 run。这样「查看过程」仍能优先落到任务卡，卡不在时用 `sessionId` 打开会话。
7. 启动 Host 侧 watcher（见 §4.5）。

> 这串调用里的 `sessionController` 方法、`approval.setPolicy`、`tools.guard` 都是当前 DSH 存在的 Host 服务；它们从插件 Host 上下文实际调用的效果由 S0 验。**任何一步失败都不能静默降级成别的权限或默认模型**：已创建 run → 写 `failed` + `failure`；未创建 run（计划 preflight）→ `blocked`。

### 4.5 跟踪 run 状态、报告与结束

- prompt 被接受后，用 `sessionController.follow` / `observeState` / `wait` + `events` 跟踪**这一轮**：按 requestId 找到 own 的 user message → `turn/start` → `turn/end`。只跟踪 run 级信息，不复刻面板的流式过程渲染。
- 终态：
  - `turn/end completed` → `succeeded`，`report` = 该轮最后的 assistant 消息文本；`endedAt` 取 `turn/end` 时间。
  - `turn/end error / blocked / interrupted / max-tokens` → `failed`，`failure.kind` 取对应 endReason（能拿到 message 的就带上）。
  - 任何时刻 `state.pendingInput` 非空 → `failed` + `kind: 'needs-human'`，并取消这一轮。
  - 超过 `timeoutMs` → `sessionController.cancel({ sessionId })` → `failed` + `kind: 'timeout'`；保留已有部分 `report`。
  - 用户主动停（沿用任务卡的停止）→ `cancelled`。
- **收尾**：run 到终态后，把该 session 移出无人值守集合（工具 guard 失效），并重新选一次同一权限档恢复它原本的 approval 默认（例如 ask）。之后用户手动进会话继续，是原生行为。
- `report` 和 `steps` 直接由 Host 写 `todo_runs`，**不依赖面板打开**。`steps` 从本轮 `tool/call` 事件里取工具名 + 截断的参数摘要，另加少量 assistant 短句；有上限、绝不存整份 transcript。
- 成功后仍不把待办改 `done`。

### 4.6 重启 / 崩溃恢复

- apply 时先扫一遍：
  - `armed` 且已过点 → 走 §4.2（≤24h 补跑，>24h missed）。
  - 未完成的自动 run（`queued/running/needs-input`）：
    - 有 `sessionId` → 读 `state` 与 session 日志：仍在跑 → 重新挂 watcher；已 idle → 按日志补齐终态（成功取报告，失败写 failure）。
    - `queued` 且会话还没建立 → 用同一 `sessionId` / 同一 run 重走 §4.4；同 requestId 的 prompt 不会重复投递。
  - 已经空闲再也不会自己动起来的 run → `failed`（`interrupted`），交给重试规则。
- 每条 run 的状态写入都幂等（patch 只写变化的字段）；面板侧原来的 `reconcileTodoRuns` 保留为手动 run 的对账路径，自动 run 不再靠它。
- 这套恢复只保证「同一条 run 不重复投 prompt」；**没有**并行多 Host 的分布式锁（本阶段不做）。

### 4.7 自动重试

- 适用范围：由 `schedule` 或 `retry` 触发的 run 失败后。
- **可重试**：`error`（turn 正常结束在 error）、`dispatch` 这类瞬时失败、`interrupted`。
- **不重试**：`needs-human`、`timeout`、`cancelled`、`blocked`（以及权限被拒这类不是 error 的终态）、`max-tokens`。分类从结构化 endReason / failure.kind 来，**不靠错误文案猜**。
- 确定要重试时，给失败 run 写 `nextRetryAt = endedAt + backoff(retryIndex)`；调度器把它当成一条「到点的重试」，与定时计划**共用**同 workspace 串行、活跃 run 检查和认领逻辑。
- 认领后：新 run `trigger: 'retry'`、`retryOf: 原 run.id`、`retryIndex: 原.retryIndex + 1`，**从待办此刻的内容/策略重新快照**，新会话、新 thread。上一条的 `nextRetryAt` 清掉。
- 次数上限是 `todo.policy.retry.max`（自动重试次数，不含首次）。到上限就不再排。
- 用户手动点「实施」、改阶段为 done/dropped、或改待办导致不再符合条件 → 清掉未到期的 `nextRetryAt`（人工接管优先）。scheduler 只对「最新的一条 run」做重试决策，存在更新的 run 就跳过旧 run 的 `nextRetryAt`。

### 4.8 与现有手动路径的关系

- `composeTodoPrompt` / `resolveTodoPolicy` / `deriveTodoRunPatch` 等沿用；自动 run 与手动 run 共用同一个 store 的 run 创建和不变式（同待办一条活动 run、一条线程只属一条待办、`rerunnable` 规则）。
- 手动实施路径（`Board.dispatch`、预览、草稿）**不改 prompt，不改成功标准**。
- `createRun` 仍不让 HTTP 客户端伪造 `trigger`（客户端只能创 manual）；调度器走 store 内部方法。

---

## 5. Host 接口（建议形状）

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/dispatch-board/todos` | 返回值扩为 `{ todos, runs, schedules }`（向后兼容，多一个数组） |
| POST | `/api/dispatch-board/todos` | 新增 `op: 'schedule'`（`id`, `at`）与 `op: 'unschedule'`（`id`）；`update` 继续处理 `policy.retry / timeoutMs / unattended` |
| POST | `/api/dispatch-board/todo-runs` | 不变（`create` / `update`）。客户端只创 manual；`trigger` 不接受客户端设定 |

- Host 校验：`at` 必须是有限数字且严格在将来；id 存在；重复设时间 = 改期（重置为 `armed`）；`unschedule` 只改状态。
- 读时 normalize：坏计划跳过并写 Host 诊断日志，不让面板挂；旧库自动建 `todo_schedules`，旧表不动。
- 调度器的成功/失败要写 Host 诊断日志（不写进待办正文）。

---

## 6. 面板改动

### 6.1 编辑表单：「自动实施」区

- [ ] 一次性定时时间 `datetime-local`（可清空）；保存时校验必须是将来。没有 workspace 时不允许设定时，并说明原因（与「未就绪不能实施」一致）。
- [ ] 失败自动重试次数：整数，默认 0。
- [ ] 单次运行超时（分钟）：默认 60。
- [ ] 「允许该权限档无人值守执行」勾选：只在 `auto` / `danger-full-access` 权限档下显示，默认关；不勾时保存定时可以，但到点 `blocked` 并说明。**换权限档时该勾选清零，要重新确认**。
- [ ] 启用定时时，权限档为空按「工作区内修改」写入实际 preset key，不留给会话默认（自动 run 必须可预检）。
- [ ] 中英文文案都补；`client.js` 重新 build。

### 6.2 待办卡片

- [ ] 计划行：`自动实施：<时间>` + 状态标签（已定时 / 已错过 / 已阻止 / 已取消 / 已触发 / 待重试）。
- [ ] `armed`：显示「还有…」；提供「取消定时」「改期」（改期走编辑）。
- [ ] `blocked`：显示具体原因（如「workspace 未就绪」「该权限档需先勾选允许无人值守」「自动审查不可用」），并引导编辑。
- [ ] `missed`：显示已过期未执行；仍可手动「实施」。
- [ ] run 历史：触发来源区分「手动 / 定时 / 自动重试」；显示重试次数、下次重试时间、超时失败。
- [ ] 同 workspace 有自动 run 时，手动实施按钮照常可点，旁边给非阻断提示。
- [ ] 自动执行服务不可用时（`sessionController` 等缺失）：定时设置禁用并说明「自动实施不可用」，手动实施和账本仍可用。

---

## 7. 测试与验收

### 7.1 自动化测试

- [ ] 纯函数：`now` 边界（`at == now`、`now-at == 24h`、超 1ms）、blocked 各种原因、同 workspace 排队、不同 workspace 并行、同 todo 活跃 run 等待、missed、取消/改期。
- [ ] store：旧库自动建表、旧数据仍在；schedule arm/cancel/claim/missed 的原子性；重复 claim 只成功一次；坏记录跳过；`trigger` 校验；run 新字段 normalize。
- [ ] Host 假服务（注入假 sessionController / approval / tools）：`create → selectModel → permission → approval never → prompt` 的调用顺序；`requestId` 复用不二次投递；成功/失败/needs-human/timeout；report 快照与 steps；收尾恢复 approval / 移出 guard；重启恢复不重复。
- [ ] 重试：默认 0；可重试分类；退避与上限；每次都是新 run（`retryOf` / `retryIndex`）；手动实施清 pending retry。
- [ ] 回归：普通派单 prompt 完全不变；第一阶段手动实施/预览/报告/`rerunnable` 测试保持全绿。
- [ ] `pnpm smoke`：编辑表单设定时/取消/改期/超时/重试；卡片状态渲染；blocked/missed 提示；trigger 文案。

### 7.2 验收清单

- [ ] 待办设 T 时刻一次性定时。**关掉面板**，到点 Host 自动新建会话、按待办策略派发，run 卡上显示「定时」；**只产生一条 run**。
- [ ] T 时 DSH 没运行：启动后 ≤24h 补跑一次；>24h 显示 `missed`，没有 run。
- [ ] 同一 workspace 两条自动任务到点串行；不同 workspace 可并行；手动实施不被拦，只有提示。
- [ ] 到点前置条件不满足（无 workspace / 无 preset / 已成功且不可重跑 / 高权限未放行 / 自动审查不可用）→ `blocked` 有原因、无 run；改期后能重新 armed。
- [ ] 自动 run 用待办策略：model/effort/preset/permission 正确；审批策略是 `never`；`auto` 档缺自动审查时预检失败，不降级；`auto` / 完全权限需显式勾选。
- [ ] 自动 run 调 `ask_user_question` / `exit_plan_mode` 被拒；出现 pendingInput 时 run 以 `needs-human` 失败，不挂起。
- [ ] 超时取消该轮，run 落 `failed` + `timeout`；不自动重试。
- [ ] 重试次数默认 0；设了次数时按退避最多重试到上限，每次是独立 run；权限被拒/取消/超时/等人不重试；手动实施后不再自动重试。
- [ ] run 成功仍不自动把待办标 `done`；`rerunnable` 规则不变。
- [ ] Host 自己落 report / steps / endedAt / failure，面板关闭或重启后仍在；完整过程去 session log 看。
- [ ] 查看过程能到任务卡，卡不在时用 sessionId 打开会话。
- [ ] 旧库打开后老待办仍可用；缺新字段的旧 record normalize 正常；`pnpm test` / `build` / `smoke` 全绿。
- [ ] 实际 DSH 走一遍：设 1 分钟后的定时 → 关面板 → 到点看 run 成功/报告 → 重启（含断点恢复） → 数据仍在。
- [ ] README 与本文件实施记录更新；只在本地提交，不 bump 版本。

### 7.3 第一阶段补验（开工前顺手做，不算第二阶段范围）

- [ ] 真实会话里说「记到调度台待办」→ skill + `dispatch_todo` → 面板看到 → 重启仍在。
- [ ] 真实面板上的刷新/重启后 run 状态对账、`needs-input` 在任务卡应答。
- [ ] 跨 workspace 添加 → 实施 → 报告查看的真实 DSH 端到端。

---

## 8. 实施批次（建议提交顺序）

### S0：Host 自动执行通道 spike（先做，不通就停）

- [ ] 在真实 Host 上下文里用 `sessionController.create` 建一个带 workspace 的会话；`selectModel`；应用 permission preset；`approval.setPolicy(agent, 'never')`；`tools.guard` 拦截 `ask_user_question`；`prompt` 一次；`follow` / `state` 看它跑完；`cancel` 能停。
- [ ] 验证同 `requestId` 重复 `prompt` 不会多一条 user message。
- [ ] 验证 Host 重启后 session state / session id 读取 / 会话是否还在的判法。
- [ ] 把结论写回本文件末尾的实施记录，再开始 B1。任何一步不行，改方案而不是假装能做。

### B1：数据模型 + store + 调度判定

- [ ] `todo_schedules` 新表与 store：list / arm / cancel / claim / missed / blocked；与 run 的原子事务；旧库兼容。
- [ ] `TodoPolicy.retry / timeoutMs / unattended`，`TodoRun.trigger / scheduledFor / retryOf / retryIndex / nextRetryAt / steps`；normalize 与校验。
- [ ] 全量纯函数 `planScheduleTick`；单元测试覆盖 §7.1。
- [ ] 新路由 ops + `GET /todos` 返回 schedules。

### B2：Host 自动执行通道

- [ ] 从 run 发起：mint sessionId → create session → 应用 model/effort/permission/preset → approval never → prompt（固定 requestId）→ 写回 run / thread / turn。
- [ ] Host watcher：turn 起止、报告快照、failure 分类、needs-human、取消、结束清理；超时取消。
- [ ] 重启恢复：已过点计划、未完成 run、已经 idle 的 run。
- [ ] 测试用假 Host 服务；不改手动路径。

### B3：无人值守安全

- [ ] 权限预检（preset 可用性、auto 审查可用性）、高权限 opt-in 判定。
- [ ] 无人值守会话集合 + `tools.guard` 拦截交互工具；终态恢复 approval / 解除 guard。
- [ ] 超时默认值与边界；`timeout` 失败不重试。

### B4：自动重试

- [ ] 失败分类 → 是否可重试 → `nextRetryAt` + 退避。
- [ ] 认领重试 → 新 run（trigger retry / retryOf / retryIndex）→ 共用队列/预检。
- [ ] 上限、人工接管清 pending retry；测试。

### B5：面板与 i18n

- [ ] 编辑表单的「自动实施」区（定时、重试次数、超时、高权限勾选）。
- [ ] 卡片的定时状态、blocked 原因、取消/改期、trigger 标签、重试信息、同 workspace 提示、服务不可用态。
- [ ] `pnpm build` 更新 `client.js`；`smoke.mjs` 流程；中英文文案。

### B6：收尾与真实验收

- [ ] 完整 `pnpm test` / `pnpm build` / `pnpm smoke`；实际 DSH 端到端（§7.2）。
- [ ] README 更新；本文件填实施记录；检查 `client.js` 与源码一致；本地提交，不推送、不 bump 版本。

---

## 9. 风险 / 要在 S0 或设计里钉死的点

1. **Host 调用链**：`sessionController.*` 是带 `@Remote` 的服务方法，Host 直接调是否都能过权限/上下文校验；不行就看 `ctx.agents` / `ctx.sessions` / `permissionPresets.set` 的原生入口，S0 先证。
2. **审批策略的持久与恢复**：`approval.setPolicy(agent,'never')` 是否跟 session 持久；结束后恢复 preset 的 approval 要验证不会把 sandbox 改坏。
3. **pendingInput 的检测**：`state.pendingInput` / follow 事件能否稳定识别 approval/question；不能识别时宁可按「超时」收口，不要一直挂着。
4. **guard 的作用范围**：`tools.guard` 是全局注册，必须只按「无人值守会话集合」生效，不能误拦用户手动会话；任务终态必须移除。
5. **写入竞争**：面板和 Host 都可能写 `threads/turns` 与 todo；自动 run 的 thread/turn 由 Host 写，面板的对账是幂等修复；todo 策略编辑与调度 claim 分开（计划状态独立表）。
6. **重复执行**：`requestId` 只保同一条 run 不重复投递；新 run 仍是新 requestId。重启恢复要保证不会在 `create` 失败后反复新建会话（先 mint sessionId 写 run）。
7. **时间与睡眠**：tick 用 wall clock 比较，不依赖定时器准点；启动后立即补一次。
8. **作用域克制**：本阶段不碰 IM、Decision、周期、日历、模板 UI；`notify` / `approval` 字段继续只留。

---

## 10. 交接 prompt（可直接复制到新会话）

```text
仓库 /Users/somnuszyy9527/workspace/test/dsh-dispatch-board，是 DSH 调度台插件 dsh-dispatch-board。先读 docs/todo-plan.md（第一阶段已实施）、docs/todo-auto-plan.md（本文件，第二阶段方案）、README.md、index.js、src/todo.ts、src/client.tsx 的 todo 相关代码，按本文件实施第二阶段。

范围：一次性定时自动实施（只做 at，不做周期）+ Host 侧调度与自动发起/跟踪 + 无人值守安全（审批 never、权限预检、禁交互工具、超时）+ 失败自动重试（默认 0）+ 面板设置/显示。不做周期、规则/Decision、IM、模板 UI、日历、硬删除；不改普通派单 prompt，不改手动实施语义。

先做 S0：在真实 Host 上下文验证 sessionController.create/selectModel/prompt/state/follow、permissionPresets、approval.setPolicy、tools.guard 的 Host 调用链，以及同 requestId 重复 prompt 不重复投递；通过后再按 B1→B6 实施。核心口径：补跑 ≤24h、>24h 记 missed；同 workspace 自动 run 串行，手动不排；自动 run 的 approval 固定 never；auto/完全权限需待办显式放行，auto 缺自动审查时 blocked 不降级；超时 60 分钟默认；重试新 run；report / steps 由 Host 自己写，不依赖面板；成功不自动 done；旧数据只增字段/表。验证：pnpm test、pnpm build、pnpm smoke 全绿 + 真实 DSH 关面板定时、重启补跑/恢复。只本地提交，不推送；README 与本文件实施记录更新。
```

---

## 11. 实施记录

2026-12-16 完成，实现针对运行中的 DSH **0.3.0-rc.2**。实现提交见下方的 `05e440a`（只本地提交，未推送，未 bump 版本）；README 与本节随后文档提交。

| 批次 | 状态 | 提交 | 验证 |
|---|---|---|---|
| S0 Host 调用链 spike | 完成 | 一次性 spike，不提交（临时 DSH_HOME 已删） | 真机 0.3.0-rc.2：create → selectModel → permissionPresets.set → approval.setPolicy(never) → tools.guard（checkGuards 命中）→ prompt（同 requestId 两次只一条 user/message，source.rpcId 唯一）→ follow + wait → cancel（turn/end aborted/user）。重启后 state cursor / events 可读，agents.get(sessionId) 为 undefined（冷），用 state/events 判断冷热。 |
| B1 数据模型 + store + 调度判定 | 完成 | `05e440a` | `todo_schedules` 表 + `planTodoAutoTick` 纯函数；`pnpm test` 94/94；旧库兼容、normalize、schedule/unschedule/claim/blocked/missed 路径。 |
| B2 Host 自动执行通道 | 完成 | `05e440a` | 假 Host 服务全链路：create → selectModel → permission → approval never → prompt 顺序；requestId 幂等；report/步骤/endedAt 落库；写 threads/turns；重启对账。 |
| B3 无人值守安全 | 完成 | `05e440a` | permission / auto-review 预检、高权限 opt-in、guard 只对无人值守会话生效、终态恢复同档预设（真实日志 approval 回到 ask）、pendingInput → needs-human、timeout 取消且不重试。 |
| B4 自动重试 | 完成 | `05e440a` | 重试 0 默认、error/dispatch/interrupted 可重试、1m→2m→4m…上限 15m、新 run 带 retryOf/retryIndex 并重新快照；手动实施/编辑/改阶段/重新定时会清 pending retry。 |
| B5 面板与 i18n | 完成 | `05e440a` | 自动实施表单、时间/重试/超时/高权限、卡片状态/原因/改期/取消、trigger 与重试时间、steps 摘要、同 workspace 提示、服务不可用态；`pnpm build` + `pnpm smoke`。 |
| B6 收尾与真实验收 | 完成 | `05e440a` | `pnpm test` / `pnpm build` / `pnpm smoke` 全绿；真实 DSH 临时 web 组合、真实模型走完，README 与本节更新。 |

**自动化结果（2026-12-16）**

- `pnpm test`：94 条，94 pass，0 fail。
- `pnpm build`：重新生成 `client.js`。
- `pnpm smoke`：通过，含自动实施表单、取消/改期、blocked/missed/fired、trigger/重试/timeout/steps、同 workspace 提示、auto unavailable。

**实际 DSH 验收（临时 DSH_HOME，独立 profile，真实 deepseek-account 模型）**

- 不开面板只用 Host API 给待办设定时（18 秒后）：到点自动新建会话并 run 成功，`report = "AUTO_E2E_OK"`，`trigger = "schedule"`，恰好一条 run、schedule `fired`，Host 写了 thread/turn 行（turn 有 requestId / report / promptSeq / agentTurn）。模型为 `deepseek-account/deepseek-flash`，权限 `workspace-write`（待办空权限由 arm 固定），审批策略 `never`。
- 进程重启后：todo、run、schedule、报告、thread/turn 仍在；重启后再设 3 秒后定时，再次成功。真实 session 日志里 run 结束前的 approval 事件为 `never`，终态由 Host 重新选同一 preset 后恢复为 `ask`。
- 断点恢复：到点 run 正在进行（模型已 `tool/call` 调 `bash sleep 45`）时 `SIGKILL` Host；重启后启动即对账，run 落 `failed / failure.kind = interrupted`（保留 `steps: bash sleep 45` 与 `endedAt`），不会重投；session 日志的该 requestId 仍只有一条 `user/message`。重启后第三次自动 run 成功。
- time/24h 边界、同 workspace 串行、不同 workspace 并行、missed、高权限 blocked、auto review 不可用等需要长时间等待或不可组合的条件，由 `test/todo-auto-pure.test.mjs` 的纯函数用例与 `test/todo-auto-host.test.mjs` 的假 Host 服务覆盖，没有在真机重复等待 24h。

**偏差与备注**

- `TODO_MIN_TIMEOUT_MS` 取 1000ms（API 校验），面板按「分钟」录入且最小 1 分钟；默认仍为 60 分钟。
- 调度器把「重试已排到上限」与「有更新的 run 取代旧重试」也落成 `stop-retry` 动作并清 `nextRetryAt`，避免空转；`armSchedule` 也视作人工接管而清 pending retry（方案只明确手动实施/编辑/改阶段）。
- 真机 S0 发现：临时 profile 的 `agentDefaultModel.currentSelection()` 指向不在 catalog 的 `deepseek-official/deepseek-flash`，所以自动 run 的模型策略必须在 `policy.model` 里给 catalog 可用的 `provider/model`（本次为 `deepseek-account/deepseek-flash`）；空模型时按方案沿用会话默认，不在 Host 静默换模型。预检仍覆盖方案列出的权限 / 高权限 / auto review / rerunnable / workspace；模型在 dispatch 时失败会落 `failure.kind = dispatch`。
- 临时 S0 spike 与真实 E2E 用的 `.s0-home`（含凭据 symlink）已删除，没有提交；`pnpm test` / `build` / `smoke` 不依赖它们。
