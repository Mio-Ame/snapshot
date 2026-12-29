import { getEffectivePageSize } from './core.js';
import { finishCleanup } from './cleanup.js';
// 时匣 · Curio SillyTavern / TauriTavern 扩展入口

import {
  applyBatchTagsToMeta,
  assignCharacterBinding,
  assignChatBinding,
  clampHandleY,
  createPresetDirtyTracker,
  escapeHtml,
  formatActionError,
  formatUserError,
  markStoreOnWorldbookDeleted,
  migrateStoreOnWorldbookRename,
  resolveBindingForContext,
  sanitizeTagList,
} from './core.js';
import { pickCharVersionFields } from './char-versions.js';
import { createCardTabState, bindCardTabEvents } from './card-actions.js';
import { bindListTabEvents } from './list-tab-actions.js';
import { createSubpageBackHandler } from './subpage-back.js';
import { bindVersionMigrationEvents, renderVersionMigration, revokeMigrationThumbs } from './version-migration-view.js';
import { createLiveHostSync } from './live-host-sync.js';
import { bindPersonaDiffSubpageEvents, renderPersonaDiffSubpage } from './persona-diff-subpage.js';
import { bindPersonaEditorEvents, getPersonaEditorChangedFields, isPersonaEditorDirty, renderPersonaEditorSubpage } from './persona-editor-subpage.js';
import { bindPersonaCreateEvents, renderPersonaCreateSubpage } from './persona-create-subpage.js';
import { bindImeSearchRoot } from './ime-search.js';
import { createPopoverManager } from './popover-manager.js';
import { createNavStack } from './nav-stack.js';
import { createGlassSelector } from './glass-selector.js';
import { createAvatarOverlayController } from './avatar-wardrobe.js';
import { createNativeTavernUiController } from './native-tavern-ui.js';
import {
  Host,
  MAX_BOOK_CACHE,
  applyGreetingLoreSchemeLive,
  applyPresetLocalSchemeLive,
  applySnapshotLive,
  applyWorldbookLocalSchemeLive,
  applyWorldbookComboLive,
  autoBackupPersonaBeforeOverwrite,
  buildCombinedCharNameMap,
  eventSource,
  event_types,
  getOrganizerSettings,
  hydrateStoreFromIdb,
  isNativeCharBarEnabled,
  isNativePersonaBarEnabled,
  isNativeUserTagBarEnabled,
  getCurrentHostBackground,
  getCurrentHostTheme,
  listAvailableBackgrounds,
  loadStore,
  persistStore,
  readCurrentCharInfo,
  readCurrentChatGreetingState,
  readCurrentChatId,
  restoreLastHistoryEntryLive,
  restoreHistoryEntryById,
  setApplyConfirmHooks,
  setAvatarOverlayHook,
  setToastHandler,
  setPersistErrorHandler,
  getIsApplyingSnapshot,
} from './api.js';
import { getWorldbookDisplayMode, resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { normalizeBallSize, normalizeLauncherMode } from './floating-panel.js';
import { withPreservedScroll } from './scroll-preserve.js';
import { bindPaginationEvents } from './pagination.js';
import { applySkinToShadow, loadMediaBlob, sanitizeSkinSettings } from './skin.js';
import {
  ICONS,
  MENU_ENTRY_ID,
  NATIVE_PERSONA_BAR_ID,
  createDrawerShell,
} from './drawer.js';
import {
  buildHomeGroupPopoverHtml,
  renderFooter,
  renderHeader,
  renderHomeGroupPopoverGrid,
  renderPresetBody,
  renderPresetTab,
  renderRegexBody,
  renderRegexTab,
  renderSnapshotsBody,
  renderSnapshotsTab,
  renderTabs,
  renderWorldbookBody,
  renderWorldbookTab,
} from './tabs.js';
import { dismissTagPopoversInPlace, renderCharTab, renderUserTab } from './card-tabs.js';
import {
  buildInlineWorldbookPickerHtml,
  ensureWbPickerSession,
  renderInlineWorldbookPickerList,
  positionWorldbookPickerOverlay, renderWorldbookPickerList,
  restoreWbPickerScroll,
  syncWbPickerScroll,
} from './worldbook-picker.js';
import { buildGreetingLoreIndex, computeGreetingLorePatch } from './greeting-lore-scheme.js';
import { pickDefaultNonEmptyScope } from './background-picker.js';
import { isThemeMgrInstalled, loadThemeMgrData } from './theme-mgr-bridge.js';
import { createQuickSwitcherController } from './quick-switcher.js';
import { applyBrandIconToUi, loadCustomBrandIconFromIdb } from './brand-icon.js';
import { normalizeDefaultOpenMode, resolveLauncherTargetMode } from './quick-switcher-model.js';
import {
  renderAppearanceSubpage,
  renderLiveApiSubpage,
  renderLiveThemeResults,
  renderLiveScriptsSubpage,
  renderLiveScriptsResults,
  renderLiveThemeSubpage,
  renderCharDiffSubpage,
  renderBindSnapshotCharList,
  renderBindSnapshotChatList,
  renderBindSnapshotSubpage,
  renderBindingsConfirmSubpage,
  renderBookPickerSubpage,
  renderEditSnapshotMetaSubpage,
  renderGlobalBooksConfirmSubpage,
  renderImportBackupPreviewSubpage,
  renderMissingAuditSubpage,
  renderSaveSnapshotBookList,
  renderSaveSnapshotHelperScriptsList,
  renderSaveSnapshotSubpage,
  renderSettingsSubpage,
  renderHistorySubpage,
  renderViewSnapshotPresetList,
  renderViewSnapshotSubpage,
} from './subpages.js';
import { createDrawerTokenStats } from './drawer-token-stats.js';
import { createSnapshotWorkflow } from './snapshot-workflow.js';
import { createTempAvatarActions } from './temp-avatar-actions.js';
import { bindDrawerToolbarEvents } from './drawer-toolbar-actions.js';
import { bindDrawerBodyEvents } from './drawer-body-actions.js';
import { createSnapshotDetailClickHandler } from './snapshot-detail-actions.js';
import { bindDrawerSubpageEvents } from './drawer-subpage-actions.js';

let activeCleanup = null;

function initExtension() {
  if (activeCleanup) {
    try { activeCleanup(); } catch (_) {}
    activeCleanup = null;
  }
  document.getElementById('snapshot-ext-host')?.remove();
  document.getElementById(MENU_ENTRY_ID)?.remove();
  document.getElementById(NATIVE_PERSONA_BAR_ID)?.remove();

  const ac = new AbortController();
  const state = {
    open: false,
    returnToQuickSwitcher: false,
    tab: 'snapshots', // snapshots | char | user | worldbook | preset | regex
    store: loadStore(),
    charInfo: { id: '', name: '', avatar: '' },
    characters: [],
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
    regexGroupCollapsed: {},
    dashboardRegexCount: 0,
    dashboardRegexBreakdown: { global: 0, character: 0, preset: 0 },
    dashboardWorldbookNames: [],

    // Snapshots tab
    homeSegment: 'schemes',
    liveThemeName: '',
    liveBackgroundName: '',
    liveApiSummary: '',
    liveApiSource: '',
    tavernHelperAvailable: false,
    liveHelperScriptStats: { on: 0, total: 0 },
    snapGroup: '',
    snapSearch: '',
    snapPage: 1,
    groupPopoverOpen: false,
    groupPopoverQuery: '',
    snapBatchMode: false,
    snapSelectedIds: new Set(),

    ...createCardTabState(),

    // Worldbook tab
    activeBook: '',
    wbManualSelectedBook: '',
    wbLastCharId: '',
    wbEntrySearch: '',
    wbOnlyOn: false,
    wbPickerOpen: false,
    presetPickerOpen: false,
    presetPickerQuery: '',
    wbPickerSession: {
      filter: '',
      query: '',
      collapsedSections: null,
      groupPages: {},
      scrollTop: 0,
    },
    expandedWbUids: new Set(),
    wbEntryBaselines: new Map(),
    wbEntryDrafts: new Map(),
    bookEntriesCache: new Map(),

    // Preset tab
    viewPresetName: '',
    presetSearch: '',
    presetOnlyOn: false,
    presetFoldState: {},
    expandedPresetIds: new Set(),
    presetEntryBaselines: new Map(),
    presetEntryDrafts: new Map(),
    presetDirtyCount: 0,
    presetDirtyTracker: createPresetDirtyTracker(),

    // Regex tab
    regexScope: 'global',
    regexSearch: '',
    regexOnlyOn: false,
    expandedRegexIds: new Set(),

    // Token stats & character sheet helper
    tokenBarExpanded: false,
    tokenViewMode: 'estimate',
    tokenWbExpanded: false,
    liveTokenStats: null,
    lastActualTokenStats: null,
    lastPromptCapture: null,
    getCharacterDetails: id => Host.getCharacterDetails(id),
  };

  let tabSwitchSeq = 0;

  let shell = null;
  let lastRenderedTabKey = '';
  let lastRenderedSubpageKey = '';

  let lastResolvedAccentHex = '#4e6e81';

  function syncBrandIconNow(accentHex = lastResolvedAccentHex) {
    if (!shell?.root) return;
    applyBrandIconToUi(
      [shell.root],
      { brandIconId: state.store.settings.skin?.brandIconId, showHeaderCat: state.store.settings.showHeaderCat !== false },
      accentHex,
      shell.elLauncher,
    );
  }

  function applySkinNow() {
    if (!shell) return;
    const resolved = applySkinToShadow(shell.root, shell.customStyle, state.store.settings.skin);
    if (resolved?.accentColor) {
      lastResolvedAccentHex = resolved.accentColor;
      shell.elLauncher.classList.toggle('is-dark', resolved.theme === 'dark');
      shell.elLauncher.style.setProperty('--chrono-ball-accent', resolved.vars['--chrono-accent-rgb']);
    }
    syncBrandIconNow(lastResolvedAccentHex);
  }

  function updateHandleConfig() {
    if (!shell) return;
    const mode = normalizeLauncherMode(state.store.settings.launcherMode, state.store.settings.showHandle !== false);
    shell.setHandleConfig({
      launcherMode: mode,
      showHandle: mode !== 'hidden',
      handleSide: state.store.settings.handleSide === 'right' ? 'right' : 'left',
      handleY: clampHandleY(state.store.settings.handleY, 0.38),
      ballSize: normalizeBallSize(state.store.settings.ballSize),
      ballSnap: state.store.settings.ballSnap !== false,
      ballPosition: state.store.settings.ballPosition,
    });
    syncBrandIconNow(lastResolvedAccentHex);
  }

  const launcherDoubleTapMs = 280;
  let launcherTapTimer = null;

  function cancelLauncherTap() {
    window.clearTimeout(launcherTapTimer);
    launcherTapTimer = null;
  }
  let quickSwitcher = null;

  function recordLastPanelMode(mode) {
    if (mode !== 'full' && mode !== 'mini') return;
    if (state.store.settings.lastPanelMode === mode) return;
    state.store.settings.lastPanelMode = mode;
    persistStore(state.store);
  }

  function handleLauncherTrigger({ source = 'edge', anchorRect = null, handleSide, doubleTap = false, captured = false } = {}) {
    if (state.open) {
      closeDrawer();
      return;
    }
    if (doubleTap) {
      quickSwitcher?.close({ recordMode: false });
      void openDrawer();
      return;
    }
    if (quickSwitcher?.isOpen()) {
      if (source === 'menu') {
        quickSwitcher.close({ recordMode: false });
        void openDrawer();
        return;
      }
      quickSwitcher.close();
      return;
    }
    const targetMode = resolveLauncherTargetMode({
      source,
      defaultOpenMode: state.store.settings.defaultOpenMode,
      lastPanelMode: state.store.settings.lastPanelMode,
      doubleTap,
    });
    if (targetMode === 'full' && !captured) {
      void openDrawer();
    } else {
      void quickSwitcher?.open({ source, anchorRect, handleSide });
    }
  }

  shell = createDrawerShell({
    signal: ac.signal,
    onSubpageClose: popped => {
      if (popped?.type === 'saveSnapshot' && state.returnToQuickSwitcher) {
        state.returnToQuickSwitcher = false;
        closeDrawer({ recordMode: false });
        // Finish the synchronous subpage teardown before restoring the mini panel.
        queueMicrotask(() => { if (!state.open && !ac.signal.aborted) void quickSwitcher?.open(); });
      }
      if (popped?.type === 'bookPicker') {
        finishCleanup([
          () => subpageSearchCtrl.cancelAll(),
          () => shell.elSubpage.classList.remove('is-book-picker'),
          () => { shell.elSubFoot.hidden = false; },
        ], () => shell.clearConfirm());
      }
      if (popped?.type === 'versionMigration') revokeMigrationThumbs(popped);
      if (popped?.previewAvatarUrl) {
        try { URL.revokeObjectURL(popped.previewAvatarUrl); } catch (_) {}
        popped.previewAvatarUrl = '';
      }
    },
    onToggleOpen: (nextOpen, meta) => {
      if (!nextOpen) {
        closeDrawer();
        return;
      }
      if (meta.captured) {
        cancelLauncherTap();
        handleLauncherTrigger(meta);
        return;
      }
      if (launcherTapTimer !== null) {
        cancelLauncherTap();
        handleLauncherTrigger({ ...meta, doubleTap: true });
        return;
      }
      const resolvedMode = resolveLauncherTargetMode({
        source: meta.source,
        defaultOpenMode: state.store.settings.defaultOpenMode,
        lastPanelMode: state.store.settings.lastPanelMode,
      });
      if (resolvedMode === 'full' || quickSwitcher?.isOpen()) {
        handleLauncherTrigger(meta);
        return;
      }
      launcherTapTimer = window.setTimeout(() => {
        launcherTapTimer = null;
        handleLauncherTrigger(meta);
      }, launcherDoubleTapMs);
    },
    onHandleMoved: position => {
      Object.assign(state.store.settings, position);
      persistStore(state.store);
    },
    onHandleLayoutChange: () => quickSwitcher?.reposition(),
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

  const glassSelector = createGlassSelector(shell, { signal: ac.signal, getPageSize: () => getEffectivePageSize(state) });
  const navStack = createNavStack();
  const {
    scheduleLiveTokenStats, refreshSnapshotTokenStats, patchLiveTokenBarInPlace,
    patchSnapshotTokenCardInPlace, onGenerateAfterData, onMessageReceived,
    disposeTokenStats,
  } = createDrawerTokenStats(shell, state, {
    getCachedBookEntries,
    setCachedBookEntries,
    signal: ac.signal,
  });
  const {
    getLiveCategoryBooks, syncSaveBindModeUi, openSaveAvatarModal,
    openSaveSnapshotSubpage, loadSnapshotBookDetails, openViewSnapshotSubpage,
    requestApplySnapshot, overwriteSnapshotById,
  } = createSnapshotWorkflow(shell, state, {
    ensureBookEntries,
    refreshAll,
    renderActiveTab,
    renderSubpage,
    signal: ac.signal,
  });

  quickSwitcher = createQuickSwitcherController(shell, state, {
    signal: ac.signal,
    onOutsidePointerDown: cancelLauncherTap,
    refreshContext: async () => {
      try {
        state.store = loadStore();
        state.charInfo = readCurrentCharInfo();
        state.chatId = readCurrentChatId();
        state.currentPersona = Host.getCurrentPersona();
        state.globalWorldbooks = Host.getGlobalWorldbooks();
        state.charWorldbooks = Host.getCharWorldbooks();
        state.chatWorldbook = Host.getChatWorldbook();
        state.worldbooks = Host.listWorldbooks();
        if (!state.wbManualSelectedBook || !state.worldbooks.includes(state.activeBook)) {
          setActiveBook(resolveDefaultActiveWorldbook());
        }
        if (typeof Host.getLoadedPresetName === 'function') {
          state.loadedPresetName = Host.getLoadedPresetName();
        }
        const chatState = readCurrentChatGreetingState();
        state.greetingLoreSwipeId = chatState.swipeId;
        const charDetails = state.charInfo?.id && state.charWorldbooks?.primary
          ? Host.getCharacterDetails(state.charInfo.id) : null;
        state.greetingLoreIndex = charDetails ? buildGreetingLoreIndex({
          firstMes: charDetails.firstMes || '',
          alternateGreetings: charDetails.alternateGreetings || [],
          chatSwipes: chatState.swipes || [],
        }) : null;
        state.chatIdBound = !!(state.chatId && state.store?.bindings?.chats?.[state.chatId]);
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          await new Promise(resolve => window.requestAnimationFrame(() => resolve()));
        }
      } catch (_) {}
    },
    onOpenFull: async () => {
      await openDrawer();
    },
    onOpenSave: async () => {
      await openDrawer();
      state.returnToQuickSwitcher = true;
      openSaveSnapshotSubpage();
    },
    onSizeChange: size => {
      state.store.settings.quickSwitcherSize = size;
      persistStore(state.store);
    },
    onPositionChange: pos => {
      state.store.settings.quickSwitcherPos = pos;
      persistStore(state.store);
    },
    onEntryPrefChange: nextMode => {
      if (nextMode) state.store.settings.defaultOpenMode = normalizeDefaultOpenMode(nextMode);
      state.store.settings.entryPrefGuided = true;
      persistStore(state.store);
      if (state.open) renderSubpage();
    },
    onModeChange: mode => {
      recordLastPanelMode(mode);
    },
    onUndo: async entryId => {
      const res = entryId ? await restoreHistoryEntryById(state.store, entryId) : await restoreLastHistoryEntryLive(state.store);
      if (res?.ok && state.open) await refreshAll(true);
      return res;
    },
    onBindSnapshot: (snapId, scope) => {
      const charId = readCurrentCharInfo().id;
      const chatId = readCurrentChatId();
      if (!charId || charId !== state.charInfo?.id || (scope === 'chat' && (!chatId || chatId !== state.chatId))) {
        shell.toast('当前角色或聊天已切换，请重新打开速切面板', 'warning');
        return false;
      }
      const snap = state.store.snapshots.find(s => s.id === snapId);
      if (!snap || !['char', 'chat'].includes(scope)) return false;
      const alreadyBound = scope === 'chat' ? state.store.bindings.chats[chatId] === snapId
        : state.store.bindings.characters[charId] === snapId;
      const targetId = alreadyBound ? '' : snapId;
      const res = scope === 'chat'
        ? assignChatBinding(state.store.bindings, chatId, targetId, charId, state.store.snapshots)
        : assignCharacterBinding(state.store.bindings, charId, targetId, state.store.snapshots);
      if (res.changed) persistStore(state.store);
      state.chatIdBound = !!state.store.bindings.chats[chatId];
      shell.toast(alreadyBound ? `已取消「${snap.name}」与当前${scope === 'chat' ? '聊天' : '角色'}的绑定`
        : res.replaced ? `已从「${res.prevSnapshotName || '其他方案'}」改绑至「${snap.name}」` : '已绑定当前方案', 'success');
      if (state.open) renderActiveTab();
      return true;
    },
    onApplySnapshot: async (snapId, name) => {
      const snap = state.store.snapshots.find(s => s.id === snapId);
      if (!snap) {
        shell.toast('未找到该方案，请刷新后重试', 'warning');
        return false;
      }
      const result = await applySnapshotLive(snap, state.store, `已切换至：${snap.name || name}`, {
        interactive: false,
        historyLabel: `切换至「${snap.name || name}」前`,
      });
      if (!result.ok) return result;
      const saved = state.store.snapshots.find(item => item.id === snapId);
      if (saved) saved.lastUsedAt = Date.now();
      persistStore(state.store);
      if (state.open) await refreshAll(true);
      return result;
    },
    onApplyTimeline: async (tlId, baseId, name) => {
      const charId = state.charInfo?.id || '';
      const tl = (state.store.timelines?.[charId] || []).find(t => t.id === tlId);
      const baseSnap = state.store.snapshots.find(s => s.id === (tl?.baseSchemeId || baseId));
      if (!baseSnap || !tl) return false;
      const merged = structuredClone(baseSnap);
      if (tl.overrides?.presetEntries && merged.preset?.prompts) {
        merged.preset.prompts = { ...merged.preset.prompts, ...tl.overrides.presetEntries };
      }
      if (tl.overrides?.worldbookEntries && merged.worldbooks?.entries) {
        for (const [bk, map] of Object.entries(tl.overrides.worldbookEntries)) {
          merged.worldbooks.entries[bk] = { ...(merged.worldbooks.entries[bk] || {}), ...map };
        }
      }
      const result = await applySnapshotLive(merged, state.store, `已切换至：${tl.name || name}`, {
        interactive: false,
        historyLabel: `切换时间线「${tl.name || name}」前`,
        trackActiveSnapshot: false,
      });
      if (result.ok && state.open) await refreshAll(true);
      return result;
    },
    onApplyGreetingLore: async (swipeIdx, name) => {
      const primaryBook = state.charWorldbooks?.primary || '';
      if (!primaryBook || !state.greetingLoreIndex?.hasAnyScheme) return false;
      const entries = await ensureBookEntries(primaryBook, true);
      const patch = computeGreetingLorePatch(state.greetingLoreIndex, swipeIdx, entries);
      if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return false; }
      if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」一致`, 'info'); return false; }
      const res = await applyGreetingLoreSchemeLive(primaryBook, patch, state.store);
      if (!res.changed) return false;
      state.greetingLoreDrift = null;
      await ensureBookEntries(primaryBook, true);
      shell.toast(`已切换至：${patch.target.label || name}`, 'success');
      return true;
    },
    onApplyWbCombo: async (comboId, name) => {
      const cb = (state.store.worldbookCombos || []).find(x => x.id === comboId);
      if (!cb) return false;
      const res = await applyWorldbookComboLive(cb, state.store);
      if (res.ok === false) {
        shell.toast('多书组合部分应用失败', 'warning');
        return false;
      }
      if (!res.booksChanged && !res.entriesChanged) return false;
      state.globalWorldbooks = Host.getGlobalWorldbooks();
      state.charWorldbooks = Host.getCharWorldbooks();
      if (state.activeBook) await ensureBookEntries(state.activeBook, true);
      if (state.open && state.tab === 'worldbook') {
        renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      }
      const skipText = res.skippedBooks?.length ? `（跳过缺失 ${res.skippedBooks.length} 本）` : '';
      shell.toast(`已切换至：${cb.name || name}${skipText}`, 'success');
      return true;
    },
    onApplyWbScheme: async (bookName, schemeId, name) => {
      const sc = (state.store.worldbookSchemes?.[bookName] || []).find(x => x.id === schemeId);
      if (!sc) return false;
      const res = await applyWorldbookLocalSchemeLive(bookName, sc, state.store);
      if (!res.changed) return false;
      await ensureBookEntries(bookName, true);
      shell.toast(`已切换至：${sc.name || name}`, 'success');
      return true;
    },
    onApplyPrScheme: async (presetName, schemeId, name) => {
      const sc = (state.store.presetSchemes?.[presetName] || []).find(x => x.id === schemeId);
      if (!sc) return false;
      const res = await editActivePreset(Object.keys(sc.prompts || {}), () => applyPresetLocalSchemeLive(presetName, sc, state.store), { groupIds: Object.keys(sc.groups || {}) });
      if (!res.changed) return false;
      shell.toast(`已切换至：${sc.name || name}`, 'success');
      return true;
    },
  });
  const avatarOverlay = createAvatarOverlayController({
    getHostContext: () => ({
      charId: readCurrentCharInfo().id || '',
      userId: Host.getCurrentPersona()?.avatar_id || '',
    }),
    loadBlob: loadMediaBlob,
  });
  setAvatarOverlayHook((avatars, ctx) => {
    if (avatars && (avatars.char || avatars.user)) {
      return avatarOverlay.applySchemeAvatars(avatars, ctx);
    }
    return syncStandaloneTempAvatars();
  });

  const {
    openTempAvatarModal, syncStandaloneTempAvatars,
  } = createTempAvatarActions(shell, state, {
    avatarOverlay,
    renderSubpage,
    signal: ac.signal,
  });

  const nativeTavernUi = createNativeTavernUiController({
    isCharBarEnabled: () => isNativeCharBarEnabled(),
    isUserTagBarEnabled: () => isNativeUserTagBarEnabled(),
    isPersonaBarEnabled: () => isNativePersonaBarEnabled(),
    getStore: () => state.store,
    getCurrentPersona: () => Host.getCurrentPersona(),
    getCurrentCharacter: () => readCurrentCharInfo(),
    getPersonas: () => Host.listPersonas(),
    getCharacters: () => Host.listAllCharacters(),
    signal: ac.signal,
    onSelectPersona: async avatarId => {
      try {
        await Host.switchPersona(avatarId);
        nativeTavernUi.sync();
        if (state.open) await refreshAll(false);
      } catch (err) {
        shell.toast(`切换人设失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    },
    onSelectCharacter: async charId => {
      try {
        await Host.selectCharacterById(charId);
      } catch (err) {
        shell.toast(`切换角色失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    },
    onCreatePersonaTag: (tagName, { assignAvatarId = '' } = {}) => {
      const clean = String(tagName || '').trim().slice(0, 24);
      if (!clean) return;
      state.store.personaTags = sanitizeTagList([...(state.store.personaTags || []), clean], 40, 24);
      if (assignAvatarId) {
        const res = applyBatchTagsToMeta(state.store.personaMeta, state.store.personaTags, [assignAvatarId], { addTags: [clean], mode: 'persona' });
        state.store.personaTags = res.globalTags;
      }
      persistStore(state.store);
      if (state.open && state.tab === 'user') renderAll();
      shell.toast(`已新建分组「${clean}」`, 'success');
    },
    onTogglePersonaTag: (avatarId, tagName, checked) => {
      if (!avatarId || !tagName) return;
      const res = applyBatchTagsToMeta(
        state.store.personaMeta,
        state.store.personaTags,
        [avatarId],
        checked ? { addTags: [tagName], mode: 'persona' } : { removeTags: [tagName], mode: 'persona' },
      );
      state.store.personaTags = res.globalTags;
      persistStore(state.store);
      if (state.open && state.tab === 'user') renderAll();
    },
    onCreateCharTag: (tagName, { assignCharId = '' } = {}) => {
      const clean = String(tagName || '').trim().slice(0, 24);
      if (!clean) return;
      state.store.charTags = sanitizeTagList([...(state.store.charTags || []), clean], 40, 24);
      if (assignCharId) {
        const res = applyBatchTagsToMeta(state.store.charMeta, state.store.charTags, [assignCharId], { addTags: [clean], mode: 'char' });
        state.store.charTags = res.globalTags;
      }
      persistStore(state.store);
      if (state.open && state.tab === 'char') renderAll();
      shell.toast(`已新建分组「${clean}」`, 'success');
    },
    onToggleCharTag: (charId, tagName, checked) => {
      if (!charId || !tagName) return;
      const meta = state.store.charMeta?.[charId];
      if (!checked && meta && String(meta.series || '').trim() === tagName) {
        delete meta.series;
      }
      const res = applyBatchTagsToMeta(
        state.store.charMeta,
        state.store.charTags,
        [charId],
        checked ? { addTags: [tagName], mode: 'char' } : { removeTags: [tagName], mode: 'char' },
      );
      state.store.charTags = res.globalTags;
      persistStore(state.store);
      if (state.open && state.tab === 'char') renderAll();
    },
    onSwitchVersion: async vid => {
      const p = Host.getCurrentPersona();
      const ver = p ? (state.store.personaVersions?.[p.avatar_id] || []).find(v => v.id === vid) : null;
      if (!p || !ver) return;
      state.lastPersonaOverwriteUndo = {
        avatarId: p.avatar_id,
        name: p.name || '',
        description: String(p.description || ''),
        lorebook: typeof p.lorebook === 'string' ? p.lorebook : '',
      };
      autoBackupPersonaBeforeOverwrite(state.store, p);
      persistStore(state.store);
      if (ver.displayName && ver.displayName !== p.name) {
        await Host.renamePersonaInPlace(p.avatar_id, ver.displayName);
      }
      await Host.updatePersonaInPlace(p.avatar_id, ver.description, ver.lorebook || undefined);
      nativeTavernUi.sync();
      if (state.open) await refreshAll(false);
      shell.toast(`已切换至版本「${ver.name}」`, 'success');
    },
    onSwitchCharVersion: async (charId, vid) => {
      if (!charId || readCurrentCharInfo().id !== charId) {
        shell.toast('当前角色已切换，请重新选择版本', 'warning');
        return;
      }
      const ver = (state.store.charVersions?.[charId] || []).find(v => v.id === vid);
      const live = Host.getCharacterDetails(charId);
      if (!ver || !live) return;
      const undo = {
        charId,
        name: live.name || charId,
        activeVersionId: state.store.activeCharVersions?.[charId] || '',
        fields: pickCharVersionFields(live),
      };
      try {
        await Host.updateCharacterTextFieldsInPlace(charId, ver);
        state.lastCharOverwriteUndo = undo;
        state.store.activeCharVersions ||= {};
        state.store.activeCharVersions[charId] = ver.id;
        persistStore(state.store);
        nativeTavernUi.sync();
        if (state.open) await refreshAll(false);
        shell.toast(`已切换到角色版本「${ver.name}」`, 'success');
      } catch (err) {
        shell.toast(`角色版本切换失败：${formatUserError(err)}`, 'error');
      }
    },
    onOpenUserTab: async () => {
      state.tab = 'user';
      state.userView = 'main';
      const curP = Host.getCurrentPersona();
      if (curP) state.selectedPersonaId = curP.avatar_id;
      if (!state.open) await openDrawer();
      else renderAll();
    },
    onOpenCharTab: async () => {
      state.tab = 'char';
      const curC = readCurrentCharInfo();
      const curChatId = readCurrentChatId();
      state.selectedCharId = (curC?.id && curChatId) ? curC.id : '';
      if (!state.open) await openDrawer();
      else renderAll();
    },
  });

  bindCardTabEvents(shell, state, {
    Host,
    applySnapshotLive,
    persistStore,
    refreshAll,
    syncNativePersonaBar,
    glassSelector,
    openTempAvatarModal,
    openWorldbook: async bookName => {
      popoverManager.closeAll();
      snapSearchCtrl.cancelAll();
      listSearchCtrl?.cancelAll?.();
      navStack.pushView({
        view: state.tab,
        params: { selectedCharId: state.selectedCharId },
        scrollTop: shell.elBody?.scrollTop || 0,
      });
      state.tab = 'worldbook';
      setActiveBook(bookName);
      state.wbManualSelectedBook = bookName;
      await ensureBookEntries(bookName, false);
      renderAll();
    },
    openCharDiff: (charId, leftId, rightId) => {
      shell.openSubpage({ type: 'charDiff', charId, leftId, rightId });
    },
  }, ac.signal);
  const listSearchCtrl = bindListTabEvents(shell, state, {
    Host,
    getCachedBookEntries,
    syncPresetViewData,
    refreshAll,
    clearPresetDirty,
  }, ac.signal);
  bindPersonaDiffSubpageEvents(shell, state, ac.signal);
  bindPersonaEditorEvents(shell, state, {
    persistStore,
    refreshAll,
    syncNativePersonaBar,
    glassSelector,
    signal: ac.signal,
  });
  bindPersonaCreateEvents(shell, state, {
    persistStore,
    refreshAll,
    syncNativePersonaBar,
    signal: ac.signal,
  });

  const popoverManager = createPopoverManager({
    root: shell.root,
    shadow: shell.shadow,
    signal: ac.signal,
    hasCustomOpen: () => !!(state.charCreatingTag || state.userCreatingTag || state.charBatchPopover || state.userBatchPopover || state.groupPopoverOpen || state.wbPickerOpen || state.presetPickerOpen),
    onDismissCustom: () => {
      let closed = dismissTagPopoversInPlace(shell, state);
      if (state.groupPopoverOpen) {
        setHomeGroupPopoverOpen(false);
        closed = true;
      }
      if (state.wbPickerOpen) {
        setWorldbookPickerOpen(false);
        closed = true;
      }
      if (state.presetPickerOpen) {
        setPresetPickerOpen(false);
        closed = true;
      }
      return closed;
    },
  });

  // IME-safe non-destructive search binding for Home Snapshots, group popover, & inline worldbook picker search.
  const snapSearchCtrl = bindImeSearchRoot(shell.elToolbar, {
    debounceMs: 120,
    signal: ac.signal,
    matchInput: el => el?.id === 'snap-search-input' || el?.id === 'snap-group-pop-search' || el?.id === 'snap-bp-inline-search' || el?.id === 'snap-pr-inline-search',
    onFilter: (el, val) => {
      if (el?.id === 'snap-group-pop-search') {
        state.groupPopoverQuery = val;
        renderHomeGroupPopoverGrid(shell, state);
        return;
      }
      if (el?.id === 'snap-bp-inline-search') {
        const session = ensureWbPickerSession(state);
        session.query = val;
        session.groupPages = {};
        session.scrollTop = 0;
        renderInlineWorldbookPickerList(shell, state, { resetScroll: true });
        return;
      }
      if (el?.id === 'snap-pr-inline-search') {
        state.presetPickerQuery = val;
        renderInlinePresetPickerList(shell, state, { resetScroll: true });
        return;
      }
      state.snapSearch = val;
      state.snapPage = 1;
      renderSnapshotsBody(shell, state);
    },
  });

  bindPaginationEvents(shell.elToolbar, {
    signal: ac.signal,
    onPageChange: (nextPage, key) => {
      popoverManager.closeAll();
      if (!key.startsWith('bp-grp::')) return;
      const gid = key.slice('bp-grp::'.length);
      const session = ensureWbPickerSession(state);
      session.groupPages[gid] = nextPage;
      renderInlineWorldbookPickerList(shell, state);
      const listEl = shell.elToolbar?.querySelector?.('#snap-wb-picker-list');
      const secEl = listEl?.querySelector?.(`[data-bp-section="${CSS.escape ? CSS.escape(gid) : gid}"]`);
      if (secEl && listEl) {
        const listRect = listEl.getBoundingClientRect();
        const secRect = secEl.getBoundingClientRect();
        if (secRect.top < listRect.top) {
          listEl.scrollTop += (secRect.top - listRect.top) - 6;
        }
        syncWbPickerScroll(state, listEl.scrollTop);
      }
    },
  });

  // IME-safe non-destructive search binding for subpage search inputs.
  const subpageSearchCtrl = bindImeSearchRoot(shell.elSubpage, {
    debounceMs: 120,
    signal: ac.signal,
    matchInput: el => [
      'snap-ss-book-search',
      'snap-ss-hs-search',
      'snap-bp-search',
      'snap-bind-char-search',
      'snap-vs-pr-search',
    ].includes(el?.id),
    onFilter: (el, val) => {
      const d = shell.getSubpage();
      if (!d) return;
      if (d.type === 'saveSnapshot' && el.id === 'snap-ss-book-search') {
        d.bookQuery = val;
        d.bookGroupPages = {};
        d._scrollBookTop = true;
        renderSaveSnapshotBookList(shell, state, d);
      } else if (d.type === 'saveSnapshot' && el.id === 'snap-ss-hs-search') {
        d.hsQuery = val;
        renderSaveSnapshotHelperScriptsList(shell, state, d);
      } else if (d.type === 'bookPicker' && el.id === 'snap-bp-search') {
        const session = ensureWbPickerSession(state);
        d.query = val;
        d.groupPages = {};
        session.query = val;
        session.groupPages = {};
        session.scrollTop = 0;
        d._scrollPickerTop = true;
        renderWorldbookPickerList(shell, state, d);
      } else if (d.type === 'bindSnapshot' && el.id === 'snap-bind-char-search') {
        d.charQuery = val;
        d.charPage = 1;
        renderBindSnapshotCharList(shell, state, d);
      } else if (d.type === 'viewSnapshot' && el.id === 'snap-vs-pr-search') {
        d.query = val;
        renderViewSnapshotPresetList(shell, state, d);
      }
    },
  });

  const onMainPageChange = (nextPage, key) => {
    if (key === 'snaps') { state.snapPage = nextPage; renderSnapshotsBody(shell, state); if (shell.elContentScroll) shell.elContentScroll.scrollTop = 0; }
    else if (key === 'char') { state.charPage = nextPage; renderCharTab(shell, state); }
    else if (key === 'user') { state.userPage = nextPage; renderUserTab(shell, state); }
    else if (key === 'wbEntries') { state.wbEntryPage = nextPage; renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []); }
    else return;
    shell.elBody.scrollTop = 0;
  };
  const onMainPageSizeChange = (nextSize, key) => {
    popoverManager.closeAll();
    if (key === 'user') { state.store.settings.userPageSize = nextSize; state.userPage = 1; }
    else if (key === 'char' || key === 'snaps') { state.store.settings.pageSize = nextSize; if (key === 'char') state.charPage = 1; else state.snapPage = 1; }
    else if (key === 'wbEntries') { state.wbEntryPage = 1; }
    else return;
    persistStore(state.store);
    if (state.tab === 'char') renderCharTab(shell, state);
    else if (state.tab === 'user') renderUserTab(shell, state);
    else if (state.tab === 'snapshots') renderSnapshotsBody(shell, state);
    else if (state.tab === 'worldbook') renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
    shell.elBody.scrollTop = 0;
  };
  bindPaginationEvents(shell.elBody, { signal: ac.signal, onPageChange: onMainPageChange, onPageSizeChange: onMainPageSizeChange });
  bindPaginationEvents(shell.elFooter, { signal: ac.signal, onPageChange: onMainPageChange, onPageSizeChange: onMainPageSizeChange });

  function setHomeGroupPopoverOpen(open) {
    try {
      state.groupPopoverOpen = !!open;
      if (!state.groupPopoverOpen) state.groupPopoverQuery = '';
      const expBtn = shell.elToolbar?.querySelector?.('[data-action="toggle-group-popover"]') || shell.elToolbar?.querySelector?.('#snap-group-expand-btn');
      if (expBtn) {
        expBtn.classList.toggle('active', state.groupPopoverOpen);
        expBtn.setAttribute('aria-expanded', String(state.groupPopoverOpen));
      }
      shell.elOverlayRoot?.querySelector?.('#snap-group-popover')?.remove();
      shell.elToolbar?.querySelector?.('#snap-group-popover')?.remove();
      if (state.groupPopoverOpen) {
        const host = shell.elToolbar?.querySelector?.('.snap-home-sticky-tools') || shell.elToolbar;
        host?.insertAdjacentHTML?.('beforeend', buildHomeGroupPopoverHtml(state));
      }
    } catch (err) {
      console.warn('[Chrono] toggle group popover failed:', err);
    }
  }

  function setWorldbookPickerOpen(open) {
    try {
      const next = !!open;
      if (next) {
        if (state.presetPickerOpen) setPresetPickerOpen(false);
        if (state.groupPopoverOpen) setHomeGroupPopoverOpen(false);
        popoverManager.closeAll({ preserveCustom: true });
      }
      const pickerHost = shell.elOverlayRoot || shell.elToolbar;
      const existingList = pickerHost?.querySelector?.('#snap-wb-picker-list') || shell.elToolbar?.querySelector?.('#snap-wb-picker-list');
      if (existingList) syncWbPickerScroll(state, existingList.scrollTop);
      state.wbPickerOpen = next;
      const btn = shell.elToolbar?.querySelector?.('#snap-book-picker-btn');
      if (btn) { btn.classList.toggle('is-open', next); btn.setAttribute('aria-expanded', String(next)); }
      const anchor = shell.elToolbar?.querySelector?.('.snap-wb-picker-anchor');
      anchor?.classList?.toggle?.('is-picker-open', next);
      shell.elToolbar?.classList?.toggle?.('is-picker-open', next || !!state.presetPickerOpen);
      [shell.elOverlayRoot, shell.elToolbar].forEach(h => { h?.querySelector?.('[data-action="close-wb-picker"]')?.remove(); h?.querySelector?.('#snap-wb-picker-dropdown')?.remove(); });
      if (next) {
        (shell.elOverlayRoot || anchor || shell.elToolbar)?.insertAdjacentHTML?.('beforeend', buildInlineWorldbookPickerHtml(state));
        positionWorldbookPickerOverlay(shell);
        const listEl = (shell.elOverlayRoot || shell.elToolbar)?.querySelector?.('#snap-wb-picker-list');
        if (listEl) { listEl.addEventListener('scroll', () => syncWbPickerScroll(state, listEl.scrollTop), { passive: true, signal: ac.signal }); restoreWbPickerScroll(listEl, state); }
      }
    } catch (err) {
      console.warn('[Chrono] toggle worldbook picker failed:', err);
    }
  }

  function setPresetPickerOpen(open) {
    try {
      const next = !!open;
      if (next) {
        if (state.wbPickerOpen) setWorldbookPickerOpen(false);
        if (state.groupPopoverOpen) setHomeGroupPopoverOpen(false);
        popoverManager.closeAll({ preserveCustom: true });
      }
      state.presetPickerOpen = next;
      if (!next) state.presetPickerQuery = '';
      const btn = shell.elToolbar?.querySelector?.('#snap-preset-picker-btn');
      if (btn) {
        btn.classList.toggle('is-open', next);
        btn.setAttribute('aria-expanded', String(next));
      }
      const anchor = shell.elToolbar?.querySelector?.('.snap-pr-picker-anchor');
      anchor?.classList?.toggle?.('is-picker-open', next);
      shell.elToolbar?.classList?.toggle?.('is-picker-open', next || !!state.wbPickerOpen);
      [shell.elOverlayRoot, shell.elToolbar].forEach(h => { h?.querySelector?.('[data-action="close-pr-picker"]')?.remove(); h?.querySelector?.('#snap-pr-picker-dropdown')?.remove(); });
      if (next) {
        (shell.elOverlayRoot || anchor || shell.elToolbar)?.insertAdjacentHTML?.('beforeend', buildInlinePresetPickerHtml(state));
        positionPresetPickerOverlay(shell);
      }
    } catch (err) {
      console.warn('[Chrono] toggle preset picker failed:', err);
    }
  }

  // Home search/group bar scrolls naturally with the list (no sticky opaque slab).
  const syncHomeStickyStuck = () => {
    const tools = shell.elToolbar?.querySelector?.('.snap-home-sticky-tools');
    if (tools) tools.classList.remove('is-stuck');
  };
  shell.elContentScroll?.addEventListener?.('scroll', syncHomeStickyStuck, { passive: true, signal: ac.signal });
  shell.elBody.addEventListener('scroll', syncHomeStickyStuck, { passive: true, signal: ac.signal });

  // Handle interactions inside the top-level #chrono-overlay-root (group/filter popover).
  if (shell.elOverlayRoot) {
    shell.elOverlayRoot.addEventListener('click', ev => {
      const t = ev.target;
      if (t.closest('[data-action="close-pr-picker"]')) { ev.preventDefault(); ev.stopPropagation(); setPresetPickerOpen(false); return; }
      if (t.closest('#snap-pr-picker-dropdown')) { ev.stopPropagation(); handlePresetPickerDropdownClick(t, shell, state, { setPresetPickerOpen, syncPresetViewData, renderPresetTab, renderFooter }); return; }
      if (t.closest('[data-action="close-wb-picker"]')) { ev.preventDefault(); ev.stopPropagation(); setWorldbookPickerOpen(false); return; }
      if (t.closest('#snap-wb-picker-dropdown')) {
        if (t.closest('[data-page-nav], [data-page-jump], [data-page-size-select], [data-page-size-val]')) return;
        ev.stopPropagation();
        const favorite = t.closest('[data-bp-favorite]');
        if (favorite) { const name = favorite.dataset.bpFavorite; const pins = state.store.settings.pinnedWorldbooks; const idx = pins.indexOf(name); if (idx >= 0) pins.splice(idx, 1); else pins.push(name); persistStore(state.store); renderInlineWorldbookPickerList(shell, state); return; }
        const bpFold = t.closest('[data-bp-section-fold]');
        if (bpFold) { const sid = bpFold.dataset.bpSectionFold; const session = ensureWbPickerSession(state); session.collapsedSections = session.collapsedSections || {}; session.collapsedSections[sid] = !session.collapsedSections[sid]; renderInlineWorldbookPickerList(shell, state); return; }
        const bpGrp = t.closest('[data-bp-grp]');
        if (bpGrp) { const session = ensureWbPickerSession(state); session.filter = bpGrp.dataset.bpGrp || ''; if (session.filter) { session.collapsedSections = { ...(session.collapsedSections || {}), [session.filter]: false }; } session.scrollTop = 0; renderInlineWorldbookPickerList(shell, state, { resetScroll: true }); return; }
        const bpPick = t.closest('[data-bp-pick]');
        if (bpPick) { const listEl = shell.elOverlayRoot?.querySelector?.('#snap-wb-picker-list'); if (listEl) syncWbPickerScroll(state, listEl.scrollTop); setActiveBook(bpPick.dataset.bpPick); state.wbManualSelectedBook = state.activeBook; recordRecentWorldbook(state.activeBook); state.expandedWbUids.clear(); setWorldbookPickerOpen(false); ensureBookEntries(state.activeBook, false).then(() => { renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []); renderFooter(shell, state); }); return; }
        return;
      }
      const dimBtn = t.closest('[data-snap-filter-dim]');
      if (dimBtn) {
        ev.stopPropagation();
        state.snapFilterDim = dimBtn.dataset.snapFilterDim || 'group';
        state.snapGroup = '';
        state.snapPage = 1;
        shell.elOverlayRoot.querySelectorAll('[data-snap-filter-dim]').forEach(el => {
          el.classList.toggle('active', el.dataset.snapFilterDim === state.snapFilterDim);
        });
        renderHomeGroupPopoverGrid(shell, state);
        renderSnapshotsBody(shell, state);
        return;
      }
      const grpBtn = t.closest('[data-snap-group]');
      if (grpBtn) {
        ev.stopPropagation(); state.snapGroup = grpBtn.dataset.snapGroup || ''; state.snapPage = 1; setHomeGroupPopoverOpen(false);
        shell.elToolbar.querySelectorAll('[data-snap-group]').forEach(btn => btn.classList.toggle('active', (btn.dataset.snapGroup || '') === state.snapGroup));
        renderSnapshotsBody(shell, state); shell.elBody.scrollTop = 0;
      }
    }, { signal: ac.signal });
    bindPaginationEvents(shell.elOverlayRoot, {
      signal: ac.signal,
      onPageChange: (nextPage, key) => {
        if (!key.startsWith('bp-grp::')) return;
        const gid = key.slice('bp-grp::'.length);
        const session = ensureWbPickerSession(state);
        session.groupPages = { ...(session.groupPages || {}), [gid]: nextPage };
        renderInlineWorldbookPickerList(shell, state);
      },
      onPageSizeChange: (_nextSize, key) => {
        if (!key.startsWith('bp-grp::')) return;
        const gid = key.slice('bp-grp::'.length);
        const session = ensureWbPickerSession(state);
        session.groupPages = { ...(session.groupPages || {}), [gid]: 1 };
        renderInlineWorldbookPickerList(shell, state);
      },
    });
    bindImeSearchRoot(shell.elOverlayRoot, {
      debounceMs: 120, signal: ac.signal,
      matchInput: el => el?.id === 'snap-group-pop-search' || el?.id === 'snap-bp-inline-search' || el?.id === 'snap-pr-inline-search',
      onFilter: (el, val) => {
        if (el?.id === 'snap-pr-inline-search') { state.presetPickerQuery = val; renderInlinePresetPickerList(shell, state, { resetScroll: true }); return; }
        if (el?.id === 'snap-bp-inline-search') { const session = ensureWbPickerSession(state); session.query = val; session.groupPages = {}; session.scrollTop = 0; renderInlineWorldbookPickerList(shell, state, { resetScroll: true }); return; }
        state.groupPopoverQuery = val; renderHomeGroupPopoverGrid(shell, state);
      },
    });
  }

  function syncHomeGroupOverflow() {
    if (state.tab !== 'snapshots') return;
    const btn = shell.elToolbar?.querySelector?.('#snap-group-expand-btn');
    if (btn) btn.hidden = false;
  }

  if (typeof ResizeObserver !== 'undefined' && shell.elDrawer) {
    const syncCharWideSplit = () => {
      const nextWide = shell.elDrawer.clientWidth >= 680;
      if (nextWide !== !!state.charWideSplit) {
        state.charWideSplit = nextWide;
        if (state.tab === 'char') renderCharTab(shell, state);
      }
      syncHomeGroupOverflow();
    };
    const ro = new ResizeObserver(syncCharWideSplit);
    ro.observe(shell.elDrawer);
    ac.signal.addEventListener('abort', () => ro.disconnect(), { once: true });
    syncCharWideSplit();
  }

  bindPaginationEvents(shell.elSubpage, {
    signal: ac.signal,
    onPageChange: (nextPage, key) => {
      const d = shell.getSubpage();
      if (!d) return;
      if (key.startsWith('bp-grp::') && d.type === 'bookPicker') {
        const gid = key.slice('bp-grp::'.length);
        const session = ensureWbPickerSession(state);
        if (!d.groupPages || typeof d.groupPages !== 'object') d.groupPages = {};
        d.groupPages[gid] = nextPage;
        session.groupPages[gid] = nextPage;
        renderWorldbookPickerList(shell, state, d);
        const listEl = shell.elSubBody?.querySelector?.('.snap-bp-list');
        const secEl = listEl?.querySelector?.(`[data-bp-section="${CSS.escape ? CSS.escape(gid) : gid}"]`);
        if (secEl && listEl) {
          const listRect = listEl.getBoundingClientRect();
          const secRect = secEl.getBoundingClientRect();
          if (secRect.top < listRect.top) {
            listEl.scrollTop += (secRect.top - listRect.top) - 6;
          }
          syncWbPickerScroll(state, listEl.scrollTop);
        }
      } else if (key === 'bp' && d.type === 'bookPicker') {
        d.page = nextPage;
        d._scrollPickerTop = true;
        renderWorldbookPickerList(shell, state, d);
      } else if (key.startsWith('ss-wb-grp::') && d.type === 'saveSnapshot') {
        const gid = key.slice('ss-wb-grp::'.length);
        if (!d.bookGroupPages || typeof d.bookGroupPages !== 'object') d.bookGroupPages = {};
        d.bookGroupPages[gid] = nextPage;
        renderSaveSnapshotBookList(shell, state, d);
        const grpEl = shell.elSubBody.querySelector(`[data-ss-wb-group="${CSS.escape ? CSS.escape(gid) : gid}"]`);
        if (grpEl && shell.elSubBody) {
          const bodyRect = shell.elSubBody.getBoundingClientRect();
          const grpRect = grpEl.getBoundingClientRect();
          if (grpRect.top < bodyRect.top) {
            shell.elSubBody.scrollTop += (grpRect.top - bodyRect.top) - 6;
          }
        }
      } else if (key === 'bind-char' && d.type === 'bindSnapshot') {
        d.charPage = nextPage;
        renderBindSnapshotCharList(shell, state, d);
      } else if (key === 'live-theme' && d.type === 'liveTheme') {
        d.themePage = nextPage;
        renderLiveThemeResults(shell, state, d, { resetScroll: true });
      } else if (key === 'live-bg' && d.type === 'liveTheme') {
        d.bgPage = nextPage;
        renderLiveThemeResults(shell, state, d, { resetScroll: true });
      } else if (key === 'live-scripts' && d.type === 'liveScripts') {
        d.page = nextPage;
        renderLiveScriptsResults(shell, state, d, { resetScroll: true });
      } else if (key === 'history' && d.type === 'history') {
        d.page = nextPage;
        renderHistorySubpage(shell, state, d);
        shell.elSubBody.scrollTop = 0;
      }
    },
    onPageSizeChange: (_nextSize, key) => {
      const d = shell.getSubpage();
      if (!d) return;
      if (key.startsWith('bp-grp::') && d.type === 'bookPicker') { const gid = key.slice('bp-grp::'.length); const session = ensureWbPickerSession(state); d.groupPages = { ...(d.groupPages || {}), [gid]: 1 }; session.groupPages[gid] = 1; renderWorldbookPickerList(shell, state, d); }
      else if (key === 'live-theme' && d.type === 'liveTheme') { d.themePage = 1; renderLiveThemeResults(shell, state, d, { resetScroll: true }); }
      else if (key === 'live-bg' && d.type === 'liveTheme') { d.bgPage = 1; renderLiveThemeResults(shell, state, d, { resetScroll: true }); }
      else if (key === 'live-scripts' && d.type === 'liveScripts') { d.page = 1; renderLiveScriptsResults(shell, state, d, { resetScroll: true }); }
      else if (key === 'history' && d.type === 'history') { d.page = 1; renderHistorySubpage(shell, state, d); }
    },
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

  function setActiveBook(nextBook) {
    const target = String(nextBook || '');
    if (state.activeBook !== target) {
      state.wbEntryDrafts.clear();
      state.wbEntryBaselines.clear();
      state.expandedWbUids.clear();
      state.wbEntryPage = 1;
    }
    state.activeBook = target;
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
    const liveLoaded = Host.getLoadedPresetName();
    if (liveLoaded && liveLoaded !== state.loadedPresetName) {
      state.loadedPresetName = liveLoaded;
      clearPresetDirty();
    }
    state.currentPresetNorm = Host.getLiveNormalizedPreset();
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
    state.livePresetNorm = state.currentPresetNorm;
  }

  function clearPresetDirty() {
    state.presetDirtyTracker = createPresetDirtyTracker();
    state.presetDirtyCount = 0;
  }

  function reconcilePresetEdit(tracker, saved) {
    syncPresetViewData();
    if (tracker === state.presetDirtyTracker) {
      const receipt = saved?.presetName === state.loadedPresetName ? saved : null;
      state.presetDirtyCount = tracker.count(state.currentPresetNorm, receipt);
    }
  }

  async function editActivePreset(ids, run, options) {
    syncPresetViewData();
    const tracker = state.presetDirtyTracker;
    tracker.track(ids, state.currentPresetNorm, options);
    if (options?.groupIds?.length) tracker.track(options.groupIds, state.currentPresetNorm, { group: true });
    const result = await run();
    reconcilePresetEdit(tracker, result?.savedPreset);
    return result;
  }

  async function persistActivePreset() {
    syncPresetViewData();
    const tracker = state.presetDirtyTracker;
    const saved = await Host.saveActivePresetToDisk();
    reconcilePresetEdit(tracker, saved);
    return saved.presetName;
  }

  function isActivePresetView(presetName) {
    return state.open && state.tab === 'preset' && !state.viewPresetName && state.loadedPresetName === presetName;
  }

  async function updateDashboardRegexCount(isCurrent = () => true) {
    const [globalList, charList, presetList] = await Promise.all([
      Host.getRegexes('global'),
      Host.getRegexes('character'),
      Host.getRegexes('preset'),
    ]);
    if (!isCurrent()) return;
    const breakdown = {
      global: globalList.filter(regex => regex.enabled).length,
      character: charList.filter(regex => regex.enabled).length,
      preset: presetList.filter(regex => regex.enabled).length,
    };
    state.dashboardRegexBreakdown = breakdown;
    state.dashboardRegexCount = breakdown.global + breakdown.character + breakdown.preset;
  }

  let refreshRevision = 0;
  const liveSync = createLiveHostSync(eventSource, event_types, isCurrent =>
    refreshAll(true, { live: true, isCurrent }));

  function resolveDefaultActiveWorldbook() {
    return state.charWorldbooks?.primary
      || state.chatWorldbook
      || state.globalWorldbooks?.[0]
      || state.charWorldbooks?.additional?.[0]
      || state.currentPersona?.lorebook
      || state.store.settings.pinnedWorldbooks.find(b => state.worldbooks.includes(b))
      || state.worldbooks[0]
      || '';
  }

  async function loadBindSnapshotChats(d) {
    if (!d || d.type !== 'bindSnapshot') return;
    const seq = (d.chatListSeq || 0) + 1;
    d.chatListSeq = seq;
    d.chatPreviews = {};
    d.expandedChatId = '';
    if (!d.selectedCharAvatar) {
      d.chats = [];
      d.scanning = false;
      renderBindSnapshotChatList(shell, state, d);
      return;
    }
    const targetAvatar = d.selectedCharAvatar;
    const isCurrent = () => shell.getSubpage() === d && d.selectedCharAvatar === targetAvatar && d.chatListSeq === seq;
    d.scanning = true;
    renderSubpage();
    try {
      const list = await Host.listCharacterChats(targetAvatar);
      if (!isCurrent()) return;
      d.chats = list;
    } catch (err) {
      if (!isCurrent()) return;
      d.chats = [];
      shell.toast(`读取聊天档失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
    d.scanning = false;
    renderSubpage();
  }

  function openBindSnapshotSubpage(snap) {
    const d = {
      type: 'bindSnapshot',
      snapshot: snap,
      charQuery: '',
      charTag: '',
      selectedCharAvatar: state.charInfo?.avatar || '',
      chats: [],
      chatPreviews: {},
      expandedChatId: '',
      scanning: false,
    };
    shell.openSubpage(d);
    if (d.selectedCharAvatar) void loadBindSnapshotChats(d);
  }

  async function refreshAll(forceBookReload = false, { live = false, isCurrent = () => state.open } = {}) {
    const revision = ++refreshRevision;
    const canRender = () => revision === refreshRevision && isCurrent();
    state.store = loadStore();
    const prevCharId = state.wbLastCharId;
    state.charInfo = readCurrentCharInfo();
    if (state.charInfo.id !== prevCharId) {
      state.charSwitchApplySnap = false;
      state.charBatchMode = false;
      state.charBatchDraftTags.clear();
      state.charSelectedIds.clear();
      state.charBatchPopover = '';
      state.charVerConflict = null;
      shell.clearConfirm();
      state.wbLastCharId = state.charInfo.id;
      state.wbManualSelectedBook = '';
    }
    state.chatId = readCurrentChatId();
    state.personas = Host.listPersonas();
    const personaIds = new Set(state.personas.map(persona => persona.avatar_id));
    if (!personaIds.has(state.userMerge.keepId)) state.userMerge.keepId = '';
    state.userMerge.absorbIds = state.userMerge.absorbIds.filter(id => personaIds.has(id));
    state.currentPersona = Host.getCurrentPersona();
    state.characters = Host.listAllCharacters();
    if (state.selectedCharId && !state.characters.some(character => character.id === state.selectedCharId)) {
      state.selectedCharId = '';
    }
    if (state.selectedPersonaId && !state.personas.some(persona => persona.avatar_id === state.selectedPersonaId)) {
      state.selectedPersonaId = '';
    }
    state.worldbooks = Host.listWorldbooks();
    state.globalWorldbooks = Host.getGlobalWorldbooks();
    state.charWorldbooks = Host.getCharWorldbooks();
    state.chatWorldbook = Host.getChatWorldbook();
    {
      const org = getOrganizerSettings();
      const mode = getWorldbookDisplayMode();
      const charNameMap = buildCombinedCharNameMap(org);
      const mounted = Array.from(new Set([
        ...(state.globalWorldbooks || []),
        state.charWorldbooks?.primary,
        ...(state.charWorldbooks?.additional || []),
        state.chatWorldbook,
        state.currentPersona?.lorebook,
      ].filter(Boolean)));
      state.dashboardWorldbookNames = mounted.map(name => resolveWorldbookDisplayLabel(name, charNameMap, 'role', org).primary || name);
    }
    if (!state.wbManualSelectedBook && (!state.activeBook || !state.worldbooks.includes(state.activeBook))) { setActiveBook(resolveDefaultActiveWorldbook()); }
    else if (state.wbManualSelectedBook && (!state.activeBook || !state.worldbooks.includes(state.activeBook))) { state.wbManualSelectedBook = ''; setActiveBook(resolveDefaultActiveWorldbook()); }
    state.presets = Host.listPresets();
    syncPresetViewData();
    try {
      state.liveThemeName = String(getCurrentHostTheme?.() || '').trim();
      const curBg = await getCurrentHostBackground();
      state.liveBackgroundName = String(curBg?.name || (typeof curBg === 'string' ? curBg : '') || '').trim();
      const curApi = Host.getCurrentApiConfig?.() || {};
      state.liveApiSummary = String(curApi.vaultProfileName || curApi.profileName || curApi.model || '').trim();
      state.liveApiSource = String(curApi.source || '').trim();
      const thAvail = !!Host.isTavernHelperAvailable?.();
      state.tavernHelperAvailable = thAvail;
      if (thAvail) {
        const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
        const gList = Array.isArray(liveCat.global) ? liveCat.global : [];
        const lList = Array.isArray(liveCat.local) ? liveCat.local : [];
        const allScripts = [...gList, ...lList];
        const enabledScripts = allScripts.filter(x => x.enabled);
        state.liveHelperScriptStats = {
          on: enabledScripts.length,
          total: allScripts.length,
          globalOn: gList.filter(x => x.enabled).length,
          localOn: lList.filter(x => x.enabled).length,
          enabledNames: enabledScripts.slice(0, 3).map(x => String(x.name || x.id || '').trim()).filter(Boolean),
        };
      } else {
        state.liveHelperScriptStats = { on: 0, total: 0, globalOn: 0, localOn: 0, enabledNames: [] };
      }
    } catch {
      state.tavernHelperAvailable = false;
      state.liveHelperScriptStats = { on: 0, total: 0 };
    }

    // Sync active character greeting lore scheme index & drift hint
    try {
      const curCharId = state.charInfo?.id || '';
      const chatState = readCurrentChatGreetingState();
      state.greetingLoreSwipeId = chatState.swipeId;
      state.chatIdBound = !!(state.chatId && state.store?.bindings?.chats?.[state.chatId]);
      if (curCharId && state.charWorldbooks?.primary) {
        const chDetails = Host.getCharacterDetails?.(curCharId);
        const idx = buildGreetingLoreIndex({
          firstMes: chDetails?.firstMes || '',
          alternateGreetings: chDetails?.alternateGreetings || [],
          chatSwipes: chatState.swipes || [],
        });
        state.greetingLoreIndex = idx;
        if (idx.hasAnyScheme) {
          const cachedEntries = getCachedBookEntries(state.charWorldbooks.primary) || await ensureBookEntries(state.charWorldbooks.primary, false);
          if (!canRender()) return;
          const patch = computeGreetingLorePatch(idx, chatState.swipeId, cachedEntries);
          state.greetingLoreDrift = (patch && patch.diffCount > 0) ? patch : null;
        } else {
          state.greetingLoreDrift = null;
        }
      } else {
        state.greetingLoreIndex = null;
        state.greetingLoreDrift = null;
      }
    } catch (_) {
      state.greetingLoreIndex = null;
      state.greetingLoreDrift = null;
    }

    if (state.tab === 'worldbook' && state.activeBook) {
      const activeBook = state.activeBook;
      const entries = forceBookReload ? await Host.getWorldbookEntries(activeBook) : await ensureBookEntries(activeBook);
      if (!canRender()) return;
      if (forceBookReload) setCachedBookEntries(activeBook, entries);
    }
    if (state.tab === 'regex') {
      const scope = state.regexScope;
      const list = await Host.getRegexes(scope);
      if (canRender() && state.regexScope === scope) state.regexList = list;
    }
    if (state.tab === 'snapshots') {
      await updateDashboardRegexCount(canRender);
      scheduleLiveTokenStats(canRender);
    }
    if (!canRender()) return;

    applySkinNow();
    updateHandleConfig();
    if (!live) renderAll();
    else renderLiveStatus();
  }

  function renderLiveStatus() {
    const focused = shell.shadow.activeElement;
    const editingToolbarInput = !!(focused && shell.elToolbar.contains(focused) && focused.matches?.('input,textarea,select'));
    const editingBodyInput = !!(focused && shell.elBody.contains(focused) && focused.matches?.('input,textarea,select'));
    renderHeader(shell, state);
    // WHY: native notifications must not discard text or abort IME composition in an active input.
    if (editingToolbarInput) {
      if (!editingBodyInput) renderActiveBodyOnly();
      return;
    }
    if (!editingBodyInput) renderActiveTab();
    renderFooter(shell, state);
  }

  function renderActiveBodyOnly() {
    withPreservedScroll(shell.elBody, () => {
      if (state.tab === 'snapshots') renderSnapshotsBody(shell, state);
      else if (state.tab === 'worldbook') renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
      else if (state.tab === 'preset') renderPresetBody(shell, state);
      else if (state.tab === 'regex') renderRegexBody(shell, state);
    });
  }

  function renderActiveTab() {
    const isRouteSwitch = lastRenderedTabKey !== state.tab;
    lastRenderedTabKey = state.tab;
    withPreservedScroll(shell.elDrawer, () => {
      if (state.tab === 'snapshots') renderSnapshotsTab(shell, state);
      else if (state.tab === 'char') renderCharTab(shell, state);
      else if (state.tab === 'user') renderUserTab(shell, state);
      else if (state.tab === 'worldbook') renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      else if (state.tab === 'preset') renderPresetTab(shell, state);
      else if (state.tab === 'regex') renderRegexTab(shell, state);
    }, { reset: isRouteSwitch });
    if (state.tab === 'snapshots' && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(syncHomeGroupOverflow);
    }
  }

  function getSubpageScrollKey(d) {
    if (!d) return '';
    const entity = d.snapshotId || d.snapshot?.id || d.personaId || d.charKey || '';
    const sub = d.subTab || d.mode || '';
    return `${d.type}:${sub}:${entity}`;
  }

  function renderSubpage() {
    const d = shell.getSubpage();
    if (!d) {
      lastRenderedSubpageKey = '';
      return;
    }
    const nextKey = getSubpageScrollKey(d);
    const isSubpageSwitch = lastRenderedSubpageKey !== nextKey;
    lastRenderedSubpageKey = nextKey;
    popoverManager.closeAll();
    try {
      withPreservedScroll(shell.elSubpage, () => {
        shell.elSubpage.classList.remove('is-book-picker');
        shell.elSubFoot.hidden = false;
        if (d.type === 'charDiff') renderCharDiffSubpage(shell, state, d);
        else if (d.type === 'viewSnapshot') {
          if (!d.tokenStats || (d.tokenStatsStale && (d.subTab || 'overview') === 'overview')) {
            refreshSnapshotTokenStats(d);
          }
          if (isThemeMgrInstalled() && !d._tmLoaded) {
            d._tmLoaded = true;
            void loadThemeMgrData().then(data => {
              if (data && shell.getSubpage() === d && (d.subTab || 'overview') === 'overview') {
                renderViewSnapshotSubpage(shell, state, d);
              }
            });
          }
          renderViewSnapshotSubpage(shell, state, d);
        }
        else if (d.type === 'personaDiff') renderPersonaDiffSubpage(shell, state, d);
        else if (d.type === 'editPersona') renderPersonaEditorSubpage(shell, state, d);
        else if (d.type === 'createPersona') renderPersonaCreateSubpage(shell, state, d);
        else if (d.type === 'saveSnapshot') renderSaveSnapshotSubpage(shell, state, d);
        else if (d.type === 'editSnapshotMeta') renderEditSnapshotMetaSubpage(shell, state, d);
        else if (d.type === 'bindSnapshot') renderBindSnapshotSubpage(shell, state, d);
        else if (d.type === 'versionMigration') renderVersionMigration(shell, state, d);
        else if (d.type === 'missingAudit') renderMissingAuditSubpage(shell, state, d);
        else if (d.type === 'globalBooksConfirm') renderGlobalBooksConfirmSubpage(shell, d);
        else if (d.type === 'bindingsConfirm') renderBindingsConfirmSubpage(shell, d);
        else if (d.type === 'bookPicker') renderBookPickerSubpage(shell, state, d);
        else if (d.type === 'appearance') renderAppearanceSubpage(shell, state, d);
        else if (d.type === 'liveTheme') renderLiveThemeSubpage(shell, state, d);
        else if (d.type === 'liveScripts') renderLiveScriptsSubpage(shell, state, d);
        else if (d.type === 'liveApi') renderLiveApiSubpage(shell, state, d);
        else if (d.type === 'history') renderHistorySubpage(shell, state, d);
        else if (d.type === 'settings') renderSettingsSubpage(shell, state);
        else if (d.type === 'importBackupPreview') renderImportBackupPreviewSubpage(shell, state, d);
      }, { reset: isSubpageSwitch });
    } catch (err) {
      console.error('[Chrono] renderSubpage failed:', d?.type, err);
      const msg = formatActionError('页面渲染', err);
      shell.toast?.(msg, 'error');
      shell.elSubHead.innerHTML = `<button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button><div class="snap-sub-title">页面加载出错</div><button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>`;
      shell.elSubBody.innerHTML = `<div class="snap-card"><p class="snap-note">${escapeHtml(msg)}</p></div>`;
      shell.elSubFoot.innerHTML = `<button type="button" class="snap-btn" id="snap-sub-cancel-btn">返回</button>`;
    }
  }

  function renderAll() {
    renderHeader(shell, state);
    renderTabs(shell, state);
    renderActiveTab();
    renderFooter(shell, state);
    renderSubpage();
  }

  async function openDrawer(initialSubpage = null) {
    state.returnToQuickSwitcher = false;
    cancelLauncherTap();
    quickSwitcher?.close({ recordMode: false });
    recordLastPanelMode('full');
    const session = liveSync.open();
    state.open = true;
    shell.setOpen(true);
    await refreshAll(false, { isCurrent: () => liveSync.isOpenSession(session) });
    if (initialSubpage && liveSync.isOpenSession(session)) {
      shell.openSubpage(initialSubpage);
    }
  }

  function closeDrawer({ recordMode = true } = {}) {
    tabSwitchSeq++;
    if (recordMode) recordLastPanelMode('full');
    state.snapFrozenOrderIds = null;
    state.open = false;
    state.charSwitchApplySnap = false;
    state.userConfirmDeleteId = '';
    state.orphanRevision = (state.orphanRevision || 0) + 1;
    state.charBatchDraftTags.clear();
    state.userBatchDraftTags.clear();
    state.charCreatingTag = state.userCreatingTag = false;
    state.groupPopoverOpen = false;
    shell.clearConfirm();
    const page = shell.getSubpage();
    if (page?.type === 'versionMigration') {
      page.selectionRevision++;
      page.loadingDiff = false;
      revokeMigrationThumbs(page);
    }
    state.snapBatchMode = false;
    state.snapSelectedIds.clear();
    state.charBatchMode = false;
    state.charSelectedIds.clear();
    state.charBatchPopover = '';
    state.userBatchMode = false;
    state.userSelectedIds.clear();
    state.userBatchPopover = '';
    glassSelector.close();
    popoverManager.closeAll();
    shell.closeAllOverlays?.();
    snapSearchCtrl.cancelAll();
    listSearchCtrl?.cancelAll?.();
    subpageSearchCtrl.cancelAll();
    liveSync.close();
    refreshRevision++;
    // Only dismiss transient confirm subpages; preserve editing subpages and unsaved drafts.
    const top = shell.getSubpage?.();
    if (top?.type === 'globalBooksConfirm' || top?.type === 'bindingsConfirm') {
      const popped = shell.closeSubpage();
      if (typeof popped?.resolve === 'function') popped.resolve(null);
    }
    shell.elDrawer?.querySelector?.('.snap-char-greet-overlay')?.remove?.();
    shell.setOpen(false);
  }

  function locateWorldbookRow(uidKey) {
    const row = [...shell.elBody.querySelectorAll('[data-wb-wrap]')].find(el => el.dataset.wbWrap === uidKey);
    if (!row) return;
    const top = Math.max(0, shell.elBody.scrollTop + row.getBoundingClientRect().top - shell.elBody.getBoundingClientRect().top - Math.round(shell.elBody.clientHeight * 0.2));
    shell.elBody.scrollTo({ top, behavior: 'auto' });
    row.classList.add('is-highlighted');
    window.setTimeout(() => row.classList.remove('is-highlighted'), 1400);
  }

  function beginTabSwitch(tab) {
    popoverManager.closeAll();
    if (state.wbPickerOpen) setWorldbookPickerOpen(false);
    if (state.presetPickerOpen) setPresetPickerOpen(false);
    const seq = ++tabSwitchSeq;
    return () => seq === tabSwitchSeq && state.tab === tab && state.open;
  }

  // =========================
  // Header / Tabs / Footer Events
  // =========================

  shell.elHeader.addEventListener('click', async ev => {
    try {
    const t = ev.target;
    if (t.closest('[data-dashboard-back]')) {
      const seq = ++tabSwitchSeq;
      popoverManager.closeAll();
      snapSearchCtrl.cancelAll();
      listSearchCtrl?.cancelAll?.();
      if (state.tab === 'user' && state.userView && state.userView !== 'main') {
        state.userView = 'main';
        state.userCreatingTag = false;
        state.userInlineEditor = '';
        state.userConfirmDeleteId = '';
        renderAll();
        return;
      }
      const prev = navStack.popView();
      if (prev && prev.view && prev.view !== state.tab && prev.view !== 'home') {
        state.tab = prev.view;
        if (prev.params?.selectedCharId !== undefined) state.selectedCharId = prev.params.selectedCharId;
        renderAll();
        if (prev.scrollTop) {
          requestAnimationFrame(() => {
            if (seq === tabSwitchSeq && state.tab === prev.view && state.open) shell.elBody.scrollTop = prev.scrollTop;
          });
        }
        return;
      }
      state.charBatchMode = false;
      state.charSelectedIds.clear();
      state.charBatchPopover = '';
      state.userBatchMode = false;
      state.userSelectedIds.clear();
      state.userBatchPopover = '';
      state.userConfirmDeleteId = '';
      state.tab = 'snapshots';
      const isCurrent = () => seq === tabSwitchSeq && state.tab === 'snapshots' && state.open;
      await updateDashboardRegexCount(isCurrent);
      if (isCurrent()) renderAll();
      return;
    }
    if (t.closest('#snap-close-btn')) { closeDrawer(); return; }
    if (t.closest('#snap-open-history-btn')) {
      shell.openSubpage({ type: 'history' });
      renderSubpage();
      return;
    }
    if (t.closest('#snap-switch-to-mini-btn')) {
      const side = state.store.settings.handleSide === 'right' ? 'right' : 'left';
      const source = state.store.settings.launcherMode === 'ball' ? 'ball' : (state.store.settings.launcherMode === 'hidden' ? 'menu' : 'edge');
      closeDrawer({ recordMode: false });
      recordLastPanelMode('mini');
      void quickSwitcher?.open({ source, handleSide: side });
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
      return;
    }
    if (!t.closest('button, a, input, select, summary, .snap-head-actions')) {
      const target = (state.tab === 'snapshots' && shell.elContentScroll) ? shell.elContentScroll : shell.elBody;
      if (target && typeof target.scrollTo === 'function') {
        target.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (target) {
        target.scrollTop = 0;
      }
    }
    } catch (err) {
      shell.toast?.(formatActionError('执行顶栏操作', err), 'error');
    }
  }, { signal: ac.signal });

  shell.elTabs.addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-tab]');
    if (!btn) return;
    const nextTab = btn.dataset.tab;
    if (!nextTab || state.tab === nextTab) return;
    popoverManager.closeAll();
    snapSearchCtrl.cancelAll();
    listSearchCtrl?.cancelAll?.();
    state.charBatchMode = false;
    state.charSelectedIds.clear();
    state.charBatchPopover = '';
    state.userBatchMode = false;
    state.userSelectedIds.clear();
    state.userBatchPopover = '';
    state.userConfirmDeleteId = '';
    state.tab = nextTab;
    if (nextTab === 'char' && !state.charAutoExpandedOnce) {
      state.charAutoExpandedOnce = true;
      state.selectedCharId = (state.charInfo?.id && state.chatId) ? state.charInfo.id : '';
    }
    if (nextTab === 'user' && !state.userAutoExpandedOnce) {
      state.userAutoExpandedOnce = true;
      state.selectedPersonaId = state.currentPersona?.avatar_id || '';
    }
    const seq = ++tabSwitchSeq;
    shell.clearConfirm();
    renderTabs(shell, state);
    try {
      if (nextTab === 'worldbook') {
        if (!state.wbManualSelectedBook) setActiveBook(resolveDefaultActiveWorldbook());
        if (state.activeBook) await ensureBookEntries(state.activeBook, false);
      }
      if (nextTab === 'regex') {
        const [gList, cList, pList] = await Promise.all([
          Host.getRegexes('global'),
          Host.getRegexes('character'),
          Host.getRegexes('preset'),
        ]);
        if (seq !== tabSwitchSeq || state.tab !== nextTab) return;
        const byScope = { global: gList || [], character: cList || [], preset: pList || [] };
        state.regexScopeCounts = { global: byScope.global.length, character: byScope.character.length, preset: byScope.preset.length };
        if (!state.regexScopeManual) {
          state.regexScope = pickDefaultNonEmptyScope(state.regexScopeCounts);
        }
        state.regexList = byScope[state.regexScope] || [];
      }
      if (seq !== tabSwitchSeq || state.tab !== nextTab) return;
      if (nextTab === 'preset') syncPresetViewData();
      renderActiveTab();
      renderFooter(shell, state);
    } catch (err) {
      console.error('[Chrono]', err);
      if (seq === tabSwitchSeq && state.tab === nextTab) {
        renderActiveTab();
        renderFooter(shell, state);
        shell.toast(`切换页签加载失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    }
  }, { signal: ac.signal });

  bindVersionMigrationEvents(shell, state, {
    renderHome: () => renderSnapshotsTab(shell, state),
    glassSelector,
    openSnapshotDetail: snapId => {
      const snap = state.store.snapshots.find(s => s.id === snapId);
      if (snap) {
        void openViewSnapshotSubpage(snap).catch(err => {
          console.error('[Chrono]', err);
          shell.toast?.(`打开方案详情失败：${formatUserError(err, '请稍后重试')}`, 'error');
        });
      }
    },
    openSchemePreset: snapId => {
      const snap = state.store.snapshots.find(s => s.id === snapId);
      if (!snap) return;
      shell.openSubpage({
        type: 'viewSnapshot',
        snapshot: snap,
        draft: structuredClone(snap),
        dirty: false,
        subTab: 'preset',
        foldMap: {},
        expandedPresetIds: new Set(),
      });
    },
    signal: ac.signal,
  });

  shell.elFooter.addEventListener('click', ev => {
    if (ev.target.closest('#snap-save-new-btn')) {
      openSaveSnapshotSubpage();
    }
  }, { signal: ac.signal });

  function openLiveModuleSubpage(mod) {
    if (mod === 'theme') {
      const d = { type: 'liveTheme', mode: 'live', subSeg: 'theme', query: '', bgPage: 1, backgrounds: null };
      shell.openSubpage(d);
      renderSubpage();
      Promise.resolve(listAvailableBackgrounds?.()).then(bgs => {
        d.backgrounds = Array.isArray(bgs) ? bgs : [];
        if (shell.getSubpage() === d && d.subSeg === 'background') renderSubpage();
      }).catch(() => { d.backgrounds = []; });
    } else if (mod === 'scripts') {
      if (!Host.isTavernHelperAvailable?.()) return;
      shell.openSubpage({ type: 'liveScripts', mode: 'live', scriptScope: 'global', scriptScopeManual: false, foldMap: {} });
      renderSubpage();
    } else if (mod === 'api') {
      shell.openSubpage({ type: 'liveApi', mode: 'live', revealApiUrl: false });
      renderSubpage();
    }
  }

  bindDrawerToolbarEvents(shell, state, {
    beginTabSwitch,
    clearPresetDirty,
    editActivePreset,
    ensureBookEntries,
    getCachedBookEntries,
    glassSelector,
    isActivePresetView,
    listSearchCtrl,
    locateWorldbookRow,
    openLiveModuleSubpage,
    openSaveSnapshotSubpage,
    patchLiveTokenBarInPlace,
    persistActivePreset,
    popoverManager,
    refreshAll,
    renderAll,
    resolveDefaultActiveWorldbook,
    scheduleLiveTokenStats,
    setCachedBookEntries,
    setActiveBook,
    setHomeGroupPopoverOpen,
    setWorldbookPickerOpen,
    setPresetPickerOpen,
    signal: ac.signal,
    snapSearchCtrl,
    syncHomeStickyStuck,
    syncPresetViewData,
  });

  bindDrawerBodyEvents(shell, state, {
    editActivePreset,
    ensureBookEntries,
    getCachedBookEntries,
    isActivePresetView,
    locateWorldbookRow,
    openBindSnapshotSubpage,
    openSaveSnapshotSubpage,
    openViewSnapshotSubpage,
    overwriteSnapshotById,
    refreshAll,
    requestApplySnapshot,
    setActiveBook,
    signal: ac.signal,
    syncNativePersonaBar,
  });

  const requestSubpageBack = createSubpageBackHandler(shell, {
    render: renderSubpage,
    isPersonaEditorDirty,
    getPersonaEditorChangedFields,
  });
  const handleSnapshotDetailClick = createSnapshotDetailClickHandler(shell, state, {
    glassSelector,
    loadSnapshotBookDetails,
    openBindSnapshotSubpage,
    openSaveSnapshotSubpage,
    openTempAvatarModal,
    patchSnapshotTokenCardInPlace,
    renderSubpage,
    requestApplySnapshot,
    signal: ac.signal,
  });
  bindDrawerSubpageEvents(shell, state, {
    applySkinNow,
    closeDrawer,
    ensureBookEntries,
    getCachedBookEntries,
    getLiveCategoryBooks,
    glassSelector,
    handleSnapshotDetailClick,
    loadBindSnapshotChats,
    openSaveAvatarModal,
    quickSwitcher,
    refreshAll,
    renderAll,
    renderSubpage,
    requestSubpageBack,
    setActiveBook,
    signal: ac.signal,
    syncNativePersonaBar,
    syncSaveBindModeUi,
    updateHandleConfig,
  });

  // =========================
  // Global Keyboard Shortcuts (Alt+S, Escape)
  // =========================

  document.addEventListener('keydown', ev => {
    if (ev.altKey && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || '').toLowerCase() === 's') {
      ev.preventDefault();
      if (state.open) closeDrawer();
      else if (quickSwitcher?.isOpen()) quickSwitcher.close();
      else void openDrawer();
      return;
    }
  }, { signal: ac.signal });

  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || ev.isComposing || ev.repeat) return;
    if (shell.closeTopOverlay?.()) {
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }
  }, { capture: true, signal: ac.signal });

  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || ev.isComposing || ev.repeat || !state.open) return;
    if (popoverManager.hasOpenPopover()) {
      popoverManager.closeAll();
    } else if (shell.hasSubpage()) {
      requestSubpageBack();
    } else {
      closeDrawer();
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
  const themeObserver = new MutationObserver(scheduleThemeRefresh);
  const themeAttributes = { attributes: true, attributeFilter: ['class', 'style'] };
  themeObserver.observe(document.documentElement, themeAttributes);
  themeObserver.observe(document.body, themeAttributes);
  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener('change', scheduleThemeRefresh, { signal: ac.signal });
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
      try {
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
        const result = await applySnapshotLive(snap, state.store, '已自动应用绑定方案');
        if (!result.ok) return;
        lastAutoKey = key;
        if (state.open) await refreshAll(true);
      } catch (err) {
        console.error('[Chrono]', err);
        shell.toast(`自动应用失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    }, 350);
  }

  const onChatChanged = () => {
    void syncStandaloneTempAvatars();
    avatarOverlay.syncForHostContext();
    scheduleAutoApply();
  };
  eventSource.on(event_types.CHAT_CHANGED, onChatChanged);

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
    if (names.includes(state.activeBook)) setActiveBook('');
    if (res.affectedSnapshots > 0) {
      shell.toast(`世界书删除已同步至 ${res.affectedSnapshots} 份方案`, 'warning');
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
    item.innerHTML = `<div class="fa-solid fa-hourglass-half fa-fw extensionsMenuExtensionButton"></div><span>时匣 · Curio</span>`;
    const toggle = ev => {
      ev.preventDefault();
      const rect = item.getBoundingClientRect ? item.getBoundingClientRect() : null;
      handleLauncherTrigger({
        source: 'menu',
        anchorRect: rect,
        handleSide: state.store.settings.handleSide === 'right' ? 'right' : 'left',
      });
    };
    item.addEventListener('click', toggle, { signal: ac.signal });
    item.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' || ev.key === ' ') toggle(ev);
    }, { signal: ac.signal });
    menu.appendChild(item);
  }

  function syncNativePersonaBar() {
    nativeTavernUi.sync();
  }

  // Mount Shadow DOM host & load IndexedDB background asynchronously
  document.body.appendChild(shell.host);
  applySkinNow();
  updateHandleConfig();
  mountWandMenu();
  syncNativePersonaBar();
  void loadCustomBrandIconFromIdb().then(url => {
    if (ac.signal.aborted || !url) return;
    syncBrandIconNow(lastResolvedAccentHex);
    if (state.open && shell.getSubpage()?.type === 'appearance') renderSubpage();
  });
  setPersistErrorHandler(err => {
    const isQuota = /QuotaExceededError|quota/i.test(String(err?.name || err?.message || ''));
    const msg = isQuota
      ? '本地存储空间已满，方案未能写入！请立即前往「设置 → 导出全部方案」备份数据。'
      : '本地数据库写入失败，改动可能未保存！请尽快前往「设置 → 导出全部方案」备份数据。';
    console.error('[Chrono] IDB persist failed:', err);
    shell.toast?.(msg, 'error', 6500);
  });
  void hydrateStoreFromIdb().then(hydrated => {
    if (ac.signal.aborted || !hydrated) return;
    state.store = hydrated;
    applySkinNow();
    updateHandleConfig();
    syncNativePersonaBar();
    if (state.open) renderAll();
  });

  function onAppReady() {
    mountWandMenu();
    syncNativePersonaBar();
    applySkinNow();
  }
  eventSource.on(event_types.APP_READY, onAppReady);
  if (event_types.GENERATE_AFTER_DATA) eventSource.on(event_types.GENERATE_AFTER_DATA, onGenerateAfterData);
  if (event_types.MESSAGE_RECEIVED) eventSource.on(event_types.MESSAGE_RECEIVED, onMessageReceived);

  activeCleanup = () => {
    ac.abort();
    themeObserver.disconnect();
    cancelLauncherTap();
    liveSync.close();
    state.snapFrozenOrderIds = null;
    state.open = false;
    if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = null; }
    if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = null; }
    disposeTokenStats();
    document.getElementById(MENU_ENTRY_ID)?.remove();
    nativeTavernUi.teardown();
    avatarOverlay.clearOverride('all');
    shell.destroy();
    try {
      eventSource.removeListener?.(event_types.CHAT_CHANGED, onChatChanged);
      eventSource.removeListener?.(event_types.APP_READY, onAppReady);
      if (event_types.GENERATE_AFTER_DATA) eventSource.removeListener?.(event_types.GENERATE_AFTER_DATA, onGenerateAfterData);
      if (event_types.MESSAGE_RECEIVED) eventSource.removeListener?.(event_types.MESSAGE_RECEIVED, onMessageReceived);
      eventSource.off?.(event_types.CHAT_CHANGED, onChatChanged);
      eventSource.off?.(event_types.APP_READY, onAppReady);
      if (event_types.GENERATE_AFTER_DATA) eventSource.off?.(event_types.GENERATE_AFTER_DATA, onGenerateAfterData);
      if (event_types.MESSAGE_RECEIVED) eventSource.off?.(event_types.MESSAGE_RECEIVED, onMessageReceived);
    } catch (_) {}
    state.bookEntriesCache.clear();
  };
  window.addEventListener('pagehide', ev => {
    if (ev?.persisted) return;
    activeCleanup?.();
  }, { signal: ac.signal });
}

if (typeof window !== 'undefined' && typeof window.jQuery === 'function') {
  window.jQuery(() => {
    initExtension();
  });
} else if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initExtension);
  else initExtension();
}
