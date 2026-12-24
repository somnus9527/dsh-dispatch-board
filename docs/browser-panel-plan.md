# 调度台内置浏览器（分栏 + 浮窗 + 标注）方案 v2

状态：**已实现（P0–P5），待真机验收**（POC 见 [browser-poc.md](browser-poc.md)；每批记录见 §12，与方案的差异见 §13）
目标版本：0.10.0
日期：2026-12-09（v1 为 2026-12-08；v3 为实施记录）

## 0. v2 相对 v1 的改动

1. **工具栏并入载体**：v1 说“壳的 DOM 可以随面板卸载”，实测证明浮窗形态下用户要能跨面板操作，所以工具栏必须和网页同住在自持载体里。
2. **标注落点身份化**：不再依赖“最近焦点的输入框”这个 DOM 引用，改为记录目标身份（派发框 / 某张卡片的回复框），目标失效时保留标注让用户重选。
3. **启动文档必须过滤**：`about:blank#<lease>` 是一次真实导航，不处理会污染历史、白跑一次注入。
4. **标签上限语义改为“全保活”**：同时最多 5 页且都在保活，第 6 页提示先关一个，不做 LRU 回收。
5. **补齐能力清单**：页内查找、网页缩放、恢复刚关闭的标签、被标注元素截图，进入独立批次。

## 1. 目标与非目标

### 目标

1. 调度台里有网页区：左侧任务流 + 右侧网页（分栏），或独立浮窗，两种形态共用同一个浏览器。
2. 常用浏览能力：多标签、地址栏、前进 / 后退 / 刷新、标题、错误重试、跨标签与跨会话历史、书签、页内查找、缩放、恢复刚关闭的标签。
3. 标注：检视模式下悬停高亮、单击选中、页内写备注，结果落进调度台的输入框。
4. 形态与数据可恢复：形态、浮窗位置、标签集合、历史、书签。

### 非目标

- 下载、页面权限（摄像头 / 通知）、原生弹窗、打包版 DevTools —— 主进程固定策略，不做。
- 不修改 DSH 仓库，不接管原生 `browser` tab 类型。
- 不改变调度台现有派发 / 卡片 / 草稿逻辑。

## 2. 已核实事实

| # | 事实 | 出处 | 影响 |
|---|---|---|---|
| 1 | 主面板是 `main` 插槽的 keyed 入口，切走即卸载 | `packages/client/ui-layout/src/client/AppFrame.tsx` | 网页不能放 React 树里 |
| 2 | 主面板激活时右栏关闭；右栏标签按会话存 | `packages/client/ui-sidebar-right/src/client/index.ts` | 不能依赖 DSH 右栏 |
| 3 | 插件可调 `dshDesktop.browser.acquire(workspace)` 拿 lease + partition | `apps/desktop/src/preload-browser.ts`、`preload-app.ts` | 可自建 webview |
| 4 | `will-attach-webview` 校验 `src=about:blank#<lease>`、partition，且同一 lease 只能挂一次 | `apps/desktop/src/browser-guests.ts` | 物理重建必须重新 acquire |
| 5 | guest 固定策略：`sandbox:true`、`contextIsolation:true`、`nodeIntegration:false`、`disableDialogs:true`、权限/下载/原生弹窗拒绝 | 同上 | 页面 `alert/confirm` 不可用；不能加自定义 preload |
| 6 | 分区按 workspace 的 canonical CWD（`cwd:<path>`），无 workspace 用 `session:<id>` | `packages/client/ui-sidebar-browser/src/client/electron/workspace.ts` | 调度台需自选分区键 |
| 7 | 调度台输入框是 Lexical，暴露 `append/insertQuote/setText` | `src/editor.tsx` | 标注回填有现成接口 |
| 8 | 调度台草稿存在插件级 `Board.drafts`（内存 Map），面板卸载不丢 | `src/client.tsx` | 说明“状态移出 Panel 即可跨卸载保留” |
| 9 | **POC 实测**：载体只改 rect / display，面板卸载后 guest 与页面 DOM 存活 | [browser-poc.md](browser-poc.md) | 分栏按“跟随占位 + 卸载即隐藏”实现 |
| 10 | **POC 实测**：`executeJavaScript` 可注入检视脚本并轮询取回标注，无需 preload | 同上 | 标注方案成立 |
| 11 | **POC 实测**：`about:blank#<lease>` 触发 `did-navigate` 与第一次 `dom-ready` | 同上 | 必须过滤启动文档 |
| 12 | 调度台账本已持久化到 localStorage，草稿只在内存 | `src/client.tsx` | 草稿跨重载会丢，不在本方案范围 |

