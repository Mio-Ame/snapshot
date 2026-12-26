import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createEmptyStore, sanitizeStore, suggestSnapshotNames } from '../core.js';
import {
  DEFAULT_PANEL_WIDTH,
  MIN_PANEL_HEIGHT,
  MIN_PANEL_WIDTH,
  clampPanelRect,
  clearPanelGeometry,
  computeDefaultPanelRect,
  computeResizedPanelRect,
  isMobileViewport,
  loadPanelGeometry,
  normalizeLauncherMode,
  savePanelGeometry,
} from '../floating-panel.js';
import { extractLightSettings } from '../chrono-db.js';
import { buildSaveSnapshotWorldbookGroups } from '../worldbook-groups.js';
import { getDashboardRows, renderDashboard } from '../dashboard.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

test('floating panel geometry clamps bounds, keeps header reachable, resizes cleanly, and persists', () => {
  const vp = { width: 1440, height: 900, offsetTop: 0 };
  const defLeft = computeDefaultPanelRect(vp, 'left');
  assert.equal(defLeft.width, DEFAULT_PANEL_WIDTH);
  assert.equal(defLeft.x, 14);
  assert.equal(defLeft.y, 14);

  const defRight = computeDefaultPanelRect(vp, 'right');
  assert.equal(defRight.x, 1440 - DEFAULT_PANEL_WIDTH - 14);

  // Header stays inside viewport even if dragged wildly out
  const clamped = clampPanelRect({ x: 9999, y: -500, width: 200, height: 100 }, vp);
  assert.equal(clamped.width, MIN_PANEL_WIDTH);
  assert.equal(clamped.height, MIN_PANEL_HEIGHT);
  assert.equal(clamped.y, 8);
  assert.ok(clamped.x <= 1440 - 120);

  // Left-edge resize anchors rightEdge when clamping to min width
  const start = { x: 400, y: 50, width: 420, height: 600 };
  const resizedLeft = computeResizedPanelRect(start, 'left', 200, 0, vp);
  assert.equal(resizedLeft.width, MIN_PANEL_WIDTH);
  assert.equal(resizedLeft.x + resizedLeft.width, start.x + start.width);

  // Bottom-right corner resize enforces 90vw x 90vh cap
  const resizedMax = computeResizedPanelRect(start, 'bottom-right', 3000, 3000, vp);
  assert.equal(resizedMax.width, Math.floor(1440 * 0.9));
  assert.equal(resizedMax.height, Math.floor(900 * 0.9));

  // Mobile breakpoint detection
  assert.equal(isMobileViewport({ width: 390, height: 844 }), true);
  assert.equal(isMobileViewport({ width: 639, height: 800 }), true);
  assert.equal(isMobileViewport({ width: 640, height: 800 }), false);

  // Persistence round-trip
  const storage = createMemoryStorage();
  assert.equal(loadPanelGeometry(storage), null);
  assert.equal(savePanelGeometry(start, storage), true);
  assert.deepEqual(loadPanelGeometry(storage), start);
  assert.equal(clearPanelGeometry(storage), true);
  assert.equal(loadPanelGeometry(storage), null);
});

test('3-way launcherMode sanitizes properly with backwards compatibility for showHandle', () => {
  assert.equal(normalizeLauncherMode('edge'), 'edge');
  assert.equal(normalizeLauncherMode('ball'), 'ball');
  assert.equal(normalizeLauncherMode('hidden'), 'hidden');
  assert.equal(normalizeLauncherMode(undefined, false), 'hidden');
  assert.equal(normalizeLauncherMode(undefined, true), 'ball');
  assert.equal(normalizeLauncherMode('invalid', true), 'ball');

  const empty = createEmptyStore();
  assert.equal(empty.settings.launcherMode, 'ball');
  assert.equal(empty.settings.showHandle, true);

  const ball = sanitizeStore({ settings: { launcherMode: 'ball', showHandle: false } });
  assert.equal(ball.settings.launcherMode, 'ball');
  assert.equal(ball.settings.showHandle, true);

  const edge = sanitizeStore({ settings: { launcherMode: 'edge', showHandle: true } });
  assert.equal(edge.settings.launcherMode, 'edge');
  assert.equal(edge.settings.showHandle, true);

  const legacyHidden = sanitizeStore({ settings: { showHandle: false } });
  assert.equal(legacyHidden.settings.launcherMode, 'hidden');
  assert.equal(legacyHidden.settings.showHandle, false);
});

test('floating ball settings preserve legacy placement and persist normalized coordinates', () => {
  const legacy = sanitizeStore({ settings: { handleSide: 'right', handleY: 0.2 } });
  assert.equal(legacy.settings.ballSize, 48);
  assert.equal(legacy.settings.ballPosition, null);
  assert.equal(legacy.settings.ballSnap, true);
  assert.equal(legacy.settings.handleSide, 'right');
  assert.equal(legacy.settings.handleY, 0.2);

  const store = sanitizeStore({ settings: { ballSize: 72, ballPosition: { x: 1.2, y: 0.45 }, ballSnap: false } });
  const light = extractLightSettings(store).settings;
  assert.deepEqual(light.ballPosition, { x: 1, y: 0.45 });
  assert.equal(light.ballSize, 64);
  assert.equal(light.ballSnap, false);
});

