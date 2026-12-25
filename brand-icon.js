// Brand icon registry, dual-tone dry crayon pixel tinting, custom icon IDB storage (st_chrono_db),
// and unified header + floating orb (FAB) synchronization for 时匣 · Curio.

import {
  CHRONO_CAT_URL,
  getCachedTintedChronoCatSrc,
  getTintedChronoCatSrc,
  normalizeTintHex,
} from './chrono-cat-tint.js';
import { idbDeleteValue, idbGetValue, idbPutValue } from './chrono-db.js';

export const CRAYON_CAT_URL = new URL('./assets/curio-crayon-cat.png', import.meta.url).href;
export const DEFAULT_BRAND_ICON_ID = 'chrono-cat';
export const BRAND_ICON_IDB_STORE = 'avatars';
export const BRAND_ICON_IDB_KEY = 'brandIcon';

const MAX_BRAND_CACHE_ENTRIES = 32;
const CUSTOM_ICON_SIZE = 256;

export const BRAND_ICONS = Object.freeze([
  Object.freeze({
    id: 'chrono-cat',
    label: '沙漏猫',
    url: CHRONO_CAT_URL,
    tintMode: 'pastel-hourglass',
  }),
  Object.freeze({
    id: 'crayon-c-cat',
    label: '蜡笔 C 猫',
    url: CRAYON_CAT_URL,
    tintMode: 'duotone-crayon',
  }),
  Object.freeze({
    id: 'text-only',
    label: '仅文字',
    url: '',
    tintMode: 'none',
  }),
  Object.freeze({
    id: 'custom',
    label: '自定义',
    url: '',
    tintMode: 'none',
  }),
]);

export const BRAND_ICON_IDS = Object.freeze(BRAND_ICONS.map(item => item.id));

const DEFAULT_FAB_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8.5 8.5h7L12 12.2 8.5 8.5z"/><path d="M8.5 15.5h7L12 12.2 8.5 15.5z"/></svg>';

const crayonCache = new Map();
const pendingCrayonJobs = new Map();
let crayonImagePromise = null;

let customIconObjectUrl = '';
let customIconVersion = 0;

export function normalizeBrandIconId(rawId) {
  const id = String(rawId || '').trim();
  return BRAND_ICON_IDS.includes(id) ? id : DEFAULT_BRAND_ICON_ID;
}

export function getBrandIconEntry(id) {
  const clean = normalizeBrandIconId(id);
  return BRAND_ICONS.find(item => item.id === clean) || BRAND_ICONS[0];
}

export function getCustomBrandIconUrl() {
  return customIconObjectUrl;
}

export function getCustomBrandIconVersion() {
  return customIconVersion;
}

export function hasCustomBrandIcon() {
  return !!customIconObjectUrl;
}

export function setCustomBrandIconBlobInMemory(blob) {
  if (customIconObjectUrl) {
    try { URL.revokeObjectURL(customIconObjectUrl); } catch (_) {}
    customIconObjectUrl = '';
  }
  if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    customIconObjectUrl = URL.createObjectURL(blob);
  }
  customIconVersion += 1;
  return customIconObjectUrl;
}

export async function loadCustomBrandIconFromIdb() {
  try {
    const blob = await idbGetValue(BRAND_ICON_IDB_STORE, BRAND_ICON_IDB_KEY);
    if (blob && (typeof Blob === 'undefined' || blob instanceof Blob)) {
      return setCustomBrandIconBlobInMemory(blob);
    }
    return setCustomBrandIconBlobInMemory(null);
  } catch (_) {
    return '';
  }
}

