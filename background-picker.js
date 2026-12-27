import { finishCleanup } from './cleanup.js';
// Lightweight searchable, paginated background gallery picker for 时匣 · Chrono.
// Uses lazy-loaded thumbnails (24/page) so large background folders never choke iOS WebView.

import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';

export const BG_PICKER_PAGE_SIZE = 24;

export function extractBackgroundFilename(item) {
  let raw = '';
  if (typeof item === 'string') {
    raw = item;
  } else if (item && typeof item === 'object') {
    if (typeof item.file === 'string' && item.file.trim()) raw = item.file;
    else if (typeof item.name === 'string' && item.name.trim()) raw = item.name;
    else if (typeof item.bgfile === 'string' && item.bgfile.trim()) raw = item.bgfile;
  }
  const name = raw.trim();
  if (!name || /^\[object\s+[^\]]+\]$/i.test(name)) return '';
  return name;
}

export function buildBackgroundThumbUrls(file) {
  const name = extractBackgroundFilename(file);
  if (!name) return { thumb: '', full: '' };
  const encoded = encodeURIComponent(name);
  return {
    thumb: `/thumbnail?type=bg&file=${encoded}`,
    full: `/backgrounds/${encoded}`,
  };
}

export function parseBackgroundListPayload(data) {
  const rawList = Array.isArray(data?.images)
    ? data.images
    : (Array.isArray(data) ? data : []);
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const name = extractBackgroundFilename(item);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const { thumb, full } = buildBackgroundThumbUrls(name);
    out.push({ kind: 'global', name, path: full, thumb });
  }
  return out;
}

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

  const items = parseBackgroundListPayload(backgrounds);
  let query = '';
  let page = 1;

  const overlay = document.createElement('div');
  overlay.className = 'snap-bg-picker-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', title);

  const renderGrid = () => {
    const grid = overlay.querySelector('#snap-bg-grid');
    const pager = overlay.querySelector('#snap-bg-pager');
    const paged = filterAndPaginateBackgrounds(items, query, page, BG_PICKER_PAGE_SIZE);
    page = paged.page;
    if (grid) {
      grid.innerHTML = paged.items.length ? paged.items.map(bg => {
        const nameEsc = escapeHtml(bg.name);
        const { thumb, full } = buildBackgroundThumbUrls(bg.name);
        const isSel = selectedName && bg.name === selectedName;
        return `
          <button type="button" class="snap-bg-tile ${isSel ? 'active' : ''}" data-bg-pick-name="${nameEsc}" title="${nameEsc}">
            <div class="snap-bg-tile-img">
              <img src="${escapeHtml(thumb)}" data-bg-fallback="${escapeHtml(full)}" alt="${nameEsc}" loading="lazy" decoding="async" />
            </div>
            <span class="snap-bg-tile-name">${nameEsc}</span>
          </button>
        `;
      }).join('') : '<div class="snap-empty" style="grid-column:1/-1;">没有匹配的背景图</div>';
    }
    if (pager) {
      pager.innerHTML = paged.totalPages > 1 ? `
        <div class="snap-page-pill" role="navigation" aria-label="背景分页">
          <button type="button" class="snap-page-btn is-round" data-bg-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="上一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
          <span class="snap-page-info">${page} / ${paged.totalPages}</span>
          <button type="button" class="snap-page-btn is-round" data-bg-page="${page + 1}" ${page >= paged.totalPages ? 'disabled' : ''} aria-label="下一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
        </div>
      ` : '';
    }
  };

  overlay.innerHTML = `
    <div class="snap-bg-picker-sheet">
      <div class="snap-bg-picker-head">
        <strong>${escapeHtml(title)}</strong>
        <button type="button" class="snap-icon-btn" data-bg-close="1" aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="snap-live-pick-bar">
        <button type="button" class="snap-btn compact soft" data-bg-follow-live="1">不切换背景</button>
      </div>
      <div class="snap-input-wrap">
        <input type="text" id="snap-bg-search" spellcheck="false" placeholder="搜索背景文件名…" />
      </div>
      <div class="snap-bg-grid" id="snap-bg-grid"></div>
      <div class="snap-bg-pager" id="snap-bg-pager"></div>
    </div>
  `;

  overlay.addEventListener('error', ev => {
    const img = ev.target;
    if (!img || img.tagName !== 'IMG') return;
    const fallback = img.dataset?.bgFallback;
    if (!fallback || img.dataset.bgFallbackDone === '1') return;
    img.dataset.bgFallbackDone = '1';
    img.src = fallback;
  }, true);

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

  let unregisterOverlay = () => {};
  const closeOverlay = () => {
    finishCleanup([() => unregisterOverlay(), () => clearTimeout(timer)], () => overlay.remove());
  };
  unregisterOverlay = shell?.registerOverlay?.(closeOverlay) || (() => {});

  overlay.addEventListener('click', ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('[data-bg-close]')) {
      closeOverlay();
      return;
    }
    if (t.closest('[data-bg-follow-live]')) {
      onSelect?.(null);
      closeOverlay();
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
      const found = items.find(b => b.name === name);
      if (found) onSelect?.({ kind: 'global', name: found.name, path: found.path });
      closeOverlay();
    }
  });

  host.appendChild(overlay);
  renderGrid();
}
