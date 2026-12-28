// Batch 6 modular helpers: unified favorites/recents, smart middle-ellipsis for themes,
// session-frozen ordering, live picker card builders, and helper-script group batch helpers.

import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';
import {
  buildBackgroundThumbUrls,
  extractBackgroundFilename,
} from './background-picker.js';
import { captureHelperScriptStates } from './tavern-helper-scripts.js';

const MAX_RECENTS = 20;

const FAV_STORAGE_KEYS = Object.freeze({
  theme: 'snapshot.favorites.theme.v1',
  background: 'snapshot.favorites.background.v1',
  preset: 'snapshot.preset-picker.pinned.v1',
  char: 'snapshot.favorites.char.v1',
  persona: 'snapshot.favorites.persona.v1',
});

const RECENT_STORAGE_KEYS = Object.freeze({
  theme: 'snapshot.recents.theme.v1',
  background: 'snapshot.recents.background.v1',
  preset: 'snapshot.preset-picker.recents.v1',
  char: 'snapshot.recents.char.v1',
  persona: 'snapshot.recents.persona.v1',
});

const _memFavs = Object.create(null);
const _memRecents = Object.create(null);

function readList(key, fallback) {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return Array.from(new Set(parsed.map(x => String(x || '').trim()).filter(Boolean)));
        }
      }
    }
  } catch (_) {}
  return Array.isArray(fallback) ? [...fallback] : [];
}

function writeList(key, list) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(list));
    }
  } catch (_) {}
}

export function getEntityFavorites(kind, validList = null) {
  const key = FAV_STORAGE_KEYS[kind];
  if (!key) return [];
  const list = readList(key, _memFavs[kind] || []);
  _memFavs[kind] = list;
  if (!Array.isArray(validList)) return list;
  const valid = new Set(validList.map(x => String(x || '')));
  return list.filter(x => valid.has(x));
}

export function isEntityFavorite(kind, id) {
  const clean = String(id || '').trim();
  if (!clean) return false;
  return getEntityFavorites(kind).includes(clean);
}

export function toggleEntityFavorite(kind, id) {
  const key = FAV_STORAGE_KEYS[kind];
  const clean = String(id || '').trim();
  if (!key || !clean) return { starred: false, list: getEntityFavorites(kind) };
  const list = getEntityFavorites(kind);
  const idx = list.indexOf(clean);
  let starred;
  if (idx >= 0) {
    list.splice(idx, 1);
    starred = false;
  } else {
    list.unshift(clean);
    starred = true;
  }
  _memFavs[kind] = list;
  writeList(key, list);
  return { starred, list };
}

export function getEntityRecents(kind, validList = null) {
  const key = RECENT_STORAGE_KEYS[kind];
  if (!key) return [];
  const list = readList(key, _memRecents[kind] || []);
  _memRecents[kind] = list;
  if (!Array.isArray(validList)) return list;
  const valid = new Set(validList.map(x => String(x || '')));
  return list.filter(x => valid.has(x));
}

export function recordEntityRecent(kind, id) {
  const key = RECENT_STORAGE_KEYS[kind];
  const clean = String(id || '').trim();
  if (!key || !clean) return getEntityRecents(kind);
  const next = [clean, ...getEntityRecents(kind).filter(x => x !== clean)].slice(0, MAX_RECENTS);
  _memRecents[kind] = next;
  writeList(key, next);
  return next;
}

export function resetEntityMemoryCache() {
  for (const k of Object.keys(_memFavs)) delete _memFavs[k];
  for (const k of Object.keys(_memRecents)) delete _memRecents[k];
}

// Smart middle-ellipsis splitter for theme names: preserves trailing version/mode suffixes.
const BRACKET_TAIL_RE = /^(.*?)(\s*(?:（[^（）]{1,12}）|\([^()]{1,12}\)|【[^【】]{1,12}】|\[[^\[\]]{1,12}\]))$/;
const SEP_TAIL_RE = /^(.*?)(\s*[-—–·_|/]\s*[^\s\-—–·_|/]{2,6})$/;
const KEYWORD_TAIL_RE = /^(.*?)(\s*(?:日间版|夜间版|暗色版|浅色版|深色版|透明版|磨砂版|日间|夜间|暗色|浅色|深色|v\d+(?:\.\d+)*))$/i;

