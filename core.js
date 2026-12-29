import { resolveSnapshotSortDefault } from './home-batch2-helpers.js';
import { DEFAULT_PAGE_SIZE } from './pagination.js';
// Pure core logic for 快照管家 (Native SillyTavern Extension v1.0.0)
// Zero DOM / host dependencies — 100% unit-testable in Node ESM.

import { presetGroupLayout } from './group-compat.js';
import { BALL_DEFAULT_SIZE, normalizeBallPosition, normalizeBallSize, normalizeLauncherMode } from './floating-panel.js';
import { sanitizeSnapshotAvatars, sanitizeWardrobeList } from './avatar-wardrobe.js';
import { normalizeSnapshotCharVersion, sanitizeActiveCharVersionsMap, sanitizeCharVersionsMap } from './char-versions.js';
import { sanitizeHistoryStack, sanitizeTimelinesMap } from './timelines.js';
import { sanitizeHelperScriptsPayload } from './tavern-helper-scripts.js';
import { sanitizePresetSchemesMap, sanitizeWorldbookCombosList, sanitizeWorldbookSchemesMap } from './local-entry-schemes.js';
import { normalizeDefaultOpenMode, normalizeLastPanelMode, normalizeQuickSwitcherPos, normalizeQuickSwitcherSize } from './quick-switcher-model.js';

export const APP_VERSION = '1.0.0';

export function clampHandleY(ratio, fallback = 0.38) {
  const n = Number(ratio);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(0.92, Math.max(0.06, n));
}

export function computeHandleTopPx(ratio, viewportH, handleH = 46) {
  const vh = Number.isFinite(Number(viewportH)) && Number(viewportH) > 0 ? Number(viewportH) : 780;
  const hh = Number.isFinite(Number(handleH)) && Number(handleH) > 0 ? Number(handleH) : 46;
  const r = clampHandleY(ratio);
  const minTop = 12;
  const maxTop = Math.max(minTop, Math.round(vh - hh - 12));
  return Math.round(Math.min(maxTop, Math.max(minTop, vh * r - hh / 2)));
}

export function uid(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

export function normalizeText(str) {
  return String(str || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').toLowerCase();
}

export function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createEmptyStore() {
  return {
    version: 1,
    settings: {
      autoApplyBindings: true,
      showHandle: true,
      launcherMode: 'ball',
      ballPosition: null,
      ballSize: BALL_DEFAULT_SIZE,
      ballSnap: true,
      defaultOpenMode: 'remember',
      lastPanelMode: '',
      entryPrefGuided: false,
      quickSwitcherPos: null,
      quickSwitcherSize: null,
      handleSide: 'left',
      handleY: 0.38,
      showNativeCharBar: true,
      showNativeUserTagBar: true,
      showNativePersonaBar: true,
      showGreetingLoreHint: true,
      showHeaderCat: true,
      wbSort: 'custom',
      presetGroupsDefaultCollapsed: true,
      defaultSnapshotScope: {
        charVersion: true,
        persona: true,
        worldbooks: true,
        preset: true,
        regex: true,
        api: true,
        reasoning: true,
      },
      customSceneTags: [],
      // 应用快照时自由挂在身上的全局世界书怎么处理：ask=每次问，merge=保留，replace=按快照覆盖
      globalBooksMode: 'ask',
      // 应用快照时角色主书/附加书/聊天书这些“挂载关系”怎么处理：ask=每次问，restore=按快照恢复，keep=不动
      bindingRestoreMode: 'ask',
      pinnedWorldbooks: [],
      pageSize: 25,
      userPageSize: 10,
      tempAvatars: { char: {}, user: {} },
      skin: null,
    },
    personaVersions: {},
    personaTags: [],
    personaMeta: {},
    personaTrash: [],
    charTags: [],
    charMeta: {},
    charVersions: {},
    activeCharVersions: {},
    timelines: {},
    historyStack: [],
    activeSnapshotId: '',
    worldbookSchemes: {},
    worldbookCombos: [],
    presetSchemes: {},
    snapshots: [],
    avatarWardrobe: [],
    migrationBackup: null,
    bindings: {
      chats: {},
      chatChars: {},
      characters: {},
    },
  };
}

export function sanitizePlainMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  Object.keys(obj).forEach(k => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    out[k] = obj[k];
  });
  return out;
}

export function sanitizeBoolMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  Object.keys(obj).forEach(k => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    if (typeof obj[k] === 'boolean') out[k] = obj[k];
  });
  return out;
}

export function sanitizeTagList(arr, maxCount = 40, maxLen = 24) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < arr.length && out.length < maxCount; i++) {
    const clean = String(arr[i] == null ? '' : arr[i]).trim().slice(0, maxLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function sanitizeStringMap(obj, maxLen = 80) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  Object.keys(obj).forEach(k => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    if (typeof obj[k] === 'string') {
      const v = obj[k].trim().slice(0, maxLen);
      if (v) out[k] = v;
    }
  });
  return out;
}

export function sanitizeStore(raw) {
  const base = createEmptyStore();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  base.settings.autoApplyBindings = st.autoApplyBindings !== false;
  base.settings.launcherMode = normalizeLauncherMode(st.launcherMode, st.showHandle !== false);
  base.settings.ballPosition = normalizeBallPosition(st.ballPosition);
  base.settings.ballSize = normalizeBallSize(st.ballSize);
  base.settings.ballSnap = st.ballSnap !== false;
  base.settings.defaultOpenMode = normalizeDefaultOpenMode(st.defaultOpenMode);
  base.settings.lastPanelMode = normalizeLastPanelMode(st.lastPanelMode);
  base.settings.entryPrefGuided = st.entryPrefGuided === true;
  base.settings.quickSwitcherPos = normalizeQuickSwitcherPos(st.quickSwitcherPos);
  base.settings.quickSwitcherSize = normalizeQuickSwitcherSize(st.quickSwitcherSize);
  base.settings.quickSwitcherClickMode = st.quickSwitcherClickMode === 'preview' ? 'preview' : 'apply';
  base.settings.showHandle = base.settings.launcherMode !== 'hidden';
  base.settings.handleSide = st.handleSide === 'right' ? 'right' : 'left';
  base.settings.handleY = clampHandleY(st.handleY, 0.38);
  base.settings.showNativeCharBar = st.showNativeCharBar !== false;
  base.settings.showNativeUserTagBar = st.showNativeUserTagBar !== false;
  base.settings.showNativePersonaBar = st.showNativePersonaBar !== false;
  const ecoRaw = st.ecosystem && typeof st.ecosystem === 'object' ? st.ecosystem : {};
  base.settings.ecosystem = {
    wbSource: ['auto', 'wbo', 'st_mate', 'default'].includes(ecoRaw.wbSource) ? ecoRaw.wbSource : 'auto',
    themeSource: ['auto', 'theme_mgr', 'st_mate', 'default'].includes(ecoRaw.themeSource) ? ecoRaw.themeSource : 'auto',
    apiVaultEnabled: ecoRaw.apiVaultEnabled !== false,
  };
  base.settings.showGreetingLoreHint = st.showGreetingLoreHint !== false;
  base.settings.showHeaderCat = st.showHeaderCat !== false;
  base.settings.wbSort = ['custom', 'orderDesc', 'orderAsc', 'titleAsc', 'enabledFirst'].includes(st.wbSort)
    ? st.wbSort
    : 'custom';
  base.settings.presetGroupsDefaultCollapsed = st.presetGroupsDefaultCollapsed !== false;
  const ds = st.defaultSnapshotScope && typeof st.defaultSnapshotScope === 'object' ? st.defaultSnapshotScope : {};
  base.settings.defaultSnapshotScope = {
    charVersion: ds.charVersion !== false,
    persona: ds.persona !== false,
    worldbooks: ds.worldbooks !== false,
    preset: ds.preset !== false,
    regex: ds.regex !== false,
    api: ds.api !== false,
    reasoning: ds.reasoning !== false,
    ...(ds.theme === true ? { theme: true } : {}),
    ...(ds.background === true ? { background: true } : {}),
    ...(ds.greeting === true ? { greeting: true } : {}),
    ...(ds.worldbookBindings === true ? { worldbookBindings: true } : {}),
    ...(ds.worldbookStrategies === true ? { worldbookStrategies: true } : {}),
  };
  base.settings.customSceneTags = sanitizeTagList(st.customSceneTags, 30, 16)
    .filter(t => !SNAPSHOT_ROUTES.includes(t));
  base.settings.defaultApply = Object.fromEntries(['switchCharacter', 'worldbookBindings', 'worldbookStrategies']
    .filter(key => typeof st.defaultApply?.[key] === 'boolean').map(key => [key, st.defaultApply[key]]));
  base.settings.globalBooksMode = ['ask', 'merge', 'replace'].includes(st.globalBooksMode) ? st.globalBooksMode : 'ask';
  base.settings.bindingRestoreMode = ['ask', 'restore', 'keep'].includes(st.bindingRestoreMode) ? st.bindingRestoreMode : 'ask';
  base.settings.pinnedWorldbooks = Array.isArray(st.pinnedWorldbooks)
    ? Array.from(new Set(st.pinnedWorldbooks.map(x => String(x || '').trim()).filter(Boolean)))
    : [];
  const rawPageSize = Number(st.pageSize);
  base.settings.pageSize = rawPageSize === 12 ? 15
    : rawPageSize === 24 ? 25
    : ([5, 10, 15, 25, 50].includes(rawPageSize) ? rawPageSize : 25);
  const rawUserPageSize = Number(st.userPageSize);
  if ([5, 10, 15, 25, 50].includes(rawUserPageSize)) {
    base.settings.userPageSize = rawUserPageSize;
  }
  base.settings.snapshotSort = resolveSnapshotSortDefault(raw);
  base.settings.snapSortBy = base.settings.snapshotSort;
  base.settings.snapshotPinnedFirst = st.snapshotPinnedFirst !== false;
  const cleanTempSlotMap = rawMap => {
    const out = {};
    const src = sanitizePlainMap(rawMap);
    Object.keys(src).forEach(k => {
      const it = src[k];
      if (!it || typeof it !== 'object') return;
      const blobKey = String(it.blobKey || '').trim().slice(0, 140);
      if (!blobKey) return;
      out[String(k).slice(0, 180)] = {
        blobKey,
        name: String(it.name || '').trim().slice(0, 60),
      };
    });
    return out;
  };
  base.settings.tempAvatars = {
    char: cleanTempSlotMap(st.tempAvatars?.char),
    user: cleanTempSlotMap(st.tempAvatars?.user),
  };
  base.settings.skin = st.skin && typeof st.skin === 'object' && !Array.isArray(st.skin)
    ? sanitizePlainMap(st.skin)
    : null;

  const pvRaw = sanitizePlainMap(raw.personaVersions);
  Object.keys(pvRaw).forEach(avatarId => {
    const list = Array.isArray(pvRaw[avatarId]) ? pvRaw[avatarId] : [];
    const cleanList = list
      .filter(v => v && typeof v === 'object')
      .map(v => ({
        id: String(v.id || uid('pv')),
        name: normalizePersonaVersionName(v.name),
        displayName: typeof v.displayName === 'string' ? v.displayName.trim().slice(0, 60) : '',
        description: String(v.description || ''),
        lorebook: typeof v.lorebook === 'string' ? v.lorebook : '',
        updatedAt: Number(v.updatedAt) || Date.now(),
      }));
    if (cleanList.length) base.personaVersions[avatarId] = cleanList;
  });

  base.personaTags = sanitizeTagList(raw.personaTags, 40, 24);
  const pMetaRaw = sanitizePlainMap(raw.personaMeta);
  Object.keys(pMetaRaw).forEach(aid => {
    const m = pMetaRaw[aid];
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const tags = sanitizeTagList(m.tags, 20, 24);
    const locked = !!m.locked;
    if (tags.length || locked) {
      base.personaMeta[aid] = { tags, locked };
    }
  });

  if (Array.isArray(raw.personaTrash)) {
    base.personaTrash = raw.personaTrash
      .filter(it => it && typeof it === 'object')
      .slice(0, 50)
      .map(it => ({
        id: String(it.id || uid('ptrash')).slice(0, 80),
        avatarId: String(it.avatarId || '').slice(0, 120),
        name: String(it.name || '未命名 User').slice(0, 60),
        description: String(it.description || ''),
        lorebook: typeof it.lorebook === 'string' ? it.lorebook : '',
        tags: sanitizeTagList(it.tags, 20, 24),
        deletedAt: Number(it.deletedAt) || Date.now(),
      }));
  }

  base.charTags = sanitizeTagList(raw.charTags, 40, 24);
  base.charVersions = sanitizeCharVersionsMap(raw.charVersions);
  base.activeCharVersions = sanitizeActiveCharVersionsMap(raw.activeCharVersions);
  base.timelines = sanitizeTimelinesMap(raw.timelines);
  base.historyStack = sanitizeHistoryStack(raw.historyStack);
  base.activeSnapshotId = typeof raw.activeSnapshotId === 'string' ? raw.activeSnapshotId.trim().slice(0, 64) : '';
  base.worldbookSchemes = sanitizeWorldbookSchemesMap(raw.worldbookSchemes);
  base.worldbookCombos = sanitizeWorldbookCombosList(raw.worldbookCombos);
  base.presetSchemes = sanitizePresetSchemesMap(raw.presetSchemes);
  const cMetaRaw = sanitizePlainMap(raw.charMeta);
  Object.keys(cMetaRaw).forEach(cid => {
    const m = cMetaRaw[cid];
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const series = String(m.series || '').trim().slice(0, 40);
    const versionLabel = String(m.versionLabel || '').trim().slice(0, 24);
    const note = String(m.note || '').trim().slice(0, 100);
    const tags = sanitizeTagList(m.tags, 20, 24);
    if (series || versionLabel || note || tags.length) {
      base.charMeta[cid] = { series, versionLabel, note, tags };
    }
  });

  if (Array.isArray(raw.snapshots)) {
    base.snapshots = raw.snapshots
      .filter(s => s && typeof s === 'object' && typeof s.name === 'string')
      .map(s => {
        const sc = s.scope && typeof s.scope === 'object' ? s.scope : {};
        const wbRaw = s.worldbooks && typeof s.worldbooks === 'object' ? s.worldbooks : null;
        let cleanWb = null;
        if (wbRaw) {
          const entriesOut = {};
          const eMap = sanitizePlainMap(wbRaw.entries);
          Object.keys(eMap).forEach(bk => {
            entriesOut[bk] = sanitizeBoolMap(eMap[bk]);
          });
          const normBookList = arr => Array.from(new Set(arr.map(x => String(x || '').trim()).filter(Boolean)));
          cleanWb = {
            global: Array.isArray(wbRaw.global) ? normBookList(wbRaw.global) : null,
            char: wbRaw.char && typeof wbRaw.char === 'object'
              ? {
                  primary: wbRaw.char.primary ? String(wbRaw.char.primary) : null,
                  additional: Array.isArray(wbRaw.char.additional) ? normBookList(wbRaw.char.additional) : [],
                }
              : null,
            chat: typeof wbRaw.chat === 'string' ? wbRaw.chat : null,
            entries: entriesOut,
            ...(wbRaw.entryNames ? { entryNames: Object.fromEntries(Object.entries(sanitizePlainMap(wbRaw.entryNames))
              .map(([book, names]) => [book, sanitizeStringMap(names, 140)])) } : {}),
            ...(typeof wbRaw.persona?.avatarId === 'string' && typeof wbRaw.persona?.book === 'string'
              ? { persona: { avatarId: wbRaw.persona.avatarId, book: wbRaw.persona.book } }
              : {}),
            ...(sc.worldbookStrategies === true ? {
              strategies: Object.fromEntries(Object.entries(sanitizePlainMap(wbRaw.strategies))
                .map(([book, modes]) => [book, Object.fromEntries(Object.entries(sanitizePlainMap(modes))
                  .filter(([, mode]) => ['selective', 'constant', 'vectorized'].includes(mode)))])),
            } : {}),
            deletedBooks: Array.isArray(wbRaw.deletedBooks)
              ? normBookList(wbRaw.deletedBooks)
              : [],
          };
        }
        const prRaw = s.preset && typeof s.preset === 'object' ? s.preset : null;
        const rgRaw = s.regex && typeof s.regex === 'object' ? s.regex : null;
        const psRaw = s.persona && typeof s.persona === 'object' ? s.persona : null;
        const apiRaw = s.api && typeof s.api === 'object' ? s.api : null;
        const reasoning = typeof s.reasoning === 'string' ? s.reasoning.trim().slice(0, 200) : '';
        const theme = typeof s.theme === 'string' ? s.theme.trim().slice(0, 200) : (typeof s.themeName === 'string' ? s.themeName.trim().slice(0, 200) : '');
        const bg = s.background;
        const background = typeof bg?.name === 'string' && bg.name && ['global', 'chat'].includes(bg.kind)
          ? { kind: bg.kind, name: bg.name.slice(0, 250), ...(bg.kind === 'chat' && typeof bg.path === 'string' ? { path: bg.path.slice(0, 700) } : {}) }
          : null;
        const avatars = sanitizeSnapshotAvatars(s.avatars);
        const charVersion = normalizeSnapshotCharVersion(s.charVersion);
        const helperScripts = sanitizeHelperScriptsPayload(s.helperScripts);
        const greeting = Number.isInteger(s.greeting) && s.greeting >= 0 ? s.greeting : null;
        return {
          id: String(s.id || uid('snap')),
          name: String(s.name || '未命名方案').slice(0, 60),
          group: String(s.group || '').trim().slice(0, 30),
          note: String(s.note || '').trim().slice(0, 120),
          charId: String(s.charId || '').trim().slice(0, 120),
          charName: String(s.charName || '').trim().slice(0, 80),
          ...(s.charAvatar ? { charAvatar: String(s.charAvatar).slice(0, 200) } : {}),
          ...(s.starred ? { starred: true } : {}),
          ...(typeof s.switchCharacter === 'boolean' ? { switchCharacter: s.switchCharacter } : {}),
          ...(Number(s.createdAt) ? { createdAt: Number(s.createdAt) } : {}),
          ...(Number(s.lastUsedAt) ? { lastUsedAt: Number(s.lastUsedAt) } : {}),
          updatedAt: Number(s.updatedAt) || Date.now(),
          scope: (() => {
            const hasExplicitChar = typeof sc.charWorldbooks === 'boolean';
            const hasExplicitGlobal = typeof sc.globalWorldbooks === 'boolean';
            const wbCompat = sc.worldbooks !== false && !!cleanWb;
            const charWb = hasExplicitChar ? (sc.charWorldbooks && !!cleanWb) : wbCompat;
            const globalWb = hasExplicitGlobal ? (sc.globalWorldbooks && !!cleanWb) : wbCompat;
            const anyWb = (hasExplicitChar || hasExplicitGlobal) ? ((charWb || globalWb) && !!cleanWb) : wbCompat;
            return {
              persona: sc.persona !== false && !!psRaw,
              worldbooks: anyWb,
              ...(hasExplicitChar ? { charWorldbooks: charWb } : {}),
              ...(hasExplicitGlobal ? { globalWorldbooks: globalWb } : {}),
              preset: sc.preset !== false && !!prRaw,
              regex: sc.regex !== false && !!rgRaw,
              api: sc.api !== false && !!apiRaw,
              ...(charVersion ? { charVersion: sc.charVersion !== false } : {}),
              ...(reasoning ? { reasoning: sc.reasoning !== false } : {}),
              ...(theme ? { theme: sc.theme !== false } : {}),
              ...(background ? { background: sc.background !== false } : {}),
              ...(avatars ? { avatars: sc.avatars !== false } : {}),
              ...(helperScripts ? { helperScripts: sc.helperScripts !== false } : {}),
              ...(greeting !== null ? { greeting: sc.greeting !== false } : {}),
              ...(cleanWb && anyWb && sc.worldbookBindings === true ? { worldbookBindings: true } : {}),
              ...(cleanWb && anyWb && sc.worldbookStrategies === true ? { worldbookStrategies: true } : {}),
            };
          })(),
          ...(reasoning ? { reasoning } : {}),
          ...(theme ? { theme } : {}),
          ...(background ? { background } : {}),
          ...(avatars ? { avatars } : {}),
          ...(charVersion ? { charVersion } : {}),
          ...(helperScripts ? { helperScripts } : {}),
          ...(greeting !== null ? { greeting } : {}),
          persona: psRaw
            ? {
                avatarId: String(psRaw.avatarId || ''),
                name: String(psRaw.name || ''),
                versionId: psRaw.versionId ? String(psRaw.versionId) : '',
                versionName: psRaw.versionName ? String(psRaw.versionName) : '',
                description: typeof psRaw.description === 'string' ? psRaw.description : '',
                lorebook: typeof psRaw.lorebook === 'string' ? psRaw.lorebook : '',
              }
            : null,
          worldbooks: cleanWb,
          preset: prRaw
            ? {
                name: String(prRaw.name || ''),
                prompts: sanitizeBoolMap(prRaw.prompts),
                groups: sanitizeBoolMap(prRaw.groups),
                promptNames: sanitizeStringMap(prRaw.promptNames, 80),
                groupNames: sanitizeStringMap(prRaw.groupNames, 60),
              }
            : null,
          regex: rgRaw
            ? {
                global: sanitizeBoolMap(rgRaw.global),
                character: sanitizeBoolMap(rgRaw.character),
                preset: sanitizeBoolMap(rgRaw.preset),
                ...(typeof rgRaw.characterSource?.id === 'string' && rgRaw.characterSource.id.trim()
                  ? { characterSource: {
                      id: rgRaw.characterSource.id.trim().slice(0, 120),
                      name: String(rgRaw.characterSource.name || '').trim().slice(0, 80),
                    } }
                  : {}),
                ...(rgRaw.names && typeof rgRaw.names === 'object' && !Array.isArray(rgRaw.names)
                  ? {
                      names: {
                        global: sanitizeStringMap(rgRaw.names.global, 100),
                        character: sanitizeStringMap(rgRaw.names.character, 100),
                        preset: sanitizeStringMap(rgRaw.names.preset, 100),
                      },
                    }
                  : {}),
              }
            : null,
          api: apiRaw
            ? {
                profileId: String(apiRaw.profileId || '').trim().slice(0, 120),
                profileName: String(apiRaw.profileName || '').trim().slice(0, 80),
                vaultProfileId: String(apiRaw.vaultProfileId || '').trim().slice(0, 120),
                vaultProfileName: String(apiRaw.vaultProfileName || '').trim().slice(0, 80),
                source: String(apiRaw.source || '').trim().slice(0, 60),
                model: String(apiRaw.model || '').trim().slice(0, 120),
                customUrl: String(apiRaw.customUrl || '').trim().slice(0, 240),
              }
            : null,
        };
      });
  }

  base.avatarWardrobe = sanitizeWardrobeList(raw.avatarWardrobe);

  const bd = raw.bindings && typeof raw.bindings === 'object' ? raw.bindings : {};
  const validIds = new Set(base.snapshots.map(s => s.id));
  if (!validIds.has(base.activeSnapshotId)) base.activeSnapshotId = '';
  const chatsMap = sanitizePlainMap(bd.chats);
  Object.keys(chatsMap).forEach(k => {
    const v = String(chatsMap[k] || '');
    if (v && validIds.has(v)) base.bindings.chats[k] = v;
  });
  const chatCharsMap = sanitizePlainMap(bd.chatChars);
  Object.keys(chatCharsMap).forEach(k => {
    const v = String(chatCharsMap[k] || '').trim().slice(0, 120);
    if (v && base.bindings.chats[k]) base.bindings.chatChars[k] = v;
  });
  const charsMap = sanitizePlainMap(bd.characters);
  Object.keys(charsMap).forEach(k => {
    const v = String(charsMap[k] || '');
    if (v && validIds.has(v)) base.bindings.characters[k] = v;
  });

  const backup = raw.migrationBackup;
  if (backup && ['preset', 'character'].includes(backup.mode)
      && Array.isArray(backup.before) && Array.isArray(backup.after)) {
    const before = sanitizeStore({ snapshots: backup.before }).snapshots;
    const after = sanitizeStore({ snapshots: backup.after }).snapshots;
    const bindings = (Array.isArray(backup.bindings) ? backup.bindings : [])
      .filter(item => item && typeof item.charId === 'string' && item.charId
        && !['__proto__', 'constructor', 'prototype'].includes(item.charId))
      .map(item => ({
        charId: item.charId,
        before: typeof item.before === 'string' ? item.before : '',
        after: typeof item.after === 'string' ? item.after : '',
      }));
    if (before.length && after.length) base.migrationBackup = { name: '迁移前方案备份', mode: backup.mode, before, after, bindings };
  }

  return base;
}

