import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  OVMEM_DEFAULT_SETTINGS, validateConnectionInput, connectionWarning, capabilityRows, normalizeText,
  parseMemoryContent, titleFromContent, isPlaceholderContent, tokenEstimate, normalizeItemRecord,
  diffSnapshots, structuralFindings, exactDuplicateGroups, findNearDuplicatePairs, textSimilarity,
  extractClaims, buildClaimPairs, buildRelationPrompt, parseRelationOutput, relationSeverity,
  valueScore, findResurrectionCandidates, evaluateGolden, extractFindUris, proposalForFinding,
  proposalApprovalCheck, transitionProposal, validateProposalPatch, scopeDirForUri, validateGoldenInput,
  validateSettingsPatch, normalizeModelRef, summarizeOfficialStats, findingFingerprint,
  isCoreOrIdentityMemory, mergeMemoryMetadata, validateProposalMetadata, buildCanonicalDraftPrompt,
  parseCanonicalDraftOutput, canonicalMetadataForFinding, validateCompileArgs,
  validateEmbeddingSettings, proposalFindingIds, sameCompileIntent,
} from '../host/ovmem.js'
import { collectSnapshotFiles, staleFindings, valueStage } from '../host/ovmem-audit.js'
import { createOvmemAdapter } from '../host/ovmem-adapter.js'
import { createOpenAiEmbeddingClient, findSemanticPairs } from '../host/ovmem-embedding.js'

function item(uri, body, extra = {}) {
  return normalizeItemRecord(uri, body, extra)
}

test('connection validation handles three deployment kinds and never embeds the key', () => {
  const secret = 'sk-test-NEVER-ECHO-123456'
  const ok = validateConnectionInput({ name: '线上 default', kind: 'self_hosted', endpoint: 'http://127.0.0.1:1933/', authMode: 'api_key', apiKey: secret, opsChannel: { mode: 'local_cli', ovBin: 'ov' } }, undefined, 100)
  assert.equal(ok.ok, true)
  assert.equal(ok.apiKey, secret)
  assert.equal(ok.connection.endpoint, 'http://127.0.0.1:1933')
  assert.equal(ok.connection.authRef, 'store:pending')
  assert.equal(JSON.stringify(ok.connection).includes(secret), false, 'key must stay out of connection records')
  assert.equal('apiKey' in ok.connection, false)

  const local = validateConnectionInput({ name: '本地', kind: 'local', endpoint: 'http://127.0.0.1:1933', authMode: 'dev' }, undefined, 100)
  assert.equal(local.ok, true)
  assert.equal(local.connection.authRef, '')
  assert.match(connectionWarning(local.connection), /dev\/ROOT/)

  const official = validateConnectionInput({ name: '官方', kind: 'official', endpoint: 'https://ov.example.com', authMode: 'official', apiKey: secret, opsChannel: { mode: 'ssh', target: 'root@host' } }, undefined, 100)
  assert.equal(official.ok, false, 'official connections cannot enable local/SSH ops')

  const officialDev = validateConnectionInput({ name: '官方', kind: 'official', endpoint: 'https://ov.example.com', authMode: 'dev' }, undefined, 100)
  assert.equal(officialDev.ok, false)

  const noKey = validateConnectionInput({ name: 'x', kind: 'self_hosted', endpoint: 'http://127.0.0.1:1933', authMode: 'api_key' }, undefined, 100)
  assert.equal(noKey.ok, false)
  const envKey = validateConnectionInput({ name: 'x', kind: 'self_hosted', endpoint: 'http://127.0.0.1:1933', authMode: 'api_key', authRef: 'env:OV_KEY' }, undefined, 100)
  assert.equal(envKey.ok, true)
  assert.equal(envKey.connection.authRef, 'env:OV_KEY')

  const badEndpoint = validateConnectionInput({ name: 'x', kind: 'local', endpoint: 'ftp://127.0.0.1', authMode: 'dev' }, undefined, 100)
  assert.equal(badEndpoint.ok, false)
  const credsInUrl = validateConnectionInput({ name: 'x', kind: 'local', endpoint: 'http://user:pass@127.0.0.1:1933', authMode: 'dev' }, undefined, 100)
  assert.equal(credsInUrl.ok, false)
  const badSsh = validateConnectionInput({ name: 'x', kind: 'self_hosted', endpoint: 'http://127.0.0.1:1933', authMode: 'api_key', apiKey: 'k', opsChannel: { mode: 'ssh', target: '-oProxyCommand=evil' } }, undefined, 100)
  assert.equal(badSsh.ok, false)
  const dockerOk = validateConnectionInput({ name: 'docker', kind: 'local', endpoint: 'http://127.0.0.1:1933', authMode: 'api_key', apiKey: 'k', opsChannel: { mode: 'docker_exec', container: 'openviking_test-1', ovBin: 'ov' } }, undefined, 100)
  assert.equal(dockerOk.ok, true)
  assert.equal(dockerOk.connection.opsChannel.container, 'openviking_test-1')
  const dockerBad = validateConnectionInput({ name: 'docker', kind: 'local', endpoint: 'http://127.0.0.1:1933', authMode: 'api_key', apiKey: 'k', opsChannel: { mode: 'docker_exec', container: 'bad;rm -rf' } }, undefined, 100)
  assert.equal(dockerBad.ok, false)
  const dockerOfficial = validateConnectionInput({ name: 'official', kind: 'official', endpoint: 'https://ov.example.com', authMode: 'official', apiKey: 'k', opsChannel: { mode: 'docker_exec', container: 'ov' } }, undefined, 100)
  assert.equal(dockerOfficial.ok, false)
})

