/**
 * Pure-function tests for the card's turn rail.
 *
 * Run with `node --test test/`. Node strips the TypeScript types directly, so
 * the tested module is the one the bundle imports — no separate build.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { pickActiveTurn } from '../src/turn-rail.ts'

test('pickActiveTurn follows the reading line through rendered turns', () => {
  const extents = [
    { id: 'newest', bottom: 100 },
    { id: 'middle', bottom: 260 },
    { id: 'oldest', bottom: 420 },
  ]
  assert.equal(pickActiveTurn(extents, 0), 'newest')
  assert.equal(pickActiveTurn(extents, 99), 'newest')
  assert.equal(pickActiveTurn(extents, 100), 'middle')
  assert.equal(pickActiveTurn(extents, 419), 'oldest')
})

test('pickActiveTurn keeps the last turn past the end and none without turns', () => {
  assert.equal(pickActiveTurn([{ id: 'only', bottom: 80 }], 900), 'only')
  assert.equal(pickActiveTurn([], 0), null)
})
