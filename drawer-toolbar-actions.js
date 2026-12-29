import { buildCleanCopyText, formatActionError, formatUserError } from './core.js';
import { WB_SORT_MODES } from './local-entry-schemes.js';
import { openGlassSelectMenu } from './glass-select-menu.js';
import { buildPresetSelectorItems } from './selector-model.js';
import { Host, applyPresetLocalSchemeLive, emitWindowEvent, persistStore } from './api.js';
import { preserveScrollPosition } from './scroll-preserve.js';
import { ICONS } from './drawer.js';
import {
  renderFooter,
  renderHomeGroupPopoverGrid,
  renderPresetBody,
  renderPresetTab,
  renderRegexBody,
  renderRegexTab,
  renderSnapshotsBody,
  renderSnapshotsTab,
  renderWorldbookBody,
  renderWorldbookTab,
  visiblePresetGroupNodes,
  presetNodeCollapsed,
  presetFoldKey,
  viewingPresetName,
} from './tabs.js';
import { pickDefaultNonEmptyScope } from './background-picker.js';
import { openPresetSchemesModal, openSavePresetAsModal, openWorldbookSchemesModal } from './local-entry-schemes-modal.js';
import { OPEN_MODE_LABELS, normalizeDefaultOpenMode } from './quick-switcher-model.js';
import { copyTextSafe } from './drawer-dom.js';
import {
  ensureWbPickerSession,
  recordRecentWorldbook,
  renderInlineWorldbookPickerList,
  syncWbPickerScroll,
} from './worldbook-picker.js';

