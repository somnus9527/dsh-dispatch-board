/**
 * The browser's toolbar, rendered by a plugin-level React root into the carrier.
 *
 * It is not a panel slot: the board panel unmounts when the user opens a
 * Session, and the toolbar must keep working from the floating window there.
 * Every control reads the plugin store and calls one action, so the chrome
 * itself holds no browser state beyond the address text, the open popover, and
 * the highlighted suggestion.
 */
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type { BrowserActions, ChromeProps, DragMode, ResizeCorner } from './actions.ts'
import { activeTabOf, clampZoom, MAX_ZOOM, MIN_ZOOM, tabTitle } from './tabs.ts'
import { displayAddress, normalizeAddress } from './url.ts'

const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

export type { BrowserActions, ChromeProps, DragMode, ResizeCorner }

/**
 * Portal into the page host.
 *
 * Error, start, and loading surfaces belong over the page, not over the toolbar
 * they would otherwise block. A shell without `createPortal` keeps the toolbar
 * and drops those surfaces rather than covering its own controls.
 */
const createPortal: typeof ReactDOM.createPortal | null =
  typeof ReactDOM.createPortal === 'function' ? ReactDOM.createPortal : null

/**
 * Render into a container when both the portal and the container exist.
 * @param container - target element, or `null` when the carrier has none.
 * @param node - children to render there.
 * @returns the portalled node, or `null`.
 */
function portalInto(container: Element | null, node: React.ReactNode): React.ReactNode {
  if (container === null || createPortal === null) return null
  return createPortal(node, container)
}

/** Suggestions the address bar offers at once. */
const SUGGEST_LIMIT = 6

/** One icon path set, drawn at 14px. */
function Glyph({ name }: { name: string }): React.ReactElement {
  const paths: Record<string, React.ReactNode> = {
    back: <path d="M10 4 4 9l6 5" />,
    forward: <path d="m6 4 6 5-6 5" />,
    reload: <><path d="M13 7a4.5 4.5 0 1 0 .4 4" /><path d="M13 3v4h-4" /></>,
    stop: <path d="M5 5h8v8H5z" />,
    find: <><circle cx="8" cy="8" r="4" /><path d="m11 11 3 3" /></>,
    plus: <path d="M9 4v10M4 9h10" />,
    close: <path d="m5 5 8 8M13 5l-8 8" />,
    star: <path d="m9 3 1.9 3.9 4.1.6-3 3 .7 4.2L9 12.7 5.3 14.7 6 10.5l-3-3 4.1-.6z" />,
    clock: <><circle cx="9" cy="9" r="6" /><path d="M9 5.5V9l2.5 1.5" /></>,
    mark: <><path d="m3 12 6-6 4 4-6 6H3z" /><path d="m11 4 3-1 1 1-1 3" /></>,
    split: <><rect x="3" y="4" width="12" height="10" rx="1.5" /><path d="M8 4v10" /></>,
    float: <><rect x="3" y="4" width="12" height="10" rx="1.5" /><rect x="7" y="7" width="7" height="6" rx="1" /></>,
    zoomIn: <><circle cx="8" cy="8" r="4" /><path d="m11 11 3 3M6 8h4M8 6v4" /></>,
    zoomOut: <><circle cx="8" cy="8" r="4" /><path d="m11 11 3 3M6 8h4" /></>,
  }
  return (
    <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {paths[name] ?? null}
    </svg>
  )
}

/** A labelled icon button. */
function IconButton(props: {
  name: string
  title: string
  onClick: () => void
  disabled?: boolean
  on?: boolean
}): React.ReactElement {
  return (
    <button
      type="button"
      className={`dbb-ico${props.on === true ? ' is-on' : ''}`}
      title={props.title}
      aria-label={props.title}
      aria-pressed={props.on === undefined ? undefined : props.on}
      disabled={props.disabled === true}
      onClick={props.onClick}
    >
      <Glyph name={props.name} />
    </button>
  )
}

/** One address-bar suggestion. */
interface Suggestion {
  readonly url: string
  readonly title: string
  /** `direct` is the address the user typed, `entry` comes from history or bookmarks. */
  readonly kind: 'direct' | 'entry'
}

/**
 * Build suggestions for the text in the address bar.
 *
 * A typed address that resolves to http(s) is always the first row, so pressing
 * Enter twice is the same thing as pressing it once. Rows below come from
 * history and bookmarks, newest first, matched on host, path, or title.
 * @param typed - current address-bar text.
 * @param history - visited pages, newest first.
 * @param bookmarks - saved pages, newest first.
 * @returns up to {@link SUGGEST_LIMIT} rows.
 */
