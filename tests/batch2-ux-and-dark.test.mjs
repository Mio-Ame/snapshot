import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeResizedPanelRect } from '../floating-panel.js';
import { SKIN_PRESETS } from '../skin.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const diffModalSrc = readFileSync(new URL('../version-diff-modal.js', import.meta.url), 'utf8');
const themePickerSrc = readFileSync(new URL('../theme-picker.js', import.meta.url), 'utf8');
const bgPickerSrc = readFileSync(new URL('../background-picker.js', import.meta.url), 'utf8');
const localModalSrc = readFileSync(new URL('../local-entry-schemes-modal.js', import.meta.url), 'utf8');
const cropperSrc = readFileSync(new URL('../avatar-cropper.js', import.meta.url), 'utf8');
const popoverSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');
const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const baseStyleSrc = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');

test('Batch 2.1: overlayStack, singleton diff modal, draft preservation on closeDrawer, and centralized onSubpageClose', () => {
  assert.match(drawerSrc, /function registerOverlay/);
  assert.match(drawerSrc, /function closeTopOverlay/);
  assert.match(drawerSrc, /function closeAllOverlays/);
  assert.match(drawerSrc, /onSubpageClose/);
  assert.match(indexSrc, /onSubpageClose:\s*popped\s*=>/);
  assert.match(indexSrc, /shell\.closeAllOverlays\?\.\(\)/);
  assert.match(indexSrc, /if \(shell\.closeTopOverlay\?\.\(\)\)/);
  assert.match(indexSrc, /requestSubpageBack\(\)/);

  // All 6 modal dialogs register with overlayStack
  assert.match(diffModalSrc, /let activeDiffModalDestroy = null/);
  assert.match(diffModalSrc, /shell\?\.registerOverlay\?\.\(destroy\)/);
  assert.match(themePickerSrc, /shell\?\.registerOverlay\?\.\(closeOverlay\)/);
  assert.match(bgPickerSrc, /shell\?\.registerOverlay\?\.\(closeOverlay\)/);
  assert.match(localModalSrc, /shell\?\.registerOverlay\?\.\(close\)/);
  assert.match(cropperSrc, /shell\?\.registerOverlay\?\.\(\(\) => finish\(null\)\)/);
});

test('Batch 2.2: mobile left/bottom-left resize uses -dx and updates x; touch targets & desktop focus management', () => {
  const mobileVp = { width: 390, height: 844, offsetTop: 0 };
  const startRect = { x: 40, y: 20, width: 310, height: 500 };

  // Pulling left edge rightward (+20) should shrink width by 20 and move x right by 20
  const shrunk = computeResizedPanelRect(startRect, 'left', 20, 0, mobileVp);
  assert.equal(shrunk.width, 290);
  assert.equal(shrunk.x, 60);

  // Pulling bottom-left edge leftward (-20) and downward (+30) should grow width and height
  const grown = computeResizedPanelRect(startRect, 'bottom-left', -20, 30, mobileVp);
  assert.equal(grown.width, 330);
  assert.equal(grown.x, 20);
  assert.equal(grown.height, 530);

  assert.match(drawerSrc, /tabindex="-1"/);
  assert.match(drawerSrc, /prevFocusEl/);
  assert.match(CHRONO_POLISH_STYLE, /@media \(pointer: coarse\), \(max-width: 640px\)/);
  assert.match(CHRONO_POLISH_STYLE, /min-width:\s*36px;/);
  assert.match(CHRONO_POLISH_STYLE, /min-height:\s*36px;/);
});

test('Batch 2.3: dark mode prefers-color-scheme overrides, light contrast tokens, and obsidian default opacity', () => {
  assert.match(styleCss, /\.chrono-native-popover:not\(\.is-light\) \.chrono-native-seg-btn\.is-active/);
  assert.match(styleCss, /\.chrono-native-popover:not\(\.is-light\) \.chrono-native-pop-input/);
  assert.match(baseStyleSrc, /--snap-fine:\s*#606a78;/);
  assert.match(baseStyleSrc, /--snap-micro:\s*#6e7785;/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /\.snap-page-pill \.snap-page-btn\.is-round:hover:not\(:disabled\)[\s\S]{0,80}!important/);

  const obsidian = SKIN_PRESETS.find(p => p.id === 'obsidian');
  assert.equal(obsidian?.opacity, 86);
});

test('Batch 2.4: .snap-more-menu auto-flip, inset-inline diff dir popover, and no inline group nested scroll', () => {
  assert.match(popoverSrc, /function flipMoreMenuWithinDrawer/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-pop\s*\{[\s\S]*?inset-inline:\s*12px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-group-popover\.is-inline\s*\{[\s\S]*?max-height:\s*none;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-group-popover\.is-inline\s*\{[\s\S]*?overflow:\s*visible;/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /\.snap-group-pop-grid\s*\{[^}]*max-height:/);
});
