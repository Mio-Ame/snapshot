// Read-only ecosystem adapter layer for optional SillyTavern plugins:
// - Worldbook grouping priority: WBO > st-mate (砚台) > Chrono default
// - Theme grouping priority: theme-mgr (美化管理器) > st-mate (砚台) > native theme list
// - API Vault (小钥匙 st-api-vault): strictly desensitized reference only (NEVER reads/stores API keys)
//
// Zero DOM / SillyTavern host imports — fully unit-testable in Node ESM.

export const ECO_WB_SOURCES = Object.freeze(['auto', 'wbo', 'st_mate', 'default']);
export const ECO_THEME_SOURCES = Object.freeze(['auto', 'theme_mgr', 'st_mate', 'default']);

function isPlainObj(val) {
  return !!val && typeof val === 'object' && !Array.isArray(val);
}

function isSafeKey(k) {
  return k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
}

export function sanitizeEcosystemSettings(raw) {
  const src = isPlainObj(raw) ? raw : {};
  return {
    wbSource: ECO_WB_SOURCES.includes(src.wbSource) ? src.wbSource : 'auto',
    themeSource: ECO_THEME_SOURCES.includes(src.themeSource) ? src.themeSource : 'auto',
    apiVaultEnabled: src.apiVaultEnabled !== false,
  };
}

/**
 * Normalize WBO settings (supports both groups+assignments and customGroups/bookGroups).
 */
export function normalizeWboWorldbookGroups(wboRaw) {
  if (!isPlainObj(wboRaw)) return null;
  const groups = [];
  const assignments = {};
  const seenIds = new Set();

  const pushGroup = (rawId, rawName, rawColor = '') => {
    const id = String(rawId || rawName || '').trim();
    const name = String(rawName || rawId || '').trim();
    if (!id || !name) return '';
    if (seenIds.has(id)) return id;
    seenIds.add(id);
    groups.push({ id, name, color: typeof rawColor === 'string' ? rawColor : '' });
    return id;
  };

  if (Array.isArray(wboRaw.groups)) {
    for (const g of wboRaw.groups) {
      if (!isPlainObj(g)) continue;
      const gid = pushGroup(g.id, g.name, g.color);
      if (gid && Array.isArray(g.books)) {
        for (const bk of g.books) {
          const bName = String(bk || '').trim();
          if (bName && isSafeKey(bName)) assignments[bName] = gid;
        }
      }
    }
  }
  if (isPlainObj(wboRaw.assignments)) {
    for (const [bookName, groupId] of Object.entries(wboRaw.assignments)) {
      if (!isSafeKey(bookName)) continue;
      const gid = String(groupId || '').trim();
      if (gid && seenIds.has(gid)) assignments[bookName] = gid;
    }
  }
  if (Array.isArray(wboRaw.customGroups)) {
    for (const g of wboRaw.customGroups) {
      if (!isPlainObj(g)) continue;
      const gid = pushGroup(g.id || g.name, g.name || g.id, g.color);
      const members = Array.isArray(g.books) ? g.books : (Array.isArray(g.items) ? g.items : []);
      if (gid) {
        for (const bk of members) {
          const bName = String(bk || '').trim();
          if (bName && isSafeKey(bName)) assignments[bName] = gid;
        }
      }
    }
  } else if (isPlainObj(wboRaw.customGroups)) {
    for (const [gName, members] of Object.entries(wboRaw.customGroups)) {
      if (!isSafeKey(gName) || !Array.isArray(members)) continue;
      const gid = pushGroup(gName, gName);
      if (gid) {
        for (const bk of members) {
          const bName = String(bk || '').trim();
          if (bName && isSafeKey(bName)) assignments[bName] = gid;
        }
      }
    }
  }
  if (isPlainObj(wboRaw.bookGroups)) {
    for (const [key, val] of Object.entries(wboRaw.bookGroups)) {
      if (!isSafeKey(key)) continue;
      if (Array.isArray(val)) {
        const gid = pushGroup(key, key);
        if (gid) {
          for (const bk of val) {
            const bName = String(bk || '').trim();
            if (bName && isSafeKey(bName)) assignments[bName] = gid;
          }
        }
      } else if (typeof val === 'string') {
        const gName = val.trim();
        if (!gName) continue;
        const gid = pushGroup(gName, gName);
        if (gid) assignments[key] = gid;
      }
    }
  }

  if (!groups.length) return null;
  return {
    groups,
    assignments,
    aliases: isPlainObj(wboRaw.aliases) ? wboRaw.aliases : {},
    cachedCharBindings: isPlainObj(wboRaw.cachedCharBindings) ? wboRaw.cachedCharBindings : {},
    pinnedBooks: Array.isArray(wboRaw.pinnedBooks) ? wboRaw.pinnedBooks : [],
    globalHiddenGroupIds: Array.isArray(wboRaw.globalHiddenGroupIds) ? wboRaw.globalHiddenGroupIds : [],
    editorHiddenGroupIds: Array.isArray(wboRaw.editorHiddenGroupIds) ? wboRaw.editorHiddenGroupIds : [],
  };
}

