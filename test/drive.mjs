/**
 * Drive the browser module in jsdom.
 *
 * `test/browser.test.mjs` covers pure functions; this covers the wiring that
 * unit tests cannot see — a bound action table, the toolbar's controls, the
 * address bar's suggestions, guest attachment, and both resize gestures. It
 * builds the module on its own so the React tree is exercised exactly as the
 * plugin bundle ships it, then clicks every control a user would.
 *
 * Run with `pnpm run test:drive`. It is not part of `pnpm test`: it needs a
 * bundler pass and a jsdom mount.
 */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveDshCheckout } from '../scripts/dsh-checkout.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const plugin = join(here, '..')
const checkout = resolveDshCheckout()
const requireFromUi = createRequire(join(checkout, 'packages/client/ui-schedule/package.json'))
const { JSDOM } = requireFromUi('jsdom')
const React = requireFromUi('react')
const ReactDOM = requireFromUi('react-dom')
const ReactDOMClient = requireFromUi('react-dom/client')
const { Simulate } = requireFromUi('react-dom/test-utils')

/** Fail the run with the observed value. */
function expect(condition, message, actual) {
  if (condition) return
  throw new Error(`${message}${actual === undefined ? '' : ` (got ${JSON.stringify(actual)})`}`)
}

// -- build the module ------------------------------------------------------

const work = join(plugin, 'build', 'drive')
mkdirSync(work, { recursive: true })
const config = join(work, 'tsdown.config.mjs')
writeFileSync(config, `export default {
  entry: [${JSON.stringify(join(plugin, 'src/browser/index.ts'))}],
  outDir: ${JSON.stringify(join(work, 'out'))},
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  dts: false,
  clean: true,
  minify: false,
  deps: {
    neverBundle: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
    alwaysBundle: [],
  },
  inputOptions: { resolve: { conditionNames: ['production', 'browser', 'import', 'default'] } },
  logLevel: 'warn',
}
`)
const tsdown = process.env.DSH_TSDWN || join(checkout, 'node_modules', '.bin', 'tsdown')
execFileSync(tsdown, ['-c', config], { stdio: 'inherit', cwd: checkout })

// -- a page that behaves like Electron's webview ---------------------------

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const { window } = dom
for (const key of ['document', 'localStorage', 'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'Event',
  'MouseEvent', 'File', 'Blob', 'FileReader', 'MutationObserver', 'getComputedStyle',
  'requestAnimationFrame', 'cancelAnimationFrame']) {
  try { globalThis[key] = window[key] } catch { Object.defineProperty(globalThis, key, { value: window[key], configurable: true }) }
}
globalThis.window = window
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
// React's legacy input path probes these on the focused element.
window.Element.prototype.attachEvent = function () {}
window.Element.prototype.detachEvent = function () {}

const guestDom = new JSDOM('<!doctype html><html><head><title>Guest page</title></head><body><main id="app"><button id="cta">加入购物车</button></main></body></html>', {
  url: 'http://localhost:5173/b2c', pretendToBeVisual: true, runScripts: 'outside-only',
})
const guestWindow = guestDom.window
const guestDocument = guestWindow.document
const guestTarget = guestDocument.getElementById('cta')
// jsdom has no hit testing; every click lands on the page's button.
guestDocument.elementFromPoint = () => guestTarget

const realCreate = document.createElement.bind(document)
document.createElement = (name, ...rest) => {
  const element = realCreate(name, ...rest)
  if (String(name).toLowerCase() !== 'webview') return element
  let url = 'about:blank'
  Object.assign(element, {
    loadURL: async (next) => { url = next; stats.loaded.push(next) },
    getURL: () => url,
    getTitle: () => 'Guest page',
    canGoBack: () => false,
    canGoForward: () => false,
    goBack() {}, goForward() {},
    reload() { stats.reloads += 1 },
    stop() {},
    isLoading: () => false,
    executeJavaScript: async (code) => guestWindow.eval(code),
    setZoomFactor(factor) { stats.zooms.push(factor) },
    findInPage: () => 1,
    stopFindInPage() {},
    capturePage: async () => ({ toDataURL: () => 'data:image/png;base64,AAA' }),
    clearHistory() {},
  })
  return element
}

