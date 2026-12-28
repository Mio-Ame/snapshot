import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_VERSION,
  clampHandleY,
  computeHandleTopPx,
  analyzeEntryTags,
  analyzePresetMigration,
  applyPersonaMergeToVersions,
  applyPresetMigrationToSnapshots,
  buildCleanCopyText,
  buildPersonaMergePlan,
  buildPresetRenderNodes,
  buildPresetSyncOverrideTree,
  buildReleaseVersionToNativePayload,
  buildSnapshotPresetInspectModel,
  canUseExternalOrganizer,
  computeLineDiff,
  createEmptyStore,
  detectProliferatedPersonas,
  escapeHtml,
  exportStoreJson,
  extractPersonaBaseName,
  extractPresetGroups,
  filterAndSortPersonas,
  formatTimeShort,
  formatWorldbookDisplay,
  groupCharactersForView,
  groupWorldbooksByOrganizer,
  inferThemeFromTextColor,
  inspectSnapshotHealth,
  inspectTagHygiene,
  isBuiltinModuleEnabled,
  isExtensionEnabled,
  markStoreOnWorldbookDeleted,
  migrateStoreOnWorldbookRename,
  normalizeNativePreset,
  normalizePresetLabel,
  normalizeText,
  parseImportJson,
  pickActivePromptOrder,
  resolveBindingForContext,
  restorePersonaMergeVersions,
  sanitizeBoolMap,
  sanitizePlainMap,
  sanitizeStore,
  sanitizeStringMap,
  suggestSnapshotNames,
  toOpaqueColor,
  uid,
} from '../core.js';

import {
  CUSTOM_CSS_TEMPLATE,
  SKIN_PRESETS,
  SKIN_PRESET_IDS,
  applyPresetToSkin,
  buildSkinCssVars,
  createDefaultSkinSettings,
  exportCssProfilesJson,
  parseCssProfilesJson,
  sanitizeSkinSettings,
} from '../skin.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { ICONS } from '../drawer.js';
import { renderSnapshotCharSwitchOption } from '../snapshot-char-switch.js';
import { renderPersonaDiffSubpage } from '../persona-diff-subpage.js';
import { renderCharTab, renderUserTab } from '../card-tabs.js';

test('constants & basic text utilities (APP_VERSION, handle helpers, uid, normalizeText, escapeHtml)', () => {
  assert.equal(APP_VERSION, '1.0.0');
  assert.equal(clampHandleY(9), 0.92);
  assert.equal(clampHandleY(-2), 0.06);
  assert.equal(clampHandleY('bad'), 0.38);
  assert.equal(computeHandleTopPx(0.38, 800, 46), Math.round(800 * 0.38 - 23));

  const id1 = uid();
  const id2 = uid('snap');
  assert.ok(id1.startsWith('id_'));
  assert.ok(id2.startsWith('snap_'));
  assert.notEqual(id1, id2);

  assert.equal(normalizeText(null), '');
  assert.equal(normalizeText(undefined), '');
  assert.equal(normalizeText('ＡＢＣ\u200B\uFEFFDef'), 'abcdef');

  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(`<div a="1" b='2'>&</div>`), '&lt;div a=&quot;1&quot; b=&#39;2&#39;&gt;&amp;&lt;/div&gt;');
});

test('createEmptyStore & map sanitizers prevent prototype pollution', () => {
  const empty = createEmptyStore();
  assert.equal(empty.version, 1);
  assert.equal(empty.settings.showHandle, true);
  assert.equal(empty.settings.handleSide, 'left');
  assert.equal(empty.settings.handleY, 0.38);
  assert.deepEqual(empty.settings.defaultSnapshotScope, {
    charVersion: true,
    persona: true,
    worldbooks: true,
    preset: true,
    regex: true,
    api: true,
    reasoning: true,
  });
  assert.deepEqual(empty.snapshots, []);

  assert.deepEqual(sanitizePlainMap(null), {});
  assert.deepEqual(sanitizePlainMap(['a']), {});
  const malicious = JSON.parse('{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","ok":123}');
  const plain = sanitizePlainMap(malicious);
  assert.equal(Object.getOwnPropertyDescriptor(plain, '__proto__'), undefined);
  assert.equal(Object.getOwnPropertyDescriptor(plain, 'constructor'), undefined);
  assert.equal(Object.getOwnPropertyDescriptor(plain, 'prototype'), undefined);
  assert.equal(plain.ok, 123);

  const bools = sanitizeBoolMap(JSON.parse('{"__proto__":true,"a":true,"b":false,"c":"true","d":1,"e":null}'));
  assert.deepEqual(bools, { a: true, b: false });

  const strs = sanitizeStringMap(JSON.parse('{"__proto__":"x","a":"  世界书A  ","b":"","c":123,"long":"123456"}'), 4);
  assert.deepEqual(strs, { a: '世界书A', long: '1234' });
});

test('sanitizeStore, exportStoreJson & parseImportJson validate, clamp, prune & round-trip', () => {
  const invalidStore = sanitizeStore('not-an-object');
  assert.equal(invalidStore.version, 1);
  assert.equal(invalidStore.snapshots.length, 0);

  const raw = {
    settings: {
      autoApplyBindings: false,
      showHandle: false,
      presetGroupsDefaultCollapsed: false,
      handleSide: 'right',
      handleY: 9.9,
      pinnedWorldbooks: [' 世界书A ', '', '世界书A', '世界书B'],
    },
    personaVersions: {
      'user1.png': [{ id: 'pv1', name: 'A'.repeat(80), displayName: ' 主角甲 ', description: '设定', lorebook: '世界书A', updatedAt: 100 }],
    },
    snapshots: [
      {
        id: 'snap_1',
        name: 'N'.repeat(80),
        group: 'G'.repeat(50),
        note: 'M'.repeat(160),
        scope: { persona: true, worldbooks: true, preset: true, regex: true, api: true },
        persona: { avatarId: 'user1.png', name: '主角甲', description: '正文', lorebook: '世界书A' },
        worldbooks: {
          global: ['世界书A'],
          char: { primary: '世界书B', additional: ['世界书C'] },
          chat: '世界书D',
          entries: { 世界书A: { '0': true, bad: 'x' } },
          deletedBooks: ['已删书', '已删书', ''],
        },
        preset: {
          name: '预设V1',
          prompts: { p1: true },
          groups: { g1: false },
          promptNames: { p1: '开场设定' },
          groupNames: { g1: '核心组' },
        },
        regex: { global: { r1: true }, character: {}, preset: {} },
        api: { profileId: 'prof_1', profileName: '配置甲', source: 'openai', model: 'model-1', customUrl: 'U'.repeat(300) },
      },
    ],
    bindings: {
      chats: { chat_1: 'snap_1', chat_orphan: 'snap_missing' },
      characters: { 'char_a.png': 'snap_1', 'char_b.png': 'snap_missing' },
    },
  };

  const clean = sanitizeStore(raw);
  assert.equal(clean.settings.showHandle, false);
  assert.equal(clean.settings.handleSide, 'right');
  assert.equal(clean.settings.handleY, 0.92);
  assert.deepEqual(clean.settings.pinnedWorldbooks, ['世界书A', '世界书B']);
  assert.equal(clean.personaVersions['user1.png'][0].name.length, 60);
  assert.equal(clean.snapshots[0].name.length, 60);
  assert.equal(clean.snapshots[0].group.length, 30);
  assert.equal(clean.snapshots[0].note.length, 120);
  assert.equal(clean.snapshots[0].api.customUrl.length, 240);
  assert.deepEqual(clean.snapshots[0].worldbooks.entries, { 世界书A: { '0': true } });
  assert.deepEqual(clean.snapshots[0].worldbooks.deletedBooks, ['已删书']);
  assert.deepEqual(clean.bindings.chats, { chat_1: 'snap_1' });
  assert.deepEqual(clean.bindings.characters, { 'char_a.png': 'snap_1' });

  const json = exportStoreJson(clean);
  const parsed = JSON.parse(json);
  assert.equal(parsed.format, 'snapshot-ext-v1');
  assert.equal(parsed.version, 1);

  const reimported = parseImportJson(json);
  assert.equal(reimported.snapshots[0].id, 'snap_1');

  const v1Raw = JSON.stringify({ version: 1, snapshots: [{ id: 's1', name: '新快照' }] });
  assert.equal(parseImportJson(v1Raw).snapshots[0].id, 's1');

  assert.throws(() => parseImportJson('{bad'), /JSON 格式无效/);
  assert.throws(() => parseImportJson('[]'), /结构无效/);
  assert.throws(() => parseImportJson('{"foo":1}'), /时匣 · Curio/);
});

test('pickActivePromptOrder, extractPresetGroups & normalizeNativePreset handle generic extensions and markers', () => {
  assert.deepEqual(pickActivePromptOrder(null), []);
  const order = pickActivePromptOrder([
    { character_id: 100000, order: [{ identifier: 'old', enabled: false }] },
    { character_id: 100001, order: [{ identifier: 'p1', enabled: true }, { identifier: 'p2', enabled: false }] },
  ]);
  assert.equal(order[0].identifier, 'p1');

  const preset = {
    prompts: [
      { identifier: 'p1', name: '系统设定', role: 'system', content: '规则正文' },
      { identifier: 'p2', name: '聊天记录占位', role: 'system', marker: true, content: 'ignored' },
      { identifier: 'p3', name: '用户提示', role: 'user', content: '补充' },
    ],
    prompt_order: [
      {
        character_id: 100001,
        order: [
          { identifier: 'p1', enabled: true },
          { identifier: 'p2', enabled: true },
          { identifier: 'p2', enabled: false }, // duplicate skipped
          { identifier: 'p3', enabled: false },
          { identifier: 'missing_def', enabled: true },
        ],
      },
    ],
    extensions: {
      customGroupPlugin: {
        presetPromptGroups: {
          groups: [
            { id: 'g1', name: '核心规则组', enabled: true, collapsed: false },
            { id: '', name: '无效组' },
          ],
          prompts: {
            p1: { groupId: 'g1' },
            p3: { groupId: 'missing_group' },
          },
        },
      },
    },
  };

  const extracted = extractPresetGroups(preset, null, null);
  assert.equal(extracted.groups.length, 1);
  assert.equal(extracted.groups[0].collapsed, false);
  assert.deepEqual(extracted.promptGroupMap, { p1: 'g1' });

  // runtimeState takes precedence over preset extensions & fallbackPreset
  const runtimeOverride = {
    groups: [{ id: 'g_rt', name: '运行时组', enabled: false }],
    prompts: { p3: { groupId: 'g_rt' } },
  };
  const rtExtracted = extractPresetGroups(preset, runtimeOverride, null);
  assert.equal(rtExtracted.groups[0].id, 'g_rt');
  assert.equal(rtExtracted.groups[0].enabled, false);
  assert.equal(rtExtracted.groups[0].collapsed, false);
  assert.deepEqual(rtExtracted.promptGroupMap, { p3: 'g_rt' });

  const norm = normalizeNativePreset(preset, null, null);
  assert.equal(norm.prompts.length, 3);
  assert.equal(norm.prompts[1].marker, true);
  assert.equal(norm.prompts[1].content, undefined);

  // Fallback to rawPreset.prompts when prompt_order is empty
  const noOrderNorm = normalizeNativePreset({
    prompts: [{ identifier: 'x1', name: '直读项', content: 'hello' }],
    extensions: { presetPromptGroups: { groups: [{ id: 'gx', name: '直属组', collapsed: true }], prompts: { x1: { groupId: 'gx' } } } },
  });
  assert.equal(noOrderNorm.prompts.length, 1);
  assert.equal(noOrderNorm.prompts[0].enabled, true);
  assert.equal(noOrderNorm.groups[0].collapsed, true);
  assert.equal(normalizeNativePreset(null).prompts.length, 0);
});

