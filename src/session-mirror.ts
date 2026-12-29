/**
 * Per-Session synchroniser that mirrors an authoritative DSH Session onto one
 * dispatch card.
 *
 * A SessionMirror owns at most one in-flight reconciliation per sessionId,
 * follows the live event stream while the Session (or its card) has work, and
 * catches up the durable log by cursor whenever events were missed.  Network
 * errors never mark a turn failed: failure is either an authoritative
 * `turn/end error`, an explicit Host rejection handled by the Board, or an
 * idle confirmation.  All IO and callbacks are injected for unit testing.
 */
import {
  applySessionEvent,
  planCatchUp,
} from './session-projection.ts'
import type {
  ProjectionApplyResult,
  ProjectionContext,
  ProjectionState,
  ProjectionTurn,
  ThreadSync,
  TurnOrigin,
} from './session-projection.ts'
import { turnIsActive } from './session-projection.ts'

export interface MirrorRemote {
  state(request: { sessionId: string }): Promise<any>
  events(request: {
    address: { kind: 'session'; sessionId: string }
    throughSeq?: number
    beforeSeq?: number
    maxMessages?: number
    turnWindow?: { minMessages: number; minTurns: number }
  }): Promise<any>
  follow(request: {
    address: { kind: 'session'; sessionId: string }
    activate?: true
    assistantStream?: true
    maxMessages?: number
    turnWindow?: { minMessages: number; minTurns: number }
  }, signal?: AbortSignal): AsyncIterable<any>
}

export interface MirrorThread {
  id: string
  sessionId?: string
  filed?: boolean
  updatedAt?: number
  turns: ProjectionTurn[]
  sync?: ThreadSync
  pendingKey?: string
  [key: string]: any
}

export interface MirrorStatus {
  running?: boolean
  pending?: boolean
}

export interface MirrorClock {
  now(): number
  setTimeout(callback: () => void, ms: number): any
  clearTimeout(handle: any): void
}

export interface MirrorPatchInfo {
  projectionChanged: boolean
  cursorChanged: boolean
  stateChanged: boolean
  eventsApplied: number
  bootstrap?: boolean
  backfill?: boolean
  live?: boolean
  syncing?: boolean
  error?: string
}

export interface MirrorApplyInfo {
  live: boolean
  backfill: boolean
  silent: boolean
}

export interface SessionMirrorOptions {
  remote: MirrorRemote
  getOwnerThread: (sessionId: string) => MirrorThread | undefined
  getStatus?: (sessionId: string) => MirrorStatus | undefined
  onApplyEvent?: (
    sessionId: string,
    thread: MirrorThread,
    event: any,
    result: ProjectionApplyResult,
    info: MirrorApplyInfo,
  ) => void
  onPatch?: (sessionId: string, thread: MirrorThread | undefined, info: MirrorPatchInfo) => void
  onError?: (sessionId: string, error: unknown) => void
  /**
   * Whether one active turn still needs its transient process feed rebuilt.
   * The feed is in-memory UI state, so a fresh panel starts without it even
   * though the durable cursor has already passed this turn's earlier events.
   */
  needsProcessReplay?: (sessionId: string, thread: MirrorThread, turn: ProjectionTurn) => boolean
  /** Receives this active turn's durable events, oldest first, for display-only folding. */
  onProcessReplay?: (sessionId: string, thread: MirrorThread, turn: ProjectionTurn, events: readonly any[]) => void
  /** Opening/reconnect baseline for the transient assistant text stream. */
  onAssistantStreamBaseline?: (sessionId: string, baseline: any) => void
  /** One live start/chunk/end frame of the transient assistant text stream. */
  onAssistantStream?: (sessionId: string, frame: any) => void
  /** A dropped stream cannot be trusted to keep showing its last preview. */
  onAssistantStreamReset?: (sessionId: string) => void
  clock?: MirrorClock
  createId?: () => string
  labels?: () => Partial<ProjectionContext>
  pageSize?: number
  bootstrapPages?: number
  catchUpPages?: number
  followTailMessages?: number
  followTurnWindow?: { minMessages: number; minTurns: number }
  followRetryBaseMs?: number
  followRetryMaxMs?: number
  stateRetryBaseMs?: number
  stateRetryMaxMs?: number
}

interface AuthorityState {
  cursor: number
  active: boolean
  running: boolean
  queue: readonly any[] | null
  queueLength: number
  pendingInput: readonly any[]
}

interface FollowToken {
  cancelled: boolean
  abort: AbortController
  generation: number
}

interface SessionRecord {
  sessionId: string
  attempted: boolean
  syncing: boolean
  state?: AuthorityState
  error?: string
  followError?: string
  ownerId?: string
  promise?: Promise<void>
  queued: boolean
  coalesceOpen?: boolean
  generation: number
  follow?: FollowToken
  followAttempts: number
  followReconnecting: boolean
  reconnectTimer?: any
  retryTimer?: any
  retryAttempts: number
  currentAgentTurn?: number
  currentTurnOpen?: boolean
  answers: Record<string, Record<number, string>>
  lastSyncedAt?: number
}

interface CatchUpInfo {
  eventsApplied: number
  projectionChanged: boolean
  cursorChanged: boolean
  bootstrap: boolean
  incomplete: boolean
  backfill: boolean
  hasContent: boolean
}

const DEFAULT_PAGE_SIZE = 400
const DEFAULT_BOOTSTRAP_PAGES = 24
const DEFAULT_CATCHUP_PAGES = 24
const DEFAULT_FOLLOW_TAIL_MESSAGES = 500
const DEFAULT_FOLLOW_TURN_WINDOW = { minMessages: 1, minTurns: 4 }
const DEFAULT_FOLLOW_RETRY_BASE_MS = 500
const DEFAULT_FOLLOW_RETRY_MAX_MS = 10_000
const DEFAULT_STATE_RETRY_BASE_MS = 1_000
const DEFAULT_STATE_RETRY_MAX_MS = 15_000
const DEFAULT_PROCESS_REPLAY_PAGES = 24

