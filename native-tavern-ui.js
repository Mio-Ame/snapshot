// Native SillyTavern UI integration for 时匣 · Chrono:
// 1. Single-line Chrono User version bar (replaces old 3 stacked buttons)
// 2. Native User tag filter bar synced from Chrono personaTags
// 3. Isolated native Char category bar (NEVER writes to ST native tags / tag_map)
//
// Pure filtering helpers are DOM- & host-free for Node ESM unit testing.

import { escapeHtml } from './core.js';

export const NATIVE_VER_BAR_ID = 'snapshot-native-persona-bar';
export const NATIVE_USER_TAGS_ID = 'chrono-native-user-tags';
export const NATIVE_CHAR_TAGS_ID = 'chrono-native-char-tags';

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
  getStore,
  getCurrentPersona,
  getCharacters,
  onSwitchVersion,
  onOpenUserTab,
  signal,
} = {}) {
  let activeUserTag = '';
  let activeCharTag = '';
  let userObs = null;
  let userObsRoot = null;
  let charObs = null;
  let charObsRoot = null;
  let userFilterTimer = null;
  let charFilterTimer = null;

  function applyUserFilter() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('user_avatar_block');
    if (!container) return;
    const store = getStore?.();
    const meta = store?.personaMeta || {};
    container.querySelectorAll('.avatar-container').forEach(el => {
      const aid = el.dataset?.avatarId || el.getAttribute('data-avatar-id') || '';
      const show = !activeUserTag || matchesNativePersonaTag(aid, meta, activeUserTag);
      el.classList.toggle('chrono-native-hidden', !show);
    });
  }

  function applyCharFilter() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('rm_print_characters_block');
    if (!container) return;
    const store = getStore?.();
    const meta = store?.charMeta || {};
    const chars = typeof getCharacters === 'function' ? (getCharacters() || []) : [];
    const byChid = new Map(chars.map(c => [String(c.chid), c.id]));
    container.querySelectorAll('.character_select').forEach(el => {
      if (!activeCharTag) {
        el.classList.remove('chrono-native-hidden');
        return;
      }
      const chid = el.getAttribute('chid') || '';
      const cid = byChid.get(chid) || '';
      const show = cid ? matchesNativeCharTag(cid, meta, activeCharTag) : false;
      el.classList.toggle('chrono-native-hidden', !show);
    });
  }

  function clearAllHiddenClasses() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.chrono-native-hidden').forEach(el => {
      el.classList.remove('chrono-native-hidden');
    });
  }

  function stopObservers() {
    if (userObs) { userObs.disconnect(); userObs = null; userObsRoot = null; }
    if (charObs) { charObs.disconnect(); charObs = null; charObsRoot = null; }
    if (userFilterTimer) { clearTimeout(userFilterTimer); userFilterTimer = null; }
    if (charFilterTimer) { clearTimeout(charFilterTimer); charFilterTimer = null; }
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
      <button type="button" class="chrono-native-pill ${activeUserTag === '' ? 'is-active' : ''}" data-chrono-utag="">全部</button>
      <button type="button" class="chrono-native-pill ${activeUserTag === '__uncategorized__' ? 'is-active' : ''}" data-chrono-utag="__uncategorized__">未分类</button>
      ${tags.map(tg => `<button type="button" class="chrono-native-pill ${activeUserTag === tg ? 'is-active' : ''}" data-chrono-utag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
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
        bar.querySelectorAll('[data-chrono-ctag]').forEach(el => {
          el.classList.toggle('is-active', (el.dataset.chronoCtag || '') === activeCharTag);
        });
        applyCharFilter();
      }, { signal });
      listEl.insertAdjacentElement('beforebegin', bar);
    }

    bar.innerHTML = `
      <span class="chrono-native-tag-badge">Chrono 分类</span>
      <button type="button" class="chrono-native-pill ${activeCharTag === '' ? 'is-active' : ''}" data-chrono-ctag="">全部</button>
      <button type="button" class="chrono-native-pill ${activeCharTag === '__ungrouped__' ? 'is-active' : ''}" data-chrono-ctag="__ungrouped__">未分组</button>
      ${categories.map(tg => `<button type="button" class="chrono-native-pill ${activeCharTag === tg ? 'is-active' : ''}" data-chrono-ctag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    `;
    ensureCharObserver();
    applyCharFilter();
  }

  function teardown() {
    stopObservers();
    activeUserTag = '';
    activeCharTag = '';
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_VER_BAR_ID)?.remove();
      document.getElementById(NATIVE_USER_TAGS_ID)?.remove();
      document.getElementById(NATIVE_CHAR_TAGS_ID)?.remove();
      clearAllHiddenClasses();
    }
  }

  function sync() {
    if (typeof document === 'undefined') return;
    if (typeof isEnabled === 'function' && !isEnabled()) {
      teardown();
      return;
    }
    syncVersionBar();
    syncUserTagBar();
    syncCharTagBar();
  }

  return { sync, teardown };
}
