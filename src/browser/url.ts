/**
 * Address rules for the board's browser.
 *
 * The desktop guest approves only http(s) main-frame navigation, so anything
 * else is refused here rather than by a failed load: a typed address that never
 * reaches `loadURL` cannot enter history, prompt for a scheme handler, or leave
 * the page on an error screen.
 */

/** Longest accepted address; longer input is a paste accident, not a page. */
export const MAX_ADDRESS_CHARS = 2048

/** Prefix the desktop main process reserves for a guest's inert first document. */
const BOOTSTRAP_PREFIX = 'about:blank#'

/**
 * Resolve address-bar text into a loadable http(s) URL.
 *
 * Input without an explicit `scheme://` is treated as a bare host and given
 * `https://`, so `example.com` and `localhost:3000` both work. An explicit
 * scheme is kept so `file:`, `javascript:`, and `data:` are refused instead of
 * being rescued by the prefix.
 * @param input - raw address-bar text, with or without a scheme.
 * @returns the absolute URL, or `null` when it is not an http(s) address.
 */
export function normalizeAddress(input: string): string | null {
  const text = input.trim()
  if (text.length === 0 || text.length > MAX_ADDRESS_CHARS) return null
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.hostname.length === 0) return null
  return url.href
}

/**
 * The lease a bootstrap document carries.
 * @param url - a guest document address.
 * @returns the lease, or `''` when the address is a real page.
 */
export function bootstrapLease(url: string): string {
  return url.startsWith(BOOTSTRAP_PREFIX) ? url.slice(BOOTSTRAP_PREFIX.length) : ''
}

/**
 * Whether `url` is the inert document a freshly attached guest starts on.
 *
 * That document is a real navigation: it fires `did-navigate` and the first
 * `dom-ready`. It must not enter history, must not be reported as the tab's
 * address, and must never receive the inspection script.
 * @param url - a guest document address.
 * @param lease - the lease this guest was created with.
 * @returns whether the address is that guest's bootstrap document.
 */
export function isBootstrapDocument(url: string, lease: string): boolean {
  return lease.length > 0 && url === `${BOOTSTRAP_PREFIX}${lease}`
}

/**
 * Address text for the bar and for tab titles.
 * @param url - a committed address.
 * @returns host and path, without a trailing slash on a bare origin.
 */
export function displayAddress(url: string): string {
  if (url.length === 0) return ''
  try {
    const parsed = new URL(url)
    const path = parsed.pathname === '/' ? '' : parsed.pathname
    return `${parsed.host}${path}${parsed.search}${parsed.hash}`
  } catch {
    return url
  }
}

/**
 * Whether two addresses point at the same document.
 * @param left - one committed address.
 * @param right - another committed address.
 * @returns whether both normalize to the same URL.
 */
export function sameAddress(left: string, right: string): boolean {
  if (left === right) return true
  const a = normalizeAddress(left)
  const b = normalizeAddress(right)
  return a !== null && a === b
}
