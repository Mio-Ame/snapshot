// Modular Preset Picker with star favorites, recent-used pinning, and L3 top-level portal positioning.
import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';

const PINNED_PRESETS_KEY = 'snapshot.preset-picker.pinned.v1';
const RECENT_PRESETS_KEY = 'snapshot.preset-picker.recents.v1';
const MAX_RECENT_PRESETS = 15;

let _memPinned = null;
let _memRecents = null;

function readStorageList(key, fallback) {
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

function writeStorageList(key, list) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(list));
    }
  } catch (_) {}
}

export function getPinnedPresets(validList = null) {
  const list = readStorageList(PINNED_PRESETS_KEY, _memPinned || []);
  _memPinned = list;
  if (!Array.isArray(validList)) return list;
  const valid = new Set(validList.map(x => String(x || '')));
  return list.filter(x => valid.has(x));
}

export function togglePinnedPreset(name) {
  const clean = String(name || '').trim();
  if (!clean) return { pinned: false, list: getPinnedPresets() };
  const list = getPinnedPresets();
  const idx = list.indexOf(clean);
  let pinned;
  if (idx >= 0) {
    list.splice(idx, 1);
    pinned = false;
  } else {
    list.unshift(clean);
    pinned = true;
  }
  _memPinned = list;
  writeStorageList(PINNED_PRESETS_KEY, list);
  return { pinned, list };
}

export function getRecentPresets(validList = null) {
  const list = readStorageList(RECENT_PRESETS_KEY, _memRecents || []);
  _memRecents = list;
  if (!Array.isArray(validList)) return list;
  const valid = new Set(validList.map(x => String(x || '')));
  return list.filter(x => valid.has(x));
}

export function recordRecentPreset(name) {
  const clean = String(name || '').trim();
  if (!clean) return getRecentPresets();
  const next = [clean, ...getRecentPresets().filter(x => x !== clean)].slice(0, MAX_RECENT_PRESETS);
  _memRecents = next;
  writeStorageList(RECENT_PRESETS_KEY, next);
  return next;
}

export function orderPresetPickerItems(presets = [], { loaded = '', query = '', pinned = null, recent = null } = {}) {
  const all = Array.isArray(presets) ? presets.map(x => String(x || '')).filter(Boolean) : [];
  const q = String(query || '').trim().toLowerCase();
  const filtered = all.filter(name => !q || name.toLowerCase().includes(q));
  const pinnedList = Array.isArray(pinned) ? pinned : getPinnedPresets(all);
  const recentList = Array.isArray(recent) ? recent : getRecentPresets(all);
  const pinnedSet = new Set(pinnedList);
  const recentRank = new Map(recentList.map((n, i) => [n, i]));
  const recentSet = new Set(recentList);

  const ordered = [...filtered].sort((a, b) => {
    const aLive = !!loaded && a === loaded ? 0 : 1;
    const bLive = !!loaded && b === loaded ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const aPin = pinnedSet.has(a) ? 0 : 1;
    const bPin = pinnedSet.has(b) ? 0 : 1;
    if (aPin !== bPin) return aPin - bPin;
    const aRec = recentRank.has(a) ? recentRank.get(a) : 9999;
    const bRec = recentRank.has(b) ? recentRank.get(b) : 9999;
    if (aRec !== bRec) return aRec - bRec;
    return 0;
  });

  return { ordered, pinnedSet, recentSet };
}

export function buildInlinePresetPickerListHtml(state) {
  const presets = Array.isArray(state.presets) ? state.presets : [];
  const loaded = String(state.loadedPresetName || '');
  const viewing = String(state.viewPresetName || loaded || '');
  const query = String(state.presetPickerQuery || '').trim();
  const { ordered, pinnedSet, recentSet } = orderPresetPickerItems(presets, { loaded, query });

  if (!ordered.length) {
    return `<div class="snap-note snap-pr-picker-empty">${query ? '未找到匹配的预设' : '暂无可用预设'}</div>`;
  }

  return ordered.map(name => {
    const isLive = !!loaded && name === loaded;
    const isSelected = name === viewing;
    const isPinned = pinnedSet.has(name);
    const isRecent = !isLive && !isPinned && recentSet.has(name);
    const esc = escapeHtml(name);
    return `
      <div class="snap-pr-picker-row ${isSelected ? 'is-selected' : ''}">
        <button type="button" class="snap-pr-fav-btn ${isPinned ? 'is-pinned' : ''}" data-pr-favorite="${esc}" aria-pressed="${isPinned ? 'true' : 'false'}" title="${isPinned ? '取消收藏' : '收藏预设'}">${isPinned ? ICONS.starFill : ICONS.star}</button>
        <button type="button" class="snap-pr-picker-item ${isSelected ? 'is-selected' : ''}" data-pr-pick="${esc}" aria-pressed="${isSelected ? 'true' : 'false'}">
          <span class="snap-pr-picker-name">${esc}</span>
          <span class="snap-pr-picker-badges">
            ${isLive ? '<span class="snap-preset-live-badge">当前使用</span>' : ''}
            ${isRecent ? '<span class="snap-preset-recent-badge">最近</span>' : ''}
          </span>
        </button>
      </div>
    `;
  }).join('');
}

