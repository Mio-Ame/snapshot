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
import { createEmptyStore, createPresetDirtyTracker, normalizeNativePreset, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { buildQuickSwitcherItems } from '../quick-switcher-model.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('partial entry schemes persist just the selected targets and report live differences', () => {
  const entries = [
    { uid: 1, name: '常驻', disable: true, constant: true },
    { uid: 2, name: '普通', disable: false, constant: false },
    { uid: 3, name: '未勾选', disable: false },
  ];
  const prompts = [
    { id: 'a', name: 'A', enabled: true },
    { identifier: 'b', name: 'B', enabled: false },
    { id: 'c', name: 'C', enabled: true },
  ];
  const wb = createWorldbookSchemeEntry('局部世界书', entries, { mode: 'partial', selectedMap: { 1: true, 2: false } });
  const pr = createPresetSchemeEntry('局部预设', prompts, { mode: 'partial', selectedMap: { a: false, b: true } });
  const store = sanitizeStore(JSON.parse(JSON.stringify({
    worldbookSchemes: { Book: [wb] },
    presetSchemes: { Preset: [pr, { id: 'legacy', name: '旧方案', prompts: { c: true } }] },
  })));
  const [savedBook] = store.worldbookSchemes.Book;
  const [savedPreset, legacy] = store.presetSchemes.Preset;
  assert.equal(savedBook.mode, 'partial');
  assert.equal(savedPreset.mode, 'partial');
  assert.equal(legacy.mode, 'full');
  assert.deepEqual(savedBook.entries, { 1: { disable: false, constant: true }, 2: { disable: true, constant: false } });
  assert.deepEqual(savedPreset.prompts, { a: false, b: true });
  assert.deepEqual(summarizeWorldbookSchemeDetail(savedBook, entries).willTurnOn.map(x => x.id), ['1']);
  assert.deepEqual(summarizePresetSchemeDetail(savedPreset, prompts).willTurnOff.map(x => x.id), ['a']);
  assert.deepEqual(createPresetSchemeEntry('空局部', prompts, { mode: 'partial' }).prompts, {});
});

