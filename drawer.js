// Shadow DOM drawer shell, liquid glass styles, edge ear handle, sub-page slide-over router,
// toast layer, and two-click confirm controller for 快照管家.

import { clampHandleY, computeHandleTopPx, escapeHtml } from './core.js';

export const HOST_ID = 'snapshot-ext-host';
export const MENU_ENTRY_ID = 'snapshot-menu-entry';
export const NATIVE_PERSONA_BAR_ID = 'snapshot-native-persona-bar';

export const ICONS = Object.freeze({
  migrate: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg>',
  close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  more: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg>',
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
  lock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>',
  undo: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
  tag: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  user: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  book: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8 7h8"/></svg>',
  enterChat: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
  archive: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
});

import { DRAWER_BASE_STYLE } from './drawer-base-style.js';
import { DRAWER_CARD_STYLE } from './drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from './drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from './drawer-desktop-style.js';

const DRAWER_BASE_CSS = DRAWER_BASE_STYLE + DRAWER_CARD_STYLE + DRAWER_CONTROL_STYLE + DRAWER_DESKTOP_STYLE;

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
    <button type="button" class="snap-ear" id="snap-ear" title="打开快照管家（可上下拖动贴边）" aria-label="打开快照管家">
      ${ICONS.earGrip}
    </button>
    <aside class="snap-drawer" id="snap-drawer" role="dialog" aria-modal="true" aria-label="快照管家">
      <div class="snap-drawer-bg" aria-hidden="true"></div>
      <div class="snap-drawer-main" id="snap-drawer-main">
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
  const elDrawerMain = shadow.getElementById('snap-drawer-main');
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

  // WHY: dashboard avatars live in the toolbar while card avatars live in the body, so one root listener must cover both.
  root.addEventListener('error', ev => {
    const t = ev.target;
    if (t && t.tagName === 'IMG' && t.classList?.contains('snap-thumb-img')) {
      t.style.display = 'none';
    }
  }, { capture: true, signal });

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
    elDrawer.classList.toggle('is-right', side === 'right');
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
