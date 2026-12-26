import { analyzePresetMigration, applyPresetMigrationToSnapshots } from './core.js';
import { calibrateCharacterSnapshot } from './character-calibration.js';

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
    if (snap.scope?.preset && snap.preset?.name && !presetNames.has(snap.preset.name)) {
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
      if (snap.scope?.preset && snap.preset?.name) sources.set(snap.preset.name, snap.preset.name);
    }
  }
  return sources;
}

export function characterVersionLabels(characters) {
  const counts = new Map();
  for (const { name } of characters) counts.set(name, (counts.get(name) || 0) + 1);
  return new Map(characters.map(({ id, name }) => [id, counts.get(name) > 1 ? `${name} · ${id}` : name]));
}

export function migrationSnapshots(store, mode, source, { oldPrimaryWorldbook = '' } = {}) {
  if (!source) return [];
  const defaultId = store.bindings.characters[source];
  const oldBook = String(oldPrimaryWorldbook || '').trim();
  return store.snapshots.filter(snap => {
    if (mode !== 'character') return snap.scope?.preset && snap.preset?.name === source;
    if (snap.charId === source || snap.id === defaultId) return true;
    if (oldBook && snap.scope?.worldbooks && snap.worldbooks) {
      if (snap.worldbooks.char?.primary === oldBook) return true;
      if (snap.worldbooks.entries && Object.prototype.hasOwnProperty.call(snap.worldbooks.entries, oldBook)) return true;
    }
    return false;
  });
}

export function planPresetUpgrade(snapshot, sourcePreset, targetName, targetPreset, customOverrides = null) {
  const target = { ...targetPreset, groups: (targetPreset.groups || []).filter(group => !group.managedByMembers) };
  const analysis = analyzePresetMigration([snapshot], sourcePreset, target);
  const defaults = Object.fromEntries(analysis.newPrompts.map(prompt => [
    prompt.id, { include: true, enabled: prompt.enabled },
  ]));
  const [rawUpdated] = applyPresetMigrationToSnapshots([snapshot], {
    targetPresetName: targetName,
    targetPresetNorm: target,
    analysis,
    newPromptDecisions: defaults,
  });

  // Apply user fine-tuned switch overrides from the interactive full preset inspector.
  const updated = customOverrides && typeof customOverrides === 'object' && rawUpdated?.preset
    ? {
        ...rawUpdated,
        preset: {
          ...rawUpdated.preset,
          prompts: {
            ...(rawUpdated.preset.prompts || {}),
            ...Object.fromEntries(
              Object.entries(customOverrides)
                .filter(([, val]) => typeof val === 'boolean')
                .map(([id, val]) => [id, val]),
            ),
          },
        },
      }
    : rawUpdated;

  const finalEnabled = updated?.preset?.prompts || {};
  const matchedRaw = [...(analysis.matchedById || []), ...(analysis.matchedByName || [])];
  const matchedOldIds = new Set(matchedRaw.map(m => String(m.oldId || m.targetId || m.id || '')));
  const matchedEntries = matchedRaw.map(m => {
    const id = m.targetId || m.targetPrompt?.id || m.id || '';
    const name = m.name || m.targetPrompt?.name || m.sourcePrompt?.name || id;
    return { id, name, enabled: Object.prototype.hasOwnProperty.call(finalEnabled, id) ? !!finalEnabled[id] : !!m.enabled };
  });
  const addedEntries = (analysis.newPrompts || []).map(p => ({
    id: p.id,
    name: p.name || p.id,
    enabled: Object.prototype.hasOwnProperty.call(finalEnabled, p.id) ? !!finalEnabled[p.id] : !!p.enabled,
  }));
  const srcPrompts = Array.isArray(sourcePreset?.prompts) ? sourcePreset.prompts : [];
  const srcPromptMap = new Map(srcPrompts.map(p => [String(p.id), p]));
  const removedIds = new Set();
  const removedEntries = [];
  for (const p of srcPrompts) {
    const pid = String(p.id);
    if (!matchedOldIds.has(pid) && !removedIds.has(pid)) {
      removedIds.add(pid);
      removedEntries.push({ id: pid, name: p.name || pid, enabled: false });
    }
  }
  const snapPromptKeys = Object.keys(snapshot?.preset?.prompts || {});
  for (const pid of snapPromptKeys) {
    if (!matchedOldIds.has(pid) && !removedIds.has(pid)) {
      removedIds.add(pid);
      const srcP = srcPromptMap.get(pid);
      removedEntries.push({ id: pid, name: srcP?.name || snapshot?.preset?.promptNames?.[pid] || pid, enabled: false });
    }
  }

  return {
    updated,
    carried: matchedEntries.length,
    added: addedEntries.length,
    removed: removedEntries.length,
    details: {
      matched: matchedEntries,
      added: addedEntries,
      removed: removedEntries,
    },
  };
}

