import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  WB_SORT_MODES,
  createPresetSchemeEntry,
  createWorldbookComboEntry,
  createWorldbookSchemeEntry,
  deleteLocalScheme,
  deleteWorldbookCombo,
  renameLocalScheme,
  renameWorldbookCombo,
  sanitizePresetSchemesMap,
  sanitizeWorldbookCombosList,
  sanitizeWorldbookSchemesMap,
  sortWorldbookEntries,
  summarizePresetSchemeDetail,
  summarizeWorldbookComboDetail,
  summarizeWorldbookSchemeDetail,
  upsertLocalScheme,
  upsertWorldbookCombo,
} from '../local-entry-schemes.js';
import { createEmptyStore, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { buildQuickSwitcherItems } from '../quick-switcher-model.js';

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

  // Supports both raw `identifier` and normalized `id` prompt shapes
  const prItem = createPresetSchemeEntry('日常版', [
    { identifier: 'main', name: '主系统', enabled: true },
    { id: 'nsfw', name: '附加设定', enabled: false },
  ]);
  assert.deepEqual(prItem.prompts, { main: true, nsfw: false });
  assert.deepEqual(prItem.promptNames, { main: '主系统', nsfw: '附加设定' });
  const cleanPr = sanitizePresetSchemesMap({
    '预设A': [prItem],
    __proto__: [{ id: 'bad', name: 'bad', prompts: {} }],
  });
  assert.deepEqual(Object.keys(cleanPr), ['预设A']);
  assert.deepEqual(cleanPr['预设A'][0].prompts, { main: true, nsfw: false });
  assert.deepEqual(cleanPr['预设A'][0].promptNames, { main: '主系统', nsfw: '附加设定' });

  const cleanWb = sanitizeWorldbookSchemesMap({
    '书A': [{ id: 'x', name: '旧布尔', entries: { '1': true, '2': false } }],
  });
  assert.deepEqual(cleanWb['书A'][0].entries, {
    '1': { disable: false, constant: false },
    '2': { disable: true, constant: false },
  });
});

test('worldbook combos CRUD, readable detail summaries & quick switcher integration', () => {
  const combo = createWorldbookComboEntry('战斗多书', {
    globalBooks: ['全局书A'],
    charPrimary: '主书B',
    charAdditional: ['附加书C', '主书B'],
    booksData: {
      '全局书A': [{ uid: 1, name: '通用规则', disable: false, constant: true }],
      '主书B': [{ uid: 2, name: '主角设定', disable: false, constant: false }, { uid: 3, name: '隐藏', disable: true, constant: false }],
      '附加书C': [{ uid: 4, name: '武器库', disable: false, constant: false }],
    },
  });
  assert.deepEqual(combo.charAdditional, ['附加书C']);
  let list = upsertWorldbookCombo([], combo);
  assert.equal(list.length, 1);
  list = renameWorldbookCombo(list, combo.id, '副本多书');
  assert.equal(list[0].name, '副本多书');
  const cleanList = sanitizeWorldbookCombosList(list);
  assert.equal(cleanList[0].name, '副本多书');

  const detail = summarizeWorldbookComboDetail(cleanList[0]);
  assert.equal(detail.bookCount, 3);
  assert.equal(detail.totalEnabled, 3);
  assert.equal(detail.books[0].roleLabel, '主书');
  assert.equal(detail.books[1].roleLabel, '附加');
  assert.equal(detail.books[2].roleLabel, '全局');

  const wbScheme = createWorldbookSchemeEntry('方案1', [
    { uid: 1, name: '设定A', disable: false, constant: true },
    { uid: 2, name: '设定B', disable: true, constant: false },
  ]);
  const wbDetail = summarizeWorldbookSchemeDetail(wbScheme, [
    { uid: 1, name: '设定A', disable: true, constant: true },
    { uid: 2, name: '设定B', disable: true, constant: false },
  ]);
  assert.equal(wbDetail.enabledCount, 1);
  assert.equal(wbDetail.constantCount, 1);
  assert.equal(wbDetail.diffCount, 1);
  assert.equal(wbDetail.enabledNames[0].name, '设定A');

  const prScheme = createPresetSchemeEntry('精简', [
    { id: 'p1', name: '核心指令', enabled: true },
    { id: 'p2', name: '冗余指令', enabled: false },
  ]);
  const prDetail = summarizePresetSchemeDetail(prScheme, [
    { id: 'p1', name: '核心指令', enabled: false },
    { id: 'p2', name: '冗余指令', enabled: false },
  ]);
  assert.equal(prDetail.enabledCount, 1);
  assert.equal(prDetail.diffCount, 1);
  assert.deepEqual(prDetail.enabledNames, ['核心指令']);

  const qs = buildQuickSwitcherItems({
    store: { worldbookCombos: cleanList },
  });
  assert.equal(qs.hasEntryTab, true);
  assert.equal(qs.entryGroups[0].label, '多书组合方案');
  assert.equal(qs.entryGroups[0].items[0].kind, 'wb-combo');

  list = deleteWorldbookCombo(list, combo.id);
  assert.equal(list.length, 0);
});

