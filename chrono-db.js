// Independent IndexedDB storage engine for 时匣 · Chrono (st_chrono_db).
// Keeps heavy data (schemes, parallel timelines, Char/User versions, temp avatars, rollback history)
// completely out of SillyTavern's extension_settings / settings.json.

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
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    } catch (err) {
      reject(err);
    }
  }).catch(() => {
    dbPromise = null;
    return null;
  });
  return dbPromise;
}

export async function idbGetValue(storeName, key) {
  const db = await openChronoDb();
  if (!db) return undefined;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
    } catch (_) {
      resolve(undefined);
    }
  });
}

export async function idbPutValue(storeName, key, value) {
  const db = await openChronoDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

export function extractLightSettings(store) {
  const st = store?.settings && typeof store.settings === 'object' ? store.settings : {};
  return {
    version: 1,
    settings: {
      autoApplyBindings: st.autoApplyBindings !== false,
      showHandle: st.showHandle !== false,
      launcherMode: st.launcherMode || 'edge',
      defaultOpenMode: ['remember', 'full', 'mini'].includes(st.defaultOpenMode) ? st.defaultOpenMode : 'remember',
      lastPanelMode: st.lastPanelMode === 'mini' ? 'mini' : (st.lastPanelMode === 'full' ? 'full' : ''),
      entryPrefGuided: st.entryPrefGuided === true,
      quickSwitcherPos: st.quickSwitcherPos && typeof st.quickSwitcherPos === 'object'
        && Number.isFinite(Number(st.quickSwitcherPos.x)) && Number.isFinite(Number(st.quickSwitcherPos.y))
        ? { x: Math.round(Number(st.quickSwitcherPos.x)), y: Math.round(Number(st.quickSwitcherPos.y)) }
        : null,
      handleSide: st.handleSide === 'right' ? 'right' : 'left',
      handleY: Number.isFinite(Number(st.handleY)) ? Number(st.handleY) : 0.38,
      showNativeCharBar: st.showNativeCharBar !== false,
      showNativeUserTagBar: st.showNativeUserTagBar !== false,
      showNativePersonaBar: st.showNativePersonaBar === true,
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
      snapshotSort: ['lastUsed', 'updatedAt', 'createdAt', 'name', 'tokens'].includes(st.snapshotSort) ? st.snapshotSort : 'lastUsed',
      snapshotPinnedFirst: st.snapshotPinnedFirst !== false,
      customSceneTags: Array.isArray(st.customSceneTags) ? st.customSceneTags : [],
      ecosystem: {
        wbSource: ['auto', 'wbo', 'st_mate', 'default'].includes(st.ecosystem?.wbSource) ? st.ecosystem.wbSource : 'auto',
        themeSource: ['auto', 'theme_mgr', 'st_mate', 'default'].includes(st.ecosystem?.themeSource) ? st.ecosystem.themeSource : 'auto',
        apiVaultEnabled: st.ecosystem?.apiVaultEnabled !== false,
      },
      skin: st.skin || null,
    },
    _migratedToIdb: true,
  };
}

export function hasHeavyDataInLegacyObject(raw) {
  if (!raw || typeof raw !== 'object') return false;
  return Boolean(
    (Array.isArray(raw.snapshots) && raw.snapshots.length)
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

export async function saveHeavyStoreToIdb(store) {
  if (!store || typeof store !== 'object') return false;
  const ok1 = await idbPutValue('schemes', 'main', {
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
  });
  const ok2 = await idbPutValue('timelines', 'main', store.timelines || {});
  const ok3 = await idbPutValue('versions', 'main', {
    charVersions: store.charVersions || {},
    activeCharVersions: store.activeCharVersions || {},
    personaVersions: store.personaVersions || {},
  });
  const ok4 = await idbPutValue('avatars', 'meta', {
    tempAvatars: store.settings?.tempAvatars || { char: {}, user: {} },
    avatarWardrobe: Array.isArray(store.avatarWardrobe) ? store.avatarWardrobe : [],
  });
  const ok5 = await idbPutValue('history', 'stack', Array.isArray(store.historyStack) ? store.historyStack : []);
  return ok1 && ok2 && ok3 && ok4 && ok5;
}

export async function loadHeavyStoreFromIdb() {
  const [schemes, timelines, versions, avatars, history] = await Promise.all([
    idbGetValue('schemes', 'main'),
    idbGetValue('timelines', 'main'),
    idbGetValue('versions', 'main'),
    idbGetValue('avatars', 'meta'),
    idbGetValue('history', 'stack'),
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
