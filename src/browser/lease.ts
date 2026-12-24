/**
 * One tab's guest: its desktop lease, its `<webview>`, and its navigation state.
 *
 * The main process approves exactly one attachment per lease, so a physical
 * rebuild always acquires a fresh lease before a new element is created. The
 * element is appended to the page host once and never moved; visibility and
 * geometry changes happen on the carrier or on the element's own style.
 *
 * A fresh guest starts on an inert `about:blank#<lease>` document. That is a
 * real navigation — it fires `did-navigate` and the first `dom-ready` — so it is
 * filtered here rather than reported to the tab.
 */
import { isBootstrapDocument } from './url.ts'

/** Reservation returned by the desktop bridge. */
export interface DesktopReservation {
  readonly lease: string
  readonly partition: string
}

/** The subset of the desktop browser bridge this module uses. */
export interface DesktopBrowserBridge {
  acquire(workspace: string): Promise<DesktopReservation>
  release(lease: string): Promise<void>
  onOpenRequested(lease: string, listener: (url: string) => void): () => void
}

/** The subset of Electron's `<webview>` API this module uses. */
export interface WebviewElement extends HTMLElement {
  loadURL(url: string): Promise<void>
  getURL(): string
  getTitle(): string
  canGoBack(): boolean
  canGoForward(): boolean
  goBack(): void
  goForward(): void
  reload(): void
  stop(): void
  isLoading(): boolean
  executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>
  setZoomFactor(factor: number): void
  findInPage(text: string, options?: { forward?: boolean; findNext?: boolean }): number
  stopFindInPage(action: 'clearSelection' | 'keepSelection' | 'activateSelection'): void
  capturePage(rect?: { x: number; y: number; width: number; height: number }): Promise<{ toDataURL(): string }>
  clearHistory(): void
}

/** Where the guest is in its own lifecycle. */
export type GuestPhase = 'idle' | 'acquiring' | 'attached' | 'failed' | 'closed'

/** Observable guest state. */
export interface GuestState {
  readonly phase: GuestPhase
  readonly lease: string
  readonly url: string
  readonly title: string
  readonly loading: boolean
  readonly error: string
  readonly canGoBack: boolean
  readonly canGoForward: boolean
}

/** Wiring a guest needs from its owner. */
export interface GuestOptions {
  /** Storage account approved by the main process. */
  readonly workspace: string
  /** Element that receives the guest. */
  readonly host: HTMLElement
  /** Zoom factor applied to every document. */
  readonly zoom: number
  /** Called on every state change. */
  readonly onState: (state: GuestState) => void
  /** Called after a main-frame document commits, bootstrap excluded. */
  readonly onCommit: (url: string, title: string) => void
  /** Called when the page asked for a new window, which the guest turned into a navigation. */
  readonly onOpenRequested?: (url: string) => void
  /** Called with find results for the current page. */
  readonly onFind?: (matches: number, active: number) => void
  /** Optional diagnostic line; the console is the only sink. */
  readonly log?: (line: string) => void
}

/** Read the desktop bridge, or `undefined` outside the desktop shell. */
export function desktopBridge(): DesktopBrowserBridge | undefined {
  const host = (window as { dshDesktop?: { browser?: DesktopBrowserBridge } } | undefined)?.dshDesktop
  const bridge = host?.browser
  return typeof bridge?.acquire === 'function' && typeof bridge.release === 'function' ? bridge : undefined
}

/** Render one thrown value as a single line. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * One guest with its lease and element.
 *
 * Construct one per tab and call {@link attach} once; the same instance handles
 * every later navigation. A guest that lost its process is replaced through
 * {@link rebuild}, never reused.
 */
export class Guest {
  private state: GuestState = {
    phase: 'idle', lease: '', url: '', title: '', loading: false, error: '', canGoBack: false, canGoForward: false,
  }
  private readonly options: GuestOptions
  private element: WebviewElement | undefined
  private ready = false
  private firstDocument = true
  private pendingUrl: string | undefined
  private zoom: number
  private readonly disposers: Array<() => void> = []
  private disposed = false