## 3. 架构

### 3.1 三层

```
调度台面板（React，会被卸载）
  └─ BrowserSlot：一个占位 div，只上报 getBoundingClientRect()
自持载体（插件创建，挂 body，永不 reparent）
  ├─ Chrome 宿主：插件级 React root 渲染标签条 / 地址栏 / 工具按钮
  └─ Page 宿主：每个标签一个 <webview>，常驻
注入层
  └─ guest 内的检视脚本（executeJavaScript 注入）
```

要点：**载体是唯一的 DOM 宿主**。面板只提供矩形，工具栏和网页都住在载体里，所以面板卸载不影响任何一方。

### 3.2 载体

- 插件 `apply()` 时创建 `div` 追加到 `document.body`，`position: fixed`。
- 只允许两种变更：`display` 与 `left/top/width/height`；**禁止 reparent**。
- 层级：高于面板内容层、低于 shell 浮层；实测“压住侧栏入口”是真实问题，所以默认位置必须避开侧栏与任务区头部，且浮窗可拖动。
- 分栏：载体按占位 div 的 rect 定位；面板卸载 → `display:none`（实测：元素与页面状态都还在）。
- 浮窗：载体按自己的 `{x,y,w,h}` 定位，跨面板常驻。

### 3.3 工具栏

- 由**插件级 React root** 渲染进载体的 Chrome 宿主：`ReactDOM.createRoot(chromeHost).render(...)`，不挂在任何 slot 上。
- 状态放插件级 store（`createBrowserStore()`），组件用 `useSyncExternalStore` 读；不放进 `Board`，避免和派发逻辑耦合。
- 内容：标签条、地址栏、前进 / 后退 / 刷新、查找、缩放、标注、形态切换、归位、历史 / 书签入口。
- 分栏与浮窗共用同一份工具栏实现，只换载体位置；面板卸载时分栏工具栏随载体隐藏，浮窗工具栏继续可用。

### 3.4 页面与租约

每个标签一个 webview，生命周期：

1. 新建标签 → `acquire(partitionKey)` → 创建 `<webview name=lease partition=… src=about:blank#lease data-db-browser>` → 追加到 Page 宿主 → `dom-ready` 后 `loadURL(target)`。
2. 关闭标签 → `release(lease)`，元素移除。
3. 面板卸载（分栏）→ 载体 `display:none`，**不 release、不移动**。
4. guest 崩溃（`render-process-gone` / `destroyed`）→ `release` 旧 lease、`acquire` 新 lease、重建元素、重载当前 URL。
5. 插件卸载 → 释放全部 lease、移除载体、停掉所有轮询与监听。
6. 应用重启 → 全部重建，按保存的 URL 重载（页面内存 / 表单 / 登录态不恢复）。

导航事件：`did-navigate`、`did-navigate-in-page`、`page-title-updated`、`did-start-loading`、`did-stop-loading`、`did-fail-load`（按错误码分类展示）。

**启动文档处理（POC 结论）**：`about:blank#<lease>` 的 `did-navigate` 与第一次 `dom-ready` 必须被识别并跳过——不计历史、不注入脚本、不算首次导航。

### 3.5 标注

- 入口：工具栏「标注」→ 载体进入检视模式 → 对当前标签 `executeJavaScript` 注入脚本并 `start()`。
- 脚本：悬停画蓝框 → 单击选中 → 在点击处弹出一个输入框（随行数自动变高，`Shift+Enter` 换行，`Enter` 提交，`Esc` 取消），同排「附上元素截图」复选框 → 「加入对话」→ 结果写进页面全局，宿主轮询取回；点另一个元素就把输入框挪过去。
- 退出：`Esc` 或工具栏再点一次；页面 `confirm` 不可用，退出确认自绘或不做。
- 注入时机：目标文档每次 `did-navigate` 后失效，下次进入检视时重新注入；不做常驻注入。
- 落点（**v2 改动**）：
  - 目标在**提交时**才定：优先「继续」打开的卡片回复框（多个取最后注册的那个），没有打开的回复框才用派发框；显式传入的目标（如有）优先于两者。
  - 按身份找当前挂载的输入框回填；找不到（面板已关、卡片被删）则保留标注内容，提示「选择落点」。
  - 不保存 DOM 引用、不依赖“最近焦点”。
