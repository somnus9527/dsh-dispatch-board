# 调度台内建浏览器（分栏 + 浮窗 + 标注）实施方案

状态：**未实施**（本文件先行；实现完成后回补“实施记录”章节）
目标版本：0.10.0
日期：2026-12-08

## 0. 结论摘要

- 能在调度台面板内做一个常驻网页区，**不需要改 DSH 内核**：插件可以自己向主进程申请 guest lease 并创建 `<webview>`。
- 面板是 keyed main 插槽，切走会卸载，所以网页不能住在 React 树里；用**自持载体**（挂在 body、只改 rect 与显隐、永不 reparent）实现等价于 `keepMounted` 的保活。
- 两种形态共用同一个载体，只是“位置来源”不同：**分栏**跟随面板里的占位 div，**浮窗**跟随自己的 `{x,y,w,h}`。
- 标签条、历史、书签、标注都在本插件内实现；租约、导航、崩溃恢复是主要的复杂度所在。
- 分 6 批落地，预计 4–5 天工作量。

## 1. 目标与非目标

### 目标

1. 调度台面板内出现一个可切换的网页区：左侧任务流 + 右侧网页（分栏），或独立浮窗。
2. 浏览器能力：内部标签条（多页）、地址栏、前进 / 后退 / 刷新、页面标题、历史列表、书签。
3. 标注：检视模式下鼠标悬停高亮 DOM，单击选中，写备注，结果落进调度台输入框（派发框或卡片回复框）。
4. 形态与数据在重启后恢复：上次的形态、浮窗位置、标签集合、历史、书签。

### 非目标

- 下载、页面权限（摄像头 / 通知）、原生弹窗、打包版 DevTools —— 主进程固定策略，不做。
- 不修改 DSH 仓库，不接管原生 `browser` tab 类型。
- 不改变调度台现有派发 / 卡片 / 草稿逻辑。

## 2. 已核实的事实（方案前提）

| # | 事实 | 出处 | 影响 |
|---|---|---|---|
| 1 | 主面板是 `main` 插槽的 keyed 入口（`entryKey: panelId ?? 'conversation'`），切走即卸载 | `packages/client/ui-layout/src/client/AppFrame.tsx:49` | 网页不能放 React 树里 |
| 2 | 主面板激活时右栏 `show(undefined)` → `closeRightbar()`，右栏不存在 | `packages/client/ui-sidebar-right/src/client/index.ts:171`、`ui-layout/src/client/stores.ts:139` | 不能依赖 DSH 右栏 |
| 3 | 右栏标签按会话存（`SidebarState.bySession`） | `ui-sidebar-right/src/client/stores.ts:270` 起 | 即使能用也不是跨会话 |
| 4 | `keepMounted` 只对 `sidebar.right.pane.tab` 座位生效 | `ui-sidebar-right/src/client/shell/SidebarRight.tsx:208` | 主面板内没有现成保活 |
| 5 | 插件可调 `window.dshDesktop.browser.acquire(workspace)` 拿 lease+partition | `apps/desktop/src/preload-app.ts:118`、`preload-browser.ts` | 可自建 webview |
| 6 | 主进程 `will-attach-webview` 校验 `src=about:blank#<lease>`、partition、`attached` 一次性 | `apps/desktop/src/browser-guests.ts` | 同一 lease 不能二次挂载；webview 不能 reparent |
| 7 | 固定 guest 策略：`sandbox:true`、`nodeIntegration:false`、`disableDialogs:true`、`devTools:!app.isPackaged`、权限/下载/原生弹窗拒绝 | 同上 | 页面 `alert/confirm` 不可用；标注退出确认需自绘 |
| 8 | 分区按 workspace 的 canonical CWD：`cwd:<path>`，无 workspace 用 `session:<id>` | `ui-sidebar-browser/src/client/electron/workspace.ts` | 调度台需自选一个分区键 |
| 9 | 调度台输入框是 `BoardInput`（Lexical），暴露 `append/insertQuote/setText/replaceWithText` | `src/editor.tsx:255-285` | 标注落点实现简单 |
| 10 | 第三方标注插件只认 `webview[data-sidebar-browser-frame="webview"]` 与 `webview[data-bt-browser]` | `dsh-browser-annotation/client.js` | 自建 webview 用自有标记，两插件互不干扰 |
| 11 | 调度台账本已持久化到 localStorage（`STORE_KEY`），草稿只在内存 | `src/client.tsx:2163/2220/4010` | 草稿跨重载会丢，见 §7 风险 6 |

## 3. 架构

### 3.1 三层

