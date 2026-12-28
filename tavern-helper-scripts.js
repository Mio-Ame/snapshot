// Pure TavernHelper (酒馆助手 / JS-Slash-Runner) script toggle helpers for 时匣 · Chrono.
// Strictly records ONLY { id, name, enabled } — NEVER stores script source code.

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function detectTavernHelperRuntime(win = null, extSettings = null) {
  try {
    if (win && typeof win === 'object' && win.TavernHelper && typeof win.TavernHelper === 'object') {
      return true;
    }
    if (extSettings && typeof extSettings === 'object') {
      if (extSettings.tavern_helper && typeof extSettings.tavern_helper === 'object') return true;
      if (extSettings['JS-Slash-Runner'] && typeof extSettings['JS-Slash-Runner'] === 'object') return true;
    }
    return false;
  } catch (_) {
    return false;
  }
}

function normalizeFolderName(raw) {
  const clean = String(raw || '').trim().slice(0, 64);
  if (!clean || clean === '未分组' || clean.toLowerCase() === 'ungrouped') return '';
  return clean;
}

export function flattenScriptNodes(nodes, out = [], folderCtx = null) {
  const list = Array.isArray(nodes)
    ? nodes
    : (nodes && typeof nodes === 'object'
      ? Object.entries(nodes).map(([k, v]) => (v && typeof v === 'object' ? { id: v.id || v.uid || v.script_id || k, ...v } : null)).filter(Boolean)
      : null);
  if (!list) return out;
  for (const rawNode of list) {
    if (!rawNode || typeof rawNode !== 'object') continue;
    const folderChildren = rawNode.type === 'folder'
      ? (Array.isArray(rawNode.scripts) ? rawNode.scripts : (Array.isArray(rawNode.value) ? rawNode.value : (Array.isArray(rawNode.items) ? rawNode.items : (Array.isArray(rawNode.children) ? rawNode.children : null))))
      : null;
    if (folderChildren) {
      const fId = String(rawNode.id || rawNode.uid || rawNode.name || '').trim();
      const fName = normalizeFolderName(rawNode.name || rawNode.title || '未命名文件夹') || '未命名文件夹';
      const fEnabled = rawNode.enabled !== undefined ? !!rawNode.enabled : true;
      flattenScriptNodes(folderChildren, out, { folderId: fId, folderName: fName, folderEnabled: fEnabled });
      continue;
    }
    if (Array.isArray(rawNode.children)) {
      const fId = String(rawNode.id || rawNode.uid || rawNode.name || '').trim();
      const fName = normalizeFolderName(rawNode.name || rawNode.title || '');
      const fEnabled = rawNode.enabled !== undefined ? !!rawNode.enabled : true;
      flattenScriptNodes(rawNode.children, out, fName ? { folderId: fId, folderName: fName, folderEnabled: fEnabled } : folderCtx);
    }
    const node = rawNode.type === 'script' && rawNode.value && typeof rawNode.value === 'object' && !Array.isArray(rawNode.value)
      ? { ...rawNode, ...rawNode.value }
      : rawNode;
    if (node.type === 'folder') continue;
    const id = String(node.id || node.uid || node.script_id || '').trim();
    if (!id || UNSAFE_KEYS.has(id)) continue;
    const name = String(node.name || node.title || id).trim().slice(0, 120);
    const enabled = node.enabled !== undefined ? !!node.enabled : (node.disabled !== undefined ? !node.disabled : true);
    const fName = normalizeFolderName(folderCtx?.folderName || node.folderName || node.folder || '');
    out.push({
      id,
      name,
      enabled,
      folderId: fName ? (folderCtx?.folderId || String(node.folderId || node.folder_id || '').trim()) : '',
      folderName: fName,
      folderEnabled: folderCtx ? folderCtx.folderEnabled : true,
    });
  }
  return out;
}

export function mergeHelperScriptLists(primary = [], secondary = []) {
  return dedupeScripts([
    ...(Array.isArray(primary) ? primary : []),
    ...(Array.isArray(secondary) ? secondary : []),
  ]);
}

