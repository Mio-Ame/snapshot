import { autoBackupPersonaBeforeOverwrite } from './api.js';
import { sanitizeTagList, uid } from './core.js';
import { renderCharTab, renderUserTab } from './card-tabs.js';
import { deleteTrashAvatar, loadTrashAvatar, saveTrashAvatar } from './persona-trash-assets.js';
import { togglePersonaCardSelection } from './persona-card-selection.js';

export function createCardTabState() {
  return {
    selectedCharId: '',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charSwitchApplySnap: false,
    selectedPersonaId: '',
    userTagFilter: '',
    userCreatingTag: false,
    userView: 'main',
    userInlineEditor: '',
    userSearch: '',
    expandedPvIds: new Set(),
    userDiff: { leftId: '', rightId: '' },
    userMerge: { keepId: '', absorbIds: [], query: '', deleteOld: true, orphanAvatars: [] },
    lastPersonaMergeUndo: null,
    lastPersonaSwitchUndo: null,
  };
}

function keepSearchFocus(shell, id) {
  const input = shell.shadow.getElementById(id);
  if (!input) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

function toggleTag(list, tag) {
  const tags = Array.isArray(list) ? list : [];
  return tags.includes(tag) ? tags.filter(item => item !== tag) : sanitizeTagList([...tags, tag], 20, 24);
}

function setPersonaTags(state, avatarId, tags) {
  const old = state.store.personaMeta[avatarId] || {};
  const clean = sanitizeTagList(tags, 20, 24);
  if (!clean.length && !old.locked) delete state.store.personaMeta[avatarId];
  else state.store.personaMeta[avatarId] = { ...old, tags: clean };
}

export async function movePersonaToTrash(state, persona, services) {
  const avatarId = String(persona?.avatar_id || '');
  if (!avatarId) throw new Error('找不到该 User');
  if (state.store.personaMeta[avatarId]?.locked) throw new Error('这个 User 已锁定，请先解锁');
  if (avatarId === state.currentPersona?.avatar_id) throw new Error('当前生效的 User 暂不能移入回收站');

  const avatarBlob = await services.Host.fetchPersonaAvatarBlob(avatarId);
  if (!avatarBlob) throw new Error('无法读取头像，已取消清理以保留可恢复性');
  await saveTrashAvatar(avatarId, avatarBlob);

  const entry = {
    id: uid('ptrash'),
    avatarId,
    name: String(persona.name || '未命名 User'),
    description: String(persona.description || ''),
    lorebook: String(persona.lorebook || ''),
    tags: [...(state.store.personaMeta[avatarId]?.tags || [])],
    deletedAt: Date.now(),
  };
  state.store.personaTrash.unshift(entry);
  services.persistStore(state.store);
  try {
    await services.Host.deletePersonaById(avatarId);
  } catch (error) {
    state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== entry.id);
    services.persistStore(state.store);
    await deleteTrashAvatar(avatarId).catch(() => {});
    throw error;
  }
  return { entry, avatarBlob };
}

export async function restorePersonaFromTrash(state, entry, services) {
  const avatarBlob = await loadTrashAvatar(entry.avatarId);
  if (!avatarBlob) throw new Error('回收站头像备份缺失，未执行恢复');
  const restoredId = await services.Host.createNativePersona({
    name: entry.name,
    description: entry.description,
    lorebook: entry.lorebook,
    avatarBlob,
    suggestedAvatarId: entry.avatarId,
  });
  if (restoredId && restoredId !== entry.avatarId) {
    const meta = state.store.personaMeta[entry.avatarId];
    const versions = state.store.personaVersions[entry.avatarId];
    if (meta) state.store.personaMeta[restoredId] = meta;
    else if (entry.tags.length) state.store.personaMeta[restoredId] = { tags: [...entry.tags], locked: false };
    if (versions) state.store.personaVersions[restoredId] = versions;
    delete state.store.personaMeta[entry.avatarId];
    delete state.store.personaVersions[entry.avatarId];
  } else if (entry.tags.length && !state.store.personaMeta[entry.avatarId]) {
    state.store.personaMeta[entry.avatarId] = { tags: [...entry.tags], locked: false };
  }
  state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== entry.id);
  services.persistStore(state.store);
  await deleteTrashAvatar(entry.avatarId);
  return restoredId || entry.avatarId;
}

function getSelectedPersona(state, avatarId) {
  return state.personas.find(persona => persona.avatar_id === avatarId) || null;
}