test('buildPresetRenderNodes & buildSnapshotPresetInspectModel overlay groups and effective state', () => {
  const norm = {
    prompts: [
      { id: 'p1', name: '主线规则', enabled: true, role: 'system', marker: false, content: '详细设定' },
      { id: 'p2', name: '补充规则', enabled: false, role: 'system', marker: false, content: '次要内容' },
      { id: 'p3', name: '独立项', enabled: true, role: 'user', marker: false, content: '独立正文' },
      { id: 'p4', name: '新加条目', enabled: true, role: 'system', marker: false, content: '新增' },
    ],
    groups: [
      { id: 'g1', name: '核心分组', enabled: true, collapsed: true },
    ],
    groupsById: {
      g1: { id: 'g1', name: '核心分组', enabled: true, collapsed: true },
    },
    promptGroupMap: { p1: 'g1', p2: 'g1' },
  };

  const renderedAll = buildPresetRenderNodes(norm, {});
  assert.equal(renderedAll.hasGroups, true);
  assert.equal(renderedAll.nodes.length, 3);
  assert.equal(renderedAll.nodes[0].type, 'group');
  assert.equal(renderedAll.nodes[0].enabledCount, 1);

  const byGroupName = buildPresetRenderNodes(norm, { search: '核心分组' });
  assert.equal(byGroupName.nodes.length, 1);
  assert.equal(byGroupName.nodes[0].items.length, 2);
  assert.equal(byGroupName.nodes[0].forceExpand, true);

  const onlyOn = buildPresetRenderNodes(norm, { onlyOn: true });
  assert.equal(onlyOn.nodes[0].items.length, 1);

  const inspect = buildSnapshotPresetInspectModel(
    {
      prompts: { p1: true, p2: false, p3: true, deleted_p: true },
      groups: { g1: false },
    },
    norm,
    {},
  );
  assert.deepEqual(inspect.missingIds, ['deleted_p']);
  assert.equal(inspect.powerOffGroupCount, 1);
  // p3 (on) + p4 (unrecorded, live enabled=true) are effectiveOn; p1 selfOn=true but group g1=false -> effectiveOn=false
  assert.equal(inspect.effectiveOnTotal, 2);
  const g1Node = inspect.nodes.find(n => n.type === 'group');
  assert.equal(g1Node.items[0].effectiveOn, false);
  assert.equal(g1Node.items[0].statusNote, '整组已关');
  const p4Node = inspect.nodes.find(n => n.type === 'prompt' && n.prompt.id === 'p4');
  assert.equal(p4Node.prompt.statusNote, '新增未记录');

  const inspectOnlyOn = buildSnapshotPresetInspectModel(
    { prompts: { p1: true, p2: false, p3: true }, groups: { g1: false } },
    norm,
    { onlyOn: true },
  );
  assert.equal(inspectOnlyOn.nodes.some(n => n.type === 'group'), false);
});

test('analyzeEntryTags & inspectTagHygiene ignore EJS/comments/void tags and flag unclosed/duplicate wrappers', () => {
  const tags = analyzeEntryTags('<!-- <unclosed> --><% if (x) { %><br><hr/><img src="x"><角色设定><状态>ok</角色设定>');
  assert.deepEqual(tags.unclosed, ['状态']);
  assert.deepEqual(tags.topWrappers, ['角色设定']);

  const stray = analyzeEntryTags('<a>ok</a></多余>');
  assert.deepEqual(stray.unclosed, ['/多余']);

  assert.deepEqual(analyzeEntryTags('<div data-x="a/>b">unclosed'), {
    unclosed: ['div'],
    topWrappers: ['div'],
  });
  assert.deepEqual(analyzeEntryTags('<tag attr=">"/>'), {
    unclosed: [],
    topWrappers: [],
  });
  assert.deepEqual(analyzeEntryTags('<自定义 />'), {
    unclosed: [],
    topWrappers: [],
  });
  assert.deepEqual(analyzeEntryTags('a < b && c > d'), {
    unclosed: [],
    topWrappers: [],
  });
  assert.deepEqual(analyzeEntryTags('好感度 < 50 && 进度 > 10'), {
    unclosed: [],
    topWrappers: [],
  });

  const hygiene = inspectTagHygiene([
    { uid: 1, enabled: true, content: '<设定块>甲</设定块>' },
    { uid: 2, enabled: true, content: '<设定块><未闭合>乙</设定块>' },
    { uid: 3, enabled: false, content: '<设定块><忽略关闭>' },
  ]);
  assert.equal(hygiene.unclosedCount, 1);
  assert.equal(hygiene.duplicateTags.length, 1);
  assert.equal(hygiene.duplicateTags[0].count, 2);
  assert.deepEqual(hygiene.byUid['2'].unclosed, ['未闭合']);
  assert.equal(hygiene.byUid['3'], undefined);
});

test('computeLineDiff handles empty, identical, edits, CRLF & large-input linear fallback', () => {
  assert.deepEqual(computeLineDiff('', ''), []);
  assert.deepEqual(computeLineDiff('甲\r\n乙', '甲\n丙'), [
    { type: 'same', text: '甲' },
    { type: 'del', text: '乙' },
    { type: 'add', text: '丙' },
  ]);

  const bigA = Array.from({ length: 420 }, (_, i) => `row-${i}`).join('\n');
  const bigB = Array.from({ length: 420 }, (_, i) => (i === 10 ? 'row-changed' : `row-${i}`)).join('\n');
  const bigDiff = computeLineDiff(bigA, bigB);
  assert.ok(bigDiff.some(d => d.type === 'del' && d.text === 'row-10'));
  assert.ok(bigDiff.some(d => d.type === 'add' && d.text === 'row-changed'));
});

test('extractPersonaBaseName & detectProliferatedPersonas group suffix variants and surname-swap pairs', () => {
  assert.equal(extractPersonaBaseName(''), '');
  assert.equal(extractPersonaBaseName('主角甲 (测试)'), '主角甲');
  assert.equal(extractPersonaBaseName('主角甲_现代版'), '主角甲');
  assert.equal(extractPersonaBaseName('主角甲2'), '主角甲');
  assert.equal(extractPersonaBaseName('123'), '123');

  const groups = detectProliferatedPersonas([
    { avatar_id: 'a1.png', name: '主角甲' },
    { avatar_id: 'a2.png', name: '主角甲_校园' },
    { avatar_id: 'b1.png', name: '池清涟' },
    { avatar_id: 'b2.png', name: '宋清涟' },
    { avatar_id: 'b3.png', name: '赵清涟' },
    { avatar_id: 'd1.png', name: '星野遥', description: '是一名来自东京郊外的高中二年级女生，性格安静内敛，喜欢在黄昏的天台阅读推理小说，随身带着一只旧银色怀表和笔记本。' },
    { avatar_id: 'd2.png', name: '白石奈', description: '是一名来自东京郊外的高中二年级女生，性格安静内敛，喜欢在黄昏的天台阅读推理小说，随身带着一只旧银色怀表。' },
    { avatar_id: 'e1.png', name: '林月', description: '英文名：Aurelia\n喜欢喝红茶。' },
    { avatar_id: 'e2.png', name: '苏晚', description: '英文名: Aurelia\n在海边长大。' },
    { avatar_id: 'c1.png', name: '路人丙', description: '完全不同的背景故事。' },
    { name: '缺ID项' },
  ]);
  assert.equal(groups.length, 4);

  const sameGrp = groups.find(g => g.kind === 'same-name' && g.baseName === '主角甲');
  assert.ok(sameGrp);
  assert.equal(sameGrp.chipLabel, '同名 · 主角甲');
  assert.equal(sameGrp.items.length, 2);
  assert.equal(sameGrp.hitById['a1.png'].label, '同名');

  const suffixGrp = groups.find(g => g.kind === 'same-suffix' && g.baseName === '清涟');
  assert.ok(suffixGrp);
  assert.equal(suffixGrp.chipLabel, '同后两字 · 清涟');
  assert.equal(suffixGrp.items.length, 3);
  assert.equal(suffixGrp.hitById['b2.png'].label, '同后两字');

  const simGrp = groups.find(g => g.kind === 'similar-desc' && g.items.some(x => x.avatar_id === 'd1.png'));
  assert.ok(simGrp);
  assert.match(simGrp.chipLabel, /^内容相似 · /);
  assert.match(simGrp.hitById['d1.png'].label, /^相似 \d+%$/);

  const aliasGrp = groups.find(g => g.kind === 'similar-desc' && g.items.some(x => x.avatar_id === 'e1.png'));
  assert.ok(aliasGrp);
  assert.equal(aliasGrp.hitById['e1.png'].label, '同别名');
});

test('resolveBindingForContext, buildCleanCopyText, formatTimeShort, toOpaqueColor & inferThemeFromTextColor', () => {
  const bindings = { chats: { chat_1: 'snap_chat' }, characters: { 'char_a.png': 'snap_char' } };
  assert.equal(resolveBindingForContext(null, 'chat_1', 'char_a.png'), null);
  assert.deepEqual(resolveBindingForContext(bindings, 'chat_1', 'char_a.png'), { snapshotId: 'snap_chat', source: 'chat' });
  assert.deepEqual(resolveBindingForContext(bindings, 'chat_2', 'char_a.png'), { snapshotId: 'snap_char', source: 'character' });
  assert.equal(resolveBindingForContext(bindings, 'chat_2', 'char_b.png'), null);

  assert.equal(
    buildCleanCopyText([
      { enabled: true, content: '  第一条  ' },
      { enabled: false, content: '关闭条' },
      { enabled: true, content: '   ' },
      { enabled: true, content: '第二条' },
    ]),
    '第一条\n\n第二条',
  );

  assert.equal(formatTimeShort(0), '');
  assert.equal(formatTimeShort(NaN), '');
  const ts = new Date(2026, 2, 5, 8, 7).getTime();
  assert.equal(formatTimeShort(ts), '03-05 08:07');

  assert.equal(toOpaqueColor('rgba(20, 26, 40, 0.5)', '#191a1d'), 'rgb(23, 26, 35)');
  assert.equal(toOpaqueColor('transparent', '#f6f6f3'), 'rgb(246, 246, 243)');
  assert.equal(toOpaqueColor('#ffffff', '#191a1d'), 'rgb(255, 255, 255)');

  assert.equal(inferThemeFromTextColor('rgb(230, 230, 230)', true), 'light');
  assert.equal(inferThemeFromTextColor('rgb(230, 230, 230)', 'rgba(240, 240, 240, 0.8)'), 'light');
  assert.equal(inferThemeFromTextColor('rgb(30, 30, 30)', 'rgba(20, 20, 20, 0.8)'), 'dark');
  assert.equal(inferThemeFromTextColor('rgb(20, 20, 20)'), 'light');
  assert.equal(inferThemeFromTextColor('rgb(240, 240, 240)'), 'dark');
  assert.equal(inferThemeFromTextColor('unknown'), 'light');
});

