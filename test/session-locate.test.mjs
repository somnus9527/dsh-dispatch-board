/**
 * Pure Workspace-tree chain used by the Session-header locate action.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { workspaceGroupChain } from '../src/session-locate.ts'

const workspace = (workspaceId, path, sessionIds = []) => ({ workspaceId, path, sessionIds })

test('an unowned Session belongs to the ungrouped bucket', () => {
  assert.deepEqual(workspaceGroupChain([workspace('w1', '/repo', ['s1'])], 's2'), [''])
  assert.deepEqual(workspaceGroupChain([], 's2'), [''])
})

test('a registered Workspace is its own group chain', () => {
  assert.deepEqual(workspaceGroupChain([workspace('w1', '/repo', ['s1'])], 's1'), ['w1'])
})

test('Workspace-tree ancestors run outermost first and use the nearest registered parent', () => {
  const workspaces = [
    workspace('root', '/repo', []),
    workspace('mid', '/repo/app', ['s2']),
    workspace('deep', '/repo/app/web/', ['s3']),
    workspace('other', '/repo/other', ['s4']),
  ]
  assert.deepEqual(workspaceGroupChain(workspaces, 's2'), ['root', 'mid'])
  assert.deepEqual(workspaceGroupChain(workspaces, 's3'), ['root', 'mid', 'deep'])
  assert.deepEqual(workspaceGroupChain(workspaces, 's4'), ['root', 'other'])
})

test('a sibling with a shared name prefix is not an ancestor', () => {
  const workspaces = [
    workspace('app', '/repo/app', ['s1']),
    workspace('app2', '/repo/app2', ['s2']),
  ]
  assert.deepEqual(workspaceGroupChain(workspaces, 's1'), ['app'])
  assert.deepEqual(workspaceGroupChain(workspaces, 's2'), ['app2'])
})

test('Windows separators and trailing slashes compare as directory paths', () => {
  const workspaces = [
    workspace('root', 'C:\\repo\\', []),
    workspace('child', 'C:/repo/sub', ['s1']),
  ]
  assert.deepEqual(workspaceGroupChain(workspaces, 's1'), ['root', 'child'])
})
