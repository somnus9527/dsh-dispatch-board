/**
 * POC guest: one `<webview>` and its desktop lease.
 *
 * The main process approves exactly one attachment per lease, so a physical
 * rebuild (navigation crash, release, or an explicit rebuild) always acquires a
 * fresh lease before creating a new element.
 */
import type { PocCarrier } from './carrier.ts'

/** Reservation returned by the desktop bridge. */
interface DesktopReservation {
  lease: string
  partition: string
}

/** The subset of the desktop browser bridge this POC uses. */
export interface DesktopBrowserBridge {
  acquire(workspace: string): Promise<DesktopReservation>
  release(lease: string): Promise<void>
  onOpenRequested(lease: string, listener: (url: string) => void): () => void
}

/** The subset of Electron's `<webview>` API this POC uses. */
export interface PocWebviewElement extends HTMLElement {
  loadURL(url: string): Promise<void>
  getURL(): string
  getTitle(): string
  executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>
  insertCSS(css: string): Promise<string>
  setZoomFactor(factor: number): void
  clearHistory(): void
  reload(): void
  isLoading(): boolean
}

/** Where the guest is in its own lifecycle. */
export type PocPhase = 'idle' | 'acquiring' | 'attached' | 'failed' | 'closed'

/** Observable guest state, rendered by the POC strip. */
export interface PocGuestState {
  phase: PocPhase
  lease: string
  url: string
  title: string
  loading: boolean
  error: string
  lastEvent: string
}

/** Wiring the guest needs from its host. */
export interface PocGuestOptions {
  carrier: PocCarrier
  /** Storage account approved by the main process. */
  workspace: string
  log: (line: string) => void
  onState: (state: PocGuestState) => void
  /** A main-frame navigation committed; the annotator re-injects on it. */
  onNavigated: (url: string) => void
  /** The page asked for a new window, which was turned into a navigation. */
  onOpenRequested?: (url: string) => void
}

/** Read the desktop bridge, or `undefined` outside the desktop shell. */
export function desktopBridge(): DesktopBrowserBridge | undefined {
  const host = (window as unknown as { dshDesktop?: { browser?: DesktopBrowserBridge } }).dshDesktop
  const bridge = host?.browser
  return typeof bridge?.acquire === 'function' && typeof bridge.release === 'function' ? bridge : undefined
}

/**
 * One guest with its lease, element, and navigation state.
 *
 * The element is appended to the carrier exactly once per lease; every later
 * change is a property change or a navigation, never a reparent.
 */
export class PocGuest {
  private state: PocGuestState = {
    phase: 'idle', lease: '', url: '', title: '', loading: false, error: '', lastEvent: 'created',
  }
  private element: PocWebviewElement | undefined
  private ready = false
  private pending: string | undefined
  private firstDocument = true
  private readonly disposers: Array<() => void> = []
  private disposed = false

  constructor(private readonly options: PocGuestOptions) {}

  /** @returns the current guest state. */
  snapshot(): PocGuestState {
    return this.state
  }

  /** The element, when one is attached. */
  get webview(): PocWebviewElement | undefined {
    return this.element
  }

  /**
   * Open a URL, creating the guest when none is attached.
   * @param url - validated http(s) address.
   * @returns after the element is attached and the load was requested.
   */
  async open(url: string): Promise<void> {
    if (this.disposed) return
    if (this.element !== undefined) {
      this.pending = url
      this.patch({ url, error: '', lastEvent: 'loadURL' })
      if (this.ready) await this.loadPending()
      return
    }
    const bridge = desktopBridge()
    if (bridge === undefined) throw new Error('desktop bridge unavailable')
    this.patch({ phase: 'acquiring', error: '', lastEvent: 'acquire', url })
    const reservation = await bridge.acquire(this.options.workspace)
    if (this.disposed) {
      await bridge.release(reservation.lease).catch(() => undefined)
      return
    }
    this.patch({ lease: reservation.lease })
    const element = document.createElement('webview') as PocWebviewElement
    element.id = 'db-poc-webview'
    element.style.cssText = 'width:100%;height:100%;border:0;display:flex'
    element.setAttribute('name', reservation.lease)
    element.setAttribute('partition', reservation.partition)
    element.setAttribute('allowpopups', '')
    element.setAttribute('src', `about:blank#${reservation.lease}`)
    element.dataset.dbPocBrowser = 'webview'
    this.element = element
    this.bindNavigation(element, bridge, reservation.lease)
    this.options.carrier.host.append(element)
    this.pending = url
    this.patch({ lastEvent: 'element-appended' })
    this.options.log(`lease ${reservation.lease.slice(0, 8)} acquired, element appended`)
  }

