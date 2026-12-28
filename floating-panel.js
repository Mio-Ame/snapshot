// Independent floating panel geometry, resize math, viewport clamping,
// and 3-way collapsed launcher mode helpers.
// Zero SillyTavern host or DOM-global dependencies — unit-testable in Node ESM.

export const PANEL_GEO_STORAGE_KEY = 'snapshot.floating-panel.geometry.v1';
export const DEFAULT_PANEL_WIDTH = 520;
export const COMPACT_DESKTOP_WIDTH = 480;
export const DESKTOP_WIDE_BREAKPOINT = 1024;
export const DEFAULT_PANEL_HEIGHT_RATIO = 0.78;
export const MIN_PANEL_WIDTH = 360;
export const MIN_PANEL_HEIGHT = 460;
export const MAX_VIEWPORT_RATIO = 0.9;
export const MOBILE_BREAKPOINT = 640;
export const TABLET_MIN_WIDTH = 768;
export const TABLET_MAX_WIDTH = 1023;
export const LAUNCHER_MODES = Object.freeze(['edge', 'ball', 'hidden']);
export const BALL_MIN_SIZE = 36;
export const BALL_MAX_SIZE = 64;
export const BALL_DEFAULT_SIZE = 48;
export const LAUNCHER_MARGIN = 10;

export function normalizeBallSize(raw) {
  const size = Number(raw ?? BALL_DEFAULT_SIZE);
  return Number.isFinite(size) ? Math.round(Math.max(BALL_MIN_SIZE, Math.min(BALL_MAX_SIZE, size))) : BALL_DEFAULT_SIZE;
}

export function normalizeBallPosition(raw) {
  if (!raw || !Number.isFinite(raw.x) || !Number.isFinite(raw.y)) return null;
  return { x: Math.min(1, Math.max(0, raw.x)), y: Math.min(1, Math.max(0, raw.y)) };
}

export function getVisualViewport() {
  const viewport = window.visualViewport;
  const isTouch = Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches
    || (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints) > 0)
  );
  return {
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
    offsetLeft: viewport?.offsetLeft ?? 0,
    offsetTop: viewport?.offsetTop ?? 0,
    isTouch,
  };
}

export function normalizeLauncherMode(raw, legacyShowHandle = true) {
  if (raw === 'edge' || raw === 'ball' || raw === 'hidden') return raw;
  return legacyShowHandle === false ? 'hidden' : 'ball';
}

export function isMobileViewport(viewport) {
  const w = Number(viewport?.width || 0);
  return w > 0 && w < MOBILE_BREAKPOINT;
}

function getViewportBounds(viewport) {
  const vw = Math.max(320, Math.round(Number(viewport?.width) || 1280));
  const vh = Math.max(360, Math.round(Number(viewport?.height) || 800));
  const offsetTop = Math.max(0, Math.round(Number(viewport?.offsetTop) || 0));
  const maxW = Math.max(MIN_PANEL_WIDTH, Math.floor(vw * MAX_VIEWPORT_RATIO));
  const maxH = Math.max(MIN_PANEL_HEIGHT, Math.floor(vh * MAX_VIEWPORT_RATIO));
  return { vw, vh, offsetTop, maxW, maxH };
}

export function isTabletViewport(viewport) {
  if (!viewport?.isTouch) return false;
  const w = Number(viewport?.width || 0);
  const h = Number(viewport?.height || 0);
  return w >= TABLET_MIN_WIDTH && w <= 1366 && h >= 500;
}

export function computeTabletPanelRect(viewport) {
  const vw = Math.max(320, Math.round(Number(viewport?.width) || 820));
  const vh = Math.max(360, Math.round(Number(viewport?.height) || 1080));
  const isLandscape = vw >= vh;
  const width = isLandscape
    ? Math.min(720, Math.round(vw * 0.80))
    : Math.min(580, Math.round(vw * 0.88));
  const height = isLandscape
    ? Math.min(760, Math.round(vh * 0.82))
    : Math.min(780, Math.round(vh * 0.78));
  return { width, height };
}

