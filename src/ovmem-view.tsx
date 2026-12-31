/**
 * 记忆体检 (ovmem) — top-level board view.
 *
 * Presentational and polling only: every OV read/write, model call, backup,
 * task poll and rollback lives in the Host engine. Reads are read-only by
 * default; adopting a finding only creates a proposal, and nothing is written
 * to OV until the user explicitly approves that proposal here.
 */
import * as React from 'react'
import { proposalFindingIds } from './ovmem.ts'

const { useCallback, useEffect, useMemo, useRef, useState } = React

export type OvmemT = (key: string, params?: Record<string, any>) => string
interface OvmemViewProps {
  t: OvmemT
  models: any[] | null
  modelDefault: any | null
}

const KIND_LABELS: any = { self_hosted: ['线上自建', 'Self-hosted'], local: ['本地部署', 'Local'], official: ['官方服务', 'Official'] }
const TYPE_LABELS: any = {
  'official-health': ['官方健康', 'Official health'], 'dup-exact': ['完全重复', 'Exact duplicate'], 'dup-near': ['近似重复', 'Near duplicate'],
  conflict: ['冲突', 'Conflict'], superseded: ['已被取代', 'Superseded'], stale: ['过期候选', 'Stale candidate'],
  'low-confidence': ['低置信', 'Low confidence'], 'low-value': ['低价值', 'Low value'], misclassified: ['分类/元数据异常', 'Misclassified'],
  broken: ['结构损坏', 'Broken'], 'resurrect-suspect': ['疑似复活', 'Resurrection suspect'],
}
const SEVERITY_LABELS: any = { high: ['高', 'High'], warn: ['警告', 'Warn'], info: ['提示', 'Info'] }
const FINDING_STATUS_LABELS: any = {
  open: ['待处理', 'Open'], accepted: ['已采纳，等待批准', 'Accepted, awaiting approval'], rejected: ['已驳回', 'Rejected'], applied: ['已应用', 'Applied'],
  dismissed: ['已忽略', 'Dismissed'], resolved: ['已解决', 'Resolved'], failed: ['失败', 'Failed'], stale: ['已失效', 'Outdated'],
}
const PROPOSAL_STATUS_LABELS: any = {
  proposed: ['待批准', 'Proposed'], approved: ['已批准', 'Approved'], executing: ['执行中', 'Executing'], applied: ['已应用', 'Applied'],
  failed: ['失败', 'Failed'], rejected: ['已驳回', 'Rejected'], rolled_back: ['已回滚', 'Rolled back'], stale: ['已失效', 'Outdated'],
}
const ACTION_LABELS: any = {
  'local-archive': ['本地归档副本（L0，不写 OV）', 'Local archive copy (L0, no OV write)'],
  'compile-memory': ['官方整理记忆', 'Official memory consolidation'],
  'archive-memory': ['归档并从 OV 移出', 'Archive & remove from OV'],
  'delete-memory': ['删除（L2 逐条确认）', 'Delete (L2 per-item confirm)'],
  'rewrite-memory': ['改写/标记取代（官方写接口）', 'Rewrite / mark superseded'],
  'restore-archive': ['从归档恢复', 'Restore from archive'],
  'restore-snapshot': ['从官方快照恢复', 'Restore official snapshot'],
  'mark-reviewed': ['本地标记已复核（L0）', 'Mark reviewed locally (L0)'],
}
const STAGE_LABELS: any = {
  snapshot: ['快照采集', 'Snapshot'], 'official-stats': ['官方统计', 'Official stats'], structural: ['结构检查', 'Structural'],
  duplicates: ['重复候选', 'Duplicates'], 'claims-conflicts': ['声称/冲突', 'Claims & conflicts'], 'stale-lifecycle': ['过期/复活', 'Stale & lifecycle'],
  value: ['价值分级', 'Value tiers'], 'recall-eval': ['召回回归', 'Recall eval'], report: ['汇总报告', 'Report'],
  embedding: ['语义向量候选', 'Embedding candidates'],
}
const RUN_STATUS_LABELS: any = { running: ['运行中', 'Running'], queued: ['排队中', 'Queued'], cancelling: ['正在取消', 'Cancelling'], done: ['已完成', 'Done'], failed: ['失败', 'Failed'], cancelled: ['已取消', 'Cancelled'], interrupted: ['已中断', 'Interrupted'] }
const STAGE_STATUS_LABELS: any = { running: ['进行中', 'Running'], done: ['完成', 'Done'], failed: ['失败', 'Failed'], cancelled: ['已取消', 'Cancelled'], interrupted: ['已中断', 'Interrupted'], pending: ['待执行', 'Pending'] }
const CAP_STATUS_LABELS: any = { available: ['可用', 'Available'], degraded: ['降级', 'Degraded'], forbidden: ['无权', 'Forbidden'], unavailable: ['不可用', 'Unavailable'] }

function errorText(error: any): string {
  const detail = error?.message
  return typeof detail === 'string' && detail.length > 0 ? detail : '请求失败'
}
function fmtTime(value: any): string {
  if (value === null || value === undefined || value === '') return '—'
  const date = new Date(typeof value === 'number' ? value : Date.parse(value))
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
function kindLabel(kind: string, zh: boolean): string { return KIND_LABELS[kind]?.[zh ? 0 : 1] ?? kind }
function typeLabel(type: string, zh: boolean): string { return TYPE_LABELS[type]?.[zh ? 0 : 1] ?? type }
function severityLabel(sev: string, zh: boolean): string { return SEVERITY_LABELS[sev]?.[zh ? 0 : 1] ?? sev }
function findingStatusLabel(status: string, zh: boolean): string { return FINDING_STATUS_LABELS[status]?.[zh ? 0 : 1] ?? status }
function proposalStatusLabel(status: string, zh: boolean): string { return PROPOSAL_STATUS_LABELS[status]?.[zh ? 0 : 1] ?? status }
function actionLabel(action: string, zh: boolean): string { return ACTION_LABELS[action]?.[zh ? 0 : 1] ?? action }
function stageLabel(stage: string, zh: boolean): string { return STAGE_LABELS[stage]?.[zh ? 0 : 1] ?? stage }
function runStatusLabel(status: string, zh: boolean): string { return RUN_STATUS_LABELS[status]?.[zh ? 0 : 1] ?? status }
function stageStatusLabel(status: string, zh: boolean): string { return STAGE_STATUS_LABELS[status]?.[zh ? 0 : 1] ?? status }
function capStatusLabel(status: string, zh: boolean): string { return CAP_STATUS_LABELS[status]?.[zh ? 0 : 1] ?? status }
function riskClass(risk: string): string { return risk === 'L2' ? 'is-high' : risk === 'L1' ? 'is-warn' : 'is-info' }
function severityClass(sev: string): string { return sev === 'high' ? 'is-high' : sev === 'warn' ? 'is-warn' : 'is-info' }

async function ovmemApi(query: string, body?: any, signal?: AbortSignal): Promise<any> {
  let response: Response
  try {
    response = await fetch(new URL(`api/dispatch-board/ovmem${query}`, document.baseURI).href, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json', accept: 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: signal ?? AbortSignal.timeout(30_000),
    })
  } catch (error: any) {
    throw new Error(errorText(error))
  }
  const reply = await response.json().catch(() => null)
  if (reply === null || reply.ok !== true) {
    const detail = typeof reply?.detail === 'string' && reply.detail.length > 0 ? reply.detail : typeof reply?.error === 'string' ? reply.error : `HTTP ${response.status}`
    const error: any = new Error(detail)
    error.code = reply?.error ?? 'request-failed'
    error.status = response.status
    throw error
  }
  return reply
}

function refOfModel(model: any, effort?: string): any {
  const modelId = typeof model.value === 'string' && model.value.startsWith(`${model.providerId}/`) ? model.value.slice(model.providerId.length + 1) : model.value
  const ref: any = { provider: String(model.providerId), model: String(modelId) }
  if (effort) ref.reasoningEffort = effort
  return ref
}
function modelEquals(a: any, b: any): boolean {
  return a && b && a.provider === b.provider && a.model === b.model
}

function Badge(props: { tone?: string; children: any }) {
  return <span className={`ov-badge ${props.tone ? `is-${props.tone}` : ''}`}>{props.children}</span>
}

function useMemoGroups(findings: any[]): Array<{ type: string; items: any[] }> {
  const map = new Map<string, { type: string; items: any[] }>()
  for (const finding of findings) {
    const group = map.get(finding.type) ?? { type: finding.type, items: [] }
    group.items.push(finding)
    map.set(finding.type, group)
  }
  return [...map.values()]
}

interface Option { value: string; label: string; sub?: string; disabled?: boolean }

