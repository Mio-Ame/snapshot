// Modular Batch 5 helpers for Character Series, Two-Char Diff, Split Tags/Notes,
// Snapshot Manifest Selector (#24), and Unified Worldbook Selector/Binding (#26/#27/#32).
// Keeps card-tabs.js and card-actions.js strictly within legacy line-count ratchets.

import {
  buildHomeSnapshotManifestItems,
  escapeHtml,
  normalizeText,
} from './core.js';
import { ICONS } from './drawer.js';
import { findRelatedCandidatesForChar, parseCharacterSeriesHint } from './char-series-detect.js';
import { buildSnapshotSelectorItems, buildWorldbookSelectorItems } from './selector-model.js';
import { DEFAULT_PAGE_SIZE, bindPaginationEvents, loadSavedPageSize, paginateList, renderPaginationBar, savePageSize } from './pagination.js';
import { openVersionDiffModal } from './version-diff-modal.js';

const MANIFEST_ICON_MAP = {
  preset: 'layers',
  persona: 'user',
  worldbook: 'book',
  regex: 'code',
  api: 'cpu',
  charVersion: 'edit',
  reasoning: 'spark',
  theme: 'palette',
  background: 'image',
  scripts: 'shield',
};

function renderMiniThumb(url, name, cls = 'snap-series-thumb') {
  const initial = escapeHtml(String(name || '?').trim().slice(0, 1).toUpperCase() || '?');
  return `<span class="${cls}" aria-hidden="true">${initial}${url ? `<img class="snap-thumb-img" src="${escapeHtml(url)}" alt="" loading="eager" decoding="async" />` : ''}</span>`;
}

// #24: Enrich snapshot selector items with Home-style manifest pills (preset / worldbook count / persona / theme)
export function buildSnapshotSelectorItemsWithManifest(snapshots, store, {
  activeCharId = '',
  activeChatId = '',
  characters = [],
} = {}) {
  const baseItems = buildSnapshotSelectorItems(snapshots);
  const snapMap = new Map((Array.isArray(snapshots) ? snapshots : []).filter(s => s?.id).map(s => [s.id, s]));
  const charNameMap = new Map((Array.isArray(characters) ? characters : []).filter(c => c?.id).map(c => [c.id, c.name || c.id]));
  return baseItems.map(item => {
    const snap = snapMap.get(item.id);
    if (!snap) return item;
    const { items: manifestItems } = buildHomeSnapshotManifestItems(snap, store?.bindings, {
      activeCharId,
      activeChatId,
      charNameMap,
    });
    const pills = manifestItems.slice(0, 5).map(it => {
      const text = it.displayText || it.value || (it.kind === 'worldbook' ? it.label.replace('本书', '本') : it.kind === 'regex' ? it.label.replace('正则', '条') : it.label);
      const ico = ICONS[MANIFEST_ICON_MAP[it.kind]] || '';
      return `<span class="snap-manifest-pill is-kind-${escapeHtml(it.kind)}" title="${escapeHtml(it.title || it.label)}"><span class="snap-manifest-ico" aria-hidden="true">${ico}</span><span class="snap-manifest-val">${escapeHtml(text)}</span></span>`;
    }).join('');
    return {
      ...item,
      manifestHtml: pills ? `<span class="snap-plan-manifest snap-selector-manifest">${pills}</span>` : '',
    };
  });
}

