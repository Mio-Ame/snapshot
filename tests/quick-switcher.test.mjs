import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildEntryGuideBarHtml,
  buildQuickSwitcherItems,
  clampQuickSwitcherPos,
  computeQuickSwitcherPosition,
  normalizeDefaultOpenMode,
  normalizeLastPanelMode,
  normalizeQuickSwitcherPos,
  resolveLauncherTargetMode,
} from '../quick-switcher-model.js';
import { createEmptyStore, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { FONT_STYLES, buildSkinCssVars, createDefaultSkinSettings, sanitizeSkinSettings } from '../skin.js';
import {
  isHourglassBluePixel,
  mixHexWithWhite,
  normalizeTintHex,
  recolorHourglassPixel,
} from '../chrono-cat-tint.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('defaultOpenMode defaults to remember, tracks lastPanelMode & entryPrefGuided in extractLightSettings', () => {
  assert.equal(normalizeDefaultOpenMode(undefined), 'remember');
  assert.equal(normalizeDefaultOpenMode('invalid'), 'remember');
  assert.equal(normalizeDefaultOpenMode('remember'), 'remember');
  assert.equal(normalizeDefaultOpenMode('mini'), 'mini');
  assert.equal(normalizeDefaultOpenMode('full'), 'full');
  assert.equal(normalizeLastPanelMode('mini'), 'mini');
  assert.equal(normalizeLastPanelMode('full'), 'full');
  assert.equal(normalizeLastPanelMode('bogus'), '');

  const empty = createEmptyStore();
  assert.equal(empty.settings.defaultOpenMode, 'remember');
  assert.equal(empty.settings.lastPanelMode, '');
  assert.equal(empty.settings.entryPrefGuided, false);

  const store = sanitizeStore({
    settings: { defaultOpenMode: 'mini', lastPanelMode: 'mini', entryPrefGuided: true },
  });
  assert.equal(store.settings.defaultOpenMode, 'mini');
  assert.equal(store.settings.lastPanelMode, 'mini');
  assert.equal(store.settings.entryPrefGuided, true);
  assert.equal(extractLightSettings(store).settings.defaultOpenMode, 'mini');
  assert.equal(extractLightSettings(store).settings.lastPanelMode, 'mini');
  assert.equal(extractLightSettings(store).settings.entryPrefGuided, true);
  assert.equal(extractLightSettings(empty).settings.defaultOpenMode, 'remember');
  assert.equal(extractLightSettings(empty).settings.lastPanelMode, '');
  assert.equal(extractLightSettings(empty).settings.entryPrefGuided, false);

  // Per-entry routing: menu ALWAYS opens full; orb/edge obey 3-way pref
  assert.equal(resolveLauncherTargetMode({ source: 'menu', defaultOpenMode: 'mini', lastPanelMode: 'mini' }), 'full');
  assert.equal(resolveLauncherTargetMode({ source: 'edge', defaultOpenMode: 'remember', lastPanelMode: '' }), 'full');
  assert.equal(resolveLauncherTargetMode({ source: 'ball', defaultOpenMode: 'remember', lastPanelMode: 'mini' }), 'mini');
  assert.equal(resolveLauncherTargetMode({ source: 'edge', defaultOpenMode: 'remember', lastPanelMode: 'full' }), 'full');
  assert.equal(resolveLauncherTargetMode({ source: 'edge', defaultOpenMode: 'full', lastPanelMode: 'mini' }), 'full');
  assert.equal(resolveLauncherTargetMode({ source: 'ball', defaultOpenMode: 'mini', lastPanelMode: 'full' }), 'mini');
  assert.equal(resolveLauncherTargetMode({ source: 'edge', defaultOpenMode: 'mini', doubleTap: true }), 'full');
});

