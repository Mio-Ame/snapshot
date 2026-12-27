import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  AMBIENT_SWATCHES,
  APPEARANCE_MODES,
  RADIUS_STYLES,
  TEXTURE_PRESETS,
  applyTexturePreset,
  buildSkinCssVars,
  createDefaultSkinSettings,
  deriveAmbientPalette,
  hexToHsl,
  hslToHex,
  resetSkinToDefaults,
  sanitizeSkinSettings,
} from '../skin.js';
import { computePinchZoom, toggleDoubleTapZoom } from '../avatar-cropper.js';
import { createPopoverManager } from '../popover-manager.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('smart ambient HSL engine tames neon colors and derives light/dark glass & radius vars', () => {
  assert.equal(APPEARANCE_MODES.length, 3);
  assert.equal(TEXTURE_PRESETS.length, 4);
  assert.equal(AMBIENT_SWATCHES.length, 8);
  assert.equal(RADIUS_STYLES.length, 2);

  // Even extreme neon #ff0000 must derive a subtle tinted shell (high lightness, low saturation)
  const neonLight = deriveAmbientPalette('#ff0000', { isDark: false, texture: 'liquid' });
  const lightShellHsl = hexToHsl(neonLight.panelHex);
  const lightAccentHsl = hexToHsl(neonLight.accentHex);
  assert.ok(lightShellHsl.l >= 94, `light shell too dark: ${neonLight.panelHex}`);
  assert.ok(lightShellHsl.s <= 18, `light shell too saturated: ${neonLight.panelHex}`);
  assert.ok(lightAccentHsl.s <= 40, `light accent too saturated: ${neonLight.accentHex}`);

  const neonDark = deriveAmbientPalette('#00ff88', { isDark: true, texture: 'frost' });
  const darkShellHsl = hexToHsl(neonDark.panelHex);
  assert.ok(darkShellHsl.l <= 16, `dark shell too bright: ${neonDark.panelHex}`);
  assert.ok(darkShellHsl.s <= 18, `dark shell too saturated: ${neonDark.panelHex}`);

  assert.match(hslToHex(205, 25, 40), /^#[0-9a-f]{6}$/);

  const skin = sanitizeSkinSettings({
    appearanceMode: 'light',
    texture: 'minimal',
    ambientColor: '#b57c8a',
    radiusStyle: 'crisp',
    useAmbientEngine: true,
    opacity: 72,
    blur: 20,
  });
  const built = buildSkinCssVars(skin);
  assert.equal(built.theme, 'light');
  assert.equal(built.vars['--snap-radius-panel'], '14px');
  assert.equal(built.vars['--snap-radius-card'], '10px');
  assert.equal(built.vars['--snap-radius-ctrl'], '8px');

  const tex = applyTexturePreset(skin, 'frost');
  assert.equal(tex.texture, 'frost');
  assert.equal(tex.opacity, 68);
  assert.equal(tex.blur, 24);

  const solidTex = applyTexturePreset(skin, 'solid');
  assert.equal(solidTex.texture, 'solid');
  assert.equal(solidTex.opacity, 99);
  assert.equal(solidTex.blur, 0);
  assert.equal(buildSkinCssVars(solidTex).vars['--snap-glass-filter'], 'none');

  const reset = resetSkinToDefaults(tex);
  assert.deepEqual(reset.appearanceMode, createDefaultSkinSettings().appearanceMode);
  assert.equal(reset.useAmbientEngine, false);
});

test('darkroom avatar cropper supports pinch-to-zoom, double-tap toggle, reset, and dark mask', () => {
  assert.equal(computePinchZoom(1, 100, 150), 1.5);
  assert.equal(computePinchZoom(2, 100, 200, 1, 3), 3);
  assert.equal(computePinchZoom(1.2, 100, 40, 1, 3), 1);
  assert.equal(computePinchZoom(1.5, 0, 100), 1.5);

  assert.equal(toggleDoubleTapZoom(1, 1, 1.8), 1.8);
  assert.equal(toggleDoubleTapZoom(1.8, 1, 1.8), 1);

  const src = readFileSync(new URL('../avatar-cropper.js', import.meta.url), 'utf8');
  assert.match(src, /is-darkroom/);
  assert.match(src, /rgba\(10, 12, 18, 0\.56\)/);
  assert.match(src, /snap-crop-reset/);
  assert.match(src, /computePinchZoom/);
  assert.match(src, /toggleDoubleTapZoom/);
  assert.match(src, /evenodd/);
});

