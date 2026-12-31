# 调度台「记忆体检」实施方案

- 状态：已按 P0–P4 实施（2026-12-29）；真实 OV 写操作只完成代码与 fake 验证，尚未在真实环境执行（等待用户明确确认）
- 实施仓库：`dsh-dispatch-board`（唯一仓库，不新建插件/包/服务）
- 入口：调度台顶层 Tab「记忆体检」，位置挨着「降智测试」
- 内部标识：`ovmem`（`BoardView` 取值 `ovmem`、Host 路由 `/api/dispatch-board/ovmem`、数据表前缀 `ovmem_`、产物目录 `ovmem-artifacts`）
- 产品名：中文「记忆体检」；英文 `Memory Check`；内部名始终 `ovmem`

## 0. 一句话目标

在现有 `dsh-dispatch-board` 插件内做一个账户级的 OpenViking 记忆治理面板：自动或手动触发体检，优先调用 OpenViking 官方能力，官方没有的部分由插件补齐（冲突/时效取代判定、价值分级、归档与墓碑、审批执行、召回回归、调度台 UI）。扫描、提案、归档、日志全部绑定单个 OV 连接（一个部署 + 一个账号身份），不跨账号、不设共享投稿。

## 1. 硬边界

- 不新建 DSH 插件、不新建 npm 包、不新建仓库、不新增常驻 systemd/launchd 服务或独立端口。全部代码落在 `dsh-dispatch-board`：host 逻辑、纯规则模块、前端 Tab、样式、文案、测试、文档。
- 复用现有机制：`index.js` 的 `route()` 注册、现有 SQLite ledger 与迁移、`ledgerPath(ctx)` 同级的产物目录、现有 i18n、现有 `ctx.llm` 模型目录/推理档注入、现有下拉与弹层组件、现有主题变量。
- 默认只读审计。任何写 OV 的动作必须经过用户确认或显式打开的 L0 授权，有快照、有校验、可回滚。
- 官方优先：官方已有的能力一律调用官方（统计、整理、快照、任务、观测）；官方没有的才由插件做。某个连接拿不到官方能力时明确降级/隐藏，不偷偷用插件自研引擎替代。
- 账户级隔离：一个连接 = 一个部署 + 一个账号身份（endpoint + 凭证 + 作用域根）。多个账号各建各的连接，库表按 `connection_id` 隔离；没有跨连接汇总、跨账号投稿、共享记忆池。
- 不自动升级 OV，不修改 OV 部署配置，不改密钥。需要升级才能用的官方能力只在 UI 写明「当前版本不支持」，由用户另行决定。
- 不改版本号、不自动提交/推送（按调度台既有习惯，用户明确要求时才 commit/push）。

## 2. 官方能力与插件职责（以官方文档为准）

参考：
- 监控与排障（含 `/api/v1/stats/*` 记忆健康/陈旧度/抽取统计）：https://docs.openviking.ai/en/operate/observability/monitoring
- 记忆整理 `ov compile memory`：https://docs.openviking.ai/en/features/memory-consolidation
- 时效/取代语义仍是开放缺口：https://github.com/volcengine/OpenViking/issues/5267

| 能力 | 负责方 | 说明 |
| --- | --- | --- |
| `/health`、`/ready`、`/api/v1/observer/*` | 官方 | 插件只读汇总展示，不重造探活 |
| `/api/v1/stats/*`（memory health、staleness、extraction） | 官方 | 有则用，作为总览与审计输入；没有则显示不可用 |
| `ov compile memory` 去重/合并/拆分/压缩 | 官方 | 插件只负责发现问题、出提案、获批后调用、解析结果、校验与回滚 |
| 官方快照 / 版本管理 | 官方 | 大范围整理前优先调官方快照；测不到时插件做受影响条目的本地原文备份 |
| `ov task status <task_id>` 任务状态 | 官方 | 用于轮询后台整理任务 |
| 冲突/矛盾判定、时效取代语义、`superseded_by` | 插件补 | 官方 #5267 尚未提供 |
| 价值分级、冷热分层建议 | 插件补 | 官方只给聚合热度/陈旧度 |
| 本地归档、墓碑、防复活 | 插件补 | 归档副本存本机；从 OV 活跃记忆移出需走官方写接口，无权限时只提案 |
| Golden 查询回归、注入条目/token 统计 | 插件补 | 官方没有逐次改动前后回归 |
| 调度台 UI、审批、批量、回滚、定时 | 插件补 | 主体体验 |

插件不自研：向量库、embedding 索引、去重合并执行引擎、服务健康监控、官方统计口径。去重/合并执行只调官方；官方不可用时重复类只出报告，不执行。

## 3. 部署场景与连接模型

### 3.1 连接字段

`ovmem_connections`：`id`、`name`、`kind`（`self_hosted` | `local` | `official`）、`endpoint`、`auth_mode`（`api_key` | `dev` | `official`）、`auth_ref`（凭据引用，不落明文到库/日志）、`scope_roots`（探测得到的可访问根 URI）、`ops_channel`（可选：`none` | `local_cli` | `ssh`，含命令模板但只存引用/掩码后的目标）、`probe`（最近一次探测结果 JSON）、`created_at`、`updated_at`。

- 密钥只存 Host 侧安全位置（例如本机 `~/.dsh` 下 0600 文件或环境变量引用；具体复用现有最接近的密钥存放方式，绝不放 repo、SQLite 明文、前端状态或日志）。
- 不同账号建多个连接；同一账号下不同 OV user（如 `default`/`ops`/`promoter`）若命名空间不同，也各建各的连接，不合并。
- `ops_channel` 只给自建/本地连接用，且必须默认关闭；官方服务连接永远不启用本地/SSH 运维通道。

### 3.2 连接探测（CapabilityProber）

新建/编辑连接时按顺序执行，结果存 `probe` 并打时间戳：

1. `GET /health`：拿版本、auth_mode、healthy。
2. `GET /ready`、`/api/v1/observer/system`（按权限，失败只记不可用，不阻塞）。
3. 作用域发现：用该连接的 key 列出可访问根（如 `viking://user/<uid>/memories` 及按配置纳入的 peers），记录实际 scope；读不到就报权限问题，不猜路径。
4. 官方统计探测：尝试 `GET /api/v1/stats/*` 中与 memory health / staleness / extraction 相关的端点（以文档与响应为准）；记录 available/forbidden/not-found。
5. 官方整理探测：自建/本地且配置 ops 通道时执行 `ov compile memory --help`（或旧版 `ov compile --help`），记录支持的命令形态；官方服务走其公开 API 探测（如未开放则记 unavailable）。**不因为探测就执行任何整理。**
6. 官方快照/任务（如 `ov task status --help`、可用 API）探测。
7. 写接口能力：通过 API 元数据/只读检查判断是否具备写/编辑/删除权限；不实际写测试数据。

