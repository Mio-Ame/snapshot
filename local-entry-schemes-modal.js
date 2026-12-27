import { finishCleanup } from './cleanup.js';
import {
  bindPartialPickerSearch,
  partialPickerEntries,
  renderPartialPickerHtml,
  renderPartialPickerRows,
  renderSchemeVisualDetail,
} from './local-entry-scheme-picker.js';
// In-drawer Liquid Glass modal for Worldbook & Preset「条目方案」(IDB-only) and Preset「另存为」.
// All scheme data is persisted strictly in IndexedDB (st_chrono_db), never in extension_settings.

import { escapeHtml, formatTimeShort, formatUserError } from './core.js';
import { ICONS } from './drawer.js';
import {
  Host,
  applyGreetingLoreSchemeLive,
  applyPresetLocalSchemeLive,
  applyWorldbookComboLive,
  applyWorldbookLocalSchemeLive,
  captureCurrentWorldbookComboData,
  persistStore,
} from './api.js';
import { computeGreetingLorePatch } from './greeting-lore-scheme.js';
import {
  createPresetSchemeEntry,
  createWorldbookComboEntry,
  createWorldbookSchemeEntry,
  deleteLocalScheme,
  deleteWorldbookCombo,
  renameLocalScheme,
  renameWorldbookCombo,
  summarizePresetSchemeDetail,
  summarizeWorldbookComboDetail,
  summarizeWorldbookSchemeDetail,
  upsertLocalScheme,
  upsertWorldbookCombo,
} from './local-entry-schemes.js';

const MODAL_CLASS = 'snap-local-schemes-overlay';
const closeModalByElement = new WeakMap();

function getModalHost(shell) {
  return shell.shadow?.querySelector?.('.snap-drawer') || shell.elDrawerMain || shell.elOverlayRoot || shell.shadow;
}

function removeExistingModals(shell) {
  const host = getModalHost(shell);
  host?.querySelectorAll?.(`.${MODAL_CLASS}`).forEach(el => closeModalByElement.get(el)?.());
}

function renderNamePills(names = [], { max = 18 } = {}) {
  if (!names.length) return '<div class="snap-ls-detail-empty">无开启条目</div>';
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return `
    <div class="snap-ls-detail-pills">
      ${shown.map(it => {
        const text = typeof it === 'string' ? it : it.name;
        const isConst = typeof it === 'object' && it?.constant;
        return `<span class="snap-ls-detail-pill ${isConst ? 'is-const' : ''}" title="${escapeHtml(text)}">${isConst ? '● ' : ''}${escapeHtml(text)}</span>`;
      }).join('')}
      ${rest > 0 ? `<span class="snap-ls-detail-pill is-more">+${rest} 条</span>` : ''}
    </div>
  `;
}

function renderSaveFullFooterHtml(hasCallback) {
  if (!hasCallback) return '';
  return `
    <div class="snap-ls-footer">
      <button type="button" class="snap-btn compact soft" id="snap-ls-save-full-btn">存为整套方案</button>
    </div>
  `;
}

function attachEscClose(signal, overlay, closeFn) {
  const onKey = ev => {
    if (ev.key === 'Escape' && overlay.isConnected) {
      ev.stopPropagation();
      closeFn();
    }
  };
  document.addEventListener('keydown', onKey, { capture: true, signal });
  signal?.addEventListener('abort', closeFn, { once: true });
  return () => {
    signal?.removeEventListener('abort', closeFn);
    document.removeEventListener('keydown', onKey, { capture: true });
  };
}

function bindOverlayIsolation(overlay) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach(evtName => {
    overlay.addEventListener(evtName, ev => ev.stopPropagation());
  });
}

