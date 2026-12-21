/**
 * The board's third top-level view: «AI狼人杀».
 *
 * This is a spectator screen, not a task tool. It polls the arena routes for
 * one game snapshot plus the events after a cursor; the Host owns the game
 * loop and the LLM calls. The screen is always the god view: every seat's true
 * role, every private event and every captured inner monologue are visible
 * here, by design.
 */
import * as React from 'react'
import {
  ARENA_CALL_TIMEOUT_MS,
  ARENA_MAX_CALLS,
  ARENA_MAX_DAYS,
  ARENA_MAX_INPUT_TOKENS,
  ARENA_MEMORY_MAX_CHARS,
  ARENA_OPTIONAL_TITLES,
  ARENA_PHASE_LABELS,
  ARENA_REVIEW_DEFAULT_QUOTA,
  ARENA_REVIEW_MAX_QUOTA,
  ARENA_REVIEW_MIN_QUOTA,
  ARENA_ROLE_LABELS,
  ARENA_TIMEOUT_MAX_MS,
  ARENA_TIMEOUT_MIN_MS,
  arenaRulesVersionOf,
  defaultSeatNames,
  describeArenaEvent,
  nextArenaCall,
} from './arena.ts'
import { ArenaCheckbox, ArenaNumber, ArenaSelect } from './arena-controls.tsx'

const { useCallback, useEffect, useMemo, useRef, useState } = React

// ── constants & small helpers ──────────────────────────────────────────────

const ARENA_PREFS_KEY = 'dsh.dispatch-board.arena-prefs.v2'
const ARENA_PREFS_LEGACY_KEY = 'dsh.dispatch-board.arena-prefs.v1'
const ARENA_SPLIT_KEY = 'dsh.dispatch-board.arena-split.v1'
const ARENA_SPLIT_DEFAULT_RATIO = 0.38
const ARENA_SPLIT_MIN_RATIO = 0.15
const ARENA_SPLIT_MAX_RATIO = 0.85
/** Height the shared separator track takes from the stage's vertical space. */
const ARENA_SPLITTER_TOTAL = 20
const MINUTE_SEC = Math.round(ARENA_TIMEOUT_MIN_MS / 1000)
const MAX_TIMEOUT_SEC = Math.round(ARENA_TIMEOUT_MAX_MS / 1000)
const DEFAULT_TIMEOUT_SEC = Math.round(ARENA_CALL_TIMEOUT_MS / 1000)

const STATUS_LABELS: Record<string, string> = {
  running: '进行中',
  paused: '已暂停',
  interrupted: '已中断',
  finished: '已结束',
  aborted: '已中止',
}

const SIDE_LABELS: Record<string, string> = {
  wolves: '狼人阵营获胜',
  good: '好人阵营获胜',
}

const GOD_STATUS_LABELS: Record<string, string> = {
  meeting: '复盘会进行中',
  judging: '上帝评判中',
  'awaiting-confirm': '待你确认',
  done: '上帝评判已完成',
  error: '上帝流程出错',
}

const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending: '未开始',
  running: '进行中',
  paused: '已暂停',
  done: '已完成',
  skipped: '已跳过',
  error: '出错',
  failed: '出错',
}

const JUDGE_STATUS_LABELS: Record<string, string> = {
  pending: '等待复盘会结束',
  running: '上帝正在评判…',
  done: '已完成',
  error: '评判失败',
}

const CALL_LABELS: Record<string, string> = {
  wolf_chat: '狼队密聊',
  wolf_vote: '狼队选刀',
  seer: '预言家查验',
  witch: '女巫用药',
  hunter: '猎人开枪',
  last_words: '遗言',
  speech: '白天发言',
  vote: '放逐投票',
  self_explode: '狼人自爆',
  witch_observe: '女巫观察',
  review_post: '复盘发言',
}

const EVENT_FILTERS: Array<[string, string]> = [
  ['all', '全部'],
  ['public', '公开'],
  ['private', '私密'],
  ['vote', '投票'],
  ['night', '夜间'],
  ['thought', '内心 OS'],
]

const ARENA_TIER_META: Array<{ tier: 'S' | 'A' | 'B' | 'C' | 'D'; range: string; caption: string }> = [
  { tier: 'S', range: '≥ 8.50', caption: '统治级' },
  { tier: 'A', range: '7.50 – 8.49', caption: '强档' },
  { tier: 'B', range: '6.50 – 7.49', caption: '中坚' },
  { tier: 'C', range: '5.50 – 6.49', caption: '待提升' },
  { tier: 'D', range: '< 5.50', caption: '低谷' },
]

interface SetupSeat {
  seat: number
  name: string
  /** The `<providerId>/<model>` value from the DSH model catalog. */
  value: string
  /** Selected reasoning effort id; empty means "do not specify". */
  effort: string
}

interface ArenaPreflightState {
  status: 'running' | 'passed' | 'failed'
  results: Array<{
    provider?: string
    model?: string
    reasoningEffort?: string
    labels?: string[]
    ok?: boolean
    elapsedMs?: number
    error?: string
  }>
}

interface ArenaModelChoice {
  value: string
  effort: string
}

interface ArenaSeatIdentity {
  name: string
}

interface ArenaPrefs {
  v: 2
  /** Distinct models (with their chosen effort) used by the previous setup. */
  models: ArenaModelChoice[]
  /** Last editable names so manual tuning survives the next game. */
  seats: ArenaSeatIdentity[] | null
  /** The God AI model chosen last time (value + effort). */
  god: ArenaModelChoice | null
  reviewQuota: number
  timeoutSec: number
}

interface SeatInfo {
  seat: number
  name: string
  role: string
  alive: boolean
  model: { provider: string; model: string; reasoningEffort?: string } | null
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? '未知错误')
}

function clampTimeoutSec(value: unknown): number {
  const number = Number(value)
  if (!Number.isFinite(number)) return DEFAULT_TIMEOUT_SEC
  return Math.min(MAX_TIMEOUT_SEC, Math.max(MINUTE_SEC, Math.round(number)))
}

function timeoutMsOf(game: any): number {
  const raw = Number(game?.settings?.timeoutMs ?? game?.timeoutMs)
  if (Number.isFinite(raw) && raw >= ARENA_TIMEOUT_MIN_MS && raw <= ARENA_TIMEOUT_MAX_MS) return raw
  return ARENA_CALL_TIMEOUT_MS
}

function matchFilter(event: any, filter: string): boolean {
  if (filter === 'all') return true
  if (filter === 'public') return event.visibility === 'public'
  if (filter === 'private') return event.visibility !== 'public' && event.kind !== 'thought'
  if (filter === 'thought') return event.kind === 'thought'
  if (filter === 'vote') return event.kind === 'vote_result' || event.kind === 'hunter_shot' || event.kind === 'winner' || event.kind === 'wolf_target'
  if (filter === 'night') {
    return ['night_start', 'wolf_chat', 'wolf_target', 'seer_result', 'witch_action'].includes(event.kind)
  }
  return true
}

function fmtNumber(value: unknown): string {
  const n = Number(value)
  return Number.isFinite(n) ? n.toLocaleString('zh-CN') : '0'
}

function fmtWhen(value: unknown): string {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return ''
  const date = new Date(n)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function loadArenaSplitRatio(): number | null {
  try {
    const raw = window.localStorage.getItem(ARENA_SPLIT_KEY)
    if (raw === null) return null
    const ratio = Number(raw)
    return Number.isFinite(ratio) && ratio >= ARENA_SPLIT_MIN_RATIO && ratio <= ARENA_SPLIT_MAX_RATIO ? ratio : null
  } catch {
    return null
  }
}

/**
 * Height shared by the two panes: the stage's content box (its padding is not
 * resizable) minus the separator track. A missing layout (jsdom) falls back to
 * a nominal height so keyboard resizing still works in tests.
 */
function arenaSplitAvailable(stage: HTMLDivElement | null): number {
  if (stage === null) return 720
  const rect = stage.getBoundingClientRect()
  if (rect.height <= 1) return 720
  const style = window.getComputedStyle(stage)
  const padding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0)
  return Math.max(1, rect.height - padding - ARENA_SPLITTER_TOTAL)
}

function saveArenaSplitRatio(ratio: number | null): void {
  try {
    if (ratio === null) window.localStorage.removeItem(ARENA_SPLIT_KEY)
    else window.localStorage.setItem(ARENA_SPLIT_KEY, String(ratio))
  } catch {
    // Losing a panel height preference must never break the game view.
  }
}

function ruleSourceLabel(source: unknown): string {
  return source === 'god-loophole' ? '采纳上帝漏洞提案'
    : source === 'rule-update' ? '规则补全'
      : source === 'base' ? '初始规则'
        : '规则更新'
}

function ruleLineDiff(before: unknown, after: unknown): { added: string[]; removed: string[] } {
  if (typeof before !== 'string' || before.length === 0) return { added: [], removed: [] }
  const oldLines = before.split('\n').map(line => line.trim()).filter(line => line.length > 0)
  const newLines = typeof after === 'string' ? after.split('\n').map(line => line.trim()).filter(line => line.length > 0) : []
  const oldSet = new Set(oldLines)
  const newSet = new Set(newLines)
  return {
    added: Array.from(new Set(newLines.filter(line => !oldSet.has(line)))),
    removed: Array.from(new Set(oldLines.filter(line => !newSet.has(line)))),
  }
}

function ruleEffortLabel(value: unknown, catalog: Map<string, any>, provider: unknown, model: unknown): string {
  const effort = typeof value === 'string' ? value : ''
  if (effort.length === 0) return '默认推理'
  const entry = catalog.get(`${String(provider ?? '')}/${String(model ?? '')}`)
  return effortNameOf(entry, effort)
}

function providerGroups(models: any[]): Array<{ id: string; name: string; items: any[] }> {
  const groups = new Map<string, { id: string; name: string; items: any[] }>()
  for (const model of models) {
    const id = String(model.providerId ?? '')
    if (id.length === 0 || typeof model.value !== 'string') continue
    let group = groups.get(id)
    if (group === undefined) {
      group = { id, name: String(model.provider ?? id), items: [] }
      groups.set(id, group)
    }
    group.items.push(model)
  }
  return [...groups.values()]
}

function defaultChoiceValue(models: any[], modelDefault: any): string {
  if (modelDefault !== null && modelDefault !== undefined
    && typeof modelDefault.provider === 'string' && typeof modelDefault.model === 'string') {
    const wanted = `${modelDefault.provider}/${modelDefault.model}`
    const found = models.find(model => model.value === wanted)
    if (found !== undefined) return found.value
  }
  return typeof models[0]?.value === 'string' ? models[0].value : ''
}

function buildCatalog(models: any[] | null): Map<string, any> {
  const catalog = new Map<string, any>()
  if (Array.isArray(models)) {
    for (const model of models) {
      if (typeof model?.value === 'string' && model.value.length > 0) catalog.set(model.value, model)
    }
  }
  return catalog
}

function effortsOf(entry: any): any[] {
  return Array.isArray(entry?.efforts) ? entry.efforts : []
}

const EFFORT_FALLBACK_NAMES: Record<string, string> = {
  off: '关闭', none: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '极高', max: '最大',
}

function effortNameOf(entry: any, id: string): string {
  const found = effortsOf(entry).find(effort => String(effort?.id ?? '') === id)
  if (found?.name !== undefined && String(found.name).length > 0) return String(found.name)
  return EFFORT_FALLBACK_NAMES[id.toLowerCase()] ?? id
}

function defaultEffortOf(entry: any): string {
  const efforts = effortsOf(entry)
  const fallback = typeof entry?.defaultEffort === 'string' ? entry.defaultEffort : ''
  if (fallback.length > 0 && efforts.some(effort => String(effort?.id ?? '') === fallback)) return fallback
  return ''
}

function isOffEffort(id: string, name: string): boolean {
  return /^(off|none|disabled|关闭|无)$/i.test(id.trim()) || /^(off|none|disabled|关闭|无)$/i.test(name.trim())
}

/** How a seat's reasoning setting reads on its card and in event headers. */
function effortInfo(model: { reasoningEffort?: string } | null | undefined, catalog: Map<string, any>): { label: string; tone: 'on' | 'off' | 'default'; title: string } {
  if (model === null || model === undefined) return { label: '无推理', tone: 'off', title: '没有配置模型' }
  const entry = catalog.get(`${model.provider}/${model.model}`)
  const efforts = effortsOf(entry)
  const selected = typeof model.reasoningEffort === 'string' ? model.reasoningEffort : ''
  if (selected.length > 0) {
    const name = effortNameOf(entry, selected)
    if (isOffEffort(selected, name)) return { label: '推理关', tone: 'off', title: `推理等级：${name}（关闭）` }
    return { label: `推理 · ${name}`, tone: 'on', title: `推理等级：${name}（${selected}）` }
  }
  if (efforts.length === 0) {
    return { label: '无推理', tone: 'off', title: '当前模型没有可选推理等级' }
  }
  const fallback = defaultEffortOf(entry)
  if (fallback.length > 0) {
    const name = effortNameOf(entry, fallback)
    if (isOffEffort(fallback, name)) return { label: '推理关', tone: 'off', title: '模型默认关闭推理' }
    return { label: `推理 · ${name}`, tone: 'default', title: `模型默认推理等级：${name}` }
  }
  return { label: '推理 · 默认', tone: 'default', title: '未指定推理等级，由模型默认决定' }
}

function effortChoicesOf(entry: any): Array<{ value: string; label: string }> {
  const efforts = effortsOf(entry)
  if (efforts.length === 0) return [{ value: '', label: '无推理' }]
  const fallback = defaultEffortOf(entry)
  return [
    { value: '', label: fallback.length > 0 ? `默认（${effortNameOf(entry, fallback)}）` : '默认' },
    ...efforts.map(effort => ({ value: String(effort.id), label: String(effort.name ?? effort.id) })),
  ]
}

function emptyPrefs(): ArenaPrefs {
  return { v: 2, models: [], seats: null, god: null, reviewQuota: ARENA_REVIEW_DEFAULT_QUOTA, timeoutSec: DEFAULT_TIMEOUT_SEC }
}

function loadPrefs(): ArenaPrefs {
  if (typeof window === 'undefined') return emptyPrefs()
  try {
    const raw = window.localStorage.getItem(ARENA_PREFS_KEY) ?? window.localStorage.getItem(ARENA_PREFS_LEGACY_KEY)
    if (!raw) return emptyPrefs()
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object') return emptyPrefs()
    const models: ArenaModelChoice[] = []
    if (Array.isArray(parsed.models)) {
      for (const model of parsed.models) {
        if (models.length >= 9 || model === null || typeof model !== 'object') continue
        if (typeof model.value !== 'string' || model.value.length === 0) continue
        models.push({ value: model.value, effort: typeof model.effort === 'string' ? model.effort : '' })
      }
    }
    let seats: ArenaSeatIdentity[] | null = null
    if (Array.isArray(parsed.seats) && parsed.seats.length === 9) {
      seats = parsed.seats.map((item: any) => ({
        name: typeof item?.name === 'string' ? item.name : '',
      }))
    }
    let god: ArenaModelChoice | null = null
    if (parsed.god !== null && typeof parsed.god === 'object' && typeof parsed.god.value === 'string' && parsed.god.value.length > 0) {
      god = { value: parsed.god.value, effort: typeof parsed.god.effort === 'string' ? parsed.god.effort : '' }
    }
    const quotaNumber = Number(parsed.reviewQuota)
    const reviewQuota = Number.isInteger(quotaNumber) && quotaNumber >= ARENA_REVIEW_MIN_QUOTA && quotaNumber <= ARENA_REVIEW_MAX_QUOTA
      ? quotaNumber
      : ARENA_REVIEW_DEFAULT_QUOTA
    return { v: 2, models, seats, god, reviewQuota, timeoutSec: clampTimeoutSec(parsed.timeoutSec) }
  } catch {
    return emptyPrefs()
  }
}

function savePrefs(prefs: ArenaPrefs): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(ARENA_PREFS_KEY, JSON.stringify(prefs)) } catch { /* storage is optional */ }
}

function mutatePrefs(update: (prefs: ArenaPrefs) => ArenaPrefs): void {
  savePrefs(update(loadPrefs()))
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

/** Drop models that disappeared from the catalog; keep every chosen effort. */
function sanitizeRoster(list: unknown, catalog: Map<string, any>): ArenaModelChoice[] {
  const out: ArenaModelChoice[] = []
  const seen = new Set<string>()
  if (!Array.isArray(list)) return out
  for (const raw of list) {
    if (raw === null || typeof raw !== 'object') continue
    const value = (raw as any).value
    if (typeof value !== 'string') continue
    const entry = catalog.get(value)
    if (entry === undefined) continue
    const requested = typeof (raw as any).effort === 'string' ? (raw as any).effort : ''
    let effort = ''
    if (requested.length > 0) {
      effort = effortsOf(entry).some(item => String(item?.id ?? '') === requested) ? requested : defaultEffortOf(entry)
    }
    const key = `${value}\u0000${effort}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ value, effort })
    if (out.length >= 9) break
  }
  return out
}

function rostersFromSeats(seats: SetupSeat[]): ArenaModelChoice[] {
  const out: ArenaModelChoice[] = []
  const seen = new Set<string>()
  for (const seat of seats) {
    if (!seat.value) continue
    const key = `${seat.value}\u0000${seat.effort}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ value: seat.value, effort: seat.effort })
    if (out.length >= 9) break
  }
  return out
}

