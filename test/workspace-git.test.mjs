/**
 * Pure rules of the workspace git plate: porcelain-v2 parsing, latest-commit
 * parsing, and the Host reader's cache / fresh / concurrency behaviour.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createWorkspaceGitReader,
  parseCommitLog,
  parsePorcelainV2,
} from '../host/workspace-git.js'

test('porcelain v2 counts staged, unstaged, renamed, conflicted and untracked entries', () => {
  const output = [
    '# branch.oid 0123456789abcdef0123456789abcdef01234567',
    '# branch.head feat/work-plate',
    '# branch.upstream origin/feat/work-plate',
    '# branch.ab +1 -0',
    '1 .M N... 100644 100644 100644 1111111 2222222 src/a.ts',
    '1 M. N... 100644 100644 100644 1111111 2222222 src/b.ts',
    '2 R. N... 100644 100644 100644 1111111 2222222 R100 src/new.ts\tsrc/old.ts',
    'u UU N... 100644 100644 100644 100644 1111111 2222222 3333333 src/conflict.ts',
    '? new file.txt',
    '? untracked-dir/',
    '',
  ].join('\n')
  assert.deepEqual(parsePorcelainV2(output), {
    branch: 'feat/work-plate',
    detached: false,
    oid: '0123456789abcdef0123456789abcdef01234567',
    changes: 6,
  })
})

test('porcelain v2 recognizes detached HEAD and an initial repository', () => {
  assert.deepEqual(parsePorcelainV2('# branch.oid abcdef\n# branch.head (detached)\n'), {
    branch: '',
    detached: true,
    oid: 'abcdef',
    changes: 0,
  })
  assert.deepEqual(parsePorcelainV2('# branch.oid (initial)\n# branch.head main\n'), {
    branch: 'main',
    detached: false,
    oid: null,
    changes: 0,
  })
  assert.equal(parsePorcelainV2('not porcelain'), null)
  assert.equal(parsePorcelainV2(''), null)
})

test('latest-commit output carries the short hash, subject and commit time', () => {
  assert.deepEqual(parseCommitLog('abc1234\u00001700000000\u0000fix: reconcile cards\n'), {
    hash: 'abc1234',
    subject: 'fix: reconcile cards',
    committedAt: 1700000000000,
  })
  assert.equal(parseCommitLog(''), null)
  assert.equal(parseCommitLog('not-a-hash\u00001700000000\u0000subject\n'), null)
  assert.equal(parseCommitLog('abc1234\u0000not-a-time\u0000subject\n'), null)
})

test('the reader caches scans, shares a path across ids, and fresh bypasses the cache', async () => {
  let scans = 0
  const reader = createWorkspaceGitReader({
    ttlMs: 60_000,
    now: () => 1000,
    scan: async () => {
      scans += 1
      return { state: 'git', branch: 'main', detached: false, changes: 0, commit: null }
    },
  })
  const rows = [
    { workspaceId: 'w1', path: '/one' },
    { workspaceId: 'w2', path: '/two' },
    { workspaceId: 'w3', path: '/one' },
  ]
  const first = await reader.read(rows)
  assert.deepEqual(Object.keys(first).sort(), ['w1', 'w2', 'w3'])
  assert.equal(scans, 2)
  assert.equal(first.w1.branch, 'main')
  assert.equal(first.w3.state, 'git')

  await reader.read(rows)
  assert.equal(scans, 2, 'a read inside the TTL reuses the cached scan')

  await reader.read(rows, { fresh: true })
  assert.equal(scans, 4, 'fresh ignores the cache')

  reader.clear()
  await reader.read(rows)
  assert.equal(scans, 6, 'clear drops every cached path')
})

test('the reader bounds concurrent scans and keeps every result', async () => {
  let active = 0
  let peak = 0
  const pending = []
  const reader = createWorkspaceGitReader({
    ttlMs: 0,
    concurrency: 2,
    scan: (path) => new Promise((resolve) => {
      active += 1
      peak = Math.max(peak, active)
      pending.push(() => {
        active -= 1
        resolve({ state: 'git', branch: path, detached: false, changes: 0, commit: null })
      })
    }),
  })
  const rows = Array.from({ length: 5 }, (_, index) => ({ workspaceId: `w${index}`, path: `/p${index}` }))
  const reading = reader.read(rows)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(pending.length, 2, 'only two scans start at once')

  while (pending.length > 0) {
    pending.shift()()
    await new Promise(resolve => setImmediate(resolve))
  }
  const result = await reading
  assert.equal(peak, 2)
  assert.equal(Object.keys(result).length, 5)
  assert.equal(result.w4.branch, '/p4')
})

test('a throwing scan becomes a quiet error state instead of rejecting the map', async () => {
  const reader = createWorkspaceGitReader({
    ttlMs: 0,
    scan: async () => { throw new Error('git exploded') },
  })
  const result = await reader.read([{ workspaceId: 'w1', path: '/one' }])
  assert.deepEqual(result, { w1: { state: 'error' } })
})
