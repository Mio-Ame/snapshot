import { createFrameScheduler } from './frame-scheduler.js';
// Zero-extra-row inline native SillyTavern controls (button + floating popover):
// 1. Native User version inline button (`版本`) in current persona header row
// 2. Native User tag filter inline button (`分组`) in view-toggle row
// 3. Isolated native Char category inline button (`分组`) in filter icon row (NEVER writes ST native tags / tag_map)
//
// Pure filtering & pagination helpers are DOM- & host-free for Node ESM unit testing.

import { escapeHtml, normalizePersonaVersionName } from './core.js';

export const NATIVE_VER_BAR_ID = 'snapshot-native-persona-bar';
export const NATIVE_CHAR_VER_BAR_ID = 'chrono-native-char-version';
export const NATIVE_USER_TAGS_ID = 'chrono-native-user-tags';
export const NATIVE_USER_FILTER_LIST_ID = 'chrono-native-user-filter-list';
export const NATIVE_CHAR_TAGS_ID = 'chrono-native-char-tags';
export const NATIVE_CHAR_FILTER_LIST_ID = 'chrono-native-char-filter-list';
export const NATIVE_POPOVER_ID = 'chrono-native-inline-popover';
export const NATIVE_BACKDROP_ID = 'chrono-native-popover-backdrop';

export const NATIVE_CHAR_FILTER_PAGE_SIZE = 50;
export const NATIVE_USER_FILTER_PAGE_SIZE = 5;

const NATIVE_GROUP_ICON_SVG = '<svg class="chrono-inline-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>';
const NATIVE_CHEVRON_DOWN_SVG = '<svg class="chrono-inline-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
const NATIVE_PLUS_SVG = '<svg class="chrono-native-btn-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
const NATIVE_BATCH_SVG = '<svg class="chrono-native-btn-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
const NATIVE_CHECK_SVG = '<svg class="chrono-native-check-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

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

export function sliceForNativePage(items = [], page = 1, pageSize = NATIVE_USER_FILTER_PAGE_SIZE) {
  const arr = Array.isArray(items) ? items : [];
  const size = Math.max(1, Math.round(Number(pageSize) || NATIVE_USER_FILTER_PAGE_SIZE));
  const totalItems = arr.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const clampedPage = Math.min(totalPages, Math.max(1, Math.round(Number(page) || 1)));
  const startIdx = (clampedPage - 1) * size;
  const pageItems = arr.slice(startIdx, startIdx + size);
  return {
    items: pageItems,
    page: clampedPage,
    pageSize: size,
    totalPages,
    totalItems,
    start: totalItems > 0 ? startIdx + 1 : 0,
    end: totalItems > 0 ? Math.min(totalItems, startIdx + pageItems.length) : 0,
  };
}

export function formatNativePaginationRange(total, page = 1, pageSize = NATIVE_USER_FILTER_PAGE_SIZE, sep = '..') {
  const totalItems = Math.max(0, Math.round(Number(total) || 0));
  if (totalItems <= 0) return `0-0 ${sep} 0`;
  const size = Math.max(1, Math.round(Number(pageSize) || NATIVE_USER_FILTER_PAGE_SIZE));
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const clampedPage = Math.min(totalPages, Math.max(1, Math.round(Number(page) || 1)));
  const start = (clampedPage - 1) * size + 1;
  const end = Math.min(totalItems, clampedPage * size);
  return `${start}-${end} ${sep} ${totalItems}`;
}

export function readPaginationPageSize(containerEl, fallback = NATIVE_USER_FILTER_PAGE_SIZE) {
  const fb = Math.max(1, Math.round(Number(fallback) || 1));
  if (!containerEl || typeof containerEl.querySelector !== 'function') return fb;
  const sel = containerEl.querySelector('.J-paginationjs-size-select, select.paginationjs-size-select, select');
  if (!sel) return fb;
  const raw = String(sel.value ?? '').trim();
  const match = raw.match(/\d+/);
  const parsed = match ? Number(match[0]) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fb;
}

export function countNativeGroupItems(items = [], metaMap = {}, kind = 'user', groups = []) {
  const arr = Array.isArray(items) ? items : [];
  const meta = metaMap && typeof metaMap === 'object' ? metaMap : {};
  const isChar = kind === 'char';
  const ungroupedKey = isChar ? '__ungrouped__' : '__uncategorized__';
  const idFn = isChar ? item => item?.id : item => item?.avatar_id;
  const byGroup = {};
  (Array.isArray(groups) ? groups : []).forEach(g => {
    const clean = String(g || '').trim();
    if (clean) byGroup[clean] = 0;
  });
  let ungrouped = 0;
  for (const item of arr) {
    if (!item) continue;
    const id = idFn(item);
    const row = meta[id];
    const memberships = new Set(Array.isArray(row?.tags) ? row.tags : []);
    const series = isChar && String(row?.series || '').trim();
    if (series) memberships.add(series);
    if (!memberships.size) {
      ungrouped += 1;
      memberships.add(ungroupedKey);
    }
    for (const group of memberships) {
      if (Object.hasOwn(byGroup, group)) byGroup[group] += 1;
    }
  }
  return { total: arr.length, ungrouped, byGroup };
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

  // 0. Prefer direct placement beside #persona_duplicate_button (proven reliable on SillyTavern & TauriTavern 2.4.0)
  const dupPersonaBtn = scope.querySelector('#persona_duplicate_button');
  if (dupPersonaBtn?.parentElement && !dupPersonaBtn.closest?.('#snapshot-ext-root')) {
    return { container: dupPersonaBtn.parentElement, insertAfter: dupPersonaBtn, isHeading: false };
  }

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

  // 4. Fallback: persona controls header or current persona name/description container
  const fallbackWrap = scope.querySelector(
    '.persona_management_current_persona .flex-container, .persona_management_current_persona, #persona_controls, #persona_description_block .flex-container'
  );
  if (fallbackWrap && !isActionIconRow(fallbackWrap) && !fallbackWrap.closest?.('#snapshot-ext-root')) {
    return { container: fallbackWrap, isHeading: false };
  }

  return null;
}

function findCharVersionAnchor() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('rm_ch_create_block')
    || document.getElementById('form_create')
    || document.getElementById('character_popup')
    || document.getElementById('right-nav-panel')
    || document;

  const btnSelectors = [
    '#dupe_button',
    '#character_more_button',
    '#rm_button_selected_ch',
    '#character_popup_ok',
    '#create_button',
    '#export_button',
    '#avatar_controls .menu_button',
    '#form_create .character_name_block_buttons .menu_button',
  ];
  for (const sel of btnSelectors) {
    const el = scope.querySelector(sel);
    if (!el || el.closest?.('#snapshot-ext-root')) continue;
    const row = el.parentElement;
    if (!row || row.id === 'rm_print_characters_block' || row.id === 'right-nav-panel') continue;
    return { container: row, insertAfter: el };
  }

  const nameInput = scope.querySelector('#character_name_pole');
  if (nameInput?.parentElement && !nameInput.closest?.('#snapshot-ext-root')) {
    return { container: nameInput.parentElement, insertAfter: nameInput };
  }
  return null;
}

function setTriggerContent(btn, label, { withIcon = false } = {}) {
  const safeLabel = escapeHtml(label);
  const content = withIcon
    ? `${NATIVE_GROUP_ICON_SVG}<span>${safeLabel}</span>${NATIVE_CHEVRON_DOWN_SVG}`
    : `<span>${safeLabel}</span>${NATIVE_CHEVRON_DOWN_SVG}`;
  // Observers also see plugin insertions: avoid replacing unchanged trigger children.
  // HTML serialization expands self-closing SVG and normalizes entities.
  const cache = setTriggerContent.cache ??= new WeakMap();
  const prev = cache.get(btn);
  const html = btn.innerHTML;
  if (prev?.source === content && prev.html === html) return;
  if (html !== content) btn.innerHTML = content;
  cache.set(btn, { source: content, html: btn.innerHTML });
}

function findUserPaginationContainer() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('persona_management')
    || document.getElementById('persona_management_block')
    || document.getElementById('personas_block')
    || document;
  return document.getElementById('persona_pagination_container')
    || scope.querySelector('.paginationjs')
    || null;
}

function findCharPaginationContainer() {
  if (typeof document === 'undefined') return null;
  const scope = document.getElementById('rm_characters_block')
    || document.getElementById('right-nav-panel')
    || document;
  return document.getElementById('char_pagination_container')
    || document.getElementById('character_pagination')
    || scope.querySelector('#rm_print_characters_block ~ .paginationjs, .paginationjs')
    || null;
}

function readSearchInputValue(kind) {
  if (typeof document === 'undefined') return '';
  const ids = kind === 'char'
    ? ['character_search_bar']
    : ['persona_search_bar', 'personas_search'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && typeof el.value === 'string') return el.value.trim().toLowerCase();
  }
  return '';
}

