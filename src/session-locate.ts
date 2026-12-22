/**
 * Reveal the current native Session in DSH's Workspace browser.
 *
 * DSH does not export the browser's local reveal state to plug-ins. Its rendered
 * rows do carry stable markers, though:
 * - the sidebar list is `[data-sidebar-list-area]`;
 * - one Session row is `[data-row-key="session:<id>"]`;
 * - one Workspace group is `[data-row-key="workspace:<id>"]`, with its open
 *   state on `aria-expanded`;
 * - a collapsed sidebar leaves `[data-sidebar-collapsed]` on the app frame.
 *
 * This module opens the sidebar and the Session's collapsed Workspace groups
 * (including Workspace-tree ancestors), reveals hidden batches through the
 * group's "show more" row when needed, then puts the Session row at the top.
 */

/** The fields of a WorkspaceView this module needs. */
export interface SidebarWorkspace {
  readonly workspaceId: string
  readonly path: string
  readonly sessionIds: readonly string[]
}

/** Services and snapshot state the caller supplies for one locate click. */
export interface LocateSessionDeps {
  /** Layout service exposing the native sidebar toggle. */
  readonly layout?: { toggleSidebar?: () => void }
  /** Workspace rows from the public `useWorkspaces` snapshot. */
  readonly workspaces?: readonly SidebarWorkspace[]
}

/** The Workspace browser's key for Sessions outside every registered Workspace. */
const UNGROUPED_GROUP = ''

/** One wait step: short enough to feel immediate, long enough for a React commit. */
const WAIT_STEP_MS = 16

/** How many wait steps one sidebar/group transition is allowed. */
const WAIT_STEPS = 50

/** DSH caps automatic Session watermarks at 50; batch expansion reveals the rest. */
const MAX_SHOW_MORE_CLICKS = 500

function pause(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, WAIT_STEP_MS)
  })
}

/** Normalize a directory spelling exactly as DSH's own Workspace-tree parent lookup does. */
function comparableFolder(path: string): string {
  const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
  return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '')
}

/**
 * The rendered Workspace-group chain for one Session, outermost first.
 *
 * The last entry is the Session's own group. Earlier entries are the registered
 * directory ancestors DSH nests it below in Workspace-tree view. A Session with
 * no registered Workspace belongs to the ungrouped bucket ('').
 * @param workspaces - Workspace rows from the shared Workspace snapshot.
 * @param sessionId - Session whose group chain is wanted.
 * @returns group keys from the outermost ancestor to the Session's own group.
 */
export function workspaceGroupChain(
  workspaces: readonly SidebarWorkspace[],
  sessionId: string,
): string[] {
  const owner = workspaces.find(workspace => workspace.sessionIds.includes(sessionId))
  if (owner === undefined) return [UNGROUPED_GROUP]
  const chain: string[] = []
  const seen = new Set<string>()
  let current: SidebarWorkspace | undefined = owner
  while (current !== undefined && !seen.has(current.workspaceId)) {
    seen.add(current.workspaceId)
    chain.unshift(current.workspaceId)
    const child = comparableFolder(current.path)
    let parent: SidebarWorkspace | undefined
    let parentLength = -1
    for (const candidate of workspaces) {
      if (candidate.workspaceId === current.workspaceId) continue
      const root = comparableFolder(candidate.path)
      if (root.length > parentLength && child !== root && child.startsWith(`${root}/`)) {
        parent = candidate
        parentLength = root.length
      }
    }
    current = parent
  }
  return chain
}

/** Find one marked row inside the native sidebar list, never elsewhere in the page. */
function findSidebarRow(rowKey: string): HTMLElement | null {
  const area = document.querySelector<HTMLElement>('[data-sidebar-list-area]')
  if (area === null) return null
  for (const row of area.querySelectorAll<HTMLElement>('[data-row-key]')) {
    if (row.dataset.rowKey === rowKey) return row
  }
  return null
}

/** Poll briefly for a row that a React commit is about to mount. */
async function waitForSidebarRow(rowKey: string, steps = WAIT_STEPS): Promise<HTMLElement | null> {
  for (let step = 0; ; step += 1) {
    const row = findSidebarRow(rowKey)
    if (row !== null || step >= steps) return row
    await pause()
  }
}

/** Poll briefly until the sidebar has left its collapsed state. */
async function waitForSidebarExpanded(): Promise<boolean> {
  for (let step = 0; ; step += 1) {
    if (document.querySelector('[data-sidebar-collapsed]') === null) return true
    if (step >= WAIT_STEPS) return false
    await pause()
  }
}

