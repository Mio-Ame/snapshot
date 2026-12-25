// In-drawer Liquid Glass modal for Worldbook & Preset「条目方案」(IDB-only) and Preset「另存为」.
// All scheme data is persisted strictly in IndexedDB (st_chrono_db), never in extension_settings.

import { escapeHtml, formatTimeShort } from './core.js';
import {
  Host,
  applyGreetingLoreSchemeLive,
  applyPresetLocalSchemeLive,
  applyWorldbookLocalSchemeLive,
  persistStore,
} from './api.js';
import { computeGreetingLorePatch } from './greeting-lore-scheme.js';
import {
  createPresetSchemeEntry,
  createWorldbookSchemeEntry,
  deleteLocalScheme,
  renameLocalScheme,
  upsertLocalScheme,
} from './local-entry-schemes.js';

const MODAL_CLASS = 'snap-local-schemes-overlay';

function getModalHost(shell) {
  return shell.shadow?.querySelector?.('.snap-drawer') || shell.elDrawerMain || shell.elOverlayRoot || shell.shadow;
}

function removeExistingModals(shell) {
  const host = getModalHost(shell);
  host?.querySelectorAll?.(`.${MODAL_CLASS}`).forEach(el => el.remove());
}

function countWbSchemeStats(entriesMap = {}) {
  let on = 0;
  let constant = 0;
  let total = 0;
  for (const val of Object.values(entriesMap || {})) {
    total += 1;
    const isOff = typeof val === 'boolean' ? !val : !!val?.disable;
    if (!isOff) {
      on += 1;
      if (val && typeof val === 'object' && val.constant) constant += 1;
    }
  }
  return { on, constant, total };
}

function countPrSchemeStats(promptsMap = {}) {
  let on = 0;
  let total = 0;
  for (const val of Object.values(promptsMap || {})) {
    total += 1;
    if (val) on += 1;
  }
  return { on, total };
}

function attachEscClose(signal, overlay, closeFn) {
  const onKey = ev => {
    if (ev.key === 'Escape' && overlay.isConnected) {
      ev.stopPropagation();
      closeFn();
    }
  };
  document.addEventListener('keydown', onKey, { capture: true, signal });
  return () => document.removeEventListener('keydown', onKey, { capture: true });
}