export function splitThemeNameForMiddleEllipsis(name) {
  const raw = String(name || '').trim();
  if (!raw) return { head: '', tail: '', isLong: false };
  const isLong = raw.length > 13;
  for (const re of [BRACKET_TAIL_RE, SEP_TAIL_RE, KEYWORD_TAIL_RE]) {
    const m = raw.match(re);
    if (m && m[1] && m[1].trim().length >= 2 && m[2]) {
      return { head: m[1], tail: m[2], isLong };
    }
  }
  return { head: raw, tail: '', isLong };
}

export function renderSmartThemeNameHtml(name) {
  const raw = String(name || '').trim();
  const { head, tail, isLong } = splitThemeNameForMiddleEllipsis(raw);
  const titleAttr = escapeHtml(raw);
  return `<span class="snap-theme-smart-name ${isLong ? 'is-long' : ''}" title="${titleAttr}"><span class="snap-theme-name-track"><span class="snap-theme-name-head">${escapeHtml(head)}</span>${tail ? `<span class="snap-theme-name-tail">${escapeHtml(tail)}</span>` : ''}</span></span>`;
}

export function buildFrozenSessionOrder(items = [], {
  currentKey = '',
  favoriteSet = null,
  recentList = [],
  getKey = x => String(x || ''),
} = {}) {
  const arr = Array.isArray(items) ? items : [];
  const cur = String(currentKey || '').trim();
  const favs = favoriteSet instanceof Set ? favoriteSet : new Set(Array.isArray(favoriteSet) ? favoriteSet : []);
  const recRank = new Map((Array.isArray(recentList) ? recentList : []).map((k, i) => [String(k), i]));
  const keys = [];
  const seen = new Set();
  for (const it of arr) {
    const k = String(getKey(it) || '').trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    keys.push(k);
  }
  const origIdx = new Map(keys.map((k, i) => [k, i]));
  keys.sort((a, b) => {
    const aCur = cur && a === cur ? 0 : 1;
    const bCur = cur && b === cur ? 0 : 1;
    if (aCur !== bCur) return aCur - bCur;
    const aFav = favs.has(a) ? 0 : 1;
    const bFav = favs.has(b) ? 0 : 1;
    if (aFav !== bFav) return aFav - bFav;
    const aRec = recRank.has(a) ? recRank.get(a) : 9999;
    const bRec = recRank.has(b) ? recRank.get(b) : 9999;
    if (aRec !== bRec) return aRec - bRec;
    return (origIdx.get(a) ?? 0) - (origIdx.get(b) ?? 0);
  });
  return keys;
}

export function applyFrozenOrder(items = [], frozenKeys = [], getKey = x => String(x || '')) {
  const arr = Array.isArray(items) ? items : [];
  if (!Array.isArray(frozenKeys) || !frozenKeys.length) return [...arr];
  const rank = new Map(frozenKeys.map((k, i) => [String(k), i]));
  return arr
    .map((item, idx) => ({ item, idx, r: rank.has(String(getKey(item))) ? rank.get(String(getKey(item))) : 100000 + idx }))
    .sort((a, b) => a.r - b.r)
    .map(x => x.item);
}