探测结果决定 UI：不可用能力显示灰色说明；全部不可用只留设置页与诊断。

### 3.3 三场景映射

| 场景 | 连接 | 官方统计 | 官方整理 | 官方快照 | 深查/本地数据 |
| --- | --- | --- | --- | --- | --- |
| 线上自建（含隧道到 127.0.0.1） | endpoint + key；可选 ops 通道（SSH/本地 docker exec 模板） | HTTP | HTTP 或经 ops 通道跑 `ov` CLI | 同左 | 仅当 ops 通道配置且可用；否则只用 API |
| 本地部署 | `http://127.0.0.1:<port>` + key；dev 可裸连 | HTTP | 本地直接跑 `ov` CLI | 同左 | 可直接读本地目录但首期只用官方能力，文件系统深查留到后续 |
| 官方 OV 服务 | 官方 endpoint + 账号凭证 | 官方开放则用 | 官方开放的原生能力；无则写「当前连接不支持」 | 官方开放则用 | 只用官方 API，不碰本地/SSH |

`dev` 模式（无认证）：UI 显示黄色警告「dev/ROOT，无隔离，谨慎写入」，默认只读；写操作额外确认。

### 3.4 降级规则

- 官方统计 404/403：总览对应卡显示「该连接不支持官方统计」，插件自算指标标注「插件估算」。
- 官方整理不可用：重复/合并 findings 只读报告，提案里的执行按钮置灰并说明原因。
- 官方快照不可用：允许本地受影响条目快照后再执行（仍走官方整理），回滚用本地副本。
- 任何接口超时/401/权限错误：单阶段标记失败原因，继续其余只读阶段；不部分写入。
- OV 不可达（如隧道断）：连接离线，保留历史报告只读可见，按钮禁用并显示错误。

## 4. 代码落点（全部在 dsh-dispatch-board 内）

- `src/ovmem.ts`（纯规则，无 I/O；加入 `scripts/build-host.mjs` 的 `HOST_MODULES` → `host/ovmem.js`）：常量、状态枚举、找错/提案/评分数据结构与校验、风险级规则、输入输出 schema、纯函数（如 valueScore、finding 归类、置信度阈值判断）。客户端需要的常量也从这里引。
- `host/ovmem-store.js`：新表、迁移、原子读写、artifact 存取（`join(dirname(ledgerPath(ctx)), 'ovmem-artifacts')` 下按连接/快照分目录）。只操作 `ovmem_*` 表，不改既有表。
- `host/ovmem-adapter.js`：OV HTTP 客户端（fetch 注入便于测试）、认证头、超时与重试（只读幂等请求）、能力探测、官方 stats/observer 调用、官方 `ov` CLI 执行器（注入 `exec`，支持本地或 SSH 模板）、官方任务轮询、官方快照。错误归一化成 `{code, stage, retryable, message}`；日志里对 key 打码。
- `host/ovmem-audit.js`：快照归一化、hash、增量 diff、重复候选（精确 hash + 相似度/指纹）、声称抽取与冲突判定（调注入的 LLM 函数，只送候选片段）、价值评分、golden 查询回归。所有 LLM 调用走依赖注入，测试不调真模型。
- `host/ovmem-runner.js`：任务编排与阶段进度（拉取快照 → 官方读数 → 结构检查 → 重复候选 → 冲突/取代 → 价值评分 → 召回回归 → 出报告）、单连接单任务锁、取消、重启恢复、定时调度（Host 存活时内置 timer，不新起进程）、预算与限速。
- `host/ovmem-exec.js`：提案状态机、审批、执行、校验、回滚、墓碑。官方整理执行、插件自有写操作都走这里。
- `index.js`：在现有 `route()` 下挂 `/ovmem` GET/POST；用打开的 db/ledger 目录初始化 engine（仿照 checkup 的惰性初始化与 shutdown）；注册 Host 侧定时器；不新增端口/服务；小改 `scripts/build-host.mjs` 的 HOST_MODULES。
- `src/ovmem-view.tsx` + `src/ovmem-styles.ts`：前端面板。集成到 `src/client.tsx`：`BoardView` 增加 `'ovmem'`、`t('viewOvmem')` 文案（中英文等 locale 按现有补全规则）、在 checkup 旁增加 Tab 按钮、`ui.view === 'ovmem'` 渲染 `<OvmemView/>`；ui 持久化恢复时识别 `ovmem`；**默认视图保持不变**。
- 测试：`test/ovmem*.test.mjs`；必要时扩展 `smoke.mjs`（不得削弱既有断言）。
- 文档：本文件；实现完成后补 README 功能说明/存储表/验证记录。

新表（`ovmem_` 前缀）至少包括：`ovmem_connections`、`ovmem_findings`、`ovmem_proposals`、`ovmem_snapshots`、`ovmem_memory_items`、`ovmem_claims`、`ovmem_changes`、`ovmem_tombstones`、`ovmem_golden_queries`、`ovmem_eval_runs`、`ovmem_settings`。字段与 JSON 细节实现时定，但必须带 `connection_id`、`created_at`、状态、可追溯的外部任务 id（如有）。

## 5. 体检流水线与规则

### 5.1 阶段（每阶段可单独失败并记录）

