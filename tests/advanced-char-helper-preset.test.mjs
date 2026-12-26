import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  CHAR_VERSION_TEXT_FIELDS,
  computeCharVersionFingerprint,
  createCharVersionEntry,
  deleteCharVersionEntry,
  detectCharNativeConflict,
  diffCharVersionFields,
  ensureDefaultCharVersion,
  pickCharVersionFields,
  resolveSnapshotCharVersion,
  updateCharVersionEntry,
} from '../char-versions.js';
import {
  applyHelperScriptStatesToList,
  captureHelperScriptStates,
  detectTavernHelperRuntime,
  extractHelperScriptsFromSettings,
  resolveHelperScriptDisplayList,
} from '../tavern-helper-scripts.js';
import { createEmptyStore, duplicateSnapshot, sanitizeStore } from '../core.js';
import { renderCharTab } from '../card-tabs.js';

test('single-Char multi-version enforces 5-field isolation, default backup, conflict detection & diff', () => {
  assert.deepEqual(CHAR_VERSION_TEXT_FIELDS, [
    'description',
    'personality',
    'scenario',
    'system_prompt',
    'post_history_instructions',
  ]);
  const picked = pickCharVersionFields({
    description: 'Bio',
    personality: 'Calm',
    scenario: 'City',
    system_prompt: 'Sys',
    post_history_instructions: 'Post',
    first_mes: 'MUST BE IGNORED',
    alternate_greetings: ['ALT'],
    extensions: { world: 'WB' },
  });
  assert.deepEqual(Object.keys(picked).sort(), [...CHAR_VERSION_TEXT_FIELDS].sort());
  assert.equal('first_mes' in picked, false);

  const fp1 = computeCharVersionFingerprint(picked);
  const fp2 = computeCharVersionFingerprint({ ...picked, first_mes: 'DIFFERENT' });
  assert.equal(fp1, fp2);

  const store = createEmptyStore();
  const def = ensureDefaultCharVersion(store, 'hero.png', picked);
  assert.equal(def.name, '默认原版');
  assert.equal(store.activeCharVersions['hero.png'], def.id);
  assert.equal(detectCharNativeConflict(store, 'hero.png', picked).hasConflict, false);

  const modified = { ...picked, description: 'Modified in ST' };
  const conflict = detectCharNativeConflict(store, 'hero.png', modified);
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.activeVersion.id, def.id);

  const v2 = createCharVersionEntry('黑化线', modified, 'AU note');
  store.charVersions['hero.png'].push(v2);
  const updated = updateCharVersionEntry(store.charVersions['hero.png'], v2.id, { personality: 'Cold' });
  assert.equal(updated.find(v => v.id === v2.id).personality, 'Cold');

  const diff = diffCharVersionFields(def, updated.find(v => v.id === v2.id));
  assert.equal(diff.find(d => d.key === 'description').changed, true);
  assert.equal(diff.find(d => d.key === 'personality').changed, true);
  assert.equal(diff.find(d => d.key === 'scenario').changed, false);

  assert.equal(deleteCharVersionEntry(updated, v2.id).length, 1);

  const cleanStore = sanitizeStore(store);
  assert.equal(cleanStore.charVersions['hero.png'].length, 2);
  assert.equal(cleanStore.activeCharVersions['hero.png'], def.id);
});

test('snapshot character text survives legacy formats and takes precedence over the library when applied', () => {
  const original = { id: 'ver-1', description: 'Original', personality: 'Calm', scenario: 'City' };
  const store = sanitizeStore({
    snapshots: [
      {
        id: 'mixed', name: 'Mixed', scope: { charVersion: true },
        charVersion: {
          id: original.id, name: 'Edited', fields: pickCharVersionFields(original),
          description: 'Edited locally', scenario: '', system_prompt: 'System', post_history_instructions: 'History',
          first_mes: 'Leave the greeting alone',
        },
      },
      { id: 'flat', name: 'Flat', scope: { charVersion: true }, charVersion: { description: 'Flat legacy text' } },
      { id: 'legacy', name: 'Legacy', scope: { charVersion: true }, charVersion: { id: original.id } },
    ],
  });
  const [mixed, flat, legacy] = sanitizeStore(JSON.parse(JSON.stringify(store))).snapshots;
  assert.deepEqual(mixed.charVersion.fields, {
    description: 'Edited locally', personality: 'Calm', scenario: '', system_prompt: 'System', post_history_instructions: 'History',
  });
  assert.equal(Object.hasOwn(mixed.charVersion, 'description'), false);
  assert.deepEqual(resolveSnapshotCharVersion(mixed.charVersion, [original]), {
    fields: mixed.charVersion.fields, activeVersionId: '',
  });
  assert.equal(flat.charVersion.fields.description, 'Flat legacy text');
  assert.deepEqual(resolveSnapshotCharVersion(legacy.charVersion, [original]), {
    fields: pickCharVersionFields(original), activeVersionId: original.id,
  });
  assert.equal(resolveSnapshotCharVersion(legacy.charVersion), null);
  assert.equal(resolveSnapshotCharVersion({ id: original.id, fields: pickCharVersionFields(original) }, [original]).activeVersionId, original.id);
});

