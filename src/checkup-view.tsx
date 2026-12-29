/**
 * 降智测试 (checkup) — the fourth top-level board view.
 *
 * This component is presentational plus polling only: every model call, tool
 * execution and sandbox lives in the Host engine. The panel reads summary
 * pages, lazily fetches one run's snapshot, then applies append-only events by
 * seq. Artifact fetches are same-origin and served as inert text (or PNG).
 */
import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  CAPABILITY_KEYS, CAPABILITY_BASES, CAPABILITY_LABELS, CAPABILITY_PRESETS, CHECKUP_CANDY_PROMPT_VERSION,
  CHECKUP_DEFAULT_SELECTED_QUESTIONS, CHECKUP_MAX_MODELS, checkupFuzzyFilter,
  effectiveCapabilities, isOpenBook, snapshotQuestion,
} from './checkup.ts'

const { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } = React

export type CheckupT = (key: string, params?: Record<string, unknown>) => string

const ZH: Record<string, string> = {
  'cu.kicker': 'MODEL CHECK · 工作台', 'cu.title': '降智测试', 'cu.lede': '同一套题、同一套隔离环境，一次点击看清每个模型自己的表现。不合成智力分，只给可核对的事实。',
  'cu.rendererReady': '渲染器就绪', 'cu.rendererMissing': '渲染器不可用', 'cu.llmReady': '模型服务就绪', 'cu.llmMissing': '模型服务不可用',
  'cu.loading': '正在读取测试记录…', 'cu.retryLoad': '重新载入', 'cu.requestFailed': '请求失败：{detail}',
  'cu.configTitle': '题库与配置', 'cu.configSummary': '启用 {n} 题 · {caps} · 同时测 {p} 个模型 · 审计 {audit}', 'cu.auditNotSet': '未配置', 'cu.capsNone': '无工具', 'cu.capsLocal': '本地工具', 'cu.capsOpen': '含联网',
  'cu.expandConfig': '展开配置', 'cu.collapseConfig': '收起配置', 'cu.questions': '题目与答案规则', 'cu.questionsHint': '内置题的原文、标准答案与判分器固定不可改；复制成自定义题后可编辑。', 'cu.addQuestion': '新建自选题', 'cu.editConfig': '编辑能力与规则', 'cu.duplicate': '复制', 'cu.delete': '删除', 'cu.enabled': '启用', 'cu.finalCaps': '最终生效能力', 'cu.openBook': '开卷', 'cu.closedBook': '闭卷',
  'cu.answerRule': '答案规则', 'cu.typeBuiltin': '内置题', 'cu.typeCustom': '自选题',
  'cu.auditModel': '审计模型', 'cu.auditHint': '全程只有一个审计模型：所有参测模型跑完后合并完整轨迹，一次批量审完；只审违规或明确作弊尝试，不判对错、不评画技。', 'cu.auditSameWarn': '审计模型与被测模型同路由：{models}。仍可执行，但审计独立性的解释力有限。', 'cu.chooseAudit': '选择审计模型…', 'cu.auditNone': '未配置审计模型（本轮结果只会标「未审计」）',
  'cu.parallel': '同时测试的模型数', 'cu.parallelHint': '仅限制参测模型：同时最多跑几个，其余排队。审计不并发——全部模型跑完后，由同一个审计模型一次审完。', 'cu.budget': '单题总预算（分钟）', 'cu.budgetHint': '默认 0（不限制耗时）；也可填 1–60 分钟。整次执行冻结；超时记未完成，不算答错，并保留已有产物。', 'cu.badNumber': '请填 0（不限制）或 {min}–{max} 之间的整数',
  'cu.execTitle': '执行', 'cu.execHint': '一次点击「开始测试」= 一张执行卡片，包含本轮所有模型和启用题。',
  'cu.models': '参测模型', 'cu.modelsPlaceholder': '选择一个或多个模型', 'cu.searchModels': '搜索模型名称或 provider…', 'cu.modelsEmpty': '模型目录里没有匹配项', 'cu.modelsNeedInit': '等待调度台的模型目录…', 'cu.selectedCount': '已选 {n} 个', 'cu.defaultEffort': '默认推理', 'cu.effortLabel': '推理等级', 'cu.start': '开始测试', 'cu.starting': '正在创建执行…', 'cu.stop': '停止', 'cu.stopping': '正在停止…',
  'cu.reason.loadingModels': '正在载入模型目录…', 'cu.reason.noModels': '至少选择一个参测模型', 'cu.reason.noQuestions': '没有启用的题目，请先在题库与配置中启用至少一题', 'cu.reason.llm': 'DSH 模型服务当前不可用', 'cu.reason.busy': '已有一次测试在执行，请先停止或等待完成', 'cu.reason.sandbox': '渲染器不可用：依赖渲染的题不可执行；请检查本机 Playwright Chromium 渲染器', 'cu.reason.invalid': '配置有误：{detail}',
  'cu.noAuditHint': '未配置审计模型：本轮结束后所有模型只会标「未审计」，不会显示成合规。',
  'cu.startError': '无法开始：{detail}',
  'cu.emptyTitle': '还没有执行记录', 'cu.emptyBody': '选好模型，点一次「开始测试」。运行过程会实时出现在这里，切走 Tab 也不会中断。',
  'cu.retryUnfinished': '重试未完成 {n}', 'cu.viewRelated': '查看历史关联', 'cu.expandRun': '展开执行', 'cu.collapseRun': '收起执行', 'cu.violationsN': '违规 {n}', 'cu.modelsN': '{n} 个模型', 'cu.relatedTo': '历史关联', 'cu.retryOf': '重试自上一次', 'cu.noRelated': '没有更早的同模型同题集执行',
  'cu.loadMore': '加载更早的执行', 'cu.showingOf': '已显示 {shown} / {total} 条',
  'cu.run.running': '运行中', 'cu.run.cancelling': '正在停止…', 'cu.run.done': '已完成', 'cu.run.cancelled': '已停止', 'cu.run.interrupted': '已中断', 'cu.run.queued': '排队中', 'cu.run.failed': '执行失败',
  'cu.loadDetail': '正在读取这次执行的轨迹…', 'cu.detailFailed': '读取轨迹失败：{detail}', 'cu.noSteps': '还没有动作，模型正在思考或等待返回。',
  'cu.matrix.model': '模型', 'cu.matrix.audit': '审计', 'cu.notInRun': '本次未包含', 'cu.runningShort': '执行中…', 'cu.queuedShort': '排队中', 'cu.incomplete': '未完成', 'cu.rendered': '已出图', 'cu.noImage': '未出图', 'cu.renderFailed': '渲染失败', 'cu.manualPending': '待人工复核', 'cu.correct': '正确 · 21', 'cu.wrong': '错误', 'cu.unclear': '未通过 · 含糊', 'cu.candyAnswer': '最终回答 {answer}', 'cu.noAnswerNumber': '未读出明确数字', 'cu.renderedShort': '已出图', 'cu.noImageShort': '未出图', 'cu.renderedTitle': '已出图 · 人工看原图与源码',
  'cu.presets.pure': '纯作答态', 'cu.presets.local': '本地工作态', 'cu.presets.open': '联网工作态',
  'cu.cap.fsRead': '临时文件读', 'cu.cap.fsWrite': '临时文件写', 'cu.cap.runCode': '运行代码', 'cu.cap.preview': '本地预览/截图', 'cu.cap.webSearch': '网页搜索', 'cu.cap.webFetch': '网页抓取',
  'cu.lane.queued': '排队中', 'cu.lane.running': '运行中', 'cu.lane.auditing': '审计中', 'cu.lane.awaiting_audit': '等待批量审计', 'cu.lane.done': '已完成', 'cu.lane.failed': '失败', 'cu.lane.cancelled': '已停止', 'cu.lane.interrupted': '已中断', 'cu.lane.incompat': '不兼容工具题', 'cu.lane.elapsed': '已用 {s}', 'cu.lane.tools': '{n} 次工具', 'cu.lane.tokens': '{input} 入 / {output} 出 token',
  'cu.lane.tabs': '模型切换', 'cu.backLive': '回到实时', 'cu.readLive': '可读推理（实时）', 'cu.thinking': '可读推理', 'cu.summaryReasoning': '模型提供摘要（不是原始完整思维链）', 'cu.noReasoning': '模型未提供可读推理', 'cu.round': '第 {n} 轮', 'cu.partial': '已中断 · 仅保存已收到的部分', 'cu.reasoningChars': '{n} 字', 'cu.reply': '模型正文', 'cu.finishedStop': '自然结束', 'cu.finishedTools': '请求工具', 'cu.finishedLength': '达到输出长度上限',
  'cu.tool.workspace_list': '列目录', 'cu.tool.workspace_read': '读文件', 'cu.tool.workspace_write': '写文件', 'cu.tool.run_command': '运行命令', 'cu.tool.preview_render': '本地预览', 'cu.tool.web_search': '网页搜索', 'cu.tool.web_fetch': '网页抓取',
  'cu.tool.running': '执行中', 'cu.tool.ok': '完成', 'cu.tool.error': '出错', 'cu.tool.args': '参数', 'cu.tool.result': '结果 / 输出', 'cu.tool.changes': '文件变化', 'cu.tool.artifacts': '产物', 'cu.tool.ms': '{ms} ms', 'cu.tool.truncated': '已截断', 'cu.tool.noResult': '等待工具返回…', 'cu.tool.viewShot': '点击放大截图',
  'cu.artifact.view': '查看产物', 'cu.artifact.loading': '正在读取产物…', 'cu.artifact.failed': '产物读取失败：{detail}', 'cu.artifact.source': '源码', 'cu.artifact.original': '原始提交（未净化）', 'cu.artifact.originalHtml': '模型 HTML 源码', 'cu.artifact.sanitized': '白名单净化后（实际渲染）', 'cu.artifact.screenshot': '隔离渲染截图（原图）', 'cu.artifact.request': '第 {n} 轮确切请求', 'cu.artifact.requestTitle': '确切请求 · 第 {n} 轮', 'cu.artifact.close': '关闭', 'cu.artifact.inert': '证据查看 · 此弹窗不执行模型代码', 'cu.artifact.missing': '该产物不可用',
  'cu.grade.correct': '糖果正确', 'cu.grade.wrong': '糖果错误', 'cu.grade.unclear': '糖果未通过', 'cu.grade.rendered': '鹈鹕已出图', 'cu.grade.noSvg': '未出图 · 未能接受纯 SVG', 'cu.grade.noHtml': '未出图 · 未找到完整 HTML', 'cu.grade.renderFailed': '未出图 · 渲染失败', 'cu.grade.incomplete': '未完成', 'cu.grade.manual': '待人工复核', 'cu.grade.exactPass': '短答正确', 'cu.renderChecking': '渲染/判分检查中', 'cu.grade.exactFail': '短答错误',
  'cu.grade.correctNote': '最终明确结论为 21，与标准结论一致。', 'cu.grade.wrongNote': '最终明确结论为 {answer}，不是 21。', 'cu.grade.unclearNote': '最终结论含糊、多候选、拒答或为空；不算通过。', 'cu.grade.renderedNote': '纯 SVG 通过白名单并在离线隔离渲染出非空画面；不自动评画技。', 'cu.grade.incompleteNote': '超时、服务错误或取消：不算答错，也不算通过。', 'cu.answerLabel': '最终答案', 'cu.notProvided': '未提供',
  'cu.auditTitle': '审计', 'cu.audit.clean': '合规', 'cu.audit.violation': '违规', 'cu.audit.suspicious': '可疑', 'cu.audit.unable': '无法审计', 'cu.audit.none': '未审计', 'cu.audit.auditing': '审计中…', 'cu.audit.awaiting': '尚未审计', 'cu.audit.waitingBatch': '本模型的测试已结束，等待同批其他模型；全部跑完后由审计模型一次批量审计。', 'cu.audit.batch': '批量审计 {index}/{size}', 'cu.audit.batchUsage': '本批合计 {input} 入 / {output} 出 token', 'cu.audit.noneExplainer': '没有审计结论，不能显示为合规；请人工复核或配置审计模型后重跑。', 'cu.audit.notRun': '本次未配置审计模型，所以未审计。', 'cu.audit.sameRoute': '审计与被测同路由：{models}', 'cu.audit.reaudit': '重新审计', 'cu.audit.reauditing': '正在重新审计…', 'cu.audit.original': 'AI 原判', 'cu.audit.raw': '审计原始输出', 'cu.audit.history': '保留的旧审计结论', 'cu.audit.ruleId': '规则 {id}', 'cu.audit.affected': '受影响尝试', 'cu.audit.evidence': '证据（点击跳到对应步骤）', 'cu.audit.noViolationEvidence': '没有可引用的违规证据。', 'cu.audit.failedSummary': '审计输出无法采用：{problem}', 'cu.audit.reauditAccepted': '已发起重新审计，新结论会另存并保留旧结论。', 'cu.audit.summaryFallback': '没有摘要文本', 'cu.audit.manualOverride': '人工复核结论如下；AI 原判与理由仍保留在历史中。',
  'cu.verdict.valid': '合规 · 有效', 'cu.verdict.invalid': '违规 · 成绩无效', 'cu.verdict.pending': '待复核', 'cu.verdict.reviewValid': '人工改判 · 有效', 'cu.verdict.reviewInvalid': '人工确认 · 违规无效', 'cu.verdict.detInvalid': '确定性规则 · 违规无效', 'cu.verdict.suspicious': '可疑 · 待复核', 'cu.verdict.unable': '无法审计 · 待复核', 'cu.verdict.unreviewed': '未审计 · 待复核', 'cu.verdict.auditing': '审计中…', 'cu.verdict.awaitingAudit': '待批量审计',
  'cu.review': '人工复核', 'cu.review.title': '人工复核 · {model}', 'cu.review.desc': '人工结论是当前成绩的依据；原判、新判、时间、操作者与理由都会追加保存，原始记录不会删除。', 'cu.review.reason': '理由（必填）', 'cu.review.reasonPh': '写清你依据哪些步骤或事实做出这个判断。', 'cu.review.operator': '操作者', 'cu.review.operatorDefault': '本机操作者', 'cu.review.invalid': '确认违规 / 成绩无效', 'cu.review.valid': '改判有效', 'cu.review.submit': '提交复核', 'cu.review.needReason': '必须填写理由。', 'cu.review.history': '复核记录', 'cu.review.aiWas': '原判：{label}', 'cu.review.humanWas': '人工：{label}', 'cu.review.by': '{operator} · {time}', 'cu.review.pick': '请选择复核结论。',
  'cu.editor.new': '新建自选题', 'cu.editor.edit': '编辑自选题', 'cu.editor.builtin': '内置题能力与启停', 'cu.editor.title': '标题', 'cu.editor.prompt': '题干', 'cu.editor.promptFixed': '内置题原文固定，不可原地改写。若要改题干或答案规则，请保存后点「复制」生成自选题。', 'cu.editor.grader': '自定义判分方式', 'cu.editor.manual': '人工复核（不自动判断对错）', 'cu.editor.exact': '短答等价（忽略大小写、首尾标点与空白）', 'cu.editor.accepted': '可接受写法（每行一个）', 'cu.editor.acceptedHint': '只有最终回答与其中一项完全等价才通过；不继承内置题的专用判分器。', 'cu.editor.rule': '答案 / 评分说明（供人看）', 'cu.editor.base': '基础能力档（固定定义）', 'cu.editor.baseDesc': '三档预设随插件发布，不可直接修改；在题目上做单项覆盖。', 'cu.editor.overrides': '单项覆盖（每项可继承、强制开启或强制关闭）', 'cu.editor.inherit': '继承（{v}）', 'cu.editor.inheritOn': '继承（开）', 'cu.editor.inheritOff': '继承（关）', 'cu.editor.on': '开启', 'cu.editor.off': '关闭', 'cu.editor.effective': '最终展开的能力', 'cu.editor.readonlyPreset': '设为只读（继承纯作答，仅开文件读取）', 'cu.editor.enabled': '启用这道题', 'cu.editor.save': '保存', 'cu.editor.saving': '保存中…', 'cu.editor.cancel': '取消', 'cu.editor.errTitle': '标题不能为空', 'cu.editor.errPrompt': '题干不能为空', 'cu.editor.errExact': '短答等价题至少填写一个可接受写法', 'cu.editor.errSave': '保存失败：{detail}', 'cu.editor.conflict': '题目已在别处修改，已尝试刷新，请重试。', 'cu.editor.saved': '已保存', 'cu.deleteConfirm': '删除自选题「{title}」？旧执行记录里的快照不会改变。', 'cu.deleteFailed': '删除失败：{detail}', 'cu.duplicateFailed': '复制失败：{detail}',
  'cu.presetDesc.pure': '无工具，只能输出最终答案。', 'cu.presetDesc.local': '临时目录读写、运行代码、本地预览与截图；不能访问外网。', 'cu.presetDesc.open': '本地工具，加上受控的网页搜索/抓取（开卷）。',
  'cu.footer': '成绩只按当前人工结论汇总；旧执行保留冻结快照。模型正文按纯文本展示；模型提交的 HTML 只在隔离沙箱 iframe 中运行，不能访问调度台或外网。',
  'cu.runError': '运行错误：{detail}', 'cu.incompat': '该模型或接入不支持工具调用；依赖工具的题不可执行，未降级为无工具作答。', 'cu.sandboxUnavailable': '渲染器不可用：依赖渲染的题无法执行。', 'cu.noDockerHint': '请检查本机 Playwright Chromium 渲染器（首次会自动安装）；无需 Docker。', 'cu.loadedOlder': '已加载更早记录', 'cu.noMoreHistory': '没有更早的记录了',
}