const stats = { reloads: 0, zooms: [], acquired: [], released: [], loaded: [] }
window.dshDesktop = {
  browser: {
    acquire: async () => {
      const lease = `lease-${stats.acquired.length + 1}`
      stats.acquired.push(lease)
      return { lease, partition: `part-${lease}` }
    },
    release: async (lease) => { stats.released.push(lease) },
    onOpenRequested: () => () => {},
  },
}
window.localStorage.setItem('db-browser.history.v1', JSON.stringify([
  { url: 'https://example.com/docs', title: 'Example docs', at: Date.now() },
  { url: 'https://example.org/start', title: 'Org start', at: Date.now() - 1000 },
]))

const modules = {
  react: React,
  'react-dom': ReactDOM,
  'react-dom/client': ReactDOMClient,
  'react/jsx-runtime': requireFromUi('react/jsx-runtime'),
}
const bundle = { exports: {} }
new Function('require', 'module', 'exports', readFileSync(join(work, 'out', 'index.cjs'), 'utf8'))(
  (id) => {
    if (!(id in modules)) throw new Error(`unexpected module: ${id}`)
    return modules[id]
  },
  bundle,
  bundle.exports,
)
const { createBrowser } = bundle.exports

// -- helpers ---------------------------------------------------------------

const tick = async (ms = 40) => { await new Promise(resolve => setTimeout(resolve, ms)) }
const button = (title) => [...document.querySelectorAll('.dbb-chrome button')].find(node => node.getAttribute('title') === title)
const click = async (node) => {
  expect(node !== undefined && node !== null, 'a control to click')
  node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
  await tick()
}
const pointer = (node, type, x, y) => node.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }))
/** Type into a controlled input the way a user does, through React's change event. */
const type = async (node, value) => {
  node.focus()
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(node, value)
  Simulate.change(node)
  await tick(60)
}

const results = []
const check = (name, fn) => { fn(); results.push(name) }

// The chip face is built from the dictionary, so label in the draft's names.
const t = (key, params) => {
  if (key === 'browserAnnotationChip') return `anno:${params?.target}`
  if (key === 'browserAnnotationChipShot') return `anno:${params?.target}:shot`
  return key
}
const browser = createBrowser({ t, selectPanel: () => { stats.selected = true } })

// -- availability and mount ------------------------------------------------

check('a fake desktop bridge makes the browser available', () => {
  expect(browser.available() === true, 'available() with a bridge')
  expect(browser.get().open === false, 'a fresh browser is hidden')
})

browser.open('float')
browser.place({ left: 20, top: 20, width: 460, height: 320 })
await tick(60)
check('opening mounts the carrier and one tab', () => {
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === true, 'visible carrier')
  expect(document.querySelectorAll('.dbb-tab').length === 1, 'one tab', document.querySelectorAll('.dbb-tab').length)
  expect(document.querySelectorAll('.dbb-chrome button').length > 10, 'toolbar rendered')
})

// -- the regression that shipped broken: detached action methods ------------

await click(button('browserNewTab'))
check('new tab works from a bound action', () => {
  expect(document.querySelectorAll('.dbb-tab').length === 2, 'two tabs', document.querySelectorAll('.dbb-tab').length)
})

// -- address bar -----------------------------------------------------------

await type(document.querySelector('.dbb-address'), 'exa')
check('typing offers history matches and the typed address', () => {
  const rows = document.querySelectorAll('.dbb-suggest-row')
  expect(rows.length === 3, 'three suggestions', rows.length)
  expect(document.querySelector('.dbb-suggest-title')?.textContent === 'browserGoTo', 'the typed address comes first')
})

const addressInput = document.querySelector('.dbb-address')
addressInput.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
await tick(30)
check('moving down the list previews the highlighted address', () => {
  expect(addressInput.value === 'https://example.com/docs', 'the bar follows the highlight', addressInput.value)
  expect(document.querySelectorAll('.dbb-suggest-row').length === 3, 'the list keeps the typed query', document.querySelectorAll('.dbb-suggest-row').length)
})

Simulate.mouseEnter([...document.querySelectorAll('.dbb-suggest-row')][2])
await tick(30)
check('hovering a row previews its address too', () => {
  expect(addressInput.value === 'https://example.org/start', 'the bar follows the pointer', addressInput.value)
})

