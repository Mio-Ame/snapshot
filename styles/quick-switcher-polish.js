export const QUICK_SWITCHER_POLISH_STYLE = `
/* Unified Mini Quick Switcher (edge / ball / extensions menu) */
.snap-qs-panel {
  position: fixed;
  z-index: var(--z-quick-switcher, 80);
  width: 300px;
  min-height: min(232px, var(--snap-qs-height, 420px));
  max-height: var(--snap-qs-height, 420px);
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
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(26px) saturate(185%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-glass-shadow, 0 8px 26px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9));
  color: var(--snap-ink);
  font-variant-numeric: tabular-nums;
  pointer-events: auto;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}
.snap-qs-panel:not(.is-open) {
  pointer-events: none;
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
  --snap-head-bg: transparent;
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
.snap-qs-panel.is-centered .snap-qs-head {
  --snap-head-bg: transparent;
  cursor: grab;
}
.snap-qs-panel.is-resizing { transition: none !important; user-select: none; -webkit-user-select: none; }
.snap-qs-resize { position: absolute; z-index: 5; touch-action: none; user-select: none; -webkit-user-select: none; }
.snap-qs-resize.is-n, .snap-qs-resize.is-s { left: 12px; right: 12px; height: 7px; cursor: ns-resize; }
.snap-qs-resize.is-n { top: 0; }
.snap-qs-resize.is-s { bottom: 0; }
.snap-qs-resize.is-e, .snap-qs-resize.is-w { top: 12px; bottom: 12px; width: 7px; cursor: ew-resize; }
.snap-qs-resize.is-e { right: 0; }
.snap-qs-resize.is-w { left: 0; }
.snap-qs-resize.is-ne, .snap-qs-resize.is-nw, .snap-qs-resize.is-se, .snap-qs-resize.is-sw { width: 14px; height: 14px; }
.snap-qs-resize.is-ne, .snap-qs-resize.is-nw { top: 0; }
.snap-qs-resize.is-se, .snap-qs-resize.is-sw { bottom: 0; }
.snap-qs-resize.is-ne, .snap-qs-resize.is-se { right: 0; }
.snap-qs-resize.is-nw, .snap-qs-resize.is-sw { left: 0; }
.snap-qs-resize.is-ne, .snap-qs-resize.is-sw { cursor: nesw-resize; }
.snap-qs-resize.is-nw, .snap-qs-resize.is-se { cursor: nwse-resize; }
.snap-qs-resize.is-se::after { content: ''; position: absolute; right: 4px; bottom: 4px; width: 6px; height: 6px; border-right: 1px solid var(--snap-muted); border-bottom: 1px solid var(--snap-muted); opacity: .5; }
.snap-qs-head {
  --snap-head-bg: transparent;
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
  background: var(--snap-inset);
  flex-shrink: 0;
}
.snap-root.is-dark .snap-qs-seg {
  background: var(--snap-inset);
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
  background: var(--snap-tile);
  color: var(--snap-ink);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}
.snap-root.is-dark .snap-qs-seg button {
  color: #CBD5E1;
}
.snap-root.is-dark .snap-qs-seg button.active {
  background: var(--snap-tile);
  color: var(--snap-ink);
  box-shadow: none;
}
.snap-qs-body {
  flex: 1 1 auto;
  min-height: 0;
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
  background: var(--snap-tile, rgba(255, 255, 255, 0.06));
  border-color: rgba(255, 255, 255, 0.09);
  color: #F1F5F9;
}
.snap-root.is-dark .snap-qs-item:hover {
  background: var(--snap-tile-hover);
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
  border: 1px solid var(--snap-btn-border);
  background: var(--snap-btn-bg);
  color: var(--snap-muted);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.snap-qs-filter-chip:hover:not(.active) {
  background: var(--snap-btn-bg-hover);
  color: var(--snap-ink);
}
.snap-qs-filter-chip.active {
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
  color: var(--snap-ink);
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
  background: var(--snap-tile);
  border-color: var(--snap-tile-border);
  color: var(--snap-ink);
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
  background: var(--snap-inset);
}
.snap-qs-status.is-primary {
  color: var(--snap-accent);
  background: var(--snap-accent-soft);
  font-weight: 600;
}
.snap-root.is-dark .snap-qs-status {
  color: #CBD5E1;
  background: var(--snap-inset);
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
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 10px;
  margin: 0 2px 2px;
  border-radius: 10px;
  border: 1px solid var(--snap-line);
  background: transparent;
  font-size: 11px;
  line-height: 1.45;
  color: var(--snap-muted);
}
.snap-root.is-dark .snap-qs-preview-box {
  background: transparent;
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
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(14px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  font-size: 11.5px;
  color: var(--snap-ink);
}
.snap-root.is-dark .snap-qs-undo-bar {
  background: var(--snap-tile-hover);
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

/* One sliding capsule is shared by the drawer, editors, and the quick switcher. */
.snap-root :is(.snap-seg,.snap-qs-seg) {
  position: relative; isolation: isolate; padding: 3px; border-radius: 999px;
  background: rgba(15,23,42,.055); box-shadow: inset 0 1px 2px rgba(15,23,42,.06);
}
.snap-root.is-dark :is(.snap-seg,.snap-qs-seg) { background: rgba(255,255,255,.07); }
.snap-root :is(.snap-seg,.snap-qs-seg) > :is(button,.snap-seg-btn) { position: relative; z-index: 1; }
.snap-root :is(.snap-seg,.snap-qs-seg).has-liquid-thumb > :is(button,.snap-seg-btn) {
  background: transparent !important; border-color: transparent !important; box-shadow: none !important;
}
.snap-root :is(.snap-seg,.snap-qs-seg).has-liquid-thumb > :is(.active,.is-active,[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]) { color: var(--snap-ink); }
.snap-root.is-dark :is(.snap-seg,.snap-qs-seg).has-liquid-thumb > :is(.active,.is-active,[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]) { color: #fff; }
.snap-seg-thumb {
  position: absolute; top: 3px; bottom: 3px; left: 0; z-index: 0; pointer-events: none;
  border-radius: 999px; box-sizing: border-box;
  background: linear-gradient(180deg, rgba(255,255,255,.86), rgba(255,255,255,.64));
  border: 1px solid rgba(255,255,255,.88);
  box-shadow: 0 2px 8px rgba(15,23,42,.10), 0 1px 2px rgba(15,23,42,.05), inset 0 1px 0 rgba(255,255,255,.96);
  transition: transform .28s cubic-bezier(.32,1.18,.42,1), width .28s cubic-bezier(.32,1.18,.42,1);
}
.snap-root.is-dark .snap-seg-thumb {
  background: linear-gradient(180deg, rgba(255,255,255,.20), rgba(255,255,255,.12));
  border-color: rgba(255,255,255,.22);
  box-shadow: 0 2px 10px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.24);
}
.snap-seg-thumb.is-gliding { will-change: transform, width; filter: none; box-shadow: 0 3px 12px rgba(var(--chrono-accent-rgb),.18), inset 0 1px 0 rgba(255,255,255,.96); }
.snap-root.is-solid-texture .snap-seg-thumb { background: #fff; border-color: var(--snap-line); }
.snap-root.is-dark.is-solid-texture .snap-seg-thumb { background: #3b4355; }
.snap-seg-thumb.is-instant { transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .snap-seg-thumb { transition: none !important; will-change: auto !important; }
}
`;