/**
 * Normalize st-mate (砚台) worldbook groups into Chrono's organizer format (read-only).
 */
export function normalizeStMateWorldbookGroups(stMateRaw) {
  if (!isPlainObj(stMateRaw)) return null;
  const candidateSources = [
    stMateRaw.worldbookGroups,
    stMateRaw.wbGroups,
    stMateRaw.bookGroups,
    stMateRaw.lorebookGroups,
    isPlainObj(stMateRaw.worldbook) ? stMateRaw.worldbook.groups : null,
    isPlainObj(stMateRaw.worldbooks) ? stMateRaw.worldbooks.groups : null,
    isPlainObj(stMateRaw.groups) ? stMateRaw.groups.worldbook : null,
  ].filter(Boolean);

  const groups = [];
  const assignments = {};
  const seenIds = new Set();
  const pushGroup = (rawId, rawName, rawColor = '') => {
    const id = String(rawId || rawName || '').trim();
    const name = String(rawName || rawId || '').trim();
    if (!id || !name) return '';
    if (seenIds.has(id)) return `stmate:${id}`;
    seenIds.add(id);
    groups.push({ id: `stmate:${id}`, name, color: typeof rawColor === 'string' ? rawColor : '' });
    return `stmate:${id}`;
  };

  for (const src of candidateSources) {
    if (Array.isArray(src)) {
      for (const g of src) {
        if (!isPlainObj(g)) continue;
        const gid = pushGroup(g.id || g.name, g.name || g.id, g.color);
        const members = Array.isArray(g.books) ? g.books
          : (Array.isArray(g.items) ? g.items
            : (Array.isArray(g.members) ? g.members : []));
        if (gid) {
          for (const bk of members) {
            const bName = String(bk || '').trim();
            if (bName && isSafeKey(bName)) assignments[bName] = gid;
          }
        }
      }
    } else if (isPlainObj(src)) {
      for (const [k, v] of Object.entries(src)) {
        if (!isSafeKey(k)) continue;
        if (Array.isArray(v)) {
          const gid = pushGroup(k, k);
          if (gid) {
            for (const bk of v) {
              const bName = String(bk || '').trim();
              if (bName && isSafeKey(bName)) assignments[bName] = gid;
            }
          }
        } else if (typeof v === 'string') {
          const gName = v.trim();
          if (!gName) continue;
          const gid = pushGroup(gName, gName);
          if (gid) assignments[k] = gid;
        }
      }
    }
  }

  // Also check explicit book -> group maps inside st-mate
  const mapCandidates = [
    isPlainObj(stMateRaw.worldbook) ? stMateRaw.worldbook.assignments : null,
    isPlainObj(stMateRaw.worldbook) ? stMateRaw.worldbook.bookGroupMap : null,
    stMateRaw.worldbookGroupMap,
  ].filter(isPlainObj);
  for (const mapObj of mapCandidates) {
    for (const [bk, gNameRaw] of Object.entries(mapObj)) {
      if (!isSafeKey(bk)) continue;
      const gName = String(gNameRaw || '').trim();
      if (!gName) continue;
      const gid = pushGroup(gName, gName);
      if (gid) assignments[bk] = gid;
    }
  }

  if (!groups.length) return null;
  return {
    groups,
    assignments,
    aliases: {},
    cachedCharBindings: {},
    pinnedBooks: [],
    globalHiddenGroupIds: [],
    editorHiddenGroupIds: [],
  };
}