export function bindDrawerToolbarEvents(shell, state, {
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
  signal,
  snapSearchCtrl,
  syncHomeStickyStuck,
  syncPresetViewData,
}) {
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
  }, { signal });

  shell.elToolbar.addEventListener('change', async ev => {
    const inp = ev.target?.closest?.('[data-token-entry-toggle]');
    if (!inp) return;
    ev.stopPropagation();
    const bk = inp.dataset.tokenEntryToggle;
    const uidNum = Number(inp.dataset.uid);
    const nextEnabled = !!inp.checked;
    if (!bk || !Number.isFinite(uidNum)) return;
    inp.disabled = true;
    try {
      await Host.toggleWorldbookEntry(bk, uidNum, nextEnabled);
      const cached = getCachedBookEntries(bk);
      if (Array.isArray(cached)) {
        const hit = cached.find(e => Number(e.uid) === uidNum);
        if (hit) {
          hit.enabled = nextEnabled;
          hit.disable = !nextEnabled;
        }
      }
      scheduleLiveTokenStats();
      patchLiveTokenBarInPlace();
    } catch (err) {
      inp.checked = !nextEnabled;
      shell.toast('切换条目开关失败：' + formatUserError(err), 'error');
    } finally {
      inp.disabled = false;
    }
  }, { signal });

  shell.elToolbar.addEventListener('pointerdown', ev => {
    const t = ev.target;
    if (t?.closest?.('#snap-wb-picker-dropdown, #snap-pr-picker-dropdown, [data-action="close-wb-picker"], [data-action="close-pr-picker"]')) {
      ev.stopPropagation();
    }
  }, { signal });

  async function handleDashboardAndTokenClick(ev) {
    const t = ev.target;
    if (t.closest('#snap-token-bar-toggle')) {
      state.tokenBarExpanded = !state.tokenBarExpanded;
      patchLiveTokenBarInPlace();
      return true;
    }
    const tokenViewBtn = t.closest('[data-token-view]');
    if (tokenViewBtn) {
      state.tokenViewMode = tokenViewBtn.dataset.tokenView === 'actual' ? 'actual' : 'estimate';
      patchLiveTokenBarInPlace();
      return true;
    }
    if (t.closest('[data-token-wb-toggle]')) {
      state.tokenWbExpanded = !state.tokenWbExpanded;
      patchLiveTokenBarInPlace();
      return true;
    }
    const tokUnmountBtn = t.closest('[data-token-book-unmount]');
    if (tokUnmountBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const bk = tokUnmountBtn.dataset.tokenBookUnmount;
      const role = tokUnmountBtn.dataset.tokenBookRole || 'global';
      if (!bk) return true;
      let ok = false;
      if (role === 'global') {
        const next = (state.globalWorldbooks || []).filter(b => b !== bk);
        ok = await Host.setGlobalWorldbooks(next);
      } else if (role === 'primary') {
        ok = await Host.setCharPrimaryWorldbook('');
      } else if (role === 'additional') {
        const next = (state.charWorldbooks?.additional || []).filter(b => b !== bk);
        ok = await Host.setCharAdditionalWorldbooks(next);
      } else if (role === 'chat') {
        ok = await Host.setChatWorldbook?.('');
      }
      if (ok) {
        shell.toast?.(`已卸载世界书「${bk}」`, 'success');
        await refreshAll(true);
      }
      return true;
    }
    const tokShowAllBtn = t.closest('[data-token-book-show-all]');
    if (tokShowAllBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const bk = tokShowAllBtn.dataset.tokenBookShowAll;
      if (!bk) return true;
      if (!(state.tokenShowAllEntries instanceof Set)) state.tokenShowAllEntries = new Set();
      state.tokenShowAllEntries.add(bk);
      patchLiveTokenBarInPlace();
      return true;
    }
    const liveModBtn = t.closest('[data-live-module]');
    if (liveModBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      popoverManager.closeAll();
      const mod = liveModBtn.dataset.liveModule;
      if (mod && typeof openLiveModuleSubpage === 'function') {
        openLiveModuleSubpage(mod);
      }
      return true;
    }
    const dashboardTab = t.closest('[data-dashboard-tab]');
    if (dashboardTab) {
      popoverManager.closeAll();
      snapSearchCtrl.cancelAll();
      listSearchCtrl?.cancelAll?.();
      const nextTab = dashboardTab.dataset.dashboardTab;
      const isCurrent = beginTabSwitch(nextTab);
      state.tab = nextTab;
      if (nextTab === 'char' && !state.charAutoExpandedOnce) {
        state.charAutoExpandedOnce = true;
        state.selectedCharId = (state.charInfo?.id && state.chatId) ? state.charInfo.id : '';
      }
      if (nextTab === 'user') {
        state.userView = 'main';
        if (!state.userAutoExpandedOnce) {
          state.userAutoExpandedOnce = true;
          state.selectedPersonaId = state.currentPersona?.avatar_id || '';
        }
      }
      if (nextTab === 'worldbook') {
        if (!state.wbManualSelectedBook && (!state.activeBook || !state.worldbooks.includes(state.activeBook))) setActiveBook(resolveDefaultActiveWorldbook());
        if (state.activeBook) await ensureBookEntries(state.activeBook, false);
        if (!isCurrent()) return true;
      }
      if (nextTab === 'regex') {
        const [gList, cList, pList] = await Promise.all([
          Host.getRegexes('global'),
          Host.getRegexes('character'),
          Host.getRegexes('preset'),
        ]);
        if (!isCurrent()) return true;
        const byScope = { global: gList || [], character: cList || [], preset: pList || [] };
        state.regexScopeCounts = { global: byScope.global.length, character: byScope.character.length, preset: byScope.preset.length };
        state.regexScopeManual = false;
        state.regexScope = pickDefaultNonEmptyScope(state.regexScopeCounts);
        state.regexList = byScope[state.regexScope] || [];
      }
      if (nextTab === 'preset') syncPresetViewData();
      if (isCurrent()) renderAll();
      return true;
    }
    return false;
  }

  shell.elFooter?.addEventListener?.('click', ev => {
    if (state.tab === 'snapshots' && state.homeSegment === 'status' && ev.target?.closest?.('#snap-save-new-btn')) {
      ev.preventDefault();
      openSaveSnapshotSubpage();
    }
  }, { signal });

  shell.elBody.addEventListener('click', async ev => {
    try {
      if (state.tab !== 'snapshots' || state.homeSegment !== 'status') return;
      if (ev.target?.closest?.('#snap-save-new-btn')) {
        ev.preventDefault();
        openSaveSnapshotSubpage();
        return;
      }
      await handleDashboardAndTokenClick(ev);
    } catch (err) {
      shell.toast?.(formatActionError('执行当前状态操作', err), 'error');
    }
  }, { signal });

  shell.elToolbar.addEventListener('click', async ev => {
    try {
      const t = ev.target;

      const homeSegBtn = t.closest('[data-home-seg]');
      if (homeSegBtn) {
        ev.preventDefault();
        const nextSeg = homeSegBtn.dataset.homeSeg === 'status' ? 'status' : 'schemes';
        if (state.homeSegment !== nextSeg) {
          popoverManager.closeAll();
          state.homeSegment = nextSeg;
          shell.elBody.scrollTop = 0;
          renderSnapshotsTab(shell, state);
          renderFooter(shell, state);
          if (nextSeg === 'status') scheduleLiveTokenStats?.();
        }
        return;
      }

      if (await handleDashboardAndTokenClick(ev)) return;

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
      const tokUnmountBtn = t.closest('[data-token-book-unmount]');
      if (tokUnmountBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const bk = tokUnmountBtn.dataset.tokenBookUnmount;
        const role = tokUnmountBtn.dataset.tokenBookRole || 'global';
        if (!bk) return;
        let ok = false;
        if (role === 'global') {
          const next = Host.getGlobalWorldbooks().filter(x => x !== bk);
          await Host.setGlobalWorldbooks(next);
          state.globalWorldbooks = Host.getGlobalWorldbooks();
          ok = !state.globalWorldbooks.includes(bk);
        } else if (role === 'primary') {
          if (Host.getCharWorldbooks().primary === bk) {
            ok = await Host.setCharPrimaryWorldbook(null);
          }
          state.charWorldbooks = Host.getCharWorldbooks();
        } else if (role === 'additional') {
          const next = (Host.getCharWorldbooks().additional || []).filter(x => x !== bk);
          ok = await Host.setCharAdditionalWorldbooks(next);
          if (ok && state.charWorldbooks) state.charWorldbooks.additional = next;
        } else if (role === 'chat') {
          if (Host.getChatWorldbook() === bk) {
            ok = await Host.setChatWorldbook(null);
          }
          state.chatWorldbook = Host.getChatWorldbook();
        }
        if (ok) {
          state.tokenExpandedBooks?.delete?.(bk);
          scheduleLiveTokenStats();
          renderSnapshotsTab(shell, state);
          shell.toast(`已${role === 'global' ? '关闭' : '解绑'}世界书「${bk}」`, 'success');
        } else {
          shell.toast(`未能${role === 'global' ? '关闭' : '解绑'}世界书「${bk}」`, 'warning');
        }
        return;
      }
      const tokBookExpBtn = t.closest('[data-token-book-expand]');
      if (tokBookExpBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const bk = tokBookExpBtn.dataset.tokenBookExpand;
        if (!bk) return;
        if (!(state.tokenExpandedBooks instanceof Set)) state.tokenExpandedBooks = new Set();
        if (state.tokenExpandedBooks.has(bk)) {
          state.tokenExpandedBooks.delete(bk);
          patchLiveTokenBarInPlace();
        } else {
          state.tokenExpandedBooks.add(bk);
          patchLiveTokenBarInPlace();
          if (!Array.isArray(getCachedBookEntries(bk))) {
            try {
              const res = await Host.fetchWorldbookEntriesResult(bk);
              if (res.ok && Array.isArray(res.entries)) {
                setCachedBookEntries(bk, res.entries);
                scheduleLiveTokenStats();
                patchLiveTokenBarInPlace();
              } else {
                state.tokenExpandedBooks.delete(bk);
                patchLiveTokenBarInPlace();
                shell.toast('无法读取世界书条目', 'warning');
              }
            } catch (_) {}
          }
        }
        return;
      }
      const tokShowAllBtn = t.closest('[data-token-book-show-all]');
      if (tokShowAllBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const bk = tokShowAllBtn.dataset.tokenBookShowAll;
        if (!bk) return;
        if (!(state.tokenShowAllEntries instanceof Set)) state.tokenShowAllEntries = new Set();
        state.tokenShowAllEntries.add(bk);
        patchLiveTokenBarInPlace();
        return;
      }

      const dashboardTab = t.closest('[data-dashboard-tab]');
      if (dashboardTab) {
        popoverManager.closeAll();
        snapSearchCtrl.cancelAll();
        listSearchCtrl?.cancelAll?.();
        const nextTab = dashboardTab.dataset.dashboardTab;
        const isCurrent = beginTabSwitch(nextTab);
        state.tab = nextTab;
        if (nextTab === 'char' && !state.charAutoExpandedOnce) {
          state.charAutoExpandedOnce = true;
          state.selectedCharId = (state.charInfo?.id && state.chatId) ? state.charInfo.id : '';
        }
        if (nextTab === 'user') {
          state.userView = 'main';
          if (!state.userAutoExpandedOnce) {
            state.userAutoExpandedOnce = true;
            state.selectedPersonaId = state.currentPersona?.avatar_id || '';
          }
        }
        if (nextTab === 'worldbook') {
          if (!state.wbManualSelectedBook && (!state.activeBook || !state.worldbooks.includes(state.activeBook))) setActiveBook(resolveDefaultActiveWorldbook());
          if (state.activeBook) await ensureBookEntries(state.activeBook, false);
          if (!isCurrent()) return;
        }
        if (nextTab === 'regex') {
          const [gList, cList, pList] = await Promise.all([
            Host.getRegexes('global'),
            Host.getRegexes('character'),
            Host.getRegexes('preset'),
          ]);
          if (!isCurrent()) return;
          const byScope = { global: gList || [], character: cList || [], preset: pList || [] };
          state.regexScopeCounts = { global: byScope.global.length, character: byScope.character.length, preset: byScope.preset.length };
          state.regexScopeManual = false;
          state.regexScope = pickDefaultNonEmptyScope(state.regexScopeCounts);
          state.regexList = byScope[state.regexScope] || [];
        }
        if (nextTab === 'preset') syncPresetViewData();
        if (isCurrent()) renderAll();
        return;
      }

      if (t.closest('#snap-preset-picker-btn')) {
        ev.stopPropagation();
        if (typeof setPresetPickerOpen === 'function') {
          setPresetPickerOpen(!state.presetPickerOpen);
        }
        return;
      }
      if (t.closest('[data-action="close-pr-picker"]')) {
        ev.preventDefault();
        ev.stopPropagation();
        setPresetPickerOpen?.(false);
        return;
      }
      if (t.closest('#snap-pr-picker-dropdown')) {
        ev.stopPropagation();
        handlePresetPickerDropdownClick(t, shell, state, { setPresetPickerOpen, syncPresetViewData, renderPresetTab, renderFooter });
        if (shell.elBody) shell.elBody.scrollTop = 0;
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
        state.store.settings.snapSortBy = mode;
        state.snapFrozenOrderIds = null;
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

      if (t.closest('#snap-book-picker-btn')) {
        ev.stopPropagation();
        if (typeof setWorldbookPickerOpen === 'function') {
          setWorldbookPickerOpen(!state.wbPickerOpen);
        } else {
          shell.openSubpage({ type: 'bookPicker' });
        }
        return;
      }
      if (t.closest('[data-action="close-wb-picker"]')) {
        ev.preventDefault();
        ev.stopPropagation();
        setWorldbookPickerOpen?.(false);
        return;
      }
      if (t.closest('#snap-wb-picker-dropdown')) {
        ev.stopPropagation();
        const favorite = t.closest('[data-bp-favorite]');
        if (favorite) {
          ev.stopPropagation();
          const name = favorite.dataset.bpFavorite;
          const pins = state.store.settings.pinnedWorldbooks;
          const idx = pins.indexOf(name);
          if (idx >= 0) pins.splice(idx, 1);
          else pins.push(name);
          persistStore(state.store);
          renderInlineWorldbookPickerList(shell, state);
          return;
        }
        const bpFold = t.closest('[data-bp-section-fold]');
        if (bpFold) {
          ev.stopPropagation();
          const sid = bpFold.dataset.bpSectionFold;
          const session = ensureWbPickerSession(state);
          session.collapsedSections = session.collapsedSections || {};
          session.collapsedSections[sid] = !session.collapsedSections[sid];
          renderInlineWorldbookPickerList(shell, state);
          return;
        }
        const bpGrp = t.closest('[data-bp-grp]');
        if (bpGrp) {
          ev.stopPropagation();
          const session = ensureWbPickerSession(state);
          session.filter = bpGrp.dataset.bpGrp || '';
          if (session.filter) { session.collapsedSections = { ...(session.collapsedSections || {}), [session.filter]: false }; }
          session.scrollTop = 0;
          renderInlineWorldbookPickerList(shell, state, { resetScroll: true });
          return;
        }
        const bpPick = t.closest('[data-bp-pick]');
        if (bpPick) {
          ev.stopPropagation();
          const listEl = shell.elToolbar?.querySelector?.('#snap-wb-picker-list');
          if (listEl) syncWbPickerScroll(state, listEl.scrollTop);
          setActiveBook(bpPick.dataset.bpPick);
          state.wbManualSelectedBook = state.activeBook;
          recordRecentWorldbook(state.activeBook);
          state.expandedWbUids.clear();
          setWorldbookPickerOpen?.(false);
          await ensureBookEntries(state.activeBook, false);
          renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
          renderFooter(shell, state);
          return;
        }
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
          signal,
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
        state.wbManualSelectedBook = state.activeBook;
        const cur = Host.getGlobalWorldbooks();
        const next = cur.includes(state.activeBook) ? cur.filter(x => x !== state.activeBook) : [...cur, state.activeBook];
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
        state.wbNewEntryDraft = { book: state.activeBook, name: '', content: '', strategyType: 'constant' };
        renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
        shell.elBody.scrollTo?.({ top: 0, behavior: 'smooth' });
        shell.elBody.querySelector?.('[data-wb-new-name]')?.focus?.();
        return;
      }
      if (t.closest('#snap-wb-copy-btn') && state.activeBook) {
        const entries = await ensureBookEntries(state.activeBook, false);
        await copyTextSafe(buildCleanCopyText(entries.filter(e => e.enabled)), shell.toast);
        return;
      }
      const wbSortTrigger = t.closest('[data-wb-sort-trigger]');
      if (wbSortTrigger) {
        ev.preventDefault(); ev.stopPropagation();
        openGlassSelectMenu(wbSortTrigger, {
          options: WB_SORT_MODES.map(m => ({ value: m.id, label: m.label })), selectedValue: state.store?.settings?.wbSort || 'custom', ariaLabel: '条目排序', align: 'right',
          onSelect: val => {
            state.store.settings.wbSort = val || 'custom'; persistStore(state.store); wbSortTrigger.dataset.wbSortVal = state.store.settings.wbSort;
            const span = wbSortTrigger.querySelector('span'); const found = WB_SORT_MODES.find(m => m.id === state.store.settings.wbSort);
            if (span && found) span.textContent = found.label;
            renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
          },
        });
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
          getPresetNorm: () => state.livePresetNorm,
          appliesToDraft: false,
          applyScheme: isForeign
            ? async () => {
                shell.toast('当前处于预设预览模式，请先「设为当前」再应用条目方案', 'warning');
                return { changed: 0, skipped: true };
              }
            : scheme => editActivePreset(Object.keys(scheme.prompts || {}), () => applyPresetLocalSchemeLive(presetName, scheme, state.store), { groupIds: Object.keys(scheme.groups || {}) }),
          onAfterApply: async res => {
            if (res?.skipped === true || state.loadedPresetName !== presetName || state.tab !== 'preset') return;
            renderPresetTab(shell, state);
          },
          onSchemesChange: () => {
            const btn = shell.elToolbar?.querySelector?.('#snap-pr-schemes-btn');
            const count = Array.isArray(state.store?.presetSchemes?.[presetName]) ? state.store.presetSchemes[presetName].length : 0;
            if (btn) btn.textContent = `条目方案${count ? ` ${count}` : ''}`;
          },
          onSaveFullSnapshot: () => openSaveSnapshotSubpage(),
          signal,
        });
        return;
      }
      if (t.closest('#snap-pr-save-preset-btn')) {
        const dirtyCount = Math.max(0, Number(state.presetDirtyCount) || 0);
        if (dirtyCount === 0) return;
        const presetName = state.loadedPresetName;
        try {
          const savedName = await persistActivePreset();
          shell.toast(`已更新预设「${savedName}」`, 'success');
        } catch (err) {
          shell.toast(`更新预设失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        if (isActivePresetView(presetName)) renderPresetTab(shell, state);
        return;
      }
      if (t.closest('#snap-pr-save-as-btn') || t.closest('#snap-pr-save-as-menu-btn')) {
        openSavePresetAsModal(shell, state, {
          defaultName: state.loadedPresetName || '',
          onSaved: async savedName => {
            clearPresetDirty();
            await refreshAll(false);
            shell.toast(`已另存为新预设「${savedName}」`, 'success');
          },
          signal,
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
        const presetName = state.loadedPresetName;
        try {
          const savedName = await persistActivePreset();
          shell.toast(`已写入预设文件「${savedName}」`, 'success');
        } catch (err) {
          shell.toast(`保存预设失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        if (isActivePresetView(presetName)) renderPresetTab(shell, state);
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
      shell.toast?.(formatActionError('执行工具栏操作', err), 'error');
    }
  }, { signal });
}