addressInput.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
await tick(30)
addressInput.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
await tick(30)
check('returning to the typed row restores what was typed', () => {
  expect(addressInput.value === 'exa', 'the query is back', addressInput.value)
})

const second = [...document.querySelectorAll('.dbb-suggest-row')][1]
second.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }))
await tick(80)
check('picking a suggestion attaches a guest', () => {
  const page = document.querySelector('webview')
  expect(page !== null, 'a guest element')
  expect(String(page.getAttribute('src')).startsWith('about:blank#') === true, 'the bootstrap document', page.getAttribute('src'))
  expect(browser.get().tabSet.tabs.some(tab => tab.url === 'https://example.com/docs'), 'the tab took the suggestion')
})
// Electron fires this when the guest document is ready to evaluate in.
document.querySelector('webview').dispatchEvent(new window.Event('dom-ready'))
await tick(40)

await type(document.querySelector('.dbb-address'), 'news.ycombinator.com')
document.querySelector('.dbb-address').form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
await tick(60)
check('a bare host resolves to https in the bar', () => {
  expect(document.querySelector('.dbb-address').value === 'https://news.ycombinator.com/', 'the resolved address', document.querySelector('.dbb-address').value)
})

// -- toolbar controls ------------------------------------------------------

await click(button('browserZoomIn'))
check('zoom reaches the page and the label', () => {
  expect(stats.zooms.includes(1.1) === true, 'the guest was zoomed', stats.zooms)
  expect(document.querySelector('.dbb-zoom')?.textContent === '110%', 'the label', document.querySelector('.dbb-zoom')?.textContent)
})

await click(button('browserBookmark'))
check('bookmark toggles on', () => {
  expect(String(button('browserBookmark')?.className).includes('is-on') === true, 'the star is on')
})

await click(button('browserLibrary'))
check('the library opens as a popover with rows', () => {
  expect(document.querySelector('.dbb-pop') !== null, 'a popover')
  expect(document.querySelectorAll('.dbb-pop-row').length === 2, 'two history rows', document.querySelectorAll('.dbb-pop-row').length)
})
await click(button('browserLibrary'))

// -- resize: both forms ----------------------------------------------------

const beforeEdge = { ...browser.get().float }
pointer(document.querySelector('.dbb-edge.is-e'), 'pointerdown', 400, 200)
pointer(window, 'pointermove', 470, 200)
pointer(window, 'pointerup', 470, 200)
await tick()
check('the floating window resizes from its east edge', () => {
  expect(browser.get().float.width === beforeEdge.width + 70, 'width grew by the pointer delta', browser.get().float.width)
})

const beforeMove = { ...browser.get().float }
pointer(document.querySelector('.dbb-drag'), 'pointerdown', 300, 100)
pointer(window, 'pointermove', 260, 90)
pointer(window, 'pointerup', 260, 90)
await tick()
check('the floating window moves from its drag band', () => {
  expect(browser.get().float.left === beforeMove.left - 40, 'left followed the pointer', browser.get().float.left)
})

await click(button('browserSplit'))
await tick(900)
check('the docked form offers a west edge', () => {
  expect(browser.get().mode === 'split', 'the docked form', browser.get().mode)
  expect(document.querySelector('.dbb-edge.is-split') !== null, 'a dock handle')
})
const splitBefore = browser.get().splitWidth
pointer(document.querySelector('.dbb-edge.is-split'), 'pointerdown', 800, 300)
pointer(window, 'pointermove', 700, 300)
pointer(window, 'pointerup', 700, 300)
await tick()
check('the docked column resizes from its west edge', () => {
  expect(browser.get().splitWidth !== splitBefore, 'the width changed', browser.get().splitWidth)
  expect(browser.get().splitWidth !== null, 'a width is recorded')
})

// -- annotation: the page's note reaches a draft ---------------------------

const composerNotes = []
const replyNotes = []
const shots = []
const sink = (list) => ({ current: { focus() {}, append() {}, appendAnnotation(entry) { list.push(entry) } } })
const unregisterComposer = browser.registerTarget({
  key: 'composer',
  label: 'composer',
  input: sink(composerNotes),
  addFiles: files => { shots.push(...files) },
})
// A reply box the user opened with 继续 is a deliberate place to write, so it
// has to outrank the always-mounted dispatch composer.
const unregisterReply = browser.registerTarget({
  key: 'reply:thread-1',
  label: 'reply',
  input: sink(replyNotes),
  addFiles: files => { shots.push(...files) },
})

