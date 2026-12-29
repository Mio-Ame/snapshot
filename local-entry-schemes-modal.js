import { bindImeSearchRoot } from './ime-search.js';
import { generateAutoSchemeName, generatePresetCopyName } from './local-entry-schemes.js';
import { renderComboBookRows, renderComboAddList } from './local-entry-scheme-picker.js';
import { syncLiquidSegThumbs } from './liquid-segments.js';
import { finishCleanup } from './cleanup.js';
import { collectSchemeGroups, deleteLocalSchemesBatch, deleteWorldbookCombosBatch, filterSchemesByGroup, filterSchemesByType, handleSchemeFilterBatchClick, positionSchemeMoreMenu, renderSchemeFilterBarHtml, renderSchemeListItemHtml, setLocalSchemesGroup, setWorldbookCombosGroup } from './local-entry-schemes-ui.js';
import {
  bindPartialPickerSearch,
  partialPickerEntries,
  renderPartialPickerHtml,
  renderPartialPickerRows,
} from './local-entry-scheme-picker.js';
// In-drawer Liquid Glass modal for Worldbook & Preset「条目方案」(IDB-only) and Preset「另存为」.
// All scheme data is persisted strictly in IndexedDB (st_chrono_db), never in extension_settings.

import { escapeHtml, formatActionError, formatTimeShort, formatUserError } from './core.js';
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

function schemeActions(id, { partial = false, combo = false, delArmed = false, ovArmed = false } = {}) {
  const sid = escapeHtml(id);
  const prefix = combo ? 'data-ls-combo-' : 'data-ls-';
  const overwrite = combo ? '用当前状态覆盖' : '用当前开关覆盖';
  return `<div class="snap-ls-item-actions">
    <button type="button" class="snap-btn compact" ${combo ? 'data-ls-combo-edit' : 'data-ls-edit-partial'}="${sid}">调整</button>
    <button type="button" class="snap-btn compact primary" ${prefix}apply="${sid}">应用</button>
    <details class="snap-more" ${delArmed || ovArmed ? 'open' : ''}>
      <summary aria-label="方案更多操作">${ICONS.more}</summary>
      <div class="snap-more-menu">
        ${partial ? '' : `<button type="button" ${prefix}overwrite="${sid}" class="${ovArmed ? 'warn armed' : ''}">${ovArmed ? '确认' : ''}${overwrite}</button>`}
        <button type="button" data-ls-rename="${sid}">重命名</button>
        <button type="button" ${prefix}delete="${sid}" class="danger ${delArmed ? 'armed' : ''}">${delArmed ? '确认删除方案' : '删除方案'}</button>
      </div>
    </details>
  </div>`;
}

