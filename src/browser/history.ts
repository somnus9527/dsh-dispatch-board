/**
 * History and bookmark lists.
 *
 * Both are plain newest-first arrays kept in localStorage. De-duplication is by
 * exact address: the same page visited twice moves to the front instead of
 * pushing a second row, and a query string makes a different entry.
 */

/** One visited or saved page. */
export interface HistoryEntry {
  readonly url: string
  readonly title: string
  /** Epoch milliseconds of the visit, or of the save for a bookmark. */
  readonly at: number
}

/** Rows kept before the oldest is dropped. */
export const HISTORY_LIMIT = 500

/** Bookmarks the bar keeps; saving past this drops the oldest. */
export const BOOKMARK_LIMIT = 200

/**
 * Put one visit at the front of the list.
 * @param list - current entries, newest first.
 * @param entry - the visit to record; its address must be non-empty.
 * @param limit - rows kept.
 * @returns a new list with the address present exactly once.
 */
export function rememberEntry(
  list: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = HISTORY_LIMIT,
): HistoryEntry[] {
  if (entry.url.length === 0) return [...list]
  const kept = list.filter(item => item.url !== entry.url)
  kept.unshift(entry)
  return kept.slice(0, limit)
}

/**
 * Add a bookmark, or remove the one with the same address.
 * @param list - current bookmarks, newest first.
 * @param entry - the page to add; ignored when already saved, which removes it.
 * @param limit - rows kept after an addition.
 * @returns a new list.
 */
export function toggleBookmark(
  list: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = BOOKMARK_LIMIT,
): HistoryEntry[] {
  const existing = list.find(item => item.url === entry.url)
  if (existing !== undefined) return list.filter(item => item.url !== entry.url)
  if (entry.url.length === 0) return [...list]
  return [entry, ...list].slice(0, limit)
}

/**
 * Whether the address is already saved.
 * @param list - current bookmarks.
 * @param url - a page address.
 * @returns whether a bookmark carries that address.
 */
export function bookmarked(list: readonly HistoryEntry[], url: string): boolean {
  return url.length > 0 && list.some(item => item.url === url)
}

/**
 * Drop every entry, keeping the list identity contract.
 * @returns an empty list.
 */
export function emptyHistory(): HistoryEntry[] {
  return []
}

/**
 * Coerce a persisted value into entries.
 *
 * localStorage is user-writable and survives plugin upgrades, so a row is
 * accepted only when every field it is rendered from is present and typed.
 * @param value - parsed JSON, of unknown shape.
 * @param limit - most rows to keep.
 * @returns the typed rows that survived validation.
 */
export function readEntries(value: unknown, limit: number): HistoryEntry[] {
  if (!Array.isArray(value)) return []
  const rows: HistoryEntry[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    const { url, title, at } = row
    if (typeof url !== 'string' || url.length === 0) continue
    if (typeof title !== 'string') continue
    if (typeof at !== 'number' || !Number.isFinite(at)) continue
    rows.push({ url, title, at })
    if (rows.length >= limit) break
  }
  return rows
}
