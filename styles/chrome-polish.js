export const CHROME_POLISH_STYLE = `
.snap-card { border-radius: var(--snap-radius-card, 16px); }
.snap-item-card, .snap-entry-wrap, .snap-input-wrap, .snap-input, .snap-select, .snap-textarea, .snap-gs-item { border-radius: var(--snap-radius-ctrl, 12px); }
.snap-btn, .snap-chip, .snap-icon-btn, .snap-micro-chip, .snap-seg, .snap-seg button { border-radius: 999px; }
.snap-root .snap-item-name, .snap-root .snap-entry-name, .snap-card-title {
  font-size: 13.5px !important; font-weight: 600; letter-spacing: .01em;
}
.snap-dashboard-tile, .snap-plan-card {
  background: var(--snap-tile); border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow); border-radius: var(--snap-radius-card, 16px);
}
.snap-dashboard-persona { padding: 11px 13px; min-height: 60px; gap: 10px; }
.snap-dashboard-avatar { flex: 0 0 48px; width: 48px; height: 48px; border-radius: 12px; }
@container snap-panel (max-width: 390px) {
  .snap-dashboard-persona { padding: 9px 10px; gap: 8px; }
  .snap-dashboard-avatar { flex: 0 0 38px; width: 38px; height: 38px; border-radius: 10px; }
}
@container snap-panel (min-width: 680px) {
  .snap-dashboard-avatar,
  .snap-thumb-box { flex: 0 0 52px; width: 52px; height: 52px; border-radius: 12px; }
}
.snap-dashboard-persona-copy strong { font-size: 13.5px; font-weight: 600; letter-spacing: .01em; }
.snap-dashboard-persona-copy small, .snap-dashboard-stat-sub { font-size: 11px; font-weight: 400; color: var(--snap-fine); }
.snap-dashboard-stat { padding: 7px 9px; min-height: 58px; gap: 2px; }
.snap-dashboard-stat-eyebrow { font-size: 11px; font-weight: 500; color: var(--snap-muted); }
.snap-dashboard-stat-eyebrow svg { width: 13px; height: 13px; stroke-width: 1.45; }
.snap-dashboard-stat-value { display: flex; align-items: baseline; gap: 3px; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--snap-ink); }
.snap-dashboard-stat-value strong { font-size: 15.5px; font-weight: 600; }
.snap-dashboard-stat-value span { font-size: 11px; font-weight: 400; color: var(--snap-fine); }
.snap-dashboard-stat-sub {
  display: block;
  width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--chrono-fs-meta, 11.5px);
  line-height: 1.35;
}
.snap-plan-card { padding: 13px 15px; gap: 6px; }
.snap-plan-card .snap-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.snap-plan-card .snap-card-head > .snap-row { min-width: 0; flex: 1; flex-wrap: nowrap; }
.snap-plan-card .snap-card-title { font-size: 13.5px !important; font-weight: 550 !important; color: var(--snap-ink); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; overflow-wrap: anywhere; line-height: 1.38; }
.snap-plan-card .snap-star-btn { width: 28px; height: 28px; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.snap-plan-meta { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 110px; overflow: hidden; }
.snap-plan-time { font-size: 11.5px; color: var(--snap-muted); font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0; }
.snap-plan-summary {
  display: block;
  width: 100%;
  min-width: 0;
  color: var(--snap-meta-ink, #64748B);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-plan-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 8px;
  min-width: 0;
  max-width: 100%;
  margin-top: 2px;
}
.snap-plan-group {
  flex: 0 1 auto;
  max-width: 110px;
  padding: 2px 8px;
  border-radius: 6px;
  color: var(--snap-accent);
  background: rgba(var(--chrono-accent-rgb), 0.09);
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-plan-group-spacer {
  flex: 1 1 auto;
}
.snap-plan-card .snap-card-actions,
.snap-card-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.snap-plan-card .snap-card-actions .snap-btn { height: 28px; padding: 0 11px; border-radius: 999px; font-weight: 500; }
.snap-plan-card .snap-card-actions .snap-btn:not(.primary) { background: var(--snap-btn-bg, var(--snap-card)); border-color: var(--snap-btn-border, var(--snap-line)); box-shadow: none; }
.snap-plan-card .snap-more { display: inline-flex; align-items: center; flex-shrink: 0; }
.snap-plan-card .snap-more > summary { width: 28px; height: 28px; min-height: 28px; border-radius: 50%; }
.snap-plan-card .snap-plan-actions {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  margin-left: auto;
}
@container snap-panel (max-width: 320px) {
  .snap-plan-meta { flex: 1 1 100%; }
  .snap-plan-card .snap-plan-actions { width: 100%; justify-content: flex-end; }
}
.snap-head-actions { gap: 2px; }
.snap-head-actions .snap-icon-btn,
.snap-sub-head .snap-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 0;
  background: transparent;
  box-shadow: none;
  color: var(--snap-head-icon-ink, #525B66);
  transition: background-color 0.16s ease, color 0.16s ease, transform 0.12s ease;
}
.snap-head-actions .snap-icon-btn svg,
.snap-sub-head .snap-icon-btn svg {
  width: 16px;
  height: 16px;
  stroke-width: 1.45;
}
.snap-head-actions .snap-icon-btn:hover:not(:disabled):not(.active),
.snap-sub-head .snap-icon-btn:hover:not(:disabled):not(.active) {
  background: var(--snap-head-hover-bg, rgba(15, 23, 42, 0.055));
  border-color: transparent;
  color: var(--snap-ink);
}
.snap-head-actions .snap-icon-btn:active:not(:disabled),
.snap-sub-head .snap-icon-btn:active:not(:disabled) {
  background: var(--snap-head-active-bg, rgba(15, 23, 42, 0.10));
  transform: scale(0.94);
}
.snap-root.is-dark .snap-head-actions .snap-icon-btn,
.snap-root.is-dark .snap-sub-head .snap-icon-btn {
  color: var(--snap-head-icon-ink, #CBD5E1);
}
.snap-root.is-dark .snap-head-actions .snap-icon-btn:hover:not(:disabled):not(.active),
.snap-root.is-dark .snap-sub-head .snap-icon-btn:hover:not(:disabled):not(.active) {
  background: var(--snap-head-hover-bg, rgba(255, 255, 255, 0.09));
  color: #F8FAFC;
}
.snap-root.is-dark .snap-head-actions .snap-icon-btn:active:not(:disabled),
.snap-root.is-dark .snap-sub-head .snap-icon-btn:active:not(:disabled) {
  background: var(--snap-head-active-bg, rgba(255, 255, 255, 0.14));
}
.snap-footer:not(.is-batch-bar) > .snap-btn { height: 36px; padding: 0 13px; font-size: 13px; font-weight: 500; }
.snap-removed-mark { font-size: 11px; color: var(--snap-micro); white-space: nowrap; }
.snap-thumb-img, .snap-dashboard-avatar img, .snap-gs-avatar img, .snap-avatar-preview img, .snap-pe-avatar-preview img { object-fit: cover !important; object-position: center center !important; }
.snap-apply-advanced { font-size: 12px; color: var(--snap-muted); }
.snap-apply-advanced summary { cursor: pointer; padding: 4px 0; }
.snap-option-line { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 0; flex-wrap: nowrap; }
.snap-option-line > span { flex: 1; min-width: 0; line-height: 1.45; }
.snap-option-line > .snap-switch { flex-shrink: 0; }
.snap-drawer.is-mobile-sheet { min-width: 0; min-height: 0; max-width: none; max-height: none; transform: translate3d(0, 8px, 0) scale(.98); }
.snap-root.is-open .snap-drawer.is-mobile-sheet { transform: none; }
.snap-drawer.is-mobile-sheet .snap-resize-handle:not(.is-br) { display: none !important; }
.snap-header, .snap-sub-head { touch-action: none; }
/* Home inline search trio: strictly aligned at 34px */
.snap-home-search-row {
  align-items: center;
  gap: 6px;
}
.snap-home-search-row .snap-input-wrap {
  height: 32px !important;
  min-height: 32px;
}
.snap-home-save-btn {
  height: 34px !important;
  min-height: 34px;
  padding: 0 13px;
  font-size: 12.5px;
  font-weight: 550;
  border-radius: 999px;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(var(--chrono-accent-rgb), 0.08);
}
.snap-home-search-row .snap-more {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}
.snap-home-search-row .snap-more > summary {
  width: 34px !important;
  height: 34px !important;
  min-height: 34px !important;
  border-radius: 50%;
}
.snap-chip.active {
  box-shadow: none !important;
}

/* Worldbook top selector card & mounted quick-switch pill strip */
.snap-wb-selector-btn {
  height: auto !important;
  min-height: 46px;
  padding: 8px 12px !important;
  border-radius: 12px !important;
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
}
.snap-wb-selector-btn:hover:not(:disabled) {
  background: var(--snap-tile-hover);
}
.snap-wb-mounted-strip {
  padding: 1px 0 2px;
  gap: 5px;
}
.snap-wb-mounted-chip {
  height: 27px;
  padding: 0 9px;
  max-width: 190px;
  gap: 5px;
  font-size: 12px;
  border-radius: 999px;
}
.snap-wb-chip-tag {
  font-size: 10.5px;
  opacity: 0.72;
  flex-shrink: 0;
}
.snap-wb-chip-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Worldbook picker clean hierarchy: 14px / 600 role primary + 11.5px / 400 original subtitle */
.snap-bp-pick {
  padding: 9px 6px !important;
}
.snap-root .snap-bp-name.is-bound-book .snap-bp-primary {
  font-size: 14px !important;
  font-weight: 600 !important;
  color: var(--snap-ink);
  line-height: 1.38;
}
.snap-root .snap-bp-name.is-bound-book small {
  font-size: 11.5px !important;
  font-weight: 400 !important;
  color: var(--snap-muted);
  line-height: 1.35;
  margin-top: 2px;
}
.snap-root .snap-bp-name.is-unbound-book .snap-bp-primary {
  font-size: 14px !important;
  font-weight: 500 !important;
  color: var(--snap-ink);
  line-height: 1.4;
}

/* Canvas avatar cropper overlay */
.snap-cropper-overlay {
  position: absolute;
  inset: 0;
  z-index: var(--z-modal-cropper);
  display: flex;
  flex-direction: column;
  background: transparent;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.snap-cropper-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.snap-cropper-overlay.is-darkroom {
  background: rgba(248, 250, 252, 0.92);
  backdrop-filter: blur(28px) saturate(165%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(165%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  color: #1E293B;
}
.snap-root.is-dark .snap-cropper-overlay.is-darkroom {
  background: rgba(18, 20, 26, 0.84);
  color: #f4f6f9;
}
.snap-cropper-head {
  border-bottom-color: var(--snap-line);
}
.snap-cropper-head .snap-sub-title {
  color: var(--snap-ink);
}
.snap-cropper-stage {
  background-color: rgba(241, 245, 249, 0.85);
  background-image:
    linear-gradient(45deg, rgba(148, 163, 184, 0.14) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(148, 163, 184, 0.14) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(148, 163, 184, 0.14) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(148, 163, 184, 0.14) 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
.snap-root.is-dark .snap-cropper-stage {
  background-color: rgba(14, 16, 22, 0.68);
}
.snap-cropper-aspect {
  width: 92px;
  flex-shrink: 0;
  background: var(--snap-inset);
  border-color: var(--snap-line);
}
.snap-cropper-aspect button {
  color: var(--snap-muted);
  font-size: 12px;
  padding: 3px 6px;
}
.snap-cropper-aspect button.active {
  background: var(--snap-cta-bg);
  color: var(--snap-cta-ink);
}
.snap-cropper-stage {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  overflow: hidden;
  touch-action: none;
}
.snap-cropper-stage canvas {
  display: block;
  touch-action: none;
  cursor: grab;
}
.snap-cropper-stage canvas:active { cursor: grabbing; }
.snap-cropper-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px calc(16px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
}
.snap-cropper-slider-bar {
  display: flex;
  align-items: center;
  gap: 10px;
}
.snap-cropper-slider-bar input[type="range"] {
  flex: 1;
  min-width: 0;
  accent-color: var(--snap-accent);
}
.snap-cropper-slider-bar strong {
  font-size: 12px;
  color: var(--snap-ink);
  min-width: 38px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.snap-cropper-reset {
  appearance: none;
  border: 1px solid var(--snap-line);
  border-radius: 999px;
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  font-size: 11.5px;
  padding: 3px 9px;
  cursor: pointer;
}
.snap-cropper-reset:hover {
  background: var(--snap-tile-hover);
}
.snap-cropper-cancel {
  background: var(--snap-tile);
  color: var(--snap-ink);
  border-color: var(--snap-line);
}
.snap-cropper-cancel:hover:not(:disabled) {
  background: var(--snap-tile-hover);
}
`;
