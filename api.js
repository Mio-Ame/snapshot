// Native SillyTavern / TauriTavern API wrapper, store persistence,
// and snapshot capture/apply engine for 快照管家.

import * as Tavern from '../../../../script.js';
import {
  characters,
  chat_metadata,
  eventSource,
  event_types,
  getCurrentChatId,
  getRequestHeaders,
  reloadCurrentChat,
  saveMetadata,
  saveSettingsDebounced,
  setUserName,
  this_chid,
} from '../../../../script.js';
import { extension_settings } from '../../../extensions.js';
import {
  charSetAuxWorlds,
  charUpdatePrimaryWorld,
  getWorldInfoSettings,
  loadWorldInfo,
  onWorldInfoChange,
  saveWorldInfo,
  world_names,
} from '../../../world-info.js';
import { getPresetManager } from '../../../preset-manager.js';
import * as PowerUserMod from '../../../power-user.js';
import { power_user } from '../../../power-user.js';
import {
  getUserAvatars,
  setPersonaDescription,
  setUserAvatar,
  user_avatar,
} from '../../../personas.js';

import {
  PERSONA_DESCRIPTION_POSITIONS,
  areNormalizedValuesEqual,
  canUseExternalOrganizer,
  createEmptyStore,
  formatUserError,
  findCharacterByAvatarOrId,
  isBuiltinModuleEnabled,
  normalizeNativePreset,
  normalizePersonaEditorPayload,
  resolveWorldbookScopes,
  pickActivePromptOrder,
  sanitizeStore,
  uid,
  updatePersonaConnections,
} from './core.js';
import { sanitizeSkinSettings, saveMediaBlob } from './skin.js';
import { cleanCharacterWorldbooks, readCharacterWorldbooks } from './char-worldbooks.js'; import { filterVisibleWorldbooks, isInternalWorldbookName } from './worldbook-display.js';
import { formatReasoningAffixes, getActiveReasoningTemplate, listAvailableReasoningTemplates, restoreReasoningTemplate } from './reasoning-format.js';
import { getGreetingSwipe, hasGreetingIndex, readGreetingIndex, restoreHostTheme } from './host-snapshot-options.js';
import { applyEntryState, captureEntryState, countMissingEnabledEntryStates } from './worldbook-snapshot-state.js';
import { applyTavernBackground, captureTavernBackground } from './tavern-background.js';
import { cleanChatDisplayName, cleanChatSnippetText, extractChatPreviewData, parseChatMessagesPayload } from './chat-preview.js';
import { formatGreetingPreviewSync, applyRegexScriptFallback } from './greeting-preview.js';
import { MAX_HISTORY_ENTRIES, pushHistoryEntry } from './timelines.js';
import { ensureDefaultCharVersion, pickCharVersionFields, resolveSnapshotCharVersion } from './char-versions.js';
import {
  applyHelperScriptStatesToList,
  captureHelperScriptStates,
  collectRuntimeLocalHelperScripts,
  detectTavernHelperRuntime,
  extractHelperScriptsFromSettings,
  flattenScriptNodes,
  mergeHelperScriptLists,
} from './tavern-helper-scripts.js';
import { buildScriptGroupBatchPayload } from './batch6-picker-helpers.js';
import {
  extractLightSettings,
  hasHeavyDataInLegacyObject,
  loadHeavyStoreFromIdb,
  saveHeavyStoreToIdb,
} from './chrono-db.js';
import {
  detectEcosystemPlugins,
  extractSanitizedApiVaultProfiles,
  resolveThemeGroupAdapter,
  resolveWorldbookOrganizerAdapter,
} from './ecosystem-adapters.js';
import { isThemeMgrInstalled } from './theme-mgr-bridge.js';
import {
  buildBackgroundThumbUrls,
  extractBackgroundFilename,
  parseBackgroundListPayload,
} from './background-picker.js';

export { eventSource, event_types };

export const EXT_KEY = 'snapshot_ext_store';
export const MAX_BOOK_CACHE = 6;

const FALLBACK_1PX_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
  0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196,
  137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0,
  5, 0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174,
  66, 96, 130,
]);

let toastHandler = null;
let confirmGlobalBooksHook = null;
let confirmBindingsHook = null;
let avatarOverlayHook = null;

let regexEngine = null;
const pendingPresetWrites = new Map();
let presetWriteRevision = 0;

export function setAvatarOverlayHook(fn) {
  avatarOverlayHook = typeof fn === 'function' ? fn : null;
}

export function setToastHandler(fn) {
  toastHandler = typeof fn === 'function' ? fn : null;
}

function notify(msg, type = 'info') {
  if (toastHandler) toastHandler(msg, type);
}

export async function safeReadJson(resp) {
  if (!resp || typeof resp.json !== 'function') return null;
  try {
    const raw = await resp.json();
    return raw && typeof raw === 'object' ? raw : null;
  } catch (_) {
    return null;
  }
}

export function setApplyConfirmHooks({ globalBooks, bindings } = {}) {
  confirmGlobalBooksHook = typeof globalBooks === 'function' ? globalBooks : null;
  confirmBindingsHook = typeof bindings === 'function' ? bindings : null;
}

export function getIsApplyingSnapshot() {
  return snapshotBusy();
}

export function getRegexEngineState() {
  return regexEngine;
}

export function emitWindowEvent(name, detail) {
  try {
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent(name, detail !== undefined ? { detail } : undefined));
    }
  } catch (_) {}
}

export async function runWithConcurrency(items, limit, worker) {
  const arr = Array.isArray(items) ? items : [];
  const cap = Math.max(1, Number(limit) || 1);
  let idx = 0;
  const runners = Array.from({ length: Math.min(cap, arr.length) }, async () => {
    while (idx < arr.length) {
      const cur = idx++;
      await worker(arr[cur], cur);
    }
  });
  await Promise.all(runners);
}

export async function ensureRegexEngine() {
  if (regexEngine !== null) return regexEngine;
  try {
    regexEngine = await import('../../regex/engine.js');
  } catch (_) {
    regexEngine = false;
  }
  return regexEngine;
}

export function getContext() {
  try {
    return typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function'
      ? SillyTavern.getContext()
      : null;
  } catch (_) {
    return null;
  }
}

export function getDisabledExtensions() {
  return getContext()?.extensionSettings?.disabledExtensions || extension_settings?.disabledExtensions || [];
}

export function isConnectionManagerEnabled() {
  return isBuiltinModuleEnabled(getDisabledExtensions(), 'connection-manager');
}

export function isRegexModuleEnabled() {
  return isBuiltinModuleEnabled(getDisabledExtensions(), 'regex');
}

export function getRawOrganizerSettings() {
  const ctx = getContext();
  const s = ctx?.extensionSettings?.worldbook_organizer || extension_settings?.worldbook_organizer;
  return s && typeof s === 'object' ? s : null;
}

export function hasActiveOrganizerRuntime() {
  const domMounted = typeof document !== 'undefined'
    && !!(document.getElementById('wbo-native-filter-bar')
      || document.getElementById('wbo-wand-entry')
      || document.getElementById('wbo-overlay'));
  const apiMounted = typeof window !== 'undefined' && !!(window.worldbookOrganizer || window.__WBO_ACTIVE__);
  return domMounted || apiMounted;
}

export function hasActiveOrganizer() {
  return canUseExternalOrganizer({
    disabledExtensions: getDisabledExtensions(),
    rawSettings: getRawOrganizerSettings(),
    hasRuntime: hasActiveOrganizerRuntime(),
  });
}

export function getOrganizerSettings() {
  return hasActiveOrganizer() ? getRawOrganizerSettings() : null;
}

export function getHostExtensionSettings() {
  const ctx = getContext();
  const s = ctx?.extensionSettings || extension_settings;
  return s && typeof s === 'object' ? s : {};
}

export function getEcosystemDetection() {
  return detectEcosystemPlugins({
    extensionSettings: getHostExtensionSettings(),
    wboActive: hasActiveOrganizer(),
    themeMgrInstalled: isThemeMgrInstalled(),
  });
}

export function getEffectiveOrganizerSettings(ecoPrefs = null) {
  const exts = getHostExtensionSettings();
  const wbo = hasActiveOrganizer() ? getRawOrganizerSettings() : null;
  const resolved = resolveWorldbookOrganizerAdapter({
    wboSettings: wbo,
    stMateSettings: exts.st_mate || null,
    preferredSource: ecoPrefs?.wbSource || 'auto',
  });
  return resolved.settings;
}

export function getEffectiveThemeAdapter(ecoPrefs = null) {
  const exts = getHostExtensionSettings();
  return resolveThemeGroupAdapter({
    themeMgrInstalled: isThemeMgrInstalled(),
    stMateSettings: exts.st_mate || null,
    preferredSource: ecoPrefs?.themeSource || 'auto',
  });
}

export function listSanitizedApiVaultProfiles(ecoPrefs = null) {
  return extractSanitizedApiVaultProfiles(getHostExtensionSettings(), {
    enabled: ecoPrefs?.apiVaultEnabled !== false,
  });
}

export function findPresetGroupsBucket(presetObj) {
  const exts = presetObj && typeof presetObj === 'object' ? presetObj.extensions : null;
  if (!exts || typeof exts !== 'object') return null;
  let fallback = null;
  if (exts.presetPromptGroups && typeof exts.presetPromptGroups === 'object' && Array.isArray(exts.presetPromptGroups.groups)) {
    if (exts.presetPromptGroups.groups.length > 0) return { extKey: null, data: exts.presetPromptGroups };
    fallback = { extKey: null, data: exts.presetPromptGroups };
  }
  const keys = Object.keys(exts);
  for (let i = 0; i < keys.length; i++) {
    const extKey = keys[i];
    const v = exts[extKey];
    const pg = v && typeof v === 'object' ? v.presetPromptGroups : null;
    if (pg && typeof pg === 'object' && Array.isArray(pg.groups)) {
      if (pg.groups.length > 0) return { extKey, data: pg };
      if (!fallback) fallback = { extKey, data: pg };
    }
  }
  return fallback;
}

export function findRuntimeGroupHostObjects() {
  const out = [];
  const exts = getContext()?.extensionSettings || extension_settings;
  if (!exts || typeof exts !== 'object') return out;
  Object.values(exts).forEach(extObj => {
    if (!extObj || typeof extObj !== 'object') return;
    if (Object.prototype.hasOwnProperty.call(extObj, 'presetPromptGroupExtensionSyncKey')) {
      out.push(extObj);
      return;
    }
    const vals = Object.values(extObj);
    if (vals.some(v => v && typeof v === 'object' && v.state && Array.isArray(v.state.items))) {
      out.push(extObj);
    }
  });
  return out;
}

export function getRuntimePresetGroups() {
  const hosts = findRuntimeGroupHostObjects();
  for (let i = 0; i < hosts.length; i++) {
    const vals = Object.values(hosts[i]);
    for (let j = 0; j < vals.length; j++) {
      const pg = vals[j]?.presetPromptGroups || vals[j]?.state?.presetPromptGroups;
      if (pg && typeof pg === 'object' && Array.isArray(pg.groups) && pg.groups.length) return pg;
    }
  }
  return null;
}

// =========================
// Store Persistence (IndexedDB st_chrono_db + lightweight ST extension_settings)
// =========================

let inMemoryStore = null;
let idbHydrated = false;
let preHydrationDirty = false;
let persistErrorHandler = null;

export function isIdbHydrated() {
  return idbHydrated;
}

export function setPersistErrorHandler(fn) {
  persistErrorHandler = typeof fn === 'function' ? fn : null;
}

function reportIdbWriteResult(res) {
  if (res && res.ok === false) {
    try { persistErrorHandler?.(res.error); } catch (_) {}
  }
}

function mergeByIdArray(baseArr, localArr) {
  const map = new Map();
  for (const item of (Array.isArray(baseArr) ? baseArr : [])) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of (Array.isArray(localArr) ? localArr : [])) {
    if (item && item.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

let cssProfilesAtLoad = [];
let persistRevision = 0;

function hasLegacyCssBodies(raw) {
  return Array.isArray(raw?.settings?.skin?.cssProfiles)
    && raw.settings.skin.cssProfiles.some(p => typeof p?.css === 'string' && p.css.length);
}

function mergeHydratedSkin(legacySkin, idbData, localSkin) {
  const skin = { ...(legacySkin || {}), ...(localSkin || {}) };
  const validProfiles = list => (Array.isArray(list) ? list : []).filter(p => p && typeof p === 'object' && !Array.isArray(p))
    .map((p, index) => ({ ...p, id: String(p.id || cssProfilesAtLoad.find(old => old.css === p.css && old.name === p.name)?.id || `css-recovered-${index}`) }));
  const legacyProfiles = validProfiles(legacySkin?.cssProfiles);
  let profiles = validProfiles(Array.isArray(idbData.skinCssProfiles) ? idbData.skinCssProfiles : legacyProfiles);
  // Recover a previous unsuccessful migration without replacing newer persisted profiles.
  if (Array.isArray(idbData.skinCssProfiles) && hasLegacyCssBodies({ settings: { skin: legacySkin } })) {
    const saved = new Map(profiles.map(p => [p.id, p]));
    for (const p of legacyProfiles) {
      if (saved.has(p.id) && !(typeof p.css === 'string' && p.css.length)) continue;
      if (!saved.has(p.id) || Number(p.updatedAt || 0) >= Number(saved.get(p.id).updatedAt || 0)) saved.set(p.id, p);
    }
    profiles = [...saved.values()];
  }
  if (localSkin) {
    const saved = new Map(profiles.map(p => [p.id, p]));
    const baseline = new Map(cssProfilesAtLoad.map(p => [p.id, p]));
    const local = new Map((localSkin.cssProfiles || []).map(p => [p.id, p]));
    for (const id of baseline.keys()) if (!local.has(id)) saved.delete(id);
    for (const [id, p] of local) {
      const before = baseline.get(id);
      if (!before) { saved.set(id, p); continue; }
      const previous = saved.get(id);
      const changed = ['css', 'name', 'updatedAt'].filter(key => p[key] !== before[key]);
      if (!previous && !changed.length) continue;
      const merged = { ...(previous || p) };
      for (const key of changed) merged[key] = p[key];
      saved.set(id, merged);
    }
    profiles = [...saved.values()];
  }
  skin.cssProfiles = profiles;
  return skin;
}

function publishLightSettings(store) {
  if (!extension_settings || typeof extension_settings !== 'object') return;
  extension_settings[EXT_KEY] = extractLightSettings(store);
  try { saveSettingsDebounced(); } catch (_) {}
}

function mergePreHydrationChanges(baseData, localStore) {
  if (!localStore || typeof localStore !== 'object') return baseData;
  const merged = { ...baseData };
  merged.snapshots = mergeByIdArray(baseData.snapshots, localStore.snapshots);
  merged.worldbookCombos = mergeByIdArray(baseData.worldbookCombos, localStore.worldbookCombos);
  merged.personaTrash = mergeByIdArray(baseData.personaTrash, localStore.personaTrash);
  merged.charTags = Array.from(new Set([...(Array.isArray(baseData.charTags) ? baseData.charTags : []), ...(Array.isArray(localStore.charTags) ? localStore.charTags : [])]));
  merged.personaTags = Array.from(new Set([...(Array.isArray(baseData.personaTags) ? baseData.personaTags : []), ...(Array.isArray(localStore.personaTags) ? localStore.personaTags : [])]));
  merged.charMeta = { ...(baseData.charMeta || {}), ...(localStore.charMeta || {}) };
  merged.personaMeta = { ...(baseData.personaMeta || {}), ...(localStore.personaMeta || {}) };
  merged.charVersions = { ...(baseData.charVersions || {}), ...(localStore.charVersions || {}) };
  merged.activeCharVersions = { ...(baseData.activeCharVersions || {}), ...(localStore.activeCharVersions || {}) };
  merged.personaVersions = { ...(baseData.personaVersions || {}), ...(localStore.personaVersions || {}) };
  merged.timelines = { ...(baseData.timelines || {}), ...(localStore.timelines || {}) };
  merged.worldbookSchemes = { ...(baseData.worldbookSchemes || {}), ...(localStore.worldbookSchemes || {}) };
  merged.presetSchemes = { ...(baseData.presetSchemes || {}), ...(localStore.presetSchemes || {}) };
  merged.bindings = {
    chats: { ...(baseData.bindings?.chats || {}), ...(localStore.bindings?.chats || {}) },
    chatChars: { ...(baseData.bindings?.chatChars || {}), ...(localStore.bindings?.chatChars || {}) },
    characters: { ...(baseData.bindings?.characters || {}), ...(localStore.bindings?.characters || {}) },
  };
  if (Array.isArray(localStore.historyStack) && localStore.historyStack.length) {
    merged.historyStack = localStore.historyStack;
  }
  return merged;
}

export function loadStore() {
  if (inMemoryStore) return inMemoryStore;
  const raw = extension_settings?.[EXT_KEY];
  const clean = sanitizeStore(raw || createEmptyStore());
  clean.settings.skin = sanitizeSkinSettings(clean.settings.skin);
  cssProfilesAtLoad = clean.settings.skin.cssProfiles.map(p => ({ ...p }));
  inMemoryStore = clean;
  return inMemoryStore;
}

export async function hydrateStoreFromIdb() {
  const legacyRaw = extension_settings?.[EXT_KEY];
  let idbData;
  try { idbData = await loadHeavyStoreFromIdb(); }
  catch (error) {
    reportIdbWriteResult({ ok: false, error });
    return loadStore(); // Leave hydration pending so a failed read cannot overwrite stored CSS.
  }
  // Include edits made while the IndexedDB read was pending.
  const localBefore = preHydrationDirty ? inMemoryStore : null;
  if (idbData) {
    const combinedRaw = localBefore ? mergePreHydrationChanges(idbData, localBefore) : idbData;
    const merged = sanitizeStore({
      ...(legacyRaw && typeof legacyRaw === 'object' ? legacyRaw : {}),
      ...combinedRaw,
      settings: {
        ...(legacyRaw?.settings && typeof legacyRaw.settings === 'object' ? legacyRaw.settings : {}),
        ...(localBefore?.settings && typeof localBefore.settings === 'object' ? localBefore.settings : {}),
        skin: mergeHydratedSkin(legacyRaw?.settings?.skin, idbData, localBefore?.settings?.skin),
        ...(idbData.tempAvatars ? { tempAvatars: idbData.tempAvatars } : {}),
      },
    });
    merged.settings.skin = sanitizeSkinSettings(merged.settings.skin);
    inMemoryStore = merged;
    const needFlush = preHydrationDirty || hasLegacyCssBodies(legacyRaw);
    const revision = persistRevision;
    idbHydrated = true;
    preHydrationDirty = false;
    if (needFlush) {
      const res = await saveHeavyStoreToIdb(inMemoryStore);
      reportIdbWriteResult(res);
      // Do not erase the only durable copy if migration fails or newer edits are pending.
      if (res?.ok && revision === persistRevision && hasHeavyDataInLegacyObject(legacyRaw)) publishLightSettings(inMemoryStore);
    } else if (hasHeavyDataInLegacyObject(legacyRaw)) publishLightSettings(merged);
    return merged;
  }

  const current = loadStore();
  const needFlush = preHydrationDirty || hasHeavyDataInLegacyObject(legacyRaw);
  const revision = persistRevision;
  idbHydrated = true;
  preHydrationDirty = false;
  if (needFlush) {
    const res = await saveHeavyStoreToIdb(current);
    reportIdbWriteResult(res);
    if (res?.ok && revision === persistRevision && hasHeavyDataInLegacyObject(legacyRaw) && extension_settings && typeof extension_settings === 'object') {
      publishLightSettings(current);
    }
  }
  return current;
}

export function persistStore(store) {
  const clean = sanitizeStore(store);
  clean.settings.skin = sanitizeSkinSettings(clean.settings.skin);
  if (store && typeof store === 'object') {
    store.version = clean.version;
    store.activeSnapshotId = clean.activeSnapshotId;
    store.settings = clean.settings;
    store.snapshots = clean.snapshots;
    store.migrationBackup = clean.migrationBackup;
    store.personaVersions = clean.personaVersions;
    store.personaTags = clean.personaTags;
    store.personaMeta = clean.personaMeta;
    store.personaTrash = clean.personaTrash;
    store.charTags = clean.charTags;
    store.charMeta = clean.charMeta;
    store.charVersions = clean.charVersions;
    store.activeCharVersions = clean.activeCharVersions;
    store.timelines = clean.timelines;
    store.historyStack = clean.historyStack;
    store.worldbookSchemes = clean.worldbookSchemes;
    store.worldbookCombos = clean.worldbookCombos;
    store.presetSchemes = clean.presetSchemes;
    store.avatarWardrobe = clean.avatarWardrobe;
    store.bindings = clean.bindings;
    inMemoryStore = store;
  } else {
    inMemoryStore = clean;
  }
  // Keep legacy CSS until its first successful atomic IDB write.
  const legacyCss = hasLegacyCssBodies(extension_settings?.[EXT_KEY]);
  const revision = ++persistRevision;
  if (!legacyCss) publishLightSettings(inMemoryStore);
  if (!idbHydrated) {
    preHydrationDirty = true;
  } else {
    void saveHeavyStoreToIdb(inMemoryStore).then(res => {
      reportIdbWriteResult(res);
      if (res?.ok && legacyCss && revision === persistRevision) publishLightSettings(inMemoryStore);
    });
  }
  return inMemoryStore;
}

export function isNativeCharBarEnabled() {
  const raw = extension_settings?.[EXT_KEY];
  if (raw?.settings && typeof raw.settings.showNativeCharBar === 'boolean') {
    return raw.settings.showNativeCharBar;
  }
  return true;
}

export function isNativeUserTagBarEnabled() {
  const raw = extension_settings?.[EXT_KEY];
  if (raw?.settings && typeof raw.settings.showNativeUserTagBar === 'boolean') {
    return raw.settings.showNativeUserTagBar;
  }
  return true;
}

export function isNativePersonaBarEnabled() {
  const raw = extension_settings?.[EXT_KEY];
  if (raw?.settings && typeof raw.settings.showNativePersonaBar === 'boolean') {
    return raw.settings.showNativePersonaBar;
  }
  return true;
}

// =========================
// Current Character / Chat / Worldbook Maps
// =========================

export function readCurrentCharInfo() {
  const ctx = typeof getContext === 'function' ? (getContext() || null) : null;
  if (ctx?.groupId) {
    return { id: '', name: '', avatar: '', raw: null };
  }
  if (!readCurrentChatId()) {
    return { id: '', name: '', avatar: '', raw: null };
  }
  const rawId = ctx?.characterId !== undefined ? ctx.characterId : this_chid;
  if (rawId === undefined || rawId === null || rawId === '') {
    return { id: '', name: '', avatar: '', raw: null };
  }
  const idx = Number(rawId);
  if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(characters) || idx >= characters.length) {
    return { id: '', name: '', avatar: '', raw: null };
  }
  const ch = characters[idx];
  if (!ch || !ch.name || ch.name === 'SillyTavern System') {
    return { id: '', name: '', avatar: '', raw: null };
  }
  return {
    id: String(ch.avatar || ch.name),
    name: String(ch.name),
    avatar: String(ch.avatar || ''),
    raw: ch,
  };
}

export function readCurrentChatId() {
  try {
    const cid = typeof getCurrentChatId === 'function' ? getCurrentChatId() : getContext()?.chatId;
    return cid && String(cid).trim() ? String(cid).trim() : '';
  } catch (_) {
    return '';
  }
}

export function getCurrentGreetingIndex() {
  if (getContext()?.groupId || Tavern.isChatLoading) return null;
  return readGreetingIndex(readCurrentCharInfo().raw, Tavern.chat?.[0]);
}

export function getCurrentCharacterGreetingCount() {
  const ch = characters?.[this_chid];
  if (!ch) return 0;
  const alts = ch?.data?.alternate_greetings;
  const altCount = Array.isArray(alts) ? alts.filter(g => String(g || '').trim().length > 0).length : 0;
  return 1 + altCount;
}

export function canStartGreetingChat(snap) {
  const current = readCurrentCharInfo();
  return !!(snap.scope?.greeting && current.id && current.id === snap.charId && hasGreetingIndex(current.raw, snap.greeting)
    && !getContext()?.groupId && typeof Tavern.doNewChat === 'function'
    && typeof Tavern.swipe === 'function' && typeof Tavern.syncSwipeToMes === 'function');
}

async function restoreSnapshotGreeting(snap, statusOut = null) {
  const current = readCurrentCharInfo();
  if (!current.id || current.id !== snap.charId) {
    if (statusOut) statusOut.reason = '当前角色与方案不一致，已跳过开场白切换';
    return false;
  }
  if (getContext()?.groupId) {
    if (statusOut) statusOut.reason = '群聊中不支持切换开场白';
    return false;
  }
  if (Tavern.is_send_press || Tavern.isChatLoading || chat_metadata?.tainted) {
    if (statusOut) statusOut.reason = '当前对话正在忙或状态异常，已跳过开场白切换';
    return false;
  }
  const message = Tavern.chat?.[0];
  const swipe = getGreetingSwipe(current.raw, Tavern.chat, snap.greeting);
  if (swipe === null) {
    if (statusOut) {
      statusOut.reason = (Array.isArray(Tavern.chat) && Tavern.chat.length > 1)
        ? '当前对话已有后续消息，未切换开场白'
        : '目标开场白不存在或不可切换';
    }
    return false;
  }
  const activeSwipe = message.swipe_id ?? 0;
  if (swipe === activeSwipe) return true;
  if (typeof Tavern.swipe !== 'function' || typeof Tavern.syncSwipeToMes !== 'function') {
    if (statusOut) statusOut.reason = '酒馆开场白切换接口不可用';
    return false;
  }
  // Upstream swipe selects a pre-existing greeting and handles macros, rendering and chat persistence.
  await Tavern.swipe(null, swipe > activeSwipe ? 'right' : 'left', { message, forceMesId: 0, forceSwipeId: swipe });
  return message.swipe_id === swipe;
}

export async function startSnapshotGreetingChat(snap) {
  if (!canStartGreetingChat(snap) || Tavern.is_send_press || Tavern.isChatLoading || isApplyingSnapshot) return false;
  const previousChatId = readCurrentChatId();
  await Tavern.doNewChat();
  if (!readCurrentChatId() || readCurrentChatId() === previousChatId) return false;
  return restoreSnapshotGreeting(snap);
}

export function getCharaFileNameSafe(ch) {
  if (!ch || !ch.avatar) return '';
  return String(ch.avatar).replace(/\.[^/.]+$/, '');
}

export function buildLiveCharBookMap() {
  const map = {};
  const add = (bk, cn) => {
    const b = String(bk || '').trim();
    const c = String(cn || '').trim();
    if (!b || !c) return;
    if (!map[b]) map[b] = [];
    if (!map[b].includes(c)) map[b].push(c);
  };
  const avatarToName = new Map();
  if (Array.isArray(characters)) {
    characters.forEach(ch => {
      if (!ch || !ch.name || ch.name === 'SillyTavern System') return;
      const cName = String(ch.name).trim();
      const fileKey = getCharaFileNameSafe(ch);
      if (fileKey) avatarToName.set(fileKey, cName);
      const primary = ch?.data?.extensions?.world;
      if (primary) add(primary, cName);
    });
  }
  try {
    const charLore = getWorldInfoSettings()?.world_info?.charLore;
    if (Array.isArray(charLore)) {
      charLore.forEach(entry => {
        if (!entry || !entry.name) return;
        const cName = avatarToName.get(String(entry.name)) || '';
        if (!cName) return;
        if (Array.isArray(entry.extraBooks)) {
          entry.extraBooks.forEach(bk => add(bk, cName));
        }
      });
    }
  } catch (_) {}
  return map;
}

export function buildCombinedCharNameMap(orgSettings) {
  const charNameMap = new Map();
  const add = (bk, cn) => {
    const b = String(bk || '').trim();
    const c = String(cn || '').trim();
    if (!b || !c) return;
    if (!charNameMap.has(b)) charNameMap.set(b, []);
    const arr = charNameMap.get(b);
    if (!arr.includes(c)) arr.push(c);
  };
  const cached = orgSettings?.cachedCharBindings;
  if (cached && typeof cached === 'object') {
    Object.values(cached).forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const cn = String(entry.name || '').trim();
      if (entry.primary) add(entry.primary, cn);
      if (entry.embedded) add(entry.embedded, cn);
      if (Array.isArray(entry.extra)) entry.extra.forEach(x => x && add(x, cn));
    });
  }
  const live = buildLiveCharBookMap();
  Object.keys(live).forEach(bk => {
    live[bk].forEach(cn => add(bk, cn));
  });
  return charNameMap;
}

