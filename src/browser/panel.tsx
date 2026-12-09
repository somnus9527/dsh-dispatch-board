/**
 * The panel side of the browser: a placeholder that reports its rectangle.
 *
 * The panel never renders the pages or the toolbar — it only reserves space, and
 * the container on `<body>` follows this element's viewport box. Unmounting the
 * panel removes the placeholder, which reports `null` and hides the container
 * without detaching anything.
 */
import * as React from 'react'
import type { BrowserState, Rect } from './store.ts'

const { useLayoutEffect, useRef, useSyncExternalStore } = React

/** What a slot tells its container. */
export interface SlotHost {
  /**
   * Align the container to this box.
   * @param rect - the slot's viewport rectangle, or `null` when it is gone.
   */
  place(rect: Rect | null): void
}

/**
 * Subscribe to the browser's state.
 * @param source - anything exposing the store's stable pair of functions.
 * @returns the current snapshot.
 */
export function useBrowserState(source: { subscribe: (listener: () => void) => () => void; get: () => BrowserState }): BrowserState {
  return useSyncExternalStore(source.subscribe, source.get)
}

/**
 * Reserve the split column and keep the container aligned to it.
 * @param props - the host that receives the rectangle.
 * @returns the placeholder element.
 */
export function BrowserSlot(props: { host: SlotHost; label: string; width: number | null }): React.ReactElement {
  const { host, label, width } = props
  const hostRef = React.useRef<SlotHost>(host)
  hostRef.current = host
  const node = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const element = node.current
    if (element === null) return
    const report = (): void => {
      const box = element.getBoundingClientRect()
      hostRef.current.place({ left: box.left, top: box.top, width: box.width, height: box.height })
    }
    report()
    const observer = new ResizeObserver(report)
    observer.observe(element)
    window.addEventListener('resize', report)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', report)
      hostRef.current.place(null)
    }
  }, [])

  return (
    <div
      className="db-slot"
      ref={node}
      aria-label={label}
      style={width === null ? undefined : { flexBasis: `${width}px` }}
    />
  )
}

/**
 * Whether a browser state wants the docked column.
 * @param state - current browser state.
 * @returns whether the panel should reserve the right column.
 */
export function wantsSplit(state: BrowserState): boolean {
  return state.open && state.mode === 'split'
}

/**
 * The storage identity a new tab is created against.
 *
 * The native sidebar browser keys a partition on the workspace's canonical CWD,
 * so the board reuses that spelling: a page opened here shares the session with
 * one opened from the sidebar in the same folder.
 * @param path - selected workspace's path, when one is selected.
 * @returns `cwd:<path>`, or the board's own partition when nothing is selected.
 */
export function leaseWorkspace(path: string | undefined): string {
  if (path === undefined || path.length === 0) return 'dispatch-board'
  return `cwd:${path}`
}