const defaultClock: MirrorClock = {
  now: () => Date.now(),
  setTimeout(callback, ms) {
    const handle = setTimeout(callback, ms)
    if (handle !== null && typeof handle === 'object' && typeof (handle as any).unref === 'function') {
      (handle as any).unref()
    }
    return handle
  },
  clearTimeout(handle) {
    clearTimeout(handle)
  },
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message
  if (typeof error === 'string' && error.length > 0) return error
  if (error !== null && typeof error === 'object') {
    const record = error as any
    if (typeof record.message === 'string' && record.message.length > 0) return record.message
    if (typeof record.error?.message === 'string' && record.error.message.length > 0) return record.error.message
    if (typeof record.code === 'string' && record.code.length > 0) return record.code
  }
  return 'session sync failed'
}

function unwrapRemote(value: any): any {
  if (value !== null && typeof value === 'object' && value.ok === true && Object.prototype.hasOwnProperty.call(value, 'value')) {
    return value.value
  }
  return value
}

function normalizeState(raw: any): AuthorityState {
  const value = unwrapRemote(raw) ?? {}
  const queue = Array.isArray(value.queue) ? value.queue : null
  const pendingInput = Array.isArray(value.pendingInput) ? value.pendingInput : []
  // DSH's next-step inbox includes automatic context injections alongside
  // queued prompts and steering messages. A context item is not work waiting
  // for the Session, so it must not keep a finished card queued forever.
  // States from older DSH versions may omit placement; keep counting those.
  const queueLength = queue === null
    ? 0
    : queue.filter(item => item?.placement !== 'context').length
  return {
    cursor: typeof value.cursor === 'number' && Number.isFinite(value.cursor) ? Math.trunc(value.cursor) : -1,
    active: value.active === true,
    running: value.running === true,
    queue,
    queueLength,
    pendingInput,
  }
}

function extractEvents(page: any): any[] {
  const value = unwrapRemote(page) ?? {}
  const records = Array.isArray(value.records) ? value.records : []
  const events: any[] = []
  for (const record of records) {
    const event = record?.event ?? record
    if (event && typeof event === 'object' && typeof event.seq === 'number') events.push(event)
  }
  return events
}

function sortUniqueEvents(events: readonly any[]): any[] {
  const map = new Map<number, any>()
  for (const event of events) {
    if (!event || typeof event.seq !== 'number' || !Number.isFinite(event.seq)) continue
    if (!map.has(event.seq)) map.set(event.seq, event)
  }
  return [...map.entries()].sort((left, right) => left[0] - right[0]).map(([, event]) => event)
}

/**
 * One Session's mirror.  See docs/session-mirror-plan.md §5–§6.
 */
export class SessionMirror {
  private readonly options: SessionMirrorOptions
  private readonly clock: MirrorClock
  private readonly records = new Map<string, SessionRecord>()
  private disposed = false

  constructor(options: SessionMirrorOptions) {
    this.options = options
    this.clock = options.clock ?? defaultClock
  }

  /** Create (or fetch) the per-Session record, without starting IO. */
  private record(sessionId: string): SessionRecord {
    const existing = this.records.get(sessionId)
    if (existing !== undefined) return existing
    const rec: SessionRecord = {
      sessionId,
      attempted: false,
      syncing: false,
      queued: false,
      generation: 0,
      followAttempts: 0,
      followReconnecting: false,
      retryAttempts: 0,
      answers: {},
    }
    this.records.set(sessionId, rec)
    return rec
  }

  private alive(rec: SessionRecord, generation: number): boolean {
    return !this.disposed && rec.generation === generation && this.records.get(rec.sessionId) === rec
  }

  private aliveToken(rec: SessionRecord, token: FollowToken): boolean {
    return !this.disposed && !token.cancelled && rec.generation === token.generation
      && rec.follow === token && this.records.get(rec.sessionId) === rec
  }

  private statusOf(sessionId: string): MirrorStatus | undefined {
    try {
      return this.options.getStatus?.(sessionId)
    } catch {
      return undefined
    }
  }

  private labels(): Partial<ProjectionContext> {
    try {
      return this.options.labels?.() ?? {}
    } catch {
      return {}
    }
  }

  /** Authority snapshot for UI derivation, or undefined before first attempt. */
  authority(sessionId: string, status?: MirrorStatus): {
    known: boolean
    running?: boolean
    pending?: boolean
    queueLength?: number
    syncing?: boolean
    interrupted?: boolean
    unknown?: boolean
    error?: string
    syncedAt?: number
  } | undefined {
    const rec = this.records.get(sessionId)
    if (rec === undefined || !rec.attempted) return undefined
    const liveStatus = status ?? this.statusOf(sessionId)
    const pending = liveStatus?.pending === true
      || (rec.state?.pendingInput.length ?? 0) > 0
    const interrupted = rec.error !== undefined || rec.followError !== undefined
    const error = rec.error ?? rec.followError
    if (rec.state === undefined) {
      const knownByStatus = liveStatus?.running === true || pending
      return {
        known: knownByStatus,
        running: liveStatus?.running === true,
        pending,
        queueLength: 0,
        syncing: rec.syncing || rec.followReconnecting || rec.attempted,
        interrupted,
        unknown: !knownByStatus && error !== undefined,
        ...(error === undefined ? {} : { error }),
        ...(rec.lastSyncedAt === undefined ? {} : { syncedAt: rec.lastSyncedAt }),
      }
    }
    return {
      known: true,
      running: rec.state.running === true || liveStatus?.running === true,
      pending,
      queueLength: rec.state.queueLength,
      syncing: rec.syncing || rec.followReconnecting,
      interrupted,
      ...(error === undefined ? {} : { error }),
      ...(rec.lastSyncedAt === undefined ? {} : { syncedAt: rec.lastSyncedAt }),
    }
  }