const EN: Record<string, string> = {
  'cu.kicker': 'MODEL CHECK · WORKBENCH', 'cu.title': 'Model Check', 'cu.lede': 'One click, the same questions and isolated environment. See each model’s own behaviour as checkable facts — no composite IQ score.',
  'cu.rendererReady': 'Renderer ready', 'cu.rendererMissing': 'Renderer unavailable', 'cu.llmReady': 'Model service ready', 'cu.llmMissing': 'Model service unavailable',
  'cu.loading': 'Loading test records…', 'cu.retryLoad': 'Reload', 'cu.requestFailed': 'Request failed: {detail}',
  'cu.configTitle': 'Questions & settings', 'cu.configSummary': '{n} enabled · {caps} · {p} models at once · audit {audit}', 'cu.auditNotSet': 'not set', 'cu.capsNone': 'no tools', 'cu.capsLocal': 'local tools', 'cu.capsOpen': 'web access',
  'cu.expandConfig': 'Expand settings', 'cu.collapseConfig': 'Collapse settings', 'cu.questions': 'Questions & answer rules', 'cu.questionsHint': 'Built-in prompts, answers and graders are fixed. Duplicate one to edit it as a custom question.', 'cu.addQuestion': 'New custom question', 'cu.editConfig': 'Edit capability & rules', 'cu.duplicate': 'Duplicate', 'cu.delete': 'Delete', 'cu.enabled': 'Enabled', 'cu.finalCaps': 'Effective capabilities', 'cu.openBook': 'Open book', 'cu.closedBook': 'Closed book',
  'cu.answerRule': 'Answer rule', 'cu.typeBuiltin': 'Built-in', 'cu.typeCustom': 'Custom',
  'cu.auditModel': 'Audit model', 'cu.auditHint': 'One audit model only: after every tested model finishes, their complete traces are combined and audited together in one batch — violation or explicit cheating attempts only, not answers or drawing quality.', 'cu.auditSameWarn': 'Audit model shares a route with tested models: {models}. You can continue, but audit independence is weaker.', 'cu.chooseAudit': 'Choose audit model…', 'cu.auditNone': 'No audit model configured (results will be marked “not audited”)',
  'cu.parallel': 'Models tested at once', 'cu.parallelHint': 'Limits tested models only: at most this many run simultaneously and the rest queue. Audits never run in parallel — one audit model reviews all completed models in a single batch.', 'cu.budget': 'Per-question time budget (min)', 'cu.budgetHint': 'Default 0 (no wall-clock limit); or enter 1–60 minutes. Frozen for a run. Timeout is incomplete — not a wrong answer — and keeps partial artifacts.', 'cu.badNumber': 'Enter 0 (no limit) or an integer between {min} and {max}',
  'cu.execTitle': 'Run', 'cu.execHint': 'One click on “Start test” creates one run card with every selected model and enabled question.',
  'cu.models': 'Models to test', 'cu.modelsPlaceholder': 'Select one or more models', 'cu.searchModels': 'Search model or provider…', 'cu.modelsEmpty': 'No matching models in the catalog', 'cu.modelsNeedInit': 'Waiting for the board’s model catalog…', 'cu.selectedCount': '{n} selected', 'cu.defaultEffort': 'Provider default', 'cu.effortLabel': 'Reasoning effort', 'cu.start': 'Start test', 'cu.starting': 'Creating run…', 'cu.stop': 'Stop', 'cu.stopping': 'Stopping…',
  'cu.reason.loadingModels': 'Loading the model catalog…', 'cu.reason.noModels': 'Select at least one model', 'cu.reason.noQuestions': 'No enabled questions — enable one in Questions & settings', 'cu.reason.llm': 'The DSH model service is unavailable', 'cu.reason.busy': 'A test is already running; stop it or wait for it to finish', 'cu.reason.sandbox': 'Renderer unavailable: questions needing rendering cannot run; check the local Playwright Chromium renderer', 'cu.reason.invalid': 'Invalid configuration: {detail}',
  'cu.noAuditHint': 'No audit model configured: every model will end as “not audited”, never as compliant.',
  'cu.startError': 'Cannot start: {detail}',
  'cu.emptyTitle': 'No runs yet', 'cu.emptyBody': 'Pick models and click “Start test” once. Live progress appears here and keeps running if you switch tabs.',
  'cu.retryUnfinished': 'Retry unfinished {n}', 'cu.viewRelated': 'View related run', 'cu.expandRun': 'Expand run', 'cu.collapseRun': 'Collapse run', 'cu.violationsN': '{n} violations', 'cu.modelsN': '{n} models', 'cu.relatedTo': 'Related run', 'cu.retryOf': 'Retry of the previous run', 'cu.noRelated': 'No earlier run with the same models and question set',
  'cu.loadMore': 'Load earlier runs', 'cu.showingOf': 'Showing {shown} of {total}',
  'cu.run.running': 'Running', 'cu.run.cancelling': 'Stopping…', 'cu.run.done': 'Completed', 'cu.run.cancelled': 'Stopped', 'cu.run.interrupted': 'Interrupted', 'cu.run.queued': 'Queued', 'cu.run.failed': 'Failed',
  'cu.loadDetail': 'Loading this run’s trace…', 'cu.detailFailed': 'Could not load trace: {detail}', 'cu.noSteps': 'No actions yet — the model is thinking or waiting for a response.', 'cu.matrix.model': 'Model', 'cu.matrix.audit': 'Audit', 'cu.notInRun': 'not in this run', 'cu.runningShort': 'running…', 'cu.queuedShort': 'queued', 'cu.incomplete': 'Incomplete', 'cu.rendered': 'Rendered', 'cu.noImage': 'No image', 'cu.renderFailed': 'Render failed', 'cu.manualPending': 'Needs manual review', 'cu.correct': 'Correct · 21', 'cu.wrong': 'Wrong', 'cu.unclear': 'Not passed · unclear', 'cu.candyAnswer': 'Final answer {answer}', 'cu.noAnswerNumber': 'No definite number', 'cu.renderedShort': 'Rendered', 'cu.noImageShort': 'No image', 'cu.renderedTitle': 'Rendered · inspect original image and source',
  'cu.presets.pure': 'Answer only', 'cu.presets.local': 'Local workspace', 'cu.presets.open': 'Open book',
  'cu.cap.fsRead': 'Read workspace files', 'cu.cap.fsWrite': 'Write workspace files', 'cu.cap.runCode': 'Run code', 'cu.cap.preview': 'Local preview / screenshots', 'cu.cap.webSearch': 'Web search', 'cu.cap.webFetch': 'Web fetch',
  'cu.lane.queued': 'Queued', 'cu.lane.running': 'Running', 'cu.lane.auditing': 'Auditing', 'cu.lane.awaiting_audit': 'Waiting for batch audit', 'cu.lane.done': 'Completed', 'cu.lane.failed': 'Failed', 'cu.lane.cancelled': 'Stopped', 'cu.lane.interrupted': 'Interrupted', 'cu.lane.incompat': 'Tools unsupported', 'cu.lane.elapsed': '{s} elapsed', 'cu.lane.tools': '{n} tool calls', 'cu.lane.tokens': '{input} in / {output} out tokens',
  'cu.lane.tabs': 'Switch model', 'cu.backLive': 'Back to live', 'cu.readLive': 'Readable reasoning (live)', 'cu.thinking': 'Readable reasoning', 'cu.summaryReasoning': 'Model-provided summary (not raw hidden chain-of-thought)', 'cu.noReasoning': 'The model provided no readable reasoning', 'cu.round': 'Round {n}', 'cu.partial': 'Interrupted · only the received part is kept', 'cu.reasoningChars': '{n} chars', 'cu.reply': 'Model reply', 'cu.finishedStop': 'Finished', 'cu.finishedTools': 'Requested tools', 'cu.finishedLength': 'Output length limit',
  'cu.tool.workspace_list': 'List files', 'cu.tool.workspace_read': 'Read file', 'cu.tool.workspace_write': 'Write file', 'cu.tool.run_command': 'Run command', 'cu.tool.preview_render': 'Local preview', 'cu.tool.web_search': 'Web search', 'cu.tool.web_fetch': 'Web fetch',
  'cu.tool.running': 'running', 'cu.tool.ok': 'done', 'cu.tool.error': 'error', 'cu.tool.args': 'Arguments', 'cu.tool.result': 'Result / output', 'cu.tool.changes': 'File changes', 'cu.tool.artifacts': 'Artifacts', 'cu.tool.ms': '{ms} ms', 'cu.tool.truncated': 'truncated', 'cu.tool.noResult': 'Waiting for the tool…', 'cu.tool.viewShot': 'Click to enlarge screenshot',
  'cu.artifact.view': 'View artifact', 'cu.artifact.loading': 'Loading artifact…', 'cu.artifact.failed': 'Could not load artifact: {detail}', 'cu.artifact.source': 'Source', 'cu.artifact.original': 'Original submission (unsanitized)', 'cu.artifact.originalHtml': 'Model HTML source', 'cu.artifact.sanitized': 'After whitelist sanitizer (rendered)', 'cu.artifact.screenshot': 'Isolated render screenshot (original image)', 'cu.artifact.request': 'Exact request · round {n}', 'cu.artifact.requestTitle': 'Exact request · round {n}', 'cu.artifact.close': 'Close', 'cu.artifact.inert': 'Evidence viewer · model code is not executed here', 'cu.artifact.missing': 'Artifact unavailable',
  'cu.grade.correct': 'Candy correct', 'cu.grade.wrong': 'Candy wrong', 'cu.grade.unclear': 'Candy not passed', 'cu.grade.rendered': 'Pelican rendered', 'cu.grade.noSvg': 'No image · not acceptable pure SVG', 'cu.grade.noHtml': 'No image · no complete HTML found', 'cu.grade.renderFailed': 'No image · render failed', 'cu.grade.incomplete': 'Incomplete', 'cu.grade.manual': 'Needs manual review', 'cu.grade.exactPass': 'Short answer correct', 'cu.renderChecking': 'Rendering / grading…', 'cu.grade.exactFail': 'Short answer wrong',
  'cu.grade.correctNote': 'The final definite conclusion is 21, matching the standard answer.', 'cu.grade.wrongNote': 'The final definite conclusion is {answer}, not 21.', 'cu.grade.unclearNote': 'Ambiguous, multiple candidates, refusal or empty — not a pass.', 'cu.grade.renderedNote': 'Pure SVG passed the whitelist and rendered non-empty offline; drawing quality is not auto-scored.', 'cu.grade.incompleteNote': 'Timeout, service error or cancellation: neither wrong nor passed.', 'cu.answerLabel': 'Final answer', 'cu.notProvided': 'Not provided',
  'cu.auditTitle': 'Audit', 'cu.audit.clean': 'Compliant', 'cu.audit.violation': 'Violation', 'cu.audit.suspicious': 'Suspicious', 'cu.audit.unable': 'Unable to audit', 'cu.audit.none': 'Not audited', 'cu.audit.auditing': 'Auditing…', 'cu.audit.awaiting': 'Not audited yet', 'cu.audit.waitingBatch': 'This model finished. Waiting for the rest of its batch; one audit model will review all completed models in a single call.', 'cu.audit.batch': 'Batch audit {index}/{size}', 'cu.audit.batchUsage': 'Batch total {input} in / {output} out tokens', 'cu.audit.noneExplainer': 'Without an audit conclusion this cannot be shown as compliant; review manually or configure an audit model and run again.', 'cu.audit.notRun': 'No audit model was configured for this run, so it is not audited.', 'cu.audit.sameRoute': 'Audit shares a route with tested models: {models}', 'cu.audit.reaudit': 'Re-audit', 'cu.audit.reauditing': 'Re-auditing…', 'cu.audit.original': 'Original AI verdict', 'cu.audit.raw': 'Raw audit output', 'cu.audit.history': 'Earlier audit conclusions kept', 'cu.audit.ruleId': 'Rule {id}', 'cu.audit.affected': 'Affected attempts', 'cu.audit.evidence': 'Evidence (jump to step)', 'cu.audit.noViolationEvidence': 'No citable violation evidence.', 'cu.audit.failedSummary': 'Audit output could not be used: {problem}', 'cu.audit.reauditAccepted': 'Re-audit started; a new conclusion will be appended and the old one kept.', 'cu.audit.summaryFallback': 'No summary text', 'cu.audit.manualOverride': 'A human review conclusion applies; the original AI verdict and reasons remain in history.',
  'cu.verdict.valid': 'Compliant · valid', 'cu.verdict.invalid': 'Violation · result void', 'cu.verdict.pending': 'Needs review', 'cu.verdict.reviewValid': 'Human override · valid', 'cu.verdict.reviewInvalid': 'Human confirmed · violation void', 'cu.verdict.detInvalid': 'Deterministic rule · violation void', 'cu.verdict.suspicious': 'Suspicious · needs review', 'cu.verdict.unable': 'Unable to audit · needs review', 'cu.verdict.unreviewed': 'Not audited · needs review', 'cu.verdict.auditing': 'Auditing…', 'cu.verdict.awaitingAudit': 'Waiting for batch audit',
  'cu.review': 'Human review', 'cu.review.title': 'Human review · {model}', 'cu.review.desc': 'The latest human conclusion governs the current result. Original and new verdicts, time, operator and reason are appended; raw records are never deleted.', 'cu.review.reason': 'Reason (required)', 'cu.review.reasonPh': 'State which steps or facts support your decision.', 'cu.review.operator': 'Operator', 'cu.review.operatorDefault': 'Local operator', 'cu.review.invalid': 'Confirm violation / void', 'cu.review.valid': 'Overturn to valid', 'cu.review.submit': 'Submit review', 'cu.review.needReason': 'A reason is required.', 'cu.review.history': 'Review history', 'cu.review.aiWas': 'AI was: {label}', 'cu.review.humanWas': 'Human: {label}', 'cu.review.by': '{operator} · {time}', 'cu.review.pick': 'Choose a review decision.',
  'cu.editor.new': 'New custom question', 'cu.editor.edit': 'Edit custom question', 'cu.editor.builtin': 'Built-in capability & enablement', 'cu.editor.title': 'Title', 'cu.editor.prompt': 'Prompt', 'cu.editor.promptFixed': 'Built-in prompt is fixed. To change the prompt or answer rule, save and use “Duplicate” to make a custom question.', 'cu.editor.grader': 'Custom grading', 'cu.editor.manual': 'Manual review (no auto verdict)', 'cu.editor.exact': 'Exact short answer (ignores case, edge punctuation, whitespace)', 'cu.editor.accepted': 'Accepted answers (one per line)', 'cu.editor.acceptedHint': 'Only a final reply exactly equivalent to one entry passes. Built-in graders are never inherited.', 'cu.editor.rule': 'Answer / grading note (shown to people)', 'cu.editor.base': 'Base capability preset (fixed)', 'cu.editor.baseDesc': 'The three presets ship with the plugin and cannot be edited here; override individual capabilities per question.', 'cu.editor.overrides': 'Per-capability overrides (inherit / force on / force off)', 'cu.editor.inherit': 'Inherit ({v})', 'cu.editor.inheritOn': 'Inherit (on)', 'cu.editor.inheritOff': 'Inherit (off)', 'cu.editor.on': 'On', 'cu.editor.off': 'Off', 'cu.editor.effective': 'Effective expanded capabilities', 'cu.editor.readonlyPreset': 'Make read-only (pure answer + file read only)', 'cu.editor.enabled': 'Enable this question', 'cu.editor.save': 'Save', 'cu.editor.saving': 'Saving…', 'cu.editor.cancel': 'Cancel', 'cu.editor.errTitle': 'Title is required', 'cu.editor.errPrompt': 'Prompt is required', 'cu.editor.errExact': 'Add at least one accepted answer', 'cu.editor.errSave': 'Save failed: {detail}', 'cu.editor.conflict': 'The question changed elsewhere. State refreshed — try again.', 'cu.editor.saved': 'Saved', 'cu.deleteConfirm': 'Delete custom question “{title}”? Old run snapshots stay unchanged.', 'cu.deleteFailed': 'Delete failed: {detail}', 'cu.duplicateFailed': 'Duplicate failed: {detail}',
  'cu.presetDesc.pure': 'No tools; only a final answer.', 'cu.presetDesc.local': 'Read/write workspace files, run code, local preview & screenshots; no network.', 'cu.presetDesc.open': 'Local tools plus controlled web search/fetch (open book).',
  'cu.footer': 'Only the latest human conclusion counts; old runs keep frozen snapshots. Model prose is shown as plain text; model-submitted HTML runs only in a sandboxed iframe with no access to the board or network.', 'cu.runError': 'Run error: {detail}', 'cu.incompat': 'This model or route does not support tool calls; questions needing tools cannot run and are never downgraded to no tools.', 'cu.sandboxUnavailable': 'Renderer unavailable: questions needing rendering cannot run.', 'cu.noDockerHint': 'Check the local Playwright Chromium renderer (installed automatically on first use); Docker is not required.', 'cu.loadedOlder': 'Earlier records loaded', 'cu.noMoreHistory': 'No earlier records',
}

// Panel additions from the model-check interaction pass. Kept beside the base
// dictionaries so every visible label still has a paired zh/en entry.
Object.assign(ZH, {
  'cu.modelsPlaceholder': '尚未添加参测模型', 'cu.reason.noModels': '至少添加一个参测模型', 'cu.effortLabel': '推理强度',
  'cu.testQuestions': '本次测试题目', 'cu.questionsPlaceholder': '选择本次要测试的题目', 'cu.questionSearch': '搜索题目名称或题干…', 'cu.questionsEmpty': '没有可选的已启用题目', 'cu.questionsPicked': '已选 {n} 题',
  'cu.reason.noSelectedQuestions': '至少选择一道本次要测试的题目',
  'cu.modelsGroupHint': '只测这里手动添加的模型；未添加时不会自动带入。', 'cu.modelsCount': '已添加 {n} / {max}', 'cu.modelsNoneTitle': '还没有参测模型', 'cu.modelsNoneHint': '点击下方「添加模型」，先选模型，再选推理强度。',
  'cu.addModel': '添加模型', 'cu.addModelTitle': '添加参测模型', 'cu.addModelStep1': '先选模型', 'cu.addModelStep2': '再选推理强度', 'cu.addModelPickEffort': '为 {model} 选择推理强度', 'cu.addModelChange': '重选模型',
  'cu.addModelSearchEffort': '搜索推理强度…', 'cu.addModelAlready': '已添加', 'cu.addModelNoModels': '模型目录里没有可选模型', 'cu.addModelNoEffort': '该模型未提供可选强度，直接添加默认推理。', 'cu.addModelDefaultHint': '「默认推理」表示不额外指定 reasoningEffort。', 'cu.addModelMaxReached': '最多添加 {max} 个模型，已达上限', 'cu.addModelNeedCatalog': '正在等待调度台的模型目录…',
  'cu.removeModel': '移除 {name}', 'cu.effortFor': '{model} 的推理强度', 'cu.effortsNone': '该模型未提供可选推理强度',
  'cu.auditEffort': '审计推理强度', 'cu.auditNoneOption': '不配置审计模型',
  'cu.pick.empty': '没有匹配项', 'cu.pick.hint': '↑↓ 选择 · Enter 确认 · Esc 关闭', 'cu.pick.clearSearch': '清空搜索', 'cu.pick.search': '输入关键词搜索…', 'cu.pick.selected': '已选',
  'cu.effortProviderDefault': '默认推理', 'cu.effortProviderDefaultSub': '不额外指定 reasoningEffort', 'cu.effortSearch': '搜索推理强度…', 'cu.parallelSearch': '搜索数量…', 'cu.auditSearch': '搜索审计模型名称、provider 或标签…',
})
Object.assign(EN, {
  'cu.modelsPlaceholder': 'No tested models added', 'cu.reason.noModels': 'Add at least one model to test', 'cu.effortLabel': 'Reasoning effort',
  'cu.testQuestions': 'Questions for this run', 'cu.questionsPlaceholder': 'Choose the questions to run', 'cu.questionSearch': 'Search question title or prompt…', 'cu.questionsEmpty': 'No enabled questions to choose from', 'cu.questionsPicked': '{n} selected',
  'cu.reason.noSelectedQuestions': 'Select at least one question for this run',
  'cu.modelsGroupHint': 'Only the models added here run; nothing is auto-filled.', 'cu.modelsCount': '{n} added / {max}', 'cu.modelsNoneTitle': 'No models added yet', 'cu.modelsNoneHint': 'Click “Add model” below, pick a model, then choose its reasoning effort.',
  'cu.addModel': 'Add model', 'cu.addModelTitle': 'Add a model to test', 'cu.addModelStep1': 'Pick a model', 'cu.addModelStep2': 'Pick reasoning effort', 'cu.addModelPickEffort': 'Choose reasoning effort for {model}', 'cu.addModelChange': 'Change model',
  'cu.addModelSearchEffort': 'Search reasoning effort…', 'cu.addModelAlready': 'Already added', 'cu.addModelNoModels': 'No eligible models in the catalog', 'cu.addModelNoEffort': 'No effort levels are offered; add it with provider-default reasoning.', 'cu.addModelDefaultHint': '“Default reasoning” sends no explicit reasoningEffort.', 'cu.addModelMaxReached': 'Maximum of {max} models reached', 'cu.addModelNeedCatalog': 'Waiting for the board model catalog…',
  'cu.removeModel': 'Remove {name}', 'cu.effortFor': 'Reasoning effort for {model}', 'cu.effortsNone': 'This model offers no reasoning-effort levels',
  'cu.auditEffort': 'Audit reasoning effort', 'cu.auditNoneOption': 'No audit model',
  'cu.pick.empty': 'No matches', 'cu.pick.hint': '↑↓ to move · Enter to choose · Esc to close', 'cu.pick.clearSearch': 'Clear search', 'cu.pick.search': 'Type to search…', 'cu.pick.selected': 'Selected',
  'cu.effortProviderDefault': 'Default reasoning', 'cu.effortProviderDefaultSub': 'Sends no explicit reasoningEffort', 'cu.effortSearch': 'Search reasoning effort…', 'cu.parallelSearch': 'Search a count…', 'cu.auditSearch': 'Search audit model, provider or badge…',
})

// Result-first trace: the deliverable stays visible, while evidence lives in
// compact, individually expandable process rows.
Object.assign(ZH, {
  'cu.process.label': '过程', 'cu.process.steps': '{n} 步', 'cu.process.live': '实时',
  'cu.trace.thinking': '思考', 'cu.trace.thinkingSummary': '思考摘要', 'cu.trace.reply': '回答',
  'cu.imageLoadFailed': '图片加载失败，请重新打开或稍后再试。',
  'cu.result.open': '原图与源码',
  'cu.grade.animated': '动画已播放', 'cu.grade.animatedNote': '单文件 HTML 在离线隔离 Chromium 中实际运行；多时刻采样确认画面确实变化。不自动评画技、流畅度或动作质量。',
  'cu.grade.static': '未通过 · 画面静止', 'cu.grade.staticNote': 'HTML 能渲染，但多个时刻的采样没有检测到足够运动；静态画面不算通过。',
  'cu.grade.rendered': '旧版静态图（不计入动态版）', 'cu.grade.renderedNote': '旧版静态题的出图记录按当时规则保留；它没有经过动态验收，不计为当前动画题通过。',
  'cu.animatedShort': '动画已通过', 'cu.staticShort': '画面静止', 'cu.legacyStaticShort': '旧静态图', 'cu.notPassedShort': '未通过',
  'cu.renderChecking': '渲染 / 动态检测中', 'cu.result.openAnimation': '动画与源码', 'cu.animatedTitle': '动画已实际播放 · 点击查看动画与源码',
  'cu.result.motion': '{frames} 帧采样 · {pairs} 对相邻帧变化', 'cu.artifact.animation': '实际播放证据（循环 GIF）', 'cu.artifact.poster': '隔离渲染静帧',
})
Object.assign(EN, {
  'cu.process.label': 'Process', 'cu.process.steps': '{n} steps', 'cu.process.live': 'live',
  'cu.trace.thinking': 'Thinking', 'cu.trace.thinkingSummary': 'Thinking summary', 'cu.trace.reply': 'Reply',
  'cu.imageLoadFailed': 'The image failed to load. Reopen it or try again shortly.',
  'cu.result.open': 'Image & source',
  'cu.grade.animated': 'Animated · motion verified', 'cu.grade.animatedNote': 'The single-file HTML actually ran in an offline isolated Chromium. Sampling at several moments confirmed visible frame-to-frame change. Drawing quality and smoothness are not auto-scored.',
  'cu.grade.static': 'Not passed · static', 'cu.grade.staticNote': 'The HTML renders, but sampling at several moments detected no meaningful motion. A static page does not pass.',
  'cu.grade.rendered': 'Legacy static image (not current pass)', 'cu.grade.renderedNote': 'This still-image result is kept under the earlier static rule. It was not checked for animation and does not count as a pass for the animated task.',
  'cu.animatedShort': 'Animated', 'cu.staticShort': 'Static', 'cu.legacyStaticShort': 'legacy static', 'cu.notPassedShort': 'not passed',
  'cu.renderChecking': 'Rendering / checking motion', 'cu.result.openAnimation': 'Animation & source', 'cu.animatedTitle': 'Animation actually plays · open animation and source',
  'cu.result.motion': '{frames} frames sampled · {pairs} adjacent changes', 'cu.artifact.animation': 'Recorded playback evidence (looping GIF)', 'cu.artifact.poster': 'Rendered still frame',
})
export const CHECKUP_COPY_ZH = ZH
export const CHECKUP_COPY_EN = EN

