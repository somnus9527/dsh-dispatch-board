/**
 * Build the client half: TSX -> bundled CommonJS -> the loader closure-factory script.
 *
 * The module loader materializes each bundle by calling this factory with a
 * `require` bound to the shell's frozen module table, so the emitted file must
 * be a CJS body wrapped in `window.__ModuleLoader__.load({ id, factory })`.
 *
 * tsdown (not tsc) does the bundling: a dependency the shell does not seed, such
 * as lexical, has to travel inside this file. It runs from the checkout root
 * because the bundler resolves the workspace there; the config names every
 * module the frozen table owns and keeps them as bare requires.
 *
 * Override the bundler with `DSH_TSDWN` when it lives somewhere else.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { resolveDshCheckout } from './scripts/dsh-checkout.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const checkout = resolveDshCheckout()
const tsdown = process.env.DSH_TSDWN || join(checkout, 'node_modules', '.bin', 'tsdown')

execFileSync(tsdown, ['-c', join(here, 'tsdown.config.ts')], { stdio: 'inherit', cwd: checkout })

const body = readFileSync(join(here, 'build', 'client.cjs'), 'utf8')
const wrapped = `window.__ModuleLoader__.load({ id: "dsh-dispatch-board", factory: (require) => {\nvar module = { exports: {} }; var exports = module.exports;\n${body}\nreturn module.exports; } });\n`
writeFileSync(join(here, 'client.js'), wrapped)
console.log(`client.js written (${Buffer.byteLength(wrapped)} bytes)`)
