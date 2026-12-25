// 快照管家 v1.0.0 — SillyTavern / TauriTavern Native Extension Entry Orchestrator
// Modular architecture: core.js | api.js | skin.js | drawer.js | tabs.js | subpages.js | index.js

import {
  applyBatchTagsToMeta,
  applyPersonaMergeToVersions,
  assignCharacterBinding,
  assignChatBinding,
  buildCleanCopyText,
  buildPersonaMergePlan,
  buildSnapshotPresetInspectModel,
  buildReleaseVersionToNativePayload,
  clampHandleY,
  computeMergeHitsForKeeper,
  computeSuggestedBindMode,
  detectProliferatedPersonas,
  duplicateSnapshot,
  escapeHtml,
  findCharacterByAvatarOrId,
  formatUserError,
  exportStoreJson,
  getBoundTargetsForSnapshot,
  inspectSnapshotHealth,
  inspectTagHygiene,
  markStoreOnWorldbookDeleted,
  migrateStoreOnWorldbookRename,
  nameWithSnapshotRoute,
  inspectImportJson,
  mergeStores,
  sanitizeStore,
  pickBestMergeKeeper,
  resolveBindingForContext,
  resolveMergeGroupForKeeper,
  resolveWorldbookScopes,
  resolveSnapshotTargetCharId,
  restorePersonaMergeVersions,
  sanitizeTagList,
  splitSnapshotRoute,
  suggestSnapshotNames,
  toggleDraftDimensionOff,
  uid,
} from './core.js';

