# 调度台工作区多根目录（O4）设计方案

> 目标：在调度台里直接新建工作区，并且一个工作区可以再挂几个目录。派给它的任务，除了主目录，也能改这些目录里的文件。
>
> 做法：**注册表仍然只管一个主目录；附加目录由调度台自己记、自己在会话创建时授予。** 不改 DSH 源码，不装第三方多根插件。
>
> 状态：2026-12-14 按「区头 + 卡片两个入口 / 支持只读 / 该工作区所有会话生效 / 删除保留清单 / 文件树后补 / 一次做完」确认并落地（1.0.5）。实际实现见 §4、§5 与 [README](../README.md#工作区管理新建--多目录--改名--移除)。

## 1. 结论摘要

1. **新建工作区的能力是现成的**，纯客户端就能做：`ctx.remote.workspace.create({path})` 返回 `{workspace, created}`，错误码是结构化的（重名、路径非法、不存在）。面板现在只读 `ctx.workspaces.list`，没有任何写入口。
2. **多目录不是注册表的一个字段**。0.3.0-rc.1 在 `ctx.sandboxPolicy` 上提供了按会话的授权方法 `registerWritableRoot(session, dir)`：只对这一个会话生效、只影响之后发起的调用、不写进会话日志。这正是"一个工作区挂几个目录"需要的接缝。
3. 所以分两层：**调度台记一份"工作区主目录 → 附加目录"的清单（存在插件自己的 SQLite 里）；宿主半在会话创建时把清单里的目录逐个授权给这个会话。**
4. 模型会**自动知道**自己能写哪些目录（沙箱策略上下文本来就会打印 `Additional writable directories: [...]`），不需要在 prompt 里手写。
5. 两个已知缺口：右侧文件树只显示主目录；附加目录里的 `AGENTS.md` 不会被加载。这两件本方案不做（见 §10）。

## 2. 现状

| 事实 | 位置 |
|---|---|
| 一条工作区记录 = 一个规范路径；`path` 是 `realpath` 后的单值，会话 cwd 就是它 | `packages/workspace/workspace/src/types.ts`（0.3.0-rc.1 tag） |
| 会话创建传 `workspaceId` 时，cwd 直接取 `workspace.path` | `packages/api/session-controller/src/commands.ts` |
| 0.3 的沙箱策略支持"部署级附加目录"和"会话级附加目录"两种授权 | `packages/sandbox/sandbox-policy/src/index.ts` |
| 官方已有按会话授权的样板插件（给 linked worktree 授权 Git 目录） | `packages/experimental/sandbox-policy-git/src/index.ts` |
| 文件树用 `policy.workspaceRoot` 做 confine，附加目录看不到 | `packages/api/workspace-files/src/index.ts` |
| 读文件不受围栏限制，只有写被限制 | `packages/fs/fs-sandbox/README.md` |
| 面板只读工作区列表，没有新建/改名/删除；卡片是 `<button>` | [client.tsx:11251](../src/client.tsx#L11251) |
| 面板派发走 `ctx.sessions.create({ workspaceId })` | [client.tsx:5088](../src/client.tsx#L5088) |
| 宿主半目前只做账本 SQLite + 五个路由（health/state/write/import/export） | [index.js:141](../index.js#L141) |

**为什么附加目录不进注册表**：注册表是 Host 的持久实体，侧边栏、文件树、会话归属、AGENTS.md 查找全都读它；给它加 `roots` 字段等于改 DSH 内核（schema、RPC、feed、客户端全要动），而我们只要调度台这一处。按会话授权本来就是官方为这类需求留的口子。

## 3. 总体结构

```
┌─────────────── 面板（浏览器/桌面客户端） ───────────────┐
│ 工作区卡片（主目录 + N 个附加目录）                        │
│ 新建 / 改名 / 移除 / 目录编辑  ──┐                        │
└──────────────────────────────────┼────────────────────────┘
                                   │ POST /api/dispatch-board/roots
┌──────────────── 宿主进程 ─────────┼────────────────────────┐
│ 插件 SQLite: roots(path → dirs)   │                        │
│                                   ▼                        │
│ agent/created ──► 查表 ──► sandboxPolicy.registerWritableRoot│
│ agent/disposed ─► 撤销                                      │
│ 文件工具 / bash / 终端 都读同一份策略 → 附加目录可写          │
└────────────────────────────────────────────────────────────┘
```

一次完整流程：

1. 面板点 `+` → 选主目录（系统选择器或手输）→ `remote.workspace.create` → Host 推回工作区列表 → 卡片出现。
2. 在同一个弹窗里追加附加目录 → `POST /roots` → 存表。
3. 派发 → `sessions.create({workspaceId})` → cwd = 主目录 → `agent/created` → 宿主半按 cwd 查表 → 逐个授权。
4. 模型收到"可写目录"清单，`write`/`edit`/`bash` 都能落到附加目录。
5. 会话关闭（`agent/disposed`）→ 授权撤销；下次 resume 会重新 `agent/created`，自动重挂。

## 4. 数据与接口

### 4.1 存储（插件自己的 SQLite）

在 [index.js](../index.js) 的 `openLedger` 里加一张表（老账本自动升级，无需迁移脚本）：

```sql
CREATE TABLE IF NOT EXISTS roots (
  path  TEXT PRIMARY KEY,   -- 工作区主目录的规范路径（不是 workspaceId）
  value TEXT NOT NULL       -- JSON 数组：[{ path: 规范路径, mode: 'rw' | 'ro' }]
);
```

用**路径**当键而不是 `workspaceId`：删掉工作区再从同一目录建回来，配置能自动恢复；`workspaceId` 每次重建都是新的。

`openLedger` 增加两个访问器：`roots(path)` 读一份清单（无记录返回 `[]`），`setRoots(path, list)` 覆写（空数组即删除该行）。

### 4.2 两个路由（复用现有 `/api/dispatch-board` 通道）

| 路由 | 请求 | 返回 |
|---|---|---|
| `GET /roots` | — | `{ ok, api, supported, roots: { "<主目录>": [{ path, mode }, …] } }` |
| `POST /roots` | `{ path, roots: [{ path, mode }] }` | `{ ok, api, supported, roots }`（返回全量，面板直接替换缓存） |

`supported` 表示当前宿主进程里 `registerWritableRoot` 是否可用（0.2.x 为 `false`），面板据此显示或隐藏目录入口；不可用时 `GET` 仍返回 200，只是 `roots` 为空。

写入校验（Host 侧，不信任面板）：

- `path`：绝对路径、`realpath` 成功、是目录；
- 每个附加目录：绝对路径、`realpath` 成功、是目录、不等于主目录、不重复、`mode` 只能是 `rw` / `ro`；
- **只读条目不得落在可写范围内**：与主目录或任一 `rw` 条目互相包含都拒绝（否则"只读"名不副实）；最多 32 条；
- 保存的是 `realpath` 后的路径（软链接目录在执行侧会被拒，必须提前规范化）。

失败统一 `400`，`error` 取 `bad-path` / `bad-root`，`detail` 带具体哪一条；面板映射成人话。

### 4.3 授权生命周期（宿主半，约 40 行）

```js
// rootsChanged 由下面的闭包赋值；路由收到新清单后调用它。
let rootsChanged = () => {}

function installWritableRootGrants(ctx, open) {
  ctx.inject(['sandboxPolicy', 'workspaceRegistry'], (scope) => {
    // 0.2.x 没有这个方法：静默不装，面板侧也隐藏入口
    if (typeof scope.sandboxPolicy.registerWritableRoot !== 'function') return

    const grants = new Map()  // Session -> { path, dispose: (() => void)[] }

    const release = (session) => {
      for (const dispose of grants.get(session)?.dispose ?? []) dispose()
      grants.delete(session)
    }

    const workspacePathOf = (session) => {
      const list = scope.workspaceRegistry.list()
      return list.find(w => w.path === session.header.cwd)?.path
          ?? list.find(w => w.sessionIds.includes(session.id))?.path
    }

    const sync = (session) => {
      const path = workspacePathOf(session)
      const dirs = path === undefined ? [] : (open()?.roots(path) ?? [])
      const current = grants.get(session)
      if (current?.path === path && current.dirs.join('\0') === dirs.join('\0')) return
      release(session)
      if (dirs.length === 0) return
      const dispose = []
      for (const dir of dirs) {
        try { dispose.push(scope.sandboxPolicy.registerWritableRoot(session, dir)) }
        catch (error) { scope.logger?.warn?.(`dispatch-board: 授权 ${dir} 失败：${error?.message ?? error}`) }
      }
      grants.set(session, { path, dirs, dispose })
    }

    scope.on('agent/created', ({ agent }) => { sync(agent.session) })
    scope.on('agent/disposed', ({ agent }) => release(agent.session))
    // 面板改完清单后调用，让活着的会话也立刻拿到新目录
    rootsChanged = (path) => {
      for (const session of grants.keys()) {
        if (grants.get(session)?.path === path) sync(session)
      }
    }
  })
}
```

要点：

- 只同步"cwd 正好等于工作区主目录"的会话（面板派的就是这种）；子目录、worktree 暂不覆盖。
- 授权是**运行时**的，不落盘；进程重启后靠 `agent/created` 重新建立。
- 改动立即生效，作用于"之后发起"的工具调用；已经在跑的命令保持旧权限。
- 授权失败只记 warn，不影响会话创建。

### 4.4 面板状态

- `Board.roots: Record<string, string[]>`：从 `GET /roots` 拉的缓存，按 `workspace.path` 取。
- `Board.rootsSupported: boolean`：`GET /roots` 可用且返回的 `supported` 为 true 才为 true（宿主半缺失或 DSH 版本太老时为 false）。
- `ui.workspaceManage`：管理弹窗开合不持久化，每次打开默认关。

## 5. UI 交互

### 5.1 区头与卡片

区头（[client.tsx:11219](../src/client.tsx#L11219) 的 `children` 位）在搜索框右侧加两枚按钮：

- `+`：新建工作区（始终可用）；
- `管理`：打开管理弹窗（没有工作区时隐藏）。

卡片保持干净，只多一个只读标记：

```
┌──────────────────────────┐
│ (H) hongxing-api       ✓ │
│ /Users/…/hongxing/api     │
│ 6 个会话 · 2 个目录       │
└──────────────────────────┘
```

- `2 个目录` 只在有附加目录时出现，`title` 提示列出完整清单，点击不拦截卡片选中。
- 窄屏（现有 `@media` 断点）下隐藏这枚标记。

### 5.2 新建工作区弹窗

```
┌ 新建工作区 ───────────────────────────── × ┐
│ 主目录                                     │
│ [ /Users/somnuszyy9527/workspace/hongxing/api ] [选择…] │
│ 这个目录就是任务的工作目录                  │
│                                            │
│ 显示名称（可选）                            │
│ [ hongxing-api                          ]  │
│                                            │
│ 附加目录（可选）                            │
│  · /Users/…/hongxing/web       [移除]       │
│  · /Users/…/hongxing/server    [移除]       │
│  [+ 添加目录]                               │
│ 这些目录里的文件也能改；右侧文件树仍只显示主目录 │
│                                            │
│ ⚠ 错误提示行（重名 / 路径不存在 / …）        │
│                          [取消]  [创建]     │
└────────────────────────────────────────────┘
```

交互细节：

- 打开时自动聚焦主目录输入框；`Enter` 提交，`Esc` 关闭，点遮罩关闭；提交中按钮禁用。
- 「选择…」调 `ctx.uiWorkspace.pickDirectory()`；选择器不可用时（远程部署只有 browse 后端）提示"手动粘贴绝对路径"，弹窗本身不依赖选择器。
- 「+ 添加目录」同样走 picker；每行可移除；不能添加主目录本身，重复添加会被拒绝并高亮。
- 显示名称留空 = 目录名；只填空格视为未填。
- 创建顺序：`create` →（有名称）`rename` →（有附加目录）`POST /roots`。任一步失败留在弹窗内显示错误，不回滚已成功的部分；若工作区已建成而目录保存失败，按钮文案变成「重试保存目录」。
- 该目录已登记过（`created === false`）：不报错，直接选中它，toast「这个目录已经登记过了，已选中」，并允许继续给它补附加目录。
- 成功后：选中新工作区、清空工作区搜索框、toast「已添加工作区 hongxing-api」。

### 5.3 目录编辑弹窗

管理弹窗里点「目录」打开，内容与新建弹窗的"附加目录"段一致，多一行说明：

> 保存后，之后再发起的读写就能落到这些目录；已经在跑的命令不受影响。

保存成功后 toast「已更新 2 个目录」；失败内联展示。清空全部即恢复成单目录工作区（`roots: []`）。

### 5.4 管理弹窗

```
┌ 管理工作区 ─────────────────────────── × ┐
│ hongxing-api   6 个会话 · 2 个目录        │
│ /Users/…/hongxing/api      [改名][目录][移除] │
│ ────────────────────────────────────────  │
│ b2b-web        3 个会话                   │
│ /Users/…/b2b-web           [改名][目录][移除] │
│                                            │
│ [+ 新建工作区]                             │
└────────────────────────────────────────────┘
```

先做列表式管理而不是"卡片上浮按钮"，理由：卡片本体是 `<button>`，里面不能再塞按钮；而且窄屏下卡片很小，浮按钮会误触。

### 5.5 改名

- 弹窗只有一个输入框，预填当前名称；`Enter` 提交、`Esc` 关闭。
- 重名 `workspace/name-conflict` → 输入框下内联「这个名称已被占用」，弹窗不关。
- 只改显示名，不动目录；成功后卡片标题和文件夹分组标题自动跟着变（都读 live title）。

### 5.6 移除

确认框写清三件事：

1. 只从列表移除，**文件夹和会话记录都保留**；
2. 该工作区的任务会归到「已移除的工作区」；
3. 动态风险行：`还有 2 个任务在跑、3 张卡片` —— Host 的删除不检查运行中任务，必须在这里说清。

关于附加目录配置：默认**保留**（与"删工作区不删文件夹"一致），重新登记同一目录时自动恢复；如果希望一并删除，见待确认问题 4。

### 5.7 空态、加载、错误

- 空态文案从"先在左侧「工作区」里登记一个目录"([client.tsx:864](../src/client.tsx#L864)) 改成：

  > 还没有工作区。点「新建工作区」选一个目录开始。

  下面跟一个主按钮「新建工作区」。
- 宿主半缺失或过旧（`GET /roots` 返回 503/404）：工作区管理仍可用（走 remote），只是「目录」入口隐藏；新建弹窗里原位置显示一行灰字"当前 Host 不支持多目录"。
- 目录清单加载中：卡片不显示目录标记，避免闪烁。

### 5.8 文案（新增 i18n 键约 26 个）

| 键 | 中文 |
|---|---|
| `wsNew` | 新建工作区 |
| `wsManage` | 管理 |
| `wsManageTitle` | 管理工作区 |
| `wsMainDir` | 主目录 |
| `wsMainDirHint` | 这个目录就是任务的工作目录 |
| `wsDisplayName` | 显示名称（可选） |
| `wsExtraDirs` | 附加目录（可选） |
| `wsExtraDirHint` | 这些目录里的文件也能改；右侧文件树仍只显示主目录 |
| `wsAddDir` | 添加目录 |
| `wsPickDir` | 选择… |
| `wsCreate` | 创建 |
| `wsCreated` | 已添加工作区 {name} |
| `wsExisted` | 这个目录已经登记过了，已选中 |
| `wsDirsCount` | {n} 个目录 |
| `wsDirsSaved` | 已更新 {n} 个目录 |
| `wsDirsPending` | 工作区已创建，但目录没保存成功 |
| `wsDirsUnsupported` | 当前 Host 不支持多目录 |
| `wsDirsTakeEffectHint` | 保存后，之后再发起的读写就能落到这些目录；已经在跑的命令不受影响 |
| `wsRename` | 改名 |
| `wsRenameTitle` | 修改显示名称 |
| `wsRemove` | 移除 |
| `wsRemoveTitle` | 移除工作区 {name}？ |
| `wsRemoveDesc` | 只从列表移除，文件夹和会话记录都保留；任务会归到「已移除的工作区」 |
| `wsRemoveRisk` | 还有 {tasks} 个任务在跑、{cards} 张卡片 |
| `wsEmptyCta` | 新建工作区 |
| `errNameConflict` / `errInvalidPath` / `errNotFound` / `errBadRoot` / `errPickerUnavailable` | 这个名称已被占用 / 目录不存在或不能作为工作区 / 工作区已被删除 / 目录不存在或不是文件夹 / 当前环境打不开系统选择器，请手动粘贴路径 |

## 6. 行为边界（写进 README）

- **只加写，不改读**：DSH 的读本来就不受围栏限制，附加目录本来也能读；缺的只是"写"。
- **只在 `workspace-write` 下生效**：`read-only` 会话仍全只读；`danger-full-access` 本来就全可写。
- **只对"工作目录正好等于工作区主目录"的会话生效**：侧边栏从该工作区新开的会话同样生效（同一份规则）；子目录里新开的会话、worktree 里的会话不生效。
- **立即生效于之后的操作**：不会打断正在运行的工具调用或进程。
- **不落盘、不写会话日志**：进程重启或恢复会话后由 `agent/created` 自动重建。
- **Windows 上 bash 子进程忽略附加目录**（文件工具仍生效）；本机 macOS 无影响。
- 附加目录必须存在且不是软链接；目录被删掉或换成软链接后，下一次调用会被拒并报沙箱错误。

## 7. 兼容与降级

| 场景 | 行为 |
|---|---|
| DSH < 0.3（无 `registerWritableRoot`） | 新建/改名/移除照常；目录入口隐藏，弹窗里显示"当前版本不支持多目录" |
| 宿主半未更新（没有 `/roots`） | 目录入口隐藏，其余功能不受影响 |
| 没有 `remote.workspace` | 新建/改名/移除入口隐藏，空态保留旧文案 |
| 没有目录选择器 | 只能手输绝对路径，弹窗不依赖 picker |
| 面板离线（Host 账本不可用） | 工作区管理仍走 remote；目录功能隐藏 |

## 8. 测试与验收

**smoke（[smoke.mjs](../smoke.mjs)）**：给假 ctx 补 `remote.workspace`（create/rename/delete 打桩）和 `/roots` 请求桩，覆盖：

1. 新建 → 卡片 +1、自动选中、toast；
2. 已登记目录 → "已登记"提示、不重复建卡；
3. 重名 → 内联错误、弹窗不关；
4. 新建带 2 个附加目录 → 面板发出 `/roots` 请求，且以 Host 返回的规范化清单为准；
5. 目录编辑清空 → `roots: []`；
6. 移除含运行中任务的工作区 → 风险行数字正确、选中态清空、卡片进"已移除"；
7. 空态 CTA 打开弹窗。

**宿主半测试（新增 `test/host.test.mjs`，`node --test`）**：假 ctx 收集 `connection.fetch.register` 的路由，直接构造 `Request` 调用，覆盖 roots 读写、非法路径、软链接、重复目录；授权部分用假 `sandboxPolicy.registerWritableRoot` 断言调用次数与撤销。

**真机验收**（一次性目录，如 `/tmp/ws-roots/{api,web}`）：

- 新建 `api`，附加 `web`；派任务"在 web 里建一个 a.txt" → 成功；
- 同一任务里写 `api` 之外、又没挂的目录 → 被拒；
- 移除工作区后目录仍在磁盘、会话仍能打开；
- 重启 DSH 后新派的任务仍能写附加目录（验证重挂）；
- 负例：附加目录被删、附加目录是软链、名称重名。

## 9. 工作量与分批

| 批次 | 内容 | 估时 |
|---|---|---|
| A | 面板工作区管理（新建/改名/移除、错误码、空态、删除清理） | 0.5–1 天 |
| B | 宿主半：roots 表 + 两路由 + 授权生命周期 | 1–1.5 天 |
| C | 面板：目录编辑、卡片标记、i18n、样式 | 0.5–1 天 |
| D | 测试（smoke + host）+ 真机验收 | 0.5 天 |
| 合计 | | **2.5–3 天** |

版本建议：`1.0.5`（新增能力，不改既有行为），发版按你的习惯单独打 tag。

## 10. 这次不做

- **文件树浏览附加目录**：要改 `workspace-files` 的 confine（上游），或另做一套只读文件浏览。
- **附加目录的 `AGENTS.md` / `.agents/skills` 自动加载**：目前只从主目录往上找。
- **只读附加目录**：`registerWritableRoot` 没有只读档；真要做只能在工具层加过滤。
- **子目录 / worktree 会话继承附加目录**：v1 只认"cwd = 主目录"。
- **把 `roots` 加进 DSH 注册表**：等于改内核，收益是全端可见，暂不需要。

## 11. 需要你确认的问题

**1. 「改名 / 移除 / 目录」从哪里进？**
- A. 区头一个「管理」按钮，弹窗里列出所有工作区逐行操作（推荐：卡片保持干净，窄屏不误触）
- B. 卡片右上角直接浮出按钮（少一次点击，但卡片会变挤、窄屏容易点错）

**2. 附加目录要不要支持"只读"？**
- A. 不用，挂上去就是能改（推荐：改完立刻能用，实现简单）
- B. 要能标成"只许看不许改"（只能拦住写入；要多写一层拦截代码，且拦不住的边角情况要单独测）

**3. 这些目录的写权限，只给调度台派出去的任务，还是侧边栏打开的会话也生效？**
- A. 都生效（推荐：同一个工作区不该有两套规则，实现也更简单）
- B. 只有调度台派的任务生效

**4. 删除工作区时，它的目录清单怎么处理？**
- A. 保留，重新登记同一个目录时自动恢复（推荐：和"删工作区不删文件夹、不删会话"保持一致）
- B. 一起删掉，重新登记时是干净的单目录工作区

**5. 右侧文件树看不到附加目录，能先接受吗？**
- A. 先接受（推荐：写没问题，只是不能在里面点开文件；要查看可以让 agent 读，或用文件预览输入绝对路径）
- B. 这次就要能看到（要额外开发，约 +1 天，且得动 DSH 本身）

**6. 这一批做到哪？**
- A. 新建 + 目录 + 改名 + 移除，一次做完（推荐：约 2.5–3 天）
- B. 先只做「新建 + 目录」，改名/移除下一批（约 1.5–2 天）

你逐条回 A/B 就行；回「都按推荐」我就按 A/A/A/A/A/A 开工。
