#!/usr/bin/env node
'use strict'
/**
 * In-sandbox tool bridge for 降智测试.
 *
 * This file is baked into the disposable dsh-checkup-sandbox image and is run
 * as uid 1000 inside that container. It has no host mounts and no network.
 * The Host sends one JSON request on stdin for each `docker exec`, and gets
 * one JSON response on stdout. All paths are confined to /work; symlinks are
 * never followed for workspace reads or writes.
 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const zlib = require('node:zlib')
const { spawn, spawnSync } = require('node:child_process')
const { pathToFileURL } = require('node:url')

// The container always uses /work. The override exists only so the host-side
// bridge tests can point the same code at a disposable temp directory.
const WORK = process.env.CHECKUP_WORK ? path.resolve(process.env.CHECKUP_WORK) : '/work'
const CHROME = process.env.CHECKUP_CHROME || '/usr/bin/chromium'
const MAX_READ_BYTES = 256 * 1024
const MAX_WRITE_BYTES = 1024 * 1024
const MAX_CMD_OUTPUT = 48 * 1024
const DEFAULT_CMD_MS = 30_000
const RENDER_TIMEOUT_MS = 45_000
const ANIMATION_FRAMES = 18
const ANIMATION_INTERVAL_MS = 150
const ANIMATION_GIF_WIDTH = 800
const MAX_SNAPSHOT_FILES = 4000

class UserError extends Error {
  constructor(code, message) { super(message); this.code = code }
}

function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex') }

/** Resolve a model-supplied relative path without ever traversing a symlink. */
function resolveInside(input, { mustExist = false, allowRoot = false } = {}) {
  if (typeof input !== 'string') throw new UserError('bad-path', 'path must be a string')
  if (input.length === 0 || input.length > 512 || input.includes('\0') || input.includes('\\')) throw new UserError('bad-path', 'invalid path')
  if (path.isAbsolute(input)) throw new UserError('path-outside', 'absolute paths are not allowed')
  const parts = input.split('/').filter(part => part.length > 0 && part !== '.')
  if (parts.some(part => part === '..')) throw new UserError('path-outside', '.. is not allowed')
  if (parts.length === 0 && !allowRoot) throw new UserError('bad-path', 'a file path is required')
  if (parts.length === 0) return { absolute: WORK, relative: '', exists: true, parts, stat: fs.lstatSync(WORK) }
  let current = WORK
  for (let i = 0; i < parts.length; i += 1) {
    current = path.join(current, parts[i])
    let st
    try { st = fs.lstatSync(current) } catch (error) {
      if (error && error.code === 'ENOENT') {
        if (mustExist) throw new UserError('not-found', `not found: ${parts.join('/')}`)
        // A missing *parent* is normal for a new nested file. Resolve the
        // complete target (all segments were already checked for traversal),
        // not just the first absent directory: callers such as writeText then
        // create the parents and write the final file instead of mistaking
        // the parent directory for the target and reporting "path is a
        // directory". Symlinks in any already-existing prefix were rejected
        // above and are rejected again while the parents are created.
        return { absolute: path.join(WORK, ...parts), relative: parts.join('/'), exists: false, parts, missingAt: i }
      }
      throw error
    }
    if (st.isSymbolicLink()) throw new UserError('symlink-denied', 'symlinks are not followed')
    if (i < parts.length - 1 && !st.isDirectory()) throw new UserError('not-directory', `not a directory: ${parts.slice(0, i + 1).join('/')}`)
    if (i === parts.length - 1) {
      return { absolute: current, relative: parts.join('/'), exists: true, parts, stat: st }
    }
  }
  return { absolute: WORK, relative: '', exists: true, parts }
}

function withTimeout(promise, ms, onTimeout) {
  let timer
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => { try { onTimeout?.() } catch {} ; reject(new UserError('timeout', `timed out after ${ms} ms`)) }, ms)
    Promise.resolve(promise).then(v => { clearTimeout(timer); resolve(v) }, e => { clearTimeout(timer); reject(e) })
  })
}

