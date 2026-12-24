import { analyzePresetMigration, applyPresetMigrationToSnapshots } from './core.js';

export function findBrokenSnapshotReferences(store, presets = [], characters = []) {
  const presetNames = new Set(presets);
  const charIds = new Set(characters.map(char => char.id));
  const missingDefaults = new Map();
  for (const [charId, snapshotId] of Object.entries(store.bindings.characters)) {
    if (!charIds.has(charId) && !missingDefaults.has(snapshotId)) missingDefaults.set(snapshotId, charId);
  }
  const broken = new Map();
  for (const snap of store.snapshots) {
    const refs = [];
    if (snap.scope.preset && snap.preset?.name && !presetNames.has(snap.preset.name)) {
      refs.push({ mode: 'preset', source: snap.preset.name, label: '预设已失效' });
    }
    const charId = (snap.charId && !charIds.has(snap.charId) && snap.charId) || missingDefaults.get(snap.id);
    if (charId) refs.push({ mode: 'character', source: charId, label: '角色卡已失效' });
    if (refs.length) broken.set(snap.id, refs);
  }
  return broken;
}

export function migrationSources(store, mode, characters) {
  const sources = new Map();
  if (mode === 'character') {
    const charNames = characterVersionLabels(characters);
    for (const snap of store.snapshots) {
      if (snap.charId) sources.set(snap.charId, charNames.get(snap.charId) || snap.charName || snap.charId);
    }
    for (const id of Object.keys(store.bindings.characters)) {
      if (!sources.has(id)) sources.set(id, charNames.get(id) || id);
    }
  } else {
    for (const snap of store.snapshots) {
      if (snap.scope.preset && snap.preset?.name) sources.set(snap.preset.name, snap.preset.name);
    }
  }
  return sources;
}

export function characterVersionLabels(characters) {
  const counts = new Map();
  for (const { name } of characters) counts.set(name, (counts.get(name) || 0) + 1);
  return new Map(characters.map(({ id, name }) => [id, counts.get(name) > 1 ? `${name} · ${id}` : name]));
}

export function migrationSnapshots(store, mode, source) {
  if (!source) return [];
  const defaultId = store.bindings.characters[source];
  return store.snapshots.filter(snap => mode === 'character'
    ? snap.charId === source || snap.id === defaultId
    : snap.scope.preset && snap.preset?.name === source);
}

export function planPresetUpgrade(snapshot, sourcePreset, targetName, targetPreset) {
  const target = { ...targetPreset, groups: (targetPreset.groups || []).filter(group => !group.managedByMembers) };
  const analysis = analyzePresetMigration([snapshot], sourcePreset, target);
  const defaults = Object.fromEntries(analysis.newPrompts.map(prompt => [
    prompt.id, { include: true, enabled: prompt.enabled },
  ]));
  const [updated] = applyPresetMigrationToSnapshots([snapshot], {
    targetPresetName: targetName,
    targetPresetNorm: target,
    analysis,
    newPromptDecisions: defaults,
  });
  return {
    updated,
    carried: analysis.matchedById.length + analysis.matchedByName.length,
    added: analysis.newPrompts.length,
  };
}

export function planCharacterUpgrade(store, selected, source, target) {
  const defaultId = store.bindings.characters[source];
  const moveDefault = selected.some(snap => snap.id === defaultId);
  const updated = selected.map(snap => snap.charId === source
    ? { ...snap, charId: target.id, charName: target.name, updatedAt: Date.now() }
    : snap);
  const bindings = moveDefault ? [
    { charId: source, before: defaultId, after: '' },
    { charId: target.id, before: store.bindings.characters[target.id] || '', after: defaultId },
  ] : [];
  return { updated, bindings };
}

export function applyMigration(store, mode, before, after, bindings = []) {
  const updates = new Map(after.map(snap => [snap.id, snap]));
  store.migrationBackup = {
    name: '迁移前快照备份',
    mode,
    before: structuredClone(before),
    after: structuredClone(after),
    bindings: structuredClone(bindings),
  };
  store.snapshots = store.snapshots.map(snap => updates.get(snap.id) || snap);
  for (const change of bindings) setDefaultBinding(store, change.charId, change.after);
}

function setDefaultBinding(store, charId, snapshotId) {
  if (snapshotId) {
    Object.defineProperty(store.bindings.characters, charId, {
      value: snapshotId, enumerable: true, writable: true, configurable: true,
    });
  } else {
    delete store.bindings.characters[charId];
  }
}

function sameReference(mode, a, b) {
  return mode === 'character'
    ? a.charId === b.charId && a.charName === b.charName
    : a.scope.preset === b.scope.preset && JSON.stringify(a.preset) === JSON.stringify(b.preset);
}

export function undoMigration(store) {
  const backup = store.migrationBackup;
  const current = new Map(store.snapshots.map(snap => [snap.id, snap]));
  const previous = new Map(backup.before.map(snap => [snap.id, snap]));
  const updated = new Map();
  let skipped = 0;
  for (const after of backup.after) {
    const live = current.get(after.id);
    const before = previous.get(after.id);
    if (!live || !before || !sameReference(backup.mode, live, after)) {
      skipped++;
      continue;
    }
    // WHY: undo only migration-owned fields so later name, notes and other edits survive.
    updated.set(live.id, backup.mode === 'character'
      ? { ...live, charId: before.charId, charName: before.charName, updatedAt: Date.now() }
      : { ...live, preset: before.preset, updatedAt: Date.now() });
  }
  const validBindings = backup.bindings.every(change =>
    (store.bindings.characters[change.charId] || '') === change.after
    && (!change.before || current.has(change.before)));
  if (validBindings) {
    for (const change of backup.bindings) setDefaultBinding(store, change.charId, change.before);
  } else {
    skipped += 1;
  }
  store.snapshots = store.snapshots.map(snap => updated.get(snap.id) || snap);
  store.migrationBackup = null;
  return { restored: updated.size, skipped };
}
