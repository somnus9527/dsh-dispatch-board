/**
 * Host-side renderer for 降智测试 visual grading.
 *
 * renderSvg opens a Host-sanitized, passive SVG. renderHtml opens a single-file
 * HTML deliverable (inline SVG/CSS/JS) in a disposable, offline Playwright
 * Chromium context with every non-data/blob request aborted; it never touches a
 * DSH session or the desktop renderer. Both sample frames to prove motion and
 * optionally encode a GIF evidence file. Docker is not involved.
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import zlib from 'node:zlib'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const { GIFEncoder, quantize, applyPalette } = require('gifenc')

export const CHECKUP_RENDER_LIMITS = Object.freeze({ width: 1200, height: 900, gifWidth: 800, frames: 18, intervalMs: 150, frameTimeoutMs: 45_000, installTimeoutMs: 300_000, htmlMaxBytes: 2 * 1024 * 1024 })

class RendererError extends Error {
  constructor(code, message, detail) { super(message); this.name = 'RendererError'; this.code = code; this.detail = detail }
}

function runProcess(binary, args, { timeoutMs = 30_000 } = {}) {
  return new Promise((resolvePromise) => {
    let child
    try { child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }) } catch (error) { resolvePromise({ code: -1, stdout: '', stderr: String(error?.message ?? error), timedOut: false }); return }
    let stdout = []; let stderr = []; let timedOut = false; let settled = false
    const done = (value) => { if (settled) return; settled = true; clearTimeout(timer); resolvePromise(value) }
    const timer = setTimeout(() => { timedOut = true; try { child.kill('SIGKILL') } catch {} }, timeoutMs)
    child.stdout.on('data', (chunk) => { if (stdout.length < 400) stdout.push(chunk) })
    child.stderr.on('data', (chunk) => { if (stderr.length < 400) stderr.push(chunk) })
    child.on('error', (error) => done({ code: -1, stdout: '', stderr: String(error?.message ?? error), timedOut }))
    child.on('close', (code, signal) => done({ code: code ?? -1, signal: signal ?? null, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8'), timedOut }))
  })
}

function playwrightRoot() {
  return dirname(require.resolve('playwright-core/package.json'))
}
function playwrightVersion() {
  try { return JSON.parse(readFileSync(join(playwrightRoot(), 'package.json'), 'utf8')).version ?? null } catch { return null }
}
function executablePath() {
  try { return chromium.executablePath() } catch { return null }
}

/** Decode an 8-bit RGB/RGBA PNG from Chromium for frame comparison. */
export function decodePngPixels(png) {
  try {
    if (png.length < 33 || png.toString('latin1', 1, 4) !== 'PNG') return null
    let off = 8; let width = 0; let height = 0; let colorType = 0; let bitDepth = 0; let interlace = 0; const idat = []
    while (off + 8 <= png.length) {
      const len = png.readUInt32BE(off); const type = png.toString('latin1', off + 4, off + 8); const data = png.subarray(off + 8, off + 8 + len)
      if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; interlace = data[12] }
      else if (type === 'IDAT') idat.push(data)
      else if (type === 'IEND') break
      off += 12 + len
    }
    if (!width || !height || bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) return null
    const bpp = colorType === 6 ? 4 : 3
    const raw = zlib.inflateSync(Buffer.concat(idat)); const stride = width * bpp; const pixels = Buffer.alloc(stride * height)
    let pos = 0
    for (let y = 0; y < height; y += 1) {
      const filter = raw[pos]; pos += 1
      const outStart = y * stride; const inStart = pos
      for (let x = 0; x < stride; x += 1) {
        const rawByte = raw[inStart + x]
        const a = x >= bpp ? pixels[outStart + x - bpp] : 0
        const b = y > 0 ? pixels[outStart - stride + x] : 0
        const c = y > 0 && x >= bpp ? pixels[outStart - stride + x - bpp] : 0
        let v
        if (filter === 0) v = rawByte
        else if (filter === 1) v = rawByte + a
        else if (filter === 2) v = rawByte + b
        else if (filter === 3) v = rawByte + ((a + b) >> 1)
        else if (filter === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); v = rawByte + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
        else return null
        pixels[outStart + x] = v & 255
      }
      pos += stride
    }
    return { width, height, bpp, pixels }
  } catch { return null }
}

