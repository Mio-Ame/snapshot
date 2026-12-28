// Full native-parity User Persona editor subpage for 快照管家.
// Supports avatar upload/replace, name, title, description, injection position/depth/role,
// lorebook binding, default persona toggle, current char/chat bindings, and safe delete.

import { Host, autoBackupPersonaBeforeOverwrite, buildCombinedCharNameMap, getOrganizerSettings, getPersonaDescriptionPositions } from './api.js';
import { PERSONA_DESCRIPTION_ROLES, diffPersonaDraftFields, escapeHtml, formatUserError } from './core.js';
import { ICONS } from './drawer.js';
import { isEventComposing } from './ime-search.js';
import { movePersonaToTrash } from './card-actions.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { buildWorldbookSelectorItems } from './selector-model.js';
import { resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { openAvatarCropper } from './avatar-cropper.js';
import { openFullscreenTextEditor } from './fullscreen-text-editor.js';

function revokePreviewUrl(d) {
  if (d?.previewAvatarUrl) {
    try { URL.revokeObjectURL(d.previewAvatarUrl); } catch (_) {}
    d.previewAvatarUrl = '';
  }
}

export function createPersonaEditorSubpageData(state, persona) {
  const curCharName = state.charInfo?.name || '';
  const hasChar = !!state.charInfo?.avatar;
  const hasChat = !!state.chatId;
  return {
    type: 'editPersona',
    avatarId: persona.avatar_id,
    name: String(persona.name || ''),
    title: String(persona.title || ''),
    description: String(persona.description || ''),
    lorebook: String(persona.lorebook || ''),
    position: Number.isFinite(Number(persona.position)) ? Number(persona.position) : 0,
    depth: Number.isFinite(Number(persona.depth)) ? Number(persona.depth) : 2,
    role: Number.isFinite(Number(persona.role)) ? Number(persona.role) : PERSONA_DESCRIPTION_ROLES.SYSTEM,
    isDefault: !!persona.isDefault,
    bindCurrentChar: !!persona.isBoundToCurrentChar,
    bindCurrentChat: !!persona.isBoundToCurrentChat,
    hasChar,
    hasChat,
    curCharName,
    pendingAvatarFile: null,
    previewAvatarUrl: '',
    deleteConfirmOpen: false,
    baseline: {
      name: String(persona.name || ''),
      title: String(persona.title || ''),
      description: String(persona.description || ''),
      lorebook: String(persona.lorebook || ''),
      position: Number.isFinite(Number(persona.position)) ? Number(persona.position) : 0,
      depth: Number.isFinite(Number(persona.depth)) ? Number(persona.depth) : 2,
      role: Number.isFinite(Number(persona.role)) ? Number(persona.role) : PERSONA_DESCRIPTION_ROLES.SYSTEM,
      isDefault: !!persona.isDefault,
      bindCurrentChar: !!persona.isBoundToCurrentChar,
      bindCurrentChat: !!persona.isBoundToCurrentChat,
    },
  };
}

export function getPersonaEditorChangedFields(d) {
  if (!d) return [];
  return diffPersonaDraftFields(d, d.baseline);
}

export function isPersonaEditorDirty(d) {
  return getPersonaEditorChangedFields(d).length > 0;
}

function autoResizeTextarea(ta) {
  if (!ta || !ta.style) return;
  ta.style.height = 'auto';
  const next = Math.min(360, Math.max(96, Number(ta.scrollHeight) || 96));
  ta.style.height = `${next}px`;
}

export function renderPersonaEditorSubpage(shell, state, d) {
  const posEnum = getPersonaDescriptionPositions();
  const persona = state.personas.find(p => p.avatar_id === d.avatarId) || null;
  const isCurrentActive = state.currentPersona?.avatar_id === d.avatarId;
  const isLocked = !!state.store.personaMeta?.[d.avatarId]?.locked;
  const canDelete = !isCurrentActive && !isLocked && !!persona;
  const bust = state.avatarCacheBust?.[d.avatarId] || '';
  const avatarSrc = d.previewAvatarUrl
    || `/User Avatars/${encodeURIComponent(d.avatarId)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`;
  const isAtDepth = Number(d.position) === Number(posEnum.AT_DEPTH);
  const posOptions = [
    [posEnum.IN_PROMPT, '提示词中（默认）'],
    [posEnum.TOP_AN, '作者注释顶部'],
    [posEnum.BOTTOM_AN, '作者注释底部'],
    [posEnum.AT_DEPTH, '聊天指定深度 (@ Depth)'],
    [posEnum.NONE, '不自动注入'],
  ];
  const roleOptions = [
    [PERSONA_DESCRIPTION_ROLES.SYSTEM, 'System'],
    [PERSONA_DESCRIPTION_ROLES.USER, 'User'],
    [PERSONA_DESCRIPTION_ROLES.ASSISTANT, 'Assistant'],
  ];
  const worldbooks = Array.isArray(state.worldbooks) ? state.worldbooks : [];

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button>
    <div class="snap-sub-title">编辑人设 · ${escapeHtml(d.name || d.avatarId)}</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>
  `;

  shell.elSubBody.innerHTML = `
    <div class="snap-card snap-pe-card">
      <div class="snap-pe-id-card">
        <div class="snap-pe-avatar-wrap">
          <input type="file" id="snap-pe-avatar-file" accept="image/*" hidden />
          <button type="button" class="snap-pe-avatar-btn" id="snap-pe-avatar-btn" title="点击更换头像" aria-label="点击更换头像">
            <img class="snap-thumb-img" src="${escapeHtml(avatarSrc)}" alt="" />
            <span class="snap-pe-cam-badge ${d.pendingAvatarFile ? 'is-pending' : ''}" aria-hidden="true">${ICONS.camera}</span>
          </button>
        </div>
        <div class="snap-pe-id-fields">
          <label class="snap-field">
            <span>人设名称</span>
            <input type="text" class="snap-input" id="snap-pe-name" spellcheck="false" maxlength="60" value="${escapeHtml(d.name)}" placeholder="输入 User 名称…" />
          </label>
          <label class="snap-field">
            <span>用户设定标题</span>
            <input type="text" class="snap-input" id="snap-pe-title" spellcheck="false" maxlength="80" value="${escapeHtml(d.title)}" placeholder="副标题（可选）" />
          </label>
        </div>
      </div>
    </div>

    <div class="snap-card snap-pe-card">
      <div class="snap-section-title">
        <span>人设描述</span>
        <div class="snap-row" style="gap:6px;align-items:center;">
          <span class="snap-badge" id="snap-pe-desc-count">${String(d.description || '').length} 字</span>
          <button type="button" class="snap-expand-icon-btn" id="snap-pe-desc-fullscreen" title="全屏编辑人设描述" aria-label="全屏编辑人设描述">${ICONS.expand}</button>
        </div>
      </div>
      <textarea class="snap-textarea snap-pe-desc-auto" id="snap-pe-desc" spellcheck="false" placeholder="编写该 User 的外貌、性格、背景等设定…">${escapeHtml(d.description)}</textarea>
    </div>

    <div class="snap-card snap-pe-card">
      <div class="snap-section-title">提示词注入与世界书</div>
      <label class="snap-field">
        <span>注入位置</span>
        <select class="snap-select" id="snap-pe-position">
          ${posOptions.map(([val, label]) => `<option value="${val}" ${Number(d.position) === Number(val) ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </label>
      <div class="snap-row" id="snap-pe-depth-row" ${isAtDepth ? '' : 'hidden'}>
        <label class="snap-field" style="width:96px;">
          <span>注入深度</span>
          <input type="number" class="snap-input" id="snap-pe-depth" min="0" max="999" step="1" value="${escapeHtml(String(d.depth))}" />
        </label>
        <label class="snap-field" style="flex:1;">
          <span>消息角色</span>
          <select class="snap-select" id="snap-pe-role">
            ${roleOptions.map(([val, label]) => `<option value="${val}" ${Number(d.role) === Number(val) ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="snap-field">
        <span>绑定世界书</span>
        ${(() => {
          const org = getOrganizerSettings();
          const charMap = buildCombinedCharNameMap(org);
          const fmt = d.lorebook ? resolveWorldbookDisplayLabel(d.lorebook, charMap, 'role', org) : null;
          return renderGlassSelectTrigger({
            id: 'snap-pe-lorebook-btn',
            valueLabel: fmt?.primary || d.lorebook || '',
            subtitle: fmt?.subtitle || '',
            placeholder: '不绑定世界书',
          });
        })()}
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">默认与上下文绑定</div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>设为全局默认人设</span>
        <button type="button" class="snap-switch" id="snap-pe-default" role="switch" aria-checked="${!!d.isDefault}"></button>
      </div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>绑定当前角色${d.hasChar ? `（${escapeHtml(d.curCharName)}）` : '（未打开角色）'}</span>
        <button type="button" class="snap-switch" id="snap-pe-bind-char" role="switch" aria-checked="${!!d.bindCurrentChar}" ${d.hasChar ? '' : 'disabled'}></button>
      </div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>锁定当前对话${d.hasChat ? '' : '（未打开对话）'}</span>
        <button type="button" class="snap-switch" id="snap-pe-bind-chat" role="switch" aria-checked="${!!d.bindCurrentChat}" ${d.hasChat ? '' : 'disabled'}></button>
      </div>
    </div>

    <details class="snap-details" ${d.deleteConfirmOpen ? 'open' : ''}>
      <summary><span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span><span>危险操作</span></summary>
      ${d.deleteConfirmOpen ? `
        <div class="snap-strip is-danger snap-confirm-box">
          <span>确定要从酒馆删除人设「<strong>${escapeHtml(d.name || d.avatarId)}</strong>」吗？此操作会从酒馆原生列表中移除该人设（可从回收站还原）。</span>
          <div class="snap-row-nowrap">
            <button type="button" class="snap-btn compact" id="snap-pe-delete-cancel">取消</button>
            <button type="button" class="snap-btn compact danger armed" id="snap-pe-delete-confirm">确认从酒馆删除</button>
          </div>
        </div>
      ` : `
        <div class="snap-row" style="justify-content:space-between;">
          <span class="snap-note">${isCurrentActive ? '当前正在使用的 User 不可直接删除，请先切换到其他人设。' : (isLocked ? '此人设已锁定，请先解锁后再删除。' : '删除后将先备份至插件回收站，再从酒馆移除。')}</span>
          <button type="button" class="snap-btn compact danger" id="snap-pe-delete-open" ${canDelete ? '' : 'disabled'}>删除人设</button>
        </div>
      `}
    </details>
  `;

  const peDirty = isPersonaEditorDirty(d);
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn ${peDirty ? 'primary' : ''}" id="snap-pe-save-btn" ${peDirty ? '' : 'disabled'}>${ICONS.save}<span>保存人设</span></button>
  `;

  if (typeof queueMicrotask === 'function') {
    queueMicrotask(() => {
      const ta = shell.shadow?.getElementById?.('snap-pe-desc');
      if (ta) autoResizeTextarea(ta);
    });
  }
}

export function bindPersonaEditorEvents(shell, state, { persistStore, refreshAll, syncNativePersonaBar, glassSelector, signal }) {
  const composing = new WeakSet();
  const posEnum = getPersonaDescriptionPositions();

  function syncSaveBtn(d) {
    const btn = shell.shadow?.getElementById?.('snap-pe-save-btn');
    if (!btn) return;
    const dirty = isPersonaEditorDirty(d);
    btn.disabled = !dirty;
    btn.classList.toggle('primary', dirty);
  }

  function syncDraftField(el) {
    const d = shell.getSubpage();
    if (!d || d.type !== 'editPersona') return;
    if (el.id === 'snap-pe-name') d.name = el.value;
    else if (el.id === 'snap-pe-title') d.title = el.value;
    else if (el.id === 'snap-pe-desc') {
      d.description = el.value;
      autoResizeTextarea(el);
      const cnt = shell.shadow.getElementById('snap-pe-desc-count');
      if (cnt) cnt.textContent = `${el.value.length} 字`;
    } else if (el.id === 'snap-pe-depth') {
      const n = Math.round(Number(el.value));
      d.depth = Number.isFinite(n) ? Math.min(999, Math.max(0, n)) : d.depth;
    }
    syncSaveBtn(d);
  }

  shell.elSubpage.addEventListener('compositionstart', ev => {
    if (ev.target?.id?.startsWith?.('snap-pe-')) composing.add(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('compositionend', ev => {
    if (!ev.target?.id?.startsWith?.('snap-pe-')) return;
    composing.delete(ev.target);
    syncDraftField(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('input', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'editPersona') return;
    if (isEventComposing(ev, composing)) return;
    syncDraftField(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('change', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'editPersona') return;
    const el = ev.target;
    if (el.id === 'snap-pe-position') {
      d.position = Number(el.value);
      const row = shell.shadow.getElementById('snap-pe-depth-row');
      if (row) row.hidden = Number(d.position) !== Number(posEnum.AT_DEPTH);
      syncSaveBtn(d);
    } else if (el.id === 'snap-pe-role') {
      d.role = Number(el.value);
      syncSaveBtn(d);
    } else if (el.id === 'snap-pe-avatar-file' && el.files?.[0]) {
      const file = el.files[0];
      el.value = '';
      openAvatarCropper(shell, file, {
        aspect: '2:3',
        allowAspectSwitch: true,
        format: 'image/png',
        title: '裁剪头像',
        signal,
      }).then(croppedBlob => {
        if (!croppedBlob || shell.getSubpage() !== d) return;
        revokePreviewUrl(d);
        d.pendingAvatarFile = croppedBlob;
        try { d.previewAvatarUrl = URL.createObjectURL(croppedBlob); } catch (_) {}
        renderPersonaEditorSubpage(shell, state, d);
      }).catch(err => {
        shell.toast?.(`头像裁剪失败：${formatUserError(err, '请稍后重试')}`, 'error');
      });
    }
  }, { signal });

  shell.elSubpage.addEventListener('click', async ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'editPersona') return;
    const t = ev.target;

    if (t.closest('#snap-pe-desc-fullscreen')) {
      openFullscreenTextEditor(shell, {
        title: `${d.name || d.avatarId} · 人设描述`,
        value: d.description || '',
        placeholder: '编写该 User 的外貌、性格、背景等设定…',
        signal,
        onSave: nextVal => {
          d.description = nextVal;
          const ta = shell.shadow?.getElementById?.('snap-pe-desc');
          if (ta) { ta.value = nextVal; autoResizeTextarea(ta); }
          const cnt = shell.shadow?.getElementById?.('snap-pe-desc-count');
          if (cnt) cnt.textContent = `${nextVal.length} 字`;
          syncSaveBtn(d);
        },
      });
      return;
    }

    if (t.closest('#snap-pe-lorebook-btn') && glassSelector) {
      const org = getOrganizerSettings();
      const charNameMap = buildCombinedCharNameMap(org);
      const mountedSet = new Set([
        ...(state.globalWorldbooks || []),
        state.charWorldbooks?.primary,
        ...(state.charWorldbooks?.additional || []),
        state.chatWorldbook,
        state.currentPersona?.lorebook,
      ].filter(Boolean));
      const items = buildWorldbookSelectorItems(state.worldbooks || [], {
        charNameMap,
        mountedSet,
        globalSet: new Set(state.globalWorldbooks || []),
        pinnedSet: new Set(state.store.settings.pinnedWorldbooks || []),
        organizerSettings: org,
      });
      glassSelector.open({
        title: '选择绑定世界书',
        items,
        tags: ['已挂载', '角色世界书', '全局', '收藏'],
        selectedId: d.lorebook || '',
        showAvatar: false,
        alwaysSearch: true,
        allowEmpty: true,
        emptyLabel: '不绑定世界书',
        placeholder: '搜索世界书或角色名…',
        onSelect: item => {
          d.lorebook = item?.id || '';
          renderPersonaEditorSubpage(shell, state, d);
        },
      });
      return;
    }
    if (t.closest('#snap-pe-avatar-btn')) {
      shell.shadow.getElementById('snap-pe-avatar-file')?.click();
      return;
    }
    if (t.closest('#snap-pe-default')) {
      d.isDefault = !d.isDefault;
      const btn = shell.shadow.getElementById('snap-pe-default');
      if (btn) btn.setAttribute('aria-checked', String(d.isDefault));
      syncSaveBtn(d);
      return;
    }
    if (t.closest('#snap-pe-bind-char') && d.hasChar) {
      d.bindCurrentChar = !d.bindCurrentChar;
      const btn = shell.shadow.getElementById('snap-pe-bind-char');
      if (btn) btn.setAttribute('aria-checked', String(d.bindCurrentChar));
      syncSaveBtn(d);
      return;
    }
    if (t.closest('#snap-pe-bind-chat') && d.hasChat) {
      d.bindCurrentChat = !d.bindCurrentChat;
      const btn = shell.shadow.getElementById('snap-pe-bind-chat');
      if (btn) btn.setAttribute('aria-checked', String(d.bindCurrentChat));
      syncSaveBtn(d);
      return;
    }
    if (t.closest('#snap-pe-delete-open')) {
      d.deleteConfirmOpen = true;
      renderPersonaEditorSubpage(shell, state, d);
      return;
    }
    if (t.closest('#snap-pe-delete-cancel')) {
      d.deleteConfirmOpen = false;
      renderPersonaEditorSubpage(shell, state, d);
      return;
    }
    if (t.closest('#snap-pe-delete-confirm')) {
      try {
        const persona = state.personas.find(p => p.avatar_id === d.avatarId);
        if (!persona) throw new Error('未找到该人设');
        await movePersonaToTrash(state, persona, { Host, persistStore });
        revokePreviewUrl(d);
        if (state.selectedPersonaId === d.avatarId) {
          state.selectedPersonaId = state.currentPersona?.avatar_id || '';
        }
        shell.closeSubpage();
        await refreshAll(false);
        shell.toast(`已从酒馆删除人设「${persona.name}」（可在回收站还原）`, 'success');
      } catch (err) {
        console.error('[Chrono]', err);
        shell.toast(formatUserError(err, '删除人设失败，请稍后重试'), 'error');
      }
      return;
    }
    if (t.closest('#snap-pe-save-btn')) {
      if (!isPersonaEditorDirty(d)) {
        shell.toast('当前人设内容未变化，无需重复保存', 'info');
        return;
      }
      const saveBtn = shell.shadow.getElementById('snap-pe-save-btn');
      if (saveBtn) saveBtn.disabled = true;
      try {
        const existing = state.personas.find(p => p.avatar_id === d.avatarId);
        if (existing) {
          autoBackupPersonaBeforeOverwrite(state.store, existing);
          persistStore(state.store);
        }
        if (d.pendingAvatarFile) {
          const ts = await Host.replacePersonaAvatar(d.avatarId, d.pendingAvatarFile);
          if (!state.avatarCacheBust) state.avatarCacheBust = {};
          state.avatarCacheBust[d.avatarId] = ts;
        }
        await Host.savePersonaFull(d.avatarId, {
          name: shell.shadow.getElementById('snap-pe-name')?.value ?? d.name,
          title: shell.shadow.getElementById('snap-pe-title')?.value ?? d.title,
          description: shell.shadow.getElementById('snap-pe-desc')?.value ?? d.description,
          lorebook: d.lorebook,
          position: shell.shadow.getElementById('snap-pe-position')?.value ?? d.position,
          depth: shell.shadow.getElementById('snap-pe-depth')?.value ?? d.depth,
          role: shell.shadow.getElementById('snap-pe-role')?.value ?? d.role,
          isDefault: d.isDefault,
          bindCurrentChar: d.bindCurrentChar,
          bindCurrentChat: d.bindCurrentChat,
        });
        revokePreviewUrl(d);
        shell.closeSubpage();
        syncNativePersonaBar?.();
        await refreshAll(false);
        shell.toast('已保存 User 人设并同步到酒馆', 'success');
      } catch (err) {
        if (saveBtn?.isConnected) saveBtn.disabled = false;
        console.error('[Chrono]', err);
      shell.toast(formatUserError(err, '保存人设失败，请稍后重试'), 'error');
      }
    }
  }, { signal });
}
