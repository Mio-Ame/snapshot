import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { deriveAmbientPalette, hexToHsl } from '../skin.js';
import { renderPaginationBar } from '../pagination.js';

test('visual audit P0 fixes: segmented control box model, diff dir popover clamping, chevron direction, 6-tab grid, touch resizer, toast max-height', () => {
  // P0-1: .snap-vd-view-seg inner buttons fit cleanly without clipping
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-view-seg\s*\{[^}]*display:\s*inline-flex;[^}]*padding:\s*3px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-view-seg button\s*\{[^}]*height:\s*24px/);

  // P0-2: .snap-vd-dir-pop clamps within container/mobile viewport and uses menu glass tokens
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-pop\s*\{[^}]*background:\s*var\(--snap-menu-bg/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-pop\s*\{[^}]*inset-inline:\s*12px;[^}]*max-width:\s*460px;/);
  assert.match(CHRONO_POLISH_STYLE, /@media \(max-width:\s*767px\)[\s\S]*?\.snap-vd-dir-pop\s*\{[^}]*left:\s*10px;[^}]*right:\s*10px;[^}]*transform:\s*none/);

  // P0-3: .snap-vd-chev uses 0deg (down) -> 180deg (up), never 90deg/270deg
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-chev\s*\{[^}]*transform:\s*rotate\(0deg\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-trigger\.is-open \.snap-vd-chev\s*\{[^}]*transform:\s*rotate\(180deg\)/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /\.snap-vd-chev[\s\S]*?rotate\(270deg\)/);

  // P0-4: 6-tab bar enforces minmax(0, 1fr) and ellipsis truncation
  assert.match(DRAWER_BASE_STYLE, /\.snap-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(DRAWER_BASE_STYLE, /\.snap-tab\s*\{[^}]*min-width:\s*0;[^}]*text-overflow:\s*ellipsis/);

  // P0-5: mobile vertical diff resizer expands touch target to 22px row + ::before hit area
  const diffModalSrc = readFileSync(new URL('../version-diff-modal.js', import.meta.url), 'utf8');
  assert.match(diffModalSrc, /fr 22px \$\{100 - splitPct\}fr/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-split\.is-vertical \.snap-vd-resizer::before\s*\{[^}]*inset:\s*-6px 0/);

  // P0-6: toast stack and individual toast enforce max-height & glass tokens
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-toast-stack\s*\{[^}]*max-height:\s*36vh/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-toast\s*\{[^}]*max-height:\s*120px/);
});

test('visual audit P1 & P2 fixes: ambient neutral graphite, unified glass/buttons/z-index, CSS media order, sans digits, SVG pagination & unified copy', () => {
  // P1-1: graphite (#4b525c, S=10) stays truly neutral vs mist-blue (#4e6882, S=25)
  const graphite = deriveAmbientPalette('#4b525c', { isDark: false, texture: 'liquid' });
  const mistBlue = deriveAmbientPalette('#4e6882', { isDark: false, texture: 'liquid' });
  assert.equal(hexToHsl(graphite.panelHex).s, 0);
  assert.ok(hexToHsl(mistBlue.panelHex).s >= 9);

  // P1-2 & P1-3: Quick Switcher and Group Popover use unified glass variables
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-panel\s*\{[^}]*background:\s*var\(--snap-glass-glow\),\s*var\(--snap-glass/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-group-popover\s*\{[^}]*background:\s*var\(--snap-menu-bg/);

  // P1-4: .snap-btn.soft unified to Level-2 secondary glass button & mobile compact height 28px
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-btn\.soft\s*\{[^}]*background:\s*var\(--snap-btn-bg/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-btn\.compact\s*\{\s*height:\s*28px;\s*\}/);

  // P1-6: clean overlay z-index ladder (selector 100 < cropper 110 < greet-zoom 115 < bg-picker 118 < local-schemes 120)
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-selector-overlay\s*\{[^}]*z-index:\s*100/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-cropper-overlay\s*\{[^}]*z-index:\s*110/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-greet-zoom-overlay\s*\{[^}]*z-index:\s*115/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-picker-overlay\s*\{[^}]*z-index:\s*118/);

  // P1-7: host style.css places @media (max-width: 480px) AFTER @media (max-width: 680px)
  const hostCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.ok(hostCss.indexOf('@media (max-width: 680px)') < hostCss.indexOf('@media (max-width: 480px)'));

  // P1-8: non-brand titles prepend sans-serif for digits + tabular-nums while keeping Songti SC
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root \.snap-title,\s*\.snap-root \.snap-sub-title\s*\{[^}]*"SF Pro Text"[^}]*"Songti SC"[^}]*tabular-nums/);

  // P1-9 & P2-5: unified 「方案」 / 「常驻」 / 「暂无内容」 user-facing copy
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id:\s*'snapshots',\s*label:\s*'方案'/);
  assert.doesNotMatch(tabsSrc, /蓝灯常驻|绿灯触发/);
  assert.doesNotMatch(drawerSrc, /(title|aria-label)="[^"]*快照管家/);

  // P2-2 & P2-4: floating ball uses ICONS.brand; pagination uses crisp SVG arrows instead of ‹/›
  assert.match(drawerSrc, /isBall \? ICONS\.brand : ICONS\.earGrip/);
  const pagerHtml = renderPaginationBar({ key: 'test', page: 2, totalPages: 4, totalItems: 40, pageSize: 10 });
  assert.match(pagerHtml, /polyline points="15 18 9 12 15 6"/);
  assert.match(pagerHtml, /polyline points="9 18 15 12 9 6"/);
  assert.doesNotMatch(pagerHtml, /[‹›]/);
});