test('compile --args validation accepts only bounded JSON objects', () => {
  assert.equal(validateCompileArgs(null).ok, true)
  assert.equal(validateCompileArgs(undefined).ok, true)
  assert.equal(validateCompileArgs({}).ok, true)
  assert.equal(validateCompileArgs({ temperature: 0, tags: ['a'] }).ok, true)
  assert.equal(validateCompileArgs([]).ok, false)
  assert.equal(validateCompileArgs('{}').ok, false)
  assert.equal(validateCompileArgs({ big: 'x'.repeat(20000) }).ok, false)
})

test('capability rows clearly downgrade unavailable official features', () => {
  const rows = capabilityRows({
    health: { healthy: true, version: 'v0.5.5', auth_mode: 'api_key' },
    ready: { ok: true }, observer: { ok: true, healthy: true, available: ['queue'] },
    stats: { status: 'unavailable', detail: '该连接不支持官方统计' },
    compileMemory: { status: 'unavailable', detail: '未配置通道' },
    snapshot: { status: 'available', detail: '官方快照接口可用（当前无提交历史）' },
    tasks: { status: 'available' }, write: { available: false, methods: [] },
  })
  const byKey = Object.fromEntries(rows.map(row => [row.key, row]))
  assert.equal(byKey.health.status, 'available')
  assert.equal(byKey.stats.status, 'unavailable')
  assert.match(byKey.compileMemory.detail, /未配置通道/)
  assert.equal(byKey.snapshot.status, 'available')
  assert.equal(byKey.write.status, 'unavailable')
})

test('memory parsing strips MEMORY_FIELDS metadata and detects placeholders and malformed metadata', () => {
  const raw = '# 偏好\n- 用户明确要求真实鼠标键盘复现。\n\n<!-- MEMORY_FIELDS\n{"user":"default","topic":"故障复现方式","memory_type":"preferences"}\n-->'
  const parsed = parseMemoryContent(raw)
  assert.equal(parsed.fields.topic, '故障复现方式')
  assert.equal(parsed.fieldsError, '')
  assert.equal(parsed.body.includes('MEMORY_FIELDS'), false)
  assert.match(parsed.body, /真实鼠标键盘/)
  assert.equal(titleFromContent('viking://user/default/memories/preferences/default/故障复现方式.md', parsed.body, parsed.fields), '故障复现方式')
  assert.equal(isPlaceholderContent('[Directory overview is not generated]'), true)
  assert.equal(isPlaceholderContent('# viking://system [Directory abstract is not ready]'), true)
  assert.equal(isPlaceholderContent('真实内容'), false)
  const broken = parseMemoryContent('<!-- MEMORY_FIELDS\n{not-json}\n-->\n正文')
  assert.match(broken.fieldsError, /解析失败/)
  assert.ok(tokenEstimate('用户明确要求真实鼠标键盘') > 0)
})

test('structural findings cover empty, placeholder, malformed metadata and read failures', () => {
  const items = [
    item('viking://user/default/memories/preferences/default/empty.md', ''),
    item('viking://user/default/memories/preferences/default/ov.md', '# 概览\n[Directory overview is not generated]'),
    { ...item('viking://user/default/memories/preferences/default/bad.md', '正文内容'), fieldsError: 'MEMORY_FIELDS 解析失败' },
    { ...item('viking://user/default/memories/preferences/default/fail.md', 'x'), readError: '读取超时' },
  ]
  const findings = structuralFindings(items, { readFailures: [{ uri: 'viking://x/read-fail.md', error: 'timeout' }] })
  const titles = findings.map(f => f.title).join('\n')
  assert.match(titles, /空内容/)
  assert.match(titles, /占位内容/)
  assert.match(titles, /元数据异常/)
  assert.match(titles, /读取失败/)
  assert.ok(findings.some(f => f.type === 'misclassified'))
})

