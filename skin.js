// Liquid glass theme engine, DIY skin state, IndexedDB background image store,
// and Shadow DOM-scoped custom CSS profile library for 快照管家.
// Zero SillyTavern host imports — pure helpers are directly unit-testable in Node ESM.

import { uid, toOpaqueColor, inferThemeFromTextColor } from './core.js';

export const SKIN_PRESETS = Object.freeze([
  Object.freeze({
    id: 'liquid',
    label: '液态玻璃',
    desc: '通透柔白 · 细高光内描边',
    panelColor: '#ffffff',
    inkColor: '#172030',
    accentColor: '#2f6fed',
    opacity: 46,
    blur: 28,
    backdropOpacity: 36,
    isDark: false,
  }),
  Object.freeze({
    id: 'frost',
    label: '轻雾冰晶',
    desc: '冰蓝薄雾 · 高饱和磨砂',
    panelColor: '#ffffff',
    inkColor: '#13273b',
    accentColor: '#0284c7',
    opacity: 46,
    blur: 28,
    backdropOpacity: 26,
    isDark: false,
  }),
  Object.freeze({
    id: 'obsidian',
    label: '暗夜琉璃',
    desc: '深邃琉璃 · 夜间低眩光',
    panelColor: '#131824',
    inkColor: '#edf2fa',
    accentColor: '#7ca2ff',
    opacity: 68,
    blur: 30,
    backdropOpacity: 52,
    isDark: true,
  }),
  Object.freeze({
    id: 'host',
    label: '跟随酒馆',
    desc: '实时采样酒馆主题色',
    panelColor: '',
    inkColor: '',
    accentColor: '',
    opacity: 46,
    blur: 28,
    backdropOpacity: 40,
    isDark: null,
  }),
]);

export const SKIN_PRESET_IDS = Object.freeze(SKIN_PRESETS.map(p => p.id));

const MAX_CSS_PROFILES = 30;
const MAX_CSS_LENGTH = 65536;
const IDB_NAME = 'snapshot_ext_media_v1';
const IDB_STORE = 'kv';
const IDB_BG_KEY = 'drawer_bg';

export const CUSTOM_CSS_TEMPLATE = `/* 快照管家 自定义 CSS 模板（仅作用于 Shadow DOM 内部）
 * 紧急关闭快捷键：Alt + Shift + R
 *
 * 可用变量：
 *   --snap-glass        抽屉毛玻璃底色（含透明度）
 *   --snap-solid        不透明面板主色（下拉/兜底）
 *   --snap-ink          主文本色
 *   --snap-muted        次要文本色
 *   --snap-card         分层卡片底色
 *   --snap-card-strong  高亮/选中卡片底色
 *   --snap-line         细描边颜色
 *   --snap-specular     内高光描边颜色
 *   --snap-accent       强调色
 *   --snap-accent-soft  强调色浅底
 *   --snap-blur         背景模糊度（px）
 *
 * 常用选择器：
 *   .snap-drawer        主抽屉容器
 *   .snap-ear           贴边小耳朵把手
 *   .snap-card          快照/列表卡片
 *   .snap-btn           按钮
 *   .snap-tab           顶部主 Tab
 *   .snap-subpage       二级推拉子页
 */

/* 示例：更柔和的圆角与强调色把手 */
/*
.snap-drawer {
  border-radius: 0 22px 22px 0;
}
.snap-card {
  border-radius: 15px;
}
.snap-ear {
  border-color: var(--snap-accent);
}
*/
`;

