// Shadow DOM drawer shell, liquid glass styles, edge ear handle, sub-page slide-over router,
// toast layer, and two-click confirm controller for Snapshot · 快照管家.

import { clampHandleY, computeHandleTopPx, escapeHtml } from './core.js';

export const HOST_ID = 'snapshot-ext-host';
export const MENU_ENTRY_ID = 'snapshot-menu-entry';
export const NATIVE_PERSONA_BAR_ID = 'snapshot-native-persona-bar';

export const ICONS = Object.freeze({
  close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
  star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>',
  starFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>',
  copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
  edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  diff: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 8h4M7 6v4M15 16h4"/></svg>',
  merge: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M6 8.5v2a3.5 3.5 0 0 0 3.5 3.5h5A3.5 3.5 0 0 0 18 10.5v-2M12 14v1.5"/></svg>',
  backup: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  upload: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  eye: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  link: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/></svg>',
  trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  chevron: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  camera: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  back: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
  play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  save: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  palette: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".9" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".9" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".9" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".9" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/></svg>',
  settings: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  code: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  earGrip: '<svg width="10" height="22" viewBox="0 0 10 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3v16"/></svg>',
  check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  layers: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  shield: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
});

const DRAWER_BASE_CSS = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 2147482000;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color: var(--snap-ink, #172030);
}

*, *::before, *::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

.snap-root {
  --snap-vv-h: 100dvh;
  --snap-vv-top: 0px;
  --snap-glass: rgba(244, 247, 252, 0.72);
  --snap-solid: #f4f7fc;
  --snap-ink: #172030;
  --snap-muted: rgba(23, 32, 48, 0.62);
  --snap-card: rgba(255, 255, 255, 0.54);
  --snap-card-strong: rgba(255, 255, 255, 0.78);
  --snap-inset: rgba(15, 23, 42, 0.055);
  --snap-line: rgba(15, 23, 42, 0.11);
  --snap-specular: rgba(255, 255, 255, 0.66);
  --snap-accent: #2f6fed;
  --snap-accent-soft: rgba(47, 111, 237, 0.14);
  --snap-accent-ink: #ffffff;
  --snap-blur: 32px;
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
  font-size: 13px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}

/* Backdrop */
.snap-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 20, var(--snap-backdrop-alpha, 0.36));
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
  border: 1px solid var(--snap-line);
  border-left: none;
  border-radius: 0 12px 12px 0;
  background: var(--snap-glass);
  color: var(--snap-ink);
  backdrop-filter: blur(18px) saturate(190%);
  -webkit-backdrop-filter: blur(18px) saturate(190%);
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
  border-left: 1px solid var(--snap-line);
  border-right: none;
  border-radius: 12px 0 0 12px;
  box-shadow: inset 0 1px 0 var(--snap-specular), inset 1px 0 0 var(--snap-specular), -2px 6px 18px rgba(0, 0, 0, 0.2);
}
.snap-ear.is-hidden {
  opacity: 0 !important;
  pointer-events: none !important;
  transform: scale(0.85);
}

