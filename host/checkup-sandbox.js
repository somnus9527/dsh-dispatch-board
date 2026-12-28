/**
 * Disposable Docker sandbox for 降智测试 attempts.
 *
 * Every attempt gets its own container: non-root uid 1000, read-only rootfs,
 * --network none, all capabilities dropped, no-new-privileges, cgroup limits
 * for CPU/memory/PIDs and small tmpfs mounts for /work and /tmp. Nothing from
 * the host is bind-mounted; the only channel is `docker exec` into the baked
 * /opt/checkup/agent.cjs bridge, whose path checks keep model file tools inside
 * /work. Docker failure is reported to the caller; there is no host fallback.
 */
import { spawn as nodeSpawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { CHECKUP_SANDBOX_IMAGE, CHECKUP_DEFAULT_COMMAND_TIMEOUT_MS } from './checkup.js'

export const CHECKUP_CONTAINER_LABEL = 'dsh.checkup=1'
export const CHECKUP_ATTEMPT_LABEL = 'dsh.checkup.attempt=1'
export const CHECKUP_SANDBOX_LIMITS = Object.freeze({
  cpus: 1,
  memoryMb: 768,
  pids: 192,
  shmMb: 128,
  workBytes: 64 * 1024 * 1024,
  tmpBytes: 128 * 1024 * 1024,
})

export class SandboxError extends Error {
  constructor(code, message, detail) {
    super(message); this.name = 'SandboxError'; this.code = code; if (detail !== undefined) this.detail = detail
  }
}

function runProcess(binary, args, { input, timeoutMs = 20_000, signal, maxStdout = 32 * 1024 * 1024, maxStderr = 2 * 1024 * 1024 } = {}) {
  return new Promise((resolvePromise) => {
    let child
    try { child = nodeSpawn(binary, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }) }
    catch (error) { resolvePromise({ code: -1, stdout: '', stderr: String(error?.message ?? error), timedOut: false, aborted: false, spawnError: error }); return }
    let stdout = []; let stderr = []; let outBytes = 0; let errBytes = 0; let timedOut = false; let aborted = false; let settled = false
    const done = (value) => { if (settled) return; settled = true; clearTimeout(timer); if (signal && onAbort) signal.removeEventListener?.('abort', onAbort); resolvePromise(value) }
    const kill = () => { try { child.kill('SIGKILL') } catch {} }
    const timer = setTimeout(() => { timedOut = true; kill() }, timeoutMs)
    const onAbort = () => { aborted = true; kill() }
    if (signal) { if (signal.aborted) onAbort(); else signal.addEventListener?.('abort', onAbort, { once: true }) }
    child.stdout.on('data', (chunk) => { if (outBytes < maxStdout) { const keep = chunk.subarray(0, maxStdout - outBytes); stdout.push(keep); outBytes += keep.length } })
    child.stderr.on('data', (chunk) => { if (errBytes < maxStderr) { const keep = chunk.subarray(0, maxStderr - errBytes); stderr.push(keep); errBytes += keep.length } })
    child.on('error', (error) => done({ code: -1, stdout: '', stderr: String(error?.message ?? error), timedOut, aborted, spawnError: error }))
    child.on('close', (code, sig) => done({ code: code ?? -1, signal: sig ?? null, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8'), timedOut, aborted }))
    if (input !== undefined) { child.stdin.on('error', () => {}); child.stdin.end(input) }
    else child.stdin.end()
  })
}

export function createCheckupSandbox(options = {}) {
  const docker = options.docker ?? process.env.CHECKUP_DOCKER ?? 'docker'
  const image = options.image ?? process.env.CHECKUP_SANDBOX_IMAGE ?? CHECKUP_SANDBOX_IMAGE
  const run = options.runProcess ?? runProcess
  const log = options.log ?? (() => {})
  const active = new Map()

  async function dockerCall(args, opts = {}) {
    return run(docker, args, { maxStdout: 2 * 1024 * 1024, maxStderr: 1024 * 1024, ...opts })
  }

  /** Is the Docker daemon reachable, and is the pinned image present? */
  async function probe() {
    const version = await dockerCall(['version', '--format', '{{.Server.Version}}'], { timeoutMs: 8_000 }).catch(error => ({ code: -1, stderr: String(error?.message ?? error) }))
    if (version.code !== 0) {
      return { available: false, docker: false, image: false, error: 'docker-unavailable', detail: (version.stderr || 'Docker daemon 不可用').trim().slice(0, 500), imageTag: image }
    }
    const inspected = await dockerCall(['image', 'inspect', image, '--format', '{{.Id}}'], { timeoutMs: 10_000 })
    if (inspected.code !== 0) {
      return { available: false, docker: true, image: false, dockerVersion: version.stdout.trim(), error: 'sandbox-image-missing', detail: `缺少离线沙箱镜像 ${image}。请运行 docker build -t ${image} sandbox/checkup。`, imageTag: image }
    }
    return { available: true, docker: true, image: true, dockerVersion: version.stdout.trim(), imageId: inspected.stdout.trim(), imageTag: image }
  }

  /** Remove every leftover checkup container from an earlier Host process. */
  async function cleanupOrphans() {
    const listed = await dockerCall(['ps', '-aq', '--filter', `label=${CHECKUP_ATTEMPT_LABEL}`], { timeoutMs: 10_000 }).catch(() => null)
    if (listed === null || listed.code !== 0) return { ok: false, removed: [], detail: listed?.stderr ?? 'docker unavailable' }
    const ids = listed.stdout.split(/\s+/).filter(Boolean)
    const removed = []
    for (const id of ids) {
      const result = await dockerCall(['rm', '-f', id], { timeoutMs: 15_000 })
      if (result.code === 0) removed.push(id)
    }
    if (removed.length > 0) log(`removed ${removed.length} orphan sandbox container(s)`)
    return { ok: true, removed }
  }

  function containerArgs(runId, attemptId, imageRef) {
    const limits = CHECKUP_SANDBOX_LIMITS
    return [
      'create', '--name', `dsh-checkup-${randomUUID().slice(0, 12)}`,
      '--label', 'dsh.checkup=1', '--label', 'dsh.checkup.attempt=1',
      '--label', `dsh.checkup.run=${String(runId).replace(/[^A-Za-z0-9_.-]/g, '')}`,
      '--label', `dsh.checkup.attempt.id=${String(attemptId).replace(/[^A-Za-z0-9_.-]/g, '')}`,
      '--user', '1000:1000', '--read-only', '--network', 'none',
      '--cpus', String(limits.cpus), '--memory', `${limits.memoryMb}m`, '--memory-swap', `${limits.memoryMb}m`,
      '--pids-limit', String(limits.pids), '--shm-size', `${limits.shmMb}m`, '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      '--tmpfs', `/work:rw,nosuid,nodev,size=${limits.workBytes},uid=1000,gid=1000,mode=0700`,
      '--tmpfs', `/tmp:rw,nosuid,nodev,size=${limits.tmpBytes},uid=1000,gid=1000,mode=1777`,
      '--env', 'HOME=/tmp', '--env', 'TMPDIR=/tmp', '--env', 'LANG=C.UTF-8', '--env', 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
      imageRef, 'sleep', 'infinity',
    ]
  }

  async function open(spec = {}) {
    const runId = String(spec.runId ?? 'unknown')
    const attemptId = String(spec.attemptId ?? randomUUID())
    const imageRef = spec.imageId ?? image
    const created = await dockerCall(containerArgs(runId, attemptId, imageRef), { timeoutMs: 20_000 })
    if (created.code !== 0) throw new SandboxError('sandbox-create-failed', '无法创建隔离沙箱容器', created.stderr.trim().slice(0, 600))
    const name = created.stdout.trim()
    if (!/^[a-f0-9]{12,64}$/.test(name)) { // docker create normally prints the id; tolerate names for fake docker
      await dockerCall(['rm', '-f', name || `dsh-checkup-${attemptId}`], { timeoutMs: 10_000 }).catch(() => {})
      throw new SandboxError('sandbox-create-failed', 'Docker 没有返回容器 ID')
    }
    const started = await dockerCall(['start', name], { timeoutMs: 20_000 })
    if (started.code !== 0) {
      await dockerCall(['rm', '-f', name], { timeoutMs: 10_000 }).catch(() => {})
      throw new SandboxError('sandbox-start-failed', '隔离沙箱容器启动失败', started.stderr.trim().slice(0, 600))
    }
    const session = createSession({ name, id: name, runId, attemptId, imageId: imageRef, limits: spec.limits ?? {} })
    active.set(name, session)
    return session
  }

  function createSession(info) {
    let closed = false
    let broken = false
    let lock = Promise.resolve()
    const commandTimeoutMs = Math.max(1000, Math.min(CHECKUP_DEFAULT_COMMAND_TIMEOUT_MS, Number(info.limits.commandTimeoutMs) || CHECKUP_DEFAULT_COMMAND_TIMEOUT_MS))

    async function invoke(op, args, { timeoutMs = 15_000, signal } = {}) {
      if (closed) throw new SandboxError('sandbox-closed', '沙箱已关闭')
      if (broken) throw new SandboxError('sandbox-broken', '沙箱已失效')
      const result = await run(docker, ['exec', '-i', '--user', '1000:1000', info.name, 'node', '/opt/checkup/agent.cjs'], {
        input: JSON.stringify({ op, args }), timeoutMs, signal, maxStdout: 32 * 1024 * 1024, maxStderr: 2 * 1024 * 1024,
      })
      if (result.timedOut || result.aborted) {
        broken = true
        // A killed docker exec can leave its in-container process alive. Tear the whole container down.
        void destroy().catch(() => {})
        throw new SandboxError(result.aborted ? 'sandbox-aborted' : 'sandbox-timeout', result.aborted ? '沙箱操作已取消' : '沙箱工具执行超时', result.stderr?.slice(0, 400))
      }
      if (result.code !== 0) {
        broken = true
        void destroy().catch(() => {})
        throw new SandboxError('sandbox-exec-failed', `沙箱桥执行失败（exit ${result.code}）`, (result.stderr || result.stdout || '').slice(0, 600))
      }
      let parsed
      try { parsed = JSON.parse(result.stdout) } catch { parsed = null }
      if (parsed === null || typeof parsed !== 'object') {
        broken = true
        void destroy().catch(() => {})
        throw new SandboxError('sandbox-protocol-error', '沙箱桥返回了无法解析的结果', result.stdout.slice(0, 300))
      }
      return parsed
    }

    /** Serialize commands on one session so one attempt never races its own workspace. */
    function serial(work) {
      const next = lock.then(work, work)
      lock = next.then(() => undefined, () => undefined)
      return next
    }

    const session = {
      name: info.name, id: info.id, runId: info.runId, attemptId: info.attemptId, imageId: info.imageId,
      get closed() { return closed }, get broken() { return broken },
      ping: () => serial(() => invoke('ping', {}, { timeoutMs: 8_000 })),
      list: (args, opts) => serial(() => invoke('list', args, { timeoutMs: 12_000, ...opts })),
      read: (args, opts) => serial(() => invoke('read', args, { timeoutMs: 15_000, ...opts })),
      write: (args, opts) => serial(() => invoke('write', args, { timeoutMs: 15_000, ...opts })),
      run: (args, opts) => serial(() => invoke('run', { ...args, limit_ms: commandTimeoutMs }, { timeoutMs: commandTimeoutMs + 8_000, ...opts })),
      render: (args, opts) => serial(() => invoke('render', args, { timeoutMs: 60_000, ...opts })),
      snapshot: (opts) => serial(() => invoke('snapshot', {}, { timeoutMs: 15_000, ...opts })),
      async destroy() {
        if (closed) return
        closed = true
        active.delete(info.name)
        try { await dockerCall(['rm', '-f', info.name], { timeoutMs: 15_000 }) } catch {}
      },
      close: async () => { await session.destroy() },
    }
    return session
  }

  return { docker, image, probe, open, cleanupOrphans, active }
}
