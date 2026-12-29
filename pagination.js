// Pure pagination helpers and minimal glass pagination bar for 时匣 · Chrono.
// Used across all long lists & selectors exceeding 24 items.

import { openGlassSelectMenu } from './glass-select-menu.js';

export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZE_OPTIONS = Object.freeze([5, 10, 15, 25, 50]);

const PAGE_SIZE_STORAGE_PREFIX = 'snapshot.page-size.v1.';

export function loadSavedPageSize(key, fallback = DEFAULT_PAGE_SIZE, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  if (!key || !storage || typeof storage.getItem !== 'function') return normalizePageSize(fallback, DEFAULT_PAGE_SIZE);
  try {
    const raw = storage.getItem(PAGE_SIZE_STORAGE_PREFIX + String(key));
    return raw ? normalizePageSize(raw, fallback) : normalizePageSize(fallback, DEFAULT_PAGE_SIZE);
  } catch (_) {
    return normalizePageSize(fallback, DEFAULT_PAGE_SIZE);
  }
}

export function savePageSize(key, size, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  const normalized = normalizePageSize(size, DEFAULT_PAGE_SIZE);
  if (!key || !storage || typeof storage.setItem !== 'function') return normalized;
  try { storage.setItem(PAGE_SIZE_STORAGE_PREFIX + String(key), String(normalized)); } catch (_) {}
  return normalized;
}

export function normalizePageSize(val, fallback = DEFAULT_PAGE_SIZE) {
  const n = Math.round(Number(val));
  if (n === 12) return 15;
  if (n === 24) return 25;
  return PAGE_SIZE_OPTIONS.includes(n) ? n : fallback;
}

export function paginateList(items, page = 1, pageSize = DEFAULT_PAGE_SIZE) {
  const arr = Array.isArray(items) ? items : [];
  const size = Math.max(1, Math.round(Number(pageSize) || DEFAULT_PAGE_SIZE));
  const totalItems = arr.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const rawPage = Math.round(Number(page) || 1);
  const clampedPage = Math.min(totalPages, Math.max(1, rawPage));
  const startIndex = (clampedPage - 1) * size;
  const endIndex = Math.min(totalItems, startIndex + size);
  return {
    items: arr.slice(startIndex, endIndex),
    page: clampedPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    hasPagination: totalItems > size,
  };
}

