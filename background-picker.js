// Lightweight searchable, paginated background gallery picker for 时匣 · Chrono.
// Uses lazy-loaded thumbnails (24/page) so large background folders never choke iOS WebView.

import { escapeHtml } from './core.js';

export const BG_PICKER_PAGE_SIZE = 24;

export function filterAndPaginateBackgrounds(list = [], query = '', page = 1, pageSize = BG_PICKER_PAGE_SIZE) {
  const arr = Array.isArray(list) ? list : [];
  const q = String(query || '').trim().toLowerCase();
  const filtered = q
    ? arr.filter(item => String(item?.name || '').toLowerCase().includes(q))
    : arr;
  const size = Math.max(1, Math.round(Number(pageSize) || BG_PICKER_PAGE_SIZE));
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const curPage = Math.min(totalPages, Math.max(1, Math.round(Number(page) || 1)));
  const start = (curPage - 1) * size;
  return {
    items: filtered.slice(start, start + size),
    page: curPage,
    totalPages,
    totalItems,
  };
}

export function pickDefaultNonEmptyScope(counts = {}, order = ['global', 'character', 'preset']) {
  for (const key of order) {
    if (Number(counts?.[key] || 0) > 0) return key;
  }
  return order[0] || 'global';
}

export function openBackgroundPickerModal(shell, {
  backgrounds = [],
  selectedName = '',
  title = '选择酒馆背景',
  onSelect,
} = {}) {
  const host = shell?.elDrawer;
  if (!host) return;
  host.querySelector('.snap-bg-picker-overlay')?.remove();

  let query = '';
  let page = 1;

  const overlay = document.createElement('div');
  overlay.className = 'snap-bg-picker-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', title);

  const renderGrid = () => {
    const grid = overlay.querySelector('#snap-bg-grid');
    const pager = overlay.querySelector('#snap-bg-pager');
    const paged = filterAndPaginateBackgrounds(backgrounds, query, page, BG_PICKER_PAGE_SIZE);
    page = paged.page;
    if (grid) {
      grid.innerHTML = paged.items.length ? paged.items.map(bg => {
        const nameEsc = escapeHtml(bg.name);
        const path = bg.path || `/backgrounds/${encodeURIComponent(bg.name)}`;
        const isSel = selectedName && bg.name === selectedName;
        return `
          <button type="button" class="snap-bg-tile ${isSel ? 'active' : ''}" data-bg-pick-name="${nameEsc}" title="${nameEsc}">
            <div class="snap-bg-tile-img">
              <img src="${escapeHtml(path)}" alt="${nameEsc}" loading="lazy" decoding="sync" />
            </div>
            <span class="snap-bg-tile-name">${nameEsc}</span>
          </button>
        `;
      }).join('') : '<div class="snap-empty" style="grid-column:1/-1;">没有匹配的背景图</div>';
    }
    if (pager) {
      pager.innerHTML = paged.totalPages > 1 ? `
        <button type="button" class="snap-btn compact" data-bg-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
        <span class="snap-note" style="font-variant-numeric:tabular-nums;">${page} / ${paged.totalPages}</span>
        <button type="button" class="snap-btn compact" data-bg-page="${page + 1}" ${page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
      ` : '';
    }
  };

  overlay.innerHTML = `
    <div class="snap-bg-picker-sheet">
      <div class="snap-bg-picker-head">
        <strong>${escapeHtml(title)}</strong>
        <div class="snap-row" style="gap:6px;flex-wrap:nowrap;">
          <button type="button" class="snap-btn compact soft" data-bg-follow-live="1">跟随当前背景</button>
          <button type="button" class="snap-btn compact" data-bg-close="1">关闭</button>
        </div>
      </div>
      <div class="snap-input-wrap">
        <input type="text" id="snap-bg-search" spellcheck="false" placeholder="搜索背景文件名…" />
      </div>
      <div class="snap-bg-grid" id="snap-bg-grid"></div>
      <div class="snap-bg-pager" id="snap-bg-pager"></div>
    </div>
  `;

  const searchInput = overlay.querySelector('#snap-bg-search');
  let composing = false;
  let timer = null;
  const runFilter = () => {
    query = searchInput?.value || '';
    page = 1;
    renderGrid();
  };
  searchInput?.addEventListener('compositionstart', () => { composing = true; });
  searchInput?.addEventListener('compositionend', () => { composing = false; runFilter(); });
  searchInput?.addEventListener('input', () => {
    if (composing) return;
    clearTimeout(timer);
    timer = setTimeout(runFilter, 120);
  });

  overlay.addEventListener('click', ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('[data-bg-close]')) {
      overlay.remove();
      return;
    }
    if (t.closest('[data-bg-follow-live]')) {
      onSelect?.(null);
      overlay.remove();
      return;
    }
    const pageBtn = t.closest('[data-bg-page]');
    if (pageBtn && !pageBtn.disabled) {
      page = Math.max(1, Number(pageBtn.dataset.bgPage) || 1);
      renderGrid();
      overlay.querySelector('#snap-bg-grid')?.scrollTo?.({ top: 0 });
      return;
    }
    const pick = t.closest('[data-bg-pick-name]');
    if (pick) {
      const name = pick.dataset.bgPickName;
      const found = backgrounds.find(b => b.name === name);
      if (found) onSelect?.({ kind: 'global', name: found.name, path: found.path || `/backgrounds/${encodeURIComponent(found.name)}` });
      overlay.remove();
    }
  });

  host.appendChild(overlay);
  renderGrid();
}
