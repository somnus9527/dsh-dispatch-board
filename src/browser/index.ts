/**
 * The board's browser: carrier, guests, toolbar, and annotation wiring.
 *
 * One controller exists per plugin instance, outside React. The panel hands it
 * a rectangle and a workspace identity; everything else — lease acquisition,
 * tab state, persistence, the floating window — lives here so the browser keeps
 * working while the panel is unmounted.
 *
 * The controller is also the chrome's {@link BrowserActions}: the toolbar calls
 * one method per control, and each method ends in a store change that the
 * reconciler turns into guest work.
 */
import * as React from 'react'
import { BrowserChrome } from './chrome.tsx'
import type { BrowserActions, ChromeProps, DragMode, Translate } from './actions.ts'
import { createCarrier, type Carrier } from './carrier.ts'
import { Guest, desktopBridge } from './lease.ts'
import {
  clampRect, clampSplitWidth, BrowserStore,
  type AnnotationTarget, type BrowserMode, type BrowserState, type PendingAnnotation, type Rect,
  type TargetOption,
} from './store.ts'
import { activeTabOf, clampZoom, TAB_LIMIT, type TabRecord, type TabPhase } from './tabs.ts'
import { normalizeAddress } from './url.ts'
import {
  annotationFileName, annotationTarget, annotationText, captureRect, concealOverlay, inspectionActive,
  revealOverlay, startInspection, stopInspection, takePayload, type AnnotatorLabels, type AnnotationPayload,
} from './annotator.ts'
import { BROWSER_CSS } from './styles.ts'
import type { BoardInputHandle } from '../editor.tsx'

/**
 * The module-table `require` the shell's client-module factory binds around
 * this bundle; `react-dom/client` is resolved through it.
 */
declare const require: (specifier: string) => unknown

/** A draft the browser may write an annotation into. */
export interface TargetEntry {
  /** Registry key: `composer`, or `reply:<threadId>`. */
  readonly key: string
  /** Name shown when the user has to choose a landing spot. */
  readonly label: string
  /** Live handle of the mounted editor. */
  readonly input: { readonly current: BoardInputHandle | null }
  /** Adds an attachment to the same draft the text went into. */
  readonly addFiles?: (files: readonly File[]) => void
}

/** React root handle, shaped so the module table's `createRoot` fits it. */
interface RootHandle {
  render(node: React.ReactNode): void
  unmount(): void
}

/**
 * `react-dom/client` from the shell's module table.
 *
 * The toolbar needs its own root on a body-level host, which is not reachable
 * through a slot. A shell that does not seed the entry disables the browser
 * instead of crashing the panel.
 */
const createRootOf: ((container: Element) => RootHandle) | null = (() => {
  try {
    const entry = require('react-dom/client') as { createRoot?: (container: Element) => RootHandle } | undefined
    return typeof entry?.createRoot === 'function' ? entry.createRoot : null
  } catch {
    return null
  }
})()

/** Poll spacing for a committed annotation. */
const ANNOTATE_POLL_MS = 350

/** How long a chrome notice stays before it clears itself. */
const NOTICE_TTL_MS = 6000

/**
 * How long a dock request waits for the panel's slot before falling back.
 *
 * Returning to the board mounts the panel asynchronously, so the split cannot
 * be placed in the same tick; a shell that has no panel at all never reports a
 * rectangle, and the page has to stay reachable.
 */
const DOCK_GRACE_MS = 800

/** Public surface `client.tsx` uses. */
export interface Browser {
  /** Stable listener for `useSyncExternalStore`. */
  readonly subscribe: (listener: () => void) => () => void
  /** Stable snapshot reader for `useSyncExternalStore`. */
  readonly get: () => BrowserState
  /** Whether this shell can host a guest at all. */
  available(): boolean
  /** Open the browser, optionally forcing a form. */
  open(mode?: BrowserMode): void
  /** Open when closed, hide when open. */
  toggle(): void
  /** Hide the container; guests stay alive. */
  hide(): void
  /** Align the container to the panel's slot, or hide it when the slot is gone. */
  place(rect: Rect | null): void
  /** The storage identity new tabs are created against. */
  setWorkspace(key: string): void
  /**
   * Register a mounted draft as an annotation target.
   * @param entry - the target, with a live handle.
   * @returns an unregister function.
   */
  registerTarget(entry: TargetEntry): () => void
  /**
   * Start inspecting the active page, locked to one target.
   * @param target - where the result should land; defaults to the last used target.
   */
  startAnnotation(target?: AnnotationTarget): void
  /** Release every guest, remove the container, and stop polling. */
  dispose(): void
}

