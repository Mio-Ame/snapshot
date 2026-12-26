import { escapeHtml } from './core.js';
import { bindImeSearchRoot } from './ime-search.js';

export function renderSchemeVisualDetail(sid, detail, activeFilter) {
  const items = Array.isArray(detail?.items) ? detail.items : [];
  const isPartial = detail?.mode === 'partial';
  const escSid = escapeHtml(sid);

  const renderRow = it => {
    const stateClass = it.enabled ? 'is-on' : 'is-off';
    const stateLabel = it.enabled ? (it.constant ? '开启·蓝灯' : '开启') : '关闭';
    let diffHint = '';
    if (it.liveEnabled === null) diffHint = '当前缺失';
    else if (it.enabled !== it.liveEnabled) diffHint = it.enabled ? '当前关 → 将开启' : '当前开 → 将关闭';
    else diffHint = it.changed ? '将调整触发策略' : '与当前一致';
    return `
      <div class="snap-ls-visual-row">
        <span class="snap-ls-visual-name" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</span>
        <span class="snap-ls-visual-tags">
          ${diffHint ? `<span class="snap-ls-diff-tag">${diffHint}</span>` : ''}
          <span class="snap-ls-state-pill ${stateClass}">${stateLabel}</span>
        </span>
      </div>
    `;
  };

  if (isPartial) {
    return `
      <div class="snap-ls-detail">
        <div class="snap-ls-detail-head">局部方案 · 仅操纵以下 ${detail.totalCount} 个条目（其余条目保持原状）</div>
        <div class="snap-ls-visual-list">
          ${items.length ? items.map(renderRow).join('') : '<div class="snap-note">未选择任何条目</div>'}
        </div>
      </div>
    `;
  }

  const filter = activeFilter || (detail.diffCount > 0 ? 'diff' : 'on');
  const shown = filter === 'diff'
    ? items.filter(it => it.changed)
    : (filter === 'off' ? items.filter(it => !it.enabled) : items.filter(it => it.enabled));
  return `
    <div class="snap-ls-detail">
      <div class="snap-ls-visual-filters">
        <button type="button" class="snap-chip ${filter === 'diff' ? 'active' : ''}" data-ls-detail-filter="${escSid}::diff">变更差异 ${detail.diffCount}</button>
        <button type="button" class="snap-chip ${filter === 'on' ? 'active' : ''}" data-ls-detail-filter="${escSid}::on">已开 ${detail.enabledCount}</button>
        <button type="button" class="snap-chip ${filter === 'off' ? 'active' : ''}" data-ls-detail-filter="${escSid}::off">已关 ${detail.disabledCount}</button>
      </div>
      <div class="snap-ls-visual-list">
        ${shown.length
          ? shown.map(renderRow).join('')
          : `<div class="snap-note">${filter === 'diff' ? '所有条目均与当前状态一致' : '当前筛选下无条目'}</div>`}
      </div>
    </div>
  `;
}

export function renderPartialPickerRows(entries, selectedMap, query) {
  const q = query.trim().toLowerCase();
  const filtered = q ? entries.filter(entry => entry.name.toLowerCase().includes(q)) : entries;
  if (!filtered.length) return '<div class="snap-note">没有匹配的条目</div>';
  return filtered.map(e => {
    const eid = escapeHtml(e.id);
    const picked = selectedMap.has(e.id);
    const targetOn = picked ? !!selectedMap.get(e.id) : !!e.enabled;
    return `
      <div class="snap-ls-partial-row ${picked ? 'is-picked' : ''}">
        <label class="snap-ls-partial-check">
          <input type="checkbox" data-ls-partial-check="${eid}" ${picked ? 'checked' : ''} />
          <span title="${escapeHtml(e.name)}">${escapeHtml(e.name)}</span>
        </label>
        ${picked ? `
          <button type="button" class="snap-btn compact snap-ls-target-btn ${targetOn ? 'is-on' : 'is-off'}" data-ls-partial-target="${eid}" aria-pressed="${targetOn}">
            ${targetOn ? '目标：开' : '目标：关'}
          </button>
        ` : `<span class="snap-note" style="flex-shrink:0;">当前${e.enabled ? '开' : '关'}</span>`}
      </div>
    `;
  }).join('');
}

export function renderPartialPickerHtml({ entries = [], selectedMap = new Map(), query = '', editingName = '' }) {
  return `
    <div class="snap-ls-partial-builder">
      <div class="snap-ls-partial-head">
        <input type="text" class="snap-input" id="snap-ls-partial-search" spellcheck="false" placeholder="搜索要纳入的条目…" value="${escapeHtml(query)}" />
        <span class="snap-badge accent">已选 ${selectedMap.size} 条</span>
        ${selectedMap.size ? '<button type="button" class="snap-btn compact" id="snap-ls-partial-clear">清空</button>' : ''}
      </div>
      <div class="snap-note">${editingName ? `正在编辑「${escapeHtml(editingName)}」。` : ''}勾选要控制的条目，再设定目标开关。</div>
      <div class="snap-ls-partial-list">
        ${renderPartialPickerRows(entries, selectedMap, query)}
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
