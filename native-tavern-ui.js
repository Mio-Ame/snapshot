// Native SillyTavern UI integration for 时匣 · Chrono:
// 1. Single-line Chrono User version bar (replaces old 3 stacked buttons)
// 2. Native User tag filter bar synced from Chrono personaTags
// 3. Isolated native Char category bar (NEVER writes to ST native tags / tag_map)
//
// Pure filtering helpers are DOM- & host-free for Node ESM unit testing.

import { escapeHtml } from './core.js';

export const NATIVE_VER_BAR_ID = 'snapshot-native-persona-bar';
export const NATIVE_USER_TAGS_ID = 'chrono-native-user-tags';
export const NATIVE_USER_FILTER_LIST_ID = 'chrono-native-user-filter-list';
export const NATIVE_CHAR_TAGS_ID = 'chrono-native-char-tags';
export const NATIVE_CHAR_FILTER_LIST_ID = 'chrono-native-char-filter-list';

export const NATIVE_CHAR_FILTER_PAGE_SIZE = 50;

export function filterCharactersForNativeBar(chars = [], charMeta = {}, activeTag = '') {
  if (!Array.isArray(chars)) return [];
  const tag = String(activeTag || '');
  if (!tag) return chars;
  return chars.filter(ch => ch && matchesNativeCharTag(ch.id, charMeta, tag));
}

export function paginateNativeCharList(items = [], page = 1, pageSize = NATIVE_CHAR_FILTER_PAGE_SIZE) {
  const arr = Array.isArray(items) ? items : [];
  const size = Math.max(1, Math.round(Number(pageSize) || NATIVE_CHAR_FILTER_PAGE_SIZE));
  const totalItems = arr.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const clampedPage = Math.min(totalPages, Math.max(1, Math.round(Number(page) || 1)));
  const start = (clampedPage - 1) * size;
  return {
    items: arr.slice(start, start + size),
    page: clampedPage,
    totalPages,
    totalItems,
  };
}

export function filterPersonasForNativeBar(personas = [], personaMeta = {}, activeTag = '') {
  if (!Array.isArray(personas)) return [];
  const tag = String(activeTag || '');
  if (!tag) return personas;
  return personas.filter(p => p && matchesNativePersonaTag(p.avatar_id, personaMeta, tag));
}

export function matchesNativePersonaTag(avatarId, personaMeta = {}, activeTag = '') {
  const tag = String(activeTag || '');
  if (!tag) return true;
  const meta = personaMeta && typeof personaMeta === 'object' ? personaMeta[avatarId] : null;
  const tags = Array.isArray(meta?.tags) ? meta.tags : [];
  if (tag === '__uncategorized__') return tags.length === 0;
  return tags.includes(tag);
}

export function matchesNativeCharTag(charId, charMeta = {}, activeTag = '') {
  const tag = String(activeTag || '');
  if (!tag) return true;
  const meta = charMeta && typeof charMeta === 'object' ? charMeta[charId] : null;
  const tags = Array.isArray(meta?.tags) ? meta.tags : [];
  const series = String(meta?.series || '').trim();
  if (tag === '__ungrouped__') return tags.length === 0 && !series;
  return tags.includes(tag) || (!!series && series === tag);
}

export function collectNativeCharCategories(charTags = [], charMeta = {}) {
  const set = new Set();
  if (Array.isArray(charTags)) {
    charTags.forEach(t => {
      const clean = String(t || '').trim();
      if (clean) set.add(clean);
    });
  }
  if (charMeta && typeof charMeta === 'object') {
    Object.values(charMeta).forEach(meta => {
      if (!meta || typeof meta !== 'object') return;
      const series = String(meta.series || '').trim();
      if (series) set.add(series);
      if (Array.isArray(meta.tags)) {
        meta.tags.forEach(t => {
          const clean = String(t || '').trim();
          if (clean) set.add(clean);
        });
      }
    });
  }
  return Array.from(set);
}

