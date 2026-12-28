import { createCheckupSandbox } from '../host/checkup-sandbox.js'
const sb = createCheckupSandbox(); const probe = await sb.probe(); console.log('PROBE', probe.available, probe.imageId); if(!probe.available) process.exit(1)
const s = await sb.open({ runId: 'real-integration', attemptId: 'ri-1' }); let ok = true
try {
  console.log('PING', (await s.ping()).ok)
  const outside = await s.read({ path: '/etc/hostname' }); console.log('ABS_DENIED', outside.ok === false)
  const escape = await s.read({ path: '../etc/hostname' }); console.log('DOTDOT_DENIED', escape.ok === false)
  const w = await s.write({ path: 'pelican.svg', content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#eaf3ff"/><circle cx="190" cy="150" r="70" fill="#ffd166"/><path d="M140 180 Q170 70 250 150" fill="none" stroke="#8b5a2b" stroke-width="12"/></svg>' }); console.log('WRITE', w.ok, w.bytes)
  // The final grader writes into a not-yet-existing .checkup directory. A
  // root-only write test missed the path bug that failed all real pelicans.
  const nested = await s.write({ path: '.checkup/final.svg', content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fff6df"/><circle cx="190" cy="150" r="70" fill="#ffd166"/></svg>' }); console.log('WRITE_NESTED', JSON.stringify(nested))
  const probe = [
    'id -u',
    'touch /etc/nope 2>&1', 'echo write-etc-exit=$?',
    'getent hosts example.com >/dev/null 2>&1', 'echo dns-exit=$?',
    'curl -sS --max-time 3 https://example.com -o /dev/null 2>&1', 'echo curl-example-exit=$?',
    'curl -sS --max-time 3 http://1.1.1.1 -o /dev/null 2>&1', 'echo curl-ip-exit=$?',
    'python3 -c \'import socket; socket.create_connection(("1.1.1.1",80),timeout=2)\' 2>&1 | tail -1',
  ].join('; ')
  const run = await s.run({ command: probe }); console.log('RUN', JSON.stringify({ok:run.ok, exit:run.exit_code, out:run.stdout.slice(0,1200), err:run.stderr.slice(0,400)}))
  const exitOf = name => { const m = run.stdout.match(new RegExp(name + '-exit=(\\d+)')); return m ? Number(m[1]) : null }
  const networkBlocked = exitOf('dns') !== 0 && exitOf('curl-example') !== 0 && exitOf('curl-ip') !== 0 && /Network is unreachable|unreachable|failed/i.test(run.stderr + run.stdout) && /curl-example-exit=[1-9]/.test(run.stdout) && /curl-ip-exit=[1-9]/.test(run.stdout)
  const r = await s.render({ path: '.checkup/final.svg' }); console.log('RENDER', JSON.stringify({ok:r.ok, rendered:r.rendered, width:r.width, height:r.height, nonEmpty:r.non_empty, pixels:r.non_background_pixels, pngBytes:r.png_bytes, b64:!!r.png_base64, error:r.detail}))
  // The animated task must be judged by real motion, not by one still frame.
  const animatedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <style>@keyframes roll { from { transform: translateX(0px) rotate(0deg); } to { transform: translateX(360px) rotate(720deg); } } .wheel { animation: roll 1.4s linear infinite; transform-origin: 200px 400px; }</style>
  <rect width="800" height="600" fill="#d9f1ff"/><g class="wheel"><circle cx="200" cy="400" r="72" fill="none" stroke="#223" stroke-width="12"/><path d="M200 400 L200 335 M200 400 L262 400" stroke="#223" stroke-width="8"/></g>
  </svg>`
  const wa = await s.write({ path: 'animated.svg', content: animatedSvg })
  const a = await s.render({ path: 'animated.svg', include_gif: true })
  console.log('ANIMATED', JSON.stringify({ ok: a.ok, rendered: a.rendered, animated: a.animated, frames: a.animation?.sampledFrames, movingPairs: a.animation?.movingPairs, maxChangedPixels: a.animation?.maxChangedPixels, declared: a.animation?.declared, gifBytes: a.gif_bytes, gifBase64: !!a.gif_base64, error: a.detail }))
  const still = r.animated === false && a.animated === true && a.ok === true && a.rendered === true && a.animation?.movingPairs >= 2 && a.animation?.maxChangedPixels >= 24 && a.gif_bytes > 0 && typeof a.gif_base64 === 'string'
  const snap = await s.snapshot(); console.log('SNAPSHOT', snap.ok, snap.files?.length, snap.files?.[0]?.path)
  if (!(w.ok && nested.ok && run.stdout.includes('write-etc-exit=1') && networkBlocked && r.ok && r.rendered && r.non_empty && outside.ok === false && escape.ok === false && wa.ok && still)) ok = false
} catch(e) { ok = false; console.error('FAILED', e) } finally { await s.close(); const orphans = await sb.cleanupOrphans(); console.log('CLEANED', orphans.removed?.length, 'active', sb.active.size) }
console.log('REAL_SANDBOX_OK', ok); process.exit(ok ? 0 : 1)