export function renderPaginationBar({
  key = '',
  page = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = DEFAULT_PAGE_SIZE,
  showPageSize = false,
  pinned = false,
} = {}) {
  const total = Math.max(1, Math.round(Number(totalPages) || 1));
  const itemsCount = Number(totalItems) || 0;
  const curSize = normalizePageSize(pageSize);
  const hideFloor = curSize <= 5 ? 5 : 10;
  if (itemsCount > 0 && itemsCount <= hideFloor && !showPageSize) return '';
  if (itemsCount > 0 && itemsCount <= 5) return '';
  if (!showPageSize && total <= 1) return '';
  if (showPageSize && itemsCount <= 0) return '';
  const cur = Math.min(total, Math.max(1, Math.round(Number(page) || 1)));
  const safeKey = String(key || '').replace(/"/g, '&quot;');
  const sizeHtml = showPageSize ? `
    <span class="snap-page-pill-sep" aria-hidden="true"></span>
    <button type="button" class="snap-page-size-btn snap-page-size-select" data-page-size-select="${safeKey}" data-page-size-cur="${curSize}" aria-haspopup="listbox" aria-expanded="false" aria-label="每页显示条数" title="每页显示条数">
      <span class="snap-page-size-label">${curSize}/页</span>
      <svg class="snap-page-size-chev" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
    </button>
  ` : '';
  return `
    <nav class="snap-pagination ${pinned ? 'is-pinned' : ''}" aria-label="分页导航" data-page-bar="${safeKey}">
      <div class="snap-page-pill">
        <button type="button" class="snap-page-btn is-round" data-page-nav="${safeKey}" data-page-to="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} aria-label="上一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
        <button type="button" class="snap-page-indicator" data-page-jump="${safeKey}" data-page-cur="${cur}" data-page-total="${total}" title="点击输入页码跳转（共 ${totalItems} 项）">${cur} / ${total}</button>
        <button type="button" class="snap-page-btn is-round" data-page-nav="${safeKey}" data-page-to="${cur + 1}" ${cur >= total ? 'disabled' : ''} aria-label="下一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
        ${sizeHtml}
      </div>
    </nav>
  `;
}

export function bindPaginationEvents(container, { key, onPageChange, onPageSizeChange, signal } = {}) {
  if (!container || typeof container.addEventListener !== 'function') return;
  const matchKey = targetKey => !key || targetKey === key;

  container.addEventListener('change', ev => {
    const sel = ev.target?.closest?.('[data-page-size-select]');
    if (sel && matchKey(sel.dataset.pageSizeSelect)) {
      const nextSize = normalizePageSize(sel.value);
      savePageSize(sel.dataset.pageSizeSelect, nextSize);
      onPageSizeChange?.(nextSize, sel.dataset.pageSizeSelect);
    }
  }, signal ? { signal } : undefined);

  container.addEventListener('click', ev => {
    const t = ev.target;
    const sizeTrigger = t?.closest?.('button[data-page-size-select]');
    if (sizeTrigger && matchKey(sizeTrigger.dataset.pageSizeSelect)) {
      ev.preventDefault();
      ev.stopPropagation();
      const barKey = sizeTrigger.dataset.pageSizeSelect;
      const curVal = String(sizeTrigger.dataset.pageSizeCur || DEFAULT_PAGE_SIZE);
      openGlassSelectMenu(sizeTrigger, {
        options: PAGE_SIZE_OPTIONS.map(n => ({ value: String(n), label: `${n}/页` })),
        selectedValue: curVal,
        ariaLabel: '每页显示条数',
        align: 'right',
        onSelect: val => {
          const nextSize = normalizePageSize(val);
          savePageSize(barKey, nextSize);
          onPageSizeChange?.(nextSize, barKey);
        },
      });
      return;
    }
    const sizeBtn = t?.closest?.('[data-page-size-val]');
    if (sizeBtn && matchKey(sizeBtn.dataset.pageSizeKey)) {
      const nextSize = normalizePageSize(sizeBtn.dataset.pageSizeVal);
      savePageSize(sizeBtn.dataset.pageSizeKey, nextSize);
      onPageSizeChange?.(nextSize, sizeBtn.dataset.pageSizeKey);
      return;
    }
    const navBtn = t?.closest?.('[data-page-nav]');
    if (navBtn && matchKey(navBtn.dataset.pageNav)) {
      if (navBtn.disabled) return;
      const nextPage = Math.max(1, Number(navBtn.dataset.pageTo) || 1);
      onPageChange?.(nextPage, navBtn.dataset.pageNav);
      return;
    }

    const jumpBtn = t?.closest?.('[data-page-jump]');
    if (jumpBtn && matchKey(jumpBtn.dataset.pageJump)) {
      const barKey = jumpBtn.dataset.pageJump;
      const cur = Math.max(1, Number(jumpBtn.dataset.pageCur) || 1);
      const total = Math.max(1, Number(jumpBtn.dataset.pageTotal) || 1);
      const doc = container.ownerDocument || document;
      const input = doc.createElement('input');
      input.type = 'number';
      input.min = '1';
      input.max = String(total);
      input.value = String(cur);
      input.className = 'snap-page-jump-input';
      input.setAttribute('aria-label', `输入页码 1 到 ${total}`);

      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        const parsed = Math.min(total, Math.max(1, Math.round(Number(input.value) || cur)));
        if (parsed !== cur) {
          onPageChange?.(parsed, barKey);
        } else if (input.parentNode) {
          input.replaceWith(jumpBtn);
        }
      };

      input.addEventListener('keydown', kev => {
        if (kev.key === 'Enter') {
          kev.preventDefault();
          commit();
        } else if (kev.key === 'Escape') {
          kev.preventDefault();
          kev.stopPropagation();
          committed = true;
          if (input.parentNode) input.replaceWith(jumpBtn);
        }
      });
      input.addEventListener('blur', commit);
      jumpBtn.replaceWith(input);
      input.focus?.();
      input.select?.();
    }
  }, signal ? { signal } : undefined);
}
