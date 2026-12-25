import { escapeHtml, groupWorldbooksByOrganizer } from './core.js';
import { buildCombinedCharNameMap, buildLiveCharBookMap, getOrganizerSettings } from './api.js';
import { ICONS } from './drawer.js';
import { resolveWorldbookDisplayLabel } from './worldbook-display.js';

const RECENTS_KEY = 'snapshot.worldbook-picker.recents.v1';

export function getRecentWorldbooks() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(name => typeof name === 'string').slice(0, 12) : [];
  } catch (_) {
    return [];
  }
}

export function recordRecentWorldbook(name) {
  if (!name) return;
  const recents = [name, ...getRecentWorldbooks().filter(item => item !== name)].slice(0, 12);
  try { localStorage.setItem(RECENTS_KEY, JSON.stringify(recents)); } catch (_) {}
}

function subHeadHtml(title) {
  return `<button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="返回">${ICONS.back}</button><div class="snap-sub-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>`;
}

export function renderWorldbookPickerList(shell, state, d) {
  const { filters, allItems, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned } = computePickerModel(state, d);
  const allChip = shell.elSubBody.querySelector?.('[data-bp-grp=""]');
  if (allChip) allChip.textContent = `全部 ${allItems.length}`;
  const listEl = shell.elSubBody.querySelector?.('.snap-bp-list');
  if (listEl) listEl.innerHTML = buildPickerListHtml(state, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned);
  return { filters, allItems };
}

function computePickerModel(state, d) {
  const org = getOrganizerSettings();
  const pinned = [...new Set([...(state.store.settings.pinnedWorldbooks || []), ...(Array.isArray(org?.pinnedBooks) ? org.pinnedBooks : [])])];
  const localPinned = new Set(state.store.settings.pinnedWorldbooks || []);
  const organizerPinned = new Set(Array.isArray(org?.pinnedBooks) ? org.pinnedBooks : []);
  const recent = getRecentWorldbooks();
  const charNameMap = buildCombinedCharNameMap(org);
  const grouped = groupWorldbooksByOrganizer(state.worldbooks, org, {
    pinned,
    globalBooks: state.globalWorldbooks,
    charBooks: [state.charWorldbooks?.primary, ...(state.charWorldbooks?.additional || [])].filter(Boolean),
    chatBook: state.chatWorldbook,
    charNameMap,
    liveCharBookMap: buildLiveCharBookMap(),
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
    return { ...section, items };
  }).filter(section => section.items.length);
  const displaySections = characterItems.length
    ? [{ id: '__character_books__', name: '角色世界书', items: characterItems }, ...normalSections]
    : normalSections;
  const allItems = displaySections.flatMap(section => section.items);
  const filters = [
    { id: '', name: `全部 ${allItems.length}` },
    { id: '__favorites__', name: `收藏${pinned.length ? ` ${pinned.length}` : ''}` },
    { id: '__mounted__', name: '已挂载' },
    { id: '__recent__', name: '最近使用' },
    ...(characterItems.length ? [{ id: '__character_books__', name: '角色世界书' }] : []),
    ...normalSections
      .filter(section => {
        const label = String(section.name || section.id || '').trim();
        return label !== '全部' && label !== '全部世界书';
      })
      .map(section => ({ id: section.id, name: section.name || section.id })),
  ];
  const activeFilter = d.groupFilter || '';
  const favoriteSet = new Set(pinned);
  const recentSet = new Set(recent);
  let shownSections = displaySections;
  if (activeFilter === '__favorites__' || activeFilter === '__recent__' || activeFilter === '__mounted__') {
    const allowed = activeFilter === '__favorites__' ? favoriteSet
      : activeFilter === '__recent__' ? recentSet
        : new Set([...state.globalWorldbooks, state.charWorldbooks?.primary, ...(state.charWorldbooks?.additional || []), state.chatWorldbook, state.currentPersona?.lorebook].filter(Boolean));
    const selected = allItems.filter(item => allowed.has(item.name));
    if (activeFilter === '__recent__') selected.sort((a, b) => recent.indexOf(a.name) - recent.indexOf(b.name));
    shownSections = selected.length ? [{ id: activeFilter, name: filters.find(filter => filter.id === activeFilter)?.name, items: selected }] : [];
  } else if (activeFilter) {
    shownSections = displaySections.filter(section => section.id === activeFilter);
  }
  return { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, allItems, shownSections };
}

