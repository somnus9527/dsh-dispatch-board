/**
 * Pure rules of the workspace task filter: persisted-shape normalization,
 * status bucket folding, and the priority that picks one tag per workspace.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  WORKSPACE_TAG_MAX_WIDTH,
  WORKSPACE_TAG_MIN_WIDTH,
  WORKSPACE_TAG_STATES,
  WORKSPACE_TAG_STATUSES,
  addWorkspaceFilterId,
  clampWorkspaceTagWidth,
  moveWorkspaceTag,
  normalizeWorkspaceFilterIds,
  orderWorkspaceTags,
  pickWorkspaceTagStatus,
  removeWorkspaceFilterIds,
  workspaceTagBucket,
  workspaceTagHeat,
} from '../src/workspace-filter.ts'

test('stored workspace filters normalize to unique non-empty strings', () => {
  assert.deepEqual(normalizeWorkspaceFilterIds(['w1', '', 'w2', 'w1', 7, null, 'w3']), ['w1', 'w2', 'w3'])
  assert.deepEqual(normalizeWorkspaceFilterIds(undefined), [])
  assert.deepEqual(normalizeWorkspaceFilterIds('w1'), [])
  assert.deepEqual(normalizeWorkspaceFilterIds({ 0: 'w1' }), [])
})

test('queued shares the running bucket and unknown statuses are dropped', () => {
  assert.equal(workspaceTagBucket('queued'), 'running')
  assert.equal(workspaceTagBucket('running'), 'running')
  assert.equal(workspaceTagBucket('needs-input'), 'needs-input')
  assert.equal(workspaceTagBucket('failed'), 'failed')
  assert.equal(workspaceTagBucket('done'), 'done')
  assert.equal(workspaceTagBucket('stopped'), 'stopped')
  assert.equal(workspaceTagBucket('mystery'), null)
})

test('one workspace with mixed task states picks the highest priority once', () => {
  const all = ['stopped', 'done', 'running', 'failed', 'needs-input']
  let picked
  for (const bucket of all) picked = pickWorkspaceTagStatus(picked, workspaceTagBucket(bucket))
  assert.equal(picked, 'needs-input')

  assert.equal(pickWorkspaceTagStatus(undefined, 'done'), 'done')
  assert.equal(pickWorkspaceTagStatus(pickWorkspaceTagStatus(undefined, 'running'), 'failed'), 'failed')
  assert.equal(pickWorkspaceTagStatus(pickWorkspaceTagStatus(undefined, 'done'), 'running'), 'running')
  assert.equal(pickWorkspaceTagStatus(pickWorkspaceTagStatus(undefined, 'stopped'), 'done'), 'done')
  assert.equal(pickWorkspaceTagStatus('running', null), 'running')
  assert.deepEqual(WORKSPACE_TAG_STATUSES, ['needs-input', 'running', 'failed', 'done', 'stopped'])
})

test('a dispatch adds to the union and a block clear only removes its own ids', () => {
  const selected = addWorkspaceFilterId(addWorkspaceFilterId(['w1'], 'w2'), 'w1')
  assert.deepEqual(selected, ['w1', 'w2'])
  assert.deepEqual(selected.filter(id => id === 'w1').length, 1)
  assert.deepEqual(normalizeWorkspaceFilterIds(addWorkspaceFilterId([], 'w4')), ['w4'])
  assert.deepEqual(removeWorkspaceFilterIds(['w1', 'w2', 'w3'], ['w2']), ['w1', 'w3'])
  assert.deepEqual(removeWorkspaceFilterIds(['w1', 'w2'], new Set(['w1'])), ['w2'])
})

test('workspace tag width stays at 200 or above and never exceeds the measured room', () => {
  assert.equal(WORKSPACE_TAG_MIN_WIDTH, 200)
  assert.equal(clampWorkspaceTagWidth(0, 800), 200)
  assert.equal(clampWorkspaceTagWidth(199, 800), 200)
  assert.equal(clampWorkspaceTagWidth(430, 800), 430)
  assert.equal(clampWorkspaceTagWidth(900, 800), 800)
  assert.equal(clampWorkspaceTagWidth(900, 120), 200)
  assert.equal(clampWorkspaceTagWidth(5000, 5000), WORKSPACE_TAG_MAX_WIDTH)
  assert.equal(clampWorkspaceTagWidth(600.4, 900), 600)
  assert.equal(clampWorkspaceTagWidth(Number.NaN, 800), WORKSPACE_TAG_MIN_WIDTH)
})

test('the idle state follows the five task buckets in the grouped panel', () => {
  assert.deepEqual(WORKSPACE_TAG_STATES, ['needs-input', 'running', 'failed', 'done', 'stopped', 'idle'])
})

test('workspace heat follows recency and frequency', () => {
  const now = 1_800_000_000_000
  const day = 86_400_000
  assert.equal(workspaceTagHeat({ lastUsedAt: 0, uses: 9 }, now), 0)
  assert.ok(workspaceTagHeat({ lastUsedAt: now, uses: 1 }, now)
    > workspaceTagHeat({ lastUsedAt: now - day, uses: 1 }, now))
  assert.ok(workspaceTagHeat({ lastUsedAt: now - day, uses: 10 }, now)
    > workspaceTagHeat({ lastUsedAt: now - day, uses: 1 }, now))
  // Used repeatedly this week beats a one-off used shortly afterwards.
  assert.ok(workspaceTagHeat({ lastUsedAt: now - 2 * day, uses: 8 }, now)
    > workspaceTagHeat({ lastUsedAt: now - day, uses: 0 }, now))
  // A week of silence halves the recency weight.
  assert.ok(Math.abs(workspaceTagHeat({ lastUsedAt: now - 7 * day, uses: 0 }, now) - 0.5) < 1e-9)
})

test('automatic ordering blends recency with a frequency boost', () => {
  const now = 1_800_000_000_000
  const rows = ['old', 'quiet', 'busy', 'recent', 'never'].map(workspaceId => ({ workspaceId }))
  const usages = new Map([
    ['old', { lastUsedAt: now - 30 * 86_400_000, uses: 20 }],
    ['quiet', { lastUsedAt: now - 86_400_000, uses: 0 }],
    ['busy', { lastUsedAt: now - 2 * 86_400_000, uses: 15 }],
    ['recent', { lastUsedAt: now - 60_000, uses: 1 }],
    ['never', { lastUsedAt: 0, uses: 0 }],
  ])
  const ordered = orderWorkspaceTags(rows, usages, now).map(row => row.workspaceId)
  assert.equal(ordered[0], 'busy', 'frequent recent use is the hottest workspace')
  assert.equal(ordered.at(-1), 'never')
  assert.ok(ordered.indexOf('recent') < ordered.indexOf('quiet'), 'a fresh single use outranks a stale quiet one')
  assert.ok(ordered.indexOf('quiet') < ordered.indexOf('old'), 'recency decay outranks old frequency')
})

test('a manual workspace order replaces the automatic order, and new ids append', () => {
  const now = 1_800_000_000_000
  const rows = ['a', 'b', 'c', 'd'].map(workspaceId => ({ workspaceId }))
  const usages = new Map([
    ['a', { lastUsedAt: now, uses: 10 }],
    ['b', { lastUsedAt: now - 10_000, uses: 1 }],
    ['c', { lastUsedAt: now - 20_000, uses: 1 }],
    ['d', { lastUsedAt: 0, uses: 0 }],
  ])
  assert.ok(orderWorkspaceTags(rows, usages, now).map(row => row.workspaceId).indexOf('b')
    < orderWorkspaceTags(rows, usages, now).map(row => row.workspaceId).indexOf('c'))
  // Manual order wins even if it contradicts the automatic heat.
  const manual = orderWorkspaceTags(rows, usages, now, ['c', 'a', 'gone']).map(row => row.workspaceId)
  assert.deepEqual(manual, ['c', 'a', 'b', 'd'])
  assert.deepEqual(orderWorkspaceTags(rows, usages, now, []).map(row => row.workspaceId)[0], 'a')
  const grown = [...rows, { workspaceId: 'new' }]
  assert.deepEqual(orderWorkspaceTags(grown, usages, now, ['c', 'a']).map(row => row.workspaceId),
    ['c', 'a', 'b', 'd', 'new'])
})

test('moving one workspace tag before or after a target never loses an id', () => {
  assert.deepEqual(moveWorkspaceTag(['a', 'b', 'c', 'd'], 'd', 'b', false), ['a', 'd', 'b', 'c'])
  assert.deepEqual(moveWorkspaceTag(['a', 'b', 'c', 'd'], 'a', 'b', true), ['b', 'a', 'c', 'd'])
  assert.deepEqual(moveWorkspaceTag(['a', 'b'], 'a', 'a', true), ['a', 'b'])
  assert.deepEqual(moveWorkspaceTag(['a', 'b'], 'gone', 'b', true), ['a', 'b'])
  assert.deepEqual(moveWorkspaceTag(['a', 'b'], 'a', 'gone', true), ['a', 'b'])
})
