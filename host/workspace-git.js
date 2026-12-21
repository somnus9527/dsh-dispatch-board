/**
 * Read-only git summaries for the dispatch board's workspace cards.
 *
 * Every answer is about one workspace's main directory only. Nothing here
 * writes the work tree or the index: `--no-optional-locks` keeps git from
 * refreshing the index behind the user's back, and the route accepts no path
 * from the panel, only the registered workspace list.
 *
 * A directory that is not a repository, has gone missing, or cannot be read is
 * a normal answer (`non-git` / `missing` / `error`), never a thrown error. The
 * panel treats those as a quiet degradation of the card.
 */
import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'

/** Longest one git command may run before that workspace is left quiet. */
export const WORKSPACE_GIT_TIMEOUT_MS = 8000
/** How many workspaces may be scanned at once. */
export const WORKSPACE_GIT_CONCURRENCY = 4
/** Reuse a scan briefly so mount, focus and view switches do not rescan. */
export const WORKSPACE_GIT_CACHE_MS = 2500
/** Longest commit subject kept in a card payload. */
export const WORKSPACE_GIT_SUBJECT_MAX = 240
/** Largest porcelain output accepted for one workspace. */
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024

/**
 * Run one git command against a workspace directory.
 * @param {string[]} args - git arguments (without the executable).
 * @param {object} [options] - timeout and environment overrides, for tests.
 * @returns {Promise<{ok: boolean, stdout: string, stderr: string, code: number|string|null}>}
 */
function runGit(args, options = {}) {
  return new Promise((resolve) => {
    const env = { ...process.env, ...(options.env ?? {}) }
    // A Host launched from a git hook can carry repository overrides that
    // would make `-C <workspace>` read the wrong repository.
    for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) {
      delete env[key]
    }
    env.GIT_OPTIONAL_LOCKS = '0'
    env.GIT_TERMINAL_PROMPT = '0'
    env.LC_ALL = 'C'
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      resolve(result)
    }
    try {
      execFile('git', args, {
        env,
        timeout: options.timeoutMs ?? WORKSPACE_GIT_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES,
        encoding: 'utf8',
        windowsHide: true,
      }, (error, stdout, stderr) => {
        finish({
          ok: error === null || error === undefined,
          stdout: typeof stdout === 'string' ? stdout : String(stdout ?? ''),
          stderr: typeof stderr === 'string' ? stderr : String(stderr ?? ''),
          code: error === null || error === undefined ? 0 : (error.code ?? null),
        })
      })
    } catch (error) {
      finish({ ok: false, stdout: '', stderr: String(error?.message ?? error), code: error?.code ?? null })
    }
  })
}

/** Whether git refused because the directory is not a work tree. */
function isNotGitRepository(stderr) {
  return /not a git repository|must be run in a work tree|this operation must be run in a work tree/i.test(String(stderr))
}

/**
 * Parse `git status --porcelain=v2 --branch` output into the fields a card
 * shows. A changed entry starts with `1 `, `2 `, `u ` or `? `; branch headers
 * start with `# branch.`. Pathnames are quoted by git in this (non `-z`) form,
 * so a filename containing a newline cannot be mistaken for another entry.
 * @param {string} stdout - command output.
 * @returns {{branch: string, detached: boolean, oid: string|null, changes: number}|null}
 */
export function parsePorcelainV2(stdout) {
  let sawHead = false
  let branch = ''
  let detached = false
  let oid = null
  let changes = 0
  for (const line of String(stdout ?? '').split('\n')) {
    if (line.startsWith('# branch.head ')) {
      sawHead = true
      const head = line.slice('# branch.head '.length).trim()
      if (head === '(detached)') {
        detached = true
        branch = ''
      } else {
        branch = head
      }
    } else if (line.startsWith('# branch.oid ')) {
      const value = line.slice('# branch.oid '.length).trim()
      oid = value === '(initial)' || value.length === 0 ? null : value
    } else if (line.startsWith('1 ') || line.startsWith('2 ') || line.startsWith('u ') || line.startsWith('? ')) {
      changes += 1
    }
  }
  return sawHead ? { branch, detached, oid, changes } : null
}

/**
 * Parse the NUL-separated `%h %ct %s` format used for the latest commit.
 * @param {string} stdout - `git log -1` output.
 * @returns {{hash: string, subject: string, committedAt: number}|null}
 */
export function parseCommitLog(stdout) {
  const text = String(stdout ?? '').replace(/\r?\n$/, '')
  const parts = text.split('\0')
  if (parts.length < 3) return null
  const hash = parts[0].trim()
  const seconds = Number(parts[1].trim())
  if (hash.length === 0 || !/^[0-9a-f]+$/i.test(hash)) return null
  if (!Number.isFinite(seconds) || seconds <= 0) return null
  const subject = parts.slice(2).join('\0').trim()
  return {
    hash,
    subject: subject.length > WORKSPACE_GIT_SUBJECT_MAX ? `${subject.slice(0, WORKSPACE_GIT_SUBJECT_MAX - 1)}…` : subject,
    committedAt: seconds * 1000,
  }
}