```
React 面板（会被卸载）
  └─ BrowserSlot：占位 div，只做两件事
        · 上报自己的 getBoundingClientRect()
        · 渲染壳的一部分（模式切换按钮、标签条、地址栏）——壳的 DOM 可以随面板卸载
自持载体（插件创建，挂在 body，永不 reparent）
  └─ Carrier div（position: fixed）
        └─ <webview data-db-browser>（每个标签一个，常驻）
标注层
  └─ 注入 guest 的脚本（检视模式 / 高亮 / 备注面板）
```

要点：**只有 webview 必须自持**。壳（地址栏、标签条）可以留在 React 里，因为它没有进程状态，重渲染即可。

### 3.2 载体（Carrier）

- 插件 `apply()` 时创建一个 `div` 追加到 `document.body`，`position: fixed`，内含 `webview` 容器。
- 只允许两种变更：`display` 与 `left/top/width/height`。**禁止移动 DOM 节点**（reparent 会销毁 guest，且 lease 一次性）。
- 层级：必须高于面板内容层（DSH 面板自身是 `z-index: 10`），低于浮层层（菜单 / 弹层是 70/71），初值取 `25`，实测后调整。
- 裁切：因为挂 body，不受面板 `overflow` 影响；但需自己保证 rect 不越出窗口。

### 3.3 页面与租约（Page）

每个标签一个 webview，生命周期：

1. 激活标签 → `acquire(partitionKey)` → 创建 `<webview name=lease partition=... src=about:blank#lease data-db-browser>` → 追加到载体 → `loadURL(target)`。
2. 关闭标签 → `release(lease)`，元素移除。
3. 面板卸载（分栏模式）→ 载体 `display:none`，**不 release、不移动**。
4. guest 崩溃（`render-process-gone` / 元素失联）→ `release` 旧 lease、`acquire` 新 lease、重建元素、重载当前 URL。
5. 应用重启 → 全部重建，按保存的 URL 重载（页面内存 / 表单 / 登录态不恢复）。

导航事件：`did-navigate`、`did-navigate-in-page`、`page-title-updated`、`did-start-loading`、`did-stop-loading`、`did-fail-load`（错误码分类展示）。

### 3.4 壳（Shell）

- 标签条：内部多标签（上限见 §10），标签 = 标题 + 关闭 + 拖拽排序（可后置）。
- 地址栏：输入 → 校验（复用 `url.ts` 的解析规则：只接受 http/https、拒绝 file/script/data、拒绝带凭据、拒绝 DSH 自身 origin）→ `loadURL`。
- 前进 / 后退 / 刷新：`canGoBack/canGoForward` 由事件维护。
- 历史：每次 `did-navigate` 记录 `{url, title, at}`，去重、限 500 条；点击历史项在当前标签打开。
- 书签：`{url, title, at}`，加/删/列表。
- 模式切换按钮：分栏 ↔ 浮窗。

### 3.5 标注（Annotator）

- 入口：壳上的「标注」按钮 → 载体进入检视模式 → 通知 guest 脚本 `start()`。
- guest 脚本：改编自 `dsh-browser-annotation`（Apache-2.0，保留 NOTICE，注明修改），关键改动：
  - 全局键改为 `__dshBoardAnnotationV1`，检测旧键避免冲突；
  - 增加 `start()` 主动进入检视模式（现状只有右键入口）；
  - 去掉 `sessionId` 耦合；
  - 文案表通过参数传入，避免打包后闭包引用失效；
  - 退出确认改为页面内自绘（`disableDialogs` 使 `confirm` 失效）。
- 交互：hover 画蓝框 → 单击选中（绿框）→ 页面内备注面板 → 「完成并加入对话」→ payload 经轮询回宿主。
- 落点：`insertAnnotationToComposer()` 写入「最近焦点」的 `BoardInput`（派发框 / 卡片回复框），用 `append()` 追加纯文本块；无焦点时落到派发框。
- 格式：`【标注】` 块 + `页面/标题/元素/定位/文字/方位` 的 JSON + `我的备注：`。

### 3.6 形态（Placement）

| | 分栏 split | 浮窗 float |
|---|---|---|
| 位置来源 | 占位 div 的 rect | `{x,y,w,h}` 状态 |
| 面板卸载 | 载体 `display:none` | 继续显示 |
| 交互 | 无 | 拖动（地址栏区域）、四角缩放、贴边钳制 |
| 记忆 | `mode` | `mode` + rect |

切换：分栏 → 浮窗时以当前占位 rect 作为初始 rect；浮窗 → 分栏时若不在调度台面板，先 `selectPanel(PANEL_ID)` 再吸附（复用现有自愈动作）。

## 4. 模块与接口

新增文件（全部在 `src/browser/` 下，均按本仓库现有注释风格写 JSDoc）：

