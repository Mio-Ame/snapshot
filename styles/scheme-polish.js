export const SCHEME_POLISH_STYLE = `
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
.snap-char-greet-tools .snap-seg {
  height: 28px;
  padding: 2px;
  gap: 2px;
  box-sizing: border-box;
  align-items: center;
}
.snap-char-greet-tools .snap-seg button {
  height: 24px;
  min-height: 24px;
  padding: 0 10px;
  font-size: 12px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.snap-char-greet-tools .snap-btn.compact {
  height: 28px;
  min-height: 28px;
  padding: 0 10px;
  font-size: 12px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
}
.snap-char-greet-rendered:not(.is-zoom) {
  max-height: clamp(220px, 46vh, 420px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.snap-char-greet-rendered {
  padding: 9px 11px;
  border-radius: 10px;
  background: transparent;
  color: var(--snap-ink);
  font-size: 12.5px;
  line-height: 1.6;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  overscroll-behavior-x: none;
  touch-action: pan-y;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.snap-char-greet-pre {
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  overscroll-behavior-x: none;
  touch-action: pan-y;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.snap-char-greet-rendered pre,
.snap-greet-zoom-body pre {
  max-width: 100%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  overflow-x: hidden;
  box-sizing: border-box;
}
.snap-char-greet-rendered img,
.snap-char-greet-rendered table,
.snap-greet-zoom-body img,
.snap-greet-zoom-body table {
  max-width: 100%;
  box-sizing: border-box;
}
.snap-greet-iframe {
  display: block;
  width: 100%;
  max-width: 100%;
  min-height: 160px;
  height: 360px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  overflow: hidden;
}
.snap-root.is-dark .snap-char-greet-rendered {
  background: transparent;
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
  z-index: var(--z-modal-zoom);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  background: rgba(255, 255, 255, 0.48);
  backdrop-filter: blur(8px);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(8px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
}
.snap-root.is-dark .snap-greet-zoom-overlay {
  background: rgba(10, 14, 22, 0.56);
}
.snap-greet-zoom-sheet {
  box-sizing: border-box;
  max-width: 100%;
  overflow: hidden;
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
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.18);
  min-height: 0;
}
.snap-greet-zoom-head {
  min-width: 0;
  max-width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}
.snap-greet-zoom-head > .snap-row {
  flex-shrink: 0;
  min-width: 0;
}
.snap-greet-zoom-head .snap-seg,
.snap-greet-zoom-head button,
.snap-greet-zoom-head .snap-btn.compact,
.snap-greet-zoom-head .snap-icon-btn {
  height: 28px;
  min-height: 28px;
  box-sizing: border-box;
}
.snap-greet-zoom-head .snap-seg {
  padding: 0;
  gap: 0;
}
.snap-greet-zoom-head .snap-seg button {
  height: 26px;
  min-height: 26px;
  padding: 0 8px;
}
.snap-greet-zoom-head .snap-btn.compact { padding: 0 8px; }
.snap-greet-zoom-head .snap-icon-btn { width: 28px; padding: 0; flex-shrink: 0; }
@container snap-panel (max-width: 340px) {
  .snap-greet-zoom-head { flex-wrap: wrap; }
  .snap-greet-zoom-title { flex: 1 1 100%; }
  .snap-greet-zoom-head > .snap-row { margin-left: auto; }
  .snap-greet-zoom-head .snap-seg button,
  .snap-greet-zoom-head .snap-btn.compact { padding: 0 5px; }
}
@media (max-width: 420px) {
  .snap-greet-zoom-head { flex-wrap: wrap; }
  .snap-greet-zoom-title { flex: 1 1 100%; }
  .snap-greet-zoom-head > .snap-row { margin-left: auto; }
  .snap-greet-zoom-head .snap-seg button,
  .snap-greet-zoom-head .snap-btn.compact { padding: 0 5px; }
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
  max-width: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  overscroll-behavior-x: none;
  touch-action: pan-y;
  overflow-wrap: anywhere;
  word-break: break-word;
  -webkit-overflow-scrolling: touch;
  padding-right: 2px;
}
.snap-greet-zoom-pre {
  margin: 0;
  max-height: none;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  overscroll-behavior-x: none;
  touch-action: pan-y;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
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
  font-size: 12px;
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
  z-index: var(--z-modal-picker);
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  background: rgba(15, 23, 42, 0.24);
  backdrop-filter: blur(8px);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(8px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
}
.snap-root.is-dark .snap-bg-picker-overlay {
  background: rgba(4, 8, 16, 0.62);
}
.snap-bg-picker-sheet {
  width: 100%;
  max-height: min(78vh, 100%);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 18px;
  border: 1px solid var(--snap-line-strong, rgba(15, 23, 42, 0.14));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.96));
  backdrop-filter: blur(28px) saturate(180%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
  min-height: 0;
  box-sizing: border-box;
}
.snap-local-schemes-sheet.is-editing {
  height: min(88vh, 100%);
  max-height: min(88vh, 100%);
}
.snap-local-schemes-sheet.is-editing .snap-ls-scroll {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
.snap-local-schemes-sheet.is-editing .snap-ls-section {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
.snap-local-schemes-sheet.is-editing .snap-ls-partial-builder {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
.snap-local-schemes-sheet.is-editing .snap-ls-partial-list {
  flex: 1 1 auto;
  max-height: none;
  min-height: 0;
}
.snap-ss-avatar-sheet {
  max-width: 360px;
}
.snap-ss-avatar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  overflow-y: auto;
}
.snap-ss-avatar-upload-label {
  position: relative;
  cursor: pointer;
}
.snap-ss-avatar-upload-label:focus-within {
  outline: 2px solid var(--snap-accent);
  outline-offset: 2px;
}
.snap-ss-avatar-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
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
  line-height: 1.35;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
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
.snap-home-search-row.snap-tb-search-row .snap-input-wrap {
  flex: 1 1 0;
  width: auto;
}
.snap-wb-sort-select {
  -webkit-appearance: none;
  appearance: none;
  height: 32px !important;
  min-height: 32px;
  width: auto !important;
  max-width: 100% !important;
  min-width: 0;
  padding: 0 28px 0 12px !important;
  font-size: 12px;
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
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
}
.snap-root.is-dark .snap-wb-sort-select {
  background: var(--snap-btn-bg);
  border-color: var(--snap-btn-border);
  color: #E2E8F0;
}
.snap-root.is-dark .snap-wb-sort-select:hover,
.snap-root.is-dark .snap-wb-sort-select:focus {
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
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
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
}
.snap-root.is-dark .snap-tb-filter-chip:not(.active) {
  background: var(--snap-btn-bg);
  border-color: var(--snap-btn-border);
  color: #E2E8F0;
  box-shadow: none;
}
.snap-root.is-dark .snap-tb-filter-chip:not(.active):hover:not(:disabled) {
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
}
.snap-tb-action-btn,
.snap-wb-schemes-btn {
  height: 32px !important;
  min-height: 32px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 999px;
  flex-shrink: 0;
  white-space: nowrap;
  box-shadow: none;
}
.snap-tb-action-btn:not(.primary):not(.armed),
.snap-wb-schemes-btn:not(.primary):not(.armed) {
  background: var(--snap-btn-bg);
  border: 1px solid var(--snap-btn-border);
  color: var(--snap-ink);
  box-shadow: none;
}
.snap-tb-action-btn:not(.primary):not(.armed):hover:not(:disabled),
.snap-wb-schemes-btn:not(.primary):not(.armed):hover:not(:disabled) {
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
}
.snap-root.is-dark .snap-tb-action-btn:not(.primary):not(.armed),
.snap-root.is-dark .snap-wb-schemes-btn:not(.primary):not(.armed) {
  background: var(--snap-btn-bg);
  border-color: var(--snap-btn-border);
  color: #E2E8F0;
  box-shadow: none;
}
.snap-root.is-dark .snap-tb-action-btn:not(.primary):not(.armed):hover:not(:disabled),
.snap-root.is-dark .snap-wb-schemes-btn:not(.primary):not(.armed):hover:not(:disabled) {
  background: var(--snap-btn-bg-hover);
  border-color: var(--snap-btn-border);
}
.snap-wb-head-row .snap-more > summary,
.snap-pr-head-row .snap-more > summary {
  width: 32px;
  height: 32px;
  min-height: 32px;
  border-radius: 999px;
  background: var(--snap-btn-bg);
  border: 1px solid var(--snap-btn-border);
  box-shadow: none;
}
.snap-root.is-dark .snap-wb-head-row .snap-more > summary,
.snap-root.is-dark .snap-pr-head-row .snap-more > summary {
  background: var(--snap-btn-bg);
  border-color: var(--snap-btn-border);
  color: #E2E8F0;
}
.snap-pr-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
@container snap-panel (max-width: 420px) {
  .snap-pr-controls { flex-direction: row; }
  .snap-pr-head-row { flex: 1 1 0; min-width: 0; }
  .snap-pr-controls .snap-pr-action-row { flex: 0 0 auto; flex-wrap: nowrap; }
  .snap-pr-controls .snap-pr-action-spacer,
  .snap-pr-controls #snap-pr-save-as-btn { display: none; }
  .snap-pr-controls .snap-pr-action-row .snap-btn { padding-inline: 7px; }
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
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.snap-char-gl-badge {
  flex-shrink: 0;
  white-space: nowrap;
}

/* Local Entry Schemes modal (Worldbook & Preset) */
.snap-ls-mode-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
}
.snap-ls-partial-builder {
  margin-top: 8px;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.snap-ls-partial-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.snap-ls-partial-head .snap-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 30px;
}
.snap-ls-partial-list {
  max-height: 210px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-ls-partial-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 9px;
  background: var(--snap-tile);
  border: 1px solid transparent;
}
.snap-ls-partial-row.is-picked {
  border-color: var(--chrono-accent, var(--snap-accent));
  background: color-mix(in srgb, var(--chrono-accent, var(--snap-accent)) 9%, var(--snap-tile));
}
.snap-ls-partial-check {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 auto;
  min-width: 0;
  cursor: pointer;
  font-size: 12px;
  color: var(--snap-ink);
}
.snap-ls-partial-check span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-target-btn {
  flex-shrink: 0;
  min-width: 54px;
}
.snap-ls-target-btn.is-on {
  color: var(--snap-ok, #2e7d52);
  border-color: color-mix(in srgb, var(--snap-ok, #2e7d52) 45%, transparent);
  background: color-mix(in srgb, var(--snap-ok, #2e7d52) 12%, transparent);
}
.snap-ls-target-btn.is-off {
  color: var(--snap-muted);
}
.snap-ls-group-box {
  border: 1px solid var(--snap-line);
  border-radius: 10px;
  background: var(--snap-tile);
  overflow: hidden;
  flex-shrink: 0;
}
.snap-ls-group-box.is-group-off {
  opacity: 0.72;
}
.snap-ls-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 8px;
  background: color-mix(in srgb, var(--snap-inset) 65%, var(--snap-tile));
}
.snap-ls-group-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 2px 0;
  color: var(--snap-ink);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}
.snap-ls-group-toggle .snap-ls-group-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-group-chev {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  color: var(--snap-muted);
  transition: transform 0.16s ease;
}
.snap-ls-group-box.is-collapsed .snap-ls-group-chev {
  transform: rotate(-90deg);
}
.snap-ls-group-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-ls-group-items {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 4px 6px 6px 14px;
  border-top: 1px solid var(--snap-line);
}
.snap-ls-group-box.is-collapsed .snap-ls-group-items {
  display: none;
}
.snap-ls-group-tag {
  display: inline-flex;
  align-items: center;
  max-width: 96px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  color: var(--snap-muted);
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-ls-visual-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 6px;
}
.snap-ls-visual-list {
  max-height: 210px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-ls-visual-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 8px;
  background: var(--snap-inset);
  font-size: 12px;
}
.snap-ls-visual-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--snap-ink);
}
.snap-ls-visual-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-ls-state-pill {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 500;
}
.snap-ls-state-pill.is-on {
  color: var(--snap-ok, #2e7d52);
  background: color-mix(in srgb, var(--snap-ok, #2e7d52) 14%, transparent);
}
.snap-ls-state-pill.is-off {
  color: var(--snap-muted);
  background: var(--snap-tile);
}
.snap-ls-diff-tag {
  font-size: 10.5px;
  color: var(--chrono-accent, var(--snap-accent));
  font-weight: 500;
}
.snap-local-schemes-overlay {
  position: absolute;
  inset: 0;
  z-index: var(--z-modal-schemes);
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

/* Char/User share one toolbar and move low-frequency actions into the narrow menu. */
.snap-card-narrow-tools, .snap-char-tool-menu { display: none; }
.snap-card-tag-tools { flex-shrink: 0; }
.snap-tag-tools-pop { flex-direction: column; align-items: stretch; width: min(280px, calc(100vw - 48px)); box-sizing: border-box; }
.snap-tag-tools-pop .snap-row { flex-wrap: nowrap; min-width: 0; }
.snap-tag-tools-pop .snap-input { flex: 1 1 0; width: 0; min-width: 0; }
@container snap-panel (max-width: 340px) {
  .snap-tb-search-row .snap-card-inline-tool:not(.is-batch-exit) { display: none; }
  .snap-card-narrow-tools { display: block; }
  .snap-char-tool-menu { display: inline-flex; }
  .snap-card-tag-tools { position: static; }
  .snap-tag-tools-pop { right: 0; left: auto; max-width: 100%; }
  .snap-tb-search-row .is-batch-exit { padding: 0 6px; }
}
.snap-char-books { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.snap-char-book-row { display: flex; align-items: center; gap: 5px; min-width: 0; }
.snap-char-book-name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }

.snap-ls-partial-head { flex-wrap:wrap; gap:6px; }
.snap-ls-partial-head .snap-input { flex:1 1 100%; min-width:0; }
.snap-ls-item { overflow:visible; }
.snap-ls-item-actions { flex-wrap:wrap; gap:6px; }
.snap-ls-item-actions .snap-more-menu { min-width:180px; right:0; }
.snap-ls-item-actions .danger { color:var(--snap-danger); }
.snap-ls-scroll .snap-more[open] .snap-more-menu { position:absolute; right:0; width:210px; max-width:calc(100vw - 44px); }
.snap-ls-group-box .snap-ls-partial-row > span { min-width:0; overflow-wrap:anywhere; }
.snap-ls-group-box .snap-switch { flex-shrink:0; }
.snap-bg-picker-head strong { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

.snap-root .snap-local-schemes-overlay :is(input,textarea,select) { font-size:16px !important; }
.snap-ls-item-actions { flex-wrap:nowrap; }
.snap-ls-item-main { flex-basis:120px; }
.snap-ls-combo-editor,.snap-ls-combo-books { display:flex;flex-direction:column;gap:8px;min-width:0;overflow-x:hidden; }
.snap-ls-combo-book,.snap-ls-combo-add-picker { border:1px solid var(--snap-line);border-radius:14px;background:var(--snap-card);min-width:0; }
.snap-ls-combo-book .snap-group-head { position:sticky;top:0;display:flex;gap:6px;align-items:center;z-index:1;background:var(--snap-menu-bg);border-radius:14px;padding:8px; }
.snap-ls-combo-fold { display:flex;align-items:center;gap:6px;flex:1;min-width:0;border:0;background:transparent;color:var(--snap-ink);cursor:pointer; }
.snap-ls-combo-fold strong { min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.snap-ls-combo-entry { display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid var(--snap-line); }
.snap-ls-combo-entry > span { flex:1;min-width:0;overflow-wrap:anywhere; }
.snap-ls-combo-add-picker { padding:8px; }
.snap-ls-combo-add-list { display:flex;flex-direction:column;gap:4px;max-height:190px;overflow-y:auto; }
.snap-ls-partial-head { align-items:center; }
.snap-ls-group-head > input { flex-shrink:0;accent-color:var(--snap-accent); }

.snap-ls-selection-status { display:flex;align-items:center;flex-wrap:nowrap;gap:5px;width:100%;min-width:0;overflow-x:auto; }
.snap-ls-combo-fold[aria-expanded="false"] > span:first-child { transform:rotate(-90deg); }

.snap-root :is(#snap-ss-name,#snap-cv-new-name,#snap-char-desc-newver-name,#snap-pv-new-name) { font-size:16px !important; }
`;