test('formatWorldbookDisplay & groupWorldbooksByOrganizer honor organizer settings & fallbacks', () => {
  const org = {
    groups: [
      { id: 'g1', name: '常用设定', color: '#4d856b' },
      { id: 'g_hide', name: '归档设定', color: '#888888' },
    ],
    assignments: {
      世界书A: 'g1',
      世界书B: 'g_hide',
    },
    aliases: {
      世界书A: '主线世界观',
    },
    cachedCharBindings: {
      'char_a.png': { name: '角色甲', primary: '世界书C', extra: ['世界书D'] },
    },
    globalHiddenGroupIds: ['g_hide'],
    editorHiddenGroupIds: [],
    charBookTitleMode: 'char_with_sub',
    aliasTitleMode: 'alias_with_sub',
  };

  const map = new Map([['世界书C', ['角色甲']]]);
  assert.deepEqual(formatWorldbookDisplay('世界书A', org, map), {
    primary: '主线世界观',
    subtitle: '世界书A',
    isCharLabel: false,
  });
  assert.deepEqual(formatWorldbookDisplay('世界书C', org, map), {
    primary: '角色甲',
    subtitle: '世界书C',
    isCharLabel: true,
  });
  assert.deepEqual(formatWorldbookDisplay('世界书C', { charBookTitleMode: 'char_only' }, map), {
    primary: '角色甲',
    subtitle: '',
    isCharLabel: true,
  });
  assert.deepEqual(formatWorldbookDisplay('世界书E', org, map), {
    primary: '世界书E',
    subtitle: '',
    isCharLabel: false,
  });

  const grouped = groupWorldbooksByOrganizer(
    ['世界书A', '世界书B', '世界书C', '世界书E'],
    org,
    {
      pinned: ['世界书E'],
      globals: ['世界书A'],
      charBooks: ['世界书C'],
      liveCharBookMap: { 世界书E: ['角色乙'] },
    },
  );
  assert.equal(grouped.hasOrganizer, true);
  assert.equal(grouped.sections[0].id, '__pinned__');
  const hiddenSec = grouped.sections.find(s => s.id === 'g_hide');
  assert.equal(hiddenSec.isExcluded, true);
  assert.equal(hiddenSec.defaultCollapsed, true);
  assert.ok(grouped.sections.some(s => s.id === '__char__'));
});

test('migrateStoreOnWorldbookRename, markStoreOnWorldbookDeleted & inspectSnapshotHealth (including char & chat)', () => {
  const store = {
    settings: { pinnedWorldbooks: ['世界书A', '世界书B'] },
    personaVersions: { 'u1.png': [{ id: 'pv1', lorebook: '世界书A' }] },
    snapshots: [
      {
        id: 's1',
        name: '快照1',
        scope: { persona: true, worldbooks: true, preset: true, api: true },
        persona: { avatarId: 'u1.png', name: '主角甲', lorebook: '世界书A' },
        worldbooks: {
          global: ['世界书A'],
          char: { primary: '世界书C', additional: ['世界书A', '世界书D'] },
          chat: '世界书E',
          entries: { 世界书A: { '1': true } },
          deletedBooks: ['世界书A'],
        },
        preset: { name: '预设V1', prompts: { p1: true } },
        api: { profileId: 'api1', profileName: '接口甲' },
      },
    ],
  };

  const renRes = migrateStoreOnWorldbookRename(store, '世界书A', '世界书A新');
  assert.deepEqual(renRes, { changed: true, affectedSnapshots: 1 });
  assert.deepEqual(store.settings.pinnedWorldbooks, ['世界书A新', '世界书B']);
  assert.equal(store.personaVersions['u1.png'][0].lorebook, '世界书A新');
  assert.equal(store.snapshots[0].persona.lorebook, '世界书A新');
  assert.deepEqual(store.snapshots[0].worldbooks.global, ['世界书A新']);
  assert.deepEqual(store.snapshots[0].worldbooks.char.additional, ['世界书A新', '世界书D']);
  assert.ok(store.snapshots[0].worldbooks.entries['世界书A新']);
  assert.deepEqual(store.snapshots[0].worldbooks.deletedBooks, []);

  const delRes = markStoreOnWorldbookDeleted(store, ['世界书A新', '世界书E']);
  assert.deepEqual(delRes, { changed: true, affectedSnapshots: 1 });
  assert.deepEqual(store.settings.pinnedWorldbooks, ['世界书B']);
  assert.deepEqual(store.snapshots[0].worldbooks.deletedBooks, ['世界书A新', '世界书E']);

  const health = inspectSnapshotHealth(store.snapshots[0], {
    personas: [],
    worldbooks: ['世界书D'], // missing 世界书A新, 世界书C (char.primary), 世界书E (chat)
    presets: ['预设V1'],
    presetNorm: { prompts: [{ id: 'p2', enabled: true }] },
    apiProfiles: [],
  });
  assert.equal(health.hasBlockingIssues, true);
  assert.equal(health.missingPersona.name, '主角甲');
  assert.deepEqual(health.missingWorldbooks.sort(), ['世界书A新', '世界书C', '世界书E'].sort());
  assert.equal(health.presetDrift.removedPromptCount, 1);
  assert.equal(health.presetDrift.newPromptCount, 1);
  assert.equal(health.missingApiProfile.profileName, '接口甲');
});

test('suggestSnapshotNames, normalizePresetLabel, analyzePresetMigration & applyPresetMigrationToSnapshots', () => {
  const suggested = suggestSnapshotNames({
    charName: '角色甲',
    personaName: '主角甲',
    presetName: '预设V1测试',
    existingNames: ['角色甲 · 预设V1测试'],
  });
  assert.equal(suggested.primary, '角色甲 · 预设V1测试 #2');
  assert.ok(suggested.suggestions.length >= 2);
  assert.ok(suggestSnapshotNames({}).primary.startsWith('方案 '));

  assert.equal(normalizePresetLabel('【测试】核心规则 v1.2.3 (V1)'), '核心规则');

  const snaps = [
    {
      id: 's1',
      scope: { preset: true },
      preset: {
        name: '预设V1',
        prompts: { old_1: true, old_2: false, old_orphan: true },
        groups: { g_old: true },
        promptNames: { old_1: '核心规则 v1.0', old_2: '文风约束', old_orphan: '旧独有条目' },
        groupNames: { g_old: '基础设定组' },
      },
    },
    {
      id: 's_no_preset',
      scope: { preset: false },
      preset: null,
    },
  ];
  const targetNorm = {
    prompts: [
      { id: 'old_1', name: '核心规则', enabled: false, role: 'system', marker: false },
      { id: 'new_2', name: '文风约束 (新版)', enabled: true, role: 'system', marker: false },
      { id: 'brand_new', name: '全新条目', enabled: true, role: 'system', marker: false },
    ],
    groups: [
      { id: 'g_new', name: '基础设定组', enabled: false },
      { id: 'g_added', name: '新增分组', enabled: true },
    ],
  };

  const analysis = analyzePresetMigration(snaps, null, targetNorm);
  assert.equal(analysis.matchedById.length, 1);
  assert.equal(analysis.matchedByName.length, 1);
  assert.equal(analysis.matchedByName[0].targetId, 'new_2');
  assert.equal(analysis.newPrompts.length, 1);
  assert.equal(analysis.newPrompts[0].id, 'brand_new');
  assert.equal(analysis.unmatchedOldPrompts.length, 1);
  assert.equal(analysis.matchedGroups.length, 1);
  assert.equal(analysis.newGroups.length, 1);

  const migrated = applyPresetMigrationToSnapshots(snaps, {
    targetPresetName: '预设V2',
    targetPresetNorm: targetNorm,
    analysis,
    newPromptDecisions: { brand_new: { include: true, inheritFromOldId: 'old_orphan' } },
    forceOverridePrompts: { old_1: false },
    forceOverrideGroups: {},
    syncNewGroups: true,
    cleanRemovedIds: true,
  });

  assert.equal(snaps[0].preset.name, '预设V1'); // non-mutating
  assert.equal(migrated[0].preset.name, '预设V2');
  assert.equal(migrated[0].preset.prompts.old_1, false); // forced override
  assert.equal(migrated[0].preset.prompts.new_2, false); // matchedByName preserved from old_2
  assert.equal(migrated[0].preset.prompts.brand_new, true); // inherited from old_orphan
  assert.equal(migrated[0].preset.prompts.old_orphan, undefined); // cleaned
  assert.equal(migrated[0].preset.groups.g_new, true); // matched group preserved
  assert.equal(migrated[0].preset.groups.g_added, true); // synced new group
  assert.equal(migrated[1].preset, null);
});

test('regression: self-closing space tags, empty extension group bucket, duplicate worldbook rename & null sanitization', () => {
  // 1. Self-closing tags with space before />
  assert.deepEqual(analyzeEntryTags('<自定义 />').unclosed, []);
  assert.deepEqual(analyzeEntryTags('<tag />').unclosed, []);
  assert.deepEqual(analyzeEntryTags('<div data-x="1" />').unclosed, []);
  assert.deepEqual(analyzeEntryTags('<div data-x="a/b">ok</div>').unclosed, []);

  // 2. Empty groups: [] bucket before non-empty custom extension bucket
  const shadowedPreset = {
    extensions: {
      emptyBucket: { presetPromptGroups: { groups: [], prompts: {} } },
      customBucket: {
        presetPromptGroups: {
          groups: [{ id: 'g1', name: '有效组', enabled: true }],
          prompts: { p1: { groupId: 'g1' } },
        },
      },
    },
  };
  const extracted = extractPresetGroups(shadowedPreset, null, null);
  assert.equal(extracted.groups.length, 1);
  assert.equal(extracted.groups[0].id, 'g1');
  assert.deepEqual(extracted.promptGroupMap, { p1: 'g1' });

  // 3. Duplicate entries in migrateStoreOnWorldbookRename
  const dupStore = {
    settings: { pinnedWorldbooks: ['OldBook', 'Other', 'OldBook'] },
    personaVersions: {},
    snapshots: [
      {
        id: 's_dup',
        worldbooks: {
          global: ['OldBook', 'Other', 'OldBook'],
          char: { primary: 'OldBook', additional: ['OldBook', 'Extra', 'OldBook'] },
          chat: 'OldBook',
          entries: { OldBook: { '1': true } },
          deletedBooks: [],
        },
      },
    ],
  };
  const renDup = migrateStoreOnWorldbookRename(dupStore, 'OldBook', 'NewBook');
  assert.deepEqual(renDup, { changed: true, affectedSnapshots: 1 });
  assert.deepEqual(dupStore.settings.pinnedWorldbooks, ['NewBook', 'Other']);
  assert.deepEqual(dupStore.snapshots[0].worldbooks.global, ['NewBook', 'Other']);
  assert.equal(dupStore.snapshots[0].worldbooks.char.primary, 'NewBook');
  assert.deepEqual(dupStore.snapshots[0].worldbooks.char.additional, ['NewBook', 'Extra']);
  assert.equal(dupStore.snapshots[0].worldbooks.chat, 'NewBook');

  // 4. Null/undefined items in sanitizeStore worldbook arrays
  const sanitized = sanitizeStore({
    snapshots: [
      {
        id: 's_null',
        name: '空值清洗',
        worldbooks: {
          global: [null, undefined, '  ', 'BookA', 'BookA'],
          char: { primary: null, additional: [null, undefined, 'BookB'] },
          deletedBooks: [null, undefined, '', 'BookC'],
        },
      },
    ],
  });
  assert.deepEqual(sanitized.snapshots[0].worldbooks.global, ['BookA']);
  assert.deepEqual(sanitized.snapshots[0].worldbooks.char.additional, ['BookB']);
  assert.deepEqual(sanitized.snapshots[0].worldbooks.deletedBooks, ['BookC']);
});

