import { CHRONO_CAT_URL } from './chrono-cat-tint.js';
import {
  BALL_DEFAULT_SIZE,
  LAUNCHER_MARGIN,
  getVisualViewport,
} from './floating-panel.js';

const EDGE_WIDTH = 16;
const EDGE_HEIGHT = 56;
const CLICK_DEDUPE_MS = 200;
const SNAP_DURATION_MS = 240;

const LAUNCHER_CSS = `
.chrono-floating-ball {
  --chrono-ball-size: var(--chrono-preferred-ball-size, 48px);
  --chrono-ball-accent: 78, 110, 129;
  --chrono-ball-edge: rgba(var(--chrono-ball-accent), 0.42);
  --chrono-ball-rim: rgba(255, 255, 255, 0.92);
  --chrono-ball-inset: rgba(255, 255, 255, 0.45);
  --chrono-ball-glass: rgba(246, 249, 253, 0.58);
  --chrono-ball-glint: rgba(255, 255, 255, 0.65);
  z-index: 9999;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  appearance: none;
  box-sizing: border-box;
  width: var(--chrono-ball-size);
  height: var(--chrono-ball-size);
  margin: 0;
  padding: 0;
  overflow: visible;
  border-radius: 50%;
  border: calc(var(--chrono-ball-size) * 0.05) solid var(--chrono-ball-rim);
  background: radial-gradient(ellipse at 30% 15%, var(--chrono-ball-glint), transparent 70%), var(--chrono-ball-glass);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
  box-shadow: 0 0 0 1px var(--chrono-ball-edge), 0 4px 14px rgba(15, 23, 42, 0.16),
    inset 0 0 0 calc(var(--chrono-ball-size) * 0.032) var(--chrono-ball-inset);
  cursor: pointer;
  touch-action: none !important;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  opacity: 0.72;
  transition: opacity var(--chrono-ball-fade, 200ms) ease, box-shadow 180ms ease;
}
.chrono-floating-ball:where(body > *):not([data-edge-ball-id], .captured-balls-container *) {
  position: fixed;
  cursor: grab;
  touch-action: none;
  left: var(--chrono-launcher-x, 10px);
  top: var(--chrono-launcher-y, 10px);
}
.chrono-floating-ball:where(body > *):not(.is-edge, [data-edge-ball-id], .captured-balls-container *) {
  --chrono-ball-size: var(--chrono-launcher-size, var(--chrono-preferred-ball-size, 48px));
}
.chrono-floating-ball.is-dark {
  --chrono-ball-edge: rgba(174, 196, 219, 0.45);
  --chrono-ball-rim: rgba(112, 127, 148, 0.82);
  --chrono-ball-inset: rgba(219, 233, 251, 0.2);
  --chrono-ball-glass: rgba(28, 34, 45, 0.68);
  --chrono-ball-glint: rgba(174, 196, 219, 0.26);
}
.chrono-floating-ball > img {
  display: block;
  width: 90%;
  height: auto;
  max-width: none;
  max-height: none;
  pointer-events: none;
}
.chrono-floating-ball.is-dark > img {
  mix-blend-mode: normal;
  filter: brightness(0.92) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.28));
}
.chrono-floating-ball:is(:hover, :focus-visible) {
  box-shadow: 0 0 0 2px var(--chrono-ball-edge), 0 6px 18px rgba(15, 23, 42, 0.22);
}
.chrono-floating-ball:is(:hover, :focus-visible, :active, .is-dragging, [aria-expanded="true"]) {
  opacity: 1;
  --chrono-ball-fade: 0ms;
}
.chrono-floating-ball:focus-visible {
  outline: 2px solid var(--chrono-ball-edge);
  outline-offset: 3px;
}
.chrono-floating-ball:where(body > *):not([data-edge-ball-id], .captured-balls-container *):is(:active, .is-dragging) {
  cursor: grabbing;
  will-change: left, top;
}
.chrono-floating-ball.is-edge {
  width: ${EDGE_WIDTH}px;
  height: ${EDGE_HEIGHT}px;
  border-width: 1px;
  border-radius: 0 10px 10px 0;
}
.chrono-floating-ball.is-edge[data-edge-side="right"] {
  border-radius: 10px 0 0 10px;
}
.chrono-floating-ball.is-edge > img {
  display: none;
}
.chrono-floating-ball.is-edge::after {
  content: '';
  width: 2px;
  height: 16px;
  border-radius: 2px;
  background: rgba(var(--chrono-ball-accent), 0.65);
  pointer-events: none;
}
.chrono-floating-ball.is-edge.is-dark::after {
  background: rgba(219, 233, 251, 0.66);
}
.chrono-floating-ball[hidden] {
  display: none;
}
.chrono-floating-ball.is-obscured:where(body > *):not([data-edge-ball-id], .captured-balls-container *) {
  visibility: hidden;
}
@media (prefers-reduced-motion: reduce) {
  .chrono-floating-ball {
    transition: none;
  }
}
`;

