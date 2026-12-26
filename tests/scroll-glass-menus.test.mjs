import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  captureScrollPositions,
  findScrollContainer,
  preserveScrollPosition,
  restoreScrollPositions,
  withPreservedScroll,
} from '../scroll-preserve.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';
import { buildSkinCssVars, createDefaultSkinSettings, SKIN_PRESETS } from '../skin.js';

function makeFakeRoot(initial = {}) {
  const nodes = Object.entries(initial).map(([selector, scrollTop]) => ({
    selector,
    id: selector.startsWith('#') ? selector.slice(1) : '',
    scrollTop,
    matches: sel => sel === selector,
  }));
  return {
    nodes,
    matches: () => false,
    querySelectorAll: sel => nodes.filter(n => n.selector === sel),
  };
}

test('scroll-preserve captures and restores scrollTop across re-renders, resets on route switch', () => {
  const root = makeFakeRoot({ '.snap-body': 420, '.snap-sub-body': 185, '#snap-vs-pr-list': 310 });
  const saved = captureScrollPositions(root);
  assert.equal(saved.get('.snap-body:0'), 420);
  assert.equal(saved.get('.snap-sub-body:0'), 185);
  assert.equal(saved.get('#snap-vs-pr-list'), 310);

  for (const n of root.nodes) n.scrollTop = 0;
  const count = restoreScrollPositions(root, saved);
  assert.equal(count, 3);
  assert.equal(root.nodes[0].scrollTop, 420);
  assert.equal(root.nodes[1].scrollTop, 185);
  assert.equal(root.nodes[2].scrollTop, 310);

  // In-place re-render that resets DOM scrollTop must restore prior scrollTop
  const ret = withPreservedScroll(root, () => {
    for (const n of root.nodes) n.scrollTop = 0;
    return 'ok';
  });
  assert.equal(ret, 'ok');
  assert.equal(root.nodes[0].scrollTop, 420);
  assert.equal(root.nodes[1].scrollTop, 185);
  assert.equal(root.nodes[2].scrollTop, 310);

  // Route switch resets scrollTop back to 0
  withPreservedScroll(root, () => {}, { reset: true });
  for (const n of root.nodes) assert.equal(n.scrollTop, 0);
});

test('version migration selectors enforce strict anti-overflow grid and ellipsis rules', () => {
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-migration-step\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-migration-step\s*\.snap-field\s*\{[^}]*min-width:\s*0/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-migration-versions-stack\s*\{[^}]*min-width:\s*0/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-picker-trigger\s*\{[^}]*max-width:\s*100%[^}]*min-width:\s*0/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-picker-main strong\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-picker-copy small\s*\{[^}]*text-overflow:\s*ellipsis/);
});