test('preset dirty count follows the whole saved payload and keeps newer changes', () => {
  const preset = (first, second, groupEnabled = true, content = 'Original') => normalizeNativePreset({
    prompts: [
      { identifier: 'one', enabled: first, content },
      { identifier: 'two', enabled: second },
    ],
  }, { groups: [{ id: 'one', enabled: groupEnabled }] });
  const tracker = createPresetDirtyTracker();
  const original = preset(true, true);
  tracker.track(['one', 'two'], original);
  tracker.track(['one'], original, { group: true });
  const savedFirst = preset(false, true, false, 'Edited');
  const live = preset(false, false, false, 'Edited');
  assert.equal(tracker.count(live), 3);
  assert.equal(tracker.count(live, { revision: 1, normalized: savedFirst }), 1);
  assert.equal(tracker.count(live, { revision: 2, normalized: live }), 0);
  assert.equal(tracker.count(live, { revision: 1, normalized: savedFirst }), 0);
  assert.equal(tracker.count(preset(false, false, false, 'New draft')), 1);
  assert.equal(tracker.count(live), 0);
});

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
  assert.match(CHRONO_POLISH_STYLE, /\.snap-home-sticky-tools\s*\{\s*position:\s*static;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-local-schemes-overlay\s*\{[\s\S]*?z-index:\s*var\(--z-modal-schemes\);/);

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
  const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
  const detailActionsSrc = readFileSync(new URL('../snapshot-detail-actions.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /presetDirtyCount/);
  assert.match(idxSrc, /scrollTo\(\{\s*top:\s*0,\s*behavior:\s*'smooth'\s*\}\)/);
  assert.match(toolbarSrc, /openWorldbookSchemesModal/);
  assert.match(toolbarSrc, /openPresetSchemesModal/);
  assert.match(toolbarSrc, /openSavePresetAsModal/);
  assert.match(detailActionsSrc, /#snap-vs-pr-schemes-btn/);
  assert.match(toolbarSrc, /data-action="open-preset-schemes"/);
  assert.match(idxSrc, /onApplyWbCombo:/);
  assert.match(toolbarSrc, /t\.closest\('\[data-open-save-snap\]'\)/);
  assert.match(detailActionsSrc, /const pid = p\.id \?\? p\.identifier;/);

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
  assert.doesNotMatch(modalSrc, /data-ls-expand=/);
  assert.match(modalSrc, /function schemeActions/);
  assert.doesNotMatch(modalSrc, /id="snap-ls-save-full-btn"/);
  assert.match(modalSrc, /generateAutoSchemeName/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /id="snap-vs-pr-schemes-btn"/);

  // Sort select must not clip 「自定义排序」 and toolbar controls must be unified
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /\.snap-wb-sort-select\s*\{[^}]*max-width:\s*106px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-wb-sort-select\s*\{[^}]*appearance:\s*none;[^}]*padding:\s*0 28px 0 12px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tb-filter-chip\s*\{[^}]*height:\s*34px !important;[^}]*border-radius:\s*999px !important;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tb-action-btn,[\s\S]*?height:\s*32px !important;[\s\S]*?border-radius:\s*999px;/);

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
  assert.match(apiSrc, /return \{ persisted: !!savedPreset, error, savedPreset \};/);

  const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
  const bodySrc = readFileSync(new URL('../drawer-body-actions.js', import.meta.url), 'utf8');
  assert.match(toolbarSrc, /if \(dirtyCount === 0\) return;/);
  assert.match(bodySrc, /syncPresetEntryDirtyUi/);
  assert.match(bodySrc, /syncWorldbookEntryDirtyUi/);
  assert.match(bodySrc, /shell\.toast\('已保存到当前预设', 'success'\)/);
  assert.match(bodySrc, /editActivePreset\(\[pid\], \(\) => Host\.updatePresetPrompt/);
  assert.doesNotMatch(bodySrc, /请点击上方「更新预设」/);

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



test('preset group-only scheme round-trips without changing individual prompt switches', async () => {
  const { renderSchemeVisualDetail, renderPartialPickerHtml } = await import('../local-entry-scheme-picker.js');
  const group = { id:'g', name:'柏宝箱分组', enabled:true };
  const norm = { prompts:[{id:'a',name:'A',enabled:true}],groups:[group],groupsById:{g:group},promptGroupMap:{a:'g'} };
  const item = createPresetSchemeEntry('只关组', norm.prompts, {mode:'partial', groups:JSON.parse('{"g":false,"__proto__":true,"invalid":"yes"}')});
  const saved = sanitizeStore({presetSchemes:{P:[item]}}).presetSchemes.P[0];
  assert.deepEqual(saved.prompts,{});
  assert.deepEqual(saved.groups,{g:false});
  const detail=summarizePresetSchemeDetail(saved,norm.prompts,norm);
  assert.equal(detail.groupCount,1);
  assert.equal(detail.groupDiffCount,1);
  assert.equal(detail.diffCount,0);
  assert.match(renderSchemeVisualDetail(saved.id,detail,'diff',norm),/柏宝箱分组/);
  assert.match(renderSchemeVisualDetail(saved.id,detail,'diff',norm),/当前开 → 将关闭/);
  const html=renderPartialPickerHtml({entries:norm.prompts,selectedMap:new Map(),presetNorm:norm,groupSelectedMap:new Map([['g',false]])});
  assert.match(html,/已选 0 条 · 1 组/);
  assert.match(html,/id="snap-ls-partial-clear"/);
});

test('full preset edit records explicit prompt and group target states, preserves legacy and supports a distinct copy', () => {
  const prompts=[{id:'a',name:'A',enabled:true},{id:'b',name:'B',enabled:false}];
  const edited=createPresetSchemeEntry('编辑全量',prompts,{mode:'full',selectedMap:{a:false,b:true,missing:{enabled:false,name:'旧条目'}},groups:{g:false}});
  assert.deepEqual(edited.prompts,{a:false,b:true,missing:false});
  assert.equal(edited.promptNames.missing,'旧条目');
  assert.deepEqual(edited.groups,{g:false});
  const copied=createPresetSchemeEntry('另存',prompts,{mode:'full',selectedMap:edited.prompts,groups:edited.groups});
  assert.notEqual(copied.id,edited.id);
  const store=upsertLocalScheme(upsertLocalScheme({},'P',edited),'P',copied);
  assert.equal(store.P.length,2);
  assert.equal(sanitizePresetSchemesMap({P:[{id:'old',name:'旧',prompts:{a:true}}]}).P[0].groups,undefined);
});

test('grouped picker expands on search, preserves all member counts and provides flat fallback', async () => {
  const {renderPartialPickerRows}=await import('../local-entry-scheme-picker.js');
  const entries=[{id:'a',name:'A needle',enabled:true},{id:'b',name:'B',enabled:false},{id:'c',name:'C',enabled:true}];
  const g={id:'g',name:'Group',enabled:true};
  const presetNorm={groups:[g],groupsById:{g},promptGroupMap:{a:'g',b:'g'}};
  const html=renderPartialPickerRows(entries,new Map([['a',false],['b',true]]),'needle',{presetNorm,groupFoldMap:new Map(),groupSelectedMap:new Map([['g',false]])});
  assert.match(html,/aria-expanded="true"/);
  assert.match(html,/已选 2\/2/);
  assert.match(html,/data-ls-group-target="g" aria-pressed="false"/);
  assert.match(html,/data-ls-partial-target="a"/);
  assert.doesNotMatch(html,/data-ls-partial-target="b"/);
  assert.match(renderPartialPickerRows(entries,new Map([['a',false]]),'',{mode:'full'}),/data-ls-partial-target="a" aria-pressed="false"/);
  assert.doesNotMatch(renderPartialPickerRows(entries,new Map(),'',{mode:'full'}),/data-ls-partial-check="/);
});

test('preset group application and history undo preserve group targets, with dirty tracking in both entry points', () => {
  const source=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
  assert.match(source('api.js'),/Host\.batchTogglePresetStates\(scheme\.prompts, targetGroups\)/);
  assert.match(source('api.js'),/groups: prevGroups/);
  assert.match(source('api.js'),/Host\.batchTogglePresetStates\(st\.prompts, st\.groups \|\| \{\}\)/);
  assert.match(source('index.js'),/groupIds: Object\.keys\(sc\.groups \|\| \{\}\)/);
  assert.match(source('drawer-toolbar-actions.js'),/groupIds: Object\.keys\(scheme\.groups \|\| \{\}\)/);
  assert.match(source('index.js'),/tracker\.track\(options\.groupIds, state\.currentPresetNorm, \{ group: true \}\)/);
  assert.match(source('snapshot-detail-actions.js'),/Object\.hasOwn\(savedGroups, group\.id\)/);
  assert.match(source('drawer-token-stats.js'),/state\.liveTokenStats\.approx/);
  assert.doesNotMatch(source('drawer-token-stats.js'),/state\.liveTokenStats\.isEstimated/);
});

test('Batch 3 automatic full, partial and combo names deduplicate and preset copies remain one-click',async()=>{
  const {generateAutoSchemeName,generatePresetCopyName}=await import('../local-entry-schemes.js');
  const options={now:new Date(2026,0,2,3,4).getTime()};
  const full=generateAutoSchemeName([],options);
  assert.equal(full,'全量方案 01-02 03:04');
  assert.equal(generateAutoSchemeName([full],options),full+' #2');
  assert.equal(generateAutoSchemeName([full,full+' #2'],options),full+' #3');
  assert.equal(generateAutoSchemeName([],{...options,mode:'partial',selectedNames:['顶部越狱'],count:5}),'顶部越狱等 5 条');
  assert.match(generateAutoSchemeName([],{...options,kind:'combo',count:3}),/3 本书组合/);
  assert.equal(generatePresetCopyName('Default',['Default - 副本']),'Default - 副本 2');
});

test('Batch 3 combo editor batches large books, retains switches and escapes names',async()=>{
  const {renderComboBookRows}=await import('../local-entry-scheme-picker.js');
  const combo={books:{Book:{entries:Object.fromEntries(Array.from({length:220},(_,i)=>[i,{disable:i%2===0,constant:true}])),entryNames:{0:'<普通文本>'}}}};
  const count=html=>(html.match(/data-ls-combo-entry=/g)||[]).length;
  assert.equal(count(renderComboBookRows(combo)),60);
  assert.equal(count(renderComboBookRows(combo,{limits:new Map([['Book',140]])})),140);
  assert.equal(count(renderComboBookRows(combo,{limits:new Map([['Book',Infinity]])})),220);
  assert.match(renderComboBookRows(combo),/&lt;普通文本&gt;/);
  assert.equal(combo.books.Book.entries[0].constant,true);
});

test('Task 1: secondary modals enforce 99% iOS WKWebView solid surface, >=0.96 desktop opacity, and zero dark backdrop', async () => {
  const { LAYOUT_POLISH_STYLE } = await import('../styles/layout-polish.js');
  const { SCHEME_POLISH_STYLE } = await import('../styles/scheme-polish.js');
  const { MIGRATION_POLISH_STYLE } = await import('../styles/migration-polish.js');

  // iOS WKWebView solid surface strictly scoped to .is-solid-texture (glass mode keeps L3 frosted glass)
  assert.match(LAYOUT_POLISH_STYLE, /@supports \(-webkit-touch-callout: none\)[\s\S]*?\.snap-root\.is-solid-texture \.snap-local-schemes-sheet,[\s\S]*?\.snap-root\.is-solid-texture \.snap-selector-sheet,[\s\S]*?backdrop-filter: none !important;[\s\S]*?--snap-solid/);
  // Desktop >= 0.96 opacity
  assert.match(LAYOUT_POLISH_STYLE, /\.snap-root \.snap-local-schemes-sheet,[\s\S]*?rgba\(250, 251, 254, 0\.96\)/);
  // Zero dark gray/black overlay masks on secondary modals
  assert.doesNotMatch(SCHEME_POLISH_STYLE, /\.snap-bg-picker-overlay\s*\{[^}]*rgba\(15, 23, 42, 0\.24\)/);
  assert.doesNotMatch(SCHEME_POLISH_STYLE, /\.snap-root\.is-dark \.snap-bg-picker-overlay\s*\{[^}]*0\.62/);
  assert.doesNotMatch(MIGRATION_POLISH_STYLE, /\.snap-root\.is-dark \.snap-vd-overlay\s*\{[^}]*0\.56/);
  // Zero :has()
  assert.doesNotMatch(LAYOUT_POLISH_STYLE, /:has\(/);
  assert.doesNotMatch(SCHEME_POLISH_STYLE, /:has\(/);
  assert.doesNotMatch(MIGRATION_POLISH_STYLE, /:has\(/);
});

test('Task 2: Baibai group master switch alignment, member auto-enable linkage, effective count, and no-Baibai fallback', async () => {
  const {
    computeEffectivePresetEnabledCount,
    resolveEffectivePromptOrderTargets,
  } = await import('../core.js');
  const { renderPartialPickerHtml } = await import('../local-entry-scheme-picker.js');

  const presetNorm = {
    prompts: [
      { id: 'p1', name: '规则一', enabled: true },
      { id: 'p2', name: '规则二', enabled: true },
      { id: 'p3', name: '规则三', enabled: false },
      { id: 'p4', name: '文风一', enabled: true },
      { id: 'p5', name: '独立条目', enabled: true },
    ],
    groups: [
      { id: 'g1', name: '停用分组', enabled: false, managedByMembers: false },
      { id: 'g2', name: '启用分组', enabled: true, managedByMembers: false },
    ],
    groupsById: {
      g1: { id: 'g1', name: '停用分组', enabled: false, managedByMembers: false },
      g2: { id: 'g2', name: '启用分组', enabled: true, managedByMembers: false },
    },
    promptGroupMap: { p1: 'g1', p2: 'g1', p3: 'g1', p4: 'g2' },
  };

  // 1. Effective enabled count excludes checked entries inside OFF Baibai groups
  const counts = computeEffectivePresetEnabledCount(presetNorm);
  assert.equal(counts.rawOnCount, 4);
  assert.equal(counts.effectiveOnCount, 2); // p4 (g2 ON) + p5 (ungrouped)
  assert.equal(counts.totalCount, 5);

  // 2. Fallback without Baibai groups counts all enabled prompts directly
  const noGroupNorm = { prompts: presetNorm.prompts, groups: [], groupsById: {}, promptGroupMap: {} };
  const noGroupCounts = computeEffectivePresetEnabledCount(noGroupNorm);
  assert.equal(noGroupCounts.effectiveOnCount, 4);
  assert.equal(noGroupCounts.rawOnCount, 4);

  // 3. Closing a Baibai group forces native prompt_order false while saving check memory
  const closedRes = resolveEffectivePromptOrderTargets(presetNorm, {}, { g2: false });
  assert.equal(closedRes.effectivePromptOrder.p4, false);
  assert.equal(closedRes.memoryUpdates.p4, true);

  // 4. Re-opening a Baibai group restores remembered check memory into prompt_order
  const reopenedRes = resolveEffectivePromptOrderTargets(presetNorm, {}, { g1: true }, { p1: true, p2: true, p3: false });
  assert.equal(reopenedRes.effectivePromptOrder.p1, true);
  assert.equal(reopenedRes.effectivePromptOrder.p2, true);
  assert.equal(reopenedRes.effectivePromptOrder.p3, false);

  // 5. Conflict linkage: manually enabling a member inside an OFF Baibai group auto-enables the group master switch
  const linkedRes = resolveEffectivePromptOrderTargets(presetNorm, { p3: true }, {});
  assert.equal(linkedRes.effectiveGroupMap.g1, true);
  assert.equal(linkedRes.effectivePromptOrder.p3, true);

  // 6. UI badge for OFF group NEVER shows "开 2/3"; shows "已停用 · 2/3" and effective top count "已开 2/5"
  const selMap = new Map([['p1', true], ['p2', true], ['p3', false], ['p4', true], ['p5', true]]);
  const grpMap = new Map([['g1', false], ['g2', true]]);
  const htmlFull = renderPartialPickerHtml({
    entries: presetNorm.prompts,
    selectedMap: selMap,
    query: '',
    mode: 'full',
    presetNorm,
    groupSelectedMap: grpMap,
  });
  assert.match(htmlFull, /已开 2\/5/);
  assert.match(htmlFull, /已停用 · 2\/3/);
  assert.doesNotMatch(htmlFull, />开 2\/3</);
  assert.match(htmlFull, />全部开启</);
  assert.match(htmlFull, />全部关闭</);

  // 7. With search query, button labels clarify scope as 筛选全开 / 筛选全关
  const htmlFiltered = renderPartialPickerHtml({
    entries: presetNorm.prompts,
    selectedMap: selMap,
    query: '规则',
    mode: 'full',
    presetNorm,
    groupSelectedMap: grpMap,
  });
  assert.match(htmlFiltered, />筛选全开</);
  assert.match(htmlFiltered, />筛选全关</);

  // 8. Without Baibai groups, picker falls back cleanly with full effective count
  const htmlNoGroup = renderPartialPickerHtml({
    entries: presetNorm.prompts,
    selectedMap: selMap,
    query: '',
    mode: 'full',
    presetNorm: noGroupNorm,
  });
  assert.match(htmlNoGroup, /已开 4\/5/);
});
