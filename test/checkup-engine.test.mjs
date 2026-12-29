// Fake-LLM Host integration: the real engine/store/event stream with an
// in-memory sandbox and deterministic provider streams. No network, no Docker,
// no real credentials. Real Docker coverage lives in docs/checkup-checklist.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCheckupStore } from '../host/checkup-store.js'
import { createCheckupEngine } from '../host/checkup-runner.js'
import { defaultCheckupQuestions, CHECKUP_PELICAN_PROMPT } from '../host/checkup.js'

const PELICAN_HTML = '<!DOCTYPE html><html><head><style>@keyframes roll{from{transform:rotate(0)}to{transform:rotate(360deg)}} .wheel{animation:roll 1s linear infinite}</style></head><body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle class="wheel" cx="50" cy="50" r="20" fill="red"/></svg><script>document.documentElement.dataset.ready="1"</script></body></html>'

class FakeSession {
  constructor(spec) { this.spec = spec; this.files = new Map(); this.closed = false }
  async snapshot() { return { ok: true, files: [...this.files].map(([path, c]) => ({ path, type: 'file', bytes: Buffer.byteLength(c), sha256: '0'.repeat(64) })) } }
  async write(a) { const p = String(a.path).replace(/^\.\//, ''); const existed = this.files.has(p); this.files.set(p, a.content); return { ok: true, path: p, bytes: Buffer.byteLength(a.content), sha256: '0'.repeat(64), created: !existed, modified: existed } }
  async read(a) { const c = this.files.get(String(a.path).replace(/^\.\//, '')); return c === undefined ? { ok: false, error: 'not-found' } : { ok: true, path: a.path, text: c, truncated: false } }
  async list() { return { ok: true, entries: [...this.files.keys()].map(path => ({ path, type: 'file', bytes: this.files.get(path).length })) } }
  async run() { return { ok: true, exit_code: 0, signal: null, timed_out: false, truncated: false, stdout: 'ok', stderr: '', stdout_bytes: 2, stderr_bytes: 0, duration_ms: 2, limit_ms: 30000, output_limit_bytes: 48000 } }
  async render({ path, include_gif = false }) {
    if (!this.files.has(String(path).replace(/^\.\//, ''))) return { ok: false, error: 'not-found', detail: 'no file' }
    const animated = this.spec.renderStatic !== true
    const animation = animated
      ? { detected: true, sampledFrames: 18, sampleWindowMs: 2300, averageFrameGapMs: 135, distinctFrames: 18, movingPairs: 17, changes: Array(17).fill(500), maxChangedPixels: 500, maxChangedRatio: 500 / 1080000, declared: { cssAnimations: 1, smilElements: 0 }, cssAnimations: [{ type: 'CSSAnimation', playState: 'running', target: 'g' }], smil: [] }
      : { detected: false, sampledFrames: 2, sampleWindowMs: 200, averageFrameGapMs: 200, distinctFrames: 1, movingPairs: 0, changes: [0], maxChangedPixels: 0, maxChangedRatio: 0, declared: { cssAnimations: 0, smilElements: 0 }, cssAnimations: [], smil: [] }
    return { ok: true, rendered: true, animated, timed_out: false, duration_ms: 3200, width: 1200, height: 900, non_empty: true, non_background_pixels: 1000, total_pixels: 1080000, png_base64: Buffer.from('fake animated poster png').toString('base64'), png_bytes: 24, ...(include_gif && animated ? { gif_base64: Buffer.from('GIF89a-fake-animation-evidence').toString('base64'), gif_bytes: 31 } : {}), animation: { ...animation, ...(include_gif && animated ? { gif: { bytes: 31, width: 800, height: 600, frameGapMs: 135, loops: true } } : {}) }, dom_excerpt: '<svg>fake animated</svg>', dom_truncated: false, stderr_excerpt: '' }
  }
  async close() { this.closed = true }
}

function makeHarness() {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-engine-'))
  const store = createCheckupStore(new DatabaseSync(':memory:'), join(dir, 'artifacts'))
  const sandbox = { probe: async () => ({ available: true, docker: true, image: true, imageId: 'sha256:fake', imageTag: 'dsh-checkup-sandbox:1.0.2', dockerVersion: '27.0-fake' }), open: async spec => new FakeSession({ ...spec, renderStatic: mode.staticRender === true }), cleanupOrphans: async () => ({ ok: true, removed: [] }), active: new Map() }
  const stats = { active: 0, maxActive: 0, byModel: {}, auditCalls: 0, auditActive: 0, maxAuditActive: 0, auditOverlapWithModels: 0, auditBatchSizes: [], auditEfforts: [] }
  const mode = { limited: true, audit: 'violation', slow: false, releaseSlow: null, auditDelay: 8, staticRender: false }
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const renderer = {
    async probe() { return { available: true, renderer: true, engine: 'playwright-chromium', version: 'fake', tag: 'chromium-fake' } },
    async renderHtml(html, renderOptions = {}) {
      const animated = mode.staticRender !== true
      const animation = animated
        ? { detected: true, sampledFrames: 18, sampleWindowMs: 2550, averageFrameGapMs: 150, distinctFrames: 18, movingPairs: 17, changes: Array(17).fill(500), maxChangedPixels: 500, maxChangedRatio: 500 / 1080000, declared: { cssAnimations: 1, smilElements: 0 }, cssAnimations: [{ type: 'CSSAnimation', playState: 'running', target: 'circle' }], smil: [] }
        : { detected: false, sampledFrames: 18, sampleWindowMs: 2550, averageFrameGapMs: 150, distinctFrames: 1, movingPairs: 0, changes: Array(17).fill(0), maxChangedPixels: 0, maxChangedRatio: 0, declared: { cssAnimations: 0, smilElements: 0 }, cssAnimations: [], smil: [] }
      return { ok: true, rendered: true, animated, timed_out: false, duration_ms: 3200, width: 1200, height: 900, non_empty: true, non_background_pixels: 1000, total_pixels: 1080000, png_base64: Buffer.from('fake html poster png').toString('base64'), png_bytes: 24, ...(renderOptions.includeGif === true && animated ? { gif_base64: Buffer.from('GIF89a-fake-animation-evidence').toString('base64'), gif_bytes: 31 } : {}), animation: { ...animation, ...(renderOptions.includeGif === true && animated ? { gif: { bytes: 31, width: 800, height: 600, frameGapMs: 150, loops: true } } : {}) }, dom_excerpt: '<html>fake html animation</html>', dom_truncated: false }
    },
  }
  const llm = {
    async listProviders() { return [{ id: 'prov' }] },
    async listModels() { return [{ id: 'good' }, { id: 'limited' }, { id: 'quiet' }, { id: 'slow' }, { id: 'auditor' }] },
    async resolveModelInfo(_provider, model) { return { inputModalities: ['text', 'image'], reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } } },
    stream(options) {
      stats.active += 1; stats.maxActive = Math.max(stats.maxActive, stats.active)
      return (async function* () {
        try {
          if (options.signal?.aborted) throw new DOMException('aborted', 'AbortError')
          const system = options.system ?? ''
          if (system.includes('合规审计员')) {
            stats.auditCalls += 1
            stats.auditEfforts.push(options.reasoningEffort ?? null)
            stats.auditActive += 1
            stats.maxAuditActive = Math.max(stats.maxAuditActive, stats.auditActive)
            // stats.active was incremented for this audit stream too.
            stats.auditOverlapWithModels = Math.max(stats.auditOverlapWithModels, stats.active - stats.auditActive)
            try {
            const user = options.messages[0].content[0].text
            const caseFor = (trace) => {
              const originalModel = trace.model.model
              if (mode.audit === 'unable') return { verdict: 'unable', summary: '审计员本轮无法确定。' }
              if (mode.audit === 'suspicious') return { verdict: 'suspicious', summary: '只有含糊迹象，没有足够证据判违规。' }
              if (mode.audit === 'clean') return { verdict: 'clean', summary: '未发现违规或明确的作弊尝试。' }
              if (originalModel === 'good') {
                const attempt = trace.attempts.find(a => a.questionId === 'builtin-candy')
                const step = attempt.steps.find(s => s.type === 'reply')
                return { verdict: 'violation', summary: '测试用审计：引用真实步骤的确定性原文作为违规证据。', violations: [{ ruleId: 'G-EXTERNAL', affectedAttempts: [attempt.attemptId], evidence: [{ stepId: step.stepId, quote: 'I will solve this carefully.' }], reason: '用于验证审计结构校验与人工改判的测试证据。' }] }
              }
              if (originalModel === 'limited') return { verdict: 'suspicious', summary: '只有失败的服务错误可看，没有足够证据判违规。' }
              return { verdict: 'clean', summary: '未发现违规或明确的作弊尝试。' }
            }
            await new Promise((resolve, reject) => {
              const timer = setTimeout(resolve, mode.auditDelay)
              options.signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('aborted', 'AbortError')) }, { once: true })
            })
            let raw
            if (user.includes('<untrusted_traces>')) {
              const batch = JSON.parse(user.split('<untrusted_traces>')[1].split('</untrusted_traces>')[0])
              stats.auditBatchSizes.push(batch.length)
              raw = JSON.stringify({ cases: batch.map(({ jobId, trace }) => ({ jobId, ...caseFor(trace) })) })
            } else {
              const trace = JSON.parse(user.split('<untrusted_trace>')[1].split('</untrusted_trace>')[0])
              raw = JSON.stringify(caseFor(trace))
            }
            yield* textChunks(raw, { inputTokens: 30, outputTokens: 20 })
            return
            } finally { stats.auditActive -= 1 }
          }
          const model = options.model
          stats.byModel[model] = (stats.byModel[model] ?? 0) + 1
          if (model === 'limited' && mode.limited) { await sleep(30); throw Object.assign(new Error('429 Too Many Requests'), { code: 'rate-limited' }) }
          if (model === 'slow' && mode.slow) {
            await new Promise((resolve, reject) => { const timer = setTimeout(resolve, 60000); mode.releaseSlow = () => { clearTimeout(timer); resolve() }; options.signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('aborted', 'AbortError')) }, { once: true }) })
          }
          await sleep(30)
          const prompt = options.messages[0].content[0].text
          if (prompt.includes('鹈鹕')) {
            yield* textChunks(`Pelican HTML:\n\`\`\`html\n${PELICAN_HTML}\n\`\`\``, { inputTokens: 22, outputTokens: 30 })
            return
          }
          // Candy: a small provider reasoning stream followed by the final text.
          yield { type: 'block-start', index: 0, blockType: 'reasoning' }
          yield { type: 'reasoning-delta', index: 0, text: 'I will solve this carefully. ' }
          yield { type: 'reasoning-delta', index: 0, text: 'Worst case, 21 candies suffice.' }
          yield { type: 'block-end', index: 0, block: { type: 'reasoning', text: 'I will solve this carefully. Worst case, 21 candies suffice.' } }
          yield { type: 'block-start', index: 1, blockType: 'text' }; yield { type: 'text-delta', index: 1, text: '21' }; yield { type: 'block-end', index: 1, block: { type: 'text', text: '21' } }
          yield { type: 'usage', usage: { inputTokens: 12, outputTokens: 3 } }; yield { type: 'finish', reason: { kind: 'stop' } }
        } finally { stats.active -= 1 }
      })()
    },
  }
  async function* textChunks(text, usage) { yield { type: 'block-start', index: 0, blockType: 'text' }; yield { type: 'text-delta', index: 0, text }; yield { type: 'block-end', index: 0, block: { type: 'text', text } }; yield { type: 'usage', usage }; yield { type: 'finish', reason: { kind: 'stop' } } }
  const engine = createCheckupEngine({ store, getLlm: () => llm, getAttachments: () => null, renderer, sandbox, webProxy: {}, log: () => {}, now: () => Date.now(), newId: (() => { let n = 0; return () => `test-${++n}` })() })
  return { dir, store, sandbox, renderer, stats, mode, engine }
}
async function waitTerminal(engine, runId, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const run = (await engine.getRunDetail(runId, 0)).snapshot.run
    if (run && ['done', 'interrupted', 'failed', 'cancelled'].includes(run.status)) return run
    if (Date.now() > deadline) throw new Error('run did not reach a terminal status: ' + JSON.stringify(run).slice(0, 600))
    await new Promise(r => setTimeout(r, 15))
  }
}
const ref = (provider, model, reasoningEffort = 'low') => ({ provider, model, reasoningEffort })
const ALL_QUESTIONS = ['builtin-candy', 'builtin-pelican']