export function exportStoreJson(store) {
  return JSON.stringify({
    format: 'snapshot-ext-v1',
    version: 1,
    exportedAt: Date.now(),
    data: sanitizeStore(store),
  }, null, 2);
}

function countMapArrayItems(mapObj) {
  if (!mapObj || typeof mapObj !== 'object') return 0;
  let total = 0;
  for (const list of Object.values(mapObj)) {
    if (Array.isArray(list)) total += list.length;
  }
  return total;
}

export function inspectImportJson(rawText) {
  let parsed;
  try { parsed = JSON.parse(String(rawText || '')); } catch (_) {
    throw new Error('JSON 格式无效，请检查文件内容');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('备份文件结构无效');
  }
  let store = null;
  let exportedAt = 0;
  if (parsed.format === 'snapshot-ext-v1' && parsed.data) {
    store = sanitizeStore(parsed.data);
    exportedAt = Number(parsed.exportedAt) || 0;
  } else if (parsed.version === 1 && (Array.isArray(parsed.snapshots) || parsed.personaVersions)) {
    store = sanitizeStore(parsed);
    exportedAt = Number(parsed.exportedAt) || 0;
  } else {
    throw new Error('不是时匣 · Curio 导出的备份文件');
  }
  return {
    store,
    meta: {
      exportedAt,
      snapshotCount: Array.isArray(store.snapshots) ? store.snapshots.length : 0,
      personaVersionCount: countMapArrayItems(store.personaVersions),
      charVersionCount: countMapArrayItems(store.charVersions),
      timelineCount: countMapArrayItems(store.timelines),
      worldbookComboCount: Array.isArray(store.worldbookCombos) ? store.worldbookCombos.length : 0,
    },
  };
}

function mergeArrayById(existingList = [], incomingList = []) {
  const byId = new Map();
  const order = [];
  for (const item of Array.isArray(existingList) ? existingList : []) {
    const id = item && typeof item === 'object' ? String(item.id || '') : '';
    if (!id) continue;
    byId.set(id, item);
    order.push(id);
  }
  for (const item of Array.isArray(incomingList) ? incomingList : []) {
    const id = item && typeof item === 'object' ? String(item.id || '') : '';
    if (!id) continue;
    if (!byId.has(id)) {
      byId.set(id, item);
      order.push(id);
    } else {
      const prev = byId.get(id);
      const prevTs = Number(prev?.updatedAt || prev?.createdAt || 0);
      const nextTs = Number(item?.updatedAt || item?.createdAt || 0);
      if (nextTs >= prevTs) byId.set(id, item);
    }
  }
  return order.map(id => byId.get(id));
}

function mergeMapOfArraysById(existingMap = {}, incomingMap = {}) {
  const out = {};
  const keys = new Set([
    ...Object.keys(existingMap && typeof existingMap === 'object' ? existingMap : {}),
    ...Object.keys(incomingMap && typeof incomingMap === 'object' ? incomingMap : {}),
  ]);
  for (const k of keys) {
    out[k] = mergeArrayById(existingMap?.[k], incomingMap?.[k]);
  }
  return out;
}

export function mergeStores(existingStore, incomingStore) {
  const base = sanitizeStore(existingStore);
  const inc = sanitizeStore(incomingStore);
  return sanitizeStore({
    ...base,
    snapshots: mergeArrayById(base.snapshots, inc.snapshots),
    worldbookCombos: mergeArrayById(base.worldbookCombos, inc.worldbookCombos),
    avatarWardrobe: mergeArrayById(base.avatarWardrobe, inc.avatarWardrobe),
    personaTrash: mergeArrayById(base.personaTrash, inc.personaTrash),
    personaVersions: mergeMapOfArraysById(base.personaVersions, inc.personaVersions),
    charVersions: mergeMapOfArraysById(base.charVersions, inc.charVersions),
    timelines: mergeMapOfArraysById(base.timelines, inc.timelines),
    worldbookSchemes: mergeMapOfArraysById(base.worldbookSchemes, inc.worldbookSchemes),
    presetSchemes: mergeMapOfArraysById(base.presetSchemes, inc.presetSchemes),
    personaMeta: { ...(inc.personaMeta || {}), ...(base.personaMeta || {}) },
    charMeta: { ...(inc.charMeta || {}), ...(base.charMeta || {}) },
    bindings: {
      chats: { ...(inc.bindings?.chats || {}), ...(base.bindings?.chats || {}) },
      chatChars: { ...(inc.bindings?.chatChars || {}), ...(base.bindings?.chatChars || {}) },
      characters: { ...(inc.bindings?.characters || {}), ...(base.bindings?.characters || {}) },
    },
    activeCharVersions: { ...(inc.activeCharVersions || {}), ...(base.activeCharVersions || {}) },
    personaTags: Array.from(new Set([...(base.personaTags || []), ...(inc.personaTags || [])])),
    charTags: Array.from(new Set([...(base.charTags || []), ...(inc.charTags || [])])),
    historyStack: base.historyStack,
    settings: base.settings,
  });
}

export function parseImportJson(rawText) {
  return inspectImportJson(rawText).store;
}

// =========================
// Native SillyTavern Preset & Prompt Group Normalization
// =========================

export function pickActivePromptOrder(promptOrderArr) {
  if (!Array.isArray(promptOrderArr) || !promptOrderArr.length) return [];
  // Prefer SillyTavern's default chat-completion order block (character_id === 100001)
  const block = promptOrderArr.find(b => b && b.character_id === 100001 && Array.isArray(b.order))
    || promptOrderArr.find(b => b && Array.isArray(b.order));
  return block ? block.order : [];
}

export function extractPresetGroups(rawPreset, runtimeState, fallbackPreset, orderedIds = []) {
  const candidates = [
    runtimeState,
    presetGroupLayout(rawPreset, orderedIds),
    presetGroupLayout(fallbackPreset, orderedIds),
  ];
  const groupsFound = candidates.filter(c => Array.isArray(c?.groups) && c.groups.length);
  const src = groupsFound.find(c => c.groups.some(group => !group?.managedByMembers)) || groupsFound[0];

  if (!src) {
    return { groups: [], groupsById: {}, promptGroupMap: {} };
  }

  const rawGroups = Array.isArray(src.groups) ? src.groups : [];
  const groups = rawGroups
    .filter(g => g && typeof g === 'object' && g.id != null && String(g.id).trim())
    .map((g, idx) => ({
      id: String(g.id),
      name: String(g.name || '未命名分组'),
      order: typeof g.order === 'number' ? g.order : idx,
      collapsed: g.collapsed === true,
      enabled: g.enabled !== false,
      ...(g.managedByMembers === true ? { managedByMembers: true } : {}),
    }));

  const groupsById = {};
  groups.forEach(g => {
    if (g.id === '__proto__') {
      Object.defineProperty(groupsById, '__proto__', { value: g, enumerable: true, writable: true, configurable: true });
    } else {
      groupsById[g.id] = g;
    }
  });

  const promptGroupMap = {};
  const rawPrompts = sanitizePlainMap(src.prompts);
  Object.keys(rawPrompts).forEach(pid => {
    const meta = rawPrompts[pid];
    const gid = meta && meta.groupId != null ? String(meta.groupId) : '';
    if (gid && Object.prototype.hasOwnProperty.call(groupsById, gid)) {
      promptGroupMap[pid] = gid;
    }
  });

  return { groups, groupsById, promptGroupMap };
}

// Convert native SillyTavern oai_settings / completion preset JSON into unified model
export function normalizeNativePreset(rawPreset, runtimeGroupState, fallbackDiskPreset) {
  if (!rawPreset || typeof rawPreset !== 'object') {
    return { prompts: [], groups: [], groupsById: {}, promptGroupMap: {} };
  }

  const rawPrompts = Array.isArray(rawPreset.prompts) ? rawPreset.prompts : [];
  const promptById = new Map();
  rawPrompts.forEach(p => {
    if (!p || typeof p !== 'object') return;
    const id = String(p.identifier ?? p.id ?? '').trim();
    if (id) promptById.set(id, p);
  });

  const orderList = pickActivePromptOrder(rawPreset.prompt_order);
  const prompts = [];
  const seen = new Set();

  if (orderList.length) {
    orderList.forEach(item => {
      if (!item || !item.identifier) return;
      const id = String(item.identifier);
      if (seen.has(id)) return;
      const def = promptById.get(id);
      if (!def) return;
      seen.add(id);
      prompts.push({
        id,
        name: String(def.name || id),
        enabled: !!item.enabled,
        role: String(def.role || 'system'),
        marker: !!def.marker,
        content: def.marker ? undefined : String(def.content ?? ''),
      });
    });
  } else {
    rawPrompts.forEach(def => {
      const id = String(def.identifier ?? def.id ?? '').trim();
      if (!id || seen.has(id)) return;
      seen.add(id);
      prompts.push({
        id,
        name: String(def.name || id),
        enabled: def.enabled !== false,
        role: String(def.role || 'system'),
        marker: !!def.marker,
        content: def.marker ? undefined : String(def.content ?? ''),
      });
    });
  }

  const { groups, groupsById, promptGroupMap } = extractPresetGroups(rawPreset, runtimeGroupState, fallbackDiskPreset, prompts.map(prompt => prompt.id));
  return { prompts, groups, groupsById, promptGroupMap };
}

export function createPresetDirtyTracker() {
  const baselines = new Map();
  let savedRevision = 0;
  const values = preset => new Map([
    ...(preset?.prompts || []).map(prompt => [
      `prompt:${prompt.id}`,
      JSON.stringify([prompt.enabled, prompt.name, prompt.role, prompt.content]),
    ]),
    ...(preset?.groups || []).map(group => [`group:${group.id}`, group.enabled]),
  ]);

  return {
    track(ids, before, { group = false } = {}) {
      const current = values(before);
      for (const id of ids) {
        const key = `${group ? 'group' : 'prompt'}:${id}`;
        if (current.has(key) && !baselines.has(key)) baselines.set(key, current.get(key));
      }
    },
    count(live, saved) {
      // A successful write includes the entire preset, even when a single entry initiated it.
      if (saved && saved.revision > savedRevision) {
        savedRevision = saved.revision;
        const persisted = values(saved.normalized);
        for (const key of baselines.keys()) {
          if (persisted.has(key)) baselines.set(key, persisted.get(key));
        }
      }
      const current = values(live);
      let dirtyCount = 0;
      for (const [key, baseline] of baselines) {
        if (current.has(key) && current.get(key) !== baseline) dirtyCount++;
      }
      return dirtyCount;
    },
  };
}

// Render each preset group once at its first member's real order; ungrouped prompts stay inline
export function buildPresetRenderNodes(normalizedPreset, opts) {
  const prompts = normalizedPreset && Array.isArray(normalizedPreset.prompts) ? normalizedPreset.prompts : [];
  const groups = normalizedPreset && Array.isArray(normalizedPreset.groups) ? normalizedPreset.groups : [];
  const groupsById = normalizedPreset && normalizedPreset.groupsById && typeof normalizedPreset.groupsById === 'object' && !Array.isArray(normalizedPreset.groupsById)
    ? normalizedPreset.groupsById
    : {};
  const promptGroupMap = normalizedPreset && normalizedPreset.promptGroupMap && typeof normalizedPreset.promptGroupMap === 'object' && !Array.isArray(normalizedPreset.promptGroupMap)
    ? normalizedPreset.promptGroupMap
    : {};
  const safeOpts = opts && typeof opts === 'object' && !Array.isArray(opts) && !(opts instanceof String) ? opts : {};
  const q = normalizeText(typeof safeOpts.search === 'string' ? safeOpts.search : '');
  const onlyOn = !!safeOpts.onlyOn;

  const membersByGroup = new Map();
  groups.forEach(g => { if (g && g.id) membersByGroup.set(g.id, []); });
  prompts.forEach(p => {
    if (!p || !p.id) return;
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, p.id) ? promptGroupMap[p.id] : '';
    if (gid && membersByGroup.has(gid)) membersByGroup.get(gid).push(p);
  });

  const emittedGroups = new Set();
  const nodes = [];

  prompts.forEach(p => {
    if (!p || !p.id) return;
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, p.id) ? promptGroupMap[p.id] : '';
    const rawGrp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    const grp = rawGrp && typeof rawGrp === 'object' && !Array.isArray(rawGrp) ? rawGrp : null;
    if (gid && grp) {
      if (emittedGroups.has(gid)) return;
      emittedGroups.add(gid);
      const allMembers = membersByGroup.get(gid) || [];
      const groupNameMatched = !!q && normalizeText(grp.name).includes(q);
      const shownMembers = allMembers.filter(m => {
        if (onlyOn && (!grp.enabled || !m.enabled)) return false;
        if (!q || groupNameMatched) return true;
        return normalizeText((m.name || '') + ' ' + (m.content || '') + ' ' + (m.id || '')).includes(q);
      });
      if (!shownMembers.length) return;
      const enabledCount = allMembers.filter(m => m.enabled).length;
      nodes.push({
        type: 'group',
        group: grp,
        items: shownMembers,
        totalCount: allMembers.length,
        enabledCount,
        forceExpand: !!q || onlyOn,
      });
    } else {
      if (onlyOn && !p.enabled) return;
      if (q && !normalizeText((p.name || '') + ' ' + (p.content || '') + ' ' + (p.id || '')).includes(q)) return;
      nodes.push({ type: 'prompt', prompt: p });
    }
  });

  return { nodes, hasGroups: groups.length > 0, groups };
}

// Grouped Snapshot Preset Inspector model:
// Overlays saved snapshot prompt/group switches onto the REAL preset definition (even for non-active presets!)
export function buildSnapshotPresetInspectModel(snapPreset, normalizedPreset, opts) {
  const savedPrompts = (snapPreset && snapPreset.prompts) || {};
  const savedGroups = (snapPreset && snapPreset.groups) || {};
  const prompts = normalizedPreset && Array.isArray(normalizedPreset.prompts) ? normalizedPreset.prompts : [];
  const groups = normalizedPreset && Array.isArray(normalizedPreset.groups) ? normalizedPreset.groups : [];
  const groupsById = normalizedPreset && normalizedPreset.groupsById && typeof normalizedPreset.groupsById === 'object' && !Array.isArray(normalizedPreset.groupsById)
    ? normalizedPreset.groupsById
    : {};
  const promptGroupMap = normalizedPreset && normalizedPreset.promptGroupMap && typeof normalizedPreset.promptGroupMap === 'object' && !Array.isArray(normalizedPreset.promptGroupMap)
    ? normalizedPreset.promptGroupMap
    : {};

  const safeOpts = opts && typeof opts === 'object' && !Array.isArray(opts) && !(opts instanceof String) ? opts : {};
  const q = normalizeText(typeof safeOpts.search === 'string' ? safeOpts.search : '');
  const onlyOn = !!safeOpts.onlyOn;

  const isGroupOn = grp => {
    if (!grp || typeof grp !== 'object' || Array.isArray(grp)) return true;
    if (Object.prototype.hasOwnProperty.call(savedGroups, grp.id)) return savedGroups[grp.id] !== false;
    return grp.enabled !== false;
  };

  const isRecorded = id => Object.prototype.hasOwnProperty.call(savedPrompts, id);
  const rawEntryOn = p => (isRecorded(p.id) ? savedPrompts[p.id] === true : !!p.enabled);

  const knownIds = new Set(prompts.map(p => p.id));
  const missingIds = Object.keys(savedPrompts).filter(id => !knownIds.has(id));

  // Build effective rows
  const membersByGroup = new Map();
  groups.forEach(g => { if (g && g.id) membersByGroup.set(g.id, []); });

  let effectiveOnTotal = 0;
  let powerOffGroupCount = 0;
  groups.forEach(g => { if (!isGroupOn(g)) powerOffGroupCount++; });

  const enrichedPrompts = prompts.map(p => {
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, p.id) ? promptGroupMap[p.id] : '';
    const rawGrp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    const grp = rawGrp && typeof rawGrp === 'object' && !Array.isArray(rawGrp) ? rawGrp : null;
    const grpOn = isGroupOn(grp);
    const selfOn = rawEntryOn(p);
    const effectiveOn = selfOn && grpOn;
    if (effectiveOn) effectiveOnTotal++;
    const statusNote = !isRecorded(p.id)
      ? '新增未记录'
      : !selfOn
        ? ''
        : !grpOn
          ? '整组已关'
          : '';
    const item = {
      ...p,
      recorded: isRecorded(p.id),
      selfOn,
      effectiveOn,
      groupId: gid || '',
      statusNote,
    };
    if (gid && membersByGroup.has(gid)) membersByGroup.get(gid).push(item);
    return item;
  });

  const emittedGroups = new Set();
  const nodes = [];

  enrichedPrompts.forEach(item => {
    const gid = item.groupId;
    const rawGrp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    const grp = rawGrp && typeof rawGrp === 'object' && !Array.isArray(rawGrp) ? rawGrp : null;
    if (gid && grp) {
      if (emittedGroups.has(gid)) return;
      emittedGroups.add(gid);
      const grpOn = isGroupOn(grp);
      const allMembers = membersByGroup.get(gid) || [];
      const effCount = allMembers.filter(m => m.effectiveOn).length;
      const selfOnCount = allMembers.filter(m => m.selfOn).length;
      const groupNameMatched = !!q && normalizeText(grp.name).includes(q);
      const shownMembers = allMembers.filter(m => {
        if (onlyOn && !m.effectiveOn) return false;
        if (!q || groupNameMatched) return true;
        return normalizeText((m.name || '') + ' ' + (m.content || '') + ' ' + (m.id || '')).includes(q);
      });
      if (!shownMembers.length) return;
      nodes.push({
        type: 'group',
        group: { ...grp, enabled: grpOn },
        items: shownMembers,
        totalCount: allMembers.length,
        effectiveOnCount: effCount,
        selfOnCount,
        forceExpand: !!q || onlyOn,
      });
    } else {
      if (onlyOn && !item.effectiveOn) return;
      if (q && !normalizeText((item.name || '') + ' ' + (item.content || '') + ' ' + (item.id || '')).includes(q)) return;
      nodes.push({ type: 'prompt', prompt: item });
    }
  });

  return {
    nodes,
    hasGroups: groups.length > 0,
    groups,
    totalPrompts: prompts.length,
    effectiveOnTotal,
    powerOffGroupCount,
    missingIds,
  };
}