export function computeDefaultPanelRect(viewport, side = 'left') {
  if (isMobileViewport(viewport)) return computeMobilePanelRect(viewport);
  const { vw, vh, offsetTop, maxW, maxH } = getViewportBounds(viewport);
  const isWideDesktop = vw >= DESKTOP_WIDE_BREAKPOINT;
  const tabletSize = isTabletViewport(viewport) ? computeTabletPanelRect(viewport) : null;
  const targetW = tabletSize ? tabletSize.width : (isWideDesktop ? DEFAULT_PANEL_WIDTH : COMPACT_DESKTOP_WIDTH);
  const targetH = tabletSize ? tabletSize.height : (isWideDesktop ? Math.round(vh * DEFAULT_PANEL_HEIGHT_RATIO) : vh - 28);
  const width = Math.min(maxW, Math.max(MIN_PANEL_WIDTH, targetW));
  const height = Math.min(maxH, Math.max(MIN_PANEL_HEIGHT, targetH));
  const x = side === 'right' ? Math.max(14, vw - width - 14) : 14;
  const y = offsetTop + 14;
  return clampPanelRect({ x, y, width, height }, viewport);
}

export function clampPanelRect(rect, viewport) {
  if (isMobileViewport(viewport)) return computeMobilePanelRect(viewport, rect);
  const { vw, vh, offsetTop, maxW, maxH } = getViewportBounds(viewport);
  const rawW = Number(rect?.width);
  const rawH = Number(rect?.height);
  const width = Math.round(Math.min(maxW, Math.max(MIN_PANEL_WIDTH, Number.isFinite(rawW) ? rawW : DEFAULT_PANEL_WIDTH)));
  const height = Math.round(Math.min(maxH, Math.max(MIN_PANEL_HEIGHT, Number.isFinite(rawH) ? rawH : vh - 28)));

  const minHeaderVisible = Math.min(120, width);
  const minX = Math.min(8, minHeaderVisible - width);
  const maxX = Math.max(8, vw - minHeaderVisible);
  const minY = offsetTop + 8;
  const maxY = Math.max(minY, offsetTop + vh - 56);

  const rawX = Number(rect?.x);
  const rawY = Number(rect?.y);
  const x = Math.round(Math.min(maxX, Math.max(minX, Number.isFinite(rawX) ? rawX : 14)));
  const y = Math.round(Math.min(maxY, Math.max(minY, Number.isFinite(rawY) ? rawY : minY)));

  return { x, y, width, height };
}

export function computeResizedPanelRect(startRect, edge, dx, dy, viewport) {
  const ddx = Number(dx) || 0;
  const ddy = Number(dy) || 0;
  if (isMobileViewport(viewport)) {
    let nextX = Number(startRect?.x) || 0;
    let nextY = Number(startRect?.y) || 0;
    let nextW = Number(startRect?.width) || 320;
    let nextH = Number(startRect?.height) || 400;
    if (edge === 'right' || edge === 'bottom-right') {
      nextW += ddx;
    }
    if (edge === 'left' || edge === 'bottom-left') {
      const rightEdge = nextX + nextW;
      const minMobileW = Math.min(260, Math.max(1, viewport.width - 16));
      const maxMobileW = Math.max(1, viewport.width - 16);
      nextW = Math.max(minMobileW, Math.min(maxMobileW, nextW - ddx));
      nextX = rightEdge - nextW;
    }
    if (edge === 'bottom' || edge === 'bottom-left' || edge === 'bottom-right') {
      nextH += ddy;
    }
    return computeMobilePanelRect(viewport, { x: nextX, y: nextY, width: nextW, height: nextH });
  }
  const { maxW, maxH } = getViewportBounds(viewport);
  const base = {
    x: Number(startRect?.x) || 0,
    y: Number(startRect?.y) || 0,
    width: Number(startRect?.width) || DEFAULT_PANEL_WIDTH,
    height: Number(startRect?.height) || MIN_PANEL_HEIGHT,
  };
  let { x, y, width, height } = base;

  if (edge === 'right' || edge === 'bottom-right') {
    width = Math.min(maxW, Math.max(MIN_PANEL_WIDTH, base.width + ddx));
  }
  if (edge === 'left' || edge === 'bottom-left') {
    const rightEdge = base.x + base.width;
    width = Math.min(maxW, Math.max(MIN_PANEL_WIDTH, base.width - ddx));
    x = rightEdge - width;
  }
  if (edge === 'bottom' || edge === 'bottom-left' || edge === 'bottom-right') {
    height = Math.min(maxH, Math.max(MIN_PANEL_HEIGHT, base.height + ddy));
  }

  return clampPanelRect({ x, y, width, height }, viewport);
}