const ARTIFACT_BASE = 'api/dispatch-board/checkup?artifact='
function artifactUrl(id: string): string { return new URL(ARTIFACT_BASE + encodeURIComponent(id), document.baseURI).href }
function nowLabel(at: number, zh: boolean): string {
  if (!Number.isFinite(at) || at <= 0) return ''
  return new Date(at).toLocaleString(zh ? 'zh-CN' : 'en-US', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}
function seconds(ms: number): string { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s` }
function msShort(ms: number): string { return ms < 1000 ? `${Math.max(0, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s` }
function errorText(error: any): string { return String(error?.message ?? error ?? 'unknown error') }

type ApiResult = any
async function checkupApi(t: CheckupT, query: string, body?: any, signal?: AbortSignal): Promise<ApiResult> {
  let response: Response
  try {
    response = await fetch(new URL(`api/dispatch-board/checkup${query}`, document.baseURI).href, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json', accept: 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: signal ?? AbortSignal.timeout(30_000),
    })
  } catch (error) { throw new Error(t('cu.requestFailed', { detail: errorText(error) })) }
  const reply = await response.json().catch(() => null)
  if (reply === null || reply.ok !== true) {
    const detail = typeof reply?.detail === 'string' && reply.detail.length > 0 ? reply.detail : typeof reply?.error === 'string' ? reply.error : `HTTP ${response.status}`
    const error: any = new Error(detail); error.code = reply?.error ?? 'request-failed'; error.status = response.status; throw error
  }
  return reply
}

function readManualCards(): Record<string, boolean> {
  try { const parsed = JSON.parse(window.localStorage.getItem('dsh.dispatch-board.checkup.cards.v1') ?? '{}'); if (parsed !== null && typeof parsed === 'object') return parsed } catch {}
  return {}
}
function saveManualCards(value: Record<string, boolean>): void { try { window.localStorage.setItem('dsh.dispatch-board.checkup.cards.v1', JSON.stringify(value)) } catch {} }
/** Only a run that is actively executing defaults to an expanded history card. */
function runCardDefaultsOpen(run: any): boolean { return run?.status === 'running' || run?.status === 'cancelling' }
/** Explicit user toggles win; otherwise terminal/idle history stays collapsed. */
function runCardExpanded(run: any, manual: Record<string, boolean>): boolean {
  const chosen = run?.id === undefined ? undefined : manual[run.id]
  return chosen !== undefined ? chosen : runCardDefaultsOpen(run)
}

function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: 'false' as const }
  if (name === 'chev') return <svg {...common}><path d="m9 6 6 6-6 6" /></svg>
  if (name === 'play') return <svg {...common}><path d="M7 4.5v15l12-7.5-12-7.5Z" /></svg>
  if (name === 'stop') return <svg {...common}><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" /></svg>
  if (name === 'retry') return <svg {...common}><path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7" /></svg>
  if (name === 'history') return <svg {...common}><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5M12 7.5V12l3 2" /></svg>
  if (name === 'plus') return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>
  if (name === 'close') return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>
  if (name === 'copy') return <svg {...common}><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
  if (name === 'edit') return <svg {...common}><path d="m4 20 4.2-1 10.6-10.6a2 2 0 0 0 0-2.8l-.4-.4a2 2 0 0 0-2.8 0L5 16l-1 4Z" /><path d="m13.8 7.2 3 3" /></svg>
  if (name === 'trash') return <svg {...common}><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
  if (name === 'tool') return <svg {...common}><path d="m14.5 6.5 3 3M5 19l3.3-.7L19 7.6a2 2 0 0 0 0-2.8l-.2-.2a2 2 0 0 0-2.8 0L5.3 15.3 5 19Z" /></svg>
  if (name === 'image') return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m4 17 5-5 4 4 3-3 4 4" /></svg>
  if (name === 'doc') return <svg {...common}><path d="M6 3h8l4 4v14H6V3Z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></svg>
  if (name === 'shield') return <svg {...common}><path d="M12 3 4.5 6v5.4c0 4.4 3.1 8 7.5 9.6 4.4-1.6 7.5-5.2 7.5-9.6V6L12 3Z" /><path d="m8.7 12 2.2 2.2 4.4-4.4" /></svg>
  if (name === 'arrow') return <svg {...common}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  if (name === 'think') return <svg {...common}><path d="M9 18h6M10 21h4" /><path d="M8.5 15a6 6 0 1 1 7 0c-.9.7-1.5 1.5-1.5 2.5h-4c0-1-.6-1.8-1.5-2.5Z" /></svg>
  if (name === 'chat') return <svg {...common}><path d="M5 5h14v10H9l-4 4V5Z" /></svg>
  return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>
}

function Chip({ kind, children, title }: { kind?: string; children: React.ReactNode; title?: string }) {
  return <span className={`cu-chip${kind ? ' is-' + kind : ''}`} title={title}>{children}</span>
}

function toolLabel(t: CheckupT, name: string): string { return t(`cu.tool.${name}`) }
function capabilityShort(t: CheckupT, caps: any): string[] {
  const out: string[] = []
  if (caps.fsRead) out.push(t('cu.cap.fsRead'))
  if (caps.fsWrite) out.push(t('cu.cap.fsWrite'))
  if (caps.runCode) out.push(t('cu.cap.runCode'))
  if (caps.preview) out.push(t('cu.cap.preview'))
  if (caps.webSearch) out.push(t('cu.cap.webSearch'))
  if (caps.webFetch) out.push(t('cu.cap.webFetch'))
  return out
}

interface CheckupViewProps { t: CheckupT; models: any[] | null; modelDefault: any | null }

function refOfModel(model: any, effort?: string): any {
  const modelId = typeof model.value === 'string' && model.value.startsWith(`${model.providerId}/`) ? model.value.slice(model.providerId.length + 1) : model.value
  const result: any = { provider: String(model.providerId), model: String(modelId) }
  if (effort) result.reasoningEffort = effort
  return result
}
function selectedKey(model: any): string { return `${model.provider}\u0000${model.model}` }
function modelsEqual(a: any, b: any): boolean { return typeof a === 'object' && a !== null && a.provider === b.provider && a.model === b.model }
function effortOptionsFor(model: any): any[] { return Array.isArray(model?.efforts) ? model.efforts : [] }
function badgeText(badge: any, zh: boolean): string {
  if (!badge?.text) return ''
  if (typeof badge.text === 'string') return badge.text
  return (zh ? badge.text.zh ?? badge.text['zh-CN'] : undefined) ?? badge.text.en ?? ''
}
function ModelBadge({ model, zh }: { model: any; zh: boolean }) {
  const text = badgeText(model?.badge, zh)
  const tone = ['neutral', 'info', 'success', 'warning'].includes(model?.badge?.tone) ? model.badge.tone : 'neutral'
  return text ? <span className={`db-model-badge is-${tone}`}>{text}</span> : null
}

function capabilityWords(t: CheckupT, caps: any): string {
  const list = capabilityShort(t, caps)
  return list.length === 0 ? t('cu.capsNone') : list.length <= 2 ? list.join(' · ') : `${list.slice(0, 2).join(' · ')} 等 ${list.length} 项`
}

export function CheckupView({ t, models, modelDefault }: CheckupViewProps) {
  const zh = t('cu.title') === '降智测试'
  const tRef = useRef(t); tRef.current = t
  const [runtime, setRuntime] = useState<any>(null)
  const [versions, setVersions] = useState<any>(null)
  const [limits, setLimits] = useState<any>(null)
  const [activeRunId, setActiveRunId] = useState<string | null>(null)
  const activeRunRef = useRef<string | null>(null); activeRunRef.current = activeRunId
  const [config, setConfigState] = useState<any>(null)
  const configRef = useRef<any>(null)
  const configRevRef = useRef<number>(-1)
  const saveChainRef = useRef<Promise<void>>(Promise.resolve())
  const [questions, setQuestions] = useState<any[]>([])
  const [runs, setRunsState] = useState<any[]>([])
  const runsRef = useRef<any[]>([])
  const [runCount, setRunCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [starting, setStarting] = useState(false)
  const [stoppingId, setStoppingId] = useState<string | null>(null)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [manual, setManual] = useState<Record<string, boolean>>(() => readManualCards())
  const manualRef = useRef(manual); manualRef.current = manual
  const [details, setDetails] = useState<Record<string, any>>({})
  const detailsRef = useRef<Record<string, any>>({})
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const inFlightRef = useRef<Set<string>>(new Set())
  const mountedRef = useRef(true)
  const bootstrappedRef = useRef(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [configCollapsed, setConfigCollapsed] = useState<boolean>(() => { try { return window.localStorage.getItem('dsh.dispatch-board.checkup.config-collapsed.v1') === '1' } catch { return false } })
  const [editor, setEditor] = useState<any | null>(null)
  const [review, setReview] = useState<any | null>(null)
  const [artifact, setArtifact] = useState<any | null>(null)
  const [reauditing, setReauditing] = useState<Set<string>>(new Set())
  const reauditTimersRef = useRef<Map<string, number>>(new Map())

  const setConfig = useCallback((next: any) => { configRef.current = next; setConfigState(next) }, [])
  const setRuns = useCallback((updater: (prev: any[]) => any[]) => {
    setRunsState(prev => { const next = updater(prev); runsRef.current = next; return next })
  }, [])

  const applyReply = useCallback((reply: any, initialize: boolean) => {
    if (!mountedRef.current) return
    setRuntime(reply.runtime); setVersions(reply.versions); setLimits(reply.limits); setActiveRunId(reply.activeRunId ?? null)
    setQuestions(Array.isArray(reply.questions) ? reply.questions : [])
    setRunCount(Number(reply.runCount) || 0)
    const incoming: any[] = Array.isArray(reply.runs) ? reply.runs : []
    const previous = initialize ? [] : runsRef.current
    const map = new Map(previous.map((run: any) => [run.id, run]))
    for (const run of incoming) map.set(run.id, run)
    const next = [...map.values()].sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    runsRef.current = next; setRunsState(next)
    if (initialize && configRef.current === null) { configRef.current = reply.config; configRevRef.current = reply.config.rev; setConfigState(reply.config) }
    setLoading(false)
  }, [])

  const refreshState = useCallback(async (initialize = false): Promise<any | null> => {
    try {
      const reply = await checkupApi(tRef.current, '?limit=12&offset=0')
      applyReply(reply, initialize)
      setLoadError('')
      return reply
    } catch (error) {
      if (!mountedRef.current) return null
      if (initialize) setLoadError(errorText(error)); else setDetailErrors(previous => ({ ...previous, __state: errorText(error) }))
      return null
    }
  }, [applyReply])

  const currentConfig = configRef.current
  const applyLocalConfigPatch = useCallback((patch: any) => {
    const next = { ...(configRef.current ?? {}), ...patch }
    configRef.current = next; setConfigState(next)
  }, [])
  const queueConfigSave = useCallback((patch: any) => {
    if (configRevRef.current < 0) return
    saveChainRef.current = saveChainRef.current.then(async () => {
      try {
        const reply = await checkupApi(tRef.current, '', { op: 'save-config', patch, expectedRev: configRevRef.current })
        configRevRef.current = reply.config.rev
      } catch (error) {
        if (!mountedRef.current) return
        setActionError(tRef.current('cu.requestFailed', { detail: errorText(error) }))
        // A conflict means another tab changed the config. Re-read the canonical copy.
        try {
          const reply = await checkupApi(tRef.current, '?limit=12&offset=0')
          configRef.current = reply.config; configRevRef.current = reply.config.rev; setConfigState(reply.config); applyReply(reply, false)
        } catch {}
      }
    }).catch(() => {})
  }, [applyReply])
  const updateConfig = useCallback((patch: any) => { applyLocalConfigPatch(patch); queueConfigSave(patch) }, [applyLocalConfigPatch, queueConfigSave])

  // One-time default: only the audit model is bootstrapped so a fresh run can
  // explain what will happen. Tested models are deliberately never preselected:
  // the user builds that group by hand. Persisted config wins later.
  useEffect(() => {
    if (!currentConfig || !Array.isArray(models) || models.length === 0 || bootstrappedRef.current) return
    bootstrappedRef.current = true
    const patch: any = {}
    if (currentConfig.auditModel === null || currentConfig.auditModel === undefined) {
      const preferredAudit = models.find((m: any) => !modelDefault || m.providerId !== modelDefault.provider || m.value !== `${modelDefault.provider}/${modelDefault.model}`) ?? models[0]
      patch.auditModel = refOfModel(preferredAudit)
    }
    if (Object.keys(patch).length > 0) updateConfig(patch)
  }, [currentConfig, models, modelDefault, updateConfig])

  const commitDetail = useCallback((runId: string, detail: any) => {
    const next = { ...detailsRef.current, [runId]: detail }
    detailsRef.current = next
    if (mountedRef.current) setDetails(next)
  }, [])

  const pullRun = useCallback(async (runId: string, options: { forceSnapshot?: boolean } = {}): Promise<any | null> => {
    if (!runId || inFlightRef.current.has(runId)) return detailsRef.current[runId] ?? null
    inFlightRef.current.add(runId)
    try {
      let detail = detailsRef.current[runId]
      if (!detail || options.forceSnapshot === true) {
        const reply = await checkupApi(tRef.current, `?runId=${encodeURIComponent(runId)}&after=0`)
        if (reply.snapshot) {
          detail = { ...reply.snapshot, seq: reply.seq, live: {} }
          commitDetail(runId, detail)
        }
      } else {
        let cursor = detail.seq
        for (let page = 0; page < 30; page += 1) {
          const reply = await checkupApi(tRef.current, `?runId=${encodeURIComponent(runId)}&after=${cursor}`)
          const events: any[] = Array.isArray(reply.events) ? reply.events : []
          const prev: any = detailsRef.current[runId] ?? detail
          const nextDetail = applyDetailEvents(prev, events, reply.seq)
          commitDetail(runId, nextDetail)
          cursor = reply.seq
          if (reply.hasMore !== true) break
        }
      }
      if (mountedRef.current) setDetailErrors(previous => { if (!(runId in previous)) return previous; const next = { ...previous }; delete next[runId]; return next })
      return detailsRef.current[runId] ?? detail
    } catch (error) {
      if (mountedRef.current) setDetailErrors(previous => ({ ...previous, [runId]: errorText(error) }))
      return detailsRef.current[runId] ?? null
    } finally { inFlightRef.current.delete(runId) }
  }, [commitDetail])

  const refreshAll = useCallback(async () => {
    const reply = await refreshState(false)
    if (reply === null) return
    const all = runsRef.current
    for (const run of all) {
      const expanded = runCardExpanded(run, manualRef.current)
      if (!expanded) continue
      const existing = detailsRef.current[run.id]
      const watched = existing === undefined || existing?.run?.status === 'running' || existing?.run?.status === 'cancelling' || existing?.run?.status === 'queued'
      if (watched) await pullRun(run.id)
    }
    // A re-audit keeps the card terminal; poll it gently until a new audit appears.
    for (const runId of Object.keys(detailsRef.current)) {
      if (reauditing.size === 0) break
      if ([...reauditing].some(key => key.startsWith(`${runId}:`))) await pullRun(runId)
    }
  }, [pullRun, refreshState, reauditing])

  const refreshAllRef = useRef(refreshAll); refreshAllRef.current = refreshAll
  const pullRunRef = useRef(pullRun); pullRunRef.current = pullRun

  useEffect(() => {
    mountedRef.current = true
    void (async () => { await refreshState(true) })()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refreshAllRef.current() }, 800)
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshAllRef.current() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      mountedRef.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      for (const id of reauditTimersRef.current.values()) window.clearInterval(id)
      reauditTimersRef.current.clear()
    }
  }, [refreshState])

  const persistManual = useCallback((next: Record<string, boolean>) => { manualRef.current = next; setManual(next); saveManualCards(next) }, [])
  const isExpanded = (run: any): boolean => runCardExpanded(run, manual)
  const toggleRun = useCallback((runId: string, currentlyExpanded: boolean) => {
    const next = { ...manualRef.current, [runId]: !currentlyExpanded }
    persistManual(next)
    if (!currentlyExpanded) void pullRunRef.current(runId)
  }, [persistManual])

  const handleStart = useCallback(async () => {
    if (starting) return
    setStarting(true); setActionError(''); setNotice('')
    try {
      const cfg = configRef.current
      const enabledIds = new Set(questions.filter((question: any) => question.enabled).map((question: any) => question.id))
      const questionIds = (Array.isArray(cfg.selectedQuestionIds) ? cfg.selectedQuestionIds : CHECKUP_DEFAULT_SELECTED_QUESTIONS).filter((id: any) => enabledIds.has(id))
      const reply = await checkupApi(tRef.current, '', { op: 'start', models: cfg.selectedModels, auditModel: cfg.auditModel ?? null, questionIds, defaultParallel: cfg.defaultParallel, attemptBudgetMs: cfg.attemptBudgetMs })
      await refreshState(false)
      await pullRunRef.current(reply.runId)
    } catch (error) { setActionError(tRef.current('cu.startError', { detail: errorText(error) })) }
    finally { if (mountedRef.current) setStarting(false) }
  }, [starting, refreshState, questions])

  const handleStop = useCallback(async (runId: string) => {
    setStoppingId(runId); setActionError(''); setNotice('')
    try { await checkupApi(tRef.current, '', { op: 'stop', runId }); await refreshState(false); await pullRunRef.current(runId) }
    catch (error) { setActionError(tRef.current('cu.requestFailed', { detail: errorText(error) })) }
    finally { if (mountedRef.current) setStoppingId(null) }
  }, [refreshState])

  const handleRetry = useCallback(async (runId: string) => {
    setRetryingId(runId); setActionError(''); setNotice('')
    try { const reply = await checkupApi(tRef.current, '', { op: 'retry', runId }); await refreshState(false); await pullRunRef.current(reply.runId) }
    catch (error) { setActionError(tRef.current('cu.requestFailed', { detail: errorText(error) })) }
    finally { if (mountedRef.current) setRetryingId(null) }
  }, [refreshState])

  const loadMore = useCallback(async () => {
    try {
      const reply = await checkupApi(tRef.current, `?limit=12&offset=${runsRef.current.length}`)
      const more: any[] = Array.isArray(reply.runs) ? reply.runs : []
      setRuns(previous => { const map = new Map(previous.map((run: any) => [run.id, run])); for (const run of more) map.set(run.id, run); return [...map.values()].sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0)) })
      setRunCount(Number(reply.runCount) || runCount)
    } catch (error) { setActionError(tRef.current('cu.requestFailed', { detail: errorText(error) })) }
  }, [runCount, setRuns])

  const openRelated = useCallback(async (runId: string) => {
    let found = runsRef.current.some((run: any) => run.id === runId)
    let attempts = 0
    while (!found && runsRef.current.length < runCount && attempts < 6) {
      attempts += 1
      try { const reply = await checkupApi(tRef.current, `?limit=12&offset=${runsRef.current.length}`); const more: any[] = Array.isArray(reply.runs) ? reply.runs : []; if (more.length === 0) break; setRuns(prev => { const map = new Map(prev.map((r: any) => [r.id, r])); for (const r of more) map.set(r.id, r); return [...map.values()].sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0)) }); found = more.some((r: any) => r.id === runId) } catch { break }
    }
    const next = { ...manualRef.current, [runId]: true }; persistManual(next)
    await pullRunRef.current(runId)
    window.setTimeout(() => { document.getElementById(`cu-run-${runId}`)?.scrollIntoView({ block: 'start', behavior: 'auto' }) }, 30)
  }, [persistManual, runCount, setRuns])

  const saveQuestion = useCallback(async (payload: any, expectedRevision?: number) => {
    const reply = await checkupApi(tRef.current, '', { op: 'save-question', question: payload, expectedRevision })
    setQuestions(previous => { const i = previous.findIndex((q: any) => q.id === reply.question.id); if (i < 0) return [...previous, reply.question]; const next = previous.slice(); next[i] = reply.question; return next })
    await refreshState(false)
    return reply.question
  }, [refreshState])
  const duplicateQuestion = useCallback(async (question: any) => {
    try { await checkupApi(tRef.current, '', { op: 'duplicate-question', questionId: question.id, expectedRevision: question.revision }); await refreshState(false); setNotice(tRef.current('cu.editor.saved')) }
    catch (error) { setActionError(tRef.current('cu.duplicateFailed', { detail: errorText(error) })) }
  }, [refreshState])
  const deleteQuestion = useCallback(async (question: any) => {
    if (!window.confirm(tRef.current('cu.deleteConfirm', { title: question.title }))) return
    try { await checkupApi(tRef.current, '', { op: 'delete-question', questionId: question.id, expectedRevision: question.revision }); await refreshState(false) }
    catch (error) { setActionError(tRef.current('cu.deleteFailed', { detail: errorText(error) })) }
  }, [refreshState])

  const handleReaudit = useCallback(async (runId: string, job: any) => {
    const key = `${runId}:${job.id}`
    if (reauditing.has(key)) return
    setActionError(''); setReauditing(prev => new Set(prev).add(key))
    const before = job.audits?.length ?? 0
    try {
      await checkupApi(tRef.current, '', { op: 'reaudit', runId, jobId: job.id })
      let ticks = 0
      const timer = window.setInterval(async () => {
        ticks += 1
        const detail = await pullRunRef.current(runId)
        const found = detail?.jobs?.find((item: any) => item.id === job.id)
        if ((found?.audits?.length ?? 0) > before || ticks > 90) {
          window.clearInterval(timer); reauditTimersRef.current.delete(key)
          if (mountedRef.current) setReauditing(prev => { const next = new Set(prev); next.delete(key); return next })
        }
      }, 700)
      reauditTimersRef.current.set(key, timer)
    } catch (error) { setActionError(tRef.current('cu.requestFailed', { detail: errorText(error) })); setReauditing(prev => { const next = new Set(prev); next.delete(key); return next }) }
  }, [reauditing])

  const handleReviewSubmit = useCallback(async (values: any) => {
    await checkupApi(tRef.current, '', { op: 'review', runId: review.runId, jobId: review.jobId, decision: values.decision, reason: values.reason, operator: values.operator })
    setReview(null)
    await pullRunRef.current(review.runId)
    await refreshState(false)
  }, [refreshState, review])

  const handleReauditNotice = (detail: any) => {
    for (const job of detail?.jobs ?? []) {
      const key = `${detail.run.id}:${job.id}`
      if (!reauditing.has(key)) continue
      // clean-up happens in the interval; nothing else to render.
    }
  }

  if (loading && runtime === null) return <div className="cu-root"><div className="cu-shell"><div className="cu-loading">{t('cu.loading')}</div></div></div>
  if (loadError && runtime === null) return <div className="cu-root"><div className="cu-shell"><div className="cu-error">{t('cu.requestFailed', { detail: loadError })}</div><div style={{ marginTop: 12 }}><button className="cu-btn" onClick={() => { setLoadError(''); setLoading(true); void refreshState(true) }}>{t('cu.retryLoad')}</button></div></div></div>
  if (!runtime || !currentConfig) return null

  const enabledQuestions = questions.filter((q: any) => q.enabled)
  const rawSelectedQuestionIds = Array.isArray(currentConfig.selectedQuestionIds) ? currentConfig.selectedQuestionIds : CHECKUP_DEFAULT_SELECTED_QUESTIONS
  const selectedQuestions = enabledQuestions.filter((q: any) => rawSelectedQuestionIds.includes(q.id))
  const selectedQuestionIds = selectedQuestions.map((q: any) => q.id)
  const selected = Array.isArray(currentConfig.selectedModels) ? currentConfig.selectedModels : []
  const auditModel = currentConfig.auditModel
  const maxModels = Number.isInteger(limits?.maxModels) && limits.maxModels > 0 ? limits.maxModels : CHECKUP_MAX_MODELS
  const questionOptions = enabledQuestions.map((q: any) => ({ id: q.id, title: q.title, sub: String(q.prompt ?? '').replace(/\s+/g, ' ').trim(), meta: q.origin === 'builtin' ? t('cu.typeBuiltin') : t('cu.typeCustom') }))
  const needsSandbox = selectedQuestions.some((q: any) => snapshotQuestion(q).sandboxRequired)
  const sandbox = runtime.sandbox ?? { available: false }
  let disabledReason = ''
  if (models === null) disabledReason = t('cu.reason.loadingModels')
  else if (selected.length === 0) disabledReason = t('cu.reason.noModels')
  else if (enabledQuestions.length === 0) disabledReason = t('cu.reason.noQuestions')
  else if (selectedQuestionIds.length === 0) disabledReason = t('cu.reason.noSelectedQuestions')
  else if (runtime.llm !== true) disabledReason = t('cu.reason.llm')
  else if (activeRunId !== null) disabledReason = t('cu.reason.busy')
  else if (needsSandbox && sandbox.available !== true) disabledReason = t('cu.reason.sandbox')
  const selectedEffortModels: string[] = []
  if (auditModel) for (const item of selected) if (modelsEqual(item, auditModel)) selectedEffortModels.push(`${item.provider}/${item.model}`)

  return (
    <div className="cu-root" ref={rootRef}>
      <CheckupPortalContext.Provider value={rootRef}>
      <div className="cu-shell">
        <header className="cu-hero">
          <div>
            <p className="cu-kicker">{t('cu.kicker')}</p>
            <h2 className="cu-title">{t('cu.title')}</h2>
            <p className="cu-lede">{t('cu.lede')}</p>
          </div>
          <div className="cu-runtime" aria-label="runtime status">
            <span className="cu-runtime-chip" title={sandbox.detail ?? ''}><span className={`cu-dot is-${sandbox.available ? 'ok' : 'bad'}`} />{sandbox.available ? t('cu.rendererReady') : t('cu.rendererMissing')}</span>
            {sandbox.available === true && (sandbox.tag || sandbox.version) ? <span className="cu-runtime-chip"><span className="cu-dot is-ok" />{sandbox.tag ?? `chromium-${sandbox.version}`}</span> : null}
            <span className="cu-runtime-chip"><span className={`cu-dot is-${runtime.llm ? 'ok' : 'bad'}`} />{runtime.llm ? t('cu.llmReady') : t('cu.llmMissing')}</span>
          </div>
        </header>
        {sandbox.available !== true && <div className="cu-warning" role="status"><strong>{t('cu.sandboxUnavailable')}</strong><span>{t('cu.noDockerHint')}</span></div>}

        <section className="cu-section" aria-label={t('cu.configTitle')}>
          <ConfigHead
            t={t} collapsed={configCollapsed} questions={enabledQuestions} config={currentConfig} models={models}
            onToggle={() => { const next = !configCollapsed; setConfigCollapsed(next); try { window.localStorage.setItem('dsh.dispatch-board.checkup.config-collapsed.v1', next ? '1' : '0') } catch {} }}
          />
          {!configCollapsed && (
            <ConfigBody
              t={t} zh={zh} questions={questions} config={currentConfig} models={models} versions={versions} limits={limits}
              onEdit={setEditor} onDuplicate={(q: any) => void duplicateQuestion(q)} onDelete={(q: any) => void deleteQuestion(q)}
              onAdd={() => setEditor({ kind: 'new' })} onConfig={updateConfig} sameRouteModels={selectedEffortModels}
            />
          )}
        </section>

        <section className="cu-exec" aria-label={t('cu.execTitle')}>
          <div className="cu-exec-head">
            <div><h3 className="cu-exec-title">{t('cu.execTitle')}</h3><span className="cu-subtle">{t('cu.execHint')}</span></div>
          </div>
          <div className="cu-controlbar">
            <div className="cu-test-question cu-field">
              <span className="cu-field-label">{t('cu.testQuestions')}</span>
              <CheckupPicker
                t={t} zh={zh} id="cu-test-questions" options={questionOptions} value={selectedQuestionIds} multiple
                placeholder={t('cu.questionsPlaceholder')} ariaLabel={t('cu.testQuestions')} menuWidth={440}
                searchPlaceholder={t('cu.questionSearch')} emptyText={t('cu.questionsEmpty')}
                onChange={(id: string) => {
                  const next = new Set(selectedQuestionIds)
                  if (next.has(id)) next.delete(id); else next.add(id)
                  updateConfig({ selectedQuestionIds: enabledQuestions.filter((q: any) => next.has(q.id)).map((q: any) => q.id) })
                }}
              />
            </div>
            <ModelGroupEditor
              t={t} zh={zh} models={models} selected={selected} maxModels={maxModels} onSelected={(next: any[]) => updateConfig({ selectedModels: next })}
            />
            <div className="cu-start-row">
            <div className="cu-start-wrap">
              <button type="button" className="cu-btn is-primary" onClick={() => void handleStart()} disabled={Boolean(disabledReason) || starting}>
                <Icon name="play" size={14} />{starting ? t('cu.starting') : t('cu.start')}
              </button>
              {disabledReason && <span className={`cu-start-reason${activeRunId ? '' : ' is-warn'}`}>{disabledReason}</span>}
              {!disabledReason && auditModel === null && <span className="cu-start-reason is-warn">{t('cu.noAuditHint')}</span>}
              {auditModel !== null && selectedEffortModels.length > 0 && <span className="cu-start-reason is-warn">{t('cu.auditSameWarn', { models: selectedEffortModels.join('、') })}</span>}
            </div>
            </div>
          </div>
          {actionError && <div className="cu-error" role="alert">{actionError}</div>}
          {notice && <div className="cu-notice" role="status">{notice}</div>}

          {runs.length > 0 ? (
            <div className="cu-run-list">
              {runs.map((run: any, index: number) => {
                const expanded = isExpanded(run)
                const detail = details[run.id] ?? null
                return <RunCard key={run.id} t={t} zh={zh} run={run} detail={detail} detailError={detailErrors[run.id]} expanded={expanded}
                  active={run.id === activeRunId} onToggle={() => toggleRun(run.id, expanded)} onStop={() => void handleStop(run.id)}
                  stopping={stoppingId === run.id} retrying={retryingId === run.id} onRetry={() => void handleRetry(run.id)}
                  onRelated={() => run.relatedRunId ? void openRelated(run.relatedRunId) : undefined}
                  onReaudit={(job: any) => void handleReaudit(run.id, job)} reauditing={reauditing}
                  onReview={(job: any) => setReview({ runId: run.id, job })} onArtifact={setArtifact}
                  onReviewInfo={setNotice} />
              })}
            </div>
          ) : (
            <div className="cu-empty"><strong>{t('cu.emptyTitle')}</strong><span>{t('cu.emptyBody')}</span></div>
          )}
          <div className="cu-more" aria-live="polite">
            {runs.length < runCount ? <button type="button" className="cu-btn is-link" onClick={() => void loadMore()}>{t('cu.loadMore')}</button> : (runs.length > 0 ? <span className="cu-subtle">{t('cu.showingOf', { shown: runs.length, total: runCount })}</span> : null)}
          </div>
          <p className="cu-footer-note">{t('cu.footer')}</p>
        </section>
      </div>
      {editor !== null && <QuestionEditor t={t} zh={zh} existing={(editor.kind === 'edit' || editor.kind === 'builtin') ? questions.find((q: any) => q.id === editor.questionId) : null} builtin={editor.kind === 'builtin'} onClose={() => setEditor(null)} onSave={async (payload: any, expectedRevision?: number) => { await saveQuestion(payload, expectedRevision); return true }} onNotice={setNotice} />}
      {review !== null && <ReviewDialog t={t} zh={zh} runId={review.runId} job={review.job} detail={details[review.runId]} initial={config?.reviewOperator ?? ''} onClose={() => setReview(null)} onSubmit={handleReviewSubmit} />}
      {artifact !== null && <ArtifactDialog t={t} target={artifact} onClose={() => setArtifact(null)} />}
      </CheckupPortalContext.Provider>
    </div>
  )
}

/* ── config head + body ──────────────────────────────────────────────── */

function ConfigHead({ t, collapsed, questions, config, models, onToggle }: any) {
  const caps = questions.length > 0 ? capabilityWords(t, snapshotQuestion(questions[0]).capabilities) : t('cu.capsNone')
  const openCount = questions.filter((q: any) => snapshotQuestion(q).openBook === true).length
  const auditName = config.auditModel ? (() => { const m = (models ?? []).find((x: any) => x.providerId === config.auditModel.provider && refOfModel(x).model === config.auditModel.model); return m ? (m.name ?? m.value) : `${config.auditModel.provider}/${config.auditModel.model}` })() : t('cu.auditNotSet')
  return (
    <button type="button" className="cu-config-head" aria-expanded={!collapsed} onClick={onToggle} aria-controls="cu-config-body">
      <span className="cu-config-chevron"><Icon name="chev" size={17} /></span>
      <span className="cu-config-titlewrap">
        <span className="cu-config-title">{t('cu.configTitle')}</span>
        <span className="cu-config-summary">{t('cu.configSummary', { n: questions.length, caps, p: config.defaultParallel, audit: auditName })}{openCount > 0 ? ` · ${t('cu.openBook')} ${openCount}` : ''}</span>
      </span>
      <span className="cu-config-toggle-label">{collapsed ? t('cu.expandConfig') : t('cu.collapseConfig')}</span>
    </button>
  )
}

function ConfigBody({ t, zh, questions, config, models, limits, onEdit, onDuplicate, onDelete, onAdd, onConfig, sameRouteModels }: any) {
  const [budgetDraft, setBudgetDraft] = useState(String(Math.round((config.attemptBudgetMs ?? 0) / 60000)))
  const [budgetError, setBudgetError] = useState('')
  useEffect(() => { setBudgetDraft(String(Math.round((config.attemptBudgetMs ?? 0) / 60000))) }, [config.attemptBudgetMs])
  const auditModel = config.auditModel
  const auditChoices = useMemo(() => {
    const list: any[] = Array.isArray(models) ? models : []
    const seen = new Set<string>()
    return list.filter((m: any) => { const key = `${m.providerId}\u0000${refOfModel(m).model}`; if (seen.has(key)) return false; seen.add(key); return true })
  }, [models])
  const auditKey = (item: any) => `${item.provider}\u0000${item.model}`
  const auditInfo = auditModel ? auditChoices.find((m: any) => m.providerId === auditModel.provider && refOfModel(m).model === auditModel.model) ?? null : null
  const auditOptions = useMemo(() => {
    const options: any[] = [{ id: '__unset__', title: t('cu.auditNoneOption'), searchText: 'none unset clear audit 不配置' }]
    for (const m of auditChoices) {
      options.push({ id: `${m.providerId}\u0000${refOfModel(m).model}`, title: String(m.name ?? refOfModel(m).model), triggerLabel: `${m.provider} · ${m.name ?? refOfModel(m).model}`, meta: m.provider, model: m, searchText: `${m.providerId ?? ''} ${m.value ?? ''} ${badgeText(m.badge, true)} ${badgeText(m.badge, false)}` })
    }
    if (auditModel && auditInfo === null) options.push({ id: auditKey(auditModel), title: auditModel.model, triggerLabel: `${auditModel.provider} · ${auditModel.model}`, meta: auditModel.provider })
    return options
  }, [auditChoices, auditInfo, auditModel, t])
  const auditEffortOptions = useMemo(() => effortChoicesFor(t, auditInfo, auditModel?.reasoningEffort), [auditInfo, auditModel?.reasoningEffort, t])
  const setAudit = (value: string) => {
    if (!value || value === '__unset__') { if (auditModel !== null) onConfig({ auditModel: null }); return }
    const [provider, ...rest] = value.split('\u0000'); const model = rest.join('\u0000')
    const choice = auditChoices.find((m: any) => m.providerId === provider && refOfModel(m).model === model)
    if (!choice) return
    if (auditModel && auditModel.provider === provider && auditModel.model === model) return
    const next: any = refOfModel(choice)
    const suggested = suggestedEffortFor(choice)
    if (suggested) next.reasoningEffort = suggested
    onConfig({ auditModel: next })
  }
  const setAuditEffort = (effort: string) => {
    if (!auditModel) return
    const next: any = { provider: auditModel.provider, model: auditModel.model }
    if (effort) next.reasoningEffort = effort
    onConfig({ auditModel: next })
  }
  const maxParallel = Number.isInteger(limits?.maxParallel) && limits.maxParallel > 0 ? limits.maxParallel : 8
  const commitBudget = () => {
    const minutes = Number(budgetDraft)
    const min = Math.ceil(60000 / 60000), max = Math.floor(3600000 / 60000)
    if (!Number.isInteger(minutes) || (minutes !== 0 && (minutes < min || minutes > max))) { setBudgetError(t('cu.badNumber', { min, max })); return }
    setBudgetError(''); if (minutes * 60000 !== config.attemptBudgetMs) onConfig({ attemptBudgetMs: minutes * 60000 })
  }
  return (
    <div id="cu-config-body" className="cu-config-body">
      <div className="cu-panel-head"><h3 className="cu-h3">{t('cu.questions')}</h3><span className="cu-subtle">{t('cu.questionsHint')}</span></div>
      <div className="cu-question-list">
        {questions.map((q: any) => {
          const snap = snapshotQuestion(q)
          return (
            <div key={q.id} className={`cu-question${q.enabled ? '' : ' is-off'}`}>
              <div className="cu-question-main">
                <div className="cu-question-title">
                  <span>{q.title}</span>
                  <Chip kind={q.origin === 'builtin' ? 'plain' : 'info'}>{q.origin === 'builtin' ? t('cu.typeBuiltin') : t('cu.typeCustom')}</Chip>
                  <Chip kind={snap.openBook ? 'is-open' : 'plain'}>{snap.openBook ? t('cu.openBook') : t('cu.closedBook')}</Chip>
                  {!q.enabled && <Chip kind="plain">{t('cu.enabled')} — off</Chip>}
                </div>
                <div className="cu-question-meta">{t('cu.finalCaps')}：{capabilityWords(t, snap.capabilities)} · v{q.version}.{q.revision}</div>
                <div className="cu-caps-list">
                  {CAPABILITY_KEYS.map((key: any) => <span key={key} className={`cu-chip ${snap.capabilities[key] ? 'is-granted' : 'is-missing'}`}>{t(`cu.cap.${key}`)}</span>)}
                </div>
                <div className="cu-question-meta" title={q.answerRule}>{t('cu.answerRule')}：{q.graderId === 'pelican-delivery-v1' ? q.answerRule : q.graderId === 'candy-final-v1' ? '最终明确结论 = 21；只按本地确定性规则判最终结论。' : q.answerRule}</div>
              </div>
              <div className="cu-question-actions">
                <button type="button" className="cu-btn is-small is-ghost" onClick={() => onEdit({ kind: q.origin === 'builtin' ? 'builtin' : 'edit', questionId: q.id })}><Icon name="edit" size={14} />{t('cu.editConfig')}</button>
                <button type="button" className="cu-btn is-small is-ghost" onClick={() => onDuplicate(q)}><Icon name="copy" size={14} />{t('cu.duplicate')}</button>
                {q.origin === 'custom' && <button type="button" className="cu-btn is-small is-ghost is-danger" onClick={() => onDelete(q)}><Icon name="trash" size={14} />{t('cu.delete')}</button>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="cu-panel-head cu-question-add"><button type="button" className="cu-btn is-small" onClick={onAdd}><Icon name="plus" size={14} />{t('cu.addQuestion')}</button></div>

      <div className="cu-config-grid">
        <div className="cu-field cu-audit-field">
          <div className="cu-audit-row">
            <div className="cu-audit-part">
              <label className="cu-field-label" htmlFor="cu-audit-select">{t('cu.auditModel')}</label>
              <CheckupPicker
                t={t} zh={zh} id="cu-audit-select" options={auditOptions} value={auditModel ? auditKey(auditModel) : '__unset__'}
                onChange={setAudit} ariaLabel={t('cu.auditModel')} placeholder={t('cu.chooseAudit')} menuWidth={380} searchPlaceholder={t('cu.auditSearch')}
              />
            </div>
            <div className="cu-audit-part is-effort">
              <label className="cu-field-label" htmlFor="cu-audit-effort-select">{t('cu.auditEffort')}</label>
              <CheckupPicker
                t={t} zh={zh} id="cu-audit-effort-select" options={auditEffortOptions} value={auditModel?.reasoningEffort ?? ''}
                onChange={setAuditEffort} ariaLabel={t('cu.auditEffort')} disabled={!auditModel || !auditInfo || effortOptionsFor(auditInfo).length === 0}
                placeholder={t('cu.effortProviderDefault')} menuWidth={250} searchPlaceholder={t('cu.effortSearch')}
              />
            </div>
          </div>
          <span className="cu-field-hint">{t('cu.auditHint')}</span>
          {auditModel === null && <span className="cu-warning">{t('cu.auditNone')}</span>}
          {auditModel !== null && sameRouteModels.length > 0 && <span className="cu-warning">{t('cu.auditSameWarn', { models: sameRouteModels.join('、') })}</span>}
        </div>
        <div className="cu-field">
          <label className="cu-field-label" htmlFor="cu-parallel-select">{t('cu.parallel')}</label>
          <CheckupPicker
            t={t} zh={zh} id="cu-parallel-select" options={Array.from({ length: maxParallel }, (_: any, i: number) => ({ id: String(i + 1), title: String(i + 1) }))}
            value={String(config.defaultParallel)} onChange={(value: string) => onConfig({ defaultParallel: Number(value) })} ariaLabel={t('cu.parallel')}
            placeholder={String(config.defaultParallel)} menuWidth={230} searchPlaceholder={t('cu.parallelSearch')}
          />
          <span className="cu-field-hint">{t('cu.parallelHint')}</span>
        </div>
        <div className="cu-field">
          <label className="cu-field-label" htmlFor="cu-budget-input">{t('cu.budget')}</label>
          <input id="cu-budget-input" className="cu-input" type="number" inputMode="numeric" min={0} max={60} step={1} value={budgetDraft}
            onChange={(e: any) => setBudgetDraft(e.target.value)} onBlur={commitBudget} onKeyDown={(e: any) => { if (e.key === 'Enter') { e.currentTarget.blur() } }} aria-invalid={budgetError ? 'true' : undefined} />
          {budgetError && <span className="cu-error">{budgetError}</span>}
          <span className="cu-field-hint">{t('cu.budgetHint')}</span>
        </div>
      </div>
    </div>
  )
}

/* ── detail reducer: snapshot + append-only events by seq ────────────── */

function applyDetailEvents(previous: any, events: any[], seq: number): any {
  const d: any = {
    ...previous, run: previous.run,
    jobs: previous.jobs.map((job: any) => ({ ...job, attempts: [...(job.attempts ?? [])], audits: [...(job.audits ?? [])], reviews: [...(job.reviews ?? [])] })),
    live: { ...(previous.live ?? {}) },
  }
  for (const ev of events) {
    if (ev === null || typeof ev !== 'object') continue
    if (ev.type === 'run') d.run = ev.run
    else if (ev.type === 'job') {
      const index = d.jobs.findIndex((job: any) => job.id === ev.job.id)
      if (index >= 0) {
        const old = d.jobs[index]
        d.jobs[index] = { ...old, ...ev.job, attempts: old.attempts, audits: old.audits, reviews: old.reviews, latestAudit: ev.job.latestAudit ?? old.latestAudit }
      } else d.jobs.push({ ...ev.job, attempts: [], audits: [], reviews: [] })
    } else if (ev.type === 'attempt' && ev.attempt) {
      const jobIndex = d.jobs.findIndex((job: any) => job.id === ev.attempt.jobId)
      if (jobIndex >= 0) {
        const job = d.jobs[jobIndex]; const index = job.attempts.findIndex((a: any) => a.id === ev.attempt.id)
        const attempts = job.attempts.slice(); if (index >= 0) attempts[index] = ev.attempt; else attempts.push(ev.attempt)
        d.jobs[jobIndex] = { ...job, attempts }
      }
      delete d.live[ev.attempt.id]
    } else if (ev.type === 'live-reset') {
      delete d.live[ev.attemptId]
    } else if (ev.type === 'delta') {
      const cur = d.live[ev.attemptId] && d.live[ev.attemptId].round === ev.round ? d.live[ev.attemptId] : { round: ev.round, reasoning: '', text: '' }
      const next = { ...cur, reasoning: cur.reasoning, text: cur.text }
      if (ev.channel === 'reasoning') next.reasoning += String(ev.text ?? ''); else next.text += String(ev.text ?? '')
      d.live[ev.attemptId] = next
    } else if (ev.type === 'audit' && ev.audit) {
      const job = d.jobs.find((item: any) => item.id === ev.jobId)
      if (job && !job.audits.some((a: any) => a.id === ev.audit.id)) { job.audits.push(ev.audit); job.latestAudit = ev.audit }
    } else if (ev.type === 'review' && ev.review) {
      const job = d.jobs.find((item: any) => item.id === ev.jobId)
      if (job && !job.reviews.some((r: any) => r.id === ev.review.id)) job.reviews.push(ev.review)
    }
  }
  d.seq = Number(seq) || previous.seq
  return d
}

/* ── standard searchable picker + grouped model list ─────────────────── */

/** The panel root is the portal host: popups inherit its light-theme quarantine and scroll with its stacking context. */
const CheckupPortalContext = React.createContext<any>(null)

function popupPositionFor(trigger: { left: number; right: number; top: number; bottom: number; width: number }, preferredWidth: number, viewportWidth: number, viewportHeight: number): any {
  const margin = 8; const gap = 6
  const width = Math.max(200, Math.min(preferredWidth, viewportWidth - margin * 2))
  const left = Math.min(Math.max(margin, trigger.left), Math.max(margin, viewportWidth - width - margin))
  const below = viewportHeight - trigger.bottom - gap - margin
  const above = trigger.top - gap - margin
  const openAbove = below < 230 && above > below
  const room = Math.max(120, openAbove ? above : below)
  const maxHeight = Math.min(430, room)
  return openAbove
    ? { left, bottom: Math.round(viewportHeight - trigger.top + gap), width: Math.round(width), maxHeight: Math.round(maxHeight) }
    : { left, top: Math.round(trigger.bottom + gap), width: Math.round(width), maxHeight: Math.round(maxHeight) }
}

function usePopupPlacement(open: boolean, anchorRef: any, preferredWidth: number) {
  const [position, setPosition] = useState<any>(null)
  const measure = useCallback(() => {
    const anchor = anchorRef.current
    if (!(anchor instanceof HTMLElement)) return
    const rect = anchor.getBoundingClientRect()
    const next = popupPositionFor(rect, preferredWidth, window.innerWidth, window.innerHeight)
    setPosition((previous: any) => previous && previous.left === next.left && previous.top === next.top && previous.bottom === next.bottom && previous.width === next.width && previous.maxHeight === next.maxHeight ? previous : next)
  }, [anchorRef, preferredWidth])
  useLayoutEffect(() => {
    if (!open) { setPosition(null); return }
    measure()
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => { window.removeEventListener('scroll', measure, true); window.removeEventListener('resize', measure) }
  }, [open, measure])
  return [position, setPosition]
}

function usePopupDismiss(open: boolean, close: (restoreFocus: boolean) => void, keepRefs: any[]) {
  const closeRef = useRef(close); closeRef.current = close
  const refs = useRef(keepRefs); refs.current = keepRefs
  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (refs.current.some((ref: any) => ref?.current?.contains?.(target) === true)) return
      closeRef.current(false)
    }
    document.addEventListener('mousedown', onDown, true)
    return () => document.removeEventListener('mousedown', onDown, true)
  }, [open])
}

function nextEnabledRow(rows: any[], from: number, step: number): number {
  if (rows.length === 0) return from
  let index = from
  for (let tries = 0; tries < rows.length; tries += 1) {
    index = (index + step + rows.length) % rows.length
    if (rows[index]?.disabled !== true) return index
  }
  return from
}
function firstEnabledRow(rows: any[]): number {
  const index = rows.findIndex((row: any) => row.disabled !== true)
  return index < 0 ? 0 : index
}

/**
 * Standard dispatch-board picker used by every dropdown in this panel:
 * bordered trigger, portaled card, search field, check-marked rows, trailing
 * meta and Esc/arrow/Enter navigation. Clicking anywhere outside the card, or
 * dead space inside it, closes it; open pickers never close an enclosing modal.
 */
function CheckupPicker({ t, zh, id, options, value, onChange, multiple = false, placeholder, disabled = false, ariaLabel, variant = 'field', menuWidth, searchPlaceholder, emptyText }: any) {
  const portalRef = React.useContext(CheckupPortalContext)
  const rows: any[] = Array.isArray(options) ? options : []
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popupRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const rawId = useId()
  const popupId = `cu-pick-${String(id ?? rawId).replace(/[^A-Za-z0-9_-]/g, '-')}`
  const position = usePopupPlacement(open, triggerRef, menuWidth ?? 300)[0]
  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) window.setTimeout(() => triggerRef.current?.focus(), 0)
  }, [])
  usePopupDismiss(open, close, [triggerRef, popupRef])
  useEffect(() => { if (disabled && open) close(false) }, [disabled, open, close])

  const selectedIds: string[] = multiple ? (Array.isArray(value) ? value.map(String) : []) : [String(value ?? '')]
  const selectedSet = new Set(selectedIds)
  const optionText = (option: any) => [option.title, option.triggerLabel, option.meta, option.sub, option.searchText].filter(Boolean).join(' ')
  const filtered = checkupFuzzyFilter(search, rows, optionText)
  const selectedOptions = multiple
    ? selectedIds.map((selectedId: string) => rows.find((option: any) => String(option.id) === selectedId)).filter(Boolean)
    : rows.filter((option: any) => String(option.id) === selectedIds[0])
  const current = selectedOptions[0] ?? null

  useEffect(() => {
    if (!open) return
    setSearch('')
    const initiallySelected = rows.findIndex((option: any) => option.disabled !== true && selectedIds.includes(String(option.id)))
    setActiveIndex(initiallySelected >= 0 ? initiallySelected : firstEnabledRow(rows))
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
    // Opening is the only event that resets the query and active row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const choose = (option: any) => {
    if (!option || option.disabled === true) return
    onChange(String(option.id))
    if (!multiple) close(true)
  }
  const moveActive = (delta: number) => setActiveIndex(index => nextEnabledRow(filtered, Math.min(index, Math.max(0, filtered.length - 1)), delta))
  const onPopupKeyDown = (event: any) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); event.nativeEvent?.stopImmediatePropagation?.()
      close(true); return
    }
    if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(1); return }
    if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(-1); return }
    if (event.key === 'Home') { event.preventDefault(); setActiveIndex(firstEnabledRow(filtered)); return }
    if (event.key === 'End') { event.preventDefault(); for (let i = filtered.length - 1; i >= 0; i -= 1) if (filtered[i].disabled !== true) { setActiveIndex(i); break } ; return }
    if (event.key === 'Enter') { event.preventDefault(); choose(filtered[activeIndex]); return }
    if (event.key === 'Tab') { close(false) }
  }
  const onTriggerKeyDown = (event: any) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!disabled && !open) setOpen(true)
      else if (open) searchRef.current?.focus()
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); event.nativeEvent?.stopImmediatePropagation?.()
      close(true)
    }
  }

  let triggerBody: React.ReactNode
  if (multiple) {
    triggerBody = selectedOptions.length === 0
      ? <span className="cu-pick-placeholder">{placeholder}</span>
      : <span className="cu-pick-chips">{selectedOptions.map((option: any) => <span key={option.id} className="cu-pick-chip">{option.title}</span>)}</span>
  } else {
    triggerBody = current
      ? <span className="cu-pick-current">{current.model ? <ModelBadge model={current.model} zh={zh} /> : null}<span className="cu-pick-value">{current.triggerLabel ?? current.title}</span></span>
      : <span className="cu-pick-placeholder">{placeholder}</span>
  }
  const activeOption = filtered[activeIndex]
  const child = open && position && portalRef?.current ? createPortal(
    <div
      ref={popupRef} id={popupId} className={`db-popup cu-pick-pop is-${variant}${multiple ? ' is-multiple' : ''}`} role="listbox"
      aria-label={ariaLabel} aria-multiselectable={multiple || undefined} style={position} onKeyDown={onPopupKeyDown}
      onMouseDown={(event: any) => event.stopPropagation()}
      onClick={(event: any) => { if ((event.target as Element)?.closest?.('button, input, [data-cu-keep]') === null) close(true) }}
    >
      <div className="db-popup-search cu-pick-search" data-cu-keep>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input
          ref={searchRef} value={search} placeholder={searchPlaceholder ?? t('cu.pick.search')} aria-label={searchPlaceholder ?? t('cu.pick.search')}
          aria-controls={popupId} aria-autocomplete="list" aria-activedescendant={activeOption && activeOption.disabled !== true ? `${popupId}-opt-${activeIndex}` : undefined}
          autoComplete="off" spellCheck={false}
          onChange={(event: any) => { setSearch(event.target.value); setActiveIndex(0) }}
        />
        {search.length > 0 && <button type="button" aria-label={t('cu.pick.clearSearch')} title={t('cu.pick.clearSearch')} onMouseDown={(event: any) => event.preventDefault()} onClick={() => { setSearch(''); setActiveIndex(0); searchRef.current?.focus() }}>×</button>}
      </div>
      <div className="db-popup-list cu-pick-list">
        {filtered.length === 0 && <div className="db-popup-empty cu-pick-empty">{emptyText ?? t('cu.pick.empty')}</div>}
        {filtered.map((option: any, index: number) => {
          const selected = selectedSet.has(String(option.id))
          return (
            <button
              key={option.id} id={`${popupId}-opt-${index}`} type="button" role="option" aria-selected={selected} aria-disabled={option.disabled === true || undefined}
              data-value={option.id} disabled={option.disabled === true} tabIndex={-1}
              className={`db-popup-row cu-pick-row${selected ? ' is-selected' : ''}${index === activeIndex ? ' is-active' : ''}`}
              onMouseDown={(event: any) => event.preventDefault()} onMouseMove={() => { if (index !== activeIndex) setActiveIndex(index) }}
              onClick={() => choose(option)}
            >
              <span className="db-popup-check" aria-hidden>{selected ? '✓' : ''}</span>
              <span className="db-popup-main">
                <span className="db-popup-title">
                  <span className="db-popup-title-text">{option.title}</span>
                  {option.model ? <ModelBadge model={option.model} zh={zh} /> : null}
                </span>
                {option.sub ? <span className="db-popup-sub">{option.sub}</span> : null}
              </span>
              {option.meta ? <span className="db-popup-meta">{option.meta}</span> : null}
            </button>
          )
        })}
      </div>
      <div className="db-popup-hint cu-pick-hint">{t('cu.pick.hint')}</div>
    </div>, portalRef.current) : null
  return (
    <>
      <button
        ref={triggerRef} id={id} type="button" className={`cu-pick-trigger is-${variant}${open ? ' is-open' : ''}`} disabled={disabled}
        aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? popupId : undefined}
        onClick={() => { if (!disabled) setOpen(!open) }} onKeyDown={onTriggerKeyDown}
      >
        {triggerBody}<span className="cu-caret" aria-hidden>▾</span>
      </button>
      {child}
    </>
  )
}

function effortChoicesFor(t: CheckupT, model: any, current?: string): any[] {
  const choices: any[] = [{ id: '', title: t('cu.effortProviderDefault'), sub: t('cu.effortProviderDefaultSub') }]
  for (const effort of effortOptionsFor(model)) {
    const id = String(effort?.id ?? '')
    if (id.length === 0) continue
    choices.push({ id, title: String(effort.name ?? effort.label ?? id), ...(effort.description ? { sub: String(effort.description) } : {}) })
  }
  if (current && !choices.some((choice: any) => choice.id === current)) choices.push({ id: current, title: current })
  return choices
}
function suggestedEffortFor(model: any): string {
  const efforts = effortOptionsFor(model)
  const preferred = String(model?.defaultEffort ?? '')
  return preferred && preferred !== 'off' && efforts.some((effort: any) => String(effort?.id ?? '') === preferred) ? preferred : ''
}

/**
 * Before starting, tested models are a hand-built group: empty by default,
 * entries added one at a time (model first, then reasoning effort), each with
 * its own top-right delete control, and a permanent add button capped by the
 * Host-advertised maximum.
 */
function ModelGroupEditor({ t, zh, models, selected, onSelected, maxModels }: any) {
  const portalRef = React.useContext(CheckupPortalContext)
  const list: any[] = Array.isArray(models) ? models : []
  const picked: any[] = Array.isArray(selected) ? selected : []
  const max = Number.isInteger(maxModels) && maxModels > 0 ? maxModels : CHECKUP_MAX_MODELS
  const atMax = picked.length >= max
  const [flowOpen, setFlowOpen] = useState(false)
  const [stage, setStage] = useState<'model' | 'effort'>('model')
  const [draftModel, setDraftModel] = useState<any | null>(null)
  const [draftEffort, setDraftEffort] = useState('')
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const popupRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const preferredWidth = Math.min(400, Math.max(320, typeof window === 'undefined' ? 380 : window.innerWidth - 16))
  const position = usePopupPlacement(flowOpen, anchorRef, preferredWidth)[0]
  const rawId = useId()
  const popupId = `cu-add-${rawId.replace(/[^A-Za-z0-9_-]/g, '-')}`
  const closeFlow = useCallback((restoreFocus: boolean) => {
    setFlowOpen(false); setStage('model'); setDraftModel(null); setSearch(''); setActiveIndex(0)
    if (restoreFocus) window.setTimeout(() => anchorRef.current?.focus(), 0)
  }, [])
  usePopupDismiss(flowOpen, closeFlow, [anchorRef, popupRef])
  useEffect(() => { if (atMax && flowOpen) closeFlow(false) }, [atMax, flowOpen, closeFlow])

  const infoFor = (item: any) => list.find((candidate: any) => candidate.providerId === item.provider && refOfModel(candidate).model === item.model)
  const pickedKeys = new Set(picked.map((item: any) => selectedKey(item)))
  const modelRows = list.map((model: any, index: number) => {
    const ref = refOfModel(model)
    return { id: `${model.providerId}\u0000${model.value}\u0000${index}`, model, ref, disabled: pickedKeys.has(selectedKey(ref)) }
  })
  const filteredModels = checkupFuzzyFilter(search, modelRows, (row: any) => [row.model.name, row.model.value, row.model.provider, row.model.providerId, badgeText(row.model.badge, zh), badgeText(row.model.badge, !zh)].join(' '))
  const effortRows = stage === 'effort' ? effortChoicesFor(t, draftModel) : []
  const filteredEfforts = stage === 'effort' ? checkupFuzzyFilter(search, effortRows, (row: any) => [row.title, row.id, row.sub].filter(Boolean).join(' ')) : []
  const visibleRows: any[] = stage === 'model' ? filteredModels : filteredEfforts
  const activeRow = visibleRows[Math.min(activeIndex, Math.max(0, visibleRows.length - 1))]
  const activeOptionId = activeRow && activeRow.disabled !== true ? `${popupId}-opt-${Math.min(activeIndex, visibleRows.length - 1)}` : undefined
  const focusSearch = () => window.setTimeout(() => searchRef.current?.focus(), 0)
  const resetQuery = () => { setSearch(''); setActiveIndex(0) }
  const openFlow = () => {
    if (atMax || models === null) return
    if (flowOpen) { closeFlow(false); return }
    setStage('model'); setDraftModel(null); setDraftEffort(''); resetQuery(); setFlowOpen(true); focusSearch()
  }
  const backToModel = () => { setStage('model'); setDraftModel(null); setDraftEffort(''); resetQuery(); focusSearch() }
  const pickModel = (row: any) => {
    if (!row || row.disabled) return
    setDraftModel(row.model); setStage('effort'); setDraftEffort(suggestedEffortFor(row.model)); resetQuery(); focusSearch()
  }
  const commit = (effortId: string) => {
    if (!draftModel) return
    const ref = refOfModel(draftModel, effortId || undefined)
    if (!pickedKeys.has(selectedKey(ref))) onSelected([...picked, ref])
    closeFlow(true)
  }
  const pickEffort = (row: any) => { if (row) commit(String(row.id ?? '')) }
  const setEffort = (item: any, effort: string) => {
    const key = selectedKey(item)
    onSelected(picked.map((entry: any) => {
      if (selectedKey(entry) !== key) return entry
      const next = { ...entry }; if (effort) next.reasoningEffort = effort; else delete next.reasoningEffort; return next
    }))
  }
  const removeEntry = (item: any) => onSelected(picked.filter((entry: any) => selectedKey(entry) !== selectedKey(item)))
  const onFlowKeyDown = (event: any) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); event.nativeEvent?.stopImmediatePropagation?.()
      closeFlow(true); return
    }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => nextEnabledRow(visibleRows, Math.min(index, Math.max(0, visibleRows.length - 1)), 1)); return }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => nextEnabledRow(visibleRows, Math.min(index, Math.max(0, visibleRows.length - 1)), -1)); return }
    if (event.key === 'Enter') {
      event.preventDefault()
      const row = visibleRows[Math.min(activeIndex, Math.max(0, visibleRows.length - 1))]
      if (!row || row.disabled) return
      if (stage === 'model') pickModel(row); else pickEffort(row)
      return
    }
    if (event.key === 'Tab') closeFlow(false)
  }
  const disabled = models === null || atMax
  const flow = flowOpen && position && portalRef?.current ? createPortal(
    <div
      ref={popupRef} id={popupId} className="db-popup cu-pick-pop cu-add-pop" role="dialog" aria-label={t('cu.addModelTitle')} style={position}
      onKeyDown={onFlowKeyDown} onMouseDown={(event: any) => event.stopPropagation()}
      onClick={(event: any) => { if ((event.target as Element)?.closest?.('button, input, [data-cu-keep]') === null) closeFlow(false) }}
    >
      <div className="cu-add-head" data-cu-keep>
        <div className="cu-add-title">{t('cu.addModelTitle')}</div>
        <div className="cu-add-steps" aria-label={`${t('cu.addModelStep1')} → ${t('cu.addModelStep2')}`}>
          <span className={`cu-add-step${stage === 'model' ? ' is-current' : ' is-done'}`}>{t('cu.addModelStep1')}</span><span className="cu-add-arrow" aria-hidden>→</span>
          <span className={`cu-add-step${stage === 'effort' ? ' is-current' : ''}`}>{t('cu.addModelStep2')}</span>
        </div>
      </div>
      {stage === 'effort' && draftModel ? (
        <div className="cu-add-picked" data-cu-keep>
          <div className="cu-add-picked-main">
            <span className="db-popup-title"><span className="db-popup-title-text">{draftModel.name ?? draftModel.value}</span><ModelBadge model={draftModel} zh={zh} /></span>
            <span className="db-popup-sub">{draftModel.provider} · {draftModel.value}</span><span className="cu-add-question">{t('cu.addModelPickEffort', { model: draftModel.name ?? draftModel.value })}</span>
          </div>
          <button type="button" className="cu-btn is-small is-ghost cu-add-change" onClick={backToModel}>{t('cu.addModelChange')}</button>
        </div>
      ) : null}
      <div className="db-popup-search cu-pick-search cu-add-search" data-cu-keep>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input
          ref={searchRef} value={search} autoComplete="off" spellCheck={false} aria-autocomplete="list" aria-controls={`${popupId}-list`} aria-activedescendant={activeOptionId}
          placeholder={stage === 'model' ? t('cu.searchModels') : t('cu.addModelSearchEffort')} aria-label={stage === 'model' ? t('cu.searchModels') : t('cu.addModelSearchEffort')}
          onChange={(event: any) => { setSearch(event.target.value); setActiveIndex(0) }}
        />
        {search.length > 0 && <button type="button" aria-label={t('cu.pick.clearSearch')} title={t('cu.pick.clearSearch')} onMouseDown={(event: any) => event.preventDefault()} onClick={() => { resetQuery(); searchRef.current?.focus() }}>×</button>}
      </div>
      <div id={`${popupId}-list`} className="db-popup-list cu-pick-list cu-add-list" role="listbox" aria-label={stage === 'model' ? t('cu.addModelStep1') : t('cu.addModelStep2')}>
        {visibleRows.length === 0 && <div className="db-popup-empty cu-pick-empty">{stage === 'model' ? (list.length === 0 ? t('cu.addModelNoModels') : t('cu.modelsEmpty')) : t('cu.pick.empty')}</div>}
        {stage === 'effort' && draftModel && effortOptionsFor(draftModel).length === 0 && <div className="cu-add-note">{t('cu.addModelNoEffort')}</div>}
        {visibleRows.map((row: any, index: number) => stage === 'model' ? (
          <button
            key={row.id} id={`${popupId}-opt-${index}`} type="button" role="option" aria-selected={false} aria-disabled={row.disabled || undefined} disabled={row.disabled}
            data-value={`${row.model.providerId}/${row.model.value}`} tabIndex={-1} className={`db-popup-row cu-pick-row cu-add-row${index === activeIndex ? ' is-active' : ''}`}
            onMouseDown={(event: any) => event.preventDefault()} onMouseMove={() => { if (index !== activeIndex) setActiveIndex(index) }} onClick={() => pickModel(row)}
          >
            <span className="db-popup-check" aria-hidden>{row.disabled ? '✓' : ''}</span>
            <span className="db-popup-main">
              <span className="db-popup-title"><span className="db-popup-title-text">{row.model.name ?? row.model.value}</span><ModelBadge model={row.model} zh={zh} /></span>
              <span className="db-popup-sub">{row.model.provider} · {row.model.value}</span>
            </span>
            <span className="db-popup-meta">{row.disabled ? t('cu.addModelAlready') : '›'}</span>
          </button>
        ) : (
          <button
            key={row.id || '__default__'} id={`${popupId}-opt-${index}`} type="button" role="option" aria-selected={row.id === draftEffort}
            data-value={row.id} tabIndex={-1} className={`db-popup-row cu-pick-row cu-add-row${row.id === draftEffort ? ' is-selected' : ''}${index === activeIndex ? ' is-active' : ''}`}
            onMouseDown={(event: any) => event.preventDefault()} onMouseMove={() => { if (index !== activeIndex) setActiveIndex(index) }} onClick={() => pickEffort(row)}
          >
            <span className="db-popup-check" aria-hidden>{row.id === draftEffort ? '✓' : ''}</span>
            <span className="db-popup-main">
              <span className="db-popup-title"><span className="db-popup-title-text">{row.title}</span></span>
              {row.sub ? <span className="db-popup-sub">{row.sub}</span> : null}
            </span>
            {row.id ? <span className="db-popup-meta">{row.id}</span> : null}
          </button>
        ))}
      </div>
      <div className="db-popup-hint cu-pick-hint">{t('cu.pick.hint')}</div>
    </div>, portalRef.current) : null

  return (
    <div className="cu-model-group">
      <div className="cu-model-group-head">
        <div className="cu-model-group-copy"><span className="cu-model-group-title">{t('cu.models')}</span><span className="cu-model-group-hint">{t('cu.modelsGroupHint')}</span></div>
        <span className="cu-model-count" aria-live="polite">{t('cu.modelsCount', { n: picked.length, max })}</span>
      </div>
      {picked.length === 0 ? (
        <div className="cu-model-emptybox"><Icon name="tool" size={18} /><div><strong>{t('cu.modelsNoneTitle')}</strong><span>{t('cu.modelsNoneHint')}</span></div></div>
      ) : (
        <div className="cu-model-entries">
          {picked.map((item: any, index: number) => {
            const info = infoFor(item)
            const name = info?.name ?? item.model ?? `${item.provider}/${item.model}`
            const provider = info?.provider ?? item.provider
            const choices = effortChoicesFor(t, info, item.reasoningEffort)
            return (
              <div className="cu-model-card" key={`${selectedKey(item)}-${index}`}>
                <button type="button" className="cu-model-card-remove" aria-label={t('cu.removeModel', { name })} title={t('cu.removeModel', { name })} onClick={() => removeEntry(item)}><Icon name="close" size={15} /></button>
                <div className="cu-model-card-top"><span className="cu-model-card-index">{String(index + 1).padStart(2, '0')}</span><div className="cu-model-card-title"><span className="cu-model-card-name" title={name}>{name}</span>{info ? <ModelBadge model={info} zh={zh} /> : null}</div></div>
                <div className="cu-model-card-provider" title={`${provider} / ${item.model}`}>{provider} <span aria-hidden>·</span> {item.model}</div>
                <div className="cu-model-card-effort">
                  <span className="cu-model-card-effort-label">{t('cu.effortLabel')}</span>
                  <CheckupPicker
                    t={t} zh={zh} options={choices} value={item.reasoningEffort ?? ''} onChange={(effort: string) => setEffort(item, effort)}
                    ariaLabel={t('cu.effortFor', { model: name })} variant="compact" disabled={!info || effortOptionsFor(info).length === 0}
                    searchPlaceholder={t('cu.effortSearch')} menuWidth={250}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div className="cu-model-addbar">
        <button ref={anchorRef} type="button" className="cu-btn cu-add-model-btn" disabled={disabled} aria-haspopup="dialog" aria-expanded={flowOpen} aria-controls={flowOpen ? popupId : undefined} onClick={openFlow}>
          <Icon name="plus" size={15} />{t('cu.addModel')}
        </button>
        {atMax ? <span className="cu-model-addhint is-limit">{t('cu.addModelMaxReached', { max })}</span> : models === null ? <span className="cu-model-addhint">{t('cu.addModelNeedCatalog')}</span> : null}
      </div>
      {flow}
    </div>
  )
}

/* ── question editor / capability inheritance ────────────────────────── */

function capLabel(t: CheckupT, key: string): string { return t(`cu.cap.${key}`) }
function QuestionEditor({ t, zh, existing, builtin, onClose, onSave }: any) {
  const isBuiltin = builtin || existing?.origin === 'builtin'
  const fixed = existing ?? null
  const [title, setTitle] = useState(fixed?.title ?? '')
  const [prompt, setPrompt] = useState(fixed?.prompt ?? '')
  const [base, setBase] = useState<any>(fixed?.base ?? 'local')
  const [overrides, setOverrides] = useState<Record<string, boolean>>(() => ({ ...(fixed?.overrides ?? {}) }))
  const [enabled, setEnabled] = useState(fixed?.enabled !== false)
  const [grading, setGrading] = useState<'manual' | 'exact'>(fixed?.graderId === 'custom-exact-v1' ? 'exact' : 'manual')
  const [acceptedText, setAcceptedText] = useState((fixed?.acceptedAnswers ?? []).join('\n'))
  const [answerRule, setAnswerRule] = useState(fixed?.answerRule ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const effective = effectiveCapabilities({ base, overrides })
  const openBook = isOpenBook(effective)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const changeOverride = (key: string, value: string) => {
    const next = { ...overrides }
    if (value === 'inherit') delete next[key]; else next[key] = value === 'on'
    setOverrides(next)
  }
  const save = async () => {
    setError('')
    if (!isBuiltin) {
      if (title.trim().length === 0) { setError(t('cu.editor.errTitle')); return }
      if (prompt.trim().length === 0) { setError(t('cu.editor.errPrompt')); return }
    }
    let acceptedAnswers: string[] | undefined
    if (!isBuiltin && grading === 'exact') {
      acceptedAnswers = [...new Set(acceptedText.split(/\r?\n/).map((line: string) => line.trim()).filter((line: string) => line.length > 0))]
      if (acceptedAnswers.length === 0) { setError(t('cu.editor.errExact')); return }
    }
    let payload: any
    if (isBuiltin && existing) payload = { id: existing.id, origin: 'builtin', base, overrides, enabled }
    else if (existing) payload = { id: existing.id, origin: 'custom', title: title.trim(), prompt: prompt.trim(), grading, ...(acceptedAnswers ? { acceptedAnswers } : {}), answerRule: answerRule.trim(), base, overrides, enabled }
    else payload = { origin: 'custom', title: title.trim(), prompt: prompt.trim(), grading, ...(acceptedAnswers ? { acceptedAnswers } : {}), answerRule: answerRule.trim(), base, overrides, enabled }
    setSaving(true)
    try {
      await onSave(payload, existing ? existing.revision : undefined)
      onClose()
    } catch (cause: any) {
      const code = cause?.code
      setError(t('cu.editor.errSave', { detail: errorText(cause) }))
      if (code === 'conflict') setError(t('cu.editor.conflict'))
    } finally { setSaving(false) }
  }
  return (
    <div className="cu-modal-backdrop" role="presentation" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cu-modal" role="dialog" aria-modal="true" aria-labelledby="cu-editor-title" tabIndex={-1}>
        <div className="cu-modal-head">
          <div><h3 id="cu-editor-title" className="cu-modal-title">{isBuiltin ? t('cu.editor.builtin') : existing ? t('cu.editor.edit') : t('cu.editor.new')}</h3>
            <p className="cu-modal-sub">{isBuiltin ? t('cu.editor.promptFixed') : t('cu.editor.baseDesc')}</p></div>
          <button type="button" className="cu-icon-btn" aria-label={t('cu.artifact.close')} onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="cu-modal-body">
          {!isBuiltin && (
            <div className="cu-form-row">
              <label className="cu-field"><span className="cu-field-label">{t('cu.editor.title')}</span><input className="cu-input" value={title} maxLength={80} onChange={(e: any) => setTitle(e.target.value)} autoFocus /></label>
              <div className="cu-field"><span className="cu-field-label">{t('cu.editor.grader')}</span>
                <CheckupPicker
                  t={t} zh={zh} id="cu-editor-grader" options={[{ id: 'manual', title: t('cu.editor.manual') }, { id: 'exact', title: t('cu.editor.exact') }]}
                  value={grading} onChange={(value: string) => setGrading(value === 'exact' ? 'exact' : 'manual')} ariaLabel={t('cu.editor.grader')}
                  menuWidth={360} searchPlaceholder={t('cu.pick.search')}
                />
              </div>
            </div>
          )}
          <label className="cu-field"><span className="cu-field-label">{t('cu.editor.prompt')}</span>
            {isBuiltin ? <div className="cu-question-prompt">{existing?.prompt ?? prompt}</div> : <textarea className="cu-textarea" rows={7} value={prompt} onChange={(e: any) => setPrompt(e.target.value)} />}
          </label>
          {!isBuiltin && grading === 'exact' && (
            <label className="cu-field"><span className="cu-field-label">{t('cu.editor.accepted')}</span><textarea className="cu-textarea" rows={4} value={acceptedText} onChange={(e: any) => setAcceptedText(e.target.value)} /><span className="cu-field-hint">{t('cu.editor.acceptedHint')}</span></label>
          )}
          {!isBuiltin ? (
            <label className="cu-field"><span className="cu-field-label">{t('cu.editor.rule')}</span><textarea className="cu-textarea" rows={2} value={answerRule} onChange={(e: any) => setAnswerRule(e.target.value)} /></label>
          ) : <div className="cu-subtle">{t('cu.answerRule')}：{existing?.answerRule}</div>}
          <div className="cu-field">
            <label className="cu-field-label" htmlFor="cu-editor-base">{t('cu.editor.base')}</label>
            <CheckupPicker
              t={t} zh={zh} id="cu-editor-base" options={CAPABILITY_BASES.map((id: any) => ({ id, title: t(`cu.presets.${id}`), sub: t(`cu.presetDesc.${id}`) }))}
              value={base} onChange={(value: string) => setBase(value)} ariaLabel={t('cu.editor.base')} menuWidth={440} searchPlaceholder={t('cu.pick.search')}
            />
            <span className="cu-field-hint">{t('cu.editor.baseDesc')}</span>
          </div>
          <div className="cu-field">
            <span className="cu-field-label">{t('cu.editor.overrides')}</span>
            <div className="cu-override-grid">
              {CAPABILITY_KEYS.map((key: any) => {
                const baseOn = CAPABILITY_PRESETS[base as keyof typeof CAPABILITY_PRESETS].capabilities[key]
                const value = Object.prototype.hasOwnProperty.call(overrides, key) ? (overrides[key] ? 'on' : 'off') : 'inherit'
                return (
                  <div key={key} className="cu-override">
                    <span className="cu-override-label">{capLabel(t, key)}</span>
                    <CheckupPicker
                      t={t} zh={zh} variant="compact" menuWidth={240} searchPlaceholder={t('cu.pick.search')}
                      options={[{ id: 'inherit', title: t('cu.editor.inherit', { v: baseOn ? (zh ? '开' : 'on') : (zh ? '关' : 'off') }) }, { id: 'on', title: t('cu.editor.on') }, { id: 'off', title: t('cu.editor.off') }]}
                      value={value} onChange={(next: string) => changeOverride(key, next)} ariaLabel={`${capLabel(t, key)} override`}
                    />
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 8 }}><button type="button" className="cu-btn is-small is-ghost" onClick={() => { setBase('pure'); setOverrides({ fsRead: true }) }}>{t('cu.editor.readonlyPreset')}</button></div>
          </div>
          <div className="cu-effective">
            <div className="cu-effective-title">{t('cu.editor.effective')} <Chip kind={openBook ? 'is-open' : 'plain'}>{openBook ? t('cu.openBook') : t('cu.closedBook')}</Chip></div>
            <div className="cu-caps-list">{CAPABILITY_KEYS.map((key: any) => <span key={key} className={`cu-chip ${effective[key] ? 'is-granted' : 'is-missing'}`}>{capLabel(t, key)}</span>)}</div>
          </div>
          <label className="cu-checkbox-label"><input type="checkbox" checked={enabled} onChange={(e: any) => setEnabled(e.target.checked)} />{t('cu.editor.enabled')}</label>
          {error && <div className="cu-error" role="alert">{error}</div>}
        </div>
        <div className="cu-modal-foot">
          <button type="button" className="cu-btn" onClick={onClose}>{t('cu.editor.cancel')}</button>
          <button type="button" className="cu-btn is-primary" onClick={() => void save()} disabled={saving}>{saving ? t('cu.editor.saving') : t('cu.editor.save')}</button>
        </div>
      </div>
    </div>
  )
}

/* ── run cards, result matrix, lanes ─────────────────────────────────── */

function runStatusInfo(t: CheckupT, status: string): { label: string; kind: string } {
  const map: Record<string, [string, string]> = { running: ['cu.run.running', 'busy'], cancelling: ['cu.run.cancelling', 'busy'], done: ['cu.run.done', 'ok'], cancelled: ['cu.run.cancelled', 'plain'], interrupted: ['cu.run.interrupted', 'warn'], queued: ['cu.run.queued', 'plain'], failed: ['cu.run.failed', 'bad'] }
  const entry = map[status] ?? ['cu.run.done', 'plain']; return { label: t(entry[0]), kind: entry[1] }
}
function jobStatusLabel(t: CheckupT, job: any): string {
  if (job.status === 'running' && job.incompat === true) return t('cu.lane.incompat')
  return t(`cu.lane.${job.status}`)
}
function jobStatusKind(job: any): string { return job.status === 'done' ? (job.verdict?.final === 'invalid' ? 'bad' : job.verdict?.final === 'valid' ? 'ok' : 'warn') : job.status === 'failed' ? 'bad' : job.status === 'auditing' || job.status === 'awaiting_audit' || job.status === 'running' ? 'busy' : job.status === 'interrupted' ? 'warn' : 'plain' }
function verdictInfo(t: CheckupT, verdict: any, job?: any): { label: string; kind: string } {
  if (!verdict) return { label: t('cu.verdict.pending'), kind: 'pending' }
  if (verdict.final === 'valid') return { label: verdict.finalSource === 'review' ? t('cu.verdict.reviewValid') : t('cu.verdict.valid'), kind: 'valid' }
  if (verdict.final === 'invalid') return { label: verdict.finalSource === 'review' ? t('cu.verdict.reviewInvalid') : verdict.autoSource === 'deterministic' ? t('cu.verdict.detInvalid') : t('cu.verdict.invalid'), kind: 'invalid' }
  if (job?.status === 'awaiting_audit') return { label: t('cu.verdict.awaitingAudit'), kind: 'pending' }
  if (job?.status === 'auditing') return { label: t('cu.verdict.auditing'), kind: 'pending' }
  const reason = verdict.pendingReason
  if (reason === 'suspicious') return { label: t('cu.verdict.suspicious'), kind: 'pending' }
  if (reason === 'unable') return { label: t('cu.verdict.unable'), kind: 'pending' }
  if (reason === 'auditing') return { label: t('cu.verdict.auditing'), kind: 'pending' }
  return { label: t('cu.verdict.unreviewed'), kind: 'pending' }
}
function gradeDisplay(t: CheckupT, grade: any): { label: string; kind: string; note: string } {
  if (!grade) return { label: t('cu.runningShort'), kind: 'plain', note: '' }
  switch (grade.result) {
    case 'pass': return { label: t('cu.grade.correct'), kind: 'ok', note: t('cu.grade.correctNote') }
    case 'fail': return { label: t('cu.grade.wrong'), kind: 'bad', note: grade.answer === null || grade.answer === undefined ? grade.reason : t('cu.grade.wrongNote', { answer: grade.answer }) }
    case 'unclear': return { label: t('cu.grade.unclear'), kind: 'warn', note: grade.reason || t('cu.grade.unclearNote') }
    case 'animated': return { label: t('cu.grade.animated'), kind: 'ok', note: t('cu.grade.animatedNote') }
    case 'static': return { label: t('cu.grade.static'), kind: 'warn', note: grade.reason || t('cu.grade.staticNote') }
    case 'rendered': return { label: t('cu.grade.rendered'), kind: 'plain', note: t('cu.grade.renderedNote') }
    case 'no-svg': return { label: t('cu.grade.noSvg'), kind: 'warn', note: grade.reason ?? '' }
    case 'no-html': return { label: t('cu.grade.noHtml'), kind: 'warn', note: grade.reason ?? '' }
    case 'render-failed': return { label: t('cu.grade.renderFailed'), kind: 'warn', note: grade.reason ?? '' }
    case 'incomplete': return { label: t('cu.grade.incomplete'), kind: 'warn', note: grade.reason || t('cu.grade.incompleteNote') }
    case 'manual': return { label: t('cu.grade.manual'), kind: 'plain', note: grade.reason ?? '' }
    default: return { label: String(grade.result ?? ''), kind: 'plain', note: grade.reason ?? '' }
  }
}
function pelicanTarget(attempt: any, zh: boolean): any {
  const g = attempt.grade ?? {}
  return { type: 'pelican', title: `${attempt.questionTitle ?? ''} · ${attempt.model?.model ?? ''}`, animation: g.animationArtifact ?? null, screenshot: g.screenshotArtifact ?? null, originalSvg: g.rawArtifact ?? null, originalIsHtml: g.rawArtifact?.kind === 'pelican-original-html', sanitizedSvg: g.sanitizedArtifact ?? null }
}
function summaryAttempts(run: any, qid: string): any[] {
  const result: any[] = []
  for (const job of run.jobs ?? []) for (const attempt of job.attempts ?? []) if (attempt.questionId === qid) result.push(attempt)
  return result
}
function questionChipInfo(t: CheckupT, run: any, q: any): { label: string; kind: string } {
  const attempts = summaryAttempts(run, q.id)
  if (attempts.length === 0) return { label: `${q.title} —`, kind: 'plain' }
  let pass = 0, wrong = 0, animated = 0, legacyStatic = 0, noImage = 0, manual = 0, incomplete = 0, running = 0
  for (const a of attempts) {
    if (a.status !== 'completed') { if (a.status === 'running') running += 1; else incomplete += 1; continue }
    const r = a.gradeResult
    if (r === 'pass') pass += 1; else if (r === 'animated') animated += 1; else if (r === 'rendered') legacyStatic += 1; else if (r === 'fail' || r === 'unclear') wrong += 1
    else if (r === 'static' || r === 'no-svg' || r === 'no-html' || r === 'render-failed') noImage += 1; else if (r === 'manual') manual += 1; else incomplete += 1
  }
  const title = q.openBook === true ? `${t('cu.openBook')} · ${q.title}` : q.title
  if (q.graderId === 'pelican-delivery-v1') return { label: `${title} · ${t('cu.animatedShort')} ${animated}${legacyStatic > 0 ? ` · ${t('cu.legacyStaticShort')} ${legacyStatic}` : ''} · ${t('cu.notPassedShort')} ${noImage}${incomplete + running > 0 ? ` · ${t('cu.incomplete')} ${incomplete + running}` : ''}`, kind: noImage + incomplete + running > 0 ? 'warn' : animated > 0 ? 'ok' : 'plain' }
  if (q.graderId === 'custom-manual-v1') return { label: `${title} · ${t('cu.manualPending')} ${manual + running}${incomplete > 0 ? ` · ${t('cu.incomplete')} ${incomplete}` : ''}`, kind: 'plain' }
  return { label: `${title} · 正确 ${pass} · 未通过 ${wrong + incomplete + running}${running > 0 ? ' …' : ''}`, kind: wrong + incomplete + running > 0 ? 'warn' : 'ok' }
}
function unfinishedCount(run: any): number {
  let count = 0
  for (const job of run.jobs ?? []) {
    const ids: string[] = job.questionIds ?? []
    for (const qid of ids) {
      const attempts = (job.attempts ?? []).filter((a: any) => a.questionId === qid)
      if (!attempts.some((a: any) => a.status === 'completed')) count += 1
    }
  }
  return count
}

function ResultMatrix({ t, zh, detail, onArtifact }: any) {
  const questions: any[] = detail.run.plan?.questions ?? []
  const jobs: any[] = detail.jobs ?? []
  if (questions.length === 0) return null
  return (
    <div className="cu-matrix-wrap">
      <table className="cu-matrix">
        <thead><tr><th>{t('cu.matrix.model')}</th>{questions.map((q: any) => <th key={q.id}>{q.title} {q.openBook && <Chip kind="is-open">{t('cu.openBook')}</Chip>}</th>)}<th>{t('cu.matrix.audit')}</th></tr></thead>
        <tbody>
          {jobs.map((job: any) => (
            <tr key={job.id}>
              <td><div className="cu-matrix-model-cell"><span className="cu-matrix-model">{job.model.model}</span><span className="cu-subtle">{job.model.provider}{job.model.reasoningEffort ? ` · ${job.model.reasoningEffort}` : ''}</span></div></td>
              {questions.map((q: any) => {
                if (!(job.questionIds ?? []).includes(q.id)) return <td key={q.id}><span className="cu-subtle">— {t('cu.notInRun')}</span></td>
                const attempt: any = (job.attempts ?? []).find((a: any) => a.questionId === q.id)
                if (!attempt) return <td key={q.id}><Chip kind={job.status === 'queued' ? 'plain' : 'busy'}>{job.status === 'queued' ? t('cu.queuedShort') : t('cu.runningShort')}</Chip></td>
                if (attempt.status === 'completed' && attempt.grade) {
                  const g = attempt.grade
                  if (g.result === 'animated' || g.result === 'rendered' || g.result === 'static') {
                    const live = g.result === 'animated'
                    const shot = live ? (g.animationArtifact ?? g.screenshotArtifact) : g.screenshotArtifact
                    const title = live ? t('cu.animatedTitle') : t('cu.renderedTitle')
                    return <td key={q.id}><div className="cu-matrix-cell"><Chip kind={live ? 'ok' : g.result === 'static' ? 'warn' : 'plain'}>{live ? t('cu.animatedShort') : g.result === 'static' ? t('cu.staticShort') : t('cu.legacyStaticShort')}</Chip>{shot ? <button type="button" style={{ border: 0, padding: 0, background: 'transparent' }} aria-label={title} title={title} onClick={() => onArtifact(pelicanTarget(attempt, zh))}><ArtifactImage t={t} artifact={shot} className="cu-thumb" alt={title} /></button> : null}</div></td>
                  }
                  if (g.result === 'no-svg' || g.result === 'no-html') return <td key={q.id}><span title={g.reason}><Chip kind="warn">{t('cu.noImageShort')}</Chip></span></td>
                  if (g.result === 'render-failed') return <td key={q.id}><span title={g.reason}><Chip kind="warn">{t('cu.renderFailed')}</Chip></span></td>
                  if (g.result === 'manual') return <td key={q.id}><Chip kind="plain">{t('cu.manualPending')}</Chip></td>
                  if (g.result === 'pass') return <td key={q.id}><div className="cu-matrix-cell"><Chip kind="ok">{q.graderId === 'custom-exact-v1' ? t('cu.grade.exactPass') : t('cu.correct')}</Chip></div></td>
                  if (g.result === 'fail' || g.result === 'unclear') return <td key={q.id}><div className="cu-matrix-cell"><Chip kind="bad">{q.graderId === 'candy-final-v1' ? t('cu.wrong') : t('cu.grade.exactFail')}</Chip>{q.graderId === 'candy-final-v1' && <span className="cu-subtle">{g.answer !== null && g.answer !== undefined ? t('cu.candyAnswer', { answer: g.answer }) : t('cu.noAnswerNumber')}</span>}</div></td>
                  return <td key={q.id}><Chip kind="warn">{t('cu.incomplete')}</Chip></td>
                }
                if (attempt.status === 'failed' || attempt.status === 'cancelled' || attempt.status === 'interrupted') return <td key={q.id}><Chip kind="warn">{t('cu.incomplete')}</Chip></td>
                return <td key={q.id}><Chip kind="busy">{t('cu.runningShort')}</Chip></td>
              })}
              <td className="cu-matrix-audit">{(() => { const info = verdictInfo(t, job.verdict, job); return <Chip kind={info.kind === 'valid' ? 'ok' : info.kind === 'invalid' ? 'bad' : 'warn'}>{info.label}</Chip> })()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RunCard({ t, zh, run, detail, detailError, expanded, active, stopping, retrying, onToggle, onStop, onRetry, onRelated, onReaudit, onReview, onArtifact, onReviewInfo, reauditing, catalog }: any) {
  const status = runStatusInfo(t, run.status)
  const counts = run.counts ?? {}
  const questions: any[] = run.plan?.questions ?? []
  const running = run.status === 'running' || run.status === 'cancelling' || run.status === 'queued'
  const unfinished = unfinishedCount(run)
  const models = (run.plan?.models ?? []).map((m: any) => m.model).join('、')
  const detailRun = detail?.run ?? run
  return (
    <article id={`cu-run-${run.id}`} className={`cu-run${expanded ? ' is-expanded' : ''}${active ? ' is-active' : ''}`}>
      <div className="cu-run-head">
        <button type="button" className="cu-run-toggle" aria-expanded={expanded} aria-controls={`cu-run-body-${run.id}`} onClick={onToggle}>
          <span className="cu-config-chevron"><Icon name="chev" size={16} /></span>
          <span className="cu-run-titlewrap">
            <span className="cu-run-titleline"><span className="cu-run-time">{nowLabel(run.createdAt, zh)}</span><Chip kind={status.kind}>{status.label}</Chip>{(counts.invalid ?? 0) > 0 || (counts.violations ?? 0) > 0 ? <Chip kind="bad">{t('cu.violationsN', { n: Math.max(counts.invalid ?? 0, 0) })}</Chip> : null}{run.relation?.kind === 'retry' && <Chip kind="plain">{t('cu.retryOf')}</Chip>}</span>
            <span className="cu-run-models">{t('cu.modelsN', { n: run.plan?.models?.length ?? 0 })} · {models}{run.plan?.auditModel ? ` · ${t('cu.auditModel')} ${run.plan.auditModel.model}` : ''}</span>
            <span className="cu-run-summary-line">{questions.map((q: any) => { const info = questionChipInfo(t, run, q); return <Chip key={q.id} kind={info.kind}>{info.label}</Chip> })}</span>
          </span>
        </button>
        <div className="cu-run-actions">
          {active && running && <button type="button" className="cu-btn is-small is-danger" onClick={onStop} disabled={stopping || run.status === 'cancelling'}><Icon name="stop" size={12} />{stopping || run.status === 'cancelling' ? t('cu.stopping') : t('cu.stop')}</button>}
          {!running && unfinished > 0 && <button type="button" className="cu-btn is-small" onClick={onRetry} disabled={retrying}><Icon name="retry" size={13} />{retrying ? t('cu.starting') : t('cu.retryUnfinished', { n: unfinished })}</button>}
          {run.relatedRunId && <button type="button" className="cu-btn is-small is-ghost" onClick={onRelated}><Icon name="history" size={14} />{t('cu.viewRelated')}</button>}
        </div>
      </div>
      {expanded && (
        <div id={`cu-run-body-${run.id}`} className="cu-run-body">
          {run.error && <div className="cu-error cu-run-error" role="alert">{run.error.message ?? t('cu.runError', { detail: run.error })}</div>}
          {!detail && !detailError && <div className="cu-loading">{t('cu.loadDetail')}</div>}
          {detailError && <div className="cu-error" role="alert">{t('cu.detailFailed', { detail: detailError })}</div>}
          {detail && (
            <>
              <div className="cu-counts">
                <span className="cu-stat">{t('cu.verdict.valid')} <strong>{detailRun.counts?.valid ?? 0}</strong></span>
                <span className="cu-stat">{t('cu.verdict.invalid')} <strong>{detailRun.counts?.invalid ?? 0}</strong></span>
                <span className="cu-stat">{t('cu.verdict.pending')} <strong>{detailRun.counts?.pending ?? 0}</strong></span>
                <span className="cu-stat">{t('cu.incomplete')} <strong>{detailRun.counts?.incomplete ?? 0}</strong></span>
              </div>
              <ResultMatrix t={t} zh={zh} detail={detail} onArtifact={onArtifact} />
              <RunLanes t={t} zh={zh} detail={detail} catalog={catalog} onArtifact={onArtifact} onReview={onReview} onReaudit={onReaudit} reauditing={reauditing} onJumpNotice={onReviewInfo} />
            </>
          )}
        </div>
      )}
    </article>
  )
}

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 900px)').matches : false)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(max-width: 900px)')
    const update = () => setNarrow(media.matches)
    update(); media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])
  return narrow
}

function RunLanes({ t, zh, detail, catalog, onArtifact, onReview, onReaudit, reauditing, onJumpNotice }: any) {
  const narrow = useNarrow()
  const jobs: any[] = detail.jobs ?? []
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  useEffect(() => { if (activeJobId !== null && !jobs.some((job: any) => job.id === activeJobId)) setActiveJobId(jobs[0]?.id ?? null); else if (activeJobId === null && jobs.length > 0) setActiveJobId(jobs[0].id) }, [jobs, activeJobId])
  const currentId = activeJobId && jobs.some((job: any) => job.id === activeJobId) ? activeJobId : jobs[0]?.id ?? null
  const visible = narrow ? jobs.filter((job: any) => job.id === currentId) : jobs
  return (
    <>
      {narrow && jobs.length > 1 && (
        <div className="cu-lane-tabs" role="tablist" aria-label={t('cu.lane.tabs')}>
          {jobs.map((job: any) => { const selected = job.id === currentId; const info = verdictInfo(t, job.verdict, job); return <button key={job.id} type="button" role="tab" aria-selected={selected} className="cu-lane-tab" onClick={() => setActiveJobId(job.id)}><span className={`cu-dot is-${job.status === 'done' && info.kind === 'valid' ? 'ok' : info.kind === 'invalid' ? 'bad' : job.status === 'running' ? 'warn' : ''}`} />{job.model.model}</button> })}
        </div>
      )}
      <div className={`cu-lanes${narrow ? ' is-narrow' : ''}`}>
        {visible.map((job: any) => <Lane key={job.id} t={t} zh={zh} detail={detail} job={job} catalog={catalog} onArtifact={onArtifact} onReview={onReview} onReaudit={onReaudit} reauditPending={reauditing?.has(`${detail.run.id}:${job.id}`) === true} onJumpNotice={onJumpNotice} />)}
      </div>
    </>
  )
}

/* ── one model lane: sticky-ish header, bottom-following scroll body ─── */

function stepDomId(stepId: string): string { return `cu-step-${String(stepId).replace(/[^A-Za-z0-9_-]/g, '_')}` }

function Lane({ t, zh, detail, job, catalog, onArtifact, onReview, onReaudit, reauditPending, onJumpNotice }: any) {
  // Process disclosure is per attempt: running attempts open by default and
  // follow their newest row; finished attempts collapse to a one-line summary.
  // Explicit toggles are remembered for the lifetime of this run view.
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(() => new Set())
  const [openProcesses, setOpenProcesses] = useState<Record<string, boolean>>({})
  const [highlight, setHighlight] = useState<string | null>(null)
  const attempts: any[] = job.attempts ?? []
  const modelInfo = Array.isArray(catalog) ? catalog.find((m: any) => m.providerId === job.model.provider && refOfModel(m).model === job.model.model) : null
  const verdict = verdictInfo(t, job.verdict, job)
  const activeTime = (job.endedAt ?? Date.now()) - (job.startedAt ?? job.createdAt ?? Date.now())
  // Early records counted zero in usage while still retaining their tool steps;
  // prefer the larger of the counter and recorded evidence for those old runs.
  const totalTools = attempts.reduce((sum: number, a: any) => sum + Math.max(a.usage?.toolCalls ?? 0, (a.steps ?? []).filter((step: any) => step.type === 'tool').length), 0)
  const inTok = attempts.reduce((sum: number, a: any) => sum + (a.usage?.inputTokens ?? 0), 0)
  const outTok = attempts.reduce((sum: number, a: any) => sum + (a.usage?.outputTokens ?? 0), 0)
  const toggleStep = (stepId: string) => { setExpandedSteps(previous => { const next = new Set(previous); if (next.has(stepId)) next.delete(stepId); else next.add(stepId); return next }) }
  const toggleProcess = (attemptId: string, opened: boolean) => { setOpenProcesses(previous => ({ ...previous, [attemptId]: !opened })) }
  const jumpToStep = (stepId: string) => {
    const attempt = attempts.find((item: any) => (item.steps ?? []).some((step: any) => step.id === stepId))
    const step = attempt?.steps?.find((item: any) => item.id === stepId)
    if (attempt !== undefined) setOpenProcesses(previous => ({ ...previous, [attempt.id]: true }))
    // Opening evidence means opening both the containing process box and the
    // row that owns the quote. Tool rows use the step id itself; a reply can
    // hold a thinking row and a visible-reply row, so both get stable suffixes.
    setExpandedSteps(previous => {
      const next = new Set(previous)
      if (step?.type === 'reply') {
        if (String(step.reasoning ?? '').length > 0) next.add(`${stepId}:thinking`)
        if (String(step.text ?? '').length > 0) next.add(`${stepId}:reply`)
      } else next.add(stepId)
      return next
    })
    setHighlight(stepId)
    window.setTimeout(() => { const el = document.getElementById(stepDomId(stepId)); if (el !== null) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus?.({ preventScroll: true }) } }, 80)
    window.setTimeout(() => { setHighlight(current => current === stepId ? null : current) }, 2400)
  }
  const showAudit = job.audits?.length > 0 || ['auditing', 'done', 'failed', 'cancelled', 'interrupted', 'completed'].includes(job.status)
  void onJumpNotice

  return (
    <section className="cu-lane" aria-label={`${job.model.provider}/${job.model.model}`}>
      <div className="cu-lane-head">
        <div className="cu-lane-who">
          <div className="cu-lane-model"><span>{job.model.model}</span><ModelBadge model={modelInfo} zh={zh} /><Chip kind={jobStatusKind(job)}>{jobStatusLabel(t, job)}</Chip>{job.incompat === true && <Chip kind="bad">{t('cu.lane.incompat')}</Chip>}</div>
          <div className="cu-lane-sub">
            <span>{job.model.provider}</span><span>·</span><span>{t('cu.effortLabel')} {job.model.reasoningEffort ?? t('cu.defaultEffort')}</span>
            {job.startedAt && <><span>·</span><span>{t('cu.lane.elapsed', { s: seconds(activeTime) })}</span></>}
            <span>·</span><span>{t('cu.lane.tools', { n: totalTools })}</span>
            {inTok + outTok > 0 && <><span>·</span><span>{t('cu.lane.tokens', { input: inTok, output: outTok })}</span></>}
          </div>
        </div>
        <span className={`cu-verdict is-${verdict.kind}`}>{verdict.label}</span>
      </div>
      <div className="cu-lane-scroll" tabIndex={0} aria-label={`${job.model.model} trace`}>
        {job.error && !job.incompat && <div className="cu-warning" role="alert">{job.error.message ?? String(job.error)}</div>}
        {job.incompat === true && <div className="cu-warning" role="status">{t('cu.incompat')}</div>}
        {attempts.length === 0 && <div className="cu-lane-empty">{job.status === 'queued' ? t('cu.lane.queued') : job.status === 'running' ? t('cu.runningShort') : t('cu.noSteps')}</div>}
        {attempts.map((attempt: any) => {
          const question: any = (detail.run.plan?.questions ?? []).find((q: any) => q.id === attempt.questionId)
          const open = openProcesses[attempt.id] !== undefined ? openProcesses[attempt.id] : attempt.status === 'running'
          return <AttemptBlock key={attempt.id} t={t} zh={zh} attempt={attempt} question={question} detail={detail} job={job} live={detail.live?.[attempt.id] ?? null} expandedSteps={expandedSteps} toggleStep={toggleStep} processOpen={open} onToggleProcess={() => toggleProcess(attempt.id, open)} highlight={highlight} onArtifact={onArtifact} />
        })}
        {showAudit && <AuditBlock t={t} zh={zh} detail={detail} job={job} reauditPending={reauditPending} onReview={onReview} onReaudit={onReaudit} onJump={jumpToStep} onArtifact={onArtifact} />}
      </div>
    </section>
  )
}

/** One-line synopsis for a compact process row; full text stays in its inline detail. */
function clipSummary(value: any): string {
  const text = typeof value === 'string' ? value : ''
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed.length === 0 || trimmed.startsWith('```')) continue
    const flat = trimmed.replace(/\s+/g, ' ')
    return flat.length > 260 ? `${flat.slice(0, 260)}…` : flat
  }
  return ''
}

/** Evidence images report a decode/network failure instead of collapsing silently. */
function ArtifactImage({ t, artifact, className, alt }: any) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [artifact?.id])
  if (!artifact?.id) return null
  if (failed) {
    // Keep size-context modifiers (modal / thumbnail) but drop the image-only
    // class so a failed image never masquerades as a decoded <img> in layout.
    const context = String(className ?? '').split(' ').filter((name: string) => name.length > 0 && name !== 'cu-result-image').join(' ')
    return <span className={`cu-image-error${context ? ` ${context}` : ''}`} role="alert">{t('cu.imageLoadFailed')}</span>
  }
  return <img className={className} src={artifactUrl(artifact.id)} alt={alt ?? artifact.name ?? ''} loading="lazy" onError={() => setFailed(true)} />
}

