import { normalizeText } from './core.js';

function matchRecordedEntries(toggles = {}, oldNames = {}, catalog = []) {
  const byId = new Map(catalog.map(item => [String(item.id), item]));
  const byName = new Map();
  for (const item of catalog) {
    const name = normalizeText(item.name);
    if (!name) continue;
    byName.set(name, byName.has(name) ? null : item);
  }
  const map = new Map();
  const used = new Set();
  for (const oldId of Object.keys(toggles)) {
    const exact = byId.get(oldId);
    const name = normalizeText(oldNames[oldId]);
    const candidate = exact && (!name || normalizeText(exact.name) === name) ? exact : byName.get(name);
    if (!candidate || used.has(String(candidate.id))) continue;
    used.add(String(candidate.id));
    map.set(oldId, candidate);
  }
  return map;
}

export function calibrateCharacterSnapshot(snapshot, catalog, { oldPrimaryWorldbook = '' } = {}) {
  const updated = structuredClone(snapshot);
  if (updated.scope.regex && updated.regex && Array.isArray(catalog.regex)) {
    const matches = matchRecordedEntries(updated.regex.character, updated.regex.names?.character, catalog.regex);
    updated.regex.character = Object.fromEntries([...matches].map(([oldId, entry]) => [entry.id, snapshot.regex.character[oldId]]));
    updated.regex.names ||= {};
    updated.regex.names.character = Object.fromEntries([...matches.values()].map(entry => [entry.id, entry.name]));
  }
  const wb = updated.worldbooks;
  const oldChar = snapshot.worldbooks?.char || (oldPrimaryWorldbook ? { primary: oldPrimaryWorldbook, additional: [] } : null);
  if (!updated.scope.worldbooks || !wb || !oldChar || !catalog.worldbooks) return updated;

  const { primary, additional } = catalog.worldbooks;
  const newBooks = new Set([primary, ...additional].filter(Boolean));
  const oldBooks = new Set([oldChar.primary, ...(oldChar.additional || [])].filter(Boolean));
  const shared = new Set([...(wb.global || []), wb.chat, wb.persona?.book, snapshot.persona?.lorebook].filter(Boolean));
  const removed = [...oldBooks].filter(book => !newBooks.has(book));
  const added = [...newBooks].filter(book => !oldBooks.has(book));
  const replacements = new Map([...oldBooks].map(book => [book, newBooks.has(book) ? book : null]));
  if (oldChar.primary && primary && removed.includes(oldChar.primary) && added.includes(primary)) {
    replacements.set(oldChar.primary, primary);
  }
  const spareOld = removed.filter(book => !replacements.get(book));
  const spareNew = added.filter(book => ![...replacements.values()].includes(book));
  if (spareOld.length === 1 && spareNew.length === 1) replacements.set(spareOld[0], spareNew[0]);
  wb.char = { primary, additional };
  for (const [previous, next] of replacements) {
    const entries = snapshot.worldbooks.entries?.[previous];
    if (entries && next && catalog.entries?.has(next)) {
      const matches = matchRecordedEntries(entries, snapshot.worldbooks.entryNames?.[previous], catalog.entries.get(next));
      wb.entries ||= {};
      wb.entryNames ||= {};
      wb.entries[next] = Object.fromEntries([...matches].map(([id, entry]) => [entry.id, entries[id]]));
      wb.entryNames[next] = Object.fromEntries([...matches.values()].map(entry => [entry.id, entry.name]));
      const strategy = snapshot.worldbooks.strategies?.[previous];
      if (strategy) {
        wb.strategies[next] = Object.fromEntries([...matches]
          .filter(([id]) => Object.hasOwn(strategy, id)).map(([id, entry]) => [entry.id, strategy[id]]));
      }
    }
    if (previous !== next && !shared.has(previous)) {
      delete wb.entries?.[previous];
      delete wb.entryNames?.[previous];
      delete wb.strategies?.[previous];
    }
  }
  wb.deletedBooks = (wb.deletedBooks || []).filter(book => !newBooks.has(book) && (!oldBooks.has(book) || shared.has(book)));
  return updated;
}
