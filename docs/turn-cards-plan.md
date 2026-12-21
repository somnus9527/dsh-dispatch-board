# 任务卡按轮次展示（Turn 子卡片）方案

> **2026-12-21 更新**：本文记录的是“一卡多轮 / 原生队列 / 按 rpcId 与事件流归属”的历史方案。轮次状态与归属的所有权现已统一为 [session-mirror-plan.md](./session-mirror-plan.md) 的 Session 权威镜像模型（`SessionMirror` + `session-projection.ts`）；旧 `sessionContinues`/goal 窄规则仅保留旧账本兼容读取。下文关于状态、续跑与归属的旧口径若与镜像方案冲突，以镜像方案及当前实现为准；数据模型、原生队列、轮次子卡片交互仍沿用。

> 目标：一张任务卡不再只记第一次的 prompt。「继续」与输入框「续接」是同一个操作，都并入同一会话的卡；默认只显示最新一轮，可展开全部轮次。每轮是一张子卡片，上半是用户输入（prompt + 附件），下半是 LLM 返回，中间一条虚线分隔。
>
> 本轮先把排队、插入正在运行的会话、输出归属一起定清楚，再动手。

## 1. 结论摘要

1. **卡 = 会话的派发记录**：输入框「续接」不再新开卡，而是找到该会话最新的卡追加一轮；卡已被收纳就先还原。卡标题沿用第一次的 prompt（和 session 原生标题一致）。
2. **排队直接复用 session 原生队列**：派发仍走 `session.prompt({mode:'queue'})`，Host 用自己的 inbox 承接；卡上「排队中」对应 `session.state().queue` 里的行（可用 `rpcId` 对上），排队中的轮可以用 `session.updateQueue` 取消。为此需要把「一轮 = 一次 wait 窗口」的假设换掉。
3. **轮次输出改由会话事件流归属**：`wait` 不会在两条排队消息之间返回（见 §4.2），所以每轮回复不能再从 `wait` 的 output 里取；改为跟 `session.follow` 的事件流，按 `user/message` 的 `rpcId` 边界把 `assistant/message` 和 `turn/end` 归到对应的轮。这也顺带让「上一轮刚跑完就先显示它的回复、下一轮继续跑」成为可能。

## 2. 现状