export function buildInlinePresetPickerHtml(state) {
  const query = String(state.presetPickerQuery || '');
  return `
    <div class="snap-wb-picker-backdrop" data-action="close-pr-picker" aria-hidden="true"></div>
    <div class="snap-wb-picker-dropdown snap-pr-picker-dropdown" id="snap-pr-picker-dropdown" role="dialog" aria-label="选择预设">
      <div class="snap-wb-picker-fixed">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-pr-inline-search" spellcheck="false" placeholder="搜索预设名称…" value="${escapeHtml(query)}" />
        </div>
      </div>
      <div class="snap-wb-picker-list snap-pr-picker-list" id="snap-pr-picker-list">
        ${buildInlinePresetPickerListHtml(state)}
      </div>
    </div>
  `;
}

export function renderInlinePresetPickerList(shell, state, { resetScroll = false } = {}) {
  const listEl = shell.elOverlayRoot?.querySelector?.('#snap-pr-picker-list')
    || shell.elToolbar?.querySelector?.('#snap-pr-picker-list');
  if (!listEl) return;
  listEl.innerHTML = buildInlinePresetPickerListHtml(state);
  if (resetScroll) listEl.scrollTop = 0;
}

export function positionPresetPickerOverlay(shell) {
  const host = shell?.elOverlayRoot;
  const dropdown = host?.querySelector?.('#snap-pr-picker-dropdown');
  const trigger = shell?.elToolbar?.querySelector?.('#snap-preset-picker-btn');
  if (!host || !dropdown || !trigger) return;
  const hostRect = host.getBoundingClientRect?.();
  const trigRect = trigger.getBoundingClientRect?.();
  if (!hostRect || !trigRect || !hostRect.width || !hostRect.height) return;

  const pad = 8;
  const maxW = Math.max(200, hostRect.width - pad * 2);
  const width = Math.min(maxW, Math.max(260, trigRect.width));
  let left = trigRect.left - hostRect.left;
  if (left + width > hostRect.width - pad) left = Math.max(pad, hostRect.width - pad - width);
  if (left < pad) left = pad;

  const top = Math.max(pad, trigRect.bottom - hostRect.top + 6);
  const availBelow = Math.max(160, hostRect.height - top - pad);
  dropdown.style.position = 'absolute';
  dropdown.style.left = `${Math.round(left)}px`;
  dropdown.style.right = 'auto';
  dropdown.style.top = `${Math.round(top)}px`;
  dropdown.style.width = `${Math.round(width)}px`;
  dropdown.style.maxHeight = `${Math.min(420, Math.round(availBelow))}px`;
}

export function buildPresetFilteredBatchPatch(livePresetNorm, nodes = [], turnOn = true) {
  const targets = nodes
    .flatMap(n => (n.type === 'prompt' ? [n.prompt] : n.items))
    .filter(p => p && !p.marker && typeof p.content === 'string' && !!p.enabled !== !!turnOn);
  const patch = Object.fromEntries(targets.map(p => [p.id, !!turnOn]));
  const groupPatch = {};
  if (turnOn) {
    for (const p of targets) {
      const gid = livePresetNorm?.promptGroupMap?.[p.id];
      const g = gid ? livePresetNorm?.groupsById?.[gid] : null;
      if (g && !g.managedByMembers && g.enabled === false) groupPatch[gid] = true;
    }
  }
  return { count: targets.length, patch, groupPatch: Object.keys(groupPatch).length ? groupPatch : null };
}

export function handlePresetPickerDropdownClick(t, shell, state, { setPresetPickerOpen, syncPresetViewData, renderPresetTab, renderFooter } = {}) {
  const fav = t.closest('[data-pr-favorite]');
  if (fav) {
    togglePinnedPreset(fav.dataset.prFavorite);
    renderInlinePresetPickerList(shell, state);
    return true;
  }
  const prPick = t.closest('[data-pr-pick]');
  if (prPick?.dataset?.prPick) {
    const picked = prPick.dataset.prPick;
    recordRecentPreset(picked);
    state.viewPresetName = picked === state.loadedPresetName ? '' : picked;
    state.expandedPresetIds.clear();
    state.presetEntryDrafts.clear();
    state.presetEntryBaselines.clear();
    shell.clearConfirm?.('preset-switch');
    setPresetPickerOpen?.(false);
    syncPresetViewData?.();
    renderPresetTab?.(shell, state);
    renderFooter?.(shell, state);
    if (shell.elBody) shell.elBody.scrollTop = 0;
    return true;
  }
  return false;
}

export async function runPresetFilteredBatchToggle(prBatch, shell, state, { buildPresetRenderNodes, editActivePreset, Host, renderPresetBody }) {
  const turnOn = prBatch.dataset.prBatchFiltered === 'on';
  if (!turnOn && !shell.isConfirmArmed?.('pr-filtered-off')) {
    shell.armConfirm('pr-filtered-off', () => renderPresetBody(shell, state));
    renderPresetBody(shell, state);
    return;
  }
  shell.clearConfirm?.('pr-filtered-off');
  const { count, patch, groupPatch } = buildPresetFilteredBatchPatch(
    state.livePresetNorm,
    buildPresetRenderNodes(state.livePresetNorm, { search: state.presetSearch, onlyOn: state.presetOnlyOn }).nodes,
    turnOn,
  );
  if (!count) { shell.toast(turnOn ? '筛选结果已全部开启' : '筛选结果已全部关闭', 'info'); return; }
  await editActivePreset([...Object.keys(patch), ...Object.keys(groupPatch || {})], () => Host.batchTogglePresetStates(patch, groupPatch));
  shell.toast(`已${turnOn ? '开启' : '关闭'}筛选结果 ${count} 条`, 'success');
}