export function openWorldbookSchemesModal(shell, state, {
  bookName,
  getEntries,
  ensureEntries,
  onAfterApply,
  onSchemesChange,
  signal,
} = {}) {
  if (!bookName) return;
  removeExistingModals(shell);
  const host = getModalHost(shell);
  if (!host) return;

  const overlay = document.createElement('div');
  overlay.className = `${MODAL_CLASS} snap-bg-picker-overlay`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '世界书条目方案');

  let armedDeleteId = '';
  let armedOverwriteId = '';
  let renamingId = '';
  let draftName = '';
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    detachEsc();
    overlay.remove();
  };
  const detachEsc = attachEscClose(signal, overlay, close);

  const isActivePrimary = !!(state.charWorldbooks?.primary && bookName === state.charWorldbooks.primary);
  const glIndex = (isActivePrimary && state.greetingLoreIndex?.hasAnyScheme) ? state.greetingLoreIndex : null;
  const glSchemes = glIndex ? glIndex.items.filter(it => it.hasLoreScheme) : [];
  const glCurSwipe = Number.isInteger(state.greetingLoreSwipeId) ? state.greetingLoreSwipeId : 0;

  const render = () => {
    const schemes = Array.isArray(state.store?.worldbookSchemes?.[bookName])
      ? state.store.worldbookSchemes[bookName]
      : [];

    const authorHtml = glSchemes.length ? `
      <div class="snap-ls-section">
        <div class="snap-ls-section-title">作者开场白配置</div>
        <div class="snap-ls-list">
          ${glSchemes.map(it => {
            const isCur = it.swipeIndex === glCurSwipe;
            const idAttr = String(it.swipeIndex);
            return `
              <div class="snap-ls-item ${isCur ? 'is-current' : ''}">
                <div class="snap-ls-item-main">
                  <div class="snap-ls-item-name">
                    <span>${escapeHtml(it.label)}</span>
                    ${isCur ? '<span class="snap-badge">当前档</span>' : ''}
                  </div>
                  <div class="snap-ls-item-meta">${escapeHtml(it.desc || `开 ${it.loreUids.length}${it.excludeUids.length ? ` · 排 ${it.excludeUids.length}` : ''}`)}</div>
                </div>
                <button type="button" class="snap-btn compact ${isCur ? 'primary' : 'soft'}" data-ls-apply-gl="${idAttr}">应用</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    const mineHtml = `
      <div class="snap-ls-section">
        <div class="snap-ls-section-title">我的条目方案</div>
        <div class="snap-ls-save-row">
          <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="输入方案名称…" value="${escapeHtml(draftName)}" />
          <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">保存当前开关</button>
        </div>
        ${schemes.length ? `
          <div class="snap-ls-list">
            ${schemes.map(sc => {
              const sid = escapeHtml(sc.id);
              const stats = countWbSchemeStats(sc.entries);
              const isRenaming = renamingId === sc.id;
              const delArmed = armedDeleteId === sc.id;
              const ovArmed = armedOverwriteId === sc.id;
              return `
                <div class="snap-ls-item" data-ls-id="${sid}">
                  ${isRenaming ? `
                    <div class="snap-ls-rename-row">
                      <input type="text" class="snap-input" data-ls-rename-input="${sid}" maxlength="60" spellcheck="false" value="${escapeHtml(sc.name)}" />
                      <button type="button" class="snap-btn compact primary" data-ls-rename-ok="${sid}">确定</button>
                      <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
                    </div>
                  ` : `
                    <div class="snap-ls-item-main">
                      <div class="snap-ls-item-name"><span>${escapeHtml(sc.name)}</span></div>
                      <div class="snap-ls-item-meta">已开 ${stats.on}/${stats.total}${stats.constant ? ` · 蓝灯 ${stats.constant}` : ''} · ${escapeHtml(formatTimeShort(sc.updatedAt))}</div>
                    </div>
                    <div class="snap-ls-item-actions">
                      <button type="button" class="snap-btn compact soft" data-ls-apply="${sid}">应用</button>
                      <button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-ls-overwrite="${sid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>
                      <button type="button" class="snap-btn compact" data-ls-rename="${sid}">改名</button>
                      <button type="button" class="snap-btn compact ${delArmed ? 'danger armed' : ''}" data-ls-delete="${sid}">${delArmed ? '确认' : '删除'}</button>
                    </div>
                  `}
                </div>
              `;
            }).join('')}
          </div>
        ` : '<div class="snap-empty snap-ls-empty">暂无方案，输入名称后点击「保存当前开关」即可记录本书状态。</div>'}
      </div>
    `;

    overlay.innerHTML = `
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet">
        <div class="snap-bg-picker-head">
          <strong>条目方案 · ${escapeHtml(bookName)}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">×</button>
        </div>
        <div class="snap-ls-scroll">
          ${authorHtml}
          ${mineHtml}
        </div>
      </div>
    `;
  };

  render();
  host.appendChild(overlay);

  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
  });

  overlay.addEventListener('click', async ev => {
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
      return;
    }
    const glBtn = t.closest('[data-ls-apply-gl]');
    if (glBtn && glIndex) {
      const targetSwipe = Number(glBtn.dataset.lsApplyGl) || 0;
      const entries = await ensureEntries(bookName, true);
      const patch = computeGreetingLorePatch(glIndex, targetSwipe, entries);
      if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return; }
      if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」配置完全一致`, 'info'); return; }
      const res = await applyGreetingLoreSchemeLive(bookName, patch, state.store);
      state.greetingLoreDrift = null;
      await onAfterApply?.();
      shell.toast(`已应用「${patch.target.label}」：开启 ${res.enabledCount} · 关闭 ${res.disabledCount}`, 'success');
      return;
    }
    if (t.closest('#snap-ls-save-btn')) {
      const input = overlay.querySelector('#snap-ls-name-input');
      const name = String(input?.value || draftName || '').trim();
      if (!name) {
        shell.toast('请先输入方案名称', 'warning');
        return;
      }
      const entries = getEntries() || [];
      const item = createWorldbookSchemeEntry(name, entries);
      state.store.worldbookSchemes = upsertLocalScheme(state.store.worldbookSchemes, bookName, item);
      persistStore(state.store);
      draftName = '';
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`已保存条目方案「${item.name}」`, 'success');
      return;
    }
    const applyBtn = t.closest('[data-ls-apply]');
    if (applyBtn) {
      const sid = applyBtn.dataset.lsApply;
      const scheme = (state.store?.worldbookSchemes?.[bookName] || []).find(s => s.id === sid);
      if (!scheme) return;
      const res = await applyWorldbookLocalSchemeLive(bookName, scheme, state.store);
      await onAfterApply?.();
      shell.toast(`已应用「${scheme.name}」：变更 ${res.changed} 条（已备份可撤回）`, 'success');
      return;
    }
    const ovBtn = t.closest('[data-ls-overwrite]');
    if (ovBtn) {
      const sid = ovBtn.dataset.lsOverwrite;
      if (armedOverwriteId !== sid) {
        armedOverwriteId = sid;
        armedDeleteId = '';
        render();
        return;
      }
      const existing = (state.store?.worldbookSchemes?.[bookName] || []).find(s => s.id === sid);
      if (!existing) return;
      const updated = { ...createWorldbookSchemeEntry(existing.name, getEntries() || []), id: existing.id };
      state.store.worldbookSchemes = upsertLocalScheme(state.store.worldbookSchemes, bookName, updated);
      persistStore(state.store);
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`已覆盖更新「${existing.name}」`, 'success');
      return;
    }
    const renBtn = t.closest('[data-ls-rename]');
    if (renBtn) {
      renamingId = renBtn.dataset.lsRename;
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      return;
    }
    if (t.closest('[data-ls-rename-cancel]')) {
      renamingId = '';
      render();
      return;
    }
    const renOkBtn = t.closest('[data-ls-rename-ok]');
    if (renOkBtn) {
      const sid = renOkBtn.dataset.lsRenameOk;
      const escSid = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(sid) : sid;
      const inp = overlay.querySelector(`[data-ls-rename-input="${escSid}"]`);
      const nextName = String(inp?.value || '').trim();
      if (!nextName) { shell.toast('名称不能为空', 'warning'); return; }
      state.store.worldbookSchemes = renameLocalScheme(state.store.worldbookSchemes, bookName, sid, nextName);
      persistStore(state.store);
      renamingId = '';
      render();
      onSchemesChange?.();
      shell.toast('已重命名方案', 'success');
      return;
    }
    const delBtn = t.closest('[data-ls-delete]');
    if (delBtn) {
      const sid = delBtn.dataset.lsDelete;
      if (armedDeleteId !== sid) {
        armedDeleteId = sid;
        armedOverwriteId = '';
        render();
        return;
      }
      state.store.worldbookSchemes = deleteLocalScheme(state.store.worldbookSchemes, bookName, sid);
      persistStore(state.store);
      armedDeleteId = '';
      render();
      onSchemesChange?.();
      shell.toast('已删除条目方案', 'success');
    }
  });
}

export function openPresetSchemesModal(shell, state, {
  presetName,
  getPrompts,
  applyScheme,
  onAfterApply,
  onSchemesChange,
  signal,
} = {}) {
  if (!presetName) {
    shell?.toast?.('当前没有可用的预设', 'warning');
    return;
  }
  removeExistingModals(shell);
  const host = getModalHost(shell);
  if (!host) return;

  const overlay = document.createElement('div');
  overlay.className = `${MODAL_CLASS} snap-bg-picker-overlay`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '预设条目方案');

  let armedDeleteId = '';
  let armedOverwriteId = '';
  let renamingId = '';
  let draftName = '';
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    detachEsc();
    overlay.remove();
  };
  const detachEsc = attachEscClose(signal, overlay, close);

  const render = () => {
    const schemes = Array.isArray(state.store?.presetSchemes?.[presetName])
      ? state.store.presetSchemes[presetName]
      : [];

    overlay.innerHTML = `
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet">
        <div class="snap-bg-picker-head">
          <strong>条目方案 · ${escapeHtml(presetName)}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">×</button>
        </div>
        <div class="snap-ls-scroll">
          <div class="snap-ls-section">
            <div class="snap-ls-section-title">我的条目方案</div>
            <div class="snap-ls-save-row">
              <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="输入方案名称…" value="${escapeHtml(draftName)}" />
              <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">保存当前开关</button>
            </div>
            ${schemes.length ? `
              <div class="snap-ls-list">
                ${schemes.map(sc => {
                  const sid = escapeHtml(sc.id);
                  const stats = countPrSchemeStats(sc.prompts);
                  const isRenaming = renamingId === sc.id;
                  const delArmed = armedDeleteId === sc.id;
                  const ovArmed = armedOverwriteId === sc.id;
                  return `
                    <div class="snap-ls-item" data-ls-id="${sid}">
                      ${isRenaming ? `
                        <div class="snap-ls-rename-row">
                          <input type="text" class="snap-input" data-ls-rename-input="${sid}" maxlength="60" spellcheck="false" value="${escapeHtml(sc.name)}" />
                          <button type="button" class="snap-btn compact primary" data-ls-rename-ok="${sid}">确定</button>
                          <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
                        </div>
                      ` : `
                        <div class="snap-ls-item-main">
                          <div class="snap-ls-item-name"><span>${escapeHtml(sc.name)}</span></div>
                          <div class="snap-ls-item-meta">已开 ${stats.on}/${stats.total} · ${escapeHtml(formatTimeShort(sc.updatedAt))}</div>
                        </div>
                        <div class="snap-ls-item-actions">
                          <button type="button" class="snap-btn compact soft" data-ls-apply="${sid}">应用</button>
                          <button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-ls-overwrite="${sid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>
                          <button type="button" class="snap-btn compact" data-ls-rename="${sid}">改名</button>
                          <button type="button" class="snap-btn compact ${delArmed ? 'danger armed' : ''}" data-ls-delete="${sid}">${delArmed ? '确认' : '删除'}</button>
                        </div>
                      `}
                    </div>
                  `;
                }).join('')}
              </div>
            ` : '<div class="snap-empty snap-ls-empty">暂无方案，输入名称后点击「保存当前开关」即可记录当前预设开关。</div>'}
          </div>
        </div>
      </div>
    `;
  };

  render();
  host.appendChild(overlay);

  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
  });

  overlay.addEventListener('click', async ev => {
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
      return;
    }
    if (t.closest('#snap-ls-save-btn')) {
      const input = overlay.querySelector('#snap-ls-name-input');
      const name = String(input?.value || draftName || '').trim();
      if (!name) { shell.toast('请先输入方案名称', 'warning'); return; }
      const item = createPresetSchemeEntry(name, getPrompts() || []);
      state.store.presetSchemes = upsertLocalScheme(state.store.presetSchemes, presetName, item);
      persistStore(state.store);
      draftName = '';
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`已保存预设条目方案「${item.name}」`, 'success');
      return;
    }
    const applyBtn = t.closest('[data-ls-apply]');
    if (applyBtn) {
      const sid = applyBtn.dataset.lsApply;
      const scheme = (state.store?.presetSchemes?.[presetName] || []).find(s => s.id === sid);
      if (!scheme) return;
      const res = typeof applyScheme === 'function'
        ? await applyScheme(scheme)
        : await applyPresetLocalSchemeLive(presetName, scheme, state.store);
      await onAfterApply?.(res);
      if (!res?.skipped) {
        const tail = typeof applyScheme === 'function' ? '（保存后生效）' : '（已备份可撤回）';
        shell.toast(`已应用「${scheme.name}」：变更 ${res?.changed || 0} 条${tail}`, 'success');
      }
      return;
    }
    const ovBtn = t.closest('[data-ls-overwrite]');
    if (ovBtn) {
      const sid = ovBtn.dataset.lsOverwrite;
      if (armedOverwriteId !== sid) {
        armedOverwriteId = sid;
        armedDeleteId = '';
        render();
        return;
      }
      const existing = (state.store?.presetSchemes?.[presetName] || []).find(s => s.id === sid);
      if (!existing) return;
      const updated = { ...createPresetSchemeEntry(existing.name, getPrompts() || []), id: existing.id };
      state.store.presetSchemes = upsertLocalScheme(state.store.presetSchemes, presetName, updated);
      persistStore(state.store);
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`已覆盖更新「${existing.name}」`, 'success');
      return;
    }
    const renBtn = t.closest('[data-ls-rename]');
    if (renBtn) {
      renamingId = renBtn.dataset.lsRename;
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      return;
    }
    if (t.closest('[data-ls-rename-cancel]')) {
      renamingId = '';
      render();
      return;
    }
    const renOkBtn = t.closest('[data-ls-rename-ok]');
    if (renOkBtn) {
      const sid = renOkBtn.dataset.lsRenameOk;
      const escSid = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(sid) : sid;
      const inp = overlay.querySelector(`[data-ls-rename-input="${escSid}"]`);
      const nextName = String(inp?.value || '').trim();
      if (!nextName) { shell.toast('名称不能为空', 'warning'); return; }
      state.store.presetSchemes = renameLocalScheme(state.store.presetSchemes, presetName, sid, nextName);
      persistStore(state.store);
      renamingId = '';
      render();
      onSchemesChange?.();
      shell.toast('已重命名方案', 'success');
      return;
    }
    const delBtn = t.closest('[data-ls-delete]');
    if (delBtn) {
      const sid = delBtn.dataset.lsDelete;
      if (armedDeleteId !== sid) {
        armedDeleteId = sid;
        armedOverwriteId = '';
        render();
        return;
      }
      state.store.presetSchemes = deleteLocalScheme(state.store.presetSchemes, presetName, sid);
      persistStore(state.store);
      armedDeleteId = '';
      render();
      onSchemesChange?.();
      shell.toast('已删除条目方案', 'success');
    }
  });
}

export function openSavePresetAsModal(shell, state, { defaultName = '', onSaved, signal } = {}) {
  removeExistingModals(shell);
  const host = getModalHost(shell);
  if (!host) return;

  const overlay = document.createElement('div');
  overlay.className = `${MODAL_CLASS} snap-bg-picker-overlay`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '另存为新预设');

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    detachEsc();
    overlay.remove();
  };
  const detachEsc = attachEscClose(signal, overlay, close);

  overlay.innerHTML = `
    <div class="snap-local-schemes-sheet is-compact snap-bg-picker-sheet">
      <div class="snap-bg-picker-head">
        <strong>另存为新预设</strong>
        <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">×</button>
      </div>
      <div class="snap-ls-save-as-body">
        <input type="text" class="snap-input" id="snap-ls-saveas-input" spellcheck="false" maxlength="100" placeholder="输入新预设名称…" value="${escapeHtml(defaultName)}" />
        <div class="snap-ls-save-as-foot">
          <button type="button" class="snap-btn compact" id="snap-ls-cancel-btn">取消</button>
          <button type="button" class="snap-btn compact primary" id="snap-ls-confirm-btn">保存新预设</button>
        </div>
      </div>
    </div>
  `;
  host.appendChild(overlay);

  overlay.addEventListener('click', async ev => {
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn') || t.closest('#snap-ls-cancel-btn')) {
      close();
      return;
    }
    if (t.closest('#snap-ls-confirm-btn')) {
      const inp = overlay.querySelector('#snap-ls-saveas-input');
      const name = String(inp?.value || '').trim();
      if (!name) { shell.toast('请输入新预设名称', 'warning'); return; }
      try {
        const savedName = await Host.saveActivePresetAsNew(name);
        close();
        await onSaved?.(savedName);
      } catch (err) {
        shell.toast(`另存失败：${err?.message || err}`, 'error');
      }
    }
  });
}