  /** @param options - host, workspace, and the callbacks this guest reports through. */
  constructor(options: GuestOptions) {
    this.options = options
    this.zoom = options.zoom
  }

  /** @returns the current guest state. */
  snapshot(): GuestState {
    return this.state
  }

  /** The element, when one is attached. */
  get webview(): WebviewElement | undefined {
    return this.element
  }

  /**
   * Create the guest and start loading `url`.
   *
   * Idempotent per instance: a second call navigates the attached guest instead
   * of attaching a second element, which the main process would refuse.
   * @param url - validated http(s) address.
   */
  async attach(url: string): Promise<void> {
    if (this.disposed) return
    if (this.element !== undefined) {
      await this.navigate(url)
      return
    }
    const bridge = desktopBridge()
    if (bridge === undefined) {
      this.patch({ phase: 'failed', error: 'desktop bridge unavailable' })
      return
    }
    this.patch({ phase: 'acquiring', error: '', url })
    let reservation: DesktopReservation
    try {
      reservation = await bridge.acquire(this.options.workspace)
    } catch (error) {
      this.patch({ phase: 'failed', loading: false, error: messageOf(error) })
      return
    }
    if (this.disposed) {
      await bridge.release(reservation.lease).catch(() => undefined)
      return
    }
    this.patch({ lease: reservation.lease })
    const element = document.createElement('webview') as WebviewElement
    element.className = 'dbb-page'
    element.setAttribute('name', reservation.lease)
    element.setAttribute('partition', reservation.partition)
    element.setAttribute('allowpopups', '')
    element.setAttribute('src', `about:blank#${reservation.lease}`)
    element.dataset.dbBoardBrowser = 'webview'
    this.element = element
    this.bind(element, bridge, reservation.lease)
    this.options.host.append(element)
    this.pendingUrl = url
    this.log(`lease ${reservation.lease.slice(0, 8)} acquired`)
  }

  /**
   * Load one address in the attached guest.
   * @param url - validated http(s) address.
   */
  async navigate(url: string): Promise<void> {
    const element = this.element
    if (element === undefined) {
      await this.attach(url)
      return
    }
    if (!this.ready) {
      this.pendingUrl = url
      return
    }
    this.patch({ error: '', loading: true })
    try {
      await element.loadURL(url)
    } catch (error) {
      this.patch({ phase: 'failed', loading: false, error: messageOf(error) })
    }
  }

  /** Reload the current document. */
  reload(): void {
    try {
      this.element?.reload()
    } catch (error) {
      this.log(`reload failed: ${messageOf(error)}`)
    }
  }

  /** Go back one entry, when the guest allows it. */
  back(): void {
    try {
      if (this.element?.canGoBack() === true) this.element.goBack()
    } catch (error) {
      this.log(`back failed: ${messageOf(error)}`)
    }
  }

  /** Go forward one entry, when the guest allows it. */
  forward(): void {
    try {
      if (this.element?.canGoForward() === true) this.element.goForward()
    } catch (error) {
      this.log(`forward failed: ${messageOf(error)}`)
    }
  }

  /** Stop the current load. */
  stop(): void {
    try {
      this.element?.stop()
    } catch (error) {
      this.log(`stop failed: ${messageOf(error)}`)
    }
  }

  /**
   * Show or hide the guest without detaching it.
   *
   * `visibility` keeps the element laid out, so a background tab keeps its
   * rendering and scroll position; `display: none` is only used on the carrier.
   * @param visible - whether this tab is the active one.
   */
  setVisible(visible: boolean): void {
    const element = this.element
    if (element === undefined) return
    element.style.visibility = visible ? 'visible' : 'hidden'
    element.style.pointerEvents = visible ? 'auto' : 'none'
  }