export function decodedStats(frame) {
  if (frame === null) return null
  const { width, height, bpp, pixels } = frame
  const b0 = pixels[0], b1 = pixels[1], b2 = pixels[2]
  let nonBackground = 0; let opaque = 0
  for (let i = 0; i < pixels.length; i += bpp) {
    const r = pixels[i], g = pixels[i + 1], bl = pixels[i + 2]; const alpha = bpp === 4 ? pixels[i + 3] : 255
    if (alpha > 0) opaque += 1
    if (Math.abs(r - b0) + Math.abs(g - b1) + Math.abs(bl - b2) > 12) nonBackground += 1
  }
  return { width, height, nonBackgroundPixels: nonBackground, opaquePixels: opaque, totalPixels: width * height, nonEmpty: nonBackground > 0 }
}

export function changedPixels(a, b, threshold = 24) {
  if (a === null || b === null || a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp) return null
  let changed = 0
  for (let i = 0; i < a.pixels.length; i += a.bpp) {
    const delta = Math.abs(a.pixels[i] - b.pixels[i]) + Math.abs(a.pixels[i + 1] - b.pixels[i + 1]) + Math.abs(a.pixels[i + 2] - b.pixels[i + 2])
    if (delta > threshold) changed += 1
  }
  return changed
}

/** Nearest-neighbour downscale to RGBA for the optional GIF evidence. */
function toGifRgba(frame, targetWidth) {
  const targetHeight = Math.max(1, Math.round(frame.height * targetWidth / frame.width))
  const out = new Uint8Array(targetWidth * targetHeight * 4)
  for (let y = 0; y < targetHeight; y += 1) {
    const sy = Math.min(frame.height - 1, Math.floor(y * frame.height / targetHeight))
    for (let x = 0; x < targetWidth; x += 1) {
      const sx = Math.min(frame.width - 1, Math.floor(x * frame.width / targetWidth))
      const src = (sy * frame.width + sx) * frame.bpp
      const dst = (y * targetWidth + x) * 4
      out[dst] = frame.pixels[src]; out[dst + 1] = frame.pixels[src + 1]; out[dst + 2] = frame.pixels[src + 2]
      out[dst + 3] = frame.bpp === 4 ? frame.pixels[src + 3] : 255
    }
  }
  return { rgba: out, width: targetWidth, height: targetHeight }
}

export function encodeGifFrames(decodedFrames, frameGapMs) {
  const gif = GIFEncoder()
  let palette = null; let width = 0; let height = 0
  for (let index = 0; index < decodedFrames.length; index += 1) {
    const sized = toGifRgba(decodedFrames[index], CHECKUP_RENDER_LIMITS.gifWidth)
    width = sized.width; height = sized.height
    if (palette === null) palette = quantize(sized.rgba, 256)
    const indexed = applyPalette(sized.rgba, palette)
    gif.writeFrame(indexed, width, height, { palette: index === 0 ? palette : undefined, delay: Math.max(60, Math.min(500, frameGapMs)), repeat: index === 0 ? 0 : undefined })
  }
  gif.finish()
  return Buffer.from(gif.bytes())
}

const INSPECT_FN = `(() => {
  const css = typeof document.getAnimations === 'function' ? document.getAnimations().map(a => ({ type: a.constructor ? a.constructor.name : 'Animation', playState: a.playState, target: a.effect && a.effect.target ? (a.effect.target.localName || a.effect.target.tagName || '') : '' })) : [];
  const smil = [...document.querySelectorAll('animate,animateTransform,animateMotion,animateColor,set')].map(e => ({ tag: e.localName, attributeName: e.getAttribute('attributeName'), type: e.getAttribute('type'), dur: e.getAttribute('dur'), repeatCount: e.getAttribute('repeatCount'), begin: e.getAttribute('begin') }));
  const html = document.documentElement ? document.documentElement.outerHTML : '';
  return { readyState: document.readyState, svg: !!document.querySelector('svg'), cssAnimations: css.length, css: css.slice(0, 40), smilElements: smil.length, smil: smil.slice(0, 80), domLength: html.length, domExcerpt: html.slice(0, 4000) };
})()`

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

