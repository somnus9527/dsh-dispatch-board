// Fake-OV Host integration for 记忆体检 (ovmem): real store/audit/exec/runner
// with an in-memory fake HTTP server, fake CLI and fake LLM. No real OV, no
// real model, no real key. Real read-only probing was done separately.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync, statSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createOvmemStore } from '../host/ovmem-store.js'
import { createOvmemEngine } from '../host/ovmem-runner.js'
import { createOvmemAdapter } from '../host/ovmem-adapter.js'

const SECRET_A = 'sk-ovmem-test-NEVER-ECHO-A-0001'
const SECRET_B = 'sk-ovmem-test-NEVER-ECHO-B-0002'
const ROOT_A = 'viking://user/default/memories'
const ROOT_B = 'viking://user/ops/memories'

function recentMtime() { return '2026-12-20T08:00:00.000Z' }
function baseFiles() {
  return new Map([
    [`${ROOT_A}/preferences/default/pref-a.md`, '# 部署验证\n用户明确要求所有部署必须走本地验证流程，严禁直接连接生产数据库进行测试。附加说明：验证失败时保留日志。'],
    [`${ROOT_A}/preferences/default/pref-b.md`, '# 部署验证\n用户明确要求所有部署必须走本地验证流程，严禁直接连接生产数据库进行测试。附加说明：验证失败时保留日志。'],
    [`${ROOT_A}/preferences/default/long.md`, '# 部署验证\n用户明确要求所有部署必须走本地验证流程，严禁直接连接生产数据库进行测试。附加说明：验证失败时保留日志。另外补充一条说明，内容略有不同但仍然高度相似。'],
    [`${ROOT_A}/preferences/default/conflict-a.md`, '# 部署区域\n- 用户明确要求使用华东机房。\n- 实测华东机房延迟为 12ms。'],
    [`${ROOT_A}/preferences/default/conflict-b.md`, '# 部署区域\n- 用户明确要求使用华北机房。'],
    [`${ROOT_A}/preferences/default/badmeta.md`, '# 元数据异常\n正文内容正常但元数据损坏。\n\n<!-- MEMORY_FIELDS\n{not-json}\n-->'],
    [`${ROOT_A}/preferences/default/placeholder.md`, '# 目录概览\n[Directory overview is not generated]'],
    [`${ROOT_A}/preferences/default/empty.md`, ''],
    [`${ROOT_A}/preferences/default/read-fail.md`, '# 读取失败条目\n这个文件在读取接口会失败。'],
    [`${ROOT_A}/preferences/default/single.md`, '# 汇报节奏\n用户明确要求每周五汇总一次进展，长期保持，禁止临时更改格式。'],
    [`${ROOT_A}/entities/ai/old.md`, '# 旧决策\n- 已决定采用旧方案。\n\n<!-- MEMORY_FIELDS\n{"topic":"旧决策","memory_type":"entities","superseded_by":"viking://user/default/memories/entities/ai/new.md"}\n-->'],
    [`${ROOT_A}/events/old.md`, '# 临时状态\n哈哈谢谢你好，今天完成了一次临时操作记录，可能稍后就不用了。'],
  ])
}

function makeWorld(options = {}) {
  const accounts = new Map()
  const addAccount = (apiKey, accountId, userId, files) => {
    accounts.set(apiKey, {
      apiKey, accountId, userId, root: `viking://user/${userId}/memories`,
      files: new Map(files ?? []), tasks: new Map(), snapshots: new Map(), commitSeq: 0, taskSeq: 0,
      calls: [], writes: [], deletes: [], findBodies: [], failReads: new Set(), mtimes: new Map(),
      behavior: 'success', version: 'v0.5.5', echoAuthError: false,
    })
  }
  addAccount(SECRET_A, 'default', 'default', baseFiles())
  addAccount(SECRET_B, 'default', 'ops', new Map([[`${ROOT_B}/preferences/default/only-b.md`, '# 账户 B 偏好\n用户明确要求只在账户 B 内使用这条偏好，不能跨账号。']]))
  const advanceTask = (account, taskId) => {
    let task = account.tasks.get(taskId)
    if (!task) return null
    if (!task.applied && task.status === 'completed') {
      task.applied = true
      const behavior = task.behavior
      const to = task.scope
      if (behavior === 'success') {
        const deleted = []
        for (const uri of [...account.files.keys()]) {
          if (!uri.startsWith(`${to}/`)) continue
          const name = uri.split('/').pop()
          if (name === 'pref-a.md' || name === 'pref-b.md') { account.files.delete(uri); deleted.push(uri) }
        }
        const merged = `${to}/merged.md`
        account.files.set(merged, '# 合并结果\n用户明确要求所有部署必须走本地验证流程，严禁直接连接生产数据库进行测试。验证失败时保留日志。')
        task.result = { adds: [merged], updates: [], deletes: deleted, errors: [], memory_type: 'preferences', trace_id: 'tr_ovmem_fake', total_adds: 1, total_updates: 0, total_deletes: deleted.length }
      } else if (behavior === 'partial') {
        task.result = { adds: [], updates: [], deletes: [], errors: ['one item failed to merge'], memory_type: 'preferences' }
      } else if (behavior === 'out-of-scope') {
        task.result = { adds: ['viking://user/default/memories/entities/elsewhere.md'], updates: [], deletes: [], errors: [], memory_type: 'preferences' }
      } else if (behavior === 'no-result') {
        task.result = null
      }
    }
    return task
  }
  const world = {
    accounts, logs: [], llmCalls: [], execCalls: [],
    fetch: async (url, init = {}) => {
      const u = new URL(String(url))
      const method = String(init.method ?? 'GET').toUpperCase()
      const headers = init.headers ?? {}
      const key = headers['X-API-Key'] ?? headers['x-api-key'] ?? ''
      const body = typeof init.body === 'string' && init.body.length > 0 ? JSON.parse(init.body) : null
      const account = accounts.get(key) ?? null
      const path = u.pathname
      const respond = (status, payload) => new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } })
      const ok = (result) => respond(200, { status: 'ok', result, error: null })
      const fail = (status, code, message) => respond(status, { status: 'error', result: null, error: { code, message } })
      if (account) account.calls.push({ method, path, query: u.search, body })
      if (path === '/health') {
        // The authenticated account is chosen by key when present; dev/no-key probes still get a shape.
        const current = account ?? { accountId: 'default', userId: 'default', version: 'v0.5.5' }
        return respond(200, { status: current.version === 'v0.5.5' ? 'ok' : 'ok', healthy: true, version: current.version, auth_mode: 'api_key', account_id: current.accountId, user_id: current.userId, role: 'user' })
      }
      if (path === '/ready') return respond(200, { status: 'ready', checks: { agfs: { status: 'ok' }, vectordb: 'ok', api_key_manager: 'ok', embedding: 'ok' } })
      if (path === '/openapi.json') {
        const paths = {
          '/api/v1/stats/memories': {}, '/api/v1/snapshot/commit': {}, '/api/v1/snapshot/log': {}, '/api/v1/snapshot/restore': {},
          '/api/v1/tasks': {}, '/api/v1/tasks/{task_id}': {}, '/api/v1/content/write': {}, '/api/v1/fs': {},
        }
        if (options.httpCompileApi === true) paths['/api/v1/compile/memory'] = { post: {} }
        if (options.noTasksApi === true) { delete paths['/api/v1/tasks']; delete paths['/api/v1/tasks/{task_id}'] }
        return ok({ paths })
      }
      if (!path.startsWith('/api/')) return fail(404, 'NOT_FOUND', 'Not Found')
      if (account === null) {
        return fail(401, 'UNAUTHENTICATED', world.echoAuthError ? `invalid api key ${key}` : 'invalid api key')
      }
      if (path === '/api/v1/compile/memory' && method === 'POST') {
        if (options.httpCompileApi !== true) return fail(404, 'NOT_FOUND', 'Not Found')
        world.lastCompile = { to: body?.to, instruction: body?.instruction, ...(body?.args !== undefined ? { args: body.args } : {}) }
        account.httpCompileCalls = account.httpCompileCalls ?? []
        account.httpCompileCalls.push({ path, body })
        const taskId = world.nextTaskId ?? 'task-http-1'
        world.nextTaskId = undefined
        const behavior = world.compileBehavior ?? 'success'
        account.tasks.set(taskId, { task_id: taskId, task_type: 'compile_memory', status: behavior === 'failed' ? 'failed' : 'completed', stage: behavior === 'failed' ? 'failed' : 'completed', scope: body?.to, behavior, result: null })
        return ok({ task_id: taskId })
      }
      if (path === '/api/v1/observer/system') {
        const unhealthy = options.observerUnhealthy === true
        return ok({
          is_healthy: !unhealthy,
          errors: unhealthy ? ['queue backlog exceeded threshold'] : [],
          components: {
            queue: { name: 'queue', is_healthy: !unhealthy, has_errors: unhealthy },
            vikingdb: { name: 'vikingdb', is_healthy: true, has_errors: false },
          },
        })
      }
      if (path === '/api/v1/stats/memories') {
        if (options.statsServerError === true) return fail(500, 'INTERNAL', 'simulated stats server error')
        if (options.statsUnavailable === true) return fail(404, 'NOT_FOUND', 'Not Found')
        return ok({ total_memories: account.files.size, by_category: { preferences: 3, entities: 1, events: 1 }, hotness_distribution: { cold: 1, warm: account.files.size - 1, hot: 0 }, staleness: { not_accessed_7d: 1, oldest_memory_age_days: 20 } })
      }
      if (path === '/api/v1/fs/ls') {
        if (u.searchParams.get('uri') === account.root) return ok([])
        return fail(404, 'NOT_FOUND', 'Not Found')
      }
      if (path === '/api/v1/fs/tree') {
        const uri = u.searchParams.get('uri') ?? ''
        if (uri !== account.root) return fail(404, 'NOT_FOUND', 'Not Found')
        const prefix = `${account.root}/`
        const entries = [...account.files.keys()].filter(file => file.startsWith(prefix)).sort().map(file => ({
          name: file.split('/').pop(), uri: file, rel_path: file.slice(prefix.length), isDir: false,
          size: Buffer.byteLength(account.files.get(file), 'utf8'), modTime: account.mtimes.get(file) ?? recentMtime(), mode: 420,
        }))
        return ok(entries)
      }
      if (path === '/api/v1/content/read') {
        const uri = u.searchParams.get('uri') ?? ''
        if (options.readDelayMs && options.readDelayMs > 0) await new Promise(resolve => setTimeout(resolve, options.readDelayMs))
        if (account.failReads.has(uri)) return fail(500, 'READ_FAILED', 'simulated read failure for test')
        if (!account.files.has(uri)) return fail(404, 'NOT_FOUND', `resource not found: ${uri}`)
        return ok(account.files.get(uri))
      }
      if (path === '/api/v1/content/write' && method === 'POST') {
        if (options.failWrite === true) return fail(500, 'WRITE_FAILED', 'simulated write failure')
        const uri = String(body?.uri ?? '')
        account.files.set(uri, String(body?.content ?? ''))
        account.writes.push({ uri, mode: body?.mode ?? 'replace', content: String(body?.content ?? '') })
        return ok({ ok: true, uri, bytes: Buffer.byteLength(String(body?.content ?? ''), 'utf8') })
      }
      if (path === '/api/v1/fs' && method === 'DELETE') {
        if (options.failDelete === true) return fail(500, 'DELETE_FAILED', 'simulated delete failure')
        const uri = u.searchParams.get('uri') ?? ''
        if (!account.files.has(uri)) return fail(404, 'NOT_FOUND', 'not found')
        account.files.delete(uri)
        account.deletes.push(uri)
        return ok({ ok: true, uri })
      }
      if (path === '/api/v1/search/find' && method === 'POST') {
        account.findBodies.push(body)
        const peerUri = 'viking://user/default/peers/other/memories/preferences/x.md'
        const preferred = [...account.files.keys()].find(file => file.endsWith('pref-a.md')) ?? [...account.files.keys()][0]
        return ok({ memories: [{ uri: preferred, score: 0.9 }, { uri: peerUri, score: 0.8 }], resources: [], skills: [], total: 2 })
      }
      if (path === '/api/v1/snapshot/log') {
        if (!u.searchParams.getAll('paths').some(uri => uri.startsWith('viking://'))) return fail(403, 'PERMISSION_DENIED', 'Snapshot log requires explicit paths')
        return ok([])
      }
      if (path === '/api/v1/snapshot/commit' && method === 'POST') {
        if (options.failSnapshotCommit === true) return fail(500, 'SNAPSHOT_FAILED', 'simulated snapshot failure')
        const id = `commit_${++account.commitSeq}`
        account.snapshots.set(id, { files: new Map(account.files), paths: body?.paths ?? [] })
        return ok({ commit_oid: id, message: body?.message ?? '' })
      }
      if (path === '/api/v1/snapshot/restore' && method === 'POST') {
        if (options.failSnapshotRestore === true) return fail(500, 'RESTORE_FAILED', 'simulated restore failure')
        const snapshot = account.snapshots.get(body?.source_commit ?? body?.sourceCommit)
        if (!snapshot) return fail(404, 'NOT_FOUND', 'snapshot not found')
        account.files = new Map(snapshot.files)
        return ok({ result: 'ok', source_commit: body?.source_commit ?? body?.sourceCommit })
      }
      if (path === '/api/v1/tasks') return options.noTasksApi === true ? fail(404, 'NOT_FOUND', 'Not Found') : ok([])
      if (path.startsWith('/api/v1/tasks/')) {
        if (options.noTasksApi === true) return fail(404, 'NOT_FOUND', 'Not Found')
        const taskId = decodeURIComponent(path.slice('/api/v1/tasks/'.length))
        const task = advanceTask(account, taskId)
        if (!task) return fail(404, 'NOT_FOUND', 'task not found')
        return ok(task)
      }
      return fail(404, 'NOT_FOUND', `unhandled fake route ${method} ${path}`)
    },
  }
  world.exec = async (command, args) => {
    world.execCalls.push({ command, args: [...args] })
    world.logs.push(`exec ${command} ${args.join(' ')}`)
    if (args.includes('health')) return { code: 0, stdout: JSON.stringify({ result: { status: 'ok', healthy: true, version: 'v0.5.5', account_id: 'default', user_id: 'default' } }), stderr: '' }
    if (args.includes('--help')) return { code: 0, stdout: 'Consolidate existing memories in place\nUsage: ov compile memory [OPTIONS]\n  --to <uri> [default: viking://~/memories]\n  --instruction <text>', stderr: '' }
    if (args.includes('task') && args.includes('status')) {
      const taskId = args[args.indexOf('status') + 1]
      for (const account of accounts.values()) {
        const task = advanceTask(account, taskId)
        if (task) return { code: 0, stdout: JSON.stringify({ status: 'ok', result: task }), stderr: '' }
      }
      return { code: 1, stdout: '', stderr: 'task not found' }
    }
    if (args.includes('compile') && args.includes('memory')) {
      const toIndex = args.indexOf('--to')
      const to = toIndex >= 0 ? args[toIndex + 1] : ''
      const instructionIndex = args.indexOf('--instruction')
      const instruction = instructionIndex >= 0 ? args[instructionIndex + 1] : ''
      const argsIndex = args.indexOf('--args')
      const parsedArgs = argsIndex >= 0 ? JSON.parse(args[argsIndex + 1]) : undefined
      world.lastCompile = { to, instruction, ...(parsedArgs !== undefined ? { args: parsedArgs } : {}) }
      const account = accounts.get(SECRET_A)
      const taskId = world.nextTaskId ?? 'task-compile-1'
      world.nextTaskId = undefined
      const behavior = world.compileBehavior ?? 'success'
      account.tasks.set(taskId, { task_id: taskId, task_type: 'compile_memory', status: behavior === 'failed' ? 'failed' : 'completed', stage: behavior === 'failed' ? 'failed' : 'completed', scope: to, behavior, result: null })
      if (world.missingTaskId === true) return { code: 0, stdout: '{}', stderr: '' }
      return { code: 0, stdout: JSON.stringify({ task_id: taskId }), stderr: '' }
    }
    return { code: 1, stdout: '', stderr: 'unknown fake cli command' }
  }
  world.llm = {
    stream(options) {
      world.llmCalls.push(options)
      return (async function* () {
        if (String(options.system ?? '').includes('canonical 草稿')) {
          const draft = world.draftContent ?? '# 部署区域\n- 统一口径：以华东机房为准。\n'
          if (world.usage) yield { type: 'usage', usage: world.usage }
          yield { type: 'text-delta', index: 0, text: draft }
          return
        }
        const text = String(options.messages?.[0]?.content?.[0]?.text ?? '')
        const sentences = [...text.matchAll(/sentence:\s*(.+)/g)].map(match => match[1])
        let result = { relation: 'contradicts', confidence: 0.92, evidence: '华东机房与华北机房不能同时作为部署区域' }
        if (sentences.length >= 2 && sentences[0].trim() === sentences[1].trim()) result = { relation: 'duplicate', confidence: 0.99, evidence: '两条句子完全一致' }
        if (options.system?.includes('无法') === true) result = { relation: 'unrelated', confidence: 0.1, evidence: 'test' }
        if (world.llmOverride) result = { ...result, ...world.llmOverride }
        yield { type: 'usage', usage: world.usage ?? { inputTokens: 100, outputTokens: 50 } }
        yield { type: 'text-delta', index: 0, text: JSON.stringify(result) }
        yield { type: 'block-start', index: 1, blockType: 'text' }
        yield { type: 'text-delta', index: 1, text: JSON.stringify(result) }
        yield { type: 'block-end', index: 1, block: { type: 'text', text: JSON.stringify(result) } }
      })()
    },
  }
  return world
}

