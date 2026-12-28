import { observeLiquidSegThumbs } from './liquid-segments.js';
import { createFrameScheduler } from './frame-scheduler.js';
// Shadow DOM independent floating panel shell, liquid glass styles,
// 3-way collapsed launcher (edge strip / floating ball / hidden),
// drag-to-move, edge/corner resize, double-click reset, sub-page slide-over router,
// toast layer, and two-click confirm controller for 快照管家.

import { escapeHtml } from './core.js';
import {
  BALL_DEFAULT_SIZE,
  clampPanelRect,
  clearPanelGeometry,
  computeDefaultPanelRect,
  computeResizedPanelRect,
  isMobileViewport,
  loadPanelGeometry,
  normalizeLauncherMode,
  savePanelGeometry,
} from './floating-panel.js';

import { createFloatingLauncher } from './floating-launcher.js';

export const HOST_ID = 'chrono-shadow-host';
export const MENU_ENTRY_ID = 'chrono_extensions_menu_item';
export const NATIVE_PERSONA_BAR_ID = 'snapshot-native-persona-bar';

export const ICONS = Object.freeze({
  migrate: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  more: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
  star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>',
  starFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>',
  copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
  edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  diff: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 8h4M7 6v4M15 16h4"/></svg>',
  merge: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M6 8.5v2a3.5 3.5 0 0 0 3.5 3.5h5A3.5 3.5 0 0 0 18 10.5v-2M12 14v1.5"/></svg>',
  backup: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  upload: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  eye: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  link: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/></svg>',
  trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  chevronRight: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  expand: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6m0-6-6 6M10 20H4v-6m0 6 6-6"/></svg>',
  image: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-4 4 3 4-6 5 6"/></svg>',
  chevron: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  camera: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
  play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  save: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  palette: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".75" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".75" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".75" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".75" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/></svg>',
  settings: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  code: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  layers: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  shield: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  lock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>',
  undo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>',
  minimize: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  maximize: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  tag: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  user: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  book: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8 7h8"/></svg>',
  enterChat: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
  archive: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
  spark: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>',
  globe: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  cpu: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
  message: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  brand: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8.5 8.5h7L12 12.2 8.5 8.5z"/><path d="M8.5 15.5h7L12 12.2 8.5 15.5z"/></svg>',
  filter: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 5 21 5 14 13 14 19 10 21 10 13 3 5"/></svg>',
});

import { DRAWER_BASE_STYLE } from './drawer-base-style.js';
import { DRAWER_CARD_STYLE } from './drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from './drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from './drawer-desktop-style.js';
import { CHRONO_POLISH_STYLE } from './chrono-polish-style.js';

const DRAWER_BASE_CSS = DRAWER_BASE_STYLE + DRAWER_CARD_STYLE + DRAWER_CONTROL_STYLE + DRAWER_DESKTOP_STYLE + CHRONO_POLISH_STYLE;
const DRAG_IGNORE_SELECTOR = 'button, a, input, select, textarea, summary, label, [role="button"]';

