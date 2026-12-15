# 调度台待办（可执行任务简报）方案与第一阶段实施清单

- 日期：2026-12-15
- 状态：**第一阶段已实施（B1–B5，2026-12-15）**；`pnpm test` 74 项、`pnpm build`、`pnpm smoke` 全绿。真实 DSH 内已确认 `dispatch_todo` 工具与 `dispatch-todo` skill 完成注册并出现在运行中的目录里；standard / designer / 自定义预设在界面上的逐一验证与整机重启恢复未做（见 §12 备注）。
- 范围：`dsh-dispatch-board` 插件（Host 半边、面板、工具与 skill）；不改 DSH 源码。
- 一句话：给调度台加一个持久化的待办清单；任意会话可通过 skill + 工具把事项记成可执行的 brief；待办可启动一次手动实施，每次实施都留下可回看的 run 与实施报告。

---

## 0. 已核实的现状

| 事实 | 位置 |
|---|---|
| Host 半边已有 SQLite 账本，库在 `$DSH_HOME/storages/dispatch-board.db`，行存 `threads` / `turns` / `meta` / `roots`，全部是 key + JSON value | [`index.js`](../index.js) |
| Host 路由都是 exact route，走 `ctx.connection.fetch.register`；已有 `/health` `/state` `/write` `/roots` `/import` `/export` | [`index.js`](../index.js) |
| 面板是纯客户端；派发、轮次、审批/提问应答、账本同步都由客户端的 `Board` 驱动，Host 只存账本 | [`src/client.tsx`](../src/client.tsx) |
| 现有派单不加工 prompt：只有交接简报会插在任务前面，普通派单没有信封、工作区行或格式要求 | [`README.md`](../README.md) |
| 任意会话的 agent 工具走 `ctx.tools.register`；Host 插件可注册。工具执行上下文 `exec` 带 `agent` 与 `callId` | DSH 工具契约（当前安装版本已核对） |
| 技能走 `ctx.skills.register`；技能是说明与入口，不是写入口；Skill 可声明 `userInvocable` / `modelInvocable` | DSH skills 服务 |
| DSH 原生 `todo_write` 是**当前会话的任务计划**，不持久、不跨会话，不能复用为这里的待办 | DSH 内置工具 |

第一阶段不改变 DSH 自身，也不改现有账本的数据形状。

---

## 1. 第一阶段范围

**做成（本批）**

1. Host 侧持久化待办（brief + 策略默认值）、实施 run 与实施报告快照。
2. 任意会话可用的 skill + 专用工具：添加、查看、更新、完成、放弃、恢复待办。
3. 面板新增「待办」视图：列表、编辑、状态操作、run 历史、报告查看。
4. 从待办手动启动实施：主按钮直接开始；次按钮把拼好的 prompt 回填派单输入框预览/修改后再发。
5. 一次实施对应一条派单线程与一条 run；报告快照持久化，过程复用现有任务卡/会话。

**明确不做（本批）**

- 定时启动、规则触发、自动执行、自动重试（字段预留，不开放控件）。
- Decision 模型接入；自动审批。
- IM 的读、写、通知与审批桥（只预留字段与接口形状）。
- 审批通道实现（只预留 `approval` 抽象；手动 run 继续保持原生审批）。
- 日历视图（以后只读待办）。
- 自定义报告模板的编辑/选择（本批只有内置模板，但数据结构必须为它留好）。
- 硬删除待办；不做多端同步、附件、优先级、负责人。

---

## 2. 已确认口径

- **待办** = 人的收件箱 + 可执行任务简报，不是会话计划，也不是自动化调度器。
- **workspace**：建单时可为空；没有 workspace 的待办不可实施，卡片明确显示「未就绪」。从会话里建时默认取当前会话的 workspace。
- **必填**：目标；标题可在未给出时从目标派生；上下文、禁止项、验收标准、计划完成时间均可空；来源、创建/更新时间、状态由系统记录。
- **状态**：待办阶段只有 `open / done / dropped`；界面上的实施中、待确认、实施失败等由 run 推导；**run 成功不自动把待办标成 done**，完成/放弃/重新打开均为人操作。
- **是否可重复执行**：指成功后是否允许再开始一次实施；失败/取消/停止后允许重新实施；默认 `false`。
- **权限档**：直接使用 DSH 原生的四档 preset key，不造新等级；本批手动的实施沿用原生审批行为，不把审批策略强制改成 `never`。
- **实施方式**：主按钮一键创建新会话/新 run；次按钮回填派单框预览、可改 prompt 与参数。实施产生的卡片标题用待办标题，不用 prompt 首行。
- **run 与线程**：一次实施绑定一条派单线程，线程里的后续继续仍属于这次实施。**一条线程不允许承载第二条待办的实施**。
- **报告**：每次 run 最终回复快照都保存；「出具实施报告」控制是否在 prompt 末尾要求按模板输出结构化报告；本批模板只有内置标准模板。未来允许手动配置模板，数据模型要保证模板变更不改写历史 run。
- **IM**：只留 `source.im`、通知/审批等预留字段，不实现任何实际写入和通知。
- **审批通道抽象**：保留 `approval` 形状（如 `channel: 'panel'`，未来可扩展 IM/中继），但本批不读取、不显示。
- **普通派单的 prompt 行为保持不变**；待办的 prompt 组装是独立入口，只用于待办实施和待办预览。