- 回填格式：草稿里是一枚行内 chip（`AnnotationChipNode`，与引用 chip 同一套外观、暖色区分，文案取用户备注、没写备注才回落元素文字，点 × 移除），chip 背后是自包含的 `<page_annotation>` 块（`url` / `title` / `element` / `element_text` / `box` / `screenshot` / `note`），发送时按块进 prompt；不覆盖已有草稿。勾了截图时 `screenshot` 写随附件发出的文件名，一个草稿里多份标注可按名字对上各自的图。草稿恢复只能还原文字（与引用一致）。

### 3.6 形态

| | 分栏 split | 浮窗 float |
|---|---|---|
| 位置来源 | 占位 div 的 rect | `{x,y,w,h}` 状态 |
| 面板卸载 | 载体 `display:none` | 继续显示 |
| 交互 | 无 | 拖动（工具栏空白处）、四角缩放、贴边钳制 |
| 记忆 | `mode` | `mode` + rect |

切换：分栏 → 浮窗时以当前占位 rect 作为初始 rect；浮窗 → 分栏时若不在调度台面板，先 `selectPanel(PANEL_ID)` 再吸附（复用现有自愈动作）。

## 4. 模块与接口

新增文件（`src/browser/`，注释风格与本仓库一致）：

```
src/browser/carrier.ts    自持容器、rect 同步、显隐、层级
src/browser/store.ts      插件级浏览器 store（标签、形态、历史、书签、查找、缩放）
src/browser/lease.ts      acquire/release、元素创建、事件桥、崩溃恢复
src/browser/tabs.ts       标签状态机（打开/关闭/激活/上限/恢复关闭）
src/browser/history.ts    历史与书签（纯函数，可单测）
src/browser/url.ts        地址校验（沿用 ui-sidebar-browser 的规则）
src/browser/chrome.tsx    工具栏 React root：标签条、地址栏、查找、缩放、形态
src/browser/annotator.ts  注入、检视模式、payload、落点回填
src/browser/panel.tsx     BrowserSlot 占位与面板内集成
```

对外接口（示意，实施时微调）：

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

/** 标注落点：身份，而不是 DOM 引用。 */
export type AnnotationTarget =
  | { readonly kind: 'composer' }
  | { readonly kind: 'reply'; readonly threadId: string; readonly turnId?: string }
