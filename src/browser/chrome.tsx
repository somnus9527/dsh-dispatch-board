/**
 * The browser's toolbar, rendered by a plugin-level React root into the carrier.
 *
 * It is not a panel slot: the board panel unmounts when the user opens a
 * Session, and the toolbar must keep working from the floating window there.
 * Every control reads the plugin store and calls one action, so the chrome
 * itself holds no browser state beyond which popover is open.
 */
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type { BrowserActions, ChromeProps, ResizeCorner } from './actions.ts'
import { activeTabOf, clampZoom, MAX_ZOOM, MIN_ZOOM, tabTitle } from './tabs.ts'
import { displayAddress } from './url.ts'

const { useEffect, useRef, useState, useSyncExternalStore } = React

/**
 * Portal into the page host.
 *
 * The error, start, and loading surfaces belong over the page, not over the
 * toolbar they would otherwise block. A shell without `createPortal` keeps the
 * toolbar and drops those surfaces rather than covering its own controls.
 */
const createPortal: typeof ReactDOM.createPortal | null =
  typeof ReactDOM.createPortal === 'function' ? ReactDOM.createPortal : null

export type { BrowserActions, ChromeProps, ResizeCorner }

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
  const input = useRef<HTMLInputElement | null>(null)

  const address = tab?.url ?? ''

  // The bar shows the committed address. It yields while the user is typing in
  // it, and resets when the active tab changes.
  useEffect(() => {
    const node = input.current
    if (node === null) return
    if (document.activeElement === node) return
    const next = address.length > 0 ? displayAddress(address) : ''
    if (node.value !== next) node.value = next
  }, [address, tab?.id])

  // A tab that changes closes the popover: it lists pages, not this one.
  useEffect(() => { setMenu(null) }, [tab?.id])

  const annotation = state.annotation
  const zoom = tab?.zoom ?? 1
  const busy = tab?.loading === true
  const failed = (tab?.error ?? '').length > 0
  const startPage = tab !== undefined && address.length === 0 && !failed
  // Page-area surfaces: they sit in the page host so the toolbar stays clickable.
  const overlay = createPortal === null || props.portal === null ? null : createPortal(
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
            <button type="button" className="dbb-btn is-primary" onClick={actions.reload}>{t('browserRetry')}</button>
            <button type="button" className="dbb-btn" onClick={actions.rebuild}>{t('browserRebuild')}</button>
          </div>
        </div>
      ) : null}
      {busy && !failed ? <div className="dbb-loading" aria-hidden /> : null}
      {state.mode === 'float' ? (
        <>
          <div className="dbb-grip is-nw" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'nw') }} />
          <div className="dbb-grip is-ne" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'ne') }} />
          <div className="dbb-grip is-sw" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'sw') }} />
          <div className="dbb-grip is-se" onPointerDown={(event) => { event.preventDefault(); actions.beginDrag(event, 'se') }} />
        </>
      ) : null}
    </>,
    props.portal,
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

  return (
    <>
      <div className="dbb-tabs">
        {tabNodes}
        <button type="button" className="dbb-tab-add" title={t('browserNewTab')} aria-label={t('browserNewTab')} onClick={actions.newTab}>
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
          <IconButton name="close" title={t('browserHide')} onClick={actions.hide} />
        </div>
      </div>

      <div className="dbb-nav">
        <IconButton name="back" title={t('browserBack')} disabled={tab?.canGoBack !== true} onClick={actions.back} />
        <IconButton name="forward" title={t('browserForward')} disabled={tab?.canGoForward !== true} onClick={actions.forward} />
        <IconButton
          name={busy ? 'stop' : 'reload'}
          title={busy ? t('browserStop') : t('browserReload')}
          onClick={busy ? actions.stop : actions.reload}
        />
        <form
          className="dbb-address-form"
          onSubmit={(event) => {
            event.preventDefault()
            const node = input.current
            if (node === null) return
            actions.navigate(node.value)
            node.blur()
          }}
        >
          <input
            ref={input}
            key={tab?.id ?? 'none'}
            className="dbb-address"
            type="text"
            spellCheck={false}
            autoComplete="off"
            placeholder={t('browserAddressPlaceholder')}
            defaultValue={displayAddress(address)}
            aria-label={t('browserAddress')}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              const node = input.current
              if (node !== null) {
                node.value = displayAddress(address)
                node.blur()
              }
            }}
          />
        </form>
        <IconButton name="find" title={t('browserFind')} on={state.find.open} onClick={actions.toggleFind} />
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
          onClick={annotation.running ? actions.stopAnnotation : actions.startAnnotation}
        />
        <IconButton
          name="star"
          title={t('browserBookmark')}
          on={address.length > 0 && state.bookmarks.some(item => item.url === address)}
          onClick={actions.toggleBookmark}
        />
        <IconButton name="clock" title={t('browserLibrary')} on={menu !== null} onClick={() => setMenu(menu === null ? 'history' : null)} />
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
          <IconButton name="close" title={t('browserFindClose')} onClick={actions.closeFind} />
        </div>
      ) : null}

      {annotation.pending !== null ? (
        <div className="dbb-notice is-warn" role="status">
          <span className="dbb-notice-text">
            {state.targets.length === 0 ? t('browserPendingComposer') : t('browserPendingChoose')}
          </span>
          {state.targets.slice(0, 3).map(item => (
            <button key={item.key} type="button" className="dbb-notice-action" onClick={() => actions.chooseTarget(item.key)}>
              {item.label}
            </button>
          ))}
          <button type="button" className="dbb-notice-action" onClick={actions.dropPending}>{t('browserPendingDrop')}</button>
          {annotation.pending.file !== null ? <span className="dbb-menu-url">{t('browserPendingShot')}</span> : null}
        </div>
      ) : null}

      {state.notice !== null ? (
        <div className={`dbb-notice${state.notice.tone === 'warn' ? ' is-warn' : ''}`} role="status">
          <span className="dbb-notice-text">{state.notice.text}</span>
          <button type="button" className="dbb-notice-action" onClick={() => actions.dismissNotice(state.notice === null ? 0 : state.notice.id)}>
            {t('browserNoticeOk')}
          </button>
        </div>
      ) : null}

      {menu !== null ? (
        <div className="dbb-menu" role="menu">
          <div className="dbb-menu-head">
            <span>
              <button type="button" className={`dbb-menu-clear${menu === 'history' ? ' is-on' : ''}`} onClick={() => setMenu('history')}>
                {t('browserHistory')}
              </button>
              {' · '}
              <button type="button" className={`dbb-menu-clear${menu === 'bookmarks' ? ' is-on' : ''}`} onClick={() => setMenu('bookmarks')}>
                {t('browserBookmarks')}
              </button>
            </span>
            {menu === 'history' && state.history.length > 0 ? (
              <button type="button" className="dbb-menu-clear" onClick={actions.clearHistory}>{t('browserClearHistory')}</button>
            ) : null}
          </div>
          {(menu === 'history' ? state.history : state.bookmarks).length === 0 ? (
            <div className="dbb-menu-empty">{menu === 'history' ? t('browserEmptyHistory') : t('browserEmptyBookmarks')}</div>
          ) : (menu === 'history' ? state.history : state.bookmarks).slice(0, 60).map(item => (
            <button
              key={`${menu}:${item.url}`}
              type="button"
              className="dbb-menu-row"
              onClick={() => { actions.pull(item.url); setMenu(null) }}
            >
              <span className="dbb-menu-title">{item.title.length > 0 ? item.title : displayAddress(item.url)}</span>
              <span className="dbb-menu-url">{displayAddress(item.url)}</span>
            </button>
          ))}
        </div>
      ) : null}

      {overlay}
    </>
  )
}
