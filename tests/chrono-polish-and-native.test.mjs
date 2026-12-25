import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildMountedWorldbookChips } from '../worldbook-groups.js';
import {
  buildSchemeManifestRows,
  createEmptyStore,
  formatApiSourceLabel,
  formatSnapshotPersonaSummary,
  maskApiEndpoint,
  normalizePersonaVersionName,
  sanitizeStore,
  toggleDraftDimensionOff,
} from '../core.js';
import { calibrateCharacterSnapshot } from '../character-calibration.js';
import { applyMigration, countSourceReferences, planCharacterUpgrade, undoMigration } from '../version-migration.js';
import { buildCharacterSelectorItems } from '../selector-model.js';
import { parseBackgroundUrl } from '../tavern-background.js';
import { CROP_ASPECTS, clampCropState, computeCropSourceRect } from '../avatar-cropper.js';
import { sanitizeSnapshotAvatars, sanitizeWardrobeList } from '../avatar-wardrobe.js';
import {
  NATIVE_CHAR_FILTER_LIST_ID,
  NATIVE_USER_FILTER_LIST_ID,
  collectNativeCharCategories,
  countNativeGroupItems,
  filterCharactersForNativeBar,
  filterPersonasForNativeBar,
  formatNativePaginationRange,
  matchesNativeCharTag,
  matchesNativePersonaTag,
  paginateNativeCharList,
  readPaginationPageSize,
  sliceForNativePage,
  sortCharactersForNativeBar,
} from '../native-tavern-ui.js';
import { buildSkinCssVars, createDefaultSkinSettings, SKIN_PRESETS } from '../skin.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';

test('buildMountedWorldbookChips orders role -> extra -> global -> chat -> persona and deduplicates', () => {
  const chips = buildMountedWorldbookChips({
    charPrimary: 'char_main',
    charAdditional: ['extra_1', 'char_main'],
    globalBooks: ['global_1', 'extra_1'],
    chatBook: 'chat_1',
    personaBook: 'persona_1',
    charNameMap: new Map([['char_main', ['宁为瑜']]]),
  });
  assert.deepEqual(
    chips.map(c => [c.tag, c.name, c.display.primary]),
    [
      ['角色', 'char_main', '宁为瑜'],
      ['附加', 'extra_1', 'extra_1'],
      ['全局', 'global_1', 'global_1'],
      ['聊天', 'chat_1', 'chat_1'],
      ['人设', 'persona_1', 'persona_1'],
    ],
  );
});

test('in-place character calibration remaps regex/worldbook entries, preserves shared books, and undoes cleanly', () => {
  const snap = {
    id: 's1',
    name: '原方案',
    charId: 'c1.png',
    charName: '旧角色',
    scope: { persona: false, worldbooks: true, preset: false, regex: true, api: false },
    regex: {
      global: {},
      character: { r_old: true, r_removed: false },
      preset: {},
      names: { character: { r_old: '状态栏', r_removed: '废除脚本' } },
    },
    worldbooks: {
      global: ['shared_book'],
      char: { primary: 'wb_old', additional: [] },
      chat: null,
      entries: {
        wb_old: { '1': true, '2': false },
        shared_book: { '10': true },
      },
      entryNames: {
        wb_old: { '1': '主线设定', '2': '旧条目' },
      },
      deletedBooks: [],
    },
  };
  const catalog = {
    regex: [{ id: 'r_new', name: '状态栏' }],
    worldbooks: { primary: 'wb_new', additional: [] },
    entries: new Map([['wb_new', [{ id: '99', name: '主线设定' }]]]),
  };
  const calibrated = calibrateCharacterSnapshot(snap, catalog);
  assert.deepEqual(calibrated.regex.character, { r_new: true });
  assert.deepEqual(calibrated.worldbooks.char, { primary: 'wb_new', additional: [] });
  assert.deepEqual(calibrated.worldbooks.entries.wb_new, { '99': true });
  assert.deepEqual(calibrated.worldbooks.entries.shared_book, { '10': true });
  assert.equal(calibrated.worldbooks.entries.wb_old, undefined);

  const store = {
    snapshots: [snap],
    bindings: { chats: { ch1: 's1' }, chatChars: { ch1: 'c1.png' }, characters: { 'c1.png': 's1' } },
    migrationBackup: null,
  };
  assert.equal(countSourceReferences(store, 'character', 'c1.png'), 1);

  const plan = planCharacterUpgrade(store, [snap], 'c1.png', { id: 'c1.png', name: '旧角色' }, catalog);
  assert.equal(plan.bindings.length, 0);
  applyMigration(store, 'character', [snap], plan.updated, plan.bindings);
  assert.deepEqual(store.snapshots[0].regex.character, { r_new: true });

  // User edits name after migration; undo must preserve the new name while restoring regex/worldbook
  store.snapshots[0].name = '改名后方案';
  const undone = undoMigration(store);
  assert.equal(undone.restored, 1);
  assert.equal(store.snapshots[0].name, '改名后方案');
  assert.deepEqual(store.snapshots[0].regex.character, { r_old: true, r_removed: false });
  assert.deepEqual(store.snapshots[0].worldbooks.char, { primary: 'wb_old', additional: [] });
});

