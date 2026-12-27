// Pure scroll-position preservation & anchor-lock helpers for Shadow DOM container re-renders.
// Keeps scrollTop and clicked-row viewport anchor stable during in-page updates
// and resets top-level body/subpage containers only on actual route transitions.

export const SCROLL_CONTAINER_SELECTORS = Object.freeze([
  '.snap-content-scroll',
  '.snap-body',
  '.snap-sub-body',
  '.snap-bp-list',
  '.snap-scroll-list',
  '.snap-ss-wb-list',
  '.snap-selector-list',
  '#snap-vs-pr-list',
  '.snap-char-detail-pane',
  '.snap-char-list-pane',
  '.snap-char-shelf-pane',
  '.snap-qs-body',
]);

export const HORIZONTAL_STRIP_SELECTORS = Object.freeze([
  '.snap-chip-strip',
  '.snap-wb-mounted-strip',
  '.snap-char-greet-tabs',
  '.snap-sub-tabs',
  '.snap-qs-filters',
]);

const ANCHOR_ATTRS = Object.freeze(['data-anchor-id', 'data-group-id', 'data-entry-id']);

function matchesSelectorSafe(el, selector) {
  if (!el || typeof el.matches !== 'function') return false;
  try {
    return el.matches(selector);
  } catch (_) {
    return false;
  }
}

function escapeAttrValue(value) {
  const str = String(value ?? '');
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(str);
  }
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function isScrollableOverflow(overflowVal) {
  const v = String(overflowVal || '').toLowerCase();
  return v === 'auto' || v === 'scroll' || v === 'overlay';
}

function isKnownScrollContainer(el, selectors = SCROLL_CONTAINER_SELECTORS) {
  for (const selector of selectors) {
    if (matchesSelectorSafe(el, selector)) return true;
  }
  return false;
}

export function findScrollContainer(el, { selectors = SCROLL_CONTAINER_SELECTORS } = {}) {
  let cur = el;
  let fallback = null;
  const hasComputedStyle = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function';

  while (cur) {
    const sh = Number(cur.scrollHeight) || 0;
    const ch = Number(cur.clientHeight) || 0;
    const canScrollBySize = sh > ch + 1;

    if (hasComputedStyle && cur.nodeType === 1) {
      let overflowY = '';
      try {
        overflowY = window.getComputedStyle(cur)?.overflowY || '';
      } catch (_) {}
      if (isScrollableOverflow(overflowY) && canScrollBySize) {
        return cur;
      }
      if (!fallback && isScrollableOverflow(overflowY) && isKnownScrollContainer(cur, selectors)) {
        fallback = cur;
      }
    } else if (cur && typeof cur === 'object') {
      const styleOverflowY = cur.style?.overflowY || '';
      if (isScrollableOverflow(styleOverflowY) && canScrollBySize) {
        return cur;
      }
      if (!fallback && (canScrollBySize || isKnownScrollContainer(cur, selectors))) {
        fallback = cur;
      }
    }

    if (cur.parentElement) {
      cur = cur.parentElement;
    } else if (cur.parentNode && cur.parentNode.nodeType === 1) {
      cur = cur.parentNode;
    } else {
      break;
    }
  }

  return fallback;
}

export function findAnchorElement(triggerEl) {
  let cur = triggerEl;
  while (cur) {
    if (typeof cur.getAttribute === 'function') {
      for (const attr of ANCHOR_ATTRS) {
        const val = cur.getAttribute(attr);
        if (val !== null && val !== '') {
          return { el: cur, attr, value: val };
        }
      }
    }
    if (cur.parentElement) {
      cur = cur.parentElement;
    } else if (cur.parentNode && cur.parentNode.nodeType === 1) {
      cur = cur.parentNode;
    } else {
      break;
    }
  }
  return null;
}

function queryAnchorElement(root, attr, value) {
  if (!root || !attr || value == null || typeof root.querySelector !== 'function') return null;
  try {
    return root.querySelector(`[${attr}="${escapeAttrValue(value)}"]`);
  } catch (_) {
    return null;
  }
}

function getRootForAnchor(scrollEl, fallbackRoot) {
  if (scrollEl && typeof scrollEl.querySelector === 'function') return scrollEl;
  if (fallbackRoot && typeof fallbackRoot.querySelector === 'function') return fallbackRoot;
  return null;
}