export function buildCharacterMigrationSummary(store, snap, source, target, catalog = null, { oldPrimaryWorldbook = '' } = {}) {
  const fromName = snap?.charName || source || '未知角色';
  const toName = target?.name || target?.id || '未知角色';
  const affectedBindings = Object.entries(store?.bindings?.chats || {})
    .filter(([chatId, snapId]) => snapId === snap?.id || store?.bindings?.chatChars?.[chatId] === source)
    .length + (store?.bindings?.characters?.[source] === snap?.id ? 1 : 0);
  const primaryBookFrom = snap?.worldbooks?.char?.primary || oldPrimaryWorldbook || '';
  const primaryBookTo = catalog?.worldbooks?.primary || catalog?.primaryWorldbook || target?.primaryWorldbook || primaryBookFrom;

  const carried = [];
  const added = [];
  const removed = [];
  const oldRegex = snap?.regex?.character;
  const oldRegexIds = Array.isArray(oldRegex) ? oldRegex : Object.keys(oldRegex || {});
  const oldRegexNames = snap?.regex?.names?.character || {};
  const liveRegexList = Array.isArray(catalog?.regexes)
    ? catalog.regexes
    : (Array.isArray(catalog?.regex) ? catalog.regex : null);
  if (liveRegexList) {
    const liveMap = new Map(liveRegexList.map(r => [String(r.id), r.scriptName || r.name || String(r.id)]));
    const oldSet = new Set(oldRegexIds.map(String));
    for (const id of oldRegexIds) {
      const sid = String(id);
      if (liveMap.has(sid)) carried.push(liveMap.get(sid));
      else removed.push(oldRegexNames[sid] || sid);
    }
    for (const [sid, nm] of liveMap.entries()) {
      if (!oldSet.has(sid)) added.push(nm);
    }
  }

  return {
    fromName,
    toName,
    affectedBindings,
    primaryBookFrom,
    primaryBookTo,
    regexDiff: { carried, added, removed },
  };
}

export function countSourceReferences(store, mode, source) {
  if (!source) return 0;
  const ids = new Set();
  const existing = new Set((store.snapshots || []).map(s => s?.id));
  if (mode === 'character') {
    for (const snap of store.snapshots || []) {
      if (snap?.charId === source) ids.add(snap.id);
    }
    const defaultId = store.bindings?.characters?.[source];
    if (defaultId && existing.has(defaultId)) ids.add(defaultId);
    const chatChars = store.bindings?.chatChars || {};
    const chats = store.bindings?.chats || {};
    for (const [chatId, snapId] of Object.entries(chats)) {
      if (chatChars[chatId] === source && existing.has(snapId)) {
        ids.add(snapId);
      }
    }
  } else {
    for (const snap of store.snapshots || []) {
      if (snap?.scope?.preset && snap.preset?.name === source) ids.add(snap.id);
    }
  }
  return ids.size;
}