export async function prepareCustomBrandIconBlob(file) {
  if (!file) throw new Error('未选择图片文件');
  const mime = String(file.type || '').toLowerCase();
  if (mime && !/^image\/(png|webp|jpeg|jpg)$/.test(mime)) {
    throw new Error('请上传 PNG、WebP 或 JPG 格式图片');
  }
  let bitmap = null;
  let imgEl = null;
  let tmpUrl = '';
  let srcW = 0;
  let srcH = 0;
  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      srcW = bitmap.width;
      srcH = bitmap.height;
    } else {
      tmpUrl = URL.createObjectURL(file);
      imgEl = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('无法解码图片文件'));
        im.src = tmpUrl;
      });
      srcW = imgEl.naturalWidth || imgEl.width;
      srcH = imgEl.naturalHeight || imgEl.height;
    }
    if (!srcW || !srcH) throw new Error('图片尺寸无效');

    const side = Math.min(srcW, srcH);
    const sx = Math.floor((srcW - side) / 2);
    const sy = Math.floor((srcH - side) / 2);
    const drawable = bitmap || imgEl;

    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(CUSTOM_ICON_SIZE, CUSTOM_ICON_SIZE);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, CUSTOM_ICON_SIZE, CUSTOM_ICON_SIZE);
      ctx.drawImage(drawable, sx, sy, side, side, 0, 0, CUSTOM_ICON_SIZE, CUSTOM_ICON_SIZE);
      try {
        return await canvas.convertToBlob({ type: 'image/png' });
      } catch (_) {
        return await canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = CUSTOM_ICON_SIZE;
    canvas.height = CUSTOM_ICON_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CUSTOM_ICON_SIZE, CUSTOM_ICON_SIZE);
    ctx.drawImage(drawable, sx, sy, side, side, 0, 0, CUSTOM_ICON_SIZE, CUSTOM_ICON_SIZE);
    const pngBlob = await new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
    if (pngBlob) return pngBlob;
    const webpBlob = await new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/webp', 0.92));
    return webpBlob || file;
  } finally {
    try { bitmap?.close?.(); } catch (_) {}
    if (tmpUrl) try { URL.revokeObjectURL(tmpUrl); } catch (_) {}
  }
}

export async function saveCustomBrandIconFile(file) {
  const blob = await prepareCustomBrandIconBlob(file);
  const ok = await idbPutValue(BRAND_ICON_IDB_STORE, BRAND_ICON_IDB_KEY, blob);
  if (!ok) throw new Error('保存自定义图标失败，请检查浏览器存储权限');
  return setCustomBrandIconBlobInMemory(blob);
}

export async function removeCustomBrandIcon() {
  setCustomBrandIconBlobInMemory(null);
  await idbDeleteValue(BRAND_ICON_IDB_STORE, BRAND_ICON_IDB_KEY);
}

// =========================
// Dual-Tone Dry Crayon Tinting (curio-crayon-cat.png)
// =========================

function hexToRgbTuple(hex) {
  const clean = normalizeTintHex(hex);
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

export function adjustCrayonTargetForDarkMode(rgb, isDark = false) {
  if (!isDark) return { r: rgb.r, g: rgb.g, b: rgb.b };
  const lum = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  if (lum >= 145) return { r: rgb.r, g: rgb.g, b: rgb.b };
  const lift = Math.min(0.52, (155 - lum) / 220);
  return {
    r: Math.round(rgb.r * (1 - lift) + 255 * lift),
    g: Math.round(rgb.g * (1 - lift) + 255 * lift),
    b: Math.round(rgb.b * (1 - lift) + 255 * lift),
  };
}

export function computeCrayonBlueStrength(r, g, b, a = 255) {
  if (a <= 0) return 0;
  const diff = b - r;
  if (diff <= 8) return 0;
  return Math.max(0, Math.min(1, diff / 180));
}

export function recolorCrayonPixel(r, g, b, a, targetRgb) {
  const t = computeCrayonBlueStrength(r, g, b, a);
  if (t <= 0) return [r, g, b];
  return [
    Math.round(255 * (1 - t) + targetRgb.r * t),
    Math.round(255 * (1 - t) + targetRgb.g * t),
    Math.round(255 * (1 - t) + targetRgb.b * t),
  ];
}

export function buildBrandTintCacheKey(iconId, accentHex, { isDark = false } = {}) {
  const id = normalizeBrandIconId(iconId);
  const hex = normalizeTintHex(accentHex);
  return isDark ? `${id}:${hex}:dark` : `${id}:${hex}`;
}

function rememberCrayonCache(key, dataUrl) {
  if (crayonCache.has(key)) crayonCache.delete(key);
  crayonCache.set(key, dataUrl);
  while (crayonCache.size > MAX_BRAND_CACHE_ENTRIES) {
    const oldest = crayonCache.keys().next().value;
    if (oldest !== undefined) crayonCache.delete(oldest);
    else break;
  }
}

function loadBaseCrayonImage() {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (!crayonImagePromise) {
    crayonImagePromise = new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        crayonImagePromise = null;
        resolve(null);
      };
      img.src = CRAYON_CAT_URL;
    });
  }
  return crayonImagePromise;
}

