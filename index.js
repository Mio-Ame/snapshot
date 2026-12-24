// Snapshot · 快照管家 v1.0.0 — SillyTavern / TauriTavern Native Extension Entry Orchestrator
// Modular architecture: core.js | api.js | skin.js | drawer.js | tabs.js | subpages.js | index.js

import {
  applyPersonaMergeToVersions,
  applyPresetMigrationToSnapshots,
  buildCleanCopyText,
  buildPersonaMergePlan,
  buildReleaseVersionToNativePayload,
  clampHandleY,
  detectProliferatedPersonas,
  escapeHtml,
  exportStoreJson,
  inspectSnapshotHealth,
  inspectTagHygiene,
  markStoreOnWorldbookDeleted,
  migrateStoreOnWorldbookRename,
  nameWithSnapshotRoute,
  parseImportJson,
  resolveBindingForContext,
  restorePersonaMergeVersions,
  splitSnapshotRoute,
  suggestSnapshotNames,
  uid,
} from './core.js';

import {
  Host,
  MAX_BOOK_CACHE,
  applySnapshotLive,
  autoBackupPersonaBeforeOverwrite,
  captureLiveSnapshot,
  emitWindowEvent,
  eventSource,
  event_types,
  getDefaultSnapshotBooks,
  isNativePersonaBarEnabled,
  loadStore,
  persistStore,
  readCurrentCharInfo,
  readCurrentChatId,
  setApplyConfirmHooks,
  setToastHandler,
  getIsApplyingSnapshot,
} from './api.js';

import {
  CUSTOM_CSS_TEMPLATE,
  applyPresetToSkin,
  applySkinToShadow,
  clearBgImage,
  exportCssProfilesJson,
  loadBgImageUrl,
  parseCssProfilesJson,
  sanitizeSkinSettings,
  saveBgImage,
} from './skin.js';

import {
  MENU_ENTRY_ID,
  NATIVE_PERSONA_BAR_ID,
  SETTINGS_BOX_ID,
  createDrawerShell,
} from './drawer.js';

import {
  renderFooter,
  renderHeader,
  renderPresetTab,
  renderRegexTab,
  renderSnapshotsTab,
  renderTabs,
  renderUserTab,
  renderWorldbookTab,
  visiblePresetGroupNodes,
  presetNodeCollapsed,
  presetFoldKey,
} from './tabs.js';

import {
  renderAppearanceSubpage,
  renderBindSnapshotSubpage,
  renderBindingsConfirmSubpage,
  renderBookPickerSubpage,
  renderEditSnapshotMetaSubpage,
  renderGlobalBooksConfirmSubpage,
  renderMissingAuditSubpage,
  renderPresetSyncSubpage,
  renderSaveSnapshotSubpage,
  renderSettingsSubpage,
  renderViewSnapshotSubpage,
} from './subpages.js';

let activeCleanup = null;

