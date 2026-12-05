# 调度台输入框还原 `@` 引用与 `/` 命令：实施方案

日期：2026-12-05
状态：已实施（2026-12-05，阶段 0+1+2；阶段 3 未做）
范围：`dsh-dispatch-board` 客户端插件；不改 DSH 仓。

## 结论

推荐 **方案 C：在调度台自己的 textarea 上，用公开 Remote 服务重做一层轻量补全**。不尝试把原生 composer 搬进面板，也不直接驱动 `ctx.inputTriggers` 的 controller。

- 输入字符、候选来源、插入文本、命令执行、`/技能` 调用都能做到与系统一致。
- 不能还原的只有“表现层”：原子引用 chip、命令弹层（`/model` 那种面板）、文件夹逐级下钻、引用点击预览。这些不影响模型实际收到什么。
- 预估：阶段 0+1+2 约 2.5～3 天（含 smoke 与真机验证），阶段 3（chip / 下钻 / 弹出面板）再加 2 天以上。
- **POC 已通过**：新建空白会话 + retain + 打开历史后，`fileReferences.list`（3 项，过滤后 2 项）、`sessionReferenceResolver.candidates`（1 项）、`commands.list`（6 条）、`skills.list`（27 个）都返回了数据。`openState === 'open'`，空白会话在 Host 侧已有 Agent。方案可以按原计划实施。
- POC 发现两件事：`/permission` 在 Host 命令目录里；`/model`、`/file` 不在（客户端 contribution，需要面板映射）。空白草稿会话会出现在 `@` 会话候选里，必须过滤。

### POC 结果（2026-12-05）

临时 web profile + 临时工作区，用一个只做查询的探针插件：`workspaces.create` → `sessions.create`（空白）→ `sessions.using` 等 `openState === 'open'` → 四个 RPC。

| 检查 | 结果 |
| --- | --- |
| 空白会话 | `openState: 'open'`；Host 侧已有 Agent，不需要先发 prompt |
| `fileReferences.list` | 通过；空 query 返回 3 项（`docs/`、`src/`、`README.md`），`a` 过滤后 2 项（`src/a.ts`、`README.md`） |
| `sessionReferenceResolver.candidates` | 通过；返回 1 条，带 canonical `@[label](dsh-session:…)` mention、`sameWorkspace`、`cwd` |
| `commands.list` | 通过；6 条：`compact`、`export`、`feedback`、`goal`、`permission`、`plan`；`goal`/`plan` 带 `input.attachments: true` |
| `skills.list` | 通过；27 个技能，含 `modelInvocable` 与描述 |

关键发现：

1. **空白会话可直接查候选**，方案最大的前置假设成立；不需要“先发一条空 prompt 预热”。
2. `/permission` 是 Host 命令（出现在 `commands.list`），`/model`、`/file` 不在 Host 目录，必须由面板补行并映射到模型/附件控件。
3. **空白草稿会话会出现在 `@` 会话候选里**（POC 里就出现了一条 `displayTitle` 是 sessionId 的空会话）。调度台必须按 `sessions.list.byId[id].blank === true` 或自己的 `draftSessions` 集合过滤，否则 `@` 菜单会被自己造的空会话污染。
4. `commands.list` 已经带 `input.hint` 与 `input.attachments`，命令菜单的参数提示和附件裁决可以直接用这份数据，不用另建协议。

### 落地结果（2026-12-05）