function Dropdown(props: { options: Option[]; value: string; onChange: (value: string) => void; placeholder?: string; searchable?: boolean; width?: number }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [focus, setFocus] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const selected = props.options.find(option => option.value === props.value) ?? null
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return props.options
    return props.options.filter(option => `${option.label}\n${option.sub ?? ''}`.toLowerCase().includes(q))
  }, [props.options, query])
  useEffect(() => {
    if (!open) return
    const onDocDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) { setOpen(false); setQuery('') }
    }
    document.addEventListener('mousedown', onDocDown)
    return () => document.removeEventListener('mousedown', onDocDown)
  }, [open])
  useEffect(() => { if (!open) setFocus(0) }, [open, query])
  const choose = (value: string) => { props.onChange(value); setOpen(false); setQuery('') }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); setQuery(''); return }
    if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) setOpen(true); else setFocus(value => Math.min(filtered.length - 1, value + 1)); return }
    if (event.key === 'ArrowUp') { event.preventDefault(); if (open) setFocus(value => Math.max(0, value - 1)); return }
    if (event.key === 'Enter') { if (open && filtered[focus]) { event.preventDefault(); choose(filtered[focus].value) } else if (!open) { event.preventDefault(); setOpen(true) } }
  }
  return (
    <div className="ov-select" ref={rootRef} onKeyDown={onKeyDown} style={props.width ? { minWidth: props.width } : undefined}>
      <button type="button" className="ov-select-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected?.label ?? props.placeholder ?? '请选择'}</span>
        <span className="ov-select-caret">▾</span>
      </button>
      {open ? (
        <div className="ov-select-menu" role="listbox">
          {props.searchable === false ? null : (
            <input className="ov-select-search" autoFocus placeholder="搜索…" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }} />
          )}
          {filtered.length === 0 ? <div className="ov-hint" style={{ padding: '6px 8px' }}>没有匹配项</div> : filtered.map((option, index) => (
            <button
              type="button" key={option.value} role="option" aria-selected={option.value === props.value}
              className={`ov-select-option${option.value === props.value ? ' is-selected' : ''}${index === focus ? ' is-focus' : ''}`}
              disabled={option.disabled === true} onClick={() => choose(option.value)} onMouseEnter={() => setFocus(index)}
            >
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{option.label}</span>
              {option.sub ? <small>{option.sub}</small> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Modal(props: { title: string; onClose: () => void; children: any; footer?: any; wide?: boolean }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); props.onClose() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [props.onClose])
  return (
    <div className="ov-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) props.onClose() }}>
      <div className={`ov-modal${props.wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={props.title}>
        <div className="ov-modal-head">
          <h3 className="ov-modal-title">{props.title}</h3>
          <button type="button" className="ov-btn is-ghost is-sm" onClick={props.onClose}>关闭</button>
        </div>
        <div className="ov-modal-body">{props.children}</div>
        {props.footer ? <div className="ov-modal-foot">{props.footer}</div> : null}
      </div>
    </div>
  )
}

export function OvmemView({ t, models }: OvmemViewProps) {
  const zh = t('viewOvmem') === 'OV体检'
  const s = useCallback((zhText: string, enText: string) => (zh ? zhText : enText), [zh])
  const [connectionId, setConnectionId] = useState<string>(() => { try { return window.localStorage.getItem('dsh.dispatch-board.ovmem.connection.v1') ?? '' } catch { return '' } })
  const [state, setState] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [tab, setTab] = useState<string>('pending')
  const [notice, setNotice] = useState<string>('')
  const [undoState, setUndoState] = useState<any>(null)
  const [busy, setBusy] = useState<string>('')
  const [wizard, setWizard] = useState<any>(null)
  const [original, setOriginal] = useState<any>(null)
  const [proposalEdit, setProposalEdit] = useState<any>(null)
  const [confirmL2, setConfirmL2] = useState<any>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [expandedChanges, setExpandedChanges] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<number>(0)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [reasonFor, setReasonFor] = useState<string|null>(null)
  const [filterType, setFilterType] = useState<string>('')
  const [filterSeverity, setFilterSeverity] = useState<string>('')
  const [findingPage, setFindingPage] = useState(0)
  const [library, setLibrary] = useState({ type: '', tier: '', q: '', tag: '', offset: 0 })
  const [settingsDraft, setSettingsDraft] = useState<any>(null)
  const [compileArgsText, setCompileArgsText] = useState('')
  const [embeddingKeyInput, setEmbeddingKeyInput] = useState('')
  const [snapshotDraft, setSnapshotDraft] = useState({ sourceCommit: '', projectDir: '' })
  const [snapshotCompare, setSnapshotCompare] = useState<any>(null)
  const [freshness, setFreshness] = useState<any>(null)
  const [freshnessEpoch, setFreshnessEpoch] = useState(0)
  const [freshnessChecking, setFreshnessChecking] = useState(false)
  const [freshnessError, setFreshnessError] = useState('')
  const [freshnessCheckedKey, setFreshnessCheckedKey] = useState('')
  const [goldenDraft, setGoldenDraft] = useState({ query: '', expected: '', k: 5 })
  const paramsRef = useRef<any>({ connectionId, library, tab })
  paramsRef.current = { connectionId, library, tab }
  const mountedRef = useRef(true)

  const refresh = useCallback(async (quiet = false) => {
    const params = paramsRef.current
    const q = new URLSearchParams()
    if (params.connectionId) q.set('connectionId', params.connectionId)
    q.set('itemsOffset', String(params.library.offset || 0))
    q.set('itemsLimit', '100')
    if (params.library.type) q.set('itemsType', params.library.type)
    if (params.library.tier) q.set('itemsTier', params.library.tier)
    if (params.library.q) q.set('itemsQuery', params.library.q)
    if (params.library.tag) q.set('itemsTag', params.library.tag)
    try {
      const reply = await ovmemApi(`?${q.toString()}`)
      if (!mountedRef.current) return
      setState(reply)
      setLoadError('')
      setLoading(false)
      if (reply.connection && reply.connection.id !== paramsRef.current.connectionId) {
        setConnectionId(reply.connection.id)
        try { window.localStorage.setItem('dsh.dispatch-board.ovmem.connection.v1', reply.connection.id) } catch { /* ignore */ }
      }
      if (reply.connection === null && paramsRef.current.connectionId) {
        setConnectionId('')
        try { window.localStorage.removeItem('dsh.dispatch-board.ovmem.connection.v1') } catch { /* ignore */ }
      }
    } catch (error) {
      if (!mountedRef.current) return
      if (!quiet) setLoadError(errorText(error))
      setLoading(false)
    }
  }, [])

  useEffect(() => { mountedRef.current = true; void refresh(false); const timer = window.setInterval(() => { if (document.visibilityState !== 'hidden') void refresh(true) }, 2200); return () => { mountedRef.current = false; window.clearInterval(timer) } }, [refresh])
  useEffect(() => { paramsRef.current.connectionId = connectionId; void refresh(true) }, [connectionId, refresh])
  useEffect(() => { paramsRef.current.library = library; void refresh(true) }, [library, refresh])
  useEffect(() => { setFindingPage(0) }, [filterType, filterSeverity])
  useEffect(() => {
    if (state?.settings && (settingsDraft === null || settingsDraft.rev !== state.settings.rev)) {
      setSettingsDraft(state.settings)
      setCompileArgsText(state.settings.compileArgs ? JSON.stringify(state.settings.compileArgs, null, 2) : '')
    }
  }, [state?.settings])

  const act = useCallback(async (key: string, work: () => Promise<any>, message?: string) => {
    setBusy(key)
    try {
      const result = await work()
      await refresh(true)
      if (message) setNotice(message)
      return result
    } catch (error) {
      setNotice(errorText(error))
      setFreshnessEpoch(value => value + 1)
      return null
    } finally { setBusy('') }
  }, [refresh])

  const connection = state?.connection ?? null
  const findings: any[] = state?.findings ?? []
  const proposals: any[] = state?.proposals ?? []
  const changes: any[] = state?.changes ?? []
  const tombstones: any[] = state?.tombstones ?? []
  const activeRun = state?.activeRun ?? null
  const latestRun = state?.latestRun ?? null
  const latestReport = latestRun?.report ?? null
  const openFindings = findings.filter(finding => finding.status === 'open')
  const pendingFindings = findings.filter(finding => finding.status === 'open' || finding.status === 'accepted')
  // Auto freshness: compare pending findings / proposed proposals with the
  // live OpenViking content when 待处理 / 已失效 opens and whenever a new
  // audit finishes. The first check for the current results must finish before
  // anything can be adopted or approved; failures block instead of guessing.
  const freshnessKey = connection ? `${connection.id}\u0000${latestRun?.id ?? ''}\u0000${latestRun?.finishedAt ?? ''}` : ''
  const persistedFreshness = state?.freshnessCheck !== null && state?.freshnessCheck !== undefined &&
    (state.freshnessCheck.runId ?? null) === (latestRun?.id ?? null) &&
    (state.freshnessCheck.finishedAt ?? null) === (latestRun?.finishedAt ?? null)
  useEffect(() => {
    const id = connection?.id ?? ''
    const active = tab === 'pending' || tab === 'stale'
    if (!active || id === '' || freshnessKey === '') {
      setFreshnessChecking(false); setFreshnessError('')
      return
    }
    let cancelled = false
    const check = async (blocking: boolean) => {
      if (blocking) { setFreshnessChecking(true); setFreshnessError('') }
      try {
        const reply = await ovmemApi('', { op: 'refresh-freshness', connectionId: id })
        if (cancelled || !mountedRef.current || reply?.connectionId !== id) return
        setFreshness(reply)
        setFreshnessCheckedKey(freshnessKey)
        if (Number(reply?.updated ?? 0) > 0) await refresh(true)
      } catch (error) {
        if (!cancelled && blocking) setFreshnessError(errorText(error))
      } finally {
        if (blocking && !cancelled) setFreshnessChecking(false)
      }
    }
    const alreadyChecked = freshnessCheckedKey === freshnessKey || persistedFreshness
    if (!alreadyChecked || freshnessError !== '') void check(true)
    else if (freshnessEpoch > 0) void check(false)
    const timer = window.setInterval(() => { if (document.visibilityState !== 'hidden') void check(false) }, 60_000)
    return () => { cancelled = true; window.clearInterval(timer); setFreshnessChecking(false) }
  }, [tab, connection?.id, freshnessKey, freshnessEpoch, refresh])
  const fresh = freshness && connection && freshness.connectionId === connection.id ? freshness : null
  const staleFindingIds = useMemo(() => new Set<string>(Object.keys(fresh?.findings ?? {}).filter(id => fresh.findings[id]?.stale === true)), [fresh])
  const staleProposalIds = useMemo(() => new Set<string>(Object.keys(fresh?.proposals ?? {}).filter(id => fresh.proposals[id]?.stale === true)), [fresh])
  const freshnessBlocked = (tab === 'pending' || tab === 'stale') && (freshnessChecking || freshnessError !== '' || (!persistedFreshness && freshnessCheckedKey !== freshnessKey))
  const runningExecution = proposals.find((proposal: any) => ['approved', 'executing'].includes(proposal.status)) ?? null
  const executionRunning = runningExecution !== null || (typeof busy === 'string' && (busy.startsWith('approve:') || busy === 'batch-approve'))
  const elapsedLabel = (startedAt: any) => {
    const start = Number(startedAt)
    if (!Number.isFinite(start) || start <= 0) return ''
    const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000))
    if (seconds < 60) return s(`${seconds} 秒`, `${seconds}s`)
    return s(`${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`, `${Math.floor(seconds / 60)}m ${seconds % 60}s`)
  }
  const rolledBackIds = useMemo(() => new Set(changes.filter(change => change.kind === 'rollback' && change.result === 'applied').map(change => change.rolledBackChangeId)), [changes])
  const proposalByFinding = useMemo(() => {
    const map = new Map<string, any>()
    // Proposals arrive newest first; an old failed proposal must not shadow a
    // fresh one created after the finding was reopened.
    for (const proposal of proposals) for (const findingId of proposalFindingIds(proposal)) if (!map.has(findingId)) map.set(findingId, proposal)
    return map
  }, [proposals])
  const findingRejectable = (finding: any): boolean => {
    if (!finding) return false
    if (finding.status === 'open') return true
    // Accepted findings are normally waiting for approval/execution, but a
    // failed preflight leaves them stuck in the pending list with no exit.
    return finding.status === 'accepted' && proposalByFinding.get(finding.id)?.status === 'failed'
  }
  // A proposal that failed before touching anything is history once its
  // findings were reopened by a new audit; only failures that may have left a
  // partial change still need a card here (for the rollback entry).
  const orphanProposals = proposals.filter(proposal => proposalFindingIds(proposal).length === 0 && (['proposed', 'approved', 'executing'].includes(proposal.status) || (proposal.status === 'failed' && proposal.rollbackAvailable === true)))
  const filteredFindings = useMemo(() => {
    const rank: any = { high: 0, warn: 1, info: 2 }
    return pendingFindings.filter(finding => (!filterType || finding.type === filterType) && (!filterSeverity || finding.severity === filterSeverity))
      .sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || (b.confidence ?? 0) - (a.confidence ?? 0))
  }, [pendingFindings, filterType, filterSeverity])

  const connectionOptions: Option[] = (state?.connections ?? []).map((item: any) => ({
    value: item.id,
    label: `${item.name} · ${kindLabel(item.kind, zh)}${item.probe?.identity ? ` · ${item.probe.identity}` : ''}`,
    sub: item.pendingFindings ? s(`待处理 ${item.pendingFindings}`, `${item.pendingFindings} pending`) : (item.probe?.healthy ? 'healthy' : '未探测/离线'),
  }))

  async function startAudit() {
    if (!connection) return
    await act('audit', () => ovmemApi('', { op: 'start-audit', connectionId: connection.id }), s('已开始只读体检', 'Read-only check started'))
  }
  async function cancelAudit() {
    if (!activeRun) return
    await act('cancel', () => ovmemApi('', { op: 'cancel-run', runId: activeRun.id }), s('正在取消…', 'Cancelling…'))
  }
  async function acceptFinding(finding: any) {
    if (!connection) return
    const result = await act(`accept:${finding.id}`, () => ovmemApi('', { op: 'create-proposal', connectionId: connection.id, findingId: finding.id, patch: {} }), s('已采纳，生成提案；批准后才会执行（L0 仅本地）。', 'Adopted as a proposal; nothing runs until you approve it (L0 is local only).'))
    if (result?.proposal) {
      const count = proposalFindingIds(result.proposal).length
      setNotice(s(`已接入提案 ${result.proposal.id.slice(0, 10)}…（覆盖 ${count} 条发现），批准后才会执行。`, `Attached to proposal ${result.proposal.id.slice(0, 10)}… (${count} findings); approve it before anything runs.`))
      setUndoState({ kind: 'finding', findingId: finding.id, proposalId: result.proposal.id })
    }
  }
  async function batchAccept() {
    if (!connection) return
    const ids = [...checked].filter(id => !staleFindingIds.has(id) && openFindings.some(finding => finding.id === id && finding.proposedAction && finding.proposedAction !== 'none' && finding.type !== 'official-health'))
    if (ids.length === 0) return
    setBusy('batch')
    try {
      let created = 0
      let failed = 0
      const proposalIds = new Set<string>()
      for (const id of ids) {
        try {
          const result = await ovmemApi('', { op: 'create-proposal', connectionId: connection.id, findingId: id, patch: {} })
          created += 1
          if (result?.proposal?.id) proposalIds.add(String(result.proposal.id))
        } catch (error) { failed += 1; setNotice(errorText(error)) }
      }
      setChecked(new Set())
      await refresh(true)
      if (failed > 0) setFreshnessEpoch(value => value + 1)
      setNotice(s(`已为 ${created} 条发现接入 ${proposalIds.size} 个提案；同一目录同一指令共用一个编译提案，执行仍需逐个批准。${failed > 0 ? `另有 ${failed} 条已过时或未能采纳，请重新体检后再试。` : ''}`, `Attached ${created} findings to ${proposalIds.size} proposals; identical compile targets share one proposal and each still needs approval.${failed > 0 ? ` ${failed} more were outdated or could not be adopted — run a new check first.` : ''}`))
    } finally { setBusy('') }
  }
  async function rejectFinding(finding: any, reason: string) {
    if (!connection) return
    setReasonFor(null)
    const result = await act(`reject:${finding.id}`, () => ovmemApi('', { op: 'reject-finding', connectionId: connection.id, findingId: finding.id, reason }), s('已驳回', 'Rejected'))
    if (result !== null) setUndoState({ kind: 'finding', findingId: finding.id })
  }
  async function dismissType(type: string) {
    if (!connection) return
    const result = await act(`dismiss:${type}`, () => ovmemApi('', { op: 'dismiss-type', connectionId: connection.id, type, reason: '忽略此类' }), s('已忽略此类，后续体检不再显示', 'Type ignored for future checks'))
    if (result !== null) setUndoState({ kind: 'type', type })
  }
  async function undoLast() {
    if (!connection || !undoState) return
    const target = undoState
    setUndoState(null)
    if (target.kind === 'type') {
      await act('undo', () => ovmemApi('', { op: 'undo-dismiss-type', connectionId: connection.id, type: target.type }), s('已撤销忽略', 'Ignore undone'))
    } else {
      await act('undo', () => ovmemApi('', { op: 'undo-finding', connectionId: connection.id, findingId: target.findingId, proposalId: target.proposalId }), s('已撤销', 'Undone'))
    }
  }
  async function batchAcceptType(type: string) {
    if (!connection) return
    const ids = openFindings.filter(finding => !staleFindingIds.has(finding.id) && finding.type === type && finding.proposedAction && finding.proposedAction !== 'none' && finding.type !== 'official-health').map(finding => finding.id)
    if (ids.length === 0) return
    setBusy(`batch-type:${type}`)
    try {
      let created = 0
      let failed = 0
      const proposalIds = new Set<string>()
      for (const id of ids) {
        try {
          const result = await ovmemApi('', { op: 'create-proposal', connectionId: connection.id, findingId: id, patch: {} })
          created += 1
          if (result?.proposal?.id) proposalIds.add(String(result.proposal.id))
        } catch (error) { failed += 1; setNotice(errorText(error)) }
      }
      await refresh(true)
      if (failed > 0) setFreshnessEpoch(value => value + 1)
      setNotice(s(`已为「${typeLabel(type, zh)}」的 ${created} 条问题生成 ${proposalIds.size} 个提案，批准后才会执行。同一目录的相同整理会合并成一次官方整理；普通改动可在「同类问题汇总」里全部批准，高风险改动需逐条确认。${failed > 0 ? `另有 ${failed} 条已过时或未能采纳，请重新体检后再试。` : ''}`, `Created ${proposalIds.size} proposal(s) for ${created} ${typeLabel(type, zh)} finding(s); nothing runs until approved. Identical directory+instruction targets share one official compile; regular changes can be approved together in “Similar problems”, high-risk ones need per-item confirmation.${failed > 0 ? ` ${failed} more were outdated or could not be adopted — run a new check first.` : ''}`))
    } finally { setBusy('') }
  }
  async function batchApproveProposals(proposals: any[]) {
    if (!connection || proposals.length === 0) return
    if (executionRunning) { setNotice(s('有处理正在执行，等它完成后再批准剩下的提案。', 'Something is still running — wait for it to finish before approving the rest.')); return }
    const compiles = proposals.filter((proposal: any) => proposal.action === 'compile-memory')
    const scopes = [...new Set(compiles.map((proposal: any) => String(proposal.scope ?? '')).filter(Boolean))]
    const otherCount = proposals.length - compiles.length
    const preview = compiles.length > 0
      ? s(
        `将批准并执行 ${proposals.length} 个提案${otherCount > 0 ? `（其中其它动作 ${otherCount} 个）` : ''}。\n\n官方 compile memory 将执行 ${compiles.length} 次，涉及 ${scopes.length} 个目录：\n${scopes.map(scope => `• ${scope}`).join('\n')}\n\n每次都是对 --to 目录的整目录官方整理，不是只处理一条发现；同目录同指令已合并为同一个提案。确定继续？`,
        `Approve and run ${proposals.length} proposal(s)${otherCount > 0 ? ` (${otherCount} other actions)` : ''}.\n\nOfficial compile memory will run ${compiles.length} time(s) over ${scopes.length} scope(s):\n${scopes.map(scope => `• ${scope}`).join('\n')}\n\nEach run consolidates the whole --to directory, not just one finding; identical directory+instruction pairs already share one proposal. Continue?`,
      )
      : s(`将批准并执行 ${proposals.length} 个提案（L0 仅本地，L1 会写入 OV），确定继续？`, `Approve and run ${proposals.length} proposal(s)? L0 stays local; L1 writes to OV.`)
    if (!window.confirm(preview)) return
    const result = await act('batch-approve', () => ovmemApi('', { op: 'batch-approve-proposals', connectionId: connection.id, proposalIds: proposals.map(proposal => proposal.id) }), s(`已开始批量执行 ${proposals.length} 个 L0/L1 提案，结果会逐条更新。`, `Started batch execution for ${proposals.length} L0/L1 proposals.`))
    if (result?.results) {
      const failed = result.results.filter((entry: any) => entry.result !== 'applied')
      setNotice(failed.length > 0 ? s(`批量执行完成：${result.applied} 成功，${failed.length} 失败（逐条查看）`, `Batch finished: ${result.applied} succeeded, ${failed.length} failed`) : s('批量执行全部成功', 'Batch completed successfully'))
    }
  }
  async function approveProposal(proposal: any, extra: any = {}) {
    if (!connection) return
    if (executionRunning) { setNotice(s('有处理正在执行，等它完成后再批准这个提案。', 'Something is still running — wait for it to finish before approving this proposal.')); return }
    if (proposal.risk === 'L2' && extra.confirm !== true) { setConfirmL2(proposal); return }
    const result = await act(`approve:${proposal.id}`, () => ovmemApi('', { op: 'approve-proposal', connectionId: connection.id, proposalId: proposal.id, confirm: extra.confirm === true, content: extra.content, operator: 'local-user' }), s('已批准，开始执行；执行结果与回滚入口会出现在提案与变更记录中。', 'Approved — execution started; results and rollback appear in the proposal and change log.'))
    if (result?.proposal && ['applied', 'failed'].includes(result.proposal.status)) setNotice(result.proposal.status === 'applied' ? s('执行成功', 'Execution succeeded') : s('执行失败，请查看错误与回滚入口', 'Execution failed — inspect errors and rollback options'))
    return result
  }
  async function rejectProposal(proposal: any) {
    await act(`rejectp:${proposal.id}`, () => ovmemApi('', { op: 'reject-proposal', connectionId: connection?.id, proposalId: proposal.id }), s('已驳回提案', 'Proposal rejected'))
  }
  async function saveProposalEdit() {
    if (!proposalEdit || !connection) return
    const patch: any = {}
    if (proposalEdit.action === 'rewrite-memory') {
      patch.content = proposalEdit.content ?? ''
      const metadataText = String(proposalEdit.metadataText ?? '').trim()
      if (metadataText.length > 0) {
        try { patch.metadata = JSON.parse(metadataText) } catch { setNotice(s('metadata 必须是合法 JSON 对象', 'metadata must be a valid JSON object')); return }
        if (patch.metadata === null || typeof patch.metadata !== 'object' || Array.isArray(patch.metadata)) { setNotice(s('metadata 必须是 JSON 对象', 'metadata must be a JSON object')); return }
      }
    }
    if (proposalEdit.action === 'compile-memory') { patch.scope = proposalEdit.scope ?? ''; patch.instruction = proposalEdit.instruction ?? '' }
    if (proposalEdit.action === 'compile-memory') {
      const argsText = proposalEdit.argsText !== undefined ? String(proposalEdit.argsText).trim() : (proposalEdit.args ? JSON.stringify(proposalEdit.args) : '')
      if (argsText.length === 0) patch.args = null
      else {
        try { patch.args = JSON.parse(argsText) } catch { setNotice(s('--args 必须是合法 JSON 对象', '--args must be a valid JSON object')); return }
        if (patch.args === null || typeof patch.args !== 'object' || Array.isArray(patch.args)) { setNotice(s('--args 必须是 JSON 对象', '--args must be a JSON object')); return }
      }
    }
    if (proposalEdit.action === 'local-archive' || proposalEdit.action === 'archive-memory' || proposalEdit.action === 'mark-reviewed') patch.summary = proposalEdit.summary ?? ''
    await act('edit-proposal', () => ovmemApi('', { op: 'update-proposal', connectionId: connection.id, proposalId: proposalEdit.id, patch }), s('提案已更新', 'Proposal updated'))
    setProposalEdit(null)
  }
  async function generateCanonicalDraft(proposal: any) {
    if (!connection) return
    await act(`draft:${proposal.id}`, () => ovmemApi('', { op: 'generate-draft', connectionId: connection.id, proposalId: proposal.id }), s('模型已生成草稿；请先检查并「改一改」，确认后再批准执行。', 'Draft generated; review/edit it before approving.'))
  }
  async function createDeleteProposal(uri: string) {
    if (!connection) return
    const result = await act('delete-proposal', () => ovmemApi('', { op: 'create-delete-proposal', connectionId: connection.id, uri }), s('已生成 L2 删除提案，请到「待处理」逐条确认后执行。', 'L2 delete proposal created; confirm it per item in Pending.'))
    if (result) setTab('pending')
  }
  async function createRestoreSnapshotProposal() {
    if (!connection) return
    const sourceCommit = snapshotDraft.sourceCommit.trim()
    const projectDir = snapshotDraft.projectDir.trim()
    if (sourceCommit.length < 4 || projectDir.length === 0) { setNotice(s('请填写 source commit 与项目目录 URI', 'Enter a source commit and project directory URI')); return }
    const result = await act('restore-snapshot-proposal', () => ovmemApi('', { op: 'create-restore-snapshot-proposal', connectionId: connection.id, sourceCommit, projectDir }), s('已生成官方快照恢复提案，请到「待处理」批准执行。', 'Snapshot restore proposal created; approve it in Pending.'))
    if (result) { setSnapshotDraft({ sourceCommit: '', projectDir: '' }); setTab('pending') }
  }
  async function compareSnapshotsApi(fromId: string, toId: string) {
    if (!connection) return
    try {
      const reply = await ovmemApi(`?op=snapshot-compare&connectionId=${encodeURIComponent(connection.id)}&from=${encodeURIComponent(fromId)}&to=${encodeURIComponent(toId)}`)
      setSnapshotCompare({ ...reply, fromId, toId })
    } catch (error) { setNotice(errorText(error)) }
  }
  async function rollbackChange(changeId: string) {
    if (!connection) return
    await act(`rollback:${changeId}`, () => ovmemApi('', { op: 'rollback-change', connectionId: connection.id, changeId }), s('回滚已执行，详情见变更记录', 'Rollback executed; see change log'))
  }
  async function restoreTombstone(tombstone: any) {
    if (!connection) return
    await act(`restore:${tombstone.id}`, () => ovmemApi('', { op: 'restore-archive', connectionId: connection.id, tombstoneId: tombstone.id }), s('已生成恢复提案，请到「待处理」或本页批准执行。', 'Restore proposal created — approve it in Pending or here.'))
  }
  async function saveSettings() {
    if (!connection || !settingsDraft) return
    const patch: any = {}
    for (const key of ['scheduleEnabled', 'dailyEnabled', 'dailyTime', 'weeklyEnabled', 'weeklyDay', 'weeklyTime', 'monthlyEnabled', 'monthlyDay', 'monthlyTime', 'eventColdDays', 'graceDays', 'nearDupThreshold', 'conflictConfidence', 'maxLlmCalls', 'maxPairs', 'maxItems', 'maxFindings', 'maxValueFindings', 'maxRetrieval', 'goldenK', 'maxTokensPerRun', 'maxRetries', 'maxConcurrentRequests', 'snapshotRetentionDays', 'snapshotRetentionCount', 'autoL0', 'autoL0MarkReviewed', 'model', 'embeddingEnabled', 'embeddingThreshold', 'embeddingMaxItems']) patch[key] = settingsDraft[key]
    patch.eventColdDays = Number(patch.eventColdDays); patch.graceDays = Number(patch.graceDays)
    patch.nearDupThreshold = Number(patch.nearDupThreshold); patch.conflictConfidence = Number(patch.conflictConfidence)
    patch.maxLlmCalls = Number(patch.maxLlmCalls); patch.maxPairs = Number(patch.maxPairs); patch.maxItems = Number(patch.maxItems)
    patch.maxFindings = Number(patch.maxFindings); patch.maxValueFindings = Number(patch.maxValueFindings); patch.goldenK = Number(patch.goldenK)
    patch.weeklyDay = Number(patch.weeklyDay)
    patch.monthlyDay = Number(patch.monthlyDay)
    patch.maxTokensPerRun = Number(patch.maxTokensPerRun); patch.maxRetries = Number(patch.maxRetries)
    patch.maxConcurrentRequests = Number(patch.maxConcurrentRequests)
    patch.snapshotRetentionDays = Number(patch.snapshotRetentionDays); patch.snapshotRetentionCount = Number(patch.snapshotRetentionCount)
    patch.embeddingThreshold = Number(patch.embeddingThreshold ?? 0.82); patch.embeddingMaxItems = Number(patch.embeddingMaxItems ?? 600)
    const embeddingDraft = settingsDraft.embedding && typeof settingsDraft.embedding === 'object' ? settingsDraft.embedding : {}
    patch.embedding = {
      baseUrl: String(embeddingDraft.baseUrl ?? '').trim(), model: String(embeddingDraft.model ?? '').trim(),
      dimensions: Number(embeddingDraft.dimensions ?? 0) || 0, apiKeyEnv: String(embeddingDraft.apiKeyEnv ?? '').trim(),
    }
    if (embeddingKeyInput.trim().length > 0) patch.embeddingApiKey = embeddingKeyInput.trim()
    const argsText = compileArgsText.trim()
    if (argsText.length === 0) patch.compileArgs = null
    else {
      try { patch.compileArgs = JSON.parse(argsText) } catch { setNotice(s('默认 --args 必须是合法 JSON 对象', 'Default --args must be a valid JSON object')); return }
      if (patch.compileArgs === null || typeof patch.compileArgs !== 'object' || Array.isArray(patch.compileArgs)) { setNotice(s('默认 --args 必须是 JSON 对象', 'Default --args must be a JSON object')); return }
    }
    const savedResult = await act('save-settings', () => ovmemApi('', { op: 'save-settings', connectionId: connection.id, patch, expectedRev: state.settings.rev }), s('设置已保存', 'Settings saved'))
    if (savedResult !== null) setEmbeddingKeyInput('')
  }
  async function saveGolden() {
    if (!connection) return
    const expectedUris = goldenDraft.expected.split(/\n+/).map(line => line.trim()).filter(Boolean)
    await act('save-golden', () => ovmemApi('', { op: 'save-golden', connectionId: connection.id, input: { query: goldenDraft.query, expectedUris, k: Number(goldenDraft.k) } }), s('golden 查询已保存', 'Golden query saved'))
    setGoldenDraft({ query: '', expected: '', k: 5 })
  }
  async function deleteGolden(id: string) {
    if (!connection) return
    await act('delete-golden', () => ovmemApi('', { op: 'delete-golden', connectionId: connection.id, id }), s('已删除', 'Deleted'))
  }
  async function deleteConnection(id: string) {
    if (!window.confirm(s('删除该连接及其本地快照/提案/归档/日志？OV 服务端的数据不会被删除。', 'Delete this connection and its local snapshots/proposals/archive/log? OV server data is not deleted.'))) return
    const result = await act('delete-connection', () => ovmemApi('', { op: 'delete-connection', connectionId: id }), s('连接已删除', 'Connection deleted'))
    if (result) { setConnectionId(''); try { window.localStorage.removeItem('dsh.dispatch-board.ovmem.connection.v1') } catch { /* ignore */ } }
  }
  async function probeConnection(id: string) {
    return act(`probe:${id}`, () => ovmemApi('', { op: 'probe-connection', connectionId: id }), s('探测完成（只读）', 'Probe finished (read-only)'))
  }

  // ── wizard helpers ─────────────────────────────────────────────────────
  function openWizard(existing?: any) {
    const item = existing ?? null
    setWizard({
      id: item?.id ?? '', name: item?.name ?? '', kind: item?.kind ?? 'self_hosted', endpoint: item?.endpoint ?? '',
      authMode: item?.authMode ?? 'api_key', apiKey: '', envRef: typeof item?.authRef === 'string' && item.authRef.startsWith('env:') ? item.authRef : '',
      authRef: typeof item?.authRef === 'string' ? item.authRef : '',
      opsMode: item?.opsChannel?.mode ?? 'none', sshTarget: item?.opsChannel?.target ?? '', ovBin: item?.opsChannel?.ovBin ?? 'ov',
      dockerContainer: item?.opsChannel?.container ?? '',
      scopeRootsText: Array.isArray(item?.scopeRoots) ? item.scopeRoots.join('\n') : '',
      hasSecret: item?.hasSecret === true, probe: item?.probe ?? null, capabilities: item?.capabilities ?? (item?.probe ? [] : []),
      result: null, saving: false, error: '',
    })
  }
  function wizardPayload(w: any) {
    const connection: any = {
      name: w.name, kind: w.kind, endpoint: w.endpoint, authMode: w.authMode,
      opsChannel: { mode: w.opsMode, ...(w.opsMode === 'ssh' ? { target: w.sshTarget } : {}), ...(w.opsMode === 'docker_exec' ? { container: w.dockerContainer } : {}), ...(w.opsMode !== 'none' ? { ovBin: w.ovBin || 'ov' } : {}) },
      scopeRoots: String(w.scopeRootsText ?? '').split(/\n+/).map((line: string) => line.trim()).filter(Boolean),
    }
    if (w.id) connection.id = w.id
    if (w.apiKey.trim().length > 0) connection.apiKey = w.apiKey.trim()
    if (w.envRef.trim().length > 0) connection.authRef = w.envRef.trim()
    return connection
  }
  async function wizardSaveAndProbe(probeAfter: boolean) {
    if (!wizard) return
    setWizard({ ...wizard, saving: true, error: '' })
    try {
      const saved = await ovmemApi('', { op: 'save-connection', connection: wizardPayload(wizard) })
      let next = { ...wizard, id: saved.connection.id, apiKey: '', hasSecret: saved.connection.hasSecret, probe: saved.connection.probe ?? null, capabilities: saved.connection.capabilities ?? [] }
      if (probeAfter) {
        try {
          const probed = await ovmemApi('', { op: 'probe-connection', connectionId: saved.connection.id })
          next = { ...next, probe: probed.probe, capabilities: probed.connection.capabilities ?? [], result: probed.probe }
        } catch (error) { next = { ...next, error: errorText(error) } }
      }
      setWizard(next)
      await refresh(true)
      if (!probeAfter) { setNotice(s('连接已保存', 'Connection saved')); setWizard(null) }
    } catch (error) {
      setWizard({ ...wizard, saving: false, error: errorText(error) })
    }
  }
  async function wizardTestOnly() {
    if (!wizard) return
    setWizard({ ...wizard, saving: true, error: '' })
    try {
      const tested = await ovmemApi('', { op: 'test-connection', connection: wizardPayload(wizard) })
      setWizard({
        ...wizard, saving: false, apiKey: '',
        probe: tested.probe, capabilities: tested.connection?.capabilities ?? [], result: tested.probe,
        authRef: tested.connection?.authRef ?? wizard.authRef,
      })
    } catch (error) {
      setWizard({ ...wizard, saving: false, error: errorText(error) })
    }
  }

  // ── modal item viewer ───────────────────────────────────────────────────
  async function openOriginal(uri: string) {
    setOriginal({ uri, loading: true })
    try {
      const reply = await ovmemApi(`?op=item&connectionId=${encodeURIComponent(connection?.id ?? '')}&uri=${encodeURIComponent(uri)}`)
      setOriginal({ uri, loading: false, item: reply.item })
    } catch (error) {
      setOriginal({ uri, loading: false, error: errorText(error) })
    }
  }

  // ── keyboard shortcuts on pending tab ──────────────────────────────────
  useEffect(() => {
    if (tab !== 'pending') return
    const onKey = (event: KeyboardEvent) => {
      if (wizard || original || proposalEdit || confirmL2) return
      if (freshnessBlocked) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const list = filteredFindings
      if (list.length === 0) return
      const current = list[Math.min(selected, list.length - 1)]
      if (event.key === 'j' || event.key === 'J') { event.preventDefault(); const next = Math.min(list.length - 1, selected + 1); setSelected(next); setFindingPage(Math.floor(next / 30)) }
      else if (event.key === 'k' || event.key === 'K') { event.preventDefault(); const prev = Math.max(0, selected - 1); setSelected(prev); setFindingPage(Math.floor(prev / 30)) }
      else if ((event.key === 'a' || event.key === 'A') && current?.status === 'open' && !staleFindingIds.has(current.id)) { event.preventDefault(); void acceptFinding(current) }
      else if ((event.key === 'r' || event.key === 'R') && current && findingRejectable(current)) { event.preventDefault(); setReasonFor(current.id) }
      else if (event.key === 'Enter' && current) { event.preventDefault(); setExpanded(prev => { const next = new Set(prev); if (next.has(current.id)) next.delete(current.id); else next.add(current.id); return next }) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [tab, filteredFindings, selected, wizard, original, proposalEdit, confirmL2, connection, proposalByFinding, staleFindingIds, freshnessBlocked])

  // ── model options for settings ─────────────────────────────────────────
  const modelChoices = useMemo(() => {
    const seen = new Set<string>()
    const list: any[] = []
    for (const model of models ?? []) {
      const key = `${model.providerId}\u0000${model.value}`
      if (seen.has(key)) continue
      seen.add(key); list.push(model)
    }
    return list
  }, [models])
  const modelOptions: Option[] = [{ value: '', label: s('不配置审计模型（跳过语义判定）', 'No audit model (skip semantic judgement)') }, ...modelChoices.map((model: any) => ({
    value: `${model.providerId}\u0000${model.value}`, label: model.name ?? model.value, sub: model.provider ?? model.providerId,
  }))]
  const currentModelChoice = useMemo(() => modelChoices.find((model: any) => settingsDraft?.model && model.providerId === settingsDraft.model.provider && refOfModel(model).model === settingsDraft.model.model) ?? null, [modelChoices, settingsDraft?.model])
  const effortOptions: Option[] = [{ value: '', label: s('默认推理', 'Provider default') }, ...((currentModelChoice?.efforts ?? []).map((effort: any) => ({ value: effort.id, label: effort.name ?? effort.id, sub: effort.description ?? '' })))]
  const typeOptions: Option[] = [{ value: '', label: s('全部类型', 'All types') }, ...Object.keys(TYPE_LABELS).map(type => ({ value: type, label: typeLabel(type, zh) }))]
  const tierOptions: Option[] = [{ value: '', label: s('全部档位', 'All tiers') }, { value: 'hot', label: 'hot' }, { value: 'warm', label: 'warm' }, { value: 'cold', label: 'cold' }, { value: 'archive', label: 'archive' }]
  const libraryTypeOptions: Option[] = [{ value: '', label: s('全部类型', 'All types') }, ...['preferences', 'entities', 'events', 'profile', 'cases', 'patterns', 'tools', 'skills', 'resources', 'sessions', 'unknown'].map(type => ({ value: type, label: type }))]

  // ── render helpers ─────────────────────────────────────────────────────
  function renderCapabilities(capabilities: any[] | undefined, probe?: any) {
    if (probe && (!capabilities || capabilities.length === 0)) capabilities = undefined
    const rows = capabilities ?? []
    if (rows.length === 0) return <div className="ov-hint">{s('尚未探测。点击「测试连接」查看官方能力。', 'Not probed yet. Click “Test connection”.')}</div>
    return (
      <div className="ov-table-wrap">
        <table className="ov-table">
          <thead><tr><th>{s('能力', 'Capability')}</th><th>{s('状态', 'Status')}</th><th>{s('说明', 'Detail')}</th></tr></thead>
          <tbody>
            {rows.map((row: any) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td><Badge tone={row.status === 'available' ? 'ok' : row.status === 'degraded' ? 'warn' : row.status === 'forbidden' ? 'high' : ''}>{capStatusLabel(row.status, zh)}</Badge></td>
                <td className="ov-muted">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  function renderProposal(proposal: any, compact = false) {
    if (!proposal) return null
    const result = proposal.result ?? null
    const status = proposal.status
    const stale = status === 'proposed' && staleProposalIds.has(proposal.id)
    const canEdit = status === 'proposed' && ['rewrite-memory', 'compile-memory', 'local-archive', 'archive-memory', 'mark-reviewed'].includes(proposal.action)
    const change = proposal.changeId ? changes.find(change => change.id === proposal.changeId) : null
    const rolledBack = proposal.changeId ? rolledBackIds.has(proposal.changeId) : false
    return (
      <div className="ov-proposal">
        <div className="ov-proposal-head">
          <span className="ov-proposal-title">{actionLabel(proposal.action, zh)}</span>
          <span className="ov-row">
            <Badge tone={riskClass(proposal.risk)}>{proposal.risk}</Badge>
            <Badge tone={status === 'applied' ? 'ok' : status === 'failed' ? 'high' : status === 'proposed' ? 'info' : status === 'rolled_back' ? 'warn' : ''}>{proposalStatusLabel(status, zh)}</Badge>
            {stale ? <Badge tone="high">{s('已过时', 'Outdated')}</Badge> : null}
          </span>
        </div>
        <div className="ov-proposal-body">
          {proposal.summary ? <div>{proposal.summary}</div> : null}
          {proposalFindingIds(proposal).length > 1 ? <div className="ov-muted" style={{ fontSize: 11 }}>{s(`这 ${proposalFindingIds(proposal).length} 条一起整理一次`, `${proposalFindingIds(proposal).length} findings are handled together in one run`)}</div> : null}
          {proposal.targetUri ? <div className="ov-mono">{proposal.targetUri}</div> : null}
          {proposal.action === 'compile-memory' ? (
            <div>
              <div className="ov-mono">--to {proposal.scope}</div>
              <div className="ov-muted">{proposal.instruction}</div>
              {proposal.args ? <div className="ov-mono">--args {JSON.stringify(proposal.args)}</div> : null}
            </div>
          ) : null}
          {proposal.action === 'rewrite-memory' && proposal.content ? <pre>{proposal.content.slice(0, 800)}{proposal.content.length > 800 ? '\n…' : ''}</pre> : null}
          {proposal.metadata && Object.keys(proposal.metadata).length > 0 ? (
            <div className="ov-muted" style={{ fontSize: 11, marginTop: 4 }}>{s('将写入 MEMORY_FIELDS 的元数据：', 'Metadata merged into MEMORY_FIELDS:')}<pre className="ov-pre" style={{ maxHeight: 110 }}>{JSON.stringify(proposal.metadata, null, 2)}</pre></div>
          ) : null}
          {proposal.needsContent === true && status === 'proposed' ? <div className="ov-warn-line">{s('这是改写提案：需要先「改一改」填写要写入的内容，才能批准执行。', 'Rewrite proposal: fill in the new content via “Edit” before approving.')}</div> : null}
          {stale ? <div className="ov-warn-line">{s('相关记忆在体检之后变了，这个提案不能批准；请重新体检后再生成。', 'Related memories changed after the check — this proposal cannot be approved; run a new check first.')}</div> : null}
          {proposal.taskId ? <div className="ov-mono">{s('官方 task_id', 'Official task_id')}: {proposal.taskId}</div> : null}
          {result && result.counts ? <div className="ov-muted">adds {result.counts.adds} · updates {result.counts.updates} · deletes {result.counts.deletes}</div> : null}
          {result && Array.isArray(result.errors) && result.errors.length > 0 ? <div className="ov-error-line">{s('官方 errors：', 'Official errors: ')}{result.errors.join('；').slice(0, 500)}</div> : null}
          {Array.isArray(proposal.errors) && proposal.errors.length > 0 ? <div className="ov-error-line">{proposal.errors.join('；').slice(0, 600)}</div> : null}
          {rolledBack ? <div className="ov-warn-line">{s('该变更已回滚', 'This change has been rolled back')}</div> : null}
        </div>
        {!compact && status === 'proposed' ? (
          <div className="ov-proposal-actions">
            <button type="button" className="ov-btn is-primary is-sm" disabled={freshnessBlocked || executionRunning || stale || busy === `approve:${proposal.id}` || proposal.needsContent === true} onClick={() => void approveProposal(proposal)}>
              {proposal.risk === 'L2' ? s('逐条确认并执行（L2）', 'Confirm & execute (L2)') : s('批准执行', 'Approve & execute')}
            </button>
            {canEdit ? <button type="button" className="ov-btn is-sm" disabled={freshnessBlocked || stale} onClick={() => setProposalEdit({ ...proposal })}>{s('改一改', 'Edit')}</button> : null}
            {proposal.action === 'rewrite-memory' && state?.settings?.model ? <button type="button" className="ov-btn is-sm" disabled={freshnessBlocked || busy === `draft:${proposal.id}`} onClick={() => void generateCanonicalDraft(proposal)}>{s('模型生成草稿', 'Generate draft')}</button> : null}
            <button type="button" className="ov-btn is-sm is-danger" disabled={freshnessBlocked} onClick={() => void rejectProposal(proposal)}>{s('驳回提案', 'Reject proposal')}</button>
          </div>
        ) : null}
        {!compact && ['approved', 'executing'].includes(status) ? (
          <div className="ov-proposal-actions"><span className="ov-spinner" /><span className="ov-hint">{s(`正在执行${proposal.action === 'compile-memory' ? '官方整理' : actionLabel(proposal.action, zh)}${elapsedLabel(proposal.startedAt ?? proposal.approvedAt) ? `（已用时 ${elapsedLabel(proposal.startedAt ?? proposal.approvedAt)}）` : ''}… 完成后自动更新结果。`, `Running ${proposal.action === 'compile-memory' ? 'official consolidation' : actionLabel(proposal.action, zh)}${elapsedLabel(proposal.startedAt ?? proposal.approvedAt) ? ` (${elapsedLabel(proposal.startedAt ?? proposal.approvedAt)} elapsed)` : ''}… this updates automatically when it finishes.`)}</span></div>
        ) : null}
        {!compact && ['applied', 'failed'].includes(status) && proposal.rollbackAvailable === true && proposal.changeId && !rolledBack ? (
          <div className="ov-proposal-actions">
            <button type="button" className="ov-btn is-sm is-danger" disabled={freshnessBlocked || busy === `rollback:${proposal.changeId}`} onClick={() => void rollbackChange(proposal.changeId)}>{s('回滚这次变更', 'Roll back this change')}</button>
            {change?.snapshotCommit ? <span className="ov-hint">快照 {String(change.snapshotCommit).slice(0, 12)}…</span> : null}
          </div>
        ) : null}
      </div>
    )
  }

  function renderFindingCard(finding: any, index: number, showProposal = true) {
    const proposal = proposalByFinding.get(finding.id)
    const staleInfo = finding.invalid ?? fresh?.findings?.[finding.id] ?? null
    const stale = finding.status === 'stale' || staleInfo?.stale === true
    const runningForProposal = finding.status === 'accepted' && proposal !== undefined && ['approved', 'executing'].includes(proposal.status)
    // A failed proposal leaves its findings accepted. Keep an exit for those
    // stale items: the target usually changed or was merged by an earlier run.
    const canReject = findingRejectable(finding)
    const isExpanded = expanded.has(finding.id)
    const isSelected = index === selected
    const evidence = finding.evidence ?? {}
    const a = evidence.a ?? null
    const b = evidence.b ?? null
    return (
      <div key={finding.id} className={`ov-finding${isSelected ? ' is-selected' : ''}`} data-ovmem-finding={finding.id} onMouseDown={() => setSelected(index)}>
        <div className="ov-finding-head">
          {finding.status === 'open' && !stale ? (
            <input type="checkbox" aria-label="选择" disabled={freshnessBlocked} checked={checked.has(finding.id)} onChange={() => { setChecked(prev => { const next = new Set(prev); if (next.has(finding.id)) next.delete(finding.id); else next.add(finding.id); return next }) }} />
          ) : null}
          <div className="ov-finding-main">
            <div className="ov-finding-meta">
              <Badge tone={severityClass(finding.severity)}>{severityLabel(finding.severity, zh)}</Badge>
              <Badge>{typeLabel(finding.type, zh)}{finding.subtype ? ` · ${finding.subtype}` : ''}</Badge>
              <Badge>{s('置信度', 'confidence')} {Math.round((finding.confidence ?? 0) * 100)}%</Badge>
              <Badge tone={finding.status === 'open' ? 'info' : runningForProposal ? 'warn' : ''}>{runningForProposal ? s('执行中', 'Running') : findingStatusLabel(finding.status, zh)}</Badge>
              {proposal && ['proposed', 'approved', 'executing'].includes(proposal.status) && proposalFindingIds(proposal).length > 1 ? <Badge>{s(`同批 ${proposalFindingIds(proposal).length} 条`, `Group of ${proposalFindingIds(proposal).length}`)}</Badge> : null}
              <span className="ov-muted" style={{ fontSize: 11 }}>{s('来源', 'source')}: {finding.source === 'official' ? s('官方', 'official') : s('插件', 'plugin')}</span>
            </div>
            <p className="ov-finding-title">{finding.title}</p>
            {finding.summary ? <p className="ov-finding-summary">{finding.summary}</p> : null}
          </div>
        </div>
        {(a || b) ? (
          <div className="ov-evidence">
            {a ? (
              <div className="ov-evidence-cell">
                <div className="ov-evidence-label">{s('A · 原条目', 'A · item')}</div>
                <button type="button" className="ov-btn is-ghost is-sm ov-mono ov-evidence-uri" style={{ padding: 0, minHeight: 0, textAlign: 'left' }} onClick={() => void openOriginal(a.uri)}>{a.uri || '—'}</button>
                {a.hash ? <div className="ov-muted ov-mono">hash {String(a.hash).slice(0, 16)}…</div> : null}
                {(staleInfo?.changed ?? []).includes(a.uri) ? <div className="ov-warn-line">{s('体检后已改过', 'Changed since the check')}</div> : null}
                {(staleInfo?.missing ?? []).includes(a.uri) ? <div className="ov-warn-line">{s('已删掉或读不到', 'Deleted or unreadable')}</div> : null}
                {a.excerpt ? <pre className="ov-evidence-excerpt">{a.excerpt}</pre> : null}
              </div>
            ) : null}
            {b ? (
              <div className="ov-evidence-cell">
                <div className="ov-evidence-label">{s('B · 对照条目', 'B · compared item')}</div>
                <button type="button" className="ov-btn is-ghost is-sm ov-mono ov-evidence-uri" style={{ padding: 0, minHeight: 0, textAlign: 'left' }} onClick={() => void openOriginal(b.uri)}>{b.uri || '—'}</button>
                {b.hash ? <div className="ov-muted ov-mono">hash {String(b.hash).slice(0, 16)}…</div> : null}
                {(staleInfo?.changed ?? []).includes(b.uri) ? <div className="ov-warn-line">{s('体检后已改过', 'Changed since the check')}</div> : null}
                {(staleInfo?.missing ?? []).includes(b.uri) ? <div className="ov-warn-line">{s('已删掉或读不到', 'Deleted or unreadable')}</div> : null}
                {b.excerpt ? <pre className="ov-evidence-excerpt">{b.excerpt}</pre> : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {isExpanded ? (
          <div style={{ padding: '0 12px 11px' }}>
            <div className="ov-hint">{s('建议动作', 'Suggested action')}: {finding.proposedAction ? actionLabel(finding.proposedAction, zh) : '—'}</div>
            <pre className="ov-pre">{JSON.stringify({ id: finding.id, type: finding.type, severity: finding.severity, confidence: finding.confidence, proposedAction: finding.proposedAction, evidence }, null, 2)}</pre>
          </div>
        ) : null}
        {proposal && !showProposal && proposal.status === 'proposed' ? (
          <div className="ov-proposal-actions">
            <span className="ov-hint">{s(`这 ${proposalFindingIds(proposal).length} 条会一起整理一次`, `${proposalFindingIds(proposal).length} findings are handled together in one run`)}</span>
            <button type="button" className="ov-btn is-primary is-sm" disabled={freshnessBlocked || executionRunning || staleProposalIds.has(proposal.id)} onClick={() => void approveProposal(proposal)}>{s(`批准并执行（${proposalFindingIds(proposal).length} 条）`, `Approve & run (${proposalFindingIds(proposal).length} findings)`)}</button>
          </div>
        ) : null}
        {proposal && showProposal ? renderProposal(proposal) : null}
        <div className="ov-finding-actions">
          {finding.status === 'open' && finding.proposedAction && finding.proposedAction !== 'none' && finding.type !== 'official-health' ? (
            stale
              ? <span className="ov-warn-line">{s('已过时，不能采纳；请重新体检', 'Outdated — run a new check before adopting')}</span>
              : <button type="button" className="ov-btn is-primary is-sm" disabled={freshnessBlocked || busy === `accept:${finding.id}`} onClick={() => void acceptFinding(finding)}>{s('采纳', 'Adopt')}</button>
          ) : null}
          {canReject ? <button type="button" className="ov-btn is-sm" disabled={freshnessBlocked} onClick={() => setReasonFor(reasonFor === finding.id ? null : finding.id)}>{s('驳回', 'Reject')}</button> : null}
          {finding.status === 'open' ? <button type="button" className="ov-btn is-sm" disabled={freshnessBlocked} onClick={() => void dismissType(finding.type)}>{s('忽略此类', 'Ignore this type')}</button> : null}
          {a?.uri ? <button type="button" className="ov-btn is-sm" onClick={() => void openOriginal(a.uri)}>{s('看原文', 'View original')}</button> : null}
          <button type="button" className="ov-btn is-ghost is-sm" onClick={() => setExpanded(prev => { const next = new Set(prev); if (next.has(finding.id)) next.delete(finding.id); else next.add(finding.id); return next })}>{isExpanded ? s('收起', 'Collapse') : s('展开证据', 'More evidence')}</button>
          {['open', 'accepted'].includes(finding.status) ? <span className="ov-muted" style={{ fontSize: 11, marginLeft: 'auto' }}>J/K 选择 · A 采纳 · R 驳回 · Enter 展开</span> : null}
        </div>
        {reasonFor === finding.id && canReject ? (
          <div className="ov-finding-actions" style={{ paddingTop: 0 }}>
            <span className="ov-hint">{s('驳回原因：', 'Reason:')}</span>
            {[[s('不准确', 'Inaccurate'), '不准确'], [s('需保留', 'Keep it'), '需保留'], [s('以后再说', 'Later'), '以后再说'], [s('目标已失效', 'Stale target'), '目标已失效']].map(([label, value]) => (
              <button type="button" key={value} className="ov-btn is-sm" disabled={freshnessBlocked} onClick={() => void rejectFinding(finding, value)}>{label}</button>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  function renderRunStages(run: any) {
    if (!run) return null
    return (
      <div className="ov-stage-list">
        {(run.stages ?? []).map((stage: any) => (
          <div className="ov-stage-row" key={stage.name}>
            <span className={`ov-dot${stage.status === 'done' ? ' is-ok' : stage.status === 'failed' ? ' is-bad' : stage.status === 'running' ? ' is-warn' : ''}`} />
            <span className="ov-stage-name">{stageLabel(stage.name, zh)}</span>
            <Badge tone={stage.status === 'done' ? 'ok' : stage.status === 'failed' ? 'high' : stage.status === 'running' ? 'warn' : ''}>{stageStatusLabel(stage.status, zh)}</Badge>
            <span className="ov-stage-detail">{typeof stage.detail === 'object' && stage.detail !== null ? JSON.stringify(stage.detail).slice(0, 180) : (stage.error ?? '')}</span>
          </div>
        ))}
        {run.error ? <div className="ov-error-line">{run.error}</div> : null}
      </div>
    )
  }

  // ── tabs ────────────────────────────────────────────────────────────────
  function renderFreshnessStatus() {
    if (freshnessChecking || (freshnessBlocked && !freshnessError)) {
      return (
        <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ov-spinner" />
          <span className="ov-hint">{s('正在核对这批体检结果是否仍然有效…核对完成前不能操作。', 'Checking whether these results are still current… actions are locked until this finishes.')}</span>
        </div>
      )
    }
    if (freshnessError) {
      return (
        <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="ov-error-line">{s(`过期状态核对失败：${freshnessError}。为避免误操作，已暂停操作。`, `Freshness check failed: ${freshnessError}. Actions are paused to avoid mistakes.`)}</span>
          <button type="button" className="ov-btn is-sm" onClick={() => setFreshnessEpoch(value => value + 1)}>{s('重试', 'Retry')}</button>
        </div>
      )
    }
    return null
  }

  function renderExecutionStatus() {
    if (runningExecution === null) return null
    const label = runningExecution.action === 'compile-memory' ? s('官方整理', 'official consolidation') : actionLabel(runningExecution.action, zh)
    const elapsed = elapsedLabel(runningExecution.startedAt ?? runningExecution.approvedAt)
    return (
      <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="ov-spinner" />
        <span className="ov-hint">{s(`正在执行${label}${elapsed ? `（已用时 ${elapsed}）` : ''}… 完成前不能批准其它提案。`, `Running ${label}${elapsed ? ` (${elapsed} elapsed)` : ''}… other proposals cannot be approved until it finishes.`)}</span>
      </div>
    )
  }

  function renderPending() {
    const pageSize = 30
    const pageCount = Math.max(1, Math.ceil(filteredFindings.length / pageSize))
    const pageIndex = Math.min(findingPage, pageCount - 1)
    const visibleFindings = filteredFindings.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
    const selectableFindings = filteredFindings.filter((finding: any) => !staleFindingIds.has(finding.id) && finding.status === 'open' && finding.proposedAction && finding.proposedAction !== 'none' && finding.type !== 'official-health')
    const allSelected = selectableFindings.length > 0 && selectableFindings.every((finding: any) => checked.has(finding.id))
    const groups = useMemoGroups(filteredFindings)
    const nodes: any[] = []
    const shownProposalIds = new Set<string>()
    let lastSeverity = ''
    visibleFindings.forEach((finding, visibleIndex) => {
      if (finding.severity !== lastSeverity) {
        lastSeverity = finding.severity
        const groupCount = filteredFindings.filter(item => item.severity === finding.severity).length
        nodes.push(<div key={`group-${finding.severity}`} style={{ marginTop: 12, marginBottom: 4, fontSize: 12, fontWeight: 650, color: 'var(--dsw-alias-label-secondary)' }}>{severityLabel(finding.severity, zh)} · {groupCount}</div>)
      }
      const proposal = proposalByFinding.get(finding.id)
      const showProposal = !proposal || !shownProposalIds.has(proposal.id)
      if (proposal) shownProposalIds.add(proposal.id)
      nodes.push(renderFindingCard(finding, pageIndex * pageSize + visibleIndex, showProposal))
    })
    return (
      <div className="ov-section">
        {renderFreshnessStatus()}
        {renderExecutionStatus()}
        <div className="ov-hint" style={{ marginBottom: 8 }}>{s('默认只读：点「采纳」只是把建议列进待批准，点「批准」才会真正改动。只改本地的维护不写回 OpenViking；写入 OpenViking 的改动需要你确认；删除、改写核心记忆等高风险改动逐条确认。', 'Read-only by default: Adopt only lines a suggestion up for approval; Approve is what actually changes anything. Local-only actions never write to OpenViking; anything written there needs your confirmation; high-risk changes (deletes, core-memory rewrites) need per-item confirmation.')}</div>
        <div className="ov-row" style={{ marginBottom: 10 }}>
          <span className="ov-bar-spacer" />
          <Dropdown options={typeOptions} value={filterType} onChange={setFilterType} width={150} />
          {['', 'high', 'warn', 'info'].map(level => (
            <button type="button" key={level || 'all'} className={`ov-btn is-sm${filterSeverity === level ? ' is-active' : ''}`} onClick={() => setFilterSeverity(level)}>{level ? severityLabel(level, zh) : s('全部', 'All')}</button>
          ))}
          <button type="button" className="ov-btn is-sm" disabled={freshnessBlocked || selectableFindings.length === 0 || busy === 'batch'} title={s('选择当前筛选下的全部可采纳发现（跨页）', 'Select every adoptable finding matching the current filters (all pages)')} onClick={() => setChecked(allSelected ? new Set() : new Set(selectableFindings.map((finding: any) => finding.id)))}>
            {allSelected ? s('取消全选', 'Clear all') : s(`全选 (${selectableFindings.length})`, `Select all (${selectableFindings.length})`)}
          </button>
        </div>
        {checked.size > 0 ? (
          <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span>{s(`已选 ${checked.size} 条`, `${checked.size} selected`)}</span>
            <button type="button" className="ov-btn is-primary is-sm" disabled={freshnessBlocked || busy === 'batch'} onClick={() => void batchAccept()}>{s('采纳所选（生成提案）', 'Adopt selected (create proposals)')}</button>
            <button type="button" className="ov-btn is-sm" onClick={() => setChecked(new Set())}>{s('清除选择', 'Clear')}</button>
          </div>
        ) : null}
        {orphanProposals.length > 0 ? (
          <div className="ov-panel ov-panel-pad" style={{ marginBottom: 12 }}>
            <h3 className="ov-panel-title">{s('其他提案（归档恢复等）', 'Other proposals (restore, etc.)')}</h3>
            <div className="ov-stack">{orphanProposals.map(proposal => <div key={proposal.id}>{renderProposal(proposal)}</div>)}</div>
          </div>
        ) : null}
        {groups.length > 0 ? (
          <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10 }}>
            <h3 className="ov-panel-title">{s('同类问题汇总', 'Similar problems')}</h3>
            <div className="ov-stack" style={{ marginTop: 8 }}>
              {groups.map((group: any) => {
                const openActionable = group.items.filter((finding: any) => !staleFindingIds.has(finding.id) && finding.status === 'open' && finding.proposedAction && finding.proposedAction !== 'none' && finding.type !== 'official-health')
                const proposedById = new Map<string, any>()
                for (const finding of group.items) {
                  const proposal = proposalByFinding.get(finding.id)
                  if (proposal && proposal.status === 'proposed') proposedById.set(proposal.id, proposal)
                }
                const proposed = [...proposedById.values()].filter((proposal: any) => !staleProposalIds.has(proposal.id))
                const batchable = proposed.filter((proposal: any) => proposal.risk !== 'L2')
                const l2 = proposed.filter((proposal: any) => proposal.risk === 'L2')
                const covered = new Set<string>()
                for (const proposal of batchable) for (const findingId of proposalFindingIds(proposal)) covered.add(findingId)
                return (
                  <div className="ov-row" key={group.type}>
                    <Badge>{typeLabel(group.type, zh)}</Badge>
                    <span className="ov-hint">{s(`${group.items.length} 条`, `${group.items.length} items`)}</span>
                    {openActionable.length > 0 ? <button type="button" className="ov-btn is-sm" title={s(`为这 ${openActionable.length} 条同类问题分别生成提案，批准后才会执行`, `Create a proposal for each of these ${openActionable.length} similar findings; nothing runs until approved`)} disabled={freshnessBlocked || busy === `batch-type:${group.type}`} onClick={() => void batchAcceptType(group.type)}>{s(`全部采纳（${openActionable.length} 条）`, `Adopt all (${openActionable.length})`)}</button> : null}
                    {batchable.length > 0 ? <button type="button" className="ov-btn is-sm is-primary" title={executionRunning ? s('有处理正在执行，完成后再批准', 'Something is still running — approve after it finishes') : s(`批准并执行这 ${batchable.length} 个提案，覆盖 ${covered.size} 条（不含高风险项）`, `Approve and run these ${batchable.length} proposals (${covered.size} findings, high-risk ones excluded)`)} disabled={freshnessBlocked || executionRunning || busy === 'batch-approve'} onClick={() => void batchApproveProposals(batchable)}>{s(`全部批准并执行（${batchable.length} 个提案，${covered.size} 条）`, `Approve & run all (${batchable.length} proposals, ${covered.size} findings)`)}</button> : null}
                    {executionRunning && batchable.length > 0 ? <span className="ov-hint">{s('完成后再批准', 'approve after it finishes')}</span> : null}
                    {l2.length > 0 ? <span className="ov-warn-line">{s(`其中 ${l2.length} 条风险较高，需逐条确认`, `${l2.length} high-risk item(s) need individual confirmation`)}</span> : null}
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
        {filteredFindings.length === 0 ? (
          <div className="ov-panel ov-empty">
            <strong>{s('没有待处理的发现', 'No pending findings')}</strong>
            {latestRun ? s('当前筛选下没有发现；可到「总览」查看上次报告。', 'Nothing matches this filter; see Overview for the last report.') : s('点击上方「立即体检」跑一次只读审计。', 'Click “Run check” above to start a read-only audit.')}
          </div>
        ) : (
          <>
            <div className="ov-list">{nodes}</div>
            {pageCount > 1 ? (
              <div className="ov-pager">
                <span className="ov-hint">{pageIndex * pageSize + 1}–{Math.min(filteredFindings.length, (pageIndex + 1) * pageSize)} / {filteredFindings.length}</span>
                <span className="ov-row">
                  <button type="button" className="ov-btn is-sm" disabled={pageIndex <= 0} onClick={() => setFindingPage(Math.max(0, pageIndex - 1))}>{s('上一页', 'Previous')}</button>
                  <button type="button" className="ov-btn is-sm" disabled={pageIndex >= pageCount - 1} onClick={() => setFindingPage(Math.min(pageCount - 1, pageIndex + 1))}>{s('下一页', 'Next')}</button>
                </span>
              </div>
            ) : null}
          </>
        )}
      </div>
    )
  }

  function renderStale() {
    const rank: any = { high: 0, warn: 1, info: 2 }
    const staleItems = findings
      .filter((finding: any) => finding.status === 'stale')
      .sort((a: any, b: any) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || (b.confidence ?? 0) - (a.confidence ?? 0))
    return (
      <div className="ov-section">
        {renderFreshnessStatus()}
        <div className="ov-panel ov-panel-pad" style={{ marginBottom: 10 }}>
          <h3 className="ov-panel-title">{s('已失效的体检结果', 'Outdated results')}</h3>
          <p className="ov-hint" style={{ marginTop: 4 }}>{s('系统自动判定：体检之后这些条目自身引用的记忆被改过、删掉或读不到，它们已经移出待处理，不需要也不能手动驳回。重新体检后会按最新内容重新判断。', 'Detected automatically: memories referenced by these findings changed, disappeared or became unreadable after the check, so they were moved out of Pending. No manual rejection is needed. A new check re-evaluates them against the latest content.')}</p>
        </div>
        {staleItems.length === 0 ? (
          <div className="ov-panel ov-empty">
            <strong>{s('没有已失效的体检结果', 'No outdated results')}</strong>
            {s('进入本页时会自动核对；如果核对失败会在这里提示。', 'Opening this tab re-checks automatically; failures are shown above.')}
          </div>
        ) : (
          <div className="ov-list">{staleItems.map((finding: any, index: number) => renderFindingCard(finding, index, false))}</div>
        )}
      </div>
    )
  }

  function renderOverview() {
    if (!latestRun) return <div className="ov-panel ov-empty ov-section"><strong>{s('还没有体检报告', 'No check report yet')}</strong>{s('点击「立即体检」，Host 只读采集快照、官方统计与规则检查。', 'Click “Run check”: the Host only reads snapshots, official stats and runs rules.')}</div>
    const report = latestRun.report
    const official = report?.officialStats ?? null
    const plugin = report?.pluginEstimate ?? null
    const health = report?.health ?? {}
    const stats = official?.summary ?? official ?? {}
    const staleness = stats?.staleness ?? {}
    const hotness = stats?.hotness ?? {}
    const byCategory = stats?.byCategory ?? {}
    return (
      <div className="ov-section ov-stack">
        <div className="ov-grid-4">
          <div className="ov-kpi"><div className="ov-kpi-label">{s('待处理', 'Pending')}</div><div className="ov-kpi-value">{openFindings.length}</div><div className="ov-kpi-sub">{s('上次体检', 'Last check')} {fmtTime(latestRun.finishedAt ?? latestRun.createdAt)}</div></div>
          <div className="ov-kpi"><div className="ov-kpi-label">{s('已应用变更', 'Applied changes')}</div><div className="ov-kpi-value">{changes.filter(change => change.result === 'applied' && change.kind !== 'rollback').length}</div><div className="ov-kpi-sub">{s('可回滚入口在变更记录', 'Rollback entries in Change log')}</div></div>
          <div className="ov-kpi"><div className="ov-kpi-label">{s('覆盖率', 'Coverage')}</div><div className="ov-kpi-value">{report?.coverage?.ratio === null || report?.coverage?.ratio === undefined ? '—' : `${Math.round(report.coverage.ratio * 100)}%`}</div><div className="ov-kpi-sub">{s('可读', 'Readable')} {report?.coverage?.readable ?? 0} / {report?.coverage?.total ?? 0}</div></div>
          <div className="ov-kpi"><div className="ov-kpi-label">{s('官方记忆总数', 'Official total memories')}</div><div className="ov-kpi-value">{official?.status === 'available' ? (stats.totalMemories ?? '—') : '—'}</div><div className="ov-kpi-sub">{official?.status === 'available' ? `${s('官方', 'official')} · ${fmtTime(official.at)}` : (official?.detail ?? s('该连接不支持官方统计', 'Official stats unavailable on this connection'))}</div></div>
        </div>
        <div className="ov-grid-2">
          <div className="ov-panel ov-panel-pad">
            <h3 className="ov-panel-title">{s('① 索引与官方可用性', '1 · Index & official availability')}</h3>
            <p className="ov-hint">{s('官方统计与观测只读展示，不重算官方口径。', 'Official stats/observers are shown as-is; no re-implementation of official metrics.')}</p>
            {official?.status === 'available' ? (
              <div className="ov-stack" style={{ marginTop: 8 }}>
                <div className="ov-row"><Badge tone="ok">{s('官方 · ', 'official · ')}{fmtTime(official.at)}</Badge><span>{s('总数', 'total')} {stats.totalMemories ?? '—'}</span></div>
                <div className="ov-muted" style={{ fontSize: 12 }}>hotness: {JSON.stringify(hotness)}</div>
                <div className="ov-muted" style={{ fontSize: 12 }}>staleness: {JSON.stringify(staleness)}</div>
                <div className="ov-muted" style={{ fontSize: 12 }}>by_category: {JSON.stringify(byCategory)}</div>
              </div>
            ) : <div className="ov-warn-line" style={{ marginTop: 8 }}>{official?.detail ?? s('该连接不支持官方统计；下方插件估算已另行标注。', 'Official stats unavailable; plugin estimates are labelled separately.')}</div>}
            <div className="ov-hint" style={{ marginTop: 8 }}>{s('观测组件', 'Observers')}: {connection?.probe?.observer?.ok ? (connection.probe.observer.healthy ? s('系统健康', 'healthy') : s('系统异常', 'unhealthy')) : s('不可用', 'unavailable')} · {s('版本', 'version')} {connection?.probe?.version ?? '—'}</div>
          </div>
          <div className="ov-panel ov-panel-pad">
            <h3 className="ov-panel-title">{s('② 内容一致度', '2 · Content consistency')}</h3>
            <p className="ov-hint">{s('插件估算：冲突/取代/损坏/复活候选与读取失败。', 'Plugin estimate: conflicts, superseded, broken, resurrection candidates and read failures.')}</p>
            <div className="ov-kpi-value">{health.consistency?.findings ?? 0}</div>
            <div className="ov-muted" style={{ fontSize: 12 }}>{s('读取失败', 'Read failures')} {health.consistency?.readErrors ?? 0} · {s('占位摘要', 'Placeholders')} {health.consistency?.placeholder ?? 0}</div>
          </div>
          <div className="ov-panel ov-panel-pad">
            <h3 className="ov-panel-title">{s('③ 冗余卫生', '3 · Redundancy hygiene')}</h3>
            <p className="ov-hint">{s('插件只发现重复候选；合并/拆分只交给官方 compile memory。', 'Plugin only finds duplicate candidates; merging belongs to official compile memory.')}</p>
            <div className="ov-kpi-value">{health.redundancy?.findings ?? 0}</div>
            <div className="ov-muted" style={{ fontSize: 12 }}>{s('完全重复组', 'Exact groups')} {health.redundancy?.exactGroups ?? 0} · {s('近似对', 'Near pairs')} {health.redundancy?.nearPairs ?? 0}</div>
          </div>
          <div className="ov-panel ov-panel-pad">
            <h3 className="ov-panel-title">{s('④ 召回健康', '4 · Recall health')}</h3>
            <p className="ov-hint">{s('Golden 查询回归；未配置时明确跳过，不伪造分数。', 'Golden-query regression; skipped explicitly when no golden set exists.')}</p>
            {health.recall?.skipped === true || !health.recall ? <div className="ov-muted" style={{ marginTop: 8 }}>{health.recall?.reason ?? s('未运行召回回归', 'Recall regression not run')}</div> : (
              <div className="ov-row" style={{ marginTop: 8 }}><div><div className="ov-kpi-value">{health.recall.hitAtK ?? '—'}</div><div className="ov-hint">hit@k</div></div><div><div className="ov-kpi-value">{health.recall.mrr ?? '—'}</div><div className="ov-hint">MRR</div></div><div className="ov-hint">{s('已评估', 'evaluated')} {health.recall.evaluated ?? 0}</div></div>
            )}
          </div>
        </div>
        <div className="ov-panel ov-panel-pad">
          <h3 className="ov-panel-title">{s('插件估算（非官方口径）', 'Plugin estimates (not official metrics)')}</h3>
          <div className="ov-row" style={{ marginTop: 8 }}>
            <Badge>{s('插件估算', 'plugin estimate')}</Badge>
            <span>{s('快照条目', 'Snapshot items')} {plugin?.items ?? 0}</span>
            <span>{s('token 估算', 'token estimate')} {report?.counts?.tokens ?? 0}</span>
            <span>{s('声称', 'claims')} {report?.counts?.claims ?? 0}</span>
            <span>{s('档位', 'tiers')} {JSON.stringify(plugin?.tierCounts ?? {})}</span>
          </div>
          <div className="ov-muted" style={{ fontSize: 12, marginTop: 6 }}>{s('类型分布', 'Types')}: {JSON.stringify(plugin?.typeCounts ?? {})}</div>
          {report?.llm ? <div className="ov-muted" style={{ fontSize: 12, marginTop: 6 }}>LLM: calls {report.llm.calls} · tokens {report.llm.tokens?.total ?? 0}{report.llm.maxTokens > 0 ? ` / ${report.llm.maxTokens}` : ''}{report.llm.tokenBudgetExceeded || report.llm.budgetExceeded ? ` · ${s('预算/次数触顶，部分结果', 'budget hit, partial results')}` : ''}</div> : null}
          <div className="ov-muted" style={{ fontSize: 12, marginTop: 6 }}>
            {s('Embedding 候选', 'Embedding candidates')}: {report?.embedding?.skipped === false
              ? `${report.embedding.model} · ${s('条目', 'items')} ${report.embedding.items} · ${s('缓存复用', 'cached')} ${report.embedding.cached} · ${s('新算', 'embedded')} ${report.embedding.embedded} · ${s('候选对', 'pairs')} ${report.embedding.pairs}`
              : (report?.embedding?.reason ?? report?.embedding?.error ?? s('未启用', 'disabled'))}
          </div>
          <div className="ov-hint" style={{ marginTop: 6 }}>{plugin?.note}</div>
        </div>
        <div className="ov-panel ov-panel-pad">
          <h3 className="ov-panel-title">{s('快照历史与跨轮对比', 'Snapshot history & compare')}</h3>
          <p className="ov-hint">{s(`模式 ${report?.mode ?? latestRun.mode ?? '—'} · 本轮回读 ${report?.incremental ? report.incremental.read : '—'} / 复用 ${report?.incremental ? report.incremental.reused : '—'}；保留最近 ${state.settings?.snapshotRetentionCount ?? '—'} 份 / ${state.settings?.snapshotRetentionDays ?? '—'} 天。`, `Mode ${report?.mode ?? latestRun.mode ?? '—'} · read ${report?.incremental ? report.incremental.read : '—'} / reused ${report?.incremental ? report.incremental.reused : '—'}; keep last ${state.settings?.snapshotRetentionCount ?? '—'} / ${state.settings?.snapshotRetentionDays ?? '—'} days.`)}</p>
          {(state?.snapshots ?? []).length === 0 ? <div className="ov-hint">{s('还没有留存快照', 'No retained snapshots yet')}</div> : (
            <div className="ov-table-wrap" style={{ marginTop: 8 }}>
              <table className="ov-table">
                <thead><tr><th>{s('时间', 'Time')}</th><th>{s('模式', 'Mode')}</th><th>{s('条目', 'Items')}</th><th>{s('diff', 'Diff')}</th><th /></tr></thead>
                <tbody>
                  {(state.snapshots ?? []).map((snapshot: any, index: number, list: any[]) => (
                    <tr key={snapshot.id}>
                      <td>{fmtTime(snapshot.createdAt)}</td>
                      <td>{snapshot.mode ?? '—'}</td>
                      <td>{snapshot.count ?? 0}</td>
                      <td className="ov-muted">+{snapshot.diff?.added?.length ?? 0} ~{snapshot.diff?.modified?.length ?? 0} −{snapshot.diff?.removed?.length ?? 0}</td>
                      <td>{list[index + 1] ? <button type="button" className="ov-btn is-sm" onClick={() => void compareSnapshotsApi(list[index + 1].id, snapshot.id)}>{s('与上一轮对比', 'Compare with previous')}</button> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {snapshotCompare ? (
            <div style={{ marginTop: 8 }}>
              <div className="ov-row"><Badge tone="info">+{snapshotCompare.counts?.added ?? 0} ~{snapshotCompare.counts?.modified ?? 0} −{snapshotCompare.counts?.removed ?? 0}</Badge><span className="ov-hint">{fmtTime(snapshotCompare.from?.createdAt)} → {fmtTime(snapshotCompare.to?.createdAt)}</span><button type="button" className="ov-btn is-ghost is-sm" onClick={() => setSnapshotCompare(null)}>{s('关闭', 'Close')}</button></div>
              <pre className="ov-pre" style={{ maxHeight: 160 }}>{JSON.stringify({ added: snapshotCompare.added, removed: snapshotCompare.removed, modified: snapshotCompare.modified?.map((item: any) => ({ uri: item.uri, fromHash: item.fromHash?.slice(0, 12), toHash: item.toHash?.slice(0, 12) })) }, null, 2)}</pre>
            </div>
          ) : null}
        </div>
        <div className="ov-panel ov-panel-pad">
          <h3 className="ov-panel-title">{s('最近体检', 'Recent checks')}</h3>
          <div className="ov-table-wrap" style={{ marginTop: 8 }}>
            <table className="ov-table">
              <thead><tr><th>{s('时间', 'Time')}</th><th>{s('触发', 'Trigger')}</th><th>{s('状态', 'Status')}</th><th>{s('结果', 'Result')}</th></tr></thead>
              <tbody>
                {(state?.runs ?? []).slice(0, 10).map((run: any) => (
                  <tr key={run.id}>
                    <td>{fmtTime(run.createdAt)}</td><td>{run.trigger}</td>
                    <td><Badge tone={run.status === 'done' ? 'ok' : run.status === 'failed' ? 'high' : run.status === 'running' ? 'warn' : ''}>{runStatusLabel(run.status, zh)}</Badge></td>
                    <td>{run.report ? `${run.mode ? `${run.mode} · ` : ''}${s('发现', 'findings')} ${run.report.counts?.findings ?? 0} · ${s('待处理', 'pending')} ${run.report.counts?.pending ?? 0}` : (run.error ?? '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }

  function renderLibrary() {
    const page = state?.items ?? { total: 0, offset: 0, limit: 100, items: [] }
    return (
      <div className="ov-section">
        <div className="ov-row" style={{ marginBottom: 10 }}>
          <Dropdown options={libraryTypeOptions} value={library.type} onChange={value => setLibrary(prev => ({ ...prev, type: value, offset: 0 }))} width={150} />
          <Dropdown options={tierOptions} value={library.tier} onChange={value => setLibrary(prev => ({ ...prev, tier: value, offset: 0 }))} width={140} />
          <input className="ov-input" style={{ maxWidth: 280 }} placeholder={s('搜索标题、URI 或正文…', 'Search title, URI or body…')} value={library.q} onChange={event => setLibrary(prev => ({ ...prev, q: event.target.value }))} onKeyDown={event => { if (event.key === 'Enter') void refresh(true) }} />
          <input className="ov-input" style={{ maxWidth: 160 }} placeholder={s('标签筛选', 'Tag filter')} value={library.tag} onChange={event => setLibrary(prev => ({ ...prev, tag: event.target.value, offset: 0 }))} />
          <button type="button" className="ov-btn is-sm" onClick={() => setLibrary(prev => ({ ...prev, offset: 0 }))}>{s('筛选', 'Filter')}</button>
          <span className="ov-bar-spacer" /><span className="ov-hint">{s('共', 'total')} {page.total}</span>
        </div>
        {page.items.length === 0 ? <div className="ov-panel ov-empty"><strong>{s('快照里没有匹配的记忆', 'No matching memories in the snapshot')}</strong>{s('先跑一次体检采集只读快照。', 'Run a check first to collect a read-only snapshot.')}</div> : (
          <div className="ov-table-wrap">
            <table className="ov-table">
              <thead><tr><th>{s('标题 / URI', 'Title / URI')}</th><th>{s('类型', 'Type')}</th><th>{s('建议档位', 'Tier')}</th><th>token</th><th>{s('大小/时间', 'Size / time')}</th><th /></tr></thead>
              <tbody>
                {page.items.map((item: any) => (
                  <tr key={item.uri}>
                    <td><div style={{ fontWeight: 600 }}>{item.title}</div><div className="ov-mono ov-muted">{item.uri}</div>{item.readError ? <div className="ov-error-line">{item.readError}</div> : null}</td>
                    <td>{item.type}</td>
                    <td>
                      {item.value ? <span className={`ov-tier ${item.value.tier}`}><Badge tone={item.value.tier === 'hot' ? 'high' : item.value.tier === 'warm' ? 'ok' : ''}>{item.value.tier} · {item.value.score}</Badge></span> : <span className="ov-muted">—</span>}
                      {item.value?.grace && item.value.grace.ready !== true ? <div className="ov-hint">{s('候选观察中', 'candidate observing')} {item.value.grace.observedDays}/{item.value.grace.graceDays} {s('天', 'd')}</div> : null}
                    </td>
                    <td>{item.tokens}</td>
                    <td className="ov-muted">{item.size} B<div>{fmtTime(item.mtime)}</div></td>
                    <td>
                      <div className="ov-row">
                        <button type="button" className="ov-btn is-sm" onClick={() => void openOriginal(item.uri)}>{s('看原文', 'View')}</button>
                        <button type="button" className="ov-btn is-sm is-danger" disabled={busy === 'delete-proposal'} onClick={() => void createDeleteProposal(item.uri)}>{s('删除提案', 'Delete proposal')}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="ov-pager">
          <span className="ov-hint">{page.total === 0 ? '' : `${page.offset + 1}–${Math.min(page.total, page.offset + page.items.length)} / ${page.total}`}</span>
          <span className="ov-row">
            <button type="button" className="ov-btn is-sm" disabled={page.offset <= 0} onClick={() => setLibrary(prev => ({ ...prev, offset: Math.max(0, prev.offset - 100) }))}>{s('上一页', 'Previous')}</button>
            <button type="button" className="ov-btn is-sm" disabled={page.offset + page.items.length >= page.total} onClick={() => setLibrary(prev => ({ ...prev, offset: prev.offset + 100 }))}>{s('下一页', 'Next')}</button>
          </span>
        </div>
      </div>
    )
  }

  function renderArchived() {
    return (
      <div className="ov-section">
        <p className="ov-hint" style={{ marginBottom: 10 }}>{s('归档副本与墓碑保存在本机 Host 侧；恢复会生成提案，经批准后通过官方写接口恢复。', 'Archive copies and tombstones live on the Host side; restoring creates a proposal and uses the official write API after approval.')}</p>
        {tombstones.length === 0 ? <div className="ov-panel ov-empty"><strong>{s('还没有归档条目', 'No archived items')}</strong>{s('批准执行归档/本地归档提案后会出现在这里。', 'Archived items appear here after a proposal is approved and applied.')}</div> : (
          <div className="ov-stack">
            {tombstones.map((tombstone: any) => {
              const restoreProposal = proposals.filter(proposal => proposal.action === 'restore-archive' && (proposal.tombstoneId === tombstone.id || (!proposal.tombstoneId && proposal.targetUri === tombstone.uri))).slice(-1)[0]
              return (
                <div className="ov-panel ov-panel-pad" key={tombstone.id}>
                  <div className="ov-row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <div className="ov-row"><strong>{tombstone.title}</strong>{tombstone.localOnly ? <Badge tone="info">L0 · local only</Badge> : null}{tombstone.restoredAt ? <Badge tone="ok">{s('已恢复', 'restored')} {fmtTime(tombstone.restoredAt)}</Badge> : null}</div>
                      <div className="ov-mono ov-muted">{tombstone.uri}</div>
                      <div className="ov-hint">{tombstone.reason} · {fmtTime(tombstone.archivedAt)} · hash {String(tombstone.rawHash ?? '').slice(0, 16)}…</div>
                    </div>
                    <div className="ov-row">
                      {!tombstone.restoredAt && !restoreProposal ? <button type="button" className="ov-btn is-sm" disabled={busy === `restore:${tombstone.id}`} onClick={() => void restoreTombstone(tombstone)}>{s('恢复（生成提案）', 'Restore (proposal)')}</button> : null}
                      {tombstone.uri ? <button type="button" className="ov-btn is-sm" onClick={() => void openOriginal(tombstone.uri)}>{s('看归档原文', 'View original')}</button> : null}
                    </div>
                  </div>
                  {restoreProposal ? renderProposal(restoreProposal) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  function renderChanges() {
    const snapshotAvailable = connection?.probe?.snapshot?.status === 'available'
    return (
      <div className="ov-section">
        <div className="ov-panel ov-panel-pad" style={{ marginBottom: 12 }}>
          <h3 className="ov-panel-title">{s('从官方快照恢复', 'Restore from official snapshot')}</h3>
          <p className="ov-hint">{s('生成恢复提案；执行前先做当前状态快照/本地备份，批准后通过官方 snapshot/restore 前向提交，可在变更记录回滚。', 'Creates a restore proposal; the Host snapshots/backs up the current state first, restores via official snapshot/restore after approval, and records rollback in Change log.')}</p>
          {snapshotAvailable ? (
            <div className="ov-row" style={{ marginTop: 8 }}>
              <input className="ov-input" style={{ maxWidth: 280 }} value={snapshotDraft.sourceCommit} onChange={event => setSnapshotDraft(prev => ({ ...prev, sourceCommit: event.target.value }))} placeholder={s('source commit id', 'source commit id')} />
              <input className="ov-input" style={{ maxWidth: 420 }} value={snapshotDraft.projectDir} onChange={event => setSnapshotDraft(prev => ({ ...prev, projectDir: event.target.value }))} placeholder="viking://user/<uid>/memories" />
              <button type="button" className="ov-btn is-sm" disabled={busy === 'restore-snapshot-proposal'} onClick={() => void createRestoreSnapshotProposal()}>{s('生成恢复提案', 'Create restore proposal')}</button>
            </div>
          ) : <div className="ov-hint" style={{ marginTop: 6 }}>{connection?.probe?.snapshot?.detail ?? s('当前连接不支持官方快照', 'Official snapshots unavailable on this connection')}</div>}
        </div>
        <p className="ov-hint" style={{ marginBottom: 10 }}>{s('每次执行/回滚都记录 before/after、操作者、官方 task_id、errors 与回滚入口。', 'Every execution/rollback records before/after, operator, official task_id, errors and rollback availability.')}</p>
        {changes.length === 0 ? <div className="ov-panel ov-empty"><strong>{s('还没有变更记录', 'No change log yet')}</strong>{s('任何官方写入都必须先在提案中批准。', 'Any OV write must first be approved as a proposal.')}</div> : (
          <div className="ov-stack">
            {changes.map((change: any) => {
              const expandedChange = expandedChanges.has(change.id)
              return (
                <div className="ov-panel ov-panel-pad" key={change.id}>
                  <div className="ov-row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <div className="ov-finding-meta">
                        <Badge tone={change.result === 'applied' ? 'ok' : change.result === 'failed' ? 'high' : ''}>{change.result === 'applied' ? s('成功', 'applied') : s('失败', 'failed')}</Badge>
                        <Badge>{change.kind === 'rollback' ? s('回滚', 'rollback') : actionLabel(change.kind, zh)}</Badge>
                        <Badge tone={riskClass(change.risk ?? 'L1')}>{change.risk ?? 'L1'}</Badge>
                        <span className="ov-muted" style={{ fontSize: 11 }}>{fmtTime(change.at)} · {change.operator === 'auto-L0' ? s('自动 L0', 'auto L0') : s('用户确认', 'user confirmed')}</span>
                      </div>
                      {change.taskId ? <div className="ov-mono">task_id {change.taskId}</div> : null}
                      {change.rolledBackChangeId ? <div className="ov-hint">rolled back {change.rolledBackChangeId}</div> : null}
                      {change.after?.counts ? <div className="ov-muted">adds {change.after.counts.adds} · updates {change.after.counts.updates} · deletes {change.after.counts.deletes}</div> : null}
                      {Array.isArray(change.errors) && change.errors.length > 0 ? <div className="ov-error-line">{change.errors.join('；').slice(0, 600)}</div> : null}
                    </div>
                    <div className="ov-row">
                      {['applied', 'failed'].includes(change.result) && change.rollbackAvailable === true && change.kind !== 'rollback' && !rolledBackIds.has(change.id) ? (
                        <button type="button" className="ov-btn is-sm is-danger" disabled={busy === `rollback:${change.id}`} onClick={() => void rollbackChange(change.id)}>{s('回滚', 'Roll back')}</button>
                      ) : null}
                      <button type="button" className="ov-btn is-ghost is-sm" onClick={() => setExpandedChanges(prev => { const next = new Set(prev); if (next.has(change.id)) next.delete(change.id); else next.add(change.id); return next })}>{expandedChange ? s('收起', 'Collapse') : s('前后差异', 'Before / after')}</button>
                    </div>
                  </div>
                  {expandedChange ? (
                    <div className="ov-grid-2" style={{ marginTop: 8 }}>
                      <div><div className="ov-evidence-label">before</div><pre className="ov-pre">{JSON.stringify(change.before ?? null, null, 2)}</pre></div>
                      <div><div className="ov-evidence-label">after</div><pre className="ov-pre">{JSON.stringify(change.after ?? null, null, 2)}</pre></div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  function renderSettings() {
    if (!connection || !settingsDraft) return null
    const modelValue = settingsDraft.model && currentModelChoice ? `${currentModelChoice.providerId}\u0000${currentModelChoice.value}` : ''
    const effortValue = settingsDraft.model?.reasoningEffort ?? ''
    const capabilityRows = connection.capabilities ?? []
    return (
      <div className="ov-section ov-stack">
        <div className="ov-panel ov-panel-pad">
          <div className="ov-row" style={{ justifyContent: 'space-between' }}>
            <div><h3 className="ov-panel-title">{s('连接与能力', 'Connection & capabilities')}</h3><p className="ov-hint">{connection.name} · {kindLabel(connection.kind, zh)} · {connection.endpoint} · {connection.authMode}</p></div>
            <div className="ov-row">
              <button type="button" className="ov-btn is-sm" disabled={busy === `probe:${connection.id}`} onClick={() => void probeConnection(connection.id)}>{s('重新探测（只读）', 'Re-probe (read-only)')}</button>
              <button type="button" className="ov-btn is-sm" onClick={() => openWizard(connection)}>{s('编辑连接', 'Edit connection')}</button>
              <button type="button" className="ov-btn is-sm is-danger" onClick={() => void deleteConnection(connection.id)}>{s('删除连接', 'Delete')}</button>
            </div>
          </div>
          <div style={{ marginTop: 10 }}>{renderCapabilities(capabilityRows, connection.probe)}</div>
          {connection.authMode === 'dev' ? <div className="ov-banner" style={{ marginTop: 10, marginBottom: 0 }}>{s('dev/ROOT，无隔离，谨慎写入。默认只读；写操作需要额外确认。', 'dev/ROOT: no isolation — write cautiously. Read-only by default; writes need an extra confirm.')}</div> : null}
          <div className="ov-hint" style={{ marginTop: 8 }}>{s('密钥只保存在 Host 侧 0600 文件或环境变量引用中，不进入 SQLite、前端或日志。', 'Keys live only in a Host-side 0600 file or env reference — never in SQLite, the frontend or logs.')}{connection.authRef ? ` · ${s('凭据引用', 'credential ref')} ${String(connection.authRef).startsWith('store:') ? 'store:••••（Host 侧已保存）' : connection.authRef}` : ''}</div>
        </div>

        <div className="ov-panel ov-panel-pad">
          <h3 className="ov-panel-title">{s('体检设置', 'Check settings')}</h3>
          <p className="ov-hint">{s('自动项默认全关。autoL0 只授权本地归档副本/已复核标记，绝不写 OV。', 'Automations are off by default. autoL0 only authorises local archive copies / reviewed marks — never OV writes.')}</p>
          <div className="ov-form-grid" style={{ marginTop: 12 }}>
            <div className="ov-field">
              <span className="ov-field-label">{s('审计模型（语义冲突判定）', 'Audit model (semantic conflicts)')}</span>
              <Dropdown
                options={modelOptions} value={modelValue} searchable
                onChange={value => { if (!value) { setSettingsDraft({ ...settingsDraft, model: null }); return } const [providerId, rawValue] = value.split('\u0000'); const found = modelChoices.find((model: any) => model.providerId === providerId && model.value === rawValue); if (!found) return; const base = settingsDraft.model && modelEquals(settingsDraft.model, refOfModel(found)) ? settingsDraft.model : refOfModel(found); setSettingsDraft({ ...settingsDraft, model: base }) }}
              />
              <span className="ov-field-hint">{models === null ? s('等待调度台模型目录…', 'Waiting for the board model catalog…') : s('只发送候选片段，不发送全量记忆；调用次数受上限约束。', 'Only candidate snippets are sent, bounded by the call budget.')}</span>
            </div>
            <div className="ov-field">
              <span className="ov-field-label">{s('推理强度', 'Reasoning effort')}</span>
              <Dropdown
                options={effortOptions} value={effortValue}
                onChange={value => { if (!settingsDraft.model) return; const nextModel: any = { provider: settingsDraft.model.provider, model: settingsDraft.model.model }; if (value) nextModel.reasoningEffort = value; setSettingsDraft({ ...settingsDraft, model: nextModel }) }}
              />
              <span className="ov-field-hint">{s('默认推理表示不额外指定 reasoningEffort。', 'Provider default sends no explicit reasoningEffort.')}</span>
            </div>
            {[
              ['eventColdDays', s('事件冷档天数', 'Event cold days')], ['graceDays', s('宽限期（天）', 'Grace days')],
              ['nearDupThreshold', s('近似重复阈值（0.5–0.99）', 'Near-duplicate threshold')], ['conflictConfidence', s('冲突置信阈值（0.5–0.99）', 'Conflict confidence threshold')],
              ['maxLlmCalls', s('单次模型调用上限', 'LLM calls per run')], ['maxPairs', s('单次候选对上限', 'Candidate pairs per run')],
              ['maxItems', s('单次快照条目上限', 'Snapshot items cap')], ['maxFindings', s('单次发现上限', 'Findings cap')],
              ['maxValueFindings', s('低价值建议上限', 'Low-value findings cap')], ['goldenK', s('golden top-k', 'Golden top-k')],
              ['maxTokensPerRun', s('单次 LLM token 预算（0=不限）', 'LLM token budget per run (0=unlimited)')],
              ['maxRetries', s('只读请求最大重试', 'Max retries for read requests')],
              ['maxConcurrentRequests', s('连接最大并发请求', 'Max concurrent requests')],
              ['snapshotRetentionDays', s('快照保留天数', 'Snapshot retention days')],
              ['snapshotRetentionCount', s('快照保留份数', 'Snapshot retention count')],
              ['embeddingThreshold', s('embedding 相似度阈值（0.5–0.99）', 'Embedding similarity threshold (0.5–0.99)')],
              ['embeddingMaxItems', s('embedding 最大条目数', 'Max items embedded')],
            ].map(([key, label]) => (
              <label className="ov-field" key={key}>
                <span className="ov-field-label">{label}</span>
                <input className="ov-input" type="number" step={key === 'nearDupThreshold' || key === 'conflictConfidence' ? '0.01' : '1'} value={settingsDraft[key] ?? ''} onChange={event => setSettingsDraft({ ...settingsDraft, [key]: event.target.value })} />
              </label>
            ))}
          </div>
          <div className="ov-row" style={{ marginTop: 12 }}>
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.autoL0 === true} onChange={event => setSettingsDraft({ ...settingsDraft, autoL0: event.target.checked })} />{s('显式授权 L0 自动：仅本地归档副本（不写 OV）', 'Explicit L0 auto: local archive copies only (no OV writes)')}</label>
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.autoL0MarkReviewed === true} onChange={event => setSettingsDraft({ ...settingsDraft, autoL0MarkReviewed: event.target.checked })} />{s('显式授权 L0 自动：低置信标记已复核（仅本地）', 'Explicit L0 auto: mark low-confidence reviewed (local only)')}</label>
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.scheduleEnabled === true} onChange={event => setSettingsDraft({ ...settingsDraft, scheduleEnabled: event.target.checked })} />{s('启用 Host 内置定时', 'Enable Host scheduler')}</label>
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.dailyEnabled === true} onChange={event => setSettingsDraft({ ...settingsDraft, dailyEnabled: event.target.checked })} />{s('每日增量', 'Daily')}</label>
            <input className="ov-input" style={{ maxWidth: 110 }} type="time" value={settingsDraft.dailyTime ?? '10:00'} onChange={event => setSettingsDraft({ ...settingsDraft, dailyTime: event.target.value })} />
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.weeklyEnabled === true} onChange={event => setSettingsDraft({ ...settingsDraft, weeklyEnabled: event.target.checked })} />{s('每周全量', 'Weekly')}</label>
            <Dropdown options={[[0, '周日'], [1, '周一'], [2, '周二'], [3, '周三'], [4, '周四'], [5, '周五'], [6, '周六']].map(([value, label]) => ({ value: String(value), label: zh ? label : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][Number(value)] }))} value={String(settingsDraft.weeklyDay ?? 1)} onChange={value => setSettingsDraft({ ...settingsDraft, weeklyDay: Number(value) })} width={110} searchable={false} />
            <input className="ov-input" style={{ maxWidth: 110 }} type="time" value={settingsDraft.weeklyTime ?? '10:00'} onChange={event => setSettingsDraft({ ...settingsDraft, weeklyTime: event.target.value })} />
            <label className="ov-check"><input type="checkbox" checked={settingsDraft.monthlyEnabled === true} onChange={event => setSettingsDraft({ ...settingsDraft, monthlyEnabled: event.target.checked })} />{s('每月深度', 'Monthly deep')}</label>
            <Dropdown options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: zh ? `${i + 1} 日` : `${i + 1}` }))} value={String(settingsDraft.monthlyDay ?? 1)} onChange={value => setSettingsDraft({ ...settingsDraft, monthlyDay: Number(value) })} width={100} searchable={false} />
            <input className="ov-input" style={{ maxWidth: 110 }} type="time" value={settingsDraft.monthlyTime ?? '10:00'} onChange={event => setSettingsDraft({ ...settingsDraft, monthlyTime: event.target.value })} />
          </div>
          <label className="ov-field" style={{ marginTop: 12 }}>
            <span className="ov-field-label">{s('官方 compile memory 默认 --args（JSON 对象，可留空）', 'Default --args for official compile memory (JSON object, optional)')}</span>
            <textarea className="ov-textarea" style={{ minHeight: 64 }} value={compileArgsText} onChange={event => setCompileArgsText(event.target.value)} placeholder="{}" />
            <span className="ov-field-hint">{s('默认不传；单次整理可在提案「改一改」里覆盖。仅允许 JSON 对象，≤16KB。', 'Omitted by default; override per proposal in Edit. JSON object only, ≤16KB.')}</span>
          </label>
          <div className="ov-panel" style={{ marginTop: 12, padding: 12 }}>
            <h3 className="ov-panel-title">{s('Embedding 语义候选聚类（可选，默认关闭）', 'Embedding semantic candidates (optional, off by default)')}</h3>
            <p className="ov-hint">{s('仅支持 OpenAI 兼容 /embeddings 接口；只用于召回语义相近候选，不替代官方整理/审批。API key 只存 Host 侧 0600 文件或 env 引用。', 'OpenAI-compatible /embeddings only; used only to recall semantic candidate pairs, never to replace official consolidation/approval. The API key is stored only in the Host-side 0600 file or env reference.')}</p>
            <div className="ov-form-grid" style={{ marginTop: 8 }}>
              <label className="ov-check" style={{ gridColumn: '1 / -1' }}><input type="checkbox" checked={settingsDraft.embeddingEnabled === true} onChange={event => setSettingsDraft({ ...settingsDraft, embeddingEnabled: event.target.checked })} />{s('启用 embedding 聚类', 'Enable embedding clustering')}</label>
              <label className="ov-field"><span className="ov-field-label">{s('Base URL（含 /v1；调用 <base>/embeddings）', 'Base URL (with /v1; calls <base>/embeddings)')}</span><input className="ov-input" value={settingsDraft.embedding?.baseUrl ?? ''} onChange={event => setSettingsDraft({ ...settingsDraft, embedding: { ...(settingsDraft.embedding ?? {}), baseUrl: event.target.value } })} placeholder="https://api.openai.com/v1" /></label>
              <label className="ov-field"><span className="ov-field-label">{s('Embedding 模型名', 'Embedding model')}</span><input className="ov-input" value={settingsDraft.embedding?.model ?? ''} onChange={event => setSettingsDraft({ ...settingsDraft, embedding: { ...(settingsDraft.embedding ?? {}), model: event.target.value } })} placeholder="text-embedding-3-small" /></label>
              <label className="ov-field"><span className="ov-field-label">{s('维度（0=不传 dimensions）', 'Dimensions (0=omit)')}</span><input className="ov-input" type="number" min={0} max={8192} value={settingsDraft.embedding?.dimensions ?? 0} onChange={event => setSettingsDraft({ ...settingsDraft, embedding: { ...(settingsDraft.embedding ?? {}), dimensions: Number(event.target.value) || 0 } })} /></label>
              <label className="ov-field"><span className="ov-field-label">{s('API key（只写 Host 侧，留空不改）', 'API key (Host-only, leave blank to keep)')}</span><input className="ov-input" type="password" autoComplete="new-password" value={embeddingKeyInput} onChange={event => setEmbeddingKeyInput(event.target.value)} placeholder={state?.hasEmbeddingSecret ? s('已保存在 Host 侧', 'Saved on Host side') : s('仅 OpenAI 兼容 embedding key', 'OpenAI-compatible embedding key')} /></label>
              <label className="ov-field"><span className="ov-field-label">{s('或引用环境变量（apiKeyEnv）', 'Or env var (apiKeyEnv)')}</span><input className="ov-input" value={settingsDraft.embedding?.apiKeyEnv ?? ''} onChange={event => setSettingsDraft({ ...settingsDraft, embedding: { ...(settingsDraft.embedding ?? {}), apiKeyEnv: event.target.value } })} placeholder="OPENAI_API_KEY" /></label>
            </div>
            <div className="ov-hint" style={{ marginTop: 6 }}>{state?.hasEmbeddingSecret ? s('Embedding API key：Host 侧已保存（不回显）', 'Embedding API key: saved on Host side (never echoed)') : s('尚未保存 embedding API key', 'No embedding API key saved yet')}</div>
          </div>
          <div className="ov-hint" style={{ marginTop: 8 }}>{s('默认本地 10:00 增量 / 周一 10:00 全量，避开 03:15–03:45 备份窗口；Host 不在线时下次启动补一次增量。', 'Defaults: local 10:00 daily / Monday 10:00 weekly, avoiding the 03:15–03:45 backup window; catch-up daily runs after Host restart.')}</div>
          <div className="ov-hint" style={{ marginTop: 4 }}>{s(`Host 当前时区：${state?.serverTimezone ?? '—'}（UTC${(state?.serverUtcOffsetMinutes ?? 0) >= 0 ? '+' : ''}${Math.round((state?.serverUtcOffsetMinutes ?? 0) / 60 * 10) / 10}）；定时按 Host 本地时间执行。`, `Host timezone: ${state?.serverTimezone ?? '—'} (UTC${(state?.serverUtcOffsetMinutes ?? 0) >= 0 ? '+' : ''}${Math.round((state?.serverUtcOffsetMinutes ?? 0) / 60 * 10) / 10}); schedules run in Host local time.`)}</div>
          <div className="ov-row" style={{ marginTop: 12 }}>
            <button type="button" className="ov-btn is-primary" disabled={busy === 'save-settings'} onClick={() => void saveSettings()}>{s('保存设置', 'Save settings')}</button>
            <span className="ov-hint">rev {state?.settings?.rev ?? 0}</span>
            {connection.authMode === 'dev' ? <span className="ov-warn-line">{s('dev 模式：写操作额外确认', 'dev mode: extra confirmation for writes')}</span> : null}
          </div>
        </div>

        <div className="ov-panel ov-panel-pad">
          <h3 className="ov-panel-title">{s('Golden 查询集与召回回归', 'Golden queries & recall regression')}</h3>
          <p className="ov-hint">{s('初始为空，手动添加；每次体检逐条走官方检索（只作用于本连接作用域），无 golden 时明确跳过。', 'Empty by default and added manually; each run calls official search scoped to this connection, and skips explicitly when empty.')}</p>
          <div className="ov-form-grid" style={{ marginTop: 10 }}>
            <label className="ov-field"><span className="ov-field-label">{s('查询', 'Query')}</span><input className="ov-input" value={goldenDraft.query} onChange={event => setGoldenDraft({ ...goldenDraft, query: event.target.value })} placeholder={s('例如：故障复现方式', 'e.g. how to reproduce a bug')} /></label>
            <label className="ov-field"><span className="ov-field-label">k</span><input className="ov-input" type="number" min={1} max={50} value={goldenDraft.k} onChange={event => setGoldenDraft({ ...goldenDraft, k: Number(event.target.value) })} /></label>
          </div>
          <label className="ov-field" style={{ marginTop: 8 }}><span className="ov-field-label">{s('期望命中的 URI（每行一个）', 'Expected URIs (one per line)')}</span><textarea className="ov-textarea" style={{ minHeight: 70 }} value={goldenDraft.expected} onChange={event => setGoldenDraft({ ...goldenDraft, expected: event.target.value })} placeholder="viking://user/default/memories/..." /></label>
          <div className="ov-row" style={{ marginTop: 8 }}><button type="button" className="ov-btn is-sm" disabled={busy === 'save-golden'} onClick={() => void saveGolden()}>{s('添加 golden 查询', 'Add golden query')}</button></div>
          {(state?.golden ?? []).length > 0 ? (
            <div className="ov-table-wrap" style={{ marginTop: 10 }}>
              <table className="ov-table">
                <thead><tr><th>{s('查询', 'Query')}</th><th>{s('期望 URI', 'Expected URIs')}</th><th>k</th><th /></tr></thead>
                <tbody>
                  {(state.golden ?? []).map((golden: any) => (
                    <tr key={golden.id}><td>{golden.query}</td><td className="ov-mono">{golden.expectedUris.join('\n')}</td><td>{golden.k}</td><td><button type="button" className="ov-btn is-sm is-danger" onClick={() => void deleteGolden(golden.id)}>{s('删除', 'Delete')}</button></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="ov-hint" style={{ marginTop: 8 }}>{s('当前没有 golden 查询，体检的召回阶段会被标注为「已跳过」。', 'No golden queries: the recall stage will be marked skipped.')}</div>}
          {(state?.evalRuns ?? []).length > 0 ? (() => {
            const latest = state.evalRuns[0]
            const previous = state.evalRuns[1]
            const delta = (key: string, label: string) => {
              if (!previous || previous.skipped || latest.skipped) return ''
              const a = Number(latest[key]); const b = Number(previous[key])
              if (!Number.isFinite(a) || !Number.isFinite(b)) return ''
              const diff = Math.round((a - b) * 10000) / 10000
              return ` · Δ ${label} ${diff >= 0 ? '+' : ''}${diff}`
            }
            return (
              <div style={{ marginTop: 8 }}>
                <div className="ov-hint">{s('最近评估', 'Latest eval')}: {latest.skipped ? s('已跳过', 'skipped') : `hit@k ${latest.hitAtK}${delta('hitAtK', 'hit@k')} · MRR ${latest.mrr}${delta('mrr', 'MRR')}`} · {fmtTime(latest.createdAt)}</div>
                {!latest.skipped && Array.isArray(latest.rows) && latest.rows.length > 0 ? (
                  <div className="ov-table-wrap" style={{ marginTop: 6 }}>
                    <table className="ov-table">
                      <thead><tr><th>{s('查询', 'Query')}</th><th>k</th><th>{s('命中', 'Hit')}</th><th>{s('名次 / RR', 'Rank / RR')}</th><th>{s('返回 URI', 'Returned URIs')}</th></tr></thead>
                      <tbody>
                        {latest.rows.map((row: any) => (
                          <tr key={row.id ?? row.query}>
                            <td>{row.query}</td><td>{row.k}</td>
                            <td>{row.skipped ? s('跳过', 'skipped') : row.hit ? <Badge tone="ok">hit</Badge> : <Badge tone="high">miss</Badge>}</td>
                            <td>{row.hit ? `${row.rank} / ${row.rr}` : '—'}</td>
                            <td className="ov-mono">{(row.returned ?? []).slice(0, 3).join('\n') || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            )
          })() : null}
        </div>
      </div>
    )
  }

  // ── main render ─────────────────────────────────────────────────────────
  if (loading && state === null) return <div className="ov-root" data-db="ovmem-root"><div className="ov-shell"><div className="ov-empty"><span className="ov-spinner" /> {s('正在读取 OV 体检数据…', 'Loading OV check…')}</div></div></div>

  return (
    <div className="ov-root" data-db="ovmem-root">
      <div className="ov-shell">
        <header className="ov-hero">
          <div>
            <div className="ov-kicker">OPENVIKING CHECK · OV 记忆治理工作台</div>
            <h2 className="ov-title">{s('OV体检', 'OV Check')}</h2>
            <p className="ov-lede">{s('检查 OpenViking 里的记忆：官方统计、重复与冲突、过期与低价值条目，有问题会给出可批准的处理方案。默认只看不改，点「批准」才会写入。', 'Inspect memories in OpenViking: official stats, duplicates, conflicts, stale or low-value entries. Nothing changes until you approve a proposal.')}</p>
          </div>
          <div className="ov-hero-side">
            {connection ? (
              <span className="ov-chip"><span className={`ov-dot${connection.probe?.healthy ? ' is-ok' : connection.probe ? ' is-bad' : ' is-warn'}`} />{connection.probe?.version ?? s('未探测', 'not probed')}{connection.probe?.identity ? ` · ${connection.probe.identity}` : ''}</span>
            ) : null}
            {state?.connections ? <span className="ov-chip">{s('连接', 'connections')} {state.connections.length}</span> : null}
          </div>
        </header>

        {loadError ? <div className="ov-banner is-bad">{loadError}</div> : null}
        {connection?.warning ? <div className="ov-banner">{connection.warning}</div> : null}
        {connection && connection.probe?.healthy === false ? <div className="ov-banner is-bad">{s('连接离线或探测失败：历史报告只读可见，按钮已按能力禁用。请检查连接并重新探测。', 'Connection offline or probe failed: historical reports remain readable; actions respect capabilities. Check the connection and re-probe.')}</div> : null}

        <div className="ov-bar">
          <span className="ov-bar-label">{s('连接', 'Connection')}</span>
          <Dropdown options={connectionOptions} value={connection?.id ?? ''} onChange={value => { setConnectionId(value); try { window.localStorage.setItem('dsh.dispatch-board.ovmem.connection.v1', value) } catch { /* ignore */ } }} placeholder={s('选择连接…', 'Choose connection…')} width={280} />
          <button type="button" className="ov-btn" onClick={() => openWizard(connection ?? undefined)}>{s('新增连接', 'New connection')}</button>
          <span className="ov-bar-spacer" />
          {connection ? (
            <>
              <button type="button" className="ov-btn" onClick={() => setTab('settings')}>{s('设置', 'Settings')}</button>
              {activeRun ? <button type="button" className="ov-btn is-danger" disabled={busy === 'cancel' || activeRun.status === 'cancelling'} onClick={() => void cancelAudit()}>{activeRun.status === 'cancelling' ? s('正在取消…', 'Cancelling…') : s('停止', 'Stop')}</button> : null}
              <button type="button" className="ov-btn is-primary" disabled={!!activeRun || busy === 'audit'} onClick={() => void startAudit()}>{activeRun ? s('体检进行中…', 'Check running…') : s('立即体检', 'Run check')}</button>
            </>
          ) : null}
        </div>

        {activeRun ? (
          <div className="ov-panel ov-panel-pad ov-section">
            <div className="ov-row"><span className="ov-spinner" /><strong>{s('正在体检', 'Check in progress')}</strong><Badge tone="warn">{runStatusLabel(activeRun.status, zh)}</Badge><span className="ov-hint">{stageLabel(activeRun.currentStage ?? '', zh)} · {fmtTime(activeRun.startedAt)}</span></div>
            {renderRunStages(activeRun)}
          </div>
        ) : null}

        {!connection ? (
          <div className="ov-panel ov-empty ov-section">
            <strong>{s('先建立一个账户级 OpenViking 连接', 'Create an account-scoped OpenViking connection first')}</strong>
            <p className="ov-hint" style={{ margin: '6px auto 12px', maxWidth: '62ch' }}>{s('一个连接 = 一个 OV 部署 + 一个账号身份。密钥只写入 Host 侧安全存储，不回显、不进 SQLite、不进日志。三个预设：线上自建、本地部署、官方服务。', 'One connection = one OV deployment + one account identity. The key is written only to Host-side secure storage and never returned, stored in SQLite or logged. Three presets: self-hosted, local, official.')}</p>
            <button type="button" className="ov-btn is-primary" onClick={() => openWizard()}>{s('新建连接 / 首次向导', 'New connection / setup wizard')}</button>
          </div>
        ) : (
          <>
            <div className="ov-tabs" role="tablist" aria-label={s('OV体检页签', 'OV check tabs')}>
              {[
                ['pending', s('待处理', 'Pending')],
                ['stale', s('已失效', 'Outdated')],
                ['overview', s('总览', 'Overview')],
                ['library', s('记忆库', 'Library')],
                ['archived', s('已归档', 'Archived')],
                ['changes', s('变更记录', 'Change log')],
                ['settings', s('设置', 'Settings')],
              ].map(([key, label]) => (
                <button type="button" key={key} role="tab" aria-selected={tab === key} className={`ov-tab${tab === key ? ' is-active' : ''}`} data-db={`ovmem-tab-${key}`} onClick={() => setTab(key)}>
                  {label}
                  {key === 'pending' && openFindings.length > 0 ? <span className="ov-tab-count">{openFindings.length}</span> : null}
                  {key === 'stale' && findings.filter((finding: any) => finding.status === 'stale').length > 0 ? <span className="ov-tab-count">{findings.filter((finding: any) => finding.status === 'stale').length}</span> : null}
                  {key === 'archived' && tombstones.filter((t: any) => !t.restoredAt).length > 0 ? <span className="ov-tab-count">{tombstones.filter((t: any) => !t.restoredAt).length}</span> : null}
                  {key === 'changes' && changes.length > 0 ? <span className="ov-tab-count">{changes.length}</span> : null}
                </button>
              ))}
            </div>
            {tab === 'pending' ? renderPending() : null}
            {tab === 'stale' ? renderStale() : null}
            {tab === 'overview' ? renderOverview() : null}
            {tab === 'library' ? renderLibrary() : null}
            {tab === 'archived' ? renderArchived() : null}
            {tab === 'changes' ? renderChanges() : null}
            {tab === 'settings' ? renderSettings() : null}
          </>
        )}

        {notice ? (
          <div className="ov-toast" role="status">
            <span>{notice}</span>
            {undoState ? <button type="button" className="ov-btn is-sm" disabled={busy === 'undo'} onClick={() => void undoLast()}>{s('撤销', 'Undo')}</button> : null}
            <button type="button" className="ov-btn is-ghost is-sm" onClick={() => { setNotice(''); setUndoState(null) }}>{s('知道了', 'Dismiss')}</button>
          </div>
        ) : null}
      </div>

      {wizard ? (
        <Modal
          title={wizard.id ? s('编辑连接', 'Edit connection') : s('新建连接 · 首次向导', 'New connection · setup wizard')} wide
          onClose={() => { if (!wizard.saving) setWizard(null) }}
          footer={<>
            <button type="button" className="ov-btn" disabled={wizard.saving} onClick={() => setWizard(null)}>{s('取消', 'Cancel')}</button>
            <button type="button" className="ov-btn" disabled={wizard.saving} onClick={() => void wizardTestOnly()}>{s('测试连接（不保存）', 'Test connection (no save)')}</button>
            <button type="button" className="ov-btn" disabled={wizard.saving} onClick={() => void wizardSaveAndProbe(false)}>{s('仅保存', 'Save only')}</button>
            <button type="button" className="ov-btn is-primary" disabled={wizard.saving} onClick={() => void wizardSaveAndProbe(true)}>{wizard.saving ? s('正在处理…', 'Working…') : s('保存并测试连接（只读）', 'Save & test connection (read-only)')}</button>
          </>}
        >
          <div className="ov-form-grid">
            <label className="ov-field"><span className="ov-field-label">{s('连接名称', 'Connection name')}</span><input className="ov-input" value={wizard.name} onChange={event => setWizard({ ...wizard, name: event.target.value })} placeholder={s('例如：主力线上 default', 'e.g. production default')} /></label>
            <div className="ov-field"><span className="ov-field-label">{s('部署类型', 'Deployment kind')}</span>
              <Dropdown searchable={false} value={wizard.kind} onChange={value => setWizard({ ...wizard, kind: value, authMode: value === 'official' ? 'official' : wizard.authMode, opsMode: value === 'official' ? 'none' : wizard.opsMode })} options={['self_hosted', 'local', 'official'].map(kind => ({ value: kind, label: kindLabel(kind, zh), sub: kind }))} />
            </div>
            <label className="ov-field"><span className="ov-field-label">{s('Endpoint', 'Endpoint')}</span><input className="ov-input" value={wizard.endpoint} onChange={event => setWizard({ ...wizard, endpoint: event.target.value })} placeholder="http://127.0.0.1:1933" /></label>
            <div className="ov-field"><span className="ov-field-label">{s('认证方式', 'Auth mode')}</span>
              <Dropdown searchable={false} value={wizard.authMode} onChange={value => setWizard({ ...wizard, authMode: value })} options={['api_key', 'dev', 'official'].filter(mode => !(wizard.kind === 'official' && mode === 'dev')).map(mode => ({ value: mode, label: mode === 'api_key' ? 'api_key（X-API-Key）' : mode === 'dev' ? 'dev（无认证，仅本地）' : 'official' }))} />
            </div>
            {wizard.authMode !== 'dev' ? (
              <>
                <label className="ov-field"><span className="ov-field-label">API key</span><input className="ov-input" type="password" autoComplete="new-password" value={wizard.apiKey} onChange={event => setWizard({ ...wizard, apiKey: event.target.value })} placeholder={wizard.hasSecret ? s('已保存在 Host 侧（留空表示不修改）', 'Saved on Host side (leave empty to keep)') : s('只写入 Host 侧 0600 文件，不会回显', 'Written only to a Host-side 0600 file; never echoed')} /><span className="ov-field-hint">{s('不要把真实密钥写进仓库、SQLite 或日志。', 'Never put real keys in the repo, SQLite or logs.')}{wizard.authRef ? ` · ${s('当前凭据引用', 'credential ref')} ${String(wizard.authRef).startsWith('store:') ? 'store:••••（Host 侧已保存）' : wizard.authRef}` : ''}</span></label>
                <label className="ov-field"><span className="ov-field-label">env 引用（可选）</span><input className="ov-input" value={wizard.envRef} onChange={event => setWizard({ ...wizard, envRef: event.target.value })} placeholder="env:OPENVIKING_API_KEY" /><span className="ov-field-hint">{s('未填 key 时可引用 Host 环境变量；优先级低于本次填写的 key。', 'When no key is entered, reference a Host env var.')}</span></label>
              </>
            ) : <div className="ov-banner" style={{ marginBottom: 0 }}>{s('dev/ROOT 模式无隔离，默认只读，写入需要额外确认。仅用于本机部署。', 'dev/ROOT has no isolation; read-only by default and writes need extra confirmation. Local deployments only.')}</div>}
            <div className="ov-field"><span className="ov-field-label">{s('官方 CLI 运维通道（可选）', 'Official CLI ops channel (optional)')}</span>
              <Dropdown searchable={false} value={wizard.opsMode} onChange={value => setWizard({ ...wizard, opsMode: value })} options={[{ value: 'none', label: s('关闭（仅只读 / 无官方整理）', 'Off (read-only / no consolidation)') }, { value: 'local_cli', label: s('本机 ov CLI', 'Local ov CLI') }, { value: 'ssh', label: 'SSH' }, { value: 'docker_exec', label: 'Docker exec（本机容器）' }]} />
              <span className="ov-field-hint">{s('官方服务连接永远不能启用本地/SSH 通道；探测只跑 --help / health，不执行整理。', 'Official service connections never enable local/SSH; probes only run --help / health, never consolidation.')}</span>
            </div>
            {wizard.opsMode !== 'none' ? <label className="ov-field"><span className="ov-field-label">ov 命令路径</span><input className="ov-input" value={wizard.ovBin} onChange={event => setWizard({ ...wizard, ovBin: event.target.value })} placeholder="ov" /></label> : null}
            {wizard.opsMode === 'ssh' ? <label className="ov-field"><span className="ov-field-label">SSH 目标</span><input className="ov-input" value={wizard.sshTarget} onChange={event => setWizard({ ...wizard, sshTarget: event.target.value })} placeholder="user@host" /></label> : null}
            {wizard.opsMode === 'docker_exec' ? <label className="ov-field"><span className="ov-field-label">{s('Docker 容器名', 'Docker container')}</span><input className="ov-input" value={wizard.dockerContainer} onChange={event => setWizard({ ...wizard, dockerContainer: event.target.value })} placeholder="openviking" /><span className="ov-field-hint">{s('仅执行 docker exec <容器> ov ...，不经过 shell；容器名须合法。', 'Runs only docker exec <container> ov ... without a shell; container name must be valid.')}</span></label> : null}
            <label className="ov-field" style={{ gridColumn: '1 / -1' }}>
              <span className="ov-field-label">{s('作用域根（可选，每行一个 viking:// URI）', 'Scope roots (optional, one viking:// URI per line)')}</span>
              <textarea className="ov-textarea" style={{ minHeight: 68 }} value={wizard.scopeRootsText ?? ''} onChange={event => setWizard({ ...wizard, scopeRootsText: event.target.value })} placeholder={'viking://user/<uid>/memories\nviking://resources'} />
              <span className="ov-field-hint">{s('留空则探测时自动使用当前身份的用户记忆根；旧资料/知识库可显式加入 resources 等根。作用域始终绑定本连接的部署与账号身份。', 'Leave empty to auto-use this identity’s own memories root; add resources or other roots explicitly for legacy knowledge data. Scope stays bound to this connection’s deployment and account identity.')}</span>
            </label>
          </div>
          {wizard.error ? <div className="ov-error-line" style={{ marginTop: 10 }}>{wizard.error}</div> : null}
          {wizard.result ? (
            <div style={{ marginTop: 14 }}>
              <h4 className="ov-panel-title">{s('探测结果（只读）', 'Probe result (read-only)')}</h4>
              <div className="ov-row" style={{ marginBottom: 8 }}>
                <Badge tone={wizard.result.healthy ? 'ok' : 'high'}>{wizard.result.version ?? '—'} · {wizard.result.authMode ?? '—'}</Badge>
                <span className="ov-hint">{s('身份', 'identity')} {wizard.result.identity ?? '—'} · {s('作用域', 'scope')} {(wizard.result.scopeRoots ?? []).join(', ') || '—'}</span>
              </div>
              {renderCapabilities(wizard.capabilities, wizard.result)}
              {(wizard.result.warnings ?? []).map((warning: string) => <div className="ov-banner" style={{ marginTop: 8, marginBottom: 0 }} key={warning}>{warning}</div>)}
            </div>
          ) : null}
        </Modal>
      ) : null}

      {original ? (
        <Modal title={s('原文查看', 'Original item')} wide onClose={() => setOriginal(null)}>
          <div className="ov-mono" style={{ marginBottom: 8 }}>{original.uri}</div>
          {original.loading ? <div className="ov-hint"><span className="ov-spinner" /> {s('正在读取快照原文…', 'Loading snapshot content…')}</div> : null}
          {original.error ? <div className="ov-error-line">{original.error}</div> : null}
          {original.item ? (
            <>
              <div className="ov-row" style={{ marginBottom: 8 }}>
                <Badge>{original.item.type}</Badge><Badge>{original.item.tokens} token</Badge>
                {original.item.value ? <Badge tone="info">{original.item.value.tier} · {original.item.value.score}</Badge> : null}
                <span className="ov-hint">{fmtTime(original.item.mtime)}</span>
                {original.item.readError ? <Badge tone="high">read error</Badge> : null}
              </div>
              {original.item.readError ? <div className="ov-error-line">{original.item.readError}</div> : null}
              <pre className="ov-pre" style={{ maxHeight: 380 }}>{original.item.raw || original.item.body || '（空）'}</pre>
              {original.item.value?.factors ? <div className="ov-hint" style={{ marginTop: 8 }}>{s('价值分因素（插件估算）', 'Value factors (plugin estimate)')}: {original.item.value.factors.join('；')}</div> : null}
              <div className="ov-evidence-label" style={{ marginTop: 10 }}>snapshot fields</div>
              <pre className="ov-pre">{JSON.stringify(original.item.fields ?? {}, null, 2)}</pre>
            </>
          ) : null}
        </Modal>
      ) : null}

      {proposalEdit ? (
        <Modal
          title={s('改一改 · 提案', 'Edit proposal')} wide onClose={() => setProposalEdit(null)}
          footer={<>
            <button type="button" className="ov-btn" onClick={() => setProposalEdit(null)}>{s('取消', 'Cancel')}</button>
            <button type="button" className="ov-btn is-primary" disabled={busy === 'edit-proposal'} onClick={() => void saveProposalEdit()}>{s('保存修改', 'Save changes')}</button>
          </>}
        >
          <div className="ov-hint" style={{ marginBottom: 8 }}>{actionLabel(proposalEdit.action, zh)} · {proposalEdit.risk} · {proposalEdit.targetUri}</div>
          {proposalEdit.action === 'compile-memory' ? (
            <>
              <label className="ov-field"><span className="ov-field-label">{s('--to 窄范围（单类型目录）', '--to narrow scope')}</span><input className="ov-input ov-mono" value={proposalEdit.scope ?? ''} onChange={event => setProposalEdit({ ...proposalEdit, scope: event.target.value })} /></label>
              <label className="ov-field" style={{ marginTop: 10 }}><span className="ov-field-label">{s('保守 instruction', 'Conservative instruction')}</span><textarea className="ov-textarea" value={proposalEdit.instruction ?? ''} onChange={event => setProposalEdit({ ...proposalEdit, instruction: event.target.value })} /></label>
              <label className="ov-field" style={{ marginTop: 10 }}>
                <span className="ov-field-label">{s('--args（JSON 对象，可留空）', '--args (JSON object, optional)')}</span>
                <textarea className="ov-textarea" style={{ minHeight: 72 }} value={proposalEdit.argsText !== undefined ? proposalEdit.argsText : (proposalEdit.args ? JSON.stringify(proposalEdit.args, null, 2) : '')} onChange={event => setProposalEdit({ ...proposalEdit, argsText: event.target.value })} placeholder="{}" />
              </label>
            </>
          ) : null}
          {proposalEdit.action === 'rewrite-memory' ? (
            <>
              <label className="ov-field"><span className="ov-field-label">{s('写入内容（经官方 content/write，replace/create）', 'New content (via official content/write)')}</span><textarea className="ov-textarea" style={{ minHeight: 260 }} value={proposalEdit.content ?? ''} onChange={event => setProposalEdit({ ...proposalEdit, content: event.target.value })} /></label>
              <label className="ov-field" style={{ marginTop: 10 }}>
                <span className="ov-field-label">{s('canonical 元数据（JSON，写入 MEMORY_FIELDS；可留空）', 'Canonical metadata (JSON merged into MEMORY_FIELDS; optional)')}</span>
                <textarea className="ov-textarea" style={{ minHeight: 90 }} value={proposalEdit.metadataText ?? (proposalEdit.metadata ? JSON.stringify(proposalEdit.metadata, null, 2) : '')} onChange={event => setProposalEdit({ ...proposalEdit, metadataText: event.target.value })} />
                <span className="ov-field-hint">{s('允许字段：status / valid_from / last_verified / source / supersedes / superseded_by / confidence / topic / memory_type', 'Allowed keys: status / valid_from / last_verified / source / supersedes / superseded_by / confidence / topic / memory_type')}</span>
              </label>
            </>
          ) : null}
          {!['compile-memory', 'rewrite-memory'].includes(proposalEdit.action) ? (
            <label className="ov-field"><span className="ov-field-label">{s('摘要 / 说明', 'Summary')}</span><input className="ov-input" value={proposalEdit.summary ?? ''} onChange={event => setProposalEdit({ ...proposalEdit, summary: event.target.value })} /></label>
          ) : null}
          <div className="ov-hint" style={{ marginTop: 8 }}>{s('修改只影响尚未执行的提案；批准后 Host 会重新校验目标 hash、备份、执行并回读校验。', 'Edits apply only while proposed; approval re-checks hashes, backs up, executes and verifies.')}</div>
        </Modal>
      ) : null}

      {confirmL2 ? (
        <Modal
          title={s('L2 · 逐条确认', 'L2 · per-item confirmation')} onClose={() => setConfirmL2(null)}
          footer={<>
            <button type="button" className="ov-btn" onClick={() => setConfirmL2(null)}>{s('取消', 'Cancel')}</button>
            <button type="button" className="ov-btn is-danger" onClick={() => { const proposal = confirmL2; setConfirmL2(null); void approveProposal(proposal, { confirm: true }) }}>{s('我已核对，确认执行', 'I checked — execute')}</button>
          </>}
        >
          <p>{s('这是 L2 操作，必须逐条确认。执行前会重新读取目标 hash 并备份；失败可回滚。', 'This is an L2 action and needs per-item confirmation. The Host re-checks the target hash and backs it up first; rollback is available on failure.')}</p>
          <div className="ov-mono">{confirmL2.targetUri}</div>
          <div className="ov-hint" style={{ marginTop: 8 }}>{confirmL2.summary}</div>
        </Modal>
      ) : null}
    </div>
  )
}