export function getSkinPreset(id) {
  return SKIN_PRESETS.find(p => p.id === id) || SKIN_PRESETS[0];
}

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeHexColor(val, fallback) {
  const s = String(val || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const r = s[1], g = s[2], b = s[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function hexToRgb(hex, fallback = { r: 244, g: 247, b: 252 }) {
  const clean = normalizeHexColor(hex, '');
  if (!clean) return fallback;
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

export function isDarkHex(hex) {
  const { r, g, b } = hexToRgb(hex, { r: 244, g: 247, b: 252 });
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.52;
}

function sanitizeCssProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().slice(0, 40) || '未命名方案';
  const css = typeof raw.css === 'string' ? raw.css.slice(0, MAX_CSS_LENGTH) : '';
  return {
    id: String(raw.id || uid('css')).slice(0, 64),
    name,
    css,
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function createDefaultSkinSettings() {
  const def = SKIN_PRESETS[0];
  return {
    preset: def.id,
    panelColor: def.panelColor,
    inkColor: def.inkColor,
    accentColor: def.accentColor,
    opacity: def.opacity,
    blur: def.blur,
    backdropOpacity: def.backdropOpacity,
    hasBgImage: false,
    bgDim: 24,
    customCssEnabled: true,
    activeCssProfileId: '',
    cssProfiles: [],
  };
}

export function sanitizeSkinSettings(raw) {
  const base = createDefaultSkinSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const presetId = SKIN_PRESET_IDS.includes(raw.preset) ? raw.preset : 'liquid';
  const preset = getSkinPreset(presetId);
  const lightDefaultCandidates = {
    liquid: [
      { panelColor: '#f4f7fc', opacity: 72, blur: 32 },
      { panelColor: '#ffffff', opacity: 62, blur: 26 },
    ],
    frost: [
      { panelColor: '#eaf3fb', opacity: 60, blur: 36 },
      { panelColor: '#ffffff', opacity: 62, blur: 26 },
    ],
    host: [
      { panelColor: '', opacity: 76, blur: 28 },
      { panelColor: '', opacity: 62, blur: 26 },
    ],
  }[presetId] || [];
  const darkDefaultCandidate = presetId === 'obsidian'
    ? { panelColor: '#131824', opacity: 78, blur: 32 }
    : null;
  const matchesPresetDefault = candidate => {
    const panelMatches = candidate.panelColor
      ? (!raw.panelColor || normalizeHexColor(raw.panelColor, '') === candidate.panelColor)
      : String(raw.panelColor || '').trim() === '';
    return panelMatches && Number(raw.opacity) === candidate.opacity && Number(raw.blur) === candidate.blur;
  };
  const migrateLegacyLightDefaults = !preset.isDark && lightDefaultCandidates.some(matchesPresetDefault);
  const migrateLegacyDarkDefaults = !!preset.isDark && !!darkDefaultCandidate && matchesPresetDefault(darkDefaultCandidate);
  const migrateLegacyDefaults = migrateLegacyLightDefaults || migrateLegacyDarkDefaults;
  const panelColorValue = migrateLegacyDefaults ? preset.panelColor : raw.panelColor;

  base.preset = presetId;
  base.panelColor = presetId === 'host'
    ? (panelColorValue ? normalizeHexColor(panelColorValue, '') : '')
    : normalizeHexColor(panelColorValue, preset.panelColor || '#ffffff');
  base.inkColor = presetId === 'host'
    ? (raw.inkColor ? normalizeHexColor(raw.inkColor, '') : '')
    : normalizeHexColor(raw.inkColor, preset.inkColor || '#172030');
  base.accentColor = presetId === 'host'
    ? (raw.accentColor ? normalizeHexColor(raw.accentColor, '') : '')
    : normalizeHexColor(raw.accentColor, preset.accentColor || '#2f6fed');
  base.opacity = migrateLegacyDefaults ? preset.opacity : clampInt(raw.opacity, 15, 100, preset.opacity);
  base.blur = migrateLegacyDefaults ? preset.blur : clampInt(raw.blur, 0, 40, preset.blur);
  base.backdropOpacity = clampInt(raw.backdropOpacity, 0, 90, preset.backdropOpacity);
  base.hasBgImage = !!raw.hasBgImage;
  base.bgDim = clampInt(raw.bgDim, 0, 80, 24);
  base.customCssEnabled = raw.customCssEnabled !== false;

  const seenIds = new Set();
  const list = Array.isArray(raw.cssProfiles) ? raw.cssProfiles : [];
  for (let i = 0; i < list.length && base.cssProfiles.length < MAX_CSS_PROFILES; i++) {
    const p = sanitizeCssProfile(list[i]);
    if (!p || seenIds.has(p.id)) continue;
    seenIds.add(p.id);
    base.cssProfiles.push(p);
  }
  const activeId = typeof raw.activeCssProfileId === 'string' ? raw.activeCssProfileId : '';
  base.activeCssProfileId = seenIds.has(activeId)
    ? activeId
    : (base.cssProfiles[0]?.id || '');

  return base;
}

export function applyPresetToSkin(currentSkin, presetId) {
  const prev = sanitizeSkinSettings(currentSkin);
  const preset = getSkinPreset(presetId);
  return {
    ...prev,
    preset: preset.id,
    panelColor: preset.panelColor,
    inkColor: preset.inkColor,
    accentColor: preset.accentColor,
    opacity: preset.opacity,
    blur: preset.blur,
    backdropOpacity: preset.backdropOpacity,
  };
}

function rgbStringToHex(colorStr, fallbackHex) {
  const s = String(colorStr || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return normalizeHexColor(s, fallbackHex);
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!m) return fallbackHex;
  const toH = n => Math.min(255, Math.max(0, Number(n) || 0)).toString(16).padStart(2, '0');
  return `#${toH(m[1])}${toH(m[2])}${toH(m[3])}`;
}

export function readHostThemeSample() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  try {
    const rootStyle = window.getComputedStyle(document.documentElement);
    const bodyStyle = window.getComputedStyle(document.body);
    const rawBg = rootStyle.getPropertyValue('--SmartThemeBlurTintColor').trim()
      || rootStyle.getPropertyValue('--SmartThemeChatTintColor').trim()
      || bodyStyle.backgroundColor
      || '#181c24';
    const rawInk = rootStyle.getPropertyValue('--SmartThemeBodyColor').trim()
      || bodyStyle.color
      || '#eef2f7';
    const rawAccent = rootStyle.getPropertyValue('--SmartThemeEmColor').trim()
      || rootStyle.getPropertyValue('--SmartThemeQuoteColor').trim()
      || '#6ea2ff';
    const isDark = inferThemeFromTextColor(rawInk, rawBg) === 'dark';
    const fallbackBg = isDark ? '#161a24' : '#f4f7fc';
    const fallbackInk = isDark ? '#edf2fa' : '#172030';
    const panelColor = rgbStringToHex(toOpaqueColor(rawBg, fallbackBg), fallbackBg);
    const inkColor = rgbStringToHex(toOpaqueColor(rawInk, fallbackInk), fallbackInk);
    const accentColor = rgbStringToHex(toOpaqueColor(rawAccent, '#2f6fed'), '#2f6fed');
    return { panelColor, inkColor, accentColor, isDark };
  } catch (_) {
    return null;
  }
}

export function buildSkinCssVars(skinSettings, hostSample = null) {
  const skin = sanitizeSkinSettings(skinSettings);
  const useHost = skin.preset === 'host';
  const fallbackPanel = useHost ? (hostSample?.panelColor || '#161a24') : '#ffffff';
  const fallbackInk = useHost ? (hostSample?.inkColor || '#edf2fa') : '#172030';
  const fallbackAccent = useHost ? (hostSample?.accentColor || '#6ea2ff') : '#2f6fed';

  const panelHex = normalizeHexColor(skin.panelColor, fallbackPanel);
  const inkHex = normalizeHexColor(skin.inkColor, fallbackInk);
  const accentHex = normalizeHexColor(skin.accentColor, fallbackAccent);

  const isDark = useHost && typeof hostSample?.isDark === 'boolean' && !skin.panelColor
    ? hostSample.isDark
    : isDarkHex(panelHex);

  const pRgb = hexToRgb(panelHex);
  const iRgb = hexToRgb(inkHex, isDark ? { r: 237, g: 242, b: 250 } : { r: 23, g: 32, b: 48 });
  const aRgb = hexToRgb(accentHex, { r: 47, g: 111, b: 237 });
  const accentInk = isDarkHex(accentHex) ? '#ffffff' : '#0f172a';
  const alpha = (skin.opacity / 100).toFixed(2);

  return {
    theme: isDark ? 'dark' : 'light',
    panelColor: panelHex,
    inkColor: inkHex,
    accentColor: accentHex,
    vars: {
      '--snap-glass': `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${alpha})`,
      '--snap-solid': panelHex,
      '--snap-ink': inkHex,
      '--snap-muted': `rgba(${iRgb.r}, ${iRgb.g}, ${iRgb.b}, ${isDark ? '0.68' : '0.62'})`,
      '--snap-card': isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.54)',
      '--snap-tile': isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.62)',
      '--snap-tile-border': isDark ? 'rgba(255, 255, 255, 0.17)' : 'rgba(255, 255, 255, 0.82)',
      '--snap-tile-shadow': isDark ? '0 4px 14px rgba(0, 0, 0, 0.18)' : '0 4px 14px rgba(15, 23, 42, 0.04)',
      '--snap-card-strong': isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.78)',
      '--snap-inset': isDark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(15, 23, 42, 0.055)',
      '--snap-line': isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(15, 23, 42, 0.11)',
      '--snap-specular': isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.92)',
      '--snap-glass-border': isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.85)',
      '--snap-glass-filter': isDark
        ? `blur(${skin.blur}px) saturate(175%) brightness(0.88)`
        : `blur(${skin.blur}px) saturate(190%) brightness(1.06)`,
      '--snap-glass-shadow': isDark
        ? '0 20px 50px rgba(0, 0, 0, 0.36), inset 0 1px 1px rgba(255, 255, 255, 0.2)'
        : '0 20px 50px rgba(15, 23, 42, 0.14), inset 0 1px 1px rgba(255, 255, 255, 0.95)',
      '--snap-accent': accentHex,
      '--snap-accent-soft': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, ${isDark ? '0.24' : '0.14'})`,
      '--snap-accent-ink': accentInk,
      '--snap-blur': `${skin.blur}px`,
      '--snap-backdrop-alpha': (skin.backdropOpacity / 100).toFixed(2),
      '--snap-bg-dim': (skin.bgDim / 100).toFixed(2),
      '--snap-ok': isDark ? '#4ade80' : '#15803d',
      '--snap-ok-soft': isDark ? 'rgba(74, 222, 128, 0.18)' : 'rgba(21, 128, 61, 0.12)',
      '--snap-warn': isDark ? '#fbbf24' : '#b45309',
      '--snap-warn-soft': isDark ? 'rgba(251, 191, 36, 0.18)' : 'rgba(180, 83, 9, 0.12)',
      '--snap-danger': isDark ? '#fb7185' : '#be123c',
      '--snap-danger-soft': isDark ? 'rgba(251, 113, 133, 0.2)' : 'rgba(190, 18, 60, 0.12)',
    },
  };
}

export function applySkinToShadow(rootEl, customStyleEl, skinSettings, bgObjectUrl = '') {
  if (!rootEl) return null;
  const skin = sanitizeSkinSettings(skinSettings);
  const sample = skin.preset === 'host' ? readHostThemeSample() : null;
  const resolved = buildSkinCssVars(skin, sample);

  rootEl.setAttribute('data-snap-theme', resolved.theme);
  Object.entries(resolved.vars).forEach(([k, v]) => {
    rootEl.style.setProperty(k, v);
  });

  if (bgObjectUrl) {
    rootEl.style.setProperty('--snap-bg-image', `url("${String(bgObjectUrl).replace(/"/g, '\\"')}")`);
    rootEl.classList.add('has-bg-image');
  } else {
    rootEl.style.setProperty('--snap-bg-image', 'none');
    rootEl.classList.remove('has-bg-image');
  }

  if (customStyleEl) {
    const active = skin.customCssEnabled && skin.activeCssProfileId
      ? skin.cssProfiles.find(p => p.id === skin.activeCssProfileId)
      : null;
    customStyleEl.textContent = active ? active.css : '';
  }

  return resolved;
}

