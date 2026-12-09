/**
 * The toolbar's contract with the controller.
 *
 * Kept apart from both sides so the tree can import its actions without
 * importing the controller, and the controller can implement them without
 * importing the React tree.
 */
import type * as React from 'react'
import type { BrowserMode, BrowserState } from './store.ts'

/** Locale lookup the controller and the toolbar share. */
export type Translate = (key: string, params?: Record<string, string | number>) => string

/** Corner a resize gesture pulls. */
export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se'

/** Everything the chrome can ask the controller to do. */
export interface BrowserActions {
  /** Switch forms; `split` brings the board panel back first. */
  setMode(mode: BrowserMode): void
  /** Hide the container; pages stay attached. */
  hide(): void
  newTab(): void
  activate(id: string): void
  closeTab(id: string): void
  back(): void
  forward(): void
  reload(): void
  stop(): void
  /** Release the active tab's guest and attach a new one to the same address. */
  rebuild(): void
  navigate(address: string): void
  setZoom(zoom: number): void
  toggleFind(): void
  setFindQuery(query: string): void
  findNext(forward: boolean): void
  closeFind(): void
  toggleBookmark(): void
  /** Load one address into the active tab, used by history and bookmarks. */
  pull(url: string): void
  clearHistory(): void
  startAnnotation(): void
  stopAnnotation(): void
  chooseTarget(key: string): void
  dropPending(): void
  dismissNotice(id: number): void
  /**
   * Start moving or resizing the floating window.
   * @param event - the pointer that started the gesture.
   * @param mode - `move`, or the corner being pulled.
   */
  beginDrag(event: React.PointerEvent, mode: 'move' | ResizeCorner): void
}

/** Props for the toolbar tree. */
export interface ChromeProps {
  /** Store subscription with a stable identity. */
  readonly subscribe: (listener: () => void) => () => void
  /** Store snapshot with a stable identity. */
  readonly get: () => BrowserState
  readonly actions: BrowserActions
  readonly t: Translate
  /** Page host the page-area surfaces are portalled into, when it exists. */
  readonly portal: Element | null
}
