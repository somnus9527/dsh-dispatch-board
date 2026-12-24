/**
 * Pure-function tests for the browser's helpers.
 *
 * Run with `node --test test/`. Node strips the TypeScript types directly, so
 * the tested modules are the ones the bundle imports — no separate build.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { annotationFileName, annotationTarget, annotationText, captureRect, readPayload } from '../src/browser/annotator.ts'
import {
  bookmarked, emptyHistory, readEntries, rememberEntry, toggleBookmark, HISTORY_LIMIT,
} from '../src/browser/history.ts'
import {
  activateTab, activeTabOf, addTab, clampZoom, closeTab, emptyTabSet, newTabId, patchTab,
  pendingTab, reopenTab, tabTitle, TAB_LIMIT,
} from '../src/browser/tabs.ts'
import { bootstrapLease, displayAddress, isBootstrapDocument, normalizeAddress, sameAddress } from '../src/browser/url.ts'

test('normalizeAddress accepts bare hosts and both web schemes', () => {
  assert.equal(normalizeAddress('example.com'), 'https://example.com/')
  assert.equal(normalizeAddress('  example.com/a?b=1  '), 'https://example.com/a?b=1')
  assert.equal(normalizeAddress('HTTP://EXAMPLE.com/x'), 'http://example.com/x')
})

test('normalizeAddress guesses http for local hosts and https elsewhere', () => {
  assert.equal(normalizeAddress('localhost:3000'), 'http://localhost:3000/')
  assert.equal(normalizeAddress('127.0.0.1:8080/x'), 'http://127.0.0.1:8080/x')
  assert.equal(normalizeAddress('printer.local'), 'http://printer.local/')
  assert.equal(normalizeAddress('[::1]:3000'), 'http://[::1]:3000/')
  assert.equal(normalizeAddress('intranet.example'), 'https://intranet.example/')
  // An explicit scheme is never overridden by the local guess.
  assert.equal(normalizeAddress('https://localhost:3000/'), 'https://localhost:3000/')
})

test('normalizeAddress refuses everything the guest would not load', () => {
  for (const input of [
    '', '   ', 'javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hi',
    'about:blank', 'chrome://settings', 'http://', `https://${'x'.repeat(3000)}`,
  ]) {
    assert.equal(normalizeAddress(input), null, `expected refusal for ${input.slice(0, 24)}`)
  }
})

test('bootstrap documents are recognised per lease', () => {
  assert.equal(bootstrapLease('about:blank#lease-1'), 'lease-1')
  assert.equal(bootstrapLease('https://example.com/'), '')
  assert.equal(isBootstrapDocument('about:blank#lease-1', 'lease-1'), true)
  assert.equal(isBootstrapDocument('about:blank#lease-2', 'lease-1'), false)
  assert.equal(isBootstrapDocument('https://example.com/', ''), false)
  assert.equal(isBootstrapDocument('about:blank', 'ab'), false)
})

test('displayAddress drops the trailing slash of a bare origin', () => {
  assert.equal(displayAddress('https://example.com/'), 'example.com')
  assert.equal(displayAddress('https://example.com/a?b=1#c'), 'example.com/a?b=1#c')
  assert.equal(displayAddress(''), '')
  assert.equal(displayAddress('not a url'), 'not a url')
})

test('sameAddress tolerates the canonical slash', () => {
  assert.equal(sameAddress('https://example.com', 'https://example.com/'), true)
  assert.equal(sameAddress('https://example.com/a', 'https://example.com/b'), false)
})

test('rememberEntry keeps one row per address, newest first', () => {
  const first = rememberEntry([], { url: 'https://a.test/', title: 'a', at: 1 })
  const second = rememberEntry(first, { url: 'https://b.test/', title: 'b', at: 2 })
  const again = rememberEntry(second, { url: 'https://a.test/', title: 'a2', at: 3 })
  assert.deepEqual(again.map(row => row.url), ['https://a.test/', 'https://b.test/'])
  assert.equal(again[0]?.title, 'a2')
})

test('rememberEntry caps the list and ignores an empty address', () => {
  let rows = emptyHistory()
  for (let index = 0; index < HISTORY_LIMIT + 20; index += 1) {
    rows = rememberEntry(rows, { url: `https://a.test/${index}`, title: '', at: index })
  }
  assert.equal(rows.length, HISTORY_LIMIT)
  assert.equal(rows[0]?.url, `https://a.test/${HISTORY_LIMIT + 19}`)
  assert.deepEqual(rememberEntry(rows, { url: '', title: '', at: 0 }), rows)
})

test('toggleBookmark adds, recognises, then removes', () => {
  const saved = toggleBookmark([], { url: 'https://a.test/', title: 'a', at: 1 })
  assert.equal(saved.length, 1)
  assert.equal(bookmarked(saved, 'https://a.test/'), true)
  assert.equal(bookmarked(saved, 'https://b.test/'), false)
  assert.deepEqual(toggleBookmark(saved, { url: 'https://a.test/', title: 'a', at: 2 }), [])
})

test('readEntries drops rows a stored value cannot render', () => {
  const rows = readEntries([
    { url: 'https://a.test/', title: 'a', at: 1 },
    { url: '', title: 'b', at: 2 },
    { url: 'https://c.test/', title: 3, at: 3 },
    { url: 'https://d.test/', title: 'd', at: 'x' },
    null,
    'nope',
  ], 10)
  assert.deepEqual(rows, [{ url: 'https://a.test/', title: 'a', at: 1 }])
  assert.deepEqual(readEntries('nope', 10), [])
})

test('addTab refuses past the limit and activates what it adds', () => {
  let set = emptyTabSet()
  for (let index = 0; index < TAB_LIMIT; index += 1) {
    const next = addTab(set, pendingTab(`tab-${index + 1}`, 'cwd:/tmp'))
    assert.notEqual(next, null)
    set = next
  }
  assert.equal(set.tabs.length, TAB_LIMIT)
  assert.equal(set.activeId, `tab-${TAB_LIMIT}`)
  assert.equal(addTab(set, pendingTab('tab-extra', 'cwd:/tmp')), null)
})

test('closeTab moves to the right neighbour, then to the left', () => {
  let set = emptyTabSet()
  set = addTab(set, pendingTab('a', 'w'))
  set = addTab(set, pendingTab('b', 'w'))
  set = addTab(set, pendingTab('c', 'w'))
  set = activateTab(set, 'b')
  const afterMiddle = closeTab(set, 'b')
  assert.deepEqual(afterMiddle.tabs.map(tab => tab.id), ['a', 'c'])
  assert.equal(afterMiddle.activeId, 'c')
  const afterLast = closeTab(afterMiddle, 'c')
  assert.equal(afterLast.activeId, 'a')
  const afterOnly = closeTab(afterLast, 'a')
  assert.equal(afterOnly.activeId, '')
  assert.equal(afterOnly.closed.length, 3)
})

test('closing an inactive tab keeps the active one and keeps the closed stack capped', () => {
  let set = emptyTabSet()
  set = addTab(set, pendingTab('a', 'w'))
  set = addTab(set, pendingTab('b', 'w'))
  const closed = closeTab(set, 'a')
  assert.equal(closed.activeId, 'b')
  assert.deepEqual(closed.closed.map(tab => tab.id), ['a'])
})

test('patchTab returns the same set when nothing changes', () => {
  const set = addTab(emptyTabSet(), pendingTab('a', 'w'))
  assert.notEqual(set, null)
  const typed = set
  assert.equal(patchTab(typed, 'a', { title: '' }), typed)
  assert.equal(patchTab(typed, 'a', { title: 'x' }).tabs[0]?.title, 'x')
  assert.equal(patchTab(typed, 'missing', { title: 'x' }), typed)
})

test('reopenTab restores the last closed tab under a fresh id', () => {
  let set = emptyTabSet()
  set = addTab(set, pendingTab('a', 'cwd:/w'))
  set = addTab(set, pendingTab('b', 'cwd:/w'))
  const withUrl = patchTab(set, 'b', { url: 'https://example.com/', title: 'Example' })
  const closed = closeTab(withUrl, 'b')
  const reopened = reopenTab(closed)
  assert.notEqual(reopened, null)
  const restored = activeTabOf(reopened)
  assert.equal(restored?.url, 'https://example.com/')
  assert.equal(restored?.title, 'Example')
  assert.equal(restored?.phase, 'pending')
  assert.notEqual(restored?.id, 'b')
  assert.equal(reopenTab(emptyTabSet()), null)
})

test('newTabId skips ids already in use', () => {
  assert.equal(newTabId([]), 'tab-1')
  assert.equal(newTabId(['tab-1']), 'tab-2')
  assert.equal(newTabId(['tab-1', 'tab-2', 'tab-3']), 'tab-4')
})

test('clampZoom bounds and rounds', () => {
  assert.equal(clampZoom(0.1), 0.5)
  assert.equal(clampZoom(3), 2)
  assert.equal(clampZoom(1.04), 1)
  assert.equal(clampZoom(Number.NaN), 1)
})

test('tabTitle falls back to the address, then to a placeholder', () => {
  const tab = pendingTab('a', 'w', 'https://example.com/')
  assert.equal(tabTitle(tab, 'example.com'), 'example.com')
  assert.equal(tabTitle({ ...tab, title: '  Real  ' }, 'example.com'), 'Real')
  assert.equal(tabTitle(tab, ''), '新标签页')
})

test('readPayload accepts a complete payload and refuses partial ones', () => {
  const good = {
    url: 'https://a.test/', title: 'A', selector: 'p.intro', tagName: 'p', text: 'hi', note: 'fix',
    shot: true, rect: { x: 1, y: 2, width: 3, height: 4 }, viewport: { width: 800, height: 600 },
  }
  const parsed = readPayload(good)
  assert.notEqual(parsed, null)
  assert.equal(parsed?.shot, true)
  assert.equal(parsed?.rect.width, 3)
  assert.equal(parsed?.viewport.height, 600)
  assert.equal(readPayload({ ...good, selector: '' }), null)
  assert.equal(readPayload({ ...good, rect: { x: 1, y: 2 } }), null)
  // The page reports only a frame size; an origin on it is not required.
  assert.notEqual(readPayload({ ...good, viewport: { width: 1024, height: 768 } }), null)
  assert.equal(readPayload({ ...good, viewport: { width: 1024 } }), null)
  assert.equal(readPayload(null), null)
})

test('annotationText states the page, element, position, and note', () => {
  const payload = {
    url: 'https://a.test/', title: 'A', selector: 'p.intro', tagName: 'p', text: 'hi', note: 'make it bigger',
    shot: false, rect: { x: 400, y: 30, width: 100, height: 40 },
    viewport: { width: 800, height: 600 },
  }
  const text = annotationText(payload)
  assert.match(text, /^<page_annotation>\n/)
  assert.match(text, /\nurl: https:\/\/a\.test\//)
  assert.match(text, /\ntitle: A\n/)
  assert.match(text, /\nelement: p\.intro\n/)
  assert.match(text, /\nelement_text: hi\n/)
  assert.match(text, /\nbox: 100x40px at center 50% \/ top 5% of 800x600\n/)
  assert.match(text, /\nnote: make it bigger\n<\/page_annotation>\n$/)
  // No screenshot was asked for, so the block makes no promise about one.
  assert.doesNotMatch(text, /screenshot:/)
})

test('annotationTarget leads with the note, then the element text, then the selector', () => {
  const base = {
    url: 'https://a.test/', title: 'A', selector: 'button#cta.primary', tagName: 'button', text: '加入购物车  ',
    note: ' 把按钮改成主色 ', shot: false, rect: { x: 0, y: 0, width: 10, height: 10 }, viewport: { width: 800, height: 600 },
  }
  assert.equal(annotationTarget(base), '把按钮改成主色')
  assert.equal(annotationTarget({ ...base, note: '' }), '加入购物车')
  assert.equal(annotationTarget({ ...base, note: '', text: '' }), 'button#cta.primary')
  assert.equal(annotationTarget({ ...base, note: `${'x'.repeat(40)}` }), `${'x'.repeat(32)}…`)
})

test('annotationText names the screenshot a block travels with', () => {
  const payload = {
    url: 'https://a.test/', title: 'A', selector: 'p.intro', tagName: 'p', text: 'hi', note: 'fix',
    shot: true, rect: { x: 1, y: 2, width: 3, height: 4 },
    viewport: { width: 800, height: 600 },
  }
  const text = annotationText(payload, 'annotation-20261209-191234.png')
  assert.match(text, /\nscreenshot: annotation-20261209-191234\.png — attached to this message, cropped to p\.intro \(hi\)\n/)
  // The image is announced before the request that refers to it.
  assert.ok(text.indexOf('screenshot:') < text.indexOf('note:'))
  assert.equal(annotationFileName(new Date(2026, 11, 9, 19, 12, 34)), 'annotation-20261209-191234.png')
})

test('captureRect scales by zoom and stays inside the widget', () => {
  const rect = captureRect({ x: 10, y: 20, width: 100, height: 50 }, 1, { width: 800, height: 600 })
  assert.deepEqual(rect, { x: 10, y: 20, width: 100, height: 50 })
  const zoomed = captureRect({ x: 10, y: 20, width: 100, height: 50 }, 2, { width: 800, height: 600 })
  assert.deepEqual(zoomed, { x: 20, y: 40, width: 200, height: 100 })
  const clamped = captureRect({ x: 790, y: 590, width: 100, height: 100 }, 1, { width: 800, height: 600 })
  assert.deepEqual(clamped, { x: 790, y: 590, width: 10, height: 10 })
  const negative = captureRect({ x: -20, y: -20, width: 0, height: 0 }, 1, { width: 800, height: 600 })
  assert.deepEqual(negative, { x: 0, y: 0, width: 1, height: 1 })
})

test('toolbar handlers never pass an unbound action', async () => {
  // A class method passed as `onClick={actions.x}` loses `this` and the control
  // silently does nothing. Every handler must be an arrow call, and the actions
  // the chrome receives are built from arrows in `index.ts`.
  const { readFile } = await import('node:fs/promises')
  const { fileURLToPath } = await import('node:url')
  const here = fileURLToPath(new URL('.', import.meta.url))
  const chrome = await readFile(`${here}../src/browser/chrome.tsx`, 'utf8')
  const detached = [...chrome.matchAll(/\bon(?:Click|PointerDown|MouseDown|Change|Focus|Blur)=\{actions\.[a-zA-Z]+\}/g)]
  assert.deepEqual(detached.map(match => match[0]), [], 'handlers must call the action, not reference it')
  const controller = await readFile(`${here}../src/browser/index.ts`, 'utf8')
  assert.match(controller, /private readonly toolbar: BrowserActions = \{/)
})

test('the panel subscribes only to split occupancy, not every browser update', async () => {
  const { readFile } = await import('node:fs/promises')
  const { fileURLToPath } = await import('node:url')
  const here = fileURLToPath(new URL('.', import.meta.url))
  const client = await readFile(`${here}../src/client.tsx`, 'utf8')
  // Guest loading, title and history events go to the carrier's own roots.
  // The task panel may only wake when the docked column appears or disappears.
  assert.doesNotMatch(client, /\buseBrowserState\s*\(/)
  assert.doesNotMatch(client, /\bwantsSplit\s*\(/)
  assert.doesNotMatch(client, /\bbrowserState\b/)
  assert.match(client, /useBrowserSplit\(runtime\.browser\)/)
  assert.match(client, /useBrowserOpen\(runtime\.browser\)/)
  assert.match(client, /<BrowserDock host=\{runtime\.browser\}/)
  const panel = await readFile(`${here}../src/browser/panel.tsx`, 'utf8')
  assert.match(panel, /useSyncExternalStore\(source\.subscribe, \(\) => wantsSplit\(source\.get\(\)\)\)/)
  assert.match(panel, /useSyncExternalStore\(source\.subscribe, \(\) => source\.get\(\)\.open\)/)
  assert.match(panel, /useBrowserDockWidth\(props\.host\)/)
  assert.match(panel, /export function BrowserDock\(/)
})