---

## 3. 数据模型

所有记录用 SQLite 的行存 JSON（key = 记录 id，value = JSON），并带 `v: 1`。读取时经 `normalize`：缺失字段补默认值，未知字段保留（为了以后加字段不破坏旧记录），坏记录跳过并写 Host 诊断日志，不让整个面板挂掉。

### 3.1 Todo（待办 brief + 默认策略）

```ts
type TodoStage = 'open' | 'done' | 'dropped'

type TodoSource =
  | { kind: 'session'; sessionId?: string; workspaceId?: string }
  | { kind: 'manual' }
  // 第一阶段不写入；仅预留形状
  | { kind: 'im'; channel?: string; chatId?: string; messageId?: string; senderId?: string }

interface Todo {
  v: 1
  id: string
  /** 列表显示标题；未提供时从目标派生 */
  title: string
  /** 必填 */
  goal: string
  context?: string
  prohibitions?: string
  acceptance?: string
  /** 注册表里的工作区；可为空。路径快照只用于显示。 */
  workspaceId?: string
  workspacePath?: string
  source: TodoSource
  createdAt: number
  updatedAt: number
  dueAt?: number
  rerunnable: boolean
  stage: TodoStage
  policy: TodoPolicy
}

interface TodoPolicy {
  /** 与派单控件的取值一致；空字符串 = 沿用调度台/会话默认 */
  model: string
  effort: string
  permission: string     // 原生 preset key，如 read-only / workspace-write / danger-full-access / auto
  agentPreset: string
  report: {
    enabled: boolean
    templateId: string   // 本批固定 builtin:standard
  }
  /** 以下全部只预留，第一阶段不读不写不显示 */
  schedule?: unknown
  retry?: unknown
  notify?: unknown
  approval?: unknown
}
```

说明：

- `title` 存入库中始终有值；工具或面板不传时由 Host 从 `goal` 首行截取生成，之后由用户编辑。
- `source` 只由写入口记录，工具/面板不能让调用方伪造。
- `rerunnable` 默认 `false`。
- `policy` 里的模型、强度、权限、Agent 预设与派单输入框同一个取值口径；实施时直接作为该次派单的 controls。
- 后续定时/重试/通知/审批字段先住在 `policy` 的 JSON 里，加字段不需要改表。

### 3.2 TodoRun（一次实施）

```ts
type TodoRunStatus = 'queued' | 'running' | 'needs-input' | 'succeeded' | 'failed' | 'cancelled'

interface TodoRun {
  v: 1
  id: string
  todoId: string
  trigger: 'manual'      // 后续 schedule / retry / rule 等值预留
  launch: 'direct' | 'composer'
  createdAt: number
  status: TodoRunStatus
  /** 创建的派单线程与起始轮；续接已有会话时起始轮就是这次实施的那一轮 */
  threadId?: string
  startTurnId?: string
  sessionId?: string
  /** 启动时的待办快照（不含之后可编辑的来源/状态等元数据） */
  brief: TodoBriefSnapshot
  /** 启动时实际使用的策略与报告模板快照 */
  policy: ResolvedTodoPolicy
  /** 实际发出去的 prompt 全文 */
  prompt: string
  /** 最终回复快照（该 run 的最后一次完成回复）；失败/停止时保留已有部分 */
  report?: string
  failure?: { kind: string; message: string }
  startedAt?: number
  endedAt?: number
}

interface TodoBriefSnapshot {
  title: string
  goal: string
  context?: string
  prohibitions?: string
  acceptance?: string
  workspaceId?: string
  workspacePath?: string
}

interface ResolvedTodoPolicy {
  model: string
  effort: string
  permission: string
  agentPreset: string
  report: { enabled: boolean; template: TodoReportTemplateSnapshot | null }
}

interface TodoReportTemplateSnapshot {
  id: string
  name: string
  version: number
  body: string
}
```