```

## 5. 数据与持久化

localStorage（与账本分开的 key）：

| key | 内容 | 说明 |
|---|---|---|
| `db-browser.tabs.v1` | 标签 URL、标题、激活序、所属分区键 | 重启后只恢复 URL |
| `db-browser.history.v1` | 最近 500 条历史 | 按 URL 去重、时间倒序 |
| `db-browser.bookmarks.v1` | 书签 | — |
| `db-browser.placement.v1` | `mode` + 浮窗 rect | — |

容量：不存页面内容；`quota` 超限时丢最旧记录，与账本 `save()` 的降级策略一致。

## 6. 与现有系统 / 插件的关系

- **原生浏览器**：保留不动，两套并存。
- **`dsh-browser-annotation`**：保留不动；本插件用自己的全局键与元素标记，两者可同时启用。
- **调度台现有逻辑**：只在面板里增加占位区，不改派发 / 卡片 / 草稿 / 自愈逻辑。
- **DSH 版本**：依赖 `dshDesktop.browser` 协议与 lease 语义；`package.json` 声明 `dsh: >=0.2.2-rc.3 <0.4.0-0`，已按 0.3.0-rc.1 复核（`tool-office` 行改为 `tool-document`）。

## 7. 风险与缓解

| # | 风险 | 等级 | 缓解 |
|---|---|---|---|
| 1 | webview reparent 导致 guest 销毁、lease 无法复用 | 高 | 载体固定、只改 rect / display |
| 2 | 启动文档 `about:blank#<lease>` 被当成真实导航 | 高 | 显式识别并跳过：不计历史、不注入、不算首次导航 |
| 3 | 工具栏两套实现（面板内 / 载体）导致行为分叉 | 中 | 只保留载体里的一套，面板不渲染工具栏 |
| 4 | 标注落点失效（面板关闭、卡片删除） | 中 | 落点身份化 + 失效时保留标注让用户重选 |
| 5 | 多标签内存：每标签一个 guest | 中 | 上限 5 且全保活，第 6 个提示先关 |
| 6 | 登录态不持久：分区按 workspace，重启丢 cookie | 中 | UI 明示；需要登录的页面建议用原生浏览器 |
| 7 | 浮窗遮挡侧栏入口 / 面板控件 | 中 | 可拖动 + 默认位置避开侧栏；层级低于 shell 浮层 |
| 8 | 页面 `alert/confirm` 被禁用 | 低 | 不依赖页面对话框 |
| 9 | 与原生浏览器快捷键冲突 | 低 | 本期不做快捷键，壳上放按钮 |
| 10 | DSH 0.3 协议变更 | 中 | 版本上限锁定，升级前跑真机清单 |
| 11 | 页面 CSP 严格 | 低 | `executeJavaScript` 不受 CSP 约束；第一版用真实站点验一次 |
| 12 | 跨域 iframe 内元素无法标注 | 低 | 设计上接受，提示只能选外层元素 |
| 13 | 元素截图坐标随滚动 / 缩放 / DPR 偏移 | 中 | 独立批次，裁切前隐藏高亮框与备注面板，用元素视口坐标换算 |

## 8. 分批实施

| 批次 | 内容 | 改动 | 验收 |
|---|---|---|---|
| **P0 载体与租约** | 自持载体、acquire/release、单页加载、前进/后退/刷新、错误态、崩溃恢复、启动文档过滤 | `carrier.ts`、`lease.ts`、`url.ts` | 页面可导航；切面板回来不重载；启动文档不进历史 |
| **P1 分栏与工具栏** | 占位跟随、插件级 React root、标签条、地址栏、标题、查找、缩放 | `panel.tsx`、`chrome.tsx`、`store.ts` | 分栏可用；工具栏不随面板卸载而失效（分栏隐藏即整体隐藏） |
| **P2 浮窗** | 拖动、缩放、钳制、形态记忆、归位、跨面板常驻 | `chrome.tsx`、`carrier.ts` | 浮窗在会话视图可用；归位能吸附回分栏 |
| **P3 标签与数据** | 多标签、恢复关闭标签、历史、书签、持久化 | `tabs.ts`、`history.ts` | 重启后标签 / 历史 / 书签 / 形态恢复 |
| **P4 标注** | 注入、检视、hover、备注、落点身份化与回填 | `annotator.ts` | hover 高亮；派发框与卡片回复框都能收到；目标失效可重选 |
| **P5 截图** | 元素区域截图进附件 | `annotator.ts` | 滚动 / 缩放 / 高分屏下对准元素；失败不丢文字 |

每批完成后：`node build.mjs` → `node --check client.js` → `node smoke.mjs` → 真机清单相关项。

## 9. 测试与验收

自动化：

- `url.ts`、`history.ts`、`tabs.ts`：纯函数单测（地址拒绝矩阵、历史去重与上限、标签上限与恢复关闭）。
- 启动文档过滤：给 `lease.ts` 一个纯函数入口，单测 `about:blank#<lease>` 被识别。
- `node smoke.mjs`：至少覆盖“无 `dshDesktop` 时入口禁用”的降级路径。

真机清单（webview 无法自动化）：

1. 分栏显示页面，地址栏导航 3 个站点。
2. 标签新开 / 切换 / 关闭，切换不重载。
3. 切到会话再回调度台，页面与滚动位置保留。
4. 切为浮窗，拖动、缩放、跨面板常驻，工具栏在会话视图可操作。
5. 浮窗切回分栏，吸附位置正确。
6. 刷新页面后标签按 URL 恢复。
7. 关闭 DSH 重开，标签 / 历史 / 书签 / 形态恢复。
8. 故意访问错误地址，错误态展示。
9. 标注：hover 高亮、单击选中、备注、落进派发框与卡片回复框。
10. 标注目标失效：关闭面板后再提交，标注保留并可重选落点。
11. 与原生浏览器、标注插件同时开启，互不干扰。