// =========================
// Native SillyTavern Host Adapter
// =========================

const SOURCE_MODEL_FIELD_MAP = Object.freeze({
  claude: 'claude_model',
  openai: 'openai_model',
  makersuite: 'google_model',
  vertexai: 'vertexai_model',
  openrouter: 'openrouter_model',
  mistralai: 'mistralai_model',
  custom: 'custom_model',
  cohere: 'cohere_model',
  groq: 'groq_model',
  siliconflow: 'siliconflow_model',
  minimax: 'minimax_model',
  deepseek: 'deepseek_model',
  xai: 'xai_model',
  moonshot: 'moonshot_model',
  fireworks: 'fireworks_model',
  zai: 'zai_model',
});

export function getPersonaDescriptionPositions() {
  const modPos = PowerUserMod?.persona_description_positions;
  if (modPos && typeof modPos === 'object') {
    return { ...PERSONA_DESCRIPTION_POSITIONS, ...modPos };
  }
  return PERSONA_DESCRIPTION_POSITIONS;
}

const fullCharDetailsCache = new Map();

function mergeCharDetails(base, cached) {
  if (!cached) return base;
  if (!base) return cached;
  const altBase = Array.isArray(base.alternateGreetings) ? base.alternateGreetings : [];
  const altCached = Array.isArray(cached.alternateGreetings) ? cached.alternateGreetings : [];
  return {
    ...cached,
    ...base,
    description: base.description || cached.description || '',
    personality: base.personality || cached.personality || '',
    scenario: base.scenario || cached.scenario || '',
    system_prompt: base.system_prompt || cached.system_prompt || '',
    post_history_instructions: base.post_history_instructions || cached.post_history_instructions || '',
    creatorNotes: base.creatorNotes || cached.creatorNotes || '',
    firstMes: base.firstMes || cached.firstMes || '',
    alternateGreetings: altBase.length ? altBase : altCached,
    primaryWorldbook: base.primaryWorldbook || cached.primaryWorldbook || '',
    _loaded: true,
  };
}