  /**
   * Apply a zoom factor.
   * @param zoom - factor between the toolbar's bounds.
   */
  applyZoom(zoom: number): void {
    this.zoom = zoom
    try {
      this.element?.setZoomFactor(zoom)
    } catch (error) {
      this.log(`zoom failed: ${messageOf(error)}`)
    }
  }

  /**
   * Search the current document.
   * @param text - query; an empty query clears the previous search.
   * @param forward - direction for the next hit.
   * @param again - continue the current search instead of starting it over.
   */
  find(text: string, forward: boolean, again = false): void {
    const element = this.element
    if (element === undefined) return
    try {
      if (text.length === 0) {
        element.stopFindInPage('clearSelection')
        return
      }
      element.findInPage(text, { forward, findNext: again })
    } catch (error) {
      this.log(`find failed: ${messageOf(error)}`)
    }
  }

  /** Drop the current search highlight. */
  stopFind(): void {
    try {
      this.element?.stopFindInPage('clearSelection')
    } catch (error) {
      this.log(`stopFind failed: ${messageOf(error)}`)
    }
  }

  /**
   * Evaluate code in the current document.
   * @param code - expression evaluated in the page's main world.
   * @returns whatever the expression evaluates to.
   */
  async evaluate(code: string): Promise<unknown> {
    const element = this.element
    if (element === undefined || !this.ready) throw new Error('guest not ready')
    return element.executeJavaScript(code, false)
  }

  /**
   * Capture part of the visible page.
   * @param rect - rectangle in the guest's device-independent pixels.
   * @returns a PNG data URL.
   */
  async capture(rect: { x: number; y: number; width: number; height: number }): Promise<string> {
    const element = this.element
    if (element === undefined || !this.ready) throw new Error('guest not ready')
    const capped = {
      x: Math.max(0, Math.floor(rect.x)),
      y: Math.max(0, Math.floor(rect.y)),
      width: Math.max(1, Math.floor(rect.width)),
      height: Math.max(1, Math.floor(rect.height)),
    }
    const image = await element.capturePage(capped)
    return image.toDataURL()
  }

  /** The guest's own pixel box, which is the coordinate space `capturePage` uses. */
  viewportSize(): { width: number; height: number } {
    const element = this.element
    if (element === undefined) return { width: 0, height: 0 }
    const box = element.getBoundingClientRect()
    return { width: box.width, height: box.height }
  }

  /**
   * The zoom factor the guest's documents currently render at.
   * @returns the factor last applied.
   */
  zoomFactor(): number {
    return this.zoom
  }

  /**
   * Replace the guest behind the current address.
   *
   * A crashed or destroyed guest cannot be reused: the lease is spent with its
   * process, so this releases and acquires before creating the element again.
   */
  async rebuild(): Promise<void> {
    const url = this.state.url
    await this.detach()
    this.firstDocument = true
    if (url.length > 0) await this.attach(url)
  }