- `findTrigger` 已接管 `#` / `@` / `/`；`@` 只查当前 workspace 的文件，`/` 只在行首触发。
- 草稿 Session：按 workspace 懒创建/复用 blank Session，`sessions.using` retain/open 后查 `fileReferences` / `commands` / `skills`；「新开」派发复用该 Session。
- `/` 命令：无参数命令选中即执行、只 toast；有参数命令插入 `/name ` 后随发送执行；`/model`、`/file` 打开面板控件，`/permission` 打开面板权限选择器。
- 切换 workspace 只删 `@…` 片段、保留正文；没有 workspace 时 `@` 为空，并提示先选 workspace。
- `@` 目录不再作为引用插入：选中目录后 token 变成 `@dir/`，菜单保持打开并列出该目录的子项，顶部显示当前路径与 `↑` 上一级；行内显示完整相对路径。键盘上下移动会把高亮行滚进可视区。
- 验证：`node build.mjs` + `node smoke.mjs`（新增 @ 文件、workspace 切换、/ 命令执行、无 workspace 空态）；真实 0.2.2-rc.5 临时 GUI 实测 `@client` 插入 `@src/client.tsx`、`@"read` 插入 `@"docs/read me.md"`、切 workspace 后 `@` 被删、`/` 命令/技能分段、`/permission` 打开权限选择器；临时 profile 无模型目录，所以 `/model` 正确落到「No model catalog」提示。

## 为什么不能直接复用原生输入框

先排除三条看起来更省事的路线：

| 路线 | 结论 | 原因 |
| --- | --- | --- |
| 把原生 composer 嵌进调度台 | 不可行 | composer 是 `conversation` 主面板的会话级 shell，由 `SessionInputShell` 持有；`conversation.composer` 只支持“临时接管”而不是任意宿主嵌入。调度台没有 conversation 面板。 |
| 直接拿 `ctx.inputTriggers` 的 controller 驱动调度台 textarea | 不可行 | `sessionOf(actx)` 拿到的 controller 把 pick 结果执行到该 Session 的 input machine（`slash/input-*` bail 事件），改的是会话草稿，不是调度台 textarea；菜单 `MenuView` 也注册在 `conversation.input.overlay` 上，只跟着会话面板渲染。 |
| 复用 `ui-reference` / `ui-commands` 的 source | 不可行 | source 只暴露 `candidates/onPick` 给 pipeline，不暴露候选加载函数；`onPick` 返回的 `ReferenceInsert` 还要由 input machine 消费。没有公开的“独立输入面板”接缝。 |

依据：`.agents/notes/archived/architecture/2026-07-25-web-input-machine-and-slash-pipeline.md`（input machine、三个 bail 事件、controller 只对 session 生效）与 `packages/client/ui-input-trigger/src/client/contract.ts`（服务面只有 `registerSource` 和 `sessionOf`）。

### 复核补充（2026-12-05）：controller 可以当候选引擎，但不建议

`ctx.inputTriggers.sessionOf(actx).track(draft, caret, guard, rev)` 只做触发检测和候选拉取，`menu` / `headers` 是公开的 SnapshotStore；理论上可以把它当“无头候选引擎”，调度台自己渲染菜单，pick 时不调用 `pick()`（它会写回会话 input machine），而是从 candidate 自己拼插入文本。

这条路能省掉文件 / 会话 / 命令 / 技能的候选加载，还能自动拿到 `commandUi` 里未来新增的客户端命令；但代价是：

- `@` 的 candidate.value 是 `ui-reference` 私有的 JSON（`{ kind, mention, ... }`），不是契约；
- `/` 的 candidate 只有 name / hint，客户端命令的 pick 语义（popupSelect / action）仍要自己映射；
- controller 的 `track` / `menu` 虽然公开导出，但设计意图是给原生 composer 用，不是宿主接缝，DSH 升级可能无预警改变；
- 仍然需要草稿会话和 retain / open。

结论：**可以拿它做 POC 或实验分支，不作为生产方案**；生产仍按“公开 Remote + 自己的菜单”实现。

## 目标效果

`@` 在原生里是 **文件 + 会话** 两类候选；技能走 `/技能名`，不是 `@`。这一点需要先对齐预期。

