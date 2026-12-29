// Real Host renderer regression: no Docker, no model code execution. The
// managed Playwright Chromium opens only a sanitized local SVG and samples it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCheckupRenderer, decodePngPixels, changedPixels, encodeGifFrames } from '../host/checkup-renderer.js'

const still = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#fff"/><circle cx="200" cy="150" r="70" fill="#d33"/></svg>'
const animated = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><style>@keyframes roll{from{transform:translateX(0)}to{transform:translateX(360px)}}.w{animation:roll 1.4s linear infinite}</style><rect width="800" height="600" fill="#d9f1ff"/><g class="w"><circle cx="200" cy="300" r="72" fill="#223"/></g></svg>`

test('Host renderer reports static SVG and animated SVG with real motion and GIF evidence', { timeout: 30000 }, async (t) => {
  const renderer = createCheckupRenderer({ log: () => {} })
  t.after(() => renderer.shutdown())
  const probe = await renderer.probe()
  assert.equal(probe.available, true, JSON.stringify(probe))
  assert.equal(probe.renderer, true)
  assert.equal(probe.engine, 'playwright-chromium')
  assert.equal('docker' in probe, false)

  const a = await renderer.renderSvg(still)
  assert.equal(a.ok, true, JSON.stringify(a))
  assert.equal(a.rendered, true)
  assert.equal(a.animated, false)
  assert.equal(a.width, 1200); assert.equal(a.height, 900)
  assert.ok(a.png_bytes > 1000 && typeof a.png_base64 === 'string')
  assert.equal(a.gif_base64, undefined, 'a still image is never labelled as an animation')

  const b = await renderer.renderSvg(animated, { includeGif: true })
  assert.equal(b.ok, true, JSON.stringify(b))
  assert.equal(b.rendered, true)
  assert.equal(b.animated, true)
  assert.equal(b.animation.sampledFrames, 18)
  assert.ok(b.animation.movingPairs >= 2, JSON.stringify(b.animation))
  assert.ok(b.animation.maxChangedPixels >= 24)
  assert.ok(b.gif_bytes > 1000 && typeof b.gif_base64 === 'string', 'animated evidence is encoded to GIF in pure JS')
  assert.equal(Buffer.from(b.gif_base64, 'base64').subarray(0, 6).toString('latin1'), 'GIF89a')
})

test('Host renderer rejects empty SVG and observes cancellation without touching Docker', async () => {
  const renderer = createCheckupRenderer({ log: () => {} })
  const empty = await renderer.renderSvg('')
  assert.equal(empty.ok, false); assert.equal(empty.error, 'empty-svg')
  const ac = new AbortController(); ac.abort()
  const aborted = await renderer.renderSvg(still, { signal: ac.signal })
  assert.equal(aborted.ok, false); assert.equal(aborted.error, 'renderer-aborted')
  await renderer.shutdown()
})

test('PNG frame comparison and GIF encoding helpers work without native Python/PIL', { timeout: 15000 }, async () => {
  const renderer = createCheckupRenderer({ log: () => {} })
  const a = await renderer.renderSvg(still)
  assert.equal(a.ok, true)
  const frame = decodePngPixels(Buffer.from(a.png_base64, 'base64'))
  assert.ok(frame)
  assert.equal(changedPixels(frame, frame), 0)
  const gif = encodeGifFrames([frame, frame], 120)
  assert.equal(gif.subarray(0, 6).toString('latin1'), 'GIF89a')
  await renderer.shutdown()
})

const animatedHtml = `<!DOCTYPE html><html><head><style>html,body{margin:0;height:100%;background:#d9f1ff;overflow:hidden}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><rect width="800" height="600" fill="#d9f1ff"/><circle id="wheel" cx="200" cy="300" r="72" fill="#223"/><text id="caption" x="300" y="80" font-size="30">pelican</text></svg>
<script>let n = 0; requestAnimationFrame(function tick(){ document.getElementById('caption').setAttribute('y', String(80 + (++n % 4) * 12)); document.getElementById('wheel').setAttribute('cx', String(200 + Math.sin(n / 6) * 120)); requestAnimationFrame(tick); });</script>
</body></html>`
const stillHtml = '<!DOCTYPE html><html><body><svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#fff"/><circle cx="200" cy="150" r="70" fill="#d33"/></svg></body></html>'

test('Host renderer runs a single-file HTML+JS animation in an offline context and records motion evidence', { timeout: 45000 }, async (t) => {
  const renderer = createCheckupRenderer({ log: () => {} })
  t.after(() => renderer.shutdown())
  const a = await renderer.renderHtml(animatedHtml, { includeGif: true })
  assert.equal(a.ok, true, JSON.stringify(a))
  assert.equal(a.rendered, true)
  assert.equal(a.animated, true)
  assert.equal(a.width, 1200); assert.equal(a.height, 900)
  assert.equal(a.animation.sampledFrames, 18)
  assert.ok(a.animation.movingPairs >= 2, JSON.stringify(a.animation))
  assert.ok(a.gif_bytes > 1000 && typeof a.gif_base64 === 'string')
  assert.equal(Buffer.from(a.gif_base64, 'base64').subarray(0, 6).toString('latin1'), 'GIF89a')
  assert.ok(a.png_bytes > 1000 && typeof a.png_base64 === 'string')

  const b = await renderer.renderHtml(stillHtml)
  assert.equal(b.ok, true, JSON.stringify(b))
  assert.equal(b.rendered, true)
  assert.equal(b.animated, false)
  assert.equal(b.animation.movingPairs, 0)
  assert.equal(b.gif_base64, undefined)
  assert.equal(b.animation.sampledFrames, 18, 'JS movement is checked on the full sample even without CSS/SMIL declaration')
})

test('Host renderer rejects HTML without inline SVG, caps size and observes cancellation', { timeout: 30000 }, async (t) => {
  const renderer = createCheckupRenderer({ log: () => {} })
  t.after(() => renderer.shutdown())
  const noSvg = await renderer.renderHtml('<!DOCTYPE html><html><body><canvas id="c"></canvas></body></html>')
  assert.equal(noSvg.ok, false)
  assert.equal(noSvg.error, 'not-html-svg')
  const tooBig = await renderer.renderHtml('<!DOCTYPE html><html><body><svg></svg></body></html>' + ' '.repeat(2 * 1024 * 1024))
  assert.equal(tooBig.ok, false); assert.equal(tooBig.error, 'html-too-large')
  const external = await renderer.renderHtml('<!DOCTYPE html><html><body><svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect id="r" width="100" height="100" fill="green"/></svg><script src="https://example.invalid/x.js"></script><script>document.getElementById("r").setAttribute("fill", "purple");</script></body></html>')
  assert.equal(external.ok, true, JSON.stringify(external))
  assert.equal(external.rendered, true)
  const ac = new AbortController(); ac.abort()
  const aborted = await renderer.renderHtml(animatedHtml, { signal: ac.signal })
  assert.equal(aborted.ok, false); assert.equal(aborted.error, 'renderer-aborted')
})
