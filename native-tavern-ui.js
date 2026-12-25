// Zero-extra-row inline native SillyTavern controls (button + floating popover):
// 1. Native User version inline button (`版本 ▾`) in current persona action row
// 2. Native User tag filter inline button (`分组 ▾`) in view-toggle row
// 3. Isolated native Char category inline button (`分组 ▾`) in filter icon row (NEVER writes ST native tags / tag_map)
//
// Pure filtering helpers are DOM- & host-free for Node ESM unit testing.

import { escapeHtml, normalizePersonaVersionName } from './core.js';

export const NATIVE_VER_BAR_ID = 'snapshot-native-persona-bar';
export const NATIVE_USER_TAGS_ID = 'chrono-native-user-tags';
export const NATIVE_USER_FILTER_LIST_ID = 'chrono-native-user-filter-list';
export const NATIVE_CHAR_TAGS_ID = 'chrono-native-char-tags';
export const NATIVE_CHAR_FILTER_LIST_ID = 'chrono-native-char-filter-list';
export const NATIVE_POPOVER_ID = 'chrono-native-inline-popover';

export const NATIVE_CHAR_FILTER_PAGE_SIZE = 50;

const NATIVE_GROUP_ICON_SVG = '<svg class="chrono-inline-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>';

export function sortCharactersForNativeBar(chars = [], { field = 'name', order = 'asc' } = {}) {
  if (!Array.isArray(chars)) return [];
  const copy = [...chars];
  const dir = String(order || 'asc').toLowerCase() === 'desc' ? -1 : 1;
  const f = String(field || 'name').toLowerCase();
  const toTs = val => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) return n;
    const parsed = Date.parse(String(val || ''));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  copy.sort((a, b) => {
    if (f === 'date_added') {
      const diff = (Number(a?.dateAdded) || 0) - (Number(b?.dateAdded) || 0);
      if (diff !== 0) return diff * dir;
    } else if (f === 'date_last_chat') {
      const diff = (Number(a?.dateLastChat) || 0) - (Number(b?.dateLastChat) || 0);
      if (diff !== 0) return diff * dir;
    } else if (f === 'create_date') {
      const diff = toTs(a?.createDate) - toTs(b?.createDate);
      if (diff !== 0) return diff * dir;
    } else if (f === 'chat_size') {
      const diff = (Number(a?.chatSize) || 0) - (Number(b?.chatSize) || 0);
      if (diff !== 0) return diff * dir;
    } else if (f === 'fav') {
      const fa = a?.fav ? 1 : 0;
      const fb = b?.fav ? 1 : 0;
      if (fa !== fb) return (fa - fb) * dir;
    }
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'zh-CN') * (f === 'name' ? dir : 1);
  });
  return copy;
}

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

function findCharInlineAnchor() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('rm_characters_block')
    || document.getElementById('right-nav-panel')
    || document;

  // Prefer the exact filter funnel button on the ⭐ 👥 📁 ⚙️ 🏷️ ▽ icon row
  const funnelSelectors = [
    '#rm_tag_filter_button',
    '.rm_tag_filter_button',
    '#tag_filter_type_toggle',
    '#character_filter_toggle',
    '.tag_filter_toggle',
    '#rm_button_panel_pin_div .fa-filter',
    '#rm_tag_controls .fa-filter',
    '.rm_tag_controls .fa-filter',
    '.fa-filter',
  ];
  for (const sel of funnelSelectors) {
    const el = scope.querySelector(sel);
    if (!el || el.closest?.('#snapshot-ext-root')) continue;
    const btn = el.closest?.('button, .menu_button, [role="button"], .tag_filter_toggle') || el;
    const row = btn.parentElement;
    if (!row || row.id === 'rm_print_characters_block' || row.id === 'rm_characters_block' || row.id === 'right-nav-panel') continue;
    return { container: row, insertAfter: btn };
  }

  // Fallback: locate any icon button on the same filter row and append after its last native control
  const iconSelectors = [
    '#bulk_tag_edit_btn',
    '#manage_tags_button',
    '#filter_by_fav',
    '#rm_group_filter_btn',
    '.fa-tags',
    '.fa-gear',
    '.fa-cog',
    '.fa-folder',
    '.fa-star',
  ];
  for (const sel of iconSelectors) {
    const el = scope.querySelector(sel);
    if (!el || el.closest?.('#snapshot-ext-root')) continue;
    const btn = el.closest?.('button, .menu_button, [role="button"]') || el;
    const row = btn.parentElement;
    if (!row || row.id === 'rm_print_characters_block' || row.id === 'rm_characters_block' || row.id === 'right-nav-panel') continue;
    const nativeKids = Array.from(row.children).filter(k => k.id !== NATIVE_CHAR_TAGS_ID && !k.classList?.contains('chrono-inline-trigger'));
    return { container: row, insertAfter: nativeKids[nativeKids.length - 1] || btn };
  }

  // Last resort: `#rm_tag_controls` itself if it's a single-row flex bar
  const tagCtrl = scope.querySelector('#rm_tag_controls, .rm_tag_controls');
  if (tagCtrl && tagCtrl.id !== 'rm_print_characters_block') {
    const nativeKids = Array.from(tagCtrl.children).filter(k => k.id !== NATIVE_CHAR_TAGS_ID && !k.classList?.contains('chrono-inline-trigger'));
    return { container: tagCtrl, insertAfter: nativeKids[nativeKids.length - 1] || null };
  }
  return null;
}