| 能力 | 阶段 1/2 能否还原 | 说明 |
| --- | --- | --- |
| `@` 列文件/目录候选，按 cwd 相对路径 | 能 | `remote.fileReferences.list(sessionId, query, signal)` |
| `@` 列跨工作区会话，插入后带会话快照上下文 | 能 | `remote.sessionReferenceResolver.candidates(...)` 返回 canonical mention；Host 在 `agent/pre-step` 解析 |
| `@` 路径带空格时用 `@"…"`，目录以 `/` 结尾 | 能 | 照抄 `formatFileMention` 的规则 |
| `@` 文件夹逐级下钻、面包屑 | 阶段 3 | 需要自己维护 drill 状态；先按“选中目录即插入 `@dir/`” |
| `@` 引用 chip、点击预览文件 | 阶段 3 | 纯表现层；payload 仍是普通文本 |
| `/` 列 Host 命令并执行 | 能 | `remote.commands.list(sessionId)` + `remote.commands.execute(sessionId, line, attachments)` |
| `/` 列技能并调用 | 能 | `remote.skills.list({ sessionId }, signal)`；插入字面 `/name`，Host 预步骤加载 |
| `/model`、`/file` 这类客户端命令 | 能（映射到面板控件） | 这两个是 `commandUi` 的客户端 contribution，不在 Host command 目录；分别打开模型选择器 / 附件按钮。`/permission` 是 Host 命令，会正常出现在 `commands.list` 里，选中后仍打开面板的权限选择器。 |
| 命令弹层、命令 chip、Enter/Space 裁决 | 阶段 3 | 面板只做“菜单选择 + 发送时执行” |
| IME 组合期间不弹菜单 | 能 | 和原生同一条规则 |
| URL 里的 `/`、邮箱里的 `@` 不触发 | 能 | 照抄 `detectTrigger` 的边界规则 |

## 总体设计

### 1）一个“草稿会话”承载候选查询

候选查询（文件、会话、命令、技能）都要求一个 **已 retain 且已 open 的 Session**；`commands.list` 还要求 Agent 存在。调度台在“新开”模式下发任务前没有 Session，所以：

- 选中工作区后，按需（第一次输入 `@` 或 `/`，或点开候选菜单时）准备一个草稿会话：
  1. 先在该工作区的 `sessions.list` 里找现成的 `blank === true` 会话；
  2. 没有就 `ctx.sessions.create({ workspaceId, agentPreset? })`；
  3. 记到插件内存 `draftSessions: Map<workspaceId, sessionId>`，工作区切换时换对应的。
- 查询候选时临时 `ctx.sessions.retain(sessionId, { source: 'dispatchBoard' })`，等 `reference.ready`，确认 `openState === 'open'`，再发 RPC；`finally` 里 `release()`。
- 真正派发时，`Board.dispatch` 增加 `reuseSessionId`：`create({ workspaceId, sessionId: draftSessionId, agentPreset })`。Host 会复用这个空会话；Agent 预设变了就由 Host 决定是否换新会话。
- 草稿会话是空会话，调度台的目标选择器本来就过滤 `blank`，不会出现在续接列表；工作区卡片的“N 个会话”计数需要排除 `blank`，否则数字会虚高。

副作用与原生一致：DSH 自己选中工作区时也会建空白会话。区别是调度台可能为多个工作区各留一个空会话；可以接受，也可以在设置里加“关闭时清理空会话”（Host 没有删除原语，只能不显示）。

### 2）触发检测

把现在的 `findMention(value, caret)` 升级成 `findTrigger(value, caret)`：

```
type TriggerHit =
  | { kind: '#'; start: number; caret: number; query: string }
  | { kind: '@'; start: number; caret: number; query: string; quoted: boolean }
  | { kind: '/'; start: number; caret: number; query: string }
```

- `#`：保持现有行为。
- `@`：照抄 `packages/context/file-reference/src/grammar.ts` 的 `activeAtToken`（`(?:^|\s)(@([^\s]*))` 与 `(?:^|\s)(@"([^"]*))`），从光标往前扫。
- `/`：只在 **trim 后草稿以 `/` 开头** 时触发（命令是行首语义），避免误伤路径和除法；边界规则照 `detect.ts`：start / 空白 / 标点后，`//` 和 `https:/` 不触发。
- 组合输入（`event.nativeEvent.isComposing` 或 `compositionstart` 到 `compositionend` 之间）不更新菜单，避免中文输入法把候选打断。

### 3）菜单

复用现有 `MentionMenu` 的视觉与键盘（↑↓ / Enter / Esc），扩成 `TriggerMenu`：

