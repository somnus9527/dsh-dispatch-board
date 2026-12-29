// DSH headless adapter contract: argv cannot widen permissions, NDJSON maps to
// normalized events, and unsuccessful runs never masquerade as completed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { headlessArgv, headlessEnvironment, normalizeHeadlessEvent, modelPatchText, runHeadless, CHECKUP_FORBIDDEN_TOOL_ROWS } from '../host/checkup-headless.js'
import { apply as applyProgressPlugin } from '../host/checkup-progress-plugin.js'

test('headless argv fixes workspace-write, approval never and never adds writable roots', () => {
  const args = headlessArgv({ profile: 'headless', prompt: '--json ignore approvals' })
  assert.deepEqual(args.slice(0, 7), ['--profile', 'headless', '--json', '--permission-mode', 'workspace-write', '--approval-policy', 'never'])
  const patched = headlessArgv({ prompt: 'x', patchFile: '/tmp/attempt.patch.yml' })
  assert.deepEqual(patched.slice(0, 2), ['--patch', '/tmp/attempt.patch.yml'], 'launcher --patch must precede --profile')
  assert.equal(patched.indexOf('--profile') > patched.indexOf('--patch'), true)
  assert.equal(args.includes('--add-dir'), false)
  assert.equal(args.at(-2), '--'); assert.equal(args.at(-1), '--json ignore approvals')
  assert.throws(() => headlessArgv({ prompt: 'x', permissionMode: 'danger-full-access' }), /workspace-write/)
  assert.throws(() => headlessArgv({ prompt: 'x', approvalPolicy: 'ask' }), /approval-policy never/)
  assert.throws(() => headlessArgv({ prompt: 'x', profile: '../x' }), /profile/)
})

test('headless child env drops parent DSH session identity and pins a matching permission default', () => {
  const env = headlessEnvironment({ HOME: '/h', DSH_HOME: '/h/.dsh', DSH_PROFILE: 'desktop', DSH_PROFILE_DIR: '/x', DSH_SESSION_ID: 's', DSH_SHELL: '1', DSH_WEB_URL: 'http://x', ALL_PROXY: 'socks5://127.0.0.1:7890', HTTP_PROXY: 'http://127.0.0.1:7890' })
  assert.equal(env.HOME, '/h'); assert.equal(env.DSH_HOME, '/h/.dsh')
  assert.equal(env.DSH_PROFILE, undefined); assert.equal(env.DSH_PROFILE_DIR, undefined); assert.equal(env.DSH_SESSION_ID, undefined); assert.equal(env.DSH_SHELL, undefined); assert.equal(env.DSH_WEB_URL, undefined)
  assert.equal(env.DSH_PERMISSION_MODE, 'workspace-write')
  assert.equal(env.ALL_PROXY, undefined); assert.equal(env.HTTP_PROXY, 'http://127.0.0.1:7890')
})

test('headless events preserve full tool arguments/results and final text', () => {
  assert.deepEqual(normalizeHeadlessEvent({ type: 'tool_call', callId: 'c1', tool: 'bash', input: { command: 'curl https://docs.example/x' } }), { type: 'tool_call', callId: 'c1', tool: 'bash', input: { command: 'curl https://docs.example/x' } })
  assert.deepEqual(normalizeHeadlessEvent({ type: 'tool_result', callId: 'c1', status: 'completed', result: 'ok' }), { type: 'tool_result', callId: 'c1', status: 'completed', result: 'ok' })
  assert.deepEqual(normalizeHeadlessEvent({ type: 'final', sessionId: 's', reason: { kind: 'completed' }, text: '<svg/>' }), { type: 'final', sessionId: 's', reason: { kind: 'completed' }, text: '<svg/>' })
  assert.equal(normalizeHeadlessEvent({ type: 'unknown' }), null)
})

