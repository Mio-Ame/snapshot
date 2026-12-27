// Geometry survives replacement of a segmented control, while each UI root owns its cache.
const positions = new Map();
const namespaces = new WeakMap();
const states = new WeakMap();
let nextRoot = 0;
const MAX_POSITIONS = 256;
const SEGMENTS = '.snap-seg, .snap-qs-seg';

function namespace(root, prefix) {
  if (!namespaces.has(root)) namespaces.set(root, `seg-${++nextRoot}`);
  return `${namespaces.get(root)}:${prefix}:`;
}
function remember(key, value) {
  positions.delete(key);
  positions.set(key, value);
  if (positions.size > MAX_POSITIONS) positions.delete(positions.keys().next().value);
}
function stopGliding(thumb, win) {
  const previous = states.get(thumb);
  if (previous?.timer) win.clearTimeout(previous.timer);
  thumb.classList.remove('is-gliding');
  states.delete(thumb);
}

export function syncLiquidSegThumbs(rootEl, { segKeyPrefix = '' } = {}) {
  if (!rootEl?.querySelectorAll) return;
  const win = rootEl.ownerDocument?.defaultView;
  if (!win) return;
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const scope = namespace(rootEl, segKeyPrefix);
  const occurrences = new Map();
  const segments = [...(rootEl.matches?.(SEGMENTS) ? [rootEl] : []), ...rootEl.querySelectorAll(SEGMENTS)];
  for (const seg of segments) {
    const buttons = Array.from(seg.children).filter(el => el.matches('button, .snap-seg-btn'));
    const active = buttons.find(el => el.matches('.active, .is-active, [aria-pressed="true"], [aria-selected="true"], [aria-checked="true"]'));
    let thumb = seg.querySelector(':scope > .snap-seg-thumb');
    if (!active) {
      if (thumb) { stopGliding(thumb, win); thumb.remove(); }
      if (seg.classList.contains('has-liquid-thumb')) seg.classList.remove('has-liquid-thumb');
      continue;
    }
    // Hidden controls keep the original active-button fallback until their first visible layout.
    if (!seg.getClientRects().length || active.offsetWidth <= 0) continue;
    const owner = seg.closest('[data-ls-id], [id]');
    const identity = seg.dataset.segId || seg.id || `${owner?.id || ''}:${seg.getAttribute('aria-label') || ''}:${buttons.map(b => b.textContent.trim()).join('|')}`;
    const duplicate = occurrences.get(identity) || 0;
    occurrences.set(identity, duplicate + 1);
    const key = `${scope}${identity}:${duplicate}`;
    const next = { left: active.offsetLeft, width: active.offsetWidth };
    const old = positions.get(key);
    const fresh = !thumb;
    if (fresh) {
      thumb = seg.ownerDocument.createElement('span');
      thumb.className = 'snap-seg-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      seg.prepend(thumb);
      seg.classList.add('has-liquid-thumb');
    }
    const moved = old && (Math.abs(old.left - next.left) > .25 || Math.abs(old.width - next.width) > .25);
    if (!fresh && old && !moved && !reduced) continue;
    stopGliding(thumb, win);
    thumb.classList.add('is-instant');
    const origin = moved && !reduced ? old : next;
    thumb.style.transform = `translate3d(${origin.left}px, 0, 0)`;
    thumb.style.width = `${origin.width}px`;
    if (moved && !reduced) {
      void thumb.offsetWidth;
      thumb.classList.remove('is-instant');
      thumb.classList.add('is-gliding');
      thumb.style.transform = `translate3d(${next.left}px, 0, 0)`;
      thumb.style.width = `${next.width}px`;
      const timer = win.setTimeout(() => {
        thumb.classList.remove('is-gliding');
        states.delete(thumb);
      }, 280);
      states.set(thumb, { timer });
    }
    remember(key, next);
  }
}

export function observeLiquidSegThumbs(root, { signal, segKeyPrefix = '' } = {}) {
  const win = root?.ownerDocument?.defaultView;
  if (!win || signal?.aborted) return () => {};
  let frame = null, closed = false;
  const tracked = new Set();
  const sync = () => {
    frame = null;
    if (closed) return;
    syncLiquidSegThumbs(root, { segKeyPrefix });
    if (!resize) return;
    for (const seg of tracked) if (!root.contains(seg)) { resize.unobserve(seg); tracked.delete(seg); }
    for (const seg of root.querySelectorAll(SEGMENTS)) if (!tracked.has(seg)) { tracked.add(seg); resize.observe(seg); }
  };
  const schedule = () => { if (!closed && frame === null) frame = win.requestAnimationFrame(sync); };
  const resize = win.ResizeObserver ? new win.ResizeObserver(schedule) : null;
  const mutation = new win.MutationObserver(records => {
    if (records.some(r => !r.target.matches?.('.snap-seg-thumb') &&
      (r.type === 'childList' || r.attributeName === 'hidden' || r.target.matches?.(`${SEGMENTS}, button, .snap-seg-btn, .snap-root, .snap-subpage, .snap-drawer, .snap-qs-panel`)))) schedule();
  });
  mutation.observe(root, { subtree: true, childList: true, attributes: true,
    attributeFilter: ['class', 'aria-pressed', 'aria-selected', 'aria-checked', 'hidden'] });
  resize?.observe(root);
  win.addEventListener('resize', schedule);
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  motion?.addEventListener?.('change', schedule);
  root.ownerDocument.fonts?.ready.then(() => { if (!closed) schedule(); });
  const cleanup = () => {
    if (closed) return;
    closed = true;
    mutation.disconnect(); resize?.disconnect(); tracked.clear();
    if (frame !== null) win.cancelAnimationFrame(frame);
    win.removeEventListener('resize', schedule);
    motion?.removeEventListener?.('change', schedule);
    signal?.removeEventListener('abort', cleanup);
    for (const thumb of root.querySelectorAll('.snap-seg-thumb')) {
      stopGliding(thumb, win);
      thumb.parentElement?.classList.remove('has-liquid-thumb');
      thumb.remove();
    }
    const scope = namespace(root, segKeyPrefix);
    for (const key of positions.keys()) if (key.startsWith(scope)) positions.delete(key);
  };
  signal?.addEventListener('abort', cleanup, { once: true });
  schedule();
  return cleanup;
}