  /** Whether the latest known authority has the Session working. */
  isRunning(sessionId: string): boolean {
    const rec = this.records.get(sessionId)
    return rec?.state?.running === true || this.statusOf(sessionId)?.running === true
  }

  /** Latest agentTurn observed for a Session, for steer/history helpers. */
  currentAgentTurn(sessionId: string): number | undefined {
    return this.records.get(sessionId)?.currentAgentTurn
  }

  /** Idempotent trigger: reconcile one Session (single-flight per sessionId). */
  ensure(sessionId: string): Promise<void> {
    return this.reconcileSession(sessionId)
  }

  /** Single-flight reconciliation of one Session. */
  reconcileSession(sessionId: string): Promise<void> {
    if (this.disposed || typeof sessionId !== 'string' || sessionId.length === 0) return Promise.resolve()
    const rec = this.record(sessionId)
    rec.attempted = true
    rec.syncing = true
    if (rec.promise !== undefined) {
      // Concurrent calls in the same tick see the same in-flight pass; a later
      // call queues exactly one follow-up pass so fresh state is not missed.
      if (rec.coalesceOpen !== true) rec.queued = true
      return rec.promise
    }
    const generation = rec.generation
    rec.coalesceOpen = true
    queueMicrotask(() => {
      if (rec.promise !== undefined || !this.disposed) rec.coalesceOpen = false
    })
    this.notifyPatch(rec, this.ownerOf(sessionId), {
      projectionChanged: false,
      cursorChanged: false,
      stateChanged: true,
      eventsApplied: 0,
      syncing: true,
    })
    const run = (async () => {
      try {
        do {
          rec.queued = false
          if (!this.alive(rec, generation)) break
          await this.reconcileOnce(rec, generation)
        } while (rec.queued && this.alive(rec, generation))
      } catch (error) {
        if (this.alive(rec, generation)) {
          rec.error = errorMessage(error)
          this.notifyPatch(rec, this.ownerOf(sessionId), {
            projectionChanged: false,
            cursorChanged: false,
            stateChanged: true,
            eventsApplied: 0,
            error: rec.error,
          })
          this.scheduleStateRetry(rec, generation)
        }
      } finally {
        if (rec.generation === generation) {
          rec.promise = undefined
          rec.coalesceOpen = false
          rec.syncing = false
          if (!this.disposed) {
            this.notifyPatch(rec, this.ownerOf(sessionId), {
              projectionChanged: false,
              cursorChanged: false,
              stateChanged: true,
              eventsApplied: 0,
              syncing: false,
              ...(rec.error === undefined ? {} : { error: rec.error }),
            })
          }
        }
      }
    })()
    rec.promise = run
    return run
  }

  private ownerOf(sessionId: string): MirrorThread | undefined {
    try {
      return this.options.getOwnerThread(sessionId)
    } catch {
      return undefined
    }
  }

  private async reconcileOnce(rec: SessionRecord, generation: number): Promise<void> {
    const sessionId = rec.sessionId
    let rawState: any
    try {
      rawState = await this.options.remote.state({ sessionId })
    } catch (error) {
      if (!this.alive(rec, generation)) return
      rec.error = errorMessage(error)
      rec.retryAttempts += 1
      this.notifyPatch(rec, this.ownerOf(sessionId), {
        projectionChanged: false,
        cursorChanged: false,
        stateChanged: true,
        eventsApplied: 0,
        error: rec.error,
      })
      this.scheduleStateRetry(rec, generation)
      return
    }
    if (!this.alive(rec, generation)) return
    rec.state = normalizeState(rawState)
    rec.error = undefined
    rec.retryAttempts = 0
    if (rec.retryTimer !== undefined) {
      this.clock.clearTimeout(rec.retryTimer)
      rec.retryTimer = undefined
    }
    rec.lastSyncedAt = this.clock.now()
    const thread = this.ownerOf(sessionId)
    if (thread === undefined) {
      this.releaseFollow(rec)
      this.notifyPatch(rec, undefined, {
        projectionChanged: false,
        cursorChanged: false,
        stateChanged: true,
        eventsApplied: 0,
      })
      return
    }
    this.bindOwner(rec, thread)
    let info: CatchUpInfo
    try {
      info = await this.catchUpOrBootstrap(rec, thread, rec.state, generation)
    } catch (error) {
      if (!this.alive(rec, generation)) return
      rec.error = errorMessage(error)
      rec.retryAttempts += 1
      this.notifyPatch(rec, thread, {
        projectionChanged: false,
        cursorChanged: false,
        stateChanged: true,
        eventsApplied: 0,
        error: rec.error,
      })
      this.scheduleErrorRetry(rec, generation)
      return
    }
    if (!this.alive(rec, generation)) return

    // Re-sample authority after applying events: a finished turn is reflected
    // here even without a Session UI status event.  A second read also picks
    // up a cursor that advanced while the catch-up pages were in flight.
    if (info.eventsApplied > 0 || info.backfill) {
      try {
        const rawLatest = await this.options.remote.state({ sessionId })
        if (!this.alive(rec, generation)) return
        rec.state = normalizeState(rawLatest)
        rec.error = undefined
        rec.lastSyncedAt = this.clock.now()
      } catch (error) {
        if (!this.alive(rec, generation)) return
        rec.error = errorMessage(error)
        this.scheduleErrorRetry(rec, generation)
      }
    } else if (rec.state.cursor > (thread.sync?.cursor ?? -1)) {
      // Cursor advanced between the read and the catch-up (another client's
      // prompt).  Leave the next tick to fetch it rather than spinning here.
      rec.queued = true
    }
    if (thread.sync !== undefined) {
      thread.sync.syncedAt = rec.lastSyncedAt ?? this.clock.now()
      thread.sync.running = rec.state.running === true
      thread.sync.pending = rec.state.pendingInput.length > 0 || this.statusOf(sessionId)?.pending === true
    }
    // The process feed is presentation-only transient state.  A freshly
    // mounted panel has none for a turn that was already running when its
    // durable cursor was saved, so rebuild it from that turn's prompt before
    // the live stream starts.  This never moves the projection cursor or
    // re-applies events to the turns above.
    await this.replayProcessFeeds(rec, thread, generation)
    if (!this.alive(rec, generation)) return
    this.notifyPatch(rec, thread, {
      projectionChanged: info.projectionChanged,
      cursorChanged: info.cursorChanged,
      stateChanged: true,
      eventsApplied: info.eventsApplied,
      bootstrap: info.bootstrap,
      backfill: info.backfill,
    })
    if (this.needsFollow(rec, thread)) this.startFollow(rec)
    else this.releaseFollow(rec)
  }

