/**
 * State for the board's browser.
 *
 * The store lives outside React because the browser outlives the board panel:
 * the carrier, the guests, and this state survive the panel unmounting, so a
 * page keeps its scroll position while the user works in a Session. Components
 * read it through `useSyncExternalStore`; the controller writes it.
 *
 * Persistence is deliberately split from display. What restores is the tab
 * list, the placement, history, and bookmarks — never page contents, form
 * fields, or a partition's cookies, because the desktop partition is
 * process-lifetime.
 */
import {
  BOOKMARK_LIMIT, HISTORY_LIMIT, readEntries, rememberEntry, toggleBookmark,
  type HistoryEntry,
} from './history.ts'
import {
  activateTab, addTab, closeTab, emptyTabSet, newTabId, patchTab, pendingTab, reopenTab,
  TAB_LIMIT, type TabRecord, type TabSet,
} from './tabs.ts'

/** The two shapes the browser takes. */
export type BrowserMode = 'split' | 'float'

/** A viewport rectangle in CSS pixels. */
export interface Rect {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** Where an annotation is allowed to land. */
export type AnnotationTarget =
  | { readonly kind: 'composer' }
  | { readonly kind: 'reply'; readonly threadId: string }

/** An annotation whose target went away, kept until the user picks another. */
export interface PendingAnnotation {
  /** Structured block the prompt carries. */
  readonly text: string
  /** Short face the draft chip shows. */
  readonly label: string
  /** Element screenshot taken with the annotation, when the page offered one. */
  readonly file: File | null
}

/** In-page find state. */
export interface FindState {
  readonly open: boolean
  readonly query: string
  readonly matches: number
  readonly active: number
}

/** Inspection mode and its committed result. */
export interface AnnotationState {
  readonly running: boolean
  readonly target: AnnotationTarget | null
  readonly pending: PendingAnnotation | null
}

/** A transient line in the chrome, keyed so an identical message re-shows. */
export interface Notice {
  readonly id: number
  readonly text: string
  readonly tone: 'info' | 'warn'
}

/** A mounted draft the browser may write into. */
export interface TargetOption {
  /** Registry key: `composer`, or `reply:<threadId>`. */
  readonly key: string
  /** Name shown when the user has to choose. */
  readonly label: string
}

/** Everything the chrome renders. */
export interface BrowserState {
  readonly open: boolean
  readonly mode: BrowserMode
  readonly float: Rect
  /** Docked column width in pixels; `null` uses the stylesheet's share. */
  readonly splitWidth: number | null
  readonly tabSet: TabSet
  readonly find: FindState
  readonly annotation: AnnotationState
  readonly targets: readonly TargetOption[]
  readonly history: readonly HistoryEntry[]
  readonly bookmarks: readonly HistoryEntry[]
  readonly notice: Notice | null
}

const TABS_KEY = 'db-browser.tabs.v1'
const HISTORY_KEY = 'db-browser.history.v1'
const BOOKMARKS_KEY = 'db-browser.bookmarks.v1'
const PLACEMENT_KEY = 'db-browser.placement.v1'

/** Smallest floating window the toolbar still fits in. */
const MIN_FLOAT_WIDTH = 360
const MIN_FLOAT_HEIGHT = 260

/** Delay between a state change and its write, so a load burst writes once. */
const SAVE_DELAY_MS = 400

/**
 * The floating window's first position.
 *
 * It sits in the right half, below the panel header band, so it clears the
 * sidebar entry and the task area's controls until the user moves it.
 * @returns a rect inside the current viewport.
 */
export function defaultFloatRect(): Rect {
  const width = typeof window === 'undefined' ? 1024 : window.innerWidth
  const height = typeof window === 'undefined' ? 768 : window.innerHeight
  const boxWidth = Math.min(720, Math.max(MIN_FLOAT_WIDTH, Math.round(width * 0.42)))
  const boxHeight = Math.min(560, Math.max(MIN_FLOAT_HEIGHT, Math.round(height * 0.62)))
  return {
    left: Math.max(16, width - boxWidth - 28),
    top: Math.max(72, Math.round(height * 0.12)),
    width: boxWidth,
    height: boxHeight,
  }
}

/**
 * Keep a rectangle inside the viewport and above the minimum size.
 * @param rect - requested rectangle.
 * @returns the clamped rectangle.
 */
export function clampRect(rect: Rect): Rect {
  const width = typeof window === 'undefined' ? 1024 : window.innerWidth
  const height = typeof window === 'undefined' ? 768 : window.innerHeight
  const boxWidth = Math.min(Math.max(rect.width, MIN_FLOAT_WIDTH), Math.max(MIN_FLOAT_WIDTH, width - 16))
  const boxHeight = Math.min(Math.max(rect.height, MIN_FLOAT_HEIGHT), Math.max(MIN_FLOAT_HEIGHT, height - 16))
  const left = Math.min(Math.max(rect.left, 8), Math.max(8, width - boxWidth - 8))
  const top = Math.min(Math.max(rect.top, 8), Math.max(8, height - boxHeight - 8))
  return { left: Math.round(left), top: Math.round(top), width: Math.round(boxWidth), height: Math.round(boxHeight) }
}

/** Narrowest the docked column may be dragged. */
export const MIN_SPLIT_WIDTH = 280

/**
 * Keep the docked column inside the window.
 * @param width - requested width in pixels.
 * @returns the width clamped to the viewport.
 */
export function clampSplitWidth(width: number): number {
  const viewport = typeof window === 'undefined' ? 1280 : window.innerWidth
  const ceiling = Math.max(MIN_SPLIT_WIDTH, Math.round(viewport * 0.72))
  return Math.round(Math.min(Math.max(width, MIN_SPLIT_WIDTH), ceiling))
}

/**
 * Read one JSON value, tolerating a missing or corrupt entry.
 * @param storage - the backing storage, or `null`.
 * @param key - storage key.
 * @returns the parsed value, or `undefined`.
 */
function readJson(storage: Storage | null, key: string): unknown {
  if (storage === null) return undefined
  try {
    const raw = storage.getItem(key)
    if (raw === null || raw.length === 0) return undefined
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/**
 * Write one JSON value, dropping the oldest rows when the quota refuses it.
 * @param storage - the backing storage, or `null`.
 * @param key - storage key.
 * @param value - serializable value.
 */
function writeJson(storage: Storage | null, key: string, value: unknown): void {
  if (storage === null) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    // A full quota loses the restore hint, never the live browser.
  }
}

/** One persisted tab. */
interface PersistedTab {
  readonly url: string
  readonly title: string
  readonly workspace: string
  readonly zoom: number
}

/**
 * Rebuild tabs from persisted rows.
 * @param value - parsed `db-browser.tabs.v1`.
 * @returns the tab set, or `null` when nothing usable was stored.
 */
function readTabs(value: unknown): { tabs: TabRecord[]; activeIndex: number } | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.tabs)) return null
  const rows: PersistedTab[] = []
  for (const item of record.tabs) {
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    if (typeof row.url !== 'string') continue
    if (typeof row.workspace !== 'string' || row.workspace.length === 0) continue
    const zoom = typeof row.zoom === 'number' && Number.isFinite(row.zoom) ? row.zoom : 1
    rows.push({ url: row.url, title: typeof row.title === 'string' ? row.title : '', workspace: row.workspace, zoom })
    if (rows.length >= TAB_LIMIT) break
  }
  if (rows.length === 0) return null
  const vacated: string[] = []
  const tabs = rows.map((row) => {
    const id = newTabId(vacated)
    vacated.push(id)
    return { ...pendingTab(id, row.workspace, row.url, row.zoom), title: row.title }
  })
  const index = typeof record.activeIndex === 'number' && Number.isInteger(record.activeIndex) ? record.activeIndex : 0
  const activeIndex = Math.min(Math.max(index, 0), tabs.length - 1)
  return { tabs, activeIndex }
}