async function makeHarness(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ovmem-engine-'))
  const dbPath = join(dir, 'ledger.db')
  const db = new DatabaseSync(dbPath)
  const store = createOvmemStore(db, join(dir, 'ovmem-artifacts'))
  const world = options.world ?? makeWorld(options.worldOptions ?? {})
  const engine = createOvmemEngine({
    store, getLlm: () => world.llm, getFetchImpl: () => world.fetch, getExecImpl: () => world.exec,
    getEmbeddingFetchImpl: () => world.embeddingFetch ?? (async () => { throw new Error('embedding fake fetch not configured') }),
    log: (message) => world.logs.push(String(message)), sleep: async () => {}, pollIntervalMs: 0, maxPollMs: 5000,
    ...(options.now ? { now: options.now } : {}),
  })
  const close = () => { try { engine.shutdown() } catch {} ; try { db.close() } catch {} ; try { rmSync(dir, { recursive: true, force: true }) } catch {} }
  t.after(close)
  return { dir, dbPath, db, store, world, engine, close }
}

async function addProbedConnection(engine, secret, overrides = {}) {
  const saved = engine.saveConnection({
    name: overrides.name ?? '测试连接', kind: 'self_hosted', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key',
    apiKey: secret, opsChannel: { mode: 'local_cli', ovBin: 'ov' }, ...overrides.extra,
  })
  const probed = await engine.probeConnection(saved.id)
  return { id: saved.id, connection: probed.connection, probe: probed.probe }
}

function accountCallsFor(h, secret, path) {
  return h.world.accounts.get(secret).calls.filter(call => call.path === path)
}

function enableAuditModel(engine, connectionId, extra = {}) {
  const current = engine.getSettings(connectionId)
  return engine.saveSettings(connectionId, { model: { provider: 'fake', model: 'audit' }, maxLlmCalls: 12, maxPairs: 12, nearDupThreshold: 0.65, conflictConfidence: 0.75, graceDays: 0, ...extra }, current.rev)
}

test('P0: probe records official capabilities, keeps key out of DB/logs/API, and survives restart', async (t) => {
  const h = await makeHarness(t)
  const saved = h.engine.saveConnection({
    name: '线上 default', kind: 'self_hosted', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key', apiKey: SECRET_A,
    opsChannel: { mode: 'local_cli', ovBin: 'ov' },
  })
  assert.equal(JSON.stringify(saved).includes(SECRET_A), false)
  assert.equal(saved.hasSecret, true)
  const probed = await h.engine.probeConnection(saved.id)
  const c = probed.connection
  assert.equal(c.probe.healthy, true)
  assert.equal(c.probe.version, 'v0.5.5')
  assert.equal(c.probe.identity, 'default/default')
  assert.equal(c.probe.stats.status, 'available')
  assert.equal(c.probe.compileMemory.status, 'available')
  assert.equal(c.probe.snapshot.status, 'available')
  assert.equal(c.probe.tasks.status, 'available')
  assert.equal(c.probe.write.available, true)
  assert.equal(c.probe.write.verified, false)
  assert.deepEqual(c.scopeRoots, [ROOT_A])
  assert.ok(accountCallsFor(h, SECRET_A, '/api/v1/snapshot/log').some(call => call.query.includes('paths=')), 'snapshot probe must pass explicit paths for USER credentials')
  const caps = Object.fromEntries(c.capabilities.map(row => [row.key, row.status]))
  assert.equal(caps.stats, 'available')
  assert.equal(caps.compileMemory, 'available')
  assert.equal(caps.snapshot, 'available')
  assert.equal(h.world.logs.join('\n').includes(SECRET_A), false, 'logs must never contain the key')
  // SQLite rows and secrets file placement.
  const tables = h.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'ovmem_%'").all().map(row => row.name)
  assert.ok(tables.includes('ovmem_connections') && tables.includes('ovmem_findings') && tables.includes('ovmem_proposals'))
  for (const table of tables) {
    const rows = h.db.prepare(`SELECT value FROM ${table}`).all().filter(row => typeof row.value === 'string')
    assert.equal(rows.some(row => row.value.includes(SECRET_A)), false, `${table} must not store the key`)
  }
  assert.equal(statSync(h.store.secretsPath).mode & 0o777, 0o600)
  assert.equal(readFileSync(h.store.secretsPath, 'utf8').includes(SECRET_A), true, 'Host-side secret file is the only key location')
  assert.equal(h.store.listConnections().some(conn => JSON.stringify(conn).includes(SECRET_A)), false)
  // Restart: same DB + same secrets/artifacts directory keeps connection and probe.
  h.engine.shutdown(); h.db.close()
  const db2 = new DatabaseSync(h.dbPath)
  const store2 = createOvmemStore(db2, join(h.dir, 'ovmem-artifacts'))
  const engine2 = createOvmemEngine({ store: store2, getLlm: () => h.world.llm, getFetchImpl: () => h.world.fetch, getExecImpl: () => h.world.exec, log: (m) => h.world.logs.push(String(m)) })
  t.after(() => { try { engine2.shutdown() } catch {} ; try { db2.close() } catch {} })
  const state = engine2.getState(saved.id)
  assert.equal(state.connection.id, saved.id)
  assert.equal(state.connection.probe.version, 'v0.5.5')
  assert.equal(state.connection.hasSecret, true)
  assert.equal(state.connection.scopeRoots[0], ROOT_A)
})