export function bindCardTabEvents(shell, state, services, signal) {
  const { Host, applySnapshotLive, persistStore, refreshAll, syncNativePersonaBar } = services;

  shell.elToolbar.addEventListener('input', event => {
    const input = event.target;
    if (input.id === 'snap-user-search') {
      state.userSearch = input.value;
      renderUserTab(shell, state);
      keepSearchFocus(shell, 'snap-user-search');
    } else if (input.id === 'snap-char-search') {
      state.charSearch = input.value;
      renderCharTab(shell, state);
      keepSearchFocus(shell, 'snap-char-search');
    }
  }, { signal });

  shell.elToolbar.addEventListener('click', async event => {
    const target = event.target;
    const userFilter = target.closest('[data-user-tag]');
    if (userFilter) {
      state.userTagFilter = userFilter.dataset.userTag || '';
      state.userView = 'main';
      renderUserTab(shell, state);
      return;
    }
    const charFilter = target.closest('[data-char-filter]');
    if (charFilter) {
      state.charTagFilter = charFilter.dataset.charFilter || '';
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-user-new-tag-btn')) {
      state.userCreatingTag = !state.userCreatingTag;
      renderUserTab(shell, state);
      if (state.userCreatingTag) shell.shadow.getElementById('snap-user-new-tag-input')?.focus();
      return;
    }
    if (target.closest('#snap-char-new-tag-btn')) {
      state.charCreatingTag = !state.charCreatingTag;
      renderCharTab(shell, state);
      if (state.charCreatingTag) shell.shadow.getElementById('snap-char-new-tag-input')?.focus();
      return;
    }
    if (target.closest('#snap-user-add-tag-cancel')) {
      state.userCreatingTag = false;
      renderUserTab(shell, state);
      return;
    }
    if (target.closest('#snap-user-add-tag-confirm')) {
      const tag = shell.shadow.getElementById('snap-user-new-tag-input')?.value?.trim().slice(0, 24);
      if (!tag) return;
      state.store.personaTags = sanitizeTagList([...state.store.personaTags, tag], 40, 24);
      if (state.selectedPersonaId) {
        const old = state.store.personaMeta[state.selectedPersonaId] || {};
        setPersonaTags(state, state.selectedPersonaId, [...(old.tags || []), tag]);
      }
      persistStore(state.store);
      state.userCreatingTag = false;
      renderUserTab(shell, state);
      return;
    }
    if (target.closest('#snap-char-add-tag-cancel')) {
      state.charCreatingTag = false;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-char-add-tag-confirm')) {
      const tag = shell.shadow.getElementById('snap-char-new-tag-input')?.value?.trim().slice(0, 24);
      if (!tag) return;
      state.store.charTags = sanitizeTagList([...state.store.charTags, tag], 40, 24);
      persistStore(state.store);
      state.charCreatingTag = false;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-trash-empty-btn')) {
      if (!shell.isConfirmArmed('trash-empty-all')) {
        shell.armConfirm('trash-empty-all');
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm('trash-empty-all');
      for (const entry of state.store.personaTrash) {
        await deleteTrashAvatar(entry.avatarId).catch(() => {});
        delete state.store.personaMeta[entry.avatarId];
        delete state.store.personaVersions[entry.avatarId];
      }
      state.store.personaTrash = [];
      persistStore(state.store);
      renderUserTab(shell, state);
      return;
    }
    const userView = target.closest('[data-user-view]');
    if (userView) {
      state.userView = userView.dataset.userView || 'main';
      state.userCreatingTag = false;
      state.userInlineEditor = '';
      if (state.userView === 'merge') {
        state.userMerge.keepId = state.currentPersona?.avatar_id || '';
        Host.listOrphanAvatars().then(ids => {
          state.userMerge.orphanAvatars = ids;
          if (state.tab === 'user' && state.userView === 'merge') renderUserTab(shell, state);
        });
      }
      renderUserTab(shell, state);
    }
  }, { signal });

  shell.elBody.addEventListener('change', event => {
    const input = event.target;
    if (input.matches('[data-char-bind-snap]')) {
      const charId = input.dataset.charBindSnap;
      const snapshotId = input.value;
      if (snapshotId) state.store.bindings.characters[charId] = snapshotId;
      else delete state.store.bindings.characters[charId];
      persistStore(state.store);
      renderCharTab(shell, state);
      return;
    }
    if (input.id === 'snap-char-apply-snap-chk') {
      state.charSwitchApplySnap = !!input.checked;
    }
  }, { signal });

  shell.elBody.addEventListener('click', async event => {
    const target = event.target;
    try {
      if (target.closest('#snap-p-rename-btn')) {
        state.userInlineEditor = state.userInlineEditor === 'rename' ? '' : 'rename';
        renderUserTab(shell, state);
        return;
      }
      if (target.closest('#snap-p-edit-btn')) {
        state.userInlineEditor = state.userInlineEditor === 'body' ? '' : 'body';
        renderUserTab(shell, state);
        return;
      }
      if (target.closest('#snap-p-savever-btn')) {
        state.userInlineEditor = state.userInlineEditor === 'savever' ? '' : 'savever';
        renderUserTab(shell, state);
        return;
      }
      if (target.closest('#snap-p-diff-btn')) {
        const persona = state.currentPersona;
        const versions = persona ? (state.store.personaVersions[persona.avatar_id] || []) : [];
        shell.openSubpage({
          type: 'personaDiff',
          leftId: state.userDiff.leftId || versions[0]?.id || '__live__',
          rightId: state.userDiff.rightId || '__live__',
        });
        return;
      }
      const userView = target.closest('[data-user-view]');
      if (userView) {
        state.userView = userView.dataset.userView || 'main';
        state.userCreatingTag = false;
        state.userInlineEditor = '';
        if (state.userView === 'merge') {
          state.userMerge.keepId = state.currentPersona?.avatar_id || '';
          Host.listOrphanAvatars().then(ids => {
            state.userMerge.orphanAvatars = ids;
            if (state.tab === 'user' && state.userView === 'merge') renderUserTab(shell, state);
          });
        }
        renderUserTab(shell, state);
        return;
      }
      const charSelect = target.closest('[data-char-select]');
      if (charSelect) {
        state.selectedCharId = charSelect.dataset.charSelect;
        state.charSwitchApplySnap = false;
        renderCharTab(shell, state);
        return;
      }
      const charTag = target.closest('[data-char-toggle-tag]');
      if (charTag) {
        const charId = charTag.dataset.charId;
        const tag = charTag.dataset.charToggleTag;
        const old = state.store.charMeta[charId] || {};
        state.store.charMeta[charId] = { ...old, tags: toggleTag(old.tags, tag) };
        persistStore(state.store);
        renderCharTab(shell, state);
        return;
      }
      const saveCharMeta = target.closest('[data-char-meta-save]');
      if (saveCharMeta) {
        const charId = saveCharMeta.dataset.charMetaSave;
        const fields = [...shell.elBody.querySelectorAll('[data-char-series], [data-char-ver], [data-char-note]')];
        const findInput = key => fields.find(input => input.dataset[key] === charId);
        const series = findInput('charSeries')?.value?.trim() || '';
        const versionLabel = findInput('charVer')?.value?.trim() || '';
        const note = findInput('charNote')?.value?.trim() || '';
        const old = state.store.charMeta[charId] || {};
        state.store.charMeta[charId] = { ...old, series: series.slice(0, 40), versionLabel: versionLabel.slice(0, 24), note: note.slice(0, 100) };
        persistStore(state.store);
        renderCharTab(shell, state);
        shell.toast('已保存角色卡标注', 'success');
        return;
      }
      const charEnter = target.closest('[data-char-enter]');
      if (charEnter) {
        const charId = charEnter.dataset.charEnter;
        const selected = state.characters.find(character => character.id === charId);
        const snapshot = selected?.defaultSnapshotId
          ? state.store.snapshots.find(item => item.id === selected.defaultSnapshotId)
          : null;
        const applyDefaultSnapshot = !!(state.charSwitchApplySnap && snapshot);
        if (applyDefaultSnapshot) {
          await applySnapshotLive(snapshot, state.store, '已进入角色并应用默认快照', {
            interactive: true,
            switchCharacterId: charId,
          });
        } else {
          const switched = await Host.selectCharacterById(charId);
          if (!switched) throw new Error('角色切换未完成');
        }
        state.charSwitchApplySnap = false;
        await refreshAll(true);
        shell.toast(applyDefaultSnapshot ? '已进入角色并应用默认快照' : '已切换酒馆当前角色', 'success');
        return;
      }

      const personaSelect = target.closest('[data-p-select]');
      if (personaSelect) {
        // WHY: clicking the already-open card must collapse its preview without changing the active host persona.
        state.selectedPersonaId = togglePersonaCardSelection(state.selectedPersonaId, personaSelect.dataset.pSelect);
        state.userView = 'main';
        state.userInlineEditor = '';
        renderUserTab(shell, state);
        return;
      }
      const personaTag = target.closest('[data-p-toggle-tag]');
      if (personaTag) {
        const avatarId = personaTag.dataset.pId;
        const tag = personaTag.dataset.pToggleTag;
        const meta = state.store.personaMeta[avatarId] || {};
        setPersonaTags(state, avatarId, toggleTag(meta.tags, tag));
        persistStore(state.store);
        renderUserTab(shell, state);
        return;
      }
      const personaLock = target.closest('[data-p-lock]');
      if (personaLock) {
        event.stopPropagation();
        const avatarId = personaLock.dataset.pLock;
        const old = state.store.personaMeta[avatarId] || {};
        state.store.personaMeta[avatarId] = { ...old, locked: !old.locked };
        persistStore(state.store);
        renderUserTab(shell, state);
        return;
      }
      const activate = target.closest('[data-p-activate]');
      if (activate) {
        const avatarId = activate.dataset.pActivate;
        if (!state.personas.some(persona => persona.avatar_id === avatarId)) return;
        const previousPersona = state.currentPersona;
        if (previousPersona && previousPersona.avatar_id !== avatarId) {
          autoBackupPersonaBeforeOverwrite(state.store, previousPersona);
          persistStore(state.store);
        }
        const switched = await Host.switchPersona(avatarId);
        if (!switched) throw new Error('User 切换未完成');
        state.lastPersonaSwitchUndo = previousPersona && previousPersona.avatar_id !== avatarId
          ? { avatarId: previousPersona.avatar_id, name: previousPersona.name }
          : null;
        state.selectedPersonaId = avatarId;
        await refreshAll(false);
        shell.toast(previousPersona && previousPersona.avatar_id !== avatarId
          ? '已切换当前 User，切换前版本已备份'
          : '已切换当前 User', 'success');
        return;
      }
      if (target.closest('#snap-p-undo-switch-btn') && state.lastPersonaSwitchUndo) {
        const previousId = state.lastPersonaSwitchUndo.avatarId;
        if (!state.personas.some(persona => persona.avatar_id === previousId)) {
          shell.toast('上一步 User 已不存在，无法还原', 'error');
          return;
        }
        const switched = await Host.switchPersona(previousId);
        if (!switched) throw new Error('上一步 User 还原未完成');
        state.lastPersonaSwitchUndo = null;
        state.selectedPersonaId = previousId;
        await refreshAll(false);
        shell.toast('已还原上一步 User', 'success');
        return;
      }
      const trashButton = target.closest('[data-p-trash]');
      if (trashButton) {
        const avatarId = trashButton.dataset.pTrash;
        const key = `p-trash:${avatarId}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        const persona = getSelectedPersona(state, avatarId);
        if (!persona) return;
        await movePersonaToTrash(state, persona, { Host, persistStore });
        if (state.selectedPersonaId === avatarId) state.selectedPersonaId = state.currentPersona?.avatar_id || '';
        await refreshAll(false);
        shell.toast('User 已移入回收站', 'success');
        return;
      }
      const restoreButton = target.closest('[data-trash-restore]');
      if (restoreButton) {
        const entry = state.store.personaTrash.find(item => item.id === restoreButton.dataset.trashRestore);
        if (!entry) return;
        state.selectedPersonaId = await restorePersonaFromTrash(state, entry, { Host, persistStore });
        await refreshAll(false);
        shell.toast(`已还原 User「${entry.name}」`, 'success');
        return;
      }
      const purgeButton = target.closest('[data-trash-purge]');
      if (purgeButton) {
        const trashId = purgeButton.dataset.trashPurge;
        const key = `trash-purge:${trashId}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        const entry = state.store.personaTrash.find(item => item.id === trashId);
        if (entry) {
          await deleteTrashAvatar(entry.avatarId);
          state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== trashId);
          delete state.store.personaMeta[entry.avatarId];
          delete state.store.personaVersions[entry.avatarId];
          persistStore(state.store);
        }
        renderUserTab(shell, state);
        return;
      }
    } catch (error) {
      shell.toast(error?.message || String(error), 'error');
    }
  }, { signal });

  return () => signal?.abort?.();
}
