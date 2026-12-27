import { generateAutoSchemeName } from './local-entry-schemes.js';
import { createActionGate } from './action-gate.js';
import {
  assignCharacterBinding,
  assignChatBinding,
  computeSuggestedBindMode,
  findCharacterByAvatarOrId,
  formatUserError,
  exportStoreJson,
  nameWithSnapshotRoute,
  inspectImportJson,
  mergeStores,
  sanitizeStore,
  resolveSnapshotTargetCharId,
  shouldSwitchSnapshotCharacter,
  splitSnapshotRoute,
} from './core.js';
import { CHAR_VERSION_TEXT_FIELDS, normalizeSnapshotCharVersion, pickCharVersionFields, resolveSnapshotCharVersion } from './char-versions.js';
import { isEventComposing } from './ime-search.js';
import { buildCharacterSelectorItems, buildPersonaSelectorItems, buildPresetSelectorItems } from './selector-model.js';
import {
  Host,
  applyLiveApiConfigWithHistory,
  applyLiveBackgroundWithHistory,
  applyLiveHelperScriptsWithHistory,
  applyLiveThemeWithHistory,
  applySnapshotLive,
  captureLiveSnapshot,
  getCurrentHostBackground,
  getCurrentHostTheme,
  getEffectiveThemeAdapter,
  listAvailableBackgrounds,
  listInstalledThemes,
  persistStore,
  restoreHistoryEntryById,
  deleteHistoryEntry,
  clearHistoryStack,
} from './api.js';
import { normalizeBallSize, normalizeLauncherMode } from './floating-panel.js';
import {
  AMBIENT_SWATCHES,
  applyTexturePreset,
  resetSkinToDefaults,
  sanitizeSkinSettings,
} from './skin.js';
import { renderFooter, renderHeader, renderSnapshotsTab, renderWorldbookTab } from './tabs.js';
import { ensureWbPickerSession, recordRecentWorldbook, renderWorldbookPickerList, syncWbPickerScroll } from './worldbook-picker.js';
import { openThemeMgrPanel } from './theme-mgr-bridge.js';
import {
  BRAND_ICONS,
  hasCustomBrandIcon,
  normalizeBrandIconId,
  removeCustomBrandIcon,
  saveCustomBrandIconFile,
} from './brand-icon.js';
import { normalizeDefaultOpenMode } from './quick-switcher-model.js';
import { countHelperScripts } from './tavern-helper-scripts.js';
import {
  renderBindSnapshotCharList,
  renderBindSnapshotChatList,
  renderLiveThemeResults,
  renderLiveScriptsResults,
  renderSaveSnapshotBookList,
  renderSaveSnapshotHelperScriptsList,
  renderSaveSnapshotSceneTags,
} from './subpages.js';
import { downloadJsonFile } from './drawer-dom.js';
import { markSnapshotDraftDirty, syncSnapshotDraftDirty } from './snapshot-detail-actions.js';

