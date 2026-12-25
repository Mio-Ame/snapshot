import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildQuickSwitcherItems,
  clampQuickSwitcherPos,
  computeQuickSwitcherPosition,
  normalizeDefaultOpenMode,
  normalizeQuickSwitcherPos,
} from '../quick-switcher-model.js';
import { createEmptyStore, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { FONT_STYLES, buildSkinCssVars, createDefaultSkinSettings, sanitizeSkinSettings } from '../skin.js';

test('defaultOpenMode defaults to mini and persists cleanly in extractLightSettings', () => {
  assert.equal(normalizeDefaultOpenMode(undefined), 'mini');
  assert.equal(normalizeDefaultOpenMode('invalid'), 'mini');
  assert.equal(normalizeDefaultOpenMode('full'), 'full');

  const empty = createEmptyStore();
  assert.equal(empty.settings.defaultOpenMode, 'mini');

  const store = sanitizeStore({ settings: { defaultOpenMode: 'full' } });
  assert.equal(store.settings.defaultOpenMode, 'full');
  assert.equal(extractLightSettings(store).settings.defaultOpenMode, 'full');
  assert.equal(extractLightSettings(createEmptyStore()).settings.defaultOpenMode, 'mini');
});

test('computeQuickSwitcherPosition docks cleanly for edge, ball, and menu on desktop & mobile', () => {
  // Desktop left edge strip
  const leftEdge = computeQuickSwitcherPosition({
    source: 'edge',
    handleSide: 'left',
    anchorRect: { left: 0, top: 300, width: 22, height: 46 },
    viewport: { width: 1280, height: 800, offsetTop: 0 },
  });
  assert.equal(leftEdge.anchorClass, 'from-left');
  assert.equal(leftEdge.left, 6);
  assert.ok(leftEdge.width >= 248 && leftEdge.width <= 268);
  assert.ok(leftEdge.top >= 12 && leftEdge.top + leftEdge.maxHeight <= 800);

  // Desktop right edge strip
  const rightEdge = computeQuickSwitcherPosition({
    source: 'edge',
    handleSide: 'right',
    anchorRect: { left: 1258, top: 300, width: 22, height: 46 },
    viewport: { width: 1280, height: 800, offsetTop: 0 },
  });
  assert.equal(rightEdge.anchorClass, 'from-right');
  assert.equal(rightEdge.left, 1280 - rightEdge.width - 6);

  // Floating orb near bottom-right on mobile (must clamp inside viewport)
  const mobileBall = computeQuickSwitcherPosition({
    source: 'ball',
    handleSide: 'right',
    anchorRect: { left: 325, top: 610, width: 44, height: 44 },
    viewport: { width: 375, height: 667, offsetTop: 0 },
  });
  assert.equal(mobileBall.anchorClass, 'from-right');
  assert.ok(mobileBall.left >= 8);
  assert.ok(mobileBall.left + mobileBall.width <= 375 - 8);
  assert.ok(mobileBall.top >= 10);
  assert.ok(mobileBall.top + 300 <= 667);

  // Floating orb near left edge on mobile
  const mobileLeftBall = computeQuickSwitcherPosition({
    source: 'ball',
    handleSide: 'left',
    anchorRect: { left: 4, top: 40, width: 44, height: 44 },
    viewport: { width: 375, height: 667, offsetTop: 0 },
  });
  assert.equal(mobileLeftBall.anchorClass, 'from-left');
  assert.ok(mobileLeftBall.left >= 8 && mobileLeftBall.left + mobileLeftBall.width <= 375 - 8);

  // Extensions menu on mobile centers horizontally
  const mobileMenu = computeQuickSwitcherPosition({
    source: 'menu',
    viewport: { width: 375, height: 667, offsetTop: 0 },
  });
  assert.equal(mobileMenu.anchorClass, 'from-top');
  assert.equal(mobileMenu.left, Math.round((375 - mobileMenu.width) / 2));
});

test('buildQuickSwitcherItems orders char timelines/bindings -> starred -> recent without duplicates', () => {
  const store = {
    snapshots: [
      { id: 's1', name: '日常向', charId: 'c1', group: '景溯', starred: true, lastUsedAt: 100 },
      { id: 's2', name: '通用收藏', charId: 'c2', group: '其他', starred: true, lastUsedAt: 300 },
      { id: 's3', name: '最近使用', charId: 'c2', group: '其他', starred: false, lastUsedAt: 500 },
    ],
    bindings: { characters: { c1: 's1' } },
    timelines: {
      c1: [{ id: 'tl1', name: '酸涩线', baseSchemeId: 's1', overrides: {} }],
    },
    worldbookSchemes: {
      '景溯主书': [{ id: 'wbs1', name: '战斗开关', entries: {} }],
    },
    presetSchemes: {
      '默认预设': [{ id: 'prs1', name: '省流预设', prompts: {} }],
    },
  };

  const result = buildQuickSwitcherItems({
    store,
    charId: 'c1',
    charName: '景溯',
    activeBook: '景溯主书',
    activePreset: '默认预设',
    greetingLoreIndex: {
      hasAnyScheme: true,
      items: [{ swipeIndex: 1, label: '第 2 条 · 抢婚线', desc: '订婚反转', loreUids: ['1', '2'], hasLoreScheme: true }],
    },
    greetingLoreSwipeId: 1,
  });

  // Timeline first, then char bound s1 (deduplicated), then starred s2, then recent s3
  assert.deepEqual(
    result.schemeItems.map(i => `${i.kind}:${i.id}`),
    ['timeline:tl1', 'snapshot:s1', 'snapshot:s2', 'snapshot:s3'],
  );
  assert.equal(result.schemeItems.find(i => i.id === 's1').isActive, true);
  assert.equal(result.hasEntryTab, true);
  assert.deepEqual(
    result.entryItems.map(i => i.kind),
    ['greeting-lore', 'wb-scheme', 'pr-scheme'],
  );
  assert.equal(result.entryItems[0].isActive, true);

  // Without author tags or local schemes, entry tab hides automatically
  const emptyEntries = buildQuickSwitcherItems({
    store: { snapshots: [{ id: 's1', name: 'A' }], bindings: { characters: {} }, timelines: {} },
    charId: '',
  });
  assert.equal(emptyEntries.hasEntryTab, false);
});

test('Quick Switcher UI wiring across settings, header, launcher, and styles', () => {
  const spSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(spSrc, /默认打开形态/);
  assert.match(spSrc, /data-default-open-mode="mini"/);
  assert.match(spSrc, /data-default-open-mode="full"/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /minimize:/);
  assert.match(drawerSrc, /maximize:/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id="snap-switch-to-mini-btn"/);
  assert.match(tabsSrc, /ICONS\.minimize/);

  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /ICONS\.maximize/);
  assert.match(qsSrc, /完整面板/);
  assert.match(qsSrc, /\+ 保存当前方案/);
  assert.match(qsSrc, /pointerdown.*mousedown.*touchstart.*click/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /handleLauncherTrigger/);
  assert.match(idxSrc, /restoreLastHistoryEntryLive/);
  assert.match(idxSrc, /pushSnapshotHistoryBackup/);

  const styleSrc = readFileSync(new URL('../chrono-polish-style.js', import.meta.url), 'utf8');
  assert.match(styleSrc, /\.snap-qs-panel/);
  assert.match(styleSrc, /\.snap-root\.is-dark \.snap-qs-panel/);
});