// =========================
// IndexedDB Background Image Store (Offscreen Compressed)
// =========================

function openMediaDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前环境不支持 IndexedDB'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开背景图存储失败'));
  });
}

async function idbPut(key, value) {
  const db = await openMediaDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('写入背景图失败'));
    });
  } finally {
    db.close();
  }
}

async function idbGet(key) {
  const db = await openMediaDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('读取背景图失败'));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(key) {
  const db = await openMediaDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('删除背景图失败'));
    });
  } finally {
    db.close();
  }
}

export async function compressImageToBlob(file, { maxEdge = 1440, quality = 0.84 } = {}) {
  if (!file) throw new Error('未选择图片文件');
  let bitmap = null;
  let imgEl = null;
  let srcW = 0;
  let srcH = 0;
  let tmpUrl = '';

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
    const scale = Math.max(srcW, srcH) > maxEdge ? (maxEdge / Math.max(srcW, srcH)) : 1;
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const drawable = bitmap || imgEl;
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(dstW, dstH);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(drawable, 0, 0, dstW, dstH);
      try {
        return await canvas.convertToBlob({ type: 'image/webp', quality });
      } catch (_) {
        return await canvas.convertToBlob({ type: 'image/jpeg', quality });
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(drawable, 0, 0, dstW, dstH);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(b => resolve(b), 'image/webp', quality);
    });
    if (blob) return blob;
    const jpg = await new Promise((resolve) => {
      canvas.toBlob(b => resolve(b), 'image/jpeg', quality);
    });
    return jpg || file;
  } finally {
    try { bitmap?.close?.(); } catch (_) {}
    if (tmpUrl) try { URL.revokeObjectURL(tmpUrl); } catch (_) {}
  }
}