export const Host = {
  // --- Personas ---
  listPersonas() {
    const map = power_user?.personas || {};
    const descs = power_user?.persona_descriptions || {};
    const curCharAvatar = readCurrentCharInfo().avatar || '';
    const defaultId = power_user?.default_persona || '';
    const chatPersonaId = chat_metadata?.persona || '';
    return Object.keys(map).map(avatarId => {
      const d = descs[avatarId] || {};
      const connections = Array.isArray(d.connections) ? d.connections.map(c => ({ ...c })) : [];
      return {
        avatar_id: avatarId,
        name: String(map[avatarId] || avatarId),
        description: String(d.description || ''),
        lorebook: String(d.lorebook || ''),
        title: String(d.title || ''),
        position: Number.isFinite(Number(d.position)) ? Number(d.position) : PERSONA_DESCRIPTION_POSITIONS.IN_PROMPT,
        depth: Number.isFinite(Number(d.depth)) ? Number(d.depth) : 2,
        role: Number.isFinite(Number(d.role)) ? Number(d.role) : 0,
        connections,
        isDefault: defaultId === avatarId,
        isBoundToCurrentChar: !!(curCharAvatar && connections.some(c => c?.type === 'character' && String(c.id) === curCharAvatar)),
        isBoundToCurrentChat: chatPersonaId === avatarId,
      };
    });
  },
  getCurrentPersona() {
    const curId = user_avatar || '';
    if (!curId || !power_user?.personas?.[curId]) return null;
    const d = power_user.persona_descriptions?.[curId] || {};
    const curCharAvatar = readCurrentCharInfo().avatar || '';
    const connections = Array.isArray(d.connections) ? d.connections.map(c => ({ ...c })) : [];
    return {
      avatar_id: curId,
      name: String(power_user.personas[curId] || curId),
      description: String(d.description ?? power_user.persona_description ?? ''),
      lorebook: String(d.lorebook ?? power_user.persona_description_lorebook ?? ''),
      title: String(d.title || ''),
      position: Number.isFinite(Number(d.position)) ? Number(d.position) : Number(power_user.persona_description_position ?? PERSONA_DESCRIPTION_POSITIONS.IN_PROMPT),
      depth: Number.isFinite(Number(d.depth)) ? Number(d.depth) : Number(power_user.persona_description_depth ?? 2),
      role: Number.isFinite(Number(d.role)) ? Number(d.role) : Number(power_user.persona_description_role ?? 0),
      connections,
      isDefault: power_user?.default_persona === curId,
      isBoundToCurrentChar: !!(curCharAvatar && connections.some(c => c?.type === 'character' && String(c.id) === curCharAvatar)),
      isBoundToCurrentChat: chat_metadata?.persona === curId,
    };
  },
  async togglePersonaChatLock(avatarId) {
    const targetId = String(avatarId || '').trim();
    if (!targetId || !power_user?.personas?.[targetId]) throw new Error('未找到目标 User');
    if (!readCurrentChatId() || !chat_metadata || typeof chat_metadata !== 'object') {
      throw new Error('请先进入一个聊天再锁定到当前聊天');
    }
    const locked = chat_metadata.persona === targetId;
    if (locked) delete chat_metadata.persona;
    else chat_metadata.persona = targetId;
    await saveMetadata();
    return !locked;
  },
  async savePersonaFull(avatarId, rawPayload = {}) {
    const targetId = String(avatarId || user_avatar || '').trim();
    if (!targetId || !power_user?.personas?.[targetId]) throw new Error('未找到目标 User');
    const payload = normalizePersonaEditorPayload(rawPayload);
    if (!payload.name) throw new Error('人设名称不能为空');
    if (!power_user.persona_descriptions) power_user.persona_descriptions = {};
    const prev = power_user.persona_descriptions[targetId] || {};
    const curCharAvatar = readCurrentCharInfo().avatar || '';
    const hasChat = !!readCurrentChatId();

    const nextConnections = curCharAvatar
      ? updatePersonaConnections(prev.connections, curCharAvatar, payload.bindCurrentChar)
      : (Array.isArray(prev.connections) ? prev.connections.map(c => ({ ...c })) : []);

    power_user.personas[targetId] = payload.name;
    power_user.persona_descriptions[targetId] = {
      ...prev,
      description: payload.description,
      title: payload.title,
      position: payload.position,
      depth: payload.depth,
      role: payload.role,
      lorebook: payload.lorebook,
      connections: nextConnections,
    };

    if (payload.isDefault) {
      power_user.default_persona = targetId;
    } else if (power_user.default_persona === targetId) {
      power_user.default_persona = null;
    }

    let metadataChanged = false;
    if (hasChat && chat_metadata && typeof chat_metadata === 'object') {
      if (payload.bindCurrentChat) {
        if (chat_metadata.persona !== targetId) {
          chat_metadata.persona = targetId;
          metadataChanged = true;
        }
      } else if (chat_metadata.persona === targetId) {
        delete chat_metadata.persona;
        metadataChanged = true;
      }
    }

    if (targetId === user_avatar) {
      power_user.persona_description = payload.description;
      power_user.persona_description_position = payload.position;
      power_user.persona_description_depth = payload.depth;
      power_user.persona_description_role = payload.role;
      power_user.persona_description_lorebook = payload.lorebook;
      try { setUserName(payload.name, { toastPersonaNameChange: false }); } catch (_) {}
      try { setPersonaDescription?.(); } catch (_) {}
      const nameInput = document.getElementById('your_name');
      if (nameInput && nameInput.value !== payload.name) nameInput.value = payload.name;
      const ta = document.getElementById('persona_description');
      if (ta) ta.value = payload.description;
      const posSel = document.getElementById('persona_description_position');
      if (posSel) posSel.value = String(payload.position);
      const depthInput = document.getElementById('persona_depth_value');
      if (depthInput) depthInput.value = String(payload.depth);
      const roleSel = document.getElementById('persona_depth_role');
      if (roleSel) roleSel.value = String(payload.role);
    }

    saveSettingsDebounced();
    if (metadataChanged && typeof saveMetadata === 'function') {
      try { await saveMetadata(); } catch (_) {}
    }
    try { await getUserAvatars(true, targetId); } catch (_) {}
    return payload;
  },
  async replacePersonaAvatar(avatarId, fileOrBlob) {
    const targetId = String(avatarId || '').trim();
    if (!targetId || !power_user?.personas?.[targetId]) throw new Error('未找到目标 User');
    if (!fileOrBlob || !(fileOrBlob.size > 0)) throw new Error('请选择有效的头像图片');
    const mime = fileOrBlob.type || 'image/png';
    const uploadFile = typeof File === 'function'
      ? new File([fileOrBlob], targetId, { type: mime })
      : fileOrBlob;
    const fd = new FormData();
    fd.append('avatar', uploadFile, targetId);
    fd.append('overwrite_name', targetId);
    const headers = { ...(getRequestHeaders() || {}) };
    delete headers['Content-Type'];
    delete headers['content-type'];
    const resp = await fetch('/api/avatars/upload', {
      method: 'POST',
      headers,
      cache: 'no-cache',
      body: fd,
    });
    if (!resp || !resp.ok) {
      throw new Error(`更新头像失败 (${resp?.status || 'network'})`);
    }
    let data = null;
    try { data = await resp.json(); } catch (_) { data = null; }
    const savedId = String(data?.path || targetId).trim() || targetId;
    const ts = Date.now();
    const rawUrl = `/User Avatars/${encodeURIComponent(savedId)}`;
    const bustedUrl = `${rawUrl}?t=${ts}`;
    try { await fetch(rawUrl, { cache: 'reload' }); } catch (_) {}
    try { await getUserAvatars(true, savedId); } catch (_) {}
    if (typeof document !== 'undefined') {
      const encodedId = encodeURIComponent(savedId);
      document.querySelectorAll('#user_avatar_block .avatar-container').forEach(card => {
        const aid = card.dataset?.avatarId || card.getAttribute('data-avatar-id') || '';
        if (aid === savedId) {
          const img = card.querySelector('img');
          if (img) img.src = bustedUrl;
        }
      });
      document.querySelectorAll('#persona_management .avatar img, #avatar_load_preview').forEach(img => {
        const src = String(img.getAttribute('src') || '');
        if (src.includes(savedId) || src.includes(encodedId)) img.src = bustedUrl;
      });
      if (savedId === user_avatar) {
        document.querySelectorAll('#chat .mes[is_user="true"] .avatar img').forEach(img => {
          img.src = bustedUrl;
        });
      }
    }
    try {
      if (event_types?.USER_AVATAR_UPDATED) {
        eventSource.emit?.(event_types.USER_AVATAR_UPDATED);
      }
    } catch (_) {}
    return ts;
  },
  async switchPersona(avatarId) {
    if (!avatarId || !power_user?.personas?.[avatarId]) return false;
    if (user_avatar !== avatarId) {
      await setUserAvatar(avatarId, { toastPersonaNameChange: false, navigateToCurrent: false });
    }
    // Sync native .selected highlight on #user_avatar_block cards (navigateToCurrent: false may skip DOM class update)
    try {
      const block = typeof document !== 'undefined' ? document.getElementById('user_avatar_block') : null;
      if (block) {
        block.querySelectorAll('.avatar-container').forEach(card => {
          const aid = card.getAttribute('data-avatar-id') || card.getAttribute('data-chrono-avatar-id') || '';
          card.classList.toggle('selected', !!aid && aid === avatarId);
        });
      }
    } catch (_) {}
    return true;
  },
  async updatePersonaInPlace(avatarId, description, lorebook) {
    const targetId = avatarId || user_avatar;
    if (!targetId || !power_user?.personas?.[targetId]) throw new Error('未找到目标 User');
    if (!power_user.persona_descriptions) power_user.persona_descriptions = {};
    const prev = power_user.persona_descriptions[targetId] || {};
    const nextDesc = String(description ?? '');
    const nextLore = typeof lorebook === 'string' ? lorebook : String(prev.lorebook || '');
    power_user.persona_descriptions[targetId] = {
      ...prev,
      description: nextDesc,
      lorebook: nextLore,
    };
    if (targetId === user_avatar) {
      power_user.persona_description = nextDesc;
      power_user.persona_description_lorebook = nextLore;
      try { setPersonaDescription?.(); } catch (_) {}
      const ta = document.getElementById('persona_description');
      if (ta) ta.value = nextDesc;
    }
    saveSettingsDebounced();
    try { await getUserAvatars(true, targetId); } catch (_) {}
  },
  async renamePersonaInPlace(avatarId, newName) {
    const targetId = avatarId || user_avatar;
    const clean = String(newName || '').trim().slice(0, 60);
    if (!targetId || !power_user?.personas?.[targetId]) throw new Error('未找到目标 User');
    if (!clean) throw new Error('名字不能为空');
    power_user.personas[targetId] = clean;
    if (targetId === user_avatar) {
      try { setUserName(clean, { toastPersonaNameChange: false }); } catch (_) {}
      const nameInput = document.getElementById('your_name');
      if (nameInput && nameInput.value !== clean) nameInput.value = clean;
    }
    saveSettingsDebounced();
    try { await getUserAvatars(true, targetId); } catch (_) {}
    return clean;
  },
  async deletePersonaById(avatarId) {
    if (!avatarId) return false;
    const resp = await fetch('/api/avatars/delete', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({ avatar: avatarId }),
    });
    if (!resp.ok && resp.status !== 404) {
      throw new Error(`删除旧分身文件失败 (${resp.status})`);
    }
    if (power_user?.personas) delete power_user.personas[avatarId];
    if (power_user?.persona_descriptions) delete power_user.persona_descriptions[avatarId];
    if (power_user?.default_persona === avatarId) power_user.default_persona = null;
    if (chat_metadata && chat_metadata.persona === avatarId) delete chat_metadata.persona;
    saveSettingsDebounced();
    try { await getUserAvatars(true); } catch (_) {}
    return true;
  },
  async fetchPersonaAvatarBlob(avatarId) {
    const aid = String(avatarId || '').trim();
    if (!aid) return null;
    try {
      const resp = await fetch(`/User Avatars/${encodeURIComponent(aid)}`, { cache: 'no-cache' });
      if (!resp || !resp.ok) return null;
      return await resp.blob();
    } catch (_) {
      return null;
    }
  },
  async createNativePersona({ name, description, lorebook, avatarBlob, overwriteName, suggestedAvatarId } = {}) {
    const cleanName = String(name || '').trim().slice(0, 60) || '恢复的 User';
    const fallbackBlob = new Blob([FALLBACK_1PX_PNG_BYTES], { type: 'image/png' });
    const blob = (avatarBlob && typeof avatarBlob.size === 'number' && avatarBlob.size > 0) ? avatarBlob : fallbackBlob;
    const fd = new FormData();
    const uploadFilename = (typeof overwriteName === 'string' && overwriteName.trim())
      ? overwriteName.trim()
      : (String(suggestedAvatarId || '').trim() || 'persona.png');
    fd.append('avatar', blob, uploadFilename);
    if (typeof overwriteName === 'string' && overwriteName.trim()) {
      fd.append('overwrite_name', overwriteName.trim());
    }
    const headers = { ...(getRequestHeaders() || {}) };
    delete headers['Content-Type'];
    delete headers['content-type'];
    const resp = await fetch('/api/avatars/upload', {
      method: 'POST',
      headers,
      body: fd,
    });
    if (!resp || !resp.ok) {
      throw new Error(`创建原生 User 头像失败 (${resp?.status || 'network'})`);
    }
    let data = null;
    try { data = await resp.json(); } catch (_) { data = null; }
    const newId = String(data?.path || uploadFilename).trim();
    if (!newId) throw new Error('未能获取新建原生 User 头像标识');
    if (!power_user.personas) power_user.personas = {};
    if (!power_user.persona_descriptions) power_user.persona_descriptions = {};
    power_user.personas[newId] = cleanName;
    power_user.persona_descriptions[newId] = {
      description: String(description || ''),
      lorebook: typeof lorebook === 'string' ? lorebook : '',
    };
    saveSettingsDebounced();
    try { await getUserAvatars(true, newId); } catch (_) {}
    return newId;
  },
  async listOrphanAvatars() {
    try {
      const avatars = await getUserAvatars(false);
      if (!Array.isArray(avatars)) return [];
      const map = power_user?.personas || {};
      const unnamedFallback = ['[Unnamed', 'Persona]'].join(' ');
      return avatars.filter(id => {
        if (!id || id === user_avatar) return false;
        const name = map[id];
        return !name || !String(name).trim() || String(name).trim() === unnamedFallback;
      });
    } catch (_) {
      return [];
    }
  },
  listAllCharacters() {
    if (!Array.isArray(characters)) return [];
    const seen = new Set();
    const out = [];
    characters.forEach((ch, chid) => {
      if (!ch || !ch.name || ch.name === 'SillyTavern System') return;
      const id = String(ch.avatar || ch.name);
      if (seen.has(id)) return;
      seen.add(id);
      out.push({
        chid,
        id,
        name: String(ch.name),
        avatar: String(ch.avatar || ''),
        primaryWorldbook: String(ch?.data?.extensions?.world || ''),
        fileName: getCharaFileNameSafe(ch),
        dateAdded: Number(ch?.date_added || 0),
        dateLastChat: Number(ch?.date_last_chat || 0),
        createDate: String(ch?.create_date || ch?.data?.create_date || ''),
        chatSize: Number(ch?.chat_size || 0),
        fav: ch?.fav === true || ch?.fav === 'true',
        characterVersion: String(ch?.data?.character_version || ch?.character_version || '').trim().slice(0, 40),
        descSnippet: String(ch?.description || ch?.data?.description || ch?.creator_notes || ch?.data?.creator_notes || '')
          .replace(/\s+/g, ' ').trim().slice(0, 120),
      });
    });
    return out.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  },
  getCharacterDetails(charIdOrAvatar) {
    const target = String(charIdOrAvatar || '').trim();
    if (!target || !Array.isArray(characters)) return null;
    const ch = findCharacterByAvatarOrId(characters, target);
    if (!ch) return fullCharDetailsCache.get(target) || null;
    const d = ch.data && typeof ch.data === 'object' ? ch.data : {};
    const altRaw = Array.isArray(d.alternate_greetings) ? d.alternate_greetings : (Array.isArray(ch.alternate_greetings) ? ch.alternate_greetings : []);
    const base = {
      id: String(ch.avatar || ch.name),
      name: String(ch.name || ''),
      description: String(d.description ?? ch.description ?? ''),
      personality: String(d.personality ?? ch.personality ?? ''),
      scenario: String(d.scenario ?? ch.scenario ?? ''),
      system_prompt: String(d.system_prompt ?? ch.system_prompt ?? ''),
      post_history_instructions: String(d.post_history_instructions ?? ch.post_history_instructions ?? ''),
      creatorNotes: String(d.creator_notes ?? ch.creatorcomment ?? ''),
      firstMes: String(d.first_mes ?? ch.first_mes ?? ''),
      alternateGreetings: altRaw.map(g => String(g || '')),
      primaryWorldbook: String(d?.extensions?.world || ''),
      additionalWorldbooks: Host.getCharWorldbooksById(target).additional,
      _loaded: fullCharDetailsCache.has(target),
    };
    return mergeCharDetails(base, fullCharDetailsCache.get(target));
  },
  async fetchFullCharacterDetails(charIdOrAvatar) {
    const target = String(charIdOrAvatar || '').trim();
    if (!target) return null;
    if (fullCharDetailsCache.has(target)) {
      return mergeCharDetails(Host.getCharacterDetails(target), fullCharDetailsCache.get(target));
    }
    const ch = Array.isArray(characters)
      ? findCharacterByAvatarOrId(characters, target)
      : null;
    const fallbackBase = Host.getCharacterDetails(target) || { id: target, name: '', description: '', personality: '', scenario: '', system_prompt: '', post_history_instructions: '', creatorNotes: '', firstMes: '', alternateGreetings: [], primaryWorldbook: '', additionalWorldbooks: [] };
    if (!ch?.avatar) {
      const done = { ...fallbackBase, _loaded: true };
      fullCharDetailsCache.set(target, done);
      return done;
    }
    try {
      const resp = await fetch('/api/characters/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ avatar_url: ch.avatar }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const raw = await safeReadJson(resp);
      if (!raw) throw new Error('无效的角色数据响应');
      const d = raw?.data && typeof raw.data === 'object' ? raw.data : {};
      const cd = ch.data && typeof ch.data === 'object' ? ch.data : {};
      const altRaw = Array.isArray(d.alternate_greetings)
        ? d.alternate_greetings
        : (Array.isArray(raw?.alternate_greetings) ? raw.alternate_greetings : (Array.isArray(cd.alternate_greetings) ? cd.alternate_greetings : []));
      const full = {
        id: String(ch.avatar || ch.name),
        name: String(raw?.name ?? ch.name ?? ''),
        description: String(d.description ?? raw?.description ?? cd.description ?? ch.description ?? ''),
        personality: String(d.personality ?? raw?.personality ?? cd.personality ?? ch.personality ?? ''),
        scenario: String(d.scenario ?? raw?.scenario ?? cd.scenario ?? ch.scenario ?? ''),
        system_prompt: String(d.system_prompt ?? raw?.system_prompt ?? cd.system_prompt ?? ch.system_prompt ?? ''),
        post_history_instructions: String(d.post_history_instructions ?? raw?.post_history_instructions ?? cd.post_history_instructions ?? ch.post_history_instructions ?? ''),
        creatorNotes: String(d.creator_notes ?? raw?.creatorcomment ?? cd.creator_notes ?? ch.creatorcomment ?? ''),
        firstMes: String(d.first_mes ?? raw?.first_mes ?? cd.first_mes ?? ch.first_mes ?? ''),
        alternateGreetings: altRaw.map(g => String(g || '')),
        primaryWorldbook: String(d?.extensions?.world ?? cd?.extensions?.world ?? ''),
        additionalWorldbooks: cleanCharacterWorldbooks(Host.getCharWorldbooksById(target).additional, String(d?.extensions?.world ?? cd?.extensions?.world ?? '')),
        _loaded: true,
      };
      fullCharDetailsCache.set(target, full);
      return full;
    } catch (_) {
      const done = { ...fallbackBase, _loaded: true };
      fullCharDetailsCache.set(target, done);
      return done;
    }
  },
  async fetchRawCharacterCard(charIdOrAvatar) {
    const target = String(charIdOrAvatar || '').trim();
    if (!target) return null;
    const ch = Array.isArray(characters)
      ? findCharacterByAvatarOrId(characters, target)
      : null;
    const baseCd = ch?.data && typeof ch.data === 'object' ? ch.data : {};
    const buildFromRaw = raw => {
      const d = raw?.data && typeof raw.data === 'object' ? raw.data : baseCd;
      const ext = d?.extensions && typeof d.extensions === 'object' ? d.extensions : (baseCd?.extensions || {});
      const altRaw = Array.isArray(d.alternate_greetings)
        ? d.alternate_greetings
        : (Array.isArray(raw?.alternate_greetings) ? raw.alternate_greetings : (Array.isArray(baseCd.alternate_greetings) ? baseCd.alternate_greetings : []));
      const regexRaw = Array.isArray(ext?.regex_scripts)
        ? ext.regex_scripts
        : (Array.isArray(raw?.extensions?.regex_scripts) ? raw.extensions.regex_scripts : []);
      const scriptsRaw = Array.isArray(ext?.tavern_helper?.scripts)
        ? ext.tavern_helper.scripts
        : (Array.isArray(ext?.scripts) ? ext.scripts : []);
      return {
        id: String(ch?.avatar || ch?.name || target),
        name: String(raw?.name ?? ch?.name ?? target),
        description: String(d.description ?? raw?.description ?? ch?.description ?? ''),
        personality: String(d.personality ?? raw?.personality ?? ch?.personality ?? ''),
        scenario: String(d.scenario ?? raw?.scenario ?? ch?.scenario ?? ''),
        mes_example: String(d.mes_example ?? raw?.mes_example ?? ch?.mes_example ?? ''),
        system_prompt: String(d.system_prompt ?? raw?.system_prompt ?? ch?.system_prompt ?? ''),
        post_history_instructions: String(d.post_history_instructions ?? raw?.post_history_instructions ?? ch?.post_history_instructions ?? ''),
        creator_notes: String(d.creator_notes ?? raw?.creatorcomment ?? ch?.creatorcomment ?? ''),
        character_version: String(d.character_version ?? raw?.character_version ?? ch?.character_version ?? ''),
        first_mes: String(d.first_mes ?? raw?.first_mes ?? ch?.first_mes ?? ''),
        alternate_greetings: altRaw.map(g => String(g ?? '')),
        primaryWorldbook: String(ext?.world ?? ''),
        character_book: d.character_book || raw?.character_book || baseCd.character_book || null,
        regex_scripts: regexRaw,
        helper_scripts: scriptsRaw,
      };
    };
    if (!ch?.avatar) return ch ? buildFromRaw(ch) : null;
    try {
      const resp = await fetch('/api/characters/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ avatar_url: ch.avatar }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const raw = await safeReadJson(resp);
      return buildFromRaw(raw || ch);
    } catch (_) {
      return buildFromRaw(ch);
    }
  },
  async updateCharacterTextFieldsInPlace(charIdOrAvatar, rawFields = {}) {
    const target = String(charIdOrAvatar || '').trim();
    if (!target || !Array.isArray(characters)) throw new Error('未找到目标角色卡');
    const card = findCharacterByAvatarOrId(characters, target);
    const chid = card ? characters.indexOf(card) : -1;
    if (chid < 0) throw new Error('未找到目标角色卡');
    const ch = characters[chid];
    const fields = pickCharVersionFields(rawFields);
    if (!ch.data || typeof ch.data !== 'object') ch.data = {};
    const prevSnapshot = {
      description: ch.description,
      personality: ch.personality,
      scenario: ch.scenario,
      dataDescription: ch.data.description,
      dataPersonality: ch.data.personality,
      dataScenario: ch.data.scenario,
      dataSystemPrompt: ch.data.system_prompt,
      dataPostHistory: ch.data.post_history_instructions,
    };
    const rollbackMemory = () => {
      ch.description = prevSnapshot.description;
      ch.personality = prevSnapshot.personality;
      ch.scenario = prevSnapshot.scenario;
      ch.data.description = prevSnapshot.dataDescription;
      ch.data.personality = prevSnapshot.dataPersonality;
      ch.data.scenario = prevSnapshot.dataScenario;
      ch.data.system_prompt = prevSnapshot.dataSystemPrompt;
      ch.data.post_history_instructions = prevSnapshot.dataPostHistory;
    };
    // Strictly update ONLY the 5 text fields; NEVER touch greetings, worldbooks, or regexes.
    ch.description = fields.description;
    ch.personality = fields.personality;
    ch.scenario = fields.scenario;
    ch.data.description = fields.description;
    ch.data.personality = fields.personality;
    ch.data.scenario = fields.scenario;
    ch.data.system_prompt = fields.system_prompt;
    ch.data.post_history_instructions = fields.post_history_instructions;

    let resp;
    try {
      resp = await fetch('/api/characters/merge-attributes', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          avatar: ch.avatar,
          description: fields.description,
          personality: fields.personality,
          scenario: fields.scenario,
          data: {
            description: fields.description,
            personality: fields.personality,
            scenario: fields.scenario,
            system_prompt: fields.system_prompt,
            post_history_instructions: fields.post_history_instructions,
          },
        }),
      });
    } catch (err) {
      rollbackMemory();
      throw err;
    }
    if (!resp.ok) {
      rollbackMemory();
      throw new Error(`保存角色文本字段失败 (${resp.status})`);
    }

    if (chid === this_chid && typeof document !== 'undefined') {
      const domMap = [
        ['description_textarea', fields.description],
        ['personality_textarea', fields.personality],
        ['scenario_pole', fields.scenario],
        ['system_prompt_textarea', fields.system_prompt],
        ['post_history_instructions_textarea', fields.post_history_instructions],
      ];
      for (const [id, val] of domMap) {
        const el = document.getElementById(id);
        if (el) el.value = val;
      }
    }
    return true;
  },
  isTavernHelperAvailable() {
    return detectTavernHelperRuntime(
      typeof window !== 'undefined' ? window : null,
      getContext()?.extensionSettings || extension_settings,
    );
  },
  listTavernHelperScripts() {
    const ext = getContext()?.extensionSettings || extension_settings;
    const curChar = this_chid >= 0 && Array.isArray(characters) ? characters[this_chid] : null;
    const presetName = Host.getLoadedPresetName();
    let presetRaw = null;
    if (presetName) {
      try {
        const pm = getPresetManager('openai');
        presetRaw = pm?.getCompletionPresetByName?.(presetName) || null;
      } catch (_) {}
    }
    const extracted = extractHelperScriptsFromSettings(ext, curChar, presetRaw);
    if (typeof window !== 'undefined' && window.TavernHelper) {
      try {
        const th = window.TavernHelper, rtGlobal = [];
        for (const src of [th.getScriptTrees?.({ type: 'global' }), th.getScriptTrees?.(), th.getScripts?.({ type: 'global' }), th.getScripts?.()]) if (Array.isArray(src) && src.length) flattenScriptNodes(src, rtGlobal);
        if (rtGlobal.length) extracted.global = mergeHelperScriptLists(extracted.global, rtGlobal);
      } catch (_) {}
      const runtimeLocal = collectRuntimeLocalHelperScripts(window.TavernHelper);
      if (runtimeLocal.length) extracted.local = mergeHelperScriptLists(extracted.local, runtimeLocal);
    }
    return extracted;
  },
  async applyTavernHelperScripts(savedStates) {
    if (!savedStates || !Host.isTavernHelperAvailable()) return { changed: 0, skipped: 0 };
    const ext = getContext()?.extensionSettings || extension_settings;
    let changed = 0;
    let skipped = 0;
    if (savedStates.global && typeof savedStates.global === 'object') {
      for (const th of [ext?.tavern_helper, ext?.['JS-Slash-Runner']]) {
        if (!th || typeof th !== 'object') continue;
        changed += applyHelperScriptStatesToList(th.script?.scripts, savedStates.global);
        changed += applyHelperScriptStatesToList(th.scripts, savedStates.global);
      }
    }
    const curChar = this_chid >= 0 && Array.isArray(characters) ? characters[this_chid] : null;
    const charTh = curChar?.data?.extensions?.tavern_helper || curChar?.extensions?.tavern_helper;
    if (charTh && savedStates.local && typeof savedStates.local === 'object') {
      changed += applyHelperScriptStatesToList(charTh.scripts || charTh.script?.scripts, savedStates.local);
    }
    if (changed > 0) {
      try { saveSettingsDebounced?.(); } catch (_) {}
      try { window?.TavernHelper?.reloadScripts?.(); } catch (_) {}
      try { eventSource.emit?.('tavern_helper_scripts_updated'); } catch (_) {}
    }
    return { changed, skipped };
  },
  async countTokens(text) {
    const s = String(text || '');
    if (!s) return 0;
    const ctx = getContext();
    if (typeof ctx?.getTokenCountAsync === 'function') {
      const n = await ctx.getTokenCountAsync(s);
      if (Number.isFinite(n) && n >= 0) return Math.round(n);
    }
    return null;
  },
  getActiveChatHistoryText() {
    const chat = getContext()?.chat;
    if (!Array.isArray(chat) || !chat.length) return '';
    const parts = [];
    for (const msg of chat) {
      if (!msg || msg.is_system) continue;
      const text = String(msg.mes || '').trim();
      if (text) parts.push(text);
    }
    return parts.join('\n');
  },
  getAuthorsNoteText() {
    const note = chat_metadata?.note_prompt;
    return typeof note === 'string' ? note.trim() : '';
  },
  async selectCharacterById(charIdOrAvatar) {
    const target = String(charIdOrAvatar || '').trim();
    if (!target || !Array.isArray(characters)) return false;
    const card = findCharacterByAvatarOrId(characters, target);
    const chid = card ? characters.indexOf(card) : -1;
    if (chid < 0) throw new Error('未找到目标角色卡');
    if (this_chid === chid) return true;
    const ctx = getContext();
    if (typeof ctx?.selectCharacterById !== 'function') {
      throw new Error('当前酒馆版本不支持直接切换角色');
    }
    const settled = new Promise(resolve => {
      const timer = window.setTimeout(resolve, 1600);
      eventSource.once(event_types.CHAT_CHANGED, () => {
        window.clearTimeout(timer);
        resolve();
      });
    });
    await ctx.selectCharacterById(chid);
    await settled;
    return true;
  },
  async listCharacterChats(avatarUrl) {
    if (!avatarUrl) return [];
    const resp = await fetch('/api/characters/chats', {
      method: 'POST',
      headers: getRequestHeaders(),
      body: JSON.stringify({ avatar_url: avatarUrl }),
    });
    if (!resp.ok) throw new Error(`扫描聊天记录失败 (${resp.status})`);
    const raw = await safeReadJson(resp);
    if (!raw || raw.error === true) return [];
    const arr = Array.isArray(raw) ? raw : Object.values(raw);
    return arr
      .filter(item => item && item.file_name)
      .map(item => {
        const fileName = String(item.file_name);
        const chatId = cleanChatDisplayName(fileName);
        return {
          chatId,
          fileName,
          lastMes: String(item.last_mes || ''),
          preview: cleanChatSnippetText(item.mes || '', 120),
          count: Number(item.chat_items || 0),
        };
      })
      .sort((a, b) => b.fileName.localeCompare(a.fileName, 'zh-CN'));
  },
  async fetchChatPreview(avatarUrl, chatId, charName = '', fileName = '') {
    const rawFile = String(fileName || '').trim();
    const cleanFile = cleanChatDisplayName(rawFile || chatId);
    if (!avatarUrl || !cleanFile) return { totalMessages: 0, opening: null, recent: [] };
    const fetchOnce = async name => {
      const resp = await fetch('/api/chats/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        cache: 'no-cache',
        body: JSON.stringify({
          ch_name: String(charName || ''),
          file_name: name,
          avatar_url: String(avatarUrl),
        }),
      });
      if (!resp.ok) throw new Error(`读取聊天内容失败 (${resp.status})`);
      const text = await resp.text();
      return parseChatMessagesPayload(text);
    };
    let list = await fetchOnce(cleanFile);
    if (!list.length && rawFile && rawFile !== cleanFile) {
      try {
        const retryList = await fetchOnce(rawFile);
        if (retryList.length) list = retryList;
      } catch (_) {}
    }
    if (!list.length) return { totalMessages: 0, opening: null, recent: [] };
    const curPersonaName = Host.getCurrentPersona()?.name || 'User';
    return extractChatPreviewData(list, { charName: charName || '角色', userName: curPersonaName });
  },

  // --- Worldbooks ---
  listWorldbooks() {
    return filterVisibleWorldbooks(world_names);
  },
  getGlobalWorldbooks() {
    try {
      const $ = window.jQuery;
      if ($) {
        const raw = $('#world_info').val();
        const indices = Array.isArray(raw) ? raw : (raw == null ? [] : [raw]);
        return filterVisibleWorldbooks(indices.map(Number).map(i => world_names[i]));
      }
    } catch (_) {}
    return [];
  },
  async setGlobalWorldbooks(names) {
    const $ = window.jQuery;
    if (!$ || !Array.isArray(world_names) || !Array.isArray(names)) throw new Error('世界书列表不可用');
    const indices = new Map(world_names.map((name, index) => [name, String(index)]));
    $('#world_info').val(names.filter(n => indices.has(n)).map(n => indices.get(n)));
    await onWorldInfoChange('__notSlashCommand__');
  },
  getCharWorldbooks() {
    return Host.getCharWorldbooksById(readCurrentCharInfo().id);
  },
  getCharWorldbooksById(charId) {
    const card = findCharacterByAvatarOrId(characters, String(charId || ''));
    if (!card) return { primary: null, additional: [] };
    const cached = fullCharDetailsCache.get(String(charId || '')) || fullCharDetailsCache.get(String(card.avatar || card.name));
    const source = card.data?.extensions?.world === undefined && cached
      ? { ...card, data: { ...card.data, extensions: { ...card.data?.extensions, world: cached.primaryWorldbook || '' } } }
      : card;
    const r = readCharacterWorldbooks(source, getWorldInfoSettings()?.world_info?.charLore); const hide = b => !b || /^__.+__$/.test(String(b).trim()) || String(b).trim().toLowerCase() === 'wbo_favorites_store'; return { primary: hide(r.primary) ? null : r.primary, additional: (r.additional || []).filter(b => !hide(b)) };
  },
  async setCharPrimaryWorldbookById(charId, bookName) {
    const target = String(charId || '').trim();
    const card = findCharacterByAvatarOrId(characters, target);
    if (!card?.avatar) throw new Error('未找到目标角色卡');
    const primary = String(bookName || '').trim();
    if (card === characters[this_chid]) {
      if (!await Host.setCharPrimaryWorldbook(primary || null)) throw new Error('设置角色主世界书失败');
    } else {
      const resp = await fetch('/api/characters/merge-attributes', {
        method: 'POST', headers: getRequestHeaders(),
        body: JSON.stringify({ avatar: card.avatar, data: { extensions: { world: primary } } }),
      });
      if (!resp.ok) throw new Error(`设置角色主世界书失败 (${resp.status})`);
    }
    card.data ||= {};
    card.data.extensions ||= {};
    card.data.extensions.world = primary;
    for (const key of new Set([target, String(card.avatar || card.name)])) {
      const cached = fullCharDetailsCache.get(key);
      if (cached) fullCharDetailsCache.set(key, { ...cached, primaryWorldbook: primary,
        additionalWorldbooks: Host.getCharWorldbooksById(target).additional });
    }
    return true;
  },
  async setCharAdditionalWorldbooksById(charId, books) {
    const target = String(charId || '').trim();
    const card = findCharacterByAvatarOrId(characters, target);
    const fileName = getCharaFileNameSafe(card);
    if (!fileName) throw new Error('未找到目标角色卡');
    const cleanBooks = cleanCharacterWorldbooks(books, Host.getCharWorldbooksById(target).primary);
    if (typeof charSetAuxWorlds === 'function') {
      await charSetAuxWorlds(fileName, cleanBooks);
    } else {
      const settings = getWorldInfoSettings();
      if (!settings?.world_info) throw new Error('无法读取世界书设置');
      const lore = Array.isArray(settings.world_info.charLore) ? settings.world_info.charLore : [];
      settings.world_info.charLore = [
        ...lore.filter(item => item?.name !== fileName),
        { ...(lore.find(item => item?.name === fileName) || {}), name: fileName, extraBooks: cleanBooks },
      ];
      saveSettingsDebounced();
    }
    for (const key of new Set([target, String(card.avatar || card.name)])) {
      const cached = fullCharDetailsCache.get(key);
      if (cached) fullCharDetailsCache.set(key, { ...cached, additionalWorldbooks: cleanBooks });
    }
    return true;
  },
  getChatWorldbook() {
    const w = chat_metadata?.world_info ? String(chat_metadata.world_info) : null; return (w && !isInternalWorldbookName(w)) ? w : null;
  },
  async setCharPrimaryWorldbook(name) {
    if (typeof charUpdatePrimaryWorld !== 'function') return false;
    try {
      await charUpdatePrimaryWorld(name || null);
      return true;
    } catch (err) {
      console.warn('[Snapshot] 设置角色主世界书失败', err);
      return false;
    }
  },
  async setCharAdditionalWorldbooks(books) {
    if (typeof charSetAuxWorlds !== 'function') return false;
    const ch = readCurrentCharInfo();
    const fileName = ch.raw ? getCharaFileNameSafe(ch.raw) : '';
    if (!fileName) return false;
    try {
      await charSetAuxWorlds(fileName, Array.isArray(books) ? books.filter(Boolean) : []);
      return true;
    } catch (err) {
      console.warn('[Snapshot] 设置角色附加世界书失败', err);
      return false;
    }
  },
  async setChatWorldbook(name) {
    if (!chat_metadata) return false;
    try {
      if (name) chat_metadata.world_info = String(name);
      else delete chat_metadata.world_info;
      if (typeof saveMetadata === 'function') await saveMetadata();
      return true;
    } catch (err) {
      console.warn('[Snapshot] 设置聊天世界书失败', err);
      return false;
    }
  },
  async fetchWorldInfoUncached(bookName) {
    if (!bookName || !Array.isArray(world_names) || !world_names.includes(bookName)) return null;
    try {
      const resp = await fetch('/api/worldinfo/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ name: bookName }),
        cache: 'no-cache',
      });
      if (!resp.ok) return null;
      return await safeReadJson(resp);
    } catch (_) {
      return null;
    }
  },
  async fetchWorldbookEntriesResult(bookName) {
    if (!bookName) return { ok: false, entries: [] };
    const data = await this.fetchWorldInfoUncached(bookName);
    if (!data || !data.entries || typeof data.entries !== 'object') {
      return { ok: false, entries: [] };
    }
    const entries = Object.values(data.entries).map(e => ({
      uid: e.uid,
      name: String(e.comment || (Array.isArray(e.key) ? e.key.filter(Boolean).join(', ') : '') || `条目 #${e.uid}`),
      enabled: typeof e.enabled === 'boolean' ? e.enabled : !e.disable,
      content: String(e.content || ''),
      strategyType: e.vectorized ? 'vectorized' : (e.constant ? 'constant' : 'selective'),
      constant: e.constant === true,
      order: Number(e.order ?? 100),
      displayIndex: e.displayIndex != null && e.displayIndex !== '' && Number.isFinite(Number(e.displayIndex))
        ? Number(e.displayIndex)
        : Number(e.uid ?? 0),
      keys: Array.isArray(e.key) ? e.key.map(String) : [],
      position: Number(e.position ?? 1),
      depth: Number(e.depth ?? 4),
    })).sort((a, b) => a.displayIndex - b.displayIndex || Number(a.uid) - Number(b.uid));
    return { ok: true, entries };
  },
  async getWorldbookEntries(bookName) {
    const res = await this.fetchWorldbookEntriesResult(bookName);
    return res.entries;
  },
  async getWorldbookToggleStates(bookName) {
    const data = await this.fetchWorldInfoUncached(bookName);
    if (!data || !data.entries) return null;
    const map = {};
    Object.values(data.entries).forEach(e => {
      if (e && e.uid !== undefined) map[String(e.uid)] = !e.disable;
    });
    return map;
  },
  async toggleWorldbookEntry(bookName, uidNum, enabled) {
    const data = await loadWorldInfo(bookName);
    if (!data?.entries) throw new Error('世界书读取失败');
    const key = String(uidNum);
    const entry = data.entries[key] || Object.values(data.entries).find(e => String(e.uid) === key);
    if (!entry) throw new Error('条目不存在');
    entry.disable = !enabled;
    await saveWorldInfo(bookName, data, true);
  },
  async batchToggleWorldbookEntries(bookName, uidMap, { fresh = false, strategies = {} } = {}) {
    const count = new Set([...Object.keys(uidMap || {}), ...Object.keys(strategies)]).size;
    if (!Array.isArray(world_names) || !world_names.includes(bookName)) return { changed: 0, skipped: count };
    const data = fresh ? await this.fetchWorldInfoUncached(bookName) : await loadWorldInfo(bookName);
    if (!data?.entries) return { changed: 0, skipped: count };
    const result = applyEntryState(data.entries, uidMap || {}, strategies);
    if (result.changed > 0) await saveWorldInfo(bookName, data, true);
    // Missing disabled entries are already off; count only missing enabled/strategy-only requests.
    return { changed: result.changed, skipped: result.skipped > 0
      ? countMissingEnabledEntryStates(data.entries, uidMap || {}, strategies) : 0 };
  },
  async updateWorldbookEntry(bookName, uidNum, name, content, strategyType, metadata = {}) {
    const data = await loadWorldInfo(bookName);
    if (!data?.entries) throw new Error('世界书读取失败');
    const key = String(uidNum);
    const entry = data.entries[key] || Object.values(data.entries).find(e => String(e.uid) === key);
    if (!entry) throw new Error('条目不存在');
    entry.comment = name;
    entry.content = content;
    if (strategyType === 'constant') { entry.constant = true; entry.vectorized = false; }
    else if (strategyType === 'selective') { entry.constant = false; entry.vectorized = false; }
    else if (strategyType === 'vectorized') { entry.constant = false; entry.vectorized = true; }
    if (Array.isArray(metadata.keys)) entry.key = metadata.keys;
    if (Number.isInteger(metadata.position) && metadata.position >= 0) entry.position = metadata.position;
    if (Number.isInteger(metadata.depth) && metadata.depth >= 0) entry.depth = metadata.depth;
    await saveWorldInfo(bookName, data, true);
  },
  async createWorldbookEntry(bookName, { name, content, strategyType, keys, position, depth, order } = {}) {
    const data = await loadWorldInfo(bookName);
    if (!data) throw new Error('世界书读取失败');
    if (!data.entries) data.entries = {};
    const nextUid = Object.values(data.entries).reduce((m, e) => Math.max(m, Number(e.uid) || 0), -1) + 1;
    data.entries[String(nextUid)] = {
      uid: nextUid, key: Array.isArray(keys) ? [...keys] : [], keysecondary: [], comment: name || '新条目', content: content || '',
      constant: strategyType === 'constant' || (!strategyType), vectorized: strategyType === 'vectorized', selective: true,
      selectiveLogic: 0, addMemo: true, order: Number.isFinite(Number(order)) ? Number(order) : 100,
      position: Number.isInteger(position) && position >= 0 ? position : 1, disable: false, excludeRecursion: false,
      preventRecursion: false, delayUntilRecursion: false, probability: 100, useProbability: true,
      depth: Number.isInteger(depth) && depth >= 0 ? depth : 4, group: '', groupOverride: false, groupWeight: 100,
      scanDepth: null, caseSensitive: null, matchWholeWords: null, useGroupScoring: null, automationId: '', role: 0, sticky: 0, cooldown: 0, delay: 0,
    };
    await saveWorldInfo(bookName, data, true);
    return String(nextUid);
  },
  async deleteWorldbookEntry(bookName, uidNum) {
    const data = await loadWorldInfo(bookName);
    if (!data?.entries) throw new Error('世界书读取失败');
    const key = String(uidNum);
    const entryKey = Object.prototype.hasOwnProperty.call(data.entries, key)
      ? key : Object.keys(data.entries).find(k => String(data.entries[k]?.uid) === key);
    if (!entryKey) throw new Error('条目不存在');
    delete data.entries[entryKey];
    await saveWorldInfo(bookName, data, true);
    return true;
  },

  // --- Presets ---
  listPresets() {
    try {
      const mgr = getPresetManager?.('openai') || getPresetManager?.();
      const list = mgr?.getPresetList?.();
      if (list && Array.isArray(list.preset_names)) return list.preset_names;
      if (list && list.preset_names && typeof list.preset_names === 'object') {
        return Object.keys(list.preset_names);
      }
      const $ = window.jQuery;
      if ($ && mgr?.select) {
        return $(mgr.select).find('option').map((_, el) => String($(el).text())).get().filter(Boolean);
      }
    } catch (_) {}
    return [];
  },
  getLoadedPresetName() {
    try {
      const mgr = getPresetManager?.('openai') || getPresetManager?.();
      return String(mgr?.getSelectedPresetName?.() || '');
    } catch (_) {
      return '';
    }
  },
  async selectPresetByName(presetName) {
    const mgr = getPresetManager?.('openai') || getPresetManager?.();
    const $ = window.jQuery;
    if (!mgr || !$ || !presetName) return false;
    if (mgr.getSelectedPresetName?.() === presetName) return true;
    const opt = $(mgr.select).find('option').filter((_, el) => String($(el).text()) === presetName).first();
    if (!opt.length) return false;
    let timer;
    let onPresetChanged;
    const loaded = new Promise(resolve => {
      onPresetChanged = () => {
        if (mgr.getSelectedPresetName?.() === presetName) resolve();
      };
      eventSource.on(event_types.OAI_PRESET_CHANGED_AFTER, onPresetChanged);
      timer = window.setTimeout(resolve, 1500);
    });
    try {
      mgr.selectPreset(opt.val());
      await loaded;
      return mgr.getSelectedPresetName?.() === presetName;
    } finally {
      window.clearTimeout(timer);
      if (typeof eventSource.removeListener === 'function') {
        eventSource.removeListener(event_types.OAI_PRESET_CHANGED_AFTER, onPresetChanged);
      } else {
        eventSource.off?.(event_types.OAI_PRESET_CHANGED_AFTER, onPresetChanged);
      }
    }
  },
  getActiveDiskPreset() {
    try {
      const mgr = getPresetManager?.('openai') || getPresetManager?.();
      const name = this.getLoadedPresetName();
      return name ? (mgr?.getCompletionPresetByName?.(name) || null) : null;
    } catch (_) {
      return null;
    }
  },
  getLiveNormalizedPreset() {
    const oai = getContext()?.chatCompletionSettings;
    return normalizeNativePreset(oai, getRuntimePresetGroups(), this.getActiveDiskPreset());
  },
  getPresetByNameNormalized(presetName, { disk = false } = {}) {
    const curName = this.getLoadedPresetName();
    if (!presetName || (presetName === curName && !disk)) {
      return this.getLiveNormalizedPreset();
    }
    try {
      const mgr = getPresetManager?.('openai') || getPresetManager?.();
      const raw = mgr?.getCompletionPresetByName?.(presetName);
      if (raw) return normalizeNativePreset(raw, null, null);
    } catch (_) {}
    return presetName === curName ? this.getLiveNormalizedPreset() : null;
  },
  async saveActivePresetToDisk() {
    const mgr = getPresetManager?.('openai') || getPresetManager?.();
    const curName = this.getLoadedPresetName();
    const oai = getContext()?.chatCompletionSettings;
    if (!mgr || !curName || !oai) throw new Error('未能定位当前预设');
    if (typeof mgr.savePreset !== 'function') throw new Error('当前酒馆不支持写入预设');
    const disk = mgr.getCompletionPresetByName?.(curName);
    const payload = disk ? structuredClone(disk) : {};
    if (Array.isArray(oai.prompts)) payload.prompts = structuredClone(oai.prompts);
    if (Array.isArray(oai.prompt_order)) payload.prompt_order = structuredClone(oai.prompt_order);
    const oaiBucket = findPresetGroupsBucket(oai);
    const diskBucket = findPresetGroupsBucket(disk);
    const canonicalGroups = getRuntimePresetGroups() || oaiBucket?.data || diskBucket?.data;
    const targetExtKey = oaiBucket?.extKey || diskBucket?.extKey;
    const groupPayload = canonicalGroups ? structuredClone({
      version: 1,
      groups: canonicalGroups.groups || [],
      prompts: canonicalGroups.prompts || {},
    }) : null;
    if (groupPayload) {
      if (!payload.extensions || typeof payload.extensions !== 'object') payload.extensions = {};
      if (targetExtKey) {
        if (!payload.extensions[targetExtKey] || typeof payload.extensions[targetExtKey] !== 'object') {
          payload.extensions[targetExtKey] = {};
        }
        payload.extensions[targetExtKey].presetPromptGroups = groupPayload;
      } else {
        payload.extensions.presetPromptGroups = groupPayload;
      }
    }
    const receipt = {
      presetName: curName,
      revision: ++presetWriteRevision,
      normalized: normalizeNativePreset(payload, groupPayload),
    };
    const previousWrite = pendingPresetWrites.get(curName);
    const write = (previousWrite || Promise.resolve()).catch(() => {}).then(async () => {
      const saved = await mgr.savePreset(curName, payload, { skipUpdate: true });
      if (saved === false) throw new Error('酒馆未能写入预设');
      if (disk && groupPayload) {
        if (!disk.extensions || typeof disk.extensions !== 'object') disk.extensions = {};
        if (targetExtKey) {
          if (!disk.extensions[targetExtKey] || typeof disk.extensions[targetExtKey] !== 'object') {
            disk.extensions[targetExtKey] = {};
          }
          disk.extensions[targetExtKey].presetPromptGroups = structuredClone(groupPayload);
        } else {
          disk.extensions.presetPromptGroups = structuredClone(groupPayload);
        }
      }
      return receipt;
    });
    pendingPresetWrites.set(curName, write);
    try {
      return await write;
    } finally {
      if (pendingPresetWrites.get(curName) === write) pendingPresetWrites.delete(curName);
    }
  },
  async saveActivePresetAsNew(newName) {
    const cleanName = String(newName || '').trim();
    if (!cleanName) throw new Error('请输入新预设名称');
    const mgr = getPresetManager?.('openai') || getPresetManager?.();
    const oai = getContext()?.chatCompletionSettings;
    if (!mgr || !oai || typeof mgr.savePreset !== 'function') throw new Error('当前酒馆不支持另存预设');
    const payload = structuredClone(oai);
    await mgr.savePreset(cleanName, payload, { skipUpdate: false });
    return cleanName;
  },
  applyPresetGroupMapInMemory(groupMap, { syncToDiskCache = true } = {}) {
    const oai = getContext()?.chatCompletionSettings;
    const disk = this.getActiveDiskPreset();
    const rtHosts = findRuntimeGroupHostObjects();
    const runtime = getRuntimePresetGroups();
    const oaiBucket = findPresetGroupsBucket(oai);
    const diskBucket = findPresetGroupsBucket(disk);
    const canonical = runtime || oaiBucket?.data || diskBucket?.data;
    if (!canonical || !Array.isArray(canonical.groups)) {
      return { changed: 0, matched: new Set() };
    }
    const targetExtKey = oaiBucket?.extKey || diskBucket?.extKey;
    if (oai) {
      if (!oai.extensions || typeof oai.extensions !== 'object') oai.extensions = {};
      if (targetExtKey) {
        if (!oai.extensions[targetExtKey] || typeof oai.extensions[targetExtKey] !== 'object') {
          oai.extensions[targetExtKey] = {};
        }
        if (!oai.extensions[targetExtKey].presetPromptGroups || !Array.isArray(oai.extensions[targetExtKey].presetPromptGroups.groups)) {
          oai.extensions[targetExtKey].presetPromptGroups = structuredClone({
            version: 1,
            groups: canonical.groups,
            prompts: canonical.prompts || {},
          });
        }
      } else if (!oai.extensions.presetPromptGroups || !Array.isArray(oai.extensions.presetPromptGroups.groups)) {
        oai.extensions.presetPromptGroups = structuredClone({
          version: 1,
          groups: canonical.groups,
          prompts: canonical.prompts || {},
        });
      }
    }

    const targets = [];
    if (runtime?.groups) targets.push(runtime.groups);
    const oaiGroups = findPresetGroupsBucket(oai)?.data?.groups;
    if (Array.isArray(oaiGroups)) targets.push(oaiGroups);
    const pmGroups = findPresetGroupsBucket(getContext()?.promptManager?.serviceSettings)?.data?.groups;
    if (Array.isArray(pmGroups)) targets.push(pmGroups);
    const diskGroups = syncToDiskCache ? findPresetGroupsBucket(disk)?.data?.groups : null;
    if (Array.isArray(diskGroups)) targets.push(diskGroups);

    let changed = 0;
    const matched = new Set();
    targets.forEach(arr => {
      arr.forEach(g => {
        const gid = String(g?.id ?? '');
        if (Object.prototype.hasOwnProperty.call(groupMap, gid)) {
          matched.add(gid);
          const wanted = !!groupMap[gid];
          if ((g.enabled !== false) !== wanted) {
            g.enabled = wanted;
            changed++;
          }
        }
      });
    });

    rtHosts.forEach(extObj => {
      try { delete extObj.presetPromptGroupExtensionSyncKey; } catch (_) {}
      Object.values(extObj).forEach(val => {
        const items = val?.state?.items;
        if (!Array.isArray(items)) return;
        items.forEach(it => {
          if (it && it.type === 'group' && Object.prototype.hasOwnProperty.call(groupMap, String(it.groupId))) {
            const wanted = !!groupMap[String(it.groupId)];
            it.enabled = wanted;
            if (it.group) it.group.enabled = wanted;
          }
        });
      });
    });

    return { changed, matched };
  },
  async togglePresetPrompt(promptId, enabled) {
    const oai = getContext()?.chatCompletionSettings;
    if (!oai) throw new Error('未能读取 chatCompletionSettings');
    const order = pickActivePromptOrder(oai.prompt_order);
    let hit = false;
    order.forEach(item => {
      if (String(item.identifier) === String(promptId)) {
        item.enabled = !!enabled;
        hit = true;
      }
    });
    if (!hit && Array.isArray(oai.prompt_order)) {
      oai.prompt_order.forEach(b => (b?.order || []).forEach(item => {
        if (String(item.identifier) === String(promptId)) { item.enabled = !!enabled; hit = true; }
      }));
    }
    if (hit) {
      saveSettingsDebounced();
      try { await eventSource.emit(event_types.OAI_PRESET_CHANGED_AFTER); } catch (_) {}
    }
  },
  syncBaibaiGroupPromptOrderInMemory(oai, groupMap, promptMap = null) {
    if (!oai) return 0;
    const runtime = getRuntimePresetGroups();
    const oaiBucket = findPresetGroupsBucket(oai);
    const diskBucket = findPresetGroupsBucket(this.getActiveDiskPreset());
    const canonical = runtime || oaiBucket?.data || diskBucket?.data;
    if (!canonical || !Array.isArray(canonical.groups)) return 0;
    const promptsMeta = canonical.prompts && typeof canonical.prompts === 'object' ? canonical.prompts : (canonical.prompts = {});
    const oaiMeta = oaiBucket?.data?.prompts && typeof oaiBucket.data.prompts === 'object' ? oaiBucket.data.prompts : null;
    const diskMeta = diskBucket?.data?.prompts && typeof diskBucket.data.prompts === 'object' ? diskBucket.data.prompts : null;
    const setSavedMem = (pid, val) => {
      for (const meta of [promptsMeta, oaiMeta, diskMeta]) {
        if (!meta) continue;
        if (!meta[pid] || typeof meta[pid] !== 'object') meta[pid] = {};
        meta[pid].savedEnabled = !!val;
      }
    };
    const groupEnabledById = new Map();
    canonical.groups.forEach(g => {
      const gid = String(g?.id ?? '');
      if (!gid) return;
      groupEnabledById.set(gid, Object.prototype.hasOwnProperty.call(groupMap || {}, gid) ? !!groupMap[gid] : g.enabled !== false);
    });
    const order = pickActivePromptOrder(oai.prompt_order);
    let changed = 0;
    order.forEach(item => {
      const pid = String(item.identifier);
      const pmeta = promptsMeta[pid];
      const gid = pmeta && typeof pmeta === 'object' ? String(pmeta.groupId ?? '') : '';
      if (!gid || !groupEnabledById.has(gid)) return;
      const groupOn = groupEnabledById.get(gid);
      const hasExplicitGroup = Object.prototype.hasOwnProperty.call(groupMap || {}, gid);
      const hasExplicitPrompt = !!(promptMap && Object.prototype.hasOwnProperty.call(promptMap, pid));
      if (!groupOn) {
        if (hasExplicitGroup || hasExplicitPrompt) {
          const remembered = hasExplicitPrompt ? !!promptMap[pid] : (typeof pmeta.savedEnabled === 'boolean' ? pmeta.savedEnabled : !!item.enabled);
          setSavedMem(pid, remembered);
        }
        if (item.enabled !== false) {
          item.enabled = false;
          changed++;
        }
      } else if (hasExplicitGroup && !hasExplicitPrompt) {
        if (typeof pmeta.savedEnabled === 'boolean' && !!item.enabled !== pmeta.savedEnabled) {
          item.enabled = pmeta.savedEnabled;
          changed++;
        }
      } else if (hasExplicitPrompt) {
        setSavedMem(pid, !!promptMap[pid]);
      }
    });
    return changed;
  },
  async togglePresetGroup(groupId, enabled) {
    const oai = getContext()?.chatCompletionSettings;
    if (!oai) throw new Error('未能读取 chatCompletionSettings');
    const gidStr = String(groupId);
    const wanted = !!enabled;
    const { changed: grpChanged, matched } = this.applyPresetGroupMapInMemory({ [gidStr]: wanted }, { syncToDiskCache: true });
    if (matched.size === 0) throw new Error('未找到对应的预设分组');
    const orderChanged = this.syncBaibaiGroupPromptOrderInMemory(oai, { [gidStr]: wanted });
    const changed = grpChanged + orderChanged;
    let savedPreset = null;
    let error = '';
    if (changed > 0 || matched.size > 0) {
      saveSettingsDebounced();
      try {
        savedPreset = await this.saveActivePresetToDisk();
      } catch (err) {
        error = err?.message || String(err);
      }
      try { await eventSource.emit(event_types.OAI_PRESET_CHANGED_AFTER); } catch (_) {}
    }
    return { persisted: !!savedPreset, error, savedPreset };
  },
  async updatePresetPrompt(promptId, name, content, role) {
    const oai = getContext()?.chatCompletionSettings;
    if (!oai || !Array.isArray(oai.prompts)) throw new Error('未能读取预设条目');
    const target = oai.prompts.find(p => String(p.identifier) === String(promptId));
    if (!target) throw new Error('未找到对应提示词');
    target.name = name;
    if (!target.marker) target.content = content;
    if (role === 'system' || role === 'user' || role === 'assistant') {
      target.role = role;
    }
    saveSettingsDebounced();
    let savedPreset = null;
    let error = '';
    try {
      savedPreset = await this.saveActivePresetToDisk();
    } catch (err) {
      error = err?.message || String(err);
    }
    try { await eventSource.emit(event_types.OAI_PRESET_CHANGED_AFTER); } catch (_) {}
    return { persisted: !!savedPreset, error, savedPreset };
  },
  async batchTogglePresetStates(promptMap, groupMap) {
    const oai = getContext()?.chatCompletionSettings;
    if (!oai) return { changed: 0, skipped: Object.keys(promptMap || {}).length };
    let changed = 0;
    let skipped = 0;
    const wantedPrompts = Object.keys(promptMap || {});
    const matchedPrompts = new Set();
    const wantedGroups = Object.keys(groupMap || {});
    let matchedGroups = new Set();

    if (wantedGroups.length) {
      const grpRes = this.applyPresetGroupMapInMemory(groupMap, { syncToDiskCache: true });
      changed += grpRes.changed;
      matchedGroups = grpRes.matched;
    }

    const order = pickActivePromptOrder(oai.prompt_order);
    order.forEach(item => {
      const pid = String(item.identifier);
      if (Object.prototype.hasOwnProperty.call(promptMap || {}, pid)) {
        matchedPrompts.add(pid);
        const target = !!promptMap[pid];
        if (!!item.enabled !== target) {
          item.enabled = target;
          changed++;
        }
      }
    });

    if (wantedGroups.length || wantedPrompts.length) {
      changed += this.syncBaibaiGroupPromptOrderInMemory(oai, groupMap || {}, promptMap || {});
    }

    wantedPrompts.forEach(k => { if (!matchedPrompts.has(k) && !!promptMap[k]) skipped++; });
    wantedGroups.forEach(k => { if (!matchedGroups.has(k) && !!groupMap[k]) skipped++; });

    if (changed > 0 || wantedGroups.length > 0) {
      saveSettingsDebounced();
      try { await eventSource.emit(event_types.OAI_PRESET_CHANGED_AFTER); } catch (_) {}
    }
    return { changed, skipped };
  },

  // --- Regex (Native ST regex extension via dynamic import) ---
  getCharacterRegexCatalog(charId, fallbackName = '') {
    const idStr = String(charId || '').trim();
    const nameStr = String(fallbackName || '').trim();
    const card = findCharacterByAvatarOrId(characters, idStr)
      || (nameStr && characters.find(ch => String(ch?.name || '').trim() === nameStr));
    if (!card || !card.data || typeof card.data.extensions !== 'object' || !card.data.extensions) return null;
    if (!Object.prototype.hasOwnProperty.call(card.data.extensions, 'regex_scripts')) return null;
    const scripts = card.data.extensions.regex_scripts;
    if (!Array.isArray(scripts)) return null;
    return scripts.filter(r => r?.id).map(r => ({
      id: String(r.id), name: String(r.scriptName || r.script_name || ''),
      enabled: !r.disabled,
    }));
  },

  getPresetRegexCatalog(name) {
    if (!name) return null;
    try {
      const manager = getPresetManager('openai');
      const preset = manager?.getCompletionPresetByName?.(name);
      const scripts = manager?.readPresetExtensionField?.({ name, path: 'regex_scripts' }) ?? preset?.extensions?.regex_scripts;
      if (!Array.isArray(scripts)) return preset || this.listPresets().includes(name) ? [] : null;
      return scripts.filter(r => r?.id).map(r => ({ id: String(r.id), name: String(r.scriptName || r.script_name || '') }));
    } catch (_) { return null; }
  },

  async getCharacterCalibration(charId) {
    const card = findCharacterByAvatarOrId(characters, charId);
    if (!card) throw new Error('目标角色卡已不存在');
    const primary = card.data?.extensions?.world || null;
    const lore = getWorldInfoSettings()?.world_info?.charLore;
    const additional = [...new Set(lore?.find(item => item.name === getCharaFileNameSafe(card))?.extraBooks || [])];
    const entries = new Map();
    await runWithConcurrency([...new Set([primary, ...additional].filter(Boolean))], 2, async book => {
      const data = await this.fetchWorldInfoUncached(book);
      if (!data?.entries) {
        if (this.listWorldbooks().includes(book)) throw new Error(`暂时无法读取世界书「${book}」`);
        return;
      }
      entries.set(book, Object.values(data.entries).filter(entry => entry?.uid != null).map(entry => ({
        id: String(entry.uid), name: String(entry.comment || ''),
      })));
    });
    return {
      worldbooks: { primary: entries.has(primary) ? primary : null, additional: additional.filter(book => entries.has(book)) },
      entries,
      regex: this.getCharacterRegexCatalog(charId) || [],
    };
  },

  async getRegexes(scope) {
    if (!isRegexModuleEnabled()) return [];
    const eng = await ensureRegexEngine();
    if (!eng || typeof eng.getScriptsByType !== 'function' || !eng.SCRIPT_TYPES) return [];
    const type = scope === 'character'
      ? eng.SCRIPT_TYPES.SCOPED
      : scope === 'preset'
        ? eng.SCRIPT_TYPES.PRESET
        : eng.SCRIPT_TYPES.GLOBAL;
    if (type === undefined) return [];
    try {
      const list = eng.getScriptsByType(type) || [];
      return list.map(r => ({
        id: String(r.id),
        script_name: String(r.scriptName || r.script_name || r.id),
        enabled: !r.disabled,
        find_regex: String(r.findRegex || r.find_regex || ''),
        replace_string: String(r.replaceString || r.replace_string || ''),
        destination: {
          display: !!r.markdownOnly || !r.promptOnly,
          prompt: !!r.promptOnly || !r.markdownOnly,
        },
      }));
    } catch (_) {
      return [];
    }
  },
  async toggleRegex(scope, id, enabled) {
    if (!isRegexModuleEnabled()) throw new Error('酒馆内置正则模块已禁用');
    const eng = await ensureRegexEngine();
    if (!eng || typeof eng.getScriptsByType !== 'function' || typeof eng.saveScriptsByType !== 'function') {
      throw new Error('未检测到酒馆内置正则模块');
    }
    const type = scope === 'character'
      ? eng.SCRIPT_TYPES.SCOPED
      : scope === 'preset'
        ? eng.SCRIPT_TYPES.PRESET
        : eng.SCRIPT_TYPES.GLOBAL;
    const scripts = eng.getScriptsByType(type) || [];
    let changed = false;
    scripts.forEach(s => {
      if (String(s.id) === String(id)) {
        if ((!s.disabled) !== !!enabled) {
          s.disabled = !enabled;
          changed = true;
        }
      }
    });
    if (changed) await eng.saveScriptsByType(scripts, type);
  },
  async batchToggleRegexes(scope, idMap) {
    const wanted = Object.keys(idMap || {});
    if (!wanted.length) return { changed: 0, skipped: 0 };
    if (!isRegexModuleEnabled()) return { changed: 0, skipped: wanted.length };
    const eng = await ensureRegexEngine();
    if (!eng || typeof eng.getScriptsByType !== 'function' || typeof eng.saveScriptsByType !== 'function') {
      return { changed: 0, skipped: wanted.length };
    }
    const type = scope === 'character'
      ? eng.SCRIPT_TYPES.SCOPED
      : scope === 'preset'
        ? eng.SCRIPT_TYPES.PRESET
        : eng.SCRIPT_TYPES.GLOBAL;
    if (type === undefined) return { changed: 0, skipped: wanted.length };
    let changed = 0;
    let skipped = 0;
    const matched = new Set();
    try {
      const scripts = eng.getScriptsByType(type) || [];
      scripts.forEach(s => {
        const sid = String(s.id);
        if (Object.prototype.hasOwnProperty.call(idMap, sid)) {
          matched.add(sid);
          const target = !!idMap[sid];
          if ((!s.disabled) !== target) {
            s.disabled = !target;
            changed++;
          }
        }
      });
      if (changed > 0) await eng.saveScriptsByType(scripts, type);
    } catch (_) {
      return { changed: 0, skipped: wanted.length };
    }
    wanted.forEach(k => { if (!matched.has(k) && !!idMap[k]) skipped++; });
    return { changed, skipped };
  },

  // --- API / Connection Profiles (zero secrets stored) ---
  listConnectionProfiles() {
    try {
      const ctx = getContext();
      const cm = ctx?.extensionSettings?.connectionManager || extension_settings?.connectionManager;
      const disabled = !isConnectionManagerEnabled();
      if (disabled || !Array.isArray(cm?.profiles)) return [];
      return cm.profiles
        .filter(p => p && p.id && p.name)
        .map(p => ({
          id: String(p.id),
          name: String(p.name),
          api: String(p.api || ''),
          model: String(p.model || ''),
        }));
    } catch (_) {
      return [];
    }
  },
  getCurrentApiConfig() {
    try {
      const ctx = getContext();
      const cm = ctx?.extensionSettings?.connectionManager || extension_settings?.connectionManager;
      const disabled = !isConnectionManagerEnabled();
      const selectedId = !disabled && cm?.selectedProfile ? String(cm.selectedProfile) : '';
      const profiles = Array.isArray(cm?.profiles) ? cm.profiles : [];
      const activeProfile = selectedId ? profiles.find(p => p && String(p.id) === selectedId) : null;

      const oai = ctx?.chatCompletionSettings || {};
      const source = String(oai.chat_completion_source || activeProfile?.api || '').trim();
      let model = '';
      try {
        if (typeof ctx?.getChatCompletionModel === 'function') model = String(ctx.getChatCompletionModel(oai) || '').trim();
      } catch (_) {}
      if (!model) {
        const mf = SOURCE_MODEL_FIELD_MAP[source.toLowerCase()];
        model = String((mf && oai[mf]) || activeProfile?.model || oai.model || '').trim();
      }
      const customUrl = source.toLowerCase() === 'custom'
        ? String(oai.custom_url || '').trim()
        : String(oai.reverse_proxy || '').trim();

      if (!activeProfile && !source && !model) return null;
      return {
        profileId: activeProfile ? String(activeProfile.id) : '',
        profileName: activeProfile ? String(activeProfile.name) : '',
        source,
        model,
        customUrl: customUrl.slice(0, 240),
      };
    } catch (_) {
      return null;
    }
  },
  async applyApiConfig(apiObj) {
    if (!apiObj || typeof apiObj !== 'object') return { applied: false, skipped: 0, switchedProfile: false };
    const $ = window.jQuery;
    const ctx = getContext();

    // Desensitized st-api-vault (小钥匙) reference: NEVER read or write plaintext API keys.
    if (apiObj.vaultProfileId) {
      if (isConnectionManagerEnabled()) {
        const profiles = this.listConnectionProfiles();
        const matched = profiles.find(p => p.name === apiObj.vaultProfileName);
        if (matched && $ && $('#connection_profiles').length) {
          const hasOpt = $('#connection_profiles option').filter((_, el) => String($(el).val()) === matched.id).length > 0;
          if (hasOpt) {
            $('#connection_profiles').val(matched.id).trigger('change');
            return { applied: true, skipped: 0, switchedProfile: true };
          }
        }
      }
      notify(`请在「小钥匙」中切换配置「${apiObj.vaultProfileName || apiObj.vaultProfileId}」（仅保存脱敏引用）`, 'info');
      return { applied: false, skipped: 0, switchedProfile: false, vaultHint: true };
    }

    let switchedProfile = false;
    let profileApplied = false;

    if ((apiObj.profileId || apiObj.profileName) && isConnectionManagerEnabled()) {
      const profiles = this.listConnectionProfiles();
      const target = profiles.find(p => p.id === apiObj.profileId)
        || profiles.find(p => p.name === apiObj.profileName);
      if (!target) {
        if (!apiObj.source && !apiObj.model) return { applied: false, skipped: 1, switchedProfile: false };
      } else {
        const cm = ctx?.extensionSettings?.connectionManager || extension_settings?.connectionManager;
        if (cm && String(cm.selectedProfile || '') === target.id) {
          profileApplied = true;
        } else if ($ && $('#connection_profiles').length) {
          const hasOpt = $('#connection_profiles option').filter((_, el) => String($(el).val()) === target.id).length > 0;
          if (hasOpt) {
            $('#connection_profiles').val(target.id).trigger('change');
            switchedProfile = true;
            profileApplied = true;
          }
        }
        if (!profileApplied && typeof ctx?.executeSlashCommandsWithOptions === 'function') {
          await ctx.executeSlashCommandsWithOptions(`/profile ${target.name}`, { handleParserErrors: false });
          switchedProfile = true;
          profileApplied = true;
        }
        if (!profileApplied && !apiObj.source && !apiObj.model) {
          return { applied: false, skipped: 1, switchedProfile: false };
        }
        // Wait briefly for Connection Manager's async profile switch handler to finish before overriding model
        if (switchedProfile && apiObj.model) {
          await new Promise(r => window.setTimeout(r, 260));
        }
      }
    }

    if ((apiObj.profileId || apiObj.profileName) && !isConnectionManagerEnabled() && !apiObj.source && !apiObj.model) {
      return { applied: false, skipped: 1, switchedProfile: false };
    }

    const oai = ctx?.chatCompletionSettings;
    if (!oai) {
      return profileApplied
        ? { applied: true, skipped: 0, switchedProfile }
        : { applied: false, skipped: 1, switchedProfile: false };
    }
    let changed = false;
    if (!profileApplied && apiObj.source && oai.chat_completion_source !== apiObj.source) {
      oai.chat_completion_source = apiObj.source;
      if ($ && $('#chat_completion_source').length) {
        $('#chat_completion_source').val(apiObj.source).trigger('change');
      }
      changed = true;
    }
    if (apiObj.model) {
      const srcKey = String(oai.chat_completion_source || apiObj.source || '').toLowerCase();
      const field = SOURCE_MODEL_FIELD_MAP[srcKey];
      if (field && oai[field] !== apiObj.model) {
        oai[field] = apiObj.model;
        if (srcKey === 'custom' && $ && $('#custom_model_id').length) {
          $('#custom_model_id').val(apiObj.model).trigger('input').trigger('change');
        } else if ($ && $(`#model_${srcKey}_select`).length) {
          const $sel = $(`#model_${srcKey}_select`);
          const hasModelOpt = $sel.find('option').filter((_, el) => String($(el).val()) === apiObj.model).length > 0;
          if (!hasModelOpt && srcKey === 'custom' && $('#custom_model_id').length) {
            $('#custom_model_id').val(apiObj.model).trigger('input').trigger('change');
          } else {
            if (!hasModelOpt) {
              $sel.append($('<option>').val(apiObj.model).text(apiObj.model));
            }
            $sel.val(apiObj.model).trigger('change');
          }
        }
        changed = true;
      }
    }
    if (changed) saveSettingsDebounced();
    return { applied: true, skipped: 0, switchedProfile };
  },
  listReasoningTemplatesWithMeta() {
    const selectEl = typeof document !== 'undefined' ? document.getElementById('reasoning_select') : null;
    const names = listAvailableReasoningTemplates(selectEl);
    const activeName = String(selectEl?.value || power_user?.reasoning?.name || '').trim();
    if (activeName && !names.includes(activeName)) names.unshift(activeName);

    // Collect template definitions from SillyTavern's preset manager / context / power_user
    const byName = new Map();
    const ingest = item => {
      if (!item || typeof item !== 'object') return;
      const n = String(item.name || '').trim();
      if (!n) return;
      byName.set(n, {
        prefix: String(item.prefix ?? ''),
        suffix: String(item.suffix ?? ''),
      });
    };
    try {
      const pm = getPresetManager?.('reasoning');
      const list = pm?.getPresetList?.();
      if (Array.isArray(list?.presets)) list.presets.forEach(ingest);
      else if (list?.presets && typeof list.presets === 'object') {
        Object.entries(list.presets).forEach(([k, v]) => {
          if (v && typeof v === 'object') ingest({ name: v.name || k, ...v });
        });
      }
      if (pm) {
        for (const n of names) {
          if (byName.has(n)) continue;
          const got = pm.getCompletionPresetByName?.(n) || pm.getPresetSettings?.(n);
          if (got && typeof got === 'object') ingest({ name: n, ...got });
        }
      }
    } catch (_) {}
    try {
      for (const arr of [getContext()?.reasoning_templates, PowerUserMod.reasoning_templates, power_user?.reasoning_templates]) {
        if (Array.isArray(arr)) arr.forEach(ingest);
      }
    } catch (_) {}

    return names.map(name => {
      let meta = byName.get(name) || null;
      if (name === activeName && (!meta || (!meta.prefix && !meta.suffix))) {
        const pre = power_user?.reasoning?.prefix
          ?? (typeof document !== 'undefined' ? document.getElementById('reasoning_prefix')?.value : '')
          ?? '';
        const suf = power_user?.reasoning?.suffix
          ?? (typeof document !== 'undefined' ? document.getElementById('reasoning_suffix')?.value : '')
          ?? '';
        meta = { prefix: String(pre), suffix: String(suf) };
      }
      const prefix = meta?.prefix || '';
      const suffix = meta?.suffix || '';
      return {
        name,
        isLive: !!activeName && name === activeName,
        prefix,
        suffix,
        affixText: formatReasoningAffixes(prefix, suffix),
      };
    });
  },
};