function buildPickerListHtml(state, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned) {
  return shownSections.map(section => {
    const items = section.items || [];
    if (!items.length) return '';
    return `<section class="snap-bp-section"><div class="snap-bp-section-title">${escapeHtml(section.name || section.id)}<span class="snap-badge">${items.length}</span></div><div class="snap-bp-section-items">${items.map(item => {
      const isCur = state.activeBook === item.name;
      const isFavorite = favoriteSet.has(item.name);
      const isLocalFavorite = localPinned.has(item.name);
      const isOrganizerFavorite = organizerPinned.has(item.name);
      const favoriteAction = isOrganizerFavorite ? '' : `data-bp-favorite="${escapeHtml(item.name)}"`;
      const favoriteTitle = isOrganizerFavorite ? '已收藏 · 由分组数据维护' : (isLocalFavorite ? '取消收藏' : '收藏常用世界书');
      // Unified 2-line display: role name primary + original worldbook name subtitle (unbound shows original name).
      const display = resolveWorldbookDisplayLabel(item.name, charNameMap, 'role', org);
      const nameClass = display.isCharLabel ? 'is-bound-book' : 'is-unbound-book';
      return `<div class="snap-bp-item ${isCur ? 'is-current' : ''}"><button type="button" class="snap-bp-pick" data-bp-pick="${escapeHtml(item.name)}"><span class="snap-bp-name ${nameClass}"><span class="snap-bp-primary">${escapeHtml(display.primary || item.name)}</span>${display.subtitle ? `<small>${escapeHtml(display.subtitle)}</small>` : ''}</span>${isCur ? '<span class="snap-badge ok">当前</span>' : ''}</button><button type="button" class="snap-bp-favorite ${isFavorite ? 'is-favorite' : ''}" ${favoriteAction} ${isOrganizerFavorite ? 'disabled' : ''} title="${favoriteTitle}" aria-label="${favoriteTitle}">${isFavorite ? ICONS.starFill : ICONS.star}</button></div>`;
    }).join('')}</div></section>`;
  }).join('') || '<div class="snap-empty">没有匹配的世界书</div>';
}

export function renderWorldbookPickerSubpage(shell, state, d) {
  shell.elSubpage.classList.add('is-book-picker');
  shell.elSubHead.innerHTML = subHeadHtml('选择世界书');
  const { org, charNameMap, favoriteSet, localPinned, organizerPinned, filters, activeFilter, allItems, shownSections } = computePickerModel(state, d);

  shell.elSubBody.innerHTML = `
    <div class="snap-bp-fixed">
      <div class="snap-input-wrap">${ICONS.search}<input type="text" id="snap-bp-search" spellcheck="false" placeholder="搜索世界书或角色名…" value="${escapeHtml(d.query || '')}" /></div>
      <div class="snap-chip-strip snap-bp-filters">${filters.map(filter => `<button type="button" class="snap-chip ${activeFilter === filter.id ? 'active' : ''}" data-bp-grp="${escapeHtml(filter.id)}">${escapeHtml(filter.name)}</button>`).join('')}</div>
    </div>
    <div class="snap-bp-list">
      ${buildPickerListHtml(state, shownSections, org, charNameMap, favoriteSet, localPinned, organizerPinned)}
    </div>
  `;
  shell.elSubFoot.innerHTML = '';
  shell.elSubFoot.hidden = true;
}