1. `snapshot`：按连接作用域递归 list/read 归一化条目（uri、类型、标题、正文、更新时间/推断时间、hash、token 数、来源）。与上次快照比新增/修改/删除。只读。
2. `official-stats`：拉官方统计/健康/陈旧度/抽取指标并记录来源；拿不到标 `unavailable`。
3. `structural`：对快照可见条目做确定性检查：空内容、占位摘要（如 `[Directory overview is not generated]`）、重复 URI、读取失败、明显畸形元数据；官方 API 能看到什么查什么，不越权。
4. `duplicates`：精确重复（规范化后 hash）+ 近似重复候选（现有 embedding 能力或本地相似度；拿不到 embedding 时用文本指纹/标题聚类）。这些是「发现」，执行交给官方整理。
5. `claims-conflicts`：对偏好/实体/决策/约束等条目抽取原子声称 `{subject, predicate, value, polarity, valid_from, authority, source_uri}`，规则 + 候选对模型判定关系：`duplicate | refines | supersedes | contradicts | unrelated`，每条带证据与置信度。权威性优先于时间：用户明确表态 > 实测事实 > 助手归纳 > 推测。
6. `stale`：过期只认证据：被更新表态/决策/迁移/完结取代；不按年龄清偏好。事件类不判过期，只在超宽限期时建议冷档。
7. `value`：价值评分（权威性、稳定性、复用度、具体性、时效、非冗余性）给出 `hot | warm | cold | archive` 建议；输出理由。
8. `recall-eval`：golden 查询集（初始为空，可在设置/记忆库页手动添加；后续从真实问题沉淀）逐条跑检索，算 hit@k / MRR；与上次比；无 golden 集时跳过并标注。
9. `report`：汇总 health 四块（索引/官方可用性、内容一致度、冗余卫生、召回健康按可用数据）、待确认数、自动已修数、覆盖率、每个 finding 的来源与状态。

进度：Host 按阶段发事件，前端轮询或沿用现有事件模式取进度；任务可取消，重启后未完成 run 标为 interrupted 可重跑。

### 5.2 发现与建议类型（枚举，纯模块定义）

`official-health`（官方统计/健康异常）、`dup-exact`、`dup-near`、`conflict`、`superseded`、`stale`、`low-confidence`、`low-value`、`misclassified`（低置信时不自动改）、`broken`（读取失败/空/占位）。每条 finding：`id, connectionId, type, severity(info|warn|high), confidence(0–1), title, evidence {a:{uri,excerpt,updatedAt}, b?...}, proposedAction, source(official|plugin), status(open|accepted|rejected|applied|dismissed)`。

严重度：`high` = 明确矛盾/明确被取代且会影响行为；`warn` = 重复、占位摘要、过期候选；`info` = 低价值/优化建议。

### 5.3 价值与生命周期

- 高价值：明确长期偏好/禁区/身份事实、已验证可复用决策与踩坑、在用的关键事实、明确纠正旧说法的新表态。合成 canonical 条目，带 `status / valid_from / last_verified / source / supersedes / superseded_by / confidence` 元数据（写在正文元数据区或本地账本并在 UI 展示，不假设 OV 原生支持这些字段）。
- 低价值：寒暄、一次性临时状态、重复总结、纯操作流水、无来源推测。先标「候选降档」，过宽限期且未被召回再建议冷档。
- 过期：偏好只按被取代；实体/项目按状态变化；事件超 `eventColdDays`（默认 180）建议冷档。
- 四层：`hot`（常驻核心档案）→ `warm`（正常可检索）→ `cold`（本地归档，不在 OV 活跃记忆里）→ `delete`（仅用户逐条确认，先归档）。
- 冷档实现：归档副本 + 元数据存本机 artifacts；从 OV 移除走官方写接口（需要该连接具备删除/编辑权限），拿不到权限时只出提案不改。
- 墓碑：归档/删除时记录内容指纹 + 主题 + 取代时间；以后新快照中若出现高相似旧结论且无新证据，生成 `resurrect-suspect`（归到 `conflict`/`stale` 类）交用户确认，不自动删新条目。

### 5.4 风险级与执行

- L0（可授权自动）：仅插件本地维护动作（更新本地快照/索引缓存、归档副本落盘、标记已读）；不写 OV。
- L1（默认人工点确认）：官方 `compile memory` 整理、标取代、归档旧条目、改写 canonical 条目。
- L2（必须逐条确认）：批量删除、改动核心规则/身份类记忆。
- 执行前：重新读取目标条目 hash 与审计时一致，否则标记 `stale` 不执行；受影响内容先存本地快照；若官方快照可用先创建。执行后：回读验证、展示前后差异、更新状态、写 `ovmem_changes`。失败或结果与预期偏差过大 → 提示回滚；回滚按本地副本/官方快照恢复并记录。
- 官方 `compile memory` 规矩：仅在你确认后调用；`--to` 窄范围（优先单个记忆类型目录）；保守 `--instruction`；记录 task_id；轮询至终态；**必须检查 `errors`，部分失败按失败处理并展示**；对 `adds/updates/deletes` 与预期对比，不把「任务 completed」当成功。首阶段只人工手动触发，不自动调度。
- 未实现或探测失败的动作不显示可用按钮；不静默改用插件自研流程。

### 5.5 预算、并发与时间

- 同一连接同时只跑一个审计/执行任务；取消后不再发起新请求。
- 模型判定只对候选对/片段调用；单次 run 有 token/调用次数上限（设置可调），超限停止并报告部分结果。
- 只读请求失败有限重试（指数退避）；429/5xx 暂停；不重试非幂等写。
- 默认调度：每日增量快检 + 每周全量 + 每月深度（可选）；避开本地 03:30 备份窗口（自建线上按其服务器时区提示；默认本地 10:00 增量 / 周一 10:00 全量）。定时在 Host 存活时执行，未运行则下次启动补一次增量。

## 6. UI 设计

### 6.1 入口与状态

- `src/client.tsx`：view tabs 顺序保持现有，在 `降智测试` 旁新增 `记忆体检`；`data-db="view-ovmem"`（或现有命名风格一致的自定义属性）。未配置连接时进入引导页。
- Tab 徽标：有待确认 finding 数时显示数字点；不阻塞其他 Tab。

### 6.2 页面结构

1. **连接栏**：连接选择器（显示「部署类型 · 账号 · 身份」+ 状态点）；`立即体检`；`设置`。切换连接刷新全部数据。连接不可用时顶部黄色条说明（离线/权限/无官方能力）。
2. **总览**：四块小分 + 上次体检时间 + 官方统计摘要（标注「官方 · 时间」）+ 插件指标（标注「插件估算」）+ 待处理 N / 已自动修 M（可撤销）。
3. **页签**：`待处理`、`总览`、`记忆库`、`已归档`、`变更记录`、`设置`。
4. **待处理**：按风险分组卡片；卡片包含类型徽标、严重度、置信度、一句问题、新旧原文对照（URI 可展开全文、来源时间）、建议动作；按钮 `采纳` / `驳回` / `改一改` / `看原文`。驳回弹小列表选原因（不准确/需保留/以后再说）。批量：勾选后 `采纳所选`；同型批量折成汇总卡；`忽略此类` 记抑制。键盘：`J/K` 上下、`A` 采纳、`R` 驳回、`Enter` 展开。采纳后 Toast 可撤销。
5. **记忆库**：按类型/状态（hot/warm/cold）/标签/关键词筛选；只读浏览，支持跳到来源 OV；不在这里直接改正文（改动走提案）。
6. **已归档**：列出冷档条目、归档原因、时间、原 URI、恢复按钮（恢复即生成提案）。
7. **变更记录**：每次执行/回滚，含 before/after、操作者（用户点击/自动 L0）、官方 task_id、errors；提供按条/按批回滚。
8. **设置**：连接管理（新增/编辑/探测/删除）、定时开关、自动项（默认全关）、宽限期/事件冷档天数、模型选择（复用现有 `ctx.llm` 模型目录与推理档 UI）、预算上限、golden 查询集管理。