test('F2: buildPersonaMergePlan, applyPersonaMergeToVersions, restorePersonaMergeVersions & buildReleaseVersionToNativePayload', () => {
  const personas = [
    { avatar_id: 'main.png', name: '主角甲', description: '原主设定正文', lorebook: '世界书A', title: '称呼' },
    { avatar_id: 'c1.png', name: '主角甲_现代版', description: '现代设定', lorebook: '世界书B' },
    { avatar_id: 'c2.png', name: '主角甲 (校园)', description: '校园设定' },
    { avatar_id: 'c3.png', name: '测试乙', description: '异名保留' },
    { avatar_id: 'c4.png', name: '主角甲_现代版', description: '重复名字分身' },
    { avatar_id: 'c5.png', name: '   ', description: '空白名字分身' },
  ];
  const existingVersions = [
    { id: 'pv_old', name: '现代版', displayName: '主角甲_现代版', description: '旧现代', lorebook: '', updatedAt: 100 },
  ];
  const candIds = ['main.png', 'c1.png', 'c1.png', 'c2.png', 'c3.png', 'c4.png', 'c5.png', 'not_exist.png'];

  const personasBefore = structuredClone(personas);
  const candIdsBefore = structuredClone(candIds);
  const existingBefore = structuredClone(existingVersions);

  const plan = buildPersonaMergePlan(personas, 'main.png', candIds, existingVersions);
  assert.ok(plan.planId.startsWith('merge_'));
  assert.equal(plan.keepPersona.avatar_id, 'main.png');
  assert.equal(plan.keepPersona.name, '主角甲');

  // Self-exclusion, deduplication & missing ID filtering
  assert.deepEqual(plan.candidates.map(c => c.avatar_id), ['c1.png', 'c2.png', 'c3.png', 'c4.png', 'c5.png']);
  // Prefix stripping & collision-safe unique versionName
  assert.equal(plan.candidates[0].versionName, '现代版 (2)');
  assert.equal(plan.candidates[0].displayName, '主角甲_现代版');
  assert.equal(plan.candidates[1].versionName, '校园');
  assert.equal(plan.candidates[2].versionName, '测试乙');
  assert.equal(plan.candidates[3].versionName, '现代版 (3)');
  assert.equal(plan.candidates[4].displayName, '');
  assert.equal(plan.candidates[4].versionName, 'c5.png');

  // previewVersions prepends 原主描述 backup + preserves existing + appends candidates
  assert.equal(plan.previewVersions[0].name, '原主描述');
  assert.equal(plan.previewVersions[0].displayName, '主角甲');
  assert.equal(plan.previewVersions[0].description, '原主设定正文');
  assert.equal(plan.previewVersions[1].id, 'pv_old');
  assert.equal(plan.previewVersions.length, 7);

  // Strict immutability
  assert.deepEqual(personas, personasBefore);
  assert.deepEqual(candIds, candIdsBefore);
  assert.deepEqual(existingVersions, existingBefore);

  // Long >60-char name collision stays <= 60 chars and unique
  const longBase = '长'.repeat(65);
  const longPlan = buildPersonaMergePlan(
    [
      { avatar_id: 'm.png', name: '主号', description: '' },
      { avatar_id: 'l1.png', name: longBase, description: '1' },
      { avatar_id: 'l2.png', name: longBase, description: '2' },
    ],
    'm.png',
    ['l1.png', 'l2.png'],
    [{ id: 'pv_l', name: longBase.slice(0, 60), displayName: '', description: '0', updatedAt: 1 }],
  );
  assert.equal(longPlan.candidates[0].versionName.length <= 60, true);
  assert.equal(longPlan.candidates[1].versionName.length <= 60, true);
  assert.notEqual(longPlan.candidates[0].versionName, longPlan.candidates[1].versionName);
  assert.equal(longPlan.previewVersions.some(v => v.name === '原主描述'), false); // empty keep description skips backup

  // Missing/invalid keepAvatarId returns null keepPersona and safe cloned existing versions
  const badPlan = buildPersonaMergePlan(personas, 'missing.png', ['c1.png'], existingVersions);
  assert.equal(badPlan.keepPersona, null);
  assert.deepEqual(badPlan.candidates, []);
  assert.equal(badPlan.previewVersions.length, 1);
  assert.notEqual(badPlan.previewVersions[0], existingVersions[0]);

  // applyPersonaMergeToVersions deduplicates even when called directly without buildPersonaMergePlan
  const directNext = applyPersonaMergeToVersions(
    existingVersions,
    [{ name: '现代版', description: '新1' }, { name: '现代版', description: '新2' }],
    { keepPersona: { name: '主角甲', description: '主描述' }, now: 555 },
  );
  assert.deepEqual(directNext.map(v => v.name), ['原主描述', '现代版', '现代版 (2)', '现代版 (3)']);
  assert.equal(directNext[0].updatedAt, 555);
  assert.deepEqual(existingVersions, existingBefore);

  // restorePersonaMergeVersions deep-clones from array, object wrappers, or null/undefined
  const undoObj = { versionsBackup: [{ id: 'u1', name: '备份A', displayName: '主角甲', description: 'd', lorebook: 'wb', updatedAt: 42 }] };
  const restored = restorePersonaMergeVersions(undoObj);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].name, '备份A');
  restored[0].name = '篡改测试';
  assert.equal(undoObj.versionsBackup[0].name, '备份A');
  assert.deepEqual(restorePersonaMergeVersions({ previousVersions: [{ id: 'p', name: 'x' }] }).map(x => x.id), ['p']);
  assert.deepEqual(restorePersonaMergeVersions({ versions: [{ id: 'v', name: 'y' }] }).map(x => x.id), ['v']);
  assert.deepEqual(restorePersonaMergeVersions(null), []);
  assert.deepEqual(restorePersonaMergeVersions(undefined), []);

  // buildReleaseVersionToNativePayload prefers displayName, deduplicates name & suggestedAvatarId
  const release1 = buildReleaseVersionToNativePayload(
    { name: '版本别名', displayName: '主角甲', description: '设定1', lorebook: '世界书A' },
    [
      { avatar_id: '主角甲.png', name: '主角甲' },
      { avatar_id: '主角甲_2.png', name: '主角甲 (2)' },
    ],
  );
  assert.deepEqual(release1, {
    name: '主角甲 (3)',
    description: '设定1',
    lorebook: '世界书A',
    overwriteName: false,
    suggestedAvatarId: '主角甲_(3).png',
  });

  // Falls back to version name, then '恢复的 User', sanitizing unsafe filename chars
  const releaseFallbackName = buildReleaseVersionToNativePayload(
    { name: '版本/名称:*?', displayName: '   ', description: '正文' },
    [],
  );
  assert.equal(releaseFallbackName.name, '版本/名称:*?');
  assert.equal(releaseFallbackName.suggestedAvatarId, '版本_名称.png');
  assert.equal(releaseFallbackName.overwriteName, false);

  const releaseEmpty = buildReleaseVersionToNativePayload({ name: ' ', displayName: '' }, []);
  assert.equal(releaseEmpty.name, '恢复的 User');
  assert.equal(releaseEmpty.suggestedAvatarId, '恢复的_User.png');

  // Avatar ID collision suffixing when name differs from existing avatar_id
  const releaseAvatarCollide = buildReleaseVersionToNativePayload(
    { displayName: '新名字', description: '' },
    [{ avatar_id: '新名字.png', name: '别的名字' }],
  );
  assert.equal(releaseAvatarCollide.name, '新名字');
  assert.equal(releaseAvatarCollide.suggestedAvatarId, '新名字_2.png');
});

test('F3: isExtensionEnabled, canUseExternalOrganizer & isBuiltinModuleEnabled handle arrays, sets, paths & null guards', () => {
  // Empty / non-iterable / string disabledList -> enabled
  assert.equal(isExtensionEnabled(null, 'regex'), true);
  assert.equal(isExtensionEnabled(undefined, 'regex'), true);
  assert.equal(isExtensionEnabled([], 'regex'), true);
  assert.equal(isExtensionEnabled(new Set(), 'regex'), true);
  assert.equal(isExtensionEnabled({}, 'regex'), true);
  assert.equal(isExtensionEnabled('regex', 'regex'), true); // never iterates string chars
  assert.equal(isExtensionEnabled(new String('regex'), 'r'), true); // boxed String must not iterate chars
  assert.equal(isExtensionEnabled(new String('regex'), 'regex'), true);

  // Empty/null extKey -> false
  assert.equal(isExtensionEnabled([], ''), false);
  assert.equal(isExtensionEnabled([], null), false);

  // Exact, path-prefixed, case, trailing slash, underscore normalization
  assert.equal(isExtensionEnabled(['connection-manager'], 'connection-manager'), false);
  assert.equal(isExtensionEnabled(['third-party/worldbook-organizer'], 'worldbook-organizer'), false);
  assert.equal(isExtensionEnabled(['third-party\\worldbook-organizer/'], 'worldbook-organizer'), false);
  assert.equal(isExtensionEnabled(new Set(['Worldbook_Organizer ']), 'worldbook-organizer'), false);
  assert.equal(isExtensionEnabled(['builtin/regex'], 'regex'), false);

  // Substring non-match must NOT false-positive
  assert.equal(isExtensionEnabled(['my-regex-helper'], 'regex'), true);
  assert.equal(isExtensionEnabled(['worldbook-organizer-extra'], 'worldbook-organizer'), true);

  // canUseExternalOrganizer requires valid orgSettings object, enabled extension, AND active runtime
  assert.equal(canUseExternalOrganizer({ orgSettings: { groups: [] }, disabledExtensions: [], hasActiveRuntime: true }), true);
  assert.equal(canUseExternalOrganizer({ orgSettings: { groups: [] }, disabledExtensions: [], hasActiveRuntime: false }), false);
  assert.equal(canUseExternalOrganizer({ orgSettings: { groups: [] }, disabledExtensions: [] }), false);
  assert.equal(canUseExternalOrganizer({ orgSettings: { groups: [] }, disabledExtensions: ['third-party/worldbook-organizer'], hasActiveRuntime: true }), false);
  assert.equal(canUseExternalOrganizer({ orgSettings: null, disabledExtensions: [], hasActiveRuntime: true }), false);
  assert.equal(canUseExternalOrganizer({ orgSettings: [], disabledExtensions: [], hasActiveRuntime: true }), false);
  assert.equal(canUseExternalOrganizer(null), false);
  assert.equal(canUseExternalOrganizer(), false);

  // isBuiltinModuleEnabled
  assert.equal(isBuiltinModuleEnabled([], 'connection-manager'), true);
  assert.equal(isBuiltinModuleEnabled(['connection-manager'], 'connection-manager'), false);
  assert.equal(isBuiltinModuleEnabled(new Set(['builtin/regex']), 'regex'), false);
  assert.equal(isBuiltinModuleEnabled(['my-regex'], 'regex'), true);
  assert.equal(isBuiltinModuleEnabled([], ''), false);
  assert.equal(isBuiltinModuleEnabled([], null), false);
});

