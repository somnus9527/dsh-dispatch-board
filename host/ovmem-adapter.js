/**
 * OpenViking adapter for 记忆体检.
 *
 * All official capabilities go through this module: HTTP probes, official
 * statistics/observers, filesystem tree/read/write, snapshot, tasks, search,
 * and the official `ov compile memory` CLI through an injected ops channel.
 * Tests inject fetch/exec; no test touches a real server, CLI or key.
 *
 * Secrets never leave this module in logs or errors. Error messages are
 * redacted before they reach SQLite, events or the panel.
 */
import { execFile } from 'node:child_process'
import { summarizeOfficialStats, connectionWarning } from './ovmem.js'

export class OvmemAdapterError extends Error {
  constructor(code, message, stage = 'adapter', options = {}) {
    super(message)
    this.name = 'OvmemAdapterError'
    this.code = code
    this.stage = stage
    this.status = options.status ?? 0
    this.retryable = options.retryable === true
  }
}

export function redactText(text, secret = '') {
  let value = String(text ?? '')
  if (typeof secret === 'string' && secret.length >= 4) value = value.split(secret).join('***')
  value = value.replace(/((?:x-api-key|api[_-]?key|authorization|token|password)\s*[:=]\s*)[^\s,;"']+/gi, '$1***')
  value = value.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1***')
  return value
}

export function sanitizeError(error, stage = 'adapter', secret = '') {
  return {
    code: typeof error?.code === 'string' && error.code.length > 0 ? error.code : 'error',
    stage: error?.stage ?? stage,
    retryable: error?.retryable === true,
    status: Number.isInteger(error?.status) ? error.status : 0,
    message: redactText(error?.message ?? error ?? 'unknown error', secret).slice(0, 800),
  }
}

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function normalizeEndpoint(endpoint) { return String(endpoint ?? '').replace(/\/+$/, '') }

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

/** Default exec: local uses execFile (never a shell); ssh quotes every remote token. */
export function defaultExec(command, args, options = {}) {
  const spawnCommand = command
  const spawnArgs = args
  return new Promise((resolve) => {
    execFile(spawnCommand, spawnArgs, {
      timeout: options.timeoutMs ?? 20000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
      env: options.env ?? process.env,
    }, (error, stdout, stderr) => {
      const numericCode = typeof error?.code === 'number' ? error.code : 0
      resolve({
        code: error === null ? 0 : (Number.isInteger(error.code) ? error.code : (Number.isInteger(numericCode) && numericCode !== 0 ? numericCode : 1)),
        stdout: String(stdout ?? ''),
        stderr: String(stderr ?? '') || (error && !Number.isInteger(error.code) ? String(error.message ?? '') : ''),
        timedOut: error?.killed === true || error?.signal === 'SIGTERM',
      })
    })
  })
}

function defaultSleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function parseJsonText(text) {
  try { return JSON.parse(text) } catch { return null }
}

function buildQuery(query) {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) for (const entry of value) params.append(key, String(entry))
    else params.append(key, String(value))
  }
  const text = params.toString()
  return text.length > 0 ? `?${text}` : ''
}

/** Parse the official compile CLI output for its background task id. */
export function parseCompileTaskId(stdout) {
  const text = String(stdout ?? '').trim()
  if (text.length === 0) return ''
  const json = parseJsonText(text)
  const candidates = []
  if (isRecord(json)) {
    candidates.push(json.task_id, json.taskId, json.result?.task_id, json.result?.taskId, json.data?.task_id, json.id)
  }
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed.startsWith('{')) {
      const parsed = parseJsonText(trimmed)
      if (isRecord(parsed)) candidates.push(parsed.task_id, parsed.taskId, parsed.result?.task_id, parsed.id)
    }
    const match = /(?:task[_\s-]?id\s*[:=]\s*)([A-Za-z0-9_-]{6,120})/i.exec(trimmed)
    if (match) candidates.push(match[1])
  }
  const uuid = /\b((?:cmp_|task_)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i.exec(text)
  if (uuid) candidates.push(uuid[1])
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && /^[A-Za-z0-9_-]{6,120}$/.test(candidate.trim())) return candidate.trim()
  }
  return ''
}

