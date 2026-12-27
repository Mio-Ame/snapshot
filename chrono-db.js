import { normalizeQuickSwitcherSize } from './quick-switcher-model.js';
// Independent IndexedDB storage engine for 时匣 · Chrono (st_chrono_db).
// Keeps heavy data (schemes, parallel timelines, Char/User versions, temp avatars, rollback history)
// completely out of SillyTavern's extension_settings / settings.json.

import { normalizeBallPosition, normalizeBallSize } from './floating-panel.js';

export const CHRONO_DB_NAME = 'st_chrono_db';
export const CHRONO_DB_VERSION = 1;
export const CHRONO_STORES = Object.freeze([
  'schemes',
  'timelines',
  'versions',
  'avatars',
  'history',
]);

let dbPromise = null;

function resetChronoDb() {
  dbPromise = null;
}

function isClosedConnectionError(err) {
  const name = String(err?.name || '');
  const msg = String(err?.message || '');
  return name === 'InvalidStateError' || /closing|closed/i.test(msg);
}

function openChronoDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(CHRONO_DB_NAME, CHRONO_DB_VERSION);
      req.onupgradeneeded = ev => {
        const db = ev.target.result;
        for (const name of CHRONO_STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name);
          }
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          db.onclose = () => resetChronoDb();
          db.onversionchange = () => {
            try { db.close(); } catch (_) {}
            resetChronoDb();
          };
        } catch (_) {}
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    } catch (err) {
      reject(err);
    }
  }).catch(() => {
    resetChronoDb();
    return null;
  });
  return dbPromise;
}

export async function idbGetValue(storeName, key, _retry = true, strict = false) {
  const db = await openChronoDb();
  if (!db) {
    if (strict) throw new Error('IndexedDB 读取不可用');
    return undefined;
  }
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb get failed'));
    });
  } catch (err) {
    if (_retry && isClosedConnectionError(err)) {
      resetChronoDb();
      return idbGetValue(storeName, key, false, strict);
    }
    if (strict) throw err;
    return undefined;
  }
}

export async function idbPutValue(storeName, key, value, _retry = true) {
  const db = await openChronoDb();
  if (!db) return false;
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('idb put failed'));
      tx.onabort = () => reject(tx.error || new Error('idb put aborted'));
    });
  } catch (err) {
    if (_retry && isClosedConnectionError(err)) {
      resetChronoDb();
      return idbPutValue(storeName, key, value, false);
    }
    return false;
  }
}

export async function idbDeleteValue(storeName, key, _retry = true) {
  const db = await openChronoDb();
  if (!db) return false;
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('idb delete failed'));
      tx.onabort = () => reject(tx.error || new Error('idb delete aborted'));
    });
  } catch (err) {
    if (_retry && isClosedConnectionError(err)) {
      resetChronoDb();
      return idbDeleteValue(storeName, key, false);
    }
    return false;
  }
}

function extractLightSkinSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const keys = ['preset', 'appearanceMode', 'texture', 'ambientColor', 'radiusStyle', 'fontStyle', 'fontSize', 'fontScale',
    'brandIconId', 'useAmbientEngine', 'panelColor', 'inkColor', 'accentColor', 'opacity', 'blur', 'backdropOpacity',
    'hasBgImage', 'bgDim', 'customCssEnabled', 'activeCssProfileId'];
  const skin = {};
  for (const key of keys) {
    const value = raw[key];
    if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) skin[key] = value;
    else if (typeof value === 'string') skin[key] = value.slice(0, key === 'activeCssProfileId' ? 64 : 160);
  }
  // Metadata keeps the active profile stable before hydration. Bodies live in schemes/main.
  skin.cssProfiles = (Array.isArray(raw.cssProfiles) ? raw.cssProfiles : []).filter(p => p?.id).slice(0, 30)
    .map(p => ({ id: String(p.id).slice(0, 64), name: String(p.name || '').slice(0, 40),
      updatedAt: Number(p.updatedAt) || 0, css: '' }));
  return skin;
}

