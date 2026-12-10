/**
 * Text search over rendered blocks, shared by the drafts and the file viewer.
 *
 * Matches are painted with the CSS Custom Highlight API, so the search never
 * inserts markup into a surface another owner renders (Lexical's reconciler,
 * the shell's code renderer). Every search is scoped to one block element, so a
 * match can never run across a paragraph, a code line, or a diff row.
 */

/** Registry name painting every match. */
export const FIND_ALL = 'db-find-all'

/** Registry name painting the match the bar is on. */
export const FIND_ACTIVE = 'db-find-active'

/** Block selector used by prose surfaces: one match stays inside one paragraph. */
export const PROSE_BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th'

/** Block selector used by code and diff surfaces: one match stays on one line. */
export const CODE_BLOCKS = '.line, .db-diff-text'

/** Minimal typed view of the CSS Custom Highlight API. */
interface HighlightRegistry {
  set(name: string, value: unknown): void
  delete(name: string): void
}

/** Constructor shape of `Highlight`, which the DOM lib may not declare. */
type HighlightCtor = new (...ranges: Range[]) => unknown

/**
 * The highlight registry, when the renderer ships the Custom Highlight API.
 *
 * Paint-only: matches are shown by the browser without touching the owner's
 * DOM.
 * @returns the registry and constructor, or `null`.
 */
function highlightApi(): { registry: HighlightRegistry; ctor: HighlightCtor } | null {
  const scope = window as Window & { CSS?: { highlights?: HighlightRegistry }; Highlight?: HighlightCtor }
  const registry = scope.CSS?.highlights
  const ctor = scope.Highlight
  return registry !== undefined && typeof ctor === 'function' ? { registry, ctor } : null
}

/**
 * Show every match, with the current one in a stronger colour.
 * @param ranges - match ranges in document order.
 * @param active - index of the current match.
 */
export function paintMatches(ranges: readonly Range[], active: number): void {
  const api = highlightApi()
  if (api === null) return
  api.registry.delete(FIND_ALL)
  api.registry.delete(FIND_ACTIVE)
  if (ranges.length === 0) return
  api.registry.set(FIND_ALL, new api.ctor(...ranges))
  const current = ranges[Math.min(Math.max(active, 0), ranges.length - 1)]
  if (current !== undefined) api.registry.set(FIND_ACTIVE, new api.ctor(current))
}

/** One block of rendered text, with the nodes it came from. */
interface FindSegment {
  readonly text: string
  readonly nodes: readonly Text[]
}

/**
 * Split the rendered text into blocks.
 * @param root - the element holding the rendered text.
 * @param blocks - selector naming one block; text outside any block groups under `root`.
 * @returns one segment per rendered block.
 */
function findSegments(root: HTMLElement, blocks: string): FindSegment[] {
  const segments: FindSegment[] = []
  let nodes: Text[] = []
  let text = ''
  let block: Element | null = null
  const flush = (): void => {
    if (nodes.length > 0) segments.push({ text, nodes })
    nodes = []
    text = ''
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const textNode = node as Text
    const owner = textNode.parentElement?.closest(blocks) ?? root
    if (owner !== block) {
      flush()
      block = owner
    }
    nodes.push(textNode)
    text += textNode.data
  }
  flush()
  return segments
}

/**
 * Locate one text offset inside a segment.
 * @param segment - the block the offset belongs to.
 * @param offset - offset in the segment's concatenated text.
 * @returns the DOM node and offset inside it, or `null` past the end.
 */
function nodeAt(segment: FindSegment, offset: number): { node: Text; offset: number } | null {
  let left = offset
  for (const node of segment.nodes) {
    if (left <= node.data.length) return { node, offset: left }
    left -= node.data.length
  }
  return null
}

/**
 * Find every occurrence of the query in the rendered text.
 *
 * Matching is case-insensitive until the query carries an uppercase letter,
 * which is what makes typing `Button` narrow the list while `button` does not.
 * @param root - the element holding the rendered text.
 * @param query - what the find bar holds.
 * @param blocks - selector naming one block; matches never cross one.
 * @returns match ranges in document order.
 */
export function findRanges(root: HTMLElement, query: string, blocks: string = PROSE_BLOCKS): Range[] {
  const ranges: Range[] = []
  if (query.length === 0) return ranges
  const sensitive = /[A-Z]/.test(query)
  const needle = sensitive ? query : query.toLowerCase()
  for (const segment of findSegments(root, blocks)) {
    const haystack = sensitive ? segment.text : segment.text.toLowerCase()
    let at = haystack.indexOf(needle)
    while (at !== -1) {
      const start = nodeAt(segment, at)
      const end = nodeAt(segment, at + query.length)
      if (start !== null && end !== null) {
        const range = document.createRange()
        range.setStart(start.node, start.offset)
        range.setEnd(end.node, end.offset)
        ranges.push(range)
      }
      at = haystack.indexOf(needle, at + Math.max(needle.length, 1))
    }
  }
  return ranges
}

/**
 * Scroll the surface so one match is visible.
 * @param root - the scrolling element.
 * @param range - the match to bring into view.
 */
export function revealRange(root: HTMLElement, range: Range): void {
  // Robust to a DOM without range geometry (jsdom, the smoke harness).
  if (typeof range.getBoundingClientRect !== 'function') return
  const rect = range.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return
  const box = root.getBoundingClientRect()
  if (rect.top < box.top + 4) root.scrollTop -= box.top - rect.top + 8
  else if (rect.bottom > box.bottom - 4) root.scrollTop += rect.bottom - box.bottom + 8
}
