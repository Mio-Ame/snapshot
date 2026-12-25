import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  WB_SORT_MODES,
  createPresetSchemeEntry,
  createWorldbookSchemeEntry,
  deleteLocalScheme,
  renameLocalScheme,
  sanitizePresetSchemesMap,
  sanitizeWorldbookSchemesMap,
  sortWorldbookEntries,
  upsertLocalScheme,
} from '../local-entry-schemes.js';
import { createEmptyStore, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';

test('sortWorldbookEntries defaults to displayIndex asc with uid fallback and supports all 5 modes', () => {
  assert.deepEqual(WB_SORT_MODES.map(m => m.id), ['custom', 'orderDesc', 'orderAsc', 'titleAsc', 'enabledFirst']);

  const entries = [
    { uid: 3, name: 'B 条目', order: 50, displayIndex: 2, enabled: false },
    { uid: 1, name: 'C 条目', order: 200, displayIndex: 0, enabled: true },
    { uid: 2, name: 'A 条目', order: 100, displayIndex: null, enabled: true },
  ];

  // custom: displayIndex 0 (uid 1), displayIndex 2 (uid 3), fallback uid=2 (displayIndex 2, tie-break uid 2 < uid 3)
  assert.deepEqual(sortWorldbookEntries(entries, 'custom').map(e => e.uid), [1, 2, 3]);
  assert.deepEqual(sortWorldbookEntries(entries, 'unknown-mode').map(e => e.uid), [1, 2, 3]);
  assert.deepEqual(sortWorldbookEntries(entries, 'orderDesc').map(e => e.uid), [1, 2, 3]);
  assert.deepEqual(sortWorldbookEntries(entries, 'orderAsc').map(e => e.uid), [3, 2, 1]);
  assert.deepEqual(sortWorldbookEntries(entries, 'titleAsc').map(e => e.uid), [2, 3, 1]);
  assert.deepEqual(sortWorldbookEntries(entries, 'enabledFirst').map(e => e.uid), [1, 2, 3]);
});

test('local worldbook and preset scheme sanitizers and CRUD helpers', () => {
  const wbItem = createWorldbookSchemeEntry(' 剧情模式 ', [
    { uid: 10, enabled: true, strategyType: 'constant' },
    { uid: 11, disable: true, constant: false },
  ]);
  assert.equal(wbItem.name, '剧情模式');
  assert.deepEqual(wbItem.entries, {
    '10': { disable: false, constant: true },
    '11': { disable: true, constant: false },
  });

  let wbMap = upsertLocalScheme({}, '测试书', wbItem);
  assert.equal(wbMap['测试书'].length, 1);
  wbMap = renameLocalScheme(wbMap, '测试书', wbItem.id, '战斗模式');
  assert.equal(wbMap['测试书'][0].name, '战斗模式');
  wbMap = upsertLocalScheme(wbMap, '测试书', { ...wbItem, name: '覆盖后' });
  assert.equal(wbMap['测试书'].length, 1);
  assert.equal(wbMap['测试书'][0].name, '覆盖后');
  wbMap = deleteLocalScheme(wbMap, '测试书', wbItem.id);
  assert.equal(wbMap['测试书'], undefined);

  const prItem = createPresetSchemeEntry('日常版', [
    { identifier: 'main', enabled: true },
    { identifier: 'nsfw', enabled: false },
  ]);
  assert.deepEqual(prItem.prompts, { main: true, nsfw: false });
  const cleanPr = sanitizePresetSchemesMap({
    '预设A': [prItem],
    __proto__: [{ id: 'bad', name: 'bad', prompts: {} }],
  });
  assert.deepEqual(Object.keys(cleanPr), ['预设A']);
  assert.deepEqual(cleanPr['预设A'][0].prompts, { main: true, nsfw: false });

  const cleanWb = sanitizeWorldbookSchemesMap({
    '书A': [{ id: 'x', name: '旧布尔', entries: { '1': true, '2': false } }],
  });
  assert.deepEqual(cleanWb['书A'][0].entries, {
    '1': { disable: false, constant: false },
    '2': { disable: true, constant: false },
  });
});

test('worldbookSchemes & presetSchemes stay strictly in IndexedDB (never extension_settings)', () => {
  const empty = createEmptyStore();
  assert.equal(empty.settings.wbSort, 'custom');
  assert.deepEqual(empty.worldbookSchemes, {});
  assert.deepEqual(empty.presetSchemes, {});

  const store = sanitizeStore({
    settings: { wbSort: 'orderDesc' },
    worldbookSchemes: { B: [{ id: 'w1', name: 'S1', entries: { '1': { disable: false, constant: true } } }] },
    presetSchemes: { P: [{ id: 'p1', name: 'S2', prompts: { main: true } }] },
  });
  assert.equal(store.settings.wbSort, 'orderDesc');

  const light = extractLightSettings(store);
  assert.equal(light.settings.wbSort, 'orderDesc');
  assert.equal('worldbookSchemes' in light, false);
  assert.equal('presetSchemes' in light, false);

  const dbSrc = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
  assert.match(dbSrc, /worldbookSchemes: store\.worldbookSchemes/);
  assert.match(dbSrc, /presetSchemes: store\.presetSchemes/);
});

test('UI wiring for non-sticky home toolbar, header tap-to-top, WB sort, 条目方案, and preset save/dirty tracking', () => {
  const styleSrc = readFileSync(new URL('../chrono-polish-style.js', import.meta.url), 'utf8');
  assert.match(styleSrc, /\.snap-home-sticky-tools\s*\{\s*position:\s*static;/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id="snap-wb-sort"/);
  assert.match(tabsSrc, /id="snap-wb-schemes-btn"/);
  assert.match(tabsSrc, /id="snap-pr-schemes-btn"/);
  assert.match(tabsSrc, /id="snap-pr-save-preset-btn"/);
  assert.match(tabsSrc, /id="snap-pr-save-as-btn"/);
  assert.match(tabsSrc, /sortWorldbookEntries\(/);

  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.match(ctSrc, /含世界书配置/);
  assert.match(ctSrc, /应用配置/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /presetDirtyCount/);
  assert.match(idxSrc, /scrollTo\(\{\s*top:\s*0,\s*behavior:\s*'smooth'\s*\}\)/);
  assert.match(idxSrc, /openWorldbookSchemesModal/);
  assert.match(idxSrc, /openPresetSchemesModal/);
  assert.match(idxSrc, /openSavePresetAsModal/);
});