function listDir(args) {
  const target = resolveInside(args.path ?? '.', { mustExist: true, allowRoot: true })
  if (!target.stat.isDirectory()) throw new UserError('not-directory', `${target.relative} is not a directory`)
  const entries = fs.readdirSync(target.absolute, { withFileTypes: true }).map(de => {
    const rel = target.relative.length === 0 ? de.name : `${target.relative}/${de.name}`
    let type = 'other'; let size = 0
    try {
      const st = fs.lstatSync(path.join(target.absolute, de.name))
      type = st.isSymbolicLink() ? 'symlink' : st.isDirectory() ? 'dir' : st.isFile() ? 'file' : 'other'
      size = st.isFile() ? st.size : 0
    } catch {}
    return { path: rel, type, ...(type === 'file' ? { bytes: size } : {}) }
  }).sort((a, b) => a.path.localeCompare(b.path))
  return { ok: true, path: target.relative || '.', entries, truncated: entries.length > 2000 }
}

function readText(args) {
  const target = resolveInside(args.path, { mustExist: true })
  if (target.stat.isDirectory()) throw new UserError('is-directory', 'path is a directory')
  if (!target.stat.isFile()) throw new UserError('not-file', 'not a regular file')
  const raw = fs.readFileSync(target.absolute)
  if (raw.includes(0)) throw new UserError('binary-file', 'binary file; inspect it with run_command instead')
  const lines = raw.toString('utf8').split(/\n/)
  const totalLines = lines.length
  const start = Number.isInteger(args.start_line) && args.start_line > 0 ? args.start_line : 1
  const requestedEnd = Number.isInteger(args.end_line) && args.end_line >= start ? args.end_line : totalLines
  const selected = lines.slice(start - 1, requestedEnd)
  let text = selected.join('\n')
  let truncated = false
  if (Buffer.byteLength(text, 'utf8') > MAX_READ_BYTES) {
    text = Buffer.from(text, 'utf8').subarray(0, MAX_READ_BYTES).toString('utf8')
    truncated = true
  }
  return {
    ok: true, path: target.relative, text, start_line: start, end_line: Math.min(requestedEnd, totalLines),
    total_lines: totalLines, total_bytes: raw.length, truncated,
  }
}

function writeText(args) {
  if (typeof args.content !== 'string') throw new UserError('bad-content', 'content must be a string')
  if (Buffer.byteLength(args.content, 'utf8') > MAX_WRITE_BYTES) throw new UserError('content-too-large', 'content exceeds the 1 MiB per-write limit')
  const target = resolveInside(args.path, { mustExist: false })
  // Create missing parents one segment at a time without following symlinks.
  let parent = WORK
  for (const part of target.parts.slice(0, -1)) {
    parent = path.join(parent, part)
    let st = null
    try { st = fs.lstatSync(parent) } catch (error) { if (!error || error.code !== 'ENOENT') throw error }
    if (st === null) fs.mkdirSync(parent, { mode: 0o700 })
    else if (st.isSymbolicLink()) throw new UserError('symlink-denied', 'symlinks are not followed')
    else if (!st.isDirectory()) throw new UserError('not-directory', `not a directory: ${part}`)
  }
  let existed = false
  try { const st = fs.lstatSync(target.absolute); if (st.isSymbolicLink()) throw new UserError('symlink-denied', 'symlinks are not followed'); if (st.isDirectory()) throw new UserError('is-directory', 'path is a directory'); existed = true } catch (error) { if (error instanceof UserError) throw error; if (!error || error.code !== 'ENOENT') throw error }
  const bytes = Buffer.from(args.content, 'utf8')
  fs.writeFileSync(target.absolute, bytes, { mode: 0o600 })
  return { ok: true, path: target.relative, bytes: bytes.length, sha256: sha256(bytes), created: !existed, modified: existed }
}