/**
 * Universal scroll anchor lock for unavoidable re-renders.
 * 1. Walks up from triggerEl to find the actual scrollable ancestor (overflowY auto/scroll & scrollHeight > clientHeight).
 * 2. Records prevScrollTop and the clicked anchor row's viewport top (data-anchor-id / data-group-id / data-entry-id).
 * keepAtStart is for callers that know no content above the clicked item changed.
 * 3. Runs renderFn() and synchronously restores scrollTop + applies anchor delta so the clicked row stays pinned in place.
 */
export function preserveScrollPosition(triggerEl, renderFn, {
  scrollEl: explicitScrollEl = null,
  anchorEl: explicitAnchorEl = null,
  keepAtStart = false,
  root = null,
  selectors = SCROLL_CONTAINER_SELECTORS,
} = {}) {
  if (typeof renderFn !== 'function') return undefined;

  const scrollEl = explicitScrollEl || findScrollContainer(triggerEl, { selectors });
  const anchorInfo = explicitAnchorEl
    ? findAnchorElement(explicitAnchorEl)
    : findAnchorElement(triggerEl);

  const prevScrollTop = scrollEl ? (Number(scrollEl.scrollTop) || 0) : 0;
  const prevTop = (anchorInfo?.el && typeof anchorInfo.el.getBoundingClientRect === 'function')
    ? Number(anchorInfo.el.getBoundingClientRect().top)
    : null;

  const scrollKey = scrollEl?.id
    ? `#${scrollEl.id}`
    : (scrollEl ? selectors.find(sel => matchesSelectorSafe(scrollEl, sel)) : '');
  const searchRoot = root || scrollEl?.getRootNode?.() || null;

  const result = renderFn();

  let targetScrollEl = scrollEl;
  if (targetScrollEl && targetScrollEl.isConnected === false && scrollKey && searchRoot?.querySelector) {
    targetScrollEl = searchRoot.querySelector(scrollKey) || targetScrollEl;
  }

  if (targetScrollEl) {
    targetScrollEl.scrollTop = prevScrollTop;

    if (anchorInfo && Number.isFinite(prevTop) && !(keepAtStart && prevScrollTop === 0)) {
      const anchorRoot = getRootForAnchor(targetScrollEl, searchRoot);
      const newEl = queryAnchorElement(anchorRoot, anchorInfo.attr, anchorInfo.value);
      if (newEl && typeof newEl.getBoundingClientRect === 'function') {
        const nextTop = Number(newEl.getBoundingClientRect().top);
        if (Number.isFinite(nextTop)) {
          const delta = nextTop - prevTop;
          if (Math.abs(delta) > 0.5) {
            targetScrollEl.scrollTop = Math.max(0, targetScrollEl.scrollTop + delta);
          }
        }
      }
    }
  }

  return result;
}

/** Async content fills keep the current viewport; only a wholly-above update needs height compensation. */
export function preserveAboveViewportHeight(changedEl, renderFn, { scrollEl } = {}) {
  if (!scrollEl || !changedEl?.getBoundingClientRect) return renderFn();
  const prev = Number(scrollEl.scrollTop) || 0;
  const before = changedEl.getBoundingClientRect();
  const viewportTop = scrollEl.getBoundingClientRect?.().top ?? 0;
  const above = prev > 0 && before.bottom <= viewportTop;
  const result = renderFn();
  const after = changedEl.getBoundingClientRect();
  const delta = above ? after.height - before.height : 0;
  scrollEl.scrollTop = Math.max(0, prev + (Number.isFinite(delta) ? delta : 0));
  return result;
}

function queryContainers(root, selectors = SCROLL_CONTAINER_SELECTORS) {
  const entries = [];
  if (!root) return entries;
  const seen = new Set();

  for (const selector of selectors) {
    let list = [];
    if (matchesSelectorSafe(root, selector)) list.push(root);
    if (typeof root.querySelectorAll === 'function') {
      const matched = root.querySelectorAll(selector);
      for (const node of matched) list.push(node);
    }
    let idx = 0;
    for (const el of list) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const key = el.id ? `#${el.id}` : `${selector}:${idx}`;
      entries.push({ key, el });
      idx += 1;
    }
  }
  return entries;
}

