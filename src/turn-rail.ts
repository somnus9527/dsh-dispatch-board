/**
 * Geometry of a card's turn rail.
 *
 * The rail draws one mark per turn and highlights the turn under the reading
 * line. Picking that turn is pure, so it is tested without a layout engine.
 */

/** One rendered turn's bottom edge, measured from the top of the feed. */
export interface TurnMarkExtent {
  readonly id: string
  readonly bottom: number
}

/**
 * Pick the turn the reading line falls on.
 *
 * Extents arrive in top-to-bottom order (the card's live turn first, then
 * newest first). The line belongs to the first turn that reaches below it; a
 * line past the last turn keeps the last one, so the rail never goes blank
 * while any part of the card is on screen.
 * @param extents - rendered turns, in top-to-bottom order.
 * @param line - reading position, measured from the top of the feed.
 * @returns the active turn id, or null when nothing is rendered.
 */
export function pickActiveTurn(extents: readonly TurnMarkExtent[], line: number): string | null {
  let fallback: string | null = null
  for (const extent of extents) {
    fallback = extent.id
    if (line < extent.bottom) return extent.id
  }
  return fallback
}