export function openWorldbookSchemesModal(shell, state, {
  bookName,
  initialMode = 'single',
  getEntries,
  ensureEntries,
  onAfterApply,
  onAfterComboApply,
  onSchemesChange,
  onSaveFullSnapshot,
  signal,
} = {}) {
  if (!bookName && initialMode !== 'combo') return;
  removeExistingModals(shell);
  const host = getModalHost(shell);
  if (!host) return;

  const overlay = document.createElement('div');
  overlay.className = `${MODAL_CLASS} snap-bg-picker-overlay`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '世界书条目方案');

  let mode = initialMode === 'combo' ? 'combo' : 'single'; // 'single' | 'combo'
  let armedDeleteId = '';
  let armedOverwriteId = '';
  let renamingId = '';
  let draftName = '';
  let expandedIds = new Set();
  let detailFilters = new Map();
  let createMode = 'full';
  let partialQuery = '';
  let pickerEntries = [];
  let partialSearch;
  let partialSelected = new Map();
  let editingPartialId = '';
  let editingSchemeMode = '';
  let busy = false;
  let closed = false;

  let unregisterOverlay = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    finishCleanup([() => partialSearch?.cancelAll(), () => unregisterOverlay(), () => detachEsc()], () => overlay.remove());
  };
  const detachEsc = attachEscClose(signal, overlay, close);
  unregisterOverlay = shell?.registerOverlay?.(close) || (() => {});
  closeModalByElement.set(overlay, close);
  bindOverlayIsolation(overlay);

  const isActivePrimary = !!(state.charWorldbooks?.primary && bookName === state.charWorldbooks.primary);
  const glIndex = (isActivePrimary && state.greetingLoreIndex?.hasAnyScheme) ? state.greetingLoreIndex : null;
  const glSchemes = glIndex ? glIndex.items.filter(it => it.hasLoreScheme) : [];
  const glCurSwipe = Number.isInteger(state.greetingLoreSwipeId) ? state.greetingLoreSwipeId : 0;

  const renderSingleMode = () => {
    const schemes = Array.isArray(state.store?.worldbookSchemes?.[bookName])
      ? state.store.worldbookSchemes[bookName]
      : [];
    const liveEntries = getEntries?.() || [];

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

    const livePickerEntries = liveEntries
      .filter(e => e && e.uid != null)
      .map(e => ({
        id: String(e.uid),
        name: String(e.name || e.comment || `#${e.uid}`).trim(),
        enabled: e.disable !== undefined ? !e.disable : e.enabled !== false,
      }));
    const editingScheme = editingPartialId ? schemes.find(s => s.id === editingPartialId) : null;
    const isEditingView = createMode === 'partial' || !!(editingScheme && editingSchemeMode === 'full');
    pickerEntries = partialPickerEntries(livePickerEntries, partialSelected, editingScheme?.entryNames);
    const mineHtml = `
      <div class="snap-ls-section">
        ${isEditingView ? '' : `<div class="snap-ls-section-title">当前书条目方案 · ${escapeHtml(bookName || '未选书')}</div>`}
        <div class="snap-ls-save-row">
          <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="输入方案名称…" value="${escapeHtml(draftName)}" />
          <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">${editingScheme ? (editingSchemeMode === 'full' ? '更新全量方案' : '更新局部方案') : (createMode === 'partial' ? '保存局部方案' : '保存当前开关')}</button>
        </div>
        <div class="snap-ls-mode-bar">
          <div class="snap-seg" role="group" aria-label="保存模式">
            <button type="button" data-ls-create-mode="full" class="${createMode === 'full' ? 'active' : ''}" aria-pressed="${createMode === 'full'}">全量开关</button>
            <button type="button" data-ls-create-mode="partial" class="${createMode === 'partial' ? 'active' : ''}" aria-pressed="${createMode === 'partial'}">自选局部条目</button>
          </div>
          ${isEditingView ? `${editingScheme ? '<button type="button" class="snap-btn compact" id="snap-ls-save-as-new-btn">另存为新</button>' : ''}<button type="button" class="snap-btn compact" id="snap-ls-cancel-edit">返回列表</button>` : ''}
        </div>
        ${isEditingView ? renderPartialPickerHtml({
          entries: pickerEntries,
          selectedMap: partialSelected,
          query: partialQuery,
          editingName: editingScheme?.name || '',
          mode: editingScheme && editingSchemeMode === 'full' ? 'full' : 'partial',
        }) : ''}
        ${!isEditingView && schemes.length ? `
          <div class="snap-ls-list">
            ${schemes.map(sc => {
              const sid = escapeHtml(sc.id);
              const detail = summarizeWorldbookSchemeDetail(sc, liveEntries);
              const isPartial = detail.mode === 'partial';
              const isRenaming = renamingId === sc.id;
              const isExpanded = expandedIds.has(sc.id);
              const delArmed = armedDeleteId === sc.id;
              const ovArmed = armedOverwriteId === sc.id;
              const metaText = isPartial
                ? `仅控 ${detail.totalCount} 条（开 ${detail.enabledCount} / 关 ${detail.disabledCount}）${detail.diffCount ? ` · 将变更 ${detail.diffCount}` : ' · 与当前一致'} · ${formatTimeShort(sc.updatedAt)}`
                : `已开 ${detail.enabledCount}/${detail.totalCount}${detail.constantCount ? ` · 常驻 ${detail.constantCount}` : ''}${detail.diffCount ? ` · 差异 ${detail.diffCount}` : ''} · ${formatTimeShort(sc.updatedAt)}`;
              return `
                <div class="snap-ls-item ${isExpanded ? 'is-expanded' : ''}" data-ls-id="${sid}">
                  ${isRenaming ? `
                    <div class="snap-ls-rename-row">
                      <input type="text" class="snap-input" data-ls-rename-input="${sid}" maxlength="60" spellcheck="false" value="${escapeHtml(sc.name)}" />
                      <button type="button" class="snap-btn compact primary" data-ls-rename-ok="${sid}">确定</button>
                      <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
                    </div>
                  ` : `
                    <div class="snap-ls-item-main">
                      <div class="snap-ls-item-name">
                        <span>${escapeHtml(sc.name)}</span>
                        <span class="snap-badge ${isPartial ? 'accent' : ''}">${isPartial ? '局部' : '全量'}</span>
                      </div>
                      <div class="snap-ls-item-meta">${escapeHtml(metaText)}</div>
                    </div>
                    <div class="snap-ls-item-actions">
                      <button type="button" class="snap-btn compact" data-ls-expand="${sid}" aria-expanded="${isExpanded}">${isExpanded ? '收起' : '查看'}</button>
                      <button type="button" class="snap-btn compact soft" data-ls-apply="${sid}">应用</button>
                      <button type="button" class="snap-btn compact" data-ls-edit-partial="${sid}">编辑</button>
                      ${isPartial ? '' : `<button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-ls-overwrite="${sid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>`}
                      <button type="button" class="snap-btn compact" data-ls-rename="${sid}">改名</button>
                      <button type="button" class="snap-btn compact ${delArmed ? 'danger armed' : ''}" data-ls-delete="${sid}">${delArmed ? '确认' : '删除'}</button>
                    </div>
                    ${isExpanded ? renderSchemeVisualDetail(sc.id, detail, detailFilters.get(sc.id)) : ''}
                  `}
                </div>
              `;
            }).join('')}
          </div>
        ` : (isEditingView ? '' : '<div class="snap-empty snap-ls-empty">暂无方案，输入名称后点击「保存当前开关」即可记录当前条目开关。</div>')}
      </div>
    `;
    return authorHtml + mineHtml;
  };

  const renderComboMode = () => {
    const combos = Array.isArray(state.store?.worldbookCombos) ? state.store.worldbookCombos : [];
    const curGlobal = Host.getGlobalWorldbooks?.() || [];
    const curCw = Host.getCharWorldbooks?.() || {};
    const curCount = new Set([curCw.primary, ...(curCw.additional || []), ...curGlobal].filter(Boolean)).size;

    return `
      <div class="snap-ls-section">
        <div class="snap-ls-section-title">多书组合（当前已开启 ${curCount} 本书）</div>
        <div class="snap-ls-save-row">
          <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="输入组合名称…" value="${escapeHtml(draftName)}" />
          <button type="button" class="snap-btn compact primary" id="snap-ls-save-combo-btn" ${busy ? 'disabled' : ''}>保存多书组合</button>
        </div>
        <div class="snap-note" style="padding:0 2px;">同时记录当前挂载的全局/角色多本世界书清单与各自的条目开关状态。</div>
        ${combos.length ? `
          <div class="snap-ls-list">
            ${combos.map(cb => {
              const cid = escapeHtml(cb.id);
              const detail = summarizeWorldbookComboDetail(cb);
              const isRenaming = renamingId === cb.id;
              const isExpanded = expandedIds.has(cb.id);
              const delArmed = armedDeleteId === cb.id;
              const ovArmed = armedOverwriteId === cb.id;
              return `
                <div class="snap-ls-item ${isExpanded ? 'is-expanded' : ''}" data-ls-combo-id="${cid}">
                  ${isRenaming ? `
                    <div class="snap-ls-rename-row">
                      <input type="text" class="snap-input" data-ls-rename-input="${cid}" maxlength="60" spellcheck="false" value="${escapeHtml(cb.name)}" />
                      <button type="button" class="snap-btn compact primary" data-ls-combo-rename-ok="${cid}">确定</button>
                      <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
                    </div>
                  ` : `
                    <div class="snap-ls-item-main">
                      <div class="snap-ls-item-name"><span>${escapeHtml(cb.name)}</span></div>
                      <div class="snap-ls-item-meta">${detail.bookCount} 本书 · 共开 ${detail.totalEnabled} 条 · ${escapeHtml(formatTimeShort(cb.updatedAt))}</div>
                    </div>
                    <div class="snap-ls-item-actions">
                      <button type="button" class="snap-btn compact" data-ls-expand="${cid}" aria-expanded="${isExpanded}">${isExpanded ? '收起' : '查看'}</button>
                      <button type="button" class="snap-btn compact soft" data-ls-combo-apply="${cid}">应用</button>
                      <button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-ls-combo-overwrite="${cid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>
                      <button type="button" class="snap-btn compact" data-ls-rename="${cid}">改名</button>
                      <button type="button" class="snap-btn compact ${delArmed ? 'danger armed' : ''}" data-ls-combo-delete="${cid}">${delArmed ? '确认' : '删除'}</button>
                    </div>
                    ${isExpanded ? `
                      <div class="snap-ls-detail">
                        <div class="snap-ls-detail-books">
                          ${detail.books.map(b => `
                            <div class="snap-ls-detail-book">
                              <div class="snap-ls-detail-book-head">
                                <span class="snap-ls-detail-role">${escapeHtml(b.roleLabel)}</span>
                                <strong>${escapeHtml(b.name)}</strong>
                                <span class="snap-ls-detail-count">${b.enabledCount}/${b.totalCount}${b.constantCount ? ` · 蓝${b.constantCount}` : ''}</span>
                              </div>
                              ${b.enabledNames.length ? renderNamePills(b.enabledNames, { max: 8 }) : ''}
                            </div>
                          `).join('')}
                        </div>
                      </div>
                    ` : ''}
                  `}
                </div>
              `;
            }).join('')}
          </div>
        ` : '<div class="snap-empty snap-ls-empty">暂无多书组合，点击「保存多书组合」即可一键记录当前挂载的所有世界书及条目开关。</div>'}
      </div>
    `;
  };

  const render = () => {
    const prevScroll = overlay.querySelector('.snap-ls-scroll')?.scrollTop || 0;
    const prevPartialScroll = overlay.querySelector('.snap-ls-partial-list')?.scrollTop || 0;
    const comboCount = Array.isArray(state.store?.worldbookCombos) ? state.store.worldbookCombos.length : 0;
    const singleCount = bookName && Array.isArray(state.store?.worldbookSchemes?.[bookName])
      ? state.store.worldbookSchemes[bookName].length
      : 0;
    const wbEditingView = mode === 'single' && (createMode === 'partial' || !!(editingPartialId && editingSchemeMode === 'full'));
    overlay.innerHTML = `
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet ${wbEditingView ? 'is-editing' : ''}">
        <div class="snap-bg-picker-head">
          <strong>${mode === 'combo' ? '多书组合' : `条目方案 · ${escapeHtml(bookName || '')}`}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">${ICONS.close}</button>
        </div>
        ${wbEditingView ? '' : `
          <div class="snap-seg snap-ls-seg" role="tablist" aria-label="世界书方案范围">
            <button type="button" role="tab" aria-selected="${mode === 'single'}" class="${mode === 'single' ? 'active' : ''}" data-ls-mode="single">当前书条目${singleCount ? ` ${singleCount}` : ''}</button>
            <button type="button" role="tab" aria-selected="${mode === 'combo'}" class="${mode === 'combo' ? 'active' : ''}" data-ls-mode="combo">多书组合${comboCount ? ` ${comboCount}` : ''}</button>
          </div>
        `}
        <div class="snap-ls-scroll">
          ${mode === 'combo' ? renderComboMode() : renderSingleMode()}
        </div>
        ${wbEditingView ? '' : renderSaveFullFooterHtml(typeof onSaveFullSnapshot === 'function')}
      </div>
    `;
    const nextScroll = overlay.querySelector('.snap-ls-scroll');
    if (nextScroll && prevScroll > 0) nextScroll.scrollTop = prevScroll;
    const nextPartialScroll = overlay.querySelector('.snap-ls-partial-list');
    if (nextPartialScroll) nextPartialScroll.scrollTop = prevPartialScroll;
  };

  render();
  host.appendChild(overlay);

  partialSearch = bindPartialPickerSearch(overlay, signal, query => {
    partialQuery = query;
    return renderPartialPickerRows(pickerEntries, partialSelected, query, {
      mode: editingPartialId && editingSchemeMode === 'full' ? 'full' : 'partial',
    });
  });
  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
  });
  overlay.addEventListener('change', ev => {
    const chk = ev.target?.closest?.('[data-ls-partial-check]');
    if (!chk) return;
    const eid = chk.dataset.lsPartialCheck;
    if (chk.checked) {
      const live = (getEntries?.() || []).find(e => String(e?.uid) === eid);
      const curOn = live ? (live.disable !== undefined ? !live.disable : live.enabled !== false) : true;
      partialSelected.set(eid, curOn);
    } else {
      partialSelected.delete(eid);
    }
    render();
  });

  overlay.addEventListener('click', async ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
      return;
    }
    if (t.closest('#snap-ls-save-full-btn')) {
      close();
      onSaveFullSnapshot?.();
      return;
    }
    const modeBtn = t.closest('[data-ls-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.lsMode === 'combo' ? 'combo' : 'single';
      createMode = 'full';
      editingPartialId = '';
      partialSelected.clear();
      partialQuery = '';
      armedDeleteId = '';
      armedOverwriteId = '';
      renamingId = '';
      draftName = '';
      render();
      return;
    }
    const expBtn = t.closest('[data-ls-expand]');
    if (expBtn) {
      const id = expBtn.dataset.lsExpand;
      if (expandedIds.has(id)) expandedIds.delete(id);
      else expandedIds.add(id);
      render();
      return;
    }
    const glBtn = t.closest('[data-ls-apply-gl]');
    if (glBtn && glIndex) {
      try {
        const targetSwipe = Number(glBtn.dataset.lsApplyGl) || 0;
        const entries = await ensureEntries(bookName, true);
        const patch = computeGreetingLorePatch(glIndex, targetSwipe, entries);
        if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return; }
        if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」配置完全一致`, 'info'); return; }
        const res = await applyGreetingLoreSchemeLive(bookName, patch, state.store);
        shell.toast(`已同步「${patch.target.label}」：切换 ${res.changed} 条世界书`, 'success');
        onApplied?.();
        render();
      } catch (err) {
        console.error('[Chrono]', err);
        shell.toast(`应用开场白配置失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
      return;
    }
    const createModeBtn = t.closest('[data-ls-create-mode]');
    if (createModeBtn) {
      const nextMode = createModeBtn.dataset.lsCreateMode === 'partial' ? 'partial' : 'full';
      if (nextMode !== createMode && editingPartialId) {
        editingPartialId = '';
        editingSchemeMode = '';
        draftName = '';
        partialSelected.clear();
        partialQuery = '';
      }
      createMode = nextMode;
      render();
      return;
    }
    if (t.closest('#snap-ls-cancel-edit')) {
      editingPartialId = '';
      editingSchemeMode = '';
      partialSelected.clear();
      partialQuery = '';
      draftName = '';
      createMode = 'full';
      render();
      return;
    }
    if (t.closest('#snap-ls-partial-clear')) {
      partialSelected.clear();
      render();
      return;
    }
    const targetBtn = t.closest('[data-ls-partial-target]');
    if (targetBtn) {
      const eid = targetBtn.dataset.lsPartialTarget;
      if (partialSelected.has(eid)) {
        partialSelected.set(eid, !partialSelected.get(eid));
        render();
      }
      return;
    }
    const detailFilterBtn = t.closest('[data-ls-detail-filter]');
    if (detailFilterBtn) {
      const [sid, flt] = detailFilterBtn.dataset.lsDetailFilter.split('::');
      if (sid && flt) {
        detailFilters.set(sid, flt);
        render();
      }
      return;
    }
    const editPartialBtn = t.closest('[data-ls-edit-partial]');
    if (editPartialBtn) {
      const sid = editPartialBtn.dataset.lsEditPartial;
      const sc = (state.store?.worldbookSchemes?.[bookName] || []).find(s => s.id === sid);
      if (!sc) return;
      const isFull = sc.mode !== 'partial';
      editingPartialId = sc.id;
      editingSchemeMode = isFull ? 'full' : 'partial';
      partialQuery = '';
      draftName = sc.name;
      createMode = isFull ? 'full' : 'partial';
      const nextMap = new Map();
      if (isFull) {
        for (const e of (getEntries() || [])) {
          if (e && e.uid != null) {
            const uid = String(e.uid);
            const curOn = e.disable !== undefined ? !e.disable : e.enabled !== false;
            nextMap.set(uid, curOn);
          }
        }
      }
      for (const [uid, val] of Object.entries(sc.entries || {})) {
        nextMap.set(uid, typeof val === 'boolean' ? val : !val?.disable);
      }
      partialSelected = nextMap;
      render();
      return;
    }
    if (t.closest('#snap-ls-save-btn') || t.closest('#snap-ls-save-as-new-btn')) {
      const saveAsNew = !!t.closest('#snap-ls-save-as-new-btn');
      const input = overlay.querySelector('#snap-ls-name-input');
      const name = String(input?.value || draftName || '').trim();
      if (!name) {
        shell.toast('请先输入方案名称', 'warning');
        return;
      }
      const entries = getEntries() || [];
      const editingScheme = (state.store?.worldbookSchemes?.[bookName] || []).find(scheme => scheme.id === editingPartialId);
      let item;
      if (createMode === 'partial') {
        if (!partialSelected.size) { shell.toast('请至少勾选 1 个要操纵的条目', 'warning'); return; }
        item = createWorldbookSchemeEntry(name, entries, {
          mode: 'partial',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => {
            const previous = editingScheme?.entries?.[id];
            return [id, previous ? { ...previous, disable: !enabled, name: editingScheme.entryNames?.[id] } : enabled];
          })),
        });
        if (editingPartialId && !saveAsNew) item.id = editingPartialId;
      } else if (editingPartialId && editingSchemeMode === 'full') {
        item = createWorldbookSchemeEntry(name, entries, {
          mode: 'full',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => {
            const previous = editingScheme?.entries?.[id];
            return [id, previous ? { ...previous, disable: !enabled, name: editingScheme.entryNames?.[id] } : enabled];
          })),
        });
        if (!saveAsNew) item.id = editingPartialId;
      } else {
        item = createWorldbookSchemeEntry(name, entries);
      }
      state.store.worldbookSchemes = upsertLocalScheme(state.store.worldbookSchemes, bookName, item);
      persistStore(state.store);
      draftName = '';
      editingPartialId = '';
      editingSchemeMode = '';
      partialSelected.clear();
      partialQuery = '';
      createMode = 'full';
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`${saveAsNew ? '已另存为' : '已保存'}${item.mode === 'partial' ? '局部' : ''}条目方案「${item.name}」`, 'success');
      return;
    }
    if (t.closest('#snap-ls-save-combo-btn') && !busy) {
      const input = overlay.querySelector('#snap-ls-name-input');
      const name = String(input?.value || draftName || '').trim();
      if (!name) { shell.toast('请先输入组合名称', 'warning'); return; }
      busy = true;
      render();
      try {
        const comboData = await captureCurrentWorldbookComboData();
        const item = createWorldbookComboEntry(name, comboData);
        state.store.worldbookCombos = upsertWorldbookCombo(state.store.worldbookCombos, item);
        persistStore(state.store);
        draftName = '';
        armedDeleteId = '';
        armedOverwriteId = '';
        onSchemesChange?.();
        shell.toast(`已保存多书组合「${item.name}」`, 'success');
      } catch (err) {
        console.error('[Chrono] 保存多书组合失败', err);
        shell.toast(`保存多书组合失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        busy = false;
        if (!closed) render();
      }
      return;
    }
    const comboApplyBtn = t.closest('[data-ls-combo-apply]');
    if (comboApplyBtn && !busy) {
      const cid = comboApplyBtn.dataset.lsComboApply;
      const combo = (state.store?.worldbookCombos || []).find(x => x.id === cid);
      if (!combo) return;
      busy = true;
      try {
        const res = await applyWorldbookComboLive(combo, state.store);
        await (onAfterComboApply ? onAfterComboApply(res) : onAfterApply?.());
        if (!res.ok) {
          shell.toast('多书组合未完整应用，请检查挂载与条目状态', 'warning');
          return;
        }
        const skipText = res.skippedBooks?.length ? `（跳过缺失 ${res.skippedBooks.length} 本）` : '';
        shell.toast(`已应用「${combo.name}」：变更 ${res.entriesChanged} 条${skipText}`, 'success');
      } catch (err) {
        console.error('[Chrono] 应用多书组合失败', err);
        shell.toast(`应用多书组合失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        busy = false;
      }
      return;
    }
    const comboOvBtn = t.closest('[data-ls-combo-overwrite]');
    if (comboOvBtn && !busy) {
      const cid = comboOvBtn.dataset.lsComboOverwrite;
      if (armedOverwriteId !== cid) {
        armedOverwriteId = cid;
        armedDeleteId = '';
        render();
        return;
      }
      const existing = (state.store?.worldbookCombos || []).find(x => x.id === cid);
      if (!existing) return;
      busy = true;
      try {
        const comboData = await captureCurrentWorldbookComboData();
        const updated = { ...createWorldbookComboEntry(existing.name, comboData), id: existing.id };
        state.store.worldbookCombos = upsertWorldbookCombo(state.store.worldbookCombos, updated);
        persistStore(state.store);
        armedOverwriteId = '';
        onSchemesChange?.();
        shell.toast(`已覆盖更新「${existing.name}」`, 'success');
      } catch (err) {
        console.error('[Chrono] 覆盖多书组合失败', err);
        shell.toast(`覆盖更新失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        busy = false;
        if (!closed) render();
      }
      return;
    }
    const comboRenOk = t.closest('[data-ls-combo-rename-ok]');
    if (comboRenOk) {
      const cid = comboRenOk.dataset.lsComboRenameOk;
      const escId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(cid) : cid;
      const inp = overlay.querySelector(`[data-ls-rename-input="${escId}"]`);
      const nextName = String(inp?.value || '').trim();
      if (!nextName) { shell.toast('名称不能为空', 'warning'); return; }
      state.store.worldbookCombos = renameWorldbookCombo(state.store.worldbookCombos, cid, nextName);
      persistStore(state.store);
      renamingId = '';
      render();
      onSchemesChange?.();
      shell.toast('已重命名多书组合', 'success');
      return;
    }
    const comboDelBtn = t.closest('[data-ls-combo-delete]');
    if (comboDelBtn) {
      const cid = comboDelBtn.dataset.lsComboDelete;
      if (armedDeleteId !== cid) {
        armedDeleteId = cid;
        armedOverwriteId = '';
        render();
        return;
      }
      state.store.worldbookCombos = deleteWorldbookCombo(state.store.worldbookCombos, cid);
      persistStore(state.store);
      armedDeleteId = '';
      expandedIds.delete(cid);
      render();
      onSchemesChange?.();
      shell.toast('已删除多书组合', 'success');
      return;
    }
    const applyBtn = t.closest('[data-ls-apply]');
    if (applyBtn && !busy) {
      const sid = applyBtn.dataset.lsApply;
      const scheme = (state.store?.worldbookSchemes?.[bookName] || []).find(s => s.id === sid);
      if (!scheme) return;
      busy = true;
      try {
        const res = await applyWorldbookLocalSchemeLive(bookName, scheme, state.store);
        await onAfterApply?.();
        shell.toast(`已应用「${scheme.name}」：变更 ${res.changed} 条${res.changed ? '（已备份可撤回）' : ''}`, 'success');
      } catch (err) {
        shell.toast(`应用条目方案失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        busy = false;
        if (!closed) render();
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
      expandedIds.delete(sid);
      render();
      onSchemesChange?.();
      shell.toast('已删除条目方案', 'success');
    }
  });
}