/** Construction options. */
export interface BrowserOptions {
  /** Dictionary lookup bound to this plugin's namespace. */
  readonly t: Translate
  /** Brings the board's main panel back; a no-op when this shell has no layout. */
  readonly selectPanel: () => void
}

/** The stylesheet the plugin installs alongside its own. */
export const browserStyles = BROWSER_CSS

/**
 * Own the browser for one plugin instance.
 * @param options - dictionary and panel selection.
 * @returns the controller.
 */
export function createBrowser(options: BrowserOptions): Browser {
  return new BrowserController(options)
}

class BrowserController implements Browser, BrowserActions {
  private readonly options: BrowserOptions
  private readonly store: BrowserStore
  private readonly guests = new Map<string, Guest>()
  private readonly targets = new Map<string, TargetEntry>()
  private carrier: Carrier | undefined
  private root: RootHandle | undefined
  private mounted = false
  /** Last rectangle the panel reported, in viewport pixels. */
  private panelRect: Rect | null = null
  /** Storage identity for tabs created from now on. */
  private workspace = 'dispatch-board'
  private reconciling = false
  private noticeTimer: ReturnType<typeof setTimeout> | null = null
  /** Pending fallback for a dock request that never received a slot. */
  private dockTimer: ReturnType<typeof setTimeout> | null = null
  private annotateTimer: ReturnType<typeof setInterval> | null = null
  /** Tab the annotation poll belongs to. */
  private annotateTab = ''
  private disposed = false

  constructor(options: BrowserOptions) {
    this.options = options
    this.store = new BrowserStore(readStorage())
    this.store.subscribe(this.onStoreChange)
  }

  // -- Browser ------------------------------------------------------------

  readonly subscribe = (listener: () => void): (() => void) => this.store.subscribe(listener)

  readonly get = (): BrowserState => this.store.get()

  available(): boolean {
    return desktopBridge() !== undefined && createRootOf !== null
  }

  open(mode?: BrowserMode): void {
    if (this.disposed) return
    if (!this.available()) {
      this.tell(this.options.t('browserUnsupported'), 'warn')
      return
    }
    if (!this.ensureMounted()) return
    this.store.patch({ open: true, ...(mode === undefined ? {} : { mode }) })
    this.reconcile()
  }

  toggle(): void {
    if (this.store.get().open) this.hide()
    else this.open()
  }

  hide(): void {
    this.closeFind()
    if (this.store.get().annotation.running) this.stopAnnotation()
    this.store.patch({ open: false })
    this.reconcile()
  }

  place(rect: Rect | null): void {
    this.panelRect = rect
    if (rect !== null && this.dockTimer !== null) {
      clearTimeout(this.dockTimer)
      this.dockTimer = null
    }
    // A guest attached while its host has no box can come up blank, so the
    // reconciler attaches guests only after this rect has been applied.
    this.reconcile()
  }

  setWorkspace(key: string): void {
    if (key.length === 0) return
    this.workspace = key
  }

  registerTarget(entry: TargetEntry): () => void {
    this.targets.set(entry.key, entry)
    this.publishTargets()
    return () => {
      if (this.targets.get(entry.key) !== entry) return
      this.targets.delete(entry.key)
      this.publishTargets()
    }
  }

