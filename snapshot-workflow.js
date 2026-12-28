import { finishCleanup } from './cleanup.js';
import {
  computeSuggestedBindMode,
  escapeHtml,
  formatUserError,
  inspectSnapshotHealth,
  resolveWorldbookScopes,
  resolveSnapshotTargetCharId,
  shouldSwitchSnapshotCharacter,
  suggestSnapshotNames,
  uid,
} from './core.js';
import { Host, applySnapshotLive, captureLiveSnapshot, persistStore, restoreHistoryEntryById, runWithConcurrency } from './api.js';
import { openAvatarCropper } from './avatar-cropper.js';
import { ICONS } from './drawer.js';
import { preserveScrollPosition } from './scroll-preserve.js';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from './skin.js';

export function createSnapshotWorkflow(shell, state, {
  ensureBookEntries,
  refreshAll,
  renderActiveTab,
  renderSubpage,
  signal,
}) {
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

  let closeSaveAvatarModal;
  function openSaveAvatarModal(d) {
    if (!d || !shell.elDrawer || signal?.aborted) return;
    closeSaveAvatarModal?.();
    const overlay = document.createElement('div');
    overlay.className = 'snap-bg-picker-overlay snap-ss-avatar-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '专属临时头像');

    const lifecycle = new AbortController();
    const previewUrls = [];
    const revokePreviews = () => {
      for (const url of previewUrls) { try { URL.revokeObjectURL(url); } catch (err) { console.warn('[Chrono] URL 清理失败', err); } }
      previewUrls.length = 0;
    };
    const close = () => {
      finishCleanup([
        () => lifecycle.abort(), () => signal?.removeEventListener('abort', close),
        () => revokePreviews(), () => unregisterOverlay?.(),
      ], () => {
        try { overlay.remove(); } finally { if (closeSaveAvatarModal === close) closeSaveAvatarModal = undefined; }
      });
    };
    const unregisterOverlay = shell.registerOverlay?.(close);
    closeSaveAvatarModal = close;
    signal?.addEventListener('abort', close, { once: true });

    const isCurrent = () => overlay.isConnected && shell.getSubpage() === d;
    const resolvePreview = async (slot, avatar) => {
      const blobKey = avatar?.blobKey;
      if (!blobKey) return;
      const img = overlay.querySelector(`[data-sa-img="${slot}"]`);
      const blob = await loadMediaBlob(blobKey);
      if (!blob || !isCurrent() || !img?.isConnected) return;
      const url = URL.createObjectURL(blob);
      previewUrls.push(url);
      img.src = url;
      img.hidden = false;
    };

    const draw = () => {
      revokePreviews();
      const renderSlot = (slot, title, avatar) => `
        <div class="snap-temp-avatar-slot">
          <div class="snap-temp-avatar-preview ${slot === 'user' ? 'is-square' : ''}">
            ${ICONS.user}
            <img data-sa-img="${slot}" alt="" hidden />
          </div>
          <div class="snap-temp-avatar-copy">
            <div class="snap-item-name">${title}</div>
            <div class="snap-note">${avatar ? escapeHtml(avatar.name || '已设置') : '未设置'}</div>
            <div class="snap-temp-avatar-actions">
              <label class="snap-btn compact ${avatar ? 'soft' : 'primary'} snap-ss-avatar-upload-label">
                <input type="file" class="snap-sr-only" data-sa-file="${slot}" accept="image/*" aria-label="上传${title}" />
                <span>${avatar ? '更换' : '上传并裁剪'}</span>
              </label>
              ${avatar ? `<button type="button" class="snap-btn compact" data-sa-clear="${slot}">清除</button>` : ''}
            </div>
          </div>
        </div>
      `;
      overlay.innerHTML = `
        <div class="snap-bg-picker-sheet snap-ss-avatar-sheet">
          <div class="snap-bg-picker-head">
            <strong>专属临时头像</strong>
            <button type="button" class="snap-icon-btn" data-sa-close="1" aria-label="关闭">${ICONS.close}</button>
          </div>
          <div class="snap-note">应用方案时临时换头像，切回其他方案自动恢复。</div>
          <div class="snap-ss-avatar-list">
            ${renderSlot('char', '角色头像', d.avatars?.char)}
            ${renderSlot('user', 'User 头像', d.avatars?.user)}
          </div>
          <div class="snap-ss-avatar-foot">
            <button type="button" class="snap-btn compact primary" data-sa-close="1">完成</button>
          </div>
        </div>
      `;
      void resolvePreview('char', d.avatars?.char);
      void resolvePreview('user', d.avatars?.user);
    };

    overlay.addEventListener('change', async ev => {
      const input = ev.target;
      const slot = input.dataset.saFile;
      const file = input.files?.[0];
      if (!file || (slot !== 'char' && slot !== 'user') || overlay.style.display === 'none') return;
      input.value = '';
      overlay.style.display = 'none';
      try {
        const blob = await openAvatarCropper(shell, file, {
          aspect: slot === 'char' ? '2:3' : '1:1',
          title: slot === 'char' ? '裁剪角色专属头像' : '裁剪用户专属头像',
          signal: lifecycle.signal,
        });
        if (!blob || !isCurrent()) return;
        const wid = uid('aw');
        const blobKey = `wardrobe:${wid}`;
        if (!await saveMediaBlob(blobKey, blob)) throw new Error('未能保存头像文件');
        if (!isCurrent()) {
          await deleteMediaBlob(blobKey);
          return;
        }
        const name = String(file.name || (slot === 'char' ? '角色头像' : '用户头像')).replace(/\.[^/.]+$/, '').slice(0, 40);
        state.store.avatarWardrobe ||= [];
        state.store.avatarWardrobe.unshift({ id: wid, target: slot, name, blobKey, createdAt: Date.now() });
        d.avatars = { ...(d.avatars || {}), [slot]: { wardrobeId: wid, blobKey, name } };
        d.scope.avatars = true;
        d.dirty = true;
        persistStore(state.store);
        renderSubpage();
        draw();
        shell.toast(`已设置${slot === 'char' ? '角色' : '用户'}专属临时头像`, 'success');
      } catch (err) {
        if (isCurrent()) shell.toast(`头像处理失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        if (isCurrent()) overlay.style.display = '';
        else if (!lifecycle.signal.aborted) close();
      }
    }, { signal: lifecycle.signal });

    overlay.addEventListener('click', ev => {
      ev.stopPropagation();
      const target = ev.target;
      if (target === overlay || target.closest('[data-sa-close]')) {
        close();
        return;
      }
      const clearBtn = target.closest('[data-sa-clear]');
      if (clearBtn) {
        const slot = clearBtn.dataset.saClear === 'user' ? 'user' : 'char';
        if (d.avatars) delete d.avatars[slot];
        d.dirty = true;
        if (!d.avatars?.char && !d.avatars?.user) {
          d.avatars = null;
          d.scope.avatars = false;
        }
        renderSubpage();
        draw();
      }
    }, { signal: lifecycle.signal });

    shell.elDrawer.appendChild(overlay);
    draw();
  }

  function openSaveSnapshotSubpage() {
    const scope = { ...state.store.settings.defaultSnapshotScope };
    const { charBooks, globalBooks } = getLiveCategoryBooks();
    if (state.charInfo?.id && charBooks.length > 0) {
      scope.charWorldbooks = true;
      scope.globalWorldbooks = false;
    } else if (!state.charInfo?.id) {
      scope.charVersion = false;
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
    const rawHs = Host.isTavernHelperAvailable?.()
      ? (Host.listTavernHelperScripts?.() || { global: [], local: [] })
      : { global: [], local: [] };
    const cloneHs = list => (Array.isArray(list) ? list : []).map(it => ({
      id: String(it.id),
      name: String(it.name || it.id),
      enabled: !!it.enabled,
      folderId: String(it.folderId || ''),
      folderName: String(it.folderName || ''),
      folderEnabled: it.folderEnabled !== false,
    }));
    const helperScriptsDraft = {
      global: cloneHs(rawHs.global),
      local: cloneHs(rawHs.local),
    };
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
      bookEntryOverrides: {},
      bookEntryLimits: {},
      helperScriptsDraft,
      hsPanelOpen: false,
      hsScope: helperScriptsDraft.global.length ? 'global' : (helperScriptsDraft.local.length ? 'local' : 'global'),
      hsQuery: '',
      addingSceneTag: false,
    });
  }

  function loadSnapshotBookDetails(d, books) {
    return runWithConcurrency(books.filter(book => state.worldbooks.includes(book)), 4, async book => {
      if (shell.getSubpage() !== d) return;
      const entries = await ensureBookEntries(book, false).catch(() => null);
      if (shell.getSubpage() === d && entries) d.wbDetails[book] = entries;
    });
  }

  async function openViewSnapshotSubpage(snap, subTab = 'overview', opts = {}) {
    const draft = structuredClone(snap);
    const d = {
      type: 'viewSnapshot',
      snapshot: snap,
      draft,
      dirty: false,
      subTab: ['overview','preset','worldbooks','regex','scripts','api','theme','persona','charver'].includes(subTab) ? subTab : 'overview',
      _instantTabCenter: true,
      _jumpManifestId: String(opts?.manifestId || ''),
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
    const initialRegex = draft.regex;
    await loadSnapshotBookDetails(d, Object.keys(draft.worldbooks?.entries || {}));
    if (shell.getSubpage() !== d) return;
    try {
      const gList = await Host.getRegexes('global');
      if (shell.getSubpage() !== d) return;
      const charId = initialRegex?.characterSource?.id || draft.charId || draft.charAvatar || resolveSnapshotTargetCharId(draft, state.store.bindings);
      const charName = initialRegex?.characterSource?.name || draft.charName;
      const isCurrentChar = !!(state.charInfo?.id && (charId === state.charInfo.id || (!charId && charName && charName === state.charInfo.name)));
      let charCatalog = null;
      if (isCurrentChar) {
        const liveScoped = await Host.getRegexes('character');
        if (shell.getSubpage() !== d) return;
        charCatalog = liveScoped.length ? liveScoped : Host.getCharacterRegexCatalog(charId, charName);
      } else {
        charCatalog = Host.getCharacterRegexCatalog(charId, charName);
      }
      let presetCatalog = Host.getPresetRegexCatalog(draft.preset?.name);
      if (draft.preset?.name && draft.preset.name === state.loadedPresetName) {
        const livePresetRg = await Host.getRegexes('preset');
        if (shell.getSubpage() !== d) return;
        if (livePresetRg.length) {
          const merged = new Map((presetCatalog || []).map(r => [r.id, r]));
          livePresetRg.forEach(r => merged.set(r.id, { id: r.id, name: r.script_name || r.name || '' }));
          presetCatalog = Array.from(merged.values());
        }
      }
      const toMap = list => list === null ? null : new Map(list.map(r => [r.id, String(r.name || r.script_name || '').trim()]));
      d.liveRegexNames = {
        global: toMap(gList),
        character: draft.regex === initialRegex && !d.regexSourceLoaded ? toMap(charCatalog) : (d.liveRegexNames?.character ?? null),
        preset: toMap(presetCatalog),
      };
    } catch (_) {}
    if (shell.getSubpage() === d) preserveScrollPosition(shell.elSubBody, renderSubpage, { root: shell.elSubBody, scrollEl: shell.elSubBody });
  }

  async function requestApplySnapshot(snap, switchOverride) {
    if (!snap) return;
    const targetCharId = resolveSnapshotTargetCharId(snap, state.store.bindings);
    let effectiveSwitchCharId = '';
    if (switchOverride === false) {
      effectiveSwitchCharId = '';
    } else if (typeof switchOverride === 'string' && switchOverride) {
      effectiveSwitchCharId = switchOverride;
    } else if (switchOverride === undefined) {
      const shouldAutoSwitch = shouldSwitchSnapshotCharacter(snap, state.store.settings.defaultApply);
      if (shouldAutoSwitch && targetCharId && targetCharId !== state.charInfo?.id) {
        effectiveSwitchCharId = targetCharId;
      }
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
    const prevHeadId = state.store?.historyStack?.[0]?.id || '';
    const result = await applySnapshotLive(snap, state.store, '已应用方案', { interactive: true, switchCharacterId: effectiveSwitchCharId });
    if (!result.ok) { await refreshAll(true); return; }
    const storedSnap = state.store.snapshots.find(s => s.id === snap.id);
    if (storedSnap) {
      storedSnap.lastUsedAt = Date.now();
      persistStore(state.store);
    }
    await refreshAll(true);
    const nextHeadId = state.store?.historyStack?.[0]?.id || '';
    const canUndo = !!nextHeadId && nextHeadId !== prevHeadId;
    shell.toast(`已应用方案「${snap.name || '未命名方案'}」`, 'success', canUndo ? {
      duration: 5000,
      undoLabel: '撤销',
      onUndo: async () => {
        const undoRes = await restoreHistoryEntryById(state.store, nextHeadId);
        if (undoRes?.ok) {
          await refreshAll(true);
          shell.toast('已撤销方案应用', 'success');
        } else {
          shell.toast(undoRes?.message || '撤销未完成，请在操作历史中查看', 'warning');
        }
      },
    } : 2200);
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
    if (typeof old.switchCharacter === 'boolean') fresh.switchCharacter = old.switchCharacter;
    const idx = state.store.snapshots.findIndex(s => s.id === sid);
    if (idx >= 0) state.store.snapshots[idx] = fresh;
    persistStore(state.store);
    shell.toast(`已覆盖更新「${fresh.name}」`, 'success');
    renderActiveTab();
  }

  return {
    getLiveCategoryBooks, syncSaveBindModeUi, openSaveAvatarModal,
    openSaveSnapshotSubpage, loadSnapshotBookDetails, openViewSnapshotSubpage,
    requestApplySnapshot, overwriteSnapshotById,
  };
}