import { createCardTabState, bindCardTabEvents, movePersonaToTrash, restorePersonaFromTrash } from './card-actions.js';
import { bindListTabEvents } from './list-tab-actions.js';
import { bindVersionMigrationEvents, renderVersionMigration, revokeMigrationThumbs } from './version-migration-view.js';
import { planPresetUpgrade } from './version-migration.js';
import { createLiveHostSync } from './live-host-sync.js';
import { bindPersonaDiffSubpageEvents, renderPersonaDiffSubpage } from './persona-diff-subpage.js';
import { bindPersonaEditorEvents, renderPersonaEditorSubpage } from './persona-editor-subpage.js';
import { bindPersonaCreateEvents, renderPersonaCreateSubpage } from './persona-create-subpage.js';
import { bindImeSearchRoot, isEventComposing } from './ime-search.js';
import { createPopoverManager } from './popover-manager.js';
import { createNavStack } from './nav-stack.js';
import { createGlassSelector } from './glass-selector.js';
import { buildCharacterSelectorItems, buildPersonaSelectorItems, buildPresetSelectorItems, buildWorldbookSelectorItems } from './selector-model.js';
import { openAvatarCropper } from './avatar-cropper.js';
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
  captureLiveSnapshot,
  captureSingleDimension,
  captureWorldbookEntriesForDraft,
  emitWindowEvent,
  eventSource,
  event_types,
  getCurrentHostTheme,
  getDefaultSnapshotBooks,
  getEffectiveThemeAdapter,
  getOrganizerSettings,
  hydrateStoreFromIdb,
  isNativeCharBarEnabled,
  isNativePersonaBarEnabled,
  isNativeUserTagBarEnabled,
  listAvailableBackgrounds,
  listInstalledThemes,
  listSanitizedApiVaultProfiles,
  loadStore,
  persistStore,
  readCurrentCharInfo,
  readCurrentChatGreetingState,
  readCurrentChatId,
  restoreLastHistoryEntryLive,
  startSnapshotGreetingChat,
  setApplyConfirmHooks,
  setAvatarOverlayHook,
  setToastHandler,
  getIsApplyingSnapshot,
} from './api.js';
import { getWorldbookDisplayMode, resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { normalizeLauncherMode } from './floating-panel.js';
import { preserveScrollPosition, withPreservedScroll } from './scroll-preserve.js';
import { bindPaginationEvents } from './pagination.js';
import {
  buildActualPromptBreakdown,
  collectCharacterTokensText,
  collectPresetTokensText,
  collectWorldbookTokensSplit,
  computeTokenBreakdown,
  computeTokenBreakdownAsync,
  createCachedTokenCounter,
} from './token-stats.js';
import { renderTokenCardContent, renderTokenMicroBar } from './dashboard.js';

import {
  AMBIENT_SWATCHES,
  applyTexturePreset,
  applySkinToShadow,
  loadMediaBlob,
  resetSkinToDefaults,
  sanitizeSkinSettings,
  saveMediaBlob,
} from './skin.js';

import {
  ICONS,
  MENU_ENTRY_ID,
  NATIVE_PERSONA_BAR_ID,
  createDrawerShell,
} from './drawer.js';

import {
  buildHomeGroupPopoverHtml,
  buildPresetInlinePanelHtml,
  buildRegexInlinePanelHtml,
  buildWorldbookInlinePanelHtml,
  isPresetPromptDirty,
  isWorldbookEntryDirty,
  makePresetPromptSnapshot,
  makeWorldbookEntrySnapshot,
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
  visiblePresetGroupNodes,
  presetNodeCollapsed,
  presetFoldKey,
  viewingPresetName,
} from './tabs.js';

import { dismissTagPopoversInPlace, renderCharTab, renderUserTab } from './card-tabs.js';
import { recordRecentWorldbook, renderWorldbookPickerList } from './worldbook-picker.js';
import { getRegexGroupDefinition } from './regex-groups.js';
import { isRegexScriptInGroup } from './regex-group-model.js';
import { listAvailableReasoningTemplates } from './reasoning-format.js';
import { buildGreetingLoreIndex, computeGreetingLorePatch } from './greeting-lore-scheme.js';
import { openBackgroundPickerModal, pickDefaultNonEmptyScope } from './background-picker.js';
import { openThemePickerModal } from './theme-picker.js';
import { isThemeMgrInstalled, loadThemeMgrData } from './theme-mgr-bridge.js';
import { openPresetSchemesModal, openSavePresetAsModal, openWorldbookSchemesModal } from './local-entry-schemes-modal.js';
import { createQuickSwitcherController } from './quick-switcher.js';
import {
  BRAND_ICONS,
  applyBrandIconToUi,
  hasCustomBrandIcon,
  loadCustomBrandIconFromIdb,
  normalizeBrandIconId,
  removeCustomBrandIcon,
  saveCustomBrandIconFile,
} from './brand-icon.js';
import { OPEN_MODE_LABELS, normalizeDefaultOpenMode, resolveLauncherTargetMode } from './quick-switcher-model.js';

import {
  buildSnapshotTokenParts,
  buildViewSnapshotPresetInlinePanelHtml,
  buildViewSnapshotWbInlinePanelHtml,
  renderAppearanceSubpage,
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
  renderSaveSnapshotSceneTags,
  renderSaveSnapshotSubpage,
  renderSettingsSubpage,
  renderViewSnapshotPresetList,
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
  document.getElementById(NATIVE_PERSONA_BAR_ID)?.remove();

  const ac = new AbortController();
  const state = {
    open: false,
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

  const tokenCounter = createCachedTokenCounter(text => Host.countTokens(text));
  let tokenTimer = null;
  let liveTokenSeq = 0;
  let snapTokenSeq = 0;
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
    );
  }

  function applySkinNow() {
    if (!shell) return;
    const resolved = applySkinToShadow(shell.root, shell.customStyle, state.store.settings.skin);
    if (resolved?.accentColor) {
      lastResolvedAccentHex = resolved.accentColor;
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
    });
    syncBrandIconNow(lastResolvedAccentHex);
  }

  let lastEarTapAt = 0;
  let earTapTimer = null;
  let quickSwitcher = null;

  function recordLastPanelMode(mode) {
    if (mode !== 'full' && mode !== 'mini') return;
    if (state.store.settings.lastPanelMode === mode) return;
    state.store.settings.lastPanelMode = mode;
    persistStore(state.store);
  }

  function handleLauncherTrigger({ source = 'edge', anchorRect = null, handleSide, doubleTap = false } = {}) {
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
    if (targetMode === 'full') {
      void openDrawer();
    } else {
      void quickSwitcher?.open({ source, anchorRect, handleSide });
    }
  }

  shell = createDrawerShell({
    signal: ac.signal,
    onSubpageClose: popped => {
      if (popped?.type === 'versionMigration') revokeMigrationThumbs(popped);
      if (popped?.previewAvatarUrl) {
        try { URL.revokeObjectURL(popped.previewAvatarUrl); } catch (_) {}
        popped.previewAvatarUrl = '';
      }
    },
    onToggleOpen: (nextOpen, meta = {}) => {
      if (!nextOpen) {
        closeDrawer();
        return;
      }
      const source = meta.source || (state.store.settings.launcherMode === 'ball' ? 'ball' : 'edge');
      const anchorRect = meta.anchorRect || null;
      const handleSide = meta.handleSide || state.store.settings.handleSide || 'left';
      const now = Date.now();
      if (now - lastEarTapAt < 280) {
        lastEarTapAt = 0;
        if (earTapTimer) { window.clearTimeout(earTapTimer); earTapTimer = null; }
        handleLauncherTrigger({ source, anchorRect, handleSide, doubleTap: true });
        return;
      }
      lastEarTapAt = now;
      const resolvedMode = resolveLauncherTargetMode({
        source,
        defaultOpenMode: state.store.settings.defaultOpenMode,
        lastPanelMode: state.store.settings.lastPanelMode,
      });
      if (resolvedMode === 'full') {
        handleLauncherTrigger({ source, anchorRect, handleSide, doubleTap: false });
        return;
      }
      if (earTapTimer) window.clearTimeout(earTapTimer);
      earTapTimer = window.setTimeout(() => {
        earTapTimer = null;
        handleLauncherTrigger({ source, anchorRect, handleSide, doubleTap: false });
      }, 240);
    },
    onHandleMoved: ({ handleSide, handleY }) => {
      state.store.settings.handleSide = handleSide;
      state.store.settings.handleY = handleY;
      persistStore(state.store);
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

  const glassSelector = createGlassSelector(shell, { signal: ac.signal });
  const navStack = createNavStack();

  quickSwitcher = createQuickSwitcherController(shell, state, {
    signal: ac.signal,
    refreshContext: async () => {
      try { await refreshAll(false, { isCurrent: () => true }); } catch (_) {}
    },
    onOpenFull: async () => {
      await openDrawer();
    },
    onOpenSave: async () => {
      await openDrawer();
      openSaveSnapshotSubpage();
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
    onUndo: async () => {
      const res = await restoreLastHistoryEntryLive(state.store);
      if (res?.ok && state.open) await refreshAll(true);
      return res;
    },
    onApplySnapshot: async (snapId, name) => {
      const snap = state.store.snapshots.find(s => s.id === snapId);
      if (!snap) {
        shell.toast('未找到该方案，请刷新后重试', 'warning');
        return;
      }
      snap.lastUsedAt = Date.now();
      persistStore(state.store);
      await applySnapshotLive(snap, state.store, `已切换至：${snap.name || name}`, {
        interactive: false,
        historyLabel: `切换至「${snap.name || name}」前`,
      });
      if (state.open) await refreshAll(true);
    },
    onApplyTimeline: async (tlId, baseId, name) => {
      const charId = state.charInfo?.id || '';
      const tl = (state.store.timelines?.[charId] || []).find(t => t.id === tlId);
      const baseSnap = state.store.snapshots.find(s => s.id === (tl?.baseSchemeId || baseId));
      if (!baseSnap || !tl) return;
      const merged = structuredClone(baseSnap);
      if (tl.overrides?.presetEntries && merged.preset?.prompts) {
        merged.preset.prompts = { ...merged.preset.prompts, ...tl.overrides.presetEntries };
      }
      if (tl.overrides?.worldbookEntries && merged.worldbooks?.entries) {
        for (const [bk, map] of Object.entries(tl.overrides.worldbookEntries)) {
          merged.worldbooks.entries[bk] = { ...(merged.worldbooks.entries[bk] || {}), ...map };
        }
      }
      await applySnapshotLive(merged, state.store, `已切换至：${tl.name || name}`, {
        interactive: false,
        historyLabel: `切换时间线「${tl.name || name}」前`,
      });
      if (state.open) await refreshAll(true);
    },
    onApplyGreetingLore: async (swipeIdx, name) => {
      const primaryBook = state.charWorldbooks?.primary || '';
      if (!primaryBook || !state.greetingLoreIndex?.hasAnyScheme) return;
      const entries = await ensureBookEntries(primaryBook, true);
      const patch = computeGreetingLorePatch(state.greetingLoreIndex, swipeIdx, entries);
      if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return; }
      if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」一致`, 'info'); return; }
      await applyGreetingLoreSchemeLive(primaryBook, patch, state.store);
      state.greetingLoreDrift = null;
      await ensureBookEntries(primaryBook, true);
      shell.toast(`已切换至：${patch.target.label || name}`, 'success');
    },
    onApplyWbCombo: async (comboId, name) => {
      const cb = (state.store.worldbookCombos || []).find(x => x.id === comboId);
      if (!cb) return;
      const res = await applyWorldbookComboLive(cb, state.store);
      state.globalWorldbooks = Host.getGlobalWorldbooks();
      state.charWorldbooks = Host.getCharWorldbooks();
      if (state.activeBook) await ensureBookEntries(state.activeBook, true);
      if (state.open && state.tab === 'worldbook') {
        renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      }
      const skipText = res.skippedBooks?.length ? `（跳过缺失 ${res.skippedBooks.length} 本）` : '';
      shell.toast(`已切换至：${cb.name || name}${skipText}`, 'success');
    },
    onApplyWbScheme: async (bookName, schemeId, name) => {
      const sc = (state.store.worldbookSchemes?.[bookName] || []).find(x => x.id === schemeId);
      if (!sc) return;
      await applyWorldbookLocalSchemeLive(bookName, sc, state.store);
      await ensureBookEntries(bookName, true);
      shell.toast(`已切换至：${sc.name || name}`, 'success');
    },
    onApplyPrScheme: async (presetName, schemeId, name) => {
      const sc = (state.store.presetSchemes?.[presetName] || []).find(x => x.id === schemeId);
      if (!sc) return;
      const res = await applyPresetLocalSchemeLive(presetName, sc, state.store);
      if (res?.changed > 0) state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + res.changed;
      syncPresetViewData();
      shell.toast(`已切换至：${sc.name || name}`, 'success');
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

  async function syncStandaloneTempAvatars() {
    const charId = readCurrentCharInfo().id || '';
    const userId = Host.getCurrentPersona()?.avatar_id || '';
    const temp = state.store.settings?.tempAvatars || { char: {}, user: {} };
    const charSlot = charId ? temp.char?.[charId] : null;
    const userSlot = userId ? temp.user?.[userId] : null;
    await avatarOverlay.setSlotOverride('char', charSlot?.blobKey || '', charId);
    await avatarOverlay.setSlotOverride('user', userSlot?.blobKey || '', userId);
  }

  let tempAvatarOverlayEl = null;
  function openTempAvatarModal(opts = {}) {
    if (tempAvatarOverlayEl) {
      tempAvatarOverlayEl.remove();
      tempAvatarOverlayEl = null;
    }
    const mode = opts.mode === 'scheme' ? 'scheme' : 'standalone';
    const overlay = document.createElement('div');
    overlay.className = 'snap-selector-overlay snap-temp-avatar-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    tempAvatarOverlayEl = overlay;
    shell.elDrawer.appendChild(overlay);
    shell.elDrawer.classList.add('has-selector');

    const previewUrls = [];
    const closeModal = () => {
      previewUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (_) {} });
      previewUrls.length = 0;
      overlay.remove();
      if (tempAvatarOverlayEl === overlay) tempAvatarOverlayEl = null;
      shell.elDrawer.classList.remove('has-selector');
    };

    const resolveBlobPreview = async (blobKey, imgEl) => {
      if (!blobKey || !imgEl) return;
      const blob = await loadMediaBlob(blobKey).catch(() => null);
      if (!blob || !overlay.isConnected) return;
      const url = URL.createObjectURL(blob);
      previewUrls.push(url);
      imgEl.src = url;
      imgEl.style.display = 'block';
    };

    const renderModal = () => {
      if (mode === 'standalone') {
        const slot = opts.slot === 'user' ? 'user' : 'char';
        const targetId = String(opts.targetId || '');
        const label = slot === 'char' ? '角色临时头像' : '用户临时头像';
        const saved = state.store.settings?.tempAvatars?.[slot]?.[targetId] || null;
        const nativeSrc = String(opts.nativeSrc || '');
        overlay.innerHTML = `
          <div class="snap-temp-avatar-sheet">
            <div class="snap-selector-head">
              <button type="button" class="snap-icon-btn" id="snap-ta-close" aria-label="关闭">${ICONS.back}</button>
              <div class="snap-sub-title">${escapeHtml(label)}</div>
            </div>
            <div class="snap-temp-avatar-body">
              <div class="snap-temp-avatar-slot">
                <div class="snap-temp-avatar-preview ${slot === 'user' ? 'is-square' : ''}">
                  ${nativeSrc ? `<img id="snap-ta-img-single" src="${escapeHtml(nativeSrc)}" alt="" />` : '<img id="snap-ta-img-single" alt="" style="display:none;" />'}
                </div>
                <div class="snap-temp-avatar-copy">
                  <div class="snap-item-name">${escapeHtml(opts.targetName || label)}</div>
                  <div class="snap-note">${saved ? `当前使用临时头像：${escapeHtml(saved.name || '已设置')}` : '当前使用酒馆原图'}</div>
                  <div class="snap-temp-avatar-actions">
                    <input type="file" id="snap-ta-file-single" accept="image/*" hidden />
                    <button type="button" class="snap-btn compact primary" id="snap-ta-upload-single">上传并裁剪</button>
                    <button type="button" class="snap-btn compact" id="snap-ta-reset-single" ${saved ? '' : 'disabled'}>还原酒馆原图</button>
                  </div>
                </div>
              </div>
              <div class="snap-note">仅在显示层临时替换，绝不会覆盖酒馆原始 PNG 卡面或人设文件。</div>
            </div>
          </div>
        `;
        if (saved?.blobKey) void resolveBlobPreview(saved.blobKey, overlay.querySelector('#snap-ta-img-single'));
        return;
      }

      const d = opts.draftSubpage;
      const draft = d?.draft || {};
      const curCharId = readCurrentCharInfo().id || '';
      const curUserId = Host.getCurrentPersona()?.avatar_id || '';
      const tempChar = curCharId ? state.store.settings?.tempAvatars?.char?.[curCharId] : null;
      const tempUser = curUserId ? state.store.settings?.tempAvatars?.user?.[curUserId] : null;
      const charAvatar = draft.avatars?.char || null;
      const userAvatar = draft.avatars?.user || null;
      const renderSlot = (slot, title, curSlot, tempSaved) => `
        <div class="snap-temp-avatar-slot">
          <div class="snap-temp-avatar-preview ${slot === 'user' ? 'is-square' : ''}">
            ${ICONS.user}
            <img id="snap-ta-img-${slot}" alt="" style="display:none;" />
          </div>
          <div class="snap-temp-avatar-copy">
            <div class="snap-item-name">${title}</div>
            <div class="snap-note">${curSlot ? escapeHtml(curSlot.name || '已配置') : '未设置'}</div>
            <div class="snap-temp-avatar-actions">
              <input type="file" id="snap-ta-file-${slot}" accept="image/*" hidden />
              <button type="button" class="snap-btn compact primary" data-ta-upload="${slot}">${curSlot ? '更换' : '上传并裁剪'}</button>
              ${tempSaved ? `<button type="button" class="snap-btn compact soft" data-ta-use-temp="${slot}">选用当前临时头像</button>` : ''}
              ${curSlot ? `<button type="button" class="snap-btn compact" data-ta-clear="${slot}">清除</button>` : ''}
            </div>
          </div>
        </div>
      `;
      overlay.innerHTML = `
        <div class="snap-temp-avatar-sheet">
          <div class="snap-selector-head">
            <button type="button" class="snap-icon-btn" id="snap-ta-close" aria-label="关闭">${ICONS.back}</button>
            <div class="snap-sub-title">配置方案专属头像</div>
          </div>
          <div class="snap-temp-avatar-body">
            ${renderSlot('char', '角色专属头像', charAvatar, tempChar)}
            ${renderSlot('user', '用户专属头像', userAvatar, tempUser)}
            <div class="snap-note">应用此方案时临时切换显示头像，切回其他方案自动恢复原图；修改后请点击方案详情底部「保存修改」。</div>
          </div>
        </div>
      `;
      if (charAvatar?.blobKey) void resolveBlobPreview(charAvatar.blobKey, overlay.querySelector('#snap-ta-img-char'));
      if (userAvatar?.blobKey) void resolveBlobPreview(userAvatar.blobKey, overlay.querySelector('#snap-ta-img-user'));
    };

    const handleUpload = async (slot, file) => {
      if (!file) return;
      try {
        const blob = await openAvatarCropper(shell, file, {
          aspect: slot === 'char' ? '2:3' : '1:1',
          allowAspectSwitch: true,
          title: slot === 'char' ? '裁剪角色临时头像' : '裁剪用户临时头像',
          signal: ac.signal,
        });
        if (!blob) return;
        const wid = uid('aw');
        const blobKey = `temp_avatar:${wid}`;
        await saveMediaBlob(blobKey, blob);
        const name = String(file.name || (slot === 'char' ? '角色头像' : '用户头像')).replace(/\.[^/.]+$/, '').slice(0, 40);
        if (mode === 'standalone') {
          const targetId = String(opts.targetId || '');
          if (!state.store.settings.tempAvatars) state.store.settings.tempAvatars = { char: {}, user: {} };
          state.store.settings.tempAvatars[slot][targetId] = { blobKey, name };
          persistStore(state.store);
          const activeId = slot === 'char' ? (readCurrentCharInfo().id || '') : (Host.getCurrentPersona()?.avatar_id || '');
          if (activeId && activeId === targetId) {
            await avatarOverlay.setSlotOverride(slot, blobKey, targetId);
          }
          renderModal();
          if (state.tab === 'char') renderCharTab(shell, state);
          else if (state.tab === 'user') renderUserTab(shell, state);
          shell.toast('已更新临时头像（未覆盖酒馆原图）', 'success');
        } else {
          const d = opts.draftSubpage;
          if (!d?.draft) return;
          d.draft.avatars = { ...(d.draft.avatars || {}), [slot]: { wardrobeId: wid, blobKey, name } };
          d.draft.scope = { ...(d.draft.scope || {}), avatars: true };
          d.dirty = true;
          renderModal();
          renderSubpage();
          shell.toast('已设置方案专属头像，记得点击「保存修改」', 'success');
        }
      } catch (err) {
        shell.toast(`头像裁剪失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    };

    overlay.addEventListener('click', async ev => {
      const t = ev.target;
      if (t === overlay || t.closest('#snap-ta-close')) {
        closeModal();
        return;
      }
      if (t.closest('#snap-ta-upload-single')) {
        overlay.querySelector('#snap-ta-file-single')?.click();
        return;
      }
      if (t.closest('#snap-ta-reset-single')) {
        const slot = opts.slot === 'user' ? 'user' : 'char';
        const targetId = String(opts.targetId || '');
        if (state.store.settings?.tempAvatars?.[slot]) {
          delete state.store.settings.tempAvatars[slot][targetId];
          persistStore(state.store);
        }
        avatarOverlay.clearOverride(slot);
        renderModal();
        if (state.tab === 'char') renderCharTab(shell, state);
        else if (state.tab === 'user') renderUserTab(shell, state);
        shell.toast('已还原酒馆原图', 'success');
        return;
      }
      const upBtn = t.closest('[data-ta-upload]');
      if (upBtn) {
        overlay.querySelector(`#snap-ta-file-${upBtn.dataset.taUpload}`)?.click();
        return;
      }
      const useBtn = t.closest('[data-ta-use-temp]');
      if (useBtn) {
        const slot = useBtn.dataset.taUseTemp;
        const activeId = slot === 'char' ? (readCurrentCharInfo().id || '') : (Host.getCurrentPersona()?.avatar_id || '');
        const tempSaved = activeId ? state.store.settings?.tempAvatars?.[slot]?.[activeId] : null;
        const d = opts.draftSubpage;
        if (tempSaved && d?.draft) {
          d.draft.avatars = { ...(d.draft.avatars || {}), [slot]: { wardrobeId: '', blobKey: tempSaved.blobKey, name: tempSaved.name || '临时头像' } };
          d.draft.scope = { ...(d.draft.scope || {}), avatars: true };
          d.dirty = true;
          renderModal();
          renderSubpage();
          shell.toast('已选用当前临时头像，记得点击「保存修改」', 'success');
        }
        return;
      }
      const clearBtn = t.closest('[data-ta-clear]');
      if (clearBtn) {
        const slot = clearBtn.dataset.taClear;
        const d = opts.draftSubpage;
        if (d?.draft?.avatars) {
          delete d.draft.avatars[slot];
          if (!d.draft.avatars.char && !d.draft.avatars.user) {
            toggleDraftDimensionOff(d.draft, 'avatars');
          }
          d.dirty = true;
          renderModal();
          renderSubpage();
        }
      }
    }, { signal: ac.signal });

    overlay.addEventListener('change', ev => {
      const inp = ev.target;
      if (inp?.id === 'snap-ta-file-single') {
        const f = inp.files?.[0];
        inp.value = '';
        void handleUpload(opts.slot === 'user' ? 'user' : 'char', f);
      } else if (inp?.id === 'snap-ta-file-char' || inp?.id === 'snap-ta-file-user') {
        const f = inp.files?.[0];
        const slot = inp.id === 'snap-ta-file-char' ? 'char' : 'user';
        inp.value = '';
        void handleUpload(slot, f);
      }
    }, { signal: ac.signal });

    renderModal();
  }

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
    hasCustomOpen: () => !!(state.charCreatingTag || state.userCreatingTag || state.charBatchPopover || state.userBatchPopover || state.groupPopoverOpen),
    onDismissCustom: () => {
      let closed = dismissTagPopoversInPlace(shell, state);
      if (state.groupPopoverOpen) {
        setHomeGroupPopoverOpen(false);
        closed = true;
      }
      return closed;
    },
  });

  // IME-safe non-destructive search binding for Home Snapshots search input & group popover search.
  const snapSearchCtrl = bindImeSearchRoot(shell.elToolbar, {
    debounceMs: 120,
    signal: ac.signal,
    matchInput: el => el?.id === 'snap-search-input' || el?.id === 'snap-group-pop-search',
    onFilter: (el, val) => {
      if (el?.id === 'snap-group-pop-search') {
        state.groupPopoverQuery = val;
        renderHomeGroupPopoverGrid(shell, state);
        return;
      }
      state.snapSearch = val;
      state.snapPage = 1;
      renderSnapshotsBody(shell, state);
    },
  });

  // IME-safe non-destructive search binding for subpage search inputs.
  const subpageSearchCtrl = bindImeSearchRoot(shell.elSubpage, {
    debounceMs: 120,
    signal: ac.signal,
    matchInput: el => [
      'snap-ss-book-search',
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
      } else if (d.type === 'bookPicker' && el.id === 'snap-bp-search') {
        d.query = val;
        d.page = 1;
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

  bindPaginationEvents(shell.elBody, {
    signal: ac.signal,
    onPageChange: (nextPage, key) => {
      if (key === 'snaps') {
        state.snapPage = nextPage;
        renderSnapshotsBody(shell, state);
        shell.elBody.scrollTop = 0;
      } else if (key === 'char') {
        state.charPage = nextPage;
        renderCharTab(shell, state);
        shell.elBody.scrollTop = 0;
      } else if (key === 'user') {
        state.userPage = nextPage;
        renderUserTab(shell, state);
        shell.elBody.scrollTop = 0;
      } else if (key === 'wbEntries') {
        state.wbEntryPage = nextPage;
        renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
        shell.elBody.scrollTop = 0;
      }
    },
  });

  bindPaginationEvents(shell.elFooter, {
    signal: ac.signal,
    onPageChange: (nextPage, key) => {
      if (key === 'char') {
        state.charPage = nextPage;
        renderCharTab(shell, state);
        shell.elBody.scrollTop = 0;
      } else if (key === 'user') {
        state.userPage = nextPage;
        renderUserTab(shell, state);
        shell.elBody.scrollTop = 0;
      }
    },
    onPageSizeChange: (nextSize, key) => {
      if (key !== 'char' && key !== 'user') return;
      state.store.settings.pageSize = nextSize;
      persistStore(state.store);
      state.charPage = 1;
      state.userPage = 1;
      if (state.tab === 'char') renderCharTab(shell, state);
      else if (state.tab === 'user') renderUserTab(shell, state);
      shell.elBody.scrollTop = 0;
    },
  });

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
        ev.stopPropagation();
        state.snapGroup = grpBtn.dataset.snapGroup || '';
        state.snapPage = 1;
        setHomeGroupPopoverOpen(false);
        shell.elToolbar.querySelectorAll('[data-snap-group]').forEach(btn => {
          btn.classList.toggle('active', (btn.dataset.snapGroup || '') === state.snapGroup);
        });
        renderSnapshotsBody(shell, state);
        shell.elBody.scrollTop = 0;
      }
    }, { signal: ac.signal });
    bindImeSearchRoot(shell.elOverlayRoot, {
      debounceMs: 120,
      signal: ac.signal,
      matchInput: el => el?.id === 'snap-group-pop-search',
      onFilter: (_el, val) => {
        state.groupPopoverQuery = val;
        renderHomeGroupPopoverGrid(shell, state);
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
      if (key === 'bp' && d.type === 'bookPicker') {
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
      }
    },
  });

  const subpageComposing = new WeakSet();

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
    if (!state.loadedPresetName) {
      state.loadedPresetName = Host.getLoadedPresetName() || '';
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
    if (!d.selectedCharAvatar) {
      d.chats = [];
      d.scanning = false;
      renderBindSnapshotChatList(shell, state, d);
      return;
    }
    const targetAvatar = d.selectedCharAvatar;
    d.scanning = true;
    d.expandedChatId = '';
    renderBindSnapshotChatList(shell, state, d);
    try {
      const list = await Host.listCharacterChats(targetAvatar);
      if (shell.getSubpage() === d && d.selectedCharAvatar === targetAvatar) {
        d.chats = list;
      }
    } catch (err) {
      shell.toast(`读取聊天档失败：${formatUserError(err, '请稍后重试')}`, 'error');
      if (shell.getSubpage() === d && d.selectedCharAvatar === targetAvatar) {
        d.chats = [];
      }
    }
    if (shell.getSubpage() === d && d.selectedCharAvatar === targetAvatar) {
      d.scanning = false;
      renderSubpage();
    }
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
      state.wbLastCharId = state.charInfo.id;
      state.wbManualSelectedBook = '';
    }
    state.chatId = readCurrentChatId();
    state.personas = Host.listPersonas();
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
    if (!state.wbManualSelectedBook) {
      setActiveBook(resolveDefaultActiveWorldbook());
    } else if (!state.activeBook || !state.worldbooks.includes(state.activeBook)) {
      state.wbManualSelectedBook = '';
      setActiveBook(resolveDefaultActiveWorldbook());
    }
    state.presets = Host.listPresets();
    state.loadedPresetName = Host.getLoadedPresetName();
    syncPresetViewData();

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
      if (forceBookReload && canRender()) setCachedBookEntries(activeBook, entries);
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

  const liveBookStatusMap = new Map();
  const embeddedBookFallbackMap = new Map();

  function normalizeEmbeddedCharacterBookEntries(characterBook) {
    const rawEntries = characterBook?.entries;
    if (!rawEntries) return [];
    const arr = Array.isArray(rawEntries) ? rawEntries : Object.values(rawEntries);
    return arr
      .filter(e => e && typeof e === 'object')
      .map((e, idx) => ({
        uid: e.uid ?? e.id ?? idx,
        name: String(e.comment || e.name || `条目 #${e.uid ?? idx}`),
        enabled: typeof e.enabled === 'boolean' ? e.enabled : !e.disable,
        content: String(e.content || ''),
        constant: e.constant === true,
        strategyType: e.vectorized ? 'vectorized' : (e.constant ? 'constant' : 'selective'),
      }));
  }

  function getLiveMountedWorldbooksList() {
    const primaryBook = state.charWorldbooks?.primary || '';
    const addSet = new Set(Array.isArray(state.charWorldbooks?.additional) ? state.charWorldbooks.additional : []);
    const globalSet = new Set(Array.isArray(state.globalWorldbooks) ? state.globalWorldbooks : []);
    const chatBook = state.chatWorldbook || '';
    const personaBook = state.currentPersona?.lorebook || '';
    const mounted = Array.from(new Set([
      primaryBook,
      ...addSet,
      ...globalSet,
      chatBook,
      personaBook,
    ].filter(Boolean)));
    return { primaryBook, addSet, globalSet, chatBook, personaBook, mounted };
  }

  function buildLiveTokenParts({ statusOverrides = null, fallbackEntriesMap = null } = {}) {
    const { primaryBook, addSet, globalSet, chatBook, personaBook, mounted } = getLiveMountedWorldbooksList();
    const org = getOrganizerSettings();
    const charNameMap = buildCombinedCharNameMap(org);
    const worldbooks = [];
    for (const bk of mounted) {
      const role = bk === primaryBook
        ? 'primary'
        : addSet.has(bk)
          ? 'additional'
          : globalSet.has(bk)
            ? 'global'
            : bk === chatBook
              ? 'chat'
              : 'persona';
      const displayName = resolveWorldbookDisplayLabel(bk, charNameMap, 'role', org).primary || bk;
      const cached = getCachedBookEntries(bk);
      const fallbackEntries = fallbackEntriesMap?.get?.(bk) || embeddedBookFallbackMap.get(bk) || null;
      const entries = Array.isArray(cached) ? cached : (Array.isArray(fallbackEntries) ? fallbackEntries : null);
      if (!entries) {
        const st = statusOverrides?.get?.(bk) || liveBookStatusMap.get(bk) || 'loading';
        worldbooks.push({ name: bk, displayName, role, constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status: st === 'unreadable' ? 'unreadable' : 'loading' });
        continue;
      }
      const split = collectWorldbookTokensSplit(entries);
      worldbooks.push({
        name: bk,
        displayName,
        role,
        constantText: split.constantText,
        greenText: split.greenText,
        constantCount: split.constantEntryCount,
        greenCount: split.greenEntryCount,
        totalEntries: entries.length,
        status: 'ready',
      });
    }
    const presetText = collectPresetTokensText((state.currentPresetNorm || state.livePresetNorm)?.prompts || []);
    const charDetails = state.charInfo?.id && state.chatId ? Host.getCharacterDetails(state.charInfo.id) : null;
    const characterText = collectCharacterTokensText(charDetails);
    const personaText = String(state.currentPersona?.description || '');
    const chatHistory = state.chatId ? (Host.getActiveChatHistoryText?.() || '') : '';
    const otherInject = state.chatId ? (Host.getAuthorsNoteText?.() || '') : '';
    return {
      preset: presetText,
      character: characterText,
      persona: personaText,
      chatHistory,
      otherInject,
      worldbooks,
      mountedBookCount: mounted.length,
      includeChat: true,
    };
  }

  function patchLiveTokenBarInPlace() {
    const existing = shell.elToolbar?.querySelector?.('#snap-token-bar');
    if (!existing || !state.liveTokenStats) return;
    const prevH = existing.getBoundingClientRect?.().height || 0;
    const tpl = document.createElement('div');
    tpl.innerHTML = renderTokenMicroBar(state.liveTokenStats, !!state.tokenBarExpanded, {
      viewMode: state.tokenViewMode || 'estimate',
      actualStats: state.lastActualTokenStats || null,
      wbExpanded: !!state.tokenWbExpanded,
    }).trim();
    const nextEl = tpl.firstElementChild;
    if (nextEl) {
      existing.replaceWith(nextEl);
      if (shell.elContentScroll && shell.elContentScroll.scrollTop > 0 && prevH > 0) {
        const nextH = nextEl.getBoundingClientRect?.().height || 0;
        const delta = nextH - prevH;
        if (Math.abs(delta) > 0.5) {
          shell.elContentScroll.scrollTop = Math.max(0, shell.elContentScroll.scrollTop + delta);
        }
      }
    }
  }

  async function loadMissingWorldbooksForTokenStats(bookNames, { primaryBook = '', charId = '', isStillValid = () => true, statusMap = liveBookStatusMap } = {}) {
    const missing = bookNames.filter(bk => bk && !Array.isArray(getCachedBookEntries(bk)));
    if (!missing.length) return false;
    missing.forEach(bk => {
      if (statusMap.get(bk) !== 'unreadable') statusMap.set(bk, 'loading');
    });
    let changed = false;
    const maxConc = Math.min(4, Math.max(1, missing.length));
    let nextIdx = 0;
    const runWorker = async () => {
      while (nextIdx < missing.length) {
        const bk = missing[nextIdx++];
        if (!isStillValid()) return;
        try {
          const res = typeof Host.fetchWorldbookEntriesResult === 'function'
            ? await Host.fetchWorldbookEntriesResult(bk)
            : { ok: true, entries: await Host.getWorldbookEntries(bk) };
          if (!isStillValid()) return;
          if (res?.ok && Array.isArray(res.entries)) {
            setCachedBookEntries(bk, res.entries);
            statusMap.set(bk, 'ready');
            embeddedBookFallbackMap.delete(bk);
            changed = true;
            continue;
          }
        } catch (_) {
          // Fall through to embedded fallback / unreadable status.
        }
        if (!isStillValid()) return;
        if (bk === primaryBook && charId && typeof Host.fetchRawCharacterCard === 'function') {
          try {
            const rawCard = await Host.fetchRawCharacterCard(charId);
            if (!isStillValid()) return;
            const embedded = normalizeEmbeddedCharacterBookEntries(rawCard?.character_book);
            if (embedded.length) {
              embeddedBookFallbackMap.set(bk, embedded);
              statusMap.set(bk, 'ready');
              changed = true;
              continue;
            }
          } catch (_) {
            // Ignore card fallback errors.
          }
        }
        statusMap.set(bk, 'unreadable');
        changed = true;
      }
    };
    await Promise.all(Array.from({ length: maxConc }, runWorker));
    return changed;
  }

  function scheduleLiveTokenStats(isCurrent = () => true) {
    const { mounted, primaryBook } = getLiveMountedWorldbooksList();
    const statusOverrides = new Map();
    const missing = [];
    for (const bk of mounted) {
      if (!Array.isArray(getCachedBookEntries(bk)) && !embeddedBookFallbackMap.has(bk)) {
        statusOverrides.set(bk, 'loading');
        missing.push(bk);
      }
    }
    const initialParts = buildLiveTokenParts({ statusOverrides });
    state.liveTokenStats = computeTokenBreakdown(initialParts);
    const seq = ++liveTokenSeq;
    const isStillValid = () => seq === liveTokenSeq && !ac.signal.aborted && isCurrent();
    if (tokenTimer) { window.clearTimeout(tokenTimer); tokenTimer = null; }
    tokenTimer = window.setTimeout(async () => {
      tokenTimer = null;
      try {
        if (!isStillValid()) return;
        if (missing.length) {
          if (state.tab === 'snapshots') patchLiveTokenBarInPlace();
          await loadMissingWorldbooksForTokenStats(missing, {
            primaryBook,
            charId: state.charInfo?.id || '',
            isStillValid,
            statusMap: liveBookStatusMap,
          });
          if (!isStillValid()) return;
        }
        const readyParts = buildLiveTokenParts();
        const stats = await computeTokenBreakdownAsync(readyParts, tokenCounter);
        if (!isStillValid()) return;
        state.liveTokenStats = stats;
        if (state.tab === 'snapshots') patchLiveTokenBarInPlace();
      } catch (err) {
        console.error('[Chrono] live token stats error:', err);
      }
    }, 180);
  }

  function patchSnapshotTokenCardInPlace(d) {
    if (!d || d.type !== 'viewSnapshot' || !d.tokenStats) return;
    const card = shell.shadow?.getElementById?.('snap-vs-token-card');
    if (!card) return;
    const bodyEl = card.querySelector('.snap-token-bar-body');
    if (bodyEl) {
      const subBody = shell.elSubBody;
      const prevH = bodyEl.getBoundingClientRect?.().height || 0;
      bodyEl.classList.toggle('is-refreshing', !!d.tokenStatsStale);
      bodyEl.innerHTML = renderTokenCardContent(d.tokenStats, {
        mode: 'static',
        wbExpanded: !!d.tokenWbExpanded,
        wbToggleAttr: 'data-vs-token-wb-toggle="1"',
      });
      if (subBody && subBody.scrollTop > 0 && prevH > 0) {
        const nextH = bodyEl.getBoundingClientRect?.().height || 0;
        const delta = nextH - prevH;
        if (Math.abs(delta) > 0.5) {
          subBody.scrollTop = Math.max(0, subBody.scrollTop + delta);
        }
      }
    }
  }

  function refreshSnapshotTokenStats(d) {
    if (!d || d.type !== 'viewSnapshot') return;
    const snap = d.draft || d.snapshot;
    if (!snap) return;
    const entryKeys = snap.scope?.worldbooks && snap.worldbooks?.entries
      ? Object.keys(snap.worldbooks.entries).filter(Boolean)
      : [];
    const snapStatusMap = state.snapshotBookStatusMap instanceof Map
      ? state.snapshotBookStatusMap
      : (state.snapshotBookStatusMap = new Map());
    const missing = entryKeys.filter(bk => !Array.isArray(getCachedBookEntries(bk)));
    missing.forEach(bk => {
      if (snapStatusMap.get(bk) !== 'unreadable') snapStatusMap.set(bk, 'loading');
    });

    if (!d.tokenStats) {
      const parts = buildSnapshotTokenParts(snap, state);
      d.tokenStats = computeTokenBreakdown(parts);
    }
    d.tokenStatsStale = true;
    const seq = ++snapTokenSeq;
    const isStillValid = () => seq === snapTokenSeq && !ac.signal.aborted && shell.getSubpage() === d;
    void (async () => {
      try {
        if (missing.length) {
          patchSnapshotTokenCardInPlace(d);
          const primaryBook = snap.worldbooks?.char?.primary || '';
          const targetCharId = resolveSnapshotTargetCharId(snap, state?.store?.bindings) || '';
          await loadMissingWorldbooksForTokenStats(missing, {
            primaryBook,
            charId: targetCharId,
            isStillValid,
            statusMap: snapStatusMap,
          });
          if (!isStillValid()) return;
        }
        const nextParts = buildSnapshotTokenParts(snap, state);
        const stats = await computeTokenBreakdownAsync(nextParts, tokenCounter);
        if (!isStillValid()) return;
        d.tokenStats = stats;
        d.tokenStatsStale = false;
        patchSnapshotTokenCardInPlace(d);
      } catch (err) {
        console.error('[Chrono] snapshot token stats error:', err);
        if (isStillValid()) {
          d.tokenStatsStale = false;
          patchSnapshotTokenCardInPlace(d);
        }
      }
    })();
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
        else if (d.type === 'settings') renderSettingsSubpage(shell, state);
        else if (d.type === 'importBackupPreview') renderImportBackupPreviewSubpage(shell, state, d);
      }, { reset: isSubpageSwitch });
    } catch (err) {
      console.error('[Chrono] renderSubpage failed:', d?.type, err);
      shell.toast?.(`页面渲染失败：${formatUserError(err, '请稍后重试')}`, 'error');
      shell.elSubHead.innerHTML = `<button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button><div class="snap-sub-title">页面加载出错</div><button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>`;
      shell.elSubBody.innerHTML = `<div class="snap-card"><p class="snap-note" style="margin:0;">${escapeHtml(err?.message || String(err))}</p></div>`;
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
    if (recordMode) recordLastPanelMode('full');
    state.open = false;
    glassSelector.close();
    popoverManager.closeAll();
    shell.closeAllOverlays?.();
    snapSearchCtrl.cancelAll();
    listSearchCtrl?.cancelAll?.();
    subpageSearchCtrl.cancelAll();
    liveSync.close();
    refreshRevision++;
    if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = null; }
    // Only dismiss transient confirm subpages; preserve editing subpages and unsaved drafts.
    const top = shell.getSubpage?.();
    if (top?.type === 'globalBooksConfirm' || top?.type === 'bindingsConfirm') {
      const popped = shell.closeSubpage();
      if (typeof popped?.resolve === 'function') popped.resolve(null);
    }
    shell.elDrawer?.querySelector?.('.snap-char-greet-overlay')?.remove?.();
    shell.setOpen(false);
  }

  function getLiveCategoryBooks() {
    const charBooks = Array.from(new Set([
      state.charWorldbooks?.primary,
      ...(Array.isArray(state.charWorldbooks?.additional) ? state.charWorldbooks.additional : []),
      state.chatWorldbook,
    ].filter(Boolean)));
    const globalBooks = Array.from(new Set((state.globalWorldbooks || []).filter(Boolean)));
    return { charBooks, globalBooks };
  }

  function syncSaveBindModeUi(d) {
    if (!d || d.type !== 'saveSnapshot' || d.bindModeTouched) return;
    d.bindMode = computeSuggestedBindMode(state, d);
    shell.elSubBody?.querySelectorAll?.('[data-ss-bind-mode]')?.forEach(btn => {
      const active = btn.dataset.ssBindMode === d.bindMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function openSaveAvatarModal(d) {
    if (!d) return;
    const host = shell.elOverlayRoot || shell.elDrawer || shell.root;
    if (!host) return;
    host.querySelector?.('.snap-ss-avatar-overlay')?.remove?.();
    const overlay = document.createElement('div');
    overlay.className = 'snap-bg-picker-overlay snap-ss-avatar-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '专属临时头像');

    let closed = false;
    let unregisterOverlay = () => {};
    const close = () => {
      if (closed) return;
      closed = true;
      unregisterOverlay();
      overlay.remove();
    };
    unregisterOverlay = shell.registerOverlay?.(close) || (() => {});

    const draw = () => {
      const hasChar = !!d.avatars?.char;
      const hasUser = !!d.avatars?.user;
      overlay.innerHTML = `
        <div class="snap-bg-picker-sheet" style="max-width:340px;">
          <div class="snap-bg-picker-head">
            <strong>专属临时头像</strong>
            <button type="button" class="snap-icon-btn" data-sa-close="1" aria-label="关闭">×</button>
          </div>
          <div class="snap-note" style="margin:0 0 10px;">不覆盖原卡面与原头像，切回其他方案自动恢复。</div>
          <div class="snap-col" style="gap:8px;">
            <div class="snap-row" style="justify-content:space-between;align-items:center;gap:8px;">
              <span>角色头像</span>
              <div class="snap-row" style="gap:6px;">
                <button type="button" class="snap-btn compact ${hasChar ? 'soft' : 'primary'}" data-sa-pick="char">${hasChar ? '更换' : '上传'}</button>
                ${hasChar ? '<button type="button" class="snap-btn compact" data-sa-clear="char">清除</button>' : ''}
              </div>
            </div>
            <div class="snap-row" style="justify-content:space-between;align-items:center;gap:8px;">
              <span>User 头像</span>
              <div class="snap-row" style="gap:6px;">
                <button type="button" class="snap-btn compact ${hasUser ? 'soft' : 'primary'}" data-sa-pick="user">${hasUser ? '更换' : '上传'}</button>
                ${hasUser ? '<button type="button" class="snap-btn compact" data-sa-clear="user">清除</button>' : ''}
              </div>
            </div>
          </div>
          <div class="snap-row" style="justify-content:flex-end;margin-top:12px;">
            <button type="button" class="snap-btn compact primary" data-sa-close="1">完成</button>
          </div>
        </div>
      `;
    };

    overlay.addEventListener('click', ev => {
      ev.stopPropagation();
      const target = ev.target;
      if (target === overlay || target.closest('[data-sa-close]')) {
        close();
        return;
      }
      const pickBtn = target.closest('[data-sa-pick]');
      if (pickBtn) {
        const slot = pickBtn.dataset.saPick === 'user' ? 'user' : 'char';
        close();
        shell.shadow.getElementById(slot === 'user' ? 'snap-ss-avatar-user-file' : 'snap-ss-avatar-char-file')?.click();
        return;
      }
      const clearBtn = target.closest('[data-sa-clear]');
      if (clearBtn) {
        const slot = clearBtn.dataset.saClear === 'user' ? 'user' : 'char';
        if (d.avatars) delete d.avatars[slot];
        if (!d.avatars?.char && !d.avatars?.user) {
          d.avatars = null;
          d.scope.avatars = false;
        }
        renderSubpage();
        draw();
      }
    });

    host.appendChild(overlay);
    draw();
  }

  function openSaveSnapshotSubpage() {
    const scope = { ...state.store.settings.defaultSnapshotScope };
    const { charBooks, globalBooks } = getLiveCategoryBooks();
    if (state.charInfo?.id && charBooks.length > 0) {
      scope.charWorldbooks = true;
      scope.globalWorldbooks = false;
    } else if (!state.charInfo?.id) {
      scope.charWorldbooks = false;
      scope.globalWorldbooks = globalBooks.length > 0;
    } else {
      const wbScopes = resolveWorldbookScopes(scope);
      scope.charWorldbooks = wbScopes.charWorldbooks;
      scope.globalWorldbooks = wbScopes.globalWorldbooks;
    }
    scope.worldbooks = !!(scope.charWorldbooks || scope.globalWorldbooks);
    if (state.store.settings.defaultApply?.worldbookBindings === true) scope.worldbookBindings = true;
    if (state.store.settings.defaultApply?.worldbookStrategies === true) scope.worldbookStrategies = true;

    const selectedBooks = Array.from(new Set([
      ...(scope.charWorldbooks ? charBooks : []),
      ...(scope.globalWorldbooks ? globalBooks : []),
    ]));
    const bindMode = computeSuggestedBindMode(state, { scope, selectedBooks });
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
      avatars: null,
      selectedBooks,
      bindMode,
      bindModeTouched: false,
      bookQuery: '',
      bookFilter: '',
      bookGroupOpen: { __mounted__: true },
      bookGroupPages: {},
      expandedWbBooks: new Set(),
      addingSceneTag: false,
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
      expandedPrIds: new Set(),
      liveRegexNames: {},
      query: '',
      switchChar: null,
      switchCharId: '',
      advOpen: false,
      revealApiUrl: false,
    };
    shell.openSubpage(d);
    const wbBooks = Object.keys(draft.worldbooks?.entries || {});
    for (const bk of wbBooks) {
      if (state.worldbooks.includes(bk)) {
        d.wbDetails[bk] = await ensureBookEntries(bk, false);
      }
    }
    try {
      const gList = await Host.getRegexes('global');
      const charId = draft.charId || draft.charAvatar || resolveSnapshotTargetCharId(draft, state.store.bindings);
      const isCurrentChar = !!(state.charInfo?.id && (charId === state.charInfo.id || (!charId && draft.charName && draft.charName === state.charInfo.name)));
      let charCatalog = null;
      if (isCurrentChar) {
        const liveScoped = await Host.getRegexes('character');
        charCatalog = liveScoped.length ? liveScoped : Host.getCharacterRegexCatalog(charId, draft.charName);
      } else {
        charCatalog = Host.getCharacterRegexCatalog(charId, draft.charName);
      }
      let presetCatalog = Host.getPresetRegexCatalog(draft.preset?.name);
      if (draft.preset?.name && draft.preset.name === state.loadedPresetName) {
        const livePresetRg = await Host.getRegexes('preset');
        if (livePresetRg.length) {
          const merged = new Map((presetCatalog || []).map(r => [r.id, r]));
          livePresetRg.forEach(r => merged.set(r.id, { id: r.id, name: r.script_name || r.name || '' }));
          presetCatalog = Array.from(merged.values());
        }
      }
      const toMap = list => list === null ? null : new Map(list.map(r => [r.id, String(r.name || r.script_name || '').trim()]));
      d.liveRegexNames = {
        global: toMap(gList),
        character: toMap(charCatalog),
        preset: toMap(presetCatalog),
      };
    } catch (_) {}
    if (shell.getSubpage() === d) renderSubpage();
  }

  async function requestApplySnapshot(snap, switchOverride) {
    if (!snap) return;
    const targetCharId = resolveSnapshotTargetCharId(snap, state.store.bindings);
    let effectiveSwitchCharId = '';
    if (switchOverride === false) {
      effectiveSwitchCharId = '';
    } else if (typeof switchOverride === 'string' && switchOverride) {
      effectiveSwitchCharId = switchOverride;
    } else if (switchOverride === undefined && state.store.settings.defaultApply?.switchCharacter === true && targetCharId && targetCharId !== state.charInfo?.id) {
      effectiveSwitchCharId = targetCharId;
    }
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
        switchChar: switchOverride === false ? false : (effectiveSwitchCharId ? true : null),
        switchCharId: effectiveSwitchCharId,
      });
      return;
    }
    await applySnapshotLive(snap, state.store, '已应用方案', { interactive: true, switchCharacterId: effectiveSwitchCharId });
    const storedSnap = state.store.snapshots.find(s => s.id === snap.id);
    if (storedSnap) {
      storedSnap.lastUsedAt = Date.now();
      persistStore(state.store);
    }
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

  // =========================
  // Header / Tabs / Footer Events
  // =========================

  shell.elHeader.addEventListener('click', async ev => {
    try {
    const t = ev.target;
    if (t.closest('[data-dashboard-back]')) {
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
          requestAnimationFrame(() => { shell.elBody.scrollTop = prev.scrollTop; });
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
      await updateDashboardRegexCount();
      renderAll();
      return;
    }
    if (t.closest('#snap-close-btn')) { closeDrawer(); return; }
    if (t.closest('#snap-open-history-btn')) {
      const res = await restoreLastHistoryEntryLive(state.store);
      if (res?.ok) {
        await refreshAll(true);
        shell.toast(`已撤销：${res.label || '上一步'}`, 'success');
      }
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
      console.error('[Chrono]', err);
      shell.toast?.(`操作失败：${formatUserError(err, '请稍后重试')}`, 'error');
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

  // =========================
  // Toolbar Events (Change / Click) — search inputs handled via IME controller above
  // =========================

  shell.elToolbar.addEventListener('change', async ev => {
    const el = ev.target;
    if (el.id === 'snap-wb-sort') {
      state.store.settings.wbSort = el.value || 'custom';
      persistStore(state.store);
      renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
      return;
    }
    if (el.id === 'snap-preset-select') {
      state.viewPresetName = el.value === state.loadedPresetName ? '' : el.value;
      state.expandedPresetIds.clear();
      state.presetEntryDrafts.clear();
      state.presetEntryBaselines.clear();
      shell.clearConfirm('preset-switch');
      syncPresetViewData();
      renderPresetTab(shell, state);
      renderFooter(shell, state);
    }
  }, { signal: ac.signal });

  shell.elToolbar.addEventListener('click', async ev => {
    try {
    const t = ev.target;

    if (t.closest('#snap-token-bar-toggle')) {
      state.tokenBarExpanded = !state.tokenBarExpanded;
      patchLiveTokenBarInPlace();
      return;
    }
    const tokenViewBtn = t.closest('[data-token-view]');
    if (tokenViewBtn) {
      state.tokenViewMode = tokenViewBtn.dataset.tokenView === 'actual' ? 'actual' : 'estimate';
      patchLiveTokenBarInPlace();
      return;
    }
    if (t.closest('[data-token-wb-toggle]')) {
      state.tokenWbExpanded = !state.tokenWbExpanded;
      patchLiveTokenBarInPlace();
      return;
    }

    const dashboardTab = t.closest('[data-dashboard-tab]');
    if (dashboardTab) {
      popoverManager.closeAll();
      snapSearchCtrl.cancelAll();
      listSearchCtrl?.cancelAll?.();
      state.tab = dashboardTab.dataset.dashboardTab;
      if (state.tab === 'char' && !state.charAutoExpandedOnce) {
        state.charAutoExpandedOnce = true;
        state.selectedCharId = (state.charInfo?.id && state.chatId) ? state.charInfo.id : '';
      }
      if (state.tab === 'user') {
        state.userView = 'main';
        if (!state.userAutoExpandedOnce) {
          state.userAutoExpandedOnce = true;
          state.selectedPersonaId = state.currentPersona?.avatar_id || '';
        }
      }
      if (state.tab === 'worldbook') {
        if (!state.wbManualSelectedBook) setActiveBook(resolveDefaultActiveWorldbook());
        if (state.activeBook) await ensureBookEntries(state.activeBook, false);
      }
      if (state.tab === 'regex') {
        const [gList, cList, pList] = await Promise.all([
          Host.getRegexes('global'),
          Host.getRegexes('character'),
          Host.getRegexes('preset'),
        ]);
        const byScope = { global: gList || [], character: cList || [], preset: pList || [] };
        state.regexScopeCounts = { global: byScope.global.length, character: byScope.character.length, preset: byScope.preset.length };
        state.regexScopeManual = false;
        state.regexScope = pickDefaultNonEmptyScope(state.regexScopeCounts);
        state.regexList = byScope[state.regexScope] || [];
      }
      if (state.tab === 'preset') syncPresetViewData();
      renderAll();
      return;
    }

    if (t.closest('#snap-preset-picker-btn')) {
      glassSelector.open({
        title: '浏览预设',
        items: buildPresetSelectorItems(state.presets, { loadedPresetName: state.loadedPresetName }),
        selectedId: state.viewPresetName || state.loadedPresetName,
        showAvatar: false,
        alwaysSearch: state.presets.length > 6,
        allowEmpty: false,
        placeholder: '搜索预设名称…',
        onSelect: item => {
          if (!item) return;
          state.viewPresetName = item.id === state.loadedPresetName ? '' : item.id;
          state.expandedPresetIds.clear();
          state.presetEntryDrafts.clear();
          state.presetEntryBaselines.clear();
          shell.clearConfirm('preset-switch');
          syncPresetViewData();
          renderPresetTab(shell, state);
          renderFooter(shell, state);
        },
      });
      return;
    }

    // Snapshots toolbar
    if (t.closest('#snap-save-new-btn') || t.closest('[data-open-save-snap]')) {
      ev.stopPropagation();
      t.closest('details')?.removeAttribute?.('open');
      openSaveSnapshotSubpage();
      return;
    }
    if (t.closest('#snap-auto-bind-chip')) {
      state.store.settings.autoApplyBindings = !state.store.settings.autoApplyBindings;
      persistStore(state.store);
      const on = !!state.store.settings.autoApplyBindings;
      const chip = t.closest('#snap-auto-bind-chip');
      if (chip) {
        chip.setAttribute('aria-pressed', String(on));
        const stEl = chip.querySelector('.snap-menu-state');
        if (stEl) {
          stEl.textContent = on ? '开' : '关';
          stEl.classList.toggle('is-on', on);
        }
      }
      return;
    }
    if (t.closest('#snap-sort-pinned-btn')) {
      const nextOn = state.store.settings.snapshotPinnedFirst === false;
      state.store.settings.snapshotPinnedFirst = nextOn;
      persistStore(state.store);
      const btn = t.closest('#snap-sort-pinned-btn');
      if (btn) {
        btn.setAttribute('aria-pressed', String(nextOn));
        const stEl = btn.querySelector('.snap-menu-state');
        if (stEl) {
          stEl.textContent = nextOn ? '开' : '关';
          stEl.classList.toggle('is-on', nextOn);
        }
      }
      renderSnapshotsBody(shell, state);
      return;
    }
    const sortBtn = t.closest('[data-snap-sort]');
    if (sortBtn) {
      const mode = sortBtn.dataset.snapSort || 'lastUsed';
      state.store.settings.snapshotSort = mode;
      persistStore(state.store);
      state.snapPage = 1;
      shell.elToolbar.querySelectorAll('[data-snap-sort]').forEach(el => {
        const active = el.dataset.snapSort === mode;
        el.classList.toggle('is-selected', active);
        const ico = el.querySelector('.snap-menu-ico');
        if (ico) ico.innerHTML = active ? ICONS.check : '';
      });
      renderSnapshotsBody(shell, state);
      return;
    }
    if (t.closest('#snap-batch-btn') && state.store.snapshots.length) {
      try { window.getSelection?.()?.removeAllRanges?.(); } catch (_) {}
      state.snapBatchMode = true;
      state.snapSelectedIds.clear();
      shell.clearConfirm('snap-batch-del');
      t.closest('details')?.removeAttribute?.('open');
      renderSnapshotsBody(shell, state);
      return;
    }
    const guideModeBtn = t.closest('[data-entry-guide-mode]');
    if (guideModeBtn) {
      const mode = normalizeDefaultOpenMode(guideModeBtn.dataset.entryGuideMode);
      state.store.settings.defaultOpenMode = mode;
      state.store.settings.entryPrefGuided = true;
      persistStore(state.store);
      shell.toast(`已设为「${OPEN_MODE_LABELS[mode]}」（随时可在设置中调整）`, 'success');
      const guideEl = shell.elToolbar?.querySelector?.('[data-entry-guide]');
      if (guideEl) {
        guideEl.classList.add('is-collapsing');
        window.setTimeout(() => guideEl.remove(), 190);
      }
      return;
    }
    if (t.closest('[data-entry-guide-dismiss]')) {
      state.store.settings.entryPrefGuided = true;
      persistStore(state.store);
      const guideEl = shell.elToolbar?.querySelector?.('[data-entry-guide]');
      if (guideEl) {
        guideEl.classList.add('is-collapsing');
        window.setTimeout(() => guideEl.remove(), 190);
      }
      return;
    }
    if (t.closest('[data-action="toggle-group-popover"]') || t.closest('#snap-group-expand-btn')) {
      ev.stopPropagation();
      setHomeGroupPopoverOpen(!state.groupPopoverOpen);
      return;
    }
    const dimBtn = t.closest('[data-snap-filter-dim]');
    if (dimBtn) {
      ev.stopPropagation();
      state.snapFilterDim = dimBtn.dataset.snapFilterDim || 'group';
      state.snapGroup = '';
      state.snapPage = 1;
      shell.elToolbar.querySelectorAll('[data-snap-filter-dim]').forEach(el => {
        el.classList.toggle('active', el.dataset.snapFilterDim === state.snapFilterDim);
      });
      renderHomeGroupPopoverGrid(shell, state);
      renderSnapshotsBody(shell, state);
      return;
    }
    const grpBtn = t.closest('[data-snap-group]');
    if (grpBtn) {
      const strip = shell.elToolbar?.querySelector?.('.snap-group-bar-wrap > .snap-chip-strip');
      const prevLeft = strip ? strip.scrollLeft : 0;
      state.snapGroup = grpBtn.dataset.snapGroup || '';
      state.snapPage = 1;
      if (grpBtn.dataset.fromGroupPop || state.groupPopoverOpen) {
        setHomeGroupPopoverOpen(false);
      }
      shell.elToolbar.querySelectorAll('[data-snap-group]').forEach(btn => {
        btn.classList.toggle('active', (btn.dataset.snapGroup || '') === state.snapGroup);
      });
      renderSnapshotsBody(shell, state);
      if (strip) {
        strip.scrollLeft = prevLeft;
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => { strip.scrollLeft = prevLeft; });
        }
      }
      if (shell.elContentScroll) shell.elContentScroll.scrollTop = 0;
      if (shell.elBody) shell.elBody.scrollTop = 0;
      syncHomeStickyStuck();
      return;
    }

    // Worldbook author greeting lore scheme actions
    const glApplyBtn = t.closest('[data-gl-apply], [data-gl-apply-selected], [data-gl-restore-drift]');
    if (glApplyBtn) {
      await handleGreetingLoreAction(glApplyBtn);
      return;
    }

    // Worldbook toolbar
    const wbQuickBtn = t.closest('[data-wb-quick-pick]');
    if (wbQuickBtn) {
      const nextBook = wbQuickBtn.dataset.wbQuickPick || '';
      if (nextBook && nextBook !== state.activeBook) {
        setActiveBook(nextBook);
        state.wbManualSelectedBook = nextBook;
        state.expandedWbUids.clear();
        recordRecentWorldbook(nextBook);
        const entries = await ensureBookEntries(nextBook, false);
        renderWorldbookTab(shell, state, entries);
      }
      return;
    }
    if (t.closest('#snap-book-picker-btn')) {
      shell.openSubpage({ type: 'bookPicker', query: '', groupFilter: '' });
      return;
    }
    if (t.closest('#snap-wb-schemes-btn') || t.closest('[data-action="open-wb-schemes"]')) {
      ev.stopPropagation();
      const bookName = state.activeBook || '';
      if (bookName) await ensureBookEntries(bookName, false);
      openWorldbookSchemesModal(shell, state, {
        bookName,
        initialMode: bookName ? 'single' : 'combo',
        getEntries: () => (bookName ? getCachedBookEntries(bookName) || [] : []),
        ensureEntries: ensureBookEntries,
        onAfterApply: async () => {
          if (bookName) await ensureBookEntries(bookName, true);
          renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
        },
        onAfterComboApply: async () => {
          state.globalWorldbooks = Host.getGlobalWorldbooks();
          state.charWorldbooks = Host.getCharWorldbooks();
          if (state.activeBook) await ensureBookEntries(state.activeBook, true);
          renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
        },
        onSchemesChange: () => {
          const btn = shell.elToolbar?.querySelector?.('#snap-wb-schemes-btn');
          const count = bookName && Array.isArray(state.store?.worldbookSchemes?.[bookName]) ? state.store.worldbookSchemes[bookName].length : 0;
          if (btn) btn.textContent = `条目方案${count ? ` ${count}` : ''}`;
        },
        onSaveFullSnapshot: () => openSaveSnapshotSubpage(),
        signal: ac.signal,
      });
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
    const wbOnlyOnBtn = t.closest('#snap-wb-onlyon-btn');
    if (wbOnlyOnBtn) {
      state.wbOnlyOn = !state.wbOnlyOn;
      const entries = getCachedBookEntries(state.activeBook) || [];
      const onCount = entries.filter(e => e.enabled).length;
      wbOnlyOnBtn.classList.toggle('active', state.wbOnlyOn);
      wbOnlyOnBtn.textContent = state.wbOnlyOn ? `已开 ${onCount}` : '只看已开';
      preserveScrollPosition(wbOnlyOnBtn, () => renderWorldbookBody(shell, state, entries), { scrollEl: shell.elBody, root: shell.elBody });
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
    if (t.closest('#snap-pr-schemes-btn') || t.closest('[data-action="open-preset-schemes"]')) {
      ev.stopPropagation();
      const presetName = viewingPresetName(state) || Host.getLoadedPresetName() || '';
      if (!presetName) {
        shell.toast('当前没有可用的预设', 'warning');
        return;
      }
      const isForeign = !!(state.viewPresetName && state.viewPresetName !== state.loadedPresetName);
      openPresetSchemesModal(shell, state, {
        presetName,
        getPrompts: () => state.livePresetNorm?.prompts || [],
        applyScheme: isForeign
          ? async () => {
              shell.toast('当前处于预设预览模式，请先「设为当前」再应用条目方案', 'warning');
              return { changed: 0, skipped: true };
            }
          : null,
        onAfterApply: async res => {
          if (res?.skipped) return;
          if (res?.changed > 0) state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + res.changed;
          syncPresetViewData();
          renderPresetTab(shell, state);
        },
        onSchemesChange: () => {
          const btn = shell.elToolbar?.querySelector?.('#snap-pr-schemes-btn');
          const count = Array.isArray(state.store?.presetSchemes?.[presetName]) ? state.store.presetSchemes[presetName].length : 0;
          if (btn) btn.textContent = `条目方案${count ? ` ${count}` : ''}`;
        },
        onSaveFullSnapshot: () => openSaveSnapshotSubpage(),
        signal: ac.signal,
      });
      return;
    }
    if (t.closest('#snap-pr-save-preset-btn')) {
      const dirtyCount = Math.max(0, Number(state.presetDirtyCount) || 0);
      if (dirtyCount === 0) return;
      try {
        await Host.saveActivePresetToDisk();
        state.presetDirtyCount = 0;
        shell.toast(`已更新预设「${state.loadedPresetName}」`, 'success');
      } catch (err) {
        shell.toast(`更新预设失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
      renderPresetTab(shell, state);
      return;
    }
    if (t.closest('#snap-pr-save-as-btn') || t.closest('#snap-pr-save-as-menu-btn')) {
      openSavePresetAsModal(shell, state, {
        defaultName: state.loadedPresetName ? `${state.loadedPresetName} - 副本` : '',
        onSaved: async savedName => {
          state.presetDirtyCount = 0;
          await refreshAll(false);
          shell.toast(`已另存为新预设「${savedName}」`, 'success');
        },
        signal: ac.signal,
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
        state.presetDirtyCount = 0;
        shell.toast(`已写入预设文件「${state.loadedPresetName}」`, 'success');
      } catch (err) {
        shell.toast(`保存预设失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
      renderPresetTab(shell, state);
      return;
    }
    const foldAllBtn = t.closest('#snap-pr-fold-all-btn');
    if (foldAllBtn) {
      const nodes = visiblePresetGroupNodes(state);
      const anyExpanded = nodes.some(n => !presetNodeCollapsed(state, n));
      const nextCollapsed = anyExpanded;
      nodes.forEach(n => {
        state.presetFoldState[presetFoldKey(state, n.group.id)] = nextCollapsed;
      });
      const needsLazyRender = !nextCollapsed && Array.from(shell.elBody?.querySelectorAll?.('.snap-preset-group-box .snap-group-items') || []).some(el => !el.children.length);
      if (needsLazyRender) {
        preserveScrollPosition(foldAllBtn, () => renderPresetBody(shell, state), { scrollEl: shell.elBody, root: shell.elBody });
      } else {
        shell.elBody?.querySelectorAll?.('.snap-preset-group-box').forEach(box => {
          box.classList.toggle('is-collapsed', nextCollapsed);
          const btn = box.querySelector('[data-prg-fold]');
          if (btn) btn.setAttribute('aria-expanded', String(!nextCollapsed));
        });
      }
      const labelSpan = foldAllBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = nextCollapsed ? '全部展开' : '全部折叠';
      return;
    }
    if (t.closest('#snap-pr-def-fold-btn')) {
      const on = state.store.settings.presetGroupsDefaultCollapsed === false;
      state.store.settings.presetGroupsDefaultCollapsed = on;
      persistStore(state.store);
      state.presetFoldState = {};
      const btn = t.closest('#snap-pr-def-fold-btn');
      if (btn) {
        btn.setAttribute('aria-pressed', String(on));
        const stEl = btn.querySelector('.snap-menu-state');
        if (stEl) {
          stEl.textContent = on ? '开' : '关';
          stEl.classList.toggle('is-on', on);
        }
      }
      renderPresetBody(shell, state);
      return;
    }
    const prOnlyOnBtn = t.closest('#snap-pr-onlyon-btn');
    if (prOnlyOnBtn) {
      state.presetOnlyOn = !state.presetOnlyOn;
      const onCount = (state.livePresetNorm.prompts || []).filter(p => p.enabled).length;
      prOnlyOnBtn.classList.toggle('active', state.presetOnlyOn);
      prOnlyOnBtn.textContent = state.presetOnlyOn ? `已开 ${onCount}` : '只看已开';
      preserveScrollPosition(prOnlyOnBtn, () => renderPresetBody(shell, state), { scrollEl: shell.elBody, root: shell.elBody });
      return;
    }

    // Regex toolbar
    const rgScopeBtn = t.closest('[data-rg-scope]');
    if (rgScopeBtn) {
      const nextScope = rgScopeBtn.dataset.rgScope || 'global';
      const seq = (state._regexScopeSeq = (state._regexScopeSeq || 0) + 1);
      state.regexScopeManual = true;
      state.regexScope = nextScope;
      const list = await Host.getRegexes(nextScope);
      if (seq !== state._regexScopeSeq || state.regexScope !== nextScope || state.tab !== 'regex') return;
      state.regexList = list;
      state.regexScopeCounts = {
        ...(state.regexScopeCounts || {}),
        [nextScope]: list.length,
      };
      renderRegexTab(shell, state);
      renderFooter(shell, state);
      return;
    }
    const rgOnlyOnBtn = t.closest('#snap-rg-onlyon-btn');
    if (rgOnlyOnBtn) {
      state.regexOnlyOn = !state.regexOnlyOn;
      const onCount = (state.regexList || []).filter(r => r.enabled).length;
      rgOnlyOnBtn.classList.toggle('active', state.regexOnlyOn);
      rgOnlyOnBtn.textContent = state.regexOnlyOn ? `已开 ${onCount}` : '只看已开';
      preserveScrollPosition(rgOnlyOnBtn, () => renderRegexBody(shell, state), { scrollEl: shell.elBody, root: shell.elBody });
    }
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast?.(`操作失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }, { signal: ac.signal });

  // =========================
  // Body Events (Delegated across all 6 tabs; search inputs handled via IME controller)
  // =========================

  const escAttr = val => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(val) : String(val);

  const syncPresetEntryDirtyUi = pid => {
    if (!pid) return;
    const esc = escAttr(pid);
    const wrap = shell.elBody.querySelector(`[data-pr-wrap="${esc}"]`);
    if (!wrap) return;
    const nameEl = wrap.querySelector(`[data-pr-name="${esc}"]`);
    const roleEl = wrap.querySelector(`[data-pr-role="${esc}"]`);
    const contentEl = wrap.querySelector(`[data-pr-content="${esc}"]`);
    const livePrompt = (state.livePresetNorm?.prompts || []).find(p => p.id === pid);
    const base = state.presetEntryBaselines.get(pid) || (livePrompt ? makePresetPromptSnapshot(livePrompt) : null);
    if (!base) return;
    const cur = {
      name: nameEl?.value ?? base.name,
      role: roleEl?.value || base.role,
      content: contentEl?.value ?? base.content,
    };
    const dirty = isPresetPromptDirty(cur, base);
    if (dirty) state.presetEntryDrafts.set(pid, cur);
    else state.presetEntryDrafts.delete(pid);
    const countEl = wrap.querySelector(`[data-pr-charcount="${esc}"]`);
    if (countEl) countEl.textContent = `${String(cur.content || '').length} 字`;
    const discardBtn = wrap.querySelector(`[data-pr-discard="${esc}"]`);
    const saveBtn = wrap.querySelector(`[data-pr-save="${esc}"]`);
    if (discardBtn) discardBtn.hidden = !dirty;
    if (saveBtn) saveBtn.hidden = !dirty;
  };

  const syncWorldbookEntryDirtyUi = uidKey => {
    if (!uidKey) return;
    const esc = escAttr(uidKey);
    const panel = shell.elBody.querySelector(`[data-wb-panel="${esc}"]`);
    if (!panel) return;
    const entries = getCachedBookEntries(state.activeBook) || [];
    const entry = entries.find(e => String(e.uid) === String(uidKey));
    const base = state.wbEntryBaselines.get(uidKey) || (entry ? makeWorldbookEntrySnapshot(entry) : null);
    if (!base) return;
    const cur = {
      name: panel.querySelector(`[data-wb-name="${esc}"]`)?.value ?? base.name,
      strategyType: panel.querySelector(`[data-wb-strategy="${esc}"]`)?.value || base.strategyType,
      content: panel.querySelector(`[data-wb-content="${esc}"]`)?.value ?? base.content,
      keys: panel.querySelector(`[data-wb-keys="${esc}"]`)?.value ?? base.keys,
      position: String(panel.querySelector(`[data-wb-pos="${esc}"]`)?.value ?? base.position),
      depth: String(panel.querySelector(`[data-wb-depth="${esc}"]`)?.value ?? base.depth),
    };
    const dirty = isWorldbookEntryDirty(cur, base);
    if (dirty) state.wbEntryDrafts.set(uidKey, cur);
    else state.wbEntryDrafts.delete(uidKey);
    const metaEl = panel.querySelector(`[data-wb-meta="${esc}"]`);
    if (metaEl && entry) {
      const tokens = Math.ceil(String(cur.content || '').replace(/[\x00-\x7f]+/g, t => 'x'.repeat(Math.ceil(t.length / 4))).length);
      metaEl.textContent = `顺序 ${entry.order} · 约 ${tokens} Token`;
    }
    const discardBtn = panel.querySelector(`[data-wb-discard="${esc}"]`);
    const saveBtn = panel.querySelector(`[data-wb-save="${esc}"]`);
    if (discardBtn) discardBtn.hidden = !dirty;
    if (saveBtn) saveBtn.hidden = !dirty;
  };

  shell.elBody.addEventListener('input', ev => {
    const el = ev.target;
    if (!el?.dataset) return;
    const pid = el.dataset.prName ?? el.dataset.prContent ?? el.dataset.prRole;
    if (pid !== undefined) {
      syncPresetEntryDirtyUi(pid);
      return;
    }
    const uidKey = el.dataset.wbName ?? el.dataset.wbContent ?? el.dataset.wbKeys ?? el.dataset.wbDepth;
    if (uidKey !== undefined) {
      syncWorldbookEntryDirtyUi(uidKey);
    }
  }, { signal: ac.signal });

  shell.elBody.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset?.prRole !== undefined) {
      syncPresetEntryDirtyUi(el.dataset.prRole);
      return;
    }
    if (el.dataset?.wbStrategy !== undefined || el.dataset?.wbPos !== undefined || el.dataset?.wbDepth !== undefined) {
      const uidKey = el.dataset.wbStrategy ?? el.dataset.wbPos ?? el.dataset.wbDepth;
      syncWorldbookEntryDirtyUi(uidKey);
      return;
    }
    if (el.dataset.snapCheck) {
      if (el.checked) state.snapSelectedIds.add(el.dataset.snapCheck);
      else state.snapSelectedIds.delete(el.dataset.snapCheck);
      const card = el.closest('.snap-plan-card');
      if (card) card.classList.toggle('is-selected', !!el.checked);
      const selCount = state.snapSelectedIds.size;
      const strip = shell.elBody?.querySelector?.('.snap-batch-strip');
      if (strip) {
        const strong = strip.querySelector('strong');
        if (strong) strong.textContent = String(selCount);
        const delBtn = strip.querySelector('#snap-batch-del-btn');
        if (delBtn) {
          delBtn.disabled = !selCount;
          if (!shell.isConfirmArmed('snap-batch-del')) delBtn.textContent = `删除(${selCount})`;
        }
        const allBtn = strip.querySelector('#snap-batch-all-btn');
        if (allBtn) {
          const allChecks = [...shell.elBody.querySelectorAll('[data-snap-check]')];
          const allSel = allChecks.length > 0 && allChecks.every(c => c.checked);
          allBtn.textContent = allSel ? '取消全选' : '全选';
        }
      } else {
        preserveScrollPosition(el, () => renderSnapshotsBody(shell, state), { root: shell.elContentScroll || shell.elBody });
      }
      return;
    }
    if (el.id === 'snap-merge-keep') {
      const nextKeepId = el.value;
      const synced = resolveMergeGroupForKeeper(state.personas, nextKeepId);
      state.userMerge.keepId = nextKeepId;
      state.userMerge.absorbIds = [];
      state.userMerge.activeGroupKey = synced.activeGroupKey;
      state.userMerge.activeGroupIds = synced.activeGroupIds;
      state.userMerge.activeGroupHits = synced.activeGroupHits;
      preserveScrollPosition(el, () => renderUserTab(shell, state), { root: shell.elBody });
      return;
    }
    if (el.dataset.mergeCand) {
      const aid = el.dataset.mergeCand;
      if (aid === state.userMerge.keepId) return;
      if (el.checked && !state.userMerge.absorbIds.includes(aid)) state.userMerge.absorbIds.push(aid);
      if (!el.checked) state.userMerge.absorbIds = state.userMerge.absorbIds.filter(x => x !== aid);
      const row = el.closest('.snap-merge-cand-row');
      if (row) {
        const keepIdNow = state.userMerge.keepId;
        const inActiveGroup = (state.userMerge.activeGroupIds || []).includes(keepIdNow)
          && (state.userMerge.activeGroupIds || []).includes(aid);
        row.classList.toggle('is-rec-hit', inActiveGroup || !!el.checked);
      }
      const keepId = state.userMerge.keepId;
      const keepObj = state.personas.find(p => p.avatar_id === keepId);
      const prevVersions = keepId ? (state.store.personaVersions[keepId] || []) : [];
      const plan = buildPersonaMergePlan(state.personas, keepId, state.userMerge.absorbIds, prevVersions);
      const planListEl = shell.shadow?.getElementById?.('snap-merge-plan-list') || shell.elBody?.querySelector?.('#snap-merge-plan-list');
      const runBtn = shell.shadow?.getElementById?.('snap-merge-run-btn') || shell.elBody?.querySelector?.('#snap-merge-run-btn');
      if (planListEl && runBtn) {
        planListEl.innerHTML = plan.candidates.length
          ? `<div class="snap-note" style="font-weight:500;color:var(--snap-ink);">将以下 ${plan.candidates.length} 个分身收纳进「${escapeHtml(keepObj?.name || '当前主人设')}」的版本库：</div>`
            + plan.candidates.map(c => `<div class="snap-note">• 「${escapeHtml(c.name)}」→ 内部版本「${escapeHtml(c.versionName)}」</div>`).join('')
          : '<div class="snap-note">请先勾选至少 1 个待合并人设（已锁定到聊天的人设暂不可合并）</div>';
        const mergeArmed = shell.isConfirmArmed('persona-merge-run');
        runBtn.disabled = !plan.candidates.length;
        runBtn.textContent = mergeArmed
          ? `再点确认收纳 ${plan.candidates.length} 个分身`
          : `收纳 ${plan.candidates.length} 个分身`;
      } else {
        preserveScrollPosition(el, () => renderUserTab(shell, state), { root: shell.elBody });
      }
      return;
    }
    if (el.id === 'snap-merge-del-old') {
      state.userMerge.deleteOld = !!el.checked;
    }
  }, { signal: ac.signal });

  async function handleGreetingLoreAction(glApplyBtn) {
    try {
      const primaryBook = state.charWorldbooks?.primary || '';
      const glIdxObj = state.greetingLoreIndex;
      if (!primaryBook || !glIdxObj?.hasAnyScheme) return;
      let targetSwipe = Number(state.greetingLoreSwipeId) || 0;
      if (glApplyBtn.hasAttribute('data-gl-apply')) {
        targetSwipe = Number(glApplyBtn.getAttribute('data-gl-apply')) || 0;
      } else if (glApplyBtn.hasAttribute('data-gl-apply-selected')) {
        const sel = shell.elToolbar?.querySelector?.('[data-gl-select]')
          || shell.elBody?.querySelector?.('[data-gl-select]');
        targetSwipe = sel ? (Number(sel.value) || 0) : targetSwipe;
      }
      const entries = await ensureBookEntries(primaryBook, true);
      const patch = computeGreetingLorePatch(glIdxObj, targetSwipe, entries);
      if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return; }
      if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」配置完全一致`, 'info'); return; }
      const res = await applyGreetingLoreSchemeLive(primaryBook, patch, state.store);
      await ensureBookEntries(primaryBook, true);
      state.greetingLoreDrift = null;
      state.dismissedGreetingLoreKey = '';
      if (state.tab === 'worldbook') renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      else if (state.tab === 'snapshots') renderSnapshotsTab(shell, state);
      shell.toast(`已同步「${patch.target.label}」：开启 ${res.enabledCount} 条 · 关闭 ${res.disabledCount} 条`, 'success');
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast(`同步世界书开关失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }

  shell.elBody.addEventListener('click', async ev => {
    try {
    const t = ev.target;

    // Worldbook author greeting lore scheme actions (home drift banner & inline controls)
    const glDismissBtn = t.closest('[data-gl-dismiss-drift]');
    if (glDismissBtn) {
      state.dismissedGreetingLoreKey = `${state.charInfo?.id || ''}::${state.greetingLoreSwipeId ?? 0}`;
      renderSnapshotsBody(shell, state);
      return;
    }
    const glApplyBtn = t.closest('[data-gl-apply], [data-gl-apply-selected], [data-gl-restore-drift]');
    if (glApplyBtn) {
      await handleGreetingLoreAction(glApplyBtn);
      return;
    }

    // --- Snapshots tab actions ---
    if (t.closest('[data-open-save-snap]')) { openSaveSnapshotSubpage(); return; }
    if (t.closest('#snap-batch-exit-btn')) {
      state.snapBatchMode = false;
      state.snapSelectedIds.clear();
      shell.clearConfirm('snap-batch-del');
      renderSnapshotsBody(shell, state);
      return;
    }
    if (t.closest('#snap-batch-all-btn')) {
      const q = state.snapSearch.toLowerCase();
      const ids = state.store.snapshots.filter(s => (!state.snapGroup || s.group === state.snapGroup) && (!q || `${s.name} ${s.group} ${s.note}`.toLowerCase().includes(q))).map(s => s.id);
      const allSel = ids.length > 0 && ids.every(id => state.snapSelectedIds.has(id));
      state.snapSelectedIds.clear();
      if (!allSel) ids.forEach(id => state.snapSelectedIds.add(id));
      renderSnapshotsBody(shell, state);
      return;
    }
    if (t.closest('#snap-batch-del-btn')) {
      if (!shell.isConfirmArmed('snap-batch-del')) {
        shell.armConfirm('snap-batch-del');
        renderSnapshotsBody(shell, state);
        return;
      }
      shell.clearConfirm('snap-batch-del');
      const delSet = new Set(state.snapSelectedIds);
      state.store.snapshots = state.store.snapshots.filter(s => !delSet.has(s.id));
      Object.keys(state.store.bindings.chats).forEach(k => {
        if (delSet.has(state.store.bindings.chats[k])) {
          delete state.store.bindings.chats[k];
          if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[k];
        }
      });
      Object.keys(state.store.bindings.characters).forEach(k => { if (delSet.has(state.store.bindings.characters[k])) delete state.store.bindings.characters[k]; });
      state.snapSelectedIds.clear();
      state.snapBatchMode = false;
      persistStore(state.store);
      shell.toast(`已删除 ${delSet.size} 份方案`, 'success');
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
    const starBtn = t.closest('[data-snap-star]');
    if (starBtn) {
      ev.stopPropagation();
      const snap = state.store.snapshots.find(s => s.id === starBtn.dataset.snapStar);
      if (snap) {
        snap.starred = !snap.starred;
        persistStore(state.store);
        const starredCount = state.store.snapshots.filter(s => s.starred).length;
        const strip = shell.elToolbar?.querySelector?.('.snap-chip-strip');
        if (strip) {
          let chip = strip.querySelector('[data-snap-group="__starred__"]');
          if (starredCount > 0) {
            if (!chip) {
              const allChip = strip.querySelector('[data-snap-group=""]');
              const html = `<button type="button" class="snap-chip snap-star-filter-chip ${state.snapGroup === '__starred__' ? 'active' : ''}" data-snap-group="__starred__">★ 收藏 ${starredCount}</button>`;
              if (allChip) allChip.insertAdjacentHTML('afterend', html);
              else strip.insertAdjacentHTML('afterbegin', html);
            } else {
              chip.textContent = `★ 收藏 ${starredCount}`;
            }
          } else if (chip) {
            if (state.snapGroup === '__starred__') {
              state.snapGroup = '';
              strip.querySelector('[data-snap-group=""]')?.classList.add('active');
            }
            chip.remove();
          }
        }
        const pinnedFirst = state.store.settings?.snapshotPinnedFirst !== false;
        if (!pinnedFirst && state.snapGroup !== '__starred__') {
          starBtn.classList.toggle('is-starred', !!snap.starred);
          starBtn.setAttribute('aria-pressed', String(!!snap.starred));
          const lbl = snap.starred ? '取消收藏' : '收藏此方案';
          starBtn.setAttribute('title', lbl);
          starBtn.setAttribute('aria-label', lbl);
          starBtn.innerHTML = snap.starred ? ICONS.starFill : ICONS.star;
        } else {
          preserveScrollPosition(starBtn, () => renderSnapshotsBody(shell, state), { root: shell.elContentScroll || shell.elBody });
        }
      }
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
    const dupBtn = t.closest('[data-snap-dup]');
    if (dupBtn) {
      const orig = state.store.snapshots.find(s => s.id === dupBtn.dataset.snapDup);
      if (orig) {
        const copy = duplicateSnapshot(orig, state.store.snapshots.map(s => s.name));
        state.store.snapshots.unshift(copy);
        persistStore(state.store);
        renderSnapshotsTab(shell, state);
        shell.toast(`已复制为新方案「${copy.name}」`, 'success');
        await openViewSnapshotSubpage(copy);
      }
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
      if (snap) openBindSnapshotSubpage(snap);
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
      Object.keys(state.store.bindings.chats).forEach(k => {
        if (state.store.bindings.chats[k] === sid) {
          delete state.store.bindings.chats[k];
          if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[k];
        }
      });
      Object.keys(state.store.bindings.characters).forEach(k => {
        if (state.store.bindings.characters[k] === sid) delete state.store.bindings.characters[k];
      });
      persistStore(state.store);
      shell.toast('已删除方案', 'success');
      renderSnapshotsTab(shell, state);
      renderFooter(shell, state);
      return;
    }

    // --- User card inline editor actions ---
    if (t.closest('#snap-p-inline-cancel')) {
      state.userInlineEditor = '';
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
      preserveScrollPosition(pvOpen, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody });
      return;
    }
    const pvClose = t.closest('[data-pv-close]');
    if (pvClose) {
      state.expandedPvIds.delete(pvClose.dataset.pvClose);
      preserveScrollPosition(pvClose, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody });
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
      state.lastPersonaOverwriteUndo = {
        avatarId: state.currentPersona.avatar_id,
        name: state.currentPersona.name || '',
        description: String(state.currentPersona.description || ''),
        lorebook: typeof state.currentPersona.lorebook === 'string' ? state.currentPersona.lorebook : '',
      };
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
        shell.toast(`放回失败：${formatUserError(err, '请稍后重试')}`, 'error');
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
        const curId = state.currentPersona?.avatar_id || '';
        const pMeta = state.store.personaMeta || {};
        const keeper = pickBestMergeKeeper(grp.items, { currentId: curId, personaMeta: pMeta });
        if (!keeper) return;
        state.userMerge.keepId = keeper.avatar_id;
        state.userMerge.activeGroupKey = grp.key || '';
        state.userMerge.activeGroupIds = grp.items.map(x => x.avatar_id);
        state.userMerge.activeGroupHits = computeMergeHitsForKeeper(state.personas, keeper.avatar_id);
        state.userMerge.query = '';
        state.userMerge.absorbIds = grp.items
          .filter(x => x.avatar_id !== keeper.avatar_id && !pMeta[x.avatar_id]?.locked && x.avatar_id !== curId)
          .map(x => x.avatar_id);
        renderUserTab(shell, state);
        const listEl = shell.shadow.getElementById('snap-merge-cand-list');
        if (listEl) listEl.scrollTop = 0;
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
        try {
          await movePersonaToTrash(state, { avatar_id: id, name: '未命名残留头像' }, { Host, persistStore });
          cleaned++;
        } catch (_) {}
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
        const trashEntry = state.store.personaTrash.find(entry => entry.id === item.trashId);
        if (trashEntry) {
          try { await restorePersonaFromTrash(state, trashEntry, { Host, persistStore }); } catch (_) {}
        } else if (item.avatarBlob) {
          try {
            await Host.createNativePersona({
              name: item.name,
              description: item.description,
              lorebook: item.lorebook,
              avatarBlob: item.avatarBlob,
              suggestedAvatarId: item.avatar_id,
            });
          } catch (_) {}
        }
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
          try {
            const archived = await movePersonaToTrash(state, c, { Host, persistStore });
            removed.push({ ...c, avatarBlob: archived.avatarBlob, trashId: archived.entry.id });
          } catch (error) {
            shell.toast(`「${c.name}」未移入回收站：${formatUserError(error, '请稍后重试')}`, 'warning');
          }
        }
      }
      state.lastPersonaMergeUndo = { keepId, previousVersions: prevVersions, removed };
      state.userMerge.absorbIds = [];
      state.userMerge.activeGroupKey = '';
      state.userMerge.activeGroupIds = [];
      state.userMerge.activeGroupHits = {};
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
      const opening = !state.expandedWbUids.has(k);
      const entries = getCachedBookEntries(state.activeBook) || [];
      const entry = entries.find(e => String(e.uid) === String(k));
      if (opening) {
        state.expandedWbUids.add(k);
        if (entry) state.wbEntryBaselines.set(k, makeWorldbookEntrySnapshot(entry));
        state.wbEntryDrafts.delete(k);
      } else {
        state.expandedWbUids.delete(k);
        state.wbEntryBaselines.delete(k);
        state.wbEntryDrafts.delete(k);
      }
      const wrap = wbOpen.closest('.snap-entry-wrap');
      if (wrap && (!opening || entry)) {
        wrap.classList.toggle('is-expanded', opening);
        wbOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
        const oldPanel = wrap.querySelector('.snap-inline-panel');
        if (oldPanel) oldPanel.remove();
        if (opening && entry) {
          const h = inspectTagHygiene(entries).byUid[String(entry.uid)];
          const warnList = h ? [
            h.unclosed.length ? `未闭合: ${h.unclosed.join(', ')}` : '',
            h.duplicateTags.length ? `重复: ${h.duplicateTags.join(', ')}` : '',
          ].filter(Boolean) : [];
          wrap.insertAdjacentHTML('beforeend', buildWorldbookInlinePanelHtml(entry, warnList, k));
          const ta = wrap.querySelector('.snap-inline-panel textarea');
          if (ta) ta.scrollTop = 0;
        }
      } else {
        preserveScrollPosition(wbOpen, () => renderWorldbookBody(shell, state, entries), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const wbToggle = t.closest('[data-wb-toggle]');
    if (wbToggle && state.activeBook) {
      const k = wbToggle.dataset.wbToggle;
      const on = wbToggle.getAttribute('aria-checked') !== 'true';
      await Host.toggleWorldbookEntry(state.activeBook, k, on);
      await ensureBookEntries(state.activeBook, true);
      const entries = getCachedBookEntries(state.activeBook) || [];
      if (state.wbOnlyOn && !on) {
        preserveScrollPosition(wbToggle, () => renderWorldbookTab(shell, state, entries), { root: shell.shadow || shell.elBody });
      } else {
        wbToggle.setAttribute('aria-checked', on ? 'true' : 'false');
        wbToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
        const onCount = entries.filter(e => e.enabled).length;
        const onlyOnBtn = shell.shadow.getElementById('snap-wb-onlyon-btn');
        if (onlyOnBtn && state.wbOnlyOn) onlyOnBtn.textContent = `已开 ${onCount}`;
      }
      return;
    }
    const wbTall = t.closest('[data-wb-tall]');
    if (wbTall) {
      const k = wbTall.dataset.wbTall;
      const ta = shell.shadow.querySelector(`[data-wb-content="${escAttr(k)}"]`);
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
      const val = shell.shadow.querySelector(`[data-wb-content="${escAttr(k)}"]`)?.value ?? '';
      await copyTextSafe(val, shell.toast);
      return;
    }
    const wbClose = t.closest('[data-wb-close]');
    if (wbClose) {
      const k = wbClose.dataset.wbClose;
      state.expandedWbUids.delete(k);
      state.wbEntryBaselines.delete(k);
      state.wbEntryDrafts.delete(k);
      const wrap = wbClose.closest('.snap-entry-wrap');
      if (wrap) {
        wrap.classList.remove('is-expanded');
        wrap.querySelector('[data-wb-open]')?.setAttribute('aria-expanded', 'false');
        wrap.querySelector('.snap-inline-panel')?.remove();
      } else {
        preserveScrollPosition(wbClose, () => renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const wbDiscard = t.closest('[data-wb-discard]');
    if (wbDiscard) {
      const k = wbDiscard.dataset.wbDiscard;
      state.wbEntryDrafts.delete(k);
      preserveScrollPosition(wbDiscard, () => renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []), { root: shell.shadow || shell.elBody });
      return;
    }
    const wbSave = t.closest('[data-wb-save]');
    if (wbSave && state.activeBook) {
      const k = wbSave.dataset.wbSave;
      const name = shell.shadow.querySelector(`[data-wb-name="${escAttr(k)}"]`)?.value ?? '';
      const strategyType = shell.shadow.querySelector(`[data-wb-strategy="${escAttr(k)}"]`)?.value || 'constant';
      const content = shell.shadow.querySelector(`[data-wb-content="${escAttr(k)}"]`)?.value ?? '';
      const rawKeys = shell.shadow.querySelector(`[data-wb-keys="${escAttr(k)}"]`)?.value ?? '';
      const keys = rawKeys.split(',').map(x => x.trim()).filter(Boolean);
      const posVal = Number(shell.shadow.querySelector(`[data-wb-pos="${escAttr(k)}"]`)?.value);
      const depthVal = Number(shell.shadow.querySelector(`[data-wb-depth="${escAttr(k)}"]`)?.value);
      await Host.updateWorldbookEntry(state.activeBook, k, name, content, strategyType, {
        keys,
        position: Number.isInteger(posVal) && posVal >= 0 ? posVal : undefined,
        depth: Number.isInteger(depthVal) && depthVal >= 0 ? depthVal : undefined,
      });
      await ensureBookEntries(state.activeBook, true);
      const freshEntry = (getCachedBookEntries(state.activeBook) || []).find(e => String(e.uid) === String(k));
      if (freshEntry) state.wbEntryBaselines.set(k, makeWorldbookEntrySnapshot(freshEntry));
      else state.wbEntryBaselines.delete(k);
      state.wbEntryDrafts.delete(k);
      preserveScrollPosition(wbSave, () => renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []), { root: shell.shadow || shell.elBody });
      shell.toast('已保存世界书条目', 'success');
      return;
    }

    // --- Preset tab actions ---
    const syncPresetToolbarCountersInPlace = () => {
      const dirtyCount = Math.max(0, Number(state.presetDirtyCount) || 0);
      const saveBtn = shell.shadow.getElementById('snap-pr-save-preset-btn');
      if (saveBtn) {
        saveBtn.classList.toggle('primary', dirtyCount > 0);
        saveBtn.textContent = dirtyCount > 0 ? `更新预设 · ${dirtyCount}` : '更新预设';
      }
      const onCount = (state.livePresetNorm?.prompts || []).filter(p => p.enabled).length;
      const onlyOnBtn = shell.shadow.getElementById('snap-pr-onlyon-btn');
      if (onlyOnBtn && state.presetOnlyOn) onlyOnBtn.textContent = `已开 ${onCount}`;
      const foldAllBtn = shell.shadow.getElementById('snap-pr-fold-all-btn');
      if (foldAllBtn) {
        const anyExpanded = visiblePresetGroupNodes(state).some(n => !presetNodeCollapsed(state, n));
        const lbl = foldAllBtn.querySelector('span:last-child');
        if (lbl) lbl.textContent = anyExpanded ? '全部折叠' : '全部展开';
      }
    };
    const syncPresetGroupHeaderInPlace = gid => {
      const escGid = escAttr(gid);
      const groupBox = shell.elBody?.querySelector?.(`.snap-group-box[data-group-id="${escGid}"]`);
      const node = visiblePresetGroupNodes(state).find(n => n.group.id === gid);
      if (!groupBox || !node) return;
      const g = node.group;
      const groupOn = g.managedByMembers ? (node.totalCount > 0 && node.enabledCount === node.totalCount) : !!g.enabled;
      groupBox.classList.toggle('is-disabled', !g.enabled);
      const badge = groupBox.querySelector(`[data-prg-count="${escGid}"]`);
      if (badge) {
        badge.textContent = `${node.enabledCount}/${node.totalCount}`;
        badge.classList.toggle('accent', groupOn);
      }
      const sw = groupBox.querySelector(`[data-prg-toggle="${escGid}"]`);
      if (sw) sw.setAttribute('aria-checked', groupOn ? 'true' : 'false');
    };

    const prUseBtn = t.closest('#snap-pr-use-btn');
    if (prUseBtn) {
      if (!shell.isConfirmArmed('preset-switch')) {
        shell.armConfirm('preset-switch');
        preserveScrollPosition(prUseBtn, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      shell.clearConfirm('preset-switch');
      await Host.selectPresetByName(state.viewPresetName);
      state.viewPresetName = '';
      state.presetDirtyCount = 0;
      state.presetEntryBaselines.clear();
      state.presetEntryDrafts.clear();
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
      const nextCollapsed = !curCollapsed;
      state.presetFoldState[key] = nextCollapsed;
      const groupBox = prgFold.closest('.snap-group-box');
      const itemsEl = groupBox?.querySelector?.('.snap-group-items');
      if (groupBox && (nextCollapsed || (itemsEl && itemsEl.children.length > 0))) {
        groupBox.classList.toggle('is-collapsed', nextCollapsed);
        prgFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        syncPresetToolbarCountersInPlace();
      } else {
        preserveScrollPosition(prgFold, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const prgToggle = t.closest('[data-prg-toggle]');
    if (prgToggle) {
      const gid = prgToggle.dataset.prgToggle;
      const on = prgToggle.getAttribute('aria-checked') !== 'true';
      const managedByMembers = !!state.livePresetNorm.groupsById[gid]?.managedByMembers;
      if (managedByMembers) {
        const members = state.livePresetNorm.prompts.filter(prompt => state.livePresetNorm.promptGroupMap[prompt.id] === gid);
        await Host.batchTogglePresetStates(Object.fromEntries(members.map(prompt => [prompt.id, on])), {});
        state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + 1;
      } else {
        const res = await Host.togglePresetGroup(gid, on);
        if (res?.persisted) state.presetDirtyCount = 0;
        else state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + 1;
      }
      syncPresetViewData();
      if (state.presetOnlyOn) {
        preserveScrollPosition(prgToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
      } else {
        const groupBox = prgToggle.closest('.snap-group-box');
        if (groupBox) {
          syncPresetGroupHeaderInPlace(gid);
          if (managedByMembers) {
            groupBox.querySelectorAll('[data-pr-toggle]').forEach(sw => {
              sw.setAttribute('aria-checked', on ? 'true' : 'false');
              sw.closest('.snap-entry-row')?.classList.toggle('is-on', on);
            });
          }
          syncPresetToolbarCountersInPlace();
        } else {
          preserveScrollPosition(prgToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        }
      }
      return;
    }
    const prOpen = t.closest('[data-pr-open]');
    if (prOpen) {
      const pid = prOpen.dataset.prOpen;
      const opening = !state.expandedPresetIds.has(pid);
      const prompt = (state.livePresetNorm?.prompts || []).find(p => p.id === pid);
      if (opening) {
        state.expandedPresetIds.add(pid);
        if (prompt) state.presetEntryBaselines.set(pid, makePresetPromptSnapshot(prompt));
        state.presetEntryDrafts.delete(pid);
      } else {
        state.expandedPresetIds.delete(pid);
        state.presetEntryBaselines.delete(pid);
        state.presetEntryDrafts.delete(pid);
      }
      const wrap = prOpen.closest('.snap-entry-wrap');
      if (wrap && (!opening || prompt)) {
        wrap.classList.toggle('is-expanded', opening);
        prOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
        const oldPanel = wrap.querySelector('.snap-inline-panel');
        if (oldPanel) oldPanel.remove();
        if (opening && prompt) {
          wrap.insertAdjacentHTML('beforeend', buildPresetInlinePanelHtml(state, prompt));
          const ta = wrap.querySelector(`[data-pr-content="${escAttr(pid)}"]`);
          if (ta) ta.scrollTop = 0;
        }
      } else {
        preserveScrollPosition(prOpen, () => renderPresetBody(shell, state), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const prToggle = t.closest('[data-pr-toggle]');
    if (prToggle) {
      const pid = prToggle.dataset.prToggle;
      const on = prToggle.getAttribute('aria-checked') !== 'true';
      await Host.togglePresetPrompt(pid, on);
      state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + 1;
      syncPresetViewData();
      if (state.presetOnlyOn && !on) {
        preserveScrollPosition(prToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
      } else {
        prToggle.setAttribute('aria-checked', on ? 'true' : 'false');
        prToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
        const gid = state.livePresetNorm?.promptGroupMap?.[pid];
        if (gid) syncPresetGroupHeaderInPlace(gid);
        syncPresetToolbarCountersInPlace();
      }
      return;
    }
    const prCopy = t.closest('[data-pr-copy]');
    if (prCopy) {
      const pid = prCopy.dataset.prCopy;
      const val = shell.shadow.querySelector(`[data-pr-content="${escAttr(pid)}"]`)?.value ?? '';
      await copyTextSafe(val, shell.toast);
      return;
    }
    const prClose = t.closest('[data-pr-close]');
    if (prClose) {
      const pid = prClose.dataset.prClose;
      state.expandedPresetIds.delete(pid);
      state.presetEntryBaselines.delete(pid);
      state.presetEntryDrafts.delete(pid);
      const wrap = prClose.closest('.snap-entry-wrap');
      if (wrap) {
        wrap.classList.remove('is-expanded');
        wrap.querySelector('[data-pr-open]')?.setAttribute('aria-expanded', 'false');
        wrap.querySelector('.snap-inline-panel')?.remove();
      } else {
        preserveScrollPosition(prClose, () => renderPresetBody(shell, state), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const prDiscard = t.closest('[data-pr-discard]');
    if (prDiscard) {
      const pid = prDiscard.dataset.prDiscard;
      state.presetEntryDrafts.delete(pid);
      preserveScrollPosition(prDiscard, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
      return;
    }
    const prSave = t.closest('[data-pr-save]');
    if (prSave) {
      const pid = prSave.dataset.prSave;
      const name = shell.shadow.querySelector(`[data-pr-name="${escAttr(pid)}"]`)?.value ?? '';
      const content = shell.shadow.querySelector(`[data-pr-content="${escAttr(pid)}"]`)?.value ?? '';
      const role = shell.shadow.querySelector(`[data-pr-role="${escAttr(pid)}"]`)?.value || undefined;
      const saveRes = await Host.updatePresetPrompt(pid, name, content, role);
      syncPresetViewData();
      const freshPrompt = (state.livePresetNorm?.prompts || []).find(p => p.id === pid);
      if (freshPrompt) state.presetEntryBaselines.set(pid, makePresetPromptSnapshot(freshPrompt));
      else state.presetEntryBaselines.set(pid, makePresetPromptSnapshot({ name, role, content }));
      state.presetEntryDrafts.delete(pid);
      if (saveRes?.persisted !== false) {
        state.presetDirtyCount = 0;
        preserveScrollPosition(prSave, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        shell.toast('已保存到当前预设', 'success');
      } else {
        state.presetDirtyCount = (Number(state.presetDirtyCount) || 0) + 1;
        preserveScrollPosition(prSave, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        shell.toast(`已更新当前会话，写入预设文件失败：${saveRes.error || '未知错误'}`, 'warning');
      }
      return;
    }

    // --- Regex tab actions ---
    const syncRegexCountersInPlace = groupBox => {
      const list = state.regexList || [];
      const onCount = list.filter(r => r.enabled).length;
      const totalBadge = shell.shadow.getElementById('snap-rg-total-badge');
      if (totalBadge) totalBadge.textContent = `${onCount}/${list.length}`;
      if (groupBox) {
        const gid = groupBox.dataset.groupId;
        const escGid = escAttr(gid);
        const rows = Array.from(groupBox.querySelectorAll('[data-rg-toggle]'));
        const gOn = rows.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
        const gAllOn = rows.length > 0 && gOn === rows.length;
        const badge = groupBox.querySelector(`[data-rg-group-count="${escGid}"]`);
        if (badge) {
          badge.textContent = `${gOn}/${rows.length}`;
          badge.classList.toggle('accent', gAllOn);
        }
        const gSw = groupBox.querySelector(`[data-rg-group-toggle="${escGid}"]`);
        if (gSw) gSw.setAttribute('aria-checked', gAllOn ? 'true' : 'false');
      }
    };
    const rgOpen = t.closest('[data-rg-open]');
    if (rgOpen) {
      const rid = rgOpen.dataset.rgOpen;
      const opening = !state.expandedRegexIds.has(rid);
      if (opening) state.expandedRegexIds.add(rid);
      else state.expandedRegexIds.delete(rid);
      const wrap = rgOpen.closest('.snap-entry-wrap');
      const r = (state.regexList || []).find(x => x.id === rid);
      if (wrap && (!opening || r)) {
        wrap.classList.toggle('is-expanded', opening);
        rgOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
        const oldPanel = wrap.querySelector('.snap-inline-panel');
        if (oldPanel) oldPanel.remove();
        if (opening && r) {
          wrap.insertAdjacentHTML('beforeend', buildRegexInlinePanelHtml(r));
        }
      } else {
        preserveScrollPosition(rgOpen, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const rgToggle = t.closest('[data-rg-toggle]');
    if (rgToggle) {
      const rid = rgToggle.dataset.rgToggle;
      const on = rgToggle.getAttribute('aria-checked') !== 'true';
      await Host.toggleRegex(state.regexScope, rid, on);
      state.regexList = await Host.getRegexes(state.regexScope);
      if (state.regexOnlyOn && !on) {
        preserveScrollPosition(rgToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
      } else {
        rgToggle.setAttribute('aria-checked', on ? 'true' : 'false');
        rgToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
        syncRegexCountersInPlace(rgToggle.closest('.snap-group-box'));
      }
      return;
    }
    const rgGroupFold = t.closest('[data-rg-group-fold]');
    if (rgGroupFold) {
      const key = `${state.regexScope}:${rgGroupFold.dataset.rgGroupFold}`;
      const nextCollapsed = rgGroupFold.getAttribute('aria-expanded') === 'true';
      state.regexGroupCollapsed[key] = nextCollapsed;
      const groupBox = rgGroupFold.closest('.snap-group-box');
      const itemsEl = groupBox?.querySelector?.('.snap-group-items');
      if (groupBox && (nextCollapsed || (itemsEl && itemsEl.children.length > 0))) {
        groupBox.classList.toggle('is-collapsed', nextCollapsed);
        rgGroupFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
      } else {
        preserveScrollPosition(rgGroupFold, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
      }
      return;
    }
    const rgGroupToggle = t.closest('[data-rg-group-toggle]');
    if (rgGroupToggle) {
      const groupId = rgGroupToggle.dataset.rgGroupToggle;
      const definition = getRegexGroupDefinition(state.regexScope, state.loadedPresetName, state.regexList);
      if (!definition) return;
      const groupScripts = (state.regexList || []).filter(script => isRegexScriptInGroup(script, definition, groupId));
      const enabled = !groupScripts.every(script => script.enabled);
      await Host.batchToggleRegexes(state.regexScope, Object.fromEntries(groupScripts.map(script => [script.id, enabled])));
      state.regexList = await Host.getRegexes(state.regexScope);
      if (state.regexOnlyOn) {
        preserveScrollPosition(rgGroupToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
      } else {
        const groupBox = rgGroupToggle.closest('.snap-group-box');
        if (groupBox) {
          groupBox.querySelectorAll('[data-rg-toggle]').forEach(sw => {
            sw.setAttribute('aria-checked', enabled ? 'true' : 'false');
            sw.closest('.snap-entry-row')?.classList.toggle('is-on', enabled);
          });
          syncRegexCountersInPlace(groupBox);
        } else {
          preserveScrollPosition(rgGroupToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
        }
      }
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
      const rid = rgClose.dataset.rgClose;
      state.expandedRegexIds.delete(rid);
      const wrap = rgClose.closest('.snap-entry-wrap');
      if (wrap) {
        wrap.classList.remove('is-expanded');
        wrap.querySelector('[data-rg-open]')?.setAttribute('aria-expanded', 'false');
        wrap.querySelector('.snap-inline-panel')?.remove();
      } else {
        preserveScrollPosition(rgClose, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
      }
    }
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast?.(`操作失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }, { signal: ac.signal });

  // =========================
  // Subpage Events (Delegated)
  // =========================

  function syncSubpageDraftText(el) {
    const d = shell.getSubpage();
    if (!d) return;
    if (d.type === 'saveSnapshot') {
      if (el.id === 'snap-ss-name') d.name = el.value;
      else if (el.id === 'snap-ss-group') {
        d.group = el.value;
        shell.elSubBody.querySelectorAll('[data-ss-pick-group]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.ssPickGroup === d.group.trim());
        });
      }
      else if (el.id === 'snap-ss-note') d.note = el.value;
    } else if (d.type === 'editSnapshotMeta') {
      if (el.id === 'snap-em-name') d.name = el.value;
      else if (el.id === 'snap-em-group') {
        d.group = el.value;
        const cleanGrp = d.group.trim();
        shell.elSubBody.querySelectorAll('[data-em-pick-group]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.emPickGroup === cleanGrp);
        });
      }
      else if (el.id === 'snap-em-note') d.note = el.value;
    } else if (d.type === 'viewSnapshot' && d.draft) {
      if (el.id === 'snap-vs-cv-name' || el.id === 'snap-vs-cv-desc' || el.id === 'snap-vs-cv-pers' || el.id === 'snap-vs-cv-scen') {
        if (!d.draft.charVersion) d.draft.charVersion = { id: '', name: '自定义设定', description: '', personality: '', scenario: '' };
        if (el.id === 'snap-vs-cv-name') d.draft.charVersion.name = el.value;
        if (el.id === 'snap-vs-cv-desc') d.draft.charVersion.description = el.value;
        if (el.id === 'snap-vs-cv-pers') d.draft.charVersion.personality = el.value;
        if (el.id === 'snap-vs-cv-scen') d.draft.charVersion.scenario = el.value;
        d.draft.scope.charVersion = true;
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
      } else if (el.id === 'snap-vs-persona-name' || el.id === 'snap-vs-persona-desc') {
        if (!d.draft.persona) d.draft.persona = { avatarId: '', name: '', description: '', lorebook: '' };
        if (el.id === 'snap-vs-persona-name') d.draft.persona.name = el.value;
        if (el.id === 'snap-vs-persona-desc') d.draft.persona.description = el.value;
        d.draft.scope.persona = true;
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
      }
    }
  }

  function addCustomSceneTagFromInput(d) {
    const inp = shell.shadow.getElementById('snap-ss-new-scene-input');
    const raw = String(inp?.value || '').trim().slice(0, 16);
    if (!raw) {
      d.addingSceneTag = false;
      renderSaveSnapshotSceneTags(shell, state, d);
      return;
    }
    const existing = Array.isArray(state.store.settings.customSceneTags) ? state.store.settings.customSceneTags : [];
    const customTags = existing.includes(raw) ? existing : [...existing, raw].slice(0, 30);
    state.store.settings.customSceneTags = customTags;
    d.addingSceneTag = false;
    persistStore(state.store);
    renderSaveSnapshotSceneTags(shell, state, d);
    shell.toast(`已添加场景标签「${raw}」`, 'success');
  }

  shell.elSubpage.addEventListener('keydown', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'saveSnapshot') return;
    if (ev.target?.id === 'snap-ss-new-scene-input' && !isEventComposing(ev, subpageComposing)) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addCustomSceneTagFromInput(d);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        d.addingSceneTag = false;
        renderSaveSnapshotSceneTags(shell, state, d);
      }
    }
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('compositionstart', ev => {
    if (ev.target) subpageComposing.add(ev.target);
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('compositionend', ev => {
    if (ev.target) subpageComposing.delete(ev.target);
    syncSubpageDraftText(ev.target);
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('input', ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;
    if (isEventComposing(ev, subpageComposing)) return;

    // Appearance real-time sliders & custom ambient swatch (no full re-render for silky drag!)
    if (d.type === 'appearance') {
      const skin = sanitizeSkinSettings(state.store.settings.skin);
      let changed = false;
      if (el.id === 'snap-skin-ambient-custom') {
        skin.ambientColor = el.value;
        skin.useAmbientEngine = true;
        const lbl = shell.shadow.getElementById('snap-skin-ambient-label');
        const matched = AMBIENT_SWATCHES.find(sw => sw.hex === String(el.value || '').toLowerCase());
        if (lbl) lbl.textContent = matched ? matched.label : '自定义';
        shell.elSubBody.querySelectorAll('[data-skin-ambient]').forEach(btn => {
          btn.classList.remove('active');
          btn.setAttribute('aria-pressed', 'false');
        });
        const customWrap = el.closest?.('.snap-swatch-custom');
        if (customWrap) customWrap.classList.add('active');
        changed = true;
      } else if (el.id === 'snap-skin-opacity') {
        skin.opacity = Number(el.value);
        skin.useAmbientEngine = true;
        const pct = Math.max(0, Math.min(100, Math.round(((Number(el.value) - 15) / 85) * 100)));
        el.style.setProperty('--range-pct', `${pct}%`);
        const lbl = shell.shadow.getElementById('snap-skin-opacity-val');
        if (lbl) lbl.textContent = `${el.value}%`;
        changed = true;
      } else if (el.id === 'snap-skin-blur') {
        skin.blur = Number(el.value);
        skin.useAmbientEngine = true;
        const pct = Math.max(0, Math.min(100, Math.round((Number(el.value) / 40) * 100)));
        el.style.setProperty('--range-pct', `${pct}%`);
        const lbl = shell.shadow.getElementById('snap-skin-blur-val');
        if (lbl) lbl.textContent = `${el.value}px`;
        changed = true;
      } else {
        syncSubpageDraftText(el);
      }
      if (changed) {
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
      }
      return;
    }

    syncSubpageDraftText(el);
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('change', async ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;

    if (d.type === 'saveSnapshot') {
      if (el.id === 'snap-ss-avatar-char-file' || el.id === 'snap-ss-avatar-user-file') {
        const slot = el.id === 'snap-ss-avatar-char-file' ? 'char' : 'user';
        const file = el.files?.[0];
        el.value = '';
        if (!file) return;
        try {
          const blob = await openAvatarCropper(shell, file, {
            aspect: slot === 'char' ? '2:3' : '1:1',
            allowAspectSwitch: true,
            title: slot === 'char' ? '裁剪 Char 专属头像' : '裁剪 User 专属头像',
            signal: ac.signal,
          });
          if (!blob || shell.getSubpage() !== d) return;
          const wid = uid('aw');
          const blobKey = `wardrobe:${wid}`;
          await saveMediaBlob(blobKey, blob);
          const name = String(file.name || (slot === 'char' ? 'Char 头像' : 'User 头像')).replace(/\.[^/.]+$/, '').slice(0, 40);
          state.store.avatarWardrobe = state.store.avatarWardrobe || [];
          state.store.avatarWardrobe.unshift({ id: wid, target: slot, name, blobKey, createdAt: Date.now() });
          d.avatars = { ...(d.avatars || {}), [slot]: { wardrobeId: wid, blobKey, name } };
          d.scope.avatars = true;
          persistStore(state.store);
          renderSubpage();
          shell.toast(`已设置${slot === 'char' ? '角色' : '用户'}专属临时头像`, 'success');
        } catch (err) {
          shell.toast(`头像裁剪失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        return;
      }
      if (el.dataset.ssScope) {
        const key = el.dataset.ssScope;
        const checked = !!el.checked;
        d.scope[key] = checked;
        if (key === 'charWorldbooks' || key === 'globalWorldbooks' || key === 'worldbooks') {
          const { charBooks, globalBooks } = getLiveCategoryBooks();
          const set = new Set(d.selectedBooks || []);
          if (key === 'charWorldbooks') {
            charBooks.forEach(bk => { if (checked) set.add(bk); else set.delete(bk); });
          } else if (key === 'globalWorldbooks') {
            globalBooks.forEach(bk => { if (checked) set.add(bk); else set.delete(bk); });
          }
          d.selectedBooks = Array.from(set);
          d.scope.worldbooks = !!(d.scope.charWorldbooks || d.scope.globalWorldbooks);
          if (!d.bindModeTouched) d.bindMode = computeSuggestedBindMode(state, d);
          renderSubpage();
          return;
        }
        if (key === 'theme' || key === 'background' || key === 'avatars') {
          renderSubpage();
          if (key === 'avatars' && checked && !d.avatars?.char && !d.avatars?.user) {
            openSaveAvatarModal(d);
          }
          return;
        }
        const label = el.closest?.('.snap-scope-tile, .snap-micro-chip');
        if (label) {
          label.classList.toggle(label.classList.contains('snap-scope-tile') ? 'is-checked' : 'active', checked);
        }
        if (key === 'charVersion') syncSaveBindModeUi(d);
        return;
      }
      if (el.dataset.ssBook) {
        const bk = el.dataset.ssBook;
        if (el.checked && !d.selectedBooks.includes(bk)) d.selectedBooks.push(bk);
        if (!el.checked) d.selectedBooks = d.selectedBooks.filter(x => x !== bk);
        const cntEl = shell.shadow.getElementById('snap-ss-book-count');
        if (cntEl) cntEl.textContent = `已选 ${d.selectedBooks.length}`;
        // Sync duplicate checkboxes when a book appears in multiple groups (e.g., Mounted + Character).
        shell.elSubBody.querySelectorAll('[data-ss-book]').forEach(cb => {
          if (cb.dataset.ssBook === bk) cb.checked = !!el.checked;
        });
        syncSaveBindModeUi(d);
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

    if (d.type === 'charDiff') {
      if (el.id === 'snap-cd-left') { d.leftId = el.value; renderSubpage(); return; }
      if (el.id === 'snap-cd-right') { d.rightId = el.value; renderSubpage(); return; }
    }
    if (d.type === 'appearance' && el.id === 'snap-brand-icon-file' && el.files?.[0]) {
      try {
        await saveCustomBrandIconFile(el.files[0]);
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.brandIconId = 'custom';
        state.store.settings.skin = skin;
        state.store.settings.showHeaderCat = true;
        persistStore(state.store);
        applySkinNow();
        renderHeader(shell, state);
        renderSubpage();
        shell.toast('已上传自定义图标并同步到顶栏与悬浮球', 'success');
      } catch (err) {
        console.error('[Chrono]', err);
        shell.toast(`上传图标失败：${formatUserError(err, '请换一张 PNG/WebP/JPG 图片')}`, 'error');
      }
      el.value = '';
      return;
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
      if (el.id === 'snap-eco-wb-source') {
        state.store.settings.ecosystem = { ...(state.store.settings.ecosystem || {}), wbSource: el.value };
        persistStore(state.store);
        shell.toast('已更新世界书分组来源偏好', 'success');
        return;
      }
      if (el.id === 'snap-eco-theme-source') {
        state.store.settings.ecosystem = { ...(state.store.settings.ecosystem || {}), themeSource: el.value };
        persistStore(state.store);
        shell.toast('已更新美化主题分组来源偏好', 'success');
        return;
      }
      if (el.id === 'snap-import-store-file' && el.files?.[0]) {
        try {
          const file = el.files[0];
          const text = await file.text();
          const inspected = inspectImportJson(text);
          shell.openSubpage({
            type: 'importBackupPreview',
            fileName: file.name || '备份文件.json',
            imported: inspected.store,
            meta: inspected.meta,
            mode: 'merge',
          });
          renderSubpage();
        } catch (err) {
          shell.toast(`导入失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        el.value = '';
      }
    }
  }, { signal: ac.signal });

  shell.elSubpage.addEventListener('click', async ev => {
    try {
    const t = ev.target;
    if (t.closest('#snap-sub-close-btn')) {
      closeDrawer();
      return;
    }
    const d = shell.getSubpage();
    if (!d) return;

    if (t.closest('#snap-sub-back-btn') || t.closest('#snap-sub-cancel-btn')) {
      if (d.type === 'viewSnapshot' && (d.subTab === 'charver' || d.subTab === 'persona') && t.closest('#snap-sub-back-btn')) {
        d.subTab = 'overview';
        d._tabBack = '';
        renderSubpage();
        if (shell.elSubBody) shell.elSubBody.scrollTop = 0;
        return;
      }
      if (d.type === 'viewSnapshot' && d.subTab && d.subTab !== 'overview' && d._tabBack === 'overview' && t.closest('#snap-sub-back-btn')) {
        d.subTab = 'overview';
        d._tabBack = '';
        renderSubpage();
        return;
      }
      if (t.closest('#snap-sub-back-btn') && (d.type === 'editPersona' || d.type === 'createPersona' || d.type === 'editSnapshotMeta' || d.type === 'saveSnapshot') && d.dirty) {
        const guardKey = `sub-back-dirty:${d.type}`;
        if (!shell.isConfirmArmed(guardKey)) {
          shell.armConfirm(guardKey, null, 3500);
          shell.toast('有未保存修改，再点一次返回放弃', 'warning');
          return;
        }
        shell.clearConfirm(guardKey);
      }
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
      if (fillBtn) {
        d.name = fillBtn.dataset.ssFillName;
        const nameInp = shell.shadow.getElementById('snap-ss-name');
        if (nameInp) nameInp.value = d.name;
        renderSaveSnapshotSceneTags(shell, state, d);
        return;
      }
      const pickGroupBtn = t.closest('[data-ss-pick-group]');
      if (pickGroupBtn) {
        const picked = pickGroupBtn.dataset.ssPickGroup || '';
        d.group = picked;
        const grpInp = shell.shadow.getElementById('snap-ss-group');
        if (grpInp) grpInp.value = picked;
        shell.elSubBody.querySelectorAll('[data-ss-pick-group]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.ssPickGroup === picked);
        });
        return;
      }
      const rtBtn = t.closest('[data-ss-route]');
      if (rtBtn) {
        const customTags = Array.isArray(state.store.settings.customSceneTags) ? state.store.settings.customSceneTags : [];
        const cur = splitSnapshotRoute(d.name || '', customTags);
        const nextRt = rtBtn.dataset.ssRoute;
        d.name = nameWithSnapshotRoute(cur.base, cur.route === nextRt ? '' : nextRt);
        const nameInp = shell.shadow.getElementById('snap-ss-name');
        if (nameInp) nameInp.value = d.name;
        renderSaveSnapshotSceneTags(shell, state, d);
        return;
      }
      if (t.closest('#snap-ss-add-scene-btn')) {
        d.addingSceneTag = true;
        renderSaveSnapshotSceneTags(shell, state, d);
        if (window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-ss-new-scene-input')?.focus({ preventScroll: true });
        return;
      }
      if (t.closest('#snap-ss-new-scene-cancel')) {
        d.addingSceneTag = false;
        renderSaveSnapshotSceneTags(shell, state, d);
        return;
      }
      if (t.closest('#snap-ss-new-scene-ok')) {
        addCustomSceneTagFromInput(d);
        return;
      }
      const delSceneBtn = t.closest('[data-ss-del-scene-tag]');
      if (delSceneBtn) {
        const targetTag = delSceneBtn.dataset.ssDelSceneTag;
        const curTags = Array.isArray(state.store.settings.customSceneTags) ? state.store.settings.customSceneTags : [];
        state.store.settings.customSceneTags = curTags.filter(x => x !== targetTag);
        persistStore(state.store);
        renderSaveSnapshotSceneTags(shell, state, d);
        shell.toast(`已移除标签「${targetTag}」`, 'success');
        return;
      }
      const wbFilterBtn = t.closest('[data-ss-book-filter]');
      if (wbFilterBtn) {
        d.bookFilter = wbFilterBtn.dataset.ssBookFilter || '';
        d.bookGroupPages = {};
        if (d.bookFilter) {
          if (!d.bookGroupOpen || typeof d.bookGroupOpen !== 'object') d.bookGroupOpen = {};
          d.bookGroupOpen[d.bookFilter] = true;
        }
        shell.elSubBody.querySelectorAll('[data-ss-book-filter]').forEach(b => {
          b.classList.toggle('active', b.dataset.ssBookFilter === d.bookFilter);
        });
        renderSaveSnapshotBookList(shell, state, d);
        return;
      }
      const wbExpBtn = t.closest('[data-ss-wb-expand]');
      if (wbExpBtn) {
        const bk = wbExpBtn.dataset.ssWbExpand;
        if (!(d.expandedWbBooks instanceof Set)) d.expandedWbBooks = new Set();
        if (d.expandedWbBooks.has(bk)) {
          d.expandedWbBooks.delete(bk);
          renderSaveSnapshotBookList(shell, state, d);
        } else {
          d.expandedWbBooks.add(bk);
          renderSaveSnapshotBookList(shell, state, d);
          if (!getCachedBookEntries(bk)) {
            await ensureBookEntries(bk, false);
            if (shell.getSubpage() === d) renderSaveSnapshotBookList(shell, state, d);
          }
        }
        return;
      }
      const wbEntrySw = t.closest('[data-ss-wb-entry-uid]');
      if (wbEntrySw) {
        const bk = wbEntrySw.dataset.ssWbEntryBook;
        const entryUid = wbEntrySw.dataset.ssWbEntryUid;
        const prevOn = wbEntrySw.getAttribute('aria-checked') === 'true';
        const nextOn = !prevOn;
        const applyLocalEntryState = (isOn) => {
          shell.elSubBody.querySelectorAll('[data-ss-wb-entry-uid]').forEach(sw => {
            if (sw.dataset.ssWbEntryBook === bk && sw.dataset.ssWbEntryUid === entryUid) {
              sw.setAttribute('aria-checked', String(isOn));
            }
          });
          const cached = state.bookEntriesCache.get(bk);
          if (Array.isArray(cached)) {
            const targetEntry = cached.find(e => String(e.uid) === String(entryUid));
            if (targetEntry) targetEntry.enabled = isOn;
            const onCnt = cached.filter(e => e.enabled !== false).length;
            const countText = `已开 ${onCnt}/${cached.length}`;
            shell.elSubBody.querySelectorAll('[data-ss-wb-book-wrap]').forEach(wrap => {
              if (wrap.dataset.ssWbBookWrap !== bk) return;
              const subEl = wrap.querySelector('.snap-ss-wb-sub');
              if (subEl) {
                const raw = subEl.textContent || '';
                subEl.textContent = /已开\s+\d+\/\d+/.test(raw)
                  ? raw.replace(/已开\s+\d+\/\d+/, countText)
                  : (raw ? `${raw} · ${countText}` : countText);
              }
            });
          }
        };
        applyLocalEntryState(nextOn);
        try {
          await Host.toggleWorldbookEntry(bk, entryUid, nextOn);
        } catch (err) {
          applyLocalEntryState(prevOn);
          shell.toast(`切换条目失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        return;
      }
      const wbGroupFold = t.closest('[data-ss-wb-group-fold]');
      if (wbGroupFold) {
        const gid = wbGroupFold.dataset.ssWbGroupFold;
        if (!d.bookGroupOpen || typeof d.bookGroupOpen !== 'object') d.bookGroupOpen = { __mounted__: true };
        const autoExpandAll = !!(d.bookQuery && d.bookQuery.trim()) || !!d.bookFilter;
        const hasExplicit = Object.prototype.hasOwnProperty.call(d.bookGroupOpen, gid);
        const curOpen = hasExplicit ? !!d.bookGroupOpen[gid] : (autoExpandAll || gid === '__mounted__');
        d.bookGroupOpen[gid] = !curOpen;
        renderSaveSnapshotBookList(shell, state, d);
        return;
      }
      const openSaveThemePicker = () => {
        const themes = listInstalledThemes();
        openThemePickerModal(shell, {
          themes,
          selectedName: d.theme || getCurrentHostTheme(),
          currentHostTheme: getCurrentHostTheme(),
          title: '选择酒馆主题',
          themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
          onSelect: name => {
            d.theme = name || '';
            if (name) d.scope.theme = true;
            renderSubpage();
          },
          onSyncBackground: bg => {
            if (!bg) return;
            d.background = bg;
            d.scope.background = true;
            renderSubpage();
            shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
          },
        });
      };
      const openSaveBgPicker = async () => {
        const bgs = await listAvailableBackgrounds();
        openBackgroundPickerModal(shell, {
          backgrounds: bgs,
          selectedName: d.background?.name || '',
          title: '选择酒馆背景',
          onSelect: bg => {
            d.background = bg || null;
            if (bg) d.scope.background = true;
            renderSubpage();
          },
        });
      };
      const tileActionBtn = t.closest('[data-ss-tile-action]');
      if (tileActionBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const act = tileActionBtn.dataset.ssTileAction;
        if (act === 'theme') {
          openSaveThemePicker();
          return;
        }
        if (act === 'background') {
          await openSaveBgPicker();
          return;
        }
        if (act === 'avatars') {
          openSaveAvatarModal(d);
          return;
        }
      }
      if (t.closest('#snap-ss-avatar-char-btn')) {
        shell.shadow.getElementById('snap-ss-avatar-char-file')?.click();
        return;
      }
      if (t.closest('#snap-ss-avatar-user-btn')) {
        shell.shadow.getElementById('snap-ss-avatar-user-file')?.click();
        return;
      }
      if (t.closest('#snap-ss-avatar-char-clear')) {
        if (d.avatars) delete d.avatars.char;
        if (!d.avatars?.user) { d.avatars = null; delete d.scope.avatars; }
        renderSubpage();
        return;
      }
      if (t.closest('#snap-ss-avatar-user-clear')) {
        if (d.avatars) delete d.avatars.user;
        if (!d.avatars?.char) { d.avatars = null; delete d.scope.avatars; }
        renderSubpage();
        return;
      }
      if (t.closest('#snap-ss-theme-btn')) {
        openSaveThemePicker();
        return;
      }
      if (t.closest('#snap-ss-bg-btn')) {
        await openSaveBgPicker();
        return;
      }
      const bindModeBtn = t.closest('[data-ss-bind-mode]');
      if (bindModeBtn && !bindModeBtn.disabled) {
        const nextMode = bindModeBtn.dataset.ssBindMode;
        d.bindMode = (nextMode === 'char' || nextMode === 'chat') ? nextMode : 'none';
        d.bindModeTouched = true;
        shell.elSubBody.querySelectorAll('[data-ss-bind-mode]').forEach(btn => {
          const active = btn.dataset.ssBindMode === d.bindMode;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        return;
      }
      if (t.closest('#snap-ss-confirm-btn')) {
        const name = (shell.shadow.getElementById('snap-ss-name')?.value || d.name || '').trim() || '未命名方案';
        const group = (shell.shadow.getElementById('snap-ss-group')?.value || '').trim();
        const note = (shell.shadow.getElementById('snap-ss-note')?.value || '').trim();
        d.scope.worldbooks = !!(d.scope.charWorldbooks || d.scope.globalWorldbooks);
        state.store.settings.defaultSnapshotScope = { ...d.scope };
        const snap = await captureLiveSnapshot({
          name,
          group,
          note,
          scope: d.scope,
          avatars: d.avatars || null,
          selectedBooks: d.selectedBooks,
        }, state.store);
        if (d.scope.theme && d.theme) {
          snap.theme = d.theme;
          snap.scope.theme = true;
        }
        if (d.scope.background && d.background) {
          snap.background = d.background;
          snap.scope.background = true;
        }
        state.store.snapshots.unshift(snap);
        let bindSuffix = '';
        if (d.bindMode === 'char' && state.charInfo?.id) {
          assignCharacterBinding(state.store.bindings, state.charInfo.id, snap.id);
          bindSuffix = `并关联到角色「${state.charInfo.name || state.charInfo.id}」`;
        } else if (d.bindMode === 'chat' && state.chatId) {
          assignChatBinding(state.store.bindings, state.chatId, snap.id, state.charInfo?.id || '');
          bindSuffix = '并关联到当前聊天';
        }
        persistStore(state.store);
        shell.closeSubpage();
        shell.toast(`已保存方案「${snap.name}」${bindSuffix}`, 'success');
        renderAll();
        return;
      }
    }

    // Edit snapshot metadata
    if (d.type === 'editSnapshotMeta') {
      const emGrpBtn = t.closest('[data-em-pick-group]');
      if (emGrpBtn) {
        const picked = emGrpBtn.dataset.emPickGroup || '';
        const nextGrp = String(d.group || '').trim() === picked ? '' : picked;
        d.group = nextGrp;
        const grpInp = shell.shadow.getElementById('snap-em-group');
        if (grpInp) grpInp.value = nextGrp;
        shell.elSubBody.querySelectorAll('[data-em-pick-group]').forEach(btn => {
          btn.classList.toggle('active', !!nextGrp && btn.dataset.emPickGroup === nextGrp);
        });
        return;
      }
    }
    if (d.type === 'editSnapshotMeta' && t.closest('#snap-em-save-btn')) {
      const target = state.store.snapshots.find(s => s.id === d.snapshot.id);
      if (target) {
        target.name = (shell.shadow.getElementById('snap-em-name')?.value || target.name).trim().slice(0, 60) || target.name;
        target.group = (shell.shadow.getElementById('snap-em-group')?.value || '').trim().slice(0, 30);
        target.note = (shell.shadow.getElementById('snap-em-note')?.value || '').trim().slice(0, 120);
        ['charVersion', 'persona', 'worldbooks', 'preset', 'regex', 'helperScripts', 'api', 'reasoning', 'theme', 'background', 'avatars', 'greeting'].forEach(k => {
          const exists = k === 'greeting' ? Number.isInteger(target.greeting) : target[k] != null;
          target.scope[k] = !!d.scope[k] && exists;
          if (!target.scope[k]) target[k] = null;
        });
        target.scope.worldbookBindings = !!target.scope.worldbooks && !!d.scope.worldbookBindings;
        target.scope.worldbookStrategies = !!target.scope.worldbooks && !!d.scope.worldbookStrategies;
        if (target.worldbooks && !target.scope.worldbookStrategies) delete target.worldbooks.strategies;
        target.updatedAt = Date.now();
        persistStore(state.store);
        shell.toast('已更新方案信息', 'success');
      }
      shell.closeSubpage();
      renderAll();
      return;
    }

    // Snapshot detail subpage
    if (d.type === 'charDiff') return;
    else if (d.type === 'viewSnapshot') {
      const newGreeting = t.closest('#snap-vs-greeting-chat');
      if (newGreeting) {
        newGreeting.disabled = true;
        try {
          const ok = await startSnapshotGreetingChat(d.draft);
          shell.toast(ok ? '已用方案开场白新建对话' : '未能选择方案开场白', ok ? 'success' : 'warning');
        } catch (err) {
          shell.toast(`新建对话失败：${formatUserError(err, '请稍后重试')}`, 'error');
        } finally {
          if (newGreeting.isConnected) newGreeting.disabled = false;
        }
        return;
      }
      const vsTab = t.closest('[data-vs-tab]');
      if (vsTab) {
        const nextTab = vsTab.dataset.vsTab;
        const fromManifest = !!vsTab.closest('.snap-vs-manifest-list');
        if (fromManifest && d.subTab === 'overview' && nextTab !== 'overview') {
          d._tabBack = 'overview';
        } else if (nextTab === 'overview') {
          d._tabBack = '';
        } else if (!fromManifest) {
          d._tabBack = '';
        }
        d.subTab = nextTab;
        renderSubpage();
        return;
      }
      if (t.closest('[data-vs-open-avatar-modal]')) {
        openTempAvatarModal({ mode: 'scheme', draftSubpage: d });
        return;
      }
      const openDraftCharPicker = ({ captureCharVersion = false } = {}) => {
        if (!glassSelector) return;
        glassSelector.open({
          title: captureCharVersion ? '选择角色并载入设定' : '关联角色',
          items: buildCharacterSelectorItems(state.characters || [], state.store?.charMeta || {}, {
            activeCharId: state.charInfo?.id || '',
            bindings: state.store?.bindings || {},
          }),
          selectedId: d.draft.charId || '',
          showAvatar: true,
          alwaysSearch: true,
          allowEmpty: !captureCharVersion,
          emptyLabel: '解除角色关联',
          placeholder: '搜索角色名称…',
          onSelect: async item => {
            if (!item) {
              d.draft.charId = '';
              d.draft.charName = '';
              d.draft.charAvatar = '';
              d.dirty = true;
              if (d.tokenStats) d.tokenStatsStale = true;
              preserveScrollPosition(
                shell.shadow?.getElementById?.('snap-vs-charver-editor') || shell.elSubBody,
                () => renderSubpage(),
                { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
              );
              return;
            }
            const ch = (state.characters || []).find(c => c.id === item.id);
            d.draft.charId = item.id;
            d.draft.charName = ch?.name || item.name || item.id;
            d.draft.charAvatar = ch?.avatar || item.id;
            d.dirty = true;
            if (d.tokenStats) d.tokenStatsStale = true;
            if (captureCharVersion) {
              const details = (await Host.fetchFullCharacterDetails?.(item.id)) || Host.getCharacterDetails?.(item.id);
              d.draft.charVersion = {
                id: '',
                name: '默认设定',
                description: String(details?.description || ''),
                personality: String(details?.personality || ''),
                scenario: String(details?.scenario || ''),
                system_prompt: String(details?.system_prompt || ''),
                post_history_instructions: String(details?.post_history_instructions || ''),
                firstMes: String(details?.firstMes || ''),
                alternateGreetings: Array.isArray(details?.alternateGreetings) ? [...details.alternateGreetings] : [],
              };
              d.draft.scope.charVersion = true;
              d.editingDim = 'charVersion';
              shell.toast(`已关联「${d.draft.charName}」并载入角色设定，记得点击「保存修改」`, 'info');
            }
            preserveScrollPosition(
              shell.shadow?.getElementById?.('snap-vs-charver-editor') || shell.elSubBody,
              () => renderSubpage(),
              { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
            );
          },
        });
      };

      const openDraftPersonaPicker = () => {
        if (!glassSelector) return;
        const personas = Array.isArray(state.personas) && state.personas.length ? state.personas : (Host.listPersonas?.() || []);
        glassSelector.open({
          title: '选择用户人设',
          items: buildPersonaSelectorItems(personas, state.store?.personaMeta || {}, {
            activeAvatarId: state.currentPersona?.avatar_id || '',
            personaVersions: state.store?.personaVersions || {},
            tags: state.store?.personaTags || [],
          }),
          selectedId: d.draft.persona?.avatarId || '',
          showAvatar: true,
          alwaysSearch: personas.length > 6,
          allowEmpty: false,
          placeholder: '搜索 User 人设名称…',
          onSelect: item => {
            if (!item) return;
            const targetP = personas.find(p => p.avatar_id === item.id);
            if (!targetP) return;
            d.draft.persona = {
              avatarId: targetP.avatar_id,
              name: targetP.name || '',
              description: String(targetP.description || ''),
              lorebook: String(targetP.lorebook || ''),
              position: targetP.position,
              depth: targetP.depth,
              role: targetP.role,
              versionName: '',
            };
            d.draft.scope.persona = true;
            d.dirty = true;
            if (d.tokenStats) d.tokenStatsStale = true;
            preserveScrollPosition(
              shell.shadow?.getElementById?.('snap-vs-persona-editor') || shell.elSubBody,
              () => renderSubpage(),
              { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
            );
            shell.toast(`已切换方案 User 为「${d.draft.persona.name}」，记得点击「保存修改」`, 'info');
          },
        });
      };

      const openDraftReasoningPicker = () => {
        if (!glassSelector) return;
        const templates = listAvailableReasoningTemplates(document.getElementById('reasoning_select'));
        glassSelector.open({
          title: '选择推理格式模板',
          items: templates.map(tpl => ({
            id: tpl.name,
            name: tpl.name,
            subtitle: tpl.prefix || tpl.suffix ? `前缀 ${tpl.prefix ? '✓' : '无'} · 后缀 ${tpl.suffix ? '✓' : '无'}` : '酒馆推理模板',
            badges: tpl.selected ? [{ label: '当前', tone: 'ok' }] : [],
            initial: 'R',
            searchText: tpl.name.toLowerCase(),
          })),
          selectedId: (typeof d.draft.reasoning === 'string' ? d.draft.reasoning : d.draft.reasoning?.name) || '',
          showAvatar: false,
          alwaysSearch: templates.length > 6,
          allowEmpty: true,
          emptyLabel: '关闭推理 / 不指定模板',
          placeholder: '搜索推理格式模板…',
          onSelect: item => {
            if (!item) {
              toggleDraftDimensionOff(d.draft, 'reasoning');
            } else {
              const tpl = templates.find(x => x.name === item.id);
              d.draft.reasoning = { name: item.id, prefix: tpl?.prefix || '', suffix: tpl?.suffix || '' };
              d.draft.scope.reasoning = true;
            }
            d.dirty = true;
            preserveScrollPosition(
              shell.elSubBody,
              () => renderSubpage(),
              { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
            );
          },
        });
      };

      if (t.closest('[data-vs-pick-char]') || t.closest('#snap-vs-pick-char-inline-btn')) {
        openDraftCharPicker({ captureCharVersion: false });
        return;
      }
      if (t.closest('[data-vs-close-editor]')) {
        d.editingDim = '';
        renderSubpage();
        return;
      }
      const jumpCharVer = !!t.closest('[data-vs-jump-charver]');
      if (jumpCharVer || t.closest('[data-vs-edit-charver]')) {
        if (!jumpCharVer && d.editingDim === 'charVersion') {
          d.editingDim = '';
          renderSubpage();
          return;
        }
        const targetId = d.draft.charId || state.charInfo?.id || '';
        if (!d.draft.charVersion && !targetId) {
          openDraftCharPicker({ captureCharVersion: true });
          return;
        }
        if (!d.draft.charVersion && targetId) {
          const details = (await Host.fetchFullCharacterDetails?.(targetId)) || Host.getCharacterDetails?.(targetId);
          d.draft.charVersion = {
            id: '',
            name: '默认设定',
            description: String(details?.description || ''),
            personality: String(details?.personality || ''),
            scenario: String(details?.scenario || ''),
            system_prompt: String(details?.system_prompt || ''),
            post_history_instructions: String(details?.post_history_instructions || ''),
            firstMes: String(details?.firstMes || ''),
            alternateGreetings: Array.isArray(details?.alternateGreetings) ? [...details.alternateGreetings] : [],
          };
          d.draft.scope.charVersion = true;
          d.dirty = true;
        }
        d.editingDim = 'charVersion';
        renderSubpage();
        if (jumpCharVer && typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            const card = shell.shadow?.getElementById?.('snap-vs-charver-editor');
            const subBody = shell.elSubBody;
            if (card && subBody) {
              const bodyRect = subBody.getBoundingClientRect?.();
              const cardRect = card.getBoundingClientRect?.();
              if (bodyRect && cardRect) {
                const targetTop = Math.max(0, subBody.scrollTop + (cardRect.top - bodyRect.top) - 8);
                if (typeof subBody.scrollTo === 'function') {
                  subBody.scrollTo({ top: targetTop, behavior: 'smooth' });
                } else {
                  subBody.scrollTop = targetTop;
                }
              }
            }
          });
        }
        return;
      }
      const applyCharVerBtn = t.closest('[data-vs-apply-charver]');
      if (applyCharVerBtn) {
        const vid = applyCharVerBtn.dataset.vsApplyCharver;
        const list = d.draft.charId ? (state.store?.charVersions?.[d.draft.charId] || []) : [];
        const ver = list.find(v => v.id === vid);
        if (ver) {
          d.draft.charVersion = {
            id: ver.id,
            name: ver.name || '未命名版本',
            description: String(ver.description || ''),
            personality: String(ver.personality || ''),
            scenario: String(ver.scenario || ''),
            system_prompt: String(ver.system_prompt || ''),
            post_history_instructions: String(ver.post_history_instructions || ''),
            firstMes: String(ver.firstMes || ''),
            alternateGreetings: Array.isArray(ver.alternateGreetings) ? [...ver.alternateGreetings] : [],
          };
          d.draft.scope.charVersion = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          renderSubpage();
        }
        return;
      }
      if (t.closest('[data-vs-edit-persona]')) {
        if (d.editingDim === 'persona') {
          d.editingDim = '';
          renderSubpage();
          return;
        }
        if (!d.draft.persona) {
          openDraftPersonaPicker();
          return;
        }
        d.editingDim = 'persona';
        renderSubpage();
        return;
      }
      if (t.closest('[data-vs-pick-persona]') || t.closest('#snap-vs-pick-persona-btn')) {
        openDraftPersonaPicker();
        return;
      }
      const applyPvBtn = t.closest('[data-vs-apply-pv]');
      if (applyPvBtn) {
        const vid = applyPvBtn.dataset.vsApplyPv;
        const aid = d.draft.persona?.avatarId || '';
        const list = aid ? (state.store?.personaVersions?.[aid] || []) : [];
        const ver = list.find(v => v.id === vid);
        if (ver) {
          d.draft.persona = {
            ...(d.draft.persona || {}),
            name: ver.displayName || d.draft.persona?.name || '',
            description: String(ver.description || ''),
            lorebook: typeof ver.lorebook === 'string' ? ver.lorebook : (d.draft.persona?.lorebook || ''),
            versionName: ver.name || '',
          };
          d.draft.scope.persona = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          renderSubpage();
        }
        return;
      }
      if (t.closest('[data-vs-pick-reasoning]')) {
        openDraftReasoningPicker();
        return;
      }
      if (t.closest('[data-vs-manage-dims]')) {
        d.managingDims = !d.managingDims;
        renderSubpage();
        return;
      }
      const quickAddBtn = t.closest('[data-vs-dim-quick-add]');
      const dimToggle = t.closest('[data-vs-dim-toggle]');
      if (quickAddBtn || dimToggle) {
        const isQuickAdd = !!quickAddBtn;
        const dim = isQuickAdd ? quickAddBtn.dataset.vsDimQuickAdd : dimToggle.dataset.vsDimToggle;
        if (!isQuickAdd && d.draft.scope?.[dim]) {
          toggleDraftDimensionOff(d.draft, dim);
          if (d.editingDim === dim) d.editingDim = '';
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          renderSubpage();
          return;
        }
        if (isQuickAdd && dim === 'theme') {
          openThemePickerModal(shell, {
            themes: listInstalledThemes(),
            selectedName: d.draft.theme || '',
            currentHostTheme: getCurrentHostTheme(),
            title: '选择酒馆主题',
            emptyLabel: '不切换主题',
            themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
            onSelect: name => {
              if (!name) {
                d.draft.theme = '';
                d.draft.scope.theme = false;
              } else {
                d.draft.theme = name;
                d.draft.scope.theme = true;
              }
              d.dirty = true;
              renderSubpage();
            },
            onSyncBackground: bg => {
              if (!bg) return;
              d.draft.background = bg;
              d.draft.scope.background = true;
              d.dirty = true;
              renderSubpage();
              shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
            },
          });
          return;
        }
        if (isQuickAdd && dim === 'background') {
          const bgs = await listAvailableBackgrounds();
          openBackgroundPickerModal(shell, {
            backgrounds: bgs,
            selectedName: d.draft.background?.name || '',
            title: '选择酒馆背景',
            onSelect: bg => {
              if (!bg) {
                d.draft.background = null;
                d.draft.scope.background = false;
              } else {
                d.draft.background = bg;
                d.draft.scope.background = true;
              }
              d.dirty = true;
              renderSubpage();
            },
          });
          return;
        }
        if (dim === 'avatars') {
          if (d.snapshot?.avatars && !isQuickAdd) {
            d.draft.avatars = structuredClone(d.snapshot.avatars);
            d.draft.scope.avatars = true;
            d.dirty = true;
            renderSubpage();
          } else {
            openTempAvatarModal({ mode: 'scheme', draftSubpage: d });
          }
          return;
        }
        if (dim === 'reasoning') {
          openDraftReasoningPicker();
          return;
        }
        if (dim === 'charVersion') {
          const targetId = d.draft.charId || state.charInfo?.id || '';
          if (!targetId) {
            openDraftCharPicker({ captureCharVersion: true });
            return;
          }
          const details = (await Host.fetchFullCharacterDetails?.(targetId)) || Host.getCharacterDetails?.(targetId);
          if (!details) {
            openDraftCharPicker({ captureCharVersion: true });
            return;
          }
          if (!d.draft.charId) {
            d.draft.charId = targetId;
            d.draft.charName = details.name || state.charInfo?.name || targetId;
            d.draft.charAvatar = state.charInfo?.avatar || targetId;
          }
          d.draft.charVersion = {
            id: d.draft.charVersion?.id || '',
            name: d.draft.charVersion?.name || '默认设定',
            description: String(details.description || ''),
            personality: String(details.personality || ''),
            scenario: String(details.scenario || ''),
            system_prompt: String(details.system_prompt || ''),
            post_history_instructions: String(details.post_history_instructions || ''),
            firstMes: String(details.firstMes || ''),
            alternateGreetings: Array.isArray(details.alternateGreetings) ? [...details.alternateGreetings] : [],
          };
          d.draft.scope.charVersion = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          d.editingDim = 'charVersion';
          renderSubpage();
          shell.toast(`已载入「${d.draft.charName || '当前角色'}」的角色设定，记得点击「保存修改」`, 'info');
          return;
        }
        const res = await captureSingleDimension(dim, state.store);
        if (!res.ok) {
          if (dim === 'persona') {
            openDraftPersonaPicker();
            return;
          }
          shell.toast(res.reason || '当前酒馆无此项可收录状态', 'warning');
          return;
        }
        d.draft[dim] = res.value;
        Object.assign(d.draft.scope, res.scopePatch);
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
        if (dim === 'worldbooks' && res.value?.entries) {
          for (const bk of Object.keys(res.value.entries)) {
            if (state.worldbooks.includes(bk)) d.wbDetails[bk] = await ensureBookEntries(bk, false);
          }
        }
        if (dim === 'regex') {
          try {
            const gList = await Host.getRegexes('global');
            const cList = await Host.getRegexes('character');
            const pList = await Host.getRegexes('preset');
            const toMap = list => new Map((list || []).map(r => [r.id, String(r.script_name || r.name || '').trim()]));
            d.liveRegexNames = { global: toMap(gList), character: toMap(cList), preset: toMap(pList) };
          } catch (_) {}
        }
        if (isQuickAdd && ['worldbooks', 'preset', 'regex', 'helperScripts', 'api'].includes(dim)) {
          d.subTab = dim === 'helperScripts' ? 'scripts' : dim;
        }
        renderSubpage();
        shell.toast('已抓取当前酒馆状态并加入方案，记得点击「保存修改」', 'info');
        return;
      }
      const markVsDirtyInPlace = () => {
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
        else d.tokenStats = null;
        const saveBtn = shell.shadow.getElementById('snap-vs-save-btn');
        if (saveBtn) saveBtn.disabled = false;
      };
      const advFoldBtn = t.closest('[data-vs-adv-fold]');
      if (advFoldBtn) {
        d.advOpen = !d.advOpen;
        const box = advFoldBtn.closest('.snap-group-box');
        if (box) {
          box.classList.toggle('is-collapsed', !d.advOpen);
          advFoldBtn.setAttribute('aria-expanded', d.advOpen ? 'true' : 'false');
        } else {
          preserveScrollPosition(advFoldBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      if (t.closest('#snap-vs-wb-add-btn')) {
        const org = getOrganizerSettings();
        const charNameMap = buildCombinedCharNameMap(org);
        const existingSet = new Set(Object.keys(d.draft.worldbooks?.entries || {}));
        const available = state.worldbooks.filter(bk => !existingSet.has(bk));
        const mountedSet = new Set([
          ...(state.globalWorldbooks || []),
          state.charWorldbooks?.primary,
          ...(state.charWorldbooks?.additional || []),
          state.chatWorldbook,
          state.currentPersona?.lorebook,
        ].filter(Boolean));
        glassSelector.open({
          title: '添加世界书到方案',
          items: buildWorldbookSelectorItems(available, {
            charNameMap,
            mountedSet,
            globalSet: new Set(state.globalWorldbooks || []),
            pinnedSet: new Set(state.store.settings.pinnedWorldbooks || []),
            organizerSettings: org,
          }),
          tags: ['已挂载', '角色世界书', '全局', '收藏'],
          showAvatar: false,
          alwaysSearch: true,
          allowEmpty: false,
          placeholder: '搜索世界书或角色名…',
          onSelect: async item => {
            if (!item?.id) return;
            const captured = await captureWorldbookEntriesForDraft(item.id, !!d.draft.scope.worldbookStrategies);
            if (!captured) {
              shell.toast(`暂时无法读取世界书「${item.id}」`, 'warning');
              return;
            }
            if (!d.draft.worldbooks) d.draft.worldbooks = { global: [], char: null, chat: null, entries: {}, deletedBooks: [] };
            if (!d.draft.worldbooks.entries) d.draft.worldbooks.entries = {};
            d.draft.worldbooks.entries[item.id] = captured.toggles;
            if (captured.names) {
              d.draft.worldbooks.entryNames = d.draft.worldbooks.entryNames || {};
              d.draft.worldbooks.entryNames[item.id] = captured.names;
            }
            if (captured.strategies) {
              d.draft.worldbooks.strategies = d.draft.worldbooks.strategies || {};
              d.draft.worldbooks.strategies[item.id] = captured.strategies;
            }
            d.wbDetails[item.id] = captured.details;
            d.foldMap[`wb::${item.id}`] = false;
            d.dirty = true;
            renderSubpage();
          },
        });
        return;
      }
      const wbRemove = t.closest('[data-vs-wb-remove]');
      if (wbRemove && d.draft.worldbooks?.entries) {
        const bk = wbRemove.dataset.vsWbRemove;
        delete d.draft.worldbooks.entries[bk];
        if (d.draft.worldbooks.entryNames) delete d.draft.worldbooks.entryNames[bk];
        if (d.draft.worldbooks.strategies) delete d.draft.worldbooks.strategies[bk];
        d.dirty = true;
        preserveScrollPosition(wbRemove, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        return;
      }
      const wbBookToggle = t.closest('[data-vs-wb-book-toggle]');
      if (wbBookToggle && d.draft.worldbooks?.entries) {
        const bk = wbBookToggle.dataset.vsWbBookToggle;
        const map = d.draft.worldbooks.entries[bk] || {};
        const keys = Object.keys(map);
        const nextVal = !(keys.length > 0 && keys.every(k => map[k]));
        keys.forEach(k => { map[k] = nextVal; });
        d.draft.worldbooks.entries[bk] = map;
        markVsDirtyInPlace();
        const box = wbBookToggle.closest('.snap-group-box');
        if (box) {
          wbBookToggle.setAttribute('aria-checked', nextVal ? 'true' : 'false');
          const cnt = box.querySelector('[data-vs-wb-count]');
          if (cnt) cnt.textContent = `${nextVal ? keys.length : 0}/${keys.length}`;
          box.querySelectorAll('[data-vs-wb-toggle]').forEach(sw => {
            sw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
            sw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
          });
        } else {
          preserveScrollPosition(wbBookToggle, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      const wbEntryExp = t.closest('[data-vs-wb-entry-expand]');
      if (wbEntryExp) {
        const expKey = wbEntryExp.dataset.vsWbEntryExpand;
        if (!(d.expandedWbEntries instanceof Set)) d.expandedWbEntries = new Set();
        const opening = !d.expandedWbEntries.has(expKey);
        if (opening) d.expandedWbEntries.add(expKey);
        else d.expandedWbEntries.delete(expKey);
        const wrap = wbEntryExp.closest('.snap-entry-wrap');
        const parts = String(expKey || '').split('::');
        const bk = parts[1] || '';
        const uidKey = parts.slice(2).join('::');
        const entry = (d.wbDetails?.[bk] || []).find(item => String(item.uid) === uidKey);
        if (wrap && (!opening || entry)) {
          wrap.classList.toggle('is-expanded', opening);
          wbEntryExp.setAttribute('aria-expanded', opening ? 'true' : 'false');
          wrap.querySelector('.snap-inline-panel')?.remove();
          if (opening && entry) {
            wrap.insertAdjacentHTML('beforeend', buildViewSnapshotWbInlinePanelHtml(entry));
          }
        } else {
          preserveScrollPosition(wbEntryExp, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      const prExpand = t.closest('[data-vs-pr-expand]');
      if (prExpand) {
        const pid = prExpand.dataset.vsPrExpand;
        if (!(d.expandedPrIds instanceof Set)) d.expandedPrIds = new Set();
        const opening = !d.expandedPrIds.has(pid);
        if (opening) d.expandedPrIds.add(pid);
        else d.expandedPrIds.delete(pid);
        const wrap = prExpand.closest('.snap-entry-wrap');
        if (wrap) {
          let item = null;
          if (opening) {
            const snap = d.draft || d.snapshot;
            const liveNorm = snap?.preset?.name === state.loadedPresetName ? state.livePresetNorm : null;
            const norm = liveNorm || Host.getPresetByNameNormalized(snap?.preset?.name || '', { disk: true });
            const model = buildSnapshotPresetInspectModel(snap.preset, norm, { search: '', onlyOn: false });
            for (const node of (model.nodes || [])) {
              if (node.type === 'group') {
                const hit = (node.items || []).find(x => x.id === pid);
                if (hit) { item = hit; break; }
              } else if (node.prompt?.id === pid) {
                item = node.prompt; break;
              }
            }
          }
          if (!opening || item) {
            wrap.classList.toggle('is-expanded', opening);
            prExpand.setAttribute('aria-expanded', opening ? 'true' : 'false');
            wrap.querySelector('.snap-inline-panel')?.remove();
            if (opening && item) {
              wrap.insertAdjacentHTML('beforeend', buildViewSnapshotPresetInlinePanelHtml(item));
            }
            return;
          }
        }
        preserveScrollPosition(prExpand, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
        return;
      }
      if (t.closest('#snap-vs-api-profile-btn') && d.draft.api) {
        const profiles = Host.listConnectionProfiles();
        const vaultProfiles = listSanitizedApiVaultProfiles(state.store?.settings?.ecosystem);
        const items = [
          ...profiles.map(p => ({
            id: `native:${p.id}`,
            rawId: p.id,
            kind: 'native',
            name: p.name,
            subtitle: [p.api, p.model].filter(Boolean).join(' · '),
            tags: p.api ? [p.api] : [],
            filterTags: p.api ? [p.api] : [],
            badges: (!d.draft.api.vaultProfileId && p.id === d.draft.api.profileId) ? [{ label: '当前', tone: 'ok' }] : [],
            initial: 'A',
            searchText: `${p.name} ${p.api || ''} ${p.model || ''}`.toLowerCase(),
          })),
          ...vaultProfiles.map(vp => ({
            id: `vault:${vp.id}`,
            rawId: vp.id,
            kind: 'vault',
            name: vp.name,
            subtitle: [vp.source, vp.model].filter(Boolean).join(' · ') || '小钥匙配置（只读脱敏引用）',
            tags: vp.source ? [vp.source] : [],
            filterTags: ['小钥匙', ...(vp.source ? [vp.source] : [])],
            badges: [
              { label: '小钥匙', tone: 'accent' },
              ...(d.draft.api.vaultProfileId === vp.id ? [{ label: '当前', tone: 'ok' }] : []),
            ],
            initial: 'K',
            searchText: `${vp.name} ${vp.source || ''} ${vp.model || ''} 小钥匙`.toLowerCase(),
          })),
        ];
        glassSelector.open({
          title: '选择 API 连接配置',
          items,
          selectedId: d.draft.api.vaultProfileId
            ? `vault:${d.draft.api.vaultProfileId}`
            : (d.draft.api.profileId ? `native:${d.draft.api.profileId}` : ''),
          showAvatar: false,
          alwaysSearch: items.length > 6,
          allowEmpty: true,
          emptyLabel: '自定义配置',
          placeholder: '搜索连接配置名或模型…',
          onSelect: item => {
            if (!item) {
              d.draft.api.profileId = '';
              d.draft.api.profileName = '';
              d.draft.api.vaultProfileId = '';
              d.draft.api.vaultProfileName = '';
            } else if (item.kind === 'vault') {
              const found = vaultProfiles.find(vp => vp.id === item.rawId);
              d.draft.api.profileId = '';
              d.draft.api.profileName = '';
              d.draft.api.vaultProfileId = item.rawId;
              d.draft.api.vaultProfileName = item.name;
              if (found?.source) d.draft.api.source = found.source;
              if (found?.model) d.draft.api.model = found.model;
            } else {
              const found = profiles.find(p => p.id === item.rawId);
              d.draft.api.vaultProfileId = '';
              d.draft.api.vaultProfileName = '';
              d.draft.api.profileId = item.rawId;
              d.draft.api.profileName = item.name;
              if (found?.api) d.draft.api.source = found.api;
              if (found?.model) d.draft.api.model = found.model;
            }
            d.dirty = true;
            renderSubpage();
          },
        });
        return;
      }
      const apiUrlToggleBtn = t.closest('#snap-vs-api-url-toggle');
      if (apiUrlToggleBtn) {
        d.revealApiUrl = !d.revealApiUrl;
        preserveScrollPosition(apiUrlToggleBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        return;
      }
      if (t.closest('[data-vs-token-wb-toggle]')) {
        d.tokenWbExpanded = !d.tokenWbExpanded;
        patchSnapshotTokenCardInPlace(d);
        return;
      }
      if (t.closest('#snap-vs-open-audit')) {
        shell.openSubpage({
          type: 'missingAudit',
          snapshot: d.draft,
          switchChar: !!d.switchChar,
          switchCharId: d.switchCharId || '',
        });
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
        openBindSnapshotSubpage(d.snapshot);
        return;
      }
      const syncVsPresetCountersInPlace = (groupBox) => {
        if (groupBox) {
          const gSw = groupBox.querySelector('[data-vs-prg-toggle]');
          const gOn = gSw ? gSw.getAttribute('aria-checked') === 'true' : true;
          groupBox.classList.toggle('is-disabled', !gOn);
          const rows = Array.from(groupBox.querySelectorAll('[data-vs-pr-toggle]'));
          const selfOnCnt = rows.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
          const effOnCnt = gOn ? selfOnCnt : 0;
          const cntEl = groupBox.querySelector('[data-vs-prg-count]');
          if (cntEl) {
            cntEl.textContent = `${effOnCnt}/${rows.length}`;
            cntEl.classList.toggle('accent', gOn);
          }
        }
        const totalEl = shell.shadow.getElementById('snap-vs-pr-total-badge');
        const listEl = shell.shadow.getElementById('snap-vs-pr-list');
        if (totalEl && listEl) {
          let totalOn = 0;
          let totalAll = 0;
          listEl.querySelectorAll('[data-vs-pr-toggle]').forEach(sw => {
            totalAll += 1;
            const gBox = sw.closest('.snap-group-box');
            const gEnabled = !gBox || !gBox.classList.contains('is-disabled');
            if (gEnabled && sw.getAttribute('aria-checked') === 'true') totalOn += 1;
          });
          totalEl.textContent = `${totalOn}/${totalAll}`;
        }
      };
      const wbFold = t.closest('[data-vs-wb-fold]');
      if (wbFold) {
        const key = `wb::${wbFold.dataset.vsWbFold}`;
        const nextCollapsed = d.foldMap[key] === false;
        d.foldMap[key] = nextCollapsed;
        const box = wbFold.closest('.snap-group-box');
        if (box) {
          box.classList.toggle('is-collapsed', nextCollapsed);
          wbFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        } else {
          preserveScrollPosition(wbFold, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      const wbSw = t.closest('[data-vs-wb-toggle]');
      if (wbSw && d.draft.worldbooks?.entries) {
        const [bk, uidKey] = wbSw.dataset.vsWbToggle.split('::');
        if (!d.draft.worldbooks.entries[bk]) d.draft.worldbooks.entries[bk] = {};
        const nextVal = wbSw.getAttribute('aria-checked') !== 'true';
        d.draft.worldbooks.entries[bk][uidKey] = nextVal;
        markVsDirtyInPlace();
        wbSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        wbSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
        const box = wbSw.closest('.snap-group-box');
        if (box) {
          const map = d.draft.worldbooks.entries[bk] || {};
          const keys = Object.keys(map);
          const onCnt = keys.filter(k => map[k]).length;
          const cnt = box.querySelector('[data-vs-wb-count]');
          if (cnt) cnt.textContent = `${onCnt}/${keys.length}`;
          const bkSw = box.querySelector('[data-vs-wb-book-toggle]');
          if (bkSw) bkSw.setAttribute('aria-checked', (keys.length > 0 && onCnt === keys.length) ? 'true' : 'false');
        }
        return;
      }
      const prgFold = t.closest('[data-vs-prg-fold]');
      if (prgFold) {
        const key = `pr::${prgFold.dataset.vsPrgFold}`;
        const nextCollapsed = d.foldMap[key] === false;
        d.foldMap[key] = nextCollapsed;
        const box = prgFold.closest('.snap-group-box');
        if (box) {
          box.classList.toggle('is-collapsed', nextCollapsed);
          prgFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        } else {
          preserveScrollPosition(prgFold, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      const prgSw = t.closest('[data-vs-prg-toggle]');
      if (prgSw && d.draft.preset) {
        const nextVal = prgSw.getAttribute('aria-checked') !== 'true';
        d.draft.preset.groups[prgSw.dataset.vsPrgToggle] = nextVal;
        markVsDirtyInPlace();
        prgSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        syncVsPresetCountersInPlace(prgSw.closest('.snap-group-box'));
        return;
      }
      const prSw = t.closest('[data-vs-pr-toggle]');
      if (prSw && d.draft.preset) {
        const nextVal = prSw.getAttribute('aria-checked') !== 'true';
        d.draft.preset.prompts[prSw.dataset.vsPrToggle] = nextVal;
        markVsDirtyInPlace();
        prSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        prSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
        syncVsPresetCountersInPlace(prSw.closest('.snap-group-box'));
        return;
      }
      const rgSw = t.closest('[data-vs-rg-toggle]');
      if (rgSw && d.draft.regex) {
        const [sc, id] = rgSw.dataset.vsRgToggle.split('::');
        if (!d.draft.regex[sc]) d.draft.regex[sc] = {};
        const nextVal = rgSw.getAttribute('aria-checked') !== 'true';
        d.draft.regex[sc][id] = nextVal;
        markVsDirtyInPlace();
        rgSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        rgSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
        const cntEl = shell.shadow.querySelector(`[data-vs-rg-count="${escAttr(sc)}"]`);
        if (cntEl) {
          const map = d.draft.regex[sc] || {};
          const keys = Object.keys(map);
          const onCnt = keys.filter(k => map[k]).length;
          cntEl.textContent = `${onCnt}/${keys.length}`;
        }
        return;
      }
      const unbindCharBtn = t.closest('[data-vs-unbind-char]');
      if (unbindCharBtn) {
        const cid = unbindCharBtn.dataset.vsUnbindChar;
        if (cid && state.store.bindings.characters[cid] === d.snapshot.id) {
          delete state.store.bindings.characters[cid];
          persistStore(state.store);
          renderSubpage();
          renderSnapshotsTab(shell, state);
          shell.toast('已解除该角色绑定', 'info');
        }
        return;
      }
      const unbindChatBtn = t.closest('[data-vs-unbind-chat]');
      if (unbindChatBtn) {
        const chatId = unbindChatBtn.dataset.vsUnbindChat;
        if (chatId && state.store.bindings.chats[chatId] === d.snapshot.id) {
          delete state.store.bindings.chats[chatId];
          if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[chatId];
          persistStore(state.store);
          renderSubpage();
          renderSnapshotsTab(shell, state);
          shell.toast('已解除该聊天绑定', 'info');
        }
        return;
      }
      if (t.closest('[data-vs-pick-theme]')) {
        const themes = listInstalledThemes();
        openThemePickerModal(shell, {
          themes,
          selectedName: d.draft.theme || '',
          currentHostTheme: getCurrentHostTheme(),
          title: '选择酒馆主题',
          emptyLabel: '不切换主题',
          themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
          onSelect: name => {
            if (!name) {
              d.draft.theme = '';
              d.draft.scope.theme = false;
            } else {
              d.draft.theme = name;
              d.draft.scope.theme = true;
            }
            d.dirty = true;
            renderSubpage();
          },
          onSyncBackground: bg => {
            if (!bg) return;
            d.draft.background = bg;
            d.draft.scope.background = true;
            d.dirty = true;
            renderSubpage();
            shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
          },
        });
        return;
      }
      if (t.closest('[data-vs-pick-bg]')) {
        const bgs = await listAvailableBackgrounds();
        openBackgroundPickerModal(shell, {
          backgrounds: bgs,
          selectedName: d.draft.background?.name || '',
          title: '选择酒馆背景',
          onSelect: bg => {
            if (!bg) {
              d.draft.background = null;
              d.draft.scope.background = false;
            } else {
              d.draft.background = bg;
              d.draft.scope.background = true;
            }
            d.dirty = true;
            renderSubpage();
          },
        });
        return;
      }
      const hsScopeBtn = t.closest('[data-vs-hs-scope]');
      if (hsScopeBtn) {
        d.scriptScope = hsScopeBtn.dataset.vsHsScope || 'global';
        d.scriptScopeManual = true;
        preserveScrollPosition(hsScopeBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        return;
      }
      const hsGroupFold = t.closest('[data-vs-hsg-fold]');
      if (hsGroupFold) {
        const fKey = hsGroupFold.dataset.vsHsgFold;
        const nextCollapsed = !(d.foldMap[fKey] === true);
        d.foldMap[fKey] = nextCollapsed;
        const box = hsGroupFold.closest('.snap-group-box');
        if (box) {
          box.classList.toggle('is-collapsed', nextCollapsed);
          hsGroupFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        } else {
          preserveScrollPosition(hsGroupFold, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
        }
        return;
      }
      const hsSw = t.closest('[data-vs-hs-toggle]');
      if (hsSw && d.draft.helperScripts) {
        const [sc, id] = hsSw.dataset.vsHsToggle.split('::');
        if (!d.draft.helperScripts[sc]) d.draft.helperScripts[sc] = {};
        const nextVal = hsSw.getAttribute('aria-checked') !== 'true';
        d.draft.helperScripts[sc][id] = nextVal;
        markVsDirtyInPlace();
        hsSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        hsSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
        const box = hsSw.closest('.snap-group-box');
        if (box) {
          const rows = Array.from(box.querySelectorAll('[data-vs-hs-toggle]'));
          const fOn = rows.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
          const cntEl = box.querySelector('[data-vs-hsg-count]');
          if (cntEl) cntEl.textContent = `${fOn}/${rows.length}`;
        }
        const totalBadge = shell.shadow.getElementById('snap-vs-hs-total-badge');
        if (totalBadge) {
          const allSw = Array.from(shell.elSubBody.querySelectorAll('[data-vs-hs-toggle]'));
          const totalOn = allSw.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
          totalBadge.textContent = `${totalOn}/${allSw.length}`;
        }
        return;
      }
      if (t.closest('#snap-vs-pr-schemes-btn') || t.closest('[data-action="open-preset-schemes"]')) {
        ev.stopPropagation();
        const presetName = d.draft?.preset?.name || state.loadedPresetName || Host.getLoadedPresetName() || '';
        if (!presetName) {
          shell.toast('当前方案未关联预设', 'warning');
          return;
        }
        const getPromptsFromDraft = () => {
          const norm = (presetName === state.loadedPresetName ? state.currentPresetNorm : null)
            || Host.getPresetByNameNormalized(presetName, { disk: true })
            || { prompts: [] };
          const savedMap = d.draft?.preset?.prompts || {};
          return (norm.prompts || []).map(p => {
            const pid = p.id ?? p.identifier;
            return {
              ...p,
              enabled: pid != null && Object.prototype.hasOwnProperty.call(savedMap, pid)
                ? !!savedMap[pid]
                : !!p.enabled,
            };
          });
        };
        openPresetSchemesModal(shell, state, {
          presetName,
          getPrompts: getPromptsFromDraft,
          applyScheme: async scheme => {
            if (!d.draft.preset) d.draft.preset = { name: presetName, prompts: {} };
            const nextPrompts = { ...(d.draft.preset.prompts || {}) };
            let changed = 0;
            for (const [pid, en] of Object.entries(scheme?.prompts || {})) {
              const nextVal = !!en;
              if (nextPrompts[pid] !== nextVal) {
                nextPrompts[pid] = nextVal;
                changed += 1;
              }
            }
            d.draft.preset.prompts = nextPrompts;
            d.draft.scope.preset = true;
            d.dirty = true;
            if (d.tokenStats) d.tokenStatsStale = true;
            return { changed };
          },
          onAfterApply: async () => {
            renderSubpage();
          },
          onSaveFullSnapshot: () => openSaveSnapshotSubpage(),
          signal: ac.signal,
        });
        return;
      }
      if (t.closest('#snap-vs-change-preset-btn') && glassSelector) {
        state.presets = Host.listPresets();
        glassSelector.open({
          title: '更换方案预设',
          items: buildPresetSelectorItems(state.presets, { loadedPresetName: d.draft.preset?.name || state.loadedPresetName }),
          selectedId: d.draft.preset?.name || '',
          showAvatar: false,
          alwaysSearch: true,
          allowEmpty: false,
          placeholder: '搜索要切换的预设…',
          onSelect: item => {
            if (!item?.id) return;
            const newNorm = Host.getPresetByNameNormalized(item.id, { disk: true });
            if (!newNorm) {
              shell.toast('未能读取所选预设文件', 'error');
              return;
            }
            const oldName = d.draft.preset?.name || '';
            const oldNorm = oldName && state.presets.includes(oldName)
              ? Host.getPresetByNameNormalized(oldName, { disk: true })
              : null;
            const plan = planPresetUpgrade(d.draft, oldNorm, item.id, newNorm);
            d.draft.preset = plan.updated.preset;
            d.draft.scope.preset = true;
            d.dirty = true;
            if (d.tokenStats) d.tokenStatsStale = true;
            d.foldMap = {};
            renderSubpage();
            shell.toast(`已切换方案预设为「${item.id}」（保存后生效）`, 'info');
          },
        });
        return;
      }
      if (t.closest('#snap-vs-save-as-btn')) {
        const copy = duplicateSnapshot(d.draft, state.store.snapshots.map(s => s.name));
        state.store.snapshots.unshift(copy);
        d.snapshot = copy;
        d.draft = structuredClone(copy);
        d.dirty = false;
        persistStore(state.store);
        renderSnapshotsTab(shell, state);
        renderSubpage();
        shell.toast(`已另存为新方案「${copy.name}」`, 'success');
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
          shell.toast('已保存方案修改', 'success');
          renderSnapshotsTab(shell, state);
          renderSubpage();
        }
        return;
      }
      const applyRoleBtn = t.closest('[data-apply-role]');
      if (applyRoleBtn) {
        const cur = d.switchChar === null || d.switchChar === undefined
          ? state.store.settings.defaultApply?.switchCharacter === true
          : d.switchChar === true;
        d.switchChar = !cur;
        d.switchCharId = applyRoleBtn.dataset.applyRole || '';
        applyRoleBtn.setAttribute('aria-checked', String(d.switchChar));
        return;
      }
      if (t.closest('#snap-vs-apply-btn')) {
        const override = d.switchChar === false
          ? false
          : (d.switchChar === true ? (d.switchCharId || resolveSnapshotTargetCharId(d.draft, state.store.bindings)) : undefined);
        await requestApplySnapshot(d.draft, override);
        return;
      }
    }

    // Remote binding subpage
    if (d.type === 'bindSnapshot') {
      const unbindCharBtn = t.closest('[data-bind-unbind-char]');
      if (unbindCharBtn) {
        const cid = unbindCharBtn.dataset.bindUnbindChar;
        if (cid && state.store.bindings.characters[cid] === d.snapshot.id) {
          delete state.store.bindings.characters[cid];
          persistStore(state.store);
          renderSubpage();
          renderSnapshotsTab(shell, state);
          shell.toast('已解除该角色绑定', 'info');
        }
        return;
      }
      const unbindChatBtn = t.closest('[data-bind-unbind-chat]');
      if (unbindChatBtn) {
        const chatId = unbindChatBtn.dataset.bindUnbindChat;
        if (chatId && state.store.bindings.chats[chatId] === d.snapshot.id) {
          delete state.store.bindings.chats[chatId];
          if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[chatId];
          persistStore(state.store);
          renderSubpage();
          renderSnapshotsTab(shell, state);
          shell.toast('已解除该聊天绑定', 'info');
        }
        return;
      }
      const tagBtn = t.closest('[data-bind-char-tag]');
      if (tagBtn) {
        d.charTag = tagBtn.dataset.bindCharTag || '';
        d.charPage = 1;
        shell.elSubBody.querySelectorAll('[data-bind-char-tag]').forEach(btn => {
          btn.classList.toggle('active', (btn.dataset.bindCharTag || '') === d.charTag);
        });
        renderBindSnapshotCharList(shell, state, d);
        return;
      }
      const bindCharBtn = t.closest('[data-bind-char]');
      if (bindCharBtn) {
        const cid = bindCharBtn.dataset.bindChar;
        const isUnbind = state.store.bindings.characters[cid] === d.snapshot.id;
        const res = assignCharacterBinding(state.store.bindings, cid, isUnbind ? '' : d.snapshot.id, state.store.snapshots);
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        if (res.replaced) {
          shell.toast(`已从原方案「${res.prevSnapshotName || '其他方案'}」改绑至当前方案`, 'info');
        }
        return;
      }
      const bindTabBtn = t.closest('[data-bind-tab]');
      if (bindTabBtn) {
        const nextTab = bindTabBtn.dataset.bindTab === 'chat' ? 'chat' : 'char';
        if (d.activeBindTab !== nextTab) {
          d.activeBindTab = nextTab;
          renderSubpage();
          if (nextTab === 'chat' && d.selectedCharAvatar && !d.scanning && !(Array.isArray(d.chats) && d.chats.length)) {
            void loadBindSnapshotChats(d);
          }
        }
        return;
      }
      if (t.closest('#snap-bind-chat-char-btn')) {
        const chars = Host.listAllCharacters();
        const items = buildCharacterSelectorItems(chars, state.store.charMeta, {
          bindings: state.store.bindings,
          snapshots: state.store.snapshots,
          activeCharId: state.charInfo?.id || '',
        });
        const selectedChar = findCharacterByAvatarOrId(items, d.selectedCharAvatar);
        glassSelector.open({
          title: '选择角色查看聊天档',
          items,
          tags: state.store.charTags,
          includeUngrouped: true,
          selectedId: selectedChar?.id || '',
          showAvatar: true,
          alwaysSearch: true,
          allowEmpty: false,
          placeholder: '搜索角色名、版本、标签或世界书…',
          onSelect: item => {
            if (!item) return;
            d.selectedCharAvatar = item.avatar || '';
            d.chats = [];
            d.chatPreviews = {};
            d.expandedChatId = '';
            renderSubpage();
            void loadBindSnapshotChats(d);
          },
        });
        return;
      }
      if (t.closest('#snap-bind-scan-btn') && d.selectedCharAvatar) {
        d.chatPreviews = {};
        await loadBindSnapshotChats(d);
        return;
      }
      const previewBtn = t.closest('[data-bind-chat-preview]');
      if (previewBtn) {
        const chatId = previewBtn.dataset.bindChatPreview;
        if (d.expandedChatId === chatId) {
          d.expandedChatId = '';
          renderBindSnapshotChatList(shell, state, d);
          return;
        }
        d.expandedChatId = chatId;
        if (!d.chatPreviews) d.chatPreviews = {};
        if (!d.chatPreviews[chatId]) {
          const targetAvatar = d.selectedCharAvatar;
          const targetStem = String(targetAvatar || '').replace(/\.[^.]+$/, '');
          const chatObj = (Array.isArray(d.chats) ? d.chats : []).find(ch => ch && ch.chatId === chatId) || null;
          const charObj = findCharacterByAvatarOrId(Host.listAllCharacters(), targetAvatar);
          const resolvedCharName = String(charObj?.name || state.charInfo?.name || targetStem || '').trim();
          d.chatPreviews[chatId] = { loading: true };
          renderBindSnapshotChatList(shell, state, d);
          try {
            const data = await Host.fetchChatPreview(targetAvatar, chatId, resolvedCharName, chatObj?.fileName || '');
            d.chatPreviews[chatId] = { loading: false, ...data };
          } catch (err) {
            d.chatPreviews[chatId] = { loading: false, error: `预览读取失败：${formatUserError(err, '请稍后重试')}` };
          }
        }
        if (shell.getSubpage() === d && d.expandedChatId === chatId) {
          renderBindSnapshotChatList(shell, state, d);
          const cardEl = shell.elSubBody?.querySelector?.(`[data-chat-card-id="${CSS.escape(chatId)}"]`);
          const scroller = shell.elSubBody;
          if (cardEl && scroller && typeof cardEl.getBoundingClientRect === 'function' && typeof scroller.getBoundingClientRect === 'function') {
            const cRect = cardEl.getBoundingClientRect();
            const sRect = scroller.getBoundingClientRect();
            if (cRect.bottom > sRect.bottom) {
              const delta = Math.min(cRect.bottom - sRect.bottom + 8, Math.max(0, cRect.top - sRect.top));
              if (delta > 0) scroller.scrollTo?.({ top: (scroller.scrollTop || 0) + delta, behavior: 'smooth' });
            } else if (cRect.top < sRect.top) {
              scroller.scrollTo?.({ top: Math.max(0, (scroller.scrollTop || 0) - (sRect.top - cRect.top) - 8), behavior: 'smooth' });
            }
          }
        }
        return;
      }
      const bindChatBtn = t.closest('[data-bind-chat]');
      if (bindChatBtn) {
        const chatId = bindChatBtn.dataset.bindChat;
        const isUnbind = state.store.bindings.chats[chatId] === d.snapshot.id;
        const charObj = findCharacterByAvatarOrId(Host.listAllCharacters(), d.selectedCharAvatar);
        const res = assignChatBinding(state.store.bindings, chatId, isUnbind ? '' : d.snapshot.id, charObj?.id || '', state.store.snapshots);
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        if (res.replaced) {
          shell.toast(`已从原方案「${res.prevSnapshotName || '其他方案'}」改绑至当前方案`, 'info');
        }
        return;
      }
    }

    // Missing audit subpage
    if (d.type === 'missingAudit') {
      if (t.closest('#snap-ma-preset-btn')) {
        glassSelector.open({
          title: '选择替代预设',
          items: buildPresetSelectorItems(state.presets, { loadedPresetName: state.loadedPresetName }),
          selectedId: d.altPreset || '',
          showAvatar: false,
          alwaysSearch: state.presets.length > 6,
          allowEmpty: true,
          emptyLabel: '跳过预设切换',
          placeholder: '搜索预设名称…',
          onSelect: item => {
            d.altPreset = item?.id || '';
            renderSubpage();
          },
        });
        return;
      }
      if (t.closest('#snap-ma-persona-btn')) {
        glassSelector.open({
          title: '选择替代 User',
          items: buildPersonaSelectorItems(state.personas, state.store.personaMeta, {
            activePersonaId: state.currentPersona?.avatar_id || '',
            avatarCacheBust: state.avatarCacheBust,
          }),
          tags: state.store.personaTags,
          includeUngrouped: true,
          selectedId: d.altPersona || '',
          showAvatar: true,
          alwaysSearch: true,
          allowEmpty: true,
          emptyLabel: '跳过 User 切换',
          placeholder: '搜索 User 名称或标签…',
          onSelect: item => {
            d.altPersona = item?.id || '';
            renderSubpage();
          },
        });
        return;
      }
      const applyRoleBtn = t.closest('[data-apply-role]');
      if (applyRoleBtn) {
        const cur = d.switchChar === null || d.switchChar === undefined
          ? state.store.settings.defaultApply?.switchCharacter === true
          : d.switchChar === true;
        d.switchChar = !cur;
        d.switchCharId = applyRoleBtn.dataset.applyRole || '';
        applyRoleBtn.setAttribute('aria-checked', String(d.switchChar));
        return;
      }
      if (t.closest('#snap-ma-apply-btn')) {
        const altPreset = d.altPreset || '';
        const altPersona = d.altPersona || '';
        const patched = structuredClone(d.snapshot);
        if (altPreset && patched.preset) patched.preset.name = altPreset;
        if (altPersona && patched.persona) {
          const pObj = state.personas.find(p => p.avatar_id === altPersona);
          if (pObj) {
            patched.persona.avatarId = pObj.avatar_id;
            patched.persona.name = pObj.name;
          }
        }
        const targetCharId = d.switchCharId || resolveSnapshotTargetCharId(patched, state.store.bindings);
        const effSwitch = d.switchChar === false
          ? ''
          : (d.switchChar === true || (d.switchChar == null && state.store.settings.defaultApply?.switchCharacter === true)
            ? (targetCharId && targetCharId !== state.charInfo?.id ? targetCharId : '')
            : '');
        shell.closeSubpage();
        await applySnapshotLive(patched, state.store, '已应用方案', {
          interactive: true,
          switchCharacterId: effSwitch,
        });
        await refreshAll(true);
        return;
      }
    }

    // Book picker subpage
    if (d.type === 'bookPicker') {
      const favorite = t.closest('[data-bp-favorite]');
      if (favorite) {
        const name = favorite.dataset.bpFavorite;
        const pins = state.store.settings.pinnedWorldbooks;
        const index = pins.indexOf(name);
        if (index >= 0) pins.splice(index, 1);
        else pins.push(name);
        persistStore(state.store);
        renderSubpage();
        return;
      }
      const bpFold = t.closest('[data-bp-section-fold]');
      if (bpFold) {
        const sid = bpFold.dataset.bpSectionFold;
        d.collapsedSections = d.collapsedSections || {};
        d.collapsedSections[sid] = !d.collapsedSections[sid];
        d.page = 1;
        renderWorldbookPickerList(shell, state, d);
        return;
      }
      const grp = t.closest('[data-bp-grp]');
      if (grp) {
        d.groupFilter = grp.dataset.bpGrp || '';
        d.page = 1;
        d._scrollPickerTop = true;
        renderSubpage();
        return;
      }
      const pick = t.closest('[data-bp-pick]');
      if (pick) {
        setActiveBook(pick.dataset.bpPick);
        state.wbManualSelectedBook = state.activeBook;
        recordRecentWorldbook(state.activeBook);
        state.expandedWbUids.clear();
        shell.closeSubpage();
        await ensureBookEntries(state.activeBook, false);
        renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
        renderFooter(shell, state);
        return;
      }
    }

    // Default open mode switch (Settings: mini vs full)
    const openModeBtn = t.closest('[data-default-open-mode]');
    if (openModeBtn && d.type === 'settings') {
      state.store.settings.defaultOpenMode = normalizeDefaultOpenMode(openModeBtn.dataset.defaultOpenMode);
      persistStore(state.store);
      renderSubpage();
      return;
    }

    // Quick Switcher click mode switch (Settings: apply vs preview)
    const qsClickModeBtn = t.closest('[data-qs-click-mode]');
    if (qsClickModeBtn && d.type === 'settings') {
      state.store.settings.quickSwitcherClickMode = qsClickModeBtn.dataset.qsClickMode === 'preview' ? 'preview' : 'apply';
      persistStore(state.store);
      quickSwitcher?.refresh?.();
      renderSubpage();
      return;
    }

    // Launcher mode switch (Settings)
    const launcherModeBtn = t.closest('[data-launcher-mode]');
    if (launcherModeBtn && d.type === 'settings') {
      const nextMode = normalizeLauncherMode(launcherModeBtn.dataset.launcherMode);
      state.store.settings.launcherMode = nextMode;
      state.store.settings.showHandle = nextMode !== 'hidden';
      persistStore(state.store);
      updateHandleConfig();
      renderSubpage();
      return;
    }

    // Appearance / Smart Ambient Glass subpage
    if (d.type === 'appearance') {
      const modeBtn = t.closest('[data-skin-mode]');
      if (modeBtn) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.appearanceMode = modeBtn.dataset.skinMode;
        skin.useAmbientEngine = true;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      const texBtn = t.closest('[data-skin-texture]');
      if (texBtn) {
        state.store.settings.skin = applyTexturePreset(state.store.settings.skin, texBtn.dataset.skinTexture);
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      const ambBtn = t.closest('[data-skin-ambient]');
      if (ambBtn) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.ambientColor = ambBtn.dataset.skinAmbient;
        skin.useAmbientEngine = true;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      const fontBtn = t.closest('[data-skin-font]');
      if (fontBtn) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.fontStyle = fontBtn.dataset.skinFont;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      const radBtn = t.closest('[data-skin-radius]');
      if (radBtn) {
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.radiusStyle = radBtn.dataset.skinRadius;
        skin.useAmbientEngine = true;
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        return;
      }
      const brandIconBtn = t.closest('[data-skin-brand-icon]');
      if (brandIconBtn) {
        const nextId = normalizeBrandIconId(brandIconBtn.dataset.skinBrandIcon);
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        skin.brandIconId = nextId;
        state.store.settings.skin = skin;
        state.store.settings.showHeaderCat = nextId !== 'text-only';
        persistStore(state.store);
        applySkinNow();
        renderHeader(shell, state);
        renderSubpage();
        if (nextId === 'custom' && !hasCustomBrandIcon()) {
          shell.toast('请先点击「上传自定义图」，当前暂用沙漏猫', 'info');
        } else {
          const label = BRAND_ICONS.find(b => b.id === nextId)?.label || nextId;
          shell.toast(`已切换图标为「${label}」`, 'success');
        }
        return;
      }
      if (t.closest('#snap-brand-icon-upload-btn')) {
        shell.shadow.getElementById('snap-brand-icon-file')?.click();
        return;
      }
      if (t.closest('#snap-brand-icon-clear-btn')) {
        await removeCustomBrandIcon();
        const skin = sanitizeSkinSettings(state.store.settings.skin);
        if (skin.brandIconId === 'custom') skin.brandIconId = 'chrono-cat';
        state.store.settings.skin = skin;
        persistStore(state.store);
        applySkinNow();
        renderHeader(shell, state);
        renderSubpage();
        shell.toast('已移除自定义图标并恢复为「沙漏猫」', 'info');
        return;
      }
      if (t.closest('[data-skin-header-cat]')) {
        state.store.settings.showHeaderCat = state.store.settings.showHeaderCat === false;
        persistStore(state.store);
        applySkinNow();
        renderHeader(shell, state);
        renderSubpage();
        return;
      }
      if (t.closest('#snap-skin-reset-btn')) {
        state.store.settings.skin = resetSkinToDefaults(state.store.settings.skin);
        persistStore(state.store);
        applySkinNow();
        renderSubpage();
        shell.toast('已恢复默认外观参数', 'info');
        return;
      }
    }

    // Settings subpage
    if (d.type === 'charDiff') {
      if (el.id === 'snap-cd-left') { d.leftId = el.value; renderSubpage(); return; }
      if (el.id === 'snap-cd-right') { d.rightId = el.value; renderSubpage(); return; }
    }
    if (d.type === 'settings') {
      const defBtn = t.closest('[data-apply-default]');
      if (defBtn) {
        const key = defBtn.dataset.applyDefault;
        state.store.settings.defaultApply = state.store.settings.defaultApply || {};
        state.store.settings.defaultApply[key] = !(state.store.settings.defaultApply[key] === true);
        persistStore(state.store);
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-reset-panel-btn')) {
        shell.resetPanelGeometry({ notify: true });
        return;
      }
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
      if (t.closest('#snap-set-native-char-bar')) {
        state.store.settings.showNativeCharBar = state.store.settings.showNativeCharBar === false;
        persistStore(state.store);
        syncNativePersonaBar();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-native-user-tag-bar')) {
        state.store.settings.showNativeUserTagBar = state.store.settings.showNativeUserTagBar === false;
        persistStore(state.store);
        syncNativePersonaBar();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-native-bar')) {
        state.store.settings.showNativePersonaBar = state.store.settings.showNativePersonaBar !== true;
        persistStore(state.store);
        syncNativePersonaBar();
        renderSubpage();
        return;
      }
      if (t.closest('#snap-eco-vault-toggle')) {
        const cur = state.store.settings.ecosystem?.apiVaultEnabled !== false;
        state.store.settings.ecosystem = { ...(state.store.settings.ecosystem || {}), apiVaultEnabled: !cur };
        persistStore(state.store);
        renderSubpage();
        return;
      }
      if (t.closest('#snap-set-greeting-lore-hint')) {
        state.store.settings.showGreetingLoreHint = state.store.settings.showGreetingLoreHint === false;
        persistStore(state.store);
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
        const now = new Date();
        const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
        downloadJsonFile(`curio-backup-${ymd}.json`, exportStoreJson(state.store));
        shell.toast('已导出全部方案备份', 'success');
        return;
      }
      if (t.closest('#snap-import-store-btn')) {
        shell.shadow.getElementById('snap-import-store-file')?.click();
        return;
      }
      if (t.closest('#snap-undo-import-btn') && state.importUndoBackup?.store) {
        state.store = sanitizeStore(state.importUndoBackup.store);
        state.importUndoBackup = null;
        persistStore(state.store);
        applySkinNow();
        updateHandleConfig();
        syncNativePersonaBar();
        renderAll();
        shell.toast(`已撤销上次导入，恢复为 ${state.store.snapshots.length} 份方案`, 'success');
        return;
      }
    }
    if (d.type === 'importBackupPreview') {
      const modeBtn = t.closest('[data-import-mode]');
      if (modeBtn) {
        d.mode = modeBtn.dataset.importMode === 'overwrite' ? 'overwrite' : 'merge';
        renderSubpage();
        return;
      }
      if (t.closest('#snap-import-confirm-btn')) {
        state.importUndoBackup = {
          savedAt: Date.now(),
          store: sanitizeStore(structuredClone(state.store)),
        };
        const isOverwrite = d.mode === 'overwrite';
        state.store = isOverwrite
          ? sanitizeStore(d.imported)
          : mergeStores(state.store, d.imported);
        persistStore(state.store);
        applySkinNow();
        updateHandleConfig();
        syncNativePersonaBar();
        shell.closeSubpage();
        renderAll();
        shell.toast(
          isOverwrite
            ? `已覆盖导入 ${state.store.snapshots.length} 份方案（可在设置页撤销）`
            : `已合并导入，当前共 ${state.store.snapshots.length} 份方案（可在设置页撤销）`,
          'success'
        );
        return;
      }
    }
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast?.(`操作失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }, { signal: ac.signal });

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
    if (ev.key === 'Escape' && state.open) {
      if (shell.closeTopOverlay?.()) {
        return;
      }
      if (glassSelector.isOpen()) {
        glassSelector.close();
        return;
      }
      if (popoverManager.hasOpenPopover()) {
        popoverManager.closeAll();
        return;
      }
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
    if (!state.open) return;
    if (themeTimer) return;
    themeTimer = window.setTimeout(() => {
      themeTimer = null;
      if (state.open) applySkinNow();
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
      await applySnapshotLive(snap, state.store, '已自动应用绑定方案');
      if (state.open) await refreshAll(true);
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
  function onGenerateAfterData(data) {
    if (!data || data.dryRun) return;
    const parts = buildLiveTokenParts();
    const messages = Array.isArray(data.prompt) ? data.prompt : null;
    const promptString = typeof data.prompt === 'string' ? data.prompt : '';
    if (!messages && !promptString) return;
    state.lastPromptCapture = {
      messages,
      promptString,
      presetText: parts.preset,
      characterText: parts.character,
      personaText: parts.persona,
      timestamp: Date.now(),
    };
    state.lastActualTokenStats = buildActualPromptBreakdown({
      ...state.lastPromptCapture,
      replyText: '',
      counter: tokenCounter,
    });
    if (state.open && state.tab === 'snapshots') patchLiveTokenBarInPlace();
  }

  function onMessageReceived() {
    if (!state.lastPromptCapture) return;
    const fullChat = Host.getActiveChatHistoryText?.() || '';
    const lastLine = fullChat.split('\n').filter(Boolean).pop() || '';
    state.lastActualTokenStats = buildActualPromptBreakdown({
      ...state.lastPromptCapture,
      replyText: lastLine,
      counter: tokenCounter,
    });
    if (state.open && state.tab === 'snapshots') patchLiveTokenBarInPlace();
  }

  eventSource.on(event_types.APP_READY, onAppReady);
  if (event_types.GENERATE_AFTER_DATA) eventSource.on(event_types.GENERATE_AFTER_DATA, onGenerateAfterData);
  if (event_types.MESSAGE_RECEIVED) eventSource.on(event_types.MESSAGE_RECEIVED, onMessageReceived);

  activeCleanup = () => {
    ac.abort();
    liveSync.close();
    state.open = false;
    if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = null; }
    if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = null; }
    if (tokenTimer) { window.clearTimeout(tokenTimer); tokenTimer = null; }
    tokenCounter.clear();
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