// Build grouped override tree for Preset Sync ("existing prompt/group switches") in true preset order, excluding newPromptIds
export function buildPresetSyncOverrideTree(targetPresetNorm, newPromptIds, opts = {}) {
  const prompts = targetPresetNorm && Array.isArray(targetPresetNorm.prompts) ? targetPresetNorm.prompts : [];
  const groups = targetPresetNorm && Array.isArray(targetPresetNorm.groups) ? targetPresetNorm.groups : [];
  const rawGroupsById = targetPresetNorm && targetPresetNorm.groupsById && typeof targetPresetNorm.groupsById === 'object' && !Array.isArray(targetPresetNorm.groupsById)
    ? targetPresetNorm.groupsById
    : null;
  const groupsByIdMap = new Map();
  if (rawGroupsById) {
    Object.keys(rawGroupsById).forEach(gid => {
      const g = rawGroupsById[gid];
      if (gid && g && typeof g === 'object' && !Array.isArray(g)) groupsByIdMap.set(gid, g);
    });
  } else {
    groups.forEach(g => {
      if (g && g.id) groupsByIdMap.set(String(g.id), g);
    });
  }
  const promptGroupMap = targetPresetNorm && targetPresetNorm.promptGroupMap && typeof targetPresetNorm.promptGroupMap === 'object' && !Array.isArray(targetPresetNorm.promptGroupMap)
    ? targetPresetNorm.promptGroupMap
    : {};

  const excludeSet = new Set();
  if (newPromptIds instanceof Set || Array.isArray(newPromptIds)) {
    newPromptIds.forEach(entry => {
      const id = entry && typeof entry === 'object' ? entry.id : entry;
      if (id != null && String(id)) excludeSet.add(String(id));
    });
  }

  const safeOpts = opts && typeof opts === 'object' && !Array.isArray(opts) && !(opts instanceof String) ? opts : {};
  const q = normalizeText(typeof safeOpts.search === 'string' ? safeOpts.search : '');
  const forceAllExpand = !!safeOpts.forceExpand;

  const existingPrompts = prompts.filter(p => p && p.id && !excludeSet.has(String(p.id)));
  const membersByGroup = new Map();
  groups.forEach(g => {
    if (g && g.id) membersByGroup.set(String(g.id), []);
  });
  existingPrompts.forEach(p => {
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, p.id) ? promptGroupMap[p.id] : '';
    if (gid && membersByGroup.has(gid)) membersByGroup.get(gid).push(p);
  });

  const emittedGroups = new Set();
  const nodes = [];

  existingPrompts.forEach(p => {
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, p.id) ? promptGroupMap[p.id] : '';
    if (gid && groupsByIdMap.has(gid)) {
      if (emittedGroups.has(gid)) return;
      emittedGroups.add(gid);
      const grp = groupsByIdMap.get(gid);
      const allMembers = membersByGroup.get(gid) || [];
      const groupNameMatched = !!q && normalizeText(grp.name).includes(q);
      const shownMembers = allMembers.filter(m => {
        if (!q || groupNameMatched) return true;
        return normalizeText((m.name || '') + ' ' + (m.content || '') + ' ' + (m.id || '')).includes(q);
      });
      if (!shownMembers.length) return;
      const enabledCount = allMembers.filter(m => !!m.enabled).length;
      nodes.push({
        type: 'group',
        group: grp,
        items: shownMembers,
        totalCount: allMembers.length,
        enabledCount,
        forceExpand: !!q || forceAllExpand,
      });
    } else {
      if (q && !normalizeText((p.name || '') + ' ' + (p.content || '') + ' ' + (p.id || '')).includes(q)) return;
      nodes.push({ type: 'prompt', prompt: p });
    }
  });

  const matchedCount = nodes.reduce((sum, n) => sum + (n.type === 'group' ? n.items.length : 1), 0);
  return {
    nodes,
    hasGroups: groups.length > 0,
    matchedCount,
  };
}

// =========================
// XML / Wrapper Tag Hygiene Inspector
// =========================

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'param', 'source', 'track', 'wbr']);

const STANDARD_HTML_TAGS = new Set(('div span p section article main header footer nav aside details summary ul ol li dl dt dd table thead tbody tfoot tr td th h1 h2 h3 h4 h5 h6 strong em b i u s small sub sup blockquote pre code a style font center figure figcaption mark html head body title script noscript template slot button label form fieldset legend select option optgroup textarea output progress meter audio video canvas picture iframe object data time address abbr cite q del ins kbd samp var ruby rt rp bdi bdo dialog menu search caption colgroup hgroup datalist map dfn acronym big strike tt rb rtc menuitem').split(' '));
const ENTRY_TAG_SOURCE = String.raw`<(\/?)([a-zA-Z\u4e00-\u9fa5][a-zA-Z0-9_\-:\u4e00-\u9fa5]*)(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*?)?(\/?)\s*>`;

const TAVERN_MACRO_TAGS = new Set([
  'user', 'char', 'bot', 'start', 'persona', 'scenario', 'example_dialogue',
]);

function scanEntryTags(content) {
  // Detection only. Replacing examples with spaces also avoids joining unrelated fragments.
  const tag = ENTRY_TAG_SOURCE;
  const quoted = ['\\(\\s*TAG\\s*\\)', '（\\s*TAG\\s*）', '「\\s*TAG\\s*」', '“\\s*TAG\\s*”', '"\\s*TAG\\s*"', "'\\s*TAG\\s*'"]
    .map(pair => pair.replace('TAG', tag)).join('|');
  const cleaned = String(content || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/{{[\s\S]*?}}/g, ' ')
    .replace(/<%[\s\S]*?%>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(new RegExp(quoted, 'g'), ' ')
    .replace(new RegExp(`${tag}(?:\\s*[、，,/]\\s*${tag})+`, 'g'), ' ');
  const re = new RegExp(ENTRY_TAG_SOURCE, 'g');
  const stack = [];
  const issues = [];
  const topWrappers = [];
  let match;
  while ((match = re.exec(cleaned)) !== null) {
    const name = match[2], key = name.toLowerCase();
    if (TAVERN_MACRO_TAGS.has(key) || match[3] === '/' || VOID_TAGS.has(key)) continue;
    if (!match[1]) {
      if (!stack.length) topWrappers.push(name);
      stack.push({ name, key, position: match.index, close: false, crossEntry: true });
    } else {
      let found = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].key === key) { found = i; break; }
      }
      if (found >= 0) {
        for (let j = stack.length - 1; j > found; j--) issues.push({ ...stack[j], crossEntry: false });
        stack.length = found;
      } else issues.push({ name: '/' + name, key, position: match.index, close: true, crossEntry: true });
    }
  }
  while (stack.length) issues.push(stack.pop());
  return { issues, topWrappers: Array.from(new Set(topWrappers)) };
}

export function analyzeEntryTags(content) {
  const { issues, topWrappers } = scanEntryTags(content);
  return { unclosed: Array.from(new Set(issues.map(issue => issue.name))), topWrappers };
}

// =========================
// Worldbook Entry Deduplication (XML-safe, CJK 2/3-gram + Jaccard)
// =========================

export function stripWorldbookXmlForDedup(rawText) {
  let text = String(rawText ?? '');
  if (!text) return '';
  // 1. Only remove explicit paired non-content blocks (<style>, <script>, HTML comments)
  text = text
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  // 2. Strip individual XML/HTML tag shells without eating body text or inequalities like "好感度 < 50 且 信任 > 80"
  text = text.replace(/<\/?[a-zA-Z\u4e00-\u9fa5_][^>\n]{0,80}>/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

export function extractWorldbookDedupFeatures(rawText) {
  const stripped = stripWorldbookXmlForDedup(rawText);
  const lower = stripped.toLowerCase();
  const compact = lower.replace(/[\s\p{P}\p{S}]+/gu, '');
  const features = new Set();

  // CJK 2-gram and 3-gram features
  const cjkRuns = lower.match(/[\u4e00-\u9fa5]+/g) || [];
  for (const run of cjkRuns) {
    for (let i = 0; i <= run.length - 2; i++) {
      features.add(run.slice(i, i + 2));
    }
    for (let i = 0; i <= run.length - 3; i++) {
      features.add(run.slice(i, i + 3));
    }
  }

  // English / numeric word tokens (ignore isolated single char/digit < 2)
  const wordTokens = lower.match(/[a-z0-9]+/g) || [];
  for (const tok of wordTokens) {
    if (tok.length >= 2) features.add(tok);
  }

  return {
    stripped,
    compact,
    effectiveChars: compact.length,
    features,
  };
}

export function computeFeatureJaccard(setA, setB) {
  if (!setA?.size || !setB?.size) return 0;
  let inter = 0;
  const [small, big] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  small.forEach(tok => {
    if (big.has(tok)) inter++;
  });
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function normalizeDedupKeys(entry) {
  const raw = Array.isArray(entry?.keys)
    ? entry.keys
    : Array.isArray(entry?.key)
      ? entry.key
      : (typeof entry?.key === 'string' ? entry.key.split(',') : []);
  const norm = raw
    .map(k => String(k || '').trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(norm)).sort();
}

function normalizeDedupComment(entry) {
  return String(entry?.comment ?? entry?.name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function inspectWorldbookDuplicates(entries, {
  similarityThreshold = 0.72,
  maxLengthRatio = 3,
} = {}) {
  const list = (Array.isArray(entries) ? entries : []).filter(Boolean);
  const prepared = list.map((entry, idx) => {
    const uid = String(entry.uid ?? idx);
    const feat = extractWorldbookDedupFeatures(entry.content || '');
    const keys = normalizeDedupKeys(entry);
    const comment = normalizeDedupComment(entry);
    return {
      uid,
      entry,
      feat,
      keysSig: keys.length ? keys.join('\u0001') : '',
      comment,
    };
  });

  const pairs = [];
  const byUid = {};
  const addHit = (uid, peerUid, reasons, similarity) => {
    if (!Object.prototype.hasOwnProperty.call(byUid, uid)) {
      Object.defineProperty(byUid, uid, { value: [], enumerable: true, configurable: true });
    }
    byUid[uid].push({ peerUid, reasons, similarity });
  };

  for (let i = 0; i < prepared.length; i++) {
    for (let j = i + 1; j < prepared.length; j++) {
      const a = prepared[i];
      const b = prepared[j];
      const reasons = [];
      let similarity = 0;

      // 1. Exact content match (non-empty >= 4 chars after stripping whitespace/punctuation)
      if (a.feat.effectiveChars >= 4 && a.feat.compact === b.feat.compact) {
        similarity = 1;
        reasons.push('正文完全一致');
      } else if (
        a.feat.effectiveChars >= 10
        && b.feat.effectiveChars >= 10
        && a.feat.features.size >= 5
        && b.feat.features.size >= 5
      ) {
        // 2. Fuzzy similarity with length ratio pruning (> 3:1 skipped)
        const longer = Math.max(a.feat.effectiveChars, b.feat.effectiveChars);
        const shorter = Math.min(a.feat.effectiveChars, b.feat.effectiveChars);
        if (shorter > 0 && (longer / shorter) <= maxLengthRatio) {
          const sim = computeFeatureJaccard(a.feat.features, b.feat.features);
          if (sim >= similarityThreshold) {
            similarity = sim;
            reasons.push(`正文相似度 ${Math.round(sim * 100)}%`);
          }
        }
      }

      // 3. Exact trigger keys match (disabled when key is empty / constant blue-light)
      if (a.keysSig && b.keysSig && a.keysSig === b.keysSig) {
        reasons.push('触发词完全一致');
      }

      // 4. Exact comment/title match (disabled when comment/name is empty)
      if (a.comment && b.comment && a.comment === b.comment) {
        reasons.push('标题完全一致');
      }

      if (reasons.length) {
        pairs.push({ uidA: a.uid, uidB: b.uid, reasons, similarity });
        addHit(a.uid, b.uid, reasons, similarity);
        addHit(b.uid, a.uid, reasons, similarity);
      }
    }
  }

  return { pairs, byUid };
}

export function inspectTagHygiene(entries) {
  const byUid = {};
  const wrapperOwners = new Map();
  const records = [];
  const pending = [];
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !entry.enabled) continue;
    const result = scanEntryTags(entry.content || '');
    const uid = String(entry.uid);
    records.push({ uid, issues: result.issues });
    Object.defineProperty(byUid, uid, { value: { unclosed: [], duplicateTags: [] }, enumerable: true, configurable: true });
    for (const tag of result.topWrappers) {
      const key = tag.toLowerCase();
      if (STANDARD_HTML_TAGS.has(key)) continue;
      if (!wrapperOwners.has(key)) wrapperOwners.set(key, { tag, uids: [], seen: new Set() });
      const owner = wrapperOwners.get(key);
      if (!owner.seen.has(uid)) { owner.seen.add(uid); owner.uids.push(uid); }
    }
    // Keep multiplicity and order internally. A mismatched local nesting error is never cancelled.
    for (const issue of result.issues.filter(issue => issue.crossEntry).sort((a, b) => a.position - b.position)) {
      if (!issue.close) pending.push({ uid, issue });
      else if (pending.at(-1)?.issue.key === issue.key && pending.at(-1).uid !== uid) {
        pending.pop().issue.paired = true;
        issue.paired = true;
      }
    }
  }
  const duplicateTags = [];
  for (const { tag, uids } of wrapperOwners.values()) {
    if (uids.length < 2) continue;
    duplicateTags.push({ tag, count: uids.length, uids });
    for (const uid of uids) byUid[uid].duplicateTags.push(tag);
  }
  for (const { uid, issues } of records) byUid[uid].unclosed = Array.from(new Set(issues.filter(issue => !issue.paired).map(issue => issue.name)));
  const unclosedCount = Object.values(byUid).filter(item => item.unclosed.length).length;
  return { byUid, duplicateTags, unclosedCount };
}

// =========================
// Diff, Persona Proliferation, Bindings & Helpers
// =========================

export function computeLineDiff(beforeText, afterText) {
  const a = String(beforeText || '').replace(/\r\n/g, '\n').split('\n');
  const b = String(afterText || '').replace(/\r\n/g, '\n').split('\n');
  if (a.length === 1 && a[0] === '' && b.length === 1 && b[0] === '') return [];

  if (a.length * b.length > 160000) {
    const out = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) out.push({ type: 'same', text: a[i] });
      else {
        if (i < a.length) out.push({ type: 'del', text: a[i] });
        if (i < b.length) out.push({ type: 'add', text: b[i] });
      }
    }
    return out;
  }

  const m = a.length;
  const n = b.length;
  const dp = new Array(m + 1);
  for (let i = 0; i <= m; i++) dp[i] = new Uint16Array(n + 1);

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const out = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', text: a[i] });
      i++;
    } else {
      out.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < m) { out.push({ type: 'del', text: a[i++] }); }
  while (j < n) { out.push({ type: 'add', text: b[j++] }); }
  return out;
}

export function extractPersonaBaseName(name) {
  let s = String(name || '').trim();
  if (!s) return '';
  s = s.replace(/\s*[\(（\[【][^\)）\]】]{1,20}[\)）\]】]\s*$/g, '');
  s = s.replace(/[\s_\-·・/]+(v?\d+|第?\d+版|[\u4e00-\u9fa5a-zA-Z0-9]{1,8}版|au|日常|现代|古风|校园|战损|黑化|备份|测试)$/i, '');
  s = s.replace(/\d+$/g, '').trim();
  return s || String(name || '').trim();
}

const SIM_STOP_WORDS = new Set([
  'the', 'and', 'with', 'from', 'that', 'this', 'name', 'user', 'role', 'char',
  'description', 'persona', 'female', 'male', 'girl', 'boy', 'she', 'her', 'his',
  'him', 'you', 'your', 'likes', 'loves', 'hair', 'eyes', 'year', 'years', 'old',
  'very', 'like', 'love', 'have', 'has', 'are', 'was', 'were', 'been', 'will',
  'would', 'can', 'could', 'into', 'over', 'after', 'before', 'when', 'where',
  'what', 'who', 'age', 'height', 'personality', 'background', 'setting', 'about',
  'story', 'world', 'english', 'alias', 'aka', 'true', 'false', 'none', 'null',
]);