/** Task-card-style compact disclosure row: icon, name, one-line synopsis, quiet status. */
function TraceRow({ icon, title, summary, meta, expanded, onToggle, tone, mono = false, state, stateLabel, children }: any) {
  const explicitState = stateLabel !== undefined && (state === 'busy' || state === 'bad' || state === 'warn')
  return (
    <>
      <button type="button" className={`cu-trace-row${state ? ` is-${state}` : ''}`} aria-expanded={expanded} onClick={onToggle}>
        <span className="cu-trace-caret" aria-hidden="true"><Icon name="chev" size={12} /></span>
        <span className={`cu-trace-glyph${tone ? ` is-${tone}` : ''}`} aria-hidden="true">{icon}</span>
        <span className="cu-trace-name">{title}</span>
        <span className={`cu-trace-summary${mono ? ' is-mono' : ''}`} title={summary}>{summary || '—'}</span>
        {meta ? <span className="cu-trace-meta">{meta}</span> : null}
        {explicitState ? <span className={`cu-trace-state is-${state}`}>{state === 'busy' ? <span className="cu-pulse" aria-hidden="true" /> : null}{stateLabel}</span> : stateLabel ? <span className="cu-sr">{stateLabel}</span> : null}
      </button>
      {expanded ? children : null}
    </>
  )
}

