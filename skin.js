// Liquid glass theme engine, DIY skin state, IndexedDB background image store,
// and Shadow DOM-scoped custom CSS profile library for 快照管家.
// Zero SillyTavern host imports — pure helpers are directly unit-testable in Node ESM.

import { uid, toOpaqueColor, inferThemeFromTextColor } from './core.js';

export const SKIN_PRESETS = Object.freeze([
  Object.freeze({
    id: 'liquid',
    label: '冷雾玻璃',
    desc: '冰透冷雾 · 折射液态玻璃',
    panelColor: '#f8f9fc',
    inkColor: '#1f2429',
    accentColor: '#4e6e81',
    opacity: 58,
    blur: 36,
    backdropOpacity: 0,
    isDark: false,
  }),
  Object.freeze({
    id: 'frost',
    label: '冰霜白',
    desc: '澄澈冰白 · 清爽高光层次',
    panelColor: '#fafbfc',
    inkColor: '#242b30',
    accentColor: '#485a64',
    opacity: 44,
    blur: 28,
    backdropOpacity: 0,
    isDark: false,
  }),
  Object.freeze({
    id: 'warm',
    label: '暖杏奶雾',
    desc: '柔暖杏雾 · 温和透光纸感',
    panelColor: '#f6f1ea',
    inkColor: '#332c27',
    accentColor: '#7a6656',
    opacity: 45,
    blur: 28,
    backdropOpacity: 0,
    isDark: false,
  }),
  Object.freeze({
    id: 'obsidian',
    label: '黑曜暗夜',
    desc: '深透黑曜 · 静谧夜间质感',
    panelColor: '#131619',
    inkColor: '#f0f0ed',
    accentColor: '#bbcdd1',
    opacity: 62,
    blur: 30,
    backdropOpacity: 0,
    isDark: true,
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

  const isLegacyHost = raw.preset === 'host';
  const presetId = isLegacyHost ? 'host' : (SKIN_PRESET_IDS.includes(raw.preset) ? raw.preset : 'liquid');
  const preset = presetId === 'host' ? SKIN_PRESETS[0] : getSkinPreset(presetId);
  const legacyBlueAccents = new Set(['#2f6fed', '#0284c7', '#7ca2ff', '#2563eb']);
  const legacyDefaultCandidates = {
    liquid: [
      { panelColor: '#f4f7fc', opacity: 72, blur: 32 },
      { panelColor: '#ffffff', opacity: 62, blur: 26 },
      { panelColor: '#ffffff', opacity: 46, blur: 28 },
      { panelColor: '#f4f5f2', opacity: 64, blur: 28 },
      { panelColor: '#f4f5f2', opacity: 42, blur: 28 },
    ],
    frost: [
      { panelColor: '#eaf3fb', opacity: 60, blur: 36 },
      { panelColor: '#ffffff', opacity: 62, blur: 26 },
      { panelColor: '#ffffff', opacity: 46, blur: 28 },
      { panelColor: '#fafbfc', opacity: 60, blur: 28 },
    ],
    warm: [
      { panelColor: '#f6f1ea', opacity: 66, blur: 28 },
    ],
    obsidian: [
      { panelColor: '#131824', opacity: 78, blur: 32 },
      { panelColor: '#131824', opacity: 68, blur: 30 },
      { panelColor: '#131619', opacity: 74, blur: 30 },
    ],
  }[presetId] || [];
  const matchesPresetDefault = candidate => {
    const panelMatches = !raw.panelColor || normalizeHexColor(raw.panelColor, '') === candidate.panelColor;
    return panelMatches && Number(raw.opacity) === candidate.opacity && Number(raw.blur) === candidate.blur;
  };
  const migrateLegacyDefaults = !isLegacyHost && legacyDefaultCandidates.some(matchesPresetDefault);
  const rawPanel = migrateLegacyDefaults ? preset.panelColor : raw.panelColor;
  const rawInk = migrateLegacyDefaults ? preset.inkColor : raw.inkColor;
  const rawAccentNorm = normalizeHexColor(raw.accentColor, '');
  const rawAccent = (migrateLegacyDefaults || (legacyBlueAccents.has(rawAccentNorm) || rawAccentNorm === '#636566')) ? preset.accentColor : raw.accentColor;

  base.preset = presetId;
  base.panelColor = isLegacyHost
    ? (raw.panelColor ? normalizeHexColor(raw.panelColor, '') : '')
    : normalizeHexColor(rawPanel, preset.panelColor);
  base.inkColor = isLegacyHost
    ? (raw.inkColor ? normalizeHexColor(raw.inkColor, '') : '')
    : normalizeHexColor(rawInk, preset.inkColor);
  base.accentColor = isLegacyHost
    ? (raw.accentColor && !legacyBlueAccents.has(rawAccentNorm) ? rawAccentNorm : '')
    : normalizeHexColor(rawAccent, preset.accentColor);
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
    const fallbackBg = isDark ? '#131619' : '#f4f5f2';
    const fallbackInk = isDark ? '#f0f0ed' : '#293238';
    const fallbackAccent = isDark ? '#bbcdd1' : '#526d77';
    const panelColor = rgbStringToHex(toOpaqueColor(rawBg, fallbackBg), fallbackBg);
    const inkColor = rgbStringToHex(toOpaqueColor(rawInk, fallbackInk), fallbackInk);
    const accentColor = rgbStringToHex(toOpaqueColor(rawAccent, fallbackAccent), fallbackAccent);
    return { panelColor, inkColor, accentColor, isDark };
  } catch (_) {
    return null;
  }
}

export function buildSkinCssVars(skinSettings, hostSample = null) {
  const skin = sanitizeSkinSettings(skinSettings);
  const useHost = skin.preset === 'host';
  const fallbackPanel = useHost ? (hostSample?.panelColor || '#131619') : '#f4f5f2';
  const fallbackInk = useHost ? (hostSample?.inkColor || '#f0f0ed') : '#293238';
  const fallbackAccent = useHost ? (hostSample?.accentColor || '#bbcdd1') : '#526d77';

  const panelHex = normalizeHexColor(skin.panelColor, fallbackPanel);
  const inkHex = normalizeHexColor(skin.inkColor, fallbackInk);
  const accentHex = normalizeHexColor(skin.accentColor, fallbackAccent);

  const isDark = useHost && typeof hostSample?.isDark === 'boolean' && !skin.panelColor
    ? hostSample.isDark
    : isDarkHex(panelHex);

  const pRgb = hexToRgb(panelHex, isDark ? { r: 19, g: 22, b: 25 } : { r: 244, g: 245, b: 242 });
  const iRgb = hexToRgb(inkHex, isDark ? { r: 240, g: 240, b: 237 } : { r: 41, g: 50, b: 56 });
  const aRgb = hexToRgb(accentHex, isDark ? { r: 187, g: 205, b: 209 } : { r: 82, g: 109, b: 119 });
  const accentInk = isDarkHex(accentHex) ? '#ffffff' : '#131619';
  const alpha = (skin.opacity / 100).toFixed(2);
  const isDefaultLightInk = !isDark && inkHex === '#1f2429';
  const isDefaultDarkInk = isDark && inkHex === '#f0f0ed';
  const mutedColor = isDefaultLightInk
    ? '#5f6772'
    : (isDefaultDarkInk ? '#9ca5aa' : `rgba(${iRgb.r}, ${iRgb.g}, ${iRgb.b}, ${isDark ? '0.68' : '0.66'})`);

  const darkCtaRgb = isDarkHex(accentHex) ? aRgb : { r: 92, g: 122, b: 134 };
  const ctaRgb = isDark ? darkCtaRgb : aRgb;
  const ctaAlpha = isDark ? '0.84' : '1';
  const ctaHoverAlpha = isDark ? '0.94' : '0.92';

  return {
    theme: isDark ? 'dark' : 'light',
    panelColor: panelHex,
    inkColor: inkHex,
    accentColor: accentHex,
    vars: {
      '--snap-glass': `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${alpha})`,
      '--snap-glass-glow': isDark
        ? 'linear-gradient(142deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.015) 36%, transparent 64%, rgba(124, 152, 162, 0.06) 100%), radial-gradient(circle at 12% 8%, rgba(187, 205, 209, 0.09) 0%, transparent 45%)'
         : 'none',
      '--snap-solid': isDark ? '#1a1e22' : '#f7f8f6',
      '--snap-menu-bg': isDark ? 'rgba(24, 27, 34, 0.84)' : 'rgba(255, 255, 255, 0.82)',
      '--snap-menu-border': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.92)',
      '--snap-menu-shadow': isDark
        ? '0 16px 40px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
        : '0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff',
      '--snap-ink': inkHex,
      '--snap-muted': mutedColor,
      '--snap-card': isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.76)',
      '--snap-tile': isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.76)',
      '--snap-tile-hover': isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.89)',
      '--snap-tile-border': isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.9)',
      '--snap-tile-shadow': isDark
        ? '0 4px 14px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.10)'
        : '0 2px 10px rgba(15, 23, 42, 0.03), inset 0 1px 0 #ffffff',
      '--snap-row-bg': isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(255, 255, 255, 0.44)',
      '--snap-card-strong': isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.76)',
      '--snap-inset': isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(34, 49, 59, 0.045)',
      '--snap-line': isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(34, 49, 59, 0.085)',
      '--snap-specular': isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.86)',
      '--snap-glass-border': isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.78)',
      '--snap-glass-filter': isDark
        ? `blur(${skin.blur}px) saturate(165%) brightness(0.92)`
        : `blur(${skin.blur}px) saturate(185%)`,
      '--snap-glass-shadow': isDark
        ? '0 0 0 1px rgba(0, 0, 0, 0.34), 0 22px 54px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 0 0 0.8px rgba(255, 255, 255, 0.08)'
        : '0 20px 50px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
      '--snap-fine': isDark ? '#a3aab2' : '#8a929e',
      '--snap-micro': isDark ? '#a4acb6' : '#9aa1ac',
      '--snap-cta-bg': `rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, ${ctaAlpha})`,
      '--snap-cta-bg-hover': !isDark && accentHex === '#4e6e81' ? '#426072' : `rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, ${ctaHoverAlpha})`,
      '--snap-cta-ink': '#ffffff',
      '--snap-cta-border': isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.35)',
      '--snap-cta-shadow': isDark
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 6px 18px rgba(0, 0, 0, 0.28)'
        : 'inset 0 1px 0 rgba(255, 255, 255, 0.32)',
      '--snap-accent': accentHex,
      '--snap-accent-soft': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, ${isDark ? '0.15' : '0.12'})`,
      '--snap-accent-ink': accentInk,
      '--snap-switch-track': isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(34, 49, 59, 0.15)',
      '--snap-switch-on': isDark ? '#7c98a2' : accentHex,
      '--snap-blur': `${skin.blur}px`,
      '--snap-backdrop-alpha': '0',
      '--snap-bg-dim': (skin.bgDim / 100).toFixed(2),
      '--snap-ok': isDark ? '#9ed2b4' : '#3b6950',
      '--snap-ok-soft': isDark ? 'rgba(134, 196, 160, 0.15)' : 'rgba(74, 124, 96, 0.12)',
      '--snap-warn': isDark ? '#e4c187' : '#7c5624',
      '--snap-warn-soft': isDark ? 'rgba(224, 184, 120, 0.14)' : 'rgba(194, 138, 60, 0.11)',
      '--snap-danger': isDark ? '#eaa4aa' : '#983a42',
      '--snap-danger-soft': isDark ? 'rgba(224, 128, 136, 0.15)' : 'rgba(168, 68, 76, 0.11)',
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