await click(button('browserAnnotate'))
check('annotating installs the script and starts inspecting', () => {
  expect(browser.get().annotation.running === true, 'inspection running')
  expect(guestWindow.__dshBoardInspectV1 !== undefined, 'the script reached the page')
})

guestTarget.dispatchEvent(new guestWindow.MouseEvent('mousemove', { bubbles: true, clientX: 30, clientY: 40 }))
guestTarget.dispatchEvent(new guestWindow.MouseEvent('click', { bubbles: true, clientX: 30, clientY: 40 }))
await tick(30)
const popover = guestDocument.getElementById('__dshBoardNote')
check('the note popover opens beside the click, as one input and one row', () => {
  expect(popover !== null, 'a popover')
  expect(popover.style.left === '38px' && popover.style.top === '48px', 'placed at the click', `${popover.style.left},${popover.style.top}`)
  expect(popover.querySelectorAll('textarea').length === 1, 'one input')
  expect(popover.querySelectorAll('input[type=checkbox]').length === 1, 'the screenshot checkbox')
  expect(popover.querySelector('.db-note-submit') !== null, 'the submit button is styled by class')
  expect(guestDocument.getElementById('__dshBoardBox') !== null, 'the element is outlined')
  expect(guestDocument.getElementById('__dshBoardNoteStyle') !== null, 'the popover stylesheet is installed')
})

const noteArea = popover.querySelector('textarea')
noteArea.value = '把按钮改成主色'
noteArea.dispatchEvent(new guestWindow.Event('input', { bubbles: true }))
popover.querySelector('input[type=checkbox]').checked = true
popover.querySelector('.db-note-submit').click()
for (let i = 0; i < 20 && replyNotes.length === 0; i += 1) await tick(100)
check('加入对话 prefers the open reply box and pairs the screenshot with it', () => {
  expect(replyNotes.length === 1, 'the open reply box took the note', replyNotes.length)
  expect(composerNotes.length === 0, 'the composer was not used', composerNotes.length)
  const entry = replyNotes[0]
  const block = entry.block
  expect(entry.label === 'anno:把按钮改成主色:shot', 'the chip face is the user note plus its screenshot', entry.label)
  expect(entry.shot === true, 'the chip knows a screenshot travels with it')
  expect(block.startsWith('<page_annotation>\n'), 'a delimited block', block.slice(0, 40))
  expect(block.includes('element: button#cta'), 'the selector', block)
  expect(block.includes('note: 把按钮改成主色'), 'the note', block)
  const named = /screenshot: (annotation-[0-9-]+\.png)/.exec(block)
  expect(named !== null, 'the block names its screenshot', block)
  expect(shots.length === 1, 'the element screenshot came with it', shots.length)
  expect(shots[0].name === named[1], 'the attached file carries the referenced name', shots[0].name)
  expect(browser.get().notice?.text === 'browserAnnotationAdded', 'the toolbar confirms', browser.get().notice?.text)
  expect(browser.get().annotation.running === false, 'inspection ended')
})

check('the confirmation is a toast over the page, not a toolbar row', () => {
  const toast = document.querySelector('.dbb-toast-host .dbb-toast')
  expect(toast !== null, 'a toast in the page overlay')
  expect(toast.textContent.includes('browserAnnotationAdded'), 'the toast carries the notice', toast?.textContent)
  expect(document.querySelector('.dbb-chrome .dbb-toast') === null, 'nothing was added to the toolbar column')
})

