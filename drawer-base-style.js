export const DRAWER_BASE_STYLE = `:host {
  all: initial;
  position: fixed;
  inset: 0;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 2147482000;
  font-size: 14px;
  line-height: 1.6;
  color: var(--snap-ink, #172030);
  --chrono-fs-page-title: 14.5px;
  --chrono-fs-section: 12.5px;
  --chrono-fs-item: 13px;
  --chrono-fs-body: 12.5px;
  --chrono-fs-control: 12px;
  --chrono-fs-meta: 11.5px;
  --chrono-fs-micro: 11px;
  --chrono-accent-rgb: 78, 110, 129;
  --z-subpage: 10;
  --z-popover: 60;
  --z-quick-switcher: 80;
  --z-modal-base: 100;
  --z-modal-diff: 200;
  --z-toast: 2147483647;
}

:host {
  --snap-font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
  --snap-font-serif: "SF Pro Text", "Helvetica Neue", "Songti SC", "Noto Serif SC", "Source Han Serif SC", sans-serif;
  --snap-font-body: var(--snap-font-sans);
}

:host, .snap-root, button, input, select, textarea {
  font-family: var(--snap-font-body, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif);
}

.snap-dashboard-stat-value,
.snap-dashboard-stat-value strong,
.snap-plan-time,
.snap-badge,
.snap-token-bar-value,
.snap-slider-head strong,
.snap-qs-tag {
  font-family: var(--snap-font-sans, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif);
  font-variant-numeric: tabular-nums;
}

:where(button, select) {
  appearance: none;
  border: none;
}

*, *::before, *::after {
  box-sizing: border-box;
}

* {
  scrollbar-width: thin;
  scrollbar-color: rgba(100, 116, 139, 0.28) transparent;
}
/* WHY: Chromium needs auto here for its pixel-sized pseudo-elements to take effect. */
@supports selector(::-webkit-scrollbar) {
  * { scrollbar-width: auto; scrollbar-color: auto; }
}
*::-webkit-scrollbar { width: 5px; height: 5px; }
*::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.28); border-radius: 999px; }
*::-webkit-scrollbar-thumb:hover { background: rgba(100, 116, 139, 0.48); }

[hidden] {
  display: none !important;
}

details > summary {
  list-style: none;
}
details > summary::-webkit-details-marker,
details > summary::marker {
  display: none;
  content: "";
}

.snap-root {
  --snap-vv-h: 100dvh;
  --snap-vv-top: 0px;
  --snap-glass: rgba(246, 248, 252, 0.46);
  --snap-glass-glow: linear-gradient(150deg, rgba(var(--chrono-accent-rgb), 0.08), rgba(255, 255, 255, 0.22) 50%, rgba(var(--chrono-accent-rgb), 0.04));
  --snap-head-bg: linear-gradient(180deg, rgba(var(--chrono-accent-rgb), 0.095) 0%, rgba(var(--chrono-accent-rgb), 0.06) 100%);
  --snap-head-icon-ink: #525B66;
  --snap-head-hover-bg: rgba(15, 23, 42, 0.055);
  --snap-head-active-bg: rgba(15, 23, 42, 0.10);
  --snap-solid: #f7f8f6;
  --snap-menu-bg: rgba(255, 255, 255, 0.82);
  --snap-menu-border: rgba(255, 255, 255, 0.92);
  --snap-menu-shadow: 0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff;
  --snap-ink: #1f2429;
  --snap-muted: #5f6772;
  --snap-meta-ink: #64748B;
  --snap-fine: #606a78;
  --snap-micro: #6e7785;
  --snap-card: rgba(255, 255, 255, 0.60);
  --snap-tile: rgba(255, 255, 255, 0.60);
  --snap-tile-hover: rgba(255, 255, 255, 0.72);
  --snap-tile-border: rgba(255, 255, 255, 0.68);
  --snap-tile-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.78), 0 2px 10px rgba(15, 23, 42, 0.04);
  --snap-row-bg: rgba(255, 255, 255, 0.44);
  --snap-card-strong: rgba(255, 255, 255, 0.72);
  --snap-inset: rgba(34, 49, 59, 0.045);
  --snap-line: rgba(34, 49, 59, 0.085);
  --snap-specular: rgba(255, 255, 255, 0.86);
  --snap-glass-border: rgba(255, 255, 255, 0.78);
  --snap-glass-filter: blur(var(--snap-blur, 28px)) saturate(185%);
  --snap-glass-shadow: 0 20px 50px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92);
  --snap-cta-bg: #4E6E81;
  --snap-cta-bg-hover: #426072;
  --snap-cta-ink: #ffffff;
  --snap-cta-border: rgba(255, 255, 255, 0.35);
  --snap-cta-shadow: 0 1px 3px rgba(var(--chrono-accent-rgb), 0.08);
  --chrono-accent-rgb: 78, 110, 129;
  --snap-accent: #4E6E81;
  --snap-accent-soft: rgba(82, 109, 119, 0.12);
  --snap-accent-ink: #ffffff;
  --snap-switch-track: rgba(34, 49, 59, 0.15);
  --snap-switch-on: #526d77;
  --snap-blur: 36px;
  --snap-backdrop-alpha: 0;
  --snap-ok: #3b6950;
  --snap-ok-soft: rgba(74, 124, 96, 0.12);
  --snap-warn: #7c5624;
  --snap-warn-soft: rgba(194, 138, 60, 0.11);
  --snap-danger: #983a42;
  --snap-danger-soft: rgba(168, 68, 76, 0.11);
  position: fixed;
  inset: 0;
  pointer-events: none;
  color: var(--snap-ink);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}

/* Backdrop (inert: non-modal pass-through sidebar) */
.snap-backdrop {
  position: fixed;
  inset: 0;
  display: none;
  background: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  opacity: 0;
  pointer-events: none !important;
  z-index: 1;
}
.snap-root.is-open .snap-backdrop {
  pointer-events: none !important;
}

/* Collapsed Launcher: Edge Strip or Floating Glass Ball */
.snap-ear {
  position: fixed;
  top: 38vh;
  left: 0;
  padding: 0;
  margin: 0;
  border: 1px solid var(--snap-glass-border);
  background: var(--snap-glass);
  color: var(--snap-ink);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-glass-shadow);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  will-change: transform;
  z-index: 2;
  opacity: 0.88;
  transition: opacity 0.2s ease, background-color 0.2s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), left 0.24s cubic-bezier(0.22, 1, 0.36, 1), right 0.24s cubic-bezier(0.22, 1, 0.36, 1), width 0.18s ease, border-radius 0.18s ease;
}
.snap-ear:hover,
.snap-ear:focus-visible {
  opacity: 1;
  background: var(--snap-card-strong);
}
.snap-ear:active,
.snap-ear.is-dragging {
  cursor: grabbing;
  opacity: 1;
  transition: none;
}

/* Mode 1: Edge Strip */
.snap-ear.is-mode-edge {
  width: 14px;
  height: 56px;
  border-left: none;
  border-radius: 0 10px 10px 0;
}
.snap-ear.is-mode-edge:hover,
.snap-ear.is-mode-edge:focus-visible {
  width: 20px;
}
.snap-ear.is-mode-edge.is-right {
  left: auto;
  right: 0;
  border-left: 1px solid var(--snap-glass-border);
  border-right: none;
  border-radius: 10px 0 0 10px;
}

/* Mode 2: Floating Glass Ball (half-hidden at screen edge when idle) */
.snap-ear.is-mode-ball {
  width: 44px;
  height: 44px;
  padding: 6px;
  overflow: hidden;
  border-radius: 50%;
  transform: translateX(-42%);
  background-image: var(--snap-glass-glow);
}
.snap-ear.is-mode-ball img.snap-ear-brand-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  display: block;
}
.snap-root.is-dark .snap-ear.is-mode-ball img.snap-ear-brand-img {
  filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.22));
}
.snap-ear.is-mode-ball.is-right {
  left: auto;
  right: 0;
  transform: translateX(42%);
}
.snap-ear.is-mode-ball:hover,
.snap-ear.is-mode-ball:focus-visible,
.snap-ear.is-mode-ball.is-dragging {
  transform: translateX(6px);
}
.snap-ear.is-mode-ball.is-right:hover,
.snap-ear.is-mode-ball.is-right:focus-visible,
.snap-ear.is-mode-ball.is-right.is-dragging {
  transform: translateX(-6px);
}
.snap-ear.is-mode-ball.is-dragging {
  transform: none;
}

.snap-ear.is-hidden,
.snap-root.is-open .snap-ear {
  opacity: 0 !important;
  pointer-events: none !important;
  visibility: hidden;
  transform: scale(0.85);
}

/* Independent Non-Modal Floating Panel */
.snap-drawer {
  position: fixed;
  top: calc(var(--snap-vv-top, 0px) + 14px);
  left: 14px;
  width: 520px;
  height: 78vh;
  max-width: 90vw;
  max-height: 90vh;
  min-width: 360px;
  min-height: 460px;
  border-radius: 22px;
  border-radius: var(--snap-radius-panel, 22px);
  border: 1px solid var(--snap-glass-border);
  background-color: var(--snap-glass);
  background-image: var(--snap-glass-glow);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-glass-shadow);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  container-name: snap-panel;
  opacity: 0;
  transform: translate3d(0, 8px, 0) scale(0.975);
  transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
  z-index: 3;
}
.snap-root.is-open .snap-drawer {
  opacity: 1;
  transform: translate3d(0, 0, 0) scale(1);
  pointer-events: auto;
}
.snap-drawer.is-dragging-panel,
.snap-drawer.is-resizing-panel {
  transition: none !important;
  user-select: none;
}

/* Resize Handles (desktop only) */
.snap-resize-handle {
  position: absolute;
  z-index: 25;
  touch-action: none;
}
.snap-resize-handle.is-left {
  top: 22px;
  bottom: 18px;
  left: 0;
  width: 7px;
  cursor: ew-resize;
}
.snap-resize-handle.is-right {
  top: 22px;
  bottom: 18px;
  right: 0;
  width: 7px;
  cursor: ew-resize;
}
.snap-resize-handle.is-bottom {
  left: 18px;
  right: 18px;
  bottom: 0;
  height: 7px;
  cursor: ns-resize;
}
.snap-resize-handle.is-bl {
  left: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nesw-resize;
}
.snap-resize-handle.is-br {
  right: 0;
  bottom: 0;
  width: 20px;
  height: 20px;
  z-index: 40;
  cursor: nwse-resize;
  touch-action: none;
}
.snap-drawer.is-mobile-sheet .snap-resize-handle.is-br {
  width: 36px;
  height: 36px;
}

/* Mobile centered floating sheet (< 640px) */
.snap-drawer.is-mobile-sheet {
  left: 50%;
  right: auto;
  top: calc(var(--snap-vv-top, 0px) + 12px);
  bottom: auto;
  width: min(94vw, 440px);
  min-width: 0;
  max-width: 94vw;
  height: calc(var(--snap-vv-h, 100dvh) - 24px);
  min-height: 0;
  max-height: calc(var(--snap-vv-h, 100dvh) - 24px);
  border-radius: 22px;
  border-radius: var(--snap-radius-panel, 22px);
  transform: translate3d(-50%, 10px, 0) scale(0.98);
}
.snap-root.is-open .snap-drawer.is-mobile-sheet {
  transform: translate3d(-50%, 0, 0) scale(1);
}
.snap-drawer.is-mobile-sheet .snap-resize-handle:not(.is-br) {
  display: none !important;
}
.snap-drawer.is-mobile-sheet .snap-header,
.snap-drawer.is-mobile-sheet .snap-sub-head {
  cursor: default;
}

/* Hide underlying views when glass selector / cropper shares the outer drawer shell */
.snap-drawer.has-selector > .snap-drawer-main,
.snap-drawer.has-selector > .snap-subpage,
.snap-drawer.has-cropper > .snap-drawer-main,
.snap-drawer.has-cropper > .snap-subpage {
  visibility: hidden;
  pointer-events: none;
}

.snap-drawer-main {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.snap-drawer-main.is-covered {
  visibility: hidden;
  pointer-events: none;
}

/* Header (draggable handle area on desktop) */
.snap-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px 10px 15px;
  background: var(--snap-head-bg);
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.snap-drawer.is-dragging-panel .snap-header,
.snap-drawer.is-dragging-panel .snap-sub-head {
  cursor: grabbing;
}
.snap-header button,
.snap-sub-head button {
  cursor: pointer;
}
.snap-brand {
  min-width: 0;
  flex: 1;
}
.snap-brand-home {
  display: inline-flex;
  align-items: flex-end;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
  overflow: visible;
  flex: 0 1 auto;
}
.snap-header-cat {
  height: 36px;
  width: auto;
  max-width: 44px;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  flex: 0 0 auto;
  margin: -4px 0 -9px 0;
  transition: filter 0.18s ease, opacity 0.18s ease;
}
.snap-header-cat[data-brand-icon-id="crayon-c-cat"] {
  height: 32px;
  max-width: 34px;
  margin: -2px 0 -6px 0;
}
.snap-root.is-dark .snap-header-cat {
  filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.22));
}
.snap-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  width: 18px;
  height: 18px;
  color: var(--snap-accent);
  flex-shrink: 0;
  margin-right: 1px;
}
.snap-brand-icon svg {
  width: 18px;
  height: 18px;
  display: block;
}
.snap-brand-name {
  font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "Georgia", serif;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--snap-ink);
  line-height: 1.2;
}
.snap-brand-sep {
  font-size: 13px;
  color: var(--snap-muted);
  opacity: 0.45;
  flex-shrink: 0;
}
.snap-brand-en {
  font-family: "Georgia", "New York", "Songti SC", "STSong", serif;
  font-style: italic;
  font-size: 18.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  line-height: 1.05;
  color: var(--snap-ink);
  opacity: 0.96;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 400px) {
  .snap-header-cat {
    height: 30px;
    max-width: 36px;
    margin: -2px 0 -8px 0;
  }
  .snap-brand-en {
    font-size: 16.5px;
  }
}
.snap-title {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-subtitle {
  font-size: 12px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 1px;
}
.snap-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

/* Main Tabs (6 tabs: 快照 | Char | User | 世界书 | 预设 | 正则) */
.snap-tabs {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 3px;
  padding: 7px 8px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tab {
  appearance: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  border: 1px solid transparent;
  background: transparent;
  color: var(--snap-muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 1px;
  border-radius: 9px;
  cursor: pointer;
  white-space: nowrap;
  text-align: center;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.snap-tab:hover {
  color: var(--snap-ink);
  background: var(--snap-inset);
}
.snap-tab.active {
  color: var(--snap-accent-ink);
  background: var(--snap-accent);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}
@media (max-width: 400px) {
  .snap-tabs {
    padding: 6px;
    gap: 2px;
  }
  .snap-tab {
    font-size: 11.5px;
    letter-spacing: -0.02em;
  }
}

`;