export function createCheckupRenderer(options = {}) {
  const log = options.log ?? (() => {})
  const chromiumOverride = options.executablePath ?? process.env.CHECKUP_CHROMIUM ?? null
  const launcher = options.launch ?? ((args) => chromium.launch(args))
  let installing = null
  let active = 0
  let closed = false

  function executable() {
    if (typeof chromiumOverride === 'string' && chromiumOverride.length > 0) return existsSync(chromiumOverride) ? chromiumOverride : null
    const expected = executablePath()
    return expected !== null && existsSync(expected) ? expected : null
  }

  async function installBrowser() {
    if (installing !== null) return installing
    installing = (async () => {
      const cli = join(playwrightRoot(), 'cli.js')
      log(`renderer browser missing; installing Playwright Chromium once (${cli})`)
      const result = await runProcess(process.execPath, [cli, 'install', 'chromium'], { timeoutMs: CHECKUP_RENDER_LIMITS.installTimeoutMs })
      if (result.code !== 0) log(`renderer browser install failed: ${(result.stderr || result.stdout || 'unknown').slice(-600)}`)
      return result.code === 0
    })().finally(() => { installing = null })
    return installing
  }

  /** Report whether the managed Chromium is ready; install it once if absent. */
  async function probe() {
    if (closed) return { available: false, renderer: false, error: 'renderer-closed', detail: '渲染器已关闭', version: playwrightVersion() }
    let file = executable()
    if (file === null) {
      const installed = await installBrowser()
      file = executable()
      if (!installed || file === null) {
        return { available: false, renderer: false, error: 'renderer-install-failed', detail: '未能安装内置 Chromium 渲染器；请检查网络后重试。无需 Docker。', version: playwrightVersion() }
      }
    }
    return { available: true, renderer: true, engine: 'playwright-chromium', executable: file, version: playwrightVersion(), tag: `chromium-${playwrightVersion()}` }
  }

  /**
   * Render one already-sanitized SVG in a fresh browser context.
   * The page can only load its own file URL; all other requests are aborted.
   */
  async function renderSvg(svg, renderOptions = {}) {
    if (closed) return { ok: false, error: 'renderer-closed', detail: '渲染器已关闭' }
    if (typeof svg !== 'string' || svg.length === 0) return { ok: false, error: 'empty-svg', detail: '没有可渲染的 SVG' }
    const signal = renderOptions.signal
    if (signal?.aborted) return { ok: false, error: 'renderer-aborted', detail: '渲染已取消', aborted: true }
    const whether = await probe()
    if (whether.available !== true) return { ok: false, error: whether.error, detail: whether.detail }
    const dir = mkdtempSync(join(tmpdir(), `dsh-checkup-render-${randomUUID().slice(0, 8)}-`))
    const input = join(dir, 'final.svg')
    writeFileSync(input, svg, { encoding: 'utf8', mode: 0o600 })
    const started = Date.now()
    let context = null; let browser = null; let timedOut = false; let aborted = false
    let timer = null
    const onAbort = () => { aborted = true; try { void context?.close() } catch {}; try { void browser?.close() } catch {} }
    if (signal) signal.addEventListener?.('abort', onAbort, { once: true })
    try {
      active += 1
      const launchOptions = { headless: true, timeout: 30_000, args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--mute-audio', '--hide-scrollbars'] }
      if (executable() !== null) launchOptions.executablePath = executable()
      browser = await Promise.race([
        launcher(launchOptions),
        new Promise((_, reject) => { timer = setTimeout(() => { timedOut = true; reject(new RendererError('render-timeout', 'Chromium 渲染超时')) }, CHECKUP_RENDER_LIMITS.frameTimeoutMs) }),
      ])
      context = await browser.newContext({ viewport: { width: CHECKUP_RENDER_LIMITS.width, height: CHECKUP_RENDER_LIMITS.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference', offline: true })
      const page = await context.newPage()
      await context.route('**/*', route => route.request().url().startsWith('file:') ? route.continue() : route.abort())
      await page.goto(pathToFileURL(input).href, { waitUntil: 'load', timeout: 20_000 })
      let meta = null
      for (let tries = 0; tries < 200; tries += 1) {
        if (signal?.aborted) throw new RendererError('renderer-aborted', '渲染已取消')
        meta = await page.evaluate(INSPECT_FN)
        if (meta?.readyState === 'complete' && meta.svg === true) break
        await sleep(30)
      }
      if (!meta || meta.readyState !== 'complete' || meta.svg !== true) throw new RendererError('not-svg-document', '页面没有可渲染的 SVG 根元素')
      const declaresMotion = meta.cssAnimations > 0 || meta.smilElements > 0
      const frameCount = declaresMotion ? CHECKUP_RENDER_LIMITS.frames : 2
      const interval = declaresMotion ? CHECKUP_RENDER_LIMITS.intervalMs : 200
      const frames = []; const t0 = Date.now()
      for (let i = 0; i < frameCount; i += 1) {
        if (signal?.aborted) throw new RendererError('renderer-aborted', '渲染已取消')
        const due = t0 + i * interval
        if (due > Date.now()) await sleep(due - Date.now())
        const shot = await page.screenshot({ type: 'png', animations: 'allow' })
        frames.push({ at: Date.now() - t0, png: Buffer.from(shot) })
      }
      const decoded = frames.map(frame => decodePngPixels(frame.png))
      if (decoded.some(frame => frame === null)) throw new RendererError('png-decode-failed', '截图无法解析')
      const statsList = decoded.map(decodedStats)
      const best = statsList.reduce((winner, stats, index) => stats.nonBackgroundPixels > statsList[winner].nonBackgroundPixels ? index : winner, 0)
      const poster = frames[best].png; const stats = statsList[best]
      const changes = []
      for (let i = 1; i < decoded.length; i += 1) changes.push(changedPixels(decoded[i - 1], decoded[i]))
      const movingPairs = changes.filter(count => count !== null && count >= 24).length
      const animated = movingPairs >= 2
      const windowMs = frames.at(-1).at - frames[0].at
      const frameGapMs = frames.length > 1 ? Math.max(1, Math.round(windowMs / (frames.length - 1))) : 0
      const measured = changes.filter(value => value !== null)
      const maxChangedPixels = measured.length > 0 ? Math.max(...measured) : 0
      const animation = {
        detected: animated, sampledFrames: frames.length, sampleWindowMs: windowMs, averageFrameGapMs: frameGapMs,
        distinctFrames: 1 + movingPairs, movingPairs, changes, maxChangedPixels, maxChangedRatio: maxChangedPixels / stats.totalPixels,
        declared: { cssAnimations: meta.cssAnimations, smilElements: meta.smilElements },
        cssAnimations: Array.isArray(meta.css) ? meta.css.slice(0, 8) : [], smil: Array.isArray(meta.smil) ? meta.smil.slice(0, 16) : [],
      }
      let gif = null
      if (renderOptions.includeGif === true && animated) {
        try {
          gif = encodeGifFrames(decoded, Math.max(60, Math.min(500, frameGapMs)))
          animation.gif = { bytes: gif.length, width: CHECKUP_RENDER_LIMITS.gifWidth, height: Math.max(1, Math.round(stats.height * CHECKUP_RENDER_LIMITS.gifWidth / stats.width)), frameGapMs, loops: true }
        } catch (error) { gif = null; log(`renderer gif encode failed: ${String(error?.message ?? error).slice(0, 300)}`) }
      }
      const rendered = stats.nonEmpty === true
      return {
        ok: true, rendered, animated, timed_out: false, duration_ms: Date.now() - started,
        width: stats.width, height: stats.height, non_empty: stats.nonEmpty, non_background_pixels: stats.nonBackgroundPixels,
        total_pixels: stats.totalPixels, png_base64: poster.toString('base64'), png_bytes: poster.length,
        ...(gif === null ? {} : { gif_base64: gif.toString('base64'), gif_bytes: gif.length }),
        animation, dom_excerpt: String(meta.domExcerpt ?? ''), dom_truncated: meta.domLength > 4000,
        ...(rendered ? {} : { detail: '页面渲染为空白画布' }),
      }
    } catch (error) {
      if (aborted || signal?.aborted || error?.code === 'renderer-aborted') return { ok: false, error: 'renderer-aborted', detail: '渲染已取消', aborted: true }
      return { ok: false, error: timedOut || error?.code === 'render-timeout' || error?.message?.includes('Timeout') ? 'render-timeout' : 'renderer-unavailable', timed_out: timedOut || error?.code === 'render-timeout', detail: timedOut ? 'Chromium 渲染超时' : String(error?.message ?? error).slice(0, 500) }
    } finally {
      if (timer !== null) clearTimeout(timer)
      if (signal) signal.removeEventListener?.('abort', onAbort)
      try { await context?.close() } catch {}
      try { await browser?.close() } catch {}
      try { rmSync(dir, { recursive: true, force: true }) } catch {}
      active -= 1
    }
  }

  /**
   * Run one single-file HTML deliverable in a fresh networkless browser context.
   * Inline scripts execute only in this disposable Chromium page: dialogs and
   * extra pages are dismissed, external/file/blob/data requests are filtered,
   * and every frame is sampled because JS animation is not always declared via
   * CSS/SMIL. The HTML is not sanitized in place; isolation is the boundary.
   */
  async function renderHtml(html, renderOptions = {}) {
    if (closed) return { ok: false, error: 'renderer-closed', detail: '渲染器已关闭' }
    if (typeof html !== 'string' || html.length === 0) return { ok: false, error: 'empty-html', detail: '没有可渲染的 HTML' }
    if (Buffer.byteLength(html, 'utf8') > CHECKUP_RENDER_LIMITS.htmlMaxBytes) return { ok: false, error: 'html-too-large', detail: 'HTML 超过 2 MB 上限' }
    const signal = renderOptions.signal
    if (signal?.aborted) return { ok: false, error: 'renderer-aborted', detail: '渲染已取消', aborted: true }
    const whether = await probe()
    if (whether.available !== true) return { ok: false, error: whether.error, detail: whether.detail }
    const started = Date.now()
    let context = null; let browser = null; let timedOut = false; let aborted = false
    let launchTimer = null
    const onAbort = () => { aborted = true; try { void context?.close() } catch {}; try { void browser?.close() } catch {} }
    if (signal) signal.addEventListener?.('abort', onAbort, { once: true })
    try {
      active += 1
      const launchOptions = { headless: true, timeout: 30_000, args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--mute-audio', '--hide-scrollbars'] }
      if (executable() !== null) launchOptions.executablePath = executable()
      browser = await Promise.race([
        launcher(launchOptions),
        new Promise((_, reject) => { launchTimer = setTimeout(() => { timedOut = true; reject(new RendererError('render-timeout', 'Chromium 渲染超时')) }, CHECKUP_RENDER_LIMITS.frameTimeoutMs) }),
      ])
      context = await browser.newContext({ viewport: { width: CHECKUP_RENDER_LIMITS.width, height: CHECKUP_RENDER_LIMITS.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference', offline: true, javaScriptEnabled: true })
      await context.route('**/*', route => {
        const url = route.request().url()
        if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue().catch(() => {})
        return route.abort().catch(() => {})
      })
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      context.on('page', extra => { if (extra !== page) extra.close().catch(() => {}) })
      page.on('dialog', dialog => { dialog.dismiss().catch(() => {}) })
      page.on('popup', popup => { popup.close().catch(() => {}) })
      const pageErrors = []
      page.on('pageerror', error => { if (pageErrors.length < 4) pageErrors.push(String(error?.message ?? error).slice(0, 300)) })
      await page.setContent(html, { waitUntil: 'load', timeout: 20_000 })
      let meta = null
      for (let tries = 0; tries < 100; tries += 1) {
        if (signal?.aborted) throw new RendererError('renderer-aborted', '渲染已取消')
        meta = await page.evaluate(INSPECT_FN)
        if (meta?.readyState === 'complete' && meta.svg === true) break
        await sleep(30)
      }
      if (!meta || meta.readyState !== 'complete' || meta.svg !== true) throw new RendererError('not-html-svg', 'HTML 已加载但页面中没有内联 SVG 元素')
      // JS-driven movement is not always present in document.getAnimations();
      // always take the full 18-frame sample for HTML animation.
      const frameCount = CHECKUP_RENDER_LIMITS.frames
      const interval = CHECKUP_RENDER_LIMITS.intervalMs
      const frames = []; const t0 = Date.now()
      for (let i = 0; i < frameCount; i += 1) {
        if (signal?.aborted) throw new RendererError('renderer-aborted', '渲染已取消')
        const due = t0 + i * interval
        if (due > Date.now()) await sleep(due - Date.now())
        const shot = await page.screenshot({ type: 'png', animations: 'allow' })
        frames.push({ at: Date.now() - t0, png: Buffer.from(shot) })
      }
      const decoded = frames.map(frame => decodePngPixels(frame.png))
      if (decoded.some(frame => frame === null)) throw new RendererError('png-decode-failed', '截图无法解析')
      const statsList = decoded.map(decodedStats)
      const best = statsList.reduce((winner, stats, index) => stats.nonBackgroundPixels > statsList[winner].nonBackgroundPixels ? index : winner, 0)
      const poster = frames[best].png; const stats = statsList[best]
      const changes = []
      for (let i = 1; i < decoded.length; i += 1) changes.push(changedPixels(decoded[i - 1], decoded[i]))
      const movingPairs = changes.filter(count => count !== null && count >= 24).length
      const animated = movingPairs >= 2
      const windowMs = frames.at(-1).at - frames[0].at
      const frameGapMs = frames.length > 1 ? Math.max(1, Math.round(windowMs / (frames.length - 1))) : 0
      const measured = changes.filter(value => value !== null)
      const maxChangedPixels = measured.length > 0 ? Math.max(...measured) : 0
      const animation = {
        detected: animated, sampledFrames: frames.length, sampleWindowMs: windowMs, averageFrameGapMs: frameGapMs,
        distinctFrames: 1 + movingPairs, movingPairs, changes, maxChangedPixels, maxChangedRatio: maxChangedPixels / stats.totalPixels,
        declared: { cssAnimations: meta.cssAnimations, smilElements: meta.smilElements },
        cssAnimations: Array.isArray(meta.css) ? meta.css.slice(0, 8) : [], smil: Array.isArray(meta.smil) ? meta.smil.slice(0, 16) : [],
      }
      let gif = null
      if (renderOptions.includeGif === true && animated) {
        try {
          gif = encodeGifFrames(decoded, Math.max(60, Math.min(500, frameGapMs)))
          animation.gif = { bytes: gif.length, width: CHECKUP_RENDER_LIMITS.gifWidth, height: Math.max(1, Math.round(stats.height * CHECKUP_RENDER_LIMITS.gifWidth / stats.width)), frameGapMs, loops: true }
        } catch (error) { gif = null; log(`renderer gif encode failed: ${String(error?.message ?? error).slice(0, 300)}`) }
      }
      const rendered = stats.nonEmpty === true
      return {
        ok: true, rendered, animated, timed_out: false, duration_ms: Date.now() - started,
        width: stats.width, height: stats.height, non_empty: stats.nonEmpty, non_background_pixels: stats.nonBackgroundPixels,
        total_pixels: stats.totalPixels, png_base64: poster.toString('base64'), png_bytes: poster.length,
        ...(gif === null ? {} : { gif_base64: gif.toString('base64'), gif_bytes: gif.length }),
        animation, dom_excerpt: String(meta.domExcerpt ?? ''), dom_truncated: meta.domLength > 4000,
        ...(pageErrors.length === 0 ? {} : { page_errors: pageErrors }),
        ...(rendered ? {} : { detail: '页面渲染为空白画布' }),
      }
    } catch (error) {
      if (aborted || signal?.aborted || error?.code === 'renderer-aborted') return { ok: false, error: 'renderer-aborted', detail: '渲染已取消', aborted: true }
      const timeout = timedOut || error?.code === 'render-timeout' || error?.message?.includes('Timeout')
      const errorCode = timeout ? 'render-timeout' : (typeof error?.code === 'string' && error.code.length > 0 ? error.code : 'renderer-unavailable')
      return { ok: false, error: errorCode, timed_out: timeout, detail: timeout ? 'Chromium 渲染超时' : String(error?.message ?? error).slice(0, 500) }
    } finally {
      if (launchTimer !== null) clearTimeout(launchTimer)
      if (signal) signal.removeEventListener?.('abort', onAbort)
      try { await context?.close() } catch {}
      try { await browser?.close() } catch {}
      active -= 1
    }
  }

  return { probe, renderSvg, renderHtml, get active() { return active }, get version() { return playwrightVersion() }, async shutdown() { closed = true }, cleanupOrphans: async () => ({ ok: true, removed: [] }) }
}
