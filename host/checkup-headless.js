/**
 * DSH headless adapter for one 降智测试 attempt.
 *
 * DSH owns the model loop and its native tools. We only constrain what the
 * runtime can enforce: fresh cwd is prepared by the caller, DSH receives
 * workspace-write + approval-policy never, and no extra writable roots are
 * granted. The DSH local sandbox shares the host kernel/filesystem: reads and
 * outbound network are deliberately not claimed to be contained. Complete
 * tool/network traces are returned so the separate audit model can judge
 * cheating, including directly looking up the answer.
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { openSync, readSync, closeSync, fstatSync } from 'node:fs'
import { StringDecoder } from 'node:string_decoder'

export const CHECKUP_HEADLESS_DEFAULTS = Object.freeze({
  profile: 'headless', permissionMode: 'workspace-write', approvalPolicy: 'never', timeoutMs: 0,
  maxStdoutBytes: 16 * 1024 * 1024, maxStderrBytes: 1024 * 1024,
})

export const CHECKUP_PROGRESS_PLUGIN = 'checkup-progress-plugin.js'

/** Tool plugins removed from every tested attempt: no delegation to another agent. */
export const CHECKUP_FORBIDDEN_TOOL_ROWS = Object.freeze([
  'tool-agent-team', 'tool-subagent-control', 'tool-subagent', 'tool-subagent-fork',
])

export class HeadlessRunError extends Error {
  constructor(code, message, detail) { super(message); this.name = 'HeadlessRunError'; this.code = code; if (detail !== undefined) this.detail = detail }
}

/** Child environment: keep host credentials/home but drop the parent DSH session identity. */
export function headlessEnvironment(inherited = process.env) {
  const env = { ...inherited }
  for (const key of Object.keys(env)) if (key.startsWith('DSH_') && key !== 'DSH_HOME') delete env[key]
  // The base profile infers approval=ask from this mode, which matches its
  // workspace-write preset. The headless CLI then applies approval=never.
  env.DSH_PERMISSION_MODE = 'workspace-write'
  if (typeof env.ALL_PROXY === 'string' && /^socks/i.test(env.ALL_PROXY)) delete env.ALL_PROXY
  return env
}

/** Build the fixed CLI argv; caller-influenced strings never become flags. */
export function headlessArgv(options) {
  const profile = String(options.profile ?? CHECKUP_HEADLESS_DEFAULTS.profile)
  if (!/^[A-Za-z0-9._-]+$/.test(profile)) throw new HeadlessRunError('bad-profile', 'DSH profile 名称不合法')
  const mode = options.permissionMode ?? CHECKUP_HEADLESS_DEFAULTS.permissionMode
  if (mode !== 'workspace-write') throw new HeadlessRunError('bad-permission-mode', '检查运行只允许 workspace-write 尽力写边界')
  const approval = options.approvalPolicy ?? CHECKUP_HEADLESS_DEFAULTS.approvalPolicy
  if (approval !== 'never') throw new HeadlessRunError('bad-approval-policy', '无人值守检查必须使用 approval-policy never，禁止向模型提权')
  // --patch is a launcher/global option and must precede --profile; it is
  // applied after the profile layer without mutating the installed profile.
  const argv = []
  if (typeof options.patchFile === 'string' && options.patchFile.length > 0) argv.push('--patch', options.patchFile)
  argv.push('--profile', profile, '--json', '--permission-mode', mode, '--approval-policy', approval)
  if (typeof options.sessionId === 'string' && options.sessionId.length > 0) argv.push('--session-id', options.sessionId)
  // Never pass --add-dir: each attempt may only write its own disposable cwd
  // and runtime-owned temp areas. The prompt is the only positional argument.
  argv.push('--', String(options.prompt ?? ''))
  return argv
}

/** Map the documented headless NDJSON stream into normalized agent events. */
export function normalizeHeadlessEvent(raw) {
  if (raw === null || typeof raw !== 'object' || typeof raw.type !== 'string') return null
  if (raw.type === 'session') return { type: 'session', sessionId: String(raw.sessionId ?? ''), cwd: String(raw.cwd ?? '') }
  if (raw.type === 'status') return { type: 'status', phase: String(raw.phase ?? ''), turn: raw.turn ?? null, step: raw.step ?? null, reason: raw.reason ?? null, usage: raw.usage ?? null }
  if (raw.type === 'text') return { type: 'text', text: String(raw.text ?? '') }
  if (raw.type === 'thinking') return { type: 'thinking', text: String(raw.text ?? '') }
  if (raw.type === 'tool_call') return { type: 'tool_call', callId: String(raw.callId ?? ''), tool: String(raw.tool ?? ''), input: raw.input ?? null }
  if (raw.type === 'tool_result') return { type: 'tool_result', callId: String(raw.callId ?? ''), status: String(raw.status ?? ''), result: String(raw.result ?? ''), ...(raw.error === undefined ? {} : { error: raw.error }) }
  if (raw.type === 'final') return { type: 'final', sessionId: String(raw.sessionId ?? ''), reason: raw.reason ?? null, text: String(raw.text ?? '') }
  if (raw.type === 'error') return { type: 'error', message: String(raw.message ?? '') }
  return null
}