/**
 * Normalize st-mate (砚台) theme groups into theme-picker compatible categories & meta (read-only).
 */
export function extractStMateThemeGroups(stMateRaw) {
  if (!isPlainObj(stMateRaw)) return null;
  const catSet = new Set();
  const themeMeta = {};

  const ensureMeta = themeName => {
    const nm = String(themeName || '').trim();
    if (!nm || !isSafeKey(nm)) return null;
    if (!themeMeta[nm]) {
      themeMeta[nm] = {
        category: '',
        tags: [],
        starred: false,
        thumbData: '',
        backgroundName: '',
        author: '',
        description: '',
      };
    }
    return themeMeta[nm];
  };

  const sources = [
    stMateRaw.themeGroups,
    stMateRaw.themeCategories,
    isPlainObj(stMateRaw.themes) ? stMateRaw.themes.groups : null,
    isPlainObj(stMateRaw.theme) ? stMateRaw.theme.groups : null,
    isPlainObj(stMateRaw.groups) ? stMateRaw.groups.theme : null,
  ].filter(Boolean);

  for (const src of sources) {
    if (Array.isArray(src)) {
      for (const g of src) {
        if (typeof g === 'string') {
          const clean = g.trim();
          if (clean) catSet.add(clean);
          continue;
        }
        if (!isPlainObj(g)) continue;
        const cName = String(g.name || g.id || '').trim();
        if (!cName) continue;
        catSet.add(cName);
        const members = Array.isArray(g.themes) ? g.themes
          : (Array.isArray(g.items) ? g.items
            : (Array.isArray(g.members) ? g.members : []));
        for (const tn of members) {
          const m = ensureMeta(tn);
          if (m && !m.category) m.category = cName;
        }
      }
    } else if (isPlainObj(src)) {
      for (const [k, v] of Object.entries(src)) {
        if (!isSafeKey(k)) continue;
        if (Array.isArray(v)) {
          catSet.add(k);
          for (const tn of v) {
            const m = ensureMeta(tn);
            if (m && !m.category) m.category = k;
          }
        } else if (typeof v === 'string') {
          const cName = v.trim();
          if (!cName) continue;
          catSet.add(cName);
          const m = ensureMeta(k);
          if (m && !m.category) m.category = cName;
        }
      }
    }
  }

  if (isPlainObj(stMateRaw.themeMeta)) {
    for (const [tn, entry] of Object.entries(stMateRaw.themeMeta)) {
      if (!isSafeKey(tn) || !isPlainObj(entry)) continue;
      const m = ensureMeta(tn);
      if (!m) continue;
      const cat = String(entry.category || '').trim();
      if (cat) {
        catSet.add(cat);
        if (!m.category) m.category = cat;
      }
      if (Array.isArray(entry.tags)) {
        m.tags = Array.from(new Set(entry.tags.map(x => String(x || '').trim()).filter(Boolean)));
      }
      if (entry.author) m.author = String(entry.author).trim();
    }
  }

  if (!catSet.size) return null;
  return {
    categories: Array.from(catSet),
    themeMeta,
    charBindings: {},
    chatBindings: {},
  };
}

/**
 * Strictly desensitized read-only profile list from 小钥匙 (st-api-vault).
 * NEVER reads, copies, logs, or stores API keys, secrets, tokens, or auth headers.
 */
export function extractSanitizedApiVaultProfiles(extensionSettings, { enabled = true } = {}) {
  if (!enabled || !isPlainObj(extensionSettings)) return [];
  const vault = extensionSettings.apiVault;
  if (!isPlainObj(vault) || !Array.isArray(vault.profiles) || !vault.profiles.length) return [];

  const out = [];
  const seen = new Set();
  for (const raw of vault.profiles) {
    if (!isPlainObj(raw)) continue;
    const id = String(raw.id || raw.profileId || raw.name || '').trim().slice(0, 120);
    const name = String(raw.name || raw.label || raw.title || id).trim().slice(0, 80);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    // Explicitly whitelist ONLY non-secret display metadata.
    const source = String(raw.source || raw.api || raw.chat_completion_source || raw.provider || '').trim().slice(0, 60);
    const model = String(raw.model || raw.modelName || raw.custom_model || '').trim().slice(0, 120);
    out.push({ id, name, source, model });
  }
  return out;
}