test('TavernHelper script helpers detect runtime safely, exclude source code, and apply toggles', () => {
  assert.equal(detectTavernHelperRuntime(null, null), false);
  assert.equal(detectTavernHelperRuntime({}, {}), false);
  assert.equal(detectTavernHelperRuntime({ TavernHelper: {} }, {}), true);
  assert.equal(detectTavernHelperRuntime({}, { tavern_helper: {} }), true);
  assert.equal(detectTavernHelperRuntime({}, { 'JS-Slash-Runner': {} }), true);

  const ext = {
    tavern_helper: {
      script: {
        scripts: [
          { id: 'g1', name: 'Global A', enabled: true, content: 'console.log("secret")' },
          {
            type: 'folder',
            scripts: [{ id: 'g2', name: 'Global B', enabled: false, content: 'alert(1)' }],
          },
        ],
      },
    },
  };
  const charRaw = {
    data: {
      extensions: {
        tavern_helper: {
          scripts: [{ id: 'l1', name: 'Local C', enabled: true, content: 'return 1' }],
        },
      },
    },
  };
  const catalog = extractHelperScriptsFromSettings(ext, charRaw, null);
  assert.equal(catalog.global.length, 2);
  assert.equal(catalog.local.length, 1);
  assert.equal('content' in catalog.global[0], false);

  const captured = captureHelperScriptStates(catalog);
  assert.deepEqual(captured.global, { g1: true, g2: false });
  assert.deepEqual(captured.local, { l1: true });
  assert.equal(captured.names.global.g1, 'Global A');

  const resolved = resolveHelperScriptDisplayList({ g1: true, g_old: false }, { g_old: 'Old Script' }, catalog.global);
  assert.equal(resolved.find(x => x.id === 'g1').deleted, false);
  assert.equal(resolved.find(x => x.id === 'g_old').deleted, true);
  assert.equal(resolved.find(x => x.id === 'g_old').name, 'Old Script');

  const changed = applyHelperScriptStatesToList(ext.tavern_helper.script.scripts, { g1: false, g2: true });
  assert.equal(changed, 2);
  assert.equal(ext.tavern_helper.script.scripts[0].enabled, false);
  assert.equal(ext.tavern_helper.script.scripts[1].scripts[0].enabled, true);
});

test('duplicateSnapshot deep-clones with unique copy names, and Home/Char/Scheme Detail expose new controls', () => {
  const orig = {
    id: 'snap_1',
    name: '主线方案',
    group: '宁为瑜',
    scope: { preset: true },
    preset: { name: 'P1', prompts: { a: true } },
    charVersion: { id: 'cv1', name: '默认原版' },
    updatedAt: 1000,
  };
  const copy1 = duplicateSnapshot(orig, ['主线方案']);
  const copy2 = duplicateSnapshot(orig, ['主线方案', copy1.name]);
  assert.notEqual(copy1.id, orig.id);
  assert.equal(copy1.name, '主线方案 · 副本');
  assert.equal(copy2.name, '主线方案 · 副本 2');
  copy1.preset.prompts.a = false;
  assert.equal(orig.preset.prompts.a, true);

  const shell = {
    elToolbar: { innerHTML: '' },
    elBody: { innerHTML: '' },
    elFooter: { innerHTML: '', hidden: false },
    isConfirmArmed: () => false,
  };
  const store = createEmptyStore();
  store.snapshots = [
    { ...orig, group: '阿花' },
    { ...copy1, group: '宁为瑜' },
    { ...copy2, group: '百川' },
  ];
  const state = {
    tab: 'snapshots',
    store,
    charInfo: { id: 'c1', name: '宁为瑜' },
    characters: [{ id: 'c1', name: '宁为瑜', avatar: 'n.png' }],
    selectedCharId: 'c1',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charSwitchApplySnap: false,
    snapGroup: '',
    snapSearch: '',
    groupPopoverOpen: true,
    groupPopoverQuery: '',
    snapSelectedIds: new Set(),
    expandedCharVerIds: new Set(),
  };

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /function sortHomeGroups\(/);
  assert.match(tabsSrc, /id="snap-group-expand-btn"/);
  assert.match(tabsSrc, /id="snap-group-pop-search"/);
  assert.match(tabsSrc, /data-snap-dup="/);

  state.tab = 'char';
  renderCharTab(shell, state);
  assert.match(shell.elBody.innerHTML, /角色版本/);
  assert.match(shell.elBody.innerHTML, /data-cv-new="c1"/);
  assert.match(shell.elBody.innerHTML, /data-cv-diff="c1"/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /id="snap-vs-change-preset-btn"/);
  assert.match(subSrc, /id="snap-vs-save-as-btn"/);
  assert.match(subSrc, /酒馆助手脚本/);
  assert.match(subSrc, /renderCharDiffSubpage/);
});
