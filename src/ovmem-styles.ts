/** Independent stylesheet for 记忆体检 (ovmem). Scoped to .ov-root inside the board. */
export const OVMEM_CSS = `
.ov-root {
  --ov-fs-xs: 12px; --ov-fs-sm: 13px; --ov-fs-md: 14px; --ov-fs-lg: 18px; --ov-fs-xl: 26px;
  --ov-s1: 4px; --ov-s2: 8px; --ov-s3: 12px; --ov-s4: 16px; --ov-s5: 24px; --ov-s6: 32px;
  --ov-r-sm: 6px; --ov-r-md: 10px; --ov-r-lg: 14px;
  --ov-mono: var(--dsh-font-family-code-default, "SF Mono", Menlo, Consolas, monospace);
  --ov-cjk: var(--dsh-font-family-text-default, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif);
  color-scheme: light;
  --ov-ok: var(--dsw-static-green-600); --ov-ok-bg: var(--dsw-static-green-100);
  --ov-warn: var(--dsw-static-amber-600); --ov-warn-bg: var(--dsw-static-amber-100);
  --ov-bad: var(--dsw-static-red-600); --ov-bad-bg: var(--dsw-static-red-50);
  --ov-info: var(--dsw-static-deepseek-600); --ov-info-bg: var(--dsw-static-deepseek-50);
  --ov-focus: var(--dsw-static-deepseek-500);
  flex: 1 1 auto; min-height: 0; min-width: 0; overflow-y: auto; overflow-x: hidden;
  color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base);
  font-family: var(--ov-cjk); font-size: var(--ov-fs-md); line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}
/* Theme quarantine, same light workbench strategy as the model-check view. */
.ov-root, .ov-root * {
  color-scheme: light !important;
  --dsw-alias-bg-base: var(--dsw-static-neutral-bluish-50) !important;
  --dsw-alias-bg-layer-1: var(--dsw-static-neutral-bluish-00) !important;
  --dsw-alias-bg-layer-2: var(--dsw-static-neutral-bluish-55) !important;
  --dsw-alias-bg-overlay: var(--dsw-static-neutral-bluish-00) !important;
  --dsw-alias-border-l1: var(--dsw-static-neutral-bluish-100) !important;
  --dsw-alias-border-l2: var(--dsw-static-neutral-bluish-150) !important;
  --dsw-alias-border-l3: var(--dsw-static-neutral-bluish-200) !important;
  --dsw-alias-label-primary: var(--dsw-static-neutral-bluish-1000) !important;
  --dsw-alias-label-secondary: var(--dsw-static-neutral-bluish-700) !important;
  --dsw-alias-label-tertiary: var(--dsw-static-neutral-bluish-600) !important;
  --dsw-alias-label-caption: var(--dsw-static-neutral-bluish-500) !important;
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 5%, transparent) !important;
  --dsw-alias-interactive-bg-active: color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 8%, transparent) !important;
  --dsw-alias-state-business-primary: var(--dsw-static-deepseek-500) !important;
  --dsw-alias-state-business-tertiary: var(--dsw-static-deepseek-50) !important;
  --dsw-alias-state-success-primary: var(--dsw-static-green-500) !important;
  --dsw-alias-state-success-tertiary: var(--dsw-static-green-100) !important;
  --dsw-alias-state-warn-primary: var(--dsw-static-amber-600) !important;
  --dsw-alias-state-warn-tertiary: var(--dsw-static-amber-100) !important;
  --dsw-alias-state-error-primary: var(--dsw-static-red-600) !important;
  --dsw-alias-state-error-tertiary: var(--dsw-static-red-50) !important;
  --dsw-alias-state-idle-primary: var(--dsw-static-neutral-bluish-400) !important;
}
.ov-root *, .ov-root *::before, .ov-root *::after { box-sizing: border-box; }
.ov-root button, .ov-root input, .ov-root select, .ov-root textarea { font: inherit; color: inherit; }
.ov-root button { cursor: pointer; }
.ov-root button:disabled { cursor: not-allowed; opacity: .55; }
.ov-root :focus-visible { outline: 2px solid var(--ov-focus); outline-offset: 2px; border-radius: 4px; }
.ov-shell { width: 100%; max-width: 1480px; margin: 0 auto; padding: 20px 28px 56px; }
.ov-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--ov-s4); padding: 4px 2px 16px; }
.ov-kicker { margin: 0 0 5px; color: var(--ov-info); font-size: var(--ov-fs-xs); font-weight: 650; letter-spacing: .08em; text-transform: uppercase; }
.ov-title { margin: 0; font-size: var(--ov-fs-xl); line-height: 1.2; font-weight: 660; letter-spacing: -.02em; }
.ov-lede { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-sm); max-width: 78ch; }
.ov-hero-side { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; align-items: center; flex: 0 0 auto; }
.ov-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 2px 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-xs); white-space: nowrap; }
.ov-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
.ov-dot.is-ok { background: var(--ov-ok); } .ov-dot.is-bad { background: var(--ov-bad); } .ov-dot.is-warn { background: var(--dsw-static-amber-500); }
.ov-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; padding: 4px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: var(--ov-fs-sm); font-weight: 550; white-space: nowrap; transition: background-color 140ms ease, border-color 140ms ease; }
.ov-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); border-color: var(--dsw-alias-border-l3); }
.ov-btn.is-primary { background: var(--dsw-alias-state-business-primary); border-color: var(--dsw-alias-state-business-primary); color: #fff; }
.ov-btn.is-primary:hover:not(:disabled) { background: var(--dsw-static-deepseek-600); }
.ov-btn.is-danger { color: var(--ov-bad); border-color: color-mix(in srgb, var(--ov-bad) 35%, var(--dsw-alias-border-l2)); }
.ov-btn.is-ghost { border-color: transparent; background: transparent; }
.ov-btn.is-sm { min-height: 26px; padding: 2px 8px; font-size: var(--ov-fs-xs); }
.ov-btn.is-active { background: var(--dsw-alias-interactive-bg-active); border-color: var(--dsw-alias-border-l3); font-weight: 650; }
.ov-banner { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 12px; padding: 10px 12px; border-radius: var(--ov-r-md); border: 1px solid color-mix(in srgb, var(--ov-warn) 35%, var(--dsw-alias-border-l2)); background: var(--ov-warn-bg); color: var(--dsw-alias-label-primary); font-size: var(--ov-fs-sm); }
.ov-banner.is-bad { border-color: color-mix(in srgb, var(--ov-bad) 35%, var(--dsw-alias-border-l2)); background: var(--ov-bad-bg); }
.ov-banner.is-info { border-color: color-mix(in srgb, var(--ov-info) 25%, var(--dsw-alias-border-l2)); background: var(--ov-info-bg); }
.ov-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-lg); background: var(--dsw-alias-bg-layer-1); }
.ov-bar-spacer { flex: 1 1 auto; }
.ov-bar-label { color: var(--dsw-alias-label-tertiary); font-size: var(--ov-fs-xs); }
.ov-select { position: relative; display: inline-flex; min-width: 0; }
.ov-select-trigger { display: inline-flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 32px; min-width: 160px; max-width: 100%; padding: 4px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-layer-1); font-size: var(--ov-fs-sm); text-align: left; }
.ov-select-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); }
.ov-select-caret { color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.ov-select-menu { position: absolute; top: calc(100% + 4px); left: 0; z-index: 40; min-width: 220px; max-width: min(420px, 82vw); max-height: 320px; overflow: auto; padding: 4px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-md); background: var(--dsw-alias-bg-overlay); box-shadow: 0 8px 24px rgba(15, 23, 42, .12); }
.ov-select-search { width: 100%; min-height: 30px; margin-bottom: 4px; padding: 4px 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-layer-1); font-size: var(--ov-fs-sm); }
.ov-select-option { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 6px 8px; border: 0; border-radius: var(--ov-r-sm); background: transparent; color: var(--dsw-alias-label-primary); font-size: var(--ov-fs-sm); text-align: left; }
.ov-select-option:hover, .ov-select-option.is-focus { background: var(--dsw-alias-interactive-bg-hover); }
.ov-select-option.is-selected { background: var(--dsw-alias-interactive-bg-active); font-weight: 600; }
.ov-select-option small { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.ov-tabs { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin-top: 14px; padding-bottom: 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ov-tab { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 4px 11px; border: 1px solid transparent; border-radius: var(--ov-r-sm); background: transparent; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-sm); }
.ov-tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.ov-tab.is-active { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-border-l2); font-weight: 650; box-shadow: var(--dsw-elevation-soft, 0 1px 2px rgba(15, 23, 42, .05)); }
.ov-tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--dsw-alias-state-business-tertiary); color: var(--ov-info); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.ov-section { margin-top: 16px; }
.ov-panel { border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-lg); background: var(--dsw-alias-bg-layer-1); }
.ov-panel-pad { padding: 14px 16px; }
.ov-panel-title { margin: 0 0 4px; font-size: var(--ov-fs-md); font-weight: 650; }
.ov-hint { margin: 0; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-xs); }
.ov-muted { color: var(--dsw-alias-label-tertiary); }
.ov-mono { font-family: var(--ov-mono); font-size: 11.5px; overflow-wrap: anywhere; }
.ov-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.ov-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ov-kpi { padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-md); background: var(--dsw-alias-bg-layer-1); min-width: 0; }
.ov-kpi-label { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; letter-spacing: .03em; text-transform: uppercase; }
.ov-kpi-value { margin-top: 4px; font-size: 22px; font-weight: 660; line-height: 1.15; font-variant-numeric: tabular-nums; }
.ov-kpi-sub { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-xs); overflow-wrap: anywhere; }
.ov-list { display: flex; flex-direction: column; gap: 8px; }
.ov-finding { border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-md); background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
.ov-finding.is-selected { border-color: var(--dsw-alias-state-business-primary); box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary) 30%, transparent); }
.ov-finding-head { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; }
.ov-finding-main { flex: 1 1 auto; min-width: 0; }
.ov-finding-title { margin: 0; font-size: var(--ov-fs-sm); font-weight: 650; overflow-wrap: anywhere; }
.ov-finding-summary { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-xs); overflow-wrap: anywhere; }
.ov-finding-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 5px; }
.ov-badge { display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); font-size: 10.5px; font-weight: 600; white-space: nowrap; }
.ov-badge.is-high { border-color: color-mix(in srgb, var(--ov-bad) 40%, transparent); background: var(--ov-bad-bg); color: var(--ov-bad); }
.ov-badge.is-warn { border-color: color-mix(in srgb, var(--ov-warn) 40%, transparent); background: var(--ov-warn-bg); color: var(--ov-warn); }
.ov-badge.is-ok { border-color: color-mix(in srgb, var(--ov-ok) 35%, transparent); background: var(--ov-ok-bg); color: var(--ov-ok); }
.ov-badge.is-info { border-color: color-mix(in srgb, var(--ov-info) 30%, transparent); background: var(--ov-info-bg); color: var(--ov-info); }
.ov-finding-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 11px; }
.ov-evidence { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 0 12px 11px; }
.ov-evidence-cell { min-width: 0; padding: 8px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-base); }
.ov-evidence-label { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; font-weight: 600; }
.ov-evidence-uri { margin-top: 2px; }
.ov-evidence-excerpt { margin: 5px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: var(--ov-fs-xs); color: var(--dsw-alias-label-secondary); max-height: 120px; overflow: auto; }
.ov-proposal { margin: 0 12px 11px; padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--ov-info) 22%, var(--dsw-alias-border-l2)); border-radius: var(--ov-r-sm); background: color-mix(in srgb, var(--dsw-alias-bg-base) 70%, var(--ov-info-bg)); }
.ov-proposal-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; justify-content: space-between; }
.ov-proposal-title { font-size: var(--ov-fs-xs); font-weight: 650; }
.ov-proposal-body { margin: 6px 0 0; font-size: var(--ov-fs-xs); color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.ov-proposal pre, .ov-pre { margin: 6px 0 0; padding: 8px; border-radius: var(--ov-r-sm); border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); font-family: var(--ov-mono); font-size: 11px; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 180px; overflow: auto; }
.ov-proposal-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.ov-error-line { color: var(--ov-bad); font-size: var(--ov-fs-xs); overflow-wrap: anywhere; }
.ov-ok-line { color: var(--ov-ok); font-size: var(--ov-fs-xs); }
.ov-warn-line { color: var(--ov-warn); font-size: var(--ov-fs-xs); }
.ov-textarea { width: 100%; min-height: 160px; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-layer-1); font-family: var(--ov-mono); font-size: 12px; line-height: 1.55; resize: vertical; }
.ov-input { width: 100%; min-height: 32px; padding: 4px 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-sm); background: var(--dsw-alias-bg-layer-1); font-size: var(--ov-fs-sm); }
.ov-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ov-field-label { color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-xs); font-weight: 600; }
.ov-field-hint { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.ov-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ov-check { display: inline-flex; align-items: center; gap: 6px; font-size: var(--ov-fs-sm); }
.ov-table-wrap { overflow-x: auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-md); background: var(--dsw-alias-bg-layer-1); }
.ov-table { width: 100%; border-collapse: collapse; font-size: var(--ov-fs-xs); }
.ov-table th { padding: 8px 10px; border-bottom: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; text-align: left; white-space: nowrap; }
.ov-table td { padding: 8px 10px; border-top: 1px solid var(--dsw-alias-border-l1); vertical-align: top; overflow-wrap: anywhere; }
.ov-table tbody tr:first-child td { border-top: 0; }
.ov-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ov-stack { display: flex; flex-direction: column; gap: 10px; }
.ov-stage-list { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
.ov-stage-row { display: flex; align-items: center; gap: 8px; font-size: var(--ov-fs-xs); }
.ov-stage-name { min-width: 130px; font-family: var(--ov-mono); color: var(--dsw-alias-label-secondary); }
.ov-stage-detail { color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }
.ov-modal-backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(15, 23, 42, .38); }
.ov-modal { width: min(760px, 96vw); max-height: min(86vh, 900px); display: flex; flex-direction: column; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--ov-r-lg); background: var(--dsw-alias-bg-overlay); box-shadow: 0 20px 60px rgba(15, 23, 42, .22); overflow: hidden; }
.ov-modal.is-wide { width: min(980px, 96vw); }
.ov-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ov-modal-title { margin: 0; font-size: var(--ov-fs-lg); font-weight: 660; }
.ov-modal-body { flex: 1 1 auto; overflow-y: auto; padding: 14px 16px; }
.ov-modal-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; padding: 11px 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
.ov-toast { position: sticky; bottom: 12px; z-index: 20; display: flex; align-items: center; gap: 10px; margin: 12px auto 0; width: fit-content; max-width: 90%; padding: 8px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-overlay); box-shadow: 0 6px 20px rgba(15, 23, 42, .12); font-size: var(--ov-fs-xs); }
.ov-empty { padding: 28px 16px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: var(--ov-fs-sm); }
.ov-empty strong { display: block; color: var(--dsw-alias-label-primary); font-size: var(--ov-fs-md); margin-bottom: 4px; }
.ov-pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
.ov-tag { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 4px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); font-size: 11px; }
.ov-tier.hot { color: var(--ov-bad); } .ov-tier.warm { color: var(--ov-ok); } .ov-tier.cold { color: var(--ov-info); } .ov-tier.archive { color: var(--dsw-alias-label-tertiary); }
.ov-spinner { width: 14px; height: 14px; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-state-business-primary); border-radius: 50%; animation: ov-spin 800ms linear infinite; flex: none; }
@keyframes ov-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ov-spinner { animation: none; } .ov-btn { transition: none; } }
@media (max-width: 1080px) {
  .ov-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .ov-shell { padding: 14px 14px 44px; }
  .ov-hero { align-items: flex-start; flex-direction: column; }
  .ov-hero-side { justify-content: flex-start; max-width: none; }
  .ov-grid-4, .ov-grid-2, .ov-evidence, .ov-form-grid { grid-template-columns: minmax(0, 1fr); }
  .ov-finding-head { flex-wrap: wrap; }
  .ov-select-trigger { min-width: 0; }
}
@media (max-width: 420px) {
  .ov-shell { padding-left: 10px; padding-right: 10px; }
  .ov-title { font-size: 22px; }
  .ov-bar { padding: 8px; }
  .ov-btn { padding-left: 9px; padding-right: 9px; }
  .ov-modal-backdrop { padding: 8px; align-items: flex-end; }
  .ov-modal { width: 100vw; max-height: 92vh; border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
}
`