/* Main Left Slide-Out Drawer */
.snap-drawer {
  position: fixed;
  top: var(--snap-vv-top, 0px);
  left: 0;
  width: 380px;
  max-width: 96vw;
  height: 100vh;
  height: 100dvh;
  height: var(--snap-vv-h, 100dvh);
  border-radius: 0 18px 18px 0;
  border: 1px solid var(--snap-line);
  border-left: none;
  background: var(--snap-glass);
  backdrop-filter: blur(var(--snap-blur, 32px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--snap-blur, 32px)) saturate(190%);
  box-shadow:
    inset -1px 0 0 var(--snap-specular),
    inset 0 1px 0 var(--snap-specular),
    inset 0 -1px 0 var(--snap-specular),
    14px 0 44px rgba(0, 0, 0, 0.24);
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

@media (max-width: 680px) {
  .snap-drawer {
    width: 82vw;
    max-width: 340px;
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
  font-size: 11px;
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

/* Main Tabs (5 tabs) */
.snap-tabs {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  padding: 7px 10px;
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
  padding: 6px 2px;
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

/* Toolbar (2-row / horizontal scroll chips) */
.snap-toolbar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tb-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.snap-chip-strip {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 1px;
  min-width: 0;
}
.snap-chip-strip::-webkit-scrollbar {
  display: none;
}

/* Scrollable Body */
.snap-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}

/* Footer */
.snap-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-foot-meta {
  font-size: 11px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Secondary Slide-Over Subpage */
.snap-subpage {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  background: var(--snap-glass);
  backdrop-filter: blur(var(--snap-blur, 32px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--snap-blur, 32px)) saturate(190%);
  transform: translateX(102%);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.snap-subpage.is-open {
  transform: translateX(0);
  pointer-events: auto;
}
.snap-sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 10px 9px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-sub-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-sub-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.snap-sub-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}

/* Layered Cards & Notice Strips */
.snap-card {
  background: var(--snap-card);
  border: 1px solid var(--snap-line);
  border-radius: 13px;
  padding: 9px 10px;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  display: flex;
  flex-direction: column;
  gap: 6px;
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
}
.snap-card-title {
  font-size: 13px;
  font-weight: 650;
  color: var(--snap-ink);
  word-break: break-word;
}
.snap-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--snap-muted);
}
.snap-note {
  font-size: 11.5px;
  color: var(--snap-muted);
  word-break: break-word;
}

.snap-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding: 7px 9px;
  border-radius: 11px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-size: 11.5px;
  color: var(--snap-ink);
}
.snap-strip.is-warn {
  background: var(--snap-warn-soft);
  border-color: color-mix(in srgb, var(--snap-warn) 36%, transparent);
}
.snap-strip.is-danger {
  background: var(--snap-danger-soft);
  border-color: color-mix(in srgb, var(--snap-danger) 38%, transparent);
}
.snap-strip.is-ok {
  background: var(--snap-ok-soft);
  border-color: color-mix(in srgb, var(--snap-ok) 34%, transparent);
}

.snap-section-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--snap-ink);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0;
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

/* Buttons & Chips */
.snap-btn,
.snap-chip,
.snap-icon-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 550;
  color: var(--snap-ink);
  background: var(--snap-card);
  border: 1px solid var(--snap-line);
  border-radius: 9px;
  padding: 0 9px;
  height: 29px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  transition: background-color 0.14s ease, border-color 0.14s ease, opacity 0.14s ease, color 0.14s ease;
}
.snap-btn:hover:not(:disabled),
.snap-chip:hover:not(:disabled),
.snap-icon-btn:hover:not(:disabled) {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-btn:disabled,
.snap-chip:disabled,
.snap-icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.snap-icon-btn {
  width: 29px;
  padding: 0;
}
.snap-chip {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
}
.snap-btn.primary,
.snap-chip.active,
.snap-btn.active {
  background: var(--snap-accent);
  color: var(--snap-accent-ink);
  border-color: transparent;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 2px 6px rgba(0, 0, 0, 0.12);
}
.snap-btn.soft {
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border-color: color-mix(in srgb, var(--snap-accent) 28%, transparent);
}
.snap-btn.danger,
.snap-chip.danger {
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 30%, transparent);
  background: var(--snap-danger-soft);
}
.snap-btn.danger.armed,
.snap-btn.armed {
  background: var(--snap-danger);
  color: #fff;
  border-color: transparent;
}
.snap-btn.warn.armed {
  background: var(--snap-warn);
  color: #fff;
  border-color: transparent;
}
.snap-btn.pinned {
  color: #eab308;
}
.snap-btn.compact {
  height: 25px;
  padding: 0 7px;
  font-size: 11.5px;
  border-radius: 8px;
}
.snap-icon-btn.compact {
  width: 25px;
  height: 25px;
  border-radius: 8px;
}