export function openPresetSchemesModal(shell, state, {
  presetName,
  getPrompts,
  getPresetNorm,
  applyScheme,
  appliesToDraft = typeof applyScheme === 'function',
  onAfterApply,
  onSchemesChange,
  onSaveFullSnapshot,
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
  let expandedIds = new Set();
  let detailFilters = new Map();
  let createMode = 'full';
  let partialQuery = '';
  let pickerEntries = [];
  let partialSearch;
  let partialSelected = new Map();
  let editingPartialId = '';
  let editingSchemeMode = '';
  let groupFoldMap = new Map();
  let groupSelectedMap = new Map();
  let currentPresetNorm = null;
  let closed = false;

  const resolvePresetNorm = () => {
    const provided = typeof getPresetNorm === 'function' ? getPresetNorm() : null;
    if (provided && Array.isArray(provided.groups)) return provided;
    if (presetName === state.loadedPresetName && state.livePresetNorm?.prompts?.length) return state.livePresetNorm;
    return Host.getPresetByNameNormalized?.(presetName, { disk: true }) || null;
  };
  const captureLiveGroupStates = norm => {
    const out = {};
    for (const g of Array.isArray(norm?.groups) ? norm.groups : []) {
      if (g?.id) out[String(g.id)] = g.enabled !== false;
    }
    return out;
  };

  let unregisterOverlay = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    finishCleanup([() => partialSearch?.cancelAll(), () => unregisterOverlay(), () => detachEsc()], () => overlay.remove());
  };
  const detachEsc = attachEscClose(signal, overlay, close);
  unregisterOverlay = shell?.registerOverlay?.(close) || (() => {});
  closeModalByElement.set(overlay, close);
  bindOverlayIsolation(overlay);

  const render = () => {
    const prevScroll = overlay.querySelector('.snap-ls-scroll')?.scrollTop || 0;
    const prevPartialScroll = overlay.querySelector('.snap-ls-partial-list')?.scrollTop || 0;
    const schemes = Array.isArray(state.store?.presetSchemes?.[presetName])
      ? state.store.presetSchemes[presetName]
      : [];
    const livePrompts = getPrompts?.() || [];
    const livePickerEntries = livePrompts
      .filter(p => p && (p.identifier ?? p.id) != null && (p.identifier ?? p.id) !== '')
      .map(p => ({
        id: String(p.identifier ?? p.id),
        name: String(p.name || p.identifier || p.id).trim(),
        enabled: !!p.enabled,
        }));
    const editingScheme = schemes.find(s => s.id === editingPartialId);
    const isEditingView = createMode === 'partial' || !!(editingScheme && editingSchemeMode === 'full');
    currentPresetNorm = resolvePresetNorm();
    pickerEntries = partialPickerEntries(livePickerEntries, partialSelected, editingScheme?.promptNames);

    overlay.innerHTML = `
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet ${isEditingView ? 'is-editing' : ''}">
        <div class="snap-bg-picker-head">
          <strong>条目方案 · ${escapeHtml(presetName)}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div class="snap-ls-scroll">
          <div class="snap-ls-section">
            ${isEditingView ? '' : '<div class="snap-ls-section-title">我的条目方案</div>'}
            <div class="snap-ls-save-row">
              <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="输入方案名称…" value="${escapeHtml(draftName)}" />
              <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">${editingScheme ? (editingSchemeMode === 'full' ? '更新全量方案' : '更新局部方案') : (createMode === 'partial' ? '保存局部方案' : '保存当前开关')}</button>
            </div>
            <div class="snap-ls-mode-bar">
              <div class="snap-seg" role="group" aria-label="保存模式">
                <button type="button" data-ls-create-mode="full" class="${createMode === 'full' ? 'active' : ''}" aria-pressed="${createMode === 'full'}">全量开关</button>
                <button type="button" data-ls-create-mode="partial" class="${createMode === 'partial' ? 'active' : ''}" aria-pressed="${createMode === 'partial'}">自选局部条目</button>
              </div>
              ${isEditingView ? `${editingScheme ? '<button type="button" class="snap-btn compact" id="snap-ls-save-as-new-btn">另存为新</button>' : ''}<button type="button" class="snap-btn compact" id="snap-ls-cancel-edit">返回列表</button>` : ''}
            </div>
            ${isEditingView ? renderPartialPickerHtml({
              entries: pickerEntries,
              selectedMap: partialSelected,
              query: partialQuery,
              editingName: editingScheme?.name || '',
              mode: editingScheme && editingSchemeMode === 'full' ? 'full' : 'partial',
              presetNorm: currentPresetNorm,
              groupFoldMap,
              groupSelectedMap,
            }) : ''}
            ${!isEditingView && schemes.length ? `
              <div class="snap-ls-list">
                ${schemes.map(sc => {
                  const sid = escapeHtml(sc.id);
                  const detail = summarizePresetSchemeDetail(sc, livePrompts, currentPresetNorm);
                  const groupText = detail.groupCount ? ` · ${detail.groupCount} 组` : '';
                  const diffCount = detail.diffCount + detail.groupDiffCount;
                  const isPartial = detail.mode === 'partial';
                  const isRenaming = renamingId === sc.id;
                  const isExpanded = expandedIds.has(sc.id);
                  const delArmed = armedDeleteId === sc.id;
                  const ovArmed = armedOverwriteId === sc.id;
                  const metaText = isPartial
                    ? `仅控 ${detail.totalCount} 条（开 ${detail.enabledCount} / 关 ${detail.disabledCount}）${groupText}${diffCount ? ` · 将变更 ${diffCount}` : ' · 与当前一致'} · ${formatTimeShort(sc.updatedAt)}`
                    : `已开 ${detail.enabledCount}/${detail.totalCount}${groupText}${diffCount ? ` · 差异 ${diffCount}` : ''} · ${formatTimeShort(sc.updatedAt)}`;
                  return `
                    <div class="snap-ls-item ${isExpanded ? 'is-expanded' : ''}" data-ls-id="${sid}">
                      ${isRenaming ? `
                        <div class="snap-ls-rename-row">
                          <input type="text" class="snap-input" data-ls-rename-input="${sid}" maxlength="60" spellcheck="false" value="${escapeHtml(sc.name)}" />
                          <button type="button" class="snap-btn compact primary" data-ls-rename-ok="${sid}">确定</button>
                          <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
                        </div>
                      ` : `
                        <div class="snap-ls-item-main">
                          <div class="snap-ls-item-name">
                            <span>${escapeHtml(sc.name)}</span>
                            <span class="snap-badge ${isPartial ? 'accent' : ''}">${isPartial ? '局部' : '全量'}</span>
                          </div>
                          <div class="snap-ls-item-meta">${escapeHtml(metaText)}</div>
                        </div>
                        <div class="snap-ls-item-actions">
                          <button type="button" class="snap-btn compact" data-ls-expand="${sid}" aria-expanded="${isExpanded}">${isExpanded ? '收起' : '查看'}</button>
                          <button type="button" class="snap-btn compact soft" data-ls-apply="${sid}">应用</button>
                          <button type="button" class="snap-btn compact" data-ls-edit-partial="${sid}">编辑</button>
                          ${isPartial ? '' : `<button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-ls-overwrite="${sid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>`}
                          <button type="button" class="snap-btn compact" data-ls-rename="${sid}">改名</button>
                          <button type="button" class="snap-btn compact ${delArmed ? 'danger armed' : ''}" data-ls-delete="${sid}">${delArmed ? '确认' : '删除'}</button>
                        </div>
                        ${isExpanded ? renderSchemeVisualDetail(sc.id, detail, detailFilters.get(sc.id), currentPresetNorm) : ''}
                      `}
                    </div>
                  `;
                }).join('')}
              </div>
            ` : (isEditingView ? '' : '<div class="snap-empty snap-ls-empty">暂无方案，输入名称后点击「保存当前开关」即可记录当前预设开关。</div>')}
          </div>
        </div>
        ${isEditingView ? '' : renderSaveFullFooterHtml(typeof onSaveFullSnapshot === 'function')}
      </div>
    `;
    const nextScroll = overlay.querySelector('.snap-ls-scroll');
    if (nextScroll && prevScroll > 0) nextScroll.scrollTop = prevScroll;
    const nextPartialScroll = overlay.querySelector('.snap-ls-partial-list');
    if (nextPartialScroll) nextPartialScroll.scrollTop = prevPartialScroll;
  };

  render();
  host.appendChild(overlay);

  partialSearch = bindPartialPickerSearch(overlay, signal, query => {
    partialQuery = query;
    return renderPartialPickerRows(pickerEntries, partialSelected, query, {
      mode: editingPartialId && editingSchemeMode === 'full' ? 'full' : 'partial',
      presetNorm: currentPresetNorm,
      groupFoldMap,
      groupSelectedMap,
    });
  });
  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
  });
  overlay.addEventListener('change', ev => {
    const chk = ev.target?.closest?.('[data-ls-partial-check]');
    if (!chk) return;
    const pid = chk.dataset.lsPartialCheck;
    if (chk.checked) {
      const live = (getPrompts?.() || []).find(p => String(p?.identifier ?? p?.id) === pid);
      partialSelected.set(pid, live ? !!live.enabled : true);
    } else {
      partialSelected.delete(pid);
    }
    render();
  });

  overlay.addEventListener('click', async ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
      return;
    }
    if (t.closest('#snap-ls-save-full-btn')) {
      close();
      onSaveFullSnapshot?.();
      return;
    }
    const expBtn = t.closest('[data-ls-expand]');
    if (expBtn) {
      const id = expBtn.dataset.lsExpand;
      if (expandedIds.has(id)) expandedIds.delete(id);
      else expandedIds.add(id);
      render();
      return;
    }
    const createModeBtn = t.closest('[data-ls-create-mode]');
    if (createModeBtn) {
      const nextMode = createModeBtn.dataset.lsCreateMode === 'partial' ? 'partial' : 'full';
      if (nextMode !== createMode && editingPartialId) {
        editingPartialId = '';
        editingSchemeMode = '';
        draftName = '';
        partialSelected.clear();
        groupSelectedMap.clear();
        partialQuery = '';
      }
      createMode = nextMode;
      render();
      return;
    }
    if (t.closest('#snap-ls-cancel-edit')) {
      editingPartialId = '';
      editingSchemeMode = '';
      partialSelected.clear();
      groupSelectedMap.clear();
      partialQuery = '';
      draftName = '';
      createMode = 'full';
      render();
      return;
    }
    if (t.closest('#snap-ls-partial-clear')) {
      partialSelected.clear();
      groupSelectedMap.clear();
      render();
      return;
    }
    const grpFoldBtn = t.closest('[data-ls-group-fold]');
    if (grpFoldBtn) {
      const gid = grpFoldBtn.dataset.lsGroupFold;
      const wasFolded = groupFoldMap.get(gid) !== false;
      groupFoldMap.set(gid, !wasFolded);
      render();
      return;
    }
    const grpPickBtn = t.closest('[data-ls-group-pick]');
    if (grpPickBtn && currentPresetNorm?.promptGroupMap) {
      const gid = grpPickBtn.dataset.lsGroupPick;
      const members = pickerEntries.filter(e => currentPresetNorm.promptGroupMap[e.id] === gid);
      const allPicked = members.length > 0 && members.every(m => partialSelected.has(m.id));
      for (const m of members) {
        if (allPicked) partialSelected.delete(m.id);
        else if (!partialSelected.has(m.id)) partialSelected.set(m.id, !!m.enabled);
      }
      render();
      return;
    }
    const grpTargetBtn = t.closest('[data-ls-group-target]');
    if (grpTargetBtn) {
      const gid = grpTargetBtn.dataset.lsGroupTarget;
      const liveOn = currentPresetNorm?.groupsById?.[gid]?.enabled !== false;
      const curOn = groupSelectedMap.has(gid) ? !!groupSelectedMap.get(gid) : liveOn;
      groupSelectedMap.set(gid, !curOn);
      render();
      return;
    }
    const targetBtn = t.closest('[data-ls-partial-target]');
    if (targetBtn) {
      const pid = targetBtn.dataset.lsPartialTarget;
      if (partialSelected.has(pid)) {
        partialSelected.set(pid, !partialSelected.get(pid));
        render();
      }
      return;
    }
    const detailFilterBtn = t.closest('[data-ls-detail-filter]');
    if (detailFilterBtn) {
      const [sid, flt] = detailFilterBtn.dataset.lsDetailFilter.split('::');
      if (sid && flt) {
        detailFilters.set(sid, flt);
        render();
      }
      return;
    }
    const editPartialBtn = t.closest('[data-ls-edit-partial]');
    if (editPartialBtn) {
      const sid = editPartialBtn.dataset.lsEditPartial;
      const sc = (state.store?.presetSchemes?.[presetName] || []).find(s => s.id === sid);
      if (!sc) return;
      const isFull = sc.mode !== 'partial';
      editingPartialId = sc.id;
      editingSchemeMode = isFull ? 'full' : 'partial';
      partialQuery = '';
      draftName = sc.name;
      createMode = isFull ? 'full' : 'partial';
      const nextMap = new Map();
      if (isFull) {
        for (const p of (getPrompts?.() || [])) {
          const rawId = p?.identifier ?? p?.id;
          if (rawId != null && rawId !== '') nextMap.set(String(rawId), !!p.enabled);
        }
      }
      for (const [pid, en] of Object.entries(sc.prompts || {})) {
        nextMap.set(pid, !!en);
      }
      partialSelected = nextMap;
      const nextGroups = new Map();
      if (isFull) {
        for (const [gid, en] of Object.entries(captureLiveGroupStates(resolvePresetNorm()))) {
          nextGroups.set(gid, en);
        }
      }
      if (sc.groups && typeof sc.groups === 'object') {
        for (const [gid, en] of Object.entries(sc.groups)) {
          nextGroups.set(gid, !!en);
        }
      }
      groupSelectedMap = nextGroups;
      render();
      return;
    }
    if (t.closest('#snap-ls-save-btn') || t.closest('#snap-ls-save-as-new-btn')) {
      const saveAsNew = !!t.closest('#snap-ls-save-as-new-btn');
      const input = overlay.querySelector('#snap-ls-name-input');
      const name = String(input?.value || draftName || '').trim();
      if (!name) { shell.toast('请先输入方案名称', 'warning'); return; }
      const editingScheme = (state.store?.presetSchemes?.[presetName] || []).find(scheme => scheme.id === editingPartialId);
      const liveGroups = captureLiveGroupStates(resolvePresetNorm());
      let item;
      if (createMode === 'partial') {
        if (!partialSelected.size && !groupSelectedMap.size) {
          shell.toast('请至少勾选 1 个要操纵的条目或切换 1 个分组', 'warning');
          return;
        }
        item = createPresetSchemeEntry(name, getPrompts() || [], {
          mode: 'partial',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => [
            id, { enabled, name: editingScheme?.promptNames?.[id] },
          ])),
          groups: groupSelectedMap.size ? Object.fromEntries(groupSelectedMap) : null,
        });
        if (editingPartialId && !saveAsNew) item.id = editingPartialId;
      } else if (editingPartialId && editingSchemeMode === 'full') {
        item = createPresetSchemeEntry(name, getPrompts() || [], {
          mode: 'full',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => [
            id, { enabled, name: editingScheme?.promptNames?.[id] },
          ])),
          groups: groupSelectedMap.size ? Object.fromEntries(groupSelectedMap) : (Object.keys(liveGroups).length ? liveGroups : null),
        });
        if (!saveAsNew) item.id = editingPartialId;
      } else {
        item = createPresetSchemeEntry(name, getPrompts() || [], {
          groups: Object.keys(liveGroups).length ? liveGroups : null,
        });
      }
      state.store.presetSchemes = upsertLocalScheme(state.store.presetSchemes, presetName, item);
      persistStore(state.store);
      draftName = '';
      editingPartialId = '';
      editingSchemeMode = '';
      partialSelected.clear();
      groupSelectedMap.clear();
      partialQuery = '';
      createMode = 'full';
      armedDeleteId = '';
      armedOverwriteId = '';
      render();
      onSchemesChange?.();
      shell.toast(`${saveAsNew ? '已另存为' : '已保存'}${item.mode === 'partial' ? '局部' : ''}预设条目方案「${item.name}」`, 'success');
      return;
    }
    const applyBtn = t.closest('[data-ls-apply]');
    if (applyBtn) {
      const sid = applyBtn.dataset.lsApply;
      const scheme = (state.store?.presetSchemes?.[presetName] || []).find(s => s.id === sid);
      if (!scheme) return;
      try {
        const res = typeof applyScheme === 'function'
          ? await applyScheme(scheme)
          : await applyPresetLocalSchemeLive(presetName, scheme, state.store);
        await onAfterApply?.(res);
        render();
        if (!res?.skipped) {
          const tail = appliesToDraft ? '（保存后生效）' : '（已备份可撤回）';
          shell.toast(`已应用「${scheme.name}」：变更 ${res?.changed || 0} 条${tail}`, 'success');
        }
      } catch (err) {
        console.error('[Chrono] 应用预设条目方案失败', err);
        shell.toast(`应用预设条目方案失败：${formatUserError(err, '请稍后重试')}`, 'error');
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
      const liveGroups = captureLiveGroupStates(resolvePresetNorm());
      const updated = {
        ...createPresetSchemeEntry(existing.name, getPrompts() || [], {
          groups: Object.keys(liveGroups).length ? liveGroups : null,
        }),
        id: existing.id,
      };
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
      expandedIds.delete(sid);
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
  let unregisterOverlay = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    finishCleanup([() => unregisterOverlay(), () => detachEsc()], () => overlay.remove());
  };
  const detachEsc = attachEscClose(signal, overlay, close);
  unregisterOverlay = shell?.registerOverlay?.(close) || (() => {});

  closeModalByElement.set(overlay, close);
  overlay.innerHTML = `
    <div class="snap-local-schemes-sheet is-compact snap-bg-picker-sheet">
      <div class="snap-bg-picker-head">
        <strong>另存为新预设</strong>
        <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">${ICONS.close}</button>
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
        console.error('[Chrono]', err);
        shell.toast(`另存失败：${formatUserError(err, '请稍后重试')}`, 'error');
      }
    }
  });
}