  /**
   * Rebuild in-memory process rows for active turns that lack them.
   *
   * Reads the durable log from each turn's prompt through the cursor already
   * folded into the projection.  The callback only feeds presentation state;
   * failures leave the turn eligible for the next reconciliation.
   */
  private async replayProcessFeeds(rec: SessionRecord, thread: MirrorThread, generation: number): Promise<void> {
    const needs = this.options.needsProcessReplay
    const replay = this.options.onProcessReplay
    if (needs === undefined || replay === undefined) return
    for (const turn of [...thread.turns]) {
      if (!turnIsActive(turn) || typeof turn.promptSeq !== 'number') continue
      let wanted = false
      try {
        wanted = needs(rec.sessionId, thread, turn)
      } catch {
        wanted = false
      }
      if (!wanted) continue
      const through = thread.sync?.cursor
      let events: any[] = []
      if (typeof through === 'number' && through >= turn.promptSeq) {
        try {
          events = await this.fetchProcessEvents(rec, turn.promptSeq, through, generation)
        } catch {
          // Presentation recovery is best effort; leave it pending for retry.
          continue
        }
        if (!this.alive(rec, generation)) return
      }
      try {
        replay(rec.sessionId, thread, turn, events)
      } catch {
        // A broken presentation callback must never break synchronization.
      }
    }
  }

