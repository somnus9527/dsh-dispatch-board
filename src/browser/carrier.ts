/**
 * The browser's own container, owned by the plugin and mounted on `<body>`.
 *
 * The board panel unmounts whenever the user opens a Session, and a desktop
 * guest dies with the DOM node that hosts it. The container therefore lives
 * outside React and only moves or hides: the toolbar and the pages stay in it,
 * so leaving the panel keeps the page alive and the floating window usable from
 * the Session view.
 *
 * The one rule this module enforces is that a guest element is appended to the
 * page host once and never reparented — the main process approves exactly one
 * attachment per lease, so a move would destroy the guest.
 */
import type { Rect } from './store.ts'

/** Handle for the container. */
export interface Carrier {
  /** Fixed outer element; the only one whose geometry changes. */
  readonly frame: HTMLElement
  /** Toolbar host, rendered by the plugin-level React root. */
  readonly chrome: HTMLElement
  /** Page host, one child per tab. */
  readonly pages: HTMLElement
  /**
   * Toast host above the pages.
   *
   * A notice belongs over the page, not in the toolbar's column: as a flex row
   * it pushed the page down every time the toolbar said something.
   */
  readonly toasts: HTMLElement
  /**
   * Frame-level overlay above both hosts.
   *
   * Resize handles live here rather than in the page host: a native guest can
   * paint above its DOM siblings, and a handle that cannot be hit is worse than
   * no handle.
   */
  readonly overlay: HTMLElement
  /** Align and show the container; `null` hides it without touching a guest. */
  place(rect: Rect | null): void
  /** Whether the container is on screen. */
  readonly visible: boolean
  /** Remove the container and every guest element in it. */
  dispose(): void
}

/** Stacking position: above the board's content, below its popups and the shell's. */
const CARRIER_Z = 46

/**
 * Create the container.
 * @returns the carrier handle; the elements are already in the document.
 */
export function createCarrier(): Carrier {
  const frame = document.createElement('div')
  frame.className = 'dbb-frame'
  frame.style.zIndex = String(CARRIER_Z)
  const chrome = document.createElement('div')
  chrome.className = 'dbb-chrome'
  const stage = document.createElement('div')
  stage.className = 'dbb-stage'
  const pages = document.createElement('div')
  pages.className = 'dbb-pages'
  const toasts = document.createElement('div')
  toasts.className = 'dbb-toast-host'
  stage.append(pages, toasts)
  const overlay = document.createElement('div')
  overlay.className = 'dbb-overlay'
  frame.append(chrome, stage, overlay)
  document.body.append(frame)
  let visible = false
  const place = (rect: Rect | null): void => {
    if (rect === null) {
      frame.classList.remove('is-visible')
      visible = false
      return
    }
    frame.classList.add('is-visible')
    frame.style.left = `${Math.round(rect.left)}px`
    frame.style.top = `${Math.round(rect.top)}px`
    frame.style.width = `${Math.round(rect.width)}px`
    frame.style.height = `${Math.round(rect.height)}px`
    visible = true
  }
  return {
    frame,
    chrome,
    pages,
    toasts,
    overlay,
    place,
    get visible(): boolean {
      return visible
    },
    dispose() {
      overlay.replaceChildren()
      pages.replaceChildren()
      frame.remove()
      visible = false
    },
  }
}