## 10. 已定默认值（2026-12-09 拍板）

1. **工具栏宿主**：放进载体（与网页同容器、一起拖动、一起收起），不注册 `shell.overlay`。**已实现。**
2. **标签上限**：5，全部保活，第 6 个提示先关，不做 LRU 回收。**已实现。**
3. **分区归属**：用当前选中 workspace 的 `cwd:<path>`，未选中时用固定 `dispatch-board` 分区。**已实现**（面板把选中工作区的路径推给控制器，新建标签时固定）。
4. **Web 版行为**：无 `dshDesktop` 时入口禁用并提示“仅桌面版可用”，不做 iframe 降级。**已实现**（smoke 断言入口 `disabled`、不挂载体、不写 `db-browser.*`）。
5. **草稿持久化**：不做，留作独立需求。**按此执行**（未做）。

## 11. 交接 prompt

```text
在 /Users/somnuszyy9527/workspace/test/dsh-dispatch-board 实施
《调度台内置浏览器》方案 v2，方案文档：docs/browser-panel-plan.md（先读它），
POC 结论：docs/browser-poc.md（含已实测的载体、租约、标注结论）。

硬约束：
1. 不改 DSH 仓库；只改本插件。
2. 开工前先 `git status`：确认工作区干净；有未提交改动先问用户归属，不要覆盖。
3. 网页与工具栏都必须住在插件自持的 body 级载体里，webview 永不 reparent，只允许改 rect 与 display。
4. lease 一次性：每次物理重建都要重新 acquire；关闭标签与插件卸载都要 release。
5. 启动文档 about:blank#<lease> 是真实导航，必须过滤：不计历史、不注入脚本、不算首次导航。
6. 标注落点用身份（派发框 / 卡片回复框），不保存 DOM 引用。
7. 页面 alert/confirm 被禁用，不要依赖。
8. 不接管原生 browser tab 类型，不动 dsh-browser-annotation。

实施顺序：P0 → P1 → P2 → P3 → P4 → P5。
每批完成后跑 `node build.mjs && node --check client.js && node smoke.mjs`，
并按 §9 真机清单逐项验证。未决项按 §10 默认值执行，实现前把选择写进文档状态区。

交付：代码 + 更新本文件 §12「实施记录」（每批状态：已实现/未实现）
+ 一段可直接复制的变更说明（改了什么、怎么验证、已知限制）。
```

## 12. 实施记录

自动化验证（2026-12-09，全部通过）：`node build.mjs`、`node --check client.js`、`node --test "test/*.test.mjs"`（20 项）、`node smoke.mjs`（含 Web 端降级断言）；`tsc --strict` 检查 `src/`，仅剩一处与本次无关的历史错误（`client.tsx` 的 `permissions.map`）。真机项按 §9 清单待验收，见 §13.3。