export function extractLightSettings(store) {
  const st = store?.settings && typeof store.settings === 'object' ? store.settings : {};
  return {
    version: 1,
    settings: {
      autoApplyBindings: st.autoApplyBindings !== false,
      showHandle: st.showHandle !== false,
      launcherMode: st.launcherMode || 'ball',
      ballPosition: normalizeBallPosition(st.ballPosition),
      ballSize: normalizeBallSize(st.ballSize),
      ballSnap: st.ballSnap !== false,
      defaultOpenMode: ['remember', 'full', 'mini'].includes(st.defaultOpenMode) ? st.defaultOpenMode : 'remember',
      lastPanelMode: st.lastPanelMode === 'mini' ? 'mini' : (st.lastPanelMode === 'full' ? 'full' : ''),
      entryPrefGuided: st.entryPrefGuided === true,
      quickSwitcherSize: normalizeQuickSwitcherSize(st.quickSwitcherSize),
      quickSwitcherPos: st.quickSwitcherPos && typeof st.quickSwitcherPos === 'object'
        && Number.isFinite(Number(st.quickSwitcherPos.x)) && Number.isFinite(Number(st.quickSwitcherPos.y))
        ? { x: Math.round(Number(st.quickSwitcherPos.x)), y: Math.round(Number(st.quickSwitcherPos.y)) }
        : null,
      handleSide: st.handleSide === 'right' ? 'right' : 'left',
      handleY: Number.isFinite(Number(st.handleY)) ? Number(st.handleY) : 0.38,
      showNativeCharBar: st.showNativeCharBar !== false,
      showNativeUserTagBar: st.showNativeUserTagBar !== false,
      showNativePersonaBar: st.showNativePersonaBar !== false,
      showGreetingLoreHint: st.showGreetingLoreHint !== false,
      showHeaderCat: st.showHeaderCat !== false,
      wbSort: ['custom', 'orderDesc', 'orderAsc', 'titleAsc', 'enabledFirst'].includes(st.wbSort) ? st.wbSort : 'custom',
      presetGroupsDefaultCollapsed: st.presetGroupsDefaultCollapsed !== false,
      defaultSnapshotScope: st.defaultSnapshotScope || {},
      defaultApply: st.defaultApply || {},
      globalBooksMode: st.globalBooksMode || 'ask',
      bindingRestoreMode: st.bindingRestoreMode || 'ask',
      pinnedWorldbooks: Array.isArray(st.pinnedWorldbooks) ? st.pinnedWorldbooks : [],
      pageSize: [10, 15, 25, 50].includes(Number(st.pageSize)) ? Number(st.pageSize) : (Number(st.pageSize) === 12 ? 15 : 25),
      snapshotSort: ['lastUsed', 'updatedAt', 'createdAt', 'name', 'tokens'].includes(st.snapshotSort) ? st.snapshotSort : 'updatedAt',
      snapSortBy: ['lastUsed', 'updatedAt', 'createdAt', 'name', 'tokens'].includes(st.snapSortBy) ? st.snapSortBy : (st.snapshotSort || 'updatedAt'),
      snapshotPinnedFirst: st.snapshotPinnedFirst !== false,
      customSceneTags: Array.isArray(st.customSceneTags) ? st.customSceneTags : [],
      ecosystem: {
        wbSource: ['auto', 'wbo', 'st_mate', 'default'].includes(st.ecosystem?.wbSource) ? st.ecosystem.wbSource : 'auto',
        themeSource: ['auto', 'theme_mgr', 'st_mate', 'default'].includes(st.ecosystem?.themeSource) ? st.ecosystem.themeSource : 'auto',
        apiVaultEnabled: st.ecosystem?.apiVaultEnabled !== false,
      },
      skin: extractLightSkinSettings(st.skin),
    },
    _migratedToIdb: true,
  };
}

export function hasHeavyDataInLegacyObject(raw) {
  if (!raw || typeof raw !== 'object') return false;
  return Boolean(
    (Array.isArray(raw.settings?.skin?.cssProfiles) && raw.settings.skin.cssProfiles.some(p => typeof p?.css === 'string' && p.css.length))
    || (Array.isArray(raw.snapshots) && raw.snapshots.length)
    || (raw.charVersions && Object.keys(raw.charVersions).length)
    || (raw.personaVersions && Object.keys(raw.personaVersions).length)
    || (raw.timelines && Object.keys(raw.timelines).length)
    || (raw.worldbookSchemes && Object.keys(raw.worldbookSchemes).length)
    || (Array.isArray(raw.worldbookCombos) && raw.worldbookCombos.length)
    || (raw.presetSchemes && Object.keys(raw.presetSchemes).length)
    || (Array.isArray(raw.historyStack) && raw.historyStack.length)
    || (Array.isArray(raw.personaTrash) && raw.personaTrash.length)
    || (Array.isArray(raw.avatarWardrobe) && raw.avatarWardrobe.length)
    || (raw.settings?.tempAvatars && (
      Object.keys(raw.settings.tempAvatars.char || {}).length
      || Object.keys(raw.settings.tempAvatars.user || {}).length
    )),
  );
}