test('structural checks surface .failed.json, duplicate URIs and additional placeholder patterns', async () => {
  const failed = item('viking://user/default/memories/entities/ai/failed.failed.json', '{"error":"parse failed"}')
  const zhPlaceholder = item('viking://user/default/memories/preferences/default/overview.md', '# 概览\n[目录摘要未生成]')
  const findings = structuralFindings([failed, zhPlaceholder], { duplicateUris: ['viking://user/default/memories/preferences/default/dup.md'] })
  assert.ok(findings.some(finding => /写入\/解析失败记录/.test(finding.title)))
  assert.ok(findings.some(finding => /占位内容/.test(finding.title)))
  assert.ok(findings.some(finding => /重复 URI/.test(finding.title)))
  const fakeAdapter = {
    listTree: async () => [
      { uri: 'viking://x/a.md', isDir: false, size: 1, modTime: null },
      { uri: 'viking://x/a.md', isDir: false, size: 1, modTime: null },
      { uri: 'viking://x/b.md', isDir: false, size: 2, modTime: null },
    ],
  }
  const collected = await collectSnapshotFiles(fakeAdapter, ['viking://x'], {})
  assert.equal(collected.files.length, 2)
  assert.deepEqual(collected.duplicates, ['viking://x/a.md'])
})

test('stale findings require explicit status or expired valid_until metadata, never age alone', () => {
  const now = Date.parse('2026-12-29T00:00:00Z')
  const staleStatus = item('viking://user/default/memories/entities/ai/status.md', '# A\ncontent body\n<!-- MEMORY_FIELDS\n{"status":"stale","topic":"A"}\n-->')
  const expired = item('viking://user/default/memories/entities/ai/until.md', '# B\ncontent body\n<!-- MEMORY_FIELDS\n{"valid_until":"2025-01-01","topic":"B"}\n-->')
  const future = item('viking://user/default/memories/entities/ai/future.md', '# C\ncontent body\n<!-- MEMORY_FIELDS\n{"valid_until":"2028-01-01","topic":"C"}\n-->')
  const oldPref = item('viking://user/default/memories/preferences/default/old.md', '# 偏好\n长期有效的内容。', { modTime: '2020-01-01T00:00:00Z' })
  const findings = staleFindings([staleStatus, expired, future, oldPref], { now })
  assert.equal(findings.length, 2)
  assert.ok(findings.some(finding => finding.evidence.a.uri.endsWith('/status.md')))
  assert.ok(findings.some(finding => finding.evidence.a.uri.endsWith('/until.md')))
  assert.equal(findings.some(finding => finding.evidence.a.uri.endsWith('/future.md')), false)
  assert.equal(findings.some(finding => finding.evidence.a.uri.endsWith('/old.md')), false, 'preferences are never stale by age')
})

test('exact and near duplicate rules find groups and pairs without merging anything', () => {
  const dup = '用户明确要求所有部署必须走本地验证流程，严禁直接连接生产数据库进行测试。\n附加说明：验证失败时保留日志。'
  const a = item('viking://user/default/memories/preferences/default/a.md', `# 部署验证\n${dup}`)
  const b = item('viking://user/default/memories/preferences/default/b.md', `# 部署验证\n${dup}`)
  const c = item('viking://user/default/memories/preferences/default/c.md', `# 部署验证\n${dup}\n另外补充一条说明，内容略有不同但仍然高度相似。`)
  const groups = exactDuplicateGroups([a, b, c])
  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].uris.sort(), [a.uri, b.uri].sort())
  const pairs = findNearDuplicatePairs([a, b, c], { threshold: 0.6 })
  assert.ok(pairs.some(pair => pair.a === a.uri || pair.a === c.uri || pair.b === c.uri || pair.a === b.uri))
  assert.ok(textSimilarity(dup, dup) > 0.99)
  assert.equal(textSimilarity('完全不同的文字内容啊啊啊', '另一个毫无关系的句子') < 0.2, true)
})

test('claim extraction ranks authority and pair builder keeps candidate snippets bounded', () => {
  const user = item('viking://user/default/memories/preferences/default/deploy.md', '# 部署区域\n- 用户明确要求使用华东机房。\n- 实测华东机房延迟为 12ms。\n- 也许未来会迁移到华北。')
  const claims = extractClaims(user)
  assert.ok(claims.length >= 2)
  const auth = claims.map(claim => claim.authority)
  assert.ok(auth.includes('user'))
  assert.ok(auth.includes('measured') || auth.includes('speculation'))
  const other = item('viking://user/default/memories/preferences/default/deploy2.md', '# 部署区域\n- 用户明确要求使用华北机房。')
  const pair = buildClaimPairs([...claims, ...extractClaims(other)], { maxPairs: 5 })
  assert.ok(pair.length >= 1)
  assert.ok(pair.length <= 5)
  assert.ok(pair.some(entry => entry.a.sentence.includes('华东') && entry.b.sentence.includes('华北')))
  const prompt = buildRelationPrompt(pair[0])
  assert.match(prompt.system, /只输出一个 JSON/)
  assert.match(prompt.system, /claim_a 相对 claim_b/)
  assert.match(prompt.user, /<claim_a>/)
  assert.match(prompt.user, /<claim_b>/)
})

