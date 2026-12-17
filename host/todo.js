export const TODO_STAGES = [
    'open',
    'done',
    'dropped'
];
export const TODO_RUN_STATUSES = [
    'queued',
    'running',
    'needs-input',
    'succeeded',
    'failed',
    'cancelled'
];
export const TODO_SCHEDULE_STATES = [
    'armed',
    'blocked',
    'fired',
    'missed',
    'cancelled'
];
export const ACTIVE_TODO_RUN_STATUSES = new Set([
    'queued',
    'running',
    'needs-input'
]);
export const DEFAULT_REPORT_TEMPLATE_ID = 'builtin:standard';
export const MAX_TODO_TITLE = 72;
export const TODO_LIST_LIMIT = 20;
export const TODO_DEFAULT_TIMEOUT_MS = 60 * 60 * 1000;
export const TODO_MIN_TIMEOUT_MS = 1000;
export const TODO_MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000;
export const TODO_RETRY_MAX_LIMIT = 20;
export const STANDARD_REPORT_TEMPLATE = {
    id: 'builtin:standard',
    name: '标准实施报告',
    version: 1,
    body: [
        '完成后请在最后一条消息按以下格式汇报：',
        '结论：完成 / 部分完成 / 阻塞',
        '改动：涉及的文件与要点',
        '验证：跑过的命令与结果',
        '遗留：需要我决策的事',
        '交接：给下一个会话的最小上下文（目标、约束、已确认决策、关键文件、下一步）'
    ].join('\n')
};
const reportTemplates = new Map([
    [
        STANDARD_REPORT_TEMPLATE.id,
        STANDARD_REPORT_TEMPLATE
    ]
]);
export function findTodoReportTemplate(id) {
    const template = reportTemplates.get(id);
    return template === undefined ? undefined : {
        ...template
    };
}
export function listTodoReportTemplates() {
    return [
        ...reportTemplates.values()
    ].map((template)=>({
            ...template
        }));
}
export function registerTodoReportTemplate(template) {
    const previous = reportTemplates.get(template.id);
    reportTemplates.set(template.id, {
        ...template
    });
    return ()=>{
        if (previous === undefined) reportTemplates.delete(template.id);
        else reportTemplates.set(template.id, previous);
    };
}
function todoText(value) {
    return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}