/**
 * Container for the browser's state.
 *
 * `subscribe` and `get` keep their identity for the lifetime of the store, which
 * is what `useSyncExternalStore` requires.
 */
export class BrowserStore {
  private state: BrowserState
  private readonly listeners = new Set<() => void>()
  private readonly storage: Storage | null
  private timer: ReturnType<typeof setTimeout> | null = null
  private noticeSeq = 0

  /**
   * @param storage - where tabs, placement, history, and bookmarks persist; `null` keeps everything in memory.
   */
  constructor(storage: Storage | null) {
    this.storage = storage
    this.state = {
      open: false,
      mode: 'split',
      float: defaultFloatRect(),
      splitWidth: null,
      tabSet: emptyTabSet(),
      find: { open: false, query: '', matches: 0, active: 0 },
      annotation: { running: false, target: null, pending: null },
      targets: [],
      history: [],
      bookmarks: [],
      notice: null,
    }
    this.restore()
  }

  /** @returns the current immutable snapshot. */
  get = (): BrowserState => this.state

  /**
   * Listen for state changes.
   * @param listener - called after every accepted change.
   * @returns an unsubscribe function.
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /**
   * Apply a change.
   *
   * A change whose keys all already hold the given values is dropped, so a
   * repeated guest event cannot re-render the chrome or re-enter the reconciler.
   * @param change - fields to overwrite.
   */
  patch(change: Partial<BrowserState>): void {
    let changed = false
    const next: BrowserState = { ...this.state }
    for (const key of Object.keys(change) as Array<keyof BrowserState>) {
      const value = change[key]
      if (value === undefined || Object.is(value, this.state[key])) continue
      Object.assign(next, { [key]: value })
      changed = true
    }
    if (!changed) return
    this.state = next
    for (const listener of [...this.listeners]) listener()
    this.scheduleSave()
  }

