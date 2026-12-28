// Liquid glass theme engine, DIY skin state, IndexedDB background image store,
// and Shadow DOM-scoped custom CSS profile library for 快照管家.
// Zero SillyTavern host imports — pure helpers are directly unit-testable in Node ESM.

import { uid, toOpaqueColor, inferThemeFromTextColor } from './core.js';
import { DEFAULT_BRAND_ICON_ID, normalizeBrandIconId } from './brand-icon.js';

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
    opacity: 86,
    blur: 30,
    backdropOpacity: 0,
    isDark: true,
  }),
]);

export const SKIN_PRESET_IDS = Object.freeze(SKIN_PRESETS.map(p => p.id));

export const APPEARANCE_MODES = Object.freeze([
  Object.freeze({ id: 'light', label: '浅色' }),
  Object.freeze({ id: 'dark', label: '深色' }),
  Object.freeze({ id: 'host', label: '跟随酒馆' }),
]);

export const TEXTURE_PRESETS = Object.freeze([
  {
    id: 'liquid',
    label: '液态玻璃',
    desc: '高通透 · 折射高光边',
    opacity: 46,
    blur: 28,
    saturate: 175,
  },
  Object.freeze({
    id: 'frost',
    label: '柔雾磨砂',
    desc: '适中厚度 · 柔和哑光',
    opacity: 68,
    blur: 24,
    saturate: 145,
  }),
  Object.freeze({
    id: 'minimal',
    label: '清透极简',
    desc: '清爽轻透 · 高可读性',
    opacity: 82,
    blur: 16,
    saturate: 125,
  }),
  Object.freeze({
    id: 'solid',
    label: '清晰实底',
    desc: '纯色不透 · 极致流畅',
    opacity: 99,
    blur: 0,
    saturate: 100,
  }),
]);

export const AMBIENT_SWATCHES = Object.freeze([
  Object.freeze({ id: 'mist-blue', label: '静谧雾蓝', hex: '#4e6882', glow: '#bfd2e4' }),
  Object.freeze({ id: 'sakura-mist', label: '樱花粉雾', hex: '#e07a9f', glow: '#ffd9e7' }),
  Object.freeze({ id: 'sage-green', label: '鼠尾草绿', hex: '#4a8569', glow: '#bfe0cf' }),
  Object.freeze({ id: 'lilac-mist', label: '薰衣草紫', hex: '#7c5fb8', glow: '#d8ccf4' }),
  Object.freeze({ id: 'warm-apricot', label: '燕麦琥珀', hex: '#c27b3a', glow: '#f4d9ba' }),
  Object.freeze({ id: 'sea-salt', label: '冰川晴蓝', hex: '#2a86b5', glow: '#bae4f7' }),
  Object.freeze({ id: 'rose-bean', label: '玫瑰豆沙', hex: '#8d4356', glow: '#e3bac4' }),
  Object.freeze({ id: 'graphite', label: '月光石墨', hex: '#4b525c', glow: '#cdd3dc' }),
]);

export const RADIUS_STYLES = Object.freeze([
  Object.freeze({ id: 'rounded', label: '圆润', panel: '22px', card: '16px', ctrl: '12px' }),
  Object.freeze({ id: 'crisp', label: '利落', panel: '14px', card: '10px', ctrl: '8px' }),
]);

const SANS_FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Roboto", "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';

export const FONT_STYLES = Object.freeze([
  Object.freeze({
    id: 'mixed',
    label: '精致混排',
    brandFamily: '"Georgia", "New York", serif',
    family: SANS_FONT_STACK,
  }),
  Object.freeze({
    id: 'serif',
    label: '书卷衬线',
    brandFamily: '"Times New Roman", "Noto Serif", "Georgia", serif',
    family: SANS_FONT_STACK,
  }),
]);

const APPEARANCE_MODE_IDS = APPEARANCE_MODES.map(m => m.id);
const TEXTURE_PRESET_IDS = TEXTURE_PRESETS.map(t => t.id);
const RADIUS_STYLE_IDS = RADIUS_STYLES.map(r => r.id);
const FONT_STYLE_IDS = FONT_STYLES.map(f => f.id);

