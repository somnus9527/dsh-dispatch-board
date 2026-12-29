import { createCheckupRenderer } from '../host/checkup-renderer.js'
const renderer = createCheckupRenderer()
const probe = await renderer.probe()
console.log('PROBE', JSON.stringify({ available: probe.available, engine: probe.engine, version: probe.version }))
if (!probe.available) process.exit(1)
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><style>@keyframes move{from{transform:translateX(0)}to{transform:translateX(300px)}}.m{animation:move 1s linear infinite}</style><rect width="800" height="600" fill="#eaf3ff"/><g class="m"><circle cx="150" cy="300" r="60" fill="#234"/></g></svg>'
const still = await renderer.renderSvg(svg.replace(/<style>.*<\/style>/,'').replace('class="m"',''))
const moving = await renderer.renderSvg(svg, { includeGif: true })
const ok = probe.available && still.ok && still.rendered && still.animated === false && moving.ok && moving.rendered && moving.animated && moving.gif_bytes > 0
console.log(JSON.stringify({ ok, still: { rendered: still.rendered, animated: still.animated, width: still.width, height: still.height }, moving: { rendered: moving.rendered, animated: moving.animated, frames: moving.animation?.sampledFrames, movingPairs: moving.animation?.movingPairs, gifBytes: moving.gif_bytes } }))
await renderer.shutdown()
process.exit(ok ? 0 : 1)