  /**
   * Replace the tab set.
   * @param tabSet - the new set.
   */
  setTabs(tabSet: TabSet): void {
    this.patch({ tabSet })
  }

  /**
   * Change one tab.
   * @param id - tab to change.
   * @param change - fields to overwrite.
   */
  patchTab(id: string, change: Partial<Omit<TabRecord, 'id'>>): void {
    const tabSet = patchTab(this.state.tabSet, id, change)
    if (tabSet !== this.state.tabSet) this.patch({ tabSet })
  }

  /**
   * Add a pending tab and activate it.
   * @param workspace - lease workspace identity.
   * @param url - address to load once attached.
   * @returns the new tab, or `null` at the limit.
   */
  addTab(workspace: string, url: string): TabRecord | null {
    const set = this.state.tabSet
    const id = newTabId(set.tabs.map(tab => tab.id))
    const tab = pendingTab(id, workspace, url, 1)
    const next = addTab(set, tab, TAB_LIMIT)
    if (next === null) return null
    this.patch({ tabSet: next })
    return tab
  }

  /**
   * Close a tab.
   * @param id - tab to close.
   */
  closeTab(id: string): void {
    const next = closeTab(this.state.tabSet, id)
    if (next !== this.state.tabSet) this.patch({ tabSet: next })
  }

  /**
   * Activate a tab.
   * @param id - tab to activate.
   */
  activateTab(id: string): void {
    const next = activateTab(this.state.tabSet, id)
    if (next !== this.state.tabSet) this.patch({ tabSet: next })
  }

  /**
   * Reopen the most recently closed tab.
   * @returns whether a tab came back.
   */
  reopenTab(): boolean {
    const next = reopenTab(this.state.tabSet, TAB_LIMIT)
    if (next === null) return false
    this.patch({ tabSet: next })
    return true
  }

  /**
   * Record one committed page view.
   * @param url - committed address.
   * @param title - page title at commit time.
   */
  rememberVisit(url: string, title: string): void {
    if (url.length === 0) return
    this.patch({ history: rememberEntry(this.state.history, { url, title, at: Date.now() }, HISTORY_LIMIT) })
  }

  /**
   * Save or unsave one page.
   * @param url - page address.
   * @param title - page title.
   */
  toggleBookmark(url: string, title: string): void {
    if (url.length === 0) return
    this.patch({ bookmarks: toggleBookmark(this.state.bookmarks, { url, title, at: Date.now() }, BOOKMARK_LIMIT) })
  }

