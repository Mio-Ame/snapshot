import { getEffectivePageSize } from './core.js';
import { escapeHtml, groupWorldbooksByOrganizer, MAX_RECENT_WORLDBOOKS } from './core.js';
import { buildCombinedCharNameMap, buildLiveCharBookMap, getEffectiveOrganizerSettings } from './api.js';
import { ICONS } from './drawer.js';
import { isInternalWorldbookName, resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { DEFAULT_PAGE_SIZE, paginateList, renderPaginationBar } from './pagination.js';

const RECENTS_KEY = 'snapshot.worldbook-picker.recents.v1';
const RECENT_WRITE_THROTTLE_MS = 5000;
let _lastRecentWrite = { name: '', ts: 0 };

const _pickerBaseCache = new WeakMap();

export function isSystemHiddenWorldbook(name) {
  return /^__.+__$/.test(String(name || '').trim()) || isInternalWorldbookName(name);
}

export function ensureWbPickerSession(state) {
  if (!state.wbPickerSession || typeof state.wbPickerSession !== 'object') {
    state.wbPickerSession = {
      filter: '',
      query: '',
      collapsedSections: null,
      groupPages: {},
      scrollTop: 0,
    };
  }
  if (!state.wbPickerSession.groupPages || typeof state.wbPickerSession.groupPages !== 'object') {
    state.wbPickerSession.groupPages = {};
  }
  return state.wbPickerSession;
}

export function syncWbPickerScroll(state, scrollTop) {
  const session = ensureWbPickerSession(state);
  session.scrollTop = Math.max(0, Number(scrollTop) || 0);
}

export function restoreWbPickerScroll(listEl, state) {
  if (!listEl) return;
  const session = ensureWbPickerSession(state);
  const targetTop = Math.max(0, Number(session.scrollTop) || 0);
  if (!targetTop) return;
  const apply = () => {
    try { listEl.scrollTop = targetTop; } catch (_) {}
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(apply);
  } else {
    apply();
  }
}

export function normalizeRecentWorldbookRecords(raw, validWorldbooks = null) {
  if (!Array.isArray(raw)) return { entries: [], mutated: false };
  const validSet = validWorldbooks
    ? new Set((Array.isArray(validWorldbooks) ? validWorldbooks : [...validWorldbooks]).map(v => String(v || '').trim()).filter(Boolean))
    : null;
  const seen = new Set();
  const entries = [];
  let mutated = false;

  for (const item of raw) {
    let name = '';
    let ts = 0;
    if (typeof item === 'string') {
      name = item.trim();
      ts = 0;
      mutated = true; // legacy string format -> upgrade lazily
    } else if (item && typeof item === 'object' && typeof item.name === 'string') {
      name = item.name.trim();
      ts = Number.isFinite(Number(item.ts)) ? Number(item.ts) : 0;
    } else {
      mutated = true;
      continue;
    }
    if (!name || isSystemHiddenWorldbook(name)) {
      mutated = true;
      continue;
    }
    if (validSet && !validSet.has(name)) {
      mutated = true;
      continue;
    }
    if (seen.has(name)) {
      mutated = true;
      continue;
    }
    seen.add(name);
    entries.push({ name, ts });
    if (entries.length >= MAX_RECENT_WORLDBOOKS) {
      if (raw.length > MAX_RECENT_WORLDBOOKS) mutated = true;
      break;
    }
  }
  return { entries, mutated };
}

export function readRecentWorldbookEntries(validWorldbooks = null) {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]');
    const { entries, mutated } = normalizeRecentWorldbookRecords(raw, validWorldbooks);
    if (mutated && validWorldbooks) {
      try { localStorage.setItem(RECENTS_KEY, JSON.stringify(entries)); } catch (_) {}
    }
    return entries;
  } catch (_) {
    return [];
  }
}

export function getRecentWorldbooks(validWorldbooks = null) {
  return readRecentWorldbookEntries(validWorldbooks).map(entry => entry.name);
}

export function recordRecentWorldbook(name, { now = Date.now(), throttleMs = RECENT_WRITE_THROTTLE_MS, validWorldbooks = null } = {}) {
  const cleanName = String(name || '').trim();
  if (!cleanName || isSystemHiddenWorldbook(cleanName)) return false;
  if (_lastRecentWrite.name === cleanName && (now - _lastRecentWrite.ts) < throttleMs) {
    return false;
  }
  const existing = readRecentWorldbookEntries(validWorldbooks);
  if (existing[0]?.name === cleanName && existing[0].ts > 0 && (now - existing[0].ts) < throttleMs) {
    _lastRecentWrite = { name: cleanName, ts: now };
    return false;
  }
  const next = [
    { name: cleanName, ts: now },
    ...existing.filter(item => item.name !== cleanName),
  ].slice(0, MAX_RECENT_WORLDBOOKS);
  _lastRecentWrite = { name: cleanName, ts: now };
  try { localStorage.setItem(RECENTS_KEY, JSON.stringify(next)); } catch (_) {}
  return true;
}

