// Create native SillyTavern User Persona subpage for Chrono.
// Calls Host.createNativePersona so the new persona is immediately visible in native ST,
// and optionally assigns Chrono group tags and switches to the new persona.

import { Host } from './api.js';
import { applyBatchTagsToMeta, escapeHtml, sanitizeTagList } from './core.js';
import { ICONS } from './drawer.js';
import { isEventComposing } from './ime-search.js';
import { openAvatarCropper } from './avatar-cropper.js';

function revokePreviewUrl(d) {
  if (d?.previewAvatarUrl) {
    try { URL.revokeObjectURL(d.previewAvatarUrl); } catch (_) {}
    d.previewAvatarUrl = '';
  }
}

function autoResizeTextarea(ta) {
  if (!ta || !ta.style) return;
  ta.style.height = 'auto';
  const next = Math.min(360, Math.max(96, Number(ta.scrollHeight) || 96));
  ta.style.height = `${next}px`;
}

export function createPersonaSubpageData() {
  return {
    type: 'createPersona',
    name: '',
    description: '',
    tags: [],
    newTagDraft: '',
    switchAfterCreate: false,
    pendingAvatarFile: null,
    previewAvatarUrl: '',
    submitting: false,
  };
}

export function hasDuplicatePersonaName(personas, name) {
  const clean = String(name || '').trim().toLowerCase();
  if (!clean) return false;
  return (Array.isArray(personas) ? personas : []).some(p => String(p?.name || '').trim().toLowerCase() === clean);
}

async function fetchDefaultAvatarBlob() {
  if (typeof fetch !== 'function') return null;
  for (const url of ['/img/user-default.png', '/img/ai4.png']) {
    try {
      const resp = await fetch(url, { cache: 'force-cache' });
      if (resp && resp.ok) {
        const blob = await resp.blob();
        if (blob && blob.size > 0) return blob;
      }
    } catch (_) {}
  }
  return null;
}

export function renderPersonaCreateSubpage(shell, state, d) {
  const cleanName = String(d.name || '').trim();
  const isDup = hasDuplicatePersonaName(state.personas, cleanName);
  const allTags = sanitizeTagList([
    ...(Array.isArray(state.store?.personaTags) ? state.store.personaTags : []),
    ...(Array.isArray(d.tags) ? d.tags : []),
  ]);
  const selectedSet = new Set(Array.isArray(d.tags) ? d.tags : []);
  const avatarSrc = d.previewAvatarUrl || '/img/user-default.png';

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button>
    <div class="snap-sub-title">新建人设</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>
  `;

  shell.elSubBody.innerHTML = `
    <div class="snap-card snap-pe-card">
      <div class="snap-pe-id-card">
        <div class="snap-pe-avatar-wrap">
          <input type="file" id="snap-pc-avatar-file" accept="image/*" hidden />
          <button type="button" class="snap-pe-avatar-btn" id="snap-pc-avatar-btn" title="点击上传头像（可选）" aria-label="点击上传头像">
            <img class="snap-thumb-img" src="${escapeHtml(avatarSrc)}" alt="" onerror="this.style.opacity='0.35'" />
            <span class="snap-pe-cam-badge ${d.pendingAvatarFile ? 'is-pending' : ''}" aria-hidden="true">${ICONS.camera}</span>
          </button>
          ${d.pendingAvatarFile ? `<button type="button" class="snap-btn compact" id="snap-pc-avatar-clear" style="margin-top:6px;width:100%;">清除头像</button>` : ''}
        </div>
        <div class="snap-pe-id-fields">
          <label class="snap-field">
            <span>人设名称 <strong style="color:var(--snap-danger);">*</strong></span>
            <input type="text" class="snap-input" id="snap-pc-name" spellcheck="false" maxlength="60" value="${escapeHtml(d.name)}" placeholder="输入 User 名称…" />
          </label>
          <div class="snap-note" id="snap-pc-dup-warn" ${isDup ? '' : 'hidden'} style="color:var(--snap-warn);">
            已存在同名「${escapeHtml(cleanName)}」，仍可继续创建。
          </div>
          <div class="snap-note" id="snap-pc-avatar-hint">${d.pendingAvatarFile ? '已选择自定义头像' : '未上传时自动使用酒馆默认头像'}</div>
        </div>
      </div>
    </div>

    <div class="snap-card snap-pe-card">
      <div class="snap-section-title">
        <span>人设描述</span>
        <span class="snap-badge" id="snap-pc-desc-count">${String(d.description || '').length} 字</span>
      </div>
      <textarea class="snap-textarea snap-pe-desc-auto" id="snap-pc-desc" spellcheck="false" placeholder="编写该 User 的外貌、性格、背景等设定（可选）…">${escapeHtml(d.description)}</textarea>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">分组标签（可选）</div>
      <div class="snap-chip-strip" id="snap-pc-tags-row" style="flex-wrap:wrap;overflow:visible;">
        ${allTags.length ? allTags.map(tg => {
          const active = selectedSet.has(tg);
          return `<button type="button" class="snap-chip ${active ? 'active' : ''}" data-pc-tag="${escapeHtml(tg)}" aria-pressed="${active}">${escapeHtml(tg)}</button>`;
        }).join('') : '<span class="snap-note">暂无已有标签，可在下方直接新建</span>'}
      </div>
      <div class="snap-row" style="gap:6px;margin-top:4px;">
        <input type="text" class="snap-input" id="snap-pc-new-tag" spellcheck="false" maxlength="24" value="${escapeHtml(d.newTagDraft || '')}" placeholder="输入新标签名…" style="flex:1;min-width:0;" />
        <button type="button" class="snap-btn compact soft" id="snap-pc-add-tag">添加</button>
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-row" style="justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:13px;font-weight:500;color:var(--snap-ink);">创建后立即切换为当前 User</div>
          <div class="snap-note">默认关闭，避免打断当前对话</div>
        </div>
        <button type="button" class="snap-switch" id="snap-pc-switch-after" role="switch" aria-checked="${!!d.switchAfterCreate}"></button>
      </div>
    </div>
  `;

  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn primary" id="snap-pc-save-btn" ${cleanName && !d.submitting ? '' : 'disabled'}>${ICONS.plus}<span>创建人设</span></button>
  `;

  if (typeof queueMicrotask === 'function') {
    queueMicrotask(() => {
      const ta = shell.shadow?.getElementById?.('snap-pc-desc');
      if (ta) autoResizeTextarea(ta);
    });
  }
}