test('F4: buildPresetSyncOverrideTree & hardened applyPresetMigrationToSnapshots', () => {
  const norm = {
    prompts: [
      { id: 'p_top', name: '顶部独立条目', enabled: true, content: 'top' },
      { id: 'p_g1_1', name: '分组甲条1', enabled: true, content: 'alpha' },
      { id: 'p_g1_new', name: '分组甲新条', enabled: false, content: 'brandnew' },
      { id: 'p_g1_2', name: '分组甲条2', enabled: false, content: 'beta' },
      { id: 'p_mid', name: '中间独立条目', enabled: false, content: 'mid' },
      { id: 'p_g2_only_new', name: '全是新条目的组', enabled: true, content: 'onlynew' },
    ],
    groups: [
      { id: 'g1', name: '分组甲', enabled: true, collapsed: false },
      { id: 'g2', name: '全是新条目的组', enabled: true, collapsed: false },
      { id: 'g_empty', name: '空分组', enabled: true, collapsed: false },
    ],
    promptGroupMap: {
      p_g1_1: 'g1',
      p_g1_new: 'g1',
      p_g1_2: 'g1',
      p_g2_only_new: 'g2',
    },
  };

  // Excludes newPromptIds (Set / Array / [{id}]), preserves preset order, omits empty & all-new groups while keeping hasGroups=true
  const treeSet = buildPresetSyncOverrideTree(norm, new Set(['p_g1_new', 'p_g2_only_new']));
  assert.equal(treeSet.hasGroups, true);
  assert.equal(treeSet.matchedCount, 4);
  assert.deepEqual(treeSet.nodes.map(n => n.type), ['prompt', 'group', 'prompt']);
  assert.equal(treeSet.nodes[0].prompt.id, 'p_top');
  assert.equal(treeSet.nodes[1].group.id, 'g1');
  assert.equal(treeSet.nodes[1].totalCount, 2);
  assert.equal(treeSet.nodes[1].enabledCount, 1);
  assert.equal(treeSet.nodes[1].forceExpand, false);
  assert.deepEqual(treeSet.nodes[1].items.map(i => i.id), ['p_g1_1', 'p_g1_2']);
  assert.equal(treeSet.nodes[2].prompt.id, 'p_mid');

  const treeObjArr = buildPresetSyncOverrideTree(norm, [{ id: 'p_g1_new' }, { id: 'p_g2_only_new' }], { forceExpand: true });
  assert.equal(treeObjArr.nodes[1].forceExpand, true);

  // Search by group name shows all existing members of that group and sets forceExpand
  const byGroup = buildPresetSyncOverrideTree(norm, ['p_g1_new', 'p_g2_only_new'], { search: '分组甲' });
  assert.equal(byGroup.matchedCount, 2);
  assert.equal(byGroup.nodes.length, 1);
  assert.equal(byGroup.nodes[0].items.length, 2);
  assert.equal(byGroup.nodes[0].forceExpand, true);

  // Search by member prompt name filters items while preserving totalCount & enabledCount
  const byMember = buildPresetSyncOverrideTree(norm, ['p_g1_new', 'p_g2_only_new'], { search: 'beta' });
  assert.equal(byMember.matchedCount, 1);
  assert.equal(byMember.nodes[0].items.length, 1);
  assert.equal(byMember.nodes[0].items[0].id, 'p_g1_2');
  assert.equal(byMember.nodes[0].totalCount, 2);
  assert.equal(byMember.nodes[0].enabledCount, 1);
  assert.equal(byMember.nodes[0].forceExpand, true);

  // Search matching nothing
  const noHit = buildPresetSyncOverrideTree(norm, [], { search: '不存在的词' });
  assert.equal(noHit.matchedCount, 0);
  assert.deepEqual(noHit.nodes, []);
  assert.equal(noHit.hasGroups, true);

  // Null / missing targetPresetNorm / null opts safety
  assert.deepEqual(buildPresetSyncOverrideTree(null, null, null), { nodes: [], hasGroups: false, matchedCount: 0 });

  // Hardened applyPresetMigrationToSnapshots edge cases
  const baseSnaps = [
    null,
    {
      id: 's_keep',
      scope: { preset: true },
      preset: {
        name: '预设V1',
        prompts: { p_a: true, p_b: false, p_removed: true },
        groups: { g_keep: false, g_removed: true },
        promptNames: { p_a: '条目A', p_b: '条目B', p_removed: '旧残留条目' },
        groupNames: { g_keep: '保留组', g_removed: '旧残留组' },
      },
    },
  ];
  const baseTarget = {
    prompts: [
      { id: 'p_a', name: '条目A新', enabled: false },
      { id: 'p_b', name: '条目B', enabled: true },
    ],
    groups: [
      { id: 'g_keep', name: '保留组', enabled: true },
      { id: 'g_new', name: '全新组', enabled: true },
    ],
  };

  // 1) Null analysis + syncNewGroups: false + cleanRemovedIds: false + forceOverride interplay + null newPromptDecisions
  const res = applyPresetMigrationToSnapshots(baseSnaps, {
    targetPresetName: '预设V2',
    targetPresetNorm: baseTarget,
    analysis: null,
    newPromptDecisions: null,
    forceOverridePrompts: { p_b: true },
    forceOverrideGroups: { g_keep: true },
    syncNewGroups: false,
    cleanRemovedIds: false,
  });
  assert.equal(res[0], null);
  assert.equal(res[1].preset.prompts.p_a, true); // not clobbered by group override
  assert.equal(res[1].preset.prompts.p_b, true); // overridden to true
  assert.equal(res[1].preset.prompts.p_removed, true); // retained
  assert.equal(res[1].preset.promptNames.p_removed, '旧残留条目'); // retained name
  assert.equal(res[1].preset.promptNames.p_a, '条目A新'); // updated target name
  assert.equal(res[1].preset.groups.g_keep, true); // overridden
  assert.equal(res[1].preset.groups.g_removed, true); // retained
  assert.equal(res[1].preset.groupNames.g_removed, '旧残留组'); // retained group name
  assert.equal(res[1].preset.groups.g_new, undefined); // syncNewGroups: false skipped brand new group

  // 2) Null analysis + syncNewGroups: false carries over existing oldGroups[tg.id] when NOT overridden
  const carryRes = applyPresetMigrationToSnapshots([baseSnaps[1]], {
    targetPresetName: '预设V2',
    targetPresetNorm: baseTarget,
    analysis: null,
    forceOverridePrompts: null,
    forceOverrideGroups: null,
    syncNewGroups: false,
    cleanRemovedIds: true,
  });
  assert.equal(carryRes[0].preset.groups.g_keep, false); // carried over from oldGroups even without analysis
  assert.equal(carryRes[0].preset.groups.g_new, undefined);
  assert.equal(carryRes[0].preset.prompts.p_removed, undefined);
  assert.equal(carryRes[0].preset.promptNames.p_removed, undefined);

  // 3) Null opts does not throw
  assert.equal(applyPresetMigrationToSnapshots([baseSnaps[1]], null).length, 1);
});