function subHeadHtml(title) {
  return `<button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="返回">${ICONS.back}</button><div class="snap-sub-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div><button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>`;
}

function hydrateDescriptorFromSession(state, d) {
  const session = ensureWbPickerSession(state);
  if (d.groupFilter === undefined) d.groupFilter = session.filter || '';
  if (d.query === undefined) d.query = session.query || '';
  if (!d.collapsedSections && session.collapsedSections && typeof session.collapsedSections === 'object') {
    d.collapsedSections = { ...session.collapsedSections };
  }
  if (!d.groupPages || typeof d.groupPages !== 'object') {
    d.groupPages = { ...(session.groupPages || {}) };
  }
  return session;
}

function persistDescriptorToSession(state, d) {
  const session = ensureWbPickerSession(state);
  session.filter = d.groupFilter || '';
  session.query = d.query || '';
  if (d.collapsedSections && typeof d.collapsedSections === 'object') {
    session.collapsedSections = { ...d.collapsedSections };
  }
  if (d.groupPages && typeof d.groupPages === 'object') {
    session.groupPages = { ...d.groupPages };
  }
}

export function renderWorldbookPickerList(shell, state, d) {
  hydrateDescriptorFromSession(state, d);
  const { filters, activeFilter, allItems, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned } = computePickerModel(state, d);
  const filtersEl = shell.elSubBody.querySelector?.('.snap-bp-filters');
  if (filtersEl) {
    filtersEl.innerHTML = filters.map(filter => `<button type="button" class="snap-chip ${activeFilter === filter.id ? 'active' : ''}" data-bp-grp="${escapeHtml(filter.id)}">${escapeHtml(filter.name)}</button>`).join('');
  } else {
    const allChip = shell.elSubBody.querySelector?.('[data-bp-grp=""]');
    if (allChip) allChip.textContent = `全部 ${allItems.length}`;
  }
  const listEl = shell.elSubBody.querySelector?.('.snap-bp-list');
  if (listEl) {
    const prevTop = listEl.scrollTop;
    listEl.innerHTML = buildPickerListHtml(state, d, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned);
    if (d._scrollPickerTop) {
      d._scrollPickerTop = false;
      listEl.scrollTop = 0;
      syncWbPickerScroll(state, 0);
    } else {
      listEl.scrollTop = prevTop;
      syncWbPickerScroll(state, listEl.scrollTop);
    }
  }
  return { filters, allItems };
}

