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
  assert.equal(TEXTURE_PRESETS.length, 3);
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

  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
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

  assert.equal(built.vars['--snap-tile'], 'rgba(255, 255, 255, 0.06)');
  assert.equal(built.vars['--snap-tile-hover'], 'rgba(255, 255, 255, 0.09)');
  assert.equal(built.vars['--snap-tile-border'], 'rgba(255, 255, 255, 0.09)');
  assert.equal(built.vars['--snap-tile-shadow'], 'none');
  assert.equal(built.vars['--snap-slider-track'], 'rgba(255, 255, 255, 0.14)');
  assert.equal(built.vars['--snap-switch-on'], built.vars['--chrono-accent']);
  assert.notEqual(built.vars['--snap-switch-on'].toLowerCase(), '#7c98a2');

  const controlStyle = readFileSync(new URL('../drawer-control-style.js', import.meta.url), 'utf8');
  assert.match(controlStyle, /\.snap-switch\[aria-checked="true"\]\s*\{[^}]*var\(--chrono-accent/);
  assert.match(controlStyle, /--snap-slider-track/);
  assert.match(controlStyle, /::-webkit-slider-thumb/);
  assert.match(controlStyle, /::-moz-range-progress/);

  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subpagesSrc, /id="snap-skin-opacity"[^>]*style="--range-pct:/);
  assert.match(subpagesSrc, /id="snap-skin-blur"[^>]*style="--range-pct:/);

  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(indexSrc, /setProperty\('--range-pct'/);

  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-qs-panel\s*\{[^}]*background:\s*var\(--snap-glass\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-qs-item\s*\{[^}]*rgba\(255,\s*255,\s*255,\s*0\.06\)/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /rgba\(148,\s*197,\s*224,\s*0\.48\)/);
});

