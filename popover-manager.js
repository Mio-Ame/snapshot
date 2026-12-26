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
    const openDetails = queryOpenDetails();
    for (const det of openDetails) {
      if (det === exceptDetails) continue;
      det.open = false;
      det.removeAttribute?.('open');
      closed = true;
    }
    if (!preserveCustom && typeof onDismissCustom === 'function') {
      const customClosed = onDismissCustom();
      if (customClosed) closed = true;
    }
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
    menu.style.transform = '';
    menu.style.top = '';
    menu.style.bottom = '';
    menu.style.removeProperty('--snap-more-room');
    const drawer = root?.querySelector?.('.snap-drawer');
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : Infinity;
    const bounds = drawer?.getBoundingClientRect?.()
      || (typeof window !== 'undefined' ? { left: 0, right: viewportWidth, top: 0, bottom: window.innerHeight } : null);
    if (!bounds) return;
    const pad = 8;
    const minLeft = Math.max(0, bounds.left) + pad;
    const maxRight = Math.min(viewportWidth, bounds.right) - pad;
    menu.style.setProperty('--snap-more-room', `${Math.max(0, maxRight - minLeft)}px`);
    const mr = menu.getBoundingClientRect();
    if (!mr.width && !mr.height) return;
    const shift = Math.max(minLeft, Math.min(maxRight - mr.width, mr.left)) - mr.left;
    if (shift) menu.style.transform = `translateX(${shift}px)`;
    if (mr.bottom > bounds.bottom - pad && mr.top - mr.height >= bounds.top + pad) {
      menu.style.top = 'auto';
      menu.style.bottom = 'calc(100% + 6px)';
    }
  }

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
        matchesSelector(n, '.snap-tag-create-pop, .snap-more, .snap-batch-tag-pop, .snap-group-popover, .snap-local-schemes-overlay, .snap-local-schemes-sheet, .snap-bg-picker-overlay, .snap-bg-picker-sheet, .snap-theme-picker-overlay, .snap-tp-sheet, .snap-selector-overlay, .snap-vd-overlay, .snap-vd-sheet, .snap-vd-dir-pop, #snap-quick-switcher, .snap-qs-panel'));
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
        matchesSelector(n, '#snap-quick-switcher, .snap-qs-panel, .snap-tag-create-wrap, .snap-batch-tag-wrap, .snap-group-popover, [data-action="toggle-group-popover"], #snap-group-expand-btn, .snap-local-schemes-overlay, .snap-local-schemes-sheet, .snap-bg-picker-overlay, .snap-bg-picker-sheet, .snap-theme-picker-overlay, .snap-tp-sheet, .snap-selector-overlay, .snap-vd-overlay, .snap-vd-sheet, .snap-vd-dir-pop, #snap-wb-schemes-btn, #snap-pr-schemes-btn, #snap-vs-pr-schemes-btn, [data-action="open-wb-schemes"], [data-action="open-preset-schemes"]'));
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