test('persona editor uses iOS 68x102 clickable avatar card, auto-resizing description, and clean labels', () => {
  const src = readFileSync(new URL('../persona-editor-subpage.js', import.meta.url), 'utf8');
  assert.match(src, /snap-pe-id-card/);
  assert.match(src, /snap-pe-cam-badge/);
  assert.match(src, /autoResizeTextarea/);
  assert.doesNotMatch(src, /支持 PNG \/ JPG \/ WebP|加高编辑区|（Description）/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-pe-avatar-btn\s*\{[^}]*width:\s*68px;[^}]*height:\s*102px;/);
});

test('popover manager keeps data-keep-menu-open toggle items open and index preserves icon node', async () => {
  const listeners = new Map();
  const root = {
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
  };
  const det = {
    open: true,
    removeAttribute() { this.open = false; },
    matches: sel => sel === 'details.snap-more' || sel === 'details.snap-more[open]',
  };
  const toggleBtn = {
    disabled: false,
    dataset: { keepMenuOpen: 'true' },
    classList: { contains: () => false },
    matches: sel => sel === '.snap-more-menu button',
  };
  const actionBtn = {
    disabled: false,
    dataset: {},
    classList: { contains: () => false },
    matches: sel => sel === '.snap-more-menu button',
  };
  const shadow = { querySelectorAll: () => (det.open ? [det] : []) };
  createPopoverManager({ root, shadow });

  const clickHandlers = listeners.get('click') || [];
  clickHandlers.forEach(fn => fn({ target: toggleBtn, composedPath: () => [toggleBtn, det] }));
  await new Promise(r => queueMicrotask(r));
  assert.equal(det.open, true);

  clickHandlers.forEach(fn => fn({ target: actionBtn, composedPath: () => [actionBtn, det] }));
  await new Promise(r => queueMicrotask(r));
  assert.equal(det.open, false);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id="snap-auto-bind-chip" data-keep-menu-open="true"/);
  assert.match(tabsSrc, /snap-menu-state/);

  const indexSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
  const autoBlock = indexSrc.match(/if \(t\.closest\('#snap-auto-bind-chip'\)\)[\s\S]*?return;\s*\}/)?.[0] || '';
  assert.doesNotMatch(autoBlock, /chip\.textContent\s*=/);
  assert.match(autoBlock, /querySelector\('\.snap-menu-state'\)/);
});

