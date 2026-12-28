import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  applyFrozenOrder,
  buildFrozenSessionOrder,
  buildScriptGroupBatchPayload,
  getEntityFavorites,
  getEntityRecents,
  handleLiveScriptsGroupBatchClick,
  isEntityFavorite,
  recordEntityRecent,
  renderLiveBgTileHtml,
  renderLiveThemeCardHtml,
  renderScriptGroupBatchControlsHtml,
  renderSmartThemeNameHtml,
  resetEntityMemoryCache,
  splitThemeNameForMiddleEllipsis,
  toggleEntityFavorite,
} from '../batch6-picker-helpers.js';
import {
  applyHelperScriptStatesToList,
  extractHelperScriptsFromSettings,
  flattenScriptNodes,
  groupHelperScriptsByFolder,
  mergeHelperScriptLists,
} from '../tavern-helper-scripts.js';
import { BATCH6_PICKER_SCRIPTS_POLISH_CSS } from '../styles/batch6-picker-scripts-polish.js';

test('Batch 6: unified favorites & recents across theme, background, preset, char, and persona', () => {
  resetEntityMemoryCache();
  for (const kind of ['theme', 'background', 'preset', 'char', 'persona']) {
    assert.deepEqual(getEntityFavorites(kind), []);
    const on = toggleEntityFavorite(kind, `${kind}-a`);
    assert.equal(on.starred, true);
    assert.equal(isEntityFavorite(kind, `${kind}-a`), true);
    recordEntityRecent(kind, `${kind}-b`);
    recordEntityRecent(kind, `${kind}-a`);
    assert.deepEqual(getEntityRecents(kind).slice(0, 2), [`${kind}-a`, `${kind}-b`]);
    const off = toggleEntityFavorite(kind, `${kind}-a`);
    assert.equal(off.starred, false);
    assert.equal(isEntityFavorite(kind, `${kind}-a`), false);
  }
});

