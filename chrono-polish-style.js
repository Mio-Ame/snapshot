export const CHRONO_POLISH_STYLE = `
.snap-card { border-radius: 16px; }
.snap-item-card, .snap-entry-wrap, .snap-input-wrap, .snap-input, .snap-select, .snap-textarea, .snap-gs-item { border-radius: 12px; }
.snap-btn, .snap-chip, .snap-icon-btn, .snap-micro-chip, .snap-seg, .snap-seg button { border-radius: 999px; }
.snap-root .snap-item-name, .snap-root .snap-entry-name, .snap-card-title {
  font-size: 13.5px !important; font-weight: 600; letter-spacing: .01em;
}
.snap-dashboard-tile, .snap-plan-card {
  background: var(--snap-tile); border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow); border-radius: 16px;
}
.snap-dashboard-persona { padding: 10px 12px; min-height: 55px; gap: 8px; }
.snap-dashboard-avatar { flex: 0 0 34px; width: 34px; height: 34px; border-radius: 10px; }
.snap-dashboard-persona-copy strong { font-size: 13px; font-weight: 600; letter-spacing: .01em; }
.snap-dashboard-persona-copy small, .snap-dashboard-stat-sub { font-size: 11px; font-weight: 400; color: var(--snap-fine); }
.snap-dashboard-stat { padding: 9px 9px 8px; min-height: 69px; gap: 3px; }
.snap-dashboard-stat-eyebrow { font-size: 11px; font-weight: 500; color: var(--snap-muted); }
.snap-dashboard-stat-eyebrow svg { width: 13px; height: 13px; stroke-width: 1.45; }
.snap-dashboard-stat-value { display: flex; align-items: baseline; gap: 4px; line-height: 1.05; font-variant-numeric: tabular-nums; color: var(--snap-ink); }
.snap-dashboard-stat-value strong { font-size: 20px; font-weight: 600; }
.snap-dashboard-stat-value span { font-size: 11px; font-weight: 400; color: var(--snap-fine); }
.snap-dashboard-stat-sub { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.snap-plan-card { padding: 14px 16px; gap: 7px; }
.snap-plan-card .snap-card-head { align-items: flex-start; }
.snap-plan-card .snap-card-head > .snap-row { min-width: 0; flex: 1; flex-wrap: nowrap; }
.snap-plan-card .snap-card-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; overflow-wrap: anywhere; line-height: 1.4; }
.snap-plan-time { font-size: 11px; color: var(--snap-micro); font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0; }
.snap-plan-meta { display: flex; gap: 7px; align-items: center; min-width: 0; }
.snap-plan-group { flex: 0 0 auto; max-width: 38%; padding: 2px 7px; border-radius: 6px; color: var(--snap-accent); background: rgba(78, 110, 129, 0.09); font-size: 11px; }
.snap-plan-summary { min-width: 0; color: var(--snap-muted); font-size: 11.5px; }
.snap-plan-group, .snap-plan-summary { text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
.snap-plan-card .snap-card-actions,
.snap-card-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.snap-plan-card .snap-card-actions .snap-btn { height: 28px; padding: 0 11px; border-radius: 999px; font-weight: 500; }
.snap-plan-card .snap-card-actions .snap-btn:not(.primary) { background: transparent; box-shadow: none; }
.snap-plan-card .snap-more { display: inline-flex; align-items: center; flex-shrink: 0; }
.snap-plan-card .snap-more > summary { width: 28px; height: 28px; min-height: 28px; border-radius: 50%; }
.snap-head-actions { gap: 6px; }
.snap-head-actions .snap-icon-btn { width: 30px; height: 30px; border-radius: 50%; }
.snap-footer:not(.is-batch-bar) > .snap-btn { height: 36px; padding: 0 13px; font-size: 13px; font-weight: 500; }
.snap-removed-mark { font-size: 11px; color: var(--snap-micro); white-space: nowrap; }
.snap-thumb-img, .snap-dashboard-avatar img, .snap-gs-avatar img, .snap-avatar-preview img, .snap-pe-avatar-preview img { object-fit: cover !important; object-position: center 20% !important; }
.snap-pe-avatar-preview { width: 56px; height: 84px; border-radius: 12px; }
.snap-apply-advanced { font-size: 12px; color: var(--snap-muted); }
.snap-apply-advanced summary { cursor: pointer; padding: 4px 0; }
.snap-option-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; }
.snap-drawer.is-mobile-sheet { min-width: 0; min-height: 0; max-width: none; max-height: none; transform: translate3d(0, 8px, 0) scale(.98); }
.snap-root.is-open .snap-drawer.is-mobile-sheet { transform: none; }
.snap-drawer.is-mobile-sheet .snap-resize-handle { display: none !important; }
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
  box-shadow: 0 2px 8px rgba(78, 110, 129, 0.20) !important;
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
  z-index: 70;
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
.snap-cropper-aspect {
  width: 104px;
  flex-shrink: 0;
}
.snap-cropper-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.snap-cropper-frame {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--snap-glass-border);
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14);
  background: rgba(15, 23, 42, 0.08);
  touch-action: none;
  cursor: grab;
}
.snap-cropper-frame:active { cursor: grabbing; }
.snap-cropper-frame canvas { display: block; }
.snap-cropper-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px calc(16px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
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

.snap-vs-dim-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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

/* Char sheet preview & greeting switcher */
.snap-char-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.snap-char-preview-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--snap-muted);
}
.snap-char-preview-pre {
  max-height: 180px;
  font-size: 12.5px;
  line-height: 1.55;
  margin: 0;
}
.snap-char-greet-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none !important;
}
.snap-char-greet-tabs::-webkit-scrollbar {
  display: none !important;
}
.snap-char-greet-pill {
  height: 23px;
  min-width: 24px;
  padding: 0 7px;
  font-size: 11.5px;
  border-radius: 999px;
}

/* Lightweight Token Stats micro-bar & breakdown rows */
.snap-token-bar {
  border-radius: 12px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  box-shadow: var(--snap-tile-shadow);
  overflow: hidden;
}
.snap-token-bar-toggle {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 11px;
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
.snap-token-bar-chev {
  display: inline-flex;
  width: 14px;
  height: 14px;
  color: #8A929E;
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
  padding: 4px 11px 10px;
  border-top: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 6px;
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
  font-size: 11.5px;
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-token-row-head strong {
  color: var(--snap-ink);
  font-weight: 550;
}
.snap-token-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: var(--snap-inset);
  overflow: hidden;
}
.snap-token-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--snap-accent);
  opacity: 0.72;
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

@media (max-width: 639px) {
  .snap-root :is(input[type="text"], input[type="search"], textarea:not(.is-code)) { font-size: 13.5px !important; }
  /* Keep the computed iOS input size at 16px and scale its visual size down. */
  @supports (-webkit-touch-callout: none) {
    .snap-root :is(input[type="text"], input[type="search"], textarea:not(.is-code)) {
      font-size: 16px !important; zoom: .84375;
    }
  }
}
`;