  /**
   * Evaluate code inside the current document.
   * @param code - expression evaluated in the page's main world.
   * @returns whatever the expression evaluates to.
   */
  async eval(code: string): Promise<unknown> {
    const element = this.element
    if (element === undefined || !this.ready) throw new Error('guest not ready')
    return element.executeJavaScript(code, false)
  }

  /** Release the guest and remove its element; the lease is not reusable. */
  async release(): Promise<void> {
    const element = this.element
    const lease = this.state.lease
    this.element = undefined
    this.ready = false
    this.pending = undefined
    while (this.disposers.length > 0) this.disposers.pop()?.()
    element?.remove()
    if (lease.length > 0) {
      const bridge = desktopBridge()
      await bridge?.release(lease).catch((error: unknown) => {
        this.options.log(`release failed: ${errorMessage(error)}`)
      })
    }
    this.patch({ phase: 'closed', lease: '', loading: false, lastEvent: 'released', title: '' })
    this.options.log('lease released, element removed')
  }

  /**
   * Release and recreate the guest against the current address.
   * @returns after the new element is attached.
   */
  async rebuild(): Promise<void> {
    const url = this.state.url
    await this.release()
    this.firstDocument = true
    if (url.length > 0) await this.open(url)
  }

  /** Release the guest and drop every listener. */
  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    await this.release()
  }

  private bindNavigation(element: PocWebviewElement, bridge: DesktopBrowserBridge, lease: string): void {
    const listen = (name: string, handler: (event: Event) => void): void => {
      element.addEventListener(name, handler)
      this.disposers.push(() => element.removeEventListener(name, handler))
    }
    listen('dom-ready', () => {
      this.ready = true
      this.patch({ phase: 'attached', lastEvent: 'dom-ready' })
      this.options.log('dom-ready (bootstrap document attached)')
      if (this.firstDocument) {
        this.firstDocument = false
        try {
          element.clearHistory()
        } catch (error: unknown) {
          this.options.log(`clearHistory failed: ${errorMessage(error)}`)
        }
      }
      void this.loadPending()
    })
    listen('did-navigate', () => { this.observe('did-navigate', true) })
    listen('did-navigate-in-page', () => { this.observe('did-navigate-in-page', true) })
    listen('page-title-updated', () => { this.observe('page-title-updated', false) })
    listen('did-start-loading', () => { this.patch({ loading: true, lastEvent: 'did-start-loading' }) })
    listen('did-stop-loading', () => { this.patch({ loading: false, lastEvent: 'did-stop-loading' }) })
    listen('did-fail-load', (event) => {
      const failure = event as Event & { isMainFrame?: boolean; errorCode?: number; errorDescription?: string }
      if (failure.isMainFrame === false || failure.errorCode === -3) return
      this.patch({
        phase: 'failed',
        loading: false,
        error: `${failure.errorCode ?? '?'} ${failure.errorDescription ?? ''}`.trim(),
        lastEvent: 'did-fail-load',
      })
      this.options.log(`did-fail-load ${failure.errorCode} ${failure.errorDescription ?? ''}`)
    })
    for (const name of ['render-process-gone', 'destroyed']) {
      listen(name, () => {
        this.patch({ phase: 'failed', loading: false, error: `guest ${name}`, lastEvent: name })
        this.options.log(`guest ${name}: the element exists but its process is gone`)
      })
    }
    const unsubscribe = bridge.onOpenRequested(lease, (url) => {
      this.options.log(`window.open → ${url}`)
      this.options.onOpenRequested?.(url)
    })
    this.disposers.push(unsubscribe)
  }

  private observe(event: string, committed: boolean): void {
    const element = this.element
    if (element === undefined) return
    let url = ''
    let title = ''
    try {
      url = element.getURL()
      title = element.getTitle()
    } catch (error: unknown) {
      this.options.log(`${event} read failed: ${errorMessage(error)}`)
      return
    }
    this.patch({ url, title, lastEvent: event })
    if (committed) this.options.onNavigated(url)
  }

  private async loadPending(): Promise<void> {
    const element = this.element
    const target = this.pending
    if (element === undefined || target === undefined) return
    this.pending = undefined
    try {
      await element.loadURL(target)
      this.options.log(`loadURL ${target}`)
    } catch (error: unknown) {
      this.patch({ phase: 'failed', loading: false, error: errorMessage(error), lastEvent: 'loadURL-failed' })
      this.options.log(`loadURL failed: ${errorMessage(error)}`)
    }
  }

  private patch(change: Partial<PocGuestState>): void {
    this.state = { ...this.state, ...change }
    this.options.onState(this.state)
  }
}

/** Render one thrown value as a single line. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