function filterBySearchQuery(items, query, kind) {
  if (!query) return items;
  return items.filter(it => {
    if (!it) return false;
    const name = String(it.name || '').toLowerCase();
    const desc = String(kind === 'char' ? (it.descSnippet || '') : (it.description || '')).toLowerCase();
    return name.includes(query) || desc.includes(query);
  });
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
  getCurrentCharacter,
  getPersonas,
  getCharacters,
  onSwitchVersion,
  onSwitchCharVersion,
  onOpenUserTab,
  onOpenCharTab,
  onSelectPersona,
  onSelectCharacter,
  onCreatePersonaTag,
  onTogglePersonaTag,
  onCreateCharTag,
  onToggleCharTag,
  signal,
} = {}) {
  let activeUserTag = '';
  let activeCharTag = '';
  let activeUserPage = 1;
  let activeCharPage = 1;
  let activeUserTotalPages = 1;
  let activeCharTotalPages = 1;
  let openPopoverKind = ''; // '' | 'char' | 'user' | 'version' | 'char-version'
  let openPopoverAnchor = null;
  let popoverCreateOpen = false;
  let groupSearchTimer;
  let groupQuery = '';
  let popoverTab = 'filter'; // 'filter' | 'assign'
  let userObs = null;
  let userObsRoot = null;
  let charObs = null;
  let charObsRoot = null;
  let charPanelObs = null;
  let charPanelObsRoot = null;
  let userPanelObs = null;
  let userPanelObsRoot = null;
  const boundLists = new WeakSet();
  const rendering = new Set();
  function guarded(kind, render) {
    if (signal?.aborted || rendering.has(kind)) return;
    rendering.add(kind);
    try { render(); } finally { rendering.delete(kind); }
  }
  function setAttr(el, key, value) {
    if (el.getAttribute(key) !== value) el.setAttribute(key, value);
  }
  function setProp(el, key, value) {
    if (el[key] !== value) el[key] = value;
  }
  let isMutatingUserList = false;
  let isMutatingCharList = false;
  let userFilterTimer = null;
  let charFilterTimer = null;
  let charPanelTimer = null;
  let userPanelTimer = null;
  const boundPagContainers = new WeakSet();
  const savedPagState = new WeakMap();
  const boundViewToggles = new WeakSet();
  const boundSearchInputs = new WeakSet();

  const isCharOn = () => typeof isCharBarEnabled === 'function'
    ? !!isCharBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isUserTagOn = () => typeof isUserTagBarEnabled === 'function'
    ? !!isUserTagBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);
  const isPersonaOn = () => typeof isPersonaBarEnabled === 'function'
    ? !!isPersonaBarEnabled()
    : (typeof isEnabled === 'function' ? !!isEnabled() : false);

  function detectHostIsDark() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
      const style = window.getComputedStyle(document.documentElement);
      const parseRgb = str => {
        const m = String(str || '').match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) return null;
        const a = m[4] == null ? 1 : Number(m[4]);
        if (a < 0.1) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3])];
      };
      const tint = parseRgb(style.getPropertyValue('--SmartThemeBlurTintColor'));
      const bg = tint || parseRgb(window.getComputedStyle(document.body).backgroundColor);
      if (bg) {
        const lum = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
        return lum < 0.5;
      }
      return !!window.matchMedia?.('(prefers-color-scheme: dark)')?.matches;
    } catch (_) {
      return false;
    }
  }

  function closePopover() {
    clearTimeout(groupSearchTimer);
    groupQuery = '';
    openPopoverKind = '';
    openPopoverAnchor = null;
    popoverCreateOpen = false;
    popoverTab = 'filter';
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_BACKDROP_ID)?.remove();
    document.getElementById(NATIVE_POPOVER_ID)?.remove();
    document.querySelectorAll('.chrono-inline-trigger.is-open').forEach(el => {
      el.classList.remove('is-open');
      el.setAttribute('aria-expanded', 'false');
    });
  }

  function positionPopover(pop, anchor) {
    if (!pop) return;
    const viewport = window.visualViewport;
    const vw = viewport?.width || window.innerWidth;
    const vh = viewport?.height || window.innerHeight;
    const x = viewport?.offsetLeft || 0;
    const y = viewport?.offsetTop || 0;
    pop.classList.toggle('is-sheet', false);
    setProp(pop.style, 'width', `${Math.min(296, Math.max(0, vw - 16))}px`);
    setProp(pop.style, 'maxHeight', `${Math.min(380, Math.max(0, vh - 16))}px`);
    if (!anchor?.getBoundingClientRect) return;
    const rect = anchor.getBoundingClientRect();
    const width = pop.offsetWidth || Math.min(296, vw - 16);
    const height = pop.offsetHeight || Math.min(260, vh - 16);
    const left = Math.max(x + 8, Math.min(rect.left, x + vw - width - 8));
    const preferredTop = rect.bottom + 6 + height > y + vh - 8 ? rect.top - height - 6 : rect.bottom + 6;
    const top = Math.max(y + 8, Math.min(preferredTop, y + vh - height - 8));
    setProp(pop.style, 'left', `${Math.round(left)}px`);
    setProp(pop.style, 'top', `${Math.round(top)}px`);
  }

  function repositionOpenPopover() {
    const pop = document.getElementById(NATIVE_POPOVER_ID);
    if (pop && openPopoverAnchor?.isConnected) positionPopover(pop, openPopoverAnchor);
  }
  const schedulePopoverPosition = createFrameScheduler(repositionOpenPopover, signal);
  window.addEventListener('resize', schedulePopoverPosition, { signal });
  window.visualViewport?.addEventListener('resize', schedulePopoverPosition, { signal });
  window.visualViewport?.addEventListener('scroll', schedulePopoverPosition, { signal });

  function openInlinePopover(kind, anchor, itemsHtml, onItemClick, onKeyDown) {
    if (typeof document === 'undefined' || !anchor) return;
    if (openPopoverKind === kind && openPopoverAnchor === anchor && document.getElementById(NATIVE_POPOVER_ID)) {
      closePopover();
      return;
    }
    closePopover();
    popoverCreateOpen = false;
    popoverTab = 'filter';
    openPopoverKind = kind;
    openPopoverAnchor = anchor;
    anchor.classList.add('is-open');
    anchor.setAttribute('aria-expanded', 'true');

    const isDark = detectHostIsDark();
    const pop = document.createElement('div');
    pop.id = NATIVE_POPOVER_ID;
    pop.className = `chrono-native-popover ${isDark ? 'is-dark' : 'is-light'}`;
    pop.setAttribute('role', (kind === 'version' || kind === 'char-version') ? 'menu' : 'dialog');
    pop.innerHTML = itemsHtml;
    pop.groupHtml = itemsHtml;

    const stop = ev => ev.stopPropagation();
    pop.addEventListener('pointerdown', stop, { signal });
    pop.addEventListener('mousedown', stop, { signal });
    pop.addEventListener('touchstart', stop, { signal, passive: true });
    pop.addEventListener('keydown', ev => {
      ev.stopPropagation();
      onKeyDown?.(ev, pop);
    }, { signal });
    pop.addEventListener('click', ev => {
      ev.stopPropagation();
      onItemClick?.(ev, pop);
    }, { signal });

    if (kind === 'char' || kind === 'user') {
      const scheduleGroupSearch = ev => {
        if (!ev.target.matches('[data-chrono-group-search]') || ev.isComposing) return;
        groupQuery = ev.target.value;
        clearTimeout(groupSearchTimer);
        groupSearchTimer = setTimeout(() => {
          if (pop.isConnected) applyGroupSearch(pop);
        }, 120);
      };
      pop.addEventListener('input', scheduleGroupSearch, { signal });
      pop.addEventListener('compositionend', scheduleGroupSearch, { signal });
    }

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

  function restoreNativePaginationState(container) {
    if (!container) return;
    const saved = savedPagState.get(container);
    if (!saved) return;
    const navEl = container.querySelector('.paginationjs-nav, .J-paginationjs-nav');
    if (navEl && saved.navText != null) setProp(navEl, 'textContent', saved.navText);
    for (const entry of saved.btnStates || []) {
      if (!entry.el || !entry.el.isConnected) continue;
      entry.el.classList.toggle('disabled', entry.hadDisabledClass);
      if ('disabled' in entry.el) setProp(entry.el, 'disabled', entry.hadDisabledProp);
      if (entry.origAriaDisabled == null) entry.el.removeAttribute('aria-disabled');
      else setAttr(entry.el, 'aria-disabled', entry.origAriaDisabled);
    }
    const pagesEl = container.querySelector('.paginationjs-pages');
    if (pagesEl) {
      pagesEl.querySelectorAll('.paginationjs-page').forEach(el => {
        el.classList.toggle('active', saved.origActivePageNum != null && el.getAttribute('data-num') === saved.origActivePageNum);
      });
    }
    savedPagState.delete(container);
    container.removeAttribute('data-chrono-paging');
  }

  function updateNativePaginationState(container, paged) {
    if (!container || !paged) return;
    if (!savedPagState.has(container)) {
      const navEl = container.querySelector('.paginationjs-nav, .J-paginationjs-nav');
      const btnNodes = Array.from(container.querySelectorAll('.paginationjs-first, .paginationjs-prev, .paginationjs-next, .paginationjs-last'));
      const activeEl = container.querySelector('.paginationjs-page.active');
      savedPagState.set(container, {
        navText: navEl ? navEl.textContent : null,
        btnStates: btnNodes.flatMap(el => [el, el.querySelector?.('a, button')].filter(Boolean)).map(el => ({
          el,
          hadDisabledClass: el.classList.contains('disabled'),
          hadDisabledProp: 'disabled' in el ? !!el.disabled : false,
          origAriaDisabled: el.getAttribute('aria-disabled'),
        })),
        origActivePageNum: activeEl ? activeEl.getAttribute('data-num') : null,
      });
    }
    setAttr(container, 'data-chrono-paging', '1');
    const navEl = container.querySelector('.paginationjs-nav, .J-paginationjs-nav');
    if (navEl) {
      const sep = /\bof\b/i.test(String(savedPagState.get(container)?.navText || '')) ? 'of' : '..';
      setProp(navEl, 'textContent', formatNativePaginationRange(paged.totalItems, paged.page, paged.pageSize, sep));
    }
    const atFirst = paged.page <= 1;
    const atLast = paged.page >= paged.totalPages;
    const applyDisabled = (sel, disabled) => {
      container.querySelectorAll(sel).forEach(el => {
        el.classList.toggle('disabled', disabled);
        setAttr(el, 'aria-disabled', disabled ? 'true' : 'false');
        if ('disabled' in el) setProp(el, 'disabled', disabled);
        const innerBtn = el.querySelector?.('a, button');
        if (innerBtn) {
          if ('disabled' in innerBtn) setProp(innerBtn, 'disabled', disabled);
          setAttr(innerBtn, 'aria-disabled', disabled ? 'true' : 'false');
        }
      });
    };
    applyDisabled('.paginationjs-first, .paginationjs-prev', atFirst);
    applyDisabled('.paginationjs-next, .paginationjs-last', atLast);
    container.querySelectorAll('.paginationjs-page[data-num]').forEach(el => {
      const num = Number(el.getAttribute('data-num'));
      el.classList.toggle('active', num === paged.page);
    });
  }

  function bindNativePagination(kind, container) {
    if (!container || boundPagContainers.has(container)) return;
    boundPagContainers.add(container);

    container.addEventListener('change', ev => {
      const sel = ev.target?.closest?.('.J-paginationjs-size-select, select.paginationjs-size-select, select');
      if (!sel) return;
      const isUser = kind === 'user';
      if (isUser && !activeUserTag) return;
      if (!isUser && !activeCharTag) return;
      if (isUser) activeUserPage = 1;
      else activeCharPage = 1;
      setTimeout(() => {
        if (isUser && activeUserTag) applyUserFilter();
        if (!isUser && activeCharTag) applyCharFilter();
      }, 60);
    }, { capture: true, signal });

    container.addEventListener('click', ev => {
      const isUser = kind === 'user';
      if (isUser && !activeUserTag) return;
      if (!isUser && !activeCharTag) return;
      const ctrl = ev.target?.closest?.(
        '.paginationjs-first, .paginationjs-prev, .paginationjs-next, .paginationjs-last, .paginationjs-page[data-num]',
      );
      if (!ctrl) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation?.();
      if (ctrl.classList.contains('disabled') || ctrl.disabled) return;

      const curPage = isUser ? activeUserPage : activeCharPage;
      const totalPages = isUser ? activeUserTotalPages : activeCharTotalPages;
      let nextPage = curPage;
      if (ctrl.classList.contains('paginationjs-first')) nextPage = 1;
      else if (ctrl.classList.contains('paginationjs-prev')) nextPage = Math.max(1, curPage - 1);
      else if (ctrl.classList.contains('paginationjs-next')) nextPage = Math.min(totalPages, curPage + 1);
      else if (ctrl.classList.contains('paginationjs-last')) nextPage = totalPages;
      else if (ctrl.hasAttribute('data-num')) {
        const n = Number(ctrl.getAttribute('data-num'));
        if (Number.isFinite(n) && n >= 1) nextPage = Math.min(totalPages, Math.round(n));
      }
      if (nextPage === curPage) return;

      if (isUser) {
        activeUserPage = nextPage;
        applyUserFilter();
        const listEl = document.getElementById('user_avatar_block');
        if (listEl) listEl.scrollTop = 0;
      } else {
        activeCharPage = nextPage;
        applyCharFilter();
        const listEl = document.getElementById('rm_print_characters_block');
        if (listEl) listEl.scrollTop = 0;
      }
    }, { capture: true, signal });
  }

  function bindViewToggleAndSearch(kind) {
    if (typeof document === 'undefined') return;
    const toggleSelectors = kind === 'user'
      ? ['#persona_view_toggle', '.persona_view_toggle', '#persona_grid_toggle']
      : ['#character_view_toggle', '.character_view_toggle', '#character_grid_toggle'];
    for (const sel of toggleSelectors) {
      document.querySelectorAll(sel).forEach(el => {
        if (boundViewToggles.has(el) || el.closest?.('#snapshot-ext-root')) return;
        boundViewToggles.add(el);
        el.addEventListener('click', () => {
          setTimeout(() => {
            if (kind === 'user' && activeUserTag) applyUserFilter();
            if (kind === 'char' && activeCharTag) applyCharFilter();
          }, 40);
        }, { signal });
      });
    }
    const searchIds = kind === 'user'
      ? ['persona_search_bar', 'personas_search']
      : ['character_search_bar'];
    for (const id of searchIds) {
      const input = document.getElementById(id);
      if (!input || boundSearchInputs.has(input)) continue;
      boundSearchInputs.add(input);
      let isComposing = false;
      const triggerNativeFilter = () => {
        if (isComposing) return;
        if (kind === 'user' && activeUserTag) {
          activeUserPage = 1;
          if (userFilterTimer) clearTimeout(userFilterTimer);
          userFilterTimer = setTimeout(() => { userFilterTimer = null; applyUserFilter(); }, 120);
        }
        if (kind === 'char' && activeCharTag) {
          activeCharPage = 1;
          if (charFilterTimer) clearTimeout(charFilterTimer);
          charFilterTimer = setTimeout(() => { charFilterTimer = null; applyCharFilter(); }, 120);
        }
      };
      input.addEventListener('compositionstart', () => { isComposing = true; }, { signal });
      input.addEventListener('compositionend', () => { isComposing = false; triggerNativeFilter(); }, { signal });
      input.addEventListener('input', ev => {
        if (ev?.isComposing || isComposing) return;
        triggerNativeFilter();
      }, { signal });
    }
  }

  function resolveCurrentCharInfo() {
    if (typeof getCurrentCharacter === 'function') {
      const c = getCurrentCharacter();
      if (c && (c.id || c.avatar)) return c;
    }
    if (typeof document === 'undefined') return null;
    const sel = document.querySelector('#rm_print_characters_block .character_select.selected');
    if (!sel) return null;
    const av = extractNativeCharCardAvatar(sel);
    const nm = sel.querySelector('.ch_name')?.textContent?.trim() || av;
    return av ? { id: av, avatar: av, name: nm } : null;
  }

  function buildGroupPopoverHtml(kind) {
    const isChar = kind === 'char';
    const store = getStore?.() || {};
    const items = isChar
      ? (typeof getCharacters === 'function' ? (getCharacters() || []) : [])
      : (typeof getPersonas === 'function' ? (getPersonas() || []) : []);
    const meta = isChar ? (store.charMeta || {}) : (store.personaMeta || {});
    const groups = isChar
      ? collectNativeCharCategories(store.charTags, store.charMeta)
      : (Array.isArray(store.personaTags) ? store.personaTags : []);
    const activeTag = isChar ? activeCharTag : activeUserTag;
    const ungroupedKey = isChar ? '__ungrouped__' : '__uncategorized__';
    const ungroupedLabel = isChar ? '未分组' : '未分类';
    const dataAttr = isChar ? 'data-chrono-ctag' : 'data-chrono-utag';
    const counts = countNativeGroupItems(items, meta, kind, groups);

    const curItem = isChar ? resolveCurrentCharInfo() : (getCurrentPersona?.() || null);
    const curId = isChar ? String(curItem?.id || curItem?.avatar || '') : String(curItem?.avatar_id || '');
    const curName = String(curItem?.name || curId || '').trim();
    const curMeta = curId ? (meta[curId] || {}) : null;
    const curTags = new Set(Array.isArray(curMeta?.tags) ? curMeta.tags : []);
    if (isChar && curMeta?.series) curTags.add(String(curMeta.series).trim());

    const activeTab = curId ? popoverTab : 'filter';

    const headerHtml = curId
      ? `
        <div class="chrono-native-seg" role="tablist" aria-label="分组操作">
          <button type="button" role="tab" aria-selected="${activeTab === 'filter'}" class="chrono-native-seg-btn ${activeTab === 'filter' ? 'is-active' : ''}" data-chrono-pop-tab="filter">筛选</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'assign'}" class="chrono-native-seg-btn ${activeTab === 'assign' ? 'is-active' : ''}" data-chrono-pop-tab="assign" title="给「${escapeHtml(curName)}」分组"><span class="chrono-native-seg-label">给「${escapeHtml(truncateLabel(curName, 7))}」分组</span></button>
        </div>`
      : '<div class="chrono-native-pop-title">按分组筛选</div>';

    const filterBody = `
      <div class="chrono-native-chip-grid is-top-row">
        <button type="button" class="chrono-native-chip ${activeTag === '' ? 'is-active' : ''}" ${dataAttr}="">
          <span class="chrono-native-chip-label">全部</span>
          <span class="chrono-native-chip-count">${counts.total}</span>
        </button>
        <button type="button" class="chrono-native-chip ${activeTag === ungroupedKey ? 'is-active' : ''}" ${dataAttr}="${ungroupedKey}">
          <span class="chrono-native-chip-label">${ungroupedLabel}</span>
          <span class="chrono-native-chip-count">${counts.ungrouped}</span>
        </button>
      </div>
      ${groups.length
        ? `<div class="chrono-native-chip-grid">
            ${groups.map(tg => `
              <button type="button" class="chrono-native-chip ${activeTag === tg ? 'is-active' : ''}" ${dataAttr}="${escapeHtml(tg)}" title="${escapeHtml(tg)}">
                <span class="chrono-native-chip-label">${escapeHtml(tg)}</span>
                <span class="chrono-native-chip-count">${counts.byGroup[tg] ?? 0}</span>
              </button>`).join('')}
          </div>`
        : '<div class="chrono-native-pop-hint">还没有分组，可在下方直接新建</div>'}
    `;

    const assignBody = groups.length
      ? `<div class="chrono-native-chip-grid is-assign-grid">
          ${groups.map(tg => {
            const checked = curTags.has(tg);
            return `
              <button type="button" class="chrono-native-chip is-assign ${checked ? 'is-active' : ''}" data-chrono-assign-tag="${escapeHtml(tg)}" data-chrono-target-id="${escapeHtml(curId)}" aria-pressed="${checked ? 'true' : 'false'}" title="${escapeHtml(tg)}">
                <span class="chrono-native-chip-label">${escapeHtml(tg)}</span>
                <span class="chrono-native-chip-check" aria-hidden="true">${checked ? NATIVE_CHECK_SVG : ''}</span>
              </button>`;
          }).join('')}
        </div>`
      : '<div class="chrono-native-pop-hint">还没有分组，可在下方新建并自动加入</div>';

    const createBlock = popoverCreateOpen
      ? `
        <div class="chrono-native-pop-create">
          <div class="chrono-native-pop-create-row">
            <input type="text" class="chrono-native-pop-input" data-chrono-create-input="1" maxlength="24" placeholder="输入分组名…" />
            <button type="button" class="chrono-native-pop-btn is-primary" data-chrono-create-confirm="1">确定</button>
            <button type="button" class="chrono-native-pop-btn" data-chrono-create-cancel="1">取消</button>
          </div>
          ${curId ? `<label class="chrono-native-pop-check is-compact"><input type="checkbox" class="chrono-native-sr-check" data-chrono-create-assign="1" checked /><span class="chrono-native-check-box" aria-hidden="true">${NATIVE_CHECK_SVG}</span><span>同时加入当前「${escapeHtml(truncateLabel(curName, 8))}」</span></label>` : ''}
        </div>`
      : '';

    const footerHtml = `
      <div class="chrono-native-pop-foot">
        <button type="button" class="chrono-native-foot-btn" data-chrono-create-open="1">${NATIVE_PLUS_SVG}<span>新建分组</span></button>
        <button type="button" class="chrono-native-foot-btn" data-chrono-batch-open="1">${NATIVE_BATCH_SVG}<span>批量整理</span></button>
      </div>
    `;

    return `
      <div class="chrono-native-pop-head">${headerHtml}</div>
      ${groups.length ? `<input type="search" class="chrono-native-pop-input chrono-native-group-search" data-chrono-group-search aria-label="搜索分组" placeholder="搜索分组…" value="${escapeHtml(groupQuery)}">` : ''}
      <div class="chrono-native-pop-body">${activeTab === 'assign' ? assignBody : filterBody}</div>
      ${createBlock}
      ${footerHtml}
    `;
  }

  function normalizeClonedAvatarImg(img, src, alt) {
    if (!img) return;
    img.removeAttribute?.('srcset');
    img.removeAttribute?.('data-src');
    img.setAttribute?.('loading', 'eager');
    img.setAttribute?.('decoding', 'async');
    if (src && img.getAttribute?.('src') !== src) {
      img.setAttribute?.('src', src);
    }
    if (alt != null) img.setAttribute?.('alt', alt);
  }

  function canUseInPlaceNativeNodes(nativeCards, resolvedNodes) {
    if (!Array.isArray(nativeCards) || !nativeCards.length) return false;
    if (!Array.isArray(resolvedNodes) || !resolvedNodes.length) return false;
    const order = new Map(nativeCards.map((card, i) => [card, i]));
    let lastIdx = -1;
    for (const node of resolvedNodes) {
      if (!node) return false;
      const idx = order.get(node) ?? -1;
      if (idx <= lastIdx) return false;
      lastIdx = idx;
    }
    return true;
  }

  function isChronoManagedNode(node) {
    return !!(node && node.nodeType === 1 && node.getAttribute?.('data-chrono-cloned') === '1');
  }

  function hasExternalListMutation(records) {
    if (!Array.isArray(records) || !records.length) return false;
    for (const rec of records) {
      if (!rec) continue;
      if (rec.type === 'childList') {
        const added = rec.addedNodes ? Array.from(rec.addedNodes) : [];
        const removed = rec.removedNodes ? Array.from(rec.removedNodes) : [];
        if (added.some(n => n.nodeType === 1 && !isChronoManagedNode(n))) return true;
        if (removed.some(n => n.nodeType === 1 && !isChronoManagedNode(n))) return true;
      } else if (rec.type === 'attributes' && rec.attributeName === 'class') {
        if (rec.target?.classList?.contains?.('chrono-native-hidden')) return true;
      }
    }
    return false;
  }

  function cleanupClonedUserNodes(nativeList) {
    if (!nativeList) return;
    nativeList.querySelectorAll('[data-chrono-cloned="1"]').forEach(el => el.remove());
  }

  function clearUserInPlaceFilter(nativeList) {
    if (!nativeList) return;
    cleanupClonedUserNodes(nativeList);
    nativeList.querySelectorAll('.avatar-container.chrono-native-hidden').forEach(el => {
      el.classList.remove('chrono-native-hidden');
    });
  }

  function removeUserFilterList() {
    if (isMutatingUserList) return;
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_USER_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('user_avatar_block');
    if (nativeList) {
      isMutatingUserList = true;
      try {
        nativeList.classList?.toggle('chrono-native-hidden', false);
        if (nativeList.dataset) delete nativeList.dataset.chronoRenderSig;
        clearUserInPlaceFilter(nativeList);
      } finally {
        try { userObs?.takeRecords?.(); } catch (_) {}
        isMutatingUserList = false;
      }
    }
    const pagContainer = findUserPaginationContainer();
    if (pagContainer) restoreNativePaginationState(pagContainer);
  }

  function bindNativeUserListClick(nativeList) {
    if (!nativeList || boundLists.has(nativeList)) return;
    boundLists.add(nativeList);
    nativeList.addEventListener('click', ev => {
      const pageBtn = ev.target?.closest?.('[data-chrono-upage]');
      if (pageBtn) {
        ev.stopPropagation();
        if (pageBtn.disabled) return;
        activeUserPage = Math.max(1, Number(pageBtn.getAttribute('data-chrono-upage')) || 1);
        applyUserFilter();
        nativeList.scrollTop = 0;
        return;
      }
      const clonedCard = ev.target?.closest?.('[data-chrono-cloned="1"].avatar-container');
      if (clonedCard) {
        ev.stopPropagation();
        const aid = clonedCard.getAttribute('data-chrono-avatar-id') || '';
        if (aid) {
          nativeList.querySelectorAll('.avatar-container').forEach(card => {
            const cid = card.getAttribute('data-avatar-id') || card.getAttribute('data-chrono-avatar-id') || '';
            card.classList.toggle('selected', !!cid && cid === aid);
          });
          if (typeof onSelectPersona === 'function') {
            onSelectPersona(aid);
          }
        }
      }
    }, { signal });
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
      card.style?.removeProperty?.('display');
      if (isSelected) card.classList.add('selected');
      card.setAttribute('data-chrono-cloned', '1');
      card.setAttribute('data-avatar-id', aid);
      card.setAttribute('data-chrono-avatar-id', aid);
      card.setAttribute('title', nameText);

      // Remove default/lock badges cloned from sample card if present
      card.querySelectorAll('.default_persona_badge, .fa-crown, .fa-lock, .persona_management_lock_icon').forEach(n => n.remove());

      const img = card.querySelector('img');
      if (img) {
        normalizeClonedAvatarImg(img, src, nameText);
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
    fallback.setAttribute('data-chrono-cloned', '1');
    fallback.setAttribute('data-avatar-id', aid);
    fallback.setAttribute('data-chrono-avatar-id', aid);
    fallback.setAttribute('title', nameText);
    const nameEsc = escapeHtml(nameText);
    const descEsc = escapeHtml(descText);
    fallback.innerHTML = `
      <div class="avatar">${src ? `<img src="${src}" alt="${nameEsc}" loading="eager" decoding="async" />` : ''}</div>
      <div class="ch_additional_info">
        <div class="ch_name">${nameEsc}</div>
        <div class="ch_description">${descEsc}</div>
      </div>
    `;
    return fallback;
  }

  function applyUserFilter() { guarded('applyUserFilter', renderApplyUserFilter); }

  function renderApplyUserFilter() {
    if (isMutatingUserList) return;
    if (typeof document === 'undefined') return;
    // Remove legacy sibling wrapper container if ever present
    document.getElementById(NATIVE_USER_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('user_avatar_block');
    if (!nativeList) return;
    nativeList.classList?.toggle('chrono-native-hidden', false);
    if (!activeUserTag) {
      removeUserFilterList();
      return;
    }

    bindNativeUserListClick(nativeList);
    bindViewToggleAndSearch('user');
    const pagContainer = findUserPaginationContainer();
    if (pagContainer) bindNativePagination('user', pagContainer);
    const pageSize = readPaginationPageSize(pagContainer, NATIVE_USER_FILTER_PAGE_SIZE);

    const store = getStore?.();
    const meta = store?.personaMeta || {};
    const allPersonas = typeof getPersonas === 'function' ? (getPersonas() || []) : [];
    const curAvatarId = getCurrentPersona?.()?.avatar_id || '';
    const query = readSearchInputValue('user');
    const matchedRaw = filterPersonasForNativeBar(allPersonas, meta, activeUserTag);
    const matched = filterBySearchQuery(matchedRaw, query, 'user');
    const paged = sliceForNativePage(matched, activeUserPage, pageSize);
    activeUserPage = paged.page;
    activeUserTotalPages = paged.totalPages;

    isMutatingUserList = true;
    try {
      const nativeCards = Array.from(nativeList.querySelectorAll('.avatar-container'))
        .filter(el => el.getAttribute('data-chrono-cloned') !== '1');

      if (!matched.length) {
        if (nativeList.querySelector('.chrono-native-char-empty[data-chrono-cloned]')) {
          nativeCards.forEach(c => c.classList.toggle('chrono-native-hidden', true));
          if (pagContainer) updateNativePaginationState(pagContainer, paged);
          return;
        }
        cleanupClonedUserNodes(nativeList);
        if (nativeList.dataset) delete nativeList.dataset.chronoRenderSig;
        nativeCards.forEach(c => c.classList.toggle('chrono-native-hidden', true));
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chrono-native-char-empty';
        emptyEl.setAttribute('data-chrono-cloned', '1');
        emptyEl.textContent = '该分组下暂无 User 人设';
        nativeList.appendChild(emptyEl);
        if (pagContainer) updateNativePaginationState(pagContainer, paged);
        return;
      }

      const nativeById = new Map();
      nativeCards.forEach(card => {
        const id = String(card.getAttribute('data-avatar-id') || card.dataset?.avatarId || '');
        if (id) nativeById.set(id, card);
      });

      const resolvedNativeNodes = paged.items.map(p => nativeById.get(String(p.avatar_id || '')) || null);
      const canFilterInPlace = canUseInPlaceNativeNodes(nativeCards, resolvedNativeNodes);

      // Layer 1: Pure in-place show/hide of original native `.avatar-container` nodes (100% native grid/list, zero image re-decode)
      if (canFilterInPlace) {
        const pagerKey = !pagContainer && paged.totalPages > 1 ? 'pager:' + paged.page + '/' + paged.totalPages : '';
        const keepPager = pagerKey && nativeList.dataset?.chronoRenderSig === pagerKey
          && nativeList.querySelector('.chrono-native-pager[data-chrono-cloned]');
        if (!keepPager) {
          cleanupClonedUserNodes(nativeList);
          if (nativeList.dataset) {
            if (pagerKey) nativeList.dataset.chronoRenderSig = pagerKey;
            else delete nativeList.dataset.chronoRenderSig;
          }
        }
        const showSet = new Set(resolvedNativeNodes);
        nativeCards.forEach(card => {
          const visible = showSet.has(card);
          card.classList.toggle('chrono-native-hidden', !visible);
          if (visible) card.style?.removeProperty?.('display');
        });
        if (pagContainer) {
          updateNativePaginationState(pagContainer, paged);
        } else if (pagerKey && !keepPager) {
          const pager = document.createElement('div');
          pager.className = 'chrono-native-pager';
          pager.setAttribute('data-chrono-cloned', '1');
          pager.setAttribute('aria-label', '分组结果分页');
          pager.innerHTML = `
            <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-upage="${paged.page - 1}" ${paged.page <= 1 ? 'disabled' : ''}>上一页</button>
            <span class="chrono-native-pager-info">${paged.page} / ${paged.totalPages}</span>
            <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-upage="${paged.page + 1}" ${paged.page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
          `;
          nativeList.appendChild(pager);
        }
        return;
      }

      // Layer 2: Cross-page results — hide originals via class and mount cloned native `.avatar-container` nodes directly inside `#user_avatar_block`
      const renderSig = JSON.stringify([
        activeUserTag,
        paged.page,
        paged.pageSize,
        paged.totalItems,
        curAvatarId,
        !!pagContainer, paged.items.map(p => [p.avatar_id, p.name, p.description]),
      ]);
      const existingClones = nativeList.querySelectorAll('[data-chrono-cloned="1"].avatar-container');
      if (nativeList.dataset?.chronoRenderSig === renderSig && existingClones.length === paged.items.length) {
        nativeCards.forEach(card => card.classList.toggle('chrono-native-hidden', true));
        if (pagContainer) updateNativePaginationState(pagContainer, paged);
        return;
      }

      cleanupClonedUserNodes(nativeList);
      nativeCards.forEach(card => card.classList.toggle('chrono-native-hidden', true));
      const templateCard = nativeCards.find(c => !c.classList.contains('selected') && !c.classList.contains('default_persona'))
        || nativeCards[0]
        || null;

      const frag = document.createDocumentFragment();
      paged.items.forEach(p => {
        const existingNode = nativeById.get(String(p.avatar_id || ''));
        if (existingNode) {
          const cloned = existingNode.cloneNode(true);
          cloned.classList.remove('chrono-native-hidden');
          cloned.style?.removeProperty?.('display');
          cloned.setAttribute('data-chrono-cloned', '1');
          cloned.setAttribute('data-chrono-avatar-id', String(p.avatar_id || ''));
          normalizeClonedAvatarImg(cloned.querySelector('img'), '', null);
          frag.appendChild(cloned);
        } else {
          frag.appendChild(buildClonedNativePersonaCard(templateCard, p, curAvatarId));
        }
      });

      if (pagContainer) {
        updateNativePaginationState(pagContainer, paged);
      } else if (paged.totalPages > 1) {
        const pager = document.createElement('div');
        pager.className = 'chrono-native-pager';
        pager.setAttribute('data-chrono-cloned', '1');
        pager.setAttribute('aria-label', '分组结果分页');
        pager.innerHTML = `
          <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-upage="${paged.page - 1}" ${paged.page <= 1 ? 'disabled' : ''}>上一页</button>
          <span class="chrono-native-pager-info">${paged.page} / ${paged.totalPages}</span>
          <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-upage="${paged.page + 1}" ${paged.page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
        `;
        frag.appendChild(pager);
      }

      nativeList.appendChild(frag);
      if (nativeList.dataset) nativeList.dataset.chronoRenderSig = renderSig;
    } finally {
      try { userObs?.takeRecords?.(); } catch (_) {}
      isMutatingUserList = false;
    }
  }

  function cleanupClonedCharNodes(nativeList) {
    if (!nativeList) return;
    nativeList.querySelectorAll('[data-chrono-cloned="1"]').forEach(el => el.remove());
  }

  function removeCharFilterList() {
    if (isMutatingCharList) return;
    if (typeof document === 'undefined') return;
    document.getElementById(NATIVE_CHAR_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('rm_print_characters_block');
    if (nativeList) {
      isMutatingCharList = true;
      try {
        cleanupClonedCharNodes(nativeList);
        if (nativeList.dataset) delete nativeList.dataset.chronoRenderSig;
        nativeList.classList?.toggle('chrono-native-hidden', false);
        nativeList.querySelectorAll('.character_select.chrono-native-hidden, .group_select.chrono-native-hidden').forEach(el => {
          el.classList.remove('chrono-native-hidden');
        });
      } finally {
        try { charObs?.takeRecords?.(); } catch (_) {}
        isMutatingCharList = false;
      }
    }
    const pagContainer = findCharPaginationContainer();
    if (pagContainer) restoreNativePaginationState(pagContainer);
  }

  function bindNativeCharListClick(nativeList) {
    if (!nativeList || boundLists.has(nativeList)) return;
    boundLists.add(nativeList);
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
      card.style?.removeProperty?.('display');
      card.classList.add('character_select');
      card.setAttribute('data-chrono-cloned', '1');
      card.setAttribute('data-chrono-char-avatar', avFile);
      card.setAttribute('data-chrono-char-id', String(ch?.id || avFile));
      if (chidStr) card.setAttribute('chid', chidStr);
      card.setAttribute('title', nameText);

      const favIcon = card.querySelector('.fav_icon, .fa-star.fav_icon');
      if (favIcon) {
        favIcon.classList.toggle('is_fav', !!ch?.fav);
        favIcon.classList.toggle('chrono-native-hidden', !ch?.fav);
        if (ch?.fav) favIcon.style?.removeProperty?.('display');
      }

      const img = card.querySelector('img');
      if (img) {
        normalizeClonedAvatarImg(img, src, nameText);
      }

      const nameEl = card.querySelector('.ch_name');
      if (nameEl) nameEl.textContent = nameText;

      const descEl = card.querySelector('.ch_description');
      if (descEl) descEl.textContent = String(ch?.descSnippet || '');

      const verEl = card.querySelector('.character_version_number, .ch_version, .character_version');
      if (verEl) {
        const ver = String(ch?.characterVersion || '');
        verEl.textContent = ver;
        verEl.classList.toggle('chrono-native-hidden', !ver);
        if (ver) verEl.style?.removeProperty?.('display');
      }

      // Clear stale chat size / date counters if present on cloned template
      const favBadge = card.querySelector('.ch_fav');
      if (favBadge) {
        favBadge.classList.toggle('chrono-native-hidden', !ch?.fav);
        if (ch?.fav) favBadge.style?.removeProperty?.('display');
      }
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
      <div class="avatar">${src ? `<img src="${src}" alt="${nameEsc}" loading="eager" decoding="async" />` : ''}</div>
      <div class="character_select_container">
        <div class="ch_name">${nameEsc}</div>
        ${descEsc ? `<div class="ch_description">${descEsc}</div>` : ''}
      </div>
      ${verEsc ? `<div class="character_version_number">${verEsc}</div>` : ''}
    `;
    return fallback;
  }

  function applyCharFilter() { guarded('applyCharFilter', renderApplyCharFilter); }

  function renderApplyCharFilter() {
    if (isMutatingCharList) return;
    if (typeof document === 'undefined') return;
    // Remove legacy fake list container if ever present
    document.getElementById(NATIVE_CHAR_FILTER_LIST_ID)?.remove();
    const nativeList = document.getElementById('rm_print_characters_block');
    if (!nativeList) return;
    nativeList.classList?.toggle('chrono-native-hidden', false);
    if (!activeCharTag) {
      removeCharFilterList();
      return;
    }

    bindNativeCharListClick(nativeList);
    if (isCharOn()) bindViewToggleAndSearch('char');
    const pagContainer = findCharPaginationContainer();
    if (isCharOn() && pagContainer) bindNativePagination('char', pagContainer);
    const pageSize = readPaginationPageSize(pagContainer, NATIVE_CHAR_FILTER_PAGE_SIZE);

    const store = getStore?.();
    const meta = store?.charMeta || {};
    const allChars = typeof getCharacters === 'function' ? (getCharacters() || []) : [];
    const query = readSearchInputValue('char');
    const matchedRaw = filterBySearchQuery(filterCharactersForNativeBar(allChars, meta, activeCharTag), query, 'char');
    const sortSpec = readNativeCharSortSpec();
    const matched = sortCharactersForNativeBar(matchedRaw, sortSpec);
    const paged = sliceForNativePage(matched, activeCharPage, pageSize);
    activeCharPage = paged.page;
    activeCharTotalPages = paged.totalPages;

    isMutatingCharList = true;
    try {
      const nativeCards = Array.from(nativeList.querySelectorAll('.character_select, .group_select'))
        .filter(el => el.getAttribute('data-chrono-cloned') !== '1');
      const nativeCharCards = nativeCards.filter(el => el.classList.contains('character_select') && !el.classList.contains('group_select'));

      if (!matched.length) {
        if (nativeList.querySelector('.chrono-native-char-empty[data-chrono-cloned]')) {
          nativeCards.forEach(c => c.classList.toggle('chrono-native-hidden', true));
          if (pagContainer) updateNativePaginationState(pagContainer, paged);
          return;
        }
        cleanupClonedCharNodes(nativeList);
        if (nativeList.dataset) delete nativeList.dataset.chronoRenderSig;
        nativeCards.forEach(c => c.classList.toggle('chrono-native-hidden', true));
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chrono-native-char-empty';
        emptyEl.setAttribute('data-chrono-cloned', '1');
        emptyEl.textContent = '该分组下暂无角色卡';
        nativeList.appendChild(emptyEl);
        if (pagContainer) updateNativePaginationState(pagContainer, paged);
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

      const resolvedNativeNodes = paged.items.map(
        ch => nativeByChid.get(String(ch.chid)) || nativeByAvatar.get(ch.avatar) || nativeByAvatar.get(ch.id) || null,
      );
      const canFilterInPlace = canUseInPlaceNativeNodes(nativeCharCards, resolvedNativeNodes);

      // Case A: All matches for this page already exist in the current native page in the same order — pure in-place show/hide (zero cloning, zero image re-decode)
      if (canFilterInPlace) {
        const pagerKey = !pagContainer && paged.totalPages > 1 ? 'pager:' + paged.page + '/' + paged.totalPages : '';
        const keepPager = pagerKey && nativeList.dataset?.chronoRenderSig === pagerKey
          && nativeList.querySelector('.chrono-native-pager[data-chrono-cloned]');
        if (!keepPager) {
          cleanupClonedCharNodes(nativeList);
          if (nativeList.dataset) {
            if (pagerKey) nativeList.dataset.chronoRenderSig = pagerKey;
            else delete nativeList.dataset.chronoRenderSig;
          }
        }
        const showSet = new Set(resolvedNativeNodes);
        nativeCards.forEach(card => {
          const visible = showSet.has(card);
          card.classList.toggle('chrono-native-hidden', !visible);
          if (visible) card.style?.removeProperty?.('display');
        });
        if (pagContainer) {
          updateNativePaginationState(pagContainer, paged);
        } else if (pagerKey && !keepPager) {
          const pager = document.createElement('div');
          pager.className = 'chrono-native-pager';
          pager.setAttribute('data-chrono-cloned', '1');
          pager.setAttribute('aria-label', '分组结果分页');
          pager.innerHTML = `
            <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page - 1}" ${paged.page <= 1 ? 'disabled' : ''}>上一页</button>
            <span class="chrono-native-pager-info">${paged.page} / ${paged.totalPages}</span>
            <button type="button" class="menu_button chrono-native-pager-btn" data-chrono-cpage="${paged.page + 1}" ${paged.page >= paged.totalPages ? 'disabled' : ''}>下一页</button>
          `;
          nativeList.appendChild(pager);
        }
        return;
      }

      // Case B: Cross-page or reordered results — hide original nodes and mount cloned native `.character_select` cards directly inside `#rm_print_characters_block`
      const renderSig = JSON.stringify([
        activeCharTag,
        paged.page,
        paged.pageSize,
        paged.totalItems,
        !!pagContainer, paged.items.map(ch => [ch.id, ch.avatar, ch.chid, ch.name, ch.descSnippet, ch.fav, ch.characterVersion]),
      ]);
      const existingClones = nativeList.querySelectorAll('[data-chrono-cloned="1"].character_select');
      if (nativeList.dataset?.chronoRenderSig === renderSig && existingClones.length === paged.items.length) {
        nativeCards.forEach(card => card.classList.toggle('chrono-native-hidden', true));
        if (pagContainer) updateNativePaginationState(pagContainer, paged);
        return;
      }

      cleanupClonedCharNodes(nativeList);
      nativeCards.forEach(card => card.classList.toggle('chrono-native-hidden', true));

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
              cloned.style?.removeProperty?.('display');
              cloned.setAttribute('data-chrono-cloned', '1');
              cloned.setAttribute('data-chrono-char-avatar', String(ch.avatar || ''));
              cloned.setAttribute('data-chrono-char-id', String(ch.id || ch.avatar || ''));
              normalizeClonedAvatarImg(cloned.querySelector('img'), '', null);
              return cloned;
            })()
          : buildClonedNativeCharCard(templateCard, ch);
        frag.appendChild(node);
      });

      if (pagContainer) {
        updateNativePaginationState(pagContainer, paged);
      } else if (paged.totalPages > 1) {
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
      if (nativeList.dataset) nativeList.dataset.chronoRenderSig = renderSig;
    } finally {
      try { charObs?.takeRecords?.(); } catch (_) {}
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
    bindViewToggleAndSearch('user');
    const pagContainer = findUserPaginationContainer();
    if (pagContainer) bindNativePagination('user', pagContainer);
    const root = document.getElementById('user_avatar_block');
    if (root && !(userObs && userObsRoot === root)) {
      if (userObs) userObs.disconnect();
      userObs = new MutationObserver(records => {
        if (isMutatingUserList || !activeUserTag || !hasExternalListMutation(records)) return;
        if (userFilterTimer) clearTimeout(userFilterTimer);
        userFilterTimer = setTimeout(() => {
          userFilterTimer = null;
          applyUserFilter();
        }, 60);
      });
      userObs.observe(root, { childList: true, attributes: true, attributeFilter: ['class'] });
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
        const replaced = isUserTagOn() && userObsRoot !== document.getElementById('user_avatar_block');
        if (!needVer && !needTag && !replaced) return;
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
    bindViewToggleAndSearch('char');
    const pagContainer = findCharPaginationContainer();
    if (pagContainer) bindNativePagination('char', pagContainer);
    const root = document.getElementById('rm_print_characters_block');
    if (isCharOn() && root && !(charObs && charObsRoot === root)) {
      if (charObs) charObs.disconnect();
      charObs = new MutationObserver(records => {
        if (isMutatingCharList || !activeCharTag || !hasExternalListMutation(records)) return;
        if (charFilterTimer) clearTimeout(charFilterTimer);
        charFilterTimer = setTimeout(() => {
          charFilterTimer = null;
          applyCharFilter();
        }, 60);
      });
      charObs.observe(root, { childList: true, attributes: true, attributeFilter: ['class'] });
      charObsRoot = root;
    }
    const panelRoot = document.getElementById('rm_characters_block')
      || document.getElementById('right-nav-panel');
    if (panelRoot && !(charPanelObs && charPanelObsRoot === panelRoot)) {
      if (charPanelObs) charPanelObs.disconnect();
      charPanelObs = new MutationObserver(() => {
        const needTag = isCharOn() && !document.getElementById(NATIVE_CHAR_TAGS_ID)?.isConnected;
        const needVersion = (isCharOn() || isPersonaOn()) && getCurrentCharacter?.()?.id
          && !document.getElementById(NATIVE_CHAR_VER_BAR_ID)?.isConnected;
        const replaced = isCharOn() && charObsRoot !== document.getElementById('rm_print_characters_block');
        if (!needTag && !needVersion && !replaced) return;
        if (charPanelTimer) clearTimeout(charPanelTimer);
        charPanelTimer = setTimeout(() => {
          charPanelTimer = null;
          if (isCharOn()) syncCharTagButton();
          if (isCharOn() || isPersonaOn()) syncCharVersionButton();
        }, 100);
      });
      charPanelObs.observe(panelRoot, { childList: true, subtree: true });
      charPanelObsRoot = panelRoot;
    }
  }

  function applyGroupSearch(pop) {
    const query = groupQuery.trim().toLowerCase();
    pop.querySelectorAll('.chrono-native-pop-body .chrono-native-chip[title]').forEach(chip => {
      setProp(chip, 'hidden', !chip.title.toLowerCase().includes(query));
    });
  }

  function refreshOpenGroupPopover(kind, anchor, { focusCreate = false } = {}) {
    const pop = document.getElementById(NATIVE_POPOVER_ID);
    if (!pop || openPopoverKind !== kind) return;
    const html = buildGroupPopoverHtml(kind);
    if (pop.groupHtml !== html) {
      pop.innerHTML = html;
      pop.groupHtml = html;
    }
    applyGroupSearch(pop);
    positionPopover(pop, anchor);
    if (focusCreate && popoverCreateOpen && typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
      const inp = pop.querySelector('[data-chrono-create-input]');
      if (inp) {
        try { inp.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
      }
    }
  }

  function handleGroupPopoverCreateSubmit(kind, pop, anchor) {
    const isChar = kind === 'char';
    const inp = pop.querySelector('[data-chrono-create-input]');
    const name = String(inp?.value || '').trim();
    if (!name) {
      if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
        inp?.focus?.({ preventScroll: true });
      }
      return;
    }
    const assignCheck = pop.querySelector('[data-chrono-create-assign]');
    const shouldAssign = !!assignCheck?.checked;
    const curItem = isChar ? resolveCurrentCharInfo() : (getCurrentPersona?.() || null);
    const curId = isChar ? String(curItem?.id || curItem?.avatar || '') : String(curItem?.avatar_id || '');
    if (isChar) {
      onCreateCharTag?.(name, { assignCharId: shouldAssign ? curId : '' });
    } else {
      onCreatePersonaTag?.(name, { assignAvatarId: shouldAssign ? curId : '' });
    }
    popoverCreateOpen = false;
    refreshOpenGroupPopover(kind, anchor);
    if (isChar) {
      updateCharBtnLabel(anchor);
      if (activeCharTag) applyCharFilter();
    } else {
      updateUserBtnLabel(anchor);
      if (activeUserTag) applyUserFilter();
    }
  }

  function openGroupPopover(kind, btn) {
    const isChar = kind === 'char';
    const dataAttr = isChar ? 'data-chrono-ctag' : 'data-chrono-utag';
    openInlinePopover(
      kind,
      btn,
      buildGroupPopoverHtml(kind),
      (clickEv, pop) => {
        // 0. Segmented tab switch ('filter' | 'assign')
        const tabBtn = clickEv.target?.closest?.('[data-chrono-pop-tab]');
        if (tabBtn) {
          const nextTab = tabBtn.getAttribute('data-chrono-pop-tab') === 'assign' ? 'assign' : 'filter';
          if (nextTab !== popoverTab) {
            popoverTab = nextTab;
            refreshOpenGroupPopover(kind, btn);
          }
          return;
        }
        // 1. Toggle assign pill button (no native checkbox)
        const assignBtn = clickEv.target?.closest?.('[data-chrono-assign-tag]');
        if (assignBtn) {
          const tg = assignBtn.getAttribute('data-chrono-assign-tag') || '';
          const tid = assignBtn.getAttribute('data-chrono-target-id') || '';
          const nextChecked = assignBtn.getAttribute('aria-pressed') !== 'true';
          if (tg && tid) {
            if (isChar) onToggleCharTag?.(tid, tg, nextChecked);
            else onTogglePersonaTag?.(tid, tg, nextChecked);
            refreshOpenGroupPopover(kind, btn);
            if (isChar && activeCharTag) applyCharFilter();
            if (!isChar && activeUserTag) applyUserFilter();
          }
          return;
        }
        // Ignore click on the "assign on create" checkbox/label itself
        if (clickEv.target?.closest?.('[data-chrono-create-assign]') || clickEv.target?.closest?.('[data-chrono-create-input]')) {
          return;
        }
        // 2. Toggle inline create input
        if (clickEv.target?.closest?.('[data-chrono-create-open]')) {
          popoverCreateOpen = !popoverCreateOpen;
          refreshOpenGroupPopover(kind, btn, { focusCreate: popoverCreateOpen });
          return;
        }
        // 3. Cancel inline create
        if (clickEv.target?.closest?.('[data-chrono-create-cancel]')) {
          popoverCreateOpen = false;
          refreshOpenGroupPopover(kind, btn);
          return;
        }
        // 4. Confirm inline create
        if (clickEv.target?.closest?.('[data-chrono-create-confirm]')) {
          handleGroupPopoverCreateSubmit(kind, pop, btn);
          return;
        }
        // 5. Batch manage entry
        if (clickEv.target?.closest?.('[data-chrono-batch-open]')) {
          closePopover();
          if (isChar) (onOpenCharTab || onOpenUserTab)?.();
          else onOpenUserTab?.();
          return;
        }
        // 6. Filter selection
        const item = clickEv.target?.closest?.(`[${dataAttr}]`);
        if (item) {
          const val = item.getAttribute(dataAttr) || '';
          if (isChar) {
            activeCharTag = val;
            activeCharPage = 1;
            closePopover();
            updateCharBtnLabel(btn);
            applyCharFilter();
          } else {
            activeUserTag = val;
            activeUserPage = 1;
            closePopover();
            updateUserBtnLabel(btn);
            applyUserFilter();
          }
        }
      },
      (keyEv, pop) => {
        if (!keyEv.target?.closest?.('[data-chrono-create-input]')) return;
        if (keyEv.key === 'Enter') {
          keyEv.preventDefault();
          handleGroupPopoverCreateSubmit(kind, pop, btn);
        } else if (keyEv.key === 'Escape') {
          keyEv.preventDefault();
          popoverCreateOpen = false;
          refreshOpenGroupPopover(kind, btn);
        }
      },
    );
  }

  function syncVersionButton() { guarded('syncVersionButton', renderSyncVersionButton); }

  function renderSyncVersionButton() {
    const existing = document.getElementById(NATIVE_VER_BAR_ID);
    const anchor = findPersonaVersionAnchor();
    const store = getStore?.();
    const curP = getCurrentPersona?.();
    const versions = curP ? (store?.personaVersions?.[curP.avatar_id] || []) : [];
    if (!anchor?.container || !curP) {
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
          <div class="chrono-native-pop-title">切换 User 版本</div>
          ${latestVers.length ? latestVers.map(v => {
            const label = normalizePersonaVersionName(v.name);
            const active = matched && matched.id === v.id;
            return `<button type="button" class="chrono-native-pop-item ${active ? 'is-active' : ''}" aria-pressed="${active}" data-chrono-ver-id="${escapeHtml(v.id)}">${escapeHtml(label)}${v.displayName ? ` · ${escapeHtml(v.displayName)}` : ''}</button>`;
          }).join('') : '<div class="chrono-native-pop-empty">当前人设还没有保存的版本</div>'}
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
      anchor.container.classList?.toggle('chrono-heading-host', true);
    }
    placeButtonAtAnchor(btn, anchor);

    const matched = versions.find(v =>
      String(v.description || '') === String(curP.description || '')
      && (!v.displayName || v.displayName === curP.name),
    );
    const activeLabel = matched ? normalizePersonaVersionName(matched.name) : '';
    btn.classList.toggle('is-filtered', !!activeLabel && activeLabel !== '默认原版');
    setTriggerContent(btn, '版本', { withIcon: false });
    setProp(btn, 'title', activeLabel ? `当前版本：${activeLabel}` : '切换版本');
    ensureUserObserver();
  }

  function syncUserTagButton() { guarded('syncUserTagButton', renderSyncUserTagButton); }

  function renderSyncUserTagButton() {
    const existing = document.getElementById(NATIVE_USER_TAGS_ID);
    const listEl = document.getElementById('user_avatar_block');
    const anchor = findUserTagInlineAnchor();
    const store = getStore?.();
    const tags = Array.isArray(store?.personaTags) ? store.personaTags : [];
    if (!listEl || !anchor?.container) {
      existing?.remove();
      if (openPopoverKind === 'user') closePopover();
      activeUserTag = '';
      applyUserFilter();
      return;
    }
    if (activeUserTag && activeUserTag !== '__uncategorized__' && !tags.includes(activeUserTag)) {
      activeUserTag = '';
      activeUserPage = 1;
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
        openGroupPopover('user', btn);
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
    setProp(btn, 'title', activeUserTag ? `当前筛选：${activeUserTag === '__uncategorized__' ? '未分类' : activeUserTag}` : '按分组筛选 / 新建与归组');
  }

  function syncCharVersionButton() { guarded('syncCharVersionButton', renderSyncCharVersionButton); }

  function renderSyncCharVersionButton() {
    const existing = document.getElementById(NATIVE_CHAR_VER_BAR_ID);
    const anchor = findCharVersionAnchor();
    const store = getStore?.();
    const curC = getCurrentCharacter?.();
    const charId = curC?.id || '';
    const versions = charId ? (store?.charVersions?.[charId] || []) : [];
    if (!anchor?.container || !charId) {
      existing?.remove();
      if (openPopoverKind === 'char-version') closePopover();
      return;
    }

    let btn = existing;
    if (!btn || btn.tagName !== 'BUTTON') {
      existing?.remove();
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = NATIVE_CHAR_VER_BAR_ID;
      btn.className = 'menu_button chrono-inline-trigger is-version is-char-version';
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      const stop = ev => ev.stopPropagation();
      btn.addEventListener('mousedown', stop, { signal });
      btn.addEventListener('pointerdown', stop, { signal });
      btn.addEventListener('touchstart', stop, { signal, passive: true });
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        const latestStore = getStore?.();
        const latestC = getCurrentCharacter?.();
        const cid = latestC?.id || '';
        const latestVers = cid ? (latestStore?.charVersions?.[cid] || []) : [];
        const activeVid = cid ? (latestStore?.activeCharVersions?.[cid] || '') : '';
        const listHtml = `
          <div class="chrono-native-pop-title">切换角色版本</div>
          ${latestVers.length ? latestVers.map(v => {
            const label = String(v.name || '未命名版本');
            const active = !!activeVid && activeVid === v.id;
            return `<button type="button" class="chrono-native-pop-item ${active ? 'is-active' : ''}" aria-pressed="${active}" data-chrono-char-ver-id="${escapeHtml(v.id)}">${escapeHtml(label)}</button>`;
          }).join('') : '<div class="chrono-native-pop-empty">当前角色还没有保存的版本</div>'}
          <div class="chrono-native-pop-sep" role="separator"></div>
          <button type="button" class="chrono-native-pop-item is-action" data-chrono-open-char="1">版本管理</button>
        `;
        openInlinePopover('char-version', btn, listHtml, async clickEv => {
          const verItem = clickEv.target?.closest?.('[data-chrono-char-ver-id]');
          if (verItem) {
            const vid = verItem.getAttribute('data-chrono-char-ver-id') || '';
            closePopover();
            if (cid && vid && typeof onSwitchCharVersion === 'function') {
              await onSwitchCharVersion(cid, vid);
            }
            return;
          }
          if (clickEv.target?.closest?.('[data-chrono-open-char]')) {
            closePopover();
            onOpenCharTab?.();
          }
        });
      }, { signal });
    }

    placeButtonAtAnchor(btn, anchor);
    const activeVid = store?.activeCharVersions?.[charId] || '';
    const activeVer = versions.find(v => v.id === activeVid);
    btn.classList.toggle('is-filtered', !!activeVer);
    setTriggerContent(btn, '版本', { withIcon: false });
    setProp(btn, 'title', activeVer?.name ? `当前角色版本：${activeVer.name}` : '切换角色版本');
  }

  function syncCharTagButton() { guarded('syncCharTagButton', renderSyncCharTagButton); }

  function renderSyncCharTagButton() {
    const existing = document.getElementById(NATIVE_CHAR_TAGS_ID);
    const listEl = document.getElementById('rm_print_characters_block');
    const anchor = findCharInlineAnchor();
    const store = getStore?.();
    const categories = collectNativeCharCategories(store?.charTags, store?.charMeta);
    if (!listEl || !anchor?.container) {
      existing?.remove();
      if (openPopoverKind === 'char') closePopover();
      activeCharTag = '';
      applyCharFilter();
      if (listEl) ensureCharObserver();
      return;
    }
    if (activeCharTag && activeCharTag !== '__ungrouped__' && !categories.includes(activeCharTag)) {
      activeCharTag = '';
      activeCharPage = 1;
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
        openGroupPopover('char', btn);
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
    setProp(btn, 'title', activeCharTag ? `当前筛选：${activeCharTag === '__ungrouped__' ? '未分组' : activeCharTag}` : '按分组筛选 / 新建与归组');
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

  function teardownCharUi({ keepVersion = false } = {}) {
    if (charObs) { charObs.disconnect(); charObs = null; charObsRoot = null; }
    if (!keepVersion && charPanelObs) { charPanelObs.disconnect(); charPanelObs = null; charPanelObsRoot = null; }
    if (charFilterTimer) { clearTimeout(charFilterTimer); charFilterTimer = null; }
    if (!keepVersion && charPanelTimer) { clearTimeout(charPanelTimer); charPanelTimer = null; }
    activeCharTag = '';
    if (openPopoverKind === 'char' || (!keepVersion && openPopoverKind === 'char-version')) closePopover();
    if (typeof document !== 'undefined') {
      document.getElementById(NATIVE_CHAR_TAGS_ID)?.remove();
      if (!keepVersion) document.getElementById(NATIVE_CHAR_VER_BAR_ID)?.remove();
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

  function sync() { guarded('sync', renderSync); }

  function renderSync() {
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
      syncCharVersionButton();
    } else if (isPersonaOn()) {
      teardownCharUi({ keepVersion: true });
      syncCharVersionButton();
      ensureCharObserver();
    } else {
      teardownCharUi();
    }
  }

  signal?.addEventListener('abort', teardown, { once: true });
  return { sync, teardown };
}