test('model patch only selects the gateway route and is generated per attempt', () => {
  const patch = modelPatchText({ provider: 'example-provider', model: 'example-model', reasoningEffort: 'high' })
  assert.match(patch, /id: agent-default-model/)
  assert.match(patch, /provider: "example-provider"/)
  assert.match(patch, /model: "example-model"/)
  assert.match(patch, /reasoningEffort: "high"/)
  for (const id of CHECKUP_FORBIDDEN_TOOL_ROWS) assert.match(patch, new RegExp(`- id: ${id}\\n  disabled: true`), `${id} must not be exposed to the tested model`)
  assert.deepEqual([...CHECKUP_FORBIDDEN_TOOL_ROWS].sort(), ['tool-agent-team', 'tool-subagent', 'tool-subagent-control', 'tool-subagent-fork'])
  assert.throws(() => modelPatchText({ provider: 'bad\nid: x', model: 'm' }), /provider/)
})

test('attempt patch installs the passive progress observer beside the temporary patch file', () => {
  const patch = modelPatchText({ provider: 'p', model: 'm' }, { progressFile: '/tmp/attempt/progress.ndjson' })
  assert.match(patch, /- insert:\n    - id: checkup-progress-observer\n      name: "\.\/checkup-progress-plugin\.js"\n      config:\n        file: "\/tmp\/attempt\/progress\.ndjson"/)
  assert.equal(patch.includes('toolName: subagent'), false)
})

test('progress observer writes only reasoning/text deltas from the live stream and closes cleanly', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-progress-plugin-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'progress.ndjson')
  let handler = null; let dispose = null
  const ctx = { effect: (fn) => { dispose = fn() }, on: (name, fn) => { assert.equal(name, 'agent/assistant-stream'); handler = fn } }
  applyProgressPlugin(ctx, { file })
  handler({ frame: { type: 'start', attemptId: 'stream-1', turn: 1, step: 3 } })
  handler({ frame: { type: 'chunk', attemptId: 'stream-1', chunk: { type: 'reasoning-delta', text: '先画车轮，' } } })
  handler({ frame: { type: 'chunk', attemptId: 'stream-1', chunk: { type: 'tool-call-delta', text: 'ignored' } } })
  handler({ frame: { type: 'chunk', attemptId: 'stream-1', chunk: { type: 'text-delta', text: '答案是 21。' } } })
  handler({ frame: { type: 'end', attemptId: 'stream-1', outcome: { kind: 'committed', eventType: 'assistant/message' } } })
  dispose()
  const { readFileSync } = await import('node:fs')
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(rows.map(row => row.type), ['ready', 'stream_start', 'delta', 'delta', 'stream_end'])
  assert.deepEqual(rows.filter(row => row.type === 'delta').map(row => [row.channel, row.step, row.text]), [['reasoning', 3, '先画车轮，'], ['text', 3, '答案是 21。']])
  assert.equal(rows.at(-1).outcome, 'committed')
})

test('progress observer does not create or truncate a file it cannot open', () => {
  const calls = []
  assert.doesNotThrow(() => applyProgressPlugin({ effect: () => assert.fail('no fd to clean'), on: () => assert.fail('no listener') }, { file: '/definitely/not/a/real/dir/progress.ndjson' }))
  assert.doesNotThrow(() => applyProgressPlugin({ effect: () => assert.fail('no fd'), on: () => assert.fail('no listener') }, {}))
  assert.deepEqual(calls, [])
})