export function deriveTodoTitle(goal) {
    const line = goal.split(/\r?\n/).map((part)=>part.trim()).find((part)=>part.length > 0) ?? goal.trim();
    return line.length > MAX_TODO_TITLE ? `${line.slice(0, MAX_TODO_TITLE)}…` : line;
}
export function normalizeTodoPolicy(raw) {
    const out = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? {
        ...raw
    } : {};
    for (const field of [
        'model',
        'effort',
        'permission',
        'agentPreset'
    ]){
        out[field] = typeof out[field] === 'string' ? out[field] : '';
    }
    const report = out.report !== null && typeof out.report === 'object' && !Array.isArray(out.report) ? {
        ...out.report
    } : {};
    report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true;
    report.templateId = typeof report.templateId === 'string' && report.templateId.length > 0 ? report.templateId : DEFAULT_REPORT_TEMPLATE_ID;
    out.report = report;
    normalizePolicyExtras(out);
    return out;
}
function normalizePolicyExtras(out) {
    const retry = out.retry !== null && typeof out.retry === 'object' && !Array.isArray(out.retry) ? out.retry : {};
    out.retry = {
        max: Number.isInteger(retry.max) && retry.max >= 0 ? Math.min(retry.max, TODO_RETRY_MAX_LIMIT) : 0
    };
    out.timeoutMs = Number.isInteger(out.timeoutMs) && out.timeoutMs >= TODO_MIN_TIMEOUT_MS && out.timeoutMs <= TODO_MAX_TIMEOUT_MS ? out.timeoutMs : TODO_DEFAULT_TIMEOUT_MS;
    const unattended = out.unattended !== null && typeof out.unattended === 'object' && !Array.isArray(out.unattended) ? out.unattended : {};
    out.unattended = {
        allowHighPermission: unattended.allowHighPermission === true
    };
}
export function normalizeTodo(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined;
    if (typeof raw.goal !== 'string' || raw.goal.trim().length === 0) return undefined;
    const goal = raw.goal.trim();
    const out = {
        ...raw
    };
    out.v = 1;
    out.id = raw.id;
    out.goal = goal;
    out.title = todoText(raw.title) ?? deriveTodoTitle(goal);
    out.source = raw.source !== null && typeof raw.source === 'object' ? {
        ...raw.source,
        kind: [
            'session',
            'manual',
            'im'
        ].includes(raw.source.kind) ? raw.source.kind : 'manual'
    } : {
        kind: 'manual'
    };
    out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now();
    out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt;
    out.rerunnable = raw.rerunnable === true;
    out.stage = TODO_STAGES.includes(raw.stage) ? raw.stage : 'open';
    out.policy = normalizeTodoPolicy(raw.policy);
    for (const field of [
        'context',
        'prohibitions',
        'acceptance'
    ]){
        if (todoText(raw[field]) === undefined) delete out[field];
        else out[field] = raw[field].trim();
    }
    for (const field of [
        'workspaceId',
        'workspacePath'
    ]){
        if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field];
    }
    if (!(typeof raw.dueAt === 'number' && Number.isFinite(raw.dueAt))) delete out.dueAt;
    return out;
}
export function normalizeResolvedPolicy(raw) {
    const out = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? {
        ...raw
    } : {};
    for (const field of [
        'model',
        'effort',
        'permission',
        'agentPreset'
    ]){
        out[field] = typeof out[field] === 'string' ? out[field] : '';
    }
    const report = out.report !== null && typeof out.report === 'object' ? {
        ...out.report
    } : {};
    report.enabled = typeof report.enabled === 'boolean' ? report.enabled : true;
    report.template = report.template !== null && typeof report.template === 'object' ? {
        ...report.template
    } : null;
    out.report = report;
    normalizePolicyExtras(out);
    return out;
}
export function normalizeTodoRun(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    if (typeof raw.id !== 'string' || raw.id.length === 0) return undefined;
    if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined;
    const out = {
        ...raw
    };
    out.v = 1;
    out.id = raw.id;
    out.todoId = raw.todoId;
    out.trigger = raw.trigger === 'schedule' || raw.trigger === 'retry' ? raw.trigger : 'manual';
    out.launch = raw.launch === 'composer' ? 'composer' : 'direct';
    out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now();
    out.status = TODO_RUN_STATUSES.includes(raw.status) ? raw.status : 'queued';
    for (const field of [
        'threadId',
        'startTurnId',
        'sessionId'
    ]){
        if (typeof raw[field] !== 'string' || raw[field].length === 0) delete out[field];
    }
    out.brief = raw.brief !== null && typeof raw.brief === 'object' && !Array.isArray(raw.brief) ? {
        title: typeof raw.brief.title === 'string' ? raw.brief.title : '',
        goal: typeof raw.brief.goal === 'string' ? raw.brief.goal : '',
        ...[
            'context',
            'prohibitions',
            'acceptance',
            'workspaceId',
            'workspacePath'
        ].reduce((acc, field)=>{
            if (typeof raw.brief[field] === 'string' && raw.brief[field].length > 0) acc[field] = raw.brief[field];
            return acc;
        }, {})
    } : {
        title: '',
        goal: ''
    };
    out.policy = normalizeResolvedPolicy(raw.policy);
    out.prompt = typeof raw.prompt === 'string' ? raw.prompt : '';
    if (typeof raw.report === 'string') out.report = raw.report;
    else delete out.report;
    if (raw.failure !== null && typeof raw.failure === 'object') {
        out.failure = {
            kind: typeof raw.failure.kind === 'string' ? raw.failure.kind : 'failed',
            message: typeof raw.failure.message === 'string' ? raw.failure.message : ''
        };
    } else {
        delete out.failure;
    }
    for (const field of [
        'startedAt',
        'endedAt',
        'scheduledFor',
        'nextRetryAt'
    ]){
        if (!(typeof raw[field] === 'number' && Number.isFinite(raw[field]))) delete out[field];
    }
    if (!(Number.isInteger(raw.retryIndex) && raw.retryIndex >= 0)) delete out.retryIndex;
    if (typeof raw.retryOf !== 'string' || raw.retryOf.length === 0) delete out.retryOf;
    if (Array.isArray(raw.steps)) {
        const steps = [];
        for (const item of raw.steps.slice(0, 20)){
            if (item === null || typeof item !== 'object' || Array.isArray(item)) continue;
            if (typeof item.summary !== 'string') continue;
            const kind = item.kind === 'note' ? 'note' : item.kind === 'tool' ? 'tool' : undefined;
            if (kind === undefined) continue;
            steps.push({
                kind,
                ...typeof item.name === 'string' && item.name.length > 0 ? {
                    name: item.name
                } : {},
                summary: item.summary.slice(0, 200)
            });
        }
        out.steps = steps;
    } else {
        delete out.steps;
    }
    return out;
}
export function normalizeTodoSchedule(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    if (typeof raw.todoId !== 'string' || raw.todoId.length === 0) return undefined;
    if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return undefined;
    if (!TODO_SCHEDULE_STATES.includes(raw.state)) return undefined;
    const out = {
        ...raw,
        v: 1,
        todoId: raw.todoId,
        at: raw.at,
        state: raw.state
    };
    out.createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now();
    out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : out.createdAt;
    if (!(typeof raw.firedAt === 'number' && Number.isFinite(raw.firedAt))) delete out.firedAt;
    if (typeof raw.runId !== 'string' || raw.runId.length === 0) delete out.runId;
    if (raw.reason !== null && typeof raw.reason === 'object' && !Array.isArray(raw.reason) && typeof raw.reason.code === 'string' && typeof raw.reason.message === 'string') {
        out.reason = {
            code: raw.reason.code,
            message: raw.reason.message
        };
    } else {
        delete out.reason;
    }
    return out;
}
export function resolveTodoPolicy(policy) {
    const normalized = normalizeTodoPolicy(policy);
    return {
        model: normalized.model,
        effort: normalized.effort,
        permission: normalized.permission,
        agentPreset: normalized.agentPreset,
        retry: {
            max: normalized.retry.max
        },
        timeoutMs: normalized.timeoutMs,
        unattended: {
            allowHighPermission: normalized.unattended.allowHighPermission
        },
        report: {
            enabled: normalized.report.enabled,
            template: findTodoReportTemplate(normalized.report.templateId) ?? null
        }
    };
}
export function briefFromTodo(todo) {
    return {
        title: todo.title,
        goal: todo.goal,
        ...todo.context === undefined ? {} : {
            context: todo.context
        },
        ...todo.prohibitions === undefined ? {} : {
            prohibitions: todo.prohibitions
        },
        ...todo.acceptance === undefined ? {} : {
            acceptance: todo.acceptance
        },
        ...todo.workspaceId === undefined ? {} : {
            workspaceId: todo.workspaceId
        },
        ...todo.workspacePath === undefined ? {} : {
            workspacePath: todo.workspacePath
        }
    };
}
export function composeTodoPrompt(brief, policy) {
    const sections = [
        `# 调度台待办：${brief.title}`,
        '## 目标',
        brief.goal
    ];
    if (typeof brief.context === 'string' && brief.context.length > 0) sections.push('## 关键上下文', brief.context);
    if (typeof brief.prohibitions === 'string' && brief.prohibitions.length > 0) sections.push('## 禁止项', brief.prohibitions);
    if (typeof brief.acceptance === 'string' && brief.acceptance.length > 0) sections.push('## 验收标准', brief.acceptance);
    if (typeof brief.workspacePath === 'string' && brief.workspacePath.length > 0) sections.push('## 工作区', brief.workspacePath);
    let prompt = sections.join('\n\n');
    if (policy.report.enabled && policy.report.template !== null) {
        prompt += `\n\n## 实施报告\n${policy.report.template.body}`;
    }
    return prompt;
}
export function mapTodoRunStatus(status) {
    switch(status){
        case 'queued':
            return 'queued';
        case 'running':
            return 'running';
        case 'needs-input':
            return 'needs-input';
        case 'done':
            return 'succeeded';
        case 'failed':
            return 'failed';
        case 'stopped':
            return 'cancelled';
        default:
            return 'failed';
    }
}
export function deriveTodoRunPatch(run, state) {
    const patch = {};
    const status = mapTodoRunStatus(state.status);
    if (status !== run.status) patch.status = status;
    if (typeof state.sessionId === 'string' && state.sessionId.length > 0 && state.sessionId !== run.sessionId) {
        patch.sessionId = state.sessionId;
    }
    const turns = state.turns;
    const start = turns.find((turn)=>turn.id === run.startTurnId) ?? turns[0];
    if (run.startedAt === undefined && start !== undefined) {
        const startedAt = start.startedAt ?? start.createdAt;
        if (typeof startedAt === 'number' && Number.isFinite(startedAt)) patch.startedAt = startedAt;
    }
    const latest = turns[turns.length - 1];
    if (latest !== undefined) {
        for(let index = turns.length - 1; index >= 0; index -= 1){
            const report = turns[index]?.report;
            if (typeof report === 'string' && report.length > 0) {
                if (report !== run.report) patch.report = report;
                break;
            }
        }
        if (status === 'failed') {
            const failure = {
                kind: typeof latest.endReason === 'string' && latest.endReason.length > 0 ? latest.endReason : 'failed',
                message: typeof latest.error === 'string' ? latest.error : ''
            };
            if (run.failure === undefined || run.failure.kind !== failure.kind || run.failure.message !== failure.message) {
                patch.failure = failure;
            }
        } else if (run.failure !== undefined) {
            patch.failure = null;
        }
    }
    const terminal = status === 'succeeded' || status === 'failed' || status === 'cancelled';
    if (terminal) {
        const endedAt = latest?.endedAt ?? run.endedAt ?? Date.now();
        if (run.endedAt !== endedAt) patch.endedAt = endedAt;
    } else if (run.endedAt !== undefined) {
        patch.endedAt = null;
    }
    return Object.keys(patch).length === 0 ? null : patch;
}
export function deriveTodoState(todo, runs) {
    const own = runs.filter((run)=>run.todoId === todo.id).slice().sort((a, b)=>b.createdAt - a.createdAt);
    const latestRun = own[0];
    const activeRun = own.find((run)=>ACTIVE_TODO_RUN_STATUSES.has(run.status));
    if (todo.stage === 'done') return {
        state: 'done',
        ...latestRun === undefined ? {} : {
            latestRun
        },
        ...activeRun === undefined ? {} : {
            activeRun
        }
    };
    if (todo.stage === 'dropped') return {
        state: 'dropped',
        ...latestRun === undefined ? {} : {
            latestRun
        },
        ...activeRun === undefined ? {} : {
            activeRun
        }
    };
    if (activeRun !== undefined) {
        return {
            state: activeRun.status === 'needs-input' ? 'waiting' : 'running',
            latestRun,
            activeRun
        };
    }
    if (latestRun !== undefined && latestRun.status === 'failed') return {
        state: 'failed',
        latestRun
    };
    if (own.some((run)=>run.status === 'succeeded')) return {
        state: 'implemented',
        ...latestRun === undefined ? {} : {
            latestRun
        }
    };
    if (latestRun !== undefined && latestRun.status === 'cancelled') return {
        state: 'cancelled',
        latestRun
    };
    return latestRun === undefined ? {
        state: 'idle'
    } : {
        state: 'idle',
        latestRun
    };
}
export function todoReady(todo) {
    return typeof todo.workspaceId === 'string' && todo.workspaceId.length > 0;
}