- `#`：工作区段 + 会话段（现状）。
- `@`：文件段 + 会话段；文件段在前（与原生一致），各段标题用现有 `db-mention-section`。
- `/`：命令段 + 技能段；命令优先于同名技能（与原生裁决一致）；行右侧可显示 `需要参数` / `输入` 提示。

候选异步加载要带 `AbortController`：每次 query 变化取消上一批；失败只记录并让该段为空，不弹全局错误（和原生一致）。

### 4）插入与发送

插入一律是 **纯文本**，不引入 chip：

- 文件：`@path`，含空格用 `@"path"`；目录 settle 成 `@dir/`。
- 会话：插入 `candidate.mention`，即 canonical `@[label](dsh-session:<id>)`。Host 的 `session-reference` 在 `agent/pre-step` 从文本里解析它，并插入被引用会话的快照上下文；这一步不依赖客户端 chip。
- 技能：插入 `/name`，照常走 prompt。Host 的 skill 预步骤按字面 token 加载。
- 命令：
  - 无参数命令（`input === undefined`）：选中后直接执行 `remote.commands.execute(sessionId, '/name', attachments)`，结果用面板 toast 显示；不产生卡片。
  - 有参数命令（`input !== undefined`）：插入 `/name `，让用户继续写参数；发送时整行交给 `commands.execute`，而不是 `prompt`。
  - `/model`、`/file`：客户端 contribution，不在 Host 目录；分别打开面板已有的模型选择器 / 附件按钮，不执行 Host 命令。
  - `/permission`：Host 命令，会出现在 `commands.list` 里；选中后打开面板的权限选择器，不要求用户手写预设名。
  - 未识别的 `/foo`：按原生语义当作普通 prompt 发送，不报错。
- 带附件的命令：只有 `input.attachments === true` 的命令可以带附件；否则拒绝发送并提示“该命令不接受附件”，草稿和附件保留（照 `ui-commands` 的 `attachmentsUnsupported`）。
- 发送路径的判断点在 `Composer.send` / `Board.dispatch`：`task.trimStart()` 以 `/` 开头时先解析命令；能解析成命令就走命令路径，否则走 prompt。

`@` 文本不需要在发送前做额外处理：文件路径由模型的文件工具读取；会话 mention 由 Host 预步骤解析。这样不会把 native 的私有 wire 格式再实现一遍。

## 分阶段落地

### 阶段 0：草稿会话 + 候选通道（约 0.5 天）

改动点：

- `Board` 新增 `draftSessions`、`ensureDraftSession(workspaceId, agentPreset?)`、`retainForCandidates(sessionId)`、`releaseCandidates()`。
- `SessionReferenceSourceMap` declare merge 一个 `dispatchBoard` source（`retain` 必填）。
- `Board.dispatch` 增加 `reuseSessionId`，`ctx.sessions.create({ workspaceId, sessionId: reuseSessionId, agentPreset })`。
- 工作区卡片的会话计数过滤 `blank`。
- 增加 feature detection：`remote.fileReferences` / `remote.sessionReferenceResolver` / `remote.skills` / `remote.commands` 任一缺失就隐藏对应段，不影响现有 `#`。

POC（已完成，2026-12-05）：临时 profile 里建草稿会话 → `sessions.using` 等 open → 调四个 RPC。四类候选都返回了数据，不需要“先发空 prompt”的退路。结果见上文。

### 阶段 1：`@` 文件 + 会话（约 1 天）

- `Board.loadReferences(sessionId, query, quoted, signal)`：并行 `fileReferences.list` 和 `sessionReferenceResolver.candidates`，任一段失败只丢该段。
- 会话候选需要 `displayTitle` / `updatedAt` / 是否当前工作区来排序和副标题；直接用返回字段 + `sessions.list` 补标题。
- 插入：文件对照 `formatFileMention`；会话用 `candidate.mention`。
- 菜单：文件段 / 会话段，带 provider 无关的图标（文件、文件夹、会话气泡）。
- 工作区/目标切换：清空候选缓存；若草稿里已经插入了 `@` 引用，**建议直接清空草稿**（和原生切换会话时“草稿不跨 cwd 携带引用”一致），至少要在切换时提示。
- 错误：目录不存在 / RPC 失败 → 该段为空，不阻塞输入。