function suggestionsFor(
  typed: string,
  history: ReadonlyArray<{ url: string; title: string }>,
  bookmarks: ReadonlyArray<{ url: string; title: string }>,
): Suggestion[] {
  const rows: Suggestion[] = []
  const seen = new Set<string>()
  const direct = normalizeAddress(typed)
  if (direct !== null) {
    rows.push({ url: direct, title: '', kind: 'direct' })
    seen.add(direct)
  }
  const needle = typed.trim().toLowerCase()
  if (needle.length > 0) {
    for (const entry of [...bookmarks, ...history]) {
      if (rows.length >= SUGGEST_LIMIT) break
      if (seen.has(entry.url)) continue
      const url = entry.url.toLowerCase()
      const title = entry.title.toLowerCase()
      if (!url.includes(needle) && !title.includes(needle)) continue
      rows.push({ url: entry.url, title: entry.title, kind: 'entry' })
      seen.add(entry.url)
    }
  }
  return rows
}

/**
 * The toolbar tree.
 * @param props - store access, dictionary, and every action the controls invoke.
 * @returns the chrome.
 */
export function BrowserChrome(props: ChromeProps): React.ReactElement {
  const { actions, t } = props
  const state = useSyncExternalStore(props.subscribe, props.get)
  const tab = activeTabOf(state.tabSet)
  const [menu, setMenu] = useState<'history' | 'bookmarks' | null>(null)
  /** What the user typed; it filters the list and survives a highlighted row. */
  const [query, setQuery] = useState('')
  /** Address of the highlighted suggestion, shown in the bar while it is highlighted. */
  const [preview, setPreview] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [cursor, setCursor] = useState(0)
  const input = useRef<HTMLInputElement | null>(null)

  const address = tab?.url ?? ''
  const committed = address.length > 0 ? address : ''

  // The bar shows the committed address in full, scheme included: a typed host
  // is rewritten to `https://…` as soon as the page starts loading.
  useEffect(() => {
    if (focused) return
    setQuery(committed)
    setPreview(null)
    setCursor(0)
  }, [committed, focused, tab?.id])

  const rows = useMemo(
    () => (focused ? suggestionsFor(query, state.history, state.bookmarks) : []),
    [focused, query, state.history, state.bookmarks],
  )
  const openRow = focused && rows.length > 0 && query.trim() !== committed

  /**
   * Highlight one suggestion, and let the address bar show where it leads.
   *
   * `cursor` is the row the user is on; `preview` is what the bar displays for
   * it. The typed query stays untouched, so the list does not re-filter while
   * the pointer moves through it.
   */
  const highlight = useCallback((index: number) => {
    setCursor(index)
    const row = rows[index]
    setPreview(row === undefined || row.kind === 'direct' ? null : row.url)
  }, [rows])

  const commitAddress = useCallback((value: string) => {
    actions.navigate(value)
    setFocused(false)
    setMenu(null)
    input.current?.blur()
  }, [actions])

  const annotation = state.annotation
  const zoom = tab?.zoom ?? 1
  const busy = tab?.loading === true
  const failed = (tab?.error ?? '').length > 0
  const startPage = tab !== undefined && address.length === 0 && !failed
  const bookmarkedNow = address.length > 0 && state.bookmarks.some(item => item.url === address)

  const overlay = portalInto(props.portal,
    <>
      {startPage ? (
        <div className="dbb-error">
          <div className="dbb-error-title">{t('browserStartTitle')}</div>
          <div className="dbb-error-detail">{t('browserStartBody')}</div>
        </div>
      ) : null}
      {failed ? (
        <div className="dbb-error">
          <div className="dbb-error-title">{t('browserFailTitle')}</div>
          <div className="dbb-error-detail">{tab?.error}</div>
          <div className="dbb-error-actions">
            <button type="button" className="dbb-btn is-primary" onClick={() => actions.reload()}>{t('browserRetry')}</button>
            <button type="button" className="dbb-btn" onClick={() => actions.rebuild()}>{t('browserRebuild')}</button>
          </div>
        </div>
      ) : null}
      {busy && !failed ? <div className="dbb-loading" aria-hidden /> : null}
    </>,
  )

  // Resize handles live in the frame overlay, above the guest surface.
  const handles = portalInto(props.overlay,
    <>
      {state.mode === 'split' ? (
        <div
          className="dbb-edge is-split"
          onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'west') }}
        />
      ) : null}
      {state.mode === 'float' ? (
        <>
          <div className="dbb-edge is-n" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'north') }} />
          <div className="dbb-edge is-s" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'south') }} />
          <div className="dbb-edge is-w" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'west') }} />
          <div className="dbb-edge is-e" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'east') }} />
          <div className="dbb-corner is-nw" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'nw') }} />
          <div className="dbb-corner is-ne" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'ne') }} />
          <div className="dbb-corner is-sw" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'sw') }} />
          <div className="dbb-corner is-se" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'se') }} />
        </>
      ) : null}
    </>,
  )

  const tabNodes = state.tabSet.tabs.map((item) => {
    const active = item.id === state.tabSet.activeId
    const label = tabTitle(item, displayAddress(item.url))
    return (
      <div
        key={item.id}
        className={`dbb-tab${active ? ' is-active' : ''}`}
        role="tab"
        aria-selected={active}
        title={label}
        onClick={() => actions.activate(item.id)}
      >
        <span className="dbb-tab-label">{label}</span>
        <button
          type="button"
          className="dbb-tab-close"
          title={t('browserCloseTab')}
          aria-label={t('browserCloseTab')}
          onClick={(event) => { event.stopPropagation(); actions.closeTab(item.id) }}
        >
          <Glyph name="close" />
        </button>
      </div>
    )
  })

  const library = menu === 'history' ? state.history : state.bookmarks

  return (
    <>
      {handles}
      <div className="dbb-tabs">
        {tabNodes}
        <button type="button" className="dbb-tab-add" title={t('browserNewTab')} aria-label={t('browserNewTab')} onClick={() => actions.newTab()}>
          <Glyph name="plus" />
        </button>
        <div
          className="dbb-drag"
          title={state.mode === 'float' ? t('browserDrag') : ''}
          onPointerDown={(event) => {
            if (state.mode !== 'float') return
            event.preventDefault()
            actions.beginDrag(event, 'move')
          }}
        />
        <div className="dbb-top">
          <IconButton name="split" title={t('browserSplit')} on={state.mode === 'split'} onClick={() => actions.setMode('split')} />
          <IconButton name="float" title={t('browserFloat')} on={state.mode === 'float'} onClick={() => actions.setMode('float')} />
          <IconButton name="close" title={t('browserHide')} onClick={() => actions.hide()} />
        </div>
      </div>

      <div className="dbb-nav">
        <IconButton name="back" title={t('browserBack')} disabled={tab?.canGoBack !== true} onClick={() => actions.back()} />
        <IconButton name="forward" title={t('browserForward')} disabled={tab?.canGoForward !== true} onClick={() => actions.forward()} />
        <IconButton
          name={busy ? 'stop' : 'reload'}
          title={busy ? t('browserStop') : t('browserReload')}
          onClick={() => (busy ? actions.stop() : actions.reload())}
        />
        <div className="dbb-address-wrap">
          <form
            className="dbb-address-form"
            onSubmit={(event) => {
              event.preventDefault()
              const pick = openRow ? rows[Math.min(cursor, rows.length - 1)] : undefined
              commitAddress(pick === undefined ? preview ?? query : pick.url)
            }}
          >
            <input
              ref={input}
              className="dbb-address"
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder={t('browserAddressPlaceholder')}
              aria-label={t('browserAddress')}
              value={preview ?? query}
              onChange={(event) => {
                // Typing takes the bar back from the highlighted row.
                setQuery(event.target.value)
                setPreview(null)
                setCursor(0)
              }}
              onFocus={() => {
                setFocused(true)
                setMenu(null)
                setQuery(committed)
                setPreview(null)
                setCursor(0)
                // Selecting the whole address is what makes typing replace it;
                // the frame delay lets the browser place the caret first.
                window.requestAnimationFrame(() => input.current?.select())
              }}
              onBlur={() => { setFocused(false); setPreview(null); setCursor(0) }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  setFocused(false)
                  setQuery(committed)
                  setPreview(null)
                  setCursor(0)
                  input.current?.blur()
                  return
                }
                if (!openRow) return
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  highlight((cursor + 1) % rows.length)
                  return
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  highlight((cursor - 1 + rows.length) % rows.length)
                }
              }}
            />
          </form>
          {openRow ? (
            <div className="dbb-suggest" role="listbox">
              {rows.map((row, index) => (
                <div
                  key={`${row.kind}:${row.url}`}
                  role="option"
                  aria-selected={index === cursor}
                  className={`dbb-suggest-row${index === cursor ? ' is-active' : ''}`}
                  onMouseDown={(event) => {
                    // Keep the input focused so the blur handler does not clear the list first.
                    event.preventDefault()
                    commitAddress(row.url)
                  }}
                  onMouseEnter={() => highlight(index)}
                >
                  <span className="dbb-suggest-title">
                    {row.kind === 'direct' ? t('browserGoTo') : (row.title.length > 0 ? row.title : displayAddress(row.url))}
                  </span>
                  <span className="dbb-suggest-url">{displayAddress(row.url)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <IconButton name="find" title={t('browserFind')} on={state.find.open} onClick={() => actions.toggleFind()} />
        <IconButton name="zoomOut" title={t('browserZoomOut')} disabled={zoom <= MIN_ZOOM} onClick={() => actions.setZoom(clampZoom(zoom - 0.1))} />
        <button type="button" className="dbb-zoom" title={t('browserZoomReset')} onClick={() => actions.setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <IconButton name="zoomIn" title={t('browserZoomIn')} disabled={zoom >= MAX_ZOOM} onClick={() => actions.setZoom(clampZoom(zoom + 0.1))} />
        <span className="dbb-sep" aria-hidden />
        <IconButton
          name="mark"
          title={annotation.running ? t('browserAnnotateExit') : t('browserAnnotate')}
          on={annotation.running}
          onClick={() => (annotation.running ? actions.stopAnnotation() : actions.startAnnotation())}
        />
        <IconButton name="star" title={t('browserBookmark')} on={bookmarkedNow} onClick={() => actions.toggleBookmark()} />
        <div className="dbb-anchor">
          <IconButton name="clock" title={t('browserLibrary')} on={menu !== null} onClick={() => setMenu(menu === null ? 'history' : null)} />
          {menu !== null ? (
            <div className="dbb-pop" role="dialog" aria-label={t('browserLibrary')}>
              <div className="dbb-pop-head">
                <div className="dbb-pop-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={menu === 'history'}
                    className={`dbb-pop-tab${menu === 'history' ? ' is-active' : ''}`}
                    onClick={() => setMenu('history')}
                  >{t('browserHistory')}</button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={menu === 'bookmarks'}
                    className={`dbb-pop-tab${menu === 'bookmarks' ? ' is-active' : ''}`}
                    onClick={() => setMenu('bookmarks')}
                  >{t('browserBookmarks')}</button>
                </div>
                {menu === 'history' && state.history.length > 0 ? (
                  <button type="button" className="dbb-pop-clear" onClick={() => actions.clearHistory()}>
                    {t('browserClearHistory')}
                  </button>
                ) : null}
              </div>
              <div className="dbb-pop-list">
                {library.length === 0 ? (
                  <div className="dbb-pop-empty">{menu === 'history' ? t('browserEmptyHistory') : t('browserEmptyBookmarks')}</div>
                ) : library.slice(0, 80).map(item => (
                  <button
                    key={`${menu}:${item.url}`}
                    type="button"
                    className="dbb-pop-row"
                    onClick={() => { actions.pull(item.url); setMenu(null) }}
                  >
                    <span className="dbb-pop-title">{item.title.length > 0 ? item.title : displayAddress(item.url)}</span>
                    <span className="dbb-pop-url">{displayAddress(item.url)}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {state.find.open ? (
        <div className="dbb-find">
          <input
            className="dbb-find-input"
            type="text"
            autoFocus
            spellCheck={false}
            placeholder={t('browserFindPlaceholder')}
            aria-label={t('browserFindPlaceholder')}
            value={state.find.query}
            onChange={(event) => actions.setFindQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') { event.preventDefault(); actions.closeFind() }
              if (event.key === 'Enter') { event.preventDefault(); actions.findNext(!event.shiftKey) }
            }}
          />
          <span className="dbb-find-count">
            {state.find.query.length === 0 ? '' : state.find.matches === 0 ? t('browserFindNone') : `${state.find.active}/${state.find.matches}`}
          </span>
          <IconButton name="back" title={t('browserFindPrev')} disabled={state.find.matches === 0} onClick={() => actions.findNext(false)} />
          <IconButton name="forward" title={t('browserFindNext')} disabled={state.find.matches === 0} onClick={() => actions.findNext(true)} />
          <IconButton name="close" title={t('browserFindClose')} onClick={() => actions.closeFind()} />
        </div>
      ) : null}

      {portalInto(props.toasts, (
        <>
          {annotation.pending !== null ? (
            <div className="dbb-toast is-warn" role="status">
              <span className="dbb-toast-text">
                {state.targets.length === 0 ? t('browserPendingComposer') : t('browserPendingChoose')}
              </span>
              {state.targets.slice(0, 3).map(item => (
                <button key={item.key} type="button" className="dbb-toast-action" onClick={() => actions.chooseTarget(item.key)}>
                  {item.label}
                </button>
              ))}
              <button type="button" className="dbb-toast-action" onClick={() => actions.dropPending()}>{t('browserPendingDrop')}</button>
              {annotation.pending.file !== null ? <span className="dbb-toast-text">{t('browserPendingShot')}</span> : null}
            </div>
          ) : null}
          {state.notice !== null ? (
            <div className={`dbb-toast${state.notice.tone === 'warn' ? ' is-warn' : ''}`} role="status">
              <span className="dbb-toast-text">{state.notice.text}</span>
              <button type="button" className="dbb-toast-action" onClick={() => actions.dismissNotice(state.notice === null ? 0 : state.notice.id)}>
                {t('browserNoticeOk')}
              </button>
            </div>
          ) : null}
        </>
      ))}

      {overlay}
    </>
  )
}
