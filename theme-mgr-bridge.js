// Zero-invasive, read-only bridge to SillyTavern 美化管理器 (theme-mgr).
// Strictly NO network calls and NO IndexedDB creation when theme-mgr is not installed.

const CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 1500;

let cachedData = null;
let cachedAt = 0;
let pendingPromise = null;

export function isThemeMgrInstalled({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  try {
    if (win && win.ThemeMgrModules) return true;
    if (doc && typeof doc.querySelector === 'function' && doc.querySelector('#theme-mgr-ext-btn')) return true;
  } catch (_) {}
  return false;
}

export function openThemeMgrPanel(doc = typeof document !== 'undefined' ? document : null) {
  try {
    const btn = doc?.querySelector?.('#theme-mgr-ext-btn');
    if (btn && typeof btn.click === 'function') {
      btn.click();
      return true;
    }
  } catch (_) {}
  return false;
}

export function clearThemeMgrCache() {
  cachedData = null;
  cachedAt = 0;
  pendingPromise = null;
}

function normalizeStringRecord(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const val = typeof v === 'string' ? v.trim() : (v && typeof v === 'object' && typeof v.theme === 'string' ? v.theme.trim() : '');
    if (val) out[String(k)] = val;
  }
  return out;
}

export function normalizeThemeMgrData(raw) {
  const empty = {
    categories: [],
    themeMeta: {},
    charBindings: {},
    chatBindings: {},
  };
  if (!raw || typeof raw !== 'object') return empty;
  const root = (raw.main && typeof raw.main === 'object')
    ? raw.main
    : ((raw.data && typeof raw.data === 'object') ? raw.data : raw);

  const catSet = new Set();
  if (Array.isArray(root.categories)) {
    for (const c of root.categories) {
      const name = typeof c === 'string' ? c.trim() : String(c?.name || '').trim();
      if (name) catSet.add(name);
    }
  }

  const themeMeta = {};
  const metaSrc = root.themeMeta && typeof root.themeMeta === 'object' && !Array.isArray(root.themeMeta)
    ? root.themeMeta
    : {};
  for (const [themeName, entry] of Object.entries(metaSrc)) {
    if (themeName === '__proto__' || themeName === 'constructor' || themeName === 'prototype') continue;
    if (!entry || typeof entry !== 'object') continue;
    const category = String(entry.category || '').trim();
    if (category) catSet.add(category);
    const tags = Array.isArray(entry.tags)
      ? Array.from(new Set(entry.tags.map(t => String(t || '').trim()).filter(Boolean)))
      : [];
    const thumbRaw = String(entry.thumbData || entry.imageData || '').trim();
    const safeThumb = (
      thumbRaw.startsWith('data:image/')
      || thumbRaw.startsWith('/api/plugins/theme-manager/images/')
      || thumbRaw.startsWith('/plugins/theme-manager/')
    ) ? thumbRaw : '';
    themeMeta[themeName] = {
      category,
      tags,
      starred: !!entry.starred,
      thumbData: safeThumb,
      backgroundName: String(entry.backgroundName || '').trim(),
      author: String(entry.author || '').trim(),
      description: String(entry.description || '').trim(),
    };
  }

  const charBindings = {
    ...normalizeStringRecord(root.charBindings),
    ...normalizeStringRecord(root.characterBindings),
    ...normalizeStringRecord(root.bindings?.characters),
  };
  const chatBindings = {
    ...normalizeStringRecord(root.chatBindings),
    ...normalizeStringRecord(root.bindings?.chats),
  };

  return {
    categories: Array.from(catSet),
    themeMeta,
    charBindings,
    chatBindings,
  };
}

