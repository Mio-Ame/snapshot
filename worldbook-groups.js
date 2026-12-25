// Shared worldbook grouping helper for Save Snapshot & unified display mode.
// Zero SillyTavern host imports — unit-testable in Node ESM.

import { normalizeText } from './core.js';
import { resolveWorldbookDisplayLabel } from './worldbook-display.js';

export function buildSaveSnapshotWorldbookGroups({
  worldbooks = [],
  mountedBooks = [],
  charNameMap = new Map(),
  globalBooks = [],
  pinnedBooks = [],
  organizerSettings = null,
  displayMode = 'role',
  search = '',
  filter = '',
} = {}) {
  const uniqueBooks = Array.from(new Set((Array.isArray(worldbooks) ? worldbooks : []).filter(Boolean).map(String)));
  const mountedSet = new Set((Array.isArray(mountedBooks) ? mountedBooks : []).filter(Boolean).map(String));
  const globalSet = new Set((Array.isArray(globalBooks) ? globalBooks : []).filter(Boolean).map(String));
  const pinnedSet = new Set((Array.isArray(pinnedBooks) ? pinnedBooks : []).filter(Boolean).map(String));
  const safeCharMap = charNameMap instanceof Map ? charNameMap : new Map();
  const q = normalizeText(search);

  const enriched = uniqueBooks.map(name => {
    const display = resolveWorldbookDisplayLabel(name, safeCharMap, displayMode, organizerSettings);
    const isMounted = mountedSet.has(name);
    const isCharacter = safeCharMap.has(name);
    const isGlobal = globalSet.has(name);
    const isFavorite = pinnedSet.has(name);
    return { name, display, isMounted, isCharacter, isGlobal, isFavorite };
  }).filter(item => {
    if (!q) return true;
    return normalizeText(`${item.name} ${item.display.primary} ${item.display.subtitle}`).includes(q);
  });

  const mountedItems = enriched.filter(i => i.isMounted);
  const characterItems = enriched.filter(i => i.isCharacter);
  const globalItems = enriched.filter(i => i.isGlobal);
  const favoriteItems = enriched.filter(i => i.isFavorite);
  const otherItems = enriched.filter(i => !i.isMounted && !i.isCharacter && !i.isGlobal && !i.isFavorite);

  const allSections = [
    { id: '__mounted__', name: '当前已挂载', items: mountedItems },
    { id: '__character__', name: '角色世界书', items: characterItems },
    { id: '__global__', name: '全局世界书', items: globalItems },
    { id: '__favorites__', name: '收藏', items: favoriteItems },
    { id: '__other__', name: '其他世界书', items: otherItems },
  ].filter(sec => sec.items.length > 0);

  const counts = {
    all: enriched.length,
    __mounted__: mountedItems.length,
    __character__: characterItems.length,
    __global__: globalItems.length,
    __favorites__: favoriteItems.length,
    __other__: otherItems.length,
  };

  const activeFilter = String(filter || '');
  const sections = activeFilter
    ? allSections.filter(sec => sec.id === activeFilter)
    : allSections;

  return {
    sections,
    counts,
    totalMatched: enriched.length,
  };
}

export function buildMountedWorldbookChips({
  charPrimary = '',
  charAdditional = [],
  globalBooks = [],
  chatBook = '',
  personaBook = '',
  charNameMap = new Map(),
  organizerSettings = null,
} = {}) {
  const safeCharMap = charNameMap instanceof Map ? charNameMap : new Map();
  const seen = new Set();
  const out = [];
  const push = (rawName, kind, tag) => {
    const name = String(rawName || '').trim();
    if (!name || seen.has(name)) return;
    seen.add(name);
    const display = resolveWorldbookDisplayLabel(name, safeCharMap, 'role', organizerSettings);
    out.push({ name, kind, tag, display });
  };
  push(charPrimary, 'char-primary', '角色');
  (Array.isArray(charAdditional) ? charAdditional : []).forEach(b => push(b, 'char-extra', '附加'));
  (Array.isArray(globalBooks) ? globalBooks : []).forEach(b => push(b, 'global', '全局'));
  push(chatBook, 'chat', '聊天');
  push(personaBook, 'persona', '人设');
  return out;
}
