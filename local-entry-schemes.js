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

export function sanitizeWorldbookSchemesMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [bookName, list] of Object.entries(raw)) {
    if (bookName === '__proto__' || bookName === 'constructor' || bookName === 'prototype') continue;
    if (!Array.isArray(list)) continue;
    const cleanList = list
      .filter(it => it && typeof it === 'object' && it.id && typeof it.name === 'string')
      .slice(0, 60)
      .map(it => {
        const entries = {};
        if (it.entries && typeof it.entries === 'object' && !Array.isArray(it.entries)) {
          for (const [uid, state] of Object.entries(it.entries)) {
            if (uid === '__proto__' || uid === 'constructor' || uid === 'prototype') continue;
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
        return {
          id: String(it.id).slice(0, 64),
          name: String(it.name || '未命名方案').trim().slice(0, 60) || '未命名方案',
          updatedAt: Number(it.updatedAt) || Date.now(),
          entries,
        };
      });
    if (cleanList.length) out[bookName] = cleanList;
  }
  return out;
}

export function sanitizePresetSchemesMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [presetName, list] of Object.entries(raw)) {
    if (presetName === '__proto__' || presetName === 'constructor' || presetName === 'prototype') continue;
    if (!Array.isArray(list)) continue;
    const cleanList = list
      .filter(it => it && typeof it === 'object' && it.id && typeof it.name === 'string')
      .slice(0, 60)
      .map(it => {
        const prompts = {};
        if (it.prompts && typeof it.prompts === 'object' && !Array.isArray(it.prompts)) {
          for (const [pid, enabled] of Object.entries(it.prompts)) {
            if (pid === '__proto__' || pid === 'constructor' || pid === 'prototype') continue;
            if (typeof enabled === 'boolean') prompts[String(pid)] = enabled;
          }
        }
        return {
          id: String(it.id).slice(0, 64),
          name: String(it.name || '未命名方案').trim().slice(0, 60) || '未命名方案',
          updatedAt: Number(it.updatedAt) || Date.now(),
          prompts,
        };
      });
    if (cleanList.length) out[presetName] = cleanList;
  }
  return out;
}

export function createWorldbookSchemeEntry(name, entries = []) {
  const map = {};
  for (const e of Array.isArray(entries) ? entries : []) {
    if (e == null || e.uid == null) continue;
    const disable = e.disable !== undefined ? !!e.disable : e.enabled === false;
    const constant = e.constant !== undefined ? !!e.constant : e.strategyType === 'constant';
    map[String(e.uid)] = { disable, constant };
  }
  return {
    id: makeLocalId('wbs'),
    name: String(name || '未命名方案').trim().slice(0, 60) || '未命名方案',
    updatedAt: Date.now(),
    entries: map,
  };
}

export function createPresetSchemeEntry(name, prompts = []) {
  const map = {};
  for (const p of Array.isArray(prompts) ? prompts : []) {
    if (!p || p.identifier == null) continue;
    map[String(p.identifier)] = !!p.enabled;
  }
  return {
    id: makeLocalId('prs'),
    name: String(name || '未命名方案').trim().slice(0, 60) || '未命名方案',
    updatedAt: Date.now(),
    prompts: map,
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