### 6.3 首次连接向导

选部署类型（线上自建/本地/官方服务）→ 填 endpoint 与 key → 「测试连接」→ 显示版本、auth_mode、作用域、能力表（可用/不可用及原因）→ 保存。密钥输入框只写不回显；保存后仅显示掩码/引用。`dev` 模式给黄条警告。

### 6.4 文案与响应式

- 中文产品名固定「记忆体检」；英文 `Memory Check`；内部 `ovmem` 不变。其余语言按现有机制回退英文。
- 参考 `checkup` 的视觉变量与布局习惯，检查 1440 与窄屏 390 不溢出；卡片列表虚拟化或分页，避免百条 finding 卡顿。

## 7. 实施顺序（阶段验收）

### P0 · 骨架 + 能力探测 + 官方统计（只读）

- [ ] `src/ovmem.ts`、`host/ovmem-store.js`、`host/ovmem-adapter.js`、`host/ovmem-runner.js` 骨架；`index.js` 挂 `/ovmem` 路由（连接 CRUD、探测、触发只读统计拉取、读取状态）。
- [ ] `src/ovmem-view.tsx` 顶栏 + 连接管理 + 能力表 + 总览（官方统计/不可用说明）；Tab 接入 client。
- [ ] 三种部署的连接字段/预设表单；密钥不落明文日志。
- [ ] 对线上 default（v0.5.5）跑探测并记录实际能力：`/api/v1/stats/*`、`compile memory`、快照、任务接口到底哪些可用。
- 验收：不写 OV；能新增并探测一个连接；不可用能力标注清楚；刷新/重启后连接与探测仍在；不新建任何插件/进程/端口。

### P1 · 只读体检报告

- [ ] 快照采集 + 增量 diff + 归一化存储。
- [ ] 确定性检查（空/占位/重复 URI/读取失败）+ 精确重复 + 近似重复候选（不调用官方整理）。
- [ ] `待处理` 列表与筛选/展开/驳回原因；首次真实报告跑通 default 连接。
- 验收：全流程只读（OV 原文 hash 对比不变）；报告包含来源与置信度；采样核对误报并记录；取消/重启后状态正确。

### P2 · 冲突、过期与价值分级

- [ ] 声称抽取/候选对判定（注入 LLM，可 fake 测试）；冲突/取代/过期 findings。
- [ ] 价值评分、hot/warm/cold 建议、事件宽限期规则。
- [ ] golden 查询管理与召回回归计算；本地归档副本存储；墓碑数据结构。
- [ ] 提案状态机与 `变更记录`；本地归档/标记类 L0 演示；不改 OV 正文之前先只出提案。
- 验收：人工抽样 20–30 条检查准确率并调阈值；对同一快照重复跑结果幂等；无 golden 时明确跳过。

### P3 · 执行官方整理与回滚

- [ ] `host/ovmem-exec.js`：审批后按窄范围调用官方整理（兼容探测到的 CLI 形态；仅自建/本地 ops 通道或官方 API），拿到 task_id 并轮询；解析并展示 `adds/updates/deletes/errors`；部分失败按失败处理。
- [ ] 执行前本地备份/官方快照；执行后回读 + hash 校验 + 预期对比；失败/偏差回滚；`ovmem_changes` 可回滚。
- [ ] 冲突/取代获批后的官方写接口操作（该连接支持时）；无权限时提案按钮禁用并说明。
- 验收：测试用 fake OV/CLI 覆盖成功、部分失败、任务失败、回滚；真实环境先仅在测试/小范围经用户确认后验证一次；不自动触发。

### P4 · 调度、可见性与收尾

- [ ] Host 存活期间定时增量/全量、启动补跑、单任务锁；预算/限速。
- [ ] Tab 数字徽标；可选 QQ 摘要（只在已有通道可干净复用时做，不新建服务/插件；做不了就只保留调度台红点）。
- [ ] README、locale、样式、响应式；扩展 smoke；单测、构建、`git diff --check`；按既有流程生成 `client.js` 与 `host/ovmem.js`（`scripts/build-host.mjs`）；不残留临时产物。
- 验收：测试与 smoke 通过；构建产物更新；无临时文件；README 写明已验证/未验证项。

## 8. 总体验收清单

- [ ] 只改 `dsh-dispatch-board`；无新插件/新仓库/新常驻服务/新端口。
- [ ] 三种部署都能建连接并探测；能力不可用时明确降级，不假装支持。
- [ ] 账户级隔离：每个连接的快照/发现/提案/归档/日志互不串；没有跨账号入口。
- [ ] 默认只读；写入全部经审批（或显式 L0），有备份、日志、回读校验、回滚演练通过。
- [ ] 官方统计有来源与时间；`compile memory` 仅在可用且获批时调用，errors 必须被解析与展示。
- [ ] 刷新/切 Tab/重启后连接、报告、进度、提案状态保留；运行中任务可恢复或标 interrupted。
- [ ] 无密钥泄漏：仓库、SQLite 明文、日志、前端状态、错误消息里都没有 key。
- [ ] 现有测试不削弱，新增单测与 smoke 通过，`git diff --check` 干净。

## 附录 A · 给新 session 的实施 prompt