function attachEscClose(signal, overlay, closeFn) {
  const onKey = ev => {
    if (ev.key === 'Escape' && overlay.isConnected) {
      ev.stopPropagation();
      const menu = overlay.querySelector('details[open]');
      if (menu) { menu.open = false; return; }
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
  overlay.addEventListener('toggle', ev => {
    if (!ev.target.matches?.('details.snap-more[open]')) return;
    overlay.querySelectorAll('details.snap-more[open]').forEach(menu => { if (menu !== ev.target) menu.open = false; });
    positionSchemeMoreMenu(ev.target, overlay);

  }, true);
  overlay.addEventListener('click', ev => {
    overlay.querySelectorAll('details.snap-more[open]').forEach(menu => { if (!menu.contains(ev.target)) menu.open = false; });
  });
  ['pointerdown', 'mousedown', 'touchstart'].forEach(evtName => {
    overlay.addEventListener(evtName, ev => ev.stopPropagation());
  });
}

function bindSchemeClick(overlay, shell, handler) {
  let pending = false;
  overlay.addEventListener('click', async ev => {
    if (pending) { if(ev.target.closest?.('#snap-ls-close-btn')) { await handler(ev); return; } ev.preventDefault(); ev.stopPropagation(); return; }
    pending = true;
    try { await handler(ev); }
    catch (err) { shell.toast(formatActionError('执行条目方案操作', err), 'error'); }
    finally { pending = false; }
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

  let editingCombo = null;
  let comboNew = false, comboQuery = '', comboAddQuery = '', comboAddOpen = false;
  const comboFolds = new Map(), comboLimits = new Map();
  let mode = initialMode === 'combo' ? 'combo' : 'single'; // 'single' | 'combo'
  let armedDeleteId = '';
  let armedOverwriteId = '';
  let renamingId = '';
  let draftName = '';
  let createMode = 'full';
  let partialQuery = '';
  let pickerEntries = [];
  let partialSearch;
  let comboSearchController;
  let partialSelected = new Map();
  let editingPartialId = '';
  let editingSchemeMode = '';
  const uiState = { typeFilter: 'all', groupFilter: '', batchMode: false, selectedIds: new Set(), batchDelArmed: false, assigningGroup: false, assignGroupDraft: '' };
  let busy = false;
  let closed = false;

  let unregisterOverlay = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    finishCleanup([() => partialSearch?.cancelAll(), () => comboSearchController?.cancelAll(), () => unregisterOverlay(), () => detachEsc()], () => overlay.remove());
  };
  const detachEsc = attachEscClose(signal, overlay, close);
  unregisterOverlay = shell?.registerOverlay?.(close) || (() => {});
  closeModalByElement.set(overlay, close);
  bindOverlayIsolation(overlay);

  const isActivePrimary = !!(state.charWorldbooks?.primary && bookName === state.charWorldbooks.primary);
  const glIndex = (isActivePrimary && state.greetingLoreIndex?.hasAnyScheme) ? state.greetingLoreIndex : null;
  const glSchemes = glIndex ? glIndex.items.filter(it => it.hasLoreScheme) : [];
  const glCurSwipe = Number.isInteger(state.greetingLoreSwipeId) ? state.greetingLoreSwipeId : 0;

  const autoName = () => {
    const cw = Host.getCharWorldbooks?.() || {};
    const books = editingCombo ? Object.keys(editingCombo.books) : [...new Set([...(Host.getGlobalWorldbooks?.() || []),cw.primary,...(cw.additional || [])].filter(Boolean))];
    return generateAutoSchemeName((mode === 'combo' ? state.store.worldbookCombos || [] : state.store.worldbookSchemes?.[bookName] || []).map(s=>s.name), {kind:mode==='combo'?'combo':'',mode:createMode,count:mode==='combo'?books.length:partialSelected.size,selectedNames:mode==='combo'?books:pickerEntries.filter(e=>partialSelected.has(e.id)).map(e=>e.name)});
  };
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

        <div class="snap-ls-save-row">
          <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="方案名（选填，留空自动命名）" value="${escapeHtml(draftName)}" />
          <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">${editingScheme ? '保存更新' : (createMode === 'partial' ? '保存局部方案' : '保存当前开关')}</button>
        </div>
        <div class="snap-ls-mode-bar">
          ${!isEditingView ? `<div class="snap-seg" data-seg-id="ls-create-mode" role="group" aria-label="保存模式">
            <button type="button" data-ls-create-mode="full" class="${createMode === 'full' ? 'active' : ''}" aria-pressed="${createMode === 'full'}">全量开关</button>
            <button type="button" data-ls-create-mode="partial" class="${createMode === 'partial' ? 'active' : ''}" aria-pressed="${createMode === 'partial'}">仅选部分条目</button>
          </div>` : ''}
          ${isEditingView ? `${editingScheme ? '<button type="button" class="snap-btn compact" id="snap-ls-save-as-new-btn">另存为新</button>' : ''}` : ''}
        </div>
        ${isEditingView ? renderPartialPickerHtml({
          entries: pickerEntries,
          selectedMap: partialSelected,
          query: partialQuery,
          editingName: editingScheme?.name || '',
          mode: createMode === 'full' ? 'full' : 'partial',
        }) : ''}
        ${!isEditingView ? (() => {
          const groups = collectSchemeGroups(schemes);
          const fullCount = schemes.filter(s => s?.mode !== 'partial').length;
          const partialCount = schemes.length - fullCount;
          const visible = filterSchemesByGroup(filterSchemesByType(schemes, uiState.typeFilter), uiState.groupFilter);
          const bar = schemes.length ? renderSchemeFilterBarHtml({ typeFilter: uiState.typeFilter, allCount: schemes.length, fullCount, partialCount, showTypeFilter: true, groups, groupFilter: uiState.groupFilter, batchMode: uiState.batchMode, selectedCount: uiState.selectedIds.size, totalVisible: visible.length, batchDelArmed: uiState.batchDelArmed, assigningGroup: uiState.assigningGroup, assignGroupDraft: uiState.assignGroupDraft }) : '';
          return bar + (visible.length ? `<div class="snap-ls-list">${visible.map(sc => {
            const detail = summarizeWorldbookSchemeDetail(sc, liveEntries);
            const isPartial = detail.mode === 'partial';
            const summary = isPartial
              ? `仅控 ${detail.totalCount} 条（开 ${detail.enabledCount} / 关 ${detail.disabledCount}）${detail.diffCount ? ` · 将变更 ${detail.diffCount}` : ' · 与当前一致'}`
              : `已开 ${detail.enabledCount}/${detail.totalCount}${detail.constantCount ? ` · 常驻 ${detail.constantCount}` : ''}${detail.diffCount ? ` · 差异 ${detail.diffCount}` : ''}`;
            return renderSchemeListItemHtml(sc, { isPartial, summaryText: summary, isRenaming: renamingId === sc.id, batchMode: uiState.batchMode, isSelected: uiState.selectedIds.has(sc.id), actionsHtml: schemeActions(sc.id, { partial: isPartial, delArmed: armedDeleteId === sc.id, ovArmed: armedOverwriteId === sc.id }) });
          }).join('')}</div>` : `<div class="snap-empty snap-ls-empty">${schemes.length ? '当前筛选条件下暂无方案' : '暂无方案'}</div>`);
        })() : ''}
      </div>
    `;
    return authorHtml + mineHtml;
  };

  const renderComboMode = () => {
    const combos = Array.isArray(state.store?.worldbookCombos) ? state.store.worldbookCombos : [];
    const cw=Host.getCharWorldbooks?.() || {};
    const canCapture=(Host.getGlobalWorldbooks?.() || []).length || cw.primary || (cw.additional || []).length;
    if (editingCombo) return `<div class="snap-ls-combo-editor">
      <div class="snap-ls-save-row"><input class="snap-input" id="snap-ls-name-input" maxlength="60" placeholder="组合名（选填，留空自动命名）" value="${escapeHtml(draftName)}" /><button type="button" class="snap-btn compact primary" id="snap-ls-combo-save-edit" ${Object.keys(editingCombo.books).length ? '' : 'disabled'}>${comboNew ? '保存组合' : '保存更新'}</button></div>
      <div class="snap-ls-mode-bar"><button type="button" class="snap-btn compact" id="snap-ls-combo-copy-edit" ${Object.keys(editingCombo.books).length ? '' : 'disabled'}>另存为新</button><button type="button" class="snap-btn compact" id="snap-ls-combo-add-toggle">+ 添加世界书</button></div>
      ${comboAddOpen ? `<div class="snap-ls-combo-add-picker"><input class="snap-input" id="snap-ls-combo-add-search" placeholder="搜索世界书…" value="${escapeHtml(comboAddQuery)}" /><div class="snap-ls-combo-add-list">${renderComboAddList(Host.listWorldbooks(),editingCombo,comboAddQuery)}</div></div>` : ''}
      <div class="snap-ls-mode-bar"><input class="snap-input" id="snap-ls-combo-search" placeholder="搜索书名或条目…" value="${escapeHtml(comboQuery)}" /><button type="button" class="snap-btn compact" data-ls-combo-fold-all="true">全部折叠</button><button type="button" class="snap-btn compact" data-ls-combo-fold-all="false">全部展开</button></div>
      <div class="snap-ls-combo-books">${renderComboBookRows(editingCombo,{query:comboQuery,folds:comboFolds,limits:comboLimits})}</div>
    </div>`;

    return `
      <div class="snap-ls-section">

        <div class="snap-ls-save-row">
          <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="组合名（选填，留空自动命名）" value="${escapeHtml(draftName)}" />
          <button type="button" class="snap-btn compact primary" id="snap-ls-save-combo-btn" ${busy || !canCapture ? 'disabled' : ''}>保存当前组合</button><button type="button" class="snap-btn compact" id="snap-ls-combo-new">+ 自选新建</button>
        </div>

        ${(() => {
          const groups = collectSchemeGroups(combos);
          const visible = filterSchemesByGroup(combos, uiState.groupFilter);
          const bar = combos.length ? renderSchemeFilterBarHtml({ allCount: combos.length, showTypeFilter: false, groups, groupFilter: uiState.groupFilter, batchMode: uiState.batchMode, selectedCount: uiState.selectedIds.size, totalVisible: visible.length, batchDelArmed: uiState.batchDelArmed, assigningGroup: uiState.assigningGroup, assignGroupDraft: uiState.assignGroupDraft }) : '';
          return bar + (visible.length ? `<div class="snap-ls-list">${visible.map(cb => {
            const detail = summarizeWorldbookComboDetail(cb);
            return renderSchemeListItemHtml(cb, { combo: true, summaryText: `${detail.bookCount} 本书 · 共开 ${detail.totalEnabled} 条`, isRenaming: renamingId === cb.id, batchMode: uiState.batchMode, isSelected: uiState.selectedIds.has(cb.id), actionsHtml: schemeActions(cb.id, { combo: true, delArmed: armedDeleteId === cb.id, ovArmed: armedOverwriteId === cb.id }) });
          }).join('')}</div>` : `<div class="snap-empty snap-ls-empty">${combos.length ? '当前分组下暂无多书组合' : '暂无多书组合，点击「保存当前组合」即可一键记录当前挂载的所有世界书及条目开关。'}</div>`);
        })()}
      </div>
    `;
  };

  const render = () => {
    if (closed) return;
    const prevScroll = overlay.querySelector('.snap-ls-scroll')?.scrollTop || 0;
    const prevPartialScroll = overlay.querySelector('.snap-ls-partial-list')?.scrollTop || 0;
    const comboCount = Array.isArray(state.store?.worldbookCombos) ? state.store.worldbookCombos.length : 0;
    const singleCount = bookName && Array.isArray(state.store?.worldbookSchemes?.[bookName])
      ? state.store.worldbookSchemes[bookName].length
      : 0;
    const wbEditingView = mode === 'single' && (createMode === 'partial' || !!(editingPartialId && editingSchemeMode === 'full'));
    overlay.innerHTML = `
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet ${wbEditingView ? 'is-editing' : ((!editingCombo && !collectSchemeGroups(mode === 'combo' ? state.store?.worldbookCombos : state.store?.worldbookSchemes?.[bookName]).length) ? 'is-tall' : '')}">
        <div class="snap-bg-picker-head">
          ${wbEditingView ? '<button type="button" class="snap-btn compact" id="snap-ls-cancel-edit">返回列表</button>' : editingCombo ? '<button type="button" class="snap-btn compact" id="snap-ls-combo-cancel-edit">返回列表</button>' : ''}
          <strong>${mode === 'combo' ? (editingCombo ? `调整 · ${escapeHtml(editingCombo.name)}` : '多书组合') : editingPartialId ? `调整 · ${escapeHtml(draftName)}` : createMode === 'partial' ? '新建局部方案' : '条目方案'}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">${ICONS.close}</button>
        </div>
        ${wbEditingView || editingCombo ? '' : `
          <div class="snap-seg snap-ls-seg" data-seg-id="ls-book-mode" role="tablist" aria-label="世界书方案范围">
            <button type="button" role="tab" aria-selected="${mode === 'single'}" class="${mode === 'single' ? 'active' : ''}" data-ls-mode="single">当前书条目${singleCount ? ` ${singleCount}` : ''}</button>
            <button type="button" role="tab" aria-selected="${mode === 'combo'}" class="${mode === 'combo' ? 'active' : ''}" data-ls-mode="combo">多书组合${comboCount ? ` ${comboCount}` : ''}</button>
          </div>
        `}
        <div class="snap-ls-scroll">
          ${mode === 'combo' ? renderComboMode() : renderSingleMode()}
        </div>
      </div>
    `;
    const uiRoot = overlay.getRootNode()?.querySelector?.('.snap-root');
    if (uiRoot) syncLiquidSegThumbs(uiRoot);
    overlay.querySelectorAll('[data-ls-group-pick]').forEach(el=>{el.indeterminate=el.dataset.indeterminate==='true';});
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
      mode: createMode === 'full' ? 'full' : 'partial',
    });
  });
  comboSearchController=bindImeSearchRoot(overlay,{signal,matchInput:el=>['snap-ls-combo-search','snap-ls-combo-add-search'].includes(el?.id),onFilter:(input,query)=>{
    if(!editingCombo || !input.isConnected)return;
    if(input.id==='snap-ls-combo-search'){comboQuery=query;overlay.querySelector('.snap-ls-combo-books').innerHTML=renderComboBookRows(editingCombo,{query,folds:comboFolds,limits:comboLimits});}
    else{comboAddQuery=query;overlay.querySelector('.snap-ls-combo-add-list').innerHTML=renderComboAddList(Host.listWorldbooks(),editingCombo,query);}
  }});
  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
    if(ev.target.id==='snap-ls-combo-search')comboQuery=ev.target.value;
    if(ev.target.id==='snap-ls-combo-add-search')comboAddQuery=ev.target.value;

    if (ev.target.id === 'snap-ls-partial-search') partialQuery = ev.target.value;
    if (ev.target.id === 'snap-ls-group-input') uiState.assignGroupDraft = ev.target.value;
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

  bindSchemeClick(overlay, shell, async ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
      return;
    }
    if (renamingId && !t.closest('[data-ls-rename], [data-ls-rename-input], [data-ls-rename-ok], [data-ls-rename-cancel]')) {
      renamingId = '';
      if (!t.closest('button, input, summary, details, [data-ls-type-filter], [data-ls-group-filter]')) { render(); return; }
    }
    if (handleSchemeFilterBatchClick(t, overlay, uiState, {
      getVisibleIds: () => filterSchemesByGroup(filterSchemesByType(state.store?.presetSchemes?.[presetName] || [], uiState.typeFilter), uiState.groupFilter).map(x => x.id),
      onBatchGroup: (ids, grp) => {
        state.store.presetSchemes = setLocalSchemesGroup(state.store.presetSchemes, presetName, ids, grp);
        persistStore(state.store); onSchemesChange?.();
        shell.toast(grp ? `已移入分组「${grp}」` : '已移出分组', 'success');
      },
      onBatchDelete: ids => {
        state.store.presetSchemes = deleteLocalSchemesBatch(state.store.presetSchemes, presetName, ids);
        persistStore(state.store); onSchemesChange?.();
        shell.toast(`已删除 ${ids.length} 项`, 'success');
      },
      render,
    })) return;
    if (renamingId && !t.closest('[data-ls-rename], [data-ls-rename-input], [data-ls-rename-ok], [data-ls-combo-rename-ok], [data-ls-rename-cancel]')) {
      renamingId = '';
      if (!t.closest('button, input, summary, details, [data-ls-type-filter], [data-ls-group-filter]')) { render(); return; }
    }
    if (handleSchemeFilterBatchClick(t, overlay, uiState, {
      getVisibleIds: () => (mode === 'combo'
        ? filterSchemesByGroup(state.store?.worldbookCombos || [], uiState.groupFilter)
        : filterSchemesByGroup(filterSchemesByType(state.store?.worldbookSchemes?.[bookName] || [], uiState.typeFilter), uiState.groupFilter)).map(x => x.id),
      onBatchGroup: (ids, grp) => {
        if (mode === 'combo') state.store.worldbookCombos = setWorldbookCombosGroup(state.store.worldbookCombos, ids, grp);
        else state.store.worldbookSchemes = setLocalSchemesGroup(state.store.worldbookSchemes, bookName, ids, grp);
        persistStore(state.store); onSchemesChange?.();
        shell.toast(grp ? `已移入分组「${grp}」` : '已移出分组', 'success');
      },
      onBatchDelete: ids => {
        if (mode === 'combo') state.store.worldbookCombos = deleteWorldbookCombosBatch(state.store.worldbookCombos, ids);
        else state.store.worldbookSchemes = deleteLocalSchemesBatch(state.store.worldbookSchemes, bookName, ids);
        persistStore(state.store); onSchemesChange?.();
        shell.toast(`已删除 ${ids.length} 项`, 'success');
      },
      render,
    })) return;

    if (t.closest('#snap-ls-combo-new')) {
      const data = await captureCurrentWorldbookComboData();
      if (closed) return;
      editingCombo = createWorldbookComboEntry('',data);comboNew=true;draftName='';comboQuery='';comboFolds.clear();comboLimits.clear();render();return;
    }
    if (t.closest('#snap-ls-combo-add-toggle')) {comboAddOpen=!comboAddOpen;render();return;}
    const add = t.closest('[data-ls-combo-add-book]');
    if (add && editingCombo) {
      const name = add.dataset.lsComboAddBook, draft = editingCombo;
      if (Object.hasOwn(draft.books,name)) return;
      Object.defineProperty(draft.books,name,{value:{entries:{},entryNames:{},loading:true},writable:true,enumerable:true,configurable:true});
      draft.globalBooks=[...new Set([...draft.globalBooks,name])];comboFolds.set(name,false);render();
      try {
        const data=await Host.fetchWorldInfoUncached(name);
        if(!data?.entries)throw Error('世界书不可用');
        if(closed || editingCombo!==draft)return;
        draft.books[name]={entries:Object.fromEntries(Object.values(data.entries).filter(e=>e?.uid!=null).map(e=>[String(e.uid),{disable:!!e.disable,constant:!!e.constant}])),entryNames:Object.fromEntries(Object.values(data.entries).filter(e=>e?.uid!=null).map(e=>[String(e.uid),e.comment||e.name||String(e.uid)]))};
      } catch(err) {delete draft.books[name];draft.globalBooks=draft.globalBooks.filter(b=>b!==name);shell.toast(formatUserError(err,'加载世界书失败'),'error');}
      render();return;
    }
    const bookButton=t.closest('[data-ls-combo-fold],[data-ls-combo-remove],[data-ls-combo-book-target],[data-ls-combo-more],[data-ls-combo-all]');
    if(bookButton && editingCombo){
      const index=Number(bookButton.dataset.lsComboFold ?? bookButton.dataset.lsComboRemove ?? bookButton.dataset.lsComboBookTarget ?? bookButton.dataset.lsComboMore ?? bookButton.dataset.lsComboAll);
      const name=Object.keys(editingCombo.books)[index], book=editingCombo.books[name];if(!book)return;
      if(bookButton.hasAttribute('data-ls-combo-fold'))comboFolds.set(name,!(comboFolds.has(name)?comboFolds.get(name):index>0));
      if(bookButton.hasAttribute('data-ls-combo-remove')){comboLimits.delete(name);comboFolds.delete(name);delete editingCombo.books[name];editingCombo.globalBooks=editingCombo.globalBooks.filter(b=>b!==name);editingCombo.charAdditional=editingCombo.charAdditional.filter(b=>b!==name);if(editingCombo.charPrimary===name)editingCombo.charPrimary='';}
      if(bookButton.hasAttribute('data-ls-combo-book-target')){const all=Object.values(book.entries);const off=all.every(e=>!e.disable);all.forEach(e=>{e.disable=off;});}
      if(bookButton.hasAttribute('data-ls-combo-more'))comboLimits.set(name,(comboLimits.get(name)||60)+80);
      if(bookButton.hasAttribute('data-ls-combo-all'))comboLimits.set(name,Infinity);
      render();return;
    }
    const foldAll=t.closest('[data-ls-combo-fold-all]');
    if(foldAll && editingCombo){for(const name of Object.keys(editingCombo.books))comboFolds.set(name,foldAll.dataset.lsComboFoldAll==='true');render();return;}
    const comboEdit = t.closest('[data-ls-combo-edit]');
    if (comboEdit) {
      const item = (state.store.worldbookCombos || []).find(c => c.id === comboEdit.dataset.lsComboEdit);
      if (item) { editingCombo = structuredClone(item); comboNew = false; comboQuery = '';comboFolds.clear();comboLimits.clear(); draftName = item.name; render(); }
      return;
    }
    if (t.closest('#snap-ls-combo-cancel-edit')) { editingCombo = null; draftName = ''; render(); return; }
    const comboEntry = t.closest('[data-ls-combo-entry]');
    if (comboEntry && editingCombo) {
      const book = Object.values(editingCombo.books)[Number(comboEntry.dataset.lsComboBook)];
      const entry = book?.entries?.[comboEntry.dataset.lsComboEntry];
      if (entry) { entry.disable = !entry.disable; render(); }
      return;
    }
    if (editingCombo && (t.closest('#snap-ls-combo-save-edit') || t.closest('#snap-ls-combo-copy-edit'))) {
      const name = draftName.trim() || autoName();

      const copy = comboNew || !!t.closest('#snap-ls-combo-copy-edit');
      if (!Object.keys(editingCombo.books).length) { shell.toast('请至少添加一本世界书', 'warning'); return; }
      const bound = new Set([editingCombo.charPrimary,...editingCombo.charAdditional]);
      editingCombo.globalBooks = [...new Set([...editingCombo.globalBooks,...Object.keys(editingCombo.books).filter(b=>!bound.has(b))])];
      const item = { ...editingCombo, name, updatedAt: Date.now(), ...(copy ? {id:createWorldbookComboEntry(name).id} : {}) };
      state.store.worldbookCombos = upsertWorldbookCombo(state.store.worldbookCombos, item);
      persistStore(state.store);
      editingCombo = null; draftName = ''; render(); onSchemesChange?.();
      shell.toast(copy ? '已另存为新组合' : '已保存组合', 'success');
      return;
    }
    const modeBtn = t.closest('[data-ls-mode]');
    if (modeBtn) {
      editingCombo = null;
      mode = modeBtn.dataset.lsMode === 'combo' ? 'combo' : 'single';
      createMode = 'full';
      editingPartialId = '';
      partialSelected.clear();
      partialQuery = '';
      armedDeleteId = '';
      armedOverwriteId = '';
      renamingId = '';
      uiState.groupFilter = ''; uiState.batchMode = false; uiState.selectedIds.clear(); uiState.batchDelArmed = false; uiState.assigningGroup = false;
      draftName = '';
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
        await onAfterApply?.(res);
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
    const allOn = t.closest('#snap-ls-full-all-on');
    const allOff = t.closest('#snap-ls-full-all-off');
    const selectedOn = t.closest('#snap-ls-selected-on');
    const selectedOff = t.closest('#snap-ls-selected-off');
    if (allOn || allOff || selectedOn || selectedOff) {
      const value = !!(allOn || selectedOn);
      for (const entry of pickerEntries) {
        if (allOn || allOff || partialSelected.has(entry.id)) partialSelected.set(entry.id, value);
      }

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
      const name = String(input?.value || draftName || '').trim() || autoName();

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
      } else if ((editingPartialId && editingSchemeMode === 'full')) {
        item = createWorldbookSchemeEntry(name, entries, {
          mode: 'full',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => {
            const previous = editingScheme?.entries?.[id];
            return [id, previous ? { ...previous, disable: !enabled, name: editingScheme.entryNames?.[id] } : enabled];
          })),
        });
        if (editingPartialId && !saveAsNew) item.id = editingPartialId;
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
      const name = String(input?.value || draftName || '').trim() || autoName();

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
        const updated = { ...createWorldbookComboEntry(existing.name, comboData), id: existing.id, ...(existing.group ? { group: existing.group } : {}) };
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
      const updated = { ...createWorldbookSchemeEntry(existing.name, getEntries() || []), id: existing.id, ...(existing.group ? { group: existing.group } : {}) };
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
  let createMode = 'full';
  let partialQuery = '';
  let pickerEntries = [];
  let partialSearch;
  let partialSelected = new Map();
  let editingPartialId = '';
  let editingSchemeMode = '';
  let groupFoldMap = new Map();
  let groupSelectedMap = new Map();
  const uiState = { typeFilter: 'all', groupFilter: '', batchMode: false, selectedIds: new Set(), batchDelArmed: false, assigningGroup: false, assignGroupDraft: '' };
  let currentPresetNorm = null;
  let closed = false;

  const autoName = () => generateAutoSchemeName((state.store.presetSchemes?.[presetName] || []).map(s=>s.name), {
    mode: createMode, count: partialSelected.size, selectedNames: pickerEntries.filter(e=>partialSelected.has(e.id)).map(e=>e.name),
  });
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
    if (closed) return;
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
      <div class="snap-local-schemes-sheet snap-bg-picker-sheet ${isEditingView ? 'is-editing' : (!collectSchemeGroups(schemes).length ? 'is-tall' : '')}">
        <div class="snap-bg-picker-head">
          ${isEditingView ? '<button type="button" class="snap-btn compact" id="snap-ls-cancel-edit">返回列表</button>' : ''}
          <strong>${editingScheme ? `调整 · ${escapeHtml(editingScheme.name)}` : createMode === 'partial' ? '新建局部方案' : '条目方案'}</strong>
          <button type="button" class="snap-icon-btn" id="snap-ls-close-btn" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div class="snap-ls-scroll">
          <div class="snap-ls-section">

            <div class="snap-ls-save-row">
              <input type="text" class="snap-input" id="snap-ls-name-input" spellcheck="false" maxlength="60" placeholder="方案名（选填，留空自动命名）" value="${escapeHtml(draftName)}" />
              <button type="button" class="snap-btn compact primary" id="snap-ls-save-btn">${editingScheme ? '保存更新' : (createMode === 'partial' ? '保存局部方案' : '保存当前开关')}</button>
            </div>
            <div class="snap-ls-mode-bar">
              ${!isEditingView ? `<div class="snap-seg" data-seg-id="ls-create-mode" role="group" aria-label="保存模式">
                <button type="button" data-ls-create-mode="full" class="${createMode === 'full' ? 'active' : ''}" aria-pressed="${createMode === 'full'}">全量开关</button>
                <button type="button" data-ls-create-mode="partial" class="${createMode === 'partial' ? 'active' : ''}" aria-pressed="${createMode === 'partial'}">仅选部分条目</button>
              </div>` : ''}
          ${isEditingView ? `${editingScheme ? '<button type="button" class="snap-btn compact" id="snap-ls-save-as-new-btn">另存为新</button>' : ''}` : ''}
            </div>
            ${isEditingView ? renderPartialPickerHtml({
              entries: pickerEntries,
              selectedMap: partialSelected,
              query: partialQuery,
              editingName: editingScheme?.name || '',
              mode: createMode === 'full' ? 'full' : 'partial',
              presetNorm: currentPresetNorm,
              groupFoldMap,
              groupSelectedMap,
            }) : ''}
            ${!isEditingView ? (() => {
              const groups = collectSchemeGroups(schemes);
              const fullCount = schemes.filter(s => s?.mode !== 'partial').length;
              const partialCount = schemes.length - fullCount;
              const visible = filterSchemesByGroup(filterSchemesByType(schemes, uiState.typeFilter), uiState.groupFilter);
              const bar = schemes.length ? renderSchemeFilterBarHtml({ typeFilter: uiState.typeFilter, allCount: schemes.length, fullCount, partialCount, showTypeFilter: true, groups, groupFilter: uiState.groupFilter, batchMode: uiState.batchMode, selectedCount: uiState.selectedIds.size, totalVisible: visible.length, batchDelArmed: uiState.batchDelArmed, assigningGroup: uiState.assigningGroup, assignGroupDraft: uiState.assignGroupDraft }) : '';
              return bar + (visible.length ? `<div class="snap-ls-list">${visible.map(sc => {
                const detail = summarizePresetSchemeDetail(sc, livePrompts, currentPresetNorm);
                const groupText = detail.groupCount ? ` · ${detail.groupCount} 组` : '';
                const diffCount = detail.diffCount + detail.groupDiffCount;
                const isPartial = detail.mode === 'partial';
                const summary = isPartial
                  ? `仅控 ${detail.totalCount} 条（开 ${detail.enabledCount} / 关 ${detail.disabledCount}）${groupText}${diffCount ? ` · 将变更 ${diffCount}` : ' · 与当前一致'}`
                  : `已开 ${detail.enabledCount}/${detail.totalCount}${groupText}${diffCount ? ` · 差异 ${diffCount}` : ''}`;
                return renderSchemeListItemHtml(sc, { isPartial, summaryText: summary, isRenaming: renamingId === sc.id, batchMode: uiState.batchMode, isSelected: uiState.selectedIds.has(sc.id), actionsHtml: schemeActions(sc.id, { partial: isPartial, delArmed: armedDeleteId === sc.id, ovArmed: armedOverwriteId === sc.id }) });
              }).join('')}</div>` : `<div class="snap-empty snap-ls-empty">${schemes.length ? '当前筛选条件下暂无方案' : '暂无方案'}</div>`);
            })() : ''}
          </div>
        </div>
      </div>
    `;
    const uiRoot = overlay.getRootNode()?.querySelector?.('.snap-root');
    if (uiRoot) syncLiquidSegThumbs(uiRoot);
    overlay.querySelectorAll('[data-ls-group-pick]').forEach(el=>{el.indeterminate=el.dataset.indeterminate==='true';});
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
      mode: createMode === 'full' ? 'full' : 'partial',
      presetNorm: currentPresetNorm,
      groupFoldMap,
      groupSelectedMap,
    });
  });
  overlay.addEventListener('input', ev => {
    if (ev.target.id === 'snap-ls-name-input') draftName = ev.target.value;
    if (ev.target.id === 'snap-ls-partial-search') partialQuery = ev.target.value;
    if (ev.target.id === 'snap-ls-group-input') uiState.assignGroupDraft = ev.target.value;
  });
  overlay.addEventListener('change', ev => {
    const group=ev.target.closest?.('[data-ls-group-pick]');
    if(group){const gid=group.dataset.lsGroupPick;for(const e of pickerEntries.filter(e=>currentPresetNorm?.promptGroupMap?.[e.id]===gid)){if(group.checked)partialSelected.set(e.id,partialSelected.has(e.id)?partialSelected.get(e.id):!!e.enabled);else partialSelected.delete(e.id);}if(group.checked){if(!groupSelectedMap.has(gid))groupSelectedMap.set(gid,currentPresetNorm.groupsById?.[gid]?.enabled!==false);}else groupSelectedMap.delete(gid);render();return;}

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

  bindSchemeClick(overlay, shell, async ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn')) {
      close();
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
    const allOn = t.closest('#snap-ls-full-all-on');
    const allOff = t.closest('#snap-ls-full-all-off');
    const selectedOn = t.closest('#snap-ls-selected-on');
    const selectedOff = t.closest('#snap-ls-selected-off');
    if (allOn || allOff || selectedOn || selectedOff) {
      const value = !!(allOn || selectedOn);
      const q = String(partialQuery || '').trim().toLowerCase();
      const masterGroups = (currentPresetNorm?.groups || []).filter(g => g && !g.managedByMembers);
      const promptGroupMap = currentPresetNorm?.promptGroupMap || {};
      if ((allOn || allOff) && q) {
        // Scoped to current search filter only
        for (const entry of pickerEntries) {
          const gid = promptGroupMap[entry.id];
          const gName = gid && currentPresetNorm?.groupsById?.[gid]?.name ? String(currentPresetNorm.groupsById[gid].name).toLowerCase() : '';
          if (entry.name.toLowerCase().includes(q) || gName.includes(q)) {
            partialSelected.set(entry.id, value);
            if (value && gid && currentPresetNorm?.groupsById?.[gid] && !currentPresetNorm.groupsById[gid].managedByMembers) {
              groupSelectedMap.set(gid, true);
            }
          }
        }
      } else if ((allOn || allOff) && masterGroups.length) {
        // Preserve Baibai group member check memory: toggle master group switches + ungrouped entries
        const masterGroupIds = new Set(masterGroups.map(g => g.id));
        for (const group of masterGroups) {
          groupSelectedMap.set(group.id, value);
        }
        for (const entry of pickerEntries) {
          const gid = promptGroupMap[entry.id];
          if (!gid || !masterGroupIds.has(gid)) {
            partialSelected.set(entry.id, value);
          }
        }
      } else {
        for (const entry of pickerEntries) {
          if (allOn || allOff || partialSelected.has(entry.id)) partialSelected.set(entry.id, value);
        }
        for (const group of currentPresetNorm?.groups || []) {
          if (allOn || allOff || groupSelectedMap.has(group.id)) groupSelectedMap.set(group.id, value);
        }
      }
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
        const nextVal = !partialSelected.get(pid);
        partialSelected.set(pid, nextVal);
        if (nextVal) {
          const gid = currentPresetNorm?.promptGroupMap?.[pid];
          const grp = gid ? currentPresetNorm?.groupsById?.[gid] : null;
          if (grp && !grp.managedByMembers) {
            const curGroupOn = groupSelectedMap.has(gid) ? !!groupSelectedMap.get(gid) : grp.enabled !== false;
            if (!curGroupOn) groupSelectedMap.set(gid, true);
          }
        }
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
      const name = String(input?.value || draftName || '').trim() || autoName();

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
      } else if ((editingPartialId && editingSchemeMode === 'full')) {
        item = createPresetSchemeEntry(name, getPrompts() || [], {
          mode: 'full',
          selectedMap: Object.fromEntries([...partialSelected].map(([id, enabled]) => [
            id, { enabled, name: editingScheme?.promptNames?.[id] },
          ])),
          groups: groupSelectedMap.size ? Object.fromEntries(groupSelectedMap) : (Object.keys(liveGroups).length ? liveGroups : null),
        });
        if (editingPartialId && !saveAsNew) item.id = editingPartialId;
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
        ...(existing.group ? { group: existing.group } : {}),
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

  const copyName = generatePresetCopyName(defaultName || Host.getLoadedPresetName?.(),Host.listPresets?.() || []);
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
        <input type="text" class="snap-input" id="snap-ls-saveas-input" spellcheck="false" maxlength="100" placeholder="输入新预设名称…" value="${escapeHtml(copyName)}" />
        <div class="snap-ls-save-as-foot">
          <button type="button" class="snap-btn compact" id="snap-ls-cancel-btn">取消</button>
          <button type="button" class="snap-btn compact primary" id="snap-ls-confirm-btn">保存新预设</button>
        </div>
      </div>
    </div>
  `;
  host.appendChild(overlay);

  bindSchemeClick(overlay, shell, async ev => {
    const t = ev.target;
    if (t === overlay || t.closest('#snap-ls-close-btn') || t.closest('#snap-ls-cancel-btn')) {
      close();
      return;
    }
    if (t.closest('#snap-ls-confirm-btn')) {
      const inp = overlay.querySelector('#snap-ls-saveas-input');
      const name = String(inp?.value || '').trim() || copyName;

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