test('F4 regression: Object.prototype keys and non-plain-object map guards across preset tree & migration helpers', () => {
  // 1) Direct buildPresetSyncOverrideTree with Object.prototype keys in promptGroupMap / groups
  const directMissingGroup = buildPresetSyncOverrideTree(
    {
      prompts: [
        { id: 'p1', name: 'Normal', enabled: true },
        { id: 'toString', name: 'ToStringPrompt', enabled: false },
      ],
      groups: [{ id: 'g1', name: 'Group1', enabled: true }],
      promptGroupMap: { p1: 'toString', constructor: 'valueOf' },
    },
    [],
  );
  assert.equal(directMissingGroup.hasGroups, true);
  assert.equal(directMissingGroup.matchedCount, 2);
  assert.deepEqual(directMissingGroup.nodes.map(n => n.type), ['prompt', 'prompt']);

  // Group actually named 'toString' or '__proto__' or 'constructor' works cleanly
  const directRealProtoGroup = buildPresetSyncOverrideTree(
    {
      prompts: [
        { id: 'p_ts', name: 'TS Member', enabled: true },
        { id: 'p_pr', name: 'Proto Member', enabled: false },
      ],
      groups: [
        { id: 'toString', name: 'TS Group', enabled: true },
        { id: '__proto__', name: 'Proto Group', enabled: true },
      ],
      promptGroupMap: { p_ts: 'toString', p_pr: '__proto__' },
    },
    [],
  );
  assert.equal(directRealProtoGroup.matchedCount, 2);
  assert.deepEqual(directRealProtoGroup.nodes.map(n => n.group.id), ['toString', '__proto__']);

  // 2) End-to-end normalizeNativePreset -> buildPresetSyncOverrideTree / buildPresetRenderNodes / buildSnapshotPresetInspectModel
  //    when extensions metadata points a prompt to non-existent 'toString' or 'constructor' group
  const normFromNative = normalizeNativePreset({
    prompts: [
      { identifier: 'p1', name: 'Entry 1', content: 'body 1' },
      { identifier: 'toString', name: 'Entry TS', content: 'body 2' },
    ],
    prompt_order: [
      {
        character_id: 100001,
        order: [
          { identifier: 'p1', enabled: true },
          { identifier: 'toString', enabled: false },
        ],
      },
    ],
    extensions: {
      presetPromptGroups: {
        groups: [{ id: 'g1', name: 'Valid Group', enabled: true }],
        prompts: { p1: { groupId: 'toString' } },
      },
    },
  });
  assert.deepEqual(normFromNative.promptGroupMap, {});
  const treeFromNative = buildPresetSyncOverrideTree(normFromNative, []);
  assert.equal(treeFromNative.matchedCount, 2);
  assert.deepEqual(treeFromNative.nodes.map(n => n.type), ['prompt', 'prompt']);

  // buildPresetRenderNodes & buildSnapshotPresetInspectModel also survive unmapped Object.prototype keys
  const renderProto = buildPresetRenderNodes({
    prompts: [{ id: 'toString', name: 'TS', enabled: true }],
    groups: [{ id: 'g1', name: 'G1', enabled: true }],
    groupsById: { g1: { id: 'g1', name: 'G1', enabled: true } },
    promptGroupMap: { p_other: 'constructor' },
  });
  assert.equal(renderProto.nodes.length, 1);
  assert.equal(renderProto.nodes[0].type, 'prompt');

  const inspectProto = buildSnapshotPresetInspectModel(
    { prompts: { toString: true }, groups: {} },
    {
      prompts: [{ id: 'toString', name: 'TS', enabled: false }],
      groups: [{ id: 'g1', name: 'G1', enabled: true }],
      groupsById: { g1: { id: 'g1', name: 'G1', enabled: true } },
      promptGroupMap: {},
    },
  );
  assert.equal(inspectProto.nodes.length, 1);
  assert.equal(inspectProto.nodes[0].prompt.selfOn, true);

  // 3) analyzePresetMigration does not pull Object.prototype.toString into oldPromptNameById when promptNames lacks own key
  const protoAnalysis = analyzePresetMigration(
    [
      {
        id: 's_proto',
        scope: { preset: true },
        preset: { name: 'Old', prompts: { toString: true }, groups: { constructor: true }, promptNames: {}, groupNames: {} },
      },
    ],
    null,
    { prompts: [{ id: 'new_p', name: 'New', enabled: true }], groups: [] },
  );
  assert.equal(protoAnalysis.unmatchedOldPrompts[0].name, '未命名旧条目');
  assert.equal(protoAnalysis.unmatchedOldGroups[0].name, '未命名旧分组');

  // 4) applyPresetMigrationToSnapshots with cleanRemovedIds: true preserves own 'toString'/'constructor' prompt switches
  const migratedProto = applyPresetMigrationToSnapshots(
    [
      {
        id: 's_ts',
        scope: { preset: true },
        preset: {
          name: 'Old',
          prompts: { toString: true, constructor: false, '0': true },
          groups: { toString: false, '0': true },
        },
      },
    ],
    {
      targetPresetNorm: {
        prompts: [
          { id: 'toString', name: 'TS', enabled: false },
          { id: 'constructor', name: 'Ctor', enabled: true },
          { id: '0', name: 'Zero', enabled: false },
          { id: 'length', name: 'Len', enabled: true },
        ],
        groups: [
          { id: 'toString', name: 'TS Group', enabled: true },
          { id: '0', name: 'Zero Group', enabled: false },
        ],
      },
      analysis: null,
      // Pass Arrays intentionally for decision/override maps: must be ignored safely
      newPromptDecisions: [{ include: true, enabled: false }],
      forceOverridePrompts: [false],
      forceOverrideGroups: [true],
      cleanRemovedIds: true,
    },
  );
  assert.equal(Object.prototype.hasOwnProperty.call(migratedProto[0].preset.prompts, 'toString'), true);
  assert.equal(migratedProto[0].preset.prompts.toString, true);
  assert.equal(Object.prototype.hasOwnProperty.call(migratedProto[0].preset.prompts, 'constructor'), true);
  assert.equal(migratedProto[0].preset.prompts.constructor, false);
  assert.equal(migratedProto[0].preset.prompts['0'], true); // Array forceOverridePrompts[0] was ignored
  assert.equal(Object.prototype.hasOwnProperty.call(migratedProto[0].preset.prompts, 'length'), false); // Array.length ignored
  assert.equal(migratedProto[0].preset.groups.toString, false);
  assert.equal(migratedProto[0].preset.groups['0'], true); // Array forceOverrideGroups[0] was ignored

  // Array passed as opts falls back safely without throwing
  assert.equal(applyPresetMigrationToSnapshots([{ id: 's1', scope: { preset: true }, preset: { name: 'P', prompts: {}, groups: {} } }], []).length, 1);
});

test('F4 regression: string/boxed-String opts trap (T2.6) and null/non-object groupsById entries (T2.5)', () => {
  const norm = {
    prompts: [{ id: 'p1', name: 'P1', enabled: true, content: 'abc' }],
    groups: [{ id: 'g1', name: 'G1', enabled: true }],
    groupsById: { g1: { id: 'g1', name: 'G1', enabled: true } },
    promptGroupMap: { p1: 'g1' },
  };
  const snapPreset = { prompts: { p1: true }, groups: {} };

  // T2.6: string primitive, non-empty string, boxed String, and non-string search must not hit String.prototype.search
  for (const weirdOpts of ['', 'str', new String('abc'), { search: 123 }]) {
    const renderRes = buildPresetRenderNodes(norm, weirdOpts);
    assert.equal(renderRes.nodes.length, 1);
    assert.equal(renderRes.nodes[0].type, 'group');
    assert.equal(renderRes.nodes[0].items.length, 1);
    assert.equal(renderRes.nodes[0].forceExpand, false);

    const inspectRes = buildSnapshotPresetInspectModel(snapPreset, norm, weirdOpts);
    assert.equal(inspectRes.nodes.length, 1);
    assert.equal(inspectRes.nodes[0].type, 'group');
    assert.equal(inspectRes.nodes[0].items.length, 1);
    assert.equal(inspectRes.nodes[0].forceExpand, false);

    const syncRes = buildPresetSyncOverrideTree(norm, [], weirdOpts);
    assert.equal(syncRes.matchedCount, 1);
    assert.equal(syncRes.nodes.length, 1);
    assert.equal(syncRes.nodes[0].type, 'group');
    assert.equal(syncRes.nodes[0].items.length, 1);
    assert.equal(syncRes.nodes[0].forceExpand, false);
  }

  // Normal plain-object search still filters accurately
  assert.equal(buildPresetRenderNodes(norm, { search: 'abc' }).nodes.length, 1);
  assert.equal(buildPresetRenderNodes(norm, { search: 'nope' }).nodes.length, 0);

  // T2.5: groupsById entries mapped to null/undefined/non-plain-object degrade cleanly to ungrouped prompts
  const normBadGroups = {
    prompts: [
      { id: 'p1', name: 'Alpha', enabled: true, content: 'abc' },
      { id: 'p2', name: 'Beta', enabled: false, content: 'abc' },
      { id: 'p3', name: 'Gamma', enabled: true, content: 'xyz' },
    ],
    groups: [
      { id: 'g1', name: 'G1', enabled: true },
      { id: 'g2', name: 'G2', enabled: true },
      { id: 'g3', name: 'G3', enabled: true },
    ],
    groupsById: { g1: null, g2: undefined, g3: ['bad'] },
    promptGroupMap: { p1: 'g1', p2: 'g2', p3: 'g3' },
  };

  const renderBadOnlyOn = buildPresetRenderNodes(normBadGroups, { search: 'abc', onlyOn: true });
  assert.equal(renderBadOnlyOn.nodes.length, 1);
  assert.equal(renderBadOnlyOn.nodes[0].type, 'prompt');
  assert.equal(renderBadOnlyOn.nodes[0].prompt.id, 'p1');

  const renderBadSearch = buildPresetRenderNodes(normBadGroups, { search: 'xyz' });
  assert.equal(renderBadSearch.nodes.length, 1);
  assert.equal(renderBadSearch.nodes[0].type, 'prompt');
  assert.equal(renderBadSearch.nodes[0].prompt.id, 'p3');

  const inspectBadOnlyOn = buildSnapshotPresetInspectModel(
    { prompts: { p1: true, p2: false, p3: true }, groups: {} },
    normBadGroups,
    { search: 'abc', onlyOn: true },
  );
  assert.equal(inspectBadOnlyOn.nodes.length, 1);
  assert.equal(inspectBadOnlyOn.nodes[0].type, 'prompt');
  assert.equal(inspectBadOnlyOn.nodes[0].prompt.id, 'p1');
  assert.equal(inspectBadOnlyOn.nodes[0].prompt.effectiveOn, true);

  const inspectBadAll = buildSnapshotPresetInspectModel(
    { prompts: { p1: true, p2: false, p3: true }, groups: {} },
    normBadGroups,
    {},
  );
  assert.deepEqual(inspectBadAll.nodes.map(n => n.type), ['prompt', 'prompt', 'prompt']);

  const syncBadSearch = buildPresetSyncOverrideTree(normBadGroups, [], { search: 'abc' });
  assert.equal(syncBadSearch.matchedCount, 2);
  assert.deepEqual(syncBadSearch.nodes.map(n => n.type), ['prompt', 'prompt']);
  assert.deepEqual(syncBadSearch.nodes.map(n => n.prompt.id), ['p1', 'p2']);
});