// #27/#32: Unified Character Worldbook binding rows (neutral 解绑 for both primary and additional)
export function renderCharBoundBooksHtml(cid, boundBooks) {
  const safeCid = escapeHtml(cid);
  const primary = boundBooks?.primary || '';
  const additional = Array.isArray(boundBooks?.additional) ? boundBooks.additional : [];
  return `
    <div class="snap-char-books" data-anchor-id="char-books:${safeCid}">
      <span class="snap-char-preview-label">绑定世界书</span>
      <div class="snap-char-book-row">
        <span class="snap-badge">主书</span>
        ${primary ? `<button type="button" class="snap-btn compact snap-char-book-name" data-char-open-wb="${escapeHtml(primary)}" title="点击跳转到世界书：${escapeHtml(primary)}"><span class="snap-char-book-name-text">${escapeHtml(primary)}</span><span class="snap-char-book-jump-ico" aria-hidden="true">${ICONS.chevronRight || ICONS.chevron}</span></button>` : '<span class="snap-note snap-char-book-name">未绑定</span>'}
        <button type="button" class="snap-btn compact" data-char-wb-primary="${safeCid}">更换</button>
        ${primary ? `<button type="button" class="snap-btn compact" data-char-wb-unbind="${safeCid}">解绑</button>` : ''}
      </div>
      ${additional.map(book => `<div class="snap-char-book-row">
        <span class="snap-badge">附加</span>
        <button type="button" class="snap-btn compact snap-char-book-name" data-char-open-wb="${escapeHtml(book)}" title="点击跳转到世界书：${escapeHtml(book)}"><span class="snap-char-book-name-text">${escapeHtml(book)}</span><span class="snap-char-book-jump-ico" aria-hidden="true">${ICONS.chevronRight || ICONS.chevron}</span></button>
        <button type="button" class="snap-btn compact" data-char-wb-remove="${safeCid}" data-book="${escapeHtml(book)}" aria-label="解绑附加世界书 ${escapeHtml(book)}">解绑</button>
      </div>`).join('')}
      <button type="button" class="snap-btn compact" data-char-wb-add="${safeCid}">${ICONS.plus}<span>添加附加书</span></button>
    </div>
  `;
}

// #26: Build rich Glass Selector config for Character Primary / Additional Worldbook picker
export function buildCharWorldbookSelectorConfig({
  worldbooks = [],
  worldbookNames = null,
  current = { primary: '', additional: [] },
  primary = true,
  charNameMap = null,
  characters = [],
  globalWorldbooks = [],
  pinnedWorldbooks = [],
  organizerSettings = null,
  onSelect = null,
} = {}) {
  const rawNames = Array.isArray(worldbookNames) ? worldbookNames : (Array.isArray(worldbooks) ? worldbooks : []);
  const names = rawNames
    .filter(book => book && book !== 'wbo_favorites_store' && (primary || (book !== current.primary && !(current.additional || []).includes(book))));
  const resolvedCharMap = new Map();
  if (charNameMap instanceof Map) {
    for (const [k, v] of charNameMap.entries()) {
      const arr = Array.isArray(v) ? v.filter(Boolean) : (v ? [String(v)] : []);
      if (k && arr.length) resolvedCharMap.set(k, arr);
    }
  } else if (Array.isArray(characters)) {
    for (const ch of characters) {
      const pb = ch?.details?.primaryWorldbook || ch?.primaryWorldbook;
      if (pb && ch?.name) {
        const list = resolvedCharMap.get(pb) || [];
        if (!list.includes(ch.name)) list.push(ch.name);
        resolvedCharMap.set(pb, list);
      }
    }
  }
  const mountedSet = new Set([current.primary, ...(current.additional || []), ...(globalWorldbooks || [])].filter(Boolean));
  const items = buildWorldbookSelectorItems(names, {
    charNameMap: resolvedCharMap,
    mountedSet,
    globalSet: new Set(globalWorldbooks || []),
    pinnedSet: new Set(pinnedWorldbooks || []),
    organizerSettings,
  });
  return {
    title: primary ? '更换角色主世界书' : '添加角色附加世界书',
    items,
    selectedId: primary ? current.primary || '' : '',
    showAvatar: false,
    showPageSize: true,
    alwaysSearch: true,
    includeUngrouped: true,
    placeholder: '搜索世界书或绑定角色名…',
    onSelect,
  };
}