test('P0: unavailable official stats and compile are explicitly downgraded, and key is redacted from errors', async (t) => {
  const h = await makeHarness(t, { worldOptions: { statsUnavailable: true } })
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  const c = h.engine.getConnection(id)
  assert.equal(c.probe.stats.status, 'unavailable')
  assert.match(c.probe.stats.detail, /不支持官方统计/)
  // no ops channel -> compile unavailable but read-only UI stays usable
  const saved2 = h.engine.saveConnection({ name: '无运维通道', kind: 'self_hosted', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key', apiKey: SECRET_A, opsChannel: { mode: 'none' } })
  const probed2 = await h.engine.probeConnection(saved2.id)
  assert.equal(probed2.connection.probe.compileMemory.status, 'unavailable')
  assert.match(probed2.connection.probe.compileMemory.detail, /未配置/)
  // Wrong key echoes the key in the fake server error: adapter must redact everywhere.
  h.world.echoAuthError = true
  const badSecret = 'sk-bad-test-key-ECHO-9999'
  const bad = h.engine.saveConnection({ name: '坏连接', kind: 'self_hosted', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key', apiKey: badSecret })
  const badProbed = await h.engine.probeConnection(bad.id)
  const serialized = JSON.stringify(badProbed)
  assert.equal(serialized.includes(badSecret), false)
  assert.equal(h.world.logs.join('\n').includes(badSecret), false)
  assert.equal(serialized.includes('***'), true, 'error message should show a redaction marker')
  assert.equal(badProbed.probe.health.healthy, true, 'health is unauthenticated and still reported')
  assert.equal(badProbed.probe.stats.status, 'forbidden' === badProbed.probe.stats.status ? 'forbidden' : 'unavailable')
})

test('P1/P2: read-only audit produces plugin findings, official stats, value tiers and golden recall without mutating OV', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  const account = h.world.accounts.get(SECRET_A)
  account.mtimes.set(`${ROOT_A}/events/old.md`, '2025-01-01T00:00:00.000Z')
  account.failReads.add(`${ROOT_A}/preferences/default/read-fail.md`)
  enableAuditModel(h.engine, id)
  h.engine.saveGolden(id, { query: '部署区域', expectedUris: [`${ROOT_A}/preferences/default/pref-a.md`], k: 3 })
  const beforeFiles = new Map(account.files)
  const run = await h.engine.runAuditNow(id)
  assert.equal(run.status, 'done', JSON.stringify(run.errors))
  assert.equal(run.stages.length, 10)
  assert.ok(run.stages.every(stage => stage.status === 'done'))
  assert.equal(run.report.officialStats.status, 'available')
  assert.equal(run.report.officialStats.totalMemories, account.files.size)
  assert.ok(run.report.pluginEstimate.items > 0)
  assert.ok(run.report.health.redundancy.exactGroups >= 1)
  assert.ok(run.report.health.redundancy.nearPairs >= 1)
  assert.equal(run.report.health.recall.skipped, false)
  assert.equal(run.report.health.recall.hitAtK, 1)
  assert.equal(run.report.health.recall.mrr, 1)
  const state = h.engine.getState(id)
  const types = new Set(state.findings.map(finding => finding.type))
  for (const expected of ['dup-exact', 'dup-near', 'conflict', 'superseded', 'low-value', 'broken', 'misclassified']) {
    assert.ok(types.has(expected), `expected finding type ${expected}; got ${[...types].join(',')}`)
  }
  assert.ok(state.findings.some(finding => finding.type === 'conflict' && finding.severity === 'high'), 'explicit user contradiction is high severity')
  assert.ok(state.findings.every(finding => typeof finding.confidence === 'number' && finding.evidence?.a?.uri), 'each finding carries evidence & confidence')
  assert.ok(state.findings.some(finding => finding.source === 'plugin'))
  assert.equal(state.items.items.some(item => item.uri.includes('/peers/')), false, 'peer memories outside scope are not read')
  assert.equal(JSON.stringify(state).includes(`${ROOT_A}/peers/`), false)
  // Value tiers persisted on items.
  const valueItems = state.items.items.filter(item => item.value)
  assert.ok(valueItems.some(item => ['hot', 'warm'].includes(item.value.tier)))
  assert.ok(valueItems.some(item => ['cold', 'archive'].includes(item.value.tier)))
  // Golden search was scoped with target_uri and no writes happened.
  assert.ok(account.findBodies.length >= 1)
  assert.ok(account.findBodies.every(body => Array.isArray(body.target_uri) ? body.target_uri.includes(ROOT_A) : body.target_uri === ROOT_A))
  assert.deepEqual(account.writes, [])
  assert.deepEqual(account.deletes, [])
  assert.equal(account.calls.some(call => call.path === '/api/v1/content/write' || (call.path === '/api/v1/fs' && call.method === 'DELETE') || call.path === '/api/v1/snapshot/commit'), false)
  assert.deepEqual(account.files, beforeFiles, 'audit must not change OV content')
  // LLM budget and injected model route.
  assert.ok(h.world.llmCalls.length >= 1)
  assert.ok(h.world.llmCalls.length <= 12)
  assert.equal(h.world.llmCalls[0].provider, 'fake')
  assert.equal(h.world.llmCalls[0].model, 'audit')

  // Second run on the same snapshot is idempotent for findings; deleting golden makes recall explicitly skipped.
  const firstIds = state.findings.map(finding => finding.id).sort()
  h.engine.deleteGolden(id, state.golden[0].id)
  const run2 = await h.engine.runAuditNow(id)
  assert.equal(run2.status, 'done')
  assert.equal(run2.report.health.recall.skipped, true)
  assert.match(run2.report.health.recall.reason, /跳过/)
  const state2 = h.engine.getState(id)
  assert.deepEqual(state2.findings.map(finding => finding.id).sort(), firstIds)
  assert.equal(state2.findings.filter(finding => finding.status === 'open').length, state.findings.filter(finding => finding.status === 'open').length)
  assert.deepEqual(account.writes, [])
})

test('P2: accounts are isolated per connection; deleting one keeps the other intact', async (t) => {
  const h = await makeHarness(t)
  const a = await addProbedConnection(h.engine, SECRET_A, { name: 'A' })
  const b = await addProbedConnection(h.engine, SECRET_B, { name: 'B' })
  enableAuditModel(h.engine, a.id)
  enableAuditModel(h.engine, b.id)
  const runA = await h.engine.runAuditNow(a.id)
  const runB = await h.engine.runAuditNow(b.id)
  assert.equal(runA.status, 'done'); assert.equal(runB.status, 'done')
  const stateA = h.engine.getState(a.id)
  const stateB = h.engine.getState(b.id)
  assert.ok(stateA.items.items.every(item => item.uri.startsWith(ROOT_A)))
  assert.ok(stateB.items.items.every(item => item.uri.startsWith(ROOT_B)))
  assert.equal(stateA.items.items.some(item => item.uri.includes('only-b')), false)
  assert.equal(stateB.items.items.some(item => item.uri.includes('only-b')), true)
  assert.equal(stateA.findings.some(finding => finding.connectionId !== a.id), false)
  assert.equal(stateB.findings.some(finding => finding.connectionId !== b.id), false)
  assert.equal(stateA.items.items.length, 12)
  assert.equal(stateB.items.items.length, 1)
  h.engine.deleteConnection(a.id)
  const stateB2 = h.engine.getState(b.id)
  assert.equal(stateB2.findings.length, stateB.findings.length)
  assert.equal(stateB2.items.total, 1)
  assert.equal(h.engine.listConnections().some(conn => conn.id === a.id), false)
})

test('P1: cancel, single-run lock and restart recovery mark unfinished runs correctly', async (t) => {
  const h = await makeHarness(t, { worldOptions: { readDelayMs: 100 } })
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  const started = h.engine.startAudit(id)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.startAudit(id)), /已有体检或执行任务/)
  await new Promise(resolve => setTimeout(resolve, 30))
  h.engine.cancelRun(started.id)
  const cancelled = await h.engine.waitForRun(started.id)
  assert.equal(cancelled.status, 'cancelled')
  const events = h.engine.getRunEvents(started.id)
  assert.ok(events.events.some(event => event.type === 'run' && event.status === 'cancelled'))
  // Simulate a crashed Host with an active run then ready() recovery.
  const store = h.store
  store.saveRun({ id: 'run_crashed', connectionId: id, kind: 'audit', status: 'running', createdAt: Date.now(), stages: [{ name: 'snapshot', status: 'running' }], errors: [] })
  const engine2 = createOvmemEngine({ store, getLlm: () => h.world.llm, getFetchImpl: () => h.world.fetch, getExecImpl: () => h.world.exec, log: () => {} })
  t.after(() => { try { engine2.shutdown() } catch {} })
  engine2.ready()
  const recovered = store.getRun('run_crashed')
  assert.equal(recovered.status, 'interrupted')
  assert.equal(recovered.stages[0].status, 'interrupted')
  assert.match(recovered.error, /中断/)
  assert.deepEqual(h.world.accounts.get(SECRET_A).writes, [])
})

test('P1: cancelling after the snapshot stage persists no snapshot artifact or intermediate state', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  let markEmbeddingStarted
  const embeddingStarted = new Promise(resolve => { markEmbeddingStarted = resolve })
  let releaseEmbedding
  const embeddingGate = new Promise(resolve => { releaseEmbedding = resolve })
  h.world.embeddingFetch = async () => {
    markEmbeddingStarted()
    await embeddingGate
    throw new Error('fake embedding failure after cancel')
  }
  const rev = h.engine.getSettings(id).rev
  h.engine.saveSettings(id, {
    embeddingEnabled: true,
    embedding: { baseUrl: 'http://fake-embed.local/v1', model: 'fake-embed', dimensions: 4, apiKeyEnv: '' },
    embeddingApiKey: 'sk-embed-test-never-echo', embeddingMaxItems: 10,
  }, rev)
  const started = h.engine.startAudit(id)
  // Reaching the embedding stage proves the snapshot stage already finished.
  // Before deferred commit that stage had written an artifact and replaced items.
  await embeddingStarted
  assert.equal(h.store.listArtifacts(id).length, 0, 'snapshot artifact must not be written mid-run')
  assert.equal(h.store.listItems(id).length, 0, 'snapshot items must not be replaced mid-run')
  h.engine.cancelRun(started.id)
  releaseEmbedding()
  const cancelled = await h.engine.waitForRun(started.id)
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.report, null)
  assert.ok(cancelled.stages.some(stage => stage.name === 'snapshot' && stage.status === 'done'))
  assert.deepEqual(readdirSync(h.store.artifactsDir), [], 'no artifact files may remain after cancel')
  assert.equal(h.store.listArtifacts(id).length, 0)
  assert.equal(h.store.listSnapshots(id, 100).length, 0)
  assert.equal(h.store.listItems(id).length, 0)
  assert.equal(h.store.listEmbeddings(id).length, 0)
  assert.equal(h.store.listClaims(id).length, 0)
  assert.equal(h.store.listLifecycle(id).length, 0)
  assert.equal(h.store.listEvalRuns(id).length, 0)
  assert.equal(h.store.listFindings(id).length, 0)
})

test('P3: approved official compile succeeds, records task_id/errors, verifies and rolls back via official snapshot', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const run = await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const originalFiles = new Map(account.files)
  const state = h.engine.getState(id)
  const dup = state.findings.find(finding => finding.type === 'dup-exact')
  assert.ok(dup)
  const proposal = h.engine.createProposal(id, dup.id, {})
  assert.equal(proposal.action, 'compile-memory')
  assert.equal(proposal.risk, 'L1')
  assert.equal(proposal.status, 'proposed')
  assert.equal(account.writes.length + account.deletes.length, 0, 'creating a proposal must not write')
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  if (outcome.result !== 'applied') console.error('DEBUG archive outcome', JSON.stringify(outcome))
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(outcome.proposal.status, 'applied')
  assert.equal(outcome.proposal.taskId, 'task-compile-1')
  assert.equal(h.world.lastCompile.to, `${ROOT_A}/preferences`)
  assert.equal(outcome.change.result, 'applied')
  assert.equal(outcome.change.taskId, 'task-compile-1')
  assert.ok(outcome.change.after.counts.adds >= 1)
  assert.ok(outcome.change.after.errors.length === 0)
  assert.ok(outcome.change.snapshotCommit, 'official snapshot created before compile')
  assert.ok(account.snapshots.size >= 1)
  assert.equal(account.files.has(`${ROOT_A}/preferences/default/pref-a.md`), false)
  assert.equal(account.files.has(`${ROOT_A}/preferences/merged.md`), true)
  // Roll back through the official snapshot.
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.deepEqual(account.files, originalFiles)
  const after = h.engine.getState(id)
  assert.equal(after.proposals.find(item => item.id === proposal.id).status, 'rolled_back')
  assert.ok(after.changes.some(change => change.kind === 'rollback' && change.rolledBackChangeId === outcome.change.id && change.result === 'applied'))
  assert.equal(after.findings.find(item => item.id === dup.id).status, 'open')
})