test('selector puts deleted characters first with reference count subtitle', () => {
  const items = buildCharacterSelectorItems(
    [{ id: 'live.png', name: '存活角色', avatar: 'live.png' }],
    {},
    {
      extraSources: new Map([['gone.png', '已删角色']]),
      sourceCounts: new Map([['gone.png', 3]]),
    },
  );
  assert.equal(items[0].id, 'gone.png');
  assert.equal(items[0].deleted, true);
  assert.match(items[0].subtitle, /酒馆已删除 · 关联 3 份方案/);
});

test('tavern-background, avatar-cropper math, and avatar-wardrobe sanitizers', () => {
  assert.equal(
    parseBackgroundUrl('url("https://example.com/backgrounds/room.png")', 'https://example.com'),
    '/backgrounds/room.png',
  );
  assert.equal(parseBackgroundUrl('url("https://evil.com/a.png")', 'https://example.com'), '');

  const clamped = clampCropState({ zoom: 0.5, offsetX: 999, offsetY: -999 }, 1000, 500, 200, 200);
  assert.equal(clamped.zoom, 1);
  assert.equal(clamped.offsetX, 100);
  assert.equal(clamped.offsetY, 0);

  const rect = computeCropSourceRect({ zoom: 1, offsetX: 100, offsetY: 0 }, 1000, 500, 200, 200);
  assert.deepEqual(rect, { sx: 0, sy: 0, sw: 500, sh: 500 });

  const wardrobe = sanitizeWardrobeList([
    { id: 'w1', target: 'char', name: '礼服', blobKey: 'wardrobe:w1', createdAt: 1 },
    { id: 'bad', target: 'invalid', name: '跳过', blobKey: '' },
  ]);
  assert.equal(wardrobe.length, 1);
  assert.equal(sanitizeSnapshotAvatars({ char: { blobKey: 'wardrobe:w1', name: '礼服' } }).char.name, '礼服');
});