  /**
   * Replace the list of drafts an annotation may land in.
   * @param targets - mounted targets, in the order the user should see them.
   */
  setTargets(targets: readonly TargetOption[]): void {
    const same = targets.length === this.state.targets.length
      && targets.every((item, at) => item.key === this.state.targets[at]?.key && item.label === this.state.targets[at]?.label)
    if (same) return
    this.patch({ targets })
  }

  /** Drop every history row; bookmarks are unaffected. */
  clearHistory(): void {
    this.patch({ history: [] })
  }

  /**
   * Show a transient line in the chrome.
   * @param text - message text.
   * @param tone - `warn` renders it as a problem.
   */
  notice(text: string, tone: 'info' | 'warn' = 'info'): void {
    if (text.length === 0) return
    this.noticeSeq += 1
    this.patch({ notice: { id: this.noticeSeq, text, tone } })
  }

  /**
   * Clear a notice, unless a newer one replaced it.
   * @param id - the notice's id.
   */
  clearNotice(id: number): void {
    if (this.state.notice?.id !== id) return
    this.patch({ notice: null })
  }

  /**
   * Write every key now instead of after the debounce.
   *
   * A profile that never opened the browser leaves no keys behind: an empty
   * panel would otherwise restore as an empty browser forever.
   */
  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    const { tabSet, mode, float, splitWidth, history, bookmarks } = this.state
    if (tabSet.tabs.length === 0 && history.length === 0 && bookmarks.length === 0) {
      for (const key of [TABS_KEY, PLACEMENT_KEY, HISTORY_KEY, BOOKMARKS_KEY]) this.storage?.removeItem(key)
      return
    }
    writeJson(this.storage, TABS_KEY, {
      activeIndex: Math.max(0, tabSet.tabs.findIndex(tab => tab.id === tabSet.activeId)),
      tabs: tabSet.tabs.map(tab => ({ url: tab.url, title: tab.title, workspace: tab.workspace, zoom: tab.zoom })),
    })
    writeJson(this.storage, PLACEMENT_KEY, { mode, float, splitWidth })
    writeJson(this.storage, HISTORY_KEY, history)
    writeJson(this.storage, BOOKMARKS_KEY, bookmarks)
  }

  /** Read the persisted state into this store. */
  private restore(): void {
    const tabs = readTabs(readJson(this.storage, TABS_KEY))
    if (tabs !== null) {
      const tabSet: TabSet = {
        tabs: tabs.tabs,
        activeId: (tabs.tabs[tabs.activeIndex] as TabRecord).id,
        closed: [],
      }
      // The browser always starts hidden: its restored tabs attach their guests
      // on the first open, so a restart does not spawn five pages nobody asked
      // for. `open` is therefore not part of what restores.
      this.state = { ...this.state, tabSet }
    }
    const placement = readJson(this.storage, PLACEMENT_KEY)
    if (typeof placement === 'object' && placement !== null) {
      const record = placement as Record<string, unknown>
      const mode: BrowserMode = record.mode === 'float' ? 'float' : 'split'
      const width = record.splitWidth
      const splitWidth = typeof width === 'number' && Number.isFinite(width) ? clampSplitWidth(width) : null
      const float = record.float
      if (typeof float === 'object' && float !== null) {
        const box = float as Record<string, unknown>
        const { left, top, width, height } = box
        if ([left, top, width, height].every(value => typeof value === 'number' && Number.isFinite(value))) {
          this.state = { ...this.state, mode, splitWidth, float: clampRect({ left: left as number, top: top as number, width: width as number, height: height as number }) }
        } else {
          this.state = { ...this.state, mode, splitWidth }
        }
      } else {
        this.state = { ...this.state, mode, splitWidth }
      }
    }
    this.state = {
      ...this.state,
      history: readEntries(readJson(this.storage, HISTORY_KEY), HISTORY_LIMIT),
      bookmarks: readEntries(readJson(this.storage, BOOKMARKS_KEY), BOOKMARK_LIMIT),
    }
  }

  private scheduleSave(): void {
    if (this.storage === null) return
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      this.flush()
    }, SAVE_DELAY_MS)
  }
}