// =========================
// Snapshot Capture & Apply Engine
// =========================

export function getDefaultSnapshotBooks(store) {
  const set = new Set();
  if (Array.isArray(store?.settings?.pinnedWorldbooks)) store.settings.pinnedWorldbooks.forEach(b => set.add(b));
  Host.getGlobalWorldbooks().forEach(b => set.add(b));
  const cw = Host.getCharWorldbooks();
  if (cw.primary) set.add(cw.primary);
  (cw.additional || []).forEach(b => set.add(b));
  const chatWb = Host.getChatWorldbook();
  if (chatWb) set.add(chatWb);
  const curP = Host.getCurrentPersona();
  if (curP && curP.lorebook) set.add(curP.lorebook);
  return Array.from(set).filter(Boolean);
}

export function findMatchingPersonaVersion(store, avatarId, liveDesc, liveName) {
  const list = store?.personaVersions?.[avatarId] || [];
  const descStr = String(liveDesc || '');
  const nameStr = String(liveName || '').trim();
  const descMatches = list.filter(v => String(v.description || '') === descStr);
  if (!descMatches.length) return null;
  if (nameStr) {
    const exact = descMatches.find(v => v.displayName && v.displayName === nameStr);
    if (exact) return exact;
  }
  return descMatches.find(v => !v.displayName) || descMatches[0];
}