// Task 3 & #30: Build VersionDiffModal model comparing any two character cards (description, greetings, worldbooks)
export function buildTwoCharCompareModel(charA, detailsA, charB, detailsB) {
  const nameA = charA?.name || charA?.id || '角色 A';
  const nameB = charB?.name || charB?.id || '角色 B';
  const items = [];

  const pushItem = (id, name, oldVal, newVal, group) => {
    const oldText = String(oldVal ?? '');
    const newText = String(newVal ?? '');
    const status = oldText === newText ? 'carried' : (!oldText && newText ? 'added' : (oldText && !newText ? 'removed' : 'diff'));
    items.push({ id, name, group, status, oldText, newText });
  };

  pushItem('desc', '角色描述', detailsA?.description || '', detailsB?.description || '', '基础设定');
  pushItem('personality', '性格', detailsA?.personality || '', detailsB?.personality || '', '基础设定');
  pushItem('scenario', '场景', detailsA?.scenario || '', detailsB?.scenario || '', '基础设定');

  const greetsA = [detailsA?.firstMes || '', ...(Array.isArray(detailsA?.alternateGreetings) ? detailsA.alternateGreetings : [])];
  const greetsB = [detailsB?.firstMes || '', ...(Array.isArray(detailsB?.alternateGreetings) ? detailsB.alternateGreetings : [])];
  const maxG = Math.max(greetsA.length, greetsB.length, 1);
  for (let i = 0; i < maxG; i++) {
    const label = i === 0 ? '主开场白' : `备选开场白 #${i}`;
    pushItem(`greet:${i}`, label, greetsA[i] || '', greetsB[i] || '', '开场白');
  }

  const fmtWb = d => {
    const lines = [];
    if (d?.primaryWorldbook) lines.push(`主世界书：${d.primaryWorldbook}`);
    const add = Array.isArray(d?.additionalWorldbooks) ? d.additionalWorldbooks : [];
    add.forEach(b => lines.push(`附加世界书：${b}`));
    return lines.join('\n') || '（未绑定世界书）';
  };
  pushItem('worldbooks', '绑定世界书', fmtWb(detailsA), fmtWb(detailsB), '世界书');

  const counts = {
    all: items.length,
    diff: items.filter(i => i.status === 'diff').length,
    added: items.filter(i => i.status === 'added').length,
    removed: items.filter(i => i.status === 'removed').length,
    carried: items.filter(i => i.status === 'carried').length,
  };
  counts.changed = counts.diff + counts.added + counts.removed;

  return {
    title: `角色对比：${nameA} ⇄ ${nameB}`,
    oldLabel: nameA,
    newLabel: nameB,
    counts,
    items,
  };
}

export async function openTwoCharCompareModal(shell, state, Host, charIdA, charIdB) {
  const charA = (state.characters || []).find(c => c?.id === charIdA);
  const charB = (state.characters || []).find(c => c?.id === charIdB);
  if (!charA || !charB) return;
  const loadDetails = async ch => {
    let d = (typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(ch.id) : Host.getCharacterDetails?.(ch.id)) || ch.details || {};
    if (typeof Host.fetchFullCharacterDetails === 'function' && !d.description && !d.firstMes) {
      try { d = (await Host.fetchFullCharacterDetails(ch.id)) || d; } catch (_) {}
    }
    const wb = Host.getCharWorldbooksById?.(ch.id) || {};
    return { ...d, primaryWorldbook: wb.primary || d.primaryWorldbook || '', additionalWorldbooks: wb.additional || [] };
  };
  const [detA, detB] = await Promise.all([loadDetails(charA), loadDetails(charB)]);
  const model = buildTwoCharCompareModel(charA, detA, charB, detB);
  openVersionDiffModal(shell, model);
}

