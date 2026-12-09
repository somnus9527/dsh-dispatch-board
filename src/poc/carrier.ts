/**
 * POC carrier: a plugin-owned fixed container on `<body>`.
 *
 * The board panel unmounts whenever the user opens a Session, and a desktop
 * guest dies with the DOM node that hosts it. This container therefore lives
 * outside React and only moves or hides; the guest is never reparented.
 */

/** Viewport rectangle the carrier is aligned to. */
export interface CarrierRect {
  left: number
  top: number
  width: number
  height: number
}

/** Body-level container that owns the guest element. */
export interface PocCarrier {
  /** Element that receives the guest. */
  readonly host: HTMLElement
  /** Align and show the carrier; `null` hides it without touching the guest. */
  place(rect: CarrierRect | null): void
  /** Whether the carrier is currently on screen. */
  readonly visible: boolean
  /** Remove the carrier and every child. */
  dispose(): void
}

/**
 * Create the carrier.
 *
 * The stacking position sits above the layout's panel content and below the
 * shell's overlay layer, so the POC strip is covered by menus exactly the way
 * the real panel would be.
 * @param zIndex - document-level stacking position.
 * @returns the carrier handle.
 */
export function createCarrier(zIndex = 45): PocCarrier {
  const frame = document.createElement('div')
  frame.id = 'db-poc-carrier'
  frame.style.cssText = [
    'position:fixed',
    'display:none',
    `z-index:${zIndex}`,
    'background:#0b0b0f',
    'box-shadow:0 12px 32px rgba(0,0,0,.45)',
    'border-radius:8px',
    'overflow:hidden',
  ].join(';')
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;inset:0'
  frame.append(host)
  document.body.append(frame)
  let visible = false
  return {
    host,
    get visible(): boolean {
      return visible
    },
    place(rect) {
      if (rect === null) {
        frame.style.display = 'none'
        visible = false
        return
      }
      frame.style.display = 'block'
      frame.style.left = `${Math.round(rect.left)}px`
      frame.style.top = `${Math.round(rect.top)}px`
      frame.style.width = `${Math.round(rect.width)}px`
      frame.style.height = `${Math.round(rect.height)}px`
      visible = true
    },
    dispose() {
      host.replaceChildren()
      frame.remove()
      visible = false
    },
  }
}