export function autoBackupPersonaBeforeOverwrite(store, persona) {
  if (!persona || !persona.avatar_id) return;
  const desc = String(persona.description || '');
  const pName = String(persona.name || '').trim();
  if (!desc.trim() && !pName) return;
  const list = store.personaVersions[persona.avatar_id] || [];
  if (list.some(v => v.description === desc && (!v.displayName || v.displayName === pName))) return;
  const backupName = '默认原版';
  const next = list.filter(v => v.name !== backupName && v.name !== '切换前备份');
  next.unshift({
    id: uid('pv'),
    name: backupName,
    displayName: pName,
    description: desc,
    lorebook: persona.lorebook || '',
    updatedAt: Date.now(),
  });
  store.personaVersions[persona.avatar_id] = next;
}

export async function captureLiveSnapshot(opts, store) {
  if (!opts?.scope || typeof opts.scope !== 'object' || Array.isArray(opts.scope) || !store) throw new Error('缺少快照范围或存储');
  if (snapshotBusy()) throw new Error('正在保存或恢复，请稍后重试');
  isCapturingSnapshot = true;
  try {
    const charId = readCurrentCharInfo().id;
    const chatId = readCurrentChatId();
    const snap = await captureUnlocked(opts, store);
    if (readCurrentCharInfo().id !== charId || readCurrentChatId() !== chatId) throw new Error('角色或聊天已切换，已取消保存');
    return snap;
  } finally {
    isCapturingSnapshot = false;
  }
}

