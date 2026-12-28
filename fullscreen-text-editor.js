// Reusable Fullscreen Text Editor overlay for Curio (Batch 5).
// Strictly enforces flat no-box-in-box workspace, single-line header with live char/token counter,
// dirty-only compact Save button, two-step glass unsaved-leave guard (zero native confirm dialog),
// and iOS visualViewport dynamic height adaptation.

import { escapeHtml, formatUserError } from './core.js';
import { ICONS } from './drawer.js';

export function estimateTextTokens(text) {
  const s = String(text || '');
  if (!s) return 0;
  return Math.ceil(s.replace(/[\x00-\x7f]+/g, m => 'x'.repeat(Math.ceil(m.length / 4))).length);
}

export function isTextDirty(current, baseline) {
  return String(current ?? '').replace(/\r\n/g, '\n') !== String(baseline ?? '').replace(/\r\n/g, '\n');
}

export function formatCounterText(text) {
  const s = String(text || '');
  return `${s.length.toLocaleString('en-US')} 字 · ~${estimateTextTokens(s).toLocaleString('en-US')} Token`;
}

let activeEditorClose = null;

/**
 * Open a flat, distraction-free fullscreen text editor inside Curio's Shadow DOM.
 * @param {object} shell - Drawer shell ({ elOverlayRoot, elDrawer, registerOverlay, toast })
 * @param {object} opts
 * @param {string} opts.title
 * @param {string} [opts.value='']
 * @param {string} [opts.placeholder='']
 * @param {boolean} [opts.readOnly=false]
 * @param {function(string): (void|Promise<void|boolean>)} [opts.onSave]
 * @param {function(): void} [opts.onClose]
 * @param {AbortSignal} [opts.signal]
 */
