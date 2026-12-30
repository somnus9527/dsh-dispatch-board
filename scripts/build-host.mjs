/**
 * Generate the plain-JavaScript copies of the two Host todo helpers.
 *
 * Node 24 refuses to strip TypeScript types below node_modules, and a normal
 * plugin install puts this package there. The Host entry therefore imports
 * only these emitted files; src/todo*.ts stays the source of truth for the
 * client bundle and the tests.
 *
 * Usage: node scripts/build-host.mjs [--check]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** TypeScript source to plain-JavaScript runtime pairs. */
export const HOST_MODULES = [
  { source: 'src/todo.ts', output: 'host/todo.js' },
  { source: 'src/todo-auto.ts', output: 'host/todo-auto.js' },
  { source: 'src/arena.ts', output: 'host/arena.js' },
  { source: 'src/checkup.ts', output: 'host/checkup.js' },
  { source: 'src/ovmem.ts', output: 'host/ovmem.js' },
]

/** Render every Host helper from its TypeScript source. */
export function renderHostModules() {
  return HOST_MODULES.map(({ source, output }) => ({
    output,
    text: stripTypeScriptTypes(readFileSync(join(root, source), 'utf8'), { mode: 'transform' }),
  }))
}

/**
 * Write the generated files; with check only report stale outputs.
 * @returns whether any output was missing or stale.
 */
export function buildHost({ check = false, log = console.log } = {}) {
  let stale = false
  mkdirSync(join(root, 'host'), { recursive: true })
  for (const { output, text } of renderHostModules()) {
    let current = ''
    try {
      current = readFileSync(join(root, output), 'utf8')
    } catch {
      // First build: the output directory is created above.
    }
    if (current === text) continue
    stale = true
    if (!check) writeFileSync(join(root, output), text)
    log(`${check ? 'host: stale' : 'host: wrote'} ${output}`)
  }
  return stale
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check')
  const stale = buildHost({ check })
  if (check && stale) process.exitCode = 1
}
