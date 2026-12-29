// Reusable L3 Liquid Glass compact dropdown menu for 时匣 · Curio.
// Replaces native <select> controls (page size, worldbook sort, etc.) so font size,
// height, and L3 glass surface stay 100% consistent across desktop and iOS.

import { escapeHtml } from './core.js';

let activeMenuCleanup = null;

export function closeActiveGlassSelectMenu() {
  if (typeof activeMenuCleanup === 'function') {
    const fn = activeMenuCleanup;
    activeMenuCleanup = null;
    try { fn(); } catch (_) {}
  }
}

export function openGlassSelectMenu(triggerEl, {
  options = [],
  selectedValue = '',
  ariaLabel = '选择选项',
  onSelect = null,
  align = 'right',
} = {}) {
  if (!triggerEl) return null;
  const wasSame = triggerEl.getAttribute?.('aria-expanded') === 'true';
  closeActiveGlassSelectMenu();
  if (wasSame) return null;

  const doc = triggerEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const rootNode = typeof triggerEl.getRootNode === 'function' ? triggerEl.getRootNode() : null;
  const overlayHost = rootNode?.getElementById?.('chrono-overlay-root')
    || rootNode?.querySelector?.('.snap-root')
    || doc.body;
  if (!overlayHost) return null;

  const menu = doc.createElement('div');
  menu.className = 'snap-glass-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', ariaLabel);

  const curVal = String(selectedValue ?? '');
  menu.innerHTML = (Array.isArray(options) ? options : []).map(opt => {
    const val = String(opt?.value ?? '');
    const label = String(opt?.label ?? val);
    const active = val === curVal;
    return `<button type="button" role="option" class="snap-glass-menu-item ${active ? 'is-selected' : ''}" data-glass-opt="${escapeHtml(val)}" aria-selected="${active ? 'true' : 'false'}"><span class="snap-glass-menu-label">${escapeHtml(label)}</span>${active ? '<span class="snap-glass-menu-check" aria-hidden="true">✓</span>' : ''}</button>`;
  }).join('');

  overlayHost.appendChild(menu);
  triggerEl.setAttribute?.('aria-expanded', 'true');
  triggerEl.classList?.add?.('is-open');

  const positionMenu = () => {
    if (typeof triggerEl.getBoundingClientRect !== 'function') return;
    const rect = triggerEl.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    const vw = (typeof window !== 'undefined' && (window.visualViewport?.width || window.innerWidth)) || 1024;
    const vh = (typeof window !== 'undefined' && (window.visualViewport?.height || window.innerHeight)) || 768;
    const menuRect = typeof menu.getBoundingClientRect === 'function'
      ? menu.getBoundingClientRect()
      : { width: 132, height: 180 };
    const mw = Math.max(112, menuRect.width || 132);
    const mh = Math.min(260, menuRect.height || 180);
    let left = align === 'left' ? rect.left : (rect.right - mw);
    left = Math.max(8, Math.min(left, vw - mw - 8));
    const spaceBelow = vh - rect.bottom - 10;
    const top = (spaceBelow >= mh || spaceBelow >= rect.top - 10)
      ? Math.min(rect.bottom + 6, Math.max(8, vh - mh - 8))
      : Math.max(8, rect.top - mh - 6);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    menu.style.minWidth = `${Math.max(112, Math.round(rect.width))}px`;
  };
  positionMenu();

  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const sigOpt = ac ? { signal: ac.signal } : undefined;

  const cleanup = () => {
    if (activeMenuCleanup === cleanup) activeMenuCleanup = null;
    ac?.abort?.();
    triggerEl.setAttribute?.('aria-expanded', 'false');
    triggerEl.classList?.remove?.('is-open');
    try { menu.remove(); } catch (_) {}
  };
  activeMenuCleanup = cleanup;

  menu.addEventListener('click', ev => {
    ev.stopPropagation();
    const btn = ev.target?.closest?.('[data-glass-opt]');
    if (!btn) return;
    const val = btn.dataset.glassOpt ?? '';
    cleanup();
    onSelect?.(val);
  }, sigOpt);

  const onOutside = ev => {
    const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
    if (path.includes(menu) || path.includes(triggerEl)) return;
    cleanup();
  };
  const onKeydown = ev => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      cleanup();
    }
  };
  const bindTarget = rootNode || doc;
  bindTarget.addEventListener?.('pointerdown', onOutside, { capture: true, ...(sigOpt || {}) });
  doc.addEventListener?.('keydown', onKeydown, { capture: true, ...(sigOpt || {}) });
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', positionMenu, { passive: true, ...(sigOpt || {}) });
    window.visualViewport?.addEventListener?.('resize', positionMenu, { passive: true, ...(sigOpt || {}) });
  }

  return cleanup;
}