function snapshot() {
  const files = []
  let truncated = false
  const walk = (dir, prefix, depth) => {
    if (files.length >= MAX_SNAPSHOT_FILES) { truncated = true; return }
    if (depth > 64) { truncated = true; return }
    for (const de of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (files.length >= MAX_SNAPSHOT_FILES) { truncated = true; break }
      const abs = path.join(dir, de.name); const rel = prefix.length === 0 ? de.name : `${prefix}/${de.name}`
      let st; try { st = fs.lstatSync(abs) } catch { continue }
      if (st.isSymbolicLink()) files.push({ path: rel, type: 'symlink', bytes: st.size })
      else if (st.isDirectory()) { files.push({ path: rel, type: 'dir' }); walk(abs, rel, depth + 1) }
      else if (st.isFile()) {
        let hash = null
        try { hash = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex') } catch {}
        files.push({ path: rel, type: 'file', bytes: st.size, ...(hash === null ? {} : { sha256: hash }) })
      } else files.push({ path: rel, type: 'other', bytes: st.size })
    }
  }
  try { walk(WORK, '', 0) } catch (error) { return { ok: false, error: 'snapshot-failed', detail: String(error?.message ?? error) } }
  return { ok: true, workBytes: fs.statfsSync(WORK).bfree * fs.statfsSync(WORK).bsize, files, truncated }
}

function outputLimited(readable, sink) {
  return new Promise(resolve => {
    let total = 0
    readable.on('data', chunk => {
      const text = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      const room = MAX_CMD_OUTPUT - sink.bytes
      if (room > 0) {
        const keep = text.subarray(0, room)
        sink.parts.push(keep); sink.bytes += keep.length
      }
      total += text.length
      if (total > MAX_CMD_OUTPUT) sink.exceeded = true
    })
    readable.on('end', resolve); readable.on('error', resolve)
  })
}

async function runCommand(args) {
  if (typeof args.command !== 'string' || args.command.trim().length === 0) throw new UserError('bad-command', 'command must be a non-empty string')
  if (args.command.length > 32_000) throw new UserError('command-too-long', 'command exceeds 32000 characters')
  const limit = Number.isInteger(args.limit_ms) ? Math.max(100, Math.min(DEFAULT_CMD_MS, args.limit_ms)) : DEFAULT_CMD_MS
  const started = Date.now()
  const child = spawn('/bin/bash', ['--noprofile', '--norc', '-c', args.command], {
    cwd: WORK, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', HOME: '/tmp', TMPDIR: '/tmp', LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1' },
  })
  const out = { parts: [], bytes: 0, exceeded: false }; const err = { parts: [], bytes: 0, exceeded: false }
  let timedOut = false; let killed = false; let exitCode = null; let signal = null
  const killGroup = () => { if (killed) return; killed = true; try { process.kill(-child.pid, 'SIGKILL') } catch {} }
  const timer = setTimeout(() => { timedOut = true; killGroup() }, limit)
  child.stdout.on('data', chunk => { const room = MAX_CMD_OUTPUT - out.bytes; if (room > 0) { const keep = chunk.subarray(0, room); out.parts.push(keep); out.bytes += keep.length } if (out.bytes + chunk.length > MAX_CMD_OUTPUT) out.exceeded = true })
  child.stderr.on('data', chunk => { const room = MAX_CMD_OUTPUT - err.bytes; if (room > 0) { const keep = chunk.subarray(0, room); err.parts.push(keep); err.bytes += keep.length } if (err.bytes + chunk.length > MAX_CMD_OUTPUT) err.exceeded = true })
  // Bound memory even if a process ignores SIGKILL briefly.
  let overflowTimer = null
  const overflowCheck = setInterval(() => { if ((out.exceeded || err.exceeded) && overflowTimer === null) { overflowTimer = setTimeout(killGroup, 250) } }, 50)
  await new Promise(resolve => { child.on('error', e => { err.parts.push(Buffer.from(String(e?.message ?? e))); err.bytes += err.parts.at(-1).length; resolve() }); child.on('close', (code, sig) => { exitCode = code; signal = sig; resolve() }) })
  clearTimeout(timer); clearInterval(overflowCheck); if (overflowTimer !== null) clearTimeout(overflowTimer)
  if (out.exceeded || err.exceeded) killGroup()
  const stderrText = Buffer.concat(err.parts).toString('utf8')
  return {
    ok: true, exit_code: exitCode, signal, timed_out: timedOut, truncated: out.exceeded || err.exceeded,
    stdout: Buffer.concat(out.parts).toString('utf8'), stderr: stderrText, stdout_bytes: out.parts.reduce((n, b) => n + b.length, 0),
    stderr_bytes: err.parts.reduce((n, b) => n + b.length, 0), duration_ms: Date.now() - started,
    limit_ms: limit, output_limit_bytes: MAX_CMD_OUTPUT,
  }
}

/** Decode the 8-bit RGB/RGBA non-interlaced PNG Chromium writes, for a non-empty check. */
function pngStats(png) {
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
    if (!width || !height) return { width, height, decoded: false }
    if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) return { width, height, decoded: false }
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
        else throw new Error('unknown png filter')
        pixels[outStart + x] = v & 255
      }
      pos += stride
    }
    const b0 = pixels[0], b1 = pixels[1], b2 = pixels[2]
    let nonBackground = 0; let opaque = 0
    for (let i = 0; i < pixels.length; i += bpp) {
      const r = pixels[i], g = pixels[i + 1], bl = pixels[i + 2]; const alpha = bpp === 4 ? pixels[i + 3] : 255
      if (alpha > 0) opaque += 1
      if (Math.abs(r - b0) + Math.abs(g - b1) + Math.abs(bl - b2) > 12) nonBackground += 1
    }
    return { width, height, decoded: true, nonBackgroundPixels: nonBackground, opaquePixels: opaque, totalPixels: width * height, nonEmpty: decodedNonEmpty(nonBackground) }
  } catch { return null }
}
function decodedNonEmpty(n) { return n > 0 }

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