export function computePickerModel(state, d = {}) {
  const org = getEffectiveOrganizerSettings(state.store?.settings?.ecosystem);
  const pinned = [...new Set([...(state.store?.settings?.pinnedWorldbooks || []), ...(Array.isArray(org?.pinnedBooks) ? org.pinnedBooks : [])])]
    .filter(name => !isSystemHiddenWorldbook(name));
  const localPinned = new Set((state.store?.settings?.pinnedWorldbooks || []).filter(name => !isSystemHiddenWorldbook(name)));
  const organizerPinned = new Set((Array.isArray(org?.pinnedBooks) ? org.pinnedBooks : []).filter(name => !isSystemHiddenWorldbook(name)));
  const rawBooks = Array.isArray(state.worldbooks) ? state.worldbooks : [];
  let cached = _pickerBaseCache.get(rawBooks);
  if (!cached || cached.org !== org) {
    const visibleWorldbooks = (state.worldbooks || []).filter(name => !isSystemHiddenWorldbook(name));
    cached = {
      org,
      visibleWorldbooks,
      charNameMap: buildCombinedCharNameMap(org),
      liveCharBookMap: buildLiveCharBookMap(),
    };
    _pickerBaseCache.set(rawBooks, cached);
  }
  const { visibleWorldbooks, charNameMap, liveCharBookMap } = cached;
  const recent = getRecentWorldbooks(visibleWorldbooks);
  const grouped = groupWorldbooksByOrganizer(visibleWorldbooks, org, {
    pinned,
    globalBooks: (state.globalWorldbooks || []).filter(name => !isSystemHiddenWorldbook(name)),
    charBooks: [state.charWorldbooks?.primary, ...(state.charWorldbooks?.additional || [])].filter(name => name && !isSystemHiddenWorldbook(name)),
    chatBook: isSystemHiddenWorldbook(state.chatWorldbook) ? '' : state.chatWorldbook,
    charNameMap,
    liveCharBookMap,
    search: d.query || '',
  });
  const sections = (grouped.sections || []).filter(section => section.id !== '__pinned__').map(section => ({ ...section, items: [...(section.items || [])] }));
  const charBookNames = new Set(charNameMap.keys());
  const characterItems = [];
  const normalSections = sections.map(section => {
    const items = [];
    for (const item of section.items) {
      if (charBookNames.has(item.name)) characterItems.push({ ...item, charNames: charNameMap.get(item.name) || [] });
      else items.push(item);
    }
    const rawName = String(section.name || section.id || '').trim();
    const renamed = (rawName === '全部世界书' || rawName === '全部') && characterItems.length >= 0 ? '其他世界书' : section.name;
    return { ...section, name: renamed, items };
  }).filter(section => section.items.length);

  const baseSections = characterItems.length
    ? [{ id: '__character_books__', name: '角色世界书', items: characterItems }, ...normalSections]
    : normalSections;
  const allItems = baseSections.flatMap(section => section.items);

  const favoriteSet = new Set(pinned);
  const recentSet = new Set(recent);
  const mountedSet = new Set([
    ...(Array.isArray(state.globalWorldbooks) ? state.globalWorldbooks : []),
    state.charWorldbooks?.primary,
    ...(Array.isArray(state.charWorldbooks?.additional) ? state.charWorldbooks.additional : []),
    state.chatWorldbook,
    state.currentPersona?.lorebook,
  ].filter(name => name && !isSystemHiddenWorldbook(name)));

  const mountedItems = allItems.filter(item => mountedSet.has(item.name));
  const favoriteItems = allItems.filter(item => favoriteSet.has(item.name));

  const displaySections = [
    ...(mountedItems.length ? [{ id: '__mounted__', name: '已挂载', items: mountedItems }] : []),
    ...(favoriteItems.length ? [{ id: '__favorites__', name: '已收藏', items: favoriteItems }] : []),
    ...baseSections,
  ];

  const filters = [
    { id: '', name: `全部 ${allItems.length}` },
    { id: '__mounted__', name: `已挂载${mountedItems.length ? ` ${mountedItems.length}` : ''}` },
    { id: '__favorites__', name: `已收藏${favoriteItems.length ? ` ${favoriteItems.length}` : ''}` },
    { id: '__recent__', name: '最近使用' },
    ...(characterItems.length ? [{ id: '__character_books__', name: '角色世界书' }] : []),
    ...normalSections
      .filter(section => {
        const label = String(section.name || section.id || '').trim();
        return label !== '全部' && label !== '全部世界书';
      })
      .map(section => ({ id: section.id, name: section.name || section.id })),
  ];
  const validFilterIds = new Set(filters.map(filter => filter.id));
  const activeFilter = validFilterIds.has(d.groupFilter || '') ? (d.groupFilter || '') : '';
  d.groupFilter = activeFilter;

  let shownSections = displaySections;
  if (activeFilter === '__favorites__' || activeFilter === '__recent__' || activeFilter === '__mounted__') {
    const selected = activeFilter === '__favorites__'
      ? favoriteItems
      : activeFilter === '__mounted__'
        ? mountedItems
        : allItems.filter(item => recentSet.has(item.name)).sort((a, b) => recent.indexOf(a.name) - recent.indexOf(b.name));
    const filterLabel = activeFilter === '__favorites__' ? '已收藏' : activeFilter === '__mounted__' ? '已挂载' : '最近使用';
    shownSections = selected.length ? [{ id: activeFilter, name: filterLabel, items: selected }] : [];
  } else if (activeFilter) {
    shownSections = baseSections.filter(section => section.id === activeFilter);
  }
  return { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, allItems, displaySections, shownSections };
}