// #29 & #30: Character Series section HTML (two-row narrow hint + larger 36px avatar + filename disambiguation + compare + unbind)
export function renderCharSeriesSectionHtml(state, c, isSectionOpenFn) {
  const cid = escapeHtml(c.id);
  const charMeta = state.store?.charMeta || {};
  const curSeries = String(c.series || '').trim();
  const linkedPeers = curSeries
    ? (state.characters || []).filter(other => other && other.id !== c.id && String(charMeta[other.id]?.series || '').trim() === curSeries)
    : [];
  const ignoredSet = state.ignoredSeriesHints?.[c.id] instanceof Set ? state.ignoredSeriesHints[c.id] : new Set();
  const autoCandidates = findRelatedCandidatesForChar(c.id, state.characters || [], charMeta)
    .filter(cand => !ignoredSet.has(cand.id));
  const seriesOpen = isSectionOpenFn(state, c.id, 'series_links') || linkedPeers.length > 0 || autoCandidates.length > 0;
  const firstCand = autoCandidates[0] || null;
  return `
    <div class="snap-char-section snap-char-fold ${seriesOpen ? 'is-open' : ''}" data-char-fold="${cid}::series_links" data-anchor-id="char-fold:${cid}::series_links">
      <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::series_links" aria-expanded="${seriesOpen}">
        <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
        <span>同系列角色卡${linkedPeers.length ? ` (${linkedPeers.length})` : ''}</span>
      </button>
      <div class="snap-char-fold-body">
        ${autoCandidates.length ? `
          <div class="snap-strip snap-series-hint-strip" data-char-series-hint="${cid}">
            <span class="snap-note snap-series-hint-text">发现 ${autoCandidates.length} 张疑似同系列卡（如：${escapeHtml(firstCand.name)}${firstCand.suggestedLabel ? ` [${escapeHtml(firstCand.suggestedLabel)}]` : ''}）</span>
            <div class="snap-series-hint-acts">
              <button type="button" class="snap-btn compact soft" data-char-quick-link="${cid}">一键关联</button>
              <button type="button" class="snap-btn compact" data-char-ignore-link="${cid}">忽略</button>
            </div>
          </div>
        ` : ''}
        ${linkedPeers.length ? `
          <div class="snap-entry-list snap-series-peer-list">
            ${linkedPeers.map(peer => {
              const pid = escapeHtml(peer.id);
              const pThumb = peer.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(peer.avatar)}` : '';
              const pVer = String(charMeta[peer.id]?.versionLabel || '').trim();
              const fileStem = String(peer.fileName || String(peer.avatar || '').replace(/\.[^/.]+$/, '')).trim();
              const subParts = [pVer, fileStem && fileStem !== peer.name ? fileStem : '', peer.primaryWorldbook ? `主书: ${peer.primaryWorldbook}` : ''].filter(Boolean);
              return `
                <div class="snap-entry-row snap-series-peer-row" data-char-series-peer="${pid}">
                  <button type="button" class="snap-entry-main snap-series-peer-main" data-char-jump-series="${pid}" title="查看 ${escapeHtml(peer.name)} 详情">
                    ${renderMiniThumb(pThumb, peer.name, 'snap-series-peer-avatar')}
                    <div class="snap-entry-text">
                      <div class="snap-entry-name">${escapeHtml(peer.name)}</div>
                      ${subParts.length ? `<div class="snap-entry-preview">${escapeHtml(subParts.join(' · '))}</div>` : ''}
                    </div>
                  </button>
                  <div class="snap-series-peer-acts">
                    <button type="button" class="snap-btn compact" data-char-series-diff="${cid}" data-peer-id="${pid}" title="与当前角色对比描述、开场白与世界书">${ICONS.diff}<span>对比</span></button>
                    <button type="button" class="snap-btn compact" data-char-unlink-series="${pid}" title="将此卡移出当前系列">解绑</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        <div class="snap-row">
          <button type="button" class="snap-btn compact soft" data-char-open-series-link="${cid}">${ICONS.plus}<span>关联其他角色卡</span></button>
        </div>
      </div>
    </div>
  `;
}

// #28 & #31: Split 「标签」 and 「备注」 into two clean sections (no duplicate 同系列归组) with inline new-tag input
export function renderCharTagsAndNoteSectionsHtml(state, c, isSectionOpenFn) {
  const cid = escapeHtml(c.id);
  const allTags = Array.isArray(state.store.charTags) ? state.store.charTags : [];
  const tagsOpen = isSectionOpenFn(state, c.id, 'tags') || isSectionOpenFn(state, c.id, 'tags_notes');
  const noteOpen = isSectionOpenFn(state, c.id, 'note') || isSectionOpenFn(state, c.id, 'tags_notes');
  const boundCount = Array.isArray(c.tags) ? c.tags.length : 0;
  return `
    <div class="snap-char-section snap-char-fold ${tagsOpen ? 'is-open' : ''}" data-char-fold="${cid}::tags" data-anchor-id="char-fold:${cid}::tags">
      <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::tags" aria-expanded="${tagsOpen}">
        <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
        <span>标签${boundCount ? ` (${boundCount})` : ''}</span>
      </button>
      <div class="snap-char-fold-body">
        <div class="snap-row snap-inline-tag-add-row">
          <input type="text" class="snap-input" spellcheck="false" data-char-inline-tag-input="${cid}" placeholder="输入新标签名并绑定…" />
          <button type="button" class="snap-btn compact soft" data-char-inline-tag-add="${cid}">新建</button>
        </div>
        ${allTags.length ? `
          <div class="snap-tag-row snap-char-tag-pills">
            ${allTags.map(tg => {
              const has = c.tags.includes(tg);
              return `<button type="button" class="snap-chip snap-tag-pill ${has ? 'active is-bound' : 'is-unbound'}" data-char-id="${cid}" data-char-toggle-tag="${escapeHtml(tg)}" aria-pressed="${has}">${escapeHtml(tg)}</button>`;
            }).join('')}
          </div>
        ` : '<div class="snap-note">输入上方标签名即可就地新建并绑定到当前角色。</div>'}
      </div>
    </div>

    <div class="snap-char-section snap-char-fold ${noteOpen ? 'is-open' : ''}" data-char-fold="${cid}::note" data-anchor-id="char-fold:${cid}::note">
      <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::note" aria-expanded="${noteOpen}">
        <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
        <span>备注${c.note ? ' · 已填' : ''}</span>
      </button>
      <div class="snap-char-fold-body">
        <input type="text" class="snap-input" spellcheck="false" data-char-note="${cid}" value="${escapeHtml(c.note)}" placeholder="添加角色备注…" />
      </div>
    </div>
  `;
}

// #25: Upgraded Series Link Modal with non-stretched search, avatar thumbs, pagination, group filter/select, and 2-card compare
export function openCharSeriesLinkModalImpl(shell, state, charId, {
  applySeriesLinkToChars,
  onDone,
  onCompareChars,
  signal,
} = {}) {
  const curChar = (state.characters || []).find(c => c && c.id === charId);
  if (!curChar) return;
  const curMeta = state.store.charMeta[charId] || {};
  const curHint = parseCharacterSeriesHint(curChar.name);
  const defaultSeries = String(curMeta.series || '').trim() || curHint.baseName || curChar.name;
  const related = findRelatedCandidatesForChar(charId, state.characters || [], state.store.charMeta || {});
  const relatedIds = new Set(related.map(r => r.id));
  const selectedIds = new Set(related.map(r => r.id));

  state.closeSeriesModal?.();
  const overlay = document.createElement('div');
  overlay.className = 'snap-greet-zoom-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', '关联同系列角色卡');

  let unregister;
  const dismiss = () => {
    if (state.closeSeriesModal !== dismiss) return;
    state.closeSeriesModal = undefined;
    try { unregister?.(); } finally { overlay.remove(); }
  };
  state.closeSeriesModal = dismiss;
  unregister = shell.registerOverlay?.(dismiss);

  const others = (state.characters || [])
    .filter(c => c && c.id && c.id !== charId)
    .sort((a, b) => {
      const ra = relatedIds.has(a.id) ? 0 : 1;
      const rb = relatedIds.has(b.id) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN');
    });

  const existingGroups = Array.from(new Set(
    others.map(c => String(state.store.charMeta?.[c.id]?.series || '').trim()).filter(Boolean),
  )).sort((a, b) => a.localeCompare(b, 'zh-CN'));

  overlay.innerHTML = `
    <div class="snap-greet-zoom-sheet snap-sl-sheet">
      <div class="snap-greet-zoom-head">
        <strong class="snap-greet-zoom-title">关联同系列角色卡</strong>
        <button type="button" class="snap-icon-btn" data-sl-close="1" aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="snap-sl-body">
        <label class="snap-field snap-sl-field">
          <span>系列名称</span>
          <input type="text" class="snap-input" id="snap-sl-series-name" spellcheck="false" value="${escapeHtml(defaultSeries)}" placeholder="留空自动使用「${escapeHtml(defaultSeries)}」" />
        </label>
        <div class="snap-input-wrap snap-sl-search-wrap">
          ${ICONS.search}
          <input type="text" id="snap-sl-search" spellcheck="false" placeholder="搜索角色名、系列或文件名…" />
        </div>
        ${existingGroups.length ? `
          <div class="snap-chip-strip snap-sl-group-strip" id="snap-sl-groups">
            <button type="button" class="snap-chip active" data-sl-group="">全部</button>
            <button type="button" class="snap-chip" data-sl-group="__ungrouped__">未归组</button>
            ${existingGroups.map(g => `<button type="button" class="snap-chip" data-sl-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
          </div>
        ` : ''}
        <div class="snap-sl-subbar">
          <span class="snap-note" id="snap-sl-sel-count">已选 ${selectedIds.size} 张</span>
          <div class="snap-row" style="gap:6px;">
            <button type="button" class="snap-btn compact" id="snap-sl-select-group">全选当前筛选</button>
            <button type="button" class="snap-btn compact" id="snap-sl-compare-btn" ${selectedIds.size === 1 || selectedIds.size === 2 ? '' : 'disabled'}>${ICONS.diff}<span>对比</span></button>
          </div>
        </div>
        <div id="snap-sl-list" class="snap-sl-list"></div>
        <div id="snap-sl-pager" class="snap-sl-pager" hidden></div>
        <div class="snap-sl-foot">
          <button type="button" class="snap-btn compact" data-sl-close="1">取消</button>
          <button type="button" class="snap-btn compact primary" id="snap-sl-confirm">确认关联</button>
        </div>
      </div>
    </div>
  `;

  const listEl = overlay.querySelector('#snap-sl-list');
  const pagerEl = overlay.querySelector('#snap-sl-pager');
  const selCountEl = overlay.querySelector('#snap-sl-sel-count');
  const compareBtn = overlay.querySelector('#snap-sl-compare-btn');
  let query = '';
  let activeGroup = '';
  let page = 1;
  let pageSize = loadSavedPageSize('sl', DEFAULT_PAGE_SIZE);

  const getFiltered = () => {
    const q = normalizeText(query);
    return others.filter(c => {
      const curSer = String(state.store.charMeta?.[c.id]?.series || '').trim();
      if (activeGroup === '__ungrouped__' && curSer) return false;
      if (activeGroup && activeGroup !== '__ungrouped__' && curSer !== activeGroup) return false;
      if (q && !normalizeText(`${c.name || ''} ${curSer} ${c.fileName || ''} ${c.avatar || ''}`).includes(q)) return false;
      return true;
    });
  };

  const syncSelectionBar = () => {
    if (selCountEl) selCountEl.textContent = `已选 ${selectedIds.size} 张`;
    if (compareBtn) {
      const canCompare = selectedIds.size === 1 || selectedIds.size === 2;
      compareBtn.disabled = !canCompare;
      compareBtn.title = selectedIds.size === 1 ? '将所选卡与当前角色对比' : (selectedIds.size === 2 ? '对比所选两张角色卡' : '选择 1~2 张角色卡即可对比');
    }
  };

  const renderList = () => {
    const filtered = getFiltered();
    const paged = paginateList(filtered, page, pageSize);
    page = paged.page;
    listEl.innerHTML = paged.items.length ? paged.items.map(c => {
      const cidEsc = escapeHtml(c.id);
      const hint = parseCharacterSeriesHint(c.name);
      const curSer = String(state.store.charMeta?.[c.id]?.series || '').trim();
      const isRel = relatedIds.has(c.id);
      const thumbUrl = c.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}` : '';
      const fileStem = String(c.fileName || String(c.avatar || '').replace(/\.[^/.]+$/, '')).trim();
      return `
        <label class="snap-entry-row snap-sl-item">
          <input type="checkbox" data-sl-check="${cidEsc}" ${selectedIds.has(c.id) ? 'checked' : ''} />
          ${renderMiniThumb(thumbUrl, c.name, 'snap-sl-avatar')}
          <div class="snap-entry-text">
            <div class="snap-entry-name">
              <span>${escapeHtml(c.name)}</span>
              ${isRel ? '<span class="snap-badge accent">疑似同系列</span>' : ''}
              ${hint.detectedLabel ? `<span class="snap-badge">${escapeHtml(hint.detectedLabel)}</span>` : ''}
              ${curSer ? `<span class="snap-badge">${escapeHtml(curSer)}</span>` : ''}
            </div>
            ${fileStem && fileStem !== c.name ? `<div class="snap-entry-preview">${escapeHtml(fileStem)}</div>` : ''}
          </div>
        </label>
      `;
    }).join('') : '<div class="snap-note" style="padding:8px 4px;">没有匹配的角色卡</div>';
    if (pagerEl) {
      const pagerHtml = paged.totalItems > 5 ? renderPaginationBar({
        key: 'sl',
        page: paged.page,
        totalPages: paged.totalPages,
        totalItems: paged.totalItems,
        pageSize,
        showPageSize: true,
        pinned: true,
      }) : '';
      pagerEl.innerHTML = pagerHtml;
      pagerEl.hidden = !pagerHtml;
    }
    syncSelectionBar();
  };
  renderList();

  bindPaginationEvents(overlay, {
    key: 'sl',
    signal,
    onPageChange: nextPage => { page = nextPage; renderList(); },
    onPageSizeChange: nextSize => { pageSize = nextSize; savePageSize('sl', nextSize); page = 1; renderList(); },
  });

  let composing = false;
  const searchInp = overlay.querySelector('#snap-sl-search');
  searchInp?.addEventListener('compositionstart', () => { composing = true; }, { signal });
  searchInp?.addEventListener('compositionend', () => { composing = false; query = searchInp.value || ''; page = 1; renderList(); }, { signal });
  searchInp?.addEventListener('input', () => { if (!composing) { query = searchInp.value || ''; page = 1; renderList(); } }, { signal });

  overlay.addEventListener('change', ev => {
    const cb = ev.target?.closest?.('[data-sl-check]');
    if (!cb) return;
    const id = cb.dataset.slCheck;
    if (cb.checked) selectedIds.add(id);
    else selectedIds.delete(id);
    syncSelectionBar();
  }, { signal });

  overlay.addEventListener('click', ev => {
    ev.stopPropagation();
    const t = ev.target;
    if (t === overlay || t.closest('[data-sl-close]')) { dismiss(); return; }
    const grpBtn = t.closest('[data-sl-group]');
    if (grpBtn) {
      activeGroup = grpBtn.dataset.slGroup || '';
      page = 1;
      overlay.querySelectorAll('[data-sl-group]').forEach(b => b.classList.toggle('active', (b.dataset.slGroup || '') === activeGroup));
      renderList();
      return;
    }
    if (t.closest('#snap-sl-select-group')) {
      const filtered = getFiltered();
      const allIn = filtered.length > 0 && filtered.every(c => selectedIds.has(c.id));
      filtered.forEach(c => { if (allIn) selectedIds.delete(c.id); else selectedIds.add(c.id); });
      renderList();
      return;
    }
    if (t.closest('#snap-sl-compare-btn')) {
      const picks = Array.from(selectedIds);
      const idA = picks.length === 2 ? picks[0] : charId;
      const idB = picks.length === 2 ? picks[1] : picks[0];
      if (idA && idB) {
        dismiss();
        onCompareChars?.(idA, idB);
      }
      return;
    }
    if (t.closest('#snap-sl-confirm')) {
      const seriesVal = (overlay.querySelector('#snap-sl-series-name')?.value || '').trim() || defaultSeries;
      const targets = [charId, ...Array.from(selectedIds)];
      const cnt = applySeriesLinkToChars(targets, seriesVal);
      dismiss();
      onDone?.(cnt, seriesVal);
    }
  }, { signal });

  (shell.elOverlayRoot || shell.elDrawer)?.appendChild?.(overlay);
}