unregisterReply()
await click(button('browserAnnotate'))
await tick(60)
guestTarget.dispatchEvent(new guestWindow.MouseEvent('mousemove', { bubbles: true, clientX: 30, clientY: 40 }))
guestTarget.dispatchEvent(new guestWindow.MouseEvent('click', { bubbles: true, clientX: 30, clientY: 40 }))
await tick(30)
const secondNote = guestDocument.getElementById('__dshBoardNote')
secondNote.querySelector('textarea').value = '把文案改短'
secondNote.querySelector('textarea').dispatchEvent(new guestWindow.Event('input', { bubbles: true }))
secondNote.querySelector('.db-note-submit').click()
for (let i = 0; i < 20 && composerNotes.length === 0; i += 1) await tick(100)
check('with no open reply box the composer takes it, without a screenshot line', () => {
  expect(composerNotes.length === 1, 'the composer took the note', composerNotes.length)
  expect(composerNotes[0].label === 'anno:把文案改短', 'the chip face is the second note, without a screenshot mark', composerNotes[0].label)
  expect(composerNotes[0].shot === false, 'no screenshot travels with it')
  expect(composerNotes[0].block.includes('note: 把文案改短'), 'the second note', composerNotes[0].block)
  expect(!composerNotes[0].block.includes('screenshot:'), 'no screenshot was requested', composerNotes[0].block)
  expect(shots.length === 1, 'only the first annotation carried an image', shots.length)
})

unregisterComposer()

// -- lazy guests: only the visible active tab owns a renderer --------------

const beforeLazy = browser.get().tabSet.tabs
const firstTab = beforeLazy[0]
const secondTab = beforeLazy[1]
expect(firstTab !== undefined && secondTab !== undefined, 'two tabs before the switch')
const acquiredBeforeSwitch = stats.acquired.length
document.querySelectorAll('.dbb-tab')[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
await tick(80)
check('activating a tab releases the previously active guest', () => {
  expect(browser.get().tabSet.activeId === firstTab.id, 'the first tab is active')
  expect(document.querySelectorAll('webview').length === 0, 'a blank tab has no guest', document.querySelectorAll('webview').length)
  expect(browser.get().tabSet.tabs.find(tab => tab.id === secondTab.id)?.phase === 'pending', 'the background tab is pending')
  expect(stats.released.includes(stats.acquired.at(-1)) === true, 'the previous lease was released', stats.released)
  expect(browser.get().tabSet.tabs.find(tab => tab.id === secondTab.id)?.url === 'https://news.ycombinator.com/', 'the saved address survived')
})

await type(document.querySelector('.dbb-address'), 'localhost:5174/workspace')
document.querySelector('.dbb-address').form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
await tick(60)
const localGuest = document.querySelector('webview')
check('navigating a pending tab attaches one fresh guest', () => {
  expect(localGuest !== null, 'a new guest')
  expect(stats.acquired.length === acquiredBeforeSwitch + 1, 'one new lease', stats.acquired)
  expect(browser.get().tabSet.tabs.find(tab => tab.id === firstTab.id)?.url === 'http://localhost:5174/workspace', 'the local address is stored')
})
localGuest.dispatchEvent(new window.Event('dom-ready'))
await tick(50)
check('the resumed guest loads its address after the bootstrap document', () => {
  expect(stats.loaded.at(-1) === 'http://localhost:5174/workspace', 'the local page was loaded', stats.loaded)
})

document.querySelectorAll('.dbb-tab')[1].dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
await tick(60)
const resumedGuest = document.querySelector('webview')
check('switching back destroys the other guest and rebuilds the saved page', () => {
  expect(browser.get().tabSet.activeId === secondTab.id, 'the second tab is active')
  expect(document.querySelectorAll('webview').length === 1, 'exactly one guest', document.querySelectorAll('webview').length)
  expect(resumedGuest !== null && resumedGuest !== localGuest, 'a new webview element')
  expect(resumedGuest.getAttribute('src').startsWith('about:blank#') === true, 'a fresh lease bootstrap')
  expect(stats.acquired.length === acquiredBeforeSwitch + 2, 'another lease issued', stats.acquired)
  expect(stats.released.length === acquiredBeforeSwitch + 1, 'the local guest lease released', stats.released)
  expect(browser.get().tabSet.tabs.find(tab => tab.id === firstTab.id)?.phase === 'pending', 'the first tab went dormant')
})
resumedGuest.dispatchEvent(new window.Event('dom-ready'))
await tick(50)
check('the rebuilt guest reloads the saved address', () => {
  expect(stats.loaded.at(-1) === 'https://news.ycombinator.com/', 'the saved address was loaded', stats.loaded.at(-1))
})

// -- hide, reopen, and close ----------------------------------------------

await click(button('browserHide'))
check('hiding the browser releases every guest but keeps tab metadata', () => {
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === false, 'hidden carrier')
  expect(browser.get().open === false, 'the store says closed')
  expect(document.querySelectorAll('webview').length === 0, 'no guest remains attached', document.querySelectorAll('webview').length)
  expect(stats.released.length === stats.acquired.length, 'every acquired lease was released', { acquired: stats.acquired.length, released: stats.released.length })
  expect(browser.get().tabSet.tabs.every(tab => tab.phase === 'pending' && tab.url.length > 0), 'both URL records survive')
})