/** Randomly deal the cached roster across nine seats; cycle when short. */
function dealModels(roster: ArenaModelChoice[], fallbackValue: string, fallbackEffort: string): ArenaModelChoice[] {
  if (roster.length === 0) {
    return Array.from({ length: 9 }, () => ({ value: fallbackValue, effort: fallbackEffort }))
  }
  const pool = shuffle(roster)
  return Array.from({ length: 9 }, (_, index) => ({ ...pool[index % pool.length] }))
}

function freshIdentities(): ArenaSeatIdentity[] {
  return defaultSeatNames().map(name => ({ name }))
}

async function arenaRequest(query: string, body?: any): Promise<any> {
  const response = await fetch(new URL(`api/dispatch-board/arena${query}`, document.baseURI).href, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json', accept: 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(25_000),
  })
  const reply = await response.json().catch(() => null)
  if (reply === null || reply.ok !== true) {
    const message = typeof reply?.detail === 'string' && reply.detail.length > 0
      ? reply.detail
      : (typeof reply?.error === 'string' && reply.error.length > 0 ? reply.error : `请求失败（HTTP ${response.status}）`)
    throw new Error(message)
  }
  return reply
}

// ── icons ──────────────────────────────────────────────────────────────────

function SvgIcon({ size = 14, children }: { size?: number; children?: any }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >{children}</svg>
  )
}

function RoleIcon({ role, size = 14 }: { role: string; size?: number }) {
  if (role === 'wolf') {
    return (
      <SvgIcon size={size}>
        <circle cx="5.5" cy="9" r="1.9" />
        <circle cx="9.5" cy="5.5" r="1.9" />
        <circle cx="14.5" cy="5.5" r="1.9" />
        <circle cx="18.5" cy="9" r="1.9" />
        <path d="M12 11.2c-2.9 0-5.2 2.3-5.2 4.9 0 1.9 1.4 3.4 3.3 3.4h3.8c1.9 0 3.3-1.5 3.3-3.4 0-2.6-2.3-4.9-5.2-4.9Z" />
      </SvgIcon>
    )
  }
  if (role === 'seer') {
    return (
      <SvgIcon size={size}>
        <path d="M2.5 12s3.5-6.2 9.5-6.2S21.5 12 21.5 12s-3.5 6.2-9.5 6.2S2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="2.9" />
      </SvgIcon>
    )
  }
  if (role === 'witch') {
    return (
      <SvgIcon size={size}>
        <path d="M9 3h6" />
        <path d="M10 3v5.5L5.2 17a2.5 2.5 0 0 0 2.2 3.6h9.2a2.5 2.5 0 0 0 2.2-3.6L14 8.5V3" />
        <path d="M7.5 15h9" />
      </SvgIcon>
    )
  }
  if (role === 'hunter') {
    return (
      <SvgIcon size={size}>
        <circle cx="12" cy="12" r="7" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        <circle cx="12" cy="12" r="1.4" />
      </SvgIcon>
    )
  }
  return (
    <SvgIcon size={size}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5 20c.6-3.4 3.4-5.5 7-5.5s6.4 2.1 7 5.5" />
    </SvgIcon>
  )
}

function MoonIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" /></SvgIcon>
}
function SunIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </SvgIcon>
  )
}
function BallotIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="m8 12 2.5 2.5L16 9" />
    </SvgIcon>
  )
}
function SparkIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9Z" />
      <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" />
    </SvgIcon>
  )
}
function ModelIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M12 3 4.5 7v10L12 21l7.5-4V7Z" />
      <path d="M4.5 7 12 11l7.5-4M12 11v10" />
    </SvgIcon>
  )
}
function MaskIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 6h16v6a8 8 0 0 1-16 0Z" />
      <path d="M8.5 10h.01M15.5 10h.01M9 14c1 .8 2 1.2 3 1.2s2-.4 3-1.2" />
    </SvgIcon>
  )
}
function LockIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </SvgIcon>
  )
}
function ArrowIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M5 12h14M13 6l6 6-6 6" /></SvgIcon>
}
function CrownIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M3 18h18M4 8l4 4 4-6 4 6 4-4-1.5 8h-13Z" /></SvgIcon>
}
function ClockIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></SvgIcon>
}
function WarnIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M12 3 2.5 20h19Z" /><path d="M12 9v5M12 17h.01" /></SvgIcon>
}
function TrashIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6M14 11v6" />
    </SvgIcon>
  )
}
function RuleBookIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z" />
      <path d="M4 19a2 2 0 0 1 2-2h14M8.5 7.5h7M8.5 11h5" />
    </SvgIcon>
  )
}
function ChartIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 16v-4M12.5 16V8M17 16v-6" />
    </SvgIcon>
  )
}
function ShuffleIcon({ size = 14 }: { size?: number }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 7h4l10 10h4M3 17h4L17 7h4" />
      <path d="m18 4 3 3-3 3M18 14l3 3-3 3" />
    </SvgIcon>
  )
}
function ReplayIcon({ size = 14 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></SvgIcon>
}
function ChevronLeftIcon({ size = 13 }: { size?: number }) {
  return <SvgIcon size={size}><path d="m14 6-6 6 6 6" /></SvgIcon>
}
function ChevronRightIcon({ size = 13 }: { size?: number }) {
  return <SvgIcon size={size}><path d="m10 6 6 6-6 6" /></SvgIcon>
}
function PlayIcon({ size = 13 }: { size?: number }) {
  return <SvgIcon size={size}><path d="m8 5 11 7-11 7Z" /></SvgIcon>
}
function PauseIcon({ size = 13 }: { size?: number }) {
  return <SvgIcon size={size}><path d="M9 5v14M15 5v14" /></SvgIcon>
}
function CheckIcon({ size = 13 }: { size?: number }) {
  return <SvgIcon size={size}><path d="m5 12 4.5 4.5L19 7" /></SvgIcon>
}

// ── shared arena bits ──────────────────────────────────────────────────────

function RoleBadge({ role }: { role: string }) {
  return (
    <span className={`db-arena-role-chip role-${role}`}>
      <RoleIcon role={role} size={11} />
      <span>{ARENA_ROLE_LABELS[role as keyof typeof ARENA_ROLE_LABELS] ?? role}</span>
    </span>
  )
}

function SeatChip({
  seat,
  lookup,
  dead = false,
  showRole = false,
  showModel = true,
}: {
  seat: number
  lookup: Map<number, SeatInfo>
  dead?: boolean
  showRole?: boolean
  showModel?: boolean
}) {
  const info = lookup.get(seat)
  const cls = info === undefined ? '' : ` role-${info.role}`
  const roleLabel = info === undefined ? '' : ARENA_ROLE_LABELS[info.role as keyof typeof ARENA_ROLE_LABELS] ?? info.role
  const modelName = info?.model?.model ?? ''
  const modelTitle = info?.model ? `${info.model.provider}/${info.model.model}` : ''
  return (
    <span
      className={`db-arena-seat-chip${cls}${dead ? ' is-dead' : ''}`}
      title={info === undefined
        ? `${seat} 号`
        : `${seat} 号 ${info.name} · ${roleLabel}${modelTitle.length > 0 ? ` · 模型 ${modelTitle}` : ''}${info.alive ? '' : ' · 已出局'}`}
    >
      <span className="db-arena-seat-chip-main">
        {info === undefined ? null : <RoleIcon role={info.role} size={10} />}
        <span className="db-arena-seat-chip-no">{seat}</span>
        <span className="db-arena-seat-chip-name">{info?.name ?? '未知'}</span>
        {showRole && info !== undefined ? <span className="db-arena-seat-chip-role">{roleLabel}</span> : null}
      </span>
      {showModel && modelName.length > 0 ? (
        <span className="db-arena-seat-chip-model" title={`模型：${modelTitle}`}>{modelName}</span>
      ) : null}
    </span>
  )
}

/** A labelled piece of an action line: 发起 / 目标 / 结果 / 行动. */
function ActionPart({ label, children }: { label: string; children?: any }) {
  return (
    <span className="db-arena-action-part">
      <span className="db-arena-action-kicker">{label}</span>
      {children}
    </span>
  )
}

function ActorMeta({ seat, lookup, catalog }: { seat: number; lookup: Map<number, SeatInfo>; catalog: Map<string, any> }) {
  const info = lookup.get(seat)
  if (info === undefined) return <span className="db-arena-actor is-system"><span className="db-arena-actor-name">席位 {seat}</span></span>
  const effort = effortInfo(info.model, catalog)
  return (
    <div className="db-arena-actor-meta">
      <span className={`db-arena-actor role-${info.role}`}>
        <span className="db-arena-actor-badge"><RoleIcon role={info.role} size={13} /></span>
        <span className="db-arena-actor-seat">{String(info.seat).padStart(2, '0')}</span>
        <span className="db-arena-actor-name">{info.name}</span>
      </span>
      <RoleBadge role={info.role} />
      {info.model !== null ? (
        <span className="db-arena-chip is-model" title={`模型：${info.model.provider}/${info.model.model}`}>
          <ModelIcon size={11} />
          <span>{info.model.provider.length > 0 ? `${info.model.provider} / ` : ''}{info.model.model}</span>
        </span>
      ) : null}
      {info.model !== null ? (
        <span className={`db-arena-chip is-reasoning tone-${effort.tone}`} title={effort.title}>
          <SparkIcon size={11} />
          <span>{effort.label}</span>
        </span>
      ) : null}
    </div>
  )
}

function ThoughtBody({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 260 || text.split('\n').length > 4
  return (
    <div className={`db-arena-thought${open ? ' is-open' : ''}`}>
      <p className="db-arena-thought-text">{text.length > 0 ? text : '（模型没有输出思考内容）'}</p>
      {long ? (
        <button type="button" className="db-arena-thought-toggle" aria-expanded={open} onClick={() => setOpen(value => !value)}>
          {open ? '收起内心 OS' : '展开全部内心 OS'}
        </button>
      ) : null}
    </div>
  )
}

/** Animated horizontal tally used by both live voting and vote_result. */
function VoteTally({
  entries,
  lookup,
  exiled = null,
  topSeats = [],
  live = false,
}: {
  entries: Array<[number, number]>
  lookup: Map<number, SeatInfo>
  exiled?: number | null
  topSeats?: number[]
  live?: boolean
}) {
  if (entries.length === 0) {
    return <div className="db-arena-tally-empty">{live ? '还没有人投票。' : '没有有效票。'}</div>
  }
  const max = Math.max(1, ...entries.map(([, count]) => count))
  const sorted = entries.slice().sort((left, right) => right[1] - left[1] || left[0] - right[0])
  return (
    <div className={`db-arena-tally${live ? ' is-live' : ''}`} aria-label="得票统计">
      {sorted.map(([seat, count], index) => {
        const info = lookup.get(seat)
        const frac = count / max
        const isExiled = exiled === seat
        const isTop = topSeats.includes(seat)
        return (
          <div
            key={seat}
            className={`db-arena-tally-row role-${info?.role ?? 'villager'}${isExiled ? ' is-exiled' : ''}${isTop ? ' is-top' : ''}`}
            data-db={`arena-tally-${seat}`}
          >
            <span className={`db-arena-tally-person role-${info?.role ?? 'villager'}`}>
              <span className="db-arena-tally-name">
                <RoleIcon role={info?.role ?? 'villager'} size={11} />
                <span>{seat} 号</span>
                <span className="db-arena-tally-who">{info?.name ?? ''}</span>
              </span>
              {info?.model ? (
                <span className="db-arena-tally-model" title={`模型：${info.model.provider}/${info.model.model}`}>{info.model.model}</span>
              ) : null}
            </span>
            <span className="db-arena-tally-track">
              <span
                className="db-arena-tally-bar"
                style={{ transform: `scaleX(${frac})`, animationDelay: `${index * 70}ms` }}
              />
            </span>
            <span className="db-arena-tally-count">{count} 票{isExiled ? ' · 放逐' : isTop && exiled === null ? ' · 最高' : ''}</span>
          </div>
        )
      })}
    </div>
  )
}

function tallyEntriesOf(counts: unknown): Array<[number, number]> {
  if (counts === null || typeof counts !== 'object') return []
  const out: Array<[number, number]> = []
  for (const [seat, raw] of Object.entries(counts as Record<string, unknown>)) {
    const number = Number(seat)
    const count = Number(raw)
    if (Number.isInteger(number) && number >= 1 && Number.isFinite(count) && count > 0) out.push([number, count])
  }
  return out
}

/** Ballot-side identity: seat, name and role on the first line, model below. */
function BallotVoter({ seat, lookup }: { seat: number; lookup: Map<number, SeatInfo> }) {
  const info = lookup.get(seat)
  const roleLabel = info === undefined ? '' : ARENA_ROLE_LABELS[info.role as keyof typeof ARENA_ROLE_LABELS] ?? info.role
  return (
    <span className={`db-arena-ballot-voter role-${info?.role ?? 'villager'}`}>
      <span className="db-arena-ballot-person">
        <span className="db-arena-ballot-no">{seat}</span>
        <span className="db-arena-ballot-name">{info?.name ?? ''}</span>
        {info !== undefined ? <span className="db-arena-ballot-role">{roleLabel}</span> : null}
      </span>
      {info?.model ? (
        <span className="db-arena-ballot-model" title={`模型：${info.model.provider}/${info.model.model}`}>{info.model.model}</span>
      ) : null}
    </span>
  )
}

function VoteBoard({ event, lookup }: { event: any; lookup: Map<number, SeatInfo> }) {
  const data = event.data ?? {}
  const votes: Array<[number, number | null]> = Array.isArray(data.votes) ? data.votes : []
  const entries = tallyEntriesOf(data.counts)
  const exiled = typeof data.exiled === 'number' ? data.exiled : null
  const max = entries.length === 0 ? 0 : Math.max(...entries.map(([, count]) => count))
  const topSeats = max > 0 ? entries.filter(([, count]) => count === max).map(([seat]) => seat) : []
  const tied = exiled === null && topSeats.length > 1
  const runoff = data.pk === true
  const isPkVote = data.round === 'pk'
  const exiledInfo = exiled === null ? undefined : lookup.get(exiled)
  const outcome = exiled !== null
    ? `${exiled} 号 ${exiledInfo?.name ?? ''}${exiledInfo?.model?.model ? ` · ${exiledInfo.model.model}` : ''} 被放逐`
    : runoff
      ? `平票，${topSeats.map(seat => `${seat} 号`).join('、')}进入 PK 发言`
      : isPkVote && tied ? '重投再次平票，无人被放逐' : tied ? '平票，无人被放逐' : '无人被放逐'
  return (
    <article className="db-arena-event kind-vote_result" data-seq={event.seq} data-kind="vote_result" data-db="arena-event">
      <div className="db-arena-event-seq">#{event.seq}</div>
      <div className="db-arena-event-card db-arena-vote-event">
        <header className="db-arena-voteboard-head">
          <span className="db-arena-voteboard-title"><BallotIcon size={15} /> 第 {event.day} 天 · {isPkVote ? '平票 PK 重投' : '放逐投票'}</span>
          <span className={`db-arena-voteboard-outcome${exiled !== null ? ' is-exiled' : ''}`}>{outcome}</span>
        </header>
        <div className="db-arena-voteboard-body">
          <div className="db-arena-ballots">
            {votes.length === 0 ? <span className="db-arena-muted">没有投票记录。</span> : votes.map(([voter, target], index) => (
              <div
                key={voter}
                className={`db-arena-ballot is-cast${target === exiled && target !== null ? ' is-exiling' : ''}`}
                style={{ animationDelay: `${index * 35}ms` }}
              >
                <BallotVoter seat={voter} lookup={lookup} />
                <ArrowIcon size={12} />
                {typeof target === 'number'
                  ? <SeatChip seat={target} lookup={lookup} showRole />
                  : <span className="db-arena-ballot-abstain">弃票</span>}
              </div>
            ))}
          </div>
          <VoteTally entries={entries} lookup={lookup} exiled={exiled} topSeats={topSeats} />
        </div>
      </div>
    </article>
  )
}

function LiveVoteBoard({ state, lookup, activeSeat }: { state: any; lookup: Map<number, SeatInfo>; activeSeat: number | null }) {
  const order: number[] = Array.isArray(state.voteOrder) ? state.voteOrder : []
  const votes: Record<string, number | null> = state.votes !== null && typeof state.votes === 'object' ? state.votes : {}
  const isPk = state.phase === 'day_pk_vote'
  const pkSeats: number[] = Array.isArray(state.pkCandidates) ? state.pkCandidates : []
  const cast = order.filter(seat => Object.prototype.hasOwnProperty.call(votes, String(seat)))
  const counts = new Map<number, number>()
  for (const seat of cast) {
    const target = votes[String(seat)]
    if (typeof target === 'number') counts.set(target, (counts.get(target) ?? 0) + 1)
  }
  const activeInfo = activeSeat === null ? undefined : lookup.get(activeSeat)
  const activeText = activeSeat === null
    ? '等待下一位'
    : `${activeSeat} 号${activeInfo ? ` ${activeInfo.name}` : ''}${activeInfo?.model ? ` · ${activeInfo.model.model}` : ''} 思考中`
  return (
    <section className={`db-arena-voteboard is-live${isPk ? ' is-pk' : ''}`} aria-label={`${isPk ? '平票 PK 重投' : '放逐投票'}进行中`} data-db="arena-live-vote">
      <header className="db-arena-voteboard-head">
        <span className="db-arena-voteboard-title"><BallotIcon size={15} /> {isPk ? `平票 PK 重投 · ${pkSeats.map(seat => `${seat} 号`).join('、')}` : '放逐投票'} · 进行中</span>
        <span className="db-arena-voteboard-sub">
          {cast.length} / {order.length} 已投 · {activeText}
        </span>
      </header>
      <div className="db-arena-voteboard-body">
        <div className="db-arena-ballots">
          {order.map(seat => {
            const hasVote = Object.prototype.hasOwnProperty.call(votes, String(seat))
            const target = votes[String(seat)]
            const info = lookup.get(seat)
            const active = activeSeat === seat && !hasVote
            return (
              <div key={seat} className={`db-arena-ballot${hasVote ? ' is-cast' : ' is-pending'}${active ? ' is-active' : ''}`}>
                <BallotVoter seat={seat} lookup={lookup} />
                {hasVote ? (
                  <>
                    <ArrowIcon size={12} />
                    {typeof target === 'number'
                      ? <SeatChip seat={target} lookup={lookup} showRole />
                      : <span className="db-arena-ballot-abstain">弃票</span>}
                  </>
                ) : (
                  <>
                    <span className="db-arena-ballot-dots" aria-hidden="true">…</span>
                    <span className="db-arena-ballot-pending">{active ? '思考中' : '等待投票'}</span>
                  </>
                )}
              </div>
            )
          })}
        </div>
        <VoteTally entries={[...counts.entries()]} lookup={lookup} live />
      </div>
    </section>
  )
}

function ArenaEventItem({ event, lookup, catalog }: { event: any; lookup: Map<number, SeatInfo>; catalog: Map<string, any> }) {
  const kind = String(event.kind ?? '')
  const visibility = typeof event.visibility === 'string' ? event.visibility : ''
  let actor = typeof event.actor === 'number' ? event.actor : null
  // Older games stored `seer_result` / `witch_action` without an `actor`.
  // Their visibility still names the acting seat (`seat:<n>`), and the god
  // view knows the unique role holder, so attribution can be recovered even
  // when replaying a record written before actor was stored.
  if (actor === null && (kind === 'seer_result' || kind === 'witch_action')) {
    if (visibility.startsWith('seat:')) {
      const seat = Number(visibility.slice(5))
      if (Number.isInteger(seat) && lookup.has(seat)) actor = seat
    }
    if (actor === null) {
      const role = kind === 'seer_result' ? 'seer' : 'witch'
      for (const info of lookup.values()) {
        if (info.role === role) { actor = info.seat; break }
      }
    }
  }
  const data = event.data ?? {}
  const day = Number(event.day) || 1

  if (kind === 'night_start') {
    return (
      <div className="db-arena-divider kind-night_start" data-seq={event.seq} data-kind="night_start" data-db="arena-event">
        <span className="db-arena-divider-label"><MoonIcon size={14} /> 第 {day} 夜 · 天黑请闭眼</span>
      </div>
    )
  }
  if (kind === 'dawn') {
    const deaths: number[] = Array.isArray(data.deaths) ? data.deaths.filter((seat: unknown) => typeof seat === 'number') : []
    return (
      <div className="db-arena-divider is-dawn" data-seq={event.seq} data-kind="dawn" data-db="arena-event">
        <span className="db-arena-divider-label"><SunIcon size={15} /> 第 {day} 天 · 天亮了{deaths.length === 0 ? ' · 昨夜是平安夜' : ''}</span>
        {deaths.length > 0 ? (
          <span className="db-arena-deaths">
            {deaths.map(seat => <SeatChip key={seat} seat={seat} lookup={lookup} dead />)}
            <span className="db-arena-deaths-label">昨夜死亡</span>
          </span>
        ) : null}
      </div>
    )
  }
  if (kind === 'winner') {
    const side = data.side === 'wolves' ? '狼人阵营' : '好人阵营'
    return (
      <div className={`db-arena-divider is-winner side-${data.side === 'wolves' ? 'wolves' : 'good'}`} data-seq={event.seq} data-kind="winner" data-db="arena-event">
        <span className="db-arena-divider-label"><CrownIcon size={15} /> 游戏结束 · {side}获胜 · {String(data.reason ?? '')}</span>
      </div>
    )
  }
  if (kind === 'vote_result') return <VoteBoard event={event} lookup={lookup} />

  if (kind === 'thought') {
    return (
      <article className="db-arena-event kind-thought" data-seq={event.seq} data-kind="thought" data-db="arena-event">
        <div className="db-arena-event-seq">#{event.seq}</div>
        <div className="db-arena-event-card">
          <header className="db-arena-event-head">
            {actor !== null ? <ActorMeta seat={actor} lookup={lookup} catalog={catalog} /> : null}
            <span className="db-arena-event-tag is-thought"><SparkIcon size={11} /> 内心 OS · 仅上帝可见</span>
          </header>
          <ThoughtBody text={typeof event.text === 'string' ? event.text : ''} />
        </div>
      </article>
    )
  }

  if (kind === 'wolf_target') {
    const target = typeof data.target === 'number' ? data.target : null
    const votes = data.votes !== null && typeof data.votes === 'object' ? data.votes : {}
    return (
      <article className="db-arena-event kind-wolf_target tone-wolf" data-seq={event.seq} data-kind="wolf_target" data-db="arena-event">
        <div className="db-arena-event-seq">#{event.seq}</div>
        <div className="db-arena-event-card">
          <header className="db-arena-event-head">
            <span className="db-arena-actor is-team role-wolf">
              <span className="db-arena-actor-badge"><RoleIcon role="wolf" size={13} /></span>
              <span className="db-arena-actor-name">狼队</span>
            </span>
            <span className="db-arena-event-tag is-wolf"><LockIcon size={11} /> 狼队选刀 · 仅上帝可见</span>
          </header>
          <div className="db-arena-action-line db-arena-action-flow">
            <ActionPart label="发起"><RoleBadge role="wolf" /><span>狼队</span></ActionPart>
            <ArrowIcon size={13} />
            <ActionPart label="目标">
              {target !== null ? <SeatChip seat={target} lookup={lookup} showRole /> : <span className="db-arena-muted">空刀（不刀人）</span>}
            </ActionPart>
          </div>
          {Object.keys(votes).length > 0 ? (
            <div className="db-arena-mini-votes">
              {Object.entries(votes as Record<string, unknown>).map(([voter, choice]) => {
                const voterSeat = Number(voter)
                const targetSeat = typeof choice === 'number' ? choice : null
                return (
                  <span key={voter} className="db-arena-mini-vote">
                    <SeatChip seat={voterSeat} lookup={lookup} showRole />
                    <ArrowIcon size={11} />
                    {targetSeat !== null
                      ? <SeatChip seat={targetSeat} lookup={lookup} showRole />
                      : <span className="db-arena-muted">空刀</span>}
                  </span>
                )
              })}
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  // Every remaining player-spoken event shares the rich actor header.
  const wording = kind === 'wolf_chat' ? '狼队密聊 · 仅上帝可见'
    : kind === 'seer_result' ? '预言家查验 · 仅上帝可见'
      : kind === 'witch_action' ? '女巫用药 · 仅上帝可见'
        : kind === 'witch_observe' ? '女巫观察 · 仅本席可见'
        : kind === 'hunter_shot' ? '猎人开枪'
          : kind === 'last_words' ? '遗言'
            : kind === 'self_explode' ? '狼人自爆 · 立即入夜'
              : kind === 'speech' ? '白天发言'
                : CALL_LABELS[kind] ?? kind
  const tone = kind === 'wolf_chat' ? 'wolf'
    : kind === 'seer_result' ? 'seer'
      : kind === 'witch_action' ? 'witch'
        : kind === 'witch_observe' ? 'witch'
        : kind === 'hunter_shot' ? 'hunter'
          : kind === 'last_words' ? 'last_words'
            : kind === 'self_explode' ? 'wolf'
              : 'speech'
  const tagIcon = kind === 'wolf_chat' ? <LockIcon size={11} />
    : kind === 'seer_result' ? <RoleIcon role="seer" size={11} />
      : kind === 'witch_action' ? <RoleIcon role="witch" size={11} />
        : kind === 'witch_observe' ? <RoleIcon role="witch" size={11} />
        : kind === 'hunter_shot' ? <RoleIcon role="hunter" size={11} />
          : kind === 'last_words' ? <MaskIcon size={11} />
            : kind === 'self_explode' ? <RoleIcon role="wolf" size={11} />
              : <SparkIcon size={11} />

  let body: any
  if (kind === 'seer_result') {
    const target = typeof data.target === 'number' ? data.target : null
    const isWolf = data.isWolf === true
    body = (
      <div className="db-arena-action-line db-arena-action-flow">
        <ActionPart label="发起">
          {actor !== null ? <SeatChip seat={actor} lookup={lookup} showRole /> : <span>预言家</span>}
        </ActionPart>
        <ArrowIcon size={13} />
        <ActionPart label="目标">
          {target !== null ? <SeatChip seat={target} lookup={lookup} showRole /> : <span className="db-arena-muted">?</span>}
        </ActionPart>
        <ArrowIcon size={13} />
        <ActionPart label="查验结果">
          <span className={`db-arena-verdict${isWolf ? ' is-wolf' : ' is-good'}`}>
            <RoleIcon role={isWolf ? 'wolf' : 'villager'} size={12} />
            {isWolf ? '狼人' : '好人'}
          </span>
        </ActionPart>
      </div>
    )
  } else if (kind === 'witch_action') {
    const saved = data.save === true
    const poisoned = typeof data.poison === 'number'
    const targetSeat = saved ? Number(data.victim) : poisoned ? Number(data.poison) : null
    body = (
      <div className="db-arena-action-line db-arena-action-flow">
        <ActionPart label="发起">
          {actor !== null ? <SeatChip seat={actor} lookup={lookup} showRole /> : <span>女巫</span>}
        </ActionPart>
        <ArrowIcon size={13} />
        <ActionPart label="行动">
          {saved ? (
            <span className="db-arena-action-verb"><span className="db-arena-potion is-save"><RoleIcon role="witch" size={11} /> 解药</span><span>救下</span></span>
          ) : poisoned ? (
            <span className="db-arena-action-verb"><span className="db-arena-potion is-poison"><RoleIcon role="witch" size={11} /> 毒药</span><span>毒杀</span></span>
          ) : (
            <span className="db-arena-muted">今夜没有用药</span>
          )}
        </ActionPart>
        {targetSeat !== null && Number.isFinite(targetSeat) ? (
          <>
            <ArrowIcon size={13} />
            <ActionPart label="目标">
              <SeatChip seat={targetSeat} lookup={lookup} showRole />
            </ActionPart>
          </>
        ) : null}
      </div>
    )
  } else if (kind === 'hunter_shot') {
    const target = typeof data.target === 'number' ? data.target : null
    body = (
      <div className="db-arena-action-line db-arena-action-flow">
        <ActionPart label="发起">
          {actor !== null ? <SeatChip seat={actor} lookup={lookup} showRole /> : <span>猎人</span>}
        </ActionPart>
        <ArrowIcon size={13} />
        {target !== null ? (
          <>
            <ActionPart label="目标"><SeatChip seat={target} lookup={lookup} showRole /></ActionPart>
            <ArrowIcon size={13} />
            <ActionPart label="行动">
              <span className="db-arena-action-verb"><RoleIcon role="hunter" size={12} /> 开枪带走</span>
            </ActionPart>
          </>
        ) : (
          <ActionPart label="行动"><span className="db-arena-muted">放弃了开枪</span></ActionPart>
        )}
      </div>
    )
  } else if (kind === 'speech' || kind === 'last_words' || kind === 'wolf_chat') {
    body = <p className="db-arena-prose">{typeof event.text === 'string' ? event.text : describeArenaEvent(event)}</p>
  } else {
    body = <p className="db-arena-prose">{describeArenaEvent(event)}</p>
  }

  return (
    <article className={`db-arena-event kind-${kind} tone-${tone}`} data-seq={event.seq} data-kind={kind} data-db="arena-event">
      <div className="db-arena-event-seq">#{event.seq}</div>
      <div className="db-arena-event-card">
        <header className="db-arena-event-head">
          {actor !== null ? <ActorMeta seat={actor} lookup={lookup} catalog={catalog} /> : null}
          <span className={`db-arena-event-tag is-${tone}`}>{tagIcon}{wording}</span>
        </header>
        {body}
      </div>
    </article>
  )
}

// ── the view ───────────────────────────────────────────────────────────────

export interface ArenaViewProps {
  t: (key: string) => string
  snapshot: any
}

export function ArenaView({ t, snapshot }: ArenaViewProps) {
  const [booted, setBooted] = useState(false)
  const [available, setAvailable] = useState(false)
  const [games, setGames] = useState<any[]>([])
  const [lessons, setLessons] = useState<any[]>([])
  const [memories, setMemories] = useState<any[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [game, setGame] = useState<any | null>(null)
  const [events, setEvents] = useState<any[]>([])
  const [live, setLive] = useState<any | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [replayAt, setReplayAt] = useState<number | null>(null)
  const [replayAuto, setReplayAuto] = useState(false)
  const [setup, setSetup] = useState<SetupSeat[] | null>(null)
  const [setupDefault, setSetupDefault] = useState('')
  const [setupDefaultEffort, setSetupDefaultEffort] = useState('')
  const [setupTimeoutSec, setSetupTimeoutSec] = useState(String(DEFAULT_TIMEOUT_SEC))
  const [setupReviewQuota, setSetupReviewQuota] = useState(String(ARENA_REVIEW_DEFAULT_QUOTA))
  const [setupGodValue, setSetupGodValue] = useState('')
  const [setupGodEffort, setSetupGodEffort] = useState('')
  const [setupRosterNote, setSetupRosterNote] = useState('')
  const [setupError, setSetupError] = useState<string | null>(null)
  const [setupPreflight, setSetupPreflight] = useState<ArenaPreflightState | null>(null)
  const [lessonSelection, setLessonSelection] = useState<string[]>([])
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [ruleVersions, setRuleVersions] = useState<any[]>([])
  const [statistics, setStatistics] = useState<any | null>(null)
  const [ruleOpen, setRuleOpen] = useState(false)
  const [ruleViewVersion, setRuleViewVersion] = useState<number | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [feedRatio, setFeedRatio] = useState<number | null>(loadArenaSplitRatio)
  const [splitDragging, setSplitDragging] = useState(false)
  const [memoryViewSeat, setMemoryViewSeat] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [timeoutEditing, setTimeoutEditing] = useState(false)
  const [timeoutDraft, setTimeoutDraft] = useState(String(DEFAULT_TIMEOUT_SEC))
  const [timeoutError, setTimeoutError] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const splitDragRef = useRef<{ y: number; ratio: number; available: number } | null>(null)
  const stickRef = useRef(true)
  const selectedRef = useRef<string | null>(null)

  const models = Array.isArray(snapshot.models) ? snapshot.models : null
  const groups = models === null ? [] : providerGroups(models)
  const catalog = useMemo(() => buildCatalog(models), [models])
  const canStart = available === true && models !== null && models.length > 0

  useEffect(() => { selectedRef.current = selectedId }, [selectedId])

  // First load (and manual retry): the list of games plus the active id.
  useEffect(() => {
    let disposed = false
    void (async () => {
      try {
        const reply = await arenaRequest('')
        if (disposed) return
        setAvailable(reply.available === true)
        setGames(Array.isArray(reply.games) ? reply.games : [])
        setLessons(Array.isArray(reply.lessons) ? reply.lessons : [])
        if (Array.isArray(reply.ruleVersions)) setRuleVersions(reply.ruleVersions)
        if (reply.statistics !== undefined && reply.statistics !== null) setStatistics(reply.statistics)
        setError(null)
        setSelectedId(previous => previous === null && typeof reply.activeGameId === 'string' ? reply.activeGameId : previous)
      } catch (cause) {
        if (!disposed) setError(errorText(cause))
      } finally {
        if (!disposed) setBooted(true)
      }
    })()
    return () => { disposed = true }
  }, [reloadNonce])

  // While a game is selected: fetch its full snapshot once, then only the
  // events after our cursor. Polling is cheap and lives only while this tab
  // is mounted; the Host runner does not depend on it.
  useEffect(() => {
    if (selectedId === null) {
      setGame(null)
      setEvents([])
      setLive(null)
      setMemories([])
      setLessonSelection([])
      setReplayAt(null)
      setReplayAuto(false)
      return
    }
    let disposed = false
    let cursor = 0
    let initial = true
    let inFlight = false
    setGame(null)
    setEvents([])
    setLive(null)
    setMemories([])
    setLessonSelection([])
    setMemoryViewSeat(null)
    setReplayAt(null)
    setReplayAuto(false)
    stickRef.current = true

    const load = async () => {
      if (disposed || inFlight) return
      inFlight = true
      try {
        const reply = await arenaRequest(`?gameId=${encodeURIComponent(selectedId)}&after=${cursor}`)
        if (disposed) return
        if (Array.isArray(reply.games)) setGames(reply.games)
        setAvailable(reply.available === true)
        setGame(reply.game ?? null)
        if (Array.isArray(reply.lessons)) setLessons(reply.lessons)
        if (Array.isArray(reply.ruleVersions)) setRuleVersions(reply.ruleVersions)
        if (reply.statistics !== undefined && reply.statistics !== null) setStatistics(reply.statistics)
        if (Array.isArray(reply.memories)) setMemories(reply.memories)
        const incoming: any[] = Array.isArray(reply.events) ? reply.events : []
        if (incoming.length > 0) {
          const last = incoming[incoming.length - 1]
          if (last !== null && typeof last.seq === 'number') cursor = Math.max(cursor, last.seq)
          const replace = initial
          setEvents(previous => {
            if (replace) return incoming.slice()
            const seen = new Set(previous.map((event: any) => event.seq))
            const merged = previous.slice()
            for (const event of incoming) if (!seen.has(event.seq)) merged.push(event)
            merged.sort((left: any, right: any) => left.seq - right.seq)
            return merged
          })
        }
        initial = false
        setLive(reply.live ?? null)
        setError(null)
      } catch (cause) {
        if (!disposed) setError(errorText(cause))
      } finally {
        inFlight = false
      }
    }

    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void load()
    }, 800)
    const catchUp = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', catchUp)
    return () => {
      disposed = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', catchUp)
    }
  }, [selectedId, reloadNonce])

  // Auto-replay: one event per ~700ms until the end.
  useEffect(() => {
    if (!replayAuto || replayAt === null || replayAt >= events.length - 1) return
    const timer = window.setTimeout(() => {
      setReplayAt(value => value === null ? value : Math.min(events.length - 1, value + 1))
    }, 700)
    return () => window.clearTimeout(timer)
  }, [replayAuto, replayAt, events.length])

  useEffect(() => {
    if (!replayAuto) return
    if (replayAt !== null && replayAt >= events.length - 1) setReplayAuto(false)
  }, [replayAuto, replayAt, events.length])

  // Follow the tail when the reader is near the bottom; a scrolled-up reader
  // is left where they are.
  useEffect(() => {
    const node = logRef.current
    if (node === null || !stickRef.current) return
    node.scrollTop = node.scrollHeight
  }, [events.length, live?.text, live?.reasoning, filter, replayAt])

  useEffect(() => {
    if (setup === null && deleteTarget === null && !libraryOpen && !ruleOpen && !statsOpen && memoryViewSeat === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || busy) return
      if (setup !== null) setSetup(null)
      if (deleteTarget !== null) setDeleteTarget(null)
      if (libraryOpen) setLibraryOpen(false)
      if (ruleOpen) setRuleOpen(false)
      if (statsOpen) setStatsOpen(false)
      if (memoryViewSeat !== null) setMemoryViewSeat(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setup, deleteTarget, libraryOpen, ruleOpen, statsOpen, memoryViewSeat, busy])

  useEffect(() => {
    setTimeoutEditing(false)
    setTimeoutError(null)
  }, [selectedId])

  // Split-pane drag: the divider is the one shared border of both panes.
  // Dragging up grows the lower timeline (and shrinks the upper stage);
  // dragging down does the reverse. Track the pointer's delta from where the
  // drag started so grabbing anywhere on the separator never makes it jump.
  useEffect(() => {
    if (!splitDragging) return
    const onMove = (event: PointerEvent) => {
      const drag = splitDragRef.current
      if (drag === null) return
      const wanted = drag.ratio + (drag.y - event.clientY) / drag.available
      setFeedRatio(Math.min(ARENA_SPLIT_MAX_RATIO, Math.max(ARENA_SPLIT_MIN_RATIO, wanted)))
    }
    const onEnd = () => {
      splitDragRef.current = null
      setSplitDragging(false)
    }
    const onBlur = () => onEnd()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      window.removeEventListener('blur', onBlur)
    }
  }, [splitDragging])

  useEffect(() => {
    if (feedRatio !== null) saveArenaSplitRatio(feedRatio)
  }, [feedRatio])

  const gameTimeoutMs = timeoutMsOf(game)
  useEffect(() => {
    if (!timeoutEditing) setTimeoutDraft(String(Math.round(gameTimeoutMs / 1000)))
  }, [game?.id, gameTimeoutMs, timeoutEditing])

  const state = game?.state ?? null
  const lookup = useMemo(() => {
    const map = new Map<number, SeatInfo>()
    if (state === null || !Array.isArray(state.players)) return map
    const seats: any[] = Array.isArray(state.seats) ? state.seats : []
    for (const player of state.players) {
      const config = seats.find((item: any) => item?.seat === player.seat)
      map.set(player.seat, {
        seat: player.seat,
        name: typeof config?.name === 'string' && config.name.length > 0 ? config.name : `${player.seat} 号`,
        role: String(player.role ?? 'villager'),
        alive: player.alive !== false,
        model: config?.model !== null && typeof config?.model === 'object'
          ? {
              provider: String(config.model.provider ?? ''),
              model: String(config.model.model ?? ''),
              ...(typeof config.model.reasoningEffort === 'string' && config.model.reasoningEffort.length > 0
                ? { reasoningEffort: config.model.reasoningEffort }
                : {}),
            }
          : null,
      })
    }
    return map
  }, [state])

  const act = useCallback(async (body: any): Promise<any | null> => {
    setBusy(true)
    setError(null)
    try {
      const reply = await arenaRequest('', body)
      if (Array.isArray(reply.games)) setGames(reply.games)
      if (Array.isArray(reply.lessons)) setLessons(reply.lessons)
      if (Array.isArray(reply.ruleVersions)) setRuleVersions(reply.ruleVersions)
      if (reply.statistics !== undefined && reply.statistics !== null) setStatistics(reply.statistics)
      if (reply.game !== undefined && reply.game !== null) setGame(reply.game)
      return reply
    } catch (cause) {
      setError(errorText(cause))
      return null
    } finally {
      setBusy(false)
    }
  }, [])

  const openSetup = () => {
    if (models === null || models.length === 0) {
      setError('模型目录还没加载好，稍等片刻再开一局。')
      return
    }
    const prefs = loadPrefs()
    const value = defaultChoiceValue(models, snapshot.modelDefault)
    const entry = catalog.get(value)
    const effort = defaultEffortOf(entry)
    const roster = sanitizeRoster(prefs.models, catalog)
    const dealt = dealModels(roster, value, effort)
    const identities = prefs.seats !== null && prefs.seats.length === 9 ? prefs.seats : freshIdentities()
    setSetupDefault(value)
    setSetupDefaultEffort(effort)
    setSetupTimeoutSec(String(clampTimeoutSec(prefs.timeoutSec)))
    setSetupReviewQuota(String(prefs.reviewQuota))
    const godUsable = prefs.god !== null && catalog.has(prefs.god.value)
    setSetupGodValue(godUsable ? prefs.god!.value : value)
    setSetupGodEffort(godUsable ? prefs.god!.effort : effort)
    setSetupRosterNote(roster.length === 0
      ? '首次开局：9 席先用默认模型填充；开局后会记住这次选的模型。'
      : `沿用上次选的 ${roster.length} 个模型并随机分到 9 席${roster.length < 9 ? '（不足时循环复用）' : ''}。`)
    setSetupError(null)
    setSetupPreflight(null)
    setSetup(identities.map((identity, index) => ({
      seat: index + 1,
      name: identity.name,
      value: dealt[index].value,
      effort: dealt[index].effort,
    })))
  }

  const patchSetupSeat = (seat: number, patch: Partial<SetupSeat>) => {
    setSetup(previous => previous === null ? previous : previous.map(item => item.seat === seat ? { ...item, ...patch } : item))
  }

  const submitSetup = async () => {
    if (setup === null) return
    if (setup.some(seat => seat.value.length === 0)) {
      setSetupError('有席位还没有选模型。')
      return
    }
    const timeoutNumber = Number(setupTimeoutSec)
    if (!Number.isFinite(timeoutNumber) || !Number.isInteger(timeoutNumber)
      || timeoutNumber < MINUTE_SEC || timeoutNumber > MAX_TIMEOUT_SEC) {
      setSetupError(`单步超时请填 ${MINUTE_SEC}–${MAX_TIMEOUT_SEC} 之间的整数秒。`)
      return
    }
    const quotaNumber = Number(setupReviewQuota)
    if (!Number.isInteger(quotaNumber) || quotaNumber < ARENA_REVIEW_MIN_QUOTA || quotaNumber > ARENA_REVIEW_MAX_QUOTA) {
      setSetupError(`每席复盘次数请填 ${ARENA_REVIEW_MIN_QUOTA}–${ARENA_REVIEW_MAX_QUOTA} 的整数（0 表示跳过复盘会，直接由上帝评判）。`)
      return
    }
    if (setupGodValue.length === 0) {
      setSetupError('请为上帝 AI 选择模型。')
      return
    }
    const modelRefOf = (value: string, effort: string) => {
      const slash = value.indexOf('/')
      return {
        provider: slash < 0 ? '' : value.slice(0, slash),
        model: slash < 0 ? value : value.slice(slash + 1),
        ...(effort.length > 0 ? { reasoningEffort: effort } : {}),
      }
    }
    const seats = setup.map(seat => {
      return {
        seat: seat.seat,
        name: seat.name.trim(),
        model: modelRefOf(seat.value, seat.effort),
      }
    })
    setBusy(true)
    setSetupError(null)
    setSetupPreflight({ status: 'running', results: [] })
    const request = {
      op: 'new',
      seats,
      god: modelRefOf(setupGodValue, setupGodEffort),
      settings: { timeoutMs: timeoutNumber * 1000, reviewQuota: quotaNumber },
      preflight: true,
    }
    try {
      const reply = await arenaRequest('', request)
      if (reply.preflight !== undefined) {
        const results = Array.isArray(reply.preflight.results) ? reply.preflight.results : []
        const passed = reply.preflight.ok === true
        setSetupPreflight({ status: passed ? 'passed' : 'failed', results })
        if (!passed || reply.game === undefined || reply.game === null) {
          setSetupError('有模型未通过开局前连通性检测，请修改模型或点击重试。')
          return
        }
      }
      const newGame = reply.game
      if (newGame !== undefined && newGame !== null && typeof newGame.id === 'string') {
        savePrefs({
          v: 2,
          models: rostersFromSeats(setup),
          seats: setup.map(seat => ({ name: seat.name.trim() })),
          god: { value: setupGodValue, effort: setupGodEffort },
          reviewQuota: quotaNumber,
          timeoutSec: timeoutNumber,
        })
        setSetup(null)
        if (Array.isArray(reply.games)) setGames(reply.games)
        setGame(newGame)
        setEvents(Array.isArray(reply.events) ? reply.events : [])
        setLive(null)
        setMemories([])
        setLessonSelection([])
        setSelectedId(newGame.id)
        setReplayAt(null)
        setReplayAuto(false)
        setFilter('all')
        setTimeoutEditing(false)
        setTimeoutError(null)
      }
    } catch (cause) {
      setSetupPreflight(previous => previous?.status === 'running'
        ? { status: 'failed', results: previous.results }
        : previous)
      setSetupError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const saveTimeout = async () => {
    if (game === null || busy) return
    const seconds = Number(timeoutDraft)
    if (!Number.isFinite(seconds) || !Number.isInteger(seconds)
      || seconds < MINUTE_SEC || seconds > MAX_TIMEOUT_SEC) {
      setTimeoutError(`请填 ${MINUTE_SEC}–${MAX_TIMEOUT_SEC} 之间的整数秒`)
      return
    }
    setBusy(true)
    setTimeoutError(null)
    try {
      const reply = await arenaRequest('', { op: 'settings', id: game.id, settings: { timeoutMs: seconds * 1000 } })
      if (reply.game !== undefined && reply.game !== null) setGame(reply.game)
      if (Array.isArray(reply.games)) setGames(reply.games)
      mutatePrefs(prefs => ({ ...prefs, timeoutSec: seconds }))
      setTimeoutEditing(false)
    } catch (cause) {
      setTimeoutError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const chooseGame = (id: string) => {
    if (id === selectedId) return
    setError(null)
    setSelectedId(id)
  }

  const openDelete = (item: any) => {
    setDeleteError(null)
    setDeleteTarget(item)
  }

  const confirmDelete = async () => {
    if (deleteTarget === null || busy) return
    const target = deleteTarget
    setBusy(true)
    setDeleteError(null)
    setError(null)
    try {
      const reply = await arenaRequest('', { op: 'delete', id: target.id })
      const nextGames = Array.isArray(reply.games)
        ? reply.games
        : games.filter((item: any) => item.id !== target.id)
      setGames(nextGames)
      if (Array.isArray(reply.ruleVersions)) setRuleVersions(reply.ruleVersions)
      if (reply.statistics !== undefined && reply.statistics !== null) setStatistics(reply.statistics)
      setDeleteTarget(null)
      setError(null)
      if (selectedId === target.id) {
        const removedAt = games.findIndex((item: any) => item.id === target.id)
        const nextId = nextGames[Math.min(Math.max(removedAt, 0), nextGames.length - 1)]?.id ?? null
        setSelectedId(nextId)
        setGame(null)
        setEvents([])
        setLive(null)
        setReplayAt(null)
        setReplayAuto(false)
      }
    } catch (cause) {
      setDeleteError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const call = state === null ? null : nextArenaCall(state)
  const activeSeat = live?.seat ?? call?.seat ?? null
  const shownEvents = (replayAt === null ? events : events.slice(0, replayAt + 1))
    .filter((event: any) => event.kind !== 'review_post' && matchFilter(event, filter))
  const reviewPosts = events.filter((event: any) => event.kind === 'review_post')
  const pendingLessons: any[] = Array.isArray(game?.god?.judge?.pendingLessons) ? game.god.judge.pendingLessons : []
  const chosenLessonIds = lessonSelection.filter((id: string) => pendingLessons.some((item: any) => item.id === id))
  const memoryForView = memoryViewSeat === null ? null : memories.find((item: any) => item.seat === memoryViewSeat) ?? null
  const judge = game?.god?.judge && typeof game.god.judge === 'object' ? game.god.judge : null
  const review = game?.god?.review && typeof game.god.review === 'object' ? game.god.review : null
  const reviewErrors: any[] = Array.isArray(review?.errors) ? review.errors : []
  const latestRule = ruleVersions.reduce((best: any, item: any) =>
    best === null || Number(item?.version) > Number(best?.version) ? item : best, null)
  const viewedRule = ruleVersions.find((item: any) => Number(item.version) === Number(ruleViewVersion ?? latestRule?.version)) ?? latestRule
  const viewedRulePrevious = viewedRule === null
    ? null
    : ruleVersions.filter((item: any) => Number(item.version) < Number(viewedRule.version))
      .sort((left: any, right: any) => Number(right.version) - Number(left.version))[0] ?? null
  const viewedRuleDiff = ruleLineDiff(viewedRulePrevious?.text, viewedRule?.text)
  const statModels: any[] = Array.isArray(statistics?.models) ? statistics.models : []
  const statQualified = statModels.filter((item: any) => item.tier !== null && item.tier !== undefined)
  const statUnranked = statModels.filter((item: any) => item.tier === null || item.tier === undefined)
  const statTierMin = Number(statistics?.tierMinGames ?? 3)
  const ruleDecision = game?.god?.ruleDecision && typeof game.god.ruleDecision === 'object' ? game.god.ruleDecision : {}
  const acceptedRuleDecisions: any[] = Array.isArray(ruleDecision.accepted) ? ruleDecision.accepted : []
  const rejectedRuleDecisions: any[] = Array.isArray(ruleDecision.rejected) ? ruleDecision.rejected : []
  const ruleDecisionOf = (index: number): any | null => {
    const accepted = acceptedRuleDecisions.find((item: any) => Number(item?.index) === index)
    if (accepted !== undefined) return { status: 'accepted', version: Number(accepted.version) }
    const rejected = rejectedRuleDecisions.some((item: any) => Number(typeof item === 'number' ? item : item?.index) === index)
    return rejected ? { status: 'rejected' } : null
  }
  const loopholes: any[] = Array.isArray(judge?.loopholes) ? judge.loopholes : []
  const pendingRuleCount = loopholes.reduce((count, _item, index) => count + (ruleDecisionOf(index) === null ? 1 : 0), 0)
  const nextRuleVersion = Number(latestRule?.version ?? 0) + 1
  const currentRulesVersion = state === null ? null : arenaRulesVersionOf(state)
  const clampFeed = (ratio: number) => Math.min(ARENA_SPLIT_MAX_RATIO, Math.max(ARENA_SPLIT_MIN_RATIO, ratio))
  const moveSplitter = (deltaRatio: number) => setFeedRatio(previous => clampFeed((previous ?? ARENA_SPLIT_DEFAULT_RATIO) + deltaRatio))
  const resetSplitter = () => {
    setFeedRatio(null)
    saveArenaSplitRatio(null)
  }
  const onSplitterKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const height = arenaSplitAvailable(stageRef.current)
    if (event.key === 'ArrowUp') { event.preventDefault(); moveSplitter(24 / height) }
    else if (event.key === 'ArrowDown') { event.preventDefault(); moveSplitter(-24 / height) }
    else if (event.key === 'PageUp') { event.preventDefault(); moveSplitter(72 / height) }
    else if (event.key === 'PageDown') { event.preventDefault(); moveSplitter(-72 / height) }
    else if (event.key === 'Home') { event.preventDefault(); setFeedRatio(ARENA_SPLIT_MIN_RATIO) }
    else if (event.key === 'End') { event.preventDefault(); setFeedRatio(ARENA_SPLIT_MAX_RATIO) }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); resetSplitter() }
  }
  const jumpToSeq = (seq: number) => {
    const target = events.findIndex((event: any) => Number(event.seq) >= seq)
    if (target < 0) return
    setReplayAuto(false)
    setReplayAt(target)
    setFilter('all')
  }
  const toggleLesson = (id: string) => {
    setLessonSelection(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])
  }
  const resolveLessons = async (approve: string[], reject: string[]) => {
    if (game === null || busy) return
    if (approve.length === 0 && reject.length === 0) return
    const reply = await act({ op: 'resolve-lessons', id: game.id, approve, reject })
    if (reply !== null) {
      setLessonSelection([])
      if (Array.isArray(reply.lessons)) setLessons(reply.lessons)
    }
  }
  const resolveLoophole = async (index: number, decision: 'accept' | 'reject') => {
    if (game === null || busy) return
    await act({ op: 'resolve-loopholes', id: game.id, index, decision })
  }
  const deleteLesson = async (lessonId: string) => {
    if (busy) return
    setLibraryError(null)
    const reply = await act({ op: 'delete-lesson', lessonId })
    if (reply === null) setLibraryError('删除失败，请稍后重试。')
    else if (Array.isArray(reply.lessons)) setLessons(reply.lessons)
  }

  const replaying = replayAt !== null
  const hasTimeline = events.length > 0
  const liveVoting = !replaying && game !== null && game.status === 'running' && state !== null
    && (state.phase === 'day_vote' || state.phase === 'day_pk_vote') && state.winner === null
  const showResult = state !== null && state.winner !== null && state.winner !== undefined
  const setupRoster = setup === null ? [] : rostersFromSeats(setup)
  const setupGodEntry = catalog.get(setupGodValue)
  const setupGodEfforts = effortsOf(setupGodEntry)
  const timeoutSecValue = Math.round(gameTimeoutMs / 1000)
  const modelSelectGroups = groups.map(group => ({
    label: group.name,
    options: group.items.map((model: any) => ({
      value: String(model.value),
      label: `${String(model.name ?? model.value)} — ${String(model.provider ?? group.name)}`,
      search: `${String(model.id ?? '')} ${String(model.value)}`,
    })),
  }))
  const setupGodChoices = effortChoicesOf(setupGodEntry)

  return (
    <section className="db-arena-view" data-db="arena-view" aria-label={t('viewArena')}>
      <div className="db-arena-toolbar">
        <div className="db-arena-heading">
          <h2 className="db-arena-title">{t('viewArena')}</h2>
          <span className="db-arena-kicker">9 人狼人杀 · 上帝视角</span>
        </div>
        <span className="db-arena-spacer" />
        <span className="db-arena-toolbar-note">你只看戏，不发言也不投票</span>
        <button
          type="button"
          className="db-arena-btn is-quiet is-mini"
          data-db="arena-rule-open"
          onClick={() => { setRuleViewVersion(null); setRuleOpen(true) }}
          title="查看当前生效的规则与历史版本"
        ><RuleBookIcon size={12} /> 规则 · v{Number(latestRule?.version ?? currentRulesVersion ?? 1)}</button>
        <button
          type="button"
          className="db-arena-btn is-quiet is-mini"
          data-db="arena-stats-open"
          onClick={() => setStatsOpen(true)}
          title="查看各模型在各推理等级下的评分、称号与档位"
        ><ChartIcon size={12} /> 模型战绩</button>
        <button
          type="button"
          className="db-arena-btn is-quiet is-mini"
          data-db="arena-library-open"
          onClick={() => { setLibraryError(null); setLibraryOpen(true) }}
          title="查看已确认的公共经验库（往期复盘沉淀，由上帝整理并经你确认）"
        >公共经验库 · {lessons.length}</button>
        <button
          type="button"
          className="db-arena-btn is-primary is-arena-new"
          data-db="arena-new"
          disabled={busy || !canStart}
          title={canStart ? '选 9 个席位的模型，开一局' : (available ? '模型目录还没加载好' : '当前部署没有可用的模型服务')}
          onClick={openSetup}
        >{t('arenaNew')}</button>
      </div>

      {error !== null ? (
        <div className="db-arena-alert" role="alert" data-db="arena-error">
          <WarnIcon size={15} />
          <span>{error}</span>
          <span className="db-arena-spacer" />
          <button type="button" className="db-arena-btn is-quiet" onClick={() => setReloadNonce(value => value + 1)}>重试</button>
        </div>
      ) : null}
      {available === false && booted ? (
        <div className="db-arena-alert is-muted" role="status" data-db="arena-unavailable">
          这个部署没有可用的模型服务，AI狼人杀开不了局。已有对局仍可回放。
        </div>
      ) : null}

      <div className="db-arena-layout">
        <aside className="db-arena-history" aria-label="场次">
          <div className="db-arena-history-head">
            <span>场次</span>
            <span className="db-arena-history-count">{games.length}</span>
          </div>
          {games.length === 0 ? (
            <p className="db-arena-history-empty">还没有局。</p>
          ) : games.map(item => {
            const active = item.id === selectedId
            const statusLabel = STATUS_LABELS[item.status] ?? item.status
            return (
              <div
                key={item.id}
                className={`db-arena-game-row${active ? ' is-active' : ''}`}
                data-db={`arena-game-row-${item.id}`}
              >
                <button
                  type="button"
                  className="db-arena-game"
                  data-db={`arena-game-${item.id}`}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => chooseGame(item.id)}
                >
                  <span className="db-arena-game-top">
                    <span className={`db-arena-status is-${item.status}`}>{statusLabel}</span>
                    <span className="db-arena-game-when">{fmtWhen(item.createdAt)}</span>
                  </span>
                  <span className="db-arena-game-name">9 人狼人杀</span>
                  <span className="db-arena-game-meta">
                    {item.status === 'finished' && typeof item.winner === 'string'
                      ? SIDE_LABELS[item.winner] ?? '已结束'
                      : `第 ${item.day ?? 1} 天 · ${fmtNumber(item.usage?.calls)} 次调用`}
                  </span>
                </button>
                <button
                  type="button"
                  className="db-arena-game-delete"
                  data-db={`arena-delete-${item.id}`}
                  disabled={busy}
                  aria-label={`删除场次：${fmtWhen(item.createdAt)} · ${statusLabel}`}
                  title={item.status === 'running' ? '删除场次（会先中止进行中的对局）' : '删除场次'}
                  onClick={() => openDelete(item)}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            )
          })}
        </aside>

        <div className={`db-arena-stage${splitDragging ? ' is-resizing' : ''}`} data-db="arena-stage" ref={stageRef}>
          {!booted && game === null ? (
            <div className="db-arena-empty"><strong>正在走到戏台前…</strong></div>
          ) : selectedId === null ? (
            <div className="db-arena-empty">
              <p className="db-arena-empty-eyebrow">AI 多智能体互坑剧场</p>
              <h3>把几个竭尽全力争胜的 AI，放进同一场骗局。</h3>
              <p>9 个 AI 自己开一局狼人杀；你是唯一知道所有人底牌的观众。</p>
              <button type="button" className="db-arena-btn is-primary" disabled={busy || !canStart} onClick={openSetup}>开一局</button>
            </div>
          ) : game === null ? (
            <div className="db-arena-empty"><strong>正在翻这局的卷宗…</strong></div>
          ) : state === null ? (
            <div className="db-arena-empty"><strong>这局没有可读的状态。</strong></div>
          ) : (
            <>
              <div className="db-arena-stagebody" data-db="arena-stagebody">
              <div className="db-arena-stagehead">
                <div className="db-arena-phase">
                  <span className="db-arena-day">第 {state.day} 天</span>
                  <span className={`db-arena-phase-pill phase-${state.phase}`}>
                    {String(state.phase).startsWith('night') ? <MoonIcon size={12} />
                      : state.phase === 'day_vote' || state.phase === 'day_pk_vote' ? <BallotIcon size={12} />
                        : state.phase === 'last_words' ? <MaskIcon size={12} />
                          : <SunIcon size={12} />}
                    {ARENA_PHASE_LABELS[state.phase] ?? state.phase}
                  </span>
                  <span className={`db-arena-status is-${game.status}`}>{STATUS_LABELS[game.status] ?? game.status}</span>
                </div>
                <span className="db-arena-spacer" />
                <span className="db-arena-usage" title={`本局上限：${ARENA_MAX_DAYS} 天 / ${ARENA_MAX_CALLS} 次调用 / ${ARENA_MAX_INPUT_TOKENS} input tokens`}>
                  {fmtNumber(game.usage?.calls)} 次调用 · {fmtNumber(game.usage?.inputTokens)} in / {fmtNumber(game.usage?.outputTokens)} out
                </span>
                <div className="db-arena-timeout">
                  {!timeoutEditing ? (
                    <button
                      type="button"
                      className="db-arena-timeout-pill"
                      data-db="arena-timeout-edit"
                      title="单步超时阈值：模型较慢时可点此调大"
                      disabled={busy || game.status === 'finished' || game.status === 'aborted'}
                      onClick={() => {
                        setTimeoutDraft(String(timeoutSecValue))
                        setTimeoutError(null)
                        setTimeoutEditing(true)
                      }}
                    >
                      <ClockIcon size={12} /> 超时 {timeoutSecValue} 秒
                    </button>
                  ) : (
                    <span className="db-arena-timeout-editor">
                      <label className="db-arena-timeout-label">
                        <ClockIcon size={12} />
                        <span>超时</span>
                        <ArenaNumber
                          className="db-arena-timeout-input"
                          dataDb="arena-timeout-input"
                          ariaLabel="单步超时（秒）"
                          min={MINUTE_SEC}
                          max={MAX_TIMEOUT_SEC}
                          step={1}
                          value={timeoutDraft}
                          disabled={busy}
                          autoFocus
                          onChange={value => { setTimeoutDraft(value); setTimeoutError(null) }}
                          onKeyDown={event => {
                            if (event.key === 'Enter') { event.preventDefault(); void saveTimeout() }
                            if (event.key === 'Escape') { event.preventDefault(); setTimeoutEditing(false); setTimeoutError(null) }
                          }}
                        />
                        <span>秒</span>
                      </label>
                      <button type="button" className="db-arena-btn is-primary is-mini" data-db="arena-timeout-save" disabled={busy} onClick={() => { void saveTimeout() }}><CheckIcon size={12} /> 保存</button>
                      <button type="button" className="db-arena-btn is-quiet is-mini" disabled={busy} onClick={() => { setTimeoutEditing(false); setTimeoutError(null) }}>取消</button>
                    </span>
                  )}
                </div>
                <div className="db-arena-controls">
                  {game.status === 'running' ? (
                    <button type="button" className="db-arena-btn is-quiet" disabled={busy} onClick={() => { void act({ op: 'pause', id: game.id }) }}><PauseIcon size={12} /> 暂停</button>
                  ) : null}
                  {(game.status === 'paused' || game.status === 'interrupted') && game.pauseReason?.kind !== 'limit' ? (
                    <button type="button" className="db-arena-btn is-primary" disabled={busy} onClick={() => { void act({ op: 'resume', id: game.id }) }}>
                      <PlayIcon size={12} /> {game.pauseReason?.kind === 'invalid-output' ? '重试这一步' : '继续'}
                    </button>
                  ) : null}
                  {game.status === 'running' || game.status === 'paused' || game.status === 'interrupted' ? (
                    <button type="button" className="db-arena-btn is-danger-quiet" disabled={busy} onClick={() => { void act({ op: 'abort', id: game.id }) }}>中止</button>
                  ) : null}
                </div>
              </div>
              {timeoutError !== null ? <div className="db-arena-inline-error" role="alert">{timeoutError}</div> : null}

              {game.status === 'paused' || game.status === 'interrupted' ? (
                <div className="db-arena-suspended" role="status" data-db="arena-suspended">
                  <span className="db-arena-suspended-icon"><WarnIcon size={16} /></span>
                  <div className="db-arena-suspended-body">
                    <strong>
                      {game.status === 'interrupted' ? '这局被中断了'
                        : game.pauseReason?.kind === 'timeout' ? '这一步等超时了'
                          : game.pauseReason?.kind === 'invalid-output' ? '这一步的回复不合格式'
                            : game.pauseReason?.kind === 'model-error' ? '模型调用失败'
                              : game.pauseReason?.kind === 'limit' ? '这局碰到上限了'
                                : '这局停在这里了'}
                    </strong>
                    <span>{game.pauseReason?.message ?? (game.status === 'interrupted' ? 'DSH 在这局进行中退出，点继续可以接着跑。' : '已暂停。')}</span>
                  </div>
                  {game.pauseReason?.kind === 'timeout' ? (
                    <span className="db-arena-suspended-tip">可以在上方把「超时」调大，再点继续；这一小步会重新向模型提问。</span>
                  ) : null}
                  {game.pauseReason?.kind === 'limit' ? (
                    <span className="db-arena-suspended-tip">本局已达到上限，可以中止后回看。</span>
                  ) : null}
                </div>
              ) : null}

              <div className="db-arena-seats" role="list" aria-label="九席身份（上帝视角）">
                {state.players.map((player: any) => {
                  const info = lookup.get(player.seat)
                  const configModel = info?.model ?? null
                  const effort = effortInfo(configModel, catalog)
                  const active = activeSeat === player.seat
                  const roleLabel = ARENA_ROLE_LABELS[player.role as keyof typeof ARENA_ROLE_LABELS] ?? player.role
                  const seatMemory = memories.find((item: any) => item.seat === player.seat)
                  const seatMemoryText = typeof seatMemory?.text === 'string' ? seatMemory.text : ''
                  return (
                    <div
                      key={player.seat}
                      role="listitem"
                      data-db={`arena-seat-${player.seat}`}
                      className={`db-arena-seat role-${player.role}${player.alive ? '' : ' is-dead'}${active ? ' is-active' : ''}`}
                      title={`${player.seat} 号 · ${info?.name ?? ''} · ${roleLabel}${player.alive ? '' : ' · 已出局'} · ${configModel ? `${configModel.provider}/${configModel.model}` : '未配置模型'}`}
                    >
                      <div className="db-arena-seat-head">
                        <span className="db-arena-seat-no">{String(player.seat).padStart(2, '0')}</span>
                        <span className="db-arena-seat-name">{info?.name ?? `${player.seat} 号`}</span>
                        {!player.alive ? <span className="db-arena-seat-dead">已出局</span> : active ? <span className="db-arena-seat-acting"><span className="db-arena-pulse" aria-hidden="true" />行动中</span> : null}
                      </div>
                      <div className={`db-arena-seat-role role-${player.role}`}>
                        <RoleIcon role={player.role} size={13} />
                        <span>{roleLabel}</span>
                      </div>
                      <div className="db-arena-seat-meta">
                        <div className="db-arena-seat-line" title={configModel ? `模型：${configModel.provider}/${configModel.model}` : '未配置模型'}>
                          <ModelIcon size={11} />
                          <span className="db-arena-seat-meta-text">{configModel?.model || '未配置模型'}</span>
                        </div>
                        <div className={`db-arena-seat-line is-${effort.tone}`} title={effort.title}>
                          <SparkIcon size={11} />
                          <span className="db-arena-seat-meta-text">{effort.label}</span>
                        </div>
                        <div className="db-arena-seat-line">
                          <button
                            type="button"
                            className="db-arena-seat-memory-btn"
                            data-db={`arena-memory-${player.seat}`}
                            title="查看该席本局私有记忆（仅该席与上帝可见）"
                            onClick={() => setMemoryViewSeat(player.seat)}
                          >
                            <MaskIcon size={11} />
                            <span className="db-arena-seat-meta-text">小本本 · {seatMemoryText.length}/{ARENA_MEMORY_MAX_CHARS} 字</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {showResult ? (
                <div className={`db-arena-result side-${state.winner}`} data-db="arena-result">
                  <div className="db-arena-result-top">
                    <span className="db-arena-result-crown"><CrownIcon size={19} /></span>
                    <span className="db-arena-result-side">{SIDE_LABELS[state.winner] ?? state.winner}</span>
                    <span className="db-arena-result-reason">{state.winReason ?? ''}</span>
                  </div>
                  <div className="db-arena-truth">
                    {state.players.map((player: any) => {
                      const roleLabel = ARENA_ROLE_LABELS[player.role as keyof typeof ARENA_ROLE_LABELS] ?? player.role
                      const info = lookup.get(player.seat)
                      return (
                        <span key={player.seat} className={`db-arena-truth-item role-${player.role}${player.alive ? '' : ' is-dead'}`}>
                          <RoleIcon role={player.role} size={12} />
                          <span>{String(player.seat).padStart(2, '0')}</span>
                          <span>{info?.name ?? ''}</span>
                          <span className="db-arena-truth-role">{roleLabel}</span>
                          {info?.model?.model ? (
                            <span className="db-arena-truth-model" title={`模型：${info.model.provider}/${info.model.model}`}>{info.model.model}</span>
                          ) : null}
                        </span>
                      )
                    })}
                  </div>
                  {!game.god ? (
                    <>
                      {game.review?.status === 'done' ? (
                        <div className="db-arena-review">
                          <div className="db-arena-review-head">
                            <strong><SparkIcon size={13} /> 谁骗到了谁（旧版复盘）</strong>
                            <span>AI 复盘 · 事实以时间线为准</span>
                          </div>
                          <div className="db-arena-review-text">
                            {(typeof game.review.text === 'string' ? game.review.text : '')
                              .split(/(\[#\d+(?:\s*[–\-—~]\s*#?\d+)?\])/g)
                              .map((part: string, index: number) => {
                                const match = /^\[#(\d+)(?:\s*[–\-—~]\s*#?(\d+))?\]$/.exec(part)
                                if (match === null) return <React.Fragment key={index}>{part}</React.Fragment>
                                const endSeq = Number(match[2] ?? match[1])
                                const target = events.findIndex((event: any) => event.seq >= endSeq)
                                if (target < 0) return <span key={index}>{part}</span>
                                return (
                                  <button
                                    key={index}
                                    type="button"
                                    className="db-arena-review-link"
                                    title="跳到这段回放"
                                    onClick={() => { setReplayAuto(false); setReplayAt(target); setFilter('all') }}
                                  >{part}</button>
                                )
                              })}
                          </div>
                        </div>
                      ) : game.review?.status === 'pending' ? (
                        <div className="db-arena-review is-pending">AI 复盘正在写…</div>
                      ) : game.review?.status === 'error' ? (
                        <div className="db-arena-review is-error">
                          <span>复盘没写出来：{game.review.error ?? '未知错误'}</span>
                        </div>
                      ) : null}
                      <div className="db-arena-god-start">
                        <button
                          type="button"
                          className="db-arena-btn is-quiet is-mini"
                          data-db="arena-god-review-old"
                          disabled={busy || live !== null}
                          onClick={() => { void act({ op: 'review', id: game.id }) }}
                        ><CrownIcon size={12} /> 让上帝 AI 复盘并评判这局</button>
                        <span>旧局没有上帝评判；点击后先开复盘会，再由上帝总结、打分和选 MVP。</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <section className="db-arena-review-meeting" data-db="arena-review-meeting">
                        <div className="db-arena-review-head">
                          <strong><MaskIcon size={14} /> 复盘会</strong>
                          <span className="db-arena-review-status">
                            {REVIEW_STATUS_LABELS[review?.status ?? 'pending'] ?? review?.status ?? '等待'}
                          </span>
                          {review && review.quota > 0 && review.status !== 'skipped' ? (
                            <span className="db-arena-review-round">第 {Math.min(Number(review.round) || 1, review.quota)} / {review.quota} 轮</span>
                          ) : null}
                          <span className="db-arena-spacer" />
                          <span className="db-arena-review-note">各席发言 · 事实以回放为准 · 人数 {9} 席</span>
                        </div>
                        {review && (review.quota === 0 || review.status === 'skipped') ? (
                          <p className="db-arena-review-skipped">复盘会已跳过（每席 {review.quota ?? 0} 条），直接由上帝评判。</p>
                        ) : (
                          <>
                            <div className="db-arena-review-meta">
                              <span>每席最多 {review?.quota ?? ARENA_REVIEW_DEFAULT_QUOTA} 条</span>
                              <span>已发表 {review?.totalPosts ?? reviewPosts.length} 条</span>
                              {reviewErrors.length > 0 ? <span className="db-arena-review-errors">{reviewErrors.length} 席次复盘失败，已跳过</span> : null}
                            </div>
                            {reviewErrors.length > 0 ? (
                              <details className="db-arena-review-error-list">
                                <summary>查看复盘会失败记录</summary>
                                {reviewErrors.slice(-8).map((item: any, index: number) => (
                                  <p key={index}>{item.round ? `第 ${item.round} 轮 · ` : ''}{item.seat} 号：{item.message}</p>
                                ))}
                              </details>
                            ) : null}
                            <div className="db-arena-review-posts">
                              {reviewPosts.length === 0 ? (
                                <p className="db-arena-review-empty">复盘会还没有人发言。</p>
                              ) : reviewPosts.map((event: any) => (
                                <article key={event.seq} className="db-arena-review-post" data-db={`arena-review-post-${event.seq}`}>
                                  <header className="db-arena-review-post-head">
                                    <span className="db-arena-review-post-round">第 {event.data?.round ?? 1} 轮</span>
                                    <SeatChip seat={event.actor} lookup={lookup} showRole />
                                  </header>
                                  <p className="db-arena-prose">{event.text ?? describeArenaEvent(event)}</p>
                                  {Array.isArray(event.data?.memories) && event.data.memories.length > 0 ? (
                                    <div className="db-arena-review-candidates">
                                      <span>经验候选（交给上帝判断，尚未入库）</span>
                                      {event.data.memories.map((memory: any, index: number) => (
                                        <span key={index} className="db-arena-review-candidate">{String(memory)}</span>
                                      ))}
                                    </div>
                                  ) : null}
                                </article>
                              ))}
                            </div>
                            {live !== null && live.kind === 'review_post' ? (
                              <article className="db-arena-review-post is-live" data-db="arena-review-live">
                                <header className="db-arena-review-post-head">
                                  <span className="db-arena-review-post-round">第 {review?.round ?? 1} 轮</span>
                                  <SeatChip seat={live.seat} lookup={lookup} showRole />
                                  <span className="db-arena-event-tag is-live"><span className="db-arena-pulse" aria-hidden="true" /> 正在发言</span>
                                </header>
                                {typeof live.reasoning === 'string' && live.reasoning.length > 0 ? (
                                  <div className="db-arena-live-thought">
                                    <span className="db-arena-live-thought-label"><SparkIcon size={11} /> 内心 OS · 仅上帝可见 · 生成中</span>
                                    <p>{live.reasoning}</p>
                                  </div>
                                ) : null}
                                <p className="db-arena-prose is-streaming">{typeof live.text === 'string' && live.text.length > 0 ? live.text : '……'}<span className="db-arena-caret" aria-hidden="true" /></p>
                              </article>
                            ) : null}
                          </>
                        )}
                      </section>

                      <section className="db-arena-god" data-db="arena-god">
                        <div className="db-arena-review-head">
                          <strong><CrownIcon size={14} /> 上帝 AI 评判</strong>
                          <span className={`db-arena-god-status is-${judge?.status ?? 'pending'}`}>{JUDGE_STATUS_LABELS[judge?.status ?? 'pending'] ?? judge?.status ?? '等待'}</span>
                          {judge?.model ? (
                            <span className="db-arena-god-model" title="上帝 AI 使用的模型（只在赛后介入，不参与下棋）">
                              <ModelIcon size={11} /> {(judge.model as any).provider}/{(judge.model as any).model}
                            </span>
                          ) : null}
                          {judge?.rubricVersion ? <span className="db-arena-review-note">评分口径 {judge.rubricVersion}</span> : null}
                        </div>
                        {judge?.status === 'error' ? (
                          <div className="db-arena-god-error" role="alert">
                            <span>上帝流程没走完：{judge.error ?? '未知错误'}</span>
                            <button
                              type="button"
                              className="db-arena-btn is-quiet is-mini"
                              data-db="arena-god-retry"
                              disabled={busy || live !== null}
                              onClick={() => { void act({ op: 'review', id: game.id }) }}
                            >{review?.status !== 'done' && review?.status !== 'skipped' ? '继续复盘会与评判' : '重试上帝评判'}</button>
                          </div>
                        ) : null}
                        {judge !== null && judge.status !== 'done' && judge.status !== 'error' && live !== null && live.kind === 'god_judge' ? (
                          <article className="db-arena-review-post is-live" data-db="arena-god-live">
                            <header className="db-arena-review-post-head">
                              <span className="db-arena-god-live-label"><CrownIcon size={12} /> 上帝视角生成中</span>
                              <span className="db-arena-event-tag is-live"><span className="db-arena-pulse" aria-hidden="true" /> 正在评判</span>
                            </header>
                            {typeof live.reasoning === 'string' && live.reasoning.length > 0 ? (
                              <div className="db-arena-live-thought">
                                <span className="db-arena-live-thought-label"><SparkIcon size={11} /> 上帝思考中</span>
                                <p>{live.reasoning}</p>
                              </div>
                            ) : null}
                            <p className="db-arena-prose is-streaming">{typeof live.text === 'string' && live.text.length > 0 ? live.text.slice(0, 2000) : '……'}<span className="db-arena-caret" aria-hidden="true" /></p>
                          </article>
                        ) : null}
                        {judge?.status === 'done' ? (
                          <>
                            <div className="db-arena-god-summary" data-db="arena-god-summary">
                              <div className="db-arena-god-summary-kicker"><SparkIcon size={12} /> 局后总结与评判</div>
                              <p className="db-arena-god-summary-text">{judge.summary}</p>
                            </div>
                            <div className="db-arena-god-scores" aria-label="每席赛后评分">
                              {Array.isArray(judge.scores) ? judge.scores.slice().sort((left: any, right: any) => left.seat - right.seat).map((item: any) => {
                                const seatTitles = Array.isArray(judge.titles) ? judge.titles.filter((award: any) => award.seat === item.seat) : []
                                const isMvp = item.seat === judge.mvp
                                const isSvp = item.seat === judge.svp
                                return (
                                  <div
                                    key={item.seat}
                                    className={`db-arena-score-row${isMvp ? ' is-mvp' : ''}${isSvp ? ' is-svp' : ''}`}
                                    data-db={`arena-god-score-${item.seat}`}
                                  >
                                    <div className="db-arena-score-person"><SeatChip seat={item.seat} lookup={lookup} showRole /></div>
                                    <div className="db-arena-score-number"><strong>{Number(item.score).toFixed(1)}</strong><span>/ 10</span></div>
                                    <div className="db-arena-score-comment">{item.comment || '—'}</div>
                                    {isMvp ? <span className="db-arena-mvp-badge"><CrownIcon size={12} /> MVP · 胜方最佳</span> : null}
                                    {isSvp ? <span className="db-arena-svp-badge">SVP · 败方最佳</span> : null}
                                    {seatTitles.length > 0 ? (
                                      <span className="db-arena-title-badges">
                                        {seatTitles.map((award: any, index: number) => (
                                          <span key={`${award.title}-${index}`} className="db-arena-title-badge" title={award.reason || ''}>{award.title}</span>
                                        ))}
                                      </span>
                                    ) : null}
                                  </div>
                                )
                              }) : null}
                            </div>
                            {Array.isArray(judge.titles) ? (
                              <div className="db-arena-optional-titles" data-db="arena-god-titles">
                                <div className="db-arena-god-section-head">
                                  <strong><SparkIcon size={13} /> 可选称号</strong>
                                  <span>由上帝按实际表现决定是否颁发，可以空缺；同一席位可叠加多个称号，也可同时是 MVP / SVP</span>
                                </div>
                                {judge.titles.length > 0 ? (
                                  <div className="db-arena-title-awards">
                                    {judge.titles.map((award: any, index: number) => (
                                      <div key={`${award.title}-${award.seat}-${index}`} className="db-arena-title-award" data-db={`arena-title-${award.title}`}>
                                        <span className="db-arena-title-label">{award.title}</span>
                                        <SeatChip seat={award.seat} lookup={lookup} showRole />
                                        {award.reason ? <span className="db-arena-title-reason">{award.reason}</span> : null}
                                      </div>
                                    ))}
                                  </div>
                                ) : <p className="db-arena-review-empty">本局上帝没有颁发可选称号。</p>}
                              </div>
                            ) : null}
                            <div className="db-arena-confirms" data-db="arena-confirmations">
                              <section
                                className={`db-arena-confirm-panel is-rules${pendingRuleCount > 0 ? ' is-pending' : ''}`}
                                data-db="arena-god-loopholes"
                                data-confirm="rules"
                              >
                                <div className="db-arena-confirm-panel-head">
                                  <span className="db-arena-confirm-icon"><WarnIcon size={15} /></span>
                                  <div className="db-arena-confirm-title">
                                    <strong>待确认 · 规则修订</strong>
                                    <span>上帝从对局中发现的规则漏洞。采纳后会追加为新的规则版本，只对之后新开的局生效。</span>
                                  </div>
                                  <span className={`db-arena-confirm-count${pendingRuleCount > 0 ? ' is-pending' : ''}`}>{pendingRuleCount > 0 ? `${pendingRuleCount} 条待确认` : '已处理'}</span>
                                </div>
                                {loopholes.length > 0 ? (
                                  <div className="db-arena-loophole-list">
                                    {loopholes.map((item: any, index: number) => {
                                      const decision = ruleDecisionOf(index)
                                      return (
                                        <article
                                          key={index}
                                          className={`db-arena-loophole${decision === null ? ' is-pending' : decision.status === 'accepted' ? ' is-accepted' : ' is-rejected'}`}
                                          data-db={`arena-loophole-${index}`}
                                        >
                                          <div className="db-arena-loophole-body">
                                            <p className="db-arena-loophole-summary">{item.summary}</p>
                                            <p className="db-arena-loophole-rule"><span>建议规则：</span>{item.proposedRule}</p>
                                            <div className="db-arena-loophole-meta">
                                              {Array.isArray(item.evidenceSeqs) && item.evidenceSeqs.length > 0 ? (
                                                <span className="db-arena-loophole-evidence">
                                                  <span>证据</span>
                                                  {item.evidenceSeqs.map((seq: any) => (
                                                    <button key={seq} type="button" className="db-arena-review-link" title="跳到这段回放" onClick={() => jumpToSeq(Number(seq))}>#{seq}</button>
                                                  ))}
                                                </span>
                                              ) : null}
                                              {decision !== null && decision.status === 'accepted' ? (
                                                <span className="db-arena-loophole-decision is-accepted"><CheckIcon size={11} /> 已采纳 → 规则 v{decision.version}</span>
                                              ) : null}
                                              {decision !== null && decision.status === 'rejected' ? (
                                                <span className="db-arena-loophole-decision is-rejected">已忽略</span>
                                              ) : null}
                                            </div>
                                          </div>
                                          {decision === null ? (
                                            <div className="db-arena-loophole-actions">
                                              <button
                                                type="button"
                                                className="db-arena-btn is-primary is-mini"
                                                data-db={`arena-loophole-accept-${index}`}
                                                disabled={busy}
                                                onClick={() => { void resolveLoophole(index, 'accept') }}
                                              ><CheckIcon size={12} /> 采纳为 v{nextRuleVersion}</button>
                                              <button
                                                type="button"
                                                className="db-arena-btn is-quiet is-mini"
                                                data-db={`arena-loophole-reject-${index}`}
                                                disabled={busy}
                                                onClick={() => { void resolveLoophole(index, 'reject') }}
                                              >忽略</button>
                                            </div>
                                          ) : decision.status === 'accepted' ? (
                                            <button
                                              type="button"
                                              className="db-arena-btn is-quiet is-mini"
                                              onClick={() => { setRuleViewVersion(decision.version); setRuleOpen(true) }}
                                            ><RuleBookIcon size={12} /> 查看 v{decision.version}</button>
                                          ) : null}
                                        </article>
                                      )
                                    })}
                                  </div>
                                ) : <p className="db-arena-review-empty">上帝没有发现需要修补的规则漏洞。</p>}
                                <p className="db-arena-confirm-hint">采纳只会写入规则文本并生成新版本，不会自动修改 Host 裁判代码；旧版本保留只读。</p>
                              </section>

                              <section
                                className={`db-arena-confirm-panel is-lessons${pendingLessons.length > 0 ? ' is-pending' : ''}`}
                                data-db="arena-pending-lessons"
                                data-confirm="lessons"
                              >
                                <div className="db-arena-confirm-panel-head">
                                  <span className="db-arena-confirm-icon"><SparkIcon size={15} /></span>
                                  <div className="db-arena-confirm-title">
                                    <strong>待确认 · 公共经验</strong>
                                    <span>上帝已从各席候选与现有库中整理、去重出这些待确认经验；勾选后 Host 才写入公共库。</span>
                                  </div>
                                  <span className={`db-arena-confirm-count${pendingLessons.length > 0 ? ' is-pending' : ''}`}>{pendingLessons.length > 0 ? `${pendingLessons.length} 条待确认` : '已处理'}</span>
                                </div>
                                {pendingLessons.length > 0 ? (
                                  <>
                                    <div className="db-arena-pending-list">
                                      {pendingLessons.map((item: any) => {
                                        const checked = chosenLessonIds.includes(item.id)
                                        return (
                                          <label key={item.id} className={`db-arena-pending-item${checked ? ' is-checked' : ''}`} data-db={`arena-pending-${item.id}`}>
                                            <ArenaCheckbox
                                              checked={checked}
                                              disabled={busy}
                                              ariaLabel={`确认入库：${item.text}`}
                                              onChange={() => toggleLesson(item.id)}
                                            />
                                            <span className="db-arena-pending-body">
                                              <span className="db-arena-pending-text">{item.text}</span>
                                              {item.rationale ? <span className="db-arena-pending-rationale">理由：{item.rationale}</span> : null}
                                              {Array.isArray(item.sourceSeats) && item.sourceSeats.length > 0 ? (
                                                <span className="db-arena-pending-source">来源席位：{item.sourceSeats.map((seat: number) => `${seat} 号`).join('、')}</span>
                                              ) : null}
                                            </span>
                                          </label>
                                        )
                                      })}
                                    </div>
                                    <div className="db-arena-pending-actions">
                                      <button
                                        type="button"
                                        className="db-arena-btn is-primary is-mini"
                                        data-db="arena-lessons-confirm"
                                        disabled={busy || chosenLessonIds.length === 0}
                                        onClick={() => { void resolveLessons(chosenLessonIds, []) }}
                                      ><CheckIcon size={12} /> 确认入库（{chosenLessonIds.length}）</button>
                                      <button
                                        type="button"
                                        className="db-arena-btn is-quiet is-mini"
                                        disabled={busy}
                                        onClick={() => { void resolveLessons([], pendingLessons.map((item: any) => item.id)) }}
                                      >全部忽略</button>
                                    </div>
                                  </>
                                ) : game.god?.lessonDecision ? (
                                  <p className="db-arena-lesson-decision">
                                    已确认入库 {Array.isArray(game.god.lessonDecision.approved) ? game.god.lessonDecision.approved.length : 0} 条，忽略 {Array.isArray(game.god.lessonDecision.rejected) ? game.god.lessonDecision.rejected.length : 0} 条。
                                  </p>
                                ) : (
                                  <p className="db-arena-review-empty">上帝没有提出需要存入公共经验库的条目。</p>
                                )}
                              </section>
                            </div>
                          </>
                        ) : null}
                      </section>
                    </>
                  )}
                </div>
              ) : null}

              {liveVoting ? <LiveVoteBoard state={state} lookup={lookup} activeSeat={activeSeat} /> : null}
              </div>

              {hasTimeline ? (
                <>
                  <div
                    className={`db-arena-splitter${splitDragging ? ' is-dragging' : ''}`}
                    role="separator"
                    aria-label="调整上下区域高度（拖动或方向键；双击复位）"
                    aria-orientation="horizontal"
                    aria-valuemin={Math.round(ARENA_SPLIT_MIN_RATIO * 100)}
                    aria-valuemax={Math.round(ARENA_SPLIT_MAX_RATIO * 100)}
                    aria-valuenow={Math.round((feedRatio ?? ARENA_SPLIT_DEFAULT_RATIO) * 100)}
                    title="拖动调整上方舞台与下方时间线的高度 · 双击复位"
                    tabIndex={0}
                    data-db="arena-splitter"
                    onPointerDown={event => {
                      if (event.pointerType === 'mouse' && event.button !== 0) return
                      splitDragRef.current = {
                        y: event.clientY,
                        ratio: feedRatio ?? ARENA_SPLIT_DEFAULT_RATIO,
                        available: arenaSplitAvailable(stageRef.current),
                      }
                      event.currentTarget.setPointerCapture?.(event.pointerId)
                      setSplitDragging(true)
                    }}
                    onLostPointerCapture={() => {
                      if (splitDragRef.current === null) return
                      splitDragRef.current = null
                      setSplitDragging(false)
                    }}
                    onDoubleClick={resetSplitter}
                    onKeyDown={onSplitterKeyDown}
                  >
                    <span className="db-arena-splitter-grip" aria-hidden="true">
                      <i /><i /><i /><i /><i /><i />
                    </span>
                  </div>

                  <div
                    className="db-arena-feed"
                    data-db="arena-feed"
                    style={feedRatio === null ? undefined : { flexBasis: `calc((100% - ${ARENA_SPLITTER_TOTAL}px) * ${feedRatio.toFixed(4)})` }}
                  >
                    <div className="db-arena-filters">
                      <div className="db-arena-filter-tabs" role="tablist" aria-label="时间线筛选">
                        {EVENT_FILTERS.map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={filter === value}
                            className={`db-arena-filter${filter === value ? ' is-active' : ''}`}
                            onClick={() => setFilter(value)}
                          >{label}</button>
                        ))}
                      </div>
                      <div className="db-arena-feed-tools">
                        <span className="db-arena-feed-count">{shownEvents.length} 条</span>
                        {game.status === 'finished' || game.status === 'aborted' ? (
                          <div className="db-arena-replaybar" role="group" aria-label="回放控制" data-db="arena-replaybar">
                            <span className="db-arena-replaybar-label"><ReplayIcon size={13} /> 回放</span>
                            {replayAt === null ? (
                              <button type="button" className="db-arena-btn is-quiet is-mini" onClick={() => { setReplayAt(0); setReplayAuto(false) }}>从头回放</button>
                            ) : (
                              <>
                                <button type="button" className="db-arena-btn is-quiet is-mini" aria-label="上一步" disabled={replayAt <= 0} onClick={() => { setReplayAuto(false); setReplayAt(value => Math.max(0, (value ?? 0) - 1)) }}><ChevronLeftIcon size={13} /> 上一步</button>
                                <span className="db-arena-replay-count">第 {Math.min(replayAt + 1, events.length)} / {events.length} 幕</span>
                                <button type="button" className="db-arena-btn is-quiet is-mini" aria-label="下一步" disabled={replayAt >= events.length - 1} onClick={() => { setReplayAuto(false); setReplayAt(value => Math.min(events.length - 1, (value ?? 0) + 1)) }}>下一步 <ChevronRightIcon size={13} /></button>
                                <button type="button" className={`db-arena-btn is-mini${replayAuto ? ' is-primary' : ' is-quiet'}`} disabled={replayAt >= events.length - 1} onClick={() => setReplayAuto(value => !value)}>{replayAuto ? <PauseIcon size={12} /> : <PlayIcon size={12} />}{replayAuto ? '暂停重播' : '自动重播'}</button>
                                <button type="button" className="db-arena-btn is-quiet is-mini" onClick={() => { setReplayAuto(false); setReplayAt(null) }}>退出回放</button>
                              </>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div
                      className="db-arena-log"
                      aria-label="上帝视角时间线"
                      role="log"
                      ref={logRef}
                      onScroll={() => {
                        const node = logRef.current
                        if (node !== null) stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 120
                      }}
                    >
                      {shownEvents.length === 0 ? (
                        <div className="db-arena-log-empty">{events.length === 0 ? '这一局还没有动静。' : '这个筛选下没有事件。'}</div>
                      ) : shownEvents.map((event: any) => (
                        <ArenaEventItem key={event.seq} event={event} lookup={lookup} catalog={catalog} />
                      ))}
                      {!replaying && live !== null && game.status === 'running' ? (
                        <article className="db-arena-event db-arena-live" data-db="arena-live" data-kind="live">
                          <div className="db-arena-event-seq">…</div>
                          <div className="db-arena-event-card">
                            <header className="db-arena-event-head">
                              <ActorMeta seat={live.seat} lookup={lookup} catalog={catalog} />
                              <span className="db-arena-event-tag is-live"><span className="db-arena-pulse" aria-hidden="true" /> 正在{CALL_LABELS[live.kind] ?? '生成'}</span>
                            </header>
                            {typeof live.reasoning === 'string' && live.reasoning.length > 0 ? (
                              <div className="db-arena-live-thought">
                                <span className="db-arena-live-thought-label"><SparkIcon size={11} /> 内心 OS · 生成中</span>
                                <p>{live.reasoning}</p>
                              </div>
                            ) : null}
                            <p className="db-arena-prose is-streaming">
                              {typeof live.text === 'string' && live.text.length > 0 ? live.text : '……'}<span className="db-arena-caret" aria-hidden="true" />
                            </p>
                          </div>
                        </article>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      </div>

      {deleteTarget !== null ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget && !busy) setDeleteTarget(null)
        }}>
          <div
            className="db-arena-dialog db-arena-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="db-arena-confirm-title"
            aria-describedby="db-arena-confirm-desc"
          >
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-confirm-title">删除这场对局？</h3>
                <p>{fmtWhen(deleteTarget.createdAt)} · 9 人狼人杀</p>
              </div>
              <span className="db-arena-dialog-icon is-danger"><TrashIcon size={16} /></span>
            </div>
            <div className="db-arena-confirm-body" id="db-arena-confirm-desc">
              <p>这场对局会从场次列表里移除：回放、复盘会、上帝评判、本局各席记忆与评分一并消失；已确认的公共经验保留。</p>
              {deleteTarget.status === 'running' ? (
                <p className="db-arena-confirm-risk">这局还在进行中。删除会先中止在途的模型调用。</p>
              ) : null}
              {deleteTarget.review?.status === 'pending' ? (
                <p className="db-arena-confirm-risk">AI 复盘还在生成，删除后不会再保存。</p>
              ) : null}
              {deleteTarget.god && (deleteTarget.god.status === 'meeting' || deleteTarget.god.status === 'judging' || deleteTarget.god.status === 'awaiting-confirm') ? (
                <p className="db-arena-confirm-risk">上帝流程还在进行或等待你确认经验；删除会中止在途调用，未确认的经验候选不再保存。</p>
              ) : null}
              <p className="db-arena-confirm-note">场次快照和整局时间线会一起永久删除，无法恢复。</p>
            </div>
            {deleteError !== null ? <div className="db-arena-dialog-error" role="alert">{deleteError}</div> : null}
            <div className="db-arena-dialog-foot">
              <button
                type="button"
                className="db-arena-btn is-quiet"
                data-db="arena-delete-cancel"
                disabled={busy}
                autoFocus
                onClick={() => setDeleteTarget(null)}
              >取消</button>
              <button
                type="button"
                className="db-arena-btn is-danger"
                data-db="arena-delete-confirm"
                disabled={busy}
                onClick={() => { void confirmDelete() }}
              >{busy ? '正在删除…' : '永久删除'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {setup !== null ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget && !busy) setSetup(null)
        }}>
          <div className="db-arena-dialog db-arena-setup" role="dialog" aria-modal="true" aria-labelledby="db-arena-setup-title">
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-setup-title">新开一局 <span className="db-arena-setup-mode">9 人狼人杀</span></h3>
                <p>每席选模型和推理等级，再单独选一位上帝 AI；模型沿用上次的并随机分配，开局后锁定。</p>
              </div>
              <button type="button" className="db-arena-btn is-quiet" disabled={busy} onClick={() => setSetup(null)} aria-label="关闭">关闭</button>
            </div>

            <div className="db-arena-setup-tools">
              <span className="db-arena-setup-roster-note"><ShuffleIcon size={12} /> {setupRosterNote}</span>
              <span className="db-arena-spacer" />
              <button
                type="button"
                className="db-arena-btn is-quiet is-mini"
                disabled={busy}
                title="把当前这 9 席用到的模型重新随机分配"
                onClick={() => {
                  const roster = setupRoster
                  if (roster.length === 0) return
                  const dealt = dealModels(roster, setupDefault, setupDefaultEffort)
                  setSetup(previous => previous === null ? previous : previous.map((seat, index) => ({ ...seat, value: dealt[index].value, effort: dealt[index].effort })))
                }}
              ><ShuffleIcon size={12} /> 重排模型</button>
              <button
                type="button"
                className="db-arena-btn is-quiet is-mini"
                disabled={busy}
                title="所有席位改回调度台默认模型"
                onClick={() => setSetup(previous => previous === null ? previous : previous.map(seat => ({ ...seat, value: setupDefault, effort: setupDefaultEffort })))}
              >全部用默认模型</button>
            </div>

            <div className="db-arena-setup-columns" aria-hidden="true">
              <span>席位</span><span>名字</span><span>模型</span><span>推理等级</span><span>操作</span>
            </div>
            <div className="db-arena-setup-list">
              {setup.map(seat => {
                const entry = catalog.get(seat.value)
                const efforts = effortsOf(entry)
                const effortChoices = effortChoicesOf(entry)
                return (
                  <div className="db-arena-setup-seat" key={seat.seat}>
                    <span className="db-arena-setup-no">{String(seat.seat).padStart(2, '0')}</span>
                    <input
                      className="db-arena-input db-arena-setup-name"
                      aria-label={`${seat.seat} 号名字`}
                      placeholder={`席位 ${seat.seat}`}
                      value={seat.name}
                      maxLength={24}
                      disabled={busy}
                      onChange={event => {
                        const value = event.target.value
                        patchSetupSeat(seat.seat, { name: value })
                      }}
                    />
                    <ArenaSelect
                      className="db-arena-setup-model"
                      dataDb={`arena-setup-model-${seat.seat}`}
                      ariaLabel={`${seat.seat} 号模型`}
                      value={seat.value}
                      groups={modelSelectGroups}
                      searchable
                      placement={seat.seat >= 7 ? 'up' : 'down'}
                      searchPlaceholder="搜索模型或 provider…"
                      disabled={busy}
                      onChange={value => {
                        patchSetupSeat(seat.seat, { value, effort: defaultEffortOf(catalog.get(value)) })
                      }}
                    />
                    <ArenaSelect
                      className="db-arena-setup-effort"
                      dataDb={`arena-setup-effort-${seat.seat}`}
                      ariaLabel={`${seat.seat} 号推理等级`}
                      value={seat.effort}
                      options={effortChoices}
                      placement={seat.seat >= 7 ? 'up' : 'down'}
                      disabled={busy || efforts.length === 0}
                      title={efforts.length === 0 ? '这个模型没有可选推理等级' : '选择推理等级；关闭推理时不会产生内心 OS'}
                      onChange={value => patchSetupSeat(seat.seat, { effort: value })}
                    />
                    <button
                      type="button"
                      className="db-arena-btn is-quiet is-mini db-arena-setup-apply"
                      disabled={busy}
                      title={`把第 ${seat.seat} 席的模型和推理等级套用到全部席位`}
                      onClick={() => setSetup(previous => previous === null ? previous : previous.map(item => ({ ...item, value: seat.value, effort: seat.effort })))}
                    >套用到全部</button>
                  </div>
                )
              })}
            </div>

            <div className="db-arena-setup-god" data-db="arena-setup-god">
              <div className="db-arena-setup-god-label">
                <strong><CrownIcon size={14} /> 上帝 AI 模型</strong>
                <span>只在赛后复盘会结束后介入：总结评判、打分、选唯一 MVP、识别规则漏洞、整理待确认经验。不参与下棋。</span>
              </div>
              <div className="db-arena-setup-god-fields">
                <ArenaSelect
                  className="db-arena-setup-god-model"
                  dataDb="arena-setup-god-model"
                  ariaLabel="上帝 AI 模型"
                  value={setupGodValue}
                  groups={modelSelectGroups}
                  searchable
                  placement="up"
                  searchPlaceholder="搜索模型或 provider…"
                  disabled={busy}
                  onChange={value => {
                    setSetupGodValue(value)
                    setSetupGodEffort(defaultEffortOf(catalog.get(value)))
                  }}
                />
                <ArenaSelect
                  className="db-arena-setup-god-effort"
                  dataDb="arena-setup-god-effort"
                  ariaLabel="上帝 AI 推理等级"
                  value={setupGodEffort}
                  options={setupGodChoices}
                  placement="up"
                  disabled={busy || setupGodEfforts.length === 0}
                  title={setupGodEfforts.length === 0 ? '这个模型没有可选推理等级' : '上帝 AI 的推理等级'}
                  onChange={value => setSetupGodEffort(value)}
                />
                <span className="db-arena-setup-god-hint">可选的模型与每席一样，来自 DSH 当前可用目录；默认沿用它上次的选择。</span>
              </div>
            </div>

            <div className="db-arena-setup-options">
              <label className="db-arena-setup-timeout-field">
                <span className="db-arena-setup-option-label"><ClockIcon size={13} /> 单步超时（秒）</span>
                <ArenaNumber
                  className="db-arena-setup-timeout"
                  dataDb="arena-setup-timeout"
                  ariaLabel="单步超时（秒）"
                  min={MINUTE_SEC}
                  max={MAX_TIMEOUT_SEC}
                  value={setupTimeoutSec}
                  disabled={busy}
                  onChange={value => setSetupTimeoutSec(value)}
                />
              </label>
              <label className="db-arena-setup-timeout-field">
                <span className="db-arena-setup-option-label"><MaskIcon size={13} /> 每席复盘次数</span>
                <ArenaNumber
                  className="db-arena-setup-quota"
                  dataDb="arena-setup-review-quota"
                  ariaLabel="每席复盘次数"
                  min={ARENA_REVIEW_MIN_QUOTA}
                  max={ARENA_REVIEW_MAX_QUOTA}
                  value={setupReviewQuota}
                  disabled={busy}
                  onChange={value => setSetupReviewQuota(value)}
                />
              </label>
              <span className="db-arena-setup-option-hint">
                单步超时 {MINUTE_SEC}–{MAX_TIMEOUT_SEC} 秒，超过阈值只会暂停在当前这一步。复盘次数 {ARENA_REVIEW_MIN_QUOTA}–{ARENA_REVIEW_MAX_QUOTA}（0 表示跳过复盘会、直接由上帝评判）。
              </span>
            </div>
            <p className="db-arena-setup-note">
              本局上限：{ARENA_MAX_DAYS} 天 / {ARENA_MAX_CALLS} 次模型调用 / {fmtNumber(ARENA_MAX_INPUT_TOKENS)} input tokens。自动开跑，同一时间只跑一局。没有性格人设：所有 AI 统一为“竭尽全力争胜”，可以撒谎、伪装、钻规则漏洞。每席有独立的 {ARENA_MEMORY_MAX_CHARS} 字私有小本本，公共经验库局中只读；赛后上帝 AI 总结评判、打分并选唯一 MVP，经验须你确认后才入库。
            </p>
            {setupPreflight !== null ? (
              <div className={`db-arena-preflight is-${setupPreflight.status}`} role={setupPreflight.status === 'running' ? 'status' : 'region'} aria-label="开局前模型连通性检测">
                <div className="db-arena-preflight-head">
                  <strong>{setupPreflight.status === 'running' ? '正在检测模型连通性…' : setupPreflight.status === 'passed' ? '模型连通性检测通过' : '模型连通性检测未通过'}</strong>
                  <span>{setupPreflight.status === 'running' ? '只对重复路由检测一次，不写入对局记录。' : '检测使用一次极短请求，不计入本局调用上限。'}</span>
                </div>
                {setupPreflight.results.length > 0 ? (
                  <div className="db-arena-preflight-list">
                    {setupPreflight.results.map((item, index) => {
                      const route = `${item.provider ?? ''}/${item.model ?? ''}`
                      const labels = Array.isArray(item.labels) && item.labels.length > 0 ? item.labels.join('、') : '未标注席位'
                      return (
                        <div className="db-arena-preflight-row" key={`${route}-${item.reasoningEffort ?? ''}-${index}`}>
                          <span className={`db-arena-preflight-dot ${item.ok === true ? 'is-ok' : 'is-fail'}`} aria-hidden="true" />
                          <span className="db-arena-preflight-route" title={route}>{route}{item.reasoningEffort ? ` · ${item.reasoningEffort}` : ''}</span>
                          <span className="db-arena-preflight-labels">{labels}</span>
                          <span className="db-arena-preflight-detail">{item.ok === true ? `正常 · ${item.elapsedMs ?? 0} ms` : (item.error ?? '调用失败')}</span>
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
            {setupError !== null ? <div className="db-arena-dialog-error" role="alert">{setupError}</div> : null}
            <div className="db-arena-dialog-foot db-arena-setup-foot">
              <span className="db-arena-setup-foot-note">9 席共 {setupRoster.length || 1} 种模型 · 随机分配</span>
              <span className="db-arena-spacer" />
              <button type="button" className="db-arena-btn is-quiet" disabled={busy} onClick={() => setSetup(null)}>取消</button>
              <button type="button" className="db-arena-btn is-primary" data-db="arena-create" disabled={busy} onClick={() => { void submitSetup() }}>
                {busy ? '正在检测模型…' : '开始看戏'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {ruleOpen && viewedRule !== null ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget) setRuleOpen(false)
        }}>
          <div className="db-arena-dialog db-arena-rule-dialog" role="dialog" aria-modal="true" aria-labelledby="db-arena-rule-title" data-db="arena-rule-dialog">
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-rule-title"><RuleBookIcon size={16} /> 规则手册 <span className="db-arena-setup-mode">当前生效 v{latestRule.version}</span></h3>
                <p>默认展示最新版本；每局在开局时锁定规则版本，新规则只对之后新开的局生效，历史版本只读保留。</p>
              </div>
              <button type="button" className="db-arena-btn is-quiet is-mini" autoFocus onClick={() => setRuleOpen(false)}>关闭</button>
            </div>
            <div className="db-arena-rule-body">
              <nav className="db-arena-rule-versions" aria-label="规则版本历史">
                <div className="db-arena-rule-versions-head">版本记录 <span>{ruleVersions.length}</span></div>
                {ruleVersions.slice().sort((left: any, right: any) => Number(right.version) - Number(left.version)).map((item: any) => {
                  const active = Number(item.version) === Number(viewedRule.version)
                  const current = Number(item.version) === Number(latestRule.version)
                  return (
                    <button
                      key={item.version}
                      type="button"
                      className={`db-arena-rule-version${active ? ' is-active' : ''}`}
                      data-db={`arena-rule-version-${item.version}`}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => setRuleViewVersion(Number(item.version))}
                    >
                      <span className="db-arena-rule-version-seal">v{item.version}</span>
                      <span className="db-arena-rule-version-copy">
                        <strong>{item.title}</strong>
                        <span>{ruleSourceLabel(item.source)}{item.createdAt ? ` · ${fmtWhen(item.createdAt)}` : ''}</span>
                      </span>
                      {current ? <span className="db-arena-rule-current">当前</span> : null}
                    </button>
                  )
                })}
              </nav>
              <article className="db-arena-rule-sheet" data-db="arena-rule-sheet">
                <header className="db-arena-rule-sheet-head">
                  <div className="db-arena-rule-sheet-kicker">{Number(viewedRule.version) === Number(latestRule.version) ? '最新版本' : '历史版本'} · v{viewedRule.version}</div>
                  <h4>{viewedRule.title}</h4>
                  {viewedRule.change ? <p className="db-arena-rule-change">{viewedRule.change}</p> : null}
                  <div className="db-arena-rule-meta">
                    <span>{ruleSourceLabel(viewedRule.source)}</span>
                    {viewedRule.sourceGameId ? <span>来源对局 {String(viewedRule.sourceGameId).length > 18 ? `${String(viewedRule.sourceGameId).slice(0, 18)}…` : viewedRule.sourceGameId}</span> : null}
                    {Array.isArray(viewedRule.evidenceSeqs) && viewedRule.evidenceSeqs.length > 0 ? <span>证据 {viewedRule.evidenceSeqs.map((seq: any) => `#${seq}`).join(' ')}</span> : null}
                    {viewedRule.acceptedAt || viewedRule.approvedAt ? <span>确认于 {fmtWhen(viewedRule.acceptedAt ?? viewedRule.approvedAt)}</span> : null}
                  </div>
                </header>
                {viewedRuleDiff.added.length > 0 || viewedRuleDiff.removed.length > 0 ? (
                  <div className="db-arena-rule-delta">
                    <div className="db-arena-rule-delta-label">相对 v{viewedRulePrevious?.version ?? 0} 的改动</div>
                    {viewedRuleDiff.removed.map((line, index) => <p key={`del-${index}`} className="is-removed"><span>−</span>{line}</p>)}
                    {viewedRuleDiff.added.map((line, index) => <p key={`add-${index}`} className="is-added"><span>+</span>{line}</p>)}
                  </div>
                ) : null}
                <pre className="db-arena-rule-text" data-db="arena-rule-text">{viewedRule.text}</pre>
              </article>
            </div>
            <div className="db-arena-dialog-foot">
              <span className="db-arena-setup-foot-note">规则文字会进入之后新开对局的玩家与上帝 prompt；Host 裁判代码不会随文本自动变更。</span>
              <span className="db-arena-spacer" />
              <button type="button" className="db-arena-btn is-quiet" onClick={() => setRuleOpen(false)}>关闭</button>
            </div>
          </div>
        </div>
      ) : null}

      {statsOpen ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget) setStatsOpen(false)
        }}>
          <div className="db-arena-dialog db-arena-stats-dialog" role="dialog" aria-modal="true" aria-labelledby="db-arena-stats-title" data-db="arena-stats-dialog">
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-stats-title"><ChartIcon size={16} /> 模型战绩 <span className="db-arena-setup-mode">S–D 档位榜</span></h3>
                <p>只统计上帝评判完成并写入评分的对局；同一模型按推理等级拆开，每席每次出场都计入均分。</p>
              </div>
              <button type="button" className="db-arena-btn is-quiet is-mini" autoFocus onClick={() => setStatsOpen(false)}>关闭</button>
            </div>
            <div className="db-arena-stats-body" data-db="arena-stats-body">
              <div className="db-arena-stats-kpis">
                <div><span>已评对局</span><strong>{Number(statistics?.totalGames ?? 0)}</strong></div>
                <div><span>席位评分</span><strong>{Number(statistics?.totalRatings ?? 0)}</strong></div>
                <div><span>模型 × 推理</span><strong>{Number(statistics?.totalModels ?? statModels.length)}</strong></div>
                <div><span>已入档</span><strong>{Number(statistics?.qualifiedModels ?? statQualified.length)}</strong></div>
              </div>
              {statModels.length === 0 ? (
                <div className="db-arena-stats-empty">
                  <ChartIcon size={22} />
                  <strong>还没有可统计的模型战绩。</strong>
                  <p>先跑完一局并等上帝评判结束。评分写入后，模型均分、MVP / SVP、可选称号次数和 S–D 档位榜会出现在这里。</p>
                </div>
              ) : (
                <>
                  <section className="db-arena-tierboard" aria-label="档位榜">
                    <div className="db-arena-stats-section-head">
                      <strong>档位榜</strong>
                      <span>满 {statTierMin} 场才入档 · 由高到低 · 同模型不同推理等级分开统计</span>
                    </div>
                    <div className="db-arena-tier-lanes">
                      {ARENA_TIER_META.map(meta => {
                        const lane = statQualified.filter((item: any) => item.tier === meta.tier)
                        return (
                          <div key={meta.tier} className={`db-arena-tier-lane tier-${meta.tier}`} data-db={`arena-tier-${meta.tier}`}>
                            <div className="db-arena-tier-seal">
                              <strong>{meta.tier}</strong>
                              <span>{meta.range}</span>
                              <em>{meta.caption}</em>
                            </div>
                            <div className="db-arena-tier-models">
                              {lane.length === 0 ? <span className="db-arena-tier-empty">本档暂无入档模型</span> : lane.map((item: any) => (
                                <article key={item.key} className="db-arena-tier-card">
                                  <div className="db-arena-tier-card-main">
                                    <strong>{item.model}</strong>
                                    <span>{item.provider}</span>
                                    <div className="db-arena-tier-card-meta">
                                      <span className="db-arena-reasoning-pill">{ruleEffortLabel(item.reasoningEffort, catalog, item.provider, item.model)}</span>
                                      <span>{item.games} 场 · {item.appearances} 席</span>
                                    </div>
                                  </div>
                                  <div className="db-arena-tier-card-score"><strong>{Number(item.averageScore).toFixed(2)}</strong><span>均分</span></div>
                                </article>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </section>
                  {statUnranked.length > 0 ? (
                    <section className="db-arena-unranked" aria-label="未定级模型">
                      <div className="db-arena-stats-section-head">
                        <strong>未定级</strong>
                        <span>不足 {statTierMin} 场：先展示均分，不进入档位榜；达到场次后自动入档</span>
                      </div>
                      <div className="db-arena-unranked-grid">
                        {statUnranked.map((item: any) => (
                          <article key={item.key} className="db-arena-unranked-card" data-db="arena-unranked-card">
                            <div className="db-arena-tier-card-main">
                              <strong>{item.model}</strong>
                              <span>{item.provider}</span>
                              <div className="db-arena-tier-card-meta">
                                <span className="db-arena-reasoning-pill">{ruleEffortLabel(item.reasoningEffort, catalog, item.provider, item.model)}</span>
                                <span>{item.games} 场 · 还差 {Math.max(0, statTierMin - Number(item.games))} 场</span>
                              </div>
                            </div>
                            <div className="db-arena-tier-card-score"><strong>{Number(item.averageScore).toFixed(2)}</strong><span>均分 · 未定级</span></div>
                          </article>
                        ))}
                      </div>
                    </section>
                  ) : null}
                  <section className="db-arena-stats-detail" aria-label="模型明细">
                    <div className="db-arena-stats-section-head">
                      <strong>模型明细</strong>
                      <span>均分按每次出场（席位 × 对局）计算；MVP / SVP 与可选称号分别计次</span>
                    </div>
                    <div className="db-arena-stats-table-scroll">
                      <table className="db-arena-stats-table">
                        <thead>
                          <tr>
                            <th scope="col">模型 / 推理</th>
                            <th scope="col">均分</th>
                            <th scope="col">场次</th>
                            <th scope="col">出场</th>
                            <th scope="col">MVP</th>
                            <th scope="col">SVP</th>
                            <th scope="col">可选称号次数</th>
                          </tr>
                        </thead>
                        <tbody>
                          {statModels.map((item: any) => (
                            <tr key={item.key} data-db="arena-stats-row">
                              <td>
                                <div className="db-arena-stats-model">
                                  <strong>{item.model}</strong>
                                  <span>{item.provider}</span>
                                  <span className="db-arena-reasoning-pill">{ruleEffortLabel(item.reasoningEffort, catalog, item.provider, item.model)}</span>
                                </div>
                              </td>
                              <td>
                                <span className="db-arena-stats-average">{Number(item.averageScore).toFixed(2)}</span>
                                <span className={`db-arena-stats-tier${item.tier ? ` tier-${item.tier}` : ''}`}>{item.tier ?? '未定级'}</span>
                              </td>
                              <td>{item.games}</td>
                              <td>{item.appearances}</td>
                              <td>{item.mvp}</td>
                              <td>{item.svp}</td>
                              <td>
                                {item.titleTotal > 0 ? (
                                  <span className="db-arena-stats-titles">
                                    {ARENA_OPTIONAL_TITLES.filter((title: any) => Number(item.titles?.[title.title] ?? 0) > 0).map((title: any) => (
                                      <span key={title.title} className="db-arena-stats-title-chip">{title.title} ×{item.titles[title.title]}</span>
                                    ))}
                                    <span className="db-arena-stats-title-total">共 {item.titleTotal} 次</span>
                                  </span>
                                ) : <span className="db-arena-muted">—</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
            <div className="db-arena-dialog-foot">
              <span className="db-arena-setup-foot-note">档位按均分绝对阈值：S ≥ 8.50 · A ≥ 7.50 · B ≥ 6.50 · C ≥ 5.50 · D &lt; 5.50；删除对局会同步移除它的评分样本。</span>
              <span className="db-arena-spacer" />
              <button type="button" className="db-arena-btn is-quiet" onClick={() => setStatsOpen(false)}>关闭</button>
            </div>
          </div>
        </div>
      ) : null}

      {memoryViewSeat !== null ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget) setMemoryViewSeat(null)
        }}>
          <div className="db-arena-dialog db-arena-panel db-arena-memory-dialog" role="dialog" aria-modal="true" aria-labelledby="db-arena-memory-title">
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-memory-title">
                  {String(memoryViewSeat).padStart(2, '0')} 号的小本本
                  <span className="db-arena-setup-mode">仅该席与上帝可见</span>
                </h3>
                <p>每局独立、由该席在自己的轮次通过 memory_read / memory_write 自己决定记什么，下一局清空。</p>
              </div>
              <button type="button" className="db-arena-btn is-quiet is-mini" autoFocus onClick={() => setMemoryViewSeat(null)}>关闭</button>
            </div>
            <div className="db-arena-memory-body">
              <div className="db-arena-memory-seat">
                <SeatChip seat={memoryViewSeat} lookup={lookup} showRole />
                <span className="db-arena-review-note">
                  {typeof memoryForView?.text === 'string' ? memoryForView.text.length : 0} / {ARENA_MEMORY_MAX_CHARS} 字
                </span>
              </div>
              <pre className="db-arena-memory-text" data-db="arena-memory-text">{memoryForView?.text || '这席还没有写过小本本。'}</pre>
            </div>
            <div className="db-arena-dialog-foot">
              <span className="db-arena-setup-foot-note">记忆只由 Host 在本席轮次执行工具时写入；没有跨席读写接口。</span>
              <span className="db-arena-spacer" />
              <button type="button" className="db-arena-btn is-quiet" onClick={() => setMemoryViewSeat(null)}>关闭</button>
            </div>
          </div>
        </div>
      ) : null}

      {libraryOpen ? (
        <div className="db-arena-backdrop" onClick={event => {
          if (event.target === event.currentTarget) setLibraryOpen(false)
        }}>
          <div className="db-arena-dialog db-arena-panel db-arena-library-dialog" role="dialog" aria-modal="true" aria-labelledby="db-arena-library-title">
            <div className="db-arena-dialog-head">
              <div>
                <h3 id="db-arena-library-title">公共经验库 <span className="db-arena-setup-mode">{lessons.length} 条已确认</span></h3>
                <p>跨局共享。复盘会上各席只能提交候选；上帝 AI 整理、判断后交给你确认，确认后才写入这里。</p>
              </div>
              <button type="button" className="db-arena-btn is-quiet is-mini" autoFocus onClick={() => setLibraryOpen(false)}>关闭</button>
            </div>
            {libraryError !== null ? <div className="db-arena-dialog-error" role="alert">{libraryError}</div> : null}
            <div className="db-arena-library-list">
              {lessons.length === 0 ? (
                <div className="db-arena-library-empty">
                  <strong>还没有确认过的公共经验。</strong>
                  <p>先开一局，结束后看上帝 AI 整理出的「待你确认的公共经验」；勾选并确认后才会出现在这里。</p>
                </div>
              ) : lessons.map((lesson: any) => (
                <article key={lesson.id} className="db-arena-library-item" data-db={`arena-library-item-${lesson.id}`}>
                  <div className="db-arena-library-item-body">
                    <p className="db-arena-library-item-text">{lesson.text}</p>
                    {lesson.rationale ? <p className="db-arena-library-item-rationale">理由：{lesson.rationale}</p> : null}
                    <div className="db-arena-library-item-meta">
                      <span>来源：{lesson.sourceGameId ?? '—'}{Array.isArray(lesson.sourceSeats) && lesson.sourceSeats.length > 0 ? ` · ${lesson.sourceSeats.map((seat: number) => `${seat} 号`).join('、')}` : ''}</span>
                      <span>确认：{fmtWhen(lesson.approvedAt)}</span>
                      {lesson.judgeModel ? <span>裁判：{lesson.judgeProvider ? `${lesson.judgeProvider}/` : ''}{lesson.judgeModel}</span> : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="db-arena-btn is-danger-quiet is-mini"
                    disabled={busy}
                    title="从公共经验库删除这条经验（不影响已归档对局）"
                    onClick={() => { void deleteLesson(lesson.id) }}
                  ><TrashIcon size={12} /> 删除</button>
                </article>
              ))}
            </div>
            <div className="db-arena-dialog-foot">
              <span className="db-arena-setup-foot-note">局中 AI 只能在各自轮次通过 experience_read 只读查询；局中不能写。删除只影响未来读取，不改写历史对局。</span>
              <span className="db-arena-spacer" />
              <button type="button" className="db-arena-btn is-quiet" onClick={() => setLibraryOpen(false)}>关闭</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