export function detectEcosystemPlugins({
  extensionSettings = null,
  wboActive = false,
  themeMgrInstalled = false,
} = {}) {
  const exts = isPlainObj(extensionSettings) ? extensionSettings : {};
  const wboNorm = wboActive !== false ? normalizeWboWorldbookGroups(exts.worldbook_organizer) : null;
  const stMateWb = normalizeStMateWorldbookGroups(exts.st_mate);
  const stMateTheme = extractStMateThemeGroups(exts.st_mate);
  const vaultProfiles = extractSanitizedApiVaultProfiles(exts, { enabled: true });

  const wbo = !!wboNorm;
  const stMate = !!(stMateWb || stMateTheme);
  const themeMgr = !!themeMgrInstalled;
  const apiVault = vaultProfiles.length > 0;

  const detectedList = [
    ...(wbo ? [{ id: 'wbo', label: 'WBO 世界书整理' }] : []),
    ...(themeMgr ? [{ id: 'theme_mgr', label: '美化管理器' }] : []),
    ...(stMate ? [{ id: 'st_mate', label: '砚台 (st-mate)' }] : []),
    ...(apiVault ? [{ id: 'api_vault', label: `小钥匙 (${vaultProfiles.length})` }] : []),
  ];

  return {
    wbo,
    stMate,
    stMateWorldbooks: !!stMateWb,
    stMateThemes: !!stMateTheme,
    themeMgr,
    apiVault,
    apiVaultCount: vaultProfiles.length,
    detectedAny: detectedList.length > 0,
    detectedList,
  };
}

/**
 * Priority router for Worldbook grouping: WBO > st-mate > Chrono default
 */
export function resolveWorldbookOrganizerAdapter({
  wboSettings = null,
  stMateSettings = null,
  preferredSource = 'auto',
} = {}) {
  const pref = ECO_WB_SOURCES.includes(preferredSource) ? preferredSource : 'auto';
  if (pref === 'default') return { source: 'default', label: 'Curio 默认', settings: null };

  const wboNorm = normalizeWboWorldbookGroups(wboSettings);
  const stMateNorm = normalizeStMateWorldbookGroups(stMateSettings);

  if (pref === 'wbo' && wboNorm) return { source: 'wbo', label: 'WBO', settings: wboNorm };
  if (pref === 'st_mate' && stMateNorm) return { source: 'st_mate', label: '砚台 (st-mate)', settings: stMateNorm };
  if (wboNorm) return { source: 'wbo', label: 'WBO', settings: wboNorm };
  if (stMateNorm) return { source: 'st_mate', label: '砚台 (st-mate)', settings: stMateNorm };
  return { source: 'default', label: 'Curio 默认', settings: null };
}

/**
 * Priority router for Theme grouping: theme-mgr > st-mate > native list
 */
export function resolveThemeGroupAdapter({
  themeMgrInstalled = false,
  stMateSettings = null,
  preferredSource = 'auto',
} = {}) {
  const pref = ECO_THEME_SOURCES.includes(preferredSource) ? preferredSource : 'auto';
  if (pref === 'default') return { source: 'default', label: '酒馆原生', data: null };

  const stMateTheme = extractStMateThemeGroups(stMateSettings);
  if (pref === 'theme_mgr' && themeMgrInstalled) return { source: 'theme_mgr', label: '美化管理器', data: null };
  if (pref === 'st_mate' && stMateTheme) return { source: 'st_mate', label: '砚台 (st-mate)', data: stMateTheme };
  if (themeMgrInstalled) return { source: 'theme_mgr', label: '美化管理器', data: null };
  if (stMateTheme) return { source: 'st_mate', label: '砚台 (st-mate)', data: stMateTheme };
  return { source: 'default', label: '酒馆原生', data: null };
}