test('worldbookSchemes, worldbookCombos & presetSchemes stay strictly in IndexedDB (never extension_settings)', () => {
  const empty = createEmptyStore();
  assert.equal(empty.settings.wbSort, 'custom');
  assert.deepEqual(empty.worldbookSchemes, {});
  assert.deepEqual(empty.worldbookCombos, []);
  assert.deepEqual(empty.presetSchemes, {});

  const store = sanitizeStore({
    settings: { wbSort: 'orderDesc' },
    worldbookSchemes: { B: [{ id: 'w1', name: 'S1', entries: { '1': { disable: false, constant: true } } }] },
    worldbookCombos: [{ id: 'c1', name: 'Combo1', globalBooks: ['G1'], books: {} }],
    presetSchemes: { P: [{ id: 'p1', name: 'S2', prompts: { main: true } }] },
  });
  assert.equal(store.settings.wbSort, 'orderDesc');
  assert.equal(store.worldbookCombos.length, 1);

  const light = extractLightSettings(store);
  assert.equal(light.settings.wbSort, 'orderDesc');
  assert.equal('worldbookSchemes' in light, false);
  assert.equal('worldbookCombos' in light, false);
  assert.equal('presetSchemes' in light, false);

  const dbSrc = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
  assert.match(dbSrc, /worldbookSchemes: store\.worldbookSchemes/);
  assert.match(dbSrc, /worldbookCombos:/);
  assert.match(dbSrc, /presetSchemes: store\.presetSchemes/);
});

