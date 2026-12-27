export const LAYOUT_POLISH_STYLE = `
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
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 14px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.82));
  backdrop-filter: blur(22px) saturate(160%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.snap-root.is-dark .snap-group-popover .snap-input-wrap {
  background: var(--snap-inset);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-root.is-dark .snap-group-popover .snap-chip:not(.active) {
  background: var(--snap-tile);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: none;
}
.snap-group-popover.is-inline,
.snap-root.is-dark .snap-group-popover.is-inline {
  background: var(--snap-tile);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  backdrop-filter: blur(18px) saturate(150%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
.snap-vs-inline-editor.is-fill {
  flex: 1 0 auto;
  min-height: calc(100% - 2px);
}
.snap-vs-inline-editor .snap-textarea {
  min-height: 108px;
}
.snap-vs-inline-editor.is-fill .snap-field.is-grow {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.snap-vs-inline-editor.is-fill .snap-field.is-grow .snap-textarea {
  flex: 1 1 auto;
  min-height: clamp(180px, 44dvh, 480px);
}
.snap-vs-rg-scope-strip {
  margin-bottom: 6px;
}
.snap-vs-rg-char-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  margin-bottom: 8px;
  border-radius: 10px;
  background: transparent;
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
  font-family: var(--snap-font-sans);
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
  font-family: var(--snap-brand-font, "Georgia", "New York", serif);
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
  font-size: 11.5px;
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

/* =========================================================
 * iOS WKWebView / Mobile GPU Memory Guard & Narrow Layout Polish
 * ========================================================= */
.snap-group-bar-wrap,
.snap-chip-strip,
.snap-pagination {
  flex-shrink: 0;
}
.snap-card-foot .snap-more,
.snap-row > .snap-more,
.snap-row > .snap-icon-btn {
  flex-shrink: 0;
}
@media (max-width: 420px) {
  .snap-card-foot {
    gap: 5px;
  }
  .snap-card-foot .snap-btn {
    padding-left: 8px;
    padding-right: 8px;
  }
}
.snap-root.is-solid-texture .snap-drawer {
  background-color: var(--snap-solid) !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
@media (max-width: 768px), (hover: none) and (pointer: coarse) {
  .snap-root.is-solid-texture .snap-drawer,
  .snap-root .snap-ss-wb-list .snap-group-head,
  .snap-root .snap-bp-list .snap-bp-section-title,
  .snap-root .snap-ss-wb-entry-wrap.is-expanded > .snap-ss-wb-row,
  .snap-root .snap-vd-overlay,
  .snap-root .snap-vd-sheet,
  .snap-root .snap-vd-dir-pop,
  .snap-root .snap-greet-zoom-overlay,
  .snap-root .snap-greet-zoom-sheet,
  .snap-root .snap-bg-picker-overlay,
  .snap-root .snap-bg-picker-sheet,
  .snap-root .snap-cropper-overlay.is-darkroom,
  .snap-root.is-solid-texture .snap-qs-panel,
  .snap-root .snap-qs-undo-bar,
  .snap-root .snap-tag-create-pop,
  .snap-root .snap-batch-tag-pop,
  .snap-root .snap-more-menu,
  .snap-root .snap-toast,
  .snap-root .snap-group-popover,
  .snap-root .snap-group-popover.is-inline,
  .snap-root .snap-token-bar,
  .snap-root .snap-page-pill,
  .snap-root .snap-local-schemes-overlay,
  .snap-root .snap-local-schemes-sheet,
  .snap-root .snap-theme-picker-overlay,
  .snap-root .snap-tp-sheet,
  .snap-root .snap-selector-overlay {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .snap-root:not(.is-solid-texture) .snap-drawer,
  .snap-root:not(.is-solid-texture) .snap-qs-panel {
    background-color: var(--snap-glass);
    background-image: var(--snap-glass-glow);
    backdrop-filter: blur(min(var(--snap-blur, 14px), 16px)) saturate(145%);
    backdrop-filter: var(--snap-glass-filter);
    -webkit-backdrop-filter: blur(min(var(--snap-blur, 14px), 16px)) saturate(145%);
    -webkit-backdrop-filter: var(--snap-glass-filter);
  }
  .snap-root.is-solid-texture .snap-vd-sheet,
  .snap-root.is-solid-texture .snap-greet-zoom-sheet,
  .snap-root.is-solid-texture .snap-bg-picker-sheet,
  .snap-root.is-solid-texture .snap-qs-panel,
  .snap-root.is-solid-texture .snap-more-menu,
  .snap-root.is-solid-texture .snap-group-popover,
  .snap-root.is-solid-texture .snap-wb-picker-dropdown,
  .snap-root.is-solid-texture .snap-tag-create-pop,
  .snap-root.is-solid-texture .snap-batch-tag-pop,
  .snap-root.is-solid-texture .snap-local-schemes-sheet,
  .snap-root.is-solid-texture .snap-tp-sheet {
    background-color: color-mix(in srgb, var(--snap-solid) 97%, transparent) !important;
    background-image: none !important;
  }
  .snap-root.is-dark.is-solid-texture .snap-vd-sheet,
  .snap-root.is-dark.is-solid-texture .snap-greet-zoom-sheet,
  .snap-root.is-dark.is-solid-texture .snap-bg-picker-sheet,
  .snap-root.is-dark.is-solid-texture .snap-qs-panel,
  .snap-root.is-dark.is-solid-texture .snap-more-menu,
  .snap-root.is-dark.is-solid-texture .snap-group-popover,
  .snap-root.is-dark.is-solid-texture .snap-wb-picker-dropdown,
  .snap-root.is-dark.is-solid-texture .snap-tag-create-pop,
  .snap-root.is-dark.is-solid-texture .snap-batch-tag-pop,
  .snap-root.is-dark.is-solid-texture .snap-local-schemes-sheet,
  .snap-root.is-dark.is-solid-texture .snap-tp-sheet {
    background-color: color-mix(in srgb, var(--snap-solid) 97%, transparent) !important;
    background-image: none !important;
  }
  .snap-root.is-solid-texture .snap-ss-wb-list .snap-group-head,
  .snap-root.is-solid-texture .snap-bp-list .snap-bp-section-title {
    background-color: color-mix(in srgb, var(--snap-card) 92%, var(--snap-inset));
  }
  .snap-root.is-solid-texture .snap-ss-wb-entry-wrap.is-expanded > .snap-ss-wb-row {
    background-color: color-mix(in srgb, var(--snap-solid) 94%, transparent) !important;
  }
  .snap-root.is-dark.is-solid-texture .snap-ss-wb-list .snap-group-head,
  .snap-root.is-dark.is-solid-texture .snap-bp-list .snap-bp-section-title {
    background-color: color-mix(in srgb, var(--snap-card) 92%, var(--snap-inset));
  }
  .snap-root.is-dark.is-solid-texture .snap-ss-wb-entry-wrap.is-expanded > .snap-ss-wb-row {
    background-color: color-mix(in srgb, var(--snap-solid) 95%, transparent) !important;
  }
}

/* =========================================================
 * Toolbar Search/Actions Rows & Native Persona Remark Title
 * ========================================================= */
.snap-tb-row.snap-tb-search-row {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.snap-tb-search-row .snap-input-wrap {
  flex: 1 1 0;
  min-width: 0;
  width: auto;
}
.snap-tb-search-row .snap-input-wrap input {
  min-width: 0;
  width: 100%;
}
.snap-tb-search-row > button,
.snap-tb-search-row > .snap-tb-compact-actions,
.snap-tb-search-row > .snap-more {
  flex-shrink: 0;
}
.snap-tb-actions-row {
  gap: 6px;
}
.snap-persona-native-title {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 400;
  line-height: 1.3;
  color: var(--snap-muted);
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex-shrink: 1;
  min-width: 0;
  padding: 0;
  margin-left: 1px;
  background: transparent;
  border: none;
}

/* =========================================================
 * Active Snapshot Badge, Persona Title Badge & Token Drilldown
 * ========================================================= */
.snap-plan-card.is-active-snapshot {
  border-color: color-mix(in srgb, var(--snap-accent) 52%, var(--snap-line)) !important;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--snap-accent) 22%, transparent), var(--snap-card-shadow, none);
}
.snap-plan-active-badge {
  flex-shrink: 0;
  font-size: 11px;
  padding: 1px 7px;
}
.snap-persona-title-badge {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.88;
}
.snap-tok-book-name.is-clickable {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0;
  margin: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  text-align: left;
}
.snap-tok-book-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
}
.snap-tok-book-chev svg {
  width: 11px;
  height: 11px;
}
.snap-tok-book-chev.is-open {
  transform: none;
}
.snap-tok-book-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-tok-book-unmount {
  appearance: none;
  border: 1px solid color-mix(in srgb, var(--snap-danger, #c94b4b) 35%, var(--snap-line));
  background: color-mix(in srgb, var(--snap-danger, #c94b4b) 10%, transparent);
  color: var(--snap-danger, #c94b4b);
  font-size: 10.5px;
  line-height: 1;
  padding: 3px 7px;
  border-radius: 999px;
  cursor: pointer;
  flex-shrink: 0;
}
.snap-tok-book-unmount:active {
  opacity: 0.75;
}
.snap-tok-entry-list {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-tok-empty-sub {
  font-size: 11px;
  color: var(--snap-muted);
  text-align: center;
  padding: 4px 0;
}
.snap-tok-entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.snap-tok-entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-tok-entry-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.snap-tok-entry-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-tok-entry-name > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-tok-entry-switch {
  display: flex;
  align-items: center;
  transform: scale(0.84);
  transform-origin: right center;
  flex-shrink: 0;
}
.snap-tok-entry-switch input { accent-color: var(--snap-accent); cursor: pointer; }
.snap-tok-show-all-btn {
  align-self: center;
  font-size: 11px;
  padding: 3px 10px;
  margin-top: 2px;
}

.snap-history-card { min-width: 0; overflow-wrap: anywhere; }
.snap-history-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; background: transparent; }
.snap-history-actions .snap-btn { flex: 1 1 100px; min-width: 0; }
.snap-history-card .snap-card-title { white-space: normal; }
.snap-history-card .snap-plan-manifest { flex-wrap: wrap; }
.snap-history-card svg { flex-shrink: 0; }
@media (max-height: 500px) {
  .snap-qs-main { padding-bottom: max(8px, env(safe-area-inset-bottom, 0px)); }
  .snap-history-card { padding: 10px; }
}
@media (pointer: coarse) {
  .snap-qs-resize.is-se { width: 22px; height: 22px; }
  .snap-qs-resize.is-se::after { right: 7px; bottom: 7px; opacity: .35; }
  .snap-qs-body { padding-right: 8px; padding-bottom: 10px; }
}

/* Canvas remains transparent over the drawer's single glass layer. */
.snap-drawer-main[data-tab="snapshots"] { background: transparent; --snap-home-line: rgba(15,23,42,.08); }
.snap-root.is-dark .snap-drawer-main[data-tab="snapshots"] { --snap-home-line: rgba(255,255,255,.10); }
.snap-root .snap-drawer-main[data-tab="snapshots"] :is(.snap-plan-card,.snap-dashboard-tile) {
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
}
.snap-root .snap-manifest-pill:not(.is-warn):not(.is-bind) {
  background: rgba(15,23,42,.052); border-color: rgba(15,23,42,.055);
}
.snap-root.is-dark .snap-manifest-pill:not(.is-warn):not(.is-bind) {
  background: rgba(255,255,255,.07); border-color: rgba(255,255,255,.09);
}
.snap-root.is-solid-texture .snap-drawer,
.snap-root.is-solid-texture .snap-qs-panel { background: var(--snap-solid) !important; }
.snap-root.is-solid-texture .snap-drawer { background-image: none; }
.snap-home-section-head { display:flex; align-items:center; gap:8px; margin:16px 0 10px; padding-top:12px; border-top:1px solid var(--snap-home-line,var(--snap-line)); color:var(--snap-ink); font-size:12.5px; }
.snap-home-section-head span { color:var(--snap-muted); font-variant-numeric:tabular-nums; }
.snap-drawer-main[data-tab="snapshots"] .snap-home-dash-collapsible { padding-bottom:0; }
.snap-drawer-main[data-tab="snapshots"] .snap-dashboard { gap:7px; margin-bottom:6px; }
.snap-plan-card .snap-plan-manifest { margin:3px 0; }
.snap-plan-card .snap-plan-actions { border-top:1px solid var(--snap-home-line,var(--snap-line)); padding-top:8px; margin-top:3px; }

/* Standard Flex pinned bottom pagination bar (transparent outer bar + compact floating pill) */
.snap-footer.is-pagination-bar,
.snap-sub-foot.is-pagination-bar,
.snap-selector-foot {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 6px 12px calc(6px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid rgba(0, 0, 0, 0.06) !important;
  background: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  box-shadow: none !important;
}
.snap-root.is-dark .snap-footer.is-pagination-bar,
.snap-root.is-dark .snap-sub-foot.is-pagination-bar,
.snap-root.is-dark .snap-selector-foot {
  border-top-color: rgba(255, 255, 255, 0.08) !important;
  background: transparent !important;
}
.snap-footer.is-pagination-bar[hidden],
.snap-sub-foot.is-pagination-bar[hidden],
.snap-selector-foot[hidden] {
  display: none !important;
}
.snap-selector-list,
.snap-body,
.snap-sub-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}
@supports (-webkit-touch-callout: none) {
  .snap-footer.is-pagination-bar,
  .snap-sub-foot.is-pagination-bar,
  .snap-selector-foot {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background: transparent !important;
  }
  .snap-root.is-dark .snap-footer.is-pagination-bar,
  .snap-root.is-dark .snap-sub-foot.is-pagination-bar,
  .snap-root.is-dark .snap-selector-foot {
    background: transparent !important;
  }
  .snap-page-pill {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background: var(--snap-surface-solid, #f7f8fb) !important;
  }
  .snap-root.is-dark .snap-page-pill {
    background: var(--snap-surface-solid, #232730) !important;
  }
}

/* Snapshot detail subpage context header & inline User version save bar */
.snap-sub-back-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 30px;
  padding: 0 9px 0 5px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-sub-back-pill:hover {
  background: var(--snap-head-hover-bg);
}
.snap-sub-head-stack {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.snap-sub-head-stack .snap-sub-title {
  flex: none;
  line-height: 1.25;
}
.snap-sub-subtitle {
  font-size: 11px;
  line-height: 1.2;
  color: var(--snap-meta-ink, #64748b);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-manifest-cue {
  font-size: 11px;
  color: var(--chrono-accent, #2563eb);
  opacity: 0.85;
  flex-shrink: 0;
  margin-left: 4px;
}
.snap-vs-card-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-vs-save-ver-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
}
.snap-vs-save-ver-bar .snap-input {
  flex: 1 1 150px;
  min-width: 0;
  font-size: 16px;
}

/* Task 1: Secondary modals/sheets opaque desktop surface (>= 0.96) + zero dark mask + iOS WKWebView 99% solid surface */
.snap-root .snap-local-schemes-sheet,
.snap-root .snap-bg-picker-sheet,
.snap-root .snap-vd-sheet,
.snap-root .snap-greet-zoom-sheet,
.snap-root .snap-tp-sheet,
.snap-root .snap-selector-sheet,
.snap-root .snap-temp-avatar-sheet,
.snap-root .snap-vm-inspector-sheet,
.snap-root .snap-ss-avatar-sheet,
.snap-root .snap-cropper-sheet {
  background: rgba(250, 251, 254, 0.96);
  border: 1px solid var(--snap-line-strong, rgba(15, 23, 42, 0.14));
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.18);
}
.snap-root.is-dark .snap-local-schemes-sheet,
.snap-root.is-dark .snap-bg-picker-sheet,
.snap-root.is-dark .snap-vd-sheet,
.snap-root.is-dark .snap-greet-zoom-sheet,
.snap-root.is-dark .snap-tp-sheet,
.snap-root.is-dark .snap-selector-sheet,
.snap-root.is-dark .snap-temp-avatar-sheet,
.snap-root.is-dark .snap-vm-inspector-sheet,
.snap-root.is-dark .snap-ss-avatar-sheet,
.snap-root.is-dark .snap-cropper-sheet {
  background: rgba(20, 23, 30, 0.96);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.42);
}
.snap-preset-group-box.is-disabled .snap-preset-group-items {
  opacity: 0.56;
  filter: saturate(0.45);
}
@supports (-webkit-touch-callout: none) {
  .snap-root .snap-local-schemes-sheet,
  .snap-root .snap-bg-picker-sheet,
  .snap-root .snap-vd-sheet,
  .snap-root .snap-greet-zoom-sheet,
  .snap-root .snap-tp-sheet,
  .snap-root .snap-selector-sheet,
  .snap-root .snap-temp-avatar-sheet,
  .snap-root .snap-vm-inspector-sheet,
  .snap-root .snap-ss-avatar-sheet,
  .snap-root .snap-cropper-sheet,
  .snap-root .snap-subpage,
  .snap-root .snap-more-menu,
  .snap-root .snap-group-popover,
  .snap-root .snap-tag-create-pop,
  .snap-root .snap-batch-tag-pop,
  .snap-root .snap-vd-dir-pop {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background-color: var(--snap-solid, #edf0f5) !important;
    background-image: none !important;
  }
  .snap-root.is-dark .snap-local-schemes-sheet,
  .snap-root.is-dark .snap-bg-picker-sheet,
  .snap-root.is-dark .snap-vd-sheet,
  .snap-root.is-dark .snap-greet-zoom-sheet,
  .snap-root.is-dark .snap-tp-sheet,
  .snap-root.is-dark .snap-selector-sheet,
  .snap-root.is-dark .snap-temp-avatar-sheet,
  .snap-root.is-dark .snap-vm-inspector-sheet,
  .snap-root.is-dark .snap-ss-avatar-sheet,
  .snap-root.is-dark .snap-cropper-sheet,
  .snap-root.is-dark .snap-subpage,
  .snap-root.is-dark .snap-more-menu,
  .snap-root.is-dark .snap-group-popover,
  .snap-root.is-dark .snap-tag-create-pop,
  .snap-root.is-dark .snap-batch-tag-pop,
  .snap-root.is-dark .snap-vd-dir-pop {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background-color: rgba(22, 24, 31, 0.99) !important;
    background-image: none !important;
  }
}

/* ── Narrow & Short Viewport Anti-Overflow Audit + Partial Switch + Theme Tab ── */
.snap-drawer,
.snap-subpage,
.snap-body,
.snap-sub-body {
  overflow-x: hidden;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-chip-strip,
.snap-plan-manifest,
.snap-bound-chips {
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.snap-vs-regex-card {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.snap-vs-rg-scope-strip {
  flex-wrap: wrap !important;
  overflow: visible !important;
  max-width: 100% !important;
  min-width: 0 !important;
  row-gap: 6px;
}
.snap-vs-rg-scope-strip > .snap-chip {
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-card-head,
.snap-vs-dim-head,
.snap-group-head,
.snap-entry-row,
.snap-vs-kv-row,
.snap-vs-manifest-main {
  min-width: 0;
  max-width: 100%;
}
.snap-card-title,
.snap-entry-text,
.snap-entry-name,
.snap-group-toggle,
.snap-group-name,
.snap-vs-card-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-group-tools,
.snap-vs-dim-toggle-label,
.snap-switch,
.snap-badge {
  flex-shrink: 0;
}

/* Horizontal sub-tabs: smooth touch scroll + subtle right-edge fade cue */
.snap-sub-tabs {
  max-width: 100%;
  min-width: 0;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  padding-right: 18px;
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 20px), transparent 100%);
  mask-image: linear-gradient(to right, #000 calc(100% - 20px), transparent 100%);
}
.snap-sub-tabs.is-at-end {
  -webkit-mask-image: none;
  mask-image: none;
}
.snap-sub-tabs > .snap-chip,
.snap-tabs > button,
.snap-tb-row > button {
  white-space: nowrap;
  flex-shrink: 0;
}

/* Narrow footer 3-button balanced grid (eliminates lopsided 2+1 right-aligned wrap) */
@container snap-panel (max-width: 340px) {
  .snap-sub-foot:not(.is-pagination-bar) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 8px 10px calc(10px + env(safe-area-inset-bottom, 0px));
  }
  .snap-sub-foot:not(.is-pagination-bar) > .snap-btn {
    width: 100%;
    min-width: 0;
    justify-content: center;
    padding: 7px 8px;
    font-size: 12.5px;
    white-space: nowrap;
  }
  .snap-sub-foot:not(.is-pagination-bar) > #snap-vs-apply-btn {
    grid-column: 1 / -1;
  }
}
@media (max-width: 360px) {
  .snap-sub-foot:not(.is-pagination-bar) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 8px 10px calc(10px + env(safe-area-inset-bottom, 0px));
  }
  .snap-sub-foot:not(.is-pagination-bar) > .snap-btn {
    width: 100%;
    min-width: 0;
    justify-content: center;
    padding: 7px 8px;
    font-size: 12.5px;
    white-space: nowrap;
  }
  .snap-sub-foot:not(.is-pagination-bar) > #snap-vs-apply-btn {
    grid-column: 1 / -1;
  }
}

/* Short viewport & mobile soft keyboard height clamping via --vh-visual */
.snap-drawer {
  max-height: calc(var(--vh-visual, 100dvh) - 12px);
  max-width: calc(100vw - 8px);
}
.snap-root .snap-local-schemes-sheet,
.snap-root .snap-bg-picker-sheet,
.snap-root .snap-vd-sheet,
.snap-root .snap-greet-zoom-sheet,
.snap-root .snap-tp-sheet,
.snap-root .snap-selector-sheet,
.snap-root .snap-temp-avatar-sheet,
.snap-root .snap-vm-inspector-sheet,
.snap-root .snap-ss-avatar-sheet,
.snap-root .snap-cropper-sheet {
  max-height: min(88vh, calc(var(--vh-visual, 100dvh) - 24px));
  max-width: calc(100vw - 16px);
}

/* Partial-on group switch (0 < enabled < total) */
.snap-switch.is-partial,
.snap-switch[aria-checked="mixed"] {
  background: rgba(37, 99, 235, 0.42);
  background: color-mix(in srgb, var(--chrono-accent, #2563eb) 46%, var(--snap-switch-track, #cbd5e1));
  border-color: color-mix(in srgb, var(--chrono-accent, #2563eb) 45%, transparent);
}
.snap-switch.is-partial::after,
.snap-switch[aria-checked="mixed"]::after {
  transform: translateX(8px);
}
.snap-badge.is-partial {
  color: var(--chrono-accent, #2563eb);
  border-color: color-mix(in srgb, var(--chrono-accent, #2563eb) 32%, transparent);
  background: color-mix(in srgb, var(--chrono-accent, #2563eb) 10%, transparent);
}

/* Overview jump-to-row 1s highlight */
.snap-vs-manifest-row.is-jump-highlight {
  outline: 1.5px solid var(--chrono-accent, #2563eb);
  outline-offset: -1px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--chrono-accent, #2563eb) 10%, transparent);
  transition: background-color 0.35s ease, outline-color 0.35s ease;
}

/* Dedicated Theme & Background Tab in Scheme Detail */
.snap-vs-theme-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.snap-vs-theme-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-vs-theme-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-vs-bg-thumb {
  width: 56px;
  height: 36px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid var(--snap-line);
  flex-shrink: 0;
  background: var(--snap-tile);
}

/* ── Home 2-Segment Apple Switcher (方案 | 当前状态) ── */
.snap-home-seg-bar {
  background: transparent;
  padding: 4px 14px 4px;
  flex-shrink: 0;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-seg.snap-home-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-seg.snap-home-seg .snap-home-seg-btn {
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-home-seg-count {
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  opacity: 0.72;
}
.snap-seg.snap-home-seg .snap-home-seg-btn.active .snap-home-seg-count {
  color: var(--chrono-accent, #2563eb);
  opacity: 1;
}

/* ── Apple Bento Current-Status Layout (Hero + 6-Module Grid + Token Card + Pinned Footer) ── */
.snap-status-view {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  max-width: 100%;
  padding: 2px 0 8px;
  box-sizing: border-box;
}
.snap-bento-hero {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-bento-hero-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  min-height: 78px;
  border-radius: 14px;
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  text-align: left;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
.snap-bento-avatar {
  position: relative;
  width: 56px;
  height: 56px;
  min-width: 56px;
  max-width: 56px;
  min-height: 56px;
  max-height: 56px;
  flex: 0 0 56px;
  flex-shrink: 0;
  border-radius: 14px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--snap-line, rgba(0, 0, 0, 0.09));
  background: var(--snap-tile, rgba(120, 125, 140, 0.1));
  color: var(--snap-muted);
}
.snap-bento-avatar img,
.snap-bento-avatar .snap-thumb-img {
  position: static !important;
  inset: auto !important;
  width: 56px;
  height: 56px;
  min-width: 56px;
  max-width: 56px;
  min-height: 56px;
  max-height: 56px;
  flex-shrink: 0;
  object-fit: cover;
  object-position: center center;
  border-radius: 14px;
  display: block;
}
.snap-bento-avatar.is-placeholder svg {
  width: 22px;
  height: 22px;
  opacity: 0.65;
}
.snap-bento-hero-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}
.snap-bento-hero-eyebrow {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--snap-muted);
  letter-spacing: 0.02em;
  line-height: 1.2;
}
.snap-bento-hero-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--snap-ink);
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-bento-hero-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--snap-muted);
  min-width: 0;
  max-width: 100%;
}
.snap-bento-hero-meta > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-bento-ver-pill {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  width: fit-content;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  color: var(--snap-ink);
  background: var(--snap-inset, rgba(15, 23, 42, 0.06));
  border: 1px solid var(--snap-line, rgba(0, 0, 0, 0.06));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-bento-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  flex-shrink: 0;
}
.snap-bento-section {
  min-width: 0;
  max-width: 100%;
}
.snap-bento-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-bento-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  padding: 12px;
  border-radius: 14px;
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  text-align: left;
  min-width: 0;
  max-width: 100%;
  min-height: 90px;
  overflow: hidden;
  box-sizing: border-box;
}
.snap-bento-card-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}
.snap-bento-card-ico {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--snap-muted);
}
.snap-bento-card-ico svg {
  width: 15px;
  height: 15px;
}
.snap-bento-card-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--snap-ink);
  opacity: 0.86;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-bento-card-metric {
  display: flex;
  align-items: baseline;
  gap: 3px;
  width: 100%;
  min-width: 0;
  min-height: 22px;
  color: var(--snap-ink);
  font-variant-numeric: tabular-nums;
}
.snap-bento-card-metric.is-num strong {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.2;
}
.snap-bento-card-metric.is-num em {
  font-style: normal;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--snap-muted);
}
.snap-bento-card-metric.is-text strong {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}
.snap-bento-card-sub {
  font-size: 11.5px;
  line-height: 1.3;
  color: var(--snap-muted);
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-bento-token-wrap {
  min-width: 0;
  max-width: 100%;
}
.snap-status-view .snap-token-bar {
  border-radius: 14px;
}

/* ── Pinned Status Flex Footer (transparent, hairline divider, zero white bar) ── */
.snap-footer.is-status-bar {
  flex-shrink: 0;
  background: transparent !important;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  padding: 8px 14px;
  box-shadow: none !important;
}
.snap-root.is-dark .snap-footer.is-status-bar {
  border-top-color: rgba(255, 255, 255, 0.08);
}
.snap-status-foot-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-width: 0;
}
.snap-status-foot-meta {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.snap-status-foot-eyebrow {
  font-size: 11px;
  line-height: 1.2;
  color: var(--snap-muted);
}
.snap-status-foot-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Inline Live Theme & Background Subpage (no nested modal) ── */
.snap-live-seg-wrap {
  background: transparent;
  margin-bottom: 8px;
}
.snap-live-picker-search {
  margin-bottom: 10px;
}
.snap-live-picker-search input {
  font-size: 16px;
}
.snap-live-theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  min-width: 0;
}
.snap-live-theme-card {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  color: var(--snap-ink);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
}
.snap-live-theme-card.active {
  border-color: var(--chrono-accent, #2563eb);
  box-shadow: inset 0 0 0 1px var(--chrono-accent, #2563eb);
}
.snap-live-theme-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.snap-live-bg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
  min-width: 0;
}
.snap-live-bg-tile {
  position: relative;
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px;
  border-radius: 12px;
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border);
  box-shadow: var(--snap-tile-shadow);
  color: var(--snap-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
}
.snap-live-bg-tile.active {
  border-color: var(--chrono-accent, #2563eb);
  box-shadow: inset 0 0 0 1px var(--chrono-accent, #2563eb);
}
.snap-live-bg-name {
  font-size: 11.5px;
  line-height: 1.25;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-live-bg-badge {
  position: absolute;
  top: 9px;
  right: 9px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  background: var(--chrono-accent, #2563eb);
  color: #ffffff;
}
.snap-live-pager,
.snap-bg-picker-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent !important;
  padding: 8px 0 2px;
}

/* ── Narrow Drawer (240-320px): Hero 1-col, protect Curio wordmark from truncation ── */
@media (max-width: 320px) {
  .snap-bento-hero {
    grid-template-columns: minmax(0, 1fr);
  }
  .snap-head {
    padding-inline: 10px;
    gap: 4px;
  }
  .snap-head-actions {
    gap: 2px;
  }
  .snap-head-actions .snap-icon-btn {
    width: 26px;
    height: 26px;
    min-width: 26px;
    min-height: 26px;
    padding: 0;
  }
  .snap-brand-en {
    flex-shrink: 0;
    font-size: 16.5px;
  }
}
@media (max-width: 255px) {
  .snap-bento-grid,
  .snap-live-theme-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@supports (-webkit-touch-callout: none) {
  .snap-root .snap-subpage .snap-card,
  .snap-root .snap-subpage .snap-live-theme-card,
  .snap-root .snap-subpage .snap-live-bg-tile,
  .snap-bento-hero-card,
  .snap-bento-card {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background: var(--snap-card-solid, rgba(255, 255, 255, 0.94));
  }
  .snap-root.is-dark .snap-subpage .snap-card,
  .snap-root.is-dark .snap-subpage .snap-live-theme-card,
  .snap-root.is-dark .snap-subpage .snap-live-bg-tile,
  .snap-root.is-dark .snap-bento-hero-card,
  .snap-root.is-dark .snap-bento-card {
    background: var(--snap-card-solid-dark, rgba(34, 38, 48, 0.94));
  }
}
`;
