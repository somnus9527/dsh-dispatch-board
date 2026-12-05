/**
 * Build the client half: TSX -> CommonJS -> the loader closure-factory script.
 *
 * The module loader materializes each bundle by calling this factory with a
 * `require` bound to the shell's frozen module table, so the emitted file must
 * be a CJS body wrapped in `window.__ModuleLoader__.load({ id, factory })`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const tsc = process.env.DSH_TSC || join(here, '..', '..', 'node_modules', '.bin', 'tsc')
const out = join(here, 'build')

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
execFileSync(tsc, [
  '--ignoreConfig', '--noCheck', '--jsx', 'react', '--target', 'es2022',
  '--module', 'commonjs', '--outDir', out,
  join(here, 'src', 'client.tsx'),
], { stdio: 'inherit' })

const body = readFileSync(join(out, 'client.js'), 'utf8')
const wrapped = `window.__ModuleLoader__.load({ id: "dsh-dispatch-board", factory: (require) => {\nvar module = { exports: {} }; var exports = module.exports;\n${body}\nreturn module.exports; } });\n`
writeFileSync(join(here, 'client.js'), wrapped)
console.log(`client.js written (${Buffer.byteLength(wrapped)} bytes)`)