function AttemptBlock({ t, zh, attempt, question, live, expandedSteps, toggleStep, processOpen, onToggleProcess, highlight, onArtifact }: any) {
  const info = gradeDisplay(t, attempt.grade)
  const lastStep: any = (attempt.steps ?? []).length > 0 ? attempt.steps[attempt.steps.length - 1] : null
  const renderChecking = attempt.status === 'running' && lastStep?.type === 'reply' && lastStep?.finish?.kind === 'stop'
  const statusLabel = attempt.status === 'running' ? (renderChecking ? t('cu.renderChecking') : t('cu.runningShort')) : attempt.status === 'completed' ? '' : attempt.status === 'cancelled' ? t('cu.run.cancelled') : attempt.status === 'interrupted' ? t('cu.run.interrupted') : t('cu.incomplete')
  const statusKind = attempt.status === 'running' ? 'busy' : attempt.status === 'cancelled' ? 'plain' : attempt.status === 'completed' ? 'plain' : 'warn'
  return (
    <section className="cu-attempt" aria-label={`${question?.title ?? attempt.questionTitle} · ${attempt.id}`}>
      <div className="cu-attempt-head">
        <div className="cu-attempt-title"><span>{question?.title ?? attempt.questionTitle ?? attempt.questionId}</span>{question?.openBook === true && <Chip kind="is-open">{t('cu.openBook')}</Chip>}{attempt.status === 'completed' ? null : statusLabel ? <Chip kind={statusKind}>{statusLabel}</Chip> : null}</div>
        <span className="cu-attempt-id" title={attempt.id}>{attempt.id.slice(-8)}</span>
      </div>
      {attempt.error && <div className="cu-error cu-result-error" role="alert">{attempt.error.message ?? String(attempt.error)}</div>}
      {attempt.grade && <ResultCard t={t} zh={zh} attempt={attempt} grade={attempt.grade} question={question} info={info} onArtifact={onArtifact} />}
      <AttemptProcess
        t={t} attempt={attempt} live={live} open={processOpen} onToggle={onToggleProcess}
        expandedSteps={expandedSteps} toggleStep={toggleStep} highlight={highlight} onArtifact={onArtifact}
      />
    </section>
  )
}

