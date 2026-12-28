/**
 * Host-controlled open-book web proxy for 降智测试.
 *
 * Only this Host module ever touches the public network for a model. The
 * sandboxed code stays on --network none. URLs are validated before every
 * request and redirect (public http/https only; localhost, private, link-local,
 * metadata and other non-public addresses are refused), DNS is pinned to the
 * checked address, responses are byte/time bounded and only text-like types are
 * returned. Every call is recorded by the runner as a step/artifact.
 */
import { lookup as dnsLookup } from 'node:dns/promises'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createHash } from 'node:crypto'
import { isIP } from 'node:net'

export class CheckupWebError extends Error {
  constructor(code, message) { super(message); this.name = 'CheckupWebError'; this.code = code }
}

function ipv4Number(ip) { return ip.split('.').reduce((acc, part) => ((acc * 256) + Number(part)) >>> 0, 0) }
function privateIPv4(ip) {
  const n = ipv4Number(ip)
  return (n >>> 24 === 0) || (n >>> 24 === 10) || ((n & 0xffc00000) >>> 0) === 0x64400000 || (n >>> 24 === 127)
    || ((n & 0xffff0000) >>> 0) === 0xa9fe0000 || ((n & 0xfff00000) >>> 0) === 0xac100000
    || ((n & 0xffffff00) >>> 0) === 0xc0000000 || ((n & 0xffffff00) >>> 0) === 0xc0000200
    || ((n & 0xffff0000) >>> 0) === 0xc0a80000 || ((n & 0xfffe0000) >>> 0) === 0xc6120000
    || ((n & 0xffffff00) >>> 0) === 0xc6336400 || ((n & 0xffffff00) >>> 0) === 0xcb007100
    || (n >>> 24 >= 224)
}

function privateIPv6(ip) {
  const lower = ip.toLowerCase()
  if (lower === '::' || lower === '::1') return true
  if (lower.startsWith('fe80') || lower.startsWith('fe90') || lower.startsWith('fea0') || lower.startsWith('feb0')) return true
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true
  if (lower.startsWith('ff')) return true
  if (lower.startsWith('::ffff:')) return privateIPv4(lower.slice(7))
  // IPv4-mapped addresses can also appear compressed as ::ffff:7f00:1; refuse all mapped forms unless parsed above.
  return lower.startsWith('::ffff:')
}

/** True when an IP address is not a public internet destination. */
export function isPrivateAddress(address) {
  const family = isIP(address)
  if (family === 4) return privateIPv4(address)
  if (family === 6) return privateIPv6(address)
  return true
}

const HOST_BLOCK = /^(?:localhost|localhost\.|.*\.localhost|.*\.local|.*\.internal|.*\.lan|.*\.home\.arpa|metadata\.google\.internal|instance-data\.ec2\.internal|0\.0\.0\.0)$/i

/** Resolve and validate one URL. Exported for tests of redirect/SSRF handling. */
export async function validatePublicUrl(input, { lookup = dnsLookup } = {}) {
  let url
  try { url = new URL(String(input)) } catch { throw new CheckupWebError('bad-url', '不是合法的 URL') }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new CheckupWebError('bad-scheme', '只允许 http / https URL')
  if (url.username || url.password) throw new CheckupWebError('credentials-in-url', 'URL 不允许携带用户名或密码')
  if (url.port && url.port !== '80' && url.port !== '443') throw new CheckupWebError('bad-port', '只允许默认的 80 / 443 端口')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host.length === 0 || HOST_BLOCK.test(host)) throw new CheckupWebError('blocked-host', '不允许访问本机、内网或特殊用途主机名')
  let addresses
  if (isIP(host)) addresses = [{ address: host, family: isIP(host) }]
  else {
    try { addresses = await lookup(host, { all: true, verbatim: true }) } catch { throw new CheckupWebError('dns-failed', `无法解析主机 ${host}`) }
    if (!Array.isArray(addresses)) addresses = [addresses]
  }
  if (!Array.isArray(addresses) || addresses.length === 0) throw new CheckupWebError('dns-empty', `主机 ${host} 没有可用地址`)
  for (const item of addresses) {
    const address = typeof item === 'string' ? item : item?.address
    if (typeof address !== 'string' || isPrivateAddress(address)) throw new CheckupWebError('blocked-address', '目标解析到本机、内网或特殊用途地址，已拒绝')
  }
  return { url, address: typeof addresses[0] === 'string' ? addresses[0] : addresses[0].address, family: isIP(typeof addresses[0] === 'string' ? addresses[0] : addresses[0].address) }
}

