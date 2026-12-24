import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore, exportStoreJson, parseImportJson } from '../core.js';
import { getActiveReasoningTemplate, restoreReasoningTemplate } from '../reasoning-format.js';
import {
  applyMigration,
  findBrokenSnapshotReferences,
  migrationSnapshots,
  migrationSources,
  planCharacterUpgrade,
  planPresetUpgrade,
  undoMigration,
} from '../version-migration.js';

test('preset upgrade carries saved switches by ID or name and uses defaults for new prompts', () => {
  const snap = {
    id: 's1', name: 'Story', scope: { preset: true, reasoning: true, api: true },
    reasoning: 'Think XML', api: { model: 'example' },
    preset: {
      name: 'Deleted old preset', prompts: { stable: false, oldId: true },
      promptNames: { oldId: 'Dialogue' }, groups: { oldGroup: false }, groupNames: { oldGroup: 'Style' },
    },
  };
  const target = {
    prompts: [
      { id: 'stable', name: 'Base', enabled: true },
      { id: 'newId', name: 'Dialogue', enabled: false },
      { id: 'extra', name: 'Added', enabled: true },
    ],
    groups: [{ id: 'newGroup', name: 'Style', enabled: true }],
  };
  const plan = planPresetUpgrade(snap, null, 'New preset', target);
  assert.deepEqual(plan.updated.preset.prompts, { stable: false, newId: true, extra: true });
  assert.deepEqual(plan.updated.preset.groups, { newGroup: false });
  assert.deepEqual([plan.carried, plan.added], [2, 1]);
  assert.equal(plan.updated.reasoning, 'Think XML');
  assert.deepEqual(plan.updated.api, snap.api);
  const noSavedStates = { ...snap, preset: { ...snap.preset, prompts: {} } };
  assert.equal(planPresetUpgrade(noSavedStates, null, 'New preset', target).updated.preset.prompts.newId, false);
  assert.equal(snap.preset.name, 'Deleted old preset');
});

test('character migration selects current associations and transfers a selected default with durable undo', () => {
  const store = createEmptyStore();
  store.snapshots = [
    { id: 'a', name: 'Owned', charId: 'old', charName: 'Old', scope: {} },
    { id: 'b', name: 'Old default from another card', charId: 'other', scope: {} },
    { id: 'c', name: 'New default', charId: 'new', scope: {} },
  ];
  store.bindings.characters = { old: 'b', new: 'c' };
  store.bindings.chats = { thread: 'a' };
  const chars = [{ id: 'new', name: 'New' }, { id: 'other', name: 'Other' }];
  assert.deepEqual([...migrationSources(store, 'character', chars).keys()], ['old', 'other', 'new']);
  assert.deepEqual([...findBrokenSnapshotReferences(store, [], chars).keys()], ['a', 'b']);
  const [owned, oldDefault] = migrationSnapshots(store, 'character', 'old');
  assert.deepEqual(planCharacterUpgrade(store, [owned], 'old', chars[0]).bindings, []);
  const plan = planCharacterUpgrade(store, [owned, oldDefault], 'old', chars[0]);
  applyMigration(store, 'character', [owned, oldDefault], plan.updated, plan.bindings);
  const restoredStore = parseImportJson(exportStoreJson(store));
  assert.equal(restoredStore.snapshots[0].charId, 'new');
  assert.equal(restoredStore.snapshots[1].charId, 'other');
  assert.deepEqual(restoredStore.bindings.characters, { new: 'b' });
  assert.deepEqual(restoredStore.bindings.chats, { thread: 'a' });
  restoredStore.snapshots[0].note = 'Edited after migration';
  assert.deepEqual(undoMigration(restoredStore), { restored: 2, skipped: 0 });
  assert.deepEqual(restoredStore.bindings.characters, { old: 'b', new: 'c' });
  assert.equal(restoredStore.snapshots[0].note, 'Edited after migration');
  assert.equal(restoredStore.snapshots[0].charId, 'old');
  assert.equal(restoredStore.migrationBackup, null);
});

test('migration undo preserves later preset changes and newly saved snapshots', () => {
  const store = createEmptyStore();
  const old = { id: 'a', name: 'Before', scope: { preset: true }, preset: { name: 'Old' } };
  store.snapshots.push(old);
  applyMigration(store, 'preset', [old], [{ ...old, preset: { name: 'New' } }]);
  store.snapshots[0].preset = { name: 'Later choice' };
  store.snapshots.push({ id: 'b', name: 'Saved afterwards' });
  assert.deepEqual(undoMigration(store), { restored: 0, skipped: 1 });
  assert.deepEqual(store.snapshots.map(item => item.preset?.name || item.name), ['Later choice', 'Saved afterwards']);
});

test('legacy preset references remain selectable even if the old preset disappeared', () => {
  const store = createEmptyStore();
  store.snapshots = [
    { id: 'a', name: 'Archived', scope: { preset: true }, preset: { name: 'Old' } },
    { id: 'b', name: 'No preset', scope: {} },
  ];
  assert.deepEqual([...migrationSources(store, 'preset', []).keys()], ['Old']);
  assert.deepEqual(findBrokenSnapshotReferences(store, ['New'], []).get('a'), [
    { mode: 'preset', source: 'Old', label: '预设已失效' },
  ]);
  assert.equal(findBrokenSnapshotReferences(store, ['Old', 'New'], []).size, 0);
});

test('reasoning template restore requires an enabled host feature and an exact template', () => {
  const settings = { name: 'Think XML', auto_parse: true };
  const select = new EventTarget();
  select.options = [{ value: 'Think XML' }, { value: 'Custom' }];
  let changes = 0;
  select.addEventListener('change', () => { changes++; });
  assert.equal(getActiveReasoningTemplate(settings, select), 'Think XML');
  assert.equal(restoreReasoningTemplate('Missing', settings, select), false);
  assert.equal(restoreReasoningTemplate('Custom', { ...settings, auto_parse: false }, select), false);
  assert.equal(restoreReasoningTemplate('Custom', settings, select), true);
  assert.equal(select.value, 'Custom');
  assert.equal(changes, 1);
  assert.equal(getActiveReasoningTemplate(settings, null), '');
});
