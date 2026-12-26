import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildCharacterVersionDiffModel,
  buildPresetVersionDiffModel,
  computeInlineDiff,
  computeLineDiff,
} from '../version-diff.js';
import {
  buildCharacterMigrationSummary,
  migrationSnapshots,
} from '../version-migration.js';
import { calibrateCharacterSnapshot } from '../character-calibration.js';
import {
  computeMergeHitsForKeeper,
  detectProliferatedPersonas,
  pickBestMergeKeeper,
  resolveMergeGroupForKeeper,
} from '../core.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('computeLineDiff and computeInlineDiff detect additions, deletions, and inline substring edits', () => {
  const inline = computeInlineDiff('你好世界 123', '你好朋友 123');
  assert.ok(inline.oldSegs.some(s => s.type === 'del' && s.text.includes('世')));
  assert.ok(inline.newSegs.some(s => s.type === 'add' && s.text.includes('朋')));

  const diff = computeLineDiff('a\nb\nc\n', 'a\nb2\nc\nd\n');
  assert.equal(diff.hasDiff, true);
  assert.ok(diff.addedLines >= 2);
  assert.ok(diff.removedLines >= 1);
  assert.ok(diff.rows.some(r => r.type === 'del' && r.text === 'b'));
  assert.ok(diff.rows.some(r => r.type === 'add' && r.text === 'b2'));
  assert.ok(diff.rows.some(r => r.type === 'add' && r.text === 'd'));
  assert.equal(diff.sideRows.filter(r => r.type === 'mod').length, 1);
});

test('buildPresetVersionDiffModel groups matched, added, and removed entries with accurate counts', () => {
  const oldPreset = {
    name: 'OldP',
    prompts: [
      { id: 'p1', name: 'Base', role: 'system', enabled: true, content: 'line1' },
      { id: 'p2', name: 'Style', role: 'system', enabled: false, content: 'old style' },
      { id: 'p3', name: 'OldOnly', role: 'user', enabled: true, content: 'bye' },
    ],
  };
  const newPreset = {
    name: 'NewP',
    prompts: [
      { id: 'p1', name: 'Base', role: 'system', enabled: true, content: 'line1' },
      { id: 'p2_new', name: 'Style', role: 'system', enabled: true, content: 'new style' },
      { id: 'p4', name: 'BrandNew', role: 'assistant', enabled: false, content: 'hi' },
    ],
  };
  const snap = { name: 'MyPlan', preset: { name: 'OldP', prompts: { p1: true, p2: false, p3: true } } };
  const model = buildPresetVersionDiffModel(oldPreset, newPreset, snap);
  assert.equal(model.counts.all, 4);
  assert.equal(model.counts.changed, 3);
  assert.equal(model.counts.carried, 1);
  assert.equal(model.counts.diff, 1);
  assert.equal(model.counts.added, 1);
  assert.equal(model.counts.removed, 1);
  assert.deepEqual(model.groups.map(g => g.id), ['matched', 'removed', 'added']);
  const styleItem = model.items.find(x => x.name === 'Style');
  assert.equal(styleItem.status, 'diff');
  assert.equal(styleItem.oldSide.enabled, false);
  assert.equal(styleItem.newSide.enabled, false);
  assert.ok(styleItem.metaChanges.some(m => m.includes('新版默认')));
});