test('relation output parser validates schema, confidence and allowed relations', () => {
  const good = parseRelationOutput('```json\n{"relation":"contradicts","confidence":0.92,"evidence":"华东 vs 华北"}\n```')
  assert.equal(good.ok, true)
  assert.equal(good.relation, 'contradicts')
  assert.equal(good.confidence, 0.92)
  assert.equal(parseRelationOutput('{"relation":"supersedes","confidence":1.4}').ok, false)
  assert.equal(parseRelationOutput('{"relation":"maybe","confidence":0.5}').ok, false)
  assert.equal(parseRelationOutput('not json').ok, false)
  assert.equal(parseRelationOutput('').ok, false)
  const a = { authority: 'user' }, b = { authority: 'assistant' }
  assert.equal(relationSeverity('contradicts', 0.9, a, b, 0.75), 'high')
  assert.equal(relationSeverity('contradicts', 0.8, b, b, 0.75), 'warn')
  assert.equal(relationSeverity('contradicts', 0.5, a, b, 0.75), 'info')
})

test('value scoring favours long-term user constraints and demotes chit-chat/temp states', () => {
  const now = Date.parse('2026-12-29T00:00:00Z')
  const hot = valueScore(item('viking://user/default/memories/preferences/default/pref.md', '# 偏好\n用户明确要求：禁止使用控制台注入，长期有效，必须真实复现；已验证三次。'), { now })
  const low = valueScore(item('viking://user/default/memories/events/x.md', '# 寒暄\n哈哈谢谢你好，今天临时状态，可能稍后就不用了。'), { now })
  assert.ok(hot.score > low.score)
  assert.equal(['hot', 'warm'].includes(hot.tier), true)
  assert.equal(['cold', 'archive'].includes(low.tier), true)
  const oldEvent = item('viking://user/default/memories/events/old.md', '# 旧事件\n今天完成了一次部署操作记录，当时验证通过。', { modTime: '2025-01-01T00:00:00Z' })
  const scored = valueScore(oldEvent, { now, eventColdDays: 180 })
  assert.ok(scored.factors.some(factor => factor.includes('事件超过 180 天')))
})

test('golden recall evaluation computes hit@k and MRR and never treats empty goldens as success', () => {
  const empty = evaluateGolden([], {}, 5)
  assert.equal(empty.hitAtK, null)
  assert.equal(empty.mrr, null)
  assert.equal(empty.evaluated, 0)
  const goldens = [
    { id: 'g1', query: 'q1', expectedUris: ['viking://user/default/memories/a.md'], k: 3 },
    { id: 'g2', query: 'q2', expectedUris: ['viking://user/default/memories/b.md'], k: 3 },
    { id: 'g3', query: 'q3', expectedUris: ['viking://user/default/memories/c.md'], k: 3 },
  ]
  const result = evaluateGolden(goldens, {
    g1: ['viking://user/default/memories/x.md', 'viking://user/default/memories/a.md'],
    g2: ['viking://user/default/memories/b.md'],
    g3: ['viking://user/default/memories/none.md'],
  }, 3)
  assert.equal(result.evaluated, 3)
  assert.equal(result.hits, 2)
  assert.equal(result.hitAtK, 0.6667)
  assert.equal(result.mrr, 0.5)
  assert.equal(result.rows[2].hit, false)
  const uris = extractFindUris({ result: { memories: [{ uri: 'viking://user/default/memories/a.md' }, { uri: 'viking://user/default/memories/b.md' }], resources: [{ uri: 'viking://resources/x.md' }] } })
  assert.deepEqual(uris, ['viking://user/default/memories/a.md', 'viking://user/default/memories/b.md', 'viking://resources/x.md'])
})

test('tombstones catch resurrection candidates without flagging explicit new evidence', () => {
  const tombstone = { id: 't1', uri: 'viking://user/default/memories/preferences/default/old.md', title: '部署区域', body: '用户明确要求部署区域为华东机房并且不能变更。', normHash: 'abc', archivedAt: 1000 }
  const same = item('viking://user/default/memories/preferences/default/new.md', '# 部署区域\n用户明确要求部署区域为华东机房并且不能变更。', { modTime: 2000 })
  const revoked = item('viking://user/default/memories/preferences/default/revoked.md', '# 部署区域\n用户明确要求部署区域为华东机房并且不能变更。', { modTime: 3000 })
  revoked.fields = { ...revoked.fields, source: 'new-verified' }
  const found = findResurrectionCandidates([tombstone], [same, revoked], { threshold: 0.8 })
  assert.equal(found.length, 1)
  assert.equal(found[0].item.uri, same.uri)
  const old = { ...same, mtime: 500 }
  assert.equal(findResurrectionCandidates([tombstone], [old], { threshold: 0.8 }).length, 0)
})