function normalizePersonaDescForSim(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function buildCharBigrams(normText) {
  const s = new Set();
  for (let i = 0; i < normText.length - 1; i++) {
    s.add(normText.slice(i, i + 2));
  }
  return s;
}

function computeBigramJaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  const [small, big] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  small.forEach(g => {
    if (big.has(g)) inter++;
  });
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function extractExplicitAliases(text) {
  const raw = String(text || '');
  const out = new Set();
  const re = /(?:别名|昵称|英文名|英语名|外文名|alias|english(?:\s*name)?|aka)\s*[:：]\s*([A-Za-z][A-Za-z0-9'\- ]{2,24}|[\u4e00-\u9fa5]{2,8})/gi;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const val = String(m[1] || '').trim().toLowerCase();
    if (!val || SIM_STOP_WORDS.has(val)) continue;
    out.add(val);
  }
  return out;
}

function shortGroupTitle(name) {
  const s = extractPersonaBaseName(name) || String(name || '').trim();
  return s.length > 10 ? `${s.slice(0, 10)}…` : s;
}

export function detectProliferatedPersonas(personas) {
  const list = (Array.isArray(personas) ? personas : []).filter(p => p && p.avatar_id);
  const groups = new Map();
  const baseByAvatar = new Map();

  // Group by extracted base name (strips numeric/edition suffixes like 名字1 / 名字_现代版)
  list.forEach(p => {
    const base = extractPersonaBaseName(p.name);
    const key = base.toLowerCase();
    if (!key) return;
    baseByAvatar.set(p.avatar_id, base);
    if (!groups.has(key)) groups.set(key, { baseName: base, items: [] });
    groups.get(key).items.push(p);
  });

  // Index Chinese 2-char trailing given names for surname-swap detection (e.g. 池清涟 / 宋清涟 / 赵清涟)
  const suffixMap = new Map();
  list.forEach(p => {
    const base = baseByAvatar.get(p.avatar_id) || '';
    if (/^[\u4e00-\u9fa5]{2,4}$/.test(base)) {
      const tail2 = base.slice(-2);
      if (tail2) {
        if (!suffixMap.has(tail2)) suffixMap.set(tail2, []);
        suffixMap.get(tail2).push(p);
      }
    }
  });

  const mergedGroups = [];
  const claimed = new Set();

  // Rule 1: 同名 — exact/base-name duplicates with no distinct surname-swap sibling
  const suffixHasDistinct = new Map();
  suffixMap.forEach((items, tail2) => {
    const distinct = new Set(items.map(x => baseByAvatar.get(x.avatar_id)));
    suffixHasDistinct.set(tail2, items.length >= 2 && distinct.size >= 2);
  });

  groups.forEach((g, k) => {
    if (g.items.length < 2) return;
    const base = g.baseName;
    const tail2 = /^[\u4e00-\u9fa5]{2,4}$/.test(base) ? base.slice(-2) : '';
    if (tail2 && suffixHasDistinct.get(tail2)) return;
    const hitById = {};
    g.items.forEach(x => {
      claimed.add(x.avatar_id);
      hitById[x.avatar_id] = { kind: 'same-name', label: '同名' };
    });
    mergedGroups.push({
      key: `same:${k}`,
      kind: 'same-name',
      kindLabel: '同名',
      baseName: base,
      chipLabel: `同名 · ${base}`,
      items: [...g.items],
      hitById,
    });
  });

  // Rule 2: 同后两字 — Chinese names sharing last 2 characters (e.g. 池清涟 / 宋清涟 / 赵清涟)
  suffixMap.forEach((items, tail2) => {
    const remaining = items.filter(x => !claimed.has(x.avatar_id));
    const distinctFullNames = new Set(remaining.map(x => baseByAvatar.get(x.avatar_id)));
    if (remaining.length >= 2 && distinctFullNames.size >= 2) {
      const hitById = {};
      remaining.forEach(x => {
        claimed.add(x.avatar_id);
        hitById[x.avatar_id] = { kind: 'same-suffix', label: '同后两字' };
      });
      mergedGroups.push({
        key: `tail:${tail2}`,
        kind: 'same-suffix',
        kindLabel: '同后两字',
        baseName: tail2,
        chipLabel: `同后两字 · ${tail2}`,
        items: [...remaining],
        hitById,
      });
    }
  });

  // Rule 3: 内容相似 — description bigram Jaccard >= 0.55 OR shared distinctive explicit alias/English name
  const unclaimed = list.filter(p => !claimed.has(p.avatar_id));
  if (unclaimed.length >= 2) {
    const n = unclaimed.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = x => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const unite = (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const bigrams = unclaimed.map(p => {
      const norm = normalizePersonaDescForSim(p.description);
      return norm.length >= 12 ? buildCharBigrams(norm) : null;
    });
    const aliases = unclaimed.map(p => extractExplicitAliases(p.description));
    const maxSim = new Array(n).fill(0);
    const sharedAliasHit = new Array(n).fill('');

    // Track alias frequency to avoid generic collisions
    const aliasCounts = new Map();
    aliases.forEach(set => {
      set.forEach(a => aliasCounts.set(a, (aliasCounts.get(a) || 0) + 1));
    });

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let matched = false;
        if (bigrams[i] && bigrams[j]) {
          const sim = computeBigramJaccard(bigrams[i], bigrams[j]);
          if (sim >= 0.55) {
            matched = true;
            if (sim > maxSim[i]) maxSim[i] = sim;
            if (sim > maxSim[j]) maxSim[j] = sim;
          }
        }
        if (aliases[i].size && aliases[j].size) {
          for (const a of aliases[i]) {
            const cnt = aliasCounts.get(a) || 0;
            if (cnt >= 2 && cnt <= 8 && aliases[j].has(a)) {
              matched = true;
              if (!sharedAliasHit[i]) sharedAliasHit[i] = a;
              if (!sharedAliasHit[j]) sharedAliasHit[j] = a;
              break;
            }
          }
        }
        if (matched) unite(i, j);
      }
    }

    const clusters = new Map();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      if (!clusters.has(root)) clusters.set(root, []);
      clusters.get(root).push(i);
    }

    clusters.forEach(idxs => {
      if (idxs.length < 2) return;
      const items = idxs.map(i => unclaimed[i]);
      const hitById = {};
      idxs.forEach(i => {
        const p = unclaimed[i];
        claimed.add(p.avatar_id);
        const sim = maxSim[i];
        if (sim >= 0.55) {
          const pct = Math.min(100, Math.round(sim * 100));
          hitById[p.avatar_id] = { kind: 'similar-desc', label: `相似 ${pct}%`, similarity: sim };
        } else if (sharedAliasHit[i]) {
          hitById[p.avatar_id] = { kind: 'similar-desc', label: `同别名`, alias: sharedAliasHit[i] };
        } else {
          hitById[p.avatar_id] = { kind: 'similar-desc', label: '内容相似' };
        }
      });
      const anchor = [...items].sort((a, b) => String(b.description || '').length - String(a.description || '').length)[0];
      const baseName = shortGroupTitle(anchor?.name || '相似组');
      mergedGroups.push({
        key: `sim:${anchor?.avatar_id || baseName}`,
        kind: 'similar-desc',
        kindLabel: '内容相似',
        baseName,
        chipLabel: `内容相似 · ${baseName}`,
        items,
        hitById,
      });
    });
  }

  return mergedGroups;
}

export function pickBestMergeKeeper(items = [], { currentId = '', personaMeta = {} } = {}) {
  const list = (Array.isArray(items) ? items : []).filter(p => p && p.avatar_id);
  if (!list.length) return null;
  const pMeta = personaMeta && typeof personaMeta === 'object' ? personaMeta : {};
  return [...list].sort((a, b) => {
    const aLocked = !!pMeta[a.avatar_id]?.locked;
    const bLocked = !!pMeta[b.avatar_id]?.locked;
    if (aLocked !== bLocked) return aLocked ? -1 : 1;
    const aCur = !!currentId && a.avatar_id === currentId;
    const bCur = !!currentId && b.avatar_id === currentId;
    if (aCur !== bCur) return aCur ? -1 : 1;
    return String(b.description || '').length - String(a.description || '').length;
  })[0];
}

export function computeMergeHitsForKeeper(personas = [], keepId = '') {
  const list = (Array.isArray(personas) ? personas : []).filter(p => p && p.avatar_id);
  const keeper = list.find(p => p.avatar_id === keepId);
  if (!keeper) return {};

  const kBase = extractPersonaBaseName(keeper.name);
  const kKey = kBase.toLowerCase();
  const kTail2 = /^[\u4e00-\u9fa5]{2,4}$/.test(kBase) ? kBase.slice(-2) : '';
  const kNormDesc = normalizePersonaDescForSim(keeper.description);
  const kBigrams = kNormDesc.length >= 12 ? buildCharBigrams(kNormDesc) : null;
  const kAliases = extractExplicitAliases(keeper.description);

  const hits = {};
  for (const p of list) {
    if (p.avatar_id === keepId) continue;
    const pBase = extractPersonaBaseName(p.name);
    const pKey = pBase.toLowerCase();
    if (kKey && pKey && kKey === pKey) {
      hits[p.avatar_id] = { kind: 'same-name', label: '同名' };
      continue;
    }
    const pTail2 = /^[\u4e00-\u9fa5]{2,4}$/.test(pBase) ? pBase.slice(-2) : '';
    if (kTail2 && pTail2 && kTail2 === pTail2) {
      hits[p.avatar_id] = { kind: 'same-suffix', label: '同后两字' };
      continue;
    }
    if (kBigrams) {
      const pNorm = normalizePersonaDescForSim(p.description);
      if (pNorm.length >= 12) {
        const sim = computeBigramJaccard(kBigrams, buildCharBigrams(pNorm));
        if (sim >= 0.55) {
          hits[p.avatar_id] = { kind: 'similar-desc', label: `相似 ${Math.min(100, Math.round(sim * 100))}%`, similarity: sim };
          continue;
        }
      }
    }
    if (kAliases.size) {
      const pAliases = extractExplicitAliases(p.description);
      for (const a of kAliases) {
        if (pAliases.has(a)) {
          hits[p.avatar_id] = { kind: 'similar-desc', label: '同别名', alias: a };
          break;
        }
      }
    }
  }
  return hits;
}

export function resolveMergeGroupForKeeper(personas = [], keepId = '', dupGroups = null) {
  const groups = Array.isArray(dupGroups) ? dupGroups : detectProliferatedPersonas(personas);
  const hitGroup = keepId ? groups.find(g => (g.items || []).some(it => it.avatar_id === keepId)) : null;
  const activeGroupHits = keepId ? computeMergeHitsForKeeper(personas, keepId) : {};
  return {
    activeGroupKey: hitGroup?.key || '',
    activeGroupIds: hitGroup ? hitGroup.items.map(x => x.avatar_id) : [],
    activeGroupHits,
  };
}

export function resolveBindingForContext(bindings, chatId, charId) {
  if (!bindings || typeof bindings !== 'object') return null;
  if (chatId && bindings.chats && bindings.chats[chatId]) {
    return { snapshotId: bindings.chats[chatId], source: 'chat' };
  }
  if (charId && bindings.characters && bindings.characters[charId]) {
    return { snapshotId: bindings.characters[charId], source: 'character' };
  }
  return null;
}

export function getBoundTargetsForSnapshot(bindings, snapshotId) {
  const sid = String(snapshotId || '');
  if (!sid || !bindings || typeof bindings !== 'object') {
    return { boundChars: [], boundChats: [] };
  }
  const charMap = bindings.characters && typeof bindings.characters === 'object' ? bindings.characters : {};
  const chatMap = bindings.chats && typeof bindings.chats === 'object' ? bindings.chats : {};
  return {
    boundChars: Object.keys(charMap).filter(k => charMap[k] === sid),
    boundChats: Object.keys(chatMap).filter(k => chatMap[k] === sid),
  };
}

export function assignCharacterBinding(bindings, charId, snapshotId, snapshots = []) {
  const cid = String(charId || '').trim();
  if (!cid || !bindings || typeof bindings !== 'object') {
    return { prevSnapshotId: '', prevSnapshotName: '', replaced: false, changed: false };
  }
  bindings.characters = bindings.characters && typeof bindings.characters === 'object' ? bindings.characters : {};
  const prevId = String(bindings.characters[cid] || '');
  const nextId = String(snapshotId || '');
  if (!nextId) {
    if (!prevId) return { prevSnapshotId: '', prevSnapshotName: '', replaced: false, changed: false };
    delete bindings.characters[cid];
    return { prevSnapshotId: prevId, prevSnapshotName: '', replaced: false, changed: true };
  }
  if (prevId === nextId) {
    return { prevSnapshotId: prevId, prevSnapshotName: '', replaced: false, changed: false };
  }
  const prevSnap = prevId && Array.isArray(snapshots) ? snapshots.find(s => s?.id === prevId) : null;
  bindings.characters[cid] = nextId;
  return {
    prevSnapshotId: prevId,
    prevSnapshotName: prevSnap?.name || '',
    replaced: !!prevId && prevId !== nextId,
    changed: true,
  };
}

export function assignChatBinding(bindings, chatId, snapshotId, charId = '', snapshots = []) {
  const cid = String(chatId || '').trim();
  if (!cid || !bindings || typeof bindings !== 'object') {
    return { prevSnapshotId: '', prevSnapshotName: '', replaced: false, changed: false };
  }
  bindings.chats = bindings.chats && typeof bindings.chats === 'object' ? bindings.chats : {};
  bindings.chatChars = bindings.chatChars && typeof bindings.chatChars === 'object' ? bindings.chatChars : {};
  const prevId = String(bindings.chats[cid] || '');
  const nextId = String(snapshotId || '');
  if (!nextId) {
    if (!prevId) return { prevSnapshotId: '', prevSnapshotName: '', replaced: false, changed: false };
    delete bindings.chats[cid];
    delete bindings.chatChars[cid];
    return { prevSnapshotId: prevId, prevSnapshotName: '', replaced: false, changed: true };
  }
  if (prevId === nextId) {
    return { prevSnapshotId: prevId, prevSnapshotName: '', replaced: false, changed: false };
  }
  const prevSnap = prevId && Array.isArray(snapshots) ? snapshots.find(s => s?.id === prevId) : null;
  bindings.chats[cid] = nextId;
  if (charId) bindings.chatChars[cid] = String(charId);
  return {
    prevSnapshotId: prevId,
    prevSnapshotName: prevSnap?.name || '',
    replaced: !!prevId && prevId !== nextId,
    changed: true,
  };
}

export function buildCleanCopyText(entries) {
  return (Array.isArray(entries) ? entries : [])
    .filter(e => e && e.enabled && String(e.content || '').trim())
    .map(e => String(e.content || '').trim())
    .join('\n\n');
}

export function formatTimeShort(ts) {
  const n = Number(ts);
  if (!n) return '';
  const d = new Date(n);
  const pad = v => String(v).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseColorRgb(colorStr) {
  const s = String(colorStr || '').trim();
  if (!s || /^transparent$/i.test(s)) return null;
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1])));
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2])));
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3])));
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      const rawA = rgbMatch[4];
      a = rawA.endsWith('%') ? Number(rawA.slice(0, -1)) / 100 : Number(rawA);
      if (!Number.isFinite(a)) a = 1;
      a = Math.min(1, Math.max(0, a));
    }
    return { r, g, b, a };
  }
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3 || h.length === 4) {
      h = h.split('').map(c => c + c).join('');
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

export function toOpaqueColor(colorStr, fallbackHex = '#191a1d') {
  const base = parseColorRgb(fallbackHex) || { r: 25, g: 26, b: 29, a: 1 };
  const parsed = parseColorRgb(colorStr);
  if (!parsed || parsed.a <= 0) {
    return `rgb(${Math.round(base.r)}, ${Math.round(base.g)}, ${Math.round(base.b)})`;
  }
  if (parsed.a >= 0.999) {
    return `rgb(${Math.round(parsed.r)}, ${Math.round(parsed.g)}, ${Math.round(parsed.b)})`;
  }
  const a = parsed.a;
  const r = Math.round(parsed.r * a + base.r * (1 - a));
  const g = Math.round(parsed.g * a + base.g * (1 - a));
  const b = Math.round(parsed.b * a + base.b * (1 - a));
  return `rgb(${r}, ${g}, ${b})`;
}

export function inferThemeFromTextColor(colorStr, bgColorOrLightHint) {
  if (bgColorOrLightHint === true) return 'light';
  if (typeof bgColorOrLightHint === 'string' && bgColorOrLightHint.trim()) {
    const bg = parseColorRgb(bgColorOrLightHint);
    if (bg && bg.a >= 0.35) {
      const bgLum = 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b;
      return bgLum >= 150 ? 'light' : 'dark';
    }
  }
  const fg = parseColorRgb(colorStr);
  if (!fg) return 'light';
  const lum = 0.299 * fg.r + 0.587 * fg.g + 0.114 * fg.b;
  return lum < 140 ? 'light' : 'dark';
}

// Format a single worldbook's display title & optional small subtitle honoring external organizer modes
export function formatWorldbookDisplay(name, orgSettings, charNameMap) {
  const realName = String(name || '');
  const org = orgSettings && typeof orgSettings === 'object' ? orgSettings : null;
  const aliases = org?.aliases && typeof org.aliases === 'object' ? org.aliases : {};
  const alias = typeof aliases[realName] === 'string' ? aliases[realName].trim() : '';
  const charMode = ['char_with_sub', 'char_only', 'original'].includes(org?.charBookTitleMode)
    ? org.charBookTitleMode
    : 'char_with_sub';
  const aliasMode = ['alias_with_sub', 'alias_only'].includes(org?.aliasTitleMode)
    ? org.aliasTitleMode
    : 'alias_with_sub';

  if (alias) {
    return {
      primary: alias,
      subtitle: aliasMode === 'alias_with_sub' && alias !== realName ? realName : '',
      isCharLabel: false,
    };
  }

  const charNames = charNameMap && charNameMap.get(realName);
  if (Array.isArray(charNames) && charNames.length) {
    const label = charNames.join(' / ');
    if (charMode === 'char_only') return { primary: label, subtitle: '', isCharLabel: true };
    if (charMode === 'char_with_sub') {
      return { primary: label, subtitle: label !== realName ? realName : '', isCharLabel: true };
    }
  }

  return { primary: realName, subtitle: '', isCharLabel: false };
}

// Group worldbooks using optional external organizer extension settings (read-only, graceful fallback)
export function groupWorldbooksByOrganizer(worldbooks, orgSettings, meta = {}) {
  const list = Array.isArray(worldbooks) ? worldbooks : [];
  const pinnedSet = new Set(Array.isArray(meta.pinned) ? meta.pinned : []);
  const globalSet = new Set(Array.isArray(meta.globals) ? meta.globals : []);
  const charSet = new Set(Array.isArray(meta.charBooks) ? meta.charBooks : []);
  const chatBook = meta.chatBook || '';
  const query = normalizeText(meta.query || '');

  const org = orgSettings && typeof orgSettings === 'object' ? orgSettings : null;
  const orgGroups = Array.isArray(org?.groups) ? org.groups : [];
  const assignments = org?.assignments && typeof org.assignments === 'object' ? org.assignments : {};
  const aliases = org?.aliases && typeof org.aliases === 'object' ? org.aliases : {};
  const cachedCharBindings = org?.cachedCharBindings && typeof org.cachedCharBindings === 'object' ? org.cachedCharBindings : {};
  const excludedIds = new Set([
    ...(Array.isArray(org?.globalHiddenGroupIds) ? org.globalHiddenGroupIds : []),
    ...(Array.isArray(org?.editorHiddenGroupIds) ? org.editorHiddenGroupIds : []),
  ].map(String));

  // Build worldbook -> character display names map from BOTH organizer cache AND live host bindings
  const knownCharBooks = new Set();
  const charNameMap = new Map();
  const addCharBinding = (bookName, charName) => {
    const bk = String(bookName || '').trim();
    const cn = String(charName || '').trim();
    if (!bk) return;
    knownCharBooks.add(bk);
    if (!cn) return;
    if (!charNameMap.has(bk)) charNameMap.set(bk, []);
    const arr = charNameMap.get(bk);
    if (!arr.includes(cn)) arr.push(cn);
  };

  Object.values(cachedCharBindings).forEach(entry => {
    if (!entry || typeof entry !== 'object') return;
    const cn = String(entry.name || '').trim();
    if (entry.primary) addCharBinding(entry.primary, cn);
    if (entry.embedded) addCharBinding(entry.embedded, cn);
    if (Array.isArray(entry.extra)) entry.extra.forEach(x => x && addCharBinding(x, cn));
  });
  if (meta.liveCharBookMap && typeof meta.liveCharBookMap === 'object') {
    Object.keys(meta.liveCharBookMap).forEach(bk => {
      const names = meta.liveCharBookMap[bk];
      if (Array.isArray(names)) names.forEach(cn => addCharBinding(bk, cn));
    });
  }

  const groupMap = new Map();
  orgGroups.forEach(g => {
    if (!g || !g.id) return;
    const gid = String(g.id);
    const isExcluded = excludedIds.has(gid);
    groupMap.set(gid, {
      id: gid,
      name: String(g.name || '未命名分组'),
      color: typeof g.color === 'string' ? g.color : '',
      isExcluded,
      defaultCollapsed: isExcluded,
      items: [],
    });
  });

  const pinnedBucket = { id: '__pinned__', name: '常用与当前启用', color: '', items: [] };
  const charBucket = { id: '__char__', name: '角色书', color: '', items: [], isExcluded: excludedIds.has('__char__'), defaultCollapsed: true };
  const ungroupedBucket = { id: '__ungrouped__', name: orgGroups.length ? '未分组' : '全部世界书', color: '', items: [] };

  const makeItem = name => {
    const alias = typeof aliases[name] === 'string' ? aliases[name].trim() : '';
    const gid = assignments[name] && groupMap.has(String(assignments[name])) ? String(assignments[name]) : '';
    const gName = gid ? groupMap.get(gid).name : (knownCharBooks.has(name) ? '角色书' : '');
    const fmt = formatWorldbookDisplay(name, org, charNameMap);
    const charNames = charNameMap.get(name) || [];
    return {
      name,
      alias,
      displayTitle: fmt.primary,
      subtitle: fmt.subtitle,
      charNames,
      groupId: gid,
      groupName: gName,
      isPinned: pinnedSet.has(name),
      isGlobal: globalSet.has(name),
      isChar: charSet.has(name),
      isChat: chatBook === name,
    };
  };

  const sortItems = arr => arr.sort((a, b) => {
    const pa = (a.isPinned ? 4 : 0) + (a.isGlobal ? 2 : 0) + (a.isChar || a.isChat ? 1 : 0);
    const pb = (b.isPinned ? 4 : 0) + (b.isGlobal ? 2 : 0) + (b.isChar || b.isChat ? 1 : 0);
    if (pa !== pb) return pb - pa;
    return a.displayTitle.localeCompare(b.displayTitle, 'zh-CN');
  });

  list.forEach(name => {
    const item = makeItem(name);
    if (query) {
      const hay = normalizeText(item.name + ' ' + item.alias + ' ' + item.displayTitle + ' ' + item.groupName + ' ' + item.charNames.join(' '));
      if (!hay.includes(query)) return;
    }
    if (item.isPinned || item.isGlobal || item.isChar || item.isChat) {
      pinnedBucket.items.push(item);
    }
    if (item.groupId && groupMap.has(item.groupId)) {
      groupMap.get(item.groupId).items.push(item);
    } else if (knownCharBooks.has(name)) {
      charBucket.items.push(item);
    } else {
      ungroupedBucket.items.push(item);
    }
  });

  const sections = [];
  if (pinnedBucket.items.length) { sortItems(pinnedBucket.items); sections.push(pinnedBucket); }
  const activeGroups = [];
  const excludedGroups = [];
  groupMap.forEach(g => {
    if (!g.items.length) return;
    sortItems(g.items);
    if (g.isExcluded) excludedGroups.push(g);
    else activeGroups.push(g);
  });
  sections.push(...activeGroups);
  if (ungroupedBucket.items.length) { sortItems(ungroupedBucket.items); sections.push(ungroupedBucket); }
  sections.push(...excludedGroups);
  if (charBucket.items.length) { sortItems(charBucket.items); sections.push(charBucket); }

  return { sections, hasOrganizer: orgGroups.length > 0 || knownCharBooks.size > 0, charNameMap };
}

// Keep snapshots, pins, and persona lorebooks synchronized when a worldbook is renamed
export function migrateStoreOnWorldbookRename(store, oldName, newName) {
  const from = String(oldName || '').trim();
  const to = String(newName || '').trim();
  if (!store || !from || !to || from === to) return { changed: false, affectedSnapshots: 0 };

  let changed = false;
  let affectedSnapshots = 0;

  if (Array.isArray(store.settings?.pinnedWorldbooks) && store.settings.pinnedWorldbooks.includes(from)) {
    store.settings.pinnedWorldbooks = Array.from(new Set(store.settings.pinnedWorldbooks.map(n => (n === from ? to : n))));
    changed = true;
  }

  Object.values(store.personaVersions || {}).forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(v => {
      if (v && v.lorebook === from) { v.lorebook = to; changed = true; }
    });
  });

  (store.snapshots || []).forEach(s => {
    if (!s) return;
    let snapHit = false;
    if (s.persona && s.persona.lorebook === from) {
      s.persona.lorebook = to;
      snapHit = true;
    }
    const wb = s.worldbooks;
    if (wb) {
      if (Array.isArray(wb.global) && wb.global.includes(from)) {
        wb.global = Array.from(new Set(wb.global.map(n => (n === from ? to : n))));
        snapHit = true;
      }
      if (wb.char) {
        if (wb.char.primary === from) { wb.char.primary = to; snapHit = true; }
        if (Array.isArray(wb.char.additional) && wb.char.additional.includes(from)) {
          wb.char.additional = Array.from(new Set(wb.char.additional.map(n => (n === from ? to : n))));
          snapHit = true;
        }
      }
      if (wb.chat === from) { wb.chat = to; snapHit = true; }
      if (wb.persona?.book === from) { wb.persona.book = to; snapHit = true; }
      if (wb.entries && Object.prototype.hasOwnProperty.call(wb.entries, from)) {
        wb.entries[to] = wb.entries[from];
        delete wb.entries[from];
        snapHit = true;
      }
      if (wb.strategies && Object.hasOwn(wb.strategies, from)) {
        wb.strategies = Object.fromEntries(Object.entries(wb.strategies).map(([book, modes]) => [book === from ? to : book, modes]));
        snapHit = true;
      }
      if (Array.isArray(wb.deletedBooks) && wb.deletedBooks.includes(from)) {
        wb.deletedBooks = wb.deletedBooks.filter(n => n !== from);
        snapHit = true;
      }
    }
    if (snapHit) { changed = true; affectedSnapshots++; }
  });

  return { changed, affectedSnapshots };
}

