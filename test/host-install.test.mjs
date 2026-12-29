/**
 * Regression for the 1.0.8 install failure: index.js imported ./src/todo.ts.
 * Node 24 only strips types outside node_modules, so a normal plugin install
 * failed with ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING. Importing from the
 * repo (a link install) never caught that; copy the runtime into a real
 * node_modules directory and import its Host entry.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildHost } from '../scripts/build-host.mjs'

const root = dirname(import.meta.dirname)

test('the checked-in Host helpers match their TypeScript sources', () => {
  assert.equal(buildHost({ check: true, log: () => {} }), false)
})

test('the Host entry imports from a real node_modules install', async (t) => {
  const base = mkdtempSync(join(tmpdir(), 'dispatch-board-host-install-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const packageDir = join(base, 'node_modules', 'dsh-dispatch-board')
  mkdirSync(packageDir, { recursive: true })
  for (const file of ['package.json', 'index.js']) cpSync(join(root, file), join(packageDir, file))
  cpSync(join(root, 'host'), join(packageDir, 'host'), { recursive: true })
  // Runtime dependencies (playwright-core, gifenc) are installed beside the
  // package by npm/pnpm; reuse the workspace install in this offline fixture.
  symlinkSync(join(root, 'node_modules'), join(packageDir, 'node_modules'), 'dir')

  const mod = await import(pathToFileURL(join(packageDir, 'index.js')).href)
  assert.equal(mod.name, 'dsh-dispatch-board')
  assert.equal(typeof mod.apply, 'function')
  assert.deepEqual(mod.inject, ['connection'])
})