test('skin.js presets, sanitization, CSS vars & profile JSON round-trip', () => {
  assert.deepEqual(SKIN_PRESET_IDS, ['liquid', 'frost', 'warm', 'obsidian']);
  assert.equal(SKIN_PRESETS.length, 4);
  assert.ok(CUSTOM_CSS_TEMPLATE.includes('--snap-glass'));
  assert.ok(CUSTOM_CSS_TEMPLATE.includes('Alt + Shift + R'));

  const def = createDefaultSkinSettings();
  assert.equal(def.preset, 'liquid');
  assert.equal(def.panelColor, '#f8f9fc');
  assert.equal(def.inkColor, '#1f2429');
  assert.equal(def.accentColor, '#4e6e81');
  assert.equal(def.opacity, 58);
  assert.equal(def.blur, 36);
  const lightVars = buildSkinCssVars(def).vars;
  assert.equal(lightVars['--snap-glass'], 'rgba(248, 249, 252, 0.58)');
  assert.equal(lightVars['--snap-glass-filter'], 'blur(36px) saturate(175%)');
  assert.equal(lightVars['--snap-cta-bg'], 'rgba(78, 110, 129, 1)');
  assert.equal(lightVars['--snap-cta-ink'], '#ffffff');
  assert.equal(lightVars['--snap-tile'], 'rgba(255, 255, 255, 0.48)');
  assert.equal(lightVars['--snap-tile-border'], 'rgba(255, 255, 255, 0.76)');
  assert.equal(lightVars['--snap-line'], 'rgba(34, 49, 59, 0.085)');
  assert.equal(lightVars['--snap-menu-bg'], 'rgba(255, 255, 255, 0.82)');

  const migratedDefaults = sanitizeSkinSettings({
    preset: 'liquid', panelColor: '#f4f7fc', opacity: 72, blur: 32, backdropOpacity: 36,
  });
  assert.equal(migratedDefaults.panelColor, '#f8f9fc');
  assert.equal(migratedDefaults.opacity, 58);
  assert.equal(migratedDefaults.blur, 36);
  const migratedPreviousDefaults = sanitizeSkinSettings({
    preset: 'liquid', panelColor: '#ffffff', opacity: 46, blur: 28, accentColor: '#2f6fed',
  });
  assert.equal(migratedPreviousDefaults.panelColor, '#f8f9fc');
  assert.equal(migratedPreviousDefaults.accentColor, '#4e6e81');
  assert.equal(migratedPreviousDefaults.opacity, 58);
  assert.equal(migratedPreviousDefaults.blur, 36);
  const migratedSixtyFour = sanitizeSkinSettings({
    preset: 'liquid', panelColor: '#f4f5f2', opacity: 64, blur: 28, accentColor: '#526d77',
  });
  assert.equal(migratedSixtyFour.opacity, 58);
  const customSkin = sanitizeSkinSettings({
    preset: 'liquid', panelColor: '#f4f7fc', opacity: 74, blur: 30, backdropOpacity: 36,
  });
  assert.equal(customSkin.panelColor, '#f4f7fc');
  assert.equal(customSkin.opacity, 74);
  assert.equal(customSkin.blur, 30);

  const clamped = sanitizeSkinSettings({
    preset: 'unknown',
    panelColor: '#abc',
    opacity: 5,
    blur: 99,
    backdropOpacity: 120,
    bgDim: -10,
    cssProfiles: [
      { id: 'c1', name: '方案一', css: '.snap-card { border-radius: 20px; }' },
      { id: 'c1', name: '重复ID', css: 'ignored' },
    ],
    activeCssProfileId: 'missing',
  });
  assert.equal(clamped.preset, 'liquid');
  assert.equal(clamped.panelColor, '#aabbcc');
  assert.equal(clamped.opacity, 15);
  assert.equal(clamped.blur, 40);
  assert.equal(clamped.backdropOpacity, 90);
  assert.equal(clamped.bgDim, 0);
  assert.equal(clamped.cssProfiles.length, 1);
  assert.equal(clamped.activeCssProfileId, 'c1');

  const dark = applyPresetToSkin(clamped, 'obsidian');
  assert.equal(dark.preset, 'obsidian');
  const varsDark = buildSkinCssVars(dark);
  assert.equal(varsDark.theme, 'dark');
  assert.equal(varsDark.vars['--snap-blur'], '30px');
  assert.equal(varsDark.vars['--snap-glass'], 'rgba(23, 25, 31, 0.86)');
  assert.match(varsDark.vars['--snap-glass-filter'], /saturate\(165%\) brightness\(0\.92\)/);
  assert.equal(varsDark.vars['--snap-cta-bg'], 'rgba(92, 122, 134, 0.84)');
  assert.equal(varsDark.vars['--snap-cta-ink'], '#ffffff');
  const migratedDarkDefaults = sanitizeSkinSettings({
    preset: 'obsidian', panelColor: '#131824', opacity: 78, blur: 32, backdropOpacity: 52,
  });
  assert.equal(migratedDarkDefaults.panelColor, '#131619');
  assert.equal(migratedDarkDefaults.opacity, 86);
  assert.equal(migratedDarkDefaults.blur, 30);
  const customDark = sanitizeSkinSettings({
    preset: 'obsidian', panelColor: '#131824', opacity: 74, blur: 24, backdropOpacity: 52,
  });
  assert.equal(customDark.opacity, 74);
  assert.equal(customDark.blur, 24);

  const hostVars = buildSkinCssVars({ preset: 'host', opacity: 80, blur: 20 }, {
    panelColor: '#112233',
    inkColor: '#eef2f7',
    accentColor: '#38bdf8',
    isDark: true,
  });
  assert.equal(hostVars.theme, 'dark');
  assert.equal(hostVars.vars['--snap-solid'], '#1a1e22');
  assert.equal(hostVars.vars['--snap-accent'], '#38bdf8');

  const json = exportCssProfilesJson(clamped.cssProfiles);
  const parsed = parseCssProfilesJson(json);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, '方案一');
  assert.throws(() => parseCssProfilesJson('{bad'), /JSON/);
});