// Mark deleted worldbooks inside snapshots so users see which book is missing instead of silent loss
export function markStoreOnWorldbookDeleted(store, deletedNames) {
  const targets = new Set((Array.isArray(deletedNames) ? deletedNames : []).map(x => String(x || '').trim()).filter(Boolean));
  if (!store || !targets.size) return { changed: false, affectedSnapshots: 0 };

  let changed = false;
  let affectedSnapshots = 0;

  if (Array.isArray(store.settings?.pinnedWorldbooks)) {
    const next = store.settings.pinnedWorldbooks.filter(n => !targets.has(n));
    if (next.length !== store.settings.pinnedWorldbooks.length) {
      store.settings.pinnedWorldbooks = next;
      changed = true;
    }
  }

  (Array.isArray(store.snapshots) ? store.snapshots : []).forEach(s => {
    const wb = s?.worldbooks;
    if (!wb || typeof wb !== 'object' || Array.isArray(wb)) return;
    const hitBooks = new Set(Array.isArray(wb.deletedBooks) ? wb.deletedBooks : []);
    let snapHit = false;
    const refs = new Set([
      ...(Array.isArray(wb.global) ? wb.global : []),
      ...(Array.isArray(wb.char?.additional) ? wb.char.additional : []),
      wb.char?.primary, wb.chat, wb.persona?.book, ...Object.keys(wb.entries || {}),
    ]);
    refs.forEach(name => {
      if (targets.has(name) && !hitBooks.has(name)) {
        hitBooks.add(name);
        snapHit = true;
      }
    });
    if (snapHit) {
      wb.deletedBooks = Array.from(hitBooks);
      changed = true;
      affectedSnapshots++;
    }
  });

  return { changed, affectedSnapshots };
}

// Inspect a snapshot against current live host resources BEFORE applying so missing assets can be repaired without data loss
export function inspectSnapshotHealth(snap, liveEnv = {}) {
  const result = {
    hasBlockingIssues: false,
    missingPersona: null,
    missingWorldbooks: [],
    missingPreset: '',
    missingApiProfile: null,
    presetDrift: { removedPromptCount: 0, newPromptCount: 0 },
  };
  if (!snap || typeof snap !== 'object') return result;

  liveEnv ??= {};
  const livePersonas = Array.isArray(liveEnv.personas) ? liveEnv.personas : [];
  const liveBooks = new Set(Array.isArray(liveEnv.worldbooks) ? liveEnv.worldbooks : []);
  const livePresets = new Set(Array.isArray(liveEnv.presets) ? liveEnv.presets : []);
  const liveProfiles = Array.isArray(liveEnv.apiProfiles) ? liveEnv.apiProfiles : [];

  if (snap.scope?.persona && snap.persona && (snap.persona.avatarId || snap.persona.name)) {
    const found = livePersonas.find(p => p && p.avatar_id === snap.persona.avatarId)
      || livePersonas.find(p => p && p.name === snap.persona.name);
    if (!found) {
      result.missingPersona = {
        avatarId: String(snap.persona.avatarId || ''),
        name: String(snap.persona.name || snap.persona.avatarId || '未知 User'),
      };
    }
  }

  if (resolveWorldbookScopes(snap.scope).any && snap.worldbooks) {
    const missingSet = new Set();
    if (Array.isArray(snap.worldbooks.global)) {
      snap.worldbooks.global.forEach(bk => {
        if (bk && !liveBooks.has(bk)) missingSet.add(bk);
      });
    }
    if (snap.worldbooks.char?.primary && !liveBooks.has(snap.worldbooks.char.primary)) {
      missingSet.add(snap.worldbooks.char.primary);
    }
    if (Array.isArray(snap.worldbooks.char?.additional)) {
      snap.worldbooks.char.additional.forEach(bk => {
        if (bk && !liveBooks.has(bk)) missingSet.add(bk);
      });
    }
    if (snap.worldbooks.chat && !liveBooks.has(snap.worldbooks.chat)) {
      missingSet.add(snap.worldbooks.chat);
    }
    if (snap.worldbooks.persona?.book && !liveBooks.has(snap.worldbooks.persona.book)) {
      missingSet.add(snap.worldbooks.persona.book);
    }
    const entriesMap = snap.worldbooks.entries && typeof snap.worldbooks.entries === 'object'
      ? snap.worldbooks.entries
      : {};
    Object.keys(entriesMap).forEach(bk => {
      if (bk && !liveBooks.has(bk)) missingSet.add(bk);
    });
    result.missingWorldbooks = Array.from(missingSet);
  }

  if (snap.scope?.preset && snap.preset && snap.preset.name) {
    if (!livePresets.has(snap.preset.name)) {
      result.missingPreset = String(snap.preset.name);
    } else if (liveEnv.presetNorm && Array.isArray(liveEnv.presetNorm.prompts)) {
      const savedPrompts = snap.preset.prompts || {};
      const liveIds = new Set(liveEnv.presetNorm.prompts.map(p => p.id));
      result.presetDrift.removedPromptCount = Object.keys(savedPrompts).filter(id => !liveIds.has(id)).length;
      result.presetDrift.newPromptCount = liveEnv.presetNorm.prompts.filter(p => !Object.prototype.hasOwnProperty.call(savedPrompts, p.id)).length;
    }
  }

  if (snap.scope?.api && snap.api && (snap.api.profileId || snap.api.profileName)) {
    const foundProfile = liveProfiles.find(pr => pr && pr.id === snap.api.profileId)
      || liveProfiles.find(pr => pr && pr.name === snap.api.profileName);
    if (!foundProfile) {
      result.missingApiProfile = {
        profileId: String(snap.api.profileId || ''),
        profileName: String(snap.api.profileName || snap.api.profileId || '未知连接配置'),
      };
    }
  }

  result.hasBlockingIssues = !!(
    result.missingPersona
    || result.missingWorldbooks.length
    || result.missingPreset
    || result.missingApiProfile
  );
  return result;
}

function compactPresetDisplayName(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const cleaned = s
    .replace(/^[\(（\[【][^\)）\]】]{1,16}[\)）\]】]\s*/g, '')
    .replace(/[\(（][^\)）]{1,18}(?:版|test|beta|alpha|rc|final)[^\)）]*[\)）]\s*$/gi, '')
    .replace(/[\s_\-·・]*v\d+(?:\.\d+)+(?:[-_\w]*)?\s*$/i, '')
    .trim();
  return cleaned || s;
}

// Suggest clean, human-readable snapshot names from active character / persona / preset context
export function suggestSnapshotNames(ctx = {}) {
  const charName = String(ctx.charName || '').trim();
  const personaName = String(ctx.personaName || '').trim();
  const presetName = String(ctx.presetName || '').trim();
  const compactPreset = compactPresetDisplayName(presetName);
  const existing = new Set((Array.isArray(ctx.existingNames) ? ctx.existingNames : []).map(x => String(x || '').trim()));

  const rawCandidates = [];
  if (charName) {
    rawCandidates.push(compactPreset ? `${charName} · ${compactPreset}` : `${charName} · 方案`);
    if (presetName && presetName !== compactPreset) rawCandidates.push(`${charName} · ${presetName}`);
    if (personaName) rawCandidates.push(`${charName} · ${personaName}`);
    rawCandidates.push(charName);
  } else {
    if (presetName && personaName) rawCandidates.push(`${presetName} · ${personaName}`);
    if (presetName) rawCandidates.push(presetName);
    if (personaName) rawCandidates.push(personaName);
  }

  const unique = Array.from(new Set(rawCandidates.map(s => s.trim().slice(0, 60)).filter(Boolean)));
  const dedupName = base => {
    if (!existing.has(base)) return base;
    for (let i = 2; i <= 99; i++) {
      const suffix = ` #${i}`;
      const next = base.slice(0, 60 - suffix.length) + suffix;
      if (!existing.has(next)) return next;
    }
    return base;
  };

  const primary = unique.length ? dedupName(unique[0]) : dedupName(`方案 ${formatTimeShort(Date.now())}`);
  return {
    primary,
    suggestions: unique.slice(0, 4).map(dedupName),
  };
}

export const SNAPSHOT_ROUTES = Object.freeze([
  '日常向', '剧情向', '酸涩向', '番外/if线', 'NSFW',
  '现代版', '古代版', '校园线', '职场线', '破镜重圆', '骨科线', '包养线',
]);

export function splitSnapshotRoute(name, extraRoutes = []) {
  const title = String(name ?? '').trim();
  const titleLower = title.toLowerCase();
  const pool = Array.from(new Set([
    ...SNAPSHOT_ROUTES,
    ...(Array.isArray(extraRoutes) ? extraRoutes : []).map(x => String(x || '').trim()).filter(Boolean),
  ])).sort((a, b) => b.length - a.length);
  const route = pool.find(item => {
    const low = item.toLowerCase();
    return titleLower === low
      || titleLower.endsWith(`·${low}`)
      || titleLower.endsWith(`· ${low}`);
  }) || '';
  const base = route ? title.slice(0, -route.length).replace(/\s*·\s*$/, '').trimEnd() : title;
  return { base, route };
}

export function collectQuickSnapshotGroups(snapshots, activeCharName = '') {
  const set = new Set();
  (Array.isArray(snapshots) ? snapshots : []).forEach(s => {
    const g = String(s?.group || '').trim();
    if (g) set.add(g);
  });
  const list = Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const active = String(activeCharName || '').trim();
  if (active) {
    const idx = list.indexOf(active);
    if (idx > 0) {
      list.splice(idx, 1);
      list.unshift(active);
    }
  }
  return list;
}

export function nameWithSnapshotRoute(base, route) {
  const separator = base && route ? ' · ' : '';
  return base.slice(0, 60 - separator.length - route.length) + separator + route;
}

// =========================
// Preset Version Migration & Batch Sync Engine
// =========================

export function normalizePresetLabel(label) {
  return normalizeText(label)
    .replace(/[\(（\[【][^\)）\]】]{1,24}[\)）\]】]/g, '')
    .replace(/v?\d+(?:\.\d+)+/gi, '')
    .replace(/[\s_\-·・/\\:：,，.。!！?？~～]+/g, '')
    .trim();
}

// Analyze how a set of snapshots maps onto a target normalized preset (supports same-preset sync and cross-version preset upgrades, even if old preset was deleted)
export function analyzePresetMigration(snapshots, sourcePresetNorm, targetPresetNorm) {
  const snaps = (Array.isArray(snapshots) ? snapshots : []).filter(s => s && s.scope?.preset && s.preset);
  const targetPrompts = Array.isArray(targetPresetNorm?.prompts) ? targetPresetNorm.prompts : [];
  const targetGroups = Array.isArray(targetPresetNorm?.groups) ? targetPresetNorm.groups : [];
  const srcPrompts = Array.isArray(sourcePresetNorm?.prompts) ? sourcePresetNorm.prompts : [];
  const srcGroups = Array.isArray(sourcePresetNorm?.groups) ? sourcePresetNorm.groups : [];

  const isPlainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

  // Collect best-known old prompt/group names from live source preset + snapshot saved promptNames/groupNames
  const oldPromptNameById = new Map();
  srcPrompts.forEach(p => { if (p && p.id) oldPromptNameById.set(String(p.id), String(p.name || p.id)); });
  const oldGroupNameById = new Map();
  srcGroups.forEach(g => { if (g && g.id) oldGroupNameById.set(String(g.id), String(g.name || g.id)); });

  const allOldPromptIds = new Set();
  const allOldGroupIds = new Set();
  snaps.forEach(s => {
    const pm = isPlainObj(s.preset?.prompts) ? s.preset.prompts : {};
    const pn = isPlainObj(s.preset?.promptNames) ? s.preset.promptNames : {};
    Object.keys(pm).forEach(id => {
      allOldPromptIds.add(id);
      if (!oldPromptNameById.has(id) && Object.prototype.hasOwnProperty.call(pn, id) && pn[id]) {
        oldPromptNameById.set(id, String(pn[id]));
      }
    });
    const gm = isPlainObj(s.preset?.groups) ? s.preset.groups : {};
    const gn = isPlainObj(s.preset?.groupNames) ? s.preset.groupNames : {};
    Object.keys(gm).forEach(gid => {
      allOldGroupIds.add(gid);
      if (!oldGroupNameById.has(gid) && Object.prototype.hasOwnProperty.call(gn, gid) && gn[gid]) {
        oldGroupNameById.set(gid, String(gn[gid]));
      }
    });
  });

  // Build unique normalized-title index for unmatched old prompts & groups
  const targetPromptIds = new Set(targetPrompts.map(p => p.id));
  const targetGroupIds = new Set(targetGroups.map(g => g.id));

  const oldIdsByNormTitle = new Map();
  allOldPromptIds.forEach(oldId => {
    if (targetPromptIds.has(oldId)) return; // Already matched directly by ID
    const rawName = oldPromptNameById.get(oldId) || '';
    const norm = normalizePresetLabel(rawName);
    if (!norm) return;
    if (!oldIdsByNormTitle.has(norm)) oldIdsByNormTitle.set(norm, []);
    oldIdsByNormTitle.get(norm).push(oldId);
  });

  const oldGroupIdsByNormTitle = new Map();
  allOldGroupIds.forEach(oldGid => {
    if (targetGroupIds.has(oldGid)) return;
    const rawName = oldGroupNameById.get(oldGid) || '';
    const norm = normalizePresetLabel(rawName);
    if (!norm) return;
    if (!oldGroupIdsByNormTitle.has(norm)) oldGroupIdsByNormTitle.set(norm, []);
    oldGroupIdsByNormTitle.get(norm).push(oldGid);
  });

  const matchedById = [];
  const matchedByName = [];
  const newPrompts = [];
  const usedOldPromptIds = new Set();

  targetPrompts.forEach(tp => {
    if (allOldPromptIds.has(tp.id)) {
      usedOldPromptIds.add(tp.id);
      matchedById.push({ targetId: tp.id, oldId: tp.id, name: tp.name, enabled: !!tp.enabled, role: tp.role, marker: !!tp.marker });
      return;
    }
    const norm = normalizePresetLabel(tp.name);
    const candidates = norm ? (oldIdsByNormTitle.get(norm) || []).filter(id => !usedOldPromptIds.has(id)) : [];
    if (candidates.length === 1) {
      const oldId = candidates[0];
      usedOldPromptIds.add(oldId);
      matchedByName.push({
        targetId: tp.id,
        oldId,
        oldName: oldPromptNameById.get(oldId) || oldId,
        name: tp.name,
        enabled: !!tp.enabled,
        role: tp.role,
        marker: !!tp.marker,
      });
      return;
    }
    newPrompts.push({
      id: tp.id,
      name: tp.name,
      enabled: !!tp.enabled,
      role: tp.role,
      marker: !!tp.marker,
    });
  });

  const unmatchedOldPrompts = Array.from(allOldPromptIds)
    .filter(id => !usedOldPromptIds.has(id))
    .map(id => ({ id, name: oldPromptNameById.get(id) || '未命名旧条目' }));

  const matchedGroups = [];
  const newGroups = [];
  const usedOldGroupIds = new Set();

  targetGroups.forEach(tg => {
    if (allOldGroupIds.has(tg.id)) {
      usedOldGroupIds.add(tg.id);
      matchedGroups.push({ targetId: tg.id, oldId: tg.id, matchType: 'id', name: tg.name, enabled: tg.enabled !== false });
      return;
    }
    const norm = normalizePresetLabel(tg.name);
    const candidates = norm ? (oldGroupIdsByNormTitle.get(norm) || []).filter(id => !usedOldGroupIds.has(id)) : [];
    if (candidates.length === 1) {
      const oldId = candidates[0];
      usedOldGroupIds.add(oldId);
      matchedGroups.push({ targetId: tg.id, oldId, matchType: 'name', oldName: oldGroupNameById.get(oldId) || oldId, name: tg.name, enabled: tg.enabled !== false });
      return;
    }
    newGroups.push({ id: tg.id, name: tg.name, enabled: tg.enabled !== false });
  });

  const unmatchedOldGroups = Array.from(allOldGroupIds)
    .filter(id => !usedOldGroupIds.has(id))
    .map(id => ({ id, name: oldGroupNameById.get(id) || '未命名旧分组' }));

  return {
    matchedById,
    matchedByName,
    newPrompts,
    unmatchedOldPrompts,
    matchedGroups,
    newGroups,
    unmatchedOldGroups,
  };
}