### 阶段 2：`/` 命令 + 技能（约 1 天）

- `Board.loadCommands(sessionId, signal)`：`remote.commands.list(sessionId)`；按名字排序，带 `input?.hint`。
- `Board.loadSkills(sessionId, signal)`：`remote.skills.list({ sessionId }, signal)` → `value.skills`；只列可被用户调用的条目，`modelInvocable: false` 加“仅用户可调用”副标题（和原生一致）。
- 合并规则：命令名优先；同名技能不重复出现。
- 执行：
  - `Board.executeCommand(sessionId, line, attachments)`：`remote.commands.execute(...)`；`undefined` 表示命令不存在/语法不成立，回退成 prompt。
  - 结果 `kind === 'error'` 用 toast；`success` 有文案也 toast。
  - 命令只改会话设置（如 `/permission`）时，不产生卡片；如果这是“新开”且没有后续 prompt，保留草稿会话，不创建卡片。
- 附件策略如上。
- `/model`、`/file` 映射到面板控件（模型/附件），`/permission` 是 Host 命令但选中后打开面板权限选择器；三者都不要求用户手写参数。
- 发送时命令与 prompt 二选一：整行是命令就不发 prompt；命令后带正文（如 `/goal 做某事`）由 Host 命令自己消费参数，也不再额外 prompt。

### 阶段 3（可选）：高保真

- `@` 文件夹 drill + 面包屑（照 `ui-reference` 的 `header` / `drill` 逻辑）。
- 引用 chip：把插入的文本区间装饰成不可拆的 span（contenteditable 或 textarea + overlay），点击打开文件/会话；需要维护区间映射，成本高。
- 命令 popup shell：把 `/model`、`/permission` 的面板内嵌做成和原生一致的弹层（当前直接复用面板选择器已经够用）。
- 引用预览：`openReference` 的等价物，需要右栏 `sidebarRight.openResource`。

### 阶段 4（长期，需要上游）

如果 DSH 愿意开一个“可宿主输入面”的公开 API（例如让 `InputTriggerService` 支持 `createSurface({ textarea, sessionId })`，或导出可独立挂载的 `SessionInputShell`），就删掉这套自研补全层，直接复用原生 pipeline。那是最省维护的终局，但当前插件“不改 DSH 仓”的边界不允许。

## 代码改动清单（预估）

| 文件/位置 | 改动 |
| --- | --- |
| `src/client.tsx` `findMention` | 改为 `findTrigger`，返回 `#/@/` 三态；`@` 用 grammar 的 quoted/plain 两套正则 |
| `src/client.tsx` `MentionItem` / `MentionMenu` | 扩成 `TriggerItem` / `TriggerMenu`；文件、命令、技能三类行；分段标题 |
| `src/client.tsx` `Composer` | 新增 `trigger` 状态、异步候选加载（AbortController）、IME guard、键盘分支、插入函数；`send` 增加命令分支 |
| `src/client.tsx` `ThreadCard` 回复框 | 复用同一个 `TriggerMenu`（可选，建议同批做，否则回复框仍无 @ /） |
| `src/client.tsx` `Board` | 草稿会话、retain/release、四个 RPC 封装、命令执行、命令结果 toast、`dispatch` 的 `reuseSessionId` |
| `src/client.tsx` `SessionRow` / 工作区计数 | 读取 `cwd`；`blank` 不计入工作区会话数 |
| `package.json` | 版本 0.6.4 → 0.7.0；`dsh.client.inject` 不需要加包（走 `ctx.inject` 的 remote 服务或 `ctx.get`） |
| `smoke.mjs` | 新增假 remote：`fileReferences.list`、`sessionReferenceResolver.candidates`、`commands.list/execute`、`skills.list`；覆盖插入、命令执行、附件拒绝、未识别命令回退 |
| `dev-harness/boot.js` | 加同样的 fixture，方便截图验证菜单 |
| `README.md` / `INSTALL.md` | 功能说明、已知边界、版本号 |