状态映射：现有派单 `Turn.status` 是 `queued / running / needs-input / done / failed / stopped`，映射为 run 的 `queued / running / needs-input / succeeded / failed / cancelled`。待办卡上的「当前状态」由 Todo 阶段 + 最新/活动 run 推导，不单独存一份可冲突的 status 字段。

### 3.3 不变式

- run 一旦创建，就绑定 `todoId` 与一条派单线程；run 的 brief/policy/prompt 是启动时快照，后续编辑待办不改历史。
- 一条 run 同一时间只有一个活动状态；同一待办不允许同时有两条活动 run（queued / running / needs-input）。
- 一条派单线程不承载第二条待办的 run（实现上在发起实施时检查）。
- 报告快照由面板对账写入；过程以 session 日志与任务卡为准。session 日志是完整过程的真源，run 保存结果快照与关联信息。
- 线程被账本上限挤掉时，run 仍保留 `sessionId`，过程入口退回「打开会话」；会话被删后只剩报告快照。

---

## 4. 持久化与 Host 接口

### 4.1 SQLite

在现有的 `openLedger` 里追建（不修改现有表）：

```sql
CREATE TABLE IF NOT EXISTS todos (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS todo_runs (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS todo_idempotency (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

- `todos.key` / `todo_runs.key` 用记录 id；沿用现有 `JSON.parse(row.value)` 的读写方式。
- `todo_idempotency` 只给工具写入口用：key 为 `tool:<sessionId>:<callId>`，value 指向 todo id；重复调用返回原记录，不新建。
- 不迁移任何旧数据：新表是增量；旧账本、旧导入导出、localStorage 回退逻辑不变。
- 所有写入走 Host 进程，面板通过路由、工具通过同进程的 store 函数写；不要在客户端或外部进程另开写入口。

### 4.2 Host 路由（建议形状）

延续现有 `route()` 与同源 fetch：

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/dispatch-board/todos` | 返回 `{ todos, runs }` 全量快照 |
| POST | `/api/dispatch-board/todos` | 写待办：`add` / `update` / `stage`（patch 语义，只改传入字段） |
| POST | `/api/dispatch-board/todo-runs` | 写 run：`create` / `update`（状态、报告、失败、结束时间等 patch） |

- 响应继续带 `{ ok, api }`，错误带明确 `error`。路由只服务同源请求，沿用现有连接鉴权。
- Host 做基本校验：id、`goal`、stage 取值、时间类型、字段白名单、待办存在性；面板的校验只是提前反馈。
- 更新只 patch 传入字段并刷新 `updatedAt`，避免整条覆盖导致面板/工具同时改时丢更新。多窗口不做乐观锁，last-write-wins。
- 面板进入待办视图时拉取；视图可见期间做低频轮询（建议 5 秒）并在窗口聚焦时补拉，以便看到任意会话用工具新加的待办。Host 不推送事件。

### 4.3 面板与工具的共同入口

Host 里提供一份 store 函数（list/add/update/stage/createRun/updateRun、幂等查找），工具和路由都调用它；不要在两边各写一套字段处理。

---

## 5. Skill 与工具

### 5.1 命名与注册

- 技能名：`dispatch-todo`；工具名：`dispatch_todo`。
- Host 的 `apply` 用可选注入挂上，不把 tools/skills 变成硬依赖（现有插件只硬依赖 `connection`）：

```js
ctx.inject(['tools'], scope => { /* scope.tools.register(...) in effect */ })
ctx.inject(['skills'], scope => { /* scope.skills.register(...) in effect */ })
```

- 用 `ctx.effect` 包住注册与 disposer，插件卸载时注销。
- 工具注册用根级别（全局），不在 designer 预设里单独挂；预期在任意会话都可见。**实现后必须在 standard / designer 及一个自定义会话里实际验证一次**。
- 技能的 invocation 建议 `userInvocable: true`、`modelInvocable: true`：用户自然语言「记到待办」能触发；描述里明确「只在用户明确要求管理调度台待办时使用」。
- DSH 没有「加载某 skill 才开放工具」的机制；工具在整个会话里始终可见。工具名称与描述必须和原生 `todo_write` 明确区分，这是防误用的主要手段。

### 5.2 Host 工具定义

现有插件是纯 JS，不引入 DSH 运行时包。优先按当前安装版本的 `ToolDefinition` 契约直接构造对象（`name` / `description` / `parameters` / `output` / `execute`），不新增依赖；`output` 用简单文本渲染。**不要引入 `@deepseek-ai/dsh-tools` 的依赖**，除非确认所有目标 DSH 版本都能解析并接受新增 peer 依赖。实现前用运行实例核对一次原始定义形状。

