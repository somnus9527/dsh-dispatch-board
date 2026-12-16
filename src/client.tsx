/**
 * dsh-dispatch-board — the client half.
 *
 * One sidebar entry and one main panel that turn a workspace list into a
 * dispatch board: pick a workspace with `#`, send it a task, watch the session
 * run, and read its reply back in the feed. Replies inside a card continue the
 * same session, verbatim; a new dispatch sends exactly what the user typed, and
 * carries a handoff brief only when the user picks the source session for it.
 *
 * The panel is client-only. Tasks run in their own Host Sessions, so closing
 * the panel or the browser does not stop them; the board stores its ledger in
 * localStorage and reconciles a running entry from its Session log when the
 * page loads again.
 *
 * Every business call goes through the public Client remotes
 * (`ctx.remote.session.*`) or the public Client services (`ctx.sessions`,
 * `ctx.workspaces`, `ctx.uiWorkspace`). No Host code is involved.
 */
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { BoardInput } from './editor.tsx'
import type { BoardInputHandle, DraftFindLabels, InlineChip } from './editor.tsx'
import { createBrowser, browserStyles } from './browser/index.ts'
import type { Browser } from './browser/index.ts'
import { BrowserSlot, leaseWorkspace, useBrowserState, wantsSplit } from './browser/panel.tsx'
import { CODE_BLOCKS, findRanges, paintMatches, revealRange } from './find.ts'
import { pickActiveTurn } from './turn-rail.ts'
import { answerFromBlocks, recoverTurnOutcome } from './turn-recovery.ts'
import type { RecoveredOutcome } from './turn-recovery.ts'
import {
  WORKSPACE_TAG_MAX_WIDTH,
  WORKSPACE_TAG_MIN_WIDTH,
  WORKSPACE_TAG_STATES,
  addWorkspaceFilterId,
  clampWorkspaceTagWidth,
  moveWorkspaceTag,
  normalizeWorkspaceFilterIds,
  orderWorkspaceTags,
  pickWorkspaceTagStatus,
  removeWorkspaceFilterIds,
  workspaceTagBucket,
} from './workspace-filter.ts'
import type { WorkspaceTagState, WorkspaceTagStatus, WorkspaceTagUsage } from './workspace-filter.ts'
import {
  ACTIVE_TODO_RUN_STATUSES,
  TODO_DEFAULT_TIMEOUT_MS,
  TODO_MAX_TIMEOUT_MS,
  TODO_MIN_TIMEOUT_MS,
  TODO_RETRY_MAX_LIMIT,
  briefFromTodo,
  composeTodoPrompt,
  deriveTodoRunPatch,
  deriveTodoState,
  findTodoReportTemplate,
  normalizeTodo,
  normalizeTodoRun,
  normalizeTodoSchedule,
  resolveTodoPolicy,
  todoReady,
} from './todo.ts'
import type {
  Todo,
  TodoBriefSnapshot,
  TodoRun,
  TodoRunStatus,
  TodoRunTrigger,
  TodoSchedule,
  TodoStage,
} from './todo.ts'

/**
 * The module-table `require` the shell's client-module factory binds around
 * this bundle. Platform modules, including the Markdown renderer, resolve here.
 */
declare const require: (specifier: string) => unknown

const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React

/**
 * Popups are portaled to `<body>`: the composer scrolls and clips its own box.
 *
 * `createPortal` lives in the `react-dom` namespace, which the shell resolves
 * beside `react` for a client bundle; a bundle built without it keeps every
 * picker closed rather than failing to mount.
 */
const runtimeCreatePortal: typeof ReactDOM.createPortal | null =
  typeof ReactDOM.createPortal === 'function' ? ReactDOM.createPortal : null

/** Viewport margin a picker popup keeps from the window edges, in px. */
const POPUP_MARGIN = 8
/** Distance between a picker popup and its trigger, in px. */
const POPUP_GAP = 6
/** Tallest a picker popup may grow, so one long catalog scrolls inside it. */
const POPUP_MAX_HEIGHT = 400

/**
 * Viewport styles that place a picker popup beside its trigger.
 *
 * The popup is `position: fixed` inside `<body>`, so without explicit
 * coordinates it would land at the document's top-left instead of the
 * control. It opens upward — a composer sits at the bottom of the panel and a
 * downward list would run under the window edge — then flips below when the
 * space above is the smaller side.
 *
 * An upward popup is anchored by its `bottom` edge rather than its `top`: the
 * list's natural height changes while the popup is open (a search narrows the
 * rows), and anchoring the bottom keeps that edge beside the trigger while the
 * height grows upward. Measuring the height to compute a top would freeze the
 * popup at the height it had when it opened, so a taller list ran off the
 * bottom of the window until a scroll forced a re-measure. `max-height` still
 * caps the list against the room on the chosen side, so growth cannot leave
 * the viewport.
 * @param trigger - the trigger button's viewport rect, or null before layout.
 * @param popup - the measured popup width once it is in the document.
 * @returns the anchored `left`, `top` or `bottom`, and `max-height`, or undefined while unplaced.
 */
function placePopup(
  trigger: { left: number; top: number; bottom: number; width: number } | null,
  popup: { width: number } | null,
): { left: number; top?: number; bottom?: number; maxHeight: number } | undefined {
  if (trigger === null) return undefined
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const width = popup?.width ?? 0
  const maxLeft = Math.max(POPUP_MARGIN, viewportWidth - width - POPUP_MARGIN)
  const left = Math.min(Math.max(trigger.left, POPUP_MARGIN), maxLeft)
  const roomAbove = trigger.top - POPUP_GAP - POPUP_MARGIN
  const roomBelow = viewportHeight - trigger.bottom - POPUP_GAP - POPUP_MARGIN
  // Opening upward keeps the list where the user's attention already is, so it
  // wins whenever it can hold a full-height popup; only a trigger too close to
  // the top falls back to the roomier side.
  const above = roomAbove >= POPUP_MAX_HEIGHT || roomAbove >= roomBelow
  const space = Math.max(160, above ? roomAbove : roomBelow)
  const maxHeight = Math.min(POPUP_MAX_HEIGHT, space)
  return above
    ? { left, bottom: viewportHeight - trigger.top + POPUP_GAP, maxHeight }
    : { left, top: trigger.bottom + POPUP_GAP, maxHeight }
}

let currentRuntime: Runtime | null = null

const PANEL_ID = 'dispatch-board'
const NS = 'dispatch.board'
const STORE_KEY = 'dsh.dispatch-board.v1'
/** Bumped when a stored panel choice should not survive the upgrade. */
const STORE_VERSION = 4
const MAX_THREADS = 160
/**
 * Turns kept per card.
 *
 * A card keeps the turns its own dispatches produced; older finished turns are
 * dropped first, and the card says how many are no longer in the ledger.
 */
const MAX_TURNS = 40
/**
 * How many messages one follow opening may pull back to re-derive turns.
 *
 * The opening page is cut by message count, so it can land after a turn's own
 * `user/message` in a long turn; the attribution fallback covers that, and the
 * wider window keeps the ordinary case (reload mid-turn) complete.
 */
const FOLLOW_TAIL_MESSAGES = 500
/** Error kept on a stored turn that no Session event can ever be matched to. */
const TURN_UNATTRIBUTED = '这条记录缺少可核对的请求，旧版本没有收尾；会话可能已经结束，请重试'
/** How often a card with still-queued turns compares them with the Host inbox. */
const QUEUE_POLL_MS = 2_500
/**
 * How long a failed turn's Session counts as its follow-up.
 *
 * A failed turn can be followed by a turn the card did not dispatch (a subagent
 * message, injected context, or another client). Past this window the Session is
 * doing new work, not continuing that turn, so the card settles on the failure.
 */
const SESSION_CONTINUE_WINDOW_MS = 30 * 60_000
/** Pages the change lookup may read back before it says the window misses the turn. */
const TURN_DIFF_MAX_PAGES = 12
/**
 * Pages one boot-time recovery may read back to a turn's own prompt.
 *
 * A card left `running` by a panel reload can sit far behind the log tail, so
 * this budget is wider than the handoff reader's; running out of budget is
 * reported as an incomplete read and never as a settled turn.
 */
const BOOT_TURN_SCAN_PAGES = 40
/** How long a boot-time turn must look idle before the panel settles it. */
const BOOT_IDLE_GRACE_MS = 3_000
/** Events requested per page when one process row's body is read on demand. */
const PROCESS_DETAIL_PAGE = 120
/** Characters one opened row keeps and renders before it says the body was truncated. */
const PROCESS_DETAIL_MAX_CHARS = 120_000
/** Reconnect attempts for the event stream of one active card. */
const FOLLOW_RETRIES = 3
/** Fallback lifetime of the focus pulse: three 0.42s iterations, plus slack. */
const FOCUS_FLASH_MS = 1_400
/** Filed tasks shown per page of a workspace folder. */
const FOLDER_PAGE_SIZE = 20
/** Sessions revealed per scroll batch in the continuation picker. */
const TARGET_PAGE_SIZE = 20
/** sessionStorage marker refreshed while the board is the active main panel. */
const ACTIVE_MARKER_KEY = 'dsh.dispatch-board.active-at'
const ACTIVE_HEARTBEAT_MS = 4_000
/**
 * How recent the marker must be for a plugin reload to bring the board back.
 * A client-plugin hot reload unregisters the `main` entry, and the layout drops
 * its selected panel (retainMainPanels), falling back to the current Session;
 * re-selecting the board is only right when it was on screen moments before.
 */
const ACTIVE_RESTORE_WINDOW_MS = 10_000
/**
 * Route prefix the Host half serves on the shared `/api` channel.
 *
 * The panel reaches it through `document.baseURI`, which resolves on both the
 * http deployment and the desktop `dsh-app://app` carrier.
 */
const BOARD_API = 'api/dispatch-board'
/** How long the ledger snapshot may take before the board calls the Host missing. */
const LEDGER_TIMEOUT_MS = 4_000
/** How long one write may take before it counts as failed and falls back to offline. */
const LEDGER_WRITE_TIMEOUT_MS = 15_000
/** Rows per write request; the Host refuses larger batches. */
const LEDGER_MAX_OPS = 400
/** Back-off before each Host ledger connection retry, in milliseconds. */
const LEDGER_BOOT_RETRY_MS = [0, 300, 900]

type Mode = 'new' | 'continue' | 'fork'
type Status = 'queued' | 'running' | 'needs-input' | 'done' | 'failed' | 'stopped'

/**
 * One card-to-composer request, carrying what the composer has to take over.
 *
 * `continue` targets the Session it names. `reuse` starts a new dispatch from
 * that Session instead: its recorded model, permission, and Agent preset move
 * into the composer, and the Session becomes the handoff source, so the card's
 * setup is rebuilt without pretending the card's own turn is a template.
 */
interface ComposerPrefill {
  kind: 'continue' | 'reuse' | 'todo'
  workspaceId: string
  sessionId: string
  /** Agent preset the card's dispatch named; absent when it named none. */
  agentPreset?: string
  /** A todo preview: the prompt to backfill and the todo this dispatch is linked to. */
  todo?: TodoPrefill
  /** Fresh value per request: the same card may be picked twice in a row. */
  nonce: number
}

/** The payload of a "在派单框预览" request for one todo. */
interface TodoPrefill {
  id: string
  prompt: string
  model: string
  effort: string
  permission: string
  agentPreset: string
}

/** One quote a card hands to the panel composer, with a fresh nonce per quote. */
interface ComposerQuote {
  text: string
  nonce: number
}

/** Where a clicked file leaves the board. */
type OpenTarget = 'preview' | 'default' | 'app' | 'reveal' | 'browser'

/** File kinds the open rules distinguish. */
type FileKind = 'web' | 'markdown' | 'image' | 'video' | 'code' | 'other'

/** One kind's opener: a target, plus the OS application an `app` target names. */
interface OpenerChoice {
  target: OpenTarget
  /** Display name of the application chosen for an `app` target. */
  appName?: string
  /** OS application id the choice was made against; revalidated when opening. */
  appId?: string
}

/** Where an http(s) link in a reply opens. */
type LinkTarget = 'local-browser' | 'browser' | 'system'

/** The open rules: one default, per-kind overrides, and the link rule. */
interface Openers {
  fallback: OpenerChoice
  kinds: Partial<Record<FileKind, OpenerChoice>>
  /** Local addresses may want the in-panel browser while public pages do not. */
  link: LinkTarget
}

/** Rows the settings list, in display order; `null` is the default rule. */
const OPEN_KIND_ROWS: readonly (FileKind | null)[] = [null, 'web', 'markdown', 'image', 'video', 'code', 'other']

interface Settings {
  defaultMode: Mode
  suggestNewAbove: number
  maxHandoffChars: number
  openers: Openers
}

/** One file a turn changed, as the Host summarized it for that turn. */
interface TurnChangeFile {
  /** Path relative to the Session working directory, or an absolute Host path. */
  path: string
  /** Sort key and label: the relative path, a `../` path, a `~` path, or absolute. */
  display: string
  /** Lines added; zero for a binary or oversized file. */
  added: number
  /** Lines deleted; zero for a binary or oversized file. */
  deleted: number
  /** Present when the file is binary. */
  binary?: true
  /** Present when a captured side exceeded the plugin's size cap. */
  oversized?: true
}

/**
 * The changed files of one turn.
 *
 * The Host keeps this only while the Session lives, so the light list is
 * written into the ledger; the comparisons themselves are read on demand and
 * degrade to the list alone once the Host no longer serves them.
 */
interface TurnChanges {
  /** `workspace/changes` event sequence the list was read at. */
  seq: number
  /** Host turn number the list describes. */
  turn: number
  /** Changed files in `display` order. */
  files: TurnChangeFile[]
  /** Complete changed-file count, including files the Host capped away. */
  total: number
  /** Lines added over every changed file. */
  added: number
  /** Lines deleted over every changed file. */
  deleted: number
}

/** One turn of a card: the user's ask and the assistant's answer for it. */
interface Turn {
  id: string
  /** Exactly what the user typed for this turn (no handoff brief). */
  task: string
  /** Ledger-safe summary of what travelled with this turn. */
  attachments?: AttachmentSummary[]
  status: Status
  createdAt: number
  /**
   * When this turn's clock started: the moment a solo prompt was admitted, or
   * the Host's own turn start. Never moved later, so resuming from a pending
   * request does not restart it; display falls back to {@link createdAt}.
   */
  startedAt?: number
  endedAt?: number
  /** Answer text of this turn, shown in its answer half; absent while running. */
  report?: string
  error?: string
  /** Identity this turn's prompt was admitted with; matches the queue row and the user message. */
  requestId?: string
  /** Agent turn number this prompt opened, when the event stream carried it. */
  agentTurn?: number
  /** Log position of this turn's own `user/message`, when the stream carried it. */
  promptSeq?: number
  /** Files this turn changed, as the Host recorded them. */
  changes?: TurnChanges
  /** Why the Host ended the turn: completed, aborted, error, max-tokens. */
  endReason?: string
  /**
   * This queued prompt was promoted into the running turn and waits for its
   * `user/message` to confirm where the Host put it.
   */
  steering?: boolean
  /** Agent turn the card had seen when the steer was accepted (`null` = none). */
  steerAtTurn?: number | null
  /** Lines injected into this turn while it was already running. */
  steers?: SteeringLine[]
  /** Turn this one continues after a retry; set only on a retry's own turn. */
  resumeOf?: string
  /**
   * This turn failed, but its Session kept running afterward: the Session went
   * on in a turn this card did not dispatch (a subagent message, injected
   * context, or another client), so {@link endReason} names only this turn and
   * never the Session. Carries when the continuation was noticed, which is what
   * the card's clock counts from. Cleared when that later turn ends.
   */
  sessionContinues?: { since: number }
}

/** One line the Host inserted into a turn that had already started. */
interface SteeringLine {
  text: string
  /** When the card folded it into the turn. */
  at: number
}

/**
 * One row of a running turn's live process feed: a tool call or a line of
 * assistant prose. Only the newest row of a busy turn matters, so the feed is
 * capped and never persisted; the reply replaces it when the turn ends.
 */
interface ProcessRow {
  /** Stable identity: the call id, or `note:<seq>` for a prose line. */
  id: string
  kind: 'tool' | 'note' | 'context'
  /** Tool name; empty for a note. */
  name: string
  /** One-line detail: a command, path, pattern, or truncated prose. */
  summary: string
  status: 'running' | 'ok' | 'error'
  startedAt: number
  endedAt?: number
  /** Log position of the tool call, used to read its body on demand. */
  callSeq?: number
  /** Log position of the tool result, once it arrives. */
  resultSeq?: number
  /** Log position of the message behind a note or context row. */
  bodySeq?: number
  /** What a readable non-tool row contains. */
  body?: 'reasoning' | 'context'
}

/** Live rows of one running turn. */
interface TurnProcess {
  rows: ProcessRow[]
  byId: Map<string, ProcessRow>
  /** Changes on every mutation so the feed can scroll after an append. */
  rev: number
  /** Moment the newest event landed; the thinking clock starts here. */
  activityAt?: number
  /** Rows already dropped from the front of the view. */
  dropped: number
}

/** One process row's body, read from the Session log when it is opened. */
interface ProcessBody {
  input?: string
  output?: string
  text?: string
  /** File diffs carried by one file-mutation result. */
  diffs?: ProcessDiff[]
  /** At least one section was cut at the display limit. */
  truncated?: boolean
}

/** One file's before/after text, read from a tool result's metadata. */
interface ProcessDiff {
  path: string
  oldText: string | null
  newText: string
}

interface Thread {
  id: string
  workspaceId: string
  workspaceTitle: string
  title: string
  mode: Mode
  sessionId?: string
  sessionTitle?: string
  createdAt: number
  updatedAt: number
  /** Turns this card dispatched, oldest first; the last one is the current turn. */
  turns: Turn[]
  /** Turns dropped from the front to keep the ledger bounded. */
  turnsTrimmed?: number
  /** Set once the user files a finished card away into its workspace folder. */
  filed?: boolean
  filedAt?: number
  /** Agent preset the dispatch asked the Host to compose a new Session with. */
  agentPreset?: string
  /** Key of the pending approval/question the current turn is blocked on. */
  pendingKey?: string
}

/** Panel state that outlives a reload but is not a dispatch setting. */
interface BoardUi {
  /** Whether the workspace cards above the feed are collapsed. */
  workspaceCollapsed: boolean
  /** Whether the filed folder strip is collapsed. */
  filedCollapsed: boolean
  /** Workspace the composer targets; chosen by the card's target icon, `#` or a card's badge. */
  selectedWorkspaceId: string | null
  /**
   * Workspaces whose unfiled tasks the feed shows (a union). Empty is a real
   * state: the feed then shows the "pick a workspace" hint, not every task.
   * Independent from {@link selectedWorkspaceId}, the dispatch target.
   */
  workspaceFilterIds: string[]
  /** Width of the resizable workspace tag region; absent until the user drags it. */
  workspaceTagWidth?: number
  /**
   * Manual workspace tag order (workspace ids), set by dragging a tag in the
   * all-workspaces panel. Absent means the automatic recency + frequency
   * order applies; once set, it wins over that default.
   */
  workspaceTagOrder?: string[]
  /** Shape of the task feed: full cards, or a grid of small ones. */
  feedLayout: FeedLayout
  /** Process viewport height the user last dragged to; absent until they drag. */
  liveHeight?: number
  /** File viewer geometry the user last dragged to; absent until they drag. */
  viewer?: ViewerPrefs
  /** Whether the board shows the dispatch feed or the todo list. */
  view: BoardView
}

/** The two top-level views of the board panel. */
type BoardView = 'dispatch' | 'todo'

/** How the todo list last loaded from the Host. */
type TodoStorageState = 'idle' | 'loading' | 'ready' | 'unavailable'

/** Geometry of the file viewer the user resized. */
interface ViewerPrefs {
  width?: number
  height?: number
  listWidth?: number
}

/** How the task feed lays its cards out. */
type FeedLayout = 'list' | 'grid'

/** Status buckets offered by the task filter. */
type StatusFilter = 'all' | 'running' | 'needs-input' | 'done' | 'failed' | 'stopped'

/** Filed cards of one workspace, shown as a folder above the feed. */
interface FolderGroup {
  workspaceId: string
  title: string
  path: string
  lastAt: number
  threads: Thread[]
}

/** What one dispatch carried, kept small enough for the ledger. */
interface AttachmentSummary {
  kind: 'image' | 'file'
  name: string
  bytes: number
  /** Downscaled JPEG of an image attachment, shown on hover. */
  thumb?: string
}

/** One quoted excerpt a draft carries, rendered as a removable chip. */
interface QuoteDraft {
  id: string
  text: string
}

/** One composer's unsent input, kept so leaving the panel does not drop it. */
interface DraftState {
  text: string
  attachments: OutgoingAttachment[]
  /**
   * Quotes a record saved before they lived inside the editor; read once when
   * that draft is restored, never written again.
   */
  quotes?: QuoteDraft[]
  /** Reply boxes only: whether the box was left open. */
  open?: boolean
  mode?: Mode
  targetSessionId?: string
  model?: string
  effort?: string
  permission?: string
  agent?: string
  /** A generated handoff brief the composer would attach on send. */
  handoff?: { source: HandoffSource; text: string }
  /** A todo this dispatch is linked to (the pending todo chip in the composer). */
  todoId?: string
}

/** One attachment staged in a composer, ready to travel with the next prompt. */
interface OutgoingAttachment {
  id: string
  kind: 'image' | 'file'
  name: string
  bytes: number
  /** Image media type; only images the prompt accepts inline become image parts. */
  mediaType?: string
  /** Canonical base64 of the image bytes, without the data URL prefix. */
  data?: string
  /** Raw bytes of a file, uploaded once the Session is known. */
  blob?: Blob
  /** Downscaled JPEG data URL kept with the dispatch so the card can preview it. */
  thumb?: string
}


interface Snapshot {
  threads: Thread[]
  unread: number
  error: string | null
  ready: boolean
  /** Session the user opened from the board; the Session view offers a way back. */
  returnSessionId?: string
  /** Transient notice shown above the composer. */
  toast: { id: number; text: string } | null
  /** Persistent notice while the durable ledger is unavailable. */
  storageNotice?: string
  /** Host model catalog for the dispatch pickers; absent until it loads. */
  models?: ModelChoice[]
  /** Deployment default model, shown before a target Session records its own. */
  modelDefault?: ModelSelectionValue
  /** Permission presets this deployment offers; absent when the domain is not composed. */
  permissions?: PermissionChoice[]
  /** Preset a new Session starts with; the picker names it instead of a placeholder. */
  permissionDefault?: string
  /** Agent presets this deployment offers; absent while loading or when the domain is missing. */
  agents?: AgentChoice[]
  /** Card the user just acted on: scroll it into view and fold the other answers. */
  focus?: FocusTarget
  /**
   * Non-zero once the user collapsed every card's reply at once; a fresh value
   * folds the answers again, so the control stays repeatable.
   */
  replyFold?: number
  /** Whether the last zone-wide fold closed every reply body. */
  repliesFolded?: boolean
  /**
   * Bumped when a dispatch should clear the view's task search and put the
   * status filter back on 全部; a fresh value tells the header to reset them.
   */
  taskFilterNonce: number
  /** Attached directories per workspace main path, read from the Host. */
  roots: Record<string, WorkspaceRoot[]>
  /** Whether this Host and DSH can grant a Session extra writable directories. */
  rootsSupported: boolean
  /** Durable todos and their implementation runs, read from the Host. */
  todos: Todo[]
  todoRuns: TodoRun[]
  todoSchedules: TodoSchedule[]
  /** Whether the Host composed the Session-controller services automation needs. */
  todoAutoAvailable: boolean
  todoStorage: TodoStorageState
  todoError?: string | null
}

/**
 * One request to bring a card into view.
 *
 * `nonce` makes repeated dispatches of the same card distinct, so the panel
 * folds other cards again instead of treating the second dispatch as a no-op.
 */
interface FocusTarget {
  threadId: string
  nonce: number
  /** Turn to bring into view inside that card. */
  turnId?: string
  /** The new turn waits in the queue strip: show that strip instead of a turn. */
  queue?: boolean
}

/** One model-related value as the catalog and Session projections carry it. */
interface ModelSelectionValue {
  provider: string
  model: string
  /** Adapter-owned effort, absent when the provider default applies. */
  reasoningEffort?: string
}

/** One selectable model route, flattened from the provider catalog. */
interface ModelChoice {
  /** `provider/model`, the value the picker stores. */
  value: string
  name: string
  provider: string
  /** Provider id, matched against {@link reasonings} (display names are not unique). */
  providerId: string
  /** The route's own search key: `group/models/`, as typed into a model search. */
  path: string
  /** Reasoning efforts the model accepts; absent when it does not reason. */
  efforts?: { id: string; name: string; description?: string }[]
  /** Effort the provider applies when none is chosen. */
  defaultEffort?: string
  /** Provider-authored label the native selector shows beside the model name. */
  badge?: ModelBadge
}

/** Emphasis the native selector understands for a model badge. */
type ModelBadgeTone = 'neutral' | 'info' | 'success' | 'warning'

/** Short label a provider advertises for one model, alongside its emphasis. */
interface ModelBadge {
  /** One literal, or translations keyed by language id with a required English entry. */
  text: string | { readonly en: string; readonly [locale: string]: string }
  tone: ModelBadgeTone
}

const MODEL_BADGE_TONES: readonly ModelBadgeTone[] = ['neutral', 'info', 'success', 'warning']

/** Keep the catalog's optional badge only when its label and tone are usable. */
function modelBadgeOf(value: any): ModelBadge | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const text = value.text
  const usable = typeof text === 'string'
    ? text.trim().length > 0
    : text !== null && typeof text === 'object'
      && typeof text.en === 'string' && text.en.trim().length > 0
  if (!usable) return undefined
  return {
    text: text as ModelBadge['text'],
    // An unrecognized tone keeps the text at the least emphasis, matching the shell.
    tone: MODEL_BADGE_TONES.find(tone => tone === value.tone) ?? 'neutral',
  }
}

/** A badge with its caption resolved for the locale active at render time. */
interface ResolvedModelBadge {
  text: string
  tone: ModelBadgeTone
}

/**
 * Resolve a provider-authored badge label through the active locale.
 *
 * The catalog's text may be a literal or a per-language map. Keeping the raw
 * map in the snapshot lets a locale switch re-resolve it on the next render.
 * @param text - badge copy as the model catalog carries it.
 * @returns display copy, or undefined when the entry has no usable label.
 */
function resolveModelBadgeText(text: ModelBadge['text']): string | undefined {
  if (typeof text === 'string') {
    const literal = text.trim()
    return literal.length > 0 ? literal : undefined
  }
  try {
    const resolved = currentRuntime?.ctx?.locale?.resolveText?.(text)
    if (typeof resolved === 'string' && resolved.trim().length > 0) return resolved.trim()
  } catch {
    // A locale without resolveText falls through to the required English copy.
  }
  const english = typeof text.en === 'string' ? text.en.trim() : ''
  return english.length > 0 ? english : undefined
}

/** Resolve one catalog badge, dropping it when its caption is unusable. */
function resolvedBadgeOf(badge: ModelBadge | undefined): ResolvedModelBadge | undefined {
  if (badge === undefined) return undefined
  const text = resolveModelBadgeText(badge.text)
  return text === undefined ? undefined : { text, tone: badge.tone }
}

/** One selectable permission preset. */
interface PermissionChoice {
  value: string
  name: string
  description?: string
}

/**
 * One selectable Agent preset for a new Session.
 *
 * A preset fixes the composition a Session starts with, so it is only offered
 * before that Session's first turn; continuing or forking keeps what the
 * Session already runs.
 */
interface AgentChoice {
  id: string
  name: string
  description?: string
  /** The preset the Host applies when none is named; marked in the list. */
  isDefault?: boolean
}

/**
 * Model and permission chosen for one dispatch or reply.
 *
 * Empty strings mean "leave the Session as it is": a new Session then takes the
 * deployment default, and a continuation keeps its own value.
 */
interface DispatchControls {
  model: string
  /** Reasoning effort id for the chosen model; empty keeps the provider default. */
  effort: string
  permission: string
}

interface WorkspaceRow {
  workspaceId: string
  title: string
  path: string
  sessionIds: string[]
  /** Present from the Host view; optional for older snapshots and fixtures. */
  createdAt?: string
  updatedAt?: string
}

/**
 * One directory attached to a workspace beyond its main directory.
 *
 * `rw` is granted to the Sessions of that workspace; `ro` is recorded for
 * display and deliberately never granted, so writes there stay denied.
 */
interface WorkspaceRoot {
  path: string
  mode: 'rw' | 'ro'
}

interface SessionRow {
  id: string
  displayTitle: string
  title?: string
  running: boolean
  blank: boolean
  updatedAt: number
  projectionValues?: {
    contextPressure?: {
      pressureTokens?: number
      projectedTokens?: number
      contextWindow?: number
    }
    sessionListMetadata?: { blank?: boolean; lastPromptAt?: number | null }
    /** Durable model fold: the next selection and the last one a request used. */
    modelSelection?: {
      next?: ModelSelectionValue | null
      lastUsed?: ModelSelectionValue | null
    }
    /** Durable permission fold: the preset this Session currently runs. */
    permissions?: { currentValue?: string }
    /** Preset this Session runs, or null when the deployment composes none. */
    agentPreset?: string | null
  }
}

/** One row of the unified `#` picker: a Session (with its workspace) or a Workspace. */
type MentionItem =
  | {
    kind: 'session'
    id: string
    title: string
    workspaceId: string
    workspaceTitle: string
    lastActiveAt: number
    percent: number | null
    running: boolean
  }
  | {
    kind: 'workspace'
    workspaceId: string
    title: string
    path: string
    sessionCount: number
    runningCount: number
    lastActiveAt: number
  }

/** One `@` file or directory candidate, scoped to the selected workspace. */
interface FileItem {
  kind: 'file'
  path: string
  fileKind: 'file' | 'directory'
}

/** One Host command in the `/` menu. */
interface CommandItem {
  kind: 'command'
  name: string
  description?: string
  hint?: string
  attachments: boolean
}

/** One skill in the `/` menu. */
interface SkillItem {
  kind: 'skill'
  name: string
  description?: string
  modelInvocable: boolean
}

/** Everything the composer's dropdown can show, keyed by trigger. */
type TriggerItem = MentionItem | FileItem | CommandItem | SkillItem
type TriggerKind = '#' | '@' | '/'

/** The token under the caret that opened the dropdown. */
interface TriggerState {
  kind: TriggerKind
  start: number
  caret: number
  query: string
  /** An open `@"…` path: spaces stay part of the query. */
  quoted?: boolean
}

interface SessionList {
  ids: string[]
  byId: Record<string, SessionRow>
}

interface Runtime {
  ctx: any
  board: Board
  /** Built-in browser; inert outside the desktop shell. */
  browser: Browser
}

interface Locale {
  (key: string, params?: Record<string, string | number>): string
}

/** Default character budget for one handoff brief. */
const DEFAULT_MAX_HANDOFF_CHARS = 3000
/** Messages requested per history page when a brief is built from a Session. */
const HANDOFF_EVENT_PAGE = 120
/** History pages one brief may read before it stops and says the tail is partial. */
const HANDOFF_MAX_PAGES = 6
/** User asks carried into a brief, and how long each may be. */
const HANDOFF_ASK_COUNT = 4
const HANDOFF_ASK_CHARS = 180
/** Files listed in a brief, and how long each entry may be. */
const HANDOFF_FILE_COUNT = 20
const HANDOFF_FILE_CHARS = 120

/**
 * Length, in characters, under which a waiting turn's newest prose block reads
 * as a lead-in to the question rather than the reasoning behind it.
 *
 * A model that asks for a decision writes the body first and closes with one
 * line ("所以先确认口径再动手："); the previous block is what the options refer
 * to, so it joins the block the card puts above the question.
 */
const CONTEXT_LEADIN_CHARS = 120

/** Live process rows kept per turn before the oldest is dropped from the view. */
const LIVE_ROW_LIMIT = 300

/** Process viewport height before the user drags it, and the range a drag may set. */
const DEFAULT_LIVE_HEIGHT = 84
const MIN_LIVE_HEIGHT = 57
const MAX_LIVE_HEIGHT = 480

/** Longest one-line detail a live process row shows. */
const LIVE_SUMMARY_CHARS = 96

/** What a click does before any rule is set: the board's own viewer. */
const DEFAULT_OPENERS: Openers = {
  fallback: { target: 'preview' },
  // The board exists to inspect what it just built, and that is usually a
  // localhost page; public documentation links keep the system browser.
  link: 'local-browser',
  // A page in the board's viewer is source text; the OS browser is the useful
  // default for it. That is also the only local HTML destination today: the
  // in-panel browser's guest refuses every non-http(s) address.
  kinds: { web: { target: 'default' } },
}

const DEFAULT_SETTINGS: Settings = {
  defaultMode: 'new',
  suggestNewAbove: 75,
  maxHandoffChars: DEFAULT_MAX_HANDOFF_CHARS,
  openers: DEFAULT_OPENERS,
}

/** Extensions the open rules treat as source text. */
const CODE_FILE_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'vue', 'svelte', 'astro', 'css', 'scss', 'sass', 'less',
  'json', 'jsonc', 'yaml', 'yml', 'toml', 'ini', 'conf', 'xml', 'csv', 'log', 'txt',
  'sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd', 'py', 'go', 'rs', 'java', 'kt', 'kts', 'c', 'h',
  'cc', 'cpp', 'hpp', 'cs', 'php', 'rb', 'swift', 'dart', 'lua', 'sql', 'graphql', 'gql', 'proto',
])

/** What one attempt to hand a file to the desktop did. */
type OpenOutcome =
  | { kind: 'opened' }
  | { kind: 'revealed' }
  /** The chosen application was no longer registered; the system default ran instead. */
  | { kind: 'fallback' }
  /** This deployment has no native desktop to hand the file to. */
  | { kind: 'unsupported' }
  | { kind: 'failed'; message: string }

/**
 * Which open rule applies to one path.
 * @param path - path as written by the reply or the change list.
 * @returns the kind whose rule decides where it opens.
 */
function fileKindOf(path: string): FileKind {
  const name = fileBaseName(path).toLowerCase()
  const dot = name.lastIndexOf('.')
  const extension = dot < 0 ? '' : name.slice(dot + 1)
  if (extension === 'html' || extension === 'htm' || extension === 'xhtml') return 'web'
  if (extension === 'md' || extension === 'mdx' || extension === 'markdown') return 'markdown'
  if (IMAGE_FILE_EXTENSIONS.has(extension)) return 'image'
  if (VIDEO_FILE_EXTENSIONS.has(extension)) return 'video'
  if (CODE_FILE_EXTENSIONS.has(extension)) return 'code'
  return 'other'
}

/**
 * Whether an http(s) address points at this machine.
 * @param href - link from a reply.
 * @returns true for loopback, `.local`, and private-range hosts.
 */
function isLocalAddress(href: string): boolean {
  try {
    const host = new URL(href).hostname.toLowerCase()
    return host === 'localhost' || host === '::1' || host.endsWith('.local')
      || /^127\./u.test(host) || /^10\./u.test(host) || /^192\.168\./u.test(host)
      || /^172\.(?:1[6-9]|2\d|3[01])\./u.test(host)
  } catch {
    return false
  }
}

/**
 * Read one stored opener choice, dropping a target the panel cannot run.
 * @param raw - stored choice.
 * @returns the normalized choice, or undefined when it names no usable target.
 */
function normalizeOpenerChoice(raw: any): OpenerChoice | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const target: OpenTarget | undefined = raw.target === 'preview' || raw.target === 'default'
    || raw.target === 'app' || raw.target === 'reveal' ? raw.target : undefined
  if (target === undefined) return undefined
  const choice: OpenerChoice = { target }
  if (target === 'app') {
    if (typeof raw.appName === 'string' && raw.appName.length > 0) choice.appName = raw.appName
    if (typeof raw.appId === 'string' && raw.appId.length > 0) choice.appId = raw.appId
  }
  return choice
}

/**
 * Read stored open rules.
 * @param raw - stored `settings.openers`.
 * @returns the rules with unreadable entries replaced by the default rule.
 */
function normalizeOpeners(raw: any): Openers {
  const fallback = normalizeOpenerChoice(raw?.fallback) ?? { ...DEFAULT_OPENERS.fallback }
  const kinds: Partial<Record<FileKind, OpenerChoice>> = {}
  for (const kind of ['web', 'markdown', 'image', 'video', 'code', 'other'] as const) {
    const choice = normalizeOpenerChoice(raw?.kinds?.[kind])
    if (choice !== undefined) kinds[kind] = choice
  }
  const link: LinkTarget = raw?.link === 'browser' || raw?.link === 'system' ? raw.link : 'local-browser'
  return { fallback, kinds, link }
}

// ---------------------------------------------------------------------------
// Locale dictionaries
// ---------------------------------------------------------------------------

type Dict = Record<string, string>

function presetName(t: Locale, kind: 'agent' | 'permission', id: string, name = id): string {
  const key = `${kind}.${id}`
  return (name === id || name.trim() === '') && Object.hasOwn(ZH, key) ? t(key) : name || id
}

const ZH: Dict = {
  panel: '调度台',
  subtitle: '{workspaces} 个工作区 · {running} 个任务在跑',
  emptyTitle: '还没有派发记录',
  storageOffline: '本地库不可用（Host 半边没起来），账本改动只会留在内存里，刷新或重开就没了。请重启 DSH 或检查插件版本。',
  storageImportFailed: '账本导入校验失败，没有覆盖本地缓存。下次打开会重试。',
  storageWriteFailed: '写本地库失败，已停止保存；请重启 DSH 后重试。',
  storageConflict: '另一个窗口也改了账本，已重新载入它的版本。',
  emptyFiledTitle: '任务都收纳好了',
  emptyFiledBody: '已收纳的任务在上面的工作区文件夹里；派发新任务会出现在这里。',
  emptyBody: '点上方工作区卡片或输入 # 选中工作区/会话，再写任务；完成后点卡片右上角「收纳」归进工作区文件夹。',
  emptyWorkspaces: '还没有工作区。点「新建工作区」选一个目录开始。',
  wsNew: '新建工作区',
  wsNewHint: '主目录是任务的工作目录；附加目录里的文件也能改',
  wsManage: '管理',
  wsManageTitle: '管理工作区',
  wsManageOne: '管理 {name}',
  wsMainDir: '主目录',
  wsMainDirHint: '这个目录就是任务的工作目录',
  wsDisplayName: '显示名称（可选）',
  wsExtraDirs: '附加目录（可选）',
  wsExtraDirHint: '可写：任务能改这里的文件；只读：只登记、不授权写入',
  wsScopeHint: '这个工作区里打开的所有会话都会生效，包括侧边栏打开的会话',
  wsAddDir: '添加目录',
  wsPickDir: '选择…',
  wsCreate: '创建',
  wsCreated: '已添加工作区 {name}',
  wsExisted: '这个目录已经登记过了，已选中',
  wsDirs: '目录',
  wsDirsTitle: '{name} 的目录',
  wsDirsCount: '{n} 个目录',
  wsDirsSaved: '已更新 {n} 个目录',
  wsDirsTakeEffectHint: '保存后，之后再发起的读写就能落到这些目录；已经在跑的命令不受影响',
  wsRetryDirs: '重试保存目录',
  wsRename: '改名',
  wsRenameTitle: '修改显示名称',
  wsRenameHint: '只改显示名，目录不会移动',
  wsRenamed: '已改名为 {name}',
  wsRemove: '移除',
  wsRemoveTitle: '移除工作区 {name}？',
  wsRemoveDesc: '只从列表移除，文件夹和会话记录都保留；任务会归到「已移除的工作区」。',
  wsRemoveKeep: '附加目录的配置会保留，重新登记同一个目录时自动恢复。',
  wsRemoveRisk: '还有 {tasks} 个任务在跑、{cards} 张卡片。',
  wsEmptyCta: '新建工作区',
  wsRootRw: '可写',
  wsRootRo: '只读',
  wsRootMode: '目录权限',
  wsRootRwHint: '任务可以修改这个目录里的文件',
  wsRootRoHint: '不授权写入；任务只能看，不能改',
  wsRemoveDir: '移除这个目录',
  wsUnsupported: '当前版本不支持在调度台里管理工作区',
  wsHostUnavailable: 'Host 半边不可用，目录没能保存',
  wsNameRequired: '名称不能为空',
  errNameConflict: '这个名称已被占用',
  errInvalidPath: '目录不存在，或不能作为工作区',
  errNotFound: '这个工作区已经被删除了',
  errBadRoot: '目录不可用（不存在、是软链，或只读目录落在可写范围内）',
  errPickerUnavailable: '当前环境打不开系统选择器，请手动粘贴绝对路径',
  errRootSame: '不能把主目录自己加成附加目录',
  cancel: '取消',
  save: '保存',
  composerPlaceholder: '输入 # 选工作区（新开）或会话（续接），再写任务；⌘/Ctrl + Enter 发送',
  noWorkspace: '先选一个工作区',
  modeNew: '新开',
  modeContinue: '续接',
  modeFork: '分叉',
  handoffNone: '新会话，不带交接',
  suggestNew: '该会话上下文已 {percent}%，建议新开',
  autoSession: '自动（最近会话）',
  send: '派发',
  replyPlaceholder: '回复这条任务，继续同一个会话…',
  reply: '发送',
  report: '回复',
  openSession: '打开会话',
  retry: '重试',
  retryAttachmentsLost: '这条派发没进到会话，重发只带文字；附件需要重新贴上',
  cardSetupMoved: '模型和权限在卡片底部的胶囊里改，回复框不再单独设置',
  cardSetupFailed: '配置没生效：{message}',
  resumeTag: '续跑第 {n} 轮',
  reuseSetup: '据此新开',
  reuseSetupHint: '把这张卡片的配置带进下面的对话框，并把它的会话设为交接来源',
  forkFrom: '分叉',
  forkConfirmAsk: '从「{title}」分叉出新会话？',
  forkConfirmContext: '该会话上下文已 {percent}%',
  forkConfirmAdvice: '建议交接并新开（分叉会继承整段历史）',
  forkConfirmFork: '确认分叉',
  forkConfirmNew: '交接并新开',
  confirmCancel: '取消',
  continueFrom: '继续',
  running: '运行中',
  queued: '排队中',
  needsInput: '需要你确认',
  done: '已完成',
  failed: '失败',
  stopped: '已停止',
  queuedHint: '正在创建会话…',
  runningHint: '已派发，等待结果',
  liveTitle: '过程',
  processToolBash: '运行命令',
  processToolRead: '读取',
  processToolReadImage: '读取图片',
  processToolWrite: '写入',
  processToolEdit: '编辑',
  processToolPatch: '应用补丁',
  processToolSearch: '搜索文件内容',
  processToolGlob: '查找文件',
  processToolWebSearch: '网页搜索',
  processToolWebFetch: '网页获取',
  processToolCode: '代码',
  processToolTodo: '更新任务清单',
  processToolPresent: '展示',
  processToolAsk: '提问',
  processToolGeneric: '工具调用',
  processToolSkill: '加载技能',
  processToolGoalCreate: '创建目标',
  processToolGoalView: '查看目标',
  processToolGoalUpdate: '更新目标',
  processToolScheduleCreate: '创建自动化任务',
  processToolScheduleList: '查看自动化任务',
  processToolScheduleView: '查看自动化任务详情',
  processToolScheduleEdit: '编辑自动化任务',
  processToolScheduleDelete: '删除自动化任务',
  processToolScheduleUpdate: '修改自动化任务',
  processToolCordisInspect: '查询 Cordis 环境',
  processToolCordisRun: '运行 Cordis 插件',
  processToolCordisStop: '停止 Cordis 插件',
  processToolCordisRemove: '移除 Cordis 插件',
  processToolWorkflow: '运行工作流',
  processToolRalph: '运行循环工作流',
  processToolReadEvent: '读取事件',
  processToolSearchEvents: '搜索事件',
  processToolTraceEvent: '追踪事件',
  processToolSearchSessions: '搜索会话',
  processToolTraceSession: '追踪会话',
  processToolListModels: '查看可用模型',
  processToolSubagent: '创建子智能体',
  processToolListAgents: '查看子智能体',
  processToolSendMessage: '发送消息',
  processToolInterruptAgent: '中断智能体',
  processToolWaitAgent: '等待子智能体',
  processToolListJobs: '查看后台任务',
  processToolReadJob: '读取任务输出',
  processToolKillJob: '取消后台任务',
  processToolOpenTerminal: '创建终端',
  processToolReadTerminal: '读取终端',
  processToolListTerminals: '查看终端',
  processToolSignalTerminal: '发送终端信号',
  processToolCloseTerminal: '关闭终端',
  processToolLsp: '查询代码符号',
  processToolFindDefinition: '查找定义',
  processToolFindReferences: '查找引用',
  processToolFindImplementation: '查找实现',
  processToolSymbol: '查看符号信息',
  processToolSpawnTeammate: '创建队友',
  processToolTeamTaskCreate: '创建团队任务',
  processToolTeamTaskGet: '读取团队任务',
  processToolTeamTaskUpdate: '更新团队任务',
  processToolTeamTaskList: '查看团队任务',
  processTodoProgress: '{done}/{total} 已完成',
  processTodoAdded: '新增 {n}',
  processTodoUpdated: '更新 {n}',
  processTodoRemoved: '移除 {n}',
  processThink: '思考',
  processContext: '上下文注入',
  processDetailLoading: '正在读取详情…',
  processDetailFailed: '详情不可用（会话日志里找不到这一步）',
  processDetailTruncated: '内容过长，已截断',
  processDetailCommand: '命令参数',
  processDetailInput: '输入',
  processDetailOutput: '输出',
  processDetailPath: '路径',
  processDetailUrl: 'URL',
  processDetailQuery: '查询',
  liveTop: '滚动到顶部',
  livePageUp: '上滚一页',
  livePageDown: '下滚一页',
  liveBottom: '滚动到底部',
  liveThinking: '深度思考中，用时 {elapsed}…',
  liveResize: '拖动调整过程区高度（聚焦后 ↑/↓ 也可）',
  liveHidden: '前 {n} 条已省略',
  liveRunningTool: '正在执行 {name} · {elapsed}',
  liveWaiting: '等你回答 · 已等 {elapsed}',
  needsInputHint: '会话在等你处理，点「打开会话」',
  pendingContext: '上文',
  noOutput: '（本轮完成，没有文本输出）',
  turnNo: '第 {n} 轮',
  turnRail: '轮次导航',
  turnRailJump: '跳到第 {n} 轮',
  quoteAdd: '引用文本',
  quoteRemove: '移除引用',
  expandTurns: '展开全部 {n} 轮',
  collapseTurns: '收起较早的 {n} 轮',
  turnsTrimmed: '更早的 {n} 轮未保留',
  turnQueuedHint: '已排队，等当前回合结束',
  queueTitle: '排队 {n} 条',
  queueHint: '等当前回合结束',
  steerAction: '插话',
  steering: '插话中…',
  steerTag: '插话',
  steerHint: '插进正在跑的这一轮',
  steerUnavailable: '这一轮已经结束了，插话没送出去，仍排在队列里',
  steerGone: '这条排队已经不在队列里了',
  cancelQueued: '取消排队',
  turnStopped: '（本轮已停止）',
  queueLost: '排队未执行（会话已不在运行）',
  trackingLost: '面板重载后没追上这一轮的收尾；会话已空闲，结果请打开会话查看',
  turnFailed: '本轮出错',
  sessionContinuesNote: '本轮报错，但这个会话仍在继续跑（这一轮不是这张卡派发的）；等它空闲后卡片再落定。',
  retryWhileRunning: '会话还在跑，重试会排在它后面；等它停下再重试。',
  settings: '设置',
  settingsHint: '设置只保存在本机浏览器',
  settingsDefaultMode: '新任务默认',
  settingsThreshold: '建议新开阈值（%）',
  settingsMaxHandoff: '交接最大字符数',
  settingsReset: '恢复默认',
  settingsOpeners: '文件打开方式',
  settingsOpenersHint: '回复里的文件链接、本轮改动列表点开时按这里走；本地页面用系统默认浏览器，内置浏览器只认 http(s) 地址。',
  openKindDefault: '默认（未单独设置的类型）',
  openKindWeb: '网页（html / htm）',
  openKindMarkdown: 'Markdown',
  openKindImage: '图片',
  openKindVideo: '视频',
  openKindCode: '代码 / 文本',
  openKindOther: '其他 / 二进制',
  openTargetPreview: '调度台预览',
  openTargetDefault: '系统默认应用',
  openTargetApp: '指定应用',
  openTargetReveal: '在文件管理器中显示',
  settingsOpenersMore: '按类型覆盖（网页 / Markdown / 图片 / 视频 / 代码 / 其他）',
  settingsLinkRule: '回复里的链接（http/https）',
  openLinkLocal: '本地地址用内置浏览器，其余走系统浏览器',
  openLinkBrowser: '全部用内置浏览器',
  openLinkSystem: '全部用系统默认浏览器',
  openMenuOpenWith: '打开方式',
  openMenuApps: '用其他应用打开',
  openMenuPin: '设为该类型的默认',
  openMenuCurrent: '当前',
  openPinned: '已设为「{kind}」的默认',
  openPickApp: '选择应用…',
  openPickNeedFile: '先点开一个这类文件，再回来选应用',
  openPickNone: '这台机器没有该类型的关联应用',
  openAppDefault: '系统默认',
  openAppListFailed: '读不到应用列表，稍后再试',
  openFallbackApp: '没找到「{name}」，已用系统默认应用打开',
  openDesktopOnly: '这一步只在桌面端可用，已改为在面板里预览',
  openFailed: '打开失败：{message}',
  close: '关闭',
  mentionEmpty: '没有匹配的工作区或会话',
  mentionHint: '↑↓ 选择 · Enter 确认 · Esc 取消',
  timeJustNow: '刚刚',
  timeMinutes: '{n} 分钟前',
  timeHours: '{n} 小时前',
  timeDays: '{n} 天前',
  ctxLabel: '上下文',
  workspaceSessions: '{n} 个会话',
  noSessionForReply: '这条记录还没有会话，先重新派发。',
  newSessionFailed: '创建会话失败：{message}',
  dispatchFailed: '派发失败：{message}',
  waitFailed: '等待结果失败：{message}',
  forkFailed: '分叉失败：{message}',
  noSession: '没有可用的会话',
  stoppedByUser: '已停止等待；会话本身可能仍在运行，可在「打开会话」里确认',
  reportEmpty: '（本轮结束，没有文本输出）',
  mdCopy: '复制',
  mdCopied: '复制成功',
  mdCode: '代码块',
  mdWrap: '自动换行',
  mdUnwrap: '取消自动换行',
  mdFootnotes: '脚注',
  dispatchQueued: '排队中',
  dispatchRunning: '运行中',
  expand: '展开',
  collapse: '收起',
  removeThread: '删除记录',
  replySent: '已继续该会话',
  refreshTitle: '刷新会话列表',
  browser: '浏览器',
  browserOpenHint: '在调度台里开网页，切去会话也不会关掉',
  browserUnsupported: '仅桌面版可用：内置浏览器需要桌面端的网页容器',
  browserPanelMissing: '切不回调度台面板，浏览器先留在浮窗',
  browserNoTab: '先打开一个标签页',
  browserNoPage: '这一页还没有地址，先输入网址',
  browserNoGuest: '这一页还没准备好，稍后再试',
  browserBadAddress: '只支持 http / https 地址',
  browserTabLimit: '最多同时打开 {n} 个网页，先关一个再开',
  browserNothingClosed: '没有可恢复的标签',
  browserAnnotationAdded: '已加入{target}',
  browserAnnotationMissed: '没找到能写入的输入框，标注先留着',
  browserAnnotationBroken: '标注内容不完整，已丢弃；请重试',
  browserAnnotationChip: '标注 · {target}',
  browserAnnotationChipShot: '标注 · {target} · 含图',
  browserAnnotationRemove: '移除标注',
  browserShotFailed: '截图没取到，文字标注已保留',
  browserStartTitle: '输入网址开始',
  browserStartBody: '切去会话、再回调度台，网页和滚动位置都还在。',
  browserNewTab: '新建标签',
  browserCloseTab: '关闭标签',
  browserBack: '后退',
  browserForward: '前进',
  browserReload: '刷新',
  browserStop: '停止加载',
  browserAddress: '地址',
  browserAddressPlaceholder: '输入网址，回车打开',
  browserFind: '页内查找',
  browserFindPlaceholder: '页内查找',
  browserFindNone: '无结果',
  browserFindPrev: '上一处',
  browserFindNext: '下一处',
  browserFindClose: '关闭查找',
  draftFindPlaceholder: '在草稿里查找…',
  draftFindNone: '无结果',
  draftFindPrev: '上一处',
  draftFindNext: '下一处',
  draftFindClose: '关闭查找',
  browserZoomOut: '缩小',
  browserZoomIn: '放大',
  browserZoomReset: '恢复 100%',
  browserAnnotate: '标注网页元素',
  browserAnnotateExit: '退出标注',
  browserBookmark: '收藏当前页',
  browserLibrary: '历史与书签',
  browserHistory: '历史',
  browserBookmarks: '书签',
  browserClearHistory: '清空历史',
  browserEmptyHistory: '还没有访问记录',
  browserEmptyBookmarks: '还没有收藏',
  browserSplit: '固定右侧分栏',
  browserFloat: '独立浮窗',
  browserHide: '收起浏览器',
  browserDrag: '拖动窗口',
  browserFailTitle: '这一页打不开',
  browserRetry: '重试',
  browserRebuild: '重建网页',
  browserPendingChoose: '标注已保留，选择落点：',
  browserPendingComposer: '标注已保留：回到调度台后可插入派发框',
  browserPendingDrop: '丢弃',
  browserPendingShot: '含截图',
  browserNoticeOk: '知道了',
  browserGoTo: '打开此地址',
  browserComposer: '派发框',
  browserReplyTarget: '「{title}」的回复框',
  annotatorNotePlaceholder: '写下要改什么，Enter 加入对话…',
  annotatorShot: '附上元素截图',
  annotatorSubmit: '加入对话',
  annotatorCancel: '取消',

  loadFailed: '读取数据失败：{message}',
  mentionSessions: '会话',
  mentionWorkspaces: '工作区',
  mentionFiles: '文件',
  mentionCommands: '命令',
  mentionSkills: '技能',
  mentionNoFiles: '没有匹配的文件',
  mentionNoCommands: '没有匹配的命令或技能',
  mentionNoWorkspace: '先选工作区',
  mentionLoading: '加载中…',
  mentionUp: '上一级',
  mentionSkillUserOnly: '仅用户',
  commandModelHint: '选择模型',
  commandFileHint: '添加附件',
  commandAttachmentsUnsupported: '该命令不接受附件',
  commandNeedsWorkspace: '先选工作区',
  commandUnavailable: '当前部署没有可用的命令服务',
  commandFailed: '命令执行失败：{message}',
  commandDone: '命令已执行',
  modelUnavailable: '当前部署没有可用的模型目录',
  workspacesZone: '工作区',
  workspacePickHint: '点卡片筛选 · 左侧 icon 设派发目标',
  wsTargetSet: '设为派发目标',
  wsTargetClear: '清除派发目标',
  workspaceFilterEmptyTitle: '选择工作区查看任务',
  workspaceFilterEmptyBody: '点上方的工作区卡片，筛选要查看的任务',
  workspaceTagNeedsInput: '需要确认',
  workspaceTagRunning: '运行中',
  workspaceTagFailed: '异常',
  workspaceTagDone: '已完成',
  workspaceTagStopped: '已停止',
  workspaceTagEmpty: '还没有未收纳任务',
  workspaceTagIdle: '无任务',
  wsOrderTitle: '全部 workspace',
  wsOrderHint: '拖动左侧手柄调整顺序',
  wsOrderManualHint: '手动排序中 · 拖动可继续调整',
  wsOrderManual: '手动排序',
  wsOrderReset: '恢复默认排序',
  wsOrderResetHint: '按最近使用与使用频率自动排序',
  wsOrderDrag: '拖动排序',
  wsFilterAll: '全选',
  wsFilterClear: '清空',
  wsFilterPanel: '按状态筛选工作区',
  wsFilterPanelHint: '按状态分块选择要查看任务的工作区',
  wsFilterPanelTitle: '筛选工作区',
  wsFilterPanelSub: '按最高状态归类',
  wsFilterSelected: '已选 {selected} / {total}',
  wsFilterResize: '调整工作区标签区域宽度',
  wsFilterScroll: '左右滚动工作区标签',
  filedZone: '已收纳',
  filedHint: '完成的任务点「收纳」后归到这里',
  folderCount: '{n} 个任务',
  folderSummary: '{n} 个任务 · 命中 {matched} 个',
  folderSearch: '按当时的提示词搜索…',
  searchClear: '清空搜索',
  folderSearchEmpty: '没有匹配的已收纳任务',
  pagePrev: '上一页',
  pageNext: '下一页',
  pageOf: '第 {page} / {total} 页',
  fileAway: '收纳',
  fileAwayHint: '收进「{title}」的文件夹',
  fileBlocked: '任务还没结束：等它跑完，或先点「停止本轮」再收纳',
  stopTurn: '停止本轮',
  stopTurnHint: '中断当前回合；会话保留，之后可以继续',
  backToBoard: '返回调度台',
  returnFailed: '回到调度台失败：{message}',
  returnUnavailable: '这个界面没有可用的布局服务，无法切回调度台',
  clearWorkspace: '移除工作区',
  clearSession: '移除会话（保留工作区，切到新开）',
  tasksZone: '任务',
  collapseAll: '收起全部',
  collapseAllHint: '收起所有任务卡的回复',
  expandAll: '展开全部',
  expandAllHint: '展开所有任务卡的回复',
  layoutList: '卡片列表',
  layoutGrid: '小卡片',
  layoutToggleHint: '切换任务卡的布局',
  feedOrderHint: '拖动手柄可以把卡片排到别的位置',
  handoffChip: '交接 ·「{title}」',
  handoffPick: '选择交接',
  handoffClear: '移除交接',
  handoffSources: '可交接的会话',
  handoffSearch: '搜索会话标题…',
  handoffCount: '共 {n} 个可交接会话',
  handoffMatched: '命中 {n} / {total} 个',
  handoffSearchEmpty: '没有匹配的会话',
  handoffEmpty: '还没有可交接的会话',
  handoffEmptySession: '这个会话里还没有可交接的内容',
  handoffMenuHint: '选一个会话，把它的进展带进这个新会话',
  handoffMeta: '{workspace} · {time}',
  handoffGenerating: '正在整理交接…',
  handoffGeneratingHint: '读取「{title}」的记录',
  handoffFailed: '交接生成失败',
  handoffFailedHint: '{message}',
  handoffRetry: '重试',
  handoffPreview: '预览',
  handoffPreviewTitle: '交接预览 ·「{title}」',
  handoffPreviewHint: '这段内容会放在新会话最前面，后面接你写的任务；可以直接改。',
  handoffPreviewReset: '按源会话重新生成',
  handoffNeedReady: '交接还没准备好，不能发送',
  targetAuto: '自动 · {title}',
  targetAutoEmpty: '自动（该工作区还没有可续接的会话）',
  targetPick: '选择要续接的会话',
  targetSearch: '搜索会话标题…',
  targetSearchEmpty: '没有匹配的会话',
  targetCount: '共 {n} 个可续接会话',
  targetHidden: '另有 {n} 个空会话已隐藏',
  targetMatched: '命中 {n} / {total} 个',
  targetMore: '加载更多（还有 {n} 个）',
  targetSearchClear: '清空搜索',
  targetHintContinue: '将在「{title}」（{time}）里继续',
  targetHintFork: '将从「{title}」分叉出新会话',
  needsApproval: '需要授权',
  approvalTitle: '工具「{tool}」请求授权',
  allowOnce: '允许一次',
  reject: '拒绝',
  needsAnswer: '需要你回答',
  answerSubmit: '提交回答',
  answerOpen: '在会话里作答',
  pendingWaiting: '会话停在你的输入上，任务不会自己继续',
  pendingCountdown: '剩余 {time}',
  headerPending: '{n} 个待确认',
  railPending: '{n} 待确认',
  noTarget: '没有可续接的会话',
  attachAdd: '附加',
  attachRemove: '移除附件',
  previewOpen: '全屏预览',
  attachHint: '可粘贴截图、拖入文件',
  attachTooLarge: '「{name}」有 {size}，超过单张上限 {limit}，请压缩后再试',
  attachFailed: '读取附件失败：{message}',
  stepPrev: '上一题',
  stepNext: '下一题',
  stepProgress: '{index} / {total}',
  answerCustom: '输入你的答案',
  pendingElsewhere: '这个会话的确认在「{title}」卡片上',
  attachmentsLabel: '{n} 个附件',
  taskSearch: '搜索任务…',
  taskFilter: '状态筛选',
  statusAll: '全部状态',
  workspaceSearch: '搜索工作区…',
  filedSearch: '搜索已收纳…',
  searchEmptyTasks: '没有匹配的任务',
  searchEmptyWorkspaces: '没有匹配的工作区',
  searchEmptyFiled: '没有匹配的已收纳',
  restore: '恢复',
  restoreHint: '把这张卡片放回任务面板',
  restored: '已恢复到任务面板',
  modelPick: '模型',
  modelDefault: '默认模型',
  modelHint: '这条派单用哪个模型；显示的是会话当前模型，选了才改',
  modelSearch: '搜索模型…',
  modelSearchEmpty: '没有匹配的模型',
  modelHasEffort: '可调推理',
  effortPick: '推理强度',
  effortProviderDefault: '默认',
  effortProviderDefaultHint: '不指定，用模型自己的默认强度',
  agentPick: 'Agent 模式',
  agentDefault: '默认',
  agentDefaultMeta: '部署默认',
  agentDefaultHint: '新会话使用部署默认的 Agent 模式',
  agentTagHint: 'Agent 预设：{name}',
  agentFollowSession: '沿用会话',
  agentFollowHint: '续接/分叉沿用会话已有的 Agent 模式',
  agentEmpty: '没有可用的 Agent 预设',
  pickerEsc: 'Esc 关闭',
  'permission.read-only': '仅可查看',
  'permission.workspace-write': '工作区内修改',
  'permission.danger-full-access': '完全权限',
  'permission.auto': '自动审查（无沙箱）',
  'agent.standard': '标准模式',
  'agent.ptc': 'PTC 程序化工具调用',
  'agent.minimal': '极简模式',
  'agent.cordis': '创造模式（Cordis）',
  permissionPick: '权限等级',
  permissionUnavailable: '当前部署没有可用的权限命令，无法切换权限',
  permissionUnknown: '未知权限预设「{name}」',
  permissionFailed: '权限切换失败',
  previewMissing: '这张卡片创建时还没有缩略图',
  previewMissingHint: '重新派发一次即可预览截图',
  jobsBadge: '后台任务',
  jobsTitle: '后台任务：{running} 个在跑 · {done} 个已结束',
  jobsPanelTitle: '后台任务（{n}）',
  jobsEmpty: '没有后台任务',
  jobsRunning: '运行中',
  jobsStopping: '停止中',
  jobsDone: '已完成',
  jobsKilled: '已停止',
  jobsFailed: '失败',
  jobsStop: '停止',
  jobsStopAll: '全部停止',
  jobsStopAllHint: '停掉这个会话里所有正在跑的后台任务',
  jobsStopFailed: '停止后台任务失败：{message}',
  jobsExpandOutput: '查看输出',
  jobsCollapseOutput: '收起输出',
  jobsNoOutput: '（还没有输出）',
  jobsElapsed: '已运行 {time}',
  filePreviewLoading: '正在读取文件…',
  filePreviewFailed: '打不开这个文件：{message}',
  filePreviewMore: '加载更多',
  filePreviewContent: '内容',
  filePreviewDiff: '本轮改动',
  filePreviewNoDiff: '这一轮没有记录到这个文件的改动',
  filePreviewUnknownWindow: '日志窗口没覆盖到这一轮，无法确认有没有改动',
  filePreviewDiffFailed: '读取本轮改动失败',
  filePreviewDiffHint: '可以切到「内容」看这个文件当前的样子',
  filePreviewDiffN: '本轮改动 {n}',
  filePreviewTried: '已尝试：{paths}',
  filePreviewWorkspace: '会话工作区：{cwd}',
  filePreviewBinary: '这是二进制文件，不能在面板里预览',
  filePreviewTooLarge: '文件太大，面板里只显示文字内容',
  filePreviewLines: '{n} 行',
  filePreviewClose: '关闭预览',
  filePreviewListTitle: '本轮改动 {n} 个文件',
  filePreviewChangeNav: '改动位置',
  filePreviewChangePrev: '上一处改动',
  filePreviewChangeNext: '下一处改动',
  viewFindPlaceholder: '在文件里查找',
  viewFindNone: '无结果',
  viewFindPrev: '上一处',
  viewFindNext: '下一处',
  viewFindClose: '关闭查找',
  turnChangesTitle: '本轮改动 {n} 个文件',
  turnChangesTally: '+{added} −{deleted}',
  viewSwitch: '视图',
  viewDispatch: '派单',
  viewTodo: '待办',
  todoTitle: '待办',
  todoRefresh: '刷新',
  todoNew: '新建待办',
  todoRetry: '重试',
  todoLoading: '正在读取待办…',
  todoEmptyTitle: '还没有待办',
  todoEmptyBody: '在任意会话里说「把 X 记到调度台待办」，或点右上角「新建待办」记下第一件事。',
  todoFilterEmpty: '这个筛选下没有待办',
  todoFilterAll: '全部',
  todoStageOpen: '未完成',
  todoStageDone: '已完成',
  todoStageDropped: '已放弃',
  todoStateIdle: '未实施',
  todoStateRunning: '实施中',
  todoStateWaiting: '待确认',
  todoStateFailed: '实施失败',
  todoStateImplemented: '已实施',
  todoStateCancelled: '已取消',
  todoStateDone: '已完成',
  todoStateDropped: '已放弃',
  todoRunQueued: '排队中',
  todoRunRunning: '运行中',
  todoRunNeedsInput: '待确认',
  todoRunSucceeded: '成功',
  todoRunFailed: '失败',
  todoRunCancelled: '已取消',
  todoSourceSession: '会话',
  todoSourceManual: '手动',
  todoSourceIm: 'IM',
  todoNotReady: '未就绪',
  todoDefault: '沿用默认',
  todoDefaultWith: '沿用默认（{name}）',
  todoDefaultMark: '默认',
  todoStageMeta: '阶段：{stage}',
  todoSourceMeta: '来源：{source}',
  todoCreatedMeta: '创建：{time}',
  todoDueMeta: '截止：{time}',
  todoRerunnable: '可重复实施',
  todoOnce: '成功后不重复',
  todoEdit: '编辑',
  todoLaunch: '实施',
  todoLaunching: '正在实施…',
  todoLaunchHint: '用待办的策略新建会话并开始实施',
  todoPreview: '在派单框预览',
  todoPreviewHint: '把拼好的 prompt 和策略带回派单输入框，可改后再发',
  todoReopen: '重新打开',
  todoComplete: '标记完成',
  todoCompleteHint: '由人标记完成，实施成功不会自动完成',
  todoDrop: '放弃',
  todoDropHint: '放弃后保留历史，可重新打开',
  todoBriefDetails: '查看完整简报',
  todoContextLabel: '上下文',
  todoProhibitionsLabel: '禁止项',
  todoAcceptanceLabel: '验收标准',
  todoWorkspacePathLabel: '工作区路径',
  todoNone: '（未填写）',
  todoPolicyModel: '模型：{value}',
  todoPolicyAgent: 'Agent 预设：{value}',
  todoPolicyPermission: '权限：{value}',
  todoReportOn: '报告：开启（{name}）',
  todoReportOff: '报告：关闭（{name}）',
  todoRunsTitle: '实施记录 {n} 次',
  todoRunTriggerManual: '手动',
  todoRunLaunchDirect: '一键实施',
  todoRunLaunchComposer: '派单框预览',
  todoViewProcess: '查看过程',
  todoRunReport: '展开报告快照',
  todoRunNoReport: '还没有最终回复快照',
  todoLinkPrefix: '待办：',
  todoUnlink: '移除待办关联',
  todoLinkMissing: '草稿关联的待办已不存在，请移除待办关联后再发送',
  todoNoProcess: '找不到这条实施记录的线程或会话',
  todoStorageUnavailable: '调度台待办存储不可用（Host 待办接口未就绪或不可达）。待办不会退回本地存储，请重启 DSH 或稍后重试。',
  todoErrGeneric: '请求失败',
  todoErrNotFound: '待办或实施记录不存在（可能已被移除）',
  todoErrActiveRun: '这条待办有进行中的实施，先等待结束或停止后再操作。',
  todoErrNotRerunnable: '这条待办成功实施过且未开启「可重复执行」；进编辑打开它后才能再次实施。',
  todoErrThreadTaken: '这条线程已经承载了一条待办的实施。一条线程只能属于一条待办；请改为新开会话。',
  todoErrNotOpen: '先重新打开这条待办，才能再次实施。',
  todoErrNoWorkspace: '没有工作区，未就绪：先在编辑里选择工作区。',
  todoErrWorkspaceGone: '所选工作区已不在注册表里，请重新编辑工作区后再实施。',
  todoErrModelMissing: '模型「{name}」不在当前模型目录里，请重新选择。',
  todoErrEffortMissing: '推理强度「{name}」不可用，请重新选择。',
  todoErrPermissionMissing: '权限档「{name}」不可用，请重新选择。',
  todoErrAgentMissing: 'Agent 预设「{name}」不可用，请重新选择。',
  todoErrGoalRequired: '目标不能为空。',
  todoErrDueInvalid: '计划完成时间格式不对。',
  todoDialogNew: '新建待办',
  todoDialogEdit: '编辑待办',
  todoDialogHint: '目标必填；标题留空时从目标首行派生',
  todoCreate: '创建',
  todoSave: '保存',
  todoCreated: '已添加待办',
  todoSaved: '待办已保存',
  todoFieldTitle: '标题',
  todoFieldTitlePlaceholder: '留空时从目标首行派生',
  todoFieldWorkspace: '工作区',
  todoWorkspaceNone: '未选择（未就绪）',
  todoWorkspaceUnavailable: '已不在注册表',
  todoFieldWorkspaceHint: '没有工作区的待办不能实施；从会话里建的默认取当前会话工作区',
  todoWorkspaceSearchEmpty: '没有匹配的工作区',
  todoFieldGoal: '目标',
  todoRequired: '必填',
  todoFieldGoalPlaceholder: '一句话说清要达成什么',
  todoFieldContext: '上下文',
  todoFieldContextPlaceholder: '实施者需要知道的关键背景、文件或约束（只写确定的事实）',
  todoFieldProhibitions: '禁止项',
  todoFieldProhibitionsPlaceholder: '明确不能做的事',
  todoFieldAcceptance: '验收标准',
  todoFieldAcceptancePlaceholder: '怎样算做完',
  todoFieldDueAt: '计划完成时间',
  todoFieldDueHint: '仅用于显示和排序，不会自动触发',
  todoFieldFlags: '实施开关',
  todoFieldRerunnable: '允许成功后再次实施',
  todoFieldReport: '要求按报告模板输出（{name}）',
  todoFieldModel: '模型',
  todoFieldEffort: '推理强度',
  todoFieldAgent: 'Agent 预设',
  todoFieldPermission: '权限档',
  todoOptionUnavailable: '不可用',
  todoFormNote: '模型、预设、权限留空表示沿用派单时的默认；权限沿用 DSH 原生四档，手动实施仍走原生审批。',
  todoAutoSection: '自动实施',
  todoAutoScheduleAt: '执行时间',
  todoAutoScheduleHint: '只执行一次。到点时若 DSH 没在运行，24 小时内启动会补跑；超过则记为已错过。',
  todoAutoScheduleNone: '留空表示不自动实施。',
  todoAutoSetupHint: '面板关闭也会由 Host 到点自动新建会话实施。',
  todoAutoUnavailable: '自动实施不可用：Host 的 Session 服务未就绪；定时设置已禁用，手动实施仍可用。',
  todoAutoRetry: '失败自动重试',
  todoAutoRetrySuffix: '次',
  todoAutoRetryHint: '0 表示不重试；每次重试都是新的实施记录。',
  todoAutoTimeout: '单次超时（分钟）',
  todoAutoTimeoutHint: '超时会取消本轮并记为超时，不自动重试。',
  todoAutoAllowHigh: '允许该权限档无人值守执行',
  todoAutoAllowHighHint: '自动审查与完全权限会绕过默认的安全档位，换档后需要重新勾选。',
  todoAutoArmed: '已定时',
  todoAutoFired: '已触发',
  todoAutoMissed: '已错过',
  todoAutoBlocked: '已阻止',
  todoAutoCancelled: '已取消',
  todoAutoAt: '自动实施：{time}',
  todoAutoRemainingMinutes: '还有约 {n} 分钟',
  todoAutoRemainingHours: '还有约 {n} 小时',
  todoAutoCancel: '取消定时',
  todoAutoReschedule: '改期',
  todoAutoNextRetry: '下次自动重试：{time}',
  todoAutoRetryMeta: '第 {n} 次重试',
  todoAutoRunTriggerSchedule: '定时',
  todoAutoRunTriggerRetry: '自动重试',
  todoAutoWorkspaceBusy: '同一工作区有自动任务在跑；手动实施不受影响。',
  todoAutoMissedHint: '已超过计划时间 24 小时，没有自动执行；仍可手动实施。',
  todoAutoFiredHint: '已按计划触发，见下方实施记录。',
  todoAutoCancelHint: '取消后不会自动实施，仍可手动实施。',
  todoAutoTimeoutFailure: '自动实施超时',
  todoAutoNeedsHuman: '需要人工输入，已停止自动实施',
  todoAutoInterrupted: 'Host 重启后回合已停止',
  todoAutoSteps: '关键步骤',
  todoAutoStepsHint: '只保留有限的关键步骤摘录，完整过程看会话。',
  todoErrRetryInvalid: '失败自动重试次数需为 0–20 的整数。',
  todoErrTimeoutInvalid: '单次超时需为 1–1440 分钟的整数。',
  todoErrScheduleNeedsWorkspace: '先选择工作区，才能设定时自动实施。',
  todoErrSchedulePast: '执行时间必须晚于当前时间。',
  todoReasonTodoMissing: '待办不存在，计划无法执行。',
  todoReasonNotOpen: '待办不在未完成阶段，计划无法执行。',
  todoReasonWorkspace: '工作区未就绪（未选择或已从注册表移除）。',
  todoReasonPermission: '权限档不可用。',
  todoReasonHighPermission: '该权限档需要先勾选「允许无人值守执行」。',
  todoReasonAutoReview: '自动审查不可用，无法使用 auto 权限档。',
  todoReasonNotRerunnable: '待办已成功实施过，需先开启「可重复执行」。',
  todoReasonMissed: '距计划时间超过 24 小时，已错过。',
  todoReasonRetryLimit: '已达到失败自动重试次数上限。',
  todoReasonSuperseded: '已有更新的实施记录。',
  todoReasonGeneric: '计划无法执行。',
}

const EN: Dict = {
  panel: 'Dispatch board',
  subtitle: '{workspaces} workspaces · {running} tasks running',
  emptyTitle: 'No dispatches yet',
  storageOffline: 'The local ledger is unavailable (the Host half did not load). Changes stay in memory and are lost on reload. Restart DSH or check the plugin version.',
  storageImportFailed: 'Ledger import failed verification, so the browser copy was left untouched. The next open retries.',
  storageWriteFailed: 'Writing the local ledger failed and saving stopped. Restart DSH and try again.',
  storageConflict: 'Another window changed the ledger; its version was reloaded.',
  emptyFiledTitle: 'Everything is filed away',
  emptyFiledBody: 'Filed tasks live in the workspace folders above. A new dispatch shows up here.',
  emptyBody: 'Click a workspace card or type # to pick a workspace or session, then write the task. File a finished card away and it moves into that workspace folder.',
  emptyWorkspaces: 'No workspaces yet. Choose a directory with “New workspace”.',
  wsNew: 'New workspace',
  wsNewHint: 'The main directory is the task working directory; attached directories are writable too',
  wsManage: 'Manage',
  wsManageTitle: 'Manage workspaces',
  wsManageOne: 'Manage {name}',
  wsMainDir: 'Main directory',
  wsMainDirHint: 'This directory is the task working directory',
  wsDisplayName: 'Display name (optional)',
  wsExtraDirs: 'Attached directories (optional)',
  wsExtraDirHint: 'Writable: tasks may change files here; Read-only: listed but never granted',
  wsScopeHint: 'Applies to every session opened in this workspace, including from the sidebar',
  wsAddDir: 'Add directory',
  wsPickDir: 'Choose…',
  wsCreate: 'Create',
  wsCreated: 'Added workspace {name}',
  wsExisted: 'That directory is already registered; selected it',
  wsDirs: 'Directories',
  wsDirsTitle: 'Directories of {name}',
  wsDirsCount: '{n} dirs',
  wsDirsSaved: 'Updated {n} directories',
  wsDirsTakeEffectHint: 'After saving, later reads and writes reach these directories; running commands keep their current grants',
  wsRetryDirs: 'Retry saving directories',
  wsRename: 'Rename',
  wsRenameTitle: 'Change display name',
  wsRenameHint: 'Only the display name changes; the directory never moves',
  wsRenamed: 'Renamed to {name}',
  wsRemove: 'Remove',
  wsRemoveTitle: 'Remove workspace {name}?',
  wsRemoveDesc: 'Removed from the list only; the folder and its sessions stay. Its tasks move to “removed workspaces”.',
  wsRemoveKeep: 'Attached directories are kept and come back when the same directory is registered again.',
  wsRemoveRisk: '{tasks} tasks still running, {cards} cards.',
  wsEmptyCta: 'New workspace',
  wsRootRw: 'Writable',
  wsRootRo: 'Read-only',
  wsRootMode: 'Directory permission',
  wsRootRwHint: 'Tasks may modify files here',
  wsRootRoHint: 'No write grant; tasks can read but not change it',
  wsRemoveDir: 'Remove this directory',
  wsUnsupported: 'This version cannot manage workspaces from the board',
  wsHostUnavailable: 'The Host half is unavailable; the directories were not saved',
  wsNameRequired: 'The name cannot be empty',
  errNameConflict: 'That name is already taken',
  errInvalidPath: 'That directory does not exist or cannot back a workspace',
  errNotFound: 'That workspace was already removed',
  errBadRoot: 'That directory is unusable (missing, a symlink, or read-only inside a writable range)',
  errPickerUnavailable: 'This environment cannot open the system picker; paste an absolute path',
  errRootSame: 'The main directory cannot also be an attached directory',
  cancel: 'Cancel',
  save: 'Save',
  composerPlaceholder: 'Type # to pick a workspace (new session) or a session (continue it), then write the task. ⌘/Ctrl + Enter sends',
  noWorkspace: 'Pick a workspace first',
  modeNew: 'New',
  modeContinue: 'Continue',
  modeFork: 'Fork',
  handoffNone: 'New session without handoff',
  suggestNew: 'This session is at {percent}% context; a new session is safer',
  autoSession: 'Auto (most recent)',
  send: 'Dispatch',
  replyPlaceholder: 'Reply to continue the same session…',
  reply: 'Send',
  report: 'Reply',
  openSession: 'Open session',
  retry: 'Retry',
  retryAttachmentsLost: 'This ask never reached the session, so the retry carries only its text; attach the files again',
  cardSetupMoved: 'Model and permission are on the card\'s own pills; the reply box no longer sets them',
  cardSetupFailed: 'Could not apply the setting: {message}',
  resumeTag: 'resumes turn {n}',
  reuseSetup: 'New from this',
  reuseSetupHint: 'Load this card\'s setup into the composer and use its session as the handoff source',
  forkFrom: 'Fork',
  forkConfirmAsk: 'Fork a new session from "{title}"?',
  forkConfirmContext: 'This session is at {percent}% context',
  forkConfirmAdvice: 'Hand off and start new is safer; a fork inherits the whole history',
  forkConfirmFork: 'Confirm fork',
  forkConfirmNew: 'Hand off & start new',
  confirmCancel: 'Cancel',
  continueFrom: 'Continue',
  running: 'Running',
  queued: 'Queued',
  needsInput: 'Needs your input',
  done: 'Done',
  failed: 'Failed',
  stopped: 'Stopped',
  queuedHint: 'Creating the session…',
  runningHint: 'Dispatched, waiting for the result',
  liveTitle: 'Process',
  processToolBash: 'Run command',
  processToolRead: 'Read',
  processToolReadImage: 'Read image',
  processToolWrite: 'Write',
  processToolEdit: 'Edit',
  processToolPatch: 'Apply patch',
  processToolSearch: 'Search contents',
  processToolGlob: 'Find files',
  processToolWebSearch: 'Web search',
  processToolWebFetch: 'Web fetch',
  processToolCode: 'Code',
  processToolTodo: 'Update to-do list',
  processToolPresent: 'Present',
  processToolAsk: 'Ask',
  processToolGeneric: 'Tool call',
  processToolSkill: 'Load skill',
  processToolGoalCreate: 'Create goal',
  processToolGoalView: 'View goal',
  processToolGoalUpdate: 'Update goal',
  processToolScheduleCreate: 'Create automation task',
  processToolScheduleList: 'List automation tasks',
  processToolScheduleView: 'View automation task',
  processToolScheduleEdit: 'Edit automation task',
  processToolScheduleDelete: 'Delete automation task',
  processToolScheduleUpdate: 'Update automation task',
  processToolCordisInspect: 'Inspect Cordis environment',
  processToolCordisRun: 'Run Cordis plugin',
  processToolCordisStop: 'Stop Cordis plugin',
  processToolCordisRemove: 'Remove Cordis plugin',
  processToolWorkflow: 'Run workflow',
  processToolRalph: 'Run ralph loop',
  processToolReadEvent: 'Read event',
  processToolSearchEvents: 'Search events',
  processToolTraceEvent: 'Trace event',
  processToolSearchSessions: 'Search sessions',
  processToolTraceSession: 'Trace session',
  processToolListModels: 'List models',
  processToolSubagent: 'Create subagent',
  processToolListAgents: 'List subagents',
  processToolSendMessage: 'Send message',
  processToolInterruptAgent: 'Interrupt agent',
  processToolWaitAgent: 'Wait for subagent',
  processToolListJobs: 'List background jobs',
  processToolReadJob: 'Read job output',
  processToolKillJob: 'Cancel background job',
  processToolOpenTerminal: 'Open terminal',
  processToolReadTerminal: 'Read terminal',
  processToolListTerminals: 'List terminals',
  processToolSignalTerminal: 'Signal terminal',
  processToolCloseTerminal: 'Close terminal',
  processToolLsp: 'Inspect symbol',
  processToolFindDefinition: 'Find definition',
  processToolFindReferences: 'Find references',
  processToolFindImplementation: 'Find implementation',
  processToolSymbol: 'View symbol info',
  processToolSpawnTeammate: 'Create teammate',
  processToolTeamTaskCreate: 'Create team task',
  processToolTeamTaskGet: 'Read team task',
  processToolTeamTaskUpdate: 'Update team task',
  processToolTeamTaskList: 'List team tasks',
  processTodoProgress: '{done}/{total} completed',
  processTodoAdded: '{n} added',
  processTodoUpdated: '{n} updated',
  processTodoRemoved: '{n} removed',
  processThink: 'Thinking',
  processContext: 'Context injection',
  processDetailLoading: 'Loading details…',
  processDetailFailed: 'Details unavailable (this step is not in the session log)',
  processDetailTruncated: 'Content truncated',
  processDetailCommand: 'Command',
  processDetailInput: 'Input',
  processDetailOutput: 'Output',
  processDetailPath: 'Path',
  processDetailUrl: 'URL',
  processDetailQuery: 'Query',
  liveTop: 'Scroll to top',
  livePageUp: 'Page up',
  livePageDown: 'Page down',
  liveBottom: 'Scroll to bottom',
  liveThinking: 'Thinking, {elapsed}…',
  liveResize: 'Drag to resize the process box (↑/↓ when focused)',
  liveHidden: '{n} earlier rows hidden',
  liveRunningTool: 'Running {name} · {elapsed}',
  liveWaiting: 'Waiting for your answer · {elapsed}',
  needsInputHint: 'The session is waiting for you; open it to answer',
  pendingContext: 'Context',
  noOutput: '(this turn finished with no text output)',
  turnNo: 'Turn {n}',
  turnRail: 'Turn navigation',
  turnRailJump: 'Jump to turn {n}',
  quoteAdd: 'Quote text',
  quoteRemove: 'Remove quote',
  expandTurns: 'Show all {n} turns',
  collapseTurns: 'Hide the {n} earlier turns',
  turnsTrimmed: '{n} earlier turns were not kept',
  turnQueuedHint: 'Queued behind the current turn',
  queueTitle: '{n} queued',
  queueHint: 'starts after this turn',
  steerAction: 'Steer',
  steering: 'Steering…',
  steerTag: 'Steer',
  steerHint: 'Insert into the running turn',
  steerUnavailable: 'This turn already ended; the steer was not delivered and still waits in the queue',
  steerGone: 'That queued prompt is no longer in the queue',
  cancelQueued: 'Remove from queue',
  turnStopped: '(this turn was stopped)',
  queueLost: 'Never ran: the session is no longer running',
  trackingLost: 'The panel reloaded before this turn ended; the session is idle, so open it to read the result',
  turnFailed: 'The turn failed',
  sessionContinuesNote: 'This turn failed, but its session is still working (in a turn this card did not dispatch); the card settles once the session goes idle.',
  retryWhileRunning: 'The session is still working, so a retry would queue behind it; retry once it goes idle.',
  settings: 'Settings',
  settingsHint: 'Settings are stored in this browser only',
  settingsDefaultMode: 'Default for new tasks',
  settingsThreshold: 'Suggest a new session at (%)',
  settingsMaxHandoff: 'Max handoff characters',
  settingsReset: 'Reset',
  settingsOpeners: 'How files open',
  settingsOpenersHint: 'Used by file links in replies and by the turn\'s changed-file list. Local pages go to the system browser; the in-panel browser only takes http(s) addresses.',
  openKindDefault: 'Default (kinds without their own rule)',
  openKindWeb: 'Web page (html / htm)',
  openKindMarkdown: 'Markdown',
  openKindImage: 'Image',
  openKindVideo: 'Video',
  openKindCode: 'Code / text',
  openKindOther: 'Other / binary',
  openTargetPreview: 'Board preview',
  openTargetDefault: 'System default app',
  openTargetApp: 'Specific app',
  openTargetReveal: 'Show in file manager',
  settingsOpenersMore: 'Override per kind (web / Markdown / image / video / code / other)',
  settingsLinkRule: 'Links in replies (http/https)',
  openLinkLocal: 'Local addresses in the panel browser; others in the system browser',
  openLinkBrowser: 'Always the panel browser',
  openLinkSystem: 'Always the system browser',
  openMenuOpenWith: 'Open with',
  openMenuApps: 'Open with another app',
  openMenuPin: 'Make this the default for the kind',
  openMenuCurrent: 'Current',
  openPinned: 'Now the default for {kind}',
  openPickApp: 'Choose app…',
  openPickNeedFile: 'Open a file of this kind first, then choose its app',
  openPickNone: 'No registered app for this kind on this machine',
  openAppDefault: 'System default',
  openAppListFailed: 'Could not read the app list; try again later',
  openFallbackApp: 'Could not find "{name}"; the system default app opened it instead',
  openDesktopOnly: 'This step needs the desktop app; previewing in the panel instead',
  openFailed: 'Could not open the file: {message}',
  close: 'Close',
  mentionEmpty: 'No matching workspace or session',
  mentionHint: '↑↓ to move · Enter to pick · Esc to close',
  timeJustNow: 'just now',
  timeMinutes: '{n} min ago',
  timeHours: '{n} h ago',
  timeDays: '{n} d ago',
  ctxLabel: 'Context',
  workspaceSessions: '{n} sessions',
  noSessionForReply: 'This record has no session yet; dispatch it again.',
  newSessionFailed: 'Could not create a session: {message}',
  dispatchFailed: 'Dispatch failed: {message}',
  waitFailed: 'Waiting failed: {message}',
  forkFailed: 'Fork failed: {message}',
  noSession: 'No usable session',
  stoppedByUser: 'Stopped waiting; the session itself may still be running',
  reportEmpty: '(this turn finished with no text output)',
  mdCopy: 'Copy',
  mdCopied: 'Copied',
  mdCode: 'Code block',
  mdWrap: 'Wrap lines',
  mdUnwrap: 'Do not wrap lines',
  mdFootnotes: 'Footnotes',
  dispatchQueued: 'Queued',
  dispatchRunning: 'Running',
  expand: 'Expand',
  collapse: 'Collapse',
  removeThread: 'Delete record',
  replySent: 'Continued the session',
  refreshTitle: 'Refresh session list',
  browser: 'Browser',
  browserOpenHint: 'Open a page in the board; it survives switching to a Session',
  browserUnsupported: 'Desktop only: the built-in browser needs the desktop page host',
  browserPanelMissing: 'Could not switch back to the board panel; the browser stays floating',
  browserNoTab: 'Open a tab first',
  browserNoPage: 'This tab has no address yet — type one',
  browserNoGuest: 'This page is not ready yet — try again in a moment',
  browserBadAddress: 'Only http / https addresses are supported',
  browserTabLimit: 'Up to {n} pages at once — close one first',
  browserNothingClosed: 'No closed tab to reopen',
  browserAnnotationAdded: 'Added to {target}',
  browserAnnotationMissed: 'No writable editor found; the annotation is kept',
  browserShotFailed: 'The screenshot failed; the text was kept',
  browserStartTitle: 'Type an address to begin',
  browserStartBody: 'Switching to a Session and back keeps the page and its scroll position.',
  browserNewTab: 'New tab',
  browserCloseTab: 'Close tab',
  browserBack: 'Back',
  browserForward: 'Forward',
  browserReload: 'Reload',
  browserStop: 'Stop loading',
  browserAddress: 'Address',
  browserAddressPlaceholder: 'Type an address and press Enter',
  browserFind: 'Find in page',
  browserFindPlaceholder: 'Find in page',
  browserFindNone: 'No results',
  browserFindPrev: 'Previous match',
  browserFindNext: 'Next match',
  browserFindClose: 'Close find',
  draftFindPlaceholder: 'Find in draft…',
  draftFindNone: 'No results',
  draftFindPrev: 'Previous match',
  draftFindNext: 'Next match',
  draftFindClose: 'Close find',
  browserZoomOut: 'Zoom out',
  browserZoomIn: 'Zoom in',
  browserZoomReset: 'Reset to 100%',
  browserAnnotate: 'Annotate a page element',
  browserAnnotateExit: 'Stop annotating',
  browserBookmark: 'Bookmark this page',
  browserLibrary: 'History and bookmarks',
  browserHistory: 'History',
  browserBookmarks: 'Bookmarks',
  browserClearHistory: 'Clear history',
  browserEmptyHistory: 'Nothing visited yet',
  browserEmptyBookmarks: 'Nothing saved yet',
  browserSplit: 'Docked column',
  browserFloat: 'Floating window',
  browserHide: 'Hide the browser',
  browserDrag: 'Move the window',
  browserFailTitle: 'This page did not load',
  browserRetry: 'Retry',
  browserRebuild: 'Rebuild the page',
  browserPendingChoose: 'Annotation kept — choose where it goes:',
  browserPendingComposer: 'Annotation kept: it can go into the composer back on the board',
  browserPendingDrop: 'Discard',
  browserPendingShot: 'with screenshot',
  browserNoticeOk: 'Got it',
  browserGoTo: 'Open this address',
  browserComposer: 'composer',
  browserReplyTarget: 'the reply box on “{title}”',
  annotatorNotePlaceholder: 'Describe the change and press Enter…',
  annotatorShot: 'Attach an element screenshot',
  annotatorSubmit: 'Add to conversation',
  annotatorCancel: 'Cancel',

  loadFailed: 'Failed to read data: {message}',
  mentionSessions: 'Sessions',
  mentionWorkspaces: 'Workspaces',
  mentionFiles: 'Files',
  mentionCommands: 'Commands',
  mentionSkills: 'Skills',
  mentionNoFiles: 'No matching files',
  mentionNoCommands: 'No matching commands or skills',
  mentionNoWorkspace: 'Pick a workspace first',
  mentionLoading: 'Loading…',
  mentionUp: 'Up one level',
  mentionSkillUserOnly: 'user only',
  commandModelHint: 'Pick a model',
  commandFileHint: 'Add attachments',
  commandAttachmentsUnsupported: 'This command does not accept attachments',
  commandNeedsWorkspace: 'Pick a workspace first',
  commandUnavailable: 'The command service is unavailable',
  commandFailed: 'Command failed: {message}',
  commandDone: 'Command executed',
  modelUnavailable: 'No model catalog is available',
  workspacesZone: 'Workspaces',
  workspacePickHint: 'Click a card to filter · the icon sets the dispatch target',
  wsTargetSet: 'Set as dispatch target',
  wsTargetClear: 'Clear dispatch target',
  workspaceFilterEmptyTitle: 'Select a workspace to view tasks',
  workspaceFilterEmptyBody: 'Click a workspace card above to choose which tasks to view',
  workspaceTagNeedsInput: 'Needs input',
  workspaceTagRunning: 'Running',
  workspaceTagFailed: 'Failed',
  workspaceTagDone: 'Done',
  workspaceTagStopped: 'Stopped',
  workspaceTagEmpty: 'No unfiled tasks yet',
  workspaceTagIdle: 'No tasks',
  wsOrderTitle: 'All workspaces',
  wsOrderHint: 'Drag the handle to reorder',
  wsOrderManualHint: 'Custom order · drag to adjust',
  wsOrderManual: 'Custom order',
  wsOrderReset: 'Reset to automatic',
  wsOrderResetHint: 'Sort by recent use and frequency again',
  wsOrderDrag: 'Drag to reorder',
  wsFilterAll: 'Select all',
  wsFilterClear: 'Clear',
  wsFilterPanel: 'Filter workspaces by status',
  wsFilterPanelHint: 'Pick which workspaces to view tasks for, grouped by status',
  wsFilterPanelTitle: 'Filter workspaces',
  wsFilterPanelSub: 'Grouped by highest status',
  wsFilterSelected: '{selected} of {total} selected',
  wsFilterResize: 'Resize workspace tag area',
  wsFilterScroll: 'Scroll workspace tags horizontally',
  filedZone: 'Filed away',
  filedHint: 'Finished tasks you filed with 收纳 land here',
  folderCount: '{n} tasks',
  folderSummary: '{n} tasks · {matched} matched',
  folderSearch: 'Search the original prompt…',
  searchClear: 'Clear search',
  folderSearchEmpty: 'No filed task matches',
  pagePrev: 'Previous',
  pageNext: 'Next',
  pageOf: 'Page {page} / {total}',
  fileAway: 'File away',
  fileAwayHint: 'File into the "{title}" folder',
  fileBlocked: 'The task has not finished: wait for it, or stop this turn before filing',
  stopTurn: 'Stop turn',
  stopTurnHint: 'Interrupt the current turn; the session is kept and can continue',
  backToBoard: 'Back to dispatch board',
  returnFailed: 'Could not return to the dispatch board: {message}',
  returnUnavailable: 'This shell has no layout service, so the board cannot be shown again',
  clearWorkspace: 'Clear the workspace',
  clearSession: 'Clear the session (keep the workspace, switch to New)',
  tasksZone: 'Tasks',
  collapseAll: 'Collapse all',
  collapseAllHint: 'Fold every task card’s reply',
  expandAll: 'Expand all',
  expandAllHint: 'Unfold every task card’s reply',
  layoutList: 'Card list',
  layoutGrid: 'Small cards',
  layoutToggleHint: 'Switch the task card layout',
  feedOrderHint: 'Drag the handle to move a card',
  handoffChip: 'Handoff · "{title}"',
  handoffPick: 'Pick a handoff',
  handoffClear: 'Clear the handoff',
  handoffSources: 'Sessions to hand off',
  handoffSearch: 'Search session titles…',
  handoffCount: '{n} sessions to hand off',
  handoffMatched: '{n} / {total} matched',
  handoffSearchEmpty: 'No matching session',
  handoffEmpty: 'No session to hand off yet',
  handoffEmptySession: 'This session has nothing to carry over yet',
  handoffMenuHint: 'Pick a session to bring its progress into this new session',
  handoffMeta: '{workspace} · {time}',
  handoffGenerating: 'Building the handoff…',
  handoffGeneratingHint: 'Reading "{title}"',
  handoffFailed: 'Handoff failed',
  handoffFailedHint: '{message}',
  handoffRetry: 'Retry',
  handoffPreview: 'Preview',
  handoffPreviewTitle: 'Handoff preview · "{title}"',
  handoffPreviewHint: 'This text goes in front of the new session\'s first message; the task you write follows it. Edit it freely.',
  handoffPreviewReset: 'Rebuild from the source session',
  handoffNeedReady: 'The handoff is not ready yet, so this cannot be sent',
  targetAuto: 'Auto · {title}',
  targetAutoEmpty: 'Auto (no continuation in this workspace yet)',
  targetPick: 'Pick the session to continue',
  targetSearch: 'Search session titles…',
  targetSearchEmpty: 'No matching session',
  targetCount: '{n} sessions to continue',
  targetHidden: '{n} empty sessions hidden',
  targetMatched: '{n} / {total} matched',
  targetMore: 'Load more ({n} left)',
  targetSearchClear: 'Clear search',
  targetHintContinue: 'Continues "{title}" ({time})',
  targetHintFork: 'Forks a new session from "{title}"',
  needsApproval: 'Needs approval',
  approvalTitle: 'Tool "{tool}" asks for approval',
  allowOnce: 'Allow once',
  reject: 'Reject',
  needsAnswer: 'Needs your answer',
  answerSubmit: 'Submit answer',
  answerOpen: 'Answer in session',
  pendingWaiting: 'The session is blocked on your input; the task will not continue by itself',
  pendingCountdown: '{time} left',
  headerPending: '{n} awaiting you',
  railPending: '{n} awaiting',
  noTarget: 'No session to continue',
  attachAdd: 'Attach',
  attachRemove: 'Remove attachment',
  previewOpen: 'Open full screen',
  attachHint: 'Paste a screenshot or drop files',
  attachTooLarge: '"{name}" is {size}, over the {limit} per-image limit; compress it first',
  attachFailed: 'Could not read the attachment: {message}',
  stepPrev: 'Previous',
  stepNext: 'Next',
  stepProgress: '{index} / {total}',
  answerCustom: 'Type your answer',
  pendingElsewhere: 'This session is answered on the "{title}" card',
  attachmentsLabel: '{n} attachments',
  taskSearch: 'Search tasks…',
  taskFilter: 'Filter by status',
  statusAll: 'All statuses',
  workspaceSearch: 'Search workspaces…',
  filedSearch: 'Search filed tasks…',
  searchEmptyTasks: 'No task matches',
  searchEmptyWorkspaces: 'No workspace matches',
  searchEmptyFiled: 'No filed task matches',
  restore: 'Restore',
  restoreHint: 'Put this card back into the task feed',
  restored: 'Restored to the task feed',
  modelPick: 'Model',
  modelDefault: 'Default model',
  modelHint: 'Model this dispatch runs on; shows the session’s current model, and only a pick changes it',
  modelSearch: 'Search models…',
  modelSearchEmpty: 'No matching model',
  modelHasEffort: 'adjustable',
  effortPick: 'Reasoning effort',
  effortProviderDefault: 'Default',
  effortProviderDefaultHint: "Leave it to the model's own default",
  agentPick: 'Agent mode',
  agentDefault: 'Default',
  agentDefaultMeta: 'Deployment default',
  agentDefaultHint: 'New sessions use the deployment default Agent mode',
  agentTagHint: 'Agent preset: {name}',
  agentFollowSession: 'From session',
  agentFollowHint: 'Continue/fork keeps the session’s existing Agent mode',
  agentEmpty: 'No Agent presets are available',
  pickerEsc: 'Esc to close',
  'permission.read-only': 'Read only',
  'permission.workspace-write': 'Workspace write',
  'permission.danger-full-access': 'Full access',
  'permission.auto': 'Auto review (no sandbox)',
  'agent.standard': 'Standard mode',
  'agent.ptc': 'PTC tool calling',
  'agent.minimal': 'Minimal mode',
  'agent.cordis': 'Creator mode (Cordis)',
  permissionPick: 'Permission',
  permissionUnavailable: 'This deployment has no permission command available',
  permissionUnknown: 'Unknown permission preset "{name}"',
  permissionFailed: 'Could not switch the permission preset',
  previewMissing: 'This card predates attachment previews',
  previewMissingHint: 'Dispatch once more to preview screenshots',
  jobsBadge: 'Background jobs',
  jobsTitle: 'Background jobs: {running} running · {done} finished',
  jobsPanelTitle: 'Background jobs ({n})',
  jobsEmpty: 'No background jobs',
  jobsRunning: 'Running',
  jobsStopping: 'Stopping',
  jobsDone: 'Finished',
  jobsKilled: 'Stopped',
  jobsFailed: 'Failed',
  jobsStop: 'Stop',
  jobsStopAll: 'Stop all',
  jobsStopAllHint: 'Stop every running background job in this session',
  jobsStopFailed: 'Could not stop the background job: {message}',
  jobsExpandOutput: 'Output',
  jobsCollapseOutput: 'Hide output',
  jobsNoOutput: '(no output yet)',
  jobsElapsed: 'Running for {time}',
  filePreviewLoading: 'Reading the file…',
  filePreviewFailed: 'Could not open this file: {message}',
  filePreviewMore: 'Load more',
  filePreviewContent: 'Content',
  filePreviewDiff: 'This turn',
  filePreviewNoDiff: 'This turn recorded no change to this file',
  filePreviewUnknownWindow: 'The log window does not reach this turn, so a change cannot be ruled out',
  filePreviewDiffFailed: 'Could not read this turn’s changes',
  filePreviewDiffHint: 'Switch to Content to see the file as it is now',
  filePreviewDiffN: 'This turn · {n}',
  filePreviewTried: 'Tried: {paths}',
  filePreviewWorkspace: 'Session workspace: {cwd}',
  filePreviewBinary: 'Binary file: it cannot be previewed here',
  filePreviewTooLarge: 'The file is too large; only its text is shown',
  filePreviewLines: '{n} lines',
  filePreviewClose: 'Close preview',
  filePreviewListTitle: 'This turn: {n} files',
  filePreviewChangeNav: 'Change positions',
  filePreviewChangePrev: 'Previous change',
  filePreviewChangeNext: 'Next change',
  viewFindPlaceholder: 'Find in file',
  viewFindNone: 'No results',
  viewFindPrev: 'Previous match',
  viewFindNext: 'Next match',
  viewFindClose: 'Close find',
  turnChangesTitle: 'This turn: {n} files',
  turnChangesTally: '+{added} −{deleted}',
  viewSwitch: 'Views',
  viewDispatch: 'Dispatch',
  viewTodo: 'Todos',
  todoTitle: 'Todos',
  todoRefresh: 'Refresh',
  todoNew: 'New todo',
  todoRetry: 'Retry',
  todoLoading: 'Loading todos…',
  todoEmptyTitle: 'No todos yet',
  todoEmptyBody: 'In any session, say “add X to the dispatch board todos”, or use “New todo” to capture the first one.',
  todoFilterEmpty: 'No todos in this filter',
  todoFilterAll: 'All',
  todoStageOpen: 'Open',
  todoStageDone: 'Done',
  todoStageDropped: 'Dropped',
  todoStateIdle: 'Not started',
  todoStateRunning: 'Implementing',
  todoStateWaiting: 'Needs input',
  todoStateFailed: 'Failed',
  todoStateImplemented: 'Implemented',
  todoStateCancelled: 'Cancelled',
  todoStateDone: 'Done',
  todoStateDropped: 'Dropped',
  todoRunQueued: 'Queued',
  todoRunRunning: 'Running',
  todoRunNeedsInput: 'Needs input',
  todoRunSucceeded: 'Succeeded',
  todoRunFailed: 'Failed',
  todoRunCancelled: 'Cancelled',
  todoSourceSession: 'Session',
  todoSourceManual: 'Manual',
  todoSourceIm: 'IM',
  todoNotReady: 'Not ready',
  todoDefault: 'Default',
  todoDefaultWith: 'Default ({name})',
  todoDefaultMark: 'default',
  todoStageMeta: 'Stage: {stage}',
  todoSourceMeta: 'Source: {source}',
  todoCreatedMeta: 'Created {time}',
  todoDueMeta: 'Due {time}',
  todoRerunnable: 'Rerunnable',
  todoOnce: 'Not rerunnable',
  todoEdit: 'Edit',
  todoLaunch: 'Implement',
  todoLaunching: 'Starting…',
  todoLaunchHint: 'Start a new Session with the todo policy and implementation prompt',
  todoPreview: 'Preview in composer',
  todoPreviewHint: 'Load the composed prompt and policy into the dispatch composer to edit before sending',
  todoReopen: 'Reopen',
  todoComplete: 'Mark complete',
  todoCompleteHint: 'Only you mark a todo complete; a successful run does not',
  todoDrop: 'Drop',
  todoDropHint: 'Keep the history and reopen later',
  todoBriefDetails: 'Show the full brief',
  todoContextLabel: 'Context',
  todoProhibitionsLabel: 'Prohibitions',
  todoAcceptanceLabel: 'Acceptance',
  todoWorkspacePathLabel: 'Workspace path',
  todoNone: '(not set)',
  todoPolicyModel: 'Model: {value}',
  todoPolicyAgent: 'Agent preset: {value}',
  todoPolicyPermission: 'Permission: {value}',
  todoReportOn: 'Report: on ({name})',
  todoReportOff: 'Report: off ({name})',
  todoRunsTitle: 'Runs: {n}',
  todoRunTriggerManual: 'Manual',
  todoRunLaunchDirect: 'Direct',
  todoRunLaunchComposer: 'Composer preview',
  todoViewProcess: 'View process',
  todoRunReport: 'Show report snapshot',
  todoRunNoReport: 'No final reply snapshot yet',
  todoLinkPrefix: 'Todo: ',
  todoUnlink: 'Remove todo link',
  todoLinkMissing: 'The todo linked to this draft no longer exists; remove the todo link before sending.',
  todoNoProcess: 'No thread or Session is available for this run',
  todoStorageUnavailable: 'The dispatch board todo store is unavailable (the Host todo routes are not ready or unreachable). Todos never fall back to local storage; restart DSH or retry shortly.',
  todoErrGeneric: 'Request failed',
  todoErrNotFound: 'Todo or run not found (it may have been removed)',
  todoErrActiveRun: 'This todo has an active run. Wait for it to finish or stop it first.',
  todoErrNotRerunnable: 'This todo already ran successfully and is not rerunnable; edit it to allow another run.',
  todoErrThreadTaken: 'This thread already carries a todo run. A thread belongs to one todo only; start a new Session instead.',
  todoErrNotOpen: 'Reopen this todo before implementing it again.',
  todoErrNoWorkspace: 'No workspace selected, so the todo is not ready: pick one in Edit.',
  todoErrWorkspaceGone: 'The selected workspace is no longer registered; pick another one in Edit.',
  todoErrModelMissing: 'Model “{name}” is not in the current catalog; pick another one.',
  todoErrEffortMissing: 'Reasoning effort “{name}” is unavailable; pick another one.',
  todoErrPermissionMissing: 'Permission “{name}” is unavailable; pick another one.',
  todoErrAgentMissing: 'Agent preset “{name}” is unavailable; pick another one.',
  todoErrGoalRequired: 'A goal is required.',
  todoErrDueInvalid: 'The due date format is invalid.',
  todoDialogNew: 'New todo',
  todoDialogEdit: 'Edit todo',
  todoDialogHint: 'Goal is required; an empty title is derived from its first line',
  todoCreate: 'Create',
  todoSave: 'Save',
  todoCreated: 'Todo added',
  todoSaved: 'Todo saved',
  todoFieldTitle: 'Title',
  todoFieldTitlePlaceholder: 'Leave empty to derive from the goal',
  todoFieldWorkspace: 'Workspace',
  todoWorkspaceNone: 'None (not ready)',
  todoWorkspaceUnavailable: 'no longer registered',
  todoFieldWorkspaceHint: 'A todo without a workspace cannot run; one created in a Session defaults to that workspace',
  todoWorkspaceSearchEmpty: 'No matching workspace',
  todoFieldGoal: 'Goal',
  todoRequired: 'required',
  todoFieldGoalPlaceholder: 'One sentence on what should be achieved',
  todoFieldContext: 'Context',
  todoFieldContextPlaceholder: 'Key background, files, or constraints the implementer needs (only known facts)',
  todoFieldProhibitions: 'Prohibitions',
  todoFieldProhibitionsPlaceholder: 'Things that must not be done',
  todoFieldAcceptance: 'Acceptance',
  todoFieldAcceptancePlaceholder: 'What counts as done',
  todoFieldDueAt: 'Due at',
  todoFieldDueHint: 'Shown and sorted only; it never triggers a run',
  todoFieldFlags: 'Switches',
  todoFieldRerunnable: 'Allow another run after success',
  todoFieldReport: 'Ask for the report template ({name})',
  todoFieldModel: 'Model',
  todoFieldEffort: 'Reasoning effort',
  todoFieldAgent: 'Agent preset',
  todoFieldPermission: 'Permission',
  todoOptionUnavailable: 'unavailable',
  todoFormNote: 'Empty model, preset, and permission fields keep the dispatch defaults; permission uses the native DSH presets and manual runs keep native approvals.',
  todoAutoSection: 'Automatic runs',
  todoAutoScheduleAt: 'Run at',
  todoAutoScheduleHint: 'Runs once. If DSH is not running then, the next start within 24h catches up; later it is marked missed.',
  todoAutoScheduleNone: 'Leave empty to turn automatic runs off.',
  todoAutoSetupHint: 'The Host creates a fresh Session at the scheduled time even when this panel is closed.',
  todoAutoUnavailable: 'Automatic runs are unavailable: the Host Session services are not ready. Scheduling is disabled; manual runs still work.',
  todoAutoRetry: 'Automatic retries',
  todoAutoRetrySuffix: 'times',
  todoAutoRetryHint: '0 means no retry; each retry is a new run record.',
  todoAutoTimeout: 'Run timeout (minutes)',
  todoAutoTimeoutHint: 'A timeout cancels the turn and records a timeout; it is not retried.',
  todoAutoAllowHigh: 'Allow this permission at unattended time',
  todoAutoAllowHighHint: 'Auto review and Full access bypass the default safe tiers; check this again after changing permission.',
  todoAutoArmed: 'Scheduled',
  todoAutoFired: 'Fired',
  todoAutoMissed: 'Missed',
  todoAutoBlocked: 'Blocked',
  todoAutoCancelled: 'Cancelled',
  todoAutoAt: 'Auto run: {time}',
  todoAutoRemainingMinutes: 'in about {n} min',
  todoAutoRemainingHours: 'in about {n} h',
  todoAutoCancel: 'Cancel schedule',
  todoAutoReschedule: 'Reschedule',
  todoAutoNextRetry: 'Next automatic retry: {time}',
  todoAutoRetryMeta: 'retry #{n}',
  todoAutoRunTriggerSchedule: 'Scheduled',
  todoAutoRunTriggerRetry: 'Auto retry',
  todoAutoWorkspaceBusy: 'Another automatic task is running in this workspace; manual runs are not blocked.',
  todoAutoMissedHint: 'More than 24h past its time, so it was not run; a manual run is still possible.',
  todoAutoFiredHint: 'Fired on schedule; see the run history below.',
  todoAutoCancelHint: 'Cancelling stops the automatic run; a manual run is still possible.',
  todoAutoTimeoutFailure: 'Automatic run timed out',
  todoAutoNeedsHuman: 'Needed human input; automation stopped',
  todoAutoInterrupted: 'The turn stopped after a Host restart',
  todoAutoSteps: 'Key steps',
  todoAutoStepsHint: 'Only a bounded excerpt of key steps is kept; open the Session for the full process.',
  todoErrRetryInvalid: 'Automatic retries must be an integer from 0 to 20.',
  todoErrTimeoutInvalid: 'Run timeout must be an integer from 1 to 1440 minutes.',
  todoErrScheduleNeedsWorkspace: 'Choose a workspace before scheduling an automatic run.',
  todoErrSchedulePast: 'The run time must be in the future.',
  todoReasonTodoMissing: 'The todo no longer exists; the plan cannot run.',
  todoReasonNotOpen: 'The todo is not open; the plan cannot run.',
  todoReasonWorkspace: 'The workspace is not ready (unset or removed from the registry).',
  todoReasonPermission: 'The permission preset is unavailable.',
  todoReasonHighPermission: 'Check “Allow this permission at unattended time” first.',
  todoReasonAutoReview: 'Auto review is unavailable, so the auto permission cannot be used.',
  todoReasonNotRerunnable: 'This todo already succeeded; enable rerunnable first.',
  todoReasonMissed: 'More than 24h past its time; it was missed.',
  todoReasonRetryLimit: 'The automatic retry limit was reached.',
  todoReasonSuperseded: 'A newer run has superseded this retry.',
  todoReasonGeneric: 'The plan cannot run.',
}

const DICTS: Record<string, Dict> = {
  en: EN, zh: ZH, ja: EN, es: EN, fr: EN, de: EN, ru: EN, pt: EN,
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mintSessionId(): string {
  return `session-${newId()}`
}

function newId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `t-${Date.now()}-${Math.random().toString(16).slice(2)}`
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => { window.setTimeout(resolve, ms) })
}

function errorMessage(error: any): string {
  if (error === null || error === undefined) return 'unknown error'
  if (typeof error === 'string') return error
  const rpc = error.rpcError
  if (rpc && typeof rpc.message === 'string') return rpc.message
  if (typeof error.message === 'string') return error.message
  return String(error)
}

function firstLine(text: string, max: number): string {
  const line = text.split('\n').map(part => part.trim()).find(part => part.length > 0) ?? text
  return line.length > max ? `${line.slice(0, max)}…` : line
}

/**
 * The title a Session actually carries, if it has one.
 *
 * `displayTitle` always resolves to something — the durable title, else the
 * project directory name, else the raw id. A Session that was just created has
 * no title yet, so its display title is the directory name: the same string as
 * a card's workspace badge, and no evidence that anything was continued.
 * @param session - Session list row, when the list knows it.
 * @returns the durable or projected title, or undefined.
 */
function realSessionTitle(session: SessionRow | undefined): string | undefined {
  const title = session?.title?.trim()
  return title !== undefined && title.length > 0 ? title : undefined
}

function contextOf(session: SessionRow | undefined): { percent: number; used: number; window: number } | null {
  const pressure = session?.projectionValues?.contextPressure
  if (!pressure) return null
  const used = typeof pressure.projectedTokens === 'number' ? pressure.projectedTokens : pressure.pressureTokens
  const window = pressure.contextWindow
  if (typeof used !== 'number' || typeof window !== 'number' || window <= 0) return null
  return { percent: Math.max(0, Math.min(100, Math.round(used / window * 100))), used, window }
}

function contextTone(percent: number): string {
  if (percent >= 80) return 'var(--dsw-alias-state-error-primary)'
  if (percent >= 50) return 'var(--dsw-alias-state-warn-primary)'
  return 'var(--dsw-alias-state-success-primary)'
}

function relativeTime(ts: number, t: Locale): string {
  const delta = Date.now() - ts
  if (delta < 60_000) return t('timeJustNow')
  if (delta < 3_600_000) return t('timeMinutes', { n: Math.floor(delta / 60_000) })
  if (delta < 86_400_000) return t('timeHours', { n: Math.floor(delta / 3_600_000) })
  return t('timeDays', { n: Math.floor(delta / 86_400_000) })
}

function elapsedText(startedAt: number | undefined): string {
  if (startedAt === undefined) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`
}

/**
 * When a turn's elapsed clock starts.
 *
 * The Host opening a turn is the exact answer, but a turn also carries its own
 * creation time; falling back to it keeps the clock monotonic, so a turn whose
 * prompt was admitted (or whose answer resumed it) never restarts from zero.
 * @param turn - turn whose clock is displayed.
 * @returns epoch milliseconds the elapsed text counts from.
 */
function turnAnchor(turn: Turn): number {
  return turn.startedAt ?? turn.createdAt
}

/** Image types a prompt accepts as inline image parts. */
const IMAGE_MEDIA_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
/**
 * Board-side ceiling for one inline image. The Host accepts more, but an inline
 * part travels as base64 inside the prompt call, so an oversized screenshot is
 * refused here with a readable reason instead of a multi-megabyte request.
 */
const MAX_INLINE_IMAGE_BYTES = 20 * 1024 * 1024

/**
 * Read an image as canonical base64.
 * @param file - image chosen, dropped, or pasted by the user.
 * @returns the encoded bytes without their data URL prefix.
 */
async function readImageBase64(file: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      const comma = text.indexOf(',')
      resolve(comma >= 0 ? text.slice(comma + 1) : '')
    }
    reader.onerror = () => { reject(reader.error ?? new Error('读取图片失败')) }
    reader.readAsDataURL(file)
  })
}

/** Human-readable byte size. */
function bytesText(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Last human prompt time from the summary projection, falling back to the row update time. */
function lastActiveOf(session: SessionRow | undefined): number {
  const promptAt = session?.projectionValues?.sessionListMetadata?.lastPromptAt
  if (typeof promptAt === 'number' && promptAt > 0) return promptAt
  return session?.updatedAt ?? 0
}

/** Compact countdown for a timed question request. */
function countdownText(remainingMs: number): string {
  const seconds = Math.max(0, Math.round(remainingMs / 1000))
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * Human text of a pending approval: the asker's localized copy when it carries
 * one, else its audit reason. Falls back to the tool name.
 */
function pendingReasonOf(pending: any, ctx: any): string | undefined {
  const display = pending?.displayReason
  if (display && typeof display === 'object') {
    try {
      const resolved = ctx?.locale?.resolveText?.(display)
      if (typeof resolved === 'string' && resolved.trim().length > 0) return resolved
    } catch {
      // A locale without resolveText falls through to the raw copy.
    }
    if (typeof display.en === 'string' && display.en.trim().length > 0) return display.en
  }
  const reason = pending?.reason
  return typeof reason === 'string' && reason.trim().length > 0 ? reason : undefined
}


/**
 * Text of one durable `assistant/message` event.
 * @param event - wire event of the Session log.
 * @returns its text blocks joined, or an empty string when it carries none.
 */
function assistantTextOf(event: any): string {
  const content = event?.data?.message?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((part: any) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
}

/** Prose and reasoning carried by one assistant message. */
function assistantPartsOf(event: any): { text: string; reasoning: string } {
  const content = event?.data?.message?.content
  if (!Array.isArray(content)) return { text: '', reasoning: '' }
  const text: string[] = []
  const reasoning: string[] = []
  for (const part of content) {
    if (!part || typeof part.text !== 'string') continue
    if (part.type === 'text') text.push(part.text)
    else if (part.type === 'reasoning') reasoning.push(part.text)
  }
  return { text: text.join('\n').trim(), reasoning: reasoning.join('\n').trim() }
}

/** Tool name to the label the process row shows. */
const TOOL_TITLE_KEYS: Record<string, string> = {
  bash: 'processToolBash',
  pwsh: 'processToolBash',
  read: 'processToolRead',
  read_image: 'processToolReadImage',
  write: 'processToolWrite',
  edit: 'processToolEdit',
  apply_patch: 'processToolPatch',
  grep: 'processToolSearch',
  glob: 'processToolGlob',
  web_search: 'processToolWebSearch',
  web_fetch: 'processToolWebFetch',
  run_code: 'processToolCode',
  todo_write: 'processToolTodo',
  present: 'processToolPresent',
  ask_user_question: 'processToolAsk',
  skill: 'processToolSkill',
  create_goal: 'processToolGoalCreate',
  get_goal: 'processToolGoalView',
  update_goal: 'processToolGoalUpdate',
  schedule_create: 'processToolScheduleCreate',
  schedule_list: 'processToolScheduleList',
  schedule_view: 'processToolScheduleView',
  schedule_edit: 'processToolScheduleEdit',
  schedule_delete: 'processToolScheduleDelete',
  schedule_update: 'processToolScheduleUpdate',
  cordis_package_inspect: 'processToolCordisInspect',
  cordis_runtime_inspect: 'processToolCordisInspect',
  cordis_run: 'processToolCordisRun',
  cordis_stop: 'processToolCordisStop',
  cordis_undefine: 'processToolCordisRemove',
  workflow: 'processToolWorkflow',
  ralph: 'processToolRalph',
  session_event_read: 'processToolReadEvent',
  session_event_search: 'processToolSearchEvents',
  session_event_trace: 'processToolTraceEvent',
  session_search: 'processToolSearchSessions',
  session_trace: 'processToolTraceSession',
  list_subagent_models: 'processToolListModels',
  subagent: 'processToolSubagent',
  list_agents: 'processToolListAgents',
  send_message: 'processToolSendMessage',
  interrupt_agent: 'processToolInterruptAgent',
  wait_agent: 'processToolWaitAgent',
  job_list: 'processToolListJobs',
  job_output: 'processToolReadJob',
  job_kill: 'processToolKillJob',
  terminal_open: 'processToolOpenTerminal',
  terminal_read: 'processToolReadTerminal',
  terminal_list: 'processToolListTerminals',
  terminal_signal: 'processToolSignalTerminal',
  terminal_close: 'processToolCloseTerminal',
  lsp: 'processToolLsp',
  find_definition: 'processToolFindDefinition',
  find_references: 'processToolFindReferences',
  find_implementation: 'processToolFindImplementation',
  hover_symbol: 'processToolSymbol',
  spawn_teammate: 'processToolSpawnTeammate',
  team_task_create: 'processToolTeamTaskCreate',
  team_task_get: 'processToolTeamTaskGet',
  team_task_update: 'processToolTeamTaskUpdate',
  team_task_list: 'processToolTeamTaskList',
}

/** Label of one process row: a tool's Chinese title, or the note's own kind. */
function processRowTitle(row: ProcessRow, t: Locale): string {
  if (row.kind === 'tool') {
    const key = TOOL_TITLE_KEYS[row.name]
    if (key !== undefined) return t(key)
    // An MCP or third-party tool name is not user-facing copy.
    if (row.name.startsWith('mcp__') || row.name === '') return t('processToolGeneric')
    return row.name
  }
  if (row.body === 'reasoning') return t('processThink')
  if (row.body === 'context') return t('processContext')
  return ''
}

/** Whether a row can open a body read from the Session log. */
function processRowExpandable(row: ProcessRow): boolean {
  return row.kind === 'tool' || row.body === 'reasoning' || row.body === 'context'
}

/** Label of one opened row's input section, chosen by the tool's argument kind. */
function processInputLabel(row: ProcessRow, t: Locale): string {
  if (row.kind !== 'tool') return t('processDetailInput')
  if (row.name === 'bash' || row.name === 'pwsh') return t('processDetailCommand')
  if (row.name === 'web_fetch') return t('processDetailUrl')
  if (row.name === 'web_search' || row.name === 'grep' || row.name === 'glob') return t('processDetailQuery')
  if (row.name === 'read' || row.name === 'read_image' || row.name === 'write'
    || row.name === 'edit' || row.name === 'apply_patch') return t('processDetailPath')
  return t('processDetailInput')
}

/** Text a user-role message carries, for a context row's body. */
function userMessageTextOf(event: any): string {
  const content = event?.data?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((part: any) => part && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
}

/** Producer name of an injected context message, or its source kind. */
function contextSourceSummary(source: any): string {
  const candidates = [source?.producer?.name, source?.producer?.label, source?.name, source?.label, source?.kind]
  for (const value of candidates) {
    if (typeof value === 'string' && value.length > 0) return value
  }
  return ''
}

/** Tool call arguments as readable text: a shell command, or pretty JSON. */
function processCallInput(name: string, raw: any): string | undefined {
  if (typeof raw !== 'string') return undefined
  let parsed: any
  try {
    parsed = JSON.parse(raw)
  } catch {
    return raw
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return raw
  const text = (value: any): string | undefined => (typeof value === 'string' && value.length > 0 ? value : undefined)
  if (name === 'bash' || name === 'pwsh') return text(parsed.command) ?? raw
  if (name === 'read' || name === 'read_image' || name === 'write' || name === 'edit' || name === 'apply_patch') {
    return text(parsed.file_path) ?? text(parsed.path) ?? raw
  }
  if (name === 'grep' || name === 'glob') return text(parsed.pattern) ?? text(parsed.query) ?? raw
  if (name === 'web_fetch') return text(parsed.url) ?? raw
  if (name === 'web_search') {
    const queries = Array.isArray(parsed.queries)
      ? parsed.queries.filter((query: any) => typeof query === 'string' && query.length > 0)
      : []
    if (queries.length > 0) return queries.join(', ')
  }
  return JSON.stringify(parsed, null, 2)
}

/** Text blocks of one tool result, for the row's output body. */
function toolResultTextOf(event: any): string | undefined {
  const content = event?.data?.message?.content
  if (!Array.isArray(content)) return undefined
  const text = content
    .filter((part: any) => part && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
  return text.length > 0 ? text : undefined
}

/** Lines of one diff side, bounded so a huge write cannot freeze the panel. */
const DIFF_LINE_LIMIT = 600
/** Rows one diff renders before it says the comparison was cut. */
const DIFF_ROW_LIMIT = 400

/** Unified-ish row of one file comparison. */
interface DiffRow {
  kind: 'same' | 'add' | 'del'
  text: string
}

function splitDiffLines(text: string): string[] {
  return text.replace(/\r\n?/gu, '\n').split('\n')
}

/**
 * Line diff of one file: the common head and tail stay, the changed middle
 * becomes deletions followed by additions.
 *
 * The live panel needs a readable comparison, not a full Myers diff; keeping
 * the unchanged edges makes a single edit read like the native card.
 */
function buildDiffRows(diff: ProcessDiff): { rows: DiffRow[]; truncated: boolean } {
  const before = splitDiffLines(diff.oldText ?? '')
  const after = splitDiffLines(diff.newText)
  // A new file has no previous side: every line is an addition.
  if (diff.oldText === null || diff.oldText === '') {
    const rows = after.slice(0, DIFF_ROW_LIMIT).map(text => ({ kind: 'add' as const, text }))
    return { rows, truncated: after.length > DIFF_ROW_LIMIT }
  }
  let head = 0
  while (head < before.length && head < after.length && before[head] === after[head]) head += 1
  let beforeEnd = before.length
  let afterEnd = after.length
  while (beforeEnd > head && afterEnd > head && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd -= 1
    afterEnd -= 1
  }
  const rows: DiffRow[] = []
  let truncated = before.length > DIFF_LINE_LIMIT || after.length > DIFF_LINE_LIMIT
  const push = (kind: DiffRow['kind'], text: string): void => {
    if (rows.length >= DIFF_ROW_LIMIT) {
      truncated = true
      return
    }
    rows.push({ kind, text })
  }
  for (let index = 0; index < head; index += 1) push('same', before[index] as string)
  for (let index = head; index < Math.min(beforeEnd, DIFF_LINE_LIMIT); index += 1) push('del', before[index] as string)
  for (let index = head; index < Math.min(afterEnd, DIFF_LINE_LIMIT); index += 1) push('add', after[index] as string)
  for (let index = beforeEnd; index < before.length && index - beforeEnd < DIFF_LINE_LIMIT; index += 1) {
    push('same', before[index] as string)
  }
  return { rows, truncated }
}

/** File diffs one tool result carries, or the edit/write arguments' own pair. */
function processDiffsFrom(result: any, call: any, name: string): ProcessDiff[] | undefined {
  const diffs: ProcessDiff[] = []
  const raw: any[] = Array.isArray(result?.data?.meta?.diffs) ? result.data.meta.diffs : []
  for (const entry of raw) {
    const path = typeof entry?.path === 'string' ? entry.path : ''
    if (path === '' || typeof entry?.newText !== 'string') continue
    diffs.push({
      path,
      oldText: typeof entry.oldText === 'string' ? entry.oldText : null,
      newText: entry.newText,
    })
  }
  if (diffs.length > 0) return diffs.slice(0, 5)
  if (name !== 'write' && name !== 'edit') return undefined
  let args: any
  try {
    args = typeof call?.data?.arguments === 'string' ? JSON.parse(call.data.arguments) : undefined
  } catch {
    return undefined
  }
  const path = typeof args?.file_path === 'string' ? args.file_path : typeof args?.path === 'string' ? args.path : ''
  if (path === '') return undefined
  if (name === 'write') {
    const newText = typeof args?.content === 'string' ? args.content : typeof args?.file_text === 'string' ? args.file_text : ''
    if (newText === '') return undefined
    return [{ path, oldText: null, newText }]
  }
  const oldText = typeof args?.old_string === 'string' ? args.old_string : null
  const newText = typeof args?.new_string === 'string' ? args.new_string : ''
  if (newText === '') return undefined
  return [{ path, oldText, newText }]
}

/** Bound one opened body before it is kept in component state. */
function clipProcessBody(body: ProcessBody): ProcessBody {
  let truncated = false
  const clip = (value: string | undefined): string | undefined => {
    if (value === undefined) return undefined
    if (value.length <= PROCESS_DETAIL_MAX_CHARS) return value
    truncated = true
    return value.slice(0, PROCESS_DETAIL_MAX_CHARS)
  }
  return {
    ...(body.input === undefined ? {} : { input: clip(body.input) }),
    ...(body.output === undefined ? {} : { output: clip(body.output) }),
    ...(body.text === undefined ? {} : { text: clip(body.text) }),
    ...(body.diffs === undefined ? {} : {
      diffs: body.diffs.map(diff => ({
        path: diff.path,
        oldText: diff.oldText === null ? null : clip(diff.oldText) ?? null,
        newText: clip(diff.newText) ?? '',
      })),
    }),
    ...(truncated ? { truncated: true } : {}),
  }
}

/**
 * Collapse text to one display line of at most `limit` characters.
 * @param text - source text, possibly multi-line.
 * @param limit - maximum characters kept before the ellipsis.
 * @returns flattened text.
 */
function oneLineText(text: string, limit: number): string {
  const flat = String(text).replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}

/**
 * Mask credentials a tool argument may carry into the card.
 *
 * The board shows tool details to the person who dispatched the work, but those
 * details can also sit on a shared screen; tokens in a shell command are masked
 * before they reach the DOM.
 * @param text - tool detail.
 * @returns the detail with bearer tokens and key/token assignments masked.
 */
function redactSecrets(text: string): string {
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer …')
    .replace(/\b(token|password|secret|api[_-]?key)\b(\s*[=:]\s*)[^\s,;"']+/gi, '$1$2…')
}

/**
 * One-line detail of a tool call, for the live process feed.
 *
 * Read only the argument that names what the call touches; the full arguments
 * may be very large, may hold file contents, and are not meant for a card.
 * @param name - tool name.
 * @param raw - the call's arguments JSON string, as recorded.
 * @returns a short detail, or an empty string when the tool has none.
 */
/** File paths named by a Codex-style apply_patch payload. */
function patchFilePaths(patch: string): string[] {
  const paths: string[] = []
  for (const line of patch.split('\n')) {
    const match = /^\*\*\* (?:Update|Add|Delete) File:\s*(.+)$/u.exec(line)
      ?? /^\*\*\* Move to:\s*(.+)$/u.exec(line)
    if (match?.[1] !== undefined && match[1].trim() !== '') paths.push(match[1].trim())
  }
  return paths
}

function toolCallDetail(name: string, raw: any): string {
  if (typeof raw !== 'string') return ''
  let args: any
  try {
    args = JSON.parse(raw)
  } catch {
    return oneLineText(redactSecrets(raw), LIVE_SUMMARY_CHARS)
  }
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return ''
  const pick = (value: any): string => (typeof value === 'string' ? value : '')
  let detail = ''
  switch (name) {
    case 'bash':
      detail = pick(args.description) || pick(args.command).split('\n')[0]
      break
    case 'read':
    case 'write':
    case 'edit':
    case 'str_replace_editor':
      detail = pick(args.file_path) || pick(args.path)
      break
    case 'grep':
    case 'glob':
      detail = pick(args.pattern)
      break
    case 'present': {
      const files: any[] = Array.isArray(args.files) ? args.files : []
      const first = pick(files[0]?.path).split('/').pop() ?? ''
      detail = files.length > 1 ? `${first} +${files.length - 1}` : first
      break
    }
    case 'ask_user_question': {
      const first = Array.isArray(args.questions) ? args.questions[0] : undefined
      detail = pick(first?.header) || pick(first?.question)
      break
    }
    case 'web_search': {
      const queries: any[] = Array.isArray(args.queries) ? args.queries : []
      detail = queries.filter((query: any) => typeof query === 'string' && query !== '').join(', ')
      break
    }
    case 'web_fetch':
      detail = pick(args.url)
      break
    case 'apply_patch': {
      // The tool's argument key is `input` (Codex-compatible), not `patch`.
      const paths = patchFilePaths(pick(args.input) || pick(args.patch))
      const first = paths[0] ?? ''
      detail = paths.length > 1 ? `${first} +${paths.length - 1}` : first
      break
    }
    case 'skill':
      detail = pick(args.name)
      break
    case 'subagent':
      detail = pick(args.description) || pick(args.agent) || pick(args.prompt)
      break
    case 'send_message':
      detail = [pick(args.agent) || pick(args.to), pick(args.text) || pick(args.message)]
        .filter(part => part !== '')
        .map(part => oneLineText(part, 60))
        .join(' · ')
      break
    case 'list_agents':
    case 'wait_agent':
    case 'interrupt_agent':
      detail = pick(args.agent) || pick(args.agentId) || pick(args.name)
      break
    case 'run_code':
      detail = pick(args.description) || pick(args.language)
      break
    case 'create_goal':
    case 'get_goal':
    case 'update_goal':
      detail = pick(args.objective) || pick(args.action)
      break
    case 'schedule_create':
    case 'schedule_list':
    case 'schedule_view':
    case 'schedule_edit':
    case 'schedule_delete':
    case 'schedule_update':
      detail = pick(args.name) || pick(args.title) || pick(args.id)
      break
    case 'job_output':
    case 'job_kill':
      detail = pick(args.jobId) || pick(args.id)
      break
    case 'terminal_open':
    case 'terminal_read':
    case 'terminal_signal':
    case 'terminal_close':
      detail = pick(args.sessionId) || pick(args.command)
      break
    case 'todo_write':
      detail = Array.isArray(args.todos) ? String(args.todos.length) : ''
      break
    case 'task':
      detail = pick(args.description)
      break
    default:
      // Native's generic row shows the first non-empty string argument.
      for (const value of Object.values(args)) {
        if (typeof value === 'string' && value !== '') {
          detail = value
          break
        }
      }
  }
  return oneLineText(redactSecrets(detail), LIVE_SUMMARY_CHARS)
}

/**
 * Compact duration of one finished tool call.
 * @param startedAt - call time.
 * @param endedAt - result time.
 * @returns e.g. `0.4s`, `12s`, `1m 5s`.
 */
function toolDurationText(startedAt: number, endedAt: number | undefined): string {
  if (endedAt === undefined) return ''
  const seconds = Math.max(0, endedAt - startedAt) / 1000
  if (seconds < 10) return `${seconds.toFixed(1)}s`
  if (seconds < 60) return `${Math.round(seconds)}s`
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
}

/**
 * The `#`, `@`, or `/` token under the caret, when one is being typed.
 *
 * `#` keeps the board's own workspace/session target picker. `@` is a
 * workspace-scoped file reference (quoted form `@"path with spaces` keeps
 * spaces in the query). `/` is a leading command or skill token; a slash after
 * other text stays a literal character, so paths and URLs never open the menu.
 * @param value - composer text.
 * @param caret - selection start in that text.
 * @returns the active trigger and its token bounds, or null when none is open.
 */
function findTrigger(value: string, caret: number): TriggerState | null {
  const before = value.slice(0, caret)

  // `/` opens the menu only at the start of a line (leading whitespace
  // allowed): a slash inside prose, or in a path, stays a literal character. A
  // quote ends the line before it, so an ask typed right after a quote still
  // gets the menu.
  const lineStart = before.lastIndexOf('\n') + 1
  const command = /^(\s*)\/([^\s/]*)$/.exec(before.slice(lineStart))
  if (command) {
    return { kind: '/', start: lineStart + command[1].length, caret, query: command[2] }
  }

  // An open quoted path owns spaces until the closing quote is typed.
  const quoted = /(^|[\s，。；：、])@"([^"]*)$/.exec(before)
  if (quoted) {
    return { kind: '@', start: caret - quoted[2].length - 2, caret, query: quoted[2], quoted: true }
  }
  const at = /(^|[\s，。；：、])@([^\s@，。；：、]*)$/.exec(before)
  if (at) {
    return { kind: '@', start: caret - at[2].length - 1, caret, query: at[2] }
  }

  const hash = /(^|[\s，。；：、])#([^\s#]*)$/.exec(before)
  if (hash) {
    return { kind: '#', start: caret - hash[2].length - 1, caret, query: hash[2] }
  }
  return null
}

/** Drop `@path` / `@"path with spaces"` tokens while leaving the rest of a draft. */
function stripAtMentions(value: string): string {
  return value
    .replace(/(^|[\s，。；：、])@(?:"[^"\n]*"|[^\s@\n，。；：、]*)/gu, '$1')
    .replace(/[ \t]+([，。；：、])/gu, '$1')
    .replace(/[ \t]{2,}/gu, ' ')
    .replace(/^[ \t]+|[ \t]+$/gu, '')
}

/**
 * The mention text for one file reference, following the native grammar.
 * @param path - workspace-relative path.
 * @param fileKind - a directory keeps a trailing slash and an open quote.
 * @param preserveQuote - the user's token was already quoted.
 * @returns the token to insert, or undefined for paths the grammar cannot carry.
 */
function fileMentionText(path: string, fileKind: 'file' | 'directory', preserveQuote: boolean): string | undefined {
  const target = fileKind === 'directory' ? `${path}/` : path
  if (/[\u0000-\u001f\u007f-\u009f"]/u.test(target)) return undefined
  const quoted = preserveQuote || /\s/u.test(target)
  if (!quoted) return `@${target}`
  return fileKind === 'directory' ? `@"${target}` : `@"${target}"`
}

/**
 * Fuzzy match of one prompt against the folder search box.
 *
 * Every character of the query must appear in order; contiguous and early hits
 * score higher so the most literal matches come first.
 * @param text - original dispatch prompt.
 * @param query - trimmed search box text.
 * @returns a positive score, or -1 when the prompt does not match.
 */
function fuzzyScore(text: string, query: string): number {
  if (query.length === 0) return 1
  const haystack = text.toLowerCase()
  const needle = query.toLowerCase()
  let cursor = 0
  let lastHit = -2
  let score = 0
  for (const character of needle) {
    const hit = haystack.indexOf(character, cursor)
    if (hit < 0) return -1
    score += hit === lastHit + 1 ? 4 : 1
    score += Math.max(0, 8 - Math.floor(hit / 16))
    lastHit = hit
    cursor = hit + 1
  }
  return score
}

/** Most informative line of a reply for a folder thumbnail. */
function reportSnippet(text: string): string {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0)
  // A card from before the report format was dropped keeps its most specific
  // line on top; newer replies just open with the sentence worth showing.
  const change = lines.find(line => /^改动[:：]/.test(line))
  if (change) return change.replace(/^改动[:：]\s*/, '')
  const carried = lines.find(line => /^交接[:：]/.test(line))
  if (carried) return carried.replace(/^交接[:：]\s*/, '')
  const first = lines[0] ?? ''
  return first.replace(/^#{1,6}\s*/, '').replace(/^[>*+-]\s*/, '')
}

// ---------------------------------------------------------------------------
// Handoff briefs
// ---------------------------------------------------------------------------

/** Path-like argument keys a tool call may carry. */
const HANDOFF_PATH_KEYS = ['path', 'file_path', 'filePath', 'target', 'file']
/** Directories that never belong to a workspace and only add noise to a brief. */
const HANDOFF_NOISE_PREFIXES = [
  '/usr', '/opt', '/Applications', '/System', '/bin', '/sbin',
  '/Library', '/private', '/etc', '/var', '/dev', '/tmp',
]

/** Whether a path is machine or dependency noise rather than workspace content. */
function isNoisePath(value: string): boolean {
  for (const prefix of HANDOFF_NOISE_PREFIXES) {
    if (value === prefix || value.startsWith(`${prefix}/`)) return true
  }
  return /(^|\/)(node_modules|\.git)(\/|$)/.test(value)
}

/** Cut text to a character budget, marking the cut so the reader knows it is partial. */
function clipText(value: string, budget: number): string {
  const text = value.trim()
  if (text.length <= budget) return text
  return `${text.slice(0, Math.max(0, budget - 1)).trimEnd()}…`
}

/**
 * Text parts of one `user/message` or `assistant/message` event.
 *
 * `user/message` carries the message inline in `data`; every other message
 * event wraps it in `data.message`. Reading only one of the two shapes makes a
 * brief silently lose exactly the half it needs.
 */
function messageTextOf(event: any): string {
  const message = event?.type === 'user/message' ? event?.data : event?.data?.message
  const content = message?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((part: any) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('\n')
    .trim()
}

/**
 * Strip the wrappers older board versions put around a user message.
 *
 * A Session started before briefs replaced the fixed report is still a valid
 * handoff source, but carrying our old labels and the report format forward
 * would teach the next Session a contract nobody wants any more.
 */
function stripDispatchEnvelope(text: string): string {
  let body = text
  const formatAt = body.search(/完成后请在最后一条消息按以下格式汇报[：:]/)
  if (formatAt >= 0) body = body.slice(0, formatAt)
  const carriedAt = body.indexOf('【上一会话交接】')
  if (carriedAt >= 0) {
    const taskAt = body.indexOf('任务：', carriedAt)
    body = taskAt >= 0
      ? `${body.slice(0, carriedAt)}${body.slice(taskAt + '任务：'.length)}`
      : body.slice(0, carriedAt)
  }
  body = body
    .replace(/【调度台(?:派单|追问)】/g, '')
    .replace(/^工作区：.*$/gm, '')
    .replace(/^任务：\s*$/gm, '')
    .replace(/^请继续当前任务.*$/gm, '')
  return body.replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Files one Session touched, newest first, rebased onto its workspace root.
 *
 * Only tool-call arguments are read: they carry what the agent asked a tool to
 * work on, which is the part a next Session needs. Tool output is ignored so a
 * search result never turns into a reference.
 * @param events - the Session's events, oldest first.
 * @param root - workspace root the paths are made relative to; empty keeps them as recorded.
 * @returns at most {@link HANDOFF_FILE_COUNT} distinct paths.
 */
function handoffFiles(events: any[], root: string): string[] {
  const seen = new Set<string>()
  const ordered: string[] = []
  const base = root.replace(/\/+$/, '')
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event?.type !== 'tool/call') continue
    let args: any
    try {
      args = JSON.parse(typeof event.data?.arguments === 'string' ? event.data.arguments : '{}')
    } catch {
      continue
    }
    for (const key of HANDOFF_PATH_KEYS) {
      const value = args?.[key]
      if (typeof value !== 'string' || value.length === 0) continue
      if (!value.includes('/') || /^[a-z][a-z0-9+.-]*:\/\//i.test(value) || isNoisePath(value)) continue
      const shown = base.length > 0 && value.startsWith(`${base}/`) ? value.slice(base.length + 1) : value
      if (seen.has(shown)) continue
      seen.add(shown)
      ordered.push(shown)
      if (ordered.length >= HANDOFF_FILE_COUNT) return ordered
    }
  }
  return ordered
}

/**
 * Build one handoff brief from a Session's own log.
 *
 * The brief states facts only — what was asked, what was said last, which files
 * were touched — inside explicit begin and end markers, and ends with the line
 * that introduces the new task. It deliberately does not summarise decisions or
 * next steps: a mechanical extractor that guessed at them would be inventing,
 * and the reader can read further in the source Session if it needs to.
 * @param input - source Session identity, its labels, the events already read, and the budget.
 * @returns the brief text, or an empty string when the Session holds nothing to carry.
 */
function buildHandoffBrief(input: {
  sessionId: string
  title: string
  workspaceTitle: string
  /** Pre-formatted activity stamp, e.g. "12 分钟前". */
  when: string
  events: any[]
  workspacePath: string
  budget: number
  /** Whether the read stopped before the Session's first event. */
  partial: boolean
}): string {
  const goals: string[] = []
  const asks: string[] = []
  const progress: string[] = []
  for (const event of input.events) {
    if (event?.type === 'user/message') {
      const text = stripDispatchEnvelope(messageTextOf(event))
      if (text.length === 0) continue
      if (goals.length === 0) {
        goals.push(text)
        continue
      }
      if (asks[asks.length - 1] === text) continue
      asks.push(text)
      continue
    }
    if (event?.type === 'assistant/message') {
      const text = messageTextOf(event)
      if (text.length > 0) progress.push(text)
    }
  }
  const recentAsks = asks.slice(-HANDOFF_ASK_COUNT)
  const recentProgress = progress.slice(-2)
  const files = handoffFiles(input.events, input.workspacePath)
  if (goals.length === 0 && recentAsks.length === 0 && recentProgress.length === 0 && files.length === 0) return ''

  const budget = Math.max(500, input.budget)
  const goalCap = Math.max(120, Math.floor(budget * 0.25))
  const asksCap = Math.max(80, Math.floor(budget * 0.2))
  const progressCap = Math.max(200, Math.floor(budget * 0.45))
  const askCap = recentAsks.length > 0
    ? Math.max(60, Math.min(HANDOFF_ASK_CHARS, Math.floor(asksCap / recentAsks.length)))
    : HANDOFF_ASK_CHARS
  const progressEachCap = recentProgress.length > 0
    ? Math.max(120, Math.floor(progressCap / recentProgress.length))
    : progressCap

  const lines: string[] = [
    `【交接开始｜来自会话「${input.title}」】`,
    '以下是从上一轮工作带过来的背景，不是本次要做的事。',
    '',
    `来源：${input.workspaceTitle} · ${input.when} · sessionId=${input.sessionId}`,
  ]
  if (goals.length > 0) lines.push(`目标：${clipText(goals[0], goalCap)}`)
  if (recentAsks.length > 0) {
    lines.push('后续要求：')
    for (const ask of recentAsks) lines.push(`- ${clipText(ask, askCap)}`)
  }
  if (recentProgress.length > 0) {
    lines.push('最近进展：')
    recentProgress.forEach((text, index) => {
      if (index > 0) lines.push('')
      lines.push(clipText(text, progressEachCap))
    })
  }
  if (files.length > 0) {
    lines.push('动过的文件：')
    for (const file of files) lines.push(`- ${clipText(file, HANDOFF_FILE_CHARS)}`)
  }
  if (input.partial) lines.push('（这个会话更长，交接只覆盖最近一段）')
  lines.push('【交接结束｜以下是本次任务】')
  return lines.join('\n')
}

/** Label of a workspace card: its title, else the last path segment. */
function workspaceLabel(workspace: WorkspaceRow): string {
  if (workspace.title.trim().length > 0) return workspace.title
  const parts = workspace.path.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? workspace.path
}

/** One-character avatar of a workspace card. */
function workspaceInitial(label: string): string {
  const trimmed = label.trim()
  return trimmed.length > 0 ? trimmed.slice(0, 1).toUpperCase() : '·'
}

/**
 * Whether a task card matches the task search: its short fields are matched
 * as a subsequence, every turn's prompt as a plain substring.
 *
 * Subsequence matching over a whole prompt would make every card match every
 * two-letter query just by having enough text, so prompts stay literal.
 * @param thread - ledger entry to test.
 * @param query - trimmed search box text.
 * @returns true when the card should stay visible.
 */
function threadMatches(thread: Thread, query: string): boolean {
  if (query.length === 0) return true
  const short = `${thread.title} ${thread.workspaceTitle} ${thread.sessionTitle ?? ''}`
  if (fuzzyScore(short, query) >= 0) return true
  const needle = query.toLowerCase()
  return thread.turns.some(turn => turn.task.toLowerCase().includes(needle))
}

/** The turn a card is showing and acting on: its last one. */
function currentTurn(thread: Thread): Turn | undefined {
  return thread.turns[thread.turns.length - 1]
}

/** The turn a card presents: its last one that already left the Host queue. */
function shownTurn(thread: Thread): Turn | undefined {
  for (let index = thread.turns.length - 1; index >= 0; index -= 1) {
    const turn = thread.turns[index]
    if (turn !== undefined && turn.status !== 'queued') return turn
  }
  return undefined
}

/** Whether a turn is running or waiting on the user right now. */
function turnLive(turn: Turn): boolean {
  return turn.status === 'running' || turn.status === 'needs-input'
}

/**
 * Whether a queued turn is the one the Host starts next.
 *
 * A prompt handed to an idle Session has no queue to wait in, but its own
 * `user/message` arrives a beat after the prompt call, so the ledger calls it
 * queued while the card already knows it is the next thing to run. Admission
 * stamps exactly that case onto `startedAt`; a prompt admitted into a busy
 * Session has no stamp and stays a queue row. Presenting the stamp-less flash as
 * a queue would make every 「继续」 look like it queued behind work the user
 * never started, and presenting a real queue behind another client as running
 * would hide where it actually waits.
 * @param thread - card that holds the turn.
 * @param turn - queued turn to classify.
 * @returns whether the card presents this turn as running.
 */
function turnStarting(thread: Thread, turn: Turn): boolean {
  if (turn.status !== 'queued' || turn.startedAt === undefined) return false
  if (thread.turns.some(candidate => candidate !== turn && turnLive(candidate))) return false
  return thread.turns.find(candidate => candidate.status === 'queued') === turn
}

/** Whether a turn left the Host queue: it runs, ran, or is the next to run. */
function turnLeftQueue(thread: Thread, turn: Turn): boolean {
  return turn.status !== 'queued' || turnStarting(thread, turn)
}

/**
 * Turns still waiting in the Host inbox.
 *
 * The queue only lists work that waits behind a turn already running, finished,
 * or about to start, because that is what the row means to the person reading
 * it; the turn the Host starts next is a turn of the card, not a queue row. A
 * card whose every turn still waits shows them on the card itself.
 * @param thread - card whose turns to partition.
 * @returns queued turns, oldest first.
 */
function queuedTurns(thread: Thread): Turn[] {
  if (!thread.turns.some(turn => turnLeftQueue(thread, turn))) return []
  return thread.turns.filter(turn => !turnLeftQueue(thread, turn))
}

/** Turns that already left the Host queue, in the order they were dispatched. */
function startedTurns(thread: Thread): Turn[] {
  const started = thread.turns.filter(turn => turnLeftQueue(thread, turn))
  return started.length === 0 ? thread.turns.slice() : started
}

/** Card order: the live turn first, then the newest turn first. */
function orderTurns(turns: readonly Turn[]): Turn[] {
  return turns.slice().sort((left, right) => Number(turnLive(right)) - Number(turnLive(left))
    || right.createdAt - left.createdAt)
}

/** Status a turn presents: the queued turn the Host starts next counts as running. */
function turnShown(thread: Thread, turn: Turn): Status {
  return turnStarting(thread, turn) ? 'running' : turn.status
}

/**
 * Status a card presents.
 *
 * A card can hold a running turn and a queued one at the same time, so the
 * state that needs attention wins: a pending question, then a running turn,
 * then the queue, and only then the turn the card is showing.
 */
function threadStatus(thread: Thread): Status {
  const turns = thread.turns
  if (turns.some(turn => turn.status === 'needs-input')) return 'needs-input'
  if (turns.some(turn => turn.status === 'running')) return 'running'
  if (turns.some(turn => turnStarting(thread, turn))) return 'running'
  if (turns.some(turn => turn.status === 'queued')) return 'queued'
  // The card's own turn failed, but that Session kept working past it: the work
  // is still in flight, so reporting the failure as final would say it stopped.
  if (turns.some(turn => turn.sessionContinues !== undefined)) return 'running'
  return currentTurn(thread)?.status ?? 'done'
}

/** The turn that is running or waiting on the user, when the card has one. */
function liveTurn(thread: Thread): Turn | undefined {
  return thread.turns.find(turn => turn.status === 'running' || turn.status === 'needs-input')
}

/** Whether a turn has not reached a terminal state yet. */
function turnActive(turn: Turn): boolean {
  return turn.status === 'queued' || turn.status === 'running' || turn.status === 'needs-input'
}

/** Whether any turn of a card is still queued, running, or waiting on the user. */
function hasActiveTurn(thread: Thread): boolean {
  return thread.turns.some(turnActive)
}

/** Whether any turn of a card still waits in the Host inbox. */
function hasQueuedTurn(thread: Thread): boolean {
  return thread.turns.some(turn => turn.status === 'queued')
}

/**
 * Close a stored turn that no Session event can be matched to.
 *
 * Attribution needs either the prompt identity (`requestId`) or the agent turn
 * number; a turn with neither can never be closed by the event stream, so the
 * card reports it once instead of counting elapsed time forever.
 * @param turn - stored turn carried over from a record the stream cannot identify.
 */
function closeUnattributedTurn(turn: Turn): void {
  if (!turnActive(turn)) return
  turn.status = 'failed'
  turn.error = TURN_UNATTRIBUTED
  turn.endedAt ??= Date.now()
}

/**
 * Whether this turn's prompt actually reached its Session.
 *
 * The event stream stamps `promptSeq` when it sees the turn's own `user/message`
 * and `agentTurn` from its `turn/start`; a turn that ran, waited, finished, or
 * was stopped can only have done so from inside the Session. A failed turn with
 * neither stamp usually died in the prompt call itself, so its ask never landed.
 * @param turn - stored turn to classify.
 * @returns true when the Session already holds this ask.
 */
function turnLanded(turn: Turn): boolean {
  if (turn.promptSeq !== undefined || turn.agentTurn !== undefined) return true
  return turn.status === 'running' || turn.status === 'needs-input'
    || turn.status === 'done' || turn.status === 'stopped'
}

/**
 * Prompt of a retry's continuation turn.
 *
 * The original ask is already in the transcript, so this names only the
 * remaining work; the recorded error, when the Host gave one, tells the model
 * why the previous attempt stopped instead of leaving it to guess.
 * @param turn - failed or stopped turn being continued.
 * @returns text for the retry turn.
 */
function resumePrompt(turn: Turn): string {
  const head = '继续上一轮没做完的部分，从停下的地方接着做；已经完成的步骤不要重做。'
  const reason = (turn.error ?? '').replace(/\s+/gu, ' ').trim()
  return reason.length === 0 ? head : `${head}上一轮中断的原因：${reason.slice(0, 160)}`
}

/** Drop the oldest finished turns beyond {@link MAX_TURNS}. */
function trimTurns(thread: Thread): void {
  while (thread.turns.length > MAX_TURNS) {
    const index = thread.turns.findIndex(turn => !turnActive(turn))
    if (index < 0) return
    thread.turns.splice(index, 1)
    thread.turnsTrimmed = (thread.turnsTrimmed ?? 0) + 1
  }
}

/** One ledger row as the Host stores it. */
interface LedgerRow {
  /** Change-detection key: the row's serialized length plus two hashes. */
  signature: string
  table: 'threads' | 'turns'
  key: string
  value: any
}

/**
 * Change-detection signature of one record.
 *
 * Length plus two independent 32-bit hashes: two records would have to collide
 * on all three to be treated as unchanged.
 * @param value - JSON-serializable record.
 * @returns the signature string.
 */
function recordSignature(value: unknown): string {
  const text = JSON.stringify(value)
  let first = 0x811c9dc5
  let second = 0x9e3779b9
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    first = Math.imul(first ^ code, 0x01000193)
    second = Math.imul(second ^ (code + index), 0x85ebca6b)
  }
  return `${text.length}:${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`
}

/**
 * Split the in-memory ledger into Host rows.
 *
 * A card keeps everything except its turns; each turn becomes its own row with
 * the owning card and its position, so a streaming answer rewrites one small
 * row instead of the whole ledger.
 * @param threads - cards in feed order.
 * @returns thread rows and turn rows.
 */
function ledgerRows(threads: readonly Thread[]): { threads: any[]; turns: any[] } {
  const threadRows: any[] = []
  const turnRows: any[] = []
  for (const thread of threads) {
    const { turns, ...rest } = thread
    threadRows.push(rest)
    turns.forEach((turn, order) => turnRows.push({ ...turn, threadId: thread.id, order }))
  }
  return { threads: threadRows, turns: turnRows }
}

/**
 * Signatures of every row, keyed by `<table>:<key>`.
 * @param rows - output of {@link ledgerRows}.
 * @returns row key to signature and address.
 */
function signaturesOf(rows: { threads: any[]; turns: any[] }): Map<string, LedgerRow> {
  const map = new Map<string, LedgerRow>()
  for (const value of rows.threads) {
    map.set(`threads:${value.id}`, { signature: recordSignature(value), table: 'threads', key: value.id, value })
  }
  for (const value of rows.turns) {
    const key = `${value.threadId}_${value.id}`
    map.set(`turns:${key}`, { signature: recordSignature(value), table: 'turns', key, value })
  }
  return map
}

/**
 * Split a row key back into its table and record key.
 * @param rowKey - `<table>:<key>`.
 * @returns the pair, or null for an unrecognized prefix.
 */
function splitSignature(rowKey: string): ['threads' | 'turns', string] | null {
  const index = rowKey.indexOf(':')
  if (index < 0) return null
  const table = rowKey.slice(0, index)
  const key = rowKey.slice(index + 1)
  return table === 'threads' || table === 'turns' ? [table, key] : null
}

/** Attachment summary from a stored record, or undefined when it is unusable. */
function normalizeAttachment(raw: any): AttachmentSummary | null {
  if (!raw || typeof raw !== 'object') return null
  if (raw.kind !== 'image' && raw.kind !== 'file') return null
  if (typeof raw.name !== 'string' || typeof raw.bytes !== 'number') return null
  return {
    kind: raw.kind,
    name: raw.name,
    bytes: raw.bytes,
    ...(typeof raw.thumb === 'string' ? { thumb: raw.thumb } : {}),
  }
}

/** One stored turn, or undefined when the record is not a turn. */
/**
 * One stored changed-file list, dropping any record a hand edit broke.
 * @param raw - stored `changes` value.
 * @returns the normalized list, or undefined when it carries no file.
 */
function normalizeTurnChanges(raw: any): TurnChanges | undefined {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.files)) return undefined
  if (typeof raw.seq !== 'number' || typeof raw.turn !== 'number') return undefined
  const files: TurnChangeFile[] = []
  for (const item of raw.files) {
    if (!item || typeof item.path !== 'string' || typeof item.display !== 'string') continue
    files.push({
      path: item.path,
      display: item.display,
      added: typeof item.added === 'number' ? item.added : 0,
      deleted: typeof item.deleted === 'number' ? item.deleted : 0,
      ...(item.binary === true ? { binary: true as const } : {}),
      ...(item.oversized === true ? { oversized: true as const } : {}),
    })
  }
  if (files.length === 0) return undefined
  return {
    seq: raw.seq,
    turn: raw.turn,
    files,
    total: typeof raw.total === 'number' ? raw.total : files.length,
    added: typeof raw.added === 'number' ? raw.added : files.reduce((sum, file) => sum + file.added, 0),
    deleted: typeof raw.deleted === 'number' ? raw.deleted : files.reduce((sum, file) => sum + file.deleted, 0),
  }
}

/**
 * Stored file-viewer geometry, dropping values a hand edit broke.
 * @param raw - stored `ui.viewer` object.
 * @returns the readable fields; unknown ones are dropped.
 */
function normalizeViewerPrefs(raw: any): ViewerPrefs {
  const prefs: ViewerPrefs = {}
  if (typeof raw.width === 'number' && Number.isFinite(raw.width)) prefs.width = raw.width
  if (typeof raw.height === 'number' && Number.isFinite(raw.height)) prefs.height = raw.height
  if (typeof raw.listWidth === 'number' && Number.isFinite(raw.listWidth)) prefs.listWidth = raw.listWidth
  return prefs
}

function normalizeTurn(raw: any, index: number): Turn | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  if (typeof raw.task !== 'string' || typeof raw.status !== 'string') return undefined
  const status: Status = raw.status === 'queued' || raw.status === 'running' || raw.status === 'needs-input'
    || raw.status === 'done' || raw.status === 'failed' || raw.status === 'stopped'
    ? raw.status
    : 'done'
  const attachments: AttachmentSummary[] = []
  if (Array.isArray(raw.attachments)) {
    for (const item of raw.attachments) {
      const attachment = normalizeAttachment(item)
      if (attachment) attachments.push(attachment)
    }
  }
  const steers = normalizeSteers(raw.steers)
  const answered = status !== 'queued' && status !== 'running' && status !== 'needs-input'
  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : `turn-${index + 1}`,
    task: raw.task,
    status,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    ...(attachments.length > 0 ? { attachments } : {}),
    ...(typeof raw.startedAt === 'number' ? { startedAt: raw.startedAt } : {}),
    ...(typeof raw.endedAt === 'number' ? { endedAt: raw.endedAt } : {}),
    // A turn that has not answered yet cannot hold an answer: a stored report on
    // it could only be a mid-step narration, so loading drops it and the event
    // stream refills the answer the turn actually produces.
    ...(typeof raw.report === 'string' && answered ? { report: raw.report } : {}),
    ...(typeof raw.error === 'string' ? { error: raw.error } : {}),
    ...(typeof raw.requestId === 'string' ? { requestId: raw.requestId } : {}),
    ...(typeof raw.agentTurn === 'number' ? { agentTurn: raw.agentTurn } : {}),
    ...(typeof raw.promptSeq === 'number' ? { promptSeq: raw.promptSeq } : {}),
    ...(raw.changes === undefined ? {} : { changes: normalizeTurnChanges(raw.changes) }),
    ...(typeof raw.endReason === 'string' ? { endReason: raw.endReason } : {}),
    ...(raw.steering === true ? { steering: true } : {}),
    ...(raw.steerAtTurn === null || typeof raw.steerAtTurn === 'number' ? { steerAtTurn: raw.steerAtTurn } : {}),
    ...(steers === undefined ? {} : { steers }),
    // Re-derived from the Session's own running state on load; the stored value
    // only keeps the clock honest across a reload.
    ...(typeof raw.sessionContinues?.since === 'number' ? { sessionContinues: { since: raw.sessionContinues.since } } : {}),
  }
}

/** Stored steer lines of one turn, dropping anything a hand edit broke. */
function normalizeSteers(raw: any): SteeringLine[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const lines: SteeringLine[] = []
  for (const item of raw) {
    if (!item || typeof item.text !== 'string' || item.text.length === 0) continue
    lines.push({ text: item.text, at: typeof item.at === 'number' ? item.at : 0 })
  }
  return lines.length > 0 ? lines : undefined
}

/**
 * One stored card, migrated to the turn model.
 *
 * A pre-v4 record kept one prompt and one reply on the card itself; that
 * becomes turn 1, so upgrading never drops what the user already dispatched.
 * @param raw - stored card.
 * @returns the normalized card, or undefined when it cannot be read.
 */
function normalizeThread(raw: any): Thread | undefined {
  if (!raw || typeof raw.id !== 'string' || typeof raw.workspaceId !== 'string') return undefined
  const turns: Turn[] = []
  if (Array.isArray(raw.turns)) {
    for (const [index, item] of raw.turns.entries()) {
      const turn = normalizeTurn(item, index)
      if (turn) turns.push(turn)
    }
  }
  if (turns.length === 0 && typeof raw.task === 'string' && typeof raw.status === 'string') {
    const legacy = normalizeTurn({
      id: `${raw.id}:1`,
      task: raw.task,
      status: raw.status,
      createdAt: raw.createdAt,
      startedAt: raw.startedAt,
      endedAt: raw.endedAt,
      report: raw.report,
      error: raw.error,
      attachments: raw.attachments,
    }, 0)
    if (legacy) {
      // The old card closed its turn from an in-memory watcher that died with
      // that page, and it carried no request id: no Session event can be
      // matched to this turn, so leaving it active would spin forever.
      closeUnattributedTurn(legacy)
      turns.push(legacy)
    }
  }
  if (turns.length === 0) return undefined
  const last = turns[turns.length - 1] as Turn
  const first = turns[0] as Turn
  const sessionId = typeof raw.sessionId === 'string' && raw.sessionId.length > 0 ? raw.sessionId : undefined
  const sessionTitle = typeof raw.sessionTitle === 'string' && raw.sessionTitle.length > 0 ? raw.sessionTitle : undefined
  return {
    id: raw.id,
    workspaceId: raw.workspaceId,
    workspaceTitle: typeof raw.workspaceTitle === 'string' ? raw.workspaceTitle : '',
    title: typeof raw.title === 'string' && raw.title.length > 0 ? raw.title : firstLine(first.task, 72),
    mode: raw.mode === 'continue' || raw.mode === 'fork' ? raw.mode : 'new',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : first.createdAt,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : last.createdAt,
    turns,
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(sessionTitle === undefined ? {} : { sessionTitle }),
    ...(raw.filed === true ? { filed: true } : {}),
    ...(typeof raw.filedAt === 'number' ? { filedAt: raw.filedAt } : {}),
    ...(typeof raw.agentPreset === 'string' && raw.agentPreset.length > 0 ? { agentPreset: raw.agentPreset } : {}),
    ...(typeof raw.turnsTrimmed === 'number' && raw.turnsTrimmed > 0 ? { turnsTrimmed: raw.turnsTrimmed } : {}),
    ...(typeof raw.pendingKey === 'string' && raw.pendingKey.length > 0 ? { pendingKey: raw.pendingKey } : {}),
  }
}

/**
 * Downscale one image to a small JPEG data URL for the hover preview.
 *
 * The ledger must not grow by the full screenshot: a 480px JPEG stays in the
 * tens of kilobytes, which is what makes keeping it in localStorage viable.
 * @param file - image the user attached.
 * @returns the data URL, or undefined when the browser cannot decode it.
 */
async function makeThumbnail(file: File): Promise<string | undefined> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 480 / Math.max(1, bitmap.width))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) return undefined
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    return canvas.toDataURL('image/jpeg', 0.66)
  } catch {
    return undefined
  }
}

// ---------------------------------------------------------------------------
// Board engine
// ---------------------------------------------------------------------------

/**
 * Normalize one Host `roots` map into entries the panel can render.
 * @param raw - decoded `roots` object from the Host, or anything else.
 * @returns attached directories per main path; unreadable entries are dropped.
 */
function normalizeWorkspaceRoots(raw: unknown): Record<string, WorkspaceRoot[]> {
  const out: Record<string, WorkspaceRoot[]> = {}
  if (raw === null || typeof raw !== 'object') return out
  for (const [path, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const rows: WorkspaceRoot[] = []
    for (const entry of list) {
      const value = entry as { path?: unknown; mode?: unknown }
      if (typeof value?.path !== 'string' || value.path.length === 0) continue
      rows.push({ path: value.path, mode: value.mode === 'ro' ? 'ro' : 'rw' })
    }
    if (rows.length > 0) out[path] = rows
  }
  return out
}

/** Outcome of one workspace registry action, already localized for its dialog. */
type WorkspaceActionResult =
  | { ok: true; workspaceId?: string; path?: string; created?: boolean }
  | { ok: false; code: string; message: string; workspaceId?: string; workspacePath?: string }

class Board {
  readonly ctx: any
  private readonly listeners = new Set<() => void>()
  /** Open event stream of each card that has work in flight. */
  private readonly watches = new Map<string, { cancelled: boolean; abort: AbortController }>()
  /** Queue probes of cards whose prompts still wait in the Host inbox. */
  private readonly queuePolls = new Map<string, any>()
  private readonly inputPolls = new Map<string, any>()
  /** Turns that were already in flight when the panel mounted, keyed by `threadId:turnId`. */
  private readonly bootActiveTurns = new Set<string>()
  /** Turns whose boot-time log scan is still running. */
  private readonly recoveringTurns = new Set<string>()
  /** Idle-settlement timers of boot-time turns, per card. */
  private readonly idleTimers = new Map<string, number>()
  /** Last todo list written per card, for the update row's change counts. */
  private readonly todoLists = new Map<string, Array<{ content: string; status: string }>>()
  /** Card turn the latest owned `user/message` opened, per card; null when a foreign prompt did. */
  private readonly activeTurn = new Map<string, string | null>()
  /** Latest prompt position another client sent into the card's Session, per card. */
  private readonly foreignPrompt = new Map<string, number>()
  /** Latest `turn/start` number seen per card, used to label its turns. */
  private readonly agentTurns = new Map<string, number>()
  /** Live process rows of running turns, keyed by `threadId:turnId`; never persisted. */
  private readonly processes = new Map<string, TurnProcess>()
  /** Text blocks of active turns by log sequence, folded into the answer at the end. */
  private readonly answerText = new Map<string, Map<number, string>>()
  /** Bumped on every live-process change so `emit` repaints the feed. */
  private liveRev = 0
  /** Answer fold state per turn, kept while the panel is closed; not persisted. */
  private readonly replyOpen = new Map<string, boolean>()
  /** Whether each card shows every turn, kept while the panel is closed. */
  private readonly allTurnsOpen = new Map<string, boolean>()
  /** When the board panel left the screen; a turn finished after it opens on return. */
  private awaySince: number | null = null
  private snapshot: Snapshot = {
    threads: [],
    unread: 0,
    error: null,
    ready: false,
    toast: null,
    roots: {},
    rootsSupported: false,
    todos: [],
    todoRuns: [],
    todoSchedules: [],
    todoAutoAvailable: false,
    todoStorage: 'idle',
    taskFilterNonce: 0,
  }
  private threads: Thread[] = []
  /** Attached directories per workspace main path; Host-owned and reloadable. */
  private roots: Record<string, WorkspaceRoot[]> = {}
  /** Whether the Host reported per-Session grants; hides the directory controls when false. */
  private rootsSupported = false
  /** Durable todos and their runs, read from the Host while the panel is visible. */
  private todos: Todo[] = []
  private todoRuns: TodoRun[] = []
  private todoSchedules: TodoSchedule[] = []
  private todoAutoAvailable = false
  private todoStorage: TodoStorageState = 'idle'
  private todoError: string | null = null
  /** Bumped on every todo-state change so the snapshot subscriber repaints. */
  private todoRev = 0
  /** Latest todo snapshot request; an older reply never overwrites a newer one. */
  private todoRequestSeq = 0
  private todoReconcileTimer: number | null = null
  private todoReconciling = false
  private todoReconcilePending = false
  /** Back-off while a run patch write fails, so the loop cannot spin. */
  private todoReconcileBlockedUntil = 0
  private settings: Settings = { ...DEFAULT_SETTINGS }
  private ui: BoardUi = { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, workspaceFilterIds: [], feedLayout: 'list', view: 'dispatch' }
  /** Bumped whenever a dispatch resets the view's search/status filter. */
  private taskFilterNonce = 0
  /** Unsent input per composer; in-memory, so a panel switch keeps it. */
  private readonly drafts = new Map<string, DraftState>()
  private unread = 0
  private lastError: string | null = null
  private errorTimer: any = null
  private toast: { id: number; text: string } | null = null
  private toastTimer: any = null
  private returnSessionId: string | undefined = undefined
  private saveTimer: any = null
  private lastSignature = ''
  /** Where the ledger lives right now: the Host, the legacy read, or nowhere. */
  private storageMode: 'pending' | 'host' | 'offline' = 'pending'
  /** Persistent notice shown while the durable ledger is unavailable. */
  private storageNotice: string | null = null
  /** Why the last ledger connection failed; shown inside the notice. */
  private ledgerFailure: string | null = null
  /** Revision of the last acknowledged Host write, for conflict detection. */
  private ledgerRev = 0
  /** Signature of every row the Host acknowledged, keyed by `<table>:<key>`. */
  private persisted = new Map<string, string>()
  /** Signature of the acknowledged settings/UI document. */
  private persistedGlobal = ''
  /** Serializes ledger writes so two batches never race on the revision. */
  private writeChain: Promise<void> = Promise.resolve()
  /** A change that arrived before the Host connection finished. */
  private bootingWrites = false
  private pendingUnsubscribe: (() => void) | undefined = undefined
  /** Loaded dispatch pickers; null when the deployment offers none. */
  private models: ModelChoice[] | null = null
  /** Deployment default used by Sessions that never selected a model. */
  private modelDefault: ModelSelectionValue | null = null
  private permissions: PermissionChoice[] | null = null
  /** Preset new Sessions start with; empty when the catalog did not name one. */
  private permissionDefault = ''
  private agents: AgentChoice[] | null = null
  private modelsLoaded = false
  /** Supersedes an earlier model-catalog read when a newer one starts. */
  private modelCatalogSeq = 0
  /** Bumped on every catalog read so a same-shaped list still repaints. */
  private modelCatalogRev = 0
  private permissionsLoaded = false
  private agentsLoaded = false
  /** Scope carrying `remote.commands` / `remote.permissionPresets`, when composed. */
  private controlCtx: any = null
  /** Scope carrying `remote.agentPresets`, when this shell mounts the domain. */
  private agentCtx: any = null
  /** Scope carrying `remote.fileReferences` / `remote.commands` / `remote.skills`. */
  private inputCtx: any = null
  /** Card the panel should scroll to after the last action, with a fresh nonce. */
  private focus: FocusTarget | null = null
  private focusNonce = 0
  /** Nonce the panel folds every card's reply on; see `collapseReplies`. */
  private replyFold = 0

  /** What the last zone-wide fold asked for; the header's control mirrors it. */
  private repliesFolded = false
  /** Blank Session per workspace used for candidate queries and then the dispatch. */
  private readonly draftSessions = new Map<string, string>()
  private readonly draftCreating = new Map<string, Promise<string | null>>()
  private disposed = false
  panelOpen = false

  constructor(ctx: any) {
    this.ctx = ctx
    this.loadLegacy()
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  readonly getSnapshot = (): Snapshot => this.snapshot

  getSettings(): Settings {
    return this.settings
  }

  getUi(): BoardUi {
    return this.ui
  }

  /**
   * Panel-localized text for ledger notices.
   * @param key - dictionary key.
   * @returns the localized string, or the key when the locale is unavailable.
   */
  private t(key: string): string {
    try {
      return this.ctx.locale.bind(NS)(key)
    } catch {
      return key
    }
  }

  /** Collapse or expand the workspace cards; the choice survives a reload. */
  setWorkspaceCollapsed(collapsed: boolean): void {
    if (this.ui.workspaceCollapsed === collapsed) return
    this.ui = { ...this.ui, workspaceCollapsed: collapsed }
    this.emit()
    this.save()
  }

  /**
   * Choose how the task feed lays its cards out; the choice survives a reload.
   * @param layout - full cards in one column, or a grid of small ones.
   */
  setFeedLayout(layout: FeedLayout): void {
    if (this.ui.feedLayout === layout) return
    this.ui = { ...this.ui, feedLayout: layout }
    this.emit()
    this.save()
  }

  /**
   * Move one card to a new slot in the feed.
   *
   * Dragging is a deliberate order the user keeps: only the moved card and the
   * slot it lands in travel, every other card keeps its place. Filed cards keep
   * their own order in the folder strip.
   * @param dragId - card being moved.
   * @param targetId - card it was dropped on.
   * @param after - whether it landed below/right of the target instead of above/left.
   */
  reorderFeed(dragId: string, targetId: string, after: boolean): void {
    if (dragId === targetId) return
    const moving = this.threads.find(thread => thread.id === dragId)
    if (moving === undefined) return
    if (!this.threads.some(thread => thread.id === targetId)) return
    const rest = this.threads.filter(thread => thread.id !== dragId)
    const index = rest.findIndex(thread => thread.id === targetId)
    if (index < 0) return
    rest.splice(after ? index + 1 : index, 0, moving)
    this.threads = rest
    this.emit()
    this.save()
  }

  /** Collapse or expand the filed folder strip; the choice survives a reload. */
  setFiledCollapsed(collapsed: boolean): void {
    if (this.ui.filedCollapsed === collapsed) return
    this.ui = { ...this.ui, filedCollapsed: collapsed }
    this.emit()
    this.save()
  }

  /**
   * Fold or unfold the reply body of every card at once.
   *
   * Each card owns whether its answers are open, so the request travels as a
   * nonce: every card applies a state it has not seen, and a later dispatch
   * still folds only the cards around the one the user just acted on. The
   * requested state is kept so the header's single control can offer the
   * opposite action next.
   * @param folded - whether every reply body should close.
   */
  foldReplies(folded: boolean): void {
    this.repliesFolded = folded
    this.replyFold += 1
    // Record it for every turn, not only the mounted ones: a card the user
    // expands later must still obey the fold that was in force when it closed.
    for (const thread of this.threads) {
      for (const turn of thread.turns) this.replyOpen.set(this.liveKey(thread, turn), folded)
    }
    this.emit()
  }

  /**
   * Adopt the Session's own title for one card.
   *
   * The Session writes its title after the first prompt and rewrites it on a
   * rename; the card keeps following the latest one, so its head, the search
   * index, and the Session view never name the same work differently.
   * @param thread - card whose Session carries this title.
   * @param title - non-empty durable Session title.
   */
  adoptSessionTitle(thread: Thread, title: string): void {
    if (thread.sessionTitle === title) return
    thread.sessionTitle = title
    this.emit()
    this.save()
  }

  /** Target one workspace for dispatch (card target icon, `#` or a card badge); null clears it. */
  selectWorkspace(workspaceId: string | null): void {
    if (this.ui.selectedWorkspaceId === workspaceId) return
    this.ui = { ...this.ui, selectedWorkspaceId: workspaceId }
    this.emit()
    this.save()
  }

  /**
   * Toggle one workspace in the task feed filter (the workspace card body).
   *
   * The filter is a union: adding a workspace never drops the others, and the
   * last removal leaves an empty filter that shows the pick-a-workspace hint.
   * It is independent from the dispatch target in {@link selectedWorkspaceId}.
   * @param workspaceId - workspace whose tasks to show or hide.
   */
  toggleWorkspaceFilter(workspaceId: string): void {
    const current = this.ui.workspaceFilterIds
    this.setWorkspaceFilter(current.includes(workspaceId)
      ? removeWorkspaceFilterIds(current, [workspaceId])
      : addWorkspaceFilterId(current, workspaceId))
  }

  /**
   * Replace the workspace filter with an explicit set (status blocks, 全选/清空).
   * @param ids - workspace ids the filter should hold; normalized and deduplicated.
   */
  setWorkspaceFilter(ids: readonly string[]): void {
    const next = normalizeWorkspaceFilterIds(ids)
    const current = this.ui.workspaceFilterIds
    if (next.length === current.length && next.every((id, index) => id === current[index])) return
    this.ui = { ...this.ui, workspaceFilterIds: next }
    this.emit()
    this.save()
  }

  /**
   * Drop filter ids whose workspace has been removed.
   *
   * Called when a workspace is deleted, and by the panel when the live
   * workspace list no longer knows an id, so no stale selection lingers.
   * @param validIds - workspace ids that still exist.
   */
  pruneWorkspaceFilter(validIds: readonly string[]): void {
    const valid = new Set(validIds)
    const next = this.ui.workspaceFilterIds.filter(id => valid.has(id))
    const filterChanged = next.length !== this.ui.workspaceFilterIds.length
    const order = this.ui.workspaceTagOrder
    const nextOrder = order?.filter(id => valid.has(id))
    const orderChanged = order !== undefined && nextOrder !== undefined && nextOrder.length !== order.length
    if (!filterChanged && !orderChanged) return
    const ui: BoardUi = { ...this.ui, workspaceFilterIds: next }
    if (orderChanged) {
      if (nextOrder!.length > 0) ui.workspaceTagOrder = nextOrder
      else delete ui.workspaceTagOrder
    }
    this.ui = ui
    this.emit()
    this.save()
  }

  /**
   * Remember the width the user dragged the workspace tag region to.
   *
   * The layer above also clamps the render to the title bar's actual free room;
   * this keeps the requested width (between the 200px floor and a safety
   * ceiling) so a wider window can return to it after a narrow one.
   * @param width - requested width in CSS pixels.
   */
  setWorkspaceTagWidth(width: number): void {
    const next = clampWorkspaceTagWidth(width, WORKSPACE_TAG_MAX_WIDTH)
    if (this.ui.workspaceTagWidth === next) return
    this.ui = { ...this.ui, workspaceTagWidth: next }
    this.emit()
    this.save()
  }

  /**
   * Remember a manual workspace-tag order.
   *
   * As soon as a non-empty order exists it replaces the automatic recency +
   * frequency sorting for good; null clears it and brings the default back.
   * @param ids - workspace ids in display order, or null to reset.
   */
  setWorkspaceTagOrder(ids: readonly string[] | null): void {
    const next = ids === null ? undefined : normalizeWorkspaceFilterIds(ids)
    const current = this.ui.workspaceTagOrder
    const same = next === undefined
      ? current === undefined
      : current !== undefined && current.length === next.length && current.every((id, index) => id === next[index])
    if (same) return
    const ui: BoardUi = { ...this.ui }
    if (next === undefined || next.length === 0) delete ui.workspaceTagOrder
    else ui.workspaceTagOrder = next
    this.ui = ui
    this.emit()
    this.save()
  }

  /** Drop the manual order and return to the recency + frequency default. */
  resetWorkspaceTagOrder(): void {
    this.setWorkspaceTagOrder(null)
  }

  /**
   * Show the workspace a dispatch just targeted, whatever the old filters were.
   *
   * The dispatch joins the filter union (never replacing other workspaces) and
   * a fresh nonce makes the task header drop its search and status filter, so
   * the new card cannot be hidden by a filter left over from earlier work.
   * @param workspaceId - workspace that received the dispatch.
   */
  private revealWorkspaceForDispatch(workspaceId: string): void {
    this.ui = { ...this.ui, workspaceFilterIds: addWorkspaceFilterId(this.ui.workspaceFilterIds, workspaceId) }
    this.taskFilterNonce += 1
    this.emit()
    this.save()
  }

  getThreads(): Thread[] {
    return this.threads
  }

  /** Geometry the file viewer last used, so a reopened dialog keeps it. */
  viewerPrefs(): ViewerPrefs {
    return this.ui.viewer ?? {}
  }

  /**
   * Keep the geometry the user just dragged the file viewer to.
   * @param patch - fields to merge; omitted ones keep their stored value.
   */
  setViewerPrefs(patch: ViewerPrefs): void {
    this.ui = { ...this.ui, viewer: { ...this.ui.viewer, ...patch } }
    this.save()
  }

  /**
   * The opener configured for one path.
   * @param path - file the click named.
   * @returns the kind's rule, else the default rule.
   */
  openChoice(path: string): OpenerChoice {
    const kind = fileKindOf(path)
    return this.settings.openers.kinds[kind] ?? this.settings.openers.fallback
  }

  /**
   * Set one rule.
   * @param kind - kind to override, or null for the default rule.
   * @param choice - the opener to store.
   */
  setOpener(kind: FileKind | null, choice: OpenerChoice): void {
    const openers: Openers = {
      fallback: this.settings.openers.fallback,
      kinds: { ...this.settings.openers.kinds },
    }
    // A kind keeps its own entry even when it repeats the default: deleting it
    // would silently hand the kind back to a default the user did not choose.
    if (kind === null) openers.fallback = choice
    else openers.kinds[kind] = choice
    this.updateSettings({ openers })
  }

  /**
   * Remember which file a click opened, for the settings' application probe.
   * @param sessionId - Session whose workspace resolves the path.
   * @param path - path the user just opened.
   */
  rememberOpenPath(sessionId: string, path: string): void {
    this.lastOpenByKind.set(fileKindOf(path), { path, sessionId })
  }

  /**
   * The most recently opened file of one kind.
   * @param kind - kind to look up, or null for any kind.
   * @returns its path and Session, or undefined when none was opened yet.
   */
  lastOpenOf(kind: FileKind | null): { path: string; sessionId: string } | undefined {
    if (kind === null) return this.lastOpenByKind.values().next().value
    return this.lastOpenByKind.get(kind)
  }

  /** Where reply links open, before the address is considered. */
  linkRule(): LinkTarget {
    return this.settings.openers.link
  }

  /**
   * Decide where one reply link opens.
   * @param href - the link's address.
   * @param browserAvailable - whether the in-panel browser can take it.
   * @returns the surface that should open it.
   */
  linkTarget(href: string, browserAvailable: boolean): 'browser' | 'system' {
    const rule = this.settings.openers.link
    if (rule === 'system' || !browserAvailable) return 'system'
    if (rule === 'browser') return 'browser'
    return isLocalAddress(href) ? 'browser' : 'system'
  }

  /**
   * Set where reply links open.
   * @param target - the rule to store.
   */
  setLinkRule(target: LinkTarget): void {
    this.updateSettings({ openers: { ...this.settings.openers, link: target } })
  }

  /**
   * The OS applications for one file, reusing this page's earlier answer.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - file as written.
   * @returns the handlers, or null when they cannot be read.
   */
  async applicationsFor(sessionId: string, path: string): Promise<readonly any[] | null> {
    const key = fileBaseName(path).toLowerCase()
    const cached = this.appCache.get(key)
    if (cached !== undefined) return cached
    const list = await this.probeFileApplications(sessionId, path)
    if (list !== null) this.appCache.set(key, list)
    return list
  }

  /**
   * Whether this deployment can open paths on its desktop.
   * @returns after the one per-page answer is known.
   */
  async canOpenDesktop(): Promise<boolean> {
    if (this.desktopOpen !== null) return this.desktopOpen
    try {
      const desktop = this.desktopFiles()
      const answer = desktop && typeof desktop.canOpen === 'function'
        ? await this.call(() => desktop.canOpen())
        : await this.call(() => this.ctx.remote.session.canOpenWorkspacePath())
      this.desktopOpen = answer === true
    } catch {
      this.desktopOpen = false
    }
    return this.desktopOpen
  }

  /**
   * The applications the operating system registers for one file.
   *
   * Probed per path: the list is the OS's own answer for that file type, so a
   * machine without the app simply does not list it.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - file as written by the reply or change list.
   * @returns the handlers, or null when the desktop or the query is unavailable.
   */
  async probeFileApplications(sessionId: string, path: string): Promise<readonly any[] | null> {
    if (!await this.canOpenDesktop()) return null
    try {
      const absolute = await this.absolutePathOf(sessionId, path)
      const desktop = this.desktopFiles()
      const list = desktop && typeof desktop.applications === 'function'
        ? await this.call(() => desktop.applications({ path: absolute }))
        : await this.call(() => this.ctx.remote.session.workspacePathApplications({ path: absolute }))
      return Array.isArray(list) ? list : null
    } catch {
      return null
    }
  }

  /**
   * Hand one file to the desktop, following its rule.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - file as written by the reply or change list.
   * @param choice - the rule to follow; `app` revalidates its application first.
   * @returns what the attempt did.
   */
  async openExternally(sessionId: string, path: string, choice: OpenerChoice): Promise<OpenOutcome> {
    if (!await this.canOpenDesktop()) return { kind: 'unsupported' }
    let absolute = path
    try {
      absolute = await this.absolutePathOf(sessionId, path)
    } catch {
      // The Host resolves what it can; an unresolved spelling still reaches it.
    }
    // dsh 0.3 moved open/reveal to the `desktopFiles` namespace; 0.2 keeps it on
    // the Session namespace.
    const desktop = this.desktopFiles()
    const open = (request: any): Promise<any> => this.call(() => (
      desktop && typeof desktop.open === 'function'
        ? desktop.open(request)
        : this.ctx.remote.session.openWorkspacePath(request)
    ))
    try {
      if (choice.target === 'reveal') {
        await open({ path: absolute, action: 'reveal' })
        return { kind: 'revealed' }
      }
      if (choice.target === 'app') {
        const list = await this.probeFileApplications(sessionId, path) ?? []
        const found = list.find((item: any) => item?.id === choice.appId)
          ?? list.find((item: any) => choice.appName !== undefined && item?.name === choice.appName)
        if (found === undefined) {
          await open({ path: absolute })
          return { kind: 'fallback' }
        }
        await open({ path: absolute, application: found.id })
        return { kind: 'opened' }
      }
      await open({ path: absolute })
      return { kind: 'opened' }
    } catch (error: any) {
      return { kind: 'failed', message: errorMessage(error) }
    }
  }

  /**
   * One file's absolute Host path, resolved through the workspace.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - file as written.
   * @returns the absolute path the Host reported, else the path as written.
   */
  private async absolutePathOf(sessionId: string, path: string): Promise<string> {
    const meta = await this.workspaceFileStat(sessionId, path)
    return typeof meta?.absolutePath === 'string' && meta.absolutePath.length > 0 ? meta.absolutePath : path
  }

  // -- persistence --------------------------------------------------------

  /**
   * Paint from the legacy localStorage ledger before the Host answers.
   *
   * This build never writes that key again: it is read once here for the first
   * paint and once more as the one-shot import source for the Host ledger, so a
   * failed Host connection still shows the last ledger the browser kept.
   * @returns nothing; the in-memory ledger is populated on success.
   */
  private loadLegacy(): void {
    try {
      const raw = window.localStorage.getItem(STORE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && Array.isArray(parsed.threads)) {
          const threads: Thread[] = []
          for (const item of parsed.threads) {
            const thread = normalizeThread(item)
            if (thread) threads.push(thread)
          }
          this.threads = threads.slice(0, MAX_THREADS)
        }
        this.settings = this.normalizeSettings(parsed?.settings)
        this.ui = this.normalizeUi(parsed?.ui)
      }
    } catch {
      this.threads = []
      this.settings = { ...DEFAULT_SETTINGS }
      this.ui = { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: null, workspaceFilterIds: [], feedLayout: 'list', view: 'dispatch' }
    }
    this.snapshot = {
      threads: this.threads.slice(),
      unread: 0,
      error: null,
      ready: true,
      toast: null,
      roots: this.roots,
      rootsSupported: this.rootsSupported,
      todos: [],
      todoRuns: [],
      todoSchedules: [],
      todoAutoAvailable: false,
      todoStorage: 'idle',
      taskFilterNonce: 0,
    }
  }

  /**
   * The legacy ledger as rows, or null when the browser kept none.
   *
   * Normalization runs here so the import carries exactly what the board would
   * have shown, not whatever an older serializer left behind.
   * @returns thread rows, turn rows, and the settings/UI document.
   */
  private legacyRows(): { threads: any[]; turns: any[]; global: { settings: Settings; ui: BoardUi } } | null {
    try {
      const raw = window.localStorage.getItem(STORE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      const threads: Thread[] = []
      for (const item of parsed?.threads ?? []) {
        const thread = normalizeThread(item)
        if (thread) threads.push(thread)
      }
      if (threads.length === 0) return null
      const rows = ledgerRows(threads.slice(0, MAX_THREADS))
      return {
        threads: rows.threads,
        turns: rows.turns,
        global: {
          settings: this.normalizeSettings(parsed?.settings),
          ui: this.normalizeUi(parsed?.ui),
        },
      }
    } catch {
      return null
    }
  }

  /** Absolute URL of one Host ledger route, on both the http and desktop carriers. */
  private ledgerUrl(path: string): string {
    return new URL(`${BOARD_API}/${path}`, document.baseURI).href
  }

  /**
   * Read the Host ledger snapshot.
   * @returns the snapshot, or null when the Host half is missing or unreachable.
   */
  private async fetchLedgerState(): Promise<any | null> {
    try {
      const response = await fetch(this.ledgerUrl('state'), {
        method: 'GET',
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(LEDGER_TIMEOUT_MS),
      })
      if (!response.ok) {
        this.ledgerFailure = `HTTP ${response.status}`
        return null
      }
      const body = await response.json()
      if (body?.ok !== true) {
        this.ledgerFailure = typeof body?.error === 'string' ? body.error : 'state rejected'
        return null
      }
      this.ledgerFailure = null
      return body
    } catch (error) {
      this.ledgerFailure = error instanceof Error ? error.message : String(error)
      return null
    }
  }

  /**
   * Send one ledger request.
   * @param path - route below the ledger prefix.
   * @param body - JSON body, or undefined for GET.
   * @returns the parsed reply, or null when the request failed.
   */
  private async ledgerRequest(path: string, body?: any): Promise<any | null> {
    try {
      const response = await fetch(this.ledgerUrl(path), {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(LEDGER_WRITE_TIMEOUT_MS),
      })
      const parsed = await response.json().catch(() => null)
      if (parsed === null) return { ok: false, status: response.status }
      return { ...parsed, status: response.status }
    } catch {
      return null
    }
  }

  /**
   * Connect to the Host ledger, importing the browser's legacy ledger once.
   *
   * The import is verified before it is trusted: a size mismatch keeps the
   * legacy ledger on screen instead of replacing it with a half-filled one.
   * @returns nothing; the board ends in host mode or in the visible offline mode.
   */
  private async bootLedger(): Promise<void> {
    // The desktop Host may still be releasing the previous process's database
    // handle when the first panel paints; a couple of backed-off retries turn
    // that transient lock into a normal boot instead of a permanent offline
    // notice (the notice is only dismissed by a reload).
    let state: any = null
    for (const wait of LEDGER_BOOT_RETRY_MS) {
      if (wait > 0) await new Promise(resolve => window.setTimeout(resolve, wait))
      state = await this.fetchLedgerState()
      if (state !== null) break
    }
    if (state === null) {
      this.setLedgerOffline(this.t('storageOffline'))
      return
    }
    if (state.global?.importedAt === undefined || state.global?.importedAt === null) {
      const legacy = this.legacyRows()
      if (legacy !== null) {
        const reply = await this.ledgerRequest('import', legacy)
        const reloaded = reply?.ok === true ? await this.fetchLedgerState() : null
        const counts = reloaded?.global?.importedCounts
        const expected = reply?.ok === true
          && counts?.threads === legacy.threads.length
          && counts?.turns === legacy.turns.length
          && Array.isArray(reloaded?.threads) && reloaded.threads.length === legacy.threads.length
          && Array.isArray(reloaded?.turns) && reloaded.turns.length === legacy.turns.length
        if (!expected) {
          this.setLedgerOffline(this.t('storageImportFailed'))
          return
        }
        state = reloaded
      }
    }
    this.applyLedgerState(state)
  }

  /**
   * Replace the in-memory ledger with the Host snapshot.
   * @param state - reply of the `/state` route.
   * @returns nothing.
   */
  private applyLedgerState(state: any): void {
    const grouped = new Map<string, Array<{ order: number; turn: Turn }>>()
    for (const row of state.turns ?? []) {
      const { threadId, order, ...rest } = row ?? {}
      if (typeof threadId !== 'string') continue
      const list = grouped.get(threadId) ?? []
      list.push({ order: typeof order === 'number' ? order : 0, turn: rest as Turn })
      grouped.set(threadId, list)
    }
    const threads: Thread[] = []
    const rows = [...(state.threads ?? [])]
      .sort((left: any, right: any) => (right?.updatedAt ?? 0) - (left?.updatedAt ?? 0))
    for (const row of rows) {
      const turns = (grouped.get(row?.id) ?? []).sort((left, right) => left.order - right.order).map(item => item.turn)
      const thread = normalizeThread({ ...row, turns })
      if (thread) threads.push(thread)
    }
    this.adoptLedgerThreads(threads)
    this.settings = this.normalizeSettings(state.global?.settings)
    this.ui = this.normalizeUi(state.global?.ui)
    this.ledgerRev = typeof state.global?.rev === 'number' ? state.global.rev : 0
    this.storageMode = 'host'
    this.storageNotice = null
    const snapshotRows = ledgerRows(this.threads)
    this.persisted = new Map([...signaturesOf(snapshotRows)].map(([rowKey, row]) => [rowKey, row.signature]))
    this.persistedGlobal = recordSignature({ settings: this.settings, ui: this.ui })
    this.emit()
    if (this.bootingWrites) {
      this.bootingWrites = false
      this.save()
    }
  }

  /**
   * Adopt a fresh ledger snapshot without detaching live event watchers.
   *
   * A follow stream and the boot idle guard capture the Thread and Turn
   * objects they start with. The ledger is read more than once at startup
   * (boot plus the todo-run catch-up) and again on a revision conflict; a
   * wholesale replacement here would leave the watchers folding the ending
   * into detached objects. The visible turn then stays running until the idle
   * guard gives up with the "panel reloaded and missed this ending" notice.
   * For rows this panel already knows, overwrite the existing object in place
   * and only create objects for genuinely new threads and turns.
   * @param threads - normalized snapshot threads, in snapshot order.
   */
  private adoptLedgerThreads(threads: Thread[]): void {
    const known = new Map(this.threads.map(thread => [thread.id, thread]))
    for (let index = 0; index < threads.length; index += 1) {
      const incoming = threads[index]
      const current = known.get(incoming.id)
      if (current === undefined) continue
      const knownTurns = new Map(current.turns.map(turn => [turn.id, turn]))
      for (let turnIndex = 0; turnIndex < incoming.turns.length; turnIndex += 1) {
        const incomingTurn = incoming.turns[turnIndex]
        const currentTurn = knownTurns.get(incomingTurn.id)
        if (currentTurn === undefined) continue
        Object.assign(currentTurn, incomingTurn)
        incoming.turns[turnIndex] = currentTurn
      }
      const target = current as unknown as Record<string, unknown>
      for (const key of Object.keys(target)) {
        if (!Object.prototype.hasOwnProperty.call(incoming, key)) delete target[key]
      }
      Object.assign(current, incoming)
      threads[index] = current
    }
    this.threads = threads
  }

  /** Leave the board usable but explicit about the missing durable store. */
  private setLedgerOffline(message: string): void {
    this.storageMode = 'offline'
    this.storageNotice = this.ledgerFailure === null ? message : `${message}（${this.ledgerFailure}）`
    this.emit()
  }

  /**
   * Persist the ledger.
   *
   * Writes are debounced, diffed per row against the last acknowledged write,
   * and sent to the Host ledger. Nothing is written to the browser once the
   * Host is connected; before it is, changes are held in memory and flushed
   * after the connection succeeds.
   * @returns nothing.
   */
  private save(): void {
    if (this.storageMode === 'offline') return
    if (this.storageMode !== 'host') {
      this.bootingWrites = true
      return
    }
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null
      this.writeChain = this.writeChain.then(() => this.flushLedger()).catch(() => undefined)
    }, 250)
  }

  /** Write every changed row; a failed batch leaves the signatures untouched so it retries. */
  private async flushLedger(): Promise<void> {
    if (this.storageMode !== 'host') return
    const next = signaturesOf(ledgerRows(this.threads))
    const ops: Array<{ table: string; key: string; value?: any; del?: true }> = []
    for (const [rowKey, row] of next) {
      if (this.persisted.get(rowKey) === row.signature) continue
      ops.push({ table: row.table, key: row.key, value: row.value })
    }
    for (const rowKey of this.persisted.keys()) {
      if (next.has(rowKey)) continue
      const address = splitSignature(rowKey)
      if (address === null) continue
      ops.push({ table: address[0], key: address[1], del: true })
    }
    const global = { settings: this.settings, ui: this.ui }
    const globalSignature = recordSignature(global)
    const globalChanged = globalSignature !== this.persistedGlobal
    if (ops.length === 0 && !globalChanged) return
    const acknowledged = new Map(this.persisted)
    for (let start = 0; start < Math.max(ops.length, 1); start += LEDGER_MAX_OPS) {
      const chunk = ops.slice(start, start + LEDGER_MAX_OPS)
      const reply = await this.ledgerRequest('write', {
        baseRev: this.ledgerRev,
        ops: chunk,
        ...(globalChanged && start === 0 ? { global } : {}),
      })
      if (reply === null || reply.ok !== true) {
        if (reply?.error === 'rev-conflict') {
          const state = await this.fetchLedgerState()
          if (state !== null) {
            this.applyLedgerState(state)
            this.notify(this.t('storageConflict'))
          }
          return
        }
        this.setLedgerOffline(this.t('storageWriteFailed'))
        return
      }
      if (typeof reply.rev === 'number') this.ledgerRev = reply.rev
      for (const op of chunk) {
        const rowKey = `${op.table}:${op.key}`
        const signature = next.get(rowKey)?.signature
        if (op.del === true || signature === undefined) acknowledged.delete(rowKey)
        else acknowledged.set(rowKey, signature)
      }
    }
    this.persisted = acknowledged
    if (globalChanged) this.persistedGlobal = globalSignature
  }

  /**
   * Panel choices from storage.
   *
   * Unknown stored fields, including the removed overview toggle, are dropped
   * rather than carried forward into every later write.
   * @param patch - stored `ui` object.
   * @returns normalized panel state.
   */
  private normalizeUi(patch: any): BoardUi {
    return {
      workspaceCollapsed: patch?.workspaceCollapsed === true,
      filedCollapsed: patch?.filedCollapsed === true,
      selectedWorkspaceId: typeof patch?.selectedWorkspaceId === 'string' && patch.selectedWorkspaceId.length > 0
        ? patch.selectedWorkspaceId
        : null,
      workspaceFilterIds: normalizeWorkspaceFilterIds(patch?.workspaceFilterIds),
      ...(typeof patch?.workspaceTagWidth === 'number'
        ? { workspaceTagWidth: clampWorkspaceTagWidth(patch.workspaceTagWidth, WORKSPACE_TAG_MAX_WIDTH) }
        : {}),
      ...(Array.isArray(patch?.workspaceTagOrder) && normalizeWorkspaceFilterIds(patch.workspaceTagOrder).length > 0
        ? { workspaceTagOrder: normalizeWorkspaceFilterIds(patch.workspaceTagOrder) }
        : {}),
      feedLayout: patch?.feedLayout === 'grid' ? 'grid' : 'list',
      view: patch?.view === 'todo' ? 'todo' : 'dispatch',
      ...(typeof patch?.liveHeight === 'number'
        ? { liveHeight: clampNumber(patch.liveHeight, MIN_LIVE_HEIGHT, MAX_LIVE_HEIGHT, DEFAULT_LIVE_HEIGHT) }
        : {}),
      ...(patch?.viewer && typeof patch.viewer === 'object' ? { viewer: normalizeViewerPrefs(patch.viewer) } : {}),
    }
  }

  private normalizeSettings(patch: any): Settings {
    const raw: any = { ...DEFAULT_SETTINGS, ...(patch ?? {}) }
    // A ledger written before the report format was dropped still carries it;
    // stripping it here keeps the field out of every later write.
    delete raw.reportFormat
    const next: Settings = raw
    if (next.defaultMode !== 'new' && next.defaultMode !== 'continue' && next.defaultMode !== 'fork') {
      next.defaultMode = 'new'
    }
    next.suggestNewAbove = clampNumber(next.suggestNewAbove, 50, 95, 75)
    next.maxHandoffChars = clampNumber(next.maxHandoffChars, 500, 8000, DEFAULT_MAX_HANDOFF_CHARS)
    next.openers = normalizeOpeners(next.openers)
    return next
  }


  private emit(): void {
    // A board publication is only worth re-rendering when something a surface
    // reads changed; identical state must not churn the feed. Settings are part
    // of that state: the settings popover reads them through the same snapshot.
    const signature = `${this.liveRev}|${this.focus?.threadId ?? ''}/${this.focus?.nonce ?? 0}|${this.replyFold}|${this.repliesFolded ? 1 : 0}|${this.unread}|${this.lastError ?? ''}|${this.storageNotice ?? ''}|${this.toast?.id ?? ''}|${this.returnSessionId ?? ''}|${this.ui.workspaceCollapsed ? 1 : 0}|${this.ui.filedCollapsed ? 1 : 0}|${this.ui.feedLayout}|${this.ui.view}|${this.ui.selectedWorkspaceId ?? ''}|${this.ui.workspaceFilterIds.join(',')}|${this.ui.workspaceTagWidth ?? ''}|${this.ui.workspaceTagOrder?.join(',') ?? ''}|${this.taskFilterNonce}|${this.settings.defaultMode}|${this.settings.suggestNewAbove}|${this.settings.maxHandoffChars}|${JSON.stringify(this.settings.openers)}|${this.models?.length ?? -1}|${this.modelCatalogRev}|${this.modelDefault === null ? '' : `${this.modelDefault.provider}/${this.modelDefault.model}/${this.modelDefault.reasoningEffort ?? ''}`}|${this.permissions?.length ?? -1}|${this.permissionDefault}|${this.agents?.length ?? -1}|${this.rootsSupported ? 1 : 0}|${JSON.stringify(this.roots)}|${this.todoRev}|${this.todoStorage}|${this.todoError ?? ''}|${this.threads.map(thread => {
      const turn = currentTurn(thread)
      return `${thread.id}:${thread.turns.length}:${turn?.status ?? ''}:${turn?.sessionContinues === undefined ? '' : 'c'}:${thread.pendingKey ?? ''}:${thread.filed ? 1 : 0}:${thread.updatedAt}:${turn?.report?.length ?? 0}:${turn?.error?.length ?? 0}:${thread.turnsTrimmed ?? 0}:${thread.sessionTitle ?? ''}:${thread.turns.reduce((sum, item) => sum + (item.changes?.total ?? 0), 0)}`
    }).join(';')}`
    if (signature === this.lastSignature) return
    this.lastSignature = signature
    this.snapshot = {
      threads: this.threads.slice(),
      unread: this.unread,
      error: this.lastError,
      ready: true,
      toast: this.toast,
      ...(this.storageNotice === null ? {} : { storageNotice: this.storageNotice }),
      ...(this.returnSessionId === undefined ? {} : { returnSessionId: this.returnSessionId }),
      ...(this.models === null ? {} : { models: this.models }),
      ...(this.modelDefault === null ? {} : { modelDefault: this.modelDefault }),
      ...(this.agents === null ? {} : { agents: this.agents }),
      ...(this.permissions === null ? {} : { permissions: this.permissions }),
      ...(this.permissionDefault.length === 0 ? {} : { permissionDefault: this.permissionDefault }),
      ...(this.focus === null ? {} : { focus: this.focus }),
      ...(this.replyFold === 0 ? {} : { replyFold: this.replyFold }),
      ...(this.repliesFolded ? { repliesFolded: true } : {}),
      taskFilterNonce: this.taskFilterNonce,
      roots: this.roots,
      rootsSupported: this.rootsSupported,
      todos: this.todos,
      todoRuns: this.todoRuns,
      todoSchedules: this.todoSchedules,
      todoAutoAvailable: this.todoAutoAvailable,
      todoStorage: this.todoStorage,
      ...(this.todoError === null ? {} : { todoError: this.todoError }),
    }
    for (const listener of this.listeners) {
      try {
        listener()
      } catch {
        // One broken subscriber must not stop the rest of the board.
      }
    }
    if (this.todoStorage === 'ready' && this.todoRuns.length > 0) this.scheduleTodoReconcile()
  }

  setError(message: string): void {
    this.lastError = message
    this.emit()
    if (this.errorTimer !== null) window.clearTimeout(this.errorTimer)
    this.errorTimer = window.setTimeout(() => {
      this.errorTimer = null
      this.lastError = null
      this.emit()
    }, 6000)
  }

  /** Show a short notice above the composer, then clear it. */
  notify(text: string): void {
    this.toast = { id: Date.now(), text }
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => {
      this.toastTimer = null
      this.toast = null
      this.emit()
    }, 3200)
    this.emit()
  }

  /**
   * Open one Session from the board and remember to offer the way back.
   *
   * The Session view's dock entry reads `returnSessionId`, so only Sessions the
   * user reached from here show the return control.
   * @param sessionId - Session to reveal.
   */
  openSessionFromBoard(sessionId: string): void {
    try {
      this.ctx.uiWorkspace.openSession(sessionId)
    } catch (error: any) {
      this.setError(errorMessage(error))
      return
    }
    this.returnSessionId = sessionId
    this.emit()
  }

  /**
   * The layout service that switches main panels.
   *
   * `ctx.layout` is the injected face; reading the service through `ctx.get` is
   * the fallback for a context that has not resolved it yet. Accessing an
   * uninjected service throws instead of returning undefined, so both paths are
   * guarded.
   * @returns the layout service, or undefined when this shell has none.
   */
  private layoutOf(): any {
    try {
      const injected = this.ctx.layout
      if (typeof injected?.selectPanel === 'function') return injected
    } catch {
      // Not injected in this context; ctx.get below does not require inject.
    }
    try {
      return this.ctx.get?.('layout')
    } catch {
      return undefined
    }
  }

  /**
   * Leave the Session view and select the board's main panel again.
   *
   * The Session view is only left once the panel selection succeeded, so a
   * layout that refuses it keeps the return control on screen and reports why.
   */
  backToBoard(): void {
    const layout = this.layoutOf()
    if (typeof layout?.selectPanel !== 'function') {
      this.setError(this.ctx.locale.bind(NS)('returnUnavailable'))
      return
    }
    try {
      layout.selectPanel(PANEL_ID)
    } catch (error: any) {
      this.setError(this.ctx.locale.bind(NS)('returnFailed', { message: errorMessage(error) }))
      return
    }
    this.returnSessionId = undefined
    this.emit()
  }

  /** The board is on screen again: stop offering the Session-view return control. */
  enterBoard(): void {
    this.panelOpen = true
    this.markSeen()
    // A card's model pick also saved a new deployment default on the Host. The
    // panel was away while that happened, so refresh the catalog on return;
    // the composer's "new dispatch" pill reads this default.
    if (this.modelsLoaded) void this.refreshModels()
    if (this.returnSessionId === undefined) return
    this.returnSessionId = undefined
    this.emit()
  }

  markSeen(): void {
    if (this.unread === 0) return
    this.unread = 0
    this.emit()
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = this.normalizeSettings({ ...this.settings, ...patch })
    this.save()
    this.emit()
  }

  resetSettings(): void {
    this.settings = this.normalizeSettings({})
    this.save()
    this.emit()
  }

  // -- todos --------------------------------------------------------------

  /** Switch the board between the dispatch feed and the todo list; the choice persists. */
  setView(view: BoardView): void {
    if (this.ui.view === view) return
    this.ui = { ...this.ui, view }
    this.emit()
    this.save()
    if (view === 'todo') void this.loadTodos()
  }

  /** Bump the snapshot revision and publish a todo-state change. */
  private bumpTodo(): void {
    this.todoRev += 1
    this.emit()
  }

  /** Record the todo store's availability without touching the dispatch ledger mode. */
  private setTodoStorage(state: TodoStorageState, error: string | null = null): void {
    if (this.todoStorage === state && this.todoError === error) return
    this.todoStorage = state
    this.todoError = error
    this.bumpTodo()
  }

  /**
   * Read every todo and run from the Host.
   *
   * The todo list is never kept in localStorage: when the Host route is
   * missing or unreachable the view says so and offers a retry.
   */
  async loadTodos(): Promise<void> {
    if (this.disposed) return
    const seq = ++this.todoRequestSeq
    if (this.todoStorage === 'idle') this.setTodoStorage('loading')
    const reply = await this.ledgerRequest('todos')
    if (this.disposed || seq !== this.todoRequestSeq) return
    if (reply === null || reply.ok !== true || !Array.isArray(reply.todos) || !Array.isArray(reply.runs)) {
      const detail = reply === null
        ? null
        : (typeof reply.detail === 'string' ? reply.detail : (typeof reply.error === 'string' ? reply.error : null))
      this.setTodoStorage('unavailable', detail)
      return
    }
    this.todos = (reply.todos as any[]).map(normalizeTodo).filter((todo): todo is Todo => todo !== undefined)
    this.todoRuns = (reply.runs as any[]).map(normalizeTodoRun).filter((run): run is TodoRun => run !== undefined)
    this.todoSchedules = Array.isArray(reply.schedules)
      ? (reply.schedules as any[]).map(normalizeTodoSchedule).filter((schedule): schedule is TodoSchedule => schedule !== undefined)
      : []
    this.todoAutoAvailable = reply.auto?.available === true
    this.todoStorage = 'ready'
    this.todoError = null
    this.todoRev += 1
    this.emit()
    // A Host-created automatic run writes its task-card rows directly. Pull
    // the ledger replacement once when its thread is not in this panel yet so
    // "view process" can focus the card instead of only opening the Session.
    const missingRunThreads = this.todoRuns
      .map(run => run.threadId)
      .filter((threadId): threadId is string => typeof threadId === 'string' && !this.threads.some(thread => thread.id === threadId))
    if (missingRunThreads.length > 0) {
      // Only runs that show up after the ledger is already loaded count as new
      // dispatches. At startup the same list contains every earlier run, and
      // revealing those would break a saved empty filter on every reload.
      const ledgerWasReady = this.storageMode === 'host'
      void this.fetchLedgerState().then((state) => {
        if (this.disposed || state === null) return
        this.applyLedgerState(state)
        if (!ledgerWasReady) return
        // An automatic todo run is a dispatch too, even though the Host wrote
        // its card rows directly. Reveal the workspace(s) it landed in and
        // clear the header filters, exactly as a manual dispatch would.
        const revealed = missingRunThreads
          .map(threadId => this.threads.find(thread => thread.id === threadId)?.workspaceId)
          .filter((workspaceId): workspaceId is string => typeof workspaceId === 'string' && workspaceId.length > 0)
        if (revealed.length > 0) {
          let ids = this.ui.workspaceFilterIds
          for (const workspaceId of revealed) ids = addWorkspaceFilterId(ids, workspaceId)
          this.ui = { ...this.ui, workspaceFilterIds: ids }
          this.taskFilterNonce += 1
          this.emit()
          this.save()
        }
      }).catch(() => undefined)
    }
  }

  /** Turn a Host todo-route failure into the message the panel shows. */
  private todoErrorText(reply: any): string {
    switch (reply?.error) {
      case 'active-run': return this.t('todoErrActiveRun')
      case 'not-rerunnable': return this.t('todoErrNotRerunnable')
      case 'thread-taken': return this.t('todoErrThreadTaken')
      case 'not-found': return this.t('todoErrNotFound')
      case 'storage-unavailable': return this.t('todoStorageUnavailable')
      default:
        if (typeof reply?.detail === 'string' && reply.detail.length > 0) return reply.detail
        if (typeof reply?.error === 'string' && reply.error.length > 0) return reply.error
        return this.t('todoErrGeneric')
    }
  }

  /** One write against the todo routes; success re-marks the store ready. */
  private async todoCall(path: string, body: any): Promise<any> {
    const reply = await this.ledgerRequest(path, body)
    if (reply === null) {
      this.setTodoStorage('unavailable', null)
      throw new Error(this.t('todoStorageUnavailable'))
    }
    if (reply.ok !== true) {
      if (reply.status === 503) this.setTodoStorage('unavailable', typeof reply.error === 'string' ? reply.error : null)
      throw new Error(this.todoErrorText(reply))
    }
    if (this.todoStorage !== 'ready' || this.todoError !== null) this.setTodoStorage('ready')
    return reply
  }

  /** Insert or replace one todo in the local snapshot. */
  private applyTodo(todo: Todo): Todo {
    const index = this.todos.findIndex(item => item.id === todo.id)
    if (index < 0) this.todos = [todo, ...this.todos]
    else {
      const next = this.todos.slice()
      next[index] = todo
      this.todos = next
    }
    this.todoRev += 1
    this.emit()
    return todo
  }

  /** Insert or replace one run in the local snapshot. */
  private applyTodoRun(run: TodoRun): TodoRun {
    const index = this.todoRuns.findIndex(item => item.id === run.id)
    if (index < 0) this.todoRuns = [run, ...this.todoRuns]
    else {
      const next = this.todoRuns.slice()
      next[index] = run
      this.todoRuns = next
    }
    this.todoRev += 1
    this.emit()
    return run
  }

  async addTodo(input: any): Promise<Todo> {
    const reply = await this.todoCall('todos', { op: 'add', ...input })
    const todo = normalizeTodo(reply.todo)
    if (todo === undefined) throw new Error(this.t('todoErrGeneric'))
    return this.applyTodo(todo)
  }

  async updateTodo(id: string, patch: any): Promise<Todo> {
    const reply = await this.todoCall('todos', { op: 'update', id, patch })
    const todo = normalizeTodo(reply.todo)
    if (todo === undefined) throw new Error(this.t('todoErrGeneric'))
    const applied = this.applyTodo(todo)
    void this.loadTodos().catch(() => undefined)
    return applied
  }

  async stageTodo(id: string, stage: TodoStage): Promise<Todo> {
    const reply = await this.todoCall('todos', { op: 'stage', id, stage })
    const todo = normalizeTodo(reply.todo)
    if (todo === undefined) throw new Error(this.t('todoErrGeneric'))
    const applied = this.applyTodo(todo)
    void this.loadTodos().catch(() => undefined)
    return applied
  }

  /** Replace one schedule in the local snapshot (one per todo). */
  private applyTodoSchedule(schedule: TodoSchedule): TodoSchedule {
    const index = this.todoSchedules.findIndex(item => item.todoId === schedule.todoId)
    if (index < 0) this.todoSchedules = [...this.todoSchedules, schedule]
    else {
      const next = this.todoSchedules.slice()
      next[index] = schedule
      this.todoSchedules = next
    }
    this.todoRev += 1
    this.emit()
    return schedule
  }

  async scheduleTodo(id: string, at: number): Promise<TodoSchedule> {
    const reply = await this.todoCall('todos', { op: 'schedule', id, at })
    if (reply.todo !== undefined) {
      const todo = normalizeTodo(reply.todo)
      if (todo !== undefined) this.applyTodo(todo)
    }
    const schedule = normalizeTodoSchedule(reply.schedule)
    if (schedule === undefined) throw new Error(this.t('todoErrGeneric'))
    return this.applyTodoSchedule(schedule)
  }

  async unscheduleTodo(id: string): Promise<TodoSchedule> {
    const reply = await this.todoCall('todos', { op: 'unschedule', id })
    const schedule = normalizeTodoSchedule(reply.schedule)
    if (schedule === undefined) throw new Error(this.t('todoErrGeneric'))
    return this.applyTodoSchedule(schedule)
  }

  async createTodoRun(input: any): Promise<TodoRun> {
    const reply = await this.todoCall('todo-runs', { op: 'create', ...input })
    const run = normalizeTodoRun(reply.run)
    if (run === undefined) throw new Error(this.t('todoErrGeneric'))
    const applied = this.applyTodoRun(run)
    void this.loadTodos().catch(() => undefined)
    return applied
  }

  async updateTodoRun(id: string, patch: any): Promise<TodoRun> {
    const reply = await this.todoCall('todo-runs', { op: 'update', id, patch })
    const run = normalizeTodoRun(reply.run)
    if (run === undefined) throw new Error(this.t('todoErrGeneric'))
    return this.applyTodoRun(run)
  }

  /** The current todo record, for the composer's pending chip. */
  todoById(id: string): Todo | undefined {
    return this.todos.find(todo => todo.id === id)
  }

  /** Runs belonging to one todo, newest first. */
  todoRunsOf(id: string): TodoRun[] {
    return this.todoRuns.filter(run => run.todoId === id).slice().sort((left, right) => right.createdAt - left.createdAt)
  }

  /** Whether a thread already carries a todo run (the one-thread-one-todo invariant). */
  threadHasTodoRun(threadId: string | undefined, sessionId?: string): boolean {
    return this.todoRuns.some(run => (
      (threadId !== undefined && run.threadId === threadId)
      || (sessionId !== undefined && run.sessionId === sessionId)
    ))
  }

  /**
   * Derive run state from the live thread and write only what changed.
   *
   * This is the panel-side reconciliation the plan accepts: while the panel is
   * closed nothing is written, and the next open reads the session log the
   * ordinary way before this fills the run snapshot back in.
   */
  private scheduleTodoReconcile(): void {
    if (this.disposed || this.todoReconcileTimer !== null) return
    if (Date.now() < this.todoReconcileBlockedUntil) return
    this.todoReconcileTimer = window.setTimeout(() => {
      this.todoReconcileTimer = null
      void this.reconcileTodoRuns()
    }, 0)
  }

  private async reconcileTodoRuns(): Promise<void> {
    if (this.disposed || this.todoStorage !== 'ready') return
    if (this.todoReconciling) {
      this.todoReconcilePending = true
      return
    }
    this.todoReconciling = true
    try {
      for (const run of this.todoRuns.slice()) {
        // Automatic runs are tracked by the Host (panel closed included). The
        // panel only reconciles manual runs from the live board cards.
        if (run.trigger !== 'manual') continue
        if (run.threadId === undefined) continue
        const thread = this.threads.find(item => item.id === run.threadId)
        if (thread === undefined) continue
        const patch = deriveTodoRunPatch(run, {
          status: threadStatus(thread),
          ...(thread.sessionId === undefined ? {} : { sessionId: thread.sessionId }),
          turns: thread.turns,
        })
        if (patch === null) continue
        try {
          await this.updateTodoRun(run.id, patch)
        } catch {
          this.todoReconcileBlockedUntil = Date.now() + 5000
          return
        }
      }
    } finally {
      this.todoReconciling = false
      if (this.todoReconcilePending) {
        this.todoReconcilePending = false
        this.scheduleTodoReconcile()
      }
    }
  }

  /**
   * Open the task card behind one run, or its Session when the card is gone.
   * The pending-question UI stays in the card/session, never copied here.
   */
  showTodoRunProcess(run: TodoRun): void {
    const thread = run.threadId === undefined ? undefined : this.threads.find(item => item.id === run.threadId)
    if (this.ui.view !== 'dispatch') {
      this.ui = { ...this.ui, view: 'dispatch' }
      this.save()
    }
    if (thread !== undefined && !thread.filed) {
      const turnId = run.startTurnId !== undefined && thread.turns.some(turn => turn.id === run.startTurnId)
        ? run.startTurnId
        : undefined
      this.focus = {
        threadId: thread.id,
        nonce: this.focusNonce += 1,
        ...(turnId === undefined ? {} : { turnId }),
      }
      this.emit()
      return
    }
    const sessionId = run.sessionId ?? thread?.sessionId
    if (sessionId !== undefined && sessionId.length > 0) {
      this.openSessionFromBoard(sessionId)
      return
    }
    this.notify(this.t('todoNoProcess'))
  }

  // -- lifecycle ----------------------------------------------------------

  start(): void {
    // The ledger connection is not delayed with the Session work: the panel
    // should know within one round trip whether writes are durable at all.
    void this.bootLedger().catch(() => undefined)
    void this.loadTodos().catch(() => undefined)
    window.setTimeout(() => {
      if (this.disposed) return
      try {
        void this.ctx.sessions.refresh().catch(() => undefined)
      } catch {
        // The list refresh is best effort; live updates still arrive.
      }
      this.watchPendingInteractions()
      void this.loadModels()
      void this.loadPermissions()
      void this.loadAgents()
      this.resumeAll()
      // A reload can drop a turn's ending before it is folded; recover what the
      // Session log still holds, then let the idle guard settle the rest.
      void this.reconcileBootTurns()
      this.reconcileIdleTurns()
    }, 800)
  }

  /**
   * Mirror every Session's pending approval/question into the board, and keep
   * each card in step with whether its Session is still working.
   *
   * The Session UI publishes one pending interaction per Session while a
   * forwarded request waits for the human, including Sessions no panel is
   * showing. Subscribe once so a background dispatch that stops on a tool
   * approval surfaces here without the user opening the Session first. The same
   * snapshot also carries every Session's running state, which is what decides
   * whether a failed turn's card is still waiting on that Session.
   */
  private watchPendingInteractions(): void {
    try {
      const observable = this.statusTable()
      if (!observable || typeof observable.subscribe !== 'function') return
      this.pendingUnsubscribe = observable.subscribe(() => {
        this.reconcilePending()
        this.reconcileSessionContinues()
        this.reconcileIdleTurns()
      })
      this.reconcilePending()
      this.reconcileSessionContinues()
    } catch {
      // Without the Session UI status the card falls back to the wait loop.
    }
  }

  /**
   * The Session status table, read without declaring `uiSession.sessionStatus`
   * in `inject`.
   *
   * dsh 0.2 exposes the table as a property of the `uiSession` service; dsh 0.3
   * moved it to the `uiSession.sessionStatus` sub-service, and Cordis refuses
   * that property read unless the plugin declares the name. `ctx.get` reads a
   * service without the inject requirement, so the reflective lookup serves
   * 0.3 while the property read keeps 0.2 working without narrowing the
   * declared version range. Both are optional: a deployment without the table
   * leaves cards on the wait loop.
   * @returns the status observable, or undefined when this deployment has none.
   */
  private statusTable(): { getSnapshot?: () => any; subscribe?: (listener: () => void) => () => void } | undefined {
    try {
      const reflective = this.ctx.get?.('uiSession.sessionStatus')
      if (reflective !== undefined && reflective !== null) return reflective
    } catch {
      // `ctx.get` is absent in harnesses that pass a plain object as the context.
    }
    try {
      return this.ctx.uiSession?.sessionStatus
    } catch {
      // 0.3 refuses this read without the injection; the lookup above covers it.
      return undefined
    }
  }

  /**
   * Settle cards whose own turn failed while its Session kept working.
   *
   * A Session outlives the turn a card dispatched: a subagent message, injected
   * context, or another client can open the next turn, and the Host keeps
   * reporting the Session as running while it does. The card's own `turn/end`
   * only closes that turn, so a card that reports it as the end of the work
   * says "stopped" while the Session is still going. This pass marks the turn as
   * continued (the card then presents 运行中 with the failure kept on the turn)
   * and clears the mark once the Session is idle again.
   *
   * The mark is bounded to a window after the failure: a Session that starts
   * unrelated work much later is not this turn's continuation.
   */
  private reconcileSessionContinues(): void {
    if (this.disposed) return
    let changed = false
    for (const thread of this.threads) {
      const sessionId = thread.sessionId
      const turn = currentTurn(thread)
      if (sessionId === undefined || turn === undefined) continue
      const running = this.sessionRunning(sessionId)
      if (turn.sessionContinues !== undefined) {
        if (running) continue
        delete turn.sessionContinues
        thread.updatedAt = Date.now()
        changed = true
        continue
      }
      if (!running || hasActiveTurn(thread)) continue
      if (turn.endReason !== 'error') continue
      const endedAt = turn.endedAt ?? turn.createdAt
      if (Date.now() - endedAt > SESSION_CONTINUE_WINDOW_MS) continue
      turn.sessionContinues = { since: endedAt }
      thread.updatedAt = Date.now()
      changed = true
    }
    if (changed) {
      this.emit()
      this.save()
    }
  }

  /**
   * Load the model catalog the dispatch pickers offer.
   *
   * The list is Host-generation data, not Session data. A failure only hides
   * the picker: the board still dispatches with whatever the Session already
   * uses.
   */
  private async loadModels(): Promise<void> {
    if (this.disposed || this.modelsLoaded) return
    this.modelsLoaded = true
    await this.refreshModels()
  }

  /**
   * Re-read the model catalog and the deployment default it carries.
   *
   * DSH's `selectModel` also saves the picked route as the default for future
   * Sessions, so a cached default would keep naming the old route after a
   * card changes a Session's model. The live catalog is read again when the
   * board returns; a newer request supersedes an older one so a slow startup
   * read cannot put a stale default back.
   */
  private async refreshModels(): Promise<void> {
    if (this.disposed) return
    const seq = ++this.modelCatalogSeq
    try {
      // dsh 0.3 moved the catalog to the `models` Remote namespace; 0.2 serves
      // it from the Session namespace, so both stay reachable.
      const catalog = await this.call(() => {
        const models = this.remoteOf('models', this.ctx)
        if (models && typeof models.catalog === 'function') return models.catalog()
        return this.ctx.remote.session.modelCatalog()
      })
      if (this.disposed || seq !== this.modelCatalogSeq) return
      const models: ModelChoice[] = []
      const fallback = catalog?.default
      this.modelDefault = fallback !== null
        && fallback !== undefined
        && typeof fallback.provider === 'string'
        && typeof fallback.model === 'string'
        ? {
            provider: fallback.provider,
            model: fallback.model,
            ...(typeof fallback.reasoningEffort === 'string' && fallback.reasoningEffort.length > 0
              ? { reasoningEffort: fallback.reasoningEffort }
              : {}),
          }
        : null
      for (const group of catalog?.groups ?? []) {
        const providerId = String(group.id)
        const provider = String(group.name ?? group.id)
        for (const model of group.models ?? []) {
          const efforts = (model.reasoning?.efforts ?? []).map((effort: any) => ({
            id: String(effort.id),
            name: String(effort.name ?? effort.id),
          }))
          const defaultEffort = model.reasoning?.defaultEffort
          const badge = modelBadgeOf(model.badge)
          models.push({
            value: `${providerId}/${model.id}`,
            name: String(model.name ?? model.id),
            provider,
            providerId,
            path: `${providerId}/${model.id}`,
            ...(efforts.length === 0 ? {} : { efforts }),
            ...(typeof defaultEffort === 'string' && defaultEffort.length > 0 ? { defaultEffort } : {}),
            ...(badge === undefined ? {} : { badge }),
          })
        }
      }
      this.models = models
      this.modelCatalogRev += 1
      this.emit()
    } catch {
      if (this.disposed || seq !== this.modelCatalogSeq) return
      // A failed refresh keeps the last usable catalog; only the initial read
      // can leave the picker without a list.
      if (this.models === null) this.modelDefault = null
    }
  }

  /**
   * Load the permission presets once their remote namespace is available.
   *
   * The permission domain is optional for this plugin: the shell injects its
   * namespaces into {@link attachControlRemotes} only when they are composed.
   */
  private async loadPermissions(): Promise<void> {
    if (this.disposed || this.permissionsLoaded) return
    const permissions = this.remoteOf('permissionPresets')
    if (!permissions || typeof permissions.catalog !== 'function') return
    this.permissionsLoaded = true
    try {
      const catalog = await this.call(() => permissions.catalog())
      this.permissionDefault = typeof catalog?.defaultPreset === 'string' ? catalog.defaultPreset : ''
      this.permissions = (catalog?.options ?? [])
        .map((option: any) => ({
          value: String(option.value),
          name: String(option.name ?? option.value),
          ...(typeof option.description === 'string' && option.description.length > 0 ? { description: option.description } : {}),
        }))
        .filter((option: PermissionChoice) => option.value.length > 0)
      this.emit()
    } catch {
      this.permissions = null
      this.permissionDefault = ''
      this.permissionsLoaded = false
    }
  }

  /**
   * Load the Agent presets a new dispatch may choose from.
   *
   * The roster is optional: a deployment without the agent-preset domain has
   * no picker, and every new Session composes the Host's own default. Broken
   * presets are dropped because they cannot compose a Session; choosing one
   * would only move that discovery to a failed dispatch.
   */
  private async loadAgents(): Promise<void> {
    if (this.disposed || this.agentsLoaded) return
    // Read the namespace through the scope that injected it: a root-context
    // property read is refused when the plugin never declared the dependency.
    const namespace = this.remoteOf('agentPresets', this.agentCtx) ?? this.remoteOf('agentPresets')
    if (!namespace || typeof namespace.list !== 'function') return
    this.agentsLoaded = true
    try {
      const roster = await this.call(() => namespace.list())
      const presets: any[] = Array.isArray(roster?.presets) ? roster.presets : []
      // An empty roster still means the domain is mounted: keep the picker so
      // "new session" always names the mode it will run (the default), with a
      // note that the deployment offers no alternatives.
      this.agents = presets
        .filter(preset => preset && typeof preset.id === 'string' && preset.id.length > 0 && preset.broken === undefined)
        .map(preset => ({
          id: preset.id,
          name: String(preset.name ?? preset.id),
          ...(typeof preset.description === 'string' && preset.description.length > 0 ? { description: preset.description } : {}),
          ...(preset.isDefault === true ? { isDefault: true } : {}),
        }))
      this.emit()
    } catch {
      this.agents = null
      this.agentsLoaded = false
    }
  }

  /**
   * Re-read the Agent-preset roster.
   *
   * The registry composes asynchronously with the rest of the profile, so the
   * first read can land before every preset declaration registered. Opening
   * the picker refetches instead of leaving an early empty roster cached for
   * the rest of the page life. The current rows stay visible while it runs.
   */
  refreshAgents(): void {
    if (this.disposed) return
    this.agentsLoaded = false
    void this.loadAgents()
  }

  /**
   * Attach (or drop) the optional Agent-preset domain.
   *
   * The namespace is a required service only inside its own injection scope;
   * reading it from the board's root context after the fact can fail even when
   * the deployment mounts it. The shell calls this with the scope that has
   * `remote.agentPresets` injected.
   * @param agentCtx - scope carrying the namespace, or null when it goes away.
   */
  attachAgentRemotes(agentCtx: any): void {
    this.agentCtx = agentCtx
    this.agents = null
    this.agentsLoaded = false
    this.emit()
    if (agentCtx !== null) void this.loadAgents()
  }

  /**
   * Attach (or drop) the optional remote namespaces the pickers need.
   *
   * The shell calls this with a context that has `remote.commands` and
   * `remote.permissionPresets` injected, so a deployment without the permission
   * domain loses the picker instead of failing to load the board.
   * @param controlCtx - scope carrying both namespaces, or null when they go away.
   */
  attachControlRemotes(controlCtx: any): void {
    this.controlCtx = controlCtx
    this.permissions = null
    this.permissionDefault = ''
    this.permissionsLoaded = false
    this.emit()
    if (controlCtx !== null) {
      void this.loadPermissions()
      // The agent-preset remote is independent of the permission domain; a
      // retry here covers a roster read that lost the race with its mount.
      void this.loadAgents()
    }
  }

  /**
   * Attach (or drop) the reference, command, and skill remotes.
   *
   * These namespaces are required only inside their own injection scope: a
   * session's opening prewarm touches them, so reading them from the board's
   * root context is refused unless the caller declares them. The sheet passes
   * one scope carrying all three; a deployment without them still gets the
   * board, just with empty `@` and `/` menus.
   * @param inputCtx - scope carrying the three namespaces, or null when they go away.
   */
  attachInputRemotes(inputCtx: any): void {
    this.inputCtx = inputCtx
  }

  /**
   * One optional remote namespace, read from an attached scope.
   * @param name - namespace under `remote`.
   * @param ctx - scope to read from; the permission scope by default.
   * @returns the namespace, or undefined when that scope does not mount it.
   */
  private remoteOf(name: string, ctx: any = this.controlCtx): any {
    const controlCtx = ctx
    if (!controlCtx) return undefined
    try {
      const namespace = controlCtx.remote?.[name]
      if (namespace !== undefined && namespace !== null) return namespace
    } catch {
      // An uninjected namespace throws on read; try the reflective lookup.
    }
    try {
      return controlCtx.get?.(`remote.${name}`)
    } catch {
      return undefined
    }
  }

  /**
   * The desktop file opener namespace, when this deployment mounts one.
   *
   * dsh 0.3 moved open/reveal and the application list from the Session
   * namespace to `desktopFiles`; 0.2 keeps them on `session`. Callers fall back
   * per method, so a deployment with neither simply reports that it cannot open
   * paths outside the panel.
   * @returns the `desktopFiles` namespace, or undefined without the desktop face.
   */
  private desktopFiles(): any {
    return this.remoteOf('desktopFiles', this.ctx)
  }

  /** Model routes the dispatch pickers offer, in provider order. */
  getModels(): ModelChoice[] | null {
    return this.models
  }

  /**
   * Ask the Session list to load one Session's durable projections.
   *
   * The list summary normally carries the model fold already. A row that has
   * not loaded it yet (a Session the client never opened) would otherwise make
   * the picker show the deployment default for a Session that selected another
   * model, so this is a best-effort refresh rather than a blocking read.
   * @param sessionId - Session whose projections should be read.
   */
  ensureProjections(sessionId: string | undefined): void {
    if (!sessionId) return
    const row = this.sessionList().byId[sessionId]
    if (row?.projectionValues?.modelSelection !== undefined) return
    // A Session that never chose a model keeps no fold, so presence alone would
    // re-ask on every card mount; one ask per Session is enough.
    if (this.projectionRequested.has(sessionId)) return
    this.projectionRequested.add(sessionId)
    try {
      const pending = this.ctx.sessions?.refreshProjections?.(sessionId)
      if (pending && typeof pending.catch === 'function') {
        pending.catch(() => { this.projectionRequested.delete(sessionId) })
      }
    } catch {
      // A deployment without the projection RPC keeps the deployment default.
      this.projectionRequested.delete(sessionId)
    }
  }

  /**
   * Ask the Host once for one Session's projections when the list has not
   * carried them yet, so the card head can show its context percentage.
   * @param sessionId - Session whose projections are wanted.
   */
  ensureContext(sessionId: string | undefined): void {
    if (!sessionId) return
    const row = this.sessionList().byId[sessionId]
    if (row?.projectionValues?.contextPressure !== undefined) return
    if (this.contextRequested.has(sessionId)) return
    this.contextRequested.add(sessionId)
    try {
      const pending = this.ctx.sessions?.refreshProjections?.(sessionId)
      if (pending && typeof pending.catch === 'function') {
        pending.catch(() => { this.contextRequested.delete(sessionId) })
      }
    } catch {
      this.contextRequested.delete(sessionId)
    }
  }

  /** Permission presets the dispatch pickers offer. */
  getPermissions(): PermissionChoice[] | null {
    return this.permissions
  }

  /** Agent presets a new dispatch may choose; null when the deployment has none. */
  getAgents(): AgentChoice[] | null {
    return this.agents
  }

  /**
   * Apply the chosen model and permission to one Session before its prompt.
   *
   * The model goes through the Session's own selection RPC; permission has a
   * single write path in the product — the `/permission` command — so the board
   * runs that command rather than touching knobs directly. An unknown preset or
   * a rejected command fails the dispatch instead of prompting under a setting
   * the user did not get.
   * @param sessionId - Session that will receive the prompt.
   * @param controls - picker values; empty fields are left untouched.
   */
  private async applyControls(sessionId: string, controls: DispatchControls | undefined): Promise<void> {
    if (!controls) return
    if (controls.model.length > 0) {
      const slash = controls.model.indexOf('/')
      if (slash > 0) {
        const provider = controls.model.slice(0, slash)
        const model = controls.model.slice(slash + 1)
        const accepted = await this.call(() => this.ctx.remote.session.selectModel({
          sessionId,
          provider,
          model,
          ...(controls.effort.length > 0 ? { reasoningEffort: controls.effort } : {}),
        }))
        // DSH's selectModel also saves this route as the default for future
        // Sessions. Mirror the accepted selection now so a new dispatch never
        // keeps showing the old default while a fresh Session runs this one.
        this.adoptDefaultModel(accepted?.selected)
      }
    }
    if (controls.permission.length > 0) {
      const commands = this.remoteOf('commands')
      if (!commands || typeof commands.execute !== 'function') {
        throw new Error(this.ctx.locale.bind(NS)('permissionUnavailable'))
      }
      const execution = await this.call(() => commands.execute(sessionId, `/permission ${controls.permission}`, []))
      if (execution === undefined || execution === null) throw new Error(this.ctx.locale.bind(NS)('permissionUnknown', { name: controls.permission }))
      const result = execution.result ?? execution
      if (result && result.kind === 'error') throw new Error(String(result.text ?? this.ctx.locale.bind(NS)('permissionFailed')))
    }
  }

  /**
   * Mirror the deployment default DSH saved with a Session's model selection.
   *
   * `selectModel` changes both the target Session and the route a new Session
   * inherits. The board's cached catalog default has to follow, or the
   * composer's "new dispatch" pill would name the previous route while the
   * new Session actually runs the accepted one.
   * @param selected - the normalized model route the Host accepted.
   */
  private adoptDefaultModel(selected: any): void {
    if (selected === null || typeof selected !== 'object') return
    if (typeof selected.provider !== 'string' || typeof selected.model !== 'string') return
    this.modelDefault = {
      provider: selected.provider,
      model: selected.model,
      ...(typeof selected.reasoningEffort === 'string' && selected.reasoningEffort.length > 0
        ? { reasoningEffort: selected.reasoningEffort }
        : {}),
    }
    // This accepted selection is newer than any catalog read already in flight.
    this.modelCatalogSeq += 1
    this.emit()
  }

  /**
   * Change a Session's model, reasoning effort, or permission on the spot.
   *
   * These settings belong to the Session, not to one prompt, so a card can change
   * them without sending anything. The write resolves before any later prompt
   * starts (`startTurn` applies controls first), and a pick of the value the
   * Session already runs writes nothing.
   * @param sessionId - Session to change.
   * @param change - the fields the user picked; omitted fields stay as they are.
   * @returns whether the Session now runs what was asked for.
   */
  async setSessionControls(sessionId: string, change: { model?: string; effort?: string; permission?: string }): Promise<boolean> {
    const controls: DispatchControls = {
      model: change.model ?? '',
      effort: change.effort ?? '',
      permission: change.permission ?? '',
    }
    if (controls.model.length === 0 && controls.permission.length === 0) return true
    try {
      await this.applyControls(sessionId, controls)
      return true
    } catch (error: any) {
      // A refused setting leaves the Session as it was; the caller drops its own
      // copy of the pick, and the notice says why.
      this.notify(this.ctx.locale.bind(NS)('cardSetupFailed', { message: errorMessage(error) }))
      return false
    }
  }

  /** Working directory of one Session, when the session list knows it. */
  sessionCwd(sessionId: string | undefined): string | undefined {
    if (!sessionId) return undefined
    const row = this.sessionList().byId[sessionId] as any
    return typeof row?.cwd === 'string' && row.cwd.length > 0 ? row.cwd : undefined
  }

  /** Whether the Session UI reports a live Agent turn in this Session. */
  private sessionRunning(sessionId: string | undefined): boolean {
    if (!sessionId) return false
    try {
      const status = this.statusTable()?.getSnapshot?.()
      return status?.get?.(sessionId)?.running === true
    } catch {
      return false
    }
  }

  private jobsOnce: { service: any } | null = null
  /** Sessions whose projection refresh was already asked for. */
  private readonly contextRequested = new Set<string>()
  /** Sessions whose durable model/permission fold was already asked for. */
  private readonly projectionRequested = new Set<string>()
  /** Recorded diffs per Session and turn; the session log is read once. */
  private readonly diffCache = new Map<string, { files: Map<string, any[]>; complete: boolean }>()
  /** Host change summaries and comparisons, keyed by Session, event, and file. */
  private readonly changesCache = new Map<string, any>()
  /** Whether the serving Host can hand a path to its desktop; asked once per page. */
  private desktopOpen: boolean | null = null
  /** Last file opened per kind, so the settings can probe that kind's applications. */
  private readonly lastOpenByKind = new Map<FileKind, { path: string; sessionId: string }>()
  /** OS application lists per extension, so a second menu opens without another probe. */
  private readonly appCache = new Map<string, readonly any[]>()

  /**
   * The background-job service, when this deployment composes the job domain.
   *
   * Read through the reflective lookup: a profile without `ui-jobs` has no such
   * service, and a card then simply shows no job badge.
   * @returns the jobs service, or undefined when it is not composed.
   */
  jobsService(): any {
    if (this.jobsOnce === null) {
      let service: any = undefined
      try {
        service = this.ctx.get?.('jobs') ?? undefined
      } catch {
        service = undefined
      }
      this.jobsOnce = { service }
    }
    return this.jobsOnce.service
  }

  /**
   * Stop one background job on the user's behalf.
   *
   * A refusal belongs to the panel, not to the card: the job row already shows
   * its own state, and the notice says why the stop did not take.
   * @param sessionId - Session that owns the job.
   * @param jobId - registry id of the job to stop.
   */
  async stopJob(sessionId: string, jobId: string): Promise<void> {
    const jobs = this.jobsService()
    if (!jobs || typeof jobs.kill !== 'function') return
    try {
      const result = await jobs.kill(sessionId, jobId)
      if (result?.ok === false) throw new Error(result.error?.message ?? result.error?.code ?? 'kill failed')
    } catch (error: any) {
      this.notify(this.ctx.locale.bind(NS)('jobsStopFailed', { message: errorMessage(error) }))
    }
  }

  /**
   * Stop every live job of one Session, oldest row first.
   * @param sessionId - Session whose jobs are stopped.
   * @param rows - the Session's job rows as the panel is showing them.
   */
  async stopJobs(sessionId: string, rows: readonly any[]): Promise<void> {
    for (const row of rows) {
      if (!jobLive(row)) continue
      await this.stopJob(sessionId, String(row.id))
    }
  }

  /**
   * Stat one workspace file through the Session that owns it.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - absolute or workspace-relative file path.
   * @param signal - cancels the call.
   * @returns the file's absolute path and freshness data.
   */
  async workspaceFileStat(sessionId: string, path: string, signal?: AbortSignal): Promise<any> {
    // The control scope is where the remote namespaces were resolved for the
    // pickers; the panel scope is the fallback when that scope does not carry
    // this one.
    const files = this.remoteOf('workspaceFiles') ?? this.remoteOf('workspaceFiles', this.ctx)
    if (!files || typeof files.stat !== 'function') throw new Error('workspace-files-unavailable')
    let failure: unknown
    for (const candidate of filePathCandidates(path, this.sessionCwd(sessionId))) {
      try {
        return await this.call(() => files.stat(sessionId, candidate, signal))
      } catch (error: unknown) {
        if (signal?.aborted === true) throw error
        failure = error
      }
    }
    throw failure
  }

  /**
   * Read one page of a workspace text file.
   * @param sessionId - Session whose workspace resolves a relative path.
   * @param path - absolute or workspace-relative file path.
   * @param offset - first line of the page, 1-based.
   * @param signal - cancels the call.
   * @returns the page, with its line count and whether it reaches the end.
   */
  async workspaceFilePage(sessionId: string, path: string, offset: number, signal?: AbortSignal): Promise<any> {
    const files = this.remoteOf('workspaceFiles') ?? this.remoteOf('workspaceFiles', this.ctx)
    if (!files || typeof files.read !== 'function') throw new Error('workspace-files-unavailable')
    let failure: unknown
    for (const candidate of filePathCandidates(path, this.sessionCwd(sessionId))) {
      try {
        return await this.call(() => files.read(sessionId, candidate, { offset }, signal))
      } catch (error: unknown) {
        if (signal?.aborted === true) throw error
        failure = error
      }
    }
    throw failure
  }

  /**
   * The diffs one turn recorded, indexed by the path they changed.
   *
   * The file tools attach their applied hunks to the `tool/result` metadata, so
   * the viewer shows what the turn actually changed instead of guessing a
   * baseline. The log is read once per Session and turn and kept in memory; a
   * second file of the same turn costs nothing.
   *
   * The read walks back from the tail until it passes the turn's own first
   * message, so `complete` says whether the window really covers the turn: a
   * missing change is then a fact, not a guess.
   * @param sessionId - Session whose log is read.
   * @param agentTurn - Host turn number, when the card knows it; undefined scans every turn.
   * @param promptSeq - log position of the turn's first message, when known.
   * @returns changed paths mapped to their hunks, plus whether the window covered the turn.
   */
  async turnDiffs(sessionId: string, agentTurn: number | undefined, promptSeq: number | undefined): Promise<{ files: Map<string, any[]>; complete: boolean }> {
    const key = `${sessionId}:${agentTurn ?? '-'}:${promptSeq ?? '-'}`
    const cached = this.diffCache.get(key)
    if (cached !== undefined) return cached
    const { events, complete } = await this.readTurnEvents(sessionId, promptSeq)
    const files = new Map<string, any[]>()
    for (const event of events) {
      if (event?.type !== 'tool/result') continue
      if (agentTurn !== undefined && event.data?.turn !== agentTurn) continue
      const diffs: any[] = Array.isArray(event.data?.meta?.diffs) ? event.data.meta.diffs : []
      for (const diff of diffs) {
        const path = String(diff?.path ?? '')
        if (typeof diff?.newText !== 'string' || path.length === 0) continue
        const list = files.get(path) ?? []
        list.push({
          path,
          oldText: typeof diff.oldText === 'string' ? diff.oldText : null,
          newText: diff.newText,
        })
        files.set(path, list)
      }
    }
    const result = { files, complete }
    this.diffCache.set(key, result)
    return result
  }

  /**
   * Read one JSON response from a public Host route.
   * @param route - document-relative route with its query string.
   * @returns the decoded value.
   */
  private async readJsonRoute(route: string): Promise<any> {
    const response = await fetch(route, { headers: { accept: 'application/json' }, credentials: 'same-origin' })
    if (!response.ok) throw new Error(`changes-route-${response.status}`)
    return response.json()
  }

  /**
   * The Host's changed-file summary for one `workspace/changes` event.
   *
   * The event carries only the turn number; the list and its line counts live
   * behind the public change routes while the Session lives. A read that fails
   * is remembered as `null`, so a card never retries on every render.
   * @param sessionId - Session the event belongs to.
   * @param seq - the announcing event's sequence.
   * @param turn - Host turn number the event summarized.
   * @returns the light list, or undefined when the Host no longer serves it.
   */
  async readTurnChanges(sessionId: string, seq: number, turn: number): Promise<TurnChanges | undefined> {
    const key = `summary:${sessionId}:${seq}`
    if (this.changesCache.has(key)) return this.changesCache.get(key) ?? undefined
    let value: any
    try {
      value = await this.readJsonRoute(`api/changes.summary?${new URLSearchParams({ sessionId, seq: String(seq) })}`)
    } catch {
      this.changesCache.set(key, null)
      return undefined
    }
    const files: TurnChangeFile[] = []
    if (Array.isArray(value?.files)) {
      for (const item of value.files) {
        if (typeof item?.path !== 'string' || typeof item?.display !== 'string') continue
        files.push({
          path: item.path,
          display: item.display,
          added: typeof item.added === 'number' ? item.added : 0,
          deleted: typeof item.deleted === 'number' ? item.deleted : 0,
          ...(item.binary === true ? { binary: true as const } : {}),
          ...(item.oversized === true ? { oversized: true as const } : {}),
        })
      }
    }
    if (files.length === 0) {
      this.changesCache.set(key, null)
      return undefined
    }
    const changes: TurnChanges = {
      seq,
      turn,
      files,
      total: typeof value?.total === 'number' ? value.total : files.length,
      added: typeof value?.added === 'number' ? value.added : files.reduce((sum, file) => sum + file.added, 0),
      deleted: typeof value?.deleted === 'number' ? value.deleted : files.reduce((sum, file) => sum + file.deleted, 0),
    }
    this.changesCache.set(key, changes)
    return changes
  }

  /**
   * One changed file's turn-start and turn-end comparison.
   * @param sessionId - Session the summary belongs to.
   * @param seq - the announcing event's sequence.
   * @param index - original index in the summary's files array.
   * @returns the comparison, or undefined when the Host no longer serves it.
   */
  async readChangesDiff(sessionId: string, seq: number, index: number): Promise<any> {
    const key = `diff:${sessionId}:${seq}:${index}`
    if (this.changesCache.has(key)) return this.changesCache.get(key) ?? undefined
    let value: any
    try {
      value = await this.readJsonRoute(`api/changes.diff?${new URLSearchParams({
        sessionId, seq: String(seq), index: String(index),
      })}`)
    } catch {
      this.changesCache.set(key, null)
      return undefined
    }
    this.changesCache.set(key, value)
    return value
  }

  /**
   * Read a Session's tail back to (and past) one turn's first message.
   *
   * The caller owns the page budget: the handoff reader stops at its own, and
   * boot-time recovery allows a wider scan back to the turn's prompt.
   * @param sessionId - Session whose log is read.
   * @param promptSeq - log position of the turn's first message; undefined reads the tail budget.
   * @param maxPages - pages to read before the window is reported as incomplete.
   * @returns the events read, oldest first, and whether the window reached the turn.
   */
  private async readTurnEvents(
    sessionId: string,
    promptSeq: number | undefined,
    maxPages = TURN_DIFF_MAX_PAGES,
  ): Promise<{ events: any[]; complete: boolean }> {
    const collected: any[] = []
    let beforeSeq: number | undefined
    for (let page = 0; page < maxPages; page += 1) {
      const value = await this.call(() => this.ctx.remote.session.events({
        address: { kind: 'session', sessionId },
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages: HANDOFF_EVENT_PAGE,
      }))
      const records: any[] = Array.isArray(value?.records) ? value.records : []
      const events = records.map((record: any) => record?.event).filter(Boolean)
      // An empty page, the log's own end, or passing the turn's first message
      // all mean the read saw everything there is between the tail and the
      // turn. Only running out of page budget leaves the answer unknown.
      if (events.length === 0) return { events: collected, complete: true }
      collected.unshift(...events)
      const head = events[0]?.seq
      if (typeof head !== 'number' || head <= 0) return { events: collected, complete: true }
      if (promptSeq !== undefined && head <= promptSeq) return { events: collected, complete: true }
      if (value?.hasMore !== true) return { events: collected, complete: true }
      beforeSeq = head
    }
    return { events: collected, complete: false }
  }

  /**
   * Read one process row's body from its Session log.
   *
   * The live feed keeps only a one-line summary; the call's arguments and the
   * result's text stay in the log and are fetched when the row is opened.
   * @param thread - card owning the turn.
   * @param row - process row whose body is opened.
   * @returns the body, or null when the log no longer serves that step.
   */
  async readProcessBody(thread: Thread, row: ProcessRow): Promise<ProcessBody | null> {
    const sessionId = thread.sessionId
    const endSeq = row.resultSeq ?? row.callSeq ?? row.bodySeq
    if (!sessionId || endSeq === undefined) return null
    try {
      const events = await this.readProcessEvents(sessionId, endSeq, row.callSeq)
      const body = this.processBodyFrom(row, events)
      return body === null ? null : clipProcessBody(body)
    } catch {
      return null
    }
  }

  /** Page the log back from one step until its call (if needed) is in hand. */
  private async readProcessEvents(sessionId: string, endSeq: number, needSeq?: number): Promise<any[]> {
    const collected: any[] = []
    let beforeSeq = endSeq + 1
    for (let page = 0; page < 3; page += 1) {
      const value = await this.call(() => this.ctx.remote.session.events({
        address: { kind: 'session', sessionId },
        beforeSeq,
        maxMessages: PROCESS_DETAIL_PAGE,
      }))
      const records: any[] = Array.isArray(value?.records) ? value.records : []
      const events = records.map((record: any) => record?.event).filter(Boolean)
      if (events.length === 0) break
      collected.unshift(...events)
      const head = events[0]?.seq
      if (typeof head !== 'number' || head <= 0) break
      if (needSeq === undefined || head <= needSeq || value?.hasMore !== true) break
      beforeSeq = head
    }
    return collected
  }

  /** Extract a row's expandable body from the events around it. */
  private processBodyFrom(row: ProcessRow, events: readonly any[]): ProcessBody | null {
    if (row.kind === 'tool') {
      const call = events.find(event => event?.type === 'tool/call' && event.data?.callId === row.id)
      const result = events.find(event => event?.type === 'tool/result' && event.data?.message?.toolCallId === row.id)
      const input = call === undefined ? undefined : processCallInput(row.name, call.data?.arguments)
      const output = result === undefined ? undefined : toolResultTextOf(result)
      const diffs = result === undefined ? undefined : processDiffsFrom(result, call, row.name)
      if (input === undefined && output === undefined && diffs === undefined) return null
      return {
        ...(input === undefined ? {} : { input }),
        ...(output === undefined ? {} : { output }),
        ...(diffs === undefined ? {} : { diffs }),
      }
    }
    const event = events.find(candidate => candidate?.seq === row.bodySeq)
    if (event === undefined) return null
    if (row.body === 'reasoning') {
      const parts = assistantPartsOf(event)
      return parts.reasoning === '' ? null : { text: parts.reasoning }
    }
    if (row.body === 'context') {
      const text = userMessageTextOf(event)
      return text === '' ? null : { text }
    }
    return null
  }

  /** Pending interaction of one Session, when the Session UI reports one. */
  pendingOf(sessionId: string | undefined): any {
    if (!sessionId) return undefined
    try {
      const status = this.statusTable()?.getSnapshot?.()
      return status?.get?.(sessionId)?.pendingInteraction
    } catch {
      return undefined
    }
  }

  /**
   * The one thread that answers this Session's pending request: the newest
   * thread still working in that Session, else the newest one bound to it.
   *
   * Several ledger entries can name the same Session (a dispatch continued it,
   * or the ledger was reloaded mid-turn). Rendering the request on every one of
   * them would offer answer controls on cards that are not waiting, so the
   * board answers it in exactly one place.
   * @param sessionId - Session whose pending request needs an owner.
   * @returns the owning thread, or undefined when none is bound to it.
   */
  ownerOf(sessionId: string | undefined): Thread | undefined {
    if (!sessionId) return undefined
    const bound = this.threads.filter(thread => thread.sessionId === sessionId)
    if (bound.length === 0) return undefined
    const live = bound.filter(thread => hasActiveTurn(thread))
    const pool = live.length > 0 ? live : bound
    return pool.reduce((best, thread) => (thread.createdAt > best.createdAt ? thread : best), pool[0] as Thread)
  }

  /**
   * Pending request this card may render and answer: only the owning card of
   * the Session may, so one blocked Session never offers answer controls on
   * several cards.
   * @param thread - Ledger entry asking whether it owns a pending request.
   * @returns the pending request to present, or undefined.
   */
  pendingFor(thread: Thread): any {
    if (!thread.sessionId) return undefined
    const pending = this.pendingOf(thread.sessionId)
    if (pending === undefined) return undefined
    const pendingSession = typeof pending?.sessionId === 'string' ? pending.sessionId : thread.sessionId
    if (pendingSession !== thread.sessionId) return undefined
    return this.ownerOf(thread.sessionId)?.id === thread.id ? pending : undefined
  }

  /**
   * Whether this card's Session waits on an answer another card is showing.
   *
   * False when no card renders the request at all (every bound thread finished
   * and nothing owns it), so a card never points at an answer surface that does
   * not exist.
   * @param thread - Ledger entry asking for a pointer.
   * @returns whether another card holds the answer control.
   */
  pendingElsewhere(thread: Thread): boolean {
    if (!thread.sessionId) return false
    if (this.pendingOf(thread.sessionId) === undefined) return false
    if (this.pendingFor(thread) !== undefined) return false
    const owner = this.ownerOf(thread.sessionId)
    return owner !== undefined && owner.id !== thread.id && this.pendingFor(owner) !== undefined
  }

  /**
   * Reconcile thread status with the Session UI's pending interactions: a new
   * request parks its owning thread on `needs-input`, and its disappearance
   * (answered here, in the Session, or cancelled) resumes the wait loop.
   */
  private reconcilePending(): void {
    if (this.disposed) return
    let changed = false
    for (const thread of this.threads) {
      if (!thread.sessionId) continue
      const pending = this.pendingOf(thread.sessionId)
      const key = typeof pending?.key === 'string' ? pending.key : undefined
      const turn = liveTurn(thread) ?? currentTurn(thread)
      if (turn === undefined) continue
      const owns = key !== undefined && turnActive(turn) && this.ownerOf(thread.sessionId)?.id === thread.id
      if (owns && thread.pendingKey !== key) {
        thread.pendingKey = key
        if (turn.status !== 'needs-input') {
          turn.status = 'needs-input'
          thread.updatedAt = Date.now()
        }
        if (!this.panelOpen) this.unread += 1
        changed = true
        continue
      }
      if (!owns && thread.pendingKey !== undefined) {
        thread.pendingKey = undefined
        changed = true
        if (turn.status === 'needs-input') {
          turn.status = 'running'
          turn.startedAt ??= turn.createdAt
          thread.updatedAt = Date.now()
          this.ensureTracking(thread)
        }
      }
    }
    if (changed) {
      this.emit()
      this.save()
    }
  }

  dispose(): void {
    this.disposed = true
    if (this.pendingUnsubscribe) {
      try {
        this.pendingUnsubscribe()
      } catch {
        // A disposed Session UI already dropped the subscription.
      }
      this.pendingUnsubscribe = undefined
    }
    for (const token of this.watches.values()) {
      token.cancelled = true
      token.abort.abort()
    }
    this.watches.clear()
    for (const timer of this.queuePolls.values()) window.clearTimeout(timer)
    this.queuePolls.clear()
    for (const timer of this.inputPolls.values()) window.clearTimeout(timer)
    this.inputPolls.clear()
    for (const timer of this.idleTimers.values()) window.clearTimeout(timer)
    this.idleTimers.clear()
    this.bootActiveTurns.clear()
    this.recoveringTurns.clear()
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer)
    if (this.todoReconcileTimer !== null) window.clearTimeout(this.todoReconcileTimer)
    this.todoReconcileTimer = null
    if (this.errorTimer !== null) window.clearTimeout(this.errorTimer)
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer)
    this.save()
  }

  /**
   * Reattach every card that was mid-flight when the page went away.
   *
   * A turn whose prompt never reached the Host cannot be resumed; one that did
   * is resolved from the Session's own log (or its queue row), so a reload
   * neither loses the turn nor leaves it spinning. A turn carried over without
   * either identity is reported instead of waiting on events that cannot name
   * it.
   */
  private resumeAll(): void {
    for (const thread of this.threads) {
      const undelivered = thread.turns.find(turn => turn.status === 'queued' && turn.requestId === undefined)
      if (undelivered) {
        undelivered.status = 'failed'
        undelivered.error = '上一轮没有完成派发；请重试'
        undelivered.endedAt = Date.now()
      }
      if (thread.sessionId === undefined) {
        for (const turn of thread.turns) {
          if (!turnActive(turn)) continue
          turn.status = 'failed'
          turn.error = '上一轮没有完成派发；请重试'
          turn.endedAt = Date.now()
        }
        continue
      }
      for (const turn of thread.turns) {
        if (turn.requestId === undefined && turn.agentTurn === undefined) closeUnattributedTurn(turn)
      }
      if (hasActiveTurn(thread)) this.ensureTracking(thread)
      if (thread.pendingKey !== undefined) this.pollInput(thread)
    }
    // Recovery only covers turns this mount inherited: a turn started after the
    // panel opened is tracked live and must not be settled by the boot guards.
    this.bootActiveTurns.clear()
    for (const thread of this.threads) {
      for (const turn of thread.turns) {
        if (turn.status === 'running' || turn.status === 'needs-input') {
          this.bootActiveTurns.add(this.liveKey(thread, turn))
        }
      }
    }
    // A stored continuation mark is only as good as the Session's own state:
    // one whose Session stopped while the page was away settles here.
    this.reconcileSessionContinues()
    this.emit()
    this.save()
  }

  /**
   * Settle turns the previous panel left `running`, from their Session logs.
   *
   * Runs once per mount, for turns that were already in flight when the panel
   * mounted. A conclusive `turn/end` closes the turn with its recorded answer;
   * an unreadable or short log leaves it for the idle guard.
   */
  private async reconcileBootTurns(): Promise<void> {
    if (this.disposed) return
    const inherited: Array<{ thread: Thread; turn: Turn }> = []
    for (const thread of this.threads) {
      const turn = liveTurn(thread)
      if (turn === undefined || !turnActive(turn)) continue
      if (!this.bootActiveTurns.has(this.liveKey(thread, turn))) continue
      inherited.push({ thread, turn })
    }
    await Promise.all(inherited.map(({ thread, turn }) => this.recoverBootTurn(thread, turn)))
    // A scan that found no ending (or could not read the log) leaves the turn
    // for the idle guard, which is scheduled only after the scan clears.
    this.reconcileIdleTurns()
  }

  /**
   * Fold one inherited turn's ending from its log, when the log holds it.
   * @param thread - card owning the turn.
   * @param turn - inherited turn left active by the previous panel.
   */
  private async recoverBootTurn(thread: Thread, turn: Turn): Promise<void> {
    const sessionId = thread.sessionId
    if (!sessionId || turn.promptSeq === undefined) return
    // A turn parked on a request has not ended; its pending box owns the card.
    if (turn.status === 'needs-input' && this.pendingOf(sessionId) !== undefined) return
    const key = this.liveKey(thread, turn)
    if (this.recoveringTurns.has(key)) return
    this.recoveringTurns.add(key)
    try {
      const { events, complete } = await this.readTurnEvents(sessionId, turn.promptSeq, BOOT_TURN_SCAN_PAGES)
      if (!complete || this.disposed || !turnActive(turn)) return
      const outcome = recoverTurnOutcome(turn, events, assistantTextOf)
      if (outcome === undefined) return
      // A live event may have closed the turn while the log was read.
      if (!turnActive(turn)) return
      this.settleTurnFromOutcome(thread, turn, outcome)
    } catch {
      // The log is unavailable; the idle guard settles the card instead.
    } finally {
      this.recoveringTurns.delete(key)
    }
  }

  /**
   * Settle an inherited turn whose Session is idle and whose ending never
   * arrived, so a reload cannot leave a card counting forever.
   *
   * Only a turn that was in flight at mount is eligible, and only after the
   * Session has looked idle across a grace period with no pending request and
   * no queued prompt; turns started after mount are tracked live and skipped.
   */
  private reconcileIdleTurns(): void {
    if (this.disposed) return
    for (const thread of this.threads) {
      const turn = liveTurn(thread)
      const sessionId = thread.sessionId
      if (turn === undefined || turn.status !== 'running' || sessionId === undefined
        || !this.bootActiveTurns.has(this.liveKey(thread, turn))
        || this.recoveringTurns.has(this.liveKey(thread, turn))
        || this.sessionRunning(sessionId)
        || this.pendingOf(sessionId) !== undefined
        || hasQueuedTurn(thread)) {
        this.clearIdleTimer(thread)
        continue
      }
      this.scheduleIdleSettle(thread, turn)
    }
  }

  /** Arm one card's idle settlement, re-checking every condition when it fires. */
  private scheduleIdleSettle(thread: Thread, turn: Turn): void {
    if (this.idleTimers.has(thread.id)) return
    const timer = window.setTimeout(() => {
      this.idleTimers.delete(thread.id)
      if (this.disposed) return
      void this.settleIfIdle(thread, turn)
    }, BOOT_IDLE_GRACE_MS)
    this.idleTimers.set(thread.id, timer)
  }

  /**
   * Settle one inherited turn once its Session is provably idle.
   *
   * The Session UI status table is the first read; a Session it does not know
   * (one that was closed) is asked directly before silence is treated as idle.
   * @param thread - card owning the turn.
   * @param turn - inherited turn whose ending was not folded.
   */
  private async settleIfIdle(thread: Thread, turn: Turn): Promise<void> {
    const sessionId = thread.sessionId
    const current = liveTurn(thread)
    if (this.disposed || current === undefined || current.id !== turn.id || sessionId === undefined) return
    if (!turnActive(current) || !this.bootActiveTurns.has(this.liveKey(thread, current))) return
    if (this.recoveringTurns.has(this.liveKey(thread, current))) return
    if (this.sessionRunning(sessionId) || this.pendingOf(sessionId) !== undefined || hasQueuedTurn(thread)) return
    if (!this.statusKnown(sessionId)) {
      let running = true
      try {
        const state = await this.call(() => this.ctx.remote.session.state({ sessionId }))
        running = state?.running === true
      } catch {
        // A Session the Host no longer serves cannot still be running here.
        running = false
      }
      if (running) return
      // The await may have let a live event close the turn or start another.
      const latest = liveTurn(thread)
      if (this.disposed || latest === undefined || latest.id !== turn.id || !turnActive(latest)) return
    }
    // The mount-time scan may have run just before this turn's ending hit the
    // log (or while a Host state refresh was replacing our thread objects).
    // Now that the Session is provably idle, read the log one more time before
    // declaring the ending lost: a real turn/end still settles with its reply.
    await this.recoverBootTurn(thread, current)
    if (this.disposed || !turnActive(current) || liveTurn(thread) !== current) return
    if (this.sessionRunning(sessionId) || this.pendingOf(sessionId) !== undefined || hasQueuedTurn(thread)) return
    this.settleIdleTurn(thread, current)
  }

  private clearIdleTimer(thread: Thread): void {
    const timer = this.idleTimers.get(thread.id)
    if (timer === undefined) return
    window.clearTimeout(timer)
    this.idleTimers.delete(thread.id)
  }

  /** Whether the Session UI has a status row for this Session (unknown is not idle). */
  private statusKnown(sessionId: string): boolean {
    try {
      const table = this.statusTable()?.getSnapshot?.()
      return table?.has?.(sessionId) === true
    } catch {
      return false
    }
  }

  /**
   * Close an inherited turn from a conclusive log ending.
   * @param thread - card owning the turn.
   * @param turn - inherited turn.
   * @param outcome - reason, answer and end time read from the log.
   */
  private settleTurnFromOutcome(thread: Thread, turn: Turn, outcome: RecoveredOutcome): void {
    this.forgetLive(thread, turn)
    turn.endReason = outcome.reason
    turn.endedAt = outcome.endedAt
    if (outcome.reason === 'aborted') {
      turn.status = 'stopped'
      if (outcome.answer.length > 0) turn.report = outcome.answer
    } else if (outcome.reason === 'error') {
      turn.status = 'failed'
      if (outcome.answer.length > 0) turn.report = outcome.answer
      turn.error = outcome.error ?? this.ctx.locale.bind(NS)('turnFailed')
    } else {
      turn.status = 'done'
      turn.report = outcome.answer.length > 0 ? outcome.answer : this.ctx.locale.bind(NS)('noOutput')
    }
    if (turn.status !== 'stopped' && !this.panelOpen) this.unread += 1
    this.activeTurn.delete(thread.id)
    thread.updatedAt = Date.now()
    this.bootActiveTurns.delete(this.liveKey(thread, turn))
    this.emit()
    this.save()
    this.reconcileSessionContinues()
    if (!hasActiveTurn(thread)) this.releaseTracking(thread)
    else this.ensureQueuePoll(thread)
  }

  /**
   * Settle a boot-time turn whose Session is idle and whose ending was lost.
   * @param thread - card owning the turn.
   * @param turn - inherited running turn.
   */
  private settleIdleTurn(thread: Thread, turn: Turn): void {
    this.forgetLive(thread, turn)
    turn.status = 'stopped'
    turn.error = this.ctx.locale.bind(NS)('trackingLost')
    turn.endedAt = Date.now()
    this.activeTurn.delete(thread.id)
    thread.updatedAt = Date.now()
    this.bootActiveTurns.delete(this.liveKey(thread, turn))
    this.emit()
    this.save()
    this.reconcileSessionContinues()
    if (!hasActiveTurn(thread)) this.releaseTracking(thread)
  }

  // -- workspace/session helpers -----------------------------------------

  workspace(workspaceId: string | null | undefined): WorkspaceRow | undefined {
    if (!workspaceId) return undefined
    const items: WorkspaceRow[] = this.ctx.workspaces.list.getSnapshot()?.items ?? []
    return items.find((item: WorkspaceRow) => item.workspaceId === workspaceId)
  }

  /** Attached directories of one workspace, in the Host's stored order. */
  workspaceRoots(path: string): readonly WorkspaceRoot[] {
    return this.roots[path] ?? []
  }

  /** Registry identity of the workspace registered at one canonical path. */
  workspaceIdByPath(path: string): string | null {
    const items: WorkspaceRow[] = this.ctx.workspaces.list.getSnapshot()?.items ?? []
    return items.find((item: WorkspaceRow) => item.path === path)?.workspaceId ?? null
  }

  /** Whether this Host can grant attached directories; hides the controls when false. */
  grantsSupported(): boolean {
    return this.rootsSupported
  }

  /**
   * Read every workspace's attached directories from the Host.
   *
   * A missing Host half, or one older than this feature, leaves the panel on
   * its single-directory behavior instead of failing.
   * @returns nothing.
   */
  async loadWorkspaceRoots(): Promise<void> {
    const reply = await this.ledgerRequest('roots')
    if (reply === null || reply.ok !== true) {
      if (this.rootsSupported) {
        this.rootsSupported = false
        this.emit()
      }
      return
    }
    this.roots = normalizeWorkspaceRoots(reply.roots)
    this.rootsSupported = reply.supported === true
    this.emit()
  }

  /**
   * Ask the Host's directory picker for one absolute path.
   * @returns the picked path, or why the picker produced none.
   */
  async pickDirectory(): Promise<{ ok: true; path: string } | { ok: false; reason: 'cancelled' | 'unavailable' }> {
    try {
      const picked = await this.ctx.uiWorkspace.pickDirectory()
      return typeof picked === 'string' && picked.length > 0
        ? { ok: true, path: picked }
        : { ok: false, reason: 'cancelled' }
    } catch {
      return { ok: false, reason: 'unavailable' }
    }
  }

  /**
   * Register one directory as a workspace, name it, and attach its directories.
   *
   * The three steps run in order and do not roll back: a Workspace that exists
   * with unnamed directories is a valid state the dialog can retry.
   * @param input - main directory, optional display title, and attached directories.
   * @returns the created Workspace, or a localized failure.
   */
  async createWorkspace(input: { path: string; title: string; roots: WorkspaceRoot[] }): Promise<WorkspaceActionResult> {
    const path = input.path.trim()
    if (path.length === 0) return { ok: false, code: 'invalid-path', message: this.t('errInvalidPath') }
    let view: any
    let created = true
    try {
      const remote = this.workspaceRemote()
      if (remote !== undefined && typeof remote.create === 'function') {
        const reply = await remote.create({ path })
        if (reply?.ok !== true) return this.workspaceFailure(reply?.error)
        view = reply.value?.workspace
        created = reply.value?.created === true
      } else if (typeof this.ctx.workspaces?.create === 'function') {
        view = await this.ctx.workspaces.create({ path })
      } else {
        return { ok: false, code: 'unsupported', message: this.t('wsUnsupported') }
      }
    } catch (error) {
      return this.workspaceFailure(error)
    }
    if (view === undefined || typeof view.path !== 'string') {
      return { ok: false, code: 'invalid-path', message: this.t('errInvalidPath') }
    }
    const title = input.title.trim()
    if (title.length > 0 && title !== view.title) {
      const renamed = await this.renameWorkspace(view.workspaceId, title)
      if (!renamed.ok) return renamed
    }
    if (input.roots.length > 0) {
      const saved = await this.saveWorkspaceRoots(view.path, input.roots)
      if (!saved.ok) {
        return {
          ok: false,
          code: 'roots',
          message: saved.message,
          workspaceId: view.workspaceId,
          workspacePath: view.path,
        }
      }
    }
    return { ok: true, workspaceId: view.workspaceId, path: view.path, created }
  }

  /**
   * Rename one workspace; the directory never moves.
   * @param workspaceId - workspace to rename.
   * @param title - new display title.
   * @returns success, or the Host's failure mapped to a message.
   */
  async renameWorkspace(workspaceId: string, title: string): Promise<WorkspaceActionResult> {
    const trimmed = title.trim()
    if (trimmed.length === 0) return { ok: false, code: 'empty-title', message: this.t('wsNameRequired') }
    try {
      const remote = this.workspaceRemote()
      if (remote !== undefined && typeof remote.rename === 'function') {
        const reply = await remote.rename({ workspaceId, title: trimmed })
        if (reply?.ok !== true) return this.workspaceFailure(reply?.error)
      } else if (typeof this.ctx.workspaces?.rename === 'function') {
        await this.ctx.workspaces.rename(workspaceId, trimmed)
      } else {
        return { ok: false, code: 'unsupported', message: this.t('wsUnsupported') }
      }
      return { ok: true }
    } catch (error) {
      return this.workspaceFailure(error)
    }
  }

  /**
   * Remove one workspace from the list without touching its directory or Sessions.
   *
   * The Host does not check running work, so the caller confirms that first.
   * Local state that pointed at the removed Workspace is cleared here.
   * @param workspaceId - workspace to remove.
   * @returns success, or a localized failure.
   */
  async removeWorkspace(workspaceId: string): Promise<WorkspaceActionResult> {
    try {
      const remote = this.workspaceRemote()
      if (remote !== undefined && typeof remote.delete === 'function') {
        const reply = await remote.delete({ workspaceId })
        if (reply?.ok !== true) return this.workspaceFailure(reply?.error)
      } else if (typeof this.ctx.workspaces?.delete === 'function') {
        await this.ctx.workspaces.delete(workspaceId)
      } else {
        return { ok: false, code: 'unsupported', message: this.t('wsUnsupported') }
      }
    } catch (error) {
      return this.workspaceFailure(error)
    }
    this.draftSessions.delete(workspaceId)
    this.draftCreating.delete(workspaceId)
    const nextFilter = this.ui.workspaceFilterIds.filter(id => id !== workspaceId)
    if (this.ui.selectedWorkspaceId === workspaceId || nextFilter.length !== this.ui.workspaceFilterIds.length) {
      this.ui = {
        ...this.ui,
        ...(this.ui.selectedWorkspaceId === workspaceId ? { selectedWorkspaceId: null } : {}),
        workspaceFilterIds: nextFilter,
      }
      this.save()
    }
    this.emit()
    return { ok: true }
  }

  /**
   * Replace one workspace's attached directories.
   *
   * The Host canonicalizes every path, so the returned map replaces the local
   * cache instead of echoing what was sent.
   * @param path - workspace main directory as the Host reported it.
   * @param roots - directories to attach; an empty list clears them.
   * @returns success, or a localized failure.
   */
  async saveWorkspaceRoots(path: string, roots: WorkspaceRoot[]): Promise<WorkspaceActionResult> {
    const reply = await this.ledgerRequest('roots', {
      path,
      roots: roots.map(entry => ({ path: entry.path, mode: entry.mode })),
    })
    if (reply === null) return { ok: false, code: 'host-unavailable', message: this.t('wsHostUnavailable') }
    if (reply.ok !== true) {
      const detail = typeof reply.detail === 'string' && reply.detail.length > 0 ? `：${reply.detail}` : ''
      return { ok: false, code: String(reply.error ?? 'bad-root'), message: `${this.t('errBadRoot')}${detail}` }
    }
    this.roots = normalizeWorkspaceRoots(reply.roots)
    this.rootsSupported = reply.supported === true
    this.emit()
    return { ok: true }
  }

  /** The Workspace remote namespace, when this client composes it. */
  private workspaceRemote(): any {
    try {
      return this.ctx.get?.('remote.workspace')
    } catch {
      return undefined
    }
  }

  /** Map one Host or carrier failure onto a sentence the dialog can show. */
  private workspaceFailure(error: any): { ok: false; code: string; message: string } {
    const code = typeof error?.rpcError?.code === 'string'
      ? error.rpcError.code
      : typeof error?.code === 'string'
        ? error.code
        : String(error?.message ?? error)
    if (code.includes('name-conflict')) return { ok: false, code, message: this.t('errNameConflict') }
    if (code.includes('invalid-path')) return { ok: false, code, message: this.t('errInvalidPath') }
    if (code.includes('not-found')) return { ok: false, code, message: this.t('errNotFound') }
    return { ok: false, code, message: String(error?.message ?? error) }
  }

  private sessionList(): SessionList {
    return this.ctx.sessions.list.getSnapshot()
  }

  /** Session service from the scope that declared the reference remotes. */
  private inputSessions(): any {
    return this.inputCtx?.sessions ?? this.ctx.sessions
  }

  /**
   * The blank Session this workspace uses for `@` / `/` queries.
   *
   * File references, commands, and skills all need a retained, open, agent-
   * backed Session; a new dispatch has none yet. The first blank Session of
   * the workspace is reused when possible (DSH itself treats those as "new
   * session" slots); otherwise one is created. The Session is cached until a
   * dispatch consumes it.
   * @param workspaceId - workspace whose files and session catalog answer the menu.
   * @returns the Session id, or null when creating it is not possible.
   */
  async ensureDraftSession(workspaceId: string): Promise<string | null> {
    if (!workspaceId) return null
    const cached = this.draftSessions.get(workspaceId)
    if (cached !== undefined) {
      const row = this.sessionList().byId[cached]
      if (row !== undefined && row.blank) return cached
      this.draftSessions.delete(workspaceId)
    }
    const pending = this.draftCreating.get(workspaceId)
    if (pending !== undefined) return pending
    const promise = (async (): Promise<string | null> => {
      try {
        const workspace = this.workspace(workspaceId)
        const list = this.sessionList()
        const blank = (workspace?.sessionIds ?? [])
          .map((id: string) => list.byId[id])
          .find((row: SessionRow | undefined) => row !== undefined && row.blank)
        if (blank !== undefined) {
          this.draftSessions.set(workspaceId, blank.id)
          return blank.id
        }
        const created = await this.ctx.sessions.create({ workspaceId })
        this.draftSessions.set(workspaceId, created)
        return created
      } catch {
        return null
      } finally {
        this.draftCreating.delete(workspaceId)
      }
    })()
    this.draftCreating.set(workspaceId, promise)
    return promise
  }

  /**
   * The Session a command should run against for one composer state.
   * @param workspaceId - selected workspace.
   * @param targetSessionId - continuation/fork target, absent for a new dispatch.
   * @returns the target Session, else the workspace's draft Session.
   */
  async commandSessionId(workspaceId: string | null, targetSessionId: string | null): Promise<string | null> {
    if (!workspaceId) return null
    if (targetSessionId) return targetSessionId
    return this.ensureDraftSession(workspaceId)
  }

  /** A blank draft Session still available to receive the next new dispatch. */
  draftSessionIdFor(workspaceId: string): string | undefined {
    const id = this.draftSessions.get(workspaceId)
    if (id === undefined) return undefined
    return this.sessionList().byId[id]?.blank === true ? id : undefined
  }

  /**
   * Workspace-scoped `@` file candidates. A missing namespace, an absent
   * workspace, or a failed open yields an empty list; the menu decides what to
   * say, and the composer never turns a candidate miss into a global error.
   * @param workspaceId - workspace whose root is queried.
   * @param query - text after `@` (or inside `@"…`).
   * @param quoted - whether the typed token was quoted.
   * @param signal - cancels a superseded query.
   * @returns matching files and directories, or an empty list.
   */
  async loadFileReferences(
    workspaceId: string | null,
    query: string,
    quoted: boolean,
    signal?: AbortSignal,
  ): Promise<FileItem[]> {
    if (!workspaceId || this.inputCtx === null) return []
    const files = this.remoteOf('fileReferences', this.inputCtx)
    if (!files || typeof files.list !== 'function') return []
    const sessionId = await this.ensureDraftSession(workspaceId)
    if (!sessionId) return []
    const abort = signal ?? new AbortController().signal
    try {
      return await this.inputSessions().using(
        sessionId,
        { source: 'dispatchBoard', signal: abort },
        async () => {
          const result = await files.list(sessionId, query, abort)
          if (!result || result.ok !== true || !Array.isArray(result.value)) return []
          return result.value
            .filter((item: any) => item && typeof item.path === 'string' && (item.kind === 'file' || item.kind === 'directory'))
            .slice(0, 60)
            .map((item: any): FileItem => ({ kind: 'file', path: item.path, fileKind: item.kind }))
        },
      )
    } catch {
      // A stale draft (archived, or consumed by a dispatch) is rebuilt next time.
      if (!abort.aborted) this.draftSessions.delete(workspaceId)
      return []
    }
  }

  /**
   * Host commands and skills for the `/` menu. Commands use the target Session
   * when continuing; a new dispatch queries the workspace's draft Session.
   * Each catalog failure empties only its own section.
   * @param workspaceId - selected workspace.
   * @param targetSessionId - continuation/fork target, absent for a new dispatch.
   * @param signal - cancels a superseded open.
   * @returns command and skill rows, possibly one side empty.
   */
  async loadCommandsAndSkills(
    workspaceId: string | null,
    targetSessionId: string | null,
    signal?: AbortSignal,
  ): Promise<{ commands: CommandItem[]; skills: SkillItem[] }> {
    if (!workspaceId || this.inputCtx === null) return { commands: [], skills: [] }
    const sessionId = await this.commandSessionId(workspaceId, targetSessionId)
    if (!sessionId) return { commands: [], skills: [] }
    const commands = this.remoteOf('commands', this.inputCtx)
    const skills = this.remoteOf('skills', this.inputCtx)
    const abort = signal ?? new AbortController().signal
    try {
      return await this.inputSessions().using(
        sessionId,
        { source: 'dispatchBoard', signal: abort },
        async () => {
          const [commandResult, skillResult] = await Promise.all([
            commands && typeof commands.list === 'function'
              ? commands.list(sessionId).catch(() => null)
              : Promise.resolve(null),
            skills && typeof skills.list === 'function'
              ? skills.list({ sessionId }, abort).catch(() => null)
              : Promise.resolve(null),
          ])
          const commandRows = commandResult?.ok === true && Array.isArray(commandResult.value) ? commandResult.value : []
          const skillRows = skillResult?.ok === true && Array.isArray(skillResult.value?.skills) ? skillResult.value.skills : []
          return {
            commands: commandRows
              .filter((row: any) => row && typeof row.name === 'string' && row.name.length > 0)
              .map((row: any): CommandItem => ({
                kind: 'command',
                name: row.name,
                ...(typeof row.description === 'string' && row.description.length > 0 ? { description: row.description } : {}),
                ...(typeof row.input?.hint === 'string' && row.input.hint.length > 0 ? { hint: row.input.hint } : {}),
                attachments: row.input?.attachments === true,
              })),
            skills: skillRows
              .filter((row: any) => row && typeof row.name === 'string' && row.name.length > 0)
              .map((row: any): SkillItem => ({
                kind: 'skill',
                name: row.name,
                ...(typeof row.description === 'string' && row.description.length > 0 ? { description: row.description } : {}),
                modelInvocable: row.modelInvocable !== false,
              })),
          }
        },
      )
    } catch {
      return { commands: [], skills: [] }
    }
  }

  /**
   * Run one Host command against a Session.
   * @param sessionId - Session the command addresses.
   * @param line - full command line including arguments.
   * @param attachments - attachments to offer the command.
   * @returns the command's result text, empty for a silent success.
   * @throws when the command namespace is unavailable or the command failed.
   */
  async executeCommand(sessionId: string, line: string, attachments: readonly any[] = []): Promise<string> {
    const commands = this.remoteOf('commands', this.inputCtx) ?? this.remoteOf('commands')
    if (!commands || typeof commands.execute !== 'function') {
      throw new Error(this.ctx.locale.bind(NS)('commandUnavailable'))
    }
    const execution = await commands.execute(sessionId, line, attachments)
    if (execution === undefined || execution === null) {
      throw new Error(this.ctx.locale.bind(NS)('commandFailed', { message: line }))
    }
    const result = execution.result ?? execution
    if (result && result.kind === 'error') {
      throw new Error(String(result.text ?? this.ctx.locale.bind(NS)('commandFailed', { message: line })))
    }
    return result && typeof result.text === 'string' ? result.text.trim() : ''
  }

  private latestSessionId(workspaceId: string): string | undefined {
    const workspace = this.workspace(workspaceId)
    const list = this.sessionList()
    const rows = (workspace?.sessionIds ?? [])
      .map((id: string) => list.byId[id])
      .filter((row: SessionRow | undefined) => row !== undefined && !row.blank)
      .sort((a: SessionRow, b: SessionRow) => b.updatedAt - a.updatedAt)
    return rows[0]?.id
  }

  /**
   * Read the newest history pages of one Session, oldest event first.
   *
   * Pages walk backwards from the log end, so a long Session costs a bounded
   * number of reads instead of a full replay. The events feed the handoff brief
   * only; nothing here opens or changes the source Session.
   * @param sessionId - Session to read.
   * @returns the collected wire events oldest first, and whether the read
   *   stopped before the Session's first event.
   * @throws {Error} when the Session's history cannot be read.
   */
  async readSessionEvents(sessionId: string): Promise<{ events: any[]; partial: boolean }> {
    const collected: any[] = []
    let beforeSeq: number | undefined
    let partial = true
    for (let page = 0; page < HANDOFF_MAX_PAGES; page += 1) {
      const value = await this.call(() => this.ctx.remote.session.events({
        address: { kind: 'session', sessionId },
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages: HANDOFF_EVENT_PAGE,
      }))
      const records: any[] = Array.isArray(value?.records) ? value.records : []
      const events = records.map((record: any) => record?.event).filter(Boolean)
      if (events.length === 0) break
      collected.unshift(...events)
      const head = events[0]?.seq
      if (typeof head !== 'number' || head <= 0) {
        partial = false
        break
      }
      if (value?.hasMore !== true) {
        partial = false
        break
      }
      beforeSeq = head
    }
    return { events: collected, partial }
  }

  /**
   * Whether a card reached a terminal state and may be filed.
   *
   * A card with turns still queued or running has not reached one, even when
   * the visible turn already finished.
   * @param thread - ledger entry to check.
   * @returns true for a card whose every turn is done, failed, or stopped.
   */
  canFile(thread: Thread): boolean {
    if (hasActiveTurn(thread)) return false
    return currentTurn(thread)?.sessionContinues === undefined
  }

  /**
   * File a finished card away into its workspace folder.
   *
   * Filing is the user's own tidy-up action, so only a terminal card can be
   * filed; the card leaves the feed and the folder appears above it.
   * @param thread - terminal ledger entry to archive.
   */
  file(thread: Thread): void {
    if (thread.filed || !this.canFile(thread)) return
    thread.filed = true
    thread.filedAt = Date.now()
    thread.updatedAt = Date.now()
    this.clearDraft(`reply:${thread.id}`)
    this.emit()
    this.save()
  }

  /**
   * Put a filed card back into the task feed.
   *
   * Filing is reversible from the folder dialog: the card keeps its status,
   * report, and session, so restoring it is only a change of where it lives.
   * @param thread - filed ledger entry to bring back.
   */
  restore(thread: Thread): void {
    if (!thread.filed) return
    thread.filed = false
    thread.filedAt = undefined
    thread.updatedAt = Date.now()
    // Bring it back where the user is looking instead of its old slot deep in
    // the feed.
    this.threads = [thread, ...this.threads.filter(candidate => candidate.id !== thread.id)]
    // A restored card lands at the top of the feed; make sure its workspace is
    // in the filter so the card it just announced is actually on screen.
    this.revealWorkspaceForDispatch(thread.workspaceId)
    this.focusThread(thread)
    this.emit()
    this.save()
    this.notify(this.ctx.locale.bind(NS)('restored'))
  }

  // -- dispatch -----------------------------------------------------------

  /**
   * Record one dispatch and run it.
   *
   * The card joins the feed immediately; the returned promise settles when the
   * Session exists and the prompt was accepted, or when the dispatch failed.
   * @param options - target workspace and Session, task text, mode, and the
   * model, reasoning effort, and permission to install before prompting.
   * @returns the ledger entry for the new card and the turn that was admitted.
   */
  async dispatch(options: {
    workspaceId: string
    workspaceTitle: string
    task: string
    mode: Mode
    sessionId?: string
    /** Brief carried into a new Session; present only when the user picked a source. */
    handoff?: { text: string }
    /** Agent preset a new Session should compose; omitted uses the Host default. */
    agentPreset?: string
    /** Blank Session created while querying `@` / `/`; a new dispatch reuses it. */
    reuseSessionId?: string
    attachments?: readonly OutgoingAttachment[]
    /** Model, reasoning effort, and permission to install on the target Session before prompting. */
    controls?: DispatchControls
    /** Card title to use instead of the task's first line (todo runs pass the todo title). */
    displayTitle?: string
    /**
     * Observe the thread/turn as soon as they exist, before the Session work
     * settles. A todo launch uses this to bind its queued run even when the
     * dispatch later fails.
     */
    onThread?: (thread: Thread, turn: Turn) => void | Promise<void>
  }): Promise<{ thread: Thread; turnId?: string }> {
    // Every dispatch entry flows through here: the new card has to be visible
    // even when the task header still holds a search or a status filter.
    this.revealWorkspaceForDispatch(options.workspaceId)
    const now = Date.now()
    // Continuing a Session is the same act as the card's own 继续, so it lands
    // on the card that already owns that Session instead of opening another.
    if (options.mode === 'continue' && options.sessionId !== undefined) {
      const existing = this.cardForSession(options.sessionId)
      if (existing) {
        const appended = await this.appendTurn(existing, options)
        return { thread: appended.thread, turnId: appended.turn.id }
      }
    }
    const thread: Thread = {
      id: newId(),
      workspaceId: options.workspaceId,
      workspaceTitle: options.workspaceTitle,
      title: options.displayTitle !== undefined && options.displayTitle.trim().length > 0
        ? options.displayTitle.trim()
        : firstLine(options.task, 72),
      mode: options.mode,
      sessionId: options.mode === 'new' ? undefined : options.sessionId,
      ...(options.agentPreset === undefined || options.agentPreset.length === 0 ? {} : { agentPreset: options.agentPreset }),
      createdAt: now,
      updatedAt: now,
      turns: [this.createTurn(options.task, options)],
    }
    this.threads = [thread, ...this.threads].slice(0, MAX_THREADS)
    const first = thread.turns[0]
    if (first !== undefined) this.stampStart(thread, first)
    this.focusThread(thread, first === undefined ? undefined : { turnId: first.id })
    this.emit()
    this.save()
    if (first !== undefined && options.onThread !== undefined) {
      try {
        await options.onThread(thread, first)
      } catch (error: any) {
        this.failTurn(thread, first, error)
        throw error
      }
    }
    // Resolves once the Session exists and the prompt is accepted; a rejected
    // model or permission reaches the composer before it forgets the task.
    await this.run(thread, options)
    return { thread, turnId: first?.id }
  }

  /** One queued turn carrying a dispatch's text and attachments. */
  private createTurn(task: string, options: { attachments?: readonly OutgoingAttachment[] }): Turn {
    const attachments: AttachmentSummary[] = []
    for (const attachment of options.attachments ?? []) {
      attachments.push({
        kind: attachment.kind,
        name: attachment.name,
        bytes: attachment.bytes,
        ...(attachment.thumb === undefined ? {} : { thumb: attachment.thumb }),
      })
    }
    return {
      id: newId(),
      task,
      status: 'queued',
      createdAt: Date.now(),
      ...(attachments.length > 0 ? { attachments } : {}),
    }
  }

  /**
   * The card a continuation belongs to: the newest one still in the feed, else
   * the newest filed one, which comes back to the feed carrying the new turn.
   * @param sessionId - Session the continuation targets.
   * @returns the card to extend, or undefined when no card owns that Session.
   */
  private cardForSession(sessionId: string): Thread | undefined {
    const bound = this.threads.filter(thread => thread.sessionId === sessionId)
    if (bound.length === 0) return undefined
    const open = bound.filter(thread => !thread.filed)
    const pool = open.length > 0 ? open : bound
    const target = pool.reduce((best, thread) => (thread.updatedAt > best.updatedAt ? thread : best), pool[0] as Thread)
    if (target.filed) {
      target.filed = false
      target.filedAt = undefined
    }
    return target
  }

  /**
   * Move a card to the head of the feed, where the user just acted, and ask the
   * panel to show it.
   *
   * The card the user dispatched into is where their attention went: the panel
   * scrolls it into view and folds the answers of the cards around it.
   * @param thread - card the user acted on.
   */
  private moveToTop(thread: Thread, target?: { turnId?: string; queue?: boolean }): void {
    this.threads = [thread, ...this.threads.filter(candidate => candidate.id !== thread.id)]
    this.focusThread(thread, target)
  }

  /**
   * Point the panel at one card; a fresh nonce re-runs the fold and the scroll.
   * @param thread - card the user just acted on.
   * @param target - turn or queue strip to land on inside that card.
   */
  private focusThread(thread: Thread, target?: { turnId?: string; queue?: boolean }): void {
    this.focus = {
      threadId: thread.id,
      nonce: this.focusNonce += 1,
      ...(target?.turnId === undefined ? {} : { turnId: target.turnId }),
      ...(target?.queue === true ? { queue: true } : {}),
    }
  }

  /**
   * Where a card should land after the user sent one more turn.
   *
   * A prompt handed to an idle Session is the turn that starts next, so the
   * panel shows that turn; one sent while the card is already working waits in
   * the queue strip, and the panel shows the strip instead.
   * @param thread - card the turn was added to.
   * @param turn - the turn just recorded.
   * @returns the focus target inside the card.
   */
  private focusTurnOf(thread: Thread, turn: Turn): { turnId?: string; queue?: boolean } {
    return this.startsNext(thread, turn) ? { turnId: turn.id } : { queue: true }
  }

  /**
   * Whether a freshly added turn is the one this card starts next: nothing else
   * of the card is live or waiting in front of it.
   * @param thread - card that holds the turn.
   * @param turn - the turn just recorded.
   * @returns whether the Host will pick this turn up first.
   */
  private startsNext(thread: Thread, turn: Turn): boolean {
    return !thread.turns.some(candidate => candidate !== turn
      && (turnLive(candidate) || candidate.status === 'queued'))
  }

  /**
   * Stamp the clock of a turn that starts next, so the card shows it running
   * from the moment it is recorded instead of flashing a queue row before the
   * prompt call returns.
   * @param thread - card that holds the turn.
   * @param turn - the turn just recorded.
   */
  private stampStart(thread: Thread, turn: Turn): void {
    if (turn.startedAt === undefined && this.startsNext(thread, turn)) turn.startedAt = Date.now()
  }

  /** Record one more turn on an existing card and admit it. */
  private async appendTurn(thread: Thread, options: {
    workspaceId: string
    workspaceTitle: string
    task: string
    mode: Mode
    sessionId?: string
    handoff?: { text: string }
    agentPreset?: string
    attachments?: readonly OutgoingAttachment[]
    controls?: DispatchControls
    onThread?: (thread: Thread, turn: Turn) => void | Promise<void>
  }): Promise<{ thread: Thread; turn: Turn }> {
    const turn = this.createTurn(options.task, options)
    thread.turns.push(turn)
    trimTurns(thread)
    this.stampStart(thread, turn)
    thread.updatedAt = Date.now()
    this.moveToTop(thread, this.focusTurnOf(thread, turn))
    this.emit()
    this.save()
    try {
      if (!thread.sessionId) throw new Error('没有可用的会话')
      if (options.onThread !== undefined) await options.onThread(thread, turn)
      await this.startTurn(thread, turn, options)
    } catch (error: any) {
      this.failTurn(thread, turn, error)
      throw error
    }
    return { thread, turn }
  }

  private async run(thread: Thread, options: {
    workspaceId: string
    workspaceTitle: string
    task: string
    mode: Mode
    sessionId?: string
    handoff?: { text: string }
    agentPreset?: string
    reuseSessionId?: string
    attachments?: readonly OutgoingAttachment[]
    controls?: DispatchControls
  }): Promise<void> {
    const turn = currentTurn(thread)
    if (!turn) return
    try {
      let sessionId = thread.sessionId
      if (options.mode === 'new') {
        // A dispatch normally takes a fresh identity. A blank Session created
        // for `@` / `/` queries is the exception: it is this dispatch's own
        // draft, so it is reused (the Host accepts a blank Session id) and the
        // command state gathered there travels with the task.
        const freshId = mintSessionId()
        const wantedId = options.reuseSessionId ?? freshId
        try {
          sessionId = await this.ctx.sessions.create({
            workspaceId: options.workspaceId,
            sessionId: wantedId,
            ...(options.agentPreset === undefined || options.agentPreset.length === 0
              ? {}
              : { agentPreset: options.agentPreset }),
          })
        } catch (error) {
          if (options.reuseSessionId === undefined) throw error
          this.draftSessions.delete(options.workspaceId)
          sessionId = await this.ctx.sessions.create({
            workspaceId: options.workspaceId,
            sessionId: freshId,
            ...(options.agentPreset === undefined || options.agentPreset.length === 0
              ? {}
              : { agentPreset: options.agentPreset }),
          })
        }
        if (options.reuseSessionId !== undefined) this.draftSessions.delete(options.workspaceId)
      } else if (options.mode === 'fork') {
        if (!sessionId) sessionId = this.latestSessionId(options.workspaceId)
        if (!sessionId) throw new Error('没有可用的会话')
        sessionId = await this.ctx.sessions.fork({ sessionId })
      } else if (!sessionId) {
        sessionId = this.latestSessionId(options.workspaceId)
        if (!sessionId) throw new Error('没有可用的会话')
      }
      if (!sessionId) throw new Error('没有可用的会话')
      if (this.disposed) return

      thread.sessionId = sessionId
      // A Session with no title of its own falls back to its directory or id in
      // displayTitle, which for a fresh dispatch is the card's own workspace
      // name. Remember only a real title; the card title already names the task.
      thread.sessionTitle = realSessionTitle(this.sessionList().byId[sessionId]) ?? thread.sessionTitle
      thread.updatedAt = Date.now()
      this.emit()
      this.save()

      await this.startTurn(thread, turn, options)
    } catch (error: any) {
      this.failTurn(thread, turn, error)
      throw error
    }
  }

  /**
   * Admit one already-recorded turn: install the picked settings, build the
   * prompt, and hand it to the Host queue.
   *
   * The turn is `queued` until the Session's event stream reports its start;
   * admission and execution are the Host's own (native) queue, so a queued turn
   * survives the panel closing and shows up in the native queue strip.
   */
  private async startTurn(thread: Thread, turn: Turn, options: {
    task: string
    handoff?: { text: string }
    attachments?: readonly OutgoingAttachment[]
    controls?: DispatchControls
  }): Promise<void> {
    const sessionId = thread.sessionId
    if (!sessionId) throw new Error('没有可用的会话')
    await this.applyControls(sessionId, options.controls)
    const text = this.composeDispatch({ task: options.task, handoff: options.handoff })
    const content = await this.promptContent(sessionId, text, options.attachments)
    const requestId = newId()
    // A prompt handed to an idle Session runs next, so its clock starts now and
    // the card shows it running without a queue flash; one behind another turn
    // starts only when that turn's own `user/message` names it. The Session's
    // own status covers a turn another client is running right now.
    const solo = this.startsNext(thread, turn) && !this.sessionRunning(sessionId)
    turn.requestId = requestId
    turn.status = 'queued'
    turn.report = undefined
    turn.error = undefined
    turn.startedAt = solo ? (turn.startedAt ?? Date.now()) : undefined
    turn.endedAt = undefined
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    await this.call(() => this.ctx.remote.session.prompt({
      sessionId,
      requestId,
      mode: 'queue',
      content,
    }))
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    this.ensureTracking(thread)
  }

  /**
   * Compose the turn text: the handoff brief, then what the human typed.
   *
   * This is the only place the board puts anything in front of a prompt. With
   * no brief the text is the user's own, byte for byte; with one the brief is
   * self-framed and the task follows it, so the model never mistakes carried
   * context for the current instruction.
   * @param options - task text and, when the user picked a source Session, its brief.
   * @returns prompt text.
   */
  private composeDispatch(options: {
    task: string
    handoff?: { text: string }
  }): string {
    if (!options.handoff) return options.task
    return [options.handoff.text, '', options.task].join('\n')
  }

  /**
   * Build the prompt content for one turn: the text, then every attachment.
   *
   * Images the prompt accepts travel inline as image parts, so they need no
   * Session beforehand and no upload round trip. Any other file is staged
   * through the Session-scoped upload service and cited by its receipt, which
   * is the only form a non-image attachment can take.
   * @param sessionId - Session that owns the upload receipts.
   * @param text - prompt text placed first.
   * @param attachments - staged attachments, in the order the user added them.
   * @returns prompt content parts.
   * @throws {Error} when a file cannot be staged, so the card reports it.
   */
  private async promptContent(
    sessionId: string,
    text: string,
    attachments: readonly OutgoingAttachment[] | undefined,
  ): Promise<any[]> {
    const parts: any[] = [{ type: 'text', text }]
    for (const attachment of attachments ?? []) {
      if (attachment.kind === 'image' && typeof attachment.data === 'string' && attachment.data.length > 0) {
        parts.push({
          type: 'image',
          mediaType: attachment.mediaType ?? 'image/png',
          data: attachment.data,
          ...(attachment.name.length > 0 ? { name: attachment.name } : {}),
        })
        continue
      }
      if (!attachment.blob) throw new Error(`附件「${attachment.name}」没有内容`)
      // Optional service: a profile without it still sends images inline.
      const upload = this.ctx.get?.('fileUpload')
      if (!upload || typeof upload.upload !== 'function') {
        throw new Error('当前 DSH 版本不支持文件附件；图片仍可直接发送')
      }
      const uploaded = await this.call(() => upload.upload(sessionId, attachment.blob as Blob, attachment.name))
      if (uploaded?.receiptId === undefined) throw new Error(`附件「${attachment.name}」上传失败`)
      parts.push({ type: 'file', receiptId: uploaded.receiptId })
    }
    return parts
  }

  /**
   * Send one reply into a card's Session.
   *
   * A reply runs on the Session's own settings: the card's pills change those
   * directly, so a reply never carries a pick of its own.
   * @param thread - card the reply continues.
   * @param text - the reply text.
   * @param attachments - files staged in the reply box.
   */
  async reply(thread: Thread, text: string, attachments?: readonly OutgoingAttachment[]): Promise<void> {
    const content = text.trim()
    if (!thread.sessionId) {
      this.setError('这条记录还没有会话')
      return
    }
    if (content.length === 0 && (attachments ?? []).length === 0) return
    // A reply is another dispatch into this workspace; it must not be filtered out.
    this.revealWorkspaceForDispatch(thread.workspaceId)
    const turn = this.createTurn(content.length === 0 ? '请看附件。' : content, { attachments })
    thread.turns.push(turn)
    trimTurns(thread)
    this.stampStart(thread, turn)
    thread.updatedAt = Date.now()
    this.moveToTop(thread, this.focusTurnOf(thread, turn))
    this.emit()
    this.save()
    try {
      await this.startTurn(thread, turn, { task: turn.task, attachments })
    } catch (error: any) {
      this.failTurn(thread, turn, error)
    }
  }

  /**
   * Answer the pending approval of one Session from the board.
   *
   * The Session UI publishes the forwarded request as this pending interaction,
   * so settling it here is the same act as answering in the composer: the Host
   * receives the decision and the waiting turn continues.
   */
  async answerApproval(thread: Thread, pending: any, decision: 'allowed-once' | 'rejected'): Promise<void> {
    await this.settlePending(thread, () => pending.answer(decision))
  }

  /** Submit one structured answer batch for the pending question of a Session. */
  async answerQuestion(thread: Thread, pending: any, answers: readonly { id: string; selected: readonly string[]; custom?: string }[]): Promise<void> {
    await this.settlePending(thread, () => pending.answer({ answers }))
  }

  private async settlePending(thread: Thread, settle: () => Promise<unknown>): Promise<void> {
    try {
      await settle()
    } catch (error: any) {
      this.setError(errorMessage(error))
      return
    }
    thread.pendingKey = undefined
    const turn = liveTurn(thread) ?? currentTurn(thread)
    if (turn) {
      turn.status = 'running'
      turn.startedAt ??= turn.createdAt
    }
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    this.ensureTracking(thread)
  }

  /**
   * Stop what this card is doing: interrupt the running turn and withdraw the
   * prompts of this card that are still queued.
   *
   * The Host's cancel keeps its inbox, so without withdrawing them the next
   * queued turn would start the moment the current one is interrupted. Only
   * rows whose `rpcId` is one of this card's requests are touched.
   */
  stop(thread: Thread): void {
    const turn = liveTurn(thread)
    const continued = currentTurn(thread)?.sessionContinues !== undefined
    const running = turn !== undefined || continued
    if (turn) {
      turn.status = 'stopped'
      turn.endedAt = Date.now()
    }
    // The card's own turn already ended, so stopping here means stopping the
    // Session turn that outlived it; the card then settles on its own failure.
    if (continued) delete currentTurn(thread)?.sessionContinues
    thread.pendingKey = undefined
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    void this.dropQueuedTurns(thread)
    if (running && thread.sessionId) {
      void this.ctx.remote.session.cancel({ sessionId: thread.sessionId }).catch(() => undefined)
    }
  }

  /** Withdraw one still-queued turn, from its own row in the card. */
  cancelQueuedTurn(thread: Thread, turn: Turn): void {
    if (turn.status !== 'queued') return
    void this.dropTurns(thread, [turn])
  }

  /**
   * Promote one queued prompt into the turn that is running now.
   *
   * The Host moves the row from `next-turn` to `next-step`, and its prompt
   * arrives as a `user/message` inside the running turn instead of opening a
   * new one. The record stays in the ledger until that message says where the
   * Host put it: if the turn ends first the row becomes a normal next turn,
   * and the same record has to become that turn instead of disappearing.
   * @param thread - card that owns both the running turn and the queued prompt.
   * @param turn - still-queued turn to insert into the running turn.
   */
  async steerQueuedTurn(thread: Thread, turn: Turn): Promise<void> {
    const sessionId = thread.sessionId
    if (turn.status !== 'queued' || turn.steering === true || sessionId === undefined) return
    if (liveTurn(thread) === undefined) {
      this.notify(this.ctx.locale.bind(NS)('steerUnavailable'))
      return
    }
    const rows = await this.readQueue(sessionId)
    const row = rows?.find((item: any) => turn.requestId !== undefined && item.rpcId === turn.requestId)
    if (row === undefined) {
      this.notify(this.ctx.locale.bind(NS)('steerGone'))
      return
    }
    // Mark the row before the call: the Host can apply the move and emit the
    // `user/message` before this promise resolves, and the fold has to see the
    // row as promoted rather than claim it as a brand-new turn.
    turn.steering = true
    turn.steerAtTurn = this.agentTurns.get(thread.id) ?? null
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    try {
      await this.call(() => this.ctx.remote.session.updateQueue({
        sessionId,
        itemId: row.id,
        action: { kind: 'steer' },
      }))
    } catch {
      // The Host refuses once the turn no longer accepts steering; the prompt
      // is still queued, so the card keeps it there and says why.
      if (thread.turns.includes(turn)) {
        turn.steering = false
        turn.steerAtTurn = undefined
        thread.updatedAt = Date.now()
        this.emit()
        this.save()
        this.notify(this.ctx.locale.bind(NS)('steerUnavailable'))
      }
      return
    }
  }

  /** Cancel this card's still-queued prompts in the Host inbox. */
  private async dropQueuedTurns(thread: Thread): Promise<void> {
    await this.dropTurns(thread, thread.turns.filter(turn => turn.status === 'queued'))
  }

  /**
   * Withdraw the given turns from the Host inbox and close them.
   *
   * A row that already started or disappeared is still closed here; only rows
   * this card admitted are addressed.
   */
  private async dropTurns(thread: Thread, turns: readonly Turn[]): Promise<void> {
    if (turns.length === 0) {
      if (!hasActiveTurn(thread)) this.releaseTracking(thread)
      return
    }
    const rows = thread.sessionId === undefined ? null : await this.readQueue(thread.sessionId)
    const withdrawn = new Set<Turn>()
    for (const turn of turns) {
      const row = rows?.find((item: any) => turn.requestId !== undefined && item.rpcId === turn.requestId)
      if (row !== undefined && thread.sessionId !== undefined) {
        try {
          await this.call(() => this.ctx.remote.session.updateQueue({
            sessionId: thread.sessionId,
            itemId: row.id,
            action: { kind: 'remove' },
          }))
          // The Host no longer holds this prompt, so it can never start: the
          // row leaves the card instead of closing into a stopped turn.
          withdrawn.add(turn)
          continue
        } catch (error: any) {
          // The row may have started or gone already; the card still closes it.
          turn.error = errorMessage(error)
        }
      }
      turn.status = 'stopped'
      turn.endedAt = Date.now()
    }
    if (withdrawn.size > 0) {
      const kept = thread.turns.filter(turn => !withdrawn.has(turn))
      if (kept.length === 0) {
        this.remove(thread)
        return
      }
      thread.turns = kept
    }
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    if (!hasActiveTurn(thread)) this.releaseTracking(thread)
  }

  /** Pending inbox rows of one Session, or null when it has no live Agent. */
  private async readQueue(sessionId: string): Promise<any[] | null> {
    try {
      const state = await this.call(() => this.ctx.remote.session.state({ sessionId }))
      return Array.isArray(state?.queue) ? state.queue : null
    } catch {
      return null
    }
  }

  /**
   * Run the shown turn again.
   *
   * Three cases, split by what the Session actually holds. No Session at all: the
   * card never ran, so it is replaced by a fresh dispatch. A landed turn: the ask
   * is already in the transcript, so a short continuation turn follows it and the
   * failed turn keeps its report and error. An ask that never landed: the Session
   * has nothing to continue, so the same prompt travels again.
   * @param thread - card whose shown turn failed or was stopped.
   */
  retry(thread: Thread): void {
    const turn = shownTurn(thread)
    if (!turn) return
    // A Session still working would take this retry as a queued turn behind the
    // work it is already doing, asking for the same thing twice.
    if (thread.sessionId !== undefined && this.sessionRunning(thread.sessionId)) {
      this.notify(this.ctx.locale.bind(NS)('retryWhileRunning'))
      return
    }
    // Retrying continues this card's workspace; show it again in the feed.
    this.revealWorkspaceForDispatch(thread.workspaceId)
    if (!thread.sessionId) {
      const mode: Mode = thread.mode
      const options = {
        workspaceId: thread.workspaceId,
        workspaceTitle: thread.workspaceTitle,
        task: turn.task,
        mode,
        sessionId: thread.sessionId,
        ...(thread.agentPreset === undefined ? {} : { agentPreset: thread.agentPreset }),
      }
      this.remove(thread)
      // Retrying is the user's own action on a card they already have: a
      // failure belongs to the card, which `run` reports.
      void this.dispatch(options).catch(() => undefined)
      return
    }
    if (turnLanded(turn)) {
      // The ask is already in the Session's transcript. Re-sending it would put
      // the same instruction in twice and leave the model to work out which
      // steps are done; a continuation turn states only the remaining work.
      const resume = this.createTurn(resumePrompt(turn), {})
      resume.resumeOf = turn.id
      thread.turns.push(resume)
      trimTurns(thread)
      this.stampStart(thread, resume)
      thread.updatedAt = Date.now()
      this.moveToTop(thread, { turnId: resume.id })
      this.emit()
      this.save()
      void this.startTurn(thread, resume, { task: resume.task })
        .catch((error: any) => this.failTurn(thread, resume, error))
      return
    }
    // Nothing reached the Session, so the same ask has to travel again. Its
    // attachments do not: the ledger kept their names and sizes only, and those
    // bytes lived in the composer that already sent them.
    if ((turn.attachments?.length ?? 0) > 0) this.notify(this.ctx.locale.bind(NS)('retryAttachmentsLost'))
    turn.status = 'queued'
    turn.report = undefined
    turn.error = undefined
    turn.requestId = undefined
    turn.agentTurn = undefined
    turn.startedAt = undefined
    turn.endedAt = undefined
    thread.pendingKey = undefined
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    void this.startTurn(thread, turn, { task: turn.task })
      .catch((error: any) => this.failTurn(thread, turn, error))
  }

  remove(thread: Thread): void {
    this.releaseTracking(thread)
    for (const turn of thread.turns) {
      this.forgetLive(thread, turn)
      this.replyOpen.delete(this.liveKey(thread, turn))
    }
    this.allTurnsOpen.delete(thread.id)
    const poll = this.inputPolls.get(thread.id)
    if (poll !== undefined) window.clearTimeout(poll)
    this.inputPolls.delete(thread.id)
    this.clearDraft(`reply:${thread.id}`)
    this.threads = this.threads.filter(candidate => candidate.id !== thread.id)
    this.emit()
    this.save()
  }

  /** Unsent input one composer left behind, by draft key. */
  draftOf(key: string): DraftState | undefined {
    return this.drafts.get(key)
  }

  /**
   * Remember one composer's input while the panel is closed.
   *
   * Drafts live on the board, not in the component: switching panels unmounts
   * the composer, and attachments (including pasted screenshots and file
   * contents) cannot be rebuilt from the ledger.
   * @param key - `composer`, or `reply:<thread id>` for a card's reply box.
   * @param draft - text, attachments, and the picks that belong to this draft.
   */
  saveDraft(key: string, draft: DraftState): void {
    this.drafts.set(key, { ...draft, attachments: [...draft.attachments] })
  }

  /** Drop one draft once it was sent, or its box closed. */
  clearDraft(key: string): void {
    this.drafts.delete(key)
  }

  private async call<T>(operation: () => Promise<any>): Promise<any> {
    const result = await operation()
    if (result && result.ok === false) {
      const error = result.error
      throw new Error(error?.message ?? error?.code ?? 'remote call failed')
    }
    if (result && result.ok === true) return result.value
    return result
  }

  // -- tracking -----------------------------------------------------------

  /**
   * Keep one card's turns in step with its Session.
   *
   * Turns are attributed from the Session's event stream, not from `wait`
   * windows: the Host drains queued follow-ups without ever reporting idle
   * between them, so one window can hold several turns.
   */
  private ensureTracking(thread: Thread): void {
    if (this.disposed || thread.sessionId === undefined) return
    if (!hasActiveTurn(thread)) {
      this.releaseTracking(thread)
      return
    }
    if (!this.watches.has(thread.id)) void this.followEvents(thread).catch(() => undefined)
    this.ensureQueuePoll(thread)
  }

  /** Stop the event stream and queue probe of one card. */
  private releaseTracking(thread: Thread): void {
    const token = this.watches.get(thread.id)
    if (token) {
      token.cancelled = true
      token.abort.abort()
    }
    this.watches.delete(thread.id)
    const poll = this.queuePolls.get(thread.id)
    if (poll !== undefined) window.clearTimeout(poll)
    this.queuePolls.delete(thread.id)
    this.activeTurn.delete(thread.id)
    this.foreignPrompt.delete(thread.id)
    this.agentTurns.delete(thread.id)
  }

  /**
   * Follow one Session's durable events and fold them into the card's turns.
   *
   * A dropped stream is reopened from its tail while the card still has live
   * turns; after the retry budget the running turn reports the failure instead
   * of leaving the card spinning.
   */
  private async followEvents(thread: Thread): Promise<void> {
    const sessionId = thread.sessionId
    if (!sessionId) return
    const token = { cancelled: false, abort: new AbortController() }
    this.watches.set(thread.id, token)
    let attempts = 0
    try {
      while (!this.disposed && !token.cancelled) {
        let ended = false
        try {
          const stream = this.ctx.remote.session.follow({
            address: { kind: 'session', sessionId },
            activate: true,
            maxMessages: FOLLOW_TAIL_MESSAGES,
            turnWindow: { minMessages: 1, minTurns: 4 },
          }, token.abort.signal)
          for await (const frame of stream) {
            if (this.disposed || token.cancelled) return
            if (frame?.type === 'snapshot') {
              const records: any[] = Array.isArray(frame.records) ? frame.records : []
              for (const record of records) this.consumeTurnEvent(thread, record?.event)
              continue
            }
            if (frame?.type === 'event') this.consumeTurnEvent(thread, frame.event)
          }
          ended = true
        } catch (error: any) {
          if (this.disposed || token.cancelled) return
          attempts += 1
          if (attempts > FOLLOW_RETRIES) throw error
        }
        if (!ended) await sleep(500 * attempts)
        if (!hasActiveTurn(thread)) return
        attempts += 1
        if (attempts > FOLLOW_RETRIES) throw new Error('会话事件流已断开')
        await sleep(500 * attempts)
      }
    } catch (error: any) {
      if (!token.cancelled && !this.disposed) this.markStreamFailed(thread, error)
    } finally {
      if (this.watches.get(thread.id) === token) this.watches.delete(thread.id)
    }
  }

  /** Key of one turn's transient process and answer state. */
  private liveKey(thread: Thread, turn: Turn): string {
    return `${thread.id}:${turn.id}`
  }

  /** Create one turn's transient state on first use. */
  private processOf(thread: Thread, turn: Turn): TurnProcess {
    const key = this.liveKey(thread, turn)
    const known = this.processes.get(key)
    if (known !== undefined) return known
    const created: TurnProcess = { rows: [], byId: new Map(), rev: 0, dropped: 0 }
    this.processes.set(key, created)
    return created
  }

  /** The board panel is on screen again: the away window ends after this render. */
  notePanelShown(): void {
    this.awaySince = null
  }

  /** The board panel left the screen: remember when, for turns that finish meanwhile. */
  notePanelHidden(): void {
    this.awaySince = Date.now()
  }

  /**
   * Whether a turn finished while the panel was off screen.
   *
   * Such a turn opens when the user comes back even if it had been folded
   * before, because a finished answer is the reason the card exists; turns that
   * finished while the panel was visible keep whatever the user chose.
   * @param turn - turn asked about.
   * @returns whether the turn finished after the panel went away.
   */
  finishedWhileAway(turn: Turn): boolean {
    return this.awaySince !== null && turn.endedAt !== undefined && turn.endedAt > this.awaySince
  }

  /**
   * Height of the process viewport, as last dragged.
   * @returns the saved height, or the built-in default before the first drag.
   */
  liveHeight(): number {
    return this.ui.liveHeight ?? DEFAULT_LIVE_HEIGHT
  }

  /**
   * Remember the process viewport height.
   * @param height - requested height in CSS pixels; clamped to the allowed range.
   */
  setLiveHeight(height: number): void {
    const next = clampLiveHeight(height)
    if (next === this.ui.liveHeight) return
    this.ui = { ...this.ui, liveHeight: next }
    this.save()
  }

  /**
   * Fold state of one turn's answer, as last shown.
   * @param thread - card owning the turn.
   * @param turn - turn whose answer is asked about.
   * @returns the state kept while the panel was closed, or undefined when never shown.
   */
  replyOpenOf(thread: Thread, turn: Turn): boolean | undefined {
    return this.replyOpen.get(this.liveKey(thread, turn))
  }

  /**
   * Remember one turn's answer fold state.
   * @param thread - card owning the turn.
   * @param turn - turn whose answer changed.
   * @param open - whether the answer is shown.
   */
  setReplyOpen(thread: Thread, turn: Turn, open: boolean): void {
    this.replyOpen.set(this.liveKey(thread, turn), open)
  }

  /**
   * Whether one card shows all of its turns.
   * @param thread - card asked about.
   * @returns the state kept while the panel was closed, or undefined when never shown.
   */
  allTurnsOf(thread: Thread): boolean | undefined {
    return this.allTurnsOpen.get(thread.id)
  }

  /**
   * Remember whether one card shows all of its turns.
   * @param thread - card that changed.
   * @param open - whether every turn is shown.
   */
  setAllTurns(thread: Thread, open: boolean): void {
    this.allTurnsOpen.set(thread.id, open)
  }

  /**
   * Live feed of one turn, for its card.
   * @param thread - card owning the turn.
   * @param turn - running turn.
   * @returns the rows kept so far and their revision; empty once the turn ended.
   */
  processView(thread: Thread, turn: Turn): { rows: ProcessRow[]; rev: number; dropped: number; activityAt?: number } {
    const state = this.processes.get(this.liveKey(thread, turn))
    return state === undefined
      ? { rows: [], rev: 0, dropped: 0 }
      : {
          rows: state.rows,
          rev: state.rev,
          dropped: state.dropped,
          ...(state.activityAt === undefined ? {} : { activityAt: state.activityAt }),
        }
  }

  /**
   * Prose of a turn that waits on the user, for the card to show with the
   * request.
   *
   * A waiting turn's text is folded by log sequence exactly like a finished
   * one, but its answer is only assembled at `turn/end`; the process feed keeps
   * one flattened line per step. This returns the newest block as written, plus
   * the block before it when the newest is only a lead-in, so the person
   * answering reads the reasoning the options refer to instead of the question
   * alone. A Session reopened later refills the same map from the stream's
   * replayed tail.
   * @param thread - card owning the turn.
   * @param turn - turn waiting on the user.
   * @returns the prose to show, or an empty string when the turn wrote none.
   */
  pendingContext(thread: Thread, turn: Turn): string {
    const parts = this.answerText.get(this.liveKey(thread, turn))
    if (parts === undefined || parts.size === 0) return ''
    const texts = [...parts.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([, text]) => text.trim())
      .filter(text => text.length > 0)
    const newest = texts.at(-1)
    if (newest === undefined) return ''
    const previous = texts.length > 1 ? texts.at(-2) : undefined
    if (newest.length < CONTEXT_LEADIN_CHARS && previous !== undefined && previous.length > newest.length) {
      return `${previous}\n\n${newest}`
    }
    return newest
  }

  /**
   * The turn a live event belongs to.
   *
   * A reopened stream replays earlier turns; the card's active turn alone would
   * attribute their tool calls to the one running now, so an event at or before
   * the turn's own prompt is ignored.
   * @param thread - card the event arrived on.
   * @param event - durable Session event.
   * @returns the owning turn, or undefined when it is not a live turn of this card.
   */
  private turnOfLiveEvent(thread: Thread, event: any): Turn | undefined {
    // `turnOfEvent` already owns attribution: the turn the card admitted, the
    // event's own agent turn, or the only open turn after its prompt. Live
    // folding adds one guard — an event at or before the turn's own prompt is a
    // replay of an earlier turn, whatever `activeTurn` happens to be now.
    const turn = this.turnOfEvent(thread, event)
    if (turn === undefined || !turnActive(turn)) return undefined
    const seq = typeof event?.seq === 'number' ? event.seq : undefined
    if (seq !== undefined && typeof turn.promptSeq === 'number' && seq <= turn.promptSeq) return undefined
    // A turn opened before the card saw its `turn/start` (the opening page is cut
    // by message count) carries the previous agent turn number. The sequence
    // guard above already placed the event inside this turn, so only distrust
    // the number when there is no prompt position to fall back on: an event
    // after the turn's own clock is newer than anything it replays.
    const agentTurn = event?.data?.turn
    if (typeof agentTurn === 'number' && typeof turn.agentTurn === 'number' && agentTurn !== turn.agentTurn
      && typeof turn.promptSeq !== 'number') {
      const time = typeof event?.time === 'number' ? event.time : undefined
      if (time === undefined || time < turnAnchor(turn)) return undefined
    }
    return turn
  }

  /** Append one row, dropping the oldest beyond the cap from the view only. */
  private appendProcessRow(state: TurnProcess, row: ProcessRow): void {
    state.rows.push(row)
    // `byId` keeps every row of the turn: a replayed event for a row that has
    // already scrolled out must not be appended again at the bottom.
    state.byId.set(row.id, row)
    state.rev += 1
    if (state.rows.length > LIVE_ROW_LIMIT) {
      state.rows.shift()
      state.dropped += 1
    }
  }

  /** Fold one `tool/call` into the running turn's feed. */
  private foldToolCall(thread: Thread, event: any): void {
    const turn = this.turnOfLiveEvent(thread, event)
    if (turn === undefined || !turnActive(turn)) return
    const data = event?.data ?? {}
    const callId = typeof data.callId === 'string' ? data.callId : ''
    const name = typeof data.name === 'string' ? data.name : ''
    if (callId === '' || name === '') return
    const state = this.processOf(thread, turn)
    if (state.byId.has(callId)) return
    this.appendProcessRow(state, {
      id: callId,
      kind: 'tool',
      name,
      summary: name === 'todo_write' ? this.todoCallSummary(thread, data.arguments) : toolCallDetail(name, data.arguments),
      status: 'running',
      startedAt: typeof event.time === 'number' ? event.time : Date.now(),
      ...(typeof event.seq === 'number' ? { callSeq: event.seq } : {}),
    })
    state.activityAt = typeof event.time === 'number' ? event.time : Date.now()
    this.liveRev += 1
    this.emit()
  }

  /**
   * Summary of one `todo_write` call: progress, the active item, and how the
   * list changed since this card's previous write.
   * @param thread - card owning the turn.
   * @param raw - the call's raw arguments.
   * @returns one bounded summary line.
   */
  private todoCallSummary(thread: Thread, raw: any): string {
    let args: any
    try {
      args = typeof raw === 'string' ? JSON.parse(raw) : undefined
    } catch {
      return toolCallDetail('todo_write', raw)
    }
    const items = Array.isArray(args?.todos) ? args.todos.filter((item: any) => item !== null && typeof item === 'object') : []
    if (items.length === 0) return toolCallDetail('todo_write', raw)
    const current = items
      .map((item: any) => ({
        content: typeof item.content === 'string' ? item.content.trim() : '',
        status: typeof item.status === 'string' ? item.status : 'pending',
      }))
      .filter((item: { content: string }) => item.content !== '')
    if (current.length === 0) return toolCallDetail('todo_write', raw)
    const t = this.ctx.locale.bind(NS)
    const done = current.filter((item: { status: string }) => item.status === 'completed').length
    const active = current.find((item: { status: string }) => item.status === 'in_progress')
    const progress = t('processTodoProgress', { done, total: current.length })
    const head = active === undefined ? progress : `${progress} · ${oneLineText(active.content, 60)}`
    const previous = this.todoLists.get(thread.id)
    const changes: string[] = []
    if (previous !== undefined && previous.length > 0) {
      const before = new Map(previous.map(item => [item.content, item.status]))
      const seen = new Set<string>()
      let added = 0
      let updated = 0
      for (const item of current) {
        seen.add(item.content)
        const old = before.get(item.content)
        if (old === undefined) added += 1
        else if (old !== item.status) updated += 1
      }
      let removed = 0
      for (const item of previous) if (!seen.has(item.content)) removed += 1
      if (added > 0) changes.push(t('processTodoAdded', { n: added }))
      if (updated > 0) changes.push(t('processTodoUpdated', { n: updated }))
      if (removed > 0) changes.push(t('processTodoRemoved', { n: removed }))
    }
    this.todoLists.set(thread.id, current)
    const suffix = changes.length > 0 ? ` · ${changes.join(' · ')}` : ''
    return oneLineText(`${head}${suffix}`, LIVE_SUMMARY_CHARS * 2)
  }

  /** Settle the feed row one `tool/result` answers. */
  private foldToolResult(thread: Thread, event: any): void {
    const data = event?.data ?? {}
    const callId = typeof data.message?.toolCallId === 'string' ? data.message.toolCallId : ''
    if (callId === '') return
    const turn = this.turnOfLiveEvent(thread, event)
    let state = turn === undefined ? undefined : this.processes.get(this.liveKey(thread, turn))
    if (state === undefined) {
      // The result may belong to a turn the stream already closed, or the call
      // landed before its own `tool/call`; keep the card's newest state.
      for (const [key, candidate] of this.processes) {
        if (!key.startsWith(`${thread.id}:`) || !candidate.byId.has(callId)) continue
        state = candidate
        break
      }
    }
    if (state === undefined) return
    const row = state.byId.get(callId)
    if (row === undefined) return
    row.status = data.message?.isError === true ? 'error' : 'ok'
    row.endedAt = typeof event.time === 'number' ? event.time : Date.now()
    if (typeof event.seq === 'number') row.resultSeq = event.seq
    // A patch or file mutation may only name its files in the result metadata;
    // fill an empty summary from there so the row still says what it touched.
    if (row.kind === 'tool' && row.summary === '') {
      const diffs: any[] = Array.isArray(data.meta?.diffs) ? data.meta.diffs : []
      const paths = [...new Set(diffs.map(diff => (typeof diff?.path === 'string' ? diff.path : '')))]
        .filter(path => path !== '')
      if (paths.length > 0) {
        row.summary = oneLineText(paths.length > 1 ? `${paths[0]} +${paths.length - 1}` : paths[0], LIVE_SUMMARY_CHARS)
      }
    }
    state.activityAt = row.endedAt
    state.rev += 1
    this.liveRev += 1
    this.emit()
  }

  /**
   * Fold one step's prose into a running turn.
   *
   * Every text block is kept by log sequence: the answer is assembled from them
   * when the turn ends, because the loop's last message is sometimes only a
   * closing sentence while the body travelled beside the last tool call.
   */
  private foldAnswerText(thread: Thread, event: any): void {
    const text = assistantTextOf(event)
    if (text === '') return
    const turn = this.turnOfLiveEvent(thread, event)
    if (turn === undefined || !turnActive(turn)) return
    const seq = typeof event.seq === 'number' ? event.seq : -1
    const key = this.liveKey(thread, turn)
    let parts = this.answerText.get(key)
    if (parts === undefined) {
      parts = new Map()
      this.answerText.set(key, parts)
    }
    if (seq >= 0 && parts.has(seq)) return
    if (seq >= 0) parts.set(seq, text)
    else parts.set(parts.size, text)
    const state = this.processOf(thread, turn)
    const noteId = `note:${seq >= 0 ? seq : `x${state.rows.length}`}`
    if (!state.byId.has(noteId)) {
      this.appendProcessRow(state, {
        id: noteId,
        kind: 'note',
        name: '',
        summary: oneLineText(text, LIVE_SUMMARY_CHARS * 2),
        status: 'ok',
        startedAt: typeof event.time === 'number' ? event.time : Date.now(),
      })
    }
    state.activityAt = typeof event.time === 'number' ? event.time : Date.now()
    this.liveRev += 1
    this.emit()
  }

  /** Fold one assistant message: its reasoning line, then its prose line. */
  private foldAssistantMessage(thread: Thread, event: any): void {
    const parts = assistantPartsOf(event)
    if (parts.reasoning !== '') this.foldReasoning(thread, event, parts.reasoning)
    if (parts.text !== '') this.foldAnswerText(thread, event)
  }

  /** Append the "思考" row of one assistant message, readable on demand. */
  private foldReasoning(thread: Thread, event: any, reasoning: string): void {
    const turn = this.turnOfLiveEvent(thread, event)
    if (turn === undefined || !turnActive(turn)) return
    const seq = typeof event.seq === 'number' ? event.seq : -1
    const state = this.processOf(thread, turn)
    const id = `note:r:${seq >= 0 ? seq : `x${state.rows.length}`}`
    if (state.byId.has(id)) return
    this.appendProcessRow(state, {
      id,
      kind: 'note',
      name: '',
      summary: oneLineText(reasoning, LIVE_SUMMARY_CHARS * 2),
      status: 'ok',
      startedAt: typeof event.time === 'number' ? event.time : Date.now(),
      ...(seq >= 0 ? { bodySeq: seq } : {}),
      body: 'reasoning',
    })
    state.activityAt = typeof event.time === 'number' ? event.time : Date.now()
    this.liveRev += 1
    this.emit()
  }

  /** Append one injected-context row of the running turn. */
  private foldContextRow(thread: Thread, event: any): void {
    const turn = liveTurn(thread)
    const seq = typeof event.seq === 'number' ? event.seq : -1
    if (turn === undefined || !turnActive(turn) || seq < 0) return
    const state = this.processOf(thread, turn)
    const id = `ctx:${seq}`
    if (state.byId.has(id)) return
    const text = userMessageTextOf(event)
    const source = contextSourceSummary(event.data?.source)
    this.appendProcessRow(state, {
      id,
      kind: 'context',
      name: '',
      summary: source !== '' ? source : oneLineText(text, LIVE_SUMMARY_CHARS * 2),
      status: 'ok',
      startedAt: typeof event.time === 'number' ? event.time : Date.now(),
      bodySeq: seq,
      body: 'context',
    })
    state.activityAt = typeof event.time === 'number' ? event.time : Date.now()
    this.liveRev += 1
    this.emit()
  }

  /**
   * Answer text of one turn from its folded prose.
   *
   * The last block is the answer unless it is a short closing sentence that
   * merely signs off what an earlier block already said — the shape a model
   * produces when it writes the body beside a `present` or `ask_user_question`
   * call and then ends with one line.
   * @returns the answer, or an empty string when the turn wrote none.
   */
  private collectAnswer(thread: Thread, turn: Turn): string {
    const parts = this.answerText.get(this.liveKey(thread, turn))
    if (parts === undefined || parts.size === 0) return ''
    return answerFromBlocks(parts)
  }

  /** Drop one turn's transient feed and answer state. */
  private forgetLive(thread: Thread, turn: Turn): void {
    const key = this.liveKey(thread, turn)
    if (this.processes.delete(key)) this.liveRev += 1
    this.answerText.delete(key)
  }

  /** Fold one durable Session event into the card's turns. */
  private consumeTurnEvent(thread: Thread, event: any): void {
    if (!event || typeof event.type !== 'string') return
    if (event.type === 'turn/start') {
      const agentTurn = event.data?.turn
      if (typeof agentTurn === 'number') this.agentTurns.set(thread.id, agentTurn)
      return
    }
    if (event.type === 'user/message') {
      const source = event.data?.source
      const rpcId = source?.rpcId
      // A steered prompt arrives inside the running turn, without a new
      // `turn/start`. The agent turn the card had seen when the steer was
      // accepted tells the two cases apart, so a promoted row never turns into
      // a second card turn while the Host put it inside the current one.
      const steered = typeof rpcId === 'string'
        ? thread.turns.find(candidate => candidate.requestId === rpcId && candidate.steering === true)
        : undefined
      if (steered !== undefined && steered.steerAtTurn === (this.agentTurns.get(thread.id) ?? null)) {
        const live = liveTurn(thread)
        if (live !== undefined && live !== steered) {
          live.steers = [...(live.steers ?? []), { text: steered.task, at: typeof event.time === 'number' ? event.time : Date.now() }]
          thread.turns = thread.turns.filter(candidate => candidate !== steered)
          thread.updatedAt = Date.now()
          this.emit()
          this.save()
          return
        }
      }
      const turn = typeof rpcId === 'string'
        ? thread.turns.find(candidate => candidate.requestId === rpcId)
        : undefined
      if (!turn) {
        // A prompt a person sent opens its own turn; its output must not land in
        // one of this card's turns. Runtime context (`time-context`, injected
        // instructions, the skill catalog) belongs to the turn already running,
        // so it must leave that turn's ownership alone.
        if (source?.kind === 'user') {
          this.activeTurn.set(thread.id, null)
          if (typeof event.seq === 'number') this.foreignPrompt.set(thread.id, event.seq)
        } else {
          // Injected context is part of the turn's process, not a user prompt.
          this.foldContextRow(thread, event)
        }
        return
      }
      // A reopened stream replays the tail: a turn the card already closed
      // must not come back to life, nor count as unread again.
      if (!turnActive(turn)) return
      // The steer did land as its own turn after all; it is a normal turn now.
      if (turn.steering === true) {
        turn.steering = false
        turn.steerAtTurn = undefined
      }
      this.activeTurn.set(thread.id, turn.id)
      if (typeof event.seq === 'number') turn.promptSeq = event.seq
      turn.status = 'running'
      // The clock is set once: an answered approval or question arrives as the
      // same turn's message stream, and re-anchoring it there restarted the
      // elapsed text from zero.
      turn.startedAt ??= typeof event.time === 'number' ? event.time : Date.now()
      const agentTurn = this.agentTurns.get(thread.id)
      if (typeof agentTurn === 'number') turn.agentTurn = agentTurn
      thread.updatedAt = Date.now()
      this.emit()
      this.save()
      return
    }
    if (event.type === 'tool/call') {
      this.foldToolCall(thread, event)
      return
    }
    if (event.type === 'tool/result') {
      this.foldToolResult(thread, event)
      return
    }
    if (event.type === 'assistant/message') {
      this.foldAssistantMessage(thread, event)
      return
    }
    if (event.type === 'workspace/changes') {
      // The event names only the turn; the file list is served separately and
      // only while the Session lives, so it is read once and kept in the ledger.
      const hostTurn = event.data?.turn
      const seq = event.seq
      if (typeof hostTurn !== 'number' || typeof seq !== 'number') return
      const turn = thread.turns.find(candidate => candidate.agentTurn === hostTurn) ?? thread.turns[thread.turns.length - 1]
      if (turn === undefined || turn.changes?.seq === seq) return
      void this.loadTurnChanges(thread, turn, seq, hostTurn)
      return
    }
    if (event.type === 'turn/end') {
      const turn = this.turnOfEvent(thread, event)
      if (!turn || !turnActive(turn)) return
      this.finishTurn(thread, turn, event)
    }
  }

  /**
   * Read and keep one turn's changed-file list.
   *
   * A Host that no longer serves the summary (its Session was disposed) leaves
   * the turn without the list; the card then shows nothing rather than an
   * empty claim.
   * @param thread - card owning the turn.
   * @param turn - turn to attach the list to.
   * @param seq - the announcing event's sequence.
   * @param hostTurn - Host turn number the event summarized.
   */
  private async loadTurnChanges(thread: Thread, turn: Turn, seq: number, hostTurn: number): Promise<void> {
    const sessionId = thread.sessionId
    if (!sessionId) return
    const changes = await this.readTurnChanges(sessionId, seq, hostTurn)
    if (changes === undefined) return
    turn.changes = changes
    turn.agentTurn ??= hostTurn
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
  }

  /** The card turn an assistant/end event belongs to. */
  private turnOfEvent(thread: Thread, event: any): Turn | undefined {
    const activeId = this.activeTurn.get(thread.id)
    if (activeId) {
      const active = thread.turns.find(candidate => candidate.id === activeId)
      if (active) return active
    }
    const agentTurn = event.data?.turn
    if (typeof agentTurn === 'number') {
      const byAgentTurn = thread.turns.find(candidate => candidate.agentTurn === agentTurn && turnActive(candidate))
      if (byAgentTurn) return byAgentTurn
    }
    // The opening page is cut by message count, so it can start after this
    // turn's own `turn/start` (leaving no agent turn number); and a context
    // message a Session injects mid-turn once detached `activeTurn` entirely.
    // Event order still names the turn: the only open one whose own prompt
    // precedes this event, with no prompt from another client after it.
    const seq = typeof event.seq === 'number' ? event.seq : undefined
    if (seq === undefined) return undefined
    const time = typeof event.time === 'number' ? event.time : undefined
    const foreign = this.foreignPrompt.get(thread.id)
    const candidates = thread.turns.filter(turn => {
      // A queued turn has admitted nothing yet: no Session event can be its.
      if (!turnActive(turn) || turn.requestId === undefined || turn.status === 'queued') return false
      // A replayed event older than the turn itself belongs to an earlier one.
      if (time !== undefined && time < turnAnchor(turn)) return false
      if (turn.promptSeq === undefined) return foreign === undefined
      return turn.promptSeq < seq && (foreign === undefined || turn.promptSeq > foreign)
    })
    return candidates.length === 1 ? candidates[0] : undefined
  }

  /** Close one turn from its `turn/end` boundary. */
  private finishTurn(thread: Thread, turn: Turn, event: any): void {
    const reason = event.data?.reason
    const kind = typeof reason?.kind === 'string' ? reason.kind : 'completed'
    const answer = this.collectAnswer(thread, turn)
    this.forgetLive(thread, turn)
    turn.endReason = kind
    turn.endedAt = typeof event.time === 'number' ? event.time : Date.now()
    if (kind === 'aborted') {
      turn.status = 'stopped'
      if (answer.length > 0) turn.report = answer
    } else if (kind === 'error') {
      turn.status = 'failed'
      if (answer.length > 0) turn.report = answer
      const message = reason?.error?.message
      turn.error = typeof message === 'string' && message.length > 0 ? message : this.ctx.locale.bind(NS)('turnFailed')
    } else {
      turn.status = 'done'
      turn.report = answer.length > 0 ? answer : this.ctx.locale.bind(NS)('noOutput')
    }
    if (turn.status !== 'stopped' && !this.panelOpen) this.unread += 1
    this.activeTurn.delete(thread.id)
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
    // A Session that is still working at this instant cannot have its status
    // change again, so the continuation has to be noticed here as well as on
    // the status subscription.
    this.reconcileSessionContinues()
    if (!hasActiveTurn(thread)) this.releaseTracking(thread)
    else this.ensureQueuePoll(thread)
  }

  /** Mark the turn a dropped event stream left behind as failed. */
  private markStreamFailed(thread: Thread, error: any): void {
    const turn = thread.turns.find(candidate => candidate.status === 'running' || candidate.status === 'needs-input')
      ?? currentTurn(thread)
    if (!turn || !turnActive(turn)) return
    turn.status = 'failed'
    turn.error = errorMessage(error)
    turn.endedAt = Date.now()
    thread.updatedAt = Date.now()
    this.emit()
    this.save()
  }

  private failTurn(thread: Thread, turn: Turn | undefined, error: any): void {
    if (!turn) return
    turn.status = 'failed'
    turn.error = errorMessage(error)
    turn.endedAt = Date.now()
    thread.updatedAt = Date.now()
    if (!this.panelOpen) this.unread += 1
    this.emit()
    this.save()
    if (!hasActiveTurn(thread)) this.releaseTracking(thread)
  }

  /**
   * Compare a card's queued turns with the Host inbox.
   *
   * A prompt that lost its Agent before starting (a Host restart) would
   * otherwise sit in the ledger as queued forever; a prompt withdrawn in the
   * native queue strip needs no probe, because its turn starts or stays gone
   * without an event of its own.
   */
  private ensureQueuePoll(thread: Thread): void {
    if (this.disposed || this.queuePolls.has(thread.id)) return
    const sessionId = thread.sessionId
    if (!sessionId || !hasQueuedTurn(thread)) return
    const tick = async (): Promise<void> => {
      this.queuePolls.delete(thread.id)
      if (this.disposed) return
      if (!hasQueuedTurn(thread)) {
        if (!hasActiveTurn(thread)) this.releaseTracking(thread)
        return
      }
      let state: any
      try {
        state = await this.call(() => this.ctx.remote.session.state({ sessionId }))
      } catch {
        // A failed probe retries on the next tick.
      }
      if (state !== undefined) {
        const rows: any[] | null = Array.isArray(state.queue) ? state.queue : null
        if (rows === null) {
          // No live Agent holds an inbox, so a prompt still marked queued
          // never started.
          for (const turn of thread.turns) {
            if (turn.status !== 'queued') continue
            turn.status = 'stopped'
            turn.error = this.ctx.locale.bind(NS)('queueLost')
            turn.endedAt = Date.now()
          }
          thread.updatedAt = Date.now()
        }
        this.emit()
        this.save()
      }
      if (hasQueuedTurn(thread)) {
        this.queuePolls.set(thread.id, window.setTimeout(tick, QUEUE_POLL_MS))
      } else if (!hasActiveTurn(thread)) {
        this.releaseTracking(thread)
      }
    }
    this.queuePolls.set(thread.id, window.setTimeout(tick, QUEUE_POLL_MS))
  }

  private pollInput(thread: Thread): void {
    if (this.disposed) return
    if (this.inputPolls.has(thread.id)) return
    const started = Date.now()
    const tick = async (): Promise<void> => {
      this.inputPolls.delete(thread.id)
      if (this.disposed) return
      const turn = thread.turns.find(candidate => candidate.status === 'needs-input')
      if (!turn) return
      if (Date.now() - started > 30 * 60 * 1000) return
      // `running` stays true while the agent waits inside a blocked tool, so
      // flipping on it here would blink the card between 运行中 and 需要确认
      // every poll; the pending interaction above decides that instead.
      if (this.pendingOf(thread.sessionId) !== undefined) {
        const parked = window.setTimeout(tick, 5000)
        this.inputPolls.set(thread.id, parked)
        return
      }
      try {
        const state = await this.call(() => this.ctx.remote.session.state({ sessionId: thread.sessionId }))
        if (state?.running) {
          turn.status = 'running'
          turn.startedAt ??= turn.createdAt
          thread.updatedAt = Date.now()
          this.emit()
          this.save()
          this.ensureTracking(thread)
          return
        }
      } catch {
        // A failed probe retries on the next tick.
      }
      const timer = window.setTimeout(tick, 5000)
      this.inputPolls.set(thread.id, timer)
    }
    this.inputPolls.set(thread.id, window.setTimeout(tick, 4000))
  }

  /**
   * Fire-and-forget re-dispatch used by the card actions; failures land on the new card.
   *
   * A re-dispatch never carries a handoff: the brief belongs to the dispatch the
   * user composed, and this action did not pick a source.
   */
  redispatch(thread: Thread, mode: Mode): void {
    // 新开 / 分叉 carry the ask the user is looking at, not the card's first one.
    const task = shownTurn(thread)?.task ?? thread.title
    void this.dispatch({
      workspaceId: thread.workspaceId,
      workspaceTitle: thread.workspaceTitle,
      task,
      mode,
      sessionId: thread.sessionId,
      ...(thread.agentPreset === undefined ? {} : { agentPreset: thread.agentPreset }),
    }).catch(() => undefined)
  }

  /**
   * Run a card's task again in a new Session seeded by that card's own Session.
   *
   * The alternative to forking a Session whose context is nearly full: the new
   * Session carries the same mechanically built brief the composer attaches
   * when a source is picked, plus the card's recorded model, permission, and
   * Agent preset. An unreadable or empty source reports instead of dispatching
   * a new Session that silently lost the context the user asked for.
   * @param thread - card whose task, workspace, and Session seed the dispatch.
   */
  async handoffNew(thread: Thread): Promise<void> {
    const t = this.ctx.locale.bind(NS)
    const sourceId = thread.sessionId
    if (!sourceId) return
    const source = this.sessionList().byId[sourceId]
    let text: string
    try {
      const read = await this.readSessionEvents(sourceId)
      text = buildHandoffBrief({
        sessionId: sourceId,
        title: source?.displayTitle ?? thread.sessionTitle ?? thread.title,
        workspaceTitle: thread.workspaceTitle,
        when: relativeTime(lastActiveOf(source), t),
        events: read.events,
        workspacePath: this.workspace(thread.workspaceId)?.path ?? '',
        budget: this.getSettings().maxHandoffChars,
        partial: read.partial,
      })
    } catch (error: any) {
      this.notify(t('handoffFailedHint', { message: errorMessage(error) }))
      return
    }
    if (text.length === 0) {
      this.notify(t('handoffEmptySession'))
      return
    }
    const selection = source?.projectionValues?.modelSelection
    const model = selection?.next ?? selection?.lastUsed ?? null
    void this.dispatch({
      workspaceId: thread.workspaceId,
      workspaceTitle: thread.workspaceTitle,
      task: shownTurn(thread)?.task ?? thread.title,
      mode: 'new',
      handoff: { text },
      ...(thread.agentPreset === undefined ? {} : { agentPreset: thread.agentPreset }),
      controls: {
        model: model === null ? '' : `${model.provider}/${model.model}`,
        effort: model?.reasoningEffort ?? '',
        permission: permissionOf(this.sessionList(), sourceId) ?? '',
      },
    }).catch(() => undefined)
  }
}

function clampNumber(value: any, min: number, max: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.round(parsed)))
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const CSS = `
.db-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13.5px;
  line-height: 1.55;
}
/* The board is a row once the browser takes the right column: the task column
   keeps its own vertical flow, and the slot only reserves the space the
   body-level container aligns to. */
.db-body { display: flex; flex: 1 1 auto; min-width: 0; min-height: 0; }
.db-main { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; }
/* Narrow windows get the floating form from the toolbar instead; the column
   keeps a floor so cards stay readable when the split is on. */
.db-slot { flex: 0 0 clamp(340px, 42%, 760px); min-width: 280px; min-height: 0; margin: 10px 12px 10px 0; border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }
.db-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-title { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.db-sub { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 12.5px; }
.db-head-actions { display: flex; gap: 8px; }
.db-zone { flex: none; padding: 0 28px; }
.db-zone + .db-zone { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-zone-head { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 9px 0 7px; }
.db-zone-head .db-control { flex: none; }
.db-zone-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-zone-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-zone-toggle:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-zone-title { font-size: 13px; font-weight: 500; white-space: nowrap; }
.db-zone-glyph { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); }
.db-zone-head.is-static { cursor: default; }
.db-zone-static {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
}
.db-zone-count {
  flex: none;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
}
.db-zone-note { min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A control that acts on the whole list sits beside the count, not with the
   right-edge search and filter: it belongs to the items, not to finding one. */
.db-zone-lead { display: inline-flex; flex: 0 1 auto; min-width: 0; align-items: center; }
/* The fold action and the layout tabs are one control group: same height, one
   short gap, and the header's own gap separates the group from the title. */
.db-zone-actions {
  display: inline-flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  gap: 6px;
}
.db-fold-all {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  box-sizing: border-box;
  height: 22px;
  padding: 0 8px 0 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-fold-all:hover:not(:disabled) { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-fold-all:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-fold-all:disabled { opacity: .5; cursor: default; }
.db-fold-all svg { flex: none; opacity: .85; }
/* Two layouts, one segmented control beside the fold action. */
.db-layout-tabs {
  display: inline-flex;
  align-items: center;
  flex: none;
  box-sizing: border-box;
  height: 22px;
  gap: 2px;
  padding: 1px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
}
.db-layout-tab {
  display: grid;
  place-items: center;
  width: 24px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.db-layout-tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.db-layout-tab.is-active {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-layout-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
/* Workspace filter rail: one shell, one baseline. Tags, quiet actions and the
   grouped entrance all live in this single bordered control. The tag viewport
   owns the maximum width; it scrolls sideways (slim bar below, never over the
   chips) and its right edge is a draggable grip. */
.db-wsstrip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0;
  min-width: 0;
  flex: 0 1 auto;
  box-sizing: border-box;
  min-height: 26px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 1;
  transition: border-color .16s ease, background-color .16s ease;
}
.db-wsstrip-label {
  flex: none;
  padding: 0 4px 0 5px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  user-select: none;
}
.db-wsstrip-tagbox {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 0 1 auto;
  align-self: center;
  min-width: 0;
  max-width: 400px;
}
.db-wsstrip-tags {
  display: flex;
  align-items: center;
  gap: 2px;
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.db-wsstrip-tags::-webkit-scrollbar { display: none; }
.db-wsstrip-scroll {
  position: relative;
  display: block;
  flex: none;
  width: 100%;
  height: 5px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 22%, transparent);
  cursor: pointer;
  touch-action: none;
  outline: none;
}
.db-wsstrip-scroll-thumb {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  height: 100%;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 78%, transparent);
  cursor: grab;
  transition: background-color .14s ease;
}
.db-wsstrip-scroll:active .db-wsstrip-scroll-thumb { background: var(--dsw-alias-label-secondary); cursor: grabbing; }
@media (hover: hover) {
  .db-wsstrip-scroll:hover .db-wsstrip-scroll-thumb { background: var(--dsw-alias-label-secondary); }
}
.db-wsstrip-scroll:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-wsstrip-resize {
  flex: none;
  display: grid;
  place-items: center;
  width: 10px;
  height: 20px;
  margin-left: 1px;
  border-radius: 5px;
  color: var(--dsw-alias-label-tertiary);
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  outline: none;
}
.db-wsstrip-resize::before {
  content: "";
  width: 2px;
  height: 12px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 3px 0 0 currentColor;
  opacity: .65;
}
@media (hover: hover) {
  .db-wsstrip-resize:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
}
.db-wsstrip-resize:focus-visible { background: var(--dsw-alias-interactive-bg-hover); outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsstrip.is-resizing .db-wsstrip-resize { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsstrip.is-resizing .db-wsstrip-resize::before { opacity: 1; }
.db-wsstrip-empty { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; white-space: nowrap; }
.db-wsstrip-btn,
.db-wsstrip-more {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 20px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsstrip-btn:hover:not(:disabled),
.db-wsstrip-more:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-wsstrip-btn:disabled { color: var(--dsw-alias-label-tertiary); opacity: .5; cursor: default; }
.db-wsstrip-btn:focus-visible,
.db-wsstrip-more:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsstrip-rule { flex: none; width: 1px; height: 12px; margin: 0 3px; background: var(--dsw-alias-border-l2); }
.db-wsstrip-morewrap { position: relative; display: inline-flex; flex: none; margin-left: 1px; }
.db-wsstrip-more { gap: 4px; padding: 0 5px 0 4px; }
.db-wsstrip-count { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.db-wsstrip-chevron { flex: none; width: 12px; height: 12px; transition: transform .16s ease; }
.db-wsstrip.is-open .db-wsstrip-more {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-wsstrip.is-open .db-wsstrip-count { color: inherit; }
.db-wsstrip.is-open .db-wsstrip-chevron { transform: rotate(180deg); }
/* One workspace tag. Colour tells the workspace's highest unfiled-task status;
   selected = the same multi-select filter the workspace cards toggle. */
.db-wstag {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  box-sizing: border-box;
  padding: 0 5px 0 6px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
}
.db-wstag.is-needs-input { --ws-tag-tone: var(--dsw-alias-state-warn-primary); }
.db-wstag.is-running { --ws-tag-tone: var(--dsw-alias-state-business-primary); }
.db-wstag.is-failed { --ws-tag-tone: var(--dsw-alias-state-error-primary); }
.db-wstag.is-done { --ws-tag-tone: var(--dsw-alias-state-success-primary); }
.db-wstag.is-stopped {
  --ws-tag-tone: var(--dsw-alias-label-secondary);
  border-color: color-mix(in srgb, var(--dsw-alias-label-tertiary) 42%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 9%, transparent);
}
/* Stopped is a terminal state, not an empty placeholder: its dot is a
   square "stop" mark and the tag spells the state out. The quiet no-task
   tag stays dashed, so the two never read as the same thing. */
.db-wstag.is-stopped .db-dot { border-radius: 2px; }
.db-wstag.is-stopped:not(.is-selected) .db-dot {
  background: var(--ws-tag-tone);
  box-shadow: none;
  opacity: .7;
}
.db-wstag-state {
  flex: none;
  margin-left: 1px;
  padding-left: 4px;
  border-left: 1px solid var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-tertiary);
  font-size: 9.5px;
  font-weight: 400;
  line-height: 1;
  white-space: nowrap;
}
.db-wstag.is-idle {
  --ws-tag-tone: var(--dsw-alias-label-tertiary);
  border-style: dashed;
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-tertiary);
  background: transparent;
}
.db-wstag.is-idle .db-dot { width: 6px; height: 6px; opacity: .55; }
.db-wstag .db-dot { width: 7px; height: 7px; background: var(--ws-tag-tone); }
.db-wstag .db-dot.is-running { animation: none; }
.db-wstag:not(.is-selected) .db-dot {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--ws-tag-tone);
}
.db-wstag-check { flex: none; font-size: 10px; line-height: 1; opacity: 0; }
.db-wstag.is-selected {
  border-color: color-mix(in srgb, var(--ws-tag-tone) 30%, transparent);
  background: color-mix(in srgb, var(--ws-tag-tone) 15%, transparent);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.db-wstag.is-selected .db-wstag-check { opacity: 1; }
@media (hover: hover) {
  .db-wstag:hover { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
  .db-wstag.is-selected:hover { background: color-mix(in srgb, var(--ws-tag-tone) 21%, transparent); }
}
.db-wstag:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
/* Grouped workspace filter panel: the same quiet rail language, now with a
   titled header, neutral group names and one scroller for the five blocks. */
.db-wsdrop {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 44;
  display: flex;
  flex-direction: column;
  width: 344px;
  max-width: calc(100vw - 32px);
  max-height: min(58vh, 476px);
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 1.4;
  text-align: left;
  transform-origin: top right;
  animation: db-popup-in .18s cubic-bezier(.2,.8,.2,1) both;
}
.db-wsdrop-headbar { display: flex; align-items: center; gap: 8px; flex: none; padding: 12px 10px 10px 14px; }
.db-wsdrop-headtitle { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 500; line-height: 1.3; }
.db-wsdrop-headsub { min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; white-space: nowrap; }
.db-wsdrop-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-close:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-close svg { width: 13px; height: 13px; }
.db-wsdrop-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0 8px 6px; }
.db-wsdrop-group { padding: 8px 0 10px; }
.db-wsdrop-group + .db-wsdrop-group { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-wsdrop-head { display: flex; align-items: center; gap: 4px; min-height: 22px; padding: 0 2px 4px 6px; }
.db-wsdrop-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.db-wsdrop-title .db-dot.is-running { animation: none; }
.db-wsdrop-count {
  flex: none;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.db-wsdrop-act {
  flex: none;
  height: 20px;
  padding: 0 5px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-act:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-act:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-act:disabled { color: var(--dsw-alias-label-tertiary); opacity: .4; cursor: default; }
/* All-workspaces ordering module inside the dropdown. A single column makes
   before/after unambiguous; only the grip starts a drag, so the tag keeps
   its click for filtering. */
.db-wsorder {
  padding: 8px 0 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-wsorder-head { display: flex; align-items: center; gap: 6px; min-height: 22px; padding: 0 2px 2px 6px; }
.db-wsorder-title { color: var(--dsw-alias-label-primary); font-size: 11px; font-weight: 500; white-space: nowrap; }
.db-wsorder-count {
  flex: none;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.db-wsorder-hint { margin: 0 0 6px; padding: 0 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.35; }
.db-wsorder-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 168px;
  margin: 0;
  padding: 1px 2px;
  overflow: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.db-wsorder-row { display: flex; align-items: center; gap: 2px; min-width: 0; border-radius: 5px; }
.db-wsorder-row.is-drop-before { box-shadow: inset 0 2px 0 var(--dsw-alias-state-business-primary); }
.db-wsorder-row.is-drop-after { box-shadow: inset 0 -2px 0 var(--dsw-alias-state-business-primary); }
.db-wsorder-row.is-dragging { opacity: .45; }
.db-wsorder-grip {
  flex: none;
  display: grid;
  place-items: center;
  width: 16px;
  height: 22px;
  border-radius: 4px;
  color: var(--dsw-alias-label-tertiary);
  cursor: grab;
}
.db-wsorder-grip:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsorder-grip:active { cursor: grabbing; }
.db-wstag.is-order {
  flex: 1 1 auto;
  min-width: 0;
  height: auto;
  min-height: 20px;
  padding-top: 2px;
  padding-bottom: 2px;
  justify-content: flex-start;
  text-align: left;
}
.db-wstag.is-order .db-wstag-name { line-height: 1.25; white-space: normal; overflow-wrap: anywhere; }
.db-wsdrop-list {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 2px;
  max-height: 146px;
  overflow: auto;
  padding: 1px 2px;
}
.db-wsdrop-empty { padding: 14px 10px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; }
.db-wsdrop-foot {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 8px 7px 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.db-wsdrop-total { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.db-wsdrop-footbtn {
  flex: none;
  height: 20px;
  padding: 0 6px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-footbtn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-footbtn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-footbtn:disabled { color: var(--dsw-alias-label-tertiary); opacity: .4; cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .db-wsstrip, .db-wsstrip-btn, .db-wsstrip-more, .db-wsstrip-chevron, .db-wstag, .db-wsdrop, .db-wsdrop-close, .db-wsdrop-act, .db-wsdrop-footbtn { transition: none; }
  .db-wsdrop { animation: none; }
}
/* Drag ordering: the grip is the only thing that starts a drag, so selecting
   text inside a card still works. */
.db-drag-handle {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 18px;
  margin: -1px 0 -1px -6px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  cursor: grab;
  opacity: .45;
  transition: opacity .14s ease, background .14s ease;
}
.db-card:hover .db-drag-handle { opacity: .9; }
.db-drag-handle:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-drag-handle:active { cursor: grabbing; }
.db-card.is-dragging, .db-tile.is-dragging { opacity: .45; }
/* Where the dragged card would land: one rule painted over the feed at the
   target's edge, full width between list cards and full height between grid
   columns. It is fixed-positioned, so nothing reflows while the pointer moves. */
.db-drop-indicator {
  position: fixed;
  z-index: 45;
  pointer-events: none;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary), 0 0 10px 0 var(--dsw-alias-state-business-primary);
  animation: db-drop-line-in .12s ease both;
}
.db-drop-indicator.is-horizontal { height: 2px; }
.db-drop-indicator.is-vertical { width: 2px; }
@keyframes db-drop-line-in { from { opacity: 0 } to { opacity: 1 } }
/* Search and filter controls sit at the right edge of every zone header, so
   the three sections read as one column of the same header. */
.db-search {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  width: 188px;
  padding: 2px 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  transition: border-color .16s ease, width .18s ease;
}
.db-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-search svg { flex: none; opacity: .8; }
.db-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
}
.db-search input::placeholder { color: var(--dsw-alias-label-tertiary); }
.db-search button {
  flex: none;
  padding: 0 1px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
.db-search button:hover { color: var(--dsw-alias-label-primary); }
.db-chevron { display: block; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform .22s ease; }
.db-chevron.is-collapsed { transform: rotate(-90deg); }
.db-zone-body { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .26s cubic-bezier(.2,.7,.3,1), opacity .18s ease; }
.db-zone.is-collapsed .db-zone-body { grid-template-rows: 0fr; opacity: 0; }
.db-zone-inner { min-height: 0; overflow: hidden; }
.db-ws-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 8px; max-height: 176px; overflow: auto; padding: 0 0 11px; }
.db-ws-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-sizing: border-box;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease, box-shadow .16s ease;
}
.db-ws-card:hover { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-ws-card:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-ws-card.is-selected { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
/* A workspace with a running task carries a red ring that travels around the
   card edge; the ring lives on a masked pseudo-element so the card's own
   border, radius, and hover/selected colors stay untouched. */
@property --db-ring-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}
.db-ws-card.is-busy { position: relative; overflow: hidden; }
.db-ws-card.is-busy::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 1.5px;
  border-radius: inherit;
  background: conic-gradient(
    from var(--db-ring-angle),
    transparent 0turn,
    transparent 0.56turn,
    var(--dsw-alias-state-error-primary) 0.7turn,
    #ffe3e3 0.82turn,
    var(--dsw-alias-state-error-primary) 0.9turn,
    transparent 0.97turn
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  animation: db-ring-spin 2.6s linear infinite;
  pointer-events: none;
}
@keyframes db-ring-spin { to { --db-ring-angle: 360deg; } }
@media (prefers-reduced-motion: reduce) {
  .db-ws-card.is-busy::after { animation: none; background: var(--dsw-alias-state-error-primary); opacity: .55; }
  /* A pulse the eye cannot track still marks the destination: one steady ring. */
  .db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
    animation: none;
    outline-color: var(--dsw-alias-state-business-primary);
  }
}
.db-ws-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-ws-avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  font-weight: 600;
}
.db-ws-card.is-selected .db-ws-avatar { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-ws-name { min-width: 0; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-live { display: inline-flex; align-items: center; gap: 3px; flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.db-ws-check { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 11px; font-weight: 700; }
.db-ws-path { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-foot { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-ws-wait { color: var(--dsw-alias-state-warn-label); }
.db-ws-empty { padding: 0 0 11px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-ws-empty { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.db-ws-cell { position: relative; display: flex; min-width: 0; }
.db-ws-cell .db-ws-card { flex: 1; min-width: 0; }
.db-ws-add, .db-ws-manage {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-ws-add { width: 22px; padding: 0; }
.db-ws-manage { padding: 0 7px; }
.db-ws-add:hover, .db-ws-manage:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  border-color: var(--dsw-alias-border-l4);
  color: var(--dsw-alias-label-primary);
}
/* The dispatch-target toggle: an independent icon to the left of the card's
   avatar. It stays separate from the card body, which filters the task feed. */
.db-ws-target {
  display: grid;
  place-items: center;
  flex: none;
  width: 19px;
  height: 19px;
  margin-left: -2px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 3px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background .14s ease, color .14s ease, box-shadow .14s ease;
}
.db-ws-target:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-ws-target.is-target {
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  box-shadow: inset 0 0 0 1px var(--dsw-alias-state-business-primary);
}
.db-ws-target:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-ws-more {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity .12s ease;
}
.db-ws-cell:hover .db-ws-more, .db-ws-cell:focus-within .db-ws-more { opacity: 1; pointer-events: auto; }
.db-ws-more:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-ws-cell:hover .db-ws-check { opacity: 0; }
@media (hover: none) {
  .db-ws-more { opacity: 1; pointer-events: auto; }
  /* Touch has no hover to reveal the corner control, so the selection cue
     (border, background, aria-pressed) carries the state instead of the glyph. */
  .db-ws-check { display: none; }
}
.db-ws-dirs { color: var(--dsw-alias-state-business-primary); }
.db-ws-modal { max-width: min(560px, calc(100vw - 24px)); }
.db-ws-form { display: flex; flex-direction: column; gap: 14px; padding: 14px 16px 16px; max-height: min(70vh, 560px); overflow: auto; }
.db-field-row { display: flex; align-items: center; gap: 6px; }
.db-field-row .db-text-input { flex: 1; min-width: 0; }
.db-text-input {
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.db-text-input:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-field-hint { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
.db-field-hints { display: flex; flex-direction: column; gap: 2px; margin-top: 2px; }
.db-dir-list { display: flex; flex-direction: column; gap: 6px; }
.db-dir-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 6px);
  background: var(--dsw-alias-bg-layer-2);
}
.db-dir-row:hover { border-color: var(--dsw-alias-border-l3); }
.db-dir-glyph { flex: none; display: inline-flex; color: var(--dsw-alias-label-tertiary); }
.db-dir-row:hover .db-dir-glyph { color: var(--dsw-alias-label-secondary); }
.db-dir-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.db-dir-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
}
.db-dir-path {
  direction: rtl;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 10.5px;
  line-height: 1.4;
}
.db-dir-modes {
  flex: none;
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
}
.db-dir-mode {
  min-width: 30px;
  padding: 2px 7px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  line-height: 1.5;
  cursor: pointer;
}
.db-dir-mode:hover { color: var(--dsw-alias-label-primary); }
.db-dir-mode.is-active {
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.db-dir-mode:focus-visible, .db-dir-add-btn:focus-visible, .db-dir-remove:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.db-dir-remove {
  flex: none;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.db-dir-remove:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-state-error-primary); }
.db-dir-add { display: flex; }
.db-dir-add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  padding: 6px 9px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-dir-add-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-ws-form-error { color: var(--dsw-alias-state-error-primary); font-size: 11.5px; line-height: 1.5; }
.db-ws-confirm-text { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }
.db-ws-confirm-risk { margin: 8px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; font-weight: 600; }
.db-ws-confirm-note { margin: 8px 0 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-manage-list { display: flex; flex-direction: column; }
.db-manage-row { display: flex; align-items: center; gap: 10px; padding: 9px 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-manage-row:last-child { border-bottom: 0; }
.db-manage-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.db-manage-name { font-size: 12.5px; font-weight: 600; }
.db-manage-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-manage-actions { flex: none; display: flex; align-items: center; gap: 2px; }
.db-wsmenu .db-openmenu-row { flex: none; width: 100%; }
.db-wsmenu .db-openmenu-row.is-danger:hover { color: var(--dsw-alias-state-error-primary); }
.db-btn.is-danger-solid { background: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); color: #fff; }
.db-folders .db-zone-inner { padding-bottom: 1px; }
.db-folder-row { display: flex; gap: 8px; padding: 0 0 10px; overflow-x: auto; }
.db-folder {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  max-width: 250px;
  padding: 6px 10px 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease;
  animation: db-folder-in .26s cubic-bezier(.2,.7,.3,1) both;
}
.db-folder:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); transform: translateY(-1px); }
.db-folder-main { display: flex; flex-direction: column; min-width: 0; }
.db-folder-name { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-folder-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; white-space: nowrap; }
.db-folder-count {
  flex: none;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
  animation: db-pop .3s cubic-bezier(.2,.7,.3,1);
}
@keyframes db-folder-in { from { opacity: 0; transform: translateY(4px) scale(.98) } to { opacity: 1; transform: none } }
@keyframes db-pop { 0% { transform: scale(.7) } 60% { transform: scale(1.12) } 100% { transform: scale(1) } }
/* The task list is the panel's only scrolling region, so its header is a
   sibling of that region instead of its first row: the title, counts, search,
   and filter stay put while the cards move. */
.db-feedzone {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.db-feedzone > .db-zone-head { flex: none; padding: 9px 28px 7px; }
.db-feed {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 10px 28px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* The small-card layout: four to a row, and as many rows as the feed holds. */
.db-feed-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-content: start;
}
@media (max-width: 1500px) { .db-feed-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1120px) { .db-feed-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) { .db-feed-grid { grid-template-columns: minmax(0, 1fr); } }
.db-tile {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 11px 13px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .04);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, transform .16s ease, box-shadow .16s ease;
}
.db-tile:hover {
  border-color: var(--dsw-alias-state-business-primary);
  transform: translateY(-1px);
  box-shadow: var(--dsw-elevation-soft);
}
.db-tile:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-tile[data-status='running'] { border-color: var(--dsw-alias-state-business-secondary, var(--dsw-alias-border-l2)); }
.db-tile[data-status='needs-input'] { border-color: var(--dsw-alias-state-warn-secondary, var(--dsw-alias-border-l2)); }
.db-tile-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-tile-head .db-badge { max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-tile-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.45;
  min-height: 2.9em;
}
.db-error {
  margin-bottom: 4px;
  padding: 8px 12px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
}
.db-card {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 13px 16px 12px;
  transition: opacity .18s ease, transform .18s ease;
}
.db-card.is-filing { animation: db-file-away .26s cubic-bezier(.4,0,.6,1) forwards; pointer-events: none; }
@keyframes db-file-away { to { opacity: 0; transform: translateY(-10px) scale(.97) } }
/* The card or turn the panel just scrolled to pulses three times. It paints as
   an outline so a running or waiting turn keeps the border colour its status
   owns, and adds no layout of its own. */
@keyframes db-focus-flash {
  0%, 100% { outline-color: transparent; }
  50% { outline-color: var(--dsw-alias-state-business-primary); }
}
.db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
  outline: 2px solid transparent;
  outline-offset: 1px;
  animation: db-focus-flash .42s ease-in-out 3;
}
.db-file-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-file-btn:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); color: var(--dsw-alias-label-primary); }
.db-file-btn:disabled { opacity: .5; cursor: default; }
/* The head stays one line: context, status, time, and 收纳 keep their place,
   and a long title gives up width (ellipsis) before anything wraps. */
.db-card-head { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
/* The head names the work with the Session's own title, so a card and the
   Session it reports on never read as two different tasks. Shrink factor 1000:
   the title stack gives up nearly all of the width before the workspace tag
   starts truncating. */
.db-card-titles { display: flex; flex-direction: column; gap: 1px; flex: 0 1000 auto; min-width: 0; }
.db-card-title { color: var(--dsw-alias-state-business-primary); font-weight: 600; font-size: 14px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The preset tag rides beside the title rather than in the head row: the title
   keeps its truncation and the tag keeps its own width. */
.db-card-title-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-card-title-row .db-card-title { flex: 0 1 auto; }
/* The Agent preset is fixed once the Session runs, so it is a label, not a
   control. A filled amber pill separates it from the soft workspace capsule at
   a glance and stays legible in both themes. */
.db-agent-tag {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dsw-static-amber-500);
  color: var(--dsw-static-neutral-900);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.5;
  max-width: 128px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* The title is the way into its Session: a plain-looking heading that clicks
   through to the same place the 打开会话 action does. */
.db-card-title.is-link {
  border: 0;
  padding: 0;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.db-card-title.is-link:hover { text-decoration: underline; text-underline-offset: 2px; }
.db-card-title.is-link:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; border-radius: 3px; }
.db-card-ask { color: var(--dsw-alias-label-tertiary); font-size: 11.5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-badge {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.db-badge:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
/* Narrow-panel fallback: only after the title collapses does the workspace tag
   give up its own width. */
.db-badge.is-workspace {
  flex: 0 1 auto;
  min-width: 0;
  border-color: transparent;
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  font-weight: 600;
}
.db-badge.is-workspace:hover { background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-state-business-tertiary)); }
/* File viewer: the folder dialog's chrome, sized for code, diffs, and media. */
.db-modal-icon.is-file { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-state-business-primary); }
/* The dialog's size and position come from its own drag state, so it is placed
   by style instead of the mask's centring. */
.db-modal.db-view { position: absolute; max-width: none; max-height: none; }
.db-view-tabs {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
}
.db-view-tab {
  padding: 2px 9px;
  border: 0;
  border-radius: calc(var(--dsw-radius-sm) - 1px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.db-view-tab:hover { color: var(--dsw-alias-label-primary); }
.db-view-tab.is-active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-soft); }
/* Changed-file rail: the turn's files beside the one being read. */
.db-view-main { display: flex; flex: 1; min-height: 0; }
.db-view-files {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.db-view-files-head {
  padding: 7px 10px 3px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.db-view-files-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-view-file {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1px 8px;
  width: 100%;
  padding: 5px 10px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-view-file:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-view-file.is-active { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-label-primary); }
.db-view-file-name { grid-column: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-view-file-path {
  grid-column: 1;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
.db-view-file-counts {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  display: inline-flex;
  gap: 5px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-view-file-counts .is-add { color: var(--dsw-alias-state-success-primary); }
.db-view-file-counts .is-del { color: var(--dsw-alias-state-error-primary); }
.db-view-list-grip { flex: none; width: 5px; margin: 0 -2px; cursor: col-resize; }
.db-view-list-grip:hover { background: var(--dsw-alias-state-business-tertiary); }
.db-view-body { flex: 1; min-height: 0; overflow: auto; background: var(--dsw-alias-bg-base); }
.db-view-find {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px 3px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-view-find input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  padding: 2px 4px;
}
.db-view-find-count {
  flex: none;
  padding: 0 2px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-view-find-btn {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-view-find-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-view-find-btn:disabled { opacity: .4; cursor: default; }
.db-view-nav { display: inline-flex; align-items: center; gap: 1px; flex: none; }
.db-view-nav-count { font-size: 10.5px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; white-space: nowrap; }
/* The line a link or the change arrows jumped to marks itself once. */
.db-view-body .line.is-view-line { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent); border-radius: 2px; }
/* Resize grips sit on the dialog's edges; the body never receives their press. */
.db-view-resize { position: absolute; z-index: 4; }
/* The dialog clips its own overflow, so the grips sit inside its edges; a grip
   outside them would be unclickable and the mask would take the press. */
.db-view-resize.is-n { top: 0; left: 14px; right: 14px; height: 5px; cursor: ns-resize; }
.db-view-resize.is-s { bottom: 0; left: 14px; right: 14px; height: 5px; cursor: ns-resize; }
.db-view-resize.is-e { right: 0; top: 14px; bottom: 14px; width: 5px; cursor: ew-resize; }
.db-view-resize.is-w { left: 0; top: 14px; bottom: 14px; width: 5px; cursor: ew-resize; }
.db-view-resize.is-ne { right: 0; top: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.db-view-resize.is-nw { left: 0; top: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.db-view-resize.is-se { right: 0; bottom: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.db-view-resize.is-sw { left: 0; bottom: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.db-view-note { padding: 18px 16px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-view-media { display: block; margin: 0 auto; }
.db-view-body img.db-view-media { max-width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-body video.db-view-media { width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-code { margin: 0 !important; border: 0 !important; border-radius: 0 !important; min-height: 100%; }
.db-view-hint { display: block; margin-top: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-view-note strong { font-weight: 600; color: var(--dsw-alias-label-secondary); }
/* The turn's own change: one block per recorded hunk, +/- rows aligned like the
   native diff card, and the reader lands on the first changed line. */
.db-diff {
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.55;
}
.db-diff-hunk + .db-diff-hunk { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-diff-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-diff-head span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-diff-rows { padding: 2px 0; }
.db-diff-row { display: flex; gap: 8px; padding: 0 10px; white-space: pre-wrap; word-break: break-word; }
.db-diff-mark { flex: none; width: 9px; text-align: center; color: var(--dsw-alias-label-tertiary); user-select: none; }
.db-diff-text { flex: 1; min-width: 0; }
.db-diff-row.is-same .db-diff-text { color: var(--dsw-alias-label-secondary); }
.db-diff-row.is-add { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); }
.db-diff-row.is-del { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
.db-diff-row.is-add .db-diff-mark { color: var(--dsw-alias-state-success-primary); }
.db-diff-row.is-del .db-diff-mark { color: var(--dsw-alias-state-error-primary); }

/* Background-job badge: the header tally's dot grammar, sized for the card
   head beside the context meter. */
.db-jobs-wrap { display: inline-flex; flex: none; }
.db-jobs {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.db-jobs:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-jobs.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-jobs-count { display: inline-flex; align-items: center; gap: 4px; line-height: 1; }
.db-jobs-pop { width: min(420px, calc(100vw - 24px)); }
.db-jobs-pop-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 4px; }
.db-jobs-pop-title { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.db-jobs-stop-all {
  flex: none;
  padding: 1px 8px;
  white-space: nowrap;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-jobs-stop-all:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-jobs-list { margin: 0; padding: 0; list-style: none; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-job { padding: 6px 8px; border-top: 1px solid var(--dsw-alias-border-l1); }
.db-job:first-child { border-top: 0; }
.db-job-head { display: flex; align-items: center; gap: 6px; }
.db-job-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--dsw-alias-label-primary); }
.db-job-status { flex: none; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-stop {
  flex: none;
  padding: 0 6px;
  white-space: nowrap;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-job-stop:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-job-meta { display: flex; align-items: center; gap: 8px; margin-top: 2px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-progress { font-variant-numeric: tabular-nums; }
.db-job-toggle {
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 10.5px;
  white-space: nowrap;
  cursor: pointer;
}
.db-job-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-job-out {
  margin: 6px 0 0;
  max-height: 160px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-stop-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-stop-btn:hover { background: var(--dsw-alias-state-error-tertiary, transparent); }
.db-file-btn.is-locked {
  border-style: dashed;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.72;
}
.db-spacer { flex: 1; }
.db-status { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); flex: none; }
.db-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
.db-dot.is-running { background: var(--dsw-alias-state-business-primary); animation: db-pulse 1.4s ease-in-out infinite; }
.db-dot.is-warn { background: var(--dsw-alias-state-warn-primary); }
.db-dot.is-ok { background: var(--dsw-alias-state-success-primary); }
.db-dot.is-error { background: var(--dsw-alias-state-error-primary); }
@keyframes db-pulse { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.db-ctx {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  flex: none;
}
.db-ctx-mini { flex: none; width: 34px; height: 3px; border-radius: 2px; background: var(--dsw-alias-border-l2); overflow: hidden; }
.db-ctxfill { display: block; height: 100%; border-radius: 2px; }
.db-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px; flex: none; }
.db-task {
  margin-top: 8px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
}
.db-task.is-clamped { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.db-task-toggle {
  align-self: flex-start;
  margin-top: 2px;
  border: none;
  background: none;
  padding: 0;
  text-align: left;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
/* One card holds its turns; only the latest shows until the card is expanded. */
.db-turns { position: relative; display: flex; flex-direction: column; gap: 8px; min-width: 0; margin-top: 10px; padding-left: 8px; }
/* The card's own left margin holds a fixed-pitch rail of its turns. It is
   placed absolutely inside the card so it cannot be mistaken for a board-wide
   rail, and the sticky inner follows the turns while the feed scrolls, so a
   folded or very tall card keeps its controls in reach. Marks for turns the
   folded card does not render stay clickable and open the card on that turn. */
.db-turn-rail {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -15px;
  width: 20px;
  pointer-events: none;
}
.db-turn-rail-inner {
  position: sticky;
  top: 8px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-sizing: border-box;
  max-height: min(100%, 420px, calc(100dvh - 96px));
  padding-top: 2px;
  pointer-events: auto;
}
.db-turn-rail-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  cursor: pointer;
  opacity: .6;
  transition: opacity .14s ease, background .14s ease, color .14s ease;
}
.db-turn-rail-toggle:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turn-rail-toggle:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; opacity: 1; }
.db-turn-rail-toggle svg { display: block; width: 16px; height: 16px; }
.db-turn-rail-marks {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
.db-turn-rail-marks::-webkit-scrollbar { display: none; }
.db-turn-mark {
  position: relative;
  flex: none;
  width: 20px;
  height: 12px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.db-turn-mark::before {
  position: absolute;
  top: 50%;
  left: 0;
  width: 18px;
  height: 3px;
  border-radius: 2px;
  background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  content: '';
  transform: translateY(-50%) scaleX(.6);
  transform-origin: left center;
  transition: transform .14s ease, background-color .14s ease, opacity .14s ease;
}
.db-turn-mark.is-hidden::before { opacity: .4; transform: translateY(-50%) scaleX(.4); }
.db-turn-mark:hover::before { background: var(--dsw-alias-label-secondary); transform: translateY(-50%) scaleX(1); }
.db-turn-mark.is-active::before { opacity: 1; background: var(--dsw-alias-label-primary); transform: translateY(-50%) scaleX(1); }
.db-turn-mark.is-busy::before { animation: db-turn-mark-busy 1s ease-in-out infinite; }
.db-turn-mark:focus-visible { outline: 1px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.db-turn-mark:focus-visible::before { background: var(--dsw-alias-label-primary); transform: translateY(-50%) scaleX(1); }
@keyframes db-turn-mark-busy { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
@media (prefers-reduced-motion: reduce) {
  .db-turn-mark::before { transition: none; }
  .db-turn-mark.is-busy::before { animation: none; }
}
/* Each turn is its own surface, so a card reads as a stack of rounds. */
.db-turn {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 10px 12px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-shadow-lv1);
}
.db-turn[data-status="running"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-business-primary);
}
.db-turn[data-status="needs-input"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-warn-primary);
}
.db-turn[data-status="failed"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l2));
}
.db-turn-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.db-turn-no { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-turn-tag { flex: none; padding: 0 5px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 15px; }
.db-turn-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
.db-turn-status { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary); }
/* The ask above this line, the answer below it. */
.db-turn-answer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
}
.db-turn-answer > .db-progress { margin-top: 0; }
.db-queue {
  margin-top: 10px;
  padding: 8px 10px 7px;
  border: 1px dashed var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
}
.db-queue-head { display: flex; align-items: baseline; gap: 8px; font-size: 11.5px; }
.db-queue-title { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-queue-hint { color: var(--dsw-alias-label-tertiary); }
.db-queue-list { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.db-queue-row { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; }
.db-queue-no {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.db-queue-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.db-queue-attach { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-queue-steer {
  flex: none;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-queue-steer:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
.db-queue-steering { flex: none; font-size: 11px; color: var(--dsw-alias-state-business-primary); }
.db-steers { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.db-steer {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  padding-left: 8px;
  border-left: 2px solid var(--dsw-alias-state-business-primary);
}
.db-steer-tag { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 10.5px; }
.db-steer-text { min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; white-space: pre-wrap; word-break: break-word; }
.db-queue-cancel {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-queue-cancel:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turn-answer > .db-report { margin-top: 0; padding-top: 0; border-top: 0; }
.db-turn-note { margin-top: 6px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
/* A failed turn whose Session kept working: the warning ink keeps it apart
   from the plain hints that share this line's type. */
.db-continues { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
/* The turn's changed files: one fixed block whatever the count, so the card
   keeps its height and the list scrolls inside. */
.db-changes {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  overflow: hidden;
}
.db-changes-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}
.db-changes-title { flex: none; font-weight: 600; white-space: nowrap; }
.db-changes-tally {
  flex: none;
  display: inline-flex;
  gap: 6px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-changes-tally .is-add { color: var(--dsw-alias-state-success-primary); }
.db-changes-tally .is-del { color: var(--dsw-alias-state-error-primary); }
.db-changes-list { margin: 0; padding: 0; list-style: none; max-height: 168px; overflow: auto; overscroll-behavior: contain; }
.db-change-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 8px;
  width: 100%;
  padding: 4px 9px;
  border: 0;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-change-row:first-child { border-top: 0; }
.db-change-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-change-name { grid-column: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-change-path {
  grid-column: 1;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
.db-change-counts {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  display: inline-flex;
  gap: 5px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-change-counts .is-add { color: var(--dsw-alias-state-success-primary); }
.db-change-counts .is-del { color: var(--dsw-alias-state-error-primary); }
.db-change-line { display: flex; align-items: stretch; }
.db-change-line .db-change-row { flex: 1; min-width: 0; }
.db-change-line + .db-change-line { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-change-line:first-child { border-top: 0; }
.db-change-row { border-top: 0; }
.db-change-open {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 9px;
  border: 0;
  border-left: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-change-open:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-change-open-caret { font-size: 9px; line-height: 1; }
/* Open-with menu: a flat list anchored at the click, with a pin per row. */
.db-openmenu {
  position: fixed;
  z-index: 90;
  display: flex;
  flex-direction: column;
  max-height: min(400px, calc(100vh - 24px));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
}
.db-openmenu-head {
  padding: 5px 8px 6px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.db-openmenu-line { display: flex; align-items: center; gap: 2px; }
.db-openmenu-row {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.db-openmenu-row:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-openmenu-row.is-current { color: var(--dsw-alias-label-primary); }
.db-openmenu-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.db-openmenu-tag { margin-left: auto; color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.db-openmenu-pin {
  flex: none;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.db-openmenu-pin:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-state-business-primary); }
.db-openmenu-sep { height: 1px; margin: 4px 2px; background: var(--dsw-alias-border-l1); }
.db-openmenu-sub { padding: 4px 8px 2px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-openmenu-apps { display: flex; flex-direction: column; }
.db-openmenu-note { padding: 4px 8px 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-openmenu .is-disabled .db-openmenu-row { opacity: .45; cursor: default; }
.db-view-open {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}
.db-view-open:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turns-toggle {
  align-self: flex-start;
  margin-top: 9px;
  padding: 0;
  border: none;
  background: none;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-turns-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-turns-note { margin-top: 6px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-progress {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.db-progress .db-spinner {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: db-spin .9s linear infinite;
}
@keyframes db-spin { to { transform: rotate(360deg) } }
.db-live {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
  overflow: hidden;
}
.db-live-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.db-live-title { font-weight: 600; letter-spacing: .02em; }
.db-live-hidden { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 10.5px; }
.db-live-scroll { display: flex; align-items: stretch; }
.db-live-body {
  flex: 1 1 auto;
  min-width: 0;
  height: 84px;
  overflow-y: auto;
  padding: 4px 9px;
  scrollbar-width: thin;
  mask-image: linear-gradient(to bottom, transparent 0, #000 8px, #000 calc(100% - 8px), transparent 100%);
}
.db-live-nav {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  padding: 4px 3px;
  border-left: 1px solid var(--dsw-alias-border-l1);
}
.db-live-navbtn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.db-live-navbtn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
}
.db-live-navbtn:disabled { opacity: .35; cursor: default; }
.db-live-resize {
  position: relative;
  height: 7px;
  margin-top: -1px;
  cursor: ns-resize;
  touch-action: none;
}
.db-live-resize::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 3px;
  width: 26px;
  height: 2px;
  margin-left: -13px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3);
  opacity: 0;
  transition: opacity .12s ease;
}
.db-live:hover .db-live-resize::after,
.db-live-resize:focus-visible::after { opacity: 1; }
.db-live-resize:focus-visible { outline: none; }
.db-live.is-resizing { user-select: none; }
.db-live-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 19px;
  font-size: 11.5px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary);
}
.db-live-now {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px 6px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11.5px;
  min-width: 0;
}
.db-live-head + .db-live-now { border-top: none; }
.db-live-now .db-spinner {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: db-spin .9s linear infinite;
}
.db-live-now span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-live-now.is-waiting { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
.db-live-row.is-note { color: var(--dsw-alias-label-tertiary); }
.db-live-note { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-style: italic; }
.db-live-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-label-tertiary);
}
.db-live-dot.is-running { background: var(--dsw-alias-state-business-primary); animation: db-live-pulse 1.2s ease-in-out infinite; }
.db-live-dot.is-ok { background: var(--dsw-alias-state-success-primary); }
.db-live-dot.is-error { background: var(--dsw-alias-state-error-primary); }
.db-live-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-label-tertiary);
}
.db-live-icon.is-running { color: var(--dsw-alias-state-business-primary); }
.db-live-icon.is-ok { color: var(--dsw-alias-state-success-primary); }
.db-live-icon.is-error { color: var(--dsw-alias-state-error-primary); }
@keyframes db-live-pulse { 50% { opacity: .35 } }
@media (prefers-reduced-motion: reduce) {
  .db-live-dot.is-running { animation: none; }
}
.db-live-name {
  flex: none;
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}
.db-live-summary { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-live-time { flex: none; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; font-size: 10.5px; }
.db-live-row:is(button) {
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  font-family: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-live-row:is(button):hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-live-row:is(button):focus-visible { outline: 1px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.db-live-chevron { flex: none; opacity: .45; transition: transform .14s ease, opacity .14s ease; }
.db-live-row:hover .db-live-chevron { opacity: .9; }
.db-live-chevron.is-open { transform: rotate(180deg); }
.db-live-entry { display: flex; flex-direction: column; min-width: 0; }
.db-live-detail {
  margin: 2px 0 6px 13px;
  padding: 2px 0 2px 8px;
  border-left: 2px solid var(--dsw-alias-border-l2);
}
.db-live-detail-block + .db-live-detail-block { margin-top: 7px; }
.db-live-detail-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
  line-height: 15px;
}
.db-live-detail-text {
  margin: 3px 0 0;
  max-height: 220px;
  overflow: auto;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-live-detail-note { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-live-diff {
  margin-top: 6px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.45;
}
.db-live-diff .db-diff-head { padding: 4px 8px; }
.db-live-diff-rows { max-height: 220px; overflow: auto; padding: 2px 0; }
.db-live-diff-rows .db-diff-row { padding: 0 8px; }
.db-report {
  margin-top: 10px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
  padding-top: 9px;
}
.db-report-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-report-head:hover { color: var(--dsw-alias-label-primary); }
.db-report-head strong { color: var(--dsw-alias-state-business-primary); font-weight: 600; }
.db-report-head .db-chevron { margin-left: auto; }
.db-report-wrap { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .22s cubic-bezier(.2,.7,.3,1), opacity .16s ease; }
.db-report.is-collapsed .db-report-wrap { grid-template-rows: 0fr; opacity: 0; }
.db-report-inner { min-height: 0; overflow: hidden; }
.db-report-body { margin-top: 6px; font-size: 13px; color: var(--dsw-alias-label-primary); }
/* The native Markdown sheet is tuned for a full conversation column; shorten
   its block rhythm so a card reply keeps the board's density. */
.db-report-md > div { font-size: 13px; line-height: 1.6; }
.db-report-md :is(p, ul, ol, blockquote, pre) { margin: 6px 0; }
.db-report-md :is(ul, ol) { padding-left: 18px; }
.db-report-md :is(h1, h2, h3, h4, h5, h6) { margin: 10px 0 6px; font-size: 14px; line-height: 1.4; }
.db-report-md hr { margin: 10px 0; }
.db-report-md .md-code-block { margin: 6px 0; }
.db-report-md :is(th, td) { padding: 6px 8px; }
.db-prose { white-space: pre-wrap; word-break: break-word; }
.db-prose + .db-prose { margin-top: 6px; }
.db-code {
  margin: 8px 0;
  padding: 9px 11px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
}
.db-error-text {
  margin-top: 9px;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-actions { display: flex; align-items: center; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
/* Card actions are real buttons: an outline pill reads as clickable where bare
   text on the card background reads as a label. Text color stays the secondary
   ink the card already uses. */
.db-actions .db-btn {
  gap: 5px;
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 18px;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-actions .db-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-primary);
}
.db-actions .db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-actions .db-btn.is-quiet:hover { color: var(--dsw-alias-label-primary); }
.db-actions .db-btn.is-primary {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-actions .db-btn.is-primary:hover { color: #fff; }
.db-actions .db-btn.is-danger:hover {
  border-color: var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l4));
  background: var(--dsw-alias-state-error-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-error-primary);
}
/* Fork confirmation: a small bubble pinned to the fork button. It is portaled
   to <body> because the feed clips anything positioned past a card's edge, and
   it carries an arrow so it stays attached to the button it belongs to. */
.db-fork-wrap { display: inline-flex; }
.db-actions .db-btn.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-confirm {
  position: fixed;
  z-index: 60;
  box-sizing: border-box;
  width: 272px;
  max-width: calc(100vw - 24px);
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  /* A solid surface, not the translucent menu fill the pickers use: this bubble
     is small and carries a warning, so text behind it must not read through. */
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.55;
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-confirm-arrow {
  position: absolute;
  width: 9px;
  height: 9px;
  background: var(--dsw-alias-bg-layer-1);
  transform: rotate(45deg);
}
.db-confirm.is-above .db-confirm-arrow {
  bottom: -5px;
  border-right: 1px solid var(--dsw-alias-border-l2);
  border-bottom: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm.is-below .db-confirm-arrow {
  top: -5px;
  border-top: 1px solid var(--dsw-alias-border-l2);
  border-left: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm-text { display: flex; flex-direction: column; gap: 3px; }
.db-confirm-warn { color: var(--dsw-alias-state-error-primary); font-weight: 600; }
.db-confirm-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 10px; }
.db-confirm-btn {
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-confirm-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-confirm-btn.is-primary { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-confirm-btn.is-danger { border-color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-state-error-primary); color: #fff; }
.db-confirm-btn.is-go { border-color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-state-success-primary); color: #fff; font-weight: 500; }
.db-confirm-btn.is-primary:hover { background: var(--dsw-alias-state-business-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-danger:hover { background: var(--dsw-alias-state-error-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-go:hover { background: var(--dsw-alias-state-success-primary); color: #fff; filter: brightness(1.06); }
.db-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.db-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-btn:disabled { opacity: .45; cursor: default; }
.db-btn.is-primary {
  background: var(--dsw-alias-state-business-primary);
  border-color: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-btn.is-primary:hover { filter: brightness(1.05); color: #fff; }
.db-btn.is-danger:hover { color: var(--dsw-alias-state-error-primary); }
.db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-reply { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
/* The reply box anchors the candidate menu that opens above it. */
.db-reply-input { position: relative; }
.db-ta {
  width: 100%;
  box-sizing: border-box;
  resize: none;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: var(--db-input-inset-y, 7px) var(--db-input-inset-x, 10px);
  outline: none;
}
.db-ta:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-wrap { position: relative; flex: none; }
.db-toast {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  z-index: 25;
  max-width: min(560px, calc(100% - 40px));
  padding: 7px 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, 0.16));
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
  animation: db-toast-in .2s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-toast-in {
  from { opacity: 0; transform: translate(-50%, 8px) }
  to { opacity: 1; transform: translate(-50%, 0) }
}
.db-toast { transform: translateX(-50%); }
/* The return control rides the composer card's own box: the same side clearance
   and dock inset the input card uses, so the pill lines up with the card's inner
   axis instead of sitting flush against the column edge. */
.db-return-dock {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: calc(100% - 2 * var(--dsh-composer-side-clearance, 16px) - 2 * var(--dsh-composer-dock-inset, 8px));
  max-width: calc(var(--dsh-composer-card-max-width, 952px) - 2 * var(--dsh-composer-dock-inset, 8px));
  margin: 0 auto;
  padding: 0 0 4px;
}
.db-return-error {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
}
.db-return-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 11px 4px 7px;
  border: 1px solid var(--dsw-alias-state-business-primary);
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .24);
}
.db-return-btn:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  filter: brightness(1.08);
}
.db-composer { border-top: 1px solid var(--dsw-alias-border-l1); padding: 11px 28px 16px; background: var(--dsw-alias-bg-base); }
.db-composer-box {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 8px 11px 6px;
}
.db-composer-box:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 7px; }
.db-target { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; max-width: 100%; margin-bottom: 4px; font-size: 11.5px; }
.db-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  padding: 1px 4px 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-target-chip.is-session { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
.db-target-chip button {
  flex: none;
  border: none;
  background: none;
  padding: 0 2px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1.1;
  opacity: .55;
}
.db-target-chip button:hover { opacity: 1; }
.db-target-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-session { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-wrap { position: relative; display: inline-flex; }
.db-composer-ta {
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
  max-height: 180px;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: var(--db-input-inset-y, 2px) var(--db-input-inset-x, 0px);
}
/* The board's text boxes are contenteditable editors now, so the surface has to
   carry what a textarea gave for free: scroll instead of growing, and room for
   the inline quote blocks. */
.db-input-box {
  position: relative;
  /* The surface's own text insets, declared once: the framed boxes use them for
     their padding and the empty-state placeholder uses them for its position, so
     the prompt sits exactly where the first typed character will. */
  --db-input-inset-x: 10px;
  --db-input-inset-y: 7px;
}
/* A box whose surface sits flush inside a card of its own, like the composer. */
.db-input-box.is-flush { --db-input-inset-x: 0px; --db-input-inset-y: 2px; }
.db-input { overflow-y: auto; white-space: pre-wrap; word-break: break-word; }
.db-input p { margin: 0; }
.db-input:focus { outline: none; }
.db-input-placeholder {
  position: absolute;
  top: var(--db-input-inset-y, 7px);
  left: var(--db-input-inset-x, 10px);
  right: var(--db-input-inset-x, 10px);
  color: var(--dsw-alias-label-tertiary);
  line-height: 1.55;
  pointer-events: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Find in a draft: a strip inside the box, so the bar never covers the text it
   is pointing at. Matches are painted with the Custom Highlight API, which keeps
   foreign markup out of the editor's DOM. */
.db-find {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 2px 3px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-find-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  padding: 2px 4px;
}
.db-find-count {
  flex: none;
  padding: 0 2px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-find-btn {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-find-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-find-btn:disabled { opacity: .4; cursor: default; }
::highlight(db-find-all) { background-color: rgba(255, 196, 64, .45); }
::highlight(db-find-active) { background-color: rgba(255, 138, 0, .85); color: #1b1b1b; }
/* One quoted excerpt, inline in the text it will be sent with: typing continues
   after it on the same line, the way a Session composer's quote does. The chip
   is as wide as its text, up to a ceiling; past that it clips, and the hover
   title carries the whole quote. */
.db-quote-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  box-sizing: border-box;
  max-width: min(80%, 300px);
  margin: 0 2px;
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  line-height: inherit;
  vertical-align: baseline;
  user-select: none;
}
.db-quote-chip-mark {
  flex: none;
  font-size: 13px;
  line-height: 1;
  opacity: .8;
}
.db-quote-chip-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-quote-chip-x {
  flex: none;
  border: none;
  border-radius: 50%;
  background: none;
  padding: 0 1px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  opacity: .55;
}
.db-quote-chip-x:hover { opacity: 1; color: var(--dsw-alias-label-primary); }
/* One page annotation inside the draft: the same inline shape as a quote, with a
   warm tint and a target mark so the two are told apart at a glance. The block
   behind it is what the prompt carries; clicking the chip removes it. */
.db-anno-chip {
  background: var(--dsw-alias-state-warn-tertiary, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary));
  cursor: pointer;
}
.db-anno-mark { font-size: 12px; }
/* One picked reference, session, workspace, skill, or command inside the draft. */
.db-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 260px;
  margin: 0 1px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-state-business-primary);
  font-size: 12px;
  line-height: 19px;
  vertical-align: baseline;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}
.db-chip:hover { background: var(--dsw-alias-state-business-tertiary); }
.db-chip.is-session { color: var(--dsw-alias-label-secondary); }
.db-chip.is-workspace { color: var(--dsw-alias-label-secondary); }
.db-chip.is-command { color: var(--dsw-alias-label-secondary); font-family: var(--dsw-font-mono, ui-monospace, monospace); }
.db-chip.is-skill { color: var(--dsw-alias-label-secondary); }
.db-composer-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
/* Attach circle: the Session composer's own control — 28px, selector fill,
   primary glyph — so the row opens the way the composer above it does. */
.db-add {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-specific-selector);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.db-add:hover { background: var(--dsw-alias-interactive-bg-hover-solid, var(--dsw-alias-bg-overlay)); }
.db-controls { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
.db-control {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 300px;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease;
}
.db-control.is-disabled { cursor: default; }
.db-control:hover { border-color: var(--dsw-alias-border-l3); }
.db-control:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-control svg { flex: none; opacity: .8; }
.db-control-label { flex: none; color: var(--dsw-alias-label-tertiary); }
/* The value is a real button so the popup has one keyboard anchor; it is the
   trigger for the picker, never a native <select>. */
.db-control-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 176px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  outline: none;
  cursor: pointer;
}
.db-control.is-wide .db-control-btn { max-width: 236px; }
.db-control-btn:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-control-btn:disabled .db-control-caret { opacity: .4; }
.db-model-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 17px;
  font-weight: 500;
  white-space: nowrap;
}
.db-model-badge.is-neutral { background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); }
.db-model-badge.is-info { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent); color: var(--dsw-alias-state-business-primary); }
.db-model-badge.is-success { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); color: var(--dsw-alias-state-success-primary); }
.db-model-badge.is-warning { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); color: var(--dsw-alias-state-warn-primary); }
.db-control-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-control-caret { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 9px; line-height: 1; }
/* Picker popup: fixed and portaled to <body>, because the composer's own box
   clips anything absolutely positioned past its edge. Its height is capped so
   one long catalog scrolls inside the card instead of running off screen. */
.db-popup {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  min-width: 240px;
  max-width: min(360px, calc(100vw - 24px));
  max-height: min(400px, calc(100vh - 24px));
  padding: 4px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-popup.is-wide { width: min(380px, calc(100vw - 24px)); }
/* Pane switch inside the model pill's popup: the shell's segmented control, sized
   for the popup's tighter padding so it never competes with the list. */
.db-popup-seg { flex: none; padding: 2px 4px 5px; }
.db-popup-seg .db-seg button { padding: 2px 10px; font-size: 11px; }
@keyframes db-popup-in { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
.db-popup-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 2px 2px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-popup-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-popup-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-popup-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-popup-list { min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-popup-group {
  padding: 6px 8px 3px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: .02em;
}
.db-popup-empty { padding: 10px 8px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; text-align: center; }
.db-popup-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 4px 7px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-popup-row:hover:not(:disabled), .db-popup-row:focus-visible, .db-popup-row.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-popup-row:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-popup-check { flex: none; width: 12px; color: var(--dsw-alias-state-business-primary); font-size: 11px; }
.db-popup-main { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 1px; }
.db-popup-title { display: flex; align-items: center; gap: 4px; min-width: 0; }
.db-popup-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-popup-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-popup-meta { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-popup-hint { flex: none; padding: 4px 8px 2px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-modes { display: inline-flex; padding: 2px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); }
.db-mode {
  padding: 2px 9px;
  border: none;
  border-radius: var(--dsw-radius-xs, 3px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-mode.is-active { background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); }
.db-hint { flex: 1; min-width: 120px; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-hint.is-warn { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
.db-mention {
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  width: 320px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-mention-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-mention-item.is-active, .db-mention-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-mention-empty { padding: 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-mention-foot { padding: 5px 8px 2px; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 10.5px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 3px; }
.db-mention-crumb { position: sticky; top: -4px; z-index: 1; display: flex; align-items: center; gap: 5px; padding: 4px 8px; margin-bottom: 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-mention-up { display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.db-mention-up:hover { color: var(--dsw-alias-label-primary); }
.db-mention-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.db-mention-section {
  padding: 5px 8px 3px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 10px;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.db-mention-item.is-session { align-items: flex-start; }
.db-mention-main { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.db-mention-title { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-meta { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-mention-ctx { color: var(--dsw-alias-label-secondary); }
.db-mention-glyph { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 14px; color: var(--dsw-alias-label-tertiary); }
.db-mention-glyph.is-slash { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 600; }
.db-mention-item.is-command .db-mention-title,
.db-mention-item.is-skill .db-mention-title { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
.db-mention-hint { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px; border-radius: 3px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-tertiary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
.db-mention-tag { flex: none; padding: 0 4px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 3px; color: var(--dsw-alias-label-tertiary); font-size: 9.5px; }
.db-picker {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  width: 380px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-picker-target {
  display: flex;
  flex-direction: column;
  left: 0;
  right: auto;
  width: 420px;
  max-width: calc(100vw - 32px);
  max-height: 380px;
  padding: 0;
  overflow: hidden;
}
.db-picker-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 6px 6px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-picker-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-picker-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-picker-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-picker-note {
  flex: none;
  padding: 0 10px 4px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-picker-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 4px 4px;
}
.db-picker-more {
  flex: none;
  margin: 0 6px 6px;
  padding: 5px 8px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-picker-more:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-target-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 320px;
  padding: 3px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-target-btn:hover { border-color: var(--dsw-alias-border-l3); }
/* Handoff rides the target row: a pill next to the workspace chip, sized and
   padded like it, so "which session this comes from" reads in one line. */
.db-handoff-wrap { position: relative; display: inline-flex; min-width: 0; max-width: 100%; }
.db-handoff-chip {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 300px;
  padding: 1px 4px 1px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
.db-handoff-chip:hover { color: var(--dsw-alias-label-primary); }
.db-handoff-chip.is-off { border: 1px dashed var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-tertiary); }
.db-handoff-chip.is-off:hover { border-color: var(--dsw-alias-border-l3); color: var(--dsw-alias-label-secondary); }
.db-handoff-chip.is-error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.db-handoff-chip.is-busy { opacity: .75; }
.db-handoff-chip svg { flex: none; }
.db-handoff-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 260px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-handoff-x {
  flex: none;
  padding: 0 2px 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  opacity: .55;
  cursor: pointer;
}
.db-handoff-x:hover { opacity: 1; color: var(--dsw-alias-state-error-primary); }
.db-handoff-act {
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  opacity: .6;
  cursor: pointer;
}
.db-handoff-act:hover { opacity: 1; color: var(--dsw-alias-label-primary); }
.db-handoff-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-handoff-menu { left: 0; right: auto; width: 380px; max-height: 360px; }
.db-handoff-preview { width: min(720px, 100%); max-height: min(84vh, 760px); }
.db-handoff-preview-text {
  flex: 1;
  min-height: 320px;
  margin: 0;
  padding: 12px 16px;
  border: 0;
  outline: 0;
  resize: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.db-handoff-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-handoff-item:hover, .db-handoff-item.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-handoff-item.is-active .db-mention-title { color: var(--dsw-alias-state-business-primary); }
.db-target-btn-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.db-target-btn-meta { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-caret { color: var(--dsw-alias-label-tertiary); font-size: 9px; flex: none; }
.db-badge.is-quiet { color: var(--dsw-alias-label-tertiary); border-color: var(--dsw-alias-border-l1); max-width: 200px; }
/* The prose a question was asked from: a plain surface, so it reads as the
   turn's own text rather than as part of the question card below it. */
.db-context {
  margin-top: 9px;
  padding: 7px 10px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  min-width: 0;
}
.db-context-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-context-title { font-weight: 600; letter-spacing: .02em; }
.db-context-body { margin-top: 4px; min-width: 0; }
.db-context-body .db-report-body { margin-top: 0; font-size: 12.5px; }
.db-context-body .db-report-md > div { font-size: 12.5px; }
.db-pending {
  margin-top: 9px;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-state-warn-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-warn-tertiary, var(--dsw-alias-bg-base));
}
.db-pending-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); font-size: 11.5px; font-weight: 600; }
.db-pending-head .db-spacer { flex: 1; }
.db-pending-count { font-weight: 500; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-pending-title { margin-top: 5px; font-size: 12.5px; color: var(--dsw-alias-label-primary); word-break: break-word; }
.db-pending-text { margin-top: 3px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; word-break: break-word; }
.db-pending-note { margin-top: 5px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-pending-q + .db-pending-q { margin-top: 9px; }
.db-pending-detail {
  margin-top: 5px;
  max-height: 180px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  white-space: pre-wrap;
}
.db-pending-detail.is-clamped { max-height: 78px; overflow: hidden; }
.db-pending-actions { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.db-pending.is-quiet { background: transparent; border-style: dashed; }
.db-q { margin-top: 4px; }
.db-q-head { display: flex; align-items: center; gap: 8px; min-height: 18px; }
.db-q-progress { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 500; white-space: nowrap; word-spacing: -2px; }
.db-q-header { color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-q-question { margin-top: 4px; font-size: 13px; color: var(--dsw-alias-label-primary); white-space: pre-wrap; word-break: break-word; }
.db-q-detail {
  margin-top: 6px;
  max-height: 200px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
}
.db-q-detail.is-clamped { max-height: 84px; overflow: hidden; }
.db-q-options { display: flex; flex-direction: column; gap: 1px; margin-top: 7px; }
.db-q-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px 10px 8px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-q-option:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-option.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-index {
  display: grid;
  place-items: center;
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
}
.db-q-option.is-active .db-q-index { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-q-label { flex: 1; min-width: 0; word-break: break-word; }
.db-q-desc { display: block; margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; white-space: pre-wrap; }
.db-q-custom {
  width: 100%;
  box-sizing: border-box;
  margin-top: 7px;
  padding: var(--db-input-inset-y, 7px) var(--db-input-inset-x, 10px);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  line-height: 1.55;
  outline: none;
}
.db-q-custom:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-q-pager { display: flex; align-items: center; gap: 6px; margin-top: 9px; }
/* Quoted excerpts travel above the box they belong to: the chip is the shell's
   own, so a quote made on a card is removed the same way it is inside a Session. */
/* The pill is fixed to the viewport and portaled to <body>: a card clips its own
   box, so an in-flow button would be cut at the card edge. */
.db-quote-pill-wrap { position: fixed; z-index: 60; display: inline-flex; pointer-events: auto; }
.db-quote-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .18));
}
.db-quote-pill:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }
.db-quote-pill:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-attach-rail { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 6px; }
.db-attach {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 240px;
  padding: 3px 6px 3px 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.db-attach-thumb { width: 24px; height: 24px; object-fit: cover; border-radius: var(--dsw-radius-xs, 3px); flex: none; }
/* The thumbnail is the button that opens the full-screen viewer. */
.db-attach-open {
  display: grid;
  place-items: center;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 3px);
  background: none;
  cursor: zoom-in;
}
.db-attach-open:hover .db-attach-thumb { outline: 1px solid var(--dsw-alias-state-business-primary); }
.db-attach-open:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
/* Full-screen image viewer for a draft's screenshot. */
.db-lightbox {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 40px;
  background: rgba(0, 0, 0, .78);
  backdrop-filter: blur(2px);
  animation: db-mask-in .16s ease both;
  cursor: zoom-out;
}
.db-lightbox-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  max-height: 100%;
  margin: 0;
  cursor: default;
}
.db-lightbox img {
  display: block;
  max-width: min(96vw, 1600px);
  max-height: calc(100vh - 130px);
  border-radius: var(--dsw-radius-md);
  box-shadow: 0 24px 64px rgba(0, 0, 0, .45);
  background: var(--dsw-alias-bg-base);
  object-fit: contain;
}
.db-lightbox-caption {
  max-width: min(96vw, 900px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(255, 255, 255, .82);
  font-size: 12px;
}
.db-lightbox-close {
  position: absolute;
  top: 18px;
  right: 20px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, .28);
  border-radius: 50%;
  background: rgba(0, 0, 0, .35);
  color: #fff;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.db-lightbox-close:hover { background: rgba(0, 0, 0, .6); }
.db-lightbox-close:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.db-attach-glyph { flex: none; opacity: .7; margin: 0 2px; }
.db-attach-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-attach-size { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-attach-remove {
  flex: none;
  padding: 0 2px;
  border: none;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-attach-remove:hover { color: var(--dsw-alias-state-error-primary); }
.db-attach-btn { padding: 4px 7px; }
.db-attach-summary { display: flex; align-items: center; gap: 6px; margin-top: 7px; flex-wrap: wrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-attach-label { flex: none; }
.db-attach-summary .db-attach-name { max-width: 160px; }
.db-attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 180px;
  padding: 1px 6px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: default;
}
.db-attach-chip.is-image { cursor: zoom-in; }
.db-attach-chip:hover { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-attach-chip .db-attach-name { max-width: 140px; }
.db-preview {
  position: fixed;
  z-index: 70;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 340px;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0, 0, 0, .2));
  pointer-events: none;
  animation: db-preview-in .14s ease both;
}
@keyframes db-preview-in { from { opacity: 0; transform: translateY(3px) } to { opacity: 1; transform: none } }
.db-preview.is-above { translate: 0 -100%; }
.db-preview img {
  display: block;
  max-width: 324px;
  max-height: 220px;
  border-radius: var(--dsw-radius-xs, 3px);
  object-fit: contain;
  background: var(--dsw-alias-bg-base);
}
.db-preview-meta { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-preview.is-empty { max-width: 260px; gap: 5px; padding: 9px 11px; }
.db-preview-note { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.55; }
.db-preview-meta .db-preview-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); }
.db-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--dsw-alias-label-tertiary);
  text-align: center;
  padding: 40px 20px;
}
.db-empty strong { color: var(--dsw-alias-label-secondary); font-size: 14px; font-weight: 600; }
.db-empty.is-inline { padding: 22px 0; gap: 2px; font-size: 12px; }
/* Live counts in the task header: a status dot and its number per bucket, so the
   header answers "is anything running" without a second panel. */
.db-tally { display: inline-flex; align-items: center; gap: 9px; flex: none; }
.db-tally-item { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.db-tally-value { line-height: 1; }
.db-settings {
  position: absolute;
  top: 58px;
  right: 28px;
  width: 396px;
  max-height: calc(100% - 88px);
  overflow: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0,0,0,.18));
  z-index: 40;
  animation: db-settings-in .18s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-settings-in {
  from { opacity: 0; transform: translateY(-6px) scale(.99) }
  to { opacity: 1; transform: none }
}
.db-field-note { align-items: flex-start; flex-direction: column; gap: 2px; }
.db-field-note .db-field-hint { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
/* Settings dropdown: the board's own trigger and list, never the OS select. */
.db-select {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-select:hover { border-color: var(--dsw-alias-border-l3); }
.db-select.is-open { border-color: var(--dsw-alias-state-business-primary); }
.db-select-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-select-caret { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 9px; }
.db-select-menu {
  position: fixed;
  z-index: 95;
  display: flex;
  flex-direction: column;
  max-height: 320px;
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
}
.db-select-option {
  padding: 5px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.db-select-option:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-select-option.is-active { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-state-business-tertiary); }
.db-select-option:disabled { opacity: .4; cursor: default; }
.db-opener-app { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.db-opener-app > .db-btn { align-self: flex-start; }
.db-opener-more { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
.db-opener-more > summary {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  cursor: pointer;
  list-style: none;
}
.db-opener-more > summary::-webkit-details-marker { display: none; }
.db-opener-more > summary::before { content: '▸ '; color: var(--dsw-alias-label-tertiary); }
.db-opener-more[open] > summary::before { content: '▾ '; }
.db-opener-more[open] > .db-opener { margin-top: 10px; }
.db-opener-apps {
  display: flex;
  flex-direction: column;
  max-height: 148px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
}
.db-opener-app-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.db-opener-app-row:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-opener-app-row.is-active { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-label-primary); }
.db-opener-app-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.db-opener-app-tag { margin-left: auto; font-size: 10px; color: var(--dsw-alias-label-tertiary); }
.db-opener-empty { padding: 6px 8px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-settings-head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px 11px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-settings-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
}
.db-settings-titles { display: flex; flex-direction: column; min-width: 0; }
.db-settings-titles strong { font-size: 13px; font-weight: 500; }
.db-settings-titles span { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-settings-close {
  flex: none;
  width: 24px;
  height: 24px;
  margin-left: auto;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.db-settings-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-settings-body { display: flex; flex-direction: column; gap: 13px; padding: 13px 14px 14px; }
.db-settings-note { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
.db-field { display: flex; flex-direction: column; gap: 6px; }
.db-field-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 500; }
.db-field-label small { margin-left: 5px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; font-weight: 400; }
.db-field input[type=number], .db-field select, .db-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 1.6;
  outline: none;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.db-field select { cursor: pointer; }
.db-field input[type=number]:hover, .db-field select:hover, .db-field textarea:hover { border-color: var(--dsw-alias-border-l3); }
.db-field input[type=number]:focus, .db-field select:focus, .db-field textarea:focus {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px var(--dsw-alias-state-business-tertiary, transparent);
}
.db-field textarea {
  min-height: 108px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.65;
}
.db-seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-base);
  align-self: flex-start;
}
.db-seg button {
  padding: 3px 13px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.db-seg button:hover { color: var(--dsw-alias-label-primary); }
.db-seg button.is-active { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-settings-foot {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-icon { display: inline-flex; align-items: center; justify-content: center; position: relative; }
.db-icon-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 2px var(--dsw-alias-bg-base);
}
.db-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 32px;
  background: var(--dsw-alias-bg-mask-3, rgba(0, 0, 0, 0.42));
  animation: db-mask-in .18s ease both;
}
.db-modal-mask.is-closing { animation: db-mask-out .16s ease both; }
.db-modal {
  display: flex;
  flex-direction: column;
  width: min(860px, 100%);
  max-height: min(78vh, 720px);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
  overflow: hidden;
  animation: db-dialog-in .2s cubic-bezier(.2,.7,.3,1) both;
}
.db-modal-mask.is-closing .db-modal { animation: db-dialog-out .16s ease both; }
.db-modal-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-modal-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-primary);
}
.db-modal-titles { display: flex; flex-direction: column; min-width: 0; }
.db-modal-titles strong { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-modal-titles span {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.db-modal-close {
  flex: none;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.db-modal-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-modal-search {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 16px 0;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-modal-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-modal-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; }
.db-modal-search button { border: 0; background: none; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 14px; line-height: 1; padding: 0 2px; cursor: pointer; }
.db-modal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 8px;
  min-height: 120px;
  padding: 12px 16px;
  overflow: auto;
}
.db-modal-empty { grid-column: 1 / -1; padding: 40px 0; text-align: center; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-thumb {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  transition: border-color .15s ease, transform .15s ease, box-shadow .15s ease;
}
.db-thumb:hover { border-color: var(--dsw-alias-state-business-primary); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-thumb-open {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-thumb-open:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-thumb-restore {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  line-height: 16px;
  cursor: pointer;
  transition: border-color .15s ease, background .15s ease, color .15s ease;
}
.db-thumb-restore:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
}
.db-thumb-top { padding-right: 56px; display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-thumb-title { font-size: 12.5px; font-weight: 500; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-thumb-snippet { color: var(--dsw-alias-label-tertiary); font-size: 11px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-modal-foot { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-tertiary); font-size: 11px; }
@keyframes db-mask-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes db-mask-out { from { opacity: 1 } to { opacity: 0 } }
@keyframes db-dialog-in { from { opacity: 0; transform: translateY(10px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes db-dialog-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(6px) scale(.99) } }
@media (max-width: 1180px) {
  .db-zone-note { display: none; }
}
/* A narrow panel keeps the control as an icon: the label is what takes the room
   the search box needs. Below the last breakpoint even the icon gives way. */
@media (max-width: 700px) {
  .db-fold-all-label { display: none; }
  .db-fold-all { padding: 2px 5px; }
}
@media (max-width: 540px) {
  .db-zone-lead { display: none; }
}
@media (max-width: 860px) {
  .db-zone, .db-folders { padding-left: 16px; padding-right: 16px; }
  .db-head, .db-feed, .db-composer, .db-feedzone > .db-zone-head { padding-left: 16px; padding-right: 16px; }
  .db-search { width: 132px; }
  .db-tally { display: none; }
  .db-settings { right: 16px; width: calc(100% - 32px); }
  .db-modal-mask { padding: 12px; }
  .db-modal { max-height: 86vh; }
  .db-modal-grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
}
/* -- todo view --------------------------------------------------------------- */
/* Two top-level views share one underline tab strip below the board header. */
.db-viewtabs { display: flex; align-items: center; gap: 18px; flex: none; padding: 0 28px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-viewtab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 1px 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.db-viewtab:hover { color: var(--dsw-alias-label-primary); }
.db-viewtab.is-active { color: var(--dsw-alias-label-primary); font-weight: 600; }
.db-viewtab.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary);
}
.db-viewtab:focus-visible, .db-todo-filter:focus-visible, .db-todo-card button:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-viewtab-count {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.db-dispatch-pane { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; }
.db-dispatch-pane[hidden] { display: none; }
.db-todo-view { position: relative; display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; border-top: 1px solid var(--dsw-alias-border-l1); }
.db-todo-toolbar { display: flex; align-items: center; flex: none; gap: 8px; padding: 12px 28px 8px; }
.db-todo-heading { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
.db-todo-heading-title { margin: 0; font-size: 13px; font-weight: 600; }
.db-todo-filters { display: flex; flex: none; flex-wrap: wrap; gap: 4px; padding: 0 28px 10px; }
.db-todo-filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-todo-filter:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l3); }
.db-todo-filter.is-active { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover)); color: var(--dsw-alias-state-business-primary); }
.db-todo-filter-count { font-size: 10.5px; opacity: .78; font-variant-numeric: tabular-nums; }
.db-todo-unavailable {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: none;
  margin: 0 28px 10px;
  padding: 8px 11px;
  border: 1px solid var(--dsw-alias-state-error-primary);
  border-radius: var(--dsw-radius-md);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 1.5;
}
.db-todo-unavailable span { min-width: 0; overflow-wrap: anywhere; }
.db-todo-scroll { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; overflow: auto; padding: 2px 28px 24px; }
.db-todo-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
}
.db-todo-card.is-done, .db-todo-card.is-dropped { opacity: .76; }
.db-todo-card-head { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.db-todo-card-titles { display: flex; flex: 1 1 auto; flex-direction: column; gap: 5px; min-width: 0; }
.db-todo-card-title { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.db-todo-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-meta-item { white-space: nowrap; }
.db-todo-workspace { color: var(--dsw-alias-label-secondary); }
.db-todo-workspace.is-not-ready { color: var(--dsw-alias-state-warn-primary); font-weight: 600; }
.db-todo-state {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10.5px;
  line-height: 17px;
  white-space: nowrap;
}
.db-todo-state.is-running { color: var(--dsw-alias-state-business-primary); }
.db-todo-state.is-waiting { color: var(--dsw-alias-state-warn-primary); }
.db-todo-state.is-failed { color: var(--dsw-alias-state-error-primary); }
.db-todo-state.is-implemented, .db-todo-state.is-done { color: var(--dsw-alias-state-success-primary); }
.db-todo-state.is-dropped, .db-todo-state.is-cancelled, .db-todo-state.is-idle { color: var(--dsw-alias-label-tertiary); }
.db-todo-card-actions { display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px; max-width: 60%; }
.db-todo-blocked { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; line-height: 1.5; }
.db-todo-action-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.db-todo-goal {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.db-todo-policy { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 5px 8px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.db-todo-policy-item { white-space: nowrap; }
.db-todo-brief > summary, .db-todo-report > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.db-todo-brief > summary:hover, .db-todo-report > summary:hover { color: var(--dsw-alias-label-primary); }
.db-todo-brief > summary:focus-visible, .db-todo-report > summary:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-todo-brief-list { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 10px; margin: 8px 0 0; font-size: 12px; line-height: 1.55; }
.db-todo-brief-list dt { color: var(--dsw-alias-label-tertiary); }
.db-todo-brief-list dd { min-width: 0; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-runs { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px dashed var(--dsw-alias-border-l1); }
.db-todo-runs-title { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 600; }
.db-todo-run { display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); }
.db-todo-run-head { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; font-size: 11px; }
.db-todo-run-state { font-weight: 600; }
.db-todo-run-state.is-queued, .db-todo-run-state.is-running { color: var(--dsw-alias-state-business-primary); }
.db-todo-run-state.is-needs-input { color: var(--dsw-alias-state-warn-primary); }
.db-todo-run-state.is-succeeded { color: var(--dsw-alias-state-success-primary); }
.db-todo-run-state.is-failed { color: var(--dsw-alias-state-error-primary); }
.db-todo-run-state.is-cancelled { color: var(--dsw-alias-label-tertiary); }
.db-todo-run-meta { color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.db-todo-run-failure { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-run-noreport { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-run-retry { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; }
.db-todo-steps > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.db-todo-steps > summary:hover { color: var(--dsw-alias-label-primary); }
.db-todo-steps-list { margin: 4px 0 0; padding-left: 18px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
.db-todo-steps-list li { margin: 0 0 3px; overflow-wrap: anywhere; white-space: pre-wrap; }
.db-todo-steps-list code { color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.db-todo-steps-note { margin-top: 3px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-schedule {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 5px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.db-todo-schedule-label { font-weight: 600; }
.db-todo-schedule.is-armed .db-todo-schedule-label { color: var(--dsw-alias-state-business-primary); }
.db-todo-schedule.is-blocked .db-todo-schedule-label { color: var(--dsw-alias-state-warn-primary); }
.db-todo-schedule.is-missed .db-todo-schedule-label { color: var(--dsw-alias-state-error-primary); }
.db-todo-schedule.is-cancelled .db-todo-schedule-label { color: var(--dsw-alias-label-tertiary); }
.db-todo-schedule-at { color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.db-todo-schedule-note { color: var(--dsw-alias-label-tertiary); }
.db-todo-schedule-reason { color: var(--dsw-alias-state-warn-primary); }
.db-todo-auto-busy { color: var(--dsw-alias-label-tertiary); font-size: 11.5px; line-height: 1.5; }
.db-todo-auto { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px dashed var(--dsw-alias-border-l1); }
.db-todo-auto-title { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; }
.db-todo-auto-unavailable { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; line-height: 1.5; }
.db-todo-report-body { max-height: 240px; margin: 6px 0 0; overflow: auto; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-toast { bottom: 12px; }
.db-todo-form { display: flex; flex-direction: column; gap: 12px; }
.db-todo-form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.db-todo-form label.db-field { min-width: 0; }
/* Todo selects reuse the panel's ControlPicker + portaled db-popup. In a form
   they take the field's full width and match the text inputs' height and focus
   treatment, while the list itself keeps the one picker vocabulary. */
.db-todo-form .db-control {
  display: flex;
  width: 100%;
  max-width: none;
  height: 32px;
  box-sizing: border-box;
  gap: 6px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.db-todo-form .db-control:hover { border-color: var(--dsw-alias-border-l3); }
.db-todo-form .db-control:focus-within {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px var(--dsw-alias-state-business-tertiary, transparent);
}
.db-todo-form .db-control > svg { flex: none; opacity: .72; }
.db-todo-form .db-control .db-control-btn {
  flex: 1 1 auto;
  max-width: none;
  min-width: 0;
  gap: 5px;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
}
.db-todo-form .db-control .db-control-btn .db-control-value { flex: 1 1 auto; text-align: left; }
.db-todo-form .db-control .db-control-btn .db-control-caret { margin-left: auto; }
.db-todo-form textarea { min-height: 74px; font-family: inherit; font-size: 12px; line-height: 1.6; }
.db-todo-form select, .db-todo-form .db-text-input { font-size: 12px; }
.db-todo-check { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; cursor: pointer; }
.db-todo-check input { flex: none; }
.db-todo-form-note { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.5; }
/* A pending todo rides above the composer like the workspace chip: one line, removable. */
.db-todo-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin-bottom: 4px;
  padding: 1px 4px 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
  font-size: 11.5px;
}
.db-todo-link-label { flex: none; opacity: .72; }
.db-todo-link-title { min-width: 0; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.db-todo-link button { flex: none; padding: 0 2px; border: 0; background: none; color: inherit; font: inherit; font-size: 12px; line-height: 1.1; opacity: .55; cursor: pointer; }
.db-todo-link button:hover { opacity: 1; }
@media (max-width: 860px) {
  .db-viewtabs { padding-left: 16px; padding-right: 16px; }
  .db-todo-toolbar, .db-todo-filters { padding-left: 16px; padding-right: 16px; }
  .db-todo-unavailable { margin-left: 16px; margin-right: 16px; }
  .db-todo-scroll { padding-left: 16px; padding-right: 16px; }
}
@media (max-width: 720px) {
  .db-todo-card-head { flex-direction: column; gap: 8px; }
  .db-todo-card-actions { justify-content: flex-start; max-width: 100%; }
  .db-todo-form-row { grid-template-columns: minmax(0, 1fr); }
}
`

/**
 * Install the panel's stylesheet, replacing an older copy in place.
 *
 * A client-plugin reload re-runs `apply()` in the same document; returning
 * early on the existing tag would leave the previous version's CSS paired with
 * the new markup, which is exactly how new elements end up unstyled until a
 * full page refresh.
 */
/** Every rule this plugin installs: the board's own sheet plus the browser's. */
function styleText(): string {
  return `${CSS}\n${browserStyles}`
}

function installStyles(): void {
  if (typeof document === 'undefined') return
  const text = styleText()
  const existing = document.querySelector<HTMLStyleElement>('style[data-dsh-plugin="dsh-dispatch-board"]')
  if (existing) {
    if (existing.textContent !== text) existing.textContent = text
    return
  }
  const style = document.createElement('style')
  style.dataset.dshPlugin = 'dsh-dispatch-board'
  style.textContent = text
  document.head.appendChild(style)
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

function statusLabel(status: Status, t: Locale): string {
  switch (status) {
    case 'queued': return t('queued')
    case 'running': return t('running')
    case 'needs-input': return t('needsInput')
    case 'done': return t('done')
    case 'failed': return t('failed')
    case 'stopped': return t('stopped')
  }
}

function statusClass(status: Status): string {
  switch (status) {
    case 'running': return 'is-running'
    case 'needs-input': return 'is-warn'
    case 'done': return 'is-ok'
    case 'failed': return 'is-error'
    default: return ''
  }
}

/** Localized chrome the Markdown renderer needs for code fences and footnotes. */
interface MarkdownLabels {
  code: {
    copyLabel: string
    copiedLabel: string
    toolbarLabels: { codeLabel: string; wrapLabel: string; unwrapLabel: string }
  }
  footnotes: string
}

/** Rewrites one authored image destination to a displayable URL. */
interface MarkdownPathImages {
  /** @param value - the destination exactly as written in the Markdown source. */
  resolve(value: string): string | undefined
}

interface MarkdownTextProps {
  text: string
  labels: MarkdownLabels
  pathImages?: MarkdownPathImages
  /** Resolve one inline-code token into a file opener, or leave it inert. */
  fileMentions?: { resolve(value: string): { open: () => void; label: string; title: string } | undefined }
}

type MarkdownTextComponent = React.ComponentType<MarkdownTextProps>

/** Presentation inputs of the shell's quote chip. */
interface QuoteChipProps {
  text: string
  removal?: { label: string; onRemove: () => void } | undefined
}

/** One current-color glyph from the shell's icon sprite. */
type PrimitiveIcon = React.ComponentType<{ size?: number; className?: string }>

interface PlatformPrimitives {
  MarkdownText?: MarkdownTextComponent
  /** Scopes Markdown navigation: file paths and links reach the card's own viewer. */
  MarkdownDelegateProvider?: React.ComponentType<any>
  /** Shiki-backed code renderer: the shell's own syntax highlighting for previews. */
  CodeBlock?: React.ComponentType<any>
  languageForPath?: (path: string) => string | undefined
  QuotePreview?: React.ComponentType<QuoteChipProps>
  formatQuoteText?: (text: string) => string
  IconApiOutlineRegular?: PrimitiveIcon
  IconBrowseOutlineRegular?: PrimitiveIcon
  IconEditOutlineRegular?: PrimitiveIcon
  IconSearchOutlineRegular?: PrimitiveIcon
  IconGlobeOutlineRegular?: PrimitiveIcon
  IconChecklistOutlineRegular?: PrimitiveIcon
  IconSkillOutlineRegular?: PrimitiveIcon
  IconThinkOutlineRegular?: PrimitiveIcon
  IconContextInjectionOutlineRegular?: PrimitiveIcon
  IconQuestionOutlineRegular?: PrimitiveIcon
  IconDeliverDocRegular?: PrimitiveIcon
  IconCodeOutlineRegular?: PrimitiveIcon
  IconAgentPresetOutlineRegular?: PrimitiveIcon
  IconUsersOutlineRegular?: PrimitiveIcon
  IconSendOutlineRegular?: PrimitiveIcon
  IconPauseOutlineRegular?: PrimitiveIcon
  IconPlayOutlineRegular?: PrimitiveIcon
  IconQueueOutlineRegular?: PrimitiveIcon
  IconStopFillRegular?: PrimitiveIcon
  IconAlarmClockOutlineRegular?: PrimitiveIcon
  IconGoalOutlineRegular?: PrimitiveIcon
  IconPlanOutlineRegular?: PrimitiveIcon
  IconRefreshOutlineRegular?: PrimitiveIcon
  IconCordisPluginOutlineRegular?: PrimitiveIcon
  IconBranchOutlineRegular?: PrimitiveIcon
  IconSparkleRegular?: PrimitiveIcon
}

/**
 * The shell's platform primitives, when this deployment exposes the module.
 *
 * Cards reuse the shell's Markdown renderer and quote chip so a board card looks
 * like the conversation it reports on; both have local fallbacks below, because
 * a deployment without the platform module must still render and quote text.
 */
const primitives: PlatformPrimitives | null = (() => {
  try {
    return require('@deepseek-ai/dsh-client-ui-primitives') as PlatformPrimitives
  } catch {
    return null // No primitives entry in the module table.
  }
})()

const MarkdownText: MarkdownTextComponent | null = primitives?.MarkdownText ?? null
const MarkdownDelegateProvider = primitives?.MarkdownDelegateProvider ?? null
const CodeBlock = primitives?.CodeBlock ?? null
const languageForPath = primitives?.languageForPath ?? null

/**
 * Native tool glyph of one process row.
 *
 * The shell's icon set ships with the platform module the card already loads;
 * a deployment without it (or an unknown tool) falls back to the status dot.
 * @param row - process row to label.
 * @returns the glyph, or undefined when none is available.
 */
function processRowIcon(row: ProcessRow): PrimitiveIcon | undefined {
  if (row.kind === 'tool') {
    switch (row.name) {
      case 'bash':
      case 'pwsh':
        return primitives?.IconApiOutlineRegular
      case 'read':
      case 'read_image':
      case 'web_fetch':
        return primitives?.IconBrowseOutlineRegular
      case 'write':
      case 'edit':
      case 'apply_patch':
        return primitives?.IconEditOutlineRegular
      case 'grep':
      case 'glob':
        return primitives?.IconSearchOutlineRegular
      case 'web_search':
        return primitives?.IconGlobeOutlineRegular
      case 'todo_write':
        return primitives?.IconChecklistOutlineRegular
      case 'skill':
        return primitives?.IconSkillOutlineRegular
      case 'ask_user_question':
        return primitives?.IconQuestionOutlineRegular
      case 'present':
        return primitives?.IconDeliverDocRegular
      case 'run_code':
      case 'lsp':
      case 'find_definition':
      case 'find_references':
      case 'find_implementation':
        return primitives?.IconCodeOutlineRegular
      case 'subagent':
        return primitives?.IconAgentPresetOutlineRegular
      case 'list_agents':
      case 'spawn_teammate':
      case 'team_task_create':
      case 'team_task_get':
      case 'team_task_update':
      case 'team_task_list':
        return primitives?.IconUsersOutlineRegular
      case 'send_message':
        return primitives?.IconSendOutlineRegular
      case 'wait_agent':
      case 'interrupt_agent':
        return primitives?.IconPauseOutlineRegular
      case 'job_list':
        return primitives?.IconPlayOutlineRegular
      case 'job_output':
        return primitives?.IconQueueOutlineRegular
      case 'job_kill':
        return primitives?.IconStopFillRegular
      case 'terminal_open':
      case 'terminal_read':
      case 'terminal_signal':
      case 'terminal_close':
        return primitives?.IconCodeOutlineRegular
      case 'schedule_create':
      case 'schedule_list':
      case 'schedule_view':
      case 'schedule_edit':
      case 'schedule_delete':
      case 'schedule_update':
        return primitives?.IconAlarmClockOutlineRegular
      case 'create_goal':
      case 'get_goal':
      case 'update_goal':
        return primitives?.IconGoalOutlineRegular
      case 'workflow':
        return primitives?.IconPlanOutlineRegular
      case 'ralph':
        return primitives?.IconRefreshOutlineRegular
      case 'cordis_package_inspect':
      case 'cordis_runtime_inspect':
      case 'cordis_run':
      case 'cordis_stop':
      case 'cordis_undefine':
        return primitives?.IconCordisPluginOutlineRegular
      case 'session_search':
      case 'session_event_search':
        return primitives?.IconSearchOutlineRegular
      case 'session_trace':
      case 'session_event_trace':
        return primitives?.IconBranchOutlineRegular
      case 'session_event_read':
        return primitives?.IconBrowseOutlineRegular
      default:
        return primitives?.IconSparkleRegular
    }
  }
  if (row.body === 'reasoning') return primitives?.IconThinkOutlineRegular
  if (row.body === 'context') return primitives?.IconContextInjectionOutlineRegular
  return undefined
}

/**
 * Project selected text as one Markdown blockquote, per line.
 *
 * This is the shell's own encoder, so a quote made here is byte-identical to one
 * made in the conversation composer; the local copy keeps the feature working
 * without the platform module.
 * @param text - selected visible text.
 * @returns one `> `-prefixed line per input line.
 */
function formatQuote(text: string): string {
  const shared = primitives?.formatQuoteText
  if (typeof shared === 'function') return shared(text)
  return text.replace(/\r\n?/gu, '\n').split('\n').map(line => `> ${line}`).join('\n')
}

/**
 * Serialize a draft's quotes and text into one prompt.
 *
 * Quotes lead and each one stands as its own blockquote block; the typed text
 * follows after one blank line, matching how the conversation composer orders a
 * quote inserted before the ask.
 * @param quotes - quoted excerpts in insertion order.
 * @param text - what the user typed.
 * @returns the prompt text, or the typed text alone when nothing is quoted.
 */
/** Find-bar copy shared by every draft editor. */
function findLabels(t: Locale): DraftFindLabels {
  return {
    placeholder: t('draftFindPlaceholder'),
    none: t('draftFindNone'),
    prev: t('draftFindPrev'),
    next: t('draftFindNext'),
    close: t('draftFindClose'),
  }
}

function composeQuoted(quotes: readonly QuoteDraft[], text: string): string {
  const body = text.trim()
  if (quotes.length === 0) return body
  const quoted = quotes.map(quote => formatQuote(quote.text)).join('\n\n')
  return body.length === 0 ? quoted : `${quoted}\n\n${body}`
}

/**
 * Address an authored local image through the Host's authenticated file route,
 * matching how the native chat resolves absolute Markdown image paths.
 * @param value - authored destination; query and fragment suffixes are ignored.
 * @returns a displayable URL, or undefined for unsupported transports and paths.
 */
function localImageUrl(value: string): string | undefined {
  let path: string
  try { path = decodeURIComponent(value.split(/[?#]/u)[0] ?? '') }
  catch { return undefined } // Malformed URL escapes cannot identify a file.
  const base = document.baseURI
  if ((!/^https?:/u.test(base) && !base.startsWith('dsh-app://app/'))
    || (!path.startsWith('/') && !/^[A-Za-z]:[/\\]/u.test(path))
    || /^[/\\]{2}/u.test(path)
    || /[\u0000-\u001f\u007f]/u.test(path)) return undefined
  return new URL(`api/file?path=${encodeURIComponent(path)}`, base).href
}

const PATH_IMAGES: MarkdownPathImages = { resolve: localImageUrl }

/**
 * Build the renderer's chrome copy for one locale revision.
 * @param t - panel locale lookup.
 * @returns labels for code-fence controls and footnotes.
 */
function markdownLabels(t: Locale): MarkdownLabels {
  return {
    code: {
      copyLabel: t('mdCopy'),
      copiedLabel: t('mdCopied'),
      toolbarLabels: { codeLabel: t('mdCode'), wrapLabel: t('mdWrap'), unwrapLabel: t('mdUnwrap') },
    },
    footnotes: t('mdFootnotes'),
  }
}

/**
 * Spellings to try for one authored path, most literal first.
 *
 * A path written from the workspace root often carries a leading slash
 * (`/src/app.ts`, the shape docs and models use). The Host reads that as a real
 * absolute path and finds nothing, so the same path is tried relative to the
 * session's workspace root as well.
 * @param path - the path exactly as the answer spelled it.
 * @returns the path as written, then its workspace-relative spelling.
 */
function filePathCandidates(path: string, cwd?: string): string[] {
  const candidates: string[] = []
  const add = (value: string): void => {
    if (value.length > 0 && !candidates.includes(value)) candidates.push(value)
  }
  add(path)
  // Markdown/answers carry escapes and trailing punctuation from prose.
  let decoded = path
  try {
    decoded = decodeURIComponent(path)
  } catch {
    decoded = path
  }
  add(decoded)
  const trimmed = decoded.replace(/[.,;:)\]}]+$/u, '')
  add(trimmed)
  for (const value of [path, decoded, trimmed]) add(value.replace(/^\.?\/+/u, ''))
  // An answer may repeat the workspace directory name in a path written from
  // outside it (`deepseek-harness/src/app.ts`); the root is already the base.
  const base = cwd?.replace(/[/\\]+$/u, '').split(/[/\\]/u).pop()
  if (base !== undefined && base.length > 0) {
    for (const value of [...candidates]) add(value.replace(new RegExp(`^(?:\\./)?${base.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}/`, 'u'), ''))
  }
  return candidates
}

/**
 * Whether two recorded paths name the same file, tolerating absolute and
 * workspace-relative spellings of one path.
 * @param left - first path, either spelling.
 * @param right - second path, either spelling.
 * @returns whether both end at the same path segments.
 */
function samePath(left: string, right: string): boolean {
  const clean = (value: string): string => value.replace(/\\/gu, '/').replace(/^\.?\/+/u, '')
  const a = clean(left)
  const b = clean(right)
  if (a.length === 0 || b.length === 0) return false
  if (a === b) return true
  return a.endsWith(`/${b}`) || b.endsWith(`/${a}`)
}

/**
 * A Markdown-file token: a separator plus a file extension, never a URL, a
 * command, or a bare word. Inline code that matches is offered as a file opener.
 */
const FILE_TOKEN = /^(?![A-Za-z][A-Za-z0-9+.-]*:\/\/)(?![~{}$*<>|])(?!-)[^\s`\\]*(?:[\\/][^\\s`\\/]+)+\.[A-Za-z0-9]{1,8}(?::\d+(?::\d+)?)?$/u

/**
 * Split one authored inline-code token into a path and an optional line.
 * @param token - inline code exactly as written.
 * @returns the opener coordinates, or undefined when the token names no file.
 */
function fileTokenOf(token: string): { path: string; line?: number } | undefined {
  const value = token.trim()
  if (value.length === 0 || !FILE_TOKEN.test(value)) return undefined
  const match = /^(.*?):(\d+)(?::\d+)?$/u.exec(value)
  if (match === null) return { path: value }
  return { path: match[1] as string, ...(Number(match[2]) > 0 ? { line: Number(match[2]) } : {}) }
}

/**
 * Render the turn's final assistant text.
 *
 * The native chat renders this text as GFM Markdown; the card reuses the
 * shell's renderer when it is available so headings, lists, tables, code and
 * absolute-path images look the same here. A shell without the platform module
 * falls back to plain text with fenced code blocks.
 *
 * File paths open in this card's own viewer instead of the native sidebar: the
 * delegate is what turns Markdown links and inline-code paths into buttons.
 */
function ReportBody({ text, t, onOpenFile, onFileMenu, onOpenLink }: {
  text: string
  t: Locale
  onOpenFile?: (path: string, line?: number) => void
  /** Opens the file's "open with" menu at a viewport point. */
  onFileMenu?: (path: string, line: number | undefined, point: { x: number; y: number }) => void
  /** Opens one http(s) destination where the board's link rule says. */
  onOpenLink?: (href: string) => void
}) {
  const labels = useMemo(() => markdownLabels(t), [t])
  const openFile = useCallback((path: string, options?: { line?: number }) => {
    onOpenFile?.(path, options?.line)
  }, [onOpenFile])
  // A right-click (or a modifier click, captured below) asks where the file
  // should go; both routes end in the same menu.
  const triggerProps = useMemo(() => (onFileMenu === undefined ? undefined : (target: any) => {
    if (target?.kind !== 'file' || typeof target.path !== 'string') return {}
    return {
      onContextMenu: (event: React.MouseEvent) => {
        event.preventDefault()
        onFileMenu(target.path, typeof target.line === 'number' ? target.line : undefined, { x: event.clientX, y: event.clientY })
      },
    }
  }), [onFileMenu])
  const fileMentions = useMemo(() => (onOpenFile === undefined ? undefined : {
    resolve: (token: string) => {
      const file = fileTokenOf(token)
      if (file === undefined) return undefined
      return {
        open: () => onOpenFile(file.path, file.line),
        label: token,
        title: token,
      }
    },
  }), [onOpenFile])
  if (MarkdownText !== null) {
    const body = <MarkdownText text={text} labels={labels} pathImages={PATH_IMAGES} fileMentions={fileMentions} />
    const delegate = onOpenFile !== undefined
    return (
      <div
        className="db-report-body db-report-md"
        data-db-quote-source
        onClickCapture={onFileMenu === undefined ? undefined : (event) => {
          // A modified click asks for the destination instead of opening: the
          // shell hands file buttons no event, so the token on the button is how
          // the path is recovered. Text that is not a file token falls through.
          if (!event.metaKey && !event.ctrlKey) return
          const element = event.target instanceof Element ? event.target.closest('button') : null
          if (element === null) return
          const token = (element.getAttribute('title') ?? element.textContent ?? '').trim()
          const file = fileTokenOf(token)
          if (file === undefined) return
          event.preventDefault()
          event.stopPropagation()
          onFileMenu(file.path, file.line, { x: event.clientX, y: event.clientY })
        }}
      >
        {delegate && MarkdownDelegateProvider !== null
          ? <MarkdownDelegateProvider
              openFile={openFile}
              {...(triggerProps === undefined ? {} : { getTriggerProps: triggerProps })}
              {...(onOpenLink === undefined ? {} : { openExternalLink: (href: string) => onOpenLink(href) })}
            >{body}</MarkdownDelegateProvider>
          : body}
      </div>
    )
  }
  const parts = String(text).split('```')
  return (
    <div className="db-report-body" data-db-quote-source>
      {parts.map((part, index) => index % 2 === 1
        ? <pre key={index} className="db-code">{part.replace(/^[A-Za-z0-9_+-]*\n/, '')}</pre>
        : (part.trim().length > 0 ? <div key={index} className="db-prose">{part}</div> : null))}
    </div>
  )
}

function ContextMeter({ session, t, compact }: { session: SessionRow | undefined; t: Locale; compact?: boolean }) {
  const context = contextOf(session)
  if (!context) {
    return <span className="db-ctx" title={t('ctxLabel')}>{compact ? null : `${t('ctxLabel')} —`}</span>
  }
  const tone = contextTone(context.percent)
  return (
    <span className="db-ctx" title={`${t('ctxLabel')} ${context.percent}% (${Math.round(context.used / 1000)}k / ${Math.round(context.window / 1000)}k)`}>
      {compact ? null : <span className="db-ctx-mini"><span className="db-ctxfill" style={{ width: `${context.percent}%`, background: tone }} /></span>}
      <span style={{ color: tone }}>{context.percent}%</span>
    </span>
  )
}

/** Subscribe to a Session pending-interaction object without trusting its shape. */
function usePendingState(pending: any): any {
  const subscribe = useMemo(
    () => (listener: () => void) => {
      try {
        return typeof pending?.subscribe === 'function' ? pending.subscribe(listener) : () => {}
      } catch {
        return () => {}
      }
    },
    [pending],
  )
  const read = useMemo(
    () => () => {
      try {
        return typeof pending?.getSnapshot === 'function' ? pending.getSnapshot() : null
      } catch {
        return null
      }
    },
    [pending],
  )
  return useSyncExternalStore(subscribe, read, read)
}

/** One choice row of the session question card: numbered, or checkboxed when multi-select. */
function QuestionOption(props: {
  index: number
  label: string
  description?: string
  active: boolean
  multi: boolean
  onClick: () => void
}) {
  const { index, label, description, active, multi, onClick } = props
  return (
    <button
      type="button"
      className={`db-q-option${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="db-q-index" aria-hidden>{multi ? (active ? '✓' : '') : index + 1}</span>
      <span className="db-q-label">
        {label}
        {description ? <span className="db-q-desc">{description}</span> : null}
      </span>
    </button>
  )
}

/**
 * Pending question batch, one question at a time.
 *
 * The Session composer asks its questions one per card with the same numbered
 * option rows and a 上一题/下一题 pager; a batch spread out at once in the
 * dispatch card would answer the same protocol in a different shape, so this
 * mirrors that card and submits the whole batch only from the last question.
 */
function QuestionSteps(props: {
  thread: Thread
  pending: any
  board: Board
  t: Locale
  /** Card-level quote handoff: takes one excerpt into the question being answered. */
  quoteSink: React.MutableRefObject<((text: string) => boolean) | null>
}) {
  const { thread, pending, board, t, quoteSink } = props
  const questions: any[] = Array.isArray(pending?.questions) ? pending.questions : []
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<Record<string, string[]>>({})
  const [custom, setCustom] = useState<Record<string, string>>({})
  // Each question keeps its own draft; the editor is keyed by question id, so
  // switching back restores what that answer already holds.
  const answerInput = useRef<BoardInputHandle | null>(null)
  const [openDetail, setOpenDetail] = useState(false)
  const [busy, setBusy] = useState(false)

  const total = questions.length
  const current = questions[Math.min(index, Math.max(0, total - 1))]
  // The card owns the selection gesture but not this box, so the question being
  // answered lends it a sink: a quote taken anywhere on the card lands here while
  // the batch is open.
  useEffect(() => {
    if (current === undefined) return
    const id = String(current.id)
    const take = (text: string): boolean => {
      answerInput.current?.insertQuote(text)
      return true
    }
    quoteSink.current = take
    return () => {
      if (quoteSink.current === take) quoteSink.current = null
    }
  }, [quoteSink, current?.id])

  if (current === undefined) return null

  const active = selected[current.id] ?? []
  const multi = current?.multiSelect === true
  const options: any[] = Array.isArray(current?.options) ? current.options : []
  const detail = typeof current?.detail === 'string' ? current.detail : ''
  const answered = (question: any): boolean =>
    (selected[question?.id]?.length ?? 0) > 0
    || (custom[question?.id] ?? '').trim().length > 0
  const allAnswered = total > 0 && questions.every(answered)

  const pick = (label: string): void => {
    setSelected((previous) => {
      const picks = previous[current.id] ?? []
      const next = multi
        ? (picks.includes(label) ? picks.filter(item => item !== label) : [...picks, label])
        : [label]
      return { ...previous, [current.id]: next }
    })
  }

  const submit = (): void => {
    if (!allAnswered || busy) return
    const batch = questions.map((question) => {
      // A quoted answer already sits inside the draft as a blockquote block.
      const text = (custom[question.id] ?? '').trim()
      const picks = selected[question.id] ?? []
      return { id: String(question.id), selected: picks, ...(text.length > 0 ? { custom: text } : {}) }
    })
    setBusy(true)
    void board.answerQuestion(thread, pending, batch).finally(() => { setBusy(false) })
  }


  const last = index >= total - 1

  return (
    <div className="db-q">
      <div className="db-q-head">
        {total > 1 ? <span className="db-q-progress">{t('stepProgress', { index: index + 1, total })}</span> : null}
        {current.header ? <span className="db-q-header">{current.header}</span> : null}
      </div>
      <div className="db-q-question">{current.question}</div>
      {detail.length > 0 ? (
        <>
          <div className={`db-q-detail${openDetail ? '' : ' is-clamped'}`}>{detail}</div>
          {detail.length > 260 ? (
            <button className="db-task-toggle" onClick={() => setOpenDetail(value => !value)}>
              {openDetail ? t('collapse') : t('expand')}
            </button>
          ) : null}
        </>
      ) : null}
      {options.length > 0 ? (
        <div className="db-q-options">
          {options.map((option, optionIndex) => (
            <QuestionOption
              key={String(option?.label)}
              index={optionIndex}
              label={String(option?.label ?? '')}
              {...typeof option?.description === 'string' ? { description: option.description } : {}}
              active={active.includes(option?.label)}
              multi={multi}
              onClick={() => pick(String(option?.label))}
            />
          ))}
        </div>
      ) : null}
      <BoardInput
        key={String(current.id)}
        ref={answerInput}
        initialText={custom[current.id] ?? ''}
        placeholder={t('answerCustom')}
        label={t('answerCustom')}
        className="db-q-custom db-input"
        boxClassName="db-input-box"
        minHeight={38}
        removeQuoteLabel={t('quoteRemove')}
        find={findLabels(t)}
        onChange={value => setCustom(previous => ({ ...previous, [current.id]: value }))}
        onSubmit={() => { if (last) submit() }}
      />
      <div className="db-q-pager">
        {index > 0 ? (
          <button className="db-btn" onClick={() => setIndex(value => Math.max(0, value - 1))}>{t('stepPrev')}</button>
        ) : null}
        <span className="db-spacer" />
        <button className="db-btn is-quiet" onClick={() => { if (thread.sessionId) board.openSessionFromBoard(thread.sessionId) }}>
          {t('answerOpen')}
        </button>
        {last ? (
          <button className="db-btn is-primary" disabled={!allAnswered || busy} onClick={submit}>{t('answerSubmit')}</button>
        ) : (
          <button className="db-btn is-primary" disabled={!answered(current)} onClick={() => setIndex(value => value + 1)}>
            {t('stepNext')}
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * The prose a turn wrote just before the request it now waits on.
 *
 * A question's options usually refer to work the turn described in its own
 * text — what it searched, which file it means, which clause it is asking
 * about. That text is in the Session above the question card; here it sits
 * above the card's own question, so the board can be answered without leaving
 * it. The block is shown in full: the options refer to it, so a fold would hide
 * the reason for the question. The body is a quote source, so an excerpt can be
 * carried into the answer.
 * @param props.text - the turn's prose as written.
 * @param props.t - locale lookup.
 * @param props.onOpenFile - opens one file the prose names.
 * @param props.onFileMenu - opens the "open with" menu for one of its files.
 * @param props.onOpenLink - follows one http(s) link in the prose.
 */
function TurnContext(props: {
  text: string
  t: Locale
  onOpenFile: (path: string, line?: number) => void
  onFileMenu: (path: string, line: number | undefined, point: { x: number; y: number }) => void
  onOpenLink: (href: string) => void
}) {
  const { text, t, onOpenFile, onFileMenu, onOpenLink } = props
  return (
    <div className="db-context">
      <div className="db-context-head">
        <span className="db-context-title">{t('pendingContext')}</span>
      </div>
      <div className="db-context-body">
        <ReportBody text={text} t={t} onOpenFile={onOpenFile} onFileMenu={onFileMenu} onOpenLink={onOpenLink} />
      </div>
    </div>
  )
}

/**
 * The pending approval or question of one thread, answerable in place.
 *
 * Answering settles the same forwarded request the Session composer shows, so
 * the card and the Session never disagree: whichever surface answers first
 * clears both.
 */
function PendingBlock(props: {
  thread: Thread
  pending: any
  board: Board
  t: Locale
  /** Card-level quote handoff, lent to the question box while a batch is open. */
  quoteSink: React.MutableRefObject<((text: string) => boolean) | null>
}) {
  const { thread, pending, board, t, quoteSink } = props
  const snapshot = usePendingState(pending)
  const kind = typeof pending?.kind === 'string' ? pending.kind : ''
  const remaining = snapshot?.countdown?.remainingMs
  const countdown = typeof remaining === 'number' ? t('pendingCountdown', { time: countdownText(remaining) }) : null
  const openSession = (): void => { if (thread.sessionId) board.openSessionFromBoard(thread.sessionId) }

  if (kind === 'approval') {
    const answerable = pending?.answerable !== false
    const reason = pendingReasonOf(pending, board.ctx)
    return (
      <div className="db-pending">
        <div className="db-pending-head">
          <span className="db-dot is-warn" />
          <span>{t('needsApproval')}</span>
          <span className="db-spacer" />
          {countdown ? <span className="db-pending-count">{countdown}</span> : null}
        </div>
        <div className="db-pending-title">{t('approvalTitle', { tool: String(pending?.toolName ?? '—') })}</div>
        {reason ? <div className="db-pending-text">{reason}</div> : null}
        <div className="db-pending-actions">
          <button className="db-btn is-primary" disabled={!answerable} onClick={() => { void board.answerApproval(thread, pending, 'allowed-once') }}>
            {t('allowOnce')}
          </button>
          <button className="db-btn is-danger" disabled={!answerable} onClick={() => { void board.answerApproval(thread, pending, 'rejected') }}>
            {t('reject')}
          </button>
          <span className="db-spacer" />
          <button className="db-btn is-quiet" onClick={openSession}>{t('answerOpen')}</button>
        </div>
      </div>
    )
  }

  if (kind === 'question' || kind === 'plan-review') {
    return (
      <div className="db-pending">
        <div className="db-pending-head">
          <span className="db-dot is-warn" />
          <span>{t('needsAnswer')}</span>
          <span className="db-spacer" />
          {countdown ? <span className="db-pending-count">{countdown}</span> : null}
        </div>
        <QuestionSteps
          key={String(pending?.key ?? 'question')}
          thread={thread}
          pending={pending}
          board={board}
          t={t}
          quoteSink={quoteSink}
        />
      </div>
    )
  }

  return (
    <div className="db-pending">
      <div className="db-pending-head">
        <span className="db-dot is-warn" />
        <span>{t('needsInput')}</span>
        <span className="db-spacer" />
        {countdown ? <span className="db-pending-count">{countdown}</span> : null}
      </div>
      <div className="db-pending-note">{t('pendingWaiting')}</div>
      <div className="db-pending-actions">
        <button className="db-btn" onClick={openSession}>{t('answerOpen')}</button>
      </div>
    </div>
  )
}

/** Model glyph: the rotating cube the shell uses for model selection. */
function ModelGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </svg>
  )
}

/** Permission glyph: the shield the permission presets use. */
function ShieldGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 5 6v5c0 4.5 3 7.6 7 10 4-2.4 7-5.5 7-10V6Z" />
      <path d="m9 11.5 2 2 4-4" />
    </svg>
  )
}

/** Reasoning-effort glyph: a gauge, the shell's own effort affordance. */
function EffortGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 18a8 8 0 1 1 16 0" />
      <path d="m12 14 3.5-3.5" />
      <circle cx="12" cy="14" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Agent-mode glyph: a small figure, the shell's Agent affordance. */
function AgentGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </svg>
  )
}

/**
 * Rank models by a search query: prefix hits first, then the strongest
 * in-order character alignment, then catalog order.
 *
 * The same rule as the shell's `/model` popup (`rankByName`), so a query means
 * the same thing in both places. The provider group is a second key: typing
 * `deepseek/acct` finds `deepseek-account/...` because the route path matches.
 * @param items - models in catalog order.
 * @param rawQuery - what the user typed into the picker's search field.
 * @returns matching models, best first; the input itself for an empty query.
 */
function rankModels(items: ModelChoice[], rawQuery: string): ModelChoice[] {
  const query = rawQuery.trim().toLowerCase()
  if (query.length === 0) return items
  const score = (name: string): number | undefined => {
    const noMatch = Number.NEGATIVE_INFINITY
    let previous = Array<number>(name.length).fill(noMatch)
    for (let index = 0; index < name.length; index++) {
      const boundary = index === 0 || name.charAt(index - 1) === '-' || name.charAt(index - 1) === '_' ? 8 : 0
      if (name.charAt(index) === query.charAt(0)) previous[index] = 1 + boundary - index
    }
    for (let queryIndex = 1; queryIndex < query.length; queryIndex++) {
      const current = Array<number>(name.length).fill(noMatch)
      let left = noMatch
      let leftLeft = noMatch
      let bestGapped = noMatch
      for (const [index, prior] of previous.entries()) {
        if (leftLeft !== noMatch) bestGapped = Math.max(bestGapped, leftLeft + index - 2)
        if (name.charAt(index) === query.charAt(queryIndex)) {
          const boundary = index === 0 || name.charAt(index - 1) === '-' || name.charAt(index - 1) === '_' ? 8 : 0
          const bonus = 1 + boundary
          let next = noMatch
          if (left !== noMatch) next = left + bonus + 4
          if (bestGapped !== noMatch) next = Math.max(next, bestGapped + bonus + 1 - index)
          current[index] = next
        }
        leftLeft = left
        left = prior
      }
      previous = current
    }
    let best = noMatch
    for (const value of previous) best = Math.max(best, value)
    return best === noMatch ? undefined : best
  }
  return items
    .map((item, index) => {
      const keys = [item.name.toLowerCase(), item.path.toLowerCase()]
      let prefix = false
      let best: number | undefined
      for (const key of keys) {
        const keyScore = score(key)
        if (keyScore === undefined) continue
        prefix ||= key.startsWith(query)
        best = best === undefined ? keyScore : Math.max(best, keyScore)
      }
      return { item, index, prefix, best }
    })
    .filter(entry => entry.best !== undefined)
    .sort((left, right) => Number(right.prefix) - Number(left.prefix) || (right.best ?? 0) - (left.best ?? 0) || left.index - right.index)
    .map(entry => entry.item)
}

/**
 * Rank workspaces for the todo editor's searchable picker.
 *
 * The display name and the path are both fuzzy keys, using the same in-order
 * scoring as the task search: a partial name like 「前骨」 still finds
 * 「前端骨架」, while typing part of a path finds workspaces whose title does not
 * contain it. Ties keep the Host's catalog order.
 * @param items - workspaces in catalog order.
 * @param rawQuery - what the user typed into the picker's search field.
 * @returns matching workspaces, best first; the input itself for an empty query.
 */
function rankWorkspaces(items: WorkspaceRow[], rawQuery: string): WorkspaceRow[] {
  const query = rawQuery.trim()
  if (query.length === 0) return items
  return items
    .map((item, index) => ({
      item,
      index,
      score: Math.max(fuzzyScore(workspaceLabel(item), query), fuzzyScore(item.path, query)),
    }))
    .filter(entry => entry.score >= 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(entry => entry.item)
}

/**
 * A picker popup laid over the composer's control row.
 *
 * It keeps its own box instead of the browser's native `<select>` menu: the
 * native list is drawn by the operating system, grows without a useful height
 * cap, and cannot be searched. Rows are `role=option` inside one `listbox`;
 * groups are painted as separators rather than ARIA groups so arrow keys can
 * walk the whole list linearly.
 *
 * The whole pill is the click target: its glyph, label, and value all read as
 * one control, so a click on any of them toggles the popup. The value stays a
 * real button for the keyboard and for the accessible name.
 */
function ControlPicker(props: {
  t: Locale
  label: string
  glyph: React.ReactNode
  /** Text on the trigger: the current value, or the "keep" caption. */
  value: string
  /** Provider-authored badge shown before the value, as the native trigger does. */
  badge?: ResolvedModelBadge
  /** Hover text explaining the trigger when the value alone would mislead. */
  hint?: string
  /** Wider popup for grouped model rows with a provider column. */
  wide?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Whether the trigger stays interactive (the attempt is not in flight). */
  disabled?: boolean
  /** Hide the leading label and keep it only as the trigger's accessible name. */
  hideLabel?: boolean
  children: (close: () => void) => React.ReactNode
}) {
  const { t, label, glyph, value, badge, hint, wide, open, onOpenChange, disabled, hideLabel, children } = props
  const root = useRef<HTMLSpanElement | null>(null)
  const popup = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number; maxHeight: number } | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      // The popup is portaled to <body>, so it is outside the trigger's subtree.
      if (root.current?.contains(target) === true) return
      if (popup.current?.contains(target) === true) return
      onOpenChange(false)
    }
    // Capture: a modal stops mousedown in its React bubble handler so clicks on
    // blank space inside the modal still reach an open picker here.
    document.addEventListener('mousedown', onDown, true)
    return () => { document.removeEventListener('mousedown', onDown, true) }
  }, [open, onOpenChange])

  // A closed popup forgets where it was: on the next open the first frame must
  // not paint at the previous trigger's position before the re-measure.
  useEffect(() => {
    if (open) return
    setPosition(undefined)
  }, [open])

  useEffect(() => {
    if (!open) return
    const triggerRect = (): DOMRect | null => root.current?.getBoundingClientRect() ?? null
    const measure = (): void => {
      const anchor = triggerRect()
      if (anchor === null) return
      const box = popup.current?.getBoundingClientRect() ?? null
      const next = placePopup(anchor, box === null ? null : { width: box.width })
      if (next === undefined) return
      setPosition(current => current?.left === next.left && current.top === next.top
        && current.bottom === next.bottom && current.maxHeight === next.maxHeight
        ? current
        : next)
    }
    // The trigger can move under the popup without a scroll or resize event:
    // the composer grows as the user types, and the panel scrolls its feed.
    let initial: number | null = window.requestAnimationFrame(() => {
      initial = null
      measure()
    })
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      if (initial !== null) window.cancelAnimationFrame(initial)
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [open])

  return (
    <span
      className={`db-control${wide === true ? ' is-wide' : ''}${disabled === true ? ' is-disabled' : ''}`}
      ref={root}
      onClick={(event) => {
        if (disabled === true) return
        // The popup is portaled to <body>, but its events still bubble through
        // the React tree to this pill: a click on the search field or a pane
        // switch belongs to the popup and must not toggle it shut.
        const target = event.target
        if (target instanceof Node && popup.current?.contains(target) === true) return
        onOpenChange(!open)
      }}
    >
      {glyph}
      {hideLabel === true ? null : <span className="db-control-label">{label}</span>}
      <button
        type="button"
        className="db-control-btn"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={hint ?? value}
        disabled={disabled === true}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onOpenChange(false)
        }}
      >
        {badge === undefined ? null : (
          <span className={`db-model-badge is-${badge.tone}`}>{badge.text}</span>
        )}
        <span className="db-control-value">{value}</span>
        <span className="db-control-caret" aria-hidden>▾</span>
      </button>
      {open && runtimeCreatePortal !== null ? runtimeCreatePortal(
        <div
          className={`db-popup${wide === true ? ' is-wide' : ''}`}
          ref={popup}
          role="listbox"
          aria-label={label}
          style={position === undefined
            ? { left: 0, top: 0, visibility: 'hidden' as const }
            : {
              left: position.left,
              ...(position.top === undefined ? {} : { top: position.top }),
              ...(position.bottom === undefined ? {} : { bottom: position.bottom }),
              maxHeight: position.maxHeight,
            }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            onOpenChange(false)
            root.current?.querySelector<HTMLButtonElement>('.db-control-btn')?.focus()
          }}
        >
          {children(() => onOpenChange(false))}
          <div className="db-popup-hint">{t('pickerEsc')}</div>
        </div>,
        document.body,
      ) : null}
    </span>
  )
}

/** One row of a picker popup: a check slot, the main copy, and trailing meta. */
function PickerOption(props: {
  active: boolean
  title: string
  /** Stable option value for scripted picking and tests; never shown. */
  value?: string
  /** Provider-authored badge shown after the title, as the native menu row does. */
  badge?: ResolvedModelBadge
  meta?: string
  description?: string
  onPick: () => void
  onFocus?: () => void
}) {
  const { active, title, value, badge, meta, description, onPick, onFocus } = props
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      data-value={value}
      className={`db-popup-row${active ? ' is-active' : ''}`}
      title={description ?? title}
      onFocus={onFocus}
      onClick={onPick}
    >
      <span className="db-popup-check" aria-hidden>{active ? '✓' : ''}</span>
      <span className="db-popup-main">
        <span className="db-popup-title">
          <span className="db-popup-title-text">{title}</span>
          {badge === undefined ? null : (
            <span className={`db-model-badge is-${badge.tone}`}>{badge.text}</span>
          )}
        </span>
        {description ? <span className="db-popup-sub">{description}</span> : null}
      </span>
      {meta ? <span className="db-popup-meta">{meta}</span> : null}
    </button>
  )
}

/**
 * Model selection a target will actually run.
 *
 * The Session's durable fold wins (`next`, then the last route a request used);
 * a Session that never chose one, and any dispatch without a target Session,
 * falls back to the deployment default. This is display state for the pickers
 * only — submitting it would rewrite a Session that already had the value.
 * @param sessions - live Session list snapshot.
 * @param sessionId - continuation target, absent for a new dispatch.
 * @param fallback - deployment default from the model catalog.
 * @returns the effective selection, or null before either source is known.
 */
function effectiveSelectionOf(
  sessions: SessionList,
  sessionId: string | undefined,
  fallback: ModelSelectionValue | null,
): ModelSelectionValue | null {
  if (sessionId !== undefined) {
    const stored = sessions.byId[sessionId]?.projectionValues?.modelSelection
    const selected = stored?.next ?? stored?.lastUsed ?? null
    if (selected !== null) return selected
  }
  return fallback
}

/**
 * Permission preset a target will actually run.
 *
 * The Session's durable `permissions` projection owns a continuation; a new
 * dispatch takes the catalog's own default. Display state only: submitting the
 * shown value would rewrite a Session that already had it.
 * @param sessions - live Session list snapshot.
 * @param sessionId - continuation target, absent for a new dispatch.
 * @returns the preset value, or null when the row has not carried it.
 */
function permissionOf(sessions: SessionList, sessionId: string | undefined): string | null {
  if (sessionId === undefined) return null
  const current = sessions.byId[sessionId]?.projectionValues?.permissions?.currentValue
  return typeof current === 'string' && current.length > 0 ? current : null
}

/**
 * Agent preset a continuation target recorded.
 *
 * A continuation keeps the composition its Session started with, so the
 * disabled picker names that preset instead of describing the inheritance.
 * @param sessions - live Session list snapshot.
 * @param sessionId - continuation target, absent for a new dispatch.
 * @returns the preset id, or null when the Session recorded none.
 */
function agentPresetOf(sessions: SessionList, sessionId: string | undefined): string | null {
  if (sessionId === undefined) return null
  const recorded = sessions.byId[sessionId]?.projectionValues?.agentPreset
  return typeof recorded === 'string' && recorded.length > 0 ? recorded : null
}

/**
 * Model, reasoning effort, and permission controls for one dispatch or Session.
 *
 * Three values, two decisions: a model carries its own reasoning-effort levels,
 * while the permission preset stands alone. The model pill names the route and
 * the level in effect ("Pro · High"), and its popup switches between the
 * searchable catalog and the effort list for the model on show; the permission
 * pill names the preset.
 *
 * Picking a different model advances the same popup to the effort list, so the
 * level the new model will run is one glance away. Picking the model already in
 * effect just closes it: there is nothing left to decide. A model that declares
 * no levels has no effort tab and never advances.
 *
 * The pills never show a "keep current" placeholder: they name what the target
 * will actually run — the Session's own values when it has them, otherwise the
 * deployment defaults — and an untouched pill submits nothing.
 *
 * `onApply` serves a surface that owns a Session and writes on the spot (a card);
 * without it the picks go to `onModel` / `onEffort` / `onPermission`, which stage
 * them for the next prompt (a composer). Both surfaces therefore share one
 * layout, one catalog, and one set of rules.
 */
function DispatchPickers(props: {
  t: Locale
  models: ModelChoice[] | null
  permissions: PermissionChoice[] | null
  /** Explicit model pick (`provider/model`), or an empty string for none. */
  model: string
  /** Explicit effort pick; an empty string keeps the model's own default. */
  effort: string
  /** Explicit permission pick; an empty string keeps the target's own preset. */
  permission: string
  /** Effective selection of the target Session, or the deployment default. */
  current?: ModelSelectionValue | null
  /** Permission the target Session runs; absent for a new dispatch. */
  currentPermission?: string | null
  /** Preset a new Session starts with, from the catalog. */
  permissionDefault?: string
  onModel?: (value: string) => void
  onEffort?: (value: string) => void
  onPermission?: (value: string) => void
  /** One pick written to a Session now, instead of staged for the next prompt. */
  onApply?: (change: { model?: string; effort?: string; permission?: string }) => void
  /** One-shot open from `/model` or `/permission`; the nonce re-fires the request. */
  request?: { kind: 'model' | 'permission'; nonce: number } | null
  /** The dispatch or reply this row belongs to is in flight. */
  busy?: boolean
}) {
  const { t, models, permissions, model, effort, permission, current = null, currentPermission = null, permissionDefault = '', onModel = () => {}, onEffort = () => {}, onPermission = () => {}, onApply, request = null, busy } = props
  /** Which popup is open; the model pill owns both of its panes. */
  const [open, setOpen] = useState<'' | 'model' | 'effort' | 'permission'>('')
  /** The model pill's visible pane. */
  const [pane, setPane] = useState<'model' | 'effort'>('model')
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement | null>(null)

  const currentValue = current === null ? '' : `${current.provider}/${current.model}`
  // An explicit pick wins, then the target's recorded route, then the default.
  const routeValue = model.length > 0 ? model : currentValue
  const shown = (models ?? []).find(item => item.value === routeValue)
  const shownBadge = resolvedBadgeOf(shown?.badge)
  const modelValue = shown?.name ?? (routeValue.length > 0 ? routeValue : t('modelDefault'))
  const reasoning = (shown?.efforts?.length ?? 0) > 0
  // The level in effect: an explicit pick, then the target's recorded level,
  // then the model's own default. A model that declares no default falls back to
  // the provider's, which is the one row the list then offers.
  const recordedEffort = model.length > 0 ? effort : (current?.reasoningEffort ?? '')
  const effortId = recordedEffort !== '' ? recordedEffort : (shown?.defaultEffort ?? '')
  const effortValue = shown?.efforts?.find(level => level.id === effortId)?.name
    ?? (effortId.length > 0 ? effortId : t('effortProviderDefault'))
  // The preset this dispatch will actually run: an explicit pick wins, then the
  // target Session's own preset, then the catalog default for a new Session.
  const permissionBase = currentPermission ?? permissionDefault
  const permissionId = permission !== '' ? permission : permissionBase
  const permissionValue = presetName(t, 'permission', permissionId,
    permissions?.find(item => item.value === permissionId)?.name)
  const panes: ('model' | 'effort')[] = reasoning ? ['model', 'effort'] : ['model']
  const active = panes.includes(pane) ? pane : 'model'

  const groups = useMemo(() => {
    const ranked = rankModels(models ?? [], query)
    const out: { provider: string; items: ModelChoice[] }[] = []
    for (const item of ranked) {
      const last = out[out.length - 1]
      if (last !== undefined && last.provider === item.providerId) last.items.push(item)
      else out.push({ provider: item.providerId, items: [item] })
    }
    return out
  }, [models, query])

  useEffect(() => { setQuery('') }, [open])

  // `/model` and `/permission` open the pill a click would; the nonce makes a
  // repeated request reopen a popup the user closed.
  useEffect(() => {
    if (request === null) return
    if (request.kind === 'model') setPane('model')
    setOpen(request.kind)
  }, [request?.nonce])

  // A focus trap would be wrong here: the popup sits inside a composer whose
  // own handlers own Enter and Escape. Search takes the keyboard when the model
  // list is up; the shorter effort and permission lists keep it on their rows.
  useEffect(() => {
    if (open !== 'model' && open !== 'effort') return
    if (active !== 'model') return
    search.current?.focus()
  }, [open, active])

  if ((models?.length ?? 0) === 0 && (permissions?.length ?? 0) === 0) return null

  /**
   * Route one pick to the surface that owns it: a composer stages it for the
   * next prompt, while a card writes it to the Session now.
   * @param change - the fields this pick sets; the rest stay as they are.
   */
  const apply = (change: { model?: string; effort?: string; permission?: string }): void => {
    if (onApply !== undefined) { onApply(change); return }
    if (change.model !== undefined) onModel(change.model)
    if (change.effort !== undefined) onEffort(change.effort)
    if (change.permission !== undefined) onPermission(change.permission)
  }

  /**
   * Take one model from the catalog.
   *
   * A model already in effect needs no second decision, so the popup closes. A
   * different model drops the explicit effort — the new model's own default is
   * what the list now shows as checked — and the popup advances to that list.
   * @param item - the catalog row the user picked.
   */
  const pickModel = (item: ModelChoice): void => {
    // The model already in effect is not a change: it keeps the effort the user
    // picked for it, and there is nothing left to decide.
    if (item.value === routeValue) { setOpen(''); return }
    apply({ model: item.value, effort: '' })
    if ((item.efforts?.length ?? 0) > 0) { setPane('effort'); setOpen('effort'); return }
    setOpen('')
  }

  /**
   * Take one effort level for the model on show.
   *
   * An effort cannot travel alone: a selection takes a whole route, so the shown
   * model is anchored first.
   * @param level - the effort id, or an empty string for the model's default.
   */
  const pickEffort = (level: string): void => {
    if (onApply !== undefined) {
      onApply({ ...(shown === undefined ? {} : { model: shown.value }), effort: level })
      setOpen('')
      return
    }
    if (model.length === 0 && shown !== undefined) onModel(shown.value)
    onEffort(level)
    setOpen('')
  }

  /**
   * Take one permission preset.
   *
   * Picking the preset the target already runs means "change nothing": a
   * composer then submits no `/permission`, and a card writes nothing.
   * @param value - the preset the user picked.
   */
  const pickPermission = (value: string): void => {
    const next = value === permissionBase ? '' : value
    if (onApply !== undefined) onApply({ permission: next })
    else onPermission(next)
    setOpen('')
  }

  /** Open or close the model pill; opening always starts on the catalog. */
  const openModelPill = (next: boolean): void => {
    if (next) setPane('model')
    setOpen(next ? 'model' : '')
  }

  // Like the native model menu, a model that declares its own default effort
  // lists only the concrete levels (the default one is checked); a model with
  // efforts but no default keeps an explicit "Default" row to reset to.
  const effortRows: { id: string; name: string; description?: string }[] = reasoning
    ? [
        ...(shown?.defaultEffort === undefined
          ? [{ id: '', name: t('effortProviderDefault'), description: t('effortProviderDefaultHint') }]
          : []),
        ...(shown?.efforts ?? []).map(level => ({
          id: level.id,
          name: level.name,
          ...(level.description === undefined ? {} : { description: level.description }),
        })),
      ]
    : []

  /**
   * The model pane: the searchable, provider-grouped route list.
   * @param close - closes the popup once a row is picked.
   */
  const modelPane = (close: () => void) => (
    <>
      <div className="db-popup-search">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          ref={search}
          value={query}
          placeholder={t('modelSearch')}
          aria-label={t('modelSearch')}
          onChange={event => setQuery(event.target.value)}
        />
        {query.length > 0 ? (
          <button type="button" aria-label={t('searchClear')} onClick={() => { setQuery(''); search.current?.focus() }}>×</button>
        ) : null}
      </div>
      <div className="db-popup-list">
        {groups.length === 0 ? <div className="db-popup-empty">{t('modelSearchEmpty')}</div> : null}
        {groups.map(group => (
          <div key={group.provider}>
            <div className="db-popup-group">{group.items[0]?.provider ?? group.provider}</div>
            {group.items.map(item => (
              <PickerOption
                key={item.value}
                active={item.value === routeValue}
                title={item.name}
                badge={resolvedBadgeOf(item.badge)}
                meta={(item.efforts?.length ?? 0) > 0 ? t('modelHasEffort') : undefined}
                onPick={() => pickModel(item)}
              />
            ))}
          </div>
        ))}
      </div>
    </>
  )

  /**
   * The reasoning-effort pane for the model on show.
   * @param close - closes the popup once a level is picked.
   */
  const effortPane = (close: () => void) => (
    <div className="db-popup-list">
      {effortRows.map(level => (
        <PickerOption
          key={level.id === '' ? 'provider-default' : level.id}
          active={level.id === effortId}
          title={level.name}
          {...(level.description === undefined ? {} : { description: level.description })}
          onPick={() => { pickEffort(level.id); close() }}
        />
      ))}
    </div>
  )

  /**
   * The permission-preset pane.
   * @param close - closes the popup once a preset is picked.
   */
  const permissionPane = (close: () => void) => (
    <div className="db-popup-list">
      {permissions.map(item => (
        <PickerOption
          key={item.value}
          active={item.value === permissionId}
          title={presetName(t, 'permission', item.value, item.name)}
          {...(item.description === undefined ? {} : { description: item.description })}
          onPick={() => { pickPermission(item.value); close() }}
        />
      ))}
    </div>
  )

  return (
    <span className="db-controls">
      {models !== null && models.length > 0 ? (
        <ControlPicker
          t={t}
          label={t('modelPick')}
          glyph={<ModelGlyph />}
          value={reasoning ? `${modelValue} · ${effortValue}` : modelValue}
          badge={shownBadge}
          wide
          hideLabel
          open={open === 'model' || open === 'effort'}
          onOpenChange={openModelPill}
          disabled={busy}
        >
          {close => (
            <>
              {panes.length > 1 ? (
                <div className="db-popup-seg">
                  <div className="db-seg" role="group" aria-label={t('modelPick')}>
                    {panes.map(kind => (
                      <button
                        key={kind}
                        type="button"
                        className={kind === active ? 'is-active' : ''}
                        aria-pressed={kind === active}
                        onClick={() => setPane(kind)}
                      >
                        {kind === 'model' ? t('modelPick') : t('effortPick')}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {active === 'model' ? modelPane(close) : effortPane(close)}
            </>
          )}
        </ControlPicker>
      ) : null}

      {permissions !== null && permissions.length > 0 ? (
        <ControlPicker
          t={t}
          label={t('permissionPick')}
          glyph={<ShieldGlyph />}
          value={permissionValue}
          hideLabel
          open={open === 'permission'}
          onOpenChange={(next) => { setOpen(next ? 'permission' : '') }}
          disabled={busy}
        >
          {permissionPane}
        </ControlPicker>
      ) : null}
    </span>
  )
}

/**
 * Agent-mode picker for the next dispatch.
 *
 * An Agent preset fixes the composition a Session starts with, so the choice
 * only exists before that Session's first turn. Continuing or forking keeps the
 * Session's own composition; the control stays visible but disabled and names
 * the preset that Session recorded, instead of offering a pick the Host would
 * ignore.
 *
 * The trigger names what will run rather than a "default" placeholder: the
 * preset the roster marks as default, or the continuation target's own preset.
 * The popup has no separate default row — the default preset's own row is the
 * one that represents it, and picking it submits no explicit preset.
 *
 * The control is present even when the roster is empty or still loading: a new
 * session always runs some mode, and hiding the picker made "why can't I see
 * Agent mode?" indistinguishable from a load failure. The popup states that no
 * alternatives are available.
 */
function AgentPicker(props: {
  t: Locale
  agents: AgentChoice[] | null
  value: string
  mode: Mode
  /** Preset a continuation target recorded; absent for a new dispatch. */
  current?: string | null
  onChange: (value: string) => void
  /** Refetch the roster when the picker opens; an early empty read is not final. */
  onRefresh?: () => void
}) {
  const { t, agents, value, mode, current = null, onChange, onRefresh } = props
  const [open, setOpen] = useState(false)
  const enabled = mode === 'new'
  useEffect(() => {
    if (!enabled) setOpen(false)
  }, [enabled])
  const list = agents ?? []
  const picked = list.find(item => item.id === value)
  const defaultPreset = list.find(item => item.isDefault === true)
  const currentPreset = current === null ? undefined : list.find(item => item.id === current)
  const activePreset = enabled ? picked ?? defaultPreset : currentPreset
  const shown = activePreset !== undefined ? presetName(t, 'agent', activePreset.id, activePreset.name)
    : enabled ? t('agentDefault') : current === null ? t('agentFollowSession') : presetName(t, 'agent', current)
  const hint = enabled
    ? (picked === undefined ? t('agentDefaultHint') : picked.description ?? picked.name)
    : (currentPreset?.description ?? t('agentFollowHint'))
  return (
    <ControlPicker
      t={t}
      label={t('agentPick')}
      glyph={<AgentGlyph />}
      value={shown}
      hint={hint}
      open={open && enabled}
      onOpenChange={(next) => {
        if (!enabled) return
        if (next) onRefresh?.()
        setOpen(next)
      }}
      disabled={!enabled}
    >
      {(close) => (
        <div className="db-popup-list">
          {list.length === 0 ? <div className="db-popup-empty">{t('agentEmpty')}</div> : null}
          {list.map(item => {
            // The default preset is what an unnamed dispatch runs: selecting it
            // submits no preset instead of naming the same composition twice.
            const fallback = item.isDefault === true
            return (
              <PickerOption
                key={item.id}
                active={fallback ? value === '' || value === item.id : item.id === value}
                title={presetName(t, 'agent', item.id, item.name)}
                meta={fallback ? t('agentDefaultMeta') : undefined}
                {...(item.description === undefined ? {} : { description: item.description })}
                onPick={() => { onChange(fallback ? '' : item.id); close() }}
              />
            )
          })}
        </div>
      )}
    </ControlPicker>
  )
}

/**
 * Staged attachments for one composer: paste, drop, and an explicit picker.
 *
 * Images become inline image parts later; everything else keeps its bytes and
 * is staged through the Session upload service once the dispatch has a Session.
 * @param board - engine reporting unreadable or oversized files to the user.
 * @param t - locale lookup for those reports.
 * @returns the staged list and the handlers a composer wires to its box.
 */
function useAttachmentDraft(board: Board, t: Locale, initial: readonly OutgoingAttachment[] = []) {
  const [attachments, setAttachments] = useState<OutgoingAttachment[]>(() => [...initial])
  const inputRef = useRef<HTMLInputElement | null>(null)

  const addFiles = async (files: ArrayLike<File>): Promise<void> => {
    const incoming = Array.from(files)
    if (incoming.length === 0) return
    const added: OutgoingAttachment[] = []
    for (const file of incoming) {
      const mediaType = (file.type || '').toLowerCase()
      if (IMAGE_MEDIA_TYPES.includes(mediaType)) {
        if (file.size > MAX_INLINE_IMAGE_BYTES) {
          board.setError(t('attachTooLarge', { name: file.name || 'image', size: bytesText(file.size), limit: bytesText(MAX_INLINE_IMAGE_BYTES) }))
          continue
        }
        try {
          const data = await readImageBase64(file)
          if (data.length === 0) continue
          const thumb = await makeThumbnail(file)
          added.push({
            id: newId(), kind: 'image', name: file.name || 'screenshot.png', bytes: file.size, mediaType, data,
            ...(thumb === undefined ? {} : { thumb }),
          })
        } catch (error: any) {
          board.setError(t('attachFailed', { message: errorMessage(error) }))
        }
        continue
      }
      added.push({ id: newId(), kind: 'file', name: file.name || 'file', bytes: file.size, blob: file })
    }
    if (added.length > 0) setAttachments(previous => [...previous, ...added])
  }

  return {
    attachments,
    addFiles,
    remove: (id: string) => setAttachments(previous => previous.filter(item => item.id !== id)),
    clear: () => setAttachments([]),
    restore: (items: readonly OutgoingAttachment[]) => setAttachments([...items]),
    pick: () => inputRef.current?.click(),
    inputRef,
    /** Paste handler: a screenshot on the clipboard becomes an image part. */
    onPaste: (event: React.ClipboardEvent) => {
      const files = event.clipboardData?.files
      if (files && files.length > 0) {
        event.preventDefault()
        void addFiles(files)
      }
    },
    onDrop: (event: React.DragEvent) => {
      const files = event.dataTransfer?.files
      if (files && files.length > 0) {
        event.preventDefault()
        void addFiles(files)
      }
    },
  }
}

/** Staged attachments of one composer, above its text field. */
/**
 * Place a hover preview beside the element it describes.
 *
 * The preview is fixed-positioned, so it is measured against the viewport and
 * flipped above the element when there is room there instead of below it.
 * @param element - the element being hovered.
 * @param width - the preview's own width, used to keep it on screen.
 * @returns viewport coordinates, or null when there is no element.
 */
function placePreview(element: HTMLElement | null, width = 340): { left: number; top: number; above: boolean } | null {
  if (element === null) return null
  const rect = element.getBoundingClientRect()
  const left = Math.min(Math.max(12, rect.left - 12), Math.max(12, window.innerWidth - width - 12))
  const above = rect.top > 250
  return { left, top: above ? rect.top - 8 : rect.bottom + 8, above }
}

/** Data URL of one image attachment, or null when it has no bytes to show. */
function imageSrcOf(attachment: OutgoingAttachment): string | null {
  if (attachment.kind !== 'image' || attachment.data === undefined) return null
  return `data:${attachment.mediaType ?? 'image/png'};base64,${attachment.data}`
}

/**
 * Full-screen viewer for one image a draft carries.
 *
 * A pasted screenshot is often the whole point of the dispatch, so it opens at
 * the size of the screen instead of a 24px thumbnail. Clicking the backdrop or
 * the close control, or pressing Escape, closes it.
 */
function ImageLightbox(props: { src: string; name: string; t: Locale; onClose: () => void }) {
  const { src, name, t, onClose } = props
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  if (runtimeCreatePortal === null) return null
  return runtimeCreatePortal(
    <div className="db-lightbox" role="dialog" aria-modal="true" aria-label={name} onClick={onClose}>
      <button type="button" className="db-lightbox-close" aria-label={t('filePreviewClose')} title={t('filePreviewClose')} onClick={onClose}>×</button>
      <figure className="db-lightbox-body" onClick={event => event.stopPropagation()}>
        <img src={src} alt={name} />
        <figcaption className="db-lightbox-caption">{name}</figcaption>
      </figure>
    </div>,
    document.body,
  )
}

/**
 * The attachments one draft carries, each with what an image needs: a hover
 * preview of what will be sent, and a click that opens it full screen.
 */
function AttachmentTray(props: { items: readonly OutgoingAttachment[]; t: Locale; onRemove: (id: string) => void }) {
  const { items, t, onRemove } = props
  const [preview, setPreview] = useState<{ id: string; left: number; top: number; above: boolean } | null>(null)
  const [viewing, setViewing] = useState<{ src: string; name: string } | null>(null)
  if (items.length === 0) return null
  const hovered = preview === null ? undefined : items.find(item => item.id === preview.id)
  return (
    <div className="db-attach-rail">
      {items.map(attachment => {
        const src = imageSrcOf(attachment)
        return (
          <span
            className={`db-attach${attachment.kind === 'image' ? ' is-image' : ''}${src === null ? '' : ' is-openable'}`}
            key={attachment.id}
            title={`${attachment.name} · ${bytesText(attachment.bytes)}`}
            onMouseEnter={(event) => {
              if (src === null) return
              const placed = placePreview(event.currentTarget)
              if (placed !== null) setPreview({ id: attachment.id, ...placed })
            }}
            onMouseLeave={() => setPreview(value => value?.id === attachment.id ? null : value)}
          >
            {src === null
              ? (
                <svg className="db-attach-glyph" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 3v5h5" />
                </svg>
              )
              : (
                <button
                  type="button"
                  className="db-attach-open"
                  aria-label={`${attachment.name} · ${t('previewOpen')}`}
                  title={t('previewOpen')}
                  onClick={() => { setViewing({ src, name: attachment.name }) }}
                >
                  <img className="db-attach-thumb" src={src} alt="" />
                </button>
              )}
            <span className="db-attach-name">{attachment.name}</span>
            <span className="db-attach-size">{bytesText(attachment.bytes)}</span>
            <button
              className="db-attach-remove"
              aria-label={t('attachRemove')}
              onClick={(event) => { event.stopPropagation(); onRemove(attachment.id) }}
            >
              ×
            </button>
          </span>
        )
      })}
      {preview === null || hovered === undefined || imageSrcOf(hovered) === null ? null : (
        <span
          className={`db-preview${preview.above ? ' is-above' : ''}`}
          style={{ left: preview.left, top: preview.top }}
          role="tooltip"
        >
          <img src={imageSrcOf(hovered) ?? ''} alt={hovered.name} />
          <span className="db-preview-meta">
            <span className="db-preview-name">{hovered.name}</span>
            <span>{bytesText(hovered.bytes)}</span>
          </span>
        </span>
      )}
      {viewing === null ? null : (
        <ImageLightbox src={viewing.src} name={viewing.name} t={t} onClose={() => setViewing(null)} />
      )}
    </div>
  )
}

/**
 * One quote chip: the shell's own preview when the platform module exposes it.
 *
 * The chip is a tag with the quoted text and a close icon, which is exactly what
 * the conversation composer renders, so a quote made on a card is removable the
 * same way it would be inside a Session.
 */
/**
 * Viewport rect of a selection's last line.
 *
 * The last line keeps the pill beside the caret the user just released instead
 * of over the paragraph's first line. A layout-less environment (jsdom in the
 * smoke run) has no range rects, so the source element's own box stands in.
 * @param range - browser selection range.
 * @param source - element the selection is contained by.
 * @returns the rect to anchor the action on.
 */
function selectionRect(range: Range, source: Element): DOMRect {
  const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : null
  const last = rects !== null && rects.length > 0 ? rects.item(rects.length - 1) : null
  if (last !== null) return last
  return typeof range.getBoundingClientRect === 'function'
    ? range.getBoundingClientRect()
    : source.getBoundingClientRect()
}

/** Where the quote action sits, in viewport coordinates. */
interface QuoteTarget {
  text: string
  left: number
  top: number
  /** Anchored above the selection's last line (`translateY(-100%)`). */
  above: boolean
}

/**
 * Render the "quote text" action for a selection inside one card.
 *
 * The conversation view gets this from its text-interaction registry, but that
 * dispatch is scoped to a chat transcript and a card is outside it, so the card
 * runs the gesture itself. Only text marked `data-db-quote-source` qualifies (the
 * prompt, the answer, an error line), and a selection that spans two of them or
 * starts in a control is refused, matching the native rules.
 *
 * The pill lives in a body portal: a card clips its own box, and pressing the
 * pill must not collapse the selection it acts on, hence the `pointerdown`
 * cancel.
 */
function QuoteSelection(props: { rootRef: React.MutableRefObject<HTMLElement | null>; t: Locale; onQuote: (text: string) => void }) {
  const { rootRef, t, onQuote } = props
  const [target, setTarget] = useState<QuoteTarget | null>(null)
  /** Mirror of `target`, so a selectionchange outside this card costs no render. */
  const shown = useRef<QuoteTarget | null>(null)
  const pillRef = useRef<HTMLSpanElement | null>(null)
  const show = (next: QuoteTarget | null): void => {
    if (shown.current === null && next === null) return
    shown.current = next
    setTarget(next)
  }

  useEffect(() => {
    const root = rootRef.current
    if (root === null) return
    const doc = root.ownerDocument
    const view = doc.defaultView
    if (view === null) return
    let pointerSelecting = false
    let frame: number | undefined
    /** The selection inside one source, with the rect of its last line. */
    const read = (): { text: string; rect: DOMRect } | null => {
      const selection = doc.getSelection()
      if (selection === null || selection.rangeCount !== 1 || selection.isCollapsed) return null
      const range = selection.getRangeAt(0)
      const sourceOf = (node: Node): Element | null =>
        (node instanceof Element ? node : node.parentElement)?.closest('[data-db-quote-source]') ?? null
      const source = sourceOf(range.startContainer)
      if (source === null || source !== sourceOf(range.endContainer)) return null
      if (!root.contains(source)) return null
      if (source.closest('button, input, textarea, [contenteditable="true"]') !== null) return null
      const text = selection.toString().replace(/\r\n?/gu, '\n').trim()
      if (text.length === 0) return null
      return { text, rect: selectionRect(range, source) }
    }
    /** Whether the selection starts inside this card, before any layout work. */
    const owns = (): boolean => {
      const anchor = doc.getSelection()?.anchorNode
      return anchor !== null && anchor !== undefined && root.contains(anchor)
    }
    const place = (): void => {
      if (pointerSelecting || frame !== undefined) return
      if (!owns()) {
        show(null)
        return
      }
      frame = view.requestAnimationFrame(() => {
        frame = undefined
        const found = read()
        if (found === null) {
          show(null)
          return
        }
        const width = view.innerWidth || 0
        const above = found.rect.top > 44
        show({
          text: found.text,
          left: Math.min(Math.max(found.rect.left + found.rect.width / 2, 64), Math.max(64, width - 64)),
          top: above ? found.rect.top - 6 : found.rect.bottom + 6,
          above,
        })
      })
    }
    const down = (event: PointerEvent): void => {
      if (pillRef.current !== null && event.composedPath().includes(pillRef.current)) return
      show(null)
      pointerSelecting = event.button === 0 && event.target instanceof Node && root.contains(event.target)
    }
    const up = (): void => {
      if (!pointerSelecting) return
      pointerSelecting = false
      place()
    }
    const cancel = (): void => {
      pointerSelecting = false
      show(null)
    }
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') cancel()
      else if (event.shiftKey || event.key === 'Shift' || event.key.startsWith('Arrow')) place()
    }
    doc.addEventListener('selectionchange', place)
    doc.addEventListener('pointerdown', down, true)
    doc.addEventListener('pointerup', up)
    doc.addEventListener('pointercancel', cancel)
    doc.addEventListener('keyup', key)
    doc.addEventListener('scroll', cancel, true)
    view.addEventListener('resize', cancel)
    view.addEventListener('blur', cancel)
    return () => {
      doc.removeEventListener('selectionchange', place)
      doc.removeEventListener('pointerdown', down, true)
      doc.removeEventListener('pointerup', up)
      doc.removeEventListener('pointercancel', cancel)
      doc.removeEventListener('keyup', key)
      doc.removeEventListener('scroll', cancel, true)
      view.removeEventListener('resize', cancel)
      view.removeEventListener('blur', cancel)
      if (frame !== undefined) view.cancelAnimationFrame(frame)
    }
  }, [rootRef])

  if (target === null || runtimeCreatePortal === null) return null
  return runtimeCreatePortal(
    <span
      className="db-quote-pill-wrap"
      ref={pillRef}
      style={{
        left: `${target.left}px`,
        top: `${target.top}px`,
        transform: target.above ? 'translate(-50%, -100%)' : 'translateX(-50%)',
      }}
    >
      <button
        type="button"
        className="db-quote-pill"
        title={t('quoteAdd')}
        onPointerDown={event => event.preventDefault()}
        onClick={() => {
          onQuote(target.text)
          show(null)
        }}
      >
        <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M2.8.6 3.2 1.2c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H0V4.5C0 2.7.9 1 2.4 0l.4.6Zm4.7 0 .4.6c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H4.7V4.5C4.7 2.7 5.6 1 7.1 0l.4.6Z" />
        </svg>
        {t('quoteAdd')}
      </button>
    </span>,
    document.body,
  )
}

/** Round attach control: the Session composer's own + circle and its hidden file picker. */
function AttachButton(props: { t: Locale; onPick: () => void; inputRef: React.MutableRefObject<HTMLInputElement | null>; onFiles: (files: ArrayLike<File>) => void }) {
  const { t, onPick, inputRef, onFiles } = props
  return (
    <>
      <button type="button" className="db-add" title={t('attachHint')} aria-label={t('attachAdd')} onClick={onPick}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
          <path d="M8 2V14" />
          <path d="M2 8H14" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const files = event.target.files
          if (files) void onFiles(files)
          event.target.value = ''
        }}
      />
    </>
  )
}

/** Folder glyph shared by the folder strip and its dialog. */
function FolderGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7L11.8 7H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    </svg>
  )
}

/** Compact fuzzy-search field used by every zone header. */
function SearchBox(props: { value: string; placeholder: string; clearLabel: string; onChange: (value: string) => void }) {
  const { value, placeholder, clearLabel, onChange } = props
  return (
    <span className="db-search">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      <input
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={event => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Escape' && value.length > 0) onChange('') }}
      />
      {value.length > 0 ? <button type="button" aria-label={clearLabel} onClick={() => onChange('')}>×</button> : null}
    </span>
  )
}

/** Workspace cards glyph: the same layered squares the section shows. */
function WorkspaceGlyph({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </svg>
  )
}

/** Feed glyph: the ordered rows of the task list. */
function TasksGlyph({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 6.5h16M4 12h16M4 17.5h10" />
    </svg>
  )
}

/**
 * Header shared by the three zones: toggle, glyph, title, count, then whatever
 * controls the zone puts at its right edge.
 *
 * A zone that cannot collapse renders the same geometry as static text, so the
 * sections share one axis and one height. `lead` sits beside the title, where a
 * control that acts on the listed items belongs, instead of the right edge with
 * the search and filter controls.
 */
function ZoneHead(props: {
  title: string
  count: number
  glyph: React.ReactNode
  collapsed?: boolean
  onToggle?: () => void
  note?: string
  /** Control rendered right after the count, before the flexible gap. */
  lead?: React.ReactNode
  children?: React.ReactNode
}) {
  const { title, count, glyph, collapsed, onToggle, note, lead, children } = props
  const content = (
    <>
      {onToggle ? (
        <svg className={`db-chevron${collapsed ? ' is-collapsed' : ''}`} width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      ) : null}
      <span className="db-zone-glyph" aria-hidden>{glyph}</span>
      <span className="db-zone-title">{title}</span>
      <span className="db-zone-count">{count}</span>
    </>
  )
  return (
    <div className="db-zone-head">
      {onToggle ? (
        <button type="button" className="db-zone-toggle" aria-expanded={!collapsed} onClick={onToggle}>{content}</button>
      ) : (
        <span className="db-zone-static">{content}</span>
      )}
      {lead === undefined ? null : <span className="db-zone-lead">{lead}</span>}
      <span className="db-spacer" />
      {note ? <span className="db-zone-note">{note}</span> : null}
      {children}
    </div>
  )
}

/**
 * Workspace cards above the feed: one card per workspace.
 *
 * Clicking a card toggles its workspace in the task feed's multi-select filter
 * (the union of selected workspaces). The little target icon on the card's
 * left is the separate dispatch-target control; the two states do not touch
 * each other. The section collapses to its header and remembers that choice.
 * A workspace with a running task wears a red ring that travels around its
 * edge, so "where is work happening" is visible without reading any card.
 */
function WorkspaceZone(props: {
  t: Locale
  workspaces: WorkspaceRow[]
  sessions: SessionList
  statuses: Map<string, any>
  collapsed: boolean
  /** Workspaces currently filtered into the task feed. */
  filterIds: readonly string[]
  /** Workspace the composer dispatches to. */
  targetId: string | null
  query: string
  onQuery: (value: string) => void
  onToggle: () => void
  onTarget: (workspaceId: string | null) => void
  onToggleFilter: (workspaceId: string) => void
  /** Attached directories per workspace main path. */
  roots: Record<string, WorkspaceRoot[]>
  /** Whether the directory controls may show at all. */
  rootsSupported: boolean
  onCreate: () => void
  onManage: () => void
  onAction: (kind: 'rename' | 'roots' | 'remove', workspace: WorkspaceRow) => void
}) {
  const {
    t, workspaces, sessions, statuses, collapsed, filterIds, targetId, query, onQuery, onToggle, onTarget, onToggleFilter,
    roots, rootsSupported, onCreate, onManage, onAction,
  } = props
  const [menu, setMenu] = useState<{ workspace: WorkspaceRow; left: number; top: number } | null>(null)
  const folded = query.trim()
  const visible = useMemo(() => {
    if (folded.length === 0) return workspaces
    const needle = folded.toLowerCase()
    // Every card shares the home-directory prefix, so the path is matched as a
    // literal fragment; only the workspace name is fuzzy.
    return workspaces
      .map(workspace => ({ workspace, score: fuzzyScore(workspaceLabel(workspace), folded) }))
      .filter(entry => entry.score >= 0 || entry.workspace.path.toLowerCase().includes(needle))
      .sort((left, right) => right.score - left.score)
      .map(entry => entry.workspace)
  }, [workspaces, folded])
  return (
    <section className={`db-zone${collapsed ? ' is-collapsed' : ''}`}>
      <ZoneHead
        title={t('workspacesZone')}
        count={workspaces.length}
        glyph={<WorkspaceGlyph />}
        collapsed={collapsed}
        onToggle={onToggle}
        note={t('workspacePickHint')}
      >
        <SearchBox value={query} placeholder={t('workspaceSearch')} clearLabel={t('searchClear')} onChange={onQuery} />
        <button
          type="button"
          className="db-ws-add"
          data-db="workspace-create"
          title={t('wsNew')}
          aria-label={t('wsNew')}
          onClick={onCreate}
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M8 2v12M2 8h12" />
          </svg>
        </button>
        {workspaces.length === 0 ? null : (
          <button type="button" className="db-ws-manage" onClick={onManage}>{t('wsManage')}</button>
        )}
      </ZoneHead>
      <div className="db-zone-body">
        <div className="db-zone-inner">
          {workspaces.length === 0 ? (
            <div className="db-ws-empty">
              <span>{t('emptyWorkspaces')}</span>
              <button type="button" className="db-btn is-primary" onClick={onCreate}>{t('wsEmptyCta')}</button>
            </div>
          ) : visible.length === 0 ? (
            <div className="db-ws-empty">{t('searchEmptyWorkspaces')}</div>
          ) : (
            <div className="db-ws-grid">
              {visible.map((workspace) => {
                const rows = workspace.sessionIds.map(id => sessions.byId[id]).filter(row => row && !row.blank)
                const running = rows.filter(row => row.running).length
                const waiting = rows.filter(row => statuses?.get(row.id)?.pendingInteraction).length
                const maxPercent = rows.reduce((max, row) => {
                  const context = contextOf(row)
                  return context ? Math.max(max, context.percent) : max
                }, 0)
                const label = workspaceLabel(workspace)
                const selected = filterIds.includes(workspace.workspaceId)
                const targeted = workspace.workspaceId === targetId
                const dirs = roots[workspace.path] ?? []
                const dirTitle = dirs
                  .map(entry => `${entry.path}${entry.mode === 'ro' ? t('wsRootRo') : ''}`)
                  .join('\n')
                return (
                  <div key={workspace.workspaceId} className={`db-ws-cell${selected ? ' is-selected' : ''}${targeted ? ' is-target' : ''}`}>
                    <div
                      role="button"
                      tabIndex={0}
                      className={`db-ws-card${selected ? ' is-selected' : ''}${running > 0 ? ' is-busy' : ''}`}
                      data-workspace-id={workspace.workspaceId}
                      aria-pressed={selected}
                      title={workspace.path}
                      onClick={() => onToggleFilter(workspace.workspaceId)}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return
                        if (event.repeat) return
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        onToggleFilter(workspace.workspaceId)
                      }}
                    >
                      <span className="db-ws-head">
                        <button
                          type="button"
                          className={`db-ws-target${targeted ? ' is-target' : ''}`}
                          data-db="ws-target-toggle"
                          aria-pressed={targeted}
                          aria-label={targeted ? t('wsTargetClear') : t('wsTargetSet')}
                          title={targeted ? t('wsTargetClear') : t('wsTargetSet')}
                          onClick={(event) => {
                            event.stopPropagation()
                            onTarget(targeted ? null : workspace.workspaceId)
                          }}
                          onKeyDown={event => event.stopPropagation()}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <circle cx="12" cy="12" r="6.5" />
                            <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
                            <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
                          </svg>
                        </button>
                        <span className="db-ws-avatar" aria-hidden>{workspaceInitial(label)}</span>
                        <span className="db-ws-name">{label}</span>
                        <span className="db-spacer" />
                        {running > 0 ? (
                          <span className="db-ws-live"><span className="db-dot is-running" />{running}</span>
                        ) : null}
                        {selected ? <span className="db-ws-check" aria-hidden>✓</span> : null}
                      </span>
                      <span className="db-ws-path">{workspace.path}</span>
                      <span className="db-ws-foot">
                        {dirs.length > 0 ? (
                          <span className="db-ws-dirs" title={dirTitle}>{t('wsDirsCount', { n: dirs.length })}</span>
                        ) : null}
                        <span>{t('workspaceSessions', { n: rows.length })}</span>
                        {waiting > 0 ? <span className="db-ws-wait">{t('railPending', { n: waiting })}</span> : null}
                        <span className="db-spacer" />
                        <span className="db-ctx-mini" aria-hidden>
                          <span className="db-ctxfill" style={{ width: `${maxPercent}%`, background: contextTone(maxPercent) }} />
                        </span>
                        <span>{maxPercent > 0 ? `${maxPercent}%` : '—'}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="db-ws-more"
                      aria-haspopup="menu"
                      aria-label={t('wsManageOne', { name: label })}
                      title={t('wsManageOne', { name: label })}
                      onClick={(event) => {
                        event.stopPropagation()
                        const rect = event.currentTarget.getBoundingClientRect()
                        setMenu({ workspace, left: rect.right, top: rect.bottom + 4 })
                      }}
                    >⋯</button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
      {menu === null ? null : (
        <WorkspaceCardMenu
          t={t}
          workspace={menu.workspace}
          left={menu.left}
          top={menu.top}
          rootsSupported={rootsSupported}
          onClose={() => setMenu(null)}
          onAction={(kind) => {
            const workspace = menu.workspace
            setMenu(null)
            onAction(kind, workspace)
          }}
        />
      )}
    </section>
  )
}

/** Actions for one workspace card, anchored at the button that opened them. */
function WorkspaceCardMenu(props: {
  t: Locale
  workspace: WorkspaceRow
  left: number
  top: number
  rootsSupported: boolean
  onClose: () => void
  onAction: (kind: 'rename' | 'roots' | 'remove') => void
}) {
  const { t, workspace, left, top, rootsSupported, onClose, onAction } = props
  const ref = useRef<HTMLDivElement | null>(null)
  const width = 168
  const view = viewportSize()
  const x = Math.min(Math.max(8, left - width), Math.max(8, view.width - width - 8))
  const y = Math.min(Math.max(8, top), Math.max(8, view.height - 132))

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      const node = event.target
      if (node instanceof Node && ref.current?.contains(node)) return
      onClose()
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  if (runtimeCreatePortal === null) return null
  return runtimeCreatePortal(
    <div
      className="db-openmenu db-wsmenu"
      role="menu"
      ref={ref}
      style={{ left: x, top: y, width }}
      onMouseDown={event => event.stopPropagation()}
    >
      <div className="db-openmenu-head" title={workspace.path}>{workspaceLabel(workspace)}</div>
      <button type="button" role="menuitem" className="db-openmenu-row" onClick={() => onAction('rename')}>
        {t('wsRename')}
      </button>
      {rootsSupported ? (
        <button type="button" role="menuitem" className="db-openmenu-row" onClick={() => onAction('roots')}>
          {t('wsDirs')}
        </button>
      ) : null}
      <div className="db-openmenu-sep" />
      <button type="button" role="menuitem" className="db-openmenu-row is-danger" onClick={() => onAction('remove')}>
        {t('wsRemove')}
      </button>
    </div>,
    document.body,
  )
}

/**
 * Folders of filed tasks, one per workspace that has at least one.
 *
 * The strip is collapsible and searchable like the workspace zone above it: a
 * long-running board accumulates filed folders, and finding one by name is
 * faster than scanning the row.
 */
function FolderStrip(props: {
  t: Locale
  folders: FolderGroup[]
  collapsed: boolean
  query: string
  onQuery: (value: string) => void
  onToggle: () => void
  onOpen: (workspaceId: string) => void
}) {
  const { t, folders, collapsed, query, onQuery, onToggle, onOpen } = props
  const total = folders.reduce((sum, folder) => sum + folder.threads.length, 0)
  const folded = query.trim()
  const visible = useMemo(() => {
    if (folded.length === 0) return folders
    const needle = folded.toLowerCase()
    return folders
      .map(folder => ({ folder, score: fuzzyScore(folder.title, folded) }))
      .filter(entry => entry.score >= 0 || entry.folder.path.toLowerCase().includes(needle))
      .sort((left, right) => right.score - left.score)
      .map(entry => entry.folder)
  }, [folders, folded])
  return (
    <section className={`db-zone db-folders${collapsed ? ' is-collapsed' : ''}`}>
      <ZoneHead
        title={t('filedZone')}
        count={total}
        glyph={<FolderGlyph />}
        collapsed={collapsed}
        onToggle={onToggle}
        note={t('filedHint')}
      >
        <SearchBox value={query} placeholder={t('filedSearch')} clearLabel={t('searchClear')} onChange={onQuery} />
      </ZoneHead>
      <div className="db-zone-body">
        <div className="db-zone-inner">
          {visible.length === 0 ? (
            <div className="db-ws-empty">{t('searchEmptyFiled')}</div>
          ) : (
            <div className="db-folder-row">
              {visible.map(folder => (
                <button
                  key={folder.workspaceId}
                  type="button"
                  className="db-folder"
                  title={folder.path || folder.title}
                  onClick={() => onOpen(folder.workspaceId)}
                >
                  <FolderGlyph size={16} />
                  <span className="db-folder-main">
                    <span className="db-folder-name">{folder.title}</span>
                    <span className="db-folder-sub">{relativeTime(folder.lastAt, t)}</span>
                  </span>
                  <span className="db-folder-count" key={String(folder.threads.length)}>{folder.threads.length}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/**
 * Dialog listing the filed tasks of one workspace.
 *
 * The search box fuzzy-matches the original prompt, the grid pages 20 cards at
 * a time, and picking a card hands its workspace and session back to the
 * composer in continue mode.
 */
function FolderDialog(props: {
  t: Locale
  folder: FolderGroup
  closing: boolean
  onClose: () => void
  onPick: (thread: Thread) => void
  onRestore: (thread: Thread) => void
}) {
  const { t, folder, closing, onClose, onPick, onRestore } = props
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => { setPage(1) }, [query])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const matched = useMemo(() => {
    const trimmed = query.trim()
    if (trimmed.length === 0) return folder.threads
    return folder.threads
      .map(thread => ({
        thread,
        score: thread.turns.reduce((best, turn) => Math.max(best, fuzzyScore(turn.task, trimmed)), -1),
      }))
      .filter(entry => entry.score >= 0)
      .sort((left, right) => right.score - left.score || (right.thread.filedAt ?? 0) - (left.thread.filedAt ?? 0))
      .map(entry => entry.thread)
  }, [folder.threads, query])

  const pages = Math.max(1, Math.ceil(matched.length / FOLDER_PAGE_SIZE))
  const current = Math.min(page, pages)
  const items = matched.slice((current - 1) * FOLDER_PAGE_SIZE, current * FOLDER_PAGE_SIZE)

  return (
    <div
      className={`db-modal-mask${closing ? ' is-closing' : ''}`}
      onMouseDown={onClose}
    >
      <div
        className="db-modal"
        role="dialog"
        aria-modal="true"
        aria-label={folder.title}
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="db-modal-head">
          <span className="db-modal-icon" aria-hidden><FolderGlyph size={16} /></span>
          <span className="db-modal-titles">
            <strong>{folder.title}</strong>
            <span>
              {query.trim().length > 0
                ? t('folderSummary', { n: folder.threads.length, matched: matched.length })
                : t('folderCount', { n: folder.threads.length })}
            </span>
          </span>
          <span className="db-spacer" />
          <button type="button" className="db-modal-close" aria-label={t('close')} onClick={onClose}>×</button>
        </header>

        <div className="db-modal-search">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            autoFocus
            value={query}
            placeholder={t('folderSearch')}
            aria-label={t('folderSearch')}
            onChange={event => setQuery(event.target.value)}
          />
          {query.length > 0 ? <button type="button" aria-label={t('searchClear')} onClick={() => setQuery('')}>×</button> : null}
        </div>

        <div className="db-modal-grid">
          {items.length === 0 ? (
            <div className="db-modal-empty">{t('folderSearchEmpty')}</div>
          ) : items.map(thread => (
            <div className="db-thumb" key={thread.id}>
              <button
                type="button"
                className="db-thumb-open"
                title={currentTurn(thread)?.task ?? thread.title}
                onClick={() => onPick(thread)}
              >
                <span className="db-thumb-top">
                  <span className={`db-dot ${statusClass(threadStatus(thread))}`} aria-hidden />
                  <span>{statusLabel(threadStatus(thread), t)}</span>
                  <span className="db-spacer" />
                  <span>{relativeTime(thread.filedAt ?? thread.updatedAt, t)}</span>
                </span>
                <span className="db-thumb-title">{thread.sessionTitle ?? thread.title}</span>
                <span className="db-thumb-snippet">{firstLine(currentTurn(thread)?.report ? reportSnippet(currentTurn(thread)?.report ?? '') : (currentTurn(thread)?.task ?? thread.title), 140)}</span>
              </button>
              <button
                type="button"
                className="db-thumb-restore"
                title={t('restoreHint')}
                onClick={() => onRestore(thread)}
              >
                {t('restore')}
              </button>
            </div>
          ))}
        </div>

        <footer className="db-modal-foot">
          <span>{t('pageOf', { page: current, total: pages })}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" disabled={current <= 1} onClick={() => setPage(current - 1)}>{t('pagePrev')}</button>
          <button type="button" className="db-btn" disabled={current >= pages} onClick={() => setPage(current + 1)}>{t('pageNext')}</button>
        </footer>
      </div>
    </div>
  )
}

/**
 * One attachment name in a card, with a hover preview for images.
 *
 * The ledger keeps a downscaled copy of every image the dispatch carried, so
 * hovering the name shows what was actually sent instead of a file name the
 * user has to remember. Non-images and thumbnails dropped by the storage
 * budget keep the plain name and title.
 */
function AttachmentChip(props: { attachment: AttachmentSummary; t: Locale }) {
  const { attachment, t } = props
  const [anchor, setAnchor] = useState<{ left: number; top: number; above: boolean } | null>(null)
  const isImage = attachment.kind === 'image'
  const hasThumb = isImage && typeof attachment.thumb === 'string'

  useEffect(() => {
    if (!anchor) return undefined
    const close = (): void => setAnchor(null)
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') close() }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchor])

  const open = (element: HTMLElement | null): void => {
    if (!element || !isImage) return
    const rect = element.getBoundingClientRect()
    const width = 340
    const left = Math.min(Math.max(12, rect.left - 12), Math.max(12, window.innerWidth - width - 12))
    const above = rect.top > 250
    setAnchor({ left, top: above ? rect.top - 8 : rect.bottom + 8, above })
  }

  return (
    <>
      <span
        className={`db-attach-chip${isImage ? ' is-image' : ''}`}
        title={`${attachment.name} · ${bytesText(attachment.bytes)}`}
        role={isImage ? 'img' : undefined}
        aria-label={isImage ? `${attachment.name} · ${bytesText(attachment.bytes)}` : undefined}
        onMouseEnter={event => open(event.currentTarget)}
        onMouseLeave={() => setAnchor(null)}
      >
        {attachment.kind === 'image' ? (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m4 17 5-5 4 4 3-3 4 4" />
          </svg>
        ) : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
            <path d="M14 3v5h5" />
          </svg>
        )}
        <span className="db-attach-name">{attachment.name}</span>
      </span>
      {anchor && isImage ? (
        <span
          className={`db-preview${anchor.above ? ' is-above' : ''}${hasThumb ? '' : ' is-empty'}`}
          style={{ left: anchor.left, top: anchor.top }}
          role="tooltip"
        >
          {hasThumb ? <img src={attachment.thumb} alt={attachment.name} /> : null}
          <span className="db-preview-meta">
            <span className="db-preview-name">{attachment.name}</span>
            <span>{bytesText(attachment.bytes)}</span>
          </span>
          {hasThumb ? null : (
            <span className="db-preview-note">
              {t('previewMissing')}
              <br />
              {t('previewMissingHint')}
            </span>
          )}
        </span>
      ) : null}
    </>
  )
}

/**
 * Confirmation bubble for the fork action, anchored to its button.
 *
 * A fork copies the whole history, so the bubble escalates once the source
 * Session is past the composer's own "start a new session" threshold: it then
 * says so in red and offers handing off into a new Session as the recommended
 * action, next to the red confirm and the plain cancel.
 */
function ForkConfirm(props: {
  t: Locale
  anchor: React.RefObject<HTMLButtonElement | null>
  title: string
  percent: number | null
  over: boolean
  onCancel: () => void
  onFork: () => void
  onNew: () => void
}) {
  const { t, anchor, title, percent, over, onCancel, onFork, onNew } = props
  const box = useRef<HTMLDivElement | null>(null)
  const cancel = useRef<HTMLButtonElement | null>(null)
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number; arrow: number } | undefined>(undefined)

  // The bubble is portalled to <body>, so Tab from the trigger would leave the
  // panel entirely. Focus opens on the safe action: Enter cancels, Tab reaches
  // the fork and handoff buttons. It waits for the first placement, because the
  // pre-measure frame paints with `visibility: hidden`, where focus is a no-op.
  const focused = useRef(false)
  useEffect(() => {
    if (position === undefined || focused.current) return
    focused.current = true
    cancel.current?.focus({ preventScroll: true })
  }, [position])

  useEffect(() => {
    const measure = (): void => {
      const trigger = anchor.current?.getBoundingClientRect()
      if (trigger === undefined) return
      const popup = box.current?.getBoundingClientRect()
      const placed = placePopup(trigger, popup === undefined ? null : { width: popup.width })
      if (placed === undefined) return
      // The arrow follows the button even when the bubble has been pushed off
      // the trigger to stay inside the viewport.
      const width = popup?.width ?? 0
      const arrow = Math.round(Math.min(Math.max(trigger.left + trigger.width / 2 - placed.left, 14), Math.max(14, width - 14)))
      setPosition(current => current !== undefined
        && current.left === placed.left
        && current.top === placed.top
        && current.bottom === placed.bottom
        && current.arrow === arrow
        ? current
        : {
          left: placed.left,
          ...(placed.top === undefined ? {} : { top: placed.top }),
          ...(placed.bottom === undefined ? {} : { bottom: placed.bottom }),
          arrow,
        })
    }
    const frame = window.requestAnimationFrame(measure)
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [anchor])

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      // The popup is portaled, so its own clicks are outside the trigger's subtree.
      if (box.current?.contains(target) === true) return
      // The trigger toggles the bubble itself; treating its click as an outside
      // click would close it and let the toggle reopen it in the same gesture.
      if (anchor.current?.contains(target) === true) return
      onCancel()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onCancel()
      anchor.current?.focus()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchor, onCancel])

  if (runtimeCreatePortal === null) return null
  return runtimeCreatePortal(
    <div
      className={`db-confirm${position?.top === undefined ? ' is-above' : ' is-below'}`}
      ref={box}
      role="dialog"
      aria-label={over ? t('forkConfirmAdvice') : t('forkConfirmAsk', { title })}
      style={position === undefined
        ? { left: 0, top: 0, visibility: 'hidden' as const }
        : {
          left: position.left,
          ...(position.top === undefined ? {} : { top: position.top }),
          ...(position.bottom === undefined ? {} : { bottom: position.bottom }),
        }}
    >
      <span className="db-confirm-arrow" style={{ left: position?.arrow ?? 16 }} aria-hidden />
      <div className="db-confirm-text">
        {over ? (
          <>
            <span>{t('forkConfirmContext', { percent: percent ?? 0 })}</span>
            <strong className="db-confirm-warn">{t('forkConfirmAdvice')}</strong>
          </>
        ) : <span>{t('forkConfirmAsk', { title })}</span>}
      </div>
      <div className="db-confirm-actions">
        <button type="button" className="db-confirm-btn" ref={cancel} onClick={onCancel}>{t('confirmCancel')}</button>
        {over ? (
          <>
            <button type="button" className="db-confirm-btn is-danger" onClick={onFork}>{t('forkConfirmFork')}</button>
            <button type="button" className="db-confirm-btn is-go" onClick={onNew}>{t('forkConfirmNew')}</button>
          </>
        ) : (
          <button type="button" className="db-confirm-btn is-primary" onClick={onFork}>{t('forkConfirmFork')}</button>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** Stable empty job snapshot: a profile without the job domain still renders its cards. */
const EMPTY_JOBS_SNAPSHOT: { rows: Record<string, readonly any[]>; observed: Record<string, any> } = { rows: {}, observed: {} }
const EMPTY_JOBS_SOURCE = {
  getSnapshot: (): typeof EMPTY_JOBS_SNAPSHOT => EMPTY_JOBS_SNAPSHOT,
  subscribe: (): (() => void) => () => {},
}

/** Whether a job is still doing work; `stopping` counts, its process has not exited yet. */
function jobLive(row: any): boolean {
  return row?.status === 'running' || row?.status === 'stopping'
}

/**
 * Caption of one job status.
 * @param row - job row from the jobs roster.
 * @param t - locale lookup.
 * @returns the localized status.
 */
function jobStatusLabel(row: any, t: Locale): string {
  if (row?.status === 'running') return t('jobsRunning')
  if (row?.status === 'stopping') return t('jobsStopping')
  if (row?.status === 'completed') return t('jobsDone')
  if (row?.status === 'killed') return t('jobsKilled')
  return t('jobsFailed')
}

/** Dot tone of one job status, matching the dot the status caption carries. */
function jobStatusClass(row: any): string {
  if (jobLive(row)) return 'is-running'
  if (row?.status === 'completed') return 'is-ok'
  return 'is-error'
}

/**
 * Background jobs of one card's Session, beside the context meter.
 *
 * The badge counts the two things a person waiting on this card cares about:
 * jobs still running and jobs that already ended. Opening it lists every job of
 * the Session with its own stop, plus one action that stops all the live ones —
 * the same roster the Session header shows, reachable without leaving the board.
 * @param props.sessionId - Session whose jobs are shown.
 * @param props.board - panel owner carrying the jobs service and its actions.
 * @param props.t - locale lookup.
 */
function JobBadge(props: { sessionId: string; board: Board; t: Locale }) {
  const { sessionId, board, t } = props
  const jobs = board.jobsService()
  const source = jobs?.state ?? EMPTY_JOBS_SOURCE
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source])
  const getSnapshot = useCallback(() => source.getSnapshot(), [source])
  const snapshot = useSyncExternalStore(subscribe, getSnapshot) as typeof EMPTY_JOBS_SNAPSHOT
  const rows: any[] = Array.isArray(snapshot.rows[sessionId]) ? snapshot.rows[sessionId] : []
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement | null>(null)
  const popup = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number; maxHeight: number } | undefined>(undefined)

  // The roster arrives from the Host, so a card must ask for its Session while
  // it is on screen and release the watch when it leaves; the service
  // reference-counts these.
  useEffect(() => {
    if (!jobs || typeof jobs.watchRows !== 'function') return undefined
    try {
      return jobs.watchRows(sessionId)
    } catch {
      return undefined
    }
  }, [jobs, sessionId])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (root.current?.contains(target) === true) return
      if (popup.current?.contains(target) === true) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => { document.removeEventListener('mousedown', onDown) }
  }, [open])

  useEffect(() => {
    if (open) return
    setPosition(undefined)
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const measure = (): void => {
      const anchor = root.current?.getBoundingClientRect() ?? null
      if (anchor === null) return
      const box = popup.current?.getBoundingClientRect() ?? null
      const next = placePopup(anchor, box === null ? null : { width: box.width })
      if (next === undefined) return
      setPosition(current => current?.left === next.left && current.top === next.top
        && current.bottom === next.bottom && current.maxHeight === next.maxHeight
        ? current
        : next)
    }
    let initial: number | null = window.requestAnimationFrame(() => {
      initial = null
      measure()
    })
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      if (initial !== null) window.cancelAnimationFrame(initial)
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [open])

  if (rows.length === 0) return null
  const running = rows.filter(jobLive).length
  const finished = rows.length - running
  return (
    <span className="db-jobs-wrap" ref={root}>
      <button
        type="button"
        className={`db-jobs${open ? ' is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t('jobsTitle', { running, done: finished })}
        onClick={() => setOpen(value => !value)}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
      >
        {running > 0 ? (
          <span className="db-jobs-count"><span className="db-dot is-running" aria-hidden />{running}</span>
        ) : null}
        {finished > 0 ? (
          <span className="db-jobs-count"><span className="db-dot is-ok" aria-hidden />{finished}</span>
        ) : null}
      </button>
      {open && runtimeCreatePortal !== null ? runtimeCreatePortal(
        <div
          className="db-popup is-wide db-jobs-pop"
          ref={popup}
          role="dialog"
          aria-label={t('jobsBadge')}
          style={position === undefined
            ? { left: 0, top: 0, visibility: 'hidden' as const }
            : {
              left: position.left,
              ...(position.top === undefined ? {} : { top: position.top }),
              ...(position.bottom === undefined ? {} : { bottom: position.bottom }),
              maxHeight: position.maxHeight,
            }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            setOpen(false)
            root.current?.querySelector<HTMLButtonElement>('.db-jobs')?.focus()
          }}
        >
          <div className="db-jobs-pop-head">
            <span className="db-jobs-pop-title">{t('jobsPanelTitle', { n: rows.length })}</span>
            <span className="db-spacer" />
            {running > 0 ? (
              <button
                type="button"
                className="db-jobs-stop-all"
                title={t('jobsStopAllHint')}
                onClick={() => { void board.stopJobs(sessionId, rows) }}
              >
                {t('jobsStopAll')}
              </button>
            ) : null}
          </div>
          <ul className="db-jobs-list">
            {rows.map(row => (
              <JobRow
                key={String(row.id)}
                row={row}
                observed={snapshot.observed[String(row.id)]}
                jobs={jobs}
                sessionId={sessionId}
                board={board}
                t={t}
              />
            ))}
          </ul>
        </div>,
        document.body,
      ) : null}
    </span>
  )
}

/**
 * One background job inside the badge's list.
 * @param props.row - job row from the roster.
 * @param props.observed - accumulated output of this job, when it is being watched.
 * @param props.jobs - jobs service; absent means no output stream.
 * @param props.sessionId - Session that owns the job.
 * @param props.board - panel owner carrying the kill action.
 * @param props.t - locale lookup.
 */
function JobRow(props: { row: any; observed: any; jobs: any; sessionId: string; board: Board; t: Locale }) {
  const { row, observed, jobs, sessionId, board, t } = props
  const [expanded, setExpanded] = useState(false)
  const live = jobLive(row)
  useSecondTick(live)

  // Output is only observed while the row is open: the service accumulates a
  // bounded tail per job and reference-counts the stream.
  useEffect(() => {
    if (!expanded || !jobs || typeof jobs.observe !== 'function') return undefined
    try {
      return jobs.observe(sessionId, row.id)
    } catch {
      return undefined
    }
  }, [expanded, jobs, sessionId, row.id])

  const output = typeof observed?.text === 'string' ? observed.text : ''
  return (
    <li className="db-job" data-status={row.status}>
      <div className="db-job-head">
        <span className={`db-dot ${jobStatusClass(row)}`} aria-hidden />
        <span className="db-job-label" title={row.label}>{row.label}</span>
        <span className="db-spacer" />
        <span className="db-job-status">{jobStatusLabel(row, t)}</span>
        {live ? (
          <button
            type="button"
            className="db-job-stop"
            title={t('jobsStop')}
            onClick={() => { void board.stopJob(sessionId, String(row.id)) }}
          >
            {t('jobsStop')}
          </button>
        ) : null}
      </div>
      <div className="db-job-meta">
        <span>{live ? t('jobsElapsed', { time: elapsedText(row.startedAt) }) : (typeof row.detail === 'string' ? row.detail : '')}</span>
        {typeof row.progress === 'string' && row.progress.length > 0
          ? <span className="db-job-progress">{row.progress}</span>
          : null}
        <span className="db-spacer" />
        <button
          type="button"
          className="db-job-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? t('jobsCollapseOutput') : t('jobsExpandOutput')}
        </button>
      </div>
      {expanded ? (
        <pre className="db-job-out">
          {observed?.gapBefore === true ? `${t('jobsNoOutput')}\n` : ''}
          {output.length > 0 ? output : t('jobsNoOutput')}
        </pre>
      ) : null}
    </li>
  )
}

/** Extensions the viewer shows as media instead of text. */
const IMAGE_FILE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'ico', 'svg'])
const VIDEO_FILE_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg'])
/** Pages one open may load before the footer stops offering more. */
const FILE_MAX_PAGES = 10

/** Lowercase extension of one path, without its dot. */
function fileExtensionOf(path: string): string {
  const name = path.split(/[\\/]/u).pop() ?? path
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

/** How the viewer shows one path: inline media, or syntax-highlighted text. */
function filePreviewKind(path: string): 'image' | 'video' | 'text' {
  const extension = fileExtensionOf(path)
  if (IMAGE_FILE_EXTENSIONS.has(extension)) return 'image'
  if (VIDEO_FILE_EXTENSIONS.has(extension)) return 'video'
  return 'text'
}

/** Basename of one path, for the dialog title. */
function fileBaseName(path: string): string {
  const parts = path.split(/[\\/]/u)
  return parts[parts.length - 1] || path
}

/** Content lines of one diff side; a single trailing newline terminates the last line. */
function textLines(text: string): string[] {
  if (text.length === 0) return []
  const body = text.endsWith('\n') ? text.slice(0, -1) : text
  return body.split('\n')
}

/**
 * Line rows of one recorded hunk.
 *
 * The hunks carry the applied change plus context on both sides, so a small
 * longest-common-subsequence pass turns them into the +/- rows a reader scans;
 * a hunk too large for the table falls back to whole-fragment replacement, which
 * stays truthful, only coarser.
 * @param oldText - the removed side, or null for a pure insertion.
 * @param newText - the added side.
 * @returns rows in display order.
 */
function diffRowsOf(oldText: string | null, newText: string): { kind: 'same' | 'add' | 'del'; text: string }[] {
  const oldLines = textLines(oldText ?? '')
  const newLines = textLines(newText)
  if (oldLines.length === 0) return newLines.map(text => ({ kind: 'add' as const, text }))
  if (newLines.length === 0) return oldLines.map(text => ({ kind: 'del' as const, text }))
  if (oldLines.length * newLines.length > 250_000) {
    return [
      ...oldLines.map(text => ({ kind: 'del' as const, text })),
      ...newLines.map(text => ({ kind: 'add' as const, text })),
    ]
  }
  const rows = oldLines.length + 1
  const cols = newLines.length + 1
  const table = Array.from({ length: rows }, () => new Uint16Array(cols))
  for (let left = oldLines.length - 1; left >= 0; left -= 1) {
    for (let right = newLines.length - 1; right >= 0; right -= 1) {
      table[left]![right] = oldLines[left] === newLines[right]
        ? table[left + 1]![right + 1]! + 1
        : Math.max(table[left + 1]![right]!, table[left]![right + 1]!)
    }
  }
  const result: { kind: 'same' | 'add' | 'del'; text: string }[] = []
  let left = 0
  let right = 0
  while (left < oldLines.length && right < newLines.length) {
    if (oldLines[left] === newLines[right]) {
      result.push({ kind: 'same', text: oldLines[left] as string })
      left += 1
      right += 1
    } else if (table[left + 1]![right]! >= table[left]![right + 1]!) {
      result.push({ kind: 'del', text: oldLines[left] as string })
      left += 1
    } else {
      result.push({ kind: 'add', text: newLines[right] as string })
      right += 1
    }
  }
  while (left < oldLines.length) {
    result.push({ kind: 'del', text: oldLines[left] as string })
    left += 1
  }
  while (right < newLines.length) {
    result.push({ kind: 'add', text: newLines[right] as string })
    right += 1
  }
  return result
}

/** One page of a text file the viewer holds. */
interface FilePage {
  lines: string[]
  eof: boolean
  /** Line number the next page starts at, 1-based. */
  next: number
  /** Pages read so far, bounded by the viewer's page cap. */
  pages: number
  loading: boolean
  error?: string
}

/** One rendered line of a comparison. */
interface PreviewRow {
  kind: 'add' | 'del' | 'same'
  text: string
  /** Line number in the turn-end file; absent for a removed line. */
  newLine?: number
}

/** What the viewer draws in its change tab. */
interface PreviewDiff {
  loading: boolean
  /** The comparison reached its end, so an empty hunk list is a fact. */
  complete: boolean
  /** The lookup itself failed (no events endpoint, aborted read). */
  failed: boolean
  /** The Host cut the comparison at its line budget. */
  coarse: boolean
  hunks: { path: string; rows: PreviewRow[] }[]
}

const EMPTY_PREVIEW_DIFF: PreviewDiff = { loading: true, failed: false, complete: false, coarse: false, hunks: [] }

/** Bounds and defaults of the file viewer the user drags. */
const VIEW_MIN_WIDTH = 720
const VIEW_MIN_HEIGHT = 480
const VIEW_DEFAULT_WIDTH_RATIO = 0.88
const VIEW_DEFAULT_HEIGHT_RATIO = 0.92
const VIEW_LIST_DEFAULT = 220
const VIEW_LIST_MIN = 160
const VIEW_LIST_MAX = 420

/** Edges and corners the viewer can be dragged by. */
const VIEW_EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const

type ViewEdge = typeof VIEW_EDGES[number]

/** The browser viewport the dialog is placed in. */
function viewportSize(): { width: number; height: number } {
  return typeof window === 'undefined' ? { width: 1440, height: 900 } : { width: window.innerWidth, height: window.innerHeight }
}

/** Clamp a number into an inclusive range that may itself be inverted on a tiny screen. */
function clampTo(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Where the viewer opens: the size it was last dragged to, else most of the
 * window, centred.
 * @param board - panel owner carrying the stored geometry.
 * @returns the box in viewport pixels.
 */
function initialViewerRect(board: Board): { left: number; top: number; width: number; height: number } {
  const prefs = board.viewerPrefs()
  const view = viewportSize()
  const width = clampTo(prefs.width ?? Math.round(view.width * VIEW_DEFAULT_WIDTH_RATIO), VIEW_MIN_WIDTH, view.width - 16)
  const height = clampTo(prefs.height ?? Math.round(view.height * VIEW_DEFAULT_HEIGHT_RATIO), VIEW_MIN_HEIGHT, view.height - 16)
  return {
    left: Math.round((view.width - width) / 2),
    top: Math.round((view.height - height) / 2),
    width,
    height,
  }
}

/**
 * Rows of one unified hunk, numbered from the hunk's turn-end start.
 * @param hunk - Host comparison hunk.
 * @returns rows with a turn-end line number wherever one exists.
 */
function unifiedRows(hunk: any): PreviewRow[] {
  const rows: PreviewRow[] = []
  let newLine = typeof hunk?.newStart === 'number' ? hunk.newStart : 1
  const lines: string[] = Array.isArray(hunk?.lines) ? hunk.lines : []
  for (const value of lines) {
    const line = String(value ?? '')
    const mark = line.slice(0, 1)
    if (mark === '+') {
      rows.push({ kind: 'add', text: line.slice(1), newLine })
      newLine += 1
    } else if (mark === '-') {
      rows.push({ kind: 'del', text: line.slice(1) })
    } else {
      rows.push({ kind: 'same', text: line.slice(1), newLine })
      newLine += 1
    }
  }
  return rows
}

/**
 * The Host's comparison, as the viewer draws it.
 * @param value - decoded `api/changes.diff` response.
 * @returns the change tab's state.
 */
function previewFromComparison(value: any): PreviewDiff {
  if (value?.kind !== 'text' || !Array.isArray(value.hunks)) {
    return { ...EMPTY_PREVIEW_DIFF, loading: false, complete: true }
  }
  return {
    loading: false,
    failed: false,
    complete: true,
    coarse: value.coarse === true,
    hunks: value.hunks.map((hunk: any) => ({
      path: typeof value.display === 'string' ? value.display : String(value.path ?? ''),
      rows: unifiedRows(hunk),
    })),
  }
}

/**
 * The hunks the Session log recorded for one path, as the viewer draws them.
 * @param files - recorded diffs of the path, oldest first.
 * @returns the change tab's state.
 */
function previewFromRecorded(files: any[]): PreviewDiff {
  const hunks = files.map((entry) => {
    const rows: PreviewRow[] = []
    let newLine = 1
    for (const row of diffRowsOf(typeof entry?.oldText === 'string' ? entry.oldText : null, String(entry?.newText ?? ''))) {
      if (row.kind === 'del') {
        rows.push({ kind: 'del', text: row.text })
        continue
      }
      rows.push({ kind: row.kind === 'add' ? 'add' : 'same', text: row.text, newLine })
      newLine += 1
    }
    return { path: String(entry?.path ?? ''), rows }
  })
  return { loading: false, failed: false, complete: true, coarse: false, hunks }
}

/**
 * First line of every change block, in file order.
 * @param diff - what the change tab drew.
 * @returns turn-end line numbers the content tab can jump to.
 */
function diffChangeLines(diff: PreviewDiff): number[] {
  const lines: number[] = []
  for (const hunk of diff.hunks) {
    const first = hunk.rows.find(row => row.kind !== 'same' && row.newLine !== undefined)
    if (first?.newLine !== undefined && lines[lines.length - 1] !== first.newLine) lines.push(first.newLine)
  }
  return lines
}

/**
 * The card's own file viewer.
 *
 * Paths in a turn's answer open here instead of the native right sidebar, so the
 * card stays the place the work is read. The turn's changed files line the left
 * edge and switch the page in place; the change this turn recorded is what a
 * reader usually wants, so the viewer opens on it whenever the turn touched the
 * file and on the content otherwise. Text renders through the shell's own shiki
 * code renderer; Monaco is not part of the shell and cannot be required from a
 * client plugin, so search, line jumps, and the change view are drawn here.
 * Media renders inline.
 * @param props.sessionId - Session whose workspace resolves relative paths.
 * @param props.path - the file to show.
 * @param props.line - line the source Markdown linked to, when it named one.
 * @param props.agentTurn - Host turn whose recorded diffs are offered, when known.
 * @param props.promptSeq - log position of that turn's first message, when known.
 * @param props.changes - the turn's changed files, listed on the left.
 * @param props.board - panel owner carrying the file reads and diff lookup.
 * @param props.t - locale lookup.
 * @param props.onClose - dismisses the dialog.
 */
function FilePreview(props: {
  sessionId: string
  path: string
  line?: number
  agentTurn?: number
  promptSeq?: number
  changes?: TurnChanges
  board: Board
  t: Locale
  onClose: () => void
  /** Opens the "open with" menu for the file being read. */
  onMenu: (path: string, point: { x: number; y: number }) => void
}) {
  const { sessionId, path, line, agentTurn, promptSeq, changes, board, t, onClose, onMenu } = props
  const [activePath, setActivePath] = useState(path)
  const kind = filePreviewKind(activePath)
  const [meta, setMeta] = useState<{ loading: boolean; absolutePath?: string; bytes?: number; error?: string }>({ loading: true })
  const [page, setPage] = useState<FilePage>({ lines: [], eof: false, next: 1, pages: 0, loading: kind === 'text' })
  const pageRef = useRef(page)
  pageRef.current = page
  const [tab, setTab] = useState<'content' | 'diff'>('content')
  const [diff, setDiff] = useState<PreviewDiff>(EMPTY_PREVIEW_DIFF)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const modalRef = useRef<HTMLDivElement | null>(null)
  const [rect, setRect] = useState(() => initialViewerRect(board))
  const rectRef = useRef(rect)
  rectRef.current = rect
  const [listWidth, setListWidth] = useState(() => clampTo(board.viewerPrefs().listWidth ?? VIEW_LIST_DEFAULT, VIEW_LIST_MIN, VIEW_LIST_MAX))
  const listWidthRef = useRef(listWidth)
  listWidthRef.current = listWidth

  // -- find in the file ----------------------------------------------------
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findTotal, setFindTotal] = useState(0)
  const [findAt, setFindAt] = useState(0)
  const findInput = useRef<HTMLInputElement | null>(null)
  const matches = useRef<Range[]>([])
  /** The bar's own values, readable from frames and listeners. */
  const findLive = useRef({ open: false, query: '', at: 0 })
  findLive.current = { open: findOpen, query: findQuery, at: findAt }

  const applyFind = useCallback((query: string, preferred: number) => {
    const root = bodyRef.current
    const ranges = root === null ? [] : findRanges(root, query, CODE_BLOCKS)
    matches.current = ranges
    const at = ranges.length === 0 ? 0 : Math.min(Math.max(preferred, 0), ranges.length - 1)
    setFindTotal(ranges.length)
    setFindAt(at)
    paintMatches(ranges, at)
    const current = ranges[at]
    if (root !== null && current !== undefined) revealRange(root, current)
  }, [])

  const openFind = useCallback(() => {
    const root = bodyRef.current
    const selection = window.getSelection()
    const inside = selection !== null && root !== null && selection.anchorNode !== null && root.contains(selection.anchorNode)
    const picked = inside ? selection.toString().replace(/\s+/gu, ' ').trim().slice(0, 80) : ''
    setFindOpen(true)
    setFindQuery(picked)
    applyFind(picked, 0)
    window.requestAnimationFrame(() => {
      findInput.current?.focus()
      findInput.current?.select()
    })
  }, [applyFind])

  const closeFind = useCallback((refocus: boolean) => {
    setFindOpen(false)
    setFindTotal(0)
    setFindAt(0)
    matches.current = []
    paintMatches([], 0)
    if (refocus) modalRef.current?.focus()
  }, [])

  const stepFind = useCallback((delta: number) => {
    const ranges = matches.current
    if (ranges.length === 0) return
    const at = (findLive.current.at + delta + ranges.length) % ranges.length
    setFindAt(at)
    paintMatches(ranges, at)
    const root = bodyRef.current
    const current = ranges[at]
    if (root !== null && current !== undefined) revealRange(root, current)
  }, [])

  const changeFindQuery = useCallback((value: string) => {
    setFindQuery(value)
    applyFind(value, 0)
  }, [applyFind])

  // -- reading the file ----------------------------------------------------
  useEffect(() => {
    const abort = new AbortController()
    setMeta({ loading: true })
    void board.workspaceFileStat(sessionId, activePath, abort.signal).then((value: any) => {
      if (abort.signal.aborted) return
      setMeta({
        loading: false,
        ...(typeof value?.absolutePath === 'string' ? { absolutePath: value.absolutePath } : {}),
        ...(typeof value?.bytes === 'number' ? { bytes: value.bytes } : {}),
      })
    }).catch((error: any) => {
      if (abort.signal.aborted) return
      setMeta({ loading: false, error: errorMessage(error) })
    })
    return () => abort.abort()
  }, [board, sessionId, activePath])

  /** Resolves once the first page of the active file has settled. */
  const pageReady = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    if (kind !== 'text') return undefined
    const abort = new AbortController()
    const start: FilePage = { lines: [], eof: false, next: 1, pages: 0, loading: true }
    pageRef.current = start
    setPage(start)
    const first = board.workspaceFilePage(sessionId, activePath, 1, abort.signal).then((value: any) => {
      if (abort.signal.aborted) return
      const text = typeof value?.text === 'string' ? value.text : ''
      const lines = text.length > 0 ? text.split('\n') : []
      const next: FilePage = { lines, eof: value?.eof !== false, next: 1 + lines.length, pages: 1, loading: false }
      pageRef.current = next
      setPage(next)
    }).catch((error: any) => {
      if (abort.signal.aborted) return
      const failed: FilePage = { lines: [], eof: true, next: 1, pages: 0, loading: false, error: errorMessage(error) }
      pageRef.current = failed
      setPage(failed)
    })
    pageReady.current = first.then(() => undefined, () => undefined)
    return () => abort.abort()
  }, [board, sessionId, activePath, kind])

  /** Append pages until the wanted line is in memory, or the file ends. */
  const loadThrough = useCallback(async (target: number): Promise<FilePage> => {
    await pageReady.current
    let current = pageRef.current
    while (!current.eof && current.next <= target && current.pages < FILE_MAX_PAGES) {
      const value = await board.workspaceFilePage(sessionId, activePath, current.next)
      const text = typeof value?.text === 'string' ? value.text : ''
      const lines = text.length > 0 ? text.split('\n') : []
      current = {
        lines: [...current.lines, ...lines],
        eof: value?.eof !== false,
        next: current.next + lines.length,
        pages: current.pages + 1,
        loading: false,
      }
      pageRef.current = current
      setPage(current)
    }
    return current
  }, [board, sessionId, activePath])

  const loadMore = useCallback(() => {
    if (page.loading || page.eof) return
    setPage(current => ({ ...current, loading: true }))
    void loadThrough(page.next).catch((error: any) => {
      setPage(current => ({ ...current, loading: false, error: errorMessage(error) }))
    })
  }, [loadThrough, page.eof, page.loading, page.next])

  // -- the turn's own change ----------------------------------------------
  useEffect(() => {
    if (kind !== 'text') return undefined
    let cancelled = false
    setDiff(EMPTY_PREVIEW_DIFF)
    const index = changes === undefined ? -1 : changes.files.findIndex(file => samePath(file.path, activePath))
    if (changes !== undefined && index >= 0) {
      void board.readChangesDiff(sessionId, changes.seq, index).then((value: any) => {
        if (cancelled) return
        const next = value === undefined
          ? { ...EMPTY_PREVIEW_DIFF, loading: false, failed: true }
          : previewFromComparison(value)
        setDiff(next)
        if (line === undefined) setTab(next.hunks.length > 0 ? 'diff' : 'content')
      }).catch(() => {
        if (!cancelled) setDiff({ ...EMPTY_PREVIEW_DIFF, loading: false, failed: true })
      })
      return () => { cancelled = true }
    }
    // A file the turn's summary does not list falls back to the hunks the log
    // recorded for its file tools; bash edits have no such record.
    void board.turnDiffs(sessionId, agentTurn, promptSeq).then(({ files }) => {
      if (cancelled) return
      const recorded: any[] = []
      for (const candidate of filePathCandidates(activePath)) {
        const name = [...files.keys()].find(item => samePath(item, candidate))
        if (name !== undefined) {
          recorded.push(...(files.get(name) ?? []))
          break
        }
      }
      const next = previewFromRecorded(recorded)
      setDiff(next)
      if (line === undefined) setTab(next.hunks.length > 0 ? 'diff' : 'content')
    }).catch(() => {
      if (!cancelled) setDiff({ ...EMPTY_PREVIEW_DIFF, loading: false, failed: true })
    })
    return () => { cancelled = true }
  }, [board, sessionId, activePath, agentTurn, promptSeq, kind, changes, line])

  // -- jumping to a line ---------------------------------------------------
  const pendingJump = useRef<number | null>(null)
  const jumpTarget = activePath === path ? line : undefined

  const tabRef = useRef(tab)
  tabRef.current = tab

  /** Bring the pending line into view once its text is drawn. */
  const scrollPending = useCallback(() => {
    const wanted = pendingJump.current
    if (wanted === null || tabRef.current !== 'content') return
    const body = bodyRef.current
    if (body === null) return
    const current = pageRef.current
    const lines = body.querySelectorAll<HTMLElement>('.line')
    const element = lines[wanted - 1]
    if (element === undefined) {
      // A renderer that draws no line elements lands by position once the
      // loaded text can place the line.
      if (lines.length === 0 && current.lines.length > 0) {
        pendingJump.current = null
        const ratio = (wanted - 1) / current.lines.length
        body.scrollTo({ top: Math.round(ratio * body.scrollHeight), behavior: 'smooth' })
        return
      }
      if (!current.eof) return
      pendingJump.current = null
      return
    }
    pendingJump.current = null
    const top = element.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - body.clientHeight / 3
    body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    element.classList.add('is-view-line')
    window.setTimeout(() => { element.classList.remove('is-view-line') }, 1400)
  }, [])

  useEffect(() => {
    scrollPending()
  }, [page.lines, page.pages, tab, scrollPending])

  const requestJump = useCallback(async (target: number) => {
    if (kind !== 'text') return
    const wanted = Math.max(1, Math.floor(target))
    setTab('content')
    pendingJump.current = wanted
    const loaded = await loadThrough(wanted)
    if (pendingJump.current === wanted && loaded.eof && loaded.lines.length < wanted) {
      pendingJump.current = Math.max(1, loaded.lines.length)
    }
    // The page may already hold the line: settle it without another render.
    setPage(current => ({ ...current }))
    window.requestAnimationFrame(() => { window.requestAnimationFrame(scrollPending) })
  }, [kind, loadThrough, scrollPending])

  useEffect(() => {
    if (jumpTarget === undefined) return
    void requestJump(jumpTarget)
  }, [jumpTarget, requestJump, activePath])

  useEffect(() => {
    if (tab !== 'diff' || diff.hunks.length === 0) return undefined
    let frame = window.requestAnimationFrame(() => {
      frame = 0
      const body = bodyRef.current
      const row = body?.querySelector<HTMLElement>('[data-diff-row="add"], [data-diff-row="del"]')
      if (body === null || body === undefined || row === null || row === undefined) return
      const top = row.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 24
      body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    })
    return () => { if (frame !== 0) window.cancelAnimationFrame(frame) }
  }, [tab, diff])

  // -- change positions in the content tab --------------------------------
  const jumps = useMemo(() => diffChangeLines(diff), [diff])
  const [changeAt, setChangeAt] = useState(0)

  const stepChange = useCallback((delta: number) => {
    if (jumps.length === 0) return
    const at = (changeAt + delta + jumps.length) % jumps.length
    setChangeAt(at)
    const target = jumps[at]
    if (target !== undefined) void requestJump(target)
  }, [changeAt, jumps, requestJump])

  // -- find bookkeeping over what is on screen ----------------------------
  useEffect(() => {
    if (!findOpen) return
    const root = bodyRef.current
    if (root === null) return
    const ranges = findRanges(root, findLive.current.query, CODE_BLOCKS)
    matches.current = ranges
    const at = ranges.length === 0 ? 0 : Math.min(findLive.current.at, ranges.length - 1)
    setFindTotal(ranges.length)
    setFindAt(at)
    paintMatches(ranges, at)
  }, [findOpen, findQuery, tab, page.lines, diff])

  // A file switch starts at its top, with the bar's old results gone.
  const pickFile = useCallback((nextPath: string) => {
    if (samePath(nextPath, activePath)) return
    pendingJump.current = null
    setChangeAt(0)
    setActivePath(nextPath)
    setFindTotal(0)
    setFindAt(0)
    matches.current = []
    paintMatches([], 0)
    setTab('content')
    window.requestAnimationFrame(() => {
      const body = bodyRef.current
      if (body !== null) body.scrollTop = 0
    })
  }, [activePath])

  // -- resizing and the file rail -----------------------------------------
  const beginResize = useCallback((event: React.PointerEvent<HTMLDivElement>, edge: ViewEdge) => {
    event.preventDefault()
    event.stopPropagation()
    const start = { x: event.clientX, y: event.clientY, rect: rectRef.current }
    const move = (moveEvent: PointerEvent): void => {
      const dx = moveEvent.clientX - start.x
      const dy = moveEvent.clientY - start.y
      const view = viewportSize()
      let width = start.rect.width + (edge.includes('e') ? dx : edge.includes('w') ? -dx : 0)
      let height = start.rect.height + (edge.includes('s') ? dy : edge.includes('n') ? -dy : 0)
      width = clampTo(width, VIEW_MIN_WIDTH, view.width - 16)
      height = clampTo(height, VIEW_MIN_HEIGHT, view.height - 16)
      const left = edge.includes('w') ? start.rect.left + start.rect.width - width : start.rect.left
      const top = edge.includes('n') ? start.rect.top + start.rect.height - height : start.rect.top
      setRect({
        left: clampTo(left, 8, view.width - width - 8),
        top: clampTo(top, 8, view.height - height - 8),
        width,
        height,
      })
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const settled = rectRef.current
      board.setViewerPrefs({ width: settled.width, height: settled.height })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }, [board])

  const beginListResize = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = listWidthRef.current
    const move = (moveEvent: PointerEvent): void => {
      const next = clampTo(startWidth + (moveEvent.clientX - startX), VIEW_LIST_MIN, VIEW_LIST_MAX)
      listWidthRef.current = next
      setListWidth(next)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      board.setViewerPrefs({ listWidth: listWidthRef.current })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }, [board])

  useEffect(() => { modalRef.current?.focus() }, [])

  const mediaUrl = meta.absolutePath === undefined ? undefined : localImageUrl(meta.absolutePath)
  const code = page.lines.join('\n')
  const diffNote = diff.loading
    ? t('filePreviewLoading')
    : diff.failed
      ? t('filePreviewDiffFailed')
      : diff.complete
        ? t('filePreviewNoDiff')
        : t('filePreviewUnknownWindow')
  const listed = changes === undefined ? [] : changes.files
  const self = listed.find(file => samePath(file.path, activePath))
  // A binary or oversized file has no line comparison: say that rather than
  // reporting that the turn recorded no change.
  const unrenderable = self?.binary === true || self?.oversized === true
  const renderTab = kind === 'text'

  return (
    <div className="db-modal-mask" onMouseDown={onClose}>
      <div
        ref={modalRef}
        className="db-modal db-view"
        role="dialog"
        aria-modal="true"
        aria-label={fileBaseName(activePath)}
        tabIndex={-1}
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        onMouseDown={event => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            if (findOpen) closeFind(true)
            else onClose()
            return
          }
          if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'f') {
            event.preventDefault()
            openFind()
          }
        }}
      >
        <header className="db-modal-head">
          <span className="db-modal-icon is-file" aria-hidden>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
              <path d="M14 3v5h5" />
            </svg>
          </span>
          <span className="db-modal-titles">
            <strong title={activePath}>{fileBaseName(activePath)}</strong>
            <span title={activePath}>{meta.absolutePath ?? activePath}</span>
          </span>
          <span className="db-spacer" />
          {renderTab ? (
            <div className="db-view-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'diff'}
                className={`db-view-tab${tab === 'diff' ? ' is-active' : ''}`}
                onClick={() => setTab('diff')}
              >
                {diff.hunks.length > 0 ? t('filePreviewDiffN', { n: diff.hunks.length }) : t('filePreviewDiff')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'content'}
                className={`db-view-tab${tab === 'content' ? ' is-active' : ''}`}
                onClick={() => setTab('content')}
              >
                {t('filePreviewContent')}
              </button>
            </div>
          ) : null}
          {kind === 'text' ? (
            <button
              type="button"
              className="db-view-open"
              title={t('openMenuOpenWith')}
              aria-label={t('openMenuOpenWith')}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                onMenu(activePath, { x: rect.right - 248, y: rect.bottom + 4 })
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 4h5v5" />
                <path d="M20 4l-7 7" />
                <path d="M19 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
              </svg>
              <span aria-hidden>▾</span>
            </button>
          ) : null}
          <button type="button" className="db-modal-close" aria-label={t('filePreviewClose')} onClick={onClose}>×</button>
        </header>

        {findOpen ? (
          <div className="db-view-find" role="search">
            <input
              ref={findInput}
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder={t('viewFindPlaceholder')}
              aria-label={t('viewFindPlaceholder')}
              value={findQuery}
              onChange={event => changeFindQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  closeFind(true)
                  return
                }
                if (event.key === 'Enter') {
                  event.preventDefault()
                  event.stopPropagation()
                  stepFind(event.shiftKey ? -1 : 1)
                  return
                }
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
                  event.preventDefault()
                  findInput.current?.select()
                }
              }}
            />
            <span className="db-view-find-count" aria-live="polite">
              {findQuery.length === 0 ? '' : findTotal === 0 ? t('viewFindNone') : `${findAt + 1}/${findTotal}`}
            </span>
            <button
              type="button"
              className="db-view-find-btn"
              title={t('viewFindPrev')}
              aria-label={t('viewFindPrev')}
              disabled={findTotal === 0}
              onClick={() => stepFind(-1)}
            >↑</button>
            <button
              type="button"
              className="db-view-find-btn"
              title={t('viewFindNext')}
              aria-label={t('viewFindNext')}
              disabled={findTotal === 0}
              onClick={() => stepFind(1)}
            >↓</button>
            <button
              type="button"
              className="db-view-find-btn"
              title={t('viewFindClose')}
              aria-label={t('viewFindClose')}
              onClick={() => closeFind(true)}
            >×</button>
          </div>
        ) : null}

        <div className="db-view-main">
          {listed.length > 0 ? (
            <aside className="db-view-files" style={{ width: listWidth }} aria-label={t('filePreviewListTitle', { n: changes?.total ?? listed.length })}>
              <div className="db-view-files-head">{t('filePreviewListTitle', { n: changes?.total ?? listed.length })}</div>
              <div className="db-view-files-list">
                {listed.map(file => (
                  <button
                    key={file.path}
                    type="button"
                    className={`db-view-file${samePath(file.path, activePath) ? ' is-active' : ''}`}
                    title={file.display}
                    onClick={() => pickFile(file.path)}
                  >
                    <span className="db-view-file-name">{fileBaseName(file.path)}</span>
                    <span className="db-view-file-path">{file.display}</span>
                    <span className="db-view-file-counts">
                      <span className="is-add">{`+${file.added}`}</span>
                      <span className="is-del">{`−${file.deleted}`}</span>
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          ) : null}
          {listed.length > 0 ? (
            <div
              className="db-view-list-grip"
              role="separator"
              aria-orientation="vertical"
              onPointerDown={beginListResize}
              onMouseDown={event => event.stopPropagation()}
            />
          ) : null}

          <div className="db-view-body" ref={bodyRef}>
            {meta.error !== undefined ? (
              <div className="db-view-note">
                <strong>{t('filePreviewFailed', { message: meta.error })}</strong>
                <span className="db-view-hint">{t('filePreviewTried', { paths: filePathCandidates(activePath, board.sessionCwd(sessionId)).join(' · ') })}</span>
                {board.sessionCwd(sessionId) === undefined
                  ? null
                  : <span className="db-view-hint">{t('filePreviewWorkspace', { cwd: board.sessionCwd(sessionId) as string })}</span>}
              </div>
            ) : kind === 'image' ? (
              mediaUrl === undefined
                ? <div className="db-view-note">{t('filePreviewLoading')}</div>
                : <img className="db-view-media" src={mediaUrl} alt={activePath} />
            ) : kind === 'video' ? (
              mediaUrl === undefined
                ? <div className="db-view-note">{t('filePreviewLoading')}</div>
                : <video className="db-view-media" src={mediaUrl} controls preload="metadata" />
            ) : tab === 'diff' ? (
              diff.hunks.length === 0 ? (
                <div className="db-view-note">
                  <strong>{unrenderable ? t('filePreviewBinary') : diffNote}</strong>
                  {unrenderable ? null : <span className="db-view-hint">{t('filePreviewDiffHint')}</span>}
                </div>
              ) : (
                <div className="db-diff" role="region" aria-label={t('filePreviewDiff')}>
                  {diff.hunks.map((hunk, hunkIndex) => (
                    <div className="db-diff-hunk" key={`${hunk.path}-${hunkIndex}`}>
                      <div className="db-diff-head">
                        <span title={hunk.path}>{hunk.path}</span>
                        {diff.hunks.length > 1 ? <span>{`${hunkIndex + 1}/${diff.hunks.length}`}</span> : null}
                      </div>
                      <div className="db-diff-rows">
                        {hunk.rows.map((row, index) => (
                          <div
                            className={`db-diff-row is-${row.kind}`}
                            key={index}
                            data-diff-row={row.kind === 'same' ? undefined : row.kind}
                          >
                            <span className="db-diff-mark" aria-hidden>{row.kind === 'add' ? '+' : row.kind === 'del' ? '−' : ' '}</span>
                            <span className="db-diff-text">{row.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : page.loading ? (
              <div className="db-view-note">{t('filePreviewLoading')}</div>
            ) : page.error !== undefined ? (
              <div className="db-view-note">{t('filePreviewFailed', { message: page.error })}</div>
            ) : page.lines.length === 0 ? (
              <div className="db-view-note">{t('filePreviewBinary')}</div>
            ) : CodeBlock !== null ? (
              <CodeBlock
                code={code}
                lang={languageForPath?.(activePath)}
                lineNumbers
                copyLabel={t('mdCopy')}
                copiedLabel={t('mdCopied')}
                showHeader={false}
              />
            ) : (
              <pre className="db-code db-view-code">{code}</pre>
            )}
          </div>
        </div>

        <footer className="db-modal-foot">
          <span>{t('filePreviewLines', { n: page.lines.length })}</span>
          {jumpTarget === undefined ? null : <span>:{jumpTarget}</span>}
          {self === undefined ? null : (
            <span className="db-changes-tally">
              <span className="is-add">{`+${self.added}`}</span>
              <span className="is-del">{`−${self.deleted}`}</span>
            </span>
          )}
          <span className="db-spacer" />
          {renderTab && tab === 'content' && jumps.length > 0 ? (
            <span className="db-view-nav" role="group" aria-label={t('filePreviewChangeNav')}>
              <button
                type="button"
                className="db-view-find-btn"
                title={t('filePreviewChangePrev')}
                aria-label={t('filePreviewChangePrev')}
                onClick={() => stepChange(-1)}
              >↑</button>
              <span className="db-view-nav-count">{`${Math.min(changeAt + 1, jumps.length)}/${jumps.length}`}</span>
              <button
                type="button"
                className="db-view-find-btn"
                title={t('filePreviewChangeNext')}
                aria-label={t('filePreviewChangeNext')}
                onClick={() => stepChange(1)}
              >↓</button>
            </span>
          ) : null}
          {renderTab && tab === 'content' && !page.eof && page.pages < FILE_MAX_PAGES ? (
            <button type="button" className="db-btn" disabled={page.loading} onClick={loadMore}>{t('filePreviewMore')}</button>
          ) : null}
          <button type="button" className="db-btn" onClick={onClose}>{t('close')}</button>
        </footer>

        {VIEW_EDGES.map(edge => (
          <div
            key={edge}
            className={`db-view-resize is-${edge}`}
            onPointerDown={event => beginResize(event, edge)}
            onMouseDown={event => event.stopPropagation()}
            aria-hidden
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Pulse the border of the element the panel just scrolled to.
 *
 * A smooth scroll can stop on a card that looks exactly like the ones around
 * it, so the destination marks itself: three pulses, then it returns to the
 * border its own status paints. The mark paints as an outline rather than a
 * border, so a running or waiting turn keeps the colour that state owns.
 * @param node - card, turn, or queue strip the panel scrolled to.
 * @returns cleanup that drops the mark and its fallback timer.
 */
function flashFocus(node: HTMLElement): () => void {
  const mark = 'is-focus-flash'
  const clear = (): void => { node.classList.remove(mark) }
  clear()
  // Reading layout restarts the animation when the same node is focused again.
  void node.offsetWidth
  node.classList.add(mark)
  // A run with no animation support (jsdom, reduced motion) never ends it.
  const timer = window.setTimeout(() => { clear() }, FOCUS_FLASH_MS)
  const done = (): void => {
    window.clearTimeout(timer)
    clear()
  }
  node.addEventListener('animationend', done, { once: true })
  return () => {
    node.removeEventListener('animationend', done)
    window.clearTimeout(timer)
    clear()
  }
}

/**
 * What the feed lends a card so the user can drag it into a new slot.
 *
 * The grip arms the card: a card that is always draggable would fight text
 * selection inside its answer, and dragging the whole card instead of the head
 * is a gesture users make by accident when they try to select a sentence.
 */
interface CardDrag {
  /** Whether this card is the one in flight. */
  dragging: boolean
  /** Starts a drag from the card's grip, which is the only drag source. */
  onDragStart: (event: React.DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  onDragOver: (event: React.DragEvent<HTMLElement>) => void
  onDrop: (event: React.DragEvent<HTMLElement>) => void
}

function ThreadCard(props: {
  thread: Thread
  sessions: SessionList
  board: Board
  t: Locale
  models: ModelChoice[] | null
  modelDefault: ModelSelectionValue | null
  permissions: PermissionChoice[] | null
  permissionDefault: string
  /** Agent preset roster, used to name the preset the card's Session runs. */
  agents: AgentChoice[] | null
  /** Context percentage above which the fork bubble recommends a handoff instead. */
  suggestNewAbove: number
  /** Drag wiring when the feed lets the user reorder cards. */
  drag?: CardDrag
  /** Card the user just acted on; only that one scrolls and keeps its answers open. */
  focus: FocusTarget | null
  /** Zone-wide fold signal; a value this card has not seen folds its answers. */
  replyFold: number
  /** Whether the zone-wide control last asked every reply to close. */
  repliesFolded: boolean
  /** Open one file the card's answer names, in the panel's own viewer. */
  onPreviewFile: (thread: Thread, turn: Turn, path: string, line?: number, changes?: TurnChanges) => void
  onFileMenu: (thread: Thread, turn: Turn, path: string, line: number | undefined, changes: TurnChanges | undefined, point: { x: number; y: number }) => void
  onOpenLink: (href: string) => void
  onSelectWorkspace: (workspaceId: string) => void
  /** Load this card's setup and Session brief into the composer. */
  onReuse: (thread: Thread) => void
  /** Send one quoted excerpt to the panel composer, when this card's box is closed. */
  onQuote: (text: string) => void
}) {
  const { thread, sessions, board, t, models, modelDefault, permissions, permissionDefault, agents, suggestNewAbove, focus, replyFold, repliesFolded, drag, onPreviewFile, onFileMenu, onOpenLink, onSelectWorkspace, onReuse, onQuote } = props
  const session = thread.sessionId ? sessions.byId[thread.sessionId] : undefined
  // The Agent preset is fixed when the Session starts, so the card states it
  // rather than offering a control. The Session's own record wins; the thread's
  // copies it for a card whose Session list entry has not arrived yet.
  const agentPresetId = (thread.sessionId ? agentPresetOf(sessions, thread.sessionId) : null) ?? thread.agentPreset
  const agentPresetName = agentPresetId === undefined
    ? ''
    : presetName(t, 'agent', agentPresetId, agents?.find(item => item.id === agentPresetId)?.name)
  const replyCurrent = effectiveSelectionOf(sessions, thread.sessionId, modelDefault)
  const replyPermissionCurrent = permissionOf(sessions, thread.sessionId)
  // Only the thread that owns its Session's request renders answer controls; a
  // finished card in the same workspace must not offer them.
  const pending = board.pendingFor(thread)
  const elsewhere = board.pendingElsewhere(thread)
  const elsewhereOwner = elsewhere ? board.ownerOf(thread.sessionId) : undefined
  const replyDraftKey = `reply:${thread.id}`
  // The panel unmounts when the user opens a Session, so an unsent reply lives
  // on the board: text, attachments (pasted screenshots included), and whether
  // the box was left open.
  const savedReply = board.draftOf(replyDraftKey)
  const draft = useAttachmentDraft(board, t, savedReply?.attachments)
  const [replying, setReplying] = useState(savedReply?.open === true)
  const [replyText, setReplyText] = useState(savedReply?.text ?? '')
  // The card outlives its reply box, so the seed is read when the box mounts,
  // not once per card: a text captured at mount would come back after it was
  // sent, because closing the box only unmounts the editor.
  const replySeed = composeQuoted(savedReply?.quotes ?? [], savedReply?.text ?? '')
  const [replySending, setReplySending] = useState(false)
  // The card's own copy of what it just picked. It names the pick while the
  // write is in flight, so the pill does not flip back to the projection for a
  // frame; a refused write drops it and the pill reads the Session again.
  const [setupPick, setSetupPick] = useState<{ model?: string; effort?: string; permission?: string }>({})
  // A Session-setting write is in flight. The retry waits for it, so the retry
  // and the pick it follows cannot cross: the write lands on the Host first.
  const [setupWriting, setSetupWriting] = useState(false)

  /**
   * Write one setting to this card's Session as soon as it is picked.
   *
   * A card has no send that could carry the pick, so the change lands on the
   * Session itself; the next turn and any retry then run it.
   * @param change - the model, effort, or permission the user picked.
   */
  const applySetup = (change: { model?: string; effort?: string; permission?: string }): void => {
    const sessionId = thread.sessionId
    if (sessionId === undefined) return
    setSetupPick(current => ({ ...current, ...change }))
    setSetupWriting(true)
    void board.setSessionControls(sessionId, change)
      .catch(() => false)
      .then((ok) => {
        setSetupWriting(false)
        if (!ok) setSetupPick({})
      })
  }
  // The card outlives the panel: the board remembers whether all turns were
  // shown, so returning from a Session does not collapse the card again.
  const [allTurns, setAllTurns] = useState(() => board.allTurnsOf(thread) ?? false)
  useEffect(() => {
    board.setAllTurns(thread, allTurns)
  }, [board, thread, allTurns])
  const [filing, setFiling] = useState(false)
  const [forkAsk, setForkAsk] = useState(false)
  const forkTrigger = useRef<HTMLButtonElement | null>(null)
  /** The card owns the quote gesture: its text is outside the conversation transcript. */
  const cardRef = useRef<HTMLElement | null>(null)
  const replyInput = useRef<BoardInputHandle | null>(null)
  /** Sink the open question box lends the card; see `quoteFromCard`. */
  const answerQuote = useRef<((text: string) => boolean) | null>(null)
  const focused = focus !== null && focus.threadId === thread.id
  // Bring the thing the user just acted on into view: the new turn of the card,
  // its queue row when the card is already working, or the whole card when the
  // target is not on screen yet. The pulse names the destination, because a
  // smooth scroll alone leaves the eye hunting among identical cards.
  useEffect(() => {
    if (!focused) return
    const card = cardRef.current
    if (card === null) return
    const turn = focus.queue === true || focus.turnId === undefined
      ? null
      : card.querySelector<HTMLElement>(`[data-turn-id="${focus.turnId}"]`)
    const target = focus.queue === true ? card.querySelector<HTMLElement>('[data-db-queue]') : turn
    const node = target ?? card
    if (typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: target === null ? 'nearest' : 'center', behavior: 'smooth' })
    }
    return flashFocus(node)
  }, [focused, focus])
  // Every other card folds its answers: the new dispatch is what the panel is
  // about now, and a page of open replies buries it. The zone-wide control has
  // its own signal, newer than a dispatch once the user presses it.
  const focusFold = focus === null || focused ? 0 : focus.nonce
  const foldAnswers = Math.max(focusFold, replyFold)
  // A card being dragged folds its older turns away: the drag is about moving
  // the card, and a tall card under the pointer only hides the drop targets.
  const dragged = drag?.dragging === true
  useEffect(() => {
    if (dragged) setAllTurns(false)
  }, [dragged])
  /** What the newest of those two signals asked for. */
  const foldOpen = focusFold < replyFold && repliesFolded === false
  useEffect(() => {
    if (replyText.trim().length === 0 && draft.attachments.length === 0 && !replying) {
      board.clearDraft(replyDraftKey)
      return
    }
    board.saveDraft(replyDraftKey, {
      text: replyText,
      attachments: draft.attachments,
      open: replying,
    })
  }, [board, replyDraftKey, replyText, draft.attachments, replying])
  const context = contextOf(session)
  // Queued turns wait in their own strip; only turns that left the queue are
  // cards. A card whose every turn is still queued (the first dispatch before
  // the Host picked it up) keeps those turns on the card.
  const queued = queuedTurns(thread)
  const turns = startedTurns(thread)
  const turn = turns[turns.length - 1]
  const status = threadStatus(thread)
  const active = hasActiveTurn(thread)
  const live = liveTurn(thread)
  const waiting = live ?? turn
  // A reply sent while the card is working becomes the next queued turn of the
  // same Session, so the box no longer has to wait for the current one.
  const canReply = Boolean(thread.sessionId) && pending === undefined
  /** A fork copies the history the card's Session already holds. */
  const forkOverBudget = context !== null && context.percent >= suggestNewAbove
  const liveSessionTitle = realSessionTitle(session)
  const sessionTitle = liveSessionTitle ?? thread.sessionTitle
  // The Session titles itself from its first prompt (a deterministic fallback,
  // then a model title) and titles again on rename, so the Session's own title
  // leads the card and the ask that opened it stays visible underneath.
  const title = sessionTitle ?? thread.title
  const ask = sessionTitle !== undefined && sessionTitle !== thread.title ? thread.title : undefined
  // An open reply box is where an annotation aimed at this card goes; closing
  // the box unregisters it, which is what makes a stale target selectable again.
  const replyFiles = useRef<(files: ArrayLike<File>) => void>(() => undefined)
  replyFiles.current = draft.addFiles
  useEffect(() => {
    const browser = currentRuntime?.browser
    if (!browser || !replying) return
    return browser.registerTarget({
      key: `reply:${thread.id}`,
      label: t('browserReplyTarget', { title }),
      input: replyInput,
      addFiles: files => replyFiles.current(files),
    })
  }, [replying, t, thread.id, title])
  const earlier = Math.max(0, turns.length - 1)
  // The latest turn is what the card shows, and a live one always comes first:
  // a reply queued behind a running turn must never push that turn down. When
  // the latest turn is closed but an earlier one is still live (a withdrawal
  // that has not settled yet), the live turn joins it.
  const shownTurns = new Set<Turn>()
  if (turn) shownTurns.add(turn)
  if (turn && !turnLive(turn)) {
    for (const candidate of turns) if (turnLive(candidate)) shownTurns.add(candidate)
  }
  const visible = allTurns
    ? orderTurns(turns)
    : orderTurns(turns.filter(candidate => shownTurns.has(candidate)))

  // The rail mirrors the card's turns in its left gutter, newest first like the
  // turns themselves. Its quick toggle is the footer's text button made
  // reachable: a card taller than the viewport no longer has to be scrolled to
  // its end to be folded.
  const railTurns = orderTurns(turns)
  const showRail = turns.length >= 2
  const [activeTurnId, setActiveTurnId] = useState<string | null>(() => railTurns[0]?.id ?? null)
  const [jump, setJump] = useState<{ id: string; nonce: number } | null>(null)
  const appliedJump = useRef<{ id: string; nonce: number } | null>(null)

  /** Show one turn from the rail: a folded card opens first, then scrolls. */
  const jumpToTurn = (turnId: string): void => {
    if (!visible.some(candidate => candidate.id === turnId)) setAllTurns(true)
    setJump(current => ({ id: turnId, nonce: (current?.nonce ?? 0) + 1 }))
  }

  // A click can ask for a turn a folded card renders only after the expansion
  // commits, so the scroll waits for the node instead of guessing a position.
  useEffect(() => {
    if (jump === null || appliedJump.current === jump) return
    const node = cardRef.current?.querySelector<HTMLElement>(`[data-turn-id="${jump.id}"]`)
    if (node === null || node === undefined) return
    appliedJump.current = jump
    node.scrollIntoView({ block: 'center', behavior: preferredScrollBehavior() })
    return flashFocus(node)
  }, [jump, visible.length])

  // The mark under the reading line is the active one. This is a visual cue
  // only: every mark is a button, and a click decides what happens.
  useEffect(() => {
    if (!showRail) return undefined
    const card = cardRef.current
    const feed = card?.closest<HTMLElement>('.db-feed')
    if (card === null || card === undefined || feed === null || feed === undefined) return undefined
    let frame = 0
    const read = (): void => {
      frame = 0
      const box = feed.getBoundingClientRect()
      if (box.height <= 0) return
      // A card scrolled out of the feed cannot own the reading line; skipping
      // it keeps the scroll handler off every turn of a long board.
      const cardBox = card.getBoundingClientRect()
      if (cardBox.bottom < box.top || cardBox.top > box.bottom) return
      const extents = [...card.querySelectorAll<HTMLElement>('[data-turn-id]')].map(node => ({
        id: node.dataset.turnId ?? '',
        bottom: node.getBoundingClientRect().bottom - box.top,
      }))
      // The same reading line the Session view uses: near the top of the
      // scrollport, so the mark names the turn being read, not one guessed
      // from a proportion of a tall card.
      setActiveTurnId(pickActiveTurn(extents, Math.min(96, box.height * 0.2)))
    }
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(read)
    }
    read()
    feed.addEventListener('scroll', schedule, { passive: true })
    return () => {
      feed.removeEventListener('scroll', schedule)
      if (frame !== 0) window.cancelAnimationFrame(frame)
    }
  }, [showRail, visible.length])

  // Folding from inside a tall card shrinks it under the reader; if the head
  // ended up above the feed's edge, bring it back into view. Dragging folds
  // cards too, and a drag must not scroll.
  const shownAllTurns = useRef(allTurns)
  useEffect(() => {
    if (shownAllTurns.current === allTurns) return
    shownAllTurns.current = allTurns
    if (allTurns || dragged) return
    const card = cardRef.current
    const feed = card?.closest<HTMLElement>('.db-feed')
    if (card === null || card === undefined || feed === null || feed === undefined) return
    const frame = window.requestAnimationFrame(() => {
      const cardBox = card.getBoundingClientRect()
      const feedBox = feed.getBoundingClientRect()
      if (cardBox.top >= feedBox.top || cardBox.bottom <= feedBox.top) return
      card.scrollIntoView({ block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [allTurns, dragged])

  // The reply box names the Session's own model; load its fold when the list
  // summary has not carried it yet, so the control does not fall back to the
  // deployment default for a Session that chose another route.
  useEffect(() => {
    if (replying) board.ensureProjections(thread.sessionId)
  }, [board, replying, thread.sessionId])

  // The card's setup capsule is always on screen, so the fold is asked for on
  // mount rather than when a box opens: it names the model and permission the
  // Session really runs, and picking a row must not start from a guess.
  useEffect(() => {
    board.ensureProjections(thread.sessionId)
  }, [board, thread.sessionId])

  // A finished Session's list row may not carry its projections until asked, and
  // the head shows the context meter for every card.
  useEffect(() => {
    board.ensureContext(thread.sessionId)
  }, [board, thread.sessionId])

  // Follow the Session's own title once it exists (and again after a rename), so
  // the ledger, the search index, and the card head keep the same name.
  useEffect(() => {
    if (liveSessionTitle === undefined || thread.sessionTitle === liveSessionTitle) return
    board.adoptSessionTitle(thread, liveSessionTitle)
  }, [board, thread, liveSessionTitle])

  /**
   * Point a typed `/model` or `/permission` at the card's pills.
   *
   * The reply box answers commands, but these two settings belong to the Session
   * and now live in the card's own controls; running the command here would
   * rewrite the Session from a box the user is about to send from.
   */
  const openReplyPicker = (kind: 'model' | 'permission'): void => {
    const available = kind === 'model' ? (models?.length ?? 0) > 0 : (permissions?.length ?? 0) > 0
    if (!available) {
      board.notify(t(kind === 'model' ? 'modelUnavailable' : 'permissionUnavailable'))
      return
    }
    board.notify(t('cardSetupMoved'))
  }

  // A reply is a prompt, so it answers the same `@` and `/` tokens the composer
  // does; the card's own Session is what a command runs against.
  const replyTriggers = useTriggers({
    t,
    board,
    input: replyInput,
    workspaceId: thread.workspaceId,
    commandSessionId: thread.sessionId ?? '',
    commandReady: thread.sessionId !== undefined && thread.workspaceId.length > 0,
    resolveCommandSession: async () => thread.sessionId ?? null,
    attachments: draft.attachments,
    openModel: () => openReplyPicker('model'),
    openPermission: () => openReplyPicker('permission'),
    pickFile: () => draft.pick(),
    clear: () => {
      setReplyText('')
      replyInput.current?.setText('')
      draft.clear()
    },
  })

  const replyBody = replyText
  const sendReply = async (): Promise<void> => {
    if (replySending || (replyBody.length === 0 && draft.attachments.length === 0)) return
    const text = replyBody
    // A command line runs here rather than travelling as the turn's prompt.
    if (await replyTriggers.runCommandLine(text)) return
    const attachments = draft.attachments
    setReplySending(true)
    setReplyText('')
    replyInput.current?.setText('')
    draft.clear()
    try {
      await board.reply(thread, text, attachments)
      setReplying(false)
      board.clearDraft(replyDraftKey)
    } catch (error: any) {
      // The turn never started, so the draft comes back for another try.
      setReplyText(text)
      replyInput.current?.setText(text)
      draft.restore(attachments)
      board.notify(errorMessage(error))
    } finally {
      setReplySending(false)
    }
  }

  const fileable = board.canFile(thread)
  const fileAway = (): void => {
    if (filing) return
    if (!fileable) {
      board.notify(t('fileBlocked'))
      return
    }
    setFiling(true)
    // Let the card play its hide animation before the feed drops it.
    window.setTimeout(() => board.file(thread), 200)
  }

  /**
   * Route one selection to the box that is open.
   *
   * A card with its reply box open keeps the quote there, beside the draft it
   * belongs to; every other card hands it to the panel composer, which is where
   * a dispatch from this text would start.
   * @param text - selected card text.
   */
  const quoteFromCard = (text: string): void => {
    // The box that is open owns the quote: a pending question first (it is
    // modal in practice), then this card's reply box, then the composer.
    if (answerQuote.current !== null && answerQuote.current(text)) return
    if (replying) {
      replyInput.current?.insertQuote(text)
      replyInput.current?.focus()
      return
    }
    onQuote(text)
  }

  return (
    <article
      className={`db-card${filing ? ' is-filing' : ''}${drag?.dragging === true ? ' is-dragging' : ''}`}
      data-status={status}
      data-thread-id={thread.id}
      ref={cardRef}
      onDragOver={drag?.onDragOver}
      onDrop={drag?.onDrop}
    >
      <QuoteSelection rootRef={cardRef} t={t} onQuote={quoteFromCard} />
      <div className="db-card-head">
        {drag === undefined ? null : (
          <button
            type="button"
            className="db-drag-handle"
            draggable
            title={t('feedOrderHint')}
            aria-label={t('feedOrderHint')}
            onDragStart={drag.onDragStart}
            onDragEnd={drag.onDragEnd}
          >
            <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden>
              <circle cx="2.5" cy="2.5" r="1.3" /><circle cx="7.5" cy="2.5" r="1.3" />
              <circle cx="2.5" cy="7" r="1.3" /><circle cx="7.5" cy="7" r="1.3" />
              <circle cx="2.5" cy="11.5" r="1.3" /><circle cx="7.5" cy="11.5" r="1.3" />
            </svg>
          </button>
        )}
        <button className="db-badge is-workspace" title={thread.workspaceTitle} onClick={() => onSelectWorkspace(thread.workspaceId)}>
          {thread.workspaceTitle}
        </button>
        <span className="db-card-titles">
          <span className="db-card-title-row">
            {thread.sessionId ? (
              <button
                type="button"
                className="db-card-title is-link"
                title={t('openSession')}
                onClick={() => { if (thread.sessionId) board.openSessionFromBoard(thread.sessionId) }}
              >
                {title}
              </button>
            ) : (
              <span className="db-card-title" title={title}>{title}</span>
            )}
            {agentPresetName === '' ? null : (
              <span className="db-agent-tag" title={t('agentTagHint', { name: agentPresetName })}>{agentPresetName}</span>
            )}
          </span>
          {ask === undefined ? null : <span className="db-card-ask" title={ask}>{ask}</span>}
        </span>
        <span className="db-spacer" />
        {thread.sessionId ? <JobBadge sessionId={thread.sessionId} board={board} t={t} /> : null}
        {/* Always shown: an unknown percentage reads "上下文 —" instead of
            leaving the head with a silent gap. */}
        {thread.sessionId ? <ContextMeter session={session} t={t} /> : null}
        <span className="db-status"><span className={`db-dot ${statusClass(status)}`} />{statusLabel(status, t)}</span>
        <span className="db-time">{relativeTime(thread.updatedAt, t)}</span>
        {!thread.filed ? (
          <button
            className={`db-file-btn${fileable ? '' : ' is-locked'}`}
            title={fileable ? t('fileAwayHint', { title: thread.workspaceTitle }) : t('fileBlocked')}
            aria-label={t('fileAway')}
            disabled={filing}
            onClick={fileAway}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="4" width="18" height="4" rx="1" />
              <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
              <path d="M10 13h4" />
            </svg>
            {t('fileAway')}
          </button>
        ) : null}
      </div>

      <div className="db-turns">
        {showRail ? (
          <aside className="db-turn-rail">
            <div className="db-turn-rail-inner">
              <button
                type="button"
                className="db-turn-rail-toggle"
                title={allTurns ? t('collapseTurns', { n: earlier }) : t('expandTurns', { n: turns.length })}
                aria-label={allTurns ? t('collapseTurns', { n: earlier }) : t('expandTurns', { n: turns.length })}
                aria-expanded={allTurns}
                onClick={() => setAllTurns(value => !value)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {allTurns
                    ? <path d="m7 15 5-5 5 5 M 7 20 l 5-5 5 5" />
                    : <path d="m7 9 5 5 5-5 M 7 4 l 5 5 5-5" />}
                </svg>
              </button>
              <nav className="db-turn-rail-marks" aria-label={t('turnRail')}>
                {railTurns.map((candidate) => {
                  const index = turns.indexOf(candidate) + 1
                  const classes = ['db-turn-mark']
                  if (!visible.some(item => item.id === candidate.id)) classes.push('is-hidden')
                  if (activeTurnId === candidate.id) classes.push('is-active')
                  if (turnLive(candidate)) classes.push('is-busy')
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      className={classes.join(' ')}
                      title={`${t('turnNo', { n: index })} · ${firstLine(candidate.task, 60)}`}
                      aria-label={t('turnRailJump', { n: index })}
                      aria-current={activeTurnId === candidate.id ? 'true' : undefined}
                      onClick={() => jumpToTurn(candidate.id)}
                    />
                  )
                })}
              </nav>
            </div>
          </aside>
        ) : null}
        {visible.map(candidate => (
          <TurnBlock
            key={candidate.id}
            thread={thread}
            turn={candidate}
            index={turns.indexOf(candidate) + 1}
            latest={candidate.id === turn?.id}
            pending={candidate.id === waiting?.id ? pending : undefined}
            elsewhere={candidate.id === waiting?.id ? elsewhere : false}
            elsewhereOwner={candidate.id === waiting?.id ? elsewhereOwner : undefined}
            board={board}
            t={t}
            fold={foldAnswers}
            foldOpen={foldOpen}
            dragged={dragged}
            reveal={jump !== null && jump.id === candidate.id ? jump.nonce : 0}
            onPreviewFile={(path, line, changes) => onPreviewFile(thread, candidate, path, line, changes)}
            onFileMenu={(path, line, changes, point) => onFileMenu(thread, candidate, path, line, changes, point)}
            onOpenLink={onOpenLink}
            quoteSink={answerQuote}
          />
        ))}
      </div>

      {queued.length > 0 ? (
        <div className="db-queue" data-db-queue>
          <div className="db-queue-head">
            <span className="db-queue-title">{t('queueTitle', { n: queued.length })}</span>
            <span className="db-queue-hint">{t('queueHint')}</span>
          </div>
          <ol className="db-queue-list">
            {queued.map((item, index) => (
              <li className="db-queue-row" key={item.id}>
                <span className="db-queue-no">{index + 1}</span>
                <span className="db-queue-text" title={item.task}>{firstLine(item.task, 120)}</span>
                {item.attachments && item.attachments.length > 0 ? (
                  <span className="db-queue-attach">{t('attachmentsLabel', { n: item.attachments.length })}</span>
                ) : null}
                {item.steering === true ? (
                  <span className="db-queue-steering">{t('steering')}</span>
                ) : live !== undefined ? (
                  <button
                    type="button"
                    className="db-queue-steer"
                    title={t('steerHint')}
                    onClick={() => void board.steerQueuedTurn(thread, item)}
                  >
                    {t('steerAction')}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="db-queue-cancel"
                  title={t('cancelQueued')}
                  aria-label={t('cancelQueued')}
                  onClick={() => board.cancelQueuedTurn(thread, item)}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {earlier > 0 ? (
        <button type="button" className="db-turns-toggle" onClick={() => setAllTurns(value => !value)}>
          {allTurns ? t('collapseTurns', { n: earlier }) : t('expandTurns', { n: turns.length })}
        </button>
      ) : null}
      {thread.turnsTrimmed !== undefined ? (
        <div className="db-turns-note">{t('turnsTrimmed', { n: thread.turnsTrimmed })}</div>
      ) : null}

      <div className="db-actions">
        {thread.sessionId ? (
          <button className="db-btn" onClick={() => { if (thread.sessionId) board.openSessionFromBoard(thread.sessionId) }}>
            {t('openSession')}
          </button>
        ) : null}
        {canReply ? <button className="db-btn" onClick={() => setReplying(value => !value)}>{t('continueFrom')}</button> : null}
        {status === 'failed' || status === 'stopped' ? (
          <button className="db-btn" disabled={setupWriting} onClick={() => board.retry(thread)}>{t('retry')}</button>
        ) : null}
        {thread.sessionId ? (
          <button className="db-btn" title={t('reuseSetupHint')} onClick={() => onReuse(thread)}>{t('reuseSetup')}</button>
        ) : null}
        {thread.sessionId ? (
          <span className="db-fork-wrap">
            <button
              ref={forkTrigger}
              className={`db-btn${forkAsk ? ' is-open' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={forkAsk}
              onClick={() => {
                // Without a portal there is nowhere to put the bubble; forking
                // straight away beats a button that opens nothing.
                if (runtimeCreatePortal === null) {
                  board.redispatch(thread, 'fork')
                  return
                }
                setForkAsk(value => !value)
              }}
            >
              {t('forkFrom')}
            </button>
            {forkAsk ? (
              <ForkConfirm
                t={t}
                anchor={forkTrigger}
                title={sessionTitle ?? title}
                percent={context?.percent ?? null}
                over={forkOverBudget}
                onCancel={() => {
                  setForkAsk(false)
                  forkTrigger.current?.focus()
                }}
                onFork={() => {
                  setForkAsk(false)
                  board.redispatch(thread, 'fork')
                }}
                onNew={() => {
                  setForkAsk(false)
                  void board.handoffNew(thread)
                }}
              />
            ) : null}
          </span>
        ) : null}
        {/* The Session's own settings sit on the card that owns it: a Session
            keeps its model and permission between turns, so changing them here
            is the same act as changing them before a dispatch. */}
        {thread.sessionId ? (
          <DispatchPickers
            t={t}
            models={models}
            permissions={permissions}
            model={setupPick.model ?? ''}
            effort={setupPick.effort ?? ''}
            permission={setupPick.permission ?? ''}
            current={replyCurrent}
            currentPermission={replyPermissionCurrent}
            permissionDefault={permissionDefault}
            onApply={applySetup}
            busy={setupWriting}
          />
        ) : null}
        {active ? (
          <>
            <span className="db-spacer" />
            <button className="db-stop-btn" title={t('stopTurnHint')} onClick={() => board.stop(thread)}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
              {t('stopTurn')}
            </button>
          </>
        ) : null}
      </div>

      {replying ? (
        <div className="db-reply" onDragOver={event => event.preventDefault()} onDrop={draft.onDrop}>
          {/* The box anchors its own candidate menu, which opens above it. */}
          <div className="db-reply-input">
            <BoardInput
              ref={replyInput}
              initialText={replySeed}
              placeholder={t('replyPlaceholder')}
              label={t('replyPlaceholder')}
              className="db-input db-ta"
              boxClassName="db-input-box"
              minHeight={62}
              find={findLabels(t)}
              onChange={(value, paragraph) => {
                setReplyText(value)
                replyTriggers.scan(paragraph)
              }}
              removeQuoteLabel={t('quoteRemove')}
              onSubmit={() => { void sendReply() }}
              onEnter={() => replyTriggers.handleEnter()}
              onKeyDown={event => { replyTriggers.handleKey(event) }}
              onFiles={files => draft.addFiles(files)}
              disabled={replySending}
            />
            {replyTriggers.menu}
          </div>
          <AttachmentTray items={draft.attachments} t={t} onRemove={draft.remove} />
          <div className="db-actions" style={{ marginTop: 0 }}>
            <AttachButton t={t} onPick={draft.pick} inputRef={draft.inputRef} onFiles={draft.addFiles} />
            <button className="db-btn is-primary" disabled={replySending || (replyBody.length === 0 && draft.attachments.length === 0)} onClick={sendReply}>{t('reply')}</button>
            <button className="db-btn" onClick={() => { setReplying(false); setReplyText(''); replyInput.current?.setText(''); draft.clear() }}>{t('close')}</button>
          </div>
        </div>
      ) : null}
    </article>
  )
}

/**
 * One task in the feed's small-card layout.
 *
 * The grid is for scanning, not for reading: it shows which workspace the task
 * belongs to, what it is about, and where it stands, and clicking it opens the
 * Session the way the card's title does. Everything else lives in the full card.
 */
function TaskTile(props: {
  thread: Thread
  t: Locale
  board: Board
  /** Whether this tile is the one being dragged. */
  dragging: boolean
  /** Point the card's own controls at this thread's workspace. */
  onSelectWorkspace: (workspaceId: string) => void
  onDragStart: (event: React.DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  onDragOver: (event: React.DragEvent<HTMLElement>) => void
  onDrop: (event: React.DragEvent<HTMLElement>) => void
}) {
  const { thread, t, board, dragging, onSelectWorkspace, onDragStart, onDragEnd, onDragOver, onDrop } = props
  const status = threadStatus(thread)
  const title = thread.sessionTitle ?? thread.title
  const open = (): void => {
    if (thread.sessionId === undefined) return
    board.openSessionFromBoard(thread.sessionId)
  }
  return (
    <article
      className={`db-tile${dragging ? ' is-dragging' : ''}`}
      data-status={status}
      data-thread-id={thread.id}
      draggable
      role="button"
      tabIndex={0}
      title={`${title}\n${t('openSession')}`}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={() => open()}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        open()
      }}
    >
      <span className="db-tile-head">
        <button
          type="button"
          className="db-badge is-workspace"
          title={thread.workspaceTitle}
          onClick={(event) => { event.stopPropagation(); onSelectWorkspace(thread.workspaceId) }}
        >
          {thread.workspaceTitle}
        </button>
        <span className="db-spacer" />
        <span className="db-status"><span className={`db-dot ${statusClass(status)}`} />{statusLabel(status, t)}</span>
      </span>
      <span className="db-tile-title">{title}</span>
    </article>
  )
}

/**
 * Re-render the calling component once per whole second while `active`.
 *
 * The timer is aligned to the wall clock's second boundary, so a clock reading
 * changes exactly once per second instead of stalling and then jumping several
 * seconds; only the component that uses the hook re-renders on a tick.
 * @param active - whether the caller shows a live clock right now.
 */
function useSecondTick(active: boolean): void {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    let timer = 0
    const schedule = (): void => {
      timer = window.setTimeout(() => {
        setTick(value => value + 1)
        schedule()
      }, 1000 - (Date.now() % 1000) + 5)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [active])
}

/**
 * Elapsed clock of the turn that is running.
 * @param props.turn - running turn whose clock is shown.
 * @param props.t - locale lookup.
 */
function RunningProgress(props: { turn: Turn; t: Locale }) {
  const { turn, t } = props
  const anchor = turnAnchor(turn)
  useSecondTick(true)
  return (
    <div className="db-progress">
      <span className="db-spinner" />
      <span>{t('runningHint')} · {elapsedText(anchor)}</span>
    </div>
  )
}

/** Clamp one process viewport height to the range a drag may set. */
function clampLiveHeight(height: number): number {
  return Math.min(MAX_LIVE_HEIGHT, Math.max(MIN_LIVE_HEIGHT, Math.round(height)))
}

/** Scroll behavior that honors the reader's reduced-motion choice. */
function preferredScrollBehavior(): ScrollBehavior {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  } catch {
    return 'auto'
  }
}

/** One section of an opened process row: an input, an output, or prose. */
function ProcessDetailBlock(props: { label?: string; text: string }) {
  const { label, text } = props
  return (
    <div className="db-live-detail-block">
      {label === undefined ? null : <div className="db-live-detail-label">{label}</div>}
      <pre className="db-live-detail-text">{text}</pre>
    </div>
  )
}

/** One file comparison of an opened file-mutation row. */
function ProcessDiffBlock(props: { diff: ProcessDiff; t: Locale }) {
  const { diff, t } = props
  const { rows, truncated } = buildDiffRows(diff)
  return (
    <div className="db-live-diff">
      <div className="db-diff-head">
        <span title={diff.path}>{diff.path}</span>
      </div>
      <div className="db-live-diff-rows">
        {rows.map((row, index) => (
          <div className={`db-diff-row is-${row.kind}`} key={index}>
            <span className="db-diff-mark" aria-hidden>{row.kind === 'add' ? '+' : row.kind === 'del' ? '−' : ' '}</span>
            <span className="db-diff-text">{row.text}</span>
          </div>
        ))}
      </div>
      {truncated ? <div className="db-live-detail-note">{t('processDetailTruncated')}</div> : null}
    </div>
  )
}

/**
 * Live process feed of a running turn.
 *
 * Shows the tool calls as they start and settle plus one line per prose step,
 * inside a fixed-height viewport, so a long turn does not grow the card while
 * the person waits. It follows the newest row only while the reader is at the
 * bottom; scrolling up keeps the rows still and offers a way back. A status line
 * under the rows always says what is happening now — a running call or the
 * model thinking — so the block exists from the first second of the turn. It is
 * dropped when the turn ends, because the answer replaces it.
 * @param props.rows - rows folded from the turn's events, oldest first.
 * @param props.rev - revision of the rows, used to scroll after an append.
 * @param props.activityAt - moment the newest event landed; the thinking clock starts here.
 * @param props.anchor - turn start, used before the turn produced any event.
 * @param props.waiting - the turn is parked on a request, so the status line says so.
 * @param props.thread - card owning the turn, used to read a row's body.
 * @param props.t - locale lookup.
 */
function LiveProcess(props: { rows: ProcessRow[]; rev: number; dropped: number; activityAt?: number; anchor: number; waiting: boolean; thread: Thread; board: Board; t: Locale }) {
  const { rows, rev, dropped, activityAt, anchor, waiting, thread, board, t } = props
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const pinnedRef = useRef(true)
  const hoverRef = useRef(false)
  const [atTop, setAtTop] = useState(true)
  const [atBottom, setAtBottom] = useState(true)
  const [openRows, setOpenRows] = useState<ReadonlySet<string>>(() => new Set())
  const [bodies, setBodies] = useState<ReadonlyMap<string, ProcessBody | null>>(() => new Map())
  const [loadingRows, setLoadingRows] = useState<ReadonlySet<string>>(() => new Set())
  const entryRefs = useRef(new Map<string, HTMLDivElement>())
  /** Keep one opened row visible without scrolling the card's feed. */
  const revealEntry = (id: string): void => {
    const entry = entryRefs.current.get(id)
    const body = bodyRef.current
    if (entry === undefined || body === null) return
    const entryBox = entry.getBoundingClientRect()
    const bodyBox = body.getBoundingClientRect()
    if (entryBox.top < bodyBox.top) body.scrollTop += entryBox.top - bodyBox.top
    else if (entryBox.bottom > bodyBox.bottom) body.scrollTop += entryBox.bottom - bodyBox.bottom
  }
  /** Open or close one row; its body is read from the log on first open. */
  const toggleRow = (row: ProcessRow): void => {
    const id = row.id
    if (openRows.has(id)) {
      setOpenRows((previous) => {
        const next = new Set(previous)
        next.delete(id)
        return next
      })
      return
    }
    // Reading a body is the reader's gesture: stop following new rows.
    pinnedRef.current = false
    setOpenRows((previous) => new Set(previous).add(id))
    if (bodies.has(id) || loadingRows.has(id)) {
      window.requestAnimationFrame(() => revealEntry(id))
      return
    }
    setLoadingRows((previous) => new Set(previous).add(id))
    void board.readProcessBody(thread, row).then((body) => {
      setBodies((previous) => {
        const next = new Map(previous)
        next.set(id, body)
        if (next.size > 8) {
          for (const key of next.keys()) {
            if (key === id) continue
            next.delete(key)
            break
          }
        }
        return next
      })
      setLoadingRows((previous) => {
        const next = new Set(previous)
        next.delete(id)
        return next
      })
      window.requestAnimationFrame(() => revealEntry(id))
    })
  }
  // The box height is the user's: a drag changes this turn's viewport now and
  // is saved, so the next process box opens at the same size.
  const [height, setHeight] = useState(() => board.liveHeight())
  const heightRef = useRef(height)
  heightRef.current = height
  const [resizing, setResizing] = useState(false)
  const dragRef = useRef<{ y: number; height: number } | null>(null)
  /** Re-read the viewport position after any scroll, whichever way it moved. */
  const syncScroll = (): void => {
    const body = bodyRef.current
    if (body === null) return
    const bottom = body.scrollHeight - body.scrollTop - body.clientHeight <= 6
    pinnedRef.current = bottom
    setAtBottom(bottom)
    setAtTop(body.scrollTop <= 2)
  }
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (body === null || !pinnedRef.current || hoverRef.current) return
    body.scrollTop = body.scrollHeight
    setAtTop(false)
    setAtBottom(true)
  }, [rev])
  /** Follow the newest row again, whatever the reader scrolled to before. */
  const jump = (): void => {
    pinnedRef.current = true
    setAtBottom(true)
    const body = bodyRef.current
    if (body !== null) body.scrollTo({ top: body.scrollHeight, behavior: 'auto' })
  }
  const scrollTop = (): void => {
    pinnedRef.current = false
    bodyRef.current?.scrollTo({ top: 0, behavior: preferredScrollBehavior() })
  }
  const page = (direction: 1 | -1): void => {
    const body = bodyRef.current
    if (body === null) return
    pinnedRef.current = false
    body.scrollBy({ top: direction * Math.max(38, body.clientHeight - 19), behavior: preferredScrollBehavior() })
  }
  const beginResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    event.preventDefault()
    dragRef.current = { y: event.clientY, height: heightRef.current }
    setResizing(true)
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* jsdom has no capture */ }
    document.body.style.cursor = 'ns-resize'
    document.body.style.userSelect = 'none'
  }
  const moveResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current
    if (drag === null) return
    const next = clampLiveHeight(drag.height + (event.clientY - drag.y))
    if (next === heightRef.current) return
    heightRef.current = next
    setHeight(next)
  }
  const endResize = (): void => {
    if (dragRef.current === null) return
    dragRef.current = null
    setResizing(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    board.setLiveHeight(heightRef.current)
  }
  useEffect(() => () => {
    if (dragRef.current === null) return
    // The turn may end mid-drag; keep the size the user already dragged to.
    dragRef.current = null
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    board.setLiveHeight(heightRef.current)
  }, [board])
  return (
    <div className={`db-live${resizing ? ' is-resizing' : ''}`}>
      <div className="db-live-head">
        <span className="db-live-title">{t('liveTitle')}</span>
        {dropped > 0 ? <span className="db-live-hidden">{t('liveHidden', { n: dropped })}</span> : null}
      </div>
      {rows.length > 0 ? (
        <div className="db-live-scroll">
          <div
            className="db-live-body"
            style={{ height }}
            ref={bodyRef}
            onScroll={syncScroll}
            onMouseEnter={() => { hoverRef.current = true }}
            onMouseLeave={() => { hoverRef.current = false }}
          >
            {rows.map((row) => {
              const title = processRowTitle(row, t)
              const expandable = processRowExpandable(row)
              const open = openRows.has(row.id)
              const loading = loadingRows.has(row.id)
              const body = bodies.get(row.id)
              const RowIcon = processRowIcon(row)
              const duration = row.status === 'running' ? '' : toolDurationText(row.startedAt, row.endedAt)
              if (!expandable) {
                return (
                  <div className="db-live-row is-note" key={row.id}>
                    <span className="db-live-note" title={row.summary}>{row.summary}</span>
                  </div>
                )
              }
              return (
                <div
                  className="db-live-entry"
                  key={row.id}
                  ref={(node) => {
                    if (node === null) entryRefs.current.delete(row.id)
                    else entryRefs.current.set(row.id, node)
                  }}
                >
                  <button
                    type="button"
                    className={`db-live-row is-${row.status}${open ? ' is-open' : ''}`}
                    aria-expanded={open}
                    onClick={() => toggleRow(row)}
                  >
                    {RowIcon === undefined
                      ? <span className={`db-live-dot is-${row.status}`} aria-hidden />
                      : <span className={`db-live-icon is-${row.status}`} aria-hidden><RowIcon size={13} /></span>}
                    {title === '' ? null : <span className="db-live-name">{title}</span>}
                    <span className="db-live-summary" title={row.summary}>{row.summary}</span>
                    <span className="db-live-time">{duration}</span>
                    <svg className={`db-live-chevron${open ? ' is-open' : ''}`} width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  {open ? (
                    <div className="db-live-detail">
                      {loading ? <div className="db-live-detail-note">{t('processDetailLoading')}</div>
                        : body === null ? <div className="db-live-detail-note">{t('processDetailFailed')}</div>
                        : (
                          <>
                            {body.diffs === undefined && body.input !== undefined ? (
                              <ProcessDetailBlock
                                label={processInputLabel(row, t)}
                                text={body.input}
                              />
                            ) : null}
                            {body.diffs === undefined ? null : body.diffs.map((diff, index) => (
                              <ProcessDiffBlock key={`${diff.path}:${index}`} diff={diff} t={t} />
                            ))}
                            {body.output === undefined ? null : (
                              <ProcessDetailBlock label={t('processDetailOutput')} text={body.output} />
                            )}
                            {body.text === undefined ? null : <ProcessDetailBlock text={body.text} />}
                            {body.truncated === true ? <div className="db-live-detail-note">{t('processDetailTruncated')}</div> : null}
                          </>
                        )}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
          <div className="db-live-nav">
            <button
              type="button"
              className="db-live-navbtn"
              title={t('liveTop')}
              aria-label={t('liveTop')}
              disabled={atTop}
              onClick={scrollTop}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m17 11-5-5-5 5" />
                <path d="m17 18-5-5-5 5" />
              </svg>
            </button>
            <button
              type="button"
              className="db-live-navbtn"
              title={t('livePageUp')}
              aria-label={t('livePageUp')}
              disabled={atTop}
              onClick={() => page(-1)}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m18 15-6-6-6 6" />
              </svg>
            </button>
            <button
              type="button"
              className="db-live-navbtn"
              title={t('livePageDown')}
              aria-label={t('livePageDown')}
              disabled={atBottom}
              onClick={() => page(1)}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              className="db-live-navbtn"
              title={t('liveBottom')}
              aria-label={t('liveBottom')}
              disabled={atBottom}
              onClick={jump}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m7 6 5 5 5-5" />
                <path d="m7 13 5 5 5-5" />
              </svg>
            </button>
          </div>
        </div>
      ) : null}
      <LiveStatus rows={rows} activityAt={activityAt} anchor={anchor} waiting={waiting} t={t} />
      {rows.length > 0 ? (
        <div
          className="db-live-resize"
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('liveResize')}
          title={t('liveResize')}
          tabIndex={0}
          onPointerDown={beginResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const next = clampLiveHeight(heightRef.current + (event.key === 'ArrowDown' ? 19 : -19))
            heightRef.current = next
            setHeight(next)
            board.setLiveHeight(next)
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * What the running turn is doing right now, under the process rows.
 *
 * A tool in flight names itself with its elapsed time; otherwise the model is
 * generating, and the clock restarts from the newest event so a long silence is
 * visible instead of an apparently frozen card. A turn parked on a request
 * says it waits, with the time since its last event, instead of pretending to
 * think.
 * @param props.rows - folded rows of the turn.
 * @param props.activityAt - moment the newest event landed.
 * @param props.anchor - turn start, used before any event.
 * @param props.waiting - the turn is parked on a request the user must answer.
 * @param props.t - locale lookup.
 */
function LiveStatus(props: { rows: ProcessRow[]; activityAt?: number; anchor: number; waiting: boolean; t: Locale }) {
  const { rows, activityAt, anchor, waiting, t } = props
  useSecondTick(true)
  const running = rows.find(row => row.status === 'running')
  const since = running !== undefined ? running.startedAt : (activityAt ?? anchor)
  if (waiting) {
    return (
      <div className="db-live-now is-waiting">
        <span className="db-dot is-warn" />
        <span>{t('liveWaiting', { elapsed: elapsedText(since) })}</span>
      </div>
    )
  }
  return (
    <div className="db-live-now">
      <span className="db-spinner" />
      <span>{running !== undefined
        ? t('liveRunningTool', { name: running.name, elapsed: elapsedText(since) })
        : t('liveThinking', { elapsed: elapsedText(since) })}</span>
    </div>
  )
}

/**
 * One turn of a card: the user's ask above a dashed divider and the answer
 * below it. The latest turn is always shown; earlier ones appear when the card
 * is expanded, newest first.
 */
/**
 * The files one turn changed, in a fixed block.
 *
 * Every turn shows the same block whatever the count, so a card keeps its
 * height; the list scrolls inside it. A row opens the card's own viewer on that
 * turn's comparison.
 * @param props.turn - turn whose change list is drawn.
 * @param props.t - locale lookup.
 * @param props.onOpen - opens one listed file.
 */
/** What one "open with" menu acts on. */
interface OpenMenuTarget {
  sessionId: string
  path: string
  line?: number
  changes?: TurnChanges
  x: number
  y: number
}

/**
 * The "open with" menu for one file.
 *
 * Every row can be pinned: pinning stores that choice as the default for the
 * file's kind, which is the same rule the settings edit. Applications come from
 * the operating system's list for this file, so only installed handlers appear.
 * @param props.target - file and the viewport point the menu opens at.
 * @param props.t - locale lookup.
 * @param props.board - panel owner carrying the rules and the probe.
 * @param props.onPreview - opens the board's viewer.
 * @param props.onClose - dismisses the menu.
 */
function FileOpenMenu(props: {
  target: OpenMenuTarget
  t: Locale
  board: Board
  onPreview: () => void
  onClose: () => void
}) {
  const { target, t, board, onPreview, onClose } = props
  const [apps, setApps] = useState<readonly any[] | null>(null)
  const [desktop, setDesktop] = useState<boolean | null>(null)
  const kind = fileKindOf(target.path)
  const current = board.openChoice(target.path)
  const ref = useRef<HTMLDivElement | null>(null)
  const width = 248
  const height = 400
  const view = viewportSize()
  const left = Math.min(Math.max(8, target.x), Math.max(8, view.width - width - 8))
  const top = Math.min(Math.max(8, target.y), Math.max(8, view.height - Math.min(height, view.height - 16) - 8))

  useEffect(() => {
    let live = true
    void board.canOpenDesktop().then((answer) => { if (live) setDesktop(answer) })
    void board.applicationsFor(target.sessionId, target.path).then((list) => { if (live) setApps(list ?? []) })
    return () => { live = false }
  }, [board, target])

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      const node = event.target
      if (node instanceof Node && ref.current?.contains(node)) return
      onClose()
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const run = (choice: OpenerChoice): void => {
    onClose()
    if (choice.target === 'preview') {
      onPreview()
      return
    }
    void board.openExternally(target.sessionId, target.path, choice).then((outcome) => {
      if (outcome.kind === 'opened' || outcome.kind === 'revealed') {
        board.rememberOpenPath(target.sessionId, target.path)
        return
      }
      if (outcome.kind === 'fallback') {
        board.notify(t('openFallbackApp', { name: choice.appName ?? '' }))
        onPreview()
        return
      }
      if (outcome.kind === 'unsupported') {
        board.notify(t('openDesktopOnly'))
        onPreview()
        return
      }
      board.notify(t('openFailed', { message: outcome.message }))
    })
  }

  const pin = (choice: OpenerChoice): void => {
    board.setOpener(kind, choice)
    board.notify(t('openPinned', { kind: t(openKindLabelKey(kind)) }))
    onClose()
  }

  const matches = (choice: OpenerChoice): boolean => current.target === choice.target
    && (choice.target !== 'app' || current.appId === choice.appId)

  const row = (choice: OpenerChoice, label: string, canPin = true): React.ReactNode => (
    <div className="db-openmenu-line" key={`row-${choice.target}-${choice.appId ?? ''}`}>
      <button
        type="button"
        role="menuitem"
        className={`db-openmenu-row${matches(choice) ? ' is-current' : ''}`}
        onClick={() => run(choice)}
      >
        <span className="db-openmenu-label">{label}</span>
        {matches(choice) ? <span className="db-openmenu-tag">{t('openMenuCurrent')}</span> : null}
      </button>
      {canPin ? (
        <button
          type="button"
          className="db-openmenu-pin"
          title={t('openMenuPin')}
          aria-label={t('openMenuPin')}
          onClick={() => pin(choice)}
        >☆</button>
      ) : null}
    </div>
  )

  return ReactDOM.createPortal(
    <div className="db-openmenu" role="menu" ref={ref} style={{ left, top, width }} onMouseDown={event => event.stopPropagation()}>
      <div className="db-openmenu-head" title={target.path}>{fileBaseName(target.path)}</div>
      {row({ target: 'preview' }, t('openTargetPreview'))}
      <div className={desktop === false ? 'is-disabled' : ''}>
        {row({ target: 'default' }, t('openTargetDefault'), desktop !== false)}
        {row({ target: 'reveal' }, t('openTargetReveal'), desktop !== false)}
      </div>
      <div className="db-openmenu-sep" aria-hidden />
      <div className="db-openmenu-sub">{t('openMenuApps')}</div>
      <div className="db-openmenu-apps">
        {apps === null ? <div className="db-openmenu-note">{t('filePreviewLoading')}</div>
          : apps.length === 0 ? <div className="db-openmenu-note">{t('openPickNone')}</div>
          : apps.map((app: any) => row(
            { target: 'app', ...(typeof app?.name === 'string' ? { appName: app.name } : {}), ...(typeof app?.id === 'string' ? { appId: app.id } : {}) },
            `${String(app?.name ?? '')}${app?.default === true ? ` · ${t('openAppDefault')}` : ''}`,
            desktop !== false,
          ))}
      </div>
    </div>,
    document.body,
  )
}

function TurnChangesBlock(props: {
  changes: TurnChanges
  t: Locale
  onOpen: (path: string) => void
  /** Opens the file's "open with" menu at a viewport point. */
  onMenu: (path: string, point: { x: number; y: number }) => void
}) {
  const { changes, t, onOpen, onMenu } = props
  return (
    <div className="db-changes" data-db-changes>
      <div className="db-changes-head">
        <span className="db-changes-title">{t('turnChangesTitle', { n: changes.total })}</span>
        <span className="db-spacer" />
        <span className="db-changes-tally">
          <span className="is-add">{`+${changes.added}`}</span>
          <span className="is-del">{`−${changes.deleted}`}</span>
        </span>
      </div>
      <ul className="db-changes-list">
        {changes.files.map(file => (
          <li key={file.path} className="db-change-line">
            <button type="button" className="db-change-row" title={file.display} onClick={() => onOpen(file.path)}>
              <span className="db-change-name">{fileBaseName(file.path)}</span>
              <span className="db-change-path">{file.display}</span>
              <span className="db-change-counts">
                <span className="is-add">{`+${file.added}`}</span>
                <span className="is-del">{`−${file.deleted}`}</span>
              </span>
            </button>
            <button
              type="button"
              className="db-change-open"
              title={t('openMenuOpenWith')}
              aria-label={t('openMenuOpenWith')}
              onClick={(event) => {
                event.stopPropagation()
                const rect = event.currentTarget.getBoundingClientRect()
                onMenu(file.path, { x: rect.left - 208, y: rect.bottom + 4 })
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 4h5v5" />
                <path d="M20 4l-7 7" />
                <path d="M19 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
              </svg>
              <span className="db-change-open-caret" aria-hidden>▾</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TurnBlock(props: {
  thread: Thread
  turn: Turn
  /** 1-based position of the turn inside the card. */
  index: number
  latest: boolean
  pending: any
  elsewhere: boolean
  elsewhereOwner: Thread | undefined
  board: Board
  t: Locale
  /** Drag wiring when the feed lets the user reorder cards. */
  fold: number
  /** Whether the fold signal that raised {@link fold} opens the answer. */
  foldOpen: boolean
  /** Whether this card is being dragged right now; a drag folds its answers. */
  dragged?: boolean
  /** Non-zero when the rail asked for this turn; opens its answer. */
  reveal?: number
  /** Open one file this turn's answer names. */
  onPreviewFile: (path: string, line?: number, changes?: TurnChanges) => void
  /** Open the "open with" menu for one of this turn's files. */
  onFileMenu: (path: string, line: number | undefined, changes: TurnChanges | undefined, point: { x: number; y: number }) => void
  /** Follow one http(s) link in the answer. */
  onOpenLink: (href: string) => void
  /** Card-level quote handoff for the pending question box. */
  quoteSink: React.MutableRefObject<((text: string) => boolean) | null>
}) {
  const { thread, turn, index, latest, pending, elsewhere, elsewhereOwner, board, t, fold, foldOpen, dragged = false, reveal = 0, onPreviewFile, onFileMenu, onOpenLink, quoteSink } = props
  const [open, setOpen] = useState(false)
  // Older turns open with their answer folded: the card stays scannable while
  // the whole history is in reach. A state the board already kept wins, because
  // the panel unmounts when the user opens a Session and comes back.
  const [reportOpen, setReportOpen] = useState(() =>
    board.finishedWhileAway(turn) || (board.replyOpenOf(thread, turn) ?? latest))
  useEffect(() => {
    board.setReplyOpen(thread, turn, reportOpen)
  }, [board, thread, turn, reportOpen])
  // Reaching a turn from the rail is a request to read it, so its answer opens
  // even when the turn was folded. A newer jump re-opens it the same way.
  useEffect(() => {
    if (reveal > 0) setReportOpen(true)
  }, [reveal])
  const long = turn.task.length > 260 || turn.task.split('\n').length > 4
  // A dispatch elsewhere folds this answer; the user can open it again. Only a
  // change of the signal counts: a turn that mounts after the dispatch (the
  // card was expanded later, or the panel was remounted) starts where it was.
  const seenFold = useRef(fold)
  useEffect(() => {
    if (fold === seenFold.current) return
    seenFold.current = fold
    setReportOpen(foldOpen)
  }, [fold, foldOpen])
  // Dragging a card folds its own answers, so the card is compact while it
  // travels. This is the card's own gesture, not the zone-wide fold.
  useEffect(() => {
    if (dragged) setReportOpen(false)
  }, [dragged])
  // A turn that just finished always shows what it produced, whatever the fold
  // state was while it ran: the answer is the reason the card exists. A fold
  // command that arrives afterwards still closes it, because that signal is
  // newer than this transition.
  const shownStatus = turnShown(thread, turn)
  const previousStatus = useRef(shownStatus)
  useEffect(() => {
    const previous = previousStatus.current
    previousStatus.current = shownStatus
    if (previous === shownStatus) return
    if (shownStatus !== 'done' && shownStatus !== 'failed' && shownStatus !== 'stopped') return
    setReportOpen(true)
  }, [shownStatus])
  // The queue row and the running line are one state apart: a prompt the Host
  // starts next is presented as running even before its own event lands.
  const shown = shownStatus
  const live = board.processView(thread, turn)
  // The prose a question refers to: the answer proper only exists after
  // `turn/end`, so while the card waits it shows that block above the request.
  const context = pending === undefined ? '' : board.pendingContext(thread, turn)
  // A retry turn names the turn it continues, so the card shows which one it
  // resumes instead of reading like a user-written follow-up.
  const resumed = turn.resumeOf === undefined
    ? 0
    : thread.turns.findIndex(candidate => candidate.id === turn.resumeOf) + 1
  return (
    <section className="db-turn" data-status={shown} data-turn-id={turn.id}>
      <div className="db-turn-meta">
        <span className="db-turn-no">{t('turnNo', { n: index })}</span>
        {resumed > 0 ? <span className="db-turn-tag">{t('resumeTag', { n: resumed })}</span> : null}
        <span className="db-turn-time">{relativeTime(turn.createdAt, t)}</span>
        <span className="db-spacer" />
        <span className="db-turn-status"><span className={`db-dot ${statusClass(shown)}`} />{statusLabel(shown, t)}</span>
      </div>
      <div className={`db-task${long && !open ? ' is-clamped' : ''}`} data-db-quote-source>{turn.task}</div>
      {long ? (
        <button className="db-task-toggle" onClick={() => setOpen(value => !value)}>
          {open ? t('collapse') : t('expand')}
        </button>
      ) : null}
      {turn.attachments && turn.attachments.length > 0 ? (
        <div className="db-attach-summary">
          <span className="db-attach-label">{t('attachmentsLabel', { n: turn.attachments.length })}</span>
          {turn.attachments.map((attachment, itemIndex) => (
            <AttachmentChip key={`${attachment.name}-${itemIndex}`} attachment={attachment} t={t} />
          ))}
        </div>
      ) : null}
      {turn.steers && turn.steers.length > 0 ? (
        <div className="db-steers">
          {turn.steers.map((steer, steerIndex) => (
            <div className="db-steer" key={`${steer.at}-${steerIndex}`}>
              <span className="db-steer-tag">{t('steerTag')}</span>
              <span className="db-steer-text">{steer.text}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="db-turn-answer">
        {pending !== undefined ? null : elsewhere ? (
          <div className="db-pending is-quiet">
            <div className="db-pending-head">
              <span className="db-dot is-warn" />
              <span>{t('needsInput')}</span>
            </div>
            <div className="db-pending-note">
              {elsewhereOwner ? t('pendingElsewhere', { title: elsewhereOwner.title }) : t('pendingWaiting')}
            </div>
            <div className="db-pending-actions">
              <button className="db-btn" onClick={() => { if (thread.sessionId) board.openSessionFromBoard(thread.sessionId) }}>
                {t('answerOpen')}
              </button>
            </div>
          </div>
        ) : shown === 'queued' ? (
          <div className="db-progress">
            <span className="db-spinner" />
            <span>{t('turnQueuedHint')}</span>
            <span className="db-spacer" />
            <button className="db-btn" onClick={() => board.cancelQueuedTurn(thread, turn)}>{t('cancelQueued')}</button>
          </div>
        ) : shown === 'running' ? (
          <RunningProgress turn={turn} t={t} />
        ) : shown === 'needs-input' ? (
          <div className="db-progress">
            <span className="db-dot is-warn" />
            <span>{t('needsInputHint')}</span>
          </div>
        ) : null}

        {/* A waiting turn keeps its process rows: the tools it already ran stay
            readable while the question is open. Without rows the box would be a
            status line under a card that already says it waits. */}
        {turn.report === undefined && (shown === 'running' || (shown === 'needs-input' && live.rows.length > 0))
          ? <LiveProcess waiting={shown === 'needs-input'} rows={live.rows} rev={live.rev} dropped={live.dropped} anchor={turnAnchor(turn)} {...(live.activityAt === undefined ? {} : { activityAt: live.activityAt })} thread={thread} board={board} t={t} />
          : null}

        {pending !== undefined ? (
          <>
            {context === '' ? null : (
              <TurnContext
                text={context}
                t={t}
                onOpenFile={(path, line) => onPreviewFile(path, line, turn.changes)}
                onFileMenu={(path, line, point) => onFileMenu(path, line, turn.changes, point)}
                onOpenLink={onOpenLink}
              />
            )}
            <PendingBlock thread={thread} pending={pending} board={board} t={t} quoteSink={quoteSink} />
          </>
        ) : null}

        {turn.report ? (
          <div className={`db-report${reportOpen ? '' : ' is-collapsed'}`}>
            <button
              type="button"
              className="db-report-head"
              aria-expanded={reportOpen}
              title={reportOpen ? t('collapse') : t('expand')}
              onClick={() => setReportOpen(value => !value)}
            >
              <strong>@你</strong>
              <span>{t('report')}</span>
              <svg className={`db-chevron${reportOpen ? '' : ' is-collapsed'}`} width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div className="db-report-wrap">
              <div className="db-report-inner">
                <ReportBody
                  text={turn.report}
                  t={t}
                  onOpenFile={(path, line) => onPreviewFile(path, line, turn.changes)}
                  onFileMenu={(path, line, point) => onFileMenu(path, line, turn.changes, point)}
                  onOpenLink={onOpenLink}
                />
              </div>
            </div>
          </div>
        ) : null}

        {turn.error ? <div className="db-error-text" data-db-quote-source>{turn.error}</div> : null}
        {turn.sessionContinues === undefined ? null : (
          <div className="db-turn-note db-continues">{t('sessionContinuesNote')}</div>
        )}
        {turn.status === 'stopped' && !turn.report && !turn.error ? (
          <div className="db-turn-note">{t('turnStopped')}</div>
        ) : null}
        {turn.changes !== undefined ? (
          <TurnChangesBlock
            changes={turn.changes}
            t={t}
            onOpen={path => onPreviewFile(path, undefined, turn.changes)}
            onMenu={(path, point) => onFileMenu(path, undefined, turn.changes, point)}
          />
        ) : null}
      </div>
    </section>
  )
}

/** One choice in a styled dropdown. */
interface DbSelectOption<T extends string> {
  value: T
  label: string
  disabled?: boolean
}

/**
 * A dropdown with the board's own look, instead of the operating system's
 * select control.
 *
 * The list opens in a portal below the trigger, so a scrolling settings panel
 * cannot clip it; an outside press or Escape closes it.
 * @param props.value - the selected value.
 * @param props.options - choices in display order.
 * @param props.onChange - called with the picked value.
 * @param props.label - accessible name of the trigger.
 */
function DbSelect<T extends string>(props: {
  value: T
  options: readonly DbSelectOption<T>[]
  onChange: (value: T) => void
  label: string
}) {
  const { value, options, onChange, label } = props
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState<{ left: number; top: number; width: number } | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const menu = useRef<HTMLDivElement | null>(null)
  const selected = options.find(option => option.value === value)

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event: MouseEvent): void => {
      const node = event.target
      if (!(node instanceof Node)) return
      if (menu.current?.contains(node) || trigger.current?.contains(node)) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = (): void => {
    if (open) {
      setOpen(false)
      return
    }
    const box = trigger.current?.getBoundingClientRect()
    if (box !== undefined) {
      const height = Math.min(320, options.length * 30 + 8)
      setRect({
        left: Math.min(Math.max(8, box.left), Math.max(8, viewportSize().width - box.width - 8)),
        top: Math.min(box.bottom + 4, Math.max(8, viewportSize().height - height - 8)),
        width: box.width,
      })
    }
    setOpen(true)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`db-select${open ? ' is-open' : ''}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="db-select-label">{selected?.label ?? ''}</span>
        <span className="db-select-caret" aria-hidden>▾</span>
      </button>
      {open && rect !== null ? ReactDOM.createPortal(
        <div
          ref={menu}
          className="db-select-menu"
          role="listbox"
          aria-label={label}
          style={{ left: rect.left, top: rect.top, width: rect.width }}
          onMouseDown={event => event.stopPropagation()}
        >
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              disabled={option.disabled === true}
              className={`db-select-option${option.value === value ? ' is-active' : ''}`}
              title={option.disabled === true ? option.label : undefined}
              onClick={() => {
                setOpen(false)
                if (option.disabled === true) return
                onChange(option.value)
              }}
            >{option.label}</button>
          ))}
        </div>,
        document.body,
      ) : null}
    </>
  )
}

/** Label key for one kind row. */
function openKindLabelKey(kind: FileKind | null): string {
  if (kind === null) return 'openKindDefault'
  return kind === 'web' ? 'openKindWeb'
    : kind === 'markdown' ? 'openKindMarkdown'
      : kind === 'image' ? 'openKindImage'
        : kind === 'video' ? 'openKindVideo'
          : kind === 'code' ? 'openKindCode' : 'openKindOther'
}

/**
 * One open rule: which kind it covers and where that kind leaves the board.
 *
 * The application list is the operating system's own answer for a file of that
 * kind, so it is probed on demand and only lists what this machine has.
 * @param props.kind - kind this row edits, or null for the default rule.
 * @param props.t - locale lookup.
 * @param props.board - panel owner carrying the rules and the probe.
 */
function OpenerRow(props: { kind: FileKind | null; t: Locale; board: Board }) {
  const { kind, t, board } = props
  const settings = board.getSettings()
  const choice = kind === null ? settings.openers.fallback : (settings.openers.kinds[kind] ?? { target: 'preview' })
  const [desktop, setDesktop] = useState<boolean | null>(null)
  const [apps, setApps] = useState<readonly any[] | null>(null)
  const [probing, setProbing] = useState(false)

  useEffect(() => {
    let live = true
    void board.canOpenDesktop().then((answer) => { if (live) setDesktop(answer) })
    return () => { live = false }
  }, [board])

  const remote = kind === null ? desktop : desktop
  const pick = (target: OpenTarget): void => {
    board.setOpener(kind, target === 'app' && choice.target === 'app' ? choice : { target })
    if (target !== 'app') setApps(null)
  }
  const probe = async (): Promise<void> => {
    const last = board.lastOpenOf(kind)
    if (last === undefined) {
      board.notify(t('openPickNeedFile'))
      return
    }
    setProbing(true)
    const list = await board.probeFileApplications(last.sessionId, last.path)
    setProbing(false)
    if (list === null) {
      board.notify(t('openAppListFailed'))
      setApps([])
      return
    }
    setApps(list)
  }

  return (
    <div className="db-field db-opener" data-db-opener={kind ?? 'default'}>
      <span className="db-field-label">{t(openKindLabelKey(kind))}</span>
      <DbSelect
        label={t(openKindLabelKey(kind))}
        value={choice.target}
        options={[
          { value: 'preview', label: t('openTargetPreview') },
          { value: 'default', label: t('openTargetDefault'), disabled: remote === false },
          { value: 'app', label: t('openTargetApp'), disabled: remote === false },
          { value: 'reveal', label: t('openTargetReveal'), disabled: remote === false },
        ] satisfies DbSelectOption<OpenTarget>[]}
        onChange={pick}
      />
      {choice.target === 'app' ? (
        <div className="db-opener-app">
          <button type="button" className="db-btn is-quiet" disabled={probing} onClick={() => { void probe() }}>
            {choice.appName === undefined ? t('openPickApp') : choice.appName}
          </button>
          {apps === null ? null : (
            <div className="db-opener-apps" role="listbox" aria-label={t('openPickApp')}>
              {apps.length === 0 ? <span className="db-opener-empty">{t('openPickNone')}</span> : apps.map((app: any) => (
                <button
                  key={String(app?.id ?? app?.name)}
                  type="button"
                  role="option"
                  aria-selected={app?.id === choice.appId}
                  className={`db-opener-app-row${app?.id === choice.appId ? ' is-active' : ''}`}
                  onClick={() => {
                    board.setOpener(kind, {
                      target: 'app',
                      ...(typeof app?.name === 'string' ? { appName: app.name } : {}),
                      ...(typeof app?.id === 'string' ? { appId: app.id } : {}),
                    })
                    setApps(null)
                  }}
                >
                  <span className="db-opener-app-name">{String(app?.name ?? '')}</span>
                  {app?.default === true ? <span className="db-opener-app-tag">{t('openAppDefault')}</span> : null}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Board settings, opened from the panel header.
 *
 * Everything here is local to this browser. The popover closes on an outside
 * press or Escape, like every other menu in the shell, instead of staying open
 * until its own × is found.
 */
function SettingsPopover(props: { t: Locale; board: Board; onClose: () => void }) {
  const { t, board, onClose } = props
  const settings = board.getSettings()
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (ref.current?.contains(target)) return
      // The trigger owns its own toggle; closing here would reopen immediately.
      if (target instanceof Element && target.closest('[data-db="settings-trigger"]')) return
      onClose()
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div className="db-settings" role="dialog" aria-label={t('settings')} ref={ref}>
      <header className="db-settings-head">
        <span className="db-settings-icon" aria-hidden>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.08A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.08A1.7 1.7 0 0 0 10 3.04V3a2 2 0 1 1 4 0v.08A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.08a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1Z" />
          </svg>
        </span>
        <span className="db-settings-titles">
          <strong>{t('settings')}</strong>
          <span>{t('settingsHint')}</span>
        </span>
        <button type="button" className="db-settings-close" aria-label={t('close')} onClick={onClose}>×</button>
      </header>

      <div className="db-settings-body">
        <div className="db-field">
          <span className="db-field-label">{t('settingsDefaultMode')}</span>
          <div className="db-seg" role="group" aria-label={t('settingsDefaultMode')}>
            {(['new', 'continue', 'fork'] as Mode[]).map(candidate => (
              <button
                key={candidate}
                type="button"
                aria-pressed={settings.defaultMode === candidate}
                className={settings.defaultMode === candidate ? 'is-active' : ''}
                onClick={() => board.updateSettings({ defaultMode: candidate })}
              >
                {candidate === 'new' ? t('modeNew') : candidate === 'continue' ? t('modeContinue') : t('modeFork')}
              </button>
            ))}
          </div>
        </div>

        <div className="db-field">
          <span className="db-field-label">{t('settingsThreshold')}</span>
          <input
            key={`threshold-${settings.suggestNewAbove}`}
            type="number" min={50} max={95} step={5} defaultValue={settings.suggestNewAbove}
            onBlur={event => board.updateSettings({ suggestNewAbove: Number(event.target.value) })}
          />
        </div>

        <div className="db-field">
          <span className="db-field-label">{t('settingsMaxHandoff')}</span>
          <input
            key={`handoff-${settings.maxHandoffChars}`}
            type="number" min={500} max={8000} step={500} defaultValue={settings.maxHandoffChars}
            onBlur={event => board.updateSettings({ maxHandoffChars: Number(event.target.value) })}
          />
        </div>

        <div className="db-field db-field-note">
          <span className="db-field-label">{t('settingsOpeners')}</span>
          <span className="db-field-hint">{t('settingsOpenersHint')}</span>
        </div>
        {OPEN_KIND_ROWS.map(kind => (
          kind === null
            ? <OpenerRow key="default" kind={null} t={t} board={board} />
            : null
        ))}
        <div className="db-field">
          <span className="db-field-label">{t('settingsLinkRule')}</span>
          <DbSelect
            label={t('settingsLinkRule')}
            value={settings.openers.link}
            options={[
              { value: 'local-browser', label: t('openLinkLocal') },
              { value: 'browser', label: t('openLinkBrowser') },
              { value: 'system', label: t('openLinkSystem') },
            ] satisfies DbSelectOption<LinkTarget>[]}
            onChange={value => board.setLinkRule(value)}
          />
        </div>
        <details className="db-opener-more">
          <summary>{t('settingsOpenersMore')}</summary>
          {OPEN_KIND_ROWS.map(kind => (
            kind === null ? null : <OpenerRow key={kind} kind={kind} t={t} board={board} />
          ))}
        </details>
      </div>

      <footer className="db-settings-foot">
        <button className="db-btn" onClick={() => board.resetSettings()}>{t('settingsReset')}</button>
        <button className="db-btn is-primary" onClick={onClose}>{t('close')}</button>
      </footer>
    </div>
  )
}

function TriggerRow(props: { item: TriggerItem; active: boolean; index: number; t: Locale; onPick: (item: TriggerItem) => void }) {
  const { item, active, index, t, onPick } = props
  if (item.kind === 'file') {
    const slash = item.path.lastIndexOf('/')
    const name = slash >= 0 ? item.path.slice(slash + 1) : item.path
    const parent = slash >= 0 ? item.path.slice(0, slash) : ''
    const directory = item.fileKind === 'directory'
    return (
      <button
        className={`db-mention-item is-file${active ? ' is-active' : ''}`}
        role="option"
        aria-selected={active}
        data-index={index}
        onMouseDown={event => { event.preventDefault(); onPick(item) }}
      >
        <span className="db-mention-glyph" aria-hidden>
          {directory ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
            </svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
              <path d="M14 3v5h5" />
            </svg>
          )}
        </span>
        <span className="db-mention-main">
          <span className="db-mention-title">{directory ? `${name}/` : name}</span>
          {item.path !== `${name}${directory ? '/' : ''}`
            ? <span className="db-mention-sub">{directory ? `${item.path}/` : item.path}</span>
            : null}
        </span>
      </button>
    )
  }
  if (item.kind === 'command' || item.kind === 'skill') {
    const command = item.kind === 'command' ? item : null
    return (
      <button
        className={`db-mention-item is-${item.kind}${active ? ' is-active' : ''}`}
        role="option"
        aria-selected={active}
        data-index={index}
        onMouseDown={event => { event.preventDefault(); onPick(item) }}
      >
        <span className="db-mention-glyph is-slash" aria-hidden>/</span>
        <span className="db-mention-main">
          <span className="db-mention-title">{item.name}</span>
          {item.description ? <span className="db-mention-sub">{item.description}</span> : null}
        </span>
        <span className="db-mention-meta">
          {command?.hint ? <span className="db-mention-hint">{command.hint}</span> : null}
          {item.kind === 'skill' && !item.modelInvocable
            ? <span className="db-mention-tag">{t('mentionSkillUserOnly')}</span>
            : null}
        </span>
      </button>
    )
  }
  const session = item.kind === 'session' ? item : null
  const workspace = item.kind === 'workspace' ? item : null
  return (
    <button
      className={`db-mention-item${item.kind === 'session' ? ' is-session' : ''}${active ? ' is-active' : ''}`}
      role="option"
      aria-selected={active}
      data-index={index}
      onMouseDown={event => { event.preventDefault(); onPick(item) }}
    >
      <span className="db-mention-main">
        <span className="db-mention-title">{session ? session.title : workspace?.title}</span>
        <span className="db-mention-sub">{session ? session.workspaceTitle : workspace?.path}</span>
      </span>
      <span className="db-mention-meta">
        {session ? (
          <>
            {session.running ? <span className="db-dot is-running" /> : null}
            <span>{relativeTime(session.lastActiveAt, t)}</span>
            {session.percent !== null ? <span className="db-mention-ctx">{session.percent}%</span> : null}
          </>
        ) : (
          <>
            {workspace && workspace.runningCount > 0 ? <span className="db-dot is-running" /> : null}
            <span>{t('workspaceSessions', { n: workspace?.sessionCount ?? 0 })}</span>
          </>
        )}
      </span>
    </button>
  )
}

function TriggerMenu(props: {
  t: Locale
  kind: TriggerKind
  items: TriggerItem[]
  index: number
  loading: boolean
  /** Current `@` directory scope, shown above the file rows. */
  drillPath?: string
  /** Ascend one directory from {@link drillPath}. */
  onUp?: () => void
  /** Empty-state copy when the trigger has no rows; a missing workspace names itself. */
  empty?: string
  onPick: (item: TriggerItem) => void
}) {
  const { t, kind, items, index, loading, drillPath, onUp, empty, onPick } = props
  const listRef = useRef<HTMLDivElement | null>(null)
  // The dropdown is a fixed-height scroller; the active row must stay visible
  // when the keyboard walks past the fold, without scrolling the page.
  useEffect(() => {
    const box = listRef.current
    if (box === null) return
    const row = box.querySelector<HTMLElement>(`[data-index="${index}"]`)
    if (row === null) return
    const boxRect = box.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()
    if (rowRect.top < boxRect.top) box.scrollTop -= boxRect.top - rowRect.top
    else if (rowRect.bottom > boxRect.bottom) box.scrollTop += rowRect.bottom - boxRect.bottom
  }, [index, items.length])
  if (items.length === 0) {
    const fallback = loading
      ? t('mentionLoading')
      : empty ?? (kind === '@' ? t('mentionNoFiles') : kind === '/' ? t('mentionNoCommands') : t('mentionEmpty'))
    return <div className="db-mention"><div className="db-mention-empty">{fallback}</div></div>
  }
  const rows: React.ReactNode[] = []
  let lastKind: TriggerItem['kind'] | null = null
  const sectionOf = (item: TriggerItem): string => {
    switch (item.kind) {
      case 'session': return t('mentionSessions')
      case 'workspace': return t('mentionWorkspaces')
      case 'file': return t('mentionFiles')
      case 'command': return t('mentionCommands')
      case 'skill': return t('mentionSkills')
      default: return ''
    }
  }
  items.forEach((item, itemIndex) => {
    if (item.kind !== lastKind) {
      rows.push(
        <div className="db-mention-section" key={`section-${item.kind}`}>{sectionOf(item)}</div>,
      )
      lastKind = item.kind
    }
    const key = item.kind === 'session' ? `s-${item.id}`
      : item.kind === 'workspace' ? `w-${item.workspaceId}`
        : item.kind === 'file' ? `f-${item.path}`
          : item.kind === 'command' ? `c-${item.name}`
            : `k-${item.name}`
    rows.push(
      <TriggerRow
        key={key}
        item={item}
        active={itemIndex === index}
        index={itemIndex}
        t={t}
        onPick={onPick}
      />,
    )
  })
  return (
    <div className="db-mention" role="listbox" ref={listRef}>
      {kind === '@' && drillPath ? (
        <div className="db-mention-crumb">
          {onUp ? (
            <button
              type="button"
              className="db-mention-up"
              title={t('mentionUp')}
              aria-label={t('mentionUp')}
              onMouseDown={event => { event.preventDefault(); onUp() }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m12 19V5" /><path d="m5 12 7-7 7 7" />
              </svg>
            </button>
          ) : null}
          <span className="db-mention-path">@{drillPath}</span>
        </div>
      ) : null}
      {rows}
      <div className="db-mention-foot">{t('mentionHint')}</div>
    </div>
  )
}

/** What one draft surface lends the `#`, `@`, and `/` menus. */
interface TriggerOptions {
  t: Locale
  board: Board
  /** The editable box a pick rewrites. */
  input: React.MutableRefObject<BoardInputHandle | null>
  /** Workspace whose files and catalogs the menus read. */
  workspaceId: string | null
  /** Session the catalogs are read through; empty asks for the workspace's draft Session. */
  commandSessionId: string
  /** Whether a command catalog can be queried yet. */
  commandReady: boolean
  /** Session a picked command runs against, once one exists. */
  resolveCommandSession: () => Promise<string | null>
  /** Attachments the draft carries; a command that refuses them says so instead of running. */
  attachments: readonly OutgoingAttachment[]
  /** Rows `#` offers; absent leaves `#` a literal character on this surface. */
  targets?: (query: string) => MentionItem[]
  /** Takes a `#` pick. */
  onTarget?: (item: MentionItem) => void
  /** Panel control `/model` opens; absent drops that row. */
  openModel?: () => void
  /** Panel control `/permission` opens; absent drops that row. */
  openPermission?: () => void
  /** Attach picker `/file` opens; absent drops that row. */
  pickFile?: () => void
  /** Drops the draft once a command has run on its own. */
  clear?: () => void
}

/** What {@link useTriggers} hands back to the box that owns the draft. */
interface TriggerHandle {
  /** Rendered candidate menu, or null when no token is being typed. */
  menu: React.ReactNode
  /** Reads the token under the caret; call on every draft change. */
  scan(paragraph: { text: string; caret: number } | null): void
  /** Arrow and Escape keys the open menu owns. */
  handleKey(event: React.KeyboardEvent<HTMLDivElement>): void
  /** Enter over the open menu; `true` when the menu took the key. */
  handleEnter(): boolean
  /** Commands the `/` menu already loaded, reused when a typed command line is sent. */
  commands: CommandItem[]
  /** Skills the `/` menu already loaded, reused the same way. */
  skills: SkillItem[]
  /** Runs a typed `/…` line instead of sending it; `false` leaves it a prompt. */
  runCommandLine(line: string): Promise<boolean>
  /** Dismiss the open menu without picking. */
  close(): void
}

/**
 * Candidate menus for one draft surface.
 *
 * Every editable box offers the same three tokens: `#` names a dispatch target
 * where the surface has one, `@` a workspace file, and a leading `/` a Host
 * command or a skill. Candidates come from the Host's own catalogs, so a box
 * never offers less than the Session composer it stands beside.
 * @param options - the box, its scope, and what each pick does on this surface.
 * @returns the menu to render and the key arbitration the box calls.
 */
function useTriggers(options: TriggerOptions): TriggerHandle {
  const {
    t, board, input, workspaceId, commandSessionId, commandReady, resolveCommandSession, attachments, targets,
    onTarget, openModel, openPermission, pickFile, clear,
  } = options
  const [trigger, setTrigger] = useState<TriggerState | null>(null)
  const [index, setIndex] = useState(0)
  /** `@` candidates; the workspace-scoped query owns the list. */
  const [fileItems, setFileItems] = useState<FileItem[]>([])
  /** `/` candidates; one catalog load serves every query until the scope changes. */
  const [commandItems, setCommandItems] = useState<CommandItem[]>([])
  const [skillItems, setSkillItems] = useState<SkillItem[]>([])
  const [loading, setLoading] = useState(false)

  // File candidates are a workspace query: no workspace means an empty list,
  // never a query against someone else's cwd.
  useEffect(() => {
    if (!trigger || trigger.kind !== '@') return undefined
    if (!workspaceId) {
      setFileItems([])
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      void board.loadFileReferences(workspaceId, trigger.query, trigger.quoted === true, controller.signal)
        .then(items => {
          if (!controller.signal.aborted) setFileItems(items)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 100)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trigger?.kind, trigger?.query, trigger?.quoted, workspaceId, board])

  // Host commands and skills load once per open and scope. The query filters
  // this list locally, exactly like the native '/' menu.
  useEffect(() => {
    if (!trigger || trigger.kind !== '/') return undefined
    if (!commandReady) {
      setCommandItems([])
      setSkillItems([])
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    setLoading(true)
    void board.loadCommandsAndSkills(workspaceId, commandSessionId.length > 0 ? commandSessionId : null, controller.signal)
      .then(loaded => {
        if (controller.signal.aborted) return
        setCommandItems(loaded.commands)
        setSkillItems(loaded.skills)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [trigger?.kind, workspaceId, commandReady, commandSessionId, board])

  const items = useMemo<TriggerItem[]>(() => {
    if (!trigger) return []
    if (trigger.kind === '#') return targets === undefined ? [] : targets(trigger.query)
    const query = trigger.query.trim().toLowerCase()
    const match = (haystack: string): boolean => query.length === 0 || haystack.toLowerCase().includes(query)
    if (trigger.kind === '@') return fileItems.filter(item => match(item.path))
    // The literal is typed before it is filtered: narrowing a `kind` through a
    // `.filter()` call would widen it back to `string`.
    const client: CommandItem[] = []
    if (openModel !== undefined) {
      client.push({ kind: 'command', name: 'model', description: t('commandModelHint'), attachments: false })
    }
    if (pickFile !== undefined) {
      client.push({ kind: 'command', name: 'file', description: t('commandFileHint'), attachments: false })
    }
    const builtin = client.filter(item => match(`${item.name} ${item.description ?? ''}`))
    const commands = commandItems
      .filter(item => match(`${item.name} ${item.description ?? ''}`))
      .map((item): CommandItem => item)
    const skills = skillItems
      .filter(item => match(`${item.name} ${item.description ?? ''}`))
      .map((item): SkillItem => item)
    return [...builtin, ...commands, ...skills]
  }, [trigger, targets, fileItems, commandItems, skillItems, t, openModel, pickFile])

  /** Directory currently scoped by the `@` token, ending with `/`. */
  const drillPath = trigger?.kind === '@' && trigger.query.includes('/')
    ? trigger.query.slice(0, trigger.query.lastIndexOf('/') + 1)
    : undefined

  // A shrinking candidate list must not leave the keyboard on a vanished row.
  useEffect(() => {
    setIndex(value => Math.min(value, Math.max(0, items.length - 1)))
  }, [items.length])

  // Candidates belong to the workspace that produced them, and a menu left open
  // on the old one would answer for the new one.
  useEffect(() => {
    setFileItems([])
    setCommandItems([])
    setSkillItems([])
    setTrigger(null)
    setIndex(0)
  }, [workspaceId])

  /** Walk one directory up while keeping the file menu open. */
  const drillUp = (): void => {
    if (!trigger || trigger.kind !== '@' || drillPath === undefined) return
    const trimmed = drillPath.replace(/\/+$/u, '')
    const slash = trimmed.lastIndexOf('/')
    const parent = slash >= 0 ? trimmed.slice(0, slash + 1) : ''
    const insertion = parent.length > 0 ? (trigger.quoted ? `@"${parent}` : `@${parent}`) : '@'
    input.current?.replaceWithText(trigger.start, trigger.caret, insertion)
    setTrigger({
      kind: '@',
      start: trigger.start,
      caret: trigger.start + insertion.length,
      query: parent,
      quoted: trigger.quoted === true,
    })
    setIndex(0)
    input.current?.focus()
  }

  const pick = async (picked: TriggerItem): Promise<void> => {
    if (!trigger) return
    const start = trigger.start
    const caret = trigger.caret
    const close = (): void => { setTrigger(null); setIndex(0) }
    /** Replace the typed token with one atomic chip carrying the same text. */
    const replaceChip = (chip: InlineChip): void => {
      input.current?.replaceWithChip(start, caret, chip)
      close()
    }
    const replaceText = (insertion: string): void => {
      input.current?.replaceWithText(start, caret, insertion)
      close()
    }
    if (picked.kind === 'file') {
      const mentionText = fileMentionText(picked.path, picked.fileKind, trigger.quoted === true)
      if (mentionText === undefined) return
      if (picked.fileKind === 'directory') {
        // A directory is a scope, not a reference: keep the menu open and
        // replace the token with `@dir/` so the next pass lists its children.
        // The rewritten token re-scans as `@dir/`, so the menu stays open on
        // that directory without a second source of truth for the query.
        input.current?.replaceWithText(start, caret, mentionText)
        setIndex(0)
        return
      }
      replaceChip({ kind: 'file', text: mentionText, label: picked.path.split('/').at(-1) ?? picked.path })
      return
    }
    if (picked.kind === 'skill') {
      replaceChip({ kind: 'skill', text: `/${picked.name} `, label: `/${picked.name}` })
      return
    }
    if (picked.kind === 'command') {
      // Client-side commands open the surface's own control; they never create
      // a card and never travel to the Host as text.
      if (picked.name === 'model' && openModel !== undefined) {
        replaceText('')
        openModel()
        return
      }
      if (picked.name === 'file' && pickFile !== undefined) {
        replaceText('')
        pickFile()
        return
      }
      if (picked.name === 'permission' && openPermission !== undefined) {
        replaceText('')
        openPermission()
        return
      }
      if (picked.attachments === false && attachments.length > 0) {
        board.notify(t('commandAttachmentsUnsupported'))
        return
      }
      // A command without an argument keeps the menu as its launcher: it runs
      // now and reports through the toast instead of entering the task feed.
      if (picked.hint === undefined) {
        const sessionId = await resolveCommandSession()
        if (!sessionId) {
          board.notify(t('commandNeedsWorkspace'))
          return
        }
        replaceText('')
        try {
          const result = await board.executeCommand(sessionId, `/${picked.name}`, attachments)
          if (result.length > 0) board.notify(result)
          if (clear !== undefined && (input.current?.text().trim().length ?? 1) === 0) clear()
        } catch (error: any) {
          board.notify(errorMessage(error))
        }
        return
      }
      replaceChip({ kind: 'command', text: `/${picked.name} `, label: `/${picked.name}` })
      return
    }
    // `#` names the dispatch target and leaves no token behind.
    input.current?.replaceWithText(start, caret, '')
    close()
    onTarget?.(picked)
    input.current?.focus()
  }

  /**
   * Run a typed command line instead of sending it as a prompt.
   *
   * A name the Host catalog carries runs the way the menu would, arguments and
   * all; `/model`, `/file`, and `/permission` open the surface's own control. A
   * name the catalog does not carry stays a prompt, exactly like the native
   * composer's `/foo`.
   * @param line - the draft's text.
   * @returns whether the command consumed the line.
   */
  const runCommandLine = async (line: string): Promise<boolean> => {
    const task = line.trim()
    if (!task.startsWith('/')) return false
    let commands = commandItems
    let skills = skillItems
    if (commands.length === 0 && skills.length === 0) {
      const loaded = await board.loadCommandsAndSkills(
        workspaceId,
        commandSessionId.length > 0 ? commandSessionId : null,
      )
      commands = loaded.commands
      skills = loaded.skills
    }
    const first = task.slice(1).split(/\s+/u)[0] ?? ''
    const command = commands.find(item => item.name === first)
    if (command === undefined) return false
    const args = task.slice(1 + first.length).trim()
    /** Drop the line the command already answered. */
    const done = (): void => {
      closeMenu()
      input.current?.setText('')
    }
    if (first === 'model' && openModel !== undefined) {
      done()
      openModel()
      return true
    }
    if (first === 'file' && pickFile !== undefined) {
      done()
      pickFile()
      return true
    }
    if (first === 'permission' && args.length === 0 && openPermission !== undefined) {
      done()
      openPermission()
      return true
    }
    if (!command.attachments && attachments.length > 0) {
      board.notify(t('commandAttachmentsUnsupported'))
      return true
    }
    const sessionId = await resolveCommandSession()
    if (!sessionId) {
      board.notify(t('commandNeedsWorkspace'))
      return true
    }
    try {
      const result = await board.executeCommand(sessionId, task, attachments)
      if (result.length > 0) board.notify(result)
      done()
      clear?.()
    } catch (error: any) {
      board.notify(errorMessage(error))
    }
    return true
  }

  const scan = (paragraph: { text: string; caret: number } | null): void => {
    const next = paragraph === null ? null : findTrigger(paragraph.text, paragraph.caret)
    // A surface with no dispatch target never turns `#` into a menu.
    setTrigger(next !== null && next.kind === '#' && targets === undefined ? null : next)
    setIndex(0)
  }

  const handleKey = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (trigger === null) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex(value => Math.min(items.length - 1, value + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex(value => Math.max(0, value - 1))
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
    }
  }

  const closeMenu = (): void => {
    setTrigger(null)
    setIndex(0)
  }

  const handleEnter = (): boolean => {
    if (trigger === null) return false
    const picked = items[index]
    if (picked === undefined) return false
    void pick(picked)
    return true
  }

  const menu = trigger === null ? null : (
    <TriggerMenu
      t={t}
      kind={trigger.kind}
      items={items}
      index={index}
      loading={loading}
      drillPath={trigger.kind === '@' ? drillPath : undefined}
      onUp={trigger.kind === '@' && drillPath !== undefined ? drillUp : undefined}
      empty={workspaceId === null && trigger.kind !== '#' ? t('mentionNoWorkspace') : undefined}
      onPick={item => { void pick(item) }}
    />
  )

  return { menu, scan, handleKey, handleEnter, runCommandLine, commands: commandItems, skills: skillItems, close: closeMenu }
}

/**
 * Sessions of the selected workspace, offered as an explicit continuation target.
 *
 * The list is every non-blank Session of that workspace, newest first; it
 * reveals 20 rows per batch so a long history stays scrolling instead of
 * freezing, and the header names how many sessions exist versus how many are
 * hidden because they never received a prompt.
 */
function TargetPicker(props: {
  t: Locale
  rows: SessionRow[]
  /** Every Session attached to the workspace, including the hidden blank ones. */
  totalSessions: number
  selectedId: string
  auto: SessionRow | null
  onPick: (sessionId: string) => void
  onClose: () => void
}) {
  const { t, rows, totalSessions, selectedId, auto, onPick, onClose } = props
  const [query, setQuery] = useState('')
  const [visible, setVisible] = useState(TARGET_PAGE_SIZE)

  useEffect(() => { setVisible(TARGET_PAGE_SIZE) }, [query, rows])

  const trimmed = query.trim()
  const filtered = useMemo(() => {
    if (trimmed.length === 0) return rows
    const needle = trimmed.toLowerCase()
    return rows.filter(row => row.displayTitle.toLowerCase().includes(needle))
  }, [rows, trimmed])

  const shown = filtered.slice(0, visible)
  const remaining = filtered.length - shown.length
  const hidden = Math.max(0, totalSessions - rows.length)

  const note = trimmed.length > 0
    ? t('targetMatched', { n: filtered.length, total: rows.length })
    : hidden > 0
      ? `${t('targetCount', { n: rows.length })} · ${t('targetHidden', { n: hidden })}`
      : t('targetCount', { n: rows.length })

  const revealMore = (): void => {
    if (remaining <= 0) return
    setVisible(value => value + TARGET_PAGE_SIZE)
  }

  const row = (session: SessionRow) => {
    const rowContext = contextOf(session)
    return (
      <button
        key={session.id}
        className={`db-mention-item is-session${selectedId === session.id ? ' is-active' : ''}`}
        role="option"
        aria-selected={selectedId === session.id}
        onMouseDown={event => { event.preventDefault(); onPick(session.id); onClose() }}
      >
        <span className="db-mention-main">
          <span className="db-mention-title">{session.displayTitle}</span>
          <span className="db-mention-sub">{relativeTime(lastActiveOf(session), t)}</span>
        </span>
        <span className="db-mention-meta">
          {session.running ? <span className="db-dot is-running" /> : null}
          {rowContext ? <span className="db-mention-ctx">{rowContext.percent}%</span> : null}
        </span>
      </button>
    )
  }

  return (
    <div className="db-picker db-picker-target" role="listbox" aria-label={t('targetPick')}>
      <div className="db-picker-search" onMouseDown={event => event.stopPropagation()}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          autoFocus
          value={query}
          placeholder={t('targetSearch')}
          aria-label={t('targetSearch')}
          onChange={event => setQuery(event.target.value)}
          onMouseDown={event => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              onClose()
              return
            }
            if (event.key === 'Enter') {
              event.preventDefault()
              const first = filtered[0]
              if (first) { onPick(first.id); onClose() }
            }
          }}
        />
        {query.length > 0 ? (
          <button type="button" aria-label={t('targetSearchClear')} onMouseDown={event => event.preventDefault()} onClick={() => setQuery('')}>×</button>
        ) : null}
      </div>
      <div className="db-picker-note">{note}</div>
      <div
        className="db-picker-list"
        onScroll={(event) => {
          const element = event.currentTarget
          if (remaining > 0 && element.scrollTop + element.clientHeight >= element.scrollHeight - 32) revealMore()
        }}
      >
        {trimmed.length === 0 ? (
          <button
            className={`db-mention-item${selectedId === '' ? ' is-active' : ''}`}
            role="option"
            aria-selected={selectedId === ''}
            onMouseDown={event => { event.preventDefault(); onPick(''); onClose() }}
          >
            <span className="db-mention-main">
              <span className="db-mention-title">
                {auto ? t('targetAuto', { title: auto.displayTitle }) : t('targetAutoEmpty')}
              </span>
              <span className="db-mention-sub">{t('autoSession')}</span>
            </span>
          </button>
        ) : null}
        <div className="db-mention-section">{t('mentionSessions')}</div>
        {rows.length === 0 ? <div className="db-mention-empty">{t('noTarget')}</div> : null}
        {rows.length > 0 && filtered.length === 0 ? <div className="db-mention-empty">{t('targetSearchEmpty')}</div> : null}
        {shown.map(row)}
      </div>
      {remaining > 0 ? (
        <button type="button" className="db-picker-more" onMouseDown={event => event.preventDefault()} onClick={revealMore}>
          {t('targetMore', { n: remaining })}
        </button>
      ) : null}
    </div>
  )
}

/** One Session offered as a handoff source, with the labels the picker shows. */
interface HandoffSource {
  sessionId: string
  title: string
  workspaceTitle: string
  /** Workspace root, used to rebase file references in the brief. */
  workspacePath: string
  /** Last activity, used for ordering and the row subtitle. */
  at: number
  /** Context pressure percentage when the shell publishes it. */
  percent: number | null
}

/**
 * Readiness of the brief attached to one dispatch.
 *
 * `loading` and `error` are both live states, not decoration: a dispatch whose
 * brief is not `ready` cannot be sent, so a failed read never degrades into a
 * silent "new session without the context the user asked for".
 */
type HandoffState =
  | { status: 'idle' }
  | { status: 'loading'; source: HandoffSource }
  | { status: 'ready'; source: HandoffSource; text: string }
  | { status: 'error'; source: HandoffSource; message: string }

/**
 * Sessions a new session can start from, across every workspace.
 *
 * The list is searchable over the session title and its workspace, and pages
 * rows in batches so a long history stays scrollable. A handoff is only ever
 * built from the session the user picks here; there is no implicit default.
 */
function HandoffPicker(props: {
  t: Locale
  choice: string
  sources: HandoffSource[]
  onPick: (sessionId: string) => void
  onClose: () => void
}) {
  const { t, choice, sources, onPick, onClose } = props
  const [query, setQuery] = useState('')
  const [visible, setVisible] = useState(TARGET_PAGE_SIZE)

  useEffect(() => { setVisible(TARGET_PAGE_SIZE) }, [query, sources])

  const trimmed = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (trimmed.length === 0) return sources
    return sources.filter(source => `${source.title} ${source.workspaceTitle}`.toLowerCase().includes(trimmed))
  }, [sources, trimmed])

  const shown = filtered.slice(0, visible)
  const remaining = filtered.length - shown.length
  const note = trimmed.length > 0
    ? t('handoffMatched', { n: filtered.length, total: sources.length })
    : t('handoffCount', { n: sources.length })

  const row = (
    key: string,
    title: string,
    subtitle: string | null,
    active: boolean,
    pick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      className={`db-handoff-item${active ? ' is-active' : ''}`}
      role="option"
      aria-selected={active}
      onMouseDown={event => { event.preventDefault(); pick() }}
    >
      <span className="db-mention-main">
        <span className="db-mention-title">{title}</span>
        {subtitle ? <span className="db-mention-sub">{subtitle}</span> : null}
      </span>
    </button>
  )

  return (
    <div className="db-picker db-picker-target db-handoff-menu" role="listbox" aria-label={t('handoffPick')}>
      <div className="db-picker-search" onMouseDown={event => event.stopPropagation()}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          autoFocus
          value={query}
          placeholder={t('handoffSearch')}
          aria-label={t('handoffSearch')}
          onChange={event => setQuery(event.target.value)}
          onMouseDown={event => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              // Escape dismisses the picker; it must not re-pick the current
              // source, which would rebuild — and discard edits to — the brief.
              onClose()
              return
            }
            if (event.key === 'Enter') {
              event.preventDefault()
              const first = filtered[0]
              if (first) onPick(first.sessionId)
            }
          }}
        />
        {query.length > 0 ? (
          <button type="button" aria-label={t('searchClear')} onMouseDown={event => event.preventDefault()} onClick={() => setQuery('')}>×</button>
        ) : null}
      </div>
      <div className="db-picker-note">{note}</div>
      <div
        className="db-picker-list"
        onScroll={(event) => {
          const element = event.currentTarget
          if (remaining > 0 && element.scrollTop + element.clientHeight >= element.scrollHeight - 32) {
            setVisible(value => value + TARGET_PAGE_SIZE)
          }
        }}
      >
        {sources.length === 0 ? <div className="db-mention-empty">{t('handoffEmpty')}</div> : null}
        {sources.length > 0 && filtered.length === 0 ? <div className="db-mention-empty">{t('handoffSearchEmpty')}</div> : null}
        {shown.map(source => row(
          source.sessionId,
          source.title,
          `${t('handoffMeta', { workspace: source.workspaceTitle, time: relativeTime(source.at, t) })}${source.percent === null ? '' : ` · ${source.percent}%`}`,
          choice === source.sessionId,
          () => onPick(source.sessionId),
        ))}
      </div>
      {remaining > 0 ? (
        <button type="button" className="db-picker-more" onMouseDown={event => event.preventDefault()} onClick={() => setVisible(value => value + TARGET_PAGE_SIZE)}>
          {t('targetMore', { n: remaining })}
        </button>
      ) : null}
      <div className="db-mention-foot">{t('handoffMenuHint')}</div>
    </div>
  )
}

function Composer(props: {
  t: Locale
  board: Board
  workspaces: WorkspaceRow[]
  sessions: SessionList
  settings: Settings
  models: ModelChoice[] | null
  /** Deployment default model for a dispatch with no target Session yet. */
  modelDefault: ModelSelectionValue | null
  permissions: PermissionChoice[] | null
  permissionDefault: string
  agents: AgentChoice[] | null
  workspaceId: string | null
  onWorkspace: (workspaceId: string | null) => void
  /** Durable todos, for resolving a pending todo link in the composer. */
  todos: Todo[]
  /** A card the user picked: what to target and a fresh nonce per pick. */
  prefill: ComposerPrefill | null
  /** One quoted excerpt another card sent here; a fresh nonce per quote. */
  quote: ComposerQuote | null
}) {
  const { t, board, workspaces, sessions, settings, models, modelDefault, permissions, permissionDefault, agents, workspaceId, onWorkspace, todos, prefill, quote } = props
  // Opening a Session unmounts the panel, so an unsent dispatch is restored
  // from the board: text, attachments, and the target the user picked.
  const savedComposer = board.draftOf('composer')
  const [text, setText] = useState(savedComposer?.text ?? '')
  const [mode, setMode] = useState<Mode>(savedComposer?.mode ?? settings.defaultMode)
  const [targetSessionId, setTargetSessionId] = useState(savedComposer?.targetSessionId ?? '')
  /** One-shot request to open a panel control from `/model`, `/file`, or `/permission`. */
  const [pickerRequest, setPickerRequest] = useState<{ kind: 'model' | 'permission'; nonce: number } | null>(null)
  // Opening the board always starts with no handoff: a new session attaches a
  // brief only after the user picks one for this dispatch. A restored draft
  // brings back a brief that was already built, so leaving the panel cannot
  // quietly send the task without the context the user picked.
  const [handoff, setHandoff] = useState<HandoffState>(
    savedComposer?.handoff === undefined
      ? { status: 'idle' }
      : { status: 'ready', source: savedComposer.handoff.source, text: savedComposer.handoff.text },
  )
  const [previewOpen, setPreviewOpen] = useState(false)
  const handoffRequest = useRef(0)
  const [modelChoice, setModelChoice] = useState(savedComposer?.model ?? '')
  const [modelEffort, setModelEffort] = useState(savedComposer?.effort ?? '')
  const [permissionChoice, setPermissionChoice] = useState(savedComposer?.permission ?? '')
  const [agentChoice, setAgentChoice] = useState(savedComposer?.agent ?? '')
  /** Todo this dispatch is linked to; removed, this is an ordinary dispatch. */
  const [pendingTodoId, setPendingTodoId] = useState(savedComposer?.todoId ?? '')
  const [sending, setSending] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [handoffOpen, setHandoffOpen] = useState(false)
  const draft = useAttachmentDraft(board, t, savedComposer?.attachments)
  // A draft saved before quotes lived inside the editor kept them beside the
  // text; seeding the composed string keeps that draft intact on restore.
  const composerSeed = useRef(composeQuoted(savedComposer?.quotes ?? [], savedComposer?.text ?? '')).current
  const composerInput = useRef<BoardInputHandle | null>(null)
  const lastWorkspace = useRef(workspaceId)
  // A page annotation lands in the dispatch editor unless the user aimed it at
  // a card's reply box. The attachment sink follows the newest draft object.
  const composerFiles = useRef<(files: ArrayLike<File>) => void>(() => undefined)
  composerFiles.current = draft.addFiles
  useEffect(() => {
    const browser = currentRuntime?.browser
    if (!browser) return
    return browser.registerTarget({
      key: 'composer',
      label: t('browserComposer'),
      input: composerInput,
      addFiles: files => composerFiles.current(files),
    })
  }, [t])

  const workspace = workspaces.find(item => item.workspaceId === workspaceId)
  const pendingTodo = pendingTodoId.length > 0 ? todos.find(todo => todo.id === pendingTodoId) : undefined

  useEffect(() => {
    // The workspace list arrives after the panel mounts; a remembered target
    // must not be dropped before it has had a chance to appear.
    if (workspaceId && !workspace && workspaces.length > 0) onWorkspace(null)
  }, [workspaceId, workspace, workspaces.length, onWorkspace])

  useEffect(() => {
    if (!pickerOpen && !handoffOpen) return undefined
    const close = (): void => { setPickerOpen(false); setHandoffOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [pickerOpen, handoffOpen])

  // The draft state is the source of truth the send path reads, so any change
  // made outside the editor (a sent draft, a stripped `@` token, a restored
  // record) has to reach the editor too. A no-op while the user is typing,
  // because the editor already reports exactly this string.
  useEffect(() => {
    const handle = composerInput.current
    if (handle === null) return
    if (handle.text() !== text) handle.setText(text)
  }, [text])

  // A card hands over quoted text when its own reply box is closed. The nonce
  // makes the same excerpt quotable twice, and focus stays here so the user can
  // keep typing the ask it belongs to.
  useEffect(() => {
    if (quote === null) return
    composerInput.current?.insertQuote(quote.text)
  }, [quote])

  // A file reference is relative to the workspace it was picked in; after a
  // workspace change the old `@…` token would address a different tree (or no
  // workspace at all), so the composer drops the token and keeps the prose.
  useEffect(() => {
    const previous = lastWorkspace.current
    lastWorkspace.current = workspaceId
    if (previous === null || previous === workspaceId) return
    setText(value => stripAtMentions(value))
  }, [workspaceId])

  // Keep the draft current on every edit. The idle check keeps a composer that
  // was never used from leaving an empty draft behind.
  useEffect(() => {
    const idle = text.trim().length === 0 && draft.attachments.length === 0 && pendingTodoId.length === 0
      && targetSessionId.length === 0 && mode === settings.defaultMode
      && agentChoice.length === 0 && handoff.status === 'idle'
    if (idle) {
      board.clearDraft('composer')
      return
    }
    board.saveDraft('composer', {
      text,
      attachments: draft.attachments,
      mode,
      targetSessionId,
      model: modelChoice,
      effort: modelEffort,
      permission: permissionChoice,
      agent: agentChoice,
      ...(pendingTodoId.length === 0 ? {} : { todoId: pendingTodoId }),
      ...(handoff.status === 'ready' ? { handoff: { source: handoff.source, text: handoff.text } } : {}),
    })
  }, [board, text, draft.attachments, mode, targetSessionId, modelChoice, modelEffort, permissionChoice, agentChoice, pendingTodoId, handoff, settings.defaultMode])

  // A restored target can name a Session that no longer exists; drop it once
  // the list is loaded instead of dispatching into nothing.
  useEffect(() => {
    if (targetSessionId.length === 0) return
    if (Object.keys(sessions.byId).length === 0) return
    if (sessions.byId[targetSessionId]) return
    setTargetSessionId('')
  }, [sessions, targetSessionId])

  /** Every non-blank Session with its workspace, newest activity first. */
  const allSessions = useMemo(() => {
    const entries: { row: SessionRow; workspace: WorkspaceRow }[] = []
    for (const owner of workspaces) {
      for (const id of owner.sessionIds) {
        const row = sessions.byId[id]
        if (!row || row.blank) continue
        entries.push({ row, workspace: owner })
      }
    }
    entries.sort((left, right) => lastActiveOf(right.row) - lastActiveOf(left.row))
    return entries
  }, [workspaces, sessions])

  /** Every continuable Session of the workspace; the picker pages the long tail. */
  const sessionRows = useMemo(() => {
    const ids = workspace?.sessionIds ?? []
    return ids
      .map(id => sessions.byId[id])
      .filter(Boolean)
      .filter(row => !row.blank)
      .sort((a, b) => lastActiveOf(b) - lastActiveOf(a))
  }, [workspace, sessions])

  const autoTarget = sessionRows.find(row => !row.running) ?? sessionRows[0] ?? null
  const target = targetSessionId ? (sessions.byId[targetSessionId] ?? null) : autoTarget
  const targetContext = contextOf(target)
  // New dispatches have no Session yet, so the deployment default stands in for
  // "what it will run"; continuation targets report their own recorded route.
  const currentModel = effectiveSelectionOf(sessions, mode === 'new' ? undefined : target?.id, modelDefault)
  const currentPermission = permissionOf(sessions, mode === 'new' ? undefined : target?.id)
  const currentAgent = agentPresetOf(sessions, mode === 'new' ? undefined : target?.id)
  const projectionChecked = useRef(new Set<string>())
  useEffect(() => {
    const sessionId = mode === 'new' ? undefined : target?.id
    if (!sessionId || projectionChecked.current.has(sessionId)) return
    projectionChecked.current.add(sessionId)
    board.ensureProjections(sessionId)
  }, [board, mode, target?.id])
  // A brief exists only after the user picks a source session for this
  // dispatch: there is no automatic source and no default one.
  const handoffOn = handoff.status !== 'idle'
  const handoffReady = handoff.status === 'ready'
  const handoffSources = useMemo<HandoffSource[]>(() => allSessions.map(entry => ({
    sessionId: entry.row.id,
    title: entry.row.displayTitle,
    workspaceTitle: entry.workspace.title,
    workspacePath: entry.workspace.path,
    at: lastActiveOf(entry.row),
    percent: contextOf(entry.row)?.percent ?? null,
  })), [allSessions])

  /**
   * Build the brief for one picked source Session.
   *
   * The read is bounded and read-only, and a newer pick supersedes an older one
   * by request token, so a slow read can never overwrite the current choice.
   * @param source - Session whose work the new Session continues.
   */
  const loadHandoff = async (source: HandoffSource): Promise<void> => {
    const token = handoffRequest.current + 1
    handoffRequest.current = token
    setHandoff({ status: 'loading', source })
    try {
      const read = await board.readSessionEvents(source.sessionId)
      if (handoffRequest.current !== token) return
      const text = buildHandoffBrief({
        sessionId: source.sessionId,
        title: source.title,
        workspaceTitle: source.workspaceTitle,
        when: relativeTime(source.at, t),
        events: read.events,
        workspacePath: source.workspacePath,
        budget: settings.maxHandoffChars,
        partial: read.partial,
      })
      if (text.length === 0) throw new Error(t('handoffEmptySession'))
      setHandoff({ status: 'ready', source, text })
    } catch (error: any) {
      if (handoffRequest.current !== token) return
      setHandoff({ status: 'error', source, message: errorMessage(error) })
    }
  }

  /** Apply one handoff pick, or clear it when the picker reported no choice. */
  const pickHandoff = (sessionId: string): void => {
    setHandoffOpen(false)
    // Re-picking the session already attached must not rebuild the brief: that
    // would throw away whatever the user edited in the preview.
    if (handoff.status === 'ready' && handoff.source.sessionId === sessionId) return
    const source = sessionId === 'none' ? undefined : handoffSources.find(item => item.sessionId === sessionId)
    if (!source) {
      handoffRequest.current += 1
      setHandoff({ status: 'idle' })
      return
    }
    void loadHandoff(source)
  }

  /** Drop the picked brief; a dispatch then carries the user's text alone. */
  const clearHandoff = (): void => {
    handoffRequest.current += 1
    setHandoff({ status: 'idle' })
    setHandoffOpen(false)
    setPreviewOpen(false)
  }

  /**
   * The handoff card of one Session, listed or not.
   *
   * A card can name a Session the composer's own full list does not carry (the
   * Session list hides blank rows and is scoped to workspaces the panel sees),
   * and the reuse action still has to attach it, so this falls back to the
   * Session row and the workspace that owns it.
   * @param sessionId - Session the new dispatch starts from.
   * @returns the source, or undefined when that Session is gone.
   */
  const handoffSourceOf = (sessionId: string): HandoffSource | undefined => {
    const listed = handoffSources.find(item => item.sessionId === sessionId)
    if (listed !== undefined) return listed
    const row = sessions.byId[sessionId]
    if (row === undefined) return undefined
    const owner = workspaces.find(item => item.sessionIds.includes(sessionId))
    return {
      sessionId,
      title: row.displayTitle,
      workspaceTitle: owner === undefined ? '' : workspaceLabel(owner),
      workspacePath: owner?.path ?? '',
      at: lastActiveOf(row),
      percent: contextOf(row)?.percent ?? null,
    }
  }

  // A card request loads this composer: a filed card continues its Session, and
  // a reuse request starts a new dispatch from the card's own Session instead.
  useEffect(() => {
    if (!prefill) return
    onWorkspace(prefill.workspaceId)
    setHandoffOpen(false)
    setPickerOpen(false)
    if (prefill.kind === 'todo' && prefill.todo !== undefined) {
      // A todo preview backfills the composed prompt and its policy, and keeps
      // the todo linked until the chip is removed or the dispatch is sent.
      // The composed prompt is complete: switching workspace for it must not
      // strip `@` tokens that are part of the brief.
      lastWorkspace.current = prefill.workspaceId
      setTargetSessionId('')
      setMode('new')
      setModelChoice(prefill.todo.model)
      setModelEffort(prefill.todo.effort)
      setPermissionChoice(prefill.todo.permission)
      setAgentChoice(prefill.todo.agentPreset)
      handoffRequest.current += 1
      setHandoff({ status: 'idle' })
      setPreviewOpen(false)
      setPendingTodoId(prefill.todo.id)
      setText(prefill.todo.prompt)
    } else if (prefill.kind === 'continue') {
      setPendingTodoId('')
      setTargetSessionId(prefill.sessionId)
      setMode('continue')
    } else {
      // The card's Session is not the target: it is what the new Session starts
      // from, so its recorded setup moves into the controls and its brief into
      // the handoff, leaving the typed task empty for the user to write.
      setPendingTodoId('')
      setTargetSessionId('')
      setMode('new')
      const model = effectiveSelectionOf(sessions, prefill.sessionId, modelDefault)
      setModelChoice(model === null ? '' : `${model.provider}/${model.model}`)
      setModelEffort(model?.reasoningEffort ?? '')
      setPermissionChoice(permissionOf(sessions, prefill.sessionId) ?? '')
      setAgentChoice(prefill.agentPreset ?? agentPresetOf(sessions, prefill.sessionId) ?? '')
      const source = handoffSourceOf(prefill.sessionId)
      if (source === undefined) {
        handoffRequest.current += 1
        setHandoff({ status: 'idle' })
      } else {
        void loadHandoff(source)
      }
    }
    window.requestAnimationFrame(() => { composerInput.current?.focus() })
  }, [prefill?.nonce])

  /** `#` rows for one query: workspaces head the list, then the newest sessions. */
  const buildTargets = useCallback((raw: string): MentionItem[] => {
    const query = raw.trim().toLowerCase()
    const match = (haystack: string): boolean => query.length === 0 || haystack.toLowerCase().includes(query)
    const sessionItems = allSessions
      .filter(entry => match(`${entry.row.displayTitle} ${entry.workspace.title}`))
      .sort((left, right) => {
        // Sessions of the workspace already in play stay on top; recency orders the rest.
        const leftOwn = left.workspace.workspaceId === workspaceId ? 0 : 1
        const rightOwn = right.workspace.workspaceId === workspaceId ? 0 : 1
        if (leftOwn !== rightOwn) return leftOwn - rightOwn
        return lastActiveOf(right.row) - lastActiveOf(left.row)
      })
      .slice(0, 5)
      .map((entry): MentionItem => ({
        kind: 'session',
        id: entry.row.id,
        title: entry.row.displayTitle,
        workspaceId: entry.workspace.workspaceId,
        workspaceTitle: entry.workspace.title,
        lastActiveAt: lastActiveOf(entry.row),
        percent: contextOf(entry.row)?.percent ?? null,
        running: entry.row.running,
      }))
    const workspaceItems = workspaces
      .filter(item => match(`${item.title} ${item.path}`))
      .map((item): MentionItem => {
        const rows = item.sessionIds.map(id => sessions.byId[id]).filter(Boolean)
        return {
          kind: 'workspace',
          workspaceId: item.workspaceId,
          title: workspaceLabel(item),
          path: item.path,
          sessionCount: rows.length,
          runningCount: rows.filter(row => row.running).length,
          lastActiveAt: rows.reduce((max, row) => Math.max(max, lastActiveOf(row)), 0),
        }
      })
      .sort((left, right) => right.lastActiveAt - left.lastActiveAt)
      .slice(0, 6)
    // Workspaces head the list: searching a workspace name almost always means
    // "start something here", and a new dispatch only needs the workspace.
    return [...workspaceItems, ...sessionItems]
  }, [allSessions, workspaces, sessions, workspaceId])

  /** Open a `/model` or `/permission` panel control, or explain why it is absent. */
  const openPanelPicker = (kind: 'model' | 'permission'): void => {
    if (kind === 'model' && (models?.length ?? 0) === 0) {
      board.notify(t('modelUnavailable'))
      return
    }
    if (kind === 'permission' && (permissions?.length ?? 0) === 0) {
      board.notify(t('permissionUnavailable'))
      return
    }
    setPickerRequest({ kind, nonce: Date.now() })
  }

  // Where a `/` command or skill line applies: a continuation or fork target,
  // or the workspace's own draft Session when this dispatch starts one.
  const commandTargetId = mode === 'new' ? '' : (targetSessionId || autoTarget?.id || '')

  // The same menus a Session composer offers: `#` names the dispatch target,
  // `@` a workspace file, and a leading `/` a Host command or a skill.
  const triggers = useTriggers({
    t,
    board,
    input: composerInput,
    workspaceId,
    commandSessionId: commandTargetId,
    commandReady: workspace !== undefined && (mode === 'new' || commandTargetId.length > 0),
    resolveCommandSession: () => board.commandSessionId(
      workspace?.workspaceId ?? null,
      mode === 'new' ? null : (targetSessionId || autoTarget?.id || null),
    ),
    attachments: draft.attachments,
    targets: buildTargets,
    onTarget: (item) => {
      if (item.kind === 'session') {
        onWorkspace(item.workspaceId)
        setTargetSessionId(item.id)
        setMode('continue')
      } else {
        onWorkspace(item.workspaceId)
        setTargetSessionId('')
        setMode('new')
      }
    },
    openModel: () => openPanelPicker('model'),
    openPermission: () => openPanelPicker('permission'),
    pickFile: () => draft.pick(),
    clear: () => draft.clear(),
  })

  /**
   * Drop only the Session binding.
   *
   * The workspace stays: removing a continuation target leaves a new session as
   * the only thing left to dispatch, and the handoff control returns to its
   * untouched "选择交接" state.
   */
  const clearSession = (): void => {
    setTargetSessionId('')
    setMode('new')
    clearHandoff()
  }

  /** Drop the workspace and everything it carried; the typed task stays. */
  const clearWorkspace = (): void => {
    onWorkspace(null)
    setTargetSessionId('')
    setMode('new')
    clearHandoff()
  }

  const send = async (): Promise<void> => {
    // Quotes already sit inside the draft as blockquote blocks, so this string
    // is the whole prompt; a command line stays command-only because the Host
    // parses its first token.
    const task = text.trim()
    const typed = task
    if (sending || !workspace) return
    if (task.length === 0 && draft.attachments.length === 0) return
    const attachments = draft.attachments
    // A command line is never a quoted prompt: the quote block would hide the
    // command from the Host's first-token parse.
    const quoted = text.startsWith('> ') ? [task] : []
    const pending = pendingTodo
    setSending(true)
    let dispatchStarted = false
    try {
      if (pendingTodoId.length > 0 && pending === undefined) throw new Error(t('todoLinkMissing'))
      // A typed command line (not only a menu pick) resolves against the
      // same catalogs. Unknown names and skills fall through as prompts.
      if (pending === undefined && quoted.length === 0 && typed.startsWith('/')) {
        if (await triggers.runCommandLine(typed)) return
      }
      const taskText = task.length > 0 ? task : '请看附件。'
      const targetId = mode === 'new' ? undefined : (targetSessionId || autoTarget?.id)
      let run: TodoRun | undefined
      if (pending !== undefined) {
        // The same preconditions as the card's direct button; the Host enforces
        // them again. The todo itself is never edited by a preview send.
        if (pending.stage !== 'open') throw new Error(t('todoErrNotOpen'))
        const ownRuns = board.todoRunsOf(pending.id)
        if (ownRuns.some(item => ACTIVE_TODO_RUN_STATUSES.has(item.status))) throw new Error(t('todoErrActiveRun'))
        if (!pending.rerunnable && ownRuns.some(item => item.status === 'succeeded')) throw new Error(t('todoErrNotRerunnable'))
        const targetThread = targetId === undefined ? undefined : board.getThreads().find(thread => thread.sessionId === targetId)
        if (mode !== 'new' && board.threadHasTodoRun(targetThread?.id, targetId)) throw new Error(t('todoErrThreadTaken'))
        const resolved = resolveTodoPolicy({
          ...pending.policy,
          model: modelChoice,
          effort: modelEffort,
          permission: permissionChoice,
          agentPreset: mode === 'new' ? agentChoice : (targetThread?.agentPreset ?? ''),
        })
        const brief: TodoBriefSnapshot = {
          ...briefFromTodo(pending),
          workspaceId: workspace.workspaceId,
          workspacePath: workspace.path,
        }
        run = await board.createTodoRun({
          todoId: pending.id,
          launch: 'composer',
          brief,
          policy: resolved,
          prompt: taskText,
        })
      }
      // Until the dispatch has created its Session there is no turn to attach
      // model or permission to; those land on the Session right after creation.
      dispatchStarted = true
      const result = await board.dispatch({
        workspaceId: workspace.workspaceId,
        workspaceTitle: workspaceLabel(workspace),
        task: taskText,
        mode,
        sessionId: targetId,
        ...(mode === 'new' ? { reuseSessionId: board.draftSessionIdFor(workspace.workspaceId) } : {}),
        ...(mode === 'new' && handoffReady ? { handoff: { text: handoff.text } } : {}),
        ...(mode === 'new' && agentChoice.length > 0 ? { agentPreset: agentChoice } : {}),
        attachments,
        controls: { model: modelChoice, effort: modelEffort, permission: permissionChoice },
        ...(pending === undefined || run === undefined ? {} : {
          displayTitle: pending.title,
          onThread: async (thread: Thread, turn: Turn) => {
            await board.updateTodoRun(run.id, {
              threadId: thread.id,
              startTurnId: turn.id,
              ...(thread.sessionId === undefined ? {} : { sessionId: thread.sessionId }),
            })
          },
        }),
      })
      if (run !== undefined) {
        try {
          await board.updateTodoRun(run.id, {
            threadId: result.thread.id,
            ...(result.turnId === undefined ? {} : { startTurnId: result.turnId }),
            ...(result.thread.sessionId === undefined ? {} : { sessionId: result.thread.sessionId }),
          })
        } catch {
          // The run is already bound; the next reconciliation fills in the Session id.
        }
      }
      // The task is on the Host now; the card owns its progress. Clear the
      // draft so the text, pasted images, and the brief cannot be sent twice:
      // the next dispatch starts from no handoff unless the user picks one.
      setText('')
      triggers.close()
      draft.clear()
      board.clearDraft('composer')
      clearHandoff()
      setPendingTodoId('')
    } catch (error: any) {
      if (!dispatchStarted) board.setError(errorMessage(error))
      // `run` already failed the card; keeping the draft lets the user retry
      // without retyping or re-attaching.
    } finally {
      setSending(false)
    }
  }

  // A picked-but-unready brief blocks the send instead of quietly dropping the
  // context the user asked for; removing the handoff is the explicit way out.
  const handoffBlocked = mode === 'new' && handoffOn && !handoffReady
  const handoffLabel = handoff.status === 'idle'
    ? t('handoffPick')
    : handoff.status === 'loading'
      ? t('handoffGenerating')
      : handoff.status === 'error'
        ? t('handoffFailed')
        : t('handoffChip', { title: handoff.source.title })
  const handoffHint = handoff.status === 'idle'
    ? t('handoffNone')
    : handoff.status === 'loading'
      ? t('handoffGeneratingHint', { title: handoff.source.title })
      : handoff.status === 'error'
        ? t('handoffFailedHint', { message: handoff.message })
        : t('handoffChip', { title: handoff.source.title })
  const canSend = Boolean(workspace)
    && !sending
    && !handoffBlocked
    && (text.trim().length > 0 || draft.attachments.length > 0)
    && (mode === 'new' || Boolean(targetSessionId || autoTarget))

  let hint = ''
  let warn = false
  if (!workspace) {
    hint = t('noWorkspace')
  } else if (handoffBlocked) {
    // An unready brief names its own reason here; the chip shows the same state
    // and owns the retry, so the bar only explains why send is unavailable.
    hint = handoff.status === 'error'
      ? t('handoffFailedHint', { message: handoff.message })
      : t('handoffNeedReady')
    warn = true
  } else if (mode === 'new') {
    hint = ''
  } else if (!target) {
    hint = t('noTarget')
    warn = true
  } else if (targetContext !== null && targetContext.percent >= settings.suggestNewAbove) {
    // Naming the target is the control's own tooltip; the bar only speaks up
    // when that choice is risky enough to suggest a new session instead.
    hint = t('suggestNew', { percent: targetContext.percent })
    warn = true
  }

  return (
    <div className="db-composer">
      <div className="db-composer-box" onDragOver={event => event.preventDefault()} onDrop={draft.onDrop}>
        {/* The mode decides what the dispatch does and the Agent preset only
            exists for a new session, so both head the box; the target chips and
            the task follow, and the control row keeps only what tunes the run. */}
        <div className="db-composer-head">
          <div className="db-modes" role="tablist">
            {(['new', 'continue', 'fork'] as Mode[]).map(candidate => (
              <button
                key={candidate}
                role="tab"
                aria-selected={mode === candidate}
                className={`db-mode${mode === candidate ? ' is-active' : ''}`}
                onClick={() => setMode(candidate)}
              >
                {candidate === 'new' ? t('modeNew') : candidate === 'continue' ? t('modeContinue') : t('modeFork')}
              </button>
            ))}
          </div>
          <span className="db-spacer" />
          <AgentPicker
            t={t}
            agents={agents}
            value={agentChoice}
            mode={mode}
            current={currentAgent}
            onChange={setAgentChoice}
            onRefresh={() => board.refreshAgents()}
          />
        </div>
        {workspace ? (
          <span className="db-target">
            <span className="db-target-chip">
              <span className="db-target-label" title={workspace.path}>#{workspaceLabel(workspace)}</span>
              <button
                type="button"
                aria-label={t('clearWorkspace')}
                title={t('clearWorkspace')}
                onClick={clearWorkspace}
              >
                ×
              </button>
            </span>
            {mode !== 'new' && target ? (
              <span className="db-target-chip is-session">
                <span className="db-target-session" title={target.displayTitle}>「{target.displayTitle}」</span>
                <button
                  type="button"
                  aria-label={t('clearSession')}
                  title={t('clearSession')}
                  onClick={clearSession}
                >
                  ×
                </button>
              </span>
            ) : null}
            {/* The brief a new session starts from is part of what the dispatch
                is made of, so it rides the target row beside the workspace
                chip; 续接/分叉 have the session chip there instead. */}
            {mode === 'new' ? (
              <span className="db-handoff-wrap" onMouseDown={event => event.stopPropagation()}>
                <span className={`db-handoff-chip${handoffOn ? '' : ' is-off'}${handoff.status === 'error' ? ' is-error' : ''}${handoff.status === 'loading' ? ' is-busy' : ''}`}>
                  <button
                    type="button"
                    className="db-handoff-btn"
                    aria-label={t('handoffPick')}
                    aria-expanded={handoffOpen}
                    title={handoffHint}
                    onClick={event => { event.stopPropagation(); setHandoffOpen(value => !value) }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M4 6h9a3 3 0 0 1 3 3v9" />
                      <path d="m13 15 3 3 3-3" />
                    </svg>
                    <span className="db-handoff-title">{handoffLabel}</span>
                    <span className="db-caret">▾</span>
                  </button>
                  {handoff.status === 'ready' ? (
                    <button
                      type="button"
                      className="db-handoff-act"
                      aria-label={t('handoffPreview')}
                      title={t('handoffPreview')}
                      onClick={event => { event.stopPropagation(); setPreviewOpen(true) }}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="2.6" />
                      </svg>
                    </button>
                  ) : null}
                  {handoff.status === 'error' ? (
                    <button
                      type="button"
                      className="db-handoff-act"
                      aria-label={t('handoffRetry')}
                      title={t('handoffRetry')}
                      onClick={event => { event.stopPropagation(); void loadHandoff(handoff.source) }}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                        <path d="M20 5v6h-6" />
                      </svg>
                    </button>
                  ) : null}
                  {handoffOn ? (
                    <button
                      type="button"
                      className="db-handoff-x"
                      aria-label={t('handoffClear')}
                      title={t('handoffClear')}
                      onClick={event => { event.stopPropagation(); clearHandoff() }}
                    >
                      ×
                    </button>
                  ) : null}
                </span>
                {handoffOpen ? (
                  <span onMouseDown={event => event.stopPropagation()}>
                    <HandoffPicker
                      t={t}
                      choice={handoffOn ? handoff.source.sessionId : 'none'}
                      sources={handoffSources}
                      onPick={pickHandoff}
                      onClose={() => setHandoffOpen(false)}
                    />
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        ) : null}
        {pendingTodo ? (
          <div className="db-todo-link" data-db="todo-link">
            <span className="db-todo-link-label">{t('todoLinkPrefix')}</span>
            <span className="db-todo-link-title" title={pendingTodo.goal}>{pendingTodo.title}</span>
            <button
              type="button"
              aria-label={t('todoUnlink')}
              title={t('todoUnlink')}
              onClick={() => setPendingTodoId('')}
            >×</button>
          </div>
        ) : null}
        <AttachmentTray items={draft.attachments} t={t} onRemove={draft.remove} />
        <BoardInput
          ref={composerInput}
          initialText={composerSeed}
          placeholder={t('composerPlaceholder')}
          label={t('composerPlaceholder')}
          className="db-composer-ta db-input"
          boxClassName="db-input-box is-flush"
          minHeight={52}
          removeQuoteLabel={t('quoteRemove')}
          find={findLabels(t)}
          onChange={(value, paragraph) => {
            setText(value)
            // A candidate token can only be typed in the paragraph being
            // edited, so the menu reads that paragraph, not the whole draft.
            triggers.scan(paragraph)
          }}
          onSubmit={send}
          onFiles={files => draft.addFiles(files)}
          onEnter={() => triggers.handleEnter()}
          onKeyDown={event => { triggers.handleKey(event) }}
        />
        {triggers.menu}
        <div className="db-composer-bar">
          {/* The attach control opens the row where the mode tabs used to sit,
              as the same + circle the Session composer puts beside its task. */}
          <AttachButton t={t} onPick={draft.pick} inputRef={draft.inputRef} onFiles={draft.addFiles} />

          <DispatchPickers
            t={t}
            models={models}
            permissions={permissions}
            model={modelChoice}
            effort={modelEffort}
            permission={permissionChoice}
            current={currentModel}
            currentPermission={currentPermission}
            permissionDefault={permissionDefault}
            request={pickerRequest}
            onModel={(value) => { setModelChoice(value); setModelEffort('') }}
            onEffort={setModelEffort}
            onPermission={setPermissionChoice}
          />

          {/* Until a workspace is picked there is nothing to continue, so the
              control stays out of the bar instead of opening an empty picker. */}
          {!workspace ? null : mode !== 'new' ? (
            <span className="db-target-wrap" onMouseDown={event => event.stopPropagation()}>
              <button
                className="db-target-btn"
                aria-label={t('targetPick')}
                title={target === null
                  ? t('targetPick')
                  : mode === 'fork'
                    ? t('targetHintFork', { title: target.displayTitle })
                    : t('targetHintContinue', { title: target.displayTitle, time: relativeTime(lastActiveOf(target), t) })}
                onClick={event => { event.stopPropagation(); setPickerOpen(value => !value) }}
              >
                <span className="db-target-btn-title">{target ? target.displayTitle : t('noTarget')}</span>
                {target ? (
                  <span className="db-target-btn-meta">
                    {relativeTime(lastActiveOf(target), t)}{targetContext ? ` · ${targetContext.percent}%` : ''}
                  </span>
                ) : null}
                <span className="db-caret">▾</span>
              </button>
              {pickerOpen ? (
                <span onMouseDown={event => event.stopPropagation()}>
                  <TargetPicker
                    t={t}
                    rows={sessionRows}
                    totalSessions={workspace?.sessionIds.length ?? 0}
                    selectedId={targetSessionId}
                    auto={autoTarget}
                    onPick={sessionId => setTargetSessionId(sessionId)}
                    onClose={() => setPickerOpen(false)}
                  />
                </span>
              ) : null}
            </span>
          ) : null}

          {hint.length > 0
            ? <span className={`db-hint${warn ? ' is-warn' : ''}`}>{hint}</span>
            : <span className="db-spacer" />}
          <button className="db-btn is-primary" disabled={!canSend} onClick={send}>{t('send')}</button>
        </div>
      </div>
      {previewOpen && handoff.status === 'ready' ? (
        <HandoffPreviewDialog
          t={t}
          title={handoff.source.title}
          text={handoff.text}
          onChange={text => setHandoff({ status: 'ready', source: handoff.source, text })}
          onRegenerate={() => { setPreviewOpen(false); void loadHandoff(handoff.source) }}
          onClose={() => setPreviewOpen(false)}
        />
      ) : null}
    </div>
  )
}

/**
 * Editable preview of the brief about to travel with a dispatch.
 *
 * The brief is built mechanically, so it can carry noise the user wants gone.
 * Editing here changes only this dispatch's text: the source Session is never
 * touched, and rebuilding restores what the extractor produced.
 */
function HandoffPreviewDialog(props: {
  t: Locale
  title: string
  text: string
  onChange: (text: string) => void
  onRegenerate: () => void
  onClose: () => void
}) {
  const { t, title, text, onChange, onRegenerate, onClose } = props

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="db-modal-mask" onMouseDown={onClose}>
      <div
        className="db-modal db-handoff-preview"
        role="dialog"
        aria-modal="true"
        aria-label={t('handoffPreviewTitle', { title })}
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="db-modal-head">
          <span className="db-modal-titles">
            <strong>{t('handoffPreviewTitle', { title })}</strong>
            <span>{t('handoffPreviewHint')}</span>
          </span>
          <span className="db-spacer" />
          <button type="button" className="db-modal-close" aria-label={t('close')} onClick={onClose}>×</button>
        </header>
        <textarea
          className="db-handoff-preview-text"
          value={text}
          onChange={event => onChange(event.target.value)}
          spellCheck={false}
        />
        <footer className="db-modal-foot">
          <button type="button" className="db-btn" onClick={onRegenerate}>{t('handoffPreviewReset')}</button>
          <span className="db-spacer" />
          <button type="button" className="db-btn is-primary" onClick={onClose}>{t('close')}</button>
        </footer>
      </div>
    </div>
  )
}

/** Stable selector for the framework's list hooks: keep their memo identity across renders. */
const selectWhole = (state: any): any => state

/** Status map used when the shell does not expose the Session status hook. */
const EMPTY_SESSION_STATUS: Map<string, any> = new Map()
const emptySessionStatus = (selector: (value: Map<string, any>) => any): any => selector(EMPTY_SESSION_STATUS)

/**
 * Task counts beside the task header's search box.
 *
 * One colored dot and a number per state replaces the sentence the header used
 * to carry: same information in less width, and the dot is the color the cards
 * already use for that state. Every card has a state, so every state with cards
 * is listed — counting only the live ones left a board of finished work with no
 * number at all. Zero buckets stay out: a dot with `0` next to it is noise.
 * Filed cards never count; a filed task is done with.
 */
function StatusTally(props: {
  t: Locale
  running: number
  waiting: number
  done: number
  failed: number
  stopped: number
}) {
  const { t, running, waiting, done, failed, stopped } = props
  const buckets: { status: Status; value: number }[] = [
    { status: 'running', value: running },
    { status: 'needs-input', value: waiting },
    { status: 'done', value: done },
    { status: 'failed', value: failed },
    { status: 'stopped', value: stopped },
  ]
  const shown = buckets.filter(bucket => bucket.value > 0)
  if (shown.length === 0) return null
  return (
    <span className="db-tally">
      {shown.map(bucket => {
        const label = statusLabel(bucket.status, t)
        return (
          <span className="db-tally-item" key={bucket.status} role="img" aria-label={`${label} ${bucket.value}`} title={`${label} ${bucket.value}`}>
            <span className={`db-dot ${statusClass(bucket.status)}`} aria-hidden />
            <span className="db-tally-value" aria-hidden>{bucket.value}</span>
          </span>
        )
      })}
    </span>
  )
}

/** Status-filter glyph: a funnel, the shell's filter affordance. */
function FilterGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 5h16l-6 7v6l-4 2v-8Z" />
    </svg>
  )
}

/** Status buckets in the order the filter lists them. */
const STATUS_FILTERS: StatusFilter[] = ['all', 'running', 'needs-input', 'done', 'failed', 'stopped']

/**
 * Caption of one task status, shared by the filter trigger and its rows.
 * @param value - the bucket name.
 * @param t - locale lookup.
 * @returns the localized label.
 */
function statusFilterLabel(value: StatusFilter, t: Locale): string {
  if (value === 'all') return t('statusAll')
  if (value === 'running') return t('running')
  if (value === 'needs-input') return t('needsInput')
  if (value === 'done') return t('done')
  if (value === 'failed') return t('failed')
  return t('stopped')
}

/**
 * Task-status filter beside the feed header's search box.
 *
 * It reuses the picker used by the composer controls instead of a native
 * `<select>`: the native list is drawn by the operating system and looked
 * unlike every other menu in the panel.
 */
function StatusFilterPicker(props: { t: Locale; value: StatusFilter; onChange: (value: StatusFilter) => void }) {
  const { t, value, onChange } = props
  const [open, setOpen] = useState(false)
  return (
    <ControlPicker
      t={t}
      label={t('taskFilter')}
      glyph={<FilterGlyph />}
      value={statusFilterLabel(value, t)}
      hideLabel
      open={open}
      onOpenChange={setOpen}
    >
      {(close) => (
        <div className="db-popup-list">
          {STATUS_FILTERS.map(item => (
            <PickerOption
              key={item}
              active={item === value}
              title={statusFilterLabel(item, t)}
              onPick={() => { onChange(item); close() }}
            />
          ))}
        </div>
      )}
    </ControlPicker>
  )
}

/** One status block of the workspace filter: its bucket and the workspaces in it. */
interface WorkspaceTagGroup {
  status: WorkspaceTagState
  workspaces: WorkspaceRow[]
}

/** One ordered workspace tag: the workspace row and the state its tag shows. */
interface WorkspaceTagEntry {
  workspace: WorkspaceRow
  status: WorkspaceTagState
}

/**
 * Caption of one workspace status bucket, in the tag strip and its dropdown.
 * @param status - the bucket.
 * @param t - locale lookup.
 * @returns the localized block name.
 */
function workspaceTagLabel(status: WorkspaceTagState, t: Locale): string {
  if (status === 'needs-input') return t('workspaceTagNeedsInput')
  if (status === 'running') return t('workspaceTagRunning')
  if (status === 'failed') return t('workspaceTagFailed')
  if (status === 'done') return t('workspaceTagDone')
  if (status === 'idle') return t('workspaceTagIdle')
  return t('workspaceTagStopped')
}

/** Status-dot class of a workspace bucket; same palette as the task cards. */
function workspaceTagDotClass(status: WorkspaceTagState): string {
  if (status === 'needs-input') return 'is-warn'
  if (status === 'running') return 'is-running'
  if (status === 'failed') return 'is-error'
  if (status === 'done') return 'is-ok'
  return ''
}

/**
 * One workspace tag in the status strip or its dropdown.
 *
 * Colour tells the workspace's highest task status; clicking toggles the
 * workspace in the same multi-select filter the workspace cards use.
 */
function WorkspaceStatusTag(props: {
  t: Locale
  workspace: WorkspaceRow
  status: WorkspaceTagState
  selected: boolean
  where: 'strip' | 'panel' | 'order'
  onToggle: () => void
}) {
  const { t, workspace, status, selected, where, onToggle } = props
  const label = workspaceLabel(workspace)
  const className = `db-wstag is-${status}${selected ? ' is-selected' : ''}${where === 'panel' ? ' is-panel' : ''}${where === 'order' ? ' is-order' : ''}`
  const db = where === 'order' ? 'ws-order-tag' : where === 'panel' ? 'ws-filter-tag' : 'workspace-status-tag'
  return (
    <button
      type="button"
      className={className}
      data-db={db}
      data-workspace-id={workspace.workspaceId}
      data-status={status}
      aria-pressed={selected}
      title={`${label} · ${workspaceTagLabel(status, t)}`}
      onClick={onToggle}
    >
      <span className={`db-dot ${workspaceTagDotClass(status)}`} aria-hidden />
      <span className="db-wstag-name">{label}</span>
      {status === 'stopped' ? <span className="db-wstag-state" aria-hidden>{t('workspaceTagStopped')}</span> : null}
      <span className="db-wstag-check" aria-hidden>✓</span>
    </button>
  )
}

/** The horizontal scroll state of the always-visible workspace tag row. */
interface WorkspaceTagScrollState {
  overflow: boolean
  max: number
  left: number
  clientWidth: number
  scrollWidth: number
}

const EMPTY_WORKSPACE_TAG_SCROLL: WorkspaceTagScrollState = {
  overflow: false,
  max: 0,
  left: 0,
  clientWidth: 0,
  scrollWidth: 0,
}

/** Read the tag row's horizontal scroll geometry after a scroll or resize. */
function readWorkspaceTagScroll(node: HTMLElement): WorkspaceTagScrollState {
  const max = Math.max(0, Math.round(node.scrollWidth - node.clientWidth))
  return {
    overflow: max > 0,
    max,
    left: Math.max(0, Math.min(max, Math.round(node.scrollLeft))),
    clientWidth: node.clientWidth,
    scrollWidth: node.scrollWidth,
  }
}

/** Width of the tiny scroll thumb; at least 20px so its drag target stays usable. */
function workspaceTagThumbWidth(scroll: WorkspaceTagScrollState): number {
  if (!scroll.overflow || scroll.clientWidth <= 0) return 0
  return Math.min(
    scroll.clientWidth,
    Math.max(20, Math.round(scroll.clientWidth * scroll.clientWidth / Math.max(1, scroll.scrollWidth))),
  )
}

/**
 * Status tag strip beside the task layout tabs.
 *
 * The strip is always on screen and shows every workspace, not only those
 * selected in the card filter: a flat row of tags coloured by each workspace's
 * highest unfiled-task status, two global controls (全选 / 清空), and a ▾ that
 * is always present and opens the grouped, scrollable panel. Without a manual
 * order the tags sort by recent use and use frequency; the panel's all-tag
 * module drags them into a manual order that replaces that default.
 * Every control edits the same workspace filter as the workspace cards. The
 * stats come from all unfiled tasks, never from the search/status subset.
 * The tag row can be dragged wider (remembered, 200px floor, capped by the
 * title bar's spare room); an overflowing row keeps a slim scrollbar beneath
 * the chips instead of covering them.
 */
function WorkspaceStatusStrip(props: {
  t: Locale
  orderedTags: readonly WorkspaceTagEntry[]
  groups: readonly WorkspaceTagGroup[]
  filterIds: readonly string[]
  tagWidth?: number
  manualOrder?: readonly string[]
  onToggle: (workspaceId: string) => void
  onSetFilter: (ids: readonly string[]) => void
  onTagWidth: (width: number) => void
  onReorder: (ids: readonly string[]) => void
  onResetOrder: () => void
}) {
  const { t, orderedTags, groups, filterIds, tagWidth, manualOrder, onToggle, onSetFilter, onTagWidth, onReorder, onResetOrder } = props
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement | null>(null)
  const tagBoxRef = useRef<HTMLSpanElement | null>(null)
  const tagsRef = useRef<HTMLSpanElement | null>(null)
  const tagsId = React.useId()
  const allIds = useMemo(
    () => orderedTags.map(entry => entry.workspace.workspaceId),
    [orderedTags],
  )
  const filterSet = useMemo(() => new Set(filterIds), [filterIds])
  const selectedCount = allIds.reduce((count, id) => count + (filterSet.has(id) ? 1 : 0), 0)
  const allSelected = allIds.length > 0 && selectedCount === allIds.length
  const noSelection = selectedCount === 0
  const manualActive = manualOrder !== undefined && manualOrder.length > 0
  const [orderDrag, setOrderDrag] = useState<{ id: string; overId: string | null; after: boolean } | null>(null)

  const [tagScroll, setTagScroll] = useState<WorkspaceTagScrollState>(EMPTY_WORKSPACE_TAG_SCROLL)
  const [tagMax, setTagMax] = useState<number | null>(null)
  const [draftWidth, setDraftWidth] = useState<number | undefined>(tagWidth)
  const [resizing, setResizing] = useState(false)
  const [layoutTick, setLayoutTick] = useState(0)
  const draftWidthRef = useRef(draftWidth)
  draftWidthRef.current = draftWidth
  const onTagWidthRef = useRef(onTagWidth)
  onTagWidthRef.current = onTagWidth
  const resizeRef = useRef<{ startX: number; startWidth: number; max: number } | null>(null)
  const scrollDragRef = useRef<{ startX: number; startLeft: number; max: number; travel: number } | null>(null)
  const clampedWidth = draftWidth === undefined
    ? undefined
    : clampWorkspaceTagWidth(draftWidth, tagMax ?? WORKSPACE_TAG_MAX_WIDTH)
  const shownWidth = clampedWidth ?? (tagScroll.clientWidth > 0 ? tagScroll.clientWidth : undefined)
  const thumbWidth = workspaceTagThumbWidth(tagScroll)
  const thumbLeft = tagScroll.max > 0
    ? Math.round(tagScroll.left / tagScroll.max * Math.max(0, tagScroll.clientWidth - thumbWidth))
    : 0

  /**
   * Measure the most this tag row can grow without pushing the task title
   * bar's right-hand controls. Read the flex spacer with the row at its 200px
   * floor: if the remembered width is already too wide (a wider window was
   * used before), the spacer alone has no room to measure from.
   */
  const measureTagRoom = (): number => {
    const box = tagBoxRef.current
    const tags = tagsRef.current
    if (box === null || tags === null) return WORKSPACE_TAG_MAX_WIDTH
    const head = box.closest('.db-zone-head')
    if (head === null) return WORKSPACE_TAG_MAX_WIDTH
    const spacer = Array.from(head.children)
      .find(child => child.classList.contains('db-spacer')) as HTMLElement | undefined
    if (spacer === undefined) return WORKSPACE_TAG_MAX_WIDTH
    const savedWidth = box.style.width
    box.style.width = `${WORKSPACE_TAG_MIN_WIDTH}px`
    const room = box.getBoundingClientRect().width + spacer.getBoundingClientRect().width
    box.style.width = savedWidth
    return clampWorkspaceTagWidth(room, WORKSPACE_TAG_MAX_WIDTH)
  }

  const sameTagScroll = (left: WorkspaceTagScrollState, right: WorkspaceTagScrollState): boolean => (
    left.overflow === right.overflow
    && left.max === right.max
    && left.left === right.left
    && left.clientWidth === right.clientWidth
    && left.scrollWidth === right.scrollWidth
  )

  /** Sync the custom bar from the real scroll viewport. */
  const syncTagScroll = (): void => {
    const node = tagsRef.current
    if (node === null) return
    const next = readWorkspaceTagScroll(node)
    setTagScroll(previous => sameTagScroll(previous, next) ? previous : next)
  }

  useLayoutEffect(() => {
    const tags = tagsRef.current
    if (tags === null) return
    const nextMax = measureTagRoom()
    setTagMax(previous => previous === nextMax ? previous : nextMax)
    const nextScroll = readWorkspaceTagScroll(tags)
    setTagScroll(previous => sameTagScroll(previous, nextScroll) ? previous : nextScroll)
  }, [groups, filterIds, clampedWidth, tagMax, layoutTick])

  useEffect(() => {
    const bump = (): void => setLayoutTick(value => value + 1)
    window.addEventListener('resize', bump)
    const head = root.current?.closest('.db-zone-head') ?? null
    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined' && head !== null) {
      observer = new ResizeObserver(bump)
      observer.observe(head)
    }
    return () => {
      window.removeEventListener('resize', bump)
      observer?.disconnect()
    }
  }, [])

  useEffect(() => { setDraftWidth(tagWidth) }, [tagWidth])

  useEffect(() => () => {
    if (resizeRef.current === null) return
    resizeRef.current = null
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (draftWidthRef.current !== undefined) onTagWidthRef.current(draftWidthRef.current)
  }, [])

  const beginResize = (event: React.PointerEvent<HTMLSpanElement>): void => {
    if (event.button !== 0) return
    const tags = tagsRef.current
    if (tags === null) return
    event.preventDefault()
    const max = measureTagRoom()
    const startWidth = clampWorkspaceTagWidth(tags.getBoundingClientRect().width, max)
    resizeRef.current = { startX: event.clientX, startWidth, max }
    draftWidthRef.current = startWidth
    setDraftWidth(startWidth)
    setResizing(true)
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* jsdom has no capture */ }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  const moveResize = (event: React.PointerEvent<HTMLSpanElement>): void => {
    const drag = resizeRef.current
    if (drag === null) return
    const next = clampWorkspaceTagWidth(drag.startWidth + (event.clientX - drag.startX), drag.max)
    if (next === draftWidthRef.current) return
    draftWidthRef.current = next
    setDraftWidth(next)
  }

  const endResize = (): void => {
    if (resizeRef.current === null) return
    resizeRef.current = null
    setResizing(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (draftWidthRef.current !== undefined) onTagWidthRef.current(draftWidthRef.current)
  }

  const onResizeKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.shiftKey ? 40 : 10
    const current = shownWidth ?? WORKSPACE_TAG_MIN_WIDTH
    const next = clampWorkspaceTagWidth(current + (event.key === 'ArrowRight' ? step : -step), measureTagRoom())
    draftWidthRef.current = next
    setDraftWidth(next)
    onTagWidthRef.current(next)
  }

  const beginScrollDrag = (event: React.PointerEvent<HTMLSpanElement>): void => {
    if (event.button !== 0) return
    const node = tagsRef.current
    if (node === null) return
    event.preventDefault()
    const thumb = workspaceTagThumbWidth(tagScroll)
    const travel = Math.max(0, tagScroll.clientWidth - thumb)
    if (travel <= 0) return
    const clickedThumb = event.target instanceof Element
      && event.target.classList.contains('db-wsstrip-scroll-thumb')
    if (!clickedThumb) {
      const rect = event.currentTarget.getBoundingClientRect()
      const ratio = (event.clientX - rect.left - thumb / 2) / travel
      node.scrollLeft = Math.max(0, Math.min(tagScroll.max, ratio * tagScroll.max))
    }
    scrollDragRef.current = { startX: event.clientX, startLeft: node.scrollLeft, max: tagScroll.max, travel }
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* jsdom has no capture */ }
  }

  const moveScrollDrag = (event: React.PointerEvent<HTMLSpanElement>): void => {
    const drag = scrollDragRef.current
    const node = tagsRef.current
    if (drag === null || node === null) return
    node.scrollLeft = drag.startLeft + (event.clientX - drag.startX) * (drag.max / drag.travel)
    syncTagScroll()
  }

  const endScrollDrag = (): void => { scrollDragRef.current = null }

  const onScrollKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>): void => {
    const node = tagsRef.current
    if (node === null) return
    const max = Math.max(0, node.scrollWidth - node.clientWidth)
    let next: number | null = null
    if (event.key === 'ArrowLeft') next = node.scrollLeft - 24
    else if (event.key === 'ArrowRight') next = node.scrollLeft + 24
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = max
    else if (event.key === 'PageUp') next = node.scrollLeft - Math.max(24, node.clientWidth * 0.8)
    else if (event.key === 'PageDown') next = node.scrollLeft + Math.max(24, node.clientWidth * 0.8)
    if (next === null) return
    event.preventDefault()
    node.scrollLeft = Math.max(0, Math.min(max, next))
    syncTagScroll()
  }

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event: MouseEvent): void => {
      const target = event.target
      if (target instanceof Node && root.current?.contains(target) === true) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  /** Start dragging one all-workspaces row by its grip. */
  const beginOrderDrag = (event: React.DragEvent<HTMLElement>, id: string): void => {
    try {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', id)
    } catch {
      // A synthetic drag may not carry a DataTransfer; the drag state below is
      // what actually decides the move.
    }
    setOrderDrag({ id, overId: null, after: false })
  }

  /** Decide before/after from the halfway line of the hovered row. */
  const orderDropAfter = (event: React.DragEvent<HTMLElement>): boolean => {
    const rect = event.currentTarget.getBoundingClientRect()
    return event.clientY >= rect.top + rect.height / 2
  }

  const overOrderRow = (event: React.DragEvent<HTMLDivElement>, id: string): void => {
    if (orderDrag === null || orderDrag.id === id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const after = orderDropAfter(event)
    if (orderDrag.overId === id && orderDrag.after === after) return
    setOrderDrag({ ...orderDrag, overId: id, after })
  }

  const dropOrderRow = (event: React.DragEvent<HTMLDivElement>, id: string): void => {
    if (orderDrag === null || orderDrag.id === id) return
    event.preventDefault()
    const after = orderDrag.overId === id ? orderDrag.after : orderDropAfter(event)
    onReorder(moveWorkspaceTag(allIds, orderDrag.id, id, after))
    setOrderDrag(null)
  }

  return (
    <span className={`db-wsstrip${open ? ' is-open' : ''}${resizing ? ' is-resizing' : ''}`} data-db="workspace-status-strip" ref={root}>
      <span className="db-wsstrip-label">{t('workspacesZone')}</span>
      <span
        className="db-wsstrip-tagbox"
        ref={tagBoxRef}
        style={clampedWidth === undefined ? undefined : { width: `${clampedWidth}px`, maxWidth: `${clampedWidth}px` }}
      >
        <span className="db-wsstrip-tags" id={tagsId} ref={tagsRef} onScroll={syncTagScroll}>
          {orderedTags.length === 0 ? (
            <span className="db-wsstrip-empty">{t('workspaceTagEmpty')}</span>
          ) : orderedTags.map(entry => (
            <WorkspaceStatusTag
              key={`strip:${entry.workspace.workspaceId}`}
              t={t}
              workspace={entry.workspace}
              status={entry.status}
              selected={filterSet.has(entry.workspace.workspaceId)}
              where="strip"
              onToggle={() => onToggle(entry.workspace.workspaceId)}
            />
          ))}
        </span>
        {tagScroll.overflow ? (
          <span
            className="db-wsstrip-scroll"
            role="scrollbar"
            aria-orientation="horizontal"
            aria-label={t('wsFilterScroll')}
            aria-controls={tagsId}
            aria-valuemin={0}
            aria-valuemax={tagScroll.max}
            aria-valuenow={tagScroll.left}
            tabIndex={0}
            onPointerDown={beginScrollDrag}
            onPointerMove={moveScrollDrag}
            onPointerUp={endScrollDrag}
            onPointerCancel={endScrollDrag}
            onKeyDown={onScrollKeyDown}
          >
            <span
              className="db-wsstrip-scroll-thumb"
              aria-hidden
              style={{ width: `${thumbWidth}px`, transform: `translateX(${thumbLeft}px)` }}
            />
          </span>
        ) : null}
      </span>
      <span
        className="db-wsstrip-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label={t('wsFilterResize')}
        title={t('wsFilterResize')}
        aria-controls={tagsId}
        aria-valuemin={WORKSPACE_TAG_MIN_WIDTH}
        aria-valuemax={tagMax ?? WORKSPACE_TAG_MAX_WIDTH}
        aria-valuenow={shownWidth === undefined ? undefined : Math.round(shownWidth)}
        tabIndex={0}
        onPointerDown={beginResize}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onKeyDown={onResizeKeyDown}
      />
      <span className="db-wsstrip-rule" aria-hidden />
      <button
        type="button"
        className="db-wsstrip-btn"
        data-db="ws-filter-all"
        disabled={allSelected || allIds.length === 0}
        onClick={() => onSetFilter(allIds)}
      >{t('wsFilterAll')}</button>
      <button
        type="button"
        className="db-wsstrip-btn"
        data-db="ws-filter-clear"
        disabled={noSelection}
        onClick={() => onSetFilter([])}
      >{t('wsFilterClear')}</button>
      <span className="db-wsstrip-morewrap">
        <button
          type="button"
          className="db-wsstrip-more"
          data-db="ws-filter-more"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${t('wsFilterPanel')} · ${selectedCount}/${allIds.length}`}
          title={t('wsFilterPanelHint')}
          onClick={() => setOpen(value => !value)}
        >
          <span className="db-wsstrip-count" aria-hidden>{selectedCount}/{allIds.length}</span>
          <svg className="db-wsstrip-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
          </svg>
        </button>
        {open ? (
          <div className="db-wsdrop" role="dialog" aria-label={t('wsFilterPanel')} data-db="ws-filter-panel">
            <header className="db-wsdrop-headbar">
              <span className="db-wsdrop-headtitle">{t('wsFilterPanelTitle')}</span>
              <span className="db-wsdrop-headsub">{t('wsFilterPanelSub')}</span>
              <button
                type="button"
                className="db-wsdrop-close"
                aria-label={t('close')}
                onClick={() => setOpen(false)}
              >
                <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
                  <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
                </svg>
              </button>
            </header>
            <div className="db-wsdrop-scroll">
              {orderedTags.length > 0 ? (
                <section className="db-wsorder" data-db="ws-order-module" aria-label={t('wsOrderTitle')}>
                  <header className="db-wsorder-head">
                    <span className="db-wsorder-title">{t('wsOrderTitle')}</span>
                    <span className="db-wsorder-count">{orderedTags.length}</span>
                    <span className="db-spacer" />
                    {manualActive ? (
                      <button
                        type="button"
                        className="db-wsdrop-act"
                        data-db="ws-order-reset"
                        title={t('wsOrderResetHint')}
                        onClick={onResetOrder}
                      >{t('wsOrderReset')}</button>
                    ) : null}
                  </header>
                  <p className="db-wsorder-hint">{manualActive ? t('wsOrderManualHint') : t('wsOrderHint')}</p>
                  <ol className="db-wsorder-list">
                    {orderedTags.map(entry => {
                      const id = entry.workspace.workspaceId
                      const dragging = orderDrag?.id === id
                      const drop = orderDrag?.overId === id
                        ? (orderDrag.after ? ' is-drop-after' : ' is-drop-before')
                        : ''
                      return (
                        <li
                          key={`order:${id}`}
                          className={`db-wsorder-row${dragging ? ' is-dragging' : ''}${drop}`}
                          data-db="ws-order-row"
                          data-workspace-id={id}
                          onDragOver={event => overOrderRow(event, id)}
                          onDrop={event => dropOrderRow(event, id)}
                        >
                          <span
                            className="db-wsorder-grip"
                            role="img"
                            aria-label={t('wsOrderDrag')}
                            title={t('wsOrderDrag')}
                            draggable
                            onDragStart={event => beginOrderDrag(event, id)}
                            onDragEnd={() => setOrderDrag(null)}
                          >
                            <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden>
                              <circle cx="2.5" cy="2.5" r="1.3" /><circle cx="7.5" cy="2.5" r="1.3" />
                              <circle cx="2.5" cy="7" r="1.3" /><circle cx="7.5" cy="7" r="1.3" />
                              <circle cx="2.5" cy="11.5" r="1.3" /><circle cx="7.5" cy="11.5" r="1.3" />
                            </svg>
                          </span>
                          <WorkspaceStatusTag
                            t={t}
                            workspace={entry.workspace}
                            status={entry.status}
                            selected={filterSet.has(id)}
                            where="order"
                            onToggle={() => onToggle(id)}
                          />
                        </li>
                      )
                    })}
                  </ol>
                </section>
              ) : null}
              {groups.length === 0 ? (
                <div className="db-wsdrop-empty">{t('workspaceTagEmpty')}</div>
              ) : groups.map(group => {
                const ids = group.workspaces.map(workspace => workspace.workspaceId)
                const selectedInGroup = ids.reduce((count, id) => count + (filterSet.has(id) ? 1 : 0), 0)
                return (
                  <section
                    key={group.status}
                    className="db-wsdrop-group"
                    data-db="ws-filter-group"
                    data-status={group.status}
                  >
                    <header className="db-wsdrop-head">
                      <span className={`db-wsdrop-title is-${group.status}`}>
                        <span className={`db-dot ${workspaceTagDotClass(group.status)}`} aria-hidden />
                        {workspaceTagLabel(group.status, t)}
                        <span className="db-wsdrop-count">{group.workspaces.length}</span>
                      </span>
                      <span className="db-spacer" />
                      <button
                        type="button"
                        className="db-wsdrop-act"
                        data-db="ws-group-all"
                        disabled={selectedInGroup === ids.length && selectedCount === ids.length}
                        onClick={() => onSetFilter(ids)}
                      >{t('wsFilterAll')}</button>
                      <button
                        type="button"
                        className="db-wsdrop-act"
                        data-db="ws-group-clear"
                        disabled={selectedInGroup === 0}
                        onClick={() => onSetFilter(removeWorkspaceFilterIds(filterIds, ids))}
                      >{t('wsFilterClear')}</button>
                    </header>
                    <div className="db-wsdrop-list">
                      {group.workspaces.map(workspace => (
                        <WorkspaceStatusTag
                          key={`panel:${workspace.workspaceId}`}
                          t={t}
                          workspace={workspace}
                          status={group.status}
                          selected={filterSet.has(workspace.workspaceId)}
                          where="panel"
                          onToggle={() => onToggle(workspace.workspaceId)}
                        />
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
            <footer className="db-wsdrop-foot">
              <span className="db-wsdrop-total">{t('wsFilterSelected', { selected: selectedCount, total: allIds.length })}</span>
              <span className="db-spacer" />
              <button
                type="button"
                className="db-wsdrop-footbtn"
                data-db="ws-filter-foot-all"
                disabled={allSelected || allIds.length === 0}
                onClick={() => onSetFilter(allIds)}
              >{t('wsFilterAll')}</button>
              <button
                type="button"
                className="db-wsdrop-footbtn"
                data-db="ws-filter-foot-clear"
                disabled={noSelection}
                onClick={() => onSetFilter([])}
              >{t('wsFilterClear')}</button>
            </footer>
          </div>
        ) : null}
      </span>
    </span>
  )
}

// ---------------------------------------------------------------------------
// Workspace management (create, rename, attached directories, remove)
// ---------------------------------------------------------------------------

/** Which workspace dialog is open, and the row it acts on. */
type WorkspaceDialogState =
  | { kind: 'create' }
  | { kind: 'rename'; workspaceId: string; title: string }
  | { kind: 'roots'; workspaceId: string; title: string; path: string }
  | { kind: 'remove'; workspaceId: string; title: string; path: string; running: number; cards: number }

/** Last path segment of an absolute path, for a default display name. */
function mainNameOf(path: string): string {
  const parts = path.split(/[\\/]+/).filter(part => part.length > 0)
  return parts.length === 0 ? path : parts[parts.length - 1]
}

/** Shared modal chassis for the workspace dialogs. */
function BoardModal(props: {
  t: Locale
  title: string
  subtitle?: string
  width?: number
  children: React.ReactNode
  footer: React.ReactNode
  onClose: () => void
}) {
  const { t, title, subtitle, width, children, footer, onClose } = props
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="db-modal-mask" onMouseDown={onClose}>
      <div
        className="db-modal db-ws-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={width === undefined ? undefined : { width }}
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="db-modal-head">
          <span className="db-modal-titles">
            <strong>{title}</strong>
            {subtitle === undefined ? null : <span>{subtitle}</span>}
          </span>
          <span className="db-spacer" />
          <button type="button" className="db-modal-close" aria-label={t('close')} onClick={onClose}>×</button>
        </header>
        <div className="db-ws-form">{children}</div>
        <footer className="db-modal-foot">{footer}</footer>
      </div>
    </div>
  )
}

/**
 * Split an absolute path into the directory it names and the path above it.
 *
 * The row shows them on separate lines: the last segment identifies the
 * directory, while the parent keeps two directories with the same name apart.
 * @param path - absolute directory path as the Host stored it.
 * @returns the final segment and its parent; the parent is empty for a bare name.
 */
function splitDirectoryPath(path: string): { name: string; parent: string } {
  const trimmed = path.replace(/[\\/]+$/, '')
  const at = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  if (at < 0) return { name: path, parent: '' }
  const separator = trimmed[at]
  const name = trimmed.slice(at + 1)
  if (name.length === 0) return { name: trimmed, parent: '' }
  const above = trimmed.slice(0, at)
  return { name, parent: /^[A-Za-z]:$/.test(above) ? `${above}${separator}` : above }
}

/** Attached-directory editor shared by the create and directory dialogs. */
function RootsField(props: {
  t: Locale
  value: WorkspaceRoot[]
  onChange: (next: WorkspaceRoot[]) => void
  onAdd: () => void
  hint?: string
}) {
  const { t, value, onChange, onAdd, hint } = props
  const setMode = (index: number, mode: 'rw' | 'ro'): void => {
    onChange(value.map((entry, at) => (at === index ? { ...entry, mode } : entry)))
  }
  const remove = (index: number): void => {
    onChange(value.filter((_, at) => at !== index))
  }
  return (
    <div className="db-field">
      <span className="db-field-label">{t('wsExtraDirs')}</span>
      {value.length === 0 ? null : (
        <div className="db-dir-list">
          {value.map((entry, index) => {
            const { name, parent } = splitDirectoryPath(entry.path)
            return (
              <div className="db-dir-row" key={`${entry.path}:${index}`}>
                <span className="db-dir-glyph" aria-hidden><FolderGlyph size={13} /></span>
                <span className="db-dir-text">
                  <span className="db-dir-name" title={entry.path}>{name}</span>
                  {parent.length === 0 ? null : (
                    <span className="db-dir-path" title={entry.path}><bdi dir="ltr">{parent}</bdi></span>
                  )}
                </span>
                <span className="db-dir-modes" role="group" aria-label={t('wsRootMode')}>
                  <button
                    type="button"
                    className={`db-dir-mode${entry.mode === 'rw' ? ' is-active' : ''}`}
                    aria-pressed={entry.mode === 'rw'}
                    title={t('wsRootRwHint')}
                    onClick={() => setMode(index, 'rw')}
                  >{t('wsRootRw')}</button>
                  <button
                    type="button"
                    className={`db-dir-mode${entry.mode === 'ro' ? ' is-active' : ''}`}
                    aria-pressed={entry.mode === 'ro'}
                    title={t('wsRootRoHint')}
                    onClick={() => setMode(index, 'ro')}
                  >{t('wsRootRo')}</button>
                </span>
                <button
                  type="button"
                  className="db-dir-remove"
                  aria-label={t('wsRemoveDir')}
                  title={t('wsRemoveDir')}
                  onClick={() => remove(index)}
                >×</button>
              </div>
            )
          })}
        </div>
      )}
      <div className="db-dir-add">
        <button type="button" className="db-dir-add-btn" onClick={onAdd}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t('wsAddDir')}
        </button>
      </div>
      <span className="db-field-hints">
        <span className="db-field-hint">{hint ?? t('wsExtraDirHint')}</span>
        <span className="db-field-hint">{t('wsScopeHint')}</span>
      </span>
    </div>
  )
}

/** Create one workspace: main directory, optional name, optional attached directories. */
function WorkspaceCreateDialog(props: { t: Locale; board: Board; onClose: () => void }) {
  const { t, board, onClose } = props
  const [path, setPath] = useState('')
  const [title, setTitle] = useState('')
  const [roots, setRoots] = useState<WorkspaceRoot[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /** Set when the Workspace exists but its directories failed to save. */
  const [retryPath, setRetryPath] = useState<string | null>(null)
  const mainRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => { mainRef.current?.focus() }, [])

  const pickMain = async (): Promise<void> => {
    const picked = await board.pickDirectory()
    if (!picked.ok) {
      if (picked.reason === 'unavailable') setError(t('errPickerUnavailable'))
      return
    }
    setPath(picked.path)
    setError('')
  }

  const addRoot = async (): Promise<void> => {
    const picked = await board.pickDirectory()
    if (!picked.ok) {
      if (picked.reason === 'unavailable') setError(t('errPickerUnavailable'))
      return
    }
    if (picked.path === path.trim()) {
      setError(t('errRootSame'))
      return
    }
    if (roots.some(entry => entry.path === picked.path)) return
    setRoots([...roots, { path: picked.path, mode: 'rw' }])
    setError('')
  }

  const submit = async (): Promise<void> => {
    if (busy) return
    if (retryPath !== null) {
      setBusy(true)
      const saved = await board.saveWorkspaceRoots(retryPath, roots)
      setBusy(false)
      if (!saved.ok) {
        setError(saved.message)
        return
      }
      board.selectWorkspace(board.workspaceIdByPath(retryPath))
      board.notify(t('wsDirsSaved', { n: roots.length }))
      onClose()
      return
    }
    if (path.trim().length === 0) {
      setError(t('errInvalidPath'))
      return
    }
    setBusy(true)
    const result = await board.createWorkspace({ path, title, roots })
    setBusy(false)
    if (result.ok) {
      board.selectWorkspace(result.workspaceId ?? null)
      board.notify(result.created === false
        ? t('wsExisted')
        : t('wsCreated', { name: title.trim().length > 0 ? title.trim() : mainNameOf(path) }))
      onClose()
      return
    }
    if (result.workspacePath !== undefined) setRetryPath(result.workspacePath)
    setError(result.message)
  }

  return (
    <BoardModal
      t={t}
      title={t('wsNew')}
      subtitle={t('wsNewHint')}
      width={520}
      onClose={onClose}
      footer={(
        <>
          <span className="db-ws-form-error" role="status">{error}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="db-btn is-primary" disabled={busy} onClick={() => { void submit() }}>
            {retryPath === null ? t('wsCreate') : t('wsRetryDirs')}
          </button>
        </>
      )}
    >
      <div className="db-field">
        <span className="db-field-label">{t('wsMainDir')}</span>
        <div className="db-field-row">
          <input
            ref={mainRef}
            className="db-text-input"
            value={path}
            placeholder="/absolute/path/to/project"
            spellCheck={false}
            onChange={(event) => { setPath(event.target.value); setError('') }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
              }
            }}
          />
          <button type="button" className="db-btn" onClick={() => { void pickMain() }}>{t('wsPickDir')}</button>
        </div>
        <span className="db-field-hint">{t('wsMainDirHint')}</span>
      </div>
      <div className="db-field">
        <span className="db-field-label">{t('wsDisplayName')}</span>
        <input
          className="db-text-input"
          value={title}
          placeholder={mainNameOf(path)}
          onChange={event => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void submit()
            }
          }}
        />
      </div>
      <RootsField t={t} value={roots} onChange={setRoots} onAdd={() => { void addRoot() }} />
    </BoardModal>
  )
}

/** Rename one workspace; the directory never moves. */
function WorkspaceRenameDialog(props: { t: Locale; board: Board; workspaceId: string; title: string; onClose: () => void }) {
  const { t, board, workspaceId, title, onClose } = props
  const [value, setValue] = useState(title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const submit = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const result = await board.renameWorkspace(workspaceId, value)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    board.notify(t('wsRenamed', { name: value.trim() }))
    onClose()
  }

  return (
    <BoardModal
      t={t}
      title={t('wsRenameTitle')}
      onClose={onClose}
      footer={(
        <>
          <span className="db-ws-form-error" role="status">{error}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="db-btn is-primary" disabled={busy} onClick={() => { void submit() }}>{t('save')}</button>
        </>
      )}
    >
      <div className="db-field">
        <span className="db-field-label">{t('wsDisplayName')}</span>
        <input
          ref={inputRef}
          className="db-text-input"
          value={value}
          onChange={(event) => { setValue(event.target.value); setError('') }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void submit()
            }
          }}
        />
        <span className="db-field-hint">{t('wsRenameHint')}</span>
      </div>
    </BoardModal>
  )
}

/** Edit the directories attached to one existing workspace. */
function WorkspaceRootsDialog(props: { t: Locale; board: Board; path: string; title: string; onClose: () => void }) {
  const { t, board, path, title, onClose } = props
  const [roots, setRoots] = useState<WorkspaceRoot[]>(() => board.workspaceRoots(path).map(entry => ({ ...entry })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const addRoot = async (): Promise<void> => {
    const picked = await board.pickDirectory()
    if (!picked.ok) {
      if (picked.reason === 'unavailable') setError(t('errPickerUnavailable'))
      return
    }
    if (picked.path === path) {
      setError(t('errRootSame'))
      return
    }
    if (roots.some(entry => entry.path === picked.path)) return
    setRoots([...roots, { path: picked.path, mode: 'rw' }])
    setError('')
  }

  const submit = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const result = await board.saveWorkspaceRoots(path, roots)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    board.notify(t('wsDirsSaved', { n: roots.length }))
    onClose()
  }

  return (
    <BoardModal
      t={t}
      title={t('wsDirsTitle', { name: title })}
      subtitle={path}
      width={520}
      onClose={onClose}
      footer={(
        <>
          <span className="db-ws-form-error" role="status">{error}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="db-btn is-primary" disabled={busy} onClick={() => { void submit() }}>{t('save')}</button>
        </>
      )}
    >
      <RootsField t={t} value={roots} onChange={setRoots} onAdd={() => { void addRoot() }} hint={t('wsDirsTakeEffectHint')} />
    </BoardModal>
  )
}

/** Confirm removing one workspace from the list. */
function WorkspaceRemoveDialog(props: {
  t: Locale
  board: Board
  workspaceId: string
  title: string
  running: number
  cards: number
  onClose: () => void
}) {
  const { t, board, workspaceId, title, running, cards, onClose } = props
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const result = await board.removeWorkspace(workspaceId)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    board.notify(t('wsRemoved', { name: title }))
    onClose()
  }

  return (
    <BoardModal
      t={t}
      title={t('wsRemoveTitle', { name: title })}
      onClose={onClose}
      footer={(
        <>
          <span className="db-ws-form-error" role="status">{error}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="db-btn is-primary is-danger-solid" disabled={busy} onClick={() => { void submit() }}>
            {t('wsRemove')}
          </button>
        </>
      )}
    >
      <p className="db-ws-confirm-text">{t('wsRemoveDesc')}</p>
      {running > 0 || cards > 0 ? (
        <p className="db-ws-confirm-risk">{t('wsRemoveRisk', { tasks: running, cards })}</p>
      ) : null}
      <p className="db-ws-confirm-note">{t('wsRemoveKeep')}</p>
    </BoardModal>
  )
}

/** One list of every workspace with its management actions. */
function WorkspaceManageDialog(props: {
  t: Locale
  workspaces: WorkspaceRow[]
  sessions: SessionList
  roots: Record<string, WorkspaceRoot[]>
  onCreate: () => void
  onAction: (kind: 'rename' | 'roots' | 'remove', workspace: WorkspaceRow) => void
  onClose: () => void
}) {
  const { t, workspaces, sessions, roots, onCreate, onAction, onClose } = props
  return (
    <BoardModal
      t={t}
      title={t('wsManageTitle')}
      width={560}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="db-btn" onClick={onCreate}>{t('wsNew')}</button>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('close')}</button>
        </>
      )}
    >
      <div className="db-manage-list">
        {workspaces.map((workspace) => {
          const rows = workspace.sessionIds.map(id => sessions.byId[id]).filter(row => row && !row.blank)
          const dirs = roots[workspace.path] ?? []
          return (
            <div className="db-manage-row" key={workspace.workspaceId}>
              <div className="db-manage-info">
                <span className="db-manage-name">{workspaceLabel(workspace)}</span>
                <span className="db-manage-meta">
                  {workspace.path}
                  {' · '}
                  {t('workspaceSessions', { n: rows.length })}
                  {dirs.length > 0 ? ` · ${t('wsDirsCount', { n: dirs.length })}` : ''}
                </span>
              </div>
              <div className="db-manage-actions">
                <button type="button" className="db-btn" onClick={() => onAction('rename', workspace)}>{t('wsRename')}</button>
                <button type="button" className="db-btn" onClick={() => onAction('roots', workspace)}>{t('wsDirs')}</button>
                <button type="button" className="db-btn is-danger" onClick={() => onAction('remove', workspace)}>{t('wsRemove')}</button>
              </div>
            </div>
          )
        })}
      </div>
    </BoardModal>
  )
}

// ---------------------------------------------------------------------------
// Todo view
// ---------------------------------------------------------------------------

/** A compact local date for a todo's timestamps. */
function todoDateText(ts: number | undefined): string {
  if (ts === undefined) return '—'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return date.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return date.toISOString()
  }
}

/** A finished run's elapsed time; absent while it is still active. */
function todoElapsedText(startedAt: number | undefined, endedAt: number | undefined): string {
  if (startedAt === undefined || endedAt === undefined || endedAt < startedAt) return ''
  const seconds = Math.max(0, Math.round((endedAt - startedAt) / 1000))
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
}

function todoStageLabel(stage: TodoStage, t: Locale): string {
  return stage === 'done' ? t('todoStageDone') : stage === 'dropped' ? t('todoStageDropped') : t('todoStageOpen')
}

function todoDerivedLabel(state: string, t: Locale): string {
  switch (state) {
    case 'done': return t('todoStateDone')
    case 'dropped': return t('todoStateDropped')
    case 'running': return t('todoStateRunning')
    case 'waiting': return t('todoStateWaiting')
    case 'failed': return t('todoStateFailed')
    case 'implemented': return t('todoStateImplemented')
    case 'cancelled': return t('todoStateCancelled')
    default: return t('todoStateIdle')
  }
}

function todoRunLabel(status: TodoRunStatus, t: Locale): string {
  switch (status) {
    case 'queued': return t('todoRunQueued')
    case 'running': return t('todoRunRunning')
    case 'needs-input': return t('todoRunNeedsInput')
    case 'succeeded': return t('todoRunSucceeded')
    case 'failed': return t('todoRunFailed')
    case 'cancelled': return t('todoRunCancelled')
    default: return status
  }
}

function todoSourceLabel(source: Todo['source'], t: Locale): string {
  if (source.kind === 'session') return t('todoSourceSession')
  if (source.kind === 'im') return t('todoSourceIm')
  return t('todoSourceManual')
}

function todoScheduleLabel(state: TodoSchedule['state'], t: Locale): string {
  switch (state) {
    case 'armed': return t('todoAutoArmed')
    case 'fired': return t('todoAutoFired')
    case 'missed': return t('todoAutoMissed')
    case 'blocked': return t('todoAutoBlocked')
    case 'cancelled': return t('todoAutoCancelled')
    default: return state
  }
}

/** Localized text for one schedule's block/miss reason, falling back to the Host's wording. */
function todoScheduleReasonText(reason: TodoSchedule['reason'] | undefined, t: Locale): string {
  if (reason === undefined) return t('todoReasonGeneric')
  switch (reason.code) {
    case 'todo-missing': return t('todoReasonTodoMissing')
    case 'todo-not-open': return t('todoReasonNotOpen')
    case 'workspace-unavailable': return t('todoReasonWorkspace')
    case 'permission-unavailable': return t('todoReasonPermission')
    case 'high-permission-not-allowed': return t('todoReasonHighPermission')
    case 'auto-review-unavailable': return t('todoReasonAutoReview')
    case 'not-rerunnable': return t('todoReasonNotRerunnable')
    case 'missed': return t('todoReasonMissed')
    case 'retry-limit': return t('todoReasonRetryLimit')
    case 'superseded': return t('todoReasonSuperseded')
    default: return reason.message.length > 0 ? reason.message : t('todoReasonGeneric')
  }
}

function todoRemainingText(at: number, t: Locale): string {
  const remaining = at - Date.now()
  if (!Number.isFinite(remaining) || remaining <= 0) return ''
  const minutes = Math.ceil(remaining / 60_000)
  if (minutes < 60) return t('todoAutoRemainingMinutes', { n: minutes })
  return t('todoAutoRemainingHours', { n: Math.ceil(remaining / 3_600_000) })
}

function todoRunTriggerLabel(trigger: TodoRunTrigger, t: Locale): string {
  if (trigger === 'schedule') return t('todoAutoRunTriggerSchedule')
  if (trigger === 'retry') return t('todoAutoRunTriggerRetry')
  return t('todoRunTriggerManual')
}

function todoFailureLabel(run: TodoRun, t: Locale): string {
  const failure = run.failure
  if (failure === undefined) return ''
  if (failure.kind === 'timeout') return t('todoAutoTimeoutFailure')
  if (failure.kind === 'needs-human') return t('todoAutoNeedsHuman')
  if (failure.kind === 'interrupted') return t('todoAutoInterrupted')
  return failure.message.length > 0 ? failure.message : failure.kind
}

/** The locale-ready policy parts shown on a card. */
function todoPolicySummary(todo: Todo, t: Locale): string[] {
  const policy = todo.policy
  const model = policy.model.length > 0
    ? `${policy.model}${policy.effort.length > 0 ? ` / ${policy.effort}` : ''}`
    : t('todoDefault')
  const permission = policy.permission.length > 0
    ? presetName(t, 'permission', policy.permission, policy.permission)
    : t('todoDefault')
  const agent = policy.agentPreset.length > 0
    ? presetName(t, 'agent', policy.agentPreset, policy.agentPreset)
    : t('todoDefault')
  const template = findTodoReportTemplate(policy.report.templateId)
  const report = policy.report.enabled
    ? t('todoReportOn', { name: template?.name ?? policy.report.templateId })
    : t('todoReportOff', { name: template?.name ?? policy.report.templateId })
  return [
    t('todoPolicyModel', { value: model }),
    t('todoPolicyAgent', { value: agent }),
    t('todoPolicyPermission', { value: permission }),
    report,
  ]
}

/**
 * Why a todo cannot start a run right now, or null when it can.
 * The Host enforces the same invariants; this turns them into an inline reason.
 */
function todoLaunchBlocker(
  todo: Todo,
  runs: readonly TodoRun[],
  workspace: WorkspaceRow | undefined,
  snapshot: Snapshot,
  t: Locale,
): string | null {
  if (todo.stage !== 'open') return t('todoErrNotOpen')
  if (runs.some(run => ACTIVE_TODO_RUN_STATUSES.has(run.status))) return t('todoErrActiveRun')
  if (!todo.rerunnable && runs.some(run => run.status === 'succeeded')) return t('todoErrNotRerunnable')
  if (workspace === undefined) return todoReady(todo) ? t('todoErrWorkspaceGone') : t('todoErrNoWorkspace')
  const policy = todo.policy
  if (policy.model.length > 0 && snapshot.models !== undefined) {
    const model = snapshot.models.find(item => item.value === policy.model)
    if (model === undefined) return t('todoErrModelMissing', { name: policy.model })
    if (policy.effort.length > 0 && !(model.efforts ?? []).some(item => item.id === policy.effort)) {
      return t('todoErrEffortMissing', { name: policy.effort })
    }
  }
  if (policy.permission.length > 0 && snapshot.permissions !== undefined
    && !snapshot.permissions.some(item => item.value === policy.permission)) {
    return t('todoErrPermissionMissing', { name: policy.permission })
  }
  if (policy.agentPreset.length > 0 && snapshot.agents !== undefined
    && !snapshot.agents.some(item => item.id === policy.agentPreset)) {
    return t('todoErrAgentMissing', { name: policy.agentPreset })
  }
  return null
}

/** Local datetime input value for one timestamp. */
function toTodoDateTimeInput(ts: number): string {
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(ts - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

/** Parse a datetime-local input; null when empty or unreadable. */
function fromTodoDateTimeInput(value: string): number | null {
  if (value.trim().length === 0) return null
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * The todo list: filter, edit, stage changes, and launch history.
 * It reads Board's Host-backed snapshot only — never localStorage.
 */
function TodoView(props: {
  t: Locale
  board: Board
  snapshot: Snapshot
  workspaces: WorkspaceRow[]
  onPreview: (todo: Todo) => void
}) {
  const { t, board, snapshot, workspaces, onPreview } = props
  const [filter, setFilter] = useState<TodoStage | 'all'>('open')
  /** Todo id being edited, `new`, or null when no dialog is open. */
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const todos = snapshot.todos
  const runs = snapshot.todoRuns

  // Visible while the todo view is on screen: a low-frequency poll plus a
  // catch-up on window/visibility focus sees todos added by any session.
  useEffect(() => {
    void board.loadTodos()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void board.loadTodos()
    }, 5000)
    const catchUp = (): void => { void board.loadTodos() }
    const onVisibility = (): void => { if (document.visibilityState === 'visible') catchUp() }
    window.addEventListener('focus', catchUp)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', catchUp)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [board])

  useEffect(() => {
    if (editing === null || editing === 'new') return
    if (todos.some(todo => todo.id === editing)) return
    setEditing(null)
  }, [editing, todos])

  const counts: Record<TodoStage | 'all', number> = { all: todos.length, open: 0, done: 0, dropped: 0 }
  for (const todo of todos) counts[todo.stage] += 1
  const visible = todos
    .filter(todo => filter === 'all' || todo.stage === filter)
    .slice()
    .sort((left, right) => {
      const leftRun = runs.find(run => run.todoId === left.id)?.createdAt ?? 0
      const rightRun = runs.find(run => run.todoId === right.id)?.createdAt ?? 0
      return Math.max(right.updatedAt, rightRun) - Math.max(left.updatedAt, leftRun)
    })
  const editingTodo = editing !== null && editing !== 'new'
    ? todos.find(todo => todo.id === editing)
    : undefined
  const editingSchedule = editingTodo === undefined
    ? undefined
    : snapshot.todoSchedules.find(item => item.todoId === editingTodo.id)
  const unavailable = snapshot.todoStorage === 'unavailable'

  const filters: Array<TodoStage | 'all'> = ['open', 'done', 'dropped', 'all']
  const filterLabel = (value: TodoStage | 'all'): string => (
    value === 'all' ? t('todoFilterAll') : todoStageLabel(value, t)
  )

  return (
    <section className="db-todo-view" data-db="todo-view">
      <div className="db-todo-toolbar">
        <div className="db-todo-heading">
          <h2 className="db-todo-heading-title">{t('todoTitle')}</h2>
          <span className="db-zone-count">{todos.length}</span>
        </div>
        <span className="db-spacer" />
        <button type="button" className="db-btn" data-db="todo-refresh" onClick={() => { void board.loadTodos() }}>{t('todoRefresh')}</button>
        <button
          type="button"
          className="db-btn is-primary"
          data-db="todo-new"
          disabled={unavailable}
          onClick={() => setEditing('new')}
        >{t('todoNew')}</button>
      </div>
      <div className="db-todo-filters" role="tablist" aria-label={t('todoTitle')}>
        {filters.map(value => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`db-todo-filter${filter === value ? ' is-active' : ''}`}
            data-db={`todo-filter-${value}`}
            onClick={() => setFilter(value)}
          >{filterLabel(value)}<span className="db-todo-filter-count">{counts[value]}</span></button>
        ))}
      </div>
      {unavailable ? (
        <div className="db-todo-unavailable" role="alert" data-db="todo-unavailable">
          <strong>{t('todoStorageUnavailable')}</strong>
          {snapshot.todoError ? <span>{snapshot.todoError}</span> : null}
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={() => { void board.loadTodos() }}>{t('todoRetry')}</button>
        </div>
      ) : null}
      <div className="db-todo-scroll">
        {snapshot.todoStorage === 'loading' && todos.length === 0 ? (
          <div className="db-empty"><strong>{t('todoLoading')}</strong></div>
        ) : visible.length === 0 ? (
          <div className="db-empty">
            <strong>{todos.length === 0 ? t('todoEmptyTitle') : t('todoFilterEmpty')}</strong>
            {todos.length === 0 ? <span>{t('todoEmptyBody')}</span> : null}
          </div>
        ) : visible.map(todo => (
          <TodoCard
            key={todo.id}
            t={t}
            board={board}
            snapshot={snapshot}
            todo={todo}
            runs={runs.filter(run => run.todoId === todo.id).slice().sort((a, b) => b.createdAt - a.createdAt)}
            workspaces={workspaces}
            onEdit={() => setEditing(todo.id)}
            onPreview={() => onPreview(todo)}
          />
        ))}
      </div>
      {editing !== null ? (
        <TodoDialog
          key={editing}
          t={t}
          board={board}
          {...(editingTodo === undefined ? {} : { todo: editingTodo })}
          {...(editingSchedule === undefined ? {} : { schedule: editingSchedule })}
          workspaces={workspaces}
          models={snapshot.models ?? null}
          permissions={snapshot.permissions ?? null}
          permissionDefault={snapshot.permissionDefault ?? ''}
          agents={snapshot.agents ?? null}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {snapshot.toast ? (
        <div className="db-toast db-todo-toast" key={snapshot.toast.id} role="status">{snapshot.toast.text}</div>
      ) : null}
    </section>
  )
}

/** One todo card: brief, policy summary, actions, and the run history. */
function TodoCard(props: {
  t: Locale
  board: Board
  snapshot: Snapshot
  todo: Todo
  runs: TodoRun[]
  workspaces: WorkspaceRow[]
  onEdit: () => void
  onPreview: () => void
}) {
  const { t, board, snapshot, todo, runs, workspaces, onEdit, onPreview } = props
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const state = deriveTodoState(todo, runs)
  const workspace = workspaces.find(item => item.workspaceId === todo.workspaceId)
  const ready = todoReady(todo) && workspace !== undefined
  const blocker = todoLaunchBlocker(todo, runs, workspace, snapshot, t)
  const policyParts = todoPolicySummary(todo, t)
  const schedule = snapshot.todoSchedules.find(item => item.todoId === todo.id)
  const workspaceAutoBusy = todo.workspaceId !== undefined
    && snapshot.todoRuns.some(run => run.todoId !== todo.id && run.trigger !== 'manual'
      && ACTIVE_TODO_RUN_STATUSES.has(run.status) && run.brief.workspaceId === todo.workspaceId)

  const changeStage = async (stage: TodoStage): Promise<void> => {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await board.stageTodo(todo.id, stage)
    } catch (error: any) {
      setActionError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  /** Cancel this todo's still-armed one-shot plan. */
  const cancelSchedule = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await board.unscheduleTodo(todo.id)
    } catch (error: any) {
      setActionError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  /**
   * The primary action: create the run snapshot, then dispatch its prompt in a
   * fresh Session with the todo's policy. A dispatch failure leaves a failed
   * run carrying the reason; the todo itself stays open.
   */
  const launch = async (): Promise<void> => {
    if (busy || blocker !== null || workspace === undefined) return
    setBusy(true)
    setActionError('')
    let run: TodoRun | undefined
    let threadRef: Thread | undefined
    let turnRef: string | undefined
    try {
      const policy = resolveTodoPolicy(todo.policy)
      const brief = briefFromTodo(todo)
      const prompt = composeTodoPrompt(brief, policy)
      run = await board.createTodoRun({ todoId: todo.id, launch: 'direct', brief, policy, prompt })
      const created = await board.dispatch({
        workspaceId: workspace.workspaceId,
        workspaceTitle: workspaceLabel(workspace),
        task: prompt,
        mode: 'new',
        ...(todo.policy.agentPreset.length > 0 ? { agentPreset: todo.policy.agentPreset } : {}),
        controls: { model: todo.policy.model, effort: todo.policy.effort, permission: todo.policy.permission },
        displayTitle: todo.title,
        onThread: async (thread: Thread, turn: Turn) => {
          threadRef = thread
          turnRef = turn.id
          await board.updateTodoRun(run!.id, {
            threadId: thread.id,
            startTurnId: turn.id,
            ...(thread.sessionId === undefined ? {} : { sessionId: thread.sessionId }),
          })
        },
      })
      threadRef = created.thread
      turnRef = created.turnId ?? turnRef
      if (created.thread.sessionId !== undefined) {
        try {
          await board.updateTodoRun(run.id, { sessionId: created.thread.sessionId })
        } catch {
          // Reconciliation fills the Session id in from the bound thread.
        }
      }
    } catch (error: any) {
      if (run !== undefined) {
        try {
          await board.updateTodoRun(run.id, {
            ...(threadRef === undefined ? {} : { threadId: threadRef.id }),
            ...(turnRef === undefined ? {} : { startTurnId: turnRef }),
            ...(threadRef?.sessionId === undefined ? {} : { sessionId: threadRef.sessionId }),
            status: 'failed',
            failure: { kind: 'dispatch', message: errorMessage(error) },
            endedAt: Date.now(),
          })
        } catch {
          // The thread's failed turn still reaches the same state on the next pass.
        }
      }
      setActionError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article
      className={`db-todo-card is-${state.state}`}
      data-todo-id={todo.id}
      data-todo-stage={todo.stage}
      data-todo-state={state.state}
    >
      <header className="db-todo-card-head">
        <div className="db-todo-card-titles">
          <h3 className="db-todo-card-title">{todo.title}</h3>
          <div className="db-todo-meta">
            <span className={`db-todo-state is-${state.state}`}>{todoDerivedLabel(state.state, t)}</span>
            <span className="db-todo-meta-item">{t('todoStageMeta', { stage: todoStageLabel(todo.stage, t) })}</span>
            <span className={`db-todo-meta-item db-todo-workspace${ready ? '' : ' is-not-ready'}`} data-db="todo-workspace">
              {workspace !== undefined ? workspaceLabel(workspace) : t('todoNotReady')}
            </span>
            <span className="db-todo-meta-item">{t('todoSourceMeta', { source: todoSourceLabel(todo.source, t) })}</span>
            <span className="db-todo-meta-item" title={new Date(todo.createdAt).toLocaleString()}>{t('todoCreatedMeta', { time: relativeTime(todo.createdAt, t) })}</span>
            {todo.dueAt !== undefined ? <span className="db-todo-meta-item" title={new Date(todo.dueAt).toLocaleString()}>{t('todoDueMeta', { time: todoDateText(todo.dueAt) })}</span> : null}
            <span className="db-todo-meta-item">{todo.rerunnable ? t('todoRerunnable') : t('todoOnce')}</span>
          </div>
        </div>
        <div className="db-todo-card-actions">
          <button type="button" className="db-btn is-quiet" data-db="todo-edit" onClick={onEdit}>{t('todoEdit')}</button>
          {todo.stage === 'open' ? (
            <>
              <button
                type="button"
                className="db-btn is-primary"
                data-db="todo-launch"
                disabled={busy || blocker !== null}
                title={blocker ?? t('todoLaunchHint')}
                onClick={() => { void launch() }}
              >{busy ? t('todoLaunching') : t('todoLaunch')}</button>
              <button
                type="button"
                className="db-btn"
                data-db="todo-preview"
                disabled={busy || blocker !== null}
                title={blocker ?? t('todoPreviewHint')}
                onClick={onPreview}
              >{t('todoPreview')}</button>
            </>
          ) : (
            <button type="button" className="db-btn" data-db="todo-reopen" disabled={busy} onClick={() => { void changeStage('open') }}>{t('todoReopen')}</button>
          )}
          {todo.stage === 'open' ? (
            <>
              <button
                type="button"
                className="db-btn is-quiet"
                data-db="todo-complete"
                disabled={busy || state.activeRun !== undefined}
                title={state.activeRun !== undefined ? t('todoErrActiveRun') : t('todoCompleteHint')}
                onClick={() => { void changeStage('done') }}
              >{t('todoComplete')}</button>
              <button
                type="button"
                className="db-btn is-quiet"
                data-db="todo-drop"
                disabled={busy || state.activeRun !== undefined}
                title={state.activeRun !== undefined ? t('todoErrActiveRun') : t('todoDropHint')}
                onClick={() => { void changeStage('dropped') }}
              >{t('todoDrop')}</button>
            </>
          ) : null}
        </div>
      </header>
      {blocker !== null && todo.stage === 'open' ? (
        <div className="db-todo-blocked" data-db="todo-blocked">{blocker}</div>
      ) : null}
      {actionError.length > 0 ? <div className="db-todo-action-error" role="alert">{actionError}</div> : null}
      {schedule !== undefined && todo.stage === 'open' ? (
        <div className={`db-todo-schedule is-${schedule.state}`} data-db="todo-schedule" data-schedule-state={schedule.state}>
          <span className="db-todo-schedule-label" data-db="todo-schedule-label">{todoScheduleLabel(schedule.state, t)}</span>
          <span className="db-todo-schedule-at">{t('todoAutoAt', { time: todoDateText(schedule.at) })}</span>
          {schedule.state === 'armed' ? (
            <span className="db-todo-schedule-note">{todoRemainingText(schedule.at, t)}</span>
          ) : null}
          {schedule.state === 'blocked' ? (
            <span className="db-todo-schedule-reason" data-db="todo-schedule-reason">{todoScheduleReasonText(schedule.reason, t)}</span>
          ) : null}
          {schedule.state === 'missed' ? <span className="db-todo-schedule-note">{t('todoAutoMissedHint')}</span> : null}
          {schedule.state === 'fired' ? <span className="db-todo-schedule-note">{t('todoAutoFiredHint')}</span> : null}
          <span className="db-spacer" />
          {schedule.state === 'armed' ? (
            <button
              type="button"
              className="db-btn is-quiet"
              data-db="todo-schedule-cancel"
              disabled={busy}
              title={t('todoAutoCancelHint')}
              onClick={() => { void cancelSchedule() }}
            >{t('todoAutoCancel')}</button>
          ) : null}
          {schedule.state !== 'fired' ? (
            <button type="button" className="db-btn is-quiet" data-db="todo-schedule-edit" onClick={onEdit}>{t('todoAutoReschedule')}</button>
          ) : null}
        </div>
      ) : null}
      {workspaceAutoBusy ? <div className="db-todo-auto-busy" data-db="todo-auto-busy">{t('todoAutoWorkspaceBusy')}</div> : null}
      <p className="db-todo-goal">{todo.goal}</p>
      <div className="db-todo-policy">
        {policyParts.map(part => <span key={part} className="db-todo-policy-item">{part}</span>)}
      </div>
      <details className="db-todo-brief">
        <summary>{t('todoBriefDetails')}</summary>
        <dl className="db-todo-brief-list">
          <dt>{t('todoFieldGoal')}</dt><dd>{todo.goal}</dd>
          <dt>{t('todoContextLabel')}</dt><dd>{todo.context ?? t('todoNone')}</dd>
          <dt>{t('todoProhibitionsLabel')}</dt><dd>{todo.prohibitions ?? t('todoNone')}</dd>
          <dt>{t('todoAcceptanceLabel')}</dt><dd>{todo.acceptance ?? t('todoNone')}</dd>
          {todo.workspacePath !== undefined ? (<><dt>{t('todoWorkspacePathLabel')}</dt><dd>{todo.workspacePath}</dd></>) : null}
        </dl>
      </details>
      {runs.length > 0 ? (
        <section className="db-todo-runs">
          <h4 className="db-todo-runs-title">{t('todoRunsTitle', { n: runs.length })}</h4>
          {runs.map(run => (
            <div key={run.id} className={`db-todo-run is-${run.status}`} data-run-id={run.id} data-run-status={run.status}>
              <div className="db-todo-run-head">
                <span className={`db-todo-run-state is-${run.status}`}>{todoRunLabel(run.status, t)}</span>
                <span className="db-todo-run-meta" data-run-trigger={run.trigger}>{todoRunTriggerLabel(run.trigger, t)}</span>
                {run.trigger === 'retry' && run.retryIndex !== undefined ? (
                  <span className="db-todo-run-meta">{t('todoAutoRetryMeta', { n: run.retryIndex })}</span>
                ) : null}
                <span className="db-todo-run-meta">{run.launch === 'direct' ? t('todoRunLaunchDirect') : t('todoRunLaunchComposer')}</span>
                <span className="db-todo-run-meta" title={new Date(run.createdAt).toLocaleString()}>{todoDateText(run.createdAt)}</span>
                {run.endedAt !== undefined && run.startedAt !== undefined ? (
                  <span className="db-todo-run-meta">{todoElapsedText(run.startedAt, run.endedAt)}</span>
                ) : null}
                <span className="db-spacer" />
                <button
                  type="button"
                  className="db-btn is-quiet"
                  data-db="todo-process"
                  onClick={() => board.showTodoRunProcess(run)}
                >{t('todoViewProcess')}</button>
              </div>
              {run.failure !== undefined ? (
                <div className="db-todo-run-failure">{todoFailureLabel(run, t)}</div>
              ) : null}
              {run.nextRetryAt !== undefined ? (
                <div className="db-todo-run-retry" data-db="todo-run-retry">{t('todoAutoNextRetry', { time: todoDateText(run.nextRetryAt) })}</div>
              ) : null}
              {run.steps !== undefined && run.steps.length > 0 ? (
                <details className="db-todo-steps">
                  <summary>{t('todoAutoSteps')}</summary>
                  <ol className="db-todo-steps-list">
                    {run.steps.map((step, index) => (
                      <li key={index}>
                        {step.kind === 'tool' && step.name !== undefined ? <code>{step.name}</code> : null} {step.summary}
                      </li>
                    ))}
                  </ol>
                  <div className="db-todo-steps-note">{t('todoAutoStepsHint')}</div>
                </details>
              ) : null}
              {run.report !== undefined ? (
                <details className="db-todo-report">
                  <summary>{t('todoRunReport')}</summary>
                  <pre className="db-todo-report-body">{run.report}</pre>
                </details>
              ) : (
                <div className="db-todo-run-noreport">{t('todoRunNoReport')}</div>
              )}
            </div>
          ))}
        </section>
      ) : null}
    </article>
  )
}

/** The five native-looking selects in the todo editor, all using ControlPicker. */
type TodoPickerName = 'workspace' | 'model' | 'effort' | 'agent' | 'permission'

/** The add / edit form for one todo. All fields stay in this one dialog. */
function TodoDialog(props: {
  t: Locale
  board: Board
  todo?: Todo
  schedule?: TodoSchedule
  workspaces: WorkspaceRow[]
  models: ModelChoice[] | null
  permissions: PermissionChoice[] | null
  permissionDefault: string
  agents: AgentChoice[] | null
  onClose: () => void
}) {
  const { t, board, todo, schedule, workspaces, models, permissions, permissionDefault, agents, onClose } = props
  const [title, setTitle] = useState(todo?.title ?? '')
  const [goal, setGoal] = useState(todo?.goal ?? '')
  const [context, setContext] = useState(todo?.context ?? '')
  const [prohibitions, setProhibitions] = useState(todo?.prohibitions ?? '')
  const [acceptance, setAcceptance] = useState(todo?.acceptance ?? '')
  const [workspaceId, setWorkspaceId] = useState(todo?.workspaceId ?? '')
  const [dueAt, setDueAt] = useState(todo?.dueAt === undefined ? '' : toTodoDateTimeInput(todo.dueAt))
  const [rerunnable, setRerunnable] = useState(todo?.rerunnable ?? false)
  const [model, setModel] = useState(todo?.policy.model ?? '')
  const [effort, setEffort] = useState(todo?.policy.effort ?? '')
  const [permission, setPermission] = useState(todo?.policy.permission ?? '')
  const [agent, setAgent] = useState(todo?.policy.agentPreset ?? '')
  const [report, setReport] = useState(todo?.policy.report.enabled ?? true)
  const [retryMax, setRetryMax] = useState(String(todo?.policy.retry?.max ?? 0))
  const [timeoutMin, setTimeoutMin] = useState(String(Math.max(1, Math.round((todo?.policy.timeoutMs ?? TODO_DEFAULT_TIMEOUT_MS) / 60_000))))
  const [allowHigh, setAllowHigh] = useState(todo?.policy.unattended?.allowHighPermission === true)
  const [scheduleAt, setScheduleAt] = useState(schedule?.state === 'armed' ? toTodoDateTimeInput(schedule.at) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const goalRef = useRef<HTMLTextAreaElement | null>(null)
  const [openPicker, setOpenPicker] = useState<TodoPickerName | null>(null)
  const [workspaceQuery, setWorkspaceQuery] = useState('')
  const [modelQuery, setModelQuery] = useState('')
  const workspaceSearchRef = useRef<HTMLInputElement | null>(null)
  const modelSearchRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => { goalRef.current?.focus() }, [])
  useEffect(() => {
    if (openPicker === 'workspace') workspaceSearchRef.current?.focus()
    else if (openPicker === 'model') modelSearchRef.current?.focus()
  }, [openPicker])

  const currentModel = models?.find(item => item.value === model)
  const modelOptions = models ?? []
  const effortOptions = currentModel?.efforts ?? []
  const selectedWorkspace = workspaces.find(item => item.workspaceId === workspaceId)
  const missingWorkspaceLabel = workspaceId.length > 0 && selectedWorkspace === undefined
    ? `${todo?.workspacePath ?? workspaceId}（${t('todoWorkspaceUnavailable')}）`
    : null
  const workspaceValue = selectedWorkspace !== undefined
    ? workspaceLabel(selectedWorkspace)
    : missingWorkspaceLabel ?? t('todoWorkspaceNone')
  const workspaceQueryText = workspaceQuery.trim()
  const rankedWorkspaces = rankWorkspaces(workspaces, workspaceQueryText)
  const defaultWorkspaceMatches = workspaceQueryText.length === 0
    || fuzzyScore(t('todoWorkspaceNone'), workspaceQueryText) >= 0
  const missingWorkspaceMatches = missingWorkspaceLabel !== null
    && (workspaceQueryText.length === 0 || fuzzyScore(missingWorkspaceLabel, workspaceQueryText) >= 0)
  const workspaceHasOptions = defaultWorkspaceMatches || missingWorkspaceMatches || rankedWorkspaces.length > 0

  const modelValue = currentModel !== undefined
    ? currentModel.name
    : model.length > 0 ? `${model}（${t('todoOptionUnavailable')}）` : t('todoDefault')
  const missingModelLabel = model.length > 0 && currentModel === undefined ? modelValue : null
  const modelQueryText = modelQuery.trim()
  const rankedModelOptions = rankModels(modelOptions, modelQueryText)
  const modelGroups: { id: string; label: string; items: ModelChoice[] }[] = []
  for (const item of rankedModelOptions) {
    const last = modelGroups[modelGroups.length - 1]
    if (last !== undefined && last.id === item.providerId) last.items.push(item)
    else modelGroups.push({ id: item.providerId, label: item.provider ?? item.providerId, items: [item] })
  }
  const defaultModelMatches = modelQueryText.length === 0 || fuzzyScore(t('todoDefault'), modelQueryText) >= 0
  const missingModelMatches = missingModelLabel !== null
    && (modelQueryText.length === 0 || fuzzyScore(missingModelLabel, modelQueryText) >= 0)
  const modelHasOptions = defaultModelMatches || missingModelMatches || rankedModelOptions.length > 0

  const effortValue = effortOptions.find(level => level.id === effort)?.name
    ?? (effort.length > 0 ? `${effort}（${t('todoOptionUnavailable')}）` : t('todoDefault'))
  const missingEffort = effort.length > 0 && !effortOptions.some(level => level.id === effort)
  const agentOptions = agents ?? []
  const selectedAgent = agentOptions.find(item => item.id === agent)
  const agentValue = selectedAgent !== undefined
    ? presetName(t, 'agent', selectedAgent.id, selectedAgent.name)
    : agent.length > 0 ? `${agent}（${t('todoOptionUnavailable')}）` : t('todoDefault')
  const missingAgent = agent.length > 0 && selectedAgent === undefined
  const permissionOptions = permissions ?? []
  const selectedPermission = permissionOptions.find(item => item.value === permission)
  const defaultPermissionLabel = permissionDefault.length > 0
    ? t('todoDefaultWith', { name: presetName(t, 'permission', permissionDefault, permissionDefault) })
    : t('todoDefault')
  const permissionValue = permission === ''
    ? defaultPermissionLabel
    : selectedPermission !== undefined
      ? presetName(t, 'permission', selectedPermission.value, selectedPermission.name)
      : `${permission}（${t('todoOptionUnavailable')}）`
  const missingPermission = permission.length > 0 && selectedPermission === undefined

  const templateId = todo?.policy.report.templateId ?? 'builtin:standard'
  const templateName = findTodoReportTemplate(templateId)?.name ?? templateId
  const autoAvailable = board.getSnapshot().todoAutoAvailable === true
  const highPermission = permission === 'auto' || permission === 'danger-full-access'
  const minTimeoutMinutes = Math.max(1, Math.ceil(TODO_MIN_TIMEOUT_MS / 60_000))
  const maxTimeoutMinutes = Math.floor(TODO_MAX_TIMEOUT_MS / 60_000)

  const submit = async (): Promise<void> => {
    if (busy) return
    if (goal.trim().length === 0) {
      setError(t('todoErrGoalRequired'))
      return
    }
    if (dueAt.trim().length > 0 && fromTodoDateTimeInput(dueAt) === null) {
      setError(t('todoErrDueInvalid'))
      return
    }
    const retryNumber = Number(retryMax)
    if (retryMax.trim().length === 0 || !Number.isInteger(retryNumber) || retryNumber < 0 || retryNumber > TODO_RETRY_MAX_LIMIT) {
      setError(t('todoErrRetryInvalid'))
      return
    }
    const timeoutNumber = Number(timeoutMin)
    const timeoutMs = timeoutNumber * 60_000
    if (timeoutMin.trim().length === 0 || !Number.isInteger(timeoutNumber)
      || timeoutMs < TODO_MIN_TIMEOUT_MS || timeoutMs > TODO_MAX_TIMEOUT_MS) {
      setError(t('todoErrTimeoutInvalid'))
      return
    }
    const scheduleFilled = scheduleAt.trim().length > 0
    const scheduleTarget = scheduleFilled ? fromTodoDateTimeInput(scheduleAt) : null
    if (scheduleFilled) {
      if (workspaceId.trim().length === 0) {
        setError(t('todoErrScheduleNeedsWorkspace'))
        return
      }
      if (scheduleTarget === null) {
        setError(t('todoErrSchedulePast'))
        return
      }
      const unchanged = schedule !== undefined && schedule.state === 'armed' && schedule.at === scheduleTarget
      if (!unchanged && scheduleTarget <= Date.now()) {
        setError(t('todoErrSchedulePast'))
        return
      }
    }
    const selectedWorkspace = workspaces.find(item => item.workspaceId === workspaceId)
    const workspaceFields = workspaceId.length === 0
      ? { workspaceId: null, workspacePath: null }
      : selectedWorkspace !== undefined
        ? { workspaceId: selectedWorkspace.workspaceId, workspacePath: selectedWorkspace.path }
        : { workspaceId, workspacePath: todo?.workspacePath ?? null }
    const policy = {
      model: model.trim(),
      effort: effort.trim(),
      // A scheduled run cannot inherit the Session default; pin the safe tier.
      permission: permission || (scheduleFilled ? 'workspace-write' : ''),
      agentPreset: agent,
      retry: { max: retryNumber },
      timeoutMs,
      unattended: { allowHighPermission: highPermission && allowHigh },
      report: { enabled: report, templateId },
    }
    const fields = {
      title: title.trim(),
      goal: goal.trim(),
      context: context.trim(),
      prohibitions: prohibitions.trim(),
      acceptance: acceptance.trim(),
      ...workspaceFields,
      dueAt: fromTodoDateTimeInput(dueAt),
      rerunnable,
      policy,
    }
    setBusy(true)
    setError('')
    try {
      const saved = todo === undefined ? await board.addTodo(fields) : await board.updateTodo(todo.id, fields)
      if (scheduleFilled && scheduleTarget !== null) {
        if (!(schedule !== undefined && schedule.state === 'armed' && schedule.at === scheduleTarget)) {
          await board.scheduleTodo(saved.id, scheduleTarget)
        }
      } else if (schedule !== undefined && schedule.state === 'armed') {
        await board.unscheduleTodo(saved.id)
      }
      board.notify(todo === undefined ? t('todoCreated') : t('todoSaved'))
      onClose()
    } catch (failure: any) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BoardModal
      t={t}
      title={todo === undefined ? t('todoDialogNew') : t('todoDialogEdit')}
      subtitle={t('todoDialogHint')}
      width={760}
      onClose={onClose}
      footer={(
        <>
          <span className="db-ws-form-error" role="status">{error}</span>
          <span className="db-spacer" />
          <button type="button" className="db-btn" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="db-btn is-primary" data-db="todo-save" disabled={busy} onClick={() => { void submit() }}>
            {todo === undefined ? t('todoCreate') : t('todoSave')}
          </button>
        </>
      )}
    >
      <div className="db-todo-form">
        <div className="db-todo-form-row">
          <label className="db-field">
            <span className="db-field-label">{t('todoFieldTitle')}</span>
            <input
              className="db-text-input"
              data-db="todo-field-title"
              value={title}
              placeholder={t('todoFieldTitlePlaceholder')}
              onChange={event => { setTitle(event.target.value); setError('') }}
            />
          </label>
          <div className="db-field db-todo-picker" data-db="todo-field-workspace">
            <span className="db-field-label">{t('todoFieldWorkspace')}</span>
            <ControlPicker
              t={t}
              label={t('todoFieldWorkspace')}
              glyph={<FolderGlyph size={12} />}
              value={workspaceValue}
              hint={selectedWorkspace?.path ?? todo?.workspacePath}
              wide
              hideLabel
              open={openPicker === 'workspace'}
              onOpenChange={next => { setOpenPicker(next ? 'workspace' : null); if (next) setWorkspaceQuery('') }}
            >
              {close => (
                <>
                  <div className="db-popup-search">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
                      <circle cx="11" cy="11" r="6.5" />
                      <path d="m16 16 4.5 4.5" />
                    </svg>
                    <input
                      ref={workspaceSearchRef}
                      value={workspaceQuery}
                      placeholder={t('workspaceSearch')}
                      aria-label={t('workspaceSearch')}
                      onChange={event => setWorkspaceQuery(event.target.value)}
                    />
                    {workspaceQuery.length > 0 ? (
                      <button type="button" aria-label={t('searchClear')} onClick={() => { setWorkspaceQuery(''); workspaceSearchRef.current?.focus() }}>×</button>
                    ) : null}
                  </div>
                  <div className="db-popup-list">
                    {!workspaceHasOptions ? <div className="db-popup-empty">{t('todoWorkspaceSearchEmpty')}</div> : null}
                    {defaultWorkspaceMatches ? (
                      <PickerOption
                        active={workspaceId === ''}
                        title={t('todoWorkspaceNone')}
                        value=""
                        onPick={() => { setWorkspaceId(''); setError(''); close() }}
                      />
                    ) : null}
                    {rankedWorkspaces.map(item => (
                      <PickerOption
                        key={item.workspaceId}
                        active={item.workspaceId === workspaceId}
                        title={workspaceLabel(item)}
                        description={item.path}
                        value={item.workspaceId}
                        onPick={() => { setWorkspaceId(item.workspaceId); setError(''); close() }}
                      />
                    ))}
                    {missingWorkspaceLabel !== null && missingWorkspaceMatches ? (
                      <PickerOption
                        active
                        title={missingWorkspaceLabel}
                        value={workspaceId}
                        onPick={() => { setError(''); close() }}
                      />
                    ) : null}
                  </div>
                </>
              )}
            </ControlPicker>
            <span className="db-field-hint">{t('todoFieldWorkspaceHint')}</span>
          </div>
        </div>
        <label className="db-field">
          <span className="db-field-label">{t('todoFieldGoal')} <small>{t('todoRequired')}</small></span>
          <textarea
            ref={goalRef}
            data-db="todo-field-goal"
            value={goal}
            placeholder={t('todoFieldGoalPlaceholder')}
            onChange={event => { setGoal(event.target.value); setError('') }}
          />
        </label>
        <label className="db-field">
          <span className="db-field-label">{t('todoFieldContext')}</span>
          <textarea data-db="todo-field-context" value={context} placeholder={t('todoFieldContextPlaceholder')} onChange={event => setContext(event.target.value)} />
        </label>
        <div className="db-todo-form-row">
          <label className="db-field">
            <span className="db-field-label">{t('todoFieldProhibitions')}</span>
            <textarea data-db="todo-field-prohibitions" value={prohibitions} placeholder={t('todoFieldProhibitionsPlaceholder')} onChange={event => setProhibitions(event.target.value)} />
          </label>
          <label className="db-field">
            <span className="db-field-label">{t('todoFieldAcceptance')}</span>
            <textarea data-db="todo-field-acceptance" value={acceptance} placeholder={t('todoFieldAcceptancePlaceholder')} onChange={event => setAcceptance(event.target.value)} />
          </label>
        </div>
        <div className="db-todo-form-row">
          <label className="db-field">
            <span className="db-field-label">{t('todoFieldDueAt')}</span>
            <input
              type="datetime-local"
              className="db-text-input"
              data-db="todo-field-due"
              value={dueAt}
              onChange={event => { setDueAt(event.target.value); setError('') }}
            />
            <span className="db-field-hint">{t('todoFieldDueHint')}</span>
          </label>
          <div className="db-field">
            <span className="db-field-label">{t('todoFieldFlags')}</span>
            <label className="db-todo-check">
              <input type="checkbox" data-db="todo-field-rerunnable" checked={rerunnable} onChange={event => setRerunnable(event.target.checked)} />
              <span>{t('todoFieldRerunnable')}</span>
            </label>
            <label className="db-todo-check">
              <input type="checkbox" data-db="todo-field-report" checked={report} onChange={event => setReport(event.target.checked)} />
              <span>{t('todoFieldReport', { name: templateName })}</span>
            </label>
          </div>
        </div>
        <div className="db-todo-auto" data-db="todo-auto-form">
          <div className="db-todo-auto-title">{t('todoAutoSection')}</div>
          <span className="db-field-hint">{t('todoAutoSetupHint')}</span>
          {!autoAvailable ? (
            <div className="db-todo-auto-unavailable" role="status" data-db="todo-auto-unavailable">{t('todoAutoUnavailable')}</div>
          ) : null}
          <div className="db-todo-form-row">
            <label className="db-field">
              <span className="db-field-label">{t('todoAutoScheduleAt')}</span>
              <input
                type="datetime-local"
                className="db-text-input"
                data-db="todo-field-schedule"
                value={scheduleAt}
                disabled={!autoAvailable}
                onChange={event => { setScheduleAt(event.target.value); setError('') }}
              />
              <span className="db-field-hint">{t('todoAutoScheduleHint')}</span>
              <span className="db-field-hint">{t('todoAutoScheduleNone')}</span>
              {schedule !== undefined && schedule.state !== 'armed' ? (
                <span className="db-field-hint" data-db="todo-field-schedule-state">
                  {todoScheduleLabel(schedule.state, t)}
                  {schedule.reason !== undefined ? ` · ${todoScheduleReasonText(schedule.reason, t)}` : ''}
                </span>
              ) : null}
            </label>
            <label className="db-field">
              <span className="db-field-label">{t('todoAutoRetry')}</span>
              <input
                type="number"
                className="db-text-input"
                data-db="todo-field-retry"
                min={0}
                max={TODO_RETRY_MAX_LIMIT}
                step={1}
                value={retryMax}
                onChange={event => { setRetryMax(event.target.value); setError('') }}
              />
              <span className="db-field-hint">{t('todoAutoRetryHint')}</span>
            </label>
          </div>
          <div className="db-todo-form-row">
            <label className="db-field">
              <span className="db-field-label">{t('todoAutoTimeout')}</span>
              <input
                type="number"
                className="db-text-input"
                data-db="todo-field-timeout"
                min={minTimeoutMinutes}
                max={maxTimeoutMinutes}
                step={1}
                value={timeoutMin}
                onChange={event => { setTimeoutMin(event.target.value); setError('') }}
              />
              <span className="db-field-hint">{t('todoAutoTimeoutHint')}</span>
            </label>
            <div className="db-field">
              {highPermission ? (
                <>
                  <span className="db-field-label">{t('todoAutoAllowHigh')}</span>
                  <label className="db-todo-check">
                    <input
                      type="checkbox"
                      data-db="todo-field-allow-high"
                      checked={allowHigh}
                      onChange={event => { setAllowHigh(event.target.checked); setError('') }}
                    />
                    <span>{t('todoAutoAllowHigh')}</span>
                  </label>
                  <span className="db-field-hint">{t('todoAutoAllowHighHint')}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div className="db-todo-form-row">
          <div className="db-field db-todo-picker" data-db="todo-field-model">
            <span className="db-field-label">{t('todoFieldModel')}</span>
            <ControlPicker
              t={t}
              label={t('todoFieldModel')}
              glyph={<ModelGlyph size={12} />}
              value={modelValue}
              badge={resolvedBadgeOf(currentModel?.badge)}
              hint={currentModel?.provider}
              wide
              hideLabel
              open={openPicker === 'model'}
              onOpenChange={next => { setOpenPicker(next ? 'model' : null); if (next) setModelQuery('') }}
            >
              {close => (
                <>
                  <div className="db-popup-search">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
                      <circle cx="11" cy="11" r="6.5" />
                      <path d="m16 16 4.5 4.5" />
                    </svg>
                    <input
                      ref={modelSearchRef}
                      value={modelQuery}
                      placeholder={t('modelSearch')}
                      aria-label={t('modelSearch')}
                      onChange={event => setModelQuery(event.target.value)}
                    />
                    {modelQuery.length > 0 ? (
                      <button type="button" aria-label={t('searchClear')} onClick={() => { setModelQuery(''); modelSearchRef.current?.focus() }}>×</button>
                    ) : null}
                  </div>
                  <div className="db-popup-list">
                    {!modelHasOptions ? <div className="db-popup-empty">{t('modelSearchEmpty')}</div> : null}
                    {defaultModelMatches ? (
                      <PickerOption
                        active={model === ''}
                        title={t('todoDefault')}
                        value=""
                        onPick={() => { setModel(''); setEffort(''); setError(''); close() }}
                      />
                    ) : null}
                    {modelGroups.map(group => (
                      <div key={group.id}>
                        <div className="db-popup-group">{group.label}</div>
                        {group.items.map(item => (
                          <PickerOption
                            key={item.value}
                            active={item.value === model}
                            title={item.name}
                            badge={resolvedBadgeOf(item.badge)}
                            meta={(item.efforts?.length ?? 0) > 0 ? t('modelHasEffort') : undefined}
                            value={item.value}
                            onPick={() => { setModel(item.value); setEffort(''); setError(''); close() }}
                          />
                        ))}
                      </div>
                    ))}
                    {missingModelLabel !== null && missingModelMatches ? (
                      <PickerOption
                        active
                        title={missingModelLabel}
                        value={model}
                        onPick={() => { setError(''); close() }}
                      />
                    ) : null}
                  </div>
                </>
              )}
            </ControlPicker>
          </div>
          <div className="db-field db-todo-picker" data-db="todo-field-effort">
            <span className="db-field-label">{t('todoFieldEffort')}</span>
            <ControlPicker
              t={t}
              label={t('todoFieldEffort')}
              glyph={<EffortGlyph size={12} />}
              value={effortValue}
              hideLabel
              open={openPicker === 'effort'}
              onOpenChange={next => setOpenPicker(next ? 'effort' : null)}
            >
              {close => (
                <div className="db-popup-list">
                  <PickerOption active={effort === ''} title={t('todoDefault')} value="" onPick={() => { setEffort(''); close() }} />
                  {effortOptions.map(level => (
                    <PickerOption
                      key={level.id}
                      active={level.id === effort}
                      title={level.name}
                      description={level.description}
                      value={level.id}
                      onPick={() => { setEffort(level.id); close() }}
                    />
                  ))}
                  {missingEffort ? (
                    <PickerOption active title={`${effort}（${t('todoOptionUnavailable')}）`} value={effort} onPick={close} />
                  ) : null}
                </div>
              )}
            </ControlPicker>
          </div>
        </div>
        <div className="db-todo-form-row">
          <div className="db-field db-todo-picker" data-db="todo-field-agent">
            <span className="db-field-label">{t('todoFieldAgent')}</span>
            <ControlPicker
              t={t}
              label={t('todoFieldAgent')}
              glyph={<AgentGlyph size={12} />}
              value={agentValue}
              hideLabel
              open={openPicker === 'agent'}
              onOpenChange={next => setOpenPicker(next ? 'agent' : null)}
            >
              {close => (
                <div className="db-popup-list">
                  <PickerOption active={agent === ''} title={t('todoDefault')} value="" onPick={() => { setAgent(''); close() }} />
                  {agentOptions.map(item => (
                    <PickerOption
                      key={item.id}
                      active={item.id === agent}
                      title={presetName(t, 'agent', item.id, item.name)}
                      description={item.description}
                      meta={item.isDefault === true ? t('todoDefaultMark') : undefined}
                      value={item.id}
                      onPick={() => { setAgent(item.id); close() }}
                    />
                  ))}
                  {missingAgent ? (
                    <PickerOption active title={`${agent}（${t('todoOptionUnavailable')}）`} value={agent} onPick={close} />
                  ) : null}
                </div>
              )}
            </ControlPicker>
          </div>
          <div className="db-field db-todo-picker" data-db="todo-field-permission">
            <span className="db-field-label">{t('todoFieldPermission')}</span>
            <ControlPicker
              t={t}
              label={t('todoFieldPermission')}
              glyph={<ShieldGlyph size={12} />}
              value={permissionValue}
              hideLabel
              open={openPicker === 'permission'}
              onOpenChange={next => setOpenPicker(next ? 'permission' : null)}
            >
              {close => (
                <div className="db-popup-list">
                  <PickerOption
                    active={permission === ''}
                    title={defaultPermissionLabel}
                    value=""
                    onPick={() => { setPermission(''); setAllowHigh(false); setError(''); close() }}
                  />
                  {permissionOptions.map(item => (
                    <PickerOption
                      key={item.value}
                      active={item.value === permission}
                      title={presetName(t, 'permission', item.value, item.name)}
                      description={item.description}
                      value={item.value}
                      onPick={() => { setPermission(item.value); setAllowHigh(false); setError(''); close() }}
                    />
                  ))}
                  {missingPermission ? (
                    <PickerOption
                      active
                      title={`${permission}（${t('todoOptionUnavailable')}）`}
                      value={permission}
                      onPick={() => { setAllowHigh(false); setError(''); close() }}
                    />
                  ) : null}
                </div>
              )}
            </ControlPicker>
          </div>
        </div>
        <p className="db-todo-form-note">{t('todoFormNote')}</p>
      </div>
    </BoardModal>
  )
}

function Panel(props: any) {
  const { t, runtime } = props
  const board: Board = runtime.board
  const ctx = runtime.ctx
  const snapshot = useSyncExternalStore(board.subscribe, board.getSnapshot)
  // The framework binds these selector hooks to the same services with a
  // cached snapshot and a selector memo, so the panel need not subscribe by hand.
  const workspacesSnapshot = props.useWorkspaces(selectWhole)
  const sessions = props.useSessions(selectWhole) as SessionList
  // The Session UI status map carries every Session's pending approval or
  // question, including Sessions no panel is showing, so the board renders and
  // answers them here instead of sending the user into the Session.
  const statusSnapshot = (props.useSessionStatus ?? emptySessionStatus)(selectWhole) as Map<string, any>
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [folderId, setFolderId] = useState<string | null>(null)
  const [folderClosing, setFolderClosing] = useState(false)
  const [prefill, setPrefill] = useState<ComposerPrefill | null>(null)
  /** Workspace dialog currently open, if any. */
  const [wsDialog, setWsDialog] = useState<WorkspaceDialogState | null>(null)
  /** Whether the workspace management list is open. */
  const [wsManageOpen, setWsManageOpen] = useState(false)
  /** File the panel is previewing, with the turn whose recorded diffs it offers. */
  const [preview, setPreview] = useState<{
    sessionId: string
    path: string
    line?: number
    agentTurn?: number
    promptSeq?: number
    changes?: TurnChanges
  } | null>(null)
  /** The file whose "open with" menu is up, and where it anchors. */
  const [openMenu, setOpenMenu] = useState<OpenMenuTarget | null>(null)
  /**
   * Open one file the way the board's rules say.
   *
   * The rule decides first. A desktop that cannot take the gesture (a Web
   * deployment, or an application that is gone) falls back to the panel viewer
   * with a short notice, so a click never does nothing.
   * @param sessionId - Session whose workspace resolves the path.
   * @param path - file the click named.
   * @param line - line the reply's link named, when it named one.
   * @param agentTurn - Host turn whose change this file belongs to, when known.
   * @param promptSeq - log position of that turn's first message, when known.
   * @param changes - that turn's changed files, listed in the viewer.
   */
  /**
   * Open the "open with" menu for one file.
   * @param sessionId - Session whose workspace resolves the path.
   * @param path - file the menu acts on.
   * @param line - line to reveal when the board's viewer opens it.
   * @param changes - that turn's files, listed in the viewer.
   * @param point - viewport point the menu anchors at.
   */
  const openFileMenu = useCallback((
    sessionId: string, path: string, line: number | undefined, changes: TurnChanges | undefined, point: { x: number; y: number },
  ): void => {
    setOpenMenu({
      sessionId,
      path,
      ...(line === undefined ? {} : { line }),
      ...(changes === undefined ? {} : { changes }),
      x: point.x,
      y: point.y,
    })
  }, [])

  /**
   * Follow one reply link where the board's link rule says.
   * @param href - the link's address.
   */
  const openReplyLink = useCallback((href: string) => {
    if (board.linkTarget(href, runtime.browser.available()) === 'browser') {
      runtime.browser.open()
      runtime.browser.pull(href)
      return
    }
    // The main window routes a `_blank` open to the system browser.
    window.open(href, '_blank', 'noopener,noreferrer')
  }, [board, runtime])

  const openBoardFile = useCallback((
    sessionId: string, path: string, line?: number, agentTurn?: number, promptSeq?: number, changes?: TurnChanges,
  ): void => {
    const show = (): void => {
      board.rememberOpenPath(sessionId, path)
      setPreview({
        sessionId,
        path,
        ...(line === undefined ? {} : { line }),
        ...(agentTurn === undefined ? {} : { agentTurn }),
        ...(promptSeq === undefined ? {} : { promptSeq }),
        ...(changes === undefined ? {} : { changes }),
      })
    }
    const choice = board.openChoice(path)
    if (choice.target === 'preview') {
      show()
      return
    }
    void board.openExternally(sessionId, path, choice).then((outcome) => {
      if (outcome.kind === 'opened' || outcome.kind === 'revealed') {
        board.rememberOpenPath(sessionId, path)
        return
      }
      if (outcome.kind === 'fallback') {
        board.notify(t('openFallbackApp', { name: choice.appName ?? '' }))
        show()
        return
      }
      if (outcome.kind === 'unsupported') {
        board.notify(t('openDesktopOnly'))
        show()
        return
      }
      board.notify(t('openFailed', { message: outcome.message }))
    })
  }, [board, t])

  // A monotonic counter, not the clock: the same card can be picked twice within
  // one millisecond, and an unchanged nonce would leave the composer untouched.
  const prefillNonce = useRef(0)
  /** A quote a card sent to the composer; its nonce makes repeats distinct. */
  const [composerQuote, setComposerQuote] = useState<ComposerQuote | null>(null)
  const quoteNonce = useRef(0)
  const [workspaceQuery, setWorkspaceQuery] = useState('')
  const [filedQuery, setFiledQuery] = useState('')
  const [taskQuery, setTaskQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [, forceTick] = useState(0)
  const folderTimer = useRef<number | null>(null)
  /** Last folder group seen, kept so the dialog can animate out after it empties. */
  const folderSnapshot = useRef<FolderGroup | undefined>(undefined)
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  // The browser lives outside this tree, so the panel subscribes to it to know
  // whether to reserve the split column.
  const browserState = useBrowserState(runtime.browser)

  useEffect(() => {
    board.enterBoard()
    // Attached directories live in the Host ledger, not this panel's store.
    void board.loadWorkspaceRoots()
    // Heartbeat while the board is the active panel: a client-plugin reload
    // makes the layout drop its selected panel, and this marker is how the
    // plugin knows to select the board again instead of leaving the user in
    // the Session view.
    const beat = (): void => {
      try {
        window.sessionStorage.setItem(ACTIVE_MARKER_KEY, String(Date.now()))
      } catch {
        // Private mode or a full quota only loses the restore hint.
      }
    }
    beat()
    board.notePanelShown()
    const heartbeat = window.setInterval(beat, ACTIVE_HEARTBEAT_MS)
    return () => {
      window.clearInterval(heartbeat)
      board.panelOpen = false
      board.notePanelHidden()
    }
  }, [board])

  useEffect(() => {
    const timer = window.setInterval(() => forceTick(value => value + 1), 15000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => () => {
    if (folderTimer.current !== null) window.clearTimeout(folderTimer.current)
  }, [])

  const ui = board.getUi()
  // A dispatch bumps this nonce: drop the task search and put the status
  // filter back on 全部, so the card it just created is actually visible.
  useEffect(() => {
    setTaskQuery('')
    setStatusFilter('all')
  }, [snapshot.taskFilterNonce])
  // A new tab borrows the selected workspace's storage partition, so its
  // session matches what the sidebar browser would open in that folder.
  useEffect(() => {
    const selected = (workspacesSnapshot?.items ?? []).find((item: WorkspaceRow) => item.workspaceId === ui.selectedWorkspaceId)
    runtime.browser.setWorkspace(leaseWorkspace(selected?.path))
  }, [runtime.browser, workspacesSnapshot, ui.selectedWorkspaceId])
  // The card the user just dispatched into, or restored: it is scrolled into
  // view and every other card folds its answers.
  const focus = snapshot.focus ?? null
  /** Zone-wide fold signal behind the header's 收起全部 / 展开全部 control. */
  const replyFold = snapshot.replyFold ?? 0
  const repliesFolded = snapshot.repliesFolded === true
  const workspaces: WorkspaceRow[] = workspacesSnapshot?.items ?? []
  // A workspace removed by someone else must not linger in the filter. Wait
  // until the list has loaded, or the first paint would wipe a saved filter.
  const workspacePhase = (workspacesSnapshot as any)?.phase
  useEffect(() => {
    if (workspacePhase === 'pending') return
    board.pruneWorkspaceFilter(workspaces.map((item: WorkspaceRow) => item.workspaceId))
  }, [board, workspaces, workspacePhase, ui.workspaceFilterIds, ui.workspaceTagOrder])
  const threads = snapshot.threads
  // Filing moves a card out of the feed; the folder strip above keeps it.
  const feedThreads = threads.filter(thread => !thread.filed)
  const settings = board.getSettings()

  /** Open the dialog for one workspace action, with the counts its confirmation needs. */
  const openWorkspaceAction = (kind: 'rename' | 'roots' | 'remove', workspace: WorkspaceRow): void => {
    if (kind === 'rename') {
      setWsDialog({ kind: 'rename', workspaceId: workspace.workspaceId, title: workspace.title })
      return
    }
    if (kind === 'roots') {
      setWsDialog({ kind: 'roots', workspaceId: workspace.workspaceId, title: workspace.title, path: workspace.path })
      return
    }
    const running = workspace.sessionIds.filter(id => sessions.byId[id]?.running).length
    const cards = threads.filter(thread => thread.workspaceId === workspace.workspaceId && !thread.filed).length
    setWsDialog({
      kind: 'remove',
      workspaceId: workspace.workspaceId,
      title: workspace.title,
      path: workspace.path,
      running,
      cards,
    })
  }

  /**
   * Workspace tag state: all unfiled tasks, independent of the task search
   * and status filter. A workspace is in exactly one block, chosen by the
   * highest-priority status any of its tasks has. A workspace with no unfiled
   * task still gets a tag, in the quiet `idle` block.
   */
  const workspaceTagStatus = new Map<string, WorkspaceTagStatus>()
  for (const thread of feedThreads) {
    const bucket = workspaceTagBucket(threadStatus(thread))
    if (bucket === null) continue
    const merged = pickWorkspaceTagStatus(workspaceTagStatus.get(thread.workspaceId), bucket)
    if (merged !== undefined) workspaceTagStatus.set(thread.workspaceId, merged)
  }
  /**
   * The tag strip shows every workspace, not just the ones selected in the
   * card filter or the ones that happen to have a task. Its automatic order
   * leans on how recently and how often each workspace was used; once the
   * user drags an order in the dropdown, that order replaces this default.
   */
  const workspaceTagUsage = new Map<string, WorkspaceTagUsage>()
  for (const workspace of workspaces) {
    let lastUsedAt = 0
    let uses = 0
    for (const id of workspace.sessionIds) {
      const row = sessions.byId[id]
      if (!row || row.blank) continue
      uses += 1
      lastUsedAt = Math.max(lastUsedAt, lastActiveOf(row))
    }
    for (const thread of threads) {
      if (thread.workspaceId === workspace.workspaceId) lastUsedAt = Math.max(lastUsedAt, thread.updatedAt)
    }
    workspaceTagUsage.set(workspace.workspaceId, { lastUsedAt, uses })
  }
  const workspaceTagOrder = ui.workspaceTagOrder
  const orderedWorkspaceTags: WorkspaceTagEntry[] = orderWorkspaceTags(workspaces, workspaceTagUsage, Date.now(), workspaceTagOrder)
    .map(workspace => ({ workspace, status: workspaceTagStatus.get(workspace.workspaceId) ?? 'idle' }))
  const workspaceTagGroups: WorkspaceTagGroup[] = []
  for (const status of WORKSPACE_TAG_STATES) {
    const members = orderedWorkspaceTags.filter(entry => entry.status === status).map(entry => entry.workspace)
    if (members.length > 0) workspaceTagGroups.push({ status, workspaces: members })
  }

  const workspaceFilter = new Set(ui.workspaceFilterIds)
  /** Cards the workspace filter, status filter, and search box leave visible. */
  const visibleThreads = (() => {
    const query = taskQuery.trim()
    return feedThreads.filter(thread => {
      if (!workspaceFilter.has(thread.workspaceId)) return false
      if (statusFilter !== 'all') {
        const status = threadStatus(thread)
        const matchesStatus = statusFilter === 'running'
          ? status === 'running' || status === 'queued'
          : status === statusFilter
        if (!matchesStatus) return false
      }
      return threadMatches(thread, query)
    })
  })()
  // One pass over what is left visible for the header's tally: a filed card is
  // done with and never counts, and a card still waiting in the queue reports
  // as running. It follows the same filters as the list beside it.
  const tally = { running: 0, waiting: 0, done: 0, failed: 0, stopped: 0 }
  for (const thread of visibleThreads) {
    const status = threadStatus(thread)
    if (status === 'queued' || status === 'running') tally.running += 1
    else if (status === 'needs-input') tally.waiting += 1
    else if (status === 'done') tally.done += 1
    else if (status === 'failed') tally.failed += 1
    else if (status === 'stopped') tally.stopped += 1
  }

  /** Filed cards grouped by workspace; a workspace folder exists only after its first filing. */
  const folders = useMemo<FolderGroup[]>(() => {
    const groups = new Map<string, FolderGroup>()
    for (const thread of threads) {
      if (!thread.filed) continue
      const live = workspaces.find(item => item.workspaceId === thread.workspaceId)
      const filedAt = thread.filedAt ?? thread.updatedAt
      const existing = groups.get(thread.workspaceId)
      if (existing) {
        existing.threads.push(thread)
        existing.lastAt = Math.max(existing.lastAt, filedAt)
        continue
      }
      groups.set(thread.workspaceId, {
        workspaceId: thread.workspaceId,
        title: live ? workspaceLabel(live) : thread.workspaceTitle,
        path: live?.path ?? '',
        lastAt: filedAt,
        threads: [thread],
      })
    }
    return [...groups.values()]
      .map(group => ({
        ...group,
        threads: group.threads.sort((left, right) => (right.filedAt ?? 0) - (left.filedAt ?? 0)),
      }))
      .sort((left, right) => right.lastAt - left.lastAt)
  }, [threads, workspaces])

  const folder = folderId ? folders.find(group => group.workspaceId === folderId) : undefined
  // Restoring the last card of a folder empties it; the dialog still has its
  // group to fade out with instead of vanishing mid-animation.
  const shownFolder = folder ?? (folderClosing ? folderSnapshot.current : undefined)

  useEffect(() => {
    if (folder) folderSnapshot.current = folder
  }, [folder])

  const openFolder = (workspaceId: string): void => {
    if (folderTimer.current !== null) {
      window.clearTimeout(folderTimer.current)
      folderTimer.current = null
    }
    setFolderClosing(false)
    setFolderId(workspaceId)
  }

  /** Play the dialog's exit animation before unmounting it. */
  const closeFolder = (): void => {
    if (folderId === null) return
    setFolderClosing(true)
    folderTimer.current = window.setTimeout(() => {
      folderTimer.current = null
      setFolderId(null)
      setFolderClosing(false)
    }, 180)
  }

  const pickFiled = (thread: Thread): void => {
    setPrefill({
      kind: 'continue',
      workspaceId: thread.workspaceId,
      sessionId: thread.sessionId ?? '',
      nonce: prefillNonce.current += 1,
    })
    closeFolder()
  }

  /** Load one card's setup and Session brief into the composer as a new dispatch. */
  const reuseSetup = (thread: Thread): void => {
    if (!thread.sessionId) return
    setPrefill({
      kind: 'reuse',
      workspaceId: thread.workspaceId,
      sessionId: thread.sessionId,
      ...(thread.agentPreset === undefined ? {} : { agentPreset: thread.agentPreset }),
      nonce: prefillNonce.current += 1,
    })
  }

  /**
   * Put a todo's composed prompt and policy into the composer, keeping the
   * todo linked until the chip is removed or the dispatch is sent.
   */
  const previewTodo = (todo: Todo): void => {
    if (todo.workspaceId === undefined) return
    const policy = resolveTodoPolicy(todo.policy)
    const prompt = composeTodoPrompt(briefFromTodo(todo), policy)
    setPrefill({
      kind: 'todo',
      workspaceId: todo.workspaceId,
      sessionId: '',
      nonce: prefillNonce.current += 1,
      todo: {
        id: todo.id,
        prompt,
        model: todo.policy.model,
        effort: todo.policy.effort,
        permission: todo.policy.permission,
        agentPreset: todo.policy.agentPreset,
      },
    })
    board.setView('dispatch')
  }

  /** Put one filed card back into the feed; an emptied folder closes itself. */
  const restoreFiled = (thread: Thread): void => {
    const left = (folder?.threads ?? []).filter(candidate => candidate.id !== thread.id).length
    board.restore(thread)
    if (left === 0) closeFolder()
  }

  // --- Feed order -------------------------------------------------------------
  // One drag serves both layouts: the card being moved, the card under the
  // pointer, which of its two edges the drop lands on, and where that edge sits
  // on screen so the insertion line can be drawn over the feed.
  const [drag, setDrag] = useState<{
    id: string
    overId: string | null
    after: boolean
    /** Viewport box of the target, or null before the first dragover. */
    box: { left: number; top: number, width: number; height: number } | null
    /** Space between two items, so the line can sit in the middle of it. */
    gap: number
  } | null>(null)
  const layout = ui.feedLayout

  /**
   * Which of the target's two edges the pointer is past.
   *
   * The split leans towards "after" — dragging down (or rightwards in the grid)
   * is the common gesture — and a side that has been chosen holds until the
   * pointer leaves a small band, so the insertion line does not flicker while
   * the pointer travels along one edge.
   * @param box - the target's viewport box.
   * @param x - pointer position across the viewport.
   * @param y - pointer position down the viewport.
   * @param grid - whether the feed flows in rows, where the horizontal axis decides.
   * @param chosen - the side already chosen for this target, or null.
   * @returns whether the drop lands after the target.
   */
  const dropSideFrom = (
    box: { left: number; top: number; width: number; height: number },
    x: number,
    y: number,
    grid: boolean,
    chosen: boolean | null = null,
  ): boolean => {
    const ratio = grid ? (x - box.left) / Math.max(1, box.width) : (y - box.top) / Math.max(1, box.height)
    const bias = grid ? 0.5 : 0.42
    const band = 0.08
    if (chosen === null) return ratio > bias
    return chosen ? ratio > bias - band : ratio > bias + band
  }

  /** Same decision for a dragover event on one card or tile. */
  const dropSideOf = (event: React.DragEvent<HTMLElement>, grid: boolean, chosen: boolean | null = null): boolean => (
    dropSideFrom(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY, grid, chosen)
  )

  /** Box of one element, in the shape {@link dropSideFrom} wants. */
  const boxOf = (element: Element): { left: number; top: number; width: number; height: number } => {
    const rect = element.getBoundingClientRect()
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
  }

  /**
   * Space the feed keeps between two items.
   *
   * The insertion line is drawn in the middle of that space, so the gap reads
   * as one separator instead of a line hugging one card's border.
   * @param element - a card or tile whose parent holds the layout.
   * @returns the gap in pixels.
   */
  const gapOf = (element: Element | null | undefined): number => {
    const parent = element?.parentElement
    if (parent === null || parent === undefined) return 12
    const style = window.getComputedStyle(parent)
    const gap = Number.parseFloat(style.rowGap) || Number.parseFloat(style.columnGap) || 12
    return Number.isFinite(gap) ? gap : 12
  }

  /** The feed's scroll container, and where the pointer is while a drag runs. */
  const feedRef = useRef<HTMLElement | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  /** Latest drag state for the scroll loop, which outlives a single render. */
  const dragRef = useRef(drag)
  dragRef.current = drag

  /**
   * Keep the feed scrolling while a dragged card is held near its edge.
   *
   * A long feed only shows a screenful, so without this a card could never be
   * moved past the fold. The scroll speed grows with how far the pointer is
   * past the edge, and the drop target is re-read after each frame, because the
   * card under a stationary pointer changes when the feed moves.
   */
  useEffect(() => {
    if (drag === null) return undefined
    const EDGE = 80
    const MAX_STEP = 26
    let frame = 0
    const tick = (): void => {
      frame = window.requestAnimationFrame(tick)
      const feed = feedRef.current
      const at = pointer.current
      const current = dragRef.current
      if (feed === null || at === null || current === null) return
      const rect = feed.getBoundingClientRect()
      const over = at.y < rect.top + EDGE ? at.y - (rect.top + EDGE) : at.y > rect.bottom - EDGE ? at.y - (rect.bottom - EDGE) : 0
      if (over !== 0) {
        const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, Math.round(over / 4)))
        const before = feed.scrollTop
        feed.scrollTop += step
        if (feed.scrollTop !== before) {
          // The pointer did not move, but the card under it did.
          const under = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>('[data-thread-id]') ?? null
          const id = under?.dataset.threadId
          if (under !== null && id !== undefined && id !== current.id && id !== current.overId) {
            const box = boxOf(under)
            setDrag({
              ...current,
              overId: id,
              after: dropSideFrom(box, at.x, at.y, layout === 'grid', null),
              box,
              gap: gapOf(under),
            })
          }
        }
      }
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [drag !== null, layout])

  const beginDrag = (event: React.DragEvent<HTMLElement>, id: string): void => {
    // The payload is what makes a browser start a drag at all; the ids travel
    // in state because a drop target has to know which card is above it.
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
    // The grip is the drag source in the list layout, so the picture under the
    // pointer is the whole card rather than a 10px handle.
    const card = event.currentTarget.closest<HTMLElement>('[data-thread-id]')
    if (card !== null && typeof event.dataTransfer.setDragImage === 'function') {
      const box = card.getBoundingClientRect()
      event.dataTransfer.setDragImage(card, Math.min(Math.max(8, event.clientX - box.left), box.width - 8), Math.min(28, box.height / 2))
    }
    setDrag({ id, overId: null, after: false, box: null, gap: 12 })
  }

  const endDrag = (): void => {
    pointer.current = null
    setDrag(null)
  }

  const overCard = (event: React.DragEvent<HTMLElement>, id: string, grid: boolean): void => {
    if (drag === null) return
    // The scroll loop needs the pointer even when it is over the dragged card,
    // which has no drop target of its own.
    pointer.current = { x: event.clientX, y: event.clientY }
    if (drag.id === id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const after = dropSideOf(event, grid, drag.overId === id ? drag.after : null)
    if (drag.overId === id && drag.after === after) return
    const rect = event.currentTarget.getBoundingClientRect()
    setDrag({
      ...drag,
      overId: id,
      after,
      box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      gap: gapOf(event.currentTarget),
    })
  }

  const dropOn = (event: React.DragEvent<HTMLElement>, id: string, grid: boolean): void => {
    if (drag === null || drag.id === id) return
    event.preventDefault()
    board.reorderFeed(drag.id, id, drag.overId === id ? drag.after : dropSideOf(event, grid))
    endDrag()
  }

  /**
   * The insertion line: a full-width rule between two list cards, and a
   * full-height rule between two grid columns. It is painted over the feed at
   * fixed coordinates so nothing reflows while the pointer moves.
   */
  const dropIndicator = (() => {
    if (drag === null || drag.overId === null || drag.box === null) return null
    const box = drag.box
    // Half the gap, so "after this card" and "before the next one" land on the
    // same line: one separator in the space between two cards, never a pair.
    const offset = Math.round(drag.gap / 2)
    return layout === 'grid'
      ? {
        className: 'db-drop-indicator is-vertical',
        style: {
          left: Math.round(drag.after ? box.left + box.width + offset : box.left - offset) - 1,
          top: Math.round(box.top) - 2,
          height: Math.round(box.height) + 4,
        },
      }
      : {
        className: 'db-drop-indicator is-horizontal',
        style: {
          left: Math.round(box.left) - 2,
          top: Math.round(drag.after ? box.top + box.height + offset : box.top - offset) - 1,
          width: Math.round(box.width) + 4,
        },
      }
  })()

  /** One feed item in either layout. */
  const feedItem = (thread: Thread): React.ReactNode => (layout === 'grid'
    ? (
      <TaskTile
        key={thread.id}
        thread={thread}
        t={t}
        board={board}
        dragging={drag?.id === thread.id}
        onSelectWorkspace={workspaceId => board.selectWorkspace(workspaceId)}
        onDragStart={event => beginDrag(event, thread.id)}
        onDragEnd={endDrag}
        onDragOver={event => overCard(event, thread.id, true)}
        onDrop={event => dropOn(event, thread.id, true)}
      />
    )
    : (
      <ThreadCard
        key={thread.id}
        thread={thread}
        sessions={sessions}
        board={board}
        t={t}
        models={snapshot.models ?? null}
        modelDefault={snapshot.modelDefault ?? null}
        permissions={snapshot.permissions ?? null}
        permissionDefault={snapshot.permissionDefault ?? ''}
        agents={snapshot.agents ?? null}
        suggestNewAbove={settings.suggestNewAbove}
        focus={focus}
        replyFold={replyFold}
        repliesFolded={repliesFolded}
        drag={{
          dragging: drag?.id === thread.id,
          onDragStart: event => beginDrag(event, thread.id),
          onDragEnd: endDrag,
          onDragOver: event => overCard(event, thread.id, false),
          onDrop: event => dropOn(event, thread.id, false),
        }}
        onPreviewFile={(card, turn, path, line, changes) => {
          if (!card.sessionId) return
          openBoardFile(card.sessionId, path, line, turn.agentTurn, turn.promptSeq, changes)
        }}
        onFileMenu={(card, turn, path, line, changes, point) => {
          if (!card.sessionId) return
          openFileMenu(card.sessionId, path, line, changes, point)
        }}
        onOpenLink={openReplyLink}
        onSelectWorkspace={workspaceId => board.selectWorkspace(workspaceId)}
        onReuse={reuseSetup}
        onQuote={text => setComposerQuote({ text, nonce: quoteNonce.current += 1 })}
      />
    ))

  return (
    <div className="db-root">
      <div className="db-body">
        <div className="db-main">
          <header className="db-head">
            <div>
              <h1 className="db-title">{t('panel')}</h1>
              <div className="db-sub">
                {t('subtitle', { workspaces: workspaces.length, running: tally.running })}
                {tally.waiting > 0 ? ` · ${t('headerPending', { n: tally.waiting })}` : ''}
              </div>
            </div>
            <div className="db-head-actions">
              <button
                className={`db-btn${browserState.open ? ' is-primary' : ''}`}
                data-db="browser-trigger"
                disabled={!runtime.browser.available()}
                title={runtime.browser.available() ? t('browserOpenHint') : t('browserUnsupported')}
                onClick={() => runtime.browser.toggle()}
              >{t('browser')}</button>
              <button className="db-btn" title={t('refreshTitle')} onClick={() => { void ctx.sessions.refresh().catch(() => undefined) }}>
                {t('refreshTitle')}
              </button>
              <button className="db-btn" data-db="settings-trigger" onClick={() => setSettingsOpen(value => !value)}>{t('settings')}</button>
            </div>
          </header>

          {settingsOpen ? <SettingsPopover t={t} board={board} onClose={closeSettings} /> : null}

          <div className="db-viewtabs" role="tablist" aria-label={t('viewSwitch')}>
            <button
              type="button"
              role="tab"
              aria-selected={ui.view === 'dispatch'}
              className={`db-viewtab${ui.view === 'dispatch' ? ' is-active' : ''}`}
              data-db="view-dispatch"
              onClick={() => board.setView('dispatch')}
            >{t('viewDispatch')}</button>
            <button
              type="button"
              role="tab"
              aria-selected={ui.view === 'todo'}
              className={`db-viewtab${ui.view === 'todo' ? ' is-active' : ''}`}
              data-db="view-todo"
              onClick={() => board.setView('todo')}
            >
              {t('viewTodo')}
              <span className="db-viewtab-count">{snapshot.todos.filter(todo => todo.stage === 'open').length}</span>
            </button>
          </div>

          <div className="db-dispatch-pane" hidden={ui.view === 'todo'}>
          <WorkspaceZone
            t={t}
            workspaces={workspaces}
            sessions={sessions}
            statuses={statusSnapshot}
            collapsed={ui.workspaceCollapsed}
            filterIds={ui.workspaceFilterIds}
            targetId={ui.selectedWorkspaceId}
            query={workspaceQuery}
            onQuery={setWorkspaceQuery}
            onToggle={() => board.setWorkspaceCollapsed(!ui.workspaceCollapsed)}
            onTarget={workspaceId => board.selectWorkspace(workspaceId)}
            onToggleFilter={workspaceId => board.toggleWorkspaceFilter(workspaceId)}
            roots={snapshot.roots}
            rootsSupported={snapshot.rootsSupported}
            onCreate={() => setWsDialog({ kind: 'create' })}
            onManage={() => setWsManageOpen(true)}
            onAction={openWorkspaceAction}
          />

          {folders.length > 0 ? (
            <FolderStrip
              t={t}
              folders={folders}
              collapsed={ui.filedCollapsed}
              query={filedQuery}
              onQuery={setFiledQuery}
              onToggle={() => board.setFiledCollapsed(!ui.filedCollapsed)}
              onOpen={openFolder}
            />
          ) : null}

          <section className="db-feedzone">
            <ZoneHead
              title={t('tasksZone')}
              count={visibleThreads.length}
              glyph={<TasksGlyph />}
              lead={(
                <span className="db-zone-actions">
                  <button
                    type="button"
                    className="db-fold-all"
                    title={repliesFolded ? t('expandAllHint') : t('collapseAllHint')}
                    aria-label={repliesFolded ? t('expandAll') : t('collapseAll')}
                    disabled={visibleThreads.length === 0}
                    onClick={() => board.foldReplies(!repliesFolded)}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {repliesFolded
                        ? <path d="m7 9 5 5 5-5 M 7 4 l 5 5 5-5" />
                        : <path d="m7 15 5-5 5 5 M 7 20 l 5-5 5 5" />}
                    </svg>
                    <span className="db-fold-all-label">{repliesFolded ? t('expandAll') : t('collapseAll')}</span>
                  </button>
                  <div className="db-layout-tabs" role="tablist" aria-label={t('layoutToggleHint')}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={layout === 'list'}
                      className={`db-layout-tab${layout === 'list' ? ' is-active' : ''}`}
                      title={t('layoutList')}
                      aria-label={t('layoutList')}
                      onClick={() => board.setFeedLayout('list')}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3" y="4" width="18" height="5" rx="1.5" />
                        <rect x="3" y="15" width="18" height="5" rx="1.5" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={layout === 'grid'}
                      className={`db-layout-tab${layout === 'grid' ? ' is-active' : ''}`}
                      title={t('layoutGrid')}
                      aria-label={t('layoutGrid')}
                      onClick={() => board.setFeedLayout('grid')}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3" y="4" width="8" height="7" rx="1.5" />
                        <rect x="13" y="4" width="8" height="7" rx="1.5" />
                        <rect x="3" y="13" width="8" height="7" rx="1.5" />
                        <rect x="13" y="13" width="8" height="7" rx="1.5" />
                      </svg>
                    </button>
                  </div>
                  <WorkspaceStatusStrip
                    t={t}
                    orderedTags={orderedWorkspaceTags}
                    groups={workspaceTagGroups}
                    filterIds={ui.workspaceFilterIds}
                    tagWidth={ui.workspaceTagWidth}
                    manualOrder={ui.workspaceTagOrder}
                    onToggle={workspaceId => board.toggleWorkspaceFilter(workspaceId)}
                    onSetFilter={ids => board.setWorkspaceFilter(ids)}
                    onTagWidth={width => board.setWorkspaceTagWidth(width)}
                    onReorder={ids => board.setWorkspaceTagOrder(ids)}
                    onResetOrder={() => board.resetWorkspaceTagOrder()}
                  />
                </span>
              )}
            >
              <StatusTally t={t} running={tally.running} waiting={tally.waiting} done={tally.done} failed={tally.failed} stopped={tally.stopped} />
              <SearchBox value={taskQuery} placeholder={t('taskSearch')} clearLabel={t('searchClear')} onChange={setTaskQuery} />
              <StatusFilterPicker t={t} value={statusFilter} onChange={setStatusFilter} />
            </ZoneHead>

            <main
              className="db-feed"
              ref={feedRef}
              onDragOver={(event) => {
                if (drag === null) return
                // Keeps the drag alive over the gaps between cards, and feeds the
                // pointer to the edge-scroll loop.
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                pointer.current = { x: event.clientX, y: event.clientY }
              }}
            >
              {dropIndicator === null ? null : (
                <div className={dropIndicator.className} style={dropIndicator.style} aria-hidden />
              )}
              {snapshot.error ? <div className="db-error">{snapshot.error}</div> : null}
              {snapshot.storageNotice ? <div className="db-error is-storage">{snapshot.storageNotice}</div> : null}

              {ui.workspaceFilterIds.length === 0 ? (
                <div className="db-empty is-inline" data-db="workspace-filter-empty">
                  <strong>{t('workspaceFilterEmptyTitle')}</strong>
                  <span>{t('workspaceFilterEmptyBody')}</span>
                </div>
              ) : feedThreads.length === 0 ? (
                <div className="db-empty">
                  <strong>{workspaces.length === 0 ? t('emptyWorkspaces') : threads.length === 0 ? t('emptyTitle') : t('emptyFiledTitle')}</strong>
                  {workspaces.length === 0 ? null : <span>{threads.length === 0 ? t('emptyBody') : t('emptyFiledBody')}</span>}
                </div>
              ) : visibleThreads.length === 0 ? (
                <div className="db-empty is-inline">
                  <strong>{t('searchEmptyTasks')}</strong>
                  {taskQuery.trim().length > 0 ? <span>{`「${taskQuery.trim()}」`}</span> : null}
                </div>
              ) : layout === 'grid' ? (
                <div className="db-feed-grid">{visibleThreads.map(feedItem)}</div>
              ) : (
                visibleThreads.map(feedItem)
              )}
            </main>
          </section>

          <div className="db-composer-wrap">
            {snapshot.toast ? (
              <div className="db-toast" key={snapshot.toast.id} role="status">{snapshot.toast.text}</div>
            ) : null}
            <Composer
              t={t}
              board={board}
              workspaces={workspaces}
              sessions={sessions}
              settings={settings}
              models={snapshot.models ?? null}
              modelDefault={snapshot.modelDefault ?? null}
              permissions={snapshot.permissions ?? null}
              permissionDefault={snapshot.permissionDefault ?? ''}
              agents={snapshot.agents ?? null}
              workspaceId={ui.selectedWorkspaceId}
              onWorkspace={workspaceId => board.selectWorkspace(workspaceId)}
              todos={snapshot.todos}
              prefill={prefill}
              quote={composerQuote}
            />
          </div>
          </div>

          {ui.view === 'todo' ? (
            <TodoView
              t={t}
              board={board}
              snapshot={snapshot}
              workspaces={workspaces}
              onPreview={previewTodo}
            />
          ) : null}

          {openMenu === null ? null : (
            <FileOpenMenu
              target={openMenu}
              t={t}
              board={board}
              onClose={() => setOpenMenu(null)}
              onPreview={() => {
                const target = openMenu
                setOpenMenu(null)
                if (target === null) return
                board.rememberOpenPath(target.sessionId, target.path)
                setPreview({
                  sessionId: target.sessionId,
                  path: target.path,
                  ...(target.line === undefined ? {} : { line: target.line }),
                  ...(target.changes === undefined ? {} : { changes: target.changes }),
                })
              }}
            />
          )}

          {preview !== null ? (
            <FilePreview
              key={`${preview.sessionId}:${preview.path}`}
              sessionId={preview.sessionId}
              path={preview.path}
              {...(preview.line === undefined ? {} : { line: preview.line })}
              {...(preview.agentTurn === undefined ? {} : { agentTurn: preview.agentTurn })}
              {...(preview.promptSeq === undefined ? {} : { promptSeq: preview.promptSeq })}
              {...(preview.changes === undefined ? {} : { changes: preview.changes })}
              board={board}
              onMenu={(path, point) => openFileMenu(preview.sessionId, path, undefined, preview.changes, point)}
              t={t}
              onClose={() => setPreview(null)}
            />
          ) : null}

          {wsManageOpen ? (
            <WorkspaceManageDialog
              t={t}
              workspaces={workspaces}
              sessions={sessions}
              roots={snapshot.roots}
              onCreate={() => {
                setWsManageOpen(false)
                setWsDialog({ kind: 'create' })
              }}
              onAction={(kind, workspace) => {
                setWsManageOpen(false)
                openWorkspaceAction(kind, workspace)
              }}
              onClose={() => setWsManageOpen(false)}
            />
          ) : null}
          {wsDialog?.kind === 'create' ? (
            <WorkspaceCreateDialog t={t} board={board} onClose={() => setWsDialog(null)} />
          ) : null}
          {wsDialog?.kind === 'rename' ? (
            <WorkspaceRenameDialog
              key={`ws-rename-${wsDialog.workspaceId}`}
              t={t}
              board={board}
              workspaceId={wsDialog.workspaceId}
              title={wsDialog.title}
              onClose={() => setWsDialog(null)}
            />
          ) : null}
          {wsDialog?.kind === 'roots' ? (
            <WorkspaceRootsDialog
              key={`ws-roots-${wsDialog.workspaceId}`}
              t={t}
              board={board}
              path={wsDialog.path}
              title={wsDialog.title}
              onClose={() => setWsDialog(null)}
            />
          ) : null}
          {wsDialog?.kind === 'remove' ? (
            <WorkspaceRemoveDialog
              key={`ws-remove-${wsDialog.workspaceId}`}
              t={t}
              board={board}
              workspaceId={wsDialog.workspaceId}
              title={wsDialog.title}
              running={wsDialog.running}
              cards={wsDialog.cards}
              onClose={() => setWsDialog(null)}
            />
          ) : null}

          {shownFolder ? (
            <FolderDialog
              key={shownFolder.workspaceId}
              t={t}
              folder={shownFolder}
              closing={folderClosing}
              onClose={closeFolder}
              onPick={pickFiled}
              onRestore={restoreFiled}
            />
          ) : null}
        </div>
        {wantsSplit(browserState) ? (
          <BrowserSlot host={runtime.browser} label={t('browser')} width={browserState.splitWidth} />
        ) : null}
      </div>
    </div>
  )
}

/**
 * Return control above the Session composer.
 *
 * It renders only for the Session the user opened from the board, so Sessions
 * reached from the sidebar keep their normal chrome.
 */
function SessionReturnDock(props: any) {
  const runtime: Runtime | null = props.runtime ?? currentRuntime
  if (!runtime) return null
  const board: Board = runtime.board
  const snapshot = useSyncExternalStore(board.subscribe, board.getSnapshot)
  const sessionId = typeof props.sessionId === 'string' ? props.sessionId : undefined
  if (!sessionId || snapshot.returnSessionId !== sessionId) return null
  const t: Locale = typeof props.t === 'function' ? props.t : runtime.ctx.locale.bind(NS)
  return (
    <div className="db-return-dock">
      <button type="button" className="db-return-btn" onClick={() => board.backToBoard()}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 18-6-6 6-6" />
        </svg>
        {t('backToBoard')}
      </button>
      {snapshot.error ? <span className="db-return-error">{snapshot.error}</span> : null}
    </div>
  )
}

function PanelIcon(props: any) {
  const { size, active } = props
  const runtime: Runtime | null = props.runtime ?? currentRuntime
  if (!runtime) return null
  const board: Board = runtime.board
  const snapshot = useSyncExternalStore(board.subscribe, board.getSnapshot)
  const showDot = snapshot.unread > 0
  return (
    <span className="db-icon" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="6" cy="6" r="2.3" />
        <circle cx="18" cy="7" r="2.3" />
        <circle cx="12" cy="18" r="2.3" />
        <path d="M8.2 7.05 15.7 7.4" />
        <path d="M7.2 8.2 10.9 15.8" />
        <path d="M16.7 9.2 13.1 15.8" />
      </svg>
      {showDot && !active ? <span className="db-icon-dot" /> : null}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

// `layout` selects main panels; the Session view's return control needs it to
// put the board back on screen.
export const inject = ['slots', 'locale', 'layout', 'uiWorkspace', 'workspaces', 'sessions', 'uiSession', 'remote', 'remote.workspace', 'remote.session']

/**
 * Re-select the board when a client-plugin reload dropped the layout's panel.
 *
 * The layout clears its selected main panel whenever the `main` slot registry
 * changes (retainMainPanels), which is exactly what a hot reload of this plugin
 * does; without this the user lands in the current Session view. Only a marker
 * refreshed within the last few seconds counts, so an ordinary visit to a
 * Session is not undone.
 * @param ctx - client context carrying the layout service.
 */
function restoreBoardPanel(ctx: any): void {
  // A second attempt only runs when the first could not select the panel yet
  // (its slot registration was still missing); once the board is selected a
  // later retry could undo a navigation the user just started.
  const attempt = (step: number): void => {
    window.setTimeout(() => {
      const at = Number(window.sessionStorage.getItem(ACTIVE_MARKER_KEY) ?? '0')
      if (!(Date.now() - at < ACTIVE_RESTORE_WINDOW_MS)) return
      const layout = ctx.get?.('layout')
      if (typeof layout?.selectPanel !== 'function') return
      if (layout.panelInfo?.getSnapshot?.()?.activePanelId !== null) return
      try {
        layout.selectPanel(PANEL_ID)
      } catch {
        if (step < 2) attempt(step + 1)
      }
    }, step === 0 ? 400 : 900)
  }
  attempt(0)
}

export function apply(ctx: any): void {
  installStyles()
  ctx.effect(() => ctx.locale.register(NS, DICTS), 'dispatch-board: dictionaries')

  const board = new Board(ctx)
  ctx.effect(() => {
    board.start()
    return () => { board.dispose() }
  }, 'dispatch-board: engine')

  const translate: Locale = ctx.locale.bind(NS)
  const runtime: Runtime = {
    ctx,
    board,
    browser: createBrowser({
      t: translate,
      selectPanel: () => { board.backToBoard() },
    }),
  }
  currentRuntime = runtime
  ctx.effect(() => () => { runtime.browser.dispose() }, 'dispatch-board: browser')

  // The permission domain is optional for this plugin: when both remotes are
  // composed the picker appears, otherwise the board keeps working without it.
  ctx.inject(['remote.commands', 'remote.permissionPresets'], (controlCtx: any) => {
    controlCtx.effect(() => {
      board.attachControlRemotes(controlCtx)
      return () => board.attachControlRemotes(null)
    }, 'dispatch-board: dispatch pickers')
  })

  // The Agent-preset roster is optional too, and lives in its own injection
  // scope: reading `remote.agentPresets` from the root context is refused when
  // the plugin did not declare the dependency, which used to hide the picker on
  // deployments that do mount the domain.
  ctx.inject(['remote.agentPresets'], (agentCtx: any) => {
    agentCtx.effect(() => {
      board.attachAgentRemotes(agentCtx)
      return () => board.attachAgentRemotes(null)
    }, 'dispatch-board: agent presets')
  })

  // The `@` and `/` catalogs are optional as a group: opening a Session
  // prewarms these namespaces, so the board must query from the scope that
  // declares them. A deployment without them keeps the board and just shows
  // empty candidate menus.
  ctx.inject(['remote.fileReferences', 'remote.commands', 'remote.skills'], (inputCtx: any) => {
    inputCtx.effect(() => {
      board.attachInputRemotes(inputCtx)
      return () => board.attachInputRemotes(null)
    }, 'dispatch-board: input catalogs')
  })

  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
    inject: () => ({ runtime }),
  }, Panel)), 'dispatch-board: main panel')

  ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'dispatch-board.return',
    order: 40,
    locale: NS,
    inject: () => ({ runtime }),
  }, SessionReturnDock)), 'dispatch-board: session return bar')

  restoreBoardPanel(ctx)

  const t: Locale = ctx.locale.bind(NS)
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 5,
    locale: NS,
    label: () => t('panel'),
    inject: () => ({ runtime }),
  }, PanelIcon)), 'dispatch-board: sidebar entry')
}
