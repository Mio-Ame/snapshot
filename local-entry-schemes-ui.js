// Pure group/batch helpers & shared UI builders for Local Entry Schemes modals (#17-#20).
import { escapeHtml, formatTimeShort } from './core.js';

export function filterSchemesByType(list = [], typeFilter = 'all') {
  const arr = Array.isArray(list) ? list : [];
  if (typeFilter === 'full') return arr.filter(s => s?.mode !== 'partial');
  if (typeFilter === 'partial') return arr.filter(s => s?.mode === 'partial');
  return arr;
}

export function collectSchemeGroups(list = []) {
  const seen = new Set();
  for (const it of Array.isArray(list) ? list : []) {
    const g = String(it?.group || '').trim();
    if (g) seen.add(g);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

export function filterSchemesByGroup(list = [], groupFilter = '') {
  const arr = Array.isArray(list) ? list : [];
  if (!groupFilter) return arr;
  if (groupFilter === '__ungrouped__') return arr.filter(s => !String(s?.group || '').trim());
  return arr.filter(s => String(s?.group || '').trim() === groupFilter);
}

export function setLocalSchemesGroup(map = {}, ownerKey, ids = [], groupName = '') {
  const cleanGroup = String(groupName || '').trim().slice(0, 30);
  const idSet = new Set(Array.isArray(ids) ? ids : []);
  const list = Array.isArray(map?.[ownerKey]) ? map[ownerKey] : [];
  if (!idSet.size || !list.length) return { ...(map || {}) };
  const nextList = list.map(item => {
    if (!idSet.has(item.id)) return item;
    const copy = { ...item };
    if (cleanGroup) copy.group = cleanGroup;
    else delete copy.group;
    return copy;
  });
  return { ...(map || {}), [ownerKey]: nextList };
}

export function setWorldbookCombosGroup(list = [], ids = [], groupName = '') {
  const cleanGroup = String(groupName || '').trim().slice(0, 30);
  const idSet = new Set(Array.isArray(ids) ? ids : []);
  if (!idSet.size || !Array.isArray(list)) return Array.isArray(list) ? list : [];
  return list.map(item => {
    if (!idSet.has(item.id)) return item;
    const copy = { ...item };
    if (cleanGroup) copy.group = cleanGroup;
    else delete copy.group;
    return copy;
  });
}

export function deleteLocalSchemesBatch(map = {}, ownerKey, ids = []) {
  const idSet = new Set(Array.isArray(ids) ? ids : []);
  const list = Array.isArray(map?.[ownerKey]) ? map[ownerKey] : [];
  if (!idSet.size || !list.length) return { ...(map || {}) };
  const next = { ...(map || {}) };
  const kept = list.filter(item => !idSet.has(item.id));
  if (kept.length) next[ownerKey] = kept;
  else delete next[ownerKey];
  return next;
}

export function deleteWorldbookCombosBatch(list = [], ids = []) {
  const idSet = new Set(Array.isArray(ids) ? ids : []);
  if (!idSet.size || !Array.isArray(list)) return Array.isArray(list) ? list : [];
  return list.filter(item => !idSet.has(item.id));
}

export function renderSchemeMetaHtml(summaryText, updatedAt) {
  const timeText = formatTimeShort(updatedAt);
  return `<div class="snap-ls-item-meta"><span class="snap-ls-item-summary">${escapeHtml(summaryText)}</span><span class="snap-ls-item-time">${escapeHtml(timeText)}</span></div>`;
}

export function renderSchemeFilterBarHtml({
  typeFilter = 'all',
  allCount = 0,
  fullCount = 0,
  partialCount = 0,
  showTypeFilter = true,
  groups = [],
  groupFilter = '',
  batchMode = false,
  selectedCount = 0,
  totalVisible = 0,
  batchDelArmed = false,
  assigningGroup = false,
  assignGroupDraft = '',
} = {}) {
  const segHtml = showTypeFilter ? `
    <div class="snap-seg snap-ls-type-seg" data-seg-id="ls-type-filter" role="tablist" aria-label="方案类型筛选">
      <button type="button" role="tab" aria-selected="${typeFilter === 'all'}" class="${typeFilter === 'all' ? 'active' : ''}" data-ls-type-filter="all">全部 ${allCount}</button>
      <button type="button" role="tab" aria-selected="${typeFilter === 'full'}" class="${typeFilter === 'full' ? 'active' : ''}" data-ls-type-filter="full">全量 ${fullCount}</button>
      <button type="button" role="tab" aria-selected="${typeFilter === 'partial'}" class="${typeFilter === 'partial' ? 'active' : ''}" data-ls-type-filter="partial">局部 ${partialCount}</button>
    </div>
  ` : '';

  const batchToggleHtml = allCount > 0
    ? `<button type="button" class="snap-btn compact snap-ls-batch-toggle ${batchMode ? 'active' : ''}" data-ls-batch-toggle="1">${batchMode ? '完成' : '批量'}</button>`
    : '';

  const groupStripHtml = groups.length ? `
    <div class="snap-chip-strip snap-ls-group-strip" role="group" aria-label="按分组筛选">
      <button type="button" class="snap-chip ${!groupFilter ? 'active' : ''}" data-ls-group-filter="">全部分组</button>
      ${groups.map(g => `<button type="button" class="snap-chip ${groupFilter === g ? 'active' : ''}" data-ls-group-filter="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
      <button type="button" class="snap-chip ${groupFilter === '__ungrouped__' ? 'active' : ''}" data-ls-group-filter="__ungrouped__">未分组</button>
    </div>
  ` : '';

  const allChecked = totalVisible > 0 && selectedCount >= totalVisible;
  const batchBarHtml = batchMode ? `
    <div class="snap-ls-batch-bar">
      <button type="button" class="snap-btn compact" data-ls-batch-select-all="1">${allChecked ? '取消全选' : '全选'}</button>
      <span class="snap-ls-batch-count">已选 ${selectedCount}</span>
      <div class="snap-ls-batch-acts">
        <button type="button" class="snap-btn compact" data-ls-batch-group-open="1" ${selectedCount ? '' : 'disabled'}>分组</button>
        <button type="button" class="snap-btn compact snap-ls-batch-del ${batchDelArmed ? 'is-armed' : ''}" data-ls-batch-delete="1" ${selectedCount ? '' : 'disabled'}>${batchDelArmed ? `确认删除 ${selectedCount} 项` : '删除'}</button>
      </div>
    </div>
    ${assigningGroup ? `
      <div class="snap-ls-group-assign">
        <input type="text" class="snap-input" id="snap-ls-group-input" maxlength="30" spellcheck="false" placeholder="输入分组名（留空移出分组）" value="${escapeHtml(assignGroupDraft)}" />
        ${groups.length ? `<div class="snap-ls-group-picks">${groups.map(g => `<button type="button" class="snap-chip" data-ls-group-pick-name="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}</div>` : ''}
        <div class="snap-ls-group-assign-acts">
          <button type="button" class="snap-btn compact" data-ls-batch-group-cancel="1">取消</button>
          <button type="button" class="snap-btn compact primary" data-ls-batch-group-apply="1">应用分组</button>
        </div>
      </div>
    ` : ''}
  ` : '';

  if (!segHtml && !batchToggleHtml && !groupStripHtml && !batchBarHtml) return '';
  return `
    <div class="snap-ls-filter-wrap">
      ${(segHtml || batchToggleHtml) ? `<div class="snap-ls-filter-row">${segHtml}${batchToggleHtml}</div>` : ''}
      ${groupStripHtml}
      ${batchBarHtml}
    </div>
  `;
}

export function positionSchemeMoreMenu(detailsEl, overlay) {
  const menu = detailsEl?.querySelector?.('.snap-more-menu');
  const frame = overlay?.querySelector?.('.snap-ls-scroll');
  if (!menu || !frame) return;
  menu.style.top = 'calc(100% + 4px)';
  menu.style.bottom = 'auto';
  const menuRect = menu.getBoundingClientRect();
  const frameRect = frame.getBoundingClientRect();
  const overlayRect = overlay.getBoundingClientRect?.() || frameRect;
  const anchorRect = detailsEl.getBoundingClientRect();
  const vpHeight = (typeof window !== 'undefined' && (window.visualViewport?.height || window.innerHeight)) || overlayRect.bottom;
  const topBound = Math.max(frameRect.top, overlayRect.top, 8);
  const bottomBound = Math.min(frameRect.bottom, overlayRect.bottom, vpHeight - 8);
  const spaceAbove = Math.max(0, anchorRect.top - topBound);
  const spaceBelow = Math.max(0, bottomBound - anchorRect.bottom);
  if (menuRect.height > spaceBelow && spaceAbove >= spaceBelow) {
    menu.style.top = 'auto';
    menu.style.bottom = 'calc(100% + 4px)';
    menu.style.maxHeight = `${Math.max(80, Math.round(spaceAbove - 8))}px`;
  } else {
    menu.style.maxHeight = `${Math.max(80, Math.round(spaceBelow - 8))}px`;
  }
  menu.style.overflowY = 'auto';
}

export function renderSchemeListItemHtml(item, {
  combo = false,
  isPartial = false,
  summaryText = '',
  isRenaming = false,
  batchMode = false,
  isSelected = false,
  actionsHtml = '',
} = {}) {
  const sid = escapeHtml(item.id);
  const idAttr = combo ? `data-ls-combo-id="${sid}"` : `data-ls-id="${sid}"`;
  const renameOkAttr = combo ? `data-ls-combo-rename-ok="${sid}"` : `data-ls-rename-ok="${sid}"`;
  const grpBadge = item.group ? `<span class="snap-ls-group-badge">${escapeHtml(item.group)}</span>` : '';
  const typeBadge = combo ? '' : `<span class="snap-badge ${isPartial ? 'accent' : ''}">${isPartial ? '局部' : '全量'}</span>`;
  return `
    <div class="snap-ls-item ${isSelected ? 'is-selected' : ''}" ${idAttr}>
      ${isRenaming ? `
        <div class="snap-ls-rename-row">
          <input type="text" class="snap-input" data-ls-rename-input="${sid}" maxlength="60" spellcheck="false" value="${escapeHtml(item.name)}" />
          <button type="button" class="snap-btn compact primary" ${renameOkAttr}>确定</button>
          <button type="button" class="snap-btn compact" data-ls-rename-cancel="1">取消</button>
        </div>
      ` : `
        ${batchMode ? `<input type="checkbox" class="snap-ls-batch-check" data-ls-batch-check="${sid}" ${isSelected ? 'checked' : ''} aria-label="选择 ${escapeHtml(item.name)}" />` : ''}
        <div class="snap-ls-item-main">
          <div class="snap-ls-item-name">
            <span>${escapeHtml(item.name)}</span>
            ${typeBadge}
            ${grpBadge}
          </div>
          ${renderSchemeMetaHtml(summaryText, item.updatedAt)}
        </div>
        ${batchMode ? '' : actionsHtml}
      `}
    </div>
  `;
}

export function handleSchemeFilterBatchClick(t, overlay, uiState, {
  getVisibleIds,
  onBatchDelete,
  onBatchGroup,
  render,
} = {}) {
  const typeBtn = t.closest('[data-ls-type-filter]');
  if (typeBtn) {
    const next = typeBtn.dataset.lsTypeFilter;
    uiState.typeFilter = (next === 'full' || next === 'partial') ? next : 'all';
    uiState.batchDelArmed = false;
    render();
    return true;
  }
  const grpBtn = t.closest('[data-ls-group-filter]');
  if (grpBtn) {
    uiState.groupFilter = grpBtn.dataset.lsGroupFilter || '';
    uiState.batchDelArmed = false;
    render();
    return true;
  }
  if (t.closest('[data-ls-batch-toggle]')) {
    uiState.batchMode = !uiState.batchMode;
    uiState.selectedIds.clear();
    uiState.batchDelArmed = false;
    uiState.assigningGroup = false;
    uiState.assignGroupDraft = '';
    render();
    return true;
  }
  const chk = t.closest('[data-ls-batch-check]');
  if (chk) {
    const id = chk.dataset.lsBatchCheck;
    if (uiState.selectedIds.has(id)) uiState.selectedIds.delete(id);
    else uiState.selectedIds.add(id);
    uiState.batchDelArmed = false;
    render();
    return true;
  }
  if (t.closest('[data-ls-batch-select-all]')) {
    const vis = getVisibleIds();
    const allIn = vis.length > 0 && vis.every(id => uiState.selectedIds.has(id));
    if (allIn) uiState.selectedIds.clear();
    else vis.forEach(id => uiState.selectedIds.add(id));
    uiState.batchDelArmed = false;
    render();
    return true;
  }
  if (t.closest('[data-ls-batch-group-open]')) {
    if (!uiState.selectedIds.size) return true;
    uiState.assigningGroup = !uiState.assigningGroup;
    uiState.batchDelArmed = false;
    render();
    return true;
  }
  const pickGrp = t.closest('[data-ls-group-pick-name]');
  if (pickGrp) {
    uiState.assignGroupDraft = pickGrp.dataset.lsGroupPickName || '';
    const inp = overlay.querySelector('#snap-ls-group-input');
    if (inp) inp.value = uiState.assignGroupDraft;
    return true;
  }
  if (t.closest('[data-ls-batch-group-cancel]')) {
    uiState.assigningGroup = false;
    uiState.assignGroupDraft = '';
    render();
    return true;
  }
  if (t.closest('[data-ls-batch-group-apply]')) {
    const inp = overlay.querySelector('#snap-ls-group-input');
    const name = String(inp?.value ?? uiState.assignGroupDraft ?? '').trim().slice(0, 30);
    onBatchGroup([...uiState.selectedIds], name);
    uiState.assigningGroup = false;
    uiState.assignGroupDraft = '';
    uiState.selectedIds.clear();
    uiState.batchMode = false;
    render();
    return true;
  }
  if (t.closest('[data-ls-batch-delete]')) {
    if (!uiState.selectedIds.size) return true;
    if (!uiState.batchDelArmed) {
      uiState.batchDelArmed = true;
      render();
      return true;
    }
    onBatchDelete([...uiState.selectedIds]);
    uiState.selectedIds.clear();
    uiState.batchDelArmed = false;
    uiState.batchMode = false;
    render();
    return true;
  }
  return false;
}