工具参数（草案；只用本阶段生效的字段）：

| 字段 | 适用 action | 说明 |
|---|---|---|
| `action` | 全部 | `add` / `list` / `get` / `update` / `complete` / `drop` / `reopen` |
| `id` | get/update/complete/drop/reopen | 待办 id |
| `title` | add/update | 可空；add 未给时从 goal 派生 |
| `goal` | add/update | add 必填；update 至少一项 |
| `context` / `prohibitions` / `acceptance` | add/update | 可空 |
| `workspace` | add/update | 省略 = 当前会话 workspace；显式 `null` = 留空；字符串按注册表 id/标题/路径解析，找不到返回明确错误与候选 |
| `dueAt` | add/update | 毫秒时间戳；只用于显示/排序 |
| `rerunnable` | add/update | 布尔；默认 false |
| `report` | add/update | 布尔；控制是否要求结构化报告，默认 true |
| `stage` | list | 过滤；默认只列 open |

- 工具不接收 `source`、`createdAt`、`updatedAt`、`stage`（add）、模型/预设/权限（第一阶段由面板设置）。也不保存任何文件或执行任务。
- **来源**：`exec.agent` 存在时记录 `source.sessionId`（以及能解析到的 workspace）；没有 agent 的调用记 `source: { kind: 'session' }` 或缺省。来源不参与 prompt。
- **当前 workspace**：从 `exec.agent` 的会话取目录（必要时用 `workingDirectory` / `workspaceRegistry.resolveByPath`），解析不到就留空；绝不自动创建工作区。
- **幂等**：`add` 用 `tool:<sessionId>:<callId>` 查 `todo_idempotency`；命中直接返回原 todo。
- **输出有界**：`add` 返回 `{ id, title, workspaceId?, ready }`；`list` 返回有限条数（默认只 open、按 updatedAt 倒序，带 id/title/阶段/最新 run 状态），不返回大段上下文；`get` 才返回全文；错误是明确原因，不抛内部堆栈。
- 工具写入后，面板通过轮询看到；工具不依赖面板打开。

### 5.3 Skill 内容

Skill 是用户入口与字段口径，必须把「怎么写 brief」讲清楚；工具是唯一写入口。草案：

```markdown
---
name: dispatch-todo
description: 把事项记到调度台待办清单、查看或更新已有待办时使用。只在用户明确要求管理调度台待办时加载；不要用它记录当前会话的任务计划。
---

调度台待办是跨会话持久保存、之后可以从卡片点「实施」启动派单的任务简报，和当前会话的原生任务计划（todo_write）不是一回事。操作都走 `dispatch_todo` 工具。

- 用户说「记一下 / 记到待办 / 收件箱 / 以后做」等：整理成一条待办并 `add`。目标用一句话；只有会话里能确定的内容才写进关键上下文、禁止项、验收标准，不要编造。默认带当前会话的 workspace；用户明确不属于任何 workspace 时传 `workspace: null`。来源和时间由工具自动记。
- 成功后只回一句：标题、id、是否已带 workspace。不要复述整段字段。
- 查看用 `list`（默认未完成）或 `get`；改内容用 `update`；完成/放弃/恢复用 `complete` / `drop` / `reopen`。只有用户明确要求时才改状态。
- 本阶段不要改模型、Agent 预设、权限、报告模板：那些在面板里设置，工具也不接收。
- 不要调用 `todo_write` 代替它；`todo_write` 只是当前会话的计划。
```

实现时把文案与工具参数对齐；不接收但已在 schema 预留的字段不要出现在技能说明里。

---

## 6. 面板交互

### 6.1 视图与数据

- 在调度台面板顶部加「派单 / 待办」切换（独立的待办视图），**不把待办混进任务流或已收纳文件夹**；记住上次视图（跟随现有 UI 状态持久化）。
- `Board` 启动/聚焦/切换到待办时用 Host 路由读取 `todos + runs`；视图可见时低频轮询。不得把待办存 localStorage，Host 不可用时明确显示存储不可用，不假装保存。
- 待办视图不破坏现有派单视图的滚动、草稿、任务卡；当前打开的会话、返回调度台的逻辑保持原样。
- 新增文案中英文都补，样式沿用现有 `--dsw-alias-*` token 与 `db-` 前缀类，不引入新 UI 库。

### 6.2 待办列表与卡片

卡片至少展示：