export async function getTintedCrayonCatSrc(accentHex, { isDark = false } = {}) {
  const key = buildBrandTintCacheKey('crayon-c-cat', accentHex, { isDark });
  const cached = crayonCache.get(key);
  if (cached) return cached;
  if (pendingCrayonJobs.has(key)) return pendingCrayonJobs.get(key);

  const job = (async () => {
    try {
      const img = await loadBaseCrayonImage();
      if (!img || !img.naturalWidth || !img.naturalHeight) return CRAYON_CAT_URL;

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return CRAYON_CAT_URL;

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const baseRgb = hexToRgbTuple(accentHex);
      const targetRgb = adjustCrayonTargetForDarkMode(baseRgb, isDark);

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a <= 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (b - r <= 8) continue;
        const [nr, ng, nb] = recolorCrayonPixel(r, g, b, a, targetRgb);
        data[i] = nr;
        data[i + 1] = ng;
        data[i + 2] = nb;
      }

      ctx.putImageData(imageData, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        rememberCrayonCache(key, dataUrl);
        return dataUrl;
      }
      return CRAYON_CAT_URL;
    } catch (_) {
      return CRAYON_CAT_URL;
    } finally {
      pendingCrayonJobs.delete(key);
    }
  })();

  pendingCrayonJobs.set(key, job);
  return job;
}

export function resolveEffectiveBrandIconId(rawId) {
  const id = normalizeBrandIconId(rawId);
  if (id === 'custom' && !customIconObjectUrl) return DEFAULT_BRAND_ICON_ID;
  return id;
}

export function getCachedBrandIconSrc(rawId, accentHex, { isDark = false } = {}) {
  const id = resolveEffectiveBrandIconId(rawId);
  if (id === 'text-only') return '';
  if (id === 'custom') return customIconObjectUrl || getCachedTintedChronoCatSrc(accentHex);
  if (id === 'crayon-c-cat') {
    const key = buildBrandTintCacheKey('crayon-c-cat', accentHex, { isDark });
    return crayonCache.get(key) || CRAYON_CAT_URL;
  }
  if (id === 'chrono-cat') return getCachedTintedChronoCatSrc(accentHex);
  const entry = getBrandIconEntry(id);
  return entry?.url || CHRONO_CAT_URL;
}

export async function resolveBrandIconSrc(rawId, accentHex, { isDark = false } = {}) {
  const id = resolveEffectiveBrandIconId(rawId);
  if (id === 'text-only') return '';
  if (id === 'custom') return customIconObjectUrl || getTintedChronoCatSrc(accentHex);
  if (id === 'crayon-c-cat') return getTintedCrayonCatSrc(accentHex, { isDark });
  if (id === 'chrono-cat') return getTintedChronoCatSrc(accentHex);
  const entry = getBrandIconEntry(id);
  return entry?.url || CHRONO_CAT_URL;
}

function isExactCachedSrc(rawId, accentHex, { isDark = false } = {}) {
  const id = resolveEffectiveBrandIconId(rawId);
  if (id === 'text-only' || id === 'custom') return true;
  if (id === 'crayon-c-cat') {
    return crayonCache.has(buildBrandTintCacheKey('crayon-c-cat', accentHex, { isDark }));
  }
  if (id === 'chrono-cat') {
    const cached = getCachedTintedChronoCatSrc(accentHex);
    return !!cached && cached !== CHRONO_CAT_URL;
  }
  return true;
}

function syncElementSrc(img, src, cacheKey, iconId) {
  if (!img) return;
  img.dataset.brandKey = cacheKey;
  img.dataset.brandIconId = iconId;
  img.dataset.catAccent = cacheKey;
  if (src && img.src !== src) img.src = src;
}

/**
 * Synchronize header brand icon, floating ball (FAB) icon, and appearance preview thumbnails.
 * @param {Element|DocumentFragment|ShadowRoot|Array} roots
 * @param {object} skinOrSettings - accepts skin object (with brandIconId) and optional showHeaderCat
 * @param {string} accentHex
 */
