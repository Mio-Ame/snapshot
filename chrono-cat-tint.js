// Offscreen Canvas targeted pixel tinting for assets/chrono-cat.png.
// Recolors only cool-mist blue hourglass pixels to a soft Morandi pastel derived
// from the active theme accent, leaving cat body, blush, sand, and dark strokes intact.

export const CHRONO_CAT_URL = new URL('./assets/chrono-cat.png', import.meta.url).href;

const MAX_CACHE_ENTRIES = 8;
const tintedSrcCache = new Map();
const pendingTintJobs = new Map();
let baseImagePromise = null;

export function normalizeTintHex(raw, fallback = '#4e6e81') {
  const s = String(raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  }
  return fallback;
}

export function mixHexWithWhite(hex, whiteRatio = 0.40) {
  const clean = normalizeTintHex(hex);
  const w = Math.max(0, Math.min(1, Number(whiteRatio)));
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return {
    r: Math.round(r * (1 - w) + 255 * w),
    g: Math.round(g * (1 - w) + 255 * w),
    b: Math.round(b * (1 - w) + 255 * w),
  };
}

function rgbToHsl01(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hueToRgb(p, q, t) {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hsl01ToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

export function isHourglassBluePixel(r, g, b, a) {
  return a > 20 && (b - r) > 10 && b >= g;
}

export function recolorHourglassPixel(r, g, b, targetHsl) {
  const [, os, ol] = rgbToHsl01(r, g, b);
  const [th, ts] = targetHsl;
  const chromaWeight = Math.min(1, (b - r) / 30);
  const ns = Math.min(0.65, ts * chromaWeight + os * (1 - chromaWeight) * 0.2);
  return hsl01ToRgb(th, ns, ol);
}

export function getCachedTintedChronoCatSrc(accentHex) {
  const key = normalizeTintHex(accentHex);
  return tintedSrcCache.get(key) || CHRONO_CAT_URL;
}

function rememberCache(key, dataUrl) {
  if (tintedSrcCache.has(key)) tintedSrcCache.delete(key);
  tintedSrcCache.set(key, dataUrl);
  if (tintedSrcCache.size > MAX_CACHE_ENTRIES) {
    const oldest = tintedSrcCache.keys().next().value;
    if (oldest !== undefined) tintedSrcCache.delete(oldest);
  }
}

function loadBaseCatImage() {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (!baseImagePromise) {
    baseImagePromise = new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        baseImagePromise = null;
        resolve(null);
      };
      img.src = CHRONO_CAT_URL;
    });
  }
  return baseImagePromise;
}

export async function getTintedChronoCatSrc(accentHex, whiteRatio = 0.40) {
  const key = normalizeTintHex(accentHex);
  const cached = tintedSrcCache.get(key);
  if (cached) return cached;
  if (pendingTintJobs.has(key)) return pendingTintJobs.get(key);

  const job = (async () => {
    let canvas = null;
    try {
      const img = await loadBaseCatImage();
      if (!img || !img.naturalWidth || !img.naturalHeight) return CHRONO_CAT_URL;

      canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return CHRONO_CAT_URL;

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const mixed = mixHexWithWhite(key, whiteRatio);
      const targetHsl = rgbToHsl01(mixed.r, mixed.g, mixed.b);

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (!isHourglassBluePixel(r, g, b, a)) continue;
        const [nr, ng, nb] = recolorHourglassPixel(r, g, b, targetHsl);
        data[i] = nr;
        data[i + 1] = ng;
        data[i + 2] = nb;
      }

      ctx.putImageData(imageData, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        rememberCache(key, dataUrl);
        return dataUrl;
      }
      return CHRONO_CAT_URL;
    } catch (_) {
      // Graceful fallback on tainted canvas / CORS / restricted environments
      return CHRONO_CAT_URL;
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      pendingTintJobs.delete(key);
    }
  })();

  pendingTintJobs.set(key, job);
  return job;
}

export function applyTintedCatToElements(rootEl, accentHex) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
  const key = normalizeTintHex(accentHex);
  const imgs = rootEl.querySelectorAll('img.snap-header-cat');
  if (!imgs.length) return;

  const syncCached = tintedSrcCache.get(key);
  imgs.forEach(img => {
    img.dataset.catAccent = key;
    if (syncCached && img.src !== syncCached) img.src = syncCached;
  });
  if (syncCached) return;

  void getTintedChronoCatSrc(key).then(src => {
    const liveImgs = rootEl.querySelectorAll('img.snap-header-cat');
    liveImgs.forEach(img => {
      if (img.dataset.catAccent === key && img.src !== src) {
        img.src = src;
      }
    });
  });
}