export function bindPersonaCreateEvents(shell, state, { persistStore, refreshAll, syncNativePersonaBar, signal }) {
  const composing = new WeakSet();

  function syncUiState(d) {
    const cleanName = String(d.name || '').trim();
    const saveBtn = shell.shadow?.getElementById?.('snap-pc-save-btn');
    if (saveBtn) saveBtn.disabled = !cleanName || !!d.submitting;
    const warn = shell.shadow?.getElementById?.('snap-pc-dup-warn');
    if (warn) {
      const dup = hasDuplicatePersonaName(state.personas, cleanName);
      warn.hidden = !dup;
      if (dup) warn.textContent = `已存在同名「${cleanName}」，仍可继续创建。`;
    }
  }

  function addInlineTag(d) {
    const input = shell.shadow?.getElementById?.('snap-pc-new-tag');
    const raw = String(input?.value ?? d.newTagDraft ?? '').trim().slice(0, 24);
    if (!raw) return;
    if (!Array.isArray(d.tags)) d.tags = [];
    if (!d.tags.includes(raw)) d.tags.push(raw);
    d.newTagDraft = '';
    renderPersonaCreateSubpage(shell, state, d);
  }

  function syncDraftField(el) {
    const d = shell.getSubpage();
    if (!d || d.type !== 'createPersona') return;
    if (el.id === 'snap-pc-name') {
      d.name = el.value;
      syncUiState(d);
    } else if (el.id === 'snap-pc-desc') {
      d.description = el.value;
      autoResizeTextarea(el);
      const cnt = shell.shadow?.getElementById?.('snap-pc-desc-count');
      if (cnt) cnt.textContent = `${el.value.length} 字`;
    } else if (el.id === 'snap-pc-new-tag') {
      d.newTagDraft = el.value;
    }
  }

  shell.elSubpage.addEventListener('compositionstart', ev => {
    if (ev.target?.id?.startsWith?.('snap-pc-')) composing.add(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('compositionend', ev => {
    if (!ev.target?.id?.startsWith?.('snap-pc-')) return;
    composing.delete(ev.target);
    syncDraftField(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('input', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'createPersona') return;
    if (isEventComposing(ev, composing)) return;
    syncDraftField(ev.target);
  }, { signal });

  shell.elSubpage.addEventListener('keydown', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'createPersona') return;
    if (ev.target?.id === 'snap-pc-new-tag' && ev.key === 'Enter' && !isEventComposing(ev, composing)) {
      ev.preventDefault();
      addInlineTag(d);
    }
  }, { signal });

  shell.elSubpage.addEventListener('change', ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'createPersona') return;
    const el = ev.target;
    if (el.id === 'snap-pc-avatar-file' && el.files?.[0]) {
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
        renderPersonaCreateSubpage(shell, state, d);
      }).catch(err => {
        shell.toast?.(`头像裁剪失败：${err?.message || err}`, 'error');
      });
    }
  }, { signal });

  shell.elSubpage.addEventListener('click', async ev => {
    const d = shell.getSubpage();
    if (!d || d.type !== 'createPersona') return;
    const t = ev.target;

    if (t.closest('#snap-sub-back-btn') || t.closest('#snap-sub-cancel-btn')) {
      revokePreviewUrl(d);
      return;
    }
    if (t.closest('#snap-pc-avatar-btn')) {
      shell.shadow.getElementById('snap-pc-avatar-file')?.click();
      return;
    }
    if (t.closest('#snap-pc-avatar-clear')) {
      revokePreviewUrl(d);
      d.pendingAvatarFile = null;
      renderPersonaCreateSubpage(shell, state, d);
      return;
    }
    const tagBtn = t.closest('[data-pc-tag]');
    if (tagBtn) {
      const tg = tagBtn.dataset.pcTag;
      if (!tg) return;
      if (!Array.isArray(d.tags)) d.tags = [];
      const idx = d.tags.indexOf(tg);
      if (idx >= 0) d.tags.splice(idx, 1);
      else d.tags.push(tg);
      const active = d.tags.includes(tg);
      tagBtn.classList.toggle('active', active);
      tagBtn.setAttribute('aria-pressed', String(active));
      return;
    }
    if (t.closest('#snap-pc-add-tag')) {
      addInlineTag(d);
      return;
    }
    if (t.closest('#snap-pc-switch-after')) {
      d.switchAfterCreate = !d.switchAfterCreate;
      const btn = shell.shadow.getElementById('snap-pc-switch-after');
      if (btn) btn.setAttribute('aria-checked', String(d.switchAfterCreate));
      return;
    }
    if (t.closest('#snap-pc-save-btn')) {
      const cleanName = String(shell.shadow.getElementById('snap-pc-name')?.value ?? d.name ?? '').trim().slice(0, 60);
      if (!cleanName) {
        shell.toast?.('请输入人设名称', 'error');
        return;
      }
      const desc = String(shell.shadow.getElementById('snap-pc-desc')?.value ?? d.description ?? '');
      const pendingTag = String(shell.shadow.getElementById('snap-pc-new-tag')?.value ?? d.newTagDraft ?? '').trim().slice(0, 24);
      const tagsToApply = sanitizeTagList([...(Array.isArray(d.tags) ? d.tags : []), ...(pendingTag ? [pendingTag] : [])]);
      d.submitting = true;
      syncUiState(d);
      try {
        const avatarBlob = d.pendingAvatarFile || await fetchDefaultAvatarBlob();
        const newId = await Host.createNativePersona({
          name: cleanName,
          description: desc,
          lorebook: '',
          avatarBlob: avatarBlob || undefined,
        });
        if (!state.store.personaMeta) state.store.personaMeta = {};
        if (!Array.isArray(state.store.personaTags)) state.store.personaTags = [];
        if (tagsToApply.length) {
          const res = applyBatchTagsToMeta(
            state.store.personaMeta,
            state.store.personaTags,
            [newId],
            { addTags: tagsToApply, mode: 'user' },
          );
          state.store.personaTags = res.globalTags;
          persistStore(state.store);
        }
        if (d.switchAfterCreate) {
          await Host.switchPersona(newId);
        }
        state.selectedPersonaId = newId;
        state.userView = 'main';
        state.userTagFilter = '';
        state.userPage = 1;
        revokePreviewUrl(d);
        shell.closeSubpage();
        syncNativePersonaBar?.();
        await refreshAll(false);
        shell.toast?.(`已新建人设「${cleanName}」`, 'success');
      } catch (err) {
        d.submitting = false;
        syncUiState(d);
        shell.toast?.(`新建人设失败：${err?.message || err}`, 'error');
      }
    }
  }, { signal });
}