| 批次 | 状态 | 日期 | 变更摘要 | 验证结果 |
|---|---|---|---|---|
| P0 载体与租约 | 已实现 | 2026-12-09 | `carrier.ts`（body 级固定容器，Chrome / Page 两个宿主，只改 rect 与 display）、`lease.ts`（一标签一租约、`dom-ready` 后再导航、启动文档过滤、崩溃重建、释放）、`url.ts`（http/https 归一 + 启动文档判定） | 单页导航、错误码 -3 忽略、`about:blank#<lease>` 不进历史/不注入有纯函数测试；真机项 1、8 待验收 |
| P1 分栏与工具栏 | 已实现 | 2026-12-09 | `panel.tsx`（占位 + ResizeObserver 上报 rect）、`chrome.tsx`（插件级 React root 渲染标签条与地址栏）、`store.ts`（插件级 store）、`actions.ts`（工具栏契约）、`styles.ts`；面板拆 `.db-body > .db-main + .db-slot`；`react-dom/client` 进 external | 面板卸载整体隐藏、回来不重载；分栏随窗口伸缩；Web 端入口禁用有 smoke 断言 |
| P2 浮窗 | 已实现 | 2026-12-09 | 拖动（标签条空白带）、四角缩放（手柄在页面区四角，不压按钮）、贴边钳制、形态与位置记忆、归位（先切面板，800ms 未拿到 rect 回落浮窗并提示） | 真机项 4、5 待验收 |
| P3 标签与数据 | 已实现 | 2026-12-09 | `tabs.ts`（上限 5、激活、关闭相邻、恢复刚关闭）、`history.ts`（500 条去重、书签、持久化校验）、四个 localStorage key 与空态不落盘；关掉最后一个标签时收起整个浏览器（分栏列与浮窗一起消失），下次打开从新标签开始 | 标签状态机、历史去重与上限、恢复关闭均有单测；关最后标签的收起有 `test/drive.mjs` 覆盖；合并提交与重启恢复为真机项 2、6、7 |
| P4 标注 | 已实现 | 2026-12-09 | `annotator.ts`（注入脚本 + 轮询、点击处备注输入框、`conceal`/`reveal`）、落点身份化（`composer` / `reply:<threadId>`）、目标失效保留待选、派发框与卡片回复框注册；页面上报的视口只有宽高，载荷校验按这个事实解析 | 载荷校验与文本格式有单测；`test/drive.mjs` 在 jsdom 里跑完「注入 → 点选 → 写备注 → 加入对话 → 草稿收到文本」整条链路；真机项 9、10 待验收 |
| P5 元素截图 | 已实现 | 2026-12-09 | 输入框同排的「附上元素截图」→ `capturePage(元素视口 rect × 缩放)` → `NativeImage.toDataURL()` → `File` 进同一草稿；截图前隐藏高亮框与备注输入框 | 坐标换算（缩放/钳制）有单测；真机项 11 与滚动/缩放/高分屏三种情形待验收 |

## 13. 实施说明（v3）

### 13.1 与方案的差异

1. **文件**：方案 §4 的清单外新增 `actions.ts`（工具栏与控制器之间的契约，避免两侧循环引用）和 `styles.ts`（`dbb-*` 样式，随插件样式表一起注入）；控制器放在 `index.ts`，`panel.tsx` 只做占位与状态订阅。
2. **标注落点不带 `turnId`**：回复框按卡片（thread）挂载，一张卡片同时只有一个回复框，因此键为 `reply:<threadId>`，与方案示意里的 `{ kind:'reply', threadId, turnId? }` 等价但更窄。
3. **重启不自动打开**：`open` 不持久化，重启后浏览器是收起的，首次打开才按保存的地址恢复标签并接网页——避免启动即创建 5 个 guest。
4. **归位有回落**：切回分栏依赖面板上报 rect；面板 800ms 内没回来就回落到浮窗并提示，不会把页面藏没。
5. **浮窗手柄位置**：四角缩放手柄放在页面区四角（portal 进 page 宿主），不进工具栏，避免压住按钮；拖动只认标签条空白带。
6. **未借 `data-sidebar-browser-frame`**：DSH 的快捷键路由只认该属性，借用会把 DSH 快捷键导进我们的网页；本期不做快捷键（方案 §7 第 9 条），因此我们的网页里 DSH 快捷键不生效。
7. **面板结构**：`.db-root` 内新增 `.db-body`（横排）与 `.db-main`（原列内容），分栏时右侧渲染 `.db-slot`；弹层仍在 `.db-root` 同级，`position: fixed` 不受影响。
8. **新增测试**：`test/browser.test.mjs` 20 项纯函数测试（`node --test` 直接跑 TS，Node 24 剥离类型）；`smoke.mjs` 增加「Web 端入口禁用、不挂载体、不写 `db-browser.*`」断言；`package.json` 增加 `test` 脚本。
9. **版本号**：`0.10.0`（浏览器与标注这一批完成后统一升版、打 tag 发布）。

### 13.2 已知未覆盖

- 网页里的 `executeJavaScript` 在严格 CSP 站点上的行为未实测（按 POC 判断为 devtools 级执行，不受页面 CSP 约束）。
- `capturePage` 的 rect 与缩放 / DPR 的换算按「元素视口 CSS px × zoomFactor」实现，真机需在三种情形下各验一次。
- 页内查找依赖 `found-in-page` 的 `activeMatchOrdinal`，Electron 44 之外的行为未验证。
- 快捷键、下载、页面权限、原生弹窗按非目标未做。