export function createNativeTavernUiController({
  isEnabled,
  isCharBarEnabled,
  isUserTagBarEnabled,
  isPersonaBarEnabled,
  getStore,
  getCurrentPersona,
  getPersonas,
  getCharacters,
  onSwitchVersion,
  onOpenUserTab,
  onSelectPersona,
  onSelectCharacter,
  signal,
} = {}) {
  let activeUserTag = '';
  let activeCharTag = '';
  let activeCharPage = 1;
  let userObs = null;
  let userObsRoot = null;
  let charObs = null;
  let charObsRoot = null;
  let userFilterTimer = null;
  let charFilterTimer = null;

  const isCharOn = () => typeof isCharBarEnabled === 'function'
    ? !!isCharBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isUserTagOn = () => typeof isUserTagBarEnabled === 'function'
    ? !!isUserTagBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isPersonaOn = () => typeof isPersonaBarEnabled === 'function'
    ? !!isPersonaBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);

  function removeUserFilterList() {
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_USER_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('user_avatar_block');
    nativeList?.classList?.remove('chrono-native-hidden');
  }

  function applyUserFilter() {
    if (typeof document === 'undefined') return;
    const nativeList = document.getElementById('user_avatar_block');
    if (!nativeList) return;
    if (!activeUserTag) {
      removeUserFilterList();
      return;
    }
    const store = getStore?.();
    const meta = store?.personaMeta || {};
    const allPersonas = typeof getPersonas === 'function' ? (getPersonas() || []) : [];
    const curAvatarId = getCurrentPersona?.()?.avatar_id || '';
    const matched = filterPersonasForNativeBar(allPersonas, meta, activeUserTag);

    nativeList.classList.add('chrono-native-hidden');

    let filterList = document.getElementById(NATIVE_USER_FILTER_LIST_ID);
    if (!filterList || filterList.previousElementSibling !== nativeList) {
      filterList?.remove();
      filterList = document.createElement('div');
      filterList.id = NATIVE_USER_FILTER_LIST_ID;
      filterList.className = 'chrono-native-user-filter-list';
      filterList.setAttribute('aria-label', 'Chrono User 标签筛选结果');
      filterList.addEventListener('click', ev => {
        const card = ev.target?.closest?.('[data-chrono-avatar-id]');
        if (!card) return;
        ev.stopPropagation();
        const aid = card.getAttribute('data-chrono-avatar-id') || '';
        if (aid && typeof onSelectPersona === 'function') {
          onSelectPersona(aid);
        }
      }, { signal });
      nativeList.insertAdjacentElement('afterend', filterList);
    }

    if (!matched.length) {
      filterList.innerHTML = '<div class="chrono-native-char-empty">该标签下暂无 User 人设</div>';
      return;
    }

    // Reuse SillyTavern native .avatar-container structure so third-party themes apply 100%.
    filterList.innerHTML = matched.map(p => {
      const aid = String(p.avatar_id || '');
      const src = aid ? `/User Avatars/${encodeURIComponent(aid)}` : '';
      const nameEsc = escapeHtml(p.name || aid);
      const desc = String(p.description || '').replace(/\s+/g, ' ').trim();
      const descEsc = escapeHtml(desc || '[没有用户设定描述]');
      const isSelected = aid && aid === curAvatarId;
      return `
        <div class="avatar-container ${isSelected ? 'selected' : ''}" data-avatar-id="${escapeHtml(aid)}" data-chrono-avatar-id="${escapeHtml(aid)}" title="${nameEsc}">
          <div class="avatar">
            ${src ? `<img src="${src}" alt="${nameEsc}" loading="lazy" decoding="sync" />` : ''}
          </div>
          <div class="ch_additional_info">
            <div class="ch_name">${nameEsc}</div>
            <div class="persona_description">${descEsc}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function removeCharFilterList() {
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_CHAR_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('rm_print_characters_block');
    nativeList?.classList?.remove('chrono-native-hidden');
  }

  function applyCharFilter() {
    if (typeof document === 'undefined') return;
    const nativeList = document.getElementById('rm_print_characters_block');
    if (!nativeList) return;
    if (!activeCharTag) {
      removeCharFilterList();
      return;
    }
    const store = getStore?.();
    const meta = store?.charMeta || {};
    const allChars = typeof getCharacters === 'function' ? (getCharacters() || []) : [];
    const matched = filterCharactersForNativeBar(allChars, meta, activeCharTag);

    nativeList.classList.add('chrono-native-hidden');

    let filterList = document.getElementById(NATIVE_CHAR_FILTER_LIST_ID);
    if (!filterList || filterList.previousElementSibling !== nativeList) {
      filterList?.remove();
      filterList = document.createElement('div');
      filterList.id = NATIVE_CHAR_FILTER_LIST_ID;
      filterList.className = 'chrono-native-char-filter-list';
      filterList.setAttribute('aria-label', 'Chrono 分类筛选结果');
      filterList.addEventListener('click', ev => {
        const pageBtn = ev.target?.closest?.('[data-chrono-cpage]');
        if (pageBtn) {
          ev.stopPropagation();
          if (pageBtn.disabled) return;
          activeCharPage = Math.max(1, Number(pageBtn.getAttribute('data-chrono-cpage')) || 1);
          applyCharFilter();
          filterList.scrollIntoView?.({ block: 'nearest' });
          return;
        }
        const card = ev.target?.closest?.('[data-chrono-char-avatar],[data-chrono-char-id]');
        if (!card) return;
        ev.stopPropagation();
        const avatar = card.getAttribute('data-chrono-char-avatar') || '';
        const cid = card.getAttribute('data-chrono-char-id') || '';
        if ((avatar || cid) && typeof onSelectCharacter === 'function') {
          onSelectCharacter(avatar || cid, cid);
        }
      }, { signal });
      nativeList.insertAdjacentElement('afterend', filterList);
    }

    if (!matched.length) {
      filterList.innerHTML = '<div class="chrono-native-char-empty">该分类下暂无角色卡</div>';
      return;
    }

    const paged = paginateNativeCharList(matched, activeCharPage, NATIVE_CHAR_FILTER_PAGE_SIZE);
    activeCharPage = paged.page;

    const rowsHtml = paged.items.map(ch => {
      const avFile = String(ch.avatar || '');
      const src = avFile ? `/thumbnail?type=avatar&file=${encodeURIComponent(avFile)}` : '';
      const nameEsc = escapeHtml(ch.name || avFile);
      const cidEsc = escapeHtml(ch.id);
      const avEsc = escapeHtml(avFile);
      const m = meta[ch.id] || {};
      const subParts = [];
      if (m.series) subParts.push(m.series);
      if (m.versionLabel) subParts.push(m.versionLabel);
      if (Array.isArray(m.tags) && m.tags.length) subParts.push(m.tags.slice(0, 2).join(' · '));
      else if (ch.primaryWorldbook) subParts.push(ch.primaryWorldbook);
      const subText = subParts.join(' · ');
      return `
        <div class="chrono-native-char-row" role="button" tabindex="0" data-chrono-char-avatar="${avEsc}" data-chrono-char-id="${cidEsc}" title="${nameEsc}">
          <div class="chrono-native-char-avatar">
            ${src ? `<img src="${src}" alt="${nameEsc}" loading="lazy" decoding="sync" />` : `<span>${escapeHtml((ch.name || '?').slice(0, 1))}</span>`}
          </div>
          <div class="chrono-native-char-info">
            <div class="chrono-native-char-name">${nameEsc}</div>
            ${subText ? `<div class="chrono-native-char-sub">${escapeHtml(subText)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const pagerHtml = paged.totalPages > 1 ? `
      <div class="chrono-native-pager" aria-label="Chrono 分类结果分页">
        <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page - 1}" ${paged.page <= 1 ? 'disabled' : ''}>上一页</button>
        <span class="chrono-native-pager-info">${paged.page} / ${paged.totalPages}</span>
        <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page + 1}" ${paged.page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
      </div>
    ` : '';

    filterList.innerHTML = rowsHtml + pagerHtml;
  }

  function clearAllHiddenClasses() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.chrono-native-hidden').forEach(el => {
      el.classList.remove('chrono-native-hidden');
    });
  }



  function ensureUserObserver() {
    if (typeof MutationObserver !== 'function') return;
    const root = document.getElementById('user_avatar_block');
    if (!root || (userObs && userObsRoot === root)) return;
    if (userObs) userObs.disconnect();
    userObs = new MutationObserver(() => {
      if (!activeUserTag) return;
      if (userFilterTimer) clearTimeout(userFilterTimer);
      userFilterTimer = setTimeout(() => {
        userFilterTimer = null;
        applyUserFilter();
      }, 60);
    });
    userObs.observe(root, { childList: true });
    userObsRoot = root;
  }

  function ensureCharObserver() {
    if (typeof MutationObserver !== 'function') return;
    const root = document.getElementById('rm_print_characters_block');
    if (!root || (charObs && charObsRoot === root)) return;
    if (charObs) charObs.disconnect();
    charObs = new MutationObserver(() => {
      if (!activeCharTag) return;
      if (charFilterTimer) clearTimeout(charFilterTimer);
      charFilterTimer = setTimeout(() => {
        charFilterTimer = null;
        applyCharFilter();
      }, 60);
    });
    charObs.observe(root, { childList: true });
    charObsRoot = root;
  }

  function syncVersionBar() {
    const existing = document.getElementById(NATIVE_VER_BAR_ID);
    const block = document.querySelector('#persona_management .persona_controls_buttons_block')
      || document.querySelector('.persona_controls_buttons_block');
    if (!block) {
      existing?.remove();
      return;
    }
    const store = getStore?.();
    const curP = getCurrentPersona?.();
    const versions = curP ? (store?.personaVersions?.[curP.avatar_id] || []) : [];
    if (!curP || !versions.length) {
      existing?.remove();
      return;
    }
    let bar = existing;
    if (!bar || bar.previousElementSibling !== block) {
      existing?.remove();
      bar = document.createElement('div');
      bar.id = NATIVE_VER_BAR_ID;
      bar.className = 'chrono-native-ver-bar';
      const stop = ev => ev.stopPropagation();
      bar.addEventListener('mousedown', stop, { signal });
      bar.addEventListener('pointerdown', stop, { signal });
      bar.addEventListener('touchstart', stop, { signal, passive: true });
      bar.addEventListener('change', async ev => {
        ev.stopPropagation();
        if (ev.target?.id === 'snap-native-ver-sel') {
          const vid = ev.target.value;
          if (vid && typeof onSwitchVersion === 'function') {
            await onSwitchVersion(vid);
          }
        }
      }, { signal });
      bar.addEventListener('click', ev => {
        ev.stopPropagation();
        if (ev.target.closest?.('#chrono-native-open-user-btn')) {
          onOpenUserTab?.();
        }
      }, { signal });
      block.insertAdjacentElement('afterend', bar);
    }

    const matched = versions.find(v =>
      String(v.description || '') === String(curP.description || '')
      && (!v.displayName || v.displayName === curP.name),
    );
    bar.innerHTML = `
      <span class="chrono-native-label">Chrono 版本</span>
      <select class="chrono-native-select" id="snap-native-ver-sel" aria-label="Chrono 版本切换">
        ${!matched ? '<option value="" selected disabled>选择版本…</option>' : ''}
        ${versions.map(v => `<option value="${escapeHtml(v.id)}" ${matched && matched.id === v.id ? 'selected' : ''}>${escapeHtml(v.name)}${v.displayName ? ` · ${escapeHtml(v.displayName)}` : ''}</option>`).join('')}
      </select>
      <button type="button" class="menu_button chrono-native-action" id="chrono-native-open-user-btn">版本管理</button>
    `;
  }

  function syncUserTagBar() {
    const existing = document.getElementById(NATIVE_USER_TAGS_ID);
    const listEl = document.getElementById('user_avatar_block');
    const store = getStore?.();
    const tags = Array.isArray(store?.personaTags) ? store.personaTags : [];
    if (!listEl || !tags.length) {
      existing?.remove();
      activeUserTag = '';
      applyUserFilter();
      return;
    }
    if (activeUserTag && activeUserTag !== '__uncategorized__' && !tags.includes(activeUserTag)) {
      activeUserTag = '';
    }
    let bar = existing;
    if (!bar || bar.nextElementSibling !== listEl) {
      existing?.remove();
      bar = document.createElement('div');
      bar.id = NATIVE_USER_TAGS_ID;
      bar.className = 'chrono-native-tag-bar';
      bar.setAttribute('aria-label', 'Chrono User 标签筛选');
      const stop = ev => ev.stopPropagation();
      bar.addEventListener('mousedown', stop, { signal });
      bar.addEventListener('pointerdown', stop, { signal });
      bar.addEventListener('click', ev => {
        ev.stopPropagation();
        const btn = ev.target.closest?.('[data-chrono-utag]');
        if (!btn) return;
        activeUserTag = btn.dataset.chronoUtag || '';
        bar.querySelectorAll('[data-chrono-utag]').forEach(el => {
          el.classList.toggle('is-active', (el.dataset.chronoUtag || '') === activeUserTag);
        });
        applyUserFilter();
      }, { signal });
      listEl.insertAdjacentElement('beforebegin', bar);
    }

    bar.innerHTML = `
      <span class="chrono-native-tag-badge">Chrono 标签</span>
      <button type="button" class="tag menu_button chrono-native-pill ${activeUserTag === '' ? 'is-active' : ''}" data-chrono-utag="">全部</button>
      <button type="button" class="tag menu_button chrono-native-pill ${activeUserTag === '__uncategorized__' ? 'is-active' : ''}" data-chrono-utag="__uncategorized__">未分类</button>
      ${tags.map(tg => `<button type="button" class="tag menu_button chrono-native-pill ${activeUserTag === tg ? 'is-active' : ''}" data-chrono-utag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    `;
    ensureUserObserver();
    applyUserFilter();
  }

  function syncCharTagBar() {
    const existing = document.getElementById(NATIVE_CHAR_TAGS_ID);
    const listEl = document.getElementById('rm_print_characters_block');
    const store = getStore?.();
    const categories = collectNativeCharCategories(store?.charTags, store?.charMeta);
    if (!listEl || !categories.length) {
      existing?.remove();
      activeCharTag = '';
      applyCharFilter();
      return;
    }
    if (activeCharTag && activeCharTag !== '__ungrouped__' && !categories.includes(activeCharTag)) {
      activeCharTag = '';
    }
    let bar = existing;
    if (!bar || bar.nextElementSibling !== listEl) {
      existing?.remove();
      bar = document.createElement('div');
      bar.id = NATIVE_CHAR_TAGS_ID;
      bar.className = 'chrono-native-tag-bar is-char-bar';
      bar.setAttribute('aria-label', 'Chrono 分类筛选（独立于酒馆原生标签）');
      const stop = ev => ev.stopPropagation();
      bar.addEventListener('mousedown', stop, { signal });
      bar.addEventListener('pointerdown', stop, { signal });
      bar.addEventListener('click', ev => {
        ev.stopPropagation();
        const btn = ev.target.closest?.('[data-chrono-ctag]');
        if (!btn) return;
        activeCharTag = btn.dataset.chronoCtag || '';
        activeCharPage = 1;
        bar.querySelectorAll('[data-chrono-ctag]').forEach(el => {
          el.classList.toggle('is-active', (el.dataset.chronoCtag || '') === activeCharTag);
        });
        applyCharFilter();
      }, { signal });
      listEl.insertAdjacentElement('beforebegin', bar);
    }

    bar.innerHTML = `
      <span class="chrono-native-tag-badge">Chrono 分类</span>
      <button type="button" class="tag menu_button chrono-native-pill ${activeCharTag === '' ? 'is-active' : ''}" data-chrono-ctag="">全部</button>
      <button type="button" class="tag menu_button chrono-native-pill ${activeCharTag === '__ungrouped__' ? 'is-active' : ''}" data-chrono-ctag="__ungrouped__">未分组</button>
      ${categories.map(tg => `<button type="button" class="tag menu_button chrono-native-pill ${activeCharTag === tg ? 'is-active' : ''}" data-chrono-ctag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    `;
    ensureCharObserver();
    applyCharFilter();
  }

  function teardownUserTagUi() {
    if (userObs) { userObs.disconnect(); userObs = null; userObsRoot = null; }
    if (userFilterTimer) { clearTimeout(userFilterTimer); userFilterTimer = null; }
    activeUserTag = '';
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_USER_TAGS_ID)?.remove();
      removeUserFilterList();
    }
  }

  function teardownPersonaVersionUi() {
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_VER_BAR_ID)?.remove();
    }
  }

  function teardownCharUi() {
    if (charObs) { charObs.disconnect(); charObs = null; charObsRoot = null; }
    if (charFilterTimer) { clearTimeout(charFilterTimer); charFilterTimer = null; }
    activeCharTag = '';
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_CHAR_TAGS_ID)?.remove();
      removeCharFilterList();
    }
  }

  function teardown() {
    teardownUserTagUi();
    teardownPersonaVersionUi();
    teardownCharUi();
    clearAllHiddenClasses();
  }

  function sync() {
    if (typeof document === 'undefined') return;
    if (isPersonaOn()) {
      syncVersionBar();
    } else {
      teardownPersonaVersionUi();
    }
    if (isUserTagOn()) {
      syncUserTagBar();
    } else {
      teardownUserTagUi();
    }
    if (isCharOn()) {
      syncCharTagBar();
    } else {
      teardownCharUi();
    }
  }

  return { sync, teardown };
}