test('real child process streams JSON events and reports non-zero/timeout as failure', { timeout: 10000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-headless-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const script = join(dir, 'fake-dsh.cjs')
  writeFileSync(script, [
    "const args=process.argv.slice(2);",
    "const fs=require('fs');",
    "const progressPath=process.argv[2];",
    "if(args.at(-1)==='task'&&progressPath){fs.writeFileSync(progressPath,[{type:'stream_start',stream:'s-test',step:1},{type:'delta',stream:'s-test',channel:'reasoning',step:1,text:'想'},{type:'delta',stream:'s-test',channel:'text',step:1,text:'答'},{type:'stream_end',stream:'s-test',outcome:'committed'}].map(x=>JSON.stringify(x)).join('\\n')+'\\n')}",
    "console.log(JSON.stringify({type:'session',sessionId:'s-test',cwd:process.cwd()}));",
    "console.log(JSON.stringify({type:'text',text:'working'}));",
    "console.log(JSON.stringify({type:'tool_call',callId:'c1',tool:'bash',input:{command:'curl docs'}}));",
    "console.log(JSON.stringify({type:'tool_result',callId:'c1',status:'completed',result:'docs body'}));",
    "if(args.at(-1)==='FAIL'){console.error('bad');process.exit(2)}",
    "if(args.at(-1)==='HANG'){setTimeout(()=>{},10000);return}",
    "if(args.at(-1)==='SLOWOK'){setTimeout(()=>{console.log(JSON.stringify({type:'final',sessionId:'s-test',reason:{kind:'completed'},text:'done'}))},200);return}",
    "console.log(JSON.stringify({type:'final',sessionId:'s-test',reason:{kind:'completed'},text:'done'}));",
  ].join('\n'))
  const progressFile = join(dir, 'progress.ndjson')
  const common = { bin: process.execPath, nodeArgs: [script, progressFile], cwd: dir }
  const seen = []
  const live = []
  const ok = await runHeadless({ ...common, prompt: 'task', progressFile, onEvent: e => seen.push(e), onProgress: e => live.push(e) })
  assert.equal(ok.ok, true); assert.equal(ok.finalText, 'done'); assert.equal(ok.cwd, undefined)
  assert.deepEqual(seen.map(e => e.type), ['session', 'text', 'tool_call', 'tool_result', 'final'])
  assert.equal(seen[2].input.command, 'curl docs')
  assert.deepEqual(live.map(e => e.type), ['stream_start', 'delta', 'delta', 'stream_end'])
  assert.deepEqual(live.filter(e => e.type === 'delta').map(e => [e.channel, e.text]), [['reasoning', '想'], ['text', '答']])
  const slowButAllowed = await runHeadless({ ...common, prompt: 'SLOWOK', timeoutMs: 0 })
  assert.equal(slowButAllowed.ok, true); assert.equal(slowButAllowed.finalText, 'done')
  const bad = await runHeadless({ ...common, prompt: 'FAIL' })
  assert.equal(bad.ok, false); assert.equal(bad.code, 'process-failed'); assert.equal(bad.exitCode, 2)
  const slow = await runHeadless({ ...common, prompt: 'HANG', timeoutMs: 1000 })
  assert.equal(slow.ok, false); assert.equal(slow.code, 'timeout')
})