export function filterAndPaginateThemes(themes = [], themeMeta = {}, {
  query = '',
  category = '',
  page = 1,
  pageSize = 24,
} = {}) {
  const arr = Array.isArray(themes) ? themes : [];
  const metaMap = themeMeta && typeof themeMeta === 'object' ? themeMeta : {};
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || '');

  const filtered = arr.filter(name => {
    const nm = String(name || '');
    const m = metaMap[nm] || {};
    if (cat === '__starred__') {
      if (!m.starred) return false;
    } else if (cat) {
      if (m.category !== cat) return false;
    }
    if (q) {
      const hay = [
        nm,
        m.author || '',
        ...(Array.isArray(m.tags) ? m.tags : []),
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const size = Math.max(1, Math.round(Number(pageSize) || 24));
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const curPage = Math.min(totalPages, Math.max(1, Math.round(Number(page) || 1)));
  const start = (curPage - 1) * size;
  return {
    items: filtered.slice(start, start + size).map(name => ({
      name,
      meta: metaMap[name] || null,
    })),
    page: curPage,
    totalPages,
    totalItems,
  };
}

export function detectThemeMgrConflict(tmData, { snapTheme = '', charId = '', charAvatar = '', chatId = '' } = {}) {
  const target = String(snapTheme || '').trim();
  if (!tmData || !target) return null;
  if (chatId && tmData.chatBindings?.[chatId]) {
    const boundTheme = String(tmData.chatBindings[chatId]).trim();
    if (boundTheme && boundTheme !== target) {
      return { scope: 'chat', boundTheme };
    }
  }
  const cKeys = [charId, charAvatar].filter(Boolean);
  for (const key of cKeys) {
    if (tmData.charBindings?.[key]) {
      const boundTheme = String(tmData.charBindings[key]).trim();
      if (boundTheme && boundTheme !== target) {
        return { scope: 'character', boundTheme };
      }
    }
  }
  return null;
}

async function fetchFromBackend() {
  if (typeof fetch !== 'function') return null;
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS) : null;
  try {
    const resp = await fetch('/api/plugins/theme-manager/data', {
      method: 'GET',
      credentials: 'same-origin',
      signal: ac ? ac.signal : undefined,
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return json ? normalizeThemeMgrData(json) : null;
  } catch (_) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readFromIndexedDb() {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') return null;
  try {
    if (typeof indexedDB.databases === 'function') {
      const list = await indexedDB.databases();
      if (Array.isArray(list) && !list.some(d => d && d.name === 'theme_mgr_db')) {
        return null;
      }
    }
  } catch (_) {}

  return await new Promise(resolve => {
    let settled = false;
    const done = val => { if (!settled) { settled = true; resolve(val); } };
    try {
      const req = indexedDB.open('theme_mgr_db');
      req.onupgradeneeded = ev => {
        // Never create an empty database or object store in read-only mode.
        try { ev.target?.transaction?.abort?.(); } catch (_) {}
        done(null);
      };
      req.onerror = () => done(null);
      req.onsuccess = () => {
        const db = req.result;
        try {
          if (!db.objectStoreNames?.contains('data')) {
            db.close();
            done(null);
            return;
          }
          const tx = db.transaction('data', 'readonly');
          const store = tx.objectStore('data');
          const getReq = store.get('main');
          getReq.onsuccess = () => {
            const raw = getReq.result;
            db.close();
            done(raw ? normalizeThemeMgrData(raw) : null);
          };
          getReq.onerror = () => {
            db.close();
            done(null);
          };
        } catch (_) {
          try { db.close(); } catch (__) {}
          done(null);
        }
      };
    } catch (_) {
      done(null);
    }
  });
}

export async function loadThemeMgrData({ force = false } = {}) {
  if (!isThemeMgrInstalled()) return null;
  if (!force && cachedData && (Date.now() - cachedAt) < CACHE_TTL_MS) {
    return cachedData;
  }
  if (!force && pendingPromise) return pendingPromise;
  pendingPromise = (async () => {
    const fromApi = await fetchFromBackend();
    const data = fromApi || await readFromIndexedDb();
    if (data) {
      cachedData = data;
      cachedAt = Date.now();
    }
    return data;
  })().finally(() => {
    pendingPromise = null;
  });
  return pendingPromise;
}

export function getCachedThemeMgrData() {
  if (!isThemeMgrInstalled()) return null;
  return cachedData;
}