async function captureUnlocked(opts, store) {
  const wbScopes = resolveWorldbookScopes(opts?.scope);
  const scope = {
    persona: !!opts.scope.persona,
    worldbooks: wbScopes.any,
    charWorldbooks: wbScopes.charWorldbooks,
    globalWorldbooks: wbScopes.globalWorldbooks,
    preset: !!opts.scope.preset,
    regex: !!opts.scope.regex,
    api: !!opts.scope.api,
  };

  const curChar = readCurrentCharInfo();
  const snap = {
    id: opts.id || uid('snap'),
    name: String(opts.name || '未命名方案').trim().slice(0, 60),
    group: String(opts.group || '').trim().slice(0, 30),
    note: String(opts.note || '').trim().slice(0, 120),
    charId: curChar.id || '',
    charName: curChar.name || '',
    charAvatar: curChar.avatar || '',
    updatedAt: Date.now(),
    scope,
    persona: null,
    worldbooks: null,
    preset: null,
    regex: null,
    api: null,
  };
  const reasoning = opts.scope.reasoning && getActiveReasoningTemplate(
    power_user?.reasoning, document.getElementById('reasoning_select'),
  );
  if (reasoning) {
    snap.scope.reasoning = true;
    snap.reasoning = reasoning;
  }
  if (opts.scope.theme && typeof power_user?.theme === 'string' && power_user.theme.trim()) {
    snap.scope.theme = true;
    snap.theme = power_user.theme;
  }
  if (opts.scope.background) {
    const background = await captureTavernBackground(chat_metadata);
    if (background) { snap.scope.background = true; snap.background = background; }
  }
  if (opts.avatars && (opts.avatars.char || opts.avatars.user)) {
    snap.scope.avatars = opts.scope.avatars !== false;
    snap.avatars = opts.avatars;
  }
  if (curChar.avatar && curChar.id && typeof fetch === 'function') {
    fetch(`/thumbnail?type=avatar&file=${encodeURIComponent(curChar.avatar)}`, { cache: 'force-cache' })
      .then(resp => (resp && resp.ok ? resp.blob() : null))
      .then(blob => {
        if (blob && blob.size > 0 && blob.size < 450 * 1024) {
          void saveMediaBlob(`char_thumb:${curChar.id}`, blob);
        }
      })
      .catch(() => {});
  }
  if (opts.scope.greeting) {
    const greeting = getCurrentGreetingIndex();
    if (greeting !== null) {
      snap.scope.greeting = true;
      snap.greeting = greeting;
    }
  }
  if (opts.scope.charVersion && curChar.id) {
    let verId = store?.activeCharVersions?.[curChar.id];
    let ver = verId ? (store.charVersions?.[curChar.id] || []).find(v => v.id === verId) : null;
    if (!ver) {
      const details = Host.getCharacterDetails(curChar.id);
      if (details && store) {
        ver = ensureDefaultCharVersion(store, curChar.id, details);
        if (ver) persistStore(store);
      }
    }
    if (ver) {
      snap.scope.charVersion = true;
      // Store stable version ID reference (mirrors one-click-snapshot: edits to the version auto-reflect on apply)
      snap.charVersion = { id: ver.id, name: ver.name };
    } else {
      const details = Host.getCharacterDetails(curChar.id);
      if (details) {
        snap.scope.charVersion = true;
        snap.charVersion = { id: '', name: '当前设定', fields: pickCharVersionFields(details) };
      }
    }
  }
  if (opts.scope.helperScripts && (opts.helperScriptsDraft || Host.isTavernHelperAvailable())) {
    snap.scope.helperScripts = true;
    const hsCatalog = (opts.helperScriptsDraft && typeof opts.helperScriptsDraft === 'object')
      ? opts.helperScriptsDraft
      : Host.listTavernHelperScripts();
    snap.helperScripts = captureHelperScriptStates(hsCatalog);
  }

  if (scope.persona) {
    const p = Host.getCurrentPersona();
    if (p) {
      let matched = findMatchingPersonaVersion(store, p.avatar_id, p.description, p.name);
      if (!matched && store) {
        const existingList = store.personaVersions?.[p.avatar_id] || [];
        if (!existingList.length) {
          autoBackupPersonaBeforeOverwrite(store, p);
          matched = findMatchingPersonaVersion(store, p.avatar_id, p.description, p.name);
          if (matched) persistStore(store);
        }
      }
      snap.persona = {
        avatarId: p.avatar_id,
        name: p.name,
        versionId: matched ? matched.id : '',
        versionName: matched ? matched.name : '',
        description: p.description || '',
        lorebook: p.lorebook || '',
      };
    } else {
      snap.scope.persona = false;
    }
  }

  if (scope.worldbooks) {
    const rawBooks = [...new Set(Array.isArray(opts.selectedBooks) ? opts.selectedBooks : getDefaultSnapshotBooks(store))];
    const curGlobal = Host.getGlobalWorldbooks();
    const curCharBooks = curChar.name ? Host.getCharWorldbooks() : null;
    const curChatBook = readCurrentChatId() ? Host.getChatWorldbook() : null;
    const persona = Host.getCurrentPersona();
    const globalSet = new Set(curGlobal || []);
    const charSet = new Set([
      curCharBooks?.primary,
      ...(Array.isArray(curCharBooks?.additional) ? curCharBooks.additional : []),
      curChatBook,
    ].filter(Boolean));
    const booksToCapture = rawBooks.filter(bk => {
      if (globalSet.has(bk) && !charSet.has(bk)) return scope.globalWorldbooks;
      if (charSet.has(bk) && !globalSet.has(bk)) return scope.charWorldbooks;
      return scope.charWorldbooks || scope.globalWorldbooks;
    });
    const books = new Map();
    const captureStrategy = opts.scope.worldbookStrategies === true;
    snap.scope.worldbookBindings = opts.scope.worldbookBindings === true;
    snap.scope.worldbookStrategies = captureStrategy;
    snap.worldbooks = {
      global: scope.globalWorldbooks ? curGlobal : null,
      char: scope.charWorldbooks ? curCharBooks : null,
      chat: scope.charWorldbooks ? curChatBook : null,
      ...(scope.charWorldbooks && persona?.lorebook ? { persona: { avatarId: persona.avatar_id, book: persona.lorebook } } : {}),
    };
    await runWithConcurrency(booksToCapture, 2, async bk => {
      const data = await Host.fetchWorldInfoUncached(bk);
      if (data?.entries) {
        const state = captureEntryState(data.entries, captureStrategy);
        const bookOv = opts.worldbookEntryOverrides?.[bk];
        if (bookOv && typeof bookOv === 'object') {
          for (const [uidKey, val] of Object.entries(bookOv)) {
            if (Object.prototype.hasOwnProperty.call(state.toggles, uidKey)) {
              state.toggles[uidKey] = !!val;
            }
          }
        }
        state.names = Object.fromEntries(Object.values(data.entries).filter(entry => entry?.uid != null && entry.comment)
          .map(entry => [String(entry.uid), String(entry.comment).slice(0, 140)]));
        books.set(bk, state);
      }
    });
    snap.worldbooks.entries = Object.fromEntries([...books].map(([book, entry]) => [book, entry.toggles]));
    snap.worldbooks.entryNames = Object.fromEntries([...books].map(([book, entry]) => [book, entry.names]));
    if (captureStrategy) snap.worldbooks.strategies = Object.fromEntries([...books].map(([book, entry]) => [book, entry.strategies]));
  }

  if (scope.preset) {
    const pName = Host.getLoadedPresetName();
    const norm = Host.getLiveNormalizedPreset();
    if (norm.prompts.length) {
      const map = {};
      const promptNames = {};
      norm.prompts.forEach(p => {
        map[p.id] = !!p.enabled;
        if (p.name) promptNames[p.id] = String(p.name).slice(0, 80);
      });
      const grpMap = {};
      const groupNames = {};
      norm.groups.forEach(g => {
        if (g.managedByMembers) return;
        grpMap[g.id] = g.enabled !== false;
        if (g.name) groupNames[g.id] = String(g.name).slice(0, 60);
      });
      snap.preset = { name: pName, prompts: map, groups: grpMap, promptNames, groupNames };
    } else {
      snap.scope.preset = false;
    }
  }

  if (scope.regex) {
    const rgEng = isRegexModuleEnabled() ? await ensureRegexEngine() : false;
    if (!rgEng || typeof rgEng.getScriptsByType !== 'function') {
      snap.scope.regex = false;
      snap.regex = null;
    } else {
      const [globalList, characterList, presetList] = await Promise.all([
        Host.getRegexes('global'),
        Host.getRegexes('character'),
        Host.getRegexes('preset'),
      ]);
      const packList = list => {
        const toggles = {};
        const names = {};
        (list || []).forEach(r => {
          if (!r || !r.id) return;
          toggles[r.id] = !!r.enabled;
          const label = String(r.script_name || r.scriptName || '').trim().slice(0, 100);
          if (label) names[r.id] = label;
        });
        return { toggles, names };
      };
      const g = packList(globalList);
      const c = packList(characterList);
      const p = packList(presetList);
      snap.regex = {
        global: g.toggles,
        character: c.toggles,
        preset: p.toggles,
        names: {
          global: g.names,
          character: c.names,
          preset: p.names,
        },
      };
    }
  }

  if (scope.api) {
    const apiCfg = Host.getCurrentApiConfig();
    if (apiCfg) snap.api = apiCfg;
    else snap.scope.api = false;
  }

  return snap;
}

export function diffSnapshotGlobalBooks(snap) {
  const allBooks = new Set(Host.listWorldbooks());
  const rawSnap = Array.isArray(snap?.worldbooks?.global) ? snap.worldbooks.global : [];
  const target = rawSnap.filter(b => allBooks.has(b));
  const current = (Host.getGlobalWorldbooks() || []).filter(b => allBooks.has(b));
  const currentSet = new Set(current);
  const targetSet = new Set(target);
  return {
    target,
    current,
    missing: target.filter(b => !currentSet.has(b)),
    stray: current.filter(b => !targetSet.has(b)),
    invalid: rawSnap.length - target.length,
  };
}

export function resolveGlobalBooksMode(store) {
  const mode = store?.settings?.globalBooksMode;
  return ['ask', 'replace', 'merge'].includes(mode) ? mode : 'ask';
}

export function diffSnapshotBindings(snap, persona = Host.getCurrentPersona()) {
  const allBooks = new Set(Host.listWorldbooks());
  const rawChar = snap?.worldbooks?.char;
  const rawChat = snap?.worldbooks?.chat;
  const recorded = !!rawChar || rawChat !== undefined;
  const pick = name => (name && allBooks.has(name) ? String(name) : null);
  const snapPrimary = pick(rawChar?.primary);
  const snapAdditional = (Array.isArray(rawChar?.additional) ? rawChar.additional : []).filter(b => allBooks.has(b));
  const snapChat = pick(rawChat);
  const snapPersona = persona?.avatar_id === snap.worldbooks?.persona?.avatarId
    ? pick(snap.worldbooks?.persona?.book) : null;
  const changedPersona = !!snapPersona && snapPersona !== persona.lorebook;
  const curChar = Host.getCharWorldbooks();
  const curPrimary = pick(curChar.primary);
  const curAdditional = (Array.isArray(curChar.additional) ? curChar.additional : []).filter(b => allBooks.has(b));
  const curChat = pick(Host.getChatWorldbook());
  const sameSet = (a, b) => {
    const A = Array.from(new Set(a)).sort();
    const B = Array.from(new Set(b)).sort();
    return A.length === B.length && A.every((x, i) => x === B[i]);
  };
  const changedPrimary = snapPrimary ? snapPrimary !== curPrimary : false;
  const changedAdditional = snapAdditional.length ? !sameSet(snapAdditional, curAdditional) : false;
  const changedChat = snapChat ? snapChat !== curChat : false;
  return {
    recorded,
    snapPrimary,
    snapAdditional,
    snapChat,
    curPrimary,
    curAdditional,
    curChat,
    changedPrimary,
    changedAdditional,
    changedChat,
    changedPersona,
    snapPersona,
    personaId: persona?.avatar_id,
    changed: changedPrimary || changedAdditional || changedChat || changedPersona,
  };
}

export function resolveBindingRestoreMode(store) {
  const mode = store?.settings?.bindingRestoreMode;
  return ['ask', 'restore', 'keep'].includes(mode) ? mode : 'ask';
}

export async function restoreSnapshotBindings(diff) {
  const notes = [];
  if (diff.changedPrimary) {
    const ok = await Host.setCharPrimaryWorldbook(diff.snapPrimary);
    notes.push(`角色主书 → ${diff.snapPrimary || '未绑定'}${ok ? '' : '（失败）'}`);
  }
  if (diff.changedAdditional) {
    const ok = await Host.setCharAdditionalWorldbooks(diff.snapAdditional);
    notes.push(`角色附加书 → ${diff.snapAdditional.length ? diff.snapAdditional.join('、') : '无'}${ok ? '' : '（失败）'}`);
  }
  if (diff.changedChat) {
    const ok = await Host.setChatWorldbook(diff.snapChat);
    notes.push(`聊天书 → ${diff.snapChat || '未绑定'}${ok ? '' : '（失败）'}`);
  }
  const currentPersona = Host.getCurrentPersona();
  if (diff.changedPersona && currentPersona?.avatar_id === diff.personaId) {
    await Host.updatePersonaInPlace(currentPersona.avatar_id, currentPersona.description, diff.snapPersona);
    notes.push(`User 世界书 → ${diff.snapPersona}`);
  }
  return notes;
}

export async function applySnapshotLive(snap, store, silentPrefix, opts = {}) {
  if (!store || !snap?.scope || typeof snap.scope !== 'object' || Array.isArray(snap.scope)) {
    notify('方案或存储数据不完整，已取消应用', 'warning');
    return { ok: false };
  }
  if (snapshotBusy()) {
    notify('正在保存或恢复，请稍后重试', 'warning');
    return { ok: false, busy: true };
  }
  isApplyingSnapshot = true;
  let totalSkipped = 0;
  let regexChanged = false;
  const failedSteps = [];
  const notes = [];

  try {
    // 仅在用户显式勾选「同时切换角色」时才调用原生角色切换接口
    if (opts.switchCharacterId && opts.switchCharacterId !== readCurrentCharInfo().id) {
      if (!await Host.selectCharacterById(opts.switchCharacterId)) throw new Error('角色切换未完成');
      await new Promise(r => window.setTimeout(r, 120));
      if (readCurrentCharInfo().id !== opts.switchCharacterId) throw new Error('目标角色不可用，已停止应用');
    }

    const wbScopes = resolveWorldbookScopes(snap.scope);
    const restoreMounts = wbScopes.any
      && (store.settings?.defaultApply?.worldbookBindings ?? snap.scope?.worldbookBindings);
    const shouldRestoreGlobal = restoreMounts && wbScopes.globalWorldbooks && Array.isArray(snap.worldbooks?.global);
    const shouldRestoreCharBindings = restoreMounts && wbScopes.charWorldbooks;
    let globalDecision = 'replace';
    let globalDiff = null;
    if (shouldRestoreGlobal) {
      globalDiff = diffSnapshotGlobalBooks(snap);
      const mode = resolveGlobalBooksMode(store);
      if (!globalDiff.stray.length) {
        globalDecision = 'replace';
      } else if (opts.globalBooksDecision === 'replace' || opts.globalBooksDecision === 'merge') {
        globalDecision = opts.globalBooksDecision;
      } else if (mode === 'replace' || mode === 'merge') {
        globalDecision = mode;
      } else if (opts.interactive && confirmGlobalBooksHook) {
        const decision = await confirmGlobalBooksHook(snap, globalDiff, silentPrefix || '');
        if (!decision) return { ok: false, cancelled: true };
        globalDecision = decision;
      } else {
        globalDecision = 'merge';
      }
    }

    let bindingDecision = 'keep';
    let bindingDiff = null;
    const personas = snap.scope?.persona && snap.persona?.avatarId ? Host.listPersonas() : [];
    const targetPersona = personas.find(p => p.avatar_id === snap.persona.avatarId)
      || personas.find(p => p.name === snap.persona.name);
    if (shouldRestoreCharBindings && snap.worldbooks) {
      bindingDiff = diffSnapshotBindings(snap, targetPersona || Host.getCurrentPersona());
      if (bindingDiff.recorded && bindingDiff.changed) {
        const bidMode = resolveBindingRestoreMode(store);
        if (opts.bindingDecision === 'restore' || opts.bindingDecision === 'keep') {
          bindingDecision = opts.bindingDecision;
        } else if (bidMode === 'restore') {
          bindingDecision = 'restore';
        } else if (bidMode === 'keep') {
          bindingDecision = 'keep';
        } else if (opts.interactive && confirmBindingsHook) {
          const decision = await confirmBindingsHook(snap, bindingDiff, silentPrefix || '');
          if (!decision) return { ok: false, cancelled: true };
          bindingDecision = decision;
        } else {
          bindingDecision = 'restore';
        }
      }
    }

    // 统一收口「回到上一刻」回溯栈：确认未取消后再记录一次完整轻量快照
    if (!opts.skipHistoryBackup && store) {
      try {
        const available = new Set(Host.listWorldbooks());
        const affected = wbScopes.any ? [...new Set([...Object.keys(snap.worldbooks?.entries || {}), ...Object.keys(snap.scope.worldbookStrategies ? snap.worldbooks?.strategies || {} : {})])].filter(b => available.has(b)) : [];
        const backedUp = await pushSnapshotHistoryBackup(store, opts.historyLabel || `切换至「${snap.name || '方案'}」前`, affected);
        if (!backedUp) notes.push('未能记录切换前状态');
      } catch (err) {
        console.warn('[Snapshot] 记录回溯备份失败', err);
      }
    }

    const skippedLabels = [];
    const charContextSkipped = [];
    const recordSkipped = (count, label) => {
      const n = Number(count) || 0;
      if (n <= 0) return;
      totalSkipped += n;
      if (label && !skippedLabels.includes(label)) skippedLabels.push(label);
    };
    const recordCharContextSkip = label => {
      if (label && !charContextSkipped.includes(label)) charContextSkipped.push(label);
    };

    if (snap.scope.persona && snap.persona && snap.persona.avatarId) {
      const target = targetPersona;
      if (target) {
        try {
          await Host.switchPersona(target.avatar_id);
          let desc = snap.persona.description;
          let desiredName = String(snap.persona.name || '').trim();
          if (snap.persona.versionId) {
            const verList = (store.personaVersions && store.personaVersions[target.avatar_id]) || [];
            const foundVer = verList.find(v => v.id === snap.persona.versionId);
            if (foundVer) {
              desc = foundVer.description;
              if (foundVer.displayName) desiredName = foundVer.displayName;
            }
          }
          const needRename = !!desiredName && target.name !== desiredName;
          const needBody = target.description !== desc;
          if (needRename || needBody) {
            autoBackupPersonaBeforeOverwrite(store, target);
            persistStore(store);
          }
          if (needRename) await Host.renamePersonaInPlace(target.avatar_id, desiredName);
          if (needBody) await Host.updatePersonaInPlace(target.avatar_id, desc, target.lorebook);
        } catch (err) {
          console.warn('[Snapshot] 应用人设失败', err);
          failedSteps.push('User 人设');
        }
      } else {
        recordSkipped(1, 'User 人设');
      }
    }

    if (wbScopes.any && snap.worldbooks) {
      try {
        const allBooks = new Set(Host.listWorldbooks());
        if (shouldRestoreGlobal) {
          const diff = globalDiff || diffSnapshotGlobalBooks(snap);
          recordSkipped(diff.invalid, '全局世界书');
          const finalGlobals = globalDecision === 'merge'
            ? Array.from(new Set([...diff.target, ...diff.current]))
            : diff.target;
          if (!diff.invalid || finalGlobals.length) await Host.setGlobalWorldbooks(finalGlobals);
        }
        const entriesMap = snap.worldbooks.entries || {};
        const strategies = snap.scope.worldbookStrategies ? snap.worldbooks.strategies || {} : {};
        for (const bk of new Set([...Object.keys(entriesMap), ...Object.keys(strategies)])) {
          if (!allBooks.has(bk)) { recordSkipped(1, `世界书「${bk}」`); continue; }
          const res = await Host.batchToggleWorldbookEntries(bk, entriesMap[bk], { fresh: true, strategies: strategies[bk] });
          recordSkipped(res.skipped, '世界书条目');
        }
        if (shouldRestoreCharBindings && bindingDiff && bindingDecision === 'restore') {
          await restoreSnapshotBindings(bindingDiff);
        }
      } catch (err) {
        console.warn('[Snapshot] 应用世界书失败', err);
        failedSteps.push('世界书');
      }
    }

    if (snap.scope.preset && snap.preset && snap.preset.name) {
      try {
        const wasSame = Host.getLoadedPresetName() === snap.preset.name;
        const ok = await Host.selectPresetByName(snap.preset.name);
        if (ok) {
          if (!wasSame) {
            for (let attempt = 0; attempt < 4; attempt++) {
              await new Promise(r => window.setTimeout(r, 70));
              if (Host.getLoadedPresetName() === snap.preset.name) break;
            }
          }
          if (Host.getLoadedPresetName() !== snap.preset.name) throw new Error('当前预设已切换');
          const res = await Host.batchTogglePresetStates(snap.preset.prompts || {}, snap.preset.groups || {});
          recordSkipped(res.skipped, '预设条目');
        } else {
          recordSkipped(1, `预设「${snap.preset.name}」`);
        }
      } catch (err) {
        console.warn('[Snapshot] 应用预设失败', err);
        failedSteps.push('预设');
      }
    }

    if (snap.scope.api && snap.api) {
      try {
        const apiRes = await Host.applyApiConfig(snap.api);
        recordSkipped(apiRes.skipped || 0, 'API 配置');
        if (apiRes.switchedProfile) {
          await new Promise(r => window.setTimeout(r, 150));
        }
      } catch (err) {
        console.warn('[Snapshot] 应用 API 配置失败', err);
        failedSteps.push('API 配置');
      }
    }

    if (snap.scope.theme && snap.theme) {
      try {
        const themeOk = restoreHostTheme(snap.theme, power_user, document, saveSettingsDebounced);
        if (!themeOk) recordSkipped(1, `酒馆主题「${snap.theme}」`);
      } catch (err) {
        console.warn('[Snapshot] 应用主题失败', err);
        failedSteps.push('酒馆主题');
      }
    }
    if (snap.scope.background && snap.background) {
      try {
        await applyTavernBackground(snap.background, {
          currentChat: readCurrentChatId, getMetadata: () => chat_metadata, saveMetadata, eventSource, eventTypes: event_types,
        });
      } catch (err) {
        console.warn('[Snapshot] 应用背景失败', err);
        failedSteps.push('酒馆背景');
      }
    }

    if (snap.scope.reasoning && snap.reasoning) {
      try {
        const rOk = restoreReasoningTemplate(snap.reasoning, power_user?.reasoning, document.getElementById('reasoning_select'));
        if (!rOk) recordSkipped(1, '推理格式');
      } catch (err) {
        console.warn('[Snapshot] 应用推理格式失败', err);
        failedSteps.push('推理格式');
      }
    }

    if (snap.scope.regex && snap.regex) {
      try {
        for (const sc of ['global', 'character', 'preset']) {
          if (sc === 'character' && !readCurrentCharInfo().name) {
            const activeCharRegexCount = Object.values(snap.regex[sc] || {}).filter(Boolean).length;
            if (activeCharRegexCount > 0) recordCharContextSkip('角色正则');
            continue;
          }
          const res = await Host.batchToggleRegexes(sc, snap.regex[sc] || {});
          if (res.changed > 0) regexChanged = true;
          recordSkipped(res.skipped, sc === 'character' ? '角色正则' : sc === 'preset' ? '预设正则' : '全局正则');
        }
      } catch (err) {
        console.warn('[Snapshot] 应用正则失败', err);
        failedSteps.push('正则');
      }
    }

    if (regexChanged && readCurrentChatId()) {
      try { await reloadCurrentChat?.(); } catch (_) {}
    }
    if (snap.scope.greeting && snap.greeting != null) {
      if (!readCurrentCharInfo().id) {
        recordCharContextSkip('开场白');
      } else {
        try {
          const gStatus = {};
          const gOk = await restoreSnapshotGreeting(snap, gStatus);
          if (!gOk && gStatus.reason) notes.push(gStatus.reason);
        } catch (err) {
          console.warn('[Snapshot] 切换开场白失败', err);
          failedSteps.push('开场白');
        }
      }
    }

    if (snap.scope?.charVersion !== false && snap.charVersion && (snap.charVersion.id || snap.charVersion.versionId || snap.charVersion.fields)) {
      const curCharId = readCurrentCharInfo().id || '';
      const snapCharId = String(snap.charId || '').trim();
      const isDifferentChar = Boolean(curCharId && snapCharId && curCharId !== snapCharId);
      const targetCharId = isDifferentChar ? '' : curCharId;
      const version = targetCharId
        ? resolveSnapshotCharVersion(snap.charVersion, store.charVersions?.[targetCharId] || [])
        : null;
      if (isDifferentChar) {
        notes.push('当前为其他角色，已仅应用兼容项');
      } else if (!targetCharId) {
        recordCharContextSkip('角色设定');
      } else if (!version) {
        recordSkipped(1, '角色设定');
      } else {
        try {
          await Host.updateCharacterTextFieldsInPlace(targetCharId, version.fields);
          const previousId = store.activeCharVersions?.[targetCharId] || '';
          if (previousId !== version.activeVersionId) {
            store.activeCharVersions ||= {};
            if (version.activeVersionId) store.activeCharVersions[targetCharId] = version.activeVersionId;
            else delete store.activeCharVersions[targetCharId];
            persistStore(store);
          }
        } catch (err) {
          console.warn('[Snapshot] 应用角色设定失败', err);
          failedSteps.push('角色设定版本');
          recordSkipped(1, '角色设定');
        }
      }
    }

    if (snap.scope.helperScripts && snap.helperScripts && Host.isTavernHelperAvailable()) {
      try {
        const hsRes = await Host.applyTavernHelperScripts(snap.helperScripts);
        recordSkipped(hsRes.skipped || 0, '脚本');
      } catch (err) {
        console.warn('[Snapshot] 应用脚本失败', err);
        failedSteps.push('脚本');
      }
    }

    if (avatarOverlayHook) {
      try {
        const targetCharId = readCurrentCharInfo().id || '';
        const targetUserId = Host.getCurrentPersona()?.avatar_id || '';
        if (snap.scope.avatars && snap.avatars) {
          await avatarOverlayHook(snap.avatars, { charId: targetCharId, userId: targetUserId });
        } else {
          await avatarOverlayHook(null, { charId: targetCharId, userId: targetUserId });
        }
      } catch (err) {
        console.warn('[Snapshot] 应用临时头像失败', err);
        failedSteps.push('临时头像');
      }
    }

    if (charContextSkipped.length > 0) {
      const hasBoundChar = Boolean(snap.charId || snap.charName);
      notes.unshift(`未打开角色，已跳过${charContextSkipped.join('、')}`);
      if (hasBoundChar) {
        notes.push('可在方案详情「高级选项」或设置中开启自动切换角色');
      }
    }
    const prefix = silentPrefix || '已应用方案';
    const tailLines = [];
    if (failedSteps.length > 0) tailLines.push(`部分失败：${failedSteps.join('、')}`);
    if (totalSkipped > 0) {
      const detail = skippedLabels.length ? `（${skippedLabels.slice(0, 3).join('、')}${skippedLabels.length > 3 ? '等' : ''}）` : '';
      tailLines.push(`跳过 ${totalSkipped} 项缺失${detail}`);
    }
    for (const n of notes) {
      if (n) tailLines.push(n);
    }
    const toastMsg = tailLines.length
      ? `${prefix}「${snap.name}」\n${tailLines.join('\n')}`
      : `${prefix}「${snap.name}」`;
    if (store) {
      store.activeSnapshotId = failedSteps.length === 0 && opts.trackActiveSnapshot !== false
        && Array.isArray(store.snapshots) && store.snapshots.some(s => s?.id === snap.id) ? snap.id : '';
      persistStore(store);
    }
    notify(toastMsg, failedSteps.length > 0 ? 'warning' : 'success');
    return { ok: failedSteps.length === 0 };
  } catch (err) {
    console.error('[Snapshot] 应用失败', err);
    notify('应用方案失败：' + formatUserError(err, '请稍后重试'), 'error');
    return { ok: false };
  } finally {
    isApplyingSnapshot = false;
  }
}

