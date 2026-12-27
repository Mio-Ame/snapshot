import { buildPresetRenderNodes, escapeHtml } from './core.js';
import { bindImeSearchRoot } from './ime-search.js';

const CHEVRON_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

export function renderSchemeVisualDetail(sid, detail, activeFilter, presetNorm = null) {
  const groupItems = Array.isArray(detail?.groupItems) ? detail.groupItems : [];
  const items = [...(Array.isArray(detail?.items) ? detail.items : []), ...groupItems];
  const diffCount = detail.diffCount + (detail.groupDiffCount || 0);
  const isPartial = detail?.mode === 'partial';
  const escSid = escapeHtml(sid);
  const groupsById = presetNorm?.groupsById && typeof presetNorm.groupsById === 'object' ? presetNorm.groupsById : null;
  const promptGroupMap = presetNorm?.promptGroupMap && typeof presetNorm.promptGroupMap === 'object' ? presetNorm.promptGroupMap : null;

  const renderRow = it => {
    const stateClass = it.enabled ? 'is-on' : 'is-off';
    const stateLabel = it.enabled ? (it.constant ? '开启·蓝灯' : '开启') : '关闭';
    let diffHint = '';
    if (it.liveEnabled === null) diffHint = '当前缺失';
    else if (it.enabled !== it.liveEnabled) diffHint = it.enabled ? '当前关 → 将开启' : '当前开 → 将关闭';
    else diffHint = it.changed ? '将调整触发策略' : '与当前一致';
    const gid = promptGroupMap && Object.prototype.hasOwnProperty.call(promptGroupMap, it.id) ? promptGroupMap[it.id] : '';
    const gName = it.isGroup ? '分组开关' : (gid && groupsById?.[gid]?.name ? String(groupsById[gid].name) : '');
    return `
      <div class="snap-ls-visual-row">
        <span class="snap-ls-visual-name" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</span>
        <span class="snap-ls-visual-tags">
          ${gName ? `<span class="snap-ls-group-tag" title="分组：${escapeHtml(gName)}">${escapeHtml(gName)}</span>` : ''}
          ${diffHint ? `<span class="snap-ls-diff-tag">${diffHint}</span>` : ''}
          <span class="snap-ls-state-pill ${stateClass}">${stateLabel}</span>
        </span>
      </div>
    `;
  };

  if (isPartial) {
    return `
      <div class="snap-ls-detail">
        <div class="snap-ls-detail-head">局部方案 · 仅操纵以下 ${detail.totalCount} 个条目${groupItems.length ? `及 ${groupItems.length} 个分组` : ''}（其余保持原状）</div>
        <div class="snap-ls-visual-list">
          ${items.length ? items.map(renderRow).join('') : '<div class="snap-note">未选择任何条目</div>'}
        </div>
      </div>
    `;
  }

  const filter = activeFilter || (diffCount > 0 ? 'diff' : 'on');
  const shown = filter === 'diff'
    ? items.filter(it => it.changed)
    : (filter === 'off' ? items.filter(it => !it.enabled) : items.filter(it => it.enabled));
  return `
    <div class="snap-ls-detail">
      <div class="snap-ls-visual-filters">
        <button type="button" class="snap-chip ${filter === 'diff' ? 'active' : ''}" data-ls-detail-filter="${escSid}::diff">变更差异 ${diffCount}</button>
        <button type="button" class="snap-chip ${filter === 'on' ? 'active' : ''}" data-ls-detail-filter="${escSid}::on">已开 ${detail.enabledCount + groupItems.filter(g => g.enabled).length}</button>
        <button type="button" class="snap-chip ${filter === 'off' ? 'active' : ''}" data-ls-detail-filter="${escSid}::off">已关 ${detail.disabledCount + groupItems.filter(g => !g.enabled).length}</button>
      </div>
      <div class="snap-ls-visual-list">
        ${shown.length
          ? shown.map(renderRow).join('')
          : `<div class="snap-note">${filter === 'diff' ? '所有条目均与当前状态一致' : '当前筛选下无条目'}</div>`}
      </div>
    </div>
  `;
}

