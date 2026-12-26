import {
  computeSuggestedBindMode,
  inspectSnapshotHealth,
  resolveWorldbookScopes,
  resolveSnapshotTargetCharId,
  suggestSnapshotNames,
} from './core.js';
import { Host, applySnapshotLive, captureLiveSnapshot, persistStore, runWithConcurrency } from './api.js';
import { preserveScrollPosition } from './scroll-preserve.js';

export function createSnapshotWorkflow(shell, state, {
  ensureBookEntries,
  refreshAll,
  renderActiveTab,
  renderSubpage,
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

  function loadSnapshotBookDetails(d, books) {
    return runWithConcurrency(books.filter(book => state.worldbooks.includes(book)), 4, async book => {
      if (shell.getSubpage() !== d) return;
      const entries = await ensureBookEntries(book, false).catch(() => null);
      if (shell.getSubpage() === d && entries) d.wbDetails[book] = entries;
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
    await loadSnapshotBookDetails(d, Object.keys(draft.worldbooks?.entries || {}));
    if (shell.getSubpage() !== d) return;
    try {
      const gList = await Host.getRegexes('global');
      if (shell.getSubpage() !== d) return;
      const charId = draft.charId || draft.charAvatar || resolveSnapshotTargetCharId(draft, state.store.bindings);
      const isCurrentChar = !!(state.charInfo?.id && (charId === state.charInfo.id || (!charId && draft.charName && draft.charName === state.charInfo.name)));
      let charCatalog = null;
      if (isCurrentChar) {
        const liveScoped = await Host.getRegexes('character');
        if (shell.getSubpage() !== d) return;
        charCatalog = liveScoped.length ? liveScoped : Host.getCharacterRegexCatalog(charId, draft.charName);
      } else {
        charCatalog = Host.getCharacterRegexCatalog(charId, draft.charName);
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
        character: toMap(charCatalog),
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

  return {
    getLiveCategoryBooks, syncSaveBindModeUi, openSaveAvatarModal,
    openSaveSnapshotSubpage, loadSnapshotBookDetails, openViewSnapshotSubpage,
    requestApplySnapshot, overwriteSnapshotById,
  };
}