test('buildCharacterVersionDiffModel covers 4 dimensions and hides extensions group when empty', () => {
  const oldCard = {
    name: 'OldHero',
    first_mes: 'Hello old',
    alternate_greetings: ['Alt 1 old'],
    description: 'Old desc',
    personality: 'Calm',
    character_version: '1.0',
    character_book: {
      entries: [
        { uid: 1, comment: 'Lore A', key: ['alpha'], constant: false, disable: false, content: 'old lore A' },
        { uid: 2, comment: 'Lore Old', key: ['old'], constant: true, disable: false, content: 'removed' },
      ],
    },
  };
  const newCard = {
    name: 'NewHero',
    first_mes: 'Hello new',
    alternate_greetings: ['Alt 1 old', 'Alt 2 new'],
    description: 'New desc',
    personality: 'Calm',
    character_version: '2.0',
    character_book: {
      entries: [
        { uid: 10, comment: 'Lore A', key: ['alpha', 'beta'], constant: true, disable: false, content: 'new lore A' },
        { uid: 11, comment: 'Lore New', key: ['gamma'], constant: false, disable: false, content: 'added' },
      ],
    },
  };
  const modelNoExt = buildCharacterVersionDiffModel(oldCard, newCard);
  assert.deepEqual(modelNoExt.groups.map(g => g.id), ['greetings', 'worldbook', 'fields']);
  const gAlt2 = modelNoExt.items.find(x => x.name === '备用开场白 #2');
  assert.equal(gAlt2.status, 'added');
  assert.equal(gAlt2.statusLabel, '新增开场白');
  const wbA = modelNoExt.items.find(x => x.name === 'Lore A');
  assert.equal(wbA.status, 'diff');
  assert.ok(wbA.metaChanges.some(m => m.includes('触发：')));
  assert.ok(wbA.metaChanges.some(m => m.includes('触发词：')));

  const modelWithExt = buildCharacterVersionDiffModel(
    { ...oldCard, regex_scripts: [{ id: 'r1', scriptName: 'RG1', findRegex: 'a', replaceString: 'b' }] },
    { ...newCard, regex_scripts: [{ id: 'r1', scriptName: 'RG1', findRegex: 'a', replaceString: 'c' }] },
  );
  assert.deepEqual(modelWithExt.groups.map(g => g.id), ['greetings', 'worldbook', 'fields', 'extensions']);
});

test('migrationSnapshots & calibrateCharacterSnapshot match and migrate old primary worldbook references', () => {
  const store = {
    bindings: { characters: {}, chats: {}, chatChars: {} },
    snapshots: [
      {
        id: 's1',
        name: 'WB Only Plan',
        charId: '',
        scope: { worldbooks: true },
        worldbooks: { global: [], char: { primary: 'WB-Old', additional: [] }, entries: { 'WB-Old': { '1': false } } },
      },
      {
        id: 's2',
        name: 'Other Plan',
        charId: 'other',
        scope: { worldbooks: true },
        worldbooks: { global: [], char: { primary: 'WB-Other', additional: [] }, entries: { 'WB-Other': {} } },
      },
    ],
  };
  const affected = migrationSnapshots(store, 'character', 'old.png', { oldPrimaryWorldbook: 'WB-Old' });
  assert.deepEqual(affected.map(s => s.id), ['s1']);

  const catalog = {
    worldbooks: { primary: 'WB-New', additional: [] },
    entries: new Map([['WB-New', [{ id: '9', name: 'Shared Rule' }]]]),
    regex: [{ id: 'rx1', name: 'New Regex' }],
  };
  const snapWithNames = {
    ...store.snapshots[0],
    worldbooks: { ...store.snapshots[0].worldbooks, entryNames: { 'WB-Old': { '1': 'Shared Rule' } } },
  };
  const calibrated = calibrateCharacterSnapshot(snapWithNames, catalog);
  assert.equal(calibrated.worldbooks.char.primary, 'WB-New');
  assert.deepEqual(calibrated.worldbooks.entries['WB-New'], { '9': false });

  const sum = buildCharacterMigrationSummary(store, store.snapshots[0], 'old.png', { id: 'new.png', name: 'New' }, catalog, { oldPrimaryWorldbook: 'WB-Old' });
  assert.equal(sum.primaryBookFrom, 'WB-Old');
  assert.equal(sum.primaryBookTo, 'WB-New');
});