- 标题、阶段/当前状态、workspace（没有时标「未就绪」）、来源（会话/手动/预留 IM）、创建时间、dueAt（有则显示）、`rerunnable`。
- 目标的摘要；上下文/禁止项/验收标准在详情或展开区可看。
- 策略摘要：模型/强度、Agent 预设、权限档、报告开关、模板名（内置标准）。
- run 历史：每次实施的触发方式（本批手动）、时间、状态、失败原因；可展开报告快照与「查看过程」。
- 状态映射建议：`done` 已完成；`dropped` 已放弃；活动 run 为 running 则实施中；needs-input 则待确认；最新 run failed 则实施失败；有成功 run 且仍 open 则已实施（可标完成）；无 run 则未实施。

操作：

- **新增/编辑**：目标、标题、上下文、禁止项、验收标准、workspace 选择（从已注册工作区）、dueAt、rerunnable、模型/强度、Agent 预设、权限档、报告开关。标题与目标为空时的校验逻辑一致。
- **实施（主）**：详见 §7。
- **在派单框预览（次）**：详见 §7。
- **标记完成 / 放弃 / 重新打开**：阶段操作；有活动 run 时禁用并提示（先停止或等结束），不自动停止 run。
- **删除**：本阶段不提供硬删除，用「放弃」并在列表里可筛选/隐藏；历史 run 保留。
- 链接：run 的「查看过程」优先把派单视图聚焦到对应任务卡；任务卡不在账本里或找不到时，用 `sessionId` 打开会话。待确认/提问入口跳转到任务卡/会话里现有的应答 UI，**不在待办视图复制一套审批组件**。

列表默认显示 open，支持显示已完成/已放弃；排序建议 latest run / updatedAt 倒序，dueAt 仅显示，不用它改变执行时机。

### 6.3 从待办发起实施

主按钮交互按已确认口径：一键创建 run 并派发；不经过派单输入框。卡片展示即将使用的 workspace/模型/预设/权限。前置条件不齐（workspace 缺失、模型/预设/权限不可用、已有活动 run、成功后 rerunnable=false）时不启动，给出明确原因并可打开编辑。

次按钮「在派单框预览」：

- 用同一 `composeTodoPrompt` 生成文本，回填底部输入框；同时带入 workspace、模型/强度、权限、Agent 预设（仅新开会话）与目标模式。
- 输入框上方显示待办关联 chip（可移除），让用户知道这次发送会记到哪条待办的 run；移除后就是普通派单。
- 用户可改 prompt 和参数；发送时以**实际值**创建 run，brief/policy 快照记实际值；待办本身不因预览改动而自动更新（除非用户在编辑里改）。
- 若选择续接/分叉，目标线程已有任何待办 run 时阻止并提示另开；见 §3.3。
- 本路径只扩展现有 `ComposerPrefill` / 输入框草稿携带 pending todo id，不改变普通派单的 prompt 组装。

---

## 7. 实施（run）与报告

### 7.1 发起流程（主按钮）

1. 校验并解析 workspace、目标、策略；检查活动 run 与 rerunnable；生成 run id。
2. 生成 run 快照（brief、策略、解析出的报告模板快照）与 `prompt`；先写 run（`queued`），这样派发失败也能留下记录。
3. 复用现有 `Board.dispatch`：新开会话、`task` 传生成的 prompt、`controls` 传模型/强度/权限、`agentPreset` 传预设；卡片标题用待办标题（给 dispatch 增加可选的显示标题参数，或创建后设置 thread.title，但不要改变普通派单的默认行为）。
4. 拿到返回的 thread 与新建/追加的 turn，把 `threadId` / `startTurnId` / `sessionId` 写回 run；`dispatch` 当前返回值不包含具体 turn，需要让这条路径带出新建或追加的 turn id。
5. 派发失败：把失败原因写入 run（能拿到 thread 就关联），待办保持 open，界面给出错误；不要留下「实施中」的幽灵。
6. 由现有轮次跟踪更新 run 状态；run 与线程的关联要能在面板重载后从账本与 session 日志重新对账。

### 7.2 状态与快照同步

- run 状态映射见 §3.2；`needs-input` 对应审批/提问等待，仍归 run 的活动状态。
- 每次关联 turn 状态变化时 patch run；turn 终态时写 `endedAt`、`report`（该轮最后回复原文）与 `failure`（若有）。
- run 的报告快照取终态回复；同一线程后续继续会再次更新该 run 的最高/最新结果，仍属于同一次实施。
- 面板重建后（刷新/重启 DSH）按现有 session 日志恢复逻辑补对账；只要 session 还在，报告不会凭空丢。**已知限制**：盘面关闭期间 run 状态/报告快照不会主动写库，下次打开面板时对账补写；完整过程一直在 session 日志里。若以后要在面板关着时立即落盘，可把对账搬进 Host 监听，不在本批范围。
- 线程被账本上限挤掉时，run 仍可用 `sessionId` 打开会话；会话被删则只剩 `report` 快照。