export function openFullscreenTextEditor(shell, {
  title = '编辑正文',
  value = '',
  placeholder = '输入内容…',
  readOnly = false,
  onSave = null,
  onClose = null,
  signal = null,
} = {}) {
  const mountRoot = shell?.elOverlayRoot || shell?.elDrawer || shell?.root;
  if (!mountRoot) return null;

  if (typeof activeEditorClose === 'function') {
    try { activeEditorClose({ force: true }); } catch (_) {}
  }

  let baseline = String(value ?? '');
  let draft = baseline;
  let saving = false;
  let leaveConfirmOpen = false;
  let closed = false;

  const overlay = document.createElement('div');
  overlay.className = 'snap-fte-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title || '编辑正文');

  overlay.innerHTML = `
    <div class="snap-fte-sheet">
      <div class="snap-fte-head">
        <div class="snap-fte-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
        <div class="snap-fte-head-tools">
          <span class="snap-fte-counter" id="snap-fte-counter">${escapeHtml(formatCounterText(draft))}</span>
          ${readOnly ? `<button type="button" class="snap-btn compact" id="snap-fte-copy-btn" title="复制正文">${ICONS.copy}<span>复制</span></button>` : `<button type="button" class="snap-btn compact primary snap-fte-save-btn" id="snap-fte-save-btn" hidden>保存</button>`}
          <button type="button" class="snap-icon-btn snap-fte-close-btn" id="snap-fte-close-btn" title="关闭" aria-label="关闭">${ICONS.close}</button>
        </div>
      </div>
      <div class="snap-fte-confirm-bar" id="snap-fte-confirm-bar" hidden role="alert">
        <span class="snap-fte-confirm-msg">当前正文有未保存改动</span>
        <div class="snap-fte-confirm-acts">
          <button type="button" class="snap-btn compact" id="snap-fte-keep-btn">继续编辑</button>
          <button type="button" class="snap-btn compact is-wb-del is-armed" id="snap-fte-discard-btn">放弃并返回</button>
          <button type="button" class="snap-btn compact primary" id="snap-fte-save-close-btn">保存并关闭</button>
        </div>
      </div>
      <div class="snap-fte-body">
        <textarea class="snap-fte-textarea" id="snap-fte-textarea" spellcheck="false" placeholder="${escapeHtml(placeholder)}" ${readOnly ? 'readonly' : ''}></textarea>
      </div>
    </div>
  `;

  const sheet = overlay.querySelector('.snap-fte-sheet');
  const ta = overlay.querySelector('#snap-fte-textarea');
  const counterEl = overlay.querySelector('#snap-fte-counter');
  const saveBtn = overlay.querySelector('#snap-fte-save-btn');
  const confirmBar = overlay.querySelector('#snap-fte-confirm-bar');
  if (ta) ta.value = draft;

  const syncVisualViewport = () => {
    if (!sheet || closed) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (vv && Number.isFinite(vv.height) && vv.height > 120) {
      const h = Math.max(220, Math.round(vv.height - 20));
      sheet.style.maxHeight = `${h}px`;
      sheet.style.height = `${h}px`;
    } else {
      sheet.style.removeProperty('max-height');
      sheet.style.removeProperty('height');
    }
  };

  const updateUi = () => {
    const dirty = !readOnly && isTextDirty(draft, baseline);
    if (counterEl) counterEl.textContent = formatCounterText(draft);
    if (saveBtn) {
      saveBtn.hidden = !dirty;
      saveBtn.disabled = saving;
      saveBtn.textContent = saving ? '保存中…' : '保存';
    }
    if (confirmBar) {
      confirmBar.hidden = !leaveConfirmOpen || !dirty;
    }
  };

  const localAc = typeof AbortController === 'function' ? new AbortController() : null;
  const bindSignal = localAc?.signal;

  let unregister;
  const doClose = ({ force = false } = {}) => {
    if (closed) return;
    if (!force && !readOnly && isTextDirty(draft, baseline)) {
      leaveConfirmOpen = true;
      updateUi();
      return;
    }
    closed = true;
    if (activeEditorClose === doClose) activeEditorClose = null;
    try { localAc?.abort?.(); } catch (_) {}
    try { unregister?.(); } catch (_) {}
    try { overlay.remove(); } catch (_) {}
    try { onClose?.(); } catch (_) {}
  };

  activeEditorClose = doClose;
  unregister = shell.registerOverlay?.(() => doClose({ force: false }));
  signal?.addEventListener?.('abort', () => doClose({ force: true }), { once: true });

  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  if (vv && typeof vv.addEventListener === 'function') {
    vv.addEventListener('resize', syncVisualViewport, bindSignal ? { signal: bindSignal } : undefined);
    vv.addEventListener('scroll', syncVisualViewport, bindSignal ? { signal: bindSignal } : undefined);
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', ev => {
      if (closed) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        doClose({ force: false });
      } else if ((ev.ctrlKey || ev.metaKey) && String(ev.key || '').toLowerCase() === 's' && !readOnly) {
        if (isTextDirty(draft, baseline)) {
          ev.preventDefault();
          void handleSave(false);
        }
      }
    }, bindSignal ? { signal: bindSignal } : undefined);
  }

  const handleSave = async closeAfter => {
    if (saving || readOnly) return;
    if (!isTextDirty(draft, baseline)) {
      if (closeAfter) doClose({ force: true });
      return;
    }
    saving = true;
    updateUi();
    try {
      const res = await onSave?.(draft);
      if (res === false) return;
      baseline = draft;
      leaveConfirmOpen = false;
      if (closeAfter) doClose({ force: true });
    } catch (err) {
      shell.toast?.(`保存失败：${formatUserError(err, '请稍后重试')}`, 'error');
    } finally {
      saving = false;
      if (!closed) updateUi();
    }
  };

  ta?.addEventListener?.('input', () => {
    draft = ta.value;
    if (!isTextDirty(draft, baseline)) leaveConfirmOpen = false;
    updateUi();
  }, bindSignal ? { signal: bindSignal } : undefined);

  overlay.addEventListener('click', async ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('#snap-fte-close-btn')) {
      doClose({ force: false });
      return;
    }
    if (t.closest('#snap-fte-save-btn')) {
      await handleSave(false);
      return;
    }
    if (t.closest('#snap-fte-save-close-btn')) {
      await handleSave(true);
      return;
    }
    if (t.closest('#snap-fte-keep-btn')) {
      leaveConfirmOpen = false;
      updateUi();
      ta?.focus?.();
      return;
    }
    if (t.closest('#snap-fte-discard-btn')) {
      doClose({ force: true });
      return;
    }
    if (t.closest('#snap-fte-copy-btn')) {
      try {
        await navigator.clipboard.writeText(draft);
        shell.toast?.('已复制正文', 'success');
      } catch (_) {
        shell.toast?.('复制失败，请手动选中复制', 'error');
      }
    }
  }, bindSignal ? { signal: bindSignal } : undefined);

  mountRoot.appendChild(overlay);
  syncVisualViewport();
  updateUi();
  if (!readOnly) {
    try { ta?.focus?.(); } catch (_) {}
  }

  return { close: () => doClose({ force: true }) };
}

