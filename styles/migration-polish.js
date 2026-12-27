export const MIGRATION_POLISH_STYLE = `
/* Sticky group headers in worldbook picker & save-scheme worldbook list */
.snap-ss-wb-list .snap-group-box {
  overflow: visible;
}
.snap-ss-wb-list .snap-group-head,
.snap-bp-list .snap-bp-section-title {
  position: sticky;
  top: 0;
  z-index: 6;
  border-radius: 13px 13px 0 0;
  background: var(--snap-inset);
}
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .snap-ss-wb-list .snap-group-head,
  .snap-bp-list .snap-bp-section-title {
    background: color-mix(in srgb, var(--snap-card) 82%, var(--snap-inset));
    backdrop-filter: blur(14px) saturate(145%);
    -webkit-backdrop-filter: blur(14px) saturate(145%);
  }
}
.snap-bp-list .snap-bp-section {
  margin: 0 0 10px;
  border-radius: 14px;
  border: 1px solid var(--snap-tile-border, var(--snap-line));
  background: var(--snap-card);
  box-shadow: var(--snap-tile-shadow, 0 2px 10px rgba(15, 23, 42, 0.05));
  overflow: visible;
}
.snap-root.is-dark .snap-bp-list .snap-bp-section {
  background: var(--snap-card);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.24);
}
.snap-bp-list .snap-bp-section.is-collapsed .snap-bp-section-title {
  border-radius: 13px;
  border-bottom: 0;
}
.snap-bp-list .snap-bp-section.is-expanded .snap-bp-section-title {
  border-bottom: 1px solid var(--snap-line);
}
.snap-bp-list .snap-bp-section-items {
  padding: 4px 8px 6px;
  gap: 2px;
}
.snap-bp-list .snap-bp-section-items .snap-bp-item:last-child {
  border-bottom: 0;
}
.snap-bp-section-pager {
  padding: 6px 8px 8px;
  border-top: 1px solid var(--snap-line);
}
.snap-bp-section-pager .snap-pagination {
  margin: 0;
  padding: 0;
}
/* WBO-style inline expandable worldbook picker dropdown */
.snap-toolbar.is-picker-open {
  z-index: var(--z-popover, 60);
}
.snap-wb-picker-anchor {
  position: relative;
  z-index: 8;
}
.snap-wb-picker-anchor.is-picker-open {
  z-index: var(--z-popover, 60);
}
.snap-wb-selector-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  color: var(--snap-muted);
  transition: transform 0.18s ease;
}
.snap-wb-selector-btn.is-open .snap-wb-selector-chev {
  transform: rotate(180deg);
}
.snap-wb-picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-popover, 60) - 1);
  background: transparent;
}
.snap-wb-picker-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: var(--z-popover, 60);
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  max-height: min(68vh, 520px);
  padding: 10px;
  border-radius: 16px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.86));
  box-shadow: var(--snap-menu-shadow, 0 12px 32px rgba(15, 23, 42, 0.12));
  overflow: hidden;
}
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .snap-wb-picker-dropdown {
    backdrop-filter: blur(22px) saturate(160%);
    backdrop-filter: var(--snap-glass-filter);
    -webkit-backdrop-filter: blur(22px) saturate(160%);
    -webkit-backdrop-filter: var(--snap-glass-filter);
  }
}
.snap-root.is-dark .snap-wb-picker-dropdown {
  background: rgba(18, 20, 27, 0.9);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.snap-wb-picker-fixed {
  flex: 0 0 auto;
  padding: 0 0 8px;
}
.snap-wb-picker-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 1px;
}
.snap-wb-picker-dropdown input[type="text"] {
  font-size: 16px;
}
@supports (-webkit-touch-callout: none) {
  .snap-wb-picker-dropdown,
  .snap-pr-picker-dropdown {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background: rgba(248, 249, 252, 0.99) !important;
  }
  .snap-root.is-dark .snap-wb-picker-dropdown,
  .snap-root.is-dark .snap-pr-picker-dropdown {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    background: rgba(22, 24, 31, 0.99) !important;
  }
}
.snap-pr-trigger-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  margin-left: 6px;
}
.snap-preset-live-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  color: var(--chrono-accent, var(--snap-accent));
  background: rgba(var(--snap-accent-rgb, 80, 108, 148), 0.12);
  border: 1px solid rgba(var(--snap-accent-rgb, 80, 108, 148), 0.24);
}
.snap-preset-live-badge.is-preview {
  color: var(--snap-muted);
  background: var(--snap-row-bg);
  border-color: var(--snap-line);
}
.snap-pr-picker-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-pr-picker-item {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 38px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--snap-ink);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.snap-pr-picker-item.is-selected {
  background: rgba(var(--snap-accent-rgb, 80, 108, 148), 0.12);
  border-color: rgba(var(--snap-accent-rgb, 80, 108, 148), 0.24);
  font-weight: 600;
}
@media (hover: hover) and (pointer: fine) {
  .snap-pr-picker-item:hover {
    background: var(--snap-row-bg);
  }
}
.snap-pr-picker-name {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-pr-picker-badges {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-ss-wb-entry-wrap.is-expanded > .snap-ss-wb-row {
  position: sticky;
  top: 36px;
  z-index: 5;
  background: var(--snap-menu-bg);
  backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
  border-radius: 13px 13px 0 0;
  background: transparent;
  color: var(--snap-ink);
  cursor: pointer;
  font: inherit;
  font-size: var(--chrono-fs-section, 12.5px);
  font-weight: 600;
  text-align: left;
  padding: 9px 11px;
  margin-bottom: 0;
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
  background: var(--snap-inset);
  outline: none;
}
.snap-root.is-dark .snap-bp-section-title {
  background: var(--snap-inset);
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
  background: var(--snap-inset);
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
  background: var(--snap-inset);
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
  background: transparent;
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
  background: rgba(255, 255, 255, 0.48);
  backdrop-filter: blur(8px);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(8px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  pointer-events: auto;
}
.snap-root.is-dark .snap-vd-overlay {
  background: rgba(10, 14, 22, 0.56);
}
.snap-vd-sheet {
  position: relative;
  width: min(94vw, 1180px);
  height: min(88vh, 820px);
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  backdrop-filter: blur(32px) saturate(180%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.snap-root.is-dark .snap-vd-dir-trigger {
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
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
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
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
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  overflow: hidden;
}
.snap-root.is-dark .snap-vd-pane {
  border-color: var(--snap-tile-border);
  background: var(--snap-tile);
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
  font-family: var(--snap-font-sans);
  font-size: 13px;
  line-height: 1.65;
}
.snap-vd-unified-scroll {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  font-family: var(--snap-font-sans);
  font-size: 12.5px;
  line-height: 1.6;
  border-radius: var(--snap-radius-card, 14px);
  border: 1px solid var(--snap-tile-border);
  background: var(--snap-tile);
  display: flex;
  flex-direction: column;
}
.snap-root.is-dark .snap-vd-unified-scroll {
  border-color: var(--snap-tile-border);
  background: var(--snap-tile);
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
`;