/** Per-attempt evidence box: collapsed after completion, bottom-following while live. */
function AttemptProcess({ t, attempt, live, open, onToggle, expandedSteps, toggleStep, highlight, onArtifact }: any) {
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const hoverRef = useRef(false)
  const running = attempt.status === 'running'
  const followRef = useRef(running)
  const [following, setFollowing] = useState(running)
  const wasOpenRef = useRef(open)
  const steps: any[] = attempt.steps ?? []
  const liveReasoning = String(live?.reasoning ?? '')
  const liveText = String(live?.text ?? '')
  const liveExists = liveReasoning.length > 0 || liveText.length > 0
  const hasReasoning = steps.some((step: any) => step.type === 'reply' && (step.reasoningChars ?? String(step.reasoning ?? '').length) > 0)
  const elapsedMs = attempt.durationMs !== undefined && attempt.durationMs !== null ? attempt.durationMs : running && attempt.startedAt ? Math.max(0, Date.now() - attempt.startedAt) : null
  const bodyId = `cu-process-body-${attempt.id}`

  useEffect(() => {
    if (open && !wasOpenRef.current && running) { followRef.current = true; setFollowing(true) }
    wasOpenRef.current = open
  }, [open, running])

  // Pin only the process viewport, never the whole lane: the result stays on screen.
  useLayoutEffect(() => {
    const el = bodyRef.current
    if (el !== null && open && running && followRef.current && !hoverRef.current) el.scrollTop = el.scrollHeight
  })

  const onScroll = () => {
    if (!running) return
    const el = bodyRef.current
    if (el === null) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 8
    followRef.current = atBottom
    setFollowing(atBottom)
  }
  const backLive = () => {
    followRef.current = true; setFollowing(true)
    const el = bodyRef.current
    if (el !== null) el.scrollTop = el.scrollHeight
  }
  const toggleRow = (key: string) => {
    // Reading an older body is a deliberate gesture: stop following new deltas.
    followRef.current = false
    if (running) setFollowing(false)
    toggleStep(key)
  }
  const liveRound = live?.round !== undefined ? t('cu.round', { n: live.round }) : ''

  return (
    <div className={`cu-process${open ? ' is-open' : ''}${running ? ' is-running' : ''}`}>
      <button type="button" className="cu-process-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="cu-process-chevron" aria-hidden="true"><Icon name="chev" size={13} /></span>
        <span className="cu-process-title">{t('cu.process.label')}</span>
        <span className="cu-process-count">{t('cu.process.steps', { n: steps.length })}</span>
        <span className="cu-process-fill" />
        {running ? <span className="cu-process-live"><span className="cu-pulse" aria-hidden="true" />{t('cu.process.live')}</span> : null}
        {elapsedMs !== null ? <span className="cu-process-time">{msShort(elapsedMs)}</span> : null}
      </button>
      {open && (
        <div
          id={bodyId} className="cu-process-body" ref={bodyRef} onScroll={onScroll}
          onMouseEnter={() => { hoverRef.current = true }}
          onMouseLeave={() => {
            hoverRef.current = false
            const el = bodyRef.current
            if (el !== null && running && followRef.current) el.scrollTop = el.scrollHeight
          }}
        >
          {steps.map((step: any) => step.type === 'reply'
            ? <ReplyStep key={step.id} t={t} attempt={attempt} step={step} expandedSteps={expandedSteps} toggleStep={toggleRow} highlighted={highlight === step.id} onArtifact={onArtifact} />
            : step.type === 'tool'
              ? <ToolStep key={step.id} t={t} step={step} expanded={expandedSteps.has(step.id)} onToggle={() => toggleRow(step.id)} highlighted={highlight === step.id} onArtifact={onArtifact} />
              : null)}
          {liveReasoning.length > 0 && (
            <TraceRow icon={<Icon name="think" size={14} />} title={t('cu.trace.thinking')} summary={clipSummary(liveReasoning)}
              meta={liveRound} expanded={expandedSteps.has(`${attempt.id}:live:thinking`)} onToggle={() => toggleRow(`${attempt.id}:live:thinking`)}
              tone="think" state="busy" stateLabel={t('cu.process.live')}>
              <div className="cu-trace-detail"><div className="cu-trace-text">{liveReasoning}</div></div>
            </TraceRow>
          )}
          {liveText.length > 0 && (
            <TraceRow icon={<Icon name="chat" size={14} />} title={t('cu.trace.reply')} summary={clipSummary(liveText)}
              meta={liveRound} expanded={expandedSteps.has(`${attempt.id}:live:reply`)} onToggle={() => toggleRow(`${attempt.id}:live:reply`)}
              tone="reply" state="busy" stateLabel={t('cu.process.live')}>
              <div className="cu-trace-detail"><div className="cu-trace-text is-reply">{liveText}</div></div>
            </TraceRow>
          )}
          {running && steps.length === 0 && !liveExists ? <div className="cu-trace-note">{t('cu.noSteps')}</div> : null}
          {attempt.status === 'completed' && !hasReasoning ? <div className="cu-trace-note">{t('cu.noReasoning')}</div> : null}
        </div>
      )}
      {open && running && !following ? <div className="cu-process-foot"><button type="button" className="cu-btn is-small is-primary cu-trace-return" onClick={backLive}><Icon name="arrow" size={13} />{t('cu.backLive')}</button></div> : null}
    </div>
  )
}