```text
你要在现有仓库 /Users/somnuszyy9527/workspace/test/dsh-dispatch-board 里实施「调度台记忆体检（ovmem）」功能。

硬性要求（用户明确要求，优先于一切习惯做法）：
1. 不新建插件、不新建包/仓库、不新增常驻服务或端口。全部实现在现有 dsh-dispatch-board 插件内：Host 逻辑 + 纯规则 + 前端 Tab + 样式/文案 + 测试 + 文档。
2. 先完整读 docs/ov-memory-checkup-plan.md（本功能的实施方案），再读 docs/checkup-checklist.md 和现有代码（index.js 的 route()/checkup 路由与惰性初始化、host/checkup*.js、src/checkup*.ts(x)、src/client.tsx 的 BoardView/tab/locale、scripts/build-host.mjs 的 HOST_MODULES、test/、smoke.mjs）。一切以仓库当前状态与官方 OV 文档/实际探测为准，不沿用聊天里的任何未验证结论。
3. 官方优先：官方已提供的能力（/api/v1/stats/*、/api/v1/observer/*、ov compile memory、官方快照、ov task status 等）一律调用官方；探测不到/该连接不支持就明确降级或隐藏，不自己重写去重合并引擎、向量库或官方统计。你的代码补的是官方没有的：冲突/取代、价值分级、归档/墓碑、提案审批、回滚、召回回归、调度台 UI。
4. 账户级作用域：一个连接 = 一个 OV 部署 + 一个账号身份。绝不跨账号读取、汇总、投稿；不做共享记忆池。多个账号各建连接、各存各的。
5. 默认只读审计；任何写 OV 的操作必须用户确认或显式 L0 授权，有备份、校验与回滚。不自动升级 OV、不改 OV 服务端配置/密钥。dev 模式必须告警。
6. 密钥只存 Host 侧安全位置，不进仓库、不进 SQLite 明文、不进日志/前端状态/错误消息。不要打印或复述任何真实密钥。
7. 不改 package 版本号，不自动 commit/push；不要覆盖或回滚工作区已有改动。

实施顺序按实施方案第 7 节：P0 骨架+能力探测+官方统计（只读）→ P1 只读体检报告 → P2 冲突/过期/价值分级+提案与召回回归 → P3 官方整理执行与回滚 → P4 定时/可见性/收尾。
- 每个阶段完成后按方案该阶段验收清单自测，再进入下一阶段；P3 涉及真实写 OV 的动作在代码层面完成后只做 fake/本地验证，真实环境调用必须等我明确确认。
- 每一步遵守仓库现有风格与约束：纯规则放 src/ovmem.ts 并加入 scripts/build-host.mjs 的 HOST_MODULES；数据库只加 ovmem_* 表；路由挂 /ovmem（/api/dispatch-board/ovmem）；前端在 src/client.tsx 注册顶层 Tab「记忆体检」（内部 ovmem，位置挨着降智测试），默认视图不变；复用现有 i18n、下拉/弹层/样式变量和 ctx.llm 模型目录。
- 测试：新增 test/ovmem*.test.mjs，用 fake 的 fetch/exec/LLM，不调真实模型/OV；不削弱现有测试；构建用仓库既有命令（node scripts/build-host.mjs、node build.mjs 等）；必要时扩展 smoke.mjs；结束时跑相关单测、构建、smoke 与 git diff --check，确认没有临时产物或残留进程。

交付方式：分阶段汇报——每阶段说明改动的文件、验证命令与结果、实际探测到的官方能力（只读探测）、未解决风险；全部完成后按方案第 8 节总验收清单逐条给证据。遇到必需改动现有行为或引入新依赖，先停下说明原因与影响，等确认再做。
```

## 9. 实施记录（2026-12-29）

### 9.1 代码落点

- `src/ovmem.ts` → `host/ovmem.js`（已加入 `scripts/build-host.mjs` 的 `HOST_MODULES`）：连接校验、风险级/状态枚举、内容解析、结构/重复/声称/价值/golden/墓碑/提案纯规则。
- `host/ovmem-store.js`：只建 `ovmem_*` 表；密钥单独存 Host 侧 `ovmem-secrets.json`（0600，原子写），产物存 `ovmem-artifacts/<connection_id>/`（0600）。
- `host/ovmem-adapter.js`：OV HTTP 客户端（fetch 注入）、认证头、只读幂等重试、错误脱敏、官方 stats/observer/fs/tree/content/read/find/write/delete/snapshot/task API，以及本地或 SSH 运维通道的官方 `ov compile memory`/`ov task status` 调用（exec 注入，本地用 execFile 不经 shell）。
- `host/ovmem-audit.js`：快照归一化、并发受限读取、增量 diff、确定性结构检查、精确/近似重复、声称抽取、LLM 候选对判定、价值评分、墓碑复活检测、golden 召回回归。
- `host/ovmem-runner.js`：连接 CRUD/探测、9 阶段只读流水线、单连接锁、取消、重启恢复、诊断事件、autoL0（仅本地归档副本）、Host 内置定时器。
- `host/ovmem-exec.js`：提案状态机、审批门禁（L0/L1/L2）、执行前 hash 校验、本地备份、官方快照尝试、官方整理任务轮询与 `errors`/范围解析、回读校验、墓碑、回滚。
- `index.js`：`/api/dispatch-board/ovmem` GET/POST 路由、惰性初始化、shutdown 清理、启动恢复与调度 kick。
- `src/ovmem-view.tsx` + `src/ovmem-styles.ts`：顶层 Tab「记忆体检」（内部 `ovmem`，位于降智测试旁），六个页签（待处理/总览/记忆库/已归档/变更记录/设置）、连接向导、能力表、提案审批/改一改、原文查看、回滚、归档恢复、golden 管理、设置；默认视图仍为 `checkup`。
- `test/ovmem-rules.test.mjs`、`test/ovmem-engine.test.mjs`：纯规则与 fake fetch/exec/LLM 全链路测试；`smoke.mjs` 增加新 Tab 与空态断言，未削弱既有断言。

### 9.2 实际只读探测（线上 default，2026-12-29）

通过新 adapter 对白名单本机 `ovcli.conf` 指向的线上 default（`/health` 返回 `version=v0.5.5`、`healthy=true`、`auth_mode=api_key`、`account_id=default`、`user_id=default`）执行只读探测，全程未打印/持久化明文 key，日志中 key 泄漏检查为 false：