test('native group popover: segmented tabs, 2-col chip grid, custom check SVG, backdrop, and mobile bottom sheet', () => {
  const hostCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const nativeSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');

  // Module exports backdrop ID and manages popoverTab reset on close
  assert.match(nativeSrc, /export const NATIVE_BACKDROP_ID = 'chrono-native-popover-backdrop'/);
  assert.match(nativeSrc, /let popoverTab = 'filter'/);
  assert.match(nativeSrc, /document\.getElementById\(NATIVE_BACKDROP_ID\)\?\.remove\(\)/);

  // Segmented control + 2-column chip grid + assign toggle button with check icon SVG (no raw checkbox)
  assert.match(nativeSrc, /class="chrono-native-seg"/);
  assert.match(nativeSrc, /data-chrono-pop-tab="filter"/);
  assert.match(nativeSrc, /data-chrono-pop-tab="assign"/);
  assert.match(nativeSrc, /class="chrono-native-chip-grid"/);
  assert.match(nativeSrc, /class="chrono-native-check-icon"/);
  assert.match(nativeSrc, /class="chrono-native-pop-foot"/);
  assert.match(nativeSrc, /class="chrono-native-sheet-grip"/);
  assert.match(nativeSrc, /matchMedia\?\.\('\(pointer: fine\)'\)\.matches/);
  assert.doesNotMatch(nativeSrc, /批量整理…/);

  // CSS rules for backdrop, desktop 296px glass, mobile bottom sheet, and 2-col chip grid
  assert.match(hostCss, /\.chrono-native-backdrop\s*\{[^}]*rgba\(15,\s*20,\s*28,\s*0\.22\)/);
  assert.match(hostCss, /\.chrono-native-popover\s*\{[^}]*width:\s*296px;[^}]*rgba\(255,\s*255,\s*255,\s*0\.92\)/);
  assert.match(hostCss, /\.chrono-native-popover\.is-dark\s*\{[^}]*rgba\(26,\s*29,\s*36,\s*0\.92\)/);
  assert.match(hostCss, /\.chrono-native-popover\.is-sheet\s*\{[^}]*position:\s*fixed;[^}]*left:\s*10px;[^}]*right:\s*10px;[^}]*max-height:\s*62vh;[^}]*border-radius:\s*22px;/);
  assert.match(hostCss, /\.chrono-native-chip-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[^}]*gap:\s*8px;/);
  assert.match(hostCss, /\.chrono-native-chip\s*\{[^}]*height:\s*34px;[^}]*border-radius:\s*12px;/);
});