test('glass selector and cropper share outer single-layer glass without double-stacked white slab', () => {
  assert.match(DRAWER_BASE_STYLE, /\.snap-drawer\.has-selector\s*>\s*\.snap-drawer-main/);
  assert.match(DRAWER_BASE_STYLE, /\.snap-drawer\.has-cropper\s*>\s*\.snap-drawer-main/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-selector-overlay\s*\{[^}]*background:\s*transparent/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-selector-sheet\s*\{[^}]*background:\s*transparent/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-cropper-overlay\s*\{[^}]*background:\s*transparent/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-cropper-overlay\.is-darkroom\s*\{[^}]*rgba\(248,\s*250,\s*252,\s*0\.92\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-cropper-overlay\.is-darkroom\s*\{[^}]*rgba\(18,\s*20,\s*26,\s*0\.84\)/);

  const gsSrc = readFileSync(new URL('../glass-selector.js', import.meta.url), 'utf8');
  assert.match(gsSrc, /classList\?\.add\('has-selector'\)/);
  assert.match(gsSrc, /classList\?\.remove\('has-selector'\)/);
  const cropSrc = readFileSync(new URL('../avatar-cropper.js', import.meta.url), 'utf8');
  assert.match(cropSrc, /classList\?\.add\('has-cropper'\)/);
  assert.match(cropSrc, /classList\?\.remove\('has-cropper'\)/);
});

test('panel background image UI and layer are completely removed', () => {
  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(subpagesSrc, /面板背景图|snap-bg-upload-btn|snap-bg-clear-btn|snap-skin-bgdim/);
  assert.doesNotMatch(drawerSrc, /snap-drawer-bg/);
  assert.doesNotMatch(DRAWER_BASE_STYLE, /\.snap-drawer-bg|has-bg-image/);
  assert.doesNotMatch(indexSrc, /loadBgImageUrl|saveBgImage|clearBgImage|snap-bg-file-input|snap-bg-upload-btn|snap-skin-bgdim/);
});

test('all ellipsis popup menus use Apple Liquid Glass styling, 14px icons, dividers, and 删除方案 wording', () => {
  const lightVars = buildSkinCssVars(createDefaultSkinSettings()).vars;
  const darkVars = buildSkinCssVars(SKIN_PRESETS.find(p => p.isDark)).vars;
  assert.equal(lightVars['--snap-menu-bg'], 'rgba(255, 255, 255, 0.82)');
  assert.equal(darkVars['--snap-menu-bg'], 'rgba(24, 27, 34, 0.84)');
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more-menu\s*\{[^}]*blur\(28px\) saturate\(185%\)[^}]*\}/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more-menu\s*\{[^}]*border-radius:\s*14px/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more-menu\s*\{[^}]*padding:\s*6px/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-menu-ico\s*\{[^}]*width:\s*14px/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more-sep\s*\{/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const cardTabsSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tabsSrc, /删除快照/);
  assert.doesNotMatch(cardTabsSrc, /删除快照/);
  assert.match(tabsSrc, /删除方案/);
  assert.match(tabsSrc, /snap-menu-ico/);
  assert.match(tabsSrc, /snap-more-sep/);
  assert.match(cardTabsSrc, /snap-menu-ico/);
  assert.match(cardTabsSrc, /snap-more-sep/);
});