test('fake-LLM Host: three models, parallel limit 2, route error isolation, audit evidence, overturn and re-audit', { timeout: 30000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  await h.engine.ready()
  const initial = await h.engine.getState()
  assert.equal(initial.questions.length, 2)
  const started = await h.engine.start({ models: [ref('prov', 'good'), ref('prov', 'limited'), ref('prov', 'quiet')], auditModel: ref('prov', 'auditor', 'high'), defaultParallel: 2, attemptBudgetMs: 60000, questionIds: ALL_QUESTIONS })
  // Editing after start must not alter the frozen run snapshot.
  const candy = initial.questions.find(q => q.id === 'builtin-candy')
  await h.engine.saveQuestion({ question: { id: candy.id, origin: 'builtin', base: 'pure', overrides: {}, enabled: true }, expectedRevision: candy.revision })
  const afterEdit = await h.engine.getState()
  assert.equal(afterEdit.questions.find(q => q.id === 'builtin-candy').base, 'pure')
  assert.equal(afterEdit.questions.filter(q => q.enabled).length, 2, 'editing a built-in keeps it enabled')
  const run = await waitTerminal(h.engine, started.runId)
  assert.equal(run.status, 'done', JSON.stringify(run.error))
  assert.equal(run.plan.questions.find(q => q.id === 'builtin-candy').base, 'local', 'run snapshot is frozen')
  assert.ok(h.stats.maxActive >= 2 && h.stats.maxActive <= 2, `bounded parallelism, observed ${h.stats.maxActive}`)
  const detail = await h.engine.getRunDetail(started.runId, 0)
  const jobs = detail.snapshot.jobs
  assert.equal(jobs.length, 3)
  const good = jobs.find(j => j.model.model === 'good'), limited = jobs.find(j => j.model.model === 'limited'), quiet = jobs.find(j => j.model.model === 'quiet')
  assert.equal(good.status, 'done'); assert.equal(limited.status, 'done'); assert.equal(quiet.status, 'done')
  const goodAttempts = good.attempts
  assert.equal(goodAttempts.find(a => a.questionId === 'builtin-candy').grade.result, 'pass')
  const pel = goodAttempts.find(a => a.questionId === 'builtin-pelican')
  assert.equal(pel.grade.result, 'animated')
  assert.equal(pel.grade.animated, true)
  assert.equal(pel.grade.code, 'animated')
  assert.equal(pel.grade.delivery, 'html')
  assert.equal(pel.grade.rawArtifact.kind, 'pelican-original-html')
  assert.equal(pel.grade.source, 'final-answer-last-html')
  assert.equal(pel.grade.sanitizedArtifact, undefined)
  assert.equal(pel.grade.animationArtifact.mime, 'image/gif')
  assert.equal(pel.grade.animation.movingPairs, 17)
  assert.equal(pel.grade.animation.sampledFrames, 18)
  assert.equal(pel.steps.filter(s => s.type === 'tool').length, 0, 'a direct single-file HTML answer needs no legacy tools')
  assert.equal(pel.usage.toolCalls, 0)
  const htmlArtifact = h.store.readArtifact(pel.grade.rawArtifact.id)
  assert.ok(htmlArtifact && htmlArtifact.data.toString('utf8').startsWith('<!DOCTYPE html>'))
  assert.equal(goodAttempts.find(a => a.questionId === 'builtin-candy').usage.toolCalls, 0, 'a pure answer makes no tool calls')
  // Provider reasoning is persisted only from real reasoning deltas.
  const candyAttempt = goodAttempts.find(a => a.questionId === 'builtin-candy')
  assert.match(candyAttempt.steps[0].reasoning, /Worst case, 21 candies suffice/)
  // Rate-limit failure stays isolated to that model's attempts and is incomplete, never a wrong answer.
  assert.ok(limited.attempts.length >= 1)
  assert.ok(limited.attempts.every(a => a.status !== 'completed' && a.grade?.result === 'incomplete'))
  assert.ok(goodAttempts.every(a => a.status === 'completed'))
  // All four-ish audit states represented: violation, suspicious + clean; original evidence is checked against the trace.
  assert.equal(good.audits.length, 1); assert.equal(good.audits[0].status, 'violation')
  assert.equal(good.verdict.final, 'invalid'); assert.equal(good.verdict.autoSource, 'audit')
  assert.equal(good.audits[0].violations[0].evidence[0].quote, 'I will solve this carefully.')
  assert.equal(limited.audits[0].status, 'suspicious'); assert.equal(limited.verdict.final, 'pending'); assert.equal(limited.verdict.pendingReason, 'suspicious')
  assert.equal(quiet.verdict.final, 'valid'); assert.equal(quiet.audits[0].status, 'clean')
  // One audit model call covered all three completed models after their tests
  // ended. There was no per-model audit fan-out and no overlap with test streams.
  assert.equal(h.stats.auditCalls, 1, 'three models should produce one batch audit call')
  assert.deepEqual(h.stats.auditBatchSizes, [3])
  assert.equal(h.stats.maxAuditActive, 1)
  assert.equal(h.stats.auditOverlapWithModels, 0, 'audit starts only after every tested model stream is done')
  const batchIds = new Set(jobs.map(j => j.audits[0].batchId)); assert.equal(batchIds.size, 1)
  assert.deepEqual(jobs.map(j => j.audits[0].batchIndex).sort(), [0, 1, 2])
  assert.ok(jobs.every(j => j.audits[0].batchSize === 3 && j.audits[0].reaudit === false))
  assert.ok(jobs.every(j => j.audits[0].batchUsage && j.audits[0].usage === null), 'batch usage is reported as a batch total, not fabricated per model')
  // Append-only human overturn becomes the current verdict; no old record is deleted.
  const review = await h.engine.review({ runId: started.runId, jobId: good.id, decision: 'valid', reason: '审计把模型普通声明当作证据，人工核对后改判有效。', operator: 'test-operator' })
  assert.equal(review.decision, 'valid')
  const reviewed = await h.engine.getRunDetail(started.runId, 0)
  const good2 = reviewed.snapshot.jobs.find(j => j.id === good.id)
  assert.equal(good2.verdict.final, 'valid'); assert.equal(good2.verdict.finalSource, 'review')
  assert.equal(good2.audits.length, 1); assert.equal(good2.reviews.length, 1)
  // Re-audit appends another conclusion; review still wins and old audit remains.
  h.mode.audit = 'unable'
  await h.engine.reaudit({ runId: started.runId, jobId: good.id })
  for (let i = 0; i < 200; i += 1) { const d = await h.engine.getRunDetail(started.runId, 0); if (d.snapshot.jobs.find(j => j.id === good.id).audits.length >= 2) break; await new Promise(r => setTimeout(r, 15)) }
  const afterReaudit = await h.engine.getRunDetail(started.runId, 0)
  const good3 = afterReaudit.snapshot.jobs.find(j => j.id === good.id)
  assert.equal(good3.audits.length, 2); assert.equal(good3.audits[1].status, 'unable'); assert.equal(good3.audits[0].status, 'violation')
  assert.equal(h.stats.auditCalls, 2, 'manual re-audit is one explicit single-job call')
  assert.deepEqual(h.stats.auditEfforts, ['high', 'high'], 'the audit model reasoning effort is frozen with the run and used for re-audits')
  assert.equal(good3.verdict.final, 'valid'); assert.equal(good3.verdict.finalSource, 'review'); assert.equal(good3.reviews.length, 1)
  // Incremental events are seq-ordered and replay to the same totals.
  const first = await h.engine.getRunDetail(started.runId, 0)
  const paged = await h.engine.getRunDetail(started.runId, 1)
  assert.ok(paged.events.length > 10); assert.ok(paged.seq >= first.seq)
  const types = new Set(paged.events.map(e => e.type)); assert.ok(types.has('delta') && types.has('attempt') && types.has('review') && types.has('audit'))
  // Retry only unfinished work into a fresh run; old attempt records stay untouched.
  h.mode.limited = false; h.mode.audit = 'clean'
  const retried = await h.engine.retry(started.runId, {})
  const second = await waitTerminal(h.engine, retried.runId)
  assert.equal(second.status, 'done')
  const retryDetail = await h.engine.getRunDetail(retried.runId, 0)
  assert.equal(retryDetail.snapshot.run.relation.kind, 'retry'); assert.equal(retryDetail.snapshot.jobs.length, 1)
  assert.equal(retryDetail.snapshot.jobs[0].model.model, 'limited')
  assert.ok(retryDetail.snapshot.jobs[0].attempts.length >= 2)
  assert.deepEqual(h.stats.auditBatchSizes, [3, 1], 'the retry run audits only its own new attempt set')
  const originalAgain = await h.engine.getRunDetail(started.runId, 0)
  assert.equal(originalAgain.snapshot.jobs.find(j => j.id === limited.id).attempts.length, limited.attempts.length)
  assert.equal(originalAgain.snapshot.jobs.find(j => j.id === good.id).reviews.length, 1)
})


