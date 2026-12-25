import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildQuickSwitcherItems,
  computeQuickSwitcherPosition,
  normalizeDefaultOpenMode,
} from '../quick-switcher-model.js';
import { createEmptyStore, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';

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
