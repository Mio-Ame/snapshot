import { getEffectivePageSize } from './core.js';
import { finishCleanup } from './cleanup.js';
// Reusable Shadow DOM frosted-glass selector overlay for all long-list pickers
// (Characters, Personas, Worldbooks, Presets, Snapshots).
// Replaces native <select> dropdowns with IME-safe search, synced tag chips, and avatar cards.

import { escapeHtml, formatActionError } from './core.js';
import { bindImeSearchRoot } from './ime-search.js';
import { filterSelectorItems } from './selector-model.js';
import { DEFAULT_PAGE_SIZE, bindPaginationEvents, loadSavedPageSize, paginateList, renderPaginationBar, savePageSize } from './pagination.js';

const BACK_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
const SEARCH_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>';
const CHEVRON_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
const CHECK_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

export function renderGlassSelectTrigger({
  id = '',
  attr = '',
  valueLabel = '',
  subtitle = '',
  avatarUrl = '',
  initial = '',
  placeholder = '请选择…',
  badge = '',
  disabled = false,
  className = '',
} = {}) {
  const hasValue = !!String(valueLabel || '').trim();
  const display = hasValue ? valueLabel : placeholder;
  const idAttr = id ? `id="${escapeHtml(id)}"` : '';
  const showAvatar = !!avatarUrl || (!!initial && hasValue);
  const avatarHtml = showAvatar
    ? `<span class="snap-picker-thumb" aria-hidden="true">${escapeHtml(initial || display.slice(0, 1))}${avatarUrl ? `<img class="snap-thumb-img" src="${escapeHtml(avatarUrl)}" alt="" loading="eager" decoding="async" />` : ''}</span>`
    : '';
  return `
    <button type="button" ${idAttr} ${attr} class="snap-picker-trigger ${hasValue ? '' : 'is-empty'} ${className}" ${disabled ? 'disabled' : ''}>
      ${avatarHtml}
      <span class="snap-picker-copy">
        <span class="snap-picker-main">
          <strong>${escapeHtml(display)}</strong>
          ${badge ? `<span class="snap-badge accent">${escapeHtml(badge)}</span>` : ''}
        </span>
        ${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ''}
      </span>
      <span class="snap-picker-chev" aria-hidden="true">${CHEVRON_ICON}</span>
    </button>
  `;
}