- `/health` 200；`/ready` 200；`/api/v1/observer/system` 200（queue/vikingdb/models/lock/retrieval/filesystem 组件可见）。
- 官方统计：`GET /api/v1/stats/memories` 200，返回 `total_memories`、`by_category`、`hotness_distribution`、`staleness`（本次探测时约 6100 条，随线上写入变化）。旧猜想的 `/api/v1/stats/memory-health|staleness|extraction` 实际不存在（404）；以 openapi 与 `/api/v1/stats/memories` 为准。
- 作用域发现：仅 `viking://user/default/memories`；peers 不在默认作用域，不跨用户读取/汇总。
- 官方整理：`ov compile memory --help` 支持 `--to <uri>`、`--instruction <text>`、`--args <json>`；`ov task status <task-id>` / `ov task list` / `ov wait` 可见；本次只跑 `--help` 与 `health`，未执行任何整理。
- 官方快照：openapi 存在 `/api/v1/snapshot/{commit,restore,log,show,diff,...}`。USER/ADMIN 角色的 snapshot/log 必须显式带 `paths`（不带会得到 `403 Snapshot log requires explicit paths`，是探测参数问题而非无权限）；带 `paths=viking://user/default/memories` 后返回 `404 Git_ref not found: main`，表示接口可用、当前分支尚无提交历史。探测已改为带作用域根的 `paths` 并记录为 available；真实提交只在获批执行时尝试。
- 任务接口：openapi 与 `GET /api/v1/tasks` 可用；官方写接口元数据可见（`content/write`、`fs/delete`、`snapshot/commit`），探测只读元数据、未做任何写入测试。
- 官方 openapi 共 156 条路径；`PATCH/DELETE` 等写入能力均未在真实环境调用。

### 9.3 阶段验收与证据

- P0：连接 CRUD/探测/官方统计只读拉取/重启持久化通过 `test/ovmem-engine.test.mjs`（P0 两条）；密钥只在 Host 侧 0600 文件，SQLite/日志/API/错误脱敏有断言。
- P1：快照/增量 diff/结构/精确+近似重复/只读审计跑通 fake；测试断言 OV 文件 Map 前后完全相同、无 write/delete/snapshot-commit 调用；取消/锁/重启 interrupted 有测试。
- P2：声称抽取/注入 LLM 判定/冲突/取代/过期/价值分级/golden 召回/墓碑/提案状态机通过；同快照重复体检 finding id 幂等、无 golden 明确 skipped；账户 A/B 隔离与删除 A 不影响 B 有测试。
- P3：fake CLI + fake OV 覆盖官方整理成功（校验 task_id、adds/updates/deletes、errors、范围、回读）、部分失败（completed 但 errors 非空仍算失败）、任务失败、缺 task_id、越界结果、rewrite 写回/回读/旧 hash 拒绝、归档/墓碑/恢复、L0 本地归档不写 OV、L2 逐条确认、编译/改写/归档/删除的回滚。真实 OV 未执行任何写操作。
- P4：Host 存活内置 timer（不新增服务/端口）、每日/每周/避开 03:15–03:45 备份窗口/启动补跑/状态推进有测试；Tab 数字徽标轮询 `connections[].pendingFindings`；README 与本文档更新；`node scripts/build-host.mjs`、`node build.mjs`、相关单测、smoke、`git diff --check` 在交付前执行。

### 9.4 已知未验证/风险

- 真实环境的 `ov compile memory` 执行、官方快照恢复、`content/write`/`fs delete`、任务终态解析仅在 fake 中以文档形态验证；真实调用需要用户明确确认后小范围演练。
- 官方快照探测必须带作用域根 `paths`（USER/ADMIN 要求显式范围）；线上 default 当前分支尚无提交历史（`404 Git_ref not found: main`），执行 compile 前会尝试创建快照；若提交失败则记录原因并用本地备份继续，回滚优先用本地备份逐条恢复。
- 本地/SSH 运维通道的 `ov` CLI 必须指向与连接相同的账号身份：探测时用 `ov health -o json` 比对 account/user，不一致直接标记 forbidden，避免跨账号混用；不会自动升级 OV 或改服务端配置。
- 语义冲突/取代依赖用户在设置中选择 `ctx.llm` 模型目录中的模型；未配置或模型不可用时该阶段明确跳过，不影响只读报告其余阶段。
- UI 以现有浅色工作台变量实现，1440/390 响应式做了样式约束但未在真实浏览器截图复核；smoke 验证 Tab 挂载、空态与样式变量断言。


### 9.5 本地 Docker 旧 OV 实测（2026-12-29 追加）
- 启动本机已存在的 `yiqiancheng-openviking` 容器（`ghcr.io/volcengine/openviking:v0.4.5`，宿主机 `127.0.0.1:1935`，数据挂载 `workspace/test/yiqiancheng/.openviking`）；不用 root key 访问数据（v0.4.5 明确拒绝 root key 读取租户数据），使用管理员接口返回的普通用户 key（不打印、不落库）。测试结束已删除合成测试文件并停止容器。
- 旧数据实际结构：6 个用户，`/api/v1/stats/memories` 对全部用户均为 0（说明迁移前数据主要不在 memories 目录）；`viking://resources` 约 44 个文件、`viking://user/u_1001/resources` 与 `memories/{identity.md,soul.md}` 有内容。将连接 `scopeRoots` 配置为 memories + resources 后，用真实引擎只读体检得到 47 个可读条目、264 条声称、8 条发现（2 dup-exact、6 low-value，2 warn/6 info），无读失败，全部 9 阶段 done；`/ready` 因旧容器 embedding 订阅过期返回 503（health 仍 healthy，报告仍可用）。旧容器无 snapshot/compile 能力，UI/报告明确降级。
- 真实写演练只针对新建的隔离测试文件 `ovmem-selftest/a.md`、`b.md`（不触碰原有数据，结束时清理并确认 memories 仍仅 identity/soul 两个文件）：官方 `content/write` 创建、rewrite 回读校验、归档删除+墓碑、恢复+回读、rewrite/恢复回滚、陈旧 hash 拒绝归档均通过；`compile-memory` 在旧版本无官方能力时被拒绝且未写入。
- 兼容性修复：v0.4.5 的 `WriteContentRequest` 不接受 `edit_source`，已从通用请求体移除；旧版 `wait:true` 会等待异步向量刷新（embedding 失效时超时），已改为官方默认 `wait:false`；旧版 create 模式会去掉尾随换行，回读校验仅容忍尾随换行差异；`scopeRoots` 已加入连接向导可配置；非 memories 的 resources/skills/sessions 资源类型可识别并参与价值评分。