export function applyBrandIconToUi(roots, skinOrSettings, accentHex) {
  const list = (Array.isArray(roots) ? roots : [roots]).filter(
    r => r && typeof r.querySelectorAll === 'function',
  );
  if (!list.length) return;

  const rawId = skinOrSettings?.brandIconId ?? skinOrSettings?.skin?.brandIconId ?? DEFAULT_BRAND_ICON_ID;
  const showHeaderIcon = skinOrSettings?.showHeaderCat !== false && normalizeBrandIconId(rawId) !== 'text-only';
  const effectiveId = resolveEffectiveBrandIconId(rawId);
  const cleanHex = normalizeTintHex(accentHex);

  const asyncTargets = [];

  for (const rootEl of list) {
    const isDark = !!(rootEl.classList?.contains?.('is-dark') || rootEl.closest?.('.snap-root.is-dark'));
    const headerCacheKey = `${effectiveId}:${cleanHex}${isDark ? ':dark' : ''}:v${customIconVersion}`;
    const headerSrc = showHeaderIcon ? getCachedBrandIconSrc(effectiveId, cleanHex, { isDark }) : '';

    // 1. Header brand icons (full drawer + quick switcher)
    const headerImgs = rootEl.querySelectorAll('img.snap-header-cat');
    headerImgs.forEach(img => {
      if (!showHeaderIcon || !headerSrc) {
        img.hidden = true;
        img.style.display = 'none';
      } else {
        img.hidden = false;
        img.style.display = '';
        syncElementSrc(img, headerSrc, headerCacheKey, effectiveId);
      }
    });
    if (showHeaderIcon && headerImgs.length && !isExactCachedSrc(effectiveId, cleanHex, { isDark })) {
      asyncTargets.push({ rootEl, selector: 'img.snap-header-cat', iconId: effectiveId, isDark, cacheKey: headerCacheKey });
    }

    // 2. Floating glass ball (FAB)
    const ears = rootEl.querySelectorAll('#snap-ear.is-mode-ball');
    ears.forEach(ear => {
      const fabSrc = effectiveId === 'text-only' ? '' : getCachedBrandIconSrc(effectiveId, cleanHex, { isDark });
      if (!fabSrc) {
        if (ear.dataset.fabIconType !== 'svg') {
          ear.innerHTML = DEFAULT_FAB_SVG;
          ear.dataset.fabIconType = 'svg';
        }
        ear.dataset.brandIconId = 'text-only';
        ear.classList.remove('has-brand-img');
      } else {
        let img = ear.querySelector('img.snap-ear-brand-img');
        if (!img) {
          ear.innerHTML = '<img class="snap-ear-brand-img" alt="" aria-hidden="true" draggable="false" />';
          img = ear.querySelector('img.snap-ear-brand-img');
        }
        ear.dataset.fabIconType = 'img';
        ear.dataset.brandIconId = effectiveId;
        ear.classList.add('has-brand-img');
        syncElementSrc(img, fabSrc, headerCacheKey, effectiveId);
        if (!isExactCachedSrc(effectiveId, cleanHex, { isDark })) {
          asyncTargets.push({ rootEl, selector: '#snap-ear.is-mode-ball img.snap-ear-brand-img', iconId: effectiveId, isDark, cacheKey: headerCacheKey });
        }
      }
    });

    // 3. Appearance preview thumbnails
    const previews = rootEl.querySelectorAll('img[data-brand-preview]');
    previews.forEach(img => {
      const pId = normalizeBrandIconId(img.dataset.brandPreview);
      if (pId === 'text-only') return;
      if (pId === 'custom') {
        if (customIconObjectUrl) {
          img.hidden = false;
          syncElementSrc(img, customIconObjectUrl, `custom:v${customIconVersion}`, 'custom');
        } else {
          img.hidden = true;
        }
        return;
      }
      const pKey = `${pId}:${cleanHex}${isDark ? ':dark' : ''}`;
      const pSrc = getCachedBrandIconSrc(pId, cleanHex, { isDark });
      syncElementSrc(img, pSrc, pKey, pId);
      if (!isExactCachedSrc(pId, cleanHex, { isDark })) {
        asyncTargets.push({ rootEl, selector: `img[data-brand-preview="${pId}"]`, iconId: pId, isDark, cacheKey: pKey });
      }
    });
  }

  // Deduplicate and execute async pixel tinting jobs
  const seenJobs = new Set();
  for (const target of asyncTargets) {
    const jobKey = `${target.iconId}:${cleanHex}:${target.isDark ? 1 : 0}:${target.cacheKey}`;
    if (seenJobs.has(jobKey)) continue;
    seenJobs.add(jobKey);
    void resolveBrandIconSrc(target.iconId, cleanHex, { isDark: target.isDark }).then(src => {
      if (!src) return;
      for (const rootEl of list) {
        rootEl.querySelectorAll(target.selector).forEach(img => {
          if (img.dataset.brandKey === target.cacheKey && img.src !== src) {
            img.src = src;
          }
        });
      }
    });
  }
}
