/**
 * Pure rules behind the workspace task filter.
 *
 * The workspace cards above the feed are a multi-select filter: the task list
 * shows the union of their unfiled cards. The status tag strip beside the
 * layout tabs is the same filter, grouped by the highest-priority state a
 * workspace currently has. Keeping the ordering and normalization here makes
 * both surfaces agree and lets the rules be tested without a DOM.
 */

/** Five buckets a workspace tag can belong to, in dropdown/block order. */
export type WorkspaceTagStatus = 'needs-input' | 'running' | 'failed' | 'done' | 'stopped'

/** The five task buckets plus the bucket for a workspace with no unfiled task. */
export type WorkspaceTagState = WorkspaceTagStatus | 'idle'

/** Block order in the status dropdown: what needs attention first. */
export const WORKSPACE_TAG_STATUSES: readonly WorkspaceTagStatus[] = [
  'needs-input',
  'running',
  'failed',
  'done',
  'stopped',
]

/** Every tag block, including the quiet block of workspaces with no unfiled task. */
export const WORKSPACE_TAG_STATES: readonly WorkspaceTagState[] = [...WORKSPACE_TAG_STATUSES, 'idle']

/**
 * Priority of one bucket when a workspace holds tasks in several states.
 *
 * Needs input wins, then a failure, then live work, then a finished or
 * cancelled card. Running and queued share the running bucket.
 */
export const WORKSPACE_TAG_PRIORITY: Readonly<Record<WorkspaceTagStatus, number>> = {
  'needs-input': 0,
  failed: 1,
  running: 2,
  done: 3,
  stopped: 4,
}

/**
 * Bucket one card's presented status belongs to.
 * @param status - a card's status (queued is folded into running).
 * @returns the matching tag bucket, or null for an unknown status.
 */
export function workspaceTagBucket(status: string): WorkspaceTagStatus | null {
  switch (status) {
    case 'needs-input': return 'needs-input'
    case 'running':
    case 'queued':
    case 'syncing':
    case 'unknown': return 'running'
    case 'failed': return 'failed'
    case 'done': return 'done'
    case 'stopped': return 'stopped'
    default: return null
  }
}

/**
 * Combine the buckets seen in one workspace; the highest priority survives.
 * @param current - bucket picked so far, or undefined before the first task.
 * @param next - bucket of another task, or null for an unknown status.
 * @returns the winning bucket, or the current value when next is unusable.
 */
export function pickWorkspaceTagStatus(
  current: WorkspaceTagStatus | undefined,
  next: WorkspaceTagStatus | null,
): WorkspaceTagStatus | undefined {
  if (next === null) return current
  if (current === undefined) return next
  return WORKSPACE_TAG_PRIORITY[next] < WORKSPACE_TAG_PRIORITY[current] ? next : current
}

/**
 * Clean a persisted workspace filter: strings only, non-empty, deduplicated.
 * @param value - whatever storage carried for `workspaceFilterIds`.
 * @returns the normalized id list, never undefined.
 */
export function normalizeWorkspaceFilterIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const next: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || item.length === 0 || seen.has(item)) continue
    seen.add(item)
    next.push(item)
  }
  return next
}

/**
 * Add one workspace to a filter union without dropping other selections.
 * @param ids - current filter.
 * @param workspaceId - workspace to include.
 * @returns a new list that always contains the workspace once.
 */
export function addWorkspaceFilterId(ids: readonly string[], workspaceId: string): string[] {
  return ids.includes(workspaceId) ? ids.slice() : [...ids, workspaceId]
}

/**
 * Remove a set of workspaces from a filter (one card or one status block).
 * @param ids - current filter.
 * @param remove - workspaces to drop.
 * @returns a new list without those ids.
 */
export function removeWorkspaceFilterIds(
  ids: readonly string[],
  remove: ReadonlySet<string> | readonly string[],
): string[] {
  const drop = remove instanceof Set ? remove : new Set(remove)
  return ids.filter(id => !drop.has(id))
}

/** The resizable workspace tag region may never get narrower than this. */
export const WORKSPACE_TAG_MIN_WIDTH = 200
/** Persisted safety ceiling; the real cap is the measured spare room in the title bar. */
export const WORKSPACE_TAG_MAX_WIDTH = 1600

/**
 * Clamp a requested tag-row width between the 200px floor, the persistent
 * ceiling and the spare room the title bar can actually donate.
 * @param width - requested width in CSS pixels.
 * @param room - measured usable room; the tag row cannot grow past it.
 * @returns an integer width within every applicable bound.
 */