export function createGlassSelector(shell, { signal, getPageSize } = {}) {
  let overlay = null;
  let active = null;
  let searchCtrl = null;
  let unregisterOverlay;

  function ensureOverlay() {
    if (overlay && overlay.isConnected) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'snap-selector-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.hidden = true;
    shell.elDrawer.appendChild(overlay);

    searchCtrl = bindImeSearchRoot(overlay, {
      debounceMs: 120,
      signal,
      matchInput: el => el?.id === 'snap-gs-search',
      onFilter: (_el, val) => {
        if (!active) return;
        active.query = val;
        active.page = 1;
        renderList({ scrollTop: true });
      },
    });

    bindPaginationEvents(overlay, {
      key: 'gs',
      signal,
      onPageChange: nextPage => {
        if (!active) return;
        active.page = nextPage;
        renderList({ scrollTop: true });
      },
      onPageSizeChange: nextSize => {
        if (!active) return;
        active.pageSize = nextSize;
        savePageSize('gs', nextSize);
        active.page = 1;
        renderList({ scrollTop: true });
      },
    });

    overlay.addEventListener('click', async ev => {
      if (!active) return;
      const t = ev.target;
      if (t === overlay || t.closest('#snap-gs-close')) {
        close();
        return;
      }
      const tagBtn = t.closest('[data-gs-tag]');
      if (tagBtn) {
        active.tag = tagBtn.dataset.gsTag || '';
        active.page = 1;
        overlay.querySelectorAll('[data-gs-tag]').forEach(btn => {
          btn.classList.toggle('active', (btn.dataset.gsTag || '') === active.tag);
        });
        renderList({ scrollTop: true });
        return;
      }
      const itemBtn = t.closest('[data-gs-pick]');
      if (itemBtn) {
        const pickedId = itemBtn.dataset.gsPick;
        const cb = active.onSelect;
        const item = pickedId === '__empty__' ? null : active.items.find(it => String(it.id) === pickedId);
        close();
        try {
          if (item !== undefined) await cb?.(item);
        } catch (err) {
          shell.toast?.(formatActionError('选择条目', err), 'error');
        }
      }
    }, { signal });

    return overlay;
  }

  function renderList({ scrollTop = false } = {}) {
    if (!overlay || !active) return;
    const listEl = overlay.querySelector('#snap-gs-list');
    const countEl = overlay.querySelector('#snap-gs-count');
    if (!listEl) return;

    const filtered = filterSelectorItems(active.items, {
      query: active.query,
      tag: active.tag,
    });
    if (countEl) countEl.textContent = `${filtered.length}/${active.items.length}`;

    const currentPageSize = active.pageSize || getPageSize?.() || DEFAULT_PAGE_SIZE;
    const paged = paginateList(filtered, active.page || 1, currentPageSize);
    active.page = paged.page;

    const emptyRow = active.allowEmpty && !active.query && !active.tag && paged.page === 1 ? `
      <button type="button" class="snap-selector-item ${!active.selectedId ? 'is-selected' : ''}" data-gs-pick="__empty__">
        <span class="snap-selector-copy">
          <span class="snap-selector-title"><strong>${escapeHtml(active.emptyLabel || '不选择')}</strong></span>
        </span>
        ${!active.selectedId ? `<span class="snap-selector-check" aria-hidden="true">${CHECK_ICON}</span>` : ''}
      </button>
    ` : '';

    const footEl = overlay.querySelector('#snap-gs-foot');
    if (!filtered.length && !emptyRow) {
      listEl.innerHTML = `<div class="snap-empty">${escapeHtml(active.emptySearchText || '没有匹配项')}</div>`;
      if (footEl) {
        footEl.innerHTML = '';
        footEl.hidden = true;
      }
      return;
    }

    const rowsHtml = paged.items.map(item => {
      const selected = String(item.id) === String(active.selectedId || '');
      const avatarHtml = active.showAvatar ? `
        <span class="snap-selector-avatar" aria-hidden="true">
          ${escapeHtml(item.initial || String(item.name || '?').slice(0, 1))}
          ${item.avatarUrl ? `<img class="snap-thumb-img" src="${escapeHtml(item.avatarUrl)}" alt="" loading="eager" decoding="async" />` : ''}
        </span>
      ` : '';
      const badges = (item.badges || []).map(b =>
        `<span class="snap-badge ${b.tone || ''}">${escapeHtml(b.label)}</span>`,
      ).join('');
      const tagBadges = active.showTagBadges && Array.isArray(item.tags) && item.tags.length
        ? item.tags.slice(0, 3).map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')
        : '';
      return `
        <button type="button" class="snap-selector-item ${selected ? 'is-selected' : ''} ${item.deleted ? 'is-deleted' : ''}" data-gs-pick="${escapeHtml(item.id)}">
          ${avatarHtml}
          <span class="snap-selector-copy">
            <span class="snap-selector-title">
              <strong title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</strong>
              ${badges}
              ${item.timeLabel ? `<time class="snap-selector-time">${escapeHtml(item.timeLabel)}</time>` : ''}
            </span>
            ${item.manifestHtml || ''}
            ${(item.groupLabel || item.subtitle) ? `<span class="snap-selector-meta">${item.groupLabel ? `<span class="snap-selector-group" title="${escapeHtml(item.groupLabel)}">${escapeHtml(item.groupLabel)}</span>` : ''}${item.subtitle ? `<small title="${escapeHtml(item.subtitle)}">${escapeHtml(item.subtitle)}</small>` : ''}</span>` : ''}
            ${tagBadges ? `<span class="snap-selector-tags">${tagBadges}</span>` : ''}
          </span>
          ${selected ? `<span class="snap-selector-check" aria-hidden="true">${CHECK_ICON}</span>` : ''}
        </button>
      `;
    }).join('');

    listEl.innerHTML = emptyRow + rowsHtml;
    const pagerHtml = paged.totalItems > 5 ? renderPaginationBar({
      key: 'gs',
      page: paged.page,
      totalPages: paged.totalPages,
      totalItems: paged.totalItems,
      pageSize: currentPageSize,
      showPageSize: true,
      pinned: true,
    }) : '';
    if (footEl) {
      footEl.innerHTML = pagerHtml;
      footEl.hidden = !pagerHtml;
    }
    if (scrollTop) listEl.scrollTop = 0;
  }

  function open(config = {}) {
    const el = ensureOverlay();
    if (active) close();
    unregisterOverlay = shell.registerOverlay?.(close);
    const items = Array.isArray(config.items) ? config.items : [];
    const collectedTags = Array.isArray(config.tags) && config.tags.length
      ? config.tags
      : Array.from(new Set(items.flatMap(it => it.filterTags || it.tags || [])));
    const showSearch = config.alwaysSearch !== undefined ? !!config.alwaysSearch : items.length > 10;
    const includeUngrouped = !!config.includeUngrouped && collectedTags.length > 0;

    active = {
      title: config.title || '选择',
      items,
      tags: collectedTags,
      selectedId: config.selectedId ?? '',
      placeholder: config.placeholder || '搜索名称、标签或备注…',
      showAvatar: !!config.showAvatar,
      showTagBadges: config.showTagBadges !== false,
      allowEmpty: !!config.allowEmpty,
      emptyLabel: config.emptyLabel || '不选择',
      emptySearchText: config.emptySearchText || '没有匹配项',
      onSelect: typeof config.onSelect === 'function' ? config.onSelect : null,
      query: '',
      tag: '',
      page: 1,
      pageSize: loadSavedPageSize('gs', getPageSize?.() || getEffectivePageSize(config.state)),
    };

    el.innerHTML = `
      <div class="snap-selector-sheet">
        <div class="snap-selector-head">
          <button type="button" class="snap-icon-btn" id="snap-gs-close" aria-label="关闭选择">${BACK_ICON}</button>
          <div class="snap-sub-title">${escapeHtml(active.title)}</div>
          <span class="snap-badge" id="snap-gs-count">${items.length}/${items.length}</span>
        </div>
        ${(showSearch || collectedTags.length) ? `
          <div class="snap-selector-tools">
            ${showSearch ? `
              <div class="snap-input-wrap">
                ${SEARCH_ICON}
                <input type="text" id="snap-gs-search" spellcheck="false" placeholder="${escapeHtml(active.placeholder)}" />
              </div>
            ` : ''}
            ${collectedTags.length ? `
              <div class="snap-chip-strip snap-bp-filters">
                <button type="button" class="snap-chip active" data-gs-tag="">全部</button>
                ${includeUngrouped ? '<button type="button" class="snap-chip" data-gs-tag="__ungrouped__">未分组</button>' : ''}
                ${collectedTags.map(tg => `<button type="button" class="snap-chip" data-gs-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
        <div class="snap-selector-list" id="snap-gs-list"></div>
        <div class="snap-selector-foot" id="snap-gs-foot" hidden></div>
      </div>
    `;

    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
    shell.elDrawer?.classList?.add('has-selector');
    renderList();
  }

  function close() {
    const unregister = unregisterOverlay;
    unregisterOverlay = undefined;
    active = null;
    finishCleanup([
      () => unregister?.(),
      () => searchCtrl?.cancelAll?.(),
      () => shell.elDrawer?.classList?.remove('has-selector'),
      () => { if (overlay) overlay.hidden = true; },
      () => overlay?.setAttribute('aria-hidden', 'true'),
    ], () => { if (overlay) overlay.innerHTML = ''; });
  }
  signal?.addEventListener('abort', close, { once: true });

  return {
    open,
    close,
    isOpen: () => !!active,
  };
}