/**
 * Run one task against DSH headless. No shell is involved in launching the
 * executable; the prompt goes after `--` and is passed as one argv element.
 */
export function runHeadless(options = {}) {
  const bin = options.bin ?? process.env.DSH_HEADLESS_BIN
  if (typeof bin !== 'string' || bin.length === 0) return Promise.reject(new HeadlessRunError('dsh-bin-missing', '未找到 DSH headless 可执行入口'))
  if (typeof options.cwd !== 'string' || options.cwd.length === 0) return Promise.reject(new HeadlessRunError('cwd-missing', 'DSH headless 需要一个独立工作目录'))
  if (typeof options.prompt !== 'string' || options.prompt.trim().length === 0) return Promise.reject(new HeadlessRunError('prompt-missing', '任务文本为空'))
  let argv
  try { argv = headlessArgv(options) } catch (error) { return Promise.reject(error) }
  const requestedTimeout = options.timeoutMs === undefined ? CHECKUP_HEADLESS_DEFAULTS.timeoutMs : Number(options.timeoutMs)
  // 0 means no wall-clock limit. The run can still be stopped by the user.
  const timeoutMs = Number.isFinite(requestedTimeout) && requestedTimeout > 0 ? Math.max(1000, requestedTimeout) : 0
  const maxOut = options.maxStdoutBytes ?? CHECKUP_HEADLESS_DEFAULTS.maxStdoutBytes
  const maxErr = options.maxStderrBytes ?? CHECKUP_HEADLESS_DEFAULTS.maxStderrBytes
  const nodeArgs = Array.isArray(options.nodeArgs) ? options.nodeArgs : []
  const progressFile = typeof options.progressFile === 'string' && options.progressFile.length > 0 ? options.progressFile : null
  return new Promise((resolvePromise) => {
    let child
    try {
      child = spawn(bin, [...nodeArgs, ...argv], {
        cwd: options.cwd,
        env: headlessEnvironment(options.env ?? process.env),
        stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
      })
    } catch (error) { resolvePromise({ ok: false, code: 'spawn-failed', detail: String(error?.message ?? error), events: [], finalText: '', stderr: '', exitCode: null }); return }
    const runId = randomUUID()
    const events = []
    let outBytes = 0; let errBytes = 0; let stdoutTruncated = false; let stderrTruncated = false
    let pending = ''; let finalEvent = null; let sessionId = null
    let timedOut = false; let aborted = false; let spawnError = null; let settled = false
    const stdoutParts = []; const stderrParts = []
    const emit = (event) => { if (event === null) return; events.push(event); try { options.onEvent?.(event) } catch {} }
    // Live reasoning/text are a non-authoritative side channel. They are only
    // for display while running; completion still comes from committed JSON.
    let progressOffset = 0
    let progressPending = ''
    const progressDecoder = new StringDecoder('utf8')
    const dispatchProgressLine = (line) => {
      if (line.trim().length === 0) return
      let record
      try { record = JSON.parse(line) } catch { return }
      try { options.onProgress?.(record) } catch {}
    }
    const pumpProgress = (flush = false) => {
      if (progressFile === null) return
      let fd = null
      try {
        fd = openSync(progressFile, 'r')
        const size = fstatSync(fd).size
        while (progressOffset < size) {
          const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, size - progressOffset))
          const read = readSync(fd, buffer, 0, buffer.length, progressOffset)
          if (read <= 0) break
          progressOffset += read
          progressPending += progressDecoder.write(buffer.subarray(0, read))
          let newline
          while ((newline = progressPending.indexOf('\n')) >= 0) {
            dispatchProgressLine(progressPending.slice(0, newline))
            progressPending = progressPending.slice(newline + 1)
          }
        }
        if (flush) {
          progressPending += progressDecoder.end()
          if (progressPending.trim().length > 0) dispatchProgressLine(progressPending)
          progressPending = ''
        }
      } catch {}
      finally { if (fd !== null) { try { closeSync(fd) } catch {} } }
    }
    const progressTimer = progressFile === null ? null : setInterval(() => pumpProgress(false), 50)
    progressTimer?.unref?.()
    const parseLine = (line) => {
      const trimmed = line.trim(); if (trimmed.length === 0) return
      let raw
      try { raw = JSON.parse(trimmed) } catch { emit({ type: 'unparsed', text: trimmed.slice(0, 500) }); return }
      const event = normalizeHeadlessEvent(raw)
      if (event?.type === 'session') sessionId = event.sessionId
      if (event?.type === 'final') finalEvent = event
      emit(event)
    }
    const killTree = () => {
      if (child.exitCode !== null) return
      try { child.kill('SIGKILL') } catch {}
      if (process.platform !== 'win32' && child.pid) { try { process.kill(-child.pid, 'SIGKILL') } catch {} }
    }
    const timer = timeoutMs > 0 ? setTimeout(() => { timedOut = true; killTree() }, timeoutMs) : null
    const onAbort = () => { aborted = true; killTree() }
    if (options.signal) { if (options.signal.aborted) onAbort(); else options.signal.addEventListener?.('abort', onAbort, { once: true }) }
    const done = (exitCode, signal) => {
      if (settled) return; settled = true; if (timer !== null) clearTimeout(timer); if (progressTimer !== null) { clearInterval(progressTimer); pumpProgress(true) }; if (options.signal) options.signal.removeEventListener?.('abort', onAbort)
      if (pending.trim().length > 0) parseLine(pending)
      const stderr = Buffer.concat(stderrParts).toString('utf8')
      const structuredError = events.findLast?.(event => event.type === 'error') ?? null
      const reason = finalEvent?.reason ?? null
      let code = null
      if (spawnError !== null) code = 'spawn-failed'
      else if (aborted) code = 'aborted'
      else if (timedOut) code = 'timeout'
      else if (stdoutTruncated) code = 'output-limit'
      else if (exitCode !== 0) code = structuredError?.message ? 'dsh-error' : 'process-failed'
      else if (finalEvent === null) code = 'missing-final'
      else if (reason?.kind !== 'completed') code = 'not-completed'
      const detail = spawnError !== null ? String(spawnError.message ?? spawnError) : structuredError?.message ?? (exitCode !== 0 ? stderr.slice(-800) : code ?? '')
      resolvePromise({ ok: code === null, code, detail, runId, sessionId, exitCode, signal: signal ?? null, timedOut, aborted, truncated: { stdout: stdoutTruncated, stderr: stderrTruncated }, events, finalText: finalEvent?.text ?? '', reason, stderr })
    }
    child.on('error', (error) => { spawnError = error; done(null, null) })
    child.stdout.on('data', (chunk) => {
      if (outBytes >= maxOut) { stdoutTruncated = true; return }
      const keep = chunk.subarray(0, maxOut - outBytes); outBytes += keep.length; if (keep.length < chunk.length) stdoutTruncated = true
      stdoutParts.push(keep); pending += keep.toString('utf8')
      let idx
      while ((idx = pending.indexOf('\n')) >= 0) { const line = pending.slice(0, idx); pending = pending.slice(idx + 1); parseLine(line) }
    })
    child.stderr.on('data', (chunk) => {
      if (errBytes >= maxErr) { stderrTruncated = true; return }
      const keep = chunk.subarray(0, maxErr - errBytes); errBytes += keep.length; if (keep.length < chunk.length) stderrTruncated = true
      stderrParts.push(keep)
    })
    child.on('close', (code, signal) => done(code, signal))
  })
}

