window.__ModuleLoader__.load({ id: "dsh-dispatch-board", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});var e=Object.create,t=Object.defineProperty,n=Object.getOwnPropertyDescriptor,r=Object.getOwnPropertyNames,i=Object.getPrototypeOf,a=Object.prototype.hasOwnProperty,o=(e,i,o,s)=>{if(i&&typeof i==`object`||typeof i==`function`)for(var c=r(i),l=0,u=c.length,d;l<u;l++)d=c[l],!a.call(e,d)&&d!==o&&t(e,d,{get:(e=>i[e]).bind(null,d),enumerable:!(s=n(i,d))||s.enumerable});return e},s=(n,r,a)=>(a=n==null?{}:e(i(n)),o(r||!n||!n.__esModule?t(a,`default`,{value:n,enumerable:!0}):a,n));let c=require("react");c=s(c,1);let l=require("react-dom");l=s(l,1);let u=require("react/jsx-runtime");const{useCallback:d,useEffect:f,useMemo:p,useRef:m,useState:h,useSyncExternalStore:g}=c,_=typeof l.createPortal==`function`?l.createPortal:null;function v(e,t){if(e===null)return;let n=window.innerWidth,r=window.innerHeight,i=t?.width??0,a=Math.max(8,n-i-8),o=Math.min(Math.max(e.left,8),a),s=e.top-6-8,c=r-e.bottom-6-8,l=s>=c,u=Math.min(400,Math.max(160,l?s:c));return l?{left:o,bottom:r-e.top+6,maxHeight:u}:{left:o,top:e.bottom+6,maxHeight:u}}let y=null;const b=`dispatch-board`,x=`dispatch.board`,S=`dsh.dispatch-board.v1`,C=2500,w=`dsh.dispatch-board.active-at`,T=3e3,E={defaultMode:`new`,suggestNewAbove:75,maxHandoffChars:T},D={panel:`调度台`,subtitle:`{workspaces} 个工作区 · {running} 个任务在跑`,emptyTitle:`还没有派发记录`,emptyFiledTitle:`任务都收纳好了`,emptyFiledBody:`已收纳的任务在上面的工作区文件夹里；派发新任务会出现在这里。`,emptyBody:`点上方工作区卡片或输入 # 选中工作区/会话，再写任务；完成后点卡片右上角「收纳」归进工作区文件夹。`,emptyWorkspaces:`还没有工作区。先在左侧「工作区」里登记一个目录。`,composerPlaceholder:`输入 # 选工作区（新开）或会话（续接），再写任务；⌘/Ctrl + Enter 发送`,noWorkspace:`先选一个工作区`,modeNew:`新开`,modeContinue:`续接`,modeFork:`分叉`,handoffNone:`新会话，不带交接`,suggestNew:`该会话上下文已 {percent}%，建议新开`,autoSession:`自动（最近会话）`,send:`派发`,replyPlaceholder:`回复这条任务，继续同一个会话…`,reply:`发送`,report:`回复`,openSession:`打开会话`,retry:`重试`,retryAttachmentsLost:`这条派发没进到会话，重发只带文字；附件需要重新贴上`,resumeTag:`续跑第 {n} 轮`,reuseSetup:`据此新开`,reuseSetupHint:`把这张卡片的配置带进下面的对话框，并把它的会话设为交接来源`,forkFrom:`分叉`,forkConfirmAsk:`从「{title}」分叉出新会话？`,forkConfirmContext:`该会话上下文已 {percent}%`,forkConfirmAdvice:`建议交接并新开（分叉会继承整段历史）`,forkConfirmFork:`确认分叉`,forkConfirmNew:`交接并新开`,confirmCancel:`取消`,continueFrom:`继续`,running:`运行中`,queued:`排队中`,needsInput:`需要你确认`,done:`已完成`,failed:`失败`,stopped:`已停止`,queuedHint:`正在创建会话…`,runningHint:`已派发，等待结果`,needsInputHint:`会话在等你处理，点「打开会话」`,noOutput:`（本轮完成，没有文本输出）`,turnNo:`第 {n} 轮`,quoteAdd:`引用文本`,quoteRemove:`移除引用`,expandTurns:`展开全部 {n} 轮`,collapseTurns:`收起较早的 {n} 轮`,turnsTrimmed:`更早的 {n} 轮未保留`,turnQueuedHint:`已排队，等当前回合结束`,queueTitle:`排队 {n} 条`,queueHint:`等当前回合结束`,steerAction:`插话`,steering:`插话中…`,steerTag:`插话`,steerHint:`插进正在跑的这一轮`,steerUnavailable:`这一轮已经结束了，插话没送出去，仍排在队列里`,steerGone:`这条排队已经不在队列里了`,cancelQueued:`取消排队`,turnStopped:`（本轮已停止）`,queueLost:`排队未执行（会话已不在运行）`,turnFailed:`本轮出错`,settings:`设置`,settingsHint:`设置只保存在本机浏览器`,settingsDefaultMode:`新任务默认`,settingsThreshold:`建议新开阈值（%）`,settingsMaxHandoff:`交接最大字符数`,settingsReset:`恢复默认`,close:`关闭`,mentionEmpty:`没有匹配的工作区或会话`,mentionHint:`↑↓ 选择 · Enter 确认 · Esc 取消`,timeJustNow:`刚刚`,timeMinutes:`{n} 分钟前`,timeHours:`{n} 小时前`,timeDays:`{n} 天前`,ctxLabel:`上下文`,workspaceSessions:`{n} 个会话`,noSessionForReply:`这条记录还没有会话，先重新派发。`,newSessionFailed:`创建会话失败：{message}`,dispatchFailed:`派发失败：{message}`,waitFailed:`等待结果失败：{message}`,forkFailed:`分叉失败：{message}`,noSession:`没有可用的会话`,stoppedByUser:`已停止等待；会话本身可能仍在运行，可在「打开会话」里确认`,reportEmpty:`（本轮结束，没有文本输出）`,mdCopy:`复制`,mdCopied:`复制成功`,mdCode:`代码块`,mdWrap:`自动换行`,mdUnwrap:`取消自动换行`,mdFootnotes:`脚注`,dispatchQueued:`排队中`,dispatchRunning:`运行中`,expand:`展开`,collapse:`收起`,removeThread:`删除记录`,replySent:`已继续该会话`,refreshTitle:`刷新会话列表`,loadFailed:`读取数据失败：{message}`,mentionSessions:`会话`,mentionWorkspaces:`工作区`,mentionFiles:`文件`,mentionCommands:`命令`,mentionSkills:`技能`,mentionNoFiles:`没有匹配的文件`,mentionNoCommands:`没有匹配的命令或技能`,mentionNoWorkspace:`先选工作区`,mentionLoading:`加载中…`,mentionUp:`上一级`,mentionSkillUserOnly:`仅用户`,commandModelHint:`选择模型`,commandFileHint:`添加附件`,commandAttachmentsUnsupported:`该命令不接受附件`,commandNeedsWorkspace:`先选工作区`,commandUnavailable:`当前部署没有可用的命令服务`,commandFailed:`命令执行失败：{message}`,commandDone:`命令已执行`,modelUnavailable:`当前部署没有可用的模型目录`,workspacesZone:`工作区`,workspacePickHint:`点一张卡片选中，作为派发目标`,filedZone:`已收纳`,filedHint:`完成的任务点「收纳」后归到这里`,folderCount:`{n} 个任务`,folderSummary:`{n} 个任务 · 命中 {matched} 个`,folderSearch:`按当时的提示词搜索…`,searchClear:`清空搜索`,folderSearchEmpty:`没有匹配的已收纳任务`,pagePrev:`上一页`,pageNext:`下一页`,pageOf:`第 {page} / {total} 页`,fileAway:`收纳`,fileAwayHint:`收进「{title}」的文件夹`,fileBlocked:`任务还没结束：等它跑完，或先点「停止本轮」再收纳`,stopTurn:`停止本轮`,stopTurnHint:`中断当前回合；会话保留，之后可以继续`,backToBoard:`返回调度台`,returnFailed:`回到调度台失败：{message}`,returnUnavailable:`这个界面没有可用的布局服务，无法切回调度台`,clearWorkspace:`移除工作区`,clearSession:`移除会话（保留工作区，切到新开）`,tasksZone:`任务`,handoffChip:`交接 ·「{title}」`,handoffPick:`选择交接`,handoffClear:`移除交接`,handoffSources:`可交接的会话`,handoffSearch:`搜索会话标题…`,handoffCount:`共 {n} 个可交接会话`,handoffMatched:`命中 {n} / {total} 个`,handoffSearchEmpty:`没有匹配的会话`,handoffEmpty:`还没有可交接的会话`,handoffEmptySession:`这个会话里还没有可交接的内容`,handoffMenuHint:`选一个会话，把它的进展带进这个新会话`,handoffMeta:`{workspace} · {time}`,handoffGenerating:`正在整理交接…`,handoffGeneratingHint:`读取「{title}」的记录`,handoffFailed:`交接生成失败`,handoffFailedHint:`{message}`,handoffRetry:`重试`,handoffPreview:`预览`,handoffPreviewTitle:`交接预览 ·「{title}」`,handoffPreviewHint:`这段内容会放在新会话最前面，后面接你写的任务；可以直接改。`,handoffPreviewReset:`按源会话重新生成`,handoffNeedReady:`交接还没准备好，不能发送`,targetAuto:`自动 · {title}`,targetAutoEmpty:`自动（该工作区还没有可续接的会话）`,targetPick:`选择要续接的会话`,targetSearch:`搜索会话标题…`,targetSearchEmpty:`没有匹配的会话`,targetCount:`共 {n} 个可续接会话`,targetHidden:`另有 {n} 个空会话已隐藏`,targetMatched:`命中 {n} / {total} 个`,targetMore:`加载更多（还有 {n} 个）`,targetSearchClear:`清空搜索`,targetHintContinue:`将在「{title}」（{time}）里继续`,targetHintFork:`将从「{title}」分叉出新会话`,needsApproval:`需要授权`,approvalTitle:`工具「{tool}」请求授权`,allowOnce:`允许一次`,reject:`拒绝`,needsAnswer:`需要你回答`,answerSubmit:`提交回答`,answerOpen:`在会话里作答`,pendingWaiting:`会话停在你的输入上，任务不会自己继续`,pendingCountdown:`剩余 {time}`,headerPending:`{n} 个待确认`,railPending:`{n} 待确认`,noTarget:`没有可续接的会话`,attachAdd:`附加`,attachRemove:`移除附件`,attachHint:`可粘贴截图、拖入文件`,attachTooLarge:`「{name}」有 {size}，超过单张上限 {limit}，请压缩后再试`,attachFailed:`读取附件失败：{message}`,stepPrev:`上一题`,stepNext:`下一题`,stepProgress:`{index} / {total}`,answerCustom:`输入你的答案`,pendingElsewhere:`这个会话的确认在「{title}」卡片上`,attachmentsLabel:`{n} 个附件`,taskSearch:`搜索任务…`,taskFilter:`状态筛选`,statusAll:`全部状态`,workspaceSearch:`搜索工作区…`,filedSearch:`搜索已收纳…`,searchEmptyTasks:`没有匹配的任务`,searchEmptyWorkspaces:`没有匹配的工作区`,searchEmptyFiled:`没有匹配的已收纳`,restore:`恢复`,restoreHint:`把这张卡片放回任务面板`,restored:`已恢复到任务面板`,modelPick:`模型`,modelDefault:`默认模型`,modelHint:`这条派单用哪个模型；显示的是会话当前模型，选了才改`,modelSearch:`搜索模型…`,modelSearchEmpty:`没有匹配的模型`,modelHasEffort:`可调推理`,effortPick:`推理强度`,effortProviderDefault:`默认`,effortProviderDefaultHint:`不指定，用模型自己的默认强度`,effortNeedsModel:`先选一个模型，再调推理强度`,effortUnavailable:`这个模型没有可调的推理等级`,agentPick:`Agent 模式`,agentDefault:`默认`,agentDefaultMeta:`部署默认`,agentDefaultHint:`新会话使用部署默认的 Agent 模式`,agentFollowSession:`沿用会话`,agentFollowHint:`续接/分叉沿用会话已有的 Agent 模式`,agentEmpty:`没有可用的 Agent 预设`,pickerEsc:`Esc 关闭`,permissionPick:`权限等级`,permissionUnavailable:`当前部署没有可用的权限命令，无法切换权限`,permissionUnknown:`未知权限预设「{name}」`,permissionFailed:`权限切换失败`,previewMissing:`这张卡片创建时还没有缩略图`,previewMissingHint:`重新派发一次即可预览截图`,jobsBadge:`后台任务`,jobsTitle:`后台任务：{running} 个在跑 · {done} 个已结束`,jobsPanelTitle:`后台任务（{n}）`,jobsEmpty:`没有后台任务`,jobsRunning:`运行中`,jobsStopping:`停止中`,jobsDone:`已完成`,jobsKilled:`已停止`,jobsFailed:`失败`,jobsStop:`停止`,jobsStopAll:`全部停止`,jobsStopAllHint:`停掉这个会话里所有正在跑的后台任务`,jobsStopFailed:`停止后台任务失败：{message}`,jobsExpandOutput:`查看输出`,jobsCollapseOutput:`收起输出`,jobsNoOutput:`（还没有输出）`,jobsElapsed:`已运行 {time}`,filePreviewLoading:`正在读取文件…`,filePreviewFailed:`打不开这个文件：{message}`,filePreviewMore:`加载更多`,filePreviewContent:`内容`,filePreviewDiff:`本轮改动`,filePreviewNoDiff:`这一轮没有记录到这个文件的改动`,filePreviewUnknownWindow:`日志窗口没覆盖到这一轮，无法确认有没有改动`,filePreviewDiffFailed:`读取本轮改动失败`,filePreviewDiffHint:`可以切到「内容」看这个文件当前的样子`,filePreviewDiffN:`本轮改动 {n}`,filePreviewTried:`已尝试：{paths}`,filePreviewWorkspace:`会话工作区：{cwd}`,filePreviewBinary:`这是二进制文件，不能在面板里预览`,filePreviewTooLarge:`文件太大，面板里只显示文字内容`,filePreviewLines:`{n} 行`,filePreviewClose:`关闭预览`},O={panel:`Dispatch board`,subtitle:`{workspaces} workspaces · {running} tasks running`,emptyTitle:`No dispatches yet`,emptyFiledTitle:`Everything is filed away`,emptyFiledBody:`Filed tasks live in the workspace folders above. A new dispatch shows up here.`,emptyBody:`Click a workspace card or type # to pick a workspace or session, then write the task. File a finished card away and it moves into that workspace folder.`,emptyWorkspaces:`No workspaces yet. Register a directory under Workspaces in the sidebar first.`,composerPlaceholder:`Type # to pick a workspace (new session) or a session (continue it), then write the task. ⌘/Ctrl + Enter sends`,noWorkspace:`Pick a workspace first`,modeNew:`New`,modeContinue:`Continue`,modeFork:`Fork`,handoffNone:`New session without handoff`,suggestNew:`This session is at {percent}% context; a new session is safer`,autoSession:`Auto (most recent)`,send:`Dispatch`,replyPlaceholder:`Reply to continue the same session…`,reply:`Send`,report:`Reply`,openSession:`Open session`,retry:`Retry`,retryAttachmentsLost:`This ask never reached the session, so the retry carries only its text; attach the files again`,resumeTag:`resumes turn {n}`,reuseSetup:`New from this`,reuseSetupHint:`Load this card's setup into the composer and use its session as the handoff source`,forkFrom:`Fork`,forkConfirmAsk:`Fork a new session from "{title}"?`,forkConfirmContext:`This session is at {percent}% context`,forkConfirmAdvice:`Hand off and start new is safer; a fork inherits the whole history`,forkConfirmFork:`Confirm fork`,forkConfirmNew:`Hand off & start new`,confirmCancel:`Cancel`,continueFrom:`Continue`,running:`Running`,queued:`Queued`,needsInput:`Needs your input`,done:`Done`,failed:`Failed`,stopped:`Stopped`,queuedHint:`Creating the session…`,runningHint:`Dispatched, waiting for the result`,needsInputHint:`The session is waiting for you; open it to answer`,noOutput:`(this turn finished with no text output)`,turnNo:`Turn {n}`,quoteAdd:`Quote text`,quoteRemove:`Remove quote`,expandTurns:`Show all {n} turns`,collapseTurns:`Hide the {n} earlier turns`,turnsTrimmed:`{n} earlier turns were not kept`,turnQueuedHint:`Queued behind the current turn`,queueTitle:`{n} queued`,queueHint:`starts after this turn`,steerAction:`Steer`,steering:`Steering…`,steerTag:`Steer`,steerHint:`Insert into the running turn`,steerUnavailable:`This turn already ended; the steer was not delivered and still waits in the queue`,steerGone:`That queued prompt is no longer in the queue`,cancelQueued:`Remove from queue`,turnStopped:`(this turn was stopped)`,queueLost:`Never ran: the session is no longer running`,turnFailed:`The turn failed`,settings:`Settings`,settingsHint:`Settings are stored in this browser only`,settingsDefaultMode:`Default for new tasks`,settingsThreshold:`Suggest a new session at (%)`,settingsMaxHandoff:`Max handoff characters`,settingsReset:`Reset`,close:`Close`,mentionEmpty:`No matching workspace or session`,mentionHint:`↑↓ to move · Enter to pick · Esc to close`,timeJustNow:`just now`,timeMinutes:`{n} min ago`,timeHours:`{n} h ago`,timeDays:`{n} d ago`,ctxLabel:`Context`,workspaceSessions:`{n} sessions`,noSessionForReply:`This record has no session yet; dispatch it again.`,newSessionFailed:`Could not create a session: {message}`,dispatchFailed:`Dispatch failed: {message}`,waitFailed:`Waiting failed: {message}`,forkFailed:`Fork failed: {message}`,noSession:`No usable session`,stoppedByUser:`Stopped waiting; the session itself may still be running`,reportEmpty:`(this turn finished with no text output)`,mdCopy:`Copy`,mdCopied:`Copied`,mdCode:`Code block`,mdWrap:`Wrap lines`,mdUnwrap:`Do not wrap lines`,mdFootnotes:`Footnotes`,dispatchQueued:`Queued`,dispatchRunning:`Running`,expand:`Expand`,collapse:`Collapse`,removeThread:`Delete record`,replySent:`Continued the session`,refreshTitle:`Refresh session list`,loadFailed:`Failed to read data: {message}`,mentionSessions:`Sessions`,mentionWorkspaces:`Workspaces`,mentionFiles:`Files`,mentionCommands:`Commands`,mentionSkills:`Skills`,mentionNoFiles:`No matching files`,mentionNoCommands:`No matching commands or skills`,mentionNoWorkspace:`Pick a workspace first`,mentionLoading:`Loading…`,mentionUp:`Up one level`,mentionSkillUserOnly:`user only`,commandModelHint:`Pick a model`,commandFileHint:`Add attachments`,commandAttachmentsUnsupported:`This command does not accept attachments`,commandNeedsWorkspace:`Pick a workspace first`,commandUnavailable:`The command service is unavailable`,commandFailed:`Command failed: {message}`,commandDone:`Command executed`,modelUnavailable:`No model catalog is available`,workspacesZone:`Workspaces`,workspacePickHint:`Click a card to target it`,filedZone:`Filed away`,filedHint:`Finished tasks you filed with 收纳 land here`,folderCount:`{n} tasks`,folderSummary:`{n} tasks · {matched} matched`,folderSearch:`Search the original prompt…`,searchClear:`Clear search`,folderSearchEmpty:`No filed task matches`,pagePrev:`Previous`,pageNext:`Next`,pageOf:`Page {page} / {total}`,fileAway:`File away`,fileAwayHint:`File into the "{title}" folder`,fileBlocked:`The task has not finished: wait for it, or stop this turn before filing`,stopTurn:`Stop turn`,stopTurnHint:`Interrupt the current turn; the session is kept and can continue`,backToBoard:`Back to dispatch board`,returnFailed:`Could not return to the dispatch board: {message}`,returnUnavailable:`This shell has no layout service, so the board cannot be shown again`,clearWorkspace:`Clear the workspace`,clearSession:`Clear the session (keep the workspace, switch to New)`,tasksZone:`Tasks`,handoffChip:`Handoff · "{title}"`,handoffPick:`Pick a handoff`,handoffClear:`Clear the handoff`,handoffSources:`Sessions to hand off`,handoffSearch:`Search session titles…`,handoffCount:`{n} sessions to hand off`,handoffMatched:`{n} / {total} matched`,handoffSearchEmpty:`No matching session`,handoffEmpty:`No session to hand off yet`,handoffEmptySession:`This session has nothing to carry over yet`,handoffMenuHint:`Pick a session to bring its progress into this new session`,handoffMeta:`{workspace} · {time}`,handoffGenerating:`Building the handoff…`,handoffGeneratingHint:`Reading "{title}"`,handoffFailed:`Handoff failed`,handoffFailedHint:`{message}`,handoffRetry:`Retry`,handoffPreview:`Preview`,handoffPreviewTitle:`Handoff preview · "{title}"`,handoffPreviewHint:`This text goes in front of the new session's first message; the task you write follows it. Edit it freely.`,handoffPreviewReset:`Rebuild from the source session`,handoffNeedReady:`The handoff is not ready yet, so this cannot be sent`,targetAuto:`Auto · {title}`,targetAutoEmpty:`Auto (no continuation in this workspace yet)`,targetPick:`Pick the session to continue`,targetSearch:`Search session titles…`,targetSearchEmpty:`No matching session`,targetCount:`{n} sessions to continue`,targetHidden:`{n} empty sessions hidden`,targetMatched:`{n} / {total} matched`,targetMore:`Load more ({n} left)`,targetSearchClear:`Clear search`,targetHintContinue:`Continues "{title}" ({time})`,targetHintFork:`Forks a new session from "{title}"`,needsApproval:`Needs approval`,approvalTitle:`Tool "{tool}" asks for approval`,allowOnce:`Allow once`,reject:`Reject`,needsAnswer:`Needs your answer`,answerSubmit:`Submit answer`,answerOpen:`Answer in session`,pendingWaiting:`The session is blocked on your input; the task will not continue by itself`,pendingCountdown:`{time} left`,headerPending:`{n} awaiting you`,railPending:`{n} awaiting`,noTarget:`No session to continue`,attachAdd:`Attach`,attachRemove:`Remove attachment`,attachHint:`Paste a screenshot or drop files`,attachTooLarge:`"{name}" is {size}, over the {limit} per-image limit; compress it first`,attachFailed:`Could not read the attachment: {message}`,stepPrev:`Previous`,stepNext:`Next`,stepProgress:`{index} / {total}`,answerCustom:`Type your answer`,pendingElsewhere:`This session is answered on the "{title}" card`,attachmentsLabel:`{n} attachments`,taskSearch:`Search tasks…`,taskFilter:`Filter by status`,statusAll:`All statuses`,workspaceSearch:`Search workspaces…`,filedSearch:`Search filed tasks…`,searchEmptyTasks:`No task matches`,searchEmptyWorkspaces:`No workspace matches`,searchEmptyFiled:`No filed task matches`,restore:`Restore`,restoreHint:`Put this card back into the task feed`,restored:`Restored to the task feed`,modelPick:`Model`,modelDefault:`Default model`,modelHint:`Model this dispatch runs on; shows the session’s current model, and only a pick changes it`,modelSearch:`Search models…`,modelSearchEmpty:`No matching model`,modelHasEffort:`adjustable`,effortPick:`Reasoning effort`,effortProviderDefault:`Default`,effortProviderDefaultHint:`Leave it to the model's own default`,effortNeedsModel:`Pick a model before choosing reasoning effort`,effortUnavailable:`This model has no adjustable reasoning effort`,agentPick:`Agent mode`,agentDefault:`Default`,agentDefaultMeta:`Deployment default`,agentDefaultHint:`New sessions use the deployment default Agent mode`,agentFollowSession:`From session`,agentFollowHint:`Continue/fork keeps the session’s existing Agent mode`,agentEmpty:`No Agent presets are available`,pickerEsc:`Esc to close`,permissionPick:`Permission`,permissionUnavailable:`This deployment has no permission command available`,permissionUnknown:`Unknown permission preset "{name}"`,permissionFailed:`Could not switch the permission preset`,previewMissing:`This card predates attachment previews`,previewMissingHint:`Dispatch once more to preview screenshots`,jobsBadge:`Background jobs`,jobsTitle:`Background jobs: {running} running · {done} finished`,jobsPanelTitle:`Background jobs ({n})`,jobsEmpty:`No background jobs`,jobsRunning:`Running`,jobsStopping:`Stopping`,jobsDone:`Finished`,jobsKilled:`Stopped`,jobsFailed:`Failed`,jobsStop:`Stop`,jobsStopAll:`Stop all`,jobsStopAllHint:`Stop every running background job in this session`,jobsStopFailed:`Could not stop the background job: {message}`,jobsExpandOutput:`Output`,jobsCollapseOutput:`Hide output`,jobsNoOutput:`(no output yet)`,jobsElapsed:`Running for {time}`,filePreviewLoading:`Reading the file…`,filePreviewFailed:`Could not open this file: {message}`,filePreviewMore:`Load more`,filePreviewContent:`Content`,filePreviewDiff:`This turn`,filePreviewNoDiff:`This turn recorded no change to this file`,filePreviewUnknownWindow:`The log window does not reach this turn, so a change cannot be ruled out`,filePreviewDiffFailed:`Could not read this turn’s changes`,filePreviewDiffHint:`Switch to Content to see the file as it is now`,filePreviewDiffN:`This turn · {n}`,filePreviewTried:`Tried: {paths}`,filePreviewWorkspace:`Session workspace: {cwd}`,filePreviewBinary:`Binary file: it cannot be previewed here`,filePreviewTooLarge:`The file is too large; only its text is shown`,filePreviewLines:`{n} lines`,filePreviewClose:`Close preview`},k={en:O,zh:D,ja:O,es:O,fr:O,de:O,ru:O,pt:O};function A(){return`session-${ee()}`}function ee(){try{return crypto.randomUUID()}catch{return`t-${Date.now()}-${Math.random().toString(16).slice(2)}`}}function j(e){return new Promise(t=>{window.setTimeout(t,e)})}function M(e){if(e==null)return`unknown error`;if(typeof e==`string`)return e;let t=e.rpcError;return t&&typeof t.message==`string`?t.message:typeof e.message==`string`?e.message:String(e)}function te(e,t){let n=e.split(`
`).map(e=>e.trim()).find(e=>e.length>0)??e;return n.length>t?`${n.slice(0,t)}…`:n}function ne(e){let t=e?.title?.trim();return t!==void 0&&t.length>0?t:void 0}function N(e){let t=e?.projectionValues?.contextPressure;if(!t)return null;let n=typeof t.projectedTokens==`number`?t.projectedTokens:t.pressureTokens,r=t.contextWindow;return typeof n!=`number`||typeof r!=`number`||r<=0?null:{percent:Math.max(0,Math.min(100,Math.round(n/r*100))),used:n,window:r}}function P(e){return e>=80?`var(--dsw-alias-state-error-primary)`:e>=50?`var(--dsw-alias-state-warn-primary)`:`var(--dsw-alias-state-success-primary)`}function F(e,t){let n=Date.now()-e;return n<6e4?t(`timeJustNow`):n<36e5?t(`timeMinutes`,{n:Math.floor(n/6e4)}):n<864e5?t(`timeHours`,{n:Math.floor(n/36e5)}):t(`timeDays`,{n:Math.floor(n/864e5)})}function I(e){if(e===void 0)return``;let t=Math.max(0,Math.floor((Date.now()-e)/1e3));return t<60?`${t}s`:`${Math.floor(t/60)}m ${String(t%60).padStart(2,`0`)}s`}function L(e){return e.startedAt??e.createdAt}const re=[`image/png`,`image/jpeg`,`image/webp`,`image/gif`],R=20*1024*1024;async function ie(e){return await new Promise((t,n)=>{let r=new FileReader;r.onload=()=>{let e=typeof r.result==`string`?r.result:``,n=e.indexOf(`,`);t(n>=0?e.slice(n+1):``)},r.onerror=()=>{n(r.error??Error(`读取图片失败`))},r.readAsDataURL(e)})}function z(e){return!Number.isFinite(e)||e<=0?`0 B`:e<1024?`${e} B`:e<1024*1024?`${Math.round(e/1024)} KB`:`${(e/(1024*1024)).toFixed(1)} MB`}function B(e){let t=e?.projectionValues?.sessionListMetadata?.lastPromptAt;return typeof t==`number`&&t>0?t:e?.updatedAt??0}function V(e){let t=Math.max(0,Math.round(e/1e3));return`${Math.floor(t/60)}:${String(t%60).padStart(2,`0`)}`}function H(e,t){let n=e?.displayReason;if(n&&typeof n==`object`){try{let e=t?.locale?.resolveText?.(n);if(typeof e==`string`&&e.trim().length>0)return e}catch{}if(typeof n.en==`string`&&n.en.trim().length>0)return n.en}let r=e?.reason;return typeof r==`string`&&r.trim().length>0?r:void 0}function U(e){let t=e?.data?.message?.content;return Array.isArray(t)?t.filter(e=>e&&e.type===`text`&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim():``}function ae(e){let t=e?.data?.message?.content;return!Array.isArray(t)||t.some(e=>e&&e.type===`tool-call`)?``:U(e)}function oe(e,t){let n=e.slice(0,t),r=/^(\s*)\/([^\s/]*)$/.exec(n);if(r)return{kind:`/`,start:r[1].length,caret:t,query:r[2]};let i=/(^|[\s，。；：、])@"([^"]*)$/.exec(n);if(i)return{kind:`@`,start:t-i[2].length-2,caret:t,query:i[2],quoted:!0};let a=/(^|[\s，。；：、])@([^\s@，。；：、]*)$/.exec(n);if(a)return{kind:`@`,start:t-a[2].length-1,caret:t,query:a[2]};let o=/(^|[\s，。；：、])#([^\s#]*)$/.exec(n);return o?{kind:`#`,start:t-o[2].length-1,caret:t,query:o[2]}:null}function se(e){return e.replace(/(^|[\s，。；：、])@(?:"[^"\n]*"|[^\s@\n，。；：、]*)/gu,`$1`).replace(/[ \t]+([，。；：、])/gu,`$1`).replace(/[ \t]{2,}/gu,` `).replace(/^[ \t]+|[ \t]+$/gu,``)}function ce(e,t,n){let r=t===`directory`?`${e}/`:e;if(!/[\u0000-\u001f\u007f-\u009f"]/u.test(r))return n||/\s/u.test(r)?t===`directory`?`@"${r}`:`@"${r}"`:`@${r}`}function W(e,t){if(t.length===0)return 1;let n=e.toLowerCase(),r=t.toLowerCase(),i=0,a=-2,o=0;for(let e of r){let t=n.indexOf(e,i);if(t<0)return-1;o+=t===a+1?4:1,o+=Math.max(0,8-Math.floor(t/16)),a=t,i=t+1}return o}function le(e){let t=e.split(`
`).map(e=>e.trim()).filter(e=>e.length>0),n=t.find(e=>/^改动[:：]/.test(e));if(n)return n.replace(/^改动[:：]\s*/,``);let r=t.find(e=>/^交接[:：]/.test(e));return r?r.replace(/^交接[:：]\s*/,``):(t[0]??``).replace(/^#{1,6}\s*/,``).replace(/^[>*+-]\s*/,``)}const ue=[`path`,`file_path`,`filePath`,`target`,`file`],de=[`/usr`,`/opt`,`/Applications`,`/System`,`/bin`,`/sbin`,`/Library`,`/private`,`/etc`,`/var`,`/dev`,`/tmp`];function fe(e){for(let t of de)if(e===t||e.startsWith(`${t}/`))return!0;return/(^|\/)(node_modules|\.git)(\/|$)/.test(e)}function G(e,t){let n=e.trim();return n.length<=t?n:`${n.slice(0,Math.max(0,t-1)).trimEnd()}…`}function pe(e){let t=(e?.type===`user/message`?e?.data:e?.data?.message)?.content;return Array.isArray(t)?t.filter(e=>e&&e.type===`text`&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim():``}function me(e){let t=e,n=t.search(/完成后请在最后一条消息按以下格式汇报[：:]/);n>=0&&(t=t.slice(0,n));let r=t.indexOf(`【上一会话交接】`);if(r>=0){let e=t.indexOf(`任务：`,r);t=e>=0?`${t.slice(0,r)}${t.slice(e+3)}`:t.slice(0,r)}return t=t.replace(/【调度台(?:派单|追问)】/g,``).replace(/^工作区：.*$/gm,``).replace(/^任务：\s*$/gm,``).replace(/^请继续当前任务.*$/gm,``),t.replace(/\n{3,}/g,`