test('computeQuickSwitcherPosition docks cleanly for edge, ball, and menu on desktop & mobile', () => {
  // Desktop left edge strip (width 288-312, default 300, maxHeight 420)
  const leftEdge = computeQuickSwitcherPosition({
    source: 'edge',
    handleSide: 'left',
    anchorRect: { left: 0, top: 300, width: 22, height: 46 },
    viewport: { width: 1280, height: 800, offsetTop: 0 },
  });
  assert.equal(leftEdge.anchorClass, 'from-left');
  assert.equal(leftEdge.left, 22 + 10);
  assert.equal(leftEdge.width, 300);
  assert.equal(leftEdge.maxHeight, 420);
  assert.ok(leftEdge.top >= 12 && leftEdge.top + leftEdge.maxHeight <= 800);

  // Desktop right edge strip
  const rightEdge = computeQuickSwitcherPosition({
    source: 'edge',
    handleSide: 'right',
    anchorRect: { left: 1258, top: 300, width: 22, height: 46 },
    viewport: { width: 1280, height: 800, offsetTop: 0 },
  });
  assert.equal(rightEdge.anchorClass, 'from-right');
  assert.equal(rightEdge.left, 1258 - rightEdge.width - 10);

  const mobile = { width: 375, height: 667, offsetLeft: 25, offsetTop: 40 };
  const mobileBall = computeQuickSwitcherPosition({
    source: 'ball',
    anchorRect: { left: 325, top: 610, width: 48, height: 48 },
    viewport: mobile,
    panelHeight: 260,
  });
  assert.equal(mobileBall.width, 340);
  assert.equal(mobileBall.maxHeight, Math.round(mobile.height * 0.56));
  assert.equal(mobileBall.left, Math.round(25 + (375 - 340) / 2));
  assert.equal(mobileBall.top, 40 + (667 - 260) / 2);
  assert.equal(mobileBall.centered, true);

  // At 639px a ball against the left edge has room to dock, but phone layout still centers.
  const narrow = computeQuickSwitcherPosition({
    source: 'ball',
    anchorRect: { left: 22.25, top: 300, width: 48, height: 48 },
    viewport: { width: 639, height: 667, offsetLeft: 12.25 },
  });
  assert.equal(narrow.centered, true);
  assert.equal(narrow.left, Math.round(12.25 + (639 - 340) / 2));

  const noRoom = computeQuickSwitcherPosition({
    source: 'ball',
    anchorRect: { left: 302, top: 320, width: 64, height: 64 },
    viewport: { width: 668, height: 667 },
  });
  assert.equal(noRoom.centered, true);
  assert.equal(noRoom.width, 340);
  assert.equal(noRoom.left, 164);

  const slim = computeQuickSwitcherPosition({
    source: 'ball',
    viewport: { width: 320, height: 550, offsetLeft: 7.75 },
  });
  assert.equal(slim.width, 296);
  assert.equal(slim.left, 20);

  const desktop = { width: 1024, height: 600, offsetLeft: 30, offsetTop: 20 };
  const desktopBall = computeQuickSwitcherPosition({
    source: 'ball',
    anchorRect: { left: 600, top: 250, width: 48, height: 48 },
    viewport: desktop,
  });
  assert.equal(desktopBall.left, 600 - desktopBall.width - 10);
  assert.equal(desktopBall.centered, false);

  const captured = computeQuickSwitcherPosition({
    source: 'ball',
    captured: true,
    anchorRect: { left: 10, top: 100, width: 48, height: 48 },
    viewport: desktop,
    panelHeight: 260,
  });
  assert.equal(captured.width, 340);
  assert.equal(captured.left, 30 + (1024 - captured.width) / 2);
  assert.equal(captured.top, 20 + (600 - 260) / 2);
  assert.equal(captured.centered, true);

  const keyboardViewport = { width: 375, height: 200, offsetLeft: 25, offsetTop: 510 };
  const keyboardPanel = computeQuickSwitcherPosition({ source: 'ball', captured: true, viewport: keyboardViewport });
  assert.ok(keyboardPanel.top >= keyboardViewport.offsetTop + 10);
  assert.ok(keyboardPanel.top + keyboardPanel.maxHeight <= keyboardViewport.offsetTop + keyboardViewport.height - 10);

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
    ['pr-scheme', 'wb-scheme', 'greeting-lore'],
  );
  assert.equal(result.entryItems.find(i => i.kind === 'greeting-lore').isActive, true);

  // Without author tags or local schemes, entry tab hides automatically
  const emptyEntries = buildQuickSwitcherItems({
    store: { snapshots: [{ id: 's1', name: 'A' }], bindings: { characters: {} }, timelines: {} },
    charId: '',
  });
  assert.equal(emptyEntries.hasEntryTab, false);
});

