// Pure helpers for Worldbook entry sorting & IDB-backed single-book / single-preset 条目方案.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

export const WB_SORT_MODES = Object.freeze([
  { id: 'custom', label: '自定义排序' },
  { id: 'orderDesc', label: '顺序值 ↓' },
  { id: 'orderAsc', label: '顺序值 ↑' },
  { id: 'titleAsc', label: '标题 A-Z' },
  { id: 'enabledFirst', label: '已开启优先' },
]);

function displayRank(entry) {
  const d = entry?.displayIndex;
  if (typeof d === 'number' && Number.isFinite(d)) return d;
  if (d != null && d !== '' && Number.isFinite(Number(d))) return Number(d);
  return Number(entry?.uid) || 0;
}

export function sortWorldbookEntries(entries = [], mode = 'custom') {
  if (!Array.isArray(entries)) return [];
  const cleanMode = WB_SORT_MODES.some(m => m.id === mode) ? mode : 'custom';
  const copy = [...entries];
  copy.sort((a, b) => {
    const da = displayRank(a);
    const db = displayRank(b);
    const ua = Number(a?.uid) || 0;
    const ub = Number(b?.uid) || 0;
    if (cleanMode === 'orderDesc') {
      const diff = (Number(b?.order) || 0) - (Number(a?.order) || 0);
      return diff || da - db || ua - ub;
    }
    if (cleanMode === 'orderAsc') {
      const diff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
      return diff || da - db || ua - ub;
    }
    if (cleanMode === 'titleAsc') {
      return String(a?.name || '').localeCompare(String(b?.name || ''), 'zh-CN') || da - db || ua - ub;
    }
    if (cleanMode === 'enabledFirst') {
      const ea = a?.enabled !== false ? 0 : 1;
      const eb = b?.enabled !== false ? 0 : 1;
      return (ea - eb) || da - db || ua - ub;
    }
    return (da - db) || (ua - ub);
  });
  return copy;
}

function makeLocalId(prefix = 'ls') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isSafeKey(k) {
  return !!k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
}

function sanitizeNameMap(raw, maxEntries = 300) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (!isSafeKey(k) || typeof v !== 'string') continue;
    const clean = v.trim().slice(0, 80);
    if (!clean) continue;
    out[String(k)] = clean;
    count += 1;
    if (count >= maxEntries) break;
  }
  return out;
}

function sanitizeWbEntriesMap(raw) {
  const entries = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [uid, state] of Object.entries(raw)) {
      if (!isSafeKey(uid)) continue;
      if (typeof state === 'boolean') {
        entries[String(uid)] = { disable: !state, constant: false };
      } else if (state && typeof state === 'object') {
        entries[String(uid)] = {
          disable: !!state.disable,
          constant: !!state.constant,
        };
      }
    }
  }
  return entries;
}

export function sanitizeWorldbookSchemesMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [bookName, list] of Object.entries(raw)) {
    if (!isSafeKey(bookName) || !Array.isArray(list)) continue;
    const cleanList = list
      .filter(it => it && typeof it === 'object' && it.id && typeof it.name === 'string')
      .slice(0, 60)
      .map(it => {
        const entryNames = sanitizeNameMap(it.entryNames);
        const rec = {
          id: String(it.id).slice(0, 64),
          name: String(it.name || '未命名方案').trim().slice(0, 60) || '未命名方案',
          mode: it.mode === 'partial' ? 'partial' : 'full',
          updatedAt: Number(it.updatedAt) || Date.now(),
          entries: sanitizeWbEntriesMap(it.entries),
        };
        if (Object.keys(entryNames).length) rec.entryNames = entryNames;
        const grp = typeof it.group === 'string' ? it.group.trim().slice(0, 30) : '';
        if (grp) rec.group = grp;
        return rec;
      });
    if (cleanList.length) out[bookName] = cleanList;
  }
  return out;
}

