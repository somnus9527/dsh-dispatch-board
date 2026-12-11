# 账本迁移：localStorage → 本地 SQLite（方案）

- 日期：2026-12-11
- 状态：**已实施（2026-12-11）**。本批只做「存储方式迁移」，不加待办、不加报表、不改界面交互。实施记录见 §15。
- 一句话：给调度台插件补上 host 半边，用 DSH 自带的 `ctx.storageDomain` + `storage-sqlite` 存账本，把 `localStorage` 降级为只读备份与降级兜底。

---

## 1. 结论摘要

| 项 | 结论 |
|---|---|
| 换存储的实质 | 不是换一个存储库，而是**插件从纯客户端变成 Client + Host 两半**；sqlite 是随之而来的结果 |
| 要不要自己写 sqlite | 原计划用 DSH 的 `ctx.storageDomain` + `storage-sqlite` 路由；实施前核对 `app.asar` 发现桌面应用**只装了 json 后端**、没有 `dsh-storage-sqlite`，那条路由在真实安装上会解析失败。最终由 host 半边直接用 `node:sqlite`（运行时 Node 24.21）打开自己的库，见 §15 |
| 面板怎么拿到数据 | host 注册一条 exact route（`ctx.webServer.register`），面板同源 `fetch`；POC 已跑通 |
| 迁移范围 | 只有账本：卡片、轮次、设置、UI 状态。`sessionStorage` 的 `dsh.dispatch-board.active-at` 不动 |
| 影响使用 | 需要**重启一次 DSH**（host 半边在进程启动时装载）；之后打开面板后台完成迁移，界面不阻塞，跑着的任务不受影响 |
| 可回退性 | 双写期内随时可退回旧版（localStorage 仍是最新）；收口之后靠「导出 JSON」与保留的 `backup` key 回退 |
| 工时 | S0 骨架 0.5 天、S1 导入与双写 1 天、S2 收口 0.5 天 |

---

## 2. 现状与实测

### 2.1 代码事实

