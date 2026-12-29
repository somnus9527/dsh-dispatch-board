import assert from 'node:assert/strict'
import test from 'node:test'
import { ReconcileQueue } from '../src/reconcile-queue.ts'

const tick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms))

test('cold reconcile queue coalesces ids and bounds concurrency', async () => {
  const started = []
  const releases = new Map()
  let peak = 0
  const queue = new ReconcileQueue({
    concurrency: 2,
    gapMs: 2,
    run(id) {
      started.push(id)
      peak = Math.max(peak, releases.size + 1)
      let release
      const promise = new Promise(resolve => { release = resolve })
      releases.set(id, release)
      return promise.finally(() => { releases.delete(id) })
    },
  })
  queue.enqueue(['a', 'b', 'a', 'c', 'b'])
  await tick(8)
  assert.deepEqual(started, ['a', 'b'], 'only the configured concurrency starts at first')
  assert.equal(peak, 2)
  releases.get('a')()
  await tick(15)
  assert.deepEqual(started, ['a', 'b', 'c'], 'the freed slot takes the next unique id, once')
  releases.get('b')()
  releases.get('c')()
  await tick(15)
  assert.equal(queue.size, 0)
  queue.dispose()
})

test('cancelling a queued cold session prevents a stale background reconcile', async () => {
  const started = []
  const queue = new ReconcileQueue({
    concurrency: 1,
    gapMs: 2,
    run(id) { started.push(id) },
  })
  queue.enqueue(['old-1', 'hot', 'old-2'])
  queue.cancel('hot')
  await tick(25)
  assert.deepEqual(started, ['old-1', 'old-2'])
  assert.equal(queue.size, 0)
  queue.dispose()
})

test('a rejected cold reconcile frees its slot and dispose stops pending work', async () => {
  const started = []
  const queue = new ReconcileQueue({
    concurrency: 1,
    gapMs: 5,
    run(id) {
      started.push(id)
      if (id === 'bad') throw new Error('offline')
    },
  })
  queue.enqueue(['bad', 'next', 'never'])
  await tick(12)
  assert.deepEqual(started, ['bad', 'next'], 'an error releases the slot and the queue continues')
  queue.dispose()
  queue.enqueue(['after-dispose'])
  await tick(10)
  assert.deepEqual(started, ['bad', 'next'])
  assert.equal(queue.size, 0)
})