  startAnnotation(target?: AnnotationTarget): void {
    const state = this.store.get()
    const tab = activeTabOf(state.tabSet)
    if (tab === undefined) {
      this.tell(this.options.t('browserNoTab'), 'warn')
      return
    }
    const guest = this.guests.get(tab.id)
    if (guest === undefined) {
      this.tell(this.options.t('browserNoPage'), 'warn')
      return
    }
    // An explicit target wins; otherwise the landing spot is decided when the
    // note is committed, so a reply box opened (or closed) mid-annotation is
    // honored instead of a target frozen at the start.
    this.store.patch({ annotation: { running: true, target: target ?? null, pending: state.annotation.pending } })
    void startInspection(guest, this.annotatorLabels()).then((started) => {
      if (!started) {
        this.store.patch({ annotation: { running: false, target: null, pending: this.store.get().annotation.pending } })
        this.tell(this.options.t('browserNoGuest'), 'warn')
        return
      }
      this.annotateTab = tab.id
      this.startPolling()
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.stopPolling()
    if (this.noticeTimer !== null) clearTimeout(this.noticeTimer)
    this.noticeTimer = null
    if (this.dockTimer !== null) clearTimeout(this.dockTimer)
    this.dockTimer = null
    this.store.flush()
    this.root?.unmount()
    this.root = undefined
    this.mounted = false
    for (const guest of this.guests.values()) void guest.dispose()
    this.guests.clear()
    this.carrier?.dispose()
    this.carrier = undefined
  }

  // -- BrowserActions -----------------------------------------------------

  setMode(mode: BrowserMode): void {
    const state = this.store.get()
    if (mode === state.mode) return
    if (mode === 'split') {
      // Splitting needs a slot: bring the panel back first, then let its
      // rectangle arrive through `place`. Until it does, the container stays
      // hidden rather than covering a page it cannot align to.
      const docked = this.panelRect !== null
      this.store.patch({ mode: 'split' })
      this.reconcile()
      if (docked) return
      this.options.selectPanel()
      if (this.dockTimer !== null) clearTimeout(this.dockTimer)
      this.dockTimer = setTimeout(() => {
        this.dockTimer = null
        if (this.panelRect !== null || this.store.get().mode !== 'split') return
        this.store.patch({ mode: 'float' })
        this.tell(this.options.t('browserPanelMissing'), 'warn')
      }, DOCK_GRACE_MS)
      return
    }
    const start = this.panelRect ?? state.float
    this.store.patch({ mode: 'float', float: clampRect(start) })
    this.reconcile()
  }

  newTab(): void {
    const before = this.store.get().tabSet.tabs.length
    if (before >= TAB_LIMIT) {
      this.tell(this.options.t('browserTabLimit', { n: TAB_LIMIT }), 'warn')
      return
    }
    this.store.addTab(this.workspace, '')
    this.reconcile()
  }

  activate(id: string): void {
    this.store.activateTab(id)
    this.reconcile()
  }

  closeTab(id: string): void {
    const tabs = this.store.get().tabSet.tabs
    // The last tab is the browser: closing it takes the window with it.
    if (tabs.length === 1 && tabs[0]?.id === id) {
      // Close the container first: a reconciler that sees an open browser with
      // no tabs would otherwise fill the empty set with a blank tab.
      this.hide()
      this.store.closeTab(id)
      return
    }
    this.store.closeTab(id)
    this.reconcile()
  }

  reopenTab(): void {
    if (!this.store.reopenTab()) {
      this.tell(this.options.t('browserNothingClosed'), 'warn')
      return
    }
    this.reconcile()
  }

  back(): void {
    this.activeGuest()?.back()
  }

  forward(): void {
    this.activeGuest()?.forward()
  }

  reload(): void {
    const tab = activeTabOf(this.store.get().tabSet)
    if (tab === undefined) return
    const guest = this.guests.get(tab.id)
    if (guest === undefined) {
      this.reconcile()
      return
    }
    // A failed load leaves an error document; reload would repeat it.
    if (tab.error.length > 0 && tab.url.length > 0) {
      this.store.patchTab(tab.id, { error: '', phase: 'pending' })
      void guest.navigate(tab.url)
      return
    }
    guest.reload()
  }

  stop(): void {
    this.activeGuest()?.stop()
  }

  rebuild(): void {
    const tab = activeTabOf(this.store.get().tabSet)
    if (tab === undefined) return
    const guest = this.guests.get(tab.id)
    if (guest === undefined) {
      this.reconcile()
      return
    }
    this.store.patchTab(tab.id, { phase: 'pending', error: '' })
    void guest.rebuild()
  }

  navigate(address: string): void {
    const url = normalizeAddress(address)
    if (url === null) {
      this.tell(this.options.t('browserBadAddress'), 'warn')
      return
    }
    const tab = activeTabOf(this.store.get().tabSet)
    if (tab === undefined) return
    const guest = this.guests.get(tab.id)
    if (guest === undefined) {
      this.store.patchTab(tab.id, { url, error: '', phase: 'pending' })
      this.reconcile()
      return
    }
    // Show the resolved address at once: the bar must read `https://…` the
    // moment the user presses Enter, not after the document commits.
    this.store.patchTab(tab.id, { url, error: '', loading: true })
    void guest.navigate(url)
  }

  pull(url: string): void {
    this.navigate(url)
  }

  setZoom(zoom: number): void {
    const tab = activeTabOf(this.store.get().tabSet)
    if (tab === undefined) return
    const next = clampZoom(zoom)
    if (next === tab.zoom) return
    this.store.patchTab(tab.id, { zoom: next })
    this.guests.get(tab.id)?.applyZoom(next)
  }

  toggleFind(): void {
    const state = this.store.get()
    if (state.find.open) {
      this.closeFind()
      return
    }
    this.store.patch({ find: { open: true, query: state.find.query, matches: 0, active: 0 } })
  }

  setFindQuery(query: string): void {
    const state = this.store.get()
    if (state.find.query === query) return
    this.store.patch({ find: { ...state.find, query, matches: 0, active: 0 } })
    this.activeGuest()?.find(query, true)
  }

  findNext(forward: boolean): void {
    const state = this.store.get()
    if (state.find.query.length === 0) return
    this.activeGuest()?.find(state.find.query, forward, true)
  }

  closeFind(): void {
    const state = this.store.get()
    if (!state.find.open) return
    this.activeGuest()?.stopFind()
    this.store.patch({ find: { open: false, query: '', matches: 0, active: 0 } })
  }

  toggleBookmark(): void {
    const tab = activeTabOf(this.store.get().tabSet)
    if (tab === undefined || tab.url.length === 0) {
      this.tell(this.options.t('browserNoPage'), 'warn')
      return
    }
    this.store.toggleBookmark(tab.url, tab.title)
  }

  clearHistory(): void {
    this.store.clearHistory()
  }

  stopAnnotation(): void {
    this.stopPolling()
    const guest = this.guests.get(this.annotateTab) ?? this.activeGuest()
    if (guest !== undefined) void stopInspection(guest)
    this.annotateTab = ''
    this.resetAnnotation()
  }

  chooseTarget(key: string): void {
    const state = this.store.get()
    const pending = state.annotation.pending
    if (pending === null) return
    if (!this.writeInto(key, pending)) {
      this.tell(this.options.t('browserAnnotationMissed'), 'warn')
      return
    }
    this.clearPending()
  }

  dropPending(): void {
    this.clearPending()
  }

  dismissNotice(id: number): void {
    this.store.clearNotice(id)
  }

  beginDrag(event: React.PointerEvent, mode: DragMode): void {
    const state = this.store.get()
    const originX = event.clientX
    const originY = event.clientY
    const previousSelect = document.body.style.userSelect
    document.body.style.userSelect = 'none'

    // The docked column is resized against the task area; only its west edge
    // exists, and the width it settles on is what the panel keeps.
    if (state.mode === 'split') {
      if (mode !== 'west') return
      const start = state.splitWidth ?? Math.round(this.carrier?.frame.getBoundingClientRect().width ?? 480)
      const move = (moveEvent: PointerEvent): void => {
        this.store.patch({ splitWidth: clampSplitWidth(start - (moveEvent.clientX - originX)) })
      }
      this.trackPointer(move, previousSelect)
      return
    }

    const start = state.float
    const move = (moveEvent: PointerEvent): void => {
      const dx = moveEvent.clientX - originX
      const dy = moveEvent.clientY - originY
      let next: Rect
      if (mode === 'move') {
        next = { ...start, left: start.left + dx, top: start.top + dy }
      } else {
        const west = mode === 'west' || mode === 'nw' || mode === 'sw'
        const east = mode === 'east' || mode === 'ne' || mode === 'se'
        const north = mode === 'north' || mode === 'nw' || mode === 'ne'
        const south = mode === 'south' || mode === 'sw' || mode === 'se'
        next = {
          left: west ? start.left + dx : start.left,
          top: north ? start.top + dy : start.top,
          width: west ? start.width - dx : east ? start.width + dx : start.width,
          height: north ? start.height - dy : south ? start.height + dy : start.height,
        }
      }
      this.store.patch({ float: clampRect(next) })
    }
    this.trackPointer(move, previousSelect)
  }

  // -- Internals ----------------------------------------------------------

  private readonly onStoreChange = (): void => {
    this.reconcile()
  }

  /**
   * The toolbar's actions, each bound to this controller.
   *
   * A React handler receives this object and may call any member; every entry is
   * an arrow so a call site that passes one as `onClick={actions.x}` still runs
   * with the controller as `this`. The `BrowserActions` annotation makes a
   * missing entry a compile error.
   */
  private readonly toolbar: BrowserActions = {
    setMode: (mode) => this.setMode(mode),
    hide: () => this.hide(),
    newTab: () => this.newTab(),
    activate: (id) => this.activate(id),
    closeTab: (id) => this.closeTab(id),
    back: () => this.back(),
    forward: () => this.forward(),
    reload: () => this.reload(),
    stop: () => this.stop(),
    rebuild: () => this.rebuild(),
    navigate: (address) => this.navigate(address),
    setZoom: (zoom) => this.setZoom(zoom),
    toggleFind: () => this.toggleFind(),
    setFindQuery: (query) => this.setFindQuery(query),
    findNext: (forward) => this.findNext(forward),
    closeFind: () => this.closeFind(),
    toggleBookmark: () => this.toggleBookmark(),
    pull: (url) => this.pull(url),
    clearHistory: () => this.clearHistory(),
    startAnnotation: () => this.startAnnotation(),
    stopAnnotation: () => this.stopAnnotation(),
    chooseTarget: (key) => this.chooseTarget(key),
    dropPending: () => this.dropPending(),
    dismissNotice: (id) => this.dismissNotice(id),
    beginDrag: (event, mode) => this.beginDrag(event, mode),
  }

  /**
   * Mount the carrier and toolbar once.
   * @returns whether the browser can render here.
   */
  private ensureMounted(): boolean {
    if (this.mounted) return true
    if (!this.available()) return false
    const carrier = createCarrier()
    this.carrier = carrier
    const root = createRootOf?.(carrier.chrome)
    if (root === undefined || root === null) {
      carrier.dispose()
      this.carrier = undefined
      return false
    }
    this.root = root
    this.mounted = true
    const props: ChromeProps = {
      subscribe: this.store.subscribe,
      get: this.store.get,
      actions: this.toolbar,
      t: this.options.t,
      portal: carrier.pages,
      overlay: carrier.overlay,
      toasts: carrier.toasts,
    }
    root.render(React.createElement(BrowserChrome, props))
    return true
  }

  /**
   * Bring guests in line with the store.
   *
   * Only the visible browser's active tab owns a guest. Every other tab is a
   * durable URL record whose guest is acquired again on activation; hiding
   * the carrier releases all of them. Runs on every store change and every
   * placement, so it must be idempotent and must not re-enter itself.
   */
  private reconcile(): void {
    if (this.reconciling || this.disposed) return
    this.reconciling = true
    try {
      const carrier = this.carrier
      if (carrier === undefined) return
      let state = this.store.get()
      if (state.open && state.tabSet.tabs.length === 0) {
        this.store.addTab(this.workspace, '')
        state = this.store.get()
      }
      this.applyPlacement()
      // A hidden carrier or a view switched to a Session has no usable box.
      // Keeping its webContents would pin a renderer and every timer and
      // document it owns for the rest of the process lifetime.
      const liveId = state.open && carrier.visible ? state.tabSet.activeId : ''
      for (const id of [...this.guests.keys()]) {
        if (id !== liveId) this.releaseGuest(id)
      }
      if (liveId.length === 0) return
      const active = this.store.get().tabSet.tabs.find(tab => tab.id === liveId)
      if (active !== undefined) this.ensureGuest(active)?.setVisible(true)
    } finally {
      this.reconciling = false
    }
  }

  /**
   * Release one tab's guest while retaining the tab for a later resume.
   *
   * The pending record keeps its committed URL, title and zoom so activating
   * the tab, reopening the browser or returning to the board can attach a
   * fresh guest to the same address without persisting page memory.
   * @param id - the tab whose live guest should be dropped.
   */
  private releaseGuest(id: string): void {
    const guest = this.guests.get(id)
    if (guest === undefined) return
    this.guests.delete(id)
    if (this.annotateTab === id) {
      this.stopPolling()
      this.annotateTab = ''
      this.resetAnnotation()
    }
    if (this.store.get().tabSet.tabs.some(tab => tab.id === id)) {
      this.store.patchTab(id, {
        phase: 'pending',
        loading: false,
        error: '',
        canGoBack: false,
        canGoForward: false,
      })
    }
    void guest.dispose()
  }

  /**
   * Attach a guest for one tab when it has an address.
   * @param tab - the tab record.
   * @returns the guest, or `undefined` for a tab that has not navigated yet.
   */
  private ensureGuest(tab: TabRecord): Guest | undefined {
    const existing = this.guests.get(tab.id)
    if (existing !== undefined) return existing
    const carrier = this.carrier
    if (carrier === undefined || tab.url.length === 0) return undefined
    const guest = new Guest({
      workspace: tab.workspace,
      host: carrier.pages,
      zoom: tab.zoom,
      onState: (state) => {
        this.store.patchTab(tab.id, {
          url: state.url.length > 0 ? state.url : tab.url,
          title: state.title,
          phase: tabPhaseOf(state.phase),
          loading: state.loading,
          error: state.error,
          canGoBack: state.canGoBack,
          canGoForward: state.canGoForward,
        })
      },
      onCommit: (url, title) => {
        this.store.patchTab(tab.id, { url, title })
        this.store.rememberVisit(url, title)
      },
      onOpenRequested: (url) => {
        const next = normalizeAddress(url)
        if (next === null) return
        if (this.store.get().tabSet.tabs.length >= TAB_LIMIT) {
          this.tell(this.options.t('browserTabLimit', { n: TAB_LIMIT }), 'warn')
          return
        }
        this.store.addTab(this.workspace, next)
        this.reconcile()
      },
      onFind: (matches, active) => {
        const find = this.store.get().find
        this.store.patch({ find: { ...find, matches, active } })
      },
    })
    this.guests.set(tab.id, guest)
    void guest.attach(tab.url)
    return guest
  }

  /** Put the container where the current form wants it. */
  private applyPlacement(): void {
    const carrier = this.carrier
    if (carrier === undefined) return
    const state = this.store.get()
    if (!state.open) {
      carrier.place(null)
      return
    }
    if (state.mode === 'float') {
      carrier.frame.classList.add('is-float')
      carrier.place(clampRect(state.float))
      return
    }
    carrier.frame.classList.remove('is-float')
    carrier.place(usableRect(this.panelRect) ? this.panelRect : null)
  }

  /**
   * Follow a pointer until it is released.
   * @param move - called with every pointer move.
   * @param previousSelect - `body.userSelect` to restore on release.
   */
  private trackPointer(move: (event: PointerEvent) => void, previousSelect: string): void {
    const end = (): void => {
      document.body.style.userSelect = previousSelect
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      this.store.flush()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  private activeGuest(): Guest | undefined {
    const tab = activeTabOf(this.store.get().tabSet)
    return tab === undefined ? undefined : this.guests.get(tab.id)
  }

  /** Start watching the page for a committed annotation. */
  private startPolling(): void {
    this.stopPolling()
    const tabId = this.annotateTab
    this.annotateTimer = setInterval(() => {
      if (tabId !== this.annotateTab) return
      const guest = this.guests.get(tabId)
      if (guest === undefined) {
        this.stopPolling()
        this.annotateTab = ''
        this.resetAnnotation()
        return
      }
      void this.pollOnce(guest, tabId)
    }, ANNOTATE_POLL_MS)
  }

  private async pollOnce(guest: Guest, tabId: string): Promise<void> {
    const pick = await takePayload(guest)
    if (pick.kind === 'payload') {
      this.stopPolling()
      this.annotateTab = ''
      await this.commitAnnotation(guest, pick.payload)
      return
    }
    if (pick.kind === 'invalid') {
      // A payload the host cannot read would otherwise vanish with no feedback.
      this.stopPolling()
      this.annotateTab = ''
      this.resetAnnotation()
      this.tell(this.options.t('browserAnnotationBroken'), 'warn')
      return
    }
    if (tabId !== this.annotateTab) return
    if (await inspectionActive(guest)) return
    // A commit stores its payload and then ends the session, so a poll that
    // lands between those two steps sees "nothing yet" followed by "no longer
    // inspecting". Read once more before treating that as a cancel.
    const late = await takePayload(guest)
    this.stopPolling()
    this.annotateTab = ''
    if (late.kind === 'payload') {
      await this.commitAnnotation(guest, late.payload)
      return
    }
    this.resetAnnotation()
    if (late.kind === 'invalid') {
      this.tell(this.options.t('browserAnnotationBroken'), 'warn')
    }
  }

  /** Drop inspection mode while keeping a payload that is already pending. */
  private resetAnnotation(): void {
    const state = this.store.get()
    if (!state.annotation.running) return
    this.store.patch({ annotation: { running: false, target: null, pending: state.annotation.pending } })
  }

  /**
   * Turn a page payload into draft text and, when asked, a screenshot.
   * @param guest - the guest the payload came from.
   * @param payload - validated page result.
   */
  private async commitAnnotation(guest: Guest, payload: AnnotationPayload): Promise<void> {
    const state = this.store.get()
    const target = state.annotation.target ?? this.preferredTarget()
    let file: File | null = null
    let shotName: string | null = null
    if (payload.shot) {
      shotName = annotationFileName(new Date())
      file = await this.shoot(guest, payload, shotName)
      if (file === null) {
        shotName = null
        this.tell(this.options.t('browserShotFailed'), 'warn')
      }
    }
    // The block names the image it travels with: a draft can carry several
    // annotations and several screenshots, and the name is what pairs them.
    const text = annotationText(payload, shotName)
    // The draft shows a chip; the block behind it is what the prompt carries.
    const label = this.options.t(shotName === null ? 'browserAnnotationChip' : 'browserAnnotationChipShot', {
      target: annotationTarget(payload),
    })
    if (this.writeInto(keyOf(target), { text, label, file })) {
      this.store.patch({ annotation: { running: false, target: null, pending: null } })
      return
    }
    this.store.patch({
      annotation: { running: false, target: null, pending: { text, label, file } },
    })
    this.tell(this.options.t('browserAnnotationMissed'), 'warn')
  }

  /**
   * Capture the annotated element.
   * @param guest - the guest the payload came from.
   * @param payload - validated page result.
   * @param name - file name the generated block refers to.
   * @returns the image as a file, or `null` when the capture failed.
   */
  private async shoot(guest: Guest, payload: AnnotationPayload, name: string): Promise<File | null> {
    try {
      await concealOverlay(guest)
      await new Promise<void>((resolve) => { window.requestAnimationFrame(() => resolve()) })
      const dataUrl = await guest.capture(captureRect(payload.rect, guest.zoomFactor(), guest.viewportSize()))
      const response = await fetch(dataUrl)
      const blob = await response.blob()
      return new File([blob], name, { type: 'image/png' })
    } catch {
      return null
    } finally {
      void revealOverlay(guest)
    }
  }

  /**
   * Write an annotation into a registered draft.
   * @param key - registry key of the target.
   * @param content - text and optional screenshot.
   * @returns whether the draft accepted it.
   */
  private writeInto(key: string, content: PendingAnnotation): boolean {
    const entry = this.targets.get(key)
    if (entry === undefined) return false
    const handle = entry.input.current
    if (handle === null || handle === undefined) return false
    handle.appendAnnotation({
      block: content.text,
      label: content.label,
      shot: content.file !== null,
      remove: this.options.t('browserAnnotationRemove'),
    })
    if (content.file !== null) entry.addFiles?.([content.file])
    handle.focus()
    this.tell(this.options.t('browserAnnotationAdded', { target: entry.label }))
    return true
  }

  private clearPending(): void {
    const state = this.store.get()
    if (state.annotation.pending === null) return
    this.store.patch({ annotation: { running: false, target: null, pending: null } })
  }

  /**
   * Where an annotation lands when the user did not pick.
   *
   * A reply box the user opened with 「继续」 is a deliberate place to write, so
   * it outranks the always-mounted dispatch composer. Several open reply boxes
   * are ordered by when they were registered, which is when they were opened.
   * @returns the target to try first.
   */
  private preferredTarget(): AnnotationTarget {
    const openReply = [...this.targets.keys()].filter(key => key.startsWith('reply:')).pop()
    if (openReply !== undefined) return { kind: 'reply', threadId: openReply.slice('reply:'.length) }
    return { kind: 'composer' }
  }

  private publishTargets(): void {
    const rows: TargetOption[] = [...this.targets.values()]
      .sort((left, right) => rank(left.key) - rank(right.key))
      .map(entry => ({ key: entry.key, label: entry.label }))
    this.store.setTargets(rows)
  }

  private annotatorLabels(): AnnotatorLabels {
    const t = this.options.t
    return {
      placeholder: t('annotatorNotePlaceholder'),
      shot: t('annotatorShot'),
      submit: t('annotatorSubmit'),
      cancel: t('annotatorCancel'),
    }
  }

  private stopPolling(): void {
    if (this.annotateTimer !== null) clearInterval(this.annotateTimer)
    this.annotateTimer = null
  }

  private tell(text: string, tone: 'info' | 'warn' = 'info'): void {
    this.store.notice(text, tone)
    if (this.noticeTimer !== null) clearTimeout(this.noticeTimer)
    const id = this.store.get().notice?.id ?? 0
    this.noticeTimer = setTimeout(() => {
      this.noticeTimer = null
      this.store.clearNotice(id)
    }, NOTICE_TTL_MS)
  }
}

/**
 * Whether a slot rectangle is big enough to attach a guest into.
 *
 * The panel reports its box from a layout effect; a box that is still collapsed
 * (or reported mid-transition) would leave the guest attached at zero size.
 * @param rect - the reported rectangle, or `null`.
 * @returns whether the carrier can be shown there.
 */
function usableRect(rect: Rect | null): rect is Rect {
  return rect !== null && rect.width >= 80 && rect.height >= 80
}

/** Sort key placing reply boxes before the always-mounted composer. */
function rank(key: string): number {
  return key === 'composer' ? 1 : 0
}

/**
 * Registry key for a target.
 * @param target - the annotation target.
 * @returns its registry key.
 */
export function keyOf(target: AnnotationTarget): string {
  return target.kind === 'composer' ? 'composer' : `reply:${target.threadId}`
}

/**
 * Map a guest phase onto a tab phase.
 * @param phase - the guest's own phase.
 * @returns the tab phase shown in the strip.
 */
function tabPhaseOf(phase: string): TabPhase {
  switch (phase) {
    case 'acquiring': return 'acquiring'
    case 'attached': return 'attached'
    case 'failed': return 'failed'
    default: return 'pending'
  }
}

/**
 * The storage this browser persists into.
 * @returns localStorage, or `null` when the shell refuses it.
 */
function readStorage(): Storage | null {
  try {
    const storage = window.localStorage
    const probe = 'db-browser.probe'
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    return null
  }
}