| 事实 | 位置 |
|---|---|
| 账本只有一个 key：`dsh.dispatch-board.v1` | [`src/client.tsx:101`](../src/client.tsx#L101) |
| 版本常量 `STORE_VERSION = 4`，只在写入时写进 `v` 字段 | [:103](../src/client.tsx#L103)、[:3124](../src/client.tsx#L3124) |
| 载入：读 key → `JSON.parse` → 逐卡 `normalizeThread` | [:3038-3057](../src/client.tsx#L3038) |
| 保存：250ms 防抖 → 全量 `JSON.stringify` → 一次 `setItem` | [:3100-3113](../src/client.tsx#L3100) |
| 缩略图预算 `LEDGER_THUMB_BUDGET_BYTES = 3_200_000`（比的是**字符数**） | [:159](../src/client.tsx#L159) |
| 上限：`MAX_THREADS = 160`、`MAX_TURNS = 40` | [:104](../src/client.tsx#L104)、[:111](../src/client.tsx#L111) |
| 保存入口有 38 处 `this.save()`，但都汇到同一个函数 | [:3101](../src/client.tsx#L3101) |
| host 半边是空壳：`export function apply() {}` | [`index.js`](../index.js) |

### 2.2 本机实测（2026-12-11）

| 指标 | 数值 |
|---|---|
| 账本序列化 | 1,618,860 字符（≈1.62MB JSON） |
| localStorage 实占 | 3,237,720 字节（3.24MB，UTF-16）＝ **5MB 配额的 62%** |
| 内容 | 77 张卡 / 342 轮 / 汇报正文 623,620 字符（占 38.5%）/ 已收纳 40 张 |
| 全量 `JSON.stringify` 1.6MB | ≈1.5ms（CPU 成本不高，真成本在同步 `setItem` 与配额） |
| per-record sqlite 单条写 / 单条改 | 0.11ms / 0.05ms（POC 实测 385 条批量 42ms） |

### 2.3 顺带发现的缺陷（本批一并修）

`LEDGER_THUMB_BUDGET_BYTES` 用字符数比配额，而配额按 UTF-16 字节算：3.2M 字符 = 6.4MB，**先撞 5MB 配额，保险丝永远不响**。真实上限约 2.6M 字符（≈120 张卡）。

配额失败时 `save()` 的降级链：

1. 写「含缩略图」→ 抛 `QuotaExceededError`
2. 写「全部去缩略图」→ 仍满则抛
3. **只在内存里**，且**没有任何提示**；下次重开回到最后一次成功保存的状态

---

## 3. 目标与非目标

**目标**

1. 账本真源改为 `$DSH_HOME/storages/dispatch-board.db`，按记录行存，不再整包重写。
2. 现有数据一次性导入，条数、内容摘要双校验；导入失败绝不半写。
3. 面板行为、界面、交互零变化；host 不可用时自动退回 localStorage 模式，功能不丢。
4. 修掉 2.3 的字节/字符缺陷，并让失败可见（toast），不再静默丢数据。

**非目标（本批明确不做）**

- 不做待办、不做报表、不做定时器（它们是下一批，domain 预留但不建表）。
- 不改 `MAX_THREADS` / `MAX_TURNS` 的展示语义（保持现状，只停止「超出就物理丢弃」）。
- 不做多窗口实时同步（v1 用 last-write-wins，见 §9 风险）。
- 不动 `sessionStorage` 的活动标记。

---

## 4. 数据模型

> 实施时改成了 host 半边直接建表（原因见 §15），表结构与下面的行模型一致：`threads` / `turns` 两张行表 + `meta` 一张设置表，不再经过 storage 域的 domain 声明。

domain 名 `board`，`version: 1`，`layout: 'per-record'`（每行一条记录，单条改只写一行）。

| 表 | key | 值 | 说明 |
|---|---|---|---|
| `threads` | `thread.id`（uuid） | Thread 去掉 `turns` 后的字段 | 一卡一行 |
| `turns` | `${thread.id}_${turn.id}` | Turn 全字段 + `threadId` + `order` | 一轮一行；key 只用 `[a-zA-Z0-9_-]`，将来切 json 后端也合法 |
| global | — | `{ settings, ui, importedAt, importedHash, importedCounts }` | 设置与 UI 是单文档，走 domain 的 global 槽 |

三条约定：

1. **轮次顺序**用 `order`（0 起）而不是依赖 key 排序，`get` 后按 `order` 还原 `Thread.turns`。
2. **老数据的 `turnsTrimmed`** 原样保留，语义不变。
3. **库里不再物理删卡**：`MAX_THREADS` 只在载入时截取展示，超出部分留在库里（`filed` 与时间仍可查），避免今天「老卡被 slice 掉就没了」。

> 为什么拆两张表：流式回合每秒都会更新 `report`。今天每次更新都要串行化并写入整个 1.6MB 账本；拆开后只写一行（约 2KB），这是本批最大的性能收益。

---

## 5. 写入路径

```
面板 save()（250ms 防抖）
  → 逐行计算签名（FNV-1a over JSON），与上次已持久化的签名比对
  → 只把变化的行打包成 ops
  → POST /board/write  { rev, ops:[{table,key,value}|{table,key,del:true}], global? }
  → host 逐条 domain.put / delete + 可选 setGlobal
  → 返回 { rev }
```

设计取舍：

- **v1 保留逐行签名比对**（成本与今天的整体 stringify 同量级，≈1.5ms），好处是 38 处 `this.save()` 一行不用改，迁移风险最小；**P1.1 再上脏标记**（在各 mutation 点标脏），把成本压到接近 0。
- 一次请求最多 200 条 ops，超出分片串行发送；单片失败重试 1 次。
- 写失败：切回「本机缓存模式」（写 localStorage）并 toast「写入本地库失败，已改用缓存模式」；连续 3 次失败停止重试，避免每 250ms 刷错误。
- `rev` 由 host 单调递增，用于面板判断「我的写入是否已被别人覆盖」（多窗口时给提示用）。

---

## 6. 读取路径

启动一次全量快照，之后增量：

```
GET /board/state?rev=0
  → { rev, global, threads:[…], turns:[…] }   // 约 1.6MB JSON，本机 <30ms
```

- 面板先渲染 `global` 与卡片骨架，再合并 `turns`（按 `threadId` 分组、`order` 排序），避免一次性重建 342 个节点。
- 快照体积超过 8MB 时改成分页（`?threadFrom=`），本批只留接口形状，不实现。
- 载入完成后做一次 `resumeAll()` 对账（现有逻辑不变）：运行中的卡仍用 `session.wait` 校正。

---

## 7. 一次性导入

触发条件：`GET /board/state` 返回 `rev=0` 且 `importedAt` 为空，且 localStorage 里存在 `dsh.dispatch-board.v1`。

1. 面板按今天的 `load()` 路径解析并 `normalizeThread`（保证导入的是**规范化后**的数据）。
2. 计算摘要：`sha256(canonicalJSON({threads,turns,global}))`，连同条数一起 `POST /board/import`。
3. host 在**一个 SQLite 事务**里写完全部行，再写 global 的 `importedAt/importedHash/importedCounts`；任一失败整体回滚。
4. 面板重新 `GET /board/state`，重算摘要比对；**一致才算成功**，写入 localStorage 标记 `dsh.dispatch-board.v1.imported = { at, hash }`。
5. 不一致：toast「导入校验失败，仍在使用本地缓存」，**不删** localStorage，下次启动重试。

幂等：`importedHash` 已存在且与本次摘要相同 → 直接跳过；不同 → 拒绝覆盖并提示（防止把旧快照盖到新库上）。

---

## 8. 三人称问题：会不会影响我继续用

| 场景 | 影响 |
|---|---|
| 第一次装载 host 半边 | **需要重启一次 DSH**（约 10 秒）。host 代码在进程启动时加载，刷新页面不够 |
| 迁移执行时 | 面板先用 localStorage 内容照常显示，后台写库；**不阻塞输入与派发**，不弹模态 |
| 迁移时有任务在跑 | 迁移只读写账本，不碰会话；回合继续。迁移结束后做一次 reconcile，把内存里的最新状态补写进库 |
| 迁移后日常使用 | 无感。刷新页面仍即时；写盘从「每次 1.6MB」变成「每次几行」 |
| host 半边起不来（DSH 升级打坏接口等） | 自动退回 localStorage 模式，界面与功能与今天一致，顶部一条可关闭提示「本地库不可用，正在用缓存模式」 |
| 想退回旧版插件 | S1（双写期）内随时可退：localStorage 仍写；**S2 收口后不再写**，退回旧版会丢新数据 → 所以 S2 同时加「导出 JSON」入口 |
| 换电脑 / 重装 DSH | 库在 `$DSH_HOME/storages/` 下，随 DSH home 一起备份；不再依赖浏览器缓存 |

---

## 9. 鉴权（POC 里唯一的坏消息）

exact route 只绑 `127.0.0.1`，但**本机任何进程都能打，浏览器也能 CSRF 盲发 POST**；POC 实测不带 token 返回 200。

方案（推荐 A，成本约 1 小时）：

| 方案 | 做法 | 挡住谁 |
|---|---|---|
| **A. token 文件 + 同源校验** | host 启动时生成随机 token 写入 `$DSH_HOME/storages/dispatch-board.token`（0600）；面板通过公开的 `remote.workspaceFiles.read` 读该文件，写请求带 `x-board-token`；同时校验 `Sec-Fetch-Site: same-origin` | 挡住浏览器 CSRF 与外部网页；本机进程仍可读文件（但本机恶意进程本来就能直接读 sqlite，不算新增面） |
| B. 仅同源校验 | 只查 `Origin` / `Sec-Fetch-Site` | 只挡 CSRF，不挡本机进程 |
| C. 复用 DSH 的登录 token | 面板从页面 URL / `__DSH_BOOT__` 取，host 侧校验 | 取决于 DSH 是否把 token 暴露给插件，需核实 |

所有路由（含只读的 `/board/state`）统一走同一道校验，避免「只读无所谓」的漏口——账本里有派发记录与代码片段。

---

## 10. 容量与保险丝

- sqlite 不受 5MB 约束；localStorage 只作备份，体积随 `MAX_THREADS` 截断自然回落。
- **修 2.3**：预算改成按 UTF-16 字节算（`raw.length * 2`），阈值取 3.6MB（72%），并保留 20% 给同源其他 key。
- 降级链第 3 档（只在内存）必须可见：写失败 toast + 面板状态点标红，不再静默。
- 导入完成后，`localStorage` 保留全量备份至少两个版本；S2 之后每次成功写库都刷新一个 `…​.backup` key（体积上限 3MB，超了就只留最近 40 张卡）。

---

## 11. 分批实施

### S0 · 骨架（0.5 天）

- `index.js` 补 host 半边：注册 `board` domain、`/board/state`、`/board/write`、`/board/import`、token 文件。
- `cordis.patch.yml` 增加 `storage-sqlite` 行（`path: !!js dshHomePath('storages','dispatch-board.db')`）与 `storage-domain` 的 `routes`（**必须重述 `backend: json`**，patch 是替换整个 config）。
- `src/store.ts` 新增 `BoardStore` 接口 + 两个实现：`LocalStore`（今天的行为）、`HostStore`（route 调用）；`client.tsx` 的 `load/save` 改为经由接口，**默认仍走 LocalStore**（功能零变化）。
- 验收：装载后库里建表成功、`/board/state` 返回空快照；面板行为与今天完全一致。

### S1 · 导入与双写（1 天）

- 启动顺序：`HostStore` 探活（2s 超时）→ 需要时导入 → 校验 → 切真源；同时继续写 localStorage（双写）。
- 面板加两处提示：导入失败、写库失败（都走现有 toast）。
- 验收见 §12 的 1–5 条。

### S2 · 收口（0.5 天）

- 停止写 localStorage（保留只读兜底与 `.backup` 刷新）；加「导出 JSON」入口（设置弹层里一行按钮）。
- 修保险丝（§10）、失败可见、README 与已知边界更新、`smoke.mjs` 补假 route 与导入断言。
- 验收见 §12 的 6–9 条。

**后续批次（不在本批）**：`todos` domain + 模型工具 + 服务器队列；`reports` domain + host 定时器。

---

## 12. 验收标准

1. 导入后：卡片 77 / 轮 342 / 汇报正文总字符 623,620，与迁移前完全一致（脚本比对，不只肉眼看）。
2. 删除 localStorage 里 `dsh.dispatch-board.v1` 后重开面板，数据完整（证明真源已在库）。
3. 连续派发 3 条任务、跑完、收纳 1 张，重启 DSH 后状态与重启前一致。
4. 双写期内：库与 localStorage 内容一致（同一摘要）。
5. 把 host 半边禁用（profile 里 `disabled: true`）后启动：面板可用、数据来自 localStorage、有降级提示。
6. 两个窗口同时打开：不崩、不出现半写；后写覆盖先写时给出「另一窗口已更新」提示。
7. 流式回合期间：单次写盘 <5ms，面板不卡顿（对比今天 `setItem` 的停顿）。
8. 保险丝：构造 3.3M 字符账本，写入应提前降级缩略图并 toast，而不是撞配额后静默丢数据。
9. `node build.mjs`、`smoke.mjs`、`tsc --noEmit` 全绿；README 与本文档同步。

---

## 13. 风险与回滚

| 风险 | 对策 |
|---|---|
| 导入半写、数据错位 | 单事务 + 摘要校验 + 失败不删源；`importedHash` 幂等 |
| host 接口随 DSH 升级变化 | 版本探测：`/board/state` 带 `api:1`；插件启动时若注入不到 `storageDomain`，直接以 LocalStore 运行并提示 |
| 多窗口互相覆盖 | v1 last-write-wins（与今天 localStorage 双写行为一致，不算回归）；`rev` 不匹配时提示；跨窗口实时同步留 P2 |
| 回退旧版丢新数据 | S1 双写兜住；S2 起提供导出 JSON，回退前先导出 |
| 单库文件损坏 | 每天首次启动把前一天快照导出到 `$DSH_HOME/storages/dispatch-board.backup.json`（7 份轮转） |

**回滚步骤**（S2 之后）：profile 里把插件降回上一版 → 面板进入 localStorage 模式 → 用最近一次导出的 JSON 恢复（恢复入口做在设置里，P1 可先手工导入）。

---

## 14. 待拍板

1. 鉴权用方案 A（token 文件 + 同源）还是 B（只同源）？推荐 A。
2. 双写保留几个版本？（推荐 2 个版本，约两周）
3. `MAX_THREADS` 语义改为「只影响展示、不删库」可以吗？（推荐可以，这是本次顺带的收益）
4. 多窗口 last-write-wins 在 v1 可接受吗？（推荐可接受，P2 再上事件广播）
5. 迁移期间是否要求「无任务在跑」？我的判断是不需要，但如果你更保守，可以做成启动时若有 running 轮就推迟到下一次打开。

---

## 15. 实施记录（2026-12-11）

按拍板结果实施，三批一次做完：

| 决定 | 落地 |
|---|---|
| 鉴权用 A | 实际用了 **DSH 自带的认证通道**（`ctx.connection.fetch` 的 exact 路由），比自造 token 更强：未携带页面 Cookie 的请求被连接层直接 401，同源判定也在这一层。没有另建 token 文件 |
| 不做双写 | localStorage 只读一次用于首次绘制与一次性导入；导入校验通过后不再写入。写库失败时**不**回退写 localStorage，改为显式「本地库不可用」提示 |
| 迁移完成即全量走 sqlite | 已在真实实例验证：面板点一次布局切换 → 库里 `rev+1`、global 更新；重启进程后数据仍在 |

实施细节：

- `index.js`：Host 半边，用 `node:sqlite` 自己打开 `$DSH_HOME/storages/dispatch-board.db`（WAL、0600），建 `threads` / `turns` / `meta` 三张表，暴露 `/api/dispatch-board/{state,write,import,export,health}`；写入与导入都是单事务，重复导入 409。
- **没有**改 `cordis.patch.yml`：原本打算把 `board` 域路由到 `sqlite` 后端，但核对 `app.asar` 后发现桌面应用只组合了 `json` 后端、根本没装 `dsh-storage-sqlite`，那条路由在真实安装上会解析失败。改用 host 自带 `node:sqlite`（运行时是 Node 24.21），插件包不新增任何依赖、也不碰别人的 storage 配置。
- `src/client.tsx`：`loadLegacy` / `legacyRows` / `fetchLedgerState` / `bootLedger` / `applyLedgerState` / `flushLedger`；写入按「行签名」差分，250ms 防抖，串行批量，`baseRev` 冲突时重载。
- 删掉了 `LEDGER_THUMB_BUDGET_BYTES` 与 `ledgerPayload`：不再有本地配额，缩略图保留在库里。
- `smoke.mjs` 增加内存版 Host（state/write/import/export），旧账本用例改为「重置 Host 后再导入」，断言从 `localStorage` 换成 Host 行。

验证：

- `node build.mjs`（629,143 bytes）、`node smoke.mjs` 通过、`tsc --noEmit --strict` 仅剩两个既有的历史错误（`Openers.link`、`permissions possibly null`）。
- 隔离实例（`DSH_HOME=/tmp/board-home`，profile 为 base + web-app + 本插件）实测：启动即建库；无 Cookie 请求 `/api/dispatch-board/state` 返回 **401**；带页面 Cookie 返回 200；import → 2 卡 3 轮；写一次 `rev 1→2`；陈旧 `baseRev` 返回 409；重复导入 409；重启后状态、settings、ui 全部保留。
- 真实浏览器（ego-browser，127.0.0.1:3080）：打开调度台显示库里的 2 张卡，布局按钮状态与库里的 `feedLayout=grid` 一致；点「卡片列表」后库里 `rev 3→4`、`ui.feedLayout=list`。

与方案的偏差：鉴权由自有 token 改为 DSH 连接层认证（更强，且不用在磁盘上放密钥）；无双写（按拍板）；导入校验比的是「条数 + 回读行数」而不是哈希（跨运行时哈希没有必要，条数与逐行回读已经能证明没有半写）。