function findUserTagInlineAnchor() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('persona_management')
    || document.getElementById('persona_management_block')
    || document.getElementById('personas_block')
    || document;

  // Insert immediately after the [⊞] view toggle button
  const viewSelectors = [
    '#persona_view_toggle',
    '.persona_view_toggle',
    '#persona_grid_toggle',
    '.fa-table-cells',
    '.fa-th-large',
    '.fa-th',
    '.fa-grip',
    '.fa-border-all',
    '.fa-list',
    '#persona_sort_order',
  ];
  for (const sel of viewSelectors) {
    const el = scope.querySelector(sel);
    if (!el || el.closest?.('#snapshot-ext-root')) continue;
    const btn = el.closest?.('button, .menu_button, [role="button"], .persona_view_toggle, select') || el;
    const row = btn.parentElement;
    if (!row || row.id === 'user_avatar_block' || row.id === 'persona_management') continue;
    return { container: row, insertAfter: btn };
  }

  const pag = document.getElementById('persona_pagination_container');
  if (pag && pag.parentElement && pag.parentElement.id !== 'user_avatar_block') {
    const nativeKids = Array.from(pag.children).filter(k => k.id !== NATIVE_USER_TAGS_ID);
    return { container: pag, insertAfter: nativeKids[nativeKids.length - 1] || null };
  }
  return null;
}

function findPersonaVersionAnchor() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('persona_management')
    || document.getElementById('persona_management_block')
    || document.getElementById('personas_block')
    || document;

  const isActionIconRow = el => !el || el.classList?.contains('persona_controls_buttons_block') || !!el.closest?.('.persona_controls_buttons_block');

  // 1. Prefer the header row containing `更多...` / `More...` button (if outside the 6-icon row)
  const moreBtn = Array.from(scope.querySelectorAll('#persona_more_button, #show_persona_controls, .persona_management_current_persona button, .persona_management_current_persona .menu_button, .persona_controls_header button, .persona_controls_header .menu_button'))
    .find(el => !el.closest?.('#snapshot-ext-root') && !isActionIconRow(el) && /更多|more/i.test(String(el.textContent || '')));
  if (moreBtn && moreBtn.parentElement && !isActionIconRow(moreBtn.parentElement)) {
    return { container: moreBtn.parentElement, isHeading: false };
  }

  // 2. Prefer dedicated header wrapper around `当前用户设定` / `Current Persona`
  const headerWrap = scope.querySelector('.persona_controls_header, #persona_controls_header');
  if (headerWrap && !isActionIconRow(headerWrap)) {
    return { container: headerWrap, isHeading: false };
  }

  // 3. Heading node matching `当前用户设定` / `Current Persona`
  const headings = Array.from(scope.querySelectorAll('h3, h4, .persona_management_title, [data-i18n="Current Persona"], .title_restorable'));
  const heading = headings.find(h => {
    if (h.closest?.('#snapshot-ext-root') || isActionIconRow(h)) return false;
    return /当前用户设定|Current Persona/i.test(String(h.textContent || ''));
  });
  if (heading) {
    const parent = heading.parentElement;
    const parentIsFlexRow = parent
      && !isActionIconRow(parent)
      && parent.id !== 'persona_management'
      && parent.id !== 'persona_management_block'
      && !parent.querySelector?.('.persona_controls_buttons_block')
      && (parent.classList?.contains('flex-container') || parent.classList?.contains('flexrow') || parent.classList?.contains('justifySpaceBetween'));
    if (parentIsFlexRow) {
      return { container: parent, isHeading: false };
    }
    return { container: heading, isHeading: true };
  }

  return null;
}

function setTriggerContent(btn, label, { withIcon = false } = {}) {
  const safeLabel = escapeHtml(label);
  if (withIcon) {
    btn.innerHTML = `${NATIVE_GROUP_ICON_SVG}<span>${safeLabel}</span><span class="chrono-inline-caret" aria-hidden="true">▾</span>`;
  } else {
    btn.innerHTML = `<span>${safeLabel}</span><span class="chrono-inline-caret" aria-hidden="true">▾</span>`;
  }
}

function readNativeCharSortSpec() {
  if (typeof document === 'undefined') return { field: 'name', order: 'asc' };
  const sel = document.getElementById('character_sort_order');
  if (!sel || !sel.options) return { field: 'date_added', order: 'desc' };
  const opt = sel.options[sel.selectedIndex];
  const field = opt?.getAttribute?.('data-field') || opt?.dataset?.field || 'name';
  const order = opt?.getAttribute?.('data-order') || opt?.dataset?.order || 'asc';
  return { field, order };
}

function extractNativeCharCardAvatar(card) {
  if (!card) return '';
  const direct = card.getAttribute?.('data-avatar') || card.dataset?.avatar || '';
  if (direct) return String(direct);
  const img = card.querySelector?.('img');
  const src = String(img?.getAttribute?.('src') || '');
  const m = src.match(/[?&]file=([^&]+)/);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; }
  }
  return '';
}

function placeButtonAtAnchor(btn, anchor) {
  if (!btn || !anchor?.container) return;
  const { container, insertAfter } = anchor;
  if (insertAfter && insertAfter.parentElement === container && insertAfter !== btn) {
    if (insertAfter.nextSibling !== btn) {
      insertAfter.insertAdjacentElement('afterend', btn);
    }
    return;
  }
  if (btn.parentElement !== container) {
    container.appendChild(btn);
  }
}

