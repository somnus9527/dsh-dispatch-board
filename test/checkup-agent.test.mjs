// Host-side regression for the in-container file bridge. Each request is a
// separate process exactly like `docker exec … agent.cjs`; CHECKUP_WORK only
// redirects the fixed /work root to a disposable temp directory for the test.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const AGENT = fileURLToPath(new URL('../sandbox/checkup/agent.cjs', import.meta.url))
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="20" fill="red"/></svg>'

function bridge(work) {
  return (op, args) => {
    const child = spawnSync(process.execPath, [AGENT], {
      input: JSON.stringify({ op, args }), encoding: 'utf8', env: { ...process.env, CHECKUP_WORK: work },
    })
    assert.equal(child.status, 0, child.stderr)
    return JSON.parse(child.stdout)
  }
}

test('sandbox file bridge writes a new nested final.svg instead of mistaking its parent for the target', (t) => {
  const work = mkdtempSync(join(tmpdir(), 'dsh-checkup-agent-'))
  t.after(() => rmSync(work, { recursive: true, force: true }))
  const call = bridge(work)

  // The exact grader path that failed for all three real models: .checkup/
  // does not exist yet, so the bridge must create it and write final.svg.
  const nested = call('write', { path: '.checkup/final.svg', content: SVG })
  assert.equal(nested.ok, true, JSON.stringify(nested))
  assert.equal(nested.path, '.checkup/final.svg')
  assert.equal(nested.created, true)
  assert.equal(nested.bytes, Buffer.byteLength(SVG))
  assert.equal(readFileSync(join(work, '.checkup', 'final.svg'), 'utf8'), SVG)

  const read = call('read', { path: '.checkup/final.svg' })
  assert.equal(read.ok, true)
  assert.equal(read.text, SVG)

  // Several missing levels are created; overwriting the file still works.
  assert.equal(call('write', { path: 'a/b/c.txt', content: 'first' }).ok, true)
  const again = call('write', { path: 'a/b/c.txt', content: 'second' })
  assert.equal(again.ok, true)
  assert.equal(again.created, false)
  assert.equal(again.modified, true)
  assert.equal(readFileSync(join(work, 'a', 'b', 'c.txt'), 'utf8'), 'second')

  // An actually existing directory is still refused as a write target.
  mkdirSync(join(work, 'occupied'))
  const occupied = call('write', { path: 'occupied', content: 'x' })
  assert.deepEqual({ ok: occupied.ok, error: occupied.error }, { ok: false, error: 'is-directory' })

  // Confinement is unchanged for missing targets as well as existing ones.
  assert.equal(call('write', { path: '../outside.txt', content: 'x' }).error, 'path-outside')
  assert.equal(call('write', { path: '/tmp/outside.txt', content: 'x' }).error, 'path-outside')
  assert.equal(call('read', { path: 'a/b/../c.txt' }).error, 'path-outside')

  const snap = call('snapshot', {})
  assert.equal(snap.ok, true)
  assert.ok(snap.files.some(file => file.path === '.checkup/final.svg' && file.type === 'file'))
})

test('sandbox file bridge refuses a symlinked parent for a new nested file', (t) => {
  const work = mkdtempSync(join(tmpdir(), 'dsh-checkup-agent-'))
  const outside = mkdtempSync(join(tmpdir(), 'dsh-checkup-agent-outside-'))
  t.after(() => { rmSync(work, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }) })
  const call = bridge(work)
  mkdirSync(join(work, 'inside'))
  // Node's symlinkSync is available on every supported host; the link targets
  // an existing outside directory and must never be followed.
  symlinkSync(outside, join(work, 'escape'))
  const res = call('write', { path: 'escape/new/deep.txt', content: 'x' })
  assert.equal(res.ok, false)
  assert.equal(res.error, 'symlink-denied')
})