test('Quick Switcher UI wiring across settings, header, launcher, and styles', () => {
  const spSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(spSrc, /悬浮球\/侧边栏默认打开/);
  assert.match(spSrc, /data-default-open-mode="remember"/);
  assert.match(spSrc, /data-default-open-mode="mini"/);
  assert.match(spSrc, /data-default-open-mode="full"/);

  // Inline non-modal guidance strip renders when unguided and hides when guided
  const shownHtml = buildEntryGuideBarHtml({ defaultOpenMode: 'remember', entryPrefGuided: false });
  assert.match(shownHtml, /入口默认打开/);
  assert.match(shownHtml, /data-entry-guide-mode="remember"[^>]*aria-pressed="true"/);
  assert.match(shownHtml, /data-entry-guide-mode="full"/);
  assert.match(shownHtml, /data-entry-guide-mode="mini"/);
  assert.match(shownHtml, /data-entry-guide-dismiss="1"/);
  assert.equal(buildEntryGuideBarHtml({ defaultOpenMode: 'mini', entryPrefGuided: true }), '');

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /minimize:/);
  assert.match(drawerSrc, /maximize:/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id="snap-switch-to-mini-btn"/);
  assert.match(tabsSrc, /ICONS\.minimize/);
  assert.match(tabsSrc, /buildEntryGuideBarHtml/);

  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /snap-qs-full-chev/);
  assert.match(qsSrc, /完整面板/);
  assert.match(qsSrc, /\+ 保存当前方案/);
  assert.match(qsSrc, /pointerdown.*mousedown.*touchstart.*click/);
  assert.match(qsSrc, /buildEntryGuideBarHtml/);
  assert.match(qsSrc, /data-entry-guide-mode/);
  assert.match(qsSrc, /已设为「/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /handleLauncherTrigger/);
  assert.match(idxSrc, /resolveLauncherTargetMode/);
  assert.match(idxSrc, /recordLastPanelMode/);
  assert.match(idxSrc, /restoreLastHistoryEntryLive/);
  assert.match(idxSrc, /historyLabel:/);
  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /pushSnapshotHistoryBackup/);

  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-panel/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-qs-panel/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-entry-guide/);
});