test('Quick Switcher drag position normalization, clamping, and light-config persistence', () => {
  assert.equal(normalizeQuickSwitcherPos(null), null);
  assert.equal(normalizeQuickSwitcherPos({ x: NaN, y: 10 }), null);
  assert.deepEqual(normalizeQuickSwitcherPos({ x: 120.4, y: 88.6 }), { x: 120, y: 89 });

  const clampedHigh = clampQuickSwitcherPos({ x: 9999, y: 9999 }, {
    viewport: { width: 1280, height: 800, offsetTop: 0 },
    panelWidth: 258,
    panelHeight: 300,
  });
  assert.equal(clampedHigh.left, 1280 - 258 - 12);
  assert.equal(clampedHigh.top, 800 - 300 - 12);

  const clampedLow = clampQuickSwitcherPos({ x: -200, y: -50 }, {
    viewport: { width: 375, height: 667, offsetTop: 20 },
    panelWidth: 258,
    panelHeight: 240,
  });
  assert.equal(clampedLow.left, 8);
  assert.equal(clampedLow.top, 30);

  assert.equal(createEmptyStore().settings.quickSwitcherPos, null);
  const store = sanitizeStore({ settings: { quickSwitcherPos: { x: 240, y: 160 } } });
  assert.deepEqual(store.settings.quickSwitcherPos, { x: 240, y: 160 });
  assert.deepEqual(extractLightSettings(store).settings.quickSwitcherPos, { x: 240, y: 160 });

  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /setPointerCapture/);
  assert.match(qsSrc, /dblclick/);
  assert.match(qsSrc, /QS_DRAG_IGNORE_SELECTOR/);
  assert.match(qsSrc, /snap-qs-main/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /onPositionChange:/);
});

