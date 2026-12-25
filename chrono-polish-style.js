export const CHRONO_POLISH_STYLE = `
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
.snap-plan-meta { display: inline-flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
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
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  margin-top: 2px;
}
.snap-plan-group {
  flex: 0 1 auto;
  max-width: 100%;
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
  height: 34px !important;
  min-height: 34px;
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
  z-index: 110;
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
  -webkit-backdrop-filter: blur(28px) saturate(165%);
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

/* Scheme Detail (viewSnapshot) 5-tab polish */
.snap-vs-manifest-list {
  display: flex;
  flex-direction: column;
}
.snap-vs-manifest-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-top: 1px solid var(--snap-line);
  min-width: 0;
}
.snap-vs-manifest-row:first-child {
  border-top: 0;
  padding-top: 2px;
}
.snap-vs-manifest-row.is-off .snap-vs-manifest-val {
  color: var(--snap-muted);
  font-weight: 400;
}
.snap-vs-manifest-main {
  appearance: none;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.snap-vs-manifest-main:disabled {
  cursor: default;
}
.snap-vs-manifest-label {
  font-size: 12px;
  color: var(--snap-muted);
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-vs-manifest-val {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--snap-ink);
  text-align: right;
}
.snap-vs-manifest-val > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-manifest-chev {
  display: inline-flex;
  color: var(--snap-muted);
  transform: rotate(-90deg);
  flex-shrink: 0;
}
.snap-vs-manifest-chev svg {
  width: 12px;
  height: 12px;
}
.snap-vs-quick-add {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 8px;
  margin-top: 2px;
  border-top: 1px solid var(--snap-line);
}
.snap-vs-quick-add-label {
  font-size: 11.5px;
  color: var(--snap-muted);
  line-height: 24px;
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-vs-quick-add-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
  flex: 1 1 0%;
}
.snap-vs-add-chip {
  appearance: none;
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px dashed var(--snap-line);
  background: var(--snap-row-bg);
  color: var(--snap-muted);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.14s ease, border-color 0.14s ease, background-color 0.14s ease;
}
.snap-vs-add-chip:hover {
  color: var(--snap-ink);
  border-color: var(--chrono-accent, var(--snap-accent));
  background: var(--snap-accent-soft);
}
.snap-switch.is-compact {
  width: 32px;
  height: 18px;
  flex: 0 0 32px;
}
.snap-switch.is-compact::after {
  width: 14px;
  height: 14px;
  top: 2px;
  left: 2px;
}
.snap-switch.is-compact[aria-checked="true"]::after {
  transform: translateX(14px);
}
.snap-token-bar-body {
  transition: opacity 0.16s ease;
}
.snap-token-bar-body.is-refreshing {
  opacity: 0.62;
}
.snap-sub-body {
  scrollbar-gutter: stable;
}

.snap-vs-dim-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.snap-vs-dim-toggle-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--snap-muted);
  flex-shrink: 0;
}
.snap-vs-dim-off-card {
  opacity: 0.72;
}
.snap-vs-wb-tools {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.snap-vs-pr-content {
  max-height: 220px;
  font-size: 12px;
  line-height: 1.5;
  margin: 0;
}

.snap-vs-regex-card .snap-section-title {
  font-size: 13.5px !important;
  font-weight: 600 !important;
  color: var(--snap-ink);
  margin-bottom: 2px;
}
.snap-vs-regex-card .snap-entry-row {
  padding: 8px 0;
  border-top: 1px solid var(--snap-line);
}
.snap-vs-regex-card .snap-section-title + .snap-entry-row {
  border-top: 0;
}
.snap-vs-regex-card .snap-entry-name {
  font-size: 13px !important;
  font-weight: 500 !important;
  color: var(--snap-ink);
}
.snap-vs-regex-empty {
  font-size: 12px;
  color: var(--snap-muted);
  padding: 6px 0 2px;
}

.snap-vs-api-card.is-dimmed {
  opacity: 0.68;
}
.snap-vs-kv-list {
  display: flex;
  flex-direction: column;
}
.snap-vs-kv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-top: 1px solid var(--snap-line);
  min-width: 0;
}
.snap-vs-kv-row:first-child {
  border-top: 0;
  padding-top: 2px;
}
.snap-vs-kv-label {
  font-size: 12px;
  color: var(--snap-muted);
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-vs-kv-value {
  font-size: 13px;
  font-weight: 500;
  color: var(--snap-ink);
  text-align: right;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-kv-picker {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 68%;
  min-width: 0;
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  color: var(--snap-ink);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}
.snap-vs-kv-picker:hover {
  background: var(--snap-tile-hover);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-vs-kv-picker > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-url-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  min-width: 0;
  max-width: 72%;
}
.snap-vs-url-wrap .snap-vs-kv-value {
  word-break: break-all;
}
.snap-vs-url-wrap.is-revealed .snap-vs-kv-value {
  white-space: normal;
  text-overflow: clip;
}

.snap-vs-adv-card {
  border-radius: 16px;
}

/* User card circular glass lock button aligned with more button */
.snap-item-tools .snap-more > summary {
  width: 30px;
  height: 30px;
  min-height: 30px;
  border-radius: 50%;
}

/* Char sheet preview, greeting switcher, flat hairline hierarchy & wide dual-column split */
.snap-char-tb-row {
  gap: 6px;
}
.snap-char-tb-row .snap-input-wrap {
  flex: 1 1 120px;
  min-width: 0;
}
.snap-tb-compact-actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.snap-tb-compact-actions .snap-chip {
  padding: 0 9px;
  font-size: 12px;
  white-space: nowrap;
}
.snap-char-head-tools {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-char-card-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  color: var(--snap-fine);
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
  pointer-events: none;
}
.snap-char-card-chev svg {
  width: 14px;
  height: 14px;
  stroke-width: 1.6;
}
.snap-char-card-chev.is-open {
  transform: rotate(0deg);
}
.snap-item-card.is-browsing {
  margin: 5px 0;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
}
.snap-char-expand {
  border-top: 0;
  padding-top: 2px;
  gap: 0;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
}
.snap-char-section {
  border-top: 1px solid rgba(15, 23, 42, 0.06);
  padding: 10px 0 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  max-width: 100%;
}
.snap-char-section:last-child {
  padding-bottom: 2px;
}
:host([data-theme="dark"]) .snap-char-section,
.snap-root.is-dark .snap-char-section {
  border-top-color: rgba(255, 255, 255, 0.08);
}
.snap-char-preview-zone {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.snap-char-preview-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.snap-char-preview-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.snap-char-preview-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--snap-muted);
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-char-preview-pre {
  max-height: min(48vh, 360px);
  font-size: 12.5px;
  line-height: 1.55;
  margin: 0;
  background: var(--snap-inset);
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 8px 10px;
}
.snap-char-expand .snap-input,
.snap-char-expand .snap-textarea,
.snap-char-detail-pane .snap-input,
.snap-char-detail-pane .snap-textarea {
  background: var(--snap-inset);
  border: 1px solid transparent;
  box-shadow: none;
}
.snap-char-expand .snap-input:focus,
.snap-char-expand .snap-textarea:focus,
.snap-char-detail-pane .snap-input:focus,
.snap-char-detail-pane .snap-textarea:focus {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}
.snap-char-expand .snap-picker-trigger,
.snap-char-detail-pane .snap-picker-trigger {
  background: var(--snap-inset);
  border: 1px solid transparent;
  box-shadow: none;
}
.snap-char-fold-head {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  padding: 2px 0;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .snap-char-fold-head:hover {
    color: var(--snap-ink);
  }
}
.snap-char-fold-head .snap-details-chev {
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
}
.snap-char-fold.is-open > .snap-char-fold-head .snap-details-chev {
  transform: rotate(0deg);
}
.snap-char-fold-body {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 4px;
}
.snap-char-fold:not(.is-open) > .snap-char-fold-body {
  display: none;
}
.snap-char-subform {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 0;
  border-top: 1px solid var(--snap-line);
}
.snap-char-ver-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.snap-char-ver-item {
  border-top: 1px solid var(--snap-line);
  padding: 4px 0;
}
.snap-char-ver-item .snap-entry-row {
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 4px 2px;
}
.snap-char-greet-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-char-greet-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.snap-char-greet-title {
  white-space: nowrap;
}
.snap-char-greet-tabs {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  scrollbar-width: none !important;
  -ms-overflow-style: none;
  padding-bottom: 1px;
}
.snap-char-greet-tabs::-webkit-scrollbar {
  display: none !important;
  width: 0;
  height: 0;
}
.snap-char-greet-pill {
  height: 24px;
  min-width: 26px;
  padding: 0 8px;
  font-size: 11.5px;
  border-radius: 999px;
  flex-shrink: 0;
}
.snap-char-layout.is-wide-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 44%);
  gap: 12px;
  align-items: start;
}
.snap-char-layout.is-wide-split .snap-char-shelf-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 8px;
}
.snap-char-detail-pane {
  position: sticky;
  top: 0;
  background: var(--snap-card-strong);
  border: 1px solid var(--snap-line);
  border-radius: 16px;
  padding: 12px;
  box-shadow: var(--snap-tile-shadow);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.snap-char-detail-head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding-bottom: 8px;
}

/* Token structure card (stacked bar, 6 categories, dual mode & WB drilldown) */
.snap-root {
  --snap-tok-wb: #4A8C7D;
  --snap-tok-preset: #567794;
  --snap-tok-char: #B06F7A;
  --snap-tok-persona: #B38B52;
  --snap-tok-chat: #7A74A8;
  --snap-tok-other: #8491A0;
  --snap-tok-const: #5284A8;
  --snap-tok-trigger: #549474;
}
.snap-root.is-dark {
  --snap-tok-wb: #6BB3A2;
  --snap-tok-preset: #7CA2C2;
  --snap-tok-char: #D4909B;
  --snap-tok-persona: #D4B07A;
  --snap-tok-chat: #A39DD1;
  --snap-tok-other: #9AA7B5;
  --snap-tok-const: #7BAED4;
  --snap-tok-trigger: #74BD98;
}
.snap-token-bar {
  border-radius: var(--snap-radius-card, 16px);
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  box-shadow: var(--snap-tile-shadow);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  overflow: hidden;
}
.snap-token-bar-toggle {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 8px 11px;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.snap-token-bar-toggle:hover {
  background: var(--snap-tile-hover);
  color: var(--snap-ink);
}
.snap-token-bar-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.snap-tok-summary-text {
  color: var(--snap-ink);
  font-weight: 550;
}
.snap-tok-summary-sub {
  color: var(--snap-muted);
  font-size: 11.5px;
}
.snap-token-bar-chev {
  display: inline-flex;
  width: 14px;
  height: 14px;
  color: var(--snap-fine);
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-token-bar-chev svg {
  width: 14px;
  height: 14px;
  stroke-width: 1.6;
}
.snap-token-bar.is-open .snap-token-bar-chev {
  transform: rotate(0deg);
}
.snap-token-bar-body {
  padding: 8px 11px 11px;
  border-top: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}
.snap-tok-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.snap-tok-head-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--snap-muted);
}
.snap-tok-seg {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  box-sizing: border-box;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tok-seg button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  height: 24px;
  line-height: 1;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  padding: 0 9px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  box-sizing: border-box;
  transition: background-color 0.14s ease, color 0.14s ease;
}
.snap-tok-seg button.is-muted {
  opacity: 0.6;
}
.snap-tok-seg button.active {
  background: var(--snap-tile);
  color: var(--snap-ink);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}
.snap-root.is-dark .snap-tok-seg button.active {
  background: rgba(255, 255, 255, 0.14);
  color: #F8FAFC;
  box-shadow: none;
}
.snap-tok-hero {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-tok-hero-main {
  display: flex;
  align-items: center;
  gap: 6px;
}
.snap-tok-total {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--snap-ink);
  font-variant-numeric: tabular-nums;
}
.snap-tok-est-badge {
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 500;
  color: var(--snap-muted);
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  white-space: nowrap;
}
.snap-tok-sub {
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-tok-stack {
  display: flex;
  align-items: stretch;
  width: 100%;
  height: 7px;
  gap: 2px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--snap-inset);
}
.snap-tok-bar-seg {
  height: 100%;
  border-radius: 999px;
}
.snap-tok-cat-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-tok-cat-row {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 4px 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--snap-ink);
  font: inherit;
  font-size: 12px;
  text-align: left;
}
.snap-tok-cat-row.is-clickable {
  cursor: pointer;
  transition: background-color 0.14s ease;
}
.snap-tok-cat-row.is-clickable:hover {
  background: var(--snap-inset);
}
.snap-tok-cat-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.snap-tok-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.snap-tok-dot.is-const { background: var(--snap-tok-const); }
.snap-tok-dot.is-trigger { background: var(--snap-tok-trigger); }
.snap-tok-cat-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-tok-wb-chev {
  display: inline-flex;
  width: 12px;
  height: 12px;
  color: var(--snap-muted);
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-tok-wb-chev svg { width: 12px; height: 12px; }
.snap-tok-wb-wrap.is-open .snap-tok-wb-chev {
  transform: rotate(0deg);
}
.snap-tok-num {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-tok-num strong {
  font-weight: 600;
  color: var(--snap-ink);
}
.snap-tok-num em {
  font-style: normal;
  font-size: 11px;
  color: var(--snap-muted);
  min-width: 30px;
  text-align: right;
}
.snap-tok-wb-drill {
  margin: 4px 0 4px 12px;
  padding: 7px 9px;
  border-radius: 10px;
  background: var(--snap-inset);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-tok-wb-split {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-tok-wb-metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-tok-wb-metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  min-width: 0;
}
.snap-tok-wb-metric-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--snap-muted);
  white-space: nowrap;
}
.snap-tok-mini-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  overflow: hidden;
}
.snap-root.is-dark .snap-tok-mini-track {
  background: rgba(255, 255, 255, 0.10);
}
.snap-tok-mini-fill {
  height: 100%;
  border-radius: 999px;
}
.snap-tok-mini-fill.is-const { background: var(--snap-tok-const); }
.snap-tok-mini-fill.is-trigger { background: var(--snap-tok-trigger); }
.snap-tok-mini-fill.is-wb { background: var(--snap-tok-wb); opacity: 0.85; }
.snap-tok-wb-books {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 6px;
  border-top: 1px dashed var(--snap-line);
}
.snap-tok-book-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-tok-book-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.snap-tok-book-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
}
.snap-tok-role-tag {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 500;
  color: var(--snap-muted);
  background: var(--snap-tile);
  border: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tok-book-title {
  font-size: 11.5px;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-tok-book-meta {
  font-size: 10.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
}
.snap-tok-num.is-status {
  font-size: 10.5px;
  color: var(--snap-muted);
  font-weight: 500;
}
.snap-tok-num.is-status.is-warn {
  color: #b45309;
}
.snap-root.is-dark .snap-tok-num.is-status.is-warn {
  color: #fbbf24;
}
.snap-tok-empty,
.snap-tok-empty-sub {
  font-size: 11.5px;
  color: var(--snap-muted);
  padding: 6px 2px;
}
.snap-token-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-token-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-token-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 3px;
  border-top: 1px dashed var(--snap-line);
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}

/* Persona editor iOS business-card style */
.snap-pe-id-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  min-width: 0;
}
.snap-pe-avatar-wrap {
  position: relative;
  flex: 0 0 68px;
}
.snap-pe-avatar-btn {
  position: relative;
  display: block;
  width: 68px;
  height: 102px;
  padding: 0;
  border-radius: 14px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-inset);
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.10);
}
.snap-pe-avatar-btn .snap-thumb-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover !important;
  object-position: center center !important;
}
.snap-pe-cam-badge {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(24, 27, 34, 0.72);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.snap-pe-cam-badge svg {
  width: 12px;
  height: 12px;
}
.snap-pe-cam-badge.is-pending {
  background: var(--snap-cta-bg);
}
.snap-pe-id-fields {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
}
.snap-pe-desc-auto {
  min-height: 96px;
  max-height: 360px;
  resize: vertical;
  overflow-y: auto;
  font-size: 13.5px !important;
  line-height: 1.55;
}
.snap-pe-card .snap-input,
.snap-pe-card .snap-select,
.snap-pe-card .snap-picker-trigger {
  font-size: 13.5px !important;
}

/* Smart Ambient Appearance panel */
.snap-texture-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.snap-texture-card {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 9px;
  border-radius: var(--snap-radius-ctrl, 12px);
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  color: var(--snap-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
}
.snap-texture-card:hover {
  background: var(--snap-tile-hover);
}
.snap-texture-card.active {
  border-color: var(--snap-accent);
  background: var(--snap-accent-soft);
  box-shadow: 0 2px 10px color-mix(in srgb, var(--snap-accent) 20%, transparent);
}
.snap-texture-preview {
  width: 100%;
  height: 26px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.72);
}
.snap-texture-preview.is-liquid {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.72) 0%, color-mix(in srgb, var(--snap-accent) 26%, transparent) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.snap-texture-preview.is-frost {
  background: linear-gradient(135deg, color-mix(in srgb, var(--snap-accent) 18%, #e8ecef) 0%, color-mix(in srgb, var(--snap-accent) 10%, #f5f7f9) 100%);
}
.snap-texture-preview.is-minimal {
  background: linear-gradient(135deg, #ffffff 0%, color-mix(in srgb, var(--snap-accent) 8%, #ffffff) 100%);
  border-color: var(--snap-line);
}
.snap-root.is-dark .snap-texture-preview {
  border-color: rgba(255, 255, 255, 0.16);
}
.snap-root.is-dark .snap-texture-preview.is-liquid {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, color-mix(in srgb, var(--snap-accent) 28%, rgba(20, 26, 36, 0.86)) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.snap-root.is-dark .snap-texture-preview.is-frost {
  background: linear-gradient(135deg, color-mix(in srgb, var(--snap-accent) 20%, #242c3a) 0%, color-mix(in srgb, var(--snap-accent) 10%, #1a202c) 100%);
}
.snap-root.is-dark .snap-texture-preview.is-minimal {
  background: linear-gradient(135deg, #252c38 0%, color-mix(in srgb, var(--snap-accent) 14%, #181d26) 100%);
  border-color: rgba(255, 255, 255, 0.14);
}
.snap-root.is-dark .snap-seg button:not(.active),
.snap-root.is-dark .snap-texture-card small,
.snap-root.is-dark .snap-field > span {
  color: #CBD5E1;
}
.snap-swatch-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 4px 2px;
}
.snap-swatch-dot {
  position: relative;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  padding: 0;
  border: 2px solid rgba(255, 255, 255, 0.85);
  background: radial-gradient(circle at 30% 28%, var(--swatch-glow, var(--swatch, #4e6e81)) 0%, var(--swatch, #4e6e81) 72%);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.16);
  cursor: pointer;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}
.snap-root.is-dark .snap-swatch-dot {
  border-color: rgba(255, 255, 255, 0.28);
}
.snap-swatch-dot:hover {
  transform: scale(1.08);
}
.snap-swatch-dot.active {
  box-shadow: 0 0 0 2px var(--snap-accent), 0 4px 10px rgba(15, 23, 42, 0.2);
  transform: scale(1.08);
}
.snap-swatch-custom {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: conic-gradient(#e07a9f, #c27b3a, #4a8569, #2a86b5, #7c5fb8, #8d4356, #e07a9f);
}
.snap-swatch-custom input[type="color"] {
  position: absolute;
  inset: -4px;
  width: 36px;
  height: 36px;
  opacity: 0;
  cursor: pointer;
}

/* Minimal glass pagination bar & pinned footer controls */
.snap-footer.is-pagination-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px calc(8px + env(safe-area-inset-bottom, 0px));
  background: transparent !important;
  border-top: 0 !important;
  box-shadow: none !important;
}
.snap-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 0 4px;
  flex-shrink: 0;
}
.snap-pagination.is-pinned {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: nowrap;
  padding: 0;
  margin: 0;
}
.snap-page-pill {
  height: 32px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.70);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.78);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.snap-root.is-dark .snap-page-pill {
  background: rgba(30, 34, 42, 0.74);
  border-color: rgba(255, 255, 255, 0.14);
}
.snap-page-pill-sep {
  width: 1px;
  height: 12px;
  background: var(--snap-line);
  margin: 0 4px;
  flex-shrink: 0;
}
.snap-root.is-dark .snap-page-pill-sep {
  background: rgba(255, 255, 255, 0.16);
}
.snap-page-pill .snap-page-btn.is-round {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  color: var(--snap-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  line-height: 1;
  border-radius: 50%;
}
.snap-page-pill .snap-page-btn.is-round:hover:not(:disabled) {
  background: var(--snap-head-hover-bg);
}
.snap-page-pill .snap-page-indicator {
  height: 26px;
  min-width: 44px;
  padding: 0 6px;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--snap-ink);
}
.snap-page-pill .snap-page-size-select-wrap {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  margin: 0;
}
.snap-page-pill .snap-page-size-select {
  height: 26px !important;
  padding: 0 24px 0 6px !important;
  border: 0 !important;
  background-color: transparent !important;
  box-shadow: none !important;
  font-size: 11.5px !important;
  font-weight: 500;
  color: var(--snap-meta-ink, #64748B);
  white-space: nowrap;
  cursor: pointer;
}
.snap-body {
  scrollbar-gutter: stable;
}
.snap-tb-row .snap-input-wrap {
  flex: 1 1 120px;
  min-width: 0;
  width: auto;
}
.snap-tb-row > button,
.snap-tb-row > .snap-tag-create-wrap,
.snap-tb-row > .snap-more {
  flex-shrink: 0;
  white-space: nowrap;
  max-width: 100%;
}
.snap-merge-cand-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  text-align: left;
  cursor: pointer;
}
.snap-merge-cand-check {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0 !important;
}
.snap-merge-cand-row .snap-thumb-box,
#snap-merge-keep-btn .snap-picker-thumb {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  flex-shrink: 0;
  border-radius: 10px;
  overflow: hidden;
}
.snap-merge-cand-row .snap-thumb-box img,
#snap-merge-keep-btn .snap-picker-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
}
.snap-merge-cand-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-merge-cand-desc {
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-meta-ink, #64748B);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-merge-rec-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-merge-rec-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}
.snap-merge-rec-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--snap-ink);
}
.snap-merge-rec-hint {
  font-size: 11px;
  color: var(--snap-meta-ink, #64748B);
}
.snap-merge-cand-row.is-rec-hit {
  border-color: color-mix(in srgb, var(--chrono-accent, var(--snap-accent)) 36%, transparent);
  background: color-mix(in srgb, var(--chrono-accent, var(--snap-accent)) 7%, var(--snap-tile));
}
.snap-user-expand {
  gap: 9px;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
}
.snap-user-meta-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.snap-user-char-count {
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-meta-ink, #64748B);
  font-variant-numeric: tabular-nums;
  min-width: 0;
  overflow-wrap: anywhere;
}
.snap-user-meta-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.snap-user-tool-btn {
  height: 28px !important;
  border-radius: 999px !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  background: var(--snap-btn-bg, var(--snap-card));
  border: 1px solid var(--snap-btn-border, var(--snap-line));
  color: var(--snap-ink);
}
.snap-vs-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-vs-card-title {
  flex: 1 1 0%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-card-actions {
  flex: 0 0 auto;
  flex-shrink: 0;
  flex-wrap: nowrap;
  gap: 6px;
}
.snap-user-preview-pre {
  padding: 10px 12px;
  max-height: min(48vh, 360px);
  overflow-y: auto;
  line-height: 1.55;
  margin: 2px 0 0;
}
.snap-pv-summary {
  display: flex;
  align-items: center;
  gap: 6px;
}
.snap-page-size-wrap {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
}
.snap-page-size-btn {
  appearance: none;
  height: 24px;
  min-width: 28px;
  padding: 0 7px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.snap-page-size-btn:hover {
  color: var(--snap-ink);
  background: var(--snap-inset);
}
.snap-page-size-btn.active {
  background: var(--snap-cta-bg);
  border-color: transparent;
  color: #ffffff;
  font-weight: 600;
}
.snap-page-size-unit {
  font-size: 11px;
  color: var(--snap-muted);
  margin-left: 2px;
  white-space: nowrap;
}
.snap-selector-time {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.snap-selector-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.snap-selector-group {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(78, 110, 129, 0.09);
  color: var(--snap-accent);
  font-size: 11px;
  white-space: nowrap;
}
.snap-selector-meta small {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-page-btn,
.snap-page-indicator {
  appearance: none;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: var(--snap-tile-shadow);
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-page-btn:hover:not(:disabled),
.snap-page-indicator:hover {
  background: var(--snap-tile-hover);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.snap-page-indicator {
  min-width: 68px;
  color: var(--snap-muted);
}
.snap-page-jump-input {
  width: 56px;
  height: 28px;
  padding: 0 6px;
  border-radius: 999px;
  border: 1px solid var(--snap-accent);
  background: var(--snap-card-strong);
  color: var(--snap-ink);
  font: inherit;
  font-size: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  outline: none;
}

/* Sticky group headers in worldbook picker & save-scheme worldbook list */
.snap-ss-wb-list .snap-group-box {
  overflow: visible;
}
.snap-ss-wb-list .snap-group-head,
.snap-bp-list .snap-bp-section-title {
  position: sticky;
  top: 0;
  z-index: 6;
  border-radius: 11px;
  background: var(--snap-menu-bg);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
}
.snap-ss-wb-entry-wrap.is-expanded > .snap-ss-wb-row {
  position: sticky;
  top: 36px;
  z-index: 5;
  background: var(--snap-menu-bg);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  border-radius: 10px;
  padding: 2px 4px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
}
.snap-bp-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  border: 0;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.045);
  color: var(--snap-ink);
  cursor: pointer;
  font: inherit;
  font-size: var(--chrono-fs-section, 12.5px);
  font-weight: 600;
  text-align: left;
  padding: 8px 10px;
  margin-bottom: 5px;
  transition: background-color 0.14s ease;
}
@media (hover: hover) and (pointer: fine) {
  .snap-bp-section-title:hover {
    background: rgba(var(--chrono-accent-rgb), 0.08);
  }
}
.snap-bp-section-title:active {
  background: rgba(var(--chrono-accent-rgb), 0.10);
}
.snap-bp-section-title:focus:not(:focus-visible) {
  background: rgba(15, 23, 42, 0.045);
  outline: none;
}
.snap-root.is-dark .snap-bp-section-title {
  background: rgba(255, 255, 255, 0.06);
}
@media (hover: hover) and (pointer: fine) {
  .snap-root.is-dark .snap-bp-section-title:hover {
    background: rgba(var(--chrono-accent-rgb), 0.16);
  }
}
.snap-root.is-dark .snap-bp-section-title:active {
  background: rgba(var(--chrono-accent-rgb), 0.20);
}
.snap-root.is-dark .snap-bp-section-title:focus:not(:focus-visible) {
  background: rgba(255, 255, 255, 0.06);
  outline: none;
}
.snap-bp-sec-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--snap-muted);
  flex-shrink: 0;
  transform: rotate(0deg);
  transition: transform 0.16s ease;
}
.snap-bp-section-title.is-collapsed .snap-bp-sec-chev {
  transform: rotate(-90deg);
}
.snap-bp-sec-chev svg {
  width: 14px;
  height: 14px;
  stroke-width: 1.6;
}
.snap-bp-sec-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--snap-muted);
  flex-shrink: 0;
}
.snap-bp-sec-ico svg {
  width: 13px;
  height: 13px;
  stroke-width: 1.5;
}
.snap-bp-sec-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-bp-sec-count {
  flex-shrink: 0;
  font-size: var(--chrono-fs-micro, 11px);
  font-weight: 500;
  color: var(--snap-muted);
  background: var(--snap-inset);
}
.snap-ss-wb-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 2px;
}
.snap-ss-wb-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  cursor: pointer;
}
.snap-ss-wb-copy {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 3px 4px;
  text-align: left;
  font: inherit;
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 1px;
  cursor: pointer;
  border-radius: 8px;
}
.snap-ss-wb-copy:hover {
  background: var(--snap-inset);
}
.snap-ss-wb-copy strong {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ss-wb-copy small {
  font-size: 11px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ss-group-picks {
  margin-top: -2px;
}
.snap-micro-chip-wrap {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: var(--snap-chip-bg);
  border: 1px solid var(--snap-line);
  padding-right: 4px;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-micro-chip-wrap.active {
  background: var(--snap-cta-bg);
  border-color: transparent;
}
.snap-micro-chip-wrap > .snap-micro-chip {
  border: 0;
  background: transparent;
  padding-right: 4px;
}
.snap-micro-chip-del {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  width: 16px;
  height: 16px;
  padding: 0;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.snap-micro-chip-del:hover {
  color: var(--snap-ink);
  background: var(--snap-head-hover-bg);
}
.snap-micro-chip-wrap.active > .snap-micro-chip-del {
  color: rgba(255, 255, 255, 0.85);
}
.snap-micro-chip-wrap.active > .snap-micro-chip-del:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.18);
}
.snap-micro-add {
  min-width: 24px;
  padding: 0 7px;
  font-weight: 600;
}
.snap-ss-scene-add-box {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.snap-ss-scene-input {
  width: 112px;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  border-radius: 999px;
}
.snap-ss-wb-expand {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 24px;
  min-width: 56px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  color: var(--snap-meta-ink, #64748B);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}
.snap-ss-wb-expand:hover {
  background: var(--snap-tile-hover);
  color: var(--snap-ink);
}
.snap-ss-wb-expand-chev {
  display: inline-flex;
  width: 12px;
  height: 12px;
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
}
.snap-ss-wb-expand-chev svg {
  width: 12px;
  height: 12px;
}
.snap-ss-wb-expand.is-open .snap-ss-wb-expand-chev {
  transform: rotate(0deg);
}
.snap-ss-wb-entries {
  margin: 4px 0 6px 20px;
  padding: 4px 8px;
  border-left: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-ss-wb-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding: 3px 0;
}
.snap-ss-wb-entry-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.snap-ss-wb-entry-copy strong {
  font-size: 12px;
  font-weight: 500;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ss-wb-entry-copy small {
  font-size: 11px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Version migration affected-scheme card distinction & anti-overflow header */
.snap-vm-item-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: rgba(15, 23, 42, 0.025);
  border: 1px solid rgba(15, 23, 42, 0.07);
  border-radius: 12px;
  padding: 10px 12px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow: hidden;
}
.snap-root.is-dark .snap-vm-item-card {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.10);
}
.snap-vm-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.snap-vm-item-check {
  flex: 1 1 0%;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
}
.snap-vm-item-check input[type="checkbox"] {
  flex-shrink: 0;
}
.snap-vm-scheme-badge {
  flex-shrink: 0;
}
.snap-vm-item-title {
  font-size: var(--chrono-fs-item, 13px);
  font-weight: 500;
  color: var(--snap-ink);
  flex: 1 1 0%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vm-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.snap-vm-inspect-btn,
.snap-vm-diff-btn {
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-vm-item-meta {
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-meta-ink, #64748B);
  padding-left: 22px;
  line-height: 1.4;
  min-width: 0;
  overflow-wrap: anywhere;
}
.snap-vm-item-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  padding-left: 22px;
  min-width: 0;
}
.snap-vm-item-summary {
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  min-width: 0;
}
.snap-vm-compare-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 11px;
  border: 1px solid rgba(var(--chrono-accent-rgb), 0.24);
  background: rgba(var(--chrono-accent-rgb), 0.08);
}
.snap-vm-compare-bar-text {
  font-size: 12px;
  color: var(--snap-ink);
  min-width: 0;
  flex: 1;
}
.snap-vm-row-badge.is-diff {
  background: rgba(194, 138, 60, 0.14);
  color: var(--snap-warn);
}

/* Version migration diff & interactive full preset inspector */
.snap-vm-report {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-vm-diff-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 4px 0;
}
.snap-vm-diff-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--snap-ink);
}
.snap-vm-diff-names {
  font-size: 11.5px;
  color: var(--snap-muted);
  line-height: 1.45;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.snap-vm-inspector-sheet {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-vm-row-badge {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
.snap-vm-row-badge.is-carried { background: var(--snap-inset); color: var(--snap-muted); }
.snap-vm-row-badge.is-added { background: var(--snap-ok-soft); color: var(--snap-ok); }
.snap-vm-row-badge.is-removed { background: var(--snap-warn-soft); color: var(--snap-warn); }

/* Independent full-viewport WBO-style Version Diff Modal */
.snap-vd-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal-diff, 200);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.36);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  pointer-events: auto;
}
.snap-vd-sheet {
  position: relative;
  width: min(94vw, 1180px);
  height: min(88vh, 820px);
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  background: rgba(248, 250, 252, 0.92);
  backdrop-filter: blur(32px) saturate(180%);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);
  color: var(--snap-ink);
  overflow: hidden;
  min-width: 0;
  box-sizing: border-box;
}
.snap-root.is-dark .snap-vd-sheet {
  background: rgba(18, 21, 28, 0.94);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.50);
}
.snap-vd-head {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--snap-line);
  background: var(--snap-head-bg, linear-gradient(180deg, rgba(var(--chrono-accent-rgb), 0.08), rgba(var(--chrono-accent-rgb), 0.02)));
  min-width: 0;
}
.snap-vd-head-row1 {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.snap-vd-close,
.snap-vd-page-btn {
  flex-shrink: 0;
  width: 30px !important;
  height: 30px !important;
  min-width: 30px !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  color: var(--snap-head-icon-ink, var(--snap-ink)) !important;
}
.snap-vd-close:hover:not(:disabled),
.snap-vd-page-btn:hover:not(:disabled) {
  background: var(--snap-head-hover-bg, rgba(15, 23, 42, 0.06)) !important;
}
.snap-vd-page-btn:disabled {
  opacity: 0.34;
}
.snap-vd-center {
  flex: 1 1 0%;
  min-width: 0;
  display: flex;
  justify-content: center;
}
.snap-vd-dir-trigger {
  appearance: none;
  max-width: 100%;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.09);
  background: rgba(255, 255, 255, 0.76);
  color: var(--snap-ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.snap-root.is-dark .snap-vd-dir-trigger {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.14);
}
.snap-vd-entry-title {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.snap-vd-counter {
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-vd-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--snap-muted);
  transition: transform 0.16s ease;
  transform: rotate(0deg);
}
.snap-vd-dir-trigger.is-open .snap-vd-chev {
  transform: rotate(180deg);
}
.snap-vd-dir-pop {
  position: absolute;
  top: calc(var(--vd-head-h, 80px) + 6px);
  inset-inline: 12px;
  margin-inline: auto;
  max-width: 460px;
  width: auto;
  transform: none;
  max-height: 68%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.94));
  backdrop-filter: blur(28px) saturate(185%);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  box-shadow: var(--snap-menu-shadow, 0 18px 44px rgba(15, 23, 42, 0.20));
  z-index: 40;
  box-sizing: border-box;
  overflow: hidden;
}
.snap-root.is-dark .snap-vd-dir-pop {
  background: rgba(24, 27, 34, 0.95);
  border-color: rgba(255, 255, 255, 0.14);
}
.snap-vd-dir-search-wrap {
  flex: 0 0 auto;
}
.snap-vd-dir-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-vd-dir-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-vd-dir-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--snap-muted);
}
.snap-vd-dir-count {
  font-variant-numeric: tabular-nums;
}
.snap-vd-dir-item {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--snap-ink);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  box-sizing: border-box;
}
.snap-vd-dir-item:hover {
  background: rgba(15, 23, 42, 0.05);
}
.snap-root.is-dark .snap-vd-dir-item:hover {
  background: rgba(255, 255, 255, 0.07);
}
.snap-vd-dir-item.is-active {
  background: rgba(var(--chrono-accent-rgb), 0.14);
  color: var(--snap-accent);
}
.snap-vd-dir-name {
  flex: 1 1 0%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vd-nav-btns {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.snap-vd-head-row2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
}
.snap-vd-filters {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding-right: 4px;
  min-width: 0;
  max-width: 100%;
}
.snap-vd-filter-chip {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 11.5px;
  height: 26px;
  padding: 0 9px;
  font-variant-numeric: tabular-nums;
}
.snap-vd-tools {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.snap-vd-view-seg {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  box-sizing: border-box;
}
.snap-vd-view-seg button {
  flex: 0 0 auto;
  min-height: 0;
  height: 24px;
  line-height: 1;
  font-size: 11.5px;
  padding: 0 10px;
  margin: 0;
  border: 0;
  border-radius: 999px;
}
.snap-vd-hl-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--snap-muted);
  white-space: nowrap;
  cursor: pointer;
}
.snap-vd-hl-toggle input {
  accent-color: var(--snap-accent);
  margin: 0;
}
.snap-vd-summary {
  flex: 1 1 0%;
  min-width: 0;
  text-align: right;
  font-size: 11.5px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.snap-vd-body {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  overflow: hidden;
  box-sizing: border-box;
}
.snap-vd-trunc-note {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--snap-muted);
}
.snap-vd-badge {
  display: inline-flex;
  align-items: center;
  font-size: 10.5px;
  font-weight: 500;
  padding: 1px 7px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-vd-badge.is-ok { background: rgba(34, 160, 107, 0.14); color: #1a7f54; }
.snap-vd-badge.is-warn { background: rgba(194, 138, 60, 0.16); color: #9a6518; }
.snap-vd-badge.is-danger { background: rgba(217, 72, 72, 0.14); color: #b52d2d; }
.snap-vd-badge.is-accent { background: rgba(var(--chrono-accent-rgb), 0.14); color: var(--snap-accent); }
.snap-vd-badge.is-muted { background: rgba(15, 23, 42, 0.06); color: var(--snap-muted); }
.snap-root.is-dark .snap-vd-badge.is-ok { color: #6ee7b7; }
.snap-root.is-dark .snap-vd-badge.is-warn { color: #fcd34d; }
.snap-root.is-dark .snap-vd-badge.is-danger { color: #fca5a5; }
.snap-root.is-dark .snap-vd-badge.is-muted { background: rgba(255, 255, 255, 0.08); color: #CBD5E1; }

.snap-vd-split {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.snap-vd-split.is-vertical {
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
}
.snap-vd-resizer {
  display: none;
}
.snap-vd-split.is-vertical .snap-vd-resizer {
  position: relative;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  cursor: row-resize;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.snap-vd-split.is-vertical .snap-vd-resizer::before {
  content: '';
  position: absolute;
  inset: -6px 0;
}
@media (pointer: coarse) {
  .snap-vd-split.is-vertical .snap-vd-resizer::before {
    inset: -11px 0;
  }
}
.snap-vd-resizer span {
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.16);
}
.snap-root.is-dark .snap-vd-resizer span {
  background: rgba(255, 255, 255, 0.22);
}
.snap-vd-resizer.is-dragging span {
  background: var(--snap-accent);
}
.snap-vd-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  border-radius: var(--snap-radius-card, 14px);
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.78);
  overflow: hidden;
}
.snap-root.is-dark .snap-vd-pane {
  border-color: rgba(255, 255, 255, 0.10);
  background: rgba(255, 255, 255, 0.045);
}
.snap-vd-pane-head,
.snap-vd-unified-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  border-bottom: 1px solid var(--snap-line);
  font-size: 12px;
  min-width: 0;
}
.snap-vd-pane-label {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.snap-vd-pane-tags {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-vd-pane-meta {
  font-size: 11px;
  color: var(--snap-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.snap-vd-pane-scroll {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
  font-size: 13px;
  line-height: 1.65;
}
.snap-vd-unified-scroll {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
  font-size: 12.5px;
  line-height: 1.6;
  border-radius: var(--snap-radius-card, 14px);
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.78);
  display: flex;
  flex-direction: column;
}
.snap-root.is-dark .snap-vd-unified-scroll {
  border-color: rgba(255, 255, 255, 0.10);
  background: rgba(255, 255, 255, 0.045);
}
.snap-vd-unified-body {
  display: flex;
  flex-direction: column;
  padding: 6px 0;
}
.snap-vd-line {
  display: block;
  min-width: 0;
  padding: 1px 12px;
}
.snap-vd-uline {
  display: grid;
  grid-template-columns: 32px 32px 16px minmax(0, 1fr);
  min-width: 0;
}
.snap-vd-line.is-del,
.snap-vd-uline.is-del {
  background: rgba(220, 68, 68, 0.09);
}
.snap-vd-line.is-add,
.snap-vd-uline.is-add {
  background: rgba(34, 160, 107, 0.10);
}
.snap-vd-line.is-pad {
  background: rgba(15, 23, 42, 0.02);
}
.snap-root.is-dark .snap-vd-line.is-del,
.snap-root.is-dark .snap-vd-uline.is-del {
  background: rgba(239, 68, 68, 0.15);
}
.snap-root.is-dark .snap-vd-line.is-add,
.snap-root.is-dark .snap-vd-uline.is-add {
  background: rgba(16, 185, 129, 0.15);
}
.snap-root.is-dark .snap-vd-line.is-pad {
  background: rgba(255, 255, 255, 0.02);
}
.snap-vd-ln {
  padding: 0 5px;
  text-align: right;
  font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--snap-muted);
  opacity: 0.65;
  user-select: none;
  font-variant-numeric: tabular-nums;
  border-right: 1px solid rgba(15, 23, 42, 0.05);
}
.snap-root.is-dark .snap-vd-ln {
  border-right-color: rgba(255, 255, 255, 0.06);
}
.snap-vd-sign {
  text-align: center;
  font-size: 11px;
  color: var(--snap-muted);
  user-select: none;
}
.snap-vd-code {
  display: block;
  padding: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  min-width: 0;
}
.snap-vd-uline .snap-vd-code {
  padding: 0 10px 0 6px;
}
.snap-vd-hl-del {
  background: rgba(220, 68, 68, 0.22);
  color: inherit;
  border-radius: 3px;
  padding: 0 1px;
}
.snap-vd-hl-add {
  background: rgba(34, 160, 107, 0.24);
  color: inherit;
  border-radius: 3px;
  padding: 0 1px;
}
.snap-root.is-dark .snap-vd-hl-del {
  background: rgba(239, 68, 68, 0.34);
}
.snap-root.is-dark .snap-vd-hl-add {
  background: rgba(16, 185, 129, 0.34);
}
.snap-vd-empty-side,
.snap-vd-empty-full,
.snap-vd-empty-inline {
  padding: 20px 14px;
  text-align: center;
  color: var(--snap-muted);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.55;
}
.snap-vd-empty-side.is-marker {
  background: rgba(var(--chrono-accent-rgb), 0.06);
  border-radius: 10px;
  margin: 10px 12px;
  padding: 14px 12px;
}
.snap-vd-more-btn {
  align-self: center;
  margin: 10px;
}

@media (max-width: 767px) {
  .snap-vd-overlay {
    padding: 6px;
  }
  .snap-vd-sheet {
    width: 96vw;
    height: 90dvh;
    border-radius: 16px;
  }
  .snap-vd-head {
    padding: 8px 10px;
  }
  .snap-vd-body {
    padding: 8px 10px 10px;
  }
  .snap-vd-dir-pop {
    left: 10px;
    right: 10px;
    transform: none;
    width: auto;
    max-height: 68%;
  }
}

/* Unified content scroll wrapper: normal tabs keep toolbar fixed; Home merges into ONE scroll flow */
.snap-content-scroll {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.snap-drawer-main[data-tab="snapshots"] .snap-content-scroll {
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding-bottom: 12px;
}
.snap-drawer-main[data-tab="snapshots"] .snap-toolbar {
  display: contents;
}
.snap-drawer-main[data-tab="snapshots"] .snap-home-dash-collapsible {
  padding: 6px 14px 4px;
}
.snap-drawer-main[data-tab="snapshots"] .snap-body {
  flex: 0 0 auto;
  min-height: auto;
  overflow: visible;
  position: relative;
  z-index: 1;
}
.snap-group-bar-wrap > .snap-chip-strip {
  flex: 1;
  min-width: 0;
  padding-right: 4px;
  background: transparent;
  box-shadow: none;
  mask-image: none;
  -webkit-mask-image: none;
}
.snap-group-popover.is-inline {
  position: static;
  width: 100%;
  max-height: none;
  overflow: visible;
  margin-top: 2px;
}
@media (max-height: 480px) {
  .snap-drawer-main[data-tab="snapshots"] .snap-home-sticky-tools {
    position: static;
  }
}
/* Home group bar with pinned expand button & Liquid Glass all-groups popover */
.snap-group-bar-wrap {
  position: relative;
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  background: transparent;
  box-shadow: none;
}
.snap-group-expand-btn {
  width: 26px;
  height: 26px;
  min-height: 26px;
  border-radius: 50%;
  flex: 0 0 26px;
  padding: 0;
}
.snap-group-expand-btn.active {
  background: var(--snap-cta-bg);
  border-color: var(--snap-cta-border);
  color: var(--snap-cta-ink, #ffffff);
}
.snap-group-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 62;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 14px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.82));
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  box-shadow: var(--snap-menu-shadow, 0 10px 28px rgba(15, 23, 42, 0.08));
}
.snap-group-popover .snap-input-wrap {
  background: var(--snap-tile);
  border-color: var(--snap-line);
  box-shadow: none;
}
.snap-group-popover .snap-chip:not(.active) {
  background: var(--snap-tile);
  border-color: var(--snap-line);
  box-shadow: none;
}
.snap-root.is-dark .snap-group-popover {
  background: rgba(18, 20, 27, 0.86);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.snap-root.is-dark .snap-group-popover .snap-input-wrap {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-group-popover .snap-chip:not(.active) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-group-popover.is-inline,
.snap-root.is-dark .snap-group-popover.is-inline {
  background: var(--snap-tile);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
}
.snap-group-popover.is-inline .snap-input-wrap,
.snap-root.is-dark .snap-group-popover.is-inline .snap-input-wrap,
.snap-group-popover.is-inline .snap-chip:not(.active),
.snap-root.is-dark .snap-group-popover.is-inline .snap-chip:not(.active) {
  background: var(--snap-inset);
  border-color: var(--snap-line);
  box-shadow: none;
}
.snap-group-pop-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.snap-group-pop-grid .snap-chip {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 639px) {
  .snap-root :is(input[type="text"], input[type="search"], input[type="number"], input:not([type]), select) {
    font-size: 13px;
  }
  .snap-root :is(input[type="text"], input[type="search"], input[type="number"], input:not([type]))::placeholder {
    font-size: inherit;
  }
  .snap-root textarea:not(.is-code) {
    font-size: 13.5px;
    line-height: 1.55;
  }
  .snap-root .snap-input-wrap {
    overflow: hidden;
  }
  .snap-root .snap-input-wrap > button {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
  }
}

/* =========================================================
 * Token Stats Dots & Green-Light Dashed Section
 * ========================================================= */
.snap-token-row-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.snap-tok-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-block;
}
.snap-tok-dot.is-blue {
  background: #5b8cb8;
  box-shadow: 0 0 0 2px rgba(91, 140, 184, 0.16);
}
.snap-tok-dot.is-green {
  background: #4e9a6f;
  box-shadow: 0 0 0 2px rgba(78, 154, 111, 0.16);
}
.snap-token-wb-section {
  margin-top: 4px;
  padding-top: 7px;
  border-top: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-token-wb-pair {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-token-wb-group-title {
  font-size: var(--chrono-fs-micro, 11px);
  font-weight: 600;
  color: var(--snap-muted);
}
.snap-vs-manifest-chev-slot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
}
.snap-vs-manifest-switch-slot {
  width: 36px;
  height: 20px;
  flex: 0 0 36px;
}
.snap-vs-inline-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-vs-inline-editor .snap-textarea {
  min-height: 108px;
}
.snap-token-green-section {
  margin-top: 4px;
  padding-top: 7px;
  border-top: 1px dashed var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-token-green-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-meta-ink, #64748B);
}
.snap-token-green-row strong {
  font-weight: 500;
  color: var(--snap-ink);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* =========================================================
 * Standalone / Scheme Temporary Avatar Modal (single-layer glass)
 * ========================================================= */
.snap-temp-avatar-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.snap-temp-avatar-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.snap-temp-avatar-slot {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 14px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
}
.snap-temp-avatar-preview {
  position: relative;
  width: 56px;
  height: 76px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--snap-muted);
}
.snap-temp-avatar-preview.is-square {
  height: 56px;
}
.snap-temp-avatar-preview img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
}
.snap-temp-avatar-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-temp-avatar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* =========================================================
 * Global Chrono Typography Scale (no heavy bold weights)
 * ========================================================= */
.snap-root .snap-title,
.snap-root .snap-sub-title {
  font-family: "SF Pro Text", "Helvetica Neue", "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", sans-serif;
  font-style: normal;
  font-size: 16.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-root .snap-title.is-serif-en,
.snap-root .snap-sub-title.is-serif-en {
  font-family: "Georgia", "New York", "Songti SC", "STSong", serif;
  font-style: italic;
  font-weight: 500;
  font-size: 17.5px;
  letter-spacing: 0.02em;
  line-height: 1.1;
}
.snap-root .snap-section-title,
.snap-root .snap-group-name,
.snap-root .snap-bp-section-title,
.snap-root .snap-series-head,
.snap-root .snap-current-char-heading {
  font-size: var(--chrono-fs-section, 12.5px);
  font-weight: 600;
}
.snap-root .snap-item-name,
.snap-root .snap-entry-name,
.snap-root .snap-card-title,
.snap-root .snap-bp-primary,
.snap-root .snap-wb-active-label strong,
.snap-root .snap-ss-wb-copy strong,
.snap-root .snap-bind-char-title strong,
.snap-root .snap-chat-title-row strong,
.snap-root .snap-selector-title strong,
.snap-root .snap-dashboard-persona-copy strong {
  font-size: var(--chrono-fs-item, 13px) !important;
  font-weight: 500 !important;
}
.snap-root .snap-pre,
.snap-root .snap-char-preview-pre,
.snap-root .snap-chat-msg p,
.snap-root .snap-textarea {
  font-size: var(--chrono-fs-body, 12.5px);
  font-weight: 400;
  line-height: 1.55;
}
.snap-root .snap-btn,
.snap-root .snap-chip,
.snap-root .snap-micro-chip,
.snap-root .snap-input,
.snap-root .snap-select,
.snap-root .snap-input-wrap input,
.snap-root .snap-seg button {
  font-size: var(--chrono-fs-control, 12px);
  font-weight: 500;
}
.snap-root .snap-btn.primary {
  box-shadow: 0 1px 3px rgba(var(--chrono-accent-rgb), 0.08);
}
.snap-root .snap-note,
.snap-root .snap-clamp-2,
.snap-root .snap-entry-preview,
.snap-root .snap-bp-name small,
.snap-root .snap-wb-active-label small,
.snap-root .snap-ss-wb-copy small,
.snap-root .snap-chat-snippet,
.snap-root .snap-chat-meta,
.snap-root .snap-plan-time,
.snap-root .snap-plan-summary,
.snap-root .snap-selector-time,
.snap-root .snap-selector-meta small {
  font-size: var(--chrono-fs-meta, 11.5px);
  font-weight: 400;
  color: var(--snap-meta-ink, #64748B);
}
.snap-root .snap-badge,
.snap-root .snap-plan-group,
.snap-root .snap-selector-group {
  font-size: var(--chrono-fs-micro, 11px);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* Prevent partial grey text-selection highlight blocks inside menus, chips & clickable rows */
.snap-root :is(button, summary, .snap-chip, .snap-micro-chip, .snap-more-menu button, .snap-item-trigger, .snap-entry-main) {
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.snap-root :is(.snap-more-menu button, .snap-chip, .snap-micro-chip) :is(span, strong, small) {
  background: transparent !important;
  outline: none;
  box-shadow: none;
}
.snap-root .snap-chip.active :is(span, strong, small) {
  color: inherit;
}

.snap-root .snap-dashboard-persona-copy strong {
  font-size: 13.5px !important;
  font-weight: 600 !important;
}
.snap-home-dash-collapsible {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-brand {
  cursor: pointer;
}
.snap-home-sticky-tools {
  position: static;
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: 100%;
  box-sizing: border-box;
  margin-inline: 0;
  padding: 4px 14px 4px;
  background: transparent;
  border: 0;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.snap-home-sticky-tools.is-stuck,
.snap-root.is-dark .snap-home-sticky-tools.is-stuck {
  background: transparent;
  border-bottom-color: transparent;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.chrono-overlay-root {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: var(--z-popover, 60);
}
.snap-group-popover.is-overlay {
  position: fixed;
  right: auto;
  pointer-events: auto;
  z-index: var(--z-popover, 60);
}
.snap-group-pop-dims {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
}
.snap-group-pop-dims::-webkit-scrollbar {
  display: none;
}
.snap-pr-role-select {
  height: 24px !important;
  min-height: 24px;
  padding: 0 22px 0 8px !important;
  font-size: 11.5px !important;
  font-weight: 500;
  border-radius: 999px !important;
  width: auto;
  max-width: 112px;
  flex-shrink: 0;
}
.snap-token-wb-inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  min-width: 0;
}
.snap-token-wb-metrics {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: nowrap;
  white-space: nowrap;
  min-width: 0;
}
.snap-token-wb-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.snap-token-wb-metric strong {
  color: var(--snap-ink);
  font-weight: 550;
}
.snap-token-wb-sep {
  color: var(--snap-fine);
  opacity: 0.7;
}
.snap-vs-wb-entry-wrap {
  border-top: 1px solid var(--snap-line);
}
.snap-vs-wb-entry-wrap:first-child {
  border-top: 0;
}
.snap-vs-wb-entry-detail {
  margin: 0 0 8px 20px;
  padding: 7px 9px;
  border-radius: 10px;
  background: var(--snap-inset);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-vs-wb-entry-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-vs-wb-entry-pre {
  margin: 0;
  max-height: min(48vh, 360px);
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-y: auto;
}
/* Remove visible resize corner graphic while keeping invisible drag hit target */
.snap-resize-handle.is-br {
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
}
.snap-resize-handle.is-br::after,
.snap-resize-handle.is-br::before {
  display: none !important;
  content: none !important;
  border: 0 !important;
}

/* Scheme favorites (star) & sort menu */
.snap-plan-head-right {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.snap-star-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--snap-micro);
  cursor: pointer;
  transition: color 0.14s ease, transform 0.14s ease, background-color 0.14s ease;
}
.snap-star-btn:hover {
  color: #d49b38;
  background: rgba(212, 155, 56, 0.10);
}
.snap-star-btn.is-starred {
  color: #d49b38;
}
.snap-star-btn svg {
  width: 14px;
  height: 14px;
}
.snap-menu-section-label {
  padding: 4px 10px 2px;
  font-size: 11px;
  font-weight: 500;
  color: var(--snap-muted);
  letter-spacing: 0.02em;
  user-select: none;
}
.snap-more-menu button.is-selected {
  color: var(--snap-accent);
  font-weight: 600;
}

/* Char in-place description editor */
.snap-char-desc-edit-wrap {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-char-desc-editor {
  min-height: 140px;
  max-height: 360px;
  resize: vertical;
  font-size: 12.5px !important;
  line-height: 1.55;
}
.snap-char-desc-edit-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
.snap-char-desc-newver-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}
.snap-char-desc-newver-row .snap-input {
  flex: 1;
  min-width: 0;
  height: 30px;
}

/* Greeting preview native render & zoom reader modal */
.snap-char-greet-head-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.snap-char-greet-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.snap-char-greet-rendered {
  max-height: min(52vh, 380px);
  overflow-y: auto;
  padding: 9px 11px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.035);
  color: var(--snap-ink);
  font-size: 12.5px;
  line-height: 1.6;
  word-break: break-word;
}
.snap-root.is-dark .snap-char-greet-rendered {
  background: rgba(255, 255, 255, 0.05);
}
.snap-char-greet-rendered.is-zoom {
  max-height: none;
  background: transparent;
  padding: 4px 2px;
  font-size: 13.5px;
  line-height: 1.7;
}
.snap-char-greet-rendered details {
  border: 1px solid var(--snap-line);
  border-radius: 8px;
  padding: 4px 8px;
  margin: 6px 0;
}
.snap-greet-zoom-overlay {
  position: absolute;
  inset: 0;
  z-index: 115;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  background: rgba(15, 23, 42, 0.28);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.snap-greet-zoom-sheet {
  width: 100%;
  height: 90%;
  max-height: 92%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 18px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.90));
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.18);
  min-height: 0;
}
.snap-greet-zoom-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}
.snap-greet-zoom-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--snap-ink);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-greet-zoom-tabs {
  flex-shrink: 0;
}
.snap-greet-zoom-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 2px;
}
.snap-greet-zoom-pre {
  margin: 0;
  max-height: none;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

/* Author Greeting Lore Scheme bars (Worldbook top, Char preview, Home drift hint) */
.snap-gl-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  box-shadow: var(--snap-tile-shadow);
}
.snap-gl-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.snap-gl-bar-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-gl-bar-title strong {
  color: var(--snap-ink);
  font-weight: 600;
}
.snap-gl-bar-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.snap-gl-select {
  flex: 1;
  min-width: 0;
  height: 28px !important;
  font-size: 12px !important;
}
.snap-char-gl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 9px;
  background: rgba(var(--chrono-accent-rgb), 0.07);
}
.snap-char-gl-title {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--snap-accent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-gl-drift-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  background: rgba(var(--chrono-accent-rgb), 0.08);
  border-color: rgba(var(--chrono-accent-rgb), 0.22);
  color: var(--snap-ink);
}

/* Scope zero badge */
.snap-scope-zero {
  opacity: 0.52;
  font-size: 11px;
  margin-left: 2px;
}
.snap-chip.is-zero:not(.active) {
  opacity: 0.72;
}

/* Save Scheme theme / background quick selectors */
.snap-ss-media-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--snap-line);
}
.snap-ss-media-label {
  font-size: 12px;
  color: var(--snap-muted);
  flex-shrink: 0;
}
.snap-ss-media-btn {
  max-width: 72%;
  min-width: 0;
  gap: 6px;
}
.snap-ss-media-btn > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ss-bg-thumb {
  width: 22px;
  height: 16px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
}

/* Paginated Background Gallery Picker */
.snap-bg-picker-overlay {
  position: absolute;
  inset: 0;
  z-index: 118;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  background: rgba(15, 23, 42, 0.30);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.snap-bg-picker-sheet {
  width: 100%;
  max-height: min(78vh, 100%);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 18px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.92));
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.18);
  min-height: 0;
  box-sizing: border-box;
}
.snap-bg-picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
}
.snap-bg-picker-sheet > .snap-input-wrap {
  flex: 0 0 auto;
  height: 36px;
  min-height: 36px;
  padding: 0 10px;
}
.snap-bg-picker-sheet > .snap-chip-strip {
  flex: 0 0 auto;
}
.snap-bg-picker-head strong {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--snap-ink);
}
.snap-bg-grid {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 10px;
  padding: 4px;
  align-content: start;
}
.snap-bg-tile {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  cursor: pointer;
  min-width: 0;
  text-align: left;
  transition: background-color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.snap-bg-tile.active {
  border-color: var(--chrono-accent, var(--snap-accent));
  box-shadow: inset 0 0 0 1.5px var(--chrono-accent, var(--snap-accent));
  background: color-mix(in srgb, var(--chrono-accent, var(--snap-accent)) 10%, transparent);
}
.snap-bg-tile-img {
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 7px;
  overflow: hidden;
  background: var(--snap-inset);
}
.snap-bg-tile-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.snap-bg-tile-name {
  font-size: 10.5px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-bg-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: 0 0 auto;
}

/* Enhanced Theme Picker (with optional theme-mgr read-only metadata) */
.snap-tp-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(126px, 1fr));
  gap: 8px;
  padding: 4px;
  align-content: start;
}
.snap-tp-card {
  position: relative;
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px;
  border-radius: 11px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: background-color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.snap-tp-card:hover {
  background: var(--snap-tile-hover);
}
.snap-tp-card.active {
  border-color: var(--chrono-accent, var(--snap-accent));
  box-shadow: inset 0 0 0 1.5px var(--chrono-accent, var(--snap-accent));
  background: color-mix(in srgb, var(--chrono-accent, var(--snap-accent)) 10%, transparent);
}
.snap-tp-check {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--chrono-accent, var(--snap-accent));
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.18);
  pointer-events: none;
  z-index: 2;
}
.snap-tp-card.is-text-only {
  justify-content: center;
  min-height: 52px;
  padding: 8px 10px;
}
.snap-tp-card.is-text-only.active .snap-tp-copy {
  padding-right: 22px;
}
.snap-tp-thumb {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 7px;
  overflow: hidden;
  background: var(--snap-inset);
}
.snap-tp-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.snap-tp-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.snap-tp-name-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.snap-tp-star {
  color: #eab308;
  font-size: 11px;
  flex-shrink: 0;
}
.snap-tp-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-tp-meta {
  font-size: 10.5px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-tp-bg-sync {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.snap-tp-sync-btn {
  width: 100%;
  height: 30px;
  border-radius: 9px;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-conflict-hint {
  font-size: 11px;
  line-height: 1.4;
  color: var(--snap-warn, #7c5624);
  background: var(--snap-warn-soft, rgba(194, 138, 60, 0.11));
  border-radius: 8px;
  padding: 5px 8px;
  margin: 0 0 6px;
}
.snap-root.is-dark .snap-vs-conflict-hint {
  color: #f3c98b;
  background: rgba(194, 138, 60, 0.16);
}
.snap-bound-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.snap-bound-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  height: 23px;
  padding: 0 5px 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  color: var(--snap-ink);
}
.snap-bound-chip > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 160px;
}
.snap-bound-chip > button {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  cursor: pointer;
  padding: 0 2px;
  font-size: 13px;
  line-height: 1;
}
.snap-bound-chip > button:hover {
  color: var(--snap-danger, #c94a4a);
}

/* Worldbook sort selector, schemes buttons & Preset action row */
.snap-home-search-row .snap-input-wrap {
  flex: 1 1 120px;
  min-width: 0;
}
.snap-wb-sort-select {
  -webkit-appearance: none;
  appearance: none;
  height: 34px !important;
  min-height: 34px;
  width: auto !important;
  max-width: 100% !important;
  min-width: 0;
  padding: 0 28px 0 12px !important;
  font-size: 12px !important;
  font-weight: 500;
  border-radius: 999px !important;
  background-color: var(--snap-btn-bg, rgba(255, 255, 255, 0.56));
  background-position: right 9px center;
  border: 1px solid var(--snap-btn-border, rgba(15, 23, 42, 0.11));
  color: var(--snap-ink);
  box-shadow: none;
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-wb-sort-select:hover,
.snap-wb-sort-select:focus {
  background-color: rgba(255, 255, 255, 0.78);
  border-color: rgba(15, 23, 42, 0.16);
}
.snap-root.is-dark .snap-wb-sort-select {
  background-color: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
  color: #E2E8F0;
}
.snap-root.is-dark .snap-wb-sort-select:hover,
.snap-root.is-dark .snap-wb-sort-select:focus {
  background-color: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.18);
}
.snap-tb-filter-chip {
  height: 34px !important;
  min-height: 34px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 999px !important;
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-tb-filter-chip:not(.active) {
  background: var(--snap-btn-bg, rgba(255, 255, 255, 0.56));
  border: 1px solid var(--snap-btn-border, rgba(15, 23, 42, 0.11));
  color: var(--snap-ink);
  box-shadow: none;
}
.snap-tb-filter-chip:not(.active):hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.78);
  border-color: rgba(15, 23, 42, 0.15);
}
.snap-root.is-dark .snap-tb-filter-chip:not(.active) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
  color: #E2E8F0;
  box-shadow: none;
}
.snap-root.is-dark .snap-tb-filter-chip:not(.active):hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.18);
}
.snap-tb-action-btn,
.snap-wb-schemes-btn {
  height: 32px !important;
  min-height: 32px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 10px !important;
  flex-shrink: 0;
  white-space: nowrap;
  box-shadow: none;
}
.snap-tb-action-btn:not(.primary):not(.armed),
.snap-wb-schemes-btn:not(.primary):not(.armed) {
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid rgba(15, 23, 42, 0.09);
  color: var(--snap-ink);
  box-shadow: none;
}
.snap-tb-action-btn:not(.primary):not(.armed):hover:not(:disabled),
.snap-wb-schemes-btn:not(.primary):not(.armed):hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.78);
  border-color: rgba(15, 23, 42, 0.15);
}
.snap-root.is-dark .snap-tb-action-btn:not(.primary):not(.armed),
.snap-root.is-dark .snap-wb-schemes-btn:not(.primary):not(.armed) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
  color: #E2E8F0;
  box-shadow: none;
}
.snap-root.is-dark .snap-tb-action-btn:not(.primary):not(.armed):hover:not(:disabled),
.snap-root.is-dark .snap-wb-schemes-btn:not(.primary):not(.armed):hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.18);
}
.snap-wb-head-row .snap-more > summary,
.snap-pr-head-row .snap-more > summary {
  width: 32px;
  height: 32px;
  min-height: 32px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid rgba(15, 23, 42, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-wb-head-row .snap-more > summary,
.snap-root.is-dark .snap-pr-head-row .snap-more > summary {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
  color: #E2E8F0;
}
.snap-pr-action-row {
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.snap-pr-action-spacer {
  flex: 1 1 auto;
}
.snap-pr-action-row .snap-btn {
  height: 32px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.snap-char-gl-badge {
  flex-shrink: 0;
  white-space: nowrap;
}

/* Local Entry Schemes modal (Worldbook & Preset) */
.snap-local-schemes-overlay {
  position: absolute;
  inset: 0;
  z-index: 120;
}
.snap-local-schemes-sheet.is-compact {
  height: auto;
  max-height: 60%;
}
.snap-ls-seg {
  flex: 0 0 auto;
  width: 100%;
}
.snap-ls-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 2px;
}
.snap-ls-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-ls-section-title {
  font-size: var(--chrono-fs-section, 12.5px);
  font-weight: 600;
  color: var(--snap-ink);
  padding: 0 2px;
}
.snap-ls-save-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.snap-ls-save-row .snap-input {
  flex: 1 1 120px;
  min-width: 0;
  height: 32px;
}
.snap-ls-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-ls-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 8px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
}
.snap-ls-item.is-current {
  border-color: rgba(var(--chrono-accent-rgb), 0.36);
  background: rgba(var(--chrono-accent-rgb), 0.08);
}
.snap-ls-item.is-expanded {
  border-color: rgba(var(--chrono-accent-rgb), 0.30);
}
.snap-ls-item-main {
  flex: 1 1 140px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-ls-item-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--chrono-fs-item, 13px);
  font-weight: 500;
  color: var(--snap-ink);
  min-width: 0;
}
.snap-ls-item-name > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-item-meta {
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-item-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  flex: 0 1 auto;
  min-width: 0;
}
.snap-ls-detail {
  width: 100%;
  flex: 1 0 100%;
  padding-top: 8px;
  margin-top: 2px;
  border-top: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.snap-ls-detail-head {
  font-size: 11.5px;
  color: var(--snap-muted);
}
.snap-ls-detail-empty {
  font-size: 11.5px;
  color: var(--snap-fine);
}
.snap-ls-detail-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.snap-ls-detail-pill {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 7px;
  font-size: 11px;
  color: var(--snap-ink);
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-detail-pill.is-const {
  color: var(--snap-accent);
  border-color: rgba(var(--chrono-accent-rgb), 0.25);
  background: rgba(var(--chrono-accent-rgb), 0.08);
}
.snap-ls-detail-pill.is-more {
  color: var(--snap-muted);
}
.snap-ls-detail-books {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-ls-detail-book {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 9px;
  background: var(--snap-inset);
}
.snap-ls-detail-book-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  min-width: 0;
}
.snap-ls-detail-book-head strong {
  flex: 1;
  min-width: 0;
  font-weight: 500;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-detail-role {
  flex-shrink: 0;
  font-size: 10.5px;
  padding: 1px 5px;
  border-radius: 5px;
  color: var(--snap-accent);
  background: rgba(var(--chrono-accent-rgb), 0.11);
}
.snap-ls-detail-count {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-ls-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  padding-top: 8px;
  border-top: 1px solid var(--snap-line);
}
.snap-ls-rename-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}
.snap-ls-rename-row .snap-input {
  flex: 1;
  min-width: 0;
  height: 30px;
}
.snap-ls-empty {
  padding: 18px 10px;
}
.snap-ls-save-as-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.snap-ls-save-as-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

/* Unified Mini Quick Switcher (edge / ball / extensions menu) */
.snap-qs-panel {
  position: fixed;
  z-index: var(--z-quick-switcher, 80);
  width: 300px;
  min-height: 232px;
  max-height: 420px;
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 18px;
  border: 1px solid var(--snap-glass-border, rgba(255, 255, 255, 0.88));
  background: var(--snap-glass-glow), var(--snap-glass, rgba(250, 251, 253, 0.88));
  backdrop-filter: blur(26px) saturate(185%);
  -webkit-backdrop-filter: blur(26px) saturate(185%);
  box-shadow: var(--snap-glass-shadow, 0 8px 26px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9));
  color: var(--snap-ink);
  font-variant-numeric: tabular-nums;
  pointer-events: auto;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}
.snap-qs-panel[hidden] {
  display: none !important;
}
.snap-qs-panel.from-left {
  transform-origin: top left;
  transform: scale(0.92);
}
.snap-qs-panel.from-right {
  transform-origin: top right;
  transform: scale(0.92);
}
.snap-qs-panel.from-top {
  transform-origin: top center;
  transform: scale(0.92);
}
.snap-qs-panel.is-open {
  opacity: 1;
  transform: scale(1);
}
.snap-qs-panel.is-dragging {
  transition: none !important;
  will-change: transform;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.snap-qs-panel.is-dragging .snap-qs-head {
  cursor: grabbing;
}
.snap-root.is-dark .snap-qs-panel {
  background: var(--snap-glass-glow), var(--snap-glass);
  border-color: var(--snap-glass-border, rgba(255, 255, 255, 0.12));
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  color: #F1F5F9;
}
.snap-root.is-dark .snap-qs-panel.is-dragging {
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.10);
}
.snap-qs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  padding: 9px 9px 8px 13px;
  background: var(--snap-head-bg);
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.snap-qs-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px 10px;
  flex: 1;
  min-height: 0;
}
.snap-qs-title {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 550;
  letter-spacing: 0.015em;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-qs-title.is-brand {
  display: inline-flex;
  align-items: flex-end;
  gap: 6px;
  overflow: visible;
}
.snap-qs-title.is-brand .snap-header-cat {
  height: 28px;
  max-width: 34px;
  margin: -2px 0 -8px 0;
}
.snap-qs-title.is-brand .snap-brand-en {
  font-size: 16.5px;
  font-weight: 500;
  line-height: 1.05;
  color: var(--snap-ink);
}
.snap-root.is-dark .snap-qs-title {
  color: #F1F5F9;
}
.snap-qs-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.snap-qs-icon-btn {
  appearance: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 50%;
  border: 0;
  background: transparent;
  box-shadow: none;
  color: var(--snap-head-icon-ink, #525B66);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, transform 0.12s ease;
}
.snap-qs-icon-btn svg {
  width: 16px;
  height: 16px;
  stroke-width: 1.45;
}
.snap-qs-icon-btn:hover {
  background: var(--snap-head-hover-bg, rgba(15, 23, 42, 0.055));
  color: var(--snap-ink);
}
.snap-qs-icon-btn:active {
  background: var(--snap-head-active-bg, rgba(15, 23, 42, 0.10));
  transform: scale(0.94);
}
.snap-root.is-dark .snap-qs-icon-btn {
  color: var(--snap-head-icon-ink, #CBD5E1);
}
.snap-root.is-dark .snap-qs-icon-btn:hover {
  background: var(--snap-head-hover-bg, rgba(255, 255, 255, 0.09));
  color: #F8FAFC;
}
.snap-root.is-dark .snap-qs-icon-btn:active {
  background: var(--snap-head-active-bg, rgba(255, 255, 255, 0.14));
}
.snap-qs-full-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 7px 0 10px;
  border-radius: 999px;
  background: var(--snap-btn-bg);
  border: 1px solid var(--snap-btn-border);
  box-shadow: none;
  color: var(--snap-text-muted, var(--snap-muted));
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, transform 0.12s ease;
}
.snap-qs-full-chev {
  width: 11px;
  height: 11px;
  opacity: 0.65;
  flex-shrink: 0;
}
.snap-qs-full-btn:hover,
.snap-qs-full-btn:active {
  background: var(--snap-btn-bg-hover);
  color: var(--snap-text, var(--snap-ink));
}
.snap-qs-full-btn:active {
  transform: scale(0.96);
}
.snap-root.is-dark .snap-qs-full-btn {
  color: var(--snap-text-muted, var(--snap-muted));
  background: var(--snap-btn-bg);
  border: 1px solid var(--snap-btn-border);
}
.snap-root.is-dark .snap-qs-full-btn:hover,
.snap-root.is-dark .snap-qs-full-btn:active {
  background: var(--snap-btn-bg-hover);
  color: var(--snap-text, #F8FAFC);
}
.snap-qs-seg {
  display: inline-flex;
  align-items: center;
  width: 100%;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--snap-line);
  border-radius: 999px;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.06);
  flex-shrink: 0;
}
.snap-root.is-dark .snap-qs-seg {
  background: rgba(255, 255, 255, 0.08);
}
.snap-qs-seg button {
  appearance: none;
  flex: 1 1 0%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  height: 26px;
  line-height: 1;
  padding: 0 12px;
  margin: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  box-sizing: border-box;
  cursor: pointer;
}
.snap-qs-seg button.active {
  background: var(--snap-tile, rgba(255, 255, 255, 0.90));
  color: var(--snap-ink);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}
.snap-root.is-dark .snap-qs-seg button {
  color: #CBD5E1;
}
.snap-root.is-dark .snap-qs-seg button.active {
  background: rgba(255, 255, 255, 0.16);
  color: #F8FAFC;
  box-shadow: none;
}
.snap-qs-body {
  flex: 1 1 auto;
  min-height: 120px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 1px;
}
.snap-qs-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-qs-item {
  appearance: none;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 12px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}
.snap-qs-item:hover {
  background: var(--snap-tile-hover);
}
.snap-qs-item.is-active {
  border-color: rgba(var(--chrono-accent-rgb), 0.42);
  background: rgba(var(--chrono-accent-rgb), 0.10);
}
.snap-root.is-dark .snap-qs-item {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  color: #F1F5F9;
}
.snap-root.is-dark .snap-qs-item:hover {
  background: rgba(255, 255, 255, 0.09);
}
.snap-root.is-dark .snap-qs-item.is-active {
  border-color: rgba(var(--chrono-accent-rgb), 0.45);
  background: rgba(var(--chrono-accent-rgb), 0.20);
}
.snap-qs-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(100, 116, 139, 0.28);
  flex: 0 0 6px;
}
.snap-qs-item.is-active .snap-qs-dot {
  background: var(--snap-accent);
  box-shadow: 0 0 0 3px rgba(var(--chrono-accent-rgb), 0.18);
}
.snap-qs-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.snap-qs-name {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-qs-sub {
  font-size: 11px;
  font-weight: 400;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-root.is-dark .snap-qs-sub {
  color: #CBD5E1;
}
.snap-qs-tag {
  flex-shrink: 0;
  max-width: 78px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 10.5px;
  font-weight: 500;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.055);
  color: var(--snap-muted);
  white-space: nowrap;
}
.snap-qs-item.is-active .snap-qs-tag {
  background: rgba(var(--chrono-accent-rgb), 0.14);
  color: var(--snap-accent);
}
.snap-root.is-dark .snap-qs-tag {
  background: rgba(255, 255, 255, 0.10);
  color: #CBD5E1;
}
.snap-root.is-dark .snap-qs-item.is-active .snap-qs-tag {
  background: rgba(var(--chrono-accent-rgb), 0.28);
  color: #F1F5F9;
}
.snap-qs-panel.is-busy .snap-qs-item {
  opacity: 0.72;
  cursor: wait;
}
.snap-qs-seg button,
.snap-qs-filter-chip,
.snap-qs-item,
.snap-qs-icon-btn,
.snap-qs-full-btn {
  touch-action: manipulation;
}
.snap-qs-filters {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: nowrap;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none !important;
  -ms-overflow-style: none;
  -webkit-overflow-scrolling: touch;
  flex-shrink: 0;
  padding: 0 1px 1px;
}
.snap-qs-filters::-webkit-scrollbar {
  display: none !important;
  width: 0;
  height: 0;
}
.snap-qs-filter-chip {
  appearance: none;
  flex: 0 0 auto;
  height: 23px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.56);
  color: var(--snap-muted);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.snap-qs-filter-chip:hover:not(.active) {
  background: rgba(255, 255, 255, 0.80);
  color: var(--snap-ink);
}
.snap-qs-filter-chip.active {
  background: var(--snap-cta-bg);
  border-color: var(--snap-cta-border);
  color: var(--snap-cta-ink);
}
.snap-root.is-dark .snap-qs-filter-chip {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.10);
  color: #CBD5E1;
}
.snap-root.is-dark .snap-qs-filter-chip:hover:not(.active) {
  background: rgba(255, 255, 255, 0.12);
  color: #F8FAFC;
}
.snap-root.is-dark .snap-qs-filter-chip.active {
  background: var(--snap-cta-bg);
  border-color: var(--snap-cta-border);
  color: var(--snap-cta-ink);
}
.snap-qs-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-qs-section + .snap-qs-section {
  margin-top: 8px;
}
.snap-qs-section-head {
  font-size: 11px;
  font-weight: 500;
  color: var(--snap-muted);
  padding: 0 3px;
  letter-spacing: 0.01em;
}
.snap-root.is-dark .snap-qs-section-head {
  color: #94A3B8;
}
.snap-qs-undo-pill {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 8px 0 6px;
  border-radius: 999px;
  border: 1px solid var(--snap-btn-border);
  background: var(--snap-btn-bg);
  color: var(--snap-muted);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.snap-qs-undo-pill svg {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}
.snap-qs-undo-pill:hover {
  background: var(--snap-btn-bg-hover);
  color: var(--snap-ink);
}
.snap-qs-row-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-qs-right {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-qs-status {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--snap-muted);
  background: rgba(15, 23, 42, 0.06);
}
.snap-qs-status.is-primary {
  color: var(--snap-accent);
  background: var(--snap-accent-soft);
  font-weight: 600;
}
.snap-root.is-dark .snap-qs-status {
  color: #CBD5E1;
  background: rgba(255, 255, 255, 0.08);
}
.snap-root.is-dark .snap-qs-status.is-primary {
  color: var(--snap-accent);
  background: color-mix(in srgb, var(--snap-accent) 22%, transparent);
}
.snap-qs-eye-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--snap-muted);
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.12s ease, color 0.12s ease;
}
.snap-qs-eye-btn:hover,
.snap-qs-eye-btn.is-open {
  background: rgba(15, 23, 42, 0.08);
  color: var(--snap-ink);
}
.snap-root.is-dark .snap-qs-eye-btn:hover,
.snap-root.is-dark .snap-qs-eye-btn.is-open {
  background: rgba(255, 255, 255, 0.12);
  color: #F8FAFC;
}
.snap-qs-preview-box {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 10px;
  margin: 0 2px 2px;
  border-radius: 10px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  font-size: 11px;
  line-height: 1.45;
  color: var(--snap-muted);
}
.snap-root.is-dark .snap-qs-preview-box {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.08);
  color: #CBD5E1;
}
.snap-qs-preview-line {
  min-width: 0;
  overflow-wrap: anywhere;
}
.snap-qs-preview-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}
.snap-qs-expand-btn {
  appearance: none;
  width: 100%;
  height: 28px;
  padding: 0 10px;
  margin-top: 2px;
  border-radius: 9px;
  border: 1px dashed var(--snap-line);
  background: transparent;
  color: var(--snap-muted);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.12s ease, color 0.12s ease;
}
.snap-qs-expand-btn:hover {
  background: var(--snap-inset);
  color: var(--snap-ink);
}
.snap-qs-undo-bar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 10px;
  margin-top: 6px;
  border-radius: 11px;
  border: 1px solid var(--snap-btn-border);
  background: color-mix(in srgb, var(--snap-tile) 90%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  font-size: 11.5px;
  color: var(--snap-ink);
}
.snap-root.is-dark .snap-qs-undo-bar {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.12);
  color: #F8FAFC;
}
.snap-qs-undo-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-qs-undo-action {
  appearance: none;
  flex: 0 0 auto;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid var(--snap-cta-border);
  background: var(--snap-cta-bg);
  color: var(--snap-cta-ink, #fff);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
}
.snap-qs-undo-close {
  appearance: none;
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--snap-muted);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.snap-qs-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px 8px;
  text-align: center;
}
.snap-qs-empty-text {
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-root.is-dark .snap-qs-empty-text {
  color: #CBD5E1;
}

/* Non-modal inline entry preference guidance strip (Home & Quick Switcher) */
.snap-entry-guide {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  flex-shrink: 0;
  height: auto;
  min-height: fit-content;
  gap: 6px 8px;
  margin: 0 14px 6px;
  padding: 7px 9px 7px 11px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  background: rgba(255, 255, 255, 0.56);
  backdrop-filter: blur(16px) saturate(155%);
  -webkit-backdrop-filter: blur(16px) saturate(155%);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  overflow: visible;
  opacity: 1;
  transition: opacity 0.18s ease, max-height 0.2s ease, margin 0.2s ease, padding 0.2s ease, transform 0.18s ease;
}
.snap-entry-guide.is-compact {
  margin: 0;
  padding: 6px 8px;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  flex-shrink: 0;
}
.snap-entry-guide.is-collapsing {
  opacity: 0;
  max-height: 0;
  margin-top: 0;
  margin-bottom: 0;
  padding-top: 0;
  padding-bottom: 0;
  border-width: 0;
  transform: translateY(-4px);
  pointer-events: none;
}
.snap-entry-guide-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.snap-entry-guide:not(.is-compact) .snap-entry-guide-top {
  display: contents;
}
.snap-entry-guide:not(.is-compact) .snap-entry-guide-label {
  order: 1;
  margin-right: auto;
}
.snap-entry-guide:not(.is-compact) .snap-entry-guide-pills {
  order: 2;
}
.snap-entry-guide:not(.is-compact) .snap-entry-guide-close {
  order: 3;
  margin-left: 2px;
}
.snap-entry-guide-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--snap-muted);
  white-space: nowrap;
}
.snap-entry-guide-pills {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  min-width: 0;
}
.snap-entry-guide.is-compact .snap-entry-guide-pills {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}
.snap-entry-guide-pill {
  appearance: none;
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.58);
  color: var(--snap-ink);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.snap-entry-guide-pill:hover:not(.active) {
  background: rgba(255, 255, 255, 0.85);
}
.snap-entry-guide-pill.active {
  background: rgba(var(--chrono-accent-rgb), 0.14);
  border-color: rgba(var(--chrono-accent-rgb), 0.36);
  color: var(--snap-accent);
}
.snap-entry-guide-close {
  position: relative;
  appearance: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--snap-muted);
  font-size: 14px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.14s ease, color 0.14s ease;
}
.snap-entry-guide-close:hover {
  background: rgba(15, 23, 42, 0.06);
  color: var(--snap-ink);
}
.snap-root.is-dark .snap-entry-guide {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: none;
}
.snap-root.is-dark .snap-entry-guide-pill {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.12);
  color: #E2E8F0;
}
.snap-root.is-dark .snap-entry-guide-pill:hover:not(.active) {
  background: rgba(255, 255, 255, 0.14);
  color: #F8FAFC;
}
.snap-root.is-dark .snap-entry-guide-pill.active {
  background: rgba(var(--chrono-accent-rgb), 0.24);
  border-color: rgba(var(--chrono-accent-rgb), 0.48);
  color: #F8FAFC;
}
.snap-entry-guide-close::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.snap-root.is-dark .snap-entry-guide-close:hover {
  background: rgba(255, 255, 255, 0.10);
  color: #F8FAFC;
}

/* Dark-mode obsidian hierarchy: unified inner-light translucent surfaces */
.snap-root.is-dark .snap-card {
  background: var(--snap-tile, rgba(255, 255, 255, 0.06));
  border-color: var(--snap-tile-border, rgba(255, 255, 255, 0.09));
  box-shadow: none;
}
.snap-root.is-dark .snap-card:hover {
  background: var(--snap-tile-hover, rgba(255, 255, 255, 0.09));
}
.snap-root.is-dark .snap-input-wrap {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-input-wrap:focus-within {
  background: rgba(255, 255, 255, 0.09);
  border-color: var(--chrono-accent, var(--snap-accent));
}
.snap-root.is-dark .snap-chip:not(.active) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-chip:hover:not(:disabled):not(.active) {
  background: rgba(255, 255, 255, 0.09);
}
.snap-root.is-dark .snap-seg {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-qs-filter-chip:not(.active) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.09);
}

/* Global narrow-window containment (safe down to 260px) */
.snap-drawer-main,
.snap-content-scroll,
.snap-toolbar,
.snap-body,
.snap-sub-body,
.snap-card,
.snap-item-card,
.snap-char-expand,
.snap-card-expand,
.snap-user-expand,
.snap-pre {
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
}
.snap-drawer-main,
.snap-body,
.snap-sub-body {
  overflow-x: hidden;
}
.snap-tb-row,
.snap-char-preview-head,
.snap-char-preview-actions,
.snap-user-meta-bar,
.snap-user-meta-actions,
.snap-char-greet-head-top,
.snap-char-greet-tools,
.snap-plan-foot,
.snap-card-actions {
  flex-wrap: wrap;
}
.snap-pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* Prevent browser native scroll anchoring from fighting in-place accordion toggles or manual scroll restoration */
.snap-content-scroll,
.snap-body,
.snap-sub-body,
.snap-entry-list,
.snap-qs-body,
#snap-vs-pr-list,
.snap-char-list-pane,
.snap-char-detail-pane,
.snap-scroll-list,
.snap-ss-wb-list {
  overflow-anchor: none;
}

/* Brand & FAB Icon Style Picker */
.snap-icon-style-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 380px) {
  .snap-icon-style-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.snap-icon-style-card {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 6px 8px;
  border-radius: var(--snap-r-ctrl, 12px);
  border: 1px solid var(--snap-btn-border, rgba(15, 23, 42, 0.11));
  background: var(--snap-btn-bg, rgba(255, 255, 255, 0.56));
  color: var(--snap-ink);
  cursor: pointer;
  min-width: 0;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.snap-icon-style-card:hover {
  background: var(--snap-btn-bg-hover, rgba(255, 255, 255, 0.78));
}
.snap-icon-style-card.active {
  border-color: var(--snap-accent);
  background: var(--snap-accent-soft);
  box-shadow: inset 0 0 0 1px var(--snap-accent);
}
.snap-icon-style-thumb {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.65);
  border: 1px solid rgba(15, 23, 42, 0.06);
  flex-shrink: 0;
}
.snap-root.is-dark .snap-icon-style-thumb {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.10);
}
.snap-icon-style-thumb img {
  width: 34px;
  height: 34px;
  object-fit: contain;
  display: block;
  pointer-events: none;
}
.snap-root.is-dark .snap-icon-style-thumb img {
  filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.22));
}
.snap-icon-style-thumb.is-text-only {
  font-family: "Georgia", "New York", "Songti SC", "STSong", serif;
  font-style: italic;
  font-size: 13px;
  font-weight: 500;
  color: var(--snap-ink);
  letter-spacing: 0.02em;
}
.snap-icon-style-thumb.is-custom-empty {
  border-style: dashed;
  border-color: var(--snap-line);
  color: var(--snap-muted);
}
.snap-icon-style-label {
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.snap-icon-style-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.snap-qs-title.is-brand .snap-header-cat[data-brand-icon-id="crayon-c-cat"] {
  height: 26px;
  max-width: 28px;
  margin: -1px 0 -5px 0;
}

/* Batch 2.2: >= 36x36px touch hit targets on coarse pointers / narrow viewports without altering visual compactness */
@media (pointer: coarse), (max-width: 639px) {
  .snap-star-btn,
  .snap-page-pill .snap-page-btn.is-round,
  .snap-qs-eye-btn,
  .snap-group-expand-btn,
  .snap-micro-chip-del,
  .snap-rg-copy-btn {
    position: relative;
  }
  .snap-star-btn::after,
  .snap-page-pill .snap-page-btn.is-round::after,
  .snap-qs-eye-btn::after,
  .snap-group-expand-btn::after,
  .snap-micro-chip-del::after,
  .snap-rg-copy-btn::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    min-width: 36px;
    min-height: 36px;
    transform: translate(-50%, -50%);
    pointer-events: auto;
  }
}

.snap-qs-save-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 8px 0 6px;
  border-radius: 999px;
  border: 1px solid var(--snap-btn-border);
  background: var(--snap-btn-bg);
  color: var(--snap-ink);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-qs-save-btn svg {
  width: 12px;
  height: 12px;
}
.snap-qs-save-btn:hover,
.snap-qs-save-btn:active {
  background: var(--snap-btn-bg-hover);
}
`;