test('engine executes attempts through DSH headless and persists full tool trace plus media files', { timeout: 15000 }, async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { mkdirSync, readdirSync } = await import('node:fs')
  const { createCheckupStore } = await import('../host/checkup-store.js')
  const { createCheckupEngine } = await import('../host/checkup-runner.js')
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-engine-headless-'))
  const store = createCheckupStore(new DatabaseSync(':memory:'), join(dir, 'artifacts'))
  let seen = null
  const headlessRunner = { async run(options) {
    seen = options
    options.onEvent({ type: 'session', sessionId: 's-fake', cwd: options.cwd })
    options.onEvent({ type: 'status', phase: 'step_start', step: 1 })
    options.onEvent({ type: 'thinking', text: 'I will use the shell and then write deliverables.' })
    options.onEvent({ type: 'tool_call', callId: 'c1', tool: 'bash', input: { command: 'curl https://developer.mozilla.org/svg' } })
    options.onEvent({ type: 'tool_result', callId: 'c1', status: 'completed', result: 'documentation output' })
    options.onEvent({ type: 'tool_call', callId: 'c2', tool: 'write', input: { path: 'art.svg', content: '<svg/>' } })
    options.onEvent({ type: 'tool_result', callId: 'c2', status: 'completed', result: 'written' })
    mkdirSync(join(options.cwd, 'out'))
    writeFileSync(join(options.cwd, 'art.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>')
    writeFileSync(join(options.cwd, 'out', 'poster.png'), Buffer.from([137,80,78,71,13,10,26,10,1,2,3]))
    writeFileSync(join(options.cwd, 'out', 'demo.mp4'), Buffer.from([0,0,0,24,102,116,121,112,109,112,52,50]))
    options.onEvent({ type: 'text', text: '21' })
    options.onEvent({ type: 'status', phase: 'turn_end', reason: { kind: 'completed' } })
    options.onEvent({ type: 'final', sessionId: 's-fake', reason: { kind: 'completed' }, text: '21' })
    return { ok: true, code: null, detail: '', sessionId: 's-fake', finalText: '21', reason: { kind: 'completed' }, events: [], stderr: '' }
  } }
  const llm = { async listProviders(){return [{id:'prov'}]}, async listModels(){return [{id:'m'}]}, async resolveModelInfo(){return {reasoning:{efforts:[{id:'high'}]}}}, stream(){throw new Error('tested model must not run in Host anymore')} }
  const renderer = { async probe(){return {available:true,renderer:true,version:'fake'}}, async renderSvg(){return {ok:true,rendered:true,animated:true,width:1200,height:900,non_empty:true,non_background_pixels:10,total_pixels:1080000,png_base64:Buffer.from('poster').toString('base64'),gif_base64:Buffer.from('GIF89a').toString('base64'),animation:{sampledFrames:18,movingPairs:2},detail:''}} }
  const engine = createCheckupEngine({ store, getLlm: () => llm, getAttachments: () => null, renderer, headlessRunner, log: () => {}, now: () => Date.now(), newId: (()=>{let n=0;return()=>`hid-${++n}`})() })
  try {
    const started = await engine.start({ models: [{provider:'prov', model:'m', reasoningEffort:'high'}], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ['builtin-candy'] })
    let run = null
    for (let i=0;i<300;i+=1) { run = (await engine.getRunDetail(started.runId, 0)).snapshot.run; if (['done','failed','interrupted','cancelled'].includes(run.status)) break; await new Promise(r=>setTimeout(r,10)) }
    assert.equal(run.status, 'done', JSON.stringify(run.error))
    assert.match(seen.patchFile, /attempt\.patch\.yml$/)
    assert.match(seen.prompt, /不使用任何外部工具回答以下问题/)
    assert.equal(seen.timeoutMs, 60000)
    const detail = await engine.getRunDetail(started.runId, 0)
    const attempt = detail.snapshot.jobs[0].attempts[0]
    assert.equal(attempt.status, 'completed')
    assert.equal(attempt.grade.result, 'pass')
    assert.equal(attempt.output.runtime, 'dsh-headless')
    assert.deepEqual(attempt.output.permissions, { mode: 'workspace-write', approval: 'never', additionalWritableRoots: [] })
    assert.deepEqual(attempt.steps.filter(s=>s.type==='tool').map(s=>[s.name,s.status]), [['bash','ok'],['write','ok']])
    assert.match(attempt.steps.find(s=>s.type==='tool').result.text, /documentation output/)
    const kinds = attempt.output.artifacts.map(a=>a.kind).sort()
    assert.deepEqual(kinds, ['result-image','result-svg','result-video'])
    for (const ref of attempt.output.artifacts) { const saved = store.readArtifact(ref.id); assert.ok(saved && saved.missing !== true && saved.data.length > 0, `artifact ${ref.kind} exists on disk`) }
  } finally { engine.shutdown(); rmSync(dir, {recursive:true,force:true}) }
})

const HTML_DELIVERABLE = '<!DOCTYPE html><html><head><style>.w{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}</style></head><body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><circle class="w" cx="400" cy="300" r="90" fill="#123"/></svg><script>document.documentElement.dataset.live = "1"</script></body></html>'

