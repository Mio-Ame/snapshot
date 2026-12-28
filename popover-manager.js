import { finishCleanup } from './cleanup.js';
import { createFrameScheduler } from './frame-scheduler.js';
// Unified popover/overlay mutual-exclusion & click-outside manager.
// Handles <details class="snap-more"> menus and custom tag/batch popovers.

function getEventPath(ev) {
  if (ev && typeof ev.composedPath === 'function') {
    const p = ev.composedPath();
    if (Array.isArray(p) && p.length) return p;
  }
  const path = [];
  let cur = ev?.target || null;
  while (cur) {
    path.push(cur);
    cur = cur.parentNode || cur.host || null;
  }
  return path;
}

function closestInPath(path, predicate) {
  for (let i = 0; i < path.length; i++) {
    const node = path[i];
    if (node && typeof node === 'object' && predicate(node)) return node;
  }
  return null;
}

function matchesSelector(node, selector) {
  return typeof node?.matches === 'function' && node.matches(selector);
}

export function createPopoverManager({
  root,
  shadow,
  doc = typeof document !== 'undefined' ? document : null,
  signal,
  onDismissCustom,
  hasCustomOpen,
  isArmedButton,
} = {}) {
  const opts = signal ? { signal } : undefined;
  const captureOpts = signal ? { capture: true, signal } : { capture: true };

  function queryOpenDetails() {
    if (!shadow || typeof shadow.querySelectorAll !== 'function') return [];
    return Array.from(shadow.querySelectorAll('details.snap-more[open]'));
  }

  function closeAll({ exceptDetails = null, preserveCustom = false } = {}) {
    let closed = false;
    const steps = queryOpenDetails().filter(det => det !== exceptDetails).map(det => () => {
      det.open = false;
      closed = true;
      det.removeAttribute?.('open');
    });
    if (!preserveCustom && typeof onDismissCustom === 'function') {
      steps.push(() => { if (onDismissCustom()) closed = true; });
    }
    finishCleanup(steps, () => {});
    return closed;
  }

  function hasOpenPopover() {
    if (queryOpenDetails().length > 0) return true;
    return typeof hasCustomOpen === 'function' ? !!hasCustomOpen() : false;
  }

  function flipMoreMenuWithinDrawer(det) {
    if (!det?.open || typeof det.querySelector !== 'function') return;
    const menu = det.querySelector('.snap-more-menu');
    if (!menu || typeof menu.getBoundingClientRect !== 'function') return;
    fitPopup(menu, det);
  }

  function fitPopup(menu, det = null) {
    menu.style.transform = '';
    menu.style.top = '';
    menu.style.bottom = '';
    menu.style.removeProperty('--snap-more-room');
    const drawer = root?.querySelector?.('.snap-drawer');
    const win = doc?.defaultView ?? globalThis.window;
    const vp = win?.visualViewport;
    const x = vp?.offsetLeft || 0, y = vp?.offsetTop || 0;
    const right = x + (vp?.width || win?.innerWidth || Infinity);
    const bottom = y + (vp?.height || win?.innerHeight || Infinity);
    const bounds = drawer?.getBoundingClientRect?.() ?? { left:x, top:y, right, bottom };
    const left = Math.max(x, bounds.left) + 8;
    const top = Math.max(y, bounds.top) + 8;
    const end = Math.min(right, bounds.right) - 8;
    const floor = Math.min(bottom, bounds.bottom) - 8;
    if (end - left < 16 || floor - top < 16) {
      if (det) det.open = false;
      else closeAll();
      return;
    }
    if (det) menu.style.setProperty('--snap-more-room', (end - left) + 'px');
    else {
      menu.style.boxSizing = 'border-box';
      menu.style.maxWidth = (end - left) + 'px';
    }
    menu.style.maxHeight = (floor - top) + 'px';
    menu.style.overflowY = 'auto';
    let rect = menu.getBoundingClientRect();
    if (det && rect.bottom > floor && rect.top - rect.height >= top) {
      menu.style.top = 'auto';
      menu.style.bottom = 'calc(100% + 6px)';
      rect = menu.getBoundingClientRect();
    }
    const dx = Math.max(left, Math.min(end - rect.width, rect.left)) - rect.left;
    const dy = Math.max(top, Math.min(floor - rect.height, rect.top)) - rect.top;
    if (dx || dy) menu.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  const win = doc?.defaultView ?? globalThis.window;
  if (win?.requestAnimationFrame && win.cancelAnimationFrame) {
    const reposition = createFrameScheduler(() => {
      queryOpenDetails().forEach(flipMoreMenuWithinDrawer);
      if (hasCustomOpen?.()) {
        const popups = shadow?.querySelectorAll?.('.snap-tag-create-pop, .snap-batch-tag-pop') || [];
        for (const popup of popups) fitPopup(popup);
      }
    },
      signal, win.requestAnimationFrame.bind(win), win.cancelAnimationFrame.bind(win));
    root?.addEventListener?.('click', () => { if (hasCustomOpen?.()) reposition(); }, opts);
    win.addEventListener('resize', reposition, opts);
    win.addEventListener('orientationchange', reposition, opts);
    win.visualViewport?.addEventListener('resize', reposition, opts);
    win.visualViewport?.addEventListener('scroll', reposition, opts);
  }
  signal?.addEventListener('abort', () => closeAll(), { once: true });

  if (root && typeof root.addEventListener === 'function') {
    // Mutual exclusion when any <details class="snap-more"> opens.
    root.addEventListener('toggle', ev => {
      const target = ev?.target;
      if (!target || !matchesSelector(target, 'details.snap-more')) return;
      if (target.open) {
        closeAll({ exceptDetails: target, preserveCustom: false });
        flipMoreMenuWithinDrawer(target);
      }
    }, captureOpts);

    // Close menu after clicking an action item (unless it just armed a two-click confirm).
    root.addEventListener('click', ev => {
      const path = getEventPath(ev);
      const btn = closestInPath(path, n => matchesSelector(n, '.snap-more-menu button'));
      if (!btn || btn.disabled) return;
      const det = closestInPath(path, n => matchesSelector(n, 'details.snap-more'));
      if (!det || !det.open) return;
      const keepOpen = (typeof isArmedButton === 'function' && isArmedButton(btn))
        || btn.classList?.contains?.('armed')
        || btn.dataset?.keepMenuOpen === 'true';
      if (!keepOpen) {
        // Defer closing slightly so the action click listener sees the event cleanly.
        queueMicrotask(() => {
          if (det.open && !btn.classList?.contains?.('armed')) {
            det.open = false;
            det.removeAttribute?.('open');
          }
        });
      }
    }, opts);

    // Focusing any form field outside active popovers dismisses open popovers.
    root.addEventListener('focusin', ev => {
      const target = ev?.target;
      if (!matchesSelector(target, 'input, textarea, select')) return;
      const path = getEventPath(ev);
      const insidePopover = closestInPath(path, n =>
        matchesSelector(n, '.snap-tag-create-pop, .snap-more, .snap-batch-tag-pop, .snap-group-popover, .snap-local-schemes-overlay, .snap-local-schemes-sheet, .snap-bg-picker-overlay, .snap-bg-picker-sheet, .snap-theme-picker-overlay, .snap-tp-sheet, .snap-selector-overlay, .snap-fte-overlay, .snap-fte-sheet, .snap-vd-overlay, .snap-vd-sheet, .snap-vd-dir-pop, #snap-quick-switcher, .snap-qs-panel, .snap-wb-picker-anchor, #snap-wb-picker-dropdown, #snap-pr-picker-dropdown'));
      if (insidePopover) return;
      closeAll();
    }, opts);

    // Pointer-down inside Shadow DOM outside active popover closes it.
    root.addEventListener('pointerdown', ev => {
      const path = getEventPath(ev);
      const openMore = closestInPath(path, n => matchesSelector(n, 'details.snap-more[open]'));
      if (openMore) return;
      const summaryMore = closestInPath(path, n => matchesSelector(n, 'details.snap-more > summary'));
      if (summaryMore) {
        const parentDet = summaryMore.parentNode || null;
        closeAll({ exceptDetails: parentDet, preserveCustom: false });
        return;
      }
      const inCustomWrap = closestInPath(path, n =>
        matchesSelector(n, '#snap-quick-switcher, .snap-qs-panel, .snap-tag-create-wrap, .snap-batch-tag-wrap, .snap-group-popover, [data-action="toggle-group-popover"], #snap-group-expand-btn, .snap-local-schemes-overlay, .snap-local-schemes-sheet, .snap-bg-picker-overlay, .snap-bg-picker-sheet, .snap-theme-picker-overlay, .snap-tp-sheet, .snap-selector-overlay, .snap-fte-overlay, .snap-fte-sheet, .snap-vd-overlay, .snap-vd-sheet, .snap-vd-dir-pop, #snap-wb-schemes-btn, #snap-pr-schemes-btn, #snap-vs-pr-schemes-btn, [data-action="open-wb-schemes"], [data-action="open-preset-schemes"], .snap-wb-picker-anchor, #snap-wb-picker-dropdown, #snap-pr-picker-dropdown, #snap-book-picker-btn, #snap-preset-picker-btn, [data-action="close-wb-picker"], [data-action="close-pr-picker"]'));
      if (inCustomWrap) {
        closeAll({ preserveCustom: true });
        return;
      }
      closeAll();
    }, captureOpts);
  }

  // Clicking outside the Shadow DOM drawer (on SillyTavern host page) closes open popovers too.
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('pointerdown', ev => {
      const path = getEventPath(ev);
      const insideRoot = root ? path.includes(root) : false;
      if (insideRoot) return;
      if (hasOpenPopover()) closeAll();
    }, captureOpts);
  }

  return {
    closeAll,
    hasOpenPopover,
  };
}