export function clampWorkspaceTagWidth(width: number, room: number): number {
  const requested = Number.isFinite(width) ? Math.round(width) : WORKSPACE_TAG_MIN_WIDTH
  const upper = Number.isFinite(room)
    ? Math.min(WORKSPACE_TAG_MAX_WIDTH, Math.max(WORKSPACE_TAG_MIN_WIDTH, Math.round(room)))
    : WORKSPACE_TAG_MAX_WIDTH
  return Math.max(WORKSPACE_TAG_MIN_WIDTH, Math.min(upper, requested))
}

/** Signals used to put the workspace tags in their default (automatic) order. */
export interface WorkspaceTagUsage {
  /** Most recent activity in the workspace, as an epoch millisecond, or 0. */
  readonly lastUsedAt: number
  /** How often the workspace was used; non-blank Session count. */
  readonly uses: number
}

/** Half-life of the recency weight. A week later a use counts half as much. */
export const WORKSPACE_TAG_RECENCY_HALF_LIFE_MS = 7 * 86_400_000

/**
 * Automatic workspace-tag heat.
 *
 * Recency is the main signal (an exponential decay with a one-week half-life)
 * and frequency is a logarithmic boost, so a workspace used repeatedly still
 * ranks above a one-off that was touched a day or two later. A workspace with
 * no recorded use scores zero and keeps its original order after the used
 * ones.
 * @param usage - last use and use count of one workspace.
 * @param now - current epoch milliseconds.
 * @returns the sort score; larger comes first.
 */
export function workspaceTagHeat(usage: WorkspaceTagUsage, now: number): number {
  if (!(usage.lastUsedAt > 0)) return 0
  const age = Math.max(0, now - usage.lastUsedAt)
  const recency = Math.pow(0.5, age / WORKSPACE_TAG_RECENCY_HALF_LIFE_MS)
  const frequency = 1 + Math.log2(1 + Math.max(0, usage.uses))
  return recency * frequency
}

/**
 * Order the workspace tags.
 *
 * Without a manual order: by {@link workspaceTagHeat}, then by the most recent
 * use and the use count, then by the caller's original order.
 *
 * With a manual order: that order wins outright. Ids that no longer exist are
 * ignored; workspaces added after the last drag are appended afterwards in
 * the automatic order, so a new workspace is still reachable.
 * @param workspaces - every workspace tag, in the caller's registry order.
 * @param usages - usage signal per workspace.
 * @param now - current epoch milliseconds for the recency decay.
 * @param manualOrder - ids the user dragged into place, if any.
 * @returns a new array in display order.
 */
export function orderWorkspaceTags<T extends { readonly workspaceId: string }>(
  workspaces: readonly T[],
  usages: ReadonlyMap<string, WorkspaceTagUsage>,
  now: number,
  manualOrder?: readonly string[],
): T[] {
  const original = new Map(workspaces.map((workspace, index) => [workspace.workspaceId, index]))
  const usageOf = (id: string): WorkspaceTagUsage => usages.get(id) ?? { lastUsedAt: 0, uses: 0 }
  const auto = [...workspaces].sort((left, right) => {
    const a = usageOf(left.workspaceId)
    const b = usageOf(right.workspaceId)
    return workspaceTagHeat(b, now) - workspaceTagHeat(a, now)
      || b.lastUsedAt - a.lastUsedAt
      || b.uses - a.uses
      || (original.get(left.workspaceId) ?? 0) - (original.get(right.workspaceId) ?? 0)
  })
  if (manualOrder === undefined || manualOrder.length === 0) return auto
  const byId = new Map(workspaces.map(workspace => [workspace.workspaceId, workspace]))
  const ordered: T[] = []
  const placed = new Set<string>()
  for (const id of manualOrder) {
    if (placed.has(id)) continue
    const workspace = byId.get(id)
    if (workspace === undefined) continue
    placed.add(id)
    ordered.push(workspace)
  }
  for (const workspace of auto) {
    if (!placed.has(workspace.workspaceId)) ordered.push(workspace)
  }
  return ordered
}

/**
 * Move one workspace tag next to another, before or after it.
 *
 * Used by the drag sorting in the all-workspaces panel; a no-op returns a
 * copy so the caller can always compare by value.
 * @param ids - current display order.
 * @param moving - id being dragged.
 * @param target - id it landed on.
 * @param after - whether it goes after the target instead of before it.
 * @returns the new order (a copy), unchanged when either id is missing.
 */
export function moveWorkspaceTag(
  ids: readonly string[],
  moving: string,
  target: string,
  after: boolean,
): string[] {
  if (moving === target) return ids.slice()
  const next = ids.slice()
  const from = next.indexOf(moving)
  if (from < 0) return next
  next.splice(from, 1)
  const at = next.indexOf(target)
  if (at < 0) return ids.slice()
  next.splice(after ? at + 1 : at, 0, moving)
  return next
}