export function sanitizePresetSchemesMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [presetName, list] of Object.entries(raw)) {
    if (!isSafeKey(presetName) || !Array.isArray(list)) continue;
    const cleanList = list
      .filter(it => it && typeof it === 'object' && it.id && typeof it.name === 'string')
      .slice(0, 60)
      .map(it => {
        const prompts = {};
        if (it.prompts && typeof it.prompts === 'object' && !Array.isArray(it.prompts)) {
          for (const [pid, enabled] of Object.entries(it.prompts)) {
            if (!isSafeKey(pid)) continue;
            if (typeof enabled === 'boolean') prompts[String(pid)] = enabled;
          }
        }
        const promptNames = sanitizeNameMap(it.promptNames);
        const groups = {};
        if (it.groups && typeof it.groups === 'object' && !Array.isArray(it.groups)) {
          for (const [gid, enabled] of Object.entries(it.groups)) {
            if (!isSafeKey(gid)) continue;
            if (typeof enabled === 'boolean') groups[String(gid)] = enabled;
          }
        }
        const rec = {
          id: String(it.id).slice(0, 64),
          name: String(it.name || '未命名方案').trim().slice(0, 60) || '未命名方案',
          mode: it.mode === 'partial' ? 'partial' : 'full',
          updatedAt: Number(it.updatedAt) || Date.now(),
          prompts,
        };
        if (Object.keys(promptNames).length) rec.promptNames = promptNames;
        if (Object.keys(groups).length) rec.groups = groups;
        const grp = typeof it.group === 'string' ? it.group.trim().slice(0, 30) : '';
        if (grp) rec.group = grp;
        return rec;
      });
    if (cleanList.length) out[presetName] = cleanList;
  }
  return out;
}

export function sanitizeWorldbookCombosList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(it => it && typeof it === 'object' && it.id && typeof it.name === 'string')
    .slice(0, 60)
    .map(it => {
      const globalBooks = Array.isArray(it.globalBooks)
        ? Array.from(new Set(it.globalBooks.map(b => String(b || '').trim()).filter(Boolean)))
        : [];
      const charPrimary = typeof it.charPrimary === 'string' ? it.charPrimary.trim() : '';
      const charAdditional = Array.isArray(it.charAdditional)
        ? Array.from(new Set(it.charAdditional.map(b => String(b || '').trim()).filter(b => b && b !== charPrimary)))
        : [];
      const books = {};
      if (it.books && typeof it.books === 'object' && !Array.isArray(it.books)) {
        for (const [bk, info] of Object.entries(it.books)) {
          if (!isSafeKey(bk) || !info || typeof info !== 'object') continue;
          const entries = sanitizeWbEntriesMap(info.entries || info);
          const entryNames = sanitizeNameMap(info.entryNames);
          const rec = { entries };
          if (Object.keys(entryNames).length) rec.entryNames = entryNames;
          books[String(bk)] = rec;
        }
      }
      return {
        id: String(it.id).slice(0, 64),
        name: String(it.name || '未命名组合').trim().slice(0, 60) || '未命名组合',
        updatedAt: Number(it.updatedAt) || Date.now(),
        globalBooks,
        charPrimary,
        charAdditional,
        books,
        ...(typeof it.group === 'string' && it.group.trim() ? { group: it.group.trim().slice(0, 30) } : {}),
      };
    });
}

function captureBookEntryMapAndNames(entries = []) {
  const entriesMap = {};
  const entryNames = {};
  for (const e of Array.isArray(entries) ? entries : []) {
    if (e == null || e.uid == null) continue;
    const uid = String(e.uid);
    if (!isSafeKey(uid)) continue;
    const disable = e.disable !== undefined ? !!e.disable : e.enabled === false;
    const constant = e.constant !== undefined ? !!e.constant : e.strategyType === 'constant';
    entriesMap[uid] = { disable, constant };
    const nm = String(e.name || e.comment || '').trim().slice(0, 80);
    if (nm) entryNames[uid] = nm;
  }
  return { entriesMap, entryNames };
}

export function createWorldbookSchemeEntry(name, entries = [], { mode = 'full', selectedMap = null } = {}) {
  const isPartial = mode === 'partial';
  let entriesMap = {};
  let entryNames = {};
  if (isPartial || (selectedMap && typeof selectedMap === 'object')) {
    const liveByUid = new Map();
    for (const e of Array.isArray(entries) ? entries : []) {
      if (e != null && e.uid != null) liveByUid.set(String(e.uid), e);
    }
    for (const [uid, cfg] of Object.entries(selectedMap || {})) {
      if (!isSafeKey(uid) || cfg == null) continue;
      const live = liveByUid.get(uid);
      if (typeof cfg === 'boolean') {
        const constant = live ? (live.constant !== undefined ? !!live.constant : live.strategyType === 'constant') : false;
        entriesMap[uid] = { disable: !cfg, constant };
      } else if (typeof cfg === 'object' && !Array.isArray(cfg)) {
        entriesMap[uid] = { disable: !!cfg.disable, constant: !!cfg.constant };
      } else continue;
      const nm = String(live?.name || live?.comment || cfg?.name || '').trim().slice(0, 80);
      if (nm) entryNames[uid] = nm;
    }
  } else {
    ({ entriesMap, entryNames } = captureBookEntryMapAndNames(entries));
  }
  const rec = {
    id: makeLocalId('wbs'),
    name: String(name || '未命名方案').trim().slice(0, 60) || '未命名方案',
    mode: isPartial ? 'partial' : 'full',
    updatedAt: Date.now(),
    entries: entriesMap,
  };
  if (Object.keys(entryNames).length) rec.entryNames = entryNames;
  return rec;
}

