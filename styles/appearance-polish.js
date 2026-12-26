export const APPEARANCE_POLISH_STYLE = `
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
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  backdrop-filter: blur(16px) saturate(155%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(16px) saturate(155%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
  color: var(--snap-ink);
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
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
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
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
  color: var(--snap-ink);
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
.snap-root.is-dark .snap-qs-filter-chip:not(.active) {
  background: var(--snap-btn-bg);
  border-color: var(--snap-btn-border);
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
.snap-ss-wb-list,
.snap-bp-list,
.snap-char-fold,
.snap-selector-list {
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
  background: var(--snap-tile);
  border: 1px solid var(--snap-tile-border);
  flex-shrink: 0;
}
.snap-root.is-dark .snap-icon-style-thumb {
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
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
  font-family: var(--snap-font-sans);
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

@media (pointer: coarse), (max-width: 640px) {
  :where(.snap-icon-btn, .snap-star-btn, .snap-more > summary, .snap-page-btn,
    .snap-qs-filter-chip, .snap-entry-guide-pill, .snap-group-expand-btn, .snap-qs-icon-btn,
    .snap-lock-button, .snap-qs-eye-btn, .snap-micro-chip-del) {
    position: relative;
  }
  :is(.snap-icon-btn, .snap-star-btn, .snap-more > summary, .snap-page-btn,
    .snap-qs-filter-chip, .snap-entry-guide-pill, .snap-group-expand-btn, .snap-qs-icon-btn,
    .snap-lock-button, .snap-qs-eye-btn, .snap-micro-chip-del):not(:disabled)::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    min-width: 36px;
    min-height: 36px;
    transform: translate(-50%, -50%);
  }
}
.snap-vd-dir-group-head[data-vd-carried] {
  width: 100%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
.snap-vd-dir-group-head[data-vd-carried][aria-expanded="false"] svg {
  transform: rotate(-90deg);
}
.snap-scope-sub-btn svg {
  display: inline-block;
  vertical-align: middle;
}
.snap-qs-star {
  display: inline-flex;
  color: var(--snap-accent);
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

@media (max-width: 680px), (pointer: coarse) {
  .snap-root .snap-drawer :is(input:not([type]), input[type="text"], input[type="search"],
    input[type="number"], input[type="url"], input[type="tel"], input[type="email"], input[type="password"], select) {
    font-size: 13px;
  }
  .snap-root .snap-drawer input::placeholder {
    font-size: inherit;
  }
  .snap-root .snap-drawer textarea {
    font-size: 13.5px;
    line-height: 1.55;
  }
}

/* Opaque shells protect readability when heavy blur is unavailable or disabled. */
.snap-root.is-no-blur .snap-drawer,
.snap-root.is-no-blur .snap-qs-panel { background: var(--snap-solid) !important; }
@supports (-webkit-touch-callout: none) {
  .snap-root { --snap-glass-filter: none !important; }
  .snap-root .snap-drawer, .snap-root .snap-qs-panel { background: var(--snap-solid) !important; }
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .snap-root .snap-drawer, .snap-root .snap-qs-panel { background: var(--snap-solid) !important; }
}
`;
