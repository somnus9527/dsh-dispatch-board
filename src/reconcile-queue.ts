/**
 * Low-priority work queue for background Session reconciliation.
 *
 * Active cards must never wait behind a full ledger sweep.  This queue owns
 * only the cold half: it keeps at most `concurrency` reconciliations in
 * flight, yields between starts, and coalesces duplicate ids.  Hot sessions
 * call `SessionMirror.ensure()` directly instead of entering this queue.
 */
export interface ReconcileQueueOptions {
  run: (sessionId: string) => unknown
  concurrency?: number
  gapMs?: number
  setTimer?: (callback: () => void, ms: number) => any
  clearTimer?: (handle: any) => void
}

export class ReconcileQueue {
  private readonly run: (sessionId: string) => unknown
  private readonly concurrency: number
  private readonly gapMs: number
  private readonly setTimer: (callback: () => void, ms: number) => any
  private readonly clearTimer: (handle: any) => void
  private readonly pending: string[] = []
  private readonly queued = new Set<string>()
  private readonly active = new Set<string>()
  private timer: any = null
  private stopped = false

  constructor(options: ReconcileQueueOptions) {
    this.run = options.run
    const concurrency = options.concurrency ?? 2
    this.concurrency = Number.isFinite(concurrency) && concurrency >= 1 ? Math.floor(concurrency) : 2
    const gapMs = options.gapMs ?? 40
    this.gapMs = Number.isFinite(gapMs) && gapMs >= 0 ? Math.floor(gapMs) : 40
    this.setTimer = options.setTimer ?? ((callback, ms) => setTimeout(callback, ms))
    this.clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle))
  }

  /** Append ids not already pending or running; duplicates coalesce. */
  enqueue(ids: readonly string[]): void {
    if (this.stopped) return
    let added = false
    for (const id of ids) {
      if (typeof id !== 'string' || id.length === 0) continue
      if (this.queued.has(id) || this.active.has(id)) continue
      this.queued.add(id)
      this.pending.push(id)
      added = true
    }
    if (added) this.schedule(this.gapMs)
  }

  /**
   * Drop an id that has not started yet, for example because its Session just
   * became hot and was handed to the immediate queue instead.
   */
  cancel(id: string): void {
    this.queued.delete(id)
  }

  /** Stop scheduling and forget pending work; already-running calls settle harmlessly. */
  dispose(): void {
    this.stopped = true
    this.pending.length = 0
    this.queued.clear()
    if (this.timer !== null) {
      this.clearTimer(this.timer)
      this.timer = null
    }
  }

  /** Pending plus in-flight ids, for diagnostics and tests. */
  get size(): number {
    return this.queued.size + this.active.size
  }

  private schedule(delay: number): void {
    if (this.stopped || this.timer !== null || this.pending.length === 0 || this.active.size >= this.concurrency) return
    this.timer = this.setTimer(() => {
      this.timer = null
      this.pump()
    }, delay)
  }

  private pump(): void {
    if (this.stopped) return
    while (this.active.size < this.concurrency && this.pending.length > 0) {
      const id = this.pending.shift() as string
      if (!this.queued.has(id)) continue
      this.queued.delete(id)
      this.active.add(id)
      let task: Promise<unknown>
      try {
        task = Promise.resolve(this.run(id))
      } catch (error) {
        task = Promise.reject(error)
      }
      void task.catch(() => undefined).finally(() => {
        this.active.delete(id)
        if (!this.stopped) this.schedule(this.gapMs)
      })
    }
  }
}