/**
 * Open one collapsed Workspace group.
 * @returns true when the group is open afterwards (or was already open).
 */
async function expandWorkspaceGroup(groupKey: string): Promise<boolean> {
  let group = findSidebarRow(groupKey)
  if (group === null) return false
  if (group.getAttribute('aria-expanded') !== 'false') return true
  // The native ProjectRow owns the disclosure toggle on its row click handler.
  group.click()
  for (let step = 0; ; step += 1) {
    group = findSidebarRow(groupKey)
    if (group !== null && group.getAttribute('aria-expanded') === 'true') return true
    if (step >= WAIT_STEPS) return false
    await pause()
  }
}

/**
 * Make the Session's row exist in the sidebar tree, expanding only what is on
 * the path to it: the sidebar, Workspace-tree ancestors and the owning group.
 * @returns the Session row when it can be found afterwards.
 */
async function revealSidebarSession(
  sessionId: string,
  workspaces: readonly SidebarWorkspace[],
): Promise<HTMLElement | null> {
  const sessionKey = `session:${sessionId}`
  const existing = findSidebarRow(sessionKey)
  if (existing !== null) return existing

  const chain = workspaceGroupChain(workspaces, sessionId)
  const groupId = chain[chain.length - 1] ?? UNGROUPED_GROUP
  const groupKey = `workspace:${groupId}`

  // In Workspace-tree view a folded ancestor removes the group row itself.
  // Only the visible ancestors can be opened, so walk from the outside in and
  // stop as soon as the target group mounts. A grouped (non-tree) view has the
  // target group at the root already, so this loop does nothing there.
  if (findSidebarRow(groupKey) === null) {
    for (const ancestorId of chain.slice(0, -1)) {
      const ancestorKey = `workspace:${ancestorId}`
      if (findSidebarRow(ancestorKey) === null) continue
      if (!await expandWorkspaceGroup(ancestorKey)) return null
      if (findSidebarRow(groupKey) !== null) break
    }
  }

  const group = await waitForSidebarRow(groupKey, 8)
  if (group !== null && group.getAttribute('aria-expanded') === 'false') {
    if (!await expandWorkspaceGroup(groupKey)) return null
  }

  let row = await waitForSidebarRow(sessionKey, 8)
  if (row !== null) return row

  // The native browser mounts only a prefix of each group's Sessions. The open
  // Session normally guarantees its own slot; an old Session past the automatic
  // limit uses the group's own "show more" control to reveal further batches.
  const overflowKey = `overflow:${groupId}`
  for (let clicks = 0; row === null && clicks < MAX_SHOW_MORE_CLICKS; clicks += 1) {
    const overflow = findSidebarRow(overflowKey)
    if (overflow === null || overflow.getAttribute('aria-expanded') !== 'false') break
    const before = overflow.textContent
    overflow.click()
    // One click adds a batch; wait for that commit (row mounted, the button
    // counts down, or it turns into the collapse control) before clicking again.
    let changed = false
    for (let step = 0; ; step += 1) {
      row = findSidebarRow(sessionKey)
      if (row !== null) break
      const current = findSidebarRow(overflowKey)
      if (current === null || current.getAttribute('aria-expanded') === 'true' || current.textContent !== before) {
        changed = true
        break
      }
      if (step >= WAIT_STEPS) break
      await pause()
    }
    if (row !== null || !changed) break
  }
  return row
}

/** Whether the user asked the browser to avoid motion. */
function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Put one Session row at the top of DSH's native sidebar list.
 *
 * Sidebar and Workspace expansion are click-driven so the native browser owns
 * its persisted state; only the final scroll is ordered directly. A missing row
 * after all available expansions is a no-op, not an error.
 * @param sessionId - Session whose native sidebar row should be revealed.
 * @param deps - Layout service and Workspace snapshot at click time.
 * @returns whether a mounted row was found and asked to scroll.
 */
export async function locateSessionInSidebar(
  sessionId: string,
  deps: LocateSessionDeps = {},
): Promise<boolean> {
  if (typeof document === 'undefined' || sessionId.length === 0) return false

  // A rail (or closed narrow drawer) reports the frame-level collapsed marker.
  if (document.querySelector('[data-sidebar-collapsed]') !== null) {
    const toggle = deps.layout?.toggleSidebar
    if (typeof toggle !== 'function') return false
    toggle()
    if (!await waitForSidebarExpanded()) return false
  }

  const row = await revealSidebarSession(sessionId, deps.workspaces ?? [])
  if (row === null) return false
  row.scrollIntoView({
    block: 'start',
    inline: 'nearest',
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  })
  return true
}