browser.open('split')
await tick(80)
check('reopening restores only the active page into a fresh guest', () => {
  expect(browser.get().open === true, 'the browser is open again', browser.get().open)
  expect(browser.get().tabSet.tabs.length === 2, 'both tab records survived')
  expect(browser.get().tabSet.tabs.every(tab => tab.url.length > 0), 'both addresses survived')
  expect(document.querySelectorAll('webview').length === 1, 'only the active tab has a renderer', document.querySelectorAll('webview').length)
  expect(stats.acquired.length === stats.released.length + 1, 'one fresh lease is live', { acquired: stats.acquired.length, released: stats.released.length })
})

// A floating browser stays on screen in a Session, so its active guest must
// survive the board's unmount. Returning it to the docked form with no slot
// releases that guest, and mounting the slot again restores it from its URL.
browser.setMode('float')
await tick(60)
browser.place(null)
await tick(60)
check('a visible floating browser keeps only its active guest across panel unmount', () => {
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === true, 'the floating carrier stays visible')
  expect(document.querySelectorAll('webview').length === 1, 'its active guest stays alive', document.querySelectorAll('webview').length)
  expect(stats.acquired.length === stats.released.length + 1, 'no additional lease was taken', { acquired: stats.acquired.length, released: stats.released.length })
})

browser.setMode('split')
await tick(80)
check('leaving a docked browser releases its last guest', () => {
  expect(browser.get().mode === 'split', 'the docked form is selected')
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === false, 'the carrier is hidden')
  expect(document.querySelectorAll('webview').length === 0, 'no guest remains attached', document.querySelectorAll('webview').length)
  expect(stats.released.length === stats.acquired.length, 'the active lease was released', { acquired: stats.acquired.length, released: stats.released.length })
  expect(browser.get().tabSet.tabs.every(tab => tab.phase === 'pending' && tab.url.length > 0), 'both URL records survive the panel leaving')
})

browser.place({ left: 20, top: 20, width: 460, height: 320 })
await tick(80)
check('returning to the board reattaches only the active saved page', () => {
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === true, 'the docked carrier is visible again')
  expect(document.querySelectorAll('webview').length === 1, 'one guest is restored', document.querySelectorAll('webview').length)
  expect(stats.acquired.length === stats.released.length + 1, 'one fresh lease is live', { acquired: stats.acquired.length, released: stats.released.length })
})

// Closing a dormant tab needs no guest teardown and leaves the live one alone.
browser.closeTab(firstTab.id)
await tick(60)
check('closing a dormant tab keeps the browser and its active guest', () => {
  expect(browser.get().open === true, 'still open', browser.get().open)
  expect(browser.get().tabSet.tabs.length === 1, 'one tab left', browser.get().tabSet.tabs.length)
  expect(document.querySelectorAll('webview').length === 1, 'the active guest stays attached')
})

// The active tab is the last one now, so its close takes the whole browser with it.
await click(document.querySelector('.dbb-tab-close'))
check('closing the last tab closes the browser with it', () => {
  expect(browser.get().open === false, 'the browser closed', browser.get().open)
  expect(browser.get().tabSet.tabs.length === 0, 'no blank tab was recreated', browser.get().tabSet.tabs.length)
  expect(document.querySelector('.dbb-frame')?.classList.contains('is-visible') === false, 'the carrier is hidden')
  expect(document.querySelectorAll('webview').length === 0, 'no guest remains in the DOM')
  expect(stats.released.length === stats.acquired.length, 'no lease was stranded', { acquired: stats.acquired.length, released: stats.released.length })
})

browser.dispose()
check('dispose removes the carrier', () => {
  expect(document.querySelector('.dbb-frame') === null, 'no carrier left')
})

console.log(JSON.stringify({ ok: true, checks: results, leases: stats.acquired.length, released: stats.released.length }, null, 2))