/**
 * Read the summary of one workspace's main directory.
 *
 * Returns a discriminated object:
 * - `{ state: 'git', branch, detached, changes, commit }` for a repository
 *   (`commit` is null only for a repository with no commits yet),
 * - `{ state: 'non-git' }` when the directory is not a git work tree,
 * - `{ state: 'missing' }` when the directory is gone or is not a directory,
 * - `{ state: 'error' }` for any other failure (git unavailable, timeout, …).
 * @param {string} path - workspace main directory.
 * @param {object} [options] - timeout override for tests.
 * @returns {Promise<object>}
 */
export async function readWorkspaceGitSummary(path, options = {}) {
  if (typeof path !== 'string' || path.length === 0) return { state: 'missing' }
  try {
    const info = await stat(path)
    if (!info.isDirectory()) return { state: 'non-git' }
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return { state: 'missing' }
    return { state: 'error' }
  }

  const status = await runGit(
    ['--no-optional-locks', '-C', path, 'status', '--porcelain=v2', '--branch', '--untracked-files=all'],
    options,
  )
  if (!status.ok) return isNotGitRepository(status.stderr) ? { state: 'non-git' } : { state: 'error' }
  const parsed = parsePorcelainV2(status.stdout)
  if (parsed === null) return { state: 'error' }

  let commit = null
  if (parsed.oid !== null) {
    const log = await runGit(
      ['--no-optional-locks', '-C', path, 'log', '-1', '--format=%h%x00%ct%x00%s'],
      options,
    )
    if (!log.ok) return { state: 'error' }
    commit = parseCommitLog(log.stdout)
    if (commit === null) return { state: 'error' }
  }

  return {
    state: 'git',
    branch: parsed.branch,
    detached: parsed.detached,
    changes: parsed.changes,
    commit,
  }
}

/**
 * Create the per-process reader the Host route uses.
 *
 * Scans are cached for `ttlMs` (a `fresh` read ignores the cache), duplicate
 * in-flight reads share one scan, and at most `concurrency` workspaces are
 * scanned at once. Results are keyed by workspace id; a path shared by two
 * workspace ids is scanned once.
 * @param {object} [options] - cache, scan and clock overrides for tests.
 * @returns {{read: (rows: Array<{workspaceId: string, path: string}>, opts?: {fresh?: boolean}) => Promise<Record<string, object>>, clear: () => void}}
 */
export function createWorkspaceGitReader(options = {}) {
  const ttlMs = options.ttlMs ?? WORKSPACE_GIT_CACHE_MS
  const concurrency = Math.max(1, options.concurrency ?? WORKSPACE_GIT_CONCURRENCY)
  const scan = options.scan ?? readWorkspaceGitSummary
  const now = options.now ?? Date.now
  /** path -> { at: number, promise: Promise<object> } */
  const cache = new Map()
  let active = 0
  const waiting = []

  const acquire = () => new Promise((resolve) => {
    if (active < concurrency) {
      active += 1
      resolve()
      return
    }
    waiting.push(resolve)
  })
  const release = () => {
    const next = waiting.shift()
    if (next !== undefined) {
      next()
      return
    }
    active -= 1
  }
  const limitedScan = async (path) => {
    await acquire()
    try {
      return await scan(path)
    } catch {
      return { state: 'error' }
    } finally {
      release()
    }
  }

  const summaryFor = (path, fresh) => {
    const at = now()
    const cached = cache.get(path)
    if (!fresh && cached !== undefined && at - cached.at < ttlMs) return cached.promise
    const promise = limitedScan(path)
    cache.set(path, { at, promise })
    return promise
  }

  return {
    async read(rows, readOptions = {}) {
      const list = Array.isArray(rows) ? rows : []
      const wanted = new Set()
      for (const row of list) {
        if (typeof row?.path === 'string' && row.path.length > 0) wanted.add(row.path)
      }
      // Do not keep summaries of workspaces that left the registry.
      for (const path of cache.keys()) {
        if (!wanted.has(path)) cache.delete(path)
      }
      // One scan per path per read, even for a fresh read: two workspace ids
      // that share a main directory must not start two identical scans.
      const scans = new Map()
      for (const row of list) {
        const path = typeof row?.path === 'string' ? row.path : ''
        if (path.length > 0 && !scans.has(path)) scans.set(path, summaryFor(path, readOptions.fresh === true))
      }
      await Promise.all(scans.values())
      const result = {}
      for (const row of list) {
        const id = typeof row?.workspaceId === 'string' ? row.workspaceId : ''
        const path = typeof row?.path === 'string' ? row.path : ''
        if (id.length === 0) continue
        result[id] = path.length === 0 ? { state: 'missing' } : await scans.get(path)
      }
      return result
    },
    clear() {
      cache.clear()
    },
  }
}