```
src/browser/carrier.ts     自持容器、rect 同步、显隐、层级
src/browser/lease.ts       acquire/release、元素创建、事件桥
src/browser/tabs.ts        标签状态机（打开/关闭/激活/上限/LRU）
src/browser/history.ts     历史与书签记录（纯函数，可单测）
src/browser/url.ts         地址校验（移植 ui-sidebar-browser 的规则）
src/browser/shell.tsx      地址栏、标签条、历史/书签面板、模式切换
src/browser/annotator.ts   guest 注入 + 检视模式 + payload + 落点
src/browser/panel.tsx      BrowserSlot 占位与面板内集成
```

对外接口（示意，实施时按需微调）：

```ts
/** 载体：插件级单例，与 React 生命周期无关。 */
export interface Carrier {
  /** 把载体对齐到给定矩形并显示；rect 为 null 时隐藏。 */
  place(rect: DOMRect | null): void
  /** 浮窗形态：脱离占位，按自己的矩形显示。 */
  detach(): void
  /** 承载一个标签的 webview 元素。 */
  mount(tabId: string, element: HTMLElement): void
  dispose(): void
}

/** 标签：一个标签一页，独立租约。 */
export interface Tabs {
  open(url: string): Promise<void>
  close(tabId: string): Promise<void>
  activate(tabId: string): void
  snapshot(): readonly TabState[]
}
```

## 5. 数据与持久化

localStorage（与账本分开的 key）：

| key | 内容 | 说明 |
|---|---|---|
| `db-browser.tabs.v1` | 标签 URL、标题、激活序 | 重启后只恢复 URL，不恢复页面状态 |
| `db-browser.history.v1` | 最近 500 条历史 | 去重、按时间倒序 |
| `db-browser.bookmarks.v1` | 书签 | — |
| `db-browser.placement.v1` | `mode` + 浮窗 rect | — |

容量：文本类数据远低于配额；不存页面内容。`quota` 超限时丢弃最旧记录（和账本 `save()` 的降级策略一致）。

## 6. 与现有系统 / 插件的关系

- **原生浏览器**：保留不动。两套浏览器并存，用户可各开各的。
- **`dsh-browser-annotation`**：保留不动。它只认原生标记，不会碰自建 webview；本插件的标注用自己的键与标记，两者可同时启用。
- **调度台现有逻辑**：只在 `db-root` 内增加分栏容器与占位，不改派发 / 卡片 / 草稿 / 自愈逻辑。
- **DSH 版本**：依赖 `dshDesktop.browser` 协议与 lease 语义；`package.json` 已声明 `dsh: >=0.2.2-rc.3 <0.3.0-0`，0.3 升级前需复核。

## 7. 风险与缓解

| # | 风险 | 等级 | 缓解 |
|---|---|---|---|
| 1 | webview reparent 导致 guest 销毁、lease 无法复用 | 高 | 载体固定、只改 rect/显隐；所有标签共用一个容器 |
| 2 | 分栏模式下载体与面板脱节（错位一帧） | 中 | ResizeObserver + rAF 合并；面板动画期间隐藏再显示 |
| 3 | 层级：浏览器挡住 DSH 菜单 / 弹层 | 中 | z-index 介于面板内容层（10）与浮层层（70/71）之间；打开系统菜单时可选临时降级 |
| 4 | 多标签内存：每个标签一个 Chromium guest | 中 | 标签上限（默认 5）+ LRU 释放（release，保留 URL） |
| 5 | 登录态不持久：分区按 workspace，重启丢 cookie | 中 | UI 明示；需要登录的页面建议用原生浏览器（分区行为一致） |
| 6 | 插件重载 / 应用重启后页面与草稿丢失 | 中 | 标签只恢复 URL；草稿持久化列入 P5（见 §10 未决 3） |
| 7 | 页面 `alert/confirm` 被禁用 | 低 | 不依赖页面对话框；标注退出确认自绘 |
| 8 | 小屏分栏过窄 | 低 | 宽度阈值建议浮窗；不强制 |
| 9 | 与原生浏览器快捷键冲突（Cmd+T 等） | 低 | 本期不做快捷键，壳上放按钮 |
| 10 | DSH 0.3 协议变更 | 中 | 版本上限锁定；升级前跑真机清单 |
| 11 | 浮窗拖拽与面板内卡片拖拽（HTML5 drag）抢指针 | 中 | 拖动只在浮窗自己的 chrome 上 `pointerdown` 启动，主体区域不拦截 |
| 12 | 面板内的文件预览对话框与浏览器抢层级 / 焦点 | 低 | 预览对话框属于 DSH 主面板内容，层级 10 以下；必要时打开预览时把载体降到 `display:none` 旁路 |

