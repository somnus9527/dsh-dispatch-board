/**
 * Link this package into a DSH profile and select it as a bundle.
 *
 * Run from anywhere: `node install.mjs [profile]` (default: desktop).
 * The package is installed as a pnpm `link:` dependency, so edits rebuild
 * `client.js` in place and the next page reload serves the new bundle.
 *
 * The Electron-managed `desktop` profile rejects the CLI ("managed exclusively
 * by the Electron application"); install it there through the app's plugin
 * manager instead (the same `link:` spec), which also selects the bundle.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE = 'dsh-dispatch-board'
const dir = dirname(fileURLToPath(import.meta.url))
const profileName = process.argv[2] || process.env.DSH_PROFILE || 'desktop'
const profileDir = join(homedir(), '.dsh', 'profiles', profileName)
const manifestPath = join(profileDir, 'package.json')

if (!existsSync(manifestPath)) {
  console.error(`profile not found: ${manifestPath}`)
  process.exit(1)
}

console.log(`[dispatch-board] installing ${dir} into profile "${profileName}"`)
execFileSync('dsh', ['plugin', '--profile', profileName, 'add', `link:${dir}`], { stdio: 'inherit' })

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const profile = manifest.dsh?.profile ?? {}
const bundles = Array.isArray(profile.bundles) ? profile.bundles : []
if (!bundles.includes(PACKAGE)) {
  bundles.push(PACKAGE)
  manifest.dsh = { ...(manifest.dsh ?? {}), profile: { ...profile, bundles } }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`[dispatch-board] added bundle "${PACKAGE}" to ${manifestPath}`)
} else {
  console.log(`[dispatch-board] bundle "${PACKAGE}" already selected`)
}

console.log('[dispatch-board] done. Restart DeepSeek Harness (or reload the plugin tree) to load the entry.')