export function planCharacterUpgrade(store, selected, source, target, catalog = null, { oldPrimaryWorldbook = '' } = {}) {
  const isSameChar = source === target.id;
  const defaultId = store.bindings.characters[source];
  const moveDefault = !isSameChar && selected.some(snap => snap.id === defaultId);
  const updated = selected.map(snap => {
    let next = snap.charId === source
      ? {
          ...snap,
          charId: target.id,
          charName: target.name,
          ...(target.avatar ? { charAvatar: target.avatar } : {}),
          updatedAt: Date.now(),
        }
      : { ...snap, updatedAt: Date.now() };
    if (catalog) {
      next = calibrateCharacterSnapshot(next, catalog, { oldPrimaryWorldbook });
    }
    return next;
  });
  const bindings = moveDefault ? [
    { charId: source, before: defaultId, after: '' },
    { charId: target.id, before: store.bindings.characters[target.id] || '', after: defaultId },
  ] : [];
  return { updated, bindings };
}

export function applyMigration(store, mode, before, after, bindings = []) {
  const live = new Map(store.snapshots.map(snap => [snap.id, snap]));
  const updates = new Map(after.map(snap => [snap.id, snap]));
  if (bindings.some(change => (store.bindings?.characters?.[change.charId] || '') !== change.before)
    || !before.length || updates.size !== before.length || after.length !== before.length
    || before.some(snap => !updates.has(snap.id) || !live.has(snap.id)
      || JSON.stringify(live.get(snap.id)) !== JSON.stringify(snap))) {
    throw new Error('方案已变更或删除，请刷新后重试');
  }
  store.migrationBackup = {
    name: '迁移前方案备份',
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
  if (mode === 'character') {
    return a.charId === b.charId
      && a.charName === b.charName
      && (a.charAvatar || '') === (b.charAvatar || '')
      && JSON.stringify(a.regex?.character || null) === JSON.stringify(b.regex?.character || null)
      && JSON.stringify(a.worldbooks?.char || null) === JSON.stringify(b.worldbooks?.char || null)
      && JSON.stringify(a.worldbooks?.entries || null) === JSON.stringify(b.worldbooks?.entries || null);
  }
  return a.scope?.preset === b.scope?.preset && JSON.stringify(a.preset) === JSON.stringify(b.preset);
}

export function undoMigration(store) {
  const backup = store?.migrationBackup;
  if (!Array.isArray(backup?.before) || !Array.isArray(backup.after)
      || !Array.isArray(backup.bindings) || !Array.isArray(store.snapshots)) return { restored: 0, skipped: 1 };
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
    if (backup.mode === 'character') {
      const nextRegex = live.regex ? {
        ...live.regex,
        character: structuredClone(before.regex?.character ?? live.regex.character),
        ...(before.regex?.names?.character || live.regex.names?.character ? {
          names: {
            ...(live.regex.names || {}),
            character: structuredClone(before.regex?.names?.character ?? {}),
          },
        } : {}),
      } : before.regex;
      const nextWb = live.worldbooks && before.worldbooks ? {
        ...live.worldbooks,
        char: structuredClone(before.worldbooks.char),
        entries: structuredClone(before.worldbooks.entries),
        ...(before.worldbooks.entryNames ? { entryNames: structuredClone(before.worldbooks.entryNames) } : {}),
        ...(before.worldbooks.strategies ? { strategies: structuredClone(before.worldbooks.strategies) } : {}),
        deletedBooks: structuredClone(before.worldbooks.deletedBooks || []),
      } : before.worldbooks;
      if (nextWb && !before.worldbooks?.entryNames) delete nextWb.entryNames;
      if (nextWb && !before.worldbooks?.strategies) delete nextWb.strategies;
      const nextSnap = {
        ...live,
        charId: before.charId,
        charName: before.charName,
        updatedAt: Date.now(),
      };
      if (before.charAvatar) nextSnap.charAvatar = before.charAvatar;
      else delete nextSnap.charAvatar;
      if (nextRegex !== undefined) nextSnap.regex = nextRegex;
      if (nextWb !== undefined) nextSnap.worldbooks = nextWb;
      updated.set(live.id, nextSnap);
    } else {
      updated.set(live.id, { ...live, preset: before.preset, updatedAt: Date.now() });
    }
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