test('native-tavern-ui pure tag/category filtering helpers never touch native tag_map', () => {
  const pMeta = { 'a.png': { tags: ['现代'] }, 'b.png': { tags: [] } };
  assert.equal(matchesNativePersonaTag('a.png', pMeta, ''), true);
  assert.equal(matchesNativePersonaTag('a.png', pMeta, '现代'), true);
  assert.equal(matchesNativePersonaTag('b.png', pMeta, '现代'), false);
  assert.equal(matchesNativePersonaTag('b.png', pMeta, '__uncategorized__'), true);

  const cMeta = { 'c1.png': { tags: ['甜宠'], series: '宁家' }, 'c2.png': { tags: [], series: '' } };
  const cats = collectNativeCharCategories(['古风'], cMeta);
  assert.deepEqual(cats.sort(), ['古风', '宁家', '甜宠'].sort());
  assert.equal(matchesNativeCharTag('c1.png', cMeta, '宁家'), true);
  assert.equal(matchesNativeCharTag('c1.png', cMeta, '甜宠'), true);
  assert.equal(matchesNativeCharTag('c2.png', cMeta, '__ungrouped__'), true);

  // 3 independent switches: tag/category bars default ON, version bar independent default OFF
  assert.equal(createEmptyStore().settings.showNativeCharBar, true);
  assert.equal(createEmptyStore().settings.showNativeUserTagBar, true);
  assert.equal(createEmptyStore().settings.showNativePersonaBar, false);
  assert.equal(sanitizeStore({}).settings.showNativeCharBar, true);
  assert.equal(sanitizeStore({}).settings.showNativeUserTagBar, true);
  assert.equal(sanitizeStore({}).settings.showNativePersonaBar, false);
  assert.equal(sanitizeStore({ settings: { showNativeCharBar: false } }).settings.showNativeCharBar, false);
  assert.equal(sanitizeStore({ settings: { showNativeUserTagBar: false } }).settings.showNativeUserTagBar, false);
  assert.equal(sanitizeStore({ settings: { showNativePersonaBar: true } }).settings.showNativePersonaBar, true);

  const allChars = [
    { id: 'c1.png', chid: 0, name: '角色A' },
    { id: 'c2.png', chid: 1, name: '角色B' },
    { id: 'c3.png', chid: 620, name: '景溯四季' },
  ];
  const fullMeta = {
    'c1.png': { tags: ['甜宠'], series: '宁家' },
    'c2.png': { tags: [], series: '' },
    'c3.png': { tags: ['古风'], series: '' },
  };
  assert.deepEqual(filterCharactersForNativeBar(allChars, fullMeta, '古风').map(c => c.id), ['c3.png']);
  assert.deepEqual(filterCharactersForNativeBar(allChars, fullMeta, '__ungrouped__').map(c => c.id), ['c2.png']);
  assert.equal(filterCharactersForNativeBar(allChars, fullMeta, '').length, 3);
  assert.equal(NATIVE_CHAR_FILTER_LIST_ID, 'chrono-native-char-filter-list');

  const allPersonas = [
    { avatar_id: 'u1.png', name: '人设1' },
    { avatar_id: 'u2.png', name: '人设2' },
    { avatar_id: 'u3.png', name: '人设3' },
  ];
  const fullPMeta = { 'u1.png': { tags: ['古代'] }, 'u2.png': { tags: [] }, 'u3.png': { tags: ['现代'] } };
  assert.deepEqual(filterPersonasForNativeBar(allPersonas, fullPMeta, '现代').map(p => p.avatar_id), ['u3.png']);
  assert.deepEqual(filterPersonasForNativeBar(allPersonas, fullPMeta, '__uncategorized__').map(p => p.avatar_id), ['u2.png']);
  assert.equal(NATIVE_USER_FILTER_LIST_ID, 'chrono-native-user-filter-list');

  const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(styleCss, /#4e6e81/i);
  assert.doesNotMatch(styleCss, /border-left:\s*2\.5px/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /id="snap-set-native-char-bar"/);
  assert.match(subSrc, /id="snap-set-native-user-tag-bar"/);
  assert.match(subSrc, /id="snap-set-native-bar"/);
  assert.match(subSrc, /在酒馆原生角色列表内联 Chrono 分组按钮/);
  assert.match(subSrc, /在原生 User 界面显示分类条/);
  assert.match(subSrc, /在酒馆原生人设面板内联 Chrono 版本按钮/);

  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ctSrc, /snap-current-char-heading/);
  assert.doesNotMatch(ctSrc, /点顶部「\+ 标签」可新建标签并给 User 打多个标签。/);

  const nativeSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
  assert.match(nativeSrc, /data-chrono-cloned/);
  assert.doesNotMatch(nativeSrc, /class="chrono-native-char-row"/);
  assert.match(nativeSrc, /setAttribute\('data-chrono-char-avatar'|data-chrono-char-avatar=/);
  assert.match(nativeSrc, /className\s*=\s*`avatar-container|class="avatar-container/);
  assert.match(nativeSrc, /class="chrono-native-pop-item/);

  const bigCharList = Array.from({ length: 120 }, (_, i) => ({ id: `c${i}.png`, name: `Role ${i}` }));
  const page1 = paginateNativeCharList(bigCharList, 1, 50);
  assert.equal(page1.items.length, 50);
  assert.equal(page1.totalPages, 3);
  const page3 = paginateNativeCharList(bigCharList, 99, 50);
  assert.equal(page3.page, 3);
  assert.equal(page3.items.length, 20);

  const pmSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');
  assert.match(pmSrc, /snap-batch-tag-pop, \.snap-group-popover/);
  assert.match(pmSrc, /snap-group-popover, \[data-action="toggle-group-popover"\], #snap-group-expand-btn/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /return\s*\{[\s\S]*elDrawerMain,/);

  const skinSrc = readFileSync(new URL('../skin.js', import.meta.url), 'utf8');
  assert.match(skinSrc, /classList\.toggle\('is-dark', resolved\.theme === 'dark'\)/);

  const dbSrc = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
  assert.match(dbSrc, /snapshotSort:/);
  assert.match(dbSrc, /snapshotPinnedFirst:/);
});

test('UI & CSS guards: Liquid Glass popovers, no Home footer, picker 14px/11.5px, clean native bar', () => {
  const lightVars = buildSkinCssVars(createDefaultSkinSettings()).vars;
  const darkVars = buildSkinCssVars(SKIN_PRESETS.find(p => p.isDark)).vars;
  assert.equal(lightVars['--snap-menu-bg'], 'rgba(255, 255, 255, 0.82)');
  assert.equal(darkVars['--snap-menu-bg'], 'rgba(24, 27, 34, 0.84)');
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more-menu \{[\s\S]*?blur\(28px\) saturate\(185%\)/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-tb-row:has\(\.snap-more\[open\]\)/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const footerFn = tabsSrc.match(/export function renderFooter[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(footerFn, /snap-save-new-btn/);
  assert.doesNotMatch(footerFn, /snap-migration-open/);
  assert.match(tabsSrc, /id="snap-open-migration-btn"/);
  assert.match(tabsSrc, /snap-home-save-btn/);
  assert.match(tabsSrc, /data-wb-quick-pick=/);

  const pickerSrc = readFileSync(new URL('../worldbook-picker.js', import.meta.url), 'utf8');
  assert.doesNotMatch(pickerSrc, /snap-bp-count/);
  assert.match(pickerSrc, /全部 \$\{allItems\.length\}/);
  assert.match(CHRONO_POLISH_STYLE, /font-size: 14px !important;[\s\S]*?font-weight: 600 !important;/);
  assert.match(CHRONO_POLISH_STYLE, /font-size: 11\.5px !important;[\s\S]*?font-weight: 400 !important;/);

  const nativeSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
  const nativeCode = nativeSrc.replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(nativeCode, /放回原生/);
  assert.doesNotMatch(nativeCode, /tag_map/);
  assert.doesNotMatch(nativeCode, /Chrono 版本|Chrono 分类|Chrono 标签/);
  assert.match(nativeSrc, /chrono-inline-trigger/);
  assert.match(nativeSrc, /chrono-native-popover/);
  assert.match(nativeSrc, /setTriggerContent\(btn, '版本', \{ withIcon: false \}\)/);
  assert.match(nativeSrc, /NATIVE_CHEVRON_DOWN_SVG/);
  assert.doesNotMatch(nativeSrc, /[▾▴▼▲]/);
  assert.doesNotMatch(nativeSrc, /style\.display\s*=/);
  assert.match(nativeSrc, /分组/);
  assert.match(nativeSrc, /版本管理/);
  assert.match(nativeSrc, /normalizePersonaVersionName/);
});

test('avatar 2:3 PNG sync, no mobile half-screen/corner mark, no flicker on group switch, clean Home actions & persona summary', () => {
  // Exact SillyTavern native 2:3 portrait dimensions
  assert.deepEqual(CROP_ASPECTS['2:3'], { ratio: 2 / 3, outW: 400, outH: 600, label: '2:3' });

  const peSrc = readFileSync(new URL('../persona-editor-subpage.js', import.meta.url), 'utf8');
  assert.match(peSrc, /aspect:\s*'2:3'/);
  assert.match(peSrc, /allowAspectSwitch:\s*true/);
  assert.match(peSrc, /format:\s*'image\/png'/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /cache:\s*'reload'/);
  assert.match(apiSrc, /USER_AVATAR_UPDATED/);

  // Auto backup/default suffixes omitted; custom version names preserved
  assert.equal(formatSnapshotPersonaSummary({ name: '池清涟', versionName: '切换前备份' }), '池清涟');
  assert.equal(formatSnapshotPersonaSummary({ name: '池清涟', versionName: '切换前备份（池清涟）' }), '池清涟');
  assert.equal(formatSnapshotPersonaSummary({ name: '池清涟', versionName: '默认版本' }), '池清涟');
  assert.equal(formatSnapshotPersonaSummary({ name: '池清涟', versionName: '古代线' }), '池清涟·古代线');

  // No 半屏 button, no ugly mobile bottom-right corner mark
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tabsSrc, /snap-mobile-size/);
  assert.doesNotMatch(tabsSrc, /半屏/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /content:\s*""[\s\S]*?is-br/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-plan-card \.snap-card-actions,[\s\S]*?flex-wrap:\s*nowrap/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-home-search-row \.snap-input-wrap \{[\s\S]*?height:\s*34px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-home-save-btn \{[\s\S]*?height:\s*34px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-home-search-row \.snap-more > summary \{[\s\S]*?height:\s*34px/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-chip\.active,[\s\S]*?box-shadow:\s*none;/);

  // Switching snapshot group refreshes ONLY body, not toolbar/dashboard avatars
  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const grpBlock = indexSrc.match(/const grpBtn = t\.closest\('\[data-snap-group\]'\);[\s\S]*?return;\s*\}/)?.[0] || '';
  assert.match(grpBlock, /renderSnapshotsBody/);
  assert.doesNotMatch(grpBlock, /renderSnapshotsTab/);
});

test('scheme detail helpers, full-dimension toggles, API readability, scroll fix & regex catalog guard', () => {
  assert.equal(formatApiSourceLabel('custom'), '自定义反代');
  assert.equal(formatApiSourceLabel('openai'), 'OpenAI');
  assert.equal(formatApiSourceLabel('claude'), 'Claude');
  assert.equal(formatApiSourceLabel('makersuite'), 'Google AI Studio');
  assert.equal(formatApiSourceLabel('my-provider'), 'my-provider');
  assert.equal(formatApiSourceLabel(''), '未指定');

  assert.equal(maskApiEndpoint('https://api.blanka.cc/v1/chat/completions'), 'api.blanka.cc');
  assert.equal(maskApiEndpoint('http://127.0.0.1:8080/v1'), '127.0.0.1:8080');
  assert.equal(maskApiEndpoint(''), '');

  const draft = {
    name: '测试方案',
    scope: { persona: true, worldbooks: true, preset: true, regex: true, api: true, greeting: true },
    persona: { name: '池清涟', versionName: '切换前备份' },
    worldbooks: { entries: { wb1: { '1': true, '2': false } }, global: [] },
    preset: { name: '预设A', prompts: { p1: true, p2: false } },
    regex: { global: { g1: true }, character: { c1: false }, preset: {} },
    api: { profileName: '', source: 'custom', model: 'gemini-pro', customUrl: 'https://api.blanka.cc/v1' },
    greeting: 0,
  };
  const rows = buildSchemeManifestRows(draft);
  assert.equal(rows.length, 10);
  assert.equal(rows.find(r => r.id === 'charVersion').label, '角色设定');
  assert.equal(rows.find(r => r.id === 'persona').label, '用户人设');
  assert.equal(rows.find(r => r.id === 'persona').value, '池清涟');
  assert.equal(rows.find(r => r.id === 'worldbooks').value, '1 本 · 1 条已开');
  assert.equal(rows.find(r => r.id === 'preset').value, '预设A · 1/2');
  assert.equal(rows.find(r => r.id === 'regex').value, '共 1/2 条已开');
  assert.equal(rows.find(r => r.id === 'api').value, 'gemini-pro');
  assert.equal(rows.find(r => r.id === 'greeting'), undefined);

  toggleDraftDimensionOff(draft, 'api');
  assert.equal(draft.scope.api, false);
  assert.equal(draft.api, null);

  toggleDraftDimensionOff(draft, 'worldbooks');
  assert.equal(draft.scope.worldbooks, false);
  assert.equal(draft.worldbooks, null);

  // Scroll fix present & scoped to exclude bookPicker
  assert.match(DRAWER_CARD_STYLE, /\.snap-subpage:not\(\.is-book-picker\) \.snap-sub-body > \* \{[\s\S]*?flex-shrink: 0;/);

  // UI guards for all 5 tabs & unified copy
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /方案信息/);
  assert.match(subSrc, /应用方案/);
  assert.match(subSrc, /绑定角色\/聊天/);
  assert.match(subSrc, /编辑信息/);
  assert.match(subSrc, /方案清单总览/);
  assert.match(subSrc, /data-vs-dim-toggle=/);
  assert.match(subSrc, /data-vs-wb-remove=/);
  assert.match(subSrc, /id="snap-vs-wb-add-btn"/);
  assert.match(subSrc, /data-vs-pr-expand=/);
  assert.match(subSrc, /id="snap-vs-api-profile-btn"/);
  assert.match(subSrc, /id="snap-vs-api-url-toggle"/);
  assert.match(subSrc, /自定义配置/);
  assert.doesNotMatch(subSrc, /未绑定配置名/);
  assert.doesNotMatch(subSrc, /远程绑定/);
  assert.doesNotMatch(subSrc, /应用快照/);
  assert.doesNotMatch(subSrc, /<details class="snap-apply-advanced">/);

  // Character regex catalog must return null (not []) when regex_scripts is missing on card
  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /hasOwnProperty\.call\(card\.data\.extensions, 'regex_scripts'\)\) return null;/);
  assert.doesNotMatch(apiSrc, /当前未选择角色，无法收录角色设定/);
});

test('enlarged avatars, guide strip height, legacy backup rename, user tag native sync & snapshot detail editing', () => {
  assert.equal(normalizePersonaVersionName('切换前备份'), '默认原版');
  assert.equal(normalizePersonaVersionName('切换前备份 · 池清涟'), '默认原版');
  assert.equal(normalizePersonaVersionName('切换前备份（现代线）'), '默认原版');
  assert.equal(normalizePersonaVersionName('古代版'), '古代版');

  const sanitized = sanitizeStore({
    personaVersions: {
      'u1.png': [{ id: 'pv1', name: '切换前备份 · 池清涟', description: 'hi' }],
    },
  });
  assert.equal(sanitized.personaVersions['u1.png'][0].name, '默认原版');

  assert.match(CHRONO_POLISH_STYLE, /\.snap-dashboard-avatar\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;[^}]*border-radius:\s*12px;/);
  assert.match(CHRONO_POLISH_STYLE, /object-position:\s*center center !important;/);
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /object-position:\s*center (?:top|20%)/);
  assert.doesNotMatch(DRAWER_CARD_STYLE, /object-position:\s*center (?:top|20%)/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-thumb-box\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;[^}]*border-radius:\s*12px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-entry-guide\s*\{[^}]*flex-shrink:\s*0;[^}]*height:\s*auto;[^}]*min-height:\s*fit-content;[^}]*overflow:\s*visible;/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-sub-tabs\s*\{[^}]*min-height:\s*36px;[^}]*overflow-y:\s*visible;[^}]*flex-shrink:\s*0;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-vs-manifest-switch-slot\s*\{[^}]*flex:\s*0 0 36px;/);

  // Narrow-window zero-overflow & wrapping guards
  assert.match(CHRONO_POLISH_STYLE, /\.snap-char-preview-head\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-char-preview-label\s*\{[^}]*white-space:\s*nowrap;[^}]*flex-shrink:\s*0;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-user-meta-bar\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-char-greet-head-top\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-plan-foot\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-card-actions\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tb-row \.snap-input-wrap\s*\{[^}]*flex:\s*1 1 120px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-home-search-row \.snap-input-wrap\s*\{[^}]*flex:\s*1 1 120px;/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-tb-row\s*\{[^}]*flex-wrap:\s*wrap;/);
  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.match(ctSrc, /class="snap-row snap-char-preview-actions"/);

  // Native UI inline positioning, thin-line SVG icon, pure in-place char filter, sort fidelity & anti-loss observers
  const nativeSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
  const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(styleCss, /object-position:\s*center top/);
  assert.match(styleCss, /\.chrono-inline-trigger\.is-user-group\s*\{[^}]*margin:\s*0 0 0 8px !important;/);
  assert.match(styleCss, /\.chrono-native-popover\s*\{[\s\S]*?var\(--SmartThemeBlurTintColor/);
  assert.doesNotMatch(styleCss, /\.chrono-native-char-row/);
  assert.match(nativeSrc, /const NATIVE_GROUP_ICON_SVG = '<svg class="chrono-inline-ico" width="14" height="14"/);
  assert.doesNotMatch(nativeSrc, /fa-folder-open/);
  assert.match(nativeSrc, /isActionIconRow/);
  assert.match(nativeSrc, /charPanelObs = new MutationObserver/);
  assert.match(nativeSrc, /userPanelObs = new MutationObserver/);
  assert.match(nativeSrc, /buildClonedNativePersonaCard/);
  assert.match(nativeSrc, /buildClonedNativeCharCard/);
  assert.match(nativeSrc, /canFilterInPlace/);
  assert.doesNotMatch(nativeSrc, /<div class="persona_description">/);

  // Verify native character sort order helper
  const sortable = [
    { name: 'Beta', dateAdded: 100, fav: false },
    { name: 'Alpha', dateAdded: 300, fav: true },
    { name: 'Gamma', dateAdded: 200, fav: false },
  ];
  assert.deepEqual(sortCharactersForNativeBar(sortable, { field: 'date_added', order: 'desc' }).map(c => c.name), ['Alpha', 'Gamma', 'Beta']);
  assert.deepEqual(sortCharactersForNativeBar(sortable, { field: 'name', order: 'asc' }).map(c => c.name), ['Alpha', 'Beta', 'Gamma']);
  assert.deepEqual(sortCharactersForNativeBar(sortable, { field: 'fav', order: 'desc' })[0].name, 'Alpha');

  // Unified magazine serif header typography & 整理分身 cleanup
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root \.snap-title,\s*\.snap-root \.snap-sub-title\s*\{[^}]*"Songti SC"[^}]*font-size:\s*16\.5px;[^}]*font-weight:\s*600;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-root \.snap-title\.is-serif-en,\s*\.snap-root \.snap-sub-title\.is-serif-en\s*\{[^}]*"Georgia"[^}]*font-style:\s*italic;[^}]*font-size:\s*17\.5px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-merge-cand-row \.snap-thumb-box,\s*#snap-merge-keep-btn \.snap-picker-thumb\s*\{[^}]*width:\s*40px;[^}]*height:\s*40px;[^}]*border-radius:\s*10px;/);
  assert.doesNotMatch(ctSrc, /返回 User 列表/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /isEnglishHeaderTitle/);
  assert.match(tabsSrc, /'整理分身'/);

  const caSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  assert.match(caSrc, /syncNativePersonaBar\?\.\(\)/);
  assert.match(caSrc, /renderHeader\(shell, state\)/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /is-serif-en/);
  assert.doesNotMatch(subSrc, /data-vs-pick-char="1"/);
  assert.match(subSrc, /data-vs-manage-dims="1"/);
  assert.match(subSrc, /id="snap-vs-bind-btn"/);
  assert.match(subSrc, /data-vs-pick-persona="1"/);
  assert.match(subSrc, /data-vs-edit-charver="1"/);
  assert.match(subSrc, /data-vs-edit-persona="1"/);
  assert.match(subSrc, /id="snap-vs-pick-persona-btn"/);
  assert.match(subSrc, /id="snap-vs-charver-editor"/);
  assert.match(subSrc, /id="snap-vs-persona-editor"/);
  assert.match(subSrc, /data-vs-pick-reasoning="1"/);
  const tokenIdx = subSrc.indexOf('id="snap-vs-token-card"');
  const cvIdx = subSrc.indexOf('id="snap-vs-charver-editor"');
  const pvIdx = subSrc.indexOf('id="snap-vs-persona-editor"');
  assert.ok(tokenIdx > 0 && cvIdx > tokenIdx && pvIdx > cvIdx, 'charver and persona cards must be fixed below token card');

  assert.match(ctSrc, /快捷发现：全库疑似分身组/);
  assert.match(ctSrc, /点选任意一组，自动切到该主人设并勾选同组分身/);
  assert.match(ctSrc, /g\.chipLabel/);
  assert.match(ctSrc, /activeGroupIds/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /fetchFullCharacterDetails/);
  assert.match(idxSrc, /openDraftCharPicker/);
  assert.match(idxSrc, /openDraftPersonaPicker/);
  assert.match(idxSrc, /data-vs-pick-persona/);
  assert.match(idxSrc, /state\.tab === 'user' && state\.userView && state\.userView !== 'main'/);
});

test('native group popover inline create/assign, 0-tag visibility, pagination slicing, and in-place grid layout safety', () => {
  // Pagination helpers
  const items = Array.from({ length: 18 }, (_, i) => ({ id: i + 1 }));
  const p1 = sliceForNativePage(items, 1, 5);
  assert.equal(p1.items.length, 5);
  assert.equal(p1.totalPages, 4);
  assert.equal(p1.start, 1);
  assert.equal(p1.end, 5);
  const p4 = sliceForNativePage(items, 99, 5);
  assert.equal(p4.page, 4);
  assert.equal(p4.items.length, 3);
  assert.equal(p4.start, 16);
  assert.equal(p4.end, 18);

  assert.equal(formatNativePaginationRange(18, 1, 5), '1-5 .. 18');
  assert.equal(formatNativePaginationRange(18, 4, 5, 'of'), '16-18 of 18');
  assert.equal(formatNativePaginationRange(0, 1, 5), '0-0 .. 0');

  assert.equal(readPaginationPageSize({ querySelector: () => ({ value: '10 / 页' }) }, 5), 10);
  assert.equal(readPaginationPageSize({ querySelector: () => ({ value: '50' }) }, 5), 50);
  assert.equal(readPaginationPageSize({ querySelector: () => null }, 5), 5);

  // Group counts
  const uCounts = countNativeGroupItems(
    [{ avatar_id: 'a' }, { avatar_id: 'b' }, { avatar_id: 'c' }],
    { a: { tags: ['现代'] }, c: { tags: ['现代', '古代'] } },
    'user',
    ['现代', '古代'],
  );
  assert.equal(uCounts.total, 3);
  assert.equal(uCounts.ungrouped, 1);
  assert.equal(uCounts.byGroup['现代'], 2);
  assert.equal(uCounts.byGroup['古代'], 1);

  const cCounts = countNativeGroupItems(
    [{ id: '1' }, { id: '2' }, { id: '3' }],
    { '1': { tags: ['甜宠'], series: '宁家' }, '2': { tags: [], series: '' } },
    'char',
    ['甜宠', '宁家'],
  );
  assert.equal(cCounts.total, 3);
  assert.equal(cCounts.ungrouped, 2);
  assert.equal(cCounts.byGroup['甜宠'], 1);
  assert.equal(cCounts.byGroup['宁家'], 1);

  // Source guards: 0-tag always visible, Lucide chevron rotation, inline create/assign, no sibling wrapper creation, class mutation observer
  const nativeSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
  const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(nativeSrc, /还没有分组，可在下方直接新建/);
  assert.match(nativeSrc, /\+ 新建分组/);
  assert.match(nativeSrc, /批量整理…/);
  assert.match(nativeSrc, /data-chrono-create-input/);
  assert.match(nativeSrc, /data-chrono-assign-tag/);
  assert.match(nativeSrc, /attributes:\s*true,\s*attributeFilter:\s*\['class'\]/);
  assert.doesNotMatch(nativeSrc, /if \(!listEl \|\| !anchor\?\.container \|\| !tags\.length\)/);
  assert.doesNotMatch(nativeSrc, /if \(!listEl \|\| !anchor\?\.container \|\| !categories\.length\)/);
  assert.doesNotMatch(nativeSrc, /insertAdjacentElement\('afterend', filterList\)/);
  assert.doesNotMatch(nativeSrc, /[▾▴▼▲]/);
  assert.doesNotMatch(nativeSrc, /style\.display\s*=/);
  assert.match(styleCss, /\.chrono-inline-trigger\.is-open \.chrono-inline-caret\s*\{[^}]*rotate\(180deg\)/);
});