/** Raw public HTTP(S) GET pinned to a validated DNS result; no ambient proxy or credentials. */
function rawGet(urlInfo, { signal, maxBytes, timeoutMs, userAgent }) {
  const { url, address, family } = urlInfo
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? httpsRequest : httpRequest
    const request = transport(url, {
      method: 'GET', signal, timeout: timeoutMs,
      headers: { 'user-agent': userAgent, accept: 'text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.1', 'accept-encoding': 'identity', host: url.host },
      lookup: (hostname, options, callback) => {
        if (options && options.all) callback(null, [{ address, family }]); else callback(null, address, family)
      },
    }, (response) => {
      const chunks = []; let bytes = 0; let truncated = false
      response.on('data', (chunk) => {
        if (bytes >= maxBytes) { truncated = true; response.destroy(); return }
        const keep = Buffer.from(chunk.subarray(0, maxBytes - bytes)); chunks.push(keep); bytes += keep.length
        if (bytes >= maxBytes) { truncated = true; response.destroy() }
      })
      const finish = () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks), truncated })
      response.on('end', finish); response.on('close', finish); response.on('error', () => { if (chunks.length > 0) finish(); else reject(new CheckupWebError('fetch-failed', '读取响应失败')) })
    })
    request.on('timeout', () => { request.destroy(new CheckupWebError('timeout', '网页请求超时')) })
    request.on('error', (error) => reject(error instanceof CheckupWebError ? error : new CheckupWebError(error?.name === 'AbortError' ? 'aborted' : 'fetch-failed', String(error?.message ?? error))))
    request.end()
  })
}

function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, entity) => {
    if (entity[0] === '#') { const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10); return Number.isFinite(code) ? String.fromCodePoint(code) : '' }
    return ({ nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", hellip: '…', mdash: '—', ndash: '–', copy: '©' })[entity.toLowerCase()] ?? whole
  })
}