export function captureScrollPositions(root, selectors = SCROLL_CONTAINER_SELECTORS) {
  const positions = new Map();
  for (const { key, el } of queryContainers(root, selectors)) {
    const top = Number(el.scrollTop) || 0;
    if (top > 0) positions.set(key, top);
  }
  return positions;
}

export function restoreScrollPositions(root, positions, selectors = SCROLL_CONTAINER_SELECTORS) {
  if (!root || !(positions instanceof Map) || !positions.size) return 0;
  let restored = 0;
  for (const { key, el } of queryContainers(root, selectors)) {
    if (!positions.has(key)) continue;
    const target = Math.max(0, Number(positions.get(key)) || 0);
    el.scrollTop = target;
    restored += 1;
  }
  return restored;
}

export function captureHorizontalScrollPositions(root, selectors = HORIZONTAL_STRIP_SELECTORS) {
  const positions = new Map();
  for (const { key, el } of queryContainers(root, selectors)) {
    const left = Number(el.scrollLeft) || 0;
    if (left > 0) positions.set(key, left);
  }
  return positions;
}

export function restoreHorizontalScrollPositions(root, positions, selectors = HORIZONTAL_STRIP_SELECTORS) {
  if (!root || !(positions instanceof Map) || !positions.size) return 0;
  let restored = 0;
  for (const { key, el } of queryContainers(root, selectors)) {
    if (!positions.has(key)) continue;
    const target = Math.max(0, Number(positions.get(key)) || 0);
    el.scrollLeft = target;
    restored += 1;
  }
  return restored;
}

export function withPreservedHorizontalScroll(root, renderFn, { selectors = HORIZONTAL_STRIP_SELECTORS } = {}) {
  if (typeof renderFn !== 'function') return undefined;
  if (!root) return renderFn();
  const saved = captureHorizontalScrollPositions(root, selectors);
  const result = renderFn();
  if (saved.size) {
    restoreHorizontalScrollPositions(root, saved, selectors);
  }
  return result;
}

export function withPreservedScroll(root, renderFn, { reset = false, selectors = SCROLL_CONTAINER_SELECTORS } = {}) {
  if (typeof renderFn !== 'function') return undefined;
  if (!root) return renderFn();
  if (reset) {
    const result = renderFn();
    for (const { el } of queryContainers(root, selectors)) {
      el.scrollTop = 0;
    }
    return result;
  }
  const saved = captureScrollPositions(root, selectors);
  const savedH = captureHorizontalScrollPositions(root, HORIZONTAL_STRIP_SELECTORS);
  const result = renderFn();
  if (saved.size) {
    restoreScrollPositions(root, saved, selectors);
  }
  if (savedH.size) {
    restoreHorizontalScrollPositions(root, savedH, HORIZONTAL_STRIP_SELECTORS);
  }
  return result;
}

export function computeCenteredTabScrollLeft(barWidth, activeLeft, activeWidth, maxScroll = Infinity) {
  const bw = Number(barWidth) || 0;
  const al = Number(activeLeft) || 0;
  const aw = Number(activeWidth) || 0;
  const raw = al - (bw - aw) / 2;
  const hi = Number.isFinite(maxScroll) ? Math.max(0, maxScroll) : Infinity;
  return Math.max(0, Math.min(hi, Math.round(raw)));
}

export function centerActiveHorizontalTab(tabBar, activeEl, { instant = false } = {}) {
  if (!tabBar || !activeEl) return 0;
  const maxScroll = Math.max(0, (tabBar.scrollWidth || 0) - (tabBar.clientWidth || 0));
  const left = computeCenteredTabScrollLeft(
    tabBar.clientWidth,
    activeEl.offsetLeft,
    activeEl.offsetWidth,
    maxScroll,
  );
  if (typeof tabBar.scrollTo === 'function') {
    tabBar.scrollTo({ left, behavior: instant ? 'auto' : 'smooth' });
  } else {
    tabBar.scrollLeft = left;
  }
  const atEnd = maxScroll <= 2 || (left + tabBar.clientWidth >= tabBar.scrollWidth - 2);
  tabBar.classList?.toggle?.('is-at-end', atEnd);
  return left;
}