test('merge sync helpers strictly scope badges and group selection to active keeper', () => {
  const personas = [
    { avatar_id: 'y1', name: '程以窈', description: '主角本人的设定，爱好读书与茶道。' },
    { avatar_id: 'n1', name: '宁雨眠', description: '短设定。' },
    { avatar_id: 'n2', name: '宁雨眠_校园', description: '非常长的一段校园设定文本，用于测试字数优先挑选主人设。' },
  ];
  const groups = detectProliferatedPersonas(personas);
  assert.equal(groups.length, 1);

  // When keeper is 程以窈 (not in 宁雨眠 group), NO unrelated group is active and NO false 同名 badges appear!
  const syncedUnrelated = resolveMergeGroupForKeeper(personas, 'y1', groups);
  assert.equal(syncedUnrelated.activeGroupKey, '');
  assert.deepEqual(syncedUnrelated.activeGroupIds, []);
  assert.deepEqual(syncedUnrelated.activeGroupHits, {});

  // Only 宁雨眠 siblings match when 宁雨眠 is the keeper
  const hitsForN1 = computeMergeHitsForKeeper(personas, 'n1');
  assert.equal(hitsForN1['n2']?.label, '同名');
  assert.equal(hitsForN1['y1'], undefined);

  // pickBestMergeKeeper prioritizes locked > current > longest description
  assert.equal(pickBestMergeKeeper([personas[1], personas[2]], { currentId: '', personaMeta: {} }).avatar_id, 'n2');
  assert.equal(pickBestMergeKeeper([personas[1], personas[2]], { currentId: 'n1', personaMeta: {} }).avatar_id, 'n1');
  assert.equal(pickBestMergeKeeper([personas[1], personas[2]], { currentId: 'n2', personaMeta: { n1: { locked: true } } }).avatar_id, 'n1');
});

