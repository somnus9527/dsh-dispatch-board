/**
 * Keyless smoke test: mount the panel in jsdom against a fake client context and
 * drive what the panel exists for — @-pick a session (which picks its
 * workspace), dispatch with a pasted screenshot and a dropped file, answer a
 * pending approval and a multi-question batch in the card, and prove a blocked
 * session does not blink between 运行中 and 需要确认.
 *
 * This is a development aid for this package, not a repo test. It uses the
 * checkout's React and jsdom so the bundle is exercised exactly as the module
 * loader materializes it.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveDshCheckout } from './scripts/dsh-checkout.mjs'
import { STANDARD_REPORT_TEMPLATE } from './src/todo.ts'
import { ARENA_RULE_SEEDS, createArena, summarizeArenaRatings } from './src/arena.ts'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolveDshCheckout()
const requireFromUi = createRequire(join(repo, 'packages/client/ui-schedule/package.json'))
const { JSDOM } = requireFromUi('jsdom')
const React = requireFromUi('react')
const ReactDOMClient = requireFromUi('react-dom/client')
const ReactDOM = requireFromUi('react-dom')
// The shell hands each client plugin `react` and the `react-dom` namespace, so
// the module loader resolves both the way the app does.
globalThis.__reactDom = ReactDOM
const { act, Simulate } = requireFromUi('react-dom/test-utils')

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: 'http://localhost/', pretendToBeVisual: true,
})
const { window } = dom
global.window = window
global.document = window.document
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
global.localStorage = window.localStorage
global.HTMLElement = window.HTMLElement
// The bundle checks `instanceof Node`/`Element` in its popup dismissal
// handlers, so the jsdom constructors must exist as globals like they do in a page.
global.Node = window.Node
global.Element = window.Element
global.MouseEvent = window.MouseEvent
global.Event = window.Event
global.File = window.File
global.FileReader = window.FileReader
global.Blob = window.Blob
// The editor drives itself from DOM mutation records, needs the node filter for
// its selection walks, and reads the document selection; jsdom has all of them,
// but only on the window object.
global.MutationObserver = window.MutationObserver
global.NodeFilter = window.NodeFilter
global.DOMParser = window.DOMParser
global.Range = window.Range
global.InputEvent = window.InputEvent
// The editor's paste handler tests `event instanceof ClipboardEvent`, and jsdom
// exposes no such global, so the check throws before it reads the payload. The
// paste events this harness dispatches are plain `Event`s, which keeps files on
// the box's own handler instead of the editor's text insertion.
class JsdomClipboardEvent extends window.Event {}
global.ClipboardEvent = JsdomClipboardEvent
window.ClipboardEvent = JsdomClipboardEvent
global.getSelection = () => window.getSelection()
global.getComputedStyle = window.getComputedStyle.bind(window)
// Lexical asks the node under the caret for its rect while restoring a
// selection; jsdom implements that on elements only, so a text node would throw.
// Lexical writes the caret back into the DOM selection; jsdom has no
// setBaseAndExtent, so without this the DOM selection stays where it was and
// the next sync drags the model's caret back to it.
const selectionProto = Object.getPrototypeOf(window.getSelection())
if (typeof selectionProto.setBaseAndExtent !== 'function') {
  selectionProto.setBaseAndExtent = function setBaseAndExtent(baseNode, baseOffset, extentNode, extentOffset) {
    const range = window.document.createRange()
    range.setStart(baseNode, baseOffset)
    range.setEnd(extentNode, extentOffset)
    this.removeAllRanges()
    this.addRange(range)
  }
}
const zeroRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 })
if (typeof window.Node.prototype.getBoundingClientRect !== 'function') {
  window.Node.prototype.getBoundingClientRect = zeroRect
}
// The editor scrolls the caret into view through whatever the selection points
// at, and an inline decorator leaves that as a Range; jsdom implements no rect
// on ranges, so the same zero rect answers it.
if (typeof window.Range.prototype.getBoundingClientRect !== 'function') {
  window.Range.prototype.getBoundingClientRect = zeroRect
  window.Range.prototype.getClientRects = function getClientRects() {
    return { length: 0, item: () => null, [Symbol.iterator]: function* () {} }
  }
}
global.IS_REACT_ACT_ENVIRONMENT = true
// React's change-event polyfill probes the IE-only attachEvent API once an input
// is focused; jsdom has no such API, so stub it to keep the run's stderr clean.
window.HTMLElement.prototype.attachEvent ??= () => {}
window.HTMLElement.prototype.detachEvent ??= () => {}
// jsdom has no scrolling. The board focuses a card by scrolling it into view, so
// record the calls instead of letting the effect throw.
const scrolledIntoView = []
window.HTMLElement.prototype.scrollIntoView = function scrollIntoView(options) {
  scrolledIntoView.push({ element: this, options })
}
const scrolledTo = []
window.HTMLElement.prototype.scrollTo = function scrollTo(options) {
  scrolledTo.push({ element: this, options })
}
window.localStorage.removeItem('dsh.dispatch-board.v1')

// The default run models the 0.3 client's positional workspaceFiles RPCs.
// DSH_SMOKE_WORKSPACE_FILES_V2=1 models 0.4: the workspace face advertises
// environments and every file RPC takes a WorkspaceLocation with an absolute
// path. The same bundle must pass both runs.
const workspaceFilesV2 = process.env.DSH_SMOKE_WORKSPACE_FILES_V2 === '1'

const now = Date.now()
const batchSessions = Array.from({ length: 25 }, (_, index) => {
  const label = String(index + 1).padStart(2, '0')
  return {
    id: `s-batch-${label}`,
    displayTitle: `批量会话 ${label}`,
    running: false,
    blank: false,
    updatedAt: now - 10 * 86_400_000 - index * 60_000,
    projectionValues: { contextPressure: { pressureTokens: 20_000, contextWindow: 200_000 } },
  }
})
const workspaces = [
  { workspaceId: 'w1', title: '前端骨架', path: '/repo/web-architecture-skeleton', sessionIds: ['s1', 's2', 's-busy', ...batchSessions.map(session => session.id)], createdAt: '', updatedAt: '' },
  { workspaceId: 'w2', title: 'b2b-web', path: '/repo/b2b-web', sessionIds: ['s3'], createdAt: '', updatedAt: '' },
  { workspaceId: 'w3', title: '批量工作区', path: '/repo/batch-ops', sessionIds: [], createdAt: '', updatedAt: '' },
]
const sessions = {
  ids: ['s1', 's2', 's3', 's-busy', ...batchSessions.map(session => session.id)],
  byId: {
    ...Object.fromEntries(batchSessions.map(session => [session.id, session])),
    s1: {
      id: 's1', title: '支付重构', displayTitle: '支付重构', running: false, blank: false, updatedAt: now - 60_000,
      ...(workspaceFilesV2 ? { cwd: '/repo/web-architecture-skeleton' } : {}),
      projectionValues: {
        contextPressure: { pressureTokens: 120_000, contextWindow: 200_000 },
        sessionListMetadata: { blank: false, lastPromptAt: now - 90_000 },
        modelSelection: {
          next: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
          lastUsed: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
        },
        permissions: { currentValue: 'accept-edits' },
        agentPreset: 'creator',
      },
    },
    s2: {
      id: 's2', title: '接口联调', displayTitle: '接口联调', running: false, blank: false, updatedAt: now - 120_000,
      projectionValues: { contextPressure: { pressureTokens: 40_000, contextWindow: 200_000 } },
    },
    s3: { id: 's3', title: '列表页', displayTitle: '列表页', running: false, blank: false, updatedAt: now - 30_000, projectionValues: {} },
    // Older than the sessions the composer cases continue, so an automatic
    // target never resolves to it.
    's-busy': { id: 's-busy', title: '空闲会话', displayTitle: '空闲会话', running: false, blank: false, updatedAt: now - 20 * 60_000, projectionValues: {} },
    's-new': { id: 's-new', displayTitle: '新会话', running: false, blank: true, updatedAt: now, projectionValues: {} },
  },
  phase: 'ready',
  projectionsBySession: {},
}
const sessionsListeners = new Set()
const sessionsStore = {
  getSnapshot: () => sessions,
  subscribe(listener) {
    sessionsListeners.add(listener)
    return () => { sessionsListeners.delete(listener) }
  },
}
function publishSessions() {
  for (const listener of sessionsListeners) listener()
}

// -- Session UI status: the pending approval/question source -----------------
let statusMap = new Map()
const statusListeners = new Set()
const sessionStatus = {
  getSnapshot: () => statusMap,
  subscribe: (listener) => {
    statusListeners.add(listener)
    return () => { statusListeners.delete(listener) }
  },
}
function publishStatus(sessionId, pendingInteraction, running = false) {
  const next = new Map(statusMap)
  next.set(sessionId, { running, pendingInteraction, completionUnread: false })
  statusMap = next
  for (const listener of statusListeners) listener()
}

// -- Background jobs ---------------------------------------------------------
// The badge reads the jobs client service: a per-session roster, an
// output observer, and the kill action.
const jobRows = []
const jobKills = []
const jobObserved = []
const jobWatched = new Set()
const jobsStore = (() => {
  let snapshot = { rows: {}, observed: {} }
  const listeners = new Set()
  return {
    current: () => snapshot,
    publish(next) {
      snapshot = next
      for (const listener of listeners) listener()
    },
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
})()
function publishJobs(sessionId) {
  jobsStore.publish({ rows: { [sessionId]: jobRows.slice() }, observed: {} })
}
const jobsService = {
  state: { getSnapshot: jobsStore.getSnapshot, subscribe: jobsStore.subscribe },
  watchRows(sessionId) {
    jobWatched.add(sessionId)
    return () => { jobWatched.delete(sessionId) }
  },
  observe(sessionId, id) {
    jobObserved.push([sessionId, id])
    return () => {}
  },
  async kill(sessionId, id) {
    jobKills.push([sessionId, id])
    const row = jobRows.find(candidate => candidate.id === id)
    if (row) row.status = 'killed'
    publishJobs(sessionId)
    return { ok: true }
  },
}

const approvals = []
function makeApproval(sessionId, toolName, options = {}) {
  const pending = {
    kind: 'approval',
    key: `approval:${approvals.length + 1}`,
    sessionId,
    toolName,
    reason: '需要执行完整测试套件',
    displayReason: { en: 'Run the full test suite', zh: '需要执行完整测试套件' },
    answerable: true,
    answered: null,
    answer(outcome) {
      pending.answered = outcome
      // Settling the request removes it from the Session UI registry, and the
      // parked Host turn then runs to its end; `keepRunning` leaves it open so a
      // test can watch what answering did to the turn's own state.
      publishStatus(sessionId, undefined)
      if (options.keepRunning !== true) finishBlocked(sessionId)
      return Promise.resolve()
    },
  }
  approvals.push(pending)
  return pending
}

const questions = []
function makeQuestion(sessionId, batch) {
  const pending = {
    kind: 'question',
    key: `question:${questions.length + 1}`,
    sessionId,
    questions: batch,
    submitted: null,
    answer(answer) {
      pending.submitted = answer
      publishStatus(sessionId, undefined)
      finishBlocked(sessionId)
      return Promise.resolve()
    },
  }
  questions.push(pending)
  return pending
}

// -- Remote doubles ----------------------------------------------------------
const calls = []
/**
 * The model catalog's live deployment default. DSH's selectModel saves the
 * accepted route here too; the model-default regression at the end turns that
 * on by wrapping selectModel, so earlier cases keep their original fixture.
 */
let modelCatalogDefault = { provider: 'deepseek', model: 'deepseek-v4.1-flash' }
/** Path the next directory-picker call returns; null is a cancelled pick. */
let nextPickedPath = null
const uploads = []
const report = '结论：完成\n改动：支付回调\n交接：已完成支付回调'
/**
 * What the next admitted prompt does: default finishes its turn, a scripted
 * `input-required` leaves it blocked until the panel answers the request.
 */
const waitScript = []
/** What `session.state` reports; a blocked agent still reports `running: true`. */
let stateRunning = false

// -- Session log and event stream -------------------------------------------
// The board attributes turns from the Session's durable events, so the double
// keeps a per-session log and pushes each new event to open followers.
const sessionLogs = new Map()
const sessionFollowers = new Map()
/** Process-local assistant stream listeners, separate from the durable log. */
const sessionStreamFollowers = new Map()
/** Optional opening baseline served to the next follow for a session. */
const sessionStreamBaselines = new Map()
/** Whether the Host desktop answers the open-path gestures in this run. */
let desktopCanOpen = true
const sessionEventSeq = new Map()
const agentTurnOf = new Map()
/** Sessions whose admitted turn is parked on a request. */
const blockedSessions = new Set()
/** Admitted prompts held in the Host inbox instead of starting at once. */
const heldPrompts = []
let holdPrompts = 0
/** Turns a scripted `hold-turn` leaves open until the test releases them. */
const openTurns = []

function sessionLog(sessionId) {
  let log = sessionLogs.get(sessionId)
  if (!log) {
    log = []
    sessionLogs.set(sessionId, log)
  }
  return log
}

function nextSessionSeq(sessionId) {
  const next = sessionEventSeq.get(sessionId) ?? 0
  sessionEventSeq.set(sessionId, next + 1)
  return next
}

/** Append one durable Session event; sequence numbers are contiguous per Session. */
function appendEvent(sessionId, type, data, time = Date.now(), notify = true) {
  const event = { type, seq: nextSessionSeq(sessionId), time, data }
  sessionLog(sessionId).push(event)
  if (notify) for (const follower of sessionFollowers.get(sessionId) ?? []) follower(event)
  return event
}

function pushEvent(sessionId, type, data, time = Date.now()) {
  return appendEvent(sessionId, type, data, time, true)
}

/** Push a raw log event without waking followers (a quiet/dropped stream). */
function pushRawEvent(sessionId, type, data, time = Date.now()) {
  return appendEvent(sessionId, type, data, time, false)
}

/** Publish one cursorless assistant-stream frame without writing the durable log. */
function pushAssistantStream(sessionId, frame) {
  for (const follower of sessionStreamFollowers.get(sessionId) ?? []) follower(frame)
  return frame
}

/** Whether a Session log currently ends inside an open Turn. */
function sessionLogOpen(log) {
  for (let index = log.length - 1; index >= 0; index -= 1) {
    if (log[index]?.type === 'turn/end') return false
    if (log[index]?.type === 'turn/start') return true
  }
  return false
}

function nextAgentTurn(sessionId) {
  const turn = (agentTurnOf.get(sessionId) ?? 0) + 1
  agentTurnOf.set(sessionId, turn)
  return turn
}

function promptTextOf(request) {
  return (request.content ?? [])
    .filter(part => part?.type === 'text' && typeof part.text === 'string')
    .map(part => part.text)
    .join('\n')
}

/** Close one turn with the answer text the fake reports. */
function endTurn(sessionId, turn, text, kind = 'completed') {
  pushEvent(sessionId, 'assistant/message', {
    turn,
    step: 1,
    message: { role: 'assistant', content: [{ type: 'text', text: `${report}\n\n本轮回声：${text}` }] },
  })
  if (kind !== 'completed') pushEvent(sessionId, 'turn/end', { turn, reason: { kind, error: { message: '本轮失败' } } })
  else pushEvent(sessionId, 'turn/end', { turn, reason: { kind: 'completed' } })
  blockedSessions.delete(sessionId)
  stateRunning = false
}

/**
 * Push one prose step of the turn the session is working on, the way the model
 * writes the body it then asks a question about.
 */
function narrate(sessionId, prose) {
  const log = sessionLog(sessionId)
  const start = [...log].reverse().find(event => event.type === 'turn/start')
  const turn = start?.data?.turn ?? agentTurnOf.get(sessionId) ?? 1
  return pushEvent(sessionId, 'assistant/message', {
    turn,
    step: 2,
    message: { role: 'assistant', content: [{ type: 'text', text: prose }] },
  })
}

/** Finish the turn the panel was parked on, once its request is answered. */
function finishBlocked(sessionId) {
  if (!blockedSessions.has(sessionId)) return
  blockedSessions.delete(sessionId)
  const log = sessionLog(sessionId)
  const start = [...log].reverse().find(event => event.type === 'turn/start')
  const turn = start?.data?.turn ?? nextAgentTurn(sessionId)
  const prompt = [...log].reverse().find(event => event.type === 'user/message')
  endTurn(sessionId, turn, promptTextOf({ content: prompt?.data?.content ?? [] }))
}

/** Start every held prompt, oldest first. */
function releaseHeld() {
  holdPrompts = 0
  while (heldPrompts.length > 0) startHeld(heldPrompts.shift())
}

/** Close every scripted long turn, so the card can report its reply. */
function releaseOpenTurns() {
  while (openTurns.length > 0) {
    const open = openTurns.shift()
    endTurn(open.sessionId, open.turn, open.text)
  }
}

function startHeld(held) {
  pushEvent(held.sessionId, 'turn/start', { turn: held.turn })
  pushEvent(held.sessionId, 'user/message', {
    role: 'user',
    source: { kind: 'user', rpcId: held.requestId },
    content: held.content,
  })
  stateRunning = true
  queueMicrotask(() => endTurn(held.sessionId, held.turn, held.text))
}

// The Agent-preset roster the new-session picker reads. The broken entry must
// never reach the picker: it could not compose a Session.
const agentPresetsRemote = {
  list: async () => ({ ok: true, value: { presets: [
    { id: 'standard', isDefault: true },
    { id: 'chat' }, { id: 'ptc' }, { id: 'minimal' }, { id: 'cordis' },
    { id: 'creator', name: '破甲模式', description: '用对话定制 DSH' },
    { id: 'broken-one', name: '坏掉的模式', broken: 'missing plugin' },
  ] } }),
}

// -- Workspace files --------------------------------------------------------
// The viewer stats a path for its absolute spelling, then reads it a page at a
// time; the double serves four lines in two-line pages to exercise 加载更多.
const workspaceFilesCalls = []
const workspaceFileLines = new Map([
  ['/repo/web-architecture-skeleton/src/pay/callback.ts', [
    'export function callback() {',
    '  return sign(order)',
    '}',
    'export const done = true',
  ]],
  ['/repo/web-architecture-skeleton/src/other.ts', ['export const other = 1']],
])
function absoluteWorkspacePath(path) {
  return path.startsWith('/') ? path : `/repo/web-architecture-skeleton/${path}`
}
const workspaceFiles = {
  async stat(sessionId, pathOrLocation) {
    const path = workspaceFilesV2
      ? (pathOrLocation && typeof pathOrLocation === 'object' && typeof pathOrLocation.path === 'string'
        ? pathOrLocation.path
        : (() => { throw new Error('0.4 workspaceFiles.stat expects a WorkspaceLocation object') })())
      : pathOrLocation
    workspaceFilesCalls.push(['stat', sessionId, path])
    if (workspaceFilesV2) {
      // A real Host accepts any absolute path inside the workspace; only a
      // path outside its authorized roots is not found. The map only names
      // the fixtures whose text this double knows.
      if (typeof path !== 'string' || !path.startsWith('/repo/web-architecture-skeleton/')) {
        return { ok: false, error: { code: 'workspace-file/not-found', message: `no entry at "${path}"` } }
      }
      return { ok: true, value: { absolutePath: path, version: 'v1', bytes: 96 } }
    }
    // This double knows no real absolute file, exactly like a workspace-relative
    // path the answer spelled with a leading slash: the viewer must retry it
    // from the workspace root.
    if (path.startsWith('/')) {
      return { ok: false, error: { code: 'workspace-file/not-found', message: `no entry at "${path}"` } }
    }
    const absolutePath = absoluteWorkspacePath(path)
    return { ok: true, value: { absolutePath, version: 'v1', bytes: 96 } }
  },
  async read(sessionId, pathOrLocation, range) {
    const path = workspaceFilesV2
      ? (pathOrLocation && typeof pathOrLocation === 'object' && typeof pathOrLocation.path === 'string'
        ? pathOrLocation.path
        : (() => { throw new Error('0.4 workspaceFiles.read expects a WorkspaceLocation object') })())
      : pathOrLocation
    workspaceFilesCalls.push(['read', sessionId, path, range])
    if (workspaceFilesV2 && (typeof path !== 'string' || !path.startsWith('/repo/web-architecture-skeleton/'))) {
      return { ok: false, error: { code: 'workspace-file/not-found', message: `no entry at "${path}"` } }
    }
    if (path.startsWith('/')) {
      if (!workspaceFilesV2) return { ok: false, error: { code: 'workspace-file/not-found', message: `no entry at "${path}"` } }
    }
    const absolutePath = workspaceFilesV2 ? path : absoluteWorkspacePath(path)
    const lines = workspaceFileLines.get(absolutePath) ?? []
    const offset = range?.offset ?? 1
    const page = lines.slice(offset - 1, offset + 1)
    return {
      ok: true,
      value: {
        absolutePath, version: 'v1', bytes: 96, offset,
        text: page.join('\n'), lines: page.length, eof: offset - 1 + page.length >= lines.length,
      },
    }
  },
}

/** Optional goal Remote face the stop tests can install through ctx.get. */
let goalsRemote
const ctxEffectDisposers = []
function disposeCtxEffects() {
  for (const disposer of ctxEffectDisposers.splice(0).reverse()) {
    try { disposer() } catch { /* dispose best effort */ }
  }
}
const ctx = {
  effect(fn) {
    const disposer = fn()
    if (typeof disposer === 'function') {
      ctxEffectDisposers.push(disposer)
      return disposer
    }
    return () => {}
  },
  // Cordis reads optional services through ctx.get; fileUpload is one of them.
  get(name) {
    if (name === 'remote.goals') return goalsRemote
    if (name === 'fileUpload') return ctx.fileUpload
    if (name === 'remote.workspace') return ctx.remote.workspace
    if (name === 'layout') return ctx.layout
    if (name === 'remote.agentPresets') return ctx.remote.agentPresets
    if (name === 'jobs') return ctx.jobs
    if (name === 'remote.workspaceFiles') return ctx.remote.workspaceFiles
    // dsh 0.3 serves the Session status table as the `uiSession.sessionStatus`
    // sub-service; the board reads it this way because it does not declare that
    // name in `inject`.
    if (name === 'uiSession.sessionStatus') return sessionStatus
    return undefined
  },
  layout: {
    selectPanel(panelId) { calls.push(['selectPanel', panelId]) },
    panelInfo: { getSnapshot: () => ({ activePanelId: null }), subscribe: () => () => {} },
  },
  locale: {
    register(_ns, dicts) { this.zh = dicts.zh; return () => {} },
    bind() { return interpolate },
    resolveText(text) { return text.zh ?? text.en },
  },
  slots: {
    inject(_name, callback) { return callback() },
    register(options, component) { registrations.set(options.name, { options, component }); return () => {} },
  },
  sessions: {
    list: sessionsStore,
    refresh: async () => {},
    // A finished Session's row may lack projections until asked; the Host fills
    // them and the list re-publishes.
    refreshProjections: async (sessionId) => {
      const row = sessions.byId[sessionId]
      if (!row) return
      row.projectionValues = {
        ...(row.projectionValues ?? {}),
        contextPressure: { pressureTokens: 40_000, contextWindow: 200_000 },
      }
      publishSessions()
    },
    create: async (opts) => { calls.push(['create', opts]); return 's-new' },
    fork: async (opts) => { calls.push(['fork', opts]); return 's-fork' },
    using: async (sessionId, options, callback) => {
      calls.push(['using', sessionId, options?.source])
      return await callback({ binding: { session: { getSnapshot: () => ({ openState: 'open' }) } } })
    },
  },
  workspaces: {
    ...(workspaceFilesV2 ? {
      environments: { getSnapshot: () => [], subscribe: () => () => {} },
    } : {}),
    list: { getSnapshot: () => ({ items: workspaces }), subscribe: () => () => {} },
    async create(input) {
      const existing = workspaces.find(item => item.path === input.path)
      if (existing) return existing
      const view = {
        workspaceId: `w-new-${workspaces.length + 1}`,
        title: input.path.split('/').filter(Boolean).pop() ?? input.path,
        path: input.path,
        sessionIds: [],
        createdAt: '',
        updatedAt: '',
      }
      workspaces.push(view)
      calls.push(['workspace.create', view.workspaceId])
      return view
    },
    async rename(workspaceId, title) {
      const row = workspaces.find(item => item.workspaceId === workspaceId)
      if (!row) throw new Error('workspace rename failed: workspace/not-found: missing')
      if (workspaces.some(item => item.workspaceId !== workspaceId && item.title === title)) {
        throw new Error('workspace rename failed: workspace/name-conflict: taken')
      }
      row.title = title
      calls.push(['workspace.rename', workspaceId, title])
      return row
    },
    async delete(workspaceId) {
      const index = workspaces.findIndex(item => item.workspaceId === workspaceId)
      if (index >= 0) workspaces.splice(index, 1)
      calls.push(['workspace.delete', workspaceId])
    },
  },
  // dsh 0.3 Cordis refuses `ctx.uiSession.sessionStatus` without an inject
  // entry, so the property throws exactly as it does in the deployed app.
  uiSession: Object.defineProperty({}, 'sessionStatus', {
    get() { throw new Error('cannot get property "uiSession.sessionStatus" without inject') },
  }),
  jobs: jobsService,
  fileUpload: {
    async upload(sessionId, data, name) {
      uploads.push({ sessionId, name, bytes: data?.size ?? data?.byteLength ?? 0 })
      return { ok: true, value: { receiptId: `r-${uploads.length}`, file: { attachmentId: 'a1', name, bytes: data?.size ?? 0 } } }
    },
  },
  remote: {
    workspaceFiles,
    agentPresets: agentPresetsRemote,
    // The Workspace controller's remote namespace, as `ctx.get('remote.workspace')` returns it.
    workspace: {
      async create({ path }) {
        const existing = workspaces.find(item => item.path === path)
        if (existing) return { ok: true, value: { workspace: existing, created: false } }
        const view = await ctx.workspaces.create({ path })
        return { ok: true, value: { workspace: view, created: true } }
      },
      async rename({ workspaceId, title }) {
        try {
          const view = await ctx.workspaces.rename(workspaceId, title)
          return { ok: true, value: { workspace: view } }
        } catch (error) {
          const code = String(error.message).includes('name-conflict') ? 'workspace/name-conflict' : 'workspace/not-found'
          return { ok: false, error: { code, message: String(error.message) } }
        }
      },
      async delete({ workspaceId }) {
        await ctx.workspaces.delete(workspaceId)
        return { ok: true, value: { deleted: true } }
      },
    },
    // dsh 0.3 moved the model catalog from the Session namespace to `models`,
    // and desktop file opening to `desktopFiles`.
    models: {
      catalog: async () => ({
        ok: true,
        value: {
          default: { ...modelCatalogDefault },
          groups: [
            {
              id: 'deepseek', name: 'DeepSeek',
              models: [
                { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', badge: { text: '1214', tone: 'neutral' } },
                { id: 'deepseek-v4.1-pro', name: 'DeepSeek V4.1 Pro', badge: { text: { en: 'New', zh: '新' }, tone: 'info' }, reasoning: { defaultEffort: 'medium', efforts: [{ id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }] } },
              ],
            },
            { id: 'openai', name: 'OpenAI', models: [{ id: 'gpt-6', name: 'GPT-6' }] },
          ],
        },
      }),
    },
    desktopFiles: {
      canOpen: async () => ({ ok: true, value: desktopCanOpen }),
      applications: async (request) => {
        calls.push(['applications', request])
        return { ok: true, value: desktopCanOpen ? [
          { id: '/Applications/Visual Studio Code.app', name: 'Visual Studio Code', default: true, icon: null },
          { id: '/Applications/Preview.app', name: 'Preview', default: false, icon: null },
        ] : [] }
      },
      open: async (request) => {
        calls.push(['openPath', request])
        return { ok: true, value: { opened: true } }
      },
    },
    session: {
      state: async (request) => {
        calls.push(['state', request])
        const sessionId = request?.sessionId
        if (sessionId === 's-recovered') {
          return {
            ok: true,
            value: { cursor: 12, active: false, running: false, queue: null, pendingInput: [] },
          }
        }
        const log = sessionLog(sessionId)
        const lastEvent = log.length > 0 ? log[log.length - 1] : undefined
        const cursor = typeof lastEvent?.seq === 'number' ? lastEvent.seq : -1
        const queueRows = heldPrompts
          .map((held, index) => ({ held, index }))
          .filter(item => item.held.sessionId === sessionId)
          .map(item => ({
            id: `m-${item.index}`,
            placement: 'queued',
            rpcId: item.held.requestId,
            content: item.held.content,
          }))
        const open = sessionLogOpen(log)
        const active = open || queueRows.length > 0
        const status = statusMap.get(sessionId)
        const pending = status?.pendingInteraction
        const pendingInput = pending === undefined || pending === null ? [] : [pending.kind === 'question' ? 'question' : 'approval']
        return {
          ok: true,
          value: {
            cursor,
            active,
            running: active,
            // A Session with no live Agent exposes no readable queue.
            queue: active ? queueRows : null,
            pendingInput,
          },
        }
      },
      prompt: async (request) => {
        calls.push(['prompt', request])
        const sessionId = request.sessionId
        const turn = nextAgentTurn(sessionId)
        const text = promptTextOf(request)
        if (waitScript[0] === 'reject') {
          // A prompt the Host refuses: no turn/start, no user message, so the
          // ask never reaches the transcript.
          waitScript.shift()
          return { ok: false, error: { code: 'session/agent-busy', message: 'prompt rejected' } }
        }
        if (holdPrompts > 0) {
          holdPrompts -= 1
          heldPrompts.push({ sessionId, turn, requestId: request.requestId, content: request.content, text })
          return { ok: true, value: { accepted: true } }
        }
        pushEvent(sessionId, 'turn/start', { turn })
        pushEvent(sessionId, 'user/message', {
          role: 'user',
          source: { kind: 'user', rpcId: request.requestId },
          content: request.content,
        })
        stateRunning = true
        const scripted = waitScript.shift()
        if (scripted === 'hold-turn') {
          // Keep the turn running so a queued reply can be steered into it.
          openTurns.push({ sessionId, turn, text })
          return { ok: true, value: { accepted: true } }
        }
        if (scripted === 'input-required') {
          // The Host parks the turn on a request; only answering it ends the turn.
          blockedSessions.add(sessionId)
          return { ok: true, value: { accepted: true } }
        }
        if (scripted === 'error') {
          queueMicrotask(() => endTurn(sessionId, turn, text, 'error'))
          return { ok: true, value: { accepted: true } }
        }
        if (scripted === 'network-after-accept') {
          queueMicrotask(() => endTurn(sessionId, turn, text))
          throw new Error('network connection dropped after admission')
        }
        if (scripted === 'timeout-after-accept') {
          queueMicrotask(() => endTurn(sessionId, turn, text))
          return await new Promise(() => {})
        }
        if (scripted === 'context-then-end') {
          // The runtime injects a time-context message mid-turn; the turn must
          // keep its owner and still close from its own `turn/end`. The opening
          // page is cut by message count, so this turn's `turn/start` is left
          // out: only the context message and the boundary arrive.
          const log = sessionLog(sessionId)
          const startAt = log.findLastIndex(event => event.type === 'turn/start' && event.data?.turn === turn)
          if (startAt >= 0) log.splice(startAt, 1)
          queueMicrotask(() => {
            pushEvent(sessionId, 'user/message', {
              role: 'user',
              source: { kind: 'time-context' },
              content: [{ type: 'text', text: 'Time sampled while preparing this turn' }],
            })
            endTurn(sessionId, turn, text)
          })
          return { ok: true, value: { accepted: true } }
        }
        queueMicrotask(() => endTurn(sessionId, turn, text))
        return { ok: true, value: { accepted: true } }
      },
      updateQueue: async (request) => {
        calls.push(['updateQueue', request])
        const index = heldPrompts.findIndex((_held, position) => `m-${position}` === request.itemId)
        if (request.action?.kind === 'steer' && index >= 0) {
          // Promoting a row inserts it into the open turn: no new turn/start,
          // the same request identity arrives as a `user/message`.
          const held = heldPrompts.splice(index, 1)[0]
          pushEvent(held.sessionId, 'user/message', {
            role: 'user',
            source: { kind: 'user', rpcId: held.requestId },
            content: held.content,
          })
          return { ok: true, value: { accepted: true } }
        }
        if (request.action?.kind === 'remove' && index >= 0) {
          heldPrompts.splice(index, 1)
          return { ok: true, value: { accepted: true } }
        }
        return { ok: false, error: { code: 'session/queue-item-not-found', message: 'queued item is no longer pending' } }
      },
      // Durable event stream: the opening tail, then every new event of that
      // session until the card stops following it.
      follow: async function* follow(request, signal) {
        const sessionId = request?.address?.sessionId
        calls.push(['follow', sessionId])
        const snapshotLog = sessionLog(sessionId)
        yield {
          type: 'snapshot',
          header: { id: sessionId },
          cursor: snapshotLog.length > 0 ? snapshotLog[snapshotLog.length - 1].seq : -1,
          records: snapshotLog.map(event => ({ type: 'event', event })),
          hasMore: false,
          projections: {},
          ...(request?.assistantStream === true
            ? { assistantStream: sessionStreamBaselines.get(sessionId) ?? { revision: 0 } }
            : {}),
        }
        const backlog = []
        const follower = event => backlog.push({ type: 'event', event })
        const streamFollower = frame => backlog.push({ type: 'assistant-stream', frame })
        let followers = sessionFollowers.get(sessionId)
        if (!followers) {
          followers = new Set()
          sessionFollowers.set(sessionId, followers)
        }
        followers.add(follower)
        let streams = sessionStreamFollowers.get(sessionId)
        if (!streams) {
          streams = new Set()
          sessionStreamFollowers.set(sessionId, streams)
        }
        streams.add(streamFollower)
        try {
          for (;;) {
            if (signal?.aborted) return
            if (backlog.length > 0) {
              yield backlog.shift()
              continue
            }
            await new Promise(resolve => setTimeout(resolve, 5))
          }
        } finally {
          followers.delete(follower)
          streams.delete(streamFollower)
        }
      },
      // The handoff brief is built from these events: two asks, a reply, and
      // the files a tool call touched.
      events: async (request) => {
        calls.push(['events', request])
        const sessionId = request?.address?.sessionId
        // Mirror catch-up pages are requested with an explicit throughSeq cut.
        if (typeof request?.throughSeq === 'number') {
          if (sessionId === 's-recovered') {
            const recoveredRecords = [
              { type: 'event', event: { type: 'user/message', seq: 10, time: now - 500_000, data: { content: [{ type: 'text', text: '重载时已经结束的一轮' }] } } },
              { type: 'event', event: { type: 'assistant/message', seq: 11, time: now - 500_000, data: { message: { content: [{ type: 'text', text: '日志里恢复的回复' }] } } } },
              { type: 'event', event: { type: 'turn/end', seq: 12, time: now - 500_000, data: { turn: 4, reason: { kind: 'completed' } } } },
            ]
            const filtered = recoveredRecords.filter(record => record.event.seq <= request.throughSeq
              && (request.beforeSeq === undefined || record.event.seq < request.beforeSeq))
            return { ok: true, value: { records: filtered, hasMore: false, cursor: request.throughSeq } }
          }
          let events = sessionLog(sessionId).filter(event => event.seq <= request.throughSeq)
          if (request.beforeSeq !== undefined) events = events.filter(event => event.seq < request.beforeSeq)
          const size = typeof request.maxMessages === 'number' ? request.maxMessages : 500
          const page = events.slice(-size)
          return {
            ok: true,
            value: {
              records: page.map(event => ({ type: 'event', event })),
              hasMore: events.length > page.length,
              cursor: request.throughSeq,
            },
          }
        }
        // A process row opened on demand reads the live log by position.
        if (typeof request?.beforeSeq === 'number') {
          const page = sessionLog(sessionId)
            .filter(event => typeof event.seq === 'number' && event.seq < request.beforeSeq)
            .slice(-120)
          return {
            ok: true,
            value: { records: page.map(event => ({ type: 'event', event })), hasMore: false, cursor: request.beforeSeq - 1 },
          }
        }
        // A turn the panel missed when it reloaded: the log still holds its end.
        if (sessionId === 's-recovered') {
          return {
            ok: true,
            value: {
              records: [
                { type: 'event', event: { type: 'user/message', seq: 10, data: { content: [{ type: 'text', text: '重载时已经结束的一轮' }] } } },
                { type: 'event', event: { type: 'assistant/message', seq: 11, time: now - 500_000, data: { message: { content: [{ type: 'text', text: '日志里恢复的回复' }] } } } },
                { type: 'event', event: { type: 'turn/end', seq: 12, time: now - 500_000, data: { turn: 4, reason: { kind: 'completed' } } } },
              ],
              hasMore: false,
              cursor: 12,
            },
          }
        }
        // The delayed-ending case writes its log after mount; a re-read from
        // the idle guard must see exactly what the Session stored.
        if (sessionId === 's-late') {
          const events = sessionLog(sessionId)
          return {
            ok: true,
            value: {
              records: events.map(event => ({ type: 'event', event })),
              hasMore: false,
              cursor: events.at(-1)?.seq ?? 0,
            },
          }
        }
        const records = [
          { type: 'event', event: { type: 'user/message', seq: 0, data: { content: [{ type: 'text', text: '支付重构：把回调改成分账后再落库' }] } } },
          { type: 'event', event: { type: 'tool/call', seq: 1, data: { name: 'edit', callId: 'c1', arguments: JSON.stringify({ path: '/repo/web-architecture-skeleton/src/pay/callback.ts' }) } } },
          {
            type: 'event',
            event: {
              type: 'tool/result',
              seq: 4,
              time: Date.now(),
              data: {
                turn: 1,
                step: 1,
                message: { role: 'tool', content: [{ type: 'text', text: 'edited' }] },
                meta: {
                  diffs: [{
                    path: '/repo/web-architecture-skeleton/src/pay/callback.ts',
                    oldText: 'return 1',
                    newText: 'return sign(order)',
                  }],
                },
              },
            },
          },
          { type: 'event', event: { type: 'assistant/message', seq: 2, data: { message: { content: [{ type: 'text', text: '回调已拆成分账与落库两步，等我跑完单测。' }] } } } },
          { type: 'event', event: { type: 'user/message', seq: 3, data: { content: [{ type: 'text', text: '单测先跳过，先把幂等补上' }] } } },
        ]
        // Session ids that are not the demo source keep their own history short.
        return { ok: true, value: { records: sessionId === 's1' ? records : [], hasMore: false, cursor: 4 } }
      },
      cancel: async (request) => {
        calls.push(['cancel', request])
        const sessionId = request?.sessionId
        if (typeof sessionId === 'string') {
          const blocked = blockedSessions.has(sessionId)
          const openIndex = openTurns.findIndex(item => item.sessionId === sessionId)
          const open = openIndex >= 0 ? openTurns.splice(openIndex, 1)[0] : undefined
          if (blocked || open !== undefined) {
            const log = sessionLog(sessionId)
            const start = [...log].reverse().find(event => event.type === 'turn/start')
            const turn = open?.turn ?? start?.data?.turn ?? agentTurnOf.get(sessionId) ?? 1
            endTurn(sessionId, turn, open?.text ?? '', 'aborted')
          }
        }
        return { ok: true, value: { accepted: true } }
      },
      selectModel: async (request) => { calls.push(['selectModel', request]); return { ok: true, value: { accepted: true } } },
    },
  },
  remote_commands: {
    list: async (sessionId) => ({
      ok: true,
      value: [
        { name: 'compact', description: 'Compact older conversation history' },
        { name: 'goal', description: 'Set the goal for a long-running task', input: { hint: '[<objective>]', attachments: true } },
        { name: 'permission', description: 'Switch the permission preset', input: { hint: '<preset>' } },
      ],
    }),
    execute: async (sessionId, line) => { calls.push(['execute', sessionId, line]); return { ok: true, value: { kind: 'ok', text: '' } } },
  },
  remote_file_references: {
    list: async (sessionId, query) => {
      calls.push(['fileReferences', sessionId, query])
      const rows = [
        { path: 'docs', kind: 'directory' },
        { path: 'docs/read me.md', kind: 'file' },
        { path: 'src', kind: 'directory' },
        { path: 'src/app.ts', kind: 'file' },
        { path: 'src/pay', kind: 'directory' },
        { path: 'src/pay/callback.ts', kind: 'file' },
        { path: 'README.md', kind: 'file' },
      ]
      const text = String(query ?? '').replaceAll('\\', '/')
      const slash = text.lastIndexOf('/')
      if (slash < 0) {
        const needle = text.toLowerCase()
        const candidates = needle.length === 0
          ? rows.filter(row => !row.path.includes('/'))
          : rows.filter(row => row.path.toLowerCase().includes(needle))
        return { ok: true, value: candidates }
      }
      const directory = text.slice(0, slash + 1)
      const fragment = text.slice(slash + 1).toLowerCase()
      return {
        ok: true,
        value: rows.filter(row => row.path.startsWith(directory)
          && !row.path.slice(directory.length).includes('/')
          && row.path.slice(directory.length).toLowerCase().includes(fragment)),
      }
    },
  },
  remote_skills: {
    list: async () => ({
      ok: true,
      value: { skills: [
        { name: 'dsh-code-review', description: 'Review a pull request', modelInvocable: true },
        { name: 'private-skill', description: 'Only the user may invoke this', modelInvocable: false },
      ] },
    }),
  },
  remote_permissionPresets: {
    catalog: async () => ({
      ok: true,
      value: { defaultPreset: 'default', defaultOptions: [], options: [
        ...['read-only', 'workspace-write', 'danger-full-access', 'auto'].map(value => ({ value })),
        { value: 'default', name: '默认预设' },
        { value: 'accept-edits', name: '自动接受编辑', description: '文件编辑不再逐次确认' },
        { value: 'ask', name: '每次询问', description: '每个工具都要确认' },
      ] },
    }),
  },
  uiWorkspace: {
    openSession(id) { calls.push(['open', id]) },
    /** Path the next picker call returns; null simulates a cancelled dialog. */
    pickDirectory: async () => {
      const picked = nextPickedPath
      nextPickedPath = null
      calls.push(['pickDirectory', picked])
      return picked
    },
  },
  // The shell's optional-injection hook: a scope carrying the named remotes.
  inject(deps, callback) {
    const names = Array.isArray(deps) ? deps : [deps]
    if (names.includes('remote.commands')) ctx.remote.commands = ctx.remote_commands
    if (names.includes('remote.permissionPresets')) ctx.remote.permissionPresets = ctx.remote_permissionPresets
    if (names.includes('remote.fileReferences')) ctx.remote.fileReferences = ctx.remote_file_references
    if (names.includes('remote.skills')) ctx.remote.skills = ctx.remote_skills
    return callback(ctx)
  },
}

// Cordis refuses `ctx.remote.goals` unless the plugin declares `remote.goals`
// in its inject list (the dispatch board keeps goal support optional). Model
// that refusal so the stop path is exercised against the deployed behavior.
Object.defineProperty(ctx.remote, 'goals', {
  configurable: true,
  get() { throw new Error('cannot get property "goals" without inject') },
})

const registrations = new Map()
function interpolate(key, params) {
  if (/^(agent|permission)\./.test(key)) return ctx.locale.zh[key]
  const dict = {
    'cu.parallel': '同时测试的模型数',
    'cu.parallelHint': '仅限制参测模型：同时最多跑几个，其余排队。审计不并发——全部模型跑完后，由同一个审计模型一次审完。',
    'cu.auditHint': '全程只有一个审计模型：所有参测模型跑完后合并完整轨迹，一次批量审完；只审违规或明确作弊尝试，不判对错、不评画技。',
    todoRefineBadge: '细化', todoRefineSwitchedLine: '权限已切换：{from} → {to}',
    todoRefineContinue: '继续细化', todoRefine: '细化',
    todoProposalTitle: '待办 brief 修改提案', todoProposalMeta: '基于 rev {base} · 当前 rev {rev}',
    todoProposalSummary: '整理出一版修改建议：{fields}，共 {count} 项。尚未写入待办。',
    todoProposalShowChanges: '展开对比', todoProposalHideChanges: '收起对比',
    todoProposalBefore: '现在', todoProposalAfter: '改为',
    todoProposalHint: '只有点「确认修改」才会写入；想继续调整，直接在下面回复即可。',
    todoProposalContinue: '继续提意见', todoProposalReject: '这版先不用', todoProposalAccept: '确认修改',
    todoProposalSuperseded: '上一版建议',
    todoProposalSupersededNote: '你已继续补充意见，这版提案已被后续讨论取代——等模型给出新一版再确认。',
    replyProposalHint: '提案还没有写入待办。继续提问或说要改哪里，模型会据此再出一版；满意再确认。',
    replyProposalPlaceholder: '还有哪里要改？直接说，确认前不会写入待办…',
    todoFieldTitle: '标题', todoFieldGoal: '目标', todoFieldContext: '上下文',
    todoFieldProhibitions: '禁止项', todoFieldAcceptance: '验收标准',
    viewArena: 'AI狼人杀',
    locateSession: '在左侧工作区列表中定位',
    panel: '调度台', subtitle: '{workspaces} 个工作区 · {running} 个任务在跑', all: '全部工作区',
    emptyTitle: '还没有派发记录', emptyBody: '在下面输入 # 选会话', composerPlaceholder: '输入 # 选会话',
    noWorkspace: '先选一个工作区', modeNew: '新开', modeContinue: '续接', modeFork: '分叉', handoffOn: '附带交接',
    handoffNone: '新会话，不带交接', send: '派发', settings: '设置', report: '回复', openSession: '打开会话',
    continueFrom: '继续', remove: '删除', stop: '停止', retry: '重试', reuseSetup: '据此新开',
    resumeTag: '续跑第 {n} 轮', quoteAdd: '引用文本', quoteRemove: '移除引用',
    retryAttachmentsLost: '这条派发没进到会话，重发只带文字；附件需要重新贴上',
    cardSetup: '会话配置',
    cardSetupFailed: '配置没生效：{message}',
    reuseSetupHint: '把这张卡片的配置带进下面的对话框，并把它的会话设为交接来源',
    forkFrom: '分叉', confirmCancel: '取消', forkConfirmFork: '确认分叉', forkConfirmNew: '交接并新开',
    forkConfirmAsk: '从「{title}」分叉出新会话？', forkConfirmContext: '该会话上下文已 {percent}%',
    forkConfirmAdvice: '建议交接并新开（分叉会继承整段历史）',
    running: '运行中', queued: '排队中', done: '已完成', failed: '失败', stopped: '已停止', needsInput: '需要你确认',
    syncing: '同步中', statusUnknown: '状态未知', settlingTurns: '收尾同步中',
    runningSyncing: '运行中 · 正在同步轮次…', historyIncomplete: '历史记录不完整，部分轮次未能取回',
    livePreview: '实时预览', livePreviewReasoning: '思考', livePreviewText: '输出',
    livePreviewCollapse: '收起实时预览', livePreviewExpand: '展开实时预览',
    syncInterrupted: '同步中断，最后同步于 {time}', sessionUnavailable: '会话不可用',
    promptUnconfirmed: '发送结果未确认：{message}；已核对会话队列与日志，确认未送达，请重试',
    sessionContinuesNote: '本轮报错，但这个会话仍在继续跑（这一轮不是这张卡派发的）；等它空闲后卡片再落定。',
    fileBlocked: '任务还没结束：等它跑完，或先点「停止本轮」再收纳',
    fileJobsTitle: '后台线程还在运行',
    fileJobsSubtitle: '「{title}」还有 {n} 个在跑',
    fileJobsBody: '直接收纳后这些后台线程仍会继续跑，退出 DSH 时还会提示有任务在执行。先停掉它们，再把任务卡收进文件夹？',
    fileJobsNote: '停止后台线程会结束它们对应的进程；任务已有的结果不受影响。',
    fileJobsStopAndFile: '停止并收纳',
    fileJobsStopping: '正在停止…',
    fileJobsStillLive: '还有 {n} 个后台线程没有退出，请重试，或先打开会话手动停止。',
    fileJobsCheckFailed: '检查后台线程失败：{message}。任务没有收纳，请重试。',
    fileJobsStopFailed: '停止后台线程失败：{message}。任务没有收纳。',
    mentionHint: '↑↓ 选择', mentionEmpty: '没有匹配的会话或工作区', timeJustNow: '刚刚', ctxLabel: '上下文',
    expand: '展开', collapse: '收起', close: '关闭', refreshTitle: '刷新会话列表', settingsHint: '设置只保存在本机',
    qqRelay: 'QQ 小秘书接管', qqRelayOn: '已接管', qqRelayOff: '走本地', qqRelaySaving: '切换中…',
    qqRelayToggle: '切换 QQ 小秘书接管', qqRelayHint: '总开关：提权申请和提问都交给 QQ 小秘书，或都交给本地界面。',
    qqRelayFailed: '切换失败，开关保持原状态。',
    settingsDefaultMode: '新任务默认', settingsThreshold: '建议新开阈值', settingsMaxHandoff: '交接最大字符数',
    settingsReset: '恢复默认',
    settingsOpeners: '文件打开方式', settingsOpenersHint: '回复与改动列表点开时按这里走',
    openKindDefault: '默认', openKindWeb: '网页', openKindMarkdown: 'Markdown', openKindImage: '图片',
    openKindVideo: '视频', openKindCode: '代码', openKindOther: '其他',
    openTargetPreview: '调度台预览', openTargetDefault: '系统默认应用', openTargetApp: '指定应用',
    openTargetReveal: '在文件管理器中显示', openPickApp: '选择应用…',
    openPickNeedFile: '先点开一个这类文件', openPickNone: '没有关联应用', openAppDefault: '系统默认',
    openAppListFailed: '读不到应用列表', openFallbackApp: '没找到「{name}」',
    openDesktopOnly: '这一步只在桌面端可用', openFailed: '打开失败：{message}',
    dispatchRunning: '运行中', runningHint: '已派发，等待结果', autoSession: '自动（最近会话）',
    mentionSessions: '会话', mentionWorkspaces: '工作区',
    mentionFiles: '文件', mentionCommands: '命令', mentionSkills: '技能',
    mentionNoFiles: '没有匹配的文件', mentionNoCommands: '没有匹配的命令或技能',
    mentionNoWorkspace: '先选工作区', mentionLoading: '加载中…', mentionSkillUserOnly: '仅用户',
    commandModelHint: '选择模型', commandFileHint: '添加附件',
    commandAttachmentsUnsupported: '该命令不接受附件', commandNeedsWorkspace: '先选工作区',
    commandUnavailable: '当前部署没有可用的命令服务', commandFailed: '命令执行失败：{message}',
    commandDone: '命令已执行', modelUnavailable: '当前部署没有可用的模型目录', workspaceSessions: '{n} 个会话',
    targetAuto: '自动 · {title}', targetAutoEmpty: '自动（没有可续接的会话）', targetPick: '选择要续接的会话',
    targetSearch: '搜索会话标题', targetSearchEmpty: '没有匹配的会话', targetCount: '共 {n} 个可续接会话',
    targetHidden: '另有 {n} 个空会话已隐藏', targetMatched: '命中 {n} / {total} 个',
    targetMore: '加载更多（还有 {n} 个）', targetSearchClear: '清空搜索',
    stopTurn: '停止本轮', stopTurnHint: '中断当前回合', stopTurnFailed: '停止本轮失败：{message}。可以再点一次重试', fileBlocked: '任务还没结束：等它跑完，或先点「停止本轮」再收纳',
    backToBoard: '返回调度台',
    clearWorkspace: '移除工作区', clearSession: '移除会话', handoffClear: '移除交接',
    returnFailed: '回到调度台失败：{message}', returnUnavailable: '没有布局服务',
    handoffSearch: '搜索会话标题', handoffCount: '共 {n} 个可交接会话', handoffMatched: '命中 {n} / {total} 个',
    handoffSearchEmpty: '没有匹配的会话', fileAway: '收纳', fileAwayHint: '收进「{title}」的文件夹',
    targetHintContinue: '将在「{title}」（{time}）里继续', targetHintFork: '将从「{title}」分叉出新会话',
    needsApproval: '需要授权', approvalTitle: '工具「{tool}」请求授权',
    allowOnce: '允许一次', reject: '拒绝', needsAnswer: '需要你回答', answerSubmit: '提交回答',
    answerOpen: '在会话里作答', pendingWaiting: '会话停在你的输入上',
    pendingCountdown: '剩余 {time}', headerPending: '{n} 个待确认', railPending: '{n} 待确认',
    jobsBadge: '后台任务', jobsTitle: '后台任务：{running} 个在跑 · {done} 个已结束', jobsPanelTitle: '后台任务（{n}）',
    jobsRunning: '运行中', jobsStopping: '停止中', jobsDone: '已完成', jobsKilled: '已停止', jobsFailed: '失败',
    jobsStop: '停止', jobsStopAll: '全部停止', jobsStopAllHint: '停掉所有后台任务', jobsStopFailed: '停止失败：{message}',
    jobsExpandOutput: '查看输出', jobsCollapseOutput: '收起输出', jobsNoOutput: '（还没有输出）', jobsElapsed: '已运行 {time}',
    filePreviewLoading: '正在读取文件…', filePreviewFailed: '打不开这个文件：{message}', filePreviewMore: '加载更多',
    filePreviewContent: '内容', filePreviewDiff: '本轮改动', filePreviewNoDiff: '这一轮没有记录到这个文件的改动',
    filePreviewListTitle: '本轮改动 {n} 个文件', filePreviewChangeNav: '改动位置',
    filePreviewChangePrev: '上一处改动', filePreviewChangeNext: '下一处改动',
    turnChangesTitle: '本轮改动 {n} 个文件', turnChangesTally: '+{added} −{deleted}',
    viewFindPlaceholder: '在文件里查找', viewFindNone: '无结果', viewFindPrev: '上一处',
    viewFindNext: '下一处', viewFindClose: '关闭查找',
    filePreviewBinary: '二进制文件，不能预览', filePreviewTooLarge: '文件太大', filePreviewLines: '{n} 行',
    filePreviewClose: '关闭预览',
    filePreviewUnknownWindow: '日志窗口没覆盖到这一轮', filePreviewDiffFailed: '读取本轮改动失败',
    filePreviewDiffHint: '可以切到「内容」看当前文件', filePreviewDiffN: '本轮改动 {n}',
    filePreviewTried: '已尝试：{paths}', filePreviewWorkspace: '会话工作区：{cwd}',
    noTarget: '没有可续接的会话', runningCount: '{n} 个在跑', timeMinutes: '{n} 分钟前', timeHours: '{n} 小时前', timeDays: '{n} 天前',
    stepPrev: '上一题', stepNext: '下一题', stepProgress: '{index} / {total}', answerCustom: '输入你的答案',
    pendingElsewhere: '这个会话的确认在「{title}」卡片上', attachmentsLabel: '{n} 个附件',
    noOutput: '（本轮完成，没有文本输出）', turnNo: '第 {n} 轮', turnRail: '轮次导航', turnRailJump: '跳到第 {n} 轮',
    expandTurns: '展开全部 {n} 轮',
    collapseTurns: '收起较早的 {n} 轮', turnsTrimmed: '更早的 {n} 轮未保留',
    turnQueuedHint: '已排队，等当前回合结束', queueTitle: '排队 {n} 条', queueHint: '等当前回合结束',
    sessionContinuesNote: '本轮报错，但这个会话仍在继续跑（这一轮不是这张卡派发的）；等它空闲后卡片再落定。',
    retryWhileRunning: '会话还在跑，重试会排在它后面；等它停下再重试。',
  steerAction: '插话', steering: '插话中…', steerTag: '插话', steerHint: '插进正在跑的这一轮',
  steerUnavailable: '这一轮已经结束了，插话没送出去，仍排在队列里', steerGone: '这条排队已经不在队列里了', cancelQueued: '取消排队', turnStopped: '（本轮已停止）',
    queueLost: '排队未执行（会话已不在运行）', turnFailed: '本轮出错', queuedHint: '正在创建会话…',
    trackingLost: '面板重载后没追上这一轮的收尾；会话已空闲，结果请打开会话查看',
    processToolBash: '运行命令', processToolRead: '读取', processToolEdit: '编辑', processToolSkill: '加载技能',
    processToolTodo: '更新任务清单', processToolPatch: '应用补丁', processToolGeneric: '工具调用',
    processTodoProgress: '{done}/{total} 已完成', processTodoAdded: '新增 {n}', processTodoUpdated: '更新 {n}',
    processTodoRemoved: '移除 {n}', processThink: '思考', processContext: '上下文注入',
    processDetailLoading: '正在读取详情…', processDetailFailed: '详情不可用（会话日志里找不到这一步）',
    processDetailTruncated: '内容过长，已截断', processDetailCommand: '命令参数', processDetailInput: '输入',
    processDetailOutput: '输出', processDetailPath: '路径', processDetailUrl: 'URL', processDetailQuery: '查询',
    attachAdd: '附加', attachRemove: '移除附件', attachHint: '可粘贴截图、拖入文件',
    attachTooLarge: '「{name}」有 {size}，超过单张上限 {limit}',
    attachFailed: '读取附件失败：{message}', reply: '发送', replyPlaceholder: '回复这条任务',
    needsInputHint: '会话在等你处理，点「打开会话」',
    liveWaiting: '等你回答 · 已等 {elapsed}', pendingContext: '上文',
    mdCopy: '复制', mdCopied: '复制成功', mdCode: '代码块', mdWrap: '自动换行', mdUnwrap: '取消自动换行', mdFootnotes: '脚注',
    workspacesZone: '工作区', workspacePickHint: '点卡片筛选 · 左侧 icon 设派发目标', filedZone: '已收纳',
    wsTargetSet: '设为派发目标', wsTargetClear: '清除派发目标',
    workspaceFilterEmptyTitle: '选择工作区查看任务',
    workspaceFilterEmptyBody: '点上方的工作区卡片，筛选要查看的任务',
    workspaceTagNeedsInput: '需要确认', workspaceTagRunning: '运行中', workspaceTagFailed: '异常',
    workspaceTagDone: '已完成', workspaceTagStopped: '已停止', workspaceTagEmpty: '还没有未收纳任务',
    workspaceTagIdle: '无任务',
    wsGitClean: '干净', wsGitChanges: '{n} 改动', wsGitCleanTitle: '没有未提交改动',
    wsGitChangesTitle: '未提交改动 {n} 个文件', wsGitDetached: '游离 HEAD', wsGitNoCommit: '暂无提交',
    wsGitNotRepo: '非 git 目录', wsGitNotRepoTitle: '这个工作区的主目录不是 git 仓库',
    wsGitMissing: '目录不可用', wsGitMissingTitle: '这个工作区的主目录不存在或不可读',
    wsGitBranchTitle: '当前分支', wsGitCommitTitle: '最近一次提交',
    wsOrderTitle: '全部 workspace', wsOrderHint: '拖动左侧手柄调整顺序',
    wsOrderManualHint: '手动排序中 · 拖动可继续调整', wsOrderManual: '手动排序',
    wsOrderReset: '恢复默认排序', wsOrderResetHint: '按最近使用与使用频率自动排序', wsOrderDrag: '拖动排序',
    wsFilterAll: '全选', wsFilterClear: '清空', wsFilterPanel: '按状态筛选工作区',
    wsFilterPanelHint: '按状态分块选择要查看任务的工作区',
    filedHint: '完成的任务点「收纳」后归到这里', folderCount: '{n} 个任务',
    folderSummary: '{n} 个任务 · 命中 {matched} 个', folderSearch: '按当时的提示词搜索',
    folderSearchEmpty: '没有匹配的已收纳任务', pagePrev: '上一页', pageNext: '下一页',
    pageOf: '第 {page} / {total} 页', fileAway: '收纳', fileAwayHint: '收进「{title}」的文件夹',
    filedTag: '已收纳', tasksZone: '任务', tasksCount: '{n} 个任务',
    collapseAll: '收起全部', collapseAllHint: '收起所有任务卡的回复',
    expandAll: '展开全部', expandAllHint: '展开所有任务卡的回复',
    layoutList: '卡片列表', layoutGrid: '小卡片', layoutToggleHint: '切换任务卡的布局',
    feedOrderHint: '拖动手柄可以把卡片排到别的位置', previewOpen: '全屏预览',
    handoffChip: '交接 ·「{title}」', handoffPick: '选择交接',
    handoffSources: '可交接的会话', handoffEmpty: '还没有可交接的会话',
    handoffEmptySession: '这个会话里还没有可交接的内容',
    handoffMenuHint: '选一个会话，把它的进展带进这个新会话', handoffMeta: '{workspace} · {time}',
    handoffGenerating: '正在整理交接', handoffGeneratingHint: '读取「{title}」的记录',
    handoffFailed: '交接生成失败', handoffFailedHint: '{message}', handoffRetry: '重试',
    handoffPreview: '预览', handoffPreviewTitle: '交接预览 ·「{title}」',
    handoffPreviewHint: '这段内容会放在新会话最前面，后面接你写的任务；可以直接改。',
    handoffPreviewReset: '按源会话重新生成', handoffNeedReady: '交接还没准备好，不能发送',
    emptyFiledTitle: '任务都收纳好了', emptyFiledBody: '已收纳的任务在上面的工作区文件夹里',
    draftFindPlaceholder: '在草稿里查找…', draftFindNone: '无结果',
    draftFindPrev: '上一处', draftFindNext: '下一处', draftFindClose: '关闭查找',
  }
  const template = dict[key] ?? key
  return template.replace(/\{(\w+)\}/g, (_m, name) => String(params?.[name] ?? `{${name}}`))
}

// 25 filed tasks in a third workspace: the folder pages 20 at a time.
const seeded = Array.from({ length: 25 }, (_, index) => {
  const stamp = now - 7 * 86_400_000 + index
  const label = String(index + 1).padStart(2, '0')
  return {
    id: `seed-${label}`,
    workspaceId: 'w3',
    workspaceTitle: '批量工作区',
    title: `批量任务 ${label}`,
    task: `批量任务 ${label}：处理第 ${index + 1} 批数据`,
    mode: 'new',
    status: 'done',
    sessionId: `seed-session-${index + 1}`,
    createdAt: stamp,
    updatedAt: stamp,
    endedAt: stamp,
    filed: true,
    filedAt: stamp,
    report: `结论：完成\n改动：第 ${index + 1} 批`,
  }
})
window.localStorage.setItem('dsh.dispatch-board.v1', JSON.stringify({
  v: 1,
  threads: seeded,
  settings: {},
  ui: { workspaceCollapsed: false, selectedWorkspaceId: null, view: 'dispatch' },
}))

// -- Host ledger stand-in ----------------------------------------------------
// The panel persists through the Host's sqlite-backed domain now, so this
// double answers the same routes in memory. It also lets the one-shot legacy
// import run for real, which is what the old-ledger cases below exercise.
const initialWorkspaceGit = () => ({
  w1: {
    state: 'git', branch: 'feat/work-plate', detached: false, changes: 3,
    commit: { hash: 'a1b2c3d', subject: '补齐工作区工位牌', committedAt: Date.now() - 2 * 60 * 60 * 1000 },
  },
  w2: { state: 'non-git' },
  w3: { state: 'missing' },
})
const boardHost = {
  rev: 0,
  importedAt: null,
  threads: new Map(),
  turns: new Map(),
  global: { rev: 0 },
  /** Attached directories per workspace main path; the panel reads this through `/roots`. */
  roots: {},
  /** Read-only git summaries the panel reads through `/workspace-git`. */
  workspaceGit: initialWorkspaceGit(),
  /** One entry per `/workspace-git` read: whether it asked the Host to skip its cache. */
  workspaceGitReads: [],
  /** Full ledger snapshots read through `/state`; polls must not keep loading them. */
  stateReads: 0,
  /** Durable todo records and their implementation runs. */
  todos: [],
  todoRuns: [],
  todoSchedules: [],
  todoRefinements: [],
  todoProposals: [],
  /** Live background jobs per Session, served by the Host `/jobs` route. */
  jobs: {},
  /** [sessionId, jobId] pairs the archive confirmation asked the Host to kill. */
  jobKills: [],
  autoAvailable: true,
  arena: { games: [], events: new Map(), activeGameId: null, lastNew: null, lessons: [], ratings: [] },
  qqRelay: { available: false, enabled: true, failNext: false, posts: [] },
}
const hostThreads = () => [...boardHost.threads.values()]
const hostTurns = () => [...boardHost.turns.values()]
const hostGlobal = () => boardHost.global
const hostTerminalTurn = new Set(['done', 'failed', 'stopped'])
function mergeHostTurn(existing, incoming) {
  if (!existing) return { ...incoming }
  const healDone = incoming.status === 'done' && existing.status !== 'done'
    && typeof incoming.report === 'string' && incoming.report.length > 0
  if (hostTerminalTurn.has(existing.status) && !healDone) {
    const merged = { ...existing }
    for (const [key, value] of Object.entries(incoming)) {
      if (value === undefined) continue
      if (['status', 'report', 'error', 'endedAt', 'endReason', 'sessionContinues', 'stopRequestedAt'].includes(key)) continue
      if (key === 'steers') {
        const lines = Array.isArray(existing.steers) ? existing.steers.map(line => ({ ...line })) : []
        for (const line of Array.isArray(value) ? value : []) {
          if (!lines.some(prior => (typeof line.seq === 'number' && prior.seq === line.seq)
            || (prior.text === line.text && prior.at === line.at))) lines.push({ ...line })
        }
        merged.steers = lines
      } else if (key === 'changes') {
        if (existing.changes === undefined && value !== null) merged.changes = value
      } else if (key === 'attachments') {
        if ((!Array.isArray(existing.attachments) || existing.attachments.length === 0) && Array.isArray(value)) merged.attachments = value
      } else if (key === 'order') {
        if (typeof value === 'number') merged.order = value
      } else if (merged[key] === undefined) merged[key] = value
    }
    return merged
  }
  const merged = { ...existing, ...incoming }
  if (incoming.steers !== undefined || existing.steers !== undefined) {
    const lines = Array.isArray(existing.steers) ? existing.steers.map(line => ({ ...line })) : []
    for (const line of Array.isArray(incoming.steers) ? incoming.steers : []) {
      if (!lines.some(prior => (typeof line.seq === 'number' && prior.seq === line.seq)
        || (prior.text === line.text && prior.at === line.at))) lines.push({ ...line })
    }
    merged.steers = lines
  }
  if (incoming.changes === undefined && existing.changes !== undefined) merged.changes = existing.changes
  if (incoming.attachments === undefined && existing.attachments !== undefined) merged.attachments = existing.attachments
  for (const key of ['requestId', 'agentTurn', 'promptSeq', 'goalId', 'goalRevision', 'goalRound', 'origin', 'sourceKind']) {
    if ((merged[key] === undefined || merged[key] === null) && existing[key] !== undefined) merged[key] = existing[key]
  }
  if (existing.status === 'needs-input' && incoming.status === 'running') merged.status = 'needs-input'
  if ((existing.status === 'running' || existing.status === 'needs-input') && incoming.status === 'queued') merged.status = existing.status
  return merged
}
function mergeHostThread(existing, incoming, addedTurn) {
  if (!existing) {
    const { turns: _turns, ...rest } = incoming
    return { ...rest }
  }
  const merged = { ...existing }
  for (const [key, value] of Object.entries(incoming)) {
    if (value === undefined) continue
    if (['id', 'updatedAt', 'filed', 'filedAt', 'turns'].includes(key)) continue
    merged[key] = value
  }
  merged.id = existing.id
  if (typeof incoming.updatedAt === 'number') merged.updatedAt = Math.max(existing.updatedAt ?? 0, incoming.updatedAt)
  if (addedTurn && incoming.filed !== true) {
    delete merged.filed
    delete merged.filedAt
  } else if (incoming.filed === true) {
    merged.filed = true
    if (incoming.filedAt !== undefined) merged.filedAt = incoming.filedAt
  } else if (incoming.filed === false) {
    delete merged.filed
    delete merged.filedAt
  }
  return merged
}
let todoSeq = 0
let runSeq = 0
let refineSeq = 0
let proposalSeq = 0
function resetBoardHost() {
  boardHost.rev = 0
  boardHost.importedAt = null
  boardHost.threads.clear()
  boardHost.turns.clear()
  boardHost.todos.length = 0
  boardHost.todoRuns.length = 0
  boardHost.todoSchedules.length = 0
  boardHost.todoRefinements.length = 0
  boardHost.todoProposals.length = 0
  boardHost.jobs = {}
  boardHost.jobKills.length = 0
  boardHost.autoAvailable = true
  boardHost.arena.games.length = 0
  boardHost.arena.events.clear()
  boardHost.arena.activeGameId = null
  boardHost.arena.lastNew = null
  boardHost.arena.lessons.length = 0
  boardHost.arena.ratings.length = 0
  boardHost.workspaceGit = initialWorkspaceGit()
  boardHost.workspaceGitReads.length = 0
  boardHost.stateReads = 0
  boardHost.global = { rev: 0 }
  boardHost.afterAtomic = null
  boardHost.conflicts = 0
}
const boardHostState = () => ({
  ok: true,
  api: 1,
  global: boardHost.global,
  threads: hostThreads(),
  turns: hostTurns(),
})
const boardHostReply = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
})
const checkupHost = { config: { rev: 0, defaultParallel: 3, attemptBudgetMs: 600000, selectedModels: [], selectedQuestionIds: ['builtin-pelican'], auditModel: null } }
const ovmemHost = { connections: [], activeRun: null }
const boardFetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, window.document.baseURI)
  if (url.pathname === '/api/qq-interactions/state') {
    const relay = boardHost.qqRelay
    if (!relay.available) return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not-found' }) }
    if (String(init.method ?? 'GET').toUpperCase() === 'GET') {
      return boardHostReply({ ok: true, enabled: relay.enabled })
    }
    const next = JSON.parse(init.body).enabled
    relay.posts.push(next)
    if (relay.failNext) return boardHostReply({ ok: false, error: 'config-write-failed' }, 500)
    relay.enabled = next
    return boardHostReply({ ok: true, enabled: next })
  }
  const prefix = '/api/dispatch-board/'
  if (!url.pathname.startsWith(prefix)) throw new Error(`unexpected fetch ${url.pathname}`)
  const route = url.pathname.slice(prefix.length)
  const method = String(init.method ?? 'GET').toUpperCase()
  const body = typeof init.body === 'string' && init.body.length > 0 ? JSON.parse(init.body) : undefined
  if (route === 'checkup') {
    if (method === 'GET') return boardHostReply({ ok: true, config: checkupHost.config, questions: [], runs: [], runCount: 0, activeRunId: null, runtime: { llm: false, attachments: false, sandbox: { available: false, docker: false, image: false, detail: 'smoke fixture' } }, versions: { snapshot: 1, rules: 'checkup-rules-v1', toolSchema: 'checkup-tools-v1', presets: 'presets-v1', sandboxImage: 'dsh-checkup-sandbox:1.0.2' }, limits: { defaultParallel: 3, maxParallel: 8, maxModels: 16, defaultBudgetMs: 600000, minBudgetMs: 60000, maxBudgetMs: 3600000, commandTimeoutMs: 30000, outputLimitBytes: 49152, maxRounds: 28 } })
    if (method === 'POST' && body?.op === 'save-config') { checkupHost.config = { ...checkupHost.config, ...body.patch, rev: checkupHost.config.rev + 1 }; return boardHostReply({ ok: true, config: checkupHost.config }) }
    return boardHostReply({ ok: false, error: 'unsupported' }, 400)
  }
  if (route === 'ovmem') {
    if (method === 'GET') {
      return boardHostReply({
        ok: true, api: 1, connections: ovmemHost.connections, connection: null, settings: null,
        runs: [], findings: [], proposals: [], snapshots: [], tombstones: [], changes: [], golden: [], evalRuns: [],
        items: { total: 0, offset: 0, limit: 100, items: [] }, activeRun: ovmemHost.activeRun, latestRun: null, suppressions: {},
      })
    }
    return boardHostReply({ ok: false, error: 'unsupported', detail: 'smoke only opens the empty ovmem view' }, 400)
  }
  if (route === 'jobs') {
    if (method === 'GET') {
      const rows = boardHost.jobs[url.searchParams.get('sessionId')] ?? []
      return boardHostReply({
        ok: true, api: 1, available: true,
        live: rows.filter(job => job.status === 'running' || job.status === 'stopping'),
      })
    }
    if (method === 'POST' && body?.op === 'kill-live') {
      const rows = boardHost.jobs[body.sessionId] ?? []
      for (const job of rows) {
        if (job.status !== 'running' && job.status !== 'stopping') continue
        boardHost.jobKills.push([body.sessionId, job.id])
        job.status = job.stuck === true ? 'stopping' : 'killed'
      }
      return boardHostReply({
        ok: true, api: 1, available: true,
        live: rows.filter(job => job.status === 'running' || job.status === 'stopping'),
      })
    }
    return boardHostReply({ ok: false, error: 'bad-op' }, 400)
  }
  if (route === 'health') return boardHostReply({ ok: true, api: 1 })
  if (route === 'roots' && method === 'GET') {
    return boardHostReply({ ok: true, api: 1, supported: true, roots: boardHost.roots })
  }
  if (route === 'roots' && method === 'POST') {
    boardHost.roots[body.path] = body.roots
    return boardHostReply({ ok: true, api: 1, supported: true, roots: boardHost.roots })
  }
  if (route === 'workspace-git' && method === 'GET') {
    boardHost.workspaceGitReads.push(url.searchParams.get('fresh') === '1')
    return boardHostReply({ ok: true, api: 1, workspaces: boardHost.workspaceGit })
  }
  if (route === 'state' || route === 'export') {
    boardHost.stateReads += 1
    return boardHostReply(boardHostState())
  }
  if (route === 'import' && method === 'POST') {
    if (boardHost.importedAt) return boardHostReply({ ok: false, error: 'already-imported' }, 409)
    for (const thread of body.threads) boardHost.threads.set(thread.id, thread)
    for (const turn of body.turns) boardHost.turns.set(`${turn.threadId}_${turn.id}`, turn)
    boardHost.rev = 1
    boardHost.importedAt = Date.now()
    boardHost.global = {
      ...(body.global ?? {}),
      rev: 1,
      importedAt: boardHost.importedAt,
      importedCounts: { threads: body.threads.length, turns: body.turns.length },
    }
    return boardHostReply({ ok: true, api: 1, rev: 1, counts: boardHost.global.importedCounts })
  }
  if (route === 'turns/append' && method === 'POST') {
    const rows = Array.isArray(body.turns) ? body.turns : body.turn ? [body.turn] : []
    if (rows.length === 0) return boardHostReply({ ok: false, error: 'bad-turns' }, 400)
    const threadId = rows[0].threadId
    if (rows.some(row => row.threadId !== threadId)) return boardHostReply({ ok: false, error: 'mixed-threads' }, 400)
    const existingRows = hostTurns().filter(row => row.threadId === threadId)
    let changed = false
    let addedTurn = false
    const savedTurns = []
    for (const raw of rows) {
      const incoming = { ...raw, threadId }
      let match = existingRows.find(row => row.id === incoming.id)
        ?? existingRows.find(row => incoming.requestId !== undefined && row.requestId === incoming.requestId)
        ?? existingRows.find(row => typeof incoming.agentTurn === 'number' && row.agentTurn === incoming.agentTurn)
      if (match) {
        const merged = mergeHostTurn(match, incoming)
        merged.id = match.id
        merged.threadId = threadId
        if (JSON.stringify(merged) !== JSON.stringify(match)) {
          boardHost.turns.set(`${threadId}_${merged.id}`, merged)
          const index = existingRows.findIndex(row => row.id === match.id)
          if (index >= 0) existingRows[index] = merged
          changed = true
        }
        savedTurns.push(merged)
      } else {
        const created = { ...incoming }
        if (typeof created.order !== 'number') created.order = existingRows.length
        boardHost.turns.set(`${threadId}_${created.id}`, created)
        existingRows.push(created)
        savedTurns.push(created)
        changed = true
        addedTurn = true
      }
    }
    let savedThread = boardHost.threads.get(threadId)
    if (body.thread) {
      const incomingThread = { ...body.thread, id: threadId }
      savedThread = mergeHostThread(savedThread, incomingThread, addedTurn)
      if (JSON.stringify(savedThread) !== JSON.stringify(boardHost.threads.get(threadId))) {
        boardHost.threads.set(threadId, savedThread)
        changed = true
      }
    }
    if (changed) {
      boardHost.rev += 1
      boardHost.global = { ...boardHost.global, rev: boardHost.rev }
    }
    const committed = boardHost.rev
    if (boardHost.afterAtomic) {
      const hook = boardHost.afterAtomic
      boardHost.afterAtomic = null
      hook()
    }
    return boardHostReply({ ok: true, api: 1, rev: committed, changed, turns: savedTurns, thread: savedThread })
  }
  if (route === 'write' && method === 'POST') {
    if (typeof body.baseRev === 'number' && body.baseRev !== boardHost.rev) {
      boardHost.conflicts += 1
      return boardHostReply({ ok: false, error: 'rev-conflict', rev: boardHost.rev }, 409)
    }
    for (const op of body.ops ?? []) {
      const table = op.table === 'threads' ? boardHost.threads : op.table === 'turns' ? boardHost.turns : null
      if (table === null) continue
      if (op.del === true) table.delete(op.key)
      else table.set(op.key, op.value)
    }
    if (body.global) {
      boardHost.global.settings = body.global.settings
      boardHost.global.ui = body.global.ui
    }
    boardHost.rev += 1
    boardHost.global = { ...boardHost.global, rev: boardHost.rev }
    return boardHostReply({ ok: true, api: 1, rev: boardHost.rev })
  }
  const todoText = value => (typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined)
  if (route === 'todos' && method === 'GET') {
    return boardHostReply({
      ok: true, api: 1,
      todos: boardHost.todos.map(todo => JSON.parse(JSON.stringify(todo))),
      runs: boardHost.todoRuns.map(run => JSON.parse(JSON.stringify(run))),
      schedules: boardHost.todoSchedules.map(schedule => JSON.parse(JSON.stringify(schedule))),
      refinements: boardHost.todoRefinements.map(item => JSON.parse(JSON.stringify(item))),
      proposals: boardHost.todoProposals.map(item => JSON.parse(JSON.stringify(item))),
      auto: { available: boardHost.autoAvailable },
    })
  }
  if (route === 'todos' && method === 'POST') {
    if (body?.op === 'add') {
      const goal = todoText(body.goal)
      if (!goal) return boardHostReply({ ok: false, error: 'bad-field', detail: 'goal is required' }, 400)
      const now = Date.now()
      const inputPolicy = body.policy ?? {}
      const todo = {
        v: 1,
        id: `todo-${++todoSeq}`,
        title: todoText(body.title) ?? goal.split('\n')[0].slice(0, 72),
        goal,
        source: { kind: 'manual' },
        createdAt: now,
        updatedAt: now,
        rerunnable: body.rerunnable === true,
        stage: 'open',
        policy: {
          model: typeof inputPolicy.model === 'string' ? inputPolicy.model : '',
          effort: typeof inputPolicy.effort === 'string' ? inputPolicy.effort : '',
          permission: typeof inputPolicy.permission === 'string' ? inputPolicy.permission : '',
          agentPreset: typeof inputPolicy.agentPreset === 'string' ? inputPolicy.agentPreset : '',
          retry: { max: Number.isInteger(inputPolicy.retry?.max) ? inputPolicy.retry.max : 0 },
          timeoutMs: Number.isInteger(inputPolicy.timeoutMs) ? inputPolicy.timeoutMs : 3_600_000,
          unattended: { allowHighPermission: inputPolicy.unattended?.allowHighPermission === true },
          report: { enabled: true, templateId: 'builtin:standard', ...(inputPolicy.report ?? {}) },
        },
        ...(todoText(body.context) ? { context: todoText(body.context) } : {}),
        ...(todoText(body.prohibitions) ? { prohibitions: todoText(body.prohibitions) } : {}),
        ...(todoText(body.acceptance) ? { acceptance: todoText(body.acceptance) } : {}),
        ...(todoText(body.workspaceId) ? { workspaceId: body.workspaceId.trim() } : {}),
        ...(todoText(body.workspacePath) ? { workspacePath: body.workspacePath.trim() } : {}),
        ...(typeof body.dueAt === 'number' ? { dueAt: body.dueAt } : {}),
        rev: 1,
      }
      boardHost.todos.unshift(todo)
      return boardHostReply({ ok: true, api: 1, todo })
    }
    if (body?.op === 'update') {
      const todo = boardHost.todos.find(item => item.id === body.id)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      const patch = body.patch ?? {}
      for (const key of ['title', 'goal', 'context', 'prohibitions', 'acceptance', 'workspaceId', 'workspacePath', 'dueAt']) {
        if (!Object.hasOwn(patch, key)) continue
        if (patch[key] === null || patch[key] === '') delete todo[key]
        else todo[key] = typeof patch[key] === 'string' ? patch[key].trim() : patch[key]
      }
      if (Object.hasOwn(patch, 'rerunnable')) todo.rerunnable = patch.rerunnable === true
      if (Object.hasOwn(patch, 'policy')) {
        const inputPolicy = patch.policy ?? {}
        todo.policy = {
          ...todo.policy,
          ...['model', 'effort', 'permission', 'agentPreset'].reduce((acc, key) => {
            if (typeof inputPolicy[key] === 'string') acc[key] = inputPolicy[key]
            return acc
          }, {}),
          ...(inputPolicy.retry !== undefined ? { retry: { max: inputPolicy.retry?.max ?? 0 } } : {}),
          ...(Number.isInteger(inputPolicy.timeoutMs) ? { timeoutMs: inputPolicy.timeoutMs } : {}),
          ...(inputPolicy.unattended !== undefined ? { unattended: { allowHighPermission: inputPolicy.unattended?.allowHighPermission === true } } : {}),
          report: { ...todo.policy.report, ...(inputPolicy.report ?? {}) },
        }
      }
      if (Object.hasOwn(patch, 'goal') && !Object.hasOwn(patch, 'title')) {
        todo.title = todoText(patch.title) ?? todo.goal.split('\n')[0].slice(0, 72)
      }
      todo.updatedAt = Date.now()
      todo.rev = (todo.rev ?? 0) + 1
      return boardHostReply({ ok: true, api: 1, todo })
    }
    if (body?.op === 'stage') {
      const todo = boardHost.todos.find(item => item.id === body.id)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      const active = boardHost.todoRuns.some(run => run.todoId === todo.id && ['queued', 'running', 'needs-input'].includes(run.status))
      if (body.stage !== 'open' && active) return boardHostReply({ ok: false, error: 'active-run' }, 409)
      todo.stage = body.stage
      todo.updatedAt = Date.now()
      todo.rev = (todo.rev ?? 0) + 1
      if (body.stage !== 'open') {
        const schedule = boardHost.todoSchedules.find(item => item.todoId === todo.id)
        if (schedule?.state === 'armed') { schedule.state = 'cancelled'; schedule.updatedAt = Date.now() }
        for (const run of boardHost.todoRuns) if (run.todoId === todo.id) delete run.nextRetryAt
      }
      return boardHostReply({ ok: true, api: 1, todo })
    }
    if (body?.op === 'schedule') {
      const todo = boardHost.todos.find(item => item.id === body.id)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      if (typeof body.at !== 'number' || !Number.isFinite(body.at) || body.at <= Date.now()) {
        return boardHostReply({ ok: false, error: 'bad-field', detail: 'at must be a finite timestamp in the future' }, 400)
      }
      if (!todo.policy.permission) todo.policy.permission = 'workspace-write'
      const existing = boardHost.todoSchedules.find(item => item.todoId === todo.id)
      const schedule = {
        v: 1, todoId: todo.id, at: body.at, state: 'armed',
        createdAt: existing?.createdAt ?? Date.now(), updatedAt: Date.now(),
      }
      boardHost.todoSchedules = boardHost.todoSchedules.filter(item => item.todoId !== todo.id)
      boardHost.todoSchedules.push(schedule)
      for (const run of boardHost.todoRuns) if (run.todoId === todo.id) delete run.nextRetryAt
      return boardHostReply({ ok: true, api: 1, schedule, todo })
    }
    if (body?.op === 'unschedule') {
      const schedule = boardHost.todoSchedules.find(item => item.todoId === body.id)
      if (!schedule) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      if (schedule.state === 'armed') { schedule.state = 'cancelled'; schedule.updatedAt = Date.now() }
      return boardHostReply({ ok: true, api: 1, schedule })
    }
    return boardHostReply({ ok: false, error: 'bad-op' }, 400)
  }
  if (route === 'todo-runs' && method === 'POST') {
    if (body?.op === 'create') {
      const todo = boardHost.todos.find(item => item.id === body.todoId)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      const own = boardHost.todoRuns.filter(run => run.todoId === todo.id)
      if (own.some(run => ['queued', 'running', 'needs-input'].includes(run.status))) {
        return boardHostReply({ ok: false, error: 'active-run' }, 409)
      }
      if (!todo.rerunnable && own.some(run => run.status === 'succeeded')) {
        return boardHostReply({ ok: false, error: 'not-rerunnable' }, 409)
      }
      if (body.threadId && boardHost.todoRuns.some(run => run.threadId === body.threadId)) {
        return boardHostReply({ ok: false, error: 'thread-taken' }, 409)
      }
      const run = {
        v: 1,
        id: `run-${++runSeq}`,
        todoId: todo.id,
        trigger: 'manual',
        launch: body.launch,
        createdAt: Date.now(),
        status: 'queued',
        brief: body.brief,
        policy: body.policy,
        prompt: body.prompt,
        ...(body.threadId ? { threadId: body.threadId } : {}),
        ...(body.startTurnId ? { startTurnId: body.startTurnId } : {}),
        ...(body.sessionId ? { sessionId: body.sessionId } : {}),
        ...(body.refinementId ? { refinementId: body.refinementId } : {}),
      }
      boardHost.todoRuns.unshift(run)
      if (body.refinementId) {
        const refinement = boardHost.todoRefinements.find(item => item.id === body.refinementId)
        if (refinement) {
          refinement.status = 'converted'
          refinement.runId = run.id
          refinement.updatedAt = Date.now()
        }
      }
      return boardHostReply({ ok: true, api: 1, run })
    }
    if (body?.op === 'update') {
      const run = boardHost.todoRuns.find(item => item.id === body.id)
      if (!run) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      const patch = body.patch ?? {}
      if (patch.threadId && boardHost.todoRuns.some(item => item.id !== run.id && item.threadId === patch.threadId)) {
        return boardHostReply({ ok: false, error: 'thread-taken' }, 409)
      }
      for (const key of ['status', 'threadId', 'startTurnId', 'sessionId', 'report', 'failure', 'startedAt', 'endedAt', 'nextRetryAt', 'steps']) {
        if (!Object.hasOwn(patch, key)) continue
        if (patch[key] === null) delete run[key]
        else run[key] = patch[key]
      }
      return boardHostReply({ ok: true, api: 1, run })
    }
    return boardHostReply({ ok: false, error: 'bad-op' }, 400)
  }
  if (route === 'todo-refinements' && method === 'POST') {
    if (body?.op === 'create') {
      const todo = boardHost.todos.find(item => item.id === body.todoId)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      if (todo.stage !== 'open') return boardHostReply({ ok: false, error: 'not-open' }, 409)
      if (boardHost.todoRuns.some(run => run.todoId === todo.id && ['queued', 'running', 'needs-input'].includes(run.status))) {
        return boardHostReply({ ok: false, error: 'active-run' }, 409)
      }
      if (boardHost.todoRefinements.some(item => item.todoId === todo.id && item.status === 'active')) {
        return boardHostReply({ ok: false, error: 'active-refinement' }, 409)
      }
      const now = Date.now()
      const refinement = {
        v: 1,
        id: `refine-${++refineSeq}`,
        todoId: todo.id,
        createdAt: now,
        updatedAt: now,
        status: 'active',
        brief: {
          title: todo.title,
          goal: todo.goal,
          ...(todo.context ? { context: todo.context } : {}),
          ...(todo.prohibitions ? { prohibitions: todo.prohibitions } : {}),
          ...(todo.acceptance ? { acceptance: todo.acceptance } : {}),
          ...(todo.workspaceId ? { workspaceId: todo.workspaceId } : {}),
          ...(todo.workspacePath ? { workspacePath: todo.workspacePath } : {}),
        },
        baseRev: todo.rev ?? 0,
        prompt: body.prompt,
      }
      boardHost.todoRefinements.unshift(refinement)
      return boardHostReply({ ok: true, api: 1, refinement })
    }
    if (body?.op === 'update') {
      const refinement = boardHost.todoRefinements.find(item => item.id === body.id)
      if (!refinement) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      const patch = body.patch ?? {}
      for (const key of ['status', 'threadId', 'sessionId', 'startTurnId', 'runId', 'error']) {
        if (!Object.hasOwn(patch, key)) continue
        if (patch[key] === null) delete refinement[key]
        else refinement[key] = patch[key]
      }
      refinement.updatedAt = Date.now()
      return boardHostReply({ ok: true, api: 1, refinement })
    }
    return boardHostReply({ ok: false, error: 'bad-op' }, 400)
  }
  if (route === 'todo-proposals' && method === 'POST') {
    if (body?.op === 'decide') {
      const proposal = boardHost.todoProposals.find(item => item.id === body.id)
      if (!proposal) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      if (proposal.status !== 'pending') return boardHostReply({ ok: false, error: 'proposal-settled' }, 409)
      const now = Date.now()
      if (body.accept !== true) {
        proposal.status = 'rejected'
        proposal.updatedAt = now
        proposal.decidedAt = now
        return boardHostReply({ ok: true, api: 1, proposal })
      }
      const todo = boardHost.todos.find(item => item.id === proposal.todoId)
      if (!todo) return boardHostReply({ ok: false, error: 'not-found' }, 404)
      if ((todo.rev ?? 0) !== proposal.baseRev) {
        proposal.status = 'stale'
        proposal.updatedAt = now
        proposal.decidedAt = now
        proposal.error = '待办已更新'
        return boardHostReply({ ok: true, api: 1, proposal, stale: true })
      }
      for (const change of proposal.changes ?? []) {
        if (change.field === 'workspace') {
          if (todo.workspaceId) continue
          todo.workspaceId = change.afterWorkspaceId
          todo.workspacePath = change.afterWorkspacePath
          continue
        }
        if (change.field === 'title' && change.after === null) {
          todo.title = todo.goal.split('\n')[0].slice(0, 72)
          continue
        }
        if (change.after === null) delete todo[change.field]
        else todo[change.field] = change.after
      }
      todo.updatedAt = now
      todo.rev = (todo.rev ?? 0) + 1
      proposal.status = 'accepted'
      proposal.updatedAt = now
      proposal.decidedAt = now
      proposal.appliedRev = todo.rev
      return boardHostReply({ ok: true, api: 1, todo, proposal })
    }
    return boardHostReply({ ok: false, error: 'bad-op' }, 400)
  }
  if (route === 'arena') {
    const arena = boardHost.arena
    const summary = (game) => ({
      id: game.id,
      createdAt: game.createdAt,
      updatedAt: game.updatedAt,
      startedAt: game.startedAt,
      endedAt: game.endedAt,
      status: game.status,
      day: game.state.day,
      phase: game.state.phase,
      winner: game.state.winner,
      winReason: game.state.winReason,
      usage: game.usage,
      pauseReason: game.pauseReason,
      review: game.review === null ? null : { status: game.review.status, error: game.review.error ?? null },
      timeoutMs: game.settings?.timeoutMs ?? 60000,
      reviewQuota: game.settings?.reviewQuota ?? 2,
      god: game.god === undefined || game.god === null
        ? null
        : {
            status: game.god.status ?? null,
            review: game.god.review ? { status: game.god.review.status } : null,
            judge: game.god.judge ? { status: game.god.judge.status, error: game.god.judge.error ?? null } : null,
          },
    })
    if (method === 'GET') {
      const gameId = url.searchParams.get('gameId')
      const after = Number(url.searchParams.get('after') ?? '0') || 0
      const base = {
        ok: true, api: 1, available: true,
        games: arena.games.map(summary), activeGameId: arena.activeGameId,
        lessons: arena.lessons,
        ruleVersions: ARENA_RULE_SEEDS.map((seed, index) => ({ ...seed, createdAt: now - (ARENA_RULE_SEEDS.length - 1 - index) })),
        statistics: summarizeArenaRatings(arena.ratings ?? []),
      }
      if (gameId === null) return boardHostReply(base)
      const game = arena.games.find(item => item.id === gameId)
      if (game === undefined) return boardHostReply({ ok: false, error: 'not-found', detail: '对局不存在' }, 404)
      return boardHostReply({
        ...base, game,
        events: (arena.events.get(gameId) ?? []).filter(event => event.seq > after),
        memories: [],
        live: null,
      })
    }
    if (method === 'POST' && body?.op === 'new') {
      const preflightRoutes = new Map()
      if (Array.isArray(body.seats)) {
        for (const seat of body.seats) {
          const key = `${seat.model?.provider ?? ''}/${seat.model?.model ?? ''}/${seat.model?.reasoningEffort ?? ''}`
          const item = preflightRoutes.get(key) ?? {
            provider: seat.model?.provider,
            model: seat.model?.model,
            reasoningEffort: seat.model?.reasoningEffort,
            labels: [],
            ok: true,
            elapsedMs: 1,
          }
          item.labels.push(`${seat.seat} 号席位`)
          preflightRoutes.set(key, item)
        }
      }
      if (body.god) {
        const key = `${body.god.provider ?? ''}/${body.god.model ?? ''}/${body.god.reasoningEffort ?? ''}`
        const item = preflightRoutes.get(key) ?? {
          provider: body.god.provider,
          model: body.god.model,
          reasoningEffort: body.god.reasoningEffort,
          labels: [],
          ok: true,
          elapsedMs: 1,
        }
        item.labels.push('上帝 AI')
        preflightRoutes.set(key, item)
      }
      const preflight = body.preflight === true
        ? {
            ok: true,
            timeoutMs: 15000,
            results: [...preflightRoutes.values()],
          }
        : null
      const created = createArena({ seed: 'smoke-arena-seed', seats: body.seats })
      const now = Date.now()
      const game = {
        v: 1, id: 'arena-smoke-1', createdAt: now, updatedAt: now, startedAt: now, endedAt: null,
        status: 'running', state: created.state,
        usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
        settings: body.settings ?? { timeoutMs: 60000, reviewQuota: 2 },
        godModel: body.god ?? body.seats?.[0]?.model ?? null,
        pauseReason: null, review: null, god: null,
      }
      const events = created.events.map((event, index) => ({ ...event, seq: index + 1, at: now }))
      arena.games.unshift(game)
      arena.events.set(game.id, events)
      arena.activeGameId = game.id
      arena.lastNew = body
      return boardHostReply({ ok: true, api: 1, game, events, ...(preflight === null ? {} : { preflight }) })
    }
    if (method === 'POST' && body?.op === 'delete') {
      const index = arena.games.findIndex(game => game.id === body.id)
      if (index < 0) return boardHostReply({ ok: false, error: 'not-found', detail: '对局不存在' }, 404)
      arena.games.splice(index, 1)
      arena.events.delete(body.id)
      if (arena.activeGameId === body.id) arena.activeGameId = arena.games[0]?.id ?? null
      return boardHostReply({
        ok: true, api: 1, deleted: body.id,
        games: arena.games.map(summary), activeGameId: arena.activeGameId,
        ruleVersions: ARENA_RULE_SEEDS.map((seed, index) => ({ ...seed, createdAt: now - (ARENA_RULE_SEEDS.length - 1 - index) })),
        statistics: summarizeArenaRatings(arena.ratings ?? []),
      })
    }
    return boardHostReply({ ok: false, error: 'bad-op', detail: 'smoke only supports GET, new, and delete' }, 400)
  }
  return boardHostReply({ ok: false, error: 'not-found' }, 404)
}
globalThis.fetch = boardFetch
window.fetch = boardFetch

let exported
const markdownCalls = []
window.__ModuleLoader__ = {
  load({ id, factory }) {
    exported = factory((name) => {
      if (name === 'react') return React
      if (name === 'react-dom') return globalThis.__reactDom
      // The shell's platform table carries the automatic JSX runtime, so a bundle
      // built with it asks for this word instead of React.createElement.
      if (name === 'react/jsx-runtime') return requireFromUi('react/jsx-runtime')
      if (name === '@deepseek-ai/dsh-client-ui-primitives') {
        // The shell's real renderer needs its browser stylesheet and shiki
        // assets, so the keyless run only proves the card hands the reply. These
        // stubs keep the two contracts the card depends on: navigation scoped by
        // a delegate, and inline-code tokens the owner turns into file openers.
        const delegate = React.createContext({})
        const MarkdownDelegateProvider = ({ children, ...rest }) =>
          React.createElement(delegate.Provider, { value: rest }, children)
        const MarkdownText = (props) => {
          markdownCalls.push(props)
          const owner = React.useContext(delegate)
          const nodes = [React.createElement('span', { key: 'text' }, props.text)]
          const tokens = [...new Set([...String(props.text).matchAll(/`([^`]+)`/g)].map(match => match[1]))]
          for (const token of tokens) {
            const mention = props.fileMentions?.resolve(token)
              ?? (owner.openFile ? { label: token, title: token, open: () => owner.openFile(token) } : undefined)
            if (!mention) continue
            nodes.push(React.createElement('button', {
              key: `mention-${token}`,
              type: 'button',
              className: 'stub-file',
              'data-path': token,
              onClick: () => mention.open(),
            }, token))
          }
          const urls = [...new Set([...String(props.text).matchAll(/https?:\/\/[^\s`)]+/g)].map(match => match[0]))]
          for (const url of urls) {
            nodes.push(React.createElement('a', {
              key: `url-${url}`,
              className: 'stub-link',
              href: url,
              onClick: (event) => {
                if (!owner.openExternalLink) return
                event.preventDefault()
                owner.openExternalLink(url)
              },
            }, url))
          }
          return React.createElement('div', { 'data-markdown-stub': '' }, ...nodes)
        }
        return {
          MarkdownText,
          MarkdownDelegateProvider,
          CodeBlock: (props) => React.createElement('pre', { 'data-code-block': '', 'data-lang': props.lang ?? '' }, props.code),
          DiffBlock: (props) => React.createElement('pre', { 'data-diff-block': '' },
            props.diffs.map(diff => `${diff.oldText ?? ''}\n${diff.newText}`).join('\n\n')),
          languageForPath: () => 'ts',
          // Two glyphs prove the row picks the shell's icon when it exists; the
          // other rows fall back to the status dot with this partial stub.
          IconApiOutlineRegular: (props) => React.createElement('span', { 'data-icon': 'api', 'data-size': props.size }),
          IconSkillOutlineRegular: (props) => React.createElement('span', { 'data-icon': 'skill', 'data-size': props.size }),
        }
      }
      throw new Error(`unexpected require: ${name}`)
    })
    if (id !== 'dsh-dispatch-board') throw new Error(`unexpected id: ${id}`)
  },
}
// DSH_DISPATCH_CLIENT points the run at another build (a packed or installed copy).
new Function(readFileSync(process.env.DSH_DISPATCH_CLIENT ?? join(here, 'client.js'), 'utf8'))()

if (!exported || typeof exported.apply !== 'function') throw new Error('bundle did not export apply')
// Without `layout` in inject, `ctx.layout` throws and the Session view's return
// control cannot select the board panel at all.
if (!Array.isArray(exported.inject) || !exported.inject.includes('layout')) {
  throw new Error(`the plugin must inject layout, saw ${JSON.stringify(exported.inject)}`)
}

exported.apply(ctx)
await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
const main = registrations.get('main')
const icon = registrations.get('sidebar.panellist')
if (!main || !icon) throw new Error(`missing registrations: ${[...registrations.keys()].join(',')}`)
const injected = main.options.inject()
const Panel = main.component

const root = ReactDOMClient.createRoot(document.getElementById('root'))
const useWorkspaces = (selector) => selector({ items: workspaces })
const useSessions = (selector) => selector(React.useSyncExternalStore(sessionsStore.subscribe, sessionsStore.getSnapshot))
// Mirrors the shell's status hook: a real subscription, so publishing a pending
// interaction re-renders the panel exactly as it does in the app.
const useSessionStatus = (selector) => selector(React.useSyncExternalStore(
  (listener) => sessionStatus.subscribe(listener),
  () => statusMap,
))
const render = async () => {
  await act(async () => {
    root.render(React.createElement(Panel, {
      t: (key, params) => interpolate(key, params),
      runtime: injected.runtime,
      useWorkspaces,
      useSessions,
      useSessionStatus,
    }))
  })
}
const flush = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 60)) }) }
const text = () => document.body.textContent
const button = (label) => [...document.querySelectorAll('button')].find(candidate => candidate.textContent === label)
// Mode tabs are the composer's own control; card actions use different labels.
const modeButton = (label) => [...document.querySelectorAll('.db-mode')].find(candidate => candidate.textContent === label)
const click = async (element) => {
  if (!element) throw new Error('element to click is missing')
  await act(async () => { element.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await flush()
}
const firePointer = async (element, type, clientY) => {
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientY, button: 0 }))
  })
  await flush()
}
const expect = (condition, message) => { if (!condition) throw new Error(`${message}\n---\n${text()}`) }
const waitFor = async (predicate, label, timeoutMs = 4000) => {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return
    await flush()
  }
  throw new Error(`timed out waiting for ${label}\n---\n${text()}`)
}
const cards = () => [...document.querySelectorAll('.db-card')]
const cardFor = (taskText) => cards().find(card => card.textContent.includes(taskText))
const composerTextarea = () => document.querySelector('.db-composer-ta')
const composerValue = () => {
  const surface = composerTextarea()
  // A chip renders its short face while the draft carries the full token, so
  // the value a prompt would travel with is what the editor reports.
  return surface?.__boardInput?.text() ?? surface?.textContent ?? ''
}
const firePaste = async (target, files) => {
  const event = new window.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { files } })
  await act(async () => { target.dispatchEvent(event) })
  await flush()
}
const fireDrop = async (target, files) => {
  const event = new window.Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { files } })
  await act(async () => { target.dispatchEvent(event) })
  await flush()
}
const typeInto = async (element, value) => {
  const input = element?.__boardInput
  if (input !== undefined) {
    // A textarea replaced its value; the editor keeps what is already there
    // (a quote above the caret), so text is added the way typing does.
    await act(async () => { input.setText(value) })
    await flush()
    return
  }
  await act(async () => {
    Simulate.change(element, { target: { value, selectionStart: value.length, selectionEnd: value.length } })
  })
}
/**
 * Add text to a Lexical box without disturbing what is already there, which is
 * what typing beside an inserted quote does.
 */
const appendIntoEditor = async (element, value) => {
  const input = element?.__boardInput
  if (input === undefined) throw new Error('no editor is bound to this box')
  await act(async () => { input.append(value) })
  await flush()
}

/**
 * Type into a Lexical box. jsdom cannot produce contenteditable keystrokes, so
 * the editor bound to the surface is asked to take the text; the panel still
 * sees it through its ordinary change path.
 */
const typeIntoEditor = async (element, value) => {
  const input = element?.__boardInput
  if (input === undefined) throw new Error('no editor is bound to this box')
  await act(async () => { input.setText(value) })
  await flush()
}
/**
 * One keystroke, the way a browser delivers it.
 *
 * The editor cancels the native insertion and dispatches
 * `CONTROLLED_TEXT_INSERTION_COMMAND`; every other test here writes through the
 * editor handle, so this is the only path that proves typing arrives at all.
 * @returns whether the editor handled the command.
 */
const typeKeystroke = async (element, value) => {
  const editor = element?.__boardEditor
  if (editor === undefined) throw new Error('no editor is bound to this box')
  const command = [...editor._commands.keys()].find(entry => entry?.type === 'CONTROLLED_TEXT_INSERTION_COMMAND')
  if (command === undefined) throw new Error('the editor never registered the text insertion command')
  let handled = false
  await act(async () => {
    editor.update(() => { handled = editor.dispatchCommand(command, value) }, { discrete: true })
  })
  await flush()
  return handled
}
/** Select one element's text and let the panel's selectionchange handler run. */
const selectIn = async (element) => {
  const range = document.createRange()
  range.selectNodeContents(element)
  const selection = window.getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
  await act(async () => { document.dispatchEvent(new window.Event('selectionchange')) })
  await flush()
}
const quotePill = () => document.querySelector('.db-quote-pill')

/** Pick one session through `@`, then dispatch `task` into it. */
const dispatchInto = async (sessionTitle, task) => {
  const textarea = composerTextarea()
  await typeInto(textarea, '#')
  const rows = [...document.querySelectorAll('.db-mention-item')]
  const row = rows.find(candidate => candidate.textContent.includes(sessionTitle))
  if (!row) throw new Error(`no mention row for ${sessionTitle}`)
  await act(async () => { row.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
  await flush()
  await typeInto(composerTextarea(), task)
  await click(button('派发'))
}

await render()
// The board subscribes to the Session UI status 800ms after start.
await waitFor(() => statusListeners.size > 0, 'board status subscription')
for (const expected of ['调度台', '前端骨架', 'b2b-web', '批量工作区', '选择工作区查看任务', '先选一个工作区']) {
  expect(text().includes(expected), `missing initial text: ${expected}`)
}
expect(!document.querySelector('.db-rail'), 'the left workspace rail should be gone')
expect(![...document.querySelectorAll('button')].some(node => node.textContent === '删除'), 'the delete action should be gone')
expect(Boolean(document.querySelector('.db-badge.is-workspace') || document.querySelector('.db-empty')), 'workspace tags should carry their own style')
expect(document.querySelectorAll('.db-ws-card').length === 3, 'every workspace should have a card')
expect(text().includes('点卡片筛选 · 左侧 icon 设派发目标'), 'the hint should explain card filtering and the target icon')
expect(document.querySelectorAll('[data-db="ws-target-toggle"]').length === 3, 'every workspace card should carry its own target icon')
// The workspace cards carry a read-only git plate: branch, dirty file count,
// and the latest commit. Non-git and missing directories degrade quietly, and
// the plate stays inside the card button so clicking it still filters the feed.
const wsGitPlate = (id) => document.querySelector(`.db-ws-card[data-workspace-id="${id}"] [data-db="workspace-git"]`)
await waitFor(() => wsGitPlate('w1') !== null, 'the workspace git plate to load')
const w1GitPlate = wsGitPlate('w1')
expect(w1GitPlate.dataset.state === 'git', 'a repository should show the git plate')
expect(w1GitPlate.textContent.includes('feat/work-plate'), `the plate should show the branch, saw ${w1GitPlate.textContent}`)
expect(w1GitPlate.textContent.includes('3 改动'), `the plate should show the dirty file count, saw ${w1GitPlate.textContent}`)
expect(w1GitPlate.textContent.includes('a1b2c3d'), `the plate should show the short hash, saw ${w1GitPlate.textContent}`)
expect(w1GitPlate.textContent.includes('补齐工作区工位牌'), `the plate should show the commit subject, saw ${w1GitPlate.textContent}`)
expect(w1GitPlate.textContent.includes('2 小时前'), `the plate should show the relative commit time, saw ${w1GitPlate.textContent}`)
expect(wsGitPlate('w2')?.dataset.state === 'non-git' && wsGitPlate('w2').textContent.includes('非 git 目录'),
  'a non-git directory should degrade to one quiet line')
expect(wsGitPlate('w3')?.dataset.state === 'missing' && wsGitPlate('w3').textContent.includes('目录不可用'),
  'a missing directory should degrade to one quiet line')
await click(w1GitPlate)
expect(document.querySelector('.db-ws-card[data-workspace-id="w1"]').classList.contains('is-selected'),
  'clicking the git plate should still toggle the workspace filter')
await click(w1GitPlate)
expect(document.querySelectorAll('.db-ws-card.is-selected').length === 0, 'clicking the plate again should clear the filter')
boardHost.workspaceGit.w1 = {
  state: 'git', branch: 'main', detached: false, changes: 0,
  commit: { hash: 'd4e5f6a', subject: '整理卡片', committedAt: Date.now() - 30_000 },
}
const refreshSessions = [...document.querySelectorAll('button')].find(node => node.textContent === '刷新会话列表')
expect(Boolean(refreshSessions), 'the header refresh control should exist')
await click(refreshSessions)
await waitFor(() => wsGitPlate('w1')?.textContent.includes('d4e5f6a'), 'refresh to update the git plate')
expect(wsGitPlate('w1').textContent.includes('main') && wsGitPlate('w1').textContent.includes('干净'),
  `refresh should show the new branch and clean state, saw ${wsGitPlate('w1').textContent}`)
expect(wsGitPlate('w1').textContent.includes('刚刚'), `refresh should show the new relative time, saw ${wsGitPlate('w1').textContent}`)
expect(boardHost.workspaceGitReads.includes(true), 'an explicit refresh should ask the Host to skip its cache')
// With no workspace there is nothing to continue or hand off: the bar shows no
// control, so the empty continuation picker from the old flow cannot appear.
expect(!document.querySelector('.db-target-wrap'), 'no target control before a workspace is picked')
await click(modeButton('续接'))
expect(!document.querySelector('.db-target-wrap'), 'continue mode without a workspace must not offer a picker')
expect(text().includes('先选一个工作区'), 'the hint should say a workspace is needed first')
await click(modeButton('新开'))

// 0. A keystroke reaches the draft. The editor cancels the browser's own
// insertion and dispatches its own command, so a box that answers no handler
// for it is a box nothing can be typed into; every other test writes through
// the editor handle and would not notice.
await typeIntoEditor(composerTextarea(), '')
expect(await typeKeystroke(composerTextarea(), 'x'), 'the composer should handle the browser typing command')
expect(composerValue() === 'x', `a keystroke should reach the draft, saw ${JSON.stringify(composerValue())}`)
await typeIntoEditor(composerTextarea(), '')

// 0b. A draft can be searched. Cmd/Ctrl+F opens a bar over the box, the counter
// follows the query, Enter and Shift+Enter step through matches with wraparound,
// and Escape closes it.
const findInput = () => document.querySelector('.db-find-input')
const findCount = () => document.querySelector('.db-find-count')?.textContent ?? ''
const setFindQuery = async (value) => {
  // jsdom's dispatched `input` events do not reach React's onChange; this is the
  // same synthetic path the rest of the harness uses for controlled fields.
  await act(async () => { Simulate.change(findInput(), { target: { value } }) })
  await flush()
}
const pressFind = async (key, shiftKey = false) => {
  await act(async () => {
    findInput().dispatchEvent(new window.KeyboardEvent('keydown', { key, shiftKey, bubbles: true }))
  })
  await flush()
}
await typeIntoEditor(composerTextarea(), 'alpha beta alpha')
await act(async () => {
  composerTextarea().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'f', metaKey: true, bubbles: true }))
})
await flush()
expect(findInput() !== null, 'Cmd+F should open the draft find bar')
await setFindQuery('alpha')
expect(findCount() === '1/2', `the counter should show 1/2, saw ${JSON.stringify(findCount())}`)
await pressFind('Enter')
expect(findCount() === '2/2', `Enter should step to the second match, saw ${JSON.stringify(findCount())}`)
await pressFind('Enter')
expect(findCount() === '1/2', `Enter should wrap around, saw ${JSON.stringify(findCount())}`)
await pressFind('Enter', true)
expect(findCount() === '2/2', `Shift+Enter should step back, saw ${JSON.stringify(findCount())}`)
await setFindQuery('gamma')
expect(findCount() === '无结果', `a missing query should say so, saw ${JSON.stringify(findCount())}`)
await pressFind('Escape')
expect(findInput() === null, 'Escape should close the draft find bar')
await typeIntoEditor(composerTextarea(), '')

// 0c. An annotation enters the draft as one chip, not as a wall of text: the
// block behind it is what a prompt carries, and one click removes it.
const annotationBlock = '<page_annotation>\nurl: http://localhost:5173/base\nnote: 把按钮改成主色\n</page_annotation>\n'
await act(async () => {
  composerTextarea().__boardInput.appendAnnotation({
    block: annotationBlock, label: '标注 · 加入购物车', shot: true, remove: '移除标注',
  })
})
await flush()
expect(composerValue().includes('<page_annotation>'), 'the block should reach the draft text')
expect(composerValue().includes('note: 把按钮改成主色'), 'the note should reach the draft text')
const annotationChip = document.querySelector('.db-anno-chip')
expect(annotationChip !== null, 'the draft should show one annotation chip')
expect(annotationChip.textContent.includes('标注 · 加入购物车'), 'the chip should show its short face')
await act(async () => {
  annotationChip.querySelector('.db-quote-chip-x').dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
})
await flush()
console.log('[smoke] after x click chips=', document.querySelectorAll('.db-anno-chip').length, 'value=', JSON.stringify(composerValue()))
expect(document.querySelector('.db-anno-chip') === null, 'one click should remove the chip')
expect(!composerValue().includes('<page_annotation>'), 'the block should leave with the chip')

// 0a. The workspace card body toggles the multi-select task filter; the target
// icon left of its avatar is the separate dispatch-target control.
const wsCards = () => [...document.querySelectorAll('.db-ws-card')]
const skeletonCard = () => wsCards().find(card => card.textContent.includes('前端骨架'))
const wsTargetButton = (card) => card.querySelector('[data-db="ws-target-toggle"]')
await click(skeletonCard())
expect(document.querySelector('.db-ws-card.is-selected')?.textContent.includes('前端骨架'), 'the card should show its filter selection')
expect(!text().includes('#前端骨架'), 'filtering a card must not make it the dispatch target')
expect(!document.querySelector('[data-db="workspace-filter-empty"]'), 'a selected workspace leaves the filter empty state')
const secondFilterCard = wsCards().find(card => card.textContent.includes('b2b-web'))
await click(secondFilterCard)
expect(document.querySelectorAll('.db-ws-card.is-selected').length === 2, 'workspace cards should multi-select as a union')
await click(secondFilterCard)
expect(document.querySelectorAll('.db-ws-card.is-selected').length === 1, 'unclicking one card keeps the other selection')
await click(skeletonCard())
expect(!document.querySelector('.db-ws-card.is-selected'), 'clicking the selected card should remove it from the filter')
expect(document.querySelector('[data-db="workspace-filter-empty"]')?.textContent.includes('选择工作区查看任务'),
  'an empty filter should show the pick-a-workspace empty state')
await click(wsTargetButton(skeletonCard()))
expect(text().includes('#前端骨架'), 'the target icon should target the composer workspace')
expect(document.querySelectorAll('.db-ws-card.is-selected').length === 0, 'the target and the filter must stay separate')
expect(document.querySelector('[data-db="ws-target-toggle"][aria-pressed="true"]') !== null, 'the target icon should show its active state')
// The composer is ordered by what each control decides: the mode tabs and the
// Agent preset head the box, the target row carries the workspace and the
// handoff chip, and the control row starts with the + attach circle.
const head = document.querySelector('.db-composer-head')
const bar = document.querySelector('.db-composer-bar')
expect(Boolean(head?.querySelector('.db-modes')), 'the mode tabs should sit in the composer head')
expect(head?.querySelector('.db-control-label')?.textContent === 'agentPick', 'the Agent picker should sit beside the mode tabs')
expect(bar?.firstElementChild?.classList.contains('db-add'), 'the attach circle should open the control row')
expect(Boolean(document.querySelector('.db-target .db-handoff-chip')), 'the handoff control should ride the target row')
expect(!bar?.querySelector('.db-handoff-chip'), 'the control row should no longer carry the handoff control')
expect(!bar?.querySelector('.db-modes'), 'the control row should no longer carry the mode tabs')
await click(wsTargetButton(skeletonCard()))
expect(!text().includes('#前端骨架'), 'clicking the active target icon should clear the dispatch target')

// 0b. The workspace zone collapses and remembers that choice.
const zone = () => document.querySelector('.db-zone')
await click(document.querySelector('.db-zone-toggle'))
expect(zone().classList.contains('is-collapsed'), 'the zone should collapse')
await waitFor(
  () => hostGlobal().ui?.workspaceCollapsed === true,
  'the collapsed state to persist',
)
await click(document.querySelector('.db-zone-toggle'))
expect(!zone().classList.contains('is-collapsed'), 'the zone should expand again')

// 0b2. The continuation picker searches titles and pages 20 rows per batch.
await click(wsTargetButton(wsCards().find(card => card.textContent.includes('前端骨架'))))
await click(modeButton('续接'))
await click(document.querySelector('.db-target-btn'))
const pickerRows = () => [...document.querySelectorAll('.db-picker-target .db-mention-item.is-session')]
expect(Boolean(document.querySelector('.db-picker-target')), 'the continuation picker should open')
expect(pickerRows().length === 20, `the picker should reveal 20 rows first, saw ${pickerRows().length}`)
const continuableCount = workspaces.find(item => item.workspaceId === 'w1').sessionIds.length
expect(text().includes(`共 ${continuableCount} 个可续接会话`), 'the picker should state how many sessions are continuable')
const targetSearch = () => document.querySelector('.db-picker-search input')
await typeInto(targetSearch(), '批量会话 07')
expect(pickerRows().length === 1, `search should narrow to one row, saw ${pickerRows().length}`)
expect(pickerRows()[0].textContent.includes('批量会话 07'), 'the matching session should stay')
await act(async () => { Simulate.keyDown(targetSearch(), { key: 'Enter' }) })
await flush()
expect(!document.querySelector('.db-picker-target'), 'Enter should pick the first match and close the picker')
expect(document.querySelector('.db-target-btn')?.textContent.includes('批量会话 07'), 'Enter should target that session')
await click(document.querySelector('.db-target-btn'))
await typeInto(targetSearch(), 'zzz')
expect(Boolean(document.querySelector('.db-picker-target .db-mention-empty')), 'a miss should say there is no match')
await typeInto(targetSearch(), '')
expect(text().includes('加载更多'), 'a long list should offer more rows')
await click(document.querySelector('.db-picker-more'))
expect(pickerRows().length === continuableCount, `load more should reveal every row, saw ${pickerRows().length}`)
await act(async () => { document.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(!document.querySelector('.db-picker-target'), 'an outside click should close the picker')
await click(wsTargetButton(wsCards().find(card => card.textContent.includes('前端骨架'))))

// 0c. A workspace folder pages the filed tasks 20 at a time and searches the prompt.
const folderFor = (name) => [...document.querySelectorAll('.db-folder')].find(node => node.textContent.includes(name))
const thumbs = () => [...document.querySelectorAll('.db-thumb')]
const batchFolder = folderFor('批量工作区')
expect(Boolean(batchFolder), 'a workspace with filed tasks should show its folder')
await click(batchFolder)
expect(Boolean(document.querySelector('.db-modal-mask')), 'clicking a folder should open its dialog')
expect(thumbs().length === 20, `first page should show 20 cards, saw ${thumbs().length}`)
expect(text().includes('第 1 / 2 页'), 'the pager should report page 1 of 2')
await click(button('下一页'))
expect(thumbs().length === 5, `second page should show the remaining 5, saw ${thumbs().length}`)
expect(text().includes('第 2 / 2 页'), 'the pager should report page 2 of 2')
const folderSearch = () => document.querySelector('.db-modal-search input')
await typeInto(folderSearch(), '批量任务 25')
expect(thumbs().length === 1, `fuzzy search should narrow to one card, saw ${thumbs().length}`)
await typeInto(folderSearch(), 'zzz')
expect(Boolean(document.querySelector('.db-modal-empty')), 'a miss should show the empty copy')
await typeInto(folderSearch(), '')
expect(thumbs().length === 20, `clearing the search should page back to the first 20, saw ${thumbs().length}`)
await click(document.querySelector('.db-modal-close'))
await waitFor(() => !document.querySelector('.db-modal-mask'), 'the dialog exit animation to finish')

// 0d. `@` is a workspace-scoped file menu; with no workspace it lists nothing.
await typeInto(composerTextarea(), '@')
expect(Boolean(document.querySelector('.db-mention')), '@ should open the file menu')
expect(text().includes('先选工作区'), '@ without a workspace should say so')
expect(composerValue() === '@', 'the @ character should stay in the task text')
await typeInto(composerTextarea(), '')

// 1. `#` lists workspaces before sessions; picking a session also picks its workspace.
const firstRows = (await (async () => {
  await typeInto(composerTextarea(), '#')
  return [...document.querySelectorAll('.db-mention-item')]
})())
expect(firstRows.length > 0, 'mention menu did not open')
const sections = [...document.querySelectorAll('.db-mention-section')].map(node => node.textContent)
expect(sections[0] === '工作区', `the workspace section should come first: ${JSON.stringify(sections)}`)
expect(sections[1] === '会话', `the session section should follow it: ${JSON.stringify(sections)}`)
const sessionRow = firstRows.find(row => row.textContent.includes('支付重构'))
expect(sessionRow.textContent.includes('前端骨架'), 'session row should name its workspace')
await act(async () => { sessionRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(composerValue() === '', 'mention token not removed')
expect(text().includes('#前端骨架'), 'workspace chip missing after picking a session')
expect(document.querySelector('.db-mode.is-active')?.textContent === '续接', 'picking a session should switch to 续接')
const targetButton = () => document.querySelector('.db-target-btn')
expect(targetButton()?.getAttribute('title')?.includes('将在「支付重构」'),
  `the target tooltip should name the session that will receive the task, saw ${targetButton()?.getAttribute('title')}`)
expect(!text().includes('将在「支付重构」'), 'that hint must not sit in the composer bar')

// 2. A pasted screenshot and a dropped file travel with the dispatch.
const png = new window.File([new Uint8Array([137, 80, 78, 71])], 'shot.png', { type: 'image/png' })
await firePaste(composerTextarea(), [png])
expect(text().includes('shot.png'), 'pasted screenshot should appear in the rail')
const txt = new window.File([new Uint8Array([104, 105])], 'notes.txt', { type: 'text/plain' })
await fireDrop(document.querySelector('.db-composer-box'), [txt])
expect(text().includes('notes.txt'), 'dropped file should appear in the rail')

// A staged screenshot previews on hover and opens full screen on click, which
// is how the user checks what the dispatch is about to carry.
const staged = document.querySelector('.db-composer .db-attach.is-image')
expect(Boolean(staged), 'the pasted screenshot should sit in the rail as an image')
await act(async () => { staged.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true })) })
await flush()
expect(Boolean(document.querySelector('.db-composer .db-preview')), 'hovering a staged screenshot should preview it')
await act(async () => { staged.dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true })) })
await flush()
expect(!document.querySelector('.db-composer .db-preview'), 'the preview should close with the pointer')
const openFull = staged.querySelector('.db-attach-open')
expect(Boolean(openFull), 'the thumbnail should be the control that opens the viewer')
await click(openFull)
expect(Boolean(document.querySelector('.db-lightbox')), 'clicking the thumbnail should open the full-screen viewer')
expect(document.querySelector('.db-lightbox img')?.getAttribute('src')?.startsWith('data:image/png;base64,'),
  'the viewer should show the attachment image itself')
await click(document.querySelector('.db-lightbox'))
expect(!document.querySelector('.db-lightbox'), 'the backdrop should close the viewer')

await typeInto(composerTextarea(), '改一下支付回调')
expect(document.querySelectorAll('.db-attach').length === 2, 'both attachments should still be staged')
waitScript.push('input-required')
await click(button('派发'))
const firstPrompt = calls.find(([name]) => name === 'prompt')
expect(Boolean(firstPrompt), 'dispatch should prompt the picked session')
expect(firstPrompt[1].sessionId === 's1', 'the dispatch should continue the picked session s1')
const parts = firstPrompt[1].content
// No envelope, no report format: a continuation sends exactly what was typed.
expect(parts[0].type === 'text' && parts[0].text === '改一下支付回调',
  `dispatch prompt must be the user's text verbatim: ${JSON.stringify(parts[0]?.text)}`)
const imagePart = parts.find(part => part.type === 'image')
expect(Boolean(imagePart), `pasted screenshot should travel as an image part: ${JSON.stringify(parts.map(p => p.type))}`)
expect(imagePart.mediaType === 'image/png', 'image part should keep its media type')
expect(imagePart.data === 'iVBORw==', `image part should carry the base64 bytes: ${imagePart.data}`)
const filePart = parts.find(part => part.type === 'file')
expect(Boolean(filePart), 'dropped file should travel as a receipt part')
expect(uploads.length === 1 && uploads[0].name === 'notes.txt', `file should be staged once: ${JSON.stringify(uploads)}`)
expect(filePart.receiptId === 'r-1', 'file part should cite the staged receipt')
expect(text().includes('2 个附件'), 'card should summarize what travelled with it')
// Once the prompt is accepted the draft is the card's, not the composer's:
// the text and the pasted/staged files must not be sendable a second time.
await waitFor(() => composerValue() === '', 'the task text should clear once dispatched')
expect(document.querySelectorAll('.db-composer .db-attach').length === 0, 'staged attachments should clear once dispatched')

// 3. A published request parks the turn it belongs to, and only that card
//    offers the answer.
const approval = makeApproval('s1', 'Bash')
await act(async () => { publishStatus('s1', approval) })
await flush()
expect(cardFor('改一下支付回调')?.getAttribute('data-status') === 'needs-input', 'a blocked turn should park the card')
expect(text().includes('需要授权'), 'approval block missing')
expect(text().includes('工具「Bash」请求授权'), 'approval tool name missing')
expect(text().includes('需要执行完整测试套件'), 'approval reason missing')

// 4. A blocked agent still reports `running: true`; the card must not blink.
stateRunning = true
const sampled = new Set()
for (let tick = 0; tick < 24; tick += 1) {
  sampled.add(cardFor('改一下支付回调')?.getAttribute('data-status'))
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
}
expect(sampled.size === 1 && sampled.has('needs-input'),
  `a blocked card must stay on needs-input, saw ${JSON.stringify([...sampled])}`)
expect(text().includes('允许一次'), 'the approval control must survive the polls')

await click(button('允许一次'))
expect(approval.answered === 'allowed-once', `approval not answered: ${approval.answered}`)
expect(!text().includes('允许一次'), 'approval block should clear once answered')
await waitFor(() => cardFor('改一下支付回调')?.getAttribute('data-status') === 'done', 'the answered turn to finish')
expect(text().includes('结论：完成'), 'report did not render')
const markdownTurn = markdownCalls.at(-1)
expect(Boolean(document.querySelector('.db-report-md [data-markdown-stub]')),
  'a finished reply should go through the shell Markdown renderer')
expect(markdownTurn?.labels?.code?.copyLabel === '复制', 'the renderer should receive the panel locale labels')
expect(markdownTurn?.pathImages?.resolve('/tmp/a.png') === 'http://localhost/api/file?path=%2Ftmp%2Fa.png',
  `an absolute image path should be rewritten through the file route, saw ${markdownTurn?.pathImages?.resolve('/tmp/a.png')}`)

// 5. A second dispatch into another session of the same workspace, then a new
//    approval on the first session: only the live card may offer the answer.
stateRunning = false
await dispatchInto('接口联调', '顺手看下接口')
await waitFor(() => cardFor('顺手看下接口')?.getAttribute('data-status') === 'done', 'the second dispatch to finish')
waitScript.push('input-required')
await dispatchInto('支付重构', '再改一版')
const second = makeApproval('s1', 'Write')
await act(async () => { publishStatus('s1', second) })
await flush()
await waitFor(() => cardFor('再改一版')?.getAttribute('data-status') === 'needs-input', 'the continuation to block')
const liveCard = cardFor('再改一版')
const doneCard = cardFor('顺手看下接口')
// The continuation extends its own card instead of opening a second one, and
// keeps the first prompt as the card's title.
expect(document.querySelectorAll('.db-card').length === 2,
  `continuing a Session must extend its card, saw ${document.querySelectorAll('.db-card').length} cards`)
// The Session's own title leads; the ask that opened the card stays underneath.
expect(liveCard.querySelector('.db-card-title')?.textContent === '支付重构',
  'the card title should be the Session title')
expect(liveCard.querySelector('.db-card-ask')?.textContent === '改一下支付回调',
  'the first prompt should stay visible under the title')
expect(Boolean(liveCard.querySelector('.db-card-title.is-link')), 'a card with a Session should link its title to it')
expect(liveCard.textContent.includes('允许一次'), 'the live card should offer the answer')
expect(!doneCard.textContent.includes('允许一次'), 'a finished card in the same workspace must not offer it')
expect(!doneCard.textContent.includes('需要你确认'), 'a finished card must not claim to be waiting')
await click(button('允许一次'))
expect(second.answered === 'allowed-once', 'the live card should answer its own approval')

// 6b. A Session retitles itself (fallback, then a model title, then a rename);
//     the card follows it instead of staying on its dispatch-time prompt.
sessions.byId.s1.title = '支付重构（改名）'
sessions.byId.s1.displayTitle = '支付重构（改名）'
await click(document.querySelector('.db-zone-toggle'))
await click(document.querySelector('.db-zone-toggle'))
await waitFor(
  () => cardFor('再改一版')?.querySelector('.db-card-title')?.textContent === '支付重构（改名）',
  'the card to follow a Session rename',
)
// The ledger write is debounced, so give the timer its turn.
await waitFor(() => {
  return hostThreads().some(thread => thread.sessionTitle === '支付重构（改名）')
}, 'the rename to reach the ledger')
// Put the fixture back: later steps quote this Session's title in the brief.
sessions.byId.s1.title = '支付重构'
sessions.byId.s1.displayTitle = '支付重构'
await click(document.querySelector('.db-zone-toggle'))
await click(document.querySelector('.db-zone-toggle'))
await waitFor(
  () => cardFor('再改一版')?.querySelector('.db-card-title')?.textContent === '支付重构',
  'the card to follow the title back',
)
await waitFor(() => cardFor('再改一版')?.getAttribute('data-status') === 'done', 'the third turn to finish')

// 6. A two-question batch is asked one question at a time with a pager.
waitScript.push('input-required')
await dispatchInto('支付重构', '再确认两个问题')
const question = makeQuestion('s1', [
  { id: 'q1', question: '要在哪个环境验证？', options: [{ label: '预发' }, { label: '线上灰度' }] },
  { id: 'q2', question: '要通知谁？', multiSelect: true, options: [{ label: '产品' }, { label: '测试' }] },
])
await act(async () => { publishStatus('s1', question) })
await flush()
await waitFor(() => cardFor('再确认两个问题')?.getAttribute('data-status') === 'needs-input', 'the question turn to block')
const questionCard = cardFor('再确认两个问题')
expect(questionCard.textContent.includes('1 / 2'), 'the pager should show the first question')
expect(questionCard.textContent.includes('要在哪个环境验证？'), 'the first question should be asked')
expect(!questionCard.textContent.includes('要通知谁？'), 'later questions must not be rendered yet')
expect(!questionCard.textContent.includes('提交回答'), 'the first step should offer 下一题, not submit')
const pickOption = async (label) => {
  const row = [...questionCard.querySelectorAll('.db-q-option')].find(node => node.textContent.includes(label))
  if (!row) throw new Error(`option ${label} missing`)
  await click(row)
}
await pickOption('预发')
await click(button('下一题'))
expect(questionCard.textContent.includes('2 / 2'), 'the pager should advance')
expect(questionCard.textContent.includes('要通知谁？'), 'the second question should be asked')
await pickOption('产品')
await click(button('上一题'))
expect(questionCard.textContent.includes('要在哪个环境验证？'), '上一题 should go back')
expect([...questionCard.querySelectorAll('.db-q-option.is-active')].some(node => node.textContent.includes('预发')),
  'the earlier answer should survive the pager')
await click(button('下一题'))
await pickOption('测试')
// A quote taken while the batch is open answers the question being asked: the
// answer box itself has no selection gesture, the card hands it one.
await selectIn(questionCard.querySelector('.db-task'))
await waitFor(() => Boolean(quotePill()), 'the quote action over the question card')
await click(quotePill())
await waitFor(() => Boolean(questionCard.querySelector('.db-q .db-quote-chip')), 'the quote to land in the answer box')
// A quote alone already answers the question.
expect(button('提交回答').disabled === false, 'a quote should count as an answer')
await appendIntoEditor(questionCard.querySelector('.db-q-custom'), '也请看一下引用')
await click(button('提交回答'))
expect(question.submitted !== null, 'the batch should be submitted')
const submittedAnswers = question.submitted?.answers ?? []
expect(JSON.stringify(submittedAnswers.find(answer => answer.id === 'q1')) === JSON.stringify({ id: 'q1', selected: ['预发'] }),
  `unexpected first answer: ${JSON.stringify(submittedAnswers)}`)
const submittedQ2 = submittedAnswers.find(answer => answer.id === 'q2')
expect(JSON.stringify(submittedQ2?.selected) === JSON.stringify(['产品', '测试']), 'the picks of the second answer should survive')
expect(submittedQ2?.custom?.startsWith('> 再确认两个问题'), `the answer should lead with the quote, saw ${submittedQ2?.custom}`)
expect(submittedQ2?.custom?.endsWith('也请看一下引用'), 'the typed answer should follow the quote')
await waitFor(() => cardFor('再确认两个问题')?.getAttribute('data-status') === 'done', 'the question turn to finish')

// 7. A Session whose dispatch already finished can still block a later turn
//    started elsewhere; its card owns the request because nothing else does.
const retired = makeApproval('s2', 'Edit')
await act(async () => { publishStatus('s2', retired) })
await flush()
const retiredCard = cardFor('顺手看下接口')
expect(retiredCard.textContent.includes('允许一次'), 'a finished card owns the request when nothing else does')
expect(!cardFor('再确认两个问题').textContent.includes('允许一次'), 'other sessions must not offer it')
await click(button('允许一次'))
expect(retired.answered === 'allowed-once', 'the owning finished card should answer it')

// 7b. A turn parked on a question keeps the prose it asked from. The answer is
//     only assembled at turn/end, so without this block the card would offer
//     options with no way to read what they refer to.
waitScript.push('input-required')
await dispatchInto('批量会话 01', '先讲清楚为什么再问我')
const preQuestion = '先在本地核对了一圈，避免改错地方：\n\n'
  + '- 搜过工作区所有文档、全部会话日志、记忆库与 mneme 归档；\n'
  + '- 结果：P3-10 只出现在你这条消息里，P1-3 / P2-6 / P2-7 同时出现的唯一文档是 12-07 的鉴权加固方案，'
  + '但那份只列了 P3-1，而且这三项在那里已标「已实施」。\n\n'
  + '所以先确认口径再动手：'
narrate('s-batch-01', preQuestion)
pushEvent('s-batch-01', 'tool/call', { name: 'bash', callId: 'ctx-1', arguments: JSON.stringify({ command: 'rg -l "P3-10"' }) })
const contextQuestion = makeQuestion('s-batch-01', [{
  id: 'plan_source',
  header: '确认清单来源',
  question: 'P1-3 / P2-6 / P2-7 / P3-10 指的是哪份清单？',
  options: [{ label: '鉴权加固方案' }, { label: '另一份连续编号的评审清单' }],
}])
await act(async () => { publishStatus('s-batch-01', contextQuestion) })
await flush()
await waitFor(() => cardFor('先讲清楚为什么再问我')?.getAttribute('data-status') === 'needs-input',
  'the prose turn to block')
const proseCard = cardFor('先讲清楚为什么再问我')
const contextBlock = () => proseCard.querySelector('.db-context')
expect(Boolean(contextBlock()), 'a blocked turn should show the prose it asked from')
expect(contextBlock().textContent.includes('所以先确认口径再动手'),
  'the context should carry the whole block, past the one-line summary the feed keeps')
expect(contextBlock().textContent.includes('唯一文档是 12-07 的鉴权加固方案'),
  'the middle of the prose must survive, not just its opening')
expect(!contextBlock().querySelector('.db-context-body').classList.contains('is-clamped'),
  'the prose should show in full while the question waits, with no fold to miss')
expect(![...contextBlock().querySelectorAll('button')].some(node => node.textContent === '展开'),
  'a waiting turn should not offer to fold its prose away')
// The rows of the same turn stay readable while the question waits.
expect(Boolean(proseCard.querySelector('.db-live-row')), 'the process feed should stay while the turn waits')
expect(proseCard.querySelector('.db-live-now')?.textContent.includes('等你回答'),
  'the feed should say it waits instead of pretending to think')
// A quote can be taken from the context and carried into the answer.
await selectIn(contextBlock().querySelector('.db-context-body .db-report-body'))
await waitFor(() => Boolean(quotePill()), 'the quote action over the context block')
await click(quotePill())
await waitFor(() => Boolean(proseCard.querySelector('.db-q .db-quote-chip')), 'the context quote to land in the answer box')
expect(button('提交回答').disabled === false, 'a quote from the context should count as an answer')
await click(button('提交回答'))
await waitFor(() => cardFor('先讲清楚为什么再问我')?.getAttribute('data-status') === 'done',
  'the context question to finish')
expect(!proseCard.querySelector('.db-context'), 'the context should give way to the answer once the turn ends')


// 8. `#` also lists workspaces, and picking one defaults to a new session.
await typeInto(composerTextarea(), '#b2b')
const workspaceRow = [...document.querySelectorAll('.db-mention-item')]
  .find(row => !row.classList.contains('is-session') && row.textContent.includes('b2b-web'))
expect(Boolean(workspaceRow), 'the mention menu should list workspaces too')
await act(async () => { workspaceRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(document.querySelector('.db-mode.is-active')?.textContent === '新开', 'picking a workspace should switch to 新开')
expect(text().includes('#b2b-web'), 'the workspace chip should appear')

// 9. A new session carries a brief built from the session the user picks.
await click(document.querySelector('.db-handoff-btn'))
const handoffRows = () => [...document.querySelectorAll('.db-handoff-item')]
// There is no automatic source: every row is a session the user can pick, and
// clearing is the chip's own × rather than a "no handoff" row.
expect(handoffRows().length >= 2, 'the handoff menu should list sessions to hand off')
expect(!handoffRows().some(row => row.textContent.includes('不带交接')), 'the menu must not carry a no-handoff row')
const crossWorkspaceRow = handoffRows().find(row =>
  row.textContent.includes('支付重构') && row.textContent.includes('前端骨架'))
expect(Boolean(crossWorkspaceRow), 'a session from another workspace should be selectable as the handoff')
await act(async () => { crossWorkspaceRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await waitFor(() => document.querySelector('.db-handoff-title')?.textContent.includes('支付重构'),
  'the chip should name the picked source session')
const eventsCall = calls.find(([name]) => name === 'events')
expect(Boolean(eventsCall), 'picking a source should read that session history')
expect(eventsCall[1].address.sessionId === 's1', 'the read should target the picked session')
expect(eventsCall[1].maxMessages > 0, 'the read should be bounded')

// The brief is previewable and editable before it is sent.
await click(document.querySelector('.db-handoff-act'))
expect(Boolean(document.querySelector('.db-handoff-preview')), 'the preview dialog should open')
const previewText = () => document.querySelector('.db-handoff-preview-text')
const brief = previewText().value
expect(brief.startsWith('【交接开始｜来自会话「支付重构」】'), `the brief should open with its marker: ${brief.slice(0, 40)}`)
expect(brief.includes('【交接结束｜以下是本次任务】'), 'the brief should close with its end marker')
expect(brief.includes('支付重构：把回调改成分账后再落库'), 'the brief should carry the source goal')
expect(brief.includes('单测先跳过，先把幂等补上'), 'the brief should carry the later asks')
expect(brief.includes('回调已拆成分账与落库两步'), 'the brief should carry the latest progress')
expect(brief.includes('src/pay/callback.ts'), 'file references should be rebased onto the workspace')
await act(async () => {
  Simulate.change(previewText(), { target: { value: `${brief}\n（手改补一句：分账口径按 0.6 结算）` } })
})
await click(button('关闭'))
await flush()
expect(!document.querySelector('.db-handoff-preview'), 'closing the preview should dismiss it')

await typeInto(composerTextarea(), '在新工作区接手')
await click(button('派发'))
const newSessionPrompt = calls.filter(([name]) => name === 'prompt').at(-1)[1]
expect(newSessionPrompt.sessionId === 's-new', 'a workspace dispatch should create a new session')
const carried = newSessionPrompt.content[0].text
expect(carried.includes('【交接开始｜来自会话「支付重构」】'), 'the picked brief should travel with the new session')
expect(carried.includes('【交接结束｜以下是本次任务】'), 'the end marker should separate the brief from the task')
expect(carried.includes('分账口径按 0.6 结算'), 'an edit in the preview should be what travels')
expect(carried.trimEnd().endsWith('在新工作区接手'), `the task must come last: ${JSON.stringify(carried.slice(-40))}`)
await waitFor(() => cardFor('在新工作区接手')?.getAttribute('data-status') === 'done', 'the handoff dispatch to finish')

// 10. A report collapses and expands, keeping its body mounted for the animation.
const handoffCard = cardFor('在新工作区接手')
expect(Boolean(handoffCard.querySelector('.db-report-body')), 'the report should render')
await click(handoffCard.querySelector('.db-report-head'))
expect(handoffCard.querySelector('.db-report').classList.contains('is-collapsed'), 'the report should collapse')
expect(Boolean(handoffCard.querySelector('.db-report-body')), 'the collapsed report keeps its body mounted')
await click(handoffCard.querySelector('.db-report-head'))
expect(!handoffCard.querySelector('.db-report').classList.contains('is-collapsed'), 'the report should expand again')

// 11. Filing a finished card moves it into its workspace folder.
const filedTask = '在新工作区接手'
await click(cardFor(filedTask).querySelector('.db-file-btn'))
await waitFor(() => !cardFor(filedTask), 'the filed card to leave the feed')
const b2bFolder = folderFor('b2b-web')
expect(Boolean(b2bFolder), 'the first filing should create that workspace folder')
expect(b2bFolder.querySelector('.db-folder-count').textContent === '1', 'the folder should count its filed card')
await waitFor(
  () => hostThreads().some(thread => thread.filed && thread.title === filedTask),
  'the filed state to persist',
)

// 12. Picking a filed card fills the composer with its workspace and session, in continue mode.
await click(b2bFolder)
const filedThumbs = () => [...document.querySelectorAll('.db-thumb')]
expect(filedThumbs().length === 1, `the folder should show its one filed card, saw ${filedThumbs().length}`)
await click(filedThumbs()[0].querySelector('.db-thumb-open'))
await waitFor(() => !document.querySelector('.db-modal-mask'), 'the dialog to close')
expect(document.querySelector('.db-mode.is-active')?.textContent === '续接', 'a filed card should switch the composer to 续接')
expect(text().includes('#b2b-web'), 'a filed card should bring its workspace in')
expect(document.querySelector('.db-target-btn')?.textContent.includes('新会话'), 'a filed card should bring its session in')

// 13. A running card cannot be filed: the click explains why, and 停止本轮 parks it.
waitScript.push('input-required')
await typeInto(composerTextarea(), '这个要先停一下')
await click(button('派发'))
await waitFor(() => cardFor('这个要先停一下')?.getAttribute('data-status') === 'running', 'the stoppable dispatch to start')
// Continuing a filed card brings it back to the feed carrying the new turn,
// instead of leaving the turn on a second card.
expect(!folderFor('b2b-web'), 'a continued filed card should leave its folder')
const stoppable = cardFor('这个要先停一下')
const stoppableTitle = stoppable.querySelector('.db-card-title')
expect(Boolean(stoppable.querySelector('.db-badge.is-workspace')), 'the workspace tag should carry its own class')
expect(stoppable.querySelector('.db-badge.is-workspace').textContent === 'b2b-web', 'the workspace tag should name the workspace')
await click(stoppable.querySelector('.db-file-btn'))
expect(text().includes('任务还没结束'), 'filing a running card should explain why it is refused')
expect(Boolean(cardFor('这个要先停一下')), 'the refused card should stay in the feed')
expect(Boolean(stoppable.querySelector('.db-stop-btn')), 'a blocked card should offer 停止本轮')
// The optional goal pause must run through ctx.get (the direct remote.goals
// read above throws), before session.cancel. A failed cancel returns the card
// to running with an explanation and an enabled button; an accepted cancel
// keeps the card live until the authoritative turn/end, and a late completed
// ending still wins over the local stop request.
const realCancel = ctx.remote.session.cancel
goalsRemote = {
  async get(sessionId) {
    calls.push(['goalGet', sessionId])
    return { ok: true, value: { id: 'g-stop', revision: 4, phase: 'active', activation: 'armed' } }
  },
  async pause(sessionId, ref) {
    calls.push(['goalPause', sessionId, ref])
    return { ok: true, value: { id: 'g-stop', revision: 5, phase: 'paused', activation: 'armed' } }
  },
}
const firstAttempt = calls.length
ctx.remote.session.cancel = async (request) => {
  calls.push(['cancel', request])
  return { ok: false, error: { code: 'gateway/internal', message: 'cancel transport down' } }
}
await click(stoppable.querySelector('.db-stop-btn'))
await waitFor(() => text().includes('停止本轮失败'), 'a failed cancel should be reported on the card')
expect(cardFor('这个要先停一下')?.getAttribute('data-status') === 'running',
  'a failed cancel must put the card back to running instead of leaving it stuck')
expect(stoppable.querySelector('.db-stop-btn')?.hasAttribute('disabled') === false,
  'a failed cancel should leave 停止本轮 clickable for a retry')
const firstTrace = calls.slice(firstAttempt).map(([name]) => name)
expect(firstTrace.indexOf('goalGet') >= 0 && firstTrace.indexOf('goalPause') > firstTrace.indexOf('goalGet')
  && firstTrace.indexOf('cancel') > firstTrace.indexOf('goalPause'),
  `goal pause should run before the failed cancel, saw ${firstTrace.join(' → ')}`)
let pendingCancel
let acceptedCancels = 0
ctx.remote.session.cancel = async (request) => {
  acceptedCancels += 1
  calls.push(['cancel', request])
  pendingCancel = request
  return { ok: true, value: { accepted: true } }
}
await click(stoppable.querySelector('.db-stop-btn'))
expect(cardFor('这个要先停一下')?.getAttribute('data-status') === 'running'
  && stoppable.querySelector('.db-stop-btn')?.getAttribute('aria-busy') === 'true',
  'an accepted stop must keep the card live until the authoritative turn/end, not park it optimistically')
expect(acceptedCancels === 1 && typeof pendingCancel?.sessionId === 'string',
  'stopping should reach session.cancel despite the optional goals namespace being unavailable')
const pendingLog = sessionLog(pendingCancel.sessionId)
const pendingTurn = [...pendingLog].reverse().find(event => event.type === 'turn/start')?.data?.turn
  ?? agentTurnOf.get(pendingCancel.sessionId) ?? 1
endTurn(pendingCancel.sessionId, pendingTurn, '这个要先停一下', 'completed')
await waitFor(() => cardFor('这个要先停一下')?.getAttribute('data-status') === 'done',
  'a late authoritative completed ending should settle the card as done')
expect(cardFor('这个要先停一下')?.getAttribute('data-status') === 'done',
  'the real completed turn must override the stop request instead of leaving the card stopped')
ctx.remote.session.cancel = realCancel
goalsRemote = undefined
await click(stoppableTitle.closest('.db-card').querySelector('.db-file-btn'))
await waitFor(() => !stoppableTitle.isConnected, 'a finished card should file away')
expect(folderFor('b2b-web')?.querySelector('.db-folder-count').textContent === '1', 'the folder should hold the restored card once, not twice')

// 14. The card's session tag opens the Session, and that view offers a way back.
const linkedCard = cardFor('顺手看下接口')
await click(linkedCard.querySelector('.db-card-title.is-link'))
expect(calls.some(([name, value]) => name === 'open' && value === 's2'), 'the card title should open that session')
const dockRegistration = registrations.get('conversation.input.dock')
expect(Boolean(dockRegistration), 'the session view should register a return dock')
const dockHost = document.createElement('div')
document.body.appendChild(dockHost)
const dockRoot = ReactDOMClient.createRoot(dockHost)
await act(async () => {
  dockRoot.render(React.createElement(dockRegistration.component, {
    t: (key, params) => interpolate(key, params),
    runtime: injected.runtime,
    sessionId: 's2',
  }))
})
await flush()
const backButton = () => [...dockHost.querySelectorAll('button')].find(node => node.textContent.includes('返回调度台'))
expect(Boolean(backButton()), 'the session view should offer 返回调度台')
// A layout that refuses the switch must keep the control and say why, never
// vanish as if the click had worked.
const layoutSelect = ctx.layout.selectPanel
const callsBeforeFail = calls.length
ctx.layout.selectPanel = () => { throw new Error('panel unavailable') }
await click(backButton())
expect(Boolean(dockHost.querySelector('.db-return-dock')), 'a refused switch should keep the return control on screen')
expect(dockHost.querySelector('.db-return-error')?.textContent.includes('回到调度台失败'),
  'a refused switch should report why it failed')
expect(calls.length === callsBeforeFail, 'a refused switch must not record a panel selection')
ctx.layout.selectPanel = layoutSelect
const selectsBefore = calls.filter(([name]) => name === 'selectPanel').length
await click(backButton())
const selectsAfter = calls.filter(([name]) => name === 'selectPanel')
expect(selectsAfter.length === selectsBefore + 1 && selectsAfter.at(-1)[1] === 'dispatch-board',
  `returning should select the dispatch board panel: ${JSON.stringify(selectsAfter)}`)
expect(!dockHost.querySelector('.db-return-dock'), 'the return control should clear once back on the board')
await act(async () => { dockRoot.unmount() })
dockHost.remove()

// 14b. The Session header locate action expands its sidebar and Workspace path, then scrolls the row.
const locateRegistration = registrations.get('conversation.session.header.actions')
expect(Boolean(locateRegistration), 'the Session header should register the locate action')
expect(locateRegistration.options.id === 'dispatch-board.locate', 'the locate action should use its own slot id')
const locateHost = document.createElement('div')
document.body.appendChild(locateHost)
const locateRoot = ReactDOMClient.createRoot(locateHost)
const renderLocate = async (sessionId, items) => {
  await act(async () => {
    locateRoot.render(React.createElement(locateRegistration.component, {
      t: (key, params) => interpolate(key, params),
      runtime: injected.runtime,
      sessionId,
      useWorkspaces: selector => selector({ items }),
    }))
  })
  await flush()
}
const locateButton = () => locateHost.querySelector('button.db-session-locate')

// Workspace-tree view: a folded root hides the child group, which in turn hides
// the target group. Locating must open that path without touching a sibling.
const treeItems = [
  { workspaceId: 'w-root', path: '/repo', sessionIds: [], createdAt: '', updatedAt: '' },
  { workspaceId: 'w-mid', path: '/repo/app', sessionIds: [], createdAt: '', updatedAt: '' },
  { workspaceId: 'w-leaf', path: '/repo/app/web', sessionIds: ['s-tree'], createdAt: '', updatedAt: '' },
  { workspaceId: 'w-other', path: '/repo/other', sessionIds: [], createdAt: '', updatedAt: '' },
]
const treeHost = document.createElement('div')
const treeList = document.createElement('div')
treeList.setAttribute('data-sidebar-list-area', '')
treeHost.appendChild(treeList)
document.body.appendChild(treeHost)
const treeTarget = document.createElement('div')
treeTarget.setAttribute('data-row-key', 'session:s-tree')
const leafGroup = document.createElement('div')
leafGroup.setAttribute('data-row-key', 'workspace:w-leaf')
leafGroup.setAttribute('aria-expanded', 'false')
leafGroup.addEventListener('click', () => {
  if (leafGroup.getAttribute('aria-expanded') === 'true') return
  leafGroup.setAttribute('aria-expanded', 'true')
  treeList.appendChild(treeTarget)
})
const midGroup = document.createElement('div')
midGroup.setAttribute('data-row-key', 'workspace:w-mid')
midGroup.setAttribute('aria-expanded', 'false')
midGroup.addEventListener('click', () => {
  if (midGroup.getAttribute('aria-expanded') === 'true') return
  midGroup.setAttribute('aria-expanded', 'true')
  treeList.appendChild(leafGroup)
})
const rootGroup = document.createElement('div')
rootGroup.setAttribute('data-row-key', 'workspace:w-root')
rootGroup.setAttribute('aria-expanded', 'false')
rootGroup.addEventListener('click', () => {
  if (rootGroup.getAttribute('aria-expanded') === 'true') return
  rootGroup.setAttribute('aria-expanded', 'true')
  treeList.appendChild(midGroup)
})
const otherGroup = document.createElement('div')
otherGroup.setAttribute('data-row-key', 'workspace:w-other')
otherGroup.setAttribute('aria-expanded', 'false')
let otherGroupClicks = 0
otherGroup.addEventListener('click', () => { otherGroupClicks += 1 })
treeList.appendChild(otherGroup)
treeList.appendChild(rootGroup)

await renderLocate('s-tree', treeItems)
expect(Boolean(locateButton()), 'the native Session header should show the locate button')
expect(locateButton().getAttribute('aria-label') === '在左侧工作区列表中定位', 'the locate button should have a localized accessible name')
const beforeTreeScroll = scrolledIntoView.length
await click(locateButton())
await waitFor(() => scrolledIntoView.slice(beforeTreeScroll).some(call => call.element === treeTarget),
  'the locate action should scroll the revealed Session row')
const treeScroll = scrolledIntoView.slice(beforeTreeScroll).find(call => call.element === treeTarget)
expect(treeScroll?.options?.block === 'start', 'locating should ask for the row at the top of the list')
expect(rootGroup.getAttribute('aria-expanded') === 'true'
  && midGroup.getAttribute('aria-expanded') === 'true'
  && leafGroup.getAttribute('aria-expanded') === 'true', 'locating should open every folded group on its Workspace-tree path')
expect(otherGroupClicks === 0, 'locating must not expand a sibling Workspace')
treeHost.remove()

// A collapsed sidebar is expanded first; the owning Workspace group then opens
// as the locate action continues to the row.
const collapsedState = document.createElement('div')
collapsedState.setAttribute('data-sidebar-collapsed', '')
document.body.appendChild(collapsedState)
const collapsedList = document.createElement('div')
collapsedList.setAttribute('data-sidebar-list-area', '')
const collapsedTarget = document.createElement('div')
collapsedTarget.setAttribute('data-row-key', 'session:s2')
const collapsedGroup = document.createElement('div')
collapsedGroup.setAttribute('data-row-key', 'workspace:w1')
collapsedGroup.setAttribute('aria-expanded', 'false')
collapsedGroup.addEventListener('click', () => {
  if (collapsedGroup.getAttribute('aria-expanded') === 'true') return
  collapsedGroup.setAttribute('aria-expanded', 'true')
  collapsedList.appendChild(collapsedTarget)
})
let sidebarToggles = 0
const previousToggleSidebar = ctx.layout.toggleSidebar
ctx.layout.toggleSidebar = () => {
  sidebarToggles += 1
  collapsedState.removeAttribute('data-sidebar-collapsed')
  collapsedList.appendChild(collapsedGroup)
  collapsedState.appendChild(collapsedList)
}
await renderLocate('s2', workspaces)
const beforeCollapsedScroll = scrolledIntoView.length
await click(locateButton())
await waitFor(() => scrolledIntoView.slice(beforeCollapsedScroll).some(call => call.element === collapsedTarget),
  'locating from the collapsed rail should expand it and scroll the Session row')
expect(sidebarToggles === 1, 'a collapsed sidebar should be expanded exactly once')
expect(!collapsedState.hasAttribute('data-sidebar-collapsed'), 'the sidebar collapsed marker should be gone after locating')
expect(collapsedGroup.getAttribute('aria-expanded') === 'true', 'the owning Workspace should be expanded after locating')
expect(scrolledIntoView.slice(beforeCollapsedScroll).some(call => call.element === collapsedTarget && call.options?.block === 'start'),
  'the row revealed from the collapsed rail should scroll to the top')
ctx.layout.toggleSidebar = previousToggleSidebar
if (previousToggleSidebar === undefined) delete ctx.layout.toggleSidebar
collapsedState.remove()

// A Session beyond the mounted batch is reached by its group's own show-more
// control; the locate action keeps clicking it until the Session row mounts.
const overflowItems = [
  { workspaceId: 'w-long', path: '/repo/long', sessionIds: ['s-old'], createdAt: '', updatedAt: '' },
]
const overflowHost = document.createElement('div')
const overflowList = document.createElement('div')
overflowList.setAttribute('data-sidebar-list-area', '')
overflowHost.appendChild(overflowList)
document.body.appendChild(overflowHost)
const longGroup = document.createElement('div')
longGroup.setAttribute('data-row-key', 'workspace:w-long')
longGroup.setAttribute('aria-expanded', 'true')
overflowList.appendChild(longGroup)
const oldTarget = document.createElement('div')
oldTarget.setAttribute('data-row-key', 'session:s-old')
const showMore = document.createElement('button')
showMore.setAttribute('data-row-key', 'overflow:w-long')
showMore.setAttribute('aria-expanded', 'false')
showMore.textContent = '显示更多（5 个）'
let showMoreClicks = 0
showMore.addEventListener('click', () => {
  showMoreClicks += 1
  showMore.remove()
  overflowList.appendChild(oldTarget)
})
overflowList.appendChild(showMore)
await renderLocate('s-old', overflowItems)
const beforeOverflowScroll = scrolledIntoView.length
await click(locateButton())
await waitFor(() => scrolledIntoView.slice(beforeOverflowScroll).some(call => call.element === oldTarget),
  'locating should reveal a Session hidden behind the group batch')
expect(showMoreClicks === 1, 'the old Session batch should be opened once through its own show-more control')
overflowHost.remove()
await act(async () => { locateRoot.unmount() })
locateHost.remove()

// 15. The handoff picker searches sessions and picks with Enter.
await click([...document.querySelectorAll('.db-mode')].find(node => node.textContent === '新开'))
await click(document.querySelector('.db-handoff-btn'))
const handoffSearch = () => document.querySelector('.db-handoff-menu .db-picker-search input')
expect(Boolean(handoffSearch()), 'the handoff picker should have a search box')
expect(document.querySelector('.db-picker-note').textContent.includes('共'), 'the handoff picker should report its total')
await typeInto(handoffSearch(), '支付重构')
expect(document.querySelector('.db-picker-note').textContent.includes('命中 1 /'), 'searching should narrow the sessions')
await typeInto(handoffSearch(), 'zzz')
expect(document.querySelector('.db-picker-note').textContent.includes('命中 0'), 'a miss should report zero matches')
expect(Boolean(document.querySelector('.db-handoff-menu .db-mention-empty')), 'a miss should show the empty copy')
await typeInto(handoffSearch(), '支付重构')
await act(async () => { Simulate.keyDown(handoffSearch(), { key: 'Enter' }) })
await flush()
expect(!document.querySelector('.db-handoff-menu'), 'Enter should pick the first matching session and close')
await waitFor(() => document.querySelector('.db-handoff-title')?.textContent.includes('支付重构'),
  'the chip should name the picked session')

// 16. The handoff chip clears itself in place instead of a dropdown round trip.
const handoffChip = () => document.querySelector('.db-handoff-chip')
expect(Boolean(handoffChip().querySelector('.db-handoff-x')), 'a chosen handoff should carry its own clear control')
await click(handoffChip().querySelector('.db-handoff-x'))
expect(!document.querySelector('.db-handoff-menu'), 'clearing the handoff must not open the picker')
expect(document.querySelector('.db-handoff-title')?.textContent === '选择交接', 'clearing should return the chip to 选择交接')
expect(!handoffChip().querySelector('.db-handoff-x'), 'the clear control should disappear once nothing is attached')

// 17. Clearing the session keeps the workspace and falls back to a new session.
await typeInto(composerTextarea(), '#支付重构')
const sessionPick = [...document.querySelectorAll('.db-mention-item')].find(row => row.textContent.includes('支付重构'))
expect(Boolean(sessionPick), 'the picker should offer the session to clear')
await act(async () => { sessionPick.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(document.querySelector('.db-mode.is-active')?.textContent === '续接', 'picking a session should switch to 续接')
expect(!document.querySelector('.db-target .db-handoff-chip'), 'continuing must drop the handoff control from the target row')
const sessionChip = () => [...document.querySelectorAll('.db-target-chip')].find(node => node.classList.contains('is-session'))
expect(Boolean(sessionChip()), 'the picked session should have its own chip')
await click(sessionChip().querySelector('button'))
expect(!sessionChip(), 'clearing the session should drop its chip')
expect(text().includes('#前端骨架'), 'clearing the session must keep the workspace')
expect(document.querySelector('.db-mode.is-active')?.textContent === '新开', 'clearing the session should switch to 新开')
expect(document.querySelector('.db-handoff-title')?.textContent === '选择交接', 'the handoff control should be back at 选择交接')
expect(!document.querySelector('.db-picker-target'), 'no empty continuation picker should take over')
expect(!text().includes('新会话，不带交接'), 'the handoff hint must not sit in the composer bar')
expect(document.querySelector('.db-handoff-btn')?.getAttribute('title') === '新会话，不带交接',
  'the handoff chip tooltip should describe the empty handoff')

// 18. The dispatch pickers open their own popup for the model, effort, and
//     permission, and picking a row only changes the trigger's caption.
await click(modeButton('新开'))
await typeInto(composerTextarea(), '#前端骨架')
const skeletonRow = [...document.querySelectorAll('.db-mention-item')].find(row => row.textContent.includes('前端骨架'))
await act(async () => { skeletonRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
// The pills are icon + value, so they are found by their accessible name; the
// row is scoped to the composer, because cards carry pills with the same names.
const composerControls = () => [...document.querySelectorAll('.db-composer .db-control')]
const control = (label) => composerControls()
  .find(node => node.querySelector('.db-control-btn')?.getAttribute('aria-label') === label)
const trigger = (label) => control(label)?.querySelector('.db-control-btn')
const controlNames = () => composerControls().map(node => node.querySelector('.db-control-btn')?.getAttribute('aria-label'))
await waitFor(() => controlNames().includes('modelPick'), 'the model picker to appear once the catalog loads')
expect(controlNames().includes('permissionPick'), `the permission pill should appear, saw ${JSON.stringify(controlNames())}`)
expect(!controlNames().includes('effortPick'),
  'reasoning effort lives inside the model pill, not beside it')
expect(controlNames().includes('agentPick'), 'a new dispatch should offer the Agent mode picker')
expect(Boolean(document.querySelector('.db-controls')), 'the composer should carry the picker row')
// The whole pill is the click target: the glyph and the value both open it.
await click(control('modelPick'))
expect(document.querySelectorAll('.db-popup').length === 1, 'clicking the pill should open its popup')
expect(trigger('modelPick')?.getAttribute('aria-expanded') === 'true',
  'the trigger should report itself expanded')
await click(control('modelPick'))
expect(!document.querySelector('.db-popup'), 'a second pill click should close the popup')
// With no target Session, the pills name the deployment default instead of a
// "keep current" placeholder.
expect(trigger('modelPick')?.textContent.includes('DeepSeek V4.1 Flash'),
  `a new dispatch should show the default model, saw ${trigger('modelPick')?.textContent}`)
expect(!trigger('modelPick')?.textContent.includes('·'),
  `a model without levels should carry no effort caption, saw ${trigger('modelPick')?.textContent}`)
// The catalog's provider-authored badge rides the trigger before the model name.
const triggerBadge = () => trigger('modelPick')?.querySelector('.db-model-badge')
expect(triggerBadge()?.textContent === '1214',
  `the trigger should show the default model's badge, saw ${trigger('modelPick')?.textContent}`)
expect(triggerBadge()?.classList.contains('is-neutral') === true,
  'a neutral badge should carry the neutral tone')
expect(trigger('modelPick')?.firstElementChild === triggerBadge(),
  'the trigger badge should sit before the model name')
// A continuation target names its own recorded route and level.
await click(modeButton('续接'))
expect(trigger('modelPick')?.textContent.includes('DeepSeek V4.1 Pro'),
  `a continued Session should show its own model, saw ${trigger('modelPick')?.textContent}`)
expect(trigger('modelPick')?.textContent.includes('High'),
  `a continued Session should show its recorded effort, saw ${trigger('modelPick')?.textContent}`)
expect(triggerBadge()?.textContent === '新' && triggerBadge()?.classList.contains('is-info') === true,
  `a localized badge should resolve in the active locale, saw ${trigger('modelPick')?.textContent}`)
expect(trigger('permissionPick')?.textContent.includes('自动接受编辑'),
  `a continued Session should name its own permission, saw ${trigger('permissionPick')?.textContent}`)
expect(trigger('agentPick')?.textContent.includes('破甲模式'),
  `a continued Session should name its own Agent preset, saw ${trigger('agentPick')?.textContent}`)
await click(modeButton('新开'))
expect(trigger('permissionPick')?.textContent.includes('默认预设'),
  `a new dispatch should name the catalog default preset, saw ${trigger('permissionPick')?.textContent}`)
expect(trigger('agentPick')?.textContent.includes('标准模式'),
  `a new dispatch should name the default Agent preset, saw ${trigger('agentPick')?.textContent}`)
expect(trigger('modelPick')?.textContent.includes('DeepSeek V4.1 Flash'),
  `switching back to a new dispatch should restore the default model, saw ${trigger('modelPick')?.textContent}`)
await click(trigger('modelPick'))
expect(document.querySelectorAll('.db-popup').length === 1, `opening the model picker should show one popup, saw ${document.querySelectorAll('.db-popup').length}`)
const popup = () => document.querySelector('.db-popup')
const popupPane = (label) => [...popup().querySelectorAll('.db-seg button')].find(node => node.textContent === label)
expect(Boolean(popup().querySelector('.db-popup-search input')), 'the model picker should open directly on the searchable catalog')
expect(!popup().querySelector('.db-seg'), 'a model without levels needs no pane switch')
expect(![...popup().querySelectorAll('[role="option"]')].some(row => row.textContent.includes('menuModel')),
  'the model picker must not carry an intermediate menu')
expect(![...popup().querySelectorAll('[role="option"]')].some(row => row.textContent.includes('保持当前')),
  'the model picker must not offer a keep-current row')
const proRow = () => [...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('DeepSeek V4.1 Pro'))
expect(Boolean(proRow()), 'the model list should show the catalog models')
const proTitle = () => proRow()?.querySelector('.db-popup-title')
expect(proTitle()?.firstElementChild?.textContent === 'DeepSeek V4.1 Pro',
  'the menu row should keep the model name as its title')
expect(proTitle()?.lastElementChild?.classList.contains('db-model-badge') === true
  && proTitle()?.lastElementChild?.textContent === '新',
  `the menu row should place the localized badge after the model name, saw ${proRow()?.textContent}`)
const gptRow = [...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('GPT-6'))
expect(Boolean(gptRow) && gptRow.querySelector('.db-model-badge') === null,
  'a model without a badge should render no badge')
// Opening the catalog reveals the route in use before the user searches.
const checkedModelReveal = scrolledIntoView.findLast(entry =>
  entry.element?.getAttribute('role') === 'option'
  && entry.element.getAttribute('aria-selected') === 'true'
  && entry.options?.block === 'nearest')
expect(checkedModelReveal?.element.textContent.includes('DeepSeek V4.1 Flash') === true,
  `opening the model catalog should scroll the checked model into view, saw ${checkedModelReveal?.element.textContent}`)
// Search works again after a query is cleared, whether by the field or by the
// clear button; the result list restarts at its best match.
const modelSearch = popup().querySelector('.db-popup-search input')
const modelRowsNow = () => [...popup().querySelectorAll('[role="option"]')]
await typeInto(modelSearch, 'gpt')
expect(modelRowsNow().length === 1 && modelRowsNow()[0].textContent.includes('GPT-6'),
  'a model query should narrow the rows to its matches')
await typeInto(modelSearch, '')
expect(modelRowsNow().length === 3, 'clearing the model query should restore the catalog')
await typeInto(modelSearch, 'flash')
expect(modelRowsNow().length === 1 && modelRowsNow()[0].textContent.includes('DeepSeek V4.1 Flash'),
  'retyping after clearing the model query should filter again')
await click(popup().querySelector('.db-popup-search button'))
expect(modelRowsNow().length === 3, 'the clear button should restore the full model catalog')
await typeInto(modelSearch, 'pro')
expect(modelRowsNow().length === 1 && modelRowsNow()[0].textContent.includes('DeepSeek V4.1 Pro'),
  'typing after the clear button should filter the catalog again')
await typeInto(modelSearch, '')
// Picking another model advances the same popup to that model's effort list,
// with the model's own default checked, instead of closing and reopening.
await click(proRow())
expect(Boolean(popup()), 'picking another model should keep the popup open on its effort list')
expect(popupPane('effortPick')?.className === 'is-active', 'the popup should advance to the effort pane')
expect(popupPane('modelPick')?.className !== 'is-active', 'the catalog tab must give way to the level tab')
expect(Boolean(popupPane('modelPick')), 'the level pane keeps a way back to the catalog')
expect([...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('Medium'))?.getAttribute('aria-selected') === 'true',
  `the new model's default level should be checked, saw ${popup().textContent}`)
const highRow = () => [...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('High'))
expect(Boolean(highRow()), 'the effort list should carry the model efforts')
await click(highRow())
expect(!popup(), 'picking an effort should close the popup')
expect(trigger('modelPick')?.textContent.includes('High'), `the pill should show the picked effort, saw ${trigger('modelPick')?.textContent}`)
// A model change drops the explicit level: the new model's own default applies,
// and a model without levels never opens an effort list at all.
await click(trigger('modelPick'))
await click([...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('DeepSeek V4.1 Flash')))
expect(!popup(), 'a model without levels should close the popup after the pick')
expect(!trigger('modelPick')?.textContent.includes('High'), 'changing the model should drop the old level')
expect(!trigger('modelPick')?.textContent.includes('·'), 'a model without levels shows no effort caption')
// Picking the model already in effect decides nothing and keeps the level.
await click(trigger('modelPick'))
await click(proRow())
await click(highRow())
await click(trigger('modelPick'))
const checkedRow = () => [...popup().querySelectorAll('[role="option"]')].find(row => row.getAttribute('aria-selected') === 'true')
await click(checkedRow())
expect(!popup(), 'picking the model already in effect should just close the popup')
expect(trigger('modelPick')?.textContent.includes('High'),
  `picking the same model must keep the level, saw ${trigger('modelPick')?.textContent}`)
// The Agent mode picker lists healthy presets, and a model that cannot compose
// is not offered; continuing a Session disables the choice.
await click(trigger('agentPick'))
expect(Boolean(popup()), 'the Agent mode picker should open its popup')
expect(![...popup().querySelectorAll('[role="option"]')].some(row => row.textContent.includes('坏掉的模式')),
  'a broken preset must not be offered')
expect(![...popup().querySelectorAll('[role="option"]')].some(row => row.textContent === 'agentDefault'),
  'the roster row that already is the default replaces the placeholder row')
const agentRow = (title) => [...popup().querySelectorAll('[role="option"]')]
  .find(row => row.querySelector('.db-popup-title-text')?.textContent === title)
for (const [title, description] of [
  ['标准模式', '处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。'],
  ['聊天模式', '接近 DeepSeek 网页端的对话体验：按需联网搜索、阅读链接后作答。不读写文件，也不运行命令。'],
  ['PTC 程序化工具调用', '包含标准模式的所有能力，更适合批量调用工具，并对结果进行筛选、整理、去重、统计或汇总的任务。'],
  ['极简模式', 'Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。'],
  ['创造模式（Cordis）', '用对话定制 DSH：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。'],
]) {
  const row = agentRow(title)
  expect(Boolean(row), `Agent picker should show ${title}`)
  expect(row?.querySelector('.db-popup-sub')?.textContent === description,
    `Agent picker should show the built-in description for ${title}`)
}
const standardRow = agentRow('标准模式')
expect(standardRow?.getAttribute('aria-selected') === 'true', 'the default preset should read as the current choice')
const creatorRow = agentRow('破甲模式')
expect(Boolean(creatorRow), 'the Agent picker should list the roster')
expect(creatorRow?.querySelector('.db-popup-sub')?.textContent === '用对话定制 DSH',
  'a custom preset should keep its own description')
await click(creatorRow)
expect(trigger('agentPick')?.textContent.includes('破甲模式'), 'the trigger should show the picked Agent mode')
expect(trigger('agentPick')?.getAttribute('title') === '用对话定制 DSH',
  'the picked custom preset should keep its own description in the trigger hint')
await click(modeButton('续接'))
expect(trigger('agentPick')?.disabled === true, 'continuing must disable the Agent mode picker')
expect(trigger('agentPick')?.textContent.includes('破甲模式'),
  `a continued Session should name the preset it recorded, saw ${trigger('agentPick')?.textContent}`)
await click(modeButton('新开'))
expect(trigger('agentPick')?.disabled === false, 'a new dispatch can choose the Agent mode again')
expect(trigger('agentPick')?.textContent.includes('破甲模式'), 'switching modes keeps the picked Agent mode')
await click(trigger('permissionPick'))
expect(Boolean(popup()), 'the permission picker should open its popup')
expect(!popup().querySelector('.db-seg'), 'the permission pill needs no pane switch')
expect(![...popup().querySelectorAll('[role="option"]')].some(row => row.textContent.includes('keepCurrent')),
  'the permission picker must not offer a keep-current row')
const permissionRow = (name) => [...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes(name))
for (const name of ['仅可查看', '工作区内修改', '完全权限', '自动审查（无沙箱）']) {
  expect(Boolean(permissionRow(name)), `permission picker should show ${name}`)
}
const defaultPermissionRow = permissionRow('默认预设')
expect(defaultPermissionRow?.getAttribute('aria-selected') === 'true',
  'the preset new sessions start with should read as the current choice')
expect(Boolean(permissionRow('每次询问')), 'the popup should list the permission presets')
await click(permissionRow('每次询问'))
expect(!popup(), 'picking a permission should close the popup')
expect(trigger('permissionPick')?.textContent.includes('每次询问'), 'the trigger should show the picked preset')
// Picking the preset the dispatch already uses drops the explicit pick again.
await click(trigger('permissionPick'))
await click(permissionRow('默认预设'))
expect(trigger('permissionPick')?.textContent.includes('默认预设'),
  'picking the effective preset again should read as the default, not stay on the old pick')
await click(trigger('permissionPick'))
await click(permissionRow('每次询问'))
expect(document.querySelector('.db-composer-ta'), 'the composer must still be mounted after using the pickers')

// 19. A second dispatch carries the picked model, effort, permission, and Agent
//     mode into the call.
await typeInto(composerTextarea(), '带上模型和权限')
await click(button('派发'))
await waitFor(() => calls.some(([name]) => name === 'prompt'), 'the picker dispatch to prompt')
await waitFor(() => calls.some(([name]) => name === 'execute'), 'the picked permission to reach the session')
const selected = calls.find(([name]) => name === 'selectModel')?.[1]
expect(selected?.provider === 'deepseek' && selected?.model === 'deepseek-v4.1-pro',
  `the dispatch should select the picked model, saw ${JSON.stringify(selected)}`)
expect(selected?.reasoningEffort === 'high', `the dispatch should carry the picked effort, saw ${JSON.stringify(selected)}`)
const created = calls.filter(([name]) => name === 'create').at(-1)?.[1]
expect(created?.agentPreset === 'creator', `a new dispatch should compose the picked Agent mode, saw ${JSON.stringify(created)}`)
const permissionCall = calls.find(([name]) => name === 'execute')?.[2]
expect(permissionCall === '/permission ask', `the dispatch should apply the picked permission, saw ${permissionCall}`)

// 20. The status filter uses the shared picker style, not a native select.
await waitFor(() => cards().some(card => card.textContent.includes('带上模型和权限')), 'the picker dispatch card')
expect(document.querySelectorAll('select').length === 0, 'the status filter must not be a native select')
const filterTrigger = document.querySelector('.db-feedzone .db-zone-head .db-control-btn')
expect(Boolean(filterTrigger), 'the feed header should carry the status filter')
await click(filterTrigger)
expect(Boolean(popup()), 'the status filter should open the shared picker popup')
const doneFilter = [...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('已完成'))
expect(Boolean(doneFilter), 'the status filter should list every bucket')
await click(doneFilter)
expect(!popup(), 'picking a status should close the filter popup')
expect(filterTrigger.textContent.includes('已完成'), 'the filter trigger should show the picked bucket')
await click(filterTrigger)
await click([...popup().querySelectorAll('[role="option"]')].find(row => row.textContent.includes('statusAll')))

// 21. The reply box carries only attach, send, and close: the Session's model
//     and permission live on the card's pills, so the box does not repeat them.
const replyCard = cards().find(card => card.textContent.includes('带上模型和权限'))
const continueButton = [...replyCard.querySelectorAll('button')].find(node => node.textContent === '继续')
expect(Boolean(continueButton), 'a finished card should offer 继续')
await click(continueButton)
const replyRow = replyCard.querySelector('.db-reply .db-actions')
expect(Boolean(replyRow), 'the reply box should carry its own action row')
expect(replyRow.querySelectorAll('.db-control').length === 0,
  'the reply box must not repeat the Session pills')
expect(Boolean(replyRow.querySelector('.db-add')), 'the reply box keeps its attach control')
const replyButtons = [...replyRow.querySelectorAll('button')].map(node => node.textContent)
expect(replyButtons.includes('发送'), `the reply box should offer 发送, saw ${JSON.stringify(replyButtons)}`)
expect(replyButtons.includes('关闭'), `the reply box should offer 关闭, saw ${JSON.stringify(replyButtons)}`)
expect(Boolean(replyCard.querySelector('.db-reply')), 'the reply box stays open')

// 21a. A reply is a prompt, so its box answers `@` and `/` exactly like the
//      composer: the menu opens above the box, and Enter takes the active row.
const replyBox = () => replyCard.querySelector('.db-reply .db-input')
const replyMenu = () => replyCard.querySelector('.db-reply .db-mention')
await typeInto(replyBox(), '@')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
expect(Boolean(replyMenu()), '@ should open the file menu in a reply box')
expect(replyCard.querySelectorAll('.db-reply .db-mention-item').length > 0,
  'the reply file menu should list the workspace files')
await typeInto(replyBox(), '/dsh')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
expect(Boolean(replyMenu()), '/ should open the command menu in a reply box')
await act(async () => {
  replyBox().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
})
await flush()
expect(replyBox().__boardInput.text().includes('dsh-code-review'),
  `Enter should take the reply skill row, saw ${JSON.stringify(replyBox().__boardInput.text())}`)
await typeInto(replyBox(), '')

// 21b. A card owns its Session's settings: its two pills write a pick straight
//      to the Session, so a failed turn can change its model and be retried on it.
const setupCard = cards().find(card => card.textContent.includes('支付重构'))
expect(Boolean(setupCard), 'the seeded card should be on screen')
const setupPills = () => [...setupCard.querySelectorAll('.db-actions .db-control')]
const setupPill = (label) => setupPills()
  .find(node => node.querySelector('.db-control-btn')?.getAttribute('aria-label') === label)
const setupPillText = (label) => setupPill(label)?.querySelector('.db-control-btn')?.textContent ?? ''
expect(setupPills().length === 2, `a card should carry two pills, saw ${setupPills().length}`)
expect(!setupPill('modelPick')?.querySelector('.db-control-label'),
  'a pill is icon + value, so it carries no leading label')
expect(setupPillText('modelPick').includes('DeepSeek V4.1 Pro'),
  `the model pill should name the Session's model, saw ${setupPillText('modelPick')}`)
expect(setupPillText('modelPick').includes('High'),
  `the model pill should name the Session's level, saw ${setupPillText('modelPick')}`)
expect(setupPillText('permissionPick').includes('自动接受编辑'),
  `the permission pill should name the Session's preset, saw ${setupPillText('permissionPick')}`)
const setupTurnsBefore = setupCard.querySelectorAll('.db-turn').length
const setupPromptsBefore = calls.filter(([name]) => name === 'prompt').length
await click(setupPill('modelPick').querySelector('.db-control-btn'))
expect(document.querySelectorAll('.db-popup').length === 1, 'the pill should open exactly one popup')
expect(document.querySelector('.db-popup').getAttribute('aria-label') === 'modelPick',
  `the popup should belong to the model pill, saw ${document.querySelector('.db-popup')?.getAttribute('aria-label')}`)
const setupPane = (label) => [...document.querySelectorAll('.db-popup .db-seg button')].find(node => node.textContent === label)
expect(document.querySelectorAll('.db-popup .db-seg button').length === 2,
  'the model pill switches between the catalog and the level list')
expect(Boolean(document.querySelector('.db-popup .db-popup-search input')),
  'the pill should open on the searchable model list')
const capsuleFlash = [...document.querySelectorAll('.db-popup [role="option"]')]
  .find(row => row.textContent.includes('DeepSeek V4.1 Flash'))
expect(Boolean(capsuleFlash), 'the pill model list should carry the catalog')
await click(capsuleFlash)
const setupWrite = calls.filter(([name]) => name === 'selectModel').at(-1)?.[1]
expect(setupWrite?.sessionId === 's1' && setupWrite?.model === 'deepseek-v4.1-flash',
  `the pill should write the pick to its own Session, saw ${JSON.stringify(setupWrite)}`)
expect(!('reasoningEffort' in (setupWrite ?? {})), 'a model pick should leave the level to the new model')
await flush()
expect(setupCard.querySelectorAll('.db-turn').length === setupTurnsBefore, 'a settings write must not add a turn')
expect(calls.filter(([name]) => name === 'prompt').length === setupPromptsBefore, 'a settings write must not send a prompt')
expect(!document.querySelector('.db-popup'), 'a model without levels closes the popup after the pick')
expect(setupPillText('modelPick').includes('DeepSeek V4.1 Flash'),
  `the pill should name the picked model, saw ${setupPillText('modelPick')}`)
expect(!setupPillText('modelPick').includes('High'), 'the old level must not survive the model change')
// The permission pill writes through the product's only permission path, and
// picking the preset the Session already runs writes nothing.
await click(setupPill('permissionPick').querySelector('.db-control-btn'))
expect(document.querySelector('.db-popup')?.getAttribute('aria-label') === 'permissionPick',
  'the second pill opens the permission list')
expect(!document.querySelector('.db-popup .db-seg'), 'the permission pill needs no pane switch')
const executeBefore = calls.filter(([name]) => name === 'execute').length
await click([...document.querySelectorAll('.db-popup [role="option"]')]
  .find(row => row.textContent.includes('自动接受编辑')))
await flush()
expect(calls.filter(([name]) => name === 'execute').length === executeBefore,
  'picking the preset the Session already runs must not write')
expect(!document.querySelector('.db-popup'), 'the pick should close the popup')
await click(setupPill('permissionPick').querySelector('.db-control-btn'))
await click([...document.querySelectorAll('.db-popup [role="option"]')]
  .find(row => row.textContent.includes('每次询问')))
const setupPermission = calls.filter(([name]) => name === 'execute').at(-1)
expect(setupPermission?.[1] === 's1' && setupPermission?.[2] === '/permission ask',
  `the pill should switch the Session preset, saw ${JSON.stringify(setupPermission)}`)
await flush()

// 22. A settings write publishes a fresh snapshot: the segmented control shows
//     the new value immediately instead of the one it had when the popover
//     opened (the board's change signature must include settings).
await click(document.querySelector('[data-db="settings-trigger"]'))
expect(Boolean(document.querySelector('.db-settings')), 'the header should open the settings popover')
expect(document.querySelector('.db-main > .db-settings') !== null,
  'the settings popover should anchor to the board column, not to the whole panel')
const settingsStyle = [...document.querySelectorAll('style[data-dsh-plugin="dsh-dispatch-board"]')]
  .map(node => node.textContent).join('\n')
expect(/\.db-main\s*\{[^}]*position:\s*relative/.test(settingsStyle),
  'the board column should be the positioning context for the settings popover')
const segButton = (label) => [...document.querySelectorAll('.db-settings .db-seg button')].find(node => node.textContent === label)
expect(Boolean(segButton('续接')), 'the settings popover should carry the default-mode control')
await click(segButton('续接'))
expect(segButton('续接').className === 'is-active', 'picking a default mode should move the active segment')
await waitFor(
  () => hostGlobal().settings?.defaultMode === 'continue',
  'the picked default mode to persist',
)
await click([...document.querySelectorAll('.db-settings-foot .db-btn')].find(node => node.textContent === '恢复默认'))
expect(segButton('新开').className === 'is-active', '恢复默认 should return the control to 新开')
await click([...document.querySelectorAll('.db-settings-foot .db-btn')].find(node => node.textContent === '关闭'))

// 22b. The optional QQ relay master switch exists only while its Host route
//      answers. It writes only the QQ plugin's state, never browser settings,
//      and a failed write leaves the shown state unchanged.
await click(document.querySelector('[data-db="settings-trigger"]'))
await flush()
expect(document.querySelector('[data-db="qq-relay"]') === null,
  'without dsh-qq-interactions the settings popover must not render the QQ relay entry')
await click(document.querySelector('[data-db="settings-trigger"]'))
boardHost.qqRelay.available = true
boardHost.qqRelay.enabled = true
boardHost.qqRelay.posts.length = 0
const settingsBeforeRelay = JSON.stringify(hostGlobal().settings)
await click(document.querySelector('[data-db="settings-trigger"]'))
await waitFor(() => document.querySelector('[data-db="qq-relay-toggle"]') !== null,
  'the QQ relay switch to appear when its Host plugin answers')
const relayToggle = () => document.querySelector('[data-db="qq-relay-toggle"]')
expect(relayToggle().getAttribute('role') === 'switch'
  && relayToggle().getAttribute('aria-checked') === 'true'
  && document.querySelector('.db-qq-relay-state')?.textContent === '已接管',
  'the switch should start from the Host reported enabled state')
await click(relayToggle())
await waitFor(() => boardHost.qqRelay.enabled === false, 'turning the QQ relay off on the Host')
expect(relayToggle().getAttribute('aria-checked') === 'false'
  && document.querySelector('.db-qq-relay-state')?.textContent === '走本地',
  'the switch should show the state acknowledged by the Host')
expect(JSON.stringify(hostGlobal().settings) === settingsBeforeRelay
  && !window.localStorage.getItem('dsh.dispatch-board.v1')?.includes('qqRelay'),
  'the QQ relay switch must not enter the browser-owned board settings')
await click(relayToggle())
await waitFor(() => boardHost.qqRelay.enabled === true, 'turning the QQ relay back on on the Host')
expect(relayToggle().getAttribute('aria-checked') === 'true', 'the switch should return to active')
boardHost.qqRelay.failNext = true
await click(relayToggle())
await waitFor(() => document.querySelector('.db-qq-relay-error') !== null,
  'a failed Host write to surface an error')
expect(relayToggle().getAttribute('aria-checked') === 'true'
  && boardHost.qqRelay.posts.join(',') === 'false,true,false',
  'a failed write must leave the switch at its previous state')
expect(document.querySelector('.db-qq-relay-error')?.textContent === '切换失败，开关保持原状态。',
  'the switch failure should explain that the switch did not change')
boardHost.qqRelay.failNext = false
boardHost.qqRelay.available = false
await click([...document.querySelectorAll('.db-settings-foot .db-btn')].find(node => node.textContent === '关闭'))

// 23. `@` lists only workspace files, inserts the native mention text, and a
//     workspace switch drops the reference while keeping the prose.
await typeInto(composerTextarea(), '')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 150)) })
await typeInto(composerTextarea(), '@')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
const atFileRows = [...document.querySelectorAll('.db-mention-item.is-file')]
expect(atFileRows.length >= 2, `@ should list workspace files, saw ${atFileRows.length}`)
expect(document.querySelectorAll('.db-mention-item.is-session').length === 0, '@ must not list sessions')
expect(document.querySelectorAll('.db-mention-item.is-workspace').length === 0, '@ must not list workspaces')

// A directory drills instead of inserting itself, with a path crumb and the
// child rows' full paths.
const srcDirRow = atFileRows.find(row => row.textContent.trim().startsWith('src/'))
expect(Boolean(srcDirRow), 'the src directory should be listed')
await act(async () => { srcDirRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await act(async () => { await new Promise(resolve => setTimeout(resolve, 200)) })
expect(composerValue() === '@src/', `picking a directory should scope to it, saw ${JSON.stringify(composerValue())}`)
expect(Boolean(document.querySelector('.db-mention')), 'picking a directory must keep the menu open')
expect(document.querySelector('.db-mention-crumb')?.textContent.includes('@src/'), 'the menu should show the current directory path')
const srcChildren = [...document.querySelectorAll('.db-mention-item.is-file')]
expect(srcChildren.some(row => row.textContent.includes('app.ts')), 'the drilled menu should list src children')
const payDirRow = srcChildren.find(row => row.textContent.trim().startsWith('pay/'))
expect(Boolean(payDirRow), 'the pay directory should be listed under src')
expect(payDirRow.textContent.includes('src/pay/'), `a child row should show its full path, saw ${JSON.stringify(payDirRow.textContent)}`)
await act(async () => { payDirRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await act(async () => { await new Promise(resolve => setTimeout(resolve, 200)) })
expect(composerValue() === '@src/pay/', `a deeper directory should scope again, saw ${JSON.stringify(composerValue())}`)
expect(document.querySelector('.db-mention-crumb')?.textContent.includes('@src/pay/'), 'the crumb should follow the drill')
const callbackRow = [...document.querySelectorAll('.db-mention-item.is-file')].find(row => row.textContent.includes('callback.ts'))
expect(Boolean(callbackRow), 'the drilled menu should list callback.ts')
expect(callbackRow.textContent.includes('src/pay/callback.ts'), 'the file row should show its full path')
await act(async () => { document.querySelector('.db-mention-up').dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await act(async () => { await new Promise(resolve => setTimeout(resolve, 200)) })
expect(composerValue() === '@src/', `the up control should return one level, saw ${JSON.stringify(composerValue())}`)

await typeInto(composerTextarea(), '@app')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 200)) })
const appFileRow = [...document.querySelectorAll('.db-mention-item.is-file')].find(row => row.textContent.includes('app.ts'))
expect(Boolean(appFileRow), 'the file candidate should be visible')
await act(async () => { appFileRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(composerValue() === '@src/app.ts', `@ should insert the path, saw ${JSON.stringify(composerValue())}`)
// The pick is one atomic chip: it reads short, sends the whole token, and is
// one unit to the caret.
const fileChip = composerTextarea().querySelector('[data-chip="file"]')
expect(Boolean(fileChip), 'a picked file should render as one chip')
expect(fileChip.getAttribute('title') === '@src/app.ts', 'the chip should carry the token the prompt sends')
expect(fileChip.textContent === 'app.ts', `the chip should read as the file name, saw ${JSON.stringify(fileChip.textContent)}`)

await typeInto(composerTextarea(), '改一下 @src/app.ts，保留这句')
const b2bWorkspaceCard = [...document.querySelectorAll('.db-ws-card')].find(node => node.textContent.includes('b2b-web'))
expect(Boolean(b2bWorkspaceCard), 'the b2b workspace card should exist')
await click(wsTargetButton(b2bWorkspaceCard))
await flush()
expect(!composerValue().includes('@'), `a workspace switch must drop @ references, saw ${JSON.stringify(composerValue())}`)
expect(composerValue().includes('改一下') && composerValue().includes('保留这句'),
  'a workspace switch must keep the prose')
const frontWorkspaceCard = [...document.querySelectorAll('.db-ws-card')].find(node => node.textContent.includes('前端骨架'))
await click(wsTargetButton(frontWorkspaceCard))
await typeInto(composerTextarea(), '')

// 24. `/` lists host commands and skills; a bare command executes without a
//     card, and a command with arguments is inserted for the user to finish.
await typeInto(composerTextarea(), '/')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
const commandRows = [...document.querySelectorAll('.db-mention-item.is-command')]
const skillRows = [...document.querySelectorAll('.db-mention-item.is-skill')]
expect(commandRows.length >= 3, `/ should list commands, saw ${commandRows.length}`)
expect(skillRows.length >= 1, `/ should list skills, saw ${skillRows.length}`)
const mentionedSections = [...document.querySelectorAll('.db-mention-section')].map(node => node.textContent)
expect(mentionedSections.includes('命令') && mentionedSections.includes('技能'),
  `the / menu should section commands and skills: ${JSON.stringify(mentionedSections)}`)
const compactRow = commandRows.find(row => row.textContent.includes('compact'))
expect(Boolean(compactRow), 'the compact command should be listed')
await act(async () => { compactRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
expect(calls.some(([name, sessionId, line]) => name === 'execute' && line === '/compact'),
  'picking a bare command should execute it')
expect(composerValue() === '', 'a bare command should not leave command text in the draft')

await typeInto(composerTextarea(), '/go')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 150)) })
const goalRow = [...document.querySelectorAll('.db-mention-item.is-command')].find(row => row.textContent.includes('goal'))
expect(Boolean(goalRow), 'the goal command should be listed after filtering')
await act(async () => { goalRow.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(composerValue() === '/goal ', `an argued command should insert its name and a space, saw ${JSON.stringify(composerValue())}`)

// Enter belongs to an open menu: the editor answers it before the plain-text
// extension would turn it into a line break, so the token is replaced.
await typeInto(composerTextarea(), '/dsh')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 200)) })
expect(Boolean(document.querySelector('.db-mention')), '/dsh should keep the menu open')
await act(async () => {
  composerTextarea().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
})
await flush()
expect(composerValue().includes('dsh-code-review'),
  `Enter over the menu should take the skill row, saw ${JSON.stringify(composerValue())}`)
expect(!composerValue().includes('\n'),
  `Enter over the menu must not also break the line, saw ${JSON.stringify(composerValue())}`)

await typeInto(composerTextarea(), '/compact')
await act(async () => {
  composerTextarea().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
})
await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
expect(calls.some(([name, sessionId, line]) => name === 'execute' && line === '/compact'),
  'a typed command sent with Cmd/Ctrl+Enter should execute, not prompt')
expect(composerValue() === '', 'a typed command should clear after execution')

await typeInto(composerTextarea(), '')

// 24. 据此新开 loads the card's setup into the composer instead of dispatching
//     the same task again: workspace, model, effort, permission, Agent mode,
//     and the card's own Session as the handoff source.
const reuseCard = cardFor('再确认两个问题')
expect(Boolean(reuseCard), 'the card used for the reuse check should exist')
const reuseButton = [...reuseCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '据此新开')
expect(Boolean(reuseButton), 'a card should offer 据此新开')
const promptsBeforeReuse = calls.filter(([name]) => name === 'prompt').length
const cardsBeforeReuse = cards().length
await click(reuseButton)
await waitFor(() => document.querySelector('.db-handoff-title')?.textContent.includes('支付重构'),
  'the card Session to become the handoff source')
expect(calls.filter(([name]) => name === 'prompt').length === promptsBeforeReuse, '据此新开 must not dispatch')
expect(cards().length === cardsBeforeReuse, '据此新开 must not create a card')
expect(document.querySelector('.db-mode.is-active')?.textContent === '新开', '据此新开 should switch to a new session')
expect(document.querySelector('.db-target')?.textContent.includes('前端骨架'), '据此新开 should load the card workspace')
expect(document.activeElement === composerTextarea(), '据此新开 should focus the composer input')
expect(trigger('modelPick')?.textContent.includes('DeepSeek V4.1 Pro'),
  `据此新开 should load the recorded model, saw ${trigger('modelPick')?.textContent}`)
expect(trigger('modelPick')?.textContent.includes('High'),
  `据此新开 should load the recorded effort, saw ${trigger('modelPick')?.textContent}`)
expect(trigger('permissionPick')?.textContent.includes('自动接受编辑'),
  `据此新开 should load the recorded permission, saw ${trigger('permissionPick')?.textContent}`)
expect(trigger('agentPick')?.textContent.includes('破甲模式'),
  `据此新开 should load the recorded Agent mode, saw ${trigger('agentPick')?.textContent}`)

// 25. 分叉 asks first, with the plain confirm while the context is under the
//     configured threshold: cancel and one confirm, nothing red.
const s1Card = cardFor('再确认两个问题')
const forkButton = () => [...s1Card.querySelectorAll('.db-actions button')].find(node => node.textContent === '分叉')
const confirmBox = () => document.querySelector('.db-confirm')
const confirmButtons = () => [...(confirmBox()?.querySelectorAll('.db-confirm-btn') ?? [])]
expect(Boolean(forkButton()), 'a card should offer 分叉')
const forksBeforeAsk = calls.filter(([name]) => name === 'fork').length
await click(forkButton())
expect(Boolean(confirmBox()), '分叉 should ask before forking')
expect(document.activeElement === confirmButtons()[0],
  `the confirm should focus its safe action, saw ${document.activeElement?.textContent}`)
expect(confirmButtons().map(node => node.textContent).join('/') === '取消/确认分叉',
  `a low-context fork should offer cancel and confirm, saw ${confirmButtons().map(node => node.textContent).join('/')}`)
expect(!confirmBox().querySelector('.db-confirm-warn'), 'the plain confirm must not paint a red recommendation')
expect(confirmBox().textContent.includes('支付重构'), 'the confirm should name the Session it forks')
// Escape and an outside click dismiss it without forking.
await act(async () => {
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
})
await flush()
expect(!confirmBox(), 'Escape should close the confirm')
expect(document.activeElement === forkButton(), 'Escape should return focus to the fork button')
await click(forkButton())
await act(async () => { document.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(!confirmBox(), 'an outside click should close the confirm')
await click(forkButton())
await click(confirmButtons().find(node => node.textContent === '取消'))
expect(!confirmBox(), '取消 should close the confirm')
expect(calls.filter(([name]) => name === 'fork').length === forksBeforeAsk, '取消 must not fork')
await click(forkButton())
await click(confirmButtons().find(node => node.textContent === '确认分叉'))
await waitFor(() => calls.filter(([name]) => name === 'fork').length === forksBeforeAsk + 1, 'the confirmed fork to run')
expect(calls.filter(([name]) => name === 'fork').at(-1)[1]?.sessionId === 's1', 'the fork should start from the card Session')

// 26. Over the threshold the same bubble turns the advice red and offers the
//     handoff alternative, which dispatches a new Session carrying the brief.
await click(document.querySelector('[data-db="settings-trigger"]'))
const thresholdInput = document.querySelector('.db-settings input[type="number"]')
expect(Boolean(thresholdInput), 'the settings popover should carry the threshold input')
// The input is uncontrolled and writes on blur, so the value goes on the node
// and the blur event carries the real target.
thresholdInput.value = '50'
await act(async () => {
  // React maps onBlur to the bubbling focusout event, not to `blur`.
  thresholdInput.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }))
})
await waitFor(
  () => hostGlobal().settings?.suggestNewAbove === 50,
  'the threshold write to persist',
)
await click([...document.querySelectorAll('.db-settings-foot .db-btn')].find(node => node.textContent === '关闭'))
await click(forkButton())
expect(Boolean(confirmBox()), 'the over-threshold fork should still ask')
expect(confirmBox().querySelector('.db-confirm-warn')?.textContent.includes('建议交接并新开'),
  'over the threshold the recommendation should be painted red')
expect(confirmBox().textContent.includes('60%'), 'the advice should name the context percentage')
const forkButtons = confirmButtons()
expect(forkButtons.map(node => node.textContent).join('/') === '取消/确认分叉/交接并新开',
  `over the threshold the bubble should offer three actions, saw ${forkButtons.map(node => node.textContent).join('/')}`)
expect(forkButtons[1].className.includes('is-danger'), 'the confirmed fork should be the red action')
expect(forkButtons[2].className.includes('is-go'), 'handing off should be the green action')
const promptsBeforeHandoff = calls.filter(([name]) => name === 'prompt').length
await click(forkButtons[2])
await waitFor(() => calls.filter(([name]) => name === 'prompt').length === promptsBeforeHandoff + 1,
  'the handoff dispatch to prompt')
const handedOff = calls.filter(([name]) => name === 'prompt').at(-1)[1]
expect(handedOff.sessionId === 's-new', '交接并新开 should create a new Session')
expect(handedOff.content[0].text.includes('【交接开始｜来自会话「支付重构」】'),
  '交接并新开 should carry the source Session brief')
expect(handedOff.content[0].text.trimEnd().endsWith('再确认两个问题'),
  'the card\'s latest turn should follow the brief')
expect(calls.filter(([name]) => name === 'fork').length === forksBeforeAsk + 1, '交接并新开 must not fork')

// 6b. The card keeps every turn; only the latest shows until it is expanded.
// The card is the one that owns the continued Session, named by its first
// prompt; a forked card can carry the same latest text.
const turnCard = cards().find(card =>
  card.querySelector('.db-card-title')?.textContent === '改一下支付回调'
  || card.querySelector('.db-card-ask')?.textContent === '改一下支付回调')
const turnsOf = () => [...turnCard.querySelectorAll('.db-turn')]
const turnsToggle = () => turnCard.querySelector('.db-turns-toggle')
expect(turnsOf().length === 1, `only the latest turn should show by default, saw ${turnsOf().length}`)
expect(turnsOf()[0].textContent.includes('再确认两个问题'), 'the latest turn is the visible one')
expect(turnsOf()[0].textContent.includes('第 3 轮'), `the turn should carry its number, saw ${turnsOf()[0].textContent.slice(0,80)} / total ${turnsOf().length}`)
expect(turnsToggle().textContent === '展开全部 3 轮', `the toggle should count the turns, saw ${turnsToggle().textContent}`)
await click(turnsToggle())
const allTurns = turnsOf()
expect(allTurns.length === 3, `expanding should reveal every turn, saw ${allTurns.length}`)
expect(allTurns[0].textContent.includes('再确认两个问题'), 'the newest turn should come first')
expect(allTurns[1].textContent.includes('再改一版'), 'the middle turn should follow')
expect(allTurns[2].textContent.includes('改一下支付回调'), 'the first turn should come last')
// The attachments belong to the turn that carried them, not to the card.
expect(allTurns[2].querySelectorAll('.db-attach-chip').length === 2, 'the first turn should keep its two attachments')
expect(!allTurns[0].querySelector('.db-attach-summary'), 'a turn with no attachments should show none')
// Each answer half belongs to its own ask.
expect(allTurns[0].textContent.includes('本轮回声：再确认两个问题'), 'the newest answer should echo its own ask')
expect(!allTurns[0].textContent.includes('本轮回声：再改一版'), 'answers must not leak between turns')
expect(allTurns[1].textContent.includes('本轮回声：再改一版'), 'the middle answer should echo its own ask')
// Older answers start folded so the history stays scannable.
expect(allTurns[2].querySelector('.db-report').classList.contains('is-collapsed'), 'an older answer should start folded')
// A later dispatch folds every card it did not dispatch into, so the newest
// answer may start folded here; it still opens on demand with its own text.
if (allTurns[0].querySelector('.db-report').classList.contains('is-collapsed')) {
  await click(allTurns[0].querySelector('.db-report-head'))
}
expect(allTurns[0].textContent.includes('本轮回声：再确认两个问题'), 'the newest answer should open on demand')
await click(allTurns[2].querySelector('.db-report-head'))
expect(allTurns[2].textContent.includes('本轮回声：改一下支付回调'), 'an older answer should open on demand')
await click(turnCard.querySelector('.db-turns-toggle'))
expect(turnsOf().length === 1, 'collapsing should go back to the latest turn')

// 6b2. The rail marks every turn in card order and stays usable while folded:
// a mark for a folded turn expands the card onto that turn, and the rail's own
// toggle folds the list without scrolling to the footer button.
const turnRail = () => turnCard.querySelector('.db-turn-rail')
const railMarks = () => [...turnCard.querySelectorAll('.db-turn-mark')]
expect(Boolean(turnRail()), 'a card with several turns should carry a rail')
expect(railMarks().length === 3, `the rail should mark every turn, saw ${railMarks().length}`)
expect(railMarks()[0].getAttribute('aria-label') === '跳到第 3 轮', 'the newest mark should lead')
expect(railMarks()[2].getAttribute('aria-label') === '跳到第 1 轮', 'the oldest mark should trail')
expect(railMarks().filter(mark => mark.classList.contains('is-hidden')).length === 2,
  'a folded card should dim the marks it does not render')
const scrolledBeforeMark = scrolledIntoView.length
await click(railMarks()[2])
const afterJump = turnsOf()
expect(afterJump.length === 3, `a folded-mark click should expand every turn, saw ${afterJump.length}`)
expect(scrolledIntoView.length > scrolledBeforeMark, 'the click should scroll to its turn')
expect(scrolledIntoView.at(-1).element.dataset.turnId === afterJump[2].dataset.turnId,
  'the click should land on the marked turn')
expect(!afterJump[2].querySelector('.db-report').classList.contains('is-collapsed'),
  'the marked turn should open its answer')
await click(turnCard.querySelector('.db-turn-rail-toggle'))
expect(turnsOf().length === 1, 'the rail toggle should fold the turns')
expect(railMarks().filter(mark => mark.classList.contains('is-hidden')).length === 2,
  'the folded rail should keep every mark')
await click(turnCard.querySelector('.db-turn-rail-toggle'))
expect(turnsOf().length === 3, 'the rail toggle should unfold the turns')
expect(turnsToggle().textContent === '收起较早的 2 轮',
  `the footer button should follow the rail, saw ${turnsToggle().textContent}`)
// Leave the card folded, the state the later scenarios assume.
await click(turnCard.querySelector('.db-turn-rail-toggle'))
expect(turnsOf().length === 1, 'the rail toggle should fold the turns again')
const singleTurnCard = cards().find(card => card !== turnCard && card.querySelectorAll('.db-turn').length === 1)
expect(Boolean(singleTurnCard), 'another card should hold a single turn')
expect(!singleTurnCard.querySelector('.db-turn-rail'), 'a one-turn card should carry no rail')

// 6c. A reply sent while the card works waits in its own queue strip, not as a
//     turn card; withdrawing it removes the row instead of leaving a tombstone.
const replyInto = async (prompt) => {
  await click([...turnCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
  await typeIntoEditor(turnCard.querySelector('.db-reply .db-input'), prompt)
  const send = [...turnCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送')
  await click(send)
}
holdPrompts = 2
await replyInto('排队一')
await replyInto('排队二')
const queueRows = () => [...turnCard.querySelectorAll('.db-queue-row')]
// The first reply is the turn the Host starts next, so it is a turn of the card
// running now; only the second one is a queue row behind it.
await waitFor(() => queueRows().length === 1, 'the second reply to wait in the queue strip')
expect(queueRows()[0].textContent.includes('排队二'), 'the strip should list the reply behind the next one')
const nextReply = [...turnCard.querySelectorAll('.db-turn')].find(node => node.textContent.includes('排队一'))
expect(Boolean(nextReply), 'the reply the Host starts next should be a turn of the card')
expect(nextReply.textContent.includes('已派发，等待结果'), 'the next reply should show its progress line, not a queue label')
expect(!nextReply.textContent.includes('排队中'), 'a reply handed to an idle Session must not read as queued')
expect(turnCard.querySelector('.db-queue-title')?.textContent.includes('1'), 'the strip should count only the waiting row')
expect(!turnCard.querySelector('.db-queue-steer'), 'a card with no running turn must not offer 插话')
expect(turnCard.getAttribute('data-status') === 'running', 'the card should show the next reply as running')
expect(calls.some(([name]) => name === 'updateQueue') === false, 'nothing should be withdrawn yet')
await click(queueRows()[0].querySelector('.db-queue-cancel'))
expect(calls.some(([name, request]) => name === 'updateQueue' && request?.action?.kind === 'remove'),
  'cancelling a queued reply should withdraw its Host row')
await waitFor(() => queueRows().length === 0, 'the withdrawn reply to leave the strip')
expect(!turnCard.textContent.includes('排队二'), 'a withdrawn reply should leave no trace')
expect(!turnCard.textContent.includes('（本轮已停止）'), 'a withdrawn reply is not a stopped turn')
expect(turnCard.getAttribute('data-status') === 'running', 'the card should still show the reply the Host starts next')
// The older queued reply still runs when the Host gets to it.
releaseHeld()
await waitFor(() => turnCard.textContent.includes('本轮回声：排队一'), 'the remaining queued reply to run')
await waitFor(() => queueRows().length === 0, 'the strip to empty once the reply starts')

// 6d. A turn the Host ends with an error reports the failure itself.
waitScript.push('error')
await dispatchInto('支付重构', '这轮会失败')
await waitFor(() => cardFor('这轮会失败')?.getAttribute('data-status') === 'failed', 'the failing turn to fail')
expect(text().includes('本轮失败'), 'the error text should be shown')

// 6d1. Retry on a landed failure continues the turn: the ask is already in the
//      transcript, so the new prompt must not repeat it.
const cardButton = (card, label) => [...card.querySelectorAll('button')].find(node => node.textContent === label)
const lastPrompt = () => promptTextOf(calls.filter(call => call[0] === 'prompt').at(-1)[1])
const promptCount = () => calls.filter(call => call[0] === 'prompt').length
const failedCard = cardFor('这轮会失败')
await click(cardButton(failedCard, '重试'))
await waitFor(() => failedCard.textContent.includes('续跑第'), 'the retry to add a continuation turn')
expect(lastPrompt().includes('继续上一轮没做完的部分'), `a landed retry should continue, saw ${lastPrompt()}`)
expect(!lastPrompt().includes('这轮会失败'), 'a landed retry must not repeat the original ask')
expect(failedCard.textContent.includes('本轮失败'), 'the failed turn should keep its error for comparison')

// 6d2. Retry for an ask that never reached the Session re-sends it verbatim.
waitScript.push('reject')
await dispatchInto('支付重构', '这条没落地')
await waitFor(() => cardFor('这条没落地')?.getAttribute('data-status') === 'failed', 'the refused prompt to fail its card')
const unlandedCard = cardFor('这条没落地')
const promptsBefore = promptCount()
await click(cardButton(unlandedCard, '重试'))
await waitFor(() => promptCount() > promptsBefore, 'the retry to reach the Host')
expect(lastPrompt() === '这条没落地', `an ask that never landed should be sent again, saw ${lastPrompt()}`)
expect(!unlandedCard.textContent.includes('续跑第'), 'an unlanded retry keeps its own turn')

// 6d2b. A card whose own turn failed while its Session kept working is not
//       reported as stopped: the Session opens a turn this card never
//       dispatched (a subagent message does exactly that), so the card keeps
//       following it until the Session is idle instead of closing on its turn.
waitScript.push('error')
await dispatchInto('接口联调', '报错后会话还在跑')
await waitFor(() => cardFor('报错后会话还在跑')?.getAttribute('data-status') === 'failed',
  'the failing turn to fail first')
const continuingCard = cardFor('报错后会话还在跑')
expect(continuingCard.textContent.includes('本轮失败'), 'the failed turn should keep its error')
await act(async () => { publishStatus('s2', undefined, true) })
await flush()
await waitFor(() => continuingCard.getAttribute('data-status') === 'running',
  'the card to follow the Session that is still working')
expect(continuingCard.textContent.includes('会话仍在继续跑'), 'the card should say the Session is still working')
expect(continuingCard.textContent.includes('本轮失败'), 'the failure stays on the turn it belongs to')
expect(!cardButton(continuingCard, '重试'),
  'a card following its Session must not offer a retry that queues behind it')
// The Session going idle settles the card back on its own failure.
await act(async () => { publishStatus('s2', undefined, false) })
await flush()
await waitFor(() => continuingCard.getAttribute('data-status') === 'failed',
  'the card to settle once the Session is idle')
expect(!continuingCard.textContent.includes('会话仍在继续跑'), 'a settled card drops the live note')

// 6d2c. Retry refuses to queue behind a Session that is still working. The ask
//       the Host refused never landed, so nothing marks its card as continued
//       and it keeps the button; pressing it must explain instead of queueing
//       the same work behind the turn already running.
await act(async () => { publishStatus('s-busy', undefined, true) })
await flush()
waitScript.push('reject')
await dispatchInto('空闲会话', '会话忙时的重试')
await waitFor(() => cardFor('会话忙时的重试')?.getAttribute('data-status') === 'failed',
  'the refused prompt to fail its card')
const busyCard = cardFor('会话忙时的重试')
const promptsBeforeBusy = promptCount()
await click(cardButton(busyCard, '重试'))
await flush()
expect(promptCount() === promptsBeforeBusy, 'a retry while the Session works must not queue a turn')
expect(text().includes('会话还在跑'), 'the refused retry should say why it did not run')
await act(async () => { publishStatus('s-busy', undefined, false) })
await flush()

// 6d3. Selecting card text offers 引用文本; the quote becomes a removable chip in
//      the composer and travels as a Markdown blockquote ahead of the ask.
const composerRail = () => document.querySelector('.db-composer .db-quote-chip')
const quoteWorkspaceTarget = wsTargetButton(wsCards().find(card => card.textContent.includes('前端骨架')))
// The target icon toggles the dispatch target, independently from the filter.
if (quoteWorkspaceTarget.getAttribute('aria-pressed') !== 'true') await click(quoteWorkspaceTarget)
await selectIn(unlandedCard.querySelector('.db-task'))
await waitFor(() => Boolean(quotePill()), 'the quote action to appear over the selection')
await click(quotePill())
await waitFor(() => Boolean(composerRail()), 'the quote chip to land in the composer')
expect(composerRail().textContent.includes('这条没落地'), 'the chip should carry the selected text')
expect(!quotePill(), 'quoting should dismiss the action')
await click([...composerRail().querySelectorAll('button')].find(node => node.getAttribute('aria-label') === '移除引用'))
expect(!composerRail(), 'the chip close control should remove the quote')
// The draft a refused dispatch left behind stays in the box; start from empty
// so this case is about a quote in an otherwise empty draft.
await typeIntoEditor(composerTextarea(), '')
await selectIn(unlandedCard.querySelector('.db-task'))
await waitFor(() => Boolean(quotePill()), 'the quote action to come back')
await click(quotePill())
await waitFor(() => Boolean(composerRail()), 'the quote chip to come back')
// A quote alone is enough to send: it is content, not a decoration on text.
await appendIntoEditor(composerTextarea(), '引用测试')
await click(modeButton('新开'))
expect(button('派发').disabled === false, 'a quoted composer with a workspace should be sendable')
const promptsBeforeQuote = promptCount()
await click(button('派发'))
await waitFor(() => promptCount() > promptsBeforeQuote, 'the quoted dispatch to reach the Host')
expect(lastPrompt().startsWith('> 这条没落地'), `the prompt should lead with the quote, saw ${lastPrompt()}`)
expect(lastPrompt().endsWith('引用测试'), 'the ask should follow the quote')
expect(!composerRail(), 'a sent quote leaves the composer')

// 6d3b. A quote lands where the caret is and stays inline there: what was
//      already written stays before it, and typing continues after it on the
//      same line. Only the prompt moves the quote onto its own block.
await typeIntoEditor(composerTextarea(), '先说一半')
await selectIn(unlandedCard.querySelector('.db-task'))
await waitFor(() => Boolean(quotePill()), 'the quote action to appear for the caret check')
await click(quotePill())
await waitFor(() => composerValue().includes('> 这条没落地'), 'the quote to land in the composer again')
const caretDraft = composerValue()
expect(caretDraft.startsWith('先说一半'),
  `the draft above the caret should stay first, saw ${JSON.stringify(caretDraft)}`)
expect(Boolean(composerTextarea().querySelector('p .db-quote-chip')),
  'the quote chip should sit inside the paragraph being typed in, not on a line of its own')
await appendIntoEditor(composerTextarea(), '接着说')
expect(composerValue().endsWith('接着说'), 'typing should continue after the quote')
expect(composerTextarea().querySelectorAll('p .db-quote-chip').length === 1,
  'the text typed after a quote should join the same paragraph')
expect(composerValue().includes('> 这条没落地\n\n接着说'),
  `the prompt should still give the quote its own block, saw ${JSON.stringify(composerValue())}`)
await typeIntoEditor(composerTextarea(), '')

// 6d4. A card with its reply box open keeps the quote beside its own draft.
const quotingReplyCard = cards().find(card => cardButton(card, '继续'))
await click(cardButton(quotingReplyCard, '继续'))
await selectIn(quotingReplyCard.querySelector('.db-task'))
await waitFor(() => Boolean(quotePill()), 'the quote action to appear inside the reply card')
await click(quotePill())
await waitFor(() => Boolean(quotingReplyCard.querySelector('.db-reply .db-quote-chip')), 'the quote to land in the reply box')
expect(quotingReplyCard.querySelector('.db-reply .db-quote-chip').textContent.includes('这条没落地'),
  'the reply box should show the quoted excerpt inside its own text')
expect(quotingReplyCard.querySelector('.db-reply .db-input').__boardInput.text().includes('> 这条没落地'),
  'the quote should already be part of the draft the box will send')
expect(!composerRail(), 'an open reply box keeps the quote out of the composer')

// 6e. A ledger written before turns existed still loads: its prompt, reply,
//     attachments, and title become turn 1 of the card.
await act(async () => { root.render(null) })
resetBoardHost()
window.localStorage.setItem('dsh.dispatch-board.v1', JSON.stringify({
  v: 3,
  threads: [{
    id: 'legacy-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '旧的卡片',
    task: '旧的第一次任务', mode: 'new', status: 'done',
    createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000,
    report: '旧的回复',
    attachments: [{ kind: 'file', name: 'old.txt', bytes: 3 }],
  }],
  settings: { defaultMode: 'new', suggestNewAbove: 75, maxHandoffChars: 3000 },
  ui: { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, view: 'dispatch' },
}))
disposeCtxEffects()
exported.apply(ctx)
await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
const migratedMain = registrations.get('main')
const migratedInjected = migratedMain.options.inject()
const legacyHost = document.createElement('div')
document.body.appendChild(legacyHost)
const legacyRoot = ReactDOMClient.createRoot(legacyHost)
await act(async () => {
  legacyRoot.render(React.createElement(migratedMain.component, {
    t: (key, params) => interpolate(key, params),
    runtime: migratedInjected.runtime,
    useWorkspaces,
    useSessions,
    useSessionStatus,
  }))
})
await flush()
// Old ledgers carry no workspace filter: normalization gives an empty filter,
// so the task area starts with the pick-a-workspace hint.
expect(legacyHost.textContent.includes('选择工作区查看任务'), 'an old ledger should default to the empty filter state')
// Selecting a workspace card is the filter action that reveals its tasks, and
// it also persists the ledger, now in the turn format.
await click([...legacyHost.querySelectorAll('.db-ws-card')].find(node => node.textContent.includes('前端骨架')))
await flush()
expect(legacyHost.textContent.includes('旧的第一次任务'), 'a pre-v4 prompt should survive the upgrade')
expect(legacyHost.textContent.includes('旧的回复'), 'its reply should survive too')
const migratedCard = legacyHost.querySelector('.db-card')
expect(Boolean(migratedCard), 'the migrated card should render')
expect(migratedCard.querySelector('.db-card-title')?.textContent === '旧的卡片', 'the stored title should be kept')
expect(migratedCard.querySelectorAll('.db-attach-chip').length === 1, 'the pre-v4 attachments should become turn 1\'s')
await waitFor(() => {
  const turn = hostTurns().find(row => row.threadId === 'legacy-1')
  return boardHost.importedAt !== null && turn?.task === '旧的第一次任务'
    && turn?.report === '旧的回复'
}, 'the ledger to be rewritten in the turn format')

// 6f. A reloaded card is resolved from the Session's own log: the turn it left
//     running is closed by its `turn/end` instead of spinning forever.
pushEvent('s-resume', 'turn/start', { turn: 1 })
pushEvent('s-resume', 'user/message', {
  role: 'user',
  source: { kind: 'user', rpcId: 'rq-resume' },
  content: [{ type: 'text', text: '断线前的一轮' }],
})
pushEvent('s-resume', 'assistant/message', {
  turn: 1,
  step: 1,
  message: { role: 'assistant', content: [{ type: 'text', text: '断线前已经跑完' }] },
})
pushEvent('s-resume', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
resetBoardHost()
window.localStorage.setItem('dsh.dispatch-board.v1', JSON.stringify({
  v: 4,
  threads: [{
    id: 'resume-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '断线前的一轮',
    mode: 'continue', sessionId: 's-resume', createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000,
    turns: [{
      id: 'resume-1:1', task: '断线前的一轮', status: 'running', createdAt: 1_700_000_000_000,
      requestId: 'rq-resume', startedAt: 1_700_000_000_000,
    }],
  }],
  settings: { defaultMode: 'new', suggestNewAbove: 75, maxHandoffChars: 3000 },
  ui: { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, workspaceFilterIds: ['w1'], view: 'dispatch' },
}))
disposeCtxEffects()
exported.apply(ctx)
await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
const resumedMain = registrations.get('main')
const resumedInjected = resumedMain.options.inject()
const resumeHost = document.createElement('div')
document.body.appendChild(resumeHost)
const resumeRoot = ReactDOMClient.createRoot(resumeHost)
await act(async () => {
  resumeRoot.render(React.createElement(resumedMain.component, {
    t: (key, params) => interpolate(key, params),
    runtime: resumedInjected.runtime,
    useWorkspaces,
    useSessions,
    useSessionStatus,
  }))
})
await flush()
await waitFor(() => resumeHost.querySelector('.db-card')?.getAttribute('data-status') === 'done',
  'the reopened card to resolve its running turn')
expect(resumeHost.textContent.includes('断线前已经跑完'), 'the turn should show the reply it already had')
expect(!resumeHost.textContent.includes('已派发，等待结果'), 'a resolved turn must not keep running')

// -- 6g. Cards the old ledger left running ---------------------------------
// Both cases below mount a fresh panel over a seeded ledger, so only one panel
// stays in the document (the earlier hosts are removed, not just unmounted).
const reseed = async (payload) => {
  for (const node of [...document.body.children]) if (node.id !== 'root') node.remove()
  disposeCtxEffects()
  resetBoardHost()
  window.localStorage.setItem('dsh.dispatch-board.v1', JSON.stringify(payload))
  exported.apply(ctx)
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
  const main = registrations.get('main')
  const injected = main.options.inject()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = ReactDOMClient.createRoot(host)
  await act(async () => {
    root.render(React.createElement(main.component, {
      t: (key, params) => interpolate(key, params),
      runtime: injected.runtime,
      useWorkspaces,
      useSessions,
      useSessionStatus,
    }))
  })
  await flush()
  return { host, root, injected }
}
const LEDGER_SHELL = {
  settings: { defaultMode: 'new', suggestNewAbove: 75, maxHandoffChars: 3000 },
  ui: { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, workspaceFilterIds: ['w1', 'w2', 'w3'], view: 'dispatch' },
}

// A v3 card left `running` by the old watcher carries no prompt identity, so no
// Session event can ever close its turn: it reports the leftover instead.
const orphan = await reseed({
  v: 3,
  threads: [{
    id: 'legacy-running', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '旧版没跑完的卡',
    task: '旧版继续之后没等到结果', mode: 'continue', status: 'running',
    createdAt: 1_700_000_000_000, updatedAt: 1_700_001_000_000,
    startedAt: 1_700_000_900_000, endedAt: 1_700_000_500_000,
    sessionId: 's-orphan',
  }],
  ...LEDGER_SHELL,
})
expect(orphan.host.querySelector('.db-card')?.getAttribute('data-status') === 'failed',
  'a migrated running card must report instead of spinning')
expect(orphan.host.textContent.includes('旧版本没有收尾'), 'the leftover turn should say why it cannot be resolved')
expect(!orphan.host.textContent.includes('已派发，等待结果'), 'a migrated running card must not keep counting elapsed time')

// The same guard covers a v4 ledger entry that lost its identities.
const lost = await reseed({
  v: 4,
  threads: [{
    id: 'lost-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '没有身份的轮',
    mode: 'continue', createdAt: 1_700_000_000_000, updatedAt: 1_700_000_500_000, sessionId: 's-lost',
    turns: [{ id: 'lost-1:1', task: '没有身份的轮', status: 'running', createdAt: 1_700_000_000_000, startedAt: 1_700_000_400_000 }],
  }],
  ...LEDGER_SHELL,
})
expect(lost.host.querySelector('.db-card')?.getAttribute('data-status') === 'failed',
  'a turn with neither a request id nor an agent turn must not keep running')

// The same ledger shape, but the Session log still holds the ending: a reloaded
// panel settles the turn with the answer the log recorded.
const recoveredSeed = Date.now()
const recovered = await reseed({
  v: 4,
  threads: [{
    id: 'recovered-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '重载后补回收尾',
    mode: 'continue', createdAt: recoveredSeed - 600_000, updatedAt: recoveredSeed, sessionId: 's-recovered',
    turns: [{
      id: 'recovered-1:4', task: '重载时已经结束的一轮', status: 'running',
      createdAt: recoveredSeed - 600_000, startedAt: recoveredSeed - 600_000,
      requestId: 'rq-recovered', promptSeq: 10, agentTurn: 4,
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => recovered.host.querySelector('.db-card')?.getAttribute('data-status') === 'done',
  'a reloaded running turn to settle from its Session log')
expect(recovered.host.textContent.includes('日志里恢复的回复'), 'the recovered answer should be shown')
expect(!recovered.host.textContent.includes('已派发，等待结果'), 'a recovered turn must not keep counting')

// An inherited turn whose Session is known idle and whose log has no ending
// settles as stopped instead of counting forever.
publishStatus('s-idle', undefined, false)
const idleSeed = Date.now()
const idleCase = await reseed({
  v: 4,
  threads: [{
    id: 'idle-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '会话空闲但日志没有收尾',
    mode: 'continue', createdAt: idleSeed - 600_000, updatedAt: idleSeed, sessionId: 's-idle',
    turns: [{
      id: 'idle-1:3', task: '日志也追不上的一轮', status: 'running',
      createdAt: idleSeed - 600_000, startedAt: idleSeed - 600_000,
      requestId: 'rq-idle', promptSeq: 20, agentTurn: 3,
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => idleCase.host.querySelector('.db-card')?.getAttribute('data-status') === 'stopped',
  'an idle Session with no recoverable ending to settle as stopped', 7000)
expect(idleCase.host.textContent.includes('面板重载后没追上'), 'the idle fallback should say why the turn was closed')
expect(!idleCase.host.textContent.includes('已派发，等待结果'), 'the idle fallback must stop the clock')

// 6g-bis. The mount scan could miss an ending written a moment later. Now that
// the Session is idle, the guard reads the log once more before calling the
// ending lost: the real reply and "done" state win over the reload notice.
// The raw log push deliberately skips the event followers, mirroring a stream
// that went quiet; only the idle guard can rescue this turn.
publishStatus('s-late', undefined, true)
const lateSeed = Date.now()
const lateCase = await reseed({
  v: 4,
  threads: [{
    id: 'late-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '空闲前补读收尾',
    mode: 'continue', createdAt: lateSeed - 600_000, updatedAt: lateSeed, sessionId: 's-late',
    turns: [{
      id: 'late-1:3', task: '日志晚一秒才有收尾的一轮', status: 'running',
      createdAt: lateSeed - 600_000, startedAt: lateSeed - 600_000,
      requestId: 'rq-late', promptSeq: 20, agentTurn: 3,
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => lateCase.host.querySelector('.db-card')?.getAttribute('data-status') === 'running',
  'the inherited turn should be running before its delayed ending arrives')
const lateAt = Date.now()
pushRawEvent('s-late', 'assistant/message', {
  turn: 3, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '迟到的收尾回复' }] },
}, lateAt)
pushRawEvent('s-late', 'turn/end', { turn: 3, reason: { kind: 'completed' } }, lateAt + 1)
await act(async () => { publishStatus('s-late', undefined, false) })
await waitFor(() => lateCase.host.querySelector('.db-card')?.getAttribute('data-status') === 'done',
  'the idle guard should re-read the log and recover the delayed ending', 7000)
expect(lateCase.host.textContent.includes('迟到的收尾回复'), 'the delayed ending should bring its real reply')
expect(!lateCase.host.textContent.includes('面板重载后没追上'), 'a recoverable ending must not show the reload notice')

// 6h. A context message the runtime injects mid-turn keeps the turn attached to
//     its card, so its reply and its `turn/end` still land there.
waitScript.push('context-then-end')
await dispatchInto('支付重构', '带上下文的一轮')
await waitFor(() => cardFor('带上下文的一轮')?.getAttribute('data-status') === 'done',
  'a turn with injected context to close')
expect(text().includes('本轮回声：带上下文的一轮'), 'the reply should land on the turn the context message interrupted')

// 6i. A reattached stream whose page starts after the turn's own boundaries
//     (cut by message count) still closes it from the event order.
const cutAt = Date.now() - 60_000
pushRawEvent('s-cut', 'assistant/message', {
  turn: 7, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '长轮里已经写了一半的结论' }] },
}, cutAt + 30_000)
pushRawEvent('s-cut', 'turn/end', { turn: 7, reason: { kind: 'completed' } }, cutAt + 31_000)
const cut = await reseed({
  v: 4,
  threads: [{
    id: 'cut-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '断线在一轮中间',
    mode: 'continue', createdAt: cutAt - 10_000, updatedAt: cutAt, sessionId: 's-cut',
    turns: [{
      id: 'cut-1:1', task: '很长的一轮', status: 'running',
      createdAt: cutAt - 10_000, startedAt: cutAt, requestId: 'rq-cut',
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => cut.host.querySelector('.db-card')?.getAttribute('data-status') === 'done',
  'a page cut after the turn boundaries to close its running turn')
expect(cut.host.textContent.includes('长轮里已经写了一半的结论'), 'the replayed assistant text should land on the turn')
expect(!cut.host.textContent.includes('已派发，等待结果'), 'a resolved turn must not keep running')

// 6k. A queued reply can be steered into the turn that is running now: the
//     row leaves the queue and its text lands inside the running turn.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '跑着的一轮')
await waitFor(() => cardFor('跑着的一轮')?.getAttribute('data-status') === 'running', 'the held turn to run')
const steerCard = cardFor('跑着的一轮')
holdPrompts = 1
await click([...steerCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
await typeIntoEditor(steerCard.querySelector('.db-reply .db-input'), '先按这个改')
await click([...steerCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => steerCard.querySelectorAll('.db-queue-row').length === 1, 'the reply to wait in the queue')
const steerButton = () => steerCard.querySelector('.db-queue-row .db-queue-steer')
expect(steerButton()?.textContent === '插话', 'a running card should offer 插话 on its queued reply')
await click(steerButton())
expect(calls.some(([name, request]) => name === 'updateQueue' && request?.action?.kind === 'steer'),
  'steering should promote the Host row')
await waitFor(() => !steerCard.querySelector('.db-queue-row'), 'the steered row to leave the queue')
await waitFor(() => steerCard.textContent.includes('插话') && steerCard.textContent.includes('先按这个改'),
  'the steered line to land in the running turn')
expect(!steerCard.textContent.includes('（本轮已停止）'), 'a steered prompt is not a stopped turn')
releaseOpenTurns()
await waitFor(() => steerCard.textContent.includes('本轮回声：跑着的一轮'), 'the held turn to finish')

// 6j. Unsent input survives leaving the panel: the board holds the draft, so a
//     remount restores the text, the attachments, and an open reply box.
const draftSeedAt = Date.now()
const draftCase = await reseed({
  v: 4,
  threads: [{
    id: 'draft-card', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '草稿测试',
    mode: 'continue', sessionId: 's1', createdAt: draftSeedAt - 60_000, updatedAt: draftSeedAt - 30_000,
    turns: [{
      id: 'draft-card:1', task: '草稿测试', status: 'done', createdAt: draftSeedAt - 60_000,
      startedAt: draftSeedAt - 60_000, endedAt: draftSeedAt - 50_000, report: '旧回复',
    }],
  }],
  ...LEDGER_SHELL,
})
const draftMain = registrations.get('main')
const draftRemount = async () => {
  await act(async () => { draftCase.root.render(null) })
  await act(async () => {
    draftCase.root.render(React.createElement(draftMain.component, {
      t: (key, params) => interpolate(key, params),
      runtime: draftCase.injected.runtime,
      useWorkspaces,
      useSessions,
      useSessionStatus,
    }))
  })
  await flush()
}
const draftPng = new window.File([new Uint8Array([137, 80, 78, 71])], 'draft.png', { type: 'image/png' })
await typeInto(composerTextarea(), '还没发出去的草稿')
await firePaste(composerTextarea(), [draftPng])
await waitFor(() => document.querySelectorAll('.db-composer .db-attach').length === 1,
  'the composer draft attachment to stage')
await draftRemount()
expect(composerValue() === '还没发出去的草稿', 'the composer text should come back after remounting')
expect(document.querySelectorAll('.db-composer .db-attach').length === 1, 'the composer attachment should come back')
expect(draftCase.host.textContent.includes('draft.png'), 'the restored attachment should keep its name')

const draftCard = draftCase.host.querySelector('.db-card')
await click([...draftCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
await typeIntoEditor(draftCard.querySelector('.db-reply .db-input'), '回复草稿')
await firePaste(draftCard.querySelector('.db-reply .db-input'), [draftPng])
await flush()
await draftRemount()
const restoredCard = draftCase.host.querySelector('.db-card')
expect(Boolean(restoredCard.querySelector('.db-reply')), 'the reply box should reopen with its draft')
expect(restoredCard.querySelector('.db-reply .db-input')?.textContent === '回复草稿', 'the reply text should come back')
expect(restoredCard.querySelectorAll('.db-reply .db-attach').length === 1, 'the reply attachment should come back')

// 6j-bis. The box seeds itself when it opens, not once per card: sending the
// restored draft clears it, and reopening must not bring that text back.
await click([...restoredCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => !restoredCard.querySelector('.db-reply'), 'the reply box to close after sending the restored draft')
await click([...restoredCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
await flush()
expect(restoredCard.querySelector('.db-reply .db-input')?.textContent === '',
  'a restored draft that was sent must not come back when the box reopens')

// 6l. A running turn's mid-step narration never stands in for its reply: a step
//     that called a tool is not the answer, so the card shows its progress line
//     alone until the turn's own answer lands.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '旁白不该当回复')
await waitFor(() => cardFor('旁白不该当回复')?.getAttribute('data-status') === 'running',
  'the narrated turn to run')
const narrationCard = cardFor('旁白不该当回复')
const narrationTurn = openTurns.at(-1)?.turn
expect(typeof narrationTurn === 'number', 'the held turn should be known to the fake Host')
pushEvent('s1', 'assistant/message', {
  turn: narrationTurn,
  step: 1,
  message: {
    role: 'assistant',
    content: [
      { type: 'text', text: '现在改卡头结构，再删掉停靠栏：' },
      { type: 'tool-call', id: 'c-narration', name: 'bash', arguments: '{}' },
    ],
  },
})
await flush()
expect(!narrationCard.querySelector('.db-report')?.textContent.includes('现在改卡头结构'),
  `a mid-turn narration must not become the reply: ${narrationCard.textContent.slice(0, 160)}`)
expect(narrationCard.querySelector('.db-live')?.textContent.includes('现在改卡头结构'),
  'a running turn should show the narration in its live process feed')
expect(narrationCard.textContent.includes('已派发，等待结果'), 'a running turn should keep its progress line')
releaseOpenTurns()
await waitFor(() => narrationCard.textContent.includes('本轮回声：旁白不该当回复'), 'the turn answer to land')
expect(!narrationCard.textContent.includes('现在改卡头结构'), 'the narration must stay out of the reply once the turn ends')
expect(!narrationCard.textContent.includes('已派发，等待结果'), 'a finished turn should drop its progress line')

// 6l-bis. A reply that was already sent must not come back when the box reopens:
//     the card outlives the box, so a seed captured once per card would restore
//     the text that just travelled as the turn's prompt.
if (!narrationCard.querySelector('.db-reply')) {
  await click([...narrationCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
  await flush()
}
await typeIntoEditor(narrationCard.querySelector('.db-reply .db-input'), '已经发出去的回复')
await click([...narrationCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => narrationCard.textContent.includes('本轮回声：已经发出去的回复'), 'the sent reply to land as its own turn')
expect(!narrationCard.querySelector('.db-reply'), 'the reply box should close once the reply is sent')
await click([...narrationCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
await flush()
expect(narrationCard.querySelector('.db-reply .db-input')?.textContent === '',
  'a sent reply must not come back when the box reopens')

// 6m. The body of an answer can travel beside the last tool call. The loop then
//     ends on a short closing sentence, and the card must keep both blocks:
//     taking only the final message loses the document the turn delivered.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '正文和收尾分开的一轮')
await waitFor(() => cardFor('正文和收尾分开的一轮')?.getAttribute('data-status') === 'running',
  'the split-answer turn to run')
const splitCard = cardFor('正文和收尾分开的一轮')
const splitTurn = openTurns.at(-1)?.turn
expect(typeof splitTurn === 'number', 'the split-answer turn should be known to the fake Host')
const splitBody = `## 结论\n\n${'正文很长。'.repeat(80)}`
pushEvent('s1', 'assistant/message', {
  turn: splitTurn,
  step: 1,
  message: {
    role: 'assistant',
    content: [
      { type: 'text', text: splitBody },
      { type: 'tool-call', id: 'c-split', name: 'present', arguments: JSON.stringify({ files: [{ path: '/repo/web-architecture-skeleton/docs/plan.md', description: '方案' }] }) },
    ],
  },
})
await flush()
releaseOpenTurns()
await waitFor(() => splitCard.querySelector('.db-report')?.textContent.includes('正文很长'),
  'the answer body written beside the tool call should survive the closing sentence')
expect(splitCard.querySelector('.db-report')?.textContent.includes('本轮回声：正文和收尾分开的一轮'),
  'the closing sentence should stay too')

// 6n. While a turn runs, its tool calls and prose scroll through the live feed:
//     a call appears as it starts, settles when its result lands, a replayed
//     event is not appended twice, and the feed is gone once the answer lands.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '过程滚动的一轮')
await waitFor(() => cardFor('过程滚动的一轮')?.getAttribute('data-status') === 'running',
  'the live-feed turn to run')
const tickerCard = cardFor('过程滚动的一轮')
expect(Boolean(tickerCard.querySelector('.db-live-now')),
  'the process block should exist from the first second of the turn, before any tool call')
const tickerTurn = openTurns.at(-1)?.turn
expect(typeof tickerTurn === 'number', 'the live-feed turn should be known to the fake Host')
const tickerArgs = JSON.stringify({ command: 'pnpm run test', description: '跑单测' })
pushEvent('s1', 'tool/call', { turn: tickerTurn, step: 1, callId: 'call-live-1', name: 'bash', arguments: tickerArgs })
await flush()
const tickerFeed = tickerCard.querySelector('.db-live')
expect(tickerFeed !== null, 'a running turn with tool activity should show its process feed')
expect(tickerFeed.querySelectorAll('.db-live-navbtn').length === 4,
  'the process feed should offer top, page-up, page-down, and bottom controls')
const resizeHandle = tickerCard.querySelector('.db-live-resize')
expect(resizeHandle !== null, 'the process box should offer a bottom resize handle')
const heightBeforeDrag = tickerCard.querySelector('.db-live-body')?.style.height
await firePointer(resizeHandle, 'pointerdown', 200)
await firePointer(resizeHandle, 'pointermove', 240)
await firePointer(resizeHandle, 'pointerup', 240)
const heightAfterDrag = tickerCard.querySelector('.db-live-body')?.style.height
expect(heightAfterDrag === '124px',
  `dragging the bottom edge 40px should grow the viewport, saw ${heightBeforeDrag} -> ${heightAfterDrag}`)
await waitFor(
  () => hostGlobal().ui?.liveHeight === 124,
  'the dragged process height to persist',
)
expect(tickerFeed.textContent.includes('运行命令') && tickerFeed.textContent.includes('跑单测'),
  `the feed should name the running call: ${tickerFeed.textContent}`)
expect(tickerFeed.querySelector('.db-live-icon [data-icon="api"]') !== null,
  'a known tool row should use the shell icon instead of the status dot')
pushEvent('s1', 'tool/result', {
  turn: tickerTurn,
  step: 1,
  message: { role: 'tool', isError: false, toolCallId: 'call-live-1', content: [{ type: 'text', text: '测试通过' }] },
})
await flush()
expect(tickerFeed.querySelectorAll('.db-live-row.is-ok').length === 1, 'a settled call should show as done')
pushEvent('s1', 'tool/call', { turn: tickerTurn, step: 1, callId: 'call-live-1', name: 'bash', arguments: tickerArgs })
await flush()
expect(tickerFeed.querySelectorAll('.db-live-row').length === 1, 'a replayed call must not be appended twice')
// A row opens on demand: its command and output are read from the log, not
// kept in the feed.
await click(tickerFeed.querySelector('.db-live-row'))
await waitFor(() => tickerFeed.querySelector('.db-live-detail-text')?.textContent.includes('pnpm run test'),
  'the opened row to read its command from the log')
expect([...tickerFeed.querySelectorAll('.db-live-detail-text')].some(node => node.textContent.includes('测试通过')),
  'the opened row should read its output from the log')
// A file-mutation result renders its diff, not the raw argument JSON.
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-edit-1',
  name: 'edit',
  arguments: JSON.stringify({ file_path: '/repo/src/app.ts', old_string: 'const a = 1', new_string: 'const a = 2' }),
})
pushEvent('s1', 'tool/result', {
  turn: tickerTurn,
  step: 1,
  message: { role: 'tool', isError: false, toolCallId: 'call-edit-1', content: [{ type: 'text', text: 'edited' }] },
  meta: { diffs: [{ path: '/repo/src/app.ts', oldText: 'const a = 1\nconst b = 2', newText: 'const a = 2\nconst b = 2' }] },
})
await flush()
const editRow = [...tickerFeed.querySelectorAll('.db-live-row')].find(row => row.textContent.includes('编辑'))
expect(Boolean(editRow), 'an edit call should show the 编辑 title')
await click(editRow)
await waitFor(() => tickerFeed.querySelector('.db-live-diff .db-diff-row'), 'the edit row to render its diff')
expect(tickerFeed.querySelector('.db-diff-row.is-del')?.textContent.includes('const a = 1'),
  'the diff should show the removed line')
expect(tickerFeed.querySelector('.db-diff-row.is-add')?.textContent.includes('const a = 2'),
  'the diff should show the added line')
// Titles and summaries follow the native vocabulary: skill name, todo
// progress, patch file, and a generic fallback for unknown tools.
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-skill-1',
  name: 'skill',
  arguments: JSON.stringify({ name: 'ego-browser' }),
})
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-todo-1',
  name: 'todo_write',
  arguments: JSON.stringify({ todos: [
    { content: '盘点现有首页视觉 token', status: 'in_progress' },
    { content: '整理可复用交互', status: 'pending' },
  ] }),
})
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-patch-1',
  name: 'apply_patch',
  arguments: JSON.stringify({ input: '*** Begin Patch\n*** Update File: src/features/landing/app.css\n@@\n-old\n+new\n*** End Patch' }),
})
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-mcp-1',
  name: 'mcp__demo__lookup',
  arguments: JSON.stringify({ query: 'abc' }),
})
await flush()
const liveRows = () => [...tickerFeed.querySelectorAll('.db-live-row')]
const skillRow = liveRows().find(row => row.textContent.includes('加载技能'))
expect(skillRow?.textContent.includes('ego-browser'), 'the skill row should name the skill')
expect(skillRow?.querySelector('[data-icon="skill"]') !== null, 'the skill row should use the skill icon')
const todoRows = () => liveRows().filter(row => row.textContent.includes('更新任务清单'))
expect(todoRows()[0]?.textContent.includes('0/2 已完成') && todoRows()[0].textContent.includes('盘点现有首页视觉 token'),
  `the todo row should show progress and the active item: ${todoRows()[0]?.textContent}`)
const patchRow = liveRows().find(row => row.textContent.includes('应用补丁'))
expect(patchRow?.textContent.includes('src/features/landing/app.css'), 'the patch row should name its file')
// The tool's file list may only arrive in the result metadata; the row fills
// its empty summary from there.
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-patch-2',
  name: 'apply_patch',
  arguments: JSON.stringify({}),
})
pushEvent('s1', 'tool/result', {
  turn: tickerTurn,
  step: 1,
  message: { role: 'tool', isError: false, toolCallId: 'call-patch-2', content: [] },
  meta: { diffs: [{ path: 'src/features/landing/footer.tsx', oldText: 'a', newText: 'b' }] },
})
await flush()
expect(liveRows().some(row => row.textContent.includes('应用补丁') && row.textContent.includes('src/features/landing/footer.tsx')),
  'a patch result should fill the file name when the call did not name one')
const mcpRow = liveRows().find(row => row.textContent.includes('工具调用'))
expect(mcpRow?.textContent.includes('abc'), 'an unknown tool should fall back to its first string argument')
// A second write reports what changed against the first.
pushEvent('s1', 'tool/call', {
  turn: tickerTurn,
  step: 1,
  callId: 'call-todo-2',
  name: 'todo_write',
  arguments: JSON.stringify({ todos: [
    { content: '盘点现有首页视觉 token', status: 'completed' },
    { content: '整理可复用交互', status: 'pending' },
    { content: '生成 HTML 预览', status: 'pending' },
  ] }),
})
await flush()
const changedTodo = todoRows().at(-1)
expect(changedTodo?.textContent.includes('新增 1') && changedTodo.textContent.includes('更新 1'),
  `the second todo row should show its changes: ${changedTodo?.textContent}`)
// Reasoning and injected context are process rows of their own.
pushEvent('s1', 'assistant/message', {
  turn: tickerTurn,
  step: 1,
  message: { role: 'assistant', content: [{ type: 'reasoning', text: '先看看当前测试状态' }] },
})
await flush()
const thinkRow = [...tickerFeed.querySelectorAll('.db-live-row')].find(row => row.textContent.includes('思考'))
expect(Boolean(thinkRow), 'the reasoning should show as a 思考 row')
await click(thinkRow)
await waitFor(() => [...tickerFeed.querySelectorAll('.db-live-detail-text')].some(node => node.textContent.includes('先看看当前测试状态')),
  'the reasoning body to load from the log')
pushEvent('s1', 'user/message', {
  turn: tickerTurn,
  step: 1,
  source: { kind: 'agent', name: 'AGENTS.md' },
  content: [{ type: 'text', text: '项目约定：先读文档再改代码。' }],
})
await flush()
const contextRow = [...tickerFeed.querySelectorAll('.db-live-row')].find(row => row.textContent.includes('上下文注入'))
expect(Boolean(contextRow), 'an injected message should show as a 上下文注入 row')
await click(contextRow)
await waitFor(() => [...tickerFeed.querySelectorAll('.db-live-detail-text')].some(node => node.textContent.includes('先读文档再改代码')),
  'the context body to load from the log')
releaseOpenTurns()
await waitFor(() => tickerCard.querySelector('.db-live') === null,
  'the process feed should be gone once the answer lands')
expect(!tickerCard.textContent.includes('跑单测'), 'the finished card should not keep the live feed')

// A later process box opens at the height the user dragged, not the old default.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '记住高度的下一轮')
await waitFor(() => cardFor('记住高度的下一轮')?.getAttribute('data-status') === 'running',
  'the next turn to run')
const rememberedCard = cardFor('记住高度的下一轮')
const rememberedTurn = openTurns.at(-1)?.turn
pushEvent('s1', 'tool/call', {
  turn: rememberedTurn,
  step: 1,
  callId: 'call-height-1',
  name: 'read',
  arguments: JSON.stringify({ path: '/repo/web-architecture-skeleton/src/pay/callback.ts' }),
})
await flush()
expect(rememberedCard.querySelector('.db-live-body')?.style.height === '124px',
  'a later process box should open at the height the user dragged')
releaseOpenTurns()

// 6o. A card reloaded mid-turn must not resurrect the narration an earlier build
//     stored as its reply: a turn that has not answered carries no answer, and the
//     stream that would refill one has nothing to replay here.
const staleAt = Date.now() - 30_000
pushEvent('s-stale', 'turn/start', { turn: 1 })
pushEvent('s-stale', 'user/message', {
  role: 'user',
  source: { kind: 'user', rpcId: 'rq-stale' },
  content: [{ type: 'text', text: '还在跑的一轮' }],
})
const stale = await reseed({
  v: 4,
  threads: [{
    id: 'stale-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '还在跑的一轮',
    mode: 'continue', createdAt: staleAt, updatedAt: staleAt, sessionId: 's-stale',
    turns: [{
      id: 'stale-1:1', task: '还在跑的一轮', status: 'running',
      createdAt: staleAt, startedAt: staleAt, requestId: 'rq-stale', report: '断线前的中途旁白',
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => stale.host.querySelector('.db-card')?.getAttribute('data-status') === 'running',
  'the reloaded running card to stay running')
expect(!stale.host.textContent.includes('断线前的中途旁白'),
  'a card reloaded mid-turn must not show a stored mid-step narration')
expect(stale.host.textContent.includes('已派发，等待结果'), 'a reloaded running turn should keep its progress line')

// 7. A finished card that is continued shows the new turn running at once, its
//    clock ticks every second, and the header counts every state on screen.
const timing = await reseed({ v: 4, threads: [], ...LEDGER_SHELL })
holdPrompts = 1
await dispatchInto('支付重构', '看计时')
const timingHost = timing.host
await waitFor(() => timingHost.querySelector('.db-card')?.getAttribute('data-status') === 'running',
  'a prompt handed to an idle Session to read as running')
const timingCard = timingHost.querySelector('.db-card')
expect(!timingCard.textContent.includes('排队中'), 'the card must not flash a queue state for a prompt that starts next')
const clockOf = () => {
  const match = /· (\d+)s/.exec(timingCard.querySelector('.db-progress')?.textContent ?? '')
  return match === null ? null : Number(match[1])
}
const firstClock = clockOf()
expect(firstClock !== null, `a running turn should show elapsed seconds: ${timingCard.querySelector('.db-progress')?.textContent}`)
await act(async () => { await new Promise(resolve => setTimeout(resolve, 1400)) })
const secondClock = clockOf()
expect(secondClock !== null && secondClock > firstClock,
  `the elapsed clock should tick every second, saw ${firstClock} then ${secondClock}`)
// A finished card beside it gives the header a second state to count.
await dispatchInto('接口联调', '另一张已完成的卡')
await waitFor(() => timingHost.textContent.includes('本轮回声：另一张已完成的卡'), 'the second card to finish')
const tallyOf = () => [...timingHost.querySelectorAll('.db-tally-item')].map(node => node.getAttribute('title'))
expect(tallyOf().includes('运行中 1'), `the tally should count the running card: ${JSON.stringify(tallyOf())}`)
expect(tallyOf().includes('已完成 1'), `the tally should count the finished card too: ${JSON.stringify(tallyOf())}`)
releaseHeld()
await waitFor(() => timingCard.getAttribute('data-status') === 'done', 'the held prompt to finish')

// 8. A parked request answered later resumes the turn's own clock: the elapsed
//    text kept counting from the prompt, not from the answer. The card here was
//    reloaded mid-turn, so only its creation time anchors the clock.
const parkedAt = Date.now() - 12_000
const parked = await reseed({
  v: 4,
  threads: [{
    id: 'parked-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '被问住的卡',
    mode: 'continue', createdAt: parkedAt, updatedAt: parkedAt, sessionId: 's-parked',
    turns: [{
      id: 'parked-1:1', task: '被问住的卡', status: 'running',
      createdAt: parkedAt, requestId: 'rq-parked',
    }],
  }],
  ...LEDGER_SHELL,
})
const parkedCard = () => parked.host.querySelector('.db-card')
await waitFor(() => parkedCard()?.getAttribute('data-status') === 'running', 'the reloaded turn to stay running')
const parkedClock = () => {
  const match = /· (\d+)s/.exec(parkedCard()?.querySelector('.db-progress')?.textContent ?? '')
  return match === null ? null : Number(match[1])
}
const beforePark = parkedClock()
expect(beforePark !== null && beforePark >= 10,
  `a reloaded running turn should count from its own creation, saw ${beforePark}`)
const parkedApproval = makeApproval('s-parked', 'Bash', { keepRunning: true })
await act(async () => { publishStatus('s-parked', parkedApproval) })
await flush()
expect(parkedCard().getAttribute('data-status') === 'needs-input', 'the parked turn should wait for the answer')
await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
await click(button('允许一次'))
await waitFor(() => parkedCard()?.getAttribute('data-status') === 'running', 'the answered turn to keep running')
const afterPark = parkedClock()
expect(afterPark !== null && afterPark > beforePark,
  `answering a request must not restart the clock, saw ${beforePark} then ${afterPark}`)

// 9. A dispatch folds every other card's answer and brings its own card into
//    view, so the new work is not buried under a page of finished replies.
const foldAt = Date.now() - 120_000
const folding = await reseed({
  v: 4,
  threads: [{
    id: 'fold-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '旧的已完成卡',
    mode: 'continue', createdAt: foldAt, updatedAt: foldAt, sessionId: 's1',
    turns: [{
      id: 'fold-1:1', task: '旧的已完成卡', status: 'done',
      createdAt: foldAt, startedAt: foldAt, endedAt: foldAt,
      report: '旧的结论还在', requestId: 'rq-fold',
    }],
  }],
  ...LEDGER_SHELL,
})
const foldedCard = () => [...folding.host.querySelectorAll('.db-card')].find(card => card.textContent.includes('旧的已完成卡'))
expect(Boolean(foldedCard()?.querySelector('.db-report')), 'a finished card should show its answer')
expect(!foldedCard().querySelector('.db-report').classList.contains('is-collapsed'),
  'a finished card starts with its answer open')
const scrollsBefore = scrolledIntoView.length
await dispatchInto('接口联调', '刚派发的任务')
const freshCard = [...folding.host.querySelectorAll('.db-card')].find(card => card.textContent.includes('刚派发的任务'))
expect(Boolean(freshCard), 'the dispatch should add its own card')
await waitFor(() => freshCard.textContent.includes('本轮回声：刚派发的任务'), 'the dispatched card to finish')
expect(foldedCard()?.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'a dispatch must fold the answers of the other cards')
expect(scrolledIntoView.length > scrollsBefore, 'a dispatch should scroll its card into view')
expect(scrolledIntoView.at(-1).element === freshCard.querySelector('[data-turn-id]'),
  'the scroll should target the turn the dispatch just created')
expect(scrolledIntoView.at(-1).element.classList.contains('is-focus-flash'),
  'the turn the dispatch landed on should pulse so the eye finds it')
expect(!freshCard.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'the dispatched card keeps its own answer open')

// The tasks header folds every card at once, including the one the last
// dispatch left open, so a page of replies collapses with one click.
const foldAll = folding.host.querySelector('.db-fold-all')
expect(Boolean(foldAll), 'the tasks header should offer a collapse-all control')
await click(foldAll)
expect(foldedCard()?.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'collapse-all should leave an already folded card folded')
expect(freshCard.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'collapse-all must fold the card the last dispatch left open')
// The same control now offers the opposite action, and taking it unfolds every
// answer again instead of folding twice.
const foldAllLabel = () => folding.host.querySelector('.db-fold-all-label')?.textContent
expect(foldAllLabel() === '展开全部', `collapse-all should turn into expand-all, saw ${foldAllLabel()}`)
await click(folding.host.querySelector('.db-fold-all'))
expect(!freshCard.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'expand-all should open the answer the dispatch folded')
expect(foldAllLabel() === '收起全部', 'expand-all should turn back into collapse-all')

// The tasks header switches the feed between full cards and a grid of tiles;
// the choice is a panel preference, so it survives a reload.
const layoutTab = (label) => folding.host.querySelector(`.db-layout-tab[aria-label="${label}"]`)
expect(Boolean(layoutTab('卡片列表')) && Boolean(layoutTab('小卡片')), 'the tasks header should offer both layouts')
await click(layoutTab('小卡片'))
expect(folding.host.querySelectorAll('.db-tile').length >= 2, `the grid should show a tile per task, saw ${folding.host.querySelectorAll('.db-tile').length}`)
expect(folding.host.querySelectorAll('.db-card').length === 0, 'the grid layout should replace the full cards')
expect(folding.host.querySelector('.db-tile')?.textContent.includes('前端骨架'),
  'a tile should name the workspace the task belongs to')
expect(folding.host.querySelector('.db-tile .db-status') !== null, 'a tile should show where the task stands')
await waitFor(
  () => hostGlobal().ui?.feedLayout === 'grid',
  'the picked layout to persist',
)
await click(layoutTab('卡片列表'))
expect(folding.host.querySelectorAll('.db-card').length >= 2, 'the card list should come back')
expect(folding.host.querySelectorAll('.db-tile').length === 0, 'the tiles should leave with the grid layout')

// A list card drags from its grip and nowhere else: an always-draggable card
// would fight text selection inside the answer.
const gripCard = folding.host.querySelector('.db-card')
const grip = gripCard.querySelector('.db-drag-handle')
expect(Boolean(grip), 'a list card should offer a drag grip')
expect(grip.getAttribute('draggable') === 'true', 'the grip itself should be the drag source')
expect(!gripCard.hasAttribute('draggable'), 'the card must not drag from anywhere else')

// 9a. A turn that finishes after another dispatch folded its card still shows
//     its answer: the result is the reason the card exists, whatever the fold
//     state was while it ran.
waitScript.push('hold-turn')
await dispatchInto('支付重构', '跑着的那一轮')
const lateCard = cardFor('跑着的那一轮')
await waitFor(() => lateCard?.getAttribute('data-status') === 'running', 'the held turn to run')
expect(lateCard.querySelector('.db-report') === null, 'a running turn has no answer yet')
await dispatchInto('接口联调', '把这一张放到最上面')
releaseOpenTurns()
await waitFor(() => lateCard.textContent.includes('本轮回声：跑着的那一轮'), 'the held turn to finish')
expect(!lateCard.querySelector('.db-report')?.classList.contains('is-collapsed'),
  'a turn that just finished must show its answer')

// 10. The card counts the Session's background jobs and can stop them from the
//     panel: one row each, one stop per row, and one action for all live rows.
const jobAt = Date.now() - 60_000
const jobCase = await reseed({
  v: 4,
  threads: [{
    id: 'job-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '后台任务的卡',
    mode: 'continue', createdAt: jobAt, updatedAt: jobAt, sessionId: 's1',
    turns: [{
      id: 'job-1:1', task: '后台任务的卡', status: 'done',
      createdAt: jobAt, startedAt: jobAt, endedAt: jobAt,
      report: '后台任务还在跑', requestId: 'rq-job',
    }],
  }],
  ...LEDGER_SHELL,
})
expect(!jobCase.host.querySelector('.db-jobs'), 'a Session with no jobs shows no badge')
expect(jobWatched.has('s1'), 'the card should watch its Session roster while mounted')
jobRows.push(
  { id: 'job-a', kind: 'bash', label: 'pnpm run build', status: 'running', startedAt: Date.now() - 42_000, output: { total: 12 } },
  { id: 'job-b', kind: 'bash', label: 'pnpm run test', status: 'completed', startedAt: Date.now() - 300_000, finishedAt: Date.now() - 200_000, detail: 'exit code: 0', output: { total: 40 } },
)
await act(async () => { publishJobs('s1') })
await flush()
const jobBadge = jobCase.host.querySelector('.db-jobs')
expect(Boolean(jobBadge), 'a Session with jobs should show the badge')
expect(jobBadge.textContent.includes('1'), 'the badge should count the running job')
expect(jobBadge.querySelectorAll('.db-dot').length === 2, 'the badge should carry one dot per state it counts')
expect((jobBadge.getAttribute('title') ?? '').includes('1 个在跑'), `the badge title should spell out both counts, saw ${jobBadge.getAttribute('title')}`)
await click(jobBadge)
const jobPop = [...document.querySelectorAll('.db-jobs-pop')].at(-1)
expect(Boolean(jobPop), 'clicking the badge should open its popover')
expect(jobPop.textContent.includes('pnpm run build'), 'the popover should list the running job')
expect(jobPop.textContent.includes('pnpm run test'), 'the popover should list the finished job')
expect(jobPop.querySelectorAll('.db-job').length === 2, 'the popover should list one row per job')
expect(jobPop.textContent.includes('已完成'), 'a settled job should name its state')
await click([...jobPop.querySelectorAll('.db-job-stop')][0])
expect(jobKills.length === 1 && jobKills[0][0] === 's1' && jobKills[0][1] === 'job-a',
  `one row stop should kill that job: ${JSON.stringify(jobKills)}`)
expect(!jobCase.host.querySelector('.db-jobs') || !jobCase.host.querySelector('.db-jobs .db-dot.is-running'),
  'the killed job should leave the running count')
jobRows.push({ id: 'job-c', kind: 'bash', label: 'pnpm run lint', status: 'running', startedAt: Date.now() - 5_000, output: { total: 3 } })
await act(async () => { publishJobs('s1') })
await flush()
if (!document.querySelector('.db-jobs-pop')) await click(jobCase.host.querySelector('.db-jobs'))
const jobPop2 = [...document.querySelectorAll('.db-jobs-pop')].find(node => node.textContent.includes('pnpm run lint'))
expect(Boolean(jobPop2), 'the newly live job should be listed')
const stopAll = jobPop2.querySelector('.db-jobs-stop-all')
expect(Boolean(stopAll), 'a live job should offer 全部停止')
await click(stopAll)
expect(jobKills.some(([, id]) => id === 'job-c'), `全部停止 should kill every live job: ${JSON.stringify(jobKills)}`)

// 10b. Filing a finished card asks the Host whether its Session still owns
//      live background jobs. Those jobs turn the click into a confirmation:
//      Cancel keeps the card and kills nothing, while Stop-and-file kills every
//      live job, waits for settlement, and only then archives the card.
const guardedAt = Date.now() - 30_000
const guarded = await reseed({
  v: 4,
  threads: [{
    id: 'file-jobs-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '带后台任务的收纳卡',
    mode: 'continue', createdAt: guardedAt, updatedAt: guardedAt, sessionId: 's2',
    turns: [{
      id: 'file-jobs-1:1', task: '带后台任务的收纳卡', status: 'done',
      createdAt: guardedAt, startedAt: guardedAt, endedAt: guardedAt, report: '回复已经完成',
    }],
  }],
  ...LEDGER_SHELL,
})
boardHost.jobs.s2 = [
  { id: 'bg-1', label: 'pnpm run dev', status: 'running' },
  { id: 'bg-2', label: 'pnpm run lint', status: 'stopping' },
  { id: 'bg-3', label: 'pnpm run test', status: 'completed' },
]
const guardedCard = () => guarded.host.querySelector('.db-card')
const jobFileDialog = () => document.querySelector('[data-db="file-jobs-dialog"]')
await click(guardedCard().querySelector('.db-file-btn'))
await waitFor(() => jobFileDialog() !== null, 'the live-job filing confirmation to open')
expect(jobFileDialog().textContent.includes('后台线程还在运行'), 'the dialog should explain why filing is held')
expect(jobFileDialog().textContent.includes('pnpm run dev') && jobFileDialog().textContent.includes('pnpm run lint'),
  'the dialog should list the live jobs')
expect(!jobFileDialog().textContent.includes('pnpm run test'), 'completed jobs are not live and stay out of the dialog')
expect(boardHost.jobKills.length === 0, 'opening the confirmation must not kill anything')
expect(Boolean(guardedCard()), 'the card must stay in the feed while the confirmation is open')
expect(hostThreads().find(thread => thread.id === 'file-jobs-1')?.filed !== true,
  'checking the jobs must not file the card')
await click([...jobFileDialog().querySelectorAll('button')].find(node => node.textContent === '取消'))
await waitFor(() => jobFileDialog() === null, 'Cancel to close the filing confirmation')
expect(Boolean(guardedCard()), 'Cancel must leave the card in the feed')
expect(boardHost.jobKills.length === 0, 'Cancel must not kill any job')
await click(guardedCard().querySelector('.db-file-btn'))
await waitFor(() => jobFileDialog() !== null, 'the filing confirmation to reopen')
await click([...jobFileDialog().querySelectorAll('button')].find(node => node.textContent === '停止并收纳'))
await waitFor(() => !guardedCard(), 'the card to leave after every live job has stopped')
expect(boardHost.jobKills.map(([, id]) => id).sort().join(',') === 'bg-1,bg-2',
  `Stop-and-file should kill exactly the live jobs, saw ${JSON.stringify(boardHost.jobKills)}`)
await waitFor(() => hostThreads().find(thread => thread.id === 'file-jobs-1')?.filed === true,
  'the stopped card to persist as filed')
expect(jobFileDialog() === null, 'the confirmation should close after filing')

// A job that has only entered `stopping` is still live: the dialog stays open
// with the remaining row and the card remains in the feed for another try.
const stuck = await reseed({
  v: 4,
  threads: [{
    id: 'file-jobs-2', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '停不下来的收纳卡',
    mode: 'continue', createdAt: guardedAt, updatedAt: guardedAt, sessionId: 's2',
    turns: [{
      id: 'file-jobs-2:1', task: '停不下来的收纳卡', status: 'done',
      createdAt: guardedAt, startedAt: guardedAt, endedAt: guardedAt, report: '回复已经完成',
    }],
  }],
  ...LEDGER_SHELL,
})
boardHost.jobs.s2 = [{ id: 'bg-stuck', label: 'npm run watch', status: 'running', stuck: true }]
await click(stuck.host.querySelector('.db-file-btn'))
await waitFor(() => jobFileDialog() !== null, 'the stuck-job confirmation to open')
await click([...jobFileDialog().querySelectorAll('button')].find(node => node.textContent === '停止并收纳'))
await waitFor(() => jobFileDialog()?.textContent.includes('还有 1 个后台线程没有退出'),
  'the dialog to report the job that did not exit')
expect(Boolean(stuck.host.querySelector('.db-card')), 'a job still live must keep the card in the feed')
expect(hostThreads().find(thread => thread.id === 'file-jobs-2')?.filed !== true,
  'a job still live must keep the card unfiled')
await click([...jobFileDialog().querySelectorAll('button')].find(node => node.textContent === '取消'))
await waitFor(() => jobFileDialog() === null, 'closing the stuck-job dialog before the next case')

// 11. A path in a turn's answer opens the panel's own viewer, on the change the
//     turn recorded, positioned at the first changed line; the content view is
//     one tab away and pages as before.
const viewAt = Date.now() - 30_000
const viewing = await reseed({
  v: 4,
  threads: [{
    id: 'view-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '文件预览的卡',
    mode: 'continue', createdAt: viewAt, updatedAt: viewAt, sessionId: 's1',
    turns: [{
      id: 'view-1:1', task: '文件预览的卡', status: 'done',
      createdAt: viewAt, startedAt: viewAt, endedAt: viewAt,
      report: '改好了 `/src/pay/callback.ts:2`，另外看 `src/other.ts`', requestId: 'rq-view',
    }],
  }],
  ...LEDGER_SHELL,
})
const fileButton = viewing.host.querySelector('.stub-file')
expect(Boolean(fileButton), 'a path in an answer should be offered as a file opener')
await click(fileButton)
const viewer = () => document.querySelector('.db-view')
expect(Boolean(viewer()), 'clicking the path should open the file viewer')
// A link that names a line lands on the content, positioned at that line.
await waitFor(() => Boolean(viewer()?.querySelector('[data-code-block]')), 'the named line to load with its content')
const activeTab = () => viewer().querySelector('.db-view-tabs [role="tab"][aria-selected="true"]')
expect((activeTab()?.textContent ?? '').includes('内容'), `a link that names a line should open on the content, saw ${activeTab()?.textContent}`)
expect(scrolledTo.length > 0, 'a named line should position the content view')
expect(viewer().querySelector('.db-modal-titles span').textContent === '/repo/web-architecture-skeleton/src/pay/callback.ts',
  `the viewer should show the resolved path, saw ${viewer().querySelector('.db-modal-titles span').textContent}`)
if (workspaceFilesV2) {
  expect(workspaceFilesCalls.some(([kind, , path]) => kind === 'stat' && path === '/src/pay/callback.ts'),
    '0.4: the viewer should first retry with the written absolute path')
  expect(workspaceFilesCalls.some(([kind, , path]) => kind === 'stat' && path === '/repo/web-architecture-skeleton/src/pay/callback.ts'),
    '0.4: a path the Host does not find must be retried as an absolute path under the workspace root')
  expect(workspaceFilesCalls.every(([, , path]) => typeof path === 'string' && path.startsWith('/')),
    '0.4: every workspaceFiles location must be absolute')
} else {
  expect(workspaceFilesCalls.some(([kind, , path]) => kind === 'stat' && path === '/src/pay/callback.ts'),
    'the viewer should first ask for the path as written')
  expect(workspaceFilesCalls.some(([kind, , path]) => kind === 'stat' && path === 'src/pay/callback.ts'),
    'a path the Host does not find must be retried from the workspace root')
}
// The turn's own change is one tab away, positioned at its first changed line.
const diffTab = () => [...viewer().querySelectorAll('.db-view-tab')].find(node => node.textContent.includes('本轮改动'))
expect(Boolean(diffTab()), 'a text file should offer its turn change')
await click(diffTab())
await waitFor(() => Boolean(viewer()?.querySelector('[data-diff-row="add"]')), 'the turn change to render')
expect(viewer().querySelector('.db-diff-row.is-add').textContent.includes('return sign(order)'),
  'the change view should show the added line')
expect(viewer().querySelector('.db-diff-row.is-del').textContent.includes('return 1'),
  'the change view should show the removed line')
expect(scrolledTo.length > 1, 'the change view should position the viewport at its first changed line')
// Content still pages the text.
const contentTab = () => [...viewer().querySelectorAll('.db-view-tab')].find(node => node.textContent === '内容')
await click(contentTab())
await waitFor(() => Boolean(viewer()?.querySelector('[data-code-block]')), 'the file content to load')
expect(viewer().querySelector('[data-code-block]').textContent.includes('export function callback'),
  'the viewer should render the file through the shell code renderer')
const moreButton = () => [...viewer().querySelectorAll('button')].find(node => node.textContent === '加载更多')
expect(Boolean(moreButton()), 'a partial file should offer 加载更多')
await click(moreButton())
await waitFor(() => (viewer()?.querySelector('[data-code-block]')?.textContent ?? '').includes('export const done'),
  'the next page to load into the same view')
await click(viewer().querySelector('.db-modal-close'))
expect(!document.querySelector('.db-view'), 'closing the viewer should dismiss it')
expect(Boolean(viewing.host.querySelector('.db-card')), 'closing the viewer must leave the card alone')

// A file this turn did not touch opens on its content, and the change tab says
// the turn changed nothing instead of looking broken.
const otherButton = () => [...viewing.host.querySelectorAll('.stub-file')].find(node => node.getAttribute('data-path') === 'src/other.ts')
expect(Boolean(otherButton()), 'every path in the answer should be an opener')
await click(otherButton())
await waitFor(() => Boolean(viewer()?.querySelector('[data-code-block]')), 'the untouched file content to load')
const otherDiffTab = () => [...viewer().querySelectorAll('.db-view-tab')].find(node => node.textContent === '本轮改动')
expect(Boolean(otherDiffTab()), 'the change tab should still be offered')
await click(otherDiffTab())
await waitFor(() => (viewer()?.querySelector('.db-view-note')?.textContent ?? '').includes('没有记录到'),
  'the change tab to explain that the turn changed nothing')
await click(viewer().querySelector('.db-modal-close'))

// 11b. A turn that changed files keeps one fixed change block; a row opens the
//      viewer with the rail of that turn's files, and the viewer searches the
//      file it shows and offers jumps between this turn's changes.
const changesRoutes = []
const changedFiles = [
  { path: 'src/pay/callback.ts', display: 'src/pay/callback.ts', added: 12, deleted: 3 },
  { path: 'src/pay/ledger.ts', display: 'src/pay/ledger.ts', added: 4, deleted: 1 },
]
const nodeFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const route = String(input)
  if (!route.startsWith('api/changes.')) return nodeFetch(input, init)
  changesRoutes.push(route)
  const body = route.startsWith('api/changes.summary')
    ? { turn: 1, files: changedFiles, total: 2, added: 16, deleted: 4 }
    : {
        kind: 'text', path: 'src/pay/callback.ts', display: 'src/pay/callback.ts', before: true, after: true, coarse: false,
        hunks: [{ oldStart: 2, oldLines: 1, newStart: 2, newLines: 2, lines: ['-return 1', '+return sign(order)', '+return commit(order)'] }],
      }
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
}
const changesAt = Date.now() - 22_000
const changeViewing = await reseed({
  v: 4,
  threads: [{
    id: 'changes-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '改动清单的卡',
    mode: 'continue', createdAt: changesAt, updatedAt: changesAt, sessionId: 's1',
    turns: [{
      id: 'changes-1:1', task: '改动清单的卡', status: 'done', agentTurn: 1,
      createdAt: changesAt, startedAt: changesAt, endedAt: changesAt,
      report: '两个文件都改了', requestId: 'rq-changes',
      changes: { seq: 7, turn: 1, files: changedFiles, total: 2, added: 16, deleted: 4 },
    }],
  }],
  ...LEDGER_SHELL,
})
await waitFor(() => Boolean(changeViewing.host.querySelector('.db-changes')), 'the turn change block to appear')
const changesBlock = () => changeViewing.host.querySelector('.db-changes')
expect(changesBlock().textContent.includes('本轮改动 2 个文件'),
  `the block should name the count, saw ${changesBlock().textContent}`)
const changeRows = [...changesBlock().querySelectorAll('.db-change-row')]
expect(changeRows.length === 2, `the block should list both files, saw ${changeRows.length}`)
expect(changeRows[0].textContent.includes('+12') && changeRows[0].textContent.includes('−3'),
  `a row should carry its own counts, saw ${changeRows[0].textContent}`)
await click(changeRows[0])
const changeViewer = () => document.querySelector('.db-view')
expect(Boolean(changeViewer()), 'a change row should open the viewer')
const rail = () => changeViewer().querySelector('.db-view-files')
expect(Boolean(rail()), 'the viewer should list the turn\'s files')
expect(rail().querySelectorAll('.db-view-file').length === 2, 'the rail should carry every changed file')
expect(changeViewer().querySelectorAll('.db-view-resize').length === 8, 'the viewer should offer eight resize grips')
expect((changeViewer().getAttribute('style') ?? '').includes('width'),
  'the viewer should place itself from its own geometry')
const ledgerRow = [...rail().querySelectorAll('.db-view-file')].find(node => node.textContent.includes('ledger.ts'))
await click(ledgerRow)
await waitFor(() => changeViewer().querySelector('.db-modal-titles strong').textContent === 'ledger.ts',
  'picking a file in the rail to switch the page')
changeViewer().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'f', metaKey: true, bubbles: true }))
await flush()
const viewFind = () => changeViewer().querySelector('.db-view-find input')
expect(Boolean(viewFind()), 'Cmd+F should open the viewer find bar')
await act(async () => { Simulate.change(viewFind(), { target: { value: 'order' } }) })
await flush()
expect((changeViewer().querySelector('.db-view-find-count')?.textContent ?? '').includes('/'),
  `the find bar should count matches, saw ${changeViewer().querySelector('.db-view-find-count')?.textContent}`)
viewFind().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await flush()
expect(!changeViewer().querySelector('.db-view-find'), 'Esc should close the viewer find bar')
await click([...changeViewer().querySelectorAll('.db-view-tab')].find(node => node.textContent === '内容'))
await waitFor(() => Boolean(changeViewer().querySelector('.db-view-nav')), 'the content tab to offer change jumps')
expect(changeViewer().querySelector('.db-view-nav-count').textContent === '1/1',
  `the jump group should count this turn\'s changes, saw ${changeViewer().querySelector('.db-view-nav-count').textContent}`)
await click(changeViewer().querySelector('.db-modal-close'))

// The change row's caret opens the OS "open with" menu; a pin turns any row
// into that kind's default rule.
await click(changeViewing.host.querySelector('.db-change-open'))
const openMenu = () => document.querySelector('.db-openmenu')
await waitFor(() => Boolean(openMenu()), 'the change row caret to open the open-with menu')
await waitFor(() => [...openMenu().querySelectorAll('.db-openmenu-row')].some(node => node.textContent.includes('Visual Studio Code')),
  'the menu to list this machine\'s applications')
await click([...openMenu().querySelectorAll('.db-openmenu-row')].find(node => node.textContent.includes('Visual Studio Code')))
await waitFor(() => calls.filter(([kind]) => kind === 'openPath').at(-1)?.[1]?.application !== undefined,
  'the application picked in the menu to open the file')
await click(changeViewing.host.querySelector('.db-change-open'))
await waitFor(() => Boolean(openMenu()), 'the menu to reopen')
const previewLine = [...openMenu().querySelectorAll('.db-openmenu-line')].find(node => node.textContent.includes('调度台预览'))
await click(previewLine.querySelector('.db-openmenu-pin'))
await waitFor(() => document.querySelector('.db-openmenu') === null, 'pinning to close the menu')
await waitFor(() => {
  return hostGlobal().settings?.openers?.kinds?.code?.target === 'preview'
}, 'pinning to store the kind rule')
globalThis.fetch = nodeFetch

// 11c. Where a clicked file goes follows the settings' open rules.
const openerAt = Date.now() - 18_000
const openerSeed = (sessionId, settings) => ({
  v: 4,
  threads: [{
    id: 'opener-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '打开方式的卡',
    mode: 'continue', createdAt: openerAt, updatedAt: openerAt, sessionId,
    turns: [{
      id: 'opener-1:1', task: '打开方式的卡', status: 'done',
      createdAt: openerAt, startedAt: openerAt, endedAt: openerAt,
      report: '看 `src/client.tsx:400`', requestId: 'rq-opener',
    }],
  }],
  ...LEDGER_SHELL,
  ...(settings === undefined ? {} : { settings: { ...LEDGER_SHELL.settings, ...settings } }),
})
const openerCase = await reseed(openerSeed('s1'))
const openerLink = () => openerCase.host.querySelector('.stub-file')
const openCalls = () => calls.filter(([kind]) => kind === 'openPath')
expect(Boolean(openerLink()), 'the reply should offer its file as an opener')
const beforeOpen = openCalls().length
await click(openerLink())
await waitFor(() => Boolean(document.querySelector('.db-view')), 'the default rule to preview inside the panel')
expect(openCalls().length === beforeOpen, 'the preview rule must not hand the file to the desktop')
await click(document.querySelector('.db-modal-close'))

// The default rule becomes the system default app.
await click(openerCase.host.querySelector('[data-db="settings-trigger"]'))
const defaultRow = () => openerCase.host.querySelector('[data-db-opener="default"]')
await waitFor(() => Boolean(defaultRow()), 'the settings to list the default rule')
const pickOpener = async (label) => {
  await click(defaultRow().querySelector('.db-select'))
  await waitFor(() => Boolean(document.querySelector('.db-select-menu')), 'the opener dropdown to open')
  await click([...document.querySelectorAll('.db-select-menu [role="option"]')].find(node => node.textContent.includes(label)))
  await flush()
}
await pickOpener('系统默认应用')
await click([...openerCase.host.querySelectorAll('.db-settings-foot button')].find(node => node.textContent === '关闭'))
await click(openerLink())
await waitFor(() => openCalls().length > beforeOpen, 'the rule to hand the file to the desktop')
const handed = openCalls().at(-1)[1]
expect(handed.path.endsWith('/src/client.tsx'), `the desktop should get the resolved path, saw ${handed.path}`)
expect(handed.application === undefined, 'the system-default rule must not name an application')

// A specific app comes from the OS list for that file, not from a hard-coded one.
await click(openerCase.host.querySelector('[data-db="settings-trigger"]'))
await pickOpener('指定应用')
const pickButton = () => [...defaultRow().querySelectorAll('button')].find(node => node.textContent === '选择应用…')
expect(Boolean(pickButton()), 'a specific-app rule should offer the app picker')
await click(pickButton())
await waitFor(() => Boolean(defaultRow().querySelector('.db-opener-app-row')), 'the OS app list to render')
await click([...defaultRow().querySelectorAll('.db-opener-app-row')].find(node => node.textContent.includes('Visual Studio Code')))
await flush()
await click([...openerCase.host.querySelectorAll('.db-settings-foot button')].find(node => node.textContent === '关闭'))
await click(openerLink())
await waitFor(() => openCalls().at(-1)[1].application !== undefined, 'the chosen application to open the file')
expect(openCalls().at(-1)[1].application === '/Applications/Visual Studio Code.app',
  `the chosen app id should travel, saw ${openCalls().at(-1)[1].application}`)

// A deployment without a desktop keeps the panel viewer instead of doing nothing.
desktopCanOpen = false
const webCase = await reseed(openerSeed('s1', { openers: { fallback: { target: 'default' } } }))
const webLink = () => webCase.host.querySelector('.stub-file')
await click(webLink())
await waitFor(() => (webCase.host.querySelector('.db-toast')?.textContent ?? '').includes('只在桌面端'),
  'the fallback to explain that only the desktop can open it')
expect(Boolean(document.querySelector('.db-view')), 'a Web deployment should fall back to the panel viewer')
desktopCanOpen = true

// 11d. A link in a reply follows the link rule; without a desktop browser the
//      system browser takes it.
const linkAt = Date.now() - 16_000
const linkCase = await reseed({
  v: 4,
  threads: [{
    id: 'link-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '链接的卡',
    mode: 'continue', createdAt: linkAt, updatedAt: linkAt, sessionId: 's1',
    turns: [{
      id: 'link-1:1', task: '链接的卡', status: 'done',
      createdAt: linkAt, startedAt: linkAt, endedAt: linkAt,
      report: '预览： http://127.0.0.1:4321/v4.html?r=2', requestId: 'rq-link',
    }],
  }],
  ...LEDGER_SHELL,
})
const systemOpened = []
const realWindowOpen = window.open
window.open = (url) => { systemOpened.push(url); return null }
await waitFor(() => Boolean(linkCase.host.querySelector('.stub-link')), 'the reply to render its link')
await click(linkCase.host.querySelector('.stub-link'))
await waitFor(() => systemOpened.length > 0, 'a link without a desktop browser to reach the system browser')
expect(systemOpened.at(-1) === 'http://127.0.0.1:4321/v4.html?r=2',
  `the link rule should hand the address out, saw ${systemOpened.at(-1)}`)
window.open = realWindowOpen

// 12. A card whose Session row has no projections still keeps its context slot,
//     and asks the Host once so the percentage appears.
const meterAt = Date.now() - 20_000
const metering = await reseed({
  v: 4,
  threads: [{
    id: 'meter-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '上下文百分比的卡',
    mode: 'continue', createdAt: meterAt, updatedAt: meterAt, sessionId: 's3',
    turns: [{
      id: 'meter-1:1', task: '上下文百分比的卡', status: 'done',
      createdAt: meterAt, startedAt: meterAt, endedAt: meterAt,
      report: '好了', requestId: 'rq-meter',
    }],
  }],
  ...LEDGER_SHELL,
})
const meterCard = () => metering.host.querySelector('.db-card')
expect(Boolean(meterCard().querySelector('.db-ctx')), 'the context slot should exist even without a projection')
await waitFor(() => (meterCard().querySelector('.db-ctx')?.textContent ?? '').includes('%'),
  'the Host projection to fill the context meter')
expect(meterCard().querySelector('.db-ctx').textContent.includes('20%'),
  `the meter should show the asked percentage, saw ${meterCard().querySelector('.db-ctx').textContent}`)

// 13. Sending a reply lands on the turn it created; a reply that has to wait
//     lands on the queue strip instead.
const focusAt = Date.now() - 25_000
const focusCase = await reseed({
  v: 4,
  threads: [{
    id: 'focus-1', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '回复定位的卡',
    mode: 'continue', createdAt: focusAt, updatedAt: focusAt, sessionId: 's1',
    turns: [{
      id: 'focus-1:1', task: '回复定位的卡', status: 'done',
      createdAt: focusAt, startedAt: focusAt, endedAt: focusAt,
      report: '先这样', requestId: 'rq-focus',
    }],
  }],
  ...LEDGER_SHELL,
})
const focusCard = () => focusCase.host.querySelector('.db-card')
const replyIntoCard = async (text) => {
  await click([...focusCard().querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
  await typeIntoEditor(focusCard().querySelector('.db-reply .db-input'), text)
  await click([...focusCard().querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
}
// The Host inbox holds both replies, so the second one really waits behind the
// first: that is the queue case the panel must land on.
holdPrompts = 2
await replyIntoCard('刚发的一轮')
await waitFor(() => focusCard().querySelector('[data-turn-id]')?.textContent.includes('刚发的一轮'), 'the new turn to render')
const lastScroll = () => scrolledIntoView.at(-1)?.element
expect(lastScroll()?.getAttribute('data-turn-id') !== null,
  `sending should scroll the new turn into view, saw ${lastScroll()?.className}`)
expect(lastScroll()?.textContent.includes('刚发的一轮'), 'the scroll target should be the turn just created')
await replyIntoCard('排队的一轮')
await waitFor(() => focusCard().querySelector('[data-db-queue]'), 'the queued reply to join the strip')
expect(lastScroll()?.hasAttribute('data-db-queue') === true,
  `a queued reply should scroll its queue strip into view, saw ${lastScroll()?.className}`)
releaseHeld()

// 6p. Leaving the board to read a Session unmounts the panel; coming back must
//     not change which answers are open. The fold state lives on the board, not
//     in the card's own mount, so both directions survive the round trip.
const foldSeedAt = Date.now()
const foldCase = await reseed({
  v: 4,
  threads: [
    {
      id: 'fold-a', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '折叠甲', mode: 'continue',
      createdAt: foldSeedAt - 90_000, updatedAt: foldSeedAt - 60_000,
      turns: [{
        id: 'fold-a:1', task: '折叠甲', status: 'done', createdAt: foldSeedAt - 90_000,
        startedAt: foldSeedAt - 90_000, endedAt: foldSeedAt - 60_000, report: '甲的回复',
      }],
    },
    {
      id: 'fold-b', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '折叠乙', mode: 'continue',
      createdAt: foldSeedAt - 80_000, updatedAt: foldSeedAt - 50_000,
      turns: [{
        id: 'fold-b:1', task: '折叠乙', status: 'done', createdAt: foldSeedAt - 80_000,
        startedAt: foldSeedAt - 80_000, endedAt: foldSeedAt - 50_000, report: '乙的回复',
      }],
    },
  ],
  ...LEDGER_SHELL,
})
const foldMain = registrations.get('main')
const foldRemount = async () => {
  await act(async () => { foldCase.root.render(null) })
  await act(async () => {
    foldCase.root.render(React.createElement(foldMain.component, {
      t: (key, params) => interpolate(key, params),
      runtime: foldCase.injected.runtime,
      useWorkspaces,
      useSessions,
      useSessionStatus,
    }))
  })
  await flush()
}
const foldCards = () => [...foldCase.host.querySelectorAll('.db-card')]
const isFolded = card => card.querySelector('.db-report')?.classList.contains('is-collapsed') === true
expect(foldCards().length === 2 && foldCards().every(card => !isFolded(card)),
  'both finished answers should start open')
await click(foldCase.host.querySelector('.db-fold-all'))
expect(foldCards().every(card => isFolded(card)), 'collapse-all should fold both cards')
await foldRemount()
expect(foldCards().every(card => isFolded(card)),
  'returning to the board must keep the answers the user folded')
await click(foldCase.host.querySelector('.db-fold-all'))
expect(foldCards().every(card => !isFolded(card)), 'expand-all should open both cards again')
await foldRemount()
expect(foldCards().every(card => !isFolded(card)),
  'returning to the board must keep the answers the user opened')

// --- workspace management --------------------------------------------------
// The board owns creation, naming, attached directories, and removal; the Host
// owns the canonical paths, so the panel must echo whatever the routes returned.
const mgmtCards = () => [...document.querySelectorAll('.db-ws-card')]
const mgmtDialog = () => document.querySelector('.db-ws-modal')
const mgmtButtons = () => [...(mgmtDialog()?.querySelectorAll('.db-modal-foot button') ?? [])]
const mgmtPrimary = () => mgmtButtons().find(node => node.classList.contains('is-primary'))
const mgmtSecondary = () => mgmtButtons().find(node => !node.classList.contains('is-primary'))
const mgmtAddDir = () => mgmtDialog()?.querySelector('.db-dir-add button')
const mgmtMenuRows = () => [...(document.querySelector('.db-wsmenu')?.querySelectorAll('.db-openmenu-row') ?? [])]

expect(mgmtCards().length === 3, 'three workspaces should be set up')
expect(document.querySelector('[data-db="workspace-create"]') !== null, 'the zone header should offer a create control')

// Create one workspace with a display name and two attached directories.
await click(document.querySelector('[data-db="workspace-create"]'))
expect(mgmtDialog() !== null, 'the create dialog should open')
const createInputs = mgmtDialog().querySelectorAll('.db-text-input')
await typeInto(createInputs[0], '/repo/new-app')
await typeInto(createInputs[1], '新项目')
nextPickedPath = '/repo/new-app-web'
await click(mgmtAddDir())
nextPickedPath = '/repo/new-app-server'
await click(mgmtAddDir())
expect(mgmtDialog().querySelectorAll('.db-dir-row').length === 2, 'two attached directories should be listed')
await click(mgmtPrimary())
expect(mgmtCards().length === 4, 'creating a workspace should add a card')
expect(boardHost.roots['/repo/new-app']?.length === 2, 'both attached directories should be saved')
expect(mgmtCards().some(card => card.textContent.includes('新项目')), 'the display name should apply')
expect(mgmtCards().find(card => card.querySelector('[data-db="ws-target-toggle"]')?.getAttribute('aria-pressed') === 'true')?.textContent.includes('新项目') === true,
  'the new workspace should become the dispatch target')
expect(document.querySelector('.db-ws-dirs') !== null, 'the card should mark attached directories')
// The filter is a separate state: adding the new card to it is a card-body
// click, and the choice persists like every other workspace filter change.
const newWorkspaceCard = () => mgmtCards().find(card => card.textContent.includes('新项目'))
const newWorkspaceId = newWorkspaceCard().dataset.workspaceId
await click(newWorkspaceCard())
await waitFor(() => (hostGlobal().ui?.workspaceFilterIds ?? []).includes(newWorkspaceId),
  'the new workspace filter selection to persist')

// The card menu renames the workspace and keeps the dialog open on conflict.
await click([...document.querySelectorAll('.db-ws-cell')].at(-1).querySelector('.db-ws-more'))
expect(mgmtMenuRows().length >= 2, 'the card menu should offer its actions')
await click(mgmtMenuRows()[0])
expect(mgmtDialog() !== null, 'rename should open a dialog')
await typeInto(mgmtDialog().querySelector('.db-text-input'), 'b2b-web')
await click(mgmtPrimary())
expect(mgmtDialog() !== null && mgmtDialog().querySelector('.db-ws-form-error').textContent.length > 0,
  'a taken name should stay in the dialog with a message')
await typeInto(mgmtDialog().querySelector('.db-text-input'), '新项目二')
await click(mgmtPrimary())
expect(mgmtCards().some(card => card.textContent.includes('新项目二')), 'the renamed workspace should be in the list')

// Read-only is a real choice: the Host stores it, and it is never granted.
await click([...document.querySelectorAll('.db-ws-cell')].at(-1).querySelector('.db-ws-more'))
await click(mgmtMenuRows()[1])
expect(mgmtDialog() !== null && mgmtDialog().querySelectorAll('.db-dir-row').length === 2,
  'the directory dialog should list the attached directories')
const firstRowModes = mgmtDialog().querySelectorAll('.db-dir-row')[0].querySelectorAll('.db-dir-mode')
await click(firstRowModes[1])
await click(mgmtPrimary())
expect(boardHost.roots['/repo/new-app']?.[0]?.mode === 'ro', 'the read-only choice should reach the Host')

// Removing the workspace keeps the folder and clears the selection.
await click([...document.querySelectorAll('.db-ws-cell')].at(-1).querySelector('.db-ws-more'))
await click(mgmtMenuRows().at(-1))
expect(mgmtDialog() !== null, 'remove should ask for confirmation')
await click(mgmtPrimary())
expect(mgmtCards().length === 3, 'removing the workspace should drop its card')
expect(document.querySelector(`.db-ws-card[data-workspace-id="${newWorkspaceId}"]`) === null,
  'removing the workspace should drop its card')
await waitFor(() => !(hostGlobal().ui?.workspaceFilterIds ?? []).includes(newWorkspaceId),
  'removing a workspace should clear its filter id')
expect(document.querySelector('[data-db="ws-target-toggle"][aria-pressed="true"]') === null,
  'removing the targeted workspace should clear the dispatch target')
expect(boardHost.roots['/repo/new-app'] !== undefined, 'removing a workspace should keep its directory list')

// The management list offers the same actions in one place.
await click(document.querySelector('.db-ws-manage'))
expect(mgmtDialog() !== null && mgmtDialog().querySelectorAll('.db-manage-row').length === 3,
  'the management dialog should list every workspace')
await click(mgmtButtons().at(-1))
expect(mgmtDialog() === null, 'closing the management dialog should unmount it')

// The built-in browser is desktop-only: the entry must be visible, disabled,
// and it must not mount a carrier or create a guest on the Web shell.
const browserButton = document.querySelector('[data-db="browser-trigger"]')
expect(browserButton !== null, 'the board should offer the browser entry')
expect(browserButton.disabled === true, 'the browser entry should be disabled without the desktop host')
await click(browserButton)
expect(document.querySelector('.dbb-frame') === null, 'a disabled browser entry must not mount the carrier')
expect(document.querySelector('webview') === null, 'no guest should be created on the Web shell')
expect(
  Object.keys(window.localStorage).every(key => !key.startsWith('db-browser.')),
  'a disabled browser entry must not persist browser state',
)

// ---------------------------------------------------------------------------
// Todo view (B3/B4): CRUD, preview, direct implementation, report snapshots
// ---------------------------------------------------------------------------

/** The open todo-dialog popup, or null when the dialog owns no open picker. */
const todoPopup = () => document.querySelector('.db-popup')
const todoPickerTrigger = (name) => todoField(name)?.querySelector('.db-control-btn')
/** Pick a value through the same ControlPicker path a click uses. */
const chooseTodo = async (name, value) => {
  const trigger = todoPickerTrigger(name)
  expect(Boolean(trigger), `the todo ${name} field should be a ControlPicker`)
  await click(trigger)
  const popup = todoPopup()
  expect(Boolean(popup), `opening the todo ${name} picker should mount its popup`)
  const row = [...popup.querySelectorAll('[role="option"]')]
    .find(node => node.getAttribute('data-value') === value)
  expect(Boolean(row), `the todo ${name} picker should offer ${value}`)
  await click(row)
  expect(!todoPopup(), `picking ${name}=${value} should close the popup`)
}

/** Toggle a checkbox through the click React listens for. */
const setChecked = async (element, checked) => {
  if (!element) throw new Error('checkbox is missing')
  if (element.checked === checked) return
  await act(async () => { element.click() })
  await flush()
}

const todoDialog = () => document.querySelector('.db-modal')
const todoField = (name) => todoDialog()?.querySelector(`[data-db="todo-field-${name}"]`)
const todoCard = (id) => document.querySelector(`.db-todo-card[data-todo-id="${id}"]`)
const todoAction = (card, action) => card?.querySelector(`[data-db="${action}"]`)
const todoSendButton = () => document.querySelector('.db-composer-bar .db-btn.is-primary')

await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => document.querySelector('[data-db="todo-view"]') !== null, 'the todo view should mount')
await waitFor(() => document.querySelector('[data-db="todo-view"] .db-empty') !== null, 'the todo view should start empty')
expect(document.querySelector('[data-db="todo-view"] .db-empty strong') !== null,
  'an empty todo list should explain itself')

// A new todo goes through the one dialog; an empty goal stays there with a reason.
await click(document.querySelector('[data-db="todo-new"]'))
await waitFor(() => todoDialog() !== null, 'the new-todo dialog should open')
expect(todoDialog().querySelectorAll('textarea').length >= 4, 'the dialog should offer the brief fields')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await flush()
expect(todoDialog() !== null && todoDialog().querySelector('.db-ws-form-error').textContent.length > 0,
  'an empty goal should keep the dialog open with an error')

await typeInto(todoField('goal'), '让登录流程恢复正常')
await typeInto(todoField('title'), '修复登录流程')
await typeInto(todoField('context'), '错误在 src/auth.ts，最近改动了 token 校验')
await typeInto(todoField('prohibitions'), '不要改 DSH 源码')
await typeInto(todoField('acceptance'), 'npm test 全绿')
expect(todoDialog().querySelectorAll('select').length === 0,
  'the todo editor should replace every native select with the shared picker')
for (const name of ['workspace', 'model', 'effort', 'agent', 'permission']) {
  expect(Boolean(todoPickerTrigger(name)), `the todo ${name} field should use the panel picker trigger`)
}

// Workspace: the picker searches the label and the path as an in-order subsequence.
await click(todoPickerTrigger('workspace'))
expect(todoPopup()?.getAttribute('aria-label') === 'todoFieldWorkspace', 'the workspace picker should carry its listbox name')
expect(Boolean(todoPopup()?.querySelector('.db-popup-search input')), 'the workspace picker should expose fuzzy search')
// The modal stops mousedown in React's bubble phase; blank clicks inside it
// still have to dismiss an open picker through the capture listener.
await act(async () => { todoDialog().dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true })) })
await flush()
expect(!todoPopup(), 'clicking blank space inside the todo modal should close the picker')
expect(todoDialog() !== null, 'dismissing the picker must not close the todo dialog')
await click(todoPickerTrigger('workspace'))
await typeInto(todoPopup().querySelector('.db-popup-search input'), '前骨')
await flush()
let workspaceRows = [...todoPopup().querySelectorAll('[role="option"]')]
expect(workspaceRows.length === 1 && workspaceRows[0].getAttribute('data-value') === 'w1',
  'an in-order character query like 前骨 should fuzzy-match 前端骨架')
await typeInto(todoPopup().querySelector('.db-popup-search input'), 'skel')
await flush()
workspaceRows = [...todoPopup().querySelectorAll('[role="option"]')]
expect(workspaceRows.length === 1 && workspaceRows[0].getAttribute('data-value') === 'w1',
  'a path fragment should match the workspace path')
await typeInto(todoPopup().querySelector('.db-popup-search input'), 'zzzz')
await flush()
expect(todoPopup()?.querySelector('.db-popup-empty')?.textContent.includes('todoWorkspaceSearchEmpty') === true,
  'an unmatched workspace query should say so')
await typeInto(todoPopup().querySelector('.db-popup-search input'), '')
await flush()
await click([...todoPopup().querySelectorAll('[role="option"]')].find(row => row.getAttribute('data-value') === 'w1'))
expect(!todoPopup(), 'picking the workspace should close the popup')
expect(todoPickerTrigger('workspace')?.textContent.includes('前端骨架') === true,
  'the workspace trigger should show the picked workspace')

// Model: the same in-order fuzzy rule as the composer catalog.
await click(todoPickerTrigger('model'))
expect(todoPopup()?.getAttribute('aria-label') === 'todoFieldModel', 'the model picker should carry its listbox name')
expect(Boolean(todoPopup()?.querySelector('.db-popup-search input')), 'the model picker should expose fuzzy search')
const todoModelReveal = scrolledIntoView.findLast(entry =>
  entry.element?.getAttribute('role') === 'option'
  && entry.element.getAttribute('aria-selected') === 'true'
  && entry.options?.block === 'nearest')
expect(todoModelReveal?.element.textContent.includes('todoDefault') === true,
  `opening the todo model picker should scroll its checked option into view, saw ${todoModelReveal?.element.textContent}`)
await typeInto(todoPopup().querySelector('.db-popup-search input'), 'v4pro')
await flush()
const modelRows = [...todoPopup().querySelectorAll('[role="option"]')]
expect(modelRows.length === 1 && modelRows[0].getAttribute('data-value') === 'deepseek/deepseek-v4.1-pro',
  'an in-order model query like v4pro should find the Pro route')
await typeInto(todoPopup().querySelector('.db-popup-search input'), '')
expect([...todoPopup().querySelectorAll('[role="option"]')].length > 1,
  'clearing the todo model query should restore the catalog')
await typeInto(todoPopup().querySelector('.db-popup-search input'), 'v4pro')
const retypedModelRows = [...todoPopup().querySelectorAll('[role="option"]')]
expect(retypedModelRows.length === 1 && retypedModelRows[0].getAttribute('data-value') === 'deepseek/deepseek-v4.1-pro',
  'retyping after clearing the todo model query should filter again')
await click(retypedModelRows[0])
expect(!todoPopup(), 'picking the model should close the popup')
expect(todoPickerTrigger('model')?.textContent.includes('DeepSeek V4.1 Pro') === true,
  'the model trigger should show the picked model')

await chooseTodo('effort', 'high')
expect(todoPickerTrigger('effort')?.textContent.includes('High') === true,
  'the effort trigger should show the picked level')
await chooseTodo('permission', 'workspace-write')
await chooseTodo('agent', 'standard')
expect(todoField('report').checked === true, 'the report switch should default to on')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the dialog should close after the todo is saved')

const createdTodo = boardHost.todos.find(todo => todo.title === '修复登录流程')
expect(Boolean(createdTodo), 'the todo should reach the Host store')
expect(createdTodo.goal === '让登录流程恢复正常', 'the goal should be stored verbatim')
expect(createdTodo.context === '错误在 src/auth.ts，最近改动了 token 校验', 'the context should be stored')
expect(createdTodo.prohibitions === '不要改 DSH 源码' && createdTodo.acceptance === 'npm test 全绿',
  'the prohibitions and acceptance should be stored')
expect(createdTodo.workspaceId === 'w1' && createdTodo.workspacePath === '/repo/web-architecture-skeleton',
  'the workspace selection should snapshot both id and path')
expect(createdTodo.policy.model === 'deepseek/deepseek-v4.1-pro' && createdTodo.policy.effort === 'high',
  'the model and effort should be stored')
expect(createdTodo.policy.permission === 'workspace-write' && createdTodo.policy.agentPreset === 'standard',
  'the permission and agent preset should be stored')
expect(createdTodo.policy.report.enabled === true && createdTodo.policy.report.templateId === 'builtin:standard',
  'the report switch and default template id should be stored')
expect(createdTodo.source.kind === 'manual' && createdTodo.rerunnable === false, 'panel adds are manual and not rerunnable')
await waitFor(() => todoCard(createdTodo.id) !== null, 'the created todo should render as a card')
let todoCardNow = todoCard(createdTodo.id)
expect(todoCardNow.getAttribute('data-todo-state') === 'idle', 'a fresh todo should derive to not started')
expect(todoCardNow.textContent.includes('修复登录流程') && todoCardNow.textContent.includes('让登录流程恢复正常'),
  'the card should show the title and goal')
expect(todoCardNow.textContent.includes('前端骨架'), 'the card should show the workspace name')
expect(todoCardNow.querySelector('.db-todo-runs') === null, 'a fresh todo has no run history')

// Edit only changes what it sends: new title and acceptance survive a reload of the card.
await click(todoAction(todoCardNow, 'todo-edit'))
await waitFor(() => todoDialog() !== null, 'the edit dialog should open')
await typeInto(todoField('title'), '修复登录流程（已修订）')
await typeInto(todoField('acceptance'), 'npm test 全绿，登录回归通过')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the edit dialog should close')
expect(boardHost.todos[0].title === '修复登录流程（已修订）'
  && boardHost.todos[0].acceptance === 'npm test 全绿，登录回归通过', 'the edit should patch the Host record')
await waitFor(() => todoCard(createdTodo.id)?.textContent.includes('修复登录流程（已修订）') === true,
  'the card should show the edited title')
todoCardNow = todoCard(createdTodo.id)

// 「细化」 opens a read-only refinement task card. Its FIRST turn carries the
// refinement prompt and the full brief; it creates no TodoRun and no status.
const callsBeforeRefine = calls.length
const threadsBeforeRefine = [...boardHost.threads.values()].length
await click(todoAction(todoCardNow, 'todo-refine'))
await waitFor(() => boardHost.todoRefinements.length === 1, 'refine should create a refinement record')
await waitFor(() => typeof boardHost.todoRefinements[0]?.threadId === 'string', 'the refinement should bind its task card')
const refinement = boardHost.todoRefinements[0]
expect(document.querySelector('[data-db="todo-view"]') === null, 'refine should switch to the dispatch view')
expect(refinement.status === 'active' && refinement.todoId === createdTodo.id && refinement.baseRev === createdTodo.rev,
  'the refinement should be active and snapshot the todo rev')
expect(boardHost.todoRuns.length === 0, 'a refinement must not create a TodoRun')
const refineCalls = calls.slice(callsBeforeRefine)
const refinePromptCall = refineCalls.find(([name]) => name === 'prompt')
expect(Boolean(refinePromptCall), 'the refinement should send its first turn')
const refineFirstText = refinePromptCall[1].content[0].text
expect(refineFirstText.includes('# 调度台待办：细化'), 'the first refinement turn carries the refinement prompt')
expect(refineFirstText.includes('修复登录流程（已修订）') && refineFirstText.includes('让登录流程恢复正常')
  && refineFirstText.includes('错误在 src/auth.ts') && refineFirstText.includes('不要改 DSH 源码')
  && refineFirstText.includes('npm test 全绿，登录回归通过'), 'the first refinement turn carries the full brief')
expect(refineFirstText.includes('不要修改工作区文件') && refineFirstText.includes('dispatch_todo 工具的 propose'),
  'the refinement prompt states the read-only boundary and the proposal route')
expect(!refineFirstText.includes('完成后请在最后一条消息按以下格式汇报：'), 'refinement must not ask for an implementation report')
expect(refineCalls.some(([name, request]) => name === 'create'
  && request?.workspaceId === 'w1' && request?.agentPreset === 'standard'),
  'the refinement Session composes with the todo workspace and agent preset')
expect(refineCalls.some(([name, request]) => name === 'selectModel'
  && request.sessionId === 's-new' && request.provider === 'deepseek'
  && request.model === 'deepseek-v4.1-pro' && request.reasoningEffort === 'high'),
  'refinement applies the todo model and effort')
expect(refineCalls.some(([name, sessionId, line]) => name === 'execute' && sessionId === 's-new'
  && line === '/permission read-only'), 'refinement switches the Session to the native read-only preset')
await waitFor(() => document.querySelector(`.db-card[data-thread-id="${refinement.threadId}"]`) !== null,
  'the refinement should render as a task card in the dispatch feed')
await waitFor(() => document.querySelector('[data-db="refine-implement"]') !== null,
  'the refinement card should offer 开始实施')
let refineCard = document.querySelector(`.db-card[data-thread-id="${refinement.threadId}"]`)
expect(refineCard.querySelector('[data-db="refine-badge"]')?.textContent === '细化', 'the card should be marked 细化')
expect(refineCard.querySelector('[data-db="refine-bar"]').textContent.includes('修复登录流程（已修订）'),
  'the refinement card should carry a todo chip')
await waitFor(() => [...boardHost.threads.values()].length === threadsBeforeRefine + 1,
  'the refinement task card should reach the debounced ledger write')
const refineThread = [...boardHost.threads.values()].find(thread => thread.id === refinement.threadId)
expect(refineThread?.title === '修复登录流程（已修订）' && refineThread?.workspaceId === 'w1',
  'the refinement card title and workspace come from the todo')

// A later reply is the user's own text: no second prompt envelope is injected.
await waitFor(() => refineCard.getAttribute('data-status') === 'done', 'the first refinement turn should settle')
await click([...refineCard.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
await typeIntoEditor(refineCard.querySelector('.db-reply .db-input'), '先补充一个点：回归测试要覆盖 token 过期')
const replyPromptCount = calls.filter(([name]) => name === 'prompt').length
await click([...refineCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => calls.filter(([name]) => name === 'prompt').length === replyPromptCount + 1,
  'a refinement reply should send exactly one prompt')
const replyCall = calls.filter(([name]) => name === 'prompt').at(-1)
expect(replyCall[1].content[0].text === '先补充一个点：回归测试要覆盖 token 过期',
  'a later refinement reply is sent verbatim with no prompt envelope')
expect(calls.filter(([name]) => name === 'prompt').at(-1)[1].content.some(part => part.type === 'text' && part.text.includes('## 你要做的事')) === false,
  'the refinement instructions are not injected on later turns')
await waitFor(() => refineCard.getAttribute('data-status') === 'done', 'the refinement reply turn should settle')

// A pending model proposal renders as a per-field confirm card. Accepting it
// writes the brief through the Host; the card then disappears.
const proposalRev = boardHost.todos[0].rev
boardHost.todoProposals.unshift({
  v: 1, id: 'proposal-smoke-1', todoId: createdTodo.id, refinementId: refinement.id,
  sessionId: refinement.sessionId, baseRev: proposalRev, createdAt: Date.now(), updatedAt: Date.now(),
  status: 'pending',
  changes: [
    { field: 'context', before: boardHost.todos[0].context, after: '错误在 src/auth.ts 的 token 刷新分支' },
    { field: 'acceptance', before: boardHost.todos[0].acceptance, after: 'npm test 全绿，登录回归通过，补 token 过期用例' },
  ],
})
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(createdTodo.id) !== null, 'the todo view should come back with the pending proposal')
await waitFor(() => todoAction(todoCard(createdTodo.id), 'todo-refine').textContent === '继续细化',
  'an active refinement should turn the button into 继续细化')
await click(todoAction(todoCard(createdTodo.id), 'todo-refine'))
await waitFor(() => document.querySelector('[data-db="todo-proposal"]') !== null,
  'the pending brief proposal should render as a confirm card on the refinement card')
refineCard = document.querySelector(`.db-card[data-thread-id="${refinement.threadId}"]`)
let proposalCard = refineCard.querySelector('[data-db="todo-proposal"]')
// The proposal is part of the dialogue: the composer is already open and the
// full before/after diff is opt-in, so it does not read as a final brief.
expect(refineCard.querySelector('.db-reply') !== null,
  'a pending proposal should keep the refinement composer open without clicking 继续')
expect(refineCard.querySelector('[data-db="proposal-reply-hint"]') !== null,
  'the open composer should say the proposal is not written yet')
expect(proposalCard.querySelectorAll('[data-field]').length === 0,
  'a new proposal should start as a summary, not dump every field')
expect(proposalCard.querySelector('[data-db="proposal-summary"]').textContent.includes('上下文')
  && proposalCard.querySelector('[data-db="proposal-summary"]').textContent.includes('验收标准')
  && proposalCard.querySelector('[data-db="proposal-summary"]').textContent.includes('尚未写入待办'),
  'the summary should name the changed fields and say nothing is written yet')
expect(proposalCard.querySelector('[data-db="proposal-continue"]') !== null,
  'the proposal should offer a direct way back to the composer')
expect(proposalCard.querySelector('[data-db="proposal-reject"]').textContent === '这版先不用',
  'dismissing a proposal should say it declines this version, not cancel the conversation')
expect([...refineCard.querySelectorAll('.db-actions button')].every(node => node.textContent !== '继续'),
  'the generic 继续 toggle should stay hidden while the composer is open')
await click(proposalCard.querySelector('[data-db="proposal-continue"]'))
await click(proposalCard.querySelector('[data-db="proposal-toggle"]'))
await waitFor(() => proposalCard.querySelectorAll('[data-field]').length === 2,
  'opening the comparison should reveal both changed fields')
expect(proposalCard.textContent.includes('错误在 src/auth.ts，最近改动了 token 校验')
  && proposalCard.textContent.includes('错误在 src/auth.ts 的 token 刷新分支'),
  'the expanded comparison should show the old value and the proposed value per field')
expect(proposalCard.textContent.includes('补 token 过期用例'), 'the expanded comparison should show the proposed acceptance')
await click(proposalCard.querySelector('[data-db="proposal-toggle"]'))
await waitFor(() => proposalCard.querySelectorAll('[data-field]').length === 0,
  'the comparison should collapse back to the summary')
expect(boardHost.todos[0].context === '错误在 src/auth.ts，最近改动了 token 校验',
  'a pending proposal must not change the todo before confirmation')

// Replying while the proposal is pending is feedback, not acceptance: the old
// draft loses its confirm action and the composer stays open for the next one.
const feedbackBefore = calls.length
await typeIntoEditor(refineCard.querySelector('.db-reply .db-input'), '验收标准再补一句：覆盖 token 过期用例')
await click([...refineCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => calls.slice(feedbackBefore).some(([name]) => name === 'prompt'),
  'replying under a pending proposal should send a follow-up prompt')
await waitFor(() => refineCard.getAttribute('data-status') === 'done', 'the feedback turn should settle')
await waitFor(() => proposalCard.getAttribute('data-proposal-superseded') === 'true',
  'a proposal followed by a newer turn should be marked superseded')
expect(proposalCard.textContent.includes('已被后续讨论取代'),
  'the superseded proposal should explain that later discussion replaced it')
expect(proposalCard.querySelector('[data-db="proposal-accept"]') === null,
  'a superseded proposal must not offer its outdated confirm action')
expect(refineCard.querySelector('.db-reply') !== null, 'the composer should stay open after sending feedback')
expect(boardHost.todos[0].context === '错误在 src/auth.ts，最近改动了 token 校验',
  'sending feedback must not write the pending proposal')

// The model now submits a fresh proposal based on that feedback. The Host
// supersedes the previous draft; its fields again start collapsed.
boardHost.todoProposals[0].status = 'superseded'
const freshProposalRev = boardHost.todos[0].rev
boardHost.todoProposals.unshift({
  v: 1, id: 'proposal-smoke-2', todoId: createdTodo.id, refinementId: refinement.id,
  sessionId: refinement.sessionId, baseRev: freshProposalRev, createdAt: Date.now(), updatedAt: Date.now(),
  status: 'pending',
  changes: [
    { field: 'context', before: boardHost.todos[0].context, after: '错误在 src/auth.ts 的 token 刷新分支' },
    { field: 'acceptance', before: boardHost.todos[0].acceptance, after: 'npm test 全绿，登录回归通过，补 token 过期用例' },
  ],
})
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(createdTodo.id) !== null, 'the todo view should reload the fresh proposal')
await click(todoAction(todoCard(createdTodo.id), 'todo-refine'))
await waitFor(() => document.querySelector('[data-db="todo-proposal"]')?.getAttribute('data-proposal-id') === 'proposal-smoke-2',
  'the fresh proposal should replace the superseded draft')
refineCard = document.querySelector(`.db-card[data-thread-id="${refinement.threadId}"]`)
proposalCard = refineCard.querySelector('[data-db="todo-proposal"]')
expect(proposalCard.querySelectorAll('[data-field]').length === 0,
  'the fresh proposal should start collapsed again')
await click(proposalCard.querySelector('[data-db="proposal-toggle"]'))
await waitFor(() => proposalCard.querySelectorAll('[data-field]').length === 2,
  'the fresh proposal should list both changed fields when opened')
await click(proposalCard.querySelector('[data-db="proposal-accept"]'))
await waitFor(() => boardHost.todos[0].context === '错误在 src/auth.ts 的 token 刷新分支',
  'confirming the proposal should write the todo brief through the Host')
expect(boardHost.todos[0].acceptance === 'npm test 全绿，登录回归通过，补 token 过期用例'
  && boardHost.todos[0].rev === proposalRev + 1, 'confirmation applies every field and bumps the todo rev')
expect(boardHost.todoProposals[0].status === 'accepted', 'the accepted proposal stays as the audit record')
await waitFor(() => document.querySelector('[data-db="todo-proposal"]') === null,
  'the confirm card should disappear after it is accepted')
refineCard = document.querySelector(`.db-card[data-thread-id="${refinement.threadId}"]`)
expect(refineCard.querySelector('.db-reply') !== null,
  'the composer should stay open after confirming so refinement can continue')

// Saying exactly “实施” in the refinement card is an application command: it
// switches the live Session to the todo policy and starts one same-thread run.
expect(document.querySelector('[data-db="refine-implement"]').disabled === false,
  '开始实施 should be available once the refinement turn settles')
await typeIntoEditor(refineCard.querySelector('.db-reply .db-input'), '实施')
const commandsBeforeImplement = calls.length
await click([...refineCard.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
await waitFor(() => boardHost.todoRuns.length === 1, 'saying 实施 should create one implementation run')
await waitFor(() => boardHost.todoRuns[0].status === 'succeeded', 'the converted implementation run should succeed')
const refineRun = boardHost.todoRuns[0]
expect(refineRun.launch === 'refine' && refineRun.trigger === 'manual' && refineRun.refinementId === refinement.id,
  'the same-session run records launch=refine and its refinement id')
expect(refineRun.threadId === refinement.threadId && refineRun.sessionId === refinement.sessionId
  && typeof refineRun.startTurnId === 'string', 'the implementation run stays on the refinement thread and Session')
expect(refineRun.brief.title === '修复登录流程（已修订）' && refineRun.brief.goal === '让登录流程恢复正常',
  'the same-session run snapshots the todo brief')
expect(refineRun.brief.context === '错误在 src/auth.ts 的 token 刷新分支'
  && refineRun.brief.acceptance === 'npm test 全绿，登录回归通过，补 token 过期用例',
  'the same-session run uses the confirmed brief, not the refinement snapshot')
expect(refineRun.policy.permission === 'workspace-write' && refineRun.policy.agentPreset === 'standard',
  'the same-session run uses the todo implementation policy')
expect(refineRun.report?.includes('结论：完成') === true, 'the converted run stores its report snapshot')
const implementCalls = calls.slice(commandsBeforeImplement)
const implementPrompt = implementCalls.find(([name]) => name === 'prompt')
expect(Boolean(implementPrompt), 'saying 实施 should send the implementation prompt, not the literal word')
expect(implementPrompt[1].content[0].text.startsWith('# 调度台待办：修复登录流程（已修订）'),
  'the implementation prompt replaces the literal 实施 command')
expect(implementPrompt[1].content[0].text.includes('完成后请在最后一条消息按以下格式汇报：'),
  'the converted implementation run gets the normal report instructions')
expect(implementCalls.some(([name, sessionId, line]) => name === 'execute' && sessionId === 's-new'
  && line === '/permission workspace-write'), 'the live Session permission switches to the todo implementation preset')
await waitFor(() => boardHost.todoRefinements[0].status === 'converted'
  && boardHost.todoRefinements[0].runId === refineRun.id, 'the refinement record should be marked converted')
expect(refineCard.querySelector('[data-db="refine-switch"]')?.textContent.includes('权限已切换'),
  'the card should make the permission switch visible')
expect(boardHost.todos[0].stage === 'open', 'a refinement-derived implementation run must not mark the todo done')
const threadsAfterImplement = [...boardHost.threads.values()].filter(thread => thread.id === refineRun.threadId)
expect(threadsAfterImplement.length === 1, 'the implementation reuses the refinement card instead of adding another')

// Back in the todo view the card derives "implemented" from the successful run.
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(createdTodo.id) !== null, 'the todo card should be back after the converted run')
todoCardNow = todoCard(createdTodo.id)
expect(todoCardNow.getAttribute('data-todo-state') === 'implemented', 'a successful run derives 已实施 while still open')
expect(todoCardNow.querySelectorAll('.db-todo-run').length === 1, 'the card should list the run history')
expect(todoCardNow.querySelector('.db-todo-run').getAttribute('data-run-status') === 'succeeded',
  'the run row should show the mapped run status')
expect(todoCardNow.querySelector('.db-todo-report')?.textContent.includes('结论：完成') === true,
  'the run row should expose the report snapshot')
expect(todoAction(todoCardNow, 'todo-launch').disabled === true,
  'rerunnable=false should block another implementation after success')
expect(todoAction(todoCardNow, 'todo-refine').disabled === false,
  'refinement stays available after a successful implementation')
expect(todoAction(todoCardNow, 'todo-blocked') !== null, 'the card should say why it is blocked')

// "查看过程" jumps back to the dispatch card (or its Session) that owns the run.
await click(todoAction(todoCardNow, 'todo-process'))
await waitFor(() => document.querySelector('[data-db="todo-view"]') === null, 'view process should switch to dispatch')
expect(cardFor('修复登录流程（已修订）') !== null, 'view process should reveal the dispatch card of the run')
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(createdTodo.id) !== null, 'return to the todo view')

// Marking rerunnable opens the direct path: the primary button creates a new
// Session, sends the composed prompt with the todo policy, and leaves a run.
await click(todoAction(todoCard(createdTodo.id), 'todo-edit'))
await waitFor(() => todoDialog() !== null, 'the edit dialog should open for the switch')
await setChecked(todoField('rerunnable'), true)
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the edit dialog should close after enabling rerunnable')
await waitFor(() => todoAction(todoCard(createdTodo.id), 'todo-launch').disabled === false,
  'rerunnable=true should unlock the direct button')

const callsBeforeDirect = calls.length
const threadsBeforeDirect = [...boardHost.threads.values()].length
await click(todoAction(todoCard(createdTodo.id), 'todo-launch'))
await waitFor(() => boardHost.todoRuns.length === 2, 'the direct button should create one more run')
await waitFor(() => boardHost.todoRuns[0].status === 'succeeded', 'the direct run should follow its turn to succeeded')
const directRun = boardHost.todoRuns[0]
expect(directRun.launch === 'direct' && directRun.trigger === 'manual', 'the primary button records launch=direct')
expect(directRun.prompt.startsWith('# 调度台待办：修复登录流程（已修订）'), 'the direct prompt is the composed todo prompt')
expect(directRun.prompt.includes('让登录流程恢复正常') && directRun.prompt.includes('补充：先写回归测试。') === false,
  'the direct prompt uses the full goal and never an old preview edit')
expect(directRun.prompt.endsWith(STANDARD_REPORT_TEMPLATE.body), 'the direct prompt ends with the built-in template')
expect(directRun.brief.context === '错误在 src/auth.ts 的 token 刷新分支'
  && directRun.brief.acceptance === 'npm test 全绿，登录回归通过，补 token 过期用例'
  && directRun.brief.workspaceId === 'w1', 'the direct run snapshots the latest confirmed todo brief')
expect(directRun.policy.model === 'deepseek/deepseek-v4.1-pro' && directRun.policy.effort === 'high'
  && directRun.policy.permission === 'workspace-write' && directRun.policy.agentPreset === 'standard'
  && directRun.policy.report.enabled === true && directRun.policy.report.template.id === 'builtin:standard',
  'the direct run snapshots every policy field and template')
expect(directRun.threadId !== refineRun.threadId, 'each implementation gets its own thread')
await waitFor(() => [...boardHost.threads.values()].length === threadsBeforeDirect + 1,
  'the direct dispatch thread should reach the debounced ledger write')
expect([...boardHost.threads.values()].length === threadsBeforeDirect + 1, 'the direct run creates a new thread')
const directThread = [...boardHost.threads.values()].find(thread => thread.id === directRun.threadId)
expect(directThread?.title === '修复登录流程（已修订）', 'the direct card title is the todo title, not the prompt line')
expect(directRun.report?.includes('结论：完成') === true, 'the direct run also stores the final reply snapshot')
const directCalls = calls.slice(callsBeforeDirect)
expect(directCalls.some(([name, request]) => name === 'selectModel'
  && request.provider === 'deepseek' && request.model === 'deepseek-v4.1-pro'
  && request.reasoningEffort === 'high'), 'the direct run applies the todo model/effort')
expect(directCalls.some(([name, sessionId, line]) => name === 'execute' && line === '/permission workspace-write'),
  'the direct run applies the todo permission preset')
expect(directCalls.some(([name, opts]) => name === 'create' && opts?.agentPreset === 'standard'),
  'the direct run composes its fresh Session with the todo agent preset')
expect(boardHost.todos[0].stage === 'open', 'a direct successful run also leaves the todo open')
await waitFor(() => todoCard(createdTodo.id)?.querySelectorAll('.db-todo-run').length === 2,
  'both runs should show in the history')
expect(todoAction(todoCard(createdTodo.id), 'todo-launch').disabled === false,
  'rerunnable=true keeps the button usable after another success')

// A todo without a workspace is visibly "not ready" and cannot start; editing
// the workspace later makes the same card implementable.
await click(document.querySelector('[data-db="todo-new"]'))
await waitFor(() => todoDialog() !== null, 'the new-todo dialog should open for the no-workspace case')
await typeInto(todoField('goal'), '没有工作区的待办')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the no-workspace todo should save')
const noWorkspaceTodo = boardHost.todos.find(todo => todo.goal === '没有工作区的待办')
expect(Boolean(noWorkspaceTodo) && !('workspaceId' in noWorkspaceTodo), 'the todo should be stored without a workspace')
await waitFor(() => todoCard(noWorkspaceTodo.id) !== null, 'the no-workspace todo should render')
let noWorkspaceCard = todoCard(noWorkspaceTodo.id)
expect(noWorkspaceCard.querySelector('[data-db="todo-workspace"]').className.includes('is-not-ready'), 'it should be marked not ready')
expect(noWorkspaceCard.querySelector('[data-db="todo-workspace"]').textContent.includes('todoNotReady'),
  'the not-ready label should be rendered')
expect(todoAction(noWorkspaceCard, 'todo-launch').disabled === true,
  'a todo without a workspace must not start implementation')
expect(todoAction(noWorkspaceCard, 'todo-refine').disabled === false,
  'a todo without a workspace can still start refinement')
// The refinement path needs no workspace: no workspaceId on the create call,
// a plain “未挂工作区” badge, and an explicit no-code prompt boundary.
const callsBeforeNoWsRefine = calls.length
await click(todoAction(noWorkspaceCard, 'todo-refine'))
await waitFor(() => boardHost.todoRefinements.some(item => item.todoId === noWorkspaceTodo.id),
  'a todo without a workspace should create a refinement record')
const noWsRefinement = boardHost.todoRefinements.find(item => item.todoId === noWorkspaceTodo.id)
await waitFor(() => typeof noWsRefinement.threadId === 'string', 'the no-workspace refinement should bind its card')
const noWsRefineCalls = calls.slice(callsBeforeNoWsRefine)
const noWsRefineCreate = noWsRefineCalls.find(([name]) => name === 'create')
expect(Boolean(noWsRefineCreate) && !Object.hasOwn(noWsRefineCreate[1], 'workspaceId'),
  'a no-workspace refinement must not pass a workspaceId to session.create')
const noWsRefinePrompt = noWsRefineCalls.find(([name]) => name === 'prompt')
expect(noWsRefinePrompt[1].content[0].text.includes('没有绑定工作区')
  && noWsRefinePrompt[1].content[0].text.includes('不要假装读过代码'),
  'the no-workspace refinement prompt states that no code was read')
const noWsRefineCard = document.querySelector(`.db-card[data-thread-id="${noWsRefinement.threadId}"]`)
expect(noWsRefineCard !== null && noWsRefineCard.querySelector('.db-badge.is-unbound') !== null,
  'the no-workspace refinement card should show the 未挂工作区 badge')
expect(document.querySelectorAll('[data-db="todo-view"]').length === 0, 'refining should show the dispatch view')
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(noWorkspaceTodo.id) !== null, 'the todo view should come back after the no-workspace refinement')
noWorkspaceCard = todoCard(noWorkspaceTodo.id)
expect(todoAction(noWorkspaceCard, 'todo-blocked').textContent.includes('todoErrNoWorkspace'),
  'the card should explain that a workspace is required')

await click(todoAction(noWorkspaceCard, 'todo-edit'))
await waitFor(() => todoDialog() !== null, 'the no-workspace todo should be editable')
await chooseTodo('workspace', 'w2')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'saving the workspace should close the dialog')
await waitFor(() => todoAction(todoCard(noWorkspaceTodo.id), 'todo-launch').disabled === false,
  'choosing a workspace should make the todo ready')
expect(boardHost.todos.find(todo => todo.id === noWorkspaceTodo.id).workspaceId === 'w2',
  'the chosen workspace should be stored')

// With an active run the stage buttons stay disabled and Host refuses a stage
// patch; the todo card derives 实施中 until the turn finishes.
noWorkspaceCard = todoCard(noWorkspaceTodo.id)
waitScript.push('hold-turn')
await click(todoAction(noWorkspaceCard, 'todo-launch'))
await waitFor(() => boardHost.todoRuns.some(run => run.todoId === noWorkspaceTodo.id
  && (run.status === 'running' || run.status === 'queued')), 'the held run should be active')
await waitFor(() => todoCard(noWorkspaceTodo.id)?.getAttribute('data-todo-state') === 'running',
  'the card should derive the running state')
noWorkspaceCard = todoCard(noWorkspaceTodo.id)
expect(todoAction(noWorkspaceCard, 'todo-complete').disabled === true
  && todoAction(noWorkspaceCard, 'todo-drop').disabled === true,
  'stage buttons are disabled while a run is active')
expect(todoAction(noWorkspaceCard, 'todo-launch').disabled === true, 'an active run also blocks a second run')
releaseOpenTurns()
await waitFor(() => boardHost.todoRuns.find(run => run.todoId === noWorkspaceTodo.id)?.status === 'succeeded',
  'the held run should settle after release')
await waitFor(() => todoCard(noWorkspaceTodo.id)?.getAttribute('data-todo-state') === 'implemented',
  'the card should derive implemented after the held run')

// Stage operations are human: complete hides it from the open filter, done
// shows it, reopen sends it back, and drop keeps it under its own filter.
noWorkspaceCard = todoCard(noWorkspaceTodo.id)
await click(todoAction(noWorkspaceCard, 'todo-complete'))
await waitFor(() => todoCard(noWorkspaceTodo.id) === null, 'a completed todo should leave the open filter')
await click(document.querySelector('[data-db="todo-filter-done"]'))
await waitFor(() => todoCard(noWorkspaceTodo.id) !== null, 'the done filter should show the completed todo')
expect(todoCard(noWorkspaceTodo.id).getAttribute('data-todo-stage') === 'done', 'the stage should be done')
await click(todoAction(todoCard(noWorkspaceTodo.id), 'todo-reopen'))
await waitFor(() => boardHost.todos.find(todo => todo.id === noWorkspaceTodo.id).stage === 'open',
  'reopen should return the stage to open')
await click(document.querySelector('[data-db="todo-filter-open"]'))
await waitFor(() => todoCard(noWorkspaceTodo.id) !== null, 'the open filter should show it again')
await click(todoAction(todoCard(noWorkspaceTodo.id), 'todo-drop'))
await waitFor(() => boardHost.todos.find(todo => todo.id === noWorkspaceTodo.id).stage === 'dropped',
  'drop should set the stage to dropped')
await click(document.querySelector('[data-db="todo-filter-dropped"]'))
await waitFor(() => todoCard(noWorkspaceTodo.id) !== null, 'the dropped filter should show the dropped todo')
expect(todoAction(todoCard(noWorkspaceTodo.id), 'todo-reopen') !== null, 'a dropped todo can be reopened')
await click(document.querySelector('[data-db="todo-filter-all"]'))
await waitFor(() => document.querySelectorAll('.db-todo-card').length === 2, 'the all filter should show both todos')

// A Host that cannot answer the todo routes gets a visible unavailable notice,
// never a localStorage fallback; retry recovers when the route is back.
const originalFetch = window.fetch
globalThis.fetch = window.fetch = async () => boardHostReply({ ok: false, error: 'storage-unavailable' }, 503)
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => document.querySelector('[data-db="todo-unavailable"]') !== null,
  'an unavailable Host should show the unavailable banner')
globalThis.fetch = window.fetch = originalFetch
await click(document.querySelector('[data-db="todo-unavailable"] button'))
await waitFor(() => document.querySelector('[data-db="todo-unavailable"]') === null,
  'retry after the Host returns should clear the banner')
expect(boardHost.todos.length === 2, 'the todo store should keep the records it had')

// Phase two: a todo can carry a one-shot automatic plan and retry strategy.
// This jsdom stand-in does not run the Host scheduler; it drives the form,
// the schedule ops, and the card rendering of each plan state.
const toLocalDateTimeInput = (ts) => {
  const date = new Date(ts)
  return new Date(ts - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
const autoWhenInput = toLocalDateTimeInput(Date.now() + 60 * 60_000)
const autoWhen = new Date(autoWhenInput).getTime()

await click(document.querySelector('[data-db="todo-new"]'))
await waitFor(() => todoDialog() !== null, 'the automatic-run todo dialog should open')
expect(todoField('schedule') !== null && todoField('retry') !== null && todoField('timeout') !== null,
  'the form should expose schedule, retry, and timeout controls')
expect(todoField('schedule').disabled === false, 'the schedule field should be enabled when automation is available')
await typeInto(todoField('goal'), '自动巡检构建状态')
await typeInto(todoField('title'), '自动巡检')
await chooseTodo('workspace', 'w1')
await typeInto(todoField('schedule'), autoWhenInput)
await typeInto(todoField('retry'), '2')
await typeInto(todoField('timeout'), '45')
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the automatic-run todo should save')
await waitFor(() => boardHost.todoSchedules.length === 1, 'the schedule should reach the Host store')

const autoTodo = boardHost.todos.find(todo => todo.title === '自动巡检')
expect(Boolean(autoTodo), 'the automatic-run todo should be stored')
expect(autoTodo.policy.permission === 'workspace-write',
  'an empty permission on a scheduled todo should be pinned to workspace-write')
expect(autoTodo.policy.retry?.max === 2 && autoTodo.policy.timeoutMs === 45 * 60_000,
  'retry count and timeout should be stored')
expect(autoTodo.policy.unattended?.allowHighPermission === false,
  'high-permission opt-in should default to off')
let autoSchedule = boardHost.todoSchedules.find(item => item.todoId === autoTodo.id)
expect(autoSchedule?.state === 'armed' && autoSchedule.at === autoWhen,
  `the schedule should be armed for the entered local time, saw ${JSON.stringify(autoSchedule)}`)
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-schedule"]')?.getAttribute('data-schedule-state') === 'armed',
  'the card should show the armed plan')
let autoCardNow = todoCard(autoTodo.id)
expect(autoCardNow.querySelector('[data-db="todo-schedule"]').textContent.includes('todoAutoArmed')
  && autoCardNow.querySelector('[data-db="todo-schedule"]').textContent.includes('todoAutoAt'),
  'the armed plan should show its state and time')

// Cancel, then use the edit dialog to re-arm it for another minute.
await click(todoAction(autoCardNow, 'todo-schedule-cancel'))
await waitFor(() => boardHost.todoSchedules[0].state === 'cancelled', 'cancelling should reach the Host')
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-schedule"]')?.getAttribute('data-schedule-state') === 'cancelled',
  'the card should show the cancelled plan')
autoCardNow = todoCard(autoTodo.id)
await click(todoAction(autoCardNow, 'todo-schedule-edit'))
await waitFor(() => todoDialog() !== null, 'reschedule should open the edit dialog')
await typeInto(todoField('schedule'), toLocalDateTimeInput(autoWhen + 60_000))
await click(todoDialog().querySelector('[data-db="todo-save"]'))
await waitFor(() => todoDialog() === null, 'the reschedule dialog should close')
await waitFor(() => boardHost.todoSchedules[0].state === 'armed', 'the schedule should be armed again')
expect(boardHost.todoSchedules[0].at === autoWhen + 60_000, 'the edited time should be stored')

// Blocked and missed render their reason/help; fired + a retry run show the
// trigger labels, timeout failure, next-retry time, and key-step excerpts.
autoSchedule = boardHost.todoSchedules[0]
autoSchedule.state = 'blocked'
autoSchedule.reason = { code: 'high-permission-not-allowed', message: 'server fallback' }
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-schedule"]')?.getAttribute('data-schedule-state') === 'blocked',
  'the blocked plan should render')
expect(todoCard(autoTodo.id).querySelector('[data-db="todo-schedule-reason"]').textContent.includes('todoReasonHighPermission'),
  'a blocked plan should spell out the reason')

autoSchedule.state = 'missed'
delete autoSchedule.reason
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-schedule"]')?.getAttribute('data-schedule-state') === 'missed',
  'the missed plan should render')
expect(todoCard(autoTodo.id).textContent.includes('todoAutoMissedHint'), 'a missed plan should explain what happened')

autoSchedule.state = 'fired'
autoSchedule.firedAt = Date.now()
autoSchedule.runId = 'auto-run-1'
const autoBrief = { title: autoTodo.title, goal: autoTodo.goal, workspaceId: 'w1', workspacePath: '/repo/web-architecture-skeleton' }
const autoRunBase = {
  v: 1, todoId: autoTodo.id, launch: 'direct', brief: autoBrief,
  policy: { ...autoTodo.policy, report: { ...autoTodo.policy.report, template: null } }, prompt: '自动巡检提示词',
}
boardHost.todoRuns.unshift(
  { ...autoRunBase, id: 'auto-run-2', trigger: 'retry', retryOf: 'auto-run-1', retryIndex: 1, createdAt: Date.now(),
    status: 'failed', failure: { kind: 'timeout', message: 'server timeout' }, nextRetryAt: Date.now() + 120_000,
    report: '部分结果', steps: [{ kind: 'tool', name: 'read_file', summary: 'src/a.ts' }, { kind: 'note', summary: '检查构建' }] },
  { ...autoRunBase, id: 'auto-run-1', trigger: 'schedule', createdAt: Date.now() - 2000, status: 'succeeded', report: '自动巡检报告' },
)
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-schedule"]')?.getAttribute('data-schedule-state') === 'fired',
  'the fired plan should render')
autoCardNow = todoCard(autoTodo.id)
expect(autoCardNow.textContent.includes('todoAutoFiredHint'), 'a fired plan should point at its runs')
expect(autoCardNow.querySelectorAll('.db-todo-run').length === 2, 'both automatic runs should be listed')
expect(autoCardNow.querySelector('[data-run-trigger="schedule"]')?.textContent.includes('todoAutoRunTriggerSchedule'),
  'a schedule-triggered run should say so')
const retryTrigger = autoCardNow.querySelector('[data-run-trigger="retry"]')
expect(retryTrigger?.textContent.includes('todoAutoRunTriggerRetry'), 'a retry-triggered run should say so')
const retryRunRow = retryTrigger?.closest('.db-todo-run')
expect(retryRunRow?.textContent.includes('todoAutoRetryMeta'), 'a retry run should show its retry number')
expect(retryRunRow?.textContent.includes('todoAutoTimeoutFailure'), 'a timeout failure should read as a timeout')
expect(retryRunRow?.textContent.includes('todoAutoNextRetry'), 'a pending retry should show its next time')
expect(retryRunRow?.querySelector('.db-todo-steps')?.textContent.includes('read_file'),
  'a run snapshot should expose its key steps')

// Another automatic task in the same workspace gets a non-blocking hint; the
// manual launch button stays enabled.
boardHost.todos.push({
  v: 1, id: 'auto-neighbor', title: '同区自动任务', goal: '同区自动任务', stage: 'open', rerunnable: false,
  workspaceId: 'w1', workspacePath: '/repo/web-architecture-skeleton', source: { kind: 'manual' },
  createdAt: Date.now(), updatedAt: Date.now(),
  policy: { model: '', effort: '', permission: 'workspace-write', agentPreset: '', retry: { max: 0 }, timeoutMs: 3_600_000, unattended: { allowHighPermission: false }, report: { enabled: true, templateId: 'builtin:standard' } },
})
boardHost.todoRuns.unshift({
  v: 1, id: 'auto-neighbor-run', todoId: 'auto-neighbor', trigger: 'schedule', launch: 'direct', createdAt: Date.now() + 1,
  status: 'running', sessionId: 'session-auto-neighbor', threadId: 'thread-auto-neighbor',
  brief: { title: '同区自动任务', goal: '同区自动任务', workspaceId: 'w1' },
  policy: { ...autoTodo.policy, report: { ...autoTodo.policy.report, template: null } }, prompt: '同区自动任务提示词',
})
autoTodo.rerunnable = true // it has a successful run; enable rerun so only the busy hint remains to test
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => todoCard(autoTodo.id)?.querySelector('[data-db="todo-auto-busy"]') !== null,
  'another automatic run in the same workspace should show the hint')
autoCardNow = todoCard(autoTodo.id)
expect(autoCardNow.querySelector('[data-db="todo-auto-busy"]').textContent.includes('todoAutoWorkspaceBusy'),
  'the busy hint should use the shared-workspace copy')
expect(todoAction(autoCardNow, 'todo-launch').disabled === false,
  'a same-workspace automatic run must not block the manual launch')
boardHost.todos = boardHost.todos.filter(todo => todo.id !== 'auto-neighbor')
boardHost.todoRuns = boardHost.todoRuns.filter(run => run.id !== 'auto-neighbor-run')
await click(document.querySelector('[data-db="todo-refresh"]'))
await flush()

// With no Session services the Host says automation is unavailable: the
// schedule field disables with an explanation, and manual todo storage works.
boardHost.autoAvailable = false
await click(document.querySelector('[data-db="todo-refresh"]'))
await waitFor(() => todoCard(autoTodo.id) !== null, 'the todo should still list without automation')
await click(todoAction(todoCard(autoTodo.id), 'todo-edit'))
await waitFor(() => todoDialog() !== null, 'the edit dialog should open while automation is unavailable')
expect(todoField('schedule').disabled === true, 'the schedule field should disable when automation is unavailable')
expect(todoDialog().querySelector('[data-db="todo-auto-unavailable"]') !== null,
  'the dialog should explain why schedule editing is disabled')
await click(todoDialog().querySelector('.db-modal-close'))
await waitFor(() => todoDialog() === null, 'closing the unavailable dialog should work')
boardHost.autoAvailable = true
await click(document.querySelector('[data-db="todo-refresh"]'))
await flush()

// Ordinary dispatches still send exactly what the user typed: the todo prompt
// envelope never leaks into the plain composer path.
await click(document.querySelector('[data-db="view-dispatch"]'))
await waitFor(() => document.querySelector('.db-composer') !== null, 'the dispatch view should be back')
await typeIntoEditor(composerTextarea(), '普通派单提示词逐字发送')
await flush()
await click(todoSendButton())
await waitFor(() => lastPrompt() === '普通派单提示词逐字发送', 'an ordinary dispatch keeps its prompt verbatim')

// A dispatch that the Host refuses leaves a failed run and its reason; the
// todo itself stays open and usable for another try.
await flush()
await click(document.querySelector('[data-db="view-todo"]'))
await waitFor(() => todoCard(createdTodo.id) !== null, 'the todo card should be back for the failure path')
const runsBeforeFailure = boardHost.todoRuns.length
waitScript.push('reject')
await click(todoAction(todoCard(createdTodo.id), 'todo-launch'))
await waitFor(() => boardHost.todoRuns.length === runsBeforeFailure + 1, 'the refused dispatch should still create its run')
await waitFor(() => boardHost.todoRuns[0].status === 'failed', 'the refused dispatch should end as a failed run')
expect(boardHost.todoRuns[0].failure?.message.length > 0, 'the failed run should carry the dispatch error')
expect(boardHost.todos.find(todo => todo.id === createdTodo.id).stage === 'open',
  'a failed dispatch leaves the todo open')
await waitFor(() => todoCard(createdTodo.id)?.getAttribute('data-todo-state') === 'failed',
  'the card should derive the failed run state')

// 27. A card's model write also saves DSH's deployment default for new
//     Sessions. Both the still-mounted composer and a re-mounted panel must
//     name that live default, never the value read once at startup.
const modelFixStamp = Date.now()
sessions.byId['s-model-fix'] = {
  id: 's-model-fix', title: '模型默认同步', displayTitle: '模型默认同步',
  running: false, blank: false, updatedAt: modelFixStamp,
  projectionValues: {
    modelSelection: {
      next: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
      lastUsed: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
    },
    permissions: { currentValue: 'accept-edits' },
  },
}
sessions.ids.push('s-model-fix')
workspaces[0].sessionIds.push('s-model-fix')
const selectModelBeforeFix = ctx.remote.session.selectModel
ctx.remote.session.selectModel = async (request) => {
  const reply = await selectModelBeforeFix(request)
  if (reply?.ok === true) {
    modelCatalogDefault = {
      provider: request.provider,
      model: request.model,
      ...(typeof request.reasoningEffort === 'string' && request.reasoningEffort.length > 0
        ? { reasoningEffort: request.reasoningEffort }
        : {}),
    }
    return { ok: true, value: { selected: { ...modelCatalogDefault } } }
  }
  return reply
}
const modelFixCase = await reseed({
  v: 4,
  threads: [{
    id: 'model-default-sync', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '模型默认同步',
    mode: 'continue', sessionId: 's-model-fix', createdAt: modelFixStamp, updatedAt: modelFixStamp,
    turns: [{
      id: 'model-default-sync:1', task: '模型默认同步', status: 'done', createdAt: modelFixStamp,
      startedAt: modelFixStamp, endedAt: modelFixStamp + 1000, report: '已处理。',
    }],
  }],
  ...LEDGER_SHELL,
})
const composerModelTrigger = () =>
  document.querySelector('.db-composer .db-control-btn[aria-label="modelPick"]')
expect(composerModelTrigger()?.textContent.includes('DeepSeek V4.1 Flash'),
  `a new dispatch starts on the catalog default, saw ${composerModelTrigger()?.textContent}`)
const modelFixCard = modelFixCase.host.querySelector('.db-card')
const modelFixPill = [...modelFixCard.querySelectorAll('.db-control-btn')]
  .find(node => node.getAttribute('aria-label') === 'modelPick')
await click(modelFixPill)
const gpt6Row = [...document.querySelectorAll('.db-popup [role="option"]')]
  .find(row => row.textContent.includes('GPT-6'))
expect(Boolean(gpt6Row), 'the model picker should list GPT-6')
await click(gpt6Row)
await flush()
expect(calls.filter(([name]) => name === 'selectModel').at(-1)?.[1]?.model === 'gpt-6',
  'changing the card model should have reached the Session')
expect(composerModelTrigger()?.textContent.includes('GPT-6'),
  `a model write changes the deployment default, so the mounted composer must follow, saw ${composerModelTrigger()?.textContent}`)
const modelFixMain = registrations.get('main')
await act(async () => { modelFixCase.root.render(null) })
await act(async () => {
  modelFixCase.root.render(React.createElement(modelFixMain.component, {
    t: (key, params) => interpolate(key, params),
    runtime: modelFixCase.injected.runtime,
    useWorkspaces,
    useSessions,
    useSessionStatus,
  }))
})
await flush()
await waitFor(() => composerModelTrigger()?.textContent.includes('GPT-6'),
  'the composer should keep the live default after the panel remounts')
expect(!composerModelTrigger()?.textContent.includes('V4.1 Flash'),
  `the stale startup default must not return after remount, saw ${composerModelTrigger()?.textContent}`)

// --- workspace task filter, status tag strip, and dispatch auto-select ------
workspaces.push(
  { workspaceId: 'w4', title: '完成区', path: '/repo/done-ops', sessionIds: [], createdAt: '', updatedAt: '' },
  { workspaceId: 'w5', title: '取消区', path: '/repo/stopped-ops', sessionIds: [], createdAt: '', updatedAt: '' },
)
const wfStamp = Date.now() - 600_000
const wfThread = (id, workspaceId, title, status, extra = {}) => {
  const code = id.replace(/[^a-z0-9]/gi, '')
  return {
    id,
    workspaceId,
    workspaceTitle: workspaces.find(item => item.workspaceId === workspaceId)?.title ?? workspaceId,
    title,
    mode: 'new',
    createdAt: wfStamp,
    updatedAt: wfStamp + 10,
    // Live turns carry a Session and a request id so the boot guards do not
    // close them as unattributed while the filter cases run. The needs-input
    // one is seeded running and flipped by a pending approval right below.
    ...(status === 'running' || status === 'needs-input' ? { sessionId: `wf-s-${code}` } : {}),
    turns: [{
      id: `${id}:1`, task: title, status: status === 'needs-input' ? 'running' : status, createdAt: wfStamp,
      ...(status === 'running' || status === 'needs-input' ? { startedAt: wfStamp, requestId: `rq-${code}` } : {}),
      ...(status === 'done' ? { report: '完成' } : {}),
      ...(status === 'failed' ? { error: '出错了' } : {}),
    }],
    ...extra,
  }
}
const wfCase = await reseed({
  v: 4,
  threads: [
    wfThread('wf-needs', 'w1', '待确认的卡', 'needs-input'),
    wfThread('wf-failed-w1', 'w1', '前端异常卡', 'failed'),
    wfThread('wf-running-w1', 'w1', '前端运行卡', 'running'),
    wfThread('wf-done-w1', 'w1', '前端完成卡', 'done'),
    wfThread('wf-failed-w2', 'w2', '外部异常卡', 'failed'),
    wfThread('wf-running-w2', 'w2', '外部运行卡', 'running'),
    wfThread('wf-running-w3', 'w3', '批量运行卡', 'running'),
    wfThread('wf-done-w4', 'w4', '完成区卡', 'done'),
    wfThread('wf-stopped-w5', 'w5', '取消区卡', 'stopped'),
    // A filed failed card must not colour its workspace red: filed cards never
    // count toward the tag strip (w4 stays 已完成).
    wfThread('wf-filed-w4', 'w4', '已收纳异常卡', 'failed', { filed: true, filedAt: wfStamp }),
  ],
  settings: { defaultMode: 'new', suggestNewAbove: 75, maxHandoffChars: 3000 },
  ui: { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, workspaceFilterIds: [], view: 'dispatch' },
})
const wfHost = wfCase.host
const wfCards = () => [...wfHost.querySelectorAll('.db-card')]
const wfTags = () => [...wfHost.querySelectorAll('[data-db="workspace-status-tag"]')]
const wfStrip = () => wfHost.querySelector('[data-db="workspace-status-strip"]')
const wfGroups = () => [...wfHost.querySelectorAll('[data-db="ws-filter-group"]')]
const wfGroup = (status) => wfGroups().find(node => node.dataset.status === status)
const wfCount = () => wfHost.querySelector('.db-feedzone .db-zone-count')?.textContent
const wfTally = () => [...wfHost.querySelectorAll('.db-tally-item')].map(node => node.getAttribute('title') ?? '')
const wfSearch = () => wfHost.querySelector('.db-feedzone .db-search input')
const wfStatusTrigger = () => wfHost.querySelector('.db-feedzone .db-zone-head .db-control-btn')
const wfFilter = () => hostGlobal().ui?.workspaceFilterIds ?? []
const wfTarget = (id) => wfHost.querySelector(`.db-ws-card[data-workspace-id="${id}"] [data-db="ws-target-toggle"]`)

// Keep the seeded live turns live: mark the running Sessions as running, and
// publish a pending approval on w1's card so its status becomes 需要确认.
publishStatus('wf-s-wfrunningw1', undefined, true)
publishStatus('wf-s-wfrunningw2', undefined, true)
publishStatus('wf-s-wfrunningw3', undefined, true)
const wfApproval = makeApproval('wf-s-wfneeds', 'Bash')
await act(async () => { publishStatus('wf-s-wfneeds', wfApproval, true) })
await flush()

expect(wfCards().length === 0, 'an empty workspace filter renders no task card')
expect(wfHost.querySelector('[data-db="workspace-filter-empty"]')?.textContent.includes('选择工作区查看任务') === true,
  'an empty workspace filter should show the pick-a-workspace empty state')
expect(Boolean(wfStrip()), 'the workspace status tag strip should always be shown')

expect(wfTags().map(node => node.dataset.workspaceId).join(',') === 'w1,w2,w3,w4,w5',
  `the strip should list every workspace once, ordered by recent use and frequency, saw ${wfTags().map(node => node.dataset.workspaceId).join(',')}`)
expect(wfTags().map(node => node.dataset.status).join(',') === 'needs-input,failed,running,done,stopped',
  `a multi-status workspace takes the highest status once, saw ${wfTags().map(node => node.dataset.status).join(',')}`)
expect(wfTags().every(node => node.classList.contains(`is-${node.dataset.status}`)),
  'each tag should carry its status colour class')
const wfFlat = [...wfStrip().children].filter(node => node.classList.contains('db-wsstrip-btn')).map(node => node.textContent)
expect(JSON.stringify(wfFlat) === JSON.stringify(['全选', '清空']),
  `the flat right side should carry only 全选 and 清空, saw ${JSON.stringify(wfFlat)}`)
expect(Boolean(wfHost.querySelector('[data-db="ws-filter-more"]')), 'the ▾ dropdown toggle is always shown')
expect(!wfStrip().textContent.includes('全选需要确认的'),
  'the flat strip must not grow a needs-input-only select button')
expect(wfHost.querySelector('.db-wsstrip-count')?.textContent === '0/5',
  'the rail should show the selected count beside the dropdown trigger')
expect(wfHost.querySelector('[data-db="ws-filter-clear"]').disabled === true,
  'an empty selection disables the rail clear action')
expect(wfHost.querySelector('[data-db="ws-filter-all"]').disabled === false,
  'an empty selection keeps the rail select-all action available')
expect(Boolean(wfHost.querySelector('.db-wsstrip-tagbox > .db-wsstrip-tags')),
  'the strip tags should sit in their own scroll viewport')
const wfResizeHandle = wfHost.querySelector('.db-wsstrip-resize')
expect(wfResizeHandle?.getAttribute('role') === 'separator', 'the tag rail should expose a focusable resize separator')
expect(wfResizeHandle?.getAttribute('aria-orientation') === 'vertical', 'the resize handle should be vertical')
expect(wfResizeHandle?.getAttribute('aria-valuemin') === '200', 'the resize handle should advertise the 200px floor')

// A strip tag toggles the same multi-select filter the workspace cards use.
await click(wfTags().find(node => node.dataset.workspaceId === 'w1'))
expect(wfCards().length === 4, `clicking a tag filters to that workspace, saw ${wfCards().length} cards`)
expect(wfCount() === '4', `the task count follows the filter, saw ${wfCount()}`)
expect(wfTally().length === 4, `the status tally follows the filter, saw ${JSON.stringify(wfTally())}`)
expect(wfTally().some(line => line.startsWith('需要你确认') && line.endsWith(' 1')),
  `the tally should count the filtered needs-input card, saw ${JSON.stringify(wfTally())}`)
await waitFor(() => JSON.stringify(wfFilter()) === '["w1"]', 'the tag filter to persist')
expect(wfHost.querySelector('.db-wsstrip-count')?.textContent === '1/5', 'the rail count follows a tag selection')
await click(wfTags().find(node => node.dataset.workspaceId === 'w2'))
expect(wfCards().length === 6, `a second tag unions its workspace in, saw ${wfCards().length} cards`)
await waitFor(() => JSON.stringify(wfFilter()) === '["w1","w2"]', 'the union filter to persist')
expect(wfHost.querySelector('.db-wsstrip-count')?.textContent === '2/5', 'the rail count follows the union filter')

// Task search and the status filter stack on top of the workspace filter;
// neither changes the tag strip, which always counts all unfiled tasks.
await typeInto(wfSearch(), '外部')
await flush()
expect(wfCards().length === 2, `the task search narrows the union, saw ${wfCards().length} cards`)
expect(wfCount() === '2', `the task count follows the search, saw ${wfCount()}`)
expect(wfTags().length === 5, 'the tag strip ignores the task search')
expect(wfTags().map(node => node.dataset.status).join(',') === 'needs-input,failed,running,done,stopped',
  'the tag statuses ignore the task search')
await typeInto(wfSearch(), '')
await flush()
await click(wfStatusTrigger())
await click([...document.querySelectorAll('.db-popup [role="option"]')].find(row => row.textContent.includes('已完成')))
await flush()
expect(wfCards().length === 1, `the status filter stacks on the workspace filter, saw ${wfCards().length} cards`)
expect(wfCount() === '1', `the task count follows the status filter, saw ${wfCount()}`)
expect(wfTags().length === 5, 'the tag strip ignores the status filter')
await click(wfStatusTrigger())
await click([...document.querySelectorAll('.db-popup [role="option"]')].find(row => row.textContent.includes('statusAll')))
await flush()
expect(wfCards().length === 6, 'resetting the status filter restores the filtered feed')

// 清空 leaves a real empty state, not "show everything".
await click(wfHost.querySelector('[data-db="ws-filter-clear"]'))
await flush()
expect(wfCards().length === 0, '清空 removes every card')
expect(Boolean(wfHost.querySelector('[data-db="workspace-filter-empty"]')), '清空 returns to the pick-a-workspace hint')
await waitFor(() => wfFilter().length === 0, 'the cleared filter to persist')

// The ▾ opens the grouped, scrollable panel; every block has 全选 / 清空 and
// the footer has the global pair. A block 全选 replaces; a block 清空 removes
// only what that block owns.
await click(wfHost.querySelector('[data-db="ws-filter-more"]'))
expect(Boolean(wfHost.querySelector('[data-db="ws-filter-panel"]')), 'the ▾ should open the grouped filter panel')
expect(wfGroups().map(node => node.dataset.status).join(',') === 'needs-input,running,failed,done,stopped',
  `the dropdown groups should follow the five-block order, saw ${wfGroups().map(node => node.dataset.status).join(',')}`)
for (const [status, label] of [['needs-input', '需要确认'], ['running', '运行中'], ['failed', '异常'], ['done', '已完成'], ['stopped', '已停止']]) {
  expect(wfGroup(status)?.textContent.includes(label) === true, `the ${status} block should be named ${label}`)
  expect(wfGroup(status).querySelectorAll('[data-db="ws-group-all"]').length === 1, `the ${status} block should offer 全选`)
  expect(wfGroup(status).querySelectorAll('[data-db="ws-group-clear"]').length === 1, `the ${status} block should offer 清空`)
  expect(wfGroup(status).querySelectorAll('[data-db="ws-filter-tag"]').length === 1,
    `the ${status} block should list its own workspace once`)
}
expect(Boolean(wfHost.querySelector('[data-db="ws-filter-foot-all"]')) && Boolean(wfHost.querySelector('[data-db="ws-filter-foot-clear"]')),
  'the dropdown footer should carry the global 全选 / 清空')
const wfStyleText = [...document.querySelectorAll('style[data-dsh-plugin="dsh-dispatch-board"]')]
  .map(node => node.textContent).join('\n')
expect(/\.db-wsdrop-list\s*\{[^}]*overflow:\s*auto/.test(wfStyleText), 'the block tag list should scroll when it overflows')
expect(/\.db-wsstrip-tags\s*\{[^}]*overflow-x:\s*auto/.test(wfStyleText),
  'the workspace tag row should scroll horizontally instead of clipping its labels')
expect(!/\.db-wstag\s*\{[^}]*max-width/.test(wfStyleText),
  'a workspace tag should not cap its own width and lose its name')
expect(!/\.db-wstag-name\s*\{[^}]*text-overflow:\s*ellipsis/.test(wfStyleText),
  'a workspace tag name should be shown in full')
expect(/\.db-wstag\s*\{[^}]*border:\s*1px solid var\(--dsw-alias-border-l3\)/.test(wfStyleText),
  'an unselected workspace tag should keep a quiet dark border')
expect(/\.db-wsstrip-tagbox\s*\{[^}]*flex-direction:\s*column/.test(wfStyleText),
  'the custom scrollbar should sit below the tags, not overlay them')
expect(/\.db-wsstrip-scroll\s*\{[^}]*height:\s*5px/.test(wfStyleText),
  'the always-visible tag scrollbar should stay slim')
expect(/\.db-wsstrip-tags::-webkit-scrollbar\s*\{\s*display:\s*none/.test(wfStyleText),
  'the OS scrollbar should be hidden in favour of the fixed custom bar')
expect(/\.db-wsstrip-resize\s*\{[^}]*cursor:\s*col-resize/.test(wfStyleText),
  'the tag-rail grip should use a horizontal resize cursor')

await click(wfGroup('needs-input').querySelector('[data-db="ws-filter-tag"]'))
expect(wfCards().length === 4, 'clicking a panel tag toggles the same filter')
expect(Boolean(wfHost.querySelector('[data-db="ws-filter-panel"]')), 'the panel stays open for another change')
await click(wfGroup('failed').querySelector('[data-db="ws-group-all"]'))
await flush()
expect(wfCards().length === 2, 'a block 全选 replaces the filter with that block’s workspaces')
await waitFor(() => JSON.stringify(wfFilter()) === '["w2"]', 'the block 全选 to replace the filter')
await click(wfGroup('needs-input').querySelector('[data-db="ws-filter-tag"]'))
await click(wfGroup('running').querySelector('[data-db="ws-filter-tag"]'))
await waitFor(() => wfFilter().length === 3, 'the extra workspaces to join the filter')
await click(wfGroup('running').querySelector('[data-db="ws-group-clear"]'))
await waitFor(() => JSON.stringify(wfFilter()) === '["w2","w1"]', 'block 清空 removes only that block’s workspaces')
expect(wfCards().length === 6, 'the other block’s selection survives the block 清空')
await click(wfGroup('needs-input').querySelector('[data-db="ws-group-all"]'))
await waitFor(() => JSON.stringify(wfFilter()) === '["w1"]', 'the needs-input block 全选 to replace the filter')
expect(wfCards().length === 4, 'the needs-input block 全选 shows its needs-input workspace')
await click(wfHost.querySelector('[data-db="ws-filter-foot-all"]'))
await waitFor(() => wfFilter().length === 5, 'the footer 全选 to select every tagged workspace')
expect(wfCards().length === 9, `all unfiled tasks should show after the global 全选, saw ${wfCards().length}`)
expect(wfHost.querySelector('.db-wsstrip-count')?.textContent === '5/5', 'the rail reaches its full count')
expect(wfHost.querySelector('[data-db="ws-filter-all"]').disabled === true,
  'a full selection disables the rail select-all action')
await click(wfHost.querySelector('[data-db="ws-filter-foot-clear"]'))
await waitFor(() => wfFilter().length === 0, 'the footer 清空 to clear the filter')
expect(wfCards().length === 0, 'the footer 清空 returns to the empty state')
await act(async () => { document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
await flush()
expect(!wfHost.querySelector('[data-db="ws-filter-panel"]'), 'Escape closes the dropdown panel')
await click(wfHost.querySelector('[data-db="ws-filter-all"]'))
await flush()
expect(wfCards().length === 9, 'the flat 全选 selects every tagged workspace')
await click(wfHost.querySelector('[data-db="ws-filter-clear"]'))
await flush()
expect(wfCards().length === 0, 'the flat 清空 returns to the empty state')

// A dispatch from the composer joins the workspace filter as a union, clears
// the task search, resets the status filter to 全部, and leaves its new card on
// top — even when the dispatch fails after the card was created.
await typeInto(wfSearch(), '不会匹配')
await flush()
await click(wfStatusTrigger())
await click([...document.querySelectorAll('.db-popup [role="option"]')].find(row => row.textContent.includes('已完成')))
await flush()
await click(wfTags().find(node => node.dataset.workspaceId === 'w1'))
await flush()
expect(wfCards().length === 0, 'the leftover search and status filter hide the w1 cards')
await click(wfTarget('w4'))
expect(wfHost.querySelector('.db-composer .db-target')?.textContent.includes('完成区') === true,
  'the target icon should point the composer at that workspace')
await typeIntoEditor(composerTextarea(), '派发自动筛选测试')
await click(button('派发'))
await waitFor(() => wfCards().some(card => card.textContent.includes('派发自动筛选测试')),
  'the newly dispatched card to be visible')
await waitFor(() => wfFilter().includes('w1') && wfFilter().includes('w4'),
  'the dispatch filter union to persist')
expect(wfFilter().includes('w1') && wfFilter().includes('w4'),
  'a dispatch joins the filter union without dropping other workspaces')
expect(wfSearch().value === '', 'a dispatch clears the task search')
expect(wfStatusTrigger().textContent.includes('statusAll'), 'a dispatch resets the status filter to 全部')
expect(wfCards()[0].textContent.includes('派发自动筛选测试'), 'the newest dispatched card stays at the top')

await click(wfHost.querySelector('[data-db="ws-filter-clear"]'))
await flush()
await click(wfTarget('w5'))
const wfCreate = ctx.sessions.create
ctx.sessions.create = async () => { throw new Error('模拟创建会话失败') }
try {
  await typeIntoEditor(composerTextarea(), '派发失败也选中的测试')
  await click(button('派发'))
  await waitFor(() => wfCards().some(card => card.textContent.includes('派发失败也选中的测试')),
    'the failed dispatch to leave its card visible')
  await waitFor(() => wfFilter().includes('w5'), 'the failed dispatch filter selection to persist')
  expect(wfFilter().includes('w5'), 'a dispatch that failed after creating its card still selects the workspace')
  expect(wfCards()[0].textContent.includes('派发失败也选中的测试'), 'the failed new card is on top')
} finally {
  ctx.sessions.create = wfCreate
}
// A card retry is a dispatch too: it reveals its workspace and clears the
// task search, even when the retried card was hidden by the filters.
await click(wfHost.querySelector('[data-db="ws-filter-clear"]'))
await flush()
await typeInto(wfSearch(), '不会匹配的重试搜索')
await flush()
const wfBoard = wfCase.injected.runtime.board
const wfFailedThread = wfBoard.getThreads().find(thread => thread.title.includes('派发失败也选中的测试'))
expect(Boolean(wfFailedThread), 'the failed dispatch card should still be in the ledger')
wfBoard.retry(wfFailedThread)
await waitFor(() => wfCards().some(card => card.textContent.includes('派发失败也选中的测试')),
  'a retry to reveal its new card')
await waitFor(() => wfFilter().includes('w5'), 'the retry filter selection to persist')
expect(wfSearch().value === '', 'a retry clears the task search')
wfBoard.setWorkspaceTagWidth(340)
await waitFor(() => hostGlobal().ui?.workspaceTagWidth === 340, 'the dragged workspace tag width to be remembered')
expect(wfBoard.getUi().workspaceTagWidth === 340, 'the board should keep the settled tag-row width')
wfBoard.setWorkspaceTagWidth(80)
await flush()
expect(wfBoard.getUi().workspaceTagWidth === 200, 'the persisted tag-row width should clamp at the 200px floor')

// --- every workspace tag, usage ordering, and the manual drag order --------
const wfTagIds = () => wfTags().map(node => node.dataset.workspaceId).join(',')
const wfAutoOrder = wfTagIds()
workspaces.push({
  workspaceId: 'w6', title: '空白工作区', path: '/repo/idle-ops', sessionIds: [],
  createdAt: '', updatedAt: '',
})
await act(async () => { wfBoard.setWorkspaceTagWidth(260) })
await flush()
expect(wfTagIds() === `${wfAutoOrder},w6`,
  `a workspace with no unfiled task still gets a tag, appended after the used ones, saw ${wfTagIds()}`)
expect(wfTags().find(node => node.dataset.workspaceId === 'w6')?.dataset.status === 'idle',
  'a workspace with no unfiled task should wear the quiet idle state')

await click(wfHost.querySelector('[data-db="ws-filter-more"]'))
const wfOrderRows = () => [...wfHost.querySelectorAll('[data-db="ws-order-row"]')]
expect(Boolean(wfHost.querySelector('[data-db="ws-order-module"]')),
  'the dropdown should carry the all-workspace ordering module')
expect(wfOrderRows().map(node => node.dataset.workspaceId).join(',') === wfTagIds(),
  'the ordering module should list every workspace in the strip order')
expect(wfHost.querySelectorAll('[data-db="ws-order-tag"]').length === wfTags().length,
  'the ordering module should show one tag per workspace')
expect(!wfHost.querySelector('[data-db="ws-order-reset"]'),
  'the reset action stays hidden while the automatic order is in charge')
expect(wfGroup('idle')?.textContent.includes('无任务') === true
  && wfGroup('idle').querySelectorAll('[data-db="ws-filter-tag"]').length === 1,
  'the grouped panel should carry the idle block with the no-task workspace')

await act(async () => { wfBoard.setWorkspaceTagOrder(['w5', 'w4', 'w3', 'w2', 'w1']) })
await flush()
expect(wfTagIds() === 'w5,w4,w3,w2,w1,w6',
  `a manual order should win and append the new workspace after it, saw ${wfTagIds()}`)
expect(wfOrderRows().map(node => node.dataset.workspaceId).join(',') === 'w5,w4,w3,w2,w1,w6',
  'the ordering module should follow the manual order as well')
expect(Boolean(wfHost.querySelector('[data-db="ws-order-reset"]')),
  'a manual order should offer the way back to the automatic one')
await waitFor(() => JSON.stringify(hostGlobal().ui?.workspaceTagOrder) === JSON.stringify(['w5', 'w4', 'w3', 'w2', 'w1']),
  'the manual workspace tag order should persist in the ledger')

// Dragging the last row after the first one: the grip starts the drag, the
// row's upper/lower half picks before/after, and the whole current order is
// saved (the new w6 included).
const orderRowsBeforeDrag = wfOrderRows()
const dragData = { effectAllowed: '', dropEffect: '', setData() {}, getData: () => '' }
const dragStart = new window.Event('dragstart', { bubbles: true, cancelable: true })
Object.defineProperty(dragStart, 'dataTransfer', { value: dragData })
await act(async () => { orderRowsBeforeDrag.at(-1).querySelector('.db-wsorder-grip').dispatchEvent(dragStart) })
const dragOver = new window.Event('dragover', { bubbles: true, cancelable: true })
Object.defineProperty(dragOver, 'dataTransfer', { value: dragData })
Object.defineProperty(dragOver, 'clientY', { value: 10 })
await act(async () => { orderRowsBeforeDrag[0].dispatchEvent(dragOver) })
const drop = new window.Event('drop', { bubbles: true, cancelable: true })
Object.defineProperty(drop, 'dataTransfer', { value: dragData })
Object.defineProperty(drop, 'clientY', { value: 10 })
await act(async () => { orderRowsBeforeDrag[0].dispatchEvent(drop) })
await flush()
expect(wfTagIds() === 'w5,w6,w4,w3,w2,w1',
  `dragging the last tag after the first should move it there, saw ${wfTagIds()}`)

await click(wfHost.querySelector('[data-db="ws-order-reset"]'))
await flush()
expect(wfBoard.getUi().workspaceTagOrder === undefined, 'reset should clear the manual order')
expect(wfTagIds() === `${wfAutoOrder},w6`,
  `reset should bring the recency + frequency order back, saw ${wfTagIds()}`)
await waitFor(() => hostGlobal().ui?.workspaceTagOrder === undefined,
  'the reset order should persist in the ledger')

// The ledger is read more than once at startup (and again on a revision
// conflict). Adopting that snapshot must not swap out the Thread/Turn objects
// a live event watcher holds, or its ending lands in a detached copy and the
// idle guard reports "panel reloaded ... missed this ending".
const heldThread = wfBoard.getThreads().find(thread => thread.id === 'wf-needs')
const heldTurn = heldThread?.turns[0]
expect(Boolean(heldThread) && Boolean(heldTurn), 'the live thread fixture should be present')
wfBoard.applyLedgerState(boardHostState())
expect(wfBoard.getThreads().find(thread => thread.id === 'wf-needs') === heldThread,
  'a fresh ledger snapshot should adopt the existing thread object, not detach live watchers')
expect(wfBoard.getThreads().find(thread => thread.id === 'wf-needs')?.turns[0] === heldTurn,
  'a fresh ledger snapshot should adopt the existing turn object as well')

expect(/\.db-wstag\.is-stopped\s*\{[^}]*border-color/.test(wfStyleText)
  && /\.db-wstag\.is-stopped[^{]*\.db-dot\s*\{[^}]*border-radius:\s*2px/.test(wfStyleText)
  && /\.db-wstag-state\s*\{/.test(wfStyleText),
  'a stopped tag should get its own square mark and spelled-out state, not the quiet empty look')
expect(/\.db-wstag\.is-idle\s*\{[^}]*border-style:\s*dashed/.test(wfStyleText),
  'the no-task tag should stay visually quiet with a dashed border')
expect(/\.db-turn-rail-toggle\s*\{[^}]*width:\s*20px/.test(wfStyleText)
  && /\.db-turn-mark::before\s*\{[^}]*width:\s*18px[^}]*height:\s*3px/.test(wfStyleText),
  'the turn rail marks and the all-turns toggle should be larger')
expect(/\.db-turn-rail-toggle svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/.test(wfStyleText),
  'the all-turns toggle glyph should be 16px instead of the old 10px')

// ── 养蛊: the third top-level view, per-seat provider choice, god view ─────
expect([...document.querySelectorAll('.db-viewtab')].map(node => node.getAttribute('data-db')).join('|')
  === 'view-dispatch|view-todo|view-arena|view-checkup|view-ovmem', 'the memory-check tab should sit after checkup without changing the earlier order')
// ── 降智测试: fourth top-level tab, own light workbench, lazy state fetch ──
await click(document.querySelector('[data-db="view-checkup"]'))
await waitFor(() => document.querySelector('.cu-title') !== null, 'the checkup view should mount on demand')
expect(document.querySelector('.cu-title')?.textContent.trim().length > 0 && document.querySelector('.cu-root') !== null,
  'the fourth tab should open the checkup workbench')
expect(/\.cu-root,\s*\.cu-root \*\s*\{[^}]*--dsw-alias-bg-layer-1:\s*var\(--dsw-static-neutral-bluish-00\)\s*!important/.test(wfStyleText)
  && /\.cu-root,\s*\.cu-root \*\s*\{[^}]*--dsw-alias-bg-overlay:\s*var\(--dsw-static-neutral-bluish-00\)\s*!important/.test(wfStyleText),
  'light workbench tokens must be re-asserted on every checkup node over wallpaper-glass dialog/popover remaps')
expect(/\.cu-start-wrap\s*\{[^}]*padding-top:\s*calc\(var\(--cu-fs-xs\)\s*\*\s*1\.55 \+ 5px\)/.test(wfStyleText)
  && /\.cu-start-wrap\s*>\s*\.cu-btn\s*\{[^}]*min-height:\s*44px/.test(wfStyleText),
  'the start button must share the model trigger label offset and 44px height instead of floating at the label line')
expect(document.querySelector('#cu-parallel-select')?.closest('.cu-field')?.querySelector('.cu-field-label')?.textContent === '同时测试的模型数',
  'the concurrency control is named for tested models, not the single audit model')
expect(document.querySelector('#cu-audit-select')?.closest('.cu-field')?.querySelector('.cu-field-hint')?.textContent.includes('一次批量审完') === true,
  'audit help should say all models are reviewed together once, without concurrent audits')
await waitFor(() => document.querySelector('.cu-empty') !== null, 'an empty checkup history should explain how to start')
expect(document.querySelector('.cu-start-wrap button.is-primary')?.disabled === true,
  'with no enabled questions and no docker/llm runtime, starting stays disabled')
expect(document.querySelector('.cu-runtime')?.querySelectorAll('.cu-dot.is-bad').length >= 1
  && document.querySelector('.cu-root .cu-warning') !== null,
  'an unavailable Docker runtime must be stated, not hidden')
await waitFor(() => checkupHost.config.auditModel !== null,
  'the first visit should bootstrap a separate default audit model through save-config')
expect(checkupHost.config.selectedModels?.length === 0,
  'tested models must start empty for a fresh visit; the user adds each one by hand')
expect(document.querySelectorAll('.cu-root select').length === 0,
  'every dropdown in the checkup workbench should use the standard searchable picker, never a native select')
expect(document.querySelectorAll('.cu-add-model-btn').length === 1 && document.querySelector('.cu-model-entries') === null,
  'an empty tested-model group should show its fixed add button and no pre-filled entries')
expect(document.querySelector('.cu-question-add') !== null && /\.cu-question-add\s*\{[^}]*padding:\s*0 0 16px/.test(wfStyleText),
  'the new-question button should keep breathing room above the divider below it')
expect(wfBoard.getUi().view === 'checkup', 'the selected top-level view should persist as checkup')
// ── 记忆体检: fifth top-level tab, light workbench, connection wizard entry ──
await click(document.querySelector('[data-db="view-ovmem"]'))
await waitFor(() => document.querySelector('[data-db="ovmem-root"]') !== null, 'the ovmem view should mount on demand')
expect(['OV体检', 'OV Check'].includes(document.querySelector('.ov-root .ov-title')?.textContent ?? '')
  && ['新建连接', 'New connection'].some(word => document.querySelector('.ov-root .ov-empty')?.textContent.includes(word))
  && document.querySelector('[data-db="ovmem-root"] .ov-btn.is-primary') !== null,
  'an unconfigured memory-check view should explain the connection wizard entry')
expect(/\.ov-root,\s*\.ov-root \*\s*\{[^}]*--dsw-alias-bg-layer-1:\s*var\(--dsw-static-neutral-bluish-00\)\s*!important/.test(wfStyleText),
  'memory-check must re-assert the light workbench tokens like model-check')
expect(wfBoard.getUi().view === 'ovmem', 'the selected top-level view should persist as ovmem')
await click(document.querySelector('[data-db="view-arena"]'))
await waitFor(() => document.querySelector('[data-db="arena-view"]') !== null, 'the arena view should mount')
await waitFor(() => document.querySelector('[data-db="arena-view"] .db-arena-empty') !== null,
  'an empty arena should explain itself before the first game')
expect(wfBoard.getUi().view === 'arena', 'the selected top-level view should be arena')
expect(document.querySelector('[data-db="view-arena"]')?.textContent.includes('AI狼人杀') === true
  && document.querySelector('.db-arena-title')?.textContent === 'AI狼人杀',
  'the third tab and its panel title should be renamed to AI狼人杀')
await waitFor(() => document.querySelector('[data-db="arena-rule-open"]')?.textContent.includes('规则 · v6') === true,
  'the toolbar should expose the latest rule version from the Host snapshot')
expect(document.querySelector('[data-db="arena-stats-open"]')?.textContent.includes('模型战绩') === true,
  'the toolbar should expose the model statistics panel entry')

const arenaNewButton = document.querySelector('[data-db="arena-new"]')
await waitFor(() => arenaNewButton !== null && !arenaNewButton.disabled, 'the new-game button becomes ready once models load')
await click(arenaNewButton)
await waitFor(() => document.querySelector('.db-arena-setup') !== null, 'the game setup dialog should open')
const arenaDefaultModel = `${modelCatalogDefault.provider}/${modelCatalogDefault.model}`
const setupModelSelects = [...document.querySelectorAll('.db-arena-setup-model')]
const setupModelTriggers = setupModelSelects.map(node => node.querySelector('.db-arena-select-trigger'))
expect(setupModelSelects.length === 9 && setupModelSelects.every(node => node.querySelectorAll('select').length === 0),
  'the setup should expose nine custom, non-native provider/model pickers')
const pickArenaOption = async (trigger, value) => {
  await click(trigger)
  const shell = trigger.closest('.db-arena-select')
  const option = shell === null ? null : [...shell.querySelectorAll('.db-arena-select-option')].find(node => node.getAttribute('data-value') === value)
  expect(option !== undefined && option !== null, `custom select should list option ${value}`)
  await click(option)
}
await click(setupModelTriggers[0])
const firstModelShell = setupModelTriggers[0].closest('.db-arena-select')
expect(firstModelShell?.querySelectorAll('.db-arena-select-group-label').length === 2,
  'the custom model picker should group the whole DSH catalog by provider')
expect(firstModelShell?.querySelector('.db-arena-select-option[aria-selected="true"]')?.getAttribute('data-value') === arenaDefaultModel,
  'each seat should start on the current dispatch-board default model')
expect(firstModelShell?.querySelector('.db-arena-select-search input') !== null,
  'the model picker should expose a search box')
await click(firstModelShell.querySelector('.db-arena-select-option[aria-selected="true"]'))
expect(document.querySelectorAll('.db-arena-setup-persona-input').length === 0
  && document.querySelectorAll('[data-db="arena-setup-god-model"]').length === 1,
  'the setup should drop all persona inputs and expose one separate God AI model picker')
const setupEffortTriggers = [...document.querySelectorAll('.db-arena-setup-effort .db-arena-select-trigger')]
expect(setupEffortTriggers.length === 9, 'every seat should expose a reasoning effort picker')
const setupGodModel = document.querySelector('[data-db="arena-setup-god-model"]')
await click(setupGodModel)
expect(setupGodModel.closest('.db-arena-select')?.querySelector('.db-arena-select-option[aria-selected="true"]')?.getAttribute('data-value') === arenaDefaultModel,
  'the God AI model picker should default to the default model and show the whole catalog')
await click(setupGodModel.closest('.db-arena-select').querySelector('.db-arena-select-option[aria-selected="true"]'))
expect(document.querySelector('[data-db="arena-setup-review-quota"]')?.value === '2',
  'the setup should expose the per-seat review quota with its default of 2')
expect(document.querySelector('[data-db="arena-setup-timeout"]')?.value === '60',
  'the setup should expose the single-step timeout threshold with its 60s default')
expect(document.querySelectorAll('.db-arena-number').length >= 2
  && document.querySelector('[data-db="arena-setup-timeout"]')?.getAttribute('role') === 'spinbutton',
  'number settings should use the custom spinbutton with its own steppers')
await pickArenaOption(setupModelTriggers[1], 'openai/gpt-6')
await pickArenaOption(setupModelTriggers[2], 'deepseek/deepseek-v4.1-pro')
await pickArenaOption(setupGodModel, 'openai/gpt-6')
expect(setupEffortTriggers[2].disabled === false
  && [...setupEffortTriggers[2].closest('.db-arena-select').querySelectorAll('.db-arena-select-option')].every(node => node !== null),
  'picking a reasoning-capable model should enable its effort picker')
await click(setupEffortTriggers[2])
const highEffort = [...setupEffortTriggers[2].closest('.db-arena-select').querySelectorAll('.db-arena-select-option')].find(node => node.getAttribute('data-value') === 'high')
expect(highEffort !== undefined, 'picking a reasoning-capable model should expose its selectable effort levels')
await click(highEffort)
await act(async () => { Simulate.change(document.querySelector('[data-db="arena-setup-timeout"]'), { target: { value: '90' } }) })
await act(async () => { Simulate.change(document.querySelector('[data-db="arena-setup-review-quota"]'), { target: { value: '1' } }) })
await flush()
await click(document.querySelector('[data-db="arena-create"]'))
await waitFor(() => document.querySelector('.db-arena-setup') === null, 'creating a game closes the setup')
await waitFor(() => document.querySelectorAll('.db-arena-seat').length === 9, 'the god view should show nine seats')
expect(boardHost.arena.lastNew?.seats?.[0]?.model?.provider === modelCatalogDefault.provider
  && boardHost.arena.lastNew?.seats?.[0]?.model?.model === modelCatalogDefault.model,
  'seat 1 should keep its own provider/model choice')
expect(boardHost.arena.lastNew?.seats?.[1]?.model?.provider === 'openai'
  && boardHost.arena.lastNew?.seats?.[1]?.model?.model === 'gpt-6',
  'seat 2 should send the manually chosen provider/model')
expect(boardHost.arena.lastNew?.seats?.[2]?.model?.reasoningEffort === 'high',
  'seat 3 should send the chosen reasoning effort to the Host')
expect(boardHost.arena.lastNew?.seats?.[0]?.persona === undefined,
  'the new game payload should not carry any persona field')
expect(boardHost.arena.lastNew?.god?.provider === 'openai' && boardHost.arena.lastNew?.god?.model === 'gpt-6',
  'the setup should send the separately chosen God AI model')
expect(boardHost.arena.lastNew?.settings?.timeoutMs === 90000
  && boardHost.arena.lastNew?.settings?.reviewQuota === 1,
  'the setup should send the configured timeout and review quota')
expect(boardHost.arena.lastNew?.preflight === true,
  'starting an arena game should request the model connectivity preflight')
const arenaCachedPrefs = JSON.parse(window.localStorage.getItem('dsh.dispatch-board.arena-prefs.v2') ?? 'null')
expect(arenaCachedPrefs?.timeoutSec === 90 && Array.isArray(arenaCachedPrefs?.models)
  && arenaCachedPrefs.models.some(model => model.value === 'deepseek/deepseek-v4.1-pro' && model.effort === 'high')
  && new Set(arenaCachedPrefs.models.map(model => `${model.value}/${model.effort}`)).size === arenaCachedPrefs.models.length
  && arenaCachedPrefs?.seats?.[0]?.persona === undefined
  && arenaCachedPrefs?.god?.value === 'openai/gpt-6'
  && arenaCachedPrefs?.reviewQuota === 1,
  'starting a game should cache the chosen models, God model, review quota and timeout without personas')
const arenaRoleTexts = [...document.querySelectorAll('.db-arena-seat-role')].map(node => node.textContent.trim())
expect(arenaRoleTexts.filter(text => text === '狼人').length === 3
  && ['预言家', '女巫', '猎人', '平民'].every(role => arenaRoleTexts.includes(role)),
  'the god view should show the full 9-player role composition')
await waitFor(() => document.querySelector('[data-db="arena-feed"]')?.textContent.includes('天黑请闭眼') === true,
  'the first night event should reach the arena timeline')
expect(document.querySelector('[data-db="arena-live"]') === null,
  'a smoke game with no live stream should not show a fake generating bubble')

// The horizontal boundary between the upper stage and the timeline is a real
// separator: keyboard adjustment updates the lower pane and is remembered;
// double-click resets it.
const arenaSplitter = document.querySelector('[data-db="arena-splitter"]')
const arenaFeed = document.querySelector('[data-db="arena-feed"]')
expect(arenaSplitter?.getAttribute('role') === 'separator' && arenaSplitter.tabIndex === 0,
  'the stage/timeline border should be a focusable separator')
expect(document.querySelectorAll('[data-db="arena-splitter"]').length === 1
  && arenaSplitter?.previousElementSibling?.getAttribute('data-db') === 'arena-stagebody'
  && arenaSplitter?.nextElementSibling === arenaFeed,
  'the upper stage and lower timeline should share exactly one separator between them')
expect(document.querySelector('[data-db="arena-replaybar"]') === null,
  'a running game without a finished replay should not render replay controls')
expect(arenaSplitter?.getAttribute('aria-valuenow') === '38', 'the split pane should start at its default ratio')
await act(async () => { arenaSplitter.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })) })
await flush()
expect(Number(arenaSplitter.getAttribute('aria-valuenow')) > 38 && arenaFeed.style.flexBasis !== '',
  'ArrowUp on the separator should enlarge the lower timeline')
expect(Number(window.localStorage.getItem('dsh.dispatch-board.arena-split.v1')) > 0.38,
  'the adjusted split ratio should be remembered')
await act(async () => { arenaSplitter.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })) })
await flush()
expect(arenaFeed.style.flexBasis === '' && arenaSplitter.getAttribute('aria-valuenow') === '38'
  && window.localStorage.getItem('dsh.dispatch-board.arena-split.v1') === null,
  'double-clicking the separator should reset both the layout and its remembered ratio')

// Rulebook: latest version by default, historical versions remain readable.
await click(document.querySelector('[data-db="arena-rule-open"]'))
await waitFor(() => document.querySelector('[data-db="arena-rule-dialog"]') !== null, 'the rulebook dialog should open')
expect(document.querySelector('[data-db="arena-rule-text"]')?.textContent.includes('空刀') === true
  && document.querySelector('[data-db="arena-rule-text"]')?.textContent.includes('自爆') === true
  && document.querySelector('[data-db="arena-rule-text"]')?.textContent.includes('平票 PK') === true
  && document.querySelector('[data-db="arena-rule-dialog"]')?.textContent.includes('当前生效 v6'),
  'the rulebook should show the latest rules by default')
await click(document.querySelector('[data-db="arena-rule-version-1"]'))
expect(document.querySelector('[data-db="arena-rule-text"]')?.textContent.includes('空刀') === false
  && document.querySelector('[data-db="arena-rule-text"]')?.textContent.includes('自刀') === true
  && document.querySelector('[data-db="arena-rule-dialog"]')?.textContent.includes('历史版本'),
  'older rule versions should stay readable and differ from the latest version')
await click(document.querySelector('[data-db="arena-rule-dialog"] .db-arena-dialog-head .db-arena-btn'))
await waitFor(() => document.querySelector('[data-db="arena-rule-dialog"]') === null, 'closing the rulebook should work')

// Temporarily present the same game as finished with a completed review
// meeting, a God judgment and one pending lesson. This exercises the new
// post-game JSX in the real bundle, then puts the running snapshot back for
// the delete flow below.
{
  const originalGame = boardHost.arena.games[0]
  const originalEvents = boardHost.arena.events.get(originalGame.id)
  const lastSeq = originalEvents.reduce((max, event) => Math.max(max, event.seq ?? 0), 0)
  const scores = Array.from({ length: 9 }, (_, index) => ({
    seat: index + 1,
    score: index === 2 ? 9.5 : index === 0 ? 5 : 7,
    comment: '按表现打分',
  }))
  const finishedGame = {
    ...originalGame,
    status: 'finished',
    state: { ...originalGame.state, phase: 'ended', winner: 'wolves', winReason: '所有平民已出局（屠边）' },
    godModel: { provider: 'openai', model: 'gpt-6' },
    god: {
      model: { provider: 'openai', model: 'gpt-6' },
      status: 'awaiting-confirm',
      review: { status: 'done', quota: 2, round: 2, seatIndex: 0, totalPosts: 1, errors: [], startedAt: Date.now() - 1000, finishedAt: Date.now() },
      judge: {
        status: 'done', rubricVersion: 'arena-rubric-v2', model: { provider: 'openai', model: 'gpt-6' },
        summary: '上帝总结：胜方最佳是 3 号，败方最佳是 1 号。',
        scores, mvp: 3, svp: 1,
        titles: [{ title: '破局者', seat: 3, reason: '关键时刻给出正确方向' }, { title: '小丑', seat: 1, reason: '骚操作带来负面作用' }],
        loopholes: [{ summary: '示例漏洞', evidenceSeqs: [1], proposedRule: '补充示例规则。' }],
        pendingLessons: [{ id: 'lesson-smoke-1', text: '复盘会后由上帝整理出的待确认经验。', rationale: '值得沉淀', sourceSeats: [2, 5], sourceGameId: originalGame.id, createdAt: Date.now() }],
      },
    },
  }
  const finishedEvents = [...originalEvents, {
    seq: lastSeq + 1, at: Date.now(), day: 1, kind: 'review_post', visibility: 'public', actor: 1,
    text: '复盘发言：这局各有失误。', data: { round: 1, memories: ['候选经验'] },
  }]
  const rating = (gameId, provider, model, reasoningEffort, score, extra = {}) => ({
    gameId, seat: 1, provider, model, ...(reasoningEffort.length > 0 ? { reasoningEffort } : {}),
    score, isMvp: false, isSvp: false, titles: [], ...extra,
  })
  const statsRatings = [
    rating('smoke-g1', 'deepseek', 'deepseek-v4.1-pro', 'high', 9, { seat: 1, isMvp: true, titles: ['破局者'] }),
    rating('smoke-g2', 'deepseek', 'deepseek-v4.1-pro', 'high', 9.5, { seat: 2, titles: ['狼王'] }),
    rating('smoke-g3', 'deepseek', 'deepseek-v4.1-pro', 'high', 9, { seat: 3 }),
    rating('smoke-g1', 'openai', 'gpt-6', '', 8, { seat: 4, isSvp: true, titles: ['小丑'] }),
    rating('smoke-g2', 'openai', 'gpt-6', '', 8.5, { seat: 5, isMvp: true }),
    rating('smoke-g3', 'openai', 'gpt-6', '', 8.5, { seat: 6 }),
    rating('smoke-g1', 'moonshot', 'kimi-k3.1-pro', '', 7, { seat: 7 }),
    rating('smoke-g2', 'moonshot', 'kimi-k3.1-pro', '', 7.5, { seat: 8 }),
    rating('smoke-g3', 'moonshot', 'kimi-k3.1-pro', '', 7.5, { seat: 9 }),
    rating('smoke-g1', 'huoshan', 'glm-5.4', '', 5, { seat: 1 }),
    rating('smoke-g2', 'huoshan', 'glm-5.4', '', 5, { seat: 2 }),
    rating('smoke-g3', 'huoshan', 'glm-5.4', '', 5, { seat: 3 }),
    rating('smoke-g1', 'deepseek', 'deepseek-v4.1-pro', 'low', 8.5, { seat: 4 }),
  ]
  boardHost.arena.ratings.push(...statsRatings)
  boardHost.arena.games[0] = finishedGame
  boardHost.arena.events.set(originalGame.id, finishedEvents)
  await waitFor(() => document.querySelector('[data-db="arena-review-meeting"]') !== null
    && document.querySelector('[data-db="arena-god-summary"]') !== null,
  'a finished game should render the review meeting and God judgment', 3000)
  expect(document.querySelector('[data-db="arena-god-score-3"]')?.textContent.includes('9.5') === true
    && document.querySelectorAll('.db-arena-mvp-badge').length === 1
    && document.querySelectorAll('.db-arena-svp-badge').length === 1,
    'the God judgment UI should show all seat scores with exactly one MVP badge and one SVP badge')
  expect(document.querySelector('[data-db="arena-god-titles"]')?.textContent.includes('破局者') === true
    && document.querySelector('[data-db="arena-god-titles"]')?.textContent.includes('小丑') === true,
    'optional titles and their reasons should render in the God judgment section')
  expect(document.querySelector('[data-db="arena-pending-lessons"]')?.textContent.includes('待确认经验') === true,
    'the pending lesson confirmation list should render with the God-proposed entry')
  expect(document.querySelector('[data-db="arena-review-meeting"]')?.textContent.includes('复盘发言') === true
    && document.querySelector('[data-db="arena-review-meeting"]')?.textContent.includes('候选经验') === true,
    'review posts and lesson candidates should render in the review-meeting section')
  expect(document.querySelector('[data-confirm="rules"]')?.textContent.includes('待确认 · 规则修订') === true
    && document.querySelector('[data-confirm="rules"]')?.textContent.includes('采纳为 v7') === true
    && document.querySelector('[data-confirm="lessons"]')?.textContent.includes('待确认 · 公共经验') === true,
    'rules and public lessons should be two separate confirmation panels')
  {
    const replayBar = document.querySelector('[data-db="arena-replaybar"]')
    const filterHeader = document.querySelector('.db-arena-filters')
    const upperStage = document.querySelector('[data-db="arena-stagebody"]')
    expect(replayBar !== null && filterHeader?.contains(replayBar) === true
      && upperStage?.contains(replayBar) === false
      && filterHeader?.querySelector('.db-arena-filter-tabs[role="tablist"]') !== null
      && replayBar?.parentElement?.classList.contains('db-arena-feed-tools') === true,
      'replay controls should live at the right end of the timeline header, not inside the upper stage')
    const startReplay = [...(replayBar?.querySelectorAll('button') ?? [])].find(node => node.textContent.includes('从头回放'))
    expect(startReplay !== undefined, 'a finished game should expose the replay entry in the timeline header')
    await click(startReplay)
    await waitFor(() => document.querySelector('[data-db="arena-replaybar"]')?.textContent.includes('上一步') === true,
      'starting replay should expand the replay controls in place')
    expect(document.querySelector('[data-db="arena-replaybar"]')?.querySelectorAll('button').length === 4
      && document.querySelector('.db-arena-feed-count')?.textContent === '1 条',
      'replay controls should stay grouped in the same header while only the replayed events show')
    const exitReplay = [...document.querySelectorAll('[data-db="arena-replaybar"] button')].find(node => node.textContent.includes('退出回放'))
    await click(exitReplay)
    await waitFor(() => document.querySelector('[data-db="arena-replaybar"]')?.textContent.includes('从头回放') === true,
      'exiting replay should restore the idle replay controls')
  }
  expect(document.querySelector('[data-confirm="rules"] input[type="checkbox"]') === null
    && document.querySelector('[data-confirm="lessons"] input[type="checkbox"]') !== null
    && document.querySelectorAll('.db-arena-loophole-actions button').length === 2,
    'rule proposals should use accept/ignore actions while lessons keep checkboxes in their own panel')
  await click(document.querySelector('[data-db="arena-stats-open"]'))
  await waitFor(() => document.querySelector('[data-db="arena-stats-dialog"]') !== null, 'the model statistics dialog should open')
  const statsDialog = document.querySelector('[data-db="arena-stats-dialog"]')
  expect(statsDialog?.textContent.includes('满 3 场才入档') === true
    && document.querySelector('[data-db="arena-tier-S"]')?.textContent.includes('deepseek-v4.1-pro') === true
    && document.querySelector('[data-db="arena-tier-A"]')?.textContent.includes('gpt-6') === true
    && document.querySelector('[data-db="arena-tier-D"]')?.textContent.includes('glm-5.4') === true,
    'the stats panel should show the S–D tier ladder ordered by average score')
  expect(statsDialog?.textContent.includes('未定级') === true
    && statsDialog?.textContent.includes('Low') === true
    && statsDialog?.textContent.includes('High') === true,
    'insufficient samples should be clearly unranked and reasoning levels shown separately')
  expect(statsDialog?.textContent.includes('破局者 ×1') === true
    && statsDialog?.textContent.includes('狼王 ×1') === true
    && statsDialog?.textContent.includes('共 2 次') === true,
    'optional title counts should be listed by title and totalled')
  expect(document.querySelectorAll('[data-db="arena-stats-row"]').length === 5,
    'model details should split the same model by reasoning level')
  await click(statsDialog.querySelector('.db-arena-dialog-head .db-arena-btn'))
  await waitFor(() => document.querySelector('[data-db="arena-stats-dialog"]') === null, 'closing the statistics dialog should work')
  boardHost.arena.games[0] = originalGame
  boardHost.arena.events.set(originalGame.id, originalEvents)
  boardHost.arena.ratings.length = 0
  await waitFor(() => document.querySelector('.db-arena-status.is-running') !== null,
    'the running snapshot should be restored before the delete flow', 3000)
}

const arenaDeleteButton = document.querySelector('[data-db="arena-delete-arena-smoke-1"]')
expect(arenaDeleteButton !== null && !arenaDeleteButton.disabled,
  'every arena history row should expose a delete action')
await click(arenaDeleteButton)
await waitFor(() => document.querySelector('.db-arena-confirm') !== null, 'deleting a game should ask for confirmation')
expect(document.querySelector('.db-arena-confirm-risk')?.textContent.includes('进行中') === true,
  'deleting a running game should warn that the in-flight round will be aborted')
await click(document.querySelector('[data-db="arena-delete-cancel"]'))
await waitFor(() => document.querySelector('.db-arena-confirm') === null, 'cancelling should close the delete confirmation')
expect(boardHost.arena.games.length === 1 && document.querySelectorAll('.db-arena-game-row').length === 1,
  'cancelling deletion should keep the game and its history row')
await click(document.querySelector('[data-db="arena-delete-arena-smoke-1"]'))
await waitFor(() => document.querySelector('[data-db="arena-delete-confirm"]') !== null, 'confirmation should reopen')
await click(document.querySelector('[data-db="arena-delete-confirm"]'))
await waitFor(() => document.querySelectorAll('.db-arena-game-row').length === 0, 'confirming should remove the row')
await waitFor(() => document.querySelector('[data-db="arena-view"] .db-arena-empty') !== null,
  'deleting the selected last game should return to the empty arena')
expect(boardHost.arena.games.length === 0 && boardHost.arena.events.size === 0,
  'deleting a game should remove its snapshot and timeline')
expect(document.querySelector('[data-db="arena-error"]') === null,
  'deleting a selected game should not leave a stale detail-fetch error behind')


// ---------------------------------------------------------------------------
// Session mirror: authoritative status, external turns, steering, goal/system
// wakes, backfill, rev-conflict, prompt confirmation and ownership.
// ---------------------------------------------------------------------------
{
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
  const seedTurnLog = (sessionId, turn, rpcId, task, answer) => {
    agentTurnOf.set(sessionId, Math.max(agentTurnOf.get(sessionId) ?? 0, turn))
    pushEvent(sessionId, 'turn/start', { turn })
    pushEvent(sessionId, 'user/message', {
      role: 'user', source: { kind: 'user', rpcId }, content: [{ type: 'text', text: task }],
    })
    pushEvent(sessionId, 'assistant/message', {
      turn, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: answer }] },
    })
    pushEvent(sessionId, 'turn/end', { turn, reason: { kind: 'completed' } })
  }
  const cardByTitle = title => cards().find(card => card.querySelector('.db-card-title')?.textContent === title)
  const cardTasks = card => [...card.querySelectorAll('.db-turn')].map(node => node.textContent).join(' | ')
  const mountAt = async payload => {
    waitScript.length = 0
    holdPrompts = 0
    heldPrompts.length = 0
    openTurns.length = 0
    blockedSessions.clear()
    const view = await reseed(payload)
    await act(async () => { await pause(950) })
    await flush()
    return view
  }
  const baseSeed = {
    ...LEDGER_SHELL,
    v: 4,
  }

  // M1. A completed card is pulled live by an external Session prompt, then
  //     closes that new turn with its answer; the old turn is untouched.
  seedTurnLog('s-mirror-ext', 1, 'rpc-ext-old', '旧任务', '旧回复')
  const extCard = await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-ext', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '外部拉起卡',
      mode: 'continue', sessionId: 's-mirror-ext', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-ext:1', task: '旧任务', status: 'done', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, endedAt: Date.now() - 50_000, report: '旧回复',
        requestId: 'rpc-ext-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board',
      }],
    }],
  })
  const extCardNode = () => document.querySelector('.db-card')
  expect(extCardNode()?.getAttribute('data-status') === 'done', 'seeded completed card should be done')
  pushEvent('s-mirror-ext', 'turn/start', { turn: 2 })
  pushEvent('s-mirror-ext', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-ext-new' }, content: [{ type: 'text', text: '外部用户新任务' }],
  })
  publishStatus('s-mirror-ext', undefined, true)
  await flush()
  await waitFor(() => extCardNode()?.getAttribute('data-status') === 'running'
    && extCardNode().textContent.includes('外部用户新任务'), 'completed card to follow an external prompt immediately')
  pushEvent('s-mirror-ext', 'assistant/message', {
    turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '外部新回复' }] },
  })
  pushEvent('s-mirror-ext', 'turn/end', { turn: 2, reason: { kind: 'completed' } })
  publishStatus('s-mirror-ext', undefined, false)
  await flush()
  await waitFor(() => extCardNode()?.getAttribute('data-status') === 'done'
    && extCardNode().textContent.includes('外部新回复'), 'external turn to finish with its report')
  await waitFor(() => hostTurns().filter(row => row.threadId === 'mirror-ext').length === 2,
    'external prompt to persist its own turn')
  const extHostTurns = hostTurns().filter(row => row.threadId === 'mirror-ext').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  expect(extHostTurns[0].report === '旧回复' && extHostTurns[1].origin === 'user'
    && extHostTurns[1].requestId === 'rpc-ext-new' && extHostTurns[1].report === '外部新回复',
  `external turn must be one new owner turn, saw ${JSON.stringify(extHostTurns.map(t => [t.origin, t.requestId, t.report]))}`)

  // M2. An unknown rpcId inside the active agentTurn is a steer, not a second turn.
  pushEvent('s-mirror-steer', 'turn/start', { turn: 1 })
  pushEvent('s-mirror-steer', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-steer-main' }, content: [{ type: 'text', text: '主任务' }],
  })
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-steer', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '插话卡',
      mode: 'continue', sessionId: 's-mirror-steer', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-steer:1', task: '主任务', status: 'running', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, requestId: 'rpc-steer-main', agentTurn: 1, promptSeq: 1, origin: 'board',
      }],
    }],
  })
  publishStatus('s-mirror-steer', undefined, true)
  await flush()
  await waitFor(() => document.querySelector('.db-card')?.getAttribute('data-status') === 'running', 'steer card to run')
  pushEvent('s-mirror-steer', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-steer-extra' }, content: [{ type: 'text', text: '插进来的补充' }],
  })
  await flush()
  await waitFor(() => document.querySelector('.db-card')?.textContent.includes('插进来的补充'), 'steer text to land in the running turn')
  pushEvent('s-mirror-steer', 'assistant/message', {
    turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '带插话的回复' }] },
  })
  pushEvent('s-mirror-steer', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
  publishStatus('s-mirror-steer', undefined, false)
  await flush()
  await waitFor(() => document.querySelector('.db-card')?.getAttribute('data-status') === 'done', 'steered turn to finish')
  await waitFor(() => {
    const rows = hostTurns().filter(row => row.threadId === 'mirror-steer')
    return rows.length === 1 && rows[0].report === '带插话的回复'
      && rows[0].steers?.some(line => line.text === '插进来的补充') === true
  }, 'the one steered turn with its text and answer to persist')
  expect(hostTurns().filter(row => row.threadId === 'mirror-steer').length === 1,
    'a steer must never add a duplicate turn')

  // M3. Goal rounds stay one turn per agent turn, including a new goal round after done.
  seedTurnLog('s-mirror-goal', 1, 'rpc-goal-old', '旧任务', '旧回复')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-goal', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '目标续跑卡',
      mode: 'continue', sessionId: 's-mirror-goal', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-goal:1', task: '旧任务', status: 'done', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, endedAt: Date.now() - 50_000, report: '旧回复',
        requestId: 'rpc-goal-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board',
      }],
    }],
  })
  pushEvent('s-mirror-goal', 'turn/start', { turn: 2 })
  pushEvent('s-mirror-goal', 'user/message', {
    role: 'user', source: { kind: 'goal', goalId: 'goal-mirror', revision: 1, round: 1 },
    content: [{ type: 'text', text: '目标第一轮' }],
  })
  publishStatus('s-mirror-goal', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('目标续跑卡')?.getAttribute('data-status') === 'running', 'goal round 1 to run')
  pushEvent('s-mirror-goal', 'assistant/message', {
    turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '目标第一轮完成' }] },
  })
  pushEvent('s-mirror-goal', 'turn/end', { turn: 2, reason: { kind: 'completed' } })
  publishStatus('s-mirror-goal', undefined, false)
  await flush()
  await waitFor(() => cardByTitle('目标续跑卡')?.getAttribute('data-status') === 'done', 'goal round 1 to finish')
  pushEvent('s-mirror-goal', 'turn/start', { turn: 3 })
  pushEvent('s-mirror-goal', 'user/message', {
    role: 'user', source: { kind: 'goal', goalId: 'goal-mirror', revision: 1, round: 2 },
    content: [{ type: 'text', text: '目标第二轮' }],
  })
  publishStatus('s-mirror-goal', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('目标续跑卡')?.getAttribute('data-status') === 'running'
    && cardByTitle('目标续跑卡').textContent.includes('目标第二轮'), 'a new goal round after done to run')
  pushEvent('s-mirror-goal', 'assistant/message', {
    turn: 3, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '目标第二轮完成' }] },
  })
  pushEvent('s-mirror-goal', 'turn/end', { turn: 3, reason: { kind: 'completed' } })
  publishStatus('s-mirror-goal', undefined, false)
  await flush()
  await waitFor(() => hostTurns().filter(row => row.threadId === 'mirror-goal').length === 3, 'both goal rounds to persist')
  const goalTurns = hostTurns().filter(row => row.threadId === 'mirror-goal').sort((a, b) => (a.agentTurn ?? 0) - (b.agentTurn ?? 0))
  expect(goalTurns[1].origin === 'goal' && goalTurns[1].goalRound === 1 && goalTurns[2].goalRound === 2
    && goalTurns[2].requestId === undefined, 'goal identity should attribute each internal follow-up once')

  // M4. A subagent-settled system wake creates its own turn; injected context does not.
  seedTurnLog('s-mirror-wake', 1, 'rpc-wake-old', '旧任务', '旧回复')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-wake', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '系统唤醒卡',
      mode: 'continue', sessionId: 's-mirror-wake', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-wake:1', task: '旧任务', status: 'done', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, endedAt: Date.now() - 50_000, report: '旧回复',
        requestId: 'rpc-wake-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board',
      }],
    }],
  })
  pushEvent('s-mirror-wake', 'turn/start', { turn: 2 })
  pushEvent('s-mirror-wake', 'user/message', {
    role: 'user', source: { kind: 'subagent-settled', summary: '子代理回执续跑', senderSessionId: 'child-9' },
    content: [{ type: 'text', text: 'Background subagent finished' }],
  })
  publishStatus('s-mirror-wake', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('系统唤醒卡')?.getAttribute('data-status') === 'running', 'system wake turn to run')
  pushEvent('s-mirror-wake', 'user/message', {
    role: 'user', source: { kind: 'time-context' }, content: [{ type: 'text', text: 'Time sampled mid-turn' }],
  })
  await flush()
  await act(async () => { await pause(350) })
  expect(hostTurns().filter(row => row.threadId === 'mirror-wake').length === 2,
    'injected context must not create a third turn')
  pushEvent('s-mirror-wake', 'assistant/message', {
    turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '唤醒轮回答' }] },
  })
  pushEvent('s-mirror-wake', 'turn/end', { turn: 2, reason: { kind: 'completed' } })
  publishStatus('s-mirror-wake', undefined, false)
  await flush()
  await waitFor(() => cardByTitle('系统唤醒卡')?.getAttribute('data-status') === 'done'
    && cardByTitle('系统唤醒卡').textContent.includes('唤醒轮回答'), 'system wake turn to complete')
  const wakeTurn = hostTurns().find(row => row.threadId === 'mirror-wake' && row.agentTurn === 2)
  expect(wakeTurn?.origin === 'system' && wakeTurn.sourceKind === 'subagent-settled',
    'system wake should carry its origin and sourceKind')

  // M5. Old ledger backfill recovers the missing middle turn and preserves existing answers.
  seedTurnLog('s-mirror-backfill', 1, 'rpc-bf-1', '第一轮', '日志一')
  seedTurnLog('s-mirror-backfill', 2, 'rpc-bf-2', '缺失的第二轮', '日志二')
  seedTurnLog('s-mirror-backfill', 3, 'rpc-bf-3', '第三轮', '日志三')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-backfill', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '回填卡',
      mode: 'continue', sessionId: 's-mirror-backfill', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [
        { id: 'mirror-backfill:1', task: '第一轮', status: 'done', createdAt: Date.now() - 60_000, report: '原一', requestId: 'rpc-bf-1', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' },
        { id: 'mirror-backfill:3', task: '第三轮', status: 'done', createdAt: Date.now() - 40_000, report: '原三', requestId: 'rpc-bf-3', agentTurn: 3, promptSeq: 9, endReason: 'completed', origin: 'board' },
      ],
    }],
  })
  await waitFor(() => hostTurns().filter(row => row.threadId === 'mirror-backfill').length === 3, 'backfill to recover the missing turn')
  const backfilled = hostTurns().filter(row => row.threadId === 'mirror-backfill').sort((a, b) => (a.agentTurn ?? 0) - (b.agentTurn ?? 0))
  expect(backfilled.map(row => row.agentTurn).join(',') === '1,2,3'
    && backfilled[0].report === '原一' && backfilled[2].report === '原三' && backfilled[1].report === '日志二',
  `backfill should merge only the missing turn, saw ${JSON.stringify(backfilled.map(row => [row.agentTurn, row.report]))}`)

  // M6. Two cards bound to one Session: only the newest open owner claims new turns.
  seedTurnLog('s-mirror-owner', 1, 'rpc-owner-old', '共享旧任务', '共享旧回复')
  await mountAt({
    ...baseSeed,
    threads: [
      {
        id: 'mirror-owner-a', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '旧所有者卡',
        mode: 'continue', sessionId: 's-mirror-owner', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 40_000,
        turns: [{ id: 'mirror-owner-a:1', task: '共享旧任务', status: 'done', createdAt: Date.now() - 60_000, report: '共享旧回复', requestId: 'rpc-owner-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
      },
      {
        id: 'mirror-owner-b', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '新所有者卡',
        mode: 'continue', sessionId: 's-mirror-owner', createdAt: Date.now() - 50_000, updatedAt: Date.now() - 30_000,
        turns: [{ id: 'mirror-owner-b:1', task: '共享旧任务', status: 'done', createdAt: Date.now() - 50_000, report: '共享旧回复', requestId: 'rpc-owner-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
      },
    ],
  })
  pushEvent('s-mirror-owner', 'turn/start', { turn: 2 })
  pushEvent('s-mirror-owner', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-owner-new' }, content: [{ type: 'text', text: '只归新所有者' }],
  })
  publishStatus('s-mirror-owner', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('新所有者卡')?.getAttribute('data-status') === 'running', 'owner card to claim the new external turn')
  expect(!cardByTitle('旧所有者卡')?.textContent.includes('只归新所有者'), 'non-owner card must keep its historical snapshot')
  pushEvent('s-mirror-owner', 'assistant/message', {
    turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '所有者回复' }] },
  })
  pushEvent('s-mirror-owner', 'turn/end', { turn: 2, reason: { kind: 'completed' } })
  publishStatus('s-mirror-owner', undefined, false)
  await flush()
  await waitFor(() => cardByTitle('新所有者卡')?.getAttribute('data-status') === 'done', 'owner card to finish new turn')
  await waitFor(() => hostTurns().filter(row => row.threadId === 'mirror-owner-b').length === 2, 'new turn to belong to owner card')
  expect(hostTurns().filter(row => row.threadId === 'mirror-owner-a').length === 1,
    'non-owner card must not receive a duplicate turn')

  // M7. Unknown/unavailable authority is shown as unknown, never as the stored terminal.
  const realMirrorState = ctx.remote.session.state
  let failMirrorState = true
  ctx.remote.session.state = async (request) => {
    if (request.sessionId === 's-mirror-unknown' && failMirrorState) throw new Error('host offline')
    if (request.sessionId === 's-mirror-emptyrun') {
      return { ok: true, value: { cursor: -1, active: true, running: true, queue: [], pendingInput: [] } }
    }
    return realMirrorState(request)
  }
  seedTurnLog('s-mirror-unknown', 1, 'rpc-unknown-old', '未知旧任务', '未知旧回复')
  await mountAt({
    ...baseSeed,
    threads: [
      {
        id: 'mirror-unknown', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '未知状态卡',
        mode: 'continue', sessionId: 's-mirror-unknown', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
        turns: [{ id: 'mirror-unknown:1', task: '未知旧任务', status: 'done', createdAt: Date.now() - 60_000, report: '未知旧回复', requestId: 'rpc-unknown-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
      },
      {
        id: 'mirror-emptyrun', workspaceId: 'w2', workspaceTitle: 'b2b-web', title: '运行占位卡',
        mode: 'continue', sessionId: 's-mirror-emptyrun', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
        turns: [{ id: 'mirror-emptyrun:1', task: '占位旧任务', status: 'done', createdAt: Date.now() - 60_000, report: '占位旧回复', requestId: 'rpc-empty-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
      },
    ],
  })
  await waitFor(() => cardByTitle('未知状态卡')?.getAttribute('data-status') === 'unknown'
    && cardByTitle('未知状态卡').textContent.includes('状态未知'), 'unavailable Session state to render status unknown')
  await waitFor(() => cardByTitle('运行占位卡')?.textContent.includes('运行中 · 正在同步轮次…'),
    'authority running with no projected turn to show a running placeholder')
  failMirrorState = false
  window.dispatchEvent(new window.Event('online'))
  await flush()
  await waitFor(() => cardByTitle('未知状态卡')?.getAttribute('data-status') === 'done',
    'reconnect to recover the terminal state after the Session becomes readable')
  ctx.remote.session.state = realMirrorState

  // M8. Prompt RPC network failure/timeout after Host admission confirms from
  //     queue/log instead of failing or re-sending; the turn lands once.
  seedTurnLog('s-mirror-net', 1, 'rpc-net-old', '旧任务', '旧回复')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-net', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '确认发送卡',
      mode: 'continue', sessionId: 's-mirror-net', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{ id: 'mirror-net:1', task: '旧任务', status: 'done', createdAt: Date.now() - 60_000, report: '旧回复', requestId: 'rpc-net-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
    }],
  })
  const sendReplyOnNet = async (text) => {
    const card = cardByTitle('确认发送卡')
    if (!card.querySelector('.db-reply')) {
      await click([...card.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
    }
    await typeIntoEditor(card.querySelector('.db-reply .db-input'), text)
    await click([...card.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
  }
  const promptCallsForNet = () => calls.filter(([name, request]) => name === 'prompt' && request?.sessionId === 's-mirror-net').length
  const beforeNet = promptCallsForNet()
  waitScript.push('network-after-accept')
  await sendReplyOnNet('网络断开但已接收')
  await waitFor(() => cardByTitle('确认发送卡')?.getAttribute('data-status') === 'done'
    && cardByTitle('确认发送卡').textContent.includes('网络断开但已接收'), 'network-dropped prompt to confirm from the log')
  expect(promptCallsForNet() === beforeNet + 1, 'a network-dropped prompt must not be auto-sent twice')
  waitScript.push('timeout-after-accept')
  await sendReplyOnNet('超时但已接收')
  await waitFor(() => cardByTitle('确认发送卡')?.getAttribute('data-status') === 'done'
    && cardByTitle('确认发送卡').textContent.includes('超时但已接收'), 'timed-out prompt to confirm from the log', 6500)
  expect(promptCallsForNet() === beforeNet + 2, 'a timed-out prompt must not be auto-sent twice')
  expect(!cardByTitle('确认发送卡')?.textContent.includes('发送结果未确认'), 'confirmed prompts must not show an unconfirmed error')

  // M9. Queue cancellation refused by the Host stays queued for reconciliation;
  //     a later confirmed withdrawal removes it without a stopped tombstone.
  agentTurnOf.set('s-mirror-cancel', 1)
  pushEvent('s-mirror-cancel', 'turn/start', { turn: 1 })
  pushEvent('s-mirror-cancel', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-cancel-main' }, content: [{ type: 'text', text: '正在跑的主任务' }],
  })
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-cancel', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '排队取消卡',
      mode: 'continue', sessionId: 's-mirror-cancel', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{ id: 'mirror-cancel:1', task: '正在跑的主任务', status: 'running', createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000, requestId: 'rpc-cancel-main', agentTurn: 1, promptSeq: 1, origin: 'board' }],
    }],
  })
  publishStatus('s-mirror-cancel', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('排队取消卡')?.getAttribute('data-status') === 'running', 'cancel fixture to run')
  holdPrompts = 1
  {
    const card = cardByTitle('排队取消卡')
    await click([...card.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
    await typeIntoEditor(card.querySelector('.db-reply .db-input'), '要取消的排队')
    await click([...card.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
  }
  await waitFor(() => cardByTitle('排队取消卡')?.querySelector('.db-queue-row') !== null, 'queued reply to wait in the strip')
  const realUpdateQueue = ctx.remote.session.updateQueue
  let refuseRemove = true
  ctx.remote.session.updateQueue = async (request) => {
    if (request?.sessionId === 's-mirror-cancel' && request?.action?.kind === 'remove' && refuseRemove) {
      refuseRemove = false
      return { ok: false, error: { code: 'gateway/internal', message: 'queue write failed' } }
    }
    return realUpdateQueue(request)
  }
  await click(cardByTitle('排队取消卡').querySelector('.db-queue-row .db-queue-cancel'))
  await flush()
  await act(async () => { await pause(100) })
  expect(cardByTitle('排队取消卡')?.querySelector('.db-queue-row') !== null,
    'a refused queue withdrawal must keep the prompt queued pending reconciliation')
  expect(!cardByTitle('排队取消卡')?.textContent.includes('本轮已停止'),
    'a refused queue withdrawal must not fabricate a stopped turn')
  await click(cardByTitle('排队取消卡').querySelector('.db-queue-row .db-queue-cancel'))
  await waitFor(() => cardByTitle('排队取消卡')?.querySelector('.db-queue-row') === null, 'confirmed withdrawal to clear the queue row')
  ctx.remote.session.updateQueue = realUpdateQueue
  heldPrompts.length = 0
  holdPrompts = 0

  // M10. Rev-conflict: another client writes first; our just-sent turn must not
  //      be swallowed and the Host snapshot keeps both clients' rows.
  seedTurnLog('s-mirror-conflict', 1, 'rpc-conflict-old', '冲突旧任务', '冲突旧回复')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-conflict', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '冲突合并卡',
      mode: 'continue', sessionId: 's-mirror-conflict', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{ id: 'mirror-conflict:1', task: '冲突旧任务', status: 'done', createdAt: Date.now() - 60_000, report: '冲突旧回复', requestId: 'rpc-conflict-old', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board' }],
    }],
  })
  await waitFor(() => hostThreads().some(row => row.id === 'mirror-conflict'), 'conflict fixture to reach the Host ledger')
  // Another client commits its own card immediately after our atomic initial
  // turn row lands, so the debounced full-row write still hits rev-conflict.
  boardHost.afterAtomic = () => {
    boardHost.rev += 1
    boardHost.global = { ...boardHost.global, rev: boardHost.rev }
    boardHost.threads.set('other-client-card', {
      id: 'other-client-card', workspaceId: 'w2', workspaceTitle: 'b2b-web', title: '别端卡片',
      mode: 'continue', createdAt: Date.now() - 20_000, updatedAt: Date.now() - 10_000, turns: [],
    })
    boardHost.turns.set('other-client-card_other-turn', {
      id: 'other-turn', threadId: 'other-client-card', order: 0, task: '别端任务', status: 'done',
      createdAt: Date.now() - 20_000, report: '别端回复', origin: 'board',
    })
  }
  waitScript.push('completed')
  {
    const card = cardByTitle('冲突合并卡')
    await click([...card.querySelectorAll('.db-actions button')].find(node => node.textContent === '继续'))
    await typeIntoEditor(card.querySelector('.db-reply .db-input'), '冲突里发出的回复')
    await click([...card.querySelectorAll('.db-reply .db-actions button')].find(node => node.textContent === '发送'))
  }
  await waitFor(() => hostTurns().some(row => row.threadId === 'mirror-conflict'
    && row.task !== '冲突旧任务' && row.report?.includes('本轮回声：冲突里发出的回复')),
  'rev-conflict merge to persist the sent turn after reconciliation', 5000)
  expect(boardHost.conflicts >= 1, 'M10 should exercise the rev-conflict path after the atomic pre-write')
  await waitFor(() => hostThreads().some(row => row.id === 'other-client-card')
    && hostTurns().some(row => row.threadId === 'other-client-card' && row.task === '别端任务'),
  'rev-conflict merge to keep the other client row')
  expect(hostTurns().filter(row => row.threadId === 'mirror-conflict').length === 2,
    'rev-conflict must keep the previously persisted turn and the newly sent one')
  expect(cardByTitle('冲突合并卡')?.getAttribute('data-status') === 'done',
    'the conflicted card should converge to its authoritative terminal state')

  // M11. A dropped follow stream never fails the turn; reconnect catches up the log.
  pushEvent('s-mirror-drop', 'turn/start', { turn: 1 })
  pushEvent('s-mirror-drop', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-drop-main' }, content: [{ type: 'text', text: '断流重连任务' }],
  })
  const realFollow = ctx.remote.session.follow
  let dropOnce = true
  ctx.remote.session.follow = async function* (request, signal) {
    if (request?.address?.sessionId === 's-mirror-drop' && dropOnce) {
      dropOnce = false
      throw new Error('stream dropped')
    }
    yield* realFollow(request, signal)
  }
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-drop', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '断流重连卡',
      mode: 'continue', sessionId: 's-mirror-drop', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{ id: 'mirror-drop:1', task: '断流重连任务', status: 'running', createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000, requestId: 'rpc-drop-main', agentTurn: 1, promptSeq: 1, origin: 'board' }],
    }],
  })
  publishStatus('s-mirror-drop', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('断流重连卡')?.getAttribute('data-status') === 'running', 'drop fixture to run')
  await act(async () => { await pause(700) })
  expect(cardByTitle('断流重连卡')?.getAttribute('data-status') === 'running'
    && !cardByTitle('断流重连卡')?.textContent.includes('失败'), 'a dropped stream must not fail the running turn')
  pushEvent('s-mirror-drop', 'assistant/message', {
    turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '重连后的回复' }] },
  })
  pushEvent('s-mirror-drop', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
  publishStatus('s-mirror-drop', undefined, false)
  await flush()
  await waitFor(() => cardByTitle('断流重连卡')?.getAttribute('data-status') === 'done'
    && cardByTitle('断流重连卡').textContent.includes('重连后的回复'), 'reconnected mirror to settle the turn', 4000)
  ctx.remote.session.follow = realFollow

  // M12. A reload while running recovers the reply when the ending arrives later.
  pushEvent('s-mirror-reload', 'turn/start', { turn: 1 })
  pushEvent('s-mirror-reload', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-reload-main' }, content: [{ type: 'text', text: '刷新中的任务' }],
  })
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-reload', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '重载恢复卡',
      mode: 'continue', sessionId: 's-mirror-reload', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{ id: 'mirror-reload:1', task: '刷新中的任务', status: 'running', createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000, requestId: 'rpc-reload-main', agentTurn: 1, promptSeq: 1, origin: 'board' }],
    }],
  })
  publishStatus('s-mirror-reload', undefined, true)
  await flush()
  await waitFor(() => cardByTitle('重载恢复卡')?.getAttribute('data-status') === 'running', 'reload fixture to run')
  await act(async () => { await pause(300) })
  pushRawEvent('s-mirror-reload', 'assistant/message', {
    turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '重载后补回的回复' }] },
  })
  pushRawEvent('s-mirror-reload', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
  publishStatus('s-mirror-reload', undefined, false)
  await flush()
  await waitFor(() => cardByTitle('重载恢复卡')?.getAttribute('data-status') === 'done'
    && cardByTitle('重载恢复卡').textContent.includes('重载后补回的回复'), 'idle reconciliation to recover a late ending', 5000)

  // M12b. A reload can leave the durable cursor already past a running turn's
  //      earlier process events. Rebuild those rows from the log without
  //      moving the cursor, then continue folding live events without duplicates.
  pushRawEvent('s-mirror-rehydrate', 'turn/start', { turn: 1 }, Date.now() - 5000)
  pushRawEvent('s-mirror-rehydrate', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-rehydrate' }, content: [{ type: 'text', text: '重载前的过程任务' }],
  }, Date.now() - 4900)
  pushRawEvent('s-mirror-rehydrate', 'assistant/message', {
    turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'reasoning', text: '先检查工作区状态' }] },
  }, Date.now() - 4800)
  pushRawEvent('s-mirror-rehydrate', 'tool/call', {
    turn: 1, step: 2, callId: 'call-rehydrate-1', name: 'bash',
    arguments: JSON.stringify({ command: 'git status', description: '检查工作区' }),
  }, Date.now() - 4700)
  pushRawEvent('s-mirror-rehydrate', 'tool/result', {
    turn: 1, step: 2, message: { role: 'tool', isError: false, toolCallId: 'call-rehydrate-1', content: [{ type: 'text', text: 'clean' }] },
  }, Date.now() - 4600)
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-rehydrate', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '重载过程恢复卡',
      mode: 'continue', sessionId: 's-mirror-rehydrate', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      sync: { cursor: 4, startSeq: 0 },
      turns: [{
        id: 'mirror-rehydrate:1', task: '重载前的过程任务', status: 'running',
        createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000, requestId: 'rpc-rehydrate',
        agentTurn: 1, promptSeq: 1, origin: 'board',
      }],
    }],
  })
  await flush()
  const rehydratedCard = () => cardByTitle('重载过程恢复卡')
  await waitFor(() => rehydratedCard()?.getAttribute('data-status') === 'running'
    && rehydratedCard().querySelector('.db-live') !== null, 'the active turn and its rebuilt process feed to appear', 5000)
  await waitFor(() => rehydratedCard().querySelector('.db-live')?.textContent.includes('检查工作区'),
    'the pre-reload tool row to be reconstructed from durable events', 5000)
  const rehydratedFeed = rehydratedCard().querySelector('.db-live')
  expect(rehydratedFeed.querySelectorAll('.db-live-row').length >= 2,
    'both the earlier reasoning row and the settled tool row should be restored')
  expect(rehydratedFeed.querySelectorAll('.db-live-row.is-ok').length >= 2,
    'restored tool rows should retain their settled state')
  expect(hostThreads().find(row => row.id === 'mirror-rehydrate')?.sync?.cursor === 4,
    'rebuilding the process feed must not move the durable projection cursor')
  pushEvent('s-mirror-rehydrate', 'tool/call', {
    turn: 1, step: 3, callId: 'call-rehydrate-2', name: 'read',
    arguments: JSON.stringify({ path: 'src/app.ts' }),
  })
  await flush()
  await waitFor(() => rehydratedCard().querySelector('.db-live')?.textContent.includes('src/app.ts'),
    'live events after reload should append to the rebuilt feed')
  expect([...rehydratedCard().querySelectorAll('.db-live-row')]
    .filter(row => row.textContent.includes('运行命令') && row.textContent.includes('检查工作区')).length === 1,
  'the rebuilt feed and live snapshot must not duplicate a restored tool row')
  pushEvent('s-mirror-rehydrate', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
  publishStatus('s-mirror-rehydrate', undefined, false)
  await flush()
  await waitFor(() => rehydratedCard()?.getAttribute('data-status') === 'done',
    'the rebuilt running turn should still settle normally', 5000)

  // M12c. Process-local reasoning/text deltas preview inside the running card
  //      without writing the ledger or changing the projection. A committed
  //      assistant/message retires the preview and shows only authoritative rows.
  pushRawEvent('s-stream-preview', 'turn/start', { turn: 1 }, Date.now() - 5000)
  pushRawEvent('s-stream-preview', 'user/message', {
    role: 'user', source: { kind: 'user', rpcId: 'rpc-stream-preview' }, content: [{ type: 'text', text: '看实时流' }],
  }, Date.now() - 4900)
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-stream-preview', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '流式预览卡',
      mode: 'continue', sessionId: 's-stream-preview', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      sync: { cursor: 1, startSeq: 0 },
      turns: [{
        id: 'mirror-stream-preview:1', task: '看实时流', status: 'running',
        createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000, requestId: 'rpc-stream-preview',
        agentTurn: 1, promptSeq: 1, origin: 'board',
      }],
    }],
  })
  await flush()
  const streamCard = () => cardByTitle('流式预览卡')
  await waitFor(() => streamCard()?.getAttribute('data-status') === 'running' && streamCard().querySelector('.db-live') !== null,
    'the streaming preview turn to start following', 5000)
  const streamStage = streamCard().querySelector('.db-live-scroll')
  expect(streamStage !== null
    && streamStage.querySelector('.db-live-body') !== null
    && streamCard().querySelector('.db-live-resize') !== null
    && streamStage.querySelectorAll('.db-live-row').length === 0,
  'a running turn should already own its fixed-height stage before any row or preview exists')
  pushAssistantStream('s-stream-preview', {
    type: 'start', attemptId: 'attempt-preview-1', revision: 1, turn: 1, step: 1,
  })
  pushAssistantStream('s-stream-preview', {
    type: 'chunk', attemptId: 'attempt-preview-1', revision: 2, index: 0, time: Date.now(),
    chunk: { type: 'reasoning-delta', index: 0, text: '先定位同步链路' },
  })
  pushAssistantStream('s-stream-preview', {
    type: 'chunk', attemptId: 'attempt-preview-1', revision: 3, index: 1, time: Date.now(),
    chunk: { type: 'reasoning-delta', index: 0, text: '，再看流式帧' },
  })
  pushAssistantStream('s-stream-preview', {
    type: 'chunk', attemptId: 'attempt-preview-1', revision: 4, index: 2, time: Date.now(),
    chunk: { type: 'text-delta', index: 1, text: '正在生成结论' },
  })
  await flush()
  await waitFor(() => streamCard().querySelector('.db-live-preview')?.textContent.includes('先定位同步链路，再看流式帧') === true,
    'reasoning deltas to appear in the transient preview', 4000)
  const streamPreviewNode = () => streamCard().querySelector('.db-live-preview')
  expect(streamPreviewNode()?.parentElement === streamStage
    && streamCard().querySelector('.db-live-scroll') === streamStage
    && window.getComputedStyle(streamPreviewNode()).position === 'absolute',
  'the live preview should overlay the existing stage instead of adding flow height to the card')
  expect(streamPreviewNode().querySelector('.is-reasoning .db-live-preview-text')?.textContent === '先定位同步链路，再看流式帧'
    && streamPreviewNode().querySelector('.is-text .db-live-preview-text')?.textContent === '正在生成结论',
  'reasoning and answer text should render as separate preview channels')
  expect(sessionLog('s-stream-preview').length === 2,
    'assistant-stream frames are process-local and must not append durable Session events')
  await click(streamPreviewNode().querySelector('.db-live-preview-head'))
  await flush()
  expect(streamPreviewNode()?.getAttribute('data-collapsed') === 'true'
    && streamPreviewNode()?.querySelector('.db-live-preview-body') === null
    && streamPreviewNode()?.textContent.includes('实时预览') === true
    && streamPreviewNode()?.textContent.includes('先定位同步链路') === false,
  'collapsing the live preview should hide its body while keeping the tinted header as the reopen affordance')
  await waitFor(() => hostGlobal().ui?.livePreviewCollapsed === true,
    'the collapsed preference to persist in the panel UI state', 3000)
  await click(streamPreviewNode().querySelector('.db-live-preview-head'))
  await flush()
  expect(streamPreviewNode()?.getAttribute('data-collapsed') === 'false'
    && streamPreviewNode()?.querySelector('.db-live-preview-body')?.textContent.includes('先定位同步链路，再看流式帧') === true,
  'clicking the header again should expand the live preview at its latest content')

  // The durable commit clears the preview before the matching end frame.
  pushEvent('s-stream-preview', 'assistant/message', {
    turn: 1, step: 1, message: {
      role: 'assistant',
      content: [{ type: 'reasoning', text: '先定位同步链路，再看流式帧' }, { type: 'text', text: '正式答复已提交' }],
    },
  })
  await flush()
  await waitFor(() => streamCard().querySelector('.db-live-preview') === null
    && streamCard().querySelector('.db-live')?.textContent.includes('正式答复已提交') === true,
  'the committed assistant row to replace the transient preview', 4000)
  expect(streamCard().querySelector('.db-live')?.textContent.includes('正在生成结论') === false,
    'stale preview text must not remain beside the authoritative committed row')
  expect(streamCard().querySelector('.db-live-scroll') === streamStage
    && streamStage.querySelector('.db-live-body') !== null,
  'clearing the preview should reveal the same fixed stage without changing the card structure')
  pushAssistantStream('s-stream-preview', {
    type: 'end', attemptId: 'attempt-preview-1', revision: 5, index: 3,
    outcome: { kind: 'committed', eventType: 'assistant/message', seq: 2 },
  })

  // A second step can stream again; an abandoned end removes only its preview
  // while the turn keeps running.
  pushAssistantStream('s-stream-preview', {
    type: 'start', attemptId: 'attempt-preview-2', revision: 6, turn: 1, step: 2,
  })
  pushAssistantStream('s-stream-preview', {
    type: 'chunk', attemptId: 'attempt-preview-2', revision: 7, index: 0, time: Date.now(),
    chunk: { type: 'text-delta', index: 0, text: '第二个步骤的实时输出' },
  })
  await flush()
  await waitFor(() => streamPreviewNode()?.textContent.includes('第二个步骤的实时输出') === true,
    'a later step to show its own transient preview', 4000)
  pushAssistantStream('s-stream-preview', {
    type: 'end', attemptId: 'attempt-preview-2', revision: 8, index: 1, outcome: { kind: 'abandoned' },
  })
  await flush()
  await waitFor(() => streamPreviewNode() === null && streamCard()?.getAttribute('data-status') === 'running',
    'an abandoned attempt to clear its preview without ending the turn', 4000)
  pushEvent('s-stream-preview', 'turn/end', { turn: 1, reason: { kind: 'completed' } })
  publishStatus('s-stream-preview', undefined, false)
  await flush()
  await waitFor(() => streamCard()?.getAttribute('data-status') === 'done',
    'the preview turn to settle normally', 5000)

  // M13. A context-only next-step queue item does not block filing a finished
  //      card; the live ensure sees it but the card still files normally.
  let fileContextQueue = false
  let fileRaceState = false
  const realSmokeState = ctx.remote.session.state
  ctx.remote.session.state = async (request) => {
    const response = await realSmokeState(request)
    if (response?.ok !== true || response.value === undefined) return response
    if (fileContextQueue && request.sessionId === 's-mirror-file-context') {
      return {
        ...response,
        value: {
          ...response.value,
          active: true,
          running: false,
          queue: [{
            id: 'ctx-file-only',
            placement: 'context',
            source: { kind: 'plugin:openviking-memory' },
            content: [{ type: 'text', text: '<openviking-context />' }],
          }],
        },
      }
    }
    if (fileRaceState && request.sessionId === 's-mirror-file-race') {
      return { ...response, value: { ...response.value, active: true, running: true, queue: null } }
    }
    return response
  }
  seedTurnLog('s-mirror-file-context', 1, 'rpc-file-context', '已完成待收纳', '已经完成')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-file-context', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '上下文队列待收纳卡',
      mode: 'continue', sessionId: 's-mirror-file-context', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-file-context:1', task: '已完成待收纳', status: 'done', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, endedAt: Date.now() - 50_000, report: '已经完成',
        requestId: 'rpc-file-context', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board',
      }],
    }],
  })
  expect(cardByTitle('上下文队列待收纳卡')?.getAttribute('data-status') === 'done',
    'context-queue fixture should start as a completed card')
  // The idle mirror last read cursor/state before the context arrived; the
  // context is only discovered by the live ensure that filing triggers.
  fileContextQueue = true
  await click(cardByTitle('上下文队列待收纳卡').querySelector('.db-file-btn'))
  await waitFor(() => hostThreads().some(thread => thread.id === 'mirror-file-context' && thread.filed === true),
    'context-only next-step queue should not block filing a finished card', 2000)
  expect(!text().includes('任务还没结束'), 'context-only queue must not show the blocked-filing toast')
  expect(!cardByTitle('上下文队列待收纳卡'), 'the filed card should leave the feed')
  fileContextQueue = false

  // M14. If the live ensure does find unfinished work after the optimistic
  //      exit animation started, filing is refused and the card is restored
  //      instead of remaining an invisible layout box.
  seedTurnLog('s-mirror-file-race', 1, 'rpc-file-race', '收纳竞态任务', '竞态回复')
  await mountAt({
    ...baseSeed,
    threads: [{
      id: 'mirror-file-race', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '收纳失败回滚卡',
      mode: 'continue', sessionId: 's-mirror-file-race', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000,
      turns: [{
        id: 'mirror-file-race:1', task: '收纳竞态任务', status: 'done', createdAt: Date.now() - 60_000,
        startedAt: Date.now() - 60_000, endedAt: Date.now() - 50_000, report: '竞态回复',
        requestId: 'rpc-file-race', agentTurn: 1, promptSeq: 1, endReason: 'completed', origin: 'board',
      }],
    }],
  })
  const raceCard = cardByTitle('收纳失败回滚卡')
  expect(raceCard?.getAttribute('data-status') === 'done', 'rollback fixture should start as a completed card')
  fileRaceState = true
  await click(raceCard.querySelector('.db-file-btn'))
  await waitFor(() => text().includes('任务还没结束'), 'a live state change should still refuse the filing')
  await waitFor(() => !cardByTitle('收纳失败回滚卡')?.classList.contains('is-filing'),
    'a refused filing must restore the card instead of leaving a hidden occupied slot')
  expect(Boolean(cardByTitle('收纳失败回滚卡')), 'the refused card should remain in the feed')
  expect(!hostThreads().some(thread => thread.id === 'mirror-file-race' && thread.filed === true),
    'a refused filing must not mark the card as filed')
  fileRaceState = false
  ctx.remote.session.state = realSmokeState

  // M15. Stale todo rows must not turn every background todo poll into a full
  //      ledger reload. Two historical runs point at cards that no longer
  //      exist and one refinement is still marked active, so the dispatch view
  //      polls `/todos` every three seconds. Each old poll then fetched and
  //      applied `/state` over in-flight live writes and raised the bogus
  //      "another window changed the ledger" toast.
  {
    const pollView = await mountAt({
      ...baseSeed,
      threads: [{
        id: 'mirror-poll-live', workspaceId: 'w1', workspaceTitle: '前端骨架', title: '正常执行卡',
        mode: 'continue', createdAt: Date.now() - 60_000, updatedAt: Date.now() - 30_000, turns: [],
      }],
    })
    const pollBoard = pollView.injected.runtime.board
    await act(async () => { pollBoard.setView('dispatch') })
    await flush()
    boardHost.todoRefinements.push({
      v: 1, id: 'stale-active-refinement', todoId: 'todo-stale-refine', status: 'active',
      createdAt: 1, updatedAt: 1, baseRev: 0, prompt: '', brief: { title: '旧细化', goal: '旧细化' },
    })
    boardHost.todoRuns.push(
      {
        v: 1, id: 'stale-manual-run', todoId: 'todo-stale-manual', trigger: 'manual', launch: 'direct',
        createdAt: 1, status: 'succeeded', threadId: 'long-gone-thread', brief: { title: '旧任务', goal: '旧任务' }, prompt: '旧任务',
      },
      {
        v: 1, id: 'stale-auto-run', todoId: 'todo-stale-auto', trigger: 'schedule', launch: 'direct',
        createdAt: 1, status: 'succeeded', threadId: 'todo-thread-gone', brief: { title: '旧自动任务', goal: '旧自动任务' }, prompt: '旧自动任务',
      },
    )
    const readsBefore = boardHost.stateReads
    for (let index = 0; index < 5; index += 1) {
      await act(async () => { await pollBoard.loadTodos() })
      await flush()
    }
    await waitFor(() => boardHost.stateReads > readsBefore, 'the new automatic run should be pulled once', 2000)
    await act(async () => { await pause(3400) })
    await flush()
    expect(boardHost.stateReads === readsBefore + 1,
      `historical run rows and active-refinement polling must not reload the ledger again, saw ${boardHost.stateReads - readsBefore} /state reads`)
    expect(!text().includes('另一个窗口也改了账本'), 'idle polling must not claim another window changed the ledger')
  }
}

// A fresh install / a legacy ledger that never saved a view now opens on the
// promoted checkup workbench. A previously saved explicit view is preserved
// above (every legacy fixture in this smoke run names `view: 'dispatch'`).
{
  let beforeFresh = null
  await act(async () => {
    beforeFresh = wfBoard.getUi()
    wfBoard.applyLedgerState({ ...boardHostState(), global: { ...(boardHost.global ?? {}), ui: { ...beforeFresh, view: undefined } } })
  })
  await flush()
  expect(wfBoard.getUi().view === 'checkup', 'without a saved view the board should land on checkup')
}
console.log(JSON.stringify({
  ok: true,
  calls: calls.map(([name]) => name),
  uploads: uploads.map(upload => upload.name),
  cards: cards().map(card => card.getAttribute('data-status')),
  approval: approvals.map(item => item.answered),
  question: question.submitted,
  folders: [...document.querySelectorAll('.db-folder-name')].map(node => node.textContent),
  composer: {
    workspace: document.querySelector('.db-target')?.textContent,
    mode: document.querySelector('.db-mode.is-active')?.textContent,
  },
  browser: {
    entryDisabled: document.querySelector('[data-db="browser-trigger"]')?.disabled === true,
    carrier: document.querySelector('.dbb-frame') !== null,
  },
}, null, 2))
process.exit(0)