function renderSinglePickerRow(e, selectedMap, isFullEdit) {
  const eid = escapeHtml(e.id);
  if (isFullEdit) {
    const targetOn = selectedMap.has(e.id) ? !!selectedMap.get(e.id) : !!e.enabled;
    const changed = targetOn !== !!e.enabled;
    return `
      <div class="snap-ls-partial-row ${changed ? 'is-picked' : ''}">
        <span class="snap-ls-partial-check" style="cursor:default;">
          <span title="${escapeHtml(e.name)}">${escapeHtml(e.name)}</span>
        </span>
        <button type="button" class="snap-switch" role="switch" data-ls-partial-target="${eid}" aria-pressed="${targetOn}" aria-checked="${targetOn}" aria-label="设定条目开关"></button>
      </div>
    `;
  }
  const picked = selectedMap.has(e.id);
  const targetOn = picked ? !!selectedMap.get(e.id) : !!e.enabled;
  return `
    <div class="snap-ls-partial-row ${picked ? 'is-picked' : ''}">
      <label class="snap-ls-partial-check">
        <input type="checkbox" data-ls-partial-check="${eid}" ${picked ? 'checked' : ''} />
        <span title="${escapeHtml(e.name)}">${escapeHtml(e.name)}</span>
      </label>
      ${picked ? `
        <button type="button" class="snap-switch" role="switch" data-ls-partial-target="${eid}" aria-pressed="${targetOn}" aria-checked="${targetOn}" aria-label="设定条目开关"></button>
      ` : `<span class="snap-note" style="flex-shrink:0;">当前${e.enabled ? '开' : '关'}</span>`}
    </div>
  `;
}

export function renderPartialPickerRows(entries, selectedMap, query, opts = {}) {
  const isFullEdit = opts?.mode === 'full';
  const presetNorm = opts?.presetNorm && Array.isArray(opts.presetNorm.groups) && opts.presetNorm.groups.length
    ? opts.presetNorm
    : null;
  const q = String(query || '').trim().toLowerCase();

  if (presetNorm) {
    const { nodes } = buildPresetRenderNodes({
      ...presetNorm,
      prompts: entries,
    }, { search: query || '' });
    if (!nodes.length) return '<div class="snap-note">没有匹配的条目</div>';
    const foldMap = opts?.groupFoldMap instanceof Map ? opts.groupFoldMap : null;
    const groupSelectedMap = opts?.groupSelectedMap instanceof Map ? opts.groupSelectedMap : null;

    return nodes.map(node => {
      if (node.type === 'group') {
        const g = node.group;
        const gid = escapeHtml(g.id);
        const members = Array.isArray(node.items) ? node.items : [];
        const allMemberIds = entries
          .filter(entry => presetNorm.promptGroupMap?.[entry.id] === g.id)
          .map(entry => entry.id);
        const targetIds = allMemberIds.length ? allMemberIds : members.map(m => m.id);
        const folded = node.forceExpand ? false : (foldMap ? foldMap.get(g.id) !== false : true);
        const groupOn = groupSelectedMap && groupSelectedMap.has(g.id)
          ? !!groupSelectedMap.get(g.id)
          : g.enabled !== false;

        let badgeText = '';
        let actionHtml = '';
        if (isFullEdit) {
          const onCount = targetIds.filter(id => selectedMap.has(id) ? !!selectedMap.get(id) : false).length;
          badgeText = `开 ${onCount}/${targetIds.length}`;
          actionHtml = `
            <button type="button" class="snap-switch" role="switch" data-ls-group-target="${gid}" aria-pressed="${groupOn}" aria-checked="${groupOn}" aria-label="切换分组开关"></button>
          `;
        } else {
          const pickedCount = targetIds.filter(id => selectedMap.has(id)).length;
          const allPicked = targetIds.length > 0 && pickedCount === targetIds.length;
          badgeText = pickedCount ? `已选 ${pickedCount}/${targetIds.length}` : `${targetIds.length} 条`;
          actionHtml = `
            <button type="button" class="snap-btn compact" data-ls-group-pick="${gid}">
              ${allPicked ? '取消该组' : '全选该组'}
            </button>
            <button type="button" class="snap-switch" role="switch" data-ls-group-target="${gid}" aria-pressed="${groupOn}" aria-checked="${groupOn}" aria-label="切换分组开关"></button>
          `;
        }

        return `
          <div class="snap-ls-group-box ${folded ? 'is-collapsed' : ''} ${groupOn ? '' : 'is-group-off'}" data-ls-group="${gid}">
            <div class="snap-ls-group-head">
              <button type="button" class="snap-ls-group-toggle" data-ls-group-fold="${gid}" aria-expanded="${!folded}">
                <span class="snap-ls-group-chev">${CHEVRON_SVG}</span>
                <span class="snap-ls-group-name" title="${escapeHtml(g.name)}">${escapeHtml(g.name)}</span>
                <span class="snap-badge ${groupOn ? 'accent' : ''}">${badgeText}</span>
              </button>
              <div class="snap-ls-group-actions">${actionHtml}</div>
            </div>
            <div class="snap-ls-group-items">
              ${folded ? '' : members.map(e => renderSinglePickerRow(e, selectedMap, isFullEdit)).join('')}
            </div>
          </div>
        `;
      }
      return renderSinglePickerRow(node.prompt, selectedMap, isFullEdit);
    }).join('');
  }

  const filtered = q ? entries.filter(entry => entry.name.toLowerCase().includes(q)) : entries;
  if (!filtered.length) return '<div class="snap-note">没有匹配的条目</div>';
  return filtered.map(e => renderSinglePickerRow(e, selectedMap, isFullEdit)).join('');
}