test('P9: compile proposals with the same scope and instruction share one official compile and update every finding together', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const dups = h.engine.getState(id).findings.filter(finding => finding.status === 'open' && finding.proposedAction === 'compile-memory' && finding.type !== 'official-health')
  assert.ok(dups.length >= 2)
  const first = dups[0]
  const p1 = h.engine.createProposal(id, first.id, {})
  assert.equal(p1.action, 'compile-memory')
  const siblings = dups.filter(finding => finding.id !== first.id && String(finding.evidence?.a?.uri ?? '').startsWith(`${p1.scope}/`))
  assert.ok(siblings.length >= 1, 'expected another compile finding in the same scope')
  const shared = siblings[0]
  const p2 = h.engine.createProposal(id, shared.id, {})
  assert.equal(p2.id, p1.id, 'same scope + same instruction must reuse the existing compile proposal')
  const stored = h.store.getProposal(p1.id)
  assert.deepEqual(stored.findingIds, [first.id, shared.id])
  assert.equal(stored.expectedHashes[first.evidence.a.uri], first.evidence.a.hash)
  assert.equal(stored.expectedHashes[shared.evidence.a.uri], shared.evidence.a.hash)
  assert.equal(h.engine.getState(id).proposals.filter(proposal => proposal.status === 'proposed').length, 1, 'only one proposal should be pending')
  for (const finding of [first, shared]) assert.equal(h.engine.getState(id).findings.find(item => item.id === finding.id).status, 'accepted')
  const execBefore = h.world.execCalls.filter(call => call.args.includes('compile') && call.args.includes('memory') && !call.args.includes('--help')).length
  const outcome = await h.engine.approveProposal(id, p1.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  const execAfter = h.world.execCalls.filter(call => call.args.includes('compile') && call.args.includes('memory') && !call.args.includes('--help')).length
  assert.equal(execAfter - execBefore, 1, 'one approval must trigger exactly one official compile')
  assert.deepEqual(outcome.change.findingIds, [first.id, shared.id])
  let state = h.engine.getState(id)
  for (const finding of [first, shared]) {
    const current = state.findings.find(item => item.id === finding.id)
    assert.equal(current.status, 'applied')
    assert.equal(current.changeId, outcome.change.id)
  }
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  state = h.engine.getState(id)
  for (const finding of [first, shared]) assert.equal(state.findings.find(item => item.id === finding.id).status, 'open')
  assert.equal(state.proposals.find(proposal => proposal.id === p1.id).status, 'rolled_back')
})

test('P9: a finding whose proposal failed preflight returns to open and can still be rejected', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  assert.ok(dup)
  const proposal = h.engine.createProposal(id, dup.id, {})
  // The target disappears between audit and approval (for example, an earlier
  // official compile already merged it away).
  account.files.delete(dup.evidence.a.uri)
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'failed')
  assert.match(outcome.proposal.errors.join(' '), /读不到|已被删除/)
  assert.equal(outcome.proposal.status, 'failed')
  assert.equal(outcome.proposal.rollbackAvailable, false)
  assert.equal(account.writes.length + account.deletes.length, 0, 'failed preflight must not write')
  assert.equal(h.store.getFinding(dup.id).status, 'open')
  const rejected = h.engine.rejectFinding(id, dup.id, '目标已失效')
  assert.equal(rejected.status, 'rejected')
  const state = h.engine.getState(id)
  assert.equal(state.findings.find(finding => finding.id === dup.id).status, 'rejected')
  assert.equal(['open', 'accepted'].includes(state.findings.find(finding => finding.id === dup.id).status), false)
  assert.equal(state.proposals.find(item => item.id === proposal.id).status, 'failed', 'proposal history stays intact')
})

test('P9: a failed preflight returns findings to open so freshness decides what can be adopted again', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  assert.ok(dup)
  const proposal = h.engine.createProposal(id, dup.id, {})
  const target = dup.evidence.a.uri
  const original = account.files.get(target)
  account.files.delete(target)
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'failed')
  assert.equal(h.store.getFinding(dup.id).status, 'open', 'a preflight failure touches nothing, so the finding is actionable again')
  assert.equal(h.store.getProposal(proposal.id).status, 'failed', 'proposal history stays intact')
  assert.deepEqual(h.store.getProposal(proposal.id).findingIds, [], 'the failed proposal is detached from its findings')
  const stale = await h.engine.refreshFreshness(id)
  assert.equal(stale.findings[dup.id].stale, true)
  assert.equal(h.store.getFinding(dup.id).status, 'stale')
  await assert.rejects(
    () => h.engine.createFreshProposal(id, dup.id, {}),
    error => error.code === 'stale-finding',
  )
  // Once the entry is back unchanged, the same finding is fresh and can be adopted again.
  account.files.set(target, original)
  const fresh = await h.engine.refreshFreshness(id)
  assert.equal(fresh.findings[dup.id].stale, false)
  assert.equal(h.store.getFinding(dup.id).status, 'open')
  const next = await h.engine.createFreshProposal(id, dup.id, {})
  assert.notEqual(next.id, proposal.id)
  assert.equal(h.store.getFinding(dup.id).status, 'accepted')
  // An active proposal keeps ownership on later audits.
  await h.engine.runAuditNow(id)
  assert.equal(h.store.getFinding(dup.id).status, 'accepted')
  // If the entry is gone when the next audit runs, the open finding is simply dropped.
  account.files.delete(target)
  const failedAgain = await h.engine.approveProposal(id, next.id, { wait: true })
  assert.equal(failedAgain.result, 'failed')
  assert.equal(h.store.getFinding(dup.id).status, 'open')
  await h.engine.runAuditNow(id)
  assert.equal(h.store.getFinding(dup.id), undefined, 'obsolete open finding is dropped by the next audit')
})

test('P9: legacy accepted findings left by a failed preflight are reopened by the next audit', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  assert.ok(dup)
  const proposal = h.engine.createProposal(id, dup.id, {})
  const target = dup.evidence.a.uri
  const original = account.files.get(target)
  account.files.delete(target)
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'failed')
  // Old versions left the finding accepted with the failure reason attached.
  h.store.updateFinding(dup.id, { status: 'accepted', resolution: { reason: 'legacy', at: Date.now() }, proposalId: proposal.id })
  h.store.saveProposal({ ...h.store.getProposal(proposal.id), findingIds: [dup.id], findingId: dup.id })
  account.files.set(target, original)
  await h.engine.runAuditNow(id)
  const reopened = h.engine.getState(id).findings.find(finding => finding.id === dup.id)
  assert.ok(reopened)
  assert.equal(reopened.status, 'open')
  assert.equal(reopened.resolution, undefined)
})

test('P9: startup reconciliation reopens legacy accepted findings tied only to a failed preflight', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  assert.ok(dup)
  const proposal = h.engine.createProposal(id, dup.id, {})
  account.files.delete(dup.evidence.a.uri)
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'failed')
  // Simulate the older state left behind by an earlier version.
  h.store.updateFinding(dup.id, { status: 'accepted', resolution: { reason: 'legacy', at: Date.now() }, proposalId: proposal.id })
  h.store.saveProposal({ ...h.store.getProposal(proposal.id), findingIds: [dup.id], findingId: dup.id })
  const restarted = createOvmemEngine({ store: h.store, log: () => {} })
  restarted.ready()
  const reopened = h.store.getFinding(dup.id)
  assert.equal(reopened.status, 'open')
  assert.equal(reopened.resolution, undefined)
  assert.deepEqual(h.store.getProposal(proposal.id).findingIds, [], 'startup detaches the dead proposal')
  restarted.shutdown()
})

test('P9: freshness refresh moves stale findings out of pending and invalidates their proposal', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact' || finding.type === 'dup-near')
  assert.ok(dup)
  const target = dup.evidence.a.uri
  const originalTarget = account.files.get(target)
  const secondTarget = dup.evidence.b.uri
  const originalSecond = account.files.get(secondTarget)
  const before = await h.engine.refreshFreshness(id)
  assert.equal(before.findings[dup.id].stale, false)
  assert.equal(h.store.getFinding(dup.id).status, 'open')
  const checkpoint = h.engine.getState(id)
  assert.equal(checkpoint.freshnessCheck.runId, checkpoint.latestRun.id)
  assert.equal(checkpoint.freshnessCheck.finishedAt, checkpoint.latestRun.finishedAt)
  const again = await h.engine.refreshFreshness(id)
  assert.equal(again.updated, 0, 'a second check of the same results keeps the persisted status')
  const proposal = await h.engine.createFreshProposal(id, dup.id, {})
  assert.equal(proposal.expectedHashes[dup.evidence.b.uri], dup.evidence.b.hash)
  const adopted = await h.engine.refreshFreshness(id)
  assert.equal(adopted.proposals[proposal.id].stale, false)
  assert.equal(h.store.getFinding(dup.id).status, 'accepted')
  account.files.set(target, `${account.files.get(target)}\n- 体检之后又改了一次。`)
  const checked = await h.engine.refreshFreshness(id)
  assert.equal(checked.findings[dup.id].stale, true)
  assert.ok(checked.findings[dup.id].changed.includes(target))
  assert.equal(checked.proposals[proposal.id].stale, true)
  assert.equal(h.store.getFinding(dup.id).status, 'stale')
  assert.deepEqual(h.store.getFinding(dup.id).invalid.changed, [target])
  assert.equal(h.store.getProposal(proposal.id).status, 'stale')
  assert.deepEqual(h.store.getProposal(proposal.id).findingIds, [], 'the invalidated proposal is detached from findings')
  await assert.rejects(
    () => h.engine.createFreshProposal(id, dup.id, {}),
    error => error.code === 'stale-finding' && /已经过时/.test(error.message),
  )
  // The compared side counts too: restoring a but changing b still stales the finding and proposal.
  account.files.set(target, originalTarget)
  account.files.set(dup.evidence.b.uri, `${account.files.get(dup.evidence.b.uri)}\n- B 侧也变了。`)
  const secondSide = await h.engine.refreshFreshness(id)
  assert.equal(secondSide.findings[dup.id].stale, true)
  assert.ok(secondSide.findings[dup.id].changed.includes(dup.evidence.b.uri))
  assert.equal(h.store.getFinding(dup.id).status, 'stale')
  // Restoring both sides reopens the same finding without waiting for an audit.
  account.files.set(target, originalTarget)
  account.files.set(secondTarget, originalSecond)
  const restored = await h.engine.refreshFreshness(id)
  assert.equal(restored.findings[dup.id].stale, false)
  assert.equal(h.store.getFinding(dup.id).status, 'open')
  assert.equal(h.store.getFinding(dup.id).invalid, undefined)
  account.files.delete(target)
  const gone = await h.engine.refreshFreshness(id)
  assert.equal(gone.findings[dup.id].stale, true)
  assert.ok(gone.findings[dup.id].missing.includes(target))
  assert.equal(h.store.getFinding(dup.id).status, 'stale')
})