export async function captureSingleDimension(dim, store) {
  const scope = {
    persona: false,
    worldbooks: false,
    preset: false,
    regex: false,
    api: false,
    [dim]: true,
    ...(dim === 'worldbooks' ? {
      worldbookBindings: store?.settings?.defaultApply?.worldbookBindings === true,
      worldbookStrategies: store?.settings?.defaultApply?.worldbookStrategies === true,
    } : {}),
  };
  const fresh = await captureLiveSnapshot({ name: '__dim__', scope }, store);
  if (!fresh.scope?.[dim]) {
    const reasons = {
      charVersion: '请先关联或选择一张角色卡',
      persona: '当前未检测到可用 User 人设',
      preset: '当前未检测到已加载的预设',
      regex: '酒馆内置正则模块未启用或不可读',
      api: '当前未检测到 API 连接配置',
      reasoning: '当前未启用或未选择推理格式模板',
      theme: '当前未检测到酒馆主题名',
      background: '当前未检测到酒馆背景',
      greeting: '当前对话无法读取开场白索引',
      helperScripts: '未检测到酒馆助手（TavernHelper）',
    };
    return { ok: false, reason: reasons[dim] || '当前酒馆无此项可收录状态' };
  }
  const scopePatch = { [dim]: true };
  if (dim === 'worldbooks') {
    scopePatch.worldbookBindings = !!fresh.scope.worldbookBindings;
    scopePatch.worldbookStrategies = !!fresh.scope.worldbookStrategies;
  }
  return { ok: true, value: fresh[dim], scopePatch };
}

export async function captureWorldbookEntriesForDraft(bookName, captureStrategy = false) {
  const data = await Host.fetchWorldInfoUncached(bookName);
  if (!data?.entries) return null;
  const captured = captureEntryState(data.entries, captureStrategy);
  const names = Object.fromEntries(
    Object.values(data.entries)
      .filter(entry => entry?.uid != null && entry.comment)
      .map(entry => [String(entry.uid), String(entry.comment).slice(0, 140)]),
  );
  const details = await Host.getWorldbookEntries(bookName);
  return {
    toggles: captured.toggles,
    strategies: captureStrategy ? captured.strategies : null,
    names,
    details,
  };
}

let cachedRegexEngine = null;
async function loadStRegexEngine() {
  if (cachedRegexEngine !== null) return cachedRegexEngine;
  try {
    cachedRegexEngine = await import('../../regex/engine.js');
  } catch (_) {
    cachedRegexEngine = false;
  }
  return cachedRegexEngine;
}

function extractCardRegexScripts(rawCharOrDetails) {
  if (!rawCharOrDetails || typeof rawCharOrDetails !== 'object') return [];
  const list = rawCharOrDetails?.data?.extensions?.regex_scripts
    ?? rawCharOrDetails?.extensions?.regex_scripts
    ?? rawCharOrDetails?.regex_scripts
    ?? rawCharOrDetails?.regexScripts;
  return Array.isArray(list) ? list : [];
}

function isHostActiveCharacter(charId) {
  const target = String(charId || '').trim();
  if (!target || !Array.isArray(characters)) return false;
  const ctx = getContext();
  const rawIdx = ctx?.characterId ?? this_chid;
  if (rawIdx === undefined || rawIdx === null || rawIdx === '') return false;
  const idx = Number(rawIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= characters.length) return false;
  const cur = characters[idx];
  if (!cur) return false;
  return String(cur.avatar || '') === target || String(cur.name || '') === target || String(idx) === target;
}

export async function formatGreetingForPreview(rawText, charName = '', opts = {}) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const charId = String(options.charId || '').trim();
  const userName = String(options.userName || Host.getCurrentPersona?.()?.name || '').trim();
  const engine = await loadStRegexEngine();
  const placement = engine?.regex_placement?.AI_OUTPUT ?? 2;

  let cardRegexScripts = [];
  if (charId && (!isHostActiveCharacter(charId) || !engine?.getRegexedString)) {
    if (Array.isArray(options.regexScripts)) {
      cardRegexScripts = options.regexScripts;
    } else {
      const fromList = Array.isArray(characters)
        ? findCharacterByAvatarOrId(characters, charId)
        : null;
      cardRegexScripts = extractCardRegexScripts(fromList);
      if (!cardRegexScripts.length && typeof Host.fetchFullCharacterDetails === 'function') {
        try {
          const fetched = await Host.fetchFullCharacterDetails(charId);
          cardRegexScripts = extractCardRegexScripts(fetched);
        } catch (_) {}
      }
      if (!cardRegexScripts.length && typeof Host.fetchRawCharacterCard === 'function') {
        try {
          const rawCard = await Host.fetchRawCharacterCard(charId);
          cardRegexScripts = extractCardRegexScripts(rawCard);
        } catch (_) {}
      }
    }
  }

  const applyCardRegexFn = (engine && typeof engine.runRegexScript === 'function')
    ? (script, text) => {
        try {
          return engine.runRegexScript(script, text, { characterOverride: charName || undefined });
        } catch (_) {
          return applyRegexScriptFallback(script, text, { charName, userName });
        }
      }
    : (script, text) => applyRegexScriptFallback(script, text, { charName, userName });

  const regexFn = (engine && typeof engine.getRegexedString === 'function')
    ? (text, chName) => engine.getRegexedString(text, placement, { isMarkdown: true, characterOverride: chName || undefined })
    : null;
  const msgFmt = typeof Tavern.messageFormatting === 'function'
    ? Tavern.messageFormatting
    : (typeof globalThis.messageFormatting === 'function' ? globalThis.messageFormatting : null);
  return formatGreetingPreviewSync(rawText, {
    charName,
    userName,
    cardRegexScripts,
    applyCardRegexFn,
    regexFn,
    messageFormattingFn: msgFmt,
  });
}

export function readCurrentChatGreetingState() {
  const msg0 = getContext()?.chat?.[0];
  if (!msg0 || typeof msg0 !== 'object') return { swipeId: 0, swipes: [] };
  const swipes = Array.isArray(msg0.swipes)
    ? msg0.swipes.map(s => String(s ?? ''))
    : (typeof msg0.mes === 'string' ? [msg0.mes] : []);
  const rawIdx = Number(msg0.swipe_id);
  const swipeId = Number.isInteger(rawIdx) && rawIdx >= 0 ? rawIdx : 0;
  return { swipeId, swipes };
}

export async function applyGreetingLoreSchemeLive(bookName, patch, store) {
  return withSchemeLock(() => applyGreetingLoreSchemeUnlocked(bookName, patch, store));
}

async function applyGreetingLoreSchemeUnlocked(bookName, patch, store) {
  if (!bookName || !patch || !patch.target) {
    return { enabledCount: 0, disabledCount: 0, changed: 0 };
  }
  const hasChanges = patch.uidMap && Object.keys(patch.uidMap).length > 0;
  if (!hasChanges) {
    return { enabledCount: 0, disabledCount: 0, changed: 0 };
  }
  // Backup current worldbook entry switches into the rollback stack before applying.
  if (store && typeof store === 'object') {
    const data = await Host.fetchWorldInfoUncached(bookName);
    if (!data?.entries) throw new Error(`世界书「${bookName}」不可用，未应用开场方案`);
    const prevMap = {};
    Object.values(data.entries).forEach(e => {
      if (e?.uid != null) prevMap[String(e.uid)] = !e.disable;
    });
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `套用开场方案前：${patch.target.label}`,
      state: { kind: 'worldbook-toggles', bookName, entries: prevMap },
    });
    persistStore(store);
  }
  const result = await Host.batchToggleWorldbookEntries(bookName, patch.uidMap, { fresh: true });
  return {
    enabledCount: patch.enabledCount || 0,
    disabledCount: patch.disabledCount || 0,
    changed: result.changed,
  };
}

export function listInstalledThemes() {
  const select = document.getElementById('themes');
  const out = [];
  const seen = new Set();
  if (select && select.options) {
    Array.from(select.options).forEach(opt => {
      if (!opt || opt.disabled) return;
      const name = String(opt.value || '').trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      out.push(name);
    });
  }
  const cur = String(power_user?.theme || '').trim();
  if (cur && !seen.has(cur)) out.unshift(cur);
  return out;
}

export function getCurrentHostTheme() {
  const select = document.getElementById('themes');
  return String(power_user?.theme || select?.value || '').trim();
}

export async function listAvailableBackgrounds() {
  let out = [];
  try {
    const res = await fetch('/api/backgrounds/all', { method: 'POST', headers: getRequestHeaders() });
    if (res.ok) {
      const data = await res.json();
      out = parseBackgroundListPayload(data);
    }
  } catch (_) {}
  if (!out.length) {
    const seen = new Set();
    document.querySelectorAll('#bg_menu_content .bg_example[bgfile], #bg_system .bg_example[bgfile]').forEach(el => {
      if (el.id === 'bg_add' || el.classList?.contains('add_bg_but') || el.classList?.contains('bg_upload')) return;
      const bgFile = extractBackgroundFilename(el.getAttribute('bgfile') || el.dataset?.bgfile || '');
      if (!bgFile || seen.has(bgFile)) return;
      seen.add(bgFile);
      const { thumb, full } = buildBackgroundThumbUrls(bgFile);
      out.push({ kind: 'global', name: bgFile, path: full, thumb });
    });
  }
  return out;
}

export async function applyWorldbookLocalSchemeLive(bookName, scheme, store) {
  return withSchemeLock(() => applyWorldbookLocalSchemeUnlocked(bookName, scheme, store));
}

async function applyWorldbookLocalSchemeUnlocked(bookName, scheme, store) {
  if (!bookName || !scheme?.entries) return { changed: 0 };
  const data = await Host.fetchWorldInfoUncached(bookName);
  if (!data?.entries) throw new Error(`世界书「${bookName}」不可用，未应用方案`);
  const prevState = {};
  Object.values(data.entries).forEach(e => {
    if (e?.uid == null) return;
    if (scheme.mode === 'partial' && !Object.hasOwn(scheme.entries, String(e.uid))) return;
    prevState[String(e.uid)] = { disable: !!e.disable, constant: !!e.constant };
  });
  let changed = 0;
  Object.values(data.entries).forEach(e => {
    if (e?.uid == null) return;
    const target = scheme.entries[String(e.uid)];
    if (!target || typeof target !== 'object') return;
    const nextDisable = !!target.disable;
    const nextConstant = !!target.constant;
    if (!!e.disable !== nextDisable || !!e.constant !== nextConstant) {
      e.disable = nextDisable;
      e.constant = nextConstant;
      changed += 1;
    }
  });
  if (changed > 0) {
    await saveWorldInfo(bookName, data, true);
    if (store && typeof store === 'object') {
      store.historyStack = pushHistoryEntry(store.historyStack, {
        label: `应用世界书方案前：${scheme.name}`,
        state: { kind: 'worldbook-local-scheme', bookName, entries: prevState },
      });
      persistStore(store);
    }
  }
  return { changed };
}

export async function applyPresetLocalSchemeLive(presetName, scheme, store) {
  return withSchemeLock(() => applyPresetLocalSchemeUnlocked(presetName, scheme, store));
}

async function applyPresetLocalSchemeUnlocked(presetName, scheme, store) {
  if (presetName !== Host.getLoadedPresetName()) return { changed: 0, skipped: true };
  const oai = getContext()?.chatCompletionSettings;
  if (!oai || !scheme?.prompts) return { changed: 0 };
  const order = pickActivePromptOrder(oai.prompt_order);
  const prevPrompts = {};
  order.forEach(item => {
    if (scheme.mode === 'partial' && !Object.hasOwn(scheme.prompts, String(item.identifier))) return;
    prevPrompts[String(item.identifier)] = !!item.enabled;
  });
  const targetGroups = scheme.groups && typeof scheme.groups === 'object' && !Array.isArray(scheme.groups)
    ? scheme.groups
    : {};
  const prevGroups = {};
  if (Object.keys(targetGroups).length) {
    const liveNorm = Host.getPresetByNameNormalized(presetName);
    const liveGroupsById = liveNorm?.groupsById || {};
    for (const gid of Object.keys(targetGroups)) {
      if (liveGroupsById[gid]) prevGroups[gid] = liveGroupsById[gid].enabled !== false;
    }
  }
  const res = await Host.batchTogglePresetStates(scheme.prompts, targetGroups);
  if (res.changed > 0 && store && typeof store === 'object') {
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `应用预设方案前：${scheme.name}`,
      state: {
        kind: 'preset-local-scheme',
        presetName,
        prompts: prevPrompts,
        ...(Object.keys(prevGroups).length ? { groups: prevGroups } : {}),
      },
    });
    persistStore(store);
  }
  return { changed: res?.changed || 0 };
}

export async function captureCurrentWorldbookComboData() {
  const availableSet = new Set(Array.isArray(world_names) ? world_names : []);
  const globalBooks = Host.getGlobalWorldbooks().filter(b => b && (!availableSet.size || availableSet.has(b)));
  const cw = Host.getCharWorldbooks?.() || {};
  const charPrimary = cw.primary && (!availableSet.size || availableSet.has(cw.primary)) ? cw.primary : '';
  const charAdditional = (Array.isArray(cw.additional) ? cw.additional : [])
    .filter(b => b && b !== charPrimary && (!availableSet.size || availableSet.has(b)));
  const uniqueBooks = Array.from(new Set([
    ...(charPrimary ? [charPrimary] : []),
    ...charAdditional,
    ...globalBooks,
  ]));
  const booksData = {};
  for (const bn of uniqueBooks) {
    try {
      const data = await Host.fetchWorldInfoUncached(bn);
      if (!data?.entries) throw new Error(`世界书「${bn}」不可用，未保存组合`);
      booksData[bn] = Object.values(data.entries)
        .filter(e => e && e.uid != null)
        .map(e => ({
          uid: e.uid,
          name: e.comment || e.name || '',
          disable: !!e.disable,
          constant: !!e.constant,
        }));
    } catch (err) { throw new Error(`读取世界书「${bn}」失败，未保存组合`, { cause: err }); }
  }
  return { globalBooks, charPrimary, charAdditional, booksData };
}

export async function applyWorldbookComboLive(combo, store) {
  return withSchemeLock(() => applyWorldbookComboUnlocked(combo, store));
}