export function getFontStyle(id) {
  return FONT_STYLES.find(f => f.id === id) || FONT_STYLES[0];
}

export function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex, { r: 78, g: 110, b: 129 });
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
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h, s, l) {
  const hn = (((Number(h) || 0) % 360) + 360) % 360;
  const sn = Math.min(100, Math.max(0, Number(s) || 0)) / 100;
  const ln = Math.min(100, Math.max(0, Number(l) || 0)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rn = 0, gn = 0, bn = 0;
  if (hn < 60) { rn = c; gn = x; }
  else if (hn < 120) { rn = x; gn = c; }
  else if (hn < 180) { gn = c; bn = x; }
  else if (hn < 240) { gn = x; bn = c; }
  else if (hn < 300) { rn = x; bn = c; }
  else { rn = c; bn = x; }
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  const toH = n => Math.min(255, Math.max(0, n)).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

export function getTexturePreset(id) {
  return TEXTURE_PRESETS.find(t => t.id === id) || TEXTURE_PRESETS[0];
}

export function getRadiusStyle(id) {
  return RADIUS_STYLES.find(r => r.id === id) || RADIUS_STYLES[0];
}

function relativeLuminance({ r, g, b }) {
  const linear = value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function accessibleHex(h, saturation, lightness, against, direction) {
  const other = relativeLuminance(hexToRgb(against));
  let color = hslToHex(h, saturation, lightness);
  while (lightness > 0 && lightness < 100) {
    const luminance = relativeLuminance(hexToRgb(color));
    const ratio = (Math.max(luminance, other) + 0.05) / (Math.min(luminance, other) + 0.05);
    if (ratio >= 4.5) break;
    lightness = Math.max(0, Math.min(100, lightness + direction));
    color = hslToHex(h, saturation, lightness);
  }
  return color;
}

export function deriveAmbientPalette(ambientHex, { isDark = false, texture = 'liquid' } = {}) {
  const cleanHex = normalizeHexColor(ambientHex, '#4e6e81');
  const { h, s } = hexToHsl(cleanHex);
  const isNeutral = s <= 12;
  const tex = getTexturePreset(texture);

  // Tame any user-picked hue (even neon) into a refined glass shell & clearly distinguishable accent.
  const { l: seedL } = hexToHsl(cleanHex);
  const shellS = isNeutral ? 0 : (isDark ? Math.min(14, Math.max(6, Math.round(s * 0.26))) : Math.min(18, Math.max(11, Math.round(s * 0.48))));
  const lightShellL = tex.id === 'minimal' ? 97.5 : (isNeutral ? 96.5 : Math.min(95.5, Math.max(94, 93.4 + (seedL * 0.03))));
  const shellL = isDark ? 8 : lightShellL;
  const panelHex = hslToHex(h, shellS, shellL);

  // Preserve distinct hue/lightness personality across swatches (e.g. sakura pink vs deep rose-bean vs sea-salt vs mist-blue)
  const accentS = isNeutral ? 10 : (isDark ? Math.min(39, Math.max(20, Math.round(s * 0.78))) : Math.min(40, Math.max(22, Math.round(s * 0.85))));
  const lightAccentTarget = seedL >= 62 ? Math.min(54, Math.max(44, seedL - 12)) : Math.max(32, Math.min(44, seedL));
  const accentL = isDark ? Math.min(78, Math.max(66, seedL + 18)) : lightAccentTarget;
  const accentHex = accessibleHex(h, accentS, accentL, isDark ? '#51545f' : '#d8dce2', isDark ? 1 : -1);

  const ctaL = isDark ? 45 : (seedL >= 62 ? 48 : Math.max(34, Math.min(43, seedL)));
  const ctaHex = accessibleHex(h, isNeutral ? 12 : Math.min(42, Math.max(24, Math.round(s * 0.88))), ctaL, '#ffffff', -1);
  const ctaRgb = hexToRgb(ctaHex, { r: 78, g: 110, b: 129 });

  const tintS = isNeutral ? 8 : Math.min(58, Math.max(26, Math.round(s * 0.92)));
  // Reserve contrast for the header gradient composited over the glass glow.
  const tintL = isDark ? 28 : Math.min(84, Math.max(74, seedL + 6));
  const tintRgb = hslToRgb(h, tintS, tintL);

  const solidHex = isDark ? hslToHex(h, Math.min(8, shellS), 8) : hslToHex(h, Math.min(18, shellS), 95.5);
  const inkHex = isDark ? '#F1F5F9' : '#1f2429';
  const tileAlphaLight = tex.id === 'minimal' ? 0.76 : (tex.id === 'frost' ? 0.66 : 0.60);
  const tileAlphaDark = 0.065;
  const tileLightRgb = isNeutral ? { r: 255, g: 255, b: 255 } : hslToRgb(h, Math.min(38, Math.max(18, Math.round(s * 0.52))), 97);
  const tileLightBorderRgb = isNeutral ? { r: 255, g: 255, b: 255 } : hslToRgb(h, Math.min(38, Math.max(16, Math.round(s * 0.55))), 89);
  const tileDarkRgb = isNeutral ? { r: 255, g: 255, b: 255 } : hslToRgb(h, Math.min(28, Math.max(12, Math.round(s * 0.45))), 88);
  const lineAlphaLight = tex.id === 'minimal' ? 0.11 : 0.095;
  const lineRgb = hslToRgb(h, Math.min(24, shellS + 8), isDark ? 92 : 24);
  const lineColor = isDark
    ? (isNeutral ? 'rgba(255, 255, 255, 0.09)' : `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, 0.18)`)
    : `rgba(${lineRgb.r}, ${lineRgb.g}, ${lineRgb.b}, ${lineAlphaLight})`;

  return {
    panelHex,
    solidHex,
    inkHex,
    accentHex,
    ctaRgb,
    tintRgb,
    tileAlphaLight,
    tileAlphaDark,
    tileLightRgb,
    tileLightBorderRgb,
    tileDarkRgb,
    lineColor,
    saturate: tex.saturate,
  };
}

const MAX_CSS_PROFILES = 30;
const MAX_CSS_LENGTH = 65536;
const IDB_NAME = 'snapshot_ext_media_v1';
const IDB_STORE = 'kv';
const IDB_BG_KEY = 'drawer_bg';

export const CUSTOM_CSS_TEMPLATE = `/* 时匣 · Curio 自定义 CSS 模板（仅作用于 Shadow DOM 内部）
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
 *   .snap-card          快照/列表卡片
 *   .snap-btn           按钮
 *   .snap-tab           顶部主 Tab
 *   .snap-subpage       二级推拉子页
 */

/* 示例：更柔和的圆角 */
/*
.snap-drawer {
  border-radius: 0 22px 22px 0;
}
.snap-card {
  border-radius: 15px;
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
    appearanceMode: 'light',
    texture: 'liquid',
    ambientColor: '#4e6882',
    radiusStyle: 'rounded',
    fontStyle: 'mixed',
    brandIconId: DEFAULT_BRAND_ICON_ID,
    useAmbientEngine: false, iosLiveBlur: false, followHostAccent: false,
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

  const inferredMode = presetId === 'obsidian' ? 'dark' : (presetId === 'host' ? 'host' : 'light');
  base.appearanceMode = APPEARANCE_MODE_IDS.includes(raw.appearanceMode) ? raw.appearanceMode : inferredMode;

  const inferredTexture = presetId === 'frost' ? 'frost' : 'liquid';
  base.texture = TEXTURE_PRESET_IDS.includes(raw.texture) ? raw.texture : inferredTexture;

  const inferredAmbient = presetId === 'warm' ? '#9c7e63' : '#4e6882';
  base.ambientColor = normalizeHexColor(raw.ambientColor, inferredAmbient);
  base.radiusStyle = RADIUS_STYLE_IDS.includes(raw.radiusStyle) ? raw.radiusStyle : 'rounded';
  base.fontStyle = FONT_STYLE_IDS.includes(raw.fontStyle) ? raw.fontStyle : 'mixed';
  base.brandIconId = normalizeBrandIconId(raw.brandIconId);
  base.useAmbientEngine = !!raw.useAmbientEngine; base.iosLiveBlur = !!raw.iosLiveBlur; base.followHostAccent = !!raw.followHostAccent;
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
    appearanceMode: preset.isDark ? 'dark' : 'light',
    texture: preset.id === 'frost' ? 'frost' : 'liquid',
    ambientColor: preset.id === 'warm' ? '#9c7e63' : '#4e6882',
    useAmbientEngine: false, iosLiveBlur: false, followHostAccent: false,
    panelColor: preset.panelColor,
    inkColor: preset.inkColor,
    accentColor: preset.accentColor,
    opacity: preset.opacity,
    blur: preset.blur,
    backdropOpacity: preset.backdropOpacity,
  };
}

export function applyTexturePreset(currentSkin, textureId) {
  const prev = sanitizeSkinSettings(currentSkin);
  const tex = getTexturePreset(textureId);
  return {
    ...prev,
    texture: tex.id,
    opacity: tex.opacity,
    blur: tex.blur,
    useAmbientEngine: true,
  };
}

export function resetSkinToDefaults(currentSkin) {
  const def = createDefaultSkinSettings();
  return {
    ...def,
    cssProfiles: Array.isArray(currentSkin?.cssProfiles) ? currentSkin.cssProfiles : [],
    activeCssProfileId: currentSkin?.activeCssProfileId || '',
    customCssEnabled: currentSkin?.customCssEnabled !== false,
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
  const tex = getTexturePreset(skin.texture);
  const radius = getRadiusStyle(skin.radiusStyle);
  const font = getFontStyle(skin.fontStyle);
  const useHost = skin.appearanceMode === 'host' || skin.preset === 'host';
  const isAmbient = !!skin.useAmbientEngine;

  let isDark;
  let panelHex;
  let solidHex;
  let inkHex;
  let accentHex;
  let ctaRgb;
  let tileLight;
  let tileDark;
  let tileHoverLight = 'rgba(255, 255, 255, 0.72)';
  let tileHoverDark = 'rgba(255, 255, 255, 0.09)';
  let tileBorderLight = 'rgba(255, 255, 255, 0.68)';
  let tileBorderDark = 'rgba(255, 255, 255, 0.09)';
  let tintRgb = null;
  let lineColorOverride = null;
  let saturateVal = null;

  if (isAmbient) {
    isDark = useHost
      ? (typeof hostSample?.isDark === 'boolean' ? hostSample.isDark : false)
      : skin.appearanceMode === 'dark';
    const seedHex = skin.followHostAccent ? normalizeHexColor(hostSample?.accentColor, '#4e6882') : skin.ambientColor;
    const derived = deriveAmbientPalette(seedHex, { isDark, texture: tex.id });
    panelHex = derived.panelHex;
    solidHex = derived.solidHex;
    inkHex = derived.inkHex;
    accentHex = derived.accentHex;
    ctaRgb = derived.ctaRgb;
    tintRgb = derived.tintRgb;
    const tl = derived.tileLightRgb;
    const tlb = derived.tileLightBorderRgb;
    const td = derived.tileDarkRgb;
    tileLight = `rgba(${tl.r}, ${tl.g}, ${tl.b}, ${derived.tileAlphaLight})`;
    tileDark = `rgba(${td.r}, ${td.g}, ${td.b}, ${derived.tileAlphaDark})`;
    tileHoverLight = `rgba(${tl.r}, ${tl.g}, ${tl.b}, ${Math.min(0.86, derived.tileAlphaLight + 0.14).toFixed(2)})`;
    tileHoverDark = `rgba(${td.r}, ${td.g}, ${td.b}, 0.11)`;
    tileBorderLight = `rgba(${tlb.r}, ${tlb.g}, ${tlb.b}, 0.78)`;
    tileBorderDark = `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, 0.20)`;
    lineColorOverride = derived.lineColor;
    saturateVal = derived.saturate;
  } else {
    const fallbackPanel = useHost ? (hostSample?.panelColor || '#131619') : '#f4f5f2';
    const fallbackInk = useHost ? (hostSample?.inkColor || '#f0f0ed') : '#293238';
    const fallbackAccent = useHost ? (hostSample?.accentColor || '#bbcdd1') : '#526d77';

    panelHex = normalizeHexColor(skin.panelColor, fallbackPanel);
    inkHex = normalizeHexColor(skin.inkColor, fallbackInk);
    accentHex = normalizeHexColor(skin.accentColor, fallbackAccent);
    isDark = useHost && typeof hostSample?.isDark === 'boolean' && !skin.panelColor
      ? hostSample.isDark
      : isDarkHex(panelHex);
    solidHex = isDark ? '#1a1e22' : '#f2f4f8';
    const aRgbTmp = hexToRgb(accentHex, isDark ? { r: 187, g: 205, b: 209 } : { r: 82, g: 109, b: 119 });
    const darkCtaRgb = isDarkHex(accentHex) ? aRgbTmp : { r: 92, g: 122, b: 134 };
    ctaRgb = isDark ? darkCtaRgb : aRgbTmp;
    tileLight = 'rgba(255, 255, 255, 0.76)';
    tileDark = 'rgba(255, 255, 255, 0.06)';
  }

  const pRgb = hexToRgb(panelHex, isDark ? { r: 16, g: 18, b: 24 } : { r: 244, g: 245, b: 242 });
  const iRgb = hexToRgb(inkHex, isDark ? { r: 241, g: 245, b: 249 } : { r: 41, g: 50, b: 56 });
  const aRgb = hexToRgb(accentHex, isDark ? { r: 187, g: 205, b: 209 } : { r: 82, g: 109, b: 119 });
  const glowRgb = tintRgb || (isDark ? aRgb : ctaRgb);
  const accentInk = isDarkHex(accentHex) ? '#ffffff' : '#131619';
  const isSolid = skin.texture === 'solid';
  if (isSolid) solidHex = isDark ? '#161922' : '#f2f4f8';
  const rawAlpha = isSolid ? 1 : Math.min(0.99, skin.opacity / 100);
  const effectiveAlpha = isDark ? Math.max(0.84, rawAlpha) : rawAlpha;
  const alpha = effectiveAlpha.toFixed(2);
  // Blend pure obsidian (16, 18, 24) with a subtle ambient tint in dark mode.
  const darkTintMix = isAmbient ? 0.17 : 0.04;
  const shellRgb = isDark
    ? {
        r: Math.round(16 * (1 - darkTintMix) + glowRgb.r * darkTintMix),
        g: Math.round(18 * (1 - darkTintMix) + glowRgb.g * darkTintMix),
        b: Math.round(24 * (1 - darkTintMix) + glowRgb.b * darkTintMix),
      }
    : pRgb;
  const isDefaultLightInk = !isDark && inkHex === '#1f2429';
  const isDefaultDarkInk = isDark && ['#f0f0ed', '#f0f1f3', '#F1F5F9', '#f1f5f9'].includes(inkHex);
  const mutedColor = isDefaultLightInk
    ? '#505965'
    : (isDefaultDarkInk ? '#CBD5E1' : `rgba(${iRgb.r}, ${iRgb.g}, ${iRgb.b}, ${isDark ? '0.82' : '0.66'})`);

  const ctaAlpha = isDark && !isAmbient && !isSolid ? '0.84' : '1';
  const ctaHoverRgb = [ctaRgb.r, ctaRgb.g, ctaRgb.b].map(channel => Math.round(channel * 0.9));
  const lightSat = skin.texture === 'liquid' ? 175 : (saturateVal || 175);
  const darkSat = saturateVal ? Math.max(120, Math.min(180, saturateVal)) : 165;

  const glassGlowVar = isAmbient
    ? (isDark
        ? `radial-gradient(120% 70% at 15% 0%, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.32) 0%, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.13) 45%, transparent 78%)`
        : `linear-gradient(155deg, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.13) 0%, rgba(255, 255, 255, 0.22) 48%, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.08) 100%)`)
    : (isDark
        ? `linear-gradient(155deg, rgba(255, 255, 255, 0.05) 0%, transparent 42%, rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.04) 100%)`
        : `linear-gradient(150deg, rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, 0.08), rgba(255, 255, 255, 0.22) 50%, rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, 0.04))`);

  const headBgVar = isAmbient
    ? (isDark
        ? `linear-gradient(180deg, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.31) 0%, rgba(${shellRgb.r}, ${shellRgb.g}, ${shellRgb.b}, 0.20) 100%)`
        : `linear-gradient(180deg, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.18) 0%, rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.11) 100%)`)
    : (isDark
        ? `linear-gradient(180deg, rgba(${Math.round(shellRgb.r * 0.92 + aRgb.r * 0.08)}, ${Math.round(shellRgb.g * 0.92 + aRgb.g * 0.08)}, ${Math.round(shellRgb.b * 0.92 + aRgb.b * 0.08)}, 0.44) 0%, rgba(${shellRgb.r}, ${shellRgb.g}, ${shellRgb.b}, 0.18) 100%)`
        : `linear-gradient(180deg, rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, 0.095) 0%, rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, 0.06) 100%)`);

  return {
    theme: isDark ? 'dark' : 'light',
    fontStyle: font.id,
    panelColor: panelHex,
    inkColor: inkHex,
    accentColor: accentHex,
    vars: {
      '--snap-font-body': font.family,
      '--snap-brand-font': font.brandFamily,
      '--snap-radius-panel': radius.panel,
      '--snap-radius-card': radius.card,
      '--snap-radius-ctrl': radius.ctrl,
      '--snap-glass': `rgba(${shellRgb.r}, ${shellRgb.g}, ${shellRgb.b}, ${alpha})`,
      '--snap-glass-glow': glassGlowVar,
      '--snap-head-bg': headBgVar,
      '--snap-head-icon-ink': isDark ? '#CBD5E1' : '#525B66',
      '--snap-head-hover-bg': isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.055)',
      '--snap-head-active-bg': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.10)',
      '--snap-solid': solidHex,
      '--snap-menu-bg': isDark ? 'rgba(24, 27, 34, 0.84)' : 'rgba(255, 255, 255, 0.82)',
      '--snap-menu-border': isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.92)',
      '--snap-menu-shadow': isDark
        ? '0 14px 34px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
        : '0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff',
      '--snap-ink': !isDark && isAmbient ? '#111827' : inkHex,
      '--snap-muted': !isDark && isAmbient ? '#475569' : mutedColor,
      '--snap-meta-ink': isDark ? '#CBD5E1' : '#515c6a',
      '--chrono-accent': accentHex,
      '--chrono-accent-rgb': `${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}`,
      '--snap-card': isSolid ? (isDark ? 'rgba(30, 34, 46, 0.96)' : 'rgba(255, 255, 255, 0.96)') : (isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.48)'),
      '--snap-tile': isSolid ? (isDark ? 'rgba(30, 34, 46, 0.96)' : 'rgba(255, 255, 255, 0.96)') : (isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.48)'),
      '--snap-tile-hover': isSolid ? (isDark ? '#232838' : '#ffffff') : (isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.58)'),
      '--snap-tile-border': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.76)',
      '--snap-tile-shadow': isDark
        ? '0 4px 16px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
        : '0 4px 16px rgba(15, 23, 42, 0.055), 0 1px 2px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.88)',
      '--snap-row-bg': isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.44)',
      '--snap-card-strong': isSolid ? (isDark ? '#232838' : '#ffffff') : (isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.58)'),
      '--snap-inset': isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.048)',
      '--snap-line': isSolid ? (isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)') : lineColorOverride || (isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(34, 49, 59, 0.085)'),
      '--snap-specular': isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(255, 255, 255, 0.86)',
      '--snap-glass-border': isDark
        ? (isAmbient ? `rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.20)` : 'rgba(255, 255, 255, 0.12)')
        : (isAmbient ? `rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.28)` : 'rgba(255, 255, 255, 0.78)'),
      '--snap-glass-filter': skin.blur <= 0
        ? 'none'
        : (isDark
          ? `blur(${skin.blur}px) saturate(${darkSat}%) brightness(0.92)`
          : `blur(${skin.blur}px) saturate(${lightSat}%)`),
      '--snap-glass-shadow': isDark
        ? '0 16px 40px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.09)'
        : '0 20px 50px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
      '--snap-fine': isDark ? '#CBD5E1' : '#505a67',
      '--snap-micro': isDark ? '#B6C2D2' : '#525c68',
      '--snap-cta-bg': `rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, ${ctaAlpha})`,
      '--snap-cta-bg-hover': !isDark && accentHex === '#4e6e81' ? '#426072' : `rgb(${ctaHoverRgb.join(', ')})`,
      '--snap-cta-ink': '#ffffff',
      '--snap-cta-border': isDark ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.35)',
      '--snap-cta-shadow': `0 1px 3px rgba(${ctaRgb.r}, ${ctaRgb.g}, ${ctaRgb.b}, 0.08)`,
      '--snap-btn-bg': isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.56)',
      '--snap-btn-bg-hover': isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(255, 255, 255, 0.78)',
      '--snap-btn-border': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.11)',
      '--snap-accent': accentHex,
      '--snap-accent-soft': `rgba(${(isAmbient ? glowRgb : aRgb).r}, ${(isAmbient ? glowRgb : aRgb).g}, ${(isAmbient ? glowRgb : aRgb).b}, ${isDark ? '0.20' : '0.14'})`,
      '--snap-accent-ink': accentInk,
      '--snap-slider-track': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.12)',
      '--snap-switch-track': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(34, 49, 59, 0.15)',
      '--snap-switch-on': accentHex,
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
  const sample = (skin.appearanceMode === 'host' || skin.preset === 'host' || skin.followHostAccent) ? readHostThemeSample() : null;
  const resolved = buildSkinCssVars(skin, sample);

  rootEl.setAttribute('data-snap-theme', resolved.theme);
  rootEl.setAttribute('data-snap-font', resolved.fontStyle);
  rootEl.classList.toggle('is-no-blur', skin.blur <= 0);
  rootEl.classList.toggle('is-dark', resolved.theme === 'dark');
  rootEl.classList.toggle('is-solid-texture', skin.texture === 'solid'); rootEl.classList.toggle('is-ios-live-blur', !!skin.iosLiveBlur);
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

let activeBgObjectUrl = '';

function replaceBgObjectUrl(nextBlob) {
  if (activeBgObjectUrl) {
    try { URL.revokeObjectURL(activeBgObjectUrl); } catch (_) {}
    activeBgObjectUrl = '';
  }
  if (!nextBlob) return '';
  activeBgObjectUrl = URL.createObjectURL(nextBlob);
  return activeBgObjectUrl;
}

export async function saveBgImage(file) {
  const blob = await compressImageToBlob(file);
  await idbPut(IDB_BG_KEY, blob);
  return replaceBgObjectUrl(blob);
}

export async function loadBgImageUrl() {
  try {
    const blob = await idbGet(IDB_BG_KEY);
    if (!blob) return replaceBgObjectUrl(null);
    return replaceBgObjectUrl(blob);
  } catch (_) {
    return '';
  }
}

export async function clearBgImage() {
  replaceBgObjectUrl(null);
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