export function renderLiveThemeCardHtml({
  name,
  meta = null,
  isSel = false,
  isHostCur = false,
  mode = 'live',
  isThemeMgr = false,
  hasCategories = false,
  starred = false,
  starAttr = 'data-live-theme-star',
  pickAttr = 'data-live-select-theme',
  cardClass = 'snap-live-theme-card',
} = {}) {
  const nameEsc = escapeHtml(name);
  const thumb = isThemeMgr && meta?.thumbData ? meta.thumbData : '';
  const author = isThemeMgr && meta?.author ? meta.author : '';
  const tags = hasCategories && Array.isArray(meta?.tags) ? meta.tags.slice(0, 2) : [];
  const starIcon = starred ? ICONS.starFill : ICONS.star;
  const hostCurCls = mode !== 'live' && isHostCur && !isSel ? ' is-host-cur' : '';
  return `
    <div class="${cardClass} ${thumb ? 'has-thumb' : 'is-text-only'} ${isSel ? 'active' : ''}${hostCurCls}" data-theme-card="${nameEsc}">
      <button type="button" class="snap-live-theme-pick-hit" ${pickAttr}="${nameEsc}" aria-pressed="${isSel}" title="${nameEsc}">
        ${thumb ? `<div class="snap-tp-thumb"><img src="${escapeHtml(thumb)}" alt="${nameEsc}" loading="lazy" decoding="async" /></div>` : ''}
        <div class="snap-live-theme-row">
          ${isSel ? '<span class="snap-theme-active-dot" aria-hidden="true"></span>' : ''}
          ${renderSmartThemeNameHtml(name)}
        </div>
        ${author || tags.length ? `<div class="snap-tp-meta">${escapeHtml([author, ...tags].filter(Boolean).join(' · '))}</div>` : ''}
      </button>
      <button type="button" class="snap-tile-star-btn ${starred ? 'is-starred' : ''}" ${starAttr}="${nameEsc}" aria-pressed="${starred}" title="${starred ? '取消收藏' : '收藏主题'}" aria-label="${starred ? '取消收藏' : '收藏主题'}">${starIcon}</button>
    </div>
  `;
}

export function renderLiveBgTileHtml({
  item,
  isCur = false,
  starred = false,
  label = '',
  starAttr = 'data-live-bg-star',
  pickAttr = 'data-live-select-bg',
  tileClass = 'snap-live-bg-tile',
} = {}) {
  const file = extractBackgroundFilename(item);
  if (!file) return '';
  const fileEsc = escapeHtml(file);
  const display = label || file;
  const displayEsc = escapeHtml(display);
  const urls = buildBackgroundThumbUrls(file);
  const starIcon = starred ? ICONS.starFill : ICONS.star;
  return `
    <div class="${tileClass} ${isCur ? 'active' : ''}" data-bg-card="${fileEsc}">
      <button type="button" class="snap-live-bg-hit" ${pickAttr}="${fileEsc}" aria-pressed="${isCur}" title="${displayEsc}">
        <div class="snap-bg-tile-img">
          <img src="${escapeHtml(urls.thumb)}" data-bg-fallback="${escapeHtml(urls.full)}" alt="${displayEsc}" loading="lazy" decoding="async" />
          ${isCur ? '<span class="snap-bg-active-dot" aria-hidden="true"></span>' : ''}
        </div>
        <span class="snap-live-bg-name">${displayEsc}</span>
      </button>
      <button type="button" class="snap-tile-star-btn is-overlay ${starred ? 'is-starred' : ''}" ${starAttr}="${fileEsc}" aria-pressed="${starred}" title="${starred ? '取消收藏' : '收藏背景'}" aria-label="${starred ? '取消收藏' : '收藏背景'}">${starIcon}</button>
    </div>
  `;
}

export function renderScriptGroupBatchControlsHtml(folder, {
  scope = 'global',
  fKey = '',
  armedKey = '',
} = {}) {
  const items = Array.isArray(folder?.items) ? folder.items : [];
  if (!items.length) return '';
  const fOn = items.filter(x => x.enabled).length;
  const total = items.length;
  const ids = items.map(x => String(x.id || '')).filter(Boolean).join(',');
  const idsEsc = escapeHtml(ids);
  const fKeyEsc = escapeHtml(fKey);
  const nameEsc = escapeHtml(folder.name || '未分组');
  const offArmed = armedKey === `${fKey}::off`;
  const parts = [];
  if (fOn < total) {
    parts.push(`<button type="button" class="snap-btn compact soft snap-hs-group-btn" data-live-hsg-batch="${fKeyEsc}" data-live-hsg-scope="${scope}" data-live-hsg-target="on" data-live-hsg-name="${nameEsc}" data-live-hsg-ids="${idsEsc}" title="一键开启本组全部脚本">全开</button>`);
  }
  if (fOn > 0) {
    parts.push(`<button type="button" class="snap-btn compact snap-hs-group-btn snap-hs-group-off ${offArmed ? 'armed is-armed' : ''}" data-live-hsg-batch="${fKeyEsc}" data-live-hsg-scope="${scope}" data-live-hsg-target="off" data-live-hsg-name="${nameEsc}" data-live-hsg-ids="${idsEsc}" title="${offArmed ? '再点一次确认关闭本组全部脚本' : '一键关闭本组全部脚本'}">${offArmed ? '确认全关' : '全关'}</button>`);
  }
  return parts.length ? `<div class="snap-group-batch-actions">${parts.join('')}</div>` : '';
}