  /** Release the lease and remove the element. */
  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    // The controller keeps the tab's URL and title for a later resume. A
    // disposed guest must not write its empty state back over that record.
    await this.detach(false)
  }

  private async detach(notify = true): Promise<void> {
    const element = this.element
    const lease = this.state.lease
    this.element = undefined
    this.ready = false
    this.pendingUrl = undefined
    while (this.disposers.length > 0) this.disposers.pop()?.()
    element?.remove()
    if (lease.length > 0) {
      const bridge = desktopBridge()
      await bridge?.release(lease).catch((error: unknown) => {
        this.log(`release failed: ${messageOf(error)}`)
      })
    }
    if (notify) {
      this.patch({ phase: 'closed', lease: '', loading: false, title: '' })
    } else {
      this.state = { ...this.state, phase: 'closed', lease: '', loading: false, error: '', title: '', url: '' }
    }
  }

  private bind(element: WebviewElement, bridge: DesktopBrowserBridge, lease: string): void {
    const listen = (name: string, handler: (event: Event) => void): void => {
      element.addEventListener(name, handler)
      this.disposers.push(() => { element.removeEventListener(name, handler) })
    }
    listen('dom-ready', () => {
      this.ready = true
      if (this.firstDocument) {
        this.firstDocument = false
        // The bootstrap document is not a page the user can go back to.
        try {
          element.clearHistory()
        } catch (error) {
          this.log(`clearHistory failed: ${messageOf(error)}`)
        }
      }
      try {
        element.setZoomFactor(this.zoom)
      } catch (error) {
        this.log(`zoom failed: ${messageOf(error)}`)
      }
      if (this.state.phase !== 'attached') this.patch({ phase: 'attached' })
      void this.loadPending()
    })
    listen('did-navigate', () => { this.observe(true) })
    listen('did-navigate-in-page', () => { this.observe(true) })
    listen('page-title-updated', () => { this.observe(false) })
    listen('did-start-loading', () => { this.patch({ loading: true }) })
    listen('did-stop-loading', () => { this.patch({ loading: false }) })
    listen('did-fail-load', (event) => {
      const failure = event as Event & { isMainFrame?: boolean; errorCode?: number; errorDescription?: string }
      if (failure.isMainFrame === false) return
      // -3 is ERR_ABORTED: a superseded navigation, not a broken page.
      if (failure.errorCode === -3) return
      this.patch({
        phase: 'failed',
        loading: false,
        error: `${failure.errorCode ?? '?'} ${failure.errorDescription ?? ''}`.trim(),
      })
      this.log(`did-fail-load ${failure.errorCode} ${failure.errorDescription ?? ''}`)
    })
    listen('found-in-page', (event) => {
      const found = event as Event & { result?: { matches?: number; activeMatchOrdinal?: number } }
      const matches = found.result?.matches ?? 0
      const active = found.result?.activeMatchOrdinal ?? 0
      this.options.onFind?.(matches, active)
    })
    for (const name of ['render-process-gone', 'destroyed']) {
      listen(name, () => {
        this.patch({ phase: 'failed', loading: false, error: `guest ${name}` })
        this.log(`guest ${name}`)
      })
    }
    this.disposers.push(bridge.onOpenRequested(lease, (url) => {
      this.options.onOpenRequested?.(url)
    }))
  }

  private observe(committed: boolean): void {
    const element = this.element
    if (element === undefined) return
    let url = ''
    let title = ''
    try {
      url = element.getURL()
      title = element.getTitle()
    } catch (error) {
      this.log(`address read failed: ${messageOf(error)}`)
      return
    }
    if (isBootstrapDocument(url, this.state.lease)) return
    let canGoBack = false
    let canGoForward = false
    try {
      canGoBack = element.canGoBack()
      canGoForward = element.canGoForward()
    } catch {
      // Before the first commit the element refuses both; both stay false.
    }
    this.patch({ url, title, canGoBack, canGoForward })
    if (committed) this.options.onCommit(url, title)
  }

  private async loadPending(): Promise<void> {
    const element = this.element
    const target = this.pendingUrl
    if (element === undefined || target === undefined) return
    this.pendingUrl = undefined
    this.patch({ error: '', loading: true })
    try {
      await element.loadURL(target)
    } catch (error) {
      this.patch({ phase: 'failed', loading: false, error: messageOf(error) })
    }
  }

  private patch(change: Partial<GuestState>): void {
    if (this.disposed) return
    let changed = false
    const next: GuestState = { ...this.state }
    for (const key of Object.keys(change) as Array<keyof GuestState>) {
      const value = change[key]
      if (value === undefined || Object.is(value, this.state[key])) continue
      Object.assign(next, { [key]: value })
      changed = true
    }
    if (!changed) return
    this.state = next
    this.options.onState(this.state)
  }

  private log(line: string): void {
    this.options.log?.(line)
  }
}