test('proposal risk mapping, state transitions and approval gates are deterministic', () => {
  const compile = proposalForFinding({ id: 'f1', connectionId: 'c1', type: 'dup-exact', title: '重复', evidence: { a: { uri: 'viking://user/default/memories/preferences/default/a.md', hash: 'h1' } } }, 100)
  assert.equal(compile.action, 'compile-memory')
  assert.equal(compile.risk, 'L1')
  assert.equal(compile.scope, 'viking://user/default/memories/preferences')
  assert.equal(proposalApprovalCheck(compile, {}).ok, true)
  const low = proposalForFinding({ id: 'f2', connectionId: 'c1', type: 'low-value', title: '低价值', evidence: { a: { uri: 'viking://user/default/memories/events/x.md' } } }, 100)
  assert.equal(low.action, 'archive-memory')
  assert.equal(low.risk, 'L1')
  const rewrite = proposalForFinding({ id: 'f3', connectionId: 'c1', type: 'conflict', title: '冲突', evidence: { a: { uri: 'viking://user/default/memories/preferences/default/a.md' } } }, 100)
  assert.equal(rewrite.action, 'rewrite-memory')
  assert.equal(rewrite.needsContent, true)
  assert.equal(proposalApprovalCheck(rewrite, {}).ok, false)
  const local = proposalForFinding({ id: 'f4', connectionId: 'c1', type: 'low-confidence', title: '低置信', evidence: { a: { uri: 'viking://user/default/memories/preferences/default/a.md' } } }, 100)
  assert.equal(local.action, 'mark-reviewed')
  assert.equal(local.risk, 'L0')
  assert.equal(transitionProposal('proposed', 'approve'), 'approved')
  assert.equal(transitionProposal('approved', 'execute'), 'executing')
  assert.equal(transitionProposal('executing', 'complete'), 'applied')
  assert.equal(transitionProposal('applied', 'rollback'), 'rolled_back')
  assert.throws(() => transitionProposal('rejected', 'approve'))
  assert.equal(proposalApprovalCheck({ action: 'delete-memory', risk: 'L2', status: 'proposed' }, {}).ok, false)
  assert.equal(proposalApprovalCheck({ action: 'delete-memory', risk: 'L2', status: 'proposed' }, { confirm: true }).ok, true)
  assert.equal(validateProposalPatch('compile-memory', { scope: 'viking://user/default/memories/preferences', instruction: '保守整理' }).ok, true)
  assert.equal(validateProposalPatch('compile-memory', { scope: 'viking://user/default/peers/x/memories', instruction: 'x' }).ok, false)
  assert.equal(validateProposalPatch('rewrite-memory', { targetUri: 'viking://x', content: '' }).ok, false)
  assert.equal(scopeDirForUri('viking://user/default/memories/entities/a.md'), 'viking://user/default/memories/entities')
  assert.equal(scopeDirForUri('viking://user/default/memories/preferences/default/a.md'), 'viking://user/default/memories/preferences')
})

test('compile proposals with identical scope, instruction and args share one intent and keep every finding id', () => {
  const base = (id) => proposalForFinding({ id, connectionId: 'c1', type: 'dup-near', title: '近似', evidence: { a: { uri: 'viking://user/default/memories/preferences/default/a.md', hash: `h-${id}` } } }, 100)
  const a = base('f1')
  const b = base('f2')
  assert.deepEqual(a.findingIds, ['f1'])
  assert.equal(sameCompileIntent(a, b), true)
  assert.equal(sameCompileIntent(a, { ...b, instruction: '只合并明确同义项' }), false)
  assert.equal(sameCompileIntent(a, { ...b, scope: 'viking://user/default/memories/entities' }), false)
  assert.equal(sameCompileIntent(a, { ...b, args: { limit: 1 } }), false)
  assert.equal(sameCompileIntent(a, { ...b, action: 'archive-memory' }), false)
  assert.deepEqual(proposalFindingIds({ findingId: 'x', findingIds: ['x', 'y', 'y'] }), ['x', 'y'])
  assert.deepEqual(proposalFindingIds({ findingIds: ['z'] }), ['z'])
  assert.deepEqual(proposalFindingIds({}), [])
})

test('golden/settings/model validation and official stats summary', () => {
  assert.equal(validateGoldenInput({ query: 'x', expectedUris: ['viking://a'] }, 10).ok, false)
  const golden = validateGoldenInput({ query: '部署偏好', expectedUris: 'viking://user/default/memories/a.md\nhttps://ignored', k: 3 }, 10)
  assert.equal(golden.ok, true)
  assert.deepEqual(golden.query.expectedUris, ['viking://user/default/memories/a.md'])
  assert.equal(validateSettingsPatch({ eventColdDays: 10 }).ok, false)
  assert.equal(validateSettingsPatch({ nearDupThreshold: 0.8, dailyTime: '10:00', model: null }).ok, true)
  assert.equal(validateSettingsPatch({ dailyTime: '25:00' }).ok, false)
  assert.equal(validateSettingsPatch({ monthlyDay: 0 }).ok, false)
  assert.equal(validateSettingsPatch({ monthlyTime: '25:00' }).ok, false)
  assert.equal(validateSettingsPatch({ maxConcurrentRequests: 0 }).ok, false)
  assert.equal(validateSettingsPatch({ maxTokensPerRun: -1 }).ok, false)
  assert.equal(validateSettingsPatch({ snapshotRetentionCount: 0 }).ok, false)
  assert.equal(validateSettingsPatch({ monthlyDay: 15, monthlyTime: '10:00', maxTokensPerRun: 100, maxRetries: 2, maxConcurrentRequests: 4, snapshotRetentionDays: 30, snapshotRetentionCount: 10 }).ok, true)
  assert.equal(normalizeModelRef({ provider: 'p', model: 'm', reasoningEffort: 'high' }).reasoningEffort, 'high')
  assert.equal(normalizeModelRef({ provider: '', model: 'm' }), null)
  const stats = summarizeOfficialStats({ result: { total_memories: 10, by_category: { events: 8 }, hotness_distribution: { hot: 1 }, staleness: { not_accessed_7d: 5 } } })
  assert.equal(stats.totalMemories, 10)
  assert.equal(stats.hotness.hot, 1)
  assert.equal(stats.staleness.not_accessed_7d, 5)
})