export function createWorldbookComboEntry(name, {
  globalBooks = [],
  charPrimary = '',
  charAdditional = [],
  booksData = {},
} = {}) {
  const cleanGlobal = Array.from(new Set((Array.isArray(globalBooks) ? globalBooks : []).map(b => String(b || '').trim()).filter(Boolean)));
  const cleanPrimary = String(charPrimary || '').trim();
  const cleanAdditional = Array.from(new Set((Array.isArray(charAdditional) ? charAdditional : []).map(b => String(b || '').trim()).filter(b => b && b !== cleanPrimary)));
  const books = {};
  if (booksData && typeof booksData === 'object') {
    for (const [bk, rawEntries] of Object.entries(booksData)) {
      if (!isSafeKey(bk)) continue;
      const { entriesMap, entryNames } = captureBookEntryMapAndNames(rawEntries);
      const rec = { entries: entriesMap };
      if (Object.keys(entryNames).length) rec.entryNames = entryNames;
      books[String(bk)] = rec;
    }
  }
  return {
    id: makeLocalId('wbc'),
    name: String(name || '未命名组合').trim().slice(0, 60) || '未命名组合',
    updatedAt: Date.now(),
    globalBooks: cleanGlobal,
    charPrimary: cleanPrimary,
    charAdditional: cleanAdditional,
    books,
  };
}

export function createPresetSchemeEntry(name, prompts = [], { mode = 'full', selectedMap = null, groups = null } = {}) {
  const isPartial = mode === 'partial';
  const map = {};
  const promptNames = {};
  const liveById = new Map();
  for (const p of Array.isArray(prompts) ? prompts : []) {
    const rawId = p?.identifier ?? p?.id;
    if (rawId != null && rawId !== '') liveById.set(String(rawId), p);
  }
  if (isPartial || (selectedMap && typeof selectedMap === 'object')) {
    for (const [pid, val] of Object.entries(selectedMap || {})) {
      if (!isSafeKey(pid) || (typeof val !== 'boolean' && typeof val?.enabled !== 'boolean')) continue;
      map[pid] = typeof val === 'object' && val !== null ? !!val.enabled : !!val;
      const live = liveById.get(pid);
      const nm = String(live?.name || (typeof val === 'object' ? val?.name : '') || '').trim().slice(0, 80);
      if (nm) promptNames[pid] = nm;
    }
  } else {
    for (const p of Array.isArray(prompts) ? prompts : []) {
      if (!p) continue;
      const rawId = p.identifier ?? p.id;
      if (rawId == null || rawId === '') continue;
      const pid = String(rawId);
      if (!isSafeKey(pid)) continue;
      map[pid] = !!p.enabled;
      const nm = String(p.name || '').trim().slice(0, 80);
      if (nm) promptNames[pid] = nm;
    }
  }
  const cleanGroups = {};
  if (groups && typeof groups === 'object' && !Array.isArray(groups)) {
    for (const [gid, en] of Object.entries(groups)) {
      if (!isSafeKey(gid) || typeof en !== 'boolean') continue;
      cleanGroups[String(gid)] = en;
    }
  }
  const rec = {
    id: makeLocalId('prs'),
    name: String(name || '未命名方案').trim().slice(0, 60) || '未命名方案',
    mode: isPartial ? 'partial' : 'full',
    updatedAt: Date.now(),
    prompts: map,
  };
  if (Object.keys(promptNames).length) rec.promptNames = promptNames;
  if (Object.keys(cleanGroups).length) rec.groups = cleanGroups;
  return rec;
}