test('buildSaveSnapshotWorldbookGroups orders mounted first and inherits displayMode', () => {
  const charNameMap = new Map([['wb_role_raw', ['景溯四季']]]);
  const resRole = buildSaveSnapshotWorldbookGroups({
    worldbooks: ['wb_role_raw', 'wb_global', 'wb_fav', 'wb_other'],
    mountedBooks: ['wb_role_raw'],
    charNameMap,
    globalBooks: ['wb_global'],
    pinnedBooks: ['wb_fav'],
    displayMode: 'role',
  });
  assert.deepEqual(resRole.sections.map(s => s.id), ['__mounted__', '__character__', '__global__', '__favorites__', '__other__']);
  assert.equal(resRole.sections[0].items[0].display.primary, '景溯四季');
  assert.equal(resRole.sections[0].items[0].display.subtitle, 'wb_role_raw');

  const resOrig = buildSaveSnapshotWorldbookGroups({
    worldbooks: ['wb_role_raw'],
    mountedBooks: ['wb_role_raw'],
    charNameMap,
    displayMode: 'original',
    search: 'role_raw',
    filter: '__mounted__',
  });
  assert.equal(resOrig.sections.length, 1);
  assert.equal(resOrig.sections[0].items[0].display.primary, 'wb_role_raw');
  assert.equal(resOrig.sections[0].items[0].display.subtitle, '');
});

test('unified collapse chevrons, simplified regex expansion, and 3-band Bento tiles', () => {
  // Both entry and group chevrons use > (-90deg) collapsed and v (0deg) expanded
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-entry-chev \{[^}]*transform: rotate\(-90deg\)/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-entry-wrap\.is-expanded \.snap-entry-chev \{[^}]*transform: rotate\(0deg\)/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-group-chev \{[^}]*transform: rotate\(0deg\)/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-group-box\.is-collapsed \.snap-group-chev \{[^}]*transform: rotate\(-90deg\)/);

  // Regex expanded panel removes 收起 button & uses top-right icon-only copy
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /class="snap-inline-panel is-regex-panel"/);
  assert.match(tabsSrc, /snap-rg-copy-btn/);
  assert.doesNotMatch(tabsSrc, /data-rg-close="[^"]*">收起/);

  // Bento tiles: clean 3-band layout with regex scope breakdown & zero filler words
  const rows = getDashboardRows({
    charInfo: { name: '景溯' },
    chatId: 'c1',
    currentPersona: { name: '玩家' },
    charWorldbooks: { primary: 'raw_book', additional: [] },
    dashboardWorldbookNames: ['角色-景溯四季'],
    loadedPresetName: '【宝宝我是妈妈】v0.5',
    livePresetNorm: { prompts: Array.from({ length: 81 }, () => ({ enabled: true })) },
    dashboardRegexCount: 36,
    dashboardRegexBreakdown: { global: 24, character: 12, preset: 0 },
  });
  assert.equal(rows[2].value, '1 本');
  assert.equal(rows[2].detail, '角色-景溯四季');
  assert.equal(rows[3].value, '81 条');
  assert.equal(rows[3].detail, '【宝宝我是妈妈】v0.5');
  assert.equal(rows[4].value, '36 条');
  assert.equal(rows[4].detail, '全局24 · 角色12');

  const dashHtml = renderDashboard({ dashboardRegexCount: 4, dashboardRegexBreakdown: { global: 4, character: 0, preset: 0 } });
  assert.match(dashHtml, /snap-dashboard-stat-eyebrow/);
  assert.match(dashHtml, /snap-dashboard-stat-value/);
  assert.match(dashHtml, /snap-dashboard-stat-sub/);
  assert.match(DRAWER_DESKTOP_STYLE, /grid-template-rows: auto 1fr auto/);
});

test('suggestSnapshotNames and Save Snapshot subpage never hard-truncate preset/user names', () => {
  const longPreset = '【这是一个非常非常完整的超长预设名称】v0.5.9-final';
  const res = suggestSnapshotNames({
    charName: '景溯四季',
    personaName: '玩家小满完整昵称',
    presetName: longPreset,
  });
  assert.ok(res.suggestions.some(s => s.includes(longPreset)), 'full preset name must be preserved in suggestions');

  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.doesNotMatch(subpagesSrc, /shortName\s*=/);
  assert.match(subpagesSrc, /snap-scope-grid/);
  assert.match(subpagesSrc, /snap-micro-chip/);
  assert.match(subpagesSrc, /buildSaveSnapshotWorldbookGroups/);
  assert.match(subpagesSrc, /data-launcher-mode="ball"/);
  assert.match(subpagesSrc, /id="snap-set-reset-panel-btn"/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-scope-grid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(DRAWER_BASE_STYLE, /@media|is-mobile-sheet/);
});