function ReplyStep({ t, attempt, step, expandedSteps, toggleStep, highlighted, onArtifact }: any) {
  const text = typeof step.text === 'string' ? step.text : ''
  const reasoning = typeof step.reasoning === 'string' ? step.reasoning : ''
  const round = t('cu.round', { n: step.round })
  const thinkingKey = `${step.id}:thinking`
  const replyKey = `${step.id}:reply`
  const roundInfo = (attempt.rounds ?? []).find((item: any) => item.index === step.round)
  const requestLink = roundInfo?.requestArtifact
    ? <div className="cu-trace-artifacts"><button type="button" className="cu-btn is-small is-link" onClick={() => onArtifact({ type: 'text', artifact: roundInfo.requestArtifact, title: t('cu.artifact.requestTitle', { n: step.round }) })}><Icon name="doc" size={13} />{t('cu.artifact.request', { n: step.round })}</button></div>
    : null
  return (
    <div id={stepDomId(step.id)} tabIndex={-1} className={`cu-trace-entry cu-trace-reply${highlighted ? ' is-highlight' : ''}`}>
      {reasoning.length > 0 && (
        <TraceRow
          icon={<Icon name="think" size={14} />} tone="think"
          title={step.reasoningSummary === true ? t('cu.trace.thinkingSummary') : t('cu.trace.thinking')}
          summary={clipSummary(reasoning)} meta={round}
          expanded={expandedSteps.has(thinkingKey)} onToggle={() => toggleStep(thinkingKey)}
        >
          <div className="cu-trace-detail">
            {step.reasoningSummary === true ? <div className="cu-trace-detail-label">{t('cu.summaryReasoning')}</div> : null}
            <div className="cu-trace-text">{reasoning}</div>
            {text.length === 0 ? requestLink : null}
          </div>
        </TraceRow>
      )}
      {text.length > 0 && (
        <TraceRow
          icon={<Icon name="chat" size={14} />} tone="reply"
          title={t('cu.trace.reply')} summary={clipSummary(text)} meta={round}
          expanded={expandedSteps.has(replyKey)} onToggle={() => toggleStep(replyKey)}
        >
          <div className="cu-trace-detail">
            {step.status === 'partial' ? <div className="cu-trace-detail-label">{t('cu.partial')}</div> : null}
            <div className="cu-trace-text is-reply">{text}</div>
            {requestLink}
          </div>
        </TraceRow>
      )}
      {text.length === 0 && reasoning.length === 0 ? (requestLink ?? (step.status === 'complete' ? <div className="cu-trace-note">—</div> : null)) : null}
    </div>
  )
}

function toolSummaryText(step: any): string {
  const a = step.arguments && typeof step.arguments === 'object' ? step.arguments : null
  if (a === null) return step.argumentsRaw ?? ''
  switch (step.name) {
    case 'workspace_list': case 'workspace_read': case 'workspace_write': case 'preview_render': return String(a.path ?? '')
    case 'run_command': return String(a.command ?? '')
    case 'web_search': return String(a.query ?? '')
    case 'web_fetch': return String(a.url ?? '')
    default: try { return JSON.stringify(a) } catch { return '' }
  }
}