export function createOvmemAdapter(options) {
  const connection = options.connection
  const secret = typeof options.secret === 'string' ? options.secret : ''
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const execImpl = options.execImpl ?? defaultExec
  const sleep = options.sleep ?? defaultSleep
  const timeoutMs = options.timeoutMs ?? 15000
  const maxRetries = options.maxRetries ?? 2
  const retryBaseMs = Math.max(1, Number(options.retryBaseMs ?? 250))
  const maxConcurrent = Math.max(1, Number(options.maxConcurrent ?? 4))
  const log = options.log ?? (() => {})
  const base = normalizeEndpoint(connection.endpoint)
  const maxContentBytes = options.maxContentBytes ?? 1024 * 1024
  let inFlight = 0
  let pauseUntil = 0
  const slotWaiters = []
  function tryDrain() {
    while (slotWaiters.length > 0 && inFlight < maxConcurrent && Date.now() >= pauseUntil) {
      inFlight += 1
      slotWaiters.shift()()
    }
    if (slotWaiters.length > 0 && Date.now() < pauseUntil) {
      const timer = setTimeout(() => tryDrain(), Math.max(5, Math.min(1000, pauseUntil - Date.now())))
      timer.unref?.()
    }
  }
  async function acquireSlot() {
    if (inFlight < maxConcurrent && Date.now() >= pauseUntil) { inFlight += 1; return }
    await new Promise(resolve => { slotWaiters.push(resolve); tryDrain() })
  }
  function releaseSlot() {
    inFlight = Math.max(0, inFlight - 1)
    tryDrain()
  }
  function noteBackoff(attempt) {
    pauseUntil = Math.max(pauseUntil, Date.now() + Math.min(8000, retryBaseMs * 2 ** attempt))
  }

  function authHeaders() {
    if (connection.authMode === 'dev') return {}
    return secret.length > 0 ? { 'X-API-Key': secret } : {}
  }

  async function rawRequest(method, path, opts = {}) {
    const url = `${base}${path}${buildQuery(opts.query)}`
    const headers = { Accept: 'application/json', ...(opts.auth === false ? {} : authHeaders()), ...(opts.headers ?? {}) }
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
    const stage = opts.stage ?? 'http'
    const idempotent = opts.idempotent === true || method === 'GET'
    let lastError
    for (let attempt = 0; attempt <= (idempotent ? maxRetries : 0); attempt += 1) {
      if (opts.signal?.aborted) throw new OvmemAdapterError('aborted', '请求已取消', stage, { retryable: false })
      let response
      let text = ''
      try {
        const signal = opts.signal ?? (typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(opts.timeoutMs ?? timeoutMs) : undefined)
        await acquireSlot()
        try {
          response = await fetchImpl(url, {
            method,
            headers,
            ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
            ...(signal ? { signal } : {}),
          })
          try { text = await response.text() } catch { text = '' }
        } finally {
          releaseSlot()
        }
      } catch (error) {
        const message = redactText(error?.message ?? error, secret)
        lastError = new OvmemAdapterError(/abort/i.test(String(error?.name ?? '')) ? 'aborted' : 'network', `请求失败：${message}`, stage, { retryable: !/abort/i.test(String(error?.name ?? '')) })
        if (!idempotent || attempt >= maxRetries || lastError.code === 'aborted') throw lastError
        await sleep(Math.min(4000, retryBaseMs * 2 ** attempt))
        continue
      }
      let parsed = null
      if (text.length > 0) parsed = parseJsonText(text)
      const envelopeError = isRecord(parsed) && isRecord(parsed.error) ? parsed.error : null
      if (!response.ok || envelopeError !== null) {
        const status = response.status
        const code = typeof envelopeError?.code === 'string' ? envelopeError.code : `http-${status}`
        const message = redactText(envelopeError?.message ?? (text.length > 0 ? text.slice(0, 300) : `HTTP ${status}`), secret)
        const retryable = status === 429 || status >= 500
        lastError = new OvmemAdapterError(code, message, stage, { status, retryable })
        if (retryable) noteBackoff(attempt)
        if (!idempotent || !retryable || attempt >= maxRetries) throw lastError
        await sleep(Math.min(4000, retryBaseMs * 2 ** attempt))
        continue
      }
      if (parsed === null) return { status: response.status, raw: text, data: text, headers: response.headers }
      return parsed
    }
    throw lastError
  }

  function unwrap(payload) {
    if (isRecord(payload) && payload.result !== undefined) return payload.result
    if (isRecord(payload) && payload.data !== undefined && payload.status === 'ok') return payload.data
    return payload
  }

  async function request(method, path, opts = {}) {
    return unwrap(await rawRequest(method, path, opts))
  }

  async function fetchJson(path, opts = {}) {
    return request('GET', path, { idempotent: true, ...opts })
  }

  async function runCli(args, opts = {}) {
    const ops = isRecord(connection.opsChannel) ? connection.opsChannel : { mode: 'none' }
    if (ops.mode === 'none') throw new OvmemAdapterError('ops-unavailable', '该连接未配置官方 CLI 运维通道', opts.stage ?? 'cli')
    if (connection.kind === 'official') throw new OvmemAdapterError('ops-forbidden', '官方服务连接不启用本地/SSH 运维通道', opts.stage ?? 'cli')
    let command
    let spawnArgs
    const ovBin = typeof ops.ovBin === 'string' && ops.ovBin.length > 0 ? ops.ovBin : 'ov'
    if (ops.mode === 'ssh') {
      const remote = [ovBin, ...args].map(shellQuote).join(' ')
      command = 'ssh'
      spawnArgs = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', ops.target, remote]
    } else if (ops.mode === 'docker_exec') {
      // execFile argv only; container names are validated by the connection rules.
      command = 'docker'
      spawnArgs = ['exec', ops.container, ovBin, ...args]
    } else {
      command = ovBin
      spawnArgs = args
    }
    let result
    try {
      result = await execImpl(command, spawnArgs, { timeoutMs: opts.timeoutMs ?? 30000, signal: opts.signal })
    } catch (error) {
      throw new OvmemAdapterError('exec-failed', redactText(`CLI 执行失败：${error?.message ?? error}`, secret), opts.stage ?? 'cli')
    }
    if (result?.code !== 0) {
      const detail = redactText(String(result?.stderr || result?.stdout || `退出码 ${result?.code}`).trim(), secret).slice(0, 500)
      throw new OvmemAdapterError(result?.timedOut ? 'timeout' : 'cli-failed', `官方 CLI 失败（退出码 ${result?.code}）：${detail}`, opts.stage ?? 'cli')
    }
    return { stdout: String(result?.stdout ?? ''), stderr: String(result?.stderr ?? '') }
  }

  function parseCliJson(stdout) {
    const text = String(stdout ?? '').trim()
    const direct = parseJsonText(text)
    if (direct !== null) return direct
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) return parseJsonText(text.slice(start, end + 1))
    return null
  }

  async function probe() {
    const now = Date.now()
    const probe = {
      at: now,
      version: null,
      healthy: false,
      authMode: connection.authMode,
      identity: null,
      accountId: null,
      userId: null,
      health: null,
      ready: { ok: false },
      observer: { ok: false, healthy: false, available: [] },
      scopeRoots: [],
      stats: { status: 'unavailable', at: now },
      compileMemory: { status: 'unavailable' },
      snapshot: { status: 'unavailable' },
      tasks: { status: 'unavailable' },
      write: { available: false, methods: [], verified: false },
      openapi: { available: false },
      warnings: [],
      errors: {},
    }
    const warning = connectionWarning(connection)
    if (warning.length > 0) probe.warnings.push(warning)

    // 1. /health
    try {
      const health = await fetchJson('/health', { stage: 'health', timeoutMs: 8000 })
      if (isRecord(health)) {
        probe.health = {
          status: health.status ?? null, healthy: health.healthy === true,
          version: health.version ?? null, auth_mode: health.auth_mode ?? null,
          account_id: health.account_id ?? null, user_id: health.user_id ?? null, role: health.role ?? null,
        }
        probe.healthy = health.healthy === true
        probe.version = health.version ?? null
        probe.authMode = health.auth_mode ?? connection.authMode
        probe.accountId = health.account_id ?? null
        probe.userId = health.user_id ?? null
        probe.identity = probe.accountId !== null || probe.userId !== null ? `${probe.accountId ?? '?'}/${probe.userId ?? '?'}` : null
      }
    } catch (error) {
      probe.errors.health = sanitizeError(error, 'health', secret)
    }

    // 2. /ready and observer
    try {
      const ready = await fetchJson('/ready', { auth: false, stage: 'ready', timeoutMs: 8000 })
      probe.ready = { ok: isRecord(ready) && (ready.status === 'ready' || ready.status === 'ok'), checks: isRecord(ready?.checks) ? Object.keys(ready.checks) : [] }
    } catch (error) {
      probe.ready = { ok: false, error: sanitizeError(error, 'ready', secret).message }
      probe.errors.ready = sanitizeError(error, 'ready', secret)
    }
    try {
      const system = await fetchJson('/api/v1/observer/system', { stage: 'observer', timeoutMs: 10000 })
      const components = isRecord(system?.components) ? system.components : {}
      const available = []
      const componentSummary = {}
      for (const [name, value] of Object.entries(components)) {
        available.push(name)
        componentSummary[name] = { healthy: isRecord(value) ? value.is_healthy === true : false, hasErrors: isRecord(value) ? value.has_errors === true : false }
      }
      probe.observer = { ok: true, healthy: system?.is_healthy === true, available, components: componentSummary, errors: Array.isArray(system?.errors) ? system.errors.slice(0, 10).map(String) : [] }
    } catch (error) {
      probe.observer = { ok: false, healthy: false, available: [], error: sanitizeError(error, 'observer', secret).message }
      probe.errors.observer = sanitizeError(error, 'observer', secret)
    }

    // 3. OpenAPI metadata (read-only capability discovery)
    let openapiPaths = new Set()
    try {
      const spec = await fetchJson('/openapi.json', { stage: 'openapi', timeoutMs: 10000 })
      if (isRecord(spec) && isRecord(spec.paths)) {
        openapiPaths = new Set(Object.keys(spec.paths))
        probe.openapi = {
          available: true,
          hasStats: [...openapiPaths].some(path => path.startsWith('/api/v1/stats/')),
          hasSnapshot: openapiPaths.has('/api/v1/snapshot/commit') || openapiPaths.has('/api/v1/snapshot/log'),
          hasTasks: [...openapiPaths].some(path => path.startsWith('/api/v1/tasks')),
          hasWrite: openapiPaths.has('/api/v1/content/write') || openapiPaths.has('/api/v1/content/batch-write'),
          hasDelete: openapiPaths.has('/api/v1/fs'),
          httpCompilePath: ['/api/v1/compile/memory', '/api/v1/memory/compile', '/api/v1/memories/compile', '/api/v1/compile'].find(path => openapiPaths.has(path))
            ?? ([...openapiPaths].find(path => /^\/api\/v1\/.*compile/i.test(path)) ?? ''),
        }
      }
    } catch (error) {
      probe.openapi = { available: false, error: sanitizeError(error, 'openapi', secret).message }
    }

    // 4. Scope discovery: only the authenticated user's own memories root; never peers by default.
    const candidates = []
    if (typeof probe.userId === 'string' && probe.userId.length > 0) candidates.push(`viking://user/${probe.userId}/memories`)
    for (const root of Array.isArray(connection.scopeRoots) ? connection.scopeRoots : []) {
      if (typeof root === 'string' && root.startsWith('viking://') && !candidates.includes(root)) candidates.push(root)
    }
    for (const root of candidates.slice(0, 8)) {
      try {
        const listed = await fetchJson('/api/v1/fs/ls', { query: { uri: root }, stage: 'scope', timeoutMs: 10000 })
        if (Array.isArray(listed) || isRecord(listed)) probe.scopeRoots.push(root)
      } catch (error) {
        probe.errors[`scope:${root}`] = sanitizeError(error, 'scope', secret)
      }
    }

    // 5. Official statistics
    try {
      const raw = await rawRequest('GET', '/api/v1/stats/memories', { idempotent: true, stage: 'stats', timeoutMs: 10000 })
      const summary = summarizeOfficialStats(raw)
      probe.stats = { status: 'available', at: Date.now(), totalMemories: summary?.totalMemories ?? null, summary }
    } catch (error) {
      const clean = sanitizeError(error, 'stats', secret)
      const status = clean.status === 403 || clean.code === 'PERMISSION_DENIED' ? 'forbidden' : 'unavailable'
      probe.stats = { status, at: Date.now(), detail: status === 'unavailable' ? '该连接不支持官方统计（/api/v1/stats/memories 不可用）' : '当前凭证无权读取官方统计', error: clean }
    }

    // 6. Official compile CLI probe — never executes a compile.
    const ops = isRecord(connection.opsChannel) ? connection.opsChannel : { mode: 'none' }
    const httpCompilePath = probe.openapi?.httpCompilePath ?? ''
    const httpCompileAvailable = (detail) => {
      probe.compileMemory = { status: 'available', at: Date.now(), transport: 'http', path: httpCompilePath, options: { to: true, instruction: true }, detail }
    }
    if (connection.kind === 'official') {
      if (httpCompilePath) httpCompileAvailable('官方服务连接探测到公开 HTTP 整理接口；只读探测未执行整理')
      else probe.compileMemory = { status: 'unavailable', detail: '官方服务连接：未发现公开整理 HTTP API，不启用本地/SSH 通道' }
    } else if (ops.mode === 'none') {
      if (httpCompilePath) httpCompileAvailable('探测到官方 HTTP 整理接口（未配置 CLI 运维通道也可用）；只读探测未执行整理')
      else probe.compileMemory = { status: 'unavailable', detail: '未配置本地/SSH/docker_exec 运维通道，且未发现官方 HTTP 整理接口：仅出只读报告' }
    } else {
      try {
        const health = parseCliJson((await runCli(['health', '-o', 'json'], { stage: 'compile-probe', timeoutMs: 15000 })).stdout)
        const cliIdentity = isRecord(health?.result) ? health.result : health
        if (isRecord(cliIdentity) && typeof cliIdentity.account_id === 'string' && typeof cliIdentity.user_id === 'string') {
          if (probe.accountId !== null && probe.userId !== null && (cliIdentity.account_id !== probe.accountId || cliIdentity.user_id !== probe.userId)) {
            throw new OvmemAdapterError('identity-mismatch', `运维通道的 ov CLI 身份为 ${cliIdentity.account_id}/${cliIdentity.user_id}，与连接的 ${probe.accountId}/${probe.userId} 不一致，已拒绝混用`, 'compile-probe')
          }
        }
        const help = await runCli(['compile', 'memory', '--help'], { stage: 'compile-probe', timeoutMs: 15000 })
        const text = `${help.stdout}\n${help.stderr}`
        if (/compile memory/i.test(text) && /--to/.test(text)) {
          probe.compileMemory = { status: 'available', at: Date.now(), transport: 'cli', command: 'ov compile memory', options: { to: /--to/.test(text), instruction: /--instruction/.test(text) }, detail: '官方整理 CLI 可用；探测仅执行 --help，未执行整理' }
        } else {
          if (httpCompilePath) httpCompileAvailable('CLI 未发现 compile memory，但探测到官方 HTTP 整理接口；只读探测未执行整理')
          else probe.compileMemory = { status: 'unavailable', detail: '该版本 CLI 未发现 compile memory 命令', at: Date.now() }
        }
      } catch (error) {
        const clean = sanitizeError(error, 'compile-probe', secret)
        if (clean.code === 'identity-mismatch') probe.compileMemory = { status: 'forbidden', detail: clean.message, error: clean }
        else if (httpCompilePath) httpCompileAvailable('CLI 不可用，但探测到官方 HTTP 整理接口；只读探测未执行整理')
        else probe.compileMemory = { status: 'unavailable', detail: clean.message, error: clean }
      }
    }

    // 7. Official snapshot probe (read-only history call).
    try {
      if (probe.openapi.available === true && probe.openapi.hasSnapshot === false) {
        probe.snapshot = { status: 'unavailable', detail: '当前连接的 API 元数据中没有官方快照接口' }
      } else {
        try {
          // USER/ADMIN snapshot history requires explicit paths; without it the
          // server returns 403 "Snapshot log requires explicit paths", which is
          // a probe bug rather than a missing capability.
          const snapshotPaths = probe.scopeRoots.length > 0 ? probe.scopeRoots : candidates
          const log = await fetchJson('/api/v1/snapshot/log', { query: { limit: 1, ...(snapshotPaths.length > 0 ? { paths: snapshotPaths } : {}) }, stage: 'snapshot-probe', timeoutMs: 10000 })
          const commits = Array.isArray(log) ? log : (Array.isArray(log?.commits) ? log.commits : [])
          probe.snapshot = { status: 'available', at: Date.now(), commits: commits.length, detail: commits.length > 0 ? '官方快照接口可用（只读探测到提交历史）' : '官方快照接口可用（当前无提交历史）' }
        } catch (error) {
          const clean = sanitizeError(error, 'snapshot-probe', secret)
          if (clean.code === 'NOT_FOUND' && /Git_ref/i.test(clean.message)) {
            probe.snapshot = { status: 'available', at: Date.now(), commits: 0, detail: '官方快照接口可用（当前分支尚无提交历史）' }
          } else if (clean.status === 403 || clean.code === 'PERMISSION_DENIED') {
            probe.snapshot = { status: 'forbidden', detail: '当前凭证无权使用官方快照', error: clean }
          } else if (clean.status === 404 && probe.openapi.hasSnapshot === true) {
            probe.snapshot = { status: 'available', at: Date.now(), commits: 0, detail: 'API 元数据中存在官方快照接口（只读探测无提交历史）' }
          } else {
            probe.snapshot = { status: 'unavailable', detail: clean.message, error: clean }
          }
        }
      }
    } catch (error) {
      probe.snapshot = { status: 'unavailable', detail: sanitizeError(error, 'snapshot-probe', secret).message }
    }

    // 8. Task API
    if (probe.openapi.available === true && probe.openapi.hasTasks === true) {
      probe.tasks = { status: 'available', detail: 'API 元数据中存在官方任务接口（只读探测）' }
    } else {
      try {
        await fetchJson('/api/v1/tasks', { stage: 'tasks-probe', timeoutMs: 8000 })
        probe.tasks = { status: 'available', detail: '官方任务接口可用（只读探测）' }
      } catch (error) {
        probe.tasks = { status: 'unavailable', detail: sanitizeError(error, 'tasks-probe', secret).message }
      }
    }

    // 9. Write capability via metadata only (never perform a write probe).
    if (probe.openapi.available === true) {
      const methods = []
      if (probe.openapi.hasWrite) methods.push('content/write')
      if (probe.openapi.hasDelete) methods.push('fs/delete')
      if (probe.openapi.hasSnapshot) methods.push('snapshot/commit')
      probe.write = { available: methods.length > 0, methods, verified: false, detail: methods.length > 0 ? '仅 API 元数据探测，未做写入测试；执行前仍需审批与备份' : '未发现写接口元数据' }
    } else {
      probe.write = { available: false, methods: [], verified: false, detail: '未取得 API 元数据，未验证写接口；仅读路径可用' }
    }

    return probe
  }

  async function statsMemories(category, opts = {}) {
    const raw = await rawRequest('GET', '/api/v1/stats/memories', { idempotent: true, stage: 'stats', query: category ? { category } : undefined, ...opts })
    return summarizeOfficialStats(raw)
  }

  async function observerSystem(opts = {}) {
    return fetchJson('/api/v1/observer/system', { stage: 'observer', ...opts })
  }

  async function listTree(uri, opts = {}) {
    const result = await fetchJson('/api/v1/fs/tree', { query: { uri, output: 'original' }, stage: 'tree', timeoutMs: opts.timeoutMs ?? 30000, ...opts })
    const entries = Array.isArray(result) ? result : (Array.isArray(result?.entries) ? result.entries : [])
    return entries
  }

  async function readContent(uri, opts = {}) {
    const result = await fetchJson('/api/v1/content/read', { query: { uri, raw: true }, stage: 'read', timeoutMs: opts.timeoutMs ?? 20000, ...opts })
    let text = typeof result === 'string' ? result : (isRecord(result) && typeof result.content === 'string' ? result.content : (isRecord(result) && typeof result.text === 'string' ? result.text : null))
    if (text === null) throw new OvmemAdapterError('bad-read', '官方读取接口返回了无法识别的格式', 'read')
    let truncated = false
    if (Buffer.byteLength(text, 'utf8') > maxContentBytes) {
      text = text.slice(0, maxContentBytes)
      truncated = true
    }
    return { content: text, truncated, bytes: Buffer.byteLength(text, 'utf8') }
  }

  async function find(query, limit = 5, targetUri = '', opts = {}) {
    const target = Array.isArray(targetUri) ? targetUri.filter(Boolean) : (targetUri ? [targetUri] : [])
    const body = { query, limit, ...(target.length > 0 ? { target_uri: target.length === 1 ? target[0] : target } : {}), ...(opts.contextType ? { context_type: opts.contextType } : {}) }
    const payload = await rawRequest('POST', '/api/v1/search/find', { body, stage: 'recall', signal: opts.signal, timeoutMs: opts.timeoutMs ?? 20000 })
    return payload
  }

  async function writeContent(uri, content, writeOptions = {}) {
    // Keep the body within the common field set of v0.4.x/v0.5.x;
    // v0.4.5 rejects unknown fields such as edit_source (additionalProperties: false).
    // Content is persisted synchronously; `wait` only asks to block on async
    // semantic/vector refresh. Keep the official default false so a busy or
    // misconfigured embedding provider cannot turn a write into a timeout.
    const body = { uri, content, mode: writeOptions.mode ?? 'replace', wait: writeOptions.wait ?? false }
    const payload = await rawRequest('POST', '/api/v1/content/write', { body, stage: 'write', signal: writeOptions.signal, timeoutMs: writeOptions.timeoutMs ?? 30000 })
    return unwrap(payload)
  }

  async function deleteUri(uri, deleteOptions = {}) {
    const payload = await rawRequest('DELETE', '/api/v1/fs', { query: { uri, recursive: deleteOptions.recursive === true, wait: deleteOptions.wait ?? false }, stage: 'delete', signal: deleteOptions.signal, timeoutMs: deleteOptions.timeoutMs ?? 30000 })
    return unwrap(payload)
  }

  async function snapshotLog(limit = 1, opts = {}) {
    return fetchJson('/api/v1/snapshot/log', { query: { limit }, stage: 'snapshot', ...opts })
  }

  async function snapshotCommit(message, paths, opts = {}) {
    const payload = await rawRequest('POST', '/api/v1/snapshot/commit', { body: { message, paths, branch: opts.branch ?? 'main' }, stage: 'snapshot-commit', signal: opts.signal, timeoutMs: opts.timeoutMs ?? 30000 })
    return unwrap(payload)
  }

  async function snapshotRestore(sourceCommit, projectDir, opts = {}) {
    const payload = await rawRequest('POST', '/api/v1/snapshot/restore', { body: { source_commit: sourceCommit, project_dir: projectDir, dry_run: opts.dryRun === true, message: opts.message ?? 'ovmem rollback', branch: opts.branch ?? 'main' }, stage: 'snapshot-restore', signal: opts.signal, timeoutMs: opts.timeoutMs ?? 30000 })
    return unwrap(payload)
  }

  async function taskStatusCli(taskId, opts = {}) {
    const { stdout } = await runCli(['task', 'status', taskId, '-o', 'json'], { stage: 'task-cli', timeoutMs: opts.timeoutMs ?? 15000, signal: opts.signal })
    const parsed = parseCliJson(stdout)
    const result = isRecord(parsed) ? (parsed.result ?? parsed.data ?? parsed) : null
    if (!isRecord(result)) throw new OvmemAdapterError('bad-task-output', 'ov task status 输出无法解析为任务对象', 'task-cli')
    return result
  }

  async function taskStatus(taskId, opts = {}) {
    const ops = isRecord(connection.opsChannel) ? connection.opsChannel : { mode: 'none' }
    const canCli = connection.kind !== 'official' && ops.mode !== 'none'
    if (canCli && connection.probe?.tasks?.status !== 'available') return taskStatusCli(taskId, opts)
    try {
      return await fetchJson(`/api/v1/tasks/${encodeURIComponent(taskId)}`, { stage: 'task', ...opts })
    } catch (error) {
      const status = Number(error?.status ?? 0)
      const code = String(error?.code ?? '')
      if (canCli && (status === 404 || status === 405 || code === 'NOT_FOUND' || code === 'METHOD_NOT_ALLOWED')) return taskStatusCli(taskId, opts)
      throw error
    }
  }

  async function compileMemory({ to, instruction, args, signal, stage = 'compile' }) {
    if (!to || typeof to !== 'string') throw new OvmemAdapterError('bad-scope', 'compile memory 需要 --to 目标目录', stage)
    if (!instruction || typeof instruction !== 'string') throw new OvmemAdapterError('bad-instruction', 'compile memory 需要保守的 --instruction', stage)
    const transport = connection.probe?.compileMemory?.transport === 'http' ? 'http' : 'cli'
    if (transport === 'http' && typeof connection.probe?.compileMemory?.path === 'string' && connection.probe.compileMemory.path.length > 0) {
      const payload = await rawRequest('POST', connection.probe.compileMemory.path, {
        body: { to, instruction, ...(args !== undefined ? { args } : {}) },
        stage, signal, timeoutMs: 30000,
      })
      const result = unwrap(payload)
      const taskId = typeof result?.task_id === 'string' ? result.task_id.trim() : (typeof result?.taskId === 'string' ? result.taskId.trim() : '')
      return { taskId, hasTask: taskId.length > 0, transport: 'http' }
    }
    const cliArgs = ['compile', 'memory', '--to', to, '--instruction', instruction]
    if (args !== undefined) cliArgs.push('--args', JSON.stringify(args))
    cliArgs.push('-o', 'json')
    const { stdout } = await runCli(cliArgs, { stage, timeoutMs: 30000, signal })
    const taskId = parseCompileTaskId(stdout)
    return { taskId, hasTask: taskId.length > 0, transport: 'cli', redactedStdout: redactText(stdout, secret).slice(0, 1200) }
  }

  async function listTasks(opts = {}) {
    return fetchJson('/api/v1/tasks', { stage: 'tasks', ...opts })
  }

  return {
    connection, base, secret,
    request, rawRequest, fetchJson, unwrap,
    probe, statsMemories, observerSystem,
    listTree, readContent, find, writeContent, deleteUri,
    snapshotLog, snapshotCommit, snapshotRestore, taskStatus, taskStatusCli, listTasks,
    runCli, compileMemory,
    redact: (text) => redactText(text, secret),
    log: (message) => log(redactText(message, secret)),
  }
}

export default createOvmemAdapter