.snap-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.snap-row-nowrap {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-spacer {
  flex: 1;
}

/* Badges */
.snap-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 600;
  background: var(--snap-inset);
  color: var(--snap-muted);
  border: 1px solid var(--snap-line);
  white-space: nowrap;
}
.snap-badge.accent {
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border-color: color-mix(in srgb, var(--snap-accent) 26%, transparent);
}
.snap-badge.ok {
  background: var(--snap-ok-soft);
  color: var(--snap-ok);
  border-color: color-mix(in srgb, var(--snap-ok) 26%, transparent);
}
.snap-badge.warn {
  background: var(--snap-warn-soft);
  color: var(--snap-warn);
  border-color: color-mix(in srgb, var(--snap-warn) 28%, transparent);
}
.snap-badge.danger {
  background: var(--snap-danger-soft);
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 28%, transparent);
}

/* Inputs, Selects, Textareas — preserve host font for text editing */
.snap-input-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  height: 30px;
  border-radius: 9px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  color: var(--snap-muted);
}
.snap-input-wrap:focus-within {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}
.snap-input-wrap input {
  width: 100%;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  padding: 0;
}

.snap-input,
.snap-select,
.snap-textarea {
  font-family: inherit;
  font-size: 12.5px;
  color: var(--snap-ink);
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  border-radius: 9px;
  outline: none;
}
.snap-input,
.snap-select {
  height: 30px;
  padding: 0 8px;
  min-width: 0;
}
.snap-select {
  max-width: 100%;
  cursor: pointer;
}
.snap-select option {
  background: var(--snap-solid);
  color: var(--snap-ink);
}
.snap-textarea {
  width: 100%;
  min-height: 112px;
  padding: 8px;
  line-height: 1.5;
  resize: vertical;
  overscroll-behavior: contain;
}
.snap-textarea.is-tall {
  min-height: 240px;
}
.snap-textarea.is-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  min-height: 150px;
}
.snap-input:focus,
.snap-select:focus,
.snap-textarea:focus {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}

.snap-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--snap-muted);
}
.snap-field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

/* Switch */
.snap-switch {
  position: relative;
  width: 34px;
  height: 19px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.snap-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
  transition: transform 0.16s ease;
}
.snap-switch[aria-checked="true"] {
  background: var(--snap-accent);
  border-color: transparent;
}
.snap-switch[aria-checked="true"]::after {
  transform: translateX(15px);
}

.snap-check-item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12px;
  color: var(--snap-ink);
  cursor: pointer;
}
.snap-check-item input[type="checkbox"] {
  accent-color: var(--snap-accent);
  margin: 2px 0 0;
  cursor: pointer;
  flex-shrink: 0;
}

/* Entry List & Inline Expand Panels */
.snap-entry-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.snap-entry-wrap {
  border-radius: 11px;
  background: var(--snap-card);
  border: 1px solid var(--snap-line);
  overflow: hidden;
  transition: border-color 0.15s ease, opacity 0.15s ease;
}
.snap-entry-wrap.is-highlighted {
  border-color: var(--snap-warn);
  box-shadow: 0 0 0 2px var(--snap-warn-soft);
}
.snap-entry-wrap.is-expanded {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 40%, var(--snap-line));
}
.snap-entry-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  min-width: 0;
}
.snap-entry-row:not(.is-on) {
  opacity: 0.72;
}
.snap-entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  text-align: left;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  padding: 1px 0;
  cursor: pointer;
}
.snap-entry-chev {
  display: inline-flex;
  color: var(--snap-muted);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-entry-wrap.is-expanded .snap-entry-chev {
  transform: rotate(180deg);
}
.snap-entry-text {
  flex: 1;
  min-width: 0;
}
.snap-entry-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-entry-preview {
  font-size: 11px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-inline-panel {
  border-top: 1px solid var(--snap-line);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--snap-inset);
}
.snap-inline-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  font-size: 11px;
  color: var(--snap-muted);
}
.snap-inline-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  flex-wrap: wrap;
}
.snap-pre {
  margin: 0;
  padding: 8px;
  border-radius: 9px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-family: inherit;
  font-size: 11.5px;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 210px;
  overflow: auto;
  overscroll-behavior: contain;
}