export function computeMobilePanelRect(viewport, rect = null, half = false) {
  const maxW = Math.max(1, viewport.width - 16);
  const maxH = Math.max(1, viewport.height - 16);
  const top = (viewport.offsetTop || 0) + 8;
  const clamp = (value, min, max) => Math.round(Math.max(min, Math.min(max, value)));
  const width = clamp(rect?.width ?? maxW, Math.min(260, maxW), maxW);
  const height = clamp(rect?.height ?? (half ? maxH * 0.54 : maxH), Math.min(260, maxH), maxH);
  const hasExplicitPos = rect && Number.isFinite(Number(rect.x)) && Number.isFinite(Number(rect.y));
  if (!hasExplicitPos) {
    return {
      x: Math.round((viewport.width - width) / 2),
      y: Math.round(half ? top + maxH - height : top),
      width,
      height,
    };
  }
  const minY = top;
  const maxY = Math.max(minY, (viewport.offsetTop || 0) + viewport.height - 56);
  const minVisibleX = Math.min(110, Math.round(width * 0.45));
  const minX = Math.min(8, minVisibleX - width);
  const maxX = Math.max(8, viewport.width - minVisibleX);
  return {
    x: clamp(Number(rect.x), minX, maxX),
    y: clamp(Number(rect.y), minY, maxY),
    width,
    height,
  };
}

export function loadPanelGeometry(storage = (typeof localStorage !== 'undefined' ? localStorage : null), mobile = false) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(mobile ? `${PANEL_GEO_STORAGE_KEY}.mobile` : PANEL_GEO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { x, y, width, height } = parsed;
    if (![x, y, width, height].every(n => Number.isFinite(Number(n)))) return null;
    return {
      x: Math.round(Number(x)),
      y: Math.round(Number(y)),
      width: Math.round(Number(width)),
      height: Math.round(Number(height)),
    };
  } catch (_) {
    return null;
  }
}

export function savePanelGeometry(rect, storage = (typeof localStorage !== 'undefined' ? localStorage : null), mobile = false) {
  if (!storage || typeof storage.setItem !== 'function' || !rect) return false;
  try {
    storage.setItem(mobile ? `${PANEL_GEO_STORAGE_KEY}.mobile` : PANEL_GEO_STORAGE_KEY, JSON.stringify({
      x: Math.round(Number(rect.x) || 0),
      y: Math.round(Number(rect.y) || 0),
      width: Math.round(Number(rect.width) || DEFAULT_PANEL_WIDTH),
      height: Math.round(Number(rect.height) || MIN_PANEL_HEIGHT),
    }));
    return true;
  } catch (_) {
    return false;
  }
}

export function clearPanelGeometry(storage = (typeof localStorage !== 'undefined' ? localStorage : null), mobile = false) {
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try {
    storage.removeItem(mobile ? `${PANEL_GEO_STORAGE_KEY}.mobile` : PANEL_GEO_STORAGE_KEY);
    return true;
  } catch (_) {
    return false;
  }
}