// Apply a planned preset migration / batch sync cleanly onto a list of snapshots (returns new cloned snapshots)
export function applyPresetMigrationToSnapshots(snapshots, opts = {}) {
  const isPlainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const setOwnProp = (obj, key, val) => {
    if (key === '__proto__') {
      Object.defineProperty(obj, '__proto__', { value: val, enumerable: true, writable: true, configurable: true });
    } else {
      obj[key] = val;
    }
  };

  const safeOpts = isPlainObj(opts) ? opts : {};
  const {
    targetPresetName,
    targetPresetNorm,
    analysis,
    newPromptDecisions,   // { [newId]: { include: bool, enabled: bool, inheritFromOldId?: string } }
    forceOverridePrompts, // { [promptId]: bool } — optional explicit override for existing prompts
    forceOverrideGroups,  // { [groupId]: bool } — optional explicit override for groups
    syncNewGroups = true,
    cleanRemovedIds = true,
  } = safeOpts;

  const safeNewDecisions = isPlainObj(newPromptDecisions) ? newPromptDecisions : {};
  const safeForcePrompts = isPlainObj(forceOverridePrompts) ? forceOverridePrompts : {};
  const safeForceGroups = isPlainObj(forceOverrideGroups) ? forceOverrideGroups : {};

  const targetPrompts = Array.isArray(targetPresetNorm?.prompts) ? targetPresetNorm.prompts : [];
  const targetGroups = Array.isArray(targetPresetNorm?.groups) ? targetPresetNorm.groups : [];
  const targetPromptNameMap = {};
  targetPrompts.forEach(p => { if (p && p.id) setOwnProp(targetPromptNameMap, p.id, String(p.name || p.id).slice(0, 80)); });
  const targetGroupNameMap = {};
  targetGroups.forEach(g => { if (g && g.id) setOwnProp(targetGroupNameMap, g.id, String(g.name || g.id).slice(0, 60)); });

  const idMapByTarget = new Map();
  (analysis?.matchedById || []).forEach(m => idMapByTarget.set(m.targetId, m.oldId));
  (analysis?.matchedByName || []).forEach(m => idMapByTarget.set(m.targetId, m.oldId));

  const grpMapByTarget = new Map();
  (analysis?.matchedGroups || []).forEach(m => grpMapByTarget.set(m.targetId, m.oldId));

  const now = Date.now();
  return (Array.isArray(snapshots) ? snapshots : []).map(rawSnap => {
    const snap = structuredClone(rawSnap);
    if (!snap || typeof snap !== 'object' || !snap.scope?.preset || !snap.preset) return snap;

    const oldPrompts = isPlainObj(snap.preset.prompts) ? snap.preset.prompts : {};
    const oldGroups = isPlainObj(snap.preset.groups) ? snap.preset.groups : {};
    const nextPrompts = cleanRemovedIds ? {} : { ...oldPrompts };
    const nextGroups = cleanRemovedIds ? {} : { ...oldGroups };

    // 1. Carry over matched prompts (ID first, normalized-title fallback), with optional force override
    targetPrompts.forEach(tp => {
      if (!tp || !tp.id) return;
      if (Object.prototype.hasOwnProperty.call(safeForcePrompts, tp.id)) {
        setOwnProp(nextPrompts, tp.id, !!safeForcePrompts[tp.id]);
        return;
      }
      const mappedOldId = idMapByTarget.get(tp.id);
      if (mappedOldId && Object.prototype.hasOwnProperty.call(oldPrompts, mappedOldId)) {
        setOwnProp(nextPrompts, tp.id, !!oldPrompts[mappedOldId]);
        return;
      }
      // 2. Handle new prompt decision (manual old-entry pairing OR sync from target preset live switch!)
      const dec = Object.prototype.hasOwnProperty.call(safeNewDecisions, tp.id) ? safeNewDecisions[tp.id] : null;
      if (dec && typeof dec === 'object' && dec.inheritFromOldId && Object.prototype.hasOwnProperty.call(oldPrompts, dec.inheritFromOldId)) {
        setOwnProp(nextPrompts, tp.id, !!oldPrompts[dec.inheritFromOldId]);
      } else if (dec && typeof dec === 'object' && dec.include) {
        setOwnProp(nextPrompts, tp.id, !!dec.enabled);
      } else if (!dec && Object.prototype.hasOwnProperty.call(oldPrompts, tp.id)) {
        setOwnProp(nextPrompts, tp.id, !!oldPrompts[tp.id]);
      }
    });

    // 3. Carry over matched groups + optionally sync new groups / force overrides
    targetGroups.forEach(tg => {
      if (!tg || !tg.id) return;
      if (Object.prototype.hasOwnProperty.call(safeForceGroups, tg.id)) {
        setOwnProp(nextGroups, tg.id, !!safeForceGroups[tg.id]);
        return;
      }
      const mappedOldGid = grpMapByTarget.get(tg.id);
      if (mappedOldGid && Object.prototype.hasOwnProperty.call(oldGroups, mappedOldGid)) {
        setOwnProp(nextGroups, tg.id, oldGroups[mappedOldGid] !== false);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(oldGroups, tg.id)) {
        setOwnProp(nextGroups, tg.id, oldGroups[tg.id] !== false);
      } else if (syncNewGroups) {
        setOwnProp(nextGroups, tg.id, tg.enabled !== false);
      }
    });

    const oldPromptNames = isPlainObj(snap.preset.promptNames) ? snap.preset.promptNames : {};
    const oldGroupNames = isPlainObj(snap.preset.groupNames) ? snap.preset.groupNames : {};
    snap.preset = {
      name: targetPresetName || snap.preset.name,
      prompts: nextPrompts,
      groups: nextGroups,
      promptNames: cleanRemovedIds ? { ...targetPromptNameMap } : { ...oldPromptNames, ...targetPromptNameMap },
      groupNames: cleanRemovedIds ? { ...targetGroupNameMap } : { ...oldGroupNames, ...targetGroupNameMap },
    };
    snap.updatedAt = now;
    return snap;
  });
}

// =========================
// Persona Merge / Undo / Release Helpers (Zero-DOM, Pure)
// =========================

function allocateUniqueLabel(rawBase, usedSet, fallback = '未命名版本', maxLen = 60) {
  const base = String(rawBase == null ? '' : rawBase).trim().slice(0, maxLen) || String(fallback || '未命名版本').slice(0, maxLen);
  if (!usedSet.has(base)) {
    usedSet.add(base);
    return base;
  }
  for (let i = 2; i <= 999; i++) {
    const suffix = ` (${i})`;
    const limit = Math.max(1, maxLen - suffix.length);
    const head = base.slice(0, limit).trimEnd() || base.slice(0, limit);
    const cand = `${head}${suffix}`;
    if (!usedSet.has(cand)) {
      usedSet.add(cand);
      return cand;
    }
  }
  const fallbackUnique = `${base.slice(0, Math.max(1, maxLen - 6))}_${Math.random().toString(36).slice(2, 7)}`;
  usedSet.add(fallbackUnique);
  return fallbackUnique;
}

function cloneCleanVersionEntry(v) {
  const rawName = String(v.name == null ? '' : v.name).trim().slice(0, 60);
  return {
    id: String(v.id || uid('pv')),
    name: rawName || '未命名版本',
    displayName: typeof v.displayName === 'string' ? v.displayName.trim().slice(0, 60) : '',
    description: String(v.description || ''),
    lorebook: typeof v.lorebook === 'string' ? v.lorebook : '',
    updatedAt: Number(v.updatedAt) || Date.now(),
  };
}

function cloneCleanVersions(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(v => v && typeof v === 'object')
    .map(cloneCleanVersionEntry);
}

export function buildPersonaMergePlan(personas, keepAvatarId, candidateAvatarIds, existingVersions = []) {
  const cleanPersonas = (Array.isArray(personas) ? personas : [])
    .filter(p => p && typeof p === 'object' && String(p.avatar_id || '').trim());

  const keepId = String(keepAvatarId == null ? '' : keepAvatarId).trim();
  const keepRaw = keepId ? cleanPersonas.find(p => String(p.avatar_id).trim() === keepId) : null;
  const cleanExisting = cloneCleanVersions(existingVersions);
  const planId = uid('merge');

  if (!keepRaw) {
    return {
      keepPersona: null,
      candidates: [],
      previewVersions: cleanExisting,
      planId,
    };
  }

  const keepRawName = String(keepRaw.name == null ? '' : keepRaw.name).trim().slice(0, 60);
  const keepAvatarCleanId = String(keepRaw.avatar_id).trim();
  const keepPersona = {
    avatar_id: keepAvatarCleanId,
    name: keepRawName || keepAvatarCleanId,
    description: String(keepRaw.description || ''),
    lorebook: typeof keepRaw.lorebook === 'string' ? keepRaw.lorebook : '',
    title: typeof keepRaw.title === 'string' ? keepRaw.title : '',
  };

  const personaById = new Map();
  cleanPersonas.forEach(p => {
    const id = String(p.avatar_id).trim();
    if (id && !personaById.has(id)) personaById.set(id, p);
  });

  const rawCandIds = candidateAvatarIds instanceof Set
    ? Array.from(candidateAvatarIds)
    : (Array.isArray(candidateAvatarIds) ? candidateAvatarIds : []);
  const seenCand = new Set();
  const uniqueCandIds = [];
  rawCandIds.forEach(cid => {
    const id = String(cid == null ? '' : cid).trim();
    if (!id || id === keepPersona.avatar_id || seenCand.has(id)) return;
    if (!personaById.has(id)) return;
    seenCand.add(id);
    uniqueCandIds.push(id);
  });

  const usedNames = new Set(cleanExisting.map(v => v.name));
  const keepDesc = keepPersona.description;
  const needsBackup = Boolean(
    keepDesc.trim()
    && !cleanExisting.some(v => v.description === keepDesc && (!v.displayName || v.displayName === keepPersona.name)),
  );
  if (needsBackup) {
    allocateUniqueLabel('原主描述', usedNames, '原主描述', 60);
  }

  const candidates = uniqueCandIds.map(id => {
    const oldP = personaById.get(id);
    const oldAvatarId = String(oldP.avatar_id).trim();
    const rawName = String(oldP.name == null ? '' : oldP.name).trim().slice(0, 60);
    const displayName = rawName;
    let stripped = rawName;
    if (keepRawName && rawName.startsWith(keepRawName) && rawName.length > keepRawName.length) {
      const tail = rawName
        .slice(keepRawName.length)
        .replace(/^[\s_\-·・/()（）【】\[\]]+/, '')
        .replace(/[)）】\]]+$/, '')
        .trim();
      if (tail) stripped = tail;
    }
    const labelBase = stripped || rawName || oldAvatarId || '分身版本';
    const versionName = allocateUniqueLabel(labelBase, usedNames, '分身版本', 60);
    return {
      avatar_id: oldAvatarId,
      name: rawName || oldAvatarId,
      versionName,
      displayName,
      description: String(oldP.description || ''),
      lorebook: typeof oldP.lorebook === 'string' ? oldP.lorebook : '',
    };
  });

  const previewVersions = applyPersonaMergeToVersions(cleanExisting, candidates, {
    keepPersona,
    includeKeepBackup: true,
  });

  return {
    keepPersona,
    candidates,
    previewVersions,
    planId,
  };
}

export function applyPersonaMergeToVersions(currentVersions, candidates, opts = {}) {
  const cfg = opts && typeof opts === 'object' ? opts : {};
  const next = cloneCleanVersions(currentVersions);
  const usedNames = new Set(next.map(v => v.name));
  const now = Number.isFinite(Number(cfg.now)) ? Number(cfg.now) : Date.now();

  if (cfg.keepPersona && typeof cfg.keepPersona === 'object' && cfg.includeKeepBackup !== false) {
    const keepDesc = String(cfg.keepPersona.description || '');
    const keepName = String(cfg.keepPersona.name == null ? '' : cfg.keepPersona.name).trim().slice(0, 60);
    const alreadyHasKeep = next.some(v => v.description === keepDesc && (!v.displayName || v.displayName === keepName));
    if (keepDesc.trim() && !alreadyHasKeep) {
      next.unshift({
        id: uid('pv'),
        name: allocateUniqueLabel('原主描述', usedNames, '原主描述', 60),
        displayName: keepName,
        description: keepDesc,
        lorebook: typeof cfg.keepPersona.lorebook === 'string' ? cfg.keepPersona.lorebook : '',
        updatedAt: now,
      });
    }
  }

  const candList = Array.isArray(candidates) ? candidates : [];
  for (let i = 0; i < candList.length; i++) {
    const c = candList[i];
    if (!c || typeof c !== 'object') continue;
    const rawLabel = String(c.versionName || c.name || c.avatar_id || '').trim() || '分身版本';
    const name = allocateUniqueLabel(rawLabel, usedNames, '分身版本', 60);
    const displayName = typeof c.displayName === 'string'
      ? c.displayName.trim().slice(0, 60)
      : String(c.name == null ? '' : c.name).trim().slice(0, 60);
    next.push({
      id: uid('pv'),
      name,
      displayName,
      description: String(c.description || ''),
      lorebook: typeof c.lorebook === 'string' ? c.lorebook : '',
      updatedAt: now,
    });
  }

  return next;
}

export function restorePersonaMergeVersions(undoSnapshot) {
  const rawList = Array.isArray(undoSnapshot)
    ? undoSnapshot
    : (undoSnapshot && typeof undoSnapshot === 'object'
        ? (undoSnapshot.versionsBackup ?? undoSnapshot.previousVersions ?? undoSnapshot.versions ?? [])
        : []);
  return cloneCleanVersions(rawList);
}

export function buildReleaseVersionToNativePayload(versionEntry, existingPersonas = []) {
  const v = versionEntry && typeof versionEntry === 'object' ? versionEntry : {};
  const personas = Array.isArray(existingPersonas)
    ? existingPersonas.filter(p => p && typeof p === 'object')
    : [];
  const existingNames = new Set(personas.map(p => String(p.name == null ? '' : p.name).trim()).filter(Boolean));
  const existingAvatarIds = new Set(personas.map(p => String(p.avatar_id == null ? '' : p.avatar_id).trim()).filter(Boolean));

  const baseName = String(v.displayName == null ? '' : v.displayName).trim()
    || String(v.name == null ? '' : v.name).trim()
    || '恢复的 User';
  const name = allocateUniqueLabel(baseName, existingNames, '恢复的 User', 60);

  const fileBase = name
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'persona';
  let suggestedAvatarId = `${fileBase}.png`;
  let idx = 2;
  while (existingAvatarIds.has(suggestedAvatarId)) {
    suggestedAvatarId = `${fileBase}_${idx}.png`;
    idx++;
  }

  return {
    name,
    description: String(v.description || ''),
    lorebook: typeof v.lorebook === 'string' ? v.lorebook : '',
    overwriteName: false,
    suggestedAvatarId,
  };
}

// =========================
// Extension & Built-in Module Availability Helpers (Zero-DOM, Pure)
// =========================

function normalizeExtKey(val) {
  return String(val == null ? '' : val)
    .trim()
    .toLowerCase()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '');
}

function getExtLeafCanonical(normKey) {
  if (!normKey) return '';
  const idx = normKey.lastIndexOf('/');
  const leaf = idx >= 0 ? normKey.slice(idx + 1) : normKey;
  return leaf.replace(/_/g, '-');
}

export function isExtensionEnabled(disabledList, extKey) {
  const normKey = normalizeExtKey(extKey);
  if (!normKey) return false;
  const keyLeaf = getExtLeafCanonical(normKey);

  let items = [];
  if (Array.isArray(disabledList)) {
    items = disabledList;
  } else if (
    !(disabledList instanceof String)
    && (
      disabledList instanceof Set
      || (disabledList && typeof disabledList === 'object' && typeof disabledList[Symbol.iterator] === 'function')
    )
  ) {
    items = Array.from(disabledList);
  }

  for (let i = 0; i < items.length; i++) {
    if (typeof items[i] !== 'string') continue;
    const normItem = normalizeExtKey(items[i]);
    if (!normItem) continue;
    if (normItem === normKey) return false;
    if (getExtLeafCanonical(normItem) === keyLeaf) return false;
  }
  return true;
}

export function canUseExternalOrganizer(opts = {}) {
  const cfg = opts && typeof opts === 'object' ? opts : {};
  const { orgSettings, disabledExtensions, hasActiveRuntime } = cfg;
  if (!orgSettings || typeof orgSettings !== 'object' || Array.isArray(orgSettings)) {
    return false;
  }
  if (!isExtensionEnabled(disabledExtensions, 'worldbook-organizer')) {
    return false;
  }
  return Boolean(hasActiveRuntime);
}

export function isBuiltinModuleEnabled(disabledExtensions, moduleName) {
  const key = String(moduleName == null ? '' : moduleName).trim();
  if (!key) return false;
  return isExtensionEnabled(disabledExtensions, key);
}

// =========================
// User Persona Card Filtering, Lock Protection & Char Grouping Helpers (Zero-DOM)
// =========================

export function getUnlockedPersonaIds(avatarIds, personaMeta = {}) {
  const list = Array.isArray(avatarIds) ? avatarIds : [];
  const meta = personaMeta && typeof personaMeta === 'object' ? personaMeta : {};
  return list.filter(id => !meta[id]?.locked);
}