export async function saveBgImage(file) {
  const blob = await compressImageToBlob(file);
  await idbPut(IDB_BG_KEY, blob);
  return URL.createObjectURL(blob);
}

export async function loadBgImageUrl() {
  try {
    const blob = await idbGet(IDB_BG_KEY);
    if (!blob) return '';
    return URL.createObjectURL(blob);
  } catch (_) {
    return '';
  }
}

export async function clearBgImage() {
  try {
    await idbDelete(IDB_BG_KEY);
  } catch (_) {}
}

// Generic IndexedDB blob helpers (used for persona Recycle Bin avatars)
export async function saveMediaBlob(key, blob) {
  if (!key || !blob) return false;
  try {
    await idbPut(String(key), blob);
    return true;
  } catch (_) {
    return false;
  }
}

export async function loadMediaBlob(key) {
  if (!key) return null;
  try {
    return await idbGet(String(key));
  } catch (_) {
    return null;
  }
}

export async function deleteMediaBlob(key) {
  if (!key) return;
  try {
    await idbDelete(String(key));
  } catch (_) {}
}

// =========================
// Custom CSS Profile JSON Import / Export
// =========================

export function exportCssProfilesJson(profiles) {
  const clean = (Array.isArray(profiles) ? profiles : [])
    .slice(0, MAX_CSS_PROFILES)
    .map(sanitizeCssProfile)
    .filter(Boolean);
  return JSON.stringify({
    format: 'snapshot-css-profiles-v1',
    version: 1,
    exportedAt: Date.now(),
    profiles: clean,
  }, null, 2);
}

export function parseCssProfilesJson(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || ''));
  } catch (_) {
    throw new Error('CSS 方案 JSON 格式无效');
  }
  let rawList = null;
  if (parsed && parsed.format === 'snapshot-css-profiles-v1' && Array.isArray(parsed.profiles)) {
    rawList = parsed.profiles;
  } else if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object' && typeof parsed.css === 'string') {
    rawList = [parsed];
  }
  if (!rawList || !rawList.length) {
    throw new Error('未在文件中找到有效的自定义 CSS 方案');
  }
  const seen = new Set();
  const out = [];
  for (let i = 0; i < rawList.length && out.length < MAX_CSS_PROFILES; i++) {
    const p = sanitizeCssProfile(rawList[i]);
    if (!p) continue;
    if (seen.has(p.id)) p.id = uid('css');
    seen.add(p.id);
    out.push(p);
  }
  if (!out.length) throw new Error('未能解析出任何有效的 CSS 方案');
  return out;
}