test('finding fingerprint is stable across runs and changes with evidence hash', () => {
  const base = { type: 'conflict', evidence: { a: { uri: 'u1', hash: 'h1' }, b: { uri: 'u2', hash: 'h2' } }, proposedAction: 'rewrite-memory' }
  assert.equal(findingFingerprint(base), findingFingerprint(structuredClone(base)))
  const changed = structuredClone(base); changed.evidence.a.hash = 'h3'
  assert.notEqual(findingFingerprint(base), findingFingerprint(changed))
  assert.equal(OVMEM_DEFAULT_SETTINGS.scheduleEnabled, false)
  assert.equal(OVMEM_DEFAULT_SETTINGS.autoL0, false)
  const diff = diffSnapshots([{ uri: 'a', normHash: '1', body: 'x' }, { uri: 'b', normHash: '2', body: 'y' }], [{ uri: 'a', normHash: '1', body: 'x' }, { uri: 'c', normHash: '3', body: 'z' }])
  assert.deepEqual(diff, { added: ['c'], modified: [], removed: ['b'] })
  assert.equal(normalizeText(' A  B\n\nC '), 'a b\nc')
})

test('canonical metadata merge preserves existing MEMORY_FIELDS and validates allowed keys', () => {
  const raw = '# 标题\n正文内容\n\n<!-- MEMORY_FIELDS\n{"topic":"原主题","memory_type":"entities","user":"default"}\n-->'
  const merged = mergeMemoryMetadata(raw, {
    status: 'active', last_verified: '2026-12-29', source: 'ovmem:conflict-review', confidence: 0.9,
    supersedes: 'viking://old', ignored_key: 'should-not-write',
  })
  const parsed = parseMemoryContent(merged)
  assert.equal(parsed.fields.topic, '原主题')
  assert.equal(parsed.fields.memory_type, 'entities')
  assert.equal(parsed.fields.user, 'default')
  assert.equal(parsed.fields.status, 'active')
  assert.equal(parsed.fields.last_verified, '2026-12-29')
  assert.equal(parsed.fields.source, 'ovmem:conflict-review')
  assert.equal(parsed.fields.confidence, 0.9)
  assert.equal('ignored_key' in parsed.fields, false)
  assert.match(parsed.body, /正文内容/)
  assert.equal((merged.match(/MEMORY_FIELDS/g) ?? []).length, 1, 'must not duplicate the metadata block')
  assert.equal(mergeMemoryMetadata('plain body', {}), 'plain body')
  assert.equal(validateProposalMetadata({ status: 'active', confidence: 0.8 }).ok, true)
  assert.equal(validateProposalMetadata({ unknown: 1 }).ok, false)
  assert.equal(validateProposalMetadata('bad').ok, false)
  assert.equal(validateProposalMetadata(null).ok, true)
})

test('core/identity detection escalates only strong identity or rule memories', () => {
  assert.equal(isCoreOrIdentityMemory({ uri: 'viking://user/default/memories/profile/a.md' }).core, true)
  assert.equal(isCoreOrIdentityMemory({ uri: 'viking://user/default/memories/preferences/default/identity.md' }).core, true)
  assert.equal(isCoreOrIdentityMemory({ uri: 'viking://x/a.md', title: '核心规则', body: '禁止泄露密钥' }).core, true)
  assert.equal(isCoreOrIdentityMemory({ uri: 'viking://x/a.md', title: '部署区域', body: '用户明确要求使用华东机房。' }).core, false)
  assert.equal(isCoreOrIdentityMemory({ uri: 'viking://x/a.md', title: '偏好', body: '禁止直接连接生产数据库，任何情况下都必须本地验证。' }).core, true)
  const now = Date.parse('2026-12-29T00:00:00Z')
  const normal = proposalForFinding({ id: 'f1', connectionId: 'c', type: 'conflict', confidence: 0.9, title: '冲突', evidence: { a: { uri: 'viking://user/default/memories/preferences/default/a.md', excerpt: '部署区域' } } }, now)
  assert.equal(normal.risk, 'L1')
  assert.equal(normal.metadata.status, 'active')
  assert.equal(normal.metadata.last_verified, '2026-12-29')
  assert.equal(normal.metadata.source, 'ovmem:conflict-review')
  const core = proposalForFinding({ id: 'f2', connectionId: 'c', type: 'conflict', confidence: 0.95, title: '身份规则冲突', evidence: { a: { uri: 'viking://x/a.md', excerpt: '核心规则禁止泄露配置' } } }, now)
  assert.equal(core.risk, 'L2')
  const meta = canonicalMetadataForFinding({ type: 'conflict', confidence: 0.876 }, now)
  assert.equal(meta.confidence, 0.88)
})