### 9.6 P5 正确性与回滚兜底（2026-12-29 后续阶段）
- `host/ovmem-exec.js`：无官方快照/官方快照恢复失败时的本地回滚，除恢复/删除备份中的既有条目外，还会按 `change.after.adds` 删除 compile 新增文件并回读确认；fake 测试覆盖“无 snapshot 能力时 compile 成功 → 回滚 → 新增文件消失、原文件 hash 恢复”。
- `official-health` finding：`official-stats` 阶段改为同时读取官方 observer；observer 不健康/组件报错/读取 5xx 或网络失败、官方统计 5xx/网络失败时生成 `official-health`（source=official，proposedAction=none），不再只在总览里静默展示。新增 fake 测试覆盖 observer 异常与 stats 500。
- 独立 `stale` finding：`host/ovmem-audit.js` 新增 `staleFindings`，只认显式元数据证据（`status=stale/expired/obsolete/deprecated` 或 `valid_until` 已过期），不按偏好年龄判过期；与 `superseded` 区分并在 `stale-lifecycle` 阶段并入报告。
- 结构检查补洞：`src/ovmem.ts` 增加 `.failed.json` 专项 broken finding、补充中英文占位摘要模式；`collectSnapshotFiles` 记录重复 URI 并接入 `structuralFindings.duplicateUris`。
- UI：`official-health`/`proposedAction=none` 发现不再显示无效的“采纳”按钮，批量采纳也会跳过不可执行项。
- 验证：`node --test test/ovmem-rules.test.mjs test/ovmem-engine.test.mjs` 28/28 通过；后续执行全量单测、构建、smoke、`git diff --check`。

### 9.7 P6 生命周期与提案闭环（2026-12-29 后续阶段）
- `ovmem_lifecycle` 新表与 `host/ovmem-audit.js` 的 `valueStage`：记录每条记忆 `firstSeenAt/lastSeenAt/lastTier/candidateSince/candidateTier/observedDays/transitions`；低价值/冷档候选在 `graceDays` 内只显示“候选观察中”不产生 finding，满宽限期后才产出 `low-value` 冷档建议；上一轮 golden 召回返回的 URI 会重置候选观察窗（`recalledUris`）。runner 每轮用 `replaceLifecycle` 持久化，跨轮保持 `candidateSince` 与档位迁移记录。
- canonical 元数据与草稿：`isCoreOrIdentityMemory` 识别身份/档案类 URI 与核心规则/禁区/长期强约束，`proposalForFinding`/`createProposal` 将这类 `rewrite-memory` 升级为 L2；`mergeMemoryMetadata` 保留原 `MEMORY_FIELDS` 并合并允许字段（`status/valid_from/last_verified/source/supersedes/superseded_by/confidence/topic/memory_type`），执行 rewrite 前合并、写入后回读校验；`proposalEdit` 可编辑 metadata JSON；新增显式「模型生成草稿」操作（`generate-draft` 路由 + `buildCanonicalDraftPrompt`/`parseCanonicalDraftOutput`），仅用户点击时把冲突关联原文发给所选 `ctx.llm` 模型，草稿仍需人工检查、修改、批准，不自动写入。
- 删除入口：新增 `create-delete-proposal` 路由与记忆库「删除提案」按钮，生成 L2 `delete-memory` 提案（带审计快照 hash），必须逐条 `confirm=true` 执行、先备份再删除、可回滚。
- autoL0 范围：保留 `autoL0`（低价值本地归档副本），新增 `autoL0MarkReviewed`（低置信 finding 自动生成并执行本地 `mark-reviewed`，`operator=auto-L0`，不写 OV）；两者默认 `false`，均在设置页显式勾选。
- 验证：`node --test test/ovmem-rules.test.mjs test/ovmem-engine.test.mjs` 35/35 通过；新增 fake 测试覆盖 graceDays 两轮观察、golden 召回重置、草稿生成+元数据回读/回滚、核心身份 L2 门禁、删除提案 L2/回滚、autoL0MarkReviewed 不写 OV。

### 9.8 P7 官方能力与运维通道补齐（2026-12-29 后续阶段）
- 官方 compile HTTP：`host/ovmem-adapter.js` 探测 openapi 中 `/api/v1/compile/memory`、`/api/v1/memory/compile`、`/api/v1/memories/compile`、`/api/v1/compile` 或 `/api/v1/*compile*` 路径；官方服务连接或未配置 CLI 通道时，发现该公开接口即标记 `transport:'http'`，执行时 POST `{to,instruction,args?}` 并解析 `task_id`；没有发现则保持明确不可用，不启用本地/SSH 兜底，不伪造接口。线上 v0.5.5 实际 openapi 未发现公开 compile HTTP 路径，仍按官方 CLI 通道。
- 任务轮询回退：优先 HTTP `/api/v1/tasks/{id}`；当 probe 显示 tasks API 不可用（或 HTTP 返回 404/405）且连接有 CLI 运维通道时，回退执行官方 `ov task status <id> -o json`（docker_exec/ssh/local_cli 均走注入 exec，测试 fake 覆盖无 tasks API 场景）。
- `--args`：设置页增加每连接默认 `compileArgs`（JSON 对象≤16KB，默认 null 不传）；单个 compile 提案可在「改一改」覆盖或清空；`validateCompileArgs` 校验对象/大小；执行时 CLI 追加 `--args <json>`，HTTP 体携带 `args`。
- `docker_exec`：连接向导与校验支持 `opsChannel.mode='docker_exec'`（容器名正则校验，禁止官方连接启用）；adapter 只执行 `docker exec <container> <ovBin> ...args` argv，不经过 shell；测试断言 argv 形态与 probe/compile 流程。
- 独立快照恢复：新增 `create-restore-snapshot-proposal` 路由与引擎方法，要求连接 probe.snapshot=available、sourceCommit 合法、projectDir 必须位于该连接 scopeRoots 内；变更记录页提供输入与「生成恢复提案」按钮。修复 `executeRestoreSnapshot`：执行前用 `tryOfficialSnapshot` 生成 pre-restore 快照并写入 change.snapshotCommit，回滚恢复的是执行前状态而非再次恢复 source snapshot；本地 backupScope 保留兜底。
- 验证：`node --test test/ovmem-rules.test.mjs test/ovmem-engine.test.mjs` 40/40 通过；新增测试覆盖 docker_exec + args、HTTP tasks 不可用走 CLI task status、官方服务 HTTP compile、restore-snapshot 生成/恢复/回滚/范围拒绝。