async function applyWorldbookComboUnlocked(combo, store) {
  if (!combo || typeof combo !== 'object') return { ok: false, booksChanged: 0, entriesChanged: 0, skippedBooks: [] };
  const availableSet = new Set(Array.isArray(world_names) ? world_names : []);
  const charId = readCurrentCharInfo().id;
  const canCheckBook = name => !!name && availableSet.has(name);
  if (!Array.isArray(combo.globalBooks)) throw new Error('组合缺少全局世界书列表，已取消应用');

  const prevGlobal = Host.getGlobalWorldbooks();
  const prevCw = Host.getCharWorldbooks?.() || {};
  const prevPrimary = prevCw.primary || '';
  const prevAdditional = Array.isArray(prevCw.additional) ? [...prevCw.additional] : [];

  const targetGlobal = (Array.isArray(combo.globalBooks) ? combo.globalBooks : []).filter(canCheckBook);
  const targetPrimary = canCheckBook(combo.charPrimary) ? combo.charPrimary : '';
  const targetAdditional = (Array.isArray(combo.charAdditional) ? combo.charAdditional : [])
    .filter(b => b !== targetPrimary && canCheckBook(b));

  const targetBooksObj = combo.books && typeof combo.books === 'object' ? combo.books : {};
  const requested = new Set([...combo.globalBooks, combo.charPrimary,
    ...(Array.isArray(combo.charAdditional) ? combo.charAdditional : []), ...Object.keys(targetBooksObj)]);
  const skippedBooks = [...requested].filter(name => name && !canCheckBook(name));
  if (skippedBooks.length) {
    throw new Error(`世界书「${skippedBooks[0]}」已不存在，保留当前挂载`);
  }

  const backupBookNames = Array.from(new Set([
    ...prevGlobal,
    ...(prevPrimary ? [prevPrimary] : []),
    ...prevAdditional,
    ...Object.keys(targetBooksObj).filter(canCheckBook),
  ]));
  const prevWorldbooks = await captureBookSwitches(backupBookNames);
  if (charId !== readCurrentCharInfo().id) throw new Error('角色已切换，已取消组合应用');

  if (store && typeof store === 'object') {
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `应用多书组合前：${combo.name || '未命名组合'}`,
      state: {
        kind: 'worldbook-combo',
        charId,
        globalBooks: prevGlobal,
        charPrimary: prevPrimary,
        charAdditional: prevAdditional,
        worldbooks: prevWorldbooks,
      },
    });
    persistStore(store);
  }

  let booksChanged = 0;
  let failed = false;
  const globalSame = prevGlobal.length === targetGlobal.length && prevGlobal.every((b, i) => b === targetGlobal[i]);
  if (!globalSame) {
    await Host.setGlobalWorldbooks(targetGlobal);
    booksChanged += 1;
  }

  const hasCharOpen = this_chid !== undefined && this_chid !== null && this_chid !== '';
  if (charId !== readCurrentCharInfo().id) throw new Error('角色已切换，已停止组合应用');
  if (hasCharOpen) {
    try {
      if (targetPrimary !== prevPrimary) {
        if (!await Host.setCharPrimaryWorldbook(targetPrimary)) throw new Error('主世界书切换失败');
        booksChanged += 1;
      }
      if (charId !== readCurrentCharInfo().id) throw new Error('角色已切换，已停止组合应用');
      {
        const auxSame = prevAdditional.length === targetAdditional.length && prevAdditional.every((b, i) => b === targetAdditional[i]);
        if (!auxSame) {
          if (!await Host.setCharAdditionalWorldbooks(targetAdditional)) throw new Error('附加书切换失败');
          booksChanged += 1;
        }
      }
    } catch (_) {
      failed = true;
    }
  }

  let entriesChanged = 0;
  for (const [bn, info] of Object.entries(targetBooksObj)) {
    if (!canCheckBook(bn)) continue;
    const entryMap = info?.entries && typeof info.entries === 'object' ? info.entries : info;
    if (!entryMap || typeof entryMap !== 'object') continue;
    try {
      const data = await Host.fetchWorldInfoUncached(bn);
      if (!data?.entries) {
        skippedBooks.push(bn);
        failed = true;
        continue;
      }
      let changed = 0;
      Object.values(data.entries).forEach(e => {
        if (e?.uid == null) return;
        const target = entryMap[String(e.uid)];
        if (!target || typeof target !== 'object') return;
        const nextDisable = !!target.disable;
        const nextConstant = !!target.constant;
        if (!!e.disable !== nextDisable || !!e.constant !== nextConstant) {
          e.disable = nextDisable;
          e.constant = nextConstant;
          changed += 1;
        }
      });
      if (changed > 0) {
        await saveWorldInfo(bn, data, true);
        entriesChanged += changed;
      }
    } catch (_) {
      failed = true;
      skippedBooks.push(bn);
    }
  }

  return { ok: !failed, booksChanged, entriesChanged, skippedBooks: Array.from(new Set(skippedBooks)) };
}

// Keep only the switches needed for rollback. Do not save partial maps on read failure.
async function captureBookSwitches(names) {
  const maps = new Map();
  let failure;
  await runWithConcurrency(names, 2, async name => {
    if (failure) return;
    try {
      const data = await Host.fetchWorldInfoUncached(name);
      if (!data?.entries || typeof data.entries !== 'object') throw new Error(`世界书「${name}」备份失败`);
      const switches = {};
      for (const entry of Object.values(data.entries)) {
        if (entry?.uid != null) switches[String(entry.uid)] = { disable: !!entry.disable, constant: !!entry.constant };
      }
      maps.set(name, switches);
    } catch (err) { failure ||= err; }
  });
  if (failure) throw failure;
  return Object.fromEntries(names.map(name => [name, maps.get(name)]));
}

export async function pushSnapshotHistoryBackup(store, label = '切换方案前', affectedBooks = []) {
  if (!store || typeof store !== 'object') return false;
  try {
    const oai = getContext()?.chatCompletionSettings;
    const order = oai ? pickActivePromptOrder(oai.prompt_order) : [];
    const prompts = {};
    order.forEach(item => {
      prompts[String(item.identifier)] = !!item.enabled;
    });
    const presetName = Host.getLoadedPresetName() || '';
    const personaId = Host.getCurrentPersona?.()?.avatar_id || '';
    const globalBooks = Array.isArray(Host.getGlobalWorldbooks?.()) ? [...Host.getGlobalWorldbooks()] : [];
    const themeName = String(power_user?.theme || '');
    const cw = Host.getCharWorldbooks?.() || {};
    const bookNames = [...new Set([cw.primary, ...(cw.additional || []), ...affectedBooks].filter(Boolean))];
    const worldbooks = await captureBookSwitches(bookNames);
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: String(label || '切换方案前').slice(0, 80),
      fromSnapshotId: store.activeSnapshotId || '',
      fromSnapshotName: Array.isArray(store.snapshots) ? store.snapshots.find(s => s?.id === store.activeSnapshotId)?.name || '' : '',
      personaName: Host.getCurrentPersona?.()?.name || '',
      bookCount: new Set([...globalBooks, ...bookNames]).size,
      state: { kind: 'quick-snapshot', presetName, prompts, worldbooks, personaId, globalBooks, themeName },
    });
    persistStore(store);
    return true;
  } catch (err) {
    console.warn('[Chrono] 历史备份失败', err);
    return false;
  }
}

async function restoreWorldbookEntryMaps(worldbooksObj) {
  if (!worldbooksObj || typeof worldbooksObj !== 'object') return;
  for (const [bn, entries] of Object.entries(worldbooksObj)) {
    const data = await Host.fetchWorldInfoUncached(bn);
    if (!data?.entries) throw new Error('无法读取世界书「' + bn + '」');
    let changed = 0;
    Object.values(data.entries).forEach(e => {
      if (e?.uid == null) return;
      const prev = entries[String(e.uid)];
      if (!prev || typeof prev.disable !== 'boolean' || typeof prev.constant !== 'boolean') return;
      if (!!e.disable !== !!prev.disable || !!e.constant !== !!prev.constant) {
        e.disable = !!prev.disable;
        e.constant = !!prev.constant;
        changed += 1;
      }
    });
    if (changed > 0) {
      await saveWorldInfo(bn, data, true);
    }
  }
}

async function ensurePresetLoadedForRestore(targetPresetName) {
  const target = String(targetPresetName || '').trim();
  if (!target) return true;
  const current = String(Host.getLoadedPresetName?.() || '').trim();
  if (current === target) return true;
  const ok = await Host.selectPresetByName(target);
  if (!ok) return false;
  await new Promise(r => window.setTimeout(r, 100));
  return String(Host.getLoadedPresetName?.() || '').trim() === target;
}

function isRestorableState(state) {
  const map = value => value && typeof value === 'object' && !Array.isArray(value);
  const entryMap = value => map(value) && Object.values(value).every(e =>
    typeof e?.disable === 'boolean' && typeof e.constant === 'boolean');
  const names = list => Array.isArray(list) && list.every(n => typeof n === 'string' && n.trim());
  if (!map(state) || (state.globalBooks != null && !names(state.globalBooks))
    || (state.charAdditional != null && !names(state.charAdditional))
    || (state.prompts != null && (!map(state.prompts) || !Object.values(state.prompts).every(v => typeof v === 'boolean')))
    || (state.worldbooks != null && (!map(state.worldbooks) || !Object.values(state.worldbooks).every(entryMap)))) return false;
  switch (state.kind) {
    case 'worldbook-toggles': return !!state.bookName && map(state.entries) && Object.values(state.entries).every(v => typeof v === 'boolean');
    case 'worldbook-local-scheme': return !!state.bookName && entryMap(state.entries);
    case 'worldbook-combo': return Array.isArray(state.globalBooks) || map(state.worldbooks);
    case 'preset-local-scheme': return !!state.presetName && map(state.prompts);
    case 'quick-snapshot': return Array.isArray(state.globalBooks) || map(state.worldbooks)
      || map(state.prompts) || !!state.personaId || !!state.themeName;
    case 'live-theme': return typeof state.themeName === 'string';
    case 'live-background': return state.background == null || typeof state.background === 'string' || map(state.background);
    case 'live-helper-scripts': return map(state.scripts);
    case 'live-api': return map(state.api);
    default: return false;
  }
}

async function withSchemeLock(apply) {
  if (snapshotBusy()) throw new Error('正在保存或恢复，请稍后重试');
  isApplyingSnapshot = true;
  try {
    return await apply();
  } finally {
    isApplyingSnapshot = false;
  }
}

let historyRestoreInFlight = false;
let isApplyingSnapshot = false;
let isCapturingSnapshot = false;
function snapshotBusy() {
  return historyRestoreInFlight || isApplyingSnapshot || isCapturingSnapshot;
}

export function deleteHistoryEntry(store, entryId) {
  if (snapshotBusy() || !entryId || !Array.isArray(store?.historyStack)
      || !store.historyStack.some(e => e?.id === entryId)) return false;
  store.historyStack = store.historyStack.filter(e => e?.id !== entryId);
  persistStore(store);
  return true;
}

export function clearHistoryStack(store) {
  if (snapshotBusy() || !Array.isArray(store?.historyStack) || !store.historyStack.length) return false;
  store.historyStack = [];
  persistStore(store);
  return true;
}

export async function restoreLastHistoryEntryLive(store) {
  return restoreHistoryEntryById(store, store?.historyStack?.[0]?.id, { keepHistory: false });
}

export async function restoreHistoryEntryById(store, entryId, { keepHistory = true } = {}) {
  if (snapshotBusy()) return { ok: false, busy: true, label: '' };
  historyRestoreInFlight = true;
  try {
    const target = Array.isArray(store?.historyStack) && store.historyStack.find(e => e?.id === entryId);
    if (target) {
      const st = target.state;
      const fail = message => ({ ok: false, label: target.label || '', message });
      if (!isRestorableState(st)) return fail('历史记录损坏或版本不兼容，未恢复');
      const names = [st.bookName, st.charPrimary, ...Object.keys(st.worldbooks || {}),
        ...(Array.isArray(st.charAdditional) ? st.charAdditional : []),
        ...(Array.isArray(st.globalBooks) ? st.globalBooks : [])].filter(Boolean);
      if (names.length) {
        const available = new Set(Host.listWorldbooks());
        const missing = names.find(name => !available.has(name));
        if (missing) return fail('世界书「' + missing + '」已不存在，未恢复');
      }
      if (st.presetName && st.presetName !== Host.getLoadedPresetName() && !Host.listPresets().includes(st.presetName)) {
        return fail('预设「' + st.presetName + '」已不存在，未恢复');
      }
      if (st.kind === 'worldbook-combo' && st.charId && st.charId !== readCurrentCharInfo().id) {
        return fail('当前角色与历史记录不符，请切回原角色');
      }
    }
    return await restoreHistoryEntryUnlocked(store, entryId, keepHistory);
  } finally { historyRestoreInFlight = false; }
}

export async function getCurrentHostBackground() {
  try {
    return await captureTavernBackground(chat_metadata);
  } catch {
    return null;
  }
}

export function applyLiveThemeWithHistory(store, themeName) {
  const before = String(power_user?.theme || '').trim();
  const after = String(themeName || '').trim();
  if (!after || areNormalizedValuesEqual(before, after)) {
    return { ok: true, changed: false, themeName: before };
  }
  const applied = restoreHostTheme(after, power_user, document, saveSettingsDebounced);
  if (!applied) {
    return { ok: false, changed: false, themeName: before, message: `主题「${after}」不可用` };
  }
  if (store && typeof store === 'object') {
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `切换主题：${after}`,
      fromSnapshotId: store.activeSnapshotId || '',
      state: { kind: 'live-theme', themeName: before },
    }, { afterState: { kind: 'live-theme', themeName: after } });
    persistStore(store);
  }
  return { ok: true, changed: true, themeName: after };
}

export async function applyLiveBackgroundWithHistory(store, bg) {
  const before = await getCurrentHostBackground();
  const beforeName = String(before?.name || (typeof before === 'string' ? before : '') || '').trim();
  const afterObj = bg && typeof bg === 'object' ? bg : (typeof bg === 'string' && bg.trim() ? { name: bg.trim() } : null);
  const afterName = String(afterObj?.name || '').trim();
  if (areNormalizedValuesEqual(beforeName, afterName)) {
    return { ok: true, changed: false, background: before };
  }
  const ok = await applyTavernBackground(afterObj, {
    currentChat: readCurrentChatId,
    getMetadata: () => chat_metadata,
    saveMetadata,
    eventSource,
    eventTypes: event_types,
  });
  if (!ok) return { ok: false, changed: false, background: before, message: '背景不可用或无法清空' };
  const appliedBg = await getCurrentHostBackground() || afterObj;
  if (store && typeof store === 'object') {
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: afterName ? `切换背景：${afterName}` : '清空聊天背景',
      fromSnapshotId: store.activeSnapshotId || '',
      state: { kind: 'live-background', background: before },
    }, { afterState: { kind: 'live-background', background: appliedBg } });
    persistStore(store);
  }
  return { ok: true, changed: true, background: appliedBg };
}

export async function applyLiveHelperScriptsWithHistory(store, scope, scriptId, nextEnabled, displayName = '') {
  if (!Host.isTavernHelperAvailable?.()) {
    return { ok: false, unavailable: true, changed: false, message: '未检测到酒馆脚本助手' };
  }
  const sc = scope === 'local' ? 'local' : 'global';
  const id = String(scriptId || '').trim();
  if (!id) return { ok: false, changed: false, message: '脚本 ID 无效' };
  const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
  const before = captureHelperScriptStates(liveCat);
  const curVal = !!before?.[sc]?.[id];
  const nextVal = !!nextEnabled;
  if (areNormalizedValuesEqual(curVal, nextVal)) {
    return { ok: true, changed: false };
  }
  const after = {
    global: { ...(before.global || {}) },
    local: { ...(before.local || {}) },
    names: {
      global: { ...(before.names?.global || {}) },
      local: { ...(before.names?.local || {}) },
    },
  };
  after[sc][id] = nextVal;
  const result = await Host.applyTavernHelperScripts(after);
  if (!result?.changed) return { ok: false, changed: false, message: '未能修改脚本开关' };
  if (store && typeof store === 'object') {
    const labelTitle = String(displayName || before.names?.[sc]?.[id] || id).trim();
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `${nextVal ? '开启' : '关闭'}脚本：${labelTitle}`,
      fromSnapshotId: store.activeSnapshotId || '',
      state: { kind: 'live-helper-scripts', scripts: before },
    }, { afterState: { kind: 'live-helper-scripts', scripts: after } });
    persistStore(store);
  }
  return { ok: true, changed: true };
}

export async function applyLiveHelperScriptsBatchWithHistory(store, scope, scriptIds = [], nextEnabled = true, groupLabel = '') {
  if (!Host.isTavernHelperAvailable?.()) return { ok: false, unavailable: true, changed: false, message: '未检测到酒馆脚本助手' };
  const { before, after, changedCount } = buildScriptGroupBatchPayload(Host.listTavernHelperScripts?.() || { global: [], local: [] }, scope === 'local' ? 'local' : 'global', scriptIds, nextEnabled);
  if (!changedCount) return { ok: true, changed: false, changedCount: 0 };
  const result = await Host.applyTavernHelperScripts(after);
  if (!result?.changed) return { ok: false, changed: false, message: '未能批量修改脚本开关' };
  if (store && typeof store === 'object') {
    store.historyStack = pushHistoryEntry(store.historyStack, { label: `${nextEnabled ? '全开' : '全关'}脚本分组：${String(groupLabel || '未分组').trim()}（${changedCount}）`, fromSnapshotId: store.activeSnapshotId || '', state: { kind: 'live-helper-scripts', scripts: before } }, { afterState: { kind: 'live-helper-scripts', scripts: after } });
    persistStore(store);
  }
  return { ok: true, changed: true, changedCount };
}
export async function applyLiveApiConfigWithHistory(store, nextApi, displayLabel = '') {
  if (!nextApi || typeof nextApi !== 'object') {
    return { ok: false, changed: false, message: '无效的 API 配置' };
  }
  const before = Host.getCurrentApiConfig?.() || null;
  if (before && areNormalizedValuesEqual(before, nextApi)) {
    return { ok: true, changed: false, api: before };
  }
  const result = await Host.applyApiConfig(nextApi);
  if (!result?.applied) return { ok: false, changed: false, api: before, message: 'API 配置不可用' };
  const applied = Host.getCurrentApiConfig?.() || nextApi;
  if (store && typeof store === 'object') {
    const labelTitle = String(displayLabel || nextApi.vaultProfileName || nextApi.profileName || nextApi.model || '自定义配置').trim();
    store.historyStack = pushHistoryEntry(store.historyStack, {
      label: `切换 API：${labelTitle}`,
      fromSnapshotId: store.activeSnapshotId || '',
      state: { kind: 'live-api', api: before },
    }, { afterState: { kind: 'live-api', api: applied } });
    persistStore(store);
  }
  return { ok: true, changed: !areNormalizedValuesEqual(before, applied), api: applied };
}


async function restoreHistoryEntryUnlocked(store, entryId, keepHistory) {
  const stack = Array.isArray(store?.historyStack) ? store.historyStack : [];
  if (!entryId || !stack.length) return { ok: false, label: '' };
  const top = stack.find(e => e?.id === entryId);
  if (!top) return { ok: false, label: '' };
  const st = top?.state;
  if (!st || typeof st !== 'object') {
    return { ok: false, label: top?.label || '' };
  }
  if (keepHistory) {
    const affected = st.bookName ? [st.bookName] : Object.keys(st.worldbooks || {});
    if (!(await pushSnapshotHistoryBackup(store, '回退前的自动备份', affected))) {
      return { ok: false, label: top.label, message: '当前配置备份失败，已取消恢复' };
    }
    // Pin the oldest target before host writes, even if a later write fails.
    if (!store.historyStack.some(e => e?.id === top.id)) {
      store.historyStack = [...store.historyStack.slice(0, MAX_HISTORY_ENTRIES - 1), top];
      persistStore(store);
    }
  }
  if (st.kind === 'worldbook-toggles' && st.bookName && st.entries) {
    const result = await Host.batchToggleWorldbookEntries(st.bookName, st.entries, { fresh: true });
    if (result?.skipped) throw new Error('部分世界书条目已失效，历史记录已保留');
  } else if (st.kind === 'worldbook-local-scheme' && st.bookName && st.entries) {
    await restoreWorldbookEntryMaps({ [st.bookName]: st.entries });
  } else if (st.kind === 'worldbook-combo') {
    if (Array.isArray(st.globalBooks)) {
      await Host.setGlobalWorldbooks(st.globalBooks);
    }
    const currentChar = readCurrentCharInfo().id;
    if (st.charId && st.charId !== currentChar) throw new Error('角色已切换，已停止恢复');
    if (currentChar && st.charId !== '') {
      if (st.charPrimary !== undefined && !await Host.setCharPrimaryWorldbook(st.charPrimary)) {
        throw new Error('恢复角色主世界书失败');
      }
      if (Array.isArray(st.charAdditional) && !await Host.setCharAdditionalWorldbooks(st.charAdditional)) {
        throw new Error('恢复角色附加书失败');
      }
    }
    await restoreWorldbookEntryMaps(st.worldbooks);
  } else if (st.kind === 'preset-local-scheme' && st.prompts) {
    const presetReady = await ensurePresetLoadedForRestore(st.presetName);
    if (!presetReady) {
      throw new Error(`原预设「${st.presetName}」不可用，已跳过预设开关回溯以防串改`);
    } else {
      await Host.batchTogglePresetStates(st.prompts, st.groups || {});
    }
  } else if (st.kind === 'quick-snapshot') {
    if (st.presetName || (st.prompts && Object.keys(st.prompts).length)) {
      const presetReady = await ensurePresetLoadedForRestore(st.presetName);
      if (!presetReady) {
        throw new Error(`原预设「${st.presetName}」不可用，已跳过预设开关回溯以防串改`);
      } else {
        if (st.prompts) await Host.batchTogglePresetStates(st.prompts, {});
      }
    }
    if (Array.isArray(st.globalBooks)) {
      await Host.setGlobalWorldbooks(st.globalBooks);
    }
    if (st.personaId && st.personaId !== Host.getCurrentPersona?.()?.avatar_id) {
      if (!await Host.switchPersona(st.personaId)) throw new Error('原人设不可用');
    }
    if (st.themeName && st.themeName !== String(power_user?.theme || '')) {
      if (!restoreHostTheme(st.themeName, power_user, document, saveSettingsDebounced)) throw new Error('原主题不可用');
    }
    await restoreWorldbookEntryMaps(st.worldbooks);
  } else if (st.kind === 'live-theme') {
    const targetTheme = String(st.themeName || '').trim();
    if (targetTheme && targetTheme !== String(power_user?.theme || '').trim()) {
      if (!restoreHostTheme(targetTheme, power_user, document, saveSettingsDebounced)) {
        throw new Error(`原主题「${targetTheme}」不可用`);
      }
    }
  } else if (st.kind === 'live-background') {
    const restored = await applyTavernBackground(st.background || null, {
      currentChat: readCurrentChatId,
      getMetadata: () => chat_metadata,
      saveMetadata,
      eventSource,
      eventTypes: event_types,
    });
    if (!restored) throw new Error('原背景不可用，未撤回');
  } else if (st.kind === 'live-helper-scripts' && st.scripts) {
    if (!Host.isTavernHelperAvailable?.()) {
      throw new Error('酒馆脚本助手未启用，无法恢复脚本开关');
    }
    await Host.applyTavernHelperScripts(st.scripts);
  } else if (st.kind === 'live-api' && st.api) {
    await Host.applyApiConfig(st.api);
  }
  if (!keepHistory) store.historyStack = (store.historyStack || []).filter(e => e?.id !== entryId);
  const source = top.fromSnapshotId || '';
  store.activeSnapshotId = Array.isArray(store.snapshots) && !store.snapshots.some(s => s?.id === source) ? '' : source;
  persistStore(store);
  const message = source && !store.activeSnapshotId ? '已恢复历史配置，原方案已删除，未关联方案' : '';
  return { ok: true, message, label: top.label || '上一步', kind: st.kind || '' };
}