test('canonical draft prompt and parser keep input bounded and strip code fences', () => {
  const prompt = buildCanonicalDraftPrompt({
    finding: { type: 'conflict', title: '部署区域冲突', summary: '华东 vs 华北' },
    itemA: { uri: 'viking://user/default/memories/preferences/default/a.md', title: 'A', body: 'A'.repeat(5000) },
    itemB: { uri: 'viking://user/default/memories/preferences/default/b.md', title: 'B', body: '用户要求华北' },
  })
  assert.match(prompt.system, /canonical 草稿/)
  assert.match(prompt.system, /不得编造/)
  assert.match(prompt.user, /<item_a>/)
  assert.match(prompt.user, /<item_b>/)
  assert.ok(prompt.user.length < 9000, 'inputs must be clipped')
  assert.deepEqual(parseCanonicalDraftOutput('```markdown\n# 标题\n内容\n```'), { ok: true, content: '# 标题\n内容' })
  assert.equal(parseCanonicalDraftOutput('   ').ok, false)
  assert.equal(parseCanonicalDraftOutput('x'.repeat(200000)).ok, false)
})

test('valueStage grace window, lifecycle persistence and tier transitions', () => {
  const now = Date.parse('2026-12-29T00:00:00Z')
  const low = item('viking://user/default/memories/events/temp.md', '# 临时状态\n哈哈谢谢你好，今天临时状态，可能稍后就不用了。')
  const first = valueStage([low], { now, eventColdDays: 180, graceDays: 14, connectionId: 'c', runId: 'r1' })
  assert.equal(first.findings.length, 0, 'new candidate must not emit a finding before grace period')
  assert.equal(first.waiting, 1)
  assert.equal(first.lifecycle.length, 1)
  assert.equal(first.lifecycle[0].candidateSince, now)
  assert.equal(first.lifecycle[0].connectionId, 'c')
  assert.equal(low.value.grace.ready, false)
  const second = valueStage([low], { now: now + 15 * 86400000, eventColdDays: 180, graceDays: 14, lifecycle: first.lifecycle, connectionId: 'c', runId: 'r2' })
  assert.equal(second.findings.length, 1)
  assert.match(second.findings[0].summary, /观察 15\/14 天/)
  assert.equal(second.findings[0].evidence.lifecycle.ready, true)
  assert.equal(second.lifecycle[0].candidateSince, now)
  assert.equal(second.lifecycle[0].firstSeenAt, now)
  const transitioned = valueStage([low], {
    now: now + 20 * 86400000, eventColdDays: 180, graceDays: 14,
    lifecycle: [{ ...first.lifecycle[0], lastTier: 'warm' }], connectionId: 'c', runId: 'r3',
  })
  assert.equal(transitioned.lifecycle[0].transitions.length, 1)
  assert.equal(transitioned.lifecycle[0].transitions[0].from, 'warm')
  assert.equal(transitioned.lifecycle[0].transitions[0].to, low.value.tier)
  const recalled = valueStage([low], {
    now: now + 30 * 86400000, eventColdDays: 180, graceDays: 14,
    lifecycle: second.lifecycle, connectionId: 'c', runId: 'r4', recalledUris: ['viking://user/default/memories/events/temp.md'],
  })
  assert.equal(recalled.findings.length, 0, 'recently recalled memory restarts the observation window')
  assert.equal(recalled.lifecycle[0].candidateSince, now + 30 * 86400000)
  assert.equal(low.value.grace.recalled, true)
})