- 建卡时把首条 prompt 写进卡级 `thread.task`，附件写进 `thread.attachments`（[dispatch](../src/client.tsx#L2166)，[2191-2213](../src/client.tsx#L2191-L2213)）。
- 卡上「继续」走 [reply()](../src/client.tsx#L2342)：只刷新 `thread.status / report / afterSeq`，**不动 `task`**；附件是把新附件**追加**进 `thread.attachments`（[2365-2376](../src/client.tsx#L2365-L2376)）。所以继续之后正文永远是第一次的 prompt，附件区变成分不清归属的累积列表。
- 输入框「续接」是另一条路：[dispatch()](../src/client.tsx#L2201) 无条件插一张新卡。两条路本该是一个操作。
- 观察输出靠「一次 wait 对应一轮」：[watch()](../src/client.tsx#L2486) 拿 `wait` 返回的 `output.records` 交给 [extractReport()](../src/client.tsx#L938) 取最新一条 assistant 文本。这个假设在排队场景下不成立。

## 3. 数据模型

```ts
interface Turn {
  id: string
  /** 这一轮用户实际输入的文字（不含交接简报）。 */
  task: string
  attachments?: AttachmentSummary[]
  status: Status            // queued | running | needs-input | done | failed | stopped
  createdAt: number
  startedAt?: number        // 取自 turn/start 事件时间
  endedAt?: number
  /** 这一轮的助手最终文本。 */
  report?: string
  error?: string
  /** 这一轮进 Host 队列时用的请求 id；对上 state.queue 的 rpcId 和 user/message 的 source.rpcId。 */
  requestId?: string
  /** 这一轮落到的 Agent turn 号（来自 turn/start / assistant/message）。 */
  agentTurn?: number
  /** turn/end 的 reason（completed / aborted / error / max-tokens…）。 */
  endReason?: string
  /** 取消排队失败时的说明。 */
  queueError?: string
}
```

`Thread` 只留卡级字段：`id / workspaceId / workspaceTitle / title / mode / sessionId / sessionTitle / agentPreset / createdAt / updatedAt / filed / filedAt / turns / turnsTrimmed`。

- 新增 `currentTurn(thread)`（最后一项）；现在读 `thread.status / report / error / pendingKey / afterSeq / startedAt / endedAt / cancelRequested` 的地方全部改成读当前轮，写的地方写当前轮。约 25 个读点、15 个写点，必须一次替换干净。
- 卡标题仍取**第一轮**首行。

### 迁移（v3 → v4）

- `STORE_VERSION` 3 → 4（[92](../src/client.tsx#L92)）；[load()](../src/client.tsx#L1367) 给老卡补
  `turns = [{ id, task, attachments, status, createdAt, startedAt, endedAt, report, error }]`，再删掉 Thread 上的旧字段。校验条件改成「有 id/workspaceId，且有合法 turns 或可迁移的 task+status」。
- 面板状态只留 `workspaceCollapsed` / `filedCollapsed` / `selectedWorkspaceId`：概览卡片已经删掉，`overviewOpen` 不再读也不再写。
- 老账本里可能已经有多张卡指向同一个 session（改造前「续接」留下的）。**不自动合并**：历史卡片保持原样，新的一轮只进最新那张；README 说明这一点。
- 回滚：迁移是同 key 覆写、单向。旧代码读到 v4 账本会因为缺 `task`/`status` 把卡全部过滤掉，下一次保存就写成空账本。回滚前必须在 DevTools 导出 `localStorage['dsh.dispatch-board.v1']`，README 写明。

### 容量

- 每卡 `MAX_TURNS = 40`，超出丢最旧的已结束轮并累加 `turnsTrimmed`，卡上提示「更早的 N 轮未保留」。
- [trimPreviews()](../src/client.tsx#L1236-L1243) 递归进轮；[ledgerPayload()](../src/client.tsx#L1450) 的缩略图预算逻辑不变。
- [emit()](../src/client.tsx#L1463) 签名加 `turns.length`、当前轮状态和 report 长度。

## 4. 排队：复用 session 原生队列

### 4.1 机制确实存在，而且正好够用

| 能力 | 入口 | 事实 |
| --- | --- | --- |
| 入队 | `session.prompt({ mode: 'queue' })` | 落到 `agent.followup()`，插入 inbox 的 `next-turn`（`packages/api/session-controller/src/commands.ts:338-339`、`packages/core/agent-loop/src/agent.ts:179`） |
| 读队 | `session.state()` | 返回 `queue: SessionQueuedItem[] \| null`，每行有 `id`、`placement`、`rpcId`、`content`（`packages/api/session-controller/src/state/controller.ts:210`） |
| 改队 | `session.updateQueue({ itemId, action })` | `remove` / `edit` / `steer`；`remove` 会退役该 prompt 的上传回执（`commands.ts:385-456`） |
| 停止当前回合 | `session.cancel()` | `keepInbox: true`：只中断当前回合，**排队中的下一轮会接着跑**（`commands.ts:464-478`） |
| 插话 | `session.prompt({mode:'steer'})` 或 `updateQueue({action:'steer'})` | 插进**正在跑的那一轮**的下一步，不新开轮（`commands.ts:448-450`） |

所以排队不用自己写：卡把 prompt 交给 Host，Host 自己排队、自己执行、面板关了也照跑。卡要做的是「看得懂这个队列」。

### 4.2 关键约束：`wait` 不会在两条排队消息之间返回

`agent.kick()` 是 `while (await this.turn()) {}`，`turn()` 只要 `inbox.hasPending` 就立刻开下一轮，`whenIdle()` 只在**整条 inbox 抽干**后才 resolve（`packages/core/agent-loop/src/agent.ts:271-282`、`packages/api/session-controller/src/state/controller.ts:96-103`）。

后果：
- 一次 `wait` 返回 `idle` 可能覆盖**好几轮**，`output.records` 会把它们混在一起，`maxMessages` 一截断就连「最新一条」都不一定属于你以为的那一轮。
- 想「上一轮跑完就先显示它的回复」更不能靠 wait：那时下一轮已经在跑了，wait 还在等。
- `wait` 只在三种情况提前返回：`input-required`、超时、全部跑完。

### 4.3 输出归属改用会话事件流

每条 durable 事件都带 `seq`；`user/message` 的 `data.source.rpcId` 就是我们入队时的 `requestId`；`assistant/message` 的 `data.turn`；另有 `turn/start {turn}` 和 `turn/end {turn, reason}`。`session.events` 的分页里包含这些非 surface 事件，还提供 `turnWindow`（「再往前退到第 N 个 turn 起点」）——正是为这种按轮切片准备的（`packages/api/session-controller/src/history.ts:132-176`）。

`session.follow({ address, afterSeq })` 给出「快照 + 之后逐条、无缺口」的流（`packages/api/session-controller/src/index.ts:606-609`），原生会话页就是用它在追 transcript（`packages/api/session-controller/src/client/transport.ts:179`）。

因此把卡内的观察器改成：

```
follow(seq) ─┬─ user/message(rpcId = 我们某轮的 requestId)
             │      → 该轮 agentTurn = 当前 turn/start 的号，status = running
             ├─ assistant/message(turn = 该轮)
             │      → 记为该轮的最新文本（可实时更新）
             ├─ turn/end(turn = 该轮)
             │      → 该轮终结：report = 本轮最后一条带文本的 assistant，
             │        reason = aborted → stopped，error → failed，其余 → done
             └─ 其它 turn（原生界面里发的）→ 直接跳过，只更新游标
```

- 事件游标（`seq`）落在卡上，刷新后从 `lastSeq + 1` 续读；`follow` 的 opening snapshot 会补齐断档。
- 「排队中」的轮在事件流里还没有 `user/message`，所以它的状态由 `state.queue` 决定：`rpcId` 还在队里 = 排队中；从队里消失且没有对应 `user/message` = 被别处移除了 → 记为 stopped 并注明。
- `input-required` 仍用现有机制（`ctx.uiSession.sessionStatus` 的 pendingInteraction → [reconcilePending()](../src/client.tsx#L1982)），只是挂到「正在跑的那一轮」。
- 好处：回复不再依赖 `maxMessages` 窗口；模型报错能从 `turn/end.reason = error` 判成失败（现在会显示成「完成，没有文本输出」）；还能顺手拿到 `assistant-stream` 帧显示流式文本（可选）。

### 4.4 插入正在运行的会话

三种情况分开处理：

| 场景 | 行为 |
| --- | --- |
| 会话空闲时派发 | 入队后 Host 立刻开始，卡上「排队中」一闪即「运行中」 |
| 会话正在跑（本卡上一轮或原生界面里的一轮） | 作为**下一轮**排队：不混进当前轮，当前轮结束才出现它的 `user/message`；卡上显示「排队中 · 等当前回合结束」，可取消 |
| 明确要插话（steer） | 插进当前轮，不产生新一轮。轮次模型表达不了它，v1 不做；以后做的话应该显示为当前轮用户半区里的「插话」行 |

上一轮在跑时，「继续」的回复框不再禁用：发出去就是排队的一轮。这也是用户说的「直接插入正在进行中的会话」。

## 5. 合并与卡片归属

输入框「续接」（含 `#` 选会话）派发时：

1. 找该 `sessionId` **最新的未收纳卡** → 追加一轮；
2. 没有未收纳的、但有已收纳卡 → 取最新的已收纳卡**还原**（清 `filed`/`filedAt`，放回任务流），再追加一轮；
3. 一张卡都没有（会话是原生界面开的）→ 按现在的逻辑新建一张卡。

- 追加轮时把卡**移到任务流最上面**（`threads` 头部）并刷新 `updatedAt`：用户刚在输入框里发的，视线也在上面。卡内「继续」同样移到最上面，行为一致。
- 卡上的「新开 / 分叉」仍然新开卡（新会话）；「重试」在原卡重跑当前轮。
- 同一会话的其他卡（改造前留下的）保持原样，不被吸收。

## 6. 交互与视觉

```
┌ db-card ─────────────────────────────────────────────┐
│ [workspace] 标题（第一轮首行） [会话]  ctx ● 状态 时间 收纳 │
│ ┌ db-turn ─────────────────────────────────────────┐ │
│ │ 第 2 轮 · 12:03 · 已完成            （≥2 轮才显示）│ │
│ │ 用户输入正文（超过 4 行才出现展开/收起）             │ │
│ │ [附件 chip] [附件 chip]                            │ │
│ │ ─ ─ ─ ─ ─ ─ 1px 虚线 ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ │ │
│ │ @你 回复 ▾  （Markdown / 运行中 / 排队中·取消排队 / 待确认 / 报错）│
│ └──────────────────────────────────────────────────┘ │
│ ……展开后：第 1 轮（回复默认收起）……                    │
│ [展开全部 2 轮]                                       │
│ [打开会话] [继续] [重试] [新开] [分叉]        [停止本轮] │
│ （继续点开后是卡底的回复框，运行中也可用）                │
└──────────────────────────────────────────────────────┘
```

- **默认只渲染最新一轮**；`turns.length > 1` 时给「展开全部 N 轮」，展开后按**新 → 旧**，较早轮的回复默认收起。展开状态是组件内 state，不落账本。
- 单轮卡与现在几乎一样（现在回复区本来就是虚线顶边），不引入回归。
- 轮内虚线用 `--dsw-alias-border-l2` dashed；轮与轮之间用更淡的 `--dsw-alias-border-l3` dashed + 12px 间距。
- **附件只挂在所属轮**，不再累积；卡头下方那排累积附件（[6023-6028](../src/client.tsx#L6023-L6028)）整体移进轮里。
- 长 prompt 的展开/收起改为按轮 id 记。
- 状态文案：新增「排队中 · 等当前回合结束」「取消排队」「已从队列移除」「更早的 N 轮未保留」。现有 `queuedHint`（正在创建会话…）只用于还没拿到 sessionId 的首次派发。
- 「停止本轮」建议做成「中断当前轮 + 移除本卡还在排队的轮」（只按本卡的 `rpcId` 删，不碰别的客户端）；每一轮上的「取消排队」只删自己。这条待确认，见 §9。

## 7. 边界与失败场景

| 场景 | 处理 |
| --- | --- |
| 在原生队列面板里删掉了本卡的排队轮 | 下一轮 state 轮询发现 `rpcId` 消失且无 `user/message` → 该轮 stopped，卡上注明「已从队列移除」 |
| 在原生界面里接着发消息 | 不产生本卡的轮；事件流只推进游标，卡的轮次列表不串行地混进别人的轮 |
| 当前轮要求授权/提问 | 挂到当前轮（`pendingKey`），排队轮继续等；回答后继续 |
| 模型报错 | `turn/end.reason = error` → 该轮 failed，错误文本尽量从事件里取 |
| 停止当前轮 | `session.cancel()` 只中断当前轮；排队轮会被 Host 接着跑，所以卡不能就此收尾（见 §6 的决定） |
| 面板关闭 / 刷新 | `follow` 从卡的 `lastSeq+1` 续读；排队轮仍是 Host 队列里的行；卡状态与队列对账 |
| 会话在别处被压缩 / 历史替换 | 事件有 `surfaceOp` 与 `sourceEventSeqs`；只用最近几轮的事件，压缩不会动到正在跑的轮 |
| 会话冷启动 | `state.queue` 为 null，`follow` 仍能读历史并接上实时；排队判断只在 live 时生效 |
| 子会话（subagent 地址） | 沿用现有 `apiSessionSubagentOwnershipError` 的约束，不额外处理 |

## 8. 改动清单（除最后两项都在 `src/client.tsx`）

| 位置 | 改动 |
| --- | --- |
| [127-206](../src/client.tsx#L127-L206) | 新增 `Turn`；`Thread` 去掉轮级字段，加 `turns`/`turnsTrimmed` |
| [92](../src/client.tsx#L92) | `STORE_VERSION = 4`，新增 `OVERVIEW_SINCE`、`MAX_TURNS` |
| [1367-1385](../src/client.tsx#L1367-L1385) | load 迁移与校验 |
| [1402-1410](../src/client.tsx#L1402-L1410) | `normalizeUi` 版本门槛解耦 |
| [1236-1243](../src/client.tsx#L1236-L1243) | `trimPreviews` 递归 |
| [1445-1480](../src/client.tsx#L1445-L1480) | `ledgerPayload`、`emit` 签名 |
| [2166-2330](../src/client.tsx#L2166-L2330) | `dispatch` 建首轮；`run` 写进轮 |
| [2342-2400](../src/client.tsx#L2342-L2400) | `reply` 追加一轮，与 dispatch 共用 `startTurn` |
| [2486-2600](../src/client.tsx#L2486-L2600) | `watch` 改成 `follow` 事件流 + `state.queue` 对账；`finish`/`fail` 写轮 |
| — | 新增 `followTurns(thread)`、`attributeTurn(event)`、`readQueue(thread)`、`cancelQueued(turn)` |
| [2429-2462](../src/client.tsx#L2429-L2462) | `stop` 中断当前轮（是否清排队见 §9）；`retry` 原卡重跑当前轮 |
| [1924-2010](../src/client.tsx#L1924-L2010) | `ownerOf` / `reconcilePending` 读当前轮 |
| [2037-2050](../src/client.tsx#L2037-L2050) | `resumeAll` 恢复未终结的轮（含重新挂 follow） |
| [2115-2117](../src/client.tsx#L2115-L2117) | `canFile`：当前轮终结**且**没有排队轮 |
| [5892-6160](../src/client.tsx#L5892-L6160) | `ThreadCard` 轮列表、按轮 clamp、按轮回复 |
| [1227-1233](../src/client.tsx#L1227-L1233) / [5713-5716](../src/client.tsx#L5713-L5716) | 任务流与收纳夹搜索按所有轮的 task 匹配 |
| [2614-2625](../src/client.tsx#L2614-L2625) | `redispatch`（新开/分叉）取最新一轮的 prompt |
| [2636-3060](../src/client.tsx#L2636-L3060) | `.db-turns` / `.db-turn` 等样式 |
| [380-780](../src/client.tsx#L380-L780) | 中英新增 key |
| `README.md` / `INSTALL.md` / `package.json` | 描述、版本 0.8.0、回滚说明 |

## 9. 已定（原「待确认」，0.8.0 按推荐实施）

1. **「停止本轮」连带清掉本卡的排队轮** —— 已定：清掉。Host 的 `cancel` 只停当前轮、排队轮会接着跑，用户点「停止本轮」多半是想让这张卡停下来；单轮的「取消排队」保留。
2. **新轮把卡移到任务流最上面** —— 已定：移。卡内「继续」和输入框「续接」一致。
3. **v1 不做「插话 / steer」** —— 已定：不做。插话属于当前轮，不产生新轮，轮次模型显示不了；要做时单独设计成当前轮用户半区里的一条「插话」。
4. **展开后的轮次顺序** —— 已定：新 → 旧。
5. **「新开 / 分叉」用最新一轮的 prompt** —— 已定：最新一轮（用第一条的话，继续两次后会把最早的 ask 发到新会话）。

## 10. 验证

- `smoke.mjs` 新增：完成后「继续」带截图 → 两轮、默认只显示最新、展开后两轮都在、附件只在新轮；连续两次快速「继续」→ 两轮都排队、事件流分别归属、回复不串轮；排队轮取消；停止当前轮后排队轮的行为；v3 账本迁移；`state.queue`/`follow` 的 fake 需要补。
- 现有 20 多段断言必须全绿；`smoke.mjs` 的假 `session` 要加 `queue`、`follow`（异步流）和带 `seq`/`turn` 的事件。
- `dev-harness`：加一张 3 轮 fixture（含排队轮），出图（亮/暗 × 单轮/多轮收起/多轮展开/排队）。
- `node build.mjs` 重建 `client.js`；desktop profile 是 `link:`，刷新页面即可，拿不到就重启 DSH。
- 真机：同一会话连续派发三条，中途在原生界面看队列；再在面板里取消中间一条；确认三张轮的回复各归各位、卡状态正确。

## 11. 实施顺序

1. **数据层**：`Turn`、迁移、持久化、`currentTurn` 替换、Board 各方法改写。此步不动 UI（旧界面单轮照旧），smoke 旧断言全绿。
2. **观察层**：`follow` 事件流 + `state.queue` 对账替换 wait 窗口；补 smoke 的排队/归属用例。此步仍可用单轮卡验证（回复不变）。
3. **UI 层**：轮子卡片、展开、按轮 clamp/回复、排队状态的显示与取消、CSS、i18n。
4. **文档与版本**：README/INSTALL、版本 0.8.0、账本回滚说明。

每步单独验证；第 1 步之后旧账本已被迁移，回滚只能靠事先导出的 localStorage。

## 12. 实施记录（0.8.0）

状态：**已实现**。

落地内容：

- `Turn` 数据模型与 `v3 → v4` 账本迁移（老卡折成第 1 轮，prompt/附件/回复保留）。
- 输入框「续接」并入该会话最新的卡（已收纳先还原），新轮把卡移到任务流最上面；卡标题仍取第一轮。
- 排队复用 Host inbox：prompt 仍走 `session.prompt({mode:'queue'})`；`state.queue` 按 `rpcId` 对账，「取消排队」走 `updateQueue({action:{kind:'remove'}})`；`停止本轮` 同时撤掉本卡还在排队的轮。
- 轮次归属改用 `session.follow` 事件流：`user/message` 的 `source.rpcId` 定轮，`assistant/message` 收文本，`turn/end` 定量结束与 `reason`（`aborted` → 已停止、`error` → 失败并带原因）。事件流断开时重连，重试用尽把该轮标失败；Host 重启后未开始的排队轮标成「排队未执行」。
- UI：每轮一张子卡片（上 prompt + 附件、虚线、下回复），默认只显示最新一轮，`展开全部 N 轮` 后按新 → 旧展开、较早轮回复默认收起；卡头状态取「待确认 > 运行中 > 排队中 > 当前轮」。
- `重试` 按「指令有没有真的进到会话」分两种：已落地就新开一轮续跑（`resumeOf` 指回失败那轮、`promptSeq`/`agentTurn` 作为落地证据），没落地才重发原文；`据此新开 / 分叉` 用最新一轮的 prompt。
- 测试：`smoke.mjs` 新增轮次展开与归属、排队与撤销、失败归属、`v3 → v4` 迁移、断线后按日志恢复五组断言；`dev-harness` 换成 v4 多轮 fixture。

与方案的差异：无结构性差异。额外补了 §7 表里「事件流断开」「Host 重启后排队丢失」两条的落地处理；`steer / 插话` 按 §9.3 仍未做。

### 12.1 落地后的收尾修复（同样随 0.8.0 发布）

一次真机事故暴露了「卡永远停不下来」的三条路径，都在这一版里补掉：

1. **旧账本留下的运行中卡**：v3 的「继续」把状态记在卡片自己身上、靠页面里的 wait 循环收尾。页面一换那个循环就没了，记录里没有 `requestId`，也就没有任何会话事件能被认领。现在迁移时直接按失败收尾（`closeUnattributedTurn`），卡片写明「旧版本没有收尾」并给出重试；`resumeAll` 对任何既无 `requestId` 又无 `agentTurn` 的活跃轮做同样处理，不再空转。
2. **运行期注入的上下文把轮次解绑**：`time-context`（每约 10 分钟一条）、`runtime-context`、`agent-instructions`、`skill-catalog` 都是 `user/message`，旧逻辑把它们当「别的客户端发的 prompt」把 `activeTurn` 清成 null。现在只有 `source.kind === 'user'` 的提示词才算外来轮次，注入上下文不再影响归属。
3. **回放页从轮次中间开始**：`follow` 的开头按消息条数截断，长轮可能连自己的 `turn/start` 和 `user/message` 都落在窗口外。补了第三层认领：同卡只有一轮在跑、事件时间不早于该轮开始、且之后没有别的客户端发过 prompt 时，按事件顺序认领该轮。窗口同时从 240 条放宽到 500 条。

测试同步加了三组断言（迁移遗留的运行中卡、注入上下文后仍收尾、回放页被截断后仍收尾），并验证这三条在 0.8.0 原 bundle 上确实失败、修复后通过。顺带修掉 `tsc --noEmit` 里唯一的存量报错（`CommandItem.kind` 被 `.filter()` 拓宽成 `string`）。

### 12.2 验证状态

- `smoke.mjs`（jsdom + 假 remote）：全绿，包含本轮新增的三组归属断言；已确认这三组在 0.8.0 原 bundle 上会失败。
- `dev-harness` 截图（本地材料，`shots/` 不进 git）：单卡多轮展开、默认收起，亮/暗各一张。
- **真机三段验证尚未做**（同一会话连派三条 → 原生队列条确认 → 取消中间一条 → 三轮归属正确）：`127.0.0.1:53901` 需要 `dsh web` 打印的带 token 链接，浏览器侧打不开；留在日常使用里过一遍。

### 12.3 0.8.1 的展示调整

- **排队不再占轮次卡片**：排队只表示「还没开始」，所以不再画成第 N 轮，而是卡下方一条独立的队列区（`排队 N 条 · 等当前回合结束`，每行序号 + prompt 首行 + 附件数 + 取消）。轮次卡片只留已开始的轮。
- **运行中的轮排最上面**：卡片顺序按「运行中/待确认优先，其次新的在前」排，排队的轮不会再压住正在跑的那一轮。
- **取消排队 = 删掉这一行**：从 Host 队列成功撤回后直接从账本移除，不再留一张写着「（本轮已停止）」的空卡；只有真的被中断的轮次才留停止记录。撤回失败或行已不在队里时仍保留记录，避免把一条可能已开始的 prompt 变成无法归属的外来消息。
- **每一轮是真正的卡片**：子卡片加边框、圆角、底色和轻投影，轮头固定显示「第 N 轮 · 时间 · 状态」；运行中/待确认的卡片左侧带一条状态色的内阴影，失败的卡片描边转红。
- 卡片状态优先级本来就是「待确认 > 运行中 > 排队中」，这次只把展示顺序对齐到同一口径。

### 12.4 0.8.2：插话（steer）

- **入口**：队列行上的一枚「插话」，只在这张卡有正在跑的轮时出现。调用 `updateQueue({action:{kind:'steer'}})`，把 Host inbox 里的那条从 `next-turn` 移到 `next-step`。
- **不新开轮**：插话的 prompt 以同一个 `rpcId` 作为 `user/message` 到达，落在当前轮里，没有自己的 `turn/start`、`turn/end` 和回复。卡片把它折成当前轮用户半区的一条「插话」。
- **判定落在哪一轮**：接受插话时账本记下当时已经看到的 agent 回合号（`steerAtTurn`）；事件到达时如果这个号没变，说明没有新的 `turn/start`，它就是当前轮的插话；如果号变了，说明 Host 那一轮已经结束、它变成了下一轮，记录原样转成正常轮。
- **不提前删记录**：插话成功后只标 `steering`，等事件确认才删；提前删会让「turn 刚好结束」的那条消息变成无法归属的外来 prompt，把正在跑的轮踢掉。事件晚到、甚至先被队列对账标成停止，折叠逻辑仍在归属判定之前处理它，不会留空转或重复的轮。
- **拒绝与撤销**：Host 在 turn 已结束时抛 `session/steer-unavailable`，卡片提示后保留排队；「插话中」的行仍可撤销（`updateQueue remove`）。