### 9.9 P8 调度、预算与快照历史（2026-12-29 后续阶段）
- 真增量快检：`host/ovmem-audit.js` 新增 `collectIncrementalSnapshotItems`，先 `fs/tree` 列表，按 `uri+size+modTime` 复用未变条目（不调用 content/read），只读变更/新增；无上轮快照或任一文件 mtime 不可解析时自动回退全量（`mode:'full-fallback'`）；runner snapshot 阶段记录 `run.mode` 与 `run.incremental{read,reused,fallbackReason}`；manual/weekly 全量，daily（scheduler `full:false`）增量，每月深度（`full:true, deep:true`）标记 `mode:'deep'`。
- LLM token 预算：`createLlmCall` 收集流式 `usage` 的 input/output/total tokens；`settings.maxTokensPerRun`（0=不限）达到后抛 `token-budget` 停止后续候选对调用，`run.llm` 与 `report.llm` 记录 tokens/maxTokens/tokenBudgetExceeded 并保留部分结果。
- 连接级限速：adapter 内置并发信号量（`maxConcurrentRequests`，默认 4）与 429/5xx 全局 `pauseUntil` 退避（`maxRetries`/`retryBaseMs`，指数退避上限 8s）；只读幂等请求重试，POST/DELETE 写请求不重试但仍触发全局暂停。
- 快照历史与清理：每轮快照写入 `ovmem-artifacts/<conn>/snapshot/*.json` artifact，meta 记 `artifact{id,sha256,bytes}`；按 `snapshotRetentionCount`/`snapshotRetentionDays` 清理旧 snapshot 行与 artifact 文件；新增 engine `getSnapshotDetail`/`compareSnapshots` 与 GET `op=snapshot|snapshot-compare`；总览页展示快照历史、diff 计数与「与上一轮对比」结果。
- 调度/时区：`monthlyEnabled/monthlyDay/monthlyTime` 设置与校验（1–28 日）；`schedulerTick` 优先级 monthly > weekly > daily，同月/周/日幂等，启动 catch-up 仍只补一次 daily 增量；`getState` 返回 `serverTimezone/serverUtcOffsetMinutes`，设置页展示 Host 时区提示。
- 验证：`node --test test/ovmem-rules.test.mjs test/ovmem-engine.test.mjs` 45/45 通过；新增测试覆盖增量复用/只读变化文件/不可靠 mtime 回退、token 预算中止后续调用、快照对比与保留清理、月深度调度与时区；adapter 单测覆盖 429 重试、写不重试与并发上限。

### 9.10 P9 UI 体验补齐（2026-12-29 后续阶段）
- Toast 撤销：引擎新增 `undoFinding`（仅 `proposed` 提案可撤销；`approved/executing/applied` 拒绝并提示走回滚）与 `undoDismissType`（移除 suppression 并恢复对应 dismissed finding 为 open）；路由 op `undo-finding`/`undo-dismiss-type`；UI 采纳/驳回/忽略后 Toast 显示「撤销」。
- 批量与分组：待处理新增同类问题汇总卡（按 type 聚合，可「全部采纳」生成提案、「全部批准并执行」仅 L0/L1，含 L2 显示风险较高需逐条确认）；引擎 `batchApproveProposals` 校验全部为 `proposed` 且无 L2（否则整批拒绝），单连接串行执行，单条失败进入 results 逐条展示且不阻断后续；`batchRunning` 与审计/单提案执行互斥。
- 列表体验：发现按严重度分组标题、每页 30 条分页（键盘 J/K 跨页跟随）；记忆库新增 `tag` 过滤（读取 `MEMORY_FIELDS.tags/tag`，大小写不敏感，路由/引擎透传 `itemsTag`）；召回回归设置页展示最新一次与上次的 hit@k/MRR 差值及逐条 golden 行（命中/名次/RR/返回 URI）。
- 连接向导：新增 `test-connection` 路由/`testConnectionInput` dry-run（校验输入、复用已存密钥或新 key/env 引用，仅探测不写库，返回 capabilities/probe 且不回显 key）；UI 增加「测试连接（不保存）」按钮；连接设置/向导显示掩码凭据引用（`store:••••` 或 `env:NAME`）。
- 验证：`node --test test/ovmem-rules.test.mjs test/ovmem-engine.test.mjs` 48/48 通过；新增 fake 测试覆盖撤销发现/提案/忽略类型、已执行提案不可撤销、批量 L0/L1 成功+单条失败+L2 整批拒绝、dry-run 不保存连接/不回显 key、标签过滤大小写不敏感。

### 9.11 P10 可选 embedding 聚类（仅 OpenAI 协议，2026-12-29 追加）
- 范围与开关：按用户要求仅适配 OpenAI 兼容 `POST <baseUrl>/embeddings`。设置新增 `embeddingEnabled`（默认 false）、`embedding:{baseUrl,model,dimensions,apiKeyEnv}`、`embeddingThreshold`（默认 0.82）、`embeddingMaxItems`（默认 600）；启用时必须在设置中配置 baseUrl/model 及 API key（`embeddingApiKey` 只写 Host 侧 `ovmem-secrets.json` 的 `embedding:<connectionId>` 条目，或 `apiKeyEnv` 环境变量引用），未配置/未启用不发起任何 embedding 请求。
- 客户端：[host/ovmem-embedding.js](</Users/somnuszyy9527/workspace/test/dsh-dispatch-board/host/ovmem-embedding.js>) 实现 OpenAI 协议请求（Bearer key、model/input/dimensions、批大小 32、超时/429/5xx 有限重试、响应条数/维度校验、错误脱敏），以及 `cosineSimilarity`/`findSemanticPairs`（阈值、top 排序、最多候选对、跳过完全相同 normHash）。
- 流水线：新增第 `embedding` 阶段（未启用/未配置/无 key/请求失败均 done+skipped/error 并继续）；按 `rawHash + model + dimension` 命中 `ovmem_embeddings` 缓存只计算缺失条目；语义近邻生成 `dup-near`（`subtype:'embedding'`）候选 finding，并作为额外候选对送入现有 LLM 冲突/取代判定（不改变官方整理执行与审批流程）。失败时保留本地指纹结果并在 `run.report.embedding` 标注错误；向量缓存按连接隔离。
- UI：设置页新增 embedding 面板（启用开关、Base URL、模型、维度、Host 侧 key 输入、apiKeyEnv），总览显示本轮 embedding 状态/模型/条目/缓存复用/新算/候选对；`hasEmbeddingSecret` 仅返回布尔，不返回 key；向导/设置仍只显示掩码引用。
- 验证：ovmem 测试 50/50 通过；新增 fake embedding HTTP 测试覆盖默认关闭零请求、OpenAI 请求头/模型/维度、启用权限校验、向量缓存复用（第二次零请求）、`dup-near(embedding)` 候选 finding、维度不匹配/401/500 错误脱敏与降级。仍无真实 embedding/OV 网络调用于测试。