test('UI wiring for non-sticky home toolbar, header tap-to-top, WB sort, 条目方案, multi-book combos, save-all & preset save/dirty tracking', () => {
  const styleSrc = readFileSync(new URL('../chrono-polish-style.js', import.meta.url), 'utf8');
  assert.match(styleSrc, /\.snap-home-sticky-tools\s*\{\s*position:\s*static;/);
  assert.match(styleSrc, /\.snap-local-schemes-overlay\s*\{[\s\S]*?z-index:\s*120;/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /id="snap-wb-sort"/);
  assert.match(tabsSrc, /id="snap-wb-schemes-btn"/);
  assert.match(tabsSrc, /id="snap-pr-schemes-btn"/);
  assert.match(tabsSrc, /id="snap-pr-save-preset-btn"/);
  assert.match(tabsSrc, /id="snap-pr-save-as-btn"/);
  assert.match(tabsSrc, /sortWorldbookEntries\(/);
  assert.equal((tabsSrc.match(/data-open-save-snap="1"/g) || []).length, 3);

  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.match(ctSrc, /含世界书配置/);
  assert.match(ctSrc, /应用配置/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /presetDirtyCount/);
  assert.match(idxSrc, /scrollTo\(\{\s*top:\s*0,\s*behavior:\s*'smooth'\s*\}\)/);
  assert.match(idxSrc, /openWorldbookSchemesModal/);
  assert.match(idxSrc, /openPresetSchemesModal/);
  assert.match(idxSrc, /openSavePresetAsModal/);
  assert.match(idxSrc, /#snap-vs-pr-schemes-btn/);
  assert.match(idxSrc, /data-action="open-preset-schemes"/);
  assert.match(idxSrc, /onApplyWbCombo:/);
  assert.match(idxSrc, /t\.closest\('\[data-open-save-snap\]'\)/);
  assert.match(idxSrc, /const pid = p\.id \?\? p\.identifier;/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /export async function applyWorldbookComboLive/);
  assert.match(apiSrc, /st\.kind === 'worldbook-combo'/);

  const pmSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');
  assert.match(pmSrc, /\.snap-local-schemes-overlay/);
  assert.match(pmSrc, /#snap-wb-schemes-btn/);
  assert.match(pmSrc, /#snap-pr-schemes-btn/);
  assert.match(pmSrc, /#snap-vs-pr-schemes-btn/);

  const modalSrc = readFileSync(new URL('../local-entry-schemes-modal.js', import.meta.url), 'utf8');
  assert.match(modalSrc, /querySelector\?\.\('\.snap-drawer'\)\s*\|\|\s*shell\.elDrawerMain/);
  assert.match(modalSrc, /applyScheme/);
  assert.match(modalSrc, /onSchemesChange/);
  assert.match(modalSrc, /data-ls-mode="combo"/);
  assert.match(modalSrc, /data-ls-expand=/);
  assert.match(modalSrc, /id="snap-ls-save-full-btn"/);
  assert.match(modalSrc, /暂无方案，输入名称后点击「保存当前开关」即可记录当前预设开关。/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /id="snap-vs-pr-schemes-btn"/);

  // Sort select must not clip 「自定义排序」 and toolbar controls must be unified
  assert.doesNotMatch(styleSrc, /\.snap-wb-sort-select\s*\{[^}]*max-width:\s*106px/);
  assert.match(styleSrc, /\.snap-wb-sort-select\s*\{[^}]*appearance:\s*none;[^}]*padding:\s*0 28px 0 12px/);
  assert.match(styleSrc, /\.snap-tb-filter-chip\s*\{[^}]*height:\s*34px !important;[^}]*border-radius:\s*999px !important;/);
  assert.match(styleSrc, /\.snap-tb-action-btn,[\s\S]*?height:\s*32px !important;[\s\S]*?border-radius:\s*10px !important;/);

  // Secondary action buttons must not carry loud .soft class
  assert.doesNotMatch(tabsSrc, /id="snap-wb-schemes-btn"[^>]*\bsoft\b|class="[^"]*\bsoft\b[^"]*" id="snap-wb-schemes-btn"/);
  assert.doesNotMatch(tabsSrc, /class="[^"]*\bsoft\b[^"]*" id="snap-pr-schemes-btn"/);
  assert.doesNotMatch(tabsSrc, /class="[^"]*\bsoft\b[^"]*" id="snap-pr-save-as-btn"/);
});

test('inline editors enforce strict dirty-state controls and preset save persists in one step', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /export function makePresetPromptSnapshot/);
  assert.match(tabsSrc, /export function isPresetPromptDirty/);
  assert.match(tabsSrc, /export function makeWorldbookEntrySnapshot/);
  assert.match(tabsSrc, /export function isWorldbookEntryDirty/);
  assert.match(tabsSrc, /data-pr-discard="\$\{pid\}" \$\{dirty \? '' : 'hidden'\}/);
  assert.match(tabsSrc, /data-pr-save="\$\{pid\}" \$\{dirty \? '' : 'hidden'\}/);
  assert.match(tabsSrc, /data-wb-discard="\$\{k\}" \$\{dirty \? '' : 'hidden'\}/);
  assert.match(tabsSrc, /data-wb-save="\$\{k\}" \$\{dirty \? '' : 'hidden'\}/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /return \{ persisted, error \};/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /if \(dirtyCount === 0\) return;/);
  assert.match(idxSrc, /syncPresetEntryDirtyUi/);
  assert.match(idxSrc, /syncWorldbookEntryDirtyUi/);
  assert.match(idxSrc, /shell\.toast\('已保存到当前预设', 'success'\)/);
  assert.match(idxSrc, /state\.presetDirtyCount = 0;\s*(?:preserveScrollPosition\(prSave,\s*\(\) => )?renderPresetTab\(shell, state\)(?:,\s*\{[^}]*\}\))?;\s*shell\.toast\('已保存到当前预设'/);
  assert.doesNotMatch(idxSrc, /请点击上方「更新预设」/);

  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.match(ctSrc, /state\.charDescBaseline/);
  assert.match(ctSrc, /data-char-desc-save="\$\{cid\}" \$\{isDescDirty \? '' : 'hidden'\}/);

  const caSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  assert.match(caSrc, /state\.charDescBaseline = initialDesc/);
  assert.match(caSrc, /saveBtn\.hidden = !dirty/);

  const peSrc = readFileSync(new URL('../persona-editor-subpage.js', import.meta.url), 'utf8');
  assert.match(peSrc, /export function isPersonaEditorDirty/);
  assert.match(peSrc, /id="snap-pe-save-btn" \$\{peDirty \? '' : 'disabled'\}/);
  assert.match(peSrc, /btn\.disabled = !dirty;/);
});