test('Batch 6: smart middle-ellipsis preserves trailing version/mode suffixes without cutting them off', () => {
  const r1 = splitThemeNameForMiddleEllipsis('浅墨流年云水长卷（日间版）');
  assert.equal(r1.head, '浅墨流年云水长卷');
  assert.equal(r1.tail, '（日间版）');

  const r2 = splitThemeNameForMiddleEllipsis('云深不知处 - 青鸟殷勤');
  assert.equal(r2.head, '云深不知处');
  assert.equal(r2.tail, ' - 青鸟殷勤');

  const r3 = splitThemeNameForMiddleEllipsis('MoonlightGlass·夜间');
  assert.equal(r3.head, 'MoonlightGlass');
  assert.equal(r3.tail, '·夜间');

  const html = renderSmartThemeNameHtml('浅墨流年云水长卷（日间版）');
  assert.match(html, /snap-theme-name-head">浅墨流年云水长卷<\/span>/);
  assert.match(html, /snap-theme-name-tail">（日间版）<\/span>/);
});

test('Batch 6: active theme & background cards use accent dot without wide [当前] badge', () => {
  const themeHtml = renderLiveThemeCardHtml({
    name: '浅墨流年（日间版）',
    isSel: true,
    isHostCur: true,
    mode: 'live',
    starred: true,
  });
  assert.match(themeHtml, /snap-theme-active-dot/);
  assert.match(themeHtml, /data-live-theme-star="浅墨流年（日间版）"/);
  assert.doesNotMatch(themeHtml, />当前</);

  const bgHtml = renderLiveBgTileHtml({
    item: { name: 'sakura-night.webp' },
    isCur: true,
    starred: true,
    label: 'sakura-night',
  });
  assert.match(bgHtml, /snap-bg-active-dot/);
  assert.match(bgHtml, /data-live-bg-star="sakura-night\.webp"/);
  assert.doesNotMatch(bgHtml, />当前</);
});

test('Batch 6: session frozen ordering puts current item first on open and keeps slot stable after switching', () => {
  const all = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'];
  const frozen = buildFrozenSessionOrder(all, {
    currentKey: 'Delta',
    favoriteSet: new Set(['Beta']),
    recentList: ['Epsilon'],
  });
  assert.deepEqual(frozen, ['Delta', 'Beta', 'Epsilon', 'Alpha', 'Gamma']);

  // Switching active theme to Gamma during the same session does NOT teleport Gamma to index 0
  const afterSwitch = applyFrozenOrder(all, frozen);
  assert.deepEqual(afterSwitch, ['Delta', 'Beta', 'Epsilon', 'Alpha', 'Gamma']);
});

test('Batch 6: TavernHelper ungrouped top-level scripts are preserved in 未分组 across tree & wrapper schemas', () => {
  const mixedNodes = [
    { type: 'script', value: { id: 'top-wrapped', name: '顶层包裹脚本', enabled: true } },
    { id: 'top-plain', name: '顶层普通脚本', enabled: false },
    {
      type: 'folder',
      id: 'fld-1',
      name: '常用工具',
      scripts: [
        { id: 'in-folder-1', name: '组内脚本', enabled: true },
      ],
    },
  ];
  const flat = flattenScriptNodes(mixedNodes, []);
  assert.equal(flat.length, 3);
  const groups = groupHelperScriptsByFolder(flat);
  assert.equal(groups.length, 2);
  const ungrouped = groups.find(g => g.id === '__ungrouped__');
  assert.ok(ungrouped);
  assert.equal(ungrouped.name, '未分组');
  assert.deepEqual(ungrouped.items.map(x => x.id), ['top-wrapped', 'top-plain']);

  // Also works for object-map script containers and runtime merge
  const extracted = extractHelperScriptsFromSettings({
    tavern_helper: {
      script: {
        scripts: {
          'map-top': { name: '对象映射顶层脚本', enabled: true },
        },
      },
    },
  });
  assert.equal(extracted.global.length, 1);
  assert.equal(extracted.global[0].id, 'map-top');
  assert.equal(extracted.global[0].folderName, '');

  const merged = mergeHelperScriptLists(extracted.global, flat);
  assert.equal(merged.length, 4);

  // applyHelperScriptStatesToList updates wrapped script value nodes too
  const changed = applyHelperScriptStatesToList(mixedNodes, { 'top-wrapped': false, 'top-plain': true });
  assert.equal(changed, 2);
  assert.equal(mixedNodes[0].value.enabled, false);
  assert.equal(mixedNodes[1].enabled, true);
});

test('Batch 6: script group batch toggle enforces two-step armed off without native confirm & CSS has group spacing', async () => {
  const folder = {
    id: '__ungrouped__',
    name: '未分组',
    items: [
      { id: 's1', name: '脚本1', enabled: true },
      { id: 's2', name: '脚本2', enabled: false },
    ],
  };
  const controlsIdle = renderScriptGroupBatchControlsHtml(folder, { scope: 'global', fKey: 'live-hs::global::__ungrouped__', armedKey: '' });
  assert.match(controlsIdle, /全开/);
  assert.match(controlsIdle, /全关/);
  assert.doesNotMatch(controlsIdle, /确认全关/);

  const controlsArmed = renderScriptGroupBatchControlsHtml(folder, { scope: 'global', fKey: 'live-hs::global::__ungrouped__', armedKey: 'live-hs::global::__ungrouped__::off' });
  assert.match(controlsArmed, /确认全关/);
  assert.match(controlsArmed, /armed is-armed/);

  const payload = buildScriptGroupBatchPayload({ global: folder.items, local: [] }, 'global', ['s1', 's2'], true);
  assert.equal(payload.changedCount, 1);
  assert.equal(payload.after.global.s2, true);

  // Test two-step armed off in handleLiveScriptsGroupBatchClick
  let batchCalls = 0;
  let renderCalls = 0;
  const d = {};
  const btn = {
    dataset: {
      liveHsgBatch: 'live-hs::global::__ungrouped__',
      liveHsgScope: 'global',
      liveHsgTarget: 'off',
      liveHsgIds: 's1,s2',
      liveHsgName: '未分组',
    },
  };
  const deps = {
    shell: { getSubpage: () => d, toast: () => {} },
    state: { store: {}, tab: 'snapshots', homeSegment: 'snapshots' },
    d,
    Host: { listTavernHelperScripts: () => ({ global: [], local: [] }) },
    applyBatch: async () => { batchCalls += 1; return { ok: true, changed: true }; },
    renderResults: () => { renderCalls += 1; },
    renderSnapshotsTab: () => {},
  };
  await handleLiveScriptsGroupBatchClick(btn, deps);
  assert.equal(batchCalls, 0);
  assert.equal(d._armedGroupOff, 'live-hs::global::__ungrouped__::off');
  assert.equal(renderCalls, 1);

  await handleLiveScriptsGroupBatchClick(btn, deps);
  assert.equal(batchCalls, 1);
  assert.equal(d._armedGroupOff, '');
  clearTimeout(d._armedGroupTimer);

  // Verify CSS has 10px group spacing and neutral-at-rest danger-on-hover/armed off button
  assert.match(BATCH6_PICKER_SCRIPTS_POLISH_CSS, /gap:\s*10px/);
  assert.match(BATCH6_PICKER_SCRIPTS_POLISH_CSS, /margin-top:\s*10px/);
  assert.match(BATCH6_PICKER_SCRIPTS_POLISH_CSS, /\.snap-hs-group-off\.armed/);

  // Verify live theme/bg switch stays silent (no toast on success in drawer-subpage-actions.js)
  const actionsSrc = fs.readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  const themeBlock = actionsSrc.slice(actionsSrc.indexOf("t.closest('[data-live-select-theme]')"), actionsSrc.indexOf("t.closest('[data-live-select-bg]')"));
  assert.doesNotMatch(themeBlock, /shell\.toast\([^)]*'success'/);
});