function dedupeScripts(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function collectRuntimeLocalHelperScripts(th = null) {
  if (!th || typeof th !== 'object') return [];
  const raw = [];
  const tryCollect = fn => {
    try {
      const res = fn();
      if (Array.isArray(res) && res.length) flattenScriptNodes(res, raw);
    } catch (_) {}
  };
  tryCollect(() => th.getScriptTrees?.({ type: 'character' }));
  tryCollect(() => th.getScriptTrees?.({ type: 'preset' }));
  tryCollect(() => th.getScripts?.({ type: 'character' }));
  tryCollect(() => th.getScripts?.({ type: 'preset' }));
  return dedupeScripts(raw);
}

export function countHelperScripts(catalog = null) {
  const globalList = Array.isArray(catalog?.global) ? catalog.global : [];
  const localList = Array.isArray(catalog?.local) ? catalog.local : [];
  const all = [...globalList, ...localList];
  return {
    on: all.filter(s => s?.enabled === true).length,
    total: all.length,
    globalOn: globalList.filter(s => s?.enabled === true).length,
    globalTotal: globalList.length,
    localOn: localList.filter(s => s?.enabled === true).length,
    localTotal: localList.length,
  };
}

export function extractHelperScriptsFromSettings(extSettings = null, charRaw = null, presetRaw = null) {
  const globalRaw = [];
  const localRaw = [];

  const collectFromContainer = (container, target) => {
    if (!container || typeof container !== 'object') return;
    flattenScriptNodes(container.script?.scripts, target);
    flattenScriptNodes(container.script?.script_trees, target);
    flattenScriptNodes(container.scripts, target);
    flattenScriptNodes(container.script_trees, target);
    flattenScriptNodes(container.scriptTrees, target);
  };

  if (extSettings && typeof extSettings === 'object') {
    collectFromContainer(extSettings.tavern_helper, globalRaw);
    collectFromContainer(extSettings['JS-Slash-Runner'], globalRaw);
  }

  collectFromContainer(charRaw?.data?.extensions?.tavern_helper, localRaw);
  collectFromContainer(charRaw?.data?.extensions?.['JS-Slash-Runner'], localRaw);
  collectFromContainer(charRaw?.extensions?.tavern_helper, localRaw);
  collectFromContainer(charRaw?.extensions?.['JS-Slash-Runner'], localRaw);

  collectFromContainer(presetRaw?.extensions?.tavern_helper, localRaw);
  collectFromContainer(presetRaw?.extensions?.['JS-Slash-Runner'], localRaw);

  return {
    global: dedupeScripts(globalRaw),
    local: dedupeScripts(localRaw),
  };
}

export function captureHelperScriptStates(catalog = null) {
  const cat = catalog && typeof catalog === 'object' ? catalog : { global: [], local: [] };
  const result = {
    global: {},
    local: {},
    names: { global: {}, local: {} },
  };
  for (const scope of ['global', 'local']) {
    const arr = Array.isArray(cat[scope]) ? cat[scope] : [];
    for (const item of arr) {
      if (!item || !item.id || UNSAFE_KEYS.has(item.id)) continue;
      const id = String(item.id);
      result[scope][id] = !!item.enabled;
      result.names[scope][id] = String(item.name || id).slice(0, 120);
    }
  }
  return result;
}

export function sanitizeHelperScriptsPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = { global: {}, local: {}, names: { global: {}, local: {} } };
  for (const scope of ['global', 'local']) {
    const map = raw[scope];
    if (map && typeof map === 'object' && !Array.isArray(map)) {
      for (const [id, enabled] of Object.entries(map)) {
        if (!id || UNSAFE_KEYS.has(id)) continue;
        out[scope][id] = !!enabled;
      }
    }
    const nameMap = raw.names?.[scope];
    if (nameMap && typeof nameMap === 'object' && !Array.isArray(nameMap)) {
      for (const [id, name] of Object.entries(nameMap)) {
        if (!id || UNSAFE_KEYS.has(id) || typeof name !== 'string') continue;
        out.names[scope][id] = name.slice(0, 120);
      }
    }
  }
  return out;
}

export function groupHelperScriptsByFolder(items = []) {
  const list = Array.isArray(items) ? items : [];
  const groups = new Map();
  const ungrouped = [];
  for (const item of list) {
    const fName = String(item?.folderName || '').trim();
    if (!fName) {
      ungrouped.push(item);
      continue;
    }
    const fKey = String(item.folderId || fName);
    if (!groups.has(fKey)) {
      groups.set(fKey, {
        id: fKey,
        name: fName,
        enabled: item.folderEnabled !== false,
        items: [],
      });
    }
    groups.get(fKey).items.push(item);
  }
  const sections = Array.from(groups.values());
  if (ungrouped.length) {
    sections.push({ id: '__ungrouped__', name: '未分组', enabled: true, items: ungrouped });
  }
  return sections;
}

export function resolveHelperScriptDisplayList(savedScopeMap = {}, savedNameMap = {}, liveList = []) {
  const liveMap = new Map((Array.isArray(liveList) ? liveList : []).map(it => [String(it.id), it]));
  const ids = Object.keys(savedScopeMap || {});
  return ids.map(id => {
    const live = liveMap.get(id);
    const deleted = !live;
    const name = live?.name || savedNameMap?.[id] || id;
    return {
      id,
      name,
      enabled: !!savedScopeMap[id],
      deleted,
      folderId: live?.folderId || '',
      folderName: live?.folderName || '',
      folderEnabled: live ? live.folderEnabled !== false : true,
    };
  });
}

export function applyHelperScriptStatesToList(scriptList, stateMap) {
  if (!scriptList || typeof scriptList !== 'object' || !stateMap || typeof stateMap !== 'object') return 0;
  const entries = Array.isArray(scriptList)
    ? scriptList.map(n => [null, n])
    : Object.entries(scriptList);
  let changed = 0;
  for (const [mapKey, rawNode] of entries) {
    if (!rawNode || typeof rawNode !== 'object') continue;
    const folderChildren = rawNode.type === 'folder'
      ? [rawNode.scripts, rawNode.value, rawNode.items, rawNode.children].find(Array.isArray) : null;
    if (folderChildren) {
      changed += applyHelperScriptStatesToList(folderChildren, stateMap);
      continue;
    }
    if (Array.isArray(rawNode.children)) {
      changed += applyHelperScriptStatesToList(rawNode.children, stateMap);
    }
    const node = rawNode.type === 'script' && rawNode.value && typeof rawNode.value === 'object' && !Array.isArray(rawNode.value)
      ? rawNode.value
      : rawNode;
    const id = String(node.id || node.uid || node.script_id || rawNode.id || rawNode.uid || mapKey || '').trim();
    if (!id || !Object.prototype.hasOwnProperty.call(stateMap, id)) continue;
    const nextEnabled = !!stateMap[id];
    const current = node.enabled !== undefined ? !!node.enabled
      : node.disabled !== undefined ? !node.disabled : true;
    if (current !== nextEnabled) {
      if (node.enabled !== undefined || node.disabled === undefined) node.enabled = nextEnabled;
      if (node.disabled !== undefined) node.disabled = !nextEnabled;
      changed += 1;
    }
  }
  return changed;
}