function downloadJsonFile(filename, content) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyTextSafe(text, toast) {
  try {
    await navigator.clipboard.writeText(String(text || ''));
    toast('已复制到剪贴板', 'success');
  } catch (_) {
    try {
      const ta = document.createElement('textarea');
      ta.value = String(text || '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('已复制到剪贴板', 'success');
    } catch (__) {
      toast('复制失败，请手动选中复制', 'error');
    }
  }
}

function initExtension() {
  if (activeCleanup) {
    try { activeCleanup(); } catch (_) {}
    activeCleanup = null;
  }
  document.getElementById('snapshot-ext-host')?.remove();
  document.getElementById(MENU_ENTRY_ID)?.remove();
  document.getElementById(SETTINGS_BOX_ID)?.remove();
  document.getElementById(NATIVE_PERSONA_BAR_ID)?.remove();

  const ac = new AbortController();
  const state = {
    open: false,
    tab: 'snapshots', // snapshots | user | worldbook | preset | regex
    store: loadStore(),
    charInfo: { id: '', name: '', avatar: '' },
    chatId: '',
    personas: [],
    currentPersona: null,
    worldbooks: [],
    globalWorldbooks: [],
    charWorldbooks: { primary: null, additional: [] },
    chatWorldbook: null,
    presets: [],
    loadedPresetName: '',
    livePresetNorm: { prompts: [], groups: [], groupsById: {}, promptGroupMap: {} },
    regexList: [],

    // Snapshots tab
    snapGroup: '',
    snapSearch: '',
    snapBatchMode: false,
    snapSelectedIds: new Set(),

    // User tab
    viewPersonaId: '',
    userView: 'main', // main | diff | merge
    userInlineEditor: '', // '' | rename | body | savever
    userSearch: '',
    expandedPvIds: new Set(),
    userDiff: { leftId: '', rightId: '' },
    userMerge: { keepId: '', absorbIds: [], query: '', deleteOld: false, orphanAvatars: [] },
    lastPersonaMergeUndo: null,

    // Worldbook tab
    activeBook: '',
    wbEntrySearch: '',
    wbOnlyOn: false,
    expandedWbUids: new Set(),
    bookEntriesCache: new Map(),

    // Preset tab
    viewPresetName: '',
    presetSearch: '',
    presetOnlyOn: false,
    presetFoldState: {},
    expandedPresetIds: new Set(),
    lastPresetSyncUndo: null,

    // Regex tab
    regexScope: 'global',
    regexSearch: '',
    regexOnlyOn: false,
    expandedRegexIds: new Set(),

    // Skin runtime
    bgObjectUrl: '',
  };

  let shell = null;

  function applySkinNow() {
    if (!shell) return;
    applySkinToShadow(shell.root, shell.customStyle, state.store.settings.skin, state.bgObjectUrl);
  }

  function updateHandleConfig() {
    if (!shell) return;
    shell.setHandleConfig({
      showHandle: state.store.settings.showHandle !== false,
      handleSide: state.store.settings.handleSide === 'right' ? 'right' : 'left',
      handleY: clampHandleY(state.store.settings.handleY, 0.38),
    });
    syncSettingsBox();
  }

  shell = createDrawerShell({
    signal: ac.signal,
    onToggleOpen: nextOpen => {
      if (nextOpen) openDrawer();
      else closeDrawer();
    },
    onHandleMoved: ({ handleSide, handleY }) => {
      state.store.settings.handleSide = handleSide;
      state.store.settings.handleY = handleY;
      persistStore(state.store);
      syncSettingsBox();
    },
    onSubpageChange: () => {
      renderSubpage();
    },
    onConfirmExpire: () => {
      if (state.open) {
        renderActiveTab();
        renderSubpage();
      }
    },
  });

  setToastHandler((msg, type) => shell.toast(msg, type));

  setApplyConfirmHooks({
    globalBooks: (snap, diff) => new Promise(resolve => {
      if (!state.open) openDrawer();
      shell.openSubpage({
        type: 'globalBooksConfirm',
        snapshot: snap,
        diff,
        resolve,
      });
    }),
    bindings: (snap, diff) => new Promise(resolve => {
      if (!state.open) openDrawer();
      shell.openSubpage({
        type: 'bindingsConfirm',
        snapshot: snap,
        diff,
        resolve,
      });
    }),
  });

  // LRU Worldbook Entry Cache
  function getCachedBookEntries(bookName) {
    if (!bookName || !state.bookEntriesCache.has(bookName)) return null;
    const val = state.bookEntriesCache.get(bookName);
    state.bookEntriesCache.delete(bookName);
    state.bookEntriesCache.set(bookName, val);
    return val;
  }

  function setCachedBookEntries(bookName, list) {
    if (!bookName) return;
    if (state.bookEntriesCache.has(bookName)) state.bookEntriesCache.delete(bookName);
    state.bookEntriesCache.set(bookName, list);
    while (state.bookEntriesCache.size > MAX_BOOK_CACHE) {
      const oldest = state.bookEntriesCache.keys().next().value;
      state.bookEntriesCache.delete(oldest);
    }
  }

  async function ensureBookEntries(bookName, force = false) {
    if (!bookName) return [];
    if (!force) {
      const cached = getCachedBookEntries(bookName);
      if (cached) return cached;
    }
    const list = await Host.getWorldbookEntries(bookName);
    setCachedBookEntries(bookName, list);
    return list;
  }

  function syncPresetViewData() {
    if (state.viewPresetName
      && (state.viewPresetName === state.loadedPresetName || !state.presets.includes(state.viewPresetName))) {
      state.viewPresetName = '';
    }
    if (state.viewPresetName) {
      const norm = Host.getPresetByNameNormalized(state.viewPresetName);
      if (norm) {
        state.livePresetNorm = norm;
        return;
      }
      state.viewPresetName = '';
    }
    state.livePresetNorm = Host.getLiveNormalizedPreset();
  }

  async function refreshAll(forceBookReload = false) {
    state.store = loadStore();
    state.charInfo = readCurrentCharInfo();
    state.chatId = readCurrentChatId();
    state.personas = Host.listPersonas();
    state.currentPersona = Host.getCurrentPersona();
    if (state.viewPersonaId && !state.personas.some(p => p.avatar_id === state.viewPersonaId)) {
      state.viewPersonaId = '';
    }
    state.worldbooks = Host.listWorldbooks();
    state.globalWorldbooks = Host.getGlobalWorldbooks();
    state.charWorldbooks = Host.getCharWorldbooks();
    state.chatWorldbook = Host.getChatWorldbook();
    if (!state.activeBook || !state.worldbooks.includes(state.activeBook)) {
      state.activeBook = state.charWorldbooks.primary
        || state.chatWorldbook
        || state.globalWorldbooks[0]
        || state.store.settings.pinnedWorldbooks.find(b => state.worldbooks.includes(b))
        || state.worldbooks[0]
        || '';
    }
    state.presets = Host.listPresets();
    state.loadedPresetName = Host.getLoadedPresetName();
    syncPresetViewData();

    if (state.tab === 'worldbook' && state.activeBook) {
      await ensureBookEntries(state.activeBook, forceBookReload);
    }
    if (state.tab === 'regex') {
      state.regexList = await Host.getRegexes(state.regexScope);
    }

    applySkinNow();
    updateHandleConfig();
    renderAll();
  }

  function renderActiveTab() {
    if (state.tab === 'snapshots') renderSnapshotsTab(shell, state);
    else if (state.tab === 'user') renderUserTab(shell, state);
    else if (state.tab === 'worldbook') renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
    else if (state.tab === 'preset') renderPresetTab(shell, state);
    else if (state.tab === 'regex') renderRegexTab(shell, state);
  }

  function renderSubpage() {
    const d = shell.getSubpage();
    if (!d) return;
    if (d.type === 'viewSnapshot') renderViewSnapshotSubpage(shell, state, d);
    else if (d.type === 'saveSnapshot') renderSaveSnapshotSubpage(shell, state, d);
    else if (d.type === 'editSnapshotMeta') renderEditSnapshotMetaSubpage(shell, d);
    else if (d.type === 'bindSnapshot') renderBindSnapshotSubpage(shell, state, d);
    else if (d.type === 'presetSync') renderPresetSyncSubpage(shell, state, d);
    else if (d.type === 'missingAudit') renderMissingAuditSubpage(shell, state, d);
    else if (d.type === 'globalBooksConfirm') renderGlobalBooksConfirmSubpage(shell, d);
    else if (d.type === 'bindingsConfirm') renderBindingsConfirmSubpage(shell, d);
    else if (d.type === 'bookPicker') renderBookPickerSubpage(shell, state, d);
    else if (d.type === 'appearance') renderAppearanceSubpage(shell, state, d);
    else if (d.type === 'settings') renderSettingsSubpage(shell, state);
  }

  function renderAll() {
    renderHeader(shell, state);
    renderTabs(shell, state);
    renderActiveTab();
    renderFooter(shell, state);
    renderSubpage();
  }

  async function openDrawer(initialSubpage = null) {
    state.open = true;
    shell.setOpen(true);
    await refreshAll(false);
    if (initialSubpage) {
      shell.openSubpage(initialSubpage);
    }
  }

  function closeDrawer() {
    state.open = false;
    // Resolve any pending confirm subpage as cancelled
    while (shell.hasSubpage()) {
      const top = shell.closeSubpage();
      if ((top?.type === 'globalBooksConfirm' || top?.type === 'bindingsConfirm') && typeof top.resolve === 'function') {
        top.resolve(null);
      }
    }
    shell.setOpen(false);
  }

  function openSaveSnapshotSubpage() {
    const scope = { ...state.store.settings.defaultSnapshotScope };
    const suggested = suggestSnapshotNames({
      charName: state.charInfo?.name,
      personaName: state.currentPersona?.name,
      presetName: state.loadedPresetName,
      group: state.charInfo?.name || '',
      existingNames: state.store.snapshots.map(s => s.name),
    });
    shell.openSubpage({
      type: 'saveSnapshot',
      name: suggested.primary || '',
      group: state.charInfo?.name || '',
      note: '',
      scope,
      selectedBooks: getDefaultSnapshotBooks(state.store),
      bookQuery: '',
    });
  }

  async function openViewSnapshotSubpage(snap) {
    const draft = structuredClone(snap);
    const d = {
      type: 'viewSnapshot',
      snapshot: snap,
      draft,
      dirty: false,
      subTab: 'overview',
      foldMap: {},
      wbDetails: {},
      query: '',
    };
    shell.openSubpage(d);
    const wbBooks = Object.keys(draft.worldbooks?.entries || {});
    for (const bk of wbBooks) {
      if (state.worldbooks.includes(bk)) {
        d.wbDetails[bk] = await ensureBookEntries(bk, false);
      }
    }
    if (shell.getSubpage() === d) renderSubpage();
  }

  async function requestApplySnapshot(snap) {
    if (!snap) return;
    const health = inspectSnapshotHealth(snap, {
      personas: state.personas,
      worldbooks: state.worldbooks,
      presets: state.presets,
      apiProfiles: Host.listConnectionProfiles(),
    });
    if (health.hasBlockingIssues) {
      shell.openSubpage({
        type: 'missingAudit',
        snapshot: snap,
        altPreset: '',
        altPersona: '',
      });
      return;
    }
    await applySnapshotLive(snap, state.store, '已应用快照', { interactive: true });
    await refreshAll(true);
  }

  async function overwriteSnapshotById(sid) {
    const old = state.store.snapshots.find(s => s.id === sid);
    if (!old) return;
    const fresh = await captureLiveSnapshot({
      id: old.id,
      name: old.name,
      group: old.group,
      note: old.note,
      scope: old.scope,
      selectedBooks: Object.keys(old.worldbooks?.entries || {}).filter(b => state.worldbooks.includes(b)),
    }, state.store);
    const idx = state.store.snapshots.findIndex(s => s.id === sid);
    if (idx >= 0) state.store.snapshots[idx] = fresh;
    persistStore(state.store);
    shell.toast(`已覆盖更新「${fresh.name}」`, 'success');
    renderActiveTab();
  }

  function locateWorldbookRow(uidKey) {
    const row = [...shell.elBody.querySelectorAll('[data-wb-wrap]')].find(el => el.dataset.wbWrap === uidKey);
    if (!row) return;
    const top = Math.max(0, shell.elBody.scrollTop + row.getBoundingClientRect().top - shell.elBody.getBoundingClientRect().top - Math.round(shell.elBody.clientHeight * 0.2));
    shell.elBody.scrollTo({ top, behavior: 'auto' });
    row.classList.add('is-highlighted');
    window.setTimeout(() => row.classList.remove('is-highlighted'), 1400);
  }

  function emergencyDisableCustomCss() {
    const skin = sanitizeSkinSettings(state.store.settings.skin);
    skin.customCssEnabled = false;
    state.store.settings.skin = skin;
    persistStore(state.store);
    applySkinNow();
    if (shell.getSubpage()?.type === 'appearance') renderSubpage();
    shell.toast('已紧急关闭自定义 CSS（Alt+Shift+R）', 'warning', 3200);
  }

  // =========================
  // Header / Tabs / Footer Events
  // =========================

  shell.elHeader.addEventListener('click', async ev => {
    const t = ev.target;
    if (t.closest('#snap-close-btn')) { closeDrawer(); return; }
    if (t.closest('#snap-refresh-btn')) {
      await refreshAll(true);
      shell.toast('已刷新实时状态', 'info', 1400);
      return;
    }
    if (t.closest('#snap-open-skin-btn')) {
      const skin = sanitizeSkinSettings(state.store.settings.skin);
      shell.openSubpage({
        type: 'appearance',
        editingProfileId: skin.activeCssProfileId || '',
      });
      return;
    }
    if (t.closest('#snap-open-settings-btn')) {
      shell.openSubpage({ type: 'settings' });
    }
  }, { signal: ac.signal });

  shell.elTabs.addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-tab]');
    if (!btn) return;
    const nextTab = btn.dataset.tab;
    if (!nextTab || state.tab === nextTab) return;
    state.tab = nextTab;
    shell.clearConfirm();
    renderTabs(shell, state);
    if (nextTab === 'worldbook' && state.activeBook) await ensureBookEntries(state.activeBook, false);
    if (nextTab === 'regex') state.regexList = await Host.getRegexes(state.regexScope);
    if (nextTab === 'preset') syncPresetViewData();
    renderActiveTab();
    renderFooter(shell, state);
  }, { signal: ac.signal });

  shell.elFooter.addEventListener('click', ev => {
    if (ev.target.closest('#snap-save-new-btn')) {
      openSaveSnapshotSubpage();
    }
  }, { signal: ac.signal });

  // =========================
  // Toolbar Events (Input / Change / Click)
  // =========================

  shell.elToolbar.addEventListener('input', ev => {
    const el = ev.target;
    if (el.id === 'snap-search-input') {
      state.snapSearch = el.value;
      renderSnapshotsTab(shell, state);
      const next = shell.shadow.getElementById('snap-search-input');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    }
  }, { signal: ac.signal });

  shell.elToolbar.addEventListener('change', async ev => {
    const el = ev.target;
    if (el.id === 'snap-persona-select') {
      state.viewPersonaId = el.value === state.currentPersona?.avatar_id ? '' : el.value;
      state.userView = 'main';
      state.userInlineEditor = '';
      shell.clearConfirm('persona-switch');
      renderUserTab(shell, state);
      return;
    }
    if (el.id === 'snap-preset-select') {
      state.viewPresetName = el.value === state.loadedPresetName ? '' : el.value;
      state.expandedPresetIds.clear();
      shell.clearConfirm('preset-switch');
      syncPresetViewData();
      renderPresetTab(shell, state);
      renderFooter(shell, state);
    }
  }, { signal: ac.signal });

  shell.elToolbar.addEventListener('click', async ev => {
    const t = ev.target;

    // Snapshots toolbar
    if (t.closest('#snap-auto-bind-chip')) {
      state.store.settings.autoApplyBindings = !state.store.settings.autoApplyBindings;
      persistStore(state.store);
      renderSnapshotsTab(shell, state);
      return;
    }
    if (t.closest('#snap-batch-btn')) {
      state.snapBatchMode = !state.snapBatchMode;
      state.snapSelectedIds.clear();
      shell.clearConfirm('snap-batch-del');
      renderSnapshotsTab(shell, state);
      return;
    }
    if (t.closest('#snap-preset-sync-open-btn')) {
      shell.openSubpage({
        type: 'presetSync',
        sourcePresetName: state.loadedPresetName,
        targetPresetName: state.loadedPresetName,
        selectedSnapshotIds: state.store.snapshots.filter(s => s.scope.preset && s.preset?.name === state.loadedPresetName).map(s => s.id),
        newDecisions: {},
        forceOverridePrompts: {},
        analysis: null,
      });
      return;
    }
    const grpBtn = t.closest('[data-snap-group]');
    if (grpBtn) {
      state.snapGroup = grpBtn.dataset.snapGroup || '';
      renderSnapshotsTab(shell, state);
      return;
    }

    // User toolbar
    if (t.closest('#snap-p-rename-btn')) {
      state.userView = 'main';
      state.userInlineEditor = state.userInlineEditor === 'rename' ? '' : 'rename';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-edit-btn')) {
      state.userView = 'main';
      state.userInlineEditor = state.userInlineEditor === 'body' ? '' : 'body';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-savever-btn')) {
      state.userView = 'main';
      state.userInlineEditor = state.userInlineEditor === 'savever' ? '' : 'savever';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-diff-btn')) {
      state.userView = state.userView === 'diff' ? 'main' : 'diff';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-merge-btn')) {
      state.userView = state.userView === 'merge' ? 'main' : 'merge';
      if (state.userView === 'merge') {
        state.userMerge.keepId = state.currentPersona?.avatar_id || '';
        state.userMerge.orphanAvatars = await Host.listOrphanAvatars();
      }
      renderUserTab(shell, state);
      return;
    }

    // Worldbook toolbar
    if (t.closest('#snap-book-picker-btn')) {
      shell.openSubpage({ type: 'bookPicker', query: '', groupFilter: '' });
      return;
    }
    if (t.closest('#snap-pin-book-btn') && state.activeBook) {
      const pins = state.store.settings.pinnedWorldbooks;
      const idx = pins.indexOf(state.activeBook);
      if (idx >= 0) pins.splice(idx, 1);
      else pins.push(state.activeBook);
      persistStore(state.store);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    if (t.closest('#snap-wb-global-btn') && state.activeBook) {
      const cur = Host.getGlobalWorldbooks();
      const next = cur.includes(state.activeBook)
        ? cur.filter(x => x !== state.activeBook)
        : [...cur, state.activeBook];
      await Host.setGlobalWorldbooks(next);
      state.globalWorldbooks = Host.getGlobalWorldbooks();
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    if (t.closest('#snap-open-wbo-btn')) {
      emitWindowEvent('wbo:open-panel', {});
      return;
    }
    if (t.closest('#snap-wb-new-btn') && state.activeBook) {
      const newUid = await Host.createWorldbookEntry(state.activeBook, { name: '新条目', content: '', strategyType: 'constant' });
      state.expandedWbUids.add(String(newUid));
      await ensureBookEntries(state.activeBook, true);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      locateWorldbookRow(String(newUid));
      return;
    }
    if (t.closest('#snap-wb-copy-btn') && state.activeBook) {
      const entries = await ensureBookEntries(state.activeBook, false);
      await copyTextSafe(buildCleanCopyText(entries.filter(e => e.enabled)), shell.toast);
      return;
    }
    if (t.closest('#snap-wb-onlyon-btn')) {
      state.wbOnlyOn = !state.wbOnlyOn;
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    if (t.closest('#snap-wb-alloff-btn') && state.activeBook) {
      if (!shell.isConfirmArmed('wb-all-off')) {
        shell.armConfirm('wb-all-off');
        renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
        return;
      }
      shell.clearConfirm('wb-all-off');
      const entries = await ensureBookEntries(state.activeBook, false);
      const map = {};
      entries.forEach(e => { map[String(e.uid)] = false; });
      await Host.batchToggleWorldbookEntries(state.activeBook, map);
      await ensureBookEntries(state.activeBook, true);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      shell.toast(`已关闭「${state.activeBook}」全部条目`, 'success');
      return;
    }

    // Preset toolbar
    if (t.closest('#snap-pr-sync-btn')) {
      shell.openSubpage({
        type: 'presetSync',
        sourcePresetName: state.loadedPresetName,
        targetPresetName: state.loadedPresetName,
        selectedSnapshotIds: state.store.snapshots.filter(s => s.scope.preset && s.preset?.name === state.loadedPresetName).map(s => s.id),
        newDecisions: {},
        forceOverridePrompts: {},
        analysis: null,
      });
      return;
    }
    if (t.closest('#snap-pr-save-disk-btn')) {
      if (!shell.isConfirmArmed('preset-save-disk')) {
        shell.armConfirm('preset-save-disk');
        renderPresetTab(shell, state);
        return;
      }
      shell.clearConfirm('preset-save-disk');
      try {
        await Host.saveActivePresetToDisk();
        shell.toast(`已写入预设文件「${state.loadedPresetName}」`, 'success');
      } catch (err) {
        shell.toast(`保存预设失败：${err?.message || err}`, 'error');
      }
      renderPresetTab(shell, state);
      return;
    }
    if (t.closest('#snap-pr-fold-all-btn')) {
      const nodes = visiblePresetGroupNodes(state);
      const anyExpanded = nodes.some(n => !presetNodeCollapsed(state, n));
      nodes.forEach(n => {
        state.presetFoldState[presetFoldKey(state, n.group.id)] = anyExpanded;
      });
      renderPresetTab(shell, state);
      return;
    }
    if (t.closest('#snap-pr-def-fold-btn')) {
      state.store.settings.presetGroupsDefaultCollapsed = state.store.settings.presetGroupsDefaultCollapsed === false;
      persistStore(state.store);
      state.presetFoldState = {};
      renderPresetTab(shell, state);
      return;
    }
    if (t.closest('#snap-pr-onlyon-btn')) {
      state.presetOnlyOn = !state.presetOnlyOn;
      renderPresetTab(shell, state);
      return;
    }

    // Regex toolbar
    const rgScopeBtn = t.closest('[data-rg-scope]');
    if (rgScopeBtn) {
      state.regexScope = rgScopeBtn.dataset.rgScope || 'global';
      state.regexList = await Host.getRegexes(state.regexScope);
      renderRegexTab(shell, state);
      renderFooter(shell, state);
      return;
    }
    if (t.closest('#snap-rg-onlyon-btn')) {
      state.regexOnlyOn = !state.regexOnlyOn;
      renderRegexTab(shell, state);
    }
  }, { signal: ac.signal });

  // =========================
  // Body Events (Delegated across all 5 tabs)
  // =========================

  shell.elBody.addEventListener('input', ev => {
    const el = ev.target;
    if (el.id === 'snap-user-search') {
      state.userSearch = el.value;
      renderUserTab(shell, state);
      const next = shell.shadow.getElementById('snap-user-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }
    if (el.id === 'snap-merge-search') {
      state.userMerge.query = el.value;
      renderUserTab(shell, state);
      const next = shell.shadow.getElementById('snap-merge-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }
    if (el.id === 'snap-wb-search') {
      state.wbEntrySearch = el.value;
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      const next = shell.shadow.getElementById('snap-wb-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }
    if (el.id === 'snap-pr-search') {
      state.presetSearch = el.value;
      renderPresetTab(shell, state);
      const next = shell.shadow.getElementById('snap-pr-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }
    if (el.id === 'snap-rg-search') {
      state.regexSearch = el.value;
      renderRegexTab(shell, state);
      const next = shell.shadow.getElementById('snap-rg-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    }
  }, { signal: ac.signal });

  shell.elBody.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.snapCheck) {
      if (el.checked) state.snapSelectedIds.add(el.dataset.snapCheck);
      else state.snapSelectedIds.delete(el.dataset.snapCheck);
      renderSnapshotsTab(shell, state);
      return;
    }
    if (el.id === 'snap-diff-left') {
      state.userDiff.leftId = el.value;
      renderUserTab(shell, state);
      return;
    }
    if (el.id === 'snap-diff-right') {
      state.userDiff.rightId = el.value;
      renderUserTab(shell, state);
      return;
    }
    if (el.id === 'snap-merge-keep') {
      state.userMerge.keepId = el.value;
      state.userMerge.absorbIds = state.userMerge.absorbIds.filter(id => id !== el.value);
      renderUserTab(shell, state);
      return;
    }
    if (el.dataset.mergeCand) {
      const aid = el.dataset.mergeCand;
      if (el.checked && !state.userMerge.absorbIds.includes(aid)) state.userMerge.absorbIds.push(aid);
      if (!el.checked) state.userMerge.absorbIds = state.userMerge.absorbIds.filter(x => x !== aid);
      renderUserTab(shell, state);
      return;
    }
    if (el.id === 'snap-merge-del-old') {
      state.userMerge.deleteOld = !!el.checked;
    }
  }, { signal: ac.signal });

  shell.elBody.addEventListener('click', async ev => {
    const t = ev.target;

    // --- Snapshots tab actions ---
    if (t.closest('[data-open-save-snap]')) { openSaveSnapshotSubpage(); return; }
    if (t.closest('#snap-batch-all-btn')) {
      const q = state.snapSearch.toLowerCase();
      const ids = state.store.snapshots.filter(s => (!state.snapGroup || s.group === state.snapGroup) && (!q || `${s.name} ${s.group} ${s.note}`.toLowerCase().includes(q))).map(s => s.id);
      const allSel = ids.length > 0 && ids.every(id => state.snapSelectedIds.has(id));
      state.snapSelectedIds.clear();
      if (!allSel) ids.forEach(id => state.snapSelectedIds.add(id));
      renderSnapshotsTab(shell, state);
      return;
    }
    if (t.closest('#snap-batch-del-btn')) {
      if (!shell.isConfirmArmed('snap-batch-del')) {
        shell.armConfirm('snap-batch-del');
        renderSnapshotsTab(shell, state);
        return;
      }
      shell.clearConfirm('snap-batch-del');
      const delSet = new Set(state.snapSelectedIds);
      state.store.snapshots = state.store.snapshots.filter(s => !delSet.has(s.id));
      Object.keys(state.store.bindings.chats).forEach(k => { if (delSet.has(state.store.bindings.chats[k])) delete state.store.bindings.chats[k]; });
      Object.keys(state.store.bindings.characters).forEach(k => { if (delSet.has(state.store.bindings.characters[k])) delete state.store.bindings.characters[k]; });
      state.snapSelectedIds.clear();
      state.snapBatchMode = false;
      persistStore(state.store);
      shell.toast(`已删除 ${delSet.size} 份快照`, 'success');
      renderSnapshotsTab(shell, state);
      renderFooter(shell, state);
      return;
    }
    const unbindBtn = t.closest('[data-unbind-src]');
    if (unbindBtn) {
      const src = unbindBtn.dataset.unbindSrc;
      const key = `unbind:${src}`;
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        renderSnapshotsTab(shell, state);
        return;
      }
      shell.clearConfirm(key);
      if (src === 'chat' && state.chatId) delete state.store.bindings.chats[state.chatId];
      if (src === 'character' && state.charInfo.id) delete state.store.bindings.characters[state.charInfo.id];
      persistStore(state.store);
      shell.toast('已解除绑定', 'info');
      renderSnapshotsTab(shell, state);
      return;
    }
    const applyBtn = t.closest('[data-snap-apply]');
    if (applyBtn) {
      const snap = state.store.snapshots.find(s => s.id === applyBtn.dataset.snapApply);
      await requestApplySnapshot(snap);
      return;
    }
    const viewBtn = t.closest('[data-snap-view]');
    if (viewBtn) {
      const snap = state.store.snapshots.find(s => s.id === viewBtn.dataset.snapView);
      if (snap) await openViewSnapshotSubpage(snap);
      return;
    }
    const editBtn = t.closest('[data-snap-edit]');
    if (editBtn) {
      const snap = state.store.snapshots.find(s => s.id === editBtn.dataset.snapEdit);
      if (snap) {
        shell.openSubpage({
          type: 'editSnapshotMeta',
          snapshot: snap,
          name: snap.name,
          group: snap.group || '',
          note: snap.note || '',
          scope: { ...snap.scope },
        });
      }
      return;
    }
    const ovBtn = t.closest('[data-snap-overwrite]');
    if (ovBtn) {
      const sid = ovBtn.dataset.snapOverwrite;
      const key = `snap-ov:${sid}`;
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        renderSnapshotsTab(shell, state);
        return;
      }
      shell.clearConfirm(key);
      await overwriteSnapshotById(sid);
      return;
    }
    const bindBtn = t.closest('[data-snap-bind]');
    if (bindBtn) {
      const snap = state.store.snapshots.find(s => s.id === bindBtn.dataset.snapBind);
      if (snap) {
        shell.openSubpage({
          type: 'bindSnapshot',
          snapshot: snap,
          charQuery: '',
          selectedCharAvatar: state.charInfo?.avatar || '',
          chats: [],
          scanning: false,
        });
      }
      return;
    }
    const delBtn = t.closest('[data-snap-del]');
    if (delBtn) {
      const sid = delBtn.dataset.snapDel;
      const key = `snap-del:${sid}`;
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        renderSnapshotsTab(shell, state);
        return;
      }
      shell.clearConfirm(key);
      state.store.snapshots = state.store.snapshots.filter(s => s.id !== sid);
      persistStore(state.store);
      shell.toast('已删除快照', 'success');
      renderSnapshotsTab(shell, state);
      renderFooter(shell, state);
      return;
    }

    // --- User tab actions ---
    if (t.closest('#snap-p-use-btn')) {
      if (!shell.isConfirmArmed('persona-switch')) {
        shell.armConfirm('persona-switch');
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm('persona-switch');
      await Host.switchPersona(state.viewPersonaId);
      state.viewPersonaId = '';
      await refreshAll(false);
      shell.toast('已切换当前 User', 'success');
      return;
    }
    if (t.closest('#snap-p-back-cur-btn')) {
      state.viewPersonaId = '';
      shell.clearConfirm('persona-switch');
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-subview-back')) {
      state.userView = 'main';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-inline-cancel')) {
      state.userInlineEditor = '';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-user-search-clear')) {
      state.userSearch = '';
      renderUserTab(shell, state);
      return;
    }
    if (t.closest('#snap-p-rename-save') && state.currentPersona) {
      const name = shell.shadow.getElementById('snap-p-rename-input')?.value?.trim();
      if (!name) return;
      await Host.renamePersonaInPlace(state.currentPersona.avatar_id, name);
      state.userInlineEditor = '';
      await refreshAll(false);
      shell.toast('已原地改名', 'success');
      return;
    }
    if (t.closest('#snap-p-body-save') && state.currentPersona) {
      const desc = shell.shadow.getElementById('snap-p-body-input')?.value ?? '';
      await Host.updatePersonaInPlace(state.currentPersona.avatar_id, desc, state.currentPersona.lorebook);
      state.userInlineEditor = '';
      await refreshAll(false);
      shell.toast('已保存 User 正文', 'success');
      return;
    }
    if (t.closest('#snap-pv-create-save') && state.currentPersona) {
      const vName = shell.shadow.getElementById('snap-pv-new-name')?.value?.trim() || '未命名版本';
      const dn = shell.shadow.getElementById('snap-pv-new-dn')?.value?.trim() || '';
      const aid = state.currentPersona.avatar_id;
      if (!state.store.personaVersions[aid]) state.store.personaVersions[aid] = [];
      state.store.personaVersions[aid].unshift({
        id: uid('pv'),
        name: vName,
        displayName: dn,
        description: state.currentPersona.description || '',
        lorebook: state.currentPersona.lorebook || '',
        updatedAt: Date.now(),
      });
      persistStore(state.store);
      state.userInlineEditor = '';
      syncNativePersonaBar();
      renderUserTab(shell, state);
      shell.toast(`已存为版本「${vName}」`, 'success');
      return;
    }
    const pvOpen = t.closest('[data-pv-toggle-open]');
    if (pvOpen) {
      const vid = pvOpen.dataset.pvToggleOpen;
      if (state.expandedPvIds.has(vid)) state.expandedPvIds.delete(vid);
      else state.expandedPvIds.add(vid);
      renderUserTab(shell, state);
      return;
    }
    const pvClose = t.closest('[data-pv-close]');
    if (pvClose) {
      state.expandedPvIds.delete(pvClose.dataset.pvClose);
      renderUserTab(shell, state);
      return;
    }
    const pvSave = t.closest('[data-pv-save]');
    if (pvSave && state.currentPersona) {
      const vid = pvSave.dataset.pvSave;
      const list = state.store.personaVersions[state.currentPersona.avatar_id] || [];
      const ver = list.find(x => x.id === vid);
      if (!ver) return;
      ver.name = shell.shadow.querySelector(`[data-pv-name="${CSS.escape(vid)}"]`)?.value?.trim() || ver.name;
      ver.displayName = shell.shadow.querySelector(`[data-pv-dn="${CSS.escape(vid)}"]`)?.value?.trim() || '';
      ver.description = shell.shadow.querySelector(`[data-pv-desc="${CSS.escape(vid)}"]`)?.value ?? ver.description;
      ver.updatedAt = Date.now();
      persistStore(state.store);
      syncNativePersonaBar();
      renderUserTab(shell, state);
      shell.toast('已保存内部版本', 'success');
      return;
    }
    const pvApply = t.closest('[data-pv-apply]');
    if (pvApply && state.currentPersona) {
      const vid = pvApply.dataset.pvApply;
      const list = state.store.personaVersions[state.currentPersona.avatar_id] || [];
      const ver = list.find(x => x.id === vid);
      if (!ver) return;
      autoBackupPersonaBeforeOverwrite(state.store, state.currentPersona);
      persistStore(state.store);
      if (ver.displayName && ver.displayName !== state.currentPersona.name) {
        await Host.renamePersonaInPlace(state.currentPersona.avatar_id, ver.displayName);
      }
      await Host.updatePersonaInPlace(state.currentPersona.avatar_id, ver.description, ver.lorebook || undefined);
      await refreshAll(false);
      shell.toast(`已切换至版本「${ver.name}」`, 'success');
      return;
    }
    const pvRelease = t.closest('[data-pv-release]');
    if (pvRelease && state.currentPersona) {
      const vid = pvRelease.dataset.pvRelease;
      const ver = (state.store.personaVersions[state.currentPersona.avatar_id] || []).find(x => x.id === vid);
      if (!ver) return;
      try {
        const payload = buildReleaseVersionToNativePayload(ver, state.personas);
        const avatarBlob = await Host.fetchPersonaAvatarBlob(state.currentPersona.avatar_id);
        await Host.createNativePersona({ ...payload, avatarBlob });
        await refreshAll(false);
        shell.toast(`已放回原生列表：${payload.name}`, 'success');
      } catch (err) {
        shell.toast(`放回失败：${err?.message || err}`, 'error');
      }
      return;
    }
    const pvDel = t.closest('[data-pv-del]');
    if (pvDel && state.currentPersona) {
      const vid = pvDel.dataset.pvDel;
      const key = `pv-del:${vid}`;
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm(key);
      const aid = state.currentPersona.avatar_id;
      state.store.personaVersions[aid] = (state.store.personaVersions[aid] || []).filter(x => x.id !== vid);
      state.expandedPvIds.delete(vid);
      persistStore(state.store);
      syncNativePersonaBar();
      renderUserTab(shell, state);
      shell.toast('已删除版本', 'success');
      return;
    }
    const mergeGrpBtn = t.closest('[data-merge-group]');
    if (mergeGrpBtn) {
      const idx = Number(mergeGrpBtn.dataset.mergeGroup);
      const grp = detectProliferatedPersonas(state.personas)[idx];
      if (grp?.items?.length >= 2) {
        state.userMerge.keepId = grp.items[0].avatar_id;
        state.userMerge.absorbIds = grp.items.slice(1).map(x => x.avatar_id);
        renderUserTab(shell, state);
      }
      return;
    }
    if (t.closest('#snap-clean-orphans-btn')) {
      if (!shell.isConfirmArmed('clean-orphans')) {
        shell.armConfirm('clean-orphans');
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm('clean-orphans');
      let cleaned = 0;
      for (const id of state.userMerge.orphanAvatars || []) {
        try { await Host.deletePersonaById(id); cleaned++; } catch (_) {}
      }
      state.userMerge.orphanAvatars = await Host.listOrphanAvatars();
      await refreshAll(false);
      shell.toast(`已清理 ${cleaned} 个残留头像`, 'success');
      return;
    }
    if (t.closest('#snap-merge-undo-btn') && state.lastPersonaMergeUndo) {
      const undo = state.lastPersonaMergeUndo;
      state.lastPersonaMergeUndo = null;
      state.store.personaVersions[undo.keepId] = restorePersonaMergeVersions(undo);
      persistStore(state.store);
      for (const item of undo.removed || []) {
        try {
          await Host.createNativePersona({
            name: item.name,
            description: item.description,
            lorebook: item.lorebook,
            avatarBlob: item.avatarBlob,
          });
        } catch (_) {}
      }
      await refreshAll(false);
      shell.toast('已撤销上次分身整理', 'success');
      return;
    }
    if (t.closest('#snap-merge-run-btn')) {
      if (!shell.isConfirmArmed('persona-merge-run')) {
        shell.armConfirm('persona-merge-run');
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm('persona-merge-run');
      const keepId = state.userMerge.keepId;
      const keepObj = state.personas.find(p => p.avatar_id === keepId);
      const prevVersions = keepObj ? structuredClone(state.store.personaVersions[keepId] || []) : [];
      const plan = buildPersonaMergePlan(state.personas, keepId, state.userMerge.absorbIds, prevVersions);
      if (!keepObj || !plan.candidates.length) return;
      const nextVersions = applyPersonaMergeToVersions(prevVersions, plan.candidates, { keepPersona: keepObj });
      state.store.personaVersions[keepId] = nextVersions;
      persistStore(state.store);
      const removed = [];
      if (state.userMerge.deleteOld) {
        for (const c of plan.candidates) {
          const blob = await Host.fetchPersonaAvatarBlob(c.avatar_id);
          removed.push({ ...c, avatarBlob: blob });
          try { await Host.deletePersonaById(c.avatar_id); } catch (_) {}
        }
      }
      state.lastPersonaMergeUndo = { keepId, previousVersions: prevVersions, removed };
      state.userMerge.absorbIds = [];
      await refreshAll(false);
      shell.toast(`已收纳 ${plan.candidates.length} 个分身`, 'success');
      return;
    }

    // --- Worldbook tab actions ---
    if (t.closest('#snap-wb-jump-hygiene')) {
      const entries = getCachedBookEntries(state.activeBook) || [];
      const hygiene = inspectTagHygiene(entries);
      const firstUid = Object.keys(hygiene.byUid).find(k => {
        const h = hygiene.byUid[k];
        return h && (h.unclosed.length || h.duplicateTags.length);
      });
      if (firstUid) {
        state.expandedWbUids.add(firstUid);
        renderWorldbookTab(shell, state, entries);
        locateWorldbookRow(firstUid);
      }
      return;
    }
    const wbOpen = t.closest('[data-wb-open]');
    if (wbOpen) {
      const k = wbOpen.dataset.wbOpen;
      if (state.expandedWbUids.has(k)) state.expandedWbUids.delete(k);
      else state.expandedWbUids.add(k);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    const wbToggle = t.closest('[data-wb-toggle]');
    if (wbToggle && state.activeBook) {
      const k = wbToggle.dataset.wbToggle;
      const on = wbToggle.getAttribute('aria-checked') !== 'true';
      await Host.toggleWorldbookEntry(state.activeBook, k, on);
      await ensureBookEntries(state.activeBook, true);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    const wbTall = t.closest('[data-wb-tall]');
    if (wbTall) {
      const k = wbTall.dataset.wbTall;
      const ta = shell.shadow.querySelector(`[data-wb-content="${CSS.escape(k)}"]`);
      if (ta) {
        const isTall = ta.classList.toggle('is-tall');
        wbTall.setAttribute('aria-pressed', isTall ? 'true' : 'false');
        wbTall.textContent = isTall ? '还原' : '加高';
      }
      return;
    }
    const wbCopy = t.closest('[data-wb-copy]');
    if (wbCopy) {
      const k = wbCopy.dataset.wbCopy;
      const val = shell.shadow.querySelector(`[data-wb-content="${CSS.escape(k)}"]`)?.value ?? '';
      await copyTextSafe(val, shell.toast);
      return;
    }
    const wbClose = t.closest('[data-wb-close]');
    if (wbClose) {
      state.expandedWbUids.delete(wbClose.dataset.wbClose);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    const wbSave = t.closest('[data-wb-save]');
    if (wbSave && state.activeBook) {
      const k = wbSave.dataset.wbSave;
      const name = shell.shadow.querySelector(`[data-wb-name="${CSS.escape(k)}"]`)?.value ?? '';
      const strategyType = shell.shadow.querySelector(`[data-wb-strategy="${CSS.escape(k)}"]`)?.value || 'constant';
      const content = shell.shadow.querySelector(`[data-wb-content="${CSS.escape(k)}"]`)?.value ?? '';
      const rawKeys = shell.shadow.querySelector(`[data-wb-keys="${CSS.escape(k)}"]`)?.value ?? '';
      const keys = rawKeys.split(',').map(x => x.trim()).filter(Boolean);
      const posVal = Number(shell.shadow.querySelector(`[data-wb-pos="${CSS.escape(k)}"]`)?.value);
      const depthVal = Number(shell.shadow.querySelector(`[data-wb-depth="${CSS.escape(k)}"]`)?.value);
      await Host.updateWorldbookEntry(state.activeBook, k, name, content, strategyType, {
        keys,
        position: Number.isInteger(posVal) && posVal >= 0 ? posVal : undefined,
        depth: Number.isInteger(depthVal) && depthVal >= 0 ? depthVal : undefined,
      });
      await ensureBookEntries(state.activeBook, true);
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      shell.toast('已保存世界书条目', 'success');
      return;
    }

    // --- Preset tab actions ---
    if (t.closest('#snap-pr-use-btn')) {
      if (!shell.isConfirmArmed('preset-switch')) {
        shell.armConfirm('preset-switch');
        renderPresetTab(shell, state);
        return;
      }
      shell.clearConfirm('preset-switch');
      await Host.selectPresetByName(state.viewPresetName);
      state.viewPresetName = '';
      await refreshAll(false);
      shell.toast('已切换当前预设', 'success');
      return;
    }
    if (t.closest('#snap-pr-back-cur-btn')) {
      state.viewPresetName = '';
      shell.clearConfirm('preset-switch');
      syncPresetViewData();
      renderPresetTab(shell, state);
      renderFooter(shell, state);
      return;
    }
    const prgFold = t.closest('[data-prg-fold]');
    if (prgFold) {
      const gid = prgFold.dataset.prgFold;
      const key = presetFoldKey(state, gid);
      const node = visiblePresetGroupNodes(state).find(n => n.group.id === gid);
      const curCollapsed = node ? presetNodeCollapsed(state, node) : true;
      state.presetFoldState[key] = !curCollapsed;
      renderPresetTab(shell, state);
      return;
    }
    const prgToggle = t.closest('[data-prg-toggle]');
    if (prgToggle) {
      const gid = prgToggle.dataset.prgToggle;
      const on = prgToggle.getAttribute('aria-checked') !== 'true';
      await Host.togglePresetGroup(gid, on);
      syncPresetViewData();
      renderPresetTab(shell, state);
      return;
    }
    const prOpen = t.closest('[data-pr-open]');
    if (prOpen) {
      const pid = prOpen.dataset.prOpen;
      if (state.expandedPresetIds.has(pid)) state.expandedPresetIds.delete(pid);
      else state.expandedPresetIds.add(pid);
      renderPresetTab(shell, state);
      return;
    }
    const prToggle = t.closest('[data-pr-toggle]');
    if (prToggle) {
      const pid = prToggle.dataset.prToggle;
      const on = prToggle.getAttribute('aria-checked') !== 'true';
      await Host.togglePresetPrompt(pid, on);
      syncPresetViewData();
      renderPresetTab(shell, state);
      return;
    }
    const prCopy = t.closest('[data-pr-copy]');
    if (prCopy) {
      const pid = prCopy.dataset.prCopy;
      const val = shell.shadow.querySelector(`[data-pr-content="${CSS.escape(pid)}"]`)?.value ?? '';
      await copyTextSafe(val, shell.toast);
      return;
    }
    const prClose = t.closest('[data-pr-close]');
    if (prClose) {
      state.expandedPresetIds.delete(prClose.dataset.prClose);
      renderPresetTab(shell, state);
      return;
    }
    const prSave = t.closest('[data-pr-save]');
    if (prSave) {
      const pid = prSave.dataset.prSave;
      const name = shell.shadow.querySelector(`[data-pr-name="${CSS.escape(pid)}"]`)?.value ?? '';
      const content = shell.shadow.querySelector(`[data-pr-content="${CSS.escape(pid)}"]`)?.value ?? '';
      await Host.updatePresetPrompt(pid, name, content);
      syncPresetViewData();
      renderPresetTab(shell, state);
      shell.toast('已保存预设条目', 'success');
      return;
    }

    // --- Regex tab actions ---
    const rgOpen = t.closest('[data-rg-open]');
    if (rgOpen) {
      const rid = rgOpen.dataset.rgOpen;
      if (state.expandedRegexIds.has(rid)) state.expandedRegexIds.delete(rid);
      else state.expandedRegexIds.add(rid);
      renderRegexTab(shell, state);
      return;
    }
    const rgToggle = t.closest('[data-rg-toggle]');
    if (rgToggle) {
      const rid = rgToggle.dataset.rgToggle;
      const on = rgToggle.getAttribute('aria-checked') !== 'true';
      await Host.toggleRegex(state.regexScope, rid, on);
      state.regexList = await Host.getRegexes(state.regexScope);
      renderRegexTab(shell, state);
      return;
    }
    const rgCopy = t.closest('[data-rg-copy]');
    if (rgCopy) {
      const r = state.regexList.find(x => x.id === rgCopy.dataset.rgCopy);
      if (r) await copyTextSafe(`${r.find_regex}\n---\n${r.replace_string}`, shell.toast);
      return;
    }
    const rgClose = t.closest('[data-rg-close]');
    if (rgClose) {
      state.expandedRegexIds.delete(rgClose.dataset.rgClose);
      renderRegexTab(shell, state);
    }
  }, { signal: ac.signal });

  // =========================
  // Subpage Events (Delegated)
  // =========================

  shell.elSubpage.addEventListener('input', ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;

    // Appearance real-time sliders & color pickers (no full re-render for silky drag!)
    if (d.type === 'appearance') {
      const skin = sanitizeSkinSettings(state.store.settings.skin);
      let changed = false;
      if (el.id === 'snap-skin-panel-color') {
        skin.panelColor = el.value;
        const lbl = shell.shadow.getElementById('snap-skin-panel-hex');
        if (lbl) lbl.textContent = el.value;
        changed = true;
      } else if (el.id === 'snap-skin-ink-color') {
        skin.inkColor = el.value;
        const lbl = shell.shadow.getElementById('snap-skin-ink-hex');
        if (lbl) lbl.textContent = el.value;
        changed = true;
      } else if (el.id === 'snap-skin-accent-color') {
        skin.accentColor = el.value;
        const lbl = shell.shadow.getElementById('snap-skin-accent-hex');
        if (lbl) lbl.textContent = el.value;
        changed = true;
      } else if (el.id === 'snap-skin-opacity') {
        skin.opacity = Number(el.value);
        const lbl = shell.shadow.getElementById('snap-skin-opacity-val');
        if (lbl) lbl.textContent = `${el.value}%`;
        changed = true;
      } else if (el.id === 'snap-skin-blur') {
        skin.blur = Number(el.value);
        const lbl = shell.shadow.getElementById('snap-skin-blur-val');
        if (lbl) lbl.textContent = `${el.value}px`;
        changed = true;
      } else if (el.id === 'snap-skin-backdrop') {
        skin.backdropOpacity = Number(el.value);
        const lbl = shell.shadow.getElementById('snap-skin-backdrop-val');
        if (lbl) lbl.textContent = `${el.value}%`;
        changed = true;
      } else if (el.id === 'snap-skin-bgdim') {
        skin.bgDim = Number(el.value);
        const lbl = shell.shadow.getElementById('snap-skin-bgdim-val');
        if (lbl) lbl.textContent = `${el.value}%`;
        changed = true;
      } else if (el.id === 'snap-css-name-input') {
        d.cssDraftName = el.value;
      } else if (el.id === 'snap-css-code-input') {
        d.cssDraftText = el.value;
      }
      if (changed) {
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
      }
      return;
    }

    if (d.type === 'saveSnapshot') {
      if (el.id === 'snap-ss-name') d.name = el.value;
      else if (el.id === 'snap-ss-group') d.group = el.value;
      else if (el.id === 'snap-ss-note') d.note = el.value;
      else if (el.id === 'snap-ss-book-search') {
        d.bookQuery = el.value;
        renderSubpage();
        const next = shell.shadow.getElementById('snap-ss-book-search');
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }
      return;
    }

    if (d.type === 'bookPicker' && el.id === 'snap-bp-search') {
      d.query = el.value;
      renderSubpage();
      const next = shell.shadow.getElementById('snap-bp-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }

    if (d.type === 'bindSnapshot' && el.id === 'snap-bind-char-search') {
      d.charQuery = el.value;
      renderSubpage();
      const next = shell.shadow.getElementById('snap-bind-char-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      return;
    }

    if (d.type === 'viewSnapshot' && el.id === 'snap-vs-pr-search') {
      d.query = el.value;
      renderSubpage();
      const next = shell.shadow.getElementById('snap-vs-pr-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    }
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('change', async ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;

    if (d.type === 'saveSnapshot') {
      if (el.dataset.ssScope) {
        d.scope[el.dataset.ssScope] = !!el.checked;
        renderSubpage();
        return;
      }
      if (el.dataset.ssBook) {
        const bk = el.dataset.ssBook;
        if (el.checked && !d.selectedBooks.includes(bk)) d.selectedBooks.push(bk);
        if (!el.checked) d.selectedBooks = d.selectedBooks.filter(x => x !== bk);
        return;
      }
    }

    if (d.type === 'editSnapshotMeta' && el.dataset.emScope) {
      d.scope[el.dataset.emScope] = !!el.checked;
      return;
    }

    if (d.type === 'bindSnapshot' && el.id === 'snap-bind-chat-char') {
      d.selectedCharAvatar = el.value;
      d.chats = [];
      renderSubpage();
      return;
    }

    if (d.type === 'presetSync') {
      if (el.id === 'snap-ps-src') {
        d.sourcePresetName = el.value;
        d.selectedSnapshotIds = state.store.snapshots.filter(s => s.scope.preset && s.preset?.name === el.value).map(s => s.id);
        d.analysis = null;
        d.newDecisions = {};
        d.forceOverridePrompts = {};
        renderSubpage();
        return;
      }
      if (el.id === 'snap-ps-dst') {
        d.targetPresetName = el.value;
        d.analysis = null;
        d.newDecisions = {};
        d.forceOverridePrompts = {};
        renderSubpage();
        return;
      }
      if (el.dataset.psSnap) {
        const sid = el.dataset.psSnap;
        if (el.checked && !d.selectedSnapshotIds.includes(sid)) d.selectedSnapshotIds.push(sid);
        if (!el.checked) d.selectedSnapshotIds = d.selectedSnapshotIds.filter(x => x !== sid);
        renderSubpage();
        return;
      }
    }

    if (d.type === 'appearance') {
      if (el.id === 'snap-bg-file-input' && el.files?.[0]) {
        try {
          if (state.bgObjectUrl) URL.revokeObjectURL(state.bgObjectUrl);
          state.bgObjectUrl = await saveBgImage(el.files[0]);
          const skin = sanitizeSkinSettings(state.store.settings.skin);
          skin.hasBgImage = true;
          state.store.settings.skin = skin;
          persistStore(state.store);
          applySkinNow();
          renderSubpage();
          shell.toast('已压缩并保存背景图到 IndexedDB', 'success');
        } catch (err) {
          shell.toast(`背景图上传失败：${err?.message || err}`, 'error');
        }
        el.value = '';
        return;
      }
      if (el.id === 'snap-css-profile-sel') {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.activeCssProfileId = el.value;
        state.store.settings.skin = skin;
        d.editingProfileId = el.value;
        const p = skin.cssProfiles.find(x => x.id === el.value);
        d.cssDraftName = p?.name || '';
        d.cssDraftText = p?.css || '';
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      if (el.id === 'snap-css-import-file' && el.files?.[0]) {
        try {
          const text = await el.files[0].text();
          const imported = parseCssProfilesJson(text);
          const skin = sanitizeSkinSettings(state.store.settings.skin);
          const merged = [...skin.cssProfiles];
          imported.forEach(p => {
            if (!merged.some(x => x.id === p.id)) merged.push(p);
          });
          skin.cssProfiles = merged.slice(0, 30);
          skin.activeCssProfileId = imported[0].id;
          d.editingProfileId = imported[0].id;
          d.cssDraftName = imported[0].name;
          d.cssDraftText = imported[0].css;
          state.store.settings.skin = skin;
          persistStore(state.store);
          applySkinNow();
          renderSubpage();
          shell.toast(`已导入 ${imported.length} 套 CSS 方案`, 'success');
        } catch (err) {
          shell.toast(`导入失败：${err?.message || err}`, 'error');
        }
        el.value = '';
        return;
      }
    }

    if (d.type === 'settings') {
      if (el.id === 'snap-set-global-mode') {
        state.store.settings.globalBooksMode = el.value;
        persistStore(state.store);
        return;
      }
      if (el.id === 'snap-set-binding-mode') {
        state.store.settings.bindingRestoreMode = el.value;
        persistStore(state.store);
        return;
      }
      if (el.id === 'snap-import-store-file' && el.files?.[0]) {
        try {
          const text = await el.files[0].text();
          const imported = parseImportJson(text);
          state.store = imported;
          persistStore(state.store);
          applySkinNow();
          updateHandleConfig();
          syncNativePersonaBar();
          renderAll();
          shell.toast(`已导入 ${imported.snapshots.length} 份快照备份`, 'success');
        } catch (err) {
          shell.toast(`导入失败：${err?.message || err}`, 'error');
        }
        el.value = '';
      }
    }
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('click', async ev => {
    const t = ev.target;
    const d = shell.getSubpage();
    if (!d) return;

    if (t.closest('#snap-sub-back-btn') || t.closest('#snap-sub-cancel-btn')) {
      const popped = shell.closeSubpage();
      if ((popped?.type === 'globalBooksConfirm' || popped?.type === 'bindingsConfirm') && typeof popped.resolve === 'function') {
        popped.resolve(null);
      }
      return;
    }

    // Confirm subpages
    if (d.type === 'globalBooksConfirm') {
      if (t.closest('#snap-gbc-cancel')) { shell.closeSubpage(); d.resolve?.(null); return; }
      const remember = !!shell.shadow.getElementById('snap-gbc-remember')?.checked;
      if (t.closest('#snap-gbc-merge')) {
        if (remember) { state.store.settings.globalBooksMode = 'merge'; persistStore(state.store); }
        shell.closeSubpage();
        d.resolve?.('merge');
        return;
      }
      if (t.closest('#snap-gbc-replace')) {
        if (remember) { state.store.settings.globalBooksMode = 'replace'; persistStore(state.store); }
        shell.closeSubpage();
        d.resolve?.('replace');
        return;
      }
    }

    if (d.type === 'bindingsConfirm') {
      if (t.closest('#snap-bc-cancel')) { shell.closeSubpage(); d.resolve?.(null); return; }
      const remember = !!shell.shadow.getElementById('snap-bc-remember')?.checked;
      if (t.closest('#snap-bc-keep')) {
        if (remember) { state.store.settings.bindingRestoreMode = 'keep'; persistStore(state.store); }
        shell.closeSubpage();
        d.resolve?.('keep');
        return;
      }
      if (t.closest('#snap-bc-restore')) {
        if (remember) { state.store.settings.bindingRestoreMode = 'restore'; persistStore(state.store); }
        shell.closeSubpage();
        d.resolve?.('restore');
        return;
      }
    }

    // Save snapshot subpage
    if (d.type === 'saveSnapshot') {
      const fillBtn = t.closest('[data-ss-fill-name]');
      if (fillBtn) { d.name = fillBtn.dataset.ssFillName; renderSubpage(); return; }
      const rtBtn = t.closest('[data-ss-route]');
      if (rtBtn) {
        const cur = splitSnapshotRoute(d.name || '');
        const nextRt = rtBtn.dataset.ssRoute;
        d.name = nameWithSnapshotRoute(cur.base, cur.route === nextRt ? '' : nextRt);
        renderSubpage();
        return;
      }
      if (t.closest('#snap-ss-confirm-btn')) {
        const name = (shell.shadow.getElementById('snap-ss-name')?.value || d.name || '').trim() || '未命名快照';
        const group = (shell.shadow.getElementById('snap-ss-group')?.value || '').trim();
        const note = (shell.shadow.getElementById('snap-ss-note')?.value || '').trim();
        state.store.settings.defaultSnapshotScope = { ...d.scope };
        const snap = await captureLiveSnapshot({
          name,
          group,
          note,
          scope: d.scope,
          selectedBooks: d.selectedBooks,
        }, state.store);
        state.store.snapshots.unshift(snap);
        persistStore(state.store);
        shell.closeSubpage();
        shell.toast(`已保存快照「${snap.name}」`, 'success');
        renderSnapshotsTab(shell, state);
        renderFooter(shell, state);
        return;
      }
    }

    // Edit snapshot metadata
    if (d.type === 'editSnapshotMeta' && t.closest('#snap-em-save-btn')) {
      const target = state.store.snapshots.find(s => s.id === d.snapshot.id);
      if (target) {
        target.name = (shell.shadow.getElementById('snap-em-name')?.value || target.name).trim().slice(0, 60) || target.name;
        target.group = (shell.shadow.getElementById('snap-em-group')?.value || '').trim().slice(0, 30);
        target.note = (shell.shadow.getElementById('snap-em-note')?.value || '').trim().slice(0, 120);
        ['persona', 'worldbooks', 'preset', 'regex', 'api'].forEach(k => {
          target.scope[k] = !!d.scope[k] && !!target[k];
          if (!target.scope[k]) target[k] = null;
        });
        target.updatedAt = Date.now();
        persistStore(state.store);
        shell.toast('已更新快照信息', 'success');
      }
      shell.closeSubpage();
      renderAll();
      return;
    }

    // Snapshot detail subpage
    if (d.type === 'viewSnapshot') {
      const vsTab = t.closest('[data-vs-tab]');
      if (vsTab) { d.subTab = vsTab.dataset.vsTab; renderSubpage(); return; }
      if (t.closest('#snap-vs-open-audit')) {
        shell.openSubpage({ type: 'missingAudit', snapshot: d.draft });
        return;
      }
      if (t.closest('#snap-vs-edit-meta')) {
        shell.openSubpage({
          type: 'editSnapshotMeta',
          snapshot: d.snapshot,
          name: d.draft.name,
          group: d.draft.group || '',
          note: d.draft.note || '',
          scope: { ...d.draft.scope },
        });
        return;
      }
      if (t.closest('#snap-vs-bind-btn')) {
        shell.openSubpage({
          type: 'bindSnapshot',
          snapshot: d.snapshot,
          charQuery: '',
          selectedCharAvatar: state.charInfo?.avatar || '',
          chats: [],
          scanning: false,
        });
        return;
      }
      const wbFold = t.closest('[data-vs-wb-fold]');
      if (wbFold) {
        const key = `wb::${wbFold.dataset.vsWbFold}`;
        d.foldMap[key] = d.foldMap[key] === false;
        renderSubpage();
        return;
      }
      const wbSw = t.closest('[data-vs-wb-toggle]');
      if (wbSw && d.draft.worldbooks?.entries) {
        const [bk, uidKey] = wbSw.dataset.vsWbToggle.split('::');
        if (!d.draft.worldbooks.entries[bk]) d.draft.worldbooks.entries[bk] = {};
        d.draft.worldbooks.entries[bk][uidKey] = wbSw.getAttribute('aria-checked') !== 'true';
        d.dirty = true;
        renderSubpage();
        return;
      }
      const prgFold = t.closest('[data-vs-prg-fold]');
      if (prgFold) {
        const key = `pr::${prgFold.dataset.vsPrgFold}`;
        d.foldMap[key] = d.foldMap[key] === false;
        renderSubpage();
        return;
      }
      const prgSw = t.closest('[data-vs-prg-toggle]');
      if (prgSw && d.draft.preset) {
        d.draft.preset.groups[prgSw.dataset.vsPrgToggle] = prgSw.getAttribute('aria-checked') !== 'true';
        d.dirty = true;
        renderSubpage();
        return;
      }
      const prSw = t.closest('[data-vs-pr-toggle]');
      if (prSw && d.draft.preset) {
        d.draft.preset.prompts[prSw.dataset.vsPrToggle] = prSw.getAttribute('aria-checked') !== 'true';
        d.dirty = true;
        renderSubpage();
        return;
      }
      const rgSw = t.closest('[data-vs-rg-toggle]');
      if (rgSw && d.draft.regex) {
        const [sc, id] = rgSw.dataset.vsRgToggle.split('::');
        if (!d.draft.regex[sc]) d.draft.regex[sc] = {};
        d.draft.regex[sc][id] = rgSw.getAttribute('aria-checked') !== 'true';
        d.dirty = true;
        renderSubpage();
        return;
      }
      if (t.closest('#snap-vs-save-btn')) {
        const idx = state.store.snapshots.findIndex(s => s.id === d.snapshot.id);
        if (idx >= 0) {
          d.draft.updatedAt = Date.now();
          state.store.snapshots[idx] = structuredClone(d.draft);
          d.snapshot = state.store.snapshots[idx];
          d.dirty = false;
          persistStore(state.store);
          shell.toast('已保存快照修改', 'success');
          renderSnapshotsTab(shell, state);
          renderSubpage();
        }
        return;
      }
      if (t.closest('#snap-vs-apply-btn')) {
        await requestApplySnapshot(d.draft);
        return;
      }
    }

    // Remote binding subpage
    if (d.type === 'bindSnapshot') {
      const bindCharBtn = t.closest('[data-bind-char]');
      if (bindCharBtn) {
        const cid = bindCharBtn.dataset.bindChar;
        if (state.store.bindings.characters[cid] === d.snapshot.id) delete state.store.bindings.characters[cid];
        else state.store.bindings.characters[cid] = d.snapshot.id;
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        return;
      }
      if (t.closest('#snap-bind-scan-btn') && d.selectedCharAvatar) {
        d.scanning = true;
        renderSubpage();
        try {
          d.chats = await Host.listCharacterChats(d.selectedCharAvatar);
        } catch (err) {
          shell.toast(`扫描失败：${err?.message || err}`, 'error');
        }
        d.scanning = false;
        renderSubpage();
        return;
      }
      const bindChatBtn = t.closest('[data-bind-chat]');
      if (bindChatBtn) {
        const chatId = bindChatBtn.dataset.bindChat;
        if (state.store.bindings.chats[chatId] === d.snapshot.id) delete state.store.bindings.chats[chatId];
        else state.store.bindings.chats[chatId] = d.snapshot.id;
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        return;
      }
    }

    // Preset migration subpage
    if (d.type === 'presetSync') {
      const newSw = t.closest('[data-ps-new-toggle]');
      if (newSw) {
        const id = newSw.dataset.psNewToggle;
        const next = newSw.getAttribute('aria-checked') !== 'true';
        d.newDecisions[id] = { include: true, enabled: next };
        renderSubpage();
        return;
      }
      const forceSw = t.closest('[data-ps-force-toggle]');
      if (forceSw) {
        const id = forceSw.dataset.psForceToggle;
        const next = forceSw.getAttribute('aria-checked') !== 'true';
        d.forceOverridePrompts[id] = next;
        renderSubpage();
        return;
      }
      if (t.closest('#snap-ps-undo-btn') && state.lastPresetSyncUndo) {
        state.store.snapshots = state.lastPresetSyncUndo;
        state.lastPresetSyncUndo = null;
        persistStore(state.store);
        shell.toast('已撤销上次预设迁移', 'success');
        renderSubpage();
        renderSnapshotsTab(shell, state);
        return;
      }
      if (t.closest('#snap-ps-apply-btn')) {
        const dstName = d.targetPresetName || state.loadedPresetName;
        const dstNorm = Host.getPresetByNameNormalized(dstName);
        if (!dstNorm || !d.selectedSnapshotIds.length) return;
        const selSet = new Set(d.selectedSnapshotIds);
        const targets = state.store.snapshots.filter(s => selSet.has(s.id));
        state.lastPresetSyncUndo = structuredClone(state.store.snapshots);
        const updated = applyPresetMigrationToSnapshots(targets, {
          targetPresetName: dstName,
          targetPresetNorm: dstNorm,
          analysis: d.analysis,
          newPromptDecisions: d.newDecisions,
          forceOverridePrompts: d.forceOverridePrompts,
        });
        const byId = new Map(updated.map(s => [s.id, s]));
        state.store.snapshots = state.store.snapshots.map(s => byId.get(s.id) || s);
        persistStore(state.store);
        shell.toast(`已同步 ${updated.length} 份快照至「${dstName}」`, 'success');
        renderSubpage();
        renderSnapshotsTab(shell, state);
        return;
      }
    }

    // Missing audit subpage
    if (d.type === 'missingAudit' && t.closest('#snap-ma-apply-btn')) {
      const altPreset = shell.shadow.getElementById('snap-ma-preset-sel')?.value || '';
      const altPersona = shell.shadow.getElementById('snap-ma-persona-sel')?.value || '';
      const patched = structuredClone(d.snapshot);
      if (altPreset && patched.preset) patched.preset.name = altPreset;
      if (altPersona && patched.persona) {
        const pObj = state.personas.find(p => p.avatar_id === altPersona);
        if (pObj) {
          patched.persona.avatarId = pObj.avatar_id;
          patched.persona.name = pObj.name;
        }
      }
      shell.closeSubpage();
      await applySnapshotLive(patched, state.store, '已应用快照', { interactive: true });
      await refreshAll(true);
      return;
    }

    // Book picker subpage
    if (d.type === 'bookPicker') {
      const grp = t.closest('[data-bp-grp]');
      if (grp) {
        d.groupFilter = grp.dataset.bpGrp || '';
        renderSubpage();
        return;
      }
      const pick = t.closest('[data-bp-pick]');
      if (pick) {
        state.activeBook = pick.dataset.bpPick;
        state.expandedWbUids.clear();
        shell.closeSubpage();
        await ensureBookEntries(state.activeBook, false);
        renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
        renderFooter(shell, state);
        return;
      }
    }

    // Appearance / DIY glass skin subpage
    if (d.type === 'appearance') {
      const presetCard = t.closest('[data-skin-preset]');
      if (presetCard) {
        state.store.settings.skin = applyPresetToSkin(state.store.settings.skin, presetCard.dataset.skinPreset);
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-skin-reset-btn')) {
        const cur = sanitizeSkinSettings(state.store.settings.skin);
        state.store.settings.skin = applyPresetToSkin(cur, cur.preset);
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        shell.toast('已恢复当前材质默认参数', 'info');
        return;
      }
      if (t.closest('#snap-bg-upload-btn')) {
        shell.shadow.getElementById('snap-bg-file-input')?.click();
        return;
      }
      if (t.closest('#snap-bg-clear-btn')) {
        if (!shell.isConfirmArmed('clear-bg-img')) {
          shell.armConfirm('clear-bg-img');
          renderSubpage();
          return;
        }
        shell.clearConfirm('clear-bg-img');
        await clearBgImage();
        if (state.bgObjectUrl) { URL.revokeObjectURL(state.bgObjectUrl); state.bgObjectUrl = ''; }
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.hasBgImage = false;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        shell.toast('已清除面板背景图', 'success');
        return;
      }
      if (t.closest('#snap-css-enable-sw')) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.customCssEnabled = !skin.customCssEnabled;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-css-new-btn')) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        const newProfile = {
          id: uid('css'),
          name: `样式方案 ${skin.cssProfiles.length + 1}`,
          css: CUSTOM_CSS_TEMPLATE,
          updatedAt: Date.now(),
        };
        skin.cssProfiles.push(newProfile);
        skin.activeCssProfileId = newProfile.id;
        d.editingProfileId = newProfile.id;
        d.cssDraftName = newProfile.name;
        d.cssDraftText = newProfile.css;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-css-del-btn')) {
        if (!shell.isConfirmArmed('del-css-profile')) {
          shell.armConfirm('del-css-profile');
          renderSubpage();
          return;
        }
        shell.clearConfirm('del-css-profile');
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        const targetId = d.editingProfileId || skin.activeCssProfileId;
        skin.cssProfiles = skin.cssProfiles.filter(p => p.id !== targetId);
        skin.activeCssProfileId = skin.cssProfiles[0]?.id || '';
        d.editingProfileId = skin.activeCssProfileId;
        const active = skin.cssProfiles[0] || null;
        d.cssDraftName = active?.name || '';
        d.cssDraftText = active?.css || '';
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        shell.toast('已删除 CSS 方案', 'success');
        return;
      }
      if (t.closest('#snap-css-template-btn')) {
        d.cssDraftText = CUSTOM_CSS_TEMPLATE;
        const ta = shell.shadow.getElementById('snap-css-code-input');
        if (ta) ta.value = CUSTOM_CSS_TEMPLATE;
        shell.toast('已填入变量模板，点击「保存并应用」生效', 'info');
        return;
      }
      if (t.closest('#snap-css-save-btn')) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        const name = (shell.shadow.getElementById('snap-css-name-input')?.value || d.cssDraftName || '我的样式').trim().slice(0, 40);
        const css = shell.shadow.getElementById('snap-css-code-input')?.value ?? d.cssDraftText ?? '';
        const targetId = d.editingProfileId || skin.activeCssProfileId;
        let existing = skin.cssProfiles.find(p => p.id === targetId);
        if (existing) {
          existing.name = name;
          existing.css = css;
          existing.updatedAt = Date.now();
        } else {
          existing = { id: uid('css'), name, css, updatedAt: Date.now() };
          skin.cssProfiles.push(existing);
        }
        skin.activeCssProfileId = existing.id;
        skin.customCssEnabled = true;
        d.editingProfileId = existing.id;
        d.cssDraftName = name;
        d.cssDraftText = css;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        shell.toast(`已保存并应用 CSS 方案「${name}」`, 'success');
        return;
      }
      if (t.closest('#snap-css-import-btn')) {
        shell.shadow.getElementById('snap-css-import-file')?.click();
        return;
      }
      if (t.closest('#snap-css-export-btn')) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        downloadJsonFile('snapshot-css-profiles.json', exportCssProfilesJson(skin.cssProfiles));
        shell.toast('已导出 CSS 方案 JSON', 'success');
        return;
      }
    }

    // Settings subpage
    if (d.type === 'settings') {
      if (t.closest('#snap-set-show-handle')) {
        state.store.settings.showHandle = state.store.settings.showHandle === false;
        persistStore(state.store);
        updateHandleConfig();
        renderSubpage();
        return;
      }
      const sideBtn = t.closest('[data-set-handle-side]');
      if (sideBtn) {
        state.store.settings.handleSide = sideBtn.dataset.setHandleSide === 'right' ? 'right' : 'left';
        persistStore(state.store);
        updateHandleConfig();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-reset-handle-y')) {
        state.store.settings.handleY = 0.38;
        persistStore(state.store);
        updateHandleConfig();
        shell.toast('已重置把手高度为 38vh', 'info');
        return;
      }
      if (t.closest('#snap-set-native-bar')) {
        state.store.settings.showNativePersonaBar = state.store.settings.showNativePersonaBar === false;
        persistStore(state.store);
        syncNativePersonaBar();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-auto-apply')) {
        state.store.settings.autoApplyBindings = state.store.settings.autoApplyBindings === false;
        persistStore(state.store);
        renderSubpage();
        if (state.tab === 'snapshots') renderSnapshotsTab(shell, state);
        return;
      }
      if (t.closest('#snap-export-store-btn')) {
        downloadJsonFile('snapshot-backup.json', exportStoreJson(state.store));
        shell.toast('已导出全部快照备份', 'success');
        return;
      }
      if (t.closest('#snap-import-store-btn')) {
        shell.shadow.getElementById('snap-import-store-file')?.click();
      }
    }
  }, { signal: ac.signal });

  // =========================
  // Global Keyboard Shortcuts (Escape & Alt+Shift+R)
  // =========================

  document.addEventListener('keydown', ev => {
    if (ev.altKey && ev.shiftKey && String(ev.key || '').toLowerCase() === 'r') {
      ev.preventDefault();
      emergencyDisableCustomCss();
      return;
    }
    if (ev.key === 'Escape' && state.open) {
      if (shell.hasSubpage()) {
        const popped = shell.closeSubpage();
        if ((popped?.type === 'globalBooksConfirm' || popped?.type === 'bindingsConfirm') && typeof popped.resolve === 'function') {
          popped.resolve(null);
        }
      } else {
        closeDrawer();
      }
    }
  }, { signal: ac.signal });

  // =========================
  // Host Theme Refresh & Events
  // =========================

  let themeTimer = null;
  function scheduleThemeRefresh() {
    if (themeTimer) return;
    themeTimer = window.setTimeout(() => {
      themeTimer = null;
      applySkinNow();
    }, 150);
  }
  window.addEventListener('resize', scheduleThemeRefresh, { signal: ac.signal });
  window.addEventListener('orientationchange', scheduleThemeRefresh, { signal: ac.signal });
  window.addEventListener('pageshow', scheduleThemeRefresh, { signal: ac.signal });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleThemeRefresh();
  }, { signal: ac.signal });

  let lastAutoKey = '';
  let autoTimer = null;
  function scheduleAutoApply() {
    if (autoTimer) window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(async () => {
      autoTimer = null;
      if (getIsApplyingSnapshot()) return;
      state.store = loadStore();
      if (!state.store.settings.autoApplyBindings) return;
      const chatId = readCurrentChatId();
      const charInfo = readCurrentCharInfo();
      const bound = resolveBindingForContext(state.store.bindings, chatId, charInfo.id);
      if (!bound) return;
      const key = `${chatId}|${charInfo.id}|${bound.snapshotId}`;
      if (key === lastAutoKey) return;
      const snap = state.store.snapshots.find(s => s.id === bound.snapshotId);
      if (!snap) return;
      lastAutoKey = key;
      await applySnapshotLive(snap, state.store, '已自动切回快照');
      if (state.open) await refreshAll(true);
    }, 350);
  }

  let presetTimer = null;
  function handleHostPresetChanged() {
    if (!state.open || getIsApplyingSnapshot()) return;
    if (presetTimer) window.clearTimeout(presetTimer);
    presetTimer = window.setTimeout(() => {
      presetTimer = null;
      if (!state.open || getIsApplyingSnapshot()) return;
      state.presets = Host.listPresets();
      state.loadedPresetName = Host.getLoadedPresetName();
      syncPresetViewData();
      if (state.tab === 'preset') renderPresetTab(shell, state);
      renderFooter(shell, state);
    }, 250);
  }

  eventSource.on(event_types.CHAT_CHANGED, scheduleAutoApply);
  eventSource.on(event_types.OAI_PRESET_CHANGED_AFTER, handleHostPresetChanged);

  // Decoupled worldbook-organizer CustomEvent bridge
  window.addEventListener('wbo:worldbook-renamed', ev => {
    const { oldName, newName } = ev?.detail || {};
    if (!oldName || !newName || oldName === newName) return;
    state.store = loadStore();
    const res = migrateStoreOnWorldbookRename(state.store, oldName, newName);
    if (res.changed) persistStore(state.store);
    if (state.activeBook === oldName) state.activeBook = newName;
    if (state.bookEntriesCache.has(oldName)) {
      const cached = state.bookEntriesCache.get(oldName);
      state.bookEntriesCache.delete(oldName);
      setCachedBookEntries(newName, cached);
    }
    if (res.affectedSnapshots > 0) {
      shell.toast(`已同步世界书更名「${oldName} → ${newName}」`, 'info');
    }
    if (state.open) void refreshAll(false);
  }, { signal: ac.signal });

  window.addEventListener('wbo:worldbook-deleted', ev => {
    const names = Array.isArray(ev?.detail?.names) ? ev.detail.names : [];
    if (!names.length) return;
    state.store = loadStore();
    const res = markStoreOnWorldbookDeleted(state.store, names);
    if (res.changed) persistStore(state.store);
    names.forEach(n => state.bookEntriesCache.delete(n));
    if (names.includes(state.activeBook)) state.activeBook = '';
    if (res.affectedSnapshots > 0) {
      shell.toast(`世界书删除已同步至 ${res.affectedSnapshots} 份快照`, 'warning');
    }
    if (state.open) void refreshAll(false);
  }, { signal: ac.signal });

  window.addEventListener('wbo:settings-updated', () => {
    if (!state.open) return;
    if (shell.getSubpage()?.type === 'bookPicker') renderSubpage();
    else if (state.tab === 'worldbook') renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
  }, { signal: ac.signal });

  // =========================
  // SillyTavern Host Entry Mounts
  // =========================

  function mountWandMenu() {
    const menu = document.getElementById('extensionsMenu');
    if (!menu || document.getElementById(MENU_ENTRY_ID)) return;
    const item = document.createElement('div');
    item.id = MENU_ENTRY_ID;
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.innerHTML = '<i class="fa-solid fa-camera-retro extensionsMenuExtensionButton"></i><span>Snapshot · 快照管家</span>';
    const toggle = ev => {
      ev.preventDefault();
      if (state.open) closeDrawer();
      else void openDrawer();
    };
    item.addEventListener('click', toggle, { signal: ac.signal });
    item.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' || ev.key === ' ') toggle(ev);
    }, { signal: ac.signal });
    menu.appendChild(item);
  }

  function syncSettingsBox() {
    const box = document.getElementById(SETTINGS_BOX_ID);
    if (!box) return;
    const showChk = box.querySelector('#snap-ext-show-handle');
    if (showChk) showChk.checked = state.store.settings.showHandle !== false;
    const sideSel = box.querySelector('#snap-ext-handle-side');
    if (sideSel) sideSel.value = state.store.settings.handleSide === 'right' ? 'right' : 'left';
  }

  function mountExtensionSettings() {
    const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!container || document.getElementById(SETTINGS_BOX_ID)) return;
    const wrap = document.createElement('div');
    wrap.id = SETTINGS_BOX_ID;
    wrap.innerHTML = `
      <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
          <b>Snapshot · 快照管家</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content snap-ext-settings-body">
          <div class="snap-ext-actions">
            <button type="button" class="menu_button" id="snap-ext-open-btn">打开抽屉</button>
            <button type="button" class="menu_button" id="snap-ext-skin-btn">外观 / DIY</button>
            <button type="button" class="menu_button" id="snap-ext-panic-css-btn">关闭自定义 CSS</button>
          </div>
          <label class="snap-ext-row">
            <span>显示贴边毛玻璃把手</span>
            <input type="checkbox" id="snap-ext-show-handle" ${state.store.settings.showHandle !== false ? 'checked' : ''} />
          </label>
          <label class="snap-ext-row">
            <span>把手贴边方向</span>
            <select class="text_pole" id="snap-ext-handle-side" style="width:auto;min-width:90px;">
              <option value="left" ${state.store.settings.handleSide !== 'right' ? 'selected' : ''}>贴左</option>
              <option value="right" ${state.store.settings.handleSide === 'right' ? 'selected' : ''}>贴右</option>
            </select>
          </label>
          <div class="snap-ext-hint">快捷键 <b>Alt + Shift + R</b> 可随时紧急关闭自定义 CSS。</div>
        </div>
      </div>
    `;
    wrap.addEventListener('click', ev => {
      if (ev.target.closest('#snap-ext-open-btn')) {
        void openDrawer();
      } else if (ev.target.closest('#snap-ext-skin-btn')) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        void openDrawer({ type: 'appearance', editingProfileId: skin.activeCssProfileId || '' });
      } else if (ev.target.closest('#snap-ext-panic-css-btn')) {
        emergencyDisableCustomCss();
      }
    }, { signal: ac.signal });
    wrap.addEventListener('change', ev => {
      if (ev.target.id === 'snap-ext-show-handle') {
        state.store.settings.showHandle = !!ev.target.checked;
        persistStore(state.store);
        updateHandleConfig();
      } else if (ev.target.id === 'snap-ext-handle-side') {
        state.store.settings.handleSide = ev.target.value === 'right' ? 'right' : 'left';
        persistStore(state.store);
        updateHandleConfig();
      }
    }, { signal: ac.signal });
    container.appendChild(wrap);
  }

  function syncNativePersonaBar() {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById(NATIVE_PERSONA_BAR_ID);
    if (!isNativePersonaBarEnabled()) {
      existing?.remove();
      return;
    }
    const block = document.querySelector('#persona_management .persona_controls_buttons_block')
      || document.querySelector('.persona_controls_buttons_block');
    if (!block) {
      existing?.remove();
      return;
    }
    const curP = Host.getCurrentPersona();
    const versions = curP ? (state.store.personaVersions?.[curP.avatar_id] || []) : [];
    let bar = existing;
    if (!bar || bar.parentElement !== block) {
      existing?.remove();
      bar = document.createElement('div');
      bar.id = NATIVE_PERSONA_BAR_ID;
      bar.className = 'snap-native-persona-bar';
      const stopNative = ev => ev.stopPropagation();
      bar.addEventListener('mousedown', stopNative, { signal: ac.signal });
      bar.addEventListener('pointerdown', stopNative, { signal: ac.signal });
      bar.addEventListener('touchstart', stopNative, { signal: ac.signal, passive: true });
      bar.addEventListener('click', async ev => {
        ev.stopPropagation();
        const p = Host.getCurrentPersona();
        const vid = bar.querySelector('#snap-native-ver-sel')?.value || '';
        const ver = p ? (state.store.personaVersions?.[p.avatar_id] || []).find(v => v.id === vid) : null;
        if (!p || !ver) return;
        if (ev.target.closest('#snap-native-apply-ver-btn')) {
          autoBackupPersonaBeforeOverwrite(state.store, p);
          persistStore(state.store);
          if (ver.displayName && ver.displayName !== p.name) {
            await Host.renamePersonaInPlace(p.avatar_id, ver.displayName);
          }
          await Host.updatePersonaInPlace(p.avatar_id, ver.description, ver.lorebook || undefined);
          syncNativePersonaBar();
          if (state.open) await refreshAll(false);
          shell.toast(`已切换至版本「${ver.name}」`, 'success');
        } else if (ev.target.closest('#snap-native-release-ver-btn')) {
          try {
            const payload = buildReleaseVersionToNativePayload(ver, Host.listPersonas());
            const avatarBlob = await Host.fetchPersonaAvatarBlob(p.avatar_id);
            await Host.createNativePersona({ ...payload, avatarBlob });
            syncNativePersonaBar();
            if (state.open) await refreshAll(false);
            shell.toast(`已放回原生列表：${payload.name}`, 'success');
          } catch (err) {
            shell.toast(`放回原生失败：${err?.message || err}`, 'error');
          }
        }
      }, { signal: ac.signal });
      block.appendChild(bar);
    }

    bar.innerHTML = versions.length ? `
      <select class="snap-native-select" id="snap-native-ver-sel" title="当前 User 的内部版本">
        ${versions.map(v => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)}${v.displayName ? ` (${escapeHtml(v.displayName)})` : ''}</option>`).join('')}
      </select>
      <button type="button" class="menu_button snap-native-btn" id="snap-native-apply-ver-btn">切版本</button>
      <button type="button" class="menu_button snap-native-btn" id="snap-native-release-ver-btn">放回原生</button>
    ` : '';
  }

  // Mount Shadow DOM host & load IndexedDB background asynchronously
  document.body.appendChild(shell.host);
  applySkinNow();
  updateHandleConfig();
  mountWandMenu();
  mountExtensionSettings();
  syncNativePersonaBar();

  loadBgImageUrl().then(url => {
    if (!url || ac.signal.aborted) {
      if (url) URL.revokeObjectURL(url);
      return;
    }
    state.bgObjectUrl = url;
    const skin = sanitizeSkinSettings(state.store.settings.skin);
    if (!skin.hasBgImage) {
      skin.hasBgImage = true;
      state.store.settings.skin = skin;
    }
    applySkinNow();
  }).catch(() => {});

  function onAppReady() {
    mountWandMenu();
    mountExtensionSettings();
    syncNativePersonaBar();
    applySkinNow();
  }
  eventSource.on(event_types.APP_READY, onAppReady);

  activeCleanup = () => {
    ac.abort();
    if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = null; }
    if (presetTimer) { window.clearTimeout(presetTimer); presetTimer = null; }
    if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = null; }
    if (state.bgObjectUrl) { URL.revokeObjectURL(state.bgObjectUrl); state.bgObjectUrl = ''; }
    document.getElementById(MENU_ENTRY_ID)?.remove();
    document.getElementById(SETTINGS_BOX_ID)?.remove();
    document.getElementById(NATIVE_PERSONA_BAR_ID)?.remove();
    shell.destroy();
    try {
      eventSource.removeListener?.(event_types.CHAT_CHANGED, scheduleAutoApply);
      eventSource.removeListener?.(event_types.OAI_PRESET_CHANGED_AFTER, handleHostPresetChanged);
      eventSource.removeListener?.(event_types.APP_READY, onAppReady);
      eventSource.off?.(event_types.CHAT_CHANGED, scheduleAutoApply);
      eventSource.off?.(event_types.OAI_PRESET_CHANGED_AFTER, handleHostPresetChanged);
      eventSource.off?.(event_types.APP_READY, onAppReady);
    } catch (_) {}
    state.bookEntriesCache.clear();
  };
  window.addEventListener('pagehide', () => activeCleanup?.(), { signal: ac.signal });
}

if (typeof window !== 'undefined' && typeof window.jQuery === 'function') {
  window.jQuery(() => {
    initExtension();
  });
} else if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initExtension);
  else initExtension();
}
