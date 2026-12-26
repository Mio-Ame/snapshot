export const SNAPSHOT_POLISH_STYLE = `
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
`;