### 7.3 报告模板

内置模板（`id: builtin:standard`，`version: 1`，名称「标准实施报告」）的 body：

```text
完成后请在最后一条消息按以下格式汇报：
结论：完成 / 部分完成 / 阻塞
改动：涉及的文件与要点
验证：跑过的命令与结果
遗留：需要我决策的事
交接：给下一个会话的最小上下文（目标、约束、已确认决策、关键文件、下一步）
```

- `TodoPolicy.report.enabled` 控制是否在实施 prompt 末尾附加该模板；关闭时仍保存最终回复快照。
- run 的 `policy.report.template` 写入解析后的 `{id, name, version, body}` 快照；以后模板修改/删除不会改写历史 run。
- **未来自定义模板的兼容设计**：模板是一个可注册的只读资源，按 `id + version` 解析；Todo 只存 `templateId`，run 存完整快照。未来引入自定义模板时，只需扩展注册表和面板的选择/编辑 UI（可来自插件配置或独立表），不需要改 Todo/TodoRun 的数据形状，也不需要改历史 run。本批不要把模板内容硬编码到某个调用点的字符串里；集中在一个 registry/`composeTodoPrompt` 里。

### 7.4 普通派单不变

新增待办 prompt 组装函数（例如 `composeTodoPrompt`）是独立的；现有 `composeDispatch` 继续只在交接简报前插任务，普通派单仍不改 prompt。为这一条补测试，防止待办信封泄漏到普通派单。

---

## 8. 兼容、降级与风险

- **数据库**：只追加新表；不修改 `threads/turns/meta/roots`；现有 localStorage 回退与迁移不动。测试要覆盖「已有旧库打开后旧数据仍在、新表自动建立」。
- **Host 不可用**：待办视图显示不可用；不退回 localStorage；派单视图行为保持现状。
- **tools/skills 服务缺失**：只跳过对应注册，账本与面板不受影响；写 Host 诊断日志。
- **版本兼容**：工具用原始 `ToolDefinition`，不新增 DSH 包依赖；用当前安装版本验证；注意 `engines.dsh` 范围里的旧版本是否支持同样的字段形状（至少验证当前运行版本）。
- **工具始终可见**：没有按 skill 动态开放/隐藏工具的机制；靠名称 `dispatch_todo`、描述与 skill 文案区分原生 `todo_write`。这是软约束，不做脆弱的会话事件判断。
- **模型/预设/权限不可用**：实施前校验并报错，不静默降级；不要在牌面上显示错误值。
- **Run 对账**：见 §7.2 的已知限制；不要把「面板关闭时的报告落盘」当作本批已完成能力。
- **删除/清理**：无硬删除；不做自动清理，避免历史丢失。
- **`rerunnable`**：默认 false；成功后再次实施需显式开启。失败/取消不受此限制。用户可通过编辑改变，旧 run 不受影响。
- **不改 DSH**：所有变更在插件内；不改普通派单 prompt 纯净性。

---

## 9. 实施批次（建议提交顺序）

每一批都能独立验证；UI 批次要重新 build `client.js` 并一起提交（构建产物是仓库的一部分）。只在本地提交，不推送；最后按验收条目汇报。

### B1：Host 持久化与路由

- `index.js`：追加表、store 函数、路由、校验、幂等表；沿用现有诊断日志和 503 行为。
- 测试：新增/更新/阶段/patch、run 创建与更新、幂等、坏记录、旧库兼容、路由集合更新（`test/host.test.mjs` 里列了全部路径，需同步加两条）。
- 验证：`pnpm test`；可暂时用测试里的调用代替 UI。

### B2：工具与 skill

- `index.js`：可选注册 `ctx.tools` 与 `ctx.skills`；原始 ToolDefinition；路径解析、来源、幂等；skill 文案。
- 测试：带假 tools/skills 服务的 Host harness（验证缺服务不炸）；工具参数校验、add/update/complete/drop/reopen/list/get、workspace 缺省/解析、重复 callId、输出有界。
- 真实会话验证：standard、designer、一个自定义 preset 中的会话都能看到并调用 `dispatch_todo`/`dispatch-todo`（用实际 DSH 或 dev harness）。

### B3：待办视图与 CRUD

- `src/client.tsx`（必要时新增模块）：视图切换、加载/轮询、列表卡片、新增/编辑表单、阶段操作、语言与样式、Host 不可用态。
- `client.js` 构建产物；`smoke.mjs` 增加打开待办视图、新增/编辑/完成的主流程；`README.md` 增加功能说明。
- 验证：`pnpm test`、`pnpm build`、`pnpm smoke`；真实浏览器（dev-harness）看视觉与交互。

