export const EDITOR_POLISH_STYLE = `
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
  transform: rotate(0deg);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-token-bar-chev svg {
  width: 14px;
  height: 14px;
  stroke-width: 1.6;
}
.snap-token-bar.is-open .snap-token-bar-chev {
  transform: rotate(180deg);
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
  font-family: var(--snap-font-sans);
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
  font-family: var(--snap-font-sans);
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
/* Expanded live worldbook rows retain the existing token card layout. */
.snap-tok-book-name.is-clickable {
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  text-align: left;
  color: var(--snap-ink);
}
.snap-tok-book-chev { display: inline-flex; flex-shrink: 0; transform: rotate(-90deg); }
.snap-tok-book-chev.is-open { transform: none; }
.snap-tok-book-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.snap-tok-book-unmount {
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font-size: 11px;
  border-radius: 6px;
  cursor: pointer;
  padding: 3px 5px;
}
.snap-tok-entry-list { display: grid; gap: 5px; margin: 4px 0 4px 8px; }
.snap-tok-entry-row { display: flex; align-items: center; gap: 8px; }
.snap-tok-entry-main { flex: 1; min-width: 0; }
.snap-tok-entry-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.snap-tok-entry-name { display: flex; align-items: center; min-width: 0; gap: 5px; font-size: 11.5px; }
.snap-tok-entry-name > span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.snap-tok-entry-switch { flex-shrink: 0; display: flex; align-items: center; }
.snap-tok-entry-switch input { accent-color: var(--snap-accent); cursor: pointer; }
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
.snap-root.is-dark .snap-pe-cam-badge {
  border-color: rgba(255, 255, 255, 0.24);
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
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.01;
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
.snap-user-preview-pre,
.snap-char-preview-pre {
  padding: 10px 12px;
  max-height: none;
  overflow: visible;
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
`;