/* Strategy Dot & Role Tag */
.snap-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.snap-dot.constant { background: #3b82f6; }
.snap-dot.selective { background: #22c55e; }
.snap-dot.vectorized { background: #a855f7; }

.snap-role-tag {
  font-size: 9.5px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  flex-shrink: 0;
}
.snap-role-tag.placeholder {
  background: var(--snap-inset);
  color: var(--snap-muted);
}

/* Collapsible Group Box (Presets / Worldbook Picker) */
.snap-group-box {
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-card);
  overflow: hidden;
}
.snap-group-box.is-disabled {
  opacity: 0.72;
}
.snap-group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: var(--snap-inset);
}
.snap-group-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 650;
  text-align: left;
  padding: 2px 0;
  cursor: pointer;
}
.snap-group-chev {
  display: inline-flex;
  color: var(--snap-muted);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-group-box.is-collapsed .snap-group-chev {
  transform: rotate(-90deg);
}
.snap-group-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-group-items {
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-group-box.is-collapsed .snap-group-items {
  display: none;
}

/* Diff Lines */
.snap-diff-box {
  border-radius: 9px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  max-height: 260px;
  overflow: auto;
  font-size: 11.5px;
}
.snap-diff-line {
  padding: 2px 7px;
  white-space: pre-wrap;
  word-break: break-word;
}
.snap-diff-line.add { background: var(--snap-ok-soft); color: var(--snap-ok); }
.snap-diff-line.del { background: var(--snap-danger-soft); color: var(--snap-danger); }

/* Skin / DIY Controls */
.snap-preset-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 7px;
}
.snap-preset-card {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 9px;
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-card);
  color: var(--snap-ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.12s ease;
}
.snap-preset-card:hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--snap-accent) 45%, var(--snap-line));
}
.snap-preset-card.active {
  border-color: var(--snap-accent);
  background: var(--snap-accent-soft);
  box-shadow: inset 0 0 0 1px var(--snap-accent);
}
.snap-preset-swatch {
  width: 100%;
  height: 18px;
  border-radius: 6px;
  border: 1px solid rgba(128, 128, 128, 0.25);
  margin-bottom: 2px;
}
.snap-preset-name {
  font-size: 12.5px;
  font-weight: 700;
}
.snap-preset-desc {
  font-size: 10.5px;
  color: var(--snap-muted);
}

.snap-color-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.snap-color-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--snap-muted);
}
.snap-color-item input[type="color"] {
  width: 100%;
  height: 30px;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  cursor: pointer;
}

.snap-slider-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-slider-head {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--snap-ink);
}
.snap-slider-row input[type="range"] {
  width: 100%;
  accent-color: var(--snap-accent);
  cursor: pointer;
  margin: 0;
}

/* Segmented Control */
.snap-seg {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  padding: 3px;
  border-radius: 10px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
}
.snap-seg button {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--snap-muted);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  height: 25px;
  border-radius: 7px;
  cursor: pointer;
}
.snap-seg button.active {
  background: var(--snap-accent);
  color: var(--snap-accent-ink);
}

/* List box inside subpages */
.snap-scroll-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 250px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.snap-sub-tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  flex-shrink: 0;
  padding-bottom: 2px;
}
.snap-sub-tabs::-webkit-scrollbar {
  display: none;
}

/* Details disclosure */
.snap-details {
  border-radius: 9px;
  border: 1px solid var(--snap-line);
  padding: 5px 7px;
  background: var(--snap-card);
}
.snap-details summary {
  font-size: 11.5px;
  color: var(--snap-muted);
  cursor: pointer;
  user-select: none;
}
.snap-details[open] summary {
  margin-bottom: 6px;
}

/* Toasts inside Shadow DOM */
.snap-toast-stack {
  position: fixed;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  z-index: 2147483647;
  pointer-events: none;
  max-width: min(360px, 92vw);
}
.snap-toast {
  padding: 8px 13px;
  border-radius: 12px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--snap-ink);
  background: var(--snap-solid);
  border: 1px solid var(--snap-line);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  text-align: center;
  word-break: break-word;
  animation: snapToastIn 0.18s ease-out;
}
.snap-toast.success { border-color: color-mix(in srgb, var(--snap-ok) 55%, var(--snap-line)); color: var(--snap-ok); }
.snap-toast.warning { border-color: color-mix(in srgb, var(--snap-warn) 55%, var(--snap-line)); color: var(--snap-warn); }
.snap-toast.error { border-color: color-mix(in srgb, var(--snap-danger) 55%, var(--snap-line)); color: var(--snap-danger); }