### B4：实施、run 与报告

- prompt 组装/模板 registry/状态映射等纯函数；主按钮派发、次按钮预览（含 pending todo 关联与线程限制）；run 持久化与对账；报告快照与过程入口；卡片标题；普通派单回归测试。
- 测试：纯函数单测；Host store 的 run patch；smoke 的待办实施主流程；实际 DSH 中跨 workspace 建待办→实施→面板确认→刷新/重启后看 run 与报告。
- 验证：全套 `pnpm test`、`pnpm build`、`pnpm smoke`；真实 DSH 至少跑一遍，另验证「普通派单 prompt 原样」「模型/预设/权限带入选值正确」「成功后不自动标 done」。

### B5：收尾

- 更新本文件状态与 §11 实施记录、README 的待办/报告模板说明；不 bump 版本、不发布（除非另行要求）。
- 最后跑一遍完整测试、构建和 smoke，确认 `client.js` 与源码一致、工作区没有意外产物。

---

## 10. 验收清单

- [ ] 任意会话说「把 X 记到调度台待办」：skill 命中，工具写入；面板（打开/切到待办/轮询）能看到；数据库有记录；重启 DSH 后仍在。（工具与技能已在运行中的目录里出现；本机 harness 覆盖写入/读取，未用真实会话触发工具，也未重启 DSH。）
- [x] 工具调用重试/重复的同一 callId 不产生两条待办；不同 workspace 的会话都可添加；默认取当前会话 workspace，可显式 `workspace: null`。
- [x] 没有 workspace 的待办显示未就绪，不能实施；补选 workspace 后可实施。
- [x] 标题/目标/上下文/禁止项/验收标准/dueAt/rerunnable/模型/预设/权限/报告开关在面板可编辑；历史 run 的快照不随编辑改变。
- [x] 主按钮「实施」：新建会话并按待办策略设置模型/预设/权限，run 记录正确，卡片标题为待办标题；失败留下 failed run 与原因。
- [x] 次按钮「在派单框预览」：prompt 与模型/权限/预设带入；可修改后再发；发送后形成 run；普通派单仍不拼 brief/模板。
- [ ] run 状态随现有 turn 状态（含 needs-input）更新；刷新/重启面板后从 session 日志对账；`needs-input` 仍能在原任务卡应答。（needs-input 映射、对账推导有纯函数测试；smoke 覆盖 queued→running→succeeded；未在真实面板刷新/重启对账。）
- [x] run 结束保存最终回复快照；成功不自动把待办标记 done；手动 done/dropped/reopen 可用；有活动 run 时不能 done/dropped。
- [x] `rerunnable=false` 时成功后不能再开新 run，失败/取消仍可；`true` 时可再次实施；每次实施一条独立 run 与线程。
- [x] 同一线程不会被第二条待办实施；已存在待办 run 的线程在预览里被拦。
- [x] 一条待办同时只有一条活动 run。
- [x] 报告开关关闭时仍保存最终回复；开启时 prompt 含内置模板；run 快照含模板 id/name/version/body；未来模板扩展不需要改 Todo/TodoRun 形状。
- [x] Host 不可用时待办视图明说不可用，不写 localStorage；旧账本/派单/审批/文件预览等功能无回归。
- [x] 新路由与工具注册在 Host 卸载时清理；缺 tools/skills 服务时不报错。
- [ ] 现有 `pnpm test` 全绿；`pnpm build` 后 `client.js` 与源码一致；`pnpm smoke` 通过；真实 DSH 至少验证跨 workspace 添加、实施、报告查看与重载恢复。（前三项全绿；真实 DSH 的窗口级操作与重启恢复未做。）

---

## 11. 已知限制（本批明确接受）

- 面板关闭期间 run 状态与报告快照不实时落库，靠下次打开/重连对账；session 日志始终是完整过程真源。
- 完整实施过程不复制进待办表，待办卡只保存报告快照与关联；过程入口跳转到现有任务卡/会话。
- 无硬删除、无自定义报告模板 UI、无自动触发/自动重试/Decision/IM/审批桥。
- 工具始终在会话工具目录中，无法按 skill 动态隐藏；靠名称/描述与 skill 约束。
- 一条线程只能属于一条待办的实施；「把另一条待办加到同一会话实施」本批不支持。
- 报告快照与 run 状态依赖面板跟踪；若未来要多端/后台可靠跟踪，可把对账搬进 Host。
- `rerunnable` 默认 false；改变它需编辑待办。

---

## 12. 实施记录

2026-12-15 实施完成：