test('P9: invalidating a shared compile proposal keeps its fresh findings actionable', async (t) => {
  const h = await makeHarness(t)
  const account = h.world.accounts.get(SECRET_A)
  account.files.set(`${ROOT_A}/preferences/default/dup-c.md`, '# 第二组\n用户要求每周复盘一次，并记录结论。')
  account.files.set(`${ROOT_A}/preferences/default/dup-d.md`, '# 第二组\n用户要求每周复盘一次，并记录结论。')
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const dups = h.engine.getState(id).findings.filter(finding => finding.type === 'dup-exact')
  const refsOf = finding => [finding.evidence?.a?.uri, finding.evidence?.b?.uri].filter(Boolean)
  let first = null
  let sibling = null
  for (const candidate of dups) {
    for (const other of dups) {
      if (candidate.id === other.id) continue
      const mine = new Set(refsOf(candidate))
      if (refsOf(other).every(uri => !mine.has(uri))) { first = candidate; sibling = other }
    }
  }
  assert.ok(first && sibling, 'fixture should contain two disjoint duplicate groups')
  const shared = await h.engine.createFreshProposal(id, first.id, {})
  const second = await h.engine.createFreshProposal(id, sibling.id, {})
  assert.equal(second.id, shared.id, 'same scope + instruction shares one compile proposal')
  assert.equal(h.store.getFinding(first.id).status, 'accepted')
  assert.equal(h.store.getFinding(sibling.id).status, 'accepted')
  const target = first.evidence.a.uri
  account.files.set(target, `${account.files.get(target)}\n- 这组之后改了。`)
  const checked = await h.engine.refreshFreshness(id)
  assert.equal(checked.proposals[shared.id].stale, true)
  assert.equal(h.store.getProposal(shared.id).status, 'stale')
  assert.equal(h.store.getFinding(first.id).status, 'stale')
  assert.equal(h.store.getFinding(sibling.id).status, 'open', 'a fresh member is reopened when the shared proposal is voided')
  assert.deepEqual(h.store.getProposal(shared.id).findingIds, [], 'the invalidated proposal is detached from findings')
})

test('P5: compile local rollback without official snapshot deletes newly added files and restores originals', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const originalFiles = new Map(account.files)
  const stored = h.store.getConnection(id)
  stored.probe = { ...stored.probe, snapshot: { status: 'unavailable', detail: 'test: no official snapshot' } }
  h.store.saveConnection(stored)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  const proposal = h.engine.createProposal(id, dup.id, {})
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(outcome.change.snapshotCommit, null, 'no official snapshot should be committed in this path')
  assert.equal(account.files.has(`${ROOT_A}/preferences/merged.md`), true)
  assert.equal(account.files.has(`${ROOT_A}/preferences/default/pref-a.md`), false)
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.deepEqual(account.files, originalFiles)
  assert.equal(account.files.has(`${ROOT_A}/preferences/merged.md`), false, 'newly added compile file must be removed on local rollback')
  assert.equal(account.files.has(`${ROOT_A}/preferences/default/pref-a.md`), true)
  assert.equal(account.files.has(`${ROOT_A}/preferences/default/pref-b.md`), true)
})

test('P5: official-health and stale findings come from explicit official/metadata evidence', async (t) => {
  const h = await makeHarness(t, { worldOptions: { observerUnhealthy: true } })
  const account = h.world.accounts.get(SECRET_A)
  account.files.set(`${ROOT_A}/entities/ai/expired.md`, '# 过期条目\n- 这条记录已过期。\n\n<!-- MEMORY_FIELDS\n{"topic":"过期条目","memory_type":"entities","status":"stale"}\n-->')
  account.files.set(`${ROOT_A}/entities/ai/valid-until.md`, '# 有效期条目\n- 这条记录有效期已过。\n\n<!-- MEMORY_FIELDS\n{"topic":"有效期条目","memory_type":"entities","valid_until":"2025-01-01"}\n-->')
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const run = await h.engine.runAuditNow(id)
  assert.equal(run.status, 'done', JSON.stringify(run.errors))
  const state = h.engine.getState(id)
  const health = state.findings.filter(finding => finding.type === 'official-health')
  assert.ok(health.length >= 1)
  assert.equal(health[0].source, 'official')
  assert.equal(health[0].proposedAction, 'none')
  assert.equal(run.report.health.indexOfficial.findings >= 1, true)
  assert.equal(run.report.health.indexOfficial.observer.healthy, false)
  const stale = state.findings.filter(finding => finding.type === 'stale')
  assert.equal(stale.length, 2)
  assert.ok(stale.some(finding => finding.evidence?.a?.uri.endsWith('/expired.md') && /status=stale/.test(finding.summary)))
  assert.ok(stale.some(finding => finding.evidence?.a?.uri.endsWith('/valid-until.md') && /valid_until/.test(finding.summary)))
  assert.ok(stale.every(finding => finding.proposedAction === 'archive-memory'))
  // No age-based stale finding for ordinary old preferences/events.
  assert.equal(state.findings.some(finding => finding.type === 'stale' && !finding.evidence?.a?.uri.match(/expired\.md|valid-until\.md$/)), false)

  const h2 = await makeHarness(t, { worldOptions: { statsServerError: true } })
  const { id: id2 } = await addProbedConnection(h2.engine, SECRET_A)
  const run2 = await h2.engine.runAuditNow(id2)
  assert.equal(run2.status, 'done')
  const health2 = h2.engine.getState(id2).findings.filter(finding => finding.type === 'official-health')
  assert.ok(health2.some(finding => /官方统计读取失败/.test(finding.title)))
})

test('P3: compile partial errors, task failure, missing task_id and out-of-scope results are failures, never success', async (t) => {
  for (const mode of ['partial', 'failed', 'out-of-scope', 'no-result']) {
    const h = await makeHarness(t)
    const { id } = await addProbedConnection(h.engine, SECRET_A)
    enableAuditModel(h.engine, id)
    await h.engine.runAuditNow(id)
    h.world.compileBehavior = mode
    const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
    const proposal = h.engine.createProposal(id, dup.id, {})
    const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
    assert.equal(outcome.result, 'failed', `mode ${mode} must fail`)
    assert.equal(outcome.proposal.status, 'failed', `mode ${mode}`)
    assert.equal(outcome.change.result, 'failed')
    assert.equal(outcome.proposal.rollbackAvailable, true)
    assert.ok((outcome.proposal.errors ?? []).length > 0, `mode ${mode} surfaces errors`)
    if (mode === 'partial') assert.ok(outcome.proposal.errors.join(' ').includes('one item failed'))
    if (mode === 'out-of-scope') assert.ok(outcome.proposal.errors.join(' ').includes('范围外'))
    if (mode === 'no-result') assert.ok(outcome.proposal.errors.join(' ').includes('未找到'))
    if (mode === 'failed') assert.ok(outcome.proposal.errors.join(' ').includes('failed'))
    // A failed change that may have touched OV keeps a rollback path.
    const rolled = await h.engine.rollbackChange(id, outcome.change.id)
    assert.equal(['applied', 'failed'].includes(rolled.result), true)
  }
  // Missing task_id from CLI.
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  h.world.missingTaskId = true
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  const proposal = h.engine.createProposal(id, dup.id, {})
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'failed')
  assert.ok(outcome.proposal.errors.join(' ').includes('task_id'))
})

test('P3: rewrite requires content, executes via official write, verifies read-back, detects stale hash and rolls back', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const targetUri = `${ROOT_A}/preferences/default/conflict-a.md`
  const original = account.files.get(targetUri)
  const state = h.engine.getState(id)
  const conflict = state.findings.find(finding => finding.type === 'conflict')
  assert.ok(conflict)
  const proposal = h.engine.createProposal(id, conflict.id, {})
  assert.equal(proposal.action, 'rewrite-memory')
  assert.equal(proposal.needsContent, true)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.approveProposal(id, proposal.id, {})), /还没有内容|内容不能为空|改写/)
  assert.equal(account.writes.length, 0)
  const newContent = '# 部署区域\n- 用户明确要求使用华东机房（统一口径）。'
  h.engine.updateProposal(proposal.id, { content: newContent })
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.ok(account.files.get(targetUri).startsWith(newContent))
  assert.match(account.files.get(targetUri), /<!-- MEMORY_FIELDS[\s\S]*"status": "active"/)
  assert.equal(account.writes.length, 1)
  assert.equal(outcome.change.after.hash.length, 64)
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.equal(account.files.get(targetUri), original)
  const writesAfterRollback = account.writes.length
  // Stale target: content changes after audit -> no write at all.
  const proposal2 = h.engine.createProposal(id, conflict.id, { content: newContent })
  account.files.set(targetUri, `${original}\n- 外部又改了一次。`)
  const stale = await h.engine.approveProposal(id, proposal2.id, { wait: true })
  assert.equal(stale.result, 'failed')
  assert.match(stale.proposal.errors.join(' '), /体检之后被改过|重新体检/)
  assert.equal(account.writes.length, writesAfterRollback, 'stale execute must not write')
})

test('P3: archive/tombstone/restore round trip and explicit L0 local archive never writes OV', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const targetUri = `${ROOT_A}/entities/ai/old.md`
  const original = account.files.get(targetUri)
  const state = h.engine.getState(id)
  const superseded = state.findings.find(finding => finding.type === 'superseded')
  assert.ok(superseded)
  const proposal = h.engine.createProposal(id, superseded.id, {})
  assert.equal(proposal.action, 'archive-memory')
  assert.equal(proposal.risk, 'L1')
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(account.files.has(targetUri), false)
  const afterArchive = h.engine.getState(id)
  const tombstone = afterArchive.tombstones.find(item => item.uri === targetUri)
  assert.ok(tombstone && tombstone.rawHash && tombstone.normHash && tombstone.id)
  assert.equal(afterArchive.tombstones.length, 1)
  const restoreProposal = h.engine.createRestoreProposal(id, tombstone.id)
  assert.equal(restoreProposal.action, 'restore-archive')
  assert.equal(restoreProposal.risk, 'L1')
  const restored = await h.engine.approveProposal(id, restoreProposal.id, { wait: true })
  assert.equal(restored.result, 'applied', JSON.stringify(restored.proposal?.errors ?? restored.error))
  assert.equal(account.files.get(targetUri), original)
  assert.equal(h.engine.getState(id).tombstones.find(item => item.id === tombstone.id).restoredAt > 0, true)
  const rolledRestore = await h.engine.rollbackChange(id, restored.change.id)
  assert.equal(rolledRestore.result, 'applied', JSON.stringify(rolledRestore.errors))
  assert.equal(account.files.has(targetUri), false)

  // L0 explicit local archive: artifact + tombstone only, no OV write/delete.
  const low = h.engine.getState(id).findings.find(finding => finding.type === 'low-value')
  assert.ok(low)
  const writesBefore = account.writes.length
  const deletesBefore = account.deletes.length
  const local = h.engine.createProposal(id, low.id, { action: 'local-archive' })
  assert.equal(local.action, 'local-archive')
  assert.equal(local.risk, 'L0')
  const localOutcome = await h.engine.approveProposal(id, local.id, { wait: true })
  assert.equal(localOutcome.result, 'applied', JSON.stringify(localOutcome.proposal?.errors ?? localOutcome.error))
  assert.equal(account.writes.length, writesBefore)
  assert.equal(account.deletes.length, deletesBefore)
  assert.ok(localOutcome.change.after.tombstoneId)
  assert.ok(localOutcome.change.backupArtifactId)
  const artifacts = h.store.listArtifacts(id)
  assert.ok(artifacts.some(record => record.kind === 'archive'))
  const localRollback = await h.engine.rollbackChange(id, localOutcome.change.id)
  assert.equal(localRollback.result, 'applied', JSON.stringify(localRollback.errors))
})