test('UI wiring checks for WBO diff modal, migration anti-overflow, and merge clarity', () => {
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  const pmSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');
  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  const caSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../drawer-body-actions.js', import.meta.url), 'utf8');

  assert.doesNotMatch(vmSrc, /展开变动明细/);
  assert.match(vmSrc, /对比新旧版本变化/);
  assert.match(vmSrc, /对比变动/);
  assert.match(vmSrc, /openVersionDiffModal/);
  assert.match(pmSrc, /\.snap-vd-overlay/);
  assert.match(pmSrc, /\.snap-vd-dir-pop/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-sheet\s*\{[^}]*width:\s*min\(94vw,\s*1180px\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-sheet\s*\{[^}]*height:\s*min\(88vh,\s*820px\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vm-item-title\s*\{[^}]*text-overflow:\s*ellipsis/);

  assert.match(ctSrc, /快捷发现：全库疑似分身组/);
  assert.match(ctSrc, /点选任意一组，自动切到该主人设并勾选同组分身/);
  assert.match(ctSrc, /收纳进「\$\{escapeHtml\(keepObj\?\.name \|\| '当前主人设'\)\}」的版本库：/);
  assert.match(caSrc, /resolveMergeGroupForKeeper\(state\.personas, initKeepId\)/);
  assert.match(caSrc, /resolveMergeGroupForKeeper\(state\.personas, item\.id\)/);
  assert.match(idxSrc, /pickBestMergeKeeper\(grp\.items,/);
  assert.match(idxSrc, /computeMergeHitsForKeeper\(state\.personas, keeper\.avatar_id\)/);
});

test('regression: subpages imports resolveWorldbookDisplayLabel and all async click handlers have try/catch', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /import\s*\{[^}]*resolveWorldbookDisplayLabel[^}]*\}\s*from\s*'\.\/worldbook-display\.js'/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const bodySrc = readFileSync(new URL('../drawer-body-actions.js', import.meta.url), 'utf8');
  const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /console\.error\('\[Chrono\] renderSubpage failed:'/);
  assert.match(idxSrc, /shell\.elHeader\.addEventListener\('click', async ev => \{\s*try \{/);
  assert.match(bodySrc, /shell\.elBody\.addEventListener\('click', async ev => \{\s*try \{/);
  assert.match(subpageActionsSrc, /shell\.elSubpage\.addEventListener\('click', async ev => \{\s*try \{/);

  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  assert.match(vmSrc, /shell\.elSubpage\.addEventListener\('click', async event => \{\s*try \{/);
  assert.match(vmSrc, /打开版本升级迁移失败：/);
});

test('migration nodes.map fix, toast sanitization, WBO 2-row diff modal, seg pills & overview density', () => {
  // 1. Safe buildPresetRenderNodes unwrapping in version-migration-view.js
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  assert.match(vmSrc, /const renderedNodes = buildPresetRenderNodes\(/);
  assert.match(vmSrc, /Array\.isArray\(renderedNodes\?\.nodes\)/);

  // 2. WebKit toast stripping & CSS clamp
  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  const ctrlCss = readFileSync(new URL('../drawer-control-style.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /function formatToastMessage\(/);
  assert.match(drawerSrc, /\\\(In '/);
  assert.match(ctrlCss, /\.snap-toast\s*\{[^}]*max-width:\s*min\(92%,\s*380px\);[^}]*max-height:\s*120px;[^}]*-webkit-line-clamp:\s*2;/);

  // 3. WBO 2-row diff modal, container-relative dir popover, downward chevron, sans-serif side-by-side & marker hint
  const vdmSrc = readFileSync(new URL('../version-diff-modal.js', import.meta.url), 'utf8');
  const vdSrc = readFileSync(new URL('../version-diff.js', import.meta.url), 'utf8');
  assert.match(vdmSrc, /系统占位符（无静态正文）/);
  assert.match(vdmSrc, /data-vd-filter=/);
  assert.match(vdmSrc, /--vd-head-h/);
  assert.match(vdmSrc, /22px/);
  assert.doesNotMatch(vdmSrc, /snap-vd-item-badges/);
  const sideFnSlice = vdmSrc.slice(vdmSrc.indexOf('const renderSideBody'), vdmSrc.indexOf('const renderUnifiedBody'));
  assert.doesNotMatch(sideFnSlice, /snap-vd-ln/);
  assert.match(vdSrc, /marker:\s*!!\(sp\.marker \|\| tp\.marker\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-sheet\s*\{[^}]*position:\s*relative;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-chev\s*\{[^}]*transform:\s*rotate\(0deg\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-trigger\.is-open \.snap-vd-chev\s*\{[^}]*transform:\s*rotate\(180deg\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-line\s*\{[^}]*display:\s*block;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vd-dir-pop\s*\{[^}]*inset-inline:\s*12px;[^}]*max-width:\s*460px;/);

  // 4. Segmented control centering
  assert.match(ctrlCss, /\.snap-seg\s*\{[^}]*display:\s*inline-flex;[^}]*padding:\s*3px;/);
  assert.match(ctrlCss, /\.snap-seg button\s*\{[^}]*min-height:\s*0;[^}]*line-height:\s*1;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tok-seg button\s*\{[^}]*min-height:\s*0;[^}]*line-height:\s*1;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-seg button\s*\{[^}]*min-height:\s*0;[^}]*line-height:\s*1;/);

  // 5. Snapshot overview density & jitter prevention
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(subSrc, /data-vs-pick-char="1"/);
  assert.match(subSrc, /data-vs-manage-dims="1"/);
  assert.match(subSrc, /data-vs-dim-quick-add=/);
  assert.match(subSrc, /snap-switch is-compact/);
  assert.match(idxSrc, /tokenStatsStale/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-sub-body\s*\{[^}]*scrollbar-gutter:\s*stable;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-switch\.is-compact\s*\{[^}]*width:\s*32px;[^}]*height:\s*18px;/);
});

test('symmetric 角色设定/User 人设 card headers and unified 2-level secondary button system', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const skinSrc = readFileSync(new URL('../skin.js', import.meta.url), 'utf8');
  const ctrlCss = readFileSync(new URL('../drawer-control-style.js', import.meta.url), 'utf8');

  assert.match(subSrc, /角色设定\$\{snap\.charName \? ` · \$\{escapeHtml\(snap\.charName\)\}` : ''\}/);
  assert.match(subSrc, /User 人设\$\{curPv\.name \? ` · \$\{escapeHtml\(curPv\.name\)\}` : ''\}/);
  assert.match(subSrc, /id="snap-vs-cv-pers"/);
  assert.match(subSrc, /id="snap-vs-cv-scen"/);
  assert.doesNotMatch(subSrc, /id="snap-vs-save-as-btn"[^>]*soft/);
  assert.doesNotMatch(subSrc, /class="snap-btn soft" id="snap-vs-save-as-btn"/);

  assert.match(skinSrc, /'--snap-btn-bg':/);
  assert.match(skinSrc, /'--snap-btn-bg-hover':/);
  assert.match(skinSrc, /'--snap-btn-border':/);

  assert.match(ctrlCss, /\.snap-btn\.soft\s*\{[^}]*background:\s*var\(--snap-btn-bg[^}]*border-color:\s*var\(--snap-btn-border/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vs-card-title\s*\{[^}]*min-width:\s*0;[^}]*text-overflow:\s*ellipsis;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vs-card-actions\s*\{[^}]*flex-shrink:\s*0;/);
});

test('strict active char detection, clear migration card labels, and default 全部变动 diff filter', () => {
  // 1. readCurrentCharInfo rejects group chats, empty chats, invalid/out-of-bounds indices
  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  const rcSlice = apiSrc.slice(apiSrc.indexOf('export function readCurrentCharInfo()'), apiSrc.indexOf('export function readCurrentChatId()'));
  assert.match(rcSlice, /if \(ctx\?\.groupId\)/);
  assert.match(rcSlice, /if \(!readCurrentChatId\(\)\)/);
  assert.match(rcSlice, /Number\.isInteger\(idx\)/);
  assert.match(rcSlice, /idx >= characters\.length/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /state\.selectedCharId = \(curC\?\.id && curChatId\) \? curC\.id : '';/);
  assert.match(idxSrc, /state\.selectedCharId = \(state\.charInfo\?\.id && state\.chatId\) \? state\.charInfo\.id : '';/);

  // 2. Migration card buttons no longer use ambiguous 查看
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  assert.match(vmSrc, />微调开关<\/button>/);
  assert.match(vmSrc, />原方案<\/button>/);
  assert.doesNotMatch(vmSrc, /data-vm-inspect-preset="\$\{sid\}"[^>]*>查看</);
  assert.doesNotMatch(vmSrc, /data-vm-view-snap="\$\{sid\}"[^>]*>查看</);

  // 3. Diff modal defaults to 全部变动 (changed = diff + added + removed) in natural order
  const vdmSrc = readFileSync(new URL('../version-diff-modal.js', import.meta.url), 'utf8');
  assert.match(vdmSrc, /\['changed', '全部变动'\]/);
  assert.match(vdmSrc, /\['diff', '有修改'\]/);
  assert.match(vdmSrc, /\['added', '新版新增'\]/);
  assert.match(vdmSrc, /\['removed', '旧版移除'\]/);
  assert.match(vdmSrc, /\['carried', '无变动'\]/);
  assert.match(vdmSrc, /\['all', '全部'\]/);
  assert.match(vdmSrc, /if \(counts\.changed > 0\) return 'changed';/);
  assert.match(vdmSrc, /STATUS_ORDER = \{ diff: 0, added: 1, removed: 2, carried: 3 \}/);
  assert.match(vdmSrc, /filterMode !== 'changed' && filterLabel/);
});