`).trim()}function he(e,t){let n=new Set,r=[],i=t.replace(/\/+$/,``);for(let t=e.length-1;t>=0;--t){let a=e[t];if(a?.type!==`tool/call`)continue;let o;try{o=JSON.parse(typeof a.data?.arguments==`string`?a.data.arguments:`{}`)}catch{continue}for(let e of ue){let t=o?.[e];if(typeof t!=`string`||t.length===0||!t.includes(`/`)||/^[a-z][a-z0-9+.-]*:\/\//i.test(t)||fe(t))continue;let a=i.length>0&&t.startsWith(`${i}/`)?t.slice(i.length+1):t;if(!n.has(a)&&(n.add(a),r.push(a),r.length>=20))return r}}return r}function ge(e){let t=[],n=[],r=[];for(let i of e.events){if(i?.type===`user/message`){let e=me(pe(i));if(e.length===0)continue;if(t.length===0){t.push(e);continue}if(n[n.length-1]===e)continue;n.push(e);continue}if(i?.type===`assistant/message`){let e=pe(i);e.length>0&&r.push(e)}}let i=n.slice(-4),a=r.slice(-2),o=he(e.events,e.workspacePath);if(t.length===0&&i.length===0&&a.length===0&&o.length===0)return``;let s=Math.max(500,e.budget),c=Math.max(120,Math.floor(s*.25)),l=Math.max(80,Math.floor(s*.2)),u=Math.max(200,Math.floor(s*.45)),d=i.length>0?Math.max(60,Math.min(180,Math.floor(l/i.length))):180,f=a.length>0?Math.max(120,Math.floor(u/a.length)):u,p=[`【交接开始｜来自会话「${e.title}」】`,`以下是从上一轮工作带过来的背景，不是本次要做的事。`,``,`来源：${e.workspaceTitle} · ${e.when} · sessionId=${e.sessionId}`];if(t.length>0&&p.push(`目标：${G(t[0],c)}`),i.length>0){p.push(`后续要求：`);for(let e of i)p.push(`- ${G(e,d)}`)}if(a.length>0&&(p.push(`最近进展：`),a.forEach((e,t)=>{t>0&&p.push(``),p.push(G(e,f))})),o.length>0){p.push(`动过的文件：`);for(let e of o)p.push(`- ${G(e,120)}`)}return e.partial&&p.push(`（这个会话更长，交接只覆盖最近一段）`),p.push(`【交接结束｜以下是本次任务】`),p.join(`
`)}function K(e){if(e.title.trim().length>0)return e.title;let t=e.path.split(`/`).filter(Boolean);return t[t.length-1]??e.path}function _e(e){let t=e.trim();return t.length>0?t.slice(0,1).toUpperCase():`·`}function ve(e,t){if(t.length===0||W(`${e.title} ${e.workspaceTitle} ${e.sessionTitle??``}`,t)>=0)return!0;let n=t.toLowerCase();return e.turns.some(e=>e.task.toLowerCase().includes(n))}function q(e){return e.turns[e.turns.length-1]}function ye(e){for(let t=e.turns.length-1;t>=0;--t){let n=e.turns[t];if(n!==void 0&&n.status!==`queued`)return n}}function be(e){return e.status===`running`||e.status===`needs-input`}function J(e,t){return t.status!==`queued`||t.startedAt===void 0||e.turns.some(e=>e!==t&&be(e))?!1:e.turns.find(e=>e.status===`queued`)===t}function Y(e,t){return t.status!==`queued`||J(e,t)}function xe(e){return e.turns.some(t=>Y(e,t))?e.turns.filter(t=>!Y(e,t)):[]}function Se(e){let t=e.turns.filter(t=>Y(e,t));return t.length===0?e.turns.slice():t}function Ce(e){return e.slice().sort((e,t)=>Number(be(t))-Number(be(e))||t.createdAt-e.createdAt)}function we(e,t){return J(e,t)?`running`:t.status}function X(e){let t=e.turns;return t.some(e=>e.status===`needs-input`)?`needs-input`:t.some(e=>e.status===`running`)||t.some(t=>J(e,t))?`running`:t.some(e=>e.status===`queued`)?`queued`:q(e)?.status??`done`}function Te(e){return e.turns.find(e=>e.status===`running`||e.status===`needs-input`)}function Z(e){return e.status===`queued`||e.status===`running`||e.status===`needs-input`}function Q(e){return e.turns.some(Z)}function $(e){return e.turns.some(e=>e.status===`queued`)}function Ee(e){Z(e)&&(e.status=`failed`,e.error=`这条记录缺少可核对的请求，旧版本没有收尾；会话可能已经结束，请重试`,e.endedAt??=Date.now())}function De(e){return e.promptSeq!==void 0||e.agentTurn!==void 0?!0:e.status===`running`||e.status===`needs-input`||e.status===`done`||e.status===`stopped`}function Oe(e){let t=`继续上一轮没做完的部分，从停下的地方接着做；已经完成的步骤不要重做。`,n=(e.error??``).replace(/\s+/gu,` `).trim();return n.length===0?t:`${t}上一轮中断的原因：${n.slice(0,160)}`}function ke(e){for(;e.turns.length>40;){let t=e.turns.findIndex(e=>!Z(e));if(t<0)return;e.turns.splice(t,1),e.turnsTrimmed=(e.turnsTrimmed??0)+1}}function Ae(e){return e.turns.some(e=>e.attachments?.some(e=>e.thumb!==void 0))?{...e,turns:e.turns.map(e=>{let t=e.attachments;return!t||!t.some(e=>e.thumb!==void 0)?e:{...e,attachments:t.map(({thumb:e,...t})=>t)}})}:e}function je(e){return!e||typeof e!=`object`||e.kind!==`image`&&e.kind!==`file`||typeof e.name!=`string`||typeof e.bytes!=`number`?null:{kind:e.kind,name:e.name,bytes:e.bytes,...typeof e.thumb==`string`?{thumb:e.thumb}:{}}}function Me(e,t){if(!e||typeof e!=`object`||typeof e.task!=`string`||typeof e.status!=`string`)return;let n=e.status===`queued`||e.status===`running`||e.status===`needs-input`||e.status===`done`||e.status===`failed`||e.status===`stopped`?e.status:`done`,r=[];if(Array.isArray(e.attachments))for(let t of e.attachments){let e=je(t);e&&r.push(e)}let i=Ne(e.steers),a=n!==`queued`&&n!==`running`&&n!==`needs-input`;return{id:typeof e.id==`string`&&e.id.length>0?e.id:`turn-${t+1}`,task:e.task,status:n,createdAt:typeof e.createdAt==`number`?e.createdAt:Date.now(),...r.length>0?{attachments:r}:{},...typeof e.startedAt==`number`?{startedAt:e.startedAt}:{},...typeof e.endedAt==`number`?{endedAt:e.endedAt}:{},...typeof e.report==`string`&&a?{report:e.report}:{},...typeof e.error==`string`?{error:e.error}:{},...typeof e.requestId==`string`?{requestId:e.requestId}:{},...typeof e.agentTurn==`number`?{agentTurn:e.agentTurn}:{},...typeof e.promptSeq==`number`?{promptSeq:e.promptSeq}:{},...typeof e.endReason==`string`?{endReason:e.endReason}:{},...e.steering===!0?{steering:!0}:{},...e.steerAtTurn===null||typeof e.steerAtTurn==`number`?{steerAtTurn:e.steerAtTurn}:{},...i===void 0?{}:{steers:i}}}function Ne(e){if(!Array.isArray(e))return;let t=[];for(let n of e)!n||typeof n.text!=`string`||n.text.length===0||t.push({text:n.text,at:typeof n.at==`number`?n.at:0});return t.length>0?t:void 0}function Pe(e){if(!e||typeof e.id!=`string`||typeof e.workspaceId!=`string`)return;let t=[];if(Array.isArray(e.turns))for(let[n,r]of e.turns.entries()){let e=Me(r,n);e&&t.push(e)}if(t.length===0&&typeof e.task==`string`&&typeof e.status==`string`){let n=Me({id:`${e.id}:1`,task:e.task,status:e.status,createdAt:e.createdAt,startedAt:e.startedAt,endedAt:e.endedAt,report:e.report,error:e.error,attachments:e.attachments},0);n&&(Ee(n),t.push(n))}if(t.length===0)return;let n=t[t.length-1],r=t[0],i=typeof e.sessionId==`string`&&e.sessionId.length>0?e.sessionId:void 0,a=typeof e.sessionTitle==`string`&&e.sessionTitle.length>0?e.sessionTitle:void 0;return{id:e.id,workspaceId:e.workspaceId,workspaceTitle:typeof e.workspaceTitle==`string`?e.workspaceTitle:``,title:typeof e.title==`string`&&e.title.length>0?e.title:te(r.task,72),mode:e.mode===`continue`||e.mode===`fork`?e.mode:`new`,createdAt:typeof e.createdAt==`number`?e.createdAt:r.createdAt,updatedAt:typeof e.updatedAt==`number`?e.updatedAt:n.createdAt,turns:t,...i===void 0?{}:{sessionId:i},...a===void 0?{}:{sessionTitle:a},...e.filed===!0?{filed:!0}:{},...typeof e.filedAt==`number`?{filedAt:e.filedAt}:{},...typeof e.agentPreset==`string`&&e.agentPreset.length>0?{agentPreset:e.agentPreset}:{},...typeof e.turnsTrimmed==`number`&&e.turnsTrimmed>0?{turnsTrimmed:e.turnsTrimmed}:{},...typeof e.pendingKey==`string`&&e.pendingKey.length>0?{pendingKey:e.pendingKey}:{}}}async function Fe(e){try{let t=await createImageBitmap(e),n=Math.min(1,480/Math.max(1,t.width)),r=document.createElement(`canvas`);r.width=Math.max(1,Math.round(t.width*n)),r.height=Math.max(1,Math.round(t.height*n));let i=r.getContext(`2d`);return i?(i.drawImage(t,0,0,r.width,r.height),t.close?.(),r.toDataURL(`image/jpeg`,.66)):void 0}catch{return}}var Ie=class{ctx;listeners=new Set;watches=new Map;queuePolls=new Map;inputPolls=new Map;activeTurn=new Map;foreignPrompt=new Map;agentTurns=new Map;snapshot={threads:[],unread:0,error:null,ready:!1,toast:null};threads=[];settings={...E};ui={workspaceCollapsed:!1,filedCollapsed:!1,selectedWorkspaceId:null};drafts=new Map;unread=0;lastError=null;errorTimer=null;toast=null;toastTimer=null;returnSessionId=void 0;saveTimer=null;lastSignature=``;pendingUnsubscribe=void 0;models=null;modelDefault=null;permissions=null;permissionDefault=``;agents=null;modelsLoaded=!1;permissionsLoaded=!1;agentsLoaded=!1;controlCtx=null;agentCtx=null;inputCtx=null;focus=null;focusNonce=0;draftSessions=new Map;draftCreating=new Map;disposed=!1;panelOpen=!1;constructor(e){this.ctx=e,this.load()}subscribe=e=>(this.listeners.add(e),()=>{this.listeners.delete(e)});getSnapshot=()=>this.snapshot;getSettings(){return this.settings}getUi(){return this.ui}setWorkspaceCollapsed(e){this.ui.workspaceCollapsed!==e&&(this.ui={...this.ui,workspaceCollapsed:e},this.emit(),this.save())}setFiledCollapsed(e){this.ui.filedCollapsed!==e&&(this.ui={...this.ui,filedCollapsed:e},this.emit(),this.save())}adoptSessionTitle(e,t){e.sessionTitle!==t&&(e.sessionTitle=t,this.emit(),this.save())}selectWorkspace(e){this.ui.selectedWorkspaceId!==e&&(this.ui={...this.ui,selectedWorkspaceId:e},this.emit(),this.save())}getThreads(){return this.threads}load(){try{let e=window.localStorage.getItem(S);if(e){let t=JSON.parse(e);if(t&&Array.isArray(t.threads)){let e=[];for(let n of t.threads){let t=Pe(n);t&&e.push(t)}this.threads=e.slice(0,160)}this.settings=this.normalizeSettings(t?.settings),this.ui=this.normalizeUi(t?.ui)}}catch{this.threads=[],this.settings={...E},this.ui={workspaceCollapsed:!1,filedCollapsed:!1,selectedWorkspaceId:null}}this.snapshot={threads:this.threads.slice(),unread:0,error:null,ready:!0,toast:null}}normalizeUi(e){return{workspaceCollapsed:e?.workspaceCollapsed===!0,filedCollapsed:e?.filedCollapsed===!0,selectedWorkspaceId:typeof e?.selectedWorkspaceId==`string`&&e.selectedWorkspaceId.length>0?e.selectedWorkspaceId:null}}normalizeSettings(e){let t={...E,...e??{}};delete t.reportFormat;let n=t;return n.defaultMode!==`new`&&n.defaultMode!==`continue`&&n.defaultMode!==`fork`&&(n.defaultMode=`new`),n.suggestNewAbove=Le(n.suggestNewAbove,50,95,75),n.maxHandoffChars=Le(n.maxHandoffChars,500,8e3,T),n}save(){this.saveTimer!==null&&window.clearTimeout(this.saveTimer),this.saveTimer=window.setTimeout(()=>{this.saveTimer=null;try{window.localStorage.setItem(S,JSON.stringify(this.ledgerPayload(!0)))}catch{try{window.localStorage.setItem(S,JSON.stringify(this.ledgerPayload(!1)))}catch{}}},250)}ledgerPayload(e){let t=e?this.threads.slice(0,160):this.threads.slice(0,160).map(Ae),n={v:4,threads:t,settings:this.settings,ui:this.ui};if(!e||JSON.stringify(n).length<=32e5)return n;let r=t.map((e,t)=>t<20?e:Ae(e));return{...n,threads:r}}emit(){let e=`${this.focus?.threadId??``}/${this.focus?.nonce??0}|${this.unread}|${this.lastError??``}|${this.toast?.id??``}|${this.returnSessionId??``}|${+!!this.ui.workspaceCollapsed}|${+!!this.ui.filedCollapsed}|${this.ui.selectedWorkspaceId??``}|${this.settings.defaultMode}|${this.settings.suggestNewAbove}|${this.settings.maxHandoffChars}|${this.models?.length??-1}|${this.modelDefault===null?``:`${this.modelDefault.provider}/${this.modelDefault.model}/${this.modelDefault.reasoningEffort??``}`}|${this.permissions?.length??-1}|${this.permissionDefault}|${this.agents?.length??-1}|${this.threads.map(e=>{let t=q(e);return`${e.id}:${e.turns.length}:${t?.status??``}:${e.pendingKey??``}:${+!!e.filed}:${e.updatedAt}:${t?.report?.length??0}:${t?.error?.length??0}:${e.turnsTrimmed??0}:${e.sessionTitle??``}`}).join(`;`)}`;if(e!==this.lastSignature){this.lastSignature=e,this.snapshot={threads:this.threads.slice(),unread:this.unread,error:this.lastError,ready:!0,toast:this.toast,...this.returnSessionId===void 0?{}:{returnSessionId:this.returnSessionId},...this.models===null?{}:{models:this.models},...this.modelDefault===null?{}:{modelDefault:this.modelDefault},...this.agents===null?{}:{agents:this.agents},...this.permissions===null?{}:{permissions:this.permissions},...this.permissionDefault.length===0?{}:{permissionDefault:this.permissionDefault},...this.focus===null?{}:{focus:this.focus}};for(let e of this.listeners)try{e()}catch{}}}setError(e){this.lastError=e,this.emit(),this.errorTimer!==null&&window.clearTimeout(this.errorTimer),this.errorTimer=window.setTimeout(()=>{this.errorTimer=null,this.lastError=null,this.emit()},6e3)}notify(e){this.toast={id:Date.now(),text:e},this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastTimer=null,this.toast=null,this.emit()},3200),this.emit()}openSessionFromBoard(e){try{this.ctx.uiWorkspace.openSession(e)}catch(e){this.setError(M(e));return}this.returnSessionId=e,this.emit()}layoutOf(){try{let e=this.ctx.layout;if(typeof e?.selectPanel==`function`)return e}catch{}try{return this.ctx.get?.(`layout`)}catch{return}}backToBoard(){let e=this.layoutOf();if(typeof e?.selectPanel!=`function`){this.setError(this.ctx.locale.bind(x)(`returnUnavailable`));return}try{e.selectPanel(b)}catch(e){this.setError(this.ctx.locale.bind(x)(`returnFailed`,{message:M(e)}));return}this.returnSessionId=void 0,this.emit()}enterBoard(){this.panelOpen=!0,this.markSeen(),this.returnSessionId!==void 0&&(this.returnSessionId=void 0,this.emit())}markSeen(){this.unread!==0&&(this.unread=0,this.emit())}updateSettings(e){this.settings=this.normalizeSettings({...this.settings,...e}),this.save(),this.emit()}resetSettings(){this.settings={...E},this.save(),this.emit()}start(){window.setTimeout(()=>{if(!this.disposed){try{this.ctx.sessions.refresh().catch(()=>void 0)}catch{}this.watchPendingInteractions(),this.loadModels(),this.loadPermissions(),this.loadAgents(),this.resumeAll()}},800)}watchPendingInteractions(){try{let e=this.ctx.uiSession?.sessionStatus;if(!e||typeof e.subscribe!=`function`)return;this.pendingUnsubscribe=e.subscribe(()=>this.reconcilePending()),this.reconcilePending()}catch{}}async loadModels(){if(!(this.disposed||this.modelsLoaded)){this.modelsLoaded=!0;try{let e=await this.call(()=>this.ctx.remote.session.modelCatalog()),t=[],n=e?.default;this.modelDefault=n!=null&&typeof n.provider==`string`&&typeof n.model==`string`?{provider:n.provider,model:n.model,...typeof n.reasoningEffort==`string`&&n.reasoningEffort.length>0?{reasoningEffort:n.reasoningEffort}:{}}:null;for(let n of e?.groups??[]){let e=String(n.id),r=String(n.name??n.id);for(let i of n.models??[]){let n=(i.reasoning?.efforts??[]).map(e=>({id:String(e.id),name:String(e.name??e.id)})),a=i.reasoning?.defaultEffort;t.push({value:`${e}/${i.id}`,name:String(i.name??i.id),provider:r,providerId:e,path:`${e}/${i.id}`,...n.length===0?{}:{efforts:n},...typeof a==`string`&&a.length>0?{defaultEffort:a}:{}})}}this.models=t,this.emit()}catch{this.models=null,this.modelDefault=null}}}async loadPermissions(){if(this.disposed||this.permissionsLoaded)return;let e=this.remoteOf(`permissionPresets`);if(!(!e||typeof e.catalog!=`function`)){this.permissionsLoaded=!0;try{let t=await this.call(()=>e.catalog());this.permissionDefault=typeof t?.defaultPreset==`string`?t.defaultPreset:``,this.permissions=(t?.options??[]).map(e=>({value:String(e.value),name:String(e.name??e.value),...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{}})).filter(e=>e.value.length>0),this.emit()}catch{this.permissions=null,this.permissionDefault=``,this.permissionsLoaded=!1}}}async loadAgents(){if(this.disposed||this.agentsLoaded)return;let e=this.remoteOf(`agentPresets`,this.agentCtx)??this.remoteOf(`agentPresets`);if(!(!e||typeof e.list!=`function`)){this.agentsLoaded=!0;try{let t=await this.call(()=>e.list()),n=Array.isArray(t?.presets)?t.presets:[];this.agents=n.filter(e=>e&&typeof e.id==`string`&&e.id.length>0&&e.broken===void 0).map(e=>({id:e.id,name:String(e.name??e.id),...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},...e.isDefault===!0?{isDefault:!0}:{}})),this.emit()}catch{this.agents=null,this.agentsLoaded=!1}}}refreshAgents(){this.disposed||(this.agentsLoaded=!1,this.loadAgents())}attachAgentRemotes(e){this.agentCtx=e,this.agents=null,this.agentsLoaded=!1,this.emit(),e!==null&&this.loadAgents()}attachControlRemotes(e){this.controlCtx=e,this.permissions=null,this.permissionDefault=``,this.permissionsLoaded=!1,this.emit(),e!==null&&(this.loadPermissions(),this.loadAgents())}attachInputRemotes(e){this.inputCtx=e}remoteOf(e,t=this.controlCtx){let n=t;if(n){try{let t=n.remote?.[e];if(t!=null)return t}catch{}try{return n.get?.(`remote.${e}`)}catch{return}}}getModels(){return this.models}ensureProjections(e){if(e&&this.sessionList().byId[e]?.projectionValues?.modelSelection===void 0)try{let t=this.ctx.sessions?.refreshProjections?.(e);t&&typeof t.catch==`function`&&t.catch(()=>void 0)}catch{}}ensureContext(e){if(e&&this.sessionList().byId[e]?.projectionValues?.contextPressure===void 0&&!this.contextRequested.has(e)){this.contextRequested.add(e);try{let t=this.ctx.sessions?.refreshProjections?.(e);t&&typeof t.catch==`function`&&t.catch(()=>{this.contextRequested.delete(e)})}catch{this.contextRequested.delete(e)}}}getPermissions(){return this.permissions}getAgents(){return this.agents}async applyControls(e,t){if(t){if(t.model.length>0){let n=t.model.indexOf(`/`);if(n>0){let r=t.model.slice(0,n),i=t.model.slice(n+1);await this.call(()=>this.ctx.remote.session.selectModel({sessionId:e,provider:r,model:i,...t.effort.length>0?{reasoningEffort:t.effort}:{}}))}}if(t.permission.length>0){let n=this.remoteOf(`commands`);if(!n||typeof n.execute!=`function`)throw Error(this.ctx.locale.bind(x)(`permissionUnavailable`));let r=await this.call(()=>n.execute(e,`/permission ${t.permission}`,[]));if(r==null)throw Error(this.ctx.locale.bind(x)(`permissionUnknown`,{name:t.permission}));let i=r.result??r;if(i&&i.kind===`error`)throw Error(String(i.text??this.ctx.locale.bind(x)(`permissionFailed`)))}}}sessionCwd(e){if(!e)return;let t=this.sessionList().byId[e];return typeof t?.cwd==`string`&&t.cwd.length>0?t.cwd:void 0}sessionRunning(e){if(!e)return!1;try{return(this.ctx.uiSession?.sessionStatus?.getSnapshot?.())?.get?.(e)?.running===!0}catch{return!1}}jobsOnce=null;contextRequested=new Set;diffCache=new Map;jobsService(){if(this.jobsOnce===null){let e;try{e=this.ctx.get?.(`jobs`)??void 0}catch{e=void 0}this.jobsOnce={service:e}}return this.jobsOnce.service}async stopJob(e,t){let n=this.jobsService();if(!(!n||typeof n.kill!=`function`))try{let r=await n.kill(e,t);if(r?.ok===!1)throw Error(r.error?.message??r.error?.code??`kill failed`)}catch(e){this.notify(this.ctx.locale.bind(x)(`jobsStopFailed`,{message:M(e)}))}}async stopJobs(e,t){for(let n of t)zt(n)&&await this.stopJob(e,String(n.id))}async workspaceFileStat(e,t,n){let r=this.remoteOf(`workspaceFiles`)??this.remoteOf(`workspaceFiles`,this.ctx);if(!r||typeof r.stat!=`function`)throw Error(`workspace-files-unavailable`);let i;for(let a of Qe(t,this.sessionCwd(e)))try{return await this.call(()=>r.stat(e,a,n))}catch(e){if(n?.aborted===!0)throw e;i=e}throw i}async workspaceFilePage(e,t,n,r){let i=this.remoteOf(`workspaceFiles`)??this.remoteOf(`workspaceFiles`,this.ctx);if(!i||typeof i.read!=`function`)throw Error(`workspace-files-unavailable`);let a;for(let o of Qe(t,this.sessionCwd(e)))try{return await this.call(()=>i.read(e,o,{offset:n},r))}catch(e){if(r?.aborted===!0)throw e;a=e}throw a}async turnDiffs(e,t,n){let r=`${e}:${t??`-`}:${n??`-`}`,i=this.diffCache.get(r);if(i!==void 0)return i;let{events:a,complete:o}=await this.readTurnEvents(e,n),s=new Map;for(let e of a){if(e?.type!==`tool/result`||t!==void 0&&e.data?.turn!==t)continue;let n=Array.isArray(e.data?.meta?.diffs)?e.data.meta.diffs:[];for(let e of n){let t=String(e?.path??``);if(typeof e?.newText!=`string`||t.length===0)continue;let n=s.get(t)??[];n.push({path:t,oldText:typeof e.oldText==`string`?e.oldText:null,newText:e.newText}),s.set(t,n)}}let c={files:s,complete:o};return this.diffCache.set(r,c),c}async readTurnEvents(e,t){let n=[],r;for(let i=0;i<12;i+=1){let i=await this.call(()=>this.ctx.remote.session.events({address:{kind:`session`,sessionId:e},...r===void 0?{}:{beforeSeq:r},maxMessages:120})),a=(Array.isArray(i?.records)?i.records:[]).map(e=>e?.event).filter(Boolean);if(a.length===0)return{events:n,complete:!0};n.unshift(...a);let o=a[0]?.seq;if(typeof o!=`number`||o<=0||t!==void 0&&o<=t||i?.hasMore!==!0)return{events:n,complete:!0};r=o}return{events:n,complete:!1}}pendingOf(e){if(e)try{return(this.ctx.uiSession?.sessionStatus?.getSnapshot?.())?.get?.(e)?.pendingInteraction}catch{return}}ownerOf(e){if(!e)return;let t=this.threads.filter(t=>t.sessionId===e);if(t.length===0)return;let n=t.filter(e=>Q(e)),r=n.length>0?n:t;return r.reduce((e,t)=>t.createdAt>e.createdAt?t:e,r[0])}pendingFor(e){if(!e.sessionId)return;let t=this.pendingOf(e.sessionId);if(t!==void 0&&(typeof t?.sessionId==`string`?t.sessionId:e.sessionId)===e.sessionId)return this.ownerOf(e.sessionId)?.id===e.id?t:void 0}pendingElsewhere(e){if(!e.sessionId||this.pendingOf(e.sessionId)===void 0||this.pendingFor(e)!==void 0)return!1;let t=this.ownerOf(e.sessionId);return t!==void 0&&t.id!==e.id&&this.pendingFor(t)!==void 0}reconcilePending(){if(this.disposed)return;let e=!1;for(let t of this.threads){if(!t.sessionId)continue;let n=this.pendingOf(t.sessionId),r=typeof n?.key==`string`?n.key:void 0,i=Te(t)??q(t);if(i===void 0)continue;let a=r!==void 0&&Z(i)&&this.ownerOf(t.sessionId)?.id===t.id;if(a&&t.pendingKey!==r){t.pendingKey=r,i.status!==`needs-input`&&(i.status=`needs-input`,t.updatedAt=Date.now()),this.panelOpen||(this.unread+=1),e=!0;continue}!a&&t.pendingKey!==void 0&&(t.pendingKey=void 0,e=!0,i.status===`needs-input`&&(i.status=`running`,i.startedAt??=i.createdAt,t.updatedAt=Date.now(),this.ensureTracking(t)))}e&&(this.emit(),this.save())}dispose(){if(this.disposed=!0,this.pendingUnsubscribe){try{this.pendingUnsubscribe()}catch{}this.pendingUnsubscribe=void 0}for(let e of this.watches.values())e.cancelled=!0,e.abort.abort();this.watches.clear();for(let e of this.queuePolls.values())window.clearTimeout(e);this.queuePolls.clear();for(let e of this.inputPolls.values())window.clearTimeout(e);this.inputPolls.clear(),this.saveTimer!==null&&window.clearTimeout(this.saveTimer),this.errorTimer!==null&&window.clearTimeout(this.errorTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.save()}resumeAll(){for(let e of this.threads){let t=e.turns.find(e=>e.status===`queued`&&e.requestId===void 0);if(t&&(t.status=`failed`,t.error=`上一轮没有完成派发；请重试`,t.endedAt=Date.now()),e.sessionId===void 0){for(let t of e.turns)Z(t)&&(t.status=`failed`,t.error=`上一轮没有完成派发；请重试`,t.endedAt=Date.now());continue}for(let t of e.turns)t.requestId===void 0&&t.agentTurn===void 0&&Ee(t);Q(e)&&this.ensureTracking(e),e.pendingKey!==void 0&&this.pollInput(e)}this.emit(),this.save()}workspace(e){if(e)return(this.ctx.workspaces.list.getSnapshot()?.items??[]).find(t=>t.workspaceId===e)}sessionList(){return this.ctx.sessions.list.getSnapshot()}inputSessions(){return this.inputCtx?.sessions??this.ctx.sessions}async ensureDraftSession(e){if(!e)return null;let t=this.draftSessions.get(e);if(t!==void 0){let n=this.sessionList().byId[t];if(n!==void 0&&n.blank)return t;this.draftSessions.delete(e)}let n=this.draftCreating.get(e);if(n!==void 0)return n;let r=(async()=>{try{let t=this.workspace(e),n=this.sessionList(),r=(t?.sessionIds??[]).map(e=>n.byId[e]).find(e=>e!==void 0&&e.blank);if(r!==void 0)return this.draftSessions.set(e,r.id),r.id;let i=await this.ctx.sessions.create({workspaceId:e});return this.draftSessions.set(e,i),i}catch{return null}finally{this.draftCreating.delete(e)}})();return this.draftCreating.set(e,r),r}async commandSessionId(e,t){return e?t||this.ensureDraftSession(e):null}draftSessionIdFor(e){let t=this.draftSessions.get(e);if(t!==void 0)return this.sessionList().byId[t]?.blank===!0?t:void 0}async loadFileReferences(e,t,n,r){if(!e||this.inputCtx===null)return[];let i=this.remoteOf(`fileReferences`,this.inputCtx);if(!i||typeof i.list!=`function`)return[];let a=await this.ensureDraftSession(e);if(!a)return[];let o=r??new AbortController().signal;try{return await this.inputSessions().using(a,{source:`dispatchBoard`,signal:o},async()=>{let e=await i.list(a,t,o);return!e||e.ok!==!0||!Array.isArray(e.value)?[]:e.value.filter(e=>e&&typeof e.path==`string`&&(e.kind===`file`||e.kind===`directory`)).slice(0,60).map(e=>({kind:`file`,path:e.path,fileKind:e.kind}))})}catch{return o.aborted||this.draftSessions.delete(e),[]}}async loadCommandsAndSkills(e,t,n){if(!e||this.inputCtx===null)return{commands:[],skills:[]};let r=await this.commandSessionId(e,t);if(!r)return{commands:[],skills:[]};let i=this.remoteOf(`commands`,this.inputCtx),a=this.remoteOf(`skills`,this.inputCtx),o=n??new AbortController().signal;try{return await this.inputSessions().using(r,{source:`dispatchBoard`,signal:o},async()=>{let[e,t]=await Promise.all([i&&typeof i.list==`function`?i.list(r).catch(()=>null):Promise.resolve(null),a&&typeof a.list==`function`?a.list({sessionId:r},o).catch(()=>null):Promise.resolve(null)]),n=e?.ok===!0&&Array.isArray(e.value)?e.value:[],s=t?.ok===!0&&Array.isArray(t.value?.skills)?t.value.skills:[];return{commands:n.filter(e=>e&&typeof e.name==`string`&&e.name.length>0).map(e=>({kind:`command`,name:e.name,...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},...typeof e.input?.hint==`string`&&e.input.hint.length>0?{hint:e.input.hint}:{},attachments:e.input?.attachments===!0})),skills:s.filter(e=>e&&typeof e.name==`string`&&e.name.length>0).map(e=>({kind:`skill`,name:e.name,...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},modelInvocable:e.modelInvocable!==!1}))}})}catch{return{commands:[],skills:[]}}}async executeCommand(e,t,n=[]){let r=this.remoteOf(`commands`,this.inputCtx)??this.remoteOf(`commands`);if(!r||typeof r.execute!=`function`)throw Error(this.ctx.locale.bind(x)(`commandUnavailable`));let i=await r.execute(e,t,n);if(i==null)throw Error(this.ctx.locale.bind(x)(`commandFailed`,{message:t}));let a=i.result??i;if(a&&a.kind===`error`)throw Error(String(a.text??this.ctx.locale.bind(x)(`commandFailed`,{message:t})));return a&&typeof a.text==`string`?a.text.trim():``}latestSessionId(e){let t=this.workspace(e),n=this.sessionList();return(t?.sessionIds??[]).map(e=>n.byId[e]).filter(e=>e!==void 0&&!e.blank).sort((e,t)=>t.updatedAt-e.updatedAt)[0]?.id}async readSessionEvents(e){let t=[],n,r=!0;for(let i=0;i<6;i+=1){let i=await this.call(()=>this.ctx.remote.session.events({address:{kind:`session`,sessionId:e},...n===void 0?{}:{beforeSeq:n},maxMessages:120})),a=(Array.isArray(i?.records)?i.records:[]).map(e=>e?.event).filter(Boolean);if(a.length===0)break;t.unshift(...a);let o=a[0]?.seq;if(typeof o!=`number`||o<=0){r=!1;break}if(i?.hasMore!==!0){r=!1;break}n=o}return{events:t,partial:r}}canFile(e){return!Q(e)}file(e){e.filed||!this.canFile(e)||(e.filed=!0,e.filedAt=Date.now(),e.updatedAt=Date.now(),this.clearDraft(`reply:${e.id}`),this.emit(),this.save())}restore(e){e.filed&&(e.filed=!1,e.filedAt=void 0,e.updatedAt=Date.now(),this.threads=[e,...this.threads.filter(t=>t.id!==e.id)],this.focusThread(e),this.emit(),this.save(),this.notify(this.ctx.locale.bind(x)(`restored`)))}async dispatch(e){let t=Date.now();if(e.mode===`continue`&&e.sessionId!==void 0){let t=this.cardForSession(e.sessionId);if(t)return this.appendTurn(t,e)}let n={id:ee(),workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,title:te(e.task,72),mode:e.mode,sessionId:e.mode===`new`?void 0:e.sessionId,...e.agentPreset===void 0||e.agentPreset.length===0?{}:{agentPreset:e.agentPreset},createdAt:t,updatedAt:t,turns:[this.createTurn(e.task,e)]};this.threads=[n,...this.threads].slice(0,160);let r=n.turns[0];return r!==void 0&&this.stampStart(n,r),this.focusThread(n,r===void 0?void 0:{turnId:r.id}),this.emit(),this.save(),await this.run(n,e),n}createTurn(e,t){let n=[];for(let e of t.attachments??[])n.push({kind:e.kind,name:e.name,bytes:e.bytes,...e.thumb===void 0?{}:{thumb:e.thumb}});return{id:ee(),task:e,status:`queued`,createdAt:Date.now(),...n.length>0?{attachments:n}:{}}}cardForSession(e){let t=this.threads.filter(t=>t.sessionId===e);if(t.length===0)return;let n=t.filter(e=>!e.filed),r=n.length>0?n:t,i=r.reduce((e,t)=>t.updatedAt>e.updatedAt?t:e,r[0]);return i.filed&&(i.filed=!1,i.filedAt=void 0),i}moveToTop(e,t){this.threads=[e,...this.threads.filter(t=>t.id!==e.id)],this.focusThread(e,t)}focusThread(e,t){this.focus={threadId:e.id,nonce:this.focusNonce+=1,...t?.turnId===void 0?{}:{turnId:t.turnId},...t?.queue===!0?{queue:!0}:{}}}focusTurnOf(e,t){return this.startsNext(e,t)?{turnId:t.id}:{queue:!0}}startsNext(e,t){return!e.turns.some(e=>e!==t&&(be(e)||e.status===`queued`))}stampStart(e,t){t.startedAt===void 0&&this.startsNext(e,t)&&(t.startedAt=Date.now())}async appendTurn(e,t){let n=this.createTurn(t.task,t);e.turns.push(n),ke(e),this.stampStart(e,n),e.updatedAt=Date.now(),this.moveToTop(e,this.focusTurnOf(e,n)),this.emit(),this.save();try{if(!e.sessionId)throw Error(`没有可用的会话`);await this.startTurn(e,n,t)}catch(t){throw this.failTurn(e,n,t),t}return e}async run(e,t){let n=q(e);if(n)try{let r=e.sessionId;if(t.mode===`new`){let e=A(),n=t.reuseSessionId??e;try{r=await this.ctx.sessions.create({workspaceId:t.workspaceId,sessionId:n,...t.agentPreset===void 0||t.agentPreset.length===0?{}:{agentPreset:t.agentPreset}})}catch(n){if(t.reuseSessionId===void 0)throw n;this.draftSessions.delete(t.workspaceId),r=await this.ctx.sessions.create({workspaceId:t.workspaceId,sessionId:e,...t.agentPreset===void 0||t.agentPreset.length===0?{}:{agentPreset:t.agentPreset}})}t.reuseSessionId!==void 0&&this.draftSessions.delete(t.workspaceId)}else if(t.mode===`fork`){if(r||=this.latestSessionId(t.workspaceId),!r)throw Error(`没有可用的会话`);r=await this.ctx.sessions.fork({sessionId:r})}else if(!r&&(r=this.latestSessionId(t.workspaceId),!r))throw Error(`没有可用的会话`);if(!r)throw Error(`没有可用的会话`);if(this.disposed)return;e.sessionId=r,e.sessionTitle=ne(this.sessionList().byId[r])??e.sessionTitle,e.updatedAt=Date.now(),this.emit(),this.save(),await this.startTurn(e,n,t)}catch(t){throw this.failTurn(e,n,t),t}}async startTurn(e,t,n){let r=e.sessionId;if(!r)throw Error(`没有可用的会话`);await this.applyControls(r,n.controls);let i=this.composeDispatch({task:n.task,handoff:n.handoff}),a=await this.promptContent(r,i,n.attachments),o=ee(),s=this.startsNext(e,t)&&!this.sessionRunning(r);t.requestId=o,t.status=`queued`,t.report=void 0,t.error=void 0,t.startedAt=s?t.startedAt??Date.now():void 0,t.endedAt=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),await this.call(()=>this.ctx.remote.session.prompt({sessionId:r,requestId:o,mode:`queue`,content:a})),e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e)}composeDispatch(e){return e.handoff?[e.handoff.text,``,e.task].join(`
`):e.task}async promptContent(e,t,n){let r=[{type:`text`,text:t}];for(let t of n??[]){if(t.kind===`image`&&typeof t.data==`string`&&t.data.length>0){r.push({type:`image`,mediaType:t.mediaType??`image/png`,data:t.data,...t.name.length>0?{name:t.name}:{}});continue}if(!t.blob)throw Error(`附件「${t.name}」没有内容`);let n=this.ctx.get?.(`fileUpload`);if(!n||typeof n.upload!=`function`)throw Error(`当前 DSH 版本不支持文件附件；图片仍可直接发送`);let i=await this.call(()=>n.upload(e,t.blob,t.name));if(i?.receiptId===void 0)throw Error(`附件「${t.name}」上传失败`);r.push({type:`file`,receiptId:i.receiptId})}return r}async reply(e,t,n,r){let i=t.trim();if(!e.sessionId){this.setError(`这条记录还没有会话`);return}if(i.length===0&&(n??[]).length===0)return;r!==void 0&&await this.applyControls(e.sessionId,r);let a=this.createTurn(i.length===0?`请看附件。`:i,{attachments:n});e.turns.push(a),ke(e),this.stampStart(e,a),e.updatedAt=Date.now(),this.moveToTop(e,this.focusTurnOf(e,a)),this.emit(),this.save();try{await this.startTurn(e,a,{task:a.task,attachments:n})}catch(t){this.failTurn(e,a,t)}}async answerApproval(e,t,n){await this.settlePending(e,()=>t.answer(n))}async answerQuestion(e,t,n){await this.settlePending(e,()=>t.answer({answers:n}))}async settlePending(e,t){try{await t()}catch(e){this.setError(M(e));return}e.pendingKey=void 0;let n=Te(e)??q(e);n&&(n.status=`running`,n.startedAt??=n.createdAt),e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e)}stop(e){let t=Te(e),n=t!==void 0;t&&(t.status=`stopped`,t.endedAt=Date.now()),e.pendingKey=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.dropQueuedTurns(e),n&&e.sessionId&&this.ctx.remote.session.cancel({sessionId:e.sessionId}).catch(()=>void 0)}cancelQueuedTurn(e,t){t.status===`queued`&&this.dropTurns(e,[t])}async steerQueuedTurn(e,t){let n=e.sessionId;if(t.status!==`queued`||t.steering===!0||n===void 0)return;if(Te(e)===void 0){this.notify(this.ctx.locale.bind(x)(`steerUnavailable`));return}let r=(await this.readQueue(n))?.find(e=>t.requestId!==void 0&&e.rpcId===t.requestId);if(r===void 0){this.notify(this.ctx.locale.bind(x)(`steerGone`));return}t.steering=!0,t.steerAtTurn=this.agentTurns.get(e.id)??null,e.updatedAt=Date.now(),this.emit(),this.save();try{await this.call(()=>this.ctx.remote.session.updateQueue({sessionId:n,itemId:r.id,action:{kind:`steer`}}))}catch{e.turns.includes(t)&&(t.steering=!1,t.steerAtTurn=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.notify(this.ctx.locale.bind(x)(`steerUnavailable`)));return}}async dropQueuedTurns(e){await this.dropTurns(e,e.turns.filter(e=>e.status===`queued`))}async dropTurns(e,t){if(t.length===0){Q(e)||this.releaseTracking(e);return}let n=e.sessionId===void 0?null:await this.readQueue(e.sessionId),r=new Set;for(let i of t){let t=n?.find(e=>i.requestId!==void 0&&e.rpcId===i.requestId);if(t!==void 0&&e.sessionId!==void 0)try{await this.call(()=>this.ctx.remote.session.updateQueue({sessionId:e.sessionId,itemId:t.id,action:{kind:`remove`}})),r.add(i);continue}catch(e){i.error=M(e)}i.status=`stopped`,i.endedAt=Date.now()}if(r.size>0){let t=e.turns.filter(e=>!r.has(e));if(t.length===0){this.remove(e);return}e.turns=t}e.updatedAt=Date.now(),this.emit(),this.save(),Q(e)||this.releaseTracking(e)}async readQueue(e){try{let t=await this.call(()=>this.ctx.remote.session.state({sessionId:e}));return Array.isArray(t?.queue)?t.queue:null}catch{return null}}retry(e){let t=ye(e);if(t){if(!e.sessionId){let n=e.mode,r={workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:t.task,mode:n,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset}};this.remove(e),this.dispatch(r).catch(()=>void 0);return}if(De(t)){let n=this.createTurn(Oe(t),{});n.resumeOf=t.id,e.turns.push(n),ke(e),this.stampStart(e,n),e.updatedAt=Date.now(),this.moveToTop(e,{turnId:n.id}),this.emit(),this.save(),this.startTurn(e,n,{task:n.task}).catch(t=>this.failTurn(e,n,t));return}(t.attachments?.length??0)>0&&this.notify(this.ctx.locale.bind(x)(`retryAttachmentsLost`)),t.status=`queued`,t.report=void 0,t.error=void 0,t.requestId=void 0,t.agentTurn=void 0,t.startedAt=void 0,t.endedAt=void 0,e.pendingKey=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.startTurn(e,t,{task:t.task}).catch(n=>this.failTurn(e,t,n))}}remove(e){this.releaseTracking(e);let t=this.inputPolls.get(e.id);t!==void 0&&window.clearTimeout(t),this.inputPolls.delete(e.id),this.clearDraft(`reply:${e.id}`),this.threads=this.threads.filter(t=>t.id!==e.id),this.emit(),this.save()}draftOf(e){return this.drafts.get(e)}saveDraft(e,t){this.drafts.set(e,{...t,attachments:[...t.attachments]})}clearDraft(e){this.drafts.delete(e)}async call(e){let t=await e();if(t&&t.ok===!1){let e=t.error;throw Error(e?.message??e?.code??`remote call failed`)}return t&&t.ok===!0?t.value:t}ensureTracking(e){if(!(this.disposed||e.sessionId===void 0)){if(!Q(e)){this.releaseTracking(e);return}this.watches.has(e.id)||this.followEvents(e).catch(()=>void 0),this.ensureQueuePoll(e)}}releaseTracking(e){let t=this.watches.get(e.id);t&&(t.cancelled=!0,t.abort.abort()),this.watches.delete(e.id);let n=this.queuePolls.get(e.id);n!==void 0&&window.clearTimeout(n),this.queuePolls.delete(e.id),this.activeTurn.delete(e.id),this.foreignPrompt.delete(e.id),this.agentTurns.delete(e.id)}async followEvents(e){let t=e.sessionId;if(!t)return;let n={cancelled:!1,abort:new AbortController};this.watches.set(e.id,n);let r=0;try{for(;!this.disposed&&!n.cancelled;){let i=!1;try{let r=this.ctx.remote.session.follow({address:{kind:`session`,sessionId:t},activate:!0,maxMessages:500,turnWindow:{minMessages:1,minTurns:4}},n.abort.signal);for await(let t of r){if(this.disposed||n.cancelled)return;if(t?.type===`snapshot`){let n=Array.isArray(t.records)?t.records:[];for(let t of n)this.consumeTurnEvent(e,t?.event);continue}t?.type===`event`&&this.consumeTurnEvent(e,t.event)}i=!0}catch(e){if(this.disposed||n.cancelled)return;if(r+=1,r>3)throw e}if(i||await j(500*r),!Q(e))return;if(r+=1,r>3)throw Error(`会话事件流已断开`);await j(500*r)}}catch(t){!n.cancelled&&!this.disposed&&this.markStreamFailed(e,t)}finally{this.watches.get(e.id)===n&&this.watches.delete(e.id)}}consumeTurnEvent(e,t){if(!(!t||typeof t.type!=`string`)){if(t.type===`turn/start`){let n=t.data?.turn;typeof n==`number`&&this.agentTurns.set(e.id,n);return}if(t.type===`user/message`){let n=t.data?.source,r=n?.rpcId,i=typeof r==`string`?e.turns.find(e=>e.requestId===r&&e.steering===!0):void 0;if(i!==void 0&&i.steerAtTurn===(this.agentTurns.get(e.id)??null)){let n=Te(e);if(n!==void 0&&n!==i){n.steers=[...n.steers??[],{text:i.task,at:typeof t.time==`number`?t.time:Date.now()}],e.turns=e.turns.filter(e=>e!==i),e.updatedAt=Date.now(),this.emit(),this.save();return}}let a=typeof r==`string`?e.turns.find(e=>e.requestId===r):void 0;if(!a){n?.kind===`user`&&(this.activeTurn.set(e.id,null),typeof t.seq==`number`&&this.foreignPrompt.set(e.id,t.seq));return}if(!Z(a))return;a.steering===!0&&(a.steering=!1,a.steerAtTurn=void 0),this.activeTurn.set(e.id,a.id),typeof t.seq==`number`&&(a.promptSeq=t.seq),a.status=`running`,a.startedAt??=typeof t.time==`number`?t.time:Date.now();let o=this.agentTurns.get(e.id);typeof o==`number`&&(a.agentTurn=o),e.updatedAt=Date.now(),this.emit(),this.save();return}if(t.type===`assistant/message`){let n=ae(t);if(n.length===0)return;let r=this.turnOfEvent(e,t);if(!r||!Z(r))return;r.report=n,e.updatedAt=Date.now(),this.emit(),this.save();return}if(t.type===`turn/end`){let n=this.turnOfEvent(e,t);if(!n||!Z(n))return;this.finishTurn(e,n,t)}}}turnOfEvent(e,t){let n=this.activeTurn.get(e.id);if(n){let t=e.turns.find(e=>e.id===n);if(t)return t}let r=t.data?.turn;if(typeof r==`number`){let t=e.turns.find(e=>e.agentTurn===r&&Z(e));if(t)return t}let i=typeof t.seq==`number`?t.seq:void 0;if(i===void 0)return;let a=typeof t.time==`number`?t.time:void 0,o=this.foreignPrompt.get(e.id),s=e.turns.filter(e=>!Z(e)||e.requestId===void 0||e.status===`queued`||a!==void 0&&a<L(e)?!1:e.promptSeq===void 0?o===void 0:e.promptSeq<i&&(o===void 0||e.promptSeq>o));return s.length===1?s[0]:void 0}finishTurn(e,t,n){let r=n.data?.reason,i=typeof r?.kind==`string`?r.kind:`completed`;if(t.endReason=i,t.endedAt=typeof n.time==`number`?n.time:Date.now(),i===`aborted`)t.status=`stopped`;else if(i===`error`){t.status=`failed`;let e=r?.error?.message;t.error=typeof e==`string`&&e.length>0?e:this.ctx.locale.bind(x)(`turnFailed`)}else t.status=`done`,(t.report===void 0||t.report.length===0)&&(t.report=this.ctx.locale.bind(x)(`noOutput`));t.status!==`stopped`&&!this.panelOpen&&(this.unread+=1),this.activeTurn.delete(e.id),e.updatedAt=Date.now(),this.emit(),this.save(),Q(e)?this.ensureQueuePoll(e):this.releaseTracking(e)}markStreamFailed(e,t){let n=e.turns.find(e=>e.status===`running`||e.status===`needs-input`)??q(e);!n||!Z(n)||(n.status=`failed`,n.error=M(t),n.endedAt=Date.now(),e.updatedAt=Date.now(),this.emit(),this.save())}failTurn(e,t,n){t&&(t.status=`failed`,t.error=M(n),t.endedAt=Date.now(),e.updatedAt=Date.now(),this.panelOpen||(this.unread+=1),this.emit(),this.save(),Q(e)||this.releaseTracking(e))}ensureQueuePoll(e){if(this.disposed||this.queuePolls.has(e.id))return;let t=e.sessionId;if(!t||!$(e))return;let n=async()=>{if(this.queuePolls.delete(e.id),this.disposed)return;if(!$(e)){Q(e)||this.releaseTracking(e);return}let r;try{r=await this.call(()=>this.ctx.remote.session.state({sessionId:t}))}catch{}if(r!==void 0){if((Array.isArray(r.queue)?r.queue:null)===null){for(let t of e.turns)t.status===`queued`&&(t.status=`stopped`,t.error=this.ctx.locale.bind(x)(`queueLost`),t.endedAt=Date.now());e.updatedAt=Date.now()}this.emit(),this.save()}$(e)?this.queuePolls.set(e.id,window.setTimeout(n,C)):Q(e)||this.releaseTracking(e)};this.queuePolls.set(e.id,window.setTimeout(n,C))}pollInput(e){if(this.disposed||this.inputPolls.has(e.id))return;let t=Date.now(),n=async()=>{if(this.inputPolls.delete(e.id),this.disposed)return;let r=e.turns.find(e=>e.status===`needs-input`);if(!r||Date.now()-t>1800*1e3)return;if(this.pendingOf(e.sessionId)!==void 0){let t=window.setTimeout(n,5e3);this.inputPolls.set(e.id,t);return}try{if((await this.call(()=>this.ctx.remote.session.state({sessionId:e.sessionId})))?.running){r.status=`running`,r.startedAt??=r.createdAt,e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e);return}}catch{}let i=window.setTimeout(n,5e3);this.inputPolls.set(e.id,i)};this.inputPolls.set(e.id,window.setTimeout(n,4e3))}redispatch(e,t){let n=ye(e)?.task??e.title;this.dispatch({workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:n,mode:t,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset}}).catch(()=>void 0)}async handoffNew(e){let t=this.ctx.locale.bind(x),n=e.sessionId;if(!n)return;let r=this.sessionList().byId[n],i;try{let a=await this.readSessionEvents(n);i=ge({sessionId:n,title:r?.displayTitle??e.sessionTitle??e.title,workspaceTitle:e.workspaceTitle,when:F(B(r),t),events:a.events,workspacePath:this.workspace(e.workspaceId)?.path??``,budget:this.getSettings().maxHandoffChars,partial:a.partial})}catch(e){this.notify(t(`handoffFailedHint`,{message:M(e)}));return}if(i.length===0){this.notify(t(`handoffEmptySession`));return}let a=r?.projectionValues?.modelSelection,o=a?.next??a?.lastUsed??null;this.dispatch({workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:ye(e)?.task??e.title,mode:`new`,handoff:{text:i},...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset},controls:{model:o===null?``:`${o.provider}/${o.model}`,effort:o?.reasoningEffort??``,permission:gt(this.sessionList(),n)??``}}).catch(()=>void 0)}};function Le(e,t,n,r){let i=typeof e==`number`?e:Number(e);return Number.isFinite(i)?Math.min(n,Math.max(t,Math.round(i))):r}const Re=`
.db-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13.5px;
  line-height: 1.55;
}
.db-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-title { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.db-sub { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 12.5px; }
.db-head-actions { display: flex; gap: 8px; }
.db-zone { flex: none; padding: 0 28px; }
.db-zone + .db-zone { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-zone-head { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 9px 0 7px; }
.db-zone-head .db-control { flex: none; }
.db-zone-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-zone-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-zone-toggle:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-zone-title { font-size: 13px; font-weight: 500; white-space: nowrap; }
.db-zone-glyph { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); }
.db-zone-head.is-static { cursor: default; }
.db-zone-static {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
}
.db-zone-count {
  flex: none;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
}
.db-zone-note { min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Search and filter controls sit at the right edge of every zone header, so
   the three sections read as one column of the same header. */
.db-search {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  width: 188px;
  padding: 2px 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  transition: border-color .16s ease, width .18s ease;
}
.db-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-search svg { flex: none; opacity: .8; }
.db-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
}
.db-search input::placeholder { color: var(--dsw-alias-label-tertiary); }
.db-search button {
  flex: none;
  padding: 0 1px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
.db-search button:hover { color: var(--dsw-alias-label-primary); }
.db-chevron { display: block; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform .22s ease; }
.db-chevron.is-collapsed { transform: rotate(-90deg); }
.db-zone-body { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .26s cubic-bezier(.2,.7,.3,1), opacity .18s ease; }
.db-zone.is-collapsed .db-zone-body { grid-template-rows: 0fr; opacity: 0; }
.db-zone-inner { min-height: 0; overflow: hidden; }
.db-ws-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 8px; max-height: 176px; overflow: auto; padding: 0 0 11px; }
.db-ws-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease, box-shadow .16s ease;
}
.db-ws-card:hover { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-ws-card.is-selected { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
/* A workspace with a running task carries a red ring that travels around the
   card edge; the ring lives on a masked pseudo-element so the card's own
   border, radius, and hover/selected colors stay untouched. */
@property --db-ring-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}
.db-ws-card.is-busy { position: relative; overflow: hidden; }
.db-ws-card.is-busy::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 1.5px;
  border-radius: inherit;
  background: conic-gradient(
    from var(--db-ring-angle),
    transparent 0turn,
    transparent 0.56turn,
    var(--dsw-alias-state-error-primary) 0.7turn,
    #ffe3e3 0.82turn,
    var(--dsw-alias-state-error-primary) 0.9turn,
    transparent 0.97turn
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  animation: db-ring-spin 2.6s linear infinite;
  pointer-events: none;
}
@keyframes db-ring-spin { to { --db-ring-angle: 360deg; } }
@media (prefers-reduced-motion: reduce) {
  .db-ws-card.is-busy::after { animation: none; background: var(--dsw-alias-state-error-primary); opacity: .55; }
  /* A pulse the eye cannot track still marks the destination: one steady ring. */
  .db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
    animation: none;
    outline-color: var(--dsw-alias-state-business-primary);
  }
}
.db-ws-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-ws-avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  font-weight: 600;
}
.db-ws-card.is-selected .db-ws-avatar { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-ws-name { min-width: 0; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-live { display: inline-flex; align-items: center; gap: 3px; flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.db-ws-check { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 11px; font-weight: 700; }
.db-ws-path { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-foot { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-ws-wait { color: var(--dsw-alias-state-warn-label); }
.db-ws-empty { padding: 0 0 11px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-folders .db-zone-inner { padding-bottom: 1px; }
.db-folder-row { display: flex; gap: 8px; padding: 0 0 10px; overflow-x: auto; }
.db-folder {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  max-width: 250px;
  padding: 6px 10px 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease;
  animation: db-folder-in .26s cubic-bezier(.2,.7,.3,1) both;
}
.db-folder:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); transform: translateY(-1px); }
.db-folder-main { display: flex; flex-direction: column; min-width: 0; }
.db-folder-name { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-folder-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; white-space: nowrap; }
.db-folder-count {
  flex: none;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
  animation: db-pop .3s cubic-bezier(.2,.7,.3,1);
}
@keyframes db-folder-in { from { opacity: 0; transform: translateY(4px) scale(.98) } to { opacity: 1; transform: none } }
@keyframes db-pop { 0% { transform: scale(.7) } 60% { transform: scale(1.12) } 100% { transform: scale(1) } }
/* The task list is the panel's only scrolling region, so its header is a
   sibling of that region instead of its first row: the title, counts, search,
   and filter stay put while the cards move. */
.db-feedzone {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.db-feedzone > .db-zone-head { flex: none; padding: 9px 28px 7px; }
.db-feed {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 10px 28px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.db-error {
  margin-bottom: 4px;
  padding: 8px 12px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
}
.db-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 13px 16px 12px;
  transition: opacity .18s ease, transform .18s ease;
}
.db-card.is-filing { animation: db-file-away .26s cubic-bezier(.4,0,.6,1) forwards; pointer-events: none; }
@keyframes db-file-away { to { opacity: 0; transform: translateY(-10px) scale(.97) } }
/* The card or turn the panel just scrolled to pulses three times. It paints as
   an outline so a running or waiting turn keeps the border colour its status
   owns, and adds no layout of its own. */
@keyframes db-focus-flash {
  0%, 100% { outline-color: transparent; }
  50% { outline-color: var(--dsw-alias-state-business-primary); }
}
.db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
  outline: 2px solid transparent;
  outline-offset: 1px;
  animation: db-focus-flash .42s ease-in-out 3;
}
.db-file-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-file-btn:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); color: var(--dsw-alias-label-primary); }
.db-file-btn:disabled { opacity: .5; cursor: default; }
/* The head stays one line: context, status, time, and 收纳 keep their place,
   and a long title gives up width (ellipsis) before anything wraps. */
.db-card-head { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
/* The head names the work with the Session's own title, so a card and the
   Session it reports on never read as two different tasks. Shrink factor 1000:
   the title stack gives up nearly all of the width before the workspace tag
   starts truncating. */
.db-card-titles { display: flex; flex-direction: column; gap: 1px; flex: 0 1000 auto; min-width: 0; }
.db-card-title { color: var(--dsw-alias-state-business-primary); font-weight: 600; font-size: 14px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The title is the way into its Session: a plain-looking heading that clicks
   through to the same place the 打开会话 action does. */
.db-card-title.is-link {
  border: 0;
  padding: 0;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.db-card-title.is-link:hover { text-decoration: underline; text-underline-offset: 2px; }
.db-card-title.is-link:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; border-radius: 3px; }
.db-card-ask { color: var(--dsw-alias-label-tertiary); font-size: 11.5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-badge {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.db-badge:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
/* Narrow-panel fallback: only after the title collapses does the workspace tag
   give up its own width. */
.db-badge.is-workspace {
  flex: 0 1 auto;
  min-width: 0;
  border-color: transparent;
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  font-weight: 600;
}
.db-badge.is-workspace:hover { background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-state-business-tertiary)); }
/* File viewer: the folder dialog's chrome, sized for code, diffs, and media. */
.db-modal-icon.is-file { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-state-business-primary); }
.db-view { width: min(1000px, 100%); height: min(78vh, 780px); }
.db-view-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
}
.db-view-tab {
  padding: 2px 9px;
  border: 0;
  border-radius: calc(var(--dsw-radius-sm) - 1px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-view-tab:hover { color: var(--dsw-alias-label-primary); }
.db-view-tab.is-active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-soft); }
.db-view-body { flex: 1; min-height: 0; overflow: auto; background: var(--dsw-alias-bg-base); }
.db-view-note { padding: 18px 16px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-view-media { display: block; margin: 0 auto; }
.db-view-body img.db-view-media { max-width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-body video.db-view-media { width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-code { margin: 0 !important; border: 0 !important; border-radius: 0 !important; min-height: 100%; }
.db-view-hint { display: block; margin-top: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-view-note strong { font-weight: 600; color: var(--dsw-alias-label-secondary); }
/* The turn's own change: one block per recorded hunk, +/- rows aligned like the
   native diff card, and the reader lands on the first changed line. */
.db-diff {
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.55;
}
.db-diff-hunk + .db-diff-hunk { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-diff-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-diff-head span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-diff-rows { padding: 2px 0; }
.db-diff-row { display: flex; gap: 8px; padding: 0 10px; white-space: pre-wrap; word-break: break-word; }
.db-diff-mark { flex: none; width: 9px; text-align: center; color: var(--dsw-alias-label-tertiary); user-select: none; }
.db-diff-text { flex: 1; min-width: 0; }
.db-diff-row.is-same .db-diff-text { color: var(--dsw-alias-label-secondary); }
.db-diff-row.is-add { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); }
.db-diff-row.is-del { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
.db-diff-row.is-add .db-diff-mark { color: var(--dsw-alias-state-success-primary); }
.db-diff-row.is-del .db-diff-mark { color: var(--dsw-alias-state-error-primary); }

/* Background-job badge: the header tally's dot grammar, sized for the card
   head beside the context meter. */
.db-jobs-wrap { display: inline-flex; flex: none; }
.db-jobs {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.db-jobs:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-jobs.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-jobs-count { display: inline-flex; align-items: center; gap: 4px; line-height: 1; }
.db-jobs-pop { width: min(420px, calc(100vw - 24px)); }
.db-jobs-pop-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 4px; }
.db-jobs-pop-title { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.db-jobs-stop-all {
  flex: none;
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-jobs-stop-all:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-jobs-list { margin: 0; padding: 0; list-style: none; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-job { padding: 6px 8px; border-top: 1px solid var(--dsw-alias-border-l1); }
.db-job:first-child { border-top: 0; }
.db-job-head { display: flex; align-items: center; gap: 6px; }
.db-job-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--dsw-alias-label-primary); }
.db-job-status { flex: none; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-stop {
  flex: none;
  padding: 0 6px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-job-stop:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-job-meta { display: flex; align-items: center; gap: 8px; margin-top: 2px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-progress { font-variant-numeric: tabular-nums; }
.db-job-toggle { padding: 0; border: 0; background: none; color: var(--dsw-alias-state-business-primary); font: inherit; font-size: 10.5px; cursor: pointer; }
.db-job-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-job-out {
  margin: 6px 0 0;
  max-height: 160px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-stop-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-stop-btn:hover { background: var(--dsw-alias-state-error-tertiary, transparent); }
.db-file-btn.is-locked {
  border-style: dashed;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.72;
}
.db-spacer { flex: 1; }
.db-status { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); flex: none; }
.db-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
.db-dot.is-running { background: var(--dsw-alias-state-business-primary); animation: db-pulse 1.4s ease-in-out infinite; }
.db-dot.is-warn { background: var(--dsw-alias-state-warn-primary); }
.db-dot.is-ok { background: var(--dsw-alias-state-success-primary); }
.db-dot.is-error { background: var(--dsw-alias-state-error-primary); }
@keyframes db-pulse { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.db-ctx {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  flex: none;
}
.db-ctx-mini { flex: none; width: 34px; height: 3px; border-radius: 2px; background: var(--dsw-alias-border-l2); overflow: hidden; }
.db-ctxfill { display: block; height: 100%; border-radius: 2px; }
.db-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px; flex: none; }
.db-task {
  margin-top: 8px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
}
.db-task.is-clamped { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.db-task-toggle {
  align-self: flex-start;
  margin-top: 2px;
  border: none;
  background: none;
  padding: 0;
  text-align: left;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
/* One card holds its turns; only the latest shows until the card is expanded. */
.db-turns { display: flex; flex-direction: column; gap: 8px; min-width: 0; margin-top: 10px; }
/* Each turn is its own surface, so a card reads as a stack of rounds. */
.db-turn {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 10px 12px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-shadow-lv1);
}
.db-turn[data-status="running"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-business-primary);
}
.db-turn[data-status="needs-input"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-warn-primary);
}
.db-turn[data-status="failed"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l2));
}
.db-turn-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.db-turn-no { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-turn-tag { flex: none; padding: 0 5px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 15px; }
.db-turn-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
.db-turn-status { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary); }
/* The ask above this line, the answer below it. */
.db-turn-answer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
}
.db-turn-answer > .db-progress { margin-top: 0; }
.db-queue {
  margin-top: 10px;
  padding: 8px 10px 7px;
  border: 1px dashed var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
}
.db-queue-head { display: flex; align-items: baseline; gap: 8px; font-size: 11.5px; }
.db-queue-title { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-queue-hint { color: var(--dsw-alias-label-tertiary); }
.db-queue-list { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.db-queue-row { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; }
.db-queue-no {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.db-queue-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.db-queue-attach { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-queue-steer {
  flex: none;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-queue-steer:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
.db-queue-steering { flex: none; font-size: 11px; color: var(--dsw-alias-state-business-primary); }
.db-steers { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.db-steer {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  padding-left: 8px;
  border-left: 2px solid var(--dsw-alias-state-business-primary);
}
.db-steer-tag { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 10.5px; }
.db-steer-text { min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; white-space: pre-wrap; word-break: break-word; }
.db-queue-cancel {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-queue-cancel:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turn-answer > .db-report { margin-top: 0; padding-top: 0; border-top: 0; }
.db-turn-note { margin-top: 6px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.db-turns-toggle {
  align-self: flex-start;
  margin-top: 9px;
  padding: 0;
  border: none;
  background: none;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-turns-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-turns-note { margin-top: 6px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-progress {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.db-progress .db-spinner {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: db-spin .9s linear infinite;
}
@keyframes db-spin { to { transform: rotate(360deg) } }
.db-report {
  margin-top: 10px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
  padding-top: 9px;
}
.db-report-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-report-head:hover { color: var(--dsw-alias-label-primary); }
.db-report-head strong { color: var(--dsw-alias-state-business-primary); font-weight: 600; }
.db-report-head .db-chevron { margin-left: auto; }
.db-report-wrap { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .22s cubic-bezier(.2,.7,.3,1), opacity .16s ease; }
.db-report.is-collapsed .db-report-wrap { grid-template-rows: 0fr; opacity: 0; }
.db-report-inner { min-height: 0; overflow: hidden; }
.db-report-body { margin-top: 6px; font-size: 13px; color: var(--dsw-alias-label-primary); }
/* The native Markdown sheet is tuned for a full conversation column; shorten
   its block rhythm so a card reply keeps the board's density. */
.db-report-md > div { font-size: 13px; line-height: 1.6; }
.db-report-md :is(p, ul, ol, blockquote, pre) { margin: 6px 0; }
.db-report-md :is(ul, ol) { padding-left: 18px; }
.db-report-md :is(h1, h2, h3, h4, h5, h6) { margin: 10px 0 6px; font-size: 14px; line-height: 1.4; }
.db-report-md hr { margin: 10px 0; }
.db-report-md .md-code-block { margin: 6px 0; }
.db-report-md :is(th, td) { padding: 6px 8px; }
.db-prose { white-space: pre-wrap; word-break: break-word; }
.db-prose + .db-prose { margin-top: 6px; }
.db-code {
  margin: 8px 0;
  padding: 9px 11px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
}
.db-error-text {
  margin-top: 9px;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-actions { display: flex; align-items: center; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
/* Card actions are real buttons: an outline pill reads as clickable where bare
   text on the card background reads as a label. Text color stays the secondary
   ink the card already uses. */
.db-actions .db-btn {
  gap: 5px;
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 18px;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-actions .db-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-primary);
}
.db-actions .db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-actions .db-btn.is-quiet:hover { color: var(--dsw-alias-label-primary); }
.db-actions .db-btn.is-primary {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-actions .db-btn.is-primary:hover { color: #fff; }
.db-actions .db-btn.is-danger:hover {
  border-color: var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l4));
  background: var(--dsw-alias-state-error-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-error-primary);
}
/* Fork confirmation: a small bubble pinned to the fork button. It is portaled
   to <body> because the feed clips anything positioned past a card's edge, and
   it carries an arrow so it stays attached to the button it belongs to. */
.db-fork-wrap { display: inline-flex; }
.db-actions .db-btn.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-confirm {
  position: fixed;
  z-index: 60;
  box-sizing: border-box;
  width: 272px;
  max-width: calc(100vw - 24px);
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  /* A solid surface, not the translucent menu fill the pickers use: this bubble
     is small and carries a warning, so text behind it must not read through. */
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.55;
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-confirm-arrow {
  position: absolute;
  width: 9px;
  height: 9px;
  background: var(--dsw-alias-bg-layer-1);
  transform: rotate(45deg);
}
.db-confirm.is-above .db-confirm-arrow {
  bottom: -5px;
  border-right: 1px solid var(--dsw-alias-border-l2);
  border-bottom: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm.is-below .db-confirm-arrow {
  top: -5px;
  border-top: 1px solid var(--dsw-alias-border-l2);
  border-left: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm-text { display: flex; flex-direction: column; gap: 3px; }
.db-confirm-warn { color: var(--dsw-alias-state-error-primary); font-weight: 600; }
.db-confirm-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 10px; }
.db-confirm-btn {
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-confirm-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-confirm-btn.is-primary { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-confirm-btn.is-danger { border-color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-state-error-primary); color: #fff; }
.db-confirm-btn.is-go { border-color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-state-success-primary); color: #fff; font-weight: 500; }
.db-confirm-btn.is-primary:hover { background: var(--dsw-alias-state-business-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-danger:hover { background: var(--dsw-alias-state-error-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-go:hover { background: var(--dsw-alias-state-success-primary); color: #fff; filter: brightness(1.06); }
.db-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.db-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-btn:disabled { opacity: .45; cursor: default; }
.db-btn.is-primary {
  background: var(--dsw-alias-state-business-primary);
  border-color: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-btn.is-primary:hover { filter: brightness(1.05); color: #fff; }
.db-btn.is-danger:hover { color: var(--dsw-alias-state-error-primary); }
.db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-reply { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.db-ta {
  width: 100%;
  box-sizing: border-box;
  resize: none;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: 7px 10px;
  outline: none;
}
.db-ta:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-wrap { position: relative; flex: none; }
.db-toast {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  z-index: 25;
  max-width: min(560px, calc(100% - 40px));
  padding: 7px 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, 0.16));
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
  animation: db-toast-in .2s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-toast-in {
  from { opacity: 0; transform: translate(-50%, 8px) }
  to { opacity: 1; transform: translate(-50%, 0) }
}
.db-toast { transform: translateX(-50%); }
/* The return control rides the composer card's own box: the same side clearance
   and dock inset the input card uses, so the pill lines up with the card's inner
   axis instead of sitting flush against the column edge. */
.db-return-dock {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: calc(100% - 2 * var(--dsh-composer-side-clearance, 16px) - 2 * var(--dsh-composer-dock-inset, 8px));
  max-width: calc(var(--dsh-composer-card-max-width, 952px) - 2 * var(--dsh-composer-dock-inset, 8px));
  margin: 0 auto;
  padding: 0 0 4px;
}
.db-return-error {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
}
.db-return-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 11px 4px 7px;
  border: 1px solid var(--dsw-alias-state-business-primary);
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .24);
}
.db-return-btn:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  filter: brightness(1.08);
}
.db-composer { border-top: 1px solid var(--dsw-alias-border-l1); padding: 11px 28px 16px; background: var(--dsw-alias-bg-base); }
.db-composer-box {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 8px 11px 6px;
}
.db-composer-box:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 7px; }
.db-target { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; max-width: 100%; margin-bottom: 4px; font-size: 11.5px; }
.db-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  padding: 1px 4px 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-target-chip.is-session { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
.db-target-chip button {
  flex: none;
  border: none;
  background: none;
  padding: 0 2px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1.1;
  opacity: .55;
}
.db-target-chip button:hover { opacity: 1; }
.db-target-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-session { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-wrap { position: relative; display: inline-flex; }
.db-composer-ta {
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
  max-height: 180px;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: 2px 0;
}
.db-composer-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
/* Attach circle: the Session composer's own control — 28px, selector fill,
   primary glyph — so the row opens the way the composer above it does. */
.db-add {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-specific-selector);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.db-add:hover { background: var(--dsw-alias-interactive-bg-hover-solid, var(--dsw-alias-bg-overlay)); }
.db-controls { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
.db-control {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 300px;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease;
}
.db-control.is-disabled { cursor: default; }
.db-control:hover { border-color: var(--dsw-alias-border-l3); }
.db-control:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-control svg { flex: none; opacity: .8; }
.db-control-label { flex: none; color: var(--dsw-alias-label-tertiary); }
/* The value is a real button so the popup has one keyboard anchor; it is the
   trigger for the picker, never a native <select>. */
.db-control-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 176px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  outline: none;
  cursor: pointer;
}
.db-control.is-wide .db-control-btn { max-width: 236px; }
.db-control-btn:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-control-btn:disabled .db-control-caret { opacity: .4; }
.db-control-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-control-caret { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 9px; line-height: 1; }
/* Picker popup: fixed and portaled to <body>, because the composer's own box
   clips anything absolutely positioned past its edge. Its height is capped so
   one long catalog scrolls inside the card instead of running off screen. */
.db-popup {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  min-width: 240px;
  max-width: min(360px, calc(100vw - 24px));
  max-height: min(400px, calc(100vh - 24px));
  padding: 4px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-popup.is-wide { width: min(380px, calc(100vw - 24px)); }
@keyframes db-popup-in { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
.db-popup-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 2px 2px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-popup-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-popup-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-popup-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-popup-list { min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-popup-group {
  padding: 6px 8px 3px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: .02em;
}
.db-popup-empty { padding: 10px 8px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; text-align: center; }
.db-popup-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 4px 7px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-popup-row:hover:not(:disabled), .db-popup-row:focus-visible, .db-popup-row.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-popup-row:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-popup-check { flex: none; width: 12px; color: var(--dsw-alias-state-business-primary); font-size: 11px; }
.db-popup-main { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 1px; }
.db-popup-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-popup-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-popup-meta { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-popup-hint { flex: none; padding: 4px 8px 2px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-modes { display: inline-flex; padding: 2px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); }
.db-mode {
  padding: 2px 9px;
  border: none;
  border-radius: var(--dsw-radius-xs, 3px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-mode.is-active { background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); }
.db-hint { flex: 1; min-width: 120px; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-hint.is-warn { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
.db-mention {
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  width: 320px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-mention-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-mention-item.is-active, .db-mention-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-mention-empty { padding: 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-mention-foot { padding: 5px 8px 2px; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 10.5px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 3px; }
.db-mention-crumb { position: sticky; top: -4px; z-index: 1; display: flex; align-items: center; gap: 5px; padding: 4px 8px; margin-bottom: 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-mention-up { display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.db-mention-up:hover { color: var(--dsw-alias-label-primary); }
.db-mention-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.db-mention-section {
  padding: 5px 8px 3px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 10px;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.db-mention-item.is-session { align-items: flex-start; }
.db-mention-main { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.db-mention-title { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-meta { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-mention-ctx { color: var(--dsw-alias-label-secondary); }
.db-mention-glyph { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 14px; color: var(--dsw-alias-label-tertiary); }
.db-mention-glyph.is-slash { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 600; }
.db-mention-item.is-command .db-mention-title,
.db-mention-item.is-skill .db-mention-title { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
.db-mention-hint { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px; border-radius: 3px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-tertiary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
.db-mention-tag { flex: none; padding: 0 4px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 3px; color: var(--dsw-alias-label-tertiary); font-size: 9.5px; }
.db-picker {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  width: 380px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-picker-target {
  display: flex;
  flex-direction: column;
  left: 0;
  right: auto;
  width: 420px;
  max-width: calc(100vw - 32px);
  max-height: 380px;
  padding: 0;
  overflow: hidden;
}
.db-picker-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 6px 6px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-picker-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-picker-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-picker-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-picker-note {
  flex: none;
  padding: 0 10px 4px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-picker-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 4px 4px;
}
.db-picker-more {
  flex: none;
  margin: 0 6px 6px;
  padding: 5px 8px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-picker-more:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-target-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 320px;
  padding: 3px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-target-btn:hover { border-color: var(--dsw-alias-border-l3); }
/* Handoff rides the target row: a pill next to the workspace chip, sized and
   padded like it, so "which session this comes from" reads in one line. */
.db-handoff-wrap { position: relative; display: inline-flex; min-width: 0; max-width: 100%; }
.db-handoff-chip {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 300px;
  padding: 1px 4px 1px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
.db-handoff-chip:hover { color: var(--dsw-alias-label-primary); }
.db-handoff-chip.is-off { border: 1px dashed var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-tertiary); }
.db-handoff-chip.is-off:hover { border-color: var(--dsw-alias-border-l3); color: var(--dsw-alias-label-secondary); }
.db-handoff-chip.is-error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.db-handoff-chip.is-busy { opacity: .75; }
.db-handoff-chip svg { flex: none; }
.db-handoff-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 260px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-handoff-x {
  flex: none;
  padding: 0 2px 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  opacity: .55;
  cursor: pointer;
}
.db-handoff-x:hover { opacity: 1; color: var(--dsw-alias-state-error-primary); }
.db-handoff-act {
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  opacity: .6;
  cursor: pointer;
}
.db-handoff-act:hover { opacity: 1; color: var(--dsw-alias-label-primary); }
.db-handoff-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-handoff-menu { left: 0; right: auto; width: 380px; max-height: 360px; }
.db-handoff-preview { width: min(720px, 100%); max-height: min(84vh, 760px); }
.db-handoff-preview-text {
  flex: 1;
  min-height: 320px;
  margin: 0;
  padding: 12px 16px;
  border: 0;
  outline: 0;
  resize: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.db-handoff-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-handoff-item:hover, .db-handoff-item.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-handoff-item.is-active .db-mention-title { color: var(--dsw-alias-state-business-primary); }
.db-target-btn-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.db-target-btn-meta { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-caret { color: var(--dsw-alias-label-tertiary); font-size: 9px; flex: none; }
.db-badge.is-quiet { color: var(--dsw-alias-label-tertiary); border-color: var(--dsw-alias-border-l1); max-width: 200px; }
.db-pending {
  margin-top: 9px;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-state-warn-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-warn-tertiary, var(--dsw-alias-bg-base));
}
.db-pending-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); font-size: 11.5px; font-weight: 600; }
.db-pending-head .db-spacer { flex: 1; }
.db-pending-count { font-weight: 500; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-pending-title { margin-top: 5px; font-size: 12.5px; color: var(--dsw-alias-label-primary); word-break: break-word; }
.db-pending-text { margin-top: 3px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; word-break: break-word; }
.db-pending-note { margin-top: 5px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-pending-q + .db-pending-q { margin-top: 9px; }
.db-pending-detail {
  margin-top: 5px;
  max-height: 180px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  white-space: pre-wrap;
}
.db-pending-detail.is-clamped { max-height: 78px; overflow: hidden; }
.db-pending-actions { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.db-pending.is-quiet { background: transparent; border-style: dashed; }
.db-q { margin-top: 4px; }
.db-q-head { display: flex; align-items: center; gap: 8px; min-height: 18px; }
.db-q-progress { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 500; white-space: nowrap; word-spacing: -2px; }
.db-q-header { color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-q-question { margin-top: 4px; font-size: 13px; color: var(--dsw-alias-label-primary); white-space: pre-wrap; word-break: break-word; }
.db-q-detail {
  margin-top: 6px;
  max-height: 200px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
}
.db-q-detail.is-clamped { max-height: 84px; overflow: hidden; }
.db-q-options { display: flex; flex-direction: column; gap: 1px; margin-top: 7px; }
.db-q-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px 10px 8px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-q-option:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-option.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-index {
  display: grid;
  place-items: center;
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
}
.db-q-option.is-active .db-q-index { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-q-label { flex: 1; min-width: 0; word-break: break-word; }
.db-q-desc { display: block; margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; white-space: pre-wrap; }
.db-q-custom {
  width: 100%;
  box-sizing: border-box;
  margin-top: 7px;
  padding: 7px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.db-q-custom:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-q-pager { display: flex; align-items: center; gap: 6px; margin-top: 9px; }
/* Quoted excerpts travel above the box they belong to: the chip is the shell's
   own, so a quote made on a card is removed the same way it is inside a Session. */
.db-quote-rail { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 6px; margin: 0 0 6px; }
.db-quote-fallback {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 2px 4px 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}
.db-quote-fallback-text { max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-quote-fallback-x {
  flex: none;
  width: 15px;
  height: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  line-height: 1;
  cursor: pointer;
}
.db-quote-fallback-x:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
/* The pill is fixed to the viewport and portaled to <body>: a card clips its own
   box, so an in-flow button would be cut at the card edge. */
.db-quote-pill-wrap { position: fixed; z-index: 60; display: inline-flex; pointer-events: auto; }
.db-quote-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .18));
}
.db-quote-pill:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }
.db-quote-pill:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-attach-rail { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 6px; }
.db-attach {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 240px;
  padding: 3px 6px 3px 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.db-attach-thumb { width: 24px; height: 24px; object-fit: cover; border-radius: var(--dsw-radius-xs, 3px); flex: none; }
.db-attach-glyph { flex: none; opacity: .7; margin: 0 2px; }
.db-attach-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-attach-size { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-attach-remove {
  flex: none;
  padding: 0 2px;
  border: none;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-attach-remove:hover { color: var(--dsw-alias-state-error-primary); }
.db-attach-btn { padding: 4px 7px; }
.db-attach-summary { display: flex; align-items: center; gap: 6px; margin-top: 7px; flex-wrap: wrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-attach-label { flex: none; }
.db-attach-summary .db-attach-name { max-width: 160px; }
.db-attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 180px;
  padding: 1px 6px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: default;
}
.db-attach-chip.is-image { cursor: zoom-in; }
.db-attach-chip:hover { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-attach-chip .db-attach-name { max-width: 140px; }
.db-preview {
  position: fixed;
  z-index: 70;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 340px;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0, 0, 0, .2));
  pointer-events: none;
  animation: db-preview-in .14s ease both;
}
@keyframes db-preview-in { from { opacity: 0; transform: translateY(3px) } to { opacity: 1; transform: none } }
.db-preview.is-above { translate: 0 -100%; }
.db-preview img {
  display: block;
  max-width: 324px;
  max-height: 220px;
  border-radius: var(--dsw-radius-xs, 3px);
  object-fit: contain;
  background: var(--dsw-alias-bg-base);
}
.db-preview-meta { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-preview.is-empty { max-width: 260px; gap: 5px; padding: 9px 11px; }
.db-preview-note { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.55; }
.db-preview-meta .db-preview-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); }
.db-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--dsw-alias-label-tertiary);
  text-align: center;
  padding: 40px 20px;
}
.db-empty strong { color: var(--dsw-alias-label-secondary); font-size: 14px; font-weight: 600; }
.db-empty.is-inline { padding: 22px 0; gap: 2px; font-size: 12px; }
/* Live counts in the task header: a status dot and its number per bucket, so the
   header answers "is anything running" without a second panel. */
.db-tally { display: inline-flex; align-items: center; gap: 9px; flex: none; }
.db-tally-item { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.db-tally-value { line-height: 1; }
.db-settings {
  position: absolute;
  top: 58px;
  right: 28px;
  width: 396px;
  max-height: calc(100% - 88px);
  overflow: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0,0,0,.18));
  z-index: 40;
  animation: db-settings-in .18s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-settings-in {
  from { opacity: 0; transform: translateY(-6px) scale(.99) }
  to { opacity: 1; transform: none }
}
.db-settings-head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px 11px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-settings-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
}
.db-settings-titles { display: flex; flex-direction: column; min-width: 0; }
.db-settings-titles strong { font-size: 13px; font-weight: 500; }
.db-settings-titles span { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-settings-close {
  flex: none;
  width: 24px;
  height: 24px;
  margin-left: auto;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.db-settings-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-settings-body { display: flex; flex-direction: column; gap: 13px; padding: 13px 14px 14px; }
.db-settings-note { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
.db-field { display: flex; flex-direction: column; gap: 6px; }
.db-field-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 500; }
.db-field-label small { margin-left: 5px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; font-weight: 400; }
.db-field input[type=number], .db-field select, .db-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 1.6;
  outline: none;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.db-field select { cursor: pointer; }
.db-field input[type=number]:hover, .db-field select:hover, .db-field textarea:hover { border-color: var(--dsw-alias-border-l3); }
.db-field input[type=number]:focus, .db-field select:focus, .db-field textarea:focus {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px var(--dsw-alias-state-business-tertiary, transparent);
}
.db-field textarea {
  min-height: 108px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.65;
}
.db-seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-base);
  align-self: flex-start;
}
.db-seg button {
  padding: 3px 13px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.db-seg button:hover { color: var(--dsw-alias-label-primary); }
.db-seg button.is-active { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-settings-foot {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-icon { display: inline-flex; align-items: center; justify-content: center; position: relative; }
.db-icon-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 2px var(--dsw-alias-bg-base);
}
.db-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 32px;
  background: var(--dsw-alias-bg-mask-3, rgba(0, 0, 0, 0.42));
  animation: db-mask-in .18s ease both;
}
.db-modal-mask.is-closing { animation: db-mask-out .16s ease both; }
.db-modal {
  display: flex;
  flex-direction: column;
  width: min(860px, 100%);
  max-height: min(78vh, 720px);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
  overflow: hidden;
  animation: db-dialog-in .2s cubic-bezier(.2,.7,.3,1) both;
}
.db-modal-mask.is-closing .db-modal { animation: db-dialog-out .16s ease both; }
.db-modal-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-modal-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-primary);
}
.db-modal-titles { display: flex; flex-direction: column; min-width: 0; }
.db-modal-titles strong { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-modal-titles span { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-modal-close {
  flex: none;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.db-modal-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-modal-search {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 16px 0;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-modal-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-modal-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; }
.db-modal-search button { border: 0; background: none; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 14px; line-height: 1; padding: 0 2px; cursor: pointer; }
.db-modal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 8px;
  min-height: 120px;
  padding: 12px 16px;
  overflow: auto;
}
.db-modal-empty { grid-column: 1 / -1; padding: 40px 0; text-align: center; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-thumb {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  transition: border-color .15s ease, transform .15s ease, box-shadow .15s ease;
}
.db-thumb:hover { border-color: var(--dsw-alias-state-business-primary); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-thumb-open {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-thumb-open:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-thumb-restore {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  line-height: 16px;
  cursor: pointer;
  transition: border-color .15s ease, background .15s ease, color .15s ease;
}
.db-thumb-restore:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
}
.db-thumb-top { padding-right: 56px; display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-thumb-title { font-size: 12.5px; font-weight: 500; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-thumb-snippet { color: var(--dsw-alias-label-tertiary); font-size: 11px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-modal-foot { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-tertiary); font-size: 11px; }
@keyframes db-mask-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes db-mask-out { from { opacity: 1 } to { opacity: 0 } }
@keyframes db-dialog-in { from { opacity: 0; transform: translateY(10px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes db-dialog-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(6px) scale(.99) } }
@media (max-width: 1180px) {
  .db-zone-note { display: none; }
}
@media (max-width: 860px) {
  .db-zone, .db-folders { padding-left: 16px; padding-right: 16px; }
  .db-head, .db-feed, .db-composer, .db-feedzone > .db-zone-head { padding-left: 16px; padding-right: 16px; }
  .db-search { width: 132px; }
  .db-tally { display: none; }
  .db-settings { right: 16px; width: calc(100% - 32px); }
  .db-modal-mask { padding: 12px; }
  .db-modal { max-height: 86vh; }
  .db-modal-grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
}
`;function ze(){if(typeof document>`u`)return;let e=document.querySelector(`style[data-dsh-plugin="dsh-dispatch-board"]`);if(e){e.textContent!==Re&&(e.textContent=Re);return}let t=document.createElement(`style`);t.dataset.dshPlugin=`dsh-dispatch-board`,t.textContent=Re,document.head.appendChild(t)}function Be(e,t){switch(e){case`queued`:return t(`queued`);case`running`:return t(`running`);case`needs-input`:return t(`needsInput`);case`done`:return t(`done`);case`failed`:return t(`failed`);case`stopped`:return t(`stopped`)}}function Ve(e){switch(e){case`running`:return`is-running`;case`needs-input`:return`is-warn`;case`done`:return`is-ok`;case`failed`:return`is-error`;default:return``}}const He=(()=>{try{return require("@deepseek-ai/dsh-client-ui-primitives")}catch{return null}})(),Ue=He?.MarkdownText??null,We=He?.MarkdownDelegateProvider??null,Ge=He?.CodeBlock??null,Ke=He?.languageForPath??null;function qe(e){let t=He?.formatQuoteText;return typeof t==`function`?t(e):e.replace(/\r\n?/gu,`
`).split(`
`).map(e=>`> ${e}`).join(`
`)}function Je(e,t){let n=t.trim();if(e.length===0)return n;let r=e.map(e=>qe(e.text)).join(`

`);return n.length===0?r:`${r}\n\n${n}`}function Ye(e){let t;try{t=decodeURIComponent(e.split(/[?#]/u)[0]??``)}catch{return}let n=document.baseURI;if(!(!/^https?:/u.test(n)&&!n.startsWith(`dsh-app://app/`)||!t.startsWith(`/`)&&!/^[A-Za-z]:[/\\]/u.test(t)||/^[/\\]{2}/u.test(t)||/[\u0000-\u001f\u007f]/u.test(t)))return new URL(`api/file?path=${encodeURIComponent(t)}`,n).href}const Xe={resolve:Ye};function Ze(e){return{code:{copyLabel:e(`mdCopy`),copiedLabel:e(`mdCopied`),toolbarLabels:{codeLabel:e(`mdCode`),wrapLabel:e(`mdWrap`),unwrapLabel:e(`mdUnwrap`)}},footnotes:e(`mdFootnotes`)}}function Qe(e,t){let n=[],r=e=>{e.length>0&&!n.includes(e)&&n.push(e)};r(e);let i=e;try{i=decodeURIComponent(e)}catch{i=e}r(i);let a=i.replace(/[.,;:)\]}]+$/u,``);r(a);for(let t of[e,i,a])r(t.replace(/^\.?\/+/u,``));let o=t?.replace(/[/\\]+$/u,``).split(/[/\\]/u).pop();if(o!==void 0&&o.length>0)for(let e of[...n])r(e.replace(RegExp(`^(?:\\./)?${o.replace(/[.*+?^${}()|[\]\\]/gu,`\\$&`)}/`,`u`),``));return n}function $e(e,t){let n=e=>e.replace(/\\/gu,`/`).replace(/^\.?\/+/u,``),r=n(e),i=n(t);return r.length===0||i.length===0?!1:r===i?!0:r.endsWith(`/${i}`)||i.endsWith(`/${r}`)}const et=/^(?![A-Za-z][A-Za-z0-9+.-]*:\/\/)(?![~{}$*<>|])(?!-)[^\s`\\]*(?:[\\/][^\\s`\\/]+)+\.[A-Za-z0-9]{1,8}(?::\d+(?::\d+)?)?$/u;function tt(e){let t=e.trim();if(t.length===0||!et.test(t))return;let n=/^(.*?):(\d+)(?::\d+)?$/u.exec(t);return n===null?{path:t}:{path:n[1],...Number(n[2])>0?{line:Number(n[2])}:{}}}function nt({text:e,t,onOpenFile:n}){let r=p(()=>Ze(t),[t]),i=d((e,t)=>{n?.(e,t?.line)},[n]),a=p(()=>n===void 0?void 0:{resolve:e=>{let t=tt(e);if(t!==void 0)return{open:()=>n(t.path,t.line),label:e,title:e}}},[n]);if(Ue!==null){let t=(0,u.jsx)(Ue,{text:e,labels:r,pathImages:Xe,fileMentions:a});return(0,u.jsx)(`div`,{className:`db-report-body db-report-md`,"data-db-quote-source":!0,children:We!==null&&n!==void 0?(0,u.jsx)(We,{openFile:i,children:t}):t})}return(0,u.jsx)(`div`,{className:`db-report-body`,"data-db-quote-source":!0,children:String(e).split("```").map((e,t)=>t%2==1?(0,u.jsx)(`pre`,{className:`db-code`,children:e.replace(/^[A-Za-z0-9_+-]*\n/,``)},t):e.trim().length>0?(0,u.jsx)(`div`,{className:`db-prose`,children:e},t):null)})}function rt({session:e,t,compact:n}){let r=N(e);if(!r)return(0,u.jsx)(`span`,{className:`db-ctx`,title:t(`ctxLabel`),children:n?null:`${t(`ctxLabel`)} —`});let i=P(r.percent);return(0,u.jsxs)(`span`,{className:`db-ctx`,title:`${t(`ctxLabel`)} ${r.percent}% (${Math.round(r.used/1e3)}k / ${Math.round(r.window/1e3)}k)`,children:[n?null:(0,u.jsx)(`span`,{className:`db-ctx-mini`,children:(0,u.jsx)(`span`,{className:`db-ctxfill`,style:{width:`${r.percent}%`,background:i}})}),(0,u.jsxs)(`span`,{style:{color:i},children:[r.percent,`%`]})]})}function it(e){let t=p(()=>t=>{try{return typeof e?.subscribe==`function`?e.subscribe(t):()=>{}}catch{return()=>{}}},[e]),n=p(()=>()=>{try{return typeof e?.getSnapshot==`function`?e.getSnapshot():null}catch{return null}},[e]);return g(t,n,n)}function at(e){let{index:t,label:n,description:r,active:i,multi:a,onClick:o}=e;return(0,u.jsxs)(`button`,{type:`button`,className:`db-q-option${i?` is-active`:``}`,"aria-pressed":i,onClick:o,children:[(0,u.jsx)(`span`,{className:`db-q-index`,"aria-hidden":!0,children:a?i?`✓`:``:t+1}),(0,u.jsxs)(`span`,{className:`db-q-label`,children:[n,r?(0,u.jsx)(`span`,{className:`db-q-desc`,children:r}):null]})]})}function ot(e){let{thread:t,pending:n,board:r,t:i,quoteSink:a}=e,o=Array.isArray(n?.questions)?n.questions:[],[s,c]=h(0),[l,d]=h({}),[p,m]=h({}),[g,_]=h({}),[v,y]=h(!1),[b,x]=h(!1),S=o.length,C=o[Math.min(s,Math.max(0,S-1))];if(f(()=>{if(C===void 0)return;let e=String(C.id),t=t=>(_(n=>({...n,[e]:[...n[e]??[],{id:ee(),text:t}]})),!0);return a.current=t,()=>{a.current===t&&(a.current=null)}},[a,C?.id]),C===void 0)return null;let w=l[C.id]??[],T=g[C.id]??[],E=C?.multiSelect===!0,D=Array.isArray(C?.options)?C.options:[],O=typeof C?.detail==`string`?C.detail:``,k=e=>(l[e?.id]?.length??0)>0||(p[e?.id]??``).trim().length>0||(g[e?.id]?.length??0)>0,A=S>0&&o.every(k),j=e=>{d(t=>{let n=t[C.id]??[],r=E?n.includes(e)?n.filter(t=>t!==e):[...n,e]:[e];return{...t,[C.id]:r}})},M=()=>{if(!A||b)return;let e=o.map(e=>{let t=Je(g[e.id]??[],p[e.id]??``),n=l[e.id]??[];return{id:String(e.id),selected:n,...t.length>0?{custom:t}:{}}});x(!0),r.answerQuestion(t,n,e).finally(()=>{x(!1)})},te=s>=S-1;return(0,u.jsxs)(`div`,{className:`db-q`,children:[(0,u.jsxs)(`div`,{className:`db-q-head`,children:[S>1?(0,u.jsx)(`span`,{className:`db-q-progress`,children:i(`stepProgress`,{index:s+1,total:S})}):null,C.header?(0,u.jsx)(`span`,{className:`db-q-header`,children:C.header}):null]}),(0,u.jsx)(`div`,{className:`db-q-question`,children:C.question}),O.length>0?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`div`,{className:`db-q-detail${v?``:` is-clamped`}`,children:O}),O.length>260?(0,u.jsx)(`button`,{className:`db-task-toggle`,onClick:()=>y(e=>!e),children:i(v?`collapse`:`expand`)}):null]}):null,D.length>0?(0,u.jsx)(`div`,{className:`db-q-options`,children:D.map((e,t)=>(0,u.jsx)(at,{index:t,label:String(e?.label??``),...typeof e?.description==`string`?{description:e.description}:{},active:w.includes(e?.label),multi:E,onClick:()=>j(String(e?.label))},String(e?.label)))}):null,(0,u.jsx)(Ct,{quotes:T,t:i,onRemove:e=>_(t=>({...t,[C.id]:T.filter(t=>t.id!==e)}))}),(0,u.jsx)(`input`,{className:`db-q-custom`,value:p[C.id]??``,placeholder:i(`answerCustom`),onChange:e=>m(t=>({...t,[C.id]:e.target.value})),onKeyDown:e=>{e.key===`Enter`&&te&&M()}}),(0,u.jsxs)(`div`,{className:`db-q-pager`,children:[s>0?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>c(e=>Math.max(0,e-1)),children:i(`stepPrev`)}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-quiet`,onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:i(`answerOpen`)}),te?(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!A||b,onClick:M,children:i(`answerSubmit`)}):(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!k(C),onClick:()=>c(e=>e+1),children:i(`stepNext`)})]})]})}function st(e){let{thread:t,pending:n,board:r,t:i,quoteSink:a}=e,o=it(n),s=typeof n?.kind==`string`?n.kind:``,c=o?.countdown?.remainingMs,l=typeof c==`number`?i(`pendingCountdown`,{time:V(c)}):null,d=()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)};if(s===`approval`){let e=n?.answerable!==!1,a=H(n,r.ctx);return(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsApproval`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(`div`,{className:`db-pending-title`,children:i(`approvalTitle`,{tool:String(n?.toolName??`—`)})}),a?(0,u.jsx)(`div`,{className:`db-pending-text`,children:a}):null,(0,u.jsxs)(`div`,{className:`db-pending-actions`,children:[(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!e,onClick:()=>{r.answerApproval(t,n,`allowed-once`)},children:i(`allowOnce`)}),(0,u.jsx)(`button`,{className:`db-btn is-danger`,disabled:!e,onClick:()=>{r.answerApproval(t,n,`rejected`)},children:i(`reject`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-quiet`,onClick:d,children:i(`answerOpen`)})]})]})}return s===`question`||s===`plan-review`?(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsAnswer`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(ot,{thread:t,pending:n,board:r,t:i,quoteSink:a},String(n?.key??`question`))]}):(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsInput`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(`div`,{className:`db-pending-note`,children:i(`pendingWaiting`)}),(0,u.jsx)(`div`,{className:`db-pending-actions`,children:(0,u.jsx)(`button`,{className:`db-btn`,onClick:d,children:i(`answerOpen`)})})]})}function ct({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m12 3 8 4.5v9L12 21l-8-4.5v-9Z`}),(0,u.jsx)(`path`,{d:`m4 7.5 8 4.5 8-4.5M12 12v9`})]})}function lt({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M12 3 5 6v5c0 4.5 3 7.6 7 10 4-2.4 7-5.5 7-10V6Z`}),(0,u.jsx)(`path`,{d:`m9 11.5 2 2 4-4`})]})}function ut({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M4 18a8 8 0 1 1 16 0`}),(0,u.jsx)(`path`,{d:`m12 14 3.5-3.5`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`14`,r:`1.1`,fill:`currentColor`,stroke:`none`})]})}function dt({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`12`,cy:`8`,r:`3.2`}),(0,u.jsx)(`path`,{d:`M5.5 20a6.5 6.5 0 0 1 13 0`})]})}function ft(e,t){let n=t.trim().toLowerCase();if(n.length===0)return e;let r=e=>{let t=-1/0,r=Array(e.length).fill(t);for(let t=0;t<e.length;t++){let i=t===0||e.charAt(t-1)===`-`||e.charAt(t-1)===`_`?8:0;e.charAt(t)===n.charAt(0)&&(r[t]=1+i-t)}for(let i=1;i<n.length;i++){let a=Array(e.length).fill(t),o=t,s=t,c=t;for(let[l,u]of r.entries()){if(s!==t&&(c=Math.max(c,s+l-2)),e.charAt(l)===n.charAt(i)){let n=1+(l===0||e.charAt(l-1)===`-`||e.charAt(l-1)===`_`?8:0),r=t;o!==t&&(r=o+n+4),c!==t&&(r=Math.max(r,c+n+1-l)),a[l]=r}s=o,o=u}r=a}let i=t;for(let e of r)i=Math.max(i,e);return i===t?void 0:i};return e.map((e,t)=>{let i=[e.name.toLowerCase(),e.path.toLowerCase()],a=!1,o;for(let e of i){let t=r(e);t!==void 0&&(a||=e.startsWith(n),o=o===void 0?t:Math.max(o,t))}return{item:e,index:t,prefix:a,best:o}}).filter(e=>e.best!==void 0).sort((e,t)=>Number(t.prefix)-Number(e.prefix)||(t.best??0)-(e.best??0)||e.index-t.index).map(e=>e.item)}function pt(e){let{t,label:n,glyph:r,value:i,hint:a,wide:o,open:s,onOpenChange:c,disabled:l,hideLabel:d,children:p}=e,g=m(null),y=m(null),[b,x]=h(void 0);return f(()=>{if(!s)return;let e=e=>{let t=e.target;t instanceof Node&&g.current?.contains(t)!==!0&&y.current?.contains(t)!==!0&&c(!1)};return document.addEventListener(`mousedown`,e),()=>{document.removeEventListener(`mousedown`,e)}},[s,c]),f(()=>{s||x(void 0)},[s]),f(()=>{if(!s)return;let e=()=>g.current?.getBoundingClientRect()??null,t=()=>{let t=e();if(t===null)return;let n=y.current?.getBoundingClientRect()??null,r=v(t,n===null?null:{width:n.width});r!==void 0&&x(e=>e?.left===r.left&&e.top===r.top&&e.bottom===r.bottom&&e.maxHeight===r.maxHeight?e:r)},n=window.requestAnimationFrame(()=>{n=null,t()});return window.addEventListener(`scroll`,t,!0),window.addEventListener(`resize`,t),()=>{n!==null&&window.cancelAnimationFrame(n),window.removeEventListener(`scroll`,t,!0),window.removeEventListener(`resize`,t)}},[s]),(0,u.jsxs)(`span`,{className:`db-control${o===!0?` is-wide`:``}${l===!0?` is-disabled`:``}`,ref:g,onClick:()=>{l!==!0&&c(!s)},children:[r,d===!0?null:(0,u.jsx)(`span`,{className:`db-control-label`,children:n}),(0,u.jsxs)(`button`,{type:`button`,className:`db-control-btn`,"aria-label":n,"aria-haspopup":`listbox`,"aria-expanded":s,title:a??i,disabled:l===!0,onKeyDown:e=>{e.key===`Escape`&&c(!1)},children:[(0,u.jsx)(`span`,{className:`db-control-value`,children:i}),(0,u.jsx)(`span`,{className:`db-control-caret`,"aria-hidden":!0,children:`▾`})]}),s&&_!==null?_((0,u.jsxs)(`div`,{className:`db-popup${o===!0?` is-wide`:``}`,ref:y,role:`listbox`,"aria-label":n,style:b===void 0?{left:0,top:0,visibility:`hidden`}:{left:b.left,...b.top===void 0?{}:{top:b.top},...b.bottom===void 0?{}:{bottom:b.bottom},maxHeight:b.maxHeight},onKeyDown:e=>{e.key===`Escape`&&(e.preventDefault(),c(!1),g.current?.querySelector(`.db-control-btn`)?.focus())},children:[p(()=>c(!1)),(0,u.jsx)(`div`,{className:`db-popup-hint`,children:t(`pickerEsc`)})]}),document.body):null]})}function mt(e){let{active:t,title:n,meta:r,description:i,onPick:a,onFocus:o}=e;return(0,u.jsxs)(`button`,{type:`button`,role:`option`,"aria-selected":t,className:`db-popup-row${t?` is-active`:``}`,title:i??n,onFocus:o,onClick:a,children:[(0,u.jsx)(`span`,{className:`db-popup-check`,"aria-hidden":!0,children:t?`✓`:``}),(0,u.jsxs)(`span`,{className:`db-popup-main`,children:[(0,u.jsx)(`span`,{className:`db-popup-title`,children:n}),i?(0,u.jsx)(`span`,{className:`db-popup-sub`,children:i}):null]}),r?(0,u.jsx)(`span`,{className:`db-popup-meta`,children:r}):null]})}function ht(e,t,n){if(t!==void 0){let n=e.byId[t]?.projectionValues?.modelSelection,r=n?.next??n?.lastUsed??null;if(r!==null)return r}return n}function gt(e,t){if(t===void 0)return null;let n=e.byId[t]?.projectionValues?.permissions?.currentValue;return typeof n==`string`&&n.length>0?n:null}function _t(e,t){if(t===void 0)return null;let n=e.byId[t]?.projectionValues?.agentPreset;return typeof n==`string`&&n.length>0?n:null}function vt(e){let{t,models:n,permissions:r,model:i,effort:a,permission:o,current:s=null,currentPermission:c=null,permissionDefault:l=``,onModel:d,onEffort:g,onPermission:_,request:v=null,busy:y}=e,[b,x]=h(``),[S,C]=h(``),w=m(null),T=p(()=>(n??[]).find(e=>e.value===i),[n,i]),E=p(()=>s===null?void 0:(n??[]).find(e=>e.value===`${s.provider}/${s.model}`),[n,s]),D=T??E,O=D?.value??(i.length>0?i:s===null?``:`${s.provider}/${s.model}`),k=D?.name??(O.length>0?O:t(`modelDefault`)),A=T===void 0?s?.reasoningEffort??E?.defaultEffort:a.length>0?a:T.defaultEffort,ee=D?.efforts?.find(e=>e.id===A),j=(D?.efforts?.length??0)>0,M=ee?.name??(A!==void 0&&A.length>0?A:t(`effortProviderDefault`)),te=D===void 0?t(`effortNeedsModel`):j?M:t(`effortUnavailable`),ne=c??l,N=o===``?ne:o,P=(r??[]).find(e=>e.value===N)?.name??(N.length>0?N:``),F=p(()=>{let e=ft(n??[],S),t=[];for(let n of e){let e=t[t.length-1];e!==void 0&&e.provider===n.providerId?e.items.push(n):t.push({provider:n.providerId,items:[n]})}return t},[n,S]);if(f(()=>{C(``)},[b]),f(()=>{v!==null&&x(v.kind)},[v?.nonce]),f(()=>{b===`model`&&w.current?.focus()},[b]),(n?.length??0)===0&&(r?.length??0)===0)return null;let I=m(null),L=e=>{e!==``&&e!==b&&I.current?.querySelector(`.db-control-btn`)?.focus(),x(e)},re=j?[...D?.defaultEffort===void 0?[{id:``,name:t(`effortProviderDefault`),description:t(`effortProviderDefaultHint`)}]:[],...(D?.efforts??[]).map(e=>({id:e.id,name:e.name,...e.description===void 0?{}:{description:e.description}}))]:[];return(0,u.jsxs)(`span`,{className:`db-controls`,ref:I,children:[n!==null&&n.length>0?(0,u.jsx)(pt,{t,label:t(`modelPick`),glyph:(0,u.jsx)(ct,{}),value:k,wide:!0,open:b===`model`,onOpenChange:e=>{L(e?`model`:``)},disabled:y,children:e=>(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`div`,{className:`db-popup-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{ref:w,value:S,placeholder:t(`modelSearch`),"aria-label":t(`modelSearch`),onChange:e=>C(e.target.value)}),S.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>{C(``),w.current?.focus()},children:`×`}):null]}),(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[F.length===0?(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`modelSearchEmpty`)}):null,F.map(n=>(0,u.jsxs)(`div`,{children:[(0,u.jsx)(`div`,{className:`db-popup-group`,children:n.items[0]?.provider??n.provider}),n.items.map(n=>(0,u.jsx)(mt,{active:n.value===O,title:n.name,meta:(n.efforts?.length??0)>0?t(`modelHasEffort`):void 0,onPick:()=>{d(n.value),e()}},n.value))]},n.provider))]})]})}):null,n!==null&&n.length>0?(0,u.jsx)(pt,{t,label:t(`effortPick`),glyph:(0,u.jsx)(ut,{}),value:M,hint:te,open:b===`effort`,onOpenChange:e=>{L(e?`effort`:``)},disabled:y||!j,children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[re.length===0?(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`effortUnavailable`)}):null,re.map(t=>(0,u.jsx)(mt,{active:t.id===(A??``),title:t.name,...t.description===void 0?{}:{description:t.description},onPick:()=>{T===void 0&&D!==void 0&&d(D.value),g(t.id),e()}},t.id===``?`provider-default`:t.id))]})}):null,r!==null&&r.length>0?(0,u.jsx)(pt,{t,label:t(`permissionPick`),glyph:(0,u.jsx)(lt,{}),value:P,open:b===`permission`,onOpenChange:e=>{L(e?`permission`:``)},disabled:y,children:e=>(0,u.jsx)(`div`,{className:`db-popup-list`,children:r.map(t=>(0,u.jsx)(mt,{active:t.value===N,title:t.name,...t.description===void 0?{}:{description:t.description},onPick:()=>{_(t.value===ne?``:t.value),e()}},t.value))})}):null]})}function yt(e){let{t,agents:n,value:r,mode:i,current:a=null,onChange:o,onRefresh:s}=e,[c,l]=h(!1),d=i===`new`;f(()=>{d||l(!1)},[d]);let p=n??[],m=p.find(e=>e.id===r),g=p.find(e=>e.isDefault===!0),_=a===null?void 0:p.find(e=>e.id===a),v=d?m?.name??g?.name??t(`agentDefault`):_?.name??a??t(`agentFollowSession`),y=d?m===void 0?t(`agentDefaultHint`):m.description??m.name:_?.description??t(`agentFollowHint`);return(0,u.jsx)(pt,{t,label:t(`agentPick`),glyph:(0,u.jsx)(dt,{}),value:v,hint:y,open:c&&d,onOpenChange:e=>{d&&(e&&s?.(),l(e))},disabled:!d,children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[p.length===0?(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`agentEmpty`)}):null,p.map(n=>{let i=n.isDefault===!0;return(0,u.jsx)(mt,{active:i?r===``||r===n.id:n.id===r,title:n.name,meta:i?t(`agentDefaultMeta`):void 0,...n.description===void 0?{}:{description:n.description},onPick:()=>{o(i?``:n.id),e()}},n.id)})]})})}function bt(e,t,n=[]){let[r,i]=h(()=>[...n]),a=m(null),o=async n=>{let r=Array.from(n);if(r.length===0)return;let a=[];for(let n of r){let r=(n.type||``).toLowerCase();if(re.includes(r)){if(n.size>R){e.setError(t(`attachTooLarge`,{name:n.name||`image`,size:z(n.size),limit:z(R)}));continue}try{let e=await ie(n);if(e.length===0)continue;let t=await Fe(n);a.push({id:ee(),kind:`image`,name:n.name||`screenshot.png`,bytes:n.size,mediaType:r,data:e,...t===void 0?{}:{thumb:t}})}catch(n){e.setError(t(`attachFailed`,{message:M(n)}))}continue}a.push({id:ee(),kind:`file`,name:n.name||`file`,bytes:n.size,blob:n})}a.length>0&&i(e=>[...e,...a])};return{attachments:r,addFiles:o,remove:e=>i(t=>t.filter(t=>t.id!==e)),clear:()=>i([]),restore:e=>i([...e]),pick:()=>a.current?.click(),inputRef:a,onPaste:e=>{let t=e.clipboardData?.files;t&&t.length>0&&(e.preventDefault(),o(t))},onDrop:e=>{let t=e.dataTransfer?.files;t&&t.length>0&&(e.preventDefault(),o(t))}}}function xt(e){let{items:t,t:n,onRemove:r}=e;return t.length===0?null:(0,u.jsx)(`div`,{className:`db-attach-rail`,children:t.map(e=>(0,u.jsxs)(`span`,{className:`db-attach${e.kind===`image`?` is-image`:``}`,title:`${e.name} · ${z(e.bytes)}`,children:[e.kind===`image`&&e.data?(0,u.jsx)(`img`,{className:`db-attach-thumb`,src:`data:${e.mediaType??`image/png`};base64,${e.data}`,alt:``}):(0,u.jsxs)(`svg`,{className:`db-attach-glyph`,width:`14`,height:`14`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]}),(0,u.jsx)(`span`,{className:`db-attach-name`,children:e.name}),(0,u.jsx)(`span`,{className:`db-attach-size`,children:z(e.bytes)}),(0,u.jsx)(`button`,{className:`db-attach-remove`,"aria-label":n(`attachRemove`),onClick:()=>r(e.id),children:`×`})]},e.id))})}function St(e){let{text:t,label:n,onRemove:r}=e,i=He?.QuotePreview;return i===void 0?(0,u.jsxs)(`span`,{className:`db-quote-fallback`,children:[(0,u.jsx)(`span`,{className:`db-quote-fallback-text`,title:t,children:t}),(0,u.jsx)(`button`,{type:`button`,className:`db-quote-fallback-x`,"aria-label":n,title:n,onClick:r,children:`×`})]}):(0,u.jsx)(i,{text:t,removal:{label:n,onRemove:r}})}function Ct(e){let{quotes:t,t:n,onRemove:r}=e;return t.length===0?null:(0,u.jsx)(`div`,{className:`db-quote-rail`,children:t.map(e=>(0,u.jsx)(St,{text:e.text,label:n(`quoteRemove`),onRemove:()=>r(e.id)},e.id))})}function wt(e,t){let n=typeof e.getClientRects==`function`?e.getClientRects():null,r=n!==null&&n.length>0?n.item(n.length-1):null;return r===null?typeof e.getBoundingClientRect==`function`?e.getBoundingClientRect():t.getBoundingClientRect():r}function Tt(e){let{rootRef:t,t:n,onQuote:r}=e,[i,a]=h(null),o=m(null),s=m(null),c=e=>{o.current===null&&e===null||(o.current=e,a(e))};return f(()=>{let e=t.current;if(e===null)return;let n=e.ownerDocument,r=n.defaultView;if(r===null)return;let i=!1,a,o=()=>{let t=n.getSelection();if(t===null||t.rangeCount!==1||t.isCollapsed)return null;let r=t.getRangeAt(0),i=e=>(e instanceof Element?e:e.parentElement)?.closest(`[data-db-quote-source]`)??null,a=i(r.startContainer);if(a===null||a!==i(r.endContainer)||!e.contains(a)||a.closest(`button, input, textarea, [contenteditable="true"]`)!==null)return null;let o=t.toString().replace(/\r\n?/gu,`
`).trim();return o.length===0?null:{text:o,rect:wt(r,a)}},l=()=>{let t=n.getSelection()?.anchorNode;return t!=null&&e.contains(t)},u=()=>{if(!(i||a!==void 0)){if(!l()){c(null);return}a=r.requestAnimationFrame(()=>{a=void 0;let e=o();if(e===null){c(null);return}let t=r.innerWidth||0,n=e.rect.top>44;c({text:e.text,left:Math.min(Math.max(e.rect.left+e.rect.width/2,64),Math.max(64,t-64)),top:n?e.rect.top-6:e.rect.bottom+6,above:n})})}},d=t=>{s.current!==null&&t.composedPath().includes(s.current)||(c(null),i=t.button===0&&t.target instanceof Node&&e.contains(t.target))},f=()=>{i&&(i=!1,u())},p=()=>{i=!1,c(null)},m=e=>{e.key===`Escape`?p():(e.shiftKey||e.key===`Shift`||e.key.startsWith(`Arrow`))&&u()};return n.addEventListener(`selectionchange`,u),n.addEventListener(`pointerdown`,d,!0),n.addEventListener(`pointerup`,f),n.addEventListener(`pointercancel`,p),n.addEventListener(`keyup`,m),n.addEventListener(`scroll`,p,!0),r.addEventListener(`resize`,p),r.addEventListener(`blur`,p),()=>{n.removeEventListener(`selectionchange`,u),n.removeEventListener(`pointerdown`,d,!0),n.removeEventListener(`pointerup`,f),n.removeEventListener(`pointercancel`,p),n.removeEventListener(`keyup`,m),n.removeEventListener(`scroll`,p,!0),r.removeEventListener(`resize`,p),r.removeEventListener(`blur`,p),a!==void 0&&r.cancelAnimationFrame(a)}},[t]),i===null||_===null?null:_((0,u.jsx)(`span`,{className:`db-quote-pill-wrap`,ref:s,style:{left:`${i.left}px`,top:`${i.top}px`,transform:i.above?`translate(-50%, -100%)`:`translateX(-50%)`},children:(0,u.jsxs)(`button`,{type:`button`,className:`db-quote-pill`,title:n(`quoteAdd`),onPointerDown:e=>e.preventDefault(),onClick:()=>{r(i.text),c(null)},children:[(0,u.jsx)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 16 16`,fill:`currentColor`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M2.8.6 3.2 1.2c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H0V4.5C0 2.7.9 1 2.4 0l.4.6Zm4.7 0 .4.6c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H4.7V4.5C4.7 2.7 5.6 1 7.1 0l.4.6Z`})}),n(`quoteAdd`)]})}),document.body)}function Et(e){let{t,onPick:n,inputRef:r,onFiles:i}=e;return(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-add`,title:t(`attachHint`),"aria-label":t(`attachAdd`),onClick:n,children:(0,u.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.3`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M8 2V14`}),(0,u.jsx)(`path`,{d:`M2 8H14`})]})}),(0,u.jsx)(`input`,{ref:r,type:`file`,multiple:!0,hidden:!0,onChange:e=>{let t=e.target.files;t&&i(t),e.target.value=``}})]})}function Dt({size:e=14}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M3 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7L11.8 7H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z`})})}function Ot(e){let{value:t,placeholder:n,clearLabel:r,onChange:i}=e;return(0,u.jsxs)(`span`,{className:`db-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{value:t,placeholder:n,"aria-label":n,onChange:e=>i(e.target.value),onKeyDown:e=>{e.key===`Escape`&&t.length>0&&i(``)}}),t.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":r,onClick:()=>i(``),children:`×`}):null]})}function kt({size:e=13}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3.5`,y:`3.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`13.5`,y:`3.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`3.5`,y:`13.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`13.5`,y:`13.5`,width:`7`,height:`7`,rx:`1.6`})]})}function At({size:e=13}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M4 6.5h16M4 12h16M4 17.5h10`})})}function jt(e){let{title:t,count:n,glyph:r,collapsed:i,onToggle:a,note:o,children:s}=e,c=(0,u.jsxs)(u.Fragment,{children:[a?(0,u.jsx)(`svg`,{className:`db-chevron${i?` is-collapsed`:``}`,width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})}):null,(0,u.jsx)(`span`,{className:`db-zone-glyph`,"aria-hidden":!0,children:r}),(0,u.jsx)(`span`,{className:`db-zone-title`,children:t}),(0,u.jsx)(`span`,{className:`db-zone-count`,children:n})]});return(0,u.jsxs)(`div`,{className:`db-zone-head`,children:[a?(0,u.jsx)(`button`,{type:`button`,className:`db-zone-toggle`,"aria-expanded":!i,onClick:a,children:c}):(0,u.jsx)(`span`,{className:`db-zone-static`,children:c}),(0,u.jsx)(`span`,{className:`db-spacer`}),o?(0,u.jsx)(`span`,{className:`db-zone-note`,children:o}):null,s]})}function Mt(e){let{t,workspaces:n,sessions:r,statuses:i,collapsed:a,selectedId:o,query:s,onQuery:c,onToggle:l,onSelect:d}=e,f=s.trim(),m=p(()=>{if(f.length===0)return n;let e=f.toLowerCase();return n.map(e=>({workspace:e,score:W(K(e),f)})).filter(t=>t.score>=0||t.workspace.path.toLowerCase().includes(e)).sort((e,t)=>t.score-e.score).map(e=>e.workspace)},[n,f]);return(0,u.jsxs)(`section`,{className:`db-zone${a?` is-collapsed`:``}`,children:[(0,u.jsx)(jt,{title:t(`workspacesZone`),count:n.length,glyph:(0,u.jsx)(kt,{}),collapsed:a,onToggle:l,note:t(`workspacePickHint`),children:(0,u.jsx)(Ot,{value:s,placeholder:t(`workspaceSearch`),clearLabel:t(`searchClear`),onChange:c})}),(0,u.jsx)(`div`,{className:`db-zone-body`,children:(0,u.jsx)(`div`,{className:`db-zone-inner`,children:n.length===0?(0,u.jsx)(`div`,{className:`db-ws-empty`,children:t(`emptyWorkspaces`)}):m.length===0?(0,u.jsx)(`div`,{className:`db-ws-empty`,children:t(`searchEmptyWorkspaces`)}):(0,u.jsx)(`div`,{className:`db-ws-grid`,children:m.map(e=>{let n=e.sessionIds.map(e=>r.byId[e]).filter(e=>e&&!e.blank),a=n.filter(e=>e.running).length,s=n.filter(e=>i?.get(e.id)?.pendingInteraction).length,c=n.reduce((e,t)=>{let n=N(t);return n?Math.max(e,n.percent):e},0),l=K(e),f=e.workspaceId===o;return(0,u.jsxs)(`button`,{type:`button`,className:`db-ws-card${f?` is-selected`:``}${a>0?` is-busy`:``}`,"aria-pressed":f,title:e.path,onClick:()=>d(f?null:e.workspaceId),children:[(0,u.jsxs)(`span`,{className:`db-ws-head`,children:[(0,u.jsx)(`span`,{className:`db-ws-avatar`,"aria-hidden":!0,children:_e(l)}),(0,u.jsx)(`span`,{className:`db-ws-name`,children:l}),(0,u.jsx)(`span`,{className:`db-spacer`}),a>0?(0,u.jsxs)(`span`,{className:`db-ws-live`,children:[(0,u.jsx)(`span`,{className:`db-dot is-running`}),a]}):null,f?(0,u.jsx)(`span`,{className:`db-ws-check`,"aria-hidden":!0,children:`✓`}):null]}),(0,u.jsx)(`span`,{className:`db-ws-path`,children:e.path}),(0,u.jsxs)(`span`,{className:`db-ws-foot`,children:[(0,u.jsx)(`span`,{children:t(`workspaceSessions`,{n:n.length})}),s>0?(0,u.jsx)(`span`,{className:`db-ws-wait`,children:t(`railPending`,{n:s})}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{className:`db-ctx-mini`,"aria-hidden":!0,children:(0,u.jsx)(`span`,{className:`db-ctxfill`,style:{width:`${c}%`,background:P(c)}})}),(0,u.jsx)(`span`,{children:c>0?`${c}%`:`—`})]})]},e.workspaceId)})})})})]})}function Nt(e){let{t,folders:n,collapsed:r,query:i,onQuery:a,onToggle:o,onOpen:s}=e,c=n.reduce((e,t)=>e+t.threads.length,0),l=i.trim(),d=p(()=>{if(l.length===0)return n;let e=l.toLowerCase();return n.map(e=>({folder:e,score:W(e.title,l)})).filter(t=>t.score>=0||t.folder.path.toLowerCase().includes(e)).sort((e,t)=>t.score-e.score).map(e=>e.folder)},[n,l]);return(0,u.jsxs)(`section`,{className:`db-zone db-folders${r?` is-collapsed`:``}`,children:[(0,u.jsx)(jt,{title:t(`filedZone`),count:c,glyph:(0,u.jsx)(Dt,{}),collapsed:r,onToggle:o,note:t(`filedHint`),children:(0,u.jsx)(Ot,{value:i,placeholder:t(`filedSearch`),clearLabel:t(`searchClear`),onChange:a})}),(0,u.jsx)(`div`,{className:`db-zone-body`,children:(0,u.jsx)(`div`,{className:`db-zone-inner`,children:d.length===0?(0,u.jsx)(`div`,{className:`db-ws-empty`,children:t(`searchEmptyFiled`)}):(0,u.jsx)(`div`,{className:`db-folder-row`,children:d.map(e=>(0,u.jsxs)(`button`,{type:`button`,className:`db-folder`,title:e.path||e.title,onClick:()=>s(e.workspaceId),children:[(0,u.jsx)(Dt,{size:16}),(0,u.jsxs)(`span`,{className:`db-folder-main`,children:[(0,u.jsx)(`span`,{className:`db-folder-name`,children:e.title}),(0,u.jsx)(`span`,{className:`db-folder-sub`,children:F(e.lastAt,t)})]}),(0,u.jsx)(`span`,{className:`db-folder-count`,children:e.threads.length},String(e.threads.length))]},e.workspaceId))})})})]})}function Pt(e){let{t,folder:n,closing:r,onClose:i,onPick:a,onRestore:o}=e,[s,c]=h(``),[l,d]=h(1);f(()=>{d(1)},[s]),f(()=>{let e=e=>{e.key===`Escape`&&i()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[i]);let m=p(()=>{let e=s.trim();return e.length===0?n.threads:n.threads.map(t=>({thread:t,score:t.turns.reduce((t,n)=>Math.max(t,W(n.task,e)),-1)})).filter(e=>e.score>=0).sort((e,t)=>t.score-e.score||(t.thread.filedAt??0)-(e.thread.filedAt??0)).map(e=>e.thread)},[n.threads,s]),g=Math.max(1,Math.ceil(m.length/20)),_=Math.min(l,g),v=m.slice((_-1)*20,_*20);return(0,u.jsx)(`div`,{className:`db-modal-mask${r?` is-closing`:``}`,onMouseDown:i,children:(0,u.jsxs)(`div`,{className:`db-modal`,role:`dialog`,"aria-modal":`true`,"aria-label":n.title,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsx)(`span`,{className:`db-modal-icon`,"aria-hidden":!0,children:(0,u.jsx)(Dt,{size:16})}),(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{children:n.title}),(0,u.jsx)(`span`,{children:s.trim().length>0?t(`folderSummary`,{n:n.threads.length,matched:m.length}):t(`folderCount`,{n:n.threads.length})})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":t(`close`),onClick:i,children:`×`})]}),(0,u.jsxs)(`div`,{className:`db-modal-search`,children:[(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:s,placeholder:t(`folderSearch`),"aria-label":t(`folderSearch`),onChange:e=>c(e.target.value)}),s.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>c(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-modal-grid`,children:v.length===0?(0,u.jsx)(`div`,{className:`db-modal-empty`,children:t(`folderSearchEmpty`)}):v.map(e=>(0,u.jsxs)(`div`,{className:`db-thumb`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-thumb-open`,title:q(e)?.task??e.title,onClick:()=>a(e),children:[(0,u.jsxs)(`span`,{className:`db-thumb-top`,children:[(0,u.jsx)(`span`,{className:`db-dot ${Ve(X(e))}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{children:Be(X(e),t)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{children:F(e.filedAt??e.updatedAt,t)})]}),(0,u.jsx)(`span`,{className:`db-thumb-title`,children:e.sessionTitle??e.title}),(0,u.jsx)(`span`,{className:`db-thumb-snippet`,children:te(q(e)?.report?le(q(e)?.report??``):q(e)?.task??e.title,140)})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-thumb-restore`,title:t(`restoreHint`),onClick:()=>o(e),children:t(`restore`)})]},e.id))}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`span`,{children:t(`pageOf`,{page:_,total:g})}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:_<=1,onClick:()=>d(_-1),children:t(`pagePrev`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:_>=g,onClick:()=>d(_+1),children:t(`pageNext`)})]})]})})}function Ft(e){let{attachment:t,t:n}=e,[r,i]=h(null),a=t.kind===`image`,o=a&&typeof t.thumb==`string`;f(()=>{if(!r)return;let e=()=>i(null),t=t=>{t.key===`Escape`&&e()};return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),document.addEventListener(`keydown`,t),()=>{window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e),document.removeEventListener(`keydown`,t)}},[r]);let s=e=>{if(!e||!a)return;let t=e.getBoundingClientRect(),n=Math.min(Math.max(12,t.left-12),Math.max(12,window.innerWidth-340-12)),r=t.top>250;i({left:n,top:r?t.top-8:t.bottom+8,above:r})};return(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`span`,{className:`db-attach-chip${a?` is-image`:``}`,title:`${t.name} · ${z(t.bytes)}`,role:a?`img`:void 0,"aria-label":a?`${t.name} · ${z(t.bytes)}`:void 0,onMouseEnter:e=>s(e.currentTarget),onMouseLeave:()=>i(null),children:[t.kind===`image`?(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`18`,height:`16`,rx:`2`}),(0,u.jsx)(`circle`,{cx:`9`,cy:`10`,r:`1.6`}),(0,u.jsx)(`path`,{d:`m4 17 5-5 4 4 3-3 4 4`})]}):(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]}),(0,u.jsx)(`span`,{className:`db-attach-name`,children:t.name})]}),r&&a?(0,u.jsxs)(`span`,{className:`db-preview${r.above?` is-above`:``}${o?``:` is-empty`}`,style:{left:r.left,top:r.top},role:`tooltip`,children:[o?(0,u.jsx)(`img`,{src:t.thumb,alt:t.name}):null,(0,u.jsxs)(`span`,{className:`db-preview-meta`,children:[(0,u.jsx)(`span`,{className:`db-preview-name`,children:t.name}),(0,u.jsx)(`span`,{children:z(t.bytes)})]}),o?null:(0,u.jsxs)(`span`,{className:`db-preview-note`,children:[n(`previewMissing`),(0,u.jsx)(`br`,{}),n(`previewMissingHint`)]})]}):null]})}function It(e){let{t,anchor:n,title:r,percent:i,over:a,onCancel:o,onFork:s,onNew:c}=e,l=m(null),d=m(null),[p,g]=h(void 0),y=m(!1);return f(()=>{p===void 0||y.current||(y.current=!0,d.current?.focus({preventScroll:!0}))},[p]),f(()=>{let e=()=>{let e=n.current?.getBoundingClientRect();if(e===void 0)return;let t=l.current?.getBoundingClientRect(),r=v(e,t===void 0?null:{width:t.width});if(r===void 0)return;let i=t?.width??0,a=Math.round(Math.min(Math.max(e.left+e.width/2-r.left,14),Math.max(14,i-14)));g(e=>e!==void 0&&e.left===r.left&&e.top===r.top&&e.bottom===r.bottom&&e.arrow===a?e:{left:r.left,...r.top===void 0?{}:{top:r.top},...r.bottom===void 0?{}:{bottom:r.bottom},arrow:a})},t=window.requestAnimationFrame(e);return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),()=>{window.cancelAnimationFrame(t),window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e)}},[n]),f(()=>{let e=e=>{let t=e.target;t instanceof Node&&l.current?.contains(t)!==!0&&n.current?.contains(t)!==!0&&o()},t=e=>{e.key===`Escape`&&(e.preventDefault(),o(),n.current?.focus())};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[n,o]),_===null?null:_((0,u.jsxs)(`div`,{className:`db-confirm${p?.top===void 0?` is-above`:` is-below`}`,ref:l,role:`dialog`,"aria-label":a?t(`forkConfirmAdvice`):t(`forkConfirmAsk`,{title:r}),style:p===void 0?{left:0,top:0,visibility:`hidden`}:{left:p.left,...p.top===void 0?{}:{top:p.top},...p.bottom===void 0?{}:{bottom:p.bottom}},children:[(0,u.jsx)(`span`,{className:`db-confirm-arrow`,style:{left:p?.arrow??16},"aria-hidden":!0}),(0,u.jsx)(`div`,{className:`db-confirm-text`,children:a?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{children:t(`forkConfirmContext`,{percent:i??0})}),(0,u.jsx)(`strong`,{className:`db-confirm-warn`,children:t(`forkConfirmAdvice`)})]}):(0,u.jsx)(`span`,{children:t(`forkConfirmAsk`,{title:r})})}),(0,u.jsxs)(`div`,{className:`db-confirm-actions`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn`,ref:d,onClick:o,children:t(`confirmCancel`)}),a?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-danger`,onClick:s,children:t(`forkConfirmFork`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-go`,onClick:c,children:t(`forkConfirmNew`)})]}):(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-primary`,onClick:s,children:t(`forkConfirmFork`)})]})]}),document.body)}const Lt={rows:{},observed:{}},Rt={getSnapshot:()=>Lt,subscribe:()=>()=>{}};function zt(e){return e?.status===`running`||e?.status===`stopping`}function Bt(e,t){return e?.status===`running`?t(`jobsRunning`):e?.status===`stopping`?t(`jobsStopping`):e?.status===`completed`?t(`jobsDone`):e?.status===`killed`?t(`jobsKilled`):t(`jobsFailed`)}function Vt(e){return zt(e)?`is-running`:e?.status===`completed`?`is-ok`:`is-error`}function Ht(e){let{sessionId:t,board:n,t:r}=e,i=n.jobsService(),a=i?.state??Rt,o=g(d(e=>a.subscribe(e),[a]),d(()=>a.getSnapshot(),[a])),s=Array.isArray(o.rows[t])?o.rows[t]:[],[c,l]=h(!1),p=m(null),y=m(null),[b,x]=h(void 0);if(f(()=>{if(!(!i||typeof i.watchRows!=`function`))try{return i.watchRows(t)}catch{return}},[i,t]),f(()=>{if(!c)return;let e=e=>{let t=e.target;t instanceof Node&&p.current?.contains(t)!==!0&&y.current?.contains(t)!==!0&&l(!1)};return document.addEventListener(`mousedown`,e),()=>{document.removeEventListener(`mousedown`,e)}},[c]),f(()=>{c||x(void 0)},[c]),f(()=>{if(!c)return;let e=()=>{let e=p.current?.getBoundingClientRect()??null;if(e===null)return;let t=y.current?.getBoundingClientRect()??null,n=v(e,t===null?null:{width:t.width});n!==void 0&&x(e=>e?.left===n.left&&e.top===n.top&&e.bottom===n.bottom&&e.maxHeight===n.maxHeight?e:n)},t=window.requestAnimationFrame(()=>{t=null,e()});return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),()=>{t!==null&&window.cancelAnimationFrame(t),window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e)}},[c]),s.length===0)return null;let S=s.filter(zt).length,C=s.length-S;return(0,u.jsxs)(`span`,{className:`db-jobs-wrap`,ref:p,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-jobs${c?` is-open`:``}`,"aria-haspopup":`dialog`,"aria-expanded":c,title:r(`jobsTitle`,{running:S,done:C}),onClick:()=>l(e=>!e),onKeyDown:e=>{e.key===`Escape`&&l(!1)},children:[S>0?(0,u.jsxs)(`span`,{className:`db-jobs-count`,children:[(0,u.jsx)(`span`,{className:`db-dot is-running`,"aria-hidden":!0}),S]}):null,C>0?(0,u.jsxs)(`span`,{className:`db-jobs-count`,children:[(0,u.jsx)(`span`,{className:`db-dot is-ok`,"aria-hidden":!0}),C]}):null]}),c&&_!==null?_((0,u.jsxs)(`div`,{className:`db-popup is-wide db-jobs-pop`,ref:y,role:`dialog`,"aria-label":r(`jobsBadge`),style:b===void 0?{left:0,top:0,visibility:`hidden`}:{left:b.left,...b.top===void 0?{}:{top:b.top},...b.bottom===void 0?{}:{bottom:b.bottom},maxHeight:b.maxHeight},onKeyDown:e=>{e.key===`Escape`&&(e.preventDefault(),l(!1),p.current?.querySelector(`.db-jobs`)?.focus())},children:[(0,u.jsxs)(`div`,{className:`db-jobs-pop-head`,children:[(0,u.jsx)(`span`,{className:`db-jobs-pop-title`,children:r(`jobsPanelTitle`,{n:s.length})}),(0,u.jsx)(`span`,{className:`db-spacer`}),S>0?(0,u.jsx)(`button`,{type:`button`,className:`db-jobs-stop-all`,title:r(`jobsStopAllHint`),onClick:()=>{n.stopJobs(t,s)},children:r(`jobsStopAll`)}):null]}),(0,u.jsx)(`ul`,{className:`db-jobs-list`,children:s.map(e=>(0,u.jsx)(Ut,{row:e,observed:o.observed[String(e.id)],jobs:i,sessionId:t,board:n,t:r},String(e.id)))})]}),document.body):null]})}function Ut(e){let{row:t,observed:n,jobs:r,sessionId:i,board:a,t:o}=e,[s,c]=h(!1),l=zt(t);tn(l),f(()=>{if(!(!s||!r||typeof r.observe!=`function`))try{return r.observe(i,t.id)}catch{return}},[s,r,i,t.id]);let d=typeof n?.text==`string`?n.text:``;return(0,u.jsxs)(`li`,{className:`db-job`,"data-status":t.status,children:[(0,u.jsxs)(`div`,{className:`db-job-head`,children:[(0,u.jsx)(`span`,{className:`db-dot ${Vt(t)}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{className:`db-job-label`,title:t.label,children:t.label}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{className:`db-job-status`,children:Bt(t,o)}),l?(0,u.jsx)(`button`,{type:`button`,className:`db-job-stop`,title:o(`jobsStop`),onClick:()=>{a.stopJob(i,String(t.id))},children:o(`jobsStop`)}):null]}),(0,u.jsxs)(`div`,{className:`db-job-meta`,children:[(0,u.jsx)(`span`,{children:l?o(`jobsElapsed`,{time:I(t.startedAt)}):typeof t.detail==`string`?t.detail:``}),typeof t.progress==`string`&&t.progress.length>0?(0,u.jsx)(`span`,{className:`db-job-progress`,children:t.progress}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-job-toggle`,"aria-expanded":s,onClick:()=>c(e=>!e),children:o(s?`jobsCollapseOutput`:`jobsExpandOutput`)})]}),s?(0,u.jsxs)(`pre`,{className:`db-job-out`,children:[n?.gapBefore===!0?`${o(`jobsNoOutput`)}\n`:``,d.length>0?d:o(`jobsNoOutput`)]}):null]})}const Wt=new Set([`png`,`jpg`,`jpeg`,`webp`,`gif`,`avif`,`bmp`,`ico`,`svg`]),Gt=new Set([`mp4`,`webm`,`mov`,`m4v`,`ogv`,`ogg`]);function Kt(e){let t=e.split(/[\\/]/u).pop()??e,n=t.lastIndexOf(`.`);return n<0?``:t.slice(n+1).toLowerCase()}function qt(e){let t=Kt(e);return Wt.has(t)?`image`:Gt.has(t)?`video`:`text`}function Jt(e){let t=e.split(/[\\/]/u);return t[t.length-1]||e}function Yt(e){return e.length===0?[]:(e.endsWith(`
`)?e.slice(0,-1):e).split(`
`)}function Xt(e,t){let n=Yt(e??``),r=Yt(t);if(n.length===0)return r.map(e=>({kind:`add`,text:e}));if(r.length===0)return n.map(e=>({kind:`del`,text:e}));if(n.length*r.length>25e4)return[...n.map(e=>({kind:`del`,text:e})),...r.map(e=>({kind:`add`,text:e}))];let i=n.length+1,a=r.length+1,o=Array.from({length:i},()=>new Uint16Array(a));for(let e=n.length-1;e>=0;--e)for(let t=r.length-1;t>=0;--t)o[e][t]=n[e]===r[t]?o[e+1][t+1]+1:Math.max(o[e+1][t],o[e][t+1]);let s=[],c=0,l=0;for(;c<n.length&&l<r.length;)n[c]===r[l]?(s.push({kind:`same`,text:n[c]}),c+=1,l+=1):o[c+1][l]>=o[c][l+1]?(s.push({kind:`del`,text:n[c]}),c+=1):(s.push({kind:`add`,text:r[l]}),l+=1);for(;c<n.length;)s.push({kind:`del`,text:n[c]}),c+=1;for(;l<r.length;)s.push({kind:`add`,text:r[l]}),l+=1;return s}const Zt={loading:!0,complete:!1,failed:!1,hunks:[]};function Qt(e){let{sessionId:t,path:n,line:r,agentTurn:i,promptSeq:a,board:o,t:s,onClose:c}=e,l=qt(n),[d,p]=h({loading:!0}),[g,_]=h({lines:[],eof:!1,next:1,pages:0,loading:l===`text`}),[v,y]=h(`content`),[b,x]=h(Zt),S=m(null);f(()=>{let e=new AbortController;return p({loading:!0}),o.workspaceFileStat(t,n,e.signal).then(t=>{e.signal.aborted||p({loading:!1,...typeof t?.absolutePath==`string`?{absolutePath:t.absolutePath}:{},...typeof t?.bytes==`number`?{bytes:t.bytes}:{}})}).catch(t=>{e.signal.aborted||p({loading:!1,error:M(t)})}),()=>e.abort()},[o,t,n]),f(()=>{if(l!==`text`)return;let e=new AbortController;return _({lines:[],eof:!1,next:1,pages:0,loading:!0}),o.workspaceFilePage(t,n,1,e.signal).then(t=>{if(e.signal.aborted)return;let n=typeof t?.text==`string`?t.text:``,r=n.length>0?n.split(`
`):[];_({lines:r,eof:t?.eof!==!1,next:1+r.length,pages:1,loading:!1})}).catch(t=>{e.signal.aborted||_({lines:[],eof:!0,next:1,pages:0,loading:!1,error:M(t)})}),()=>e.abort()},[o,t,n,l]),f(()=>{if(l!==`text`)return;let e=!1;return x(Zt),o.turnDiffs(t,i,a).then(({files:t,complete:r})=>{if(e)return;let i=[];for(let e of Qe(n)){let n=[...t.keys()].find(t=>$e(t,e));if(n!==void 0){i=t.get(n)??[];break}}x({loading:!1,complete:r,failed:!1,hunks:i}),i.length>0&&y(`diff`)}).catch(()=>{e||x({loading:!1,complete:!1,failed:!0,hunks:[]})}),()=>{e=!0}},[o,t,i,a,n,l]),f(()=>{if(v!==`diff`||b.hunks.length===0)return;let e=window.requestAnimationFrame(()=>{e=0;let t=S.current,n=t?.querySelector(`[data-diff-row="add"], [data-diff-row="del"]`);if(t==null||n==null)return;let r=n.getBoundingClientRect().top-t.getBoundingClientRect().top+t.scrollTop-24;typeof t.scrollTo==`function`?t.scrollTo({top:Math.max(0,r),behavior:`smooth`}):t.scrollTop=Math.max(0,r)});return()=>{e!==0&&window.cancelAnimationFrame(e)}},[v,b]),f(()=>{let e=e=>{e.key===`Escape`&&c()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[c]);let C=()=>{if(g.loading||g.eof)return;let e=g.next;_(e=>({...e,loading:!0})),o.workspaceFilePage(t,n,e).then(t=>{let n=typeof t?.text==`string`?t.text:``,r=n.length>0?n.split(`
`):[];_(n=>({lines:[...n.lines,...r],eof:t?.eof!==!1,next:e+r.length,pages:n.pages+1,loading:!1}))}).catch(e=>{_(t=>({...t,loading:!1,error:M(e)}))})},w=d.absolutePath===void 0?void 0:Ye(d.absolutePath),T=g.lines.join(`
`),E=b.loading?s(`filePreviewLoading`):b.failed?s(`filePreviewDiffFailed`):b.complete?s(`filePreviewNoDiff`):s(`filePreviewUnknownWindow`);return(0,u.jsx)(`div`,{className:`db-modal-mask`,onMouseDown:c,children:(0,u.jsxs)(`div`,{className:`db-modal db-view`,role:`dialog`,"aria-modal":`true`,"aria-label":Jt(n),onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsx)(`span`,{className:`db-modal-icon is-file`,"aria-hidden":!0,children:(0,u.jsxs)(`svg`,{width:`15`,height:`15`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]})}),(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{title:n,children:Jt(n)}),(0,u.jsx)(`span`,{title:n,children:d.absolutePath??n})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),l===`text`?(0,u.jsxs)(`div`,{className:`db-view-tabs`,role:`tablist`,children:[(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":v===`diff`,className:`db-view-tab${v===`diff`?` is-active`:``}`,onClick:()=>y(`diff`),children:b.hunks.length>0?s(`filePreviewDiffN`,{n:b.hunks.length}):s(`filePreviewDiff`)}),(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":v===`content`,className:`db-view-tab${v===`content`?` is-active`:``}`,onClick:()=>y(`content`),children:s(`filePreviewContent`)})]}):null,(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":s(`filePreviewClose`),onClick:c,children:`×`})]}),(0,u.jsx)(`div`,{className:`db-view-body`,ref:S,children:d.error===void 0?l===`image`?w===void 0?(0,u.jsx)(`div`,{className:`db-view-note`,children:s(`filePreviewLoading`)}):(0,u.jsx)(`img`,{className:`db-view-media`,src:w,alt:n}):l===`video`?w===void 0?(0,u.jsx)(`div`,{className:`db-view-note`,children:s(`filePreviewLoading`)}):(0,u.jsx)(`video`,{className:`db-view-media`,src:w,controls:!0,preload:`metadata`}):v===`diff`?b.hunks.length===0?(0,u.jsxs)(`div`,{className:`db-view-note`,children:[(0,u.jsx)(`strong`,{children:E}),(0,u.jsx)(`span`,{className:`db-view-hint`,children:s(`filePreviewDiffHint`)})]}):(0,u.jsx)(`div`,{className:`db-diff`,role:`region`,"aria-label":s(`filePreviewDiff`),children:b.hunks.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-diff-hunk`,children:[(0,u.jsxs)(`div`,{className:`db-diff-head`,children:[(0,u.jsx)(`span`,{title:e.path,children:e.path}),b.hunks.length>1?(0,u.jsx)(`span`,{children:`${t+1}/${b.hunks.length}`}):null]}),(0,u.jsx)(`div`,{className:`db-diff-rows`,children:Xt(e.oldText??null,e.newText).map((e,t)=>(0,u.jsxs)(`div`,{className:`db-diff-row is-${e.kind}`,"data-diff-row":e.kind,children:[(0,u.jsx)(`span`,{className:`db-diff-mark`,"aria-hidden":!0,children:e.kind===`add`?`+`:e.kind===`del`?`−`:` `}),(0,u.jsx)(`span`,{className:`db-diff-text`,children:e.text})]},t))})]},`${e.path}-${t}`))}):g.loading?(0,u.jsx)(`div`,{className:`db-view-note`,children:s(`filePreviewLoading`)}):g.error===void 0?g.lines.length===0?(0,u.jsx)(`div`,{className:`db-view-note`,children:s(`filePreviewBinary`)}):Ge===null?(0,u.jsx)(`pre`,{className:`db-code db-view-code`,children:T}):(0,u.jsx)(Ge,{code:T,lang:Ke?.(n),lineNumbers:!0,copyLabel:s(`mdCopy`),copiedLabel:s(`mdCopied`),showHeader:!1}):(0,u.jsx)(`div`,{className:`db-view-note`,children:s(`filePreviewFailed`,{message:g.error})}):(0,u.jsxs)(`div`,{className:`db-view-note`,children:[(0,u.jsx)(`strong`,{children:s(`filePreviewFailed`,{message:d.error})}),(0,u.jsx)(`span`,{className:`db-view-hint`,children:s(`filePreviewTried`,{paths:Qe(n,o.sessionCwd(t)).join(` · `)})}),o.sessionCwd(t)===void 0?null:(0,u.jsx)(`span`,{className:`db-view-hint`,children:s(`filePreviewWorkspace`,{cwd:o.sessionCwd(t)})})]})}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`span`,{children:s(`filePreviewLines`,{n:g.lines.length})}),r===void 0?null:(0,u.jsxs)(`span`,{children:[`:`,r]}),(0,u.jsx)(`span`,{className:`db-spacer`}),l===`text`&&v===`content`&&!g.eof&&g.pages<10?(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:g.loading,onClick:C,children:s(`filePreviewMore`)}):null,(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:c,children:s(`close`)})]})]})})}function $t(e){let t=`is-focus-flash`,n=()=>{e.classList.remove(t)};n(),e.offsetWidth,e.classList.add(t);let r=window.setTimeout(()=>{n()},1400),i=()=>{window.clearTimeout(r),n()};return e.addEventListener(`animationend`,i,{once:!0}),()=>{e.removeEventListener(`animationend`,i),window.clearTimeout(r),n()}}function en(e){let{thread:t,sessions:n,board:r,t:i,models:a,modelDefault:o,permissions:s,permissionDefault:c,suggestNewAbove:l,focus:d,onPreviewFile:p,onSelectWorkspace:g,onReuse:v,onQuote:y}=e,b=t.sessionId?n.byId[t.sessionId]:void 0,x=ht(n,t.sessionId,o),S=gt(n,t.sessionId),C=r.pendingFor(t),w=r.pendingElsewhere(t),T=w?r.ownerOf(t.sessionId):void 0,E=`reply:${t.id}`,D=r.draftOf(E),O=bt(r,i,D?.attachments),[k,A]=h(D?.open===!0),[j,P]=h(D?.text??``),[I,L]=h(D?.quotes??[]),[re,R]=h(D?.model??``),[ie,z]=h(D?.effort??``),[B,V]=h(D?.permission??``),[H,U]=h(!1),[ae,oe]=h(!1),[se,ce]=h(!1),[W,le]=h(!1),ue=m(null),de=m(null),fe=m(null),G=m(null),pe=d!==null&&d.threadId===t.id;f(()=>{if(!pe)return;let e=de.current;if(e===null)return;let t=d.queue===!0||d.turnId===void 0?null:e.querySelector(`[data-turn-id="${d.turnId}"]`),n=d.queue===!0?e.querySelector(`[data-db-queue]`):t,r=n??e;return typeof r.scrollIntoView==`function`&&r.scrollIntoView({block:n===null?`nearest`:`center`,behavior:`smooth`}),$t(r)},[pe,d]);let me=d===null||pe?0:d.nonce;f(()=>{if(j.trim().length===0&&O.attachments.length===0&&I.length===0&&!k){r.clearDraft(E);return}r.saveDraft(E,{text:j,attachments:O.attachments,quotes:I,open:k,model:re,effort:ie,permission:B})},[r,E,j,O.attachments,I,k,re,ie,B]);let he=N(b),ge=xe(t),K=Se(t),_e=K[K.length-1],ve=X(t),q=Q(t),ye=Te(t),J=ye??_e,Y=!!t.sessionId&&C===void 0,we=he!==null&&he.percent>=l,Z=ne(b),$=Z??t.sessionTitle,Ee=$??t.title,De=$!==void 0&&$!==t.title?t.title:void 0,Oe=Math.max(0,K.length-1),ke=new Set;if(_e&&ke.add(_e),_e&&!be(_e))for(let e of K)be(e)&&ke.add(e);let Ae=Ce(ae?K:K.filter(e=>ke.has(e)));f(()=>{k&&r.ensureProjections(t.sessionId)},[r,k,t.sessionId]),f(()=>{r.ensureContext(t.sessionId)},[r,t.sessionId]),f(()=>{Z===void 0||t.sessionTitle===Z||r.adoptSessionTitle(t,Z)},[r,t,Z]);let je=Je(I,j),Me=async()=>{if(H||je.length===0&&O.attachments.length===0)return;let e=je,n=I,i=O.attachments,a={model:re,effort:ie,permission:B};U(!0),P(``),L([]),R(``),z(``),V(``),O.clear();try{await r.reply(t,e,i,a),A(!1),r.clearDraft(E)}catch(e){P(j),L(n),R(a.model),z(a.effort),V(a.permission),O.restore(i),r.notify(M(e))}finally{U(!1)}},Ne=r.canFile(t);return(0,u.jsxs)(`article`,{className:`db-card${se?` is-filing`:``}`,"data-status":ve,ref:de,children:[(0,u.jsx)(Tt,{rootRef:de,t:i,onQuote:e=>{if(!(G.current!==null&&G.current(e))){if(k){L(t=>[...t,{id:ee(),text:e}]),fe.current?.focus();return}y(e)}}}),(0,u.jsxs)(`div`,{className:`db-card-head`,children:[(0,u.jsx)(`button`,{className:`db-badge is-workspace`,title:t.workspaceTitle,onClick:()=>g(t.workspaceId),children:t.workspaceTitle}),(0,u.jsxs)(`span`,{className:`db-card-titles`,children:[t.sessionId?(0,u.jsx)(`button`,{type:`button`,className:`db-card-title is-link`,title:i(`openSession`),onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:Ee}):(0,u.jsx)(`span`,{className:`db-card-title`,title:Ee,children:Ee}),De===void 0?null:(0,u.jsx)(`span`,{className:`db-card-ask`,title:De,children:De})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),t.sessionId?(0,u.jsx)(Ht,{sessionId:t.sessionId,board:r,t:i}):null,t.sessionId?(0,u.jsx)(rt,{session:b,t:i}):null,(0,u.jsxs)(`span`,{className:`db-status`,children:[(0,u.jsx)(`span`,{className:`db-dot ${Ve(ve)}`}),Be(ve,i)]}),(0,u.jsx)(`span`,{className:`db-time`,children:F(t.updatedAt,i)}),t.filed?null:(0,u.jsxs)(`button`,{className:`db-file-btn${Ne?``:` is-locked`}`,title:Ne?i(`fileAwayHint`,{title:t.workspaceTitle}):i(`fileBlocked`),"aria-label":i(`fileAway`),disabled:se,onClick:()=>{if(!se){if(!Ne){r.notify(i(`fileBlocked`));return}ce(!0),window.setTimeout(()=>r.file(t),200)}},children:[(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`18`,height:`4`,rx:`1`}),(0,u.jsx)(`path`,{d:`M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8`}),(0,u.jsx)(`path`,{d:`M10 13h4`})]}),i(`fileAway`)]})]}),(0,u.jsx)(`div`,{className:`db-turns`,children:Ae.map(e=>(0,u.jsx)(rn,{thread:t,turn:e,index:K.indexOf(e)+1,latest:e.id===_e?.id,pending:e.id===J?.id?C:void 0,elsewhere:e.id===J?.id?w:!1,elsewhereOwner:e.id===J?.id?T:void 0,board:r,t:i,fold:me,onPreviewFile:n=>p(t,e,n),quoteSink:G},e.id))}),ge.length>0?(0,u.jsxs)(`div`,{className:`db-queue`,"data-db-queue":!0,children:[(0,u.jsxs)(`div`,{className:`db-queue-head`,children:[(0,u.jsx)(`span`,{className:`db-queue-title`,children:i(`queueTitle`,{n:ge.length})}),(0,u.jsx)(`span`,{className:`db-queue-hint`,children:i(`queueHint`)})]}),(0,u.jsx)(`ol`,{className:`db-queue-list`,children:ge.map((e,n)=>(0,u.jsxs)(`li`,{className:`db-queue-row`,children:[(0,u.jsx)(`span`,{className:`db-queue-no`,children:n+1}),(0,u.jsx)(`span`,{className:`db-queue-text`,title:e.task,children:te(e.task,120)}),e.attachments&&e.attachments.length>0?(0,u.jsx)(`span`,{className:`db-queue-attach`,children:i(`attachmentsLabel`,{n:e.attachments.length})}):null,e.steering===!0?(0,u.jsx)(`span`,{className:`db-queue-steering`,children:i(`steering`)}):ye===void 0?null:(0,u.jsx)(`button`,{type:`button`,className:`db-queue-steer`,title:i(`steerHint`),onClick:()=>void r.steerQueuedTurn(t,e),children:i(`steerAction`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-queue-cancel`,title:i(`cancelQueued`),"aria-label":i(`cancelQueued`),onClick:()=>r.cancelQueuedTurn(t,e),children:`×`})]},e.id))})]}):null,Oe>0?(0,u.jsx)(`button`,{type:`button`,className:`db-turns-toggle`,onClick:()=>oe(e=>!e),children:ae?i(`collapseTurns`,{n:Oe}):i(`expandTurns`,{n:K.length})}):null,t.turnsTrimmed===void 0?null:(0,u.jsx)(`div`,{className:`db-turns-note`,children:i(`turnsTrimmed`,{n:t.turnsTrimmed})}),(0,u.jsxs)(`div`,{className:`db-actions`,children:[t.sessionId?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:i(`openSession`)}):null,Y?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>A(e=>!e),children:i(`continueFrom`)}):null,ve===`failed`||ve===`stopped`?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>r.retry(t),children:i(`retry`)}):null,t.sessionId?(0,u.jsx)(`button`,{className:`db-btn`,title:i(`reuseSetupHint`),onClick:()=>v(t),children:i(`reuseSetup`)}):null,t.sessionId?(0,u.jsxs)(`span`,{className:`db-fork-wrap`,children:[(0,u.jsx)(`button`,{ref:ue,className:`db-btn${W?` is-open`:``}`,"aria-haspopup":`dialog`,"aria-expanded":W,onClick:()=>{if(_===null){r.redispatch(t,`fork`);return}le(e=>!e)},children:i(`forkFrom`)}),W?(0,u.jsx)(It,{t:i,anchor:ue,title:$??Ee,percent:he?.percent??null,over:we,onCancel:()=>{le(!1),ue.current?.focus()},onFork:()=>{le(!1),r.redispatch(t,`fork`)},onNew:()=>{le(!1),r.handoffNew(t)}}):null]}):null,q?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`button`,{className:`db-stop-btn`,title:i(`stopTurnHint`),onClick:()=>r.stop(t),children:[(0,u.jsx)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`currentColor`,"aria-hidden":!0,children:(0,u.jsx)(`rect`,{x:`6`,y:`6`,width:`12`,height:`12`,rx:`2`})}),i(`stopTurn`)]})]}):null]}),k?(0,u.jsxs)(`div`,{className:`db-reply`,onDragOver:e=>e.preventDefault(),onDrop:O.onDrop,children:[(0,u.jsx)(Ct,{quotes:I,t:i,onRemove:e=>L(t=>t.filter(t=>t.id!==e))}),(0,u.jsx)(`textarea`,{ref:fe,className:`db-ta`,rows:3,value:j,placeholder:i(`replyPlaceholder`),onChange:e=>P(e.target.value),onPaste:O.onPaste,onKeyDown:e=>{(e.metaKey||e.ctrlKey)&&e.key===`Enter`&&(e.preventDefault(),Me())}}),(0,u.jsx)(xt,{items:O.attachments,t:i,onRemove:O.remove}),(0,u.jsxs)(`div`,{className:`db-actions`,style:{marginTop:0},children:[(0,u.jsx)(Et,{t:i,onPick:O.pick,inputRef:O.inputRef,onFiles:O.addFiles}),(0,u.jsx)(vt,{t:i,models:a,permissions:s,model:re,effort:ie,permission:B,current:x,currentPermission:S,permissionDefault:c,onModel:e=>{R(e),z(``)},onEffort:z,onPermission:V}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:H||je.length===0&&O.attachments.length===0,onClick:Me,children:i(`reply`)}),(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{A(!1),P(``),L([]),R(``),z(``),V(``),O.clear()},children:i(`close`)})]})]}):null]})}function tn(e){let[,t]=h(0);f(()=>{if(!e)return;let n=0,r=()=>{n=window.setTimeout(()=>{t(e=>e+1),r()},1e3-Date.now()%1e3+5)};return r(),()=>window.clearTimeout(n)},[e])}function nn(e){let{turn:t,t:n}=e,r=L(t);return tn(!0),(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-spinner`}),(0,u.jsxs)(`span`,{children:[n(`runningHint`),` · `,I(r)]})]})}function rn(e){let{thread:t,turn:n,index:r,latest:i,pending:a,elsewhere:o,elsewhereOwner:s,board:c,t:l,fold:d,onPreviewFile:p,quoteSink:g}=e,[_,v]=h(!1),[y,b]=h(i),x=n.task.length>260||n.task.split(`
`).length>4,S=m(d);f(()=>{d!==S.current&&(S.current=d,b(!1))},[d]);let C=we(t,n),w=n.resumeOf===void 0?0:t.turns.findIndex(e=>e.id===n.resumeOf)+1;return(0,u.jsxs)(`section`,{className:`db-turn`,"data-status":C,"data-turn-id":n.id,children:[(0,u.jsxs)(`div`,{className:`db-turn-meta`,children:[(0,u.jsx)(`span`,{className:`db-turn-no`,children:l(`turnNo`,{n:r})}),w>0?(0,u.jsx)(`span`,{className:`db-turn-tag`,children:l(`resumeTag`,{n:w})}):null,(0,u.jsx)(`span`,{className:`db-turn-time`,children:F(n.createdAt,l)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`span`,{className:`db-turn-status`,children:[(0,u.jsx)(`span`,{className:`db-dot ${Ve(C)}`}),Be(C,l)]})]}),(0,u.jsx)(`div`,{className:`db-task${x&&!_?` is-clamped`:``}`,"data-db-quote-source":!0,children:n.task}),x?(0,u.jsx)(`button`,{className:`db-task-toggle`,onClick:()=>v(e=>!e),children:l(_?`collapse`:`expand`)}):null,n.attachments&&n.attachments.length>0?(0,u.jsxs)(`div`,{className:`db-attach-summary`,children:[(0,u.jsx)(`span`,{className:`db-attach-label`,children:l(`attachmentsLabel`,{n:n.attachments.length})}),n.attachments.map((e,t)=>(0,u.jsx)(Ft,{attachment:e,t:l},`${e.name}-${t}`))]}):null,n.steers&&n.steers.length>0?(0,u.jsx)(`div`,{className:`db-steers`,children:n.steers.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-steer`,children:[(0,u.jsx)(`span`,{className:`db-steer-tag`,children:l(`steerTag`)}),(0,u.jsx)(`span`,{className:`db-steer-text`,children:e.text})]},`${e.at}-${t}`))}):null,(0,u.jsxs)(`div`,{className:`db-turn-answer`,children:[a===void 0?o?(0,u.jsxs)(`div`,{className:`db-pending is-quiet`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:l(`needsInput`)})]}),(0,u.jsx)(`div`,{className:`db-pending-note`,children:s?l(`pendingElsewhere`,{title:s.title}):l(`pendingWaiting`)}),(0,u.jsx)(`div`,{className:`db-pending-actions`,children:(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{t.sessionId&&c.openSessionFromBoard(t.sessionId)},children:l(`answerOpen`)})})]}):C===`queued`?(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-spinner`}),(0,u.jsx)(`span`,{children:l(`turnQueuedHint`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>c.cancelQueuedTurn(t,n),children:l(`cancelQueued`)})]}):C===`running`?(0,u.jsx)(nn,{turn:n,t:l}):C===`needs-input`?(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:l(`needsInputHint`)})]}):null:(0,u.jsx)(st,{thread:t,pending:a,board:c,t:l,quoteSink:g}),n.report?(0,u.jsxs)(`div`,{className:`db-report${y?``:` is-collapsed`}`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-report-head`,"aria-expanded":y,title:l(y?`collapse`:`expand`),onClick:()=>b(e=>!e),children:[(0,u.jsx)(`strong`,{children:`@你`}),(0,u.jsx)(`span`,{children:l(`report`)}),(0,u.jsx)(`svg`,{className:`db-chevron${y?``:` is-collapsed`}`,width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})})]}),(0,u.jsx)(`div`,{className:`db-report-wrap`,children:(0,u.jsx)(`div`,{className:`db-report-inner`,children:(0,u.jsx)(nt,{text:n.report,t:l,onOpenFile:p})})})]}):null,n.error?(0,u.jsx)(`div`,{className:`db-error-text`,"data-db-quote-source":!0,children:n.error}):null,n.status===`stopped`&&!n.report&&!n.error?(0,u.jsx)(`div`,{className:`db-turn-note`,children:l(`turnStopped`)}):null]})]})}function an(e){let{t,board:n,onClose:r}=e,i=n.getSettings(),a=m(null);return f(()=>{let e=e=>{let t=e.target;t instanceof Node&&(a.current?.contains(t)||t instanceof Element&&t.closest(`[data-db="settings-trigger"]`)||r())},t=e=>{e.key===`Escape`&&r()};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[r]),(0,u.jsxs)(`div`,{className:`db-settings`,role:`dialog`,"aria-label":t(`settings`),ref:a,children:[(0,u.jsxs)(`header`,{className:`db-settings-head`,children:[(0,u.jsx)(`span`,{className:`db-settings-icon`,"aria-hidden":!0,children:(0,u.jsxs)(`svg`,{width:`15`,height:`15`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`3.2`}),(0,u.jsx)(`path`,{d:`M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.08A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.08A1.7 1.7 0 0 0 10 3.04V3a2 2 0 1 1 4 0v.08A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.08a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1Z`})]})}),(0,u.jsxs)(`span`,{className:`db-settings-titles`,children:[(0,u.jsx)(`strong`,{children:t(`settings`)}),(0,u.jsx)(`span`,{children:t(`settingsHint`)})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-settings-close`,"aria-label":t(`close`),onClick:r,children:`×`})]}),(0,u.jsxs)(`div`,{className:`db-settings-body`,children:[(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsDefaultMode`)}),(0,u.jsx)(`div`,{className:`db-seg`,role:`group`,"aria-label":t(`settingsDefaultMode`),children:[`new`,`continue`,`fork`].map(e=>(0,u.jsx)(`button`,{type:`button`,"aria-pressed":i.defaultMode===e,className:i.defaultMode===e?`is-active`:``,onClick:()=>n.updateSettings({defaultMode:e}),children:t(e===`new`?`modeNew`:e===`continue`?`modeContinue`:`modeFork`)},e))})]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsThreshold`)}),(0,u.jsx)(`input`,{type:`number`,min:50,max:95,step:5,defaultValue:i.suggestNewAbove,onBlur:e=>n.updateSettings({suggestNewAbove:Number(e.target.value)})},`threshold-${i.suggestNewAbove}`)]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsMaxHandoff`)}),(0,u.jsx)(`input`,{type:`number`,min:500,max:8e3,step:500,defaultValue:i.maxHandoffChars,onBlur:e=>n.updateSettings({maxHandoffChars:Number(e.target.value)})},`handoff-${i.maxHandoffChars}`)]})]}),(0,u.jsxs)(`footer`,{className:`db-settings-foot`,children:[(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>n.resetSettings(),children:t(`settingsReset`)}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,onClick:r,children:t(`close`)})]})]})}function on(e){let{item:t,active:n,index:r,t:i,onPick:a}=e;if(t.kind===`file`){let e=t.path.lastIndexOf(`/`),i=e>=0?t.path.slice(e+1):t.path;e>=0&&t.path.slice(0,e);let o=t.fileKind===`directory`;return(0,u.jsxs)(`button`,{className:`db-mention-item is-file${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsx)(`span`,{className:`db-mention-glyph`,"aria-hidden":!0,children:o?(0,u.jsx)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,u.jsx)(`path`,{d:`M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z`})}):(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]})}),(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:o?`${i}/`:i}),t.path===`${i}${o?`/`:``}`?null:(0,u.jsx)(`span`,{className:`db-mention-sub`,children:o?`${t.path}/`:t.path})]})]})}if(t.kind===`command`||t.kind===`skill`){let e=t.kind===`command`?t:null;return(0,u.jsxs)(`button`,{className:`db-mention-item is-${t.kind}${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsx)(`span`,{className:`db-mention-glyph is-slash`,"aria-hidden":!0,children:`/`}),(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:t.name}),t.description?(0,u.jsx)(`span`,{className:`db-mention-sub`,children:t.description}):null]}),(0,u.jsxs)(`span`,{className:`db-mention-meta`,children:[e?.hint?(0,u.jsx)(`span`,{className:`db-mention-hint`,children:e.hint}):null,t.kind===`skill`&&!t.modelInvocable?(0,u.jsx)(`span`,{className:`db-mention-tag`,children:i(`mentionSkillUserOnly`)}):null]})]})}let o=t.kind===`session`?t:null,s=t.kind===`workspace`?t:null;return(0,u.jsxs)(`button`,{className:`db-mention-item${t.kind===`session`?` is-session`:``}${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:o?o.title:s?.title}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:o?o.workspaceTitle:s?.path})]}),(0,u.jsx)(`span`,{className:`db-mention-meta`,children:o?(0,u.jsxs)(u.Fragment,{children:[o.running?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,(0,u.jsx)(`span`,{children:F(o.lastActiveAt,i)}),o.percent===null?null:(0,u.jsxs)(`span`,{className:`db-mention-ctx`,children:[o.percent,`%`]})]}):(0,u.jsxs)(u.Fragment,{children:[s&&s.runningCount>0?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,(0,u.jsx)(`span`,{children:i(`workspaceSessions`,{n:s?.sessionCount??0})})]})})]})}function sn(e){let{t,kind:n,items:r,index:i,loading:a,drillPath:o,onUp:s,empty:c,onPick:l}=e,d=m(null);if(f(()=>{let e=d.current;if(e===null)return;let t=e.querySelector(`[data-index="${i}"]`);if(t===null)return;let n=e.getBoundingClientRect(),r=t.getBoundingClientRect();r.top<n.top?e.scrollTop-=n.top-r.top:r.bottom>n.bottom&&(e.scrollTop+=r.bottom-n.bottom)},[i,r.length]),r.length===0)return(0,u.jsx)(`div`,{className:`db-mention`,children:(0,u.jsx)(`div`,{className:`db-mention-empty`,children:a?t(`mentionLoading`):c??t(n===`@`?`mentionNoFiles`:n===`/`?`mentionNoCommands`:`mentionEmpty`)})});let p=[],h=null,g=e=>{switch(e.kind){case`session`:return t(`mentionSessions`);case`workspace`:return t(`mentionWorkspaces`);case`file`:return t(`mentionFiles`);case`command`:return t(`mentionCommands`);case`skill`:return t(`mentionSkills`);default:return``}};return r.forEach((e,n)=>{e.kind!==h&&(p.push((0,u.jsx)(`div`,{className:`db-mention-section`,children:g(e)},`section-${e.kind}`)),h=e.kind);let r=e.kind===`session`?`s-${e.id}`:e.kind===`workspace`?`w-${e.workspaceId}`:e.kind===`file`?`f-${e.path}`:e.kind===`command`?`c-${e.name}`:`k-${e.name}`;p.push((0,u.jsx)(on,{item:e,active:n===i,index:n,t,onPick:l},r))}),(0,u.jsxs)(`div`,{className:`db-mention`,role:`listbox`,ref:d,children:[n===`@`&&o?(0,u.jsxs)(`div`,{className:`db-mention-crumb`,children:[s?(0,u.jsx)(`button`,{type:`button`,className:`db-mention-up`,title:t(`mentionUp`),"aria-label":t(`mentionUp`),onMouseDown:e=>{e.preventDefault(),s()},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m12 19V5`}),(0,u.jsx)(`path`,{d:`m5 12 7-7 7 7`})]})}):null,(0,u.jsxs)(`span`,{className:`db-mention-path`,children:[`@`,o]})]}):null,p,(0,u.jsx)(`div`,{className:`db-mention-foot`,children:t(`mentionHint`)})]})}function cn(e){let{t,rows:n,totalSessions:r,selectedId:i,auto:a,onPick:o,onClose:s}=e,[c,l]=h(``),[d,m]=h(20);f(()=>{m(20)},[c,n]);let g=c.trim(),_=p(()=>{if(g.length===0)return n;let e=g.toLowerCase();return n.filter(t=>t.displayTitle.toLowerCase().includes(e))},[n,g]),v=_.slice(0,d),y=_.length-v.length,b=Math.max(0,r-n.length),x=g.length>0?t(`targetMatched`,{n:_.length,total:n.length}):b>0?`${t(`targetCount`,{n:n.length})} · ${t(`targetHidden`,{n:b})}`:t(`targetCount`,{n:n.length}),S=()=>{y<=0||m(e=>e+20)};return(0,u.jsxs)(`div`,{className:`db-picker db-picker-target`,role:`listbox`,"aria-label":t(`targetPick`),children:[(0,u.jsxs)(`div`,{className:`db-picker-search`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:c,placeholder:t(`targetSearch`),"aria-label":t(`targetSearch`),onChange:e=>l(e.target.value),onMouseDown:e=>e.stopPropagation(),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),s();return}if(e.key===`Enter`){e.preventDefault();let t=_[0];t&&(o(t.id),s())}}}),c.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`targetSearchClear`),onMouseDown:e=>e.preventDefault(),onClick:()=>l(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-picker-note`,children:x}),(0,u.jsxs)(`div`,{className:`db-picker-list`,onScroll:e=>{let t=e.currentTarget;y>0&&t.scrollTop+t.clientHeight>=t.scrollHeight-32&&S()},children:[g.length===0?(0,u.jsx)(`button`,{className:`db-mention-item${i===``?` is-active`:``}`,role:`option`,"aria-selected":i===``,onMouseDown:e=>{e.preventDefault(),o(``),s()},children:(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:a?t(`targetAuto`,{title:a.displayTitle}):t(`targetAutoEmpty`)}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:t(`autoSession`)})]})}):null,(0,u.jsx)(`div`,{className:`db-mention-section`,children:t(`mentionSessions`)}),n.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`noTarget`)}):null,n.length>0&&_.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`targetSearchEmpty`)}):null,v.map(e=>{let n=N(e);return(0,u.jsxs)(`button`,{className:`db-mention-item is-session${i===e.id?` is-active`:``}`,role:`option`,"aria-selected":i===e.id,onMouseDown:t=>{t.preventDefault(),o(e.id),s()},children:[(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:e.displayTitle}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:F(B(e),t)})]}),(0,u.jsxs)(`span`,{className:`db-mention-meta`,children:[e.running?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,n?(0,u.jsxs)(`span`,{className:`db-mention-ctx`,children:[n.percent,`%`]}):null]})]},e.id)})]}),y>0?(0,u.jsx)(`button`,{type:`button`,className:`db-picker-more`,onMouseDown:e=>e.preventDefault(),onClick:S,children:t(`targetMore`,{n:y})}):null]})}function ln(e){let{t,choice:n,sources:r,onPick:i,onClose:a}=e,[o,s]=h(``),[c,l]=h(20);f(()=>{l(20)},[o,r]);let d=o.trim().toLowerCase(),m=p(()=>d.length===0?r:r.filter(e=>`${e.title} ${e.workspaceTitle}`.toLowerCase().includes(d)),[r,d]),g=m.slice(0,c),_=m.length-g.length,v=d.length>0?t(`handoffMatched`,{n:m.length,total:r.length}):t(`handoffCount`,{n:r.length}),y=(e,t,n,r,i)=>(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-item${r?` is-active`:``}`,role:`option`,"aria-selected":r,onMouseDown:e=>{e.preventDefault(),i()},children:(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:t}),n?(0,u.jsx)(`span`,{className:`db-mention-sub`,children:n}):null]})},e);return(0,u.jsxs)(`div`,{className:`db-picker db-picker-target db-handoff-menu`,role:`listbox`,"aria-label":t(`handoffPick`),children:[(0,u.jsxs)(`div`,{className:`db-picker-search`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:o,placeholder:t(`handoffSearch`),"aria-label":t(`handoffSearch`),onChange:e=>s(e.target.value),onMouseDown:e=>e.stopPropagation(),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),a();return}if(e.key===`Enter`){e.preventDefault();let t=m[0];t&&i(t.sessionId)}}}),o.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onMouseDown:e=>e.preventDefault(),onClick:()=>s(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-picker-note`,children:v}),(0,u.jsxs)(`div`,{className:`db-picker-list`,onScroll:e=>{let t=e.currentTarget;_>0&&t.scrollTop+t.clientHeight>=t.scrollHeight-32&&l(e=>e+20)},children:[r.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`handoffEmpty`)}):null,r.length>0&&m.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`handoffSearchEmpty`)}):null,g.map(e=>y(e.sessionId,e.title,`${t(`handoffMeta`,{workspace:e.workspaceTitle,time:F(e.at,t)})}${e.percent===null?``:` · ${e.percent}%`}`,n===e.sessionId,()=>i(e.sessionId)))]}),_>0?(0,u.jsx)(`button`,{type:`button`,className:`db-picker-more`,onMouseDown:e=>e.preventDefault(),onClick:()=>l(e=>e+20),children:t(`targetMore`,{n:_})}):null,(0,u.jsx)(`div`,{className:`db-mention-foot`,children:t(`handoffMenuHint`)})]})}function un(e){let{t,board:n,workspaces:r,sessions:i,settings:a,models:o,modelDefault:s,permissions:c,permissionDefault:l,agents:d,workspaceId:g,onWorkspace:_,prefill:v,quote:y}=e,b=n.draftOf(`composer`),[x,S]=h(b?.text??``),[C,w]=h(b?.mode??a.defaultMode),[T,E]=h(b?.targetSessionId??``),[D,O]=h(null),[k,A]=h(0),[j,te]=h([]),[ne,P]=h([]),[I,L]=h([]),[re,R]=h(!1),[ie,z]=h(null),[V,H]=h(b?.handoff===void 0?{status:`idle`}:{status:`ready`,source:b.handoff.source,text:b.handoff.text}),[U,ae]=h(!1),W=m(0),[le,ue]=h(b?.model??``),[de,fe]=h(b?.effort??``),[G,pe]=h(b?.permission??``),[me,he]=h(b?.agent??``),[_e,ve]=h(!1),[q,ye]=h(!1),[be,J]=h(!1),Y=bt(n,t,b?.attachments),[xe,Se]=h(b?.quotes??[]),Ce=m(null),we=m(g),X=r.find(e=>e.workspaceId===g);f(()=>{g&&!X&&r.length>0&&_(null)},[g,X,r.length,_]),f(()=>{if(!q&&!be)return;let e=()=>{ye(!1),J(!1)};return document.addEventListener(`mousedown`,e),()=>document.removeEventListener(`mousedown`,e)},[q,be]),f(()=>{y!==null&&(Se(e=>[...e,{id:ee(),text:y.text}]),Ce.current?.focus())},[y]),f(()=>{let e=we.current;we.current=g,!(e===null||e===g)&&(S(e=>se(e)),O(null),A(0),te([]),P([]),L([]))},[g]),f(()=>{if(x.trim().length===0&&Y.attachments.length===0&&xe.length===0&&T.length===0&&C===a.defaultMode&&me.length===0&&V.status===`idle`){n.clearDraft(`composer`);return}n.saveDraft(`composer`,{text:x,attachments:Y.attachments,quotes:xe,mode:C,targetSessionId:T,model:le,effort:de,permission:G,agent:me,...V.status===`ready`?{handoff:{source:V.source,text:V.text}}:{}})},[n,x,Y.attachments,xe,C,T,le,de,G,me,V,a.defaultMode]),f(()=>{T.length!==0&&Object.keys(i.byId).length!==0&&(i.byId[T]||E(``))},[i,T]);let Te=p(()=>{let e=[];for(let t of r)for(let n of t.sessionIds){let r=i.byId[n];!r||r.blank||e.push({row:r,workspace:t})}return e.sort((e,t)=>B(t.row)-B(e.row)),e},[r,i]),Z=p(()=>(X?.sessionIds??[]).map(e=>i.byId[e]).filter(Boolean).filter(e=>!e.blank).sort((e,t)=>B(t)-B(e)),[X,i]),Q=Z.find(e=>!e.running)??Z[0]??null,$=T?i.byId[T]??null:Q,Ee=N($),De=ht(i,C===`new`?void 0:$?.id,s),Oe=gt(i,C===`new`?void 0:$?.id),ke=_t(i,C===`new`?void 0:$?.id),Ae=m(new Set);f(()=>{let e=C===`new`?void 0:$?.id;!e||Ae.current.has(e)||(Ae.current.add(e),n.ensureProjections(e))},[n,C,$?.id]);let je=V.status!==`idle`,Me=V.status===`ready`,Ne=p(()=>Te.map(e=>({sessionId:e.row.id,title:e.row.displayTitle,workspaceTitle:e.workspace.title,workspacePath:e.workspace.path,at:B(e.row),percent:N(e.row)?.percent??null})),[Te]),Pe=async e=>{let r=W.current+1;W.current=r,H({status:`loading`,source:e});try{let i=await n.readSessionEvents(e.sessionId);if(W.current!==r)return;let o=ge({sessionId:e.sessionId,title:e.title,workspaceTitle:e.workspaceTitle,when:F(e.at,t),events:i.events,workspacePath:e.workspacePath,budget:a.maxHandoffChars,partial:i.partial});if(o.length===0)throw Error(t(`handoffEmptySession`));H({status:`ready`,source:e,text:o})}catch(t){if(W.current!==r)return;H({status:`error`,source:e,message:M(t)})}},Fe=e=>{if(J(!1),V.status===`ready`&&V.source.sessionId===e)return;let t=e===`none`?void 0:Ne.find(t=>t.sessionId===e);if(!t){W.current+=1,H({status:`idle`});return}Pe(t)},Ie=()=>{W.current+=1,H({status:`idle`}),J(!1),ae(!1)},Le=e=>{let t=Ne.find(t=>t.sessionId===e);if(t!==void 0)return t;let n=i.byId[e];if(n===void 0)return;let a=r.find(t=>t.sessionIds.includes(e));return{sessionId:e,title:n.displayTitle,workspaceTitle:a===void 0?``:K(a),workspacePath:a?.path??``,at:B(n),percent:N(n)?.percent??null}};f(()=>{if(v){if(_(v.workspaceId),J(!1),ye(!1),v.kind===`continue`)E(v.sessionId),w(`continue`);else{E(``),w(`new`);let e=ht(i,v.sessionId,s);ue(e===null?``:`${e.provider}/${e.model}`),fe(e?.reasoningEffort??``),pe(gt(i,v.sessionId)??``),he(v.agentPreset??_t(i,v.sessionId)??``);let t=Le(v.sessionId);t===void 0?(W.current+=1,H({status:`idle`})):Pe(t)}window.requestAnimationFrame(()=>{Ce.current?.focus()})}},[v?.nonce]);let Re=p(()=>{if(!D||D.kind!==`#`)return[];let e=D.query.trim().toLowerCase(),t=t=>e.length===0||t.toLowerCase().includes(e),n=Te.filter(e=>t(`${e.row.displayTitle} ${e.workspace.title}`)).sort((e,t)=>{let n=e.workspace.workspaceId===g?0:1,r=t.workspace.workspaceId===g?0:1;return n===r?B(t.row)-B(e.row):n-r}).slice(0,5).map(e=>({kind:`session`,id:e.row.id,title:e.row.displayTitle,workspaceId:e.workspace.workspaceId,workspaceTitle:e.workspace.title,lastActiveAt:B(e.row),percent:N(e.row)?.percent??null,running:e.row.running}));return[...r.filter(e=>t(`${e.title} ${e.path}`)).map(e=>{let t=e.sessionIds.map(e=>i.byId[e]).filter(Boolean);return{kind:`workspace`,workspaceId:e.workspaceId,title:K(e),path:e.path,sessionCount:t.length,runningCount:t.filter(e=>e.running).length,lastActiveAt:t.reduce((e,t)=>Math.max(e,B(t)),0)}}).sort((e,t)=>t.lastActiveAt-e.lastActiveAt).slice(0,6),...n]},[D,Te,r,i,g]);f(()=>{if(!D||D.kind!==`@`)return;if(!g){te([]),R(!1);return}let e=new AbortController;R(!0);let t=window.setTimeout(()=>{n.loadFileReferences(g,D.query,D.quoted===!0,e.signal).then(t=>{e.signal.aborted||te(t)}).finally(()=>{e.signal.aborted||R(!1)})},100);return()=>{window.clearTimeout(t),e.abort()}},[D?.kind,D?.query,D?.quoted,g,n]);let ze=C===`new`?``:T||Q?.id||``;f(()=>{if(!D||D.kind!==`/`)return;if(!g||C!==`new`&&ze.length===0){P([]),L([]),R(!1);return}let e=new AbortController;return R(!0),n.loadCommandsAndSkills(g,ze.length>0?ze:null,e.signal).then(t=>{e.signal.aborted||(P(t.commands),L(t.skills))}).finally(()=>{e.signal.aborted||R(!1)}),()=>e.abort()},[D?.kind,g,C,ze,n]);let Be=p(()=>{if(!D)return[];if(D.kind===`#`)return Re;let e=D.query.trim().toLowerCase(),n=t=>e.length===0||t.toLowerCase().includes(e);if(D.kind===`@`)return j.filter(e=>n(e.path));let r=[{kind:`command`,name:`model`,description:t(`commandModelHint`),attachments:!1},{kind:`command`,name:`file`,description:t(`commandFileHint`),attachments:!1}].filter(e=>n(`${e.name} ${e.description??``}`)),i=ne.filter(e=>n(`${e.name} ${e.description??``}`)).map(e=>e),a=I.filter(e=>n(`${e.name} ${e.description??``}`)).map(e=>e);return[...r,...i,...a]},[D,Re,j,ne,I,t]),Ve=e=>{if(e===`model`&&(o?.length??0)===0){n.notify(t(`modelUnavailable`));return}if(e===`permission`&&(c?.length??0)===0){n.notify(t(`permissionUnavailable`));return}z({kind:e,nonce:Date.now()})},He=D?.kind===`@`&&D.query.includes(`/`)?D.query.slice(0,D.query.lastIndexOf(`/`)+1):void 0;f(()=>{A(e=>Math.min(e,Math.max(0,Be.length-1)))},[Be.length]);let Ue=()=>{if(!D||D.kind!==`@`||He===void 0)return;let e=He.replace(/\/+$/u,``),t=e.lastIndexOf(`/`),n=t>=0?e.slice(0,t+1):``,r=n.length>0?D.quoted?`@"${n}`:`@${n}`:`@`;S(x.slice(0,D.start)+r+x.slice(D.caret)),O({kind:`@`,start:D.start,caret:D.start+r.length,query:n,quoted:D.quoted===!0}),A(0),window.requestAnimationFrame(()=>{let e=Ce.current;e&&(e.focus(),e.setSelectionRange(D.start+r.length,D.start+r.length))})},We=async e=>{if(!D)return;let r=D.start,i=D.caret,a=()=>{O(null),A(0)},o=e=>{let t=x.slice(0,r)+e+x.slice(i);return S(t),a(),window.requestAnimationFrame(()=>{let t=Ce.current;if(!t)return;t.focus();let n=r+e.length;t.setSelectionRange(n,n)}),t};if(e.kind===`file`){let t=ce(e.path,e.fileKind,D.quoted===!0);if(t===void 0)return;if(e.fileKind===`directory`){S(x.slice(0,r)+t+x.slice(i)),O({kind:`@`,start:r,caret:r+t.length,query:`${e.path}/`,quoted:t.startsWith(`@"`)}),A(0),window.requestAnimationFrame(()=>{let e=Ce.current;e&&(e.focus(),e.setSelectionRange(r+t.length,r+t.length))});return}o(t);return}if(e.kind===`skill`){o(`/${e.name} `);return}if(e.kind===`command`){let r=await n.commandSessionId(X?.workspaceId??null,C===`new`?null:T||Q?.id||null);if(e.name===`model`){o(``),Ve(`model`);return}if(e.name===`file`){o(``),Y.pick();return}if(e.name===`permission`){o(``),Ve(`permission`);return}if(e.attachments===!1&&Y.attachments.length>0){n.notify(t(`commandAttachmentsUnsupported`));return}if(e.hint===void 0){if(!r){n.notify(t(`commandNeedsWorkspace`));return}let i=o(``);try{let t=await n.executeCommand(r,`/${e.name}`,Y.attachments);t.length>0&&n.notify(t),i.trim().length===0&&Y.clear()}catch(e){n.notify(M(e))}return}o(`/${e.name} `);return}S(x.slice(0,r)+x.slice(i)),a(),e.kind===`session`?(_(e.workspaceId),E(e.id),w(`continue`)):(_(e.workspaceId),E(``),w(`new`)),window.requestAnimationFrame(()=>{let e=Ce.current;e&&(e.focus(),e.setSelectionRange(r,r))})},Ge=()=>{E(``),w(`new`),Ie()},Ke=()=>{_(null),E(``),w(`new`),Ie()},qe=async()=>{let e=x.trim(),r=Je(xe,e);if(_e||!X||r.length===0&&Y.attachments.length===0)return;let i=Y.attachments,a=xe;ve(!0);try{if(a.length===0&&e.startsWith(`/`)){let e=ne,a=I;if(e.length===0&&a.length===0){let t=await n.loadCommandsAndSkills(X.workspaceId,C===`new`?null:T||Q?.id||null);e=t.commands,a=t.skills}let o=r.slice(1).split(/\s+/u)[0]??``,s=e.find(e=>e.name===o);if(s!==void 0){let e=r.slice(1+o.length).trim();if(o===`model`){S(``),O(null),Ve(`model`);return}if(o===`file`){S(``),O(null),Y.pick();return}if(o===`permission`&&e.length===0){S(``),O(null),Ve(`permission`);return}if(!s.attachments&&i.length>0){n.notify(t(`commandAttachmentsUnsupported`));return}let a=await n.commandSessionId(X.workspaceId,C===`new`?null:T||Q?.id||null);if(!a){n.notify(t(`commandNeedsWorkspace`));return}try{let e=await n.executeCommand(a,r,i);e.length>0&&n.notify(e),S(``),O(null),Y.clear()}catch(e){n.notify(M(e))}return}}await n.dispatch({workspaceId:X.workspaceId,workspaceTitle:K(X),task:r.length>0?r:`请看附件。`,mode:C,sessionId:C===`new`?void 0:T||Q?.id,...C===`new`?{reuseSessionId:n.draftSessionIdFor(X.workspaceId)}:{},...C===`new`&&Me?{handoff:{text:V.text}}:{},...C===`new`&&me.length>0?{agentPreset:me}:{},attachments:i,controls:{model:le,effort:de,permission:G}}),S(``),Se([]),O(null),Y.clear(),n.clearDraft(`composer`),Ie()}catch{}finally{ve(!1)}},Ye=C===`new`&&je&&!Me,Xe=V.status===`idle`?t(`handoffPick`):V.status===`loading`?t(`handoffGenerating`):V.status===`error`?t(`handoffFailed`):t(`handoffChip`,{title:V.source.title}),Ze=V.status===`idle`?t(`handoffNone`):V.status===`loading`?t(`handoffGeneratingHint`,{title:V.source.title}):V.status===`error`?t(`handoffFailedHint`,{message:V.message}):t(`handoffChip`,{title:V.source.title}),Qe=!!X&&!_e&&!Ye&&(x.trim().length>0||Y.attachments.length>0||xe.length>0)&&(C===`new`||!!(T||Q)),$e=``,et=!1;return X?Ye?($e=V.status===`error`?t(`handoffFailedHint`,{message:V.message}):t(`handoffNeedReady`),et=!0):C===`new`?$e=``:$?Ee!==null&&Ee.percent>=a.suggestNewAbove&&($e=t(`suggestNew`,{percent:Ee.percent}),et=!0):($e=t(`noTarget`),et=!0):$e=t(`noWorkspace`),(0,u.jsxs)(`div`,{className:`db-composer`,children:[(0,u.jsxs)(`div`,{className:`db-composer-box`,onDragOver:e=>e.preventDefault(),onDrop:Y.onDrop,children:[(0,u.jsxs)(`div`,{className:`db-composer-head`,children:[(0,u.jsx)(`div`,{className:`db-modes`,role:`tablist`,children:[`new`,`continue`,`fork`].map(e=>(0,u.jsx)(`button`,{role:`tab`,"aria-selected":C===e,className:`db-mode${C===e?` is-active`:``}`,onClick:()=>w(e),children:t(e===`new`?`modeNew`:e===`continue`?`modeContinue`:`modeFork`)},e))}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(yt,{t,agents:d,value:me,mode:C,current:ke,onChange:he,onRefresh:()=>n.refreshAgents()})]}),X?(0,u.jsxs)(`span`,{className:`db-target`,children:[(0,u.jsxs)(`span`,{className:`db-target-chip`,children:[(0,u.jsxs)(`span`,{className:`db-target-label`,title:X.path,children:[`#`,K(X)]}),(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`clearWorkspace`),title:t(`clearWorkspace`),onClick:Ke,children:`×`})]}),C!==`new`&&$?(0,u.jsxs)(`span`,{className:`db-target-chip is-session`,children:[(0,u.jsxs)(`span`,{className:`db-target-session`,title:$.displayTitle,children:[`「`,$.displayTitle,`」`]}),(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`clearSession`),title:t(`clearSession`),onClick:Ge,children:`×`})]}):null,C===`new`?(0,u.jsxs)(`span`,{className:`db-handoff-wrap`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`span`,{className:`db-handoff-chip${je?``:` is-off`}${V.status===`error`?` is-error`:``}${V.status===`loading`?` is-busy`:``}`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-handoff-btn`,"aria-label":t(`handoffPick`),"aria-expanded":be,title:Ze,onClick:e=>{e.stopPropagation(),J(e=>!e)},children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M4 6h9a3 3 0 0 1 3 3v9`}),(0,u.jsx)(`path`,{d:`m13 15 3 3 3-3`})]}),(0,u.jsx)(`span`,{className:`db-handoff-title`,children:Xe}),(0,u.jsx)(`span`,{className:`db-caret`,children:`▾`})]}),V.status===`ready`?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-act`,"aria-label":t(`handoffPreview`),title:t(`handoffPreview`),onClick:e=>{e.stopPropagation(),ae(!0)},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`2.6`})]})}):null,V.status===`error`?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-act`,"aria-label":t(`handoffRetry`),title:t(`handoffRetry`),onClick:e=>{e.stopPropagation(),Pe(V.source)},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M20 11a8 8 0 1 0-2.3 5.7`}),(0,u.jsx)(`path`,{d:`M20 5v6h-6`})]})}):null,je?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-x`,"aria-label":t(`handoffClear`),title:t(`handoffClear`),onClick:e=>{e.stopPropagation(),Ie()},children:`×`}):null]}),be?(0,u.jsx)(`span`,{onMouseDown:e=>e.stopPropagation(),children:(0,u.jsx)(ln,{t,choice:je?V.source.sessionId:`none`,sources:Ne,onPick:Fe,onClose:()=>J(!1)})}):null]}):null]}):null,(0,u.jsx)(Ct,{quotes:xe,t,onRemove:e=>Se(t=>t.filter(t=>t.id!==e))}),(0,u.jsx)(xt,{items:Y.attachments,t,onRemove:Y.remove}),(0,u.jsx)(`textarea`,{ref:Ce,className:`db-composer-ta`,rows:2,value:x,placeholder:t(`composerPlaceholder`),onPaste:Y.onPaste,onChange:e=>{let t=e.target.value;if(S(t),e.nativeEvent.isComposing){O(null),A(0);return}O(oe(t,e.target.selectionStart??t.length)),A(0)},onKeyDown:e=>{if(D){if(e.key===`ArrowDown`){e.preventDefault(),A(e=>Math.min(Be.length-1,e+1));return}if(e.key===`ArrowUp`){e.preventDefault(),A(e=>Math.max(0,e-1));return}if(e.key===`Enter`){e.preventDefault();let t=Be[k];t&&We(t);return}if(e.key===`Escape`){e.preventDefault(),O(null);return}}(e.metaKey||e.ctrlKey)&&e.key===`Enter`&&(e.preventDefault(),qe())}}),D?(0,u.jsx)(sn,{t,kind:D.kind,items:Be,index:k,loading:re,drillPath:D.kind===`@`?He:void 0,onUp:D.kind===`@`&&He!==void 0?Ue:void 0,empty:!X&&D.kind!==`#`?t(`mentionNoWorkspace`):void 0,onPick:e=>{We(e)}}):null,(0,u.jsxs)(`div`,{className:`db-composer-bar`,children:[(0,u.jsx)(Et,{t,onPick:Y.pick,inputRef:Y.inputRef,onFiles:Y.addFiles}),(0,u.jsx)(vt,{t,models:o,permissions:c,model:le,effort:de,permission:G,current:De,currentPermission:Oe,permissionDefault:l,request:ie,onModel:e=>{ue(e),fe(``)},onEffort:fe,onPermission:pe}),X?C===`new`?null:(0,u.jsxs)(`span`,{className:`db-target-wrap`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`button`,{className:`db-target-btn`,"aria-label":t(`targetPick`),title:$===null?t(`targetPick`):C===`fork`?t(`targetHintFork`,{title:$.displayTitle}):t(`targetHintContinue`,{title:$.displayTitle,time:F(B($),t)}),onClick:e=>{e.stopPropagation(),ye(e=>!e)},children:[(0,u.jsx)(`span`,{className:`db-target-btn-title`,children:$?$.displayTitle:t(`noTarget`)}),$?(0,u.jsxs)(`span`,{className:`db-target-btn-meta`,children:[F(B($),t),Ee?` · ${Ee.percent}%`:``]}):null,(0,u.jsx)(`span`,{className:`db-caret`,children:`▾`})]}),q?(0,u.jsx)(`span`,{onMouseDown:e=>e.stopPropagation(),children:(0,u.jsx)(cn,{t,rows:Z,totalSessions:X?.sessionIds.length??0,selectedId:T,auto:Q,onPick:e=>E(e),onClose:()=>ye(!1)})}):null]}):null,$e.length>0?(0,u.jsx)(`span`,{className:`db-hint${et?` is-warn`:``}`,children:$e}):(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!Qe,onClick:qe,children:t(`send`)})]})]}),U&&V.status===`ready`?(0,u.jsx)(dn,{t,title:V.source.title,text:V.text,onChange:e=>H({status:`ready`,source:V.source,text:e}),onRegenerate:()=>{ae(!1),Pe(V.source)},onClose:()=>ae(!1)}):null]})}function dn(e){let{t,title:n,text:r,onChange:i,onRegenerate:a,onClose:o}=e;return f(()=>{let e=e=>{e.key===`Escape`&&o()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[o]),(0,u.jsx)(`div`,{className:`db-modal-mask`,onMouseDown:o,children:(0,u.jsxs)(`div`,{className:`db-modal db-handoff-preview`,role:`dialog`,"aria-modal":`true`,"aria-label":t(`handoffPreviewTitle`,{title:n}),onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{children:t(`handoffPreviewTitle`,{title:n})}),(0,u.jsx)(`span`,{children:t(`handoffPreviewHint`)})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":t(`close`),onClick:o,children:`×`})]}),(0,u.jsx)(`textarea`,{className:`db-handoff-preview-text`,value:r,onChange:e=>i(e.target.value),spellCheck:!1}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:a,children:t(`handoffPreviewReset`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,onClick:o,children:t(`close`)})]})]})})}const fn=e=>e,pn=new Map,mn=e=>e(pn);function hn(e){let{t,running:n,waiting:r,done:i,failed:a,stopped:o}=e,s=[{status:`running`,value:n},{status:`needs-input`,value:r},{status:`done`,value:i},{status:`failed`,value:a},{status:`stopped`,value:o}].filter(e=>e.value>0);return s.length===0?null:(0,u.jsx)(`span`,{className:`db-tally`,children:s.map(e=>{let n=Be(e.status,t);return(0,u.jsxs)(`span`,{className:`db-tally-item`,role:`img`,"aria-label":`${n} ${e.value}`,title:`${n} ${e.value}`,children:[(0,u.jsx)(`span`,{className:`db-dot ${Ve(e.status)}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{className:`db-tally-value`,"aria-hidden":!0,children:e.value})]},e.status)})})}function gn({size:e=11}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M4 5h16l-6 7v6l-4 2v-8Z`})})}const _n=[`all`,`running`,`needs-input`,`done`,`failed`,`stopped`];function vn(e,t){return t(e===`all`?`statusAll`:e===`running`?`running`:e===`needs-input`?`needsInput`:e===`done`?`done`:e===`failed`?`failed`:`stopped`)}function yn(e){let{t,value:n,onChange:r}=e,[i,a]=h(!1);return(0,u.jsx)(pt,{t,label:t(`taskFilter`),glyph:(0,u.jsx)(gn,{}),value:vn(n,t),hideLabel:!0,open:i,onOpenChange:a,children:e=>(0,u.jsx)(`div`,{className:`db-popup-list`,children:_n.map(i=>(0,u.jsx)(mt,{active:i===n,title:vn(i,t),onPick:()=>{r(i),e()}},i))})})}function bn(e){let{t,runtime:n}=e,r=n.board,i=n.ctx,a=g(r.subscribe,r.getSnapshot),o=e.useWorkspaces(fn),s=e.useSessions(fn),c=(e.useSessionStatus??mn)(fn),[l,_]=h(!1),[v,y]=h(null),[b,x]=h(!1),[S,C]=h(null),[T,E]=h(null),D=m(0),[O,k]=h(null),A=m(0),[ee,j]=h(``),[M,te]=h(``),[ne,N]=h(``),[P,F]=h(`all`),[,I]=h(0),L=m(null),re=m(void 0),R=d(()=>_(!1),[]);f(()=>{r.enterBoard();let e=()=>{try{window.sessionStorage.setItem(w,String(Date.now()))}catch{}};e();let t=window.setInterval(e,4e3);return()=>{window.clearInterval(t),r.panelOpen=!1}},[r]),f(()=>{let e=window.setInterval(()=>I(e=>e+1),15e3);return()=>window.clearInterval(e)},[]),f(()=>()=>{L.current!==null&&window.clearTimeout(L.current)},[]);let ie=r.getUi(),z=a.focus??null,B=o?.items??[],V=a.threads,H=V.filter(e=>!e.filed),U={running:0,waiting:0,done:0,failed:0,stopped:0};for(let e of H){let t=X(e);t===`queued`||t===`running`?U.running+=1:t===`needs-input`?U.waiting+=1:t===`done`?U.done+=1:t===`failed`?U.failed+=1:t===`stopped`&&(U.stopped+=1)}let ae=r.getSettings(),oe=(()=>{let e=ne.trim();return H.filter(t=>{if(P!==`all`){let e=X(t);if(!(P===`running`?e===`running`||e===`queued`:e===P))return!1}return ve(t,e)})})(),se=p(()=>{let e=new Map;for(let t of V){if(!t.filed)continue;let n=B.find(e=>e.workspaceId===t.workspaceId),r=t.filedAt??t.updatedAt,i=e.get(t.workspaceId);if(i){i.threads.push(t),i.lastAt=Math.max(i.lastAt,r);continue}e.set(t.workspaceId,{workspaceId:t.workspaceId,title:n?K(n):t.workspaceTitle,path:n?.path??``,lastAt:r,threads:[t]})}return[...e.values()].map(e=>({...e,threads:e.threads.sort((e,t)=>(t.filedAt??0)-(e.filedAt??0))})).sort((e,t)=>t.lastAt-e.lastAt)},[V,B]),ce=v?se.find(e=>e.workspaceId===v):void 0,W=ce??(b?re.current:void 0);f(()=>{ce&&(re.current=ce)},[ce]);let le=e=>{L.current!==null&&(window.clearTimeout(L.current),L.current=null),x(!1),y(e)},ue=()=>{v!==null&&(x(!0),L.current=window.setTimeout(()=>{L.current=null,y(null),x(!1)},180))},de=e=>{C({kind:`continue`,workspaceId:e.workspaceId,sessionId:e.sessionId??``,nonce:D.current+=1}),ue()},fe=e=>{e.sessionId&&C({kind:`reuse`,workspaceId:e.workspaceId,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset},nonce:D.current+=1})},G=e=>{let t=(ce?.threads??[]).filter(t=>t.id!==e.id).length;r.restore(e),t===0&&ue()};return(0,u.jsxs)(`div`,{className:`db-root`,children:[(0,u.jsxs)(`header`,{className:`db-head`,children:[(0,u.jsxs)(`div`,{children:[(0,u.jsx)(`h1`,{className:`db-title`,children:t(`panel`)}),(0,u.jsxs)(`div`,{className:`db-sub`,children:[t(`subtitle`,{workspaces:B.length,running:U.running}),U.waiting>0?` · ${t(`headerPending`,{n:U.waiting})}`:``]})]}),(0,u.jsxs)(`div`,{className:`db-head-actions`,children:[(0,u.jsx)(`button`,{className:`db-btn`,title:t(`refreshTitle`),onClick:()=>{i.sessions.refresh().catch(()=>void 0)},children:t(`refreshTitle`)}),(0,u.jsx)(`button`,{className:`db-btn`,"data-db":`settings-trigger`,onClick:()=>_(e=>!e),children:t(`settings`)})]})]}),l?(0,u.jsx)(an,{t,board:r,onClose:R}):null,(0,u.jsx)(Mt,{t,workspaces:B,sessions:s,statuses:c,collapsed:ie.workspaceCollapsed,selectedId:ie.selectedWorkspaceId,query:ee,onQuery:j,onToggle:()=>r.setWorkspaceCollapsed(!ie.workspaceCollapsed),onSelect:e=>r.selectWorkspace(e)}),se.length>0?(0,u.jsx)(Nt,{t,folders:se,collapsed:ie.filedCollapsed,query:M,onQuery:te,onToggle:()=>r.setFiledCollapsed(!ie.filedCollapsed),onOpen:le}):null,(0,u.jsxs)(`section`,{className:`db-feedzone`,children:[(0,u.jsxs)(jt,{title:t(`tasksZone`),count:oe.length,glyph:(0,u.jsx)(At,{}),children:[(0,u.jsx)(hn,{t,running:U.running,waiting:U.waiting,done:U.done,failed:U.failed,stopped:U.stopped}),(0,u.jsx)(Ot,{value:ne,placeholder:t(`taskSearch`),clearLabel:t(`searchClear`),onChange:N}),(0,u.jsx)(yn,{t,value:P,onChange:F})]}),(0,u.jsxs)(`main`,{className:`db-feed`,children:[a.error?(0,u.jsx)(`div`,{className:`db-error`,children:a.error}):null,H.length===0?(0,u.jsxs)(`div`,{className:`db-empty`,children:[(0,u.jsx)(`strong`,{children:B.length===0?t(`emptyWorkspaces`):V.length===0?t(`emptyTitle`):t(`emptyFiledTitle`)}),B.length===0?null:(0,u.jsx)(`span`,{children:V.length===0?t(`emptyBody`):t(`emptyFiledBody`)})]}):oe.length===0?(0,u.jsxs)(`div`,{className:`db-empty is-inline`,children:[(0,u.jsx)(`strong`,{children:t(`searchEmptyTasks`)}),(0,u.jsx)(`span`,{children:`「${ne.trim()}」`})]}):oe.map(e=>(0,u.jsx)(en,{thread:e,sessions:s,board:r,t,models:a.models??null,modelDefault:a.modelDefault??null,permissions:a.permissions??null,permissionDefault:a.permissionDefault??``,suggestNewAbove:ae.suggestNewAbove,focus:z,onPreviewFile:(e,t,n,r)=>{e.sessionId&&E({sessionId:e.sessionId,path:n,...r===void 0?{}:{line:r},...t.agentTurn===void 0?{}:{agentTurn:t.agentTurn},...t.promptSeq===void 0?{}:{promptSeq:t.promptSeq}})},onSelectWorkspace:e=>r.selectWorkspace(e),onReuse:fe,onQuote:e=>k({text:e,nonce:A.current+=1})},e.id))]})]}),(0,u.jsxs)(`div`,{className:`db-composer-wrap`,children:[a.toast?(0,u.jsx)(`div`,{className:`db-toast`,role:`status`,children:a.toast.text},a.toast.id):null,(0,u.jsx)(un,{t,board:r,workspaces:B,sessions:s,settings:ae,models:a.models??null,modelDefault:a.modelDefault??null,permissions:a.permissions??null,permissionDefault:a.permissionDefault??``,agents:a.agents??null,workspaceId:ie.selectedWorkspaceId,onWorkspace:e=>r.selectWorkspace(e),prefill:S,quote:O})]}),T===null?null:(0,u.jsx)(Qt,{sessionId:T.sessionId,path:T.path,...T.line===void 0?{}:{line:T.line},...T.agentTurn===void 0?{}:{agentTurn:T.agentTurn},...T.promptSeq===void 0?{}:{promptSeq:T.promptSeq},board:r,t,onClose:()=>E(null)},`${T.sessionId}:${T.path}`),W?(0,u.jsx)(Pt,{t,folder:W,closing:b,onClose:ue,onPick:de,onRestore:G},W.workspaceId):null]})}function xn(e){let t=e.runtime??y;if(!t)return null;let n=t.board,r=g(n.subscribe,n.getSnapshot),i=typeof e.sessionId==`string`?e.sessionId:void 0;if(!i||r.returnSessionId!==i)return null;let a=typeof e.t==`function`?e.t:t.ctx.locale.bind(x);return(0,u.jsxs)(`div`,{className:`db-return-dock`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-return-btn`,onClick:()=>n.backToBoard(),children:[(0,u.jsx)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m15 18-6-6 6-6`})}),a(`backToBoard`)]}),r.error?(0,u.jsx)(`span`,{className:`db-return-error`,children:r.error}):null]})}function Sn(e){let{size:t,active:n}=e,r=e.runtime??y;if(!r)return null;let i=r.board,a=g(i.subscribe,i.getSnapshot).unread>0;return(0,u.jsxs)(`span`,{className:`db-icon`,style:{width:t,height:t},children:[(0,u.jsxs)(`svg`,{width:t,height:t,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,children:[(0,u.jsx)(`circle`,{cx:`6`,cy:`6`,r:`2.3`}),(0,u.jsx)(`circle`,{cx:`18`,cy:`7`,r:`2.3`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`18`,r:`2.3`}),(0,u.jsx)(`path`,{d:`M8.2 7.05 15.7 7.4`}),(0,u.jsx)(`path`,{d:`M7.2 8.2 10.9 15.8`}),(0,u.jsx)(`path`,{d:`M16.7 9.2 13.1 15.8`})]}),a&&!n?(0,u.jsx)(`span`,{className:`db-icon-dot`}):null]})}const Cn=[`slots`,`locale`,`layout`,`uiWorkspace`,`workspaces`,`sessions`,`uiSession`,`remote`,`remote.session`];function wn(e){let t=n=>{window.setTimeout(()=>{let r=Number(window.sessionStorage.getItem(w)??`0`);if(!(Date.now()-r<1e4))return;let i=e.get?.(`layout`);if(typeof i?.selectPanel==`function`&&i.panelInfo?.getSnapshot?.()?.activePanelId===null)try{i.selectPanel(b)}catch{n<2&&t(n+1)}},n===0?400:900)};t(0)}function Tn(e){ze(),e.effect(()=>e.locale.register(x,k),`dispatch-board: dictionaries`);let t=new Ie(e);e.effect(()=>(t.start(),()=>{t.dispose()}),`dispatch-board: engine`);let n={ctx:e,board:t};y=n,e.inject([`remote.commands`,`remote.permissionPresets`],e=>{e.effect(()=>(t.attachControlRemotes(e),()=>t.attachControlRemotes(null)),`dispatch-board: dispatch pickers`)}),e.inject([`remote.agentPresets`],e=>{e.effect(()=>(t.attachAgentRemotes(e),()=>t.attachAgentRemotes(null)),`dispatch-board: agent presets`)}),e.inject([`remote.fileReferences`,`remote.commands`,`remote.skills`],e=>{e.effect(()=>(t.attachInputRemotes(e),()=>t.attachInputRemotes(null)),`dispatch-board: input catalogs`)}),e.effect(()=>e.slots.inject(`main`,()=>e.slots.register({name:`main`,key:b,locale:x,inject:()=>({runtime:n})},bn)),`dispatch-board: main panel`),e.effect(()=>e.slots.inject(`conversation.input.dock`,()=>e.slots.register({name:`conversation.input.dock`,id:`dispatch-board.return`,order:40,locale:x,inject:()=>({runtime:n})},xn)),`dispatch-board: session return bar`),wn(e);let r=e.locale.bind(x);e.effect(()=>e.slots.inject(`sidebar.panellist`,()=>e.slots.register({name:`sidebar.panellist`,id:b,order:5,locale:x,label:()=>r(`panel`),inject:()=>({runtime:n})},Sn)),`dispatch-board: sidebar entry`)}exports.apply=Tn,exports.inject=Cn;
return module.exports; } });