  /** Read every durable event in `[fromSeq, throughSeq]`, oldest first. */
  private async fetchProcessEvents(
    rec: SessionRecord,
    fromSeq: number,
    throughSeq: number,
    generation: number,
  ): Promise<any[]> {
    const pageSize = this.options.pageSize ?? DEFAULT_PAGE_SIZE
    const maxPages = this.options.bootstrapPages ?? DEFAULT_PROCESS_REPLAY_PAGES
    const pages: any[][] = []
    let beforeSeq: number | undefined
    for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
      const page = await this.fetchEvents(rec, {
        throughSeq,
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages: pageSize,
      })
      if (!this.alive(rec, generation)) return []
      pages.push(page.events)
      if (page.events.length === 0 || page.hasMore !== true) break
      const earliest = page.events[0]?.seq
      if (typeof earliest !== 'number' || earliest <= fromSeq) break
      beforeSeq = earliest
    }
    return sortUniqueEvents(pages.flat())
      .filter(event => typeof event.seq === 'number' && event.seq >= fromSeq && event.seq <= throughSeq)
  }

  private bindOwner(rec: SessionRecord, thread: MirrorThread): void {
    if (rec.ownerId === thread.id) return
    rec.ownerId = thread.id
    rec.answers = {}
    const active = [...thread.turns].reverse().find(turn => turnIsActive(turn))
    const last = [...thread.turns].reverse().find(turn => typeof turn.agentTurn === 'number')
    rec.currentAgentTurn = active?.agentTurn ?? last?.agentTurn
    rec.currentTurnOpen = active !== undefined
  }

  private needsFollow(rec: SessionRecord, thread: MirrorThread): boolean {
    const status = this.statusOf(rec.sessionId)
    if (status?.running === true || status?.pending === true) return true
    if (rec.state?.running === true) return true
    if (rec.state?.pendingInput.length) return true
    if ((rec.state?.queueLength ?? 0) > 0) return true
    if (thread.pendingKey !== undefined) return true
    if (thread.turns.some(turn => turnIsActive(turn) || turn.stopRequestedAt !== undefined)) return true
    return false
  }

  private notifyPatch(rec: SessionRecord, thread: MirrorThread | undefined, patch: Omit<MirrorPatchInfo, 'cursorChanged' | 'projectionChanged'> & {
    projectionChanged?: boolean
    cursorChanged?: boolean
  }): void {
    try {
      this.options.onPatch?.(rec.sessionId, thread, {
        projectionChanged: patch.projectionChanged === true,
        cursorChanged: patch.cursorChanged === true,
        stateChanged: patch.stateChanged,
        eventsApplied: patch.eventsApplied,
        ...(patch.bootstrap === undefined ? {} : { bootstrap: patch.bootstrap }),
        ...(patch.backfill === undefined ? {} : { backfill: patch.backfill }),
        ...(patch.live === undefined ? {} : { live: patch.live }),
        ...(patch.syncing === undefined ? {} : { syncing: patch.syncing }),
        ...(patch.error === undefined ? {} : { error: patch.error }),
      })
    } catch {
      // UI callbacks must never break synchronization.
    }
  }

  private scheduleStateRetry(rec: SessionRecord, generation: number): void {
    if (this.disposed || rec.generation !== generation || rec.retryTimer !== undefined) return
    const base = this.options.stateRetryBaseMs ?? DEFAULT_STATE_RETRY_BASE_MS
    const max = this.options.stateRetryMaxMs ?? DEFAULT_STATE_RETRY_MAX_MS
    const delay = Math.min(max, base * Math.pow(2, Math.min(rec.retryAttempts, 6)))
    rec.retryTimer = this.clock.setTimeout(() => {
      rec.retryTimer = undefined
      if (!this.alive(rec, generation)) return
      void this.reconcileSession(rec.sessionId)
    }, delay)
  }

  private scheduleErrorRetry(rec: SessionRecord, generation: number): void {
    if (this.disposed || rec.generation !== generation || rec.retryTimer !== undefined) return
    const base = this.options.stateRetryBaseMs ?? DEFAULT_STATE_RETRY_BASE_MS
    const max = this.options.stateRetryMaxMs ?? DEFAULT_STATE_RETRY_MAX_MS
    rec.retryAttempts += 1
    const delay = Math.min(max, base * Math.pow(2, Math.min(rec.retryAttempts, 6)))
    rec.retryTimer = this.clock.setTimeout(() => {
      rec.retryTimer = undefined
      if (!this.alive(rec, generation)) return
      void this.reconcileSession(rec.sessionId)
    }, delay)
  }

  private async fetchEvents(rec: SessionRecord, request: {
    throughSeq?: number
    beforeSeq?: number
    maxMessages?: number
    turnWindow?: { minMessages: number; minTurns: number }
  }): Promise<{ events: any[]; hasMore: boolean; cursor?: number }> {
    const raw = await this.options.remote.events({
      address: { kind: 'session', sessionId: rec.sessionId },
      ...request,
    })
    const value = unwrapRemote(raw) ?? {}
    return {
      events: extractEvents(value),
      hasMore: value.hasMore === true,
      ...(typeof value.cursor === 'number' ? { cursor: value.cursor } : {}),
    }
  }

  private async catchUpOrBootstrap(
    rec: SessionRecord,
    thread: MirrorThread,
    state: AuthorityState,
    generation: number,
  ): Promise<CatchUpInfo> {
    if (thread.sync === undefined) return this.bootstrap(rec, thread, state, generation)
    return this.catchUp(rec, thread, state, generation)
  }

  private async bootstrap(
    rec: SessionRecord,
    thread: MirrorThread,
    state: AuthorityState,
    generation: number,
  ): Promise<CatchUpInfo> {
    const head = state.cursor
    const now = this.clock.now()
    const previousTurnCount = thread.turns.length
    if (head < 0) {
      thread.sync = { cursor: -1, startSeq: 0, syncedAt: now, running: state.running, pending: state.pendingInput.length > 0 }
      rec.currentAgentTurn = [...thread.turns].reverse().find(turn => turn.agentTurn !== undefined)?.agentTurn
      return {
        eventsApplied: 0,
        projectionChanged: false,
        cursorChanged: true,
        bootstrap: true,
        incomplete: false,
        backfill: false,
        hasContent: previousTurnCount > 0,
      }
    }

    const turns = thread.turns
    const promptSeqs = turns
      .map(turn => turn.promptSeq)
      .filter((seq): seq is number => typeof seq === 'number' && Number.isFinite(seq))
    const minPromptSeq = promptSeqs.length > 0 ? Math.min(...promptSeqs) : undefined
    const hasAgentTurn = turns.some(turn => typeof turn.agentTurn === 'number')
    const firstRequestId = turns.find(turn => typeof turn.requestId === 'string' && turn.requestId.length > 0)?.requestId as string | undefined
    const hasActive = turns.some(turn => turnIsActive(turn) || turn.stopRequestedAt !== undefined)
    const pageSize = this.options.pageSize ?? DEFAULT_PAGE_SIZE
    const bootstrapPages = this.options.bootstrapPages ?? DEFAULT_BOOTSTRAP_PAGES

    let mode: 'since' | 'request' | 'recent'
    if (minPromptSeq !== undefined) mode = 'since'
    else if (firstRequestId !== undefined) mode = 'request'
    else mode = 'recent'

    const pages: Array<{ events: any[]; hasMore: boolean }> = []
    let reachedAnchor = false
    let budgetExhausted = false
    let foundRequestSeq: number | undefined
    let beforeSeq: number | undefined
    const maxPages = mode === 'recent' ? Math.min(bootstrapPages, 8) : bootstrapPages
    for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
      const page = await this.fetchEvents(rec, {
        throughSeq: head,
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages: pageSize,
      })
      if (!this.alive(rec, generation)) return this.emptyInfo(true)
      pages.push({ events: page.events, hasMore: page.hasMore })
      if (page.events.length === 0) break
      const earliest = page.events[0].seq
      if (mode === 'since' && minPromptSeq !== undefined && earliest <= minPromptSeq) {
        reachedAnchor = true
        break
      }
      if (mode === 'request' && firstRequestId !== undefined) {
        const matches = page.events.filter(event => event?.data?.source?.rpcId === firstRequestId)
        if (matches.length > 0) {
          foundRequestSeq = Math.min(...matches.map(event => event.seq as number))
          reachedAnchor = true
          break
        }
      }
      if (page.hasMore !== true) break
      if (pageIndex === maxPages - 1) {
        budgetExhausted = true
        break
      }
      beforeSeq = earliest
    }

    let selected = sortUniqueEvents(pages.flatMap(page => page.events))
    let incomplete = budgetExhausted
    if (selected.length > 0 && selected[selected.length - 1].seq > head) {
      selected = selected.filter(event => event.seq <= head)
    }
    if (mode === 'since' && minPromptSeq !== undefined) {
      selected = selected.filter(event => event.seq >= minPromptSeq - 1)
      if (!reachedAnchor) incomplete = true
      if (selected.length === 0) incomplete = true
    } else if (mode === 'request') {
      if (reachedAnchor && foundRequestSeq !== undefined) {
        selected = selected.filter(event => event.seq >= foundRequestSeq - 1)
      } else if (hasActive) {
        // A reopened old card may have lost its promptSeq/agentTurn.  Recover
        // only tail events newer than the active turn itself; older Session
        // history must not become turns of this card.
        const activeSince = Math.min(...turns
          .filter(turn => turnIsActive(turn) || turn.stopRequestedAt !== undefined)
          .map(turn => turn.createdAt))
        selected = selected.filter(event => typeof event.time === 'number' && event.time >= activeSince)
        if (selected.length === 0) {
          // No events from this turn's time window: start at the observed head.
          selected = []
        }
      } else {
        selected = []
      }
    } else if (mode === 'recent') {
      if (hasAgentTurn) {
        const minAgentTurn = Math.min(...turns
          .map(turn => turn.agentTurn)
          .filter((turn): turn is number => typeof turn === 'number'))
        const start = selected.findIndex(event => event.type === 'turn/start'
          && typeof event.data?.turn === 'number' && event.data.turn >= minAgentTurn)
        if (start > 0) selected = selected.slice(Math.max(0, start - 1))
      }
      if (budgetExhausted) incomplete = true
    }

    const firstSeq = selected.length > 0 ? selected[0].seq as number : head + 1
    const startCursor = selected.length > 0 ? firstSeq - 1 : head
    thread.sync = {
      cursor: startCursor,
      startSeq: selected.length > 0 ? firstSeq : head + 1,
      syncedAt: now,
      running: state.running,
      pending: state.pendingInput.length > 0,
      ...(incomplete ? { incomplete: true } : {}),
    }
    let applied = 0
    let changed = false
    let hadInternalGap = false
    for (const event of selected) {
      const outcome = await this.applyEventToThread(rec, thread, event, {
        allowGaps: true,
        backfill: true,
        live: false,
        silent: true,
      })
      if (outcome.gap !== undefined) hadInternalGap = true
      if (outcome.applied) applied += 1
      if (outcome.changed) changed = true
    }
    if (hadInternalGap) {
      thread.sync.incomplete = true
      incomplete = true
    }
    // The tail was fetched from state.cursor even when older pages ran out.
    thread.sync.cursor = Math.max(thread.sync.cursor, head)
    thread.sync.syncedAt = this.clock.now()
    const cursorChanged = true
    if (mode === 'request' && !reachedAnchor && hasActive && selected.length === 0) {
      // Confirm the prompt has not landed yet without replaying old history.
      incomplete = false
      thread.sync.incomplete = undefined
    }
    return {
      eventsApplied: applied,
      projectionChanged: changed,
      cursorChanged,
      bootstrap: true,
      incomplete,
      backfill: applied > 0,
      hasContent: previousTurnCount > 0,
    }
  }

  private emptyInfo(bootstrap: boolean): CatchUpInfo {
    return {
      eventsApplied: 0,
      projectionChanged: false,
      cursorChanged: false,
      bootstrap,
      incomplete: false,
      backfill: false,
      hasContent: false,
    }
  }

  private async catchUp(
    rec: SessionRecord,
    thread: MirrorThread,
    state: AuthorityState,
    generation: number,
  ): Promise<CatchUpInfo> {
    const from = thread.sync?.cursor ?? -1
    const head = state.cursor
    const now = this.clock.now()
    if (head <= from) {
      if (thread.sync !== undefined) thread.sync.syncedAt = now
      return { ...this.emptyInfo(false), cursorChanged: false }
    }
    const pageSize = this.options.pageSize ?? DEFAULT_PAGE_SIZE
    const maxPages = this.options.catchUpPages ?? DEFAULT_CATCHUP_PAGES
    const pages: Array<{ events: any[]; hasMore: boolean }> = []
    let beforeSeq: number | undefined
    let budgetExhausted = false
    for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
      const page = await this.fetchEvents(rec, {
        throughSeq: head,
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages: pageSize,
      })
      if (!this.alive(rec, generation)) return this.emptyInfo(false)
      pages.push({ events: page.events, hasMore: page.hasMore })
      if (page.events.length === 0) break
      const earliest = page.events[0].seq
      if (earliest <= from + 1) break
      if (page.hasMore !== true) break
      if (pageIndex === maxPages - 1) {
        budgetExhausted = true
        break
      }
      beforeSeq = earliest
    }
    const plan = planCatchUp({
      from,
      head,
      pages: pages.map(page => ({ events: page.events, hasMore: page.hasMore })),
      budgetExhausted,
    })
    const incomplete = plan.gap !== undefined || budgetExhausted
    if (incomplete && thread.sync !== undefined) thread.sync.incomplete = true
    let applied = 0
    let changed = false
    for (const event of plan.events) {
      const outcome = await this.applyEventToThread(rec, thread, event, {
        allowGaps: true,
        backfill: true,
        live: false,
        silent: true,
      })
      if (outcome.applied) applied += 1
      if (outcome.changed) changed = true
      if (outcome.gap !== undefined && thread.sync !== undefined) thread.sync.incomplete = true
    }
    if (thread.sync !== undefined) {
      if (thread.sync.startSeq === undefined) thread.sync.startSeq = from < 0 ? (plan.events[0]?.seq ?? 0) : from + 1
      // The newest tail was fetched up to head.  A compressed/limited middle
      // remains flagged incomplete, but the live cursor must still be able to
      // follow events after this cut.
      thread.sync.cursor = Math.max(thread.sync.cursor, head)
      thread.sync.syncedAt = this.clock.now()
    }
    return {
      eventsApplied: applied,
      projectionChanged: changed,
      cursorChanged: plan.events.length > 0 || head !== from,
      bootstrap: false,
      incomplete,
      backfill: applied > 0,
      hasContent: plan.events.length > 0,
    }
  }

  private async applyEventToThread(
    rec: SessionRecord,
    thread: MirrorThread,
    event: any,
    options: { allowGaps: boolean; backfill: boolean; live: boolean; silent: boolean },
  ): Promise<{ applied: boolean; changed: boolean; cursorChanged: boolean; gap?: ProjectionApplyResult['gap']; result?: ProjectionApplyResult }> {
    if (thread.sync === undefined) {
      thread.sync = { cursor: typeof event?.seq === 'number' ? event.seq - 1 : -1, startSeq: event?.seq ?? 0, syncedAt: this.clock.now() }
    }
    const beforeCursor = thread.sync.cursor
    const state: ProjectionState = {
      turns: thread.turns,
      ...(rec.currentAgentTurn === undefined ? {} : { currentAgentTurn: rec.currentAgentTurn }),
      ...(rec.currentTurnOpen === true ? { currentTurnOpen: true } : {}),
      cursor: thread.sync.cursor,
      answers: rec.answers,
      ...(thread.sync.incomplete === true ? { incomplete: true } : {}),
    }
    const result = applySessionEvent(state, event, {
      sessionId: rec.sessionId,
      now: this.clock.now(),
      ...(this.options.createId === undefined ? {} : { newId: this.options.createId }),
      ...this.labels(),
      allowGaps: options.allowGaps,
      backfill: options.backfill,
    })
    if (result.gap !== undefined) {
      return { applied: false, changed: false, cursorChanged: false, gap: result.gap, result }
    }
    if (result.changed) {
      mergeProjectedTurns(thread, result.state.turns)
      rec.answers = result.state.answers ?? {}
      if (result.state.incomplete === true) thread.sync.incomplete = true
    }
    if (result.state.answers !== undefined) rec.answers = result.state.answers
    rec.currentAgentTurn = result.state.currentAgentTurn
    rec.currentTurnOpen = result.state.currentTurnOpen === true
    if (result.cursor !== undefined && (thread.sync.cursor === undefined || result.cursor > thread.sync.cursor)) {
      if (thread.sync.startSeq === undefined && typeof event.seq === 'number') thread.sync.startSeq = event.seq
      thread.sync.cursor = result.cursor
    }
    if (rec.answers !== undefined && result.state.answers !== undefined) rec.answers = result.state.answers
    const cursorChanged = thread.sync.cursor !== beforeCursor
    try {
      this.options.onApplyEvent?.(rec.sessionId, thread, event, result, {
        live: options.live,
        backfill: options.backfill,
        silent: options.silent,
      })
    } catch (error) {
      try {
        this.options.onError?.(rec.sessionId, error)
      } catch {
        // ignore
      }
    }
    if (!options.silent) {
      this.notifyPatch(rec, thread, {
        projectionChanged: result.changed,
        cursorChanged,
        stateChanged: result.changed || cursorChanged,
        eventsApplied: 1,
        live: options.live,
      })
    }
    return { applied: true, changed: result.changed, cursorChanged, result }
  }

  private startFollow(rec: SessionRecord): void {
    if (this.disposed || rec.follow !== undefined) return
    const token: FollowToken = { cancelled: false, abort: new AbortController(), generation: rec.generation }
    rec.follow = token
    void this.consumeFollow(rec, token)
  }

  private releaseFollow(rec: SessionRecord): void {
    if (rec.reconnectTimer !== undefined) {
      this.clock.clearTimeout(rec.reconnectTimer)
      rec.reconnectTimer = undefined
    }
    rec.followReconnecting = false
    const token = rec.follow
    if (token === undefined) return
    rec.follow = undefined
    token.cancelled = true
    try {
      token.abort.abort()
    } catch {
      // ignore
    }
  }

  private scheduleFollowReconnect(rec: SessionRecord, generation: number): void {
    if (this.disposed || rec.generation !== generation || rec.reconnectTimer !== undefined) return
    const base = this.options.followRetryBaseMs ?? DEFAULT_FOLLOW_RETRY_BASE_MS
    const max = this.options.followRetryMaxMs ?? DEFAULT_FOLLOW_RETRY_MAX_MS
    rec.followAttempts += 1
    const delay = Math.min(max, base * Math.pow(2, Math.min(rec.followAttempts - 1, 5)))
    rec.reconnectTimer = this.clock.setTimeout(() => {
      rec.reconnectTimer = undefined
      if (!this.alive(rec, generation)) return
      // Reconcile first so the reconnect gap is filled from the durable log.
      void this.reconcileSession(rec.sessionId)
    }, delay)
  }

  private async consumeFollow(rec: SessionRecord, token: FollowToken): Promise<void> {
    const generation = token.generation
    try {
      const stream = this.options.remote.follow({
        address: { kind: 'session', sessionId: rec.sessionId },
        activate: true,
        assistantStream: true,
        maxMessages: this.options.followTailMessages ?? DEFAULT_FOLLOW_TAIL_MESSAGES,
        turnWindow: this.options.followTurnWindow ?? DEFAULT_FOLLOW_TURN_WINDOW,
      }, token.abort.signal)
      for await (const frame of stream) {
        if (!this.aliveToken(rec, token)) return
        if (frame?.type === 'snapshot') {
          rec.followReconnecting = false
          rec.followError = undefined
          rec.followAttempts = 0
          await this.applySnapshot(rec, frame, token)
          continue
        }
        if (frame?.type === 'assistant-stream' && frame.frame !== undefined) {
          try {
            this.options.onAssistantStream?.(rec.sessionId, frame.frame)
          } catch {
            // Preview is best effort and must never disturb durable following.
          }
          continue
        }
        if (frame?.type === 'event' && frame.event !== undefined) {
          await this.consumeLiveEvents(rec, [frame.event], token)
          continue
        }
        if (frame?.type === 'event') {
          await this.consumeLiveEvents(rec, [frame.frame ?? frame], token)
        }
        // ready / assistant-stream / unknown frames are not durable turn data.
      }
      if (!this.aliveToken(rec, token)) return
      throw new Error('follow stream ended')
    } catch (error) {
      if (!this.aliveToken(rec, token)) return
      if (rec.follow === token) rec.follow = undefined
      rec.followError = errorMessage(error)
      rec.followReconnecting = true
      try {
        this.options.onAssistantStreamReset?.(rec.sessionId)
      } catch {
        // Preview cleanup is best effort.
      }
      this.notifyPatch(rec, this.ownerOf(rec.sessionId), {
        projectionChanged: false,
        cursorChanged: false,
        stateChanged: true,
        eventsApplied: 0,
        error: rec.followError,
      })
      this.scheduleFollowReconnect(rec, generation)
    } finally {
      if (rec.follow === token) rec.follow = undefined
    }
  }

  private async applySnapshot(rec: SessionRecord, frame: any, token: FollowToken): Promise<void> {
    const records = Array.isArray(frame?.records) ? frame.records : []
    const events: any[] = []
    for (const record of records) {
      const event = record?.event ?? record
      if (event && typeof event.seq === 'number') events.push(event)
    }
    if (events.length > 0) {
      const thread = this.ownerOf(rec.sessionId)
      if (thread !== undefined && thread.sync === undefined) {
        await this.reconcileSession(rec.sessionId)
        if (!this.aliveToken(rec, token)) return
      }
      await this.consumeLiveEvents(rec, events, token)
    }
    // The opening baseline is a process-local snapshot of the attempt still
    // streaming after the durable records above. Apply it after those events
    // so a committed message clears its preview and an active one replaces it.
    if (this.aliveToken(rec, token) && frame?.assistantStream !== undefined) {
      try {
        this.options.onAssistantStreamBaseline?.(rec.sessionId, frame.assistantStream)
      } catch {
        // Preview is best effort.
      }
    }
  }

  private async consumeLiveEvents(rec: SessionRecord, events: readonly any[], token: FollowToken): Promise<void> {
    const list = sortUniqueEvents(events)
    let index = 0
    let settleCheck = false
    while (index < list.length) {
      if (!this.aliveToken(rec, token)) return
      const event = list[index] as any
      const thread = this.ownerOf(rec.sessionId)
      if (thread === undefined) {
        this.releaseFollow(rec)
        return
      }
      if (thread.sync === undefined) {
        await this.reconcileSession(rec.sessionId)
        if (!this.aliveToken(rec, token)) return
        continue
      }
      const cursor = thread.sync.cursor
      if (typeof cursor === 'number' && event.seq <= cursor) {
        index += 1
        continue
      }
      if (typeof cursor === 'number' && event.seq > cursor + 1) {
        await this.reconcileSession(rec.sessionId)
        if (!this.aliveToken(rec, token)) return
        let attempts = 0
        while (attempts < 4 && this.aliveToken(rec, token)) {
          const latestThread = this.ownerOf(rec.sessionId)
          const latestCursor = latestThread?.sync?.cursor
          if (typeof latestCursor === 'number' && event.seq <= latestCursor + 1) break
          attempts += 1
          await new Promise<void>(resolve => this.clock.setTimeout(resolve, 20))
          if (!this.aliveToken(rec, token)) return
          await this.reconcileSession(rec.sessionId)
        }
        const afterThread = this.ownerOf(rec.sessionId)
        const afterCursor = afterThread?.sync?.cursor
        if (typeof afterCursor === 'number' && event.seq <= afterCursor) {
          index += 1
          continue
        }
        if (typeof afterCursor !== 'number' || event.seq > afterCursor + 1) {
          throw new Error(`projection gap at ${String(afterCursor)} -> ${String(event.seq)}`)
        }
        continue
      }
      const outcome = await this.applyEventToThread(rec, thread, event, {
        allowGaps: false,
        backfill: false,
        live: true,
        silent: false,
      })
      if (outcome.gap !== undefined) {
        await this.reconcileSession(rec.sessionId)
        if (!this.aliveToken(rec, token)) return
        continue
      }
      if (outcome.result?.settledTurnId !== undefined && outcome.result.changed) settleCheck = true
      index += 1
    }
    if (settleCheck && this.aliveToken(rec, token)) {
      // Re-read authority after an authoritative ending so the overlay stops
      // claiming running as soon as the Session itself is idle.
      void this.reconcileSession(rec.sessionId)
    }
  }

  /** Cancel everything for one Session (for example after its last card is removed). */
  forget(sessionId: string): void {
    const rec = this.records.get(sessionId)
    if (rec === undefined) return
    rec.generation += 1
    if (rec.retryTimer !== undefined) this.clock.clearTimeout(rec.retryTimer)
    rec.retryTimer = undefined
    this.releaseFollow(rec)
    this.records.delete(sessionId)
  }

  /** Stop every mirror, abort streams, and clear retry timers. */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const rec of this.records.values()) {
      rec.generation += 1
      rec.queued = false
      rec.promise = undefined
      if (rec.retryTimer !== undefined) this.clock.clearTimeout(rec.retryTimer)
      rec.retryTimer = undefined
      this.releaseFollow(rec)
    }
    this.records.clear()
  }
}