test('dark mode enforces outer-dark obsidian shell, inner-light cards, themed switches, and custom slider tracks', () => {
  const lowOpacityDark = sanitizeSkinSettings({
    appearanceMode: 'dark',
    texture: 'liquid',
    ambientColor: '#b57c8a',
    useAmbientEngine: true,
    opacity: 15,
    blur: 24,
  });
  const built = buildSkinCssVars(lowOpacityDark);
  assert.equal(built.theme, 'dark');

  const glassMatch = built.vars['--snap-glass'].match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);
  assert.ok(glassMatch, `unexpected --snap-glass: ${built.vars['--snap-glass']}`);
  const alpha = Number(glassMatch[4]);
  assert.ok(alpha >= 0.82, `dark shell opacity must be >= 0.82, got ${alpha}`);

  assert.match(built.vars['--snap-tile'], /^rgba\(\d+, \d+, \d+, 0\.075\)$/);
  assert.match(built.vars['--snap-tile-hover'], /^rgba\(\d+, \d+, \d+, 0\.11\)$/);
  assert.match(built.vars['--snap-tile-border'], /^rgba\(\d+, \d+, \d+, 0\.14\)$/);
  assert.match(built.vars['--snap-tile-shadow'], /inset 0 1px 0 rgba\(255, 255, 255, 0\.16\)/);
  assert.equal(built.vars['--snap-slider-track'], 'rgba(255, 255, 255, 0.14)');
  assert.equal(built.vars['--snap-switch-on'], built.vars['--chrono-accent']);
  assert.notEqual(built.vars['--snap-switch-on'].toLowerCase(), '#7c98a2');

  const controlStyle = readFileSync(new URL('../drawer-control-style.js', import.meta.url), 'utf8');
  assert.match(controlStyle, /\.snap-switch\[aria-checked="true"\]\s*\{[^}]*var\(--snap-cta-bg/);
  assert.match(controlStyle, /--snap-slider-track/);
  assert.match(controlStyle, /::-webkit-slider-thumb/);
  assert.match(controlStyle, /::-moz-range-progress/);

  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subpagesSrc, /id="snap-skin-opacity"[^>]*style="--range-pct:/);
  assert.match(subpagesSrc, /id="snap-skin-blur"[^>]*style="--range-pct:/);

  const indexSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  assert.match(indexSrc, /setProperty\('--range-pct'/);

  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-qs-panel\s*\{[^}]*background:\s*var\(--snap-glass-glow\),\s*var\(--snap-glass\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-qs-item\s*\{[^}]*rgba\(255,\s*255,\s*255,\s*0\.06\)/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /rgba\(148,\s*197,\s*224,\s*0\.48\)/);
});

test('overwrite-only undo, native persona create subpage, no list[0] fallback, distinct swatches, and token bar glass', () => {
  // 1. Overwrite-only undo & Lucide undo-2 icon
  const cardActionsSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  assert.doesNotMatch(cardActionsSrc, /autoBackupPersonaBeforeOverwrite/);
  assert.doesNotMatch(cardActionsSrc, /lastPersonaSwitchUndo/);
  assert.match(cardActionsSrc, /lastPersonaOverwriteUndo/);
  assert.match(cardActionsSrc, /lastCharOverwriteUndo/);

  const cardTabsSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(cardTabsSrc, /snap-p-undo-switch-btn/);
  assert.doesNotMatch(cardTabsSrc, /切换前已备份/);
  assert.match(cardTabsSrc, /data-p-undo-overwrite=/);
  assert.match(cardTabsSrc, /data-cv-undo-overwrite=/);
  assert.match(cardTabsSrc, /id="snap-user-create-btn"/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /undo:.*stroke-width="1\.45".*M9 14 4 9l5-5/);

  // 2. Native persona creation subpage
  const pcSrc = readFileSync(new URL('../persona-create-subpage.js', import.meta.url), 'utf8');
  assert.match(pcSrc, /type:\s*'createPersona'/);
  assert.match(pcSrc, /switchAfterCreate:\s*false/);
  assert.match(pcSrc, /hasDuplicatePersonaName/);
  assert.match(pcSrc, /Host\.createNativePersona/);
  assert.match(pcSrc, /applyBatchTagsToMeta/);
  assert.match(pcSrc, /openAvatarCropper/);

  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(indexSrc, /bindPersonaCreateEvents\(/);
  assert.match(indexSrc, /d\.type === 'createPersona'/);

  // 3. No list[0] fallback in refreshAll or Char wide split
  assert.doesNotMatch(indexSrc, /state\.characters\[0\]\?\.id/);
  assert.doesNotMatch(indexSrc, /state\.personas\[0\]\?\.avatar_id/);
  assert.match(indexSrc, /charAutoExpandedOnce/);
  assert.match(indexSrc, /userAutoExpandedOnce/);
  assert.doesNotMatch(cardTabsSrc, /allItems\[0\]/);
  assert.match(cardTabsSrc, /点选左侧角色查看详情/);

  // 4. Distinct 8-swatch palette with glow values
  assert.equal(AMBIENT_SWATCHES.length, 8);
  const byId = Object.fromEntries(AMBIENT_SWATCHES.map(s => [s.id, s]));
  assert.equal(byId['rose-bean'].hex, '#8d4356');
  assert.equal(byId['sakura-mist'].hex, '#e07a9f');
  assert.equal(byId['sea-salt'].hex, '#2a86b5');
  assert.equal(byId['mist-blue'].hex, '#4e6882');
  for (const sw of AMBIENT_SWATCHES) {
    assert.match(sw.glow, /^#[0-9a-f]{6}$/);
  }
  assert.match(CHRONO_POLISH_STYLE, /\.snap-swatch-dot\s*\{[^}]*radial-gradient[^}]*--swatch-glow/);

  // 5. Token bar shares exact Liquid Glass card surface with Home tiles
  assert.match(CHRONO_POLISH_STYLE, /\.snap-token-bar\s*\{[^}]*var\(--snap-tile\)[^}]*backdrop-filter:\s*blur\(18px\)/);
});