function truncateLabel(text, max = 8) {
  const s = String(text || '').trim();
  if (!s) return '分组';
  return s.length > max ? `${s.slice(0, max)}…` : s;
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
  let openPopoverKind = ''; // '' | 'char' | 'user' | 'version'
  let openPopoverAnchor = null;
  let userObs = null;
  let userObsRoot = null;
  let charObs = null;
  let charObsRoot = null;
  let charPanelObs = null;
  let charPanelObsRoot = null;
  let userPanelObs = null;
  let userPanelObsRoot = null;
  let charListClickBoundRoot = null;
  let isMutatingCharList = false;
  let userFilterTimer = null;
  let charFilterTimer = null;
  let charPanelTimer = null;
  let userPanelTimer = null;

  const isCharOn = () => typeof isCharBarEnabled === 'function'
    ? !!isCharBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isUserTagOn = () => typeof isUserTagBarEnabled === 'function'
    ? !!isUserTagBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isPersonaOn = () => typeof isPersonaBarEnabled === 'function'
    ? !!isPersonaBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);

  function closePopover() {
    openPopoverKind = '';
    openPopoverAnchor = null;
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_POPOVER_ID)?.remove();
    document.querySelectorAll('.chrono-inline-trigger.is-open').forEach(el => {
      el.classList.remove('is-open');
      el.setAttribute('aria-expanded', 'false');
    });
  }

  function positionPopover(pop, anchor) {
    if (!pop || !anchor || typeof anchor.getBoundingClientRect !== 'function') return;
    const rect = anchor.getBoundingClientRect();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const popW = pop.offsetWidth || 168;
    const popH = pop.offsetHeight || 200;
    let left = rect.right - popW;
    if (left < 8) left = Math.max(8, rect.left);
    if (left + popW > vw - 8) left = Math.max(8, vw - popW - 8);
    let top = rect.bottom + 5;
    if (top + popH > vh - 8 && rect.top - popH - 5 >= 8) {
      top = rect.top - popH - 5;
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function openInlinePopover(kind, anchor, itemsHtml, onItemClick) {
    if (typeof document === 'undefined' || !anchor) return;
    if (openPopoverKind === kind && openPopoverAnchor === anchor && document.getElementById(NATIVE_POPOVER_ID)) {
      closePopover();
      return;
    }
    closePopover();
    openPopoverKind = kind;
    openPopoverAnchor = anchor;
    anchor.classList.add('is-open');
    anchor.setAttribute('aria-expanded', 'true');

    const pop = document.createElement('div');
    pop.id = NATIVE_POPOVER_ID;
    pop.className = 'chrono-native-popover';
    pop.setAttribute('role', 'menu');
    pop.innerHTML = itemsHtml;

    const stop = ev => ev.stopPropagation();
    pop.addEventListener('pointerdown', stop, { signal });
    pop.addEventListener('mousedown', stop, { signal });
    pop.addEventListener('touchstart', stop, { signal, passive: true });
    pop.addEventListener('click', ev => {
      ev.stopPropagation();
      onItemClick?.(ev);
    }, { signal });

    document.body.appendChild(pop);
    positionPopover(pop, anchor);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', ev => {
      if (!openPopoverKind) return;
      const t = ev.target;
      if (t?.closest?.(`#${NATIVE_POPOVER_ID}`) || t?.closest?.('.chrono-inline-trigger')) return;
      closePopover();
    }, { capture: true, signal });
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && openPopoverKind) {
        closePopover();
      }
    }, { capture: true, signal });
  }

  function clearUserInPlaceFilter(nativeList) {
    if (!nativeList) return;
    nativeList.querySelectorAll('.avatar-container.chrono-native-hidden').forEach(el => {
      el.classList.remove('chrono-native-hidden');
    });
  }

  function removeUserFilterList() {
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_USER_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('user_avatar_block');
    if (nativeList) {
      nativeList.classList?.remove('chrono-native-hidden');
      clearUserInPlaceFilter(nativeList);
    }
  }

  function buildClonedNativePersonaCard(templateCard, persona, curAvatarId) {
    const aid = String(persona.avatar_id || '');
    const src = aid ? `/User Avatars/${encodeURIComponent(aid)}` : '';
    const nameText = String(persona.name || aid);
    const descRaw = String(persona.description || '').replace(/\s+/g, ' ').trim();
    const descText = descRaw || '[没有用户设定描述]';
    const isSelected = !!aid && aid === curAvatarId;

    if (templateCard && typeof templateCard.cloneNode === 'function') {
      const card = templateCard.cloneNode(true);
      card.classList.remove('chrono-native-hidden', 'selected', 'default_persona', 'locked');
      if (isSelected) card.classList.add('selected');
      card.setAttribute('data-avatar-id', aid);
      card.setAttribute('data-chrono-avatar-id', aid);
      card.setAttribute('title', nameText);

      // Remove default/lock badges cloned from sample card if present
      card.querySelectorAll('.default_persona_badge, .fa-crown, .fa-lock, .persona_management_lock_icon').forEach(n => n.remove());

      const img = card.querySelector('img');
      if (img) {
        if (src) img.setAttribute('src', src);
        img.setAttribute('alt', nameText);
        img.setAttribute('loading', 'lazy');
      }
      const nameEl = card.querySelector('.ch_name, .persona_name');
      if (nameEl) nameEl.textContent = nameText;

      const descEl = card.querySelector('.ch_description, .persona_description, .persona_desc, .ch_additional_info > div:last-child');
      if (descEl && descEl !== nameEl) {
        descEl.textContent = descText;
      }
      return card;
    }

    const fallback = document.createElement('div');
    fallback.className = `avatar-container ${isSelected ? 'selected' : ''}`;
    fallback.setAttribute('data-avatar-id', aid);
    fallback.setAttribute('data-chrono-avatar-id', aid);
    fallback.setAttribute('title', nameText);
    const nameEsc = escapeHtml(nameText);
    const descEsc = escapeHtml(descText);
    fallback.innerHTML = `
      <div class="avatar">${src ? `<img src="${src}" alt="${nameEsc}" loading="lazy" decoding="sync" />` : ''}</div>
      <div class="ch_additional_info">
        <div class="ch_name">${nameEsc}</div>
        <div class="ch_description">${descEsc}</div>
      </div>
    `;
    return fallback;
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
    const matchedIds = new Set(matched.map(p => String(p.avatar_id || '')).filter(Boolean));

    const nativeCards = Array.from(nativeList.querySelectorAll('.avatar-container'));
    const domIds = new Set();
    nativeCards.forEach(card => {
      const id = String(card.getAttribute('data-avatar-id') || card.dataset?.avatarId || '');
      if (id) domIds.add(id);
    });

    const canFilterInPlace = nativeCards.length > 0
      && (!matched.length || matched.every(p => domIds.has(String(p.avatar_id || ''))));

    // Layer 1: Filter native DOM nodes directly in-place (100% native CSS/classes/events)
    if (canFilterInPlace) {
      document.getElementById(NATIVE_USER_FILTER_LIST_ID)?.remove();
      nativeList.classList.remove('chrono-native-hidden');
      nativeCards.forEach(card => {
        const id = String(card.getAttribute('data-avatar-id') || card.dataset?.avatarId || '');
        const visible = !!id && matchedIds.has(id);
        card.classList.toggle('chrono-native-hidden', !visible);
      });
      return;
    }

    // Layer 2: Cross-page results — clone a real native `.avatar-container` to preserve all native classes/font sizes
    clearUserInPlaceFilter(nativeList);
    nativeList.classList.add('chrono-native-hidden');

    let filterList = document.getElementById(NATIVE_USER_FILTER_LIST_ID);
    const inheritedClasses = Array.from(nativeList.classList || [])
      .filter(cls => cls && cls !== 'chrono-native-hidden');
    const desiredClassName = [...inheritedClasses, 'chrono-native-user-filter-list'].join(' ');
    if (!filterList || filterList.previousElementSibling !== nativeList) {
      filterList?.remove();
      filterList = document.createElement('div');
      filterList.id = NATIVE_USER_FILTER_LIST_ID;
      filterList.className = desiredClassName;
      filterList.setAttribute('aria-label', 'User 分组筛选结果');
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
    } else if (filterList.className !== desiredClassName) {
      filterList.className = desiredClassName;
    }

    if (!matched.length) {
      filterList.innerHTML = '<div class="chrono-native-char-empty">该分组下暂无 User 人设</div>';
      return;
    }

    const templateCard = nativeCards.find(c => !c.classList.contains('selected') && !c.classList.contains('default_persona'))
      || nativeCards[0]
      || null;

    filterList.innerHTML = '';
    const frag = document.createDocumentFragment();
    matched.forEach(p => {
      frag.appendChild(buildClonedNativePersonaCard(templateCard, p, curAvatarId));
    });
    filterList.appendChild(frag);
  }

  function cleanupClonedCharNodes(nativeList) {
    if (!nativeList) return;
    nativeList.querySelectorAll('[data-chrono-cloned="1"]').forEach(el => el.remove());
  }

  function removeCharFilterList() {
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_CHAR_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('rm_print_characters_block');
    if (!nativeList) return;
    isMutatingCharList = true;
    try {
      cleanupClonedCharNodes(nativeList);
      nativeList.classList?.remove('chrono-native-hidden');
      nativeList.querySelectorAll('.character_select.chrono-native-hidden, .group_select.chrono-native-hidden').forEach(el => {
        el.classList.remove('chrono-native-hidden');
      });
    } finally {
      isMutatingCharList = false;
    }
  }

  function bindNativeCharListClick(nativeList) {
    if (!nativeList || charListClickBoundRoot === nativeList) return;
    charListClickBoundRoot = nativeList;
    nativeList.addEventListener('click', ev => {
      const pageBtn = ev.target?.closest?.('[data-chrono-cpage]');
      if (pageBtn) {
        ev.stopPropagation();
        if (pageBtn.disabled) return;
        activeCharPage = Math.max(1, Number(pageBtn.getAttribute('data-chrono-cpage')) || 1);
        applyCharFilter();
        nativeList.scrollTop = 0;
        return;
      }
      const clonedCard = ev.target?.closest?.('[data-chrono-cloned="1"].character_select');
      if (clonedCard) {
        ev.stopPropagation();
        const avatar = clonedCard.getAttribute('data-chrono-char-avatar') || '';
        const cid = clonedCard.getAttribute('data-chrono-char-id') || '';
        if ((avatar || cid) && typeof onSelectCharacter === 'function') {
          onSelectCharacter(avatar || cid, cid);
        }
      }
    }, { signal });
  }

  function buildClonedNativeCharCard(templateCard, ch) {
    const avFile = String(ch?.avatar || '');
    const src = avFile ? `/thumbnail?type=avatar&file=${encodeURIComponent(avFile)}` : '';
    const nameText = String(ch?.name || avFile);
    const chidStr = ch?.chid != null ? String(ch.chid) : '';

    if (templateCard && typeof templateCard.cloneNode === 'function') {
      const card = templateCard.cloneNode(true);
      card.classList.remove('chrono-native-hidden', 'selected', 'active', 'is_fav', 'group_select');
      card.classList.add('character_select');
      card.setAttribute('data-chrono-cloned', '1');
      card.setAttribute('data-chrono-char-avatar', avFile);
      card.setAttribute('data-chrono-char-id', String(ch?.id || avFile));
      if (chidStr) card.setAttribute('chid', chidStr);
      card.setAttribute('title', nameText);

      const favIcon = card.querySelector('.fav_icon, .fa-star.fav_icon');
      if (favIcon) {
        favIcon.classList.toggle('is_fav', !!ch?.fav);
        if (!ch?.fav) favIcon.style.display = 'none';
        else favIcon.style.display = '';
      }

      const img = card.querySelector('img');
      if (img) {
        if (src) img.setAttribute('src', src);
        img.setAttribute('alt', nameText);
        img.setAttribute('loading', 'lazy');
      }

      const nameEl = card.querySelector('.ch_name');
      if (nameEl) nameEl.textContent = nameText;

      const descEl = card.querySelector('.ch_description');
      if (descEl) descEl.textContent = String(ch?.descSnippet || '');

      const verEl = card.querySelector('.character_version_number, .ch_version, .character_version');
      if (verEl) {
        const ver = String(ch?.characterVersion || '');
        verEl.textContent = ver;
        verEl.style.display = ver ? '' : 'none';
      }

      // Clear stale chat size / date counters if present on cloned template
      const favBadge = card.querySelector('.ch_fav');
      if (favBadge) favBadge.style.display = ch?.fav ? '' : 'none';
      return card;
    }

    const fallback = document.createElement('div');
    fallback.className = 'character_select flex-container';
    fallback.setAttribute('data-chrono-cloned', '1');
    fallback.setAttribute('data-chrono-char-avatar', avFile);
    fallback.setAttribute('data-chrono-char-id', String(ch?.id || avFile));
    if (chidStr) fallback.setAttribute('chid', chidStr);
    fallback.setAttribute('title', nameText);
    const nameEsc = escapeHtml(nameText);
    const descEsc = escapeHtml(ch?.descSnippet || '');
    const verEsc = escapeHtml(ch?.characterVersion || '');
    fallback.innerHTML = `
      <div class="avatar">${src ? `<img src="${src}" alt="${nameEsc}" loading="lazy" />` : ''}</div>
      <div class="character_select_container">
        <div class="ch_name">${nameEsc}</div>
        ${descEsc ? `<div class="ch_description">${descEsc}</div>` : ''}
      </div>
      ${verEsc ? `<div class="character_version_number">${verEsc}</div>` : ''}
    `;
    return fallback;
  }

  function applyCharFilter() {
    if (typeof document === 'undefined') return;
    // Remove legacy fake list container if ever present
    document.getElementById(NATIVE_CHAR_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('rm_print_characters_block');
    if (!nativeList) return;
    nativeList.classList?.remove('chrono-native-hidden');
    if (!activeCharTag) {
      removeCharFilterList();
      return;
    }

    bindNativeCharListClick(nativeList);
    const store = getStore?.();
    const meta = store?.charMeta || {};
    const allChars = typeof getCharacters === 'function' ? (getCharacters() || []) : [];
    const matchedRaw = filterCharactersForNativeBar(allChars, meta, activeCharTag);
    const sortSpec = readNativeCharSortSpec();
    const matched = sortCharactersForNativeBar(matchedRaw, sortSpec);

    isMutatingCharList = true;
    try {
      cleanupClonedCharNodes(nativeList);
      const nativeCards = Array.from(nativeList.querySelectorAll('.character_select, .group_select'))
        .filter(el => el.getAttribute('data-chrono-cloned') !== '1');
      const nativeCharCards = nativeCards.filter(el => el.classList.contains('character_select') && !el.classList.contains('group_select'));

      if (!matched.length) {
        nativeCards.forEach(c => c.classList.add('chrono-native-hidden'));
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chrono-native-char-empty';
        emptyEl.setAttribute('data-chrono-cloned', '1');
        emptyEl.textContent = '该分组下暂无角色卡';
        nativeList.appendChild(emptyEl);
        return;
      }

      const nativeByChid = new Map();
      const nativeByAvatar = new Map();
      nativeCharCards.forEach(card => {
        const chid = card.getAttribute('chid');
        if (chid != null && chid !== '') nativeByChid.set(String(chid), card);
        const av = extractNativeCharCardAvatar(card);
        if (av) nativeByAvatar.set(av, card);
      });

      const canFilterInPlace = nativeCharCards.length > 0
        && matched.length <= NATIVE_CHAR_FILTER_PAGE_SIZE
        && matched.every(ch => nativeByChid.has(String(ch.chid)) || nativeByAvatar.has(ch.avatar) || nativeByAvatar.has(ch.id));

      // Case A: All matches exist in the current native page — pure in-place show/hide (100% original DOM & listeners)
      if (canFilterInPlace) {
        const showSet = new Set();
        matched.forEach(ch => {
          const hit = nativeByChid.get(String(ch.chid)) || nativeByAvatar.get(ch.avatar) || nativeByAvatar.get(ch.id);
          if (hit) showSet.add(hit);
        });
        nativeCards.forEach(card => card.classList.toggle('chrono-native-hidden', !showSet.has(card)));
        return;
      }

      // Case B: Cross-page or > 50 results — hide original nodes and mount cloned native `.character_select` cards directly inside `#rm_print_characters_block`
      nativeCards.forEach(card => card.classList.add('chrono-native-hidden'));

      const paged = paginateNativeCharList(matched, activeCharPage, NATIVE_CHAR_FILTER_PAGE_SIZE);
      activeCharPage = paged.page;

      const templateCard = nativeCharCards.find(c => !c.classList.contains('is_fav') && !c.classList.contains('selected'))
        || nativeCharCards[0]
        || null;

      const frag = document.createDocumentFragment();
      paged.items.forEach(ch => {
        const existingNode = nativeByChid.get(String(ch.chid)) || nativeByAvatar.get(ch.avatar) || nativeByAvatar.get(ch.id);
        const node = existingNode
          ? (() => {
              const cloned = existingNode.cloneNode(true);
              cloned.classList.remove('chrono-native-hidden');
              cloned.setAttribute('data-chrono-cloned', '1');
              cloned.setAttribute('data-chrono-char-avatar', String(ch.avatar || ''));
              cloned.setAttribute('data-chrono-char-id', String(ch.id || ch.avatar || ''));
              return cloned;
            })()
          : buildClonedNativeCharCard(templateCard, ch);
        frag.appendChild(node);
      });

      if (paged.totalPages > 1) {
        const pager = document.createElement('div');
        pager.className = 'chrono-native-pager';
        pager.setAttribute('data-chrono-cloned', '1');
        pager.setAttribute('aria-label', '分组结果分页');
        pager.innerHTML = `
          <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page - 1}" ${paged.page <= 1 ? 'disabled' : ''}>上一页</button>
          <span class="chrono-native-pager-info">${paged.page} / ${paged.totalPages}</span>
          <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page + 1}" ${paged.page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
        `;
        frag.appendChild(pager);
      }

      nativeList.appendChild(frag);
    } finally {
      isMutatingCharList = false;
    }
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
    if (root && !(userObs && userObsRoot === root)) {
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
    const panelRoot = document.getElementById('persona_management')
      || document.getElementById('persona_management_block')
      || document.getElementById('personas_block');
    if (panelRoot && !(userPanelObs && userPanelObsRoot === panelRoot)) {
      if (userPanelObs) userPanelObs.disconnect();
      userPanelObs = new MutationObserver(() => {
        if (!isUserTagOn() && !isPersonaOn()) return;
        const needVer = isPersonaOn() && !document.getElementById(NATIVE_VER_BAR_ID)?.isConnected;
        const needTag = isUserTagOn() && !document.getElementById(NATIVE_USER_TAGS_ID)?.isConnected;
        if (!needVer && !needTag) return;
        if (userPanelTimer) clearTimeout(userPanelTimer);
        userPanelTimer = setTimeout(() => {
          userPanelTimer = null;
          if (isPersonaOn()) syncVersionButton();
          if (isUserTagOn()) syncUserTagButton();
        }, 100);
      });
      userPanelObs.observe(panelRoot, { childList: true, subtree: true });
      userPanelObsRoot = panelRoot;
    }
  }

  function ensureCharObserver() {
    if (typeof MutationObserver !== 'function') return;
    const root = document.getElementById('rm_print_characters_block');
    if (root && !(charObs && charObsRoot === root)) {
      if (charObs) charObs.disconnect();
      charObs = new MutationObserver(() => {
        if (isMutatingCharList || !activeCharTag) return;
        if (charFilterTimer) clearTimeout(charFilterTimer);
        charFilterTimer = setTimeout(() => {
          charFilterTimer = null;
          applyCharFilter();
        }, 60);
      });
      charObs.observe(root, { childList: true });
      charObsRoot = root;
    }
    const panelRoot = document.getElementById('rm_characters_block')
      || document.getElementById('right-nav-panel');
    if (panelRoot && !(charPanelObs && charPanelObsRoot === panelRoot)) {
      if (charPanelObs) charPanelObs.disconnect();
      charPanelObs = new MutationObserver(() => {
        if (!isCharOn()) return;
        const btn = document.getElementById(NATIVE_CHAR_TAGS_ID);
        if (btn && btn.isConnected) return;
        if (charPanelTimer) clearTimeout(charPanelTimer);
        charPanelTimer = setTimeout(() => {
          charPanelTimer = null;
          if (isCharOn()) syncCharTagButton();
        }, 100);
      });
      charPanelObs.observe(panelRoot, { childList: true, subtree: true });
      charPanelObsRoot = panelRoot;
    }
  }

  function syncVersionButton() {
    const existing = document.getElementById(NATIVE_VER_BAR_ID);
    const anchor = findPersonaVersionAnchor();
    const store = getStore?.();
    const curP = getCurrentPersona?.();
    const versions = curP ? (store?.personaVersions?.[curP.avatar_id] || []) : [];
    if (!anchor?.container || !curP || !versions.length) {
      existing?.remove();
      if (openPopoverKind === 'version') closePopover();
      return;
    }

    let btn = existing;
    if (!btn || btn.tagName !== 'BUTTON') {
      existing?.remove();
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = NATIVE_VER_BAR_ID;
      btn.className = 'menu_button chrono-inline-trigger is-version';
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      const stop = ev => ev.stopPropagation();
      btn.addEventListener('mousedown', stop, { signal });
      btn.addEventListener('pointerdown', stop, { signal });
      btn.addEventListener('touchstart', stop, { signal, passive: true });
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        const latestStore = getStore?.();
        const latestP = getCurrentPersona?.();
        const latestVers = latestP ? (latestStore?.personaVersions?.[latestP.avatar_id] || []) : [];
        const matched = latestVers.find(v =>
          String(v.description || '') === String(latestP?.description || '')
          && (!v.displayName || v.displayName === latestP?.name),
        );
        const listHtml = `
          ${latestVers.map(v => {
            const label = normalizePersonaVersionName(v.name);
            const active = matched && matched.id === v.id;
            return `<button type="button" class="chrono-native-pop-item ${active ? 'is-active' : ''}" data-chrono-ver-id="${escapeHtml(v.id)}">${escapeHtml(label)}${v.displayName ? ` · ${escapeHtml(v.displayName)}` : ''}</button>`;
          }).join('')}
          <div class="chrono-native-pop-sep" role="separator"></div>
          <button type="button" class="chrono-native-pop-item is-action" data-chrono-open-user="1">版本管理</button>
        `;
        openInlinePopover('version', btn, listHtml, async clickEv => {
          const verItem = clickEv.target?.closest?.('[data-chrono-ver-id]');
          if (verItem) {
            const vid = verItem.getAttribute('data-chrono-ver-id') || '';
            closePopover();
            if (vid && typeof onSwitchVersion === 'function') {
              await onSwitchVersion(vid);
            }
            return;
          }
          if (clickEv.target?.closest?.('[data-chrono-open-user]')) {
            closePopover();
            onOpenUserTab?.();
          }
        });
      }, { signal });
    }

    if (anchor.isHeading) {
      anchor.container.classList?.add('chrono-heading-host');
    }
    placeButtonAtAnchor(btn, anchor);

    const matched = versions.find(v =>
      String(v.description || '') === String(curP.description || '')
      && (!v.displayName || v.displayName === curP.name),
    );
    const activeLabel = matched ? normalizePersonaVersionName(matched.name) : '';
    btn.classList.toggle('is-filtered', !!activeLabel && activeLabel !== '默认原版');
    btn.textContent = '版本 ▾';
    btn.title = activeLabel ? `当前版本：${activeLabel}` : '切换版本';
    ensureUserObserver();
  }

  function syncUserTagButton() {
    const existing = document.getElementById(NATIVE_USER_TAGS_ID);
    const listEl = document.getElementById('user_avatar_block');
    const anchor = findUserTagInlineAnchor();
    const store = getStore?.();
    const tags = Array.isArray(store?.personaTags) ? store.personaTags : [];
    if (!listEl || !anchor?.container || !tags.length) {
      existing?.remove();
      if (openPopoverKind === 'user') closePopover();
      activeUserTag = '';
      applyUserFilter();
      return;
    }
    if (activeUserTag && activeUserTag !== '__uncategorized__' && !tags.includes(activeUserTag)) {
      activeUserTag = '';
    }

    let btn = existing;
    if (!btn || btn.tagName !== 'BUTTON') {
      existing?.remove();
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = NATIVE_USER_TAGS_ID;
      btn.className = 'menu_button chrono-inline-trigger is-user-group';
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      const stop = ev => ev.stopPropagation();
      btn.addEventListener('mousedown', stop, { signal });
      btn.addEventListener('pointerdown', stop, { signal });
      btn.addEventListener('touchstart', stop, { signal, passive: true });
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        const latestTags = Array.isArray(getStore?.()?.personaTags) ? getStore().personaTags : [];
        const itemsHtml = `
          <button type="button" class="chrono-native-pop-item ${activeUserTag === '' ? 'is-active' : ''}" data-chrono-utag="">全部</button>
          <button type="button" class="chrono-native-pop-item ${activeUserTag === '__uncategorized__' ? 'is-active' : ''}" data-chrono-utag="__uncategorized__">未分类</button>
          ${latestTags.length ? '<div class="chrono-native-pop-sep" role="separator"></div>' : ''}
          ${latestTags.map(tg => `<button type="button" class="chrono-native-pop-item ${activeUserTag === tg ? 'is-active' : ''}" data-chrono-utag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
        `;
        openInlinePopover('user', btn, itemsHtml, clickEv => {
          const item = clickEv.target?.closest?.('[data-chrono-utag]');
          if (!item) return;
          activeUserTag = item.getAttribute('data-chrono-utag') || '';
          closePopover();
          updateUserBtnLabel(btn);
          applyUserFilter();
        });
      }, { signal });
    }

    placeButtonAtAnchor(btn, anchor);
    updateUserBtnLabel(btn);
    ensureUserObserver();
    applyUserFilter();
  }

  function updateUserBtnLabel(btn) {
    if (!btn) return;
    const label = activeUserTag === '__uncategorized__'
      ? '未分类'
      : (activeUserTag ? truncateLabel(activeUserTag, 6) : '分组');
    setTriggerContent(btn, label, { withIcon: true });
    btn.classList.toggle('is-filtered', !!activeUserTag);
    btn.title = activeUserTag ? `当前筛选：${activeUserTag === '__uncategorized__' ? '未分类' : activeUserTag}` : '按分组筛选';
  }

  function syncCharTagButton() {
    const existing = document.getElementById(NATIVE_CHAR_TAGS_ID);
    const listEl = document.getElementById('rm_print_characters_block');
    const anchor = findCharInlineAnchor();
    const store = getStore?.();
    const categories = collectNativeCharCategories(store?.charTags, store?.charMeta);
    if (!listEl || !anchor?.container || !categories.length) {
      existing?.remove();
      if (openPopoverKind === 'char') closePopover();
      activeCharTag = '';
      applyCharFilter();
      if (listEl && categories.length) ensureCharObserver();
      return;
    }
    if (activeCharTag && activeCharTag !== '__ungrouped__' && !categories.includes(activeCharTag)) {
      activeCharTag = '';
    }

    let btn = existing;
    if (!btn || btn.tagName !== 'BUTTON') {
      existing?.remove();
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = NATIVE_CHAR_TAGS_ID;
      btn.className = 'menu_button chrono-inline-trigger is-char-group';
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      const stop = ev => ev.stopPropagation();
      btn.addEventListener('mousedown', stop, { signal });
      btn.addEventListener('pointerdown', stop, { signal });
      btn.addEventListener('touchstart', stop, { signal, passive: true });
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        const latestStore = getStore?.();
        const latestCats = collectNativeCharCategories(latestStore?.charTags, latestStore?.charMeta);
        const itemsHtml = `
          <button type="button" class="chrono-native-pop-item ${activeCharTag === '' ? 'is-active' : ''}" data-chrono-ctag="">全部</button>
          <button type="button" class="chrono-native-pop-item ${activeCharTag === '__ungrouped__' ? 'is-active' : ''}" data-chrono-ctag="__ungrouped__">未分组</button>
          ${latestCats.length ? '<div class="chrono-native-pop-sep" role="separator"></div>' : ''}
          ${latestCats.map(tg => `<button type="button" class="chrono-native-pop-item ${activeCharTag === tg ? 'is-active' : ''}" data-chrono-ctag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
        `;
        openInlinePopover('char', btn, itemsHtml, clickEv => {
          const item = clickEv.target?.closest?.('[data-chrono-ctag]');
          if (!item) return;
          activeCharTag = item.getAttribute('data-chrono-ctag') || '';
          activeCharPage = 1;
          closePopover();
          updateCharBtnLabel(btn);
          applyCharFilter();
        });
      }, { signal });
    }

    placeButtonAtAnchor(btn, anchor);
    updateCharBtnLabel(btn);
    ensureCharObserver();
    applyCharFilter();
  }

  function updateCharBtnLabel(btn) {
    if (!btn) return;
    const label = activeCharTag === '__ungrouped__'
      ? '未分组'
      : (activeCharTag ? truncateLabel(activeCharTag, 6) : '分组');
    setTriggerContent(btn, label, { withIcon: true });
    btn.classList.toggle('is-filtered', !!activeCharTag);
    btn.title = activeCharTag ? `当前筛选：${activeCharTag === '__ungrouped__' ? '未分组' : activeCharTag}` : '按分组筛选';
  }

  function teardownUserTagUi() {
    if (userObs) { userObs.disconnect(); userObs = null; userObsRoot = null; }
    if (userFilterTimer) { clearTimeout(userFilterTimer); userFilterTimer = null; }
    if (!isPersonaOn() && userPanelObs) {
      userPanelObs.disconnect(); userPanelObs = null; userPanelObsRoot = null;
      if (userPanelTimer) { clearTimeout(userPanelTimer); userPanelTimer = null; }
    }
    activeUserTag = '';
    if (openPopoverKind === 'user') closePopover();
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_USER_TAGS_ID)?.remove();
      removeUserFilterList();
    }
  }

  function teardownPersonaVersionUi() {
    if (openPopoverKind === 'version') closePopover();
    if (!isUserTagOn() && userPanelObs) {
      userPanelObs.disconnect(); userPanelObs = null; userPanelObsRoot = null;
      if (userPanelTimer) { clearTimeout(userPanelTimer); userPanelTimer = null; }
    }
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_VER_BAR_ID)?.remove();
      document.querySelectorAll('.chrono-heading-host').forEach(el => el.classList.remove('chrono-heading-host'));
    }
  }

  function teardownCharUi() {
    if (charObs) { charObs.disconnect(); charObs = null; charObsRoot = null; }
    if (charPanelObs) { charPanelObs.disconnect(); charPanelObs = null; charPanelObsRoot = null; }
    if (charFilterTimer) { clearTimeout(charFilterTimer); charFilterTimer = null; }
    if (charPanelTimer) { clearTimeout(charPanelTimer); charPanelTimer = null; }
    activeCharTag = '';
    if (openPopoverKind === 'char') closePopover();
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_CHAR_TAGS_ID)?.remove();
      removeCharFilterList();
    }
  }

  function teardown() {
    closePopover();
    if (userPanelObs) { userPanelObs.disconnect(); userPanelObs = null; userPanelObsRoot = null; }
    if (userPanelTimer) { clearTimeout(userPanelTimer); userPanelTimer = null; }
    teardownUserTagUi();
    teardownPersonaVersionUi();
    teardownCharUi();
    clearAllHiddenClasses();
  }

  function sync() {
    if (typeof document === 'undefined') return;
    if (isPersonaOn()) {
      syncVersionButton();
    } else {
      teardownPersonaVersionUi();
    }
    if (isUserTagOn()) {
      syncUserTagButton();
    } else {
      teardownUserTagUi();
    }
    if (isCharOn()) {
      syncCharTagButton();
    } else {
      teardownCharUi();
    }
  }

  return { sync, teardown };
}