test('editorial typography toggle, serif masthead, frameless 16x16 icons & ambient header zone', () => {
  assert.deepEqual(FONT_STYLES.map(f => f.id), ['serif', 'sans']);
  assert.equal(createDefaultSkinSettings().fontStyle, 'serif');

  const serifSkin = buildSkinCssVars(sanitizeSkinSettings({ appearanceMode: 'light', ambientColor: '#4e6e81', useAmbientEngine: true }));
  assert.equal(serifSkin.fontStyle, 'serif');
  assert.match(serifSkin.vars['--snap-font-body'], /Songti SC/);
  assert.match(serifSkin.vars['--snap-head-bg'], /linear-gradient/);
  assert.equal(serifSkin.vars['--snap-head-icon-ink'], '#525B66');

  const darkSans = buildSkinCssVars(sanitizeSkinSettings({ appearanceMode: 'dark', fontStyle: 'sans', ambientColor: '#7d7199', useAmbientEngine: true }));
  assert.equal(darkSans.fontStyle, 'sans');
  assert.match(darkSans.vars['--snap-font-body'], /PingFang SC/);
  assert.match(darkSans.vars['--snap-head-bg'], /0\.14/);
  assert.equal(darkSans.vars['--snap-head-icon-ink'], '#CBD5E1');

  const spSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(spSrc, /data-skin-font=/);
  assert.match(spSrc, /字体风格/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  for (const key of ['undo', 'migrate', 'palette', 'settings', 'minimize', 'maximize', 'close', 'back']) {
    const line = drawerSrc.split('\n').find(l => l.trim().startsWith(`${key}:`)) || '';
    assert.match(line, /width="16" height="16"/, `${key} icon must be 16x16`);
    assert.match(line, /stroke-width="1\.45"/, `${key} icon must use stroke-width 1.45`);
  }

  const baseCss = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
  assert.match(baseCss, /\.snap-brand-en[\s\S]*?"Georgia", "New York", "Songti SC", "STSong", serif;[\s\S]*?font-style:\s*italic;[\s\S]*?letter-spacing:\s*0\.02em;/);
  assert.match(baseCss, /\.snap-header[\s\S]*?background:\s*var\(--snap-head-bg\);/);

  const polishCss = readFileSync(new URL('../chrono-polish-style.js', import.meta.url), 'utf8');
  assert.match(polishCss, /\.snap-head-actions \.snap-icon-btn[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;/);
  assert.match(polishCss, /\.snap-qs-icon-btn[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;/);
  assert.match(polishCss, /\.snap-qs-head[\s\S]*?background:\s*var\(--snap-head-bg\);/);
  assert.match(polishCss, /\.snap-qs-full-btn[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;/);
  assert.match(polishCss, /\.snap-qs-panel\.is-dragging[\s\S]*?will-change:\s*transform;/);
});

test('anti-bounce drag state machine, header cat mascot & Quick Switcher scheme differentiation', () => {
  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /el\.classList\.add\('is-dragging'\)/);
  assert.match(qsSrc, /ev\.preventDefault\(\)/);
  assert.match(qsSrc, /el\.style\.right = 'auto'/);
  assert.match(qsSrc, /void el\.offsetWidth;/);

  // showHeaderCat default on, persists in light settings, toggles cleanly in UI
  assert.equal(createEmptyStore().settings.showHeaderCat, true);
  const offStore = sanitizeStore({ settings: { showHeaderCat: false } });
  assert.equal(offStore.settings.showHeaderCat, false);
  assert.equal(extractLightSettings(offStore).settings.showHeaderCat, false);
  assert.equal(extractLightSettings(createEmptyStore()).settings.showHeaderCat, true);

  const spSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(spSrc, /显示顶栏小猫/);
  assert.match(spSrc, /data-skin-header-cat=/);

  const baseCss = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
  assert.match(baseCss, /\.snap-header-cat/);
  assert.match(baseCss, /\.snap-root\.is-dark \.snap-header-cat[\s\S]*?drop-shadow/);

  // Badges and non-redundant subtitles for scheme items
  const items = buildQuickSwitcherItems({
    store: {
      snapshots: [
        {
          id: 's-dup',
          name: '午龛 · 夜航船 v2',
          group: '午龛',
          charName: '午龛',
          scope: { preset: true, worldbooks: true, regex: true },
          preset: { name: '夜航船 v2' },
          worldbooks: { entries: { A: {}, B: {} } },
          regex: { global: { r1: true, r2: false }, character: { c1: true } },
        },
        {
          id: 's-note',
          name: '熊谷狩日常',
          group: '熊谷狩',
          note: '偏日常慢热',
          scope: { preset: true },
          preset: { name: '通用预设' },
        },
      ],
      bindings: { characters: {} },
      timelines: {},
    },
  }).schemeItems;

  const dup = items.find(i => i.id === 's-dup');
  assert.equal(dup.badge, '午龛');
  assert.equal(dup.subtitle, '2 本书 · 2 正则');
  assert.doesNotMatch(dup.subtitle, /夜航船/);

  const withNote = items.find(i => i.id === 's-note');
  assert.equal(withNote.badge, '熊谷狩');
  assert.equal(withNote.subtitle, '偏日常慢热');
});
