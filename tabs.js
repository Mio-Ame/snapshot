import { applyFrozenSnapshotOrder } from './core.js';
import { getEffectivePageSize } from './core.js';
// Main header, 6 tab renderers (Snapshots, Char, User, Worldbook, Preset, Regex), and footer
// adapted for the 420px-class single-layer liquid-glass drawer in 快照管家.

import {
  SNAPSHOT_SORT_MODES,
  buildHomeSnapshotManifestItems,
  buildPresetRenderNodes,
  computeEffectivePresetEnabledCount,
  escapeHtml,
  formatTimeShort,
  inspectTagHygiene,
  normalizeText,
  resolveBindingForContext,
  sortSnapshots,
} from './core.js';
import {
  Host,
  buildCombinedCharNameMap,
  getOrganizerSettings,
  getRegexEngineState,
  hasActiveOrganizer,
  isRegexModuleEnabled,
} from './api.js';
import { ICONS } from './drawer.js';
const MANIFEST_KIND_SUBTAB = {preset:'preset',worldbook:'worldbooks',regex:'regex',scripts:'scripts',api:'api',reasoning:'overview',persona:'persona',charVersion:'charver',theme:'theme',background:'theme'};
const MANIFEST_KIND_ICON = { preset: 'layers', persona: 'user', worldbook: 'book', regex: 'code', api: 'cpu', charVersion: 'edit', reasoning: 'spark', theme: 'palette', background: 'image', scripts: 'shield' };
import { renderCurrentStatusDashboard, renderDashboard } from './dashboard.js';
import { getRegexGroupDefinition } from './regex-groups.js';
import { groupRegexScripts } from './regex-group-model.js';
import { buildNewWorldbookDraftHtml, filterWorldbookEntries, resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { buildMountedWorldbookChips } from './worldbook-groups.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { renderCardFooter } from './card-tabs.js';
import { findBrokenSnapshotReferences } from './version-migration.js';
import { withPreservedHorizontalScroll, withPreservedScroll } from './scroll-preserve.js';
import { computeGreetingLorePatch } from './greeting-lore-scheme.js';
import { DEFAULT_PAGE_SIZE, paginateList, renderPaginationBar } from './pagination.js';
import { WB_SORT_MODES, sortWorldbookEntries } from './local-entry-schemes.js';
import { buildEntryGuideBarHtml } from './quick-switcher-model.js';
import { buildInlineWorldbookPickerHtml, restoreWbPickerScroll, syncWbPickerScroll } from './worldbook-picker.js';

export const MAIN_TABS = Object.freeze([
  { id: 'snapshots', label: '方案' },
  { id: 'char', label: 'Char' },
  { id: 'user', label: 'User' },
  { id: 'worldbook', label: '世界书' },
  { id: 'preset', label: '预设' },
  { id: 'regex', label: '正则' },
]);

export function viewingPresetName(state) {
  return state.viewPresetName || state.loadedPresetName;
}

export function isViewingForeignPreset(state) {
  return !!state.viewPresetName && state.viewPresetName !== state.loadedPresetName;
}

export function presetFoldKey(state, id) {
  return `${viewingPresetName(state)}::${id}`;
}

export function isPresetGroupCollapsed(state, group, { autoExpand = false } = {}) {
  const key = presetFoldKey(state, group.id);
  if (Object.prototype.hasOwnProperty.call(state.presetFoldState, key)) {
    return !!state.presetFoldState[key];
  }
  if (autoExpand) return false;
  if (state.store.settings.presetGroupsDefaultCollapsed !== false) return true;
  return !!group.collapsed;
}

export function visiblePresetGroupNodes(state) {
  const { nodes } = buildPresetRenderNodes(state.livePresetNorm, {
    search: state.presetSearch,
    onlyOn: state.presetOnlyOn,
  });
  return nodes.filter(n => n.type === 'group');
}

export function presetNodeCollapsed(state, node) {
  return isPresetGroupCollapsed(state, node.group, { autoExpand: !state.presetOnlyOn && !!node.forceExpand });
}

import {
  applyBrandIconToUi,
  getCachedBrandIconSrc,
  getCustomBrandIconVersion,
  normalizeBrandIconId,
  resolveEffectiveBrandIconId,
} from './brand-icon.js';
import { normalizeTintHex } from './chrono-cat-tint.js';

function resolveHeaderAccentHex(shell, state) {
  const liveAccent = shell?.root?.style?.getPropertyValue?.('--snap-accent')?.trim();
  const cfg = state?.store?.settings?.skin;
  return normalizeTintHex(liveAccent || cfg?.ambientColor || cfg?.accentColor || '#4e6e81');
}

function isEnglishHeaderTitle(title) {
  return /^(Char|User|API)$/.test(String(title || '').trim());
}

export function renderHeader(shell, state) {
  const onHome = state.tab === 'snapshots';
  const skinCfg = state.store?.settings?.skin;
  const brandIconId = normalizeBrandIconId(skinCfg?.brandIconId);
  const effectiveIconId = resolveEffectiveBrandIconId(brandIconId);
  const showCat = onHome && state.store?.settings?.showHeaderCat !== false && effectiveIconId !== 'text-only';
  const isDark = !!shell?.root?.classList?.contains?.('is-dark');
  const accentHex = resolveHeaderAccentHex(shell, state);
  const catSrc = showCat ? getCachedBrandIconSrc(effectiveIconId, accentHex, { isDark }) : '';
  const brandKey = `${effectiveIconId}:${accentHex}${isDark ? ':dark' : ''}:v${getCustomBrandIconVersion()}`;
  const userSubTitle = state.tab === 'user' && state.userView === 'merge'
    ? '整理分身'
    : (state.tab === 'user' && state.userView === 'trash' ? '回收站' : '');
  const rawTitle = userSubTitle || MAIN_TABS.find(tab => tab.id === state.tab)?.label || 'Curio';
  const isEnTitle = isEnglishHeaderTitle(rawTitle);
  if (shell.elToolbar && state.tab !== 'user') shell.elToolbar.hidden = false;
  shell.elDrawerMain?.setAttribute?.('data-tab', state.tab || 'snapshots');
  shell.elHeader.innerHTML = `
    ${onHome ? '' : `<button type="button" class="snap-dashboard-back" data-dashboard-back title="${userSubTitle ? '返回 User 列表' : '返回首页'}">${ICONS.back}<span>返回</span></button>`}
    <div class="snap-brand ${onHome ? 'snap-brand-home' : ''}">
      ${onHome ? `
        ${showCat ? `<img class="snap-header-cat" data-brand-icon-id="${escapeHtml(effectiveIconId)}" data-brand-key="${escapeHtml(brandKey)}" data-cat-accent="${escapeHtml(brandKey)}" src="${escapeHtml(catSrc)}" alt="" aria-hidden="true" draggable="false" />` : ''}
        <span class="snap-brand-en">Curio</span>
      ` : `<div class="snap-title ${isEnTitle ? 'is-serif-en' : ''}">${escapeHtml(rawTitle)}</div>`}
    </div>
    <div class="snap-head-actions">
      ${onHome && Array.isArray(state.store?.historyStack) && state.store.historyStack.length ? `<button type="button" class="snap-icon-btn" id="snap-open-history-btn" title="回到上一刻" aria-label="回到上一刻">${ICONS.undo}</button>` : ''}
      ${onHome ? `<button type="button" class="snap-icon-btn" id="snap-open-migration-btn" data-open-migration="" title="版本升级迁移" aria-label="版本升级迁移">${ICONS.migrate}</button>` : ''}
      <button type="button" class="snap-icon-btn" id="snap-open-skin-btn" title="外观 / DIY 皮肤">${ICONS.palette}</button>
      <button type="button" class="snap-icon-btn" id="snap-open-settings-btn" title="设置与备份">${ICONS.settings}</button>
      <button type="button" class="snap-icon-btn" id="snap-switch-to-mini-btn" title="切换到速切小面板" aria-label="切换到速切小面板">${ICONS.minimize}</button>
      <button type="button" class="snap-icon-btn" id="snap-close-btn" title="收起面板">${ICONS.close}</button>
    </div>
  `;
  if (shell.root) {
    applyBrandIconToUi([shell.root], { brandIconId, showHeaderCat: state.store?.settings?.showHeaderCat !== false }, accentHex);
  }
}

export function renderTabs(shell, state) {
  shell.elTabs.innerHTML = '';
  shell.elTabs.hidden = true;
}

function renderPinnedPaginationFooter(shell, pageMeta) {
  if (!shell?.elFooter) return;
  const pagerHtml = pageMeta && pageMeta.totalPages > 1
    ? renderPaginationBar({
      key: pageMeta.key,
      page: pageMeta.page,
      totalPages: pageMeta.totalPages,
      totalItems: pageMeta.totalItems,
      pageSize: pageMeta.pageSize, showPageSize: true,
      pinned: true,
    })
    : '';
  if (!pagerHtml) {
    shell.elFooter.hidden = true;
    shell.elFooter.classList?.remove('is-batch-bar', 'is-pagination-bar');
    shell.elFooter.innerHTML = '';
    return;
  }
  shell.elFooter.hidden = false;
  shell.elFooter.classList?.remove('is-batch-bar');
  shell.elFooter.classList?.add('is-pagination-bar');
  shell.elFooter.innerHTML = pagerHtml;
}

export function renderStatusPinnedFooter(shell, state) {
  if (!shell?.elFooter) return;
  const activeSnap = state?.store?.activeSnapshotId
    ? (state.store?.snapshots || []).find(s => s?.id === state.store.activeSnapshotId)
    : null;
  const eyebrow = activeSnap?.name ? '当前匹配方案' : '当前状态';
  const title = activeSnap?.name || '未关联方案';
  shell.elFooter.hidden = false;
  shell.elFooter.classList?.remove('is-batch-bar', 'is-pagination-bar');
  shell.elFooter.classList?.add('is-status-bar');
  shell.elFooter.innerHTML = `
    <div class="snap-status-foot-inner">
      <div class="snap-status-foot-meta">
        <span class="snap-status-foot-eyebrow">${eyebrow}</span>
        <strong class="snap-status-foot-name" title="${escapeHtml(title)}">${escapeHtml(title)}</strong>
      </div>
      <button type="button" class="snap-btn compact primary snap-home-save-btn" id="snap-save-new-btn" title="保存当前配置为方案">${ICONS.plus}<span>存为方案</span></button>
    </div>
  `;
}

export function renderFooter(shell, state) {
  if (state.tab === 'char') {
    shell.elFooter.classList?.remove('is-status-bar');
    renderCardFooter(shell, state, 'char');
    return;
  }
  if (state.tab === 'user' && state.userView === 'main') {
    shell.elFooter.classList?.remove('is-status-bar');
    renderCardFooter(shell, state, 'user');
    return;
  }
  if (state.tab === 'snapshots' && state.homeSegment === 'status') {
    renderStatusPinnedFooter(shell, state);
    return;
  }
  if (state.tab === 'snapshots' && state._snapsPageMeta) {
    shell.elFooter.classList?.remove('is-status-bar');
    renderPinnedPaginationFooter(shell, state._snapsPageMeta);
    return;
  }
  if (state.tab === 'worldbook' && state._wbEntriesPageMeta) {
    shell.elFooter.classList?.remove('is-status-bar');
    renderPinnedPaginationFooter(shell, state._wbEntriesPageMeta);
    return;
  }
  shell.elFooter.hidden = true;
  shell.elFooter.classList?.remove('is-batch-bar', 'is-pagination-bar', 'is-status-bar');
  shell.elFooter.innerHTML = '';
}

// =========================
// Tab 1: Snapshots
// =========================

export function renderSnapshotsBody(shell, state) {
  withPreservedScroll(shell.elContentScroll || shell.elBody, () => renderSnapshotsBodyInner(shell, state));
}

function renderSnapshotsBodyInner(shell, state) {
  const snaps = state.store.snapshots;
  const broken = findBrokenSnapshotReferences(state.store, state.presets, state.characters);
  const firstBroken = broken.values().next().value?.[0];
  const q = normalizeText(state.snapSearch);
  const dim = state.snapFilterDim || 'group';
  const filteredRaw = snaps.filter(s => {
    if (state.snapGroup === '__starred__' && !s.starred) return false;
    else if (state.snapGroup && state.snapGroup !== '__starred__') {
      if (dim === 'preset' && (s.preset?.name || '') !== state.snapGroup) return false;
      else if (dim === 'char' && (s.charName || '') !== state.snapGroup) return false;
      else if (dim === 'user' && (s.persona?.name || '') !== state.snapGroup) return false;
      else if (dim === 'group' && s.group !== state.snapGroup) return false;
    }
    if (q && !normalizeText(`${s.name} ${s.group} ${s.note}`).includes(q)) return false;
    return true;
  });
  const frozenContext = JSON.stringify([state.snapSearch, state.snapGroup, state.snapFilterDim, state.store.settings.snapshotSort, state.store.settings.snapshotPinnedFirst, snaps.map(s => [s.id, s.starred, s.updatedAt])]);
  if (state.snapFrozenContext !== frozenContext) state.snapFrozenOrderIds = null;
  state.snapFrozenContext = frozenContext;
  const filtered = applyFrozenSnapshotOrder(sortSnapshots(filteredRaw, {
    sortBy: state.store.settings?.snapshotSort || 'updatedAt',
    pinnedFirst: state.store.settings?.snapshotPinnedFirst !== false,
  }), state.snapFrozenOrderIds);
  state.snapRenderedOrderIds = filtered.map(s => s.id);

  let html = firstBroken ? `
    <button type="button" class="snap-strip is-warn snap-migration-notice" ${migrationLink(firstBroken)}>
      <span>${ICONS.warn} ${broken.size} 份方案的预设或角色卡已失效</span><span>去迁移 ${ICONS.chevron}</span>
    </button>` : '';
  const curDriftKey = `${state.charInfo?.id || ''}::${state.greetingLoreSwipeId ?? 0}`;
  if (state.store.settings?.showGreetingLoreHint !== false && state.greetingLoreDrift && !state.chatIdBound && state.dismissedGreetingLoreKey !== curDriftKey) {
    const dr = state.greetingLoreDrift;
    html += `
      <div class="snap-strip snap-gl-drift-strip">
        <span>「<strong>${escapeHtml(dr.target.label)}</strong>」世界书开关与作者推荐不同${dr.diffCount ? `（差 ${dr.diffCount} 条）` : ''}</span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact soft" data-gl-restore-drift="1">同步开关</button>
          <button type="button" class="snap-btn compact" data-gl-dismiss-drift="1">忽略</button>
        </div>
      </div>`;
  }
  if (state.snapBatchMode) {
    const shownIds = filtered.map(s => s.id);
    const allSelected = shownIds.length > 0 && shownIds.every(id => state.snapSelectedIds.has(id));
    const selCount = state.snapSelectedIds.size;
    const delArmed = shell.isConfirmArmed('snap-batch-del');
    html += `
      <div class="snap-strip snap-batch-strip ${delArmed ? 'is-danger' : ''}">
        <span>批量已选 <strong>${selCount}</strong> / ${filtered.length}</span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact" id="snap-batch-all-btn">${allSelected ? '取消全选' : '全选'}</button>
          <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" id="snap-batch-del-btn" ${selCount ? '' : 'disabled'}>${delArmed ? '再点确认删除' : `删除(${selCount})`}</button>
          <button type="button" class="snap-btn compact" id="snap-batch-exit-btn">退出</button>
        </div>
      </div>
    `;
  }

  if (!filtered.length) {
    html += `
      <div class="snap-empty">
        <span>${snaps.length ? '没有匹配的方案' : '暂无方案，点击上方「+ 保存」记录当前配置'}</span>
      </div>
    `;
    state._snapsPageMeta = null;
    shell.elBody.innerHTML = html;
    if (state.tab === 'snapshots') renderPinnedPaginationFooter(shell, null);
    return;
  }

  const paged = paginateList(filtered, state.snapPage || 1, getEffectivePageSize(state));
  state.snapPage = paged.page;

  const charNameMap = new Map((state.characters || []).map(c => [c.id, c.name || c.id]));
  html += paged.items.map(s => {
    const checked = state.snapSelectedIds.has(s.id);
    const delArmed = shell.isConfirmArmed(`snap-del:${s.id}`);
    const ovArmed = shell.isConfirmArmed(`snap-ov:${s.id}`);
    const sid = escapeHtml(s.id);
    const { items: manifestItems, bindings: bindingItems } = buildHomeSnapshotManifestItems(s, state.store.bindings, {
      activeCharId: state.charInfo?.id || '',
      activeChatId: state.chatId || '',
      charNameMap,
    });
    const manifestHtml = (manifestItems.length || bindingItems.length) ? `
      <div class="snap-plan-manifest">
        ${manifestItems.map(it => {
          const text = it.displayText || it.value || (it.kind === 'worldbook' ? it.label.replace('本书', '本') : it.kind === 'regex' ? it.label.replace('正则', '条') : it.label);
          const title = it.title || (it.value ? `${it.label}：${it.value}` : it.label);
          const warnHtml = it.warn ? `<span class="snap-manifest-pill is-warn" title="${escapeHtml(it.warn)}">${escapeHtml(it.warn)}</span>` : '';
          const tag = state.snapBatchMode ? 'span' : 'button';
          const targetTab = MANIFEST_KIND_SUBTAB[it.kind] || 'overview';
          const manifestJumpAttr = targetTab === 'overview' ? ` data-snap-manifest="${escapeHtml(it.kind)}"` : '';
          const action = state.snapBatchMode ? '' : `type="button" data-snap-view="${sid}" data-snap-subtab="${targetTab}"${manifestJumpAttr}`;
          return `<${tag} class="snap-manifest-pill ${state.snapBatchMode ? '' : 'is-clickable'} is-kind-${it.kind}" ${action} title="${escapeHtml(title)}${state.snapBatchMode ? '' : ' · 点击直达'}" aria-label="${escapeHtml(title)}"><span class="snap-manifest-ico" aria-hidden="true">${ICONS[MANIFEST_KIND_ICON[it.kind]] || ''}</span><span class="snap-manifest-val">${escapeHtml(text)}</span></${tag}>${warnHtml}`;
        }).join('')}
        ${bindingItems.map(b => `<${state.snapBatchMode ? 'span' : 'button type="button"'} ${state.snapBatchMode ? '' : `data-snap-bind="${sid}"`} class="snap-manifest-pill is-bind ${b.isCurrent ? 'is-current' : ''}" title="${escapeHtml(b.label)}">${ICONS.link}<span>${escapeHtml(b.label)}</span></${state.snapBatchMode ? 'span' : 'button'}>`).join('')}
      </div>
    ` : '';

    const isActiveSnap = !!state.store?.activeSnapshotId && state.store.activeSnapshotId === s.id;
    return `
      <div class="snap-card snap-plan-card ${isActiveSnap ? 'is-active-snapshot' : ''} ${state.snapBatchMode && checked ? 'is-selected' : ''}" data-entry-id="${sid}" data-anchor-id="snap:${sid}">
        <div class="snap-card-head">
          <div class="snap-row ${state.snapBatchMode ? 'snap-check-row' : ''}">
            ${state.snapBatchMode ? `<input type="checkbox" data-snap-check="${sid}" ${checked ? 'checked' : ''} style="accent-color:var(--snap-accent);cursor:pointer;" />` : ''}
            <span class="snap-card-title">${escapeHtml(s.name)}</span>
            ${isActiveSnap ? '<span class="snap-badge ok snap-plan-active-badge">当前</span>' : ''}
          </div>
          <button type="button" class="snap-star-btn ${s.starred ? 'is-starred' : ''}" data-snap-star="${sid}" aria-pressed="${!!s.starred}" title="${s.starred ? '取消收藏' : '收藏此方案'}" aria-label="${s.starred ? '取消收藏' : '收藏此方案'}">${s.starred ? ICONS.starFill : ICONS.star}</button>
        </div>
        ${manifestHtml}
        ${(broken.get(s.id) || []).map(ref => `<button type="button" class="snap-migration-reference" ${migrationLink(ref)}>${ICONS.warn}<span>${escapeHtml(ref.label)} · 去迁移</span></button>`).join('')}
        ${s.note ? `<div class="snap-note">${escapeHtml(s.note)}</div>` : ''}
        <div class="snap-plan-foot">
          <div class="snap-plan-meta">
            ${s.group ? `<span class="snap-plan-group" title="${escapeHtml(s.group)}">${escapeHtml(s.group)}</span>` : ''}
            <time class="snap-plan-time">${formatTimeShort(s.updatedAt)}</time>
          </div>
          ${state.snapBatchMode ? '' : `
            <div class="snap-card-actions snap-plan-actions">
              <button type="button" class="snap-btn compact" data-snap-view="${sid}">详情</button>
              <button type="button" class="snap-btn compact ${isActiveSnap ? '' : 'primary'}" data-snap-apply="${sid}">${isActiveSnap ? '重新应用' : '应用'}</button>
              <details class="snap-more">
                <summary aria-label="${escapeHtml(s.name)} 更多操作">${ICONS.more}</summary>
                <div class="snap-more-menu">
                  <button type="button" data-snap-edit="${sid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.edit}</span><span>改名与备注</span></button>
                  <button type="button" data-snap-dup="${sid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.copy}</span><span>复制为新方案</span></button>
                  <button type="button" class="${ovArmed ? 'armed' : ''}" data-snap-overwrite="${sid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.refresh}</span><span>${ovArmed ? '确认覆盖' : '覆盖当前状态'}</span></button>
                  <button type="button" data-snap-bind="${sid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.link}</span><span>绑定角色或聊天</span></button>
                  <div class="snap-more-sep" role="separator"></div>
                  <button type="button" class="danger ${delArmed ? 'armed' : ''}" data-snap-del="${sid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.trash}</span><span>${delArmed ? '确认删除' : '删除方案'}</span></button>
                </div>
              </details>
            </div>
          `}
        </div>
      </div>
    `;
  }).join('');

  state._snapsPageMeta = paged.totalPages > 1 ? {
    key: 'snaps',
    page: paged.page,
    totalPages: paged.totalPages,
    totalItems: paged.totalItems,
    pageSize: getEffectivePageSize(state),
  } : null;

  shell.elBody.innerHTML = html;
  if (state.tab === 'snapshots') renderPinnedPaginationFooter(shell, state._snapsPageMeta);
}

function sortHomeGroups(snaps, activeCharName = '') {
  const counts = new Map();
  for (const s of snaps || []) {
    if (!s?.group) continue;
    counts.set(s.group, (counts.get(s.group) || 0) + 1);
  }
  const activeKey = normalizeText(activeCharName);
  const groups = Array.from(counts.keys()).sort((a, b) => {
    const aMatch = activeKey && normalizeText(a) === activeKey ? 0 : 1;
    const bMatch = activeKey && normalizeText(b) === activeKey ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return a.localeCompare(b, 'zh-CN');
  });
  return { groups, counts };
}

function buildHomeGroupPopoverGridHtml(state) {
  const snaps = state.store.snapshots || [];
  const dim = state.snapFilterDim || 'group';
  const counts = new Map();
  for (const s of snaps) {
    const val = dim === 'preset'
      ? (s.preset?.name || '')
      : dim === 'char'
        ? (s.charName || '')
        : dim === 'user'
          ? (s.persona?.name || '')
          : (s.group || '');
    if (!val) continue;
    counts.set(val, (counts.get(val) || 0) + 1);
  }
  const activeKey = normalizeText(state.charInfo?.name || '');
  const values = Array.from(counts.keys()).sort((a, b) => {
    if (dim === 'group' || dim === 'char') {
      const aMatch = activeKey && normalizeText(a) === activeKey ? 0 : 1;
      const bMatch = activeKey && normalizeText(b) === activeKey ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    return a.localeCompare(b, 'zh-CN');
  });
  const q = normalizeText(state.groupPopoverQuery || '');
  const filtered = q ? values.filter(g => normalizeText(g).includes(q)) : values;
  const allBtn = (!q || '全部'.includes(q))
    ? `<button type="button" class="snap-chip ${state.snapGroup === '' ? 'active' : ''}" data-snap-group="" data-from-group-pop="1">全部 ${snaps.length}</button>`
    : '';
  const itemsHtml = filtered.map(g =>
    `<button type="button" class="snap-chip ${state.snapGroup === g ? 'active' : ''}" data-snap-group="${escapeHtml(g)}" data-from-group-pop="1" title="${escapeHtml(g)}">${escapeHtml(g)} · ${counts.get(g) || 0}</button>`,
  ).join('');
  return allBtn + itemsHtml || '<span class="snap-note">无匹配项</span>';
}

export function renderHomeGroupPopoverGrid(shell, state) {
  const grid = shell.elToolbar?.querySelector?.('#snap-group-pop-grid') || shell.shadow?.getElementById?.('snap-group-pop-grid');
  if (grid) grid.innerHTML = buildHomeGroupPopoverGridHtml(state);
}

export function shouldRenderHomeFilterBtn(snapsCount, groupCount) {
  return Number(snapsCount) > 1 && Number(groupCount) > 0;
}

export function buildHomeGroupPopoverHtml(state) {
  const dim = state.snapFilterDim || 'group';
  const dims = [
    ['group', '按分组'],
    ['preset', '按预设'],
    ['char', '按 Char'],
    ['user', '按 User'],
  ];
  return `
    <div class="snap-group-popover is-inline" id="snap-group-popover" role="dialog" aria-label="全部分组与筛选">
      <div class="snap-group-pop-dims" role="tablist" aria-label="筛选维度">
        ${dims.map(([id, label]) => `<button type="button" class="snap-chip ${dim === id ? 'active' : ''}" data-snap-filter-dim="${id}">${label}</button>`).join('')}
      </div>
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-group-pop-search" spellcheck="false" placeholder="搜索分组、预设或角色…" value="${escapeHtml(state.groupPopoverQuery || '')}" />
      </div>
      <div class="snap-group-pop-grid" id="snap-group-pop-grid">
        ${buildHomeGroupPopoverGridHtml(state)}
      </div>
    </div>
  `;
}

export function renderSnapshotsTab(shell, state) {
  const snaps = state.store.snapshots;
  const homeSeg = state.homeSegment === 'status' ? 'status' : 'schemes';
  const segHtml = `
    <div class="snap-home-seg-bar">
      <div class="snap-seg snap-home-seg" role="tablist" aria-label="主面板视图切换">
        <button type="button" role="tab" class="snap-seg-btn snap-home-seg-btn ${homeSeg === 'schemes' ? 'active' : ''}" data-home-seg="schemes" aria-selected="${homeSeg === 'schemes'}">方案 <span class="snap-home-seg-count">${snaps.length}</span></button>
        <button type="button" role="tab" class="snap-seg-btn snap-home-seg-btn ${homeSeg === 'status' ? 'active' : ''}" data-home-seg="status" aria-selected="${homeSeg === 'status'}">当前状态</button>
      </div>
    </div>
  `;

  if (homeSeg === 'status') {
    shell.elToolbar.innerHTML = segHtml;
    state._snapsPageMeta = null;
    shell.elBody.innerHTML = renderCurrentStatusDashboard(state);
    if (state.tab === 'snapshots') renderStatusPinnedFooter(shell, state);
    return;
  }

  const { groups } = sortHomeGroups(snaps, state.charInfo?.name || '');
  const starredCount = snaps.filter(s => s.starred).length;
  if (state.snapGroup === '__starred__' && !starredCount) state.snapGroup = '';
  else if (state.snapGroup && state.snapGroup !== '__starred__' && !groups.includes(state.snapGroup)) state.snapGroup = '';
  const autoOn = !!state.store.settings.autoApplyBindings;
  const curSort = state.store.settings.snapshotSort || 'updatedAt';
  const pinnedFirst = state.store.settings.snapshotPinnedFirst !== false;
  const showFilterBtn = shouldRenderHomeFilterBtn(snaps.length, groups.length);
  const popOpen = !!state.groupPopoverOpen && showFilterBtn;

  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = `
    ${segHtml}
    ${buildEntryGuideBarHtml(state.store?.settings)}
    <div class="snap-home-sticky-tools">
      <div class="snap-tb-row snap-home-search-row snap-tb-search-row">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-search-input" spellcheck="false" placeholder="搜索方案名称、分组或备注…" value="${escapeHtml(state.snapSearch)}" />
        </div>
        <button type="button" class="snap-btn primary snap-home-save-btn" id="snap-save-new-btn" title="保存当前配置为方案">${ICONS.plus}<span>保存</span></button>
        <details class="snap-more">
          <summary aria-label="方案更多操作">${ICONS.more}</summary>
          <div class="snap-more-menu">
            <button type="button" id="snap-auto-bind-chip" data-keep-menu-open="true" aria-pressed="${autoOn}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.spark}</span><span class="snap-menu-label">自动切换</span><span class="snap-menu-state ${autoOn ? 'is-on' : ''}">${autoOn ? '开' : '关'}</span></button>
            ${snaps.length && !state.snapBatchMode ? `<button type="button" id="snap-batch-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.layers}</span><span class="snap-menu-label">批量管理</span></button>` : ''}
            <div class="snap-more-sep" role="separator"></div>
            <div class="snap-menu-section-label">排序方式</div>
            <button type="button" id="snap-sort-pinned-btn" data-keep-menu-open="true" aria-pressed="${pinnedFirst}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.star}</span><span class="snap-menu-label">收藏优先置顶</span><span class="snap-menu-state ${pinnedFirst ? 'is-on' : ''}">${pinnedFirst ? '开' : '关'}</span></button>
            ${SNAPSHOT_SORT_MODES.map(m => `<button type="button" class="${curSort === m.id ? 'is-selected' : ''}" data-snap-sort="${m.id}" data-keep-menu-open="true"><span class="snap-menu-ico" aria-hidden="true">${curSort === m.id ? ICONS.check : ''}</span><span class="snap-menu-label">${m.label}</span></button>`).join('')}
          </div>
        </details>
      </div>
      <div class="snap-group-bar-wrap">
        <div class="snap-chip-strip">
          <button type="button" class="snap-chip ${state.snapGroup === '' ? 'active' : ''}" data-snap-group="">全部 ${snaps.length}</button>
          ${starredCount > 0 ? `<button type="button" class="snap-chip snap-star-filter-chip ${state.snapGroup === '__starred__' ? 'active' : ''}" data-snap-group="__starred__">${ICONS.star} 收藏 ${starredCount}</button>` : ''}
          ${groups.map(g => `<button type="button" class="snap-chip ${state.snapGroup === g ? 'active' : ''}" data-snap-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
        </div>
        ${showFilterBtn ? `
          <button type="button" class="snap-icon-btn snap-group-expand-btn ${popOpen ? 'active' : ''}" id="snap-group-expand-btn" data-action="toggle-group-popover" aria-expanded="${popOpen}" aria-label="筛选维度与全部分组" title="筛选维度与全部分组">${ICONS.filter}</button>
        ` : ''}
      </div>
      ${popOpen ? buildHomeGroupPopoverHtml(state) : ''}
    </div>
  `;
  });

  renderSnapshotsBody(shell, state);
}

function migrationLink({ mode, source }) {
  return `data-open-migration="${mode}" data-migration-source="${escapeHtml(source)}"`;
}

// =========================
// Tab 4: Worldbook
// =========================

export function makeWorldbookEntrySnapshot(e) {
  return {
    name: String(e?.name ?? ''),
    strategyType: String(e?.strategyType || 'constant'),
    content: String(e?.content ?? ''),
    keys: Array.isArray(e?.keys) ? e.keys.map(x => String(x).trim()).filter(Boolean).join(', ') : String(e?.keys ?? '').trim(),
    position: String(e?.position ?? 0),
    depth: String(e?.depth ?? 0),
  };
}

export function isWorldbookEntryDirty(cur, base) {
  if (!cur || !base) return false;
  return String(cur.name ?? '') !== String(base.name ?? '')
    || String(cur.strategyType || 'constant') !== String(base.strategyType || 'constant')
    || String(cur.content ?? '') !== String(base.content ?? '')
    || String(cur.keys ?? '').trim() !== String(base.keys ?? '').trim()
    || String(cur.position ?? 0) !== String(base.position ?? 0)
    || String(cur.depth ?? 0) !== String(base.depth ?? 0);
}

export function makePresetPromptSnapshot(p) {
  return {
    name: String(p?.name ?? ''),
    role: p?.role === 'user' || p?.role === 'assistant' ? p.role : 'system',
    content: String(p?.content ?? ''),
  };
}

export function isPresetPromptDirty(cur, base) {
  if (!cur || !base) return false;
  return String(cur.name ?? '') !== String(base.name ?? '')
    || String(cur.role || 'system') !== String(base.role || 'system')
    || String(cur.content ?? '') !== String(base.content ?? '');
}

export function buildWorldbookInlinePanelHtml(e, warnList, uidKey, { draft = null, dirty = false, delArmed = false } = {}) {
  const cur = draft || makeWorldbookEntrySnapshot(e);
  const tokens = Math.ceil(String(cur.content || '').replace(/[\x00-\x7f]+/g, t => 'x'.repeat(Math.ceil(t.length / 4))).length);
  const k = escapeHtml(uidKey);
  const curPos = Number(cur.position ?? e.position ?? 0);
  return `
    <div class="snap-inline-panel" data-wb-panel="${k}">
      <div class="snap-inline-meta">
        <span data-wb-meta="${k}">顺序 ${e.order} · 约 ${tokens} Token</span>
        ${warnList.length ? `<span class="snap-badge warn">${ICONS.warn} ${escapeHtml(warnList.join('；'))}</span>` : ''}
      </div>
      <div class="snap-row">
        <input type="text" class="snap-input" style="flex:1;min-width:120px;" spellcheck="false" data-wb-name="${k}" value="${escapeHtml(cur.name || '')}" placeholder="条目名称" />
        <select class="snap-select" data-wb-strategy="${k}">
          <option value="constant" ${cur.strategyType === 'constant' ? 'selected' : ''}>常驻生效</option>
          <option value="selective" ${cur.strategyType === 'selective' ? 'selected' : ''}>按词触发</option>
          <option value="vectorized" ${cur.strategyType === 'vectorized' ? 'selected' : ''}>向量</option>
        </select>
      </div>
      <textarea class="snap-textarea" spellcheck="false" data-wb-content="${k}">${escapeHtml(cur.content || '')}</textarea>
      <details class="snap-details">
        <summary><span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span><span>触发词 / 位置 / 深度</span></summary>
        <div class="snap-field">
          <label>触发词（逗号分隔）<input type="text" class="snap-input" spellcheck="false" data-wb-keys="${k}" value="${escapeHtml(cur.keys || '')}" /></label>
          <div class="snap-row">
            <label style="flex:1;">位置<select class="snap-select" style="width:100%;" data-wb-pos="${k}">
              ${['角色前', '角色后', '作者注释前', '作者注释后', '聊天深度', '示例对话前', '示例对话后', 'Outlet'].map((nm, pos) => `<option value="${pos}" ${curPos === pos ? 'selected' : ''}>${nm}</option>`).join('')}
              ${curPos > 7 ? `<option value="${curPos}" selected>位置 ${curPos}</option>` : ''}
            </select></label>
            <label style="width:76px;">深度<input type="number" min="0" step="1" class="snap-input" style="width:100%;" data-wb-depth="${k}" value="${escapeHtml(cur.depth)}" /></label>
          </div>
        </div>
      </details>
      <div class="snap-inline-foot">
        <button type="button" class="snap-btn compact" data-wb-tall="${k}" aria-pressed="false">加高</button>
        <button type="button" class="snap-btn compact" data-wb-copy="${k}">${ICONS.copy} 复制正文</button>
        <button type="button" class="snap-btn compact" data-wb-dup="${k}">${ICONS.plus} 创建副本</button>
        <button type="button" class="snap-btn compact is-wb-del${delArmed ? ' is-armed' : ''}" data-wb-del="${k}">${ICONS.trash} ${delArmed ? '确认删除' : '删除条目'}</button>
        <button type="button" class="snap-btn compact" data-wb-discard="${k}" ${dirty ? '' : 'hidden'}>放弃修改</button>
        <button type="button" class="snap-btn compact soft" data-wb-save="${k}" ${dirty ? '' : 'hidden'}>保存</button>
      </div>
    </div>
  `;
}

function renderWorldbookContext(state, entries) {
  const activeBook = state.activeBook;
  const org = getOrganizerSettings();
  const charNameMap = buildCombinedCharNameMap(org);
  const mountedChips = buildMountedWorldbookChips({
    charPrimary: state.charWorldbooks?.primary,
    charAdditional: state.charWorldbooks?.additional,
    globalBooks: state.globalWorldbooks,
    chatBook: state.chatWorldbook,
    personaBook: state.currentPersona?.lorebook,
    charNameMap,
    organizerSettings: org,
  });

  const isActivePrimaryBook = !!(activeBook && state.charWorldbooks?.primary && activeBook === state.charWorldbooks.primary);
  const glIndex = (isActivePrimaryBook && state.greetingLoreIndex?.hasAnyScheme) ? state.greetingLoreIndex : null;
  const glCurSwipe = Number.isInteger(state.greetingLoreSwipeId) ? state.greetingLoreSwipeId : 0;
  const glPatch = glIndex ? computeGreetingLorePatch(glIndex, glCurSwipe, entries) : null;
  const glSchemes = glIndex ? glIndex.items.filter(it => it.hasLoreScheme) : [];
  const glCurItem = glIndex ? (glIndex.items[glCurSwipe] || glSchemes[0] || null) : null;
  const glBarHtml = glIndex ? `
    <div class="snap-gl-bar" aria-label="作者开场世界书方案">
      <div class="snap-gl-bar-head">
        <span class="snap-gl-bar-title" title="${escapeHtml(glCurItem?.desc || glCurItem?.label || '')}">作者开场方案${glCurItem ? ` · 当前档：<strong>${escapeHtml(glCurItem.label)}</strong>` : ''}</span>
        ${glCurItem?.hasLoreScheme ? `<button type="button" class="snap-btn compact ${glPatch?.diffCount ? 'primary' : 'soft'}" data-gl-apply="${glCurItem.swipeIndex}">${glPatch?.diffCount ? '还原当前档配置' : '已对齐'}</button>` : ''}
      </div>
      ${glSchemes.length > 1 ? `
        <div class="snap-gl-bar-row">
          <select class="snap-select snap-gl-select" data-gl-select="1" aria-label="切换其他开场白世界书方案">
            ${glSchemes.map(it => `<option value="${it.swipeIndex}" ${glCurItem && glCurItem.swipeIndex === it.swipeIndex ? 'selected' : ''}>${escapeHtml(it.label)}${it.desc ? `（${escapeHtml(it.desc.slice(0, 18))}）` : ''}</option>`).join('')}
          </select>
          <button type="button" class="snap-btn compact soft" data-gl-apply-selected="1">套用</button>
        </div>
      ` : ''}
    </div>
  ` : '';

  return `
    ${mountedChips.length >= 2 ? `
      <div class="snap-chip-strip snap-wb-mounted-strip" aria-label="已挂载世界书快捷切换">
        ${mountedChips.map(c => `
          <button type="button" class="snap-chip snap-wb-mounted-chip ${c.name === activeBook ? 'active' : ''}" data-wb-quick-pick="${escapeHtml(c.name)}" title="${escapeHtml(c.name)}">
            <span class="snap-wb-chip-tag">${escapeHtml(c.tag)}</span>
            <span class="snap-wb-chip-name">${escapeHtml(c.display.primary || c.name)}</span>
          </button>
        `).join('')}
      </div>
    ` : ''}
    ${glBarHtml}
  `;
}

export function renderWorldbookBody(shell, state, entries = []) {
  withPreservedScroll(shell.elBody, () => renderWorldbookBodyInner(shell, state, entries));
}

function renderWorldbookBodyInner(shell, state, entries = []) {
  const activeBook = state.activeBook;
  if (!activeBook) {
    state._wbEntriesPageMeta = null;
    shell.elBody.innerHTML = '<div class="snap-empty">酒馆中暂无世界书</div>';
    if (state.tab === 'worldbook') renderPinnedPaginationFooter(shell, null);
    return;
  }

  const hygiene = inspectTagHygiene(entries);
  const q = normalizeText(state.wbEntrySearch);
  const filtered = sortWorldbookEntries(filterWorldbookEntries(entries, { query: state.wbEntrySearch, onlyOn: state.wbOnlyOn, sort: 'custom' }), state.store?.settings?.wbSort || 'custom');
  let html = renderWorldbookContext(state, entries);
  if (state.wbNewEntryDraft && state.wbNewEntryDraft.book === activeBook) html += buildNewWorldbookDraftHtml(state.wbNewEntryDraft);
  if (q && filtered.length) {
    const offArmed = shell.isConfirmArmed?.('wb-filtered-off');
    html += `<div class="snap-wb-search-batch"><span class="snap-wb-search-batch-count">匹配 ${filtered.length} 条</span><div class="snap-wb-search-batch-acts"><button type="button" class="snap-btn compact" data-wb-batch-filtered="on">全开筛选结果</button><button type="button" class="snap-btn compact is-wb-del${offArmed ? ' is-armed' : ''}" data-wb-batch-filtered="off">${offArmed ? '确认全关' : '全关筛选结果'}</button></div></div>`;
  }

  if (hygiene.unclosedCount > 0 || hygiene.duplicateTags.length > 0) {
    const notes = [];
    if (hygiene.unclosedCount > 0) notes.push(`${hygiene.unclosedCount} 条未闭合标签`);
    if (hygiene.duplicateTags.length > 0) notes.push(`重复标签 ${hygiene.duplicateTags.map(d => `<${d.tag}>`).join(' ')}`);
    html += `
      <button type="button" class="snap-strip is-warn" id="snap-wb-jump-hygiene" style="cursor:pointer;text-align:left;">
        <span>${ICONS.warn} ${escapeHtml(notes.join(' · '))}</span>
        <span class="snap-badge warn">定位</span>
      </button>
    `;
  }

  if (!filtered.length) {
    state._wbEntriesPageMeta = null;
    html += `<div class="snap-empty">${entries.length ? '没有匹配的条目' : '当前世界书暂无条目'}</div>`;
    shell.elBody.innerHTML = html;
    if (state.tab === 'worldbook') renderPinnedPaginationFooter(shell, null);
    return;
  }

  const wbPageSize = 50;
  const wbPaged = filtered.length > wbPageSize
    ? paginateList(filtered, state.wbEntryPage || 1, wbPageSize)
    : { items: filtered, page: 1, totalPages: 1, totalItems: filtered.length };
  state.wbEntryPage = wbPaged.page;

  html += `<div class="snap-entry-list">` + wbPaged.items.map(e => {
    const uidKey = String(e.uid);
    const k = escapeHtml(uidKey);
    const h = hygiene.byUid[uidKey];
    const warnList = h ? [
      h.unclosed.length ? `未闭合: ${h.unclosed.join(', ')}` : '',
      h.duplicateTags.length ? `重复: ${h.duplicateTags.join(', ')}` : '',
    ].filter(Boolean) : [];
    const expanded = state.expandedWbUids.has(uidKey);
    const snippet = String(e.content || '').replace(/\s+/g, ' ').trim().slice(0, 62);
    return `
      <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}" data-wb-wrap="${k}" data-entry-id="${k}" data-anchor-id="wb:${k}">
        <div class="snap-entry-row ${e.enabled ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-wb-open="${k}" aria-expanded="${expanded}">
            <span class="snap-entry-chev">${ICONS.chevron}</span>
            <span class="snap-dot ${e.strategyType}"></span>
            <div class="snap-entry-text">
              <div class="snap-entry-name">${escapeHtml(e.name)}</div>
              <div class="snap-entry-preview">${escapeHtml(snippet || '暂无内容')}</div>
            </div>
            ${warnList.length ? `<span class="snap-badge warn" title="${escapeHtml(warnList.join('；'))}">${ICONS.warn}</span>` : ''}
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!e.enabled}" data-wb-toggle="${k}"></button>
        </div>
        ${expanded ? (() => {
          const base = state.wbEntryBaselines?.get?.(uidKey) || makeWorldbookEntrySnapshot(e);
          const draft = state.wbEntryDrafts?.get?.(uidKey) || null;
          const dirty = !!draft && isWorldbookEntryDirty(draft, base);
          return buildWorldbookInlinePanelHtml(e, warnList, uidKey, { draft, dirty, delArmed: shell.isConfirmArmed?.(`wb-del:${uidKey}`) });
        })() : ''}
      </div>
    `;
  }).join('') + `</div>`;

  state._wbEntriesPageMeta = wbPaged.totalPages > 1 ? {
    key: 'wbEntries',
    page: wbPaged.page,
    totalPages: wbPaged.totalPages,
    totalItems: wbPaged.totalItems,
    pageSize: wbPageSize,
  } : null;

  shell.elBody.innerHTML = html;
  if (state.tab === 'worldbook') renderPinnedPaginationFooter(shell, state._wbEntriesPageMeta);
}

export function renderWorldbookTab(shell, state, entries = []) {
  const activeBook = state.activeBook;
  const isPinned = activeBook && state.store.settings.pinnedWorldbooks.includes(activeBook);
  const isGlobal = activeBook && state.globalWorldbooks.includes(activeBook);
  const org = getOrganizerSettings();
  const hasOrg = hasActiveOrganizer();
  const charNameMap = buildCombinedCharNameMap(org);
  const fmt = activeBook ? resolveWorldbookDisplayLabel(activeBook, charNameMap, 'role', org) : null;
  const isCharBook = !!(activeBook && (
    charNameMap.has(activeBook)
    || activeBook === state.charWorldbooks?.primary
    || (state.charWorldbooks?.additional || []).includes(activeBook)
  ));
  const label = fmt ? fmt.primary : '选择世界书';
  const allOffArmed = shell.isConfirmArmed('wb-all-off');

  const onCount = entries.filter(e => e.enabled).length;
  const wbSort = state.store?.settings?.wbSort || 'custom';
  const wbSchemeCount = activeBook && Array.isArray(state.store?.worldbookSchemes?.[activeBook])
    ? state.store.worldbookSchemes[activeBook].length
    : 0;
  const pickerOpen = !!state.wbPickerOpen;
  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = `
    <div class="snap-wb-picker-anchor ${pickerOpen ? 'is-picker-open' : ''}">
    <div class="snap-tb-row snap-wb-head-row">
      <button type="button" class="snap-btn snap-wb-selector-btn ${pickerOpen ? 'is-open' : ''}" id="snap-book-picker-btn" aria-expanded="${pickerOpen ? 'true' : 'false'}" style="flex:1;justify-content:space-between;min-width:0;">
        <span class="snap-wb-active-label"><strong>${escapeHtml(label)}</strong>${fmt?.subtitle ? `<small>${escapeHtml(fmt.subtitle)}</small>` : ''}</span>
        <span class="snap-wb-selector-chev" aria-hidden="true">${ICONS.chevron}</span>
      </button>
      <button type="button" class="snap-btn snap-tb-action-btn snap-wb-schemes-btn" id="snap-wb-schemes-btn" data-action="open-wb-schemes" ${activeBook ? '' : 'disabled'} title="单册条目方案与作者开场配置">条目方案${wbSchemeCount ? ` ${wbSchemeCount}` : ''}</button>
      <details class="snap-more">
        <summary aria-label="世界书更多操作">${ICONS.more}</summary>
        <div class="snap-more-menu">
          ${activeBook ? `<button type="button" id="snap-wb-global-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.globe}</span><span>${isGlobal ? '取消全局挂载' : '挂载为全局世界书'}</span></button>` : ''}
          <button type="button" id="snap-pin-book-btn" ${activeBook ? '' : 'disabled'}><span class="snap-menu-ico" aria-hidden="true">${isPinned ? ICONS.starFill : ICONS.star}</span><span>${isPinned ? '取消置顶' : '置顶常用'}</span></button>
          ${hasOrg ? `<button type="button" id="snap-open-wbo-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.layers}</span><span>整理分组</span></button>` : ''}
          <button type="button" id="snap-wb-new-btn" ${activeBook ? '' : 'disabled'}><span class="snap-menu-ico" aria-hidden="true">${ICONS.plus}</span><span>新建条目</span></button>
          <button type="button" id="snap-wb-copy-btn" ${activeBook ? '' : 'disabled'}><span class="snap-menu-ico" aria-hidden="true">${ICONS.copy}</span><span>复制已开条目内容</span></button>
          <button type="button" data-open-save-snap="1"><span class="snap-menu-ico" aria-hidden="true">${ICONS.save}</span><span>存为整套方案</span></button>
          <div class="snap-more-sep" role="separator"></div>
          <button type="button" class="danger ${allOffArmed ? 'armed' : ''}" id="snap-wb-alloff-btn" ${activeBook ? '' : 'disabled'}><span class="snap-menu-ico" aria-hidden="true">${ICONS.close}</span><span>${allOffArmed ? '确认全部关闭' : '全部关闭'}</span></button>
        </div>
      </details>
    </div>
    ${pickerOpen ? buildInlineWorldbookPickerHtml(state) : ''}
    </div>
    <div class="snap-tb-row snap-home-search-row snap-tb-search-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-wb-search" spellcheck="false" placeholder="搜索条目标题或正文…" value="${escapeHtml(state.wbEntrySearch)}" />
      </div>
      <select class="snap-select snap-wb-sort-select" id="snap-wb-sort" aria-label="条目排序" title="世界书条目排序">
        ${WB_SORT_MODES.map(m => `<option value="${m.id}" ${wbSort === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}
      </select>
      <button type="button" class="snap-chip snap-tb-filter-chip ${state.wbOnlyOn ? 'active' : ''}" id="snap-wb-onlyon-btn" title="仅显示已开启条目">${state.wbOnlyOn ? `已开 ${onCount}` : '只看已开'}</button>
    </div>
  `;
  });

  if (pickerOpen) {
    const pickerList = shell.elToolbar?.querySelector?.('#snap-wb-picker-list');
    if (pickerList) {
      pickerList.addEventListener('scroll', () => syncWbPickerScroll(state, pickerList.scrollTop), { passive: true });
      restoreWbPickerScroll(pickerList, state);
    }
  }
  renderWorldbookBody(shell, state, entries);
}

// =========================
// Tab 5: Preset
// =========================

export function buildPresetInlinePanelHtml(state, p) {
  const pid = escapeHtml(p.id);
  const foreign = isViewingForeignPreset(state);
  const base = state.presetEntryBaselines?.get?.(p.id) || makePresetPromptSnapshot(p);
  const draft = !foreign ? (state.presetEntryDrafts?.get?.(p.id) || null) : null;
  const cur = draft || makePresetPromptSnapshot(p);
  const dirty = !foreign && !!draft && isPresetPromptDirty(draft, base);
  return `
    <div class="snap-inline-panel" data-pr-panel="${pid}">
      <div class="snap-inline-meta">
        ${foreign ? '<span>只读查看</span>' : `
          <select class="snap-select snap-pr-role-select" data-pr-role="${pid}" aria-label="发送角色">
            <option value="system" ${cur.role === 'system' ? 'selected' : ''}>System</option>
            <option value="user" ${cur.role === 'user' ? 'selected' : ''}>User</option>
            <option value="assistant" ${cur.role === 'assistant' ? 'selected' : ''}>Assistant</option>
          </select>
        `}
        <span data-pr-charcount="${pid}">${String(cur.content || '').length} 字</span>
      </div>
      <input type="text" class="snap-input" spellcheck="false" data-pr-name="${pid}" value="${escapeHtml(cur.name || '')}" ${foreign ? 'readonly' : ''} />
      <textarea class="snap-textarea" spellcheck="false" data-pr-content="${pid}" ${foreign ? 'readonly' : ''}>${escapeHtml(cur.content || '')}</textarea>
      <div class="snap-inline-foot">
        <button type="button" class="snap-btn compact" data-pr-copy="${pid}">${ICONS.copy}</button>
        ${foreign ? '' : `<button type="button" class="snap-btn compact" data-pr-discard="${pid}" ${dirty ? '' : 'hidden'}>放弃修改</button>`}
        ${foreign ? '' : `<button type="button" class="snap-btn compact soft" data-pr-save="${pid}" ${dirty ? '' : 'hidden'}>保存</button>`}
      </div>
    </div>
  `;
}

function renderPresetPromptRowHtml(state, p) {
  const isPh = p.marker || typeof p.content !== 'string';
  const roleShort = isPh ? '占位' : (p.role === 'user' ? 'USR' : p.role === 'assistant' ? 'AST' : 'SYS');
  const snippet = isPh ? '酒馆原生占位槽位' : String(p.content || '').replace(/\s+/g, ' ').trim().slice(0, 62);
  const expanded = !isPh && state.expandedPresetIds.has(p.id);
  const pid = escapeHtml(p.id);
  const foreign = isViewingForeignPreset(state);

  return `
    <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}" data-pr-wrap="${pid}" data-entry-id="${pid}" data-anchor-id="pr:${pid}">
      <div class="snap-entry-row ${p.enabled ? 'is-on' : ''}">
        <button type="button" class="snap-entry-main" data-pr-open="${pid}" aria-expanded="${expanded}">
          ${!isPh ? `<span class="snap-entry-chev">${ICONS.chevron}</span>` : ''}
          <span class="snap-role-tag ${isPh ? 'placeholder' : ''}">${roleShort}</span>
          <div class="snap-entry-text">
            <div class="snap-entry-name">${escapeHtml(p.name || p.id)}</div>
            <div class="snap-entry-preview">${escapeHtml(snippet || '暂无内容')}</div>
          </div>
        </button>
        <button type="button" class="snap-switch" role="switch" aria-checked="${!!p.enabled}" data-pr-toggle="${pid}" ${foreign ? 'disabled' : ''}></button>
      </div>
      ${expanded ? buildPresetInlinePanelHtml(state, p) : ''}
    </div>
  `;
}

export function renderPresetBody(shell, state) {
  withPreservedScroll(shell.elBody, () => renderPresetBodyInner(shell, state));
}

function renderPresetBodyInner(shell, state) {
  const foreign = isViewingForeignPreset(state);
  const { nodes } = buildPresetRenderNodes(state.livePresetNorm, {
    search: state.presetSearch,
    onlyOn: state.presetOnlyOn,
  });

  if (!nodes.length) {
    shell.elBody.innerHTML = `<div class="snap-empty">${state.livePresetNorm.prompts.length ? '没有匹配的提示词' : '未能读取当前预设条目'}</div>`;
    return;
  }

  shell.elBody.innerHTML = `<div class="snap-entry-list">` + nodes.map(node => {
    if (node.type === 'prompt') return renderPresetPromptRowHtml(state, node.prompt);
    const g = node.group;
    const collapsed = presetNodeCollapsed(state, node);
    const gid = escapeHtml(g.id);
    return `
      <div class="snap-group-box snap-preset-group-box ${collapsed ? 'is-collapsed' : ''} ${g.enabled ? '' : 'is-disabled'}" data-group-id="${gid}" data-anchor-id="prg:${gid}">
        ${renderGroupHead('prg', g.id, g.name, node.enabledCount, node.totalCount, collapsed,
          g.managedByMembers ? node.enabledCount === node.totalCount : !!g.enabled, foreign,
          (!g.managedByMembers && !g.enabled) ? `已停用 · ${node.enabledCount}/${node.totalCount}` : '')}
        <div class="snap-group-items snap-preset-group-items">
          ${collapsed ? '' : node.items.map(item => `<div class="snap-preset-member">${renderPresetPromptRowHtml(state, item)}</div>`).join('')}
        </div>
      </div>
    `;
  }).join('') + `</div>`;
}


export function buildInlinePresetPickerListHtml(state) {
  const presets = Array.isArray(state.presets) ? state.presets : [];
  const loaded = String(state.loadedPresetName || '');
  const viewing = viewingPresetName(state);
  const query = String(state.presetPickerQuery || '').trim().toLowerCase();
  const filtered = presets.filter(name => !query || String(name || '').toLowerCase().includes(query));
  const ordered = [...filtered].sort((a, b) => {
    if (a === loaded && b !== loaded) return -1;
    if (b === loaded && a !== loaded) return 1;
    return 0;
  });
  if (!ordered.length) {
    return `<div class="snap-note" style="padding:12px 6px;text-align:center;">${query ? '未找到匹配的预设' : '暂无可用预设'}</div>`;
  }
  return ordered.map(name => {
    const isLive = !!loaded && name === loaded;
    const isSelected = name === viewing;
    return `
      <button type="button" class="snap-pr-picker-item ${isSelected ? 'is-selected' : ''}" data-pr-pick="${escapeHtml(name)}" aria-pressed="${isSelected ? 'true' : 'false'}">
        <span class="snap-pr-picker-name">${escapeHtml(name)}</span>
        <span class="snap-pr-picker-badges">
          ${isLive ? '<span class="snap-preset-live-badge">当前使用</span>' : ''}
        </span>
      </button>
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
  const listEl = shell.elToolbar?.querySelector?.('#snap-pr-picker-list');
  if (!listEl) return;
  listEl.innerHTML = buildInlinePresetPickerListHtml(state);
  if (resetScroll) listEl.scrollTop = 0;
}

export function renderPresetTab(shell, state) {
  const viewName = viewingPresetName(state);
  const foreign = isViewingForeignPreset(state);
  const groupNodes = visiblePresetGroupNodes(state);
  const anyExpanded = groupNodes.some(n => !presetNodeCollapsed(state, n));
  const defFoldOn = state.store.settings.presetGroupsDefaultCollapsed !== false;
  const onCount = computeEffectivePresetEnabledCount(state.livePresetNorm).effectiveOnCount;
  const dirtyCount = Math.max(0, Number(state.presetDirtyCount) || 0);
  const prSchemeCount = viewName && Array.isArray(state.store?.presetSchemes?.[viewName])
    ? state.store.presetSchemes[viewName].length
    : 0;
  const saveArmed = shell.isConfirmArmed('preset-save-disk');
  const switchArmed = shell.isConfirmArmed('preset-switch');
  const presetPickerOpen = !!state.presetPickerOpen;
  const prBadgeHtml = foreign
    ? '<span class="snap-preset-live-badge is-preview">预览中</span>'
    : (viewName ? '<span class="snap-preset-live-badge">当前使用</span>' : '');

  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = `
      <div class="snap-pr-controls">
      <div class="snap-wb-picker-anchor snap-pr-picker-anchor ${presetPickerOpen ? 'is-picker-open' : ''}">
      <div class="snap-tb-row snap-pr-head-row">
        <button type="button" class="snap-btn snap-wb-selector-btn snap-pr-selector-btn is-toolbar-picker ${presetPickerOpen ? 'is-open' : ''}" id="snap-preset-picker-btn" aria-expanded="${presetPickerOpen ? 'true' : 'false'}" ${state.presets.length ? '' : 'disabled'} style="flex:1;justify-content:space-between;min-width:0;">
          <span class="snap-wb-active-label"><strong>${escapeHtml(viewName || '无可用预设')}</strong></span>
          <span class="snap-pr-trigger-meta">${prBadgeHtml}<span class="snap-wb-selector-chev" aria-hidden="true">${ICONS.chevron}</span></span>
        </button>
        <details class="snap-more">
          <summary aria-label="预设更多操作">${ICONS.more}</summary>
          <div class="snap-more-menu">
            <button type="button" class="${saveArmed ? 'danger armed' : ''}" id="snap-pr-save-disk-btn" ${foreign ? 'disabled' : ''}><span class="snap-menu-ico" aria-hidden="true">${ICONS.save}</span><span>${saveArmed ? '确认写入文件' : '保存预设文件'}</span></button>
            <button type="button" class="snap-pr-save-as-menu" id="snap-pr-save-as-menu-btn" ${foreign ? 'disabled' : ''}><span class="snap-menu-ico" aria-hidden="true">${ICONS.copy}</span><span>另存为新预设</span></button>
            <button type="button" data-open-save-snap="1"><span class="snap-menu-ico" aria-hidden="true">${ICONS.save}</span><span>存为整套方案</span></button>
            ${groupNodes.length ? `<button type="button" id="snap-pr-fold-all-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.layers}</span><span>${anyExpanded ? '全部折叠' : '全部展开'}</span></button>` : ''}
            ${groupNodes.length ? `<button type="button" id="snap-pr-def-fold-btn" data-keep-menu-open="true" aria-pressed="${defFoldOn}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.settings}</span><span class="snap-menu-label">默认折叠</span><span class="snap-menu-state ${defFoldOn ? 'is-on' : ''}">${defFoldOn ? '开' : '关'}</span></button>` : ''}
            ${foreign ? `<button type="button" id="snap-pr-back-cur-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.undo}</span><span>看回当前预设</span></button>` : ''}
          </div>
        </details>
      </div>
      ${presetPickerOpen ? buildInlinePresetPickerHtml(state) : ''}
      </div>
      <div class="snap-tb-row snap-pr-action-row">
        <button type="button" class="snap-btn snap-tb-action-btn" id="snap-pr-schemes-btn" data-action="open-preset-schemes" ${viewName ? '' : 'disabled'} title="当前预设的条目开关方案">条目方案${prSchemeCount ? ` ${prSchemeCount}` : ''}</button>
        <div class="snap-pr-action-spacer"></div>
        ${foreign
          ? `<button type="button" class="snap-btn snap-tb-action-btn ${switchArmed ? 'warn armed' : ''}" id="snap-pr-use-btn">${switchArmed ? '确认切换' : '设为当前'}</button>`
          : `
            <button type="button" class="snap-btn snap-tb-action-btn ${dirtyCount > 0 ? 'primary' : ''}" id="snap-pr-save-preset-btn" title="将当前预设改动写回酒馆预设文件" ${dirtyCount > 0 ? '' : 'hidden disabled'}>${dirtyCount > 0 ? `更新预设 · ${dirtyCount}` : '更新预设'}</button>
            <button type="button" class="snap-btn snap-tb-action-btn" id="snap-pr-save-as-btn" title="另存为新预设文件">另存为</button>
          `}
      </div>
      </div>
      <div class="snap-tb-row snap-home-search-row snap-tb-search-row">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-pr-search" spellcheck="false" placeholder="搜索分组、提示词标题或正文…" value="${escapeHtml(state.presetSearch)}" />
        </div>
        <button type="button" class="snap-chip snap-tb-filter-chip ${state.presetOnlyOn ? 'active' : ''}" id="snap-pr-onlyon-btn" title="仅显示已开启项">${state.presetOnlyOn ? `已开 ${onCount}` : '只看已开'}</button>
      </div>
    `;
  });

  renderPresetBody(shell, state);
}

// =========================
// Tab 6: Regex
// =========================

export function renderRegexBody(shell, state) {
  withPreservedScroll(shell.elBody, () => renderRegexBodyInner(shell, state));
}

function renderRegexBodyInner(shell, state) {
  const rgEnabled = isRegexModuleEnabled();
  const rgEngine = getRegexEngineState();
  const list = state.regexList || [];

  if (!rgEnabled) {
    shell.elBody.innerHTML = '<div class="snap-empty">酒馆内置正则模块已禁用，其余功能不受影响。</div>';
    return;
  }
  if (rgEngine === false) {
    shell.elBody.innerHTML = '<div class="snap-empty">未检测到酒馆内置正则模块，当前不可用。</div>';
    return;
  }

  const q = normalizeText(state.regexSearch);
  const filtered = list.filter(r => {
    if (state.regexOnlyOn && !r.enabled) return false;
    if (q && !normalizeText(`${r.script_name} ${r.find_regex}`).includes(q)) return false;
    return true;
  });

  if (!filtered.length) {
    shell.elBody.innerHTML = `<div class="snap-empty">${list.length ? '没有匹配的正则' : '当前范围暂无正则脚本'}</div>`;
    return;
  }

  const groupDefinition = getRegexGroupDefinition(state.regexScope, state.loadedPresetName, list);
  const grouped = groupRegexScripts(filtered, groupDefinition);
  const renderRow = r => {
    const rid = escapeHtml(r.id);
    const dest = [r.destination?.display ? '显示' : '', r.destination?.prompt ? '提示词' : ''].filter(Boolean).join('/');
    const expanded = state.expandedRegexIds.has(r.id);
    return `
      <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}" data-rg-wrap="${rid}" data-entry-id="${rid}" data-anchor-id="rg:${rid}">
        <div class="snap-entry-row ${r.enabled ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-rg-open="${rid}" aria-expanded="${expanded}">
            <span class="snap-entry-chev">${ICONS.chevron}</span>
            <div class="snap-entry-text">
              <div class="snap-entry-name">${escapeHtml(r.script_name)}</div>
              <div class="snap-entry-preview">${escapeHtml(r.find_regex)}</div>
            </div>
            ${dest ? `<span class="snap-badge">${dest}</span>` : ''}
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!r.enabled}" data-rg-toggle="${rid}"></button>
        </div>
        ${expanded ? buildRegexInlinePanelHtml(r) : ''}
      </div>
    `;
  };
  if (grouped) {
    shell.elBody.innerHTML = `<div class="snap-entry-list snap-regex-groups">${grouped.map(group => {
      const collapseKey = `${state.regexScope}:${group.id}`;
      const collapsed = Object.prototype.hasOwnProperty.call(state.regexGroupCollapsed, collapseKey)
        ? !!state.regexGroupCollapsed[collapseKey]
        : !!group.collapsed;
      const onCount = group.scripts.filter(script => script.enabled).length;
      const enabled = group.scripts.length > 0 && onCount === group.scripts.length;
      const gid = escapeHtml(group.id);
      return `<section class="snap-group-box snap-preset-group-box ${collapsed ? 'is-collapsed' : ''}" data-group-id="${gid}" data-anchor-id="rg-grp:${gid}">
        ${renderGroupHead('rg-group', group.id, group.name, onCount, group.scripts.length, collapsed, enabled)}
        <div class="snap-group-items snap-preset-group-items">${collapsed ? '' : group.scripts.map(renderRow).join('')}</div>
      </section>`;
    }).join('')}</div>`;
    return;
  }
  shell.elBody.innerHTML = `<div class="snap-entry-list">` + filtered.map(renderRow).join('') + `</div>`;
}

export function renderRegexTab(shell, state) {
  const rgEnabled = isRegexModuleEnabled();
  const rgEngine = getRegexEngineState();
  const list = state.regexList || [];
  const onCount = list.filter(r => r.enabled).length;
  const counts = state.regexScopeCounts || {
    global: state.regexScope === 'global' ? list.length : null,
    character: state.regexScope === 'character' ? list.length : null,
    preset: state.regexScope === 'preset' ? list.length : null,
  };
  const renderScopeChip = (id, label) => {
    const cnt = counts[id];
    const hasNum = typeof cnt === 'number';
    const isZero = hasNum && cnt === 0;
    const text = hasNum && cnt > 0 ? `${label} ${cnt}` : (isZero ? `${label} <span class="snap-scope-zero">0</span>` : label);
    return `<button type="button" class="snap-chip ${state.regexScope === id ? 'active' : ''} ${isZero ? 'is-zero' : ''}" data-rg-scope="${id}">${text}</button>`;
  };

  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = `
      <div class="snap-tb-row snap-home-search-row snap-tb-search-row">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-rg-search" spellcheck="false" placeholder="搜索正则名称或规则…" value="${escapeHtml(state.regexSearch)}" />
        </div>
        <button type="button" class="snap-chip snap-tb-filter-chip ${state.regexOnlyOn ? 'active' : ''}" id="snap-rg-onlyon-btn">${state.regexOnlyOn ? `已开 ${onCount}` : '只看已开'}</button>
        <details class="snap-more">
          <summary aria-label="正则更多操作">${ICONS.more}</summary>
          <div class="snap-more-menu">
            <button type="button" data-open-save-snap="1"><span class="snap-menu-ico" aria-hidden="true">${ICONS.save}</span><span>存为整套方案</span></button>
          </div>
        </details>
      </div>
      <div class="snap-chip-strip">
        ${renderScopeChip('global', '全局')}
        ${renderScopeChip('character', '当前角色')}
        ${renderScopeChip('preset', '当前预设')}
        <span class="snap-badge" id="snap-rg-total-badge" style="margin-left:auto;">${rgEnabled && rgEngine !== false ? `${onCount}/${list.length}` : '不可用'}</span>
      </div>
    `;
  });

  renderRegexBody(shell, state);
}

export function buildRegexInlinePanelHtml(r) {
  const rid = escapeHtml(r.id);
  const detailText = `【查找正则】\n${r.find_regex || '（空）'}\n\n【替换为】\n${r.replace_string || '（空）'}`;
  return `
    <div class="snap-inline-panel is-regex-panel" data-rg-panel="${rid}">
      <button type="button" class="snap-icon-btn compact snap-rg-copy-btn" data-rg-copy="${rid}" title="复制正则" aria-label="复制正则">${ICONS.copy}</button>
      <pre class="snap-pre snap-rg-pre">${escapeHtml(detailText)}</pre>
    </div>
  `;
}

function renderGroupHead(prefix, id, name, enabledCount, totalCount, collapsed, enabled, disabled = false, badgeText = '') {
  const safeId = escapeHtml(id);
  const partial = prefix === 'rg-group' && !enabled && enabledCount > 0 && enabledCount < totalCount;
  const ariaChecked = enabled ? 'true' : (partial ? 'mixed' : 'false');
  const badgeCls = enabled ? 'accent' : (partial ? 'is-partial' : '');
  return `<div class="snap-group-head">
    <button type="button" class="snap-group-toggle" data-${prefix}-fold="${safeId}" aria-expanded="${!collapsed}">
      <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
      <span class="snap-group-name">${escapeHtml(name)}</span>
    </button>
    <div class="snap-group-tools">
      <span class="snap-badge ${badgeCls}" data-${prefix}-count="${safeId}">${escapeHtml(badgeText || `${enabledCount}/${totalCount}`)}</span>
      <button type="button" class="snap-switch ${partial ? 'is-partial' : ''}" role="switch" aria-label="${escapeHtml(name)}" aria-checked="${ariaChecked}" data-${prefix}-toggle="${safeId}" ${disabled ? 'disabled' : ''}></button>
    </div>
  </div>`;
}