export function bindDrawerSubpageEvents(shell, state, {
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
  signal,
  syncNativePersonaBar,
  syncSaveBindModeUi,
  updateHandleConfig,
}) {
  let historyBusy = false;
  const subpageComposing = new WeakSet();

  function syncSubpageDraftText(el) {
    const d = shell.getSubpage();
    if (!d) return;
    if (d.type === 'saveSnapshot') {
      if (['snap-ss-name', 'snap-ss-group', 'snap-ss-note'].includes(el.id)) d.dirty = true;
      if (el.id === 'snap-ss-name') d.name = el.value;
      else if (el.id === 'snap-ss-group') {
        d.group = el.value;
        shell.elSubBody.querySelectorAll('[data-ss-pick-group]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.ssPickGroup === d.group.trim());
        });
      }
      else if (el.id === 'snap-ss-note') d.note = el.value;
    } else if (d.type === 'editSnapshotMeta') {
      if (['snap-em-name', 'snap-em-group', 'snap-em-note'].includes(el.id)) d.dirty = true;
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
      const charField = el.dataset?.vsCvField;
      if (el.id === 'snap-vs-cv-name' || CHAR_VERSION_TEXT_FIELDS.includes(charField)) {
        const draft = d.draft;
        const versions = state.store.charVersions?.[draft.charId] || [];
        const version = normalizeSnapshotCharVersion(draft.charVersion) || { id: '', name: '自定义设定' };
        if (el.id === 'snap-vs-cv-name') {
          version.name = el.value;
        } else {
          const fields = resolveSnapshotCharVersion(version, versions)?.fields || pickCharVersionFields();
          version.fields = { ...fields, [charField]: el.value };
        }
        draft.charVersion = version;
        d.draft.scope.charVersion = true;
        syncSnapshotDraftDirty(shell, d);
      } else if (el.id === 'snap-vs-persona-name' || el.id === 'snap-vs-persona-desc') {
        if (!d.draft.persona) d.draft.persona = { avatarId: '', name: '', description: '', lorebook: '' };
        if (el.id === 'snap-vs-persona-name') d.draft.persona.name = el.value;
        if (el.id === 'snap-vs-persona-desc') d.draft.persona.description = el.value;
        d.draft.scope.persona = true;
        syncSnapshotDraftDirty(shell, d);
      } else if (el.id === 'snap-vs-persona-ver-name') {
        d.personaVerNameDraft = el.value;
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
  }, { signal });

  shell.elSubpage.addEventListener('compositionstart', ev => {
    if (ev.target) subpageComposing.add(ev.target);
  }, { signal });

  shell.elSubBody.addEventListener('error', ev => {
    const img = ev.target;
    if (!img || img.tagName !== 'IMG') return;
    const fallback = img.dataset?.bgFallback;
    if (!fallback || img.dataset.bgFallbackDone === '1') return;
    img.dataset.bgFallbackDone = '1';
    img.src = fallback;
  }, { capture: true, signal });

  shell.elSubpage.addEventListener('compositionend', ev => {
    if (ev.target) subpageComposing.delete(ev.target);
    const d = shell.getSubpage();
    if (d?.type === 'liveTheme' && ev.target?.id === 'snap-live-theme-search') {
      d.query = ev.target.value || '';
      d.themePage = 1;
      d.bgPage = 1;
      renderLiveThemeResults(shell, state, d);
      return;
    }
    if (d?.type === 'liveScripts' && ev.target?.id === 'snap-live-scripts-search') {
      d.query = ev.target.value || '';
      d.page = 1;
      renderLiveScriptsResults(shell, state, d);
      return;
    }
    syncSubpageDraftText(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('input', ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;
    if (isEventComposing(ev, subpageComposing)) return;
    if (d.type === 'liveTheme' && el.id === 'snap-live-theme-search') {
      d.query = el.value || '';
      d.themePage = 1;
      d.bgPage = 1;
      renderLiveThemeResults(shell, state, d);
      return;
    }
    if (d.type === 'liveScripts' && el.id === 'snap-live-scripts-search') {
      d.query = el.value || '';
      d.page = 1;
      renderLiveScriptsResults(shell, state, d);
      return;
    }
    if (d.type === 'settings' && el.id === 'snap-set-ball-size') {
      el.previousElementSibling.querySelector('output').value = `${el.value}px`;
      el.style.setProperty('--range-pct', `${(el.valueAsNumber - Number(el.min)) / (Number(el.max) - Number(el.min)) * 100}%`);
      return;
    }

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
        applySkinNow();
      }
      return;
    }

    syncSubpageDraftText(el);
  }, { signal });

  shell.elSubpage.addEventListener('change', async ev => {
    const el = ev.target;
    const d = shell.getSubpage();
    if (!d) return;

    if (d.type === 'appearance' && ['snap-skin-opacity', 'snap-skin-blur', 'snap-skin-ambient-custom'].includes(el.id)) {
      persistStore(state.store);
      return;
    }
    if (d.type === 'settings' && el.id === 'snap-set-ball-size') {
      state.store.settings.ballSize = normalizeBallSize(el.value);
      persistStore(state.store);
      updateHandleConfig();
      return;
    }

    if (d.type === 'saveSnapshot') {
      if (el.dataset.ssScope) {
        const key = el.dataset.ssScope;
        const checked = !!el.checked;
        d.dirty = true;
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
        if (key === 'theme' || key === 'background' || key === 'avatars' || key === 'helperScripts') {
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
        d.dirty = true;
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
      d.dirty = true;
      d.scope[el.dataset.emScope] = !!el.checked;
      return;
    }

    if (d.type === 'bindSnapshot' && el.id === 'snap-bind-chat-char') {
      d.selectedCharAvatar = el.value;
      d.chats = [];
      await loadBindSnapshotChats(d);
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
  }, { signal });

  const clickGate = createActionGate();
  shell.elSubpage.addEventListener('click', async ev => {
    try {
      if (!clickGate.acquire(ev)) return;
    const historyBtn = ev.target.closest('[data-history-restore], [data-history-delete], [data-history-clear]');
    if (historyBtn) {
      if (historyBusy) return;
      if (historyBtn.hasAttribute('data-history-clear') && !shell.isConfirmArmed('history-clear')) {
        shell.armConfirm('history-clear');
        historyBtn.textContent = '确认清空历史';
        return;
      }
      historyBusy = true;
      historyBtn.disabled = true;
      try {
        if (historyBtn.hasAttribute('data-history-restore')) {
          const res = await restoreHistoryEntryById(state.store, historyBtn.dataset.historyRestore);
          if (!res.ok) shell.toast(res.message || (res.busy ? '正在恢复，请稍候' : '记录不存在或备份失败'), 'warning');
          else {
            state.lastPersonaOverwriteUndo = null;
            await refreshAll(true);
            shell.toast(res.message || '已回到所选记录', res.message ? 'warning' : 'success');
          }
        } else {
          const changed = historyBtn.hasAttribute('data-history-delete')
            ? deleteHistoryEntry(state.store, historyBtn.dataset.historyDelete)
            : clearHistoryStack(state.store);
          if (!changed) shell.toast('操作未执行，历史已变化或正在恢复', 'warning');
          else {
            shell.clearConfirm('history-clear');
            renderHeader(shell, state);
          }
        }
      } catch (err) { shell.toast(`历史操作失败：${formatUserError(err)}`, 'error'); }
      finally {
        historyBusy = false;
        if (state.open && shell.getSubpage()?.type === 'history') renderSubpage();
      }
      return;
    }

      const t = ev.target;
      if (t.closest('#snap-sub-close-btn')) {
        closeDrawer();
        return;
      }
      const d = shell.getSubpage();
      if (!d) return;

      if (t.closest('#snap-sub-back-btn') || t.closest('#snap-sub-cancel-btn')) {
        requestSubpageBack();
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
          d.dirty = true;
          d.name = fillBtn.dataset.ssFillName;
          const nameInp = shell.shadow.getElementById('snap-ss-name');
          if (nameInp) nameInp.value = d.name;
          renderSaveSnapshotSceneTags(shell, state, d);
          return;
        }
        const pickGroupBtn = t.closest('[data-ss-pick-group]');
        if (pickGroupBtn) {
          const picked = pickGroupBtn.dataset.ssPickGroup || '';
          d.dirty = true;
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
          d.dirty = true;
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
          const key = `delete-scene-tag:${targetTag}`;
          if (!shell.isConfirmArmed(key)) {
            shell.armConfirm(key);
            shell.toast(`再点一次移除标签「${targetTag}」`, 'warning');
            return;
          }
          shell.clearConfirm(key);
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
        if (t.closest('#snap-ss-wb-collapse-all')) {
          if (!d.bookGroupOpen || typeof d.bookGroupOpen !== 'object') d.bookGroupOpen = {};
          shell.elSubBody.querySelectorAll('[data-ss-wb-group]').forEach(el => {
            const gid = el.dataset.ssWbGroup;
            if (gid) d.bookGroupOpen[gid] = false;
          });
          Object.keys(d.bookGroupOpen).forEach(k => { d.bookGroupOpen[k] = false; });
          if (d.expandedWbBooks instanceof Set) d.expandedWbBooks.clear();
          renderSaveSnapshotBookList(shell, state, d);
          return;
        }
        const wbBatchBtn = t.closest('[data-ss-wb-book-batch]');
        if (wbBatchBtn) {
          const bk = wbBatchBtn.dataset.ssWbBook;
          const nextOn = wbBatchBtn.dataset.ssWbBookBatch === 'on';
          const cached = state.bookEntriesCache.get(bk);
          if (bk && Array.isArray(cached)) {
            if (!d.bookEntryOverrides || typeof d.bookEntryOverrides !== 'object') d.bookEntryOverrides = {};
            const ov = d.bookEntryOverrides[bk] || (d.bookEntryOverrides[bk] = {});
            cached.forEach(e => { ov[String(e.uid)] = nextOn; });
            d.dirty = true;
            renderSaveSnapshotBookList(shell, state, d);
          }
          return;
        }
        const wbMoreBtn = t.closest('[data-ss-wb-more]');
        if (wbMoreBtn) {
          const bk = wbMoreBtn.dataset.ssWbMore;
          if (!d.bookEntryLimits || typeof d.bookEntryLimits !== 'object') d.bookEntryLimits = {};
          const cur = Number.isFinite(d.bookEntryLimits[bk]) ? d.bookEntryLimits[bk] : 60;
          d.bookEntryLimits[bk] = cur + 80;
          renderSaveSnapshotBookList(shell, state, d);
          return;
        }
        const wbMoreAllBtn = t.closest('[data-ss-wb-more-all]');
        if (wbMoreAllBtn) {
          const bk = wbMoreAllBtn.dataset.ssWbMoreAll;
          if (!d.bookEntryLimits || typeof d.bookEntryLimits !== 'object') d.bookEntryLimits = {};
          d.bookEntryLimits[bk] = 'all';
          renderSaveSnapshotBookList(shell, state, d);
          return;
        }
        const wbEntrySw = t.closest('[data-ss-wb-entry-uid]');
        if (wbEntrySw) {
          const bk = wbEntrySw.dataset.ssWbEntryBook;
          const entryUid = wbEntrySw.dataset.ssWbEntryUid;
          const prevOn = wbEntrySw.getAttribute('aria-checked') === 'true';
          const nextOn = !prevOn;
          const applyLocalEntryState = (isOn) => {
            if (!d.bookEntryOverrides || typeof d.bookEntryOverrides !== 'object') d.bookEntryOverrides = {};
            if (!d.bookEntryOverrides[bk]) d.bookEntryOverrides[bk] = {};
            d.bookEntryOverrides[bk][String(entryUid)] = isOn;
            d.dirty = true;
            shell.elSubBody.querySelectorAll('[data-ss-wb-entry-uid]').forEach(sw => {
              if (sw.dataset.ssWbEntryBook === bk && sw.dataset.ssWbEntryUid === entryUid) {
                sw.setAttribute('aria-checked', String(isOn));
              }
            });
            const cached = state.bookEntriesCache.get(bk);
            if (Array.isArray(cached)) {
              const ov = d.bookEntryOverrides[bk] || {};
              const onCnt = cached.filter(e => (Object.prototype.hasOwnProperty.call(ov, String(e.uid)) ? !!ov[String(e.uid)] : e.enabled !== false)).length;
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
          return;
        }
        const hsFoldBtn = t.closest('[data-ss-hs-fold]');
        if (hsFoldBtn) {
          d.hsPanelOpen = !d.hsPanelOpen;
          renderSubpage();
          return;
        }
        const hsScopeBtn = t.closest('[data-ss-hs-scope]');
        if (hsScopeBtn) {
          const nextSc = hsScopeBtn.dataset.ssHsScope === 'local' ? 'local' : 'global';
          if (d.hsScope !== nextSc) {
            d.hsScope = nextSc;
            renderSubpage();
          }
          return;
        }
        const syncSaveHsCountersInPlace = () => {
          const cnt = countHelperScripts(d.helperScriptsDraft);
          const badge = shell.shadow.getElementById('snap-ss-hs-count');
          if (badge) badge.textContent = `已开 ${cnt.on}/${cnt.total}`;
          const tileBtn = shell.elSubBody.querySelector('[data-ss-tile-action="helperScripts"]');
          if (tileBtn) {
            const baseTxt = cnt.total > 0 ? `${cnt.on}/${cnt.total} 已开` : `${cnt.on} 个已开`;
            const chev = tileBtn.querySelector('svg');
            tileBtn.textContent = `${baseTxt} · 调整`;
            if (chev) tileBtn.appendChild(chev);
          }
          const gBtn = shell.elSubBody.querySelector('[data-ss-hs-scope="global"]');
          if (gBtn) gBtn.textContent = `全局脚本 (${cnt.globalOn}/${cnt.globalTotal})`;
          const lBtn = shell.elSubBody.querySelector('[data-ss-hs-scope="local"]');
          if (lBtn) lBtn.textContent = `角色与预设脚本 (${cnt.localOn}/${cnt.localTotal})`;
        };
        const hsToggleSw = t.closest('[data-ss-hs-toggle]');
        if (hsToggleSw && d.helperScriptsDraft) {
          const [sc, ...idParts] = hsToggleSw.dataset.ssHsToggle.split('::');
          const id = idParts.join('::');
          const list = Array.isArray(d.helperScriptsDraft[sc]) ? d.helperScriptsDraft[sc] : [];
          const target = list.find(it => String(it.id) === id);
          if (target) {
            target.enabled = !target.enabled;
            d.dirty = true;
            hsToggleSw.setAttribute('aria-checked', String(target.enabled));
            hsToggleSw.closest('.snap-entry-row')?.classList.toggle('is-on', target.enabled);
            const grpBox = hsToggleSw.closest('[data-ss-hs-folder]');
            if (grpBox) {
              const sws = Array.from(grpBox.querySelectorAll('[data-ss-hs-toggle]'));
              const fOn = sws.filter(s => s.getAttribute('aria-checked') === 'true').length;
              const fBadge = grpBox.querySelector('.snap-badge');
              if (fBadge) fBadge.textContent = `${fOn}/${sws.length}`;
            }
            syncSaveHsCountersInPlace();
          }
          return;
        }
        const hsBatchBtn = t.closest('[data-ss-hs-batch]');
        if (hsBatchBtn && d.helperScriptsDraft) {
          const nextOn = hsBatchBtn.dataset.ssHsBatch === 'on';
          const sc = d.hsScope === 'local' && d.helperScriptsDraft.local?.length ? 'local'
            : (d.helperScriptsDraft.global?.length ? 'global' : 'local');
          const list = Array.isArray(d.helperScriptsDraft[sc]) ? d.helperScriptsDraft[sc] : [];
          const q = String(d.hsQuery || '').trim().toLowerCase();
          list.forEach(it => {
            if (!q || `${it.name || ''} ${it.folderName || ''}`.toLowerCase().includes(q)) {
              it.enabled = nextOn;
            }
          });
          d.dirty = true;
          renderSaveSnapshotHelperScriptsList(shell, state, d);
          syncSaveHsCountersInPlace();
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
          shell.openSubpage({
            type: 'liveTheme',
            mode: 'pick-theme',
            subSeg: 'theme',
            title: '选择酒馆主题',
            emptyLabel: '不收录主题',
            themes: listInstalledThemes(),
            selectedName: d.theme || '',
            themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
            query: '',
            category: '',
            themePage: 1,
            onSelect: name => {
              d.dirty = true;
              d.theme = name || '';
              if (name) d.scope.theme = true;
              else d.scope.theme = false;
            },
            onSyncBackground: bg => {
              if (!bg) return;
              d.dirty = true;
              d.background = bg;
              d.scope.background = true;
              shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
            },
          });
          renderSubpage();
        };
        const openSaveBgPicker = async () => {
          const bgPageDesc = {
            type: 'liveTheme',
            mode: 'pick-bg',
            subSeg: 'background',
            title: '选择酒馆背景',
            emptyLabel: '不收录背景',
            backgrounds: null,
            selectedName: d.background?.name || '',
            query: '',
            bgPage: 1,
            onSelect: bg => {
              d.dirty = true;
              d.background = bg || null;
              if (bg) d.scope.background = true;
              else d.scope.background = false;
            },
          };
          shell.openSubpage(bgPageDesc);
          renderSubpage();
          const bgs = await listAvailableBackgrounds();
          bgPageDesc.backgrounds = Array.isArray(bgs) ? bgs : [];
          if (shell.getSubpage() === bgPageDesc) renderLiveThemeResults(shell, state, bgPageDesc);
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
          if (act === 'helperScripts') {
            d.scope.helperScripts = true;
            d.hsPanelOpen = true;
            renderSubpage();
            requestAnimationFrame(() => {
              shell.shadow.getElementById('snap-ss-hs-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
            });
            return;
          }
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
        if (bindModeBtn && clickGate.wasEnabled(bindModeBtn)) {
          const nextMode = bindModeBtn.dataset.ssBindMode;
          d.bindMode = (nextMode === 'char' || nextMode === 'chat') ? nextMode : 'none';
          d.bindModeTouched = true;
          d.dirty = true;
          shell.elSubBody.querySelectorAll('[data-ss-bind-mode]').forEach(btn => {
            const active = btn.dataset.ssBindMode === d.bindMode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
          });
          return;
        }
        if (t.closest('#snap-ss-confirm-btn')) {
          const name = (shell.shadow.getElementById('snap-ss-name')?.value || d.name || '').trim() || generateAutoSchemeName(state.store.snapshots.map(s=>s.name),{kind:'snapshot'});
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
            helperScriptsDraft: d.helperScriptsDraft || null,
            worldbookEntryOverrides: d.bookEntryOverrides || null,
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

      if (d.type === 'charDiff') return;
      if (d.type === 'viewSnapshot') {
        await handleSnapshotDetailClick(ev, d);
        return;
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
              void loadBindSnapshotChats(d);
            },
          });
          return;
        }
        if (t.closest('#snap-bind-scan-btn') && d.selectedCharAvatar) {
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
          const previews = d.chatPreviews ||= {};
          const targetAvatar = d.selectedCharAvatar;
          const isCurrent = () => shell.getSubpage() === d
            && d.selectedCharAvatar === targetAvatar && d.chatPreviews === previews;
          if (!Object.hasOwn(previews, chatId)) {
            const targetStem = String(targetAvatar || '').replace(/\.[^.]+$/, '');
            const chatObj = (Array.isArray(d.chats) ? d.chats : []).find(ch => ch && ch.chatId === chatId) || null;
            const charObj = findCharacterByAvatarOrId(Host.listAllCharacters(), targetAvatar);
            const resolvedCharName = String(charObj?.name || state.charInfo?.name || targetStem || '').trim();
            previews[chatId] = { loading: true };
            renderBindSnapshotChatList(shell, state, d);
            try {
              const data = await Host.fetchChatPreview(targetAvatar, chatId, resolvedCharName, chatObj?.fileName || '');
              if (!isCurrent()) return;
              previews[chatId] = { loading: false, ...data };
            } catch (err) {
              if (!isCurrent()) return;
              previews[chatId] = { loading: false, error: `预览读取失败：${formatUserError(err, '请稍后重试')}` };
            }
          }
          if (isCurrent() && d.activeBindTab === 'chat' && d.expandedChatId === chatId) {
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
          const cur = shouldSwitchSnapshotCharacter(d.snapshot, state.store.settings.defaultApply, d.switchChar);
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
          const effSwitch = shouldSwitchSnapshotCharacter(patched, state.store.settings.defaultApply, d.switchChar)
            && targetCharId && targetCharId !== state.charInfo?.id ? targetCharId : '';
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
          const session = ensureWbPickerSession(state);
          d.collapsedSections = d.collapsedSections || {};
          d.collapsedSections[sid] = !d.collapsedSections[sid];
          session.collapsedSections = { ...d.collapsedSections };
          renderWorldbookPickerList(shell, state, d);
          return;
        }
        const grp = t.closest('[data-bp-grp]');
        if (grp) {
          const session = ensureWbPickerSession(state);
          d.groupFilter = grp.dataset.bpGrp || '';
          session.filter = d.groupFilter;
          session.scrollTop = 0;
          d._scrollPickerTop = true;
          renderWorldbookPickerList(shell, state, d);
          return;
        }
        const pick = t.closest('[data-bp-pick]');
        if (pick) {
          const listEl = shell.elSubBody?.querySelector?.('.snap-bp-list');
          if (listEl) syncWbPickerScroll(state, listEl.scrollTop);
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
          if (!shell.isConfirmArmed('clear-brand-icon')) {
            shell.armConfirm('clear-brand-icon');
            shell.toast('再点一次移除自定义图标', 'warning');
            return;
          }
          shell.clearConfirm('clear-brand-icon');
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
          if (!shell.isConfirmArmed('reset-skin')) {
            shell.armConfirm('reset-skin');
            shell.toast('再点一次恢复默认外观', 'warning');
            return;
          }
          shell.clearConfirm('reset-skin');
          state.store.settings.skin = resetSkinToDefaults(state.store.settings.skin);
          persistStore(state.store);
          applySkinNow();
          renderSubpage();
          shell.toast('已恢复默认外观参数', 'info');
          return;
        }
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
        if (t.closest('#snap-set-ball-snap')) {
          state.store.settings.ballSnap = state.store.settings.ballSnap === false;
          persistStore(state.store);
          updateHandleConfig();
          renderSubpage();
          return;
        }
        const sideBtn = t.closest('[data-set-handle-side]');
        if (sideBtn) {
          const side = sideBtn.dataset.setHandleSide === 'right' ? 'right' : 'left';
          const settings = state.store.settings;
          settings.handleSide = side;
          if (settings.launcherMode === 'ball' && settings.ballPosition) {
            settings.ballPosition = { ...settings.ballPosition, x: Number(side === 'right') };
          }
          persistStore(state.store);
          updateHandleConfig();
          renderSubpage();
          return;
        }
        if (t.closest('#snap-set-reset-handle-y')) {
          const isBall = state.store.settings.launcherMode === 'ball';
          state.store.settings.handleY = 0.38;
          if (isBall) state.store.settings.ballPosition = null;
          persistStore(state.store);
          updateHandleConfig();
          shell.toast(isBall ? '已重置悬浮球位置' : '已重置入口高度', 'info');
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
          state.store.settings.showNativePersonaBar = state.store.settings.showNativePersonaBar === false;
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
      if (d.type === 'liveTheme') {
        const mode = d.mode === 'pick-theme' || d.mode === 'pick-bg' ? d.mode : 'live';
        if (mode !== 'live' && t.closest('[data-live-pick-clear]')) {
          d.onSelect?.(mode === 'pick-theme' ? '' : null);
          shell.closeSubpage();
          renderSubpage();
          return;
        }
        if (t.closest('[data-live-open-tm]')) {
          openThemeMgrPanel();
          return;
        }
        const syncBgBtn = t.closest('[data-live-sync-bg]');
        if (mode === 'pick-theme' && syncBgBtn) {
          const bgName = syncBgBtn.dataset.liveSyncBg || '';
          if (bgName) {
            if (d.selectedName) d.onSelect?.(d.selectedName);
            d.onSyncBackground?.({
              kind: 'global',
              name: bgName,
              path: `/backgrounds/${encodeURIComponent(bgName)}`,
            });
          }
          shell.closeSubpage();
          renderSubpage();
          return;
        }
        const catBtn = t.closest('[data-live-theme-cat]');
        if (catBtn) {
          d.category = catBtn.dataset.liveThemeCat || '';
          d.themePage = 1;
          renderLiveThemeResults(shell, state, d);
          return;
        }
        const segBtn = t.closest('[data-live-theme-seg]');
        if (mode === 'live' && segBtn) {
          const nextSeg = segBtn.dataset.liveThemeSeg === 'background' ? 'background' : 'theme';
          if (d.subSeg !== nextSeg) {
            d.subSeg = nextSeg;
            d.query = '';
            d.themePage = 1;
            d.bgPage = 1;
            renderSubpage();
            if (nextSeg === 'background' && d.backgrounds === null) {
              const bgs = await listAvailableBackgrounds();
              d.backgrounds = Array.isArray(bgs) ? bgs : [];
              if (shell.getSubpage() === d && d.subSeg === 'background') renderLiveThemeResults(shell, state, d);
            }
          }
          return;
        }
        const pagerBtn = t.closest('[data-page-action]');
        if (pagerBtn && !pagerBtn.disabled) {
          const pKey = pagerBtn.dataset.pageKey || '';
          const nextPage = Math.max(1, Number(pagerBtn.dataset.pageTarget) || 1);
          if (pKey === 'live-theme') {
            d.themePage = nextPage;
            renderLiveThemeResults(shell, state, d);
            shell.elSubBody.scrollTop = 0;
            return;
          }
          if (pKey === 'live-bg') {
            d.bgPage = nextPage;
            renderLiveThemeResults(shell, state, d);
            shell.elSubBody.scrollTop = 0;
            return;
          }
        }
        const themeBtn = t.closest('[data-live-select-theme]');
        if (themeBtn) {
          const name = themeBtn.dataset.liveSelectTheme || '';
          if (mode === 'pick-theme') {
            d.selectedName = name;
            d.onSelect?.(name);
            shell.closeSubpage();
            renderSubpage();
            return;
          }
          const res = applyLiveThemeWithHistory(state.store, name);
          if (!res.ok) {
            shell.toast(res.message || '切换主题失败', 'error');
            return;
          }
          state.liveThemeName = res.themeName || getCurrentHostTheme();
          renderLiveThemeResults(shell, state, d);
          if (state.tab === 'snapshots' && state.homeSegment === 'status') renderSnapshotsTab(shell, state);
          if (res.changed) shell.toast(`已切换主题「${res.themeName}」`, 'success');
          return;
        }
        const bgBtn = t.closest('[data-live-select-bg]');
        if (bgBtn) {
          const file = bgBtn.dataset.liveSelectBg || '';
          if (!file) return;
          const record = { kind: 'global', name: file, path: `/backgrounds/${encodeURIComponent(file)}` };
          if (mode === 'pick-bg') {
            d.selectedName = file;
            d.onSelect?.(record);
            shell.closeSubpage();
            renderSubpage();
            return;
          }
          const res = await applyLiveBackgroundWithHistory(state.store, record);
          state.liveBackgroundName = String(res.background?.name || file).trim();
          renderLiveThemeResults(shell, state, d);
          if (state.tab === 'snapshots' && state.homeSegment === 'status') renderSnapshotsTab(shell, state);
          if (res.changed) shell.toast('已切换背景', 'success');
          return;
        }
      }
      if (d.type === 'liveScripts') {
        const pagerBtn = t.closest('[data-page-target]');
        if (pagerBtn && pagerBtn.dataset.pageKey === 'live-scripts') {
          d.page = Math.max(1, Number(pagerBtn.dataset.pageTarget) || 1);
          renderLiveScriptsResults(shell, state, d);
          shell.elSubBody.scrollTop = 0;
          return;
        }
        const hsScopeBtn = t.closest('[data-live-hs-scope]');
        if (hsScopeBtn) {
          d.scriptScopeManual = true;
          d.scriptScope = hsScopeBtn.dataset.liveHsScope === 'local' ? 'local' : 'global';
          d.page = 1;
          renderSubpage();
          return;
        }
        const hsFoldBtn = t.closest('[data-live-hsg-fold]');
        if (hsFoldBtn) {
          const fk = hsFoldBtn.dataset.liveHsgFold;
          if (!d.foldMap || typeof d.foldMap !== 'object') d.foldMap = {};
          d.foldMap[fk] = d.foldMap[fk] !== true;
          renderSubpage();
          return;
        }
        const hsToggle = t.closest('[data-live-hs-toggle]');
        if (hsToggle) {
          const raw = hsToggle.dataset.liveHsToggle || '';
          const sep = raw.indexOf('::');
          if (sep > 0) {
            const sc = raw.slice(0, sep);
            const id = raw.slice(sep + 2);
            const cur = hsToggle.getAttribute('aria-checked') === 'true';
            const nm = hsToggle.dataset.liveHsName || id;
            const res = await applyLiveHelperScriptsWithHistory(state.store, sc, id, !cur, nm);
            if (!res.ok) {
              shell.toast(res.message || '切换脚本状态失败', 'error');
              return;
            }
            const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
            const gList = Array.isArray(liveCat.global) ? liveCat.global : [];
            const lList = Array.isArray(liveCat.local) ? liveCat.local : [];
            const all = [...gList, ...lList];
            const enabled = all.filter(x => x.enabled);
            state.liveHelperScriptStats = {
              on: enabled.length,
              total: all.length,
              globalOn: gList.filter(x => x.enabled).length,
              localOn: lList.filter(x => x.enabled).length,
              enabledNames: enabled.slice(0, 3).map(x => String(x.name || x.id || '').trim()).filter(Boolean),
            };
            renderSubpage();
            if (state.tab === 'snapshots' && state.homeSegment === 'status') renderSnapshotsTab(shell, state);
            if (res.changed) shell.toast(`已${!cur ? '开启' : '关闭'}「${nm}」（可撤回）`, 'success');
          }
          return;
        }
      }
      if (d.type === 'liveApi') {
        if (t.closest('#snap-live-api-url-toggle')) {
          d.revealApiUrl = !d.revealApiUrl;
          renderSubpage();
          return;
        }
        if (t.closest('#snap-live-api-profile-btn')) {
          const profiles = Host.listConnectionProfiles?.() || [];
          const curApi = Host.getCurrentApiConfig?.() || {};
          if (!profiles.length) {
            shell.toast('当前酒馆未找到已保存的连接配置', 'info');
            return;
          }
          const items = profiles.map(p => ({
            id: p.id,
            name: p.name || p.id,
            subtitle: p.model || p.api || '',
            profile: p,
          }));
          glassSelector.open({
            anchor: t.closest('#snap-live-api-profile-btn'),
            title: '切换 API 连接配置',
            items,
            selectedId: curApi.profileId || '',
            onSelect: async item => {
              const prof = item?.profile;
              if (!prof) return;
              const nextApi = {
                profileId: prof.id,
                profileName: prof.name || prof.id || '',
                source: prof.api || '',
                model: prof.model || '',
              };
              if (curApi.profileId === prof.id) { shell.toast('当前已是该连接配置', 'info'); return; }
              const res = await applyLiveApiConfigWithHistory(state.store, nextApi, prof.name || prof.id);
              if (!res.ok) {
                shell.toast(res.message || '切换 API 失败', 'error');
                return;
              }
              state.liveApiSummary = res.api?.profileName || res.api?.model || '自定义配置';
              state.liveApiSource = res.api?.source || '';
              renderSubpage();
              if (state.tab === 'snapshots' && state.homeSegment === 'status') renderSnapshotsTab(shell, state);
              shell.toast(res.changed ? `已切换 API「${state.liveApiSummary}」（可撤回）` : 'API 配置未变化', res.changed ? 'success' : 'info');
            },
          });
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
    } finally { clickGate.release(ev); }
  }, { signal });
}