test('drawer UI CSS keeps the scrim transparent and controls precise', () => {
  const backdropRule = DRAWER_BASE_STYLE.match(/\.snap-backdrop \{[\s\S]*?\n\}/)?.[0] || '';
  const moreButtonRule = DRAWER_CONTROL_STYLE.match(/\.snap-more > summary \{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(backdropRule, /pointer-events: none !important/);
  assert.match(backdropRule, /background: transparent !important/);
  assert.match(backdropRule, /backdrop-filter: none !important/);
  assert.doesNotMatch(backdropRule, /rgba\(/);
  assert.match(DRAWER_BASE_STYLE, /\.snap-drawer\.is-mobile-sheet/);
  assert.match(DRAWER_BASE_STYLE, /:host \{[^}]*pointer-events: none/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-btn\.primary:hover:not\(:disabled\)[\s\S]*?color: var\(--snap-cta-ink\)/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-switch \{[\s\S]*?width: 38px;[\s\S]*?height: 22px;/);
  assert.match(moreButtonRule, /width: 30px;[\s\S]*?height: 30px/);
  assert.match(moreButtonRule, /justify-content: center/);
  assert.match(DRAWER_BASE_STYLE, /\*::-webkit-scrollbar \{ width: 5px; height: 5px;/);
  assert.match(DRAWER_BASE_STYLE, /\*::-webkit-scrollbar-button \{ display: none;/);
  assert.match(DRAWER_BASE_STYLE, /\*::-webkit-scrollbar-thumb \{[^}]*border-radius: 999px/);
  assert.match(ICONS.more, /^<svg[^>]*>[\s\S]*<circle[^>]*><circle[^>]*><circle/);
});

test('User card filtering keeps current and locked state while applying tags and search', () => {
  const personas = [
    { avatar_id: 'p-a', name: 'Alpha', description: 'calm narrator' },
    { avatar_id: 'p-b', name: 'Beta', description: 'bold narrator' },
    { avatar_id: 'p-c', name: 'Gamma', description: 'quiet observer' },
  ];
  const view = filterAndSortPersonas(personas, {
    'p-a': { tags: ['story'], locked: false },
    'p-b': { tags: ['story'], locked: true },
  }, { activeAvatarId: 'p-c', tag: 'story', search: 'narrator' });

  assert.deepEqual(view.map(item => item.avatar_id), ['p-b', 'p-a']);
  assert.equal(view[0].locked, true);
  assert.equal(view[0].isActive, false);
  assert.equal(view.every(item => item.tags.includes('story')), true);
  assert.equal(filterAndSortPersonas(personas, {}, { tag: '__uncategorized__' }).length, 3);
});

test('Char card grouping reports bound snapshots and keeps native-current identity explicit', () => {
  const view = groupCharactersForView([
    { id: 'char-a', name: 'A' },
    { id: 'char-b', name: 'B' },
    { id: 'char-c', name: 'C' },
  ], {
    'char-a': { series: 'A-series', versionLabel: 'v1', tags: ['test'] },
    'char-b': { series: 'A-series', versionLabel: 'v2', tags: ['test'] },
  }, {
    characters: { 'char-a': 'snap-1' },
  }, [
    { id: 'snap-1', charId: 'char-a' },
    { id: 'snap-2', charId: 'char-a' },
  ], { activeCharId: 'char-b', filterTag: 'test', charTags: ['test'] });

  assert.equal(view.totalCount, 3);
  assert.equal(view.filteredCount, 2);
  assert.equal(view.sections.length, 1);
  assert.equal(view.sections[0].series, 'A-series');
  assert.deepEqual(view.sections[0].items.map(item => item.versionLabel), ['v2', 'v1']);
  assert.equal(view.sections[0].items[1].boundCount, 2);
  assert.equal(view.sections[0].items[0].isActive, true);
});

test('snapshot Char switch option is explicit, escaped and absent without a target', () => {
  const markup = renderSnapshotCharSwitchOption({ id: 'char-1', name: '<A>' }, 'snap-switch', true);
  assert.match(markup, /id="snap-switch"/);
  assert.match(markup, /data-char-id="char-1"/);
  assert.match(markup, /checked/);
  assert.match(markup, /&lt;A&gt;/);
  assert.equal(renderSnapshotCharSwitchOption(null, 'snap-switch'), '');
});

test('User version comparison renders in an isolated subpage surface', () => {
  const shell = {
    elSubHead: { innerHTML: '' },
    elSubBody: { innerHTML: '' },
    elSubFoot: { innerHTML: '' },
  };
  const state = {
    currentPersona: { avatar_id: 'p1', name: 'Reader', description: 'new line' },
    store: { personaVersions: { p1: [{ id: 'v1', name: 'Old', description: 'old line' }] } },
  };
  const page = { leftId: 'v1', rightId: '__live__' };

  renderPersonaDiffSubpage(shell, state, page);
  assert.match(shell.elSubHead.innerHTML, /User 版本对比/);
  assert.match(shell.elSubBody.innerHTML, /old line/);
  assert.match(shell.elSubBody.innerHTML, /new line/);
  assert.match(shell.elSubFoot.innerHTML, /snap-sub-cancel-btn/);
  assert.equal(page.leftId, 'v1');
});

test('User and Char cards separate plugin selection from host-current state', () => {
  const shell = { elToolbar: { innerHTML: '' }, elBody: { innerHTML: '' }, elFooter: { innerHTML: '', hidden: false }, isConfirmArmed: () => false };
  const state = {
    tab: 'user', userSearch: '', userTagFilter: '', userCreatingTag: false, userView: 'main', selectedPersonaId: 'p2',
    selectedCharId: 'c2', charSearch: '', charTagFilter: '', charCreatingTag: false, charSwitchApplySnap: false,
    currentPersona: { avatar_id: 'p1', name: 'Current User', description: 'active profile', lorebook: '' },
    personas: [
      { avatar_id: 'p1', name: 'Current User', description: 'active profile', lorebook: '' },
      { avatar_id: 'p2', name: 'Preview User', description: 'preview profile', lorebook: '', isBoundToCurrentChat: true },
    ],
    characters: [{ id: 'c1', name: 'Host Char', avatar: 'host.png' }, { id: 'c2', name: 'Browse Char', avatar: 'browse.png' }],
    charInfo: { id: 'c1', name: 'Host Char' },
    store: {
      personaTags: ['writer'], personaMeta: { p1: { tags: [], locked: false }, p2: { tags: ['writer'], locked: true } },
      personaTrash: [], personaVersions: {}, charTags: [], charMeta: {}, snapshots: [],
      bindings: { characters: {} },
    },
    expandedPvIds: new Set(), userMerge: { keepId: 'p1', absorbIds: [], query: '', deleteOld: true, orphanAvatars: [] },
  };

  renderUserTab(shell, state);
  assert.match(shell.elBody.innerHTML, /酒馆当前/);
  assert.match(shell.elBody.innerHTML, /预览中/);
  assert.match(shell.elBody.innerHTML, /data-p-activate="p2"/);
  assert.match(shell.elBody.innerHTML, /snap-lock-button is-locked/);
  assert.match(shell.elBody.innerHTML, /aria-label="Preview User 更多操作"><svg/);
  assert.doesNotMatch(shell.elBody.innerHTML, /···/);
  assert.equal((shell.elBody.innerHTML.match(/class="snap-more"/g) || []).length, 1);
  assert.equal((shell.elToolbar.innerHTML.match(/class="snap-more"/g) || []).length, 1);
  // Fewer than 10 personas -> pagination bar stays hidden cleanly
  assert.equal(shell.elFooter.hidden, true);

  state.userView = 'trash';
  renderUserTab(shell, state);
  assert.equal(shell.elFooter.hidden, true);
  assert.doesNotMatch(shell.elToolbar.innerHTML, /snap-user-search/);

  state.userView = 'main';
  state.tab = 'char';
  renderCharTab(shell, state);
  assert.match(shell.elBody.innerHTML, /当前对话/);
  assert.doesNotMatch(shell.elBody.innerHTML, /插件选中/);
  assert.match(shell.elBody.innerHTML, /data-char-select="c2"/);
  assert.match(shell.elBody.innerHTML, /data-char-enter="c2"/);
});

test('tag hygiene ignores examples in Markdown, macros, quotes and tag enumerations without editing input',()=>{
  const text='正文（</content>）结束后 (<tag>) 「<示例>」 “<示例>” "<示例>" \'<示例>\'\n<section>、<details>、<summary>、<div>、<h3>...\n<a>,<b> <a>，<b> <a>/<b>\n```html\n<未闭合>\n``` `</孤立>` {{macro <忽略>}}';
  const input=String(text);
  assert.deepEqual(analyzeEntryTags(text),{unclosed:[],topWrappers:[]});
  assert.equal(text,input);
  assert.deepEqual(analyzeEntryTags('<真实>正文').unclosed,['真实']);
  assert.deepEqual(analyzeEntryTags('<p>正常</p><div>不完整').unclosed,['div']);
  assert.deepEqual(analyzeEntryTags('(<outer><inner>)').unclosed,['inner','outer']);
});

test('tag hygiene skips standard HTML duplicate owners and still reports custom wrapper duplicates',()=>{
  const result=inspectTagHygiene([
    {uid:1,enabled:true,content:'<div>A</div><section>one</section>'},
    {uid:2,enabled:true,content:'<DIV>B</DIV><section>two</section>'},
  ]);
  assert.deepEqual(result.duplicateTags,[]);
  const custom=inspectTagHygiene([1,2].map(uid=>({uid,enabled:true,content:'<小剧场>正文</小剧场>'})));
  assert.deepEqual(custom.duplicateTags,[{tag:'小剧场',count:2,uids:['1','2']}]);
});

test('cross-entry wrappers pair only in order, retain multiplicity and preserve malformed local nesting',()=>{
  const inspect=contents=>inspectTagHygiene(contents.map((content,uid)=>({uid,enabled:true,content})));
  assert.equal(inspect(['<小剧场>正文','结尾</小剧场>']).unclosedCount,0);
  assert.equal(inspect(['<外层><内层>正文','结尾</内层></外层>']).unclosedCount,0);
  assert.equal(inspect(['</小剧场>','<小剧场>']).unclosedCount,2);
  assert.equal(inspect(['<重复><重复>','</重复>']).unclosedCount,1);
  assert.equal(inspect(['<外层>','<内层>','</外层>','</内层>']).unclosedCount,2);
  assert.equal(inspect(['<a><错误></a>','</错误>']).unclosedCount,2);
  const disabled=inspectTagHygiene([{uid:1,enabled:true,content:'<小剧场>'},{uid:2,enabled:false,content:'</小剧场>'}]);
  assert.equal(disabled.unclosedCount,1);
});

test('Batch 2 defaults, page sizes and frozen snapshot order preserve explicit choices',async()=>{
  const {getEffectivePageSize,applyFrozenSnapshotOrder,sortSnapshots}=await import('../core.js');
  assert.equal(sanitizeStore({}).settings.snapshotSort,'updatedAt');
  for(const size of [10,15,25,50]) assert.equal(getEffectivePageSize({store:{settings:{pageSize:size}}}),size);
  assert.equal(getEffectivePageSize({store:{settings:{pageSize:3}}}),25);
  assert.deepEqual(applyFrozenSnapshotOrder([{id:'b'},{id:'new'},{id:'a'}],['a','b']).map(x=>x.id),['new','a','b']);
  assert.deepEqual(sortSnapshots([{id:'a',updatedAt:1,lastUsedAt:9},{id:'b',updatedAt:2,lastUsedAt:1}]).map(x=>x.id),['b','a']);
});

test('analyzeEntryTags & inspectTagHygiene ignore SillyTavern angle-bracket macro tags like <user> and <char>', () => {
  const single = analyzeEntryTags('<twitter_status>记录对<user>当前的观察与<char>的互动</twitter_status>');
  assert.deepEqual(single.unclosed, []);
  assert.deepEqual(single.topWrappers, ['twitter_status']);

  const hygiene = inspectTagHygiene([
    { uid: '1', name: 'A', enabled: true, content: '背景设定：面向 <user> 与 <char> 的对话，含 <bot> <persona> <scenario> <example_dialogue> <start>' },
    { uid: '2', name: 'B', enabled: true, content: '补充规则：<USER> 与 <CHAR> 共同行动，</user> 也不应误报' },
    { uid: '3', name: 'C', enabled: true, content: '<twitter_status>对<user>的持续观察</twitter_status>' },
  ]);
  assert.equal(hygiene.unclosedCount, 0);
  assert.deepEqual(hygiene.duplicateTags, []);
});

test('Task 1: stripWorldbookXmlForDedup preserves Chinese body & inequalities while stripping XML shells and style/script/comments', async () => {
  const {
    stripWorldbookXmlForDedup,
    extractWorldbookDedupFeatures,
    inspectWorldbookDuplicates,
  } = await import('../core.js');

  const e1 = {
    uid: 'r1',
    comment: '回复规则',
    key: [],
    constant: true,
    content: '<reply message rule>每次回复严格控制在三段以内，保持人物克制与细腻动作描写，不要替用户做决定。</reply message rule>',
  };
  const e2 = {
    uid: 'r2',
    comment: '七草日设定',
    key: ['七草日', '节气'],
    content: '<festival id="七草日">正月初七清晨烹煮七草粥，城中各户悬挂青竹祈福，市集售卖春芽与糯米团。</festival>',
  };
  const e3 = {
    uid: 'r3',
    comment: '曲时秋档案',
    key: ['曲时秋'],
    content: '<主要角色:曲时秋>二十六岁，旧书修复师，性格沉静寡言，左手腕有旧伤，喜饮焙茶，常居南巷工作室。</主要角色:曲时秋>',
  };

  const s1 = stripWorldbookXmlForDedup(e1.content);
  const s2 = stripWorldbookXmlForDedup(e2.content);
  const s3 = stripWorldbookXmlForDedup(e3.content);
  assert.match(s1, /每次回复严格控制在三段以内/);
  assert.match(s2, /正月初七清晨烹煮七草粥/);
  assert.match(s3, /旧书修复师/);
  assert.doesNotMatch(s1, /<reply/i);
  assert.doesNotMatch(s2, /<festival/i);
  assert.doesNotMatch(s3, /<主要角色:曲时秋>/);

  // Preserve inequalities and strip paired style/script/comment blocks safely
  const exprText = stripWorldbookXmlForDedup(
    '<style>.a{color:red}</style><!-- 注释 --><script>alert(1)</script><rule>当好感度 < 50 且 信任 > 80 时触发特殊分支</rule>'
  );
  assert.match(exprText, /好感度 < 50 且 信任 > 80/);
  assert.doesNotMatch(exprText, /color:red|alert|注释/);

  // Feature extraction produces CJK 2/3-grams and >=2-char alphanumeric tokens
  const f3 = extractWorldbookDedupFeatures(e3.content);
  assert.ok(f3.features.size >= 10);
  assert.ok(f3.features.has('曲时') || f3.features.has('旧书'));

  // The 3 unrelated XML-wrapped Chinese entries must NOT be flagged as duplicates
  const noDup = inspectWorldbookDuplicates([e1, e2, e3]);
  assert.equal(noDup.pairs.length, 0);

  // Empty keys (constant blue-light) and empty comments must NOT trigger key/title duplicates
  const emptyMeta = inspectWorldbookDuplicates([
    { uid: 'b1', comment: '', key: [], constant: true, content: '第一段完全不同的世界观地理描写，涵盖北境雪原与冰川峡谷。' },
    { uid: 'b2', comment: '   ', key: [''], constant: true, content: '第二段完全不同的货币制度说明，涵盖银币铸造与商行汇票。' },
  ]);
  assert.equal(emptyMeta.pairs.length, 0);

  // Short / empty entries after stripping XML must short-circuit to 0 (no empty-hash collision)
  const shortXml = inspectWorldbookDuplicates([
    { uid: 'x1', comment: '短标签甲', key: ['甲'], content: '<wrap>甲乙</wrap>' },
    { uid: 'x2', comment: '短标签乙', key: ['乙'], content: '<wrap>丙丁</wrap>' },
  ]);
  assert.equal(shortXml.pairs.length, 0);

  // Length ratio > 3:1 must be pruned even when short text is a substring of long text
  const baseBody = '星海港务局夜间宵禁制度严格执行，所有入港船只必须提前申报货物清单。';
  const ratioPruned = inspectWorldbookDuplicates([
    { uid: 'l1', comment: '短版', key: ['港口短'], content: baseBody },
    {
      uid: 'l2',
      comment: '长版',
      key: ['港口长'],
      content: baseBody + '此外港区东侧设有三座灯塔与十余处补给仓库，冬季海雾频发期间由巡逻艇全天候护航，并记录每艘商船的吃水深度、船员名册、压舱物来源与关税缴纳凭证，违者扣留船只并处以高额罚金。',
    },
  ]);
  assert.equal(ratioPruned.pairs.length, 0);

  // True duplicates must be recalled with explicit match reasons
  const trueDups = inspectWorldbookDuplicates([
    { uid: 'd1', comment: '茶馆规矩', key: ['青竹茶馆'], content: '<note>青竹茶馆亥时打烊，二楼雅间仅接待持玉牌的熟客，严禁喧哗。</note>' },
    { uid: 'd2', comment: '茶馆规矩副本', key: ['茶馆副本'], content: '<rule>青竹茶馆亥时打烊，二楼雅间仅接待持玉牌的熟客，严禁喧哗。</rule>' },
    { uid: 'd3', comment: '茶馆规矩修订', key: ['茶馆修订'], content: '<rule>青竹茶馆亥时打烊，二楼雅间仅接待持玉牌的熟客，严禁大声喧哗。</rule>' },
    { uid: 'd4', comment: '另一条', key: ['青竹茶馆'], content: '完全不同的正文内容：西市铁匠铺专打玄铁匕首与防身短刃。' },
  ]);
  const byPair = new Map(trueDups.pairs.map(p => [`${p.uidA}-${p.uidB}`, p]));
  assert.ok(byPair.get('d1-d2')?.reasons?.includes('正文完全一致'));
  assert.ok((byPair.get('d1-d3')?.reasons || []).some(r => /^正文相似度 \d+%$/.test(r)));
  assert.ok(byPair.get('d1-d4')?.reasons?.includes('触发词完全一致'));
});