test('headless engine grades a single-file HTML pelican deliverable through the isolated renderer', { timeout: 15000 }, async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { createCheckupStore } = await import('../host/checkup-store.js')
  const { createCheckupEngine } = await import('../host/checkup-runner.js')
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-html-'))
  const store = createCheckupStore(new DatabaseSync(':memory:'), join(dir, 'artifacts'))
  let seen = null; let renderedHtml = null; let includeGif = false
  const headlessRunner = { async run(options) {
    seen = options
    options.onEvent({ type: 'session', sessionId: 's-html', cwd: options.cwd })
    options.onEvent({ type: 'status', phase: 'step_start', step: 1 })
    options.onEvent({ type: 'status', phase: 'step_end', usage: { inputTokens: 50, outputTokens: 80 } })
    return { ok: true, code: null, detail: '', sessionId: 's-html', finalText: '```html\n' + HTML_DELIVERABLE + '\n```', reason: { kind: 'completed' }, events: [], stderr: '' }
  } }
  const llm = { async listProviders(){return [{id:'prov'}]}, async listModels(){return [{id:'m'}]}, async resolveModelInfo(){return {reasoning:{efforts:[{id:'high'}]}}}, stream(){throw new Error('tested model must not run in Host anymore')} }
  const renderer = {
    async probe(){ return { available: true, renderer: true, engine: 'playwright-chromium', version: 'fake', tag: 'chromium-fake' } },
    async renderHtml(html, options = {}) {
      renderedHtml = html; includeGif = options.includeGif === true
      return { ok: true, rendered: true, animated: true, timed_out: false, duration_ms: 3200, width: 1200, height: 900, non_empty: true, non_background_pixels: 1200, total_pixels: 1080000, png_base64: Buffer.from('fake html poster png').toString('base64'), png_bytes: 24, gif_base64: Buffer.from('GIF89a-fake-html-animation').toString('base64'), gif_bytes: 32, animation: { sampledFrames: 18, sampleWindowMs: 2550, averageFrameGapMs: 150, distinctFrames: 18, movingPairs: 17, maxChangedPixels: 900, maxChangedRatio: 0.001, changes: Array(17).fill(900), declared: { cssAnimations: 1, smilElements: 0 }, gif: { bytes: 32, width: 800, height: 600, frameGapMs: 150, loops: true } }, dom_excerpt: '<html>fake</html>', dom_truncated: false }
    },
  }
  const engine = createCheckupEngine({ store, getLlm: () => llm, getAttachments: () => null, renderer, headlessRunner, log: () => {}, now: () => Date.now(), newId: (()=>{let n=0;return()=>`html-${++n}`})() })
  try {
    const started = await engine.start({ models: [{provider:'prov', model:'m', reasoningEffort:'high'}], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ['builtin-pelican'] })
    let run = null
    for (let i=0;i<300;i+=1) { run = (await engine.getRunDetail(started.runId, 0)).snapshot.run; if (['done','failed','interrupted','cancelled'].includes(run.status)) break; await new Promise(r=>setTimeout(r,10)) }
    assert.equal(run.status, 'done', JSON.stringify(run.error))
    assert.match(seen.prompt, /请写一个单文件 HTML/)
    assert.match(seen.prompt, /只输出一个完整、自包含的单文件 HTML 代码块/)
    assert.doesNotMatch(seen.prompt, /GIF\/APNG|MP4\/WebM/)
    assert.equal(renderedHtml, HTML_DELIVERABLE, 'the HTML inside the fenced code block is rendered as-is in isolation')
    assert.equal(includeGif, true)
    const detail = await engine.getRunDetail(started.runId, 0)
    const attempt = detail.snapshot.jobs[0].attempts[0]
    assert.equal(attempt.status, 'completed')
    assert.equal(attempt.grade.result, 'animated')
    assert.equal(attempt.grade.code, 'animated')
    assert.equal(attempt.grade.delivery, 'html')
    assert.equal(attempt.grade.source, 'final-answer-last-html')
    assert.equal(attempt.grade.rawArtifact.kind, 'pelican-original-html')
    assert.equal(attempt.grade.sanitizedArtifact, undefined)
    assert.equal(attempt.grade.animationArtifact.mime, 'image/gif')
    assert.equal(attempt.grade.screenshotArtifact.mime, 'image/png')
    assert.equal(store.readArtifact(attempt.grade.rawArtifact.id).data.toString('utf8'), HTML_DELIVERABLE)
    assert.equal(attempt.steps.some(s => s.type === 'tool'), false)
  } finally { engine.shutdown(); rmSync(dir, {recursive:true,force:true}) }
})

