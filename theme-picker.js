import { finishCleanup } from './cleanup.js';
// Searchable, paginated Liquid Glass theme picker with optional zero-invasive theme-mgr read-only metadata.
// When theme-mgr is not installed, renders a clean native theme selector with zero extra chrome or prompts.

import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';
import {
  filterAndPaginateThemes,
  getCachedThemeMgrData,
  isThemeMgrInstalled,
  loadThemeMgrData,
  openThemeMgrPanel,
} from './theme-mgr-bridge.js';
import {
  applyFrozenOrder,
  buildFrozenSessionOrder,
  getEntityFavorites,
  getEntityRecents,
  recordEntityRecent,
  renderLiveThemeCardHtml,
  toggleEntityFavorite,
} from './batch6-picker-helpers.js';

export const THEME_PICKER_PAGE_SIZE = 24;

export function openThemePickerModal(shell, {
  themes = [],
  selectedName = '',
  currentHostTheme = '',
  title = '选择酒馆主题',
  emptyLabel = '不收录主题（应用时不改当前主题）',
  themeAdapter = null,
  onSelect,
  onSyncBackground,
} = {}) {
  const host = shell?.elDrawer;
  if (!host) return;
  host.querySelector('.snap-theme-picker-overlay')?.remove();

  const adapterSource = themeAdapter?.source
    ? themeAdapter.source
    : (isThemeMgrInstalled() ? 'theme_mgr' : 'default');
  const isThemeMgr = adapterSource === 'theme_mgr' && isThemeMgrInstalled();
  const isStMate = adapterSource === 'st_mate' && !!themeAdapter?.data;
  const hasCategories = isThemeMgr || isStMate;

  let tmData = isThemeMgr ? getCachedThemeMgrData() : (isStMate ? themeAdapter.data : null);
  let query = '';
  let category = '';
  let page = 1;
  let pickedName = String(selectedName || '');
  let frozenOrder = null;

  const overlay = document.createElement('div');
  overlay.className = 'snap-theme-picker-overlay snap-bg-picker-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', title);

  const getStarredSet = () => {
    const set = new Set(getEntityFavorites('theme', themes));
    if (isThemeMgr && tmData?.themeMeta) {
      for (const [k, m] of Object.entries(tmData.themeMeta)) if (m?.starred) set.add(k);
    }
    return set;
  };

  const renderCategories = () => {
    const strip = overlay.querySelector('#snap-tp-cats');
    if (!strip) return;
    const cats = hasCategories && Array.isArray(tmData?.categories) ? tmData.categories : [];
    const starredCount = getStarredSet().size;
    if (!cats.length && !starredCount && category !== '__starred__') {
      strip.hidden = true;
      strip.innerHTML = '';
      return;
    }
    strip.hidden = false;
    strip.innerHTML = `
      <button type="button" class="snap-chip ${category === '' ? 'active' : ''}" data-tp-cat="">全部</button>
      ${(starredCount > 0 || category === '__starred__') ? `<button type="button" class="snap-chip ${category === '__starred__' ? 'active' : ''}" data-tp-cat="__starred__">${ICONS.star} 已收藏${starredCount ? ` ${starredCount}` : ''}</button>` : ''}
      ${cats.map(c => `<button type="button" class="snap-chip ${category === c ? 'active' : ''}" data-tp-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
    `;
  };

  const renderBgSyncBar = () => {
    const bar = overlay.querySelector('#snap-tp-bg-sync');
    if (!bar) return;
    if (!isThemeMgr || !pickedName || !tmData?.themeMeta?.[pickedName]?.backgroundName) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    const bgName = tmData.themeMeta[pickedName].backgroundName;
    bar.hidden = false;
    bar.innerHTML = `
      <button type="button" class="snap-btn compact soft snap-tp-sync-btn" data-tp-sync-bg="${escapeHtml(bgName)}">
        同步使用该主题绑定的背景「${escapeHtml(bgName)}」
      </button>
    `;
  };

  const renderGrid = () => {
    const grid = overlay.querySelector('#snap-tp-grid');
    const pager = overlay.querySelector('#snap-tp-pager');
    const starredSet = getStarredSet();
    if (!frozenOrder) {
      frozenOrder = buildFrozenSessionOrder(themes, {
        currentKey: pickedName || currentHostTheme,
        favoriteSet: starredSet,
        recentList: getEntityRecents('theme', themes),
      });
    }
    const orderedThemes = applyFrozenOrder(themes, frozenOrder);
    const baseList = category === '__starred__' ? orderedThemes.filter(n => starredSet.has(n)) : orderedThemes;
    const paged = filterAndPaginateThemes(baseList, hasCategories ? (tmData?.themeMeta || {}) : {}, {
      query,
      category: hasCategories && category !== '__starred__' ? category : '',
      page,
      pageSize: THEME_PICKER_PAGE_SIZE,
    });
    page = paged.page;
    if (grid) {
      grid.innerHTML = paged.items.length ? paged.items.map(({ name, meta }) => renderLiveThemeCardHtml({
        name,
        meta,
        isSel: !!(pickedName && name === pickedName),
        isHostCur: !!(currentHostTheme && name === currentHostTheme),
        mode: 'pick-theme',
        isThemeMgr,
        hasCategories,
        starred: starredSet.has(name),
        starAttr: 'data-tp-star',
        pickAttr: 'data-tp-pick',
        cardClass: 'snap-tp-card',
      })).join('') : '<div class="snap-empty" style="grid-column:1/-1;">没有匹配的酒馆主题</div>';
    }
    if (pager) {
      pager.innerHTML = paged.totalPages > 1 ? `
        <div class="snap-page-pill" role="navigation" aria-label="主题分页">
          <button type="button" class="snap-page-btn is-round" data-tp-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="上一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
          <span class="snap-page-info">${page} / ${paged.totalPages}</span>
          <button type="button" class="snap-page-btn is-round" data-tp-page="${page + 1}" ${page >= paged.totalPages ? 'disabled' : ''} aria-label="下一页"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
        </div>
      ` : '';
    }
    renderBgSyncBar();
  };

  overlay.innerHTML = `
    <div class="snap-bg-picker-sheet snap-tp-sheet">
      <div class="snap-bg-picker-head">
        <strong>${escapeHtml(title)}</strong>
        <button type="button" class="snap-icon-btn" data-tp-close="1" aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="snap-live-pick-bar">
        <button type="button" class="snap-btn compact soft" data-tp-follow-live="1">${escapeHtml(emptyLabel)}</button>
        ${isThemeMgr ? '<button type="button" class="snap-btn compact" data-tp-open-tm="1">美化管理</button>' : ''}
      </div>
      <div class="snap-input-wrap">
        <input type="text" id="snap-tp-search" spellcheck="false" placeholder="${hasCategories ? '搜索主题名、标签或作者…' : '搜索主题名称…'}" />
      </div>
      <div class="snap-chip-strip" id="snap-tp-cats" hidden></div>
      <div class="snap-tp-grid" id="snap-tp-grid"></div>
      <div class="snap-tp-bg-sync" id="snap-tp-bg-sync" hidden></div>
      <div class="snap-bg-pager" id="snap-tp-pager"></div>
    </div>
  `;

  const searchInput = overlay.querySelector('#snap-tp-search');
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
    if (t === overlay || t.closest('[data-tp-close]')) {
      closeOverlay();
      return;
    }
    if (t.closest('[data-tp-open-tm]')) {
      openThemeMgrPanel();
      return;
    }
    if (t.closest('[data-tp-follow-live]')) {
      onSelect?.('');
      closeOverlay();
      return;
    }
    const catBtn = t.closest('[data-tp-cat]');
    if (catBtn) {
      category = catBtn.dataset.tpCat || '';
      page = 1;
      renderCategories();
      renderGrid();
      return;
    }
    const pageBtn = t.closest('[data-tp-page]');
    if (pageBtn && !pageBtn.disabled) {
      page = Math.max(1, Number(pageBtn.dataset.tpPage) || 1);
      renderGrid();
      overlay.querySelector('#snap-tp-grid')?.scrollTo?.({ top: 0 });
      return;
    }
    const syncBgBtn = t.closest('[data-tp-sync-bg]');
    if (syncBgBtn) {
      const bgName = syncBgBtn.dataset.tpSyncBg || '';
      if (bgName) {
        if (pickedName) onSelect?.(pickedName);
        onSyncBackground?.({
          kind: 'global',
          name: bgName,
          path: `/backgrounds/${encodeURIComponent(bgName)}`,
        });
      }
      closeOverlay();
      return;
    }
    const starBtn = t.closest('[data-tp-star]');
    if (starBtn) {
      toggleEntityFavorite('theme', starBtn.dataset.tpStar || '');
      renderCategories();
      renderGrid();
      return;
    }
    const pickBtn = t.closest('[data-tp-pick]');
    if (pickBtn) {
      const name = pickBtn.dataset.tpPick || '';
      pickedName = name;
      recordEntityRecent('theme', name);
      onSelect?.(name);
      const hasBoundBg = isThemeMgr && !!tmData?.themeMeta?.[name]?.backgroundName;
      if (hasBoundBg) {
        renderGrid();
      } else {
        closeOverlay();
      }
    }
  });

  host.appendChild(overlay);
  renderCategories();
  renderGrid();

  if (isThemeMgr) {
    void loadThemeMgrData().then(data => {
      if (!overlay.isConnected || !data) return;
      tmData = data;
      renderCategories();
      renderGrid();
    });
  }
}