export function buildScriptGroupBatchPayload(liveCat, scope, ids = [], nextEnabled = true) {
  const sc = scope === 'local' ? 'local' : 'global';
  const before = captureHelperScriptStates(liveCat);
  const after = {
    global: { ...(before.global || {}) },
    local: { ...(before.local || {}) },
    names: {
      global: { ...(before.names?.global || {}) },
      local: { ...(before.names?.local || {}) },
    },
  };
  const targetVal = !!nextEnabled;
  let changedCount = 0;
  for (const rawId of (Array.isArray(ids) ? ids : [])) {
    const id = String(rawId || '').trim();
    if (!id || !Object.prototype.hasOwnProperty.call(before[sc] || {}, id)) continue;
    if (!!before[sc][id] !== targetVal) {
      after[sc][id] = targetVal;
      changedCount += 1;
    }
  }
  return { before, after, changedCount };
}

export function refreshLiveHelperScriptStats(Host, state) {
  const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
  const gList = Array.isArray(liveCat.global) ? liveCat.global : [];
  const lList = Array.isArray(liveCat.local) ? liveCat.local : [];
  const all = [...gList, ...lList];
  const enabled = all.filter(x => x.enabled);
  state.liveHelperScriptStats = {
    on: enabled.length,
    total: all.length,
    globalOn: gList.filter(x => x.enabled).length,
    localOn: lList.filter(x => x.enabled).length,
    enabledNames: enabled.slice(0, 3).map(x => String(x.name || x.id || '').trim()).filter(Boolean),
  };
  return liveCat;
}

export async function handleLiveScriptsGroupBatchClick(hsBatchBtn, {
  shell, state, d, Host, applyBatch, renderResults, renderSnapshotsTab,
}) {
  const fk = hsBatchBtn.dataset.liveHsgBatch || '';
  const sc = hsBatchBtn.dataset.liveHsgScope === 'local' ? 'local' : 'global';
  const target = hsBatchBtn.dataset.liveHsgTarget === 'off' ? 'off' : 'on';
  const ids = (hsBatchBtn.dataset.liveHsgIds || '').split(',').filter(Boolean);
  const gName = hsBatchBtn.dataset.liveHsgName || '未分组';
  const armedKey = `${fk}::off`;
  if (target === 'off' && d._armedGroupOff !== armedKey) {
    d._armedGroupOff = armedKey;
    clearTimeout(d._armedGroupTimer);
    d._armedGroupTimer = setTimeout(() => {
      if (d._armedGroupOff === armedKey) {
        d._armedGroupOff = '';
        if (shell.getSubpage() === d) renderResults(shell, state, d);
      }
    }, 3500);
    renderResults(shell, state, d);
    return;
  }
  d._armedGroupOff = '';
  clearTimeout(d._armedGroupTimer);
  const res = await applyBatch(state.store, sc, ids, target === 'on', gName);
  if (!res.ok) { shell.toast(res.message || '批量修改脚本失败', 'error'); return; }
  refreshLiveHelperScriptStats(Host, state);
  renderResults(shell, state, d);
  if (state.tab === 'snapshots' && state.homeSegment === 'status') renderSnapshotsTab(shell, state);
}