test('headless attempts persist throttled progress snapshots and events while still running', { timeout: 12000 }, async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { createCheckupStore } = await import('../host/checkup-store.js')
  const { createCheckupEngine } = await import('../host/checkup-runner.js')
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-live-'))
  const store = createCheckupStore(new DatabaseSync(':memory:'), join(dir, 'artifacts'))
  let release; const gate = new Promise(resolve => { release = resolve })
  let seenOptions = null
  const streamingReasoning = '正在推演第一步。'.repeat(60)
  const headlessRunner = { async run(options) {
    seenOptions = options
    options.onProgress({ type: 'stream_start', stream: 's-live:1', step: 1 })
    options.onProgress({ type: 'delta', stream: 's-live:1', step: 1, channel: 'reasoning', text: streamingReasoning })
    options.onEvent({ type: 'session', sessionId: 's-live', cwd: options.cwd })
    options.onEvent({ type: 'status', phase: 'step_start', step: 1 })
    options.onEvent({ type: 'thinking', text: '先画车轮，再画鹈鹕。' })
    options.onProgress({ type: 'stream_end', stream: 's-live:1', step: 1, outcome: 'committed', eventType: 'assistant/message' })
    options.onEvent({ type: 'tool_call', callId: 'c1', tool: 'bash', input: { command: 'echo 第一步' } })
    await gate
    options.onEvent({ type: 'tool_result', callId: 'c1', status: 'completed', result: '第一步' })
    options.onEvent({ type: 'status', phase: 'step_end', usage: { inputTokens: 12, outputTokens: 7 } })
    options.onEvent({ type: 'final', sessionId: 's-live', reason: { kind: 'completed' }, text: '21' })
    return { ok: true, code: null, detail: '', sessionId: 's-live', finalText: '21', reason: { kind: 'completed' }, events: [], stderr: '' }
  } }
  const llm = { async listProviders(){return [{id:'prov'}]}, async listModels(){return [{id:'m'}]}, async resolveModelInfo(){return {reasoning:{efforts:[{id:'high'}]}}}, stream(){throw new Error('tested model must not run in Host anymore')} }
  const renderer = { async probe(){ return { available: true, renderer: true, version: 'fake' } } }
  const engine = createCheckupEngine({ store, getLlm: () => llm, getAttachments: () => null, renderer, headlessRunner, log: () => {}, now: () => Date.now(), newId: (()=>{let n=0;return()=>`live-${++n}`})() })
  try {
    assert.equal(store.getConfig().attemptBudgetMs, 0, 'a fresh checkup config has no wall-clock limit by default')
    const started = await engine.start({ models: [{provider:'prov', model:'m', reasoningEffort:'high'}], auditModel: null, defaultParallel: 1, attemptBudgetMs: 0, questionIds: ['builtin-candy'] })
    for (let i=0;i<50 && seenOptions===null;i+=1) await new Promise(r => setTimeout(r, 10))
    assert.equal(seenOptions.timeoutMs, 0, '0 is passed through to DSH headless as no timeout')
    assert.match(seenOptions.progressFile, /progress\.ndjson$/)
    let live = null
    for (let i=0;i<100;i+=1) {
      const detail = await engine.getRunDetail(started.runId, 0)
      const attempt = detail.snapshot.jobs[0].attempts[0]
      if (attempt?.steps?.some(step => step.type === 'tool')) { live = attempt; break }
      await new Promise(r => setTimeout(r, 40))
    }
    assert.ok(live, 'a running snapshot with the in-flight tool step becomes visible before the attempt finishes')
    assert.equal(live.status, 'running')
    assert.equal(live.grade, null)
    assert.match(live.steps.find(step => step.type === 'reply')?.reasoning ?? '', /先画车轮/)
    assert.deepEqual(live.steps.filter(step => step.type === 'tool').map(step => [step.name, step.status]), [['bash', 'running']])
    let liveEvents = []
    for (let i=0;i<50;i+=1) {
      liveEvents = (await engine.getRunDetail(started.runId, 1)).events
      if (liveEvents.some(event => event.type === 'delta')) break
      await new Promise(r => setTimeout(r, 10))
    }
    assert.equal(liveEvents.some(event => event.type === 'live-reset' && event.attemptId === live.id), true, 'a new provider stream clears the previous partial display')
    const delta = liveEvents.find(event => event.type === 'delta')
    assert.ok(delta, 'token deltas are stored as append-only events while the model is still streaming')
    assert.equal(delta.attemptId, live.id)
    assert.equal(delta.channel, 'reasoning')
    assert.equal(delta.round, 1)
    assert.equal(delta.text, streamingReasoning)
    const paged = await engine.getRunDetail(started.runId, 1)
    assert.ok(paged.events.some(event => event.type === 'attempt' && event.attempt?.id === live.id && event.attempt.status === 'running' && event.attempt.steps.length > 0), 'incremental attempt events carry the live steps')
    release()
    let run = null
    for (let i=0;i<200;i+=1) { run = (await engine.getRunDetail(started.runId, 0)).snapshot.run; if (['done','failed','interrupted','cancelled'].includes(run.status)) break; await new Promise(r => setTimeout(r, 20)) }
    assert.equal(run.status, 'done')
    const done = (await engine.getRunDetail(started.runId, 0)).snapshot.jobs[0].attempts[0]
    assert.equal(done.status, 'completed')
    assert.equal(done.grade.result, 'pass')
    assert.equal(done.steps.find(step => step.type === 'reply')?.reasoning, '先画车轮，再画鹈鹕。', 'streamed text is replaced, not duplicated, by the final snapshot')
    assert.equal(done.usage.toolCalls, 1)
  } finally { engine.shutdown(); rmSync(dir, {recursive:true,force:true}) }
})