test('Quick Switcher drag position normalization, clamping, and light-config persistence', () => {
  assert.equal(normalizeQuickSwitcherPos(null), null);
  assert.equal(normalizeQuickSwitcherPos({ x: NaN, y: 10 }), null);
  assert.deepEqual(normalizeQuickSwitcherPos({ x: 120.4, y: 88.6 }), { x: 120, y: 89 });

  const clampedHigh = clampQuickSwitcherPos({ x: 9999, y: 9999 }, {
    viewport: { width: 1280, height: 800, offsetTop: 0 },
    panelWidth: 300,
    panelHeight: 300,
  });
  assert.equal(clampedHigh.left, 1280 - 300 - 12);
  assert.equal(clampedHigh.top, 800 - 300 - 12);

  const clampedLow = clampQuickSwitcherPos({ x: -200, y: -50 }, {
    viewport: { width: 375, height: 667, offsetTop: 20 },
    panelWidth: 300,
    panelHeight: 240,
  });
  assert.equal(clampedLow.left, 12);
  assert.equal(clampedLow.width, 340);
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
  assert.deepEqual(FONT_STYLES.map(f => f.id), ['mixed', 'serif']);
  assert.equal(createDefaultSkinSettings().fontStyle, 'mixed');

  const mixedSkin = buildSkinCssVars(sanitizeSkinSettings({ appearanceMode: 'light', ambientColor: '#4e6e81', useAmbientEngine: true }));
  assert.equal(mixedSkin.fontStyle, 'mixed');
  assert.match(mixedSkin.vars['--snap-font-body'], /SF Pro Text/);
  assert.doesNotMatch(mixedSkin.vars['--snap-font-body'], /Georgia/);
  assert.match(mixedSkin.vars['--snap-head-bg'], /linear-gradient/);
  assert.equal(mixedSkin.vars['--snap-head-icon-ink'], '#525B66');

  const darkSerif = buildSkinCssVars(sanitizeSkinSettings({ appearanceMode: 'dark', fontStyle: 'serif', ambientColor: '#7d7199', useAmbientEngine: true }));
  assert.equal(darkSerif.fontStyle, 'serif');
  assert.match(darkSerif.vars['--snap-font-body'], /Segoe UI.*Roboto.*Arial/);
  assert.match(darkSerif.vars['--snap-brand-font'], /Times New Roman/);
  assert.doesNotMatch(darkSerif.vars['--snap-font-body'], /Georgia/);
  assert.match(darkSerif.vars['--snap-head-bg'], /linear-gradient\(180deg, rgba\([^)]+, 0\.31\) 0%, rgba\([^)]+, 0\.20\) 100%\)/);
  assert.equal(darkSerif.vars['--snap-head-icon-ink'], '#CBD5E1');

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
  assert.match(baseCss, /\.snap-brand-en[\s\S]*?var\(--snap-brand-font, "Georgia", "New York", serif\);[\s\S]*?font-style:\s*italic;[\s\S]*?letter-spacing:\s*0\.02em;/);
  assert.match(baseCss, /\.snap-header[\s\S]*?background:\s*var\(--snap-head-bg\);/);
  assert.match(baseCss, /\.snap-dashboard-stat-value[\s\S]*?font-family:\s*var\(--snap-font-sans/);

  assert.match(CHRONO_POLISH_STYLE, /\.snap-head-actions \.snap-icon-btn[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-icon-btn[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-head[\s\S]*?background:\s*var\(--snap-head-bg\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-full-btn[\s\S]*?background:\s*var\(--snap-btn-bg\);[\s\S]*?border:\s*1px solid var\(--snap-btn-border\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-panel\.is-dragging[\s\S]*?will-change:\s*transform;/);
});

test('anti-bounce drag state machine, header cat mascot & Quick Switcher scheme differentiation', () => {
  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /panel\.classList\.add\('is-dragging'\)/);
  assert.match(qsSrc, /head\.setPointerCapture/);
  assert.match(qsSrc, /ev\.preventDefault\(\)/);
  assert.match(qsSrc, /panel\.style\.right = 'auto'/);
  assert.match(qsSrc, /void panel\.offsetWidth;/);

  // showHeaderCat default on, persists in light settings, toggles cleanly in UI
  assert.equal(createEmptyStore().settings.showHeaderCat, true);
  const offStore = sanitizeStore({ settings: { showHeaderCat: false } });
  assert.equal(offStore.settings.showHeaderCat, false);
  assert.equal(extractLightSettings(offStore).settings.showHeaderCat, false);
  assert.equal(extractLightSettings(createEmptyStore()).settings.showHeaderCat, true);

  const spSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(spSrc, /显示顶栏图标/);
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
  assert.equal(dup.subtitle, '预设 · 夜航船 v2 · 2 本书 · 2 正则');

  const withNote = items.find(i => i.id === 's-note');
  assert.equal(withNote.badge, '熊谷狩');
  assert.equal(withNote.subtitle, '预设 · 通用预设');
});

test('translucent funnel popover, QS contextual filters, entry section headers & popover-manager guard', () => {
  assert.match(CHRONO_POLISH_STYLE, /\.snap-group-popover\s*\{[\s\S]*?background:\s*rgba\(255,\s*255,\s*255,\s*0\.58\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root\.is-dark \.snap-group-popover\s*\{[\s\S]*?background:\s*rgba\(18,\s*20,\s*27,\s*0\.86\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-filters/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-section-head/);

  const pmSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');
  assert.match(pmSrc, /#snap-quick-switcher/);

  const res = buildQuickSwitcherItems({
    store: {
      snapshots: [
        { id: 's1', name: 'A1', charId: 'c1', charName: '午龛', group: '午龛', preset: { name: '主预设' }, lastUsedAt: 300 },
        { id: 's2', name: 'B1', charId: 'c2', charName: '熊谷狩', group: '熊谷狩', preset: { name: '主预设' }, lastUsedAt: 200 },
        { id: 's3', name: 'C1', charId: 'c3', charName: '窥探', group: '窥探', preset: { name: '副预设' }, lastUsedAt: 100 },
      ],
      bindings: { characters: { c1: 's1' } },
      timelines: {},
      worldbookSchemes: { '午龛主书': [{ id: 'wb1', name: '战斗开关' }] },
      presetSchemes: { '主预设': [{ id: 'pr1', name: '省流预设' }] },
    },
    charId: 'c1',
    charName: '午龛',
    activeBook: '午龛主书',
    activePreset: '主预设',
    greetingLoreIndex: {
      hasAnyScheme: true,
      items: [{ swipeIndex: 0, label: '开场 1', hasLoreScheme: true, loreUids: ['1'] }],
    },
    schemeFilter: 'auto',
  });

  assert.equal(res.activeSchemeFilter, '__char__');
  assert.deepEqual(res.schemeItems.map(i => i.id), ['s1']);
  assert.deepEqual(res.schemeFilters.slice(0, 3).map(f => f.label), ['当前角色', '当前预设', '全部']);
  assert.deepEqual(res.entryGroups.map(g => g.label), ['当前预设条目方案', '当前世界书条目方案', '作者开场白配置']);
  assert.deepEqual(res.entryFilters.map(f => f.label), ['全部', '预设 1', '世界书 1', '开场 1']);

  const byPreset = buildQuickSwitcherItems({
    store: {
      snapshots: [
        { id: 's1', name: 'A1', preset: { name: '主预设' } },
        { id: 's2', name: 'B1', preset: { name: '副预设' } },
      ],
      bindings: { characters: {} },
      timelines: {},
    },
    activePreset: '主预设',
    schemeFilter: '__preset__',
  });
  assert.deepEqual(byPreset.schemeItems.map(i => i.id), ['s1']);
});

test('chrono-cat hourglass pixel tinting selects only cool-mist blue and wires live header recolor', () => {
  assert.equal(normalizeTintHex('#B57C8A'), '#b57c8a');
  assert.equal(normalizeTintHex('#abc'), '#aabbcc');
  assert.equal(normalizeTintHex('invalid'), '#4e6e81');

  const mixed = mixHexWithWhite('#b57c8a', 0.4);
  assert.ok(mixed.r > 200 && mixed.g > 165 && mixed.b > 175);

  // Hourglass frame & pale blue glass must match
  assert.equal(isHourglassBluePixel(169, 198, 205, 255), true);
  assert.equal(isHourglassBluePixel(190, 216, 224, 255), true);
  // White cat body, pink blush, warm yellow sand, dark stroke, transparent bg must NOT match
  assert.equal(isHourglassBluePixel(255, 252, 245, 255), false);
  assert.equal(isHourglassBluePixel(248, 204, 198, 255), false);
  assert.equal(isHourglassBluePixel(242, 232, 204, 255), false);
  assert.equal(isHourglassBluePixel(58, 52, 48, 255), false);
  assert.equal(isHourglassBluePixel(169, 198, 205, 10), false);

  // Sakura pastel shifts hue toward pink (R > B) while preserving airy brightness
  const [nr, ng, nb] = recolorHourglassPixel(169, 198, 205, [0.96, 0.35, 0.72]);
  assert.ok(nr > nb && nr > ng, `expected sakura tint, got (${nr},${ng},${nb})`);
  assert.ok(nr >= 180 && nr <= 230);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /snap-header-cat[\s\S]*?Curio/);
  assert.doesNotMatch(tabsSrc, /snap-brand-name/);

  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /snap-header-cat[\s\S]*?Curio/);
  assert.doesNotMatch(qsSrc, /snap-brand-name/);
  assert.match(qsSrc, /applyBrandIconToUi/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /syncBrandIconNow\(lastResolvedAccentHex\)/);
  assert.match(idxSrc, /时匣 · Curio/);

  const baseCss = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
  assert.match(baseCss, /\.snap-brand-home\s*\{[\s\S]*?inline-flex;[\s\S]*?align-items:\s*flex-end;/);
  assert.match(baseCss, /\.snap-brand-en\s*\{[\s\S]*?font-size:\s*18\.5px;/);
});