export function buildPickerListHtml(state, d, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned) {
  const nonEmptySections = (shownSections || []).filter(sec => sec.items?.length);
  if (!nonEmptySections.length) return '<div class="snap-empty">没有匹配的世界书</div>';

  if (!d.collapsedSections || typeof d.collapsedSections !== 'object') {
    d.collapsedSections = {};
    // Default-expand only the first non-empty group so the picker never opens mostly blank
    let firstExpanded = false;
    for (const sec of nonEmptySections) {
      if (!firstExpanded) {
        d.collapsedSections[sec.id] = false;
        firstExpanded = true;
      } else {
        d.collapsedSections[sec.id] = true;
      }
    }
  }
  if (!d.groupPages || typeof d.groupPages !== 'object') d.groupPages = {};

  const collapsedMap = d.collapsedSections;
  if (d.groupFilter && nonEmptySections.length === 1 && collapsedMap[nonEmptySections[0].id] === undefined) {
    collapsedMap[nonEmptySections[0].id] = false;
  }
  const pageSize = getEffectivePageSize(state) || DEFAULT_PAGE_SIZE;

  const sectionsHtml = nonEmptySections.map(section => {
    const items = section.items || [];
    const sidRaw = section.id;
    const sid = escapeHtml(sidRaw);
    const isCollapsed = !!collapsedMap[sidRaw];

    let bodyHtml = '';
    if (!isCollapsed) {
      const paged = paginateList(items, d.groupPages[sidRaw] || 1, pageSize);
      d.groupPages[sidRaw] = paged.page;
      const itemsHtml = `<div class="snap-bp-section-items">${paged.items.map(item => {
        const isCur = state.activeBook === item.name;
        const isFavorite = favoriteSet.has(item.name);
        const isLocalFavorite = localPinned.has(item.name);
        const isOrganizerFavorite = organizerPinned.has(item.name);
        const favoriteAction = isOrganizerFavorite ? '' : `data-bp-favorite="${escapeHtml(item.name)}"`;
        const favoriteTitle = isOrganizerFavorite ? '已收藏 · 由分组数据维护' : (isLocalFavorite ? '取消收藏' : '收藏常用世界书');
        const display = resolveWorldbookDisplayLabel(item.name, charNameMap, 'role', org);
        const nameClass = display.isCharLabel ? 'is-bound-book' : 'is-unbound-book';
        return `<div class="snap-bp-item ${isCur ? 'is-current' : ''}"><button type="button" class="snap-bp-pick" data-bp-pick="${escapeHtml(item.name)}"><span class="snap-bp-name ${nameClass}"><span class="snap-bp-primary">${escapeHtml(display.primary || item.name)}</span>${display.subtitle ? `<small>${escapeHtml(display.subtitle)}</small>` : ''}</span>${isCur ? '<span class="snap-badge ok">当前</span>' : ''}</button><button type="button" class="snap-bp-favorite ${isFavorite ? 'is-favorite' : ''}" ${favoriteAction} ${isOrganizerFavorite ? 'disabled' : ''} title="${favoriteTitle}" aria-label="${favoriteTitle}">${isFavorite ? ICONS.starFill : ICONS.star}</button></div>`;
      }).join('')}</div>`;
      const pagerBar = paged.totalPages > 1
        ? `<div class="snap-bp-section-pager">${renderPaginationBar({
          key: `bp-grp::${sidRaw}`,
          page: paged.page,
          totalPages: paged.totalPages,
          totalItems: paged.totalItems,
          pageSize,
          showPageSize: true,
        })}</div>`
        : '';
      bodyHtml = itemsHtml + pagerBar;
    }

    return `<section class="snap-bp-section snap-group-box ${isCollapsed ? 'is-collapsed' : 'is-expanded'}" data-bp-section="${sid}"><button type="button" class="snap-bp-section-title ${isCollapsed ? 'is-collapsed' : 'is-expanded'}" data-bp-section-fold="${sid}" aria-expanded="${!isCollapsed}"><span class="snap-bp-sec-chev" aria-hidden="true">${ICONS.chevron}</span><span class="snap-bp-sec-ico" aria-hidden="true">${ICONS.folder || ICONS.book}</span><span class="snap-bp-sec-name">${escapeHtml(section.name || section.id)}</span><span class="snap-badge snap-bp-sec-count">${items.length} 本</span></button>${bodyHtml}</section>`;
  }).join('');

  persistDescriptorToSession(state, d);
  return sectionsHtml;
}

export function buildInlineWorldbookPickerHtml(state) {
  const session = ensureWbPickerSession(state);
  const d = {
    query: session.query || '',
    groupFilter: session.filter || '',
    collapsedSections: session.collapsedSections ? { ...session.collapsedSections } : null,
    groupPages: { ...(session.groupPages || {}) },
  };
  const { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, shownSections } = computePickerModel(state, d);
  const listHtml = buildPickerListHtml(state, d, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned);
  return `
    <div class="snap-wb-picker-backdrop" data-action="close-wb-picker" aria-hidden="true"></div>
    <div class="snap-wb-picker-dropdown" id="snap-wb-picker-dropdown" role="dialog" aria-label="选择世界书">
      <div class="snap-bp-fixed snap-wb-picker-fixed">
        <div class="snap-input-wrap">${ICONS.search}<input type="text" id="snap-bp-inline-search" spellcheck="false" placeholder="搜索世界书或角色名…" value="${escapeHtml(d.query || '')}" /></div>
        <div class="snap-chip-strip snap-bp-filters">${filters.map(filter => `<button type="button" class="snap-chip ${activeFilter === filter.id ? 'active' : ''}" data-bp-grp="${escapeHtml(filter.id)}">${escapeHtml(filter.name)}</button>`).join('')}</div>
      </div>
      <div class="snap-bp-list snap-wb-picker-list" id="snap-wb-picker-list">
        ${listHtml}
      </div>
    </div>
  `;
}