## 8. 分批实施

| 批次 | 内容 | 改动 | 验收 |
|---|---|---|---|
| **P0 载体与租约** | 自持容器、acquire/release、单页加载、前进/后退/刷新、崩溃恢复 | `carrier.ts`、`lease.ts`、`url.ts` | 面板内出现网页，可导航；切面板回来页面不重载 |
| **P1 分栏壳** | 占位跟随、标签条（多标签）、地址栏、标题、错误态 | `panel.tsx`、`shell.tsx`、`tabs.ts` | 多标签切换不重载；切会话回来仍在 |
| **P2 浮窗形态** | 拖动、缩放、钳制、形态记忆、归位 | `shell.tsx`、`carrier.ts` | 浮窗跨面板常驻；切回分栏能吸附 |
| **P3 历史与书签** | 记录、面板、持久化 | `history.ts`、`shell.tsx` | 重启后历史书签仍在 |
| **P4 标注** | 注入、检视模式、hover 高亮、备注、落点 | `annotator.ts` | hover 高亮；标注落进派发框/回复框 |
| **P5 可选** | `capturePage` 截图进附件、草稿持久化 | `annotator.ts`、`client.tsx` | 按需 |

每批完成后：`node build.mjs` → `node --check client.js` → `node smoke.mjs` → 真机清单相关项。

## 9. 测试方案

自动化：

- `src/browser/url.ts`、`history.ts`、`tabs.ts`：纯函数单测（地址拒绝矩阵、历史去重/上限、标签上限与 LRU）。
- guest 脚本：用 DOM double 跑（参考原插件的测试方式），覆盖检视模式进入/退出、hover 命中、备注提交、无 document 环境降级。
- `node smoke.mjs`：至少覆盖“无 dshDesktop 时入口禁用”的降级路径。

真机清单（webview 无法自动化）：

1. 分栏显示页面，地址栏导航 3 个站点。
2. 标签条新开 / 切换 / 关闭，切换不重载。
3. 切到会话再回调度台，页面与滚动位置保留。
4. 切为浮窗，拖动、缩放、跨面板常驻。
5. 浮窗切回分栏，吸附位置正确。
6. 刷新页面（Cmd+R）后标签按 URL 恢复。
7. 关闭 DSH 重开，标签 / 历史 / 书签 / 形态恢复。
8. 故意访问错误地址，错误态展示。
9. 标注：hover 高亮、单击选中、备注、落进派发框。
10. 与原生浏览器、标注插件同时开启，互不干扰。

## 10. 未决项（需拍板，括号内为默认）

1. **分区归属**：调度台的浏览器没有会话归属，租约分区用「当前选中 workspace 的 CWD」，未选中时用固定 `dispatch-board` 分区（`cwd:<path>` / `dispatch-board`）。
2. **标签上限**：默认 5 个，超出按 LRU 释放（保留 URL，切回时重载）。
3. **草稿持久化是否本期做**：默认不做（独立批次 P5）。
4. **Web 版行为**：无 `dshDesktop` 时入口禁用并提示“仅桌面版可用”，默认不做 iframe 降级。
5. **截图**：默认不做，列为 P5。

## 11. 交接 prompt

```text
在 /Users/somnuszyy9527/workspace/test/deepseek-harness/.dsh-plugins/dsh-dispatch-board 实施
《调度台内建浏览器》方案，方案文档：docs/browser-panel-plan.md（先读它）。

硬约束：
1. 不改 DSH 仓库；只改本插件。
2. 开工前先 `git status`：确认工作区干净；若有未提交改动（可能是别人在改），先向用户确认归属，
   不要覆盖；本方案优先新增文件，接线改动保持最小。
3. 网页必须住在插件自持的 body 级容器里，webview 永不 reparent；只允许改 rect 与 display。
4. lease 一次性：每次物理重建都要重新 acquire；关闭标签要 release。
5. 页面 alert/confirm 被主进程禁用，不要依赖。
6. 不接管原生 browser tab 类型，不动 dsh-browser-annotation。

实施顺序：P0 载体与租约 → P1 分栏壳 → P2 浮窗 → P3 历史书签 → P4 标注。
每批完成后跑 `node build.mjs && node --check client.js && node smoke.mjs`，
并按方案 §9 的真机清单逐项验证。未决项按 §10 的默认值执行，实现前把选择写进文档状态区。

交付：代码 + 更新 docs/browser-panel-plan.md 的“实施记录”（每批状态：已实现/未实现），
以及一段可直接复制的变更说明（改了什么、怎么验证、已知限制）。
```

## 12. 实施记录

（实现完成后回补；每批一行：批次 / 状态 / 日期 / 变更摘要 / 验证结果）