test('P3: L2 delete requires explicit per-item confirm; execution is recorded and rollback restores', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const account = h.world.accounts.get(SECRET_A)
  const targetUri = `${ROOT_A}/preferences/default/single.md`
  const original = account.files.get(targetUri)
  const created = await h.engine.executor.createAndRun(id, { action: 'delete-memory', patch: { targetUri, summary: '测试 L2 删除', expectedHashes: {} }, approve: false })
  const proposal = created.proposal
  assert.equal(proposal.risk, 'L2')
  await assert.rejects(() => Promise.resolve().then(() => h.engine.approveProposal(id, proposal.id, {})), /L2/)
  assert.equal(account.files.has(targetUri), true)
  const outcome = await h.engine.approveProposal(id, proposal.id, { confirm: true, wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(account.files.has(targetUri), false)
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.equal(account.files.get(targetUri), original)
})

test('P4: scheduler starts daily/weekly runs, avoids the 03:30 backup window, catches up and updates state', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const rev = h.engine.getSettings(id).rev
  h.engine.saveSettings(id, { scheduleEnabled: true, dailyEnabled: true, dailyTime: '10:00', weeklyEnabled: true, weeklyDay: 1, weeklyTime: '10:00' }, rev)
  // Tuesday 2026-12-29 03:30 local -> skipped backup window.
  const backupTime = new Date(2026, 11, 29, 3, 30, 0)
  assert.deepEqual(h.engine.schedulerTick({ now: backupTime }).started, [])
  // Tuesday 10:05 -> daily starts once.
  const day1 = new Date(2026, 11, 29, 10, 5, 0)
  const tick1 = h.engine.schedulerTick({ now: day1 })
  assert.equal(tick1.started.length, 1)
  assert.equal(tick1.started[0].trigger, 'schedule-daily')
  const active = h.engine.getState(id).activeRun
  assert.ok(active)
  const finished = await h.engine.waitForRun(active.id)
  assert.equal(finished.status, 'done')
  assert.equal(finished.trigger, 'schedule-daily')
  // Same day again -> no duplicate.
  assert.equal(h.engine.schedulerTick({ now: new Date(2026, 11, 29, 10, 6, 0) }).started.length, 0)
  // Monday 2026-12-28? Use next Monday 2027-01-04 10:05 -> weekly takes priority.
  const monday = new Date(2027, 0, 4, 10, 5, 0)
  const weeklyTick = h.engine.schedulerTick({ now: monday })
  assert.equal(weeklyTick.started.length, 1)
  assert.equal(weeklyTick.started[0].trigger, 'schedule-weekly')
  const weeklyActive = h.engine.getState(id).activeRun
  await h.engine.waitForRun(weeklyActive.id)
  // Catch-up before 10:00 the next day when Host was offline at 10:00.
  const catchup = h.engine.schedulerTick({ now: new Date(2027, 0, 5, 9, 0, 0), catchup: true })
  assert.equal(catchup.started.length, 1)
  assert.equal(catchup.started[0].trigger, 'schedule-daily')
  const active2 = h.engine.getState(id).activeRun
  await h.engine.waitForRun(active2.id)
  // Without catchup, 09:00 before daily time does nothing.
  assert.equal(h.engine.schedulerTick({ now: new Date(2027, 0, 6, 9, 0, 0) }).started.length, 0)
  // Scheduler timer lifecycle: starts and stops with no lingering handle.
  h.engine.startScheduler({ intervalMs: 60000 })
  h.engine.stopScheduler()
})

test('P6: graceDays lifecycle waits across runs and only then emits low-value findings', async (t) => {
  let clock = Date.parse('2026-12-29T00:00:00Z')
  const h = await makeHarness(t, { now: () => clock })
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id, { graceDays: 14 })
  const oldEventUri = `${ROOT_A}/events/old.md`
  const run1 = await h.engine.runAuditNow(id)
  assert.equal(run1.status, 'done')
  const state1 = h.engine.getState(id)
  assert.equal(state1.findings.filter(finding => finding.type === 'low-value').length, 0, 'candidate must wait during grace window')
  const item1 = state1.items.items.find(item => item.uri === oldEventUri)
  assert.ok(item1 && ['cold', 'archive'].includes(item1.value?.tier))
  assert.equal(item1.value.grace.ready, false)
  assert.equal(item1.value.grace.graceDays, 14)
  assert.equal(item1.value.grace.candidateSince, clock)
  const lifecycle1 = h.store.listLifecycle(id).find(entry => entry.uri === oldEventUri)
  assert.equal(lifecycle1.candidateSince, clock)
  const firstSeen = lifecycle1.firstSeenAt

  clock += 15 * 86400000
  const run2 = await h.engine.runAuditNow(id)
  assert.equal(run2.status, 'done')
  const state2 = h.engine.getState(id)
  const lowFindings = state2.findings.filter(finding => finding.type === 'low-value')
  assert.ok(lowFindings.length > 0)
  const oldFinding = lowFindings.find(finding => finding.evidence?.a?.uri === oldEventUri)
  assert.ok(oldFinding)
  assert.match(oldFinding.summary, /观察 15\/14 天/)
  assert.equal(oldFinding.evidence.lifecycle.candidateSince, clock - 15 * 86400000)
  const item2 = state2.items.items.find(item => item.uri === oldEventUri)
  assert.equal(item2.value.grace.ready, true)
  assert.equal(item2.value.grace.candidateSince, clock - 15 * 86400000)
  const lifecycle2 = h.store.listLifecycle(id).find(entry => entry.uri === oldEventUri)
  assert.equal(lifecycle2.candidateSince, clock - 15 * 86400000, 'candidateSince must persist across runs')
  assert.equal(lifecycle2.firstSeenAt, firstSeen)
})

test('P6: canonical draft merges metadata on rewrite, core/identity rewrite requires L2, delete proposal is L2', async (t) => {
  const h = await makeHarness(t)
  const account = h.world.accounts.get(SECRET_A)
  const identityUri = `${ROOT_A}/preferences/default/identity.md`
  const identityRaw = '# 身份规则\n用户明确身份为系统管理员，核心规则禁止泄露配置。\n'
  account.files.set(identityUri, identityRaw)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const state = h.engine.getState(id)
  const conflict = state.findings.find(finding => finding.type === 'conflict')
  assert.ok(conflict)
  const proposal = h.engine.createProposal(id, conflict.id, {})
  assert.equal(proposal.action, 'rewrite-memory')
  assert.equal(proposal.risk, 'L1', 'normal deployment conflict stays L1')
  assert.equal(proposal.needsContent, true)
  assert.equal(proposal.metadata.status, 'active')
  assert.equal(proposal.metadata.source, 'ovmem:conflict-review')
  assert.equal(typeof proposal.metadata.last_verified, 'string')
  const targetUri = proposal.targetUri
  const originalTarget = account.files.get(targetUri)
  const drafted = await h.engine.generateCanonicalDraft(id, proposal.id)
  assert.equal(drafted.needsContent, false)
  assert.match(drafted.content, /统一口径：以华东机房为准/)
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  const written = account.files.get(targetUri)
  assert.match(written, /统一口径：以华东机房为准/)
  assert.match(written, /<!-- MEMORY_FIELDS/)
  assert.match(written, /"status": "active"/)
  assert.match(written, /"source": "ovmem:conflict-review"/)
  assert.match(written, /"last_verified":/)
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.equal(account.files.get(targetUri), originalTarget)

  // Core/identity memory rewrite is escalated to L2 and requires per-item confirm.
  const identityItem = h.store.getItem(id, identityUri)
  assert.ok(identityItem)
  h.store.saveFinding({
    id: 'f_core_identity', connectionId: id, runId: 'run_manual', type: 'conflict', severity: 'high', confidence: 0.95,
    title: '核心身份规则冲突', summary: 'test', proposedAction: 'rewrite-memory', source: 'plugin', status: 'open',
    evidence: { a: { uri: identityUri, excerpt: '身份规则', hash: identityItem.rawHash } }, createdAt: Date.now(), updatedAt: Date.now(),
  })
  const coreProposal = h.engine.createProposal(id, 'f_core_identity', {})
  assert.equal(coreProposal.action, 'rewrite-memory')
  assert.equal(coreProposal.risk, 'L2')
  h.engine.updateProposal(coreProposal.id, { content: '# 身份规则\n用户身份为系统管理员。' })
  await assert.rejects(() => Promise.resolve().then(() => h.engine.approveProposal(id, coreProposal.id, {})), /L2|确认|confirm/)
  const coreOutcome = await h.engine.approveProposal(id, coreProposal.id, { confirm: true, wait: true })
  assert.equal(coreOutcome.result, 'applied', JSON.stringify(coreOutcome.proposal?.errors ?? coreOutcome.error))
  assert.match(account.files.get(identityUri), /用户身份为系统管理员/)

  // Explicit delete proposal from the library is L2 and still needs per-item confirmation.
  const deleteUri = `${ROOT_A}/preferences/default/single.md`
  const originalDelete = account.files.get(deleteUri)
  const deleteItem = h.store.getItem(id, deleteUri)
  const deleteProposal = await h.engine.createDeleteProposal(id, deleteUri)
  assert.equal(deleteProposal.action, 'delete-memory')
  assert.equal(deleteProposal.risk, 'L2')
  assert.equal(deleteProposal.expectedHashes[deleteUri], deleteItem.rawHash)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.approveProposal(id, deleteProposal.id, {})), /L2|确认|confirm/)
  const deleted = await h.engine.approveProposal(id, deleteProposal.id, { confirm: true, wait: true })
  assert.equal(deleted.result, 'applied', JSON.stringify(deleted.proposal?.errors ?? deleted.error))
  assert.equal(account.files.has(deleteUri), false)
  const deleteRollback = await h.engine.rollbackChange(id, deleted.change.id)
  assert.equal(deleteRollback.result, 'applied')
  assert.equal(account.files.get(deleteUri), originalDelete)
})

test('P6: explicit autoL0MarkReviewed marks low-confidence findings reviewed without touching OV', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id, { autoL0MarkReviewed: true })
  h.world.llmOverride = { relation: 'contradicts', confidence: 0.55, evidence: 'weak evidence' }
  const account = h.world.accounts.get(SECRET_A)
  const writesBefore = account.writes.length
  const run = await h.engine.runAuditNow(id)
  assert.equal(run.status, 'done')
  const state = h.engine.getState(id)
  const lowConfidence = state.findings.filter(finding => finding.type === 'low-confidence')
  assert.ok(lowConfidence.length > 0)
  assert.ok(lowConfidence.every(finding => finding.status === 'applied'))
  const autoProposals = state.proposals.filter(proposal => proposal.action === 'mark-reviewed')
  assert.ok(autoProposals.length > 0)
  assert.ok(autoProposals.every(proposal => proposal.status === 'applied' && proposal.risk === 'L0'))
  assert.ok(state.changes.some(change => change.kind === 'mark-reviewed' && change.operator === 'auto-L0' && change.result === 'applied'))
  assert.equal(account.writes.length, writesBefore, 'auto L0 mark-reviewed never writes OV')
  assert.deepEqual(account.deletes, [])
})