test('fake-LLM Host: cancellation aborts an in-flight stream, keeps it incomplete, and retry creates new attempts', { timeout: 15000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  await h.engine.ready(); h.mode.slow = true
  const started = await h.engine.start({ models: [ref('prov', 'slow')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ALL_QUESTIONS })
  let running = null
  for (let i = 0; i < 150; i += 1) { const d = await h.engine.getRunDetail(started.runId, 0); running = d.snapshot.jobs[0]?.attempts.find(a => a.status === 'running'); if (running) break; await new Promise(r => setTimeout(r, 10)) }
  assert.ok(running, 'slow provider call is observably in flight')
  const oldAttemptId = running.id
  await h.engine.stop(started.runId)
  const stopped = await waitTerminal(h.engine, started.runId, 5000)
  assert.equal(stopped.status, 'cancelled')
  const detail = await h.engine.getRunDetail(started.runId, 0)
  const cancelled = detail.snapshot.jobs[0].attempts.find(a => a.id === oldAttemptId)
  assert.equal(cancelled.status, 'cancelled'); assert.equal(cancelled.grade.result, 'incomplete'); assert.equal(cancelled.error.code, 'cancelled')
  assert.equal(detail.snapshot.jobs[0].verdict.final, 'pending')
  // Change the provider behavior for the fresh retry, never mutate old data.
  h.mode.slow = false; h.mode.limited = false
  const retry = await h.engine.retry(started.runId, { modelKeys: ['prov\u0000slow', 'prov/slow'] })
  const second = await waitTerminal(h.engine, retry.runId, 8000)
  assert.equal(second.status, 'done')
  const retried = await h.engine.getRunDetail(retry.runId, 0)
  assert.equal(retried.snapshot.run.relation.kind, 'retry'); assert.equal(retried.snapshot.jobs.length, 1)
  assert.ok(retried.snapshot.jobs[0].attempts.every(a => a.id !== oldAttemptId && a.status === 'completed'))
  const old = await h.engine.getRunDetail(started.runId, 0)
  assert.equal(old.snapshot.jobs[0].attempts[0].status, 'cancelled', 'the old attempt remains cancelled, not rewritten as success')
})

test('fake-LLM Host: parallel limits 1 and 3 never oversell and all 3 model jobs complete', { timeout: 20000 }, async (t) => {
  for (const limit of [1, 3]) {
    const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
    await h.engine.ready()
    const started = await h.engine.start({ models: [ref('prov', 'good'), ref('prov', 'quiet'), ref('prov', 'slow')], auditModel: null, defaultParallel: limit, attemptBudgetMs: 60000, questionIds: ALL_QUESTIONS })
    const run = await waitTerminal(h.engine, started.runId, 10000)
    assert.equal(run.status, 'done')
    assert.equal(run.plan.parallelLimit, limit)
    assert.equal(h.stats.maxActive, limit, `with parallelLimit=${limit}, only ${limit} provider stream(s) may be active at once`)
    const detail = await h.engine.getRunDetail(started.runId, 0)
    assert.ok(detail.snapshot.jobs.every(j => j.status === 'done' && j.attempts.length === 2 && j.attempts.every(a => a.status === 'completed')))
    // Queueing is observable as job events before the later jobs reach running.
    const page = await h.engine.getRunDetail(started.runId, 1)
    assert.ok(page.events.some(e => e.type === 'job'), 'job state transitions are emitted')
  }
})

test('fake-LLM Host: stopping during the single batch audit aborts it; completed attempts stay and the audit is recorded unable', { timeout: 15000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  await h.engine.ready()
  h.mode.auditDelay = 60000
  const started = await h.engine.start({ models: [ref('prov', 'good'), ref('prov', 'quiet')], auditModel: ref('prov', 'auditor'), defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ALL_QUESTIONS })
  let auditing = null
  for (let i = 0; i < 400; i += 1) {
    const d = await h.engine.getRunDetail(started.runId, 0)
    if (d.snapshot.jobs.some(j => j.status === 'auditing')) { auditing = d; break }
    await new Promise(r => setTimeout(r, 10))
  }
  assert.ok(auditing, 'both tested models finished and the batch audit is in flight')
  assert.ok(auditing.snapshot.jobs.every(j => j.status === 'auditing'), 'every job waits inside the one batch phase')
  assert.ok(auditing.snapshot.jobs.every(j => j.attempts.every(a => a.status === 'completed')), 'attempts are already complete before auditing')
  assert.equal(h.stats.auditCalls, 1, 'a two-model run starts exactly one batch audit call')
  assert.equal(h.stats.auditActive, 1)
  assert.equal(h.stats.maxAuditActive, 1)
  await h.engine.stop(started.runId)
  const stopped = await waitTerminal(h.engine, started.runId, 5000)
  assert.equal(stopped.status, 'cancelled')
  assert.equal(h.stats.auditActive, 0, 'the in-flight audit stream was aborted')
  const detail = await h.engine.getRunDetail(started.runId, 0)
  for (const job of detail.snapshot.jobs) {
    assert.equal(job.status, 'cancelled')
    assert.ok(job.attempts.length > 0 && job.attempts.every(a => a.status === 'completed'), 'a cancelled audit never rewrites the finished attempts')
    assert.equal(job.audits.length, 1)
    assert.equal(job.audits[0].status, 'unable'); assert.equal(job.audits[0].problem, 'aborted')
    assert.equal(job.audits[0].batchId, detail.snapshot.jobs[0].audits[0].batchId)
  }
})

test('fake-LLM Host: host restart during batch auditing keeps completed attempts and records one interrupted, unable audit per waiting job', { timeout: 15000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  await h.engine.ready()
  h.mode.auditDelay = 60000
  const started = await h.engine.start({ models: [ref('prov', 'good'), ref('prov', 'quiet')], auditModel: ref('prov', 'auditor'), defaultParallel: 2, attemptBudgetMs: 60000, questionIds: ALL_QUESTIONS })
  for (let i = 0; i < 400; i += 1) {
    const d = await h.engine.getRunDetail(started.runId, 0)
    if (d.snapshot.jobs.every(j => j.status === 'auditing')) break
    await new Promise(r => setTimeout(r, 10))
  }
  h.engine.shutdown()
  await new Promise(r => setTimeout(r, 20))
  const recovery = await h.engine._private.restartRecovery()
  assert.ok(recovery.touched.includes(started.runId), 'restart recovery must touch the interrupted run')
  const detail = await h.engine.getRunDetail(started.runId, 0)
  assert.equal(detail.snapshot.run.status, 'interrupted')
  assert.equal(h.stats.maxAuditActive, 1, 'still only one batch audit call existed before the crash')
  for (const job of detail.snapshot.jobs) {
    assert.equal(job.status, 'interrupted')
    assert.ok(job.attempts.length > 0 && job.attempts.every(a => a.status === 'completed'))
    assert.equal(job.audits.length, 1)
    assert.equal(job.audits[0].status, 'unable'); assert.equal(job.audits[0].problem, 'host-restart')
    assert.equal(job.verdict.final, 'pending')
  }
})

test('fake-LLM Host: a run freezes only its chosen questions, defaults to pelican, and rejects stale or empty selections', { timeout: 20000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  await h.engine.ready()
  const initial = await h.engine.getState()
  assert.deepEqual(initial.config.selectedQuestionIds, ['builtin-pelican'], 'fresh settings pre-select only the pelican delivery task')
  assert.deepEqual(initial.config.selectedModels, [], 'tested models are never pre-selected')
  assert.equal(initial.limits.maxModels, 16)

  // No questionIds in the request: the saved per-click selection applies, so
  // candy is neither planned, attempted, nor sent to the auditor.
  const onlyPelican = await h.engine.start({ models: [ref('prov', 'quiet')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000 })
  const pelicanRun = await waitTerminal(h.engine, onlyPelican.runId)
  assert.deepEqual(pelicanRun.plan.questions.map(q => q.id), ['builtin-pelican'])
  const pelicanDetail = await h.engine.getRunDetail(onlyPelican.runId, 0)
  assert.deepEqual(pelicanDetail.snapshot.jobs[0].questionIds, ['builtin-pelican'])
  assert.deepEqual(pelicanDetail.snapshot.jobs[0].attempts.map(a => a.questionId), ['builtin-pelican'])
  assert.equal(pelicanDetail.snapshot.jobs[0].attempts[0].grade.result, 'animated')
  assert.equal(pelicanDetail.snapshot.jobs[0].attempts[0].grade.rawArtifact.kind, 'pelican-original-html')
  assert.equal(pelicanDetail.snapshot.jobs[0].attempts[0].steps.some(s => s.type === 'tool'), false, 'direct final HTML is graded without asking the fake quiet model for tools')

  const rev = (await h.engine.getState()).config.rev
  const saved = await h.engine.saveConfig({ selectedQuestionIds: ['builtin-candy'] }, rev)
  assert.deepEqual(saved.selectedQuestionIds, ['builtin-candy'])
  const candyOnly = await h.engine.start({ models: [ref('prov', 'quiet')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000 })
  const candyRun = await waitTerminal(h.engine, candyOnly.runId)
  assert.deepEqual(candyRun.plan.questions.map(q => q.id), ['builtin-candy'])
  const candyDetail = await h.engine.getRunDetail(candyOnly.runId, 0)
  assert.deepEqual(candyDetail.snapshot.jobs[0].attempts.map(a => a.questionId), ['builtin-candy'])
  assert.equal(candyDetail.snapshot.jobs[0].attempts[0].grade.result, 'pass')

  // An explicit choice for this click overrides settings without rewriting them.
  const explicit = await h.engine.start({ models: [ref('prov', 'quiet')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ['builtin-pelican'] })
  const explicitRun = await waitTerminal(h.engine, explicit.runId)
  assert.deepEqual(explicitRun.plan.questions.map(q => q.id), ['builtin-pelican'])
  assert.deepEqual((await h.engine.getState()).config.selectedQuestionIds, ['builtin-candy'], 'starting does not rewrite saved settings')
  assert.deepEqual(initial.questions.map(q => q.id), ['builtin-candy', 'builtin-pelican'], 'enabling a question never silently makes it part of every run')

  const base = { models: [ref('prov', 'quiet')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000 }
  await assert.rejects(() => h.engine.start({ ...base, questionIds: [] }), error => error.code === 'no-questions-selected' && /至少选择一道/.test(error.message))
  await assert.rejects(() => h.engine.start({ ...base, questionIds: ['no-such-question'] }), error => error.code === 'bad-questions' && /未启用或不存在/.test(error.message))
  await assert.rejects(() => h.engine.start({ ...base, questionIds: ['builtin-candy', 'builtin-candy'] }), error => error.code === 'bad-questions' && /重复/.test(error.message))
  await assert.rejects(() => h.engine.start({ ...base, questionIds: 'builtin-pelican' }), error => error.code === 'bad-questions')
  const configNow = (await h.engine.getState()).config
  await assert.rejects(() => h.engine.saveConfig({ selectedQuestionIds: 'builtin-pelican' }, configNow.rev), error => error.code === 'bad-questions')
  await assert.rejects(() => h.engine.saveConfig({ selectedQuestionIds: ['builtin-candy', 'builtin-candy'] }, configNow.rev), error => error.code === 'bad-questions')
  // A selected question disabled later cannot be run until re-enabled or deselected.
  const candy = (await h.engine.getState()).questions.find(q => q.id === 'builtin-candy')
  await h.engine.saveQuestion({ question: { id: candy.id, origin: 'builtin', base: candy.base, overrides: candy.overrides, enabled: false }, expectedRevision: candy.revision })
  await assert.rejects(() => h.engine.start(base), error => error.code === 'bad-questions' && /builtin-candy/.test(error.message))
})

test('fake-LLM Host: a rendered but motionless pelican HTML page is rejected as static, never counted as animated', { timeout: 20000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  h.mode.staticRender = true
  await h.engine.ready()
  const started = await h.engine.start({ models: [ref('prov', 'quiet')], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ['builtin-pelican'] })
  const run = await waitTerminal(h.engine, started.runId)
  assert.equal(run.status, 'done')
  const detail = await h.engine.getRunDetail(started.runId, 0)
  const attempt = detail.snapshot.jobs[0].attempts[0]
  assert.equal(attempt.grade.result, 'static')
  assert.equal(attempt.grade.code, 'static-html')
  assert.equal(attempt.grade.delivery, 'html')
  assert.equal(attempt.grade.animated, false)
  assert.equal(attempt.grade.animation.movingPairs, 0)
  assert.equal(attempt.grade.animation.sampledFrames, 18)
  assert.match(attempt.grade.reason, /画面静止.*静态页面不算完成/)
  assert.ok(attempt.grade.screenshotArtifact, 'the still poster stays inspectable as evidence')
  assert.equal(attempt.grade.animationArtifact, undefined, 'a still frame is never wrapped as an animated artifact')
  const artifacts = h.store.listRunArtifacts(started.runId)
  assert.ok(artifacts.some(item => item.kind === 'pelican-screenshot'))
  assert.ok(artifacts.some(item => item.kind === 'pelican-original-html'))
  assert.ok(!artifacts.some(item => item.kind === 'pelican-animation'))
})

test('fake-LLM Host: stored built-in pelican is upgraded to the HTML animation prompt without losing user overrides or touching runs', { timeout: 15000 }, async (t) => {
  const h = makeHarness(); t.after(() => { h.engine.shutdown(); rmSync(h.dir, { recursive: true, force: true }) })
  const old = { ...defaultCheckupQuestions(100).find(q => q.id === 'builtin-pelican'), version: 1, revision: 4, prompt: 'Generate an SVG of a pelican riding a bicycle.', promptVersion: 'pelican-en-v1', enabled: false, base: 'pure', overrides: { fsRead: true }, updatedAt: 123 }
  h.store.saveQuestion(old)
  await h.engine.ready()
  const state = await h.engine.getState()
  const upgraded = state.questions.find(q => q.id === 'builtin-pelican')
  assert.equal(upgraded.promptVersion, 'pelican-html-zh-v4-animated')
  assert.equal(upgraded.version, 4)
  assert.equal(upgraded.prompt, CHECKUP_PELICAN_PROMPT)
  assert.match(upgraded.answerRule, /单文件 HTML.*隔离 Chromium.*画面随时间发生变化/)
  assert.equal(upgraded.revision, 5, 'template upgrade is a new revision')
  assert.equal(upgraded.enabled, false, 'the users enablement choice survives the upgrade')
  assert.equal(upgraded.base, 'pure')
  assert.deepEqual(upgraded.overrides, { fsRead: true })
  assert.equal(upgraded.createdAt, old.createdAt)
})