function buildHeavyPayloads(store) {
  return {
    schemes: {
      skinCssProfiles: Array.isArray(store.settings?.skin?.cssProfiles) ? store.settings.skin.cssProfiles : [],
      activeSnapshotId: store.activeSnapshotId || '',
      snapshots: Array.isArray(store.snapshots) ? store.snapshots : [],
      bindings: store.bindings || { chats: {}, chatChars: {}, characters: {} },
      charTags: Array.isArray(store.charTags) ? store.charTags : [],
      charMeta: store.charMeta || {},
      personaTags: Array.isArray(store.personaTags) ? store.personaTags : [],
      personaMeta: store.personaMeta || {},
      personaTrash: Array.isArray(store.personaTrash) ? store.personaTrash : [],
      migrationBackup: store.migrationBackup || null,
      worldbookSchemes: store.worldbookSchemes || {},
      worldbookCombos: Array.isArray(store.worldbookCombos) ? store.worldbookCombos : [],
      presetSchemes: store.presetSchemes || {},
    },
    timelines: store.timelines || {},
    versions: {
      charVersions: store.charVersions || {},
      activeCharVersions: store.activeCharVersions || {},
      personaVersions: store.personaVersions || {},
    },
    avatars: {
      tempAvatars: store.settings?.tempAvatars || { char: {}, user: {} },
      avatarWardrobe: Array.isArray(store.avatarWardrobe) ? store.avatarWardrobe : [],
    },
    history: Array.isArray(store.historyStack) ? store.historyStack : [],
  };
}

async function writeHeavyPayloadsOnce(payloads, _retry = true) {
  const db = await openChronoDb();
  if (!db) return { ok: false, error: new Error('IndexedDB 不可用') };
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CHRONO_STORES, 'readwrite');
      tx.objectStore('schemes').put(payloads.schemes, 'main');
      tx.objectStore('timelines').put(payloads.timelines, 'main');
      tx.objectStore('versions').put(payloads.versions, 'main');
      tx.objectStore('avatars').put(payloads.avatars, 'meta');
      tx.objectStore('history').put(payloads.history, 'stack');
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('idb atomic write failed'));
      tx.onabort = () => reject(tx.error || new Error('idb atomic write aborted'));
    });
    return { ok: true, error: null };
  } catch (err) {
    if (_retry && isClosedConnectionError(err)) {
      resetChronoDb();
      return writeHeavyPayloadsOnce(payloads, false);
    }
    return { ok: false, error: err || new Error('idb atomic write failed') };
  }
}

let pendingHeavyPayloads = null;
let heavyWriteInFlight = null;

export function saveHeavyStoreToIdb(store) {
  if (!store || typeof store !== 'object') return Promise.resolve({ ok: false, error: new Error('invalid store') });
  pendingHeavyPayloads = buildHeavyPayloads(store);
  if (heavyWriteInFlight) return heavyWriteInFlight;
  heavyWriteInFlight = (async () => {
    let lastResult = { ok: false, error: null };
    try {
      while (pendingHeavyPayloads) {
        const next = pendingHeavyPayloads;
        pendingHeavyPayloads = null;
        lastResult = await writeHeavyPayloadsOnce(next);
      }
      return lastResult;
    } finally {
      heavyWriteInFlight = null;
    }
  })();
  return heavyWriteInFlight;
}

export async function loadHeavyStoreFromIdb() {
  const [schemes, timelines, versions, avatars, history] = await Promise.all([
    idbGetValue('schemes', 'main', true, true),
    idbGetValue('timelines', 'main', true, true),
    idbGetValue('versions', 'main', true, true),
    idbGetValue('avatars', 'meta', true, true),
    idbGetValue('history', 'stack', true, true),
  ]);
  if (schemes === undefined && timelines === undefined && versions === undefined && avatars === undefined && history === undefined) {
    return null;
  }
  return {
    ...(schemes && typeof schemes === 'object' ? schemes : {}),
    timelines: timelines && typeof timelines === 'object' ? timelines : {},
    ...(versions && typeof versions === 'object' ? versions : {}),
    tempAvatars: avatars?.tempAvatars || { char: {}, user: {} },
    avatarWardrobe: Array.isArray(avatars?.avatarWardrobe) ? avatars.avatarWardrobe : [],
    historyStack: Array.isArray(history) ? history : [],
  };
}