test('P7: docker_exec ops channel runs argv-only docker exec and compile --args supports settings/proposal override', async (t) => {
  const h = await makeHarness(t)
  const saved = h.engine.saveConnection({
    name: 'docker-exec 测试', kind: 'self_hosted', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key', apiKey: SECRET_A,
    opsChannel: { mode: 'docker_exec', container: 'ov-local', ovBin: 'ov' },
  })
  const probed = await h.engine.probeConnection(saved.id)
  assert.equal(probed.connection.probe.compileMemory.status, 'available')
  assert.equal(probed.connection.probe.compileMemory.transport, 'cli')
  assert.ok(h.world.execCalls.some(call => call.command === 'docker' && call.args[0] === 'exec' && call.args[1] === 'ov-local' && call.args[2] === 'ov' && call.args.includes('health')))
  assert.ok(h.world.execCalls.some(call => call.command === 'docker' && call.args[0] === 'exec' && call.args[1] === 'ov-local' && call.args[2] === 'ov' && call.args.includes('--help')))
  enableAuditModel(h.engine, saved.id)
  const rev = h.engine.getSettings(saved.id).rev
  h.engine.saveSettings(saved.id, { compileArgs: { temperature: 0, limit: 3 } }, rev)
  await h.engine.runAuditNow(saved.id)
  const dup = h.engine.getState(saved.id).findings.find(finding => finding.type === 'dup-exact')
  const proposal = h.engine.createProposal(saved.id, dup.id, {})
  assert.deepEqual(proposal.args, { temperature: 0, limit: 3 })
  h.engine.updateProposal(proposal.id, { args: { limit: 5 } })
  const outcome = await h.engine.approveProposal(saved.id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.deepEqual(h.world.lastCompile.args, { limit: 5 })
  assert.ok(h.world.execCalls.some(call => call.command === 'docker' && call.args[0] === 'exec' && call.args.includes('compile') && call.args.includes('--args')))
  await assert.rejects(() => Promise.resolve().then(() => h.engine.updateProposal(proposal.id, { args: ['not-object'] })), /args|JSON|提案/)
})

test('P7: task polling falls back to official ov task status when HTTP tasks API is unavailable', async (t) => {
  const h = await makeHarness(t, { worldOptions: { noTasksApi: true } })
  const { id, connection } = await addProbedConnection(h.engine, SECRET_A)
  assert.equal(connection.probe.tasks.status, 'unavailable')
  assert.equal(connection.probe.compileMemory.status, 'available')
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const dup = h.engine.getState(id).findings.find(finding => finding.type === 'dup-exact')
  const proposal = h.engine.createProposal(id, dup.id, {})
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.ok(h.world.execCalls.some(call => call.args.includes('task') && call.args.includes('status') && call.args.includes('task-compile-1')))
  assert.equal(h.world.accounts.get(SECRET_A).files.has(`${ROOT_A}/preferences/merged.md`), true)
})

test('P7: official service connection uses discovered official HTTP compile API without local/SSH ops', async (t) => {
  const h = await makeHarness(t, { worldOptions: { httpCompileApi: true } })
  const saved = h.engine.saveConnection({
    name: '官方服务 HTTP compile', kind: 'official', endpoint: 'http://fake-ov.local:1933', authMode: 'official', apiKey: SECRET_A,
    opsChannel: { mode: 'none' },
  })
  const probed = await h.engine.probeConnection(saved.id)
  assert.equal(probed.connection.probe.compileMemory.status, 'available')
  assert.equal(probed.connection.probe.compileMemory.transport, 'http')
  assert.equal(probed.connection.probe.compileMemory.path, '/api/v1/compile/memory')
  assert.equal(h.world.execCalls.length, 0, 'official connections never run local CLI for compile probing/execution')
  enableAuditModel(h.engine, saved.id)
  await h.engine.runAuditNow(saved.id)
  const account = h.world.accounts.get(SECRET_A)
  const dup = h.engine.getState(saved.id).findings.find(finding => finding.type === 'dup-exact')
  const proposal = h.engine.createProposal(saved.id, dup.id, { args: { limit: 7 } })
  const outcome = await h.engine.approveProposal(saved.id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(outcome.proposal.taskId, 'task-http-1')
  assert.ok(account.httpCompileCalls.length >= 1)
  const call = account.httpCompileCalls.at(-1)
  assert.equal(call.body.to, `${ROOT_A}/preferences`)
  assert.match(call.body.instruction, /保守整理/)
  assert.deepEqual(call.body.args, { limit: 7 })
  assert.equal(account.files.has(`${ROOT_A}/preferences/merged.md`), true)
})

test('P7: restore-snapshot proposal snapshots pre-state, restores official snapshot, rolls back and enforces scope', async (t) => {
  const h = await makeHarness(t)
  const { id, connection } = await addProbedConnection(h.engine, SECRET_A)
  const account = h.world.accounts.get(SECRET_A)
  const adapter = createOvmemAdapter({ connection: h.store.getConnection(id), secret: SECRET_A, fetchImpl: h.world.fetch })
  const targetUri = `${ROOT_A}/preferences/default/single.md`
  const original = account.files.get(targetUri)
  const firstCommit = await adapter.snapshotCommit('v1 baseline', [ROOT_A])
  assert.match(firstCommit.commit_oid, /^commit_/)
  const modified = original + '\n已修改为 v2。'
  account.files.set(targetUri, modified)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.createRestoreSnapshotProposal(id, { sourceCommit: firstCommit.commit_oid, projectDir: 'viking://user/default/peers/x/memories' })), /范围|scopeRoots|out-of-scope/)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.createRestoreSnapshotProposal(id, { sourceCommit: 'bad commit!', projectDir: `${ROOT_A}/preferences` })), /sourceCommit|格式/)
  const proposal = h.engine.createRestoreSnapshotProposal(id, { sourceCommit: firstCommit.commit_oid, projectDir: `${ROOT_A}/preferences`, reason: 'P7 self-test' })
  assert.equal(proposal.action, 'restore-snapshot')
  assert.equal(proposal.risk, 'L1')
  assert.equal(proposal.status, 'proposed')
  const outcome = await h.engine.approveProposal(id, proposal.id, { wait: true })
  assert.equal(outcome.result, 'applied', JSON.stringify(outcome.proposal?.errors ?? outcome.error))
  assert.equal(account.files.get(targetUri), original, 'source snapshot restored')
  assert.ok(outcome.change.snapshotCommit && outcome.change.snapshotCommit !== firstCommit.commit_oid, 'pre-restore snapshot captured for rollback')
  const rolled = await h.engine.rollbackChange(id, outcome.change.id)
  assert.equal(rolled.result, 'applied', JSON.stringify(rolled.errors))
  assert.equal(account.files.get(targetUri), modified, 'rollback restores pre-restore state')
})

test('P8: daily incremental snapshot reuses unchanged items, reads only changed/new and falls back on unreliable mtime', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const account = h.world.accounts.get(SECRET_A)
  const run1 = await h.engine.runAuditNow(id)
  assert.equal(run1.status, 'done')
  assert.equal(run1.mode, 'full')
  assert.equal(run1.report.counts.items, 12)
  assert.equal(account.calls.filter(call => call.path === '/api/v1/content/read').length, 12)
  account.calls.length = 0
  const target = `${ROOT_A}/preferences/default/single.md`
  const removedUri = `${ROOT_A}/entities/ai/old.md`
  const addedUri = `${ROOT_A}/preferences/default/new.md`
  account.files.set(target, account.files.get(target) + '\n新增一行内容。')
  account.mtimes.set(target, '2026-12-28T08:00:00.000Z')
  account.files.set(addedUri, '# 新条目\n用户明确要求新增内容。')
  account.mtimes.set(addedUri, '2026-12-28T08:00:00.000Z')
  account.files.delete(removedUri)
  const run2 = await h.engine.runAuditNow(id, { full: false })
  assert.equal(run2.status, 'done', JSON.stringify(run2.errors))
  assert.equal(run2.mode, 'incremental')
  assert.equal(run2.incremental.reused, 10)
  assert.equal(run2.incremental.read, 2)
  assert.equal(account.calls.filter(call => call.path === '/api/v1/content/read').length, 2, 'unchanged items must not be read again')
  assert.deepEqual(run2.report.diff.added, [addedUri])
  assert.deepEqual(run2.report.diff.modified, [target])
  assert.deepEqual(run2.report.diff.removed, [removedUri])
  assert.equal(run2.report.counts.items, 12)
  account.calls.length = 0
  account.mtimes.set(target, 'not-a-date')
  const run3 = await h.engine.runAuditNow(id, { full: false })
  assert.equal(run3.status, 'done')
  assert.equal(run3.mode, 'full-fallback')
  assert.equal(run3.incremental.fallbackReason, 'unreliable-mtime')
  assert.equal(account.calls.filter(call => call.path === '/api/v1/content/read').length, 12, 'unreliable mtime falls back to a full read')
})

test('P8: LLM token budget stops semantic calls and reports partial results', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id, { maxTokensPerRun: 150, maxLlmCalls: 12 })
  h.world.usage = { inputTokens: 100, outputTokens: 50 }
  const run = await h.engine.runAuditNow(id)
  assert.equal(run.status, 'done')
  assert.equal(run.llm.tokenBudgetExceeded, true)
  assert.equal(run.llm.budgetExceeded, true)
  assert.ok(run.llm.tokens.total >= 150)
  assert.equal(run.llm.maxTokens, 150)
  assert.equal(h.world.llmCalls.length, 1, 'no new model stream may start after the token budget is exhausted')
  assert.equal(run.report.llm.tokenBudgetExceeded, true)
})

test('P8: snapshot history supports cross-run compare and retention cleanup of old artifacts', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const rev = h.engine.getSettings(id).rev
  h.engine.saveSettings(id, { snapshotRetentionCount: 2, snapshotRetentionDays: 30 }, rev)
  const account = h.world.accounts.get(SECRET_A)
  const run1 = await h.engine.runAuditNow(id)
  const snap1 = run1.snapshotId
  assert.ok(snap1)
  const target = `${ROOT_A}/preferences/default/single.md`
  const removedUri = `${ROOT_A}/entities/ai/old.md`
  const addedUri = `${ROOT_A}/preferences/default/new.md`
  account.files.set(target, account.files.get(target) + '\n第二轮修改。')
  account.files.set(addedUri, '# 新条目\n第二轮新增。')
  account.files.delete(removedUri)
  const run2 = await h.engine.runAuditNow(id)
  const snap2 = run2.snapshotId
  const compared = h.engine.compareSnapshots(id, snap1, snap2)
  assert.deepEqual(compared.counts, { added: 1, removed: 1, modified: 1 })
  assert.equal(compared.added[0].uri, addedUri)
  assert.equal(compared.removed[0].uri, removedUri)
  assert.equal(compared.modified[0].uri, target)
  assert.notEqual(compared.modified[0].fromHash, compared.modified[0].toHash)
  const detail = h.engine.getSnapshotDetail(id, snap2)
  assert.equal(detail.items.length, run2.report.counts.items)
  assert.ok(detail.items.some(item => item.uri === addedUri && item.raw.includes('第二轮新增')))
  const firstMeta = h.store.getSnapshot(snap1)
  const firstArtifactId = firstMeta.artifact.id
  assert.ok(h.store.readArtifact(firstArtifactId, id))
  const run3 = await h.engine.runAuditNow(id)
  assert.ok(run3.snapshotId)
  const kept = h.store.listSnapshots(id, 100)
  assert.equal(kept.length, 2)
  assert.deepEqual(kept.map(item => item.id), [run3.snapshotId, snap2])
  assert.equal(h.store.getSnapshot(snap1), undefined)
  assert.equal(h.store.getArtifactRecord(firstArtifactId), undefined, 'pruned snapshot artifact row must be removed')
  assert.throws(() => h.engine.getSnapshotDetail(id, snap1), /快照/)
  assert.equal(h.store.listSnapshots(id, 100).length, 2)
})

test('P8: monthly deep schedule fires once per month and state exposes Host timezone', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const rev = h.engine.getSettings(id).rev
  h.engine.saveSettings(id, { scheduleEnabled: true, monthlyEnabled: true, monthlyDay: 15, monthlyTime: '10:00' }, rev)
  const tick = h.engine.schedulerTick({ now: new Date(2027, 0, 15, 10, 5, 0) })
  assert.equal(tick.started.length, 1)
  assert.equal(tick.started[0].trigger, 'schedule-monthly')
  const active = h.engine.getState(id).activeRun
  const finished = await h.engine.waitForRun(active.id)
  assert.equal(finished.status, 'done')
  assert.equal(finished.trigger, 'schedule-monthly')
  assert.equal(finished.mode, 'deep')
  assert.equal(typeof h.engine.getState(id).serverTimezone, 'string')
  assert.ok(h.engine.getState(id).serverTimezone.length > 0)
  assert.equal(h.engine.schedulerTick({ now: new Date(2027, 0, 15, 10, 6, 0) }).started.length, 0)
})