/**
 * Replace the card's turns with the projected list while keeping existing
 * Turn object identities (live watchers and action closures hold references).
 */
export function mergeProjectedTurns(thread: MirrorThread, projected: readonly ProjectionTurn[]): void {
  const existing = new Map(thread.turns.map(turn => [turn.id, turn]))
  const merged: ProjectionTurn[] = projected.map(candidate => {
    const current = existing.get(candidate.id)
    if (current === undefined) return candidate
    const target = current as any
    for (const key of Object.keys(target)) {
      if (!Object.prototype.hasOwnProperty.call(candidate, key)) delete target[key]
    }
    Object.assign(target, candidate)
    return target
  })
  // Projected events carry authoritative times.  Sorting by their creation
  // instant places a backfilled middle turn between its neighbours while
  // keeping an old unpinned ledger turn before a newly appended reply.
  const decorated = merged.map((turn, index) => ({ turn, index }))
  decorated.sort((left, right) => {
    const at = typeof left.turn.agentTurn === 'number' ? left.turn.agentTurn : undefined
    const bt = typeof right.turn.agentTurn === 'number' ? right.turn.agentTurn : undefined
    if (at !== undefined && bt !== undefined && at !== bt) return at - bt
    const a = typeof left.turn.createdAt === 'number' ? left.turn.createdAt : Number.MAX_SAFE_INTEGER
    const b = typeof right.turn.createdAt === 'number' ? right.turn.createdAt : Number.MAX_SAFE_INTEGER
    if (a !== b) return a - b
    return left.index - right.index
  })
  thread.turns = decorated.map(item => item.turn)
}