test('card-actions updates batch checkboxes and select-all in-place without replacing elBody innerHTML', () => {
  const src = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  assert.match(src, /function syncBatchSelectionInPlace\(/);
  assert.match(src, /if \(!syncBatchSelectionInPlace\(shell, state, mode\)\)/);
  assert.match(src, /if \(!syncBatchSelectionInPlace\(shell, state, 'char', id\)\)/);
  assert.match(src, /if \(!syncBatchSelectionInPlace\(shell, state, 'user', id\)\)/);
});

test('preserveScrollPosition finds real scroll container and pins clicked anchor synchronously', () => {
  const prevGetComputedStyle = globalThis.getComputedStyle;
  try {
    globalThis.getComputedStyle = el => el._style || { overflowY: 'visible' };
    const scrollEl = {
      scrollTop: 320,
      scrollHeight: 1600,
      clientHeight: 500,
      style: { overflowY: 'auto' },
      parentElement: null,
      querySelector(sel) {
        return sel.includes('prg:group-7') ? currentAnchor : null;
      },
    };
    const midWrapper = {
      scrollTop: 0,
      scrollHeight: 1600,
      clientHeight: 1600,
      _style: { overflowY: 'visible' },
      parentElement: scrollEl,
    };
    let currentAnchor = {
      dataset: { anchorId: 'prg:group-7' },
      getAttribute(k) { return k === 'data-anchor-id' ? 'prg:group-7' : null; },
      parentElement: midWrapper,
      getBoundingClientRect() { return { top: 240 }; },
    };
    const triggerBtn = {
      parentElement: currentAnchor,
      closest(sel) {
        return sel.includes('data-anchor-id') ? currentAnchor : null;
      },
      getAttribute() { return null; },
    };

    assert.equal(findScrollContainer(triggerBtn), scrollEl);

    preserveScrollPosition(triggerBtn, () => {
      scrollEl.scrollTop = 0;
      currentAnchor = {
        dataset: { anchorId: 'prg:group-7' },
        getAttribute(k) { return k === 'data-anchor-id' ? 'prg:group-7' : null; },
        parentElement: midWrapper,
        getBoundingClientRect() { return { top: 120 }; },
      };
    }, { root: scrollEl });

    assert.equal(scrollEl.scrollTop, 200);
  } finally {
    globalThis.getComputedStyle = prevGetComputedStyle;
  }
});

test('all Chrono list views use in-place DOM updates, overflow-anchor: none, and zero scrollIntoView', () => {
  const scrollSrc = readFileSync(new URL('../scroll-preserve.js', import.meta.url), 'utf8');
  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const bodySrc = readFileSync(new URL('../drawer-body-actions.js', import.meta.url), 'utf8');
  const detailActionsSrc = readFileSync(new URL('../snapshot-detail-actions.js', import.meta.url), 'utf8');
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');

  assert.doesNotMatch(scrollSrc, /scrollIntoView/);
  assert.doesNotMatch(indexSrc, /scrollIntoView/);
  assert.doesNotMatch(bodySrc, /scrollIntoView/);
  assert.doesNotMatch(detailActionsSrc, /scrollIntoView/);
  assert.match(CHRONO_POLISH_STYLE, /overflow-anchor:\s*none/);

  assert.match(tabsSrc, /data-anchor-id="prg:/);
  assert.match(tabsSrc, /data-anchor-id="wb:/);
  assert.match(tabsSrc, /data-anchor-id="rg-grp:/);
  assert.match(tabsSrc, /shell\.elContentScroll \|\| shell\.elBody/);
  assert.match(subpagesSrc, /data-anchor-id="vs-prg:/);
  assert.match(subpagesSrc, /data-anchor-id="vs-wb:/);
  assert.match(subpagesSrc, /export function buildViewSnapshotPresetInlinePanelHtml/);
  assert.match(subpagesSrc, /export function buildViewSnapshotWbInlinePanelHtml/);
  assert.match(bodySrc, /groupBox\.classList\.toggle\('is-collapsed', nextCollapsed\)/);
  assert.match(bodySrc, /buildPresetInlinePanelHtml\(state, prompt\)/);
  assert.match(bodySrc, /buildWorldbookInlinePanelHtml\(entry, warnList, k\)/);
  assert.match(bodySrc, /buildRegexInlinePanelHtml\(r\)/);
  assert.match(detailActionsSrc, /buildViewSnapshotWbInlinePanelHtml\(entry\)/);
  assert.match(detailActionsSrc, /buildViewSnapshotPresetInlinePanelHtml\(item\)/);
  assert.match(qsSrc, /preserveScrollPosition\(/);
  assert.match(qsSrc, /data-anchor-id="qs:/);

  // Follow-up fixes: prExpand args & unified counter badge texts (no extra suffixes)
  assert.match(detailActionsSrc, /snap\?\.preset\?\.name === state\.loadedPresetName \? state\.livePresetNorm : null/);
  assert.match(detailActionsSrc, /buildSnapshotPresetInspectModel\(snap\.preset, norm, \{ search: '', onlyOn: false \}\)/);
  assert.match(bodySrc, /totalBadge\.textContent = `\$\{onCount\}\/\$\{list\.length\}`;/);
  assert.match(detailActionsSrc, /totalEl\.textContent = `\$\{model\.effectiveOnTotal\}\/\$\{model\.totalPrompts\}`;/);
  assert.match(detailActionsSrc, /totalBadge\.textContent = `\$\{totalOn\}\/\$\{allSw\.length\}`;/);
  assert.doesNotMatch(bodySrc, /totalBadge\.textContent = `\$\{onCount\}\/\$\{list\.length\} 已开`/);
  assert.doesNotMatch(detailActionsSrc, /totalEl\.textContent = `\$\{model\.effectiveOnTotal\}\/\$\{model\.totalPrompts\} 开启`/);
  assert.doesNotMatch(detailActionsSrc, /totalBadge\.textContent = `\$\{totalOn\}\/\$\{allSw\.length\} 开启`/);
});