export function htmlToText(html) {
  const source = String(html ?? '')
  let without = source.replace(/<(script|style|noscript|template|svg|head)[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
  without = without.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
  without = without.replace(/<[^>]+>/g, ' ')
  without = decodeEntities(without).replace(/\r/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
  return without
}

function decodeHtmlAttr(value) { return decodeEntities(String(value).replace(/&amp;/g, '&')) }

function parseSearchResults(html, limit) {
  const results = []
  const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi
  let match
  while ((match = anchorRe.exec(html)) !== null && results.length < limit) {
    const attrs = match[1]
    const cls = /\bclass\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? ''
    if (!/result__(?:a|link)/i.test(cls)) continue
    const hrefRaw = /\bhref\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? ''
    if (hrefRaw.length === 0) continue
    let href = decodeHtmlAttr(hrefRaw)
    try {
      const parsed = new URL(href, 'https://duckduckgo.com')
      if (parsed.hostname.endsWith('duckduckgo.com') && parsed.searchParams.get('uddg')) href = parsed.searchParams.get('uddg')
      else href = parsed.href
    } catch { continue }
    if (!/^https?:\/\//i.test(href)) continue
    const title = htmlToText(match[2]).trim()
    if (title.length === 0) continue
    const after = html.slice(anchorRe.lastIndex, anchorRe.lastIndex + 2000)
    const snippetRaw = /<(?:a|div|td)\b[^>]*class\s*=\s*["'][^"']*result(?:__snippet|-snippet)[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div|td)\s*>/i.exec(after)?.[1] ?? ''
    const snippet = htmlToText(snippetRaw).slice(0, 500)
    if (results.some(item => item.url === href)) continue
    results.push({ title: title.slice(0, 240), url: href, snippet })
  }
  return results
}

/**
 * @param options.lookup / options.request - injectable for tests; production uses the guarded HTTPS transport.
 */
export function createCheckupWebProxy(options = {}) {
  const lookup = options.lookup ?? dnsLookup
  const transport = options.request ?? rawGet
  const maxResponseBytes = options.maxResponseBytes ?? 512 * 1024
  const maxTextChars = options.maxTextChars ?? 12000
  const timeoutMs = options.timeoutMs ?? 20_000
  const userAgent = options.userAgent ?? 'dsh-dispatch-board-checkup/1.0 (controlled open-book fetch)'
  const searchEndpoint = options.searchEndpoint ?? 'https://html.duckduckgo.com/html/?q='

  /** Follow validated redirects and return the raw bounded body plus metadata. */
  async function fetchRaw(input, { signal, maxRedirects = 3 } = {}) {
    let current = String(input)
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const info = await validatePublicUrl(current, { lookup })
      const response = await transport(info, { signal, maxBytes: maxResponseBytes, timeoutMs, userAgent })
      const status = Number(response.status ?? 0)
      if ([301, 302, 303, 307, 308].includes(status)) {
        const location = response.headers?.location ?? response.headers?.Location
        if (typeof location !== 'string' || location.length === 0) throw new CheckupWebError('bad-redirect', '重定向缺少 Location')
        if (hop === maxRedirects) throw new CheckupWebError('too-many-redirects', '重定向次数过多')
        current = new URL(location, info.url).href
        continue
      }
      const contentType = String(response.headers?.['content-type'] ?? response.headers?.['Content-Type'] ?? '')
      const mediaType = contentType.split(';')[0].trim().toLowerCase()
      const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body ?? '')
      return { url: info.url.href, status, mediaType, body, truncated: response.truncated === true }
    }
    throw new CheckupWebError('too-many-redirects', '重定向次数过多')
  }

  async function fetchUrl(input, { signal, maxRedirects = 3 } = {}) {
    const raw = await fetchRaw(input, { signal, maxRedirects })
    const mediaType = raw.mediaType
    if (!['text/html', 'application/xhtml+xml', 'text/plain', 'application/json', 'text/markdown', 'text/xml', 'application/xml'].includes(mediaType) && mediaType !== '') {
      throw new CheckupWebError('unsupported-content-type', `不抓取二进制或非文本内容（${mediaType || 'unknown'}）`)
    }
    if (raw.status < 200 || raw.status >= 300) throw new CheckupWebError('http-error', `目标返回 HTTP ${raw.status}`)
    const text = raw.body.toString('utf8')
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)
    const title = titleMatch ? htmlToText(titleMatch[1]).slice(0, 300) : ''
    const plain = /json|xml|markdown/.test(mediaType) || mediaType === '' ? text.trim() : htmlToText(text)
    const truncated = raw.truncated || plain.length > maxTextChars
    return {
      ok: true, url: raw.url, status: raw.status, contentType: mediaType || 'text/plain', title,
      text: plain.slice(0, maxTextChars), textChars: Math.min(plain.length, maxTextChars), fullChars: plain.length,
      bytes: raw.body.length, truncated, sha256: createHash('sha256').update(raw.body).digest('hex'),
    }
  }

  async function search(query, { limit = 5, signal } = {}) {
    if (typeof query !== 'string' || query.trim().length === 0) throw new CheckupWebError('bad-query', '搜索词不能为空')
    if (query.length > 500) throw new CheckupWebError('bad-query', '搜索词过长')
    const count = Math.max(1, Math.min(8, Number.isInteger(limit) ? limit : 5))
    const raw = await fetchRaw(searchEndpoint + encodeURIComponent(query.trim()), { signal, maxRedirects: 2 })
    if (raw.status < 200 || raw.status >= 300) throw new CheckupWebError('http-error', `搜索页返回 HTTP ${raw.status}`)
    if (raw.mediaType !== '' && raw.mediaType !== 'text/html' && raw.mediaType !== 'application/xhtml+xml') throw new CheckupWebError('bad-search-response', `搜索页不是 HTML（${raw.mediaType}）`)
    const html = raw.body.toString('utf8')
    const results = parseSearchResults(html, count)
    return { ok: true, query: query.trim(), results, source: new URL(raw.url).hostname, resultCount: results.length, ...(results.length === 0 ? { note: '搜索页未解析出结果，可改用 web_fetch 访问公开资料 URL' } : {}) }
  }

  return { fetchUrl, search, validatePublicUrl: (input) => validatePublicUrl(input, { lookup }) }
}

export const checkupWebProxy = createCheckupWebProxy()