export function summarizeWorldbookSchemeDetail(scheme, liveEntries = []) {
  const map = scheme?.entries && typeof scheme.entries === 'object' ? scheme.entries : {};
  const cachedNames = scheme?.entryNames && typeof scheme.entryNames === 'object' ? scheme.entryNames : {};
  const mode = scheme?.mode === 'partial' ? 'partial' : 'full';
  const liveByUid = new Map();
  for (const e of Array.isArray(liveEntries) ? liveEntries : []) {
    if (e?.uid != null) liveByUid.set(String(e.uid), e);
  }
  let enabledCount = 0;
  let disabledCount = 0;
  let constantCount = 0;
  let totalCount = 0;
  let diffCount = 0;
  const enabledNames = [];
  const disabledNames = [];
  const willTurnOn = [];
  const willTurnOff = [];
  const items = [];
  for (const [uid, val] of Object.entries(map)) {
    totalCount += 1;
    const disable = typeof val === 'boolean' ? !val : !!val?.disable;
    const enabled = !disable;
    const constant = !!(val && typeof val === 'object' && val.constant);
    const live = liveByUid.get(uid);
    const nm = String(live?.name || live?.comment || cachedNames[uid] || `#${uid}`).trim();
    let liveEnabled = null;
    let changed = false;
    if (live) {
      const liveDisable = live.disable !== undefined ? !!live.disable : live.enabled === false;
      const liveConst = live.constant !== undefined ? !!live.constant : live.strategyType === 'constant';
      liveEnabled = !liveDisable;
      if (liveDisable !== disable || liveConst !== constant) {
        diffCount += 1;
        changed = true;
      }
      if (enabled && liveDisable) willTurnOn.push({ id: uid, name: nm, constant });
      if (!enabled && !liveDisable) willTurnOff.push({ id: uid, name: nm });
    }
    if (enabled) {
      enabledCount += 1;
      if (constant) constantCount += 1;
      enabledNames.push({ name: nm, constant });
    } else {
      disabledCount += 1;
      disabledNames.push({ name: nm, constant: false });
    }
    items.push({ id: uid, name: nm, enabled, liveEnabled, changed, constant });
  }
  return {
    mode,
    enabledCount,
    disabledCount,
    constantCount,
    totalCount,
    diffCount,
    enabledNames,
    disabledNames,
    willTurnOn,
    willTurnOff,
    items,
  };
}

export function summarizeWorldbookComboDetail(combo) {
  const globalSet = new Set(Array.isArray(combo?.globalBooks) ? combo.globalBooks : []);
  const primary = String(combo?.charPrimary || '').trim();
  const additionalSet = new Set(Array.isArray(combo?.charAdditional) ? combo.charAdditional : []);
  const booksObj = combo?.books && typeof combo.books === 'object' ? combo.books : {};
  const bookOrder = Array.from(new Set([
    ...(primary ? [primary] : []),
    ...additionalSet,
    ...globalSet,
    ...Object.keys(booksObj),
  ]));
  const books = bookOrder.map(name => {
    const roles = [];
    if (name === primary) roles.push('主书');
    if (additionalSet.has(name)) roles.push('附加');
    if (globalSet.has(name)) roles.push('全局');
    const info = booksObj[name];
    const entries = info?.entries && typeof info.entries === 'object' ? info.entries : {};
    const entryNames = info?.entryNames && typeof info.entryNames === 'object' ? info.entryNames : {};
    const stats = summarizeWorldbookSchemeDetail({ entries, entryNames });
    return {
      name,
      roleLabel: roles.join('/') || '已收录',
      enabledCount: stats.enabledCount,
      constantCount: stats.constantCount,
      totalCount: stats.totalCount,
      enabledNames: stats.enabledNames,
    };
  });
  return {
    bookCount: books.length,
    globalCount: globalSet.size,
    charCount: (primary ? 1 : 0) + additionalSet.size,
    totalEnabled: books.reduce((sum, b) => sum + b.enabledCount, 0),
    books,
  };
}

export function summarizePresetSchemeDetail(scheme, livePrompts = [], presetNorm = null) {
  const map = scheme?.prompts && typeof scheme.prompts === 'object' ? scheme.prompts : {};
  const cachedNames = scheme?.promptNames && typeof scheme.promptNames === 'object' ? scheme.promptNames : {};
  const mode = scheme?.mode === 'partial' ? 'partial' : 'full';
  const liveById = new Map();
  for (const p of Array.isArray(livePrompts) ? livePrompts : []) {
    const rawId = p?.id ?? p?.identifier;
    if (rawId != null && rawId !== '') liveById.set(String(rawId), p);
  }
  let enabledCount = 0;
  let disabledCount = 0;
  let totalCount = 0;
  let diffCount = 0;
  const enabledNames = [];
  const disabledNames = [];
  const willTurnOn = [];
  const willTurnOff = [];
  const items = [];
  for (const [pid, en] of Object.entries(map)) {
    totalCount += 1;
    const isOn = !!en;
    const live = liveById.get(pid);
    const nm = String(live?.name || cachedNames[pid] || pid.slice(0, 12)).trim();
    const liveEnabled = live ? !!live.enabled : null;
    const changed = live ? liveEnabled !== isOn : false;
    if (changed) {
      diffCount += 1;
      if (isOn) willTurnOn.push({ id: pid, name: nm });
      else willTurnOff.push({ id: pid, name: nm });
    }
    if (isOn) {
      enabledCount += 1;
      enabledNames.push(nm);
    } else {
      disabledCount += 1;
      disabledNames.push(nm);
    }
    items.push({ id: pid, name: nm, enabled: isOn, liveEnabled, changed });
  }
  const groupItems = Object.entries(scheme?.groups || {}).filter(([gid, enabled]) => isSafeKey(gid) && typeof enabled === 'boolean').map(([id, enabled]) => {
    const g = presetNorm?.groupsById?.[id];
    const liveEnabled = g ? g.enabled !== false : null;
    return { id, name: String(g?.name || id), enabled, liveEnabled, changed: liveEnabled !== null && liveEnabled !== enabled, isGroup: true };
  });
  const groupDiffCount = groupItems.filter(g => g.changed).length;
  return {
    groupItems,
    groupCount: groupItems.length,
    groupDiffCount,
    mode,
    enabledCount,
    disabledCount,
    totalCount,
    diffCount,
    enabledNames,
    disabledNames,
    willTurnOn,
    willTurnOff,
    items,
  };
}