export function filterAndSortPersonas(personas, personaMeta = {}, opts = {}) {
  const list = Array.isArray(personas) ? personas : [];
  const meta = personaMeta && typeof personaMeta === 'object' ? personaMeta : {};
  const activeAvatarId = String(opts.activeAvatarId || '');
  const tagFilter = String(opts.tag || '');
  const q = normalizeText(opts.search || '');
  const versionsMap = opts.personaVersions && typeof opts.personaVersions === 'object' ? opts.personaVersions : {};

  return list
    .filter(p => p && p.avatar_id)
    .map(p => {
      const m = meta[p.avatar_id] || {};
      const tags = Array.isArray(m.tags) ? m.tags : [];
      const locked = !!m.locked;
      const isActive = p.avatar_id === activeAvatarId;
      const versions = Array.isArray(versionsMap[p.avatar_id]) ? versionsMap[p.avatar_id] : [];
      return {
        ...p,
        tags,
        locked,
        isActive,
        versionCount: versions.length,
        _versionNames: versions.map(v => `${v.name || ''} ${v.displayName || ''}`).join(' '),
      };
    })
    .filter(item => {
      if (tagFilter === '__uncategorized__' && item.tags.length > 0) return false;
      if (tagFilter && tagFilter !== '__uncategorized__' && !item.tags.includes(tagFilter)) return false;
      if (q) {
        const hay = normalizeText(`${item.name} ${item.description} ${item.tags.join(' ')} ${item._versionNames}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.locked !== b.locked) return a.locked ? -1 : 1;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN');
    })
    .map(({ _versionNames, ...rest }) => rest);
}

// An explicit detail/audit choice wins, then the saved scheme choice, then the global default.
export function shouldSwitchSnapshotCharacter(snap, defaultApply, override) {
  if (typeof override === 'boolean') return override;
  if (typeof snap?.switchCharacter === 'boolean') return snap.switchCharacter;
  return defaultApply?.switchCharacter === true;
}

export function resolveSnapshotTargetCharId(snap, bindings = {}) {
  if (!snap || typeof snap !== 'object') return '';
  const charBindings = bindings && typeof bindings.characters === 'object' && bindings.characters ? bindings.characters : {};
  const matchedKey = Object.keys(charBindings).find(cid => charBindings[cid] === snap.id);
  if (matchedKey) return matchedKey;
  return String(snap.charId || '').trim();
}

export function groupCharactersForView(characters, charMeta = {}, bindings = {}, snapshots = [], opts = {}) {
  const list = Array.isArray(characters) ? characters : [];
  const meta = charMeta && typeof charMeta === 'object' ? charMeta : {};
  const charBindings = bindings && typeof bindings.characters === 'object' && bindings.characters ? bindings.characters : {};
  const snapList = Array.isArray(snapshots) ? snapshots : [];
  const activeCharId = String(opts.activeCharId || '');
  const filterTag = String(opts.filterTag || '');
  const q = normalizeText(opts.search || '');
  const presetTags = sanitizeTagList(opts.charTags || [], 40, 24);

  const filterSet = new Set(presetTags);
  const enriched = list
    .filter(c => c && c.id)
    .map(c => {
      const m = meta[c.id] || {};
      const series = String(m.series || '').trim();
      const versionLabel = String(m.versionLabel || '').trim();
      const note = String(m.note || '').trim();
      const tags = Array.isArray(m.tags) ? m.tags : [];
      if (series) filterSet.add(series);
      tags.forEach(t => filterSet.add(t));

      const defaultSnapshotId = charBindings[c.id] || '';
      const boundSnapIds = new Set();
      if (defaultSnapshotId && snapList.some(s => s && s.id === defaultSnapshotId)) {
        boundSnapIds.add(defaultSnapshotId);
      }
      snapList.forEach(s => {
        if (s && s.id && s.charId === c.id) boundSnapIds.add(s.id);
      });

      return {
        ...c,
        series,
        versionLabel,
        note,
        tags,
        defaultSnapshotId,
        boundCount: boundSnapIds.size,
        isActive: c.id === activeCharId,
      };
    });

  const filtered = enriched.filter(c => {
    if (filterTag === '__ungrouped__' && (c.series || c.tags.length > 0)) return false;
    if (filterTag && filterTag !== '__ungrouped__' && c.series !== filterTag && !c.tags.includes(filterTag)) return false;
    if (q) {
      const hay = normalizeText(`${c.name} ${c.series} ${c.versionLabel} ${c.note} ${c.tags.join(' ')}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const seriesMap = new Map();
  const standalone = [];
  filtered.forEach(c => {
    if (c.series) {
      if (!seriesMap.has(c.series)) seriesMap.set(c.series, []);
      seriesMap.get(c.series).push(c);
    } else {
      standalone.push(c);
    }
  });

  const sortItems = arr => arr.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const vl = String(a.versionLabel || '').localeCompare(String(b.versionLabel || ''), 'zh-CN');
    if (vl !== 0 && a.series && a.series === b.series) return vl;
    return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN');
  });

  const sections = [];
  Array.from(seriesMap.entries())
    .sort(([sa, ia], [sb, ib]) => {
      const aAct = ia.some(x => x.isActive);
      const bAct = ib.some(x => x.isActive);
      if (aAct !== bAct) return aAct ? -1 : 1;
      return sa.localeCompare(sb, 'zh-CN');
    })
    .forEach(([series, items]) => {
      sections.push({ type: 'series', series, items: sortItems(items) });
    });

  if (standalone.length) {
    sections.push({ type: 'standalone', series: '', items: sortItems(standalone) });
  }

  return {
    totalCount: enriched.length,
    filteredCount: filtered.length,
    ungroupedCount: enriched.filter(c => !c.series && !c.tags.length).length,
    allFilterTags: Array.from(filterSet),
    sections,
    items: filtered,
  };
}

// =========================
// Batch Tagging & Native-Parity Persona Editor Helpers
// =========================

export const PERSONA_DESCRIPTION_POSITIONS = Object.freeze({
  IN_PROMPT: 0,
  TOP_AN: 2,
  BOTTOM_AN: 3,
  AT_DEPTH: 4,
  NONE: 9,
});

export const PERSONA_DESCRIPTION_ROLES = Object.freeze({
  SYSTEM: 0,
  USER: 1,
  ASSISTANT: 2,
});

const VALID_PERSONA_POSITIONS = new Set(Object.values(PERSONA_DESCRIPTION_POSITIONS));
const VALID_PERSONA_ROLES = new Set(Object.values(PERSONA_DESCRIPTION_ROLES));

export function applyBatchTagsToMeta(metaMap, globalTags, itemIds, {
  addTags = [],
  removeTags = [],
  mode = 'persona',
} = {}) {
  const safeMeta = metaMap && typeof metaMap === 'object' && !Array.isArray(metaMap) ? metaMap : {};
  const cleanAdd = sanitizeTagList(addTags, 20, 24);
  const cleanRemove = sanitizeTagList(removeTags, 20, 24);
  const removeSet = new Set(cleanRemove);
  const nextGlobalTags = sanitizeTagList([...(Array.isArray(globalTags) ? globalTags : []), ...cleanAdd], 40, 24);
  const ids = Array.from(new Set((Array.isArray(itemIds) ? itemIds : []).map(x => String(x || '').trim()).filter(Boolean)));
  let changedCount = 0;

  for (const id of ids) {
    if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    const prev = safeMeta[id] && typeof safeMeta[id] === 'object' && !Array.isArray(safeMeta[id]) ? safeMeta[id] : {};
    const prevTags = sanitizeTagList(prev.tags, 20, 24);
    const nextTags = sanitizeTagList(
      [...prevTags.filter(tg => !removeSet.has(tg)), ...cleanAdd],
      20,
      24,
    );
    const unchanged = prevTags.length === nextTags.length && prevTags.every((tg, idx) => tg === nextTags[idx]);
    if (unchanged) continue;
    changedCount++;
    if (mode === 'char') {
      const hasOther = !!(prev.series || prev.versionLabel || prev.note);
      if (!nextTags.length && !hasOther) delete safeMeta[id];
      else safeMeta[id] = { ...prev, tags: nextTags };
    } else {
      const hasOther = !!prev.locked;
      if (!nextTags.length && !hasOther) delete safeMeta[id];
      else safeMeta[id] = { ...prev, tags: nextTags };
    }
  }

  return { changedCount, globalTags: nextGlobalTags };
}

export function normalizePersonaEditorPayload(raw = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const rawPos = Number(src.position);
  const position = VALID_PERSONA_POSITIONS.has(rawPos) ? rawPos : PERSONA_DESCRIPTION_POSITIONS.IN_PROMPT;
  const rawDepth = Math.round(Number(src.depth));
  const depth = Number.isFinite(rawDepth) ? Math.min(999, Math.max(0, rawDepth)) : 2;
  const rawRole = Number(src.role);
  const role = VALID_PERSONA_ROLES.has(rawRole) ? rawRole : PERSONA_DESCRIPTION_ROLES.SYSTEM;
  return {
    name: String(src.name ?? '').trim().slice(0, 60),
    title: String(src.title ?? '').trim().slice(0, 80),
    description: typeof src.description === 'string' ? src.description : String(src.description ?? ''),
    lorebook: typeof src.lorebook === 'string' ? src.lorebook.trim() : '',
    position,
    depth,
    role,
    isDefault: !!src.isDefault,
    bindCurrentChar: !!src.bindCurrentChar,
    bindCurrentChat: !!src.bindCurrentChat,
  };
}

export function updatePersonaConnections(existingConnections, charAvatar, shouldBind) {
  const target = String(charAvatar || '').trim();
  const base = Array.isArray(existingConnections)
    ? existingConnections
      .filter(c => c && typeof c === 'object' && typeof c.type === 'string' && c.id != null)
      .map(c => ({ ...c }))
    : [];
  if (!target) return base;
  const filtered = base.filter(c => !(c.type === 'character' && String(c.id) === target));
  if (shouldBind) {
    filtered.push({ type: 'character', id: target });
  }
  return filtered;
}

export function resolveSnapshotRegexDisplay(id, liveMap = null, cachedNames = null) {
  const key = String(id || '');
  let cachedName = '';
  if (cachedNames && typeof cachedNames === 'object' && Object.prototype.hasOwnProperty.call(cachedNames, key)) {
    cachedName = String(cachedNames[key] || '').trim();
  }

  if (liveMap instanceof Map) {
    if (liveMap.has(key)) {
      const liveName = String(liveMap.get(key) || '').trim();
      return { name: liveName || cachedName || '未命名正则', deleted: false };
    }
    // Confirmed missing from live catalog
    return { name: cachedName || '未命名正则', deleted: true, fallbackId: key };
  }

  if (liveMap && typeof liveMap === 'object') {
    if (Object.prototype.hasOwnProperty.call(liveMap, key)) {
      const liveName = String(liveMap[key] || '').trim();
      return { name: liveName || cachedName || '未命名正则', deleted: false };
    }
    return { name: cachedName || '未命名正则', deleted: true, fallbackId: key };
  }

  // Catalog unconfirmed (null / undefined): never falsely mark as removed.
  return { name: cachedName || '未命名正则', deleted: false, fallbackId: key };
}

const LEGACY_BACKUP_VERSION_RE = /^切换前备份(?:\s*[·•(（].*)?$/;
const AUTO_BACKUP_VERSION_RE = /^(?:切换前备份|默认|默认版本|自动备份|初始版本|backup)/i;

export function normalizePersonaVersionName(rawName) {
  const s = String(rawName || '').trim().slice(0, 60);
  if (!s) return '未命名版本';
  if (LEGACY_BACKUP_VERSION_RE.test(s)) return '默认原版';
  return s;
}

export function formatSnapshotPersonaSummary(persona) {
  if (!persona || typeof persona !== 'object') return '';
  const name = String(persona.name || '').trim();
  if (!name) return '';
  const ver = String(persona.versionName || '').trim();
  if (!ver || ver === name || AUTO_BACKUP_VERSION_RE.test(ver)) {
    return name;
  }
  return `${name}·${ver}`;
}

const API_SOURCE_LABELS = Object.freeze({
  custom: '自定义反代',
  openai: 'OpenAI',
  claude: 'Claude',
  makersuite: 'Google AI Studio',
  vertexai: 'Vertex AI',
  openrouter: 'OpenRouter',
  deepseek: 'DeepSeek',
  xai: 'xAI',
  moonshot: 'Moonshot',
  siliconflow: '硅基流动',
  groq: 'Groq',
  mistralai: 'Mistral',
  cohere: 'Cohere',
  minimax: 'MiniMax',
  fireworks: 'Fireworks',
  perplexity: 'Perplexity',
  zai: '智谱 AI',
});

const INTERNAL_BG_LABELS = Object.freeze({
  __transparent: '透明',
  transparent: '透明',
  __none: '无',
  none: '无',
  __default: '默认',
  default: '默认',
});

export function formatBackgroundDisplayName(raw) {
  let text = '';
  if (typeof raw === 'string') {
    text = raw;
  } else if (raw && typeof raw === 'object') {
    if (typeof raw.name === 'string' && raw.name.trim()) text = raw.name;
    else if (typeof raw.file === 'string' && raw.file.trim()) text = raw.file;
    else if (typeof raw.bgfile === 'string' && raw.bgfile.trim()) text = raw.bgfile;
    else if (typeof raw.title === 'string' && raw.title.trim()) text = raw.title;
    else if (typeof raw.label === 'string' && raw.label.trim()) text = raw.label;
  }
  const trimmed = String(text || '').trim();
  if (!trimmed || /^\[object\s+[^\]]+\]$/i.test(trimmed)) return '无';
  const low = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(INTERNAL_BG_LABELS, low)) {
    return INTERNAL_BG_LABELS[low];
  }
  const stripped = trimmed.replace(/\.(?:png|jpe?g|gif|webp|avif|svg|bmp|mp4)$/i, '').trim();
  const strippedLow = stripped.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(INTERNAL_BG_LABELS, strippedLow)) {
    return INTERNAL_BG_LABELS[strippedLow];
  }
  return stripped || '无';
}

export function formatApiSourceLabel(source) {
  const raw = String(source || '').trim();
  if (!raw) return '未指定';
  return API_SOURCE_LABELS[raw.toLowerCase()] || raw;
}

export function maskApiEndpoint(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw) ? raw : `https://${raw}`);
    if (parsed.host) return parsed.host;
  } catch (_) {}
  const stripped = raw.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  return stripped.split('/')[0].slice(0, 40) || raw.slice(0, 40);
}

/**
 * Resolve split character/global worldbook scope flags with 100% backward compatibility
 * for legacy schemes that only stored `scope.worldbooks`.
 */
export function resolveWorldbookScopes(scope) {
  const sc = scope && typeof scope === 'object' ? scope : {};
  const hasChar = typeof sc.charWorldbooks === 'boolean';
  const hasGlobal = typeof sc.globalWorldbooks === 'boolean';
  if (hasChar || hasGlobal) {
    const charWorldbooks = hasChar ? sc.charWorldbooks : !!sc.worldbooks;
    const globalWorldbooks = hasGlobal ? sc.globalWorldbooks : !!sc.worldbooks;
    return { charWorldbooks, globalWorldbooks, any: !!(charWorldbooks || globalWorldbooks) };
  }
  const legacy = sc.worldbooks === true;
  return { charWorldbooks: legacy, globalWorldbooks: legacy, any: legacy };
}

/**
 * Derive smart default auto-bind mode ('none' | 'char' | 'chat') for Save Snapshot page.
 */
export function computeSuggestedBindMode(state, draft) {
  if (!state?.charInfo?.id) return 'none';
  const sc = draft?.scope && typeof draft.scope === 'object' ? draft.scope : {};
  if (sc.charVersion === true || sc.charWorldbooks === true) return 'char';
  const selected = new Set(Array.isArray(draft?.selectedBooks) ? draft.selectedBooks : []);
  const charBooks = [
    state.charWorldbooks?.primary,
    ...(Array.isArray(state.charWorldbooks?.additional) ? state.charWorldbooks.additional : []),
    state.chatWorldbook,
  ].filter(Boolean);
  if (charBooks.some(bk => selected.has(bk))) return 'char';
  return 'none';
}

export function buildSchemeManifestRows(snap) {
  if (!snap || typeof snap !== 'object') return [];
  const sc = snap.scope && typeof snap.scope === 'object' ? snap.scope : {};
  const wbScopes = resolveWorldbookScopes(sc);

  const pOn = !!(sc.persona && snap.persona);
  const wbOn = !!(wbScopes.any && snap.worldbooks);
  const wbEntries = wbOn ? (snap.worldbooks.entries || {}) : {};
  const wbBookKeys = Object.keys(wbEntries);
  const wbOnCount = wbBookKeys.reduce((sum, bk) => sum + Object.values(wbEntries[bk] || {}).filter(Boolean).length, 0);

  let wbValue = '未包含';
  if (wbOn) {
    const charBookSet = new Set([
      snap.worldbooks?.char?.primary,
      ...(Array.isArray(snap.worldbooks?.char?.additional) ? snap.worldbooks.char.additional : []),
      snap.worldbooks?.chat,
    ].filter(Boolean));
    const globalBookSet = new Set(Array.isArray(snap.worldbooks?.global) ? snap.worldbooks.global : []);
    const hasSplitFlag = typeof sc.charWorldbooks === 'boolean' || typeof sc.globalWorldbooks === 'boolean';
    if (hasSplitFlag) {
      const charCount = wbScopes.charWorldbooks ? wbBookKeys.filter(bk => charBookSet.has(bk)).length : 0;
      const globalCount = wbScopes.globalWorldbooks ? wbBookKeys.filter(bk => globalBookSet.has(bk)).length : 0;
      const parts = [];
      if (wbScopes.charWorldbooks) parts.push(`${wbScopes.globalWorldbooks ? '角色' : '仅角色'} ${charCount || (wbScopes.globalWorldbooks ? 0 : wbBookKeys.length)} 本`);
      if (wbScopes.globalWorldbooks) parts.push(`${wbScopes.charWorldbooks ? '全局' : '仅全局'} ${globalCount || (wbScopes.charWorldbooks ? 0 : wbBookKeys.length)} 本`);
      wbValue = `${parts.join(' · ')} · ${wbOnCount} 条已开`;
    } else {
      wbValue = `${wbBookKeys.length} 本 · ${wbOnCount} 条已开`;
    }
  }

  const prOn = !!(sc.preset && snap.preset);
  const prPrompts = prOn ? Object.values(snap.preset.prompts || {}) : [];
  const prOnCount = prPrompts.filter(Boolean).length;

  const rgOn = !!(sc.regex && snap.regex);
  let rgOnCount = 0;
  let rgTotalCount = 0;
  if (rgOn) {
    ['global', 'character', 'preset'].forEach(k => {
      const vals = Object.values(snap.regex[k] || {});
      rgTotalCount += vals.length;
      rgOnCount += vals.filter(Boolean).length;
    });
  }

  const apiOn = !!(sc.api && snap.api);
  const apiVal = apiOn
    ? (snap.api.model || snap.api.profileName || formatApiSourceLabel(snap.api.source))
    : '未包含';

  const avatarsOn = !!(sc.avatars && snap.avatars && (snap.avatars.char || snap.avatars.user));

  return [
    {
      id: 'charVersion',
      label: '角色设定',
      value: sc.charVersion && snap.charVersion ? (snap.charVersion.name || '已包含') : '未包含',
      included: !!(sc.charVersion && snap.charVersion),
      tab: '',
    },
    {
      id: 'persona',
      label: '用户人设',
      value: pOn ? (formatSnapshotPersonaSummary(snap.persona) || '已包含') : '未包含',
      included: pOn,
      tab: '',
    },
    {
      id: 'preset',
      label: '预设',
      value: prOn ? `${snap.preset.name || '当前预设'} · ${prOnCount}/${prPrompts.length}` : '未包含',
      included: prOn,
      tab: 'preset',
    },
    {
      id: 'reasoning',
      label: '推理格式',
      value: sc.reasoning && snap.reasoning ? String(snap.reasoning) : '未包含',
      included: !!(sc.reasoning && snap.reasoning),
      tab: '',
    },
    {
      id: 'api',
      label: 'API 配置',
      value: apiVal,
      included: apiOn,
      tab: 'api',
    },
    {
      id: 'worldbooks',
      label: '世界书',
      value: wbValue,
      included: wbOn,
      tab: 'worldbooks',
    },
    {
      id: 'regex',
      label: '正则',
      value: rgOn ? `共 ${rgOnCount}/${rgTotalCount} 条已开` : '未包含',
      included: rgOn,
      tab: 'regex',
    },
    {
      id: 'theme',
      label: '酒馆主题',
      value: sc.theme && snap.theme ? String(snap.theme) : '未包含',
      included: !!(sc.theme && snap.theme),
      tab: '',
    },
    {
      id: 'background',
      label: '酒馆背景',
      value: sc.background && snap.background?.name ? formatBackgroundDisplayName(snap.background) : '未包含',
      included: !!(sc.background && snap.background?.name),
      tab: '',
    },
    {
      id: 'avatars',
      label: '专属头像',
      value: avatarsOn ? [snap.avatars.char ? 'Char' : '', snap.avatars.user ? 'User' : ''].filter(Boolean).join(' / ') : '未包含',
      included: avatarsOn,
      tab: '',
    },
    ...(sc.helperScripts || snap.helperScripts ? [{
      id: 'helperScripts',
      label: '酒馆助手脚本',
      value: (() => {
        if (!(sc.helperScripts && snap.helperScripts)) return '未包含';
        const gVals = Object.values(snap.helperScripts.global || {});
        const lVals = Object.values(snap.helperScripts.local || {});
        const on = gVals.filter(Boolean).length + lVals.filter(Boolean).length;
        const total = gVals.length + lVals.length;
        return `${on}/${total} 个已开`;
      })(),
      included: !!(sc.helperScripts && snap.helperScripts),
      tab: 'scripts',
    }] : []),
  ];
}

export function duplicateSnapshot(snap, existingNames = []) {
  if (!snap || typeof snap !== 'object') return null;
  const copy = structuredClone(snap);
  const existingSet = new Set((Array.isArray(existingNames) ? existingNames : []).map(n => String(n || '').trim()));
  const baseName = String(snap.name || '未命名方案').trim().slice(0, 52);
  let candidate = `${baseName} · 副本`;
  let idx = 2;
  while (existingSet.has(candidate)) {
    candidate = `${baseName} · 副本 ${idx}`;
    idx += 1;
  }
  copy.id = uid('snap');
  copy.name = candidate.slice(0, 60);
  copy.updatedAt = Date.now();
  return copy;
}