| 批次 | 状态 | 提交 | 验证 |
|---|---|---|---|
| B1 Host 持久化与路由 | 完成 | 9ff3756 | `pnpm test`：旧库兼容、CRUD/patch、stage、run 快照与不变式、坏记录跳过 |
| B2 工具与 skill | 完成 | 9ff3756 | `pnpm test`：工具 7 个 action、workspace 解析、来源、幂等、输出有界、disposer、缺服务不报错；dsh-tools schema 校验；运行中的 DSH `Tool.listTools` 可见 `dispatch_todo`、技能目录出现 `dispatch-todo`（当前会话） |
| B3 待办视图与 CRUD | 完成 | 95b3277 | `pnpm build`；smoke：打开待办视图、新建/校验/编辑、筛选、阶段、无 workspace、Host 不可用与重试 |
| B4 实施、run 与报告 | 完成 | 95b3277 | `pnpm test` 74 项；smoke：预览回填/清 chip/发送、策略带入、主按钮实施、模板快照、报告对账、rerunnable、查看过程、普通派单回归 |
| B5 收尾 | 完成 | 本次文档提交 | 更新本文件与 README；终检 `pnpm test`、`pnpm build`、`pnpm smoke` 全绿 |

实施备注（未完成项的边界）：

- 运行中的 DSH 已加载本批 Host 半边：`cordis_inspect` 的 `Tool.listTools` 列出 `dispatch_todo`，技能目录出现 `dispatch-todo`。没有逐一打开 standard / designer / 自定义预设的会话窗口复验；注册走不带 scope 的 `ctx.inject` 全局注册，只有当前会话这一份运行时证据。
- 未在桌面窗口人工点验，也未做 1440 / 390 真浏览器截图自检；交互路径由 jsdom smoke 覆盖。`dev-harness` 没有待办区使用的 Host 路由 fixture，未改它。
- 未重启 DSH 做整机「重启后仍在」验证；待办/ run 的 SQLite 旧库兼容与 normalized 读取由 Host 单测覆盖，run 的 turn 状态映射与快照推导由纯函数单测与 smoke 覆盖。
- 录入体验补充（用户反馈）：示例里的字段不是固定模板；`dispatch-todo` skill 与工具描述已改为从当前会话 + 引用文本归纳草案，先发用户确认再 `add`（用户明说「直接记 / 不用确认」除外）。数据模型、路由与面板都无需改动。

---

## 13. 可直接复制到新会话的交接 prompt

```text
背景：仓库是 /Users/somnuszyy9527/workspace/test/dsh-dispatch-board，DSH 调度台插件 dsh-dispatch-board。请先读 docs/todo-plan.md（第一阶段实施清单）、README.md 和现有 Host/Client 代码，然后按清单实施第一阶段待办功能。

范围：只做第一阶段——Host SQLite 持久化待办与 run/报告、任意会话可用的 dispatch-todo skill + dispatch_todo 工具、面板「待办」视图、手动一键盘实施与「在派单框预览」、run 状态/报告快照持久化和过程入口。不改 DSH 源码；不做定时触发、自动重试、Decision、IM/审批桥、日历、自定义报告模板 UI、硬删除。审批通道只留抽象字段。普通派单的 prompt 行为不能改变。

已定口径（以 docs/todo-plan.md 为准）：workspace 可空到实施前；目标必填；完成/放弃/重开由人操作，run 成功不自动完成；一次实施绑定一条派单线程且一条线程只给一条待办；权限存原生四档、手动实施保持原生审批；报告总是保存最终回复，内置标准模板，未来模板扩展靠 templateId + run 快照；团队字段里 schedule/retry/notify/approval/IM 只预留不实现；工具不接收模型/预设/权限，策略由面板设。

实现顺序：
1. Host：todos/todo_runs/todo_idempotency 表、store、路由；先写 Host 测试。
2. 工具与 skill：ctx.tools / ctx.skills 可选注册；原始 ToolDefinition，不加 DSH 包依赖；核验任意会话可见。
3. 面板：待办视图、轮询、CRUD；再写 smoke。
4. 实施链路：composeTodoPrompt、run 快照、复用现有 Board.dispatch、预览的 ComposerPrefill/todo 关联、状态映射、报告快照、对账；补回归测试（普通派单 prompt 不变）。
5. 更新 README、本文件状态与实施记录。

验证：pnpm test、pnpm build、pnpm smoke 全绿；用实际 DSH/dev-harness 验任意会话添加、跨 workspace、默认 workspace、缺失 workspace、主按钮与预览实施、审批等待、刷新/重启恢复、报告查看。UI 改动后重新 build client.js 并一起提交。只在本地提交，不推送；每批在 docs/todo-plan.md §12 记录。
```
