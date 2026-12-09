/**
 * Tab transitions for the board's browser.
 *
 * Every function returns a new set instead of mutating one, so the React root
 * and the guest reconciler can both read a snapshot without copying it first.
 * A tab's workspace is fixed when it is created: the desktop approves one
 * storage partition per workspace identity, and moving a live guest to another
 * workspace would silently mix logins.
 */

/** Where a tab is in its guest lifecycle. */
export type TabPhase = 'pending' | 'acquiring' | 'attached' | 'failed'

/** One tab. */
export interface TabRecord {
  readonly id: string
  /** Last committed address, or `''` until the first page commits. */
  readonly url: string
  readonly title: string
  /** Lease workspace identity, fixed for the life of the tab. */
  readonly workspace: string
  readonly zoom: number
  readonly phase: TabPhase
  readonly loading: boolean
  readonly error: string
  readonly canGoBack: boolean
  readonly canGoForward: boolean
}

/** Tabs, the active one, and the stack that `undo close` reads. */
export interface TabSet {
  readonly tabs: readonly TabRecord[]
  readonly activeId: string
  readonly closed: readonly TabRecord[]
}

/** Open pages kept at once; every one of them stays attached. */
export const TAB_LIMIT = 5

/** Recently closed pages offered for reopening. */
export const CLOSED_LIMIT = 10

/** Zoom range the toolbar offers. */
export const MIN_ZOOM = 0.5
export const MAX_ZOOM = 2

/** @returns an empty set with no active tab. */
export function emptyTabSet(): TabSet {
  return { tabs: [], activeId: '', closed: [] }
}

/**
 * Mint an id no open tab uses.
 * @param taken - ids already in use.
 * @returns a stable, session-local id.
 */
export function newTabId(taken: readonly string[]): string {
  let index = taken.length + 1
  while (taken.includes(`tab-${index}`)) index += 1
  return `tab-${index}`
}

/**
 * Build a tab that has not attached its guest yet.
 * @param id - id from {@link newTabId}.
 * @param workspace - lease workspace identity.
 * @param url - address to load once attached, or `''` for a blank tab.
 * @param zoom - zoom factor the tab starts at.
 * @returns the record.
 */
export function pendingTab(id: string, workspace: string, url = '', zoom = 1): TabRecord {
  return {
    id, workspace, url, title: '', zoom,
    phase: 'pending', loading: false, error: '', canGoBack: false, canGoForward: false,
  }
}

/**
 * Add a tab and make it active.
 * @param set - current set.
 * @param tab - the record to add.
 * @param limit - open pages allowed.
 * @returns the new set, or `null` when the limit is reached.
 */
export function addTab(set: TabSet, tab: TabRecord, limit = TAB_LIMIT): TabSet | null {
  if (set.tabs.length >= limit) return null
  return { ...set, tabs: [...set.tabs, tab], activeId: tab.id }
}

/**
 * Close one tab.
 *
 * The active tab moves to the neighbour on the right, then to the left, so
 * closing the last page of a row keeps the user near where they were.
 * @param set - current set.
 * @param id - tab to close; unknown ids leave the set unchanged.
 * @returns the new set.
 */
export function closeTab(set: TabSet, id: string, closedLimit = CLOSED_LIMIT): TabSet {
  const index = set.tabs.findIndex(tab => tab.id === id)
  if (index === -1) return set
  const closedTab = set.tabs[index] as TabRecord
  const tabs = set.tabs.filter(tab => tab.id !== id)
  const closed = [closedTab, ...set.closed].slice(0, closedLimit)
  if (set.activeId !== id) return { tabs, activeId: set.activeId, closed }
  const next = tabs[Math.min(index, tabs.length - 1)]
  return { tabs, activeId: next === undefined ? '' : next.id, closed }
}

/**
 * Make one tab active.
 * @param set - current set.
 * @param id - tab to activate; unknown ids leave the set unchanged.
 * @returns the new set.
 */
export function activateTab(set: TabSet, id: string): TabSet {
  if (id === set.activeId || !set.tabs.some(tab => tab.id === id)) return set
  return { ...set, activeId: id }
}

/**
 * Change fields of one tab.
 * @param set - current set.
 * @param id - tab to change.
 * @param patch - fields to overwrite.
 * @returns the same set when no field differs, otherwise a new one.
 */
export function patchTab(set: TabSet, id: string, patch: Partial<Omit<TabRecord, 'id'>>): TabSet {
  const index = set.tabs.findIndex(tab => tab.id === id)
  if (index === -1) return set
  const current = set.tabs[index] as TabRecord
  let changed = false
  for (const key of Object.keys(patch) as Array<keyof Omit<TabRecord, 'id'>>) {
    if (patch[key] !== undefined && patch[key] !== current[key]) changed = true
  }
  if (!changed) return set
  const tabs = set.tabs.map((tab, at) => (at === index ? { ...tab, ...patch } : tab))
  return { ...set, tabs }
}

/**
 * Reopen the most recently closed tab under a fresh id.
 *
 * The old id is gone with its guest; the address, workspace, and zoom carry
 * over so the page comes back where it was.
 * @param set - current set.
 * @param limit - open pages allowed.
 * @returns the new set, or `null` when nothing is closed or the limit is reached.
 */
export function reopenTab(set: TabSet, limit = TAB_LIMIT): TabSet | null {
  const [last, ...rest] = set.closed
  if (last === undefined || set.tabs.length >= limit) return null
  const id = newTabId(set.tabs.map(tab => tab.id))
  const revived: TabRecord = { ...last, id, phase: 'pending', loading: false, error: '' }
  return { tabs: [...set.tabs, revived], activeId: id, closed: rest }
}

/**
 * The active tab, when the set has one.
 * @param set - current set.
 * @returns the active record, or `undefined`.
 */
export function activeTabOf(set: TabSet): TabRecord | undefined {
  return set.tabs.find(tab => tab.id === set.activeId)
}

/**
 * Title text for a tab strip entry.
 * @param tab - the record.
 * @param address - display text for the tab's address.
 * @returns the page title, else the address, else a placeholder.
 */
export function tabTitle(tab: TabRecord, address: string): string {
  if (tab.title.trim().length > 0) return tab.title.trim()
  if (address.length > 0) return address
  return tab.phase === 'pending' ? '新标签页' : '加载中…'
}

/**
 * Clamp a zoom factor into the range the toolbar offers.
 * @param zoom - requested factor.
 * @returns the factor inside {@link MIN_ZOOM}..{@link MAX_ZOOM}.
 */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 10) / 10))
}
