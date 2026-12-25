// Pure scroll-position preservation helpers for Shadow DOM container re-renders.
// Keeps scrollTop stable during in-page updates (checkboxes, switches, filters, live sync)
// and resets top-level body/subpage containers only on actual route transitions.

export const SCROLL_CONTAINER_SELECTORS = Object.freeze([
  '.snap-body',
  '.snap-sub-body',
  '.snap-bp-list',
  '.snap-scroll-list',
  '.snap-ss-wb-list',
  '.snap-selector-list',
  '#snap-vs-pr-list',
  '.snap-char-detail-pane',
  '.snap-char-shelf-pane',
]);

function matchesSelectorSafe(el, selector) {
  if (!el || typeof el.matches !== 'function') return false;
  try {
    return el.matches(selector);
  } catch (_) {
    return false;
  }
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
  const result = renderFn();
  if (saved.size) {
    restoreScrollPositions(root, saved, selectors);
  }
  return result;
}