### 13.4 修订（2026-12-09，真机第一轮反馈）

真机验收报了四类问题，都在同一分支修掉并补了回归检查：

1. **工具栏大部分按钮点了没反应**：`onClick={actions.hide}` 这类写法把类方法摘下来传，调用时 `this` 是 `undefined`，所以只有包了箭头的缩放和走本地 state 的历史能用。修法是控制器构造一份 `BrowserActions` 箭头对象（`src/browser/index.ts` 的 `toolbar`），并把「handler 不许裸引用 action」写成断言（`test/browser.test.mjs`），另加 `pnpm run test:drive`：在 jsdom 里真的点一遍每个按钮、每条拖拽。
2. **地址栏不补 `http`/`https`**：`navigate` 先把解析出的地址写回标签，回车即显示 `https://…`；本机名（`localhost` / `127.*` / `[::1]` / `*.local` / `0.0.0.0`）默认 `http://`，其余 `https://`，显式 scheme 不覆盖。
3. **没有历史匹配**：聚焦全选，输入后下拉匹配的历史与书签，首行是「打开此地址」，↑/↓ 选择、Enter 打开、Esc 还原。
4. **历史列表样式与形态**：改成锚定按钮的 popover（历史 / 书签两个 tab、行 hover、空态、清空历史），绝对定位并带动画，不再把页面挤下去。
5. **两种形态都不能改大小**：浮窗补成四边 + 四角八个方向；分栏补左边界拖拽，宽度存进 `placement`（`splitWidth`）。缩放手柄从页面宿主挪到 frame 级 `overlay`，避免被网页表面盖住。
6. 顺带修掉一个泄漏：隐藏浏览器后关闭标签，`reconcile` 在 `!open` 处提前返回，跳过了 guest 回收；现在回收在显隐判断之前。

### 13.5 修订（2026-12-24，内存占用收敛）

真机反馈只开两个标签客户端就逐渐变卡。复核发现“全保活”让每个标签都常驻一个 Chromium
渲染进程，切后台、隐藏浏览器、切去会话都不释放；此外每次 guest 状态变化都会让整个调度台
Panel 重渲染。现改为：

1. 只有“可见载体里的活动标签”持有 guest。切标签先释放上一个；分栏隐藏、收起浏览器、
   离开调度台都释放全部 guest，只保留标签 URL／标题／缩放，恢复时重新申请租约并加载。
   浮窗仍在屏幕上可见时，其活动标签继续保活。销毁 guest 不再用空状态覆盖已保存的标签。
2. Panel 只订阅 `open && mode === 'split'` 这一个布尔值；分栏占位由 `BrowserDock` 小范围订阅，
   toolbar 继续独立订阅完整状态。guest 的加载、标题、历史等更新不再驱动整个任务区重渲染。
3. 桌面端 `DesktopBrowserGuests` 改为有界 LRU：按 workspace 引用计数租约，空闲分区保留最近
   使用的 8 个，超出时从 Map 移除最久未用且 `leases === 0` 的分区，并清理它的连接、HTTP
   缓存与存储数据；有活动租约的分区不回收。这样退出租约后登录态仍可供最近的工作区复用，
   同时不会按工作区数量无限保留 session 到进程结束。此条在 DSH 桌面宿主侧落地。
4. `test/drive.mjs` 覆盖切标签释放／重建、从保存地址重载、隐藏全释放、浮窗跨面板保活、
   分栏离开全释放、回到面板只恢复活动页、关闭标签与宿主租约数量守恒。

### 13.3 待真机验收（§9 清单）

需要**完全退出 DSH 再重开**（bundle 按 revision 缓存），然后逐项走：1 分栏与地址导航、2 标签新开/切换/关闭、3 切会话回来保留、4 浮窗拖动缩放与跨面板常驻、5 归位吸附、6 刷新后按 URL 恢复、7 重启后标签/历史/书签/形态恢复、8 错误地址、9 标注落进派发框与回复框、10 目标失效可重选、11 与原生浏览器和标注插件同时开启互不干扰。