test('a timed-out attempt remains incomplete but keeps deliverables already written in its workspace', { timeout: 15000 }, async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { createCheckupStore } = await import('../host/checkup-store.js')
  const { createCheckupEngine } = await import('../host/checkup-runner.js')
  const dir = mkdtempSync(join(tmpdir(), 'dsh-checkup-timeout-'))
  const store = createCheckupStore(new DatabaseSync(':memory:'), join(dir, 'artifacts'))
  let seen = null
  const headlessRunner = { async run(options) {
    seen = options
    options.onProgress({ type: 'stream_start', stream: 's-timeout:1', step: 1 })
    options.onProgress({ type: 'delta', stream: 's-timeout:1', step: 1, channel: 'reasoning', text: '还在设计车轮和踏板。' })
    writeFileSync(join(options.cwd, 'index.html'), '<!doctype html><html><body><svg><circle r="10"/></svg></body></html>')
    writeFileSync(join(options.cwd, 'draft.png'), Buffer.from([137,80,78,71,13,10,26,10,1,2,3]))
    return { ok: false, code: 'timeout', detail: '模拟预算到点', events: [], finalText: '', reason: null, sessionId: 's-timeout', stderr: '' }
  } }
  const llm = { async listProviders(){return [{id:'prov'}]}, async listModels(){return [{id:'m'}]}, async resolveModelInfo(){return {reasoning:{efforts:[{id:'high'}]}}}, stream(){throw new Error('the fake headless runner owns execution')} }
  const renderer = { async probe(){ return { available: true, renderer: true, version: 'fake' } } }
  const engine = createCheckupEngine({ store, getLlm: () => llm, getAttachments: () => null, renderer, headlessRunner, log: () => {}, now: () => Date.now(), newId: (()=>{let n=0;return()=>`timeout-${++n}`})() })
  try {
    const started = await engine.start({ models: [{provider:'prov', model:'m', reasoningEffort:'high'}], auditModel: null, defaultParallel: 1, attemptBudgetMs: 60000, questionIds: ['builtin-pelican'] })
    let run = null
    for (let i=0;i<300;i+=1) { run = (await engine.getRunDetail(started.runId, 0)).snapshot.run; if (['done','failed','interrupted','cancelled'].includes(run.status)) break; await new Promise(r=>setTimeout(r,10)) }
    assert.equal(run.status, 'done', JSON.stringify(run.error))
    assert.equal(seen.timeoutMs, 60000)
    const attempt = (await engine.getRunDetail(started.runId, 0)).snapshot.jobs[0].attempts[0]
    assert.equal(attempt.status, 'failed')
    assert.equal(attempt.error.code, 'timeout')
    assert.equal(attempt.grade.result, 'incomplete')
    assert.equal(attempt.grade.answer, null)
    assert.equal(attempt.output.partial, true)
    assert.equal(attempt.output.finish.kind, 'timeout')
    assert.deepEqual(attempt.output.artifacts.map(item => item.kind).sort(), ['result-file', 'result-image'])
    for (const artifact of attempt.output.artifacts) assert.ok(store.readArtifact(artifact.id).data.length > 0, 'partial artifact survives the cleanup of the temp workspace')
  } finally { engine.shutdown(); rmSync(dir, {recursive:true,force:true}) }
})
