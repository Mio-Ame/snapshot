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
}

:host, .snap-root, button, input, select, textarea {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif !important;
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

.snap-root {
  --snap-vv-h: 100dvh;
  --snap-vv-top: 0px;
  --snap-glass: rgba(255, 255, 255, 0.46);
  --snap-solid: #ffffff;
  --snap-ink: #172030;
  --snap-muted: rgba(23, 32, 48, 0.62);
  --snap-card: rgba(255, 255, 255, 0.54);
  --snap-tile: rgba(255, 255, 255, 0.62);
  --snap-tile-border: rgba(255, 255, 255, 0.82);
  --snap-tile-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
  --snap-card-strong: rgba(255, 255, 255, 0.78);
  --snap-inset: rgba(15, 23, 42, 0.055);
  --snap-line: rgba(255, 255, 255, 0.78);
  --snap-specular: rgba(255, 255, 255, 0.92);
  --snap-glass-border: rgba(255, 255, 255, 0.85);
  --snap-glass-filter: blur(var(--snap-blur, 28px)) saturate(190%) brightness(1.06);
  --snap-glass-shadow: 0 20px 50px rgba(15, 23, 42, 0.14), inset 0 1px 1px rgba(255, 255, 255, 0.95);
  --snap-accent: #2f6fed;
  --snap-accent-soft: rgba(47, 111, 237, 0.14);
  --snap-accent-ink: #ffffff;
  --snap-blur: 28px;
  --snap-backdrop-alpha: 0.36;
  --snap-bg-dim: 0.24;
  --snap-bg-image: none;
  --snap-ok: #15803d;
  --snap-ok-soft: rgba(21, 128, 61, 0.12);
  --snap-warn: #b45309;
  --snap-warn-soft: rgba(180, 83, 9, 0.12);
  --snap-danger: #be123c;
  --snap-danger-soft: rgba(190, 18, 60, 0.12);
  position: fixed;
  inset: 0;
  pointer-events: none;
  color: var(--snap-ink);
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

/* Backdrop */
.snap-backdrop {
  position: fixed;
  inset: 0;
  background: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.24s ease;
  z-index: 1;
}
.snap-root.is-open .snap-backdrop {
  opacity: 1;
  pointer-events: auto;
}

/* Frosted Glass Edge Ear Handle (22px x 46px) */
.snap-ear {
  position: fixed;
  top: 38vh;
  left: 0;
  width: 22px;
  height: 46px;
  padding: 0;
  margin: 0;
  border: 1px solid var(--snap-glass-border);
  border-left: none;
  border-radius: 0 12px 12px 0;
  background: var(--snap-glass);
  color: var(--snap-ink);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: inset 0 1px 0 var(--snap-specular), inset -1px 0 0 var(--snap-specular), 2px 6px 18px rgba(0, 0, 0, 0.2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  z-index: 2;
  opacity: 0.9;
  transition: opacity 0.18s ease, background-color 0.18s ease, transform 0.18s ease, border-radius 0.18s ease;
}
.snap-ear:hover {
  opacity: 1;
  background: var(--snap-card-strong);
}
.snap-ear:active,
.snap-ear.is-dragging {
  cursor: grabbing;
  opacity: 1;
  transition: none;
}
.snap-ear.is-right {
  left: auto;
  right: 0;
  border-left: 1px solid var(--snap-glass-border);
  border-right: none;
  border-radius: 12px 0 0 12px;
  box-shadow: inset 0 1px 0 var(--snap-specular), inset 1px 0 0 var(--snap-specular), -2px 6px 18px rgba(0, 0, 0, 0.2);
}
.snap-ear.is-hidden,
.snap-root.is-open .snap-ear {
  opacity: 0 !important;
  pointer-events: none !important;
  visibility: hidden;
  transform: scale(0.85);
}

/* Main Slide-Out Drawer */
.snap-drawer {
  position: fixed;
  top: var(--snap-vv-top, 0px);
  left: 0;
  width: min(430px, 96vw);
  max-width: 96vw;
  height: 100vh;
  height: 100dvh;
  height: var(--snap-vv-h, 100dvh);
  border-radius: 0 18px 18px 0;
  border: 1px solid var(--snap-glass-border);
  border-left: none;
  background: var(--snap-glass);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-glass-shadow);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transform: translateX(-104%);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
  z-index: 3;
}
.snap-root.is-open .snap-drawer {
  transform: translateX(0);
  pointer-events: auto;
}
.snap-drawer.is-right {
  left: auto;
  right: 0;
  border-left: 1px solid var(--snap-glass-border);
  border-right: none;
  border-radius: 18px 0 0 18px;
  box-shadow: var(--snap-glass-shadow);
  transform: translateX(104%);
}
.snap-root.is-open .snap-drawer.is-right {
  transform: translateX(0);
}

@media (min-width: 681px) and (max-width: 1023px) {
  .snap-drawer {
    top: calc(var(--snap-vv-top, 0px) + 10px);
    bottom: 10px;
    height: auto;
    border: 1px solid var(--snap-glass-border);
    border-radius: 24px;
    transform: translateX(calc(-100% - 10px));
  }
  .snap-drawer.is-right {
    right: 10px;
    border: 1px solid var(--snap-glass-border);
    border-radius: 24px;
    transform: translateX(calc(100% + 10px));
  }
}

@media (max-width: 680px) {
  .snap-drawer {
    width: 82vw;
    max-width: 340px;
    top: calc(var(--snap-vv-top, 0px) + 8px);
    bottom: auto;
    height: calc(var(--snap-vv-h, 100dvh) - 16px);
    border: 1px solid var(--snap-glass-border);
    border-radius: 22px;
    transform: translateX(calc(-100% - 8px));
  }
  .snap-drawer.is-right {
    right: 8px;
    border: 1px solid var(--snap-glass-border);
    border-radius: 22px;
    transform: translateX(calc(100% + 8px));
  }
}

/* Optional User Background Image Layer */
.snap-drawer-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image: var(--snap-bg-image);
  background-size: cover;
  background-position: center;
  opacity: 0;
  transition: opacity 0.25s ease;
}
.snap-root.has-bg-image .snap-drawer-bg {
  opacity: 1;
}
.snap-drawer-bg::after {
  content: "";
  position: absolute;
  inset: 0;
  background: rgba(10, 14, 22, var(--snap-bg-dim, 0.24));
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

/* Header */
.snap-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px 8px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-brand {
  min-width: 0;
  flex: 1;
}
.snap-title {
  font-size: 14.5px;
  font-weight: 700;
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
  grid-template-columns: repeat(6, 1fr);
  gap: 3px;
  padding: 7px 8px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tab {
  appearance: none;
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
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 2px 8px rgba(0, 0, 0, 0.14);
}

`;