export function isBallCaptured(el) {
  return el.hasAttribute('data-edge-ball-id')
    || !!el.closest('.captured-balls-container')
    || el.parentElement !== document.body;
}

function positionBounds(viewport, width, height, marginX) {
  return {
    left: viewport.offsetLeft + marginX,
    top: viewport.offsetTop + LAUNCHER_MARGIN,
    travelX: Math.max(0, viewport.width - width - marginX * 2),
    travelY: Math.max(0, viewport.height - height - LAUNCHER_MARGIN * 2),
  };
}

function ratio(distance, travel, fallback) {
  return travel > 0 ? Math.min(1, Math.max(0, distance / travel)) : fallback;
}

export function createFloatingLauncher({ signal, onToggle, onMoved, onLayoutChange }) {
  const el = document.createElement('button');
  el.type = 'button';
  el.id = 'chrono-floating-ball';
  el.className = 'chrono-floating-ball chrono-fab';
  el.title = '时匣 · Curio';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', '打开时匣 · Curio');
  el.setAttribute('aria-expanded', 'false');

  const img = document.createElement('img');
  img.src = CHRONO_CAT_URL;
  img.alt = '';
  img.draggable = false;
  el.appendChild(img);

  const style = document.createElement('style');
  style.id = 'chrono-floating-ball-style';
  style.textContent = LAUNCHER_CSS;
  document.head.appendChild(style);
  document.body.appendChild(el);

  let config = { launcherMode: 'ball', handleSide: 'left', handleY: 0.38, ballSize: BALL_DEFAULT_SIZE, ballSnap: true };
  let drawerOpen = false;
  let miniOpen = false;
  let miniCentered = false;
  let captured = isBallCaptured(el);
  let drag = null;
  let box = null;
  let snapFrame = null;
  let snapPosition = null;
  let lastInteraction = -Infinity;
  let suppressPointerClick = false;

  function pauseSnap() {
    if (snapFrame !== null) cancelAnimationFrame(snapFrame);
    snapFrame = null;
  }

  function getGeometry(viewport) {
    const edge = config.launcherMode === 'edge';
    const availableSize = Math.min(viewport.width, viewport.height) - LAUNCHER_MARGIN * 2;
    const size = Math.max(1, Math.min(config.ballSize, availableSize));
    const width = edge ? EDGE_WIDTH : size;
    const height = edge ? EDGE_HEIGHT : size;
    const bounds = positionBounds(viewport, width, height, edge ? 0 : LAUNCHER_MARGIN);
    return { edge, size, width, height, bounds };
  }

  function syncPosition(viewport = getVisualViewport()) {
    if (isBallCaptured(el)) return;
    const { edge, size, width, height, bounds } = getGeometry(viewport);
    const position = drag?.position ?? snapPosition ?? (edge ? null : config.ballPosition) ?? {
      x: config.handleSide === 'right' ? 1 : 0,
      y: ratio(viewport.height * config.handleY - height / 2 - LAUNCHER_MARGIN, bounds.travelY, 0),
    };
    box = {
      left: bounds.left + position.x * bounds.travelX,
      top: bounds.top + position.y * bounds.travelY,
      width,
      height,
    };
    el.style.setProperty('--chrono-launcher-size', `${size}px`);
    el.style.setProperty('--chrono-launcher-x', `${box.left}px`);
    el.style.setProperty('--chrono-launcher-y', `${box.top}px`);
  }

  function animateSnap(from) {
    const targetX = Number(config.handleSide === 'right');
    if (from.x === targetX || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      snapPosition = null;
      syncPosition();
      onLayoutChange?.();
      return;
    }

    const start = performance.now();
    snapPosition = from;
    function advance(now) {
      snapFrame = null;
      if (isBallCaptured(el)) {
        snapPosition = null;
        return;
      }
      const t = Math.max(0, Math.min(1, (now - start) / SNAP_DURATION_MS));
      const x = targetX + (from.x - targetX) * (1 - t) ** 3;
      snapPosition = t === 1 ? null : { x, y: from.y };
      syncPosition();
      onLayoutChange?.();
      if (t < 1) snapFrame = requestAnimationFrame(advance);
    }
    snapFrame = requestAnimationFrame(advance);
  }

  function syncVisibility() {
    el.hidden = config.launcherMode === 'hidden';
    el.classList.toggle('is-obscured', drawerOpen || miniCentered);
    el.setAttribute('aria-expanded', String(drawerOpen || miniOpen));
  }

  function getAnchor(source = config.launcherMode) {
    if (source !== config.launcherMode || el.hidden) return {};
    return isBallCaptured(el) ? { captured: true } : { anchorRect: box, handleSide: config.handleSide };
  }

  function activate() {
    lastInteraction = performance.now();
    onToggle({ source: config.launcherMode, captured: isBallCaptured(el) });
    lastInteraction = performance.now();
  }

  function clearDrag() {
    const pointerId = drag.pointerId;
    drag = null;
    el.classList.remove('is-dragging');
    try { if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId); } catch (_) {}
  }

  function moveDrag(ev) {
    const dx = ev.clientX - drag.startX;
    const dy = ev.clientY - drag.startY;
    if (!drag.position && Math.hypot(dx, dy) < 5) return;
    const viewport = getVisualViewport();
    const { edge, bounds } = getGeometry(viewport);
    const previousPosition = drag.position ?? snapPosition ?? (edge ? null : config.ballPosition);
    drag.pointerX = ev.clientX;
    drag.pointerY = ev.clientY;
    drag.position = {
      x: ratio(ev.clientX - drag.grabX - bounds.left, bounds.travelX, previousPosition?.x ?? Number(config.handleSide === 'right')),
      y: ratio(ev.clientY - drag.grabY - bounds.top, bounds.travelY, previousPosition?.y ?? config.handleY),
    };
    snapPosition = null;
    el.classList.add('is-dragging');
    syncPosition(viewport);
    onLayoutChange?.();
  }

  el.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.isPrimary === false || drag) return;
    suppressPointerClick = false;
    if (isBallCaptured(el)) return;
    pauseSnap();
    drag = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      pointerX: ev.clientX,
      pointerY: ev.clientY,
      grabX: ev.clientX - box.left,
      grabY: ev.clientY - box.top,
      position: null,
    };
    try { el.setPointerCapture(ev.pointerId); } catch (_) {}
  }, { signal });

  window.addEventListener('pointermove', ev => {
    if (drag?.pointerId !== ev.pointerId || isBallCaptured(el)) return;
    if (ev.cancelable) ev.preventDefault();
    moveDrag(ev);
  }, { signal, capture: true, passive: false });

  function finishDrag(ev) {
    if (drag?.pointerId !== ev.pointerId || isBallCaptured(el)) return;
    const released = ev.type === 'pointerup';
    if (released) moveDrag(ev);
    const position = drag.position;
    clearDrag();
    // A native click follows the same pointer gesture even if rendering takes longer than the debounce window.
    suppressPointerClick = true;
    lastInteraction = performance.now();
    if (!position) {
      if (snapPosition) animateSnap(snapPosition);
      if (released) activate();
      return;
    }

    const handleSide = position.x > 0.5 ? 'right' : 'left';
    const edge = config.launcherMode === 'edge';
    const snap = edge || config.ballSnap;
    const x = snap ? Number(handleSide === 'right') : position.x;
    const viewport = getVisualViewport();
    const handleY = edge ? (box.top - viewport.offsetTop + EDGE_HEIGHT / 2) / viewport.height : config.handleY;
    const ballPosition = edge ? config.ballPosition : { x, y: position.y };
    config = { ...config, handleSide, handleY, ballPosition };
    if (edge) el.dataset.edgeSide = handleSide;
    if (snap) {
      animateSnap(position);
    } else {
      syncPosition(viewport);
      onLayoutChange?.();
    }
    onMoved({ handleSide, handleY, ballPosition });
  }

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(event, finishDrag, { signal, capture: true });
  }

  el.addEventListener('click', ev => {
    if (ev.detail > 0 && suppressPointerClick) {
      suppressPointerClick = false;
      return;
    }
    if (performance.now() - lastInteraction < CLICK_DEDUPE_MS) return;
    activate();
  }, { signal });

  const observer = new MutationObserver(() => {
    const next = isBallCaptured(el);
    if (next === captured) return;
    captured = next;
    if (drag) clearDrag();
    pauseSnap();
    snapPosition = null;
    syncPosition();
    onLayoutChange?.();
  });
  observer.observe(document.body, { childList: true });
  observer.observe(el, { attributes: true, attributeFilter: ['data-edge-ball-id'] });

  syncPosition();

  return {
    el,
    getAnchor,
    setConfig(next) {
      pauseSnap();
      snapPosition = null;
      config = next;
      el.style.setProperty('--chrono-preferred-ball-size', `${config.ballSize}px`);
      el.classList.toggle('is-edge', config.launcherMode === 'edge');
      if (config.launcherMode === 'edge') el.dataset.edgeSide = config.handleSide;
      else delete el.dataset.edgeSide;
      syncVisibility();
      syncPosition();
    },
    setDrawerOpen(open) {
      drawerOpen = open;
      syncVisibility();
    },
    setMiniOpen(open, centered = false) {
      miniOpen = open;
      miniCentered = open && centered;
      syncVisibility();
    },
    syncViewport() {
      if (isBallCaptured(el)) return;
      syncPosition();
      if (drag) {
        drag.grabX = drag.pointerX - box.left;
        drag.grabY = drag.pointerY - box.top;
      }
    },
    destroy() {
      observer.disconnect();
      pauseSnap();
      el.remove();
      style.remove();
    },
  };
}