@keyframes snapToastIn {
  from { opacity: 0; transform: translateY(-6px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 680px), (pointer: coarse) {
  .snap-input,
  .snap-select,
  .snap-textarea,
  .snap-input-wrap input {
    font-size: 16px;
  }
  .snap-btn,
  .snap-icon-btn {
    height: 32px;
  }
  .snap-icon-btn {
    width: 32px;
  }
  .snap-chip {
    height: 29px;
  }
}
`;

export function createDrawerShell({
  onToggleOpen,
  onHandleMoved,
  onSubpageChange,
  onConfirmExpire,
  signal,
} = {}) {
  const host = document.createElement('div');
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: 'open' });

  const baseStyle = document.createElement('style');
  baseStyle.id = 'snap-base-css';
  baseStyle.textContent = DRAWER_BASE_CSS;

  const customStyle = document.createElement('style');
  customStyle.id = 'snap-custom-css';

  const root = document.createElement('div');
  root.className = 'snap-root';
  root.innerHTML = `
    <div class="snap-backdrop" id="snap-backdrop"></div>
    <button type="button" class="snap-ear" id="snap-ear" title="打开 Snapshot · 快照管家（可上下拖动贴边）" aria-label="打开快照管家">
      ${ICONS.earGrip}
    </button>
    <aside class="snap-drawer" id="snap-drawer" role="dialog" aria-modal="true" aria-label="Snapshot · 快照管家">
      <div class="snap-drawer-bg" aria-hidden="true"></div>
      <div class="snap-drawer-main">
        <header class="snap-header" id="snap-header"></header>
        <nav class="snap-tabs" id="snap-tabs" aria-label="主功能导航"></nav>
        <div class="snap-toolbar" id="snap-toolbar"></div>
        <main class="snap-body" id="snap-body"></main>
        <footer class="snap-footer" id="snap-footer"></footer>
      </div>
      <section class="snap-subpage" id="snap-subpage" aria-hidden="true">
        <div class="snap-sub-head" id="snap-sub-head"></div>
        <div class="snap-sub-body" id="snap-sub-body"></div>
        <div class="snap-sub-foot" id="snap-sub-foot"></div>
      </section>
    </aside>
    <div class="snap-toast-stack" id="snap-toast-stack" aria-live="polite"></div>
  `;

  shadow.appendChild(baseStyle);
  shadow.appendChild(customStyle);
  shadow.appendChild(root);

  const elBackdrop = shadow.getElementById('snap-backdrop');
  const elEar = shadow.getElementById('snap-ear');
  const elDrawer = shadow.getElementById('snap-drawer');
  const elHeader = shadow.getElementById('snap-header');
  const elTabs = shadow.getElementById('snap-tabs');
  const elToolbar = shadow.getElementById('snap-toolbar');
  const elBody = shadow.getElementById('snap-body');
  const elFooter = shadow.getElementById('snap-footer');
  const elSubpage = shadow.getElementById('snap-subpage');
  const elSubHead = shadow.getElementById('snap-sub-head');
  const elSubBody = shadow.getElementById('snap-sub-body');
  const elSubFoot = shadow.getElementById('snap-sub-foot');
  const elToastStack = shadow.getElementById('snap-toast-stack');

  let drawerOpen = false;
  let handleCfg = { showHandle: true, handleSide: 'left', handleY: 0.38 };
  const subpageStack = [];
  const confirmTimers = new Map();

  function toast(msg, type = 'info', duration = 2600) {
    if (!elToastStack || !msg) return;
    const item = document.createElement('div');
    item.className = `snap-toast ${type}`;
    item.textContent = String(msg);
    elToastStack.appendChild(item);
    window.setTimeout(() => {
      item.remove();
    }, duration);
  }

  // Two-click confirmation controller (zero native confirm())
  function isConfirmArmed(key) {
    return confirmTimers.has(key);
  }

  function clearConfirm(key) {
    if (key === undefined) {
      confirmTimers.forEach(timer => window.clearTimeout(timer));
      confirmTimers.clear();
      return;
    }
    const timer = confirmTimers.get(key);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      confirmTimers.delete(key);
    }
  }

  function armConfirm(key, onTimeout, timeoutMs = 4000) {
    clearConfirm(key);
    const timer = window.setTimeout(() => {
      confirmTimers.delete(key);
      if (typeof onTimeout === 'function') onTimeout();
      else if (typeof onConfirmExpire === 'function') onConfirmExpire(key);
    }, timeoutMs);
    confirmTimers.set(key, timer);
  }

  // visualViewport adaptation for mobile soft keyboard
  function getViewportMetrics() {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (vv && Number.isFinite(vv.height) && vv.height > 120) {
      return {
        width: Math.round(vv.width || window.innerWidth || 390),
        height: Math.round(vv.height),
        offsetTop: Math.max(0, Math.round(vv.offsetTop || 0)),
      };
    }
    return {
      width: Math.round((typeof window !== 'undefined' && window.innerWidth) || 390),
      height: Math.round((typeof window !== 'undefined' && window.innerHeight) || 780),
      offsetTop: 0,
    };
  }

  function syncViewport() {
    const m = getViewportMetrics();
    root.style.setProperty('--snap-vv-h', `${m.height}px`);
    root.style.setProperty('--snap-vv-top', `${m.offsetTop}px`);
    syncEarPosition();
  }

  function syncEarPosition() {
    const m = getViewportMetrics();
    const side = handleCfg.handleSide === 'right' ? 'right' : 'left';
    const topPx = computeHandleTopPx(handleCfg.handleY, m.height, 46) + m.offsetTop;
    elEar.classList.toggle('is-right', side === 'right');
    elEar.style.top = `${topPx}px`;
    elEar.classList.toggle('is-hidden', drawerOpen || handleCfg.showHandle === false);
  }

  function setHandleConfig(next = {}) {
    handleCfg = {
      showHandle: next.showHandle !== undefined ? next.showHandle !== false : handleCfg.showHandle,
      handleSide: next.handleSide === 'right' ? 'right' : (next.handleSide === 'left' ? 'left' : handleCfg.handleSide),
      handleY: next.handleY !== undefined ? clampHandleY(next.handleY, 0.38) : handleCfg.handleY,
    };
    syncEarPosition();
  }

  function setOpen(open) {
    drawerOpen = !!open;
    root.classList.toggle('is-open', drawerOpen);
    elDrawer.setAttribute('aria-hidden', drawerOpen ? 'false' : 'true');
    syncEarPosition();
    if (!drawerOpen) {
      clearConfirm();
    }
  }

  // Sub-page stack router
  function syncSubpageVisual() {
    const active = subpageStack.length > 0;
    elSubpage.classList.toggle('is-open', active);
    elSubpage.setAttribute('aria-hidden', active ? 'false' : 'true');
    if (typeof onSubpageChange === 'function') {
      onSubpageChange(subpageStack[subpageStack.length - 1] || null);
    }
  }

  function getSubpage() {
    return subpageStack[subpageStack.length - 1] || null;
  }

  function openSubpage(page) {
    if (!page) return;
    subpageStack.push(page);
    syncSubpageVisual();
  }

  function replaceSubpage(page) {
    if (!page) return;
    if (subpageStack.length > 0) subpageStack[subpageStack.length - 1] = page;
    else subpageStack.push(page);
    syncSubpageVisual();
  }

  function closeSubpage() {
    if (!subpageStack.length) return null;
    const popped = subpageStack.pop();
    syncSubpageVisual();
    return popped;
  }

  function clearSubpages() {
    if (!subpageStack.length) return;
    subpageStack.length = 0;
    syncSubpageVisual();
  }

  // Prevent events inside drawer from leaking into SillyTavern hotkeys or scroll
  function stopBubbleToHost(el) {
    const evListenerOpts = { signal };
    ['keydown', 'keyup', 'keypress'].forEach(type => {
      el.addEventListener(type, ev => {
        if (ev.key === 'Escape') return;
        if (ev.altKey && ev.shiftKey && String(ev.key || '').toLowerCase() === 'r') return;
        if (ev.altKey && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || '').toLowerCase() === 's') return;
        ev.stopPropagation();
      }, evListenerOpts);
    });
    el.addEventListener('wheel', ev => {
      ev.stopPropagation();
    }, { passive: true, signal });
    el.addEventListener('touchmove', ev => {
      ev.stopPropagation();
    }, { passive: true, signal });
  }
  stopBubbleToHost(elDrawer);

  // Backdrop click closes drawer
  elBackdrop.addEventListener('click', () => {
    if (drawerOpen && typeof onToggleOpen === 'function') onToggleOpen(false);
  }, { signal });

  // Edge Ear Handle drag & tap
  let earDrag = null;
  elEar.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.stopPropagation();
    const rect = elEar.getBoundingClientRect();
    earDrag = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      origTop: rect.top,
      moved: false,
      side: handleCfg.handleSide,
      ratio: handleCfg.handleY,
    };
    try { elEar.setPointerCapture(ev.pointerId); } catch (_) {}
  }, { signal });

  elEar.addEventListener('pointermove', ev => {
    if (!earDrag || ev.pointerId !== earDrag.pointerId) return;
    const dx = ev.clientX - earDrag.startX;
    const dy = ev.clientY - earDrag.startY;
    if (!earDrag.moved && Math.hypot(dx, dy) < 6) return;
    earDrag.moved = true;
    elEar.classList.add('is-dragging');
    const m = getViewportMetrics();
    const nextTop = Math.min(m.offsetTop + m.height - 58, Math.max(m.offsetTop + 12, earDrag.origTop + dy));
    const nextSide = ev.clientX > m.width / 2 ? 'right' : 'left';
    earDrag.side = nextSide;
    earDrag.ratio = clampHandleY((nextTop - m.offsetTop + 23) / Math.max(1, m.height), 0.38);
    elEar.classList.toggle('is-right', nextSide === 'right');
    elEar.style.top = `${Math.round(nextTop)}px`;
  }, { signal });

  function finishEarDrag(ev) {
    if (!earDrag || ev.pointerId !== earDrag.pointerId) return;
    const finished = earDrag;
    earDrag = null;
    elEar.classList.remove('is-dragging');
    try { elEar.releasePointerCapture(ev.pointerId); } catch (_) {}
    if (finished.moved) {
      handleCfg.handleSide = finished.side;
      handleCfg.handleY = finished.ratio;
      syncEarPosition();
      if (typeof onHandleMoved === 'function') {
        onHandleMoved({ handleSide: finished.side, handleY: finished.ratio });
      }
    } else if (typeof onToggleOpen === 'function') {
      onToggleOpen(!drawerOpen);
    }
  }
  elEar.addEventListener('pointerup', finishEarDrag, { signal });
  elEar.addEventListener('pointercancel', finishEarDrag, { signal });

  // Bind viewport listeners
  window.addEventListener('resize', syncViewport, { signal });
  window.addEventListener('orientationchange', syncViewport, { signal });
  window.visualViewport?.addEventListener('resize', syncViewport, { signal });
  window.visualViewport?.addEventListener('scroll', syncViewport, { signal });

  syncViewport();

  return {
    host,
    shadow,
    root,
    customStyle,
    elHeader,
    elTabs,
    elToolbar,
    elBody,
    elFooter,
    elSubpage,
    elSubHead,
    elSubBody,
    elSubFoot,
    elEar,
    elDrawer,
    setOpen,
    isOpen: () => drawerOpen,
    setHandleConfig,
    syncViewport,
    getSubpage,
    openSubpage,
    replaceSubpage,
    closeSubpage,
    clearSubpages,
    hasSubpage: () => subpageStack.length > 0,
    toast,
    isConfirmArmed,
    armConfirm,
    clearConfirm,
    destroy: () => {
      clearConfirm();
      host.remove();
    },
  };
}

export function renderEmptySubpageHtml(msg) {
  return `<div class="snap-empty"><span>${escapeHtml(msg)}</span></div>`;
}