export function createDrawerShell({
  onToggleOpen,
  onHandleMoved,
  onHandleLayoutChange,
  onSubpageChange,
  onSubpageClose,
  onConfirmExpire,
  signal,
} = {}) {
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.pointerEvents = 'none';
  const shadow = host.attachShadow({ mode: 'open' });

  const baseStyle = document.createElement('style');
  baseStyle.id = 'snap-base-css';
  baseStyle.textContent = DRAWER_BASE_CSS;

  const customStyle = document.createElement('style');
  customStyle.id = 'snap-custom-css';

  const root = document.createElement('div');
  root.className = 'snap-root';
  root.innerHTML = `
    <aside class="snap-drawer" id="snap-drawer" role="dialog" aria-modal="false" aria-hidden="true" inert aria-label="时匣 · Curio" tabindex="-1">
      <div class="snap-drawer-main" id="snap-drawer-main">
        <header class="snap-header" id="snap-header"></header>
        <nav class="snap-tabs" id="snap-tabs" aria-label="主功能导航"></nav>
        <div class="snap-content-scroll" id="snap-content-scroll">
          <div class="snap-toolbar" id="snap-toolbar"></div>
          <main class="snap-body" id="snap-body"></main>
        </div>
        <footer class="snap-footer" id="snap-footer"></footer>
      </div>
      <section class="snap-subpage" id="snap-subpage" aria-hidden="true">
        <div class="snap-sub-head" id="snap-sub-head"></div>
        <div class="snap-sub-body" id="snap-sub-body"></div>
        <div class="snap-sub-foot" id="snap-sub-foot"></div>
      </section>
      <div class="snap-resize-handle is-left" data-resize-edge="left" aria-hidden="true"></div>
      <div class="snap-resize-handle is-right" data-resize-edge="right" aria-hidden="true"></div>
      <div class="snap-resize-handle is-bottom" data-resize-edge="bottom" aria-hidden="true"></div>
      <div class="snap-resize-handle is-bl" data-resize-edge="bottom-left" aria-hidden="true"></div>
      <button type="button" class="snap-scroll-top-btn" id="snap-scroll-top-btn" aria-label="回到顶部" title="回到顶部">↑ 回顶</button>
      <div class="snap-resize-handle is-br" data-resize-edge="bottom-right" aria-hidden="true"></div>
    </aside>
    <div class="chrono-overlay-root" id="chrono-overlay-root" inert></div>
    <div class="snap-toast-stack" id="snap-toast-stack" aria-live="polite"></div>
  `;

  shadow.appendChild(baseStyle);
  shadow.appendChild(customStyle);
  shadow.appendChild(root);
  const cleanupLiquidSegments = observeLiquidSegThumbs(root, { signal });

  const elDrawer = shadow.getElementById('snap-drawer');
  const elDrawerMain = shadow.getElementById('snap-drawer-main');
  const elHeader = shadow.getElementById('snap-header');
  const elTabs = shadow.getElementById('snap-tabs');
  const elContentScroll = shadow.getElementById('snap-content-scroll');
  const elToolbar = shadow.getElementById('snap-toolbar');
  const elBody = shadow.getElementById('snap-body');
  const elFooter = shadow.getElementById('snap-footer');
  const elSubpage = shadow.getElementById('snap-subpage');
  const elSubHead = shadow.getElementById('snap-sub-head');
  const elSubBody = shadow.getElementById('snap-sub-body');
  const elSubFoot = shadow.getElementById('snap-sub-foot');
  const elToastStack = shadow.getElementById('snap-toast-stack');
  const elScrollTopBtn = shadow.getElementById('snap-scroll-top-btn');
  const elOverlayRoot = shadow.getElementById('chrono-overlay-root');

  // Stop panel interactions from bubbling to document so SillyTavern native drawers stay open.
  ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(evtName => {
    root.addEventListener(evtName, ev => {
      const t = ev.target;
      if (t && (elDrawer.contains(t) || elOverlayRoot?.contains(t))) {
        ev.stopPropagation();
      }
    }, { signal });
  });

  // WHY: dashboard avatars live in the toolbar while card avatars live in the body, so one root listener must cover both.
  root.addEventListener('error', ev => {
    const t = ev.target;
    if (t && t.tagName === 'IMG' && t.classList?.contains('snap-thumb-img')) {
      t.style.display = 'none';
    }
  }, { capture: true, signal });

  let drawerOpen = false;
  let handleCfg = { launcherMode: 'ball', handleSide: 'left', handleY: 0.38, ballSize: BALL_DEFAULT_SIZE, ballSnap: true };
  let miniOpen = false;
  const launcher = createFloatingLauncher({
    signal,
    onToggle: meta => onToggleOpen?.(!drawerOpen, meta),
    onMoved: position => {
      handleCfg = { ...handleCfg, ...position };
      onHandleMoved?.(position);
    },
    onLayoutChange: onHandleLayoutChange,
  });
  let panelRect = loadPanelGeometry();
  let mobileMode = false;
  const subpageStack = [];
  const overlayStack = [];
  const confirmTimers = new Map();
  let prevFocusEl = null;

  function registerOverlay(closeFn) {
    if (typeof closeFn !== 'function') return () => {};
    const entry = { close: closeFn };
    overlayStack.push(entry);
    return () => {
      const idx = overlayStack.indexOf(entry);
      if (idx >= 0) overlayStack.splice(idx, 1);
    };
  }

  function closeTopOverlay() {
    if (!overlayStack.length) return false;
    const top = overlayStack.pop();
    try { top?.close?.(); } catch (err) { console.warn('[Chrono] closeTopOverlay failed', err); }
    return true;
  }

  function closeAllOverlays() {
    let closed = false;
    while (overlayStack.length) {
      closed = closeTopOverlay() || closed;
    }
    return closed;
  }

  function hasOverlay() {
    return overlayStack.length > 0;
  }

  function formatToastMessage(msg, type) {
    let text = String(msg ?? '').trim();
    if (!text) return '';
    if (type === 'error' || /\(In '/.test(text)) {
      text = text.replace(/\s*\(In '[\s\S]*$/i, '').replace(/\s+/g, ' ').trim();
      if (text.length > 80) text = `${text.slice(0, 80).trim()}…`;
    }
    return text;
  }

  let activeToastEl = null;
  let activeToastTimer = 0;
  let activeToastKey = '';

  function clearActiveToast() {
    if (activeToastTimer) { window.clearTimeout(activeToastTimer); activeToastTimer = 0; }
    if (activeToastEl) { try { activeToastEl.remove(); } catch (_) {} activeToastEl = null; }
    activeToastKey = '';
  }

  function populateToastContent(el, text, lines, isMulti) {
    el.textContent = '';
    if (isMulti) {
      const titleEl = document.createElement('div');
      titleEl.className = 'snap-toast-title';
      titleEl.textContent = lines[0];
      el.appendChild(titleEl);
      for (let i = 1; i < lines.length; i += 1) {
        const subEl = document.createElement('div');
        subEl.className = 'snap-toast-sub';
        subEl.textContent = lines[i];
        el.appendChild(subEl);
      }
    } else {
      el.textContent = text;
    }
  }

  function toast(msg, type = 'info', durationOrOpts) {
    if (!elToastStack || !msg) return;
    const text = formatToastMessage(msg, type);
    if (!text) return;
    const opts = (durationOrOpts && typeof durationOrOpts === 'object') ? durationOrOpts : null;
    const duration = opts ? opts.duration : durationOrOpts;
    const onUndo = typeof opts?.onUndo === 'function' ? opts.onUndo : null;
    const undoLabel = onUndo ? String(opts.undoLabel || '撤销').trim() || '撤销' : '';
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const isMulti = lines.length > 1;
    const isAlert = type === 'error' || type === 'warning';
    const defaultMs = onUndo ? 5000 : (isAlert ? 3000 : 1800);
    const maxMs = onUndo ? 8000 : (isAlert ? 4000 : 2400);
    const autoMs = (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) ? Math.min(duration, maxMs) : defaultMs;
    const key = `${type}::${text}::${undoLabel}`;
    if (activeToastTimer) { window.clearTimeout(activeToastTimer); activeToastTimer = 0; }
    const renderNode = target => {
      target.className = `snap-toast ${type}${isMulti ? ' is-multiline' : ''}${onUndo ? ' has-undo' : ''}`;
      populateToastContent(target, text, lines, isMulti);
      if (onUndo) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'snap-toast-undo-btn'; btn.textContent = undoLabel;
        let fired = false;
        btn.addEventListener('click', () => { if (fired) return; fired = true; clearActiveToast(); Promise.resolve(onUndo()).catch(() => {}); });
        target.appendChild(btn);
      }
    };
    if (activeToastEl && activeToastEl.isConnected && activeToastEl.parentNode === elToastStack) {
      if (activeToastKey !== key || onUndo) { renderNode(activeToastEl); activeToastKey = key; }
    } else {
      elToastStack.innerHTML = '';
      const item = document.createElement('div');
      renderNode(item);
      elToastStack.appendChild(item);
      activeToastEl = item; activeToastKey = key;
    }
    activeToastTimer = window.setTimeout(() => { clearActiveToast(); }, autoMs);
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
        offsetLeft: Math.max(0, Math.round(vv.offsetLeft || 0)),
      };
    }
    return {
      width: Math.round((typeof window !== 'undefined' && window.innerWidth) || 390),
      height: Math.round((typeof window !== 'undefined' && window.innerHeight) || 780),
      offsetTop: 0,
    };
  }

  function applyPanelGeometry() {
    const m = getViewportMetrics();
    root.style.setProperty('--vh-visual', `${m.height}px`);
    const mobile = isMobileViewport(m);
    elDrawer.classList.toggle('is-mobile-sheet', mobile);
    if (mobile !== mobileMode) {
      mobileMode = mobile;
      panelRect = loadPanelGeometry(undefined, mobile);
    }
    const rect = panelRect
      ? clampPanelRect(panelRect, m)
      : computeDefaultPanelRect(m, handleCfg.handleSide);
    const maxSafeHeight = Math.max(240, m.height - 16);
    const clampedHeight = Math.min(rect.height, maxSafeHeight);
    const clampedTop = Math.max(m.offsetTop || 0, Math.min(rect.y, (m.offsetTop || 0) + Math.max(0, m.height - clampedHeight - 8)));
    elDrawer.style.left = `${rect.x}px`;
    elDrawer.style.top = `${clampedTop}px`;
    elDrawer.style.width = `${rect.width}px`;
    elDrawer.style.height = `${clampedHeight}px`;
  }

  function resetPanelGeometry({ notify = true } = {}) {
    clearPanelGeometry(undefined, mobileMode);
    panelRect = null;
    applyPanelGeometry();
    if (notify) toast('已复位悬浮面板位置与尺寸', 'info');
  }

  function syncViewport() {
    const m = getViewportMetrics();
    root.style.setProperty('--snap-vv-h', `${m.height}px`);
    root.style.setProperty('--snap-vv-top', `${m.offsetTop}px`);
    applyPanelGeometry();
    launcher.syncViewport();
  }

  function setHandleConfig(next) {
    handleCfg = { ...handleCfg, ...next, launcherMode: normalizeLauncherMode(next.launcherMode, next.showHandle) };
    launcher.setConfig(handleCfg);
    if (!panelRect) applyPanelGeometry();
  }

  function setMiniOpen(open, centered) {
    miniOpen = open;
    elOverlayRoot.inert = !drawerOpen && !miniOpen;
    launcher.setMiniOpen(open, centered);
  }

  function setOpen(open) {
    const nextOpen = !!open;
    const wasOpen = drawerOpen;
    drawerOpen = nextOpen;
    root.classList.toggle('is-open', drawerOpen);
    elDrawer.inert = !drawerOpen;
    elOverlayRoot.inert = !drawerOpen && !miniOpen;
    elDrawer.setAttribute('aria-hidden', drawerOpen ? 'false' : 'true');
    const isFinePointer = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)')?.matches;
    if (drawerOpen) {
      applyPanelGeometry();
      if (!wasOpen && isFinePointer) {
        try {
          const active = document.activeElement;
          prevFocusEl = (active && active !== document.body && active !== host) ? active : null;
          elDrawer.focus?.({ preventScroll: true });
        } catch (_) {}
      }
    }
    launcher.setDrawerOpen(drawerOpen);
    if (!drawerOpen) {
      clearConfirm();
      if (wasOpen && isFinePointer && prevFocusEl) {
        const restoreEl = prevFocusEl;
        prevFocusEl = null;
        try {
          if (restoreEl.isConnected !== false) restoreEl.focus?.({ preventScroll: true });
        } catch (_) {}
      }
    }
  }

  // Sub-page stack router
  function syncSubpageVisual() {
    clearConfirm();
    const active = subpageStack.length > 0;
    elSubpage.classList.toggle('is-open', active);
    elSubpage.setAttribute('aria-hidden', active ? 'false' : 'true');
    elDrawer.classList.toggle('has-subpage', active);
    elDrawerMain.classList.toggle('is-covered', active);
    elDrawerMain.setAttribute('aria-hidden', active ? 'true' : 'false');
    if (typeof onSubpageChange === 'function') {
      onSubpageChange(subpageStack[subpageStack.length - 1] || null);
    }
  }

  function getSubpage() {
    return subpageStack[subpageStack.length - 1] || null;
  }

  function openSubpage(page) {
    elSubFoot.classList.remove('is-pagination-bar');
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
    elSubFoot.classList.remove('is-pagination-bar');
    if (!subpageStack.length) return null;
    const popped = subpageStack.pop();
    if (typeof onSubpageClose === 'function') {
      try { onSubpageClose(popped); } catch (_) {}
    }
    syncSubpageVisual();
    return popped;
  }

  function clearSubpages() {
    if (!subpageStack.length) return;
    const removed = subpageStack.splice(0, subpageStack.length);
    if (typeof onSubpageClose === 'function') {
      removed.forEach(item => {
        try { onSubpageClose(item); } catch (_) {}
      });
    }
    syncSubpageVisual();
  }

  // Prevent events inside panel from leaking into SillyTavern hotkeys or scroll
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

  // Header drag-to-move & double-click reset (desktop only)
  let panelDrag = null;
  function bindHeaderDrag(headerEl) {
    headerEl.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      const m = getViewportMetrics();
      if (ev.target?.closest?.(DRAG_IGNORE_SELECTOR)) return;
      const startRect = panelRect
        ? clampPanelRect(panelRect, m)
        : computeDefaultPanelRect(m, handleCfg.handleSide);
      panelDrag = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        startRect,
        moved: false,
        captureEl: headerEl,
      };
      try { headerEl.setPointerCapture(ev.pointerId); } catch (_) {}
    }, { signal });

    headerEl.addEventListener('pointermove', ev => {
      if (!panelDrag || ev.pointerId !== panelDrag.pointerId) return;
      const dx = ev.clientX - panelDrag.startX;
      const dy = ev.clientY - panelDrag.startY;
      if (!panelDrag.moved && Math.hypot(dx, dy) < 4) return;
      panelDrag.moved = true;
      panelDrag.lastDx = dx;
      panelDrag.lastDy = dy;
      elDrawer.classList.add('is-dragging-panel');
      elDrawer.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }, { signal });

    function finishPanelDrag(ev) {
      if (!panelDrag || ev.pointerId !== panelDrag.pointerId) return;
      const finished = panelDrag;
      panelDrag = null;
      try { finished.captureEl?.releasePointerCapture?.(ev.pointerId); } catch (_) {}
      if (finished.moved) {
        const m = getViewportMetrics();
        panelRect = clampPanelRect({
          ...finished.startRect,
          x: finished.startRect.x + (finished.lastDx || 0),
          y: finished.startRect.y + (finished.lastDy || 0),
        }, m);
        elDrawer.style.transform = '';
        applyPanelGeometry();
        elDrawer.classList.remove('is-dragging-panel');
        savePanelGeometry(panelRect, undefined, mobileMode);
      } else {
        elDrawer.style.transform = '';
        elDrawer.classList.remove('is-dragging-panel');
      }
    }
    headerEl.addEventListener('pointerup', finishPanelDrag, { signal });
    headerEl.addEventListener('pointercancel', finishPanelDrag, { signal });
    headerEl.addEventListener('lostpointercapture', finishPanelDrag, { signal });

    headerEl.addEventListener('dblclick', ev => {
      if (ev.target?.closest?.(DRAG_IGNORE_SELECTOR)) return;
      resetPanelGeometry({ notify: true });
    }, { signal });
  }
  bindHeaderDrag(elHeader);
  bindHeaderDrag(elSubHead);

  // Edge & corner resize handles (desktop only)
  let panelResize = null;
  elDrawer.addEventListener('pointerdown', ev => {
    const handle = ev.target?.closest?.('[data-resize-edge]');
    if (!handle) return;
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    const m = getViewportMetrics();
    if (isMobileViewport(m) && handle.dataset.resizeEdge !== 'bottom-right') return;
    ev.preventDefault();
    ev.stopPropagation();
    const startRect = panelRect
      ? clampPanelRect(panelRect, m)
      : computeDefaultPanelRect(m, handleCfg.handleSide);
    panelResize = {
      pointerId: ev.pointerId,
      edge: handle.dataset.resizeEdge,
      startX: ev.clientX,
      startY: ev.clientY,
      startRect,
      handle,
      moved: false,
    };
    elDrawer.classList.add('is-resizing-panel');
    try { handle.setPointerCapture(ev.pointerId); } catch (_) {}
  }, { signal });

  elDrawer.addEventListener('pointermove', ev => {
    if (!panelResize || ev.pointerId !== panelResize.pointerId) return;
    panelResize.moved = true;
    const dx = ev.clientX - panelResize.startX;
    const dy = ev.clientY - panelResize.startY;
    panelRect = computeResizedPanelRect(panelResize.startRect, panelResize.edge, dx, dy, getViewportMetrics());
    applyPanelGeometry();
  }, { signal });

  function finishPanelResize(ev) {
    if (!panelResize || ev.pointerId !== panelResize.pointerId) return;
    const finished = panelResize;
    panelResize = null;
    elDrawer.classList.remove('is-resizing-panel');
    try { finished.handle?.releasePointerCapture?.(ev.pointerId); } catch (_) {}
    if (finished.moved && panelRect) {
      savePanelGeometry(panelRect, undefined, mobileMode);
    }
  }
  elDrawer.addEventListener('pointerup', finishPanelResize, { signal });
  elDrawer.addEventListener('pointercancel', finishPanelResize, { signal });
  elDrawer.addEventListener('lostpointercapture', finishPanelResize, { signal });

  const scheduleViewport = createFrameScheduler(syncViewport, signal);
  // Bind viewport listeners
  window.addEventListener('resize', scheduleViewport, { signal });
  window.addEventListener('orientationchange', scheduleViewport, { signal });
  window.visualViewport?.addEventListener('resize', scheduleViewport, { signal });
  window.visualViewport?.addEventListener('scroll', scheduleViewport, { signal });

  const getActiveScroller = () => (elSubpage && !elSubpage.hidden ? elSubBody : (elContentScroll || elBody));
  const syncScrollTopBtn = () => { const s = getActiveScroller(); elScrollTopBtn?.classList.toggle('is-visible', Boolean(s && s.clientHeight > 0 && s.scrollTop > s.clientHeight)); };
  [elBody, elContentScroll, elSubBody].forEach(el => el?.addEventListener('scroll', syncScrollTopBtn, { passive: true, signal }));
  elScrollTopBtn?.addEventListener('click', () => getActiveScroller()?.scrollTo?.({ top: 0, behavior: 'smooth' }), { signal });
  syncViewport();

  return {
    host,
    shadow,
    root,
    customStyle,
    elHeader,
    elTabs,
    elContentScroll,
    elToolbar,
    elBody,
    elFooter,
    elSubpage,
    elSubHead,
    elSubBody,
    elSubFoot,
    elLauncher: launcher.el,
    getLauncherAnchor: launcher.getAnchor,
    setMiniOpen,
    elDrawer,
    elDrawerMain,
    elOverlayRoot,
    setOpen,
    isOpen: () => drawerOpen,
    setHandleConfig,
    resetPanelGeometry,
    syncViewport,
    getSubpage,
    openSubpage,
    replaceSubpage,
    closeSubpage,
    clearSubpages,
    hasSubpage: () => subpageStack.length > 0,
    registerOverlay,
    closeTopOverlay,
    closeAllOverlays,
    hasOverlay,
    toast,
    isConfirmArmed,
    armConfirm,
    clearConfirm,
    destroy: () => {
      cleanupLiquidSegments();
      clearConfirm();
      launcher.destroy();
      host.remove();
    },
  };
}

export function renderEmptySubpageHtml(msg) {
  return `<div class="snap-empty"><span>${escapeHtml(msg)}</span></div>`;
}