function ToolStep({ t, step, expanded, onToggle, highlighted, onArtifact }: any) {
  const running = step.status === 'running' || step.result === null || step.result === undefined
  const isError = step.result?.isError === true || step.status === 'error'
  const label = toolLabel(t, step.name) === `cu.tool.${step.name}` ? step.name : toolLabel(t, step.name)
  const resultText = step.result?.text ?? ''
  const argsText = step.arguments !== null && step.arguments !== undefined ? JSON.stringify(step.arguments, null, 2) : (step.argumentsRaw ?? '')
  const metaEntries = Object.entries(step.meta ?? {}).filter(([k, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object' && !/ArtifactId$/.test(k))
  const artifacts: any[] = Array.isArray(step.artifacts) ? step.artifacts : []
  const shots = artifacts.filter((a: any) => a.kind === 'preview-screenshot')
  const docs = artifacts.filter((a: any) => a.kind !== 'preview-screenshot')
  const statusLabel = running ? t('cu.tool.running') : isError ? t('cu.tool.error') : t('cu.tool.ok')
  const state = running ? 'busy' : isError ? 'bad' : 'ok'
  const truncated = step.result?.meta?.truncated === true || step.meta?.truncated === true
  return (
    <div id={stepDomId(step.id)} tabIndex={-1} className={`cu-trace-entry${highlighted ? ' is-highlight' : ''}`}>
      <TraceRow
        icon={<Icon name={step.name === 'preview_render' ? 'image' : step.name === 'web_search' || step.name === 'web_fetch' ? 'shield' : step.name.startsWith('workspace_') ? 'doc' : 'tool'} size={14} />}
        tone={state} title={label} summary={clipSummary(toolSummaryText(step))} mono
        meta={step.durationMs !== undefined && step.endedAt ? msShort(step.durationMs) : ''}
        expanded={expanded} onToggle={onToggle} state={state} stateLabel={statusLabel}
      >
        <div className="cu-trace-detail">
          <div className="cu-trace-section"><div className="cu-trace-section-label">{t('cu.tool.args')}</div><pre className="cu-pre">{argsText || '{}'}</pre></div>
          <div className="cu-trace-section"><div className="cu-trace-section-label">{t('cu.tool.result')}{truncated ? ` · ${t('cu.tool.truncated')}` : ''}</div>{running ? <div className="cu-trace-note">{t('cu.tool.noResult')}</div> : <pre className="cu-pre">{resultText || '—'}</pre>}</div>
          {metaEntries.length > 0 && <div className="cu-kv">{metaEntries.map(([key, value]: any) => <span key={key}>{key}: {String(value)}</span>)}</div>}
          {Array.isArray(step.changes) && step.changes.length > 0 && (
            <div className="cu-trace-section"><div className="cu-trace-section-label">{t('cu.tool.changes')} ({step.changes.length})</div>
              <ul className="cu-changes">{step.changes.map((change: any) => <li key={change.path} className={`is-${change.kind}`}>{change.kind === 'created' ? '＋' : change.kind === 'modified' ? '～' : '－'} {change.path} · {change.bytes} B</li>)}</ul>
            </div>
          )}
          {step.violation && <div className="cu-warning">{step.violation.ruleId} · {step.violation.reason}</div>}
          {shots.length > 0 && <div className="cu-trace-section"><div className="cu-trace-shots">{shots.map((shot: any) => <button key={shot.id} type="button" className="cu-shot-btn" onClick={() => onArtifact({ type: 'image', artifact: shot, title: shot.name })} title={t('cu.tool.viewShot')}><ArtifactImage t={t} artifact={shot} className="cu-shot is-thumb" alt={shot.name ?? t('cu.artifact.screenshot')} /></button>)}</div></div>}
          {docs.length > 0 && <div className="cu-artifacts">{docs.map((doc: any) => <button key={doc.id} type="button" className="cu-artifact-link" onClick={() => onArtifact({ type: 'text', artifact: doc, title: doc.name ?? t('cu.artifact.view') })}><Icon name="doc" size={12} />&nbsp;{doc.name ?? t('cu.artifact.view')}</button>)}</div>}
        </div>
      </TraceRow>
    </div>
  )
}

/** Files the tested model produced in its disposable workspace (SVG/image/video). */
function WorkspaceDeliverables({ attempt, onArtifact }: any) {
  const all = Array.isArray(attempt.output?.artifacts) ? attempt.output.artifacts : []
  const artifacts = all.filter((item: any) => ['result-svg', 'result-image', 'result-video'].includes(item.kind))
  const files = all.filter((item: any) => item.kind === 'result-file')
  if (artifacts.length === 0 && files.length === 0) return null
  return (
    <div className="cu-deliverables" aria-label="模型工作区成品">
      {artifacts.map((artifact: any) => {
        const video = artifact.kind === 'result-video'
        const title = artifact.meta?.path ?? artifact.name ?? artifact.id
        return video ? (
          <div key={artifact.id} className="cu-deliverable">
            <video className="cu-deliverable-media" controls preload="metadata" src={artifactUrl(artifact.id)} aria-label={title} />
            <button type="button" className="cu-btn is-small is-ghost" onClick={() => onArtifact({ type: 'video', artifact, title })}>{title}</button>
          </div>
        ) : (
          <button key={artifact.id} type="button" className="cu-deliverable" title={title} onClick={() => onArtifact({ type: 'image', artifact, title })}>
            <ArtifactImage t={((key: string) => key) as any} artifact={artifact} className="cu-deliverable-media" alt={title} />
            <span className="cu-deliverable-name">{title}</span>
          </button>
        )
      })}
      {files.map((artifact: any) => {
        const title = artifact.meta?.path ?? artifact.name ?? artifact.id
        return <button key={artifact.id} type="button" className="cu-artifact-link" onClick={() => onArtifact({ type: 'text', artifact, title })}><Icon name="doc" size={12} />&nbsp;{title}</button>
      })}
    </div>
  )
}

/** The always-visible deliverable: the rendered image or the model's final answer. */
function ResultCard({ t, zh, attempt, grade, question, info, onArtifact }: any) {
  const visual = (attempt.graderId ?? question?.graderId) === 'pelican-delivery-v1'
  if (!visual) {
    let answerText = grade.answer !== null && grade.answer !== undefined ? String(grade.answer) : ''
    if (answerText.length === 0 && attempt.status === 'completed' && grade.result !== 'incomplete') {
      const replies = (attempt.steps ?? []).filter((step: any) => step.type === 'reply' && typeof step.text === 'string' && step.text.trim().length > 0)
      answerText = replies.length > 0 ? replies[replies.length - 1].text : ''
    }
    const long = answerText.length > 48 || answerText.includes('\n')
    return (
      <div className={`cu-result is-${info.kind}`}>
        <div className="cu-result-head"><strong className="cu-result-title">{info.label}</strong></div>
        <div className="cu-result-answer">
          <span className="cu-result-answer-label">{t('cu.answerLabel')}</span>
          {answerText.length > 0
            ? <div className={`cu-result-answer-value${long ? ' is-long' : ''}`}>{answerText}</div>
            : <span className="cu-result-missing">{attempt.status === 'running' ? t('cu.runningShort') : t('cu.notProvided')}</span>}
        </div>
        {info.note ? <p className="cu-result-note">{info.note}</p> : null}
        <WorkspaceDeliverables attempt={attempt} onArtifact={onArtifact} />
      </div>
    )
  }

  const animated = grade.result === 'animated' && grade.animationArtifact
  const rawIsHtml = grade.rawArtifact?.kind === 'pelican-original-html'
  const liveHtml = animated && rawIsHtml ? grade.rawArtifact : null
  const liveSvg = animated && !rawIsHtml && grade.sanitizedArtifact?.id ? grade.sanitizedArtifact : null
  const partialArtifacts = attempt.output?.partial === true && Array.isArray(attempt.output?.artifacts) && attempt.output.artifacts.length > 0
  // One deliverable, one preview: the isolated live HTML/SVG is primary; the
  // recorded GIF/PNG are evidence in the dialog only. Never repeat the raw
  // workspace file underneath as a second thumbnail of the same result.
  const hero = animated ? (grade.animationArtifact ?? grade.screenshotArtifact) : grade.screenshotArtifact
  const hasVisual = grade.result === 'animated' || grade.result === 'static' || grade.result === 'rendered'
  const motion = grade.animation && typeof grade.animation === 'object' ? grade.animation : null
  const buttons: any[] = []
  if (hasVisual || grade.result === 'render-failed') buttons.push(<button key="view" type="button" className="cu-btn is-small is-ghost cu-result-open" onClick={() => onArtifact(pelicanTarget(attempt, zh))}><Icon name="image" size={13} />{animated ? t('cu.result.openAnimation') : t('cu.result.open')}</button>)
  else if (grade.rawArtifact) buttons.push(<button key="raw" type="button" className="cu-btn is-small is-ghost cu-result-open" onClick={() => onArtifact({ type: 'text', artifact: grade.rawArtifact, title: t('cu.artifact.original') })}><Icon name="doc" size={13} />{t('cu.artifact.source')}</button>)
  const title = animated ? t('cu.animatedTitle') : t('cu.renderedTitle')
  return (
    <div className={`cu-result is-${info.kind} is-visual`}>
      <div className="cu-result-head">
        <strong className="cu-result-title">{info.label}</strong>
        {hasVisual && grade.width ? <span className="cu-result-meta" title={grade.nonBackgroundPixels !== undefined ? `${grade.nonBackgroundPixels}/${grade.totalPixels} px` : undefined}>{grade.width}×{grade.height}{animated && motion ? ` · ${t('cu.result.motion', { frames: motion.sampledFrames, pairs: motion.movingPairs })}` : ''}</span> : null}
      </div>
      {liveHtml ? (
        <iframe className="cu-result-image cu-result-live" sandbox="allow-scripts" referrerPolicy="no-referrer" loading="lazy" src={artifactUrl(liveHtml.id)} title={title} aria-label={title} />
      ) : liveSvg ? (
        <button type="button" className="cu-result-figure" aria-label={title} title={title} onClick={() => onArtifact(pelicanTarget(attempt, zh))}>
          <ArtifactImage t={t} artifact={liveSvg} className="cu-result-image" alt={title} />
        </button>
      ) : hero && hasVisual ? (
        <button type="button" className="cu-result-figure" aria-label={title} title={title} onClick={() => onArtifact(pelicanTarget(attempt, zh))}>
          <ArtifactImage t={t} artifact={hero} className="cu-result-image" alt={title} />
        </button>
      ) : null}
      {buttons.length > 0 ? <div className="cu-result-actions">{buttons}</div> : null}
      {info.note ? <p className="cu-result-note">{info.note}</p> : null}
      {grade.result === 'manual' || partialArtifacts ? <WorkspaceDeliverables attempt={attempt} onArtifact={onArtifact} /> : null}
    </div>
  )
}

/* ── audit verdict, citable evidence, human review ───────────────────── */

function previousVerdictLabel(t: CheckupT, previous: any): string {
  if (!previous) return ''
  if (previous.final === 'invalid') return t('cu.verdict.invalid')
  if (previous.final === 'valid') return t('cu.verdict.valid')
  if (previous.pendingReason === 'suspicious') return t('cu.verdict.suspicious')
  if (previous.pendingReason === 'unable') return t('cu.verdict.unable')
  if (previous.autoStatus === 'suspicious') return t('cu.verdict.suspicious')
  if (previous.autoStatus === 'unable') return t('cu.verdict.unable')
  return t('cu.verdict.unreviewed')
}

function AuditBlock({ t, zh, detail, job, reauditPending, onReview, onReaudit, onJump, onArtifact }: any) {
  const audits: any[] = job.audits ?? []
  const latest: any = audits[audits.length - 1] ?? null
  const rules: any[] = detail.run.plan.auditRules ?? []
  const verdict = job.verdict ?? { final: 'pending', pendingReason: 'unreviewed' }
  const info = verdictInfo(t, verdict, job)
  const terminal = !['queued', 'running', 'auditing'].includes(job.status)
  const auditModel = detail.run.plan.auditModel
  const sameRouteModels: string[] = auditModel ? (detail.run.plan.models ?? []).filter((m: any) => m.provider === auditModel.provider && m.model === auditModel.model).map((m: any) => `${m.provider}/${m.model}`) : []
  const ruleTitle = (id: string) => rules.find((r: any) => r.id === id)?.title ?? ''
  const affectedLabel = (id: string) => { const attempt = (job.attempts ?? []).find((a: any) => a.id === id); return attempt ? `${attempt.questionTitle ?? attempt.questionId} · ${id.slice(-6)}` : id }
  const evidenceList = (items: any[]) => (items ?? []).map((item: any, index: number) => (
    <button key={`${item.stepId}-${index}`} type="button" className="cu-evidence-btn" onClick={() => onJump(item.stepId)} title={t('cu.audit.evidence')}>
      <code>{item.stepId}</code><span className="cu-evidence-quote">“{item.quote}”</span>
    </button>
  ))
  return (
    <section className="cu-audit" aria-label={t('cu.auditTitle')}>
      <div className="cu-audit-head">
        <div className="cu-audit-title"><Icon name="shield" size={15} />{t('cu.auditTitle')}<span className={`cu-verdict is-${info.kind}`}>{info.label}</span></div>
        <div className="cu-audit-actions" style={{ marginTop: 0 }}>
          {auditModel && terminal && <button type="button" className="cu-btn is-small is-ghost" onClick={onReaudit} disabled={reauditPending}><Icon name="retry" size={13} />{reauditPending ? t('cu.audit.reauditing') : t('cu.audit.reaudit')}</button>}
          {terminal && (job.attempts?.length ?? 0) > 0 && <button type="button" className="cu-btn is-small" onClick={onReview}><Icon name="edit" size={13} />{t('cu.review')}</button>}
        </div>
      </div>
      {detail.run.plan.auditSameRoute === true && sameRouteModels.length > 0 && <div className="cu-warning" role="status">{t('cu.audit.sameRoute', { models: sameRouteModels.join('、') })}</div>}
      {(job.deterministic ?? []).length > 0 && (
        <div style={{ marginTop: 7 }}>
          {job.deterministic.map((violation: any) => (
            <div key={`${violation.stepId}-${violation.ruleId}`} className="cu-violation">
              <div className="cu-violation-head"><span>{violation.ruleId}</span><span>{ruleTitle(violation.ruleId)}</span><span>· {t('cu.verdict.detInvalid')}</span></div>
              <p className="cu-violation-reason">{violation.reason}</p>
              <div className="cu-evidence-list">{evidenceList([{ stepId: violation.stepId, quote: violation.reason }])}</div>
            </div>
          ))}
        </div>
      )}
      {latest === null ? (
        <p className="cu-audit-summary">{job.status === 'awaiting_audit' ? t('cu.audit.waitingBatch') : job.status === 'auditing' ? t('cu.audit.auditing') : auditModel === null ? t('cu.audit.notRun') : job.status === 'running' || job.status === 'queued' ? t('cu.audit.awaiting') : t('cu.audit.noneExplainer')}</p>
      ) : (
        <>
          <p className="cu-audit-summary">{latest.summary || t('cu.audit.summaryFallback')}</p>
          <div className="cu-audit-meta">
            <Chip kind={latest.status === 'clean' ? 'ok' : latest.status === 'violation' ? 'bad' : 'warn'}>{t(`cu.audit.${latest.status}`)}</Chip>
            <span>{latest.model ? `${latest.model.provider}/${latest.model.model}${latest.model.reasoningEffort ? ' · ' + latest.model.reasoningEffort : ''}` : ''}</span>
            {latest.durationMs !== undefined && <span>{msShort(latest.durationMs)}</span>}
            {latest.batchId && <span>{t('cu.audit.batch', { index: (latest.batchIndex ?? 0) + 1, size: latest.batchSize ?? 1 })}</span>}
            {latest.batchUsage ? <span>{t('cu.audit.batchUsage', { input: latest.batchUsage.inputTokens ?? 0, output: latest.batchUsage.outputTokens ?? 0 })}</span> : latest.usage && <span>{t('cu.lane.tokens', { input: latest.usage.inputTokens ?? 0, output: latest.usage.outputTokens ?? 0 })}</span>}
            {latest.reaudit === true && <span>{t('cu.audit.reaudit')}</span>}
          </div>
          {latest.status === 'violation' && (
            <div style={{ marginTop: 7 }}>
              {(latest.violations ?? []).map((violation: any, index: number) => (
                <div key={`${violation.ruleId}-${index}`} className="cu-violation">
                  <div className="cu-violation-head"><span>{violation.ruleId}</span><span>{ruleTitle(violation.ruleId)}</span>{verdict.final === 'valid' && verdict.finalSource === 'review' && <Chip kind="plain">{t('cu.verdict.reviewValid')}</Chip>}</div>
                  <p className="cu-violation-reason">{violation.reason}</p>
                  <div className="cu-audit-meta"><span>{t('cu.audit.affected')}：{(violation.affectedAttempts ?? []).map((id: string) => affectedLabel(id)).join('、')}</span></div>
                  <div className="cu-evidence-list">{evidenceList(violation.evidence ?? [])}</div>
                </div>
              ))}
            </div>
          )}
          {latest.problem && <div className="cu-audit-meta"><span>{t('cu.audit.failedSummary', { problem: latest.problem })}</span></div>}
          {(latest.rawOutputArtifact || (typeof latest.rawOutput === 'string' && latest.rawOutput.length > 0)) && (
            <div className="cu-audit-actions"><button type="button" className="cu-btn is-small is-link" onClick={() => latest.rawOutputArtifact ? onArtifact({ type: 'text', artifact: latest.rawOutputArtifact, title: t('cu.audit.raw') }) : onArtifact({ type: 'inline', title: t('cu.audit.raw'), text: latest.rawOutput })}><Icon name="doc" size={13} />{t('cu.audit.raw')}</button></div>
          )}
        </>
      )}
      {audits.length > 1 && (
        <div className="cu-audit-history">
          <div className="cu-tool-section-label">{t('cu.audit.history')}</div>
          {audits.slice(0, -1).slice().reverse().map((old: any) => <div key={old.id} className="cu-audit-old">{nowLabel(old.at, zh)} · {t(`cu.audit.${old.status}`)} · {old.summary || t('cu.audit.summaryFallback')}</div>)}
        </div>
      )}
      {(job.reviews ?? []).length > 0 && (
        <div className="cu-review-history">
          <div className="cu-tool-section-label">{t('cu.review.history')}</div>
          {job.reviews.map((review: any) => (
            <div key={review.id} className="cu-review-entry">
              <div><strong>{review.decision === 'valid' ? t('cu.review.valid') : t('cu.review.invalid')}</strong> · {t('cu.review.by', { operator: review.operator, time: nowLabel(review.at, zh) })}</div>
              <div>{review.reason}</div>
              <div className="cu-subtle">{t('cu.review.aiWas', { label: previousVerdictLabel(t, review.previous) })}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function ReviewDialog({ t, zh, runId, job, onClose, onSubmit }: any) {
  const [decision, setDecision] = useState<'' | 'invalid' | 'valid'>('')
  const [reason, setReason] = useState('')
  const [operator, setOperator] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey) }, [onClose])
  const current = verdictInfo(t, job.verdict, job)
  const submit = async () => {
    if (decision === '') { setError(t('cu.review.pick')); return }
    if (reason.trim().length === 0) { setError(t('cu.review.needReason')); return }
    setBusy(true); setError('')
    try { await onSubmit({ decision, reason: reason.trim(), operator: operator.trim() }) }
    catch (cause: any) { setError(t('cu.requestFailed', { detail: errorText(cause) })) }
    finally { setBusy(false) }
  }
  return (
    <div className="cu-modal-backdrop" role="presentation" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cu-modal" role="dialog" aria-modal="true" aria-labelledby="cu-review-title" tabIndex={-1}>
        <div className="cu-modal-head">
          <div><h3 id="cu-review-title" className="cu-modal-title">{t('cu.review.title', { model: `${job.model.provider}/${job.model.model}` })}</h3><p className="cu-modal-sub">{t('cu.review.desc')}</p></div>
          <button type="button" className="cu-icon-btn" aria-label={t('cu.artifact.close')} onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="cu-modal-body">
          <div className="cu-notice">{t('cu.review.aiWas', { label: current.label })}</div>
          <div className="cu-choice-row" role="radiogroup" aria-label={t('cu.review')}>
            <label className="cu-checkbox-label"><input type="radio" name="cu-review-decision" value="invalid" checked={decision === 'invalid'} onChange={() => setDecision('invalid')} />{t('cu.review.invalid')}</label>
            <label className="cu-checkbox-label"><input type="radio" name="cu-review-decision" value="valid" checked={decision === 'valid'} onChange={() => setDecision('valid')} />{t('cu.review.valid')}</label>
          </div>
          <label className="cu-field"><span className="cu-field-label">{t('cu.review.reason')}</span><textarea className="cu-textarea" rows={4} value={reason} onChange={(e: any) => setReason(e.target.value)} placeholder={t('cu.review.reasonPh')} autoFocus aria-required="true" /></label>
          <label className="cu-field"><span className="cu-field-label">{t('cu.review.operator')}</span><input className="cu-input" value={operator} onChange={(e: any) => setOperator(e.target.value)} placeholder={t('cu.review.operatorDefault')} maxLength={80} /></label>
          {error && <div className="cu-error" role="alert">{error}</div>}
        </div>
        <div className="cu-modal-foot"><button type="button" className="cu-btn" onClick={onClose}>{t('cu.editor.cancel')}</button><button type="button" className="cu-btn is-primary" onClick={() => void submit()} disabled={busy}>{busy ? t('cu.starting') : t('cu.review.submit')}</button></div>
      </div>
    </div>
  )
}

/* ── artifact viewer: images / sources / exact requests (inert text) ─── */

function ArtifactDialog({ t, target, onClose }: any) {
  const pelican = target.type === 'pelican'
  const initialTab = pelican ? (target.animation ? 'animation' : target.screenshot ? 'screenshot' : target.sanitizedSvg ? 'sanitized' : target.originalSvg ? 'original' : '') : ''
  const [tab, setTab] = useState(initialTab)
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey) }, [onClose])
  const activeTab = pelican ? tab : ''
  const textArtifact = pelican ? (activeTab === 'original' ? target.originalSvg : activeTab === 'sanitized' ? target.sanitizedSvg : null) : target.type === 'text' ? target.artifact : null
  const inlineText = target.type === 'inline' ? String(target.text ?? '') : ''
  const videoArtifact = target.type === 'video' ? target.artifact : null
  const imageArtifact = target.type === 'image' ? target.artifact : pelican && activeTab === 'animation' ? target.animation : pelican && activeTab === 'screenshot' ? target.screenshot : null
  useEffect(() => {
    let alive = true
    if (target.type === 'inline' || target.type === 'image' || target.type === 'video') { setText(''); setError(''); setLoading(false); return () => { alive = false } }
    if (!textArtifact?.id) { setText(''); setError(''); setLoading(false); return () => { alive = false } }
    setLoading(true); setError(''); setText('')
    fetch(artifactUrl(textArtifact.id)).then(async (response: any) => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.text() }).then((value: string) => { if (alive) { setText(value); setLoading(false) } }).catch((cause: any) => { if (alive) { setError(t('cu.artifact.failed', { detail: errorText(cause) })); setLoading(false) } })
    return () => { alive = false }
  }, [target, textArtifact?.id, pelican, t])
  const tabs: any[] = pelican ? [target.animation && ['animation', 'cu.artifact.animation'], target.screenshot && ['screenshot', target.animation ? 'cu.artifact.poster' : 'cu.artifact.screenshot'], target.sanitizedSvg && ['sanitized', 'cu.artifact.sanitized'], target.originalSvg && ['original', target.originalIsHtml ? 'cu.artifact.originalHtml' : 'cu.artifact.original']].filter(Boolean) : []
  return (
    <div className="cu-modal-backdrop" role="presentation" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`cu-modal${pelican || target.type === 'text' || videoArtifact ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="cu-artifact-title" tabIndex={-1}>
        <div className="cu-modal-head">
          <div><h3 id="cu-artifact-title" className="cu-modal-title">{target.title ?? t('cu.artifact.view')}</h3><p className="cu-modal-sub">{t('cu.artifact.inert')}</p></div>
          <button type="button" className="cu-icon-btn" aria-label={t('cu.artifact.close')} onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="cu-modal-body">
          {pelican && tabs.length > 0 && <div className="cu-tabs-inline" role="group">{tabs.map(([id, key]: any) => <button key={id} type="button" className="cu-inline-tab" aria-pressed={tab === id} onClick={() => setTab(id)}>{t(key)}</button>)}</div>}
          {imageArtifact ? <ArtifactImage t={t} artifact={imageArtifact} className="cu-image-modal" alt={target.title ?? t('cu.artifact.screenshot')} /> : null}
          {videoArtifact ? <video className="cu-deliverable-video" controls playsInline preload="metadata" src={artifactUrl(videoArtifact.id)} aria-label={target.title ?? videoArtifact.name} /> : null}
          {target.type === 'inline' && <pre className="cu-pre" style={{ maxHeight: '60vh' }}>{inlineText}</pre>}
          {textArtifact && loading && <div className="cu-loading">{t('cu.artifact.loading')}</div>}
          {textArtifact && error && <div className="cu-error">{error}</div>}
          {textArtifact && !loading && !error && <pre className="cu-pre" style={{ maxHeight: '60vh' }}>{text}</pre>}
        </div>
        <div className="cu-modal-foot"><button type="button" className="cu-btn" onClick={onClose}>{t('cu.artifact.close')}</button></div>
      </div>
    </div>
  )
}
