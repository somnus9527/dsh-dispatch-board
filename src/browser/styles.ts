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
.dbb-chrome { position: relative; z-index: 2; flex: none; display: flex; flex-direction: column; background: var(--dsw-alias-bg-layer-1); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dbb-stage { position: relative; z-index: 1; flex: 1 1 auto; min-height: 0; min-width: 0; }
.dbb-pages { position: absolute; inset: 0; background: #fff; }
/* Handles and other frame-level chrome sit above the guest surface. */
.dbb-overlay { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.dbb-overlay > * { pointer-events: auto; }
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
.dbb-address-wrap { position: relative; flex: 1 1 auto; min-width: 0; display: flex; }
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
/* Notices float over the page from the top edge instead of taking a row in the
   toolbar, so saying something never moves the page being worked on. */
.dbb-toast-host {
  position: absolute; inset: 0; z-index: 2;
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 8px; pointer-events: none;
}
.dbb-toast-host > * { pointer-events: auto; }
.dbb-toast {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px;
  max-width: min(560px, calc(100% - 16px));
  padding: 6px 8px 6px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .22));
  font-size: 12px;
  line-height: 1.45;
  animation: dbb-toast-in .18s cubic-bezier(.2, .7, .3, 1) both;
}
.dbb-toast.is-warn { box-shadow: inset 3px 0 0 var(--dsw-alias-state-warn-primary), var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .22)); }
.dbb-toast-text { min-width: 0; }
.dbb-toast-action {
  flex: none; border: 0; border-radius: 999px; background: transparent;
  color: inherit; opacity: .82; font: inherit; font-size: 11.5px;
  cursor: pointer; padding: 2px 7px;
}
.dbb-toast-action:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover); }
@keyframes dbb-toast-in {
  from { opacity: 0; transform: translateY(-6px) }
  to { opacity: 1; transform: translateY(0) }
}

/* Address suggestions: a floating list under the bar, like a browser's own. */
.dbb-suggest {
  position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 8;
  display: flex; flex-direction: column; gap: 1px; padding: 4px;
  max-height: 260px; overflow: auto; overscroll-behavior: contain;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 10px 28px rgba(0, 0, 0, .22));
}
.dbb-suggest-row {
  display: flex; align-items: baseline; gap: 8px; padding: 5px 8px;
  border-radius: 6px; cursor: pointer; min-width: 0;
}
.dbb-suggest-row.is-active { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-base)); }
.dbb-suggest-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-suggest-url { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; text-align: right; }

/* History / bookmarks popover, anchored to its button. */
.dbb-anchor { position: relative; flex: none; display: flex; }
.dbb-pop {
  position: absolute; right: 0; top: calc(100% + 6px); z-index: 9;
  display: flex; flex-direction: column; width: 320px; max-width: calc(100vw - 24px);
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 14px 36px rgba(0, 0, 0, .24));
  overflow: hidden;
  animation: dbb-pop-in .12s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes dbb-pop-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
.dbb-pop-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 6px 4px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dbb-pop-tabs { display: flex; gap: 2px; }
.dbb-pop-tab {
  padding: 3px 8px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer;
}
.dbb-pop-tab:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-pop-tab.is-active { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-weight: 600; }
.dbb-pop-clear { border: 0; background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 11px; cursor: pointer; padding: 2px 4px; }
.dbb-pop-clear:hover { color: var(--dsw-alias-state-error-primary); }
.dbb-pop-list { display: flex; flex-direction: column; gap: 1px; padding: 4px; max-height: 300px; overflow: auto; overscroll-behavior: contain; }
.dbb-pop-row {
  display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 5px 8px;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; text-align: left; cursor: pointer; min-width: 0;
}
.dbb-pop-row:hover { background: var(--dsw-alias-bg-base); }
.dbb-pop-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-pop-url { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; text-align: right; }
.dbb-pop-empty { padding: 14px 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; text-align: center; }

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

/* Resize handles. Edges are thin bands that stay clear of every control, and
   corners are small L-shaped hits that widen on hover. */
.dbb-frame.is-float { box-shadow: 0 18px 48px rgba(0, 0, 0, .34); }
.dbb-edge { position: absolute; }
.dbb-edge.is-n { left: 10px; right: 10px; top: 0; height: 4px; cursor: ns-resize; }
.dbb-edge.is-s { left: 10px; right: 10px; bottom: 0; height: 4px; cursor: ns-resize; }
.dbb-edge.is-w { top: 36px; bottom: 10px; left: 0; width: 4px; cursor: ew-resize; }
.dbb-edge.is-e { top: 36px; bottom: 10px; right: 0; width: 4px; cursor: ew-resize; }
.dbb-edge.is-split { top: 0; bottom: 0; left: 0; width: 6px; cursor: col-resize; }
.dbb-edge.is-split:hover { background: var(--dsw-alias-state-business-primary); opacity: .35; }
.dbb-corner { position: absolute; width: 12px; height: 12px; }
.dbb-corner.is-nw { left: 0; top: 0; cursor: nwse-resize; }
.dbb-corner.is-ne { right: 0; top: 0; cursor: nesw-resize; }
.dbb-corner.is-sw { left: 0; bottom: 0; cursor: nesw-resize; }
.dbb-corner.is-se { right: 0; bottom: 0; cursor: nwse-resize; }
/* A faint corner mark is the only affordance that says the window resizes. */
.dbb-corner::after {
  content: ''; position: absolute; width: 6px; height: 6px; opacity: .35;
  border-color: var(--dsw-alias-label-tertiary); border-style: solid; border-width: 0;
}
.dbb-corner.is-se::after { right: 2px; bottom: 2px; border-right-width: 1.5px; border-bottom-width: 1.5px; }
.dbb-corner.is-sw::after { left: 2px; bottom: 2px; border-left-width: 1.5px; border-bottom-width: 1.5px; }
.dbb-corner.is-ne::after { right: 2px; top: 2px; border-right-width: 1.5px; border-top-width: 1.5px; }
.dbb-corner.is-nw::after { left: 2px; top: 2px; border-left-width: 1.5px; border-top-width: 1.5px; }
.dbb-corner:hover::after { opacity: .8; }
`