test('adapter retries idempotent reads on 429, never retries writes, and enforces connection concurrency', async () => {
  let getCalls = 0
  let postCalls = 0
  const retryFetch = async (url, init = {}) => {
    if (String(url).includes('/api/v1/content/write')) {
      postCalls += 1
      return new Response(JSON.stringify({ status: 'error', error: { code: 'SERVER_ERROR', message: 'boom' } }), { status: 500 })
    }
    getCalls += 1
    if (getCalls <= 2) return new Response(JSON.stringify({ status: 'error', error: { code: 'RATE_LIMITED', message: 'too many' } }), { status: 429 })
    return new Response(JSON.stringify({ status: 'ok', result: { ok: true } }), { status: 200 })
  }
  const retryAdapter = createOvmemAdapter({ connection: { endpoint: 'http://fake-ov.local', authMode: 'dev' }, fetchImpl: retryFetch, sleep: async () => {}, maxRetries: 2, maxConcurrent: 1, retryBaseMs: 5 })
  const ok = await retryAdapter.fetchJson('/api/v1/observer/system')
  assert.deepEqual(ok, { ok: true })
  assert.equal(getCalls, 3, 'GET should retry twice on 429')
  await assert.rejects(() => retryAdapter.writeContent('viking://x/a.md', 'content'), /boom/)
  assert.equal(postCalls, 1, 'non-idempotent write must never be retried')

  let active = 0
  let maxActive = 0
  const slowFetch = async () => {
    active += 1
    maxActive = Math.max(maxActive, active)
    await new Promise(resolve => setTimeout(resolve, 15))
    active -= 1
    return new Response(JSON.stringify({ status: 'ok', result: { ok: true } }), { status: 200 })
  }
  const concurrencyAdapter = createOvmemAdapter({ connection: { endpoint: 'http://fake-ov.local', authMode: 'dev' }, fetchImpl: slowFetch, maxConcurrent: 1 })
  await Promise.all([concurrencyAdapter.fetchJson('/a'), concurrencyAdapter.fetchJson('/b'), concurrencyAdapter.fetchJson('/c')])
  assert.equal(maxActive, 1, 'connection concurrency cap must serialize requests')
})

test('embedding settings validation, OpenAI-compatible client and semantic pair threshold', async () => {
  assert.equal(validateEmbeddingSettings({ baseUrl: 'https://api.openai.com/v1', model: 'text-embedding-3-small', dimensions: 1536, apiKeyEnv: 'OPENAI_API_KEY' }).ok, true)
  assert.equal(validateEmbeddingSettings({ baseUrl: 'ftp://bad', model: 'm' }).ok, false)
  assert.equal(validateEmbeddingSettings({ baseUrl: 'https://x/v1', model: 'm', dimensions: 0 }).ok, true)
  assert.equal(validateEmbeddingSettings({ baseUrl: 'https://x/v1', model: 'm', dimensions: 99999 }).ok, false)
  assert.equal(validateEmbeddingSettings({ baseUrl: 'https://x/v1', model: 'm', apiKeyEnv: 'bad env!' }).ok, false)
  assert.equal(validateEmbeddingSettings('bad').ok, false)
  const key = 'sk-embed-client-secret-123456'
  let calls = 0
  const fetchImpl = async (url, init = {}) => {
    calls += 1
    assert.equal(String(url), 'https://api.example/v1/embeddings')
    assert.equal(init.headers.authorization, `Bearer ${key}`)
    const body = JSON.parse(init.body)
    if (body.input[0] === 'bad') return new Response(JSON.stringify({ error: { message: `bad key ${key}` } }), { status: 401 })
    return new Response(JSON.stringify({ data: body.input.map((text, index) => ({ index, embedding: [1, 0, 0] })), usage: { total_tokens: 7 } }), { status: 200 })
  }
  const client = createOpenAiEmbeddingClient({ baseUrl: 'https://api.example/v1', model: 'm', dimensions: 3, apiKey: key, fetchImpl, sleep: async () => {} })
  const result = await client.embed(['a', 'b'])
  assert.equal(result.vectors.length, 2)
  assert.deepEqual(result.vectors[0], [1, 0, 0])
  assert.equal(result.tokens, 7)
  assert.equal(result.calls, 1)
  await assert.rejects(() => client.embed(['bad']), (error) => {
    assert.equal(error.message.includes(key), false)
    assert.match(error.message, /HTTP 401|bad key/)
    return true
  })
  const wrongDims = createOpenAiEmbeddingClient({ baseUrl: 'https://api.example/v1', model: 'm', dimensions: 2, apiKey: key, fetchImpl })
  await assert.rejects(() => wrongDims.embed(['a']), /维度/)
  const items = [{ uri: 'u1', normHash: 'h1' }, { uri: 'u2', normHash: 'h2' }, { uri: 'u3', normHash: 'h3' }, { uri: 'u4', normHash: 'h1' }]
  const vectors = new Map([['u1', [1, 0]], ['u2', [0.99, 0.1]], ['u3', [0, 1]], ['u4', [1, 0]]])
  const pairs = findSemanticPairs(items, vectors, { threshold: 0.9, maxPairs: 10 })
  assert.equal(pairs.some(pair => (pair.a === 'u1' && pair.b === 'u2') || (pair.b === 'u1' && pair.a === 'u2')), true)
  assert.equal(pairs.some(pair => (pair.a === 'u1' && pair.b === 'u4') || (pair.b === 'u1' && pair.a === 'u4')), false, 'exact same content hash skipped')
  assert.equal(pairs.some(pair => pair.a === 'u3' || pair.b === 'u3'), false)
})
