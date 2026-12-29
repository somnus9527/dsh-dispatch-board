/** Independent stylesheet for 降智测试. Scoped to .cu-root inside the board. */
export const CHECKUP_CSS = `
.cu-root {
  --cu-fs-xs: 12px; --cu-fs-sm: 13px; --cu-fs-md: 14px; --cu-fs-lg: 18px; --cu-fs-xl: 26px;
  --cu-s1: 4px; --cu-s2: 8px; --cu-s3: 12px; --cu-s4: 16px; --cu-s5: 24px; --cu-s6: 32px;
  --cu-r-sm: 6px; --cu-r-md: 10px; --cu-r-lg: 14px;
  --cu-mono: var(--dsh-font-family-code-default, "SF Mono", Menlo, Consolas, monospace);
  --cu-cjk: var(--dsh-font-family-text-default, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif);
  /* Force a light workbench even when the surrounding DSH theme is dark: only DSH static palette tokens are used. */
  color-scheme: light;
  --cu-ok: var(--dsw-static-green-500); --cu-ok-ink: var(--dsw-static-green-900); --cu-ok-bg: var(--dsw-static-green-100);
  --cu-warn: var(--dsw-static-amber-500); --cu-warn-ink: color-mix(in srgb, var(--dsw-static-amber-600) 72%, var(--dsw-static-neutral-bluish-1000)); --cu-warn-bg: var(--dsw-static-amber-100);
  --cu-bad: var(--dsw-static-red-600); --cu-bad-ink: var(--dsw-static-red-900); --cu-bad-bg: var(--dsw-static-red-50);
  --cu-info-ink: var(--dsw-static-deepseek-600); --cu-info-bg: var(--dsw-static-deepseek-50);
  --cu-focus: var(--dsw-static-deepseek-500);
  flex: 1 1 auto; min-height: 0; min-width: 0; overflow-y: auto; overflow-x: hidden;
  color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base);
  font-family: var(--cu-cjk); font-size: var(--cu-fs-md); line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}
/*
 * Theme quarantine. A host wallpaper/glass theme may redefine --dsw-alias-*
 * directly on [role="dialog"], [aria-modal="true"] or on any class containing
 * "popover"/"hint". Those declarations beat values inherited from .cu-root,
 * which turned this light panel's modal inputs and model menu into navy
 * dark-glass controls. Re-assert the light workbench palette on every node of
 * this subtree with !important so no external theme can recolor its controls.
 */
.cu-root, .cu-root * {
  color-scheme: light !important;
  --dsw-alias-bg-base: var(--dsw-static-neutral-bluish-50) !important;
  --dsw-alias-bg-layer-1: var(--dsw-static-neutral-bluish-00) !important;
  --dsw-alias-bg-layer-2: var(--dsw-static-neutral-bluish-55) !important;
  --dsw-alias-bg-overlay: var(--dsw-static-neutral-bluish-00) !important;
  --dsw-alias-bg-module-platform: var(--dsw-static-neutral-bluish-60) !important;
  --dsw-alias-border-l1: var(--dsw-static-neutral-bluish-100) !important;
  --dsw-alias-border-l2: var(--dsw-static-neutral-bluish-150) !important;
  --dsw-alias-border-l3: var(--dsw-static-neutral-bluish-200) !important;
  --dsw-alias-border-l4: var(--dsw-static-neutral-bluish-300) !important;
  --dsw-alias-label-primary: var(--dsw-static-neutral-bluish-1000) !important;
  --dsw-alias-label-secondary: var(--dsw-static-neutral-bluish-700) !important;
  --dsw-alias-label-tertiary: var(--dsw-static-neutral-bluish-600) !important;
  --dsw-alias-label-caption: var(--dsw-static-neutral-bluish-500) !important;
  --dsw-alias-label-primary-foreground: var(--dsw-static-neutral-bluish-00) !important;
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 5%, transparent) !important;
  --dsw-alias-interactive-bg-active: color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 8%, transparent) !important;
  --dsw-alias-interactive-bg-hover-solid: var(--dsw-static-neutral-bluish-75) !important;
  --dsw-alias-state-business-primary: var(--dsw-static-deepseek-500) !important;
  --dsw-alias-state-business-secondary: var(--dsw-static-deepseek-600) !important;
  --dsw-alias-state-business-tertiary: var(--dsw-static-deepseek-50) !important;
  --dsw-alias-state-success-primary: var(--dsw-static-green-500) !important;
  --dsw-alias-state-success-tertiary: var(--dsw-static-green-100) !important;
  --dsw-alias-state-warn-primary: var(--dsw-static-amber-600) !important;
  --dsw-alias-state-warn-secondary: var(--dsw-static-amber-500) !important;
  --dsw-alias-state-warn-tertiary: var(--dsw-static-amber-100) !important;
  --dsw-alias-state-error-primary: var(--dsw-static-red-600) !important;
  --dsw-alias-state-error-secondary: var(--dsw-static-red-500) !important;
  --dsw-alias-state-error-tertiary: var(--dsw-static-red-50) !important;
  --dsw-alias-state-idle-primary: var(--dsw-static-neutral-bluish-400) !important;
}
.cu-shell { width: 100%; max-width: 1480px; margin: 0 auto; padding: 20px 28px 56px; box-sizing: border-box; }
.cu-root *, .cu-root *::before, .cu-root *::after { box-sizing: border-box; }
.cu-root button, .cu-root input, .cu-root select, .cu-root textarea { font: inherit; color: inherit; }
.cu-root button { cursor: pointer; }
.cu-root button:disabled { cursor: not-allowed; }
.cu-root :focus-visible { outline: 2px solid var(--cu-focus); outline-offset: 2px; border-radius: 4px; }
.cu-root .cu-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.cu-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--cu-s4); padding: var(--cu-s2) 2px var(--cu-s4); }
.cu-kicker { margin: 0 0 5px; color: var(--cu-info-ink); font-size: var(--cu-fs-xs); font-weight: 650; letter-spacing: .08em; text-transform: uppercase; }
.cu-title { margin: 0; font-size: var(--cu-fs-xl); line-height: 1.2; font-weight: 660; letter-spacing: -.02em; }
.cu-lede { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-sm); max-width: 72ch; }
.cu-runtime { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; flex: 0 0 auto; max-width: 42%; }
.cu-runtime-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 2px 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); white-space: nowrap; }
.cu-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
.cu-dot.is-ok { background: var(--cu-ok); } .cu-dot.is-bad { background: var(--cu-bad); } .cu-dot.is-warn { background: var(--cu-warn); }
.cu-section { margin-top: var(--cu-s4); }
.cu-panel { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-lg); }
.cu-config-head { width: 100%; display: flex; align-items: center; gap: var(--cu-s3); padding: 15px 18px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-lg); background: var(--dsw-alias-bg-layer-1); text-align: left; transition: border-color 160ms ease, background-color 160ms ease; }
.cu-config-head:hover { border-color: var(--dsw-alias-border-l3); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 82%, var(--dsw-static-deepseek-50)); }
.cu-config-head[aria-expanded="true"] { border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
.cu-config-chevron { width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform 180ms ease; }
.cu-config-head[aria-expanded="true"] .cu-config-chevron { transform: rotate(90deg); }
.cu-config-titlewrap { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.cu-config-title { font-size: var(--cu-fs-md); font-weight: 650; letter-spacing: -.005em; }
.cu-config-summary { color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-config-toggle-label { color: var(--cu-info-ink); font-size: var(--cu-fs-xs); font-weight: 550; white-space: nowrap; flex: none; }
.cu-config-body { border: 1px solid var(--dsw-alias-border-l2); border-top: 0; border-radius: 0 0 var(--cu-r-lg) var(--cu-r-lg); background: var(--dsw-alias-bg-layer-1); padding: 18px; animation: cu-reveal 190ms ease both; }
.cu-panel-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--cu-s3); flex-wrap: wrap; }
.cu-h3 { margin: 0; font-size: var(--cu-fs-md); font-weight: 650; }
.cu-subtle { color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); }
.cu-question-list { display: flex; flex-direction: column; gap: 8px; margin: 10px 0 16px; }
.cu-question { display: flex; align-items: center; gap: 12px; padding: 11px 13px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-md); background: var(--dsw-alias-bg-layer-1); transition: background-color 160ms ease, border-color 160ms ease; }
.cu-question:hover { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); }
.cu-question.is-off { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.cu-question-main { flex: 1 1 auto; min-width: 0; }
.cu-question-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: var(--cu-fs-md); font-weight: 620; }
.cu-question-meta { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-question-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; justify-content: flex-end; flex: 0 0 auto; }
.cu-chip { display: inline-flex; align-items: center; gap: 4px; min-height: 22px; padding: 1px 8px; border: 1px solid transparent; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-weight: 500; line-height: 1.45; white-space: nowrap; }
.cu-chip.is-open { background: var(--cu-warn-bg); color: var(--cu-warn-ink); border-color: color-mix(in srgb, var(--dsw-static-amber-500) 28%, transparent); }
.cu-chip.is-ok { background: var(--cu-ok-bg); color: var(--cu-ok-ink); border-color: color-mix(in srgb, var(--dsw-static-green-500) 26%, transparent); }
.cu-chip.is-bad { background: var(--cu-bad-bg); color: var(--cu-bad-ink); border-color: color-mix(in srgb, var(--dsw-static-red-600) 24%, transparent); }
.cu-chip.is-warn { background: var(--cu-warn-bg); color: var(--cu-warn-ink); }
.cu-chip.is-info { background: var(--cu-info-bg); color: var(--cu-info-ink); }
.cu-chip.is-plain { background: transparent; border-color: var(--dsw-alias-border-l2); }
.cu-chip.is-busy { background: var(--cu-info-bg); color: var(--cu-info-ink); }
.cu-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; padding: 6px 13px; border-radius: var(--cu-r-sm); border: 1px solid var(--dsw-alias-border-l3); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-sm); font-weight: 560; white-space: nowrap; transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, opacity 160ms ease; }
.cu-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); border-color: var(--dsw-alias-border-l4); }
.cu-btn:disabled { opacity: .48; }
.cu-btn.is-primary { background: var(--dsw-static-deepseek-500); border-color: var(--dsw-static-deepseek-500); color: var(--dsw-static-neutral-bluish-00); }
.cu-btn.is-primary:hover:not(:disabled) { background: var(--dsw-static-deepseek-600); border-color: var(--dsw-static-deepseek-600); }
.cu-btn.is-danger { color: var(--cu-bad-ink); border-color: color-mix(in srgb, var(--dsw-static-red-600) 30%, var(--dsw-alias-border-l2)); background: var(--dsw-alias-bg-layer-1); }
.cu-btn.is-danger:hover:not(:disabled) { background: var(--cu-bad-bg); border-color: var(--dsw-static-red-500); }
.cu-btn.is-ghost { border-color: transparent; background: transparent; color: var(--dsw-alias-label-secondary); }
.cu-btn.is-ghost:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.cu-btn.is-small { min-height: 32px; padding: 3px 9px; font-size: var(--cu-fs-xs); }
.cu-btn.is-link { border-color: transparent; background: transparent; color: var(--cu-info-ink); padding-left: 6px; padding-right: 6px; min-height: 32px; }
.cu-btn.is-link:hover:not(:disabled) { background: var(--cu-info-bg); }
.cu-icon-btn { width: 36px; height: 36px; padding: 0; border-radius: var(--cu-r-sm); border: 1px solid transparent; background: transparent; color: var(--dsw-alias-label-secondary); display: inline-flex; align-items: center; justify-content: center; }
.cu-icon-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.cu-icon { width: 16px; height: 16px; flex: none; display: inline-block; }
.cu-config-grid { display: grid; grid-template-columns: minmax(240px, 1.5fr) minmax(150px, .7fr) minmax(150px, .7fr); gap: 14px; padding-top: 15px; border-top: 1px solid var(--dsw-alias-border-l1); }
.cu-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.cu-field-label { font-size: var(--cu-fs-xs); font-weight: 620; color: var(--dsw-alias-label-secondary); }
.cu-field-hint { font-size: var(--cu-fs-xs); color: var(--dsw-alias-label-tertiary); line-height: 1.5; }
.cu-input, .cu-select, .cu-textarea { width: 100%; min-width: 0; min-height: 36px; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 6px 9px; font-size: var(--cu-fs-sm); line-height: 1.45; }
.cu-select { padding-right: 24px; }
.cu-textarea { resize: vertical; min-height: 92px; line-height: 1.6; }
.cu-input:hover, .cu-select:hover, .cu-textarea:hover { border-color: var(--dsw-alias-border-l4); }
.cu-input[readonly], .cu-textarea[readonly] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.cu-warning { display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; margin-top: 8px; border-radius: var(--cu-r-sm); border: 1px solid color-mix(in srgb, var(--dsw-static-amber-500) 32%, transparent); background: var(--cu-warn-bg); color: var(--cu-warn-ink); font-size: var(--cu-fs-xs); line-height: 1.5; overflow-wrap: anywhere; }
.cu-error { display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; margin-top: 8px; border-radius: var(--cu-r-sm); border: 1px solid color-mix(in srgb, var(--dsw-static-red-600) 28%, transparent); background: var(--cu-bad-bg); color: var(--cu-bad-ink); font-size: var(--cu-fs-xs); line-height: 1.5; overflow-wrap: anywhere; }
.cu-exec { margin-top: var(--cu-s5); }
.cu-exec-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--cu-s3); flex-wrap: wrap; margin-bottom: 10px; }
.cu-exec-title { margin: 0; font-size: var(--cu-fs-lg); font-weight: 660; letter-spacing: -.01em; }
.cu-controlbar { display: flex; align-items: flex-start; gap: 14px; padding: 16px 18px; flex-wrap: wrap; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-lg); position: relative; z-index: 3; }
.cu-model-picker { position: relative; flex: 1 1 420px; min-width: 0; }
.cu-model-button { width: 100%; min-height: 44px; display: flex; align-items: center; gap: 8px; text-align: left; padding: 5px 10px; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-md); background: var(--dsw-alias-bg-layer-1); }
.cu-model-button:hover { border-color: var(--dsw-alias-border-l4); }
.cu-model-picked { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; flex: 1 1 auto; min-width: 0; }
.cu-picked-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; background: var(--cu-info-bg); color: var(--cu-info-ink); font-size: var(--cu-fs-xs); font-weight: 560; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-picked-placeholder { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-sm); padding-left: 3px; }
.cu-caret { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1; flex: none; }
.cu-popover { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 20; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-md); background: var(--dsw-alias-bg-overlay); box-shadow: 0 10px 30px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 16%, transparent), 0 1px 3px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 8%, transparent); padding: 10px; animation: cu-reveal 160ms ease both; max-height: min(420px, 58vh); overflow-y: auto; }
.cu-search-input { width: 100%; min-height: 36px; padding: 6px 10px; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); font-size: var(--cu-fs-sm); }
.cu-model-list { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; }
.cu-model-row { display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 5px 7px; border-radius: var(--cu-r-sm); flex-wrap: wrap; }
.cu-model-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
.cu-model-check { display: flex; align-items: center; gap: 8px; flex: 1 1 190px; min-width: 0; cursor: pointer; }
.cu-model-check input { width: 16px; height: 16px; accent-color: var(--dsw-static-deepseek-500); flex: none; cursor: pointer; }
.cu-model-name { font-size: var(--cu-fs-sm); font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-model-provider { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); white-space: nowrap; }
.cu-model-row .cu-select { width: auto; min-width: 108px; min-height: 32px; padding: 3px 24px 3px 8px; font-size: var(--cu-fs-xs); flex: 0 1 auto; }
.cu-model-picker-foot { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.cu-model-empty { padding: 14px 6px; color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-sm); }
.cu-start-wrap { display: flex; flex-direction: column; align-items: flex-start; gap: 5px; flex: 0 0 auto; min-width: 156px; padding-top: calc(var(--cu-fs-xs) * 1.55 + 5px); }
.cu-start-wrap > .cu-btn { min-height: 44px; min-width: 116px; }
.cu-start-reason { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); line-height: 1.4; max-width: 230px; }
.cu-start-reason.is-warn { color: var(--cu-warn-ink); }
.cu-run-list { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
.cu-run { border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-lg); background: var(--dsw-alias-bg-layer-1); overflow: hidden; transition: border-color 180ms ease; }
.cu-run.is-expanded { border-color: var(--dsw-alias-border-l3); }
.cu-run.is-active { border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 46%, var(--dsw-alias-border-l2)); }
.cu-run-head { display: flex; align-items: flex-start; gap: 12px; padding: 13px 16px; }
.cu-run-toggle { flex: 1 1 auto; min-width: 0; display: flex; align-items: flex-start; text-align: left; gap: 10px; padding: 0; border: 0; background: transparent; }
.cu-run-toggle .cu-config-chevron { margin-top: 1px; transition: transform 180ms ease; }
.cu-run-toggle[aria-expanded="true"] .cu-config-chevron { transform: rotate(90deg); }
.cu-run-titlewrap { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.cu-run-titleline { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.cu-run-time { font-size: var(--cu-fs-md); font-weight: 650; letter-spacing: -.005em; }
.cu-run-models { color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-run-summary-line { display: flex; flex-wrap: wrap; gap: 5px; }
.cu-run-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px; flex: 0 1 auto; max-width: 48%; }
.cu-run-body { border-top: 1px solid var(--dsw-alias-border-l1); padding: 16px; animation: cu-reveal 190ms ease both; }
.cu-run-error { margin-bottom: 10px; }
.cu-counts { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.cu-stat { display: inline-flex; align-items: baseline; gap: 5px; padding: 3px 9px; border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-variant-numeric: tabular-nums; }
.cu-stat strong { color: var(--dsw-alias-label-primary); font-weight: 650; font-size: var(--cu-fs-sm); }
.cu-matrix-wrap { margin-bottom: 14px; overflow-x: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-md); }
.cu-matrix { width: 100%; min-width: 520px; border-collapse: collapse; font-size: var(--cu-fs-xs); }
.cu-matrix th { padding: 8px 10px; text-align: left; vertical-align: bottom; border-bottom: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-weight: 600; white-space: nowrap; }
.cu-matrix td { padding: 8px 10px; vertical-align: middle; border-top: 1px solid var(--dsw-alias-border-l1); }
.cu-matrix tbody tr:first-child td { border-top: 0; }
.cu-matrix .cu-matrix-model { font-weight: 600; white-space: nowrap; max-width: 230px; overflow: hidden; text-overflow: ellipsis; }
.cu-matrix-model-cell { display: flex; flex-direction: column; gap: 2px; min-width: 120px; }
.cu-matrix-model-cell .cu-subtle { font-weight: 400; }
.cu-matrix-cell { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.cu-thumb { display: block; max-width: 112px; max-height: 76px; width: auto; height: auto; border-radius: 4px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-static-neutral-bluish-00); cursor: zoom-in; padding: 0; }
.cu-matrix-audit { white-space: nowrap; }
.cu-lane-tabs { display: flex; gap: 6px; overflow-x: auto; margin: 0 0 10px; padding-bottom: 2px; }
.cu-lane-tab { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; flex: 0 0 auto; max-width: 100%; padding: 5px 11px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-sm); font-weight: 560; }
.cu-lane-tab[aria-selected="true"] { border-color: var(--dsw-static-deepseek-500); background: var(--cu-info-bg); color: var(--cu-info-ink); }
.cu-lane-tab .cu-dot { width: 6px; height: 6px; }
.cu-lanes { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(340px, 1fr); gap: 12px; align-items: start; overflow-x: auto; padding-bottom: 3px; }
.cu-lanes.is-narrow { display: block; overflow: visible; }
.cu-lane { min-width: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-md); background: var(--dsw-alias-bg-layer-1); overflow: hidden; display: flex; flex-direction: column; }
.cu-lane-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 11px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
.cu-lane-who { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.cu-lane-model { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: var(--cu-fs-md); font-weight: 660; overflow-wrap: anywhere; }
.cu-lane-sub { display: flex; flex-wrap: wrap; gap: 5px; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-variant-numeric: tabular-nums; }
.cu-lane-scroll { max-height: min(68vh, 740px); overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; scrollbar-gutter: stable; }
.cu-lane-return { position: sticky; bottom: 6px; align-self: center; z-index: 4; margin-top: -42px; box-shadow: 0 3px 10px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 16%, transparent); animation: cu-reveal 160ms ease both; }
.cu-lane-empty { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); padding: 10px 2px; }
.cu-attempt + .cu-attempt { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 12px; }
.cu-attempt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.cu-attempt-title { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: var(--cu-fs-sm); font-weight: 650; }
.cu-attempt-id { color: var(--dsw-alias-label-caption); font-family: var(--cu-mono); font-size: 11px; }
.cu-attempt-step { margin-top: 8px; padding-left: 10px; border-left: 2px solid var(--dsw-alias-border-l2); animation: cu-reveal 170ms ease both; scroll-margin-top: 12px; border-radius: 2px; }
.cu-attempt-step.is-highlight { border-left-color: var(--dsw-static-deepseek-500); background: color-mix(in srgb, var(--dsw-static-deepseek-50) 60%, transparent); }
.cu-step-meta { display: flex; align-items: center; gap: 6px; margin-bottom: 3px; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; }
.cu-step-kind { font-weight: 600; letter-spacing: .02em; }
.cu-reasoning { border: 1px dashed var(--dsw-alias-border-l3); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2); padding: 8px 10px; margin: 4px 0 7px; }
.cu-reasoning-label { display: flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; margin-bottom: 4px; }
.cu-reasoning-body { white-space: pre-wrap; overflow-wrap: anywhere; font-size: var(--cu-fs-xs); line-height: 1.68; color: var(--dsw-alias-label-secondary); max-height: 260px; overflow-y: auto; }
.cu-reasoning.is-live { border-style: solid; border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 32%, var(--dsw-alias-border-l2)); }
.cu-pulse { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-static-deepseek-500); animation: cu-pulse 1.2s ease-in-out infinite; }
.cu-reply-text { white-space: pre-wrap; overflow-wrap: anywhere; font-size: var(--cu-fs-sm); line-height: 1.65; margin: 4px 0; }
.cu-no-reasoning { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); margin: 2px 0 6px; }
.cu-tool { border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
.cu-tool-head { width: 100%; min-height: 36px; display: flex; align-items: center; gap: 7px; padding: 5px 8px; border: 0; background: transparent; text-align: left; }
.cu-tool-head:hover { background: var(--dsw-alias-bg-layer-2); }
.cu-tool-head .cu-caret { transition: transform 160ms ease; }
.cu-tool-head[aria-expanded="true"] .cu-caret { transform: rotate(90deg); }
.cu-tool-glyph { color: var(--dsw-alias-label-tertiary); flex: none; display: inline-flex; }
.cu-tool-label { font-size: var(--cu-fs-xs); font-weight: 650; white-space: nowrap; flex: none; }
.cu-tool-summary { flex: 1 1 auto; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-family: var(--cu-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-tool-status { flex: none; }
.cu-tool-body { padding: 8px 10px 10px; border-top: 1px solid var(--dsw-alias-border-l1); animation: cu-reveal 170ms ease both; }
.cu-tool-section { margin-top: 7px; }
.cu-tool-section:first-child { margin-top: 0; }
.cu-tool-section-label { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; margin-bottom: 2px; }
.cu-pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; font-family: var(--cu-mono); font-size: 11px; line-height: 1.6; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 4px; padding: 7px 8px; max-height: 260px; overflow-y: auto; color: var(--dsw-alias-label-primary); }
.cu-kv { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.cu-kv span { overflow-wrap: anywhere; }
.cu-changes { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; font-family: var(--cu-mono); font-size: 11px; }
.cu-changes li { overflow-wrap: anywhere; } .cu-changes .is-created { color: var(--cu-ok-ink); } .cu-changes .is-modified { color: var(--cu-warn-ink); } .cu-changes .is-deleted { color: var(--cu-bad-ink); }
.cu-shot { display: block; width: 100%; max-width: 100%; height: auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-static-neutral-bluish-00); margin-top: 6px; cursor: zoom-in; }
.cu-artifacts { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
.cu-artifact-link { display: inline-flex; align-items: center; min-height: 30px; padding: 3px 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--cu-info-ink); font-size: var(--cu-fs-xs); text-decoration: none; }
.cu-artifact-link:hover { background: var(--cu-info-bg); }
.cu-grade { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 9px; margin-top: 7px; padding: 8px 10px; border-radius: var(--cu-r-sm); border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); font-size: var(--cu-fs-xs); }
.cu-grade.is-ok { border-color: color-mix(in srgb, var(--dsw-static-green-500) 34%, transparent); background: var(--cu-ok-bg); color: var(--cu-ok-ink); }
.cu-grade.is-bad { border-color: color-mix(in srgb, var(--dsw-static-red-600) 26%, transparent); background: var(--cu-bad-bg); color: var(--cu-bad-ink); }
.cu-grade.is-warn { border-color: color-mix(in srgb, var(--dsw-static-amber-500) 32%, transparent); background: var(--cu-warn-bg); color: var(--cu-warn-ink); }
.cu-grade strong { font-weight: 680; white-space: nowrap; } .cu-grade .cu-grade-reason { color: inherit; opacity: .88; overflow-wrap: anywhere; }
.cu-grade-artifact { margin-top: 6px; }
.cu-caps-list { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.cu-caps-list .cu-chip { min-height: 20px; padding: 0 6px; font-size: 11px; border-radius: var(--cu-r-sm); }
.cu-caps-list .is-granted { background: var(--cu-ok-bg); color: var(--cu-ok-ink); }
.cu-caps-list .is-missing { color: var(--dsw-alias-label-caption); text-decoration: line-through; }
.cu-audit { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--dsw-alias-border-l3); }
.cu-audit-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.cu-audit-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: var(--cu-fs-sm); font-weight: 650; }
.cu-verdict { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; font-size: var(--cu-fs-xs); font-weight: 620; border: 1px solid transparent; white-space: nowrap; }
.cu-verdict.is-valid { color: var(--cu-ok-ink); background: var(--cu-ok-bg); border-color: color-mix(in srgb, var(--dsw-static-green-500) 28%, transparent); }
.cu-verdict.is-invalid { color: var(--cu-bad-ink); background: var(--cu-bad-bg); border-color: color-mix(in srgb, var(--dsw-static-red-500) 35%, transparent); }
.cu-verdict.is-pending { color: var(--cu-warn-ink); background: var(--cu-warn-bg); border-color: color-mix(in srgb, var(--dsw-static-amber-500) 28%, transparent); }
.cu-audit-summary { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; white-space: pre-wrap; }
.cu-audit-meta { display: flex; flex-wrap: wrap; gap: 5px 10px; margin-top: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.cu-violation { margin-top: 8px; padding: 8px 10px; border-radius: var(--cu-r-sm); border: 1px solid color-mix(in srgb, var(--dsw-static-red-500) 30%, transparent); background: var(--cu-bad-bg); }
.cu-violation-head { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; font-size: var(--cu-fs-xs); font-weight: 650; color: var(--cu-bad-ink); }
.cu-violation-reason { margin: 4px 0 0; color: var(--cu-bad-ink); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-rule-text { color: var(--dsw-alias-label-secondary); font-weight: 450; font-size: 11px; overflow-wrap: anywhere; }
.cu-evidence-list { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-top: 5px; }
.cu-evidence-btn { display: block; text-align: left; max-width: 100%; border: 1px solid color-mix(in srgb, var(--dsw-static-red-500) 25%, var(--dsw-alias-border-l2)); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 5px 7px; font-size: 11px; overflow-wrap: anywhere; }
.cu-evidence-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.cu-evidence-btn code { font-family: var(--cu-mono); color: var(--cu-info-ink); margin-right: 4px; }
.cu-evidence-quote { display: block; color: var(--dsw-alias-label-secondary); margin-top: 2px; white-space: pre-wrap; }
.cu-audit-history { margin-top: 8px; display: flex; flex-direction: column; gap: 5px; }
.cu-audit-old { padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
.cu-audit-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 7px; }
.cu-review-history { margin-top: 7px; display: flex; flex-direction: column; gap: 4px; }
.cu-review-entry { font-size: 11px; color: var(--dsw-alias-label-secondary); border-left: 2px solid var(--dsw-alias-border-l3); padding-left: 7px; overflow-wrap: anywhere; }
.cu-modal-backdrop { position: fixed; inset: 0; z-index: 90; background: color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 32%, transparent); display: flex; align-items: flex-start; justify-content: center; padding: 6vh 16px 24px; overflow-y: auto; }
.cu-modal { width: min(720px, 100%); background: var(--dsw-alias-bg-overlay); border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-lg); box-shadow: 0 20px 55px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 22%, transparent); outline: none; animation: cu-reveal 190ms ease both; }
.cu-modal.is-wide { width: min(960px, 100%); }
.cu-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.cu-modal-title { margin: 0; font-size: var(--cu-fs-lg); font-weight: 660; }
.cu-modal-sub { margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-modal-body { padding: 14px 18px; display: flex; flex-direction: column; gap: 12px; }
.cu-modal-foot { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 11px 18px 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
.cu-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.cu-choice-row { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; min-height: 36px; }
.cu-checkbox-label { display: inline-flex; align-items: center; gap: 6px; font-size: var(--cu-fs-sm); cursor: pointer; min-height: 36px; }
.cu-checkbox-label input { width: 16px; height: 16px; accent-color: var(--dsw-static-deepseek-500); }
.cu-override-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; margin-top: 6px; }
.cu-override { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); min-width: 0; }
.cu-override-label { font-size: var(--cu-fs-xs); color: var(--dsw-alias-label-secondary); min-width: 0; overflow-wrap: anywhere; }
.cu-override .cu-select { width: auto; min-width: 112px; padding: 3px 22px 3px 7px; min-height: 32px; font-size: 11px; }
.cu-effective { padding: 9px 11px; border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); }
.cu-effective-title { color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); margin-bottom: 3px; }
.cu-question-prompt { white-space: pre-wrap; overflow-wrap: anywhere; font-family: var(--cu-cjk); font-size: var(--cu-fs-sm); line-height: 1.7; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-sm); padding: 10px 12px; max-height: 260px; overflow-y: auto; }
.cu-notice { padding: 9px 11px; border-radius: var(--cu-r-sm); background: var(--cu-info-bg); color: var(--cu-info-ink); font-size: var(--cu-fs-xs); overflow-wrap: anywhere; }
.cu-empty { padding: 26px 18px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-sm); border: 1px dashed var(--dsw-alias-border-l3); border-radius: var(--cu-r-lg); background: var(--dsw-alias-bg-layer-1); }
.cu-empty strong { display: block; color: var(--dsw-alias-label-primary); margin-bottom: 4px; font-weight: 620; }
.cu-loading { padding: 30px 4px; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-sm); }
.cu-more { display: flex; justify-content: center; padding: 14px 0 0; }
.cu-image-modal { display: block; max-width: 100%; height: auto; margin: 0 auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-static-neutral-bluish-00); }
.cu-tabs-inline { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.cu-inline-tab { min-height: 32px; padding: 3px 10px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); border-radius: 999px; font-size: var(--cu-fs-xs); color: var(--dsw-alias-label-secondary); }
.cu-inline-tab[aria-pressed="true"] { border-color: var(--dsw-static-deepseek-500); color: var(--cu-info-ink); background: var(--cu-info-bg); }
.cu-footer-note { margin: 14px 2px 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.6; }
/* ── 2026-12-25 interaction pass: spacing, grouped models, standard pickers ── */
.cu-question-add { margin-top: -6px; padding: 0 0 16px; }
.cu-controlbar { display: flex; flex-direction: column; align-items: stretch; gap: 14px; padding: 16px 18px; }
.cu-test-question { width: 100%; max-width: 640px; gap: 6px; }
.cu-test-question .cu-pick-trigger { min-height: 40px; }
.cu-audit-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(124px, 148px); gap: 8px; align-items: end; min-width: 0; }
.cu-audit-part { display: flex; flex-direction: column; gap: 5px; min-width: 0; }

/* Every former native select is this one control: the standard board picker
   card, with a search field, check-marked rows, border trigger and caret. */
.cu-pick-trigger {
  width: 100%; min-width: 0; min-height: 36px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 10px; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-sm);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); text-align: left;
  font-size: var(--cu-fs-sm); line-height: 1.45; transition: border-color 160ms ease, box-shadow 160ms ease, background 160ms ease;
}
.cu-pick-trigger:hover:not(:disabled) { border-color: var(--dsw-alias-border-l4); }
.cu-pick-trigger.is-open, .cu-pick-trigger:focus-visible { border-color: var(--dsw-static-deepseek-500); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-static-deepseek-500) 18%, transparent); }
.cu-pick-trigger:disabled { opacity: .56; cursor: not-allowed; background: var(--dsw-alias-bg-layer-2); }
.cu-pick-trigger.is-compact { width: auto; min-width: 112px; max-width: 100%; min-height: 32px; padding: 4px 8px; font-size: var(--cu-fs-xs); background: var(--dsw-alias-bg-layer-1); }
.cu-pick-current { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 auto; }
.cu-pick-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 540; }
.cu-pick-placeholder { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-weight: 450; }
.cu-pick-chips { min-width: 0; flex: 1 1 auto; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.cu-pick-chip { display: inline-flex; align-items: center; max-width: 100%; min-height: 23px; padding: 1px 8px; border-radius: 999px; background: var(--cu-info-bg); color: var(--cu-info-ink); font-size: var(--cu-fs-xs); font-weight: 570; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-pick-trigger .cu-caret { flex: none; width: 0; height: 0; overflow: hidden; border-left: 4px solid transparent; border-right: 4px solid transparent; border-top: 5px solid var(--dsw-alias-label-tertiary); color: transparent; font-size: 0; line-height: 0; transition: transform 160ms ease, border-top-color 160ms ease; }
.cu-pick-trigger:hover:not(:disabled) .cu-caret { border-top-color: var(--dsw-alias-label-secondary); }
.cu-pick-trigger.is-open .cu-caret { transform: rotate(180deg); }
/* Portaled into the checkup root (not body) so it keeps the theme quarantine.
   It shares the standard .db-popup / .db-popup-row card, only wider/taller as
   the workbench controls need. */
.cu-pick-pop.db-popup {
  position: fixed; display: flex; flex-direction: column; z-index: 140; max-width: none; margin: 0; padding: 6px; overflow: hidden; border: 1px solid var(--dsw-alias-border-l3); border-radius: var(--cu-r-md);
  background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); backdrop-filter: none; -webkit-backdrop-filter: none;
  box-shadow: 0 14px 36px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 18%, transparent), 0 2px 6px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 7%, transparent);
  animation: cu-reveal 150ms ease both; overscroll-behavior: contain;
}
.cu-pick-pop .cu-pick-search { flex: none; display: flex; align-items: center; gap: 7px; min-height: 36px; margin: 0 0 4px; padding: 5px 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-tertiary); }
.cu-pick-pop .cu-pick-search:focus-within { border-color: var(--dsw-static-deepseek-500); }
.cu-pick-pop .cu-pick-search svg { flex: none; opacity: .75; }
.cu-pick-pop .cu-pick-search input { flex: 1 1 auto; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-sm); line-height: 1.5; }
.cu-pick-pop .cu-pick-search input::placeholder { color: var(--dsw-alias-label-tertiary); }
.cu-pick-pop .cu-pick-search button { flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 999px; background: transparent; color: var(--dsw-alias-label-tertiary); font-size: 16px; line-height: 1; cursor: pointer; }
.cu-pick-pop .cu-pick-search button:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.cu-pick-pop .db-popup-list { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.cu-pick-pop .db-popup-row { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 36px; padding: 6px 8px; border: 0; border-radius: var(--cu-r-sm); background: transparent; color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-sm); line-height: 1.45; text-align: left; cursor: pointer; }
.cu-pick-pop .db-popup-row:hover:not(:disabled), .cu-pick-pop .db-popup-row.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.cu-pick-pop .db-popup-row:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; opacity: .66; }
.cu-pick-pop .db-popup-check { flex: none; width: 14px; color: var(--cu-info-ink); font-size: 12px; font-weight: 700; text-align: center; }
.cu-pick-pop .db-popup-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.cu-pick-pop .db-popup-title { display: flex; align-items: center; gap: 5px; min-width: 0; }
.cu-pick-pop .db-popup-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 540; }
.cu-pick-pop .db-popup-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); font-weight: 400; }
.cu-pick-pop .db-popup-meta { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); font-weight: 450; }
.cu-pick-pop .db-popup-empty { padding: 16px 8px; color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); text-align: center; }
.cu-pick-pop .db-popup-hint { flex: none; margin-top: 4px; padding: 6px 6px 2px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.45; }
.cu-root .db-model-badge { flex: none; display: inline-flex; align-items: center; max-width: 100%; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 520; line-height: 17px; white-space: nowrap; }
.cu-root .db-model-badge.is-neutral { background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); }
.cu-root .db-model-badge.is-info { background: var(--cu-info-bg); color: var(--cu-info-ink); }
.cu-root .db-model-badge.is-success { background: var(--cu-ok-bg); color: var(--cu-ok-ink); }
.cu-root .db-model-badge.is-warning { background: var(--cu-warn-bg); color: var(--cu-warn-ink); }

/* Add-model flow: stage 1 model → stage 2 reasoning effort. */
.cu-add-pop.db-popup { padding: 10px; }
.cu-add-head { flex: none; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; padding: 2px 4px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.cu-add-title { font-size: var(--cu-fs-sm); font-weight: 680; color: var(--dsw-alias-label-primary); }
.cu-add-steps { display: flex; align-items: center; gap: 5px; font-size: 11px; min-width: 0; }
.cu-add-step { display: inline-flex; align-items: center; min-height: 23px; padding: 2px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.cu-add-step.is-current { background: var(--cu-info-bg); color: var(--cu-info-ink); font-weight: 620; }
.cu-add-step.is-done { background: var(--cu-ok-bg); color: var(--cu-ok-ink); }
.cu-add-arrow { color: var(--dsw-alias-label-tertiary); }
.cu-add-pop .cu-pick-search { margin: 8px 0 6px; }
.cu-add-picked { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2); }
.cu-add-picked-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.cu-add-picked .db-popup-title { display: flex; align-items: center; gap: 5px; min-width: 0; }
.cu-add-picked .db-popup-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--cu-fs-sm); font-weight: 600; }
.cu-add-picked .db-popup-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.cu-add-question { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.45; }
.cu-add-change { flex: none; min-height: 32px; padding: 3px 8px; }
.cu-add-note { margin: 2px 4px 6px; padding: 7px 9px; border-radius: var(--cu-r-sm); background: var(--cu-warn-bg); color: var(--cu-warn-ink); font-size: 11px; line-height: 1.5; }
.cu-add-pop .cu-pick-hint { margin-top: 5px; }

/* Tested models: a hand-built group rather than an inline multi-select. */
.cu-model-group { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-md); background: var(--dsw-alias-bg-layer-2); }
.cu-model-group-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
.cu-model-group-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cu-model-group-title { color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-weight: 620; }
.cu-model-group-hint { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); line-height: 1.5; }
.cu-model-count { flex: none; display: inline-flex; align-items: center; min-height: 24px; padding: 2px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cu-model-emptybox { min-height: 68px; display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px dashed var(--dsw-alias-border-l3); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-tertiary); }
.cu-model-emptybox > svg { flex: none; opacity: .75; }
.cu-model-emptybox strong { display: block; margin-bottom: 2px; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-sm); font-weight: 620; }
.cu-model-emptybox span { display: block; font-size: var(--cu-fs-xs); line-height: 1.5; }
/* Explicit tracks (not auto-fill): an auto-fill grid's intrinsic block size can
   assume fewer columns inside the column-flex control bar and reserve a
   phantom second row under the hand-added entries. */
.cu-model-entries { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.cu-model-card { position: relative; min-width: 0; display: flex; flex-direction: column; gap: 5px; padding: 10px 44px 10px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-1); transition: border-color 160ms ease; }
.cu-model-card:hover { border-color: var(--dsw-alias-border-l3); }
.cu-model-card-remove { position: absolute; top: 2px; right: 2px; width: 36px; height: 36px; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: var(--cu-r-sm); background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; transition: background 160ms ease, color 160ms ease; }
.cu-model-card-remove:hover { background: var(--cu-bad-bg); color: var(--cu-bad-ink); }
.cu-model-card-top { display: flex; align-items: center; gap: 6px; min-width: 0; }
.cu-model-card-index { flex: none; color: var(--dsw-alias-label-caption); font-family: var(--cu-mono); font-size: 10px; font-weight: 600; letter-spacing: .02em; }
.cu-model-card-title { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; }
.cu-model-card-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-sm); font-weight: 650; }
.cu-model-card-provider { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.45; }
.cu-model-card-effort { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 3px; min-width: 0; }
.cu-model-card-effort-label { flex: none; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 560; }
.cu-model-card-effort .cu-pick-trigger.is-compact { flex: 1 1 116px; width: auto; min-width: 0; min-height: 34px; }
.cu-model-addbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; padding-top: 10px; border-top: 1px dashed var(--dsw-alias-border-l2); }
.cu-add-model-btn { min-height: 36px; padding: 6px 12px; border-color: var(--dsw-alias-border-l3); background: var(--dsw-alias-bg-layer-1); font-weight: 570; }
.cu-add-model-btn:disabled { opacity: .5; }
.cu-model-addhint { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-xs); line-height: 1.45; }
.cu-model-addhint.is-limit { color: var(--cu-warn-ink); }
.cu-override .cu-pick-trigger.is-compact { flex: none; min-width: 112px; }
.cu-start-row { display: flex; justify-content: flex-end; align-items: flex-start; gap: 10px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
.cu-start-row .cu-start-wrap { flex: 0 1 auto; min-width: 0; max-width: 100%; align-items: flex-end; padding-top: 0; text-align: right; }
.cu-start-row .cu-start-reason { max-width: min(640px, 80vw); text-align: right; }
@keyframes cu-reveal { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@keyframes cu-pulse { 0%, 100% { opacity: .35; transform: scale(.82); } 50% { opacity: 1; transform: scale(1.05); } }
@media (max-width: 1040px) {
  .cu-config-grid { grid-template-columns: 1fr 1fr; }
  .cu-config-grid > :first-child { grid-column: 1 / -1; }
}
@media (max-width: 900px) {
  .cu-shell { padding: 14px 16px 44px; }
  .cu-hero { flex-direction: column; align-items: flex-start; gap: 8px; }
  .cu-runtime { max-width: 100%; justify-content: flex-start; }
  .cu-run-head { flex-wrap: wrap; padding: 12px; }
  .cu-run-actions { max-width: 100%; justify-content: flex-start; }
  .cu-run-body { padding: 12px; }
  .cu-question { align-items: flex-start; flex-wrap: wrap; }
  .cu-question-actions { width: 100%; justify-content: flex-start; }
  .cu-controlbar { padding: 12px; gap: 10px; }
  .cu-model-picker { flex-basis: 100%; }
  .cu-start-wrap { flex: 1 1 100%; min-width: 0; flex-direction: row; align-items: center; flex-wrap: wrap; gap: 10px; padding-top: 0; }
  .cu-start-reason { max-width: none; flex: 1 1 160px; }
  .cu-form-row, .cu-override-grid { grid-template-columns: 1fr; }
  .cu-lane-scroll { max-height: min(64vh, 620px); }
  .cu-modal-backdrop { padding: 12px 8px 16px; }
  .cu-config-body { padding: 12px; }
  .cu-config-head { padding: 12px; }
}
@media (max-width: 520px) {
  .cu-title { font-size: 23px; }
  .cu-config-grid { grid-template-columns: 1fr; }
  .cu-matrix { min-width: 500px; }
  .cu-chip { white-space: normal; }
  .cu-run-time { font-size: var(--cu-fs-sm); }
  .cu-btn { padding-left: 10px; padding-right: 10px; }
  .cu-modal-head, .cu-modal-body, .cu-modal-foot { padding-left: 12px; padding-right: 12px; }
}
@media (max-width: 1100px) {
  .cu-model-entries { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .cu-model-entries { grid-template-columns: 1fr; }
  .cu-start-row { justify-content: flex-start; }
  .cu-start-row .cu-start-wrap { flex: 1 1 100%; min-width: 0; flex-direction: column; align-items: flex-start; flex-wrap: nowrap; gap: 5px; padding-top: 0; text-align: left; }
  .cu-start-row .cu-start-reason { max-width: none; flex: none; text-align: left; }
}
@media (max-width: 520px) {
  .cu-audit-row { grid-template-columns: 1fr; }
  .cu-test-question { max-width: none; }
  .cu-model-group { padding: 10px; }
  .cu-add-pop.db-popup { padding: 8px; }
  .cu-add-head { align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .cu-root *, .cu-root *::before, .cu-root *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}

/* ── 2026-12-25 result-first lane ─────────────────────────────────────
   Each attempt leads with its deliverable, then one quiet process box.
   Inside that box every piece of evidence is a compact, independently
   expandable row. Only the process viewport follows live output; the lane
   itself no longer auto-scrolls its result out of view. */
.cu-lane-scroll { max-height: none; overflow: visible; scrollbar-gutter: auto; gap: 14px; }
.cu-result {
  min-width: 0; margin-top: 2px; padding: 10px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-md);
  background: var(--dsw-alias-bg-layer-1);
}
.cu-result.is-ok { border-color: color-mix(in srgb, var(--dsw-static-green-500) 32%, var(--dsw-alias-border-l2)); }
.cu-result.is-bad { border-color: color-mix(in srgb, var(--dsw-static-red-600) 26%, var(--dsw-alias-border-l2)); }
.cu-result.is-warn { border-color: color-mix(in srgb, var(--dsw-static-amber-500) 34%, var(--dsw-alias-border-l2)); }
.cu-result-head { display: flex; align-items: baseline; justify-content: space-between; gap: 4px 8px; flex-wrap: wrap; min-width: 0; }
.cu-result-title { color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-sm); font-weight: 660; line-height: 1.4; overflow-wrap: anywhere; }
.cu-result.is-ok .cu-result-title { color: var(--cu-ok-ink); }
.cu-result.is-bad .cu-result-title { color: var(--cu-bad-ink); }
.cu-result.is-warn .cu-result-title { color: var(--cu-warn-ink); }
.cu-result-meta { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cu-result-figure {
  display: block; width: 100%; margin: 8px 0 0; padding: 0; overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm);
  background: var(--dsw-static-neutral-bluish-00); cursor: zoom-in;
  transition: border-color 160ms ease;
}
.cu-result-figure:hover { border-color: var(--dsw-alias-border-l4); }
.cu-result-image { display: block; width: 100%; height: auto; max-height: min(52vh, 420px); object-fit: contain; }
.cu-result-live { margin: 8px 0 0; aspect-ratio: 4 / 3; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--cu-r-sm); background: var(--dsw-static-neutral-bluish-00); }
.cu-result-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.cu-result-open { padding-left: 6px; padding-right: 8px; color: var(--cu-info-ink); }
.cu-result-note { margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: var(--cu-fs-xs); line-height: 1.55; overflow-wrap: anywhere; }
.cu-result.is-visual .cu-result-note { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.cu-result-answer {
  min-width: 0; display: flex; flex-direction: column; gap: 3px; margin-top: 8px; padding: 8px 10px;
  border-radius: var(--cu-r-sm); background: var(--dsw-alias-bg-layer-2);
}
.cu-result-answer-label { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; }
.cu-result-answer-value { color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-xl); line-height: 1.25; font-weight: 680; letter-spacing: -.01em; white-space: pre-wrap; overflow-wrap: anywhere; }
.cu-result-answer-value.is-long { max-height: 180px; overflow-y: auto; font-size: var(--cu-fs-sm); line-height: 1.6; font-weight: 500; letter-spacing: 0; }
.cu-result-missing { color: var(--dsw-alias-label-tertiary); font-size: var(--cu-fs-sm); }
.cu-result-error { margin-top: 4px; margin-bottom: 0; }
.cu-image-error {
  width: 100%; min-height: 96px; display: flex; align-items: center; justify-content: center;
  padding: 12px; border: 1px solid color-mix(in srgb, var(--dsw-static-red-600) 24%, transparent);
  border-radius: var(--cu-r-sm); background: var(--cu-bad-bg); color: var(--cu-bad-ink);
  font-family: var(--cu-cjk); font-size: var(--cu-fs-xs); line-height: 1.55; text-align: center;
}
.cu-image-error.cu-image-modal { min-height: 180px; }
.cu-image-error.cu-thumb { width: 112px; min-width: 96px; min-height: 52px; padding: 4px; font-size: 11px; }
.cu-image-error.cu-shot.is-thumb { width: auto; max-width: 220px; min-height: 72px; }

.cu-process {
  min-width: 0; margin-top: 9px; overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--cu-r-md);
  background: var(--dsw-alias-bg-layer-2);
  transition: border-color 160ms ease;
}
.cu-process.is-open { border-color: var(--dsw-alias-border-l2); }
.cu-process.is-running { border-color: color-mix(in srgb, var(--dsw-static-deepseek-500) 26%, var(--dsw-alias-border-l2)); }
.cu-process-toggle {
  width: 100%; min-height: 34px; display: flex; align-items: center; gap: 6px;
  padding: 5px 9px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); text-align: left;
}
.cu-process-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); }
.cu-process-chevron { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform 160ms ease; }
.cu-process-toggle[aria-expanded="true"] .cu-process-chevron { transform: rotate(90deg); }
.cu-process-title { color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-xs); font-weight: 650; }
.cu-process-count, .cu-process-time { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cu-process-fill { flex: 1 1 auto; min-width: 4px; }
.cu-process-live { display: inline-flex; align-items: center; gap: 4px; color: var(--cu-info-ink); font-size: 11px; font-weight: 560; white-space: nowrap; }
.cu-process-body {
  max-height: min(34vh, 320px); overflow-y: auto; scrollbar-width: thin;
  padding: 5px; border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); animation: cu-reveal 140ms ease both;
}
.cu-process-foot { display: flex; justify-content: center; padding: 0 8px 7px; background: var(--dsw-alias-bg-layer-1); }
.cu-trace-return { min-height: 30px; box-shadow: 0 2px 8px color-mix(in srgb, var(--dsw-static-neutral-bluish-1000) 14%, transparent); }

.cu-trace-entry { min-width: 0; }
.cu-trace-entry + .cu-trace-entry { margin-top: 1px; }
.cu-trace-entry.is-highlight {
  border-radius: var(--cu-r-sm);
  background: color-mix(in srgb, var(--dsw-static-deepseek-50) 78%, transparent);
  box-shadow: inset 2px 0 0 var(--dsw-static-deepseek-500);
}
.cu-trace-row {
  width: 100%; min-height: 32px; display: flex; align-items: center; gap: 6px;
  padding: 4px 6px 4px 4px; border: 0; border-radius: var(--cu-r-sm);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font-size: var(--cu-fs-xs); line-height: 1.45; text-align: left;
}
.cu-trace-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
.cu-trace-row:focus-visible { outline: 2px solid var(--cu-focus); outline-offset: -2px; }
.cu-trace-caret { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform 150ms ease; }
.cu-trace-row[aria-expanded="true"] .cu-trace-caret { transform: rotate(90deg); }
.cu-trace-glyph { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; flex: none; color: var(--dsw-alias-label-tertiary); }
.cu-trace-glyph.is-think { color: var(--cu-info-ink); }
.cu-trace-glyph.is-ok { color: var(--cu-ok-ink); }
.cu-trace-glyph.is-busy { color: var(--cu-info-ink); }
.cu-trace-glyph.is-bad { color: var(--cu-bad); }
.cu-trace-name { flex: none; color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-xs); font-weight: 620; white-space: nowrap; }
.cu-trace-summary { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.cu-trace-summary.is-mono { font-family: var(--cu-mono); font-size: 11px; }
.cu-trace-meta { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 11px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.cu-trace-state { display: inline-flex; align-items: center; gap: 4px; flex: none; font-size: 11px; font-weight: 560; white-space: nowrap; }
.cu-trace-state.is-busy { color: var(--cu-info-ink); }
.cu-trace-state.is-bad { color: var(--cu-bad-ink); }
.cu-trace-state.is-warn { color: var(--cu-warn-ink); }
.cu-trace-detail {
  min-width: 0; margin: 1px 4px 8px 29px; padding: 4px 0 2px 9px;
  border-left: 2px solid var(--dsw-alias-border-l2);
  animation: cu-reveal 140ms ease both;
}
.cu-trace-section { margin-top: 7px; }
.cu-trace-section:first-child { margin-top: 0; }
.cu-trace-section-label, .cu-trace-detail-label { margin-bottom: 3px; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 600; }
.cu-trace-detail-label { margin-bottom: 5px; font-weight: 500; }
.cu-trace-text {
  max-height: 280px; overflow-y: auto; scrollbar-width: thin;
  color: var(--dsw-alias-label-primary); font-size: var(--cu-fs-xs); line-height: 1.68;
  white-space: pre-wrap; overflow-wrap: anywhere;
}
.cu-trace-note { padding: 7px 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.55; overflow-wrap: anywhere; }
.cu-trace-artifacts { margin-top: 6px; }
.cu-trace-shots { display: flex; flex-wrap: wrap; gap: 6px; }
.cu-shot-btn { display: block; max-width: 100%; padding: 0; border: 0; border-radius: var(--cu-r-sm); background: transparent; cursor: zoom-in; }
.cu-shot.is-thumb {
  display: block; width: auto; max-width: min(220px, 100%); max-height: 160px;
  margin-top: 0; object-fit: contain; cursor: zoom-in;
}
.cu-shot-btn:hover .cu-shot.is-thumb { border-color: var(--dsw-alias-border-l4); }
.cu-trace-detail .cu-artifacts { margin-top: 7px; }
@media (max-width: 520px) {
  .cu-result { padding: 9px; }
  .cu-process-body { max-height: min(40vh, 360px); }
  .cu-trace-detail { margin-left: 24px; }
}

/* Deliverables produced inside the model's disposable workspace. Source SVG, raster images, GIF and video all stay viewable. */
.cu-deliverables { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; align-items: flex-start; }
.cu-deliverable { display: inline-flex; flex-direction: column; align-items: flex-start; gap: 4px; max-width: 100%; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.cu-deliverable-media { display: block; max-width: 100%; max-height: 220px; width: auto; height: auto; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: #fff; object-fit: contain; }
.cu-deliverable-name { font-size: 12px; color: var(--dsw-alias-label-secondary); max-width: 240px; overflow-wrap: anywhere; }
.cu-deliverable-video { display: block; width: 100%; max-height: 60vh; border-radius: 10px; background: #000; }
`