export function renderPartialPickerHtml({
  entries = [],
  selectedMap = new Map(),
  query = '',
  editingName = '',
  mode = 'partial',
  presetNorm = null,
  groupFoldMap = null,
  groupSelectedMap = null,
}) {
  const isFullEdit = mode === 'full';
  const hasGroups = !!(presetNorm?.groups?.length);
  const onCount = isFullEdit
    ? entries.filter(e => (selectedMap.has(e.id) ? !!selectedMap.get(e.id) : !!e.enabled)).length
    : 0;
  const badgeHtml = isFullEdit
    ? `<span class="snap-badge accent">已开 ${onCount}/${entries.length}</span>`
    : `<span class="snap-badge accent">已选 ${selectedMap.size} 条${groupSelectedMap?.size ? ` · ${groupSelectedMap.size} 组` : ''}</span>`;
  return `
    <div class="snap-ls-partial-builder">
      <div class="snap-ls-partial-head">
        <input type="text" class="snap-input" id="snap-ls-partial-search" spellcheck="false" placeholder="${isFullEdit ? '搜索条目或分组…' : '搜索要纳入的条目…'}" value="${escapeHtml(query)}" />
        ${badgeHtml}
        ${isFullEdit ? '<button type="button" class="snap-btn compact" id="snap-ls-full-all-on">全开</button><button type="button" class="snap-btn compact" id="snap-ls-full-all-off">全关</button>' : '<button type="button" class="snap-btn compact" id="snap-ls-partial-pick-results">选当前结果</button>'}
        ${!isFullEdit && (selectedMap.size || groupSelectedMap?.size) ? '<button type="button" class="snap-btn compact" id="snap-ls-selected-on">已选全开</button><button type="button" class="snap-btn compact" id="snap-ls-selected-off">已选全关</button>' : ''}
        ${!isFullEdit && (selectedMap.size || groupSelectedMap?.size) ? '<button type="button" class="snap-btn compact" id="snap-ls-partial-clear">全不选</button>' : ''}
      </div>

      <div class="snap-ls-partial-list">
        ${renderPartialPickerRows(entries, selectedMap, query, { mode, presetNorm, groupFoldMap, groupSelectedMap })}
      </div>
    </div>
  `;
}

export function bindPartialPickerSearch(overlay, signal, updateRows) {
  return bindImeSearchRoot(overlay, {
    signal,
    matchInput: el => el?.id === 'snap-ls-partial-search',
    onFilter: (input, query) => {
      const list = overlay.querySelector('.snap-ls-partial-list');
      if (!input.isConnected || !list) return;
      list.innerHTML = updateRows(query);
      list.scrollTop = 0;
    },
  });
}

export function partialPickerEntries(live, selected, cachedNames) {
  const available = new Set(live.map(entry => entry.id));
  const missing = [...selected].filter(([id]) => !available.has(id)).map(([id, enabled]) => ({
    id, enabled, name: `${cachedNames?.[id] || id}（已缺失）`,
  }));
  return [...live, ...missing];
}