test('P9: undo reopens findings/proposals and restores dismissed types; dry-run test-connection does not save', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  const state = h.engine.getState(id)
  const low = state.findings.find(finding => finding.type === 'low-value')
  assert.ok(low)
  const proposal = h.engine.createProposal(id, low.id, {})
  assert.equal(h.engine.getState(id).findings.find(finding => finding.id === low.id).status, 'accepted')
  const undone = h.engine.undoFinding(id, low.id, proposal.id)
  assert.equal(undone.status, 'open')
  assert.equal(h.store.getProposal(proposal.id).status, 'rejected')
  assert.equal(h.engine.getState(id).findings.find(finding => finding.id === low.id).status, 'open')
  // undo a proposal after it has been applied is refused
  const second = h.engine.createProposal(id, low.id, { action: 'local-archive' })
  const applied = await h.engine.approveProposal(id, second.id, { wait: true })
  assert.equal(applied.result, 'applied')
  await assert.rejects(() => Promise.resolve().then(() => h.engine.undoFinding(id, low.id, second.id)), /回滚|不能撤销|已批准/)
  // reject + undo finding
  const other = state.findings.find(finding => finding.type === 'superseded') ?? state.findings.find(finding => finding.id !== low.id && finding.status === 'open')
  assert.ok(other)
  h.engine.rejectFinding(id, other.id, '不准确')
  assert.equal(h.engine.getState(id).findings.find(finding => finding.id === other.id).status, 'rejected')
  h.engine.undoFinding(id, other.id)
  assert.equal(h.engine.getState(id).findings.find(finding => finding.id === other.id).status, 'open')
  // dismiss type + undo type restores suppression and dismissed findings
  const dismissTypeName = other.type
  const beforeDismiss = h.engine.getState(id).findings.filter(finding => finding.type === dismissTypeName && finding.status === 'open').map(finding => finding.id)
  assert.ok(beforeDismiss.includes(other.id))
  const dismissed = h.engine.dismissType(id, dismissTypeName, '忽略此类')
  assert.ok(dismissed.dismissed >= 1)
  const undoneType = h.engine.undoDismissType(id, dismissTypeName)
  assert.ok(undoneType.restored >= 1)
  for (const findingId of beforeDismiss) assert.equal(h.engine.getState(id).findings.find(finding => finding.id === findingId).status, 'open')
  assert.equal(h.store.getSuppressions(id)[dismissTypeName], undefined)

  // dry-run test-connection never stores a connection or echoes the key
  const before = h.store.listConnections().length
  const tested = await h.engine.testConnectionInput({ name: 'dry-run', kind: 'local', endpoint: 'http://fake-ov.local:1933', authMode: 'api_key', apiKey: SECRET_A, opsChannel: { mode: 'local_cli' } })
  assert.equal(tested.probe.healthy, true)
  assert.equal(tested.probe.identity, 'default/default')
  assert.ok(Array.isArray(tested.connection.capabilities))
  assert.equal(h.store.listConnections().length, before, 'dry-run must not save a new connection')
  assert.equal(JSON.stringify(tested).includes(SECRET_A), false)
  // editing an existing connection can dry-run using the stored secret without saving the edit
  const existing = h.store.getConnection(id)
  const testedExisting = await h.engine.testConnectionInput({ id, name: '改名未保存', kind: existing.kind, endpoint: existing.endpoint, authMode: existing.authMode, opsChannel: existing.opsChannel })
  assert.equal(testedExisting.probe.healthy, true)
  assert.equal(h.store.getConnection(id).name, existing.name)
})

test('P9: batch approve runs L0/L1 sequentially, reports per-item failure, and refuses any L2 proposal', async (t) => {
  const h = await makeHarness(t)
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  h.world.llmOverride = { relation: 'contradicts', confidence: 0.55, evidence: 'weak' }
  await h.engine.runAuditNow(id)
  const lowConfidence = h.engine.getState(id).findings.filter(finding => finding.type === 'low-confidence' && finding.status === 'open')
  assert.ok(lowConfidence.length >= 2)
  const p1 = h.engine.createProposal(id, lowConfidence[0].id, {})
  const p2 = h.engine.createProposal(id, lowConfidence[1].id, {})
  // one malformed proposed rewrite (needs content) should fail per-item without stopping the batch
  const badId = 'p_bad_rewrite'
  const targetItem = h.store.getItem(id, `${ROOT_A}/preferences/default/single.md`)
  h.store.saveProposal({
    id: badId, connectionId: id, findingId: null, action: 'rewrite-memory', risk: 'L1', status: 'proposed',
    targetUri: targetItem.uri, scope: '', content: '', needsContent: true, expectedHashes: {},
    summary: 'bad rewrite', proposedBy: 'test', createdAt: Date.now(), updatedAt: Date.now(), errors: [],
  })
  const result = await h.engine.batchApproveProposals(id, [p1.id, badId, p2.id], { wait: true })
  assert.equal(result.applied, 2)
  assert.equal(result.failed, 1)
  assert.equal(result.results.find(entry => entry.proposalId === p1.id).result, 'applied')
  assert.equal(result.results.find(entry => entry.proposalId === p2.id).result, 'applied')
  assert.equal(result.results.find(entry => entry.proposalId === badId).result, 'failed')
  assert.ok(result.results.find(entry => entry.proposalId === badId).errors.length > 0)
  // any L2 in the batch rejects the whole batch
  const deleteProposal = await h.engine.createDeleteProposal(id, `${ROOT_A}/preferences/default/single.md`)
  await assert.rejects(() => Promise.resolve().then(() => h.engine.batchApproveProposals(id, [deleteProposal.id], { wait: true })), /L2|批量/)
  assert.equal(h.store.getProposal(deleteProposal.id).status, 'proposed')
})

test('P9: memory library tag filter matches MEMORY_FIELDS tags case-insensitively', async (t) => {
  const h = await makeHarness(t)
  const account = h.world.accounts.get(SECRET_A)
  account.files.set(`${ROOT_A}/preferences/default/tagged.md`, '# 标签条目\n正文内容。\n\n<!-- MEMORY_FIELDS\n{"topic":"标签条目","tags":["alpha","Beta"]}\n-->')
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  await h.engine.runAuditNow(id)
  assert.equal(h.engine.listItemsPage(id, { tag: 'alpha' }).total, 1)
  assert.equal(h.engine.listItemsPage(id, { tag: 'BETA' }).total, 1)
  assert.equal(h.engine.listItemsPage(id, { tag: 'gamma' }).total, 0)
  assert.equal(h.engine.listItemsPage(id, { tag: 'alpha' }).items[0].uri, `${ROOT_A}/preferences/default/tagged.md`)
})

test('Embedding clustering is opt-in, OpenAI-compatible, cached, and degrades cleanly on failure', async (t) => {
  const h = await makeHarness(t)
  const account = h.world.accounts.get(SECRET_A)
  const semA = `${ROOT_A}/preferences/default/sem-a.md`
  const semB = `${ROOT_A}/preferences/default/sem-b.md`
  account.files.set(semA, '# 机房位置\n我们上线部署要放在杭州。')
  account.files.set(semB, '# 服务落点\n机器部署计划选杭州机房。')
  const embeddingSecret = 'sk-emb-fake-secret-NEVER-ECHO-777'
  let embedCalls = 0
  let nextIndex = 1
  const assigned = new Map()
  h.world.embeddingFetch = async (url, init = {}) => {
    embedCalls += 1
    assert.equal(String(url), 'https://emb.fake/v1/embeddings')
    assert.equal(init.headers?.authorization, `Bearer ${embeddingSecret}`)
    const body = JSON.parse(init.body)
    assert.equal(body.model, 'emb-test')
    if (body.model === 'emb-bad') return new Response(JSON.stringify({ error: { message: 'embedding upstream failed' } }), { status: 500 })
    assert.equal(body.dimensions, 64)
    const data = body.input.map((text, index) => {
      const key = String(text).includes('杭州') ? 'special' : String(text)
      let idx = assigned.get(key)
      if (idx === undefined) { idx = key === 'special' ? 0 : nextIndex++; assigned.set(key, idx) }
      const vector = Array(64).fill(0)
      vector[idx % 64] = 1
      return { object: 'embedding', index, embedding: vector }
    })
    return new Response(JSON.stringify({ data, model: 'emb-test', usage: { total_tokens: body.input.length * 10 } }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  const { id } = await addProbedConnection(h.engine, SECRET_A)
  enableAuditModel(h.engine, id)
  const runOff = await h.engine.runAuditNow(id)
  assert.equal(runOff.status, 'done')
  assert.equal(runOff.embedding.skipped, true)
  assert.equal(embedCalls, 0, 'disabled embedding must not call any embedding endpoint')
  assert.equal(h.engine.getState(id).hasEmbeddingSecret, false)

  const rev = h.engine.getSettings(id).rev
  await assert.rejects(() => Promise.resolve().then(() => h.engine.saveSettings(id, {
    embeddingEnabled: true, embedding: { baseUrl: 'https://emb.fake/v1', model: 'emb-test', dimensions: 64, apiKeyEnv: '' },
  }, h.engine.getSettings(id).rev)), /API key|bad-settings|环境变量/)
  const saved = h.engine.saveSettings(id, {
    embeddingEnabled: true,
    embedding: { baseUrl: 'https://emb.fake/v1', model: 'emb-test', dimensions: 64, apiKeyEnv: '' },
    embeddingApiKey: embeddingSecret, embeddingThreshold: 0.9, embeddingMaxItems: 600,
  }, rev)
  assert.equal(saved.embeddingEnabled, true)
  assert.equal(JSON.stringify(saved).includes(embeddingSecret), false)
  const state = h.engine.getState(id)
  assert.equal(state.hasEmbeddingSecret, true)
  assert.equal(JSON.stringify(state).includes(embeddingSecret), false)
  const runOn = await h.engine.runAuditNow(id)
  assert.equal(runOn.status, 'done', JSON.stringify(runOn.errors))
  assert.equal(runOn.embedding.skipped, false)
  assert.equal(runOn.embedding.model, 'emb-test')
  assert.equal(runOn.embedding.dimensions, 64)
  const eligibleCount = runOn.embedding.items
  assert.ok(eligibleCount >= 10)
  assert.equal(runOn.embedding.embedded, eligibleCount)
  assert.equal(runOn.embedding.cached, 0)
  assert.ok(runOn.embedding.tokens >= eligibleCount * 10)
  assert.ok(runOn.embedding.pairs >= 1)
  const semantic = h.engine.getState(id).findings.filter(finding => finding.type === 'dup-near' && finding.subtype === 'embedding')
  assert.ok(semantic.some(finding => [finding.evidence.a.uri, finding.evidence.b.uri].sort().join('|') === [semA, semB].sort().join('|')))
  assert.equal(semantic[0].evidence.embedding.model, 'emb-test')
  assert.equal(h.store.listEmbeddings(id).length, eligibleCount)
  assert.equal(embedCalls, 1)
  assert.equal(h.world.logs.join('\n').includes(embeddingSecret), false)
  assert.equal(JSON.stringify(h.engine.getState(id)).includes(embeddingSecret), false)
  const firstIds = semantic.map(finding => finding.id).sort()
  // Second run reuses cached vectors: no new embedding request, same candidate ids.
  const runCached = await h.engine.runAuditNow(id)
  assert.equal(runCached.status, 'done')
  assert.equal(runCached.embedding.embedded, 0)
  assert.equal(runCached.embedding.cached, eligibleCount)
  assert.equal(embedCalls, 1, 'unchanged content must reuse cached embeddings')
  const cachedIds = h.engine.getState(id).findings.filter(finding => finding.type === 'dup-near' && finding.subtype === 'embedding').map(finding => finding.id).sort()
  assert.deepEqual(cachedIds, firstIds)
  // Upstream failure degrades to local candidates; audit still completes with an explicit embedding error.
  const rev2 = h.engine.getSettings(id).rev
  h.engine.saveSettings(id, { embedding: { baseUrl: 'https://emb.fake/v1', model: 'emb-bad', dimensions: 64, apiKeyEnv: '' } }, rev2)
  const failed = await h.engine.runAuditNow(id)
  assert.equal(failed.status, 'done')
  assert.equal(failed.embedding.skipped, true)
  assert.match(failed.embedding.error, /HTTP 500|embedding/i)
  assert.equal(failed.embedding.error.includes(embeddingSecret), false)
  assert.ok(h.engine.getState(id).findings.some(finding => finding.type === 'dup-exact'))
})
