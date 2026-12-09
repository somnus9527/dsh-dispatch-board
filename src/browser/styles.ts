/**
 * Styles for the browser's container and toolbar.
 *
 * The container is on `<body>`, outside the board's own subtree, so the toolbar
 * cannot inherit the panel's class names and needs its own `dbb-` set. Colors
 * come from the same shell tokens the board uses, which keeps the floating
 * window looking like part of the panel in both themes.
 */

/** Style sheet text appended after the board's own rules. */
export const BROWSER_CSS = `
/* The container: hidden until the panel reports a rectangle or the float is on. */
.dbb-frame {
  position: fixed;
  display: none;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 1.5;
}
.dbb-frame.is-visible { display: flex; }
.dbb-chrome { flex: none; display: flex; flex-direction: column; background: var(--dsw-alias-bg-layer-1); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dbb-pages { position: relative; flex: 1 1 auto; min-height: 0; min-width: 0; background: #fff; }
.dbb-page { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: flex; background: #fff; }

/* Tab strip */
.dbb-tabs { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 4px 0 6px; min-width: 0; }
.dbb-tab {
  display: flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; max-width: 176px;
  height: 24px; padding: 0 4px 0 8px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; cursor: pointer;
}
.dbb-tab:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-tab.is-active { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1); }
.dbb-tab-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-tab-close {
  flex: none; width: 16px; height: 16px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer;
  opacity: 0; font: inherit; line-height: 1;
}
.dbb-tab:hover .dbb-tab-close, .dbb-tab.is-active .dbb-tab-close { opacity: .7; }
.dbb-tab-close:hover { background: var(--dsw-alias-bg-layer-1); opacity: 1; }
.dbb-tab-add {
  flex: none; width: 22px; height: 22px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 15px; line-height: 1; cursor: pointer;
}
.dbb-tab-add:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-drag { flex: 1 1 auto; min-width: 24px; height: 100%; cursor: grab; }
.dbb-drag:active { cursor: grabbing; }
.dbb-top { display: flex; align-items: center; gap: 2px; flex: none; }

/* Navigation row */
.dbb-nav { display: flex; align-items: center; gap: 3px; padding: 0 6px 6px; min-width: 0; }
.dbb-ico {
  flex: none; width: 26px; height: 26px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary);
  cursor: pointer; font: inherit;
}
.dbb-ico:hover:not(:disabled) { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-ico:disabled { opacity: .35; cursor: default; }
.dbb-ico.is-on { background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-bg-base)); color: var(--dsw-alias-state-business-primary); }
.dbb-address-form { flex: 1 1 auto; min-width: 0; display: flex; }
.dbb-address {
  flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 9px; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none;
}
.dbb-address:focus { border-color: var(--dsw-alias-state-business-primary); }
.dbb-address::placeholder { color: var(--dsw-alias-label-tertiary); }
.dbb-zoom { flex: none; min-width: 40px; height: 26px; padding: 0 4px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; cursor: pointer; }
.dbb-zoom:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-sep { flex: none; width: 1px; height: 16px; margin: 0 2px; background: var(--dsw-alias-border-l1); }

/* Find row */
.dbb-find { display: flex; align-items: center; gap: 4px; padding: 0 6px 6px; }
.dbb-find-input { flex: 1 1 auto; min-width: 0; height: 24px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none; }
.dbb-find-count { flex: none; min-width: 42px; text-align: center; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; }

/* Status line */
.dbb-notice { display: flex; align-items: center; gap: 6px; margin: 0 6px 6px; padding: 4px 8px; border-radius: 6px; font-size: 11.5px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); }
.dbb-notice.is-warn { color: var(--dsw-alias-state-warning-primary, var(--dsw-alias-label-primary)); }
.dbb-notice-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dbb-notice-action { flex: none; border: 0; background: transparent; color: var(--dsw-alias-state-business-primary); font: inherit; font-size: 11.5px; cursor: pointer; padding: 0 2px; }

/* Popover for history and bookmarks */
.dbb-menu { display: flex; flex-direction: column; gap: 1px; margin: 0 6px 6px; padding: 4px; max-height: 232px; overflow: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); }
.dbb-menu-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 6px 4px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.dbb-menu-row { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; }
.dbb-menu-row:hover { background: var(--dsw-alias-bg-base); }
.dbb-menu-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-menu-url { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.dbb-menu-empty { padding: 8px 6px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; }
.dbb-menu-clear { border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; cursor: pointer; }

/* Error and loading surfaces over the page area */
.dbb-error { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); }
.dbb-error-title { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; }
.dbb-error-detail { max-width: 420px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; word-break: break-all; }
.dbb-error-actions { display: flex; gap: 8px; }
.dbb-btn { height: 26px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: pointer; }
.dbb-btn:hover { background: var(--dsw-alias-bg-base); }
.dbb-btn.is-primary { border-color: transparent; background: var(--dsw-alias-state-business-primary); color: #fff; }
.dbb-loading { position: absolute; z-index: 3; top: 0; left: 0; right: 0; height: 2px; overflow: hidden; background: transparent; pointer-events: none; }
.dbb-loading::after { content: ''; display: block; width: 40%; height: 100%; background: var(--dsw-alias-state-business-primary); animation: dbb-slide 1.1s ease-in-out infinite; }
@keyframes dbb-slide { from { transform: translateX(-100%); } to { transform: translateX(320%); } }

/* Float chrome: the frame is dragged by its toolbar band, not by the page.
   Corners resize from inside the page host, so they never cover a control. */
.dbb-frame.is-float { box-shadow: 0 18px 48px rgba(0, 0, 0, .34); }
.dbb-grip { position: absolute; width: 14px; height: 14px; z-index: 3; }
.dbb-grip.is-nw { left: 0; top: 0; cursor: nwse-resize; }
.dbb-grip.is-ne { right: 0; top: 0; cursor: nesw-resize; }
.dbb-grip.is-sw { left: 0; bottom: 0; cursor: nesw-resize; }
.dbb-grip.is-se { right: 0; bottom: 0; cursor: nwse-resize; }
`