export function openElementFullscreenEditor(shell, textareaEl, { title = '编辑正文', readOnly = false, onAfterSave = null, signal = null } = {}) {
  if (!textareaEl) return null;
  return openFullscreenTextEditor(shell, {
    title,
    value: textareaEl.value ?? '',
    placeholder: textareaEl.placeholder || '输入内容…',
    readOnly: readOnly || !!textareaEl.readOnly,
    signal,
    onSave: async nextVal => {
      textareaEl.value = nextVal;
      if (typeof Event === 'function') textareaEl.dispatchEvent(new Event('input', { bubbles: true }));
      await onAfterSave?.(nextVal);
    },
  });
}

export async function openCharDescFullscreenEditor(shell, state, Host, cid, {
  needsLazyCharacterFetch,
  resolveCharacterDescriptionText,
  updateCharPreviewZoneInPlace,
  signal,
} = {}) {
  let live = Host.getCharacterDetails?.(cid);
  if (needsLazyCharacterFetch?.(live) && typeof Host.fetchFullCharacterDetails === 'function') {
    live = await Host.fetchFullCharacterDetails(cid);
    const card = state.characters.find(item => item.id === cid);
    if (card && live) card.details = live;
  }
  const ch = state.characters.find(item => item.id === cid);
  const curText = state.charDescEditingId === cid
    ? (shell.elBody?.querySelector?.(`[data-char-desc-textarea="${CSS.escape(cid)}"]`)?.value ?? state.charDescDraft ?? resolveCharacterDescriptionText(live))
    : resolveCharacterDescriptionText(live);
  openFullscreenTextEditor(shell, {
    title: `角色描述 · ${ch?.name || ''}`,
    value: curText,
    signal,
    onSave: async nextDesc => {
      if (state.charDescEditingId === cid) {
        state.charDescDraft = nextDesc;
        const ta = shell.elBody?.querySelector?.(`[data-char-desc-textarea="${CSS.escape(cid)}"]`);
        if (ta) ta.value = nextDesc;
      }
      if (typeof Host.updateCharacterDescriptionById === 'function') {
        await Host.updateCharacterDescriptionById(cid, nextDesc);
        const fresh = Host.getCharacterDetails?.(cid);
        const card = state.characters.find(item => item.id === cid);
        if (card && fresh) card.details = fresh;
        state.charDescEditingId = '';
        state.charDescDraft = '';
        state.charDescBaseline = '';
        updateCharPreviewZoneInPlace?.(cid);
        shell.toast('已保存角色描述', 'success');
      }
    },
  });
}

export function openCharColdFullscreenEditor(shell, state, Host, cid, field, { signal } = {}) {
  const labels = { personality: '性格', scenario: '场景', creatorNotes: '作者备注' };
  const live = Host.getCharacterDetails?.(cid) || state.characters.find(item => item.id === cid)?.details || {};
  openFullscreenTextEditor(shell, {
    title: `${labels[field] || field}`,
    value: String(live[field] || ''),
    readOnly: true,
    signal,
  });
}

export function openPersonaDescFullscreenEditor(shell, state, Host, aid, {
  getSelectedPersona,
  refreshPersonas,
  renderUserTab,
  signal,
} = {}) {
  const p = getSelectedPersona(state, aid);
  if (!p) return;
  openFullscreenTextEditor(shell, {
    title: `${p.name || 'User 人设'}`,
    value: String(p.description || ''),
    signal,
    onSave: async nextDesc => {
      if (p.isActive && typeof Host.updateActivePersonaDescription === 'function') {
        await Host.updateActivePersonaDescription(nextDesc);
      } else if (typeof Host.savePersona === 'function') {
        await Host.savePersona(aid, { ...p, description: nextDesc });
      }
      if (typeof refreshPersonas === 'function') await refreshPersonas();
      renderUserTab?.(shell, state);
      shell.toast('已保存人设正文', 'success');
    },
  });
}