export function buildHomeSnapshotManifestItems(snap, bindings = null, {
  activeCharId = '',
  activeChatId = '',
  charNameMap = null,
} = {}) {
  if (!snap || typeof snap !== 'object') return { items: [], bindings: [] };
  const sc = snap.scope && typeof snap.scope === 'object' ? snap.scope : {};
  const wbScopes = resolveWorldbookScopes(sc);
  const items = [];

  // 1. Preset
  if (sc.preset && snap.preset) {
    const presetName = String(snap.preset.name || '').trim();
    if (presetName) {
      items.push({ kind: 'preset', label: '预设', value: presetName });
    }
  }

  // 2. User Persona
  if (sc.persona && snap.persona) {
    const pv = formatSnapshotPersonaSummary(snap.persona);
    if (pv) {
      items.push({ kind: 'persona', label: '人设', value: pv });
    }
  }

  // 3. Worldbooks (compatible with split charWorldbooks/globalWorldbooks and legacy worldbooks)
  if (wbScopes.any && snap.worldbooks) {
    const wbNames = new Set([
      ...Object.keys(snap.worldbooks.entries || {}),
      ...(Array.isArray(snap.worldbooks.global) ? snap.worldbooks.global : []),
      snap.worldbooks.char?.primary, snap.worldbooks.chat, snap.worldbooks.persona?.book,
      ...(Array.isArray(snap.worldbooks.char?.additional) ? snap.worldbooks.char.additional : []),
      ...(Array.isArray(snap.worldbooks.globalBooks) ? snap.worldbooks.globalBooks : []),
      ...(snap.worldbooks.charPrimary ? [snap.worldbooks.charPrimary] : []),
      ...(Array.isArray(snap.worldbooks.charAdditional) ? snap.worldbooks.charAdditional : []),
    ].filter(Boolean));
    const n = wbNames.size;
    const deletedCount = Array.isArray(snap.worldbooks.deletedBooks) ? snap.worldbooks.deletedBooks.length : 0;
    if (n > 0 || deletedCount > 0) {
      items.push({
        kind: 'worldbook',
        label: `${n} 本书`,
        warn: deletedCount > 0 ? `缺 ${deletedCount} 本` : '',
      });
    }
  }

  // 4. Regex
  if (sc.regex && snap.regex) {
    const rgCount = ['global', 'character', 'preset'].reduce(
      (sum, k) => sum + Object.values(snap.regex[k] || {}).filter(Boolean).length,
      0,
    );
    if (rgCount > 0) {
      items.push({ kind: 'regex', label: `${rgCount} 正则` });
    }
  }

  // 5. API / Model
  if (sc.api && snap.api) {
    const rawModel = String(snap.api.model || '').trim();
    const model = rawModel.replace(/^(?:models|openai|anthropic|google|openrouter|custom)\//i, '').replace(/^[^/]+\//, '');
    const profile = String(snap.api.profileName || '').trim();
    const apiLabel = model || profile || formatApiSourceLabel(snap.api.source);
    if (apiLabel && apiLabel !== '未指定') {
      items.push({ kind: 'api', label: 'API', value: apiLabel });
    }
  }

  // Keep labels stable for consumers; names are separate display values.
  const named = v => String(typeof v === 'string' ? v : (v?.name || v?.label || v?.title || '')).trim();
  if (sc.charVersion && snap.charVersion) {
    const GENERIC_CHAR_VER_NAMES = new Set(['', '当前设定', '默认', '默认版本', '原版', 'default', 'current']);
    const name = named(snap.charVersion);
    const generic = GENERIC_CHAR_VER_NAMES.has(name.toLowerCase());
    items.push({ kind: 'charVersion', label: '角色设定', value: generic ? '' : name,
      displayText: generic ? '角色设定' : `角色 · ${name}`, title: `角色设定：${generic ? '当前设定' : name}` });
  }
  if (sc.reasoning && snap.reasoning) items.push({ kind: 'reasoning', label: '推理', value: named(snap.reasoning) });
  if (sc.theme && (snap.theme || snap.themeName)) items.push({ kind: 'theme', label: '主题', value: named(snap.theme) || named(snap.themeName) });
  if (sc.background && snap.background) items.push({ kind: 'background', label: '背景', value: formatBackgroundDisplayName(snap.background) });
  if (sc.helperScripts && snap.helperScripts) items.push({ kind: 'scripts', label: '脚本', value: named(snap.helperScripts) });

  // Global binding badges (always shown even if no active character is open)
  const bindingItems = [];
  if (bindings && typeof bindings === 'object' && snap.id) {
    const { boundChars, boundChats } = getBoundTargetsForSnapshot(bindings, snap.id);
    const getName = cid => {
      if (charNameMap instanceof Map) return charNameMap.get(cid) || cid;
      if (charNameMap && typeof charNameMap === 'object') return charNameMap[cid] || cid;
      return cid;
    };
    if (boundChars.length === 1) {
      const cid = boundChars[0];
      bindingItems.push({
        kind: 'bind-char',
        label: `绑角色 · ${getName(cid)}`,
        isCurrent: !!activeCharId && cid === activeCharId,
      });
    } else if (boundChars.length > 1) {
      bindingItems.push({
        kind: 'bind-char',
        label: `绑 ${boundChars.length} 角色`,
        isCurrent: !!activeCharId && boundChars.includes(activeCharId),
      });
    }
    if (boundChats.length > 0) {
      bindingItems.push({
        kind: 'bind-chat',
        label: `绑 ${boundChats.length} 聊天`,
        isCurrent: !!activeChatId && boundChats.includes(activeChatId),
      });
    }
  }

  return { items, bindings: bindingItems };
}

export function buildHomeSnapshotSummary(snap, { isChatBound = false, isCharBound = false } = {}) {
  if (!snap || typeof snap !== 'object') return '';
  const sc = snap.scope && typeof snap.scope === 'object' ? snap.scope : {};
  const parts = [];
  const charName = String(snap.charName || '').trim();
  if (charName) parts.push(charName);
  if (sc.preset && snap.preset) {
    const presetName = String(snap.preset.name || '').trim();
    if (presetName) parts.push(presetName);
  }
  if (sc.persona && snap.persona) {
    const pv = formatSnapshotPersonaSummary(snap.persona);
    if (pv) parts.push(pv);
  }
  if (sc.worldbooks && snap.worldbooks) {
    const n = Object.keys(snap.worldbooks.entries || {}).length;
    parts.push(`${n} 本书`);
    if (Array.isArray(snap.worldbooks.deletedBooks) && snap.worldbooks.deletedBooks.length) {
      parts.push(`缺少 ${snap.worldbooks.deletedBooks.length} 本书`);
    }
  }
  if (sc.regex && snap.regex) {
    const rgCount = ['global', 'character', 'preset'].reduce(
      (sum, k) => sum + Object.values(snap.regex[k] || {}).filter(Boolean).length,
      0,
    );
    if (rgCount > 0) parts.push(`${rgCount} 正则`);
  }
  if (sc.api && snap.api) {
    const rawModel = String(snap.api.model || '').trim();
    const model = rawModel.replace(/^(?:models|openai|anthropic|google|openrouter|custom)\//i, '').replace(/^[^/]+\//, '');
    const profile = String(snap.api.profileName || '').trim();
    const apiLabel = model || profile || formatApiSourceLabel(snap.api.source);
    if (apiLabel && apiLabel !== '未指定') parts.push(apiLabel);
  }
  if (isChatBound) parts.push('已绑聊天');
  if (isCharBound) parts.push('已绑角色');
  return parts.join(' · ');
}

export function resolveCharacterDescriptionText(details) {
  if (!details || typeof details !== 'object') return '';
  const desc = String(details.description || '').trim();
  if (desc) return desc;
  const fallback = [];
  const personality = String(details.personality || '').trim();
  const scenario = String(details.scenario || '').trim();
  if (personality) fallback.push(`性格：${personality}`);
  if (scenario) fallback.push(`场景：${scenario}`);
  return fallback.join('\n\n');
}

export function needsLazyCharacterFetch(details) {
  if (!details || typeof details !== 'object') return true;
  if (details._loaded) return false;
  const hasDesc = !!String(details.description || '').trim();
  const hasPers = !!String(details.personality || '').trim();
  const hasScen = !!String(details.scenario || '').trim();
  const hasGreet = !!String(details.firstMes || '').trim();
  return !hasDesc && !hasPers && !hasScen && !hasGreet;
}

export function toggleDraftDimensionOff(draft, dim) {
  if (!draft || typeof draft !== 'object') return draft;
  draft.scope = draft.scope && typeof draft.scope === 'object' ? draft.scope : {};
  draft.scope[dim] = false;
  if (dim === 'worldbooks') {
    draft.scope.charWorldbooks = false;
    draft.scope.globalWorldbooks = false;
    draft.scope.worldbookBindings = false;
    draft.scope.worldbookStrategies = false;
    draft.worldbooks = null;
  } else if (dim === 'charWorldbooks' || dim === 'globalWorldbooks') {
    const nextScopes = resolveWorldbookScopes(draft.scope);
    draft.scope.worldbooks = nextScopes.any;
    if (!nextScopes.any) {
      draft.scope.worldbookBindings = false;
      draft.scope.worldbookStrategies = false;
      draft.worldbooks = null;
    }
  } else if (['charVersion', 'reasoning', 'theme', 'background', 'greeting', 'avatars'].includes(dim)) {
    delete draft[dim];
    delete draft.scope[dim];
  } else if (dim === 'helperScripts') {
    draft.helperScripts = null;
  } else {
    draft[dim] = null;
  }
  return draft;
}

export const SNAPSHOT_SORT_MODES = [
  { id: 'updatedAt', label: '最近更新' },
  { id: 'lastUsed', label: '最近使用' },
  { id: 'createdAt', label: '创建时间' },
  { id: 'name', label: '名称排序' },
  { id: 'tokens', label: 'Token 占用' },
];

export function estimateSnapshotQuickTokens(snap) {
  if (!snap || typeof snap !== 'object') return 0;
  let score = 0;
  const sc = snap.scope || {};
  if (sc.persona && snap.persona?.description) score += String(snap.persona.description).length;
  if (sc.charVersion && snap.charVersion?.fields) {
    Object.values(snap.charVersion.fields).forEach(v => { score += String(v || '').length; });
  }
  if (sc.preset && snap.preset?.prompts) {
    score += Object.values(snap.preset.prompts).filter(Boolean).length * 120;
  }
  if (sc.worldbooks && snap.worldbooks?.entries) {
    Object.values(snap.worldbooks.entries).forEach(bookMap => {
      score += Object.values(bookMap || {}).filter(Boolean).length * 90;
    });
  }
  if (sc.regex && snap.regex) {
    ['global', 'character', 'preset'].forEach(k => {
      score += Object.values(snap.regex[k] || {}).filter(Boolean).length * 30;
    });
  }
  return score;
}

export function sortSnapshots(list, { sortBy = 'updatedAt', pinnedFirst = true, tokenScore = estimateSnapshotQuickTokens } = {}) {
  if (!Array.isArray(list)) return [];
  const mode = SNAPSHOT_SORT_MODES.some(m => m.id === sortBy) ? sortBy : 'updatedAt';
  const copy = [...list];
  copy.sort((a, b) => {
    if (pinnedFirst) {
      const aStar = a?.starred ? 0 : 1;
      const bStar = b?.starred ? 0 : 1;
      if (aStar !== bStar) return aStar - bStar;
    }
    if (mode === 'name') {
      return String(a?.name || '').localeCompare(String(b?.name || ''), 'zh-CN');
    }
    if (mode === 'tokens') {
      return (tokenScore(b) || 0) - (tokenScore(a) || 0);
    }
    if (mode === 'createdAt') {
      const at = Number(a?.createdAt || a?.updatedAt || 0);
      const bt = Number(b?.createdAt || b?.updatedAt || 0);
      return bt - at;
    }
    if (mode === 'updatedAt') {
      return (Number(b?.updatedAt || 0)) - (Number(a?.updatedAt || 0));
    }
    const aUsed = Number(a?.lastUsedAt || a?.updatedAt || 0);
    const bUsed = Number(b?.lastUsedAt || b?.updatedAt || 0);
    if (bUsed !== aUsed) return bUsed - aUsed;
    return (Number(b?.updatedAt || 0)) - (Number(a?.updatedAt || 0));
  });
  return copy;
}

export function formatUserError(err, fallback = '未知错误') {
  const rawMsg = typeof err === 'string' ? err.trim() : String(err?.message || err?.reason?.message || '').trim();
  const errName = (err && typeof err === 'object' && err.name && err.name !== 'Error') ? String(err.name).trim() : '';
  const raw = rawMsg || errName;
  if (!raw) return fallback;
  if (/QuotaExceededError/i.test(raw) || /QuotaExceededError/i.test(errName)) return '本地存储空间不足，请清理旧缓存后重试';
  if (/Load failed|Failed to fetch|NetworkError|AbortError/i.test(raw)) return `网络或酒馆接口连接异常（${raw.slice(0, 48)}）`;
  const clean = raw.split(/\r?\n/)[0].replace(/\s+/g, ' ').trim();
  const withName = (errName && !clean.startsWith(errName)) ? `${errName}: ${clean}` : clean;
  return withName.length > 96 ? `${withName.slice(0, 95)}…` : withName;
}
export function formatActionError(actionLabel, err) {
  const label = String(actionLabel || '执行操作').trim().replace(/失败[：:]?$/, '');
  if (typeof console !== 'undefined' && typeof console.error === 'function') console.error('[Curio]', label, err);
  return `${label}失败：${formatUserError(err, '未知错误')}`;
}

export function findCharacterByAvatarOrId(chars, target) {
  const key = String(target ?? '').trim();
  if (!key || !Array.isArray(chars)) return null;
  const exactAvatar = chars.find(c => c && String(c.avatar || '') === key);
  if (exactAvatar) return exactAvatar;
  const exactId = chars.find(c => c && String(c.id || '') === key);
  if (exactId) return exactId;
  const norm = v => String(v || '').trim().replace(/\.png$/i, '').toLowerCase();
  const keyNorm = norm(key);
  if (!keyNorm) return null;
  return chars.find(c => c && (norm(c.avatar) === keyNorm || norm(c.fileName) === keyNorm))
    || chars.find(c => c && norm(c.id) === keyNorm)
    || chars.find(c => c?.avatar && norm(String(c.avatar).replace(/\.[^/.]+$/, '')) === keyNorm)
    || chars.find(c => c && !c.avatar && String(c.name || '') === key)
    || null;
}

export function getEffectivePageSize(state) {
  const size = Number(state?.store?.settings?.pageSize);
  return [5, 10, 15, 25, 50].includes(size) ? size : DEFAULT_PAGE_SIZE;
}
export function applyFrozenSnapshotOrder(list, ids) {
  if (!Array.isArray(ids)) return list;
  const order = new Map(ids.map((id, i) => [id, i]));
  return [...list].sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1));
}

export const MAX_RECENT_WORLDBOOKS = 25;

export function normalizeRecentWorldbookRecords(raw, maxItems = MAX_RECENT_WORLDBOOKS) {
  const arr = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const isObj = item && typeof item === 'object';
    const name = String(isObj ? item.name : item || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const ts = isObj && Number.isFinite(Number(item.ts)) ? Number(item.ts) : 0;
    out.push({ name, ts });
    if (out.length >= maxItems) break;
  }
  return out;
}

export function pruneRecentWorldbookRecords(records, validWorldbooks = null, maxItems = MAX_RECENT_WORLDBOOKS) {
  const normalized = normalizeRecentWorldbookRecords(records, maxItems);
  if (!validWorldbooks) return normalized;
  const validSet = validWorldbooks instanceof Set
    ? validWorldbooks
    : new Set(Array.isArray(validWorldbooks) ? validWorldbooks.map(x => String(x || '').trim()).filter(Boolean) : []);
  return normalized.filter(r => validSet.has(r.name)).slice(0, maxItems);
}

export function upsertRecentWorldbookRecord(records, bookName, now = Date.now(), maxItems = MAX_RECENT_WORLDBOOKS) {
  const key = String(bookName || '').trim();
  const base = normalizeRecentWorldbookRecords(records, maxItems);
  if (!key) return base;
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  return [{ name: key, ts }, ...base.filter(r => r.name !== key)].slice(0, maxItems);
}

export function isBaibaiMasterGroup(group) {
  return !!(group && typeof group === 'object' && !group.managedByMembers);
}

export function computeEffectivePresetEnabledCount(presetNorm, promptStateMap = null, groupStateMap = null) {
  const prompts = Array.isArray(presetNorm?.prompts) ? presetNorm.prompts : [];
  const groupsById = presetNorm?.groupsById && typeof presetNorm.groupsById === 'object' ? presetNorm.groupsById : {};
  const promptGroupMap = presetNorm?.promptGroupMap && typeof presetNorm.promptGroupMap === 'object' ? presetNorm.promptGroupMap : {};
  let effectiveOnCount = 0;
  let rawOnCount = 0;
  for (const p of prompts) {
    if (!p) continue;
    const pid = String(p.id ?? p.identifier ?? '');
    const rawOn = promptStateMap && typeof promptStateMap.has === 'function' && promptStateMap.has(pid)
      ? !!promptStateMap.get(pid)
      : !!p.enabled;
    if (rawOn) rawOnCount += 1;
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, pid) ? promptGroupMap[pid] : '';
    const grp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    if (isBaibaiMasterGroup(grp)) {
      const groupOn = groupStateMap && typeof groupStateMap.has === 'function' && groupStateMap.has(gid)
        ? !!groupStateMap.get(gid)
        : grp.enabled !== false;
      if (rawOn && groupOn) effectiveOnCount += 1;
    } else if (rawOn) {
      effectiveOnCount += 1;
    }
  }
  return { effectiveOnCount, rawOnCount, totalCount: prompts.length };
}

export function resolveEffectivePromptOrderTargets(presetNorm, promptMap = {}, groupMap = {}, savedMemoryMap = {}) {
  const prompts = Array.isArray(presetNorm?.prompts) ? presetNorm.prompts : [];
  const groupsById = presetNorm?.groupsById && typeof presetNorm.groupsById === 'object' ? presetNorm.groupsById : {};
  const promptGroupMap = presetNorm?.promptGroupMap && typeof presetNorm.promptGroupMap === 'object' ? presetNorm.promptGroupMap : {};
  const effectiveGroupMap = { ...(groupMap && typeof groupMap === 'object' ? groupMap : {}) };
  const effectivePromptOrder = {};
  const memoryUpdates = {};

  // 1. Conflict linkage: explicitly enabling a member prompt inside an OFF Baibai group auto-enables its group master switch
  for (const [pid, wanted] of Object.entries(promptMap || {})) {
    if (!wanted) continue;
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, pid) ? promptGroupMap[pid] : '';
    const grp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    if (!isBaibaiMasterGroup(grp)) continue;
    const explicitlyForcedOff = Object.prototype.hasOwnProperty.call(groupMap || {}, gid) && !groupMap[gid];
    const currentGroupOn = Object.prototype.hasOwnProperty.call(effectiveGroupMap, gid)
      ? !!effectiveGroupMap[gid]
      : grp.enabled !== false;
    if (!currentGroupOn && !explicitlyForcedOff) {
      effectiveGroupMap[gid] = true;
    }
  }

  // 2. Compute effective native prompt_order enabled states while preserving member check memory
  for (const p of prompts) {
    if (!p) continue;
    const pid = String(p.id ?? p.identifier ?? '');
    const hasExplicitPrompt = Object.prototype.hasOwnProperty.call(promptMap || {}, pid);
    const gid = Object.prototype.hasOwnProperty.call(promptGroupMap, pid) ? promptGroupMap[pid] : '';
    const grp = gid && Object.prototype.hasOwnProperty.call(groupsById, gid) ? groupsById[gid] : null;
    if (!isBaibaiMasterGroup(grp)) {
      if (hasExplicitPrompt) effectivePromptOrder[pid] = !!promptMap[pid];
      continue;
    }
    const hasExplicitGroup = Object.prototype.hasOwnProperty.call(effectiveGroupMap, gid);
    const groupOn = hasExplicitGroup ? !!effectiveGroupMap[gid] : grp.enabled !== false;
    const hasSavedMem = Object.prototype.hasOwnProperty.call(savedMemoryMap || {}, pid);
    const remembered = hasExplicitPrompt
      ? !!promptMap[pid]
      : (hasSavedMem ? !!savedMemoryMap[pid] : !!p.enabled);

    if (!groupOn) {
      // Group master switch is OFF: preserve check memory, force native prompt_order disabled so ST never sends it
      if (hasExplicitGroup || hasExplicitPrompt) {
        memoryUpdates[pid] = remembered;
        effectivePromptOrder[pid] = false;
      }
    } else {
      // Group master switch is ON: restore remembered check state (or explicit prompt target)
      if (hasExplicitPrompt) {
        effectivePromptOrder[pid] = !!promptMap[pid];
        memoryUpdates[pid] = !!promptMap[pid];
      } else if (hasExplicitGroup) {
        effectivePromptOrder[pid] = remembered;
      }
    }
  }

  return { effectivePromptOrder, effectiveGroupMap, memoryUpdates };
}

// ── Normalized comparison & dirty-check helpers ────────────────────────────────
export function normalizeMultilineText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\r\n?/g, '\n');
}

export function normalizeComparableValue(value, ignoreKeys = null) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return normalizeMultilineText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map(item => normalizeComparableValue(item, ignoreKeys));
  if (typeof value === 'object') {
    const out = {};
    const keys = Object.keys(value).sort();
    for (const k of keys) {
      if (ignoreKeys && ignoreKeys.has(k)) continue;
      const v = value[k];
      if (v === undefined || v === null || v === '') continue;
      out[k] = normalizeComparableValue(v, ignoreKeys);
    }
    return out;
  }
  return String(value);
}

export function areNormalizedValuesEqual(a, b, ignoreKeys = null) {
  try {
    return JSON.stringify(normalizeComparableValue(a, ignoreKeys))
      === JSON.stringify(normalizeComparableValue(b, ignoreKeys));
  } catch (_) {
    return false;
  }
}

export function diffPersonaDraftFields(draft, baseline) {
  if (!draft) return [];
  if (!baseline) return ['人设内容'];
  const changed = [];
  if (draft.pendingAvatarFile) changed.push('头像');
  if (normalizeMultilineText(draft.name) !== normalizeMultilineText(baseline.name)) changed.push('人设名称');
  if (Object.prototype.hasOwnProperty.call(baseline, 'title')
    && normalizeMultilineText(draft.title) !== normalizeMultilineText(baseline.title)) {
    changed.push('人设标题');
  }
  if (normalizeMultilineText(draft.description) !== normalizeMultilineText(baseline.description)) changed.push('人设正文');
  if (Object.prototype.hasOwnProperty.call(baseline, 'lorebook')
    && normalizeMultilineText(draft.lorebook) !== normalizeMultilineText(baseline.lorebook)) {
    changed.push('绑定世界书');
  }
  if (Object.prototype.hasOwnProperty.call(baseline, 'position')
    && (Number(draft.position) !== Number(baseline.position)
      || Number(draft.depth) !== Number(baseline.depth)
      || Number(draft.role) !== Number(baseline.role))) {
    changed.push('注入设置');
  }
  if (Object.prototype.hasOwnProperty.call(baseline, 'isDefault')
    && !!draft.isDefault !== !!baseline.isDefault) {
    changed.push('默认人设');
  }
  if ((Object.prototype.hasOwnProperty.call(baseline, 'bindCurrentChar') && !!draft.bindCurrentChar !== !!baseline.bindCurrentChar)
    || (Object.prototype.hasOwnProperty.call(baseline, 'bindCurrentChat') && !!draft.bindCurrentChat !== !!baseline.bindCurrentChat)) {
    changed.push('绑定关系');
  }
  return changed;
}

export function isPersonaPayloadEqualToLive(target, live) {
  if (!target || !live) return false;
  const targetName = normalizeMultilineText(target.name ?? target.displayName ?? live.name);
  const liveName = normalizeMultilineText(live.name);
  const targetDesc = normalizeMultilineText(target.description);
  const liveDesc = normalizeMultilineText(live.description);
  const targetLore = normalizeMultilineText(target.lorebook ?? live.lorebook);
  const liveLore = normalizeMultilineText(live.lorebook);
  return targetName === liveName && targetDesc === liveDesc && targetLore === liveLore;
}

const SNAPSHOT_DIRTY_IGNORE_KEYS = new Set(['updatedAt']);

export function isSnapshotDraftDirty(draft, baseline) {
  if (!draft && !baseline) return false;
  if (!draft || !baseline) return true;
  return !areNormalizedValuesEqual(draft, baseline, SNAPSHOT_DIRTY_IGNORE_KEYS);
}