export function positionWorldbookPickerOverlay(shell) {
  const dropdown = shell.elOverlayRoot?.querySelector?.('#snap-wb-picker-dropdown');
  const btn = shell.elToolbar?.querySelector?.('#snap-book-picker-btn');
  if (!dropdown || !btn || typeof btn.getBoundingClientRect !== 'function') return;
  const r = btn.getBoundingClientRect();
  const dr = shell.elDrawer?.getBoundingClientRect?.();
  if (!r.width && !r.height) return;
  const vw = window.visualViewport?.width || window.innerWidth || 1024;
  const vh = window.visualViewport?.height || window.innerHeight || 768;
  const left = Math.max(8, Math.min(dr ? dr.left + 12 : r.left, vw - 296));
  const width = Math.min(Math.max(280, (dr ? dr.width - 24 : r.width)), vw - left - 8);
  const top = Math.min(r.bottom + 6, Math.max(12, vh - 220));
  dropdown.classList.add('is-portal');
  dropdown.style.setProperty('--wb-drop-top', `${Math.round(top)}px`);
  dropdown.style.setProperty('--wb-drop-left', `${Math.round(left)}px`);
  dropdown.style.setProperty('--wb-drop-width', `${Math.round(width)}px`);
}

export function renderInlineWorldbookPickerList(shell, state, { resetScroll = false } = {}) {
  const dropdown = shell.elOverlayRoot?.querySelector?.('#snap-wb-picker-dropdown')
    || shell.elToolbar?.querySelector?.('#snap-wb-picker-dropdown');
  if (!dropdown) return;
  const session = ensureWbPickerSession(state);
  const d = {
    query: session.query || '',
    groupFilter: session.filter || '',
    collapsedSections: session.collapsedSections ? { ...session.collapsedSections } : null,
    groupPages: { ...(session.groupPages || {}) },
  };
  const { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, shownSections } = computePickerModel(state, d);
  const filtersEl = dropdown.querySelector('.snap-bp-filters');
  if (filtersEl) {
    filtersEl.innerHTML = filters.map(filter => `<button type="button" class="snap-chip ${activeFilter === filter.id ? 'active' : ''}" data-bp-grp="${escapeHtml(filter.id)}">${escapeHtml(filter.name)}</button>`).join('');
  }
  const listEl = dropdown.querySelector('.snap-bp-list');
  if (listEl) {
    const prevTop = listEl.scrollTop;
    listEl.innerHTML = buildPickerListHtml(state, d, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned);
    if (resetScroll) {
      listEl.scrollTop = 0;
      syncWbPickerScroll(state, 0);
    } else {
      listEl.scrollTop = prevTop;
      syncWbPickerScroll(state, listEl.scrollTop);
    }
  }
}

export function renderWorldbookPickerSubpage(shell, state, d) {
  hydrateDescriptorFromSession(state, d);
  shell.elSubpage.classList.add('is-book-picker');
  shell.elSubHead.innerHTML = subHeadHtml('选择世界书');
  const { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, shownSections } = computePickerModel(state, d);

  shell.elSubBody.innerHTML = `
    <div class="snap-bp-fixed">
      <div class="snap-input-wrap">${ICONS.search}<input type="text" id="snap-bp-search" spellcheck="false" placeholder="搜索世界书或角色名…" value="${escapeHtml(d.query || '')}" /></div>
      <div class="snap-chip-strip snap-bp-filters">${filters.map(filter => `<button type="button" class="snap-chip ${activeFilter === filter.id ? 'active' : ''}" data-bp-grp="${escapeHtml(filter.id)}">${escapeHtml(filter.name)}</button>`).join('')}</div>
    </div>
    <div class="snap-bp-list">
      ${buildPickerListHtml(state, d, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned)}
    </div>
  `;
  const listEl = shell.elSubBody.querySelector?.('.snap-bp-list');
  if (listEl) {
    listEl.addEventListener?.('scroll', () => syncWbPickerScroll(state, listEl.scrollTop), { passive: true });
    restoreWbPickerScroll(listEl, state);
  }
  shell.elSubFoot.innerHTML = '';
  shell.elSubFoot.hidden = true;
}