## 关键边界与风险

1. **空会话能不能查候选**：已通过 POC；新的风险见第 10 条。
2. **工作区切换**：`@` 引用是按 cwd 解析的；切换工作区后旧引用可能指向错误目录。建议切换时清空草稿（或只清 `@` 片段），需要拍板。
3. **`@` 会话 vs `#` 会话**：`#` 已经是调度台自己的“选目标”入口；`@` 会话是“把某个会话的上下文带进这条任务”，语义不同，但列表会看起来重复。可以只保留文件段，或两段都留并加说明。
4. **命令只执行、不派发**：用户可能期望“写一条 `/compact` 就建卡片”；建议不建卡片，只 toast，避免任务流被非任务记录污染。
5. **草稿会话可见性**：空会话会让工作区会话数 +1，且会话列表里可能有空条目；建议计数过滤 `blank`。
6. **正文里的 `/`**：只做行首命令，避免路径/URL 误触；行内 `/` 当普通文本。
7. **原生命令的客户端种类**：`/model`、`/file` 之外如果还有客户端 `popupSelect`/`action` 命令，面板无法枚举（`commandUi` 没有 list 面）；只能对未知命令显示“请到会话里使用”，或逐个硬编码。当前默认 shell 只有这两个，先按硬编码做。
8. **会话 mention 的可编辑性**：纯文本里用户可能改坏 `@[label](dsh-session:...)` 的 label，Host 只认 URI，label 坏了仍能解析（正则要求 URI 完整），但显示会怪；可接受。
9. **附件命令**：`input.attachments` 之外一律拒绝，不能在面板里悄悄丢附件。
10. **草稿会话污染 `@` 候选**：POC 证实空白会话会出现在 `sessionReferenceResolver.candidates` 里，`displayTitle` 往往就是 sessionId。必须按 `blank` 或 `draftSessions` 过滤，否则 `@` 会话段会被自己造的空会话占满。

## 验证清单

1. `node build.mjs`、strict `tsc --noEmit`。
2. `node smoke.mjs`：新增用例
   - 新开 + `@` → 文件候选 → 插入 `@path`；带空格路径变 `@"path"`；
   - `@` → 会话候选 → 插入 canonical mention；
   - `/` → 命令候选 → 无参数命令执行一次 `commands.execute`，不产生 prompt；
   - `/` → 有参数命令 → 插入 `/name `，发送时执行；
   - `/` → 技能 → 插入 `/name`，发送走 prompt；
   - 带附件选非 `input.attachments` 命令 → 拒绝、草稿保留；
   - 未识别 `/foo` → 按普通 prompt；
   - 工作区切换 → 候选缓存失效（草稿处理按拍板结果）。
3. dev harness：1240×800 与 1180×760 截图，确认菜单不遮输入框、候选段可见、暗色正常。
4. 真实 GUI（必须）：
   - 新开工作区 → `@` 列真实文件；
   - 选一个文件发送，打开会话确认消息里是 `@path` 且模型能读到；
   - `@` 选一个会话，确认被引用会话的上下文出现在请求里（看会话日志/系统注入）；
   - `/` 执行 `/permission` 或 `/compact`，确认会话状态变化；
   - `/` 技能名，确认出现 skill 调用卡；
   - 中文输入法下输入 `@` / `/` 不误弹或误插。

## 拍板结果（2026-12-05）

1. `@` **只列文件/目录**，不列会话；会话仍由 `#` 选目标。
2. 切换 workspace **只删 `@…` 片段**，保留其他正文。
3. `/` 命令只执行、不建任务卡；`/model`、`/file`、`/permission` 打开面板控件。
4. 视觉按当前下拉菜单；阶段 3 的 chip / 文件夹下钻 / 命令弹层暂不做。
5. 空白草稿会话不出现在 `@`（因为不列会话）；工作区卡片计数过滤 blank。
