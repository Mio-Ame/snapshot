import { finishCleanup } from './cleanup.js';
import { escapeHtml, formatUserError, toggleDraftDimensionOff, uid } from './core.js';
import { openAvatarCropper } from './avatar-cropper.js';
import { Host, persistStore, readCurrentCharInfo } from './api.js';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from './skin.js';
import { ICONS } from './drawer.js';
import { renderCharTab, renderUserTab } from './card-tabs.js';

export function createTempAvatarActions(shell, state, {
  avatarOverlay,
  renderSubpage,
  signal,
}) {
  async function syncStandaloneTempAvatars() {
    const charId = readCurrentCharInfo().id || '';
    const userId = Host.getCurrentPersona()?.avatar_id || '';
    const temp = state.store.settings?.tempAvatars || { char: {}, user: {} };
    const charSlot = charId ? temp.char?.[charId] : null;
    const userSlot = userId ? temp.user?.[userId] : null;
    await avatarOverlay.setSlotOverride('char', charSlot?.blobKey || '', charId);
    await avatarOverlay.setSlotOverride('user', userSlot?.blobKey || '', userId);
  }

  let closeTempAvatarModal;
  function openTempAvatarModal(opts = {}) {
    if (signal?.aborted) return;
    closeTempAvatarModal?.();
    const mode = opts.mode === 'scheme' ? 'scheme' : 'standalone';
    const overlay = document.createElement('div');
    overlay.className = 'snap-selector-overlay snap-temp-avatar-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    shell.elDrawer.appendChild(overlay);
    shell.elDrawer.classList.add('has-selector');

    const lifecycle = new AbortController();
    const previewUrls = [];
    const revokePreviews = () => {
      for (const url of previewUrls) { try { URL.revokeObjectURL(url); } catch (err) { console.warn('[Chrono] URL 清理失败', err); } }
      previewUrls.length = 0;
    };
    const closeModal = () => {
      finishCleanup([
        () => lifecycle.abort(), () => signal?.removeEventListener('abort', closeModal),
        () => revokePreviews(), () => unregisterOverlay?.(),
      ], () => {
        try { overlay.remove(); } finally { if (closeTempAvatarModal === closeModal) closeTempAvatarModal = undefined;
      shell.elDrawer.classList.remove('has-selector'); }
      });
    };
    const unregisterOverlay = shell.registerOverlay?.(closeModal);
    closeTempAvatarModal = closeModal;
    signal?.addEventListener('abort', closeModal, { once: true });
    const isCurrent = () => overlay.isConnected
      && (mode === 'standalone' || shell.getSubpage() === opts.draftSubpage);

    const resolveBlobPreview = async (blobKey, imgEl) => {
      if (!blobKey || !imgEl) return;
      const blob = await loadMediaBlob(blobKey);
      if (!blob || !isCurrent() || !imgEl.isConnected) return;
      const url = URL.createObjectURL(blob);
      previewUrls.push(url);
      imgEl.src = url;
      imgEl.style.display = 'block';
    };

    const renderModal = () => {
      revokePreviews();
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
      if (!file || overlay.style.display === 'none') return;
      overlay.style.display = 'none';
      try {
        const blob = await openAvatarCropper(shell, file, {
          aspect: slot === 'char' ? '2:3' : '1:1',
          allowAspectSwitch: true,
          title: slot === 'char' ? '裁剪角色临时头像' : '裁剪用户临时头像',
          signal: lifecycle.signal,
        });
        if (!blob || !isCurrent()) return;
        const wid = uid('aw');
        const blobKey = `temp_avatar:${wid}`;
        if (!await saveMediaBlob(blobKey, blob)) throw new Error('未能保存头像文件');
        if (!isCurrent()) {
          await deleteMediaBlob(blobKey);
          return;
        }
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
          if (isCurrent()) renderModal();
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
        if (isCurrent()) shell.toast(`头像处理失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        if (isCurrent()) overlay.style.display = '';
        else if (!lifecycle.signal.aborted) closeModal();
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
    }, { signal: lifecycle.signal });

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
    }, { signal: lifecycle.signal });

    renderModal();
  }

  return {
    openTempAvatarModal, syncStandaloneTempAvatars,
  };
}