/** Build a per-attempt patch selecting the tested model without mutating DSH profiles. */
export function modelPatchText(model, options = {}) {
  const text = (value, label) => { if (typeof value !== 'string' || value.length === 0 || /[\r\n]/.test(value)) throw new HeadlessRunError('bad-model', `${label} 不合法`); return value }
  const provider = text(model?.provider, 'provider'); const name = text(model?.model, 'model')
  const lines = ['# generated per checkup attempt', '- id: agent-default-model', '  config:', `    provider: ${JSON.stringify(provider)}`, `    model: ${JSON.stringify(name)}`]
  if (typeof model?.reasoningEffort === 'string' && model.reasoningEffort.length > 0) lines.push(`    reasoningEffort: ${JSON.stringify(text(model.reasoningEffort, 'reasoningEffort'))}`)
  // The base bundle registers these tools globally. A per-attempt patch can
  // omit them for the tested model without mutating the installed profile.
  for (const id of CHECKUP_FORBIDDEN_TOOL_ROWS) lines.push(`- id: ${id}`, '  disabled: true')
  // Headless keeps the committed NDJSON stream on stdout. This passive plugin
  // adds live reasoning/text deltas on a separate file for the parent to tail.
  if (typeof options.progressFile === 'string' && options.progressFile.length > 0) {
    lines.push(
      '- insert:',
      '    - id: checkup-progress-observer',
      `      name: ${JSON.stringify(`./${CHECKUP_PROGRESS_PLUGIN}`)}`,
      '      config:',
      `        file: ${JSON.stringify(options.progressFile)}`,
    )
  }
  return `${lines.join('\n')}\n`
}
