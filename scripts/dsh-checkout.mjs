/**
 * Locate the DeepSeek Harness checkout the development scripts run against.
 *
 * `DSH_CHECKOUT` names it explicitly. Without it the checkout is either the
 * parent chain of a package nested under `<checkout>/.dsh-plugins/<name>`, or a
 * sibling `deepseek-harness` directory next to this package.
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const plugin = join(here, '..')

/** Paths that identify a DeepSeek Harness checkout rather than any directory. */
const marker = join('packages', 'client', 'ui-schedule', 'package.json')

/** @returns {string} absolute path of the checkout. */
export function resolveDshCheckout() {
  const candidates = [
    process.env.DSH_CHECKOUT,
    join(plugin, '..', '..'),
    join(plugin, '..', 'deepseek-harness'),
  ].filter((candidate) => typeof candidate === 'string' && candidate.length > 0)
  for (const candidate of candidates) {
    if (existsSync(join(candidate, marker))) return candidate
  }
  throw new Error(
    'cannot locate the deepseek-harness checkout; set DSH_CHECKOUT to its path',
  )
}