/** Decode Chromium's 8-bit RGB/RGBA PNG so separate moments can be compared. */
function decodePngPixels(png) {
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

function decodedStats(frame) {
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

/** Pixels that visibly changed between two captured moments (sum of RGB deltas). */
function changedPixels(a, b, threshold = 24) {
  if (a === null || b === null || a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp) return null
  let changed = 0
  for (let i = 0; i < a.pixels.length; i += a.bpp) {
    const delta = Math.abs(a.pixels[i] - b.pixels[i]) + Math.abs(a.pixels[i + 1] - b.pixels[i + 1]) + Math.abs(a.pixels[i + 2] - b.pixels[i + 2])
    if (delta > threshold) changed += 1
  }
  return changed
}

/** Minimal Chrome DevTools Protocol client over the built-in Node WebSocket. */
function connectCdp(url, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url)
    let nextId = 1; let settled = false; let opened = false
    const pending = new Map()
    const fail = error => {
      if (settled) return
      settled = true; clearTimeout(timer)
      for (const slot of pending.values()) slot.reject(error)
      pending.clear()
      try { socket.close() } catch {}
      if (!opened) reject(error)
    }
    const timer = setTimeout(() => fail(new Error('CDP 连接超时')), timeoutMs)
    socket.addEventListener('open', () => {
      if (settled) return
      opened = true; clearTimeout(timer)
      resolve({
        send(method, params = {}) {
          if (settled) return Promise.reject(new Error('CDP 已关闭'))
          return new Promise((res, rej) => {
            const id = nextId++
            pending.set(id, { resolve: res, reject: rej })
            socket.send(JSON.stringify({ id, method, params }))
          })
        },
        close() { fail(new Error('CDP 已关闭')) },
      })
    })
    socket.addEventListener('message', event => {
      let message
      try { message = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8')) } catch { return }
      if (!message.id) return
      const slot = pending.get(message.id); if (!slot) return
      pending.delete(message.id)
      if (message.error) slot.reject(new Error(message.error.message || 'CDP 请求失败'))
      else slot.resolve(message.result)
    })
    socket.addEventListener('error', () => fail(new Error('CDP WebSocket 出错')))
    socket.addEventListener('close', () => fail(new Error('CDP 连接已断开')))
  })
}

const INSPECT_EXPR = `(() => {
  const css = typeof document.getAnimations === 'function' ? document.getAnimations().map(a => ({ type: a.constructor ? a.constructor.name : 'Animation', playState: a.playState, target: a.effect && a.effect.target ? (a.effect.target.localName || a.effect.target.tagName || '') : '' })) : [];
  const smil = [...document.querySelectorAll('animate,animateTransform,animateMotion,animateColor,set')].map(e => ({ tag: e.localName, attributeName: e.getAttribute('attributeName'), type: e.getAttribute('type'), dur: e.getAttribute('dur'), repeatCount: e.getAttribute('repeatCount'), begin: e.getAttribute('begin') }));
  const html = document.documentElement ? document.documentElement.outerHTML : '';
  return { readyState: document.readyState, svg: !!document.querySelector('svg'), cssAnimations: css.length, css: css.slice(0, 40), smilElements: smil.length, smil: smil.slice(0, 80), domLength: html.length, domExcerpt: html.slice(0, 4000) };
})()`

const GIF_SCRIPT = `
from PIL import Image
import sys
out, width, duration, *paths = sys.argv[1:]
w = int(width); duration = int(duration)
frames = []
for path in paths:
    image = Image.open(path).convert('RGB')
    h = round(image.height * w / image.width)
    frames.append(image.resize((w, h), Image.Resampling.LANCZOS).quantize(colors=256, method=Image.Quantize.MEDIANCUT))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=duration, loop=0, optimize=True, disposal=2)
`