export function upsertLocalScheme(map, key, item) {
  const next = { ...(map && typeof map === 'object' ? map : {}) };
  if (!key || !item) return next;
  const prevList = Array.isArray(next[key]) ? [...next[key]] : [];
  const idx = prevList.findIndex(x => x.id === item.id);
  if (idx >= 0) prevList[idx] = { ...item, updatedAt: Date.now() };
  else prevList.unshift({ ...item, updatedAt: Date.now() });
  next[key] = prevList.slice(0, 60);
  return next;
}

export function renameLocalScheme(map, key, id, newName) {
  const next = { ...(map && typeof map === 'object' ? map : {}) };
  const cleanName = String(newName || '').trim().slice(0, 60);
  if (!key || !id || !cleanName || !Array.isArray(next[key])) return next;
  next[key] = next[key].map(x => x.id === id ? { ...x, name: cleanName, updatedAt: Date.now() } : x);
  return next;
}

export function deleteLocalScheme(map, key, id) {
  const next = { ...(map && typeof map === 'object' ? map : {}) };
  if (!key || !id || !Array.isArray(next[key])) return next;
  const filtered = next[key].filter(x => x.id !== id);
  if (filtered.length) next[key] = filtered;
  else delete next[key];
  return next;
}

export function upsertWorldbookCombo(list, item) {
  const prev = Array.isArray(list) ? [...list] : [];
  if (!item) return prev;
  const idx = prev.findIndex(x => x.id === item.id);
  if (idx >= 0) prev[idx] = { ...item, updatedAt: Date.now() };
  else prev.unshift({ ...item, updatedAt: Date.now() });
  return prev.slice(0, 60);
}

export function renameWorldbookCombo(list, id, newName) {
  const cleanName = String(newName || '').trim().slice(0, 60);
  if (!id || !cleanName || !Array.isArray(list)) return Array.isArray(list) ? [...list] : [];
  return list.map(x => x.id === id ? { ...x, name: cleanName, updatedAt: Date.now() } : x);
}

export function deleteWorldbookCombo(list, id) {
  if (!id || !Array.isArray(list)) return Array.isArray(list) ? [...list] : [];
  return list.filter(x => x.id !== id);
}

export function generateAutoSchemeName(existingNames = [], { mode = 'full', selectedNames = [], count = 0, kind = '', now = Date.now() } = {}) {
  const date = new Date(now);
  const pad = n => String(n).padStart(2, '0');
  const day = `${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
  const time = `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const first = String(selectedNames.find(n => String(n || '').trim()) || '').trim().slice(0, 24);
  const base = (kind === 'combo' ? `${first ? first+'等 ' : ''}${count} 本书组合 · ${day}`
    : mode === 'partial' ? (first ? `${first}等 ${count} 条` : `局部方案 ${time}`)
    : `${kind === 'version' ? '版本' : kind === 'snapshot' ? '方案' : '全量方案'} ${time}`).slice(0, 52);
  const names = new Set(existingNames);
  let result = base, suffix = 2;
  while (names.has(result)) result = `${base} #${suffix++}`;
  return result;
}
export function generatePresetCopyName(current, existingNames = []) {
  const base = `${String(current || '预设').slice(0, 85)} - 副本`;
  const names = new Set(existingNames);
  let result = base, suffix = 2;
  while (names.has(result)) result = `${base} ${suffix++}`;
  return result;
}
