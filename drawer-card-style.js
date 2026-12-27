export const DRAWER_CARD_STYLE = `/* Single-layer Glass Item Cards (User / Char) */
.snap-dual-status {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}
.snap-status-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 4px 7px;
  border-radius: 8px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-status-pill strong {
  color: var(--snap-ink);
  font-weight: 650;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-series-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  padding: 3px 4px 1px;
  font-size: 12px;
  font-weight: 600;
  color: var(--snap-muted);
  letter-spacing: 0.01em;
}
.snap-item-card {
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border, rgba(255, 255, 255, 0.76));
  border-radius: 16px;
  padding: 10px 11px;
  box-shadow: var(--snap-tile-shadow);
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.snap-item-card:hover {
  background: var(--snap-tile-hover);
}
.snap-item-card.is-host-active {
  border-color: color-mix(in srgb, var(--snap-accent) 44%, var(--snap-line));
  box-shadow: inset 2px 0 0 var(--snap-accent), var(--snap-tile-shadow);
}
.snap-item-card.is-browsing {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 36%, var(--snap-line));
}
.snap-item-card.is-selected {
  background: var(--snap-card-strong);
  border-color: var(--snap-accent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--snap-accent) 26%, transparent), var(--snap-tile-shadow);
}
.snap-batch-card-check {
  margin-top: 11px !important;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.snap-item-head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.snap-item-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  padding: 0;
  cursor: pointer;
}
.snap-thumb-box {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  font-size: 16px;
  font-weight: 600;
  border: 1px solid var(--snap-line);
  user-select: none;
}
.snap-thumb-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
  display: block;
}
.snap-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-item-title-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  min-width: 0;
}
.snap-item-name {
  font-size: 14px;
  font-weight: 650;
  color: var(--snap-ink);
  word-break: break-word;
}
.snap-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: var(--snap-muted);
  word-break: break-word;
}
.snap-card-expand {
  border-top: 1px solid var(--snap-line);
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-lock-indicator {
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid transparent;
  background: var(--snap-inset);
  color: var(--snap-muted);
  flex-shrink: 0;
}
.snap-lock-indicator.is-locked {
  color: var(--snap-warn);
  background: var(--snap-warn-soft);
  border-color: color-mix(in srgb, var(--snap-warn) 32%, transparent);
}
.snap-tag-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

/* Toolbar (2-row / horizontal scroll chips) */
.snap-toolbar {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tb-row {
  position: relative;
  z-index: 6;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.snap-tb-row:has(.snap-more[open]),
.snap-tb-row:has(.snap-tag-create-pop) {
  z-index: 50;
}
.snap-tag-create-wrap {
  position: relative;
  z-index: 18;
  flex-shrink: 0;
}
.snap-tag-create-pop {
  position: absolute;
  top: calc(100% + 5px);
  right: 0;
  z-index: 60;
  display: flex;
  gap: 5px;
  width: min(258px, 78vw);
  padding: 7px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  border-radius: 14px;
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.82));
  backdrop-filter: blur(28px) saturate(185%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-menu-shadow, 0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff);
  isolation: isolate;
}
.snap-tag-create-pop .snap-input {
  flex: 1;
  min-width: 0;
}
@media (max-width: 639px) {
  .snap-tb-row:has(.snap-tag-create-pop) {
    position: relative;
  }
  .snap-tag-create-wrap {
    position: static;
  }
  .snap-tag-create-pop {
    left: 0;
    right: 0;
    width: 100%;
    box-sizing: border-box;
  }
}
.snap-chip-strip {
  position: relative;
  z-index: 1;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 1px;
  min-width: 0;
  scrollbar-width: none !important;
}
.snap-chip-strip::-webkit-scrollbar {
  display: none !important;
  width: 0;
  height: 0;
}

/* Scrollable Body */
.snap-body {
  flex: 1;
  min-height: 0;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

/* Footer */
.snap-footer {
  position: relative;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px calc(13px + env(safe-area-inset-bottom, 0px));
  background: transparent;
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-footer.is-batch-bar {
  padding: 9px 12px calc(12px + env(safe-area-inset-bottom, 0px));
  background: var(--snap-row-bg);
}
.snap-batch-tag-wrap {
  position: relative;
  width: 100%;
  min-width: 0;
}
.snap-batch-bar-row {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.snap-batch-count {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--snap-muted);
  margin-right: auto;
  white-space: nowrap;
}
.snap-batch-count strong {
  color: var(--snap-ink);
}
.snap-batch-tag-pop {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 10px);
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 16px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.82));
  backdrop-filter: blur(28px) saturate(185%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-menu-shadow, 0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff);
  isolation: isolate;
}
.snap-batch-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  max-height: 140px;
  overflow-y: auto;
}
.snap-batch-tag-option {
  padding: 2px 4px;
}
.snap-foot-meta {
  font-size: 12px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Secondary Slide-Over Subpage (shares outer drawer glass — no double-alpha stacking) */
.snap-subpage {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  background: transparent;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  transform: translateX(102%);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.snap-subpage.is-open {
  transform: none;
  pointer-events: auto;
}
.snap-sub-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
  padding: 12px 12px 10px 14px;
  background: var(--snap-head-bg);
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.snap-sub-title {
  flex: 1 1 0;
  min-width: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#snap-sub-back-btn,
#snap-sub-close-btn {
  flex: 0 0 auto;
}
#snap-sub-close-btn {
  order: 99;
  margin-left: 2px;
}
@media (max-width: 680px), (pointer: coarse) {
  #snap-sub-back-btn,
  #snap-sub-close-btn {
    min-width: 36px;
    min-height: 36px;
  }
}
.snap-sub-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.snap-subpage:not(.is-book-picker) .snap-sub-body > * {
  flex-shrink: 0;
}
.snap-sub-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  padding: 11px 14px calc(15px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-pe-avatar-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.snap-pe-avatar-preview {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 16px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid var(--snap-glass-border);
  background: var(--snap-inset);
  box-shadow: var(--snap-tile-shadow);
}
.snap-pe-avatar-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-width: 0;
}
.snap-confirm-box {
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.snap-confirm-box > .snap-row-nowrap {
  align-self: flex-end;
}

/* Save Snapshot Overhaul: Micro Scene Tags, 2-Column Scope Grid & Grouped Worldbooks */
.snap-ss-caption {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--snap-muted);
  letter-spacing: 0.01em;
}
.snap-ss-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-micro-strip {
  gap: 5px;
  flex-wrap: wrap;
  overflow: visible;
}
.snap-micro-chip {
  appearance: none;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--snap-muted);
  background: var(--snap-row-bg);
  border: 1px solid var(--snap-line);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.snap-micro-chip:hover {
  color: var(--snap-ink);
  background: var(--snap-tile);
}
.snap-micro-chip.active {
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border-color: color-mix(in srgb, var(--snap-accent) 34%, transparent);
  font-weight: 600;
}
.snap-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.snap-scope-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.snap-scope-tile:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}
.snap-scope-tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 9px 10px;
  border-radius: 13px;
  background: var(--snap-row-bg);
  border: 1px solid var(--snap-line);
  color: var(--snap-muted);
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.snap-scope-tile:hover {
  background: var(--snap-tile);
  color: var(--snap-ink);
}
.snap-scope-tile.is-checked {
  background: var(--snap-accent-soft);
  border-color: color-mix(in srgb, var(--snap-accent) 38%, transparent);
  color: var(--snap-ink);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
}
.snap-scope-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: inherit;
  flex-shrink: 0;
}
.snap-scope-tile.is-checked .snap-scope-icon {
  color: var(--snap-accent);
}
.snap-scope-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-scope-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.25;
}
.snap-scope-sub {
  min-width: 0;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.25;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-scope-sub-btn {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0;
  margin: 0;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  max-width: 100%;
  width: fit-content;
}
.snap-scope-tile.is-checked .snap-scope-sub-btn {
  color: var(--snap-accent);
  font-weight: 500;
}
.snap-scope-sub-btn:hover {
  text-decoration: underline;
}
.snap-scope-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: transparent;
  flex-shrink: 0;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.snap-scope-tile.is-checked .snap-scope-check {
  background: var(--snap-cta-bg);
  border-color: transparent;
  color: #ffffff;
}
.snap-ss-opt-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.snap-ss-wb-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-ss-wb-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 9px;
  cursor: pointer;
  transition: background-color 0.13s ease;
}
.snap-ss-wb-item:hover {
  background: var(--snap-inset);
}
.snap-ss-wb-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 1px;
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
.snap-sub-foot #snap-ss-confirm-btn {
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}

/* Layered Cards & Notice Strips */
.snap-card {
  background: var(--snap-card);
  border: 1px solid var(--snap-tile-border, rgba(255, 255, 255, 0.76));
  border-radius: 16px;
  padding: 11px 12px;
  box-shadow: var(--snap-tile-shadow);
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.snap-card:hover {
  background: var(--snap-tile-hover);
}
.snap-card.is-selected {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}
.snap-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.snap-card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--snap-ink);
  word-break: break-word;
}
.snap-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-note {
  font-size: 12px;
  color: var(--snap-muted);
  word-break: break-word;
}

.snap-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 11px;
  border-radius: 12px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-size: 12px;
  color: var(--snap-ink);
}
.snap-strip.is-warn {
  background: var(--snap-warn-soft);
  border-color: color-mix(in srgb, var(--snap-warn) 22%, transparent);
  color: var(--snap-warn);
}
.snap-strip.is-danger {
  background: var(--snap-danger-soft);
  border-color: color-mix(in srgb, var(--snap-danger) 26%, transparent);
  color: var(--snap-danger);
}
.snap-strip.is-ok {
  background: var(--snap-ok-soft);
  border-color: color-mix(in srgb, var(--snap-ok) 24%, transparent);
  color: var(--snap-ok);
}

.snap-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--snap-ink);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0;
  min-width: 0;
  max-width: 100%;
}

.snap-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  padding: 28px 16px;
  color: var(--snap-muted);
  font-size: 12.5px;
}

/* Snapshot detail resolved regex names & read-only role-book badge */
.snap-rg-resolved-name {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.snap-rg-resolved-name > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-wb-role-badge {
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  flex-shrink: 0;
}

/* Version migration stacked selector layout */
.snap-migration-versions-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.snap-migration-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  color: var(--snap-muted);
  font-size: 14px;
  opacity: 0.72;
}

/* Bind character rows & expandable cleaned chat previews */
.snap-bind-char-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 8px;
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  min-width: 0;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-bind-char-row:hover {
  background: var(--snap-tile-hover);
}
.snap-bind-char-row.is-bound {
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
  background: var(--snap-accent-soft);
}
.snap-bind-char-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}
.snap-bind-char-title {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  min-width: 0;
}
.snap-bind-char-title strong {
  font-size: 13px;
  font-weight: 620;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.snap-bind-char-copy small {
  font-size: 11.5px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.snap-bind-chat-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: auto;
  max-height: none;
  overflow: visible;
}
.snap-chat-card {
  flex: 0 0 auto;
  flex-shrink: 0;
  height: auto;
  border-radius: 13px;
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  overflow: hidden;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-chat-card:hover {
  background: var(--snap-tile);
}
.snap-chat-card.is-bound {
  border-color: color-mix(in srgb, var(--snap-accent) 40%, var(--snap-line));
}
.snap-chat-card.is-expanded {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 36%, var(--snap-line));
}
.snap-chat-card-head {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  padding: 9px 10px;
}
.snap-chat-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.snap-chat-toggle {
  appearance: none;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 6px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  padding: 0;
  text-align: left;
  cursor: pointer;
}
.snap-chat-title {
  font-size: var(--chrono-fs-item, 13px);
  font-weight: 500;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}
.snap-chat-summary-btn {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
  padding: 0 0 0 18px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
}
.snap-bind-action-btn,
.snap-bind-char-row > [data-bind-char] {
  flex-shrink: 0;
  white-space: nowrap;
  border-radius: 999px;
  height: 28px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 500;
  background: var(--snap-btn-bg, var(--snap-card));
  border-color: var(--snap-btn-border, var(--snap-line));
  box-shadow: none;
}
.snap-bind-action-btn.soft,
.snap-bind-char-row > [data-bind-char].soft {
  background: var(--snap-accent-soft);
  border-color: color-mix(in srgb, var(--snap-accent) 32%, transparent);
  color: var(--snap-accent);
}
.snap-chat-toggle .snap-entry-chev {
  flex-shrink: 0;
}
.snap-chat-card.is-expanded .snap-entry-chev {
  transform: rotate(0deg);
}
.snap-chat-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  flex-direction: column;
  gap: 3px;
}
.snap-chat-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.snap-chat-title-row strong {
  font-size: var(--chrono-fs-item, 13px);
  font-weight: 500;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}
.snap-chat-meta {
  font-size: var(--chrono-fs-meta, 11.5px);
  color: var(--snap-meta-ink, #64748B);
  white-space: nowrap;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
.snap-chat-snippet {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: var(--chrono-fs-meta, 11.5px);
  line-height: 1.45;
  color: var(--snap-meta-ink, #64748B);
  word-break: break-word;
}
.snap-chat-preview-box {
  flex-shrink: 0;
  border-top: 1px solid var(--snap-line);
  background: var(--snap-inset);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: none;
  overflow: visible;
}
.snap-chat-msg {
  padding: 6px 9px;
  border-radius: 10px;
  background: var(--snap-tile);
  border: 1px solid var(--snap-line);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.snap-chat-msg.is-user {
  border-left: 2px solid var(--snap-accent);
}
.snap-chat-msg.is-char {
  border-left: 2px solid var(--snap-ok);
}
.snap-chat-speaker {
  font-size: 11px;
  font-weight: 650;
  color: var(--snap-muted);
}
.snap-chat-msg p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--snap-ink);
  word-break: break-word;
  white-space: pre-wrap;
}

.snap-plan-manifest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  margin: 1px 0 2px;
}
.snap-manifest-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 152px;
  height: 21px;
  padding: 0 6.5px;
  border-radius: 6px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  color: var(--snap-muted);
  font-size: 11.5px;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
  box-sizing: border-box;
}
.snap-manifest-pill > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-manifest-ico { display: inline-flex; flex: 0 0 11px; }
.snap-manifest-val { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.snap-manifest-pill.is-warn {
  color: var(--snap-warn);
  border-color: color-mix(in srgb, var(--snap-warn) 34%, transparent);
  background: color-mix(in srgb, var(--snap-warn) 10%, transparent);
}
.snap-manifest-pill.is-bind {
  border-radius: 999px;
  color: var(--snap-accent);
  border-color: color-mix(in srgb, var(--snap-accent) 26%, transparent);
  background: color-mix(in srgb, var(--snap-accent) 8%, transparent);
}
.snap-manifest-pill.is-bind.is-current {
  font-weight: 600;
  border-color: color-mix(in srgb, var(--snap-accent) 44%, transparent);
  background: color-mix(in srgb, var(--snap-accent) 16%, transparent);
}
.snap-manifest-pill svg {
  width: 11px;
  height: 11px;
  flex-shrink: 0;
  opacity: 0.85;
}

.snap-vs-extra-fields {
  border-radius: 11px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  padding: 0;
  overflow: hidden;
}
.snap-vs-extra-fields > summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 11px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--snap-muted);
  cursor: pointer;
  user-select: none;
}
.snap-vs-extra-fields > summary::-webkit-details-marker { display: none; }
.snap-vs-extra-fields-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 10px 10px;
}


button.snap-manifest-pill.is-clickable { appearance:none; cursor:pointer; font-family:inherit; }
button.snap-manifest-pill.is-clickable:hover { filter:brightness(1.06); }
button.snap-manifest-pill.is-clickable:active { transform:scale(.96); }
`;