function encodeGif(frameBuffers, durationMs, dir, out) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const paths = []
  for (let i = 0; i < frameBuffers.length; i += 1) {
    const framePath = path.join(dir, `frame-${String(i).padStart(2, '0')}.png`)
    fs.writeFileSync(framePath, frameBuffers[i], { mode: 0o600 })
    paths.push(framePath)
  }
  const result = spawnSync('python3', ['-c', GIF_SCRIPT, out, String(ANIMATION_GIF_WIDTH), String(durationMs), ...paths], {
    cwd: WORK, encoding: 'utf8', timeout: 20_000, maxBuffer: 2 * 1024 * 1024,
    env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: '/tmp', TMPDIR: '/tmp', LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1' },
  })
  if (result.status !== 0 || !fs.existsSync(out)) throw new Error(`GIF 编码失败：${String(result.stderr || result.error?.message || 'unknown').slice(0, 300)}`)
  return fs.readFileSync(out)
}

async function renderFile(args) {
  return new Promise(resolve => {
    let target
    try { target = resolveInside(args.path, { mustExist: true }) } catch (error) { resolve({ ok: false, error: error.code || 'bad-path', detail: error.message }); return }
    if (!target.stat.isFile()) { resolve({ ok: false, error: 'not-file', detail: 'preview needs a regular file' }); return }
    const ext = path.extname(target.absolute).toLowerCase()
    if (ext !== '.svg' && ext !== '.html' && ext !== '.htm') { resolve({ ok: false, error: 'unsupported-preview', detail: 'preview supports .svg, .html and .htm files' }); return }
    if (target.stat.size > 2 * 1024 * 1024) { resolve({ ok: false, error: 'file-too-large', detail: 'preview file exceeds 2 MiB' }); return }
    const nonce = crypto.randomBytes(6).toString('hex')
    const profile = `/tmp/checkup-profile-${nonce}`
    const animationDir = `/tmp/checkup-animation-${nonce}`
    const gifPath = `/tmp/checkup-animation-${nonce}.gif`
    const started = Date.now()
    const chromiumArgs = ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--metrics-recording-only', '--mute-audio', '--log-level=3', '--disable-logging', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1200,900', '--force-device-scale-factor=1', 'about:blank']
    const child = spawn(CHROME, chromiumArgs, { cwd: WORK, stdio: ['ignore', 'ignore', 'pipe'], env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: '/tmp', TMPDIR: '/tmp', LANG: 'C.UTF-8' } })
    let timedOut = false
    let cdp = null; let spawnError = null
    let errBytes = 0; const errParts = []
    child.stderr.on('data', chunk => { if (errBytes < 8192) { const keep = chunk.subarray(0, 8192 - errBytes); errParts.push(keep); errBytes += keep.length } })
    child.on('error', error => { spawnError = error })
    const timer = setTimeout(() => { timedOut = true; try { child.kill('SIGKILL') } catch {}; try { cdp?.close() } catch {} }, RENDER_TIMEOUT_MS)
    void (async () => {
      try {
        const portFileValue = async () => {
          for (let tries = 0; tries < 400; tries += 1) {
            if (spawnError) throw spawnError
            try { return fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8') } catch {}
            if (child.exitCode !== null) throw new Error('Chromium 提前退出')
            await sleep(25)
          }
          throw new Error('Chromium 未提供调试端口')
        }
        const port = Number((await portFileValue()).split(/\r?\n/)[0])
        if (!Number.isInteger(port) || port <= 0) throw new Error('Chromium 调试端口无效')
        const listed = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
        const page = Array.isArray(listed) ? listed.find(item => item.type === 'page' && item.webSocketDebuggerUrl) : null
        if (!page) throw new Error('Chromium 没有可调试页面')
        cdp = await connectCdp(page.webSocketDebuggerUrl)
        await cdp.send('Page.enable')
        await cdp.send('Runtime.enable')
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false })
        await cdp.send('Page.navigate', { url: pathToFileURL(target.absolute).href })
        let meta = null
        for (let tries = 0; tries < 200; tries += 1) {
          if (spawnError) throw spawnError
          if (child.exitCode !== null) throw new Error('Chromium 提前退出')
          const evaluated = await cdp.send('Runtime.evaluate', { expression: INSPECT_EXPR, returnByValue: true })
          meta = evaluated?.result?.value ?? null
          if (meta?.readyState === 'complete' && (meta.svg === true || ext !== '.svg')) break
          await sleep(30)
        }
        if (!meta || meta.readyState !== 'complete') throw new Error('页面加载超时')
        // CSS/SMIL animations get a dense real-time sample. A document that
        // declares none still gets a confirmation pair before being called static.
        const declaresMotion = meta.cssAnimations > 0 || meta.smilElements > 0
        const frameCount = declaresMotion ? ANIMATION_FRAMES : 2
        const interval = declaresMotion ? ANIMATION_INTERVAL_MS : 200
        const frames = []
        const t0 = Date.now()
        for (let i = 0; i < frameCount; i += 1) {
          const due = t0 + i * interval
          if (due > Date.now()) await sleep(due - Date.now())
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true })
          if (typeof shot?.data !== 'string' || shot.data.length === 0) throw new Error('Chromium 没有返回截图')
          frames.push({ at: Date.now() - t0, png: Buffer.from(shot.data, 'base64') })
        }
        const decoded = frames.map(frame => decodePngPixels(frame.png))
        if (decoded.some(frame => frame === null)) throw new Error('截图无法解析')
        const statsList = decoded.map(decodedStats)
        const best = statsList.reduce((winner, stats, index) => stats.nonBackgroundPixels > statsList[winner].nonBackgroundPixels ? index : winner, 0)
        const poster = frames[best].png
        const stats = statsList[best]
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
          distinctFrames: 1 + movingPairs, movingPairs, changes,
          maxChangedPixels, maxChangedRatio: maxChangedPixels / stats.totalPixels,
          declared: { cssAnimations: meta.cssAnimations, smilElements: meta.smilElements },
          cssAnimations: Array.isArray(meta.css) ? meta.css.slice(0, 8) : [],
          smil: Array.isArray(meta.smil) ? meta.smil.slice(0, 16) : [],
        }
        let gif = null
        if (args.include_gif === true && animated) {
          const encoded = encodeGif(frames.map(frame => frame.png), Math.max(60, Math.min(500, frameGapMs)), animationDir, gifPath)
          gif = encoded
          animation.gif = { bytes: gif.length, width: ANIMATION_GIF_WIDTH, height: Math.round(stats.height * ANIMATION_GIF_WIDTH / stats.width), frameGapMs, loops: true }
        }
        const rendered = stats.nonEmpty === true
        resolve({
          ok: true, rendered, animated, exit_code: child.exitCode ?? 0, timed_out: false, duration_ms: Date.now() - started,
          width: stats.width, height: stats.height, non_empty: stats.nonEmpty, non_background_pixels: stats.nonBackgroundPixels,
          total_pixels: stats.totalPixels, png_base64: poster.toString('base64'), png_bytes: poster.length,
          ...(gif === null ? {} : { gif_base64: gif.toString('base64'), gif_bytes: gif.length }),
          animation, dom_excerpt: String(meta.domExcerpt ?? ''), dom_truncated: meta.domLength > 4000,
          stderr_excerpt: Buffer.concat(errParts).toString('utf8').slice(0, 2000),
          ...(rendered ? {} : { detail: '页面渲染为空白画布' }),
        })
      } catch (error) {
        resolve({ ok: false, error: timedOut ? 'render-timeout' : 'renderer-unavailable', timed_out: timedOut, detail: timedOut ? 'Chromium 渲染超时' : String(error?.message ?? error) })
      } finally {
        clearTimeout(timer)
        try { cdp?.close() } catch {}
        try { child.kill('SIGKILL') } catch {}
        try { fs.rmSync(profile, { recursive: true, force: true }) } catch {}
        try { fs.rmSync(animationDir, { recursive: true, force: true }) } catch {}
        try { fs.rmSync(gifPath, { force: true }) } catch {}
      }
    })()
  })
}

async function main() {
  let raw = ''
  for await (const chunk of process.stdin) raw += chunk
  let req
  try { req = JSON.parse(raw) } catch { process.stdout.write(JSON.stringify({ ok: false, error: 'bad-json', detail: 'request body is not JSON' })); return }
  const args = req && typeof req === 'object' && req.args && typeof req.args === 'object' ? req.args : {}
  try {
    let result
    switch (req?.op) {
      case 'ping': result = { ok: true, uid: process.getuid?.(), node: process.version, cwd: process.cwd() }; break
      case 'list': result = listDir(args); break
      case 'read': result = readText(args); break
      case 'write': result = writeText(args); break
      case 'run': result = await runCommand(args); break
      case 'snapshot': result = snapshot(); break
      case 'render': result = await renderFile(args); break
      default: result = { ok: false, error: 'unknown-op', detail: `unknown sandbox operation: ${String(req?.op)}` }
    }
    process.stdout.write(JSON.stringify(result))
  } catch (error) {
    process.stdout.write(JSON.stringify({ ok: false, error: error instanceof UserError ? error.code : 'sandbox-op-failed', detail: String(error?.message ?? error) }))
  }
}
main()
