// User and Char card renderers. Kept separate from the main tab file so their
// interaction-heavy markup stays reviewable.

import {
  buildPersonaMergePlan,
  computeMergeHitsForKeeper,
  detectProliferatedPersonas,
  escapeHtml,
  filterAndSortPersonas,
  formatTimeShort,
  groupCharactersForView,
  normalizeText,
  resolveCharacterDescriptionText,
} from './core.js';
import { ICONS } from './drawer.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { withPreservedHorizontalScroll, withPreservedScroll } from './scroll-preserve.js';
import { DEFAULT_PAGE_SIZE, normalizePageSize, paginateList, renderPaginationBar } from './pagination.js';
import { formatGreetingPreviewSync, buildGreetingCacheKey } from './greeting-preview.js';
import { parseGreetingLoreTags } from './greeting-lore-scheme.js';
import { findRelatedCandidatesForChar } from './char-series-detect.js';

function avatarInitial(name) {
  const s = String(name || '?').trim();
  return s ? s.slice(0, 1).toUpperCase() : '?';
}

function renderThumbHtml(src, name) {
  const letter = escapeHtml(avatarInitial(name));
  if (!src) return `<div class="snap-thumb-box" aria-hidden="true">${letter}</div>`;
  return `<div class="snap-thumb-box" aria-hidden="true">${letter}<img class="snap-thumb-img" src="${escapeHtml(src)}" alt="" loading="eager" decoding="async" /></div>`;
}

function userAvatarUrl(state, avatarId) {
  const bust = state?.avatarCacheBust?.[avatarId];
  return `/User Avatars/${encodeURIComponent(avatarId)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`;
}

const personaDuplicateGroups = new WeakMap();
function getPersonaDuplicateGroups(personas) {
  if (!Array.isArray(personas)) return [];
  if (!personaDuplicateGroups.has(personas)) personaDuplicateGroups.set(personas, detectProliferatedPersonas(personas));
  return personaDuplicateGroups.get(personas);
}

export function dismissTagPopoversInPlace(shell, state) {
  let changed = false;
  if (state.charCreatingTag || state.userCreatingTag) {
    state.charCreatingTag = false;
    state.userCreatingTag = false;
    changed = true;
  }
  if (state.charBatchPopover || state.userBatchPopover) {
    state.charBatchPopover = '';
    state.userBatchPopover = '';
    changed = true;
  }
  const shadow = shell?.shadow;
  if (shadow && typeof shadow.querySelectorAll === 'function') {
    shadow.querySelectorAll('.snap-tag-create-pop, .snap-batch-tag-pop').forEach(el => {
      el.remove();
      changed = true;
    });
    const charBtn = shadow.getElementById?.('snap-char-new-tag-btn');
    if (charBtn?.classList?.contains('active')) charBtn.classList.remove('active');
    const userBtn = shadow.getElementById?.('snap-user-new-tag-btn');
    if (userBtn?.classList?.contains('active')) userBtn.classList.remove('active');
  }
  return changed;
}

export function getVisibleCharIds(state) {
  const activeCharId = state.charInfo?.id || '';
  const view = groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    {
      activeCharId,
      filterTag: state.charTagFilter,
      search: state.charSearch,
      charTags: state.store.charTags,
    },
  );
  const ids = view.items.map(c => c.id);
  if (activeCharId && !ids.includes(activeCharId) && state.characters.some(c => c.id === activeCharId)) {
    ids.unshift(activeCharId);
  }
  return ids;
}

export function getVisiblePersonaIds(state) {
  const activeId = state.currentPersona?.avatar_id || '';
  const pMeta = state.store.personaMeta || {};
  return filterAndSortPersonas(state.personas, pMeta, {
    activeAvatarId: activeId,
    tag: state.userTagFilter,
    search: state.userSearch,
    personaVersions: state.store.personaVersions,
  }).map(p => p.avatar_id);
}

export function renderCardFooter(shell, state, mode) {
  const isChar = mode === 'char';
  const batchMode = isChar ? !!state.charBatchMode : !!state.userBatchMode;
  const pageMeta = isChar ? state.charPagination : state.userPagination;
  const showPager = (isChar || state.userView === 'main') && pageMeta && pageMeta.totalItems > 0;
  const pagerHtml = showPager
    ? renderPaginationBar({
        key: mode,
        page: pageMeta.page,
        totalPages: pageMeta.totalPages,
        totalItems: pageMeta.totalItems,
        pageSize: pageMeta.pageSize || normalizePageSize(state.store?.settings?.pageSize),
        showPageSize: true,
        pinned: true,
      })
    : '';

  if (!batchMode && !pagerHtml) {
    shell.elFooter.hidden = true;
    shell.elFooter.classList?.remove('is-batch-bar', 'is-pagination-bar');
    shell.elFooter.innerHTML = '';
    return;
  }

  let batchHtml = '';
  if (batchMode && (isChar || state.userView === 'main')) {
    const selected = isChar ? (state.charSelectedIds || new Set()) : (state.userSelectedIds || new Set());
    const visibleIds = isChar ? getVisibleCharIds(state) : getVisiblePersonaIds(state);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selected.has(id));
    const selCount = selected.size;
    const pop = isChar ? (state.charBatchPopover || '') : (state.userBatchPopover || '');
    const globalTags = isChar ? (state.store.charTags || []) : (state.store.personaTags || []);
    const metaMap = isChar ? (state.store.charMeta || {}) : (state.store.personaMeta || {});
    const popTags = pop === 'remove'
      ? Array.from(new Set(Array.from(selected).flatMap(id => metaMap[id]?.tags || [])))
      : globalTags;
    const checkedSet = isChar ? (state.charBatchDraftTags || new Set()) : (state.userBatchDraftTags || new Set());

    batchHtml = `
      <div class="snap-batch-tag-wrap">
        ${pop ? `
          <div class="snap-batch-tag-pop" role="dialog" aria-label="${pop === 'add' ? '批量加标签' : '批量移标签'}">
            <div class="snap-section-title">
              <span>${pop === 'add' ? '批量添加标签' : '批量移除标签'}（已选 ${selCount}）</span>
              <button type="button" class="snap-icon-btn compact" id="snap-batch-pop-close" aria-label="关闭">${ICONS.close}</button>
            </div>
            ${pop === 'add' ? `
              <div class="snap-row-nowrap">
                <input type="text" class="snap-input" id="snap-batch-new-tag-input" spellcheck="false" maxlength="24" placeholder="新建标签…" style="flex:1;" />
                <button type="button" class="snap-btn compact soft" id="snap-batch-create-tag-btn">新建并勾选</button>
              </div>
            ` : ''}
            ${popTags.length ? `
              <div class="snap-batch-tag-list">
                ${popTags.map(tg => `
                  <label class="snap-check-item snap-batch-tag-option">
                    <input type="checkbox" data-batch-tag-choice="${escapeHtml(tg)}" ${checkedSet.has(tg) ? 'checked' : ''} />
                    <span>${escapeHtml(tg)}</span>
                  </label>
                `).join('')}
              </div>
            ` : `<div class="snap-note">${pop === 'remove' ? '当前选中项暂无可移除的标签' : '输入新标签名后点击「新建并勾选」'}</div>`}
            <div class="snap-inline-foot">
              <button type="button" class="snap-btn compact" id="snap-batch-pop-cancel">取消</button>
              <button type="button" class="snap-btn compact primary" id="snap-batch-pop-apply" ${checkedSet.size && selCount ? '' : 'disabled'}>${pop === 'add' ? '应用标签' : '移除所选标签'}</button>
            </div>
          </div>
        ` : ''}
        <div class="snap-batch-bar-row">
          <span class="snap-batch-count">已选 <strong>${selCount}</strong></span>
          <button type="button" class="snap-btn compact" id="snap-batch-select-all">${allSelected ? '取消全选' : '全选'}</button>
          <button type="button" class="snap-btn compact ${pop === 'add' ? 'active' : 'soft'}" id="snap-batch-open-add" ${selCount ? '' : 'disabled'}>加标签</button>
          <button type="button" class="snap-btn compact ${pop === 'remove' ? 'active' : ''}" id="snap-batch-open-remove" ${selCount ? '' : 'disabled'}>移标签</button>
          <button type="button" class="snap-btn compact" id="snap-batch-done">完成</button>
        </div>
      </div>
    `;
  }

  shell.elFooter.hidden = false;
  const cl = shell.elFooter.classList;
  const setClass = (name, on) => {
    if (typeof cl?.toggle === 'function') cl.toggle(name, on);
    else if (on) cl?.add?.(name);
    else cl?.remove?.(name);
  };
  setClass('is-batch-bar', !!batchHtml);
  setClass('is-pagination-bar', !!pagerHtml);
  shell.elFooter.innerHTML = batchHtml + pagerHtml;
}

export function renderCardBatchFooter(shell, state, mode) {
  renderCardFooter(shell, state, mode);
}

function makeSnippet(text, rawQuery, maxLen = 78) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '暂无简介';
  const q = normalizeText(rawQuery);
  if (!q) return clean.slice(0, maxLen);
  const idx = normalizeText(clean).indexOf(q);
  if (idx < 0) return clean.slice(0, maxLen);
  const start = Math.max(0, idx - 16);
  return (start > 0 ? '…' : '') + clean.slice(start, start + maxLen) + (start + maxLen < clean.length ? '…' : '');
}

// Tab 2: Char (Lightweight Multi-Version Cards & Non-Invasive Selection)
// =========================

function isCharSectionOpen(state, charId, section) {
  return !!state?.charSectionOpen?.[`${charId}:${section}`];
}

function renderTagTools(state, scope) {
  const batch = state[`${scope}BatchMode`];
  const creating = state[`${scope}CreatingTag`];
  return `<div class="snap-tag-create-wrap snap-card-tag-tools">
    <button type="button" class="snap-chip snap-card-inline-tool ${batch || creating ? 'active' : ''} ${batch ? 'is-batch-exit' : ''}" id="snap-${scope}-new-tag-btn" aria-expanded="${creating}">${ICONS.tag}<span>${batch ? '退出批量' : '标签'}</span></button>
    ${creating ? `<div class="snap-tag-create-pop snap-tag-tools-pop">
      <div class="snap-row">
        <input type="text" class="snap-input" id="snap-${scope}-new-tag-input" spellcheck="false" placeholder="新${scope === 'char' ? '角色' : 'User'}标签…" />
        <button type="button" class="snap-btn compact soft" id="snap-${scope}-add-tag-confirm">添加</button>
      </div>
      <button type="button" class="snap-btn compact" data-tag-batch="${scope}">${ICONS.tag}<span>${batch ? '退出批量打标' : `批量给${scope === 'char' ? '角色' : 'User'}打标`}</span></button>
      <button type="button" class="snap-btn compact" id="snap-${scope}-add-tag-cancel">关闭</button>
    </div>` : ''}
  </div>`;
}

function renderTagToolMenu(state, scope) {
  return `<div class="snap-card-narrow-tools">
    ${scope === 'user' ? `<button type="button" data-user-create="1"><span class="snap-menu-ico">${ICONS.plus}</span><span>新建 User</span></button>` : ''}
    ${scope === 'char' ? `<button type="button" id="snap-char-detect-series-btn"><span class="snap-menu-ico">${ICONS.layers}</span><span>识别同系列卡</span></button>` : ''}
    <button type="button" data-tag-tools="${scope}"><span class="snap-menu-ico">${ICONS.tag}</span><span>新建标签</span></button>
    <button type="button" id="snap-${scope}-batch-btn"><span class="snap-menu-ico">${ICONS.tag}</span><span>${state[`${scope}BatchMode`] ? '退出批量打标' : '批量打标'}</span></button>
  </div>`;
}

export function renderCharPreviewZoneHtml(state, c) {
  const cid = escapeHtml(c.id);
  const details = (typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(c.id) : null) || c.details;
  const isLoading = !!state.charDetailsLoading?.has?.(c.id);
  const descText = resolveCharacterDescriptionText(details);
  const greetings = details
    ? [details.firstMes, ...(Array.isArray(details.alternateGreetings) ? details.alternateGreetings : [])]
      .filter((g, idx) => idx === 0 ? true : String(g || '').trim().length > 0)
    : [];
  const hasAnyGreeting = greetings.some(g => String(g || '').trim().length > 0);
  const rawGreetIdx = Number(state.charGreetingIdx?.[c.id]) || 0;
  const curGreetIdx = greetings.length ? Math.min(Math.max(0, rawGreetIdx), greetings.length - 1) : 0;
  const psOpen = isCharSectionOpen(state, c.id, 'persona_scene');
  const notesOpen = isCharSectionOpen(state, c.id, 'creator_notes');

  const boundBooks = { primary: details?.primaryWorldbook || null, additional: [...new Set(details?.additionalWorldbooks || [])].filter(book => book !== details?.primaryWorldbook) };
  const hasTempCharAvatar = !!state.store?.settings?.tempAvatars?.char?.[c.id]?.blobKey;
  const isEditingDesc = state.charDescEditingId === c.id;
  const isSaveNewVerOpen = isEditingDesc && state.charDescSaveNewOpen;
  const draftDesc = isEditingDesc ? (state.charDescDraft ?? descText) : descText;
  const greetMode = state.charGreetingMode?.[c.id] === 'rendered' ? 'rendered' : 'raw';
  const curGreetRaw = greetings[curGreetIdx] || '';
  const curGreetLore = parseGreetingLoreTags(curGreetRaw, curGreetIdx);
  const greetUserName = String(state.currentPersona?.name || '').trim();
  const greetCacheKey = buildGreetingCacheKey(c.id, curGreetIdx, greetUserName);
  const greetRenderedHtml = greetMode === 'rendered'
    ? (state.charGreetingRenderedCache?.[greetCacheKey] || formatGreetingPreviewSync(curGreetRaw, { charName: c.name, userName: greetUserName }))
    : '';
  return `
    <div class="snap-char-preview-head">
      <span class="snap-char-preview-label">角色描述</span>
      <div class="snap-row snap-char-preview-actions">
        <button type="button" class="snap-btn compact ${isEditingDesc ? 'active' : ''}" data-char-desc-edit="${cid}" title="编辑角色描述">${ICONS.edit}<span>${isEditingDesc ? '编辑中' : '编辑'}</span></button>
        <button type="button" class="snap-btn compact ${hasTempCharAvatar ? 'active' : ''}" data-char-temp-avatar="${cid}" title="设置或还原当前角色的临时头像（不覆盖原卡面）">${ICONS.camera}<span>临时头像</span></button>
        ${details?.primaryWorldbook ? `<button type="button" class="snap-btn compact soft" data-char-open-wb="${escapeHtml(details.primaryWorldbook)}" title="查看主世界书：${escapeHtml(details.primaryWorldbook)}">${ICONS.book}<span>主世界书</span></button>` : ''}
      </div>
    </div>
    <div class="snap-char-books" data-anchor-id="char-books:${cid}">
      <span class="snap-char-preview-label">绑定世界书</span>
      <div class="snap-char-book-row">
        <span class="snap-badge">主书</span>
        ${boundBooks.primary ? `<button type="button" class="snap-btn compact snap-char-book-name" data-char-open-wb="${escapeHtml(boundBooks.primary)}" title="${escapeHtml(boundBooks.primary)}">${escapeHtml(boundBooks.primary)}</button>` : '<span class="snap-note snap-char-book-name">未绑定</span>'}
        <button type="button" class="snap-btn compact" data-char-wb-primary="${cid}">更换</button>
        ${boundBooks.primary ? `<button type="button" class="snap-btn compact" data-char-wb-unbind="${cid}">解绑</button>` : ''}
      </div>
      ${boundBooks.additional.map(book => `<div class="snap-char-book-row">
        <span class="snap-badge">附加</span>
        <button type="button" class="snap-btn compact snap-char-book-name" data-char-open-wb="${escapeHtml(book)}" title="${escapeHtml(book)}">${escapeHtml(book)}</button>
        <button type="button" class="snap-icon-btn" data-char-wb-remove="${cid}" data-book="${escapeHtml(book)}" aria-label="移除附加世界书 ${escapeHtml(book)}">${ICONS.close}</button>
      </div>`).join('')}
      <button type="button" class="snap-btn compact" data-char-wb-add="${cid}">${ICONS.plus}<span>添加附加书</span></button>
    </div>
    ${isEditingDesc ? `
      <div class="snap-char-desc-edit-wrap">
        <textarea class="snap-textarea snap-char-desc-editor" spellcheck="false" data-char-desc-textarea="${cid}" placeholder="输入角色描述…">${escapeHtml(draftDesc)}</textarea>
        ${isSaveNewVerOpen ? `
          <div class="snap-char-desc-newver-row">
            <input type="text" class="snap-input" id="snap-char-desc-newver-name" spellcheck="false" placeholder="版本名（选填，留空自动命名）" />
            <button type="button" class="snap-btn compact" data-char-desc-newver-cancel="${cid}">取消</button>
            <button type="button" class="snap-btn compact primary" data-char-desc-newver-confirm="${cid}">保存新版本</button>
          </div>
        ` : (() => {
          const descBase = state.charDescBaseline ?? descText;
          const isDescDirty = String(draftDesc ?? '') !== String(descBase ?? '');
          return `
          <div class="snap-inline-foot snap-char-desc-edit-foot">
            <button type="button" class="snap-btn compact" data-char-desc-cancel="${cid}">取消</button>
            <button type="button" class="snap-btn compact soft" data-char-desc-save-new="${cid}" ${isDescDirty ? '' : 'hidden'}>另存为新版本</button>
            <button type="button" class="snap-btn compact primary" data-char-desc-save="${cid}" ${isDescDirty ? '' : 'hidden'}>保存修改</button>
          </div>
        `;
        })()}
      </div>
    ` : `
      <pre class="snap-pre snap-char-preview-pre">${isLoading ? '加载中…' : escapeHtml(descText || '暂无角色描述')}</pre>
    `}
    ${(details?.personality || details?.scenario) ? `
      <div class="snap-char-fold ${psOpen ? 'is-open' : ''}" data-char-fold="${cid}::persona_scene" data-anchor-id="char-fold:${cid}::persona_scene">
        <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::persona_scene" aria-expanded="${psOpen}">
          <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
          <span>性格与场景</span>
        </button>
        <div class="snap-char-fold-body">
          ${details.personality ? `<div class="snap-char-preview-label">性格</div><pre class="snap-pre snap-char-preview-pre">${escapeHtml(details.personality)}</pre>` : ''}
          ${details.scenario ? `<div class="snap-char-preview-label">场景</div><pre class="snap-pre snap-char-preview-pre">${escapeHtml(details.scenario)}</pre>` : ''}
        </div>
      </div>
    ` : ''}
    ${details?.creatorNotes ? `
      <div class="snap-char-fold ${notesOpen ? 'is-open' : ''}" data-char-fold="${cid}::creator_notes" data-anchor-id="char-fold:${cid}::creator_notes">
        <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::creator_notes" aria-expanded="${notesOpen}">
          <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
          <span>作者备注</span>
        </button>
        <div class="snap-char-fold-body">
          <pre class="snap-pre snap-char-preview-pre">${escapeHtml(details.creatorNotes)}</pre>
        </div>
      </div>
    ` : ''}
    ${hasAnyGreeting ? `
      <div class="snap-char-greet-block">
        <div class="snap-char-greet-head">
          <div class="snap-char-greet-head-top">
            <span class="snap-char-preview-label snap-char-greet-title">开场白预览（共 ${greetings.length} 条）</span>
            <div class="snap-char-greet-tools">
              <div class="snap-seg" data-seg-id="greet-mode" role="group" aria-label="预览模式">
                <button type="button" class="snap-seg-btn ${greetMode === 'raw' ? 'active' : ''}" data-char-greet-mode="${cid}" data-char-greet-mode-val="raw" aria-pressed="${greetMode === 'raw' ? 'true' : 'false'}">原文</button>
                <button type="button" class="snap-seg-btn ${greetMode === 'rendered' ? 'active' : ''}" data-char-greet-mode="${cid}" data-char-greet-mode-val="rendered" aria-pressed="${greetMode === 'rendered' ? 'true' : 'false'}">渲染</button>
              </div>
              <button type="button" class="snap-btn compact" data-char-greet-zoom="${cid}" title="放大阅读开场白">${ICONS.expand}<span>放大</span></button>
            </div>
          </div>
          ${greetings.length > 1 ? `
            <div class="snap-char-greet-tabs" role="tablist" aria-label="切换开场白">
              ${greetings.map((_, i) => `<button type="button" class="snap-chip snap-char-greet-pill ${i === curGreetIdx ? 'active' : ''}" data-char-greet-char="${cid}" data-char-greet-idx="${i}">${i + 1}</button>`).join('')}
            </div>
          ` : ''}
          ${curGreetLore.hasLoreScheme ? `
            <div class="snap-char-gl-row">
              <span class="snap-badge snap-char-gl-badge">含世界书配置</span>
              <span class="snap-char-gl-title" title="${escapeHtml(curGreetLore.desc || curGreetLore.title || '')}">${escapeHtml(curGreetLore.title || `开场白 ${curGreetIdx + 1}`)}${curGreetLore.loreUids.length ? ` · +${curGreetLore.loreUids.length}` : ''}</span>
              <button type="button" class="snap-btn compact soft" data-char-apply-gl="${cid}" data-char-apply-gl-idx="${curGreetIdx}" title="套用此开场世界书" ${details?.primaryWorldbook ? '' : 'disabled'}>应用配置</button>
            </div>
          ` : ''}
        </div>
        ${greetMode === 'rendered'
          ? `<div class="snap-char-greet-rendered" data-char-greet-body="${cid}">${greetRenderedHtml}</div>`
          : `<pre class="snap-pre snap-char-preview-pre snap-char-greet-pre" data-char-greet-body="${cid}">${escapeHtml(curGreetRaw || '空开场白')}</pre>`}
      </div>
    ` : ''}
  `;
}

function renderCharDetailSectionsHtml(shell, state, c) {
  const cid = escapeHtml(c.id);
  const defaultSnap = c.defaultSnapshotId
    ? state.store.snapshots.find(s => s.id === c.defaultSnapshotId)
    : null;
  const allTags = Array.isArray(state.store.charTags) ? state.store.charTags : [];
  const charVersions = Array.isArray(state.store.charVersions?.[c.id]) ? state.store.charVersions[c.id] : [];
  const activeCharVerId = state.store.activeCharVersions?.[c.id] || charVersions[0]?.id || '';
  const expandedCvIds = state.expandedCharVerIds instanceof Set ? state.expandedCharVerIds : new Set();
  const isCreatingCv = state.charVerCreatingId === c.id;
  const conflict = state.charVerConflict?.charId === c.id ? state.charVerConflict : null;
  const versionsOpen = isCharSectionOpen(state, c.id, 'versions') || isCreatingCv || !!conflict;
  const tagsNotesOpen = isCharSectionOpen(state, c.id, 'tags_notes');

  return `
    <div class="snap-char-section snap-char-section-first">
      ${!c.isActive && defaultSnap ? `
        <label class="snap-check-item">
          <input type="checkbox" id="snap-char-apply-snap-chk" ${state.charSwitchApplySnap ? 'checked' : ''} />
          <span>同时应用默认方案「<strong>${escapeHtml(defaultSnap.name)}</strong>」</span>
        </label>
      ` : ''}
      <div class="snap-char-preview-zone" data-char-preview-zone="${cid}">
        ${renderCharPreviewZoneHtml(state, c)}
      </div>
    </div>

    <div class="snap-char-section">
      <div class="snap-char-preview-label">进卡默认方案</div>
      ${renderGlassSelectTrigger({
        attr: `data-char-bind-snap-btn="${cid}"`,
        valueLabel: defaultSnap?.name || '',
        badge: defaultSnap?.group || '',
        placeholder: '未绑定默认方案',
      })}
    </div>

    <div class="snap-char-section snap-char-fold ${versionsOpen ? 'is-open' : ''}" data-char-fold="${cid}::versions" data-anchor-id="char-fold:${cid}::versions">
      <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::versions" aria-expanded="${versionsOpen}">
        <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
        <span>角色版本${charVersions.length ? ` (${charVersions.length})` : ''}</span>
      </button>
      <div class="snap-char-fold-body">
        <div class="snap-note">为当前角色保存设定改版，不影响开场白、世界书与正则。</div>
        <div class="snap-row">
          <button type="button" class="snap-btn compact soft" data-cv-new="${cid}">${ICONS.plus}<span>新建版本</span></button>
          <button type="button" class="snap-btn compact" data-cv-diff="${cid}" ${charVersions.length >= 2 ? '' : 'disabled'}>${ICONS.diff}<span>对比版本</span></button>
          ${state.lastCharOverwriteUndo?.charId === c.id ? `<button type="button" class="snap-btn compact soft" data-cv-undo-overwrite="${cid}" style="margin-left:auto;" title="撤销上次内部版本覆盖">${ICONS.undo}<span>撤销上次覆盖</span></button>` : ''}
        </div>
        ${conflict ? `
          <div class="snap-strip is-warn snap-confirm-box" role="alert">
            <span>检测到你在酒馆原生编辑器修改过角色设定，请选择处理方式：</span>
            <div class="snap-row" style="gap:5px;">
              <button type="button" class="snap-btn compact soft" data-cv-conflict="update" data-cv-char="${cid}">更新到当前版本</button>
              <button type="button" class="snap-btn compact" data-cv-conflict="save-new" data-cv-char="${cid}">另存为新版本</button>
              <button type="button" class="snap-btn compact danger" data-cv-conflict="discard" data-cv-char="${cid}">放弃原生改动并切换</button>
            </div>
          </div>
        ` : ''}
        ${isCreatingCv ? `
          <div class="snap-char-subform">
            <input type="text" class="snap-input" id="snap-cv-new-name" spellcheck="false" placeholder="版本名（选填，留空自动命名）" />
            <input type="text" class="snap-input" id="snap-cv-new-note" spellcheck="false" placeholder="添加备注..." />
            <div class="snap-inline-foot">
              <button type="button" class="snap-btn compact" data-cv-new-cancel="${cid}">取消</button>
              <button type="button" class="snap-btn compact primary" data-cv-new-save="${cid}">保存为新版本</button>
            </div>
          </div>
        ` : ''}
        ${charVersions.length ? `
          <div class="snap-entry-list snap-char-ver-list">
            ${charVersions.map(v => {
              const vid = escapeHtml(v.id);
              const isActiveVer = v.id === activeCharVerId;
              const isExp = expandedCvIds.has(v.id);
              const delArmed = shell.isConfirmArmed(`cv-del:${c.id}:${v.id}`);
              return `
                <div class="snap-char-ver-item ${isExp ? 'is-expanded' : ''}" data-entry-id="cv:${vid}" data-anchor-id="cv:${vid}">
                  <div class="snap-entry-row ${isActiveVer ? 'is-on' : ''}">
                    <button type="button" class="snap-entry-main" data-cv-toggle="${vid}" data-cv-char="${cid}" aria-expanded="${isExp}">
                      <span class="snap-entry-chev" aria-hidden="true">${ICONS.chevron}</span>
                      <div class="snap-entry-text">
                        <div class="snap-entry-name">${escapeHtml(v.name)} ${isActiveVer ? '<span class="snap-badge accent">使用中</span>' : ''}</div>
                        ${v.note ? `<div class="snap-entry-preview">${escapeHtml(v.note)}</div>` : ''}
                      </div>
                    </button>
                    <button type="button" class="snap-btn compact ${isActiveVer ? '' : 'soft'}" data-cv-apply="${vid}" data-cv-char="${cid}" ${isActiveVer ? 'disabled' : ''}>${isActiveVer ? '当前' : '切换'}</button>
                  </div>
                  ${isExp ? (() => {
                    const coldMeta = [
                      ['personality', '性格'],
                      ['scenario', '场景'],
                      ['system_prompt', '系统提示词'],
                      ['post_history_instructions', '历史后指令'],
                    ];
                    const nonEmptyCold = coldMeta.filter(([k]) => String(v[k] || '').trim().length > 0);
                    const emptyCold = coldMeta.filter(([k]) => String(v[k] || '').trim().length === 0);
                    const advKey = `cv_adv:${v.id}`;
                    const advOpen = isCharSectionOpen(state, c.id, advKey);
                    return `
                    <div class="snap-char-subform">
                      <input type="text" class="snap-input" spellcheck="false" data-cv-field="name" data-cv-ver="${vid}" value="${escapeHtml(v.name)}" placeholder="版本名" />
                      <input type="text" class="snap-input" spellcheck="false" data-cv-field="note" data-cv-ver="${vid}" value="${escapeHtml(v.note || '')}" placeholder="添加备注..." />
                      <label class="snap-field"><span>角色描述</span><textarea class="snap-textarea" spellcheck="false" data-cv-field="description" data-cv-ver="${vid}">${escapeHtml(v.description || '')}</textarea></label>
                      ${nonEmptyCold.map(([k, lbl]) => `<label class="snap-field"><span>${lbl}</span><textarea class="snap-textarea" style="min-height:64px;" spellcheck="false" data-cv-field="${k}" data-cv-ver="${vid}">${escapeHtml(v[k] || '')}</textarea></label>`).join('')}
                      ${emptyCold.length ? `
                        <div class="snap-char-fold ${advOpen ? 'is-open' : ''}" data-char-fold="${cid}::${escapeHtml(advKey)}" data-anchor-id="char-fold:${cid}::${escapeHtml(advKey)}">
                          <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::${escapeHtml(advKey)}" aria-expanded="${advOpen}">
                            <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
                            <span>高级字段（性格 / 场景 / 系统提示词等）</span>
                          </button>
                          <div class="snap-char-fold-body">
                            ${emptyCold.map(([k, lbl]) => `<label class="snap-field"><span>${lbl}</span><textarea class="snap-textarea" style="min-height:64px;" spellcheck="false" data-cv-field="${k}" data-cv-ver="${vid}">${escapeHtml(v[k] || '')}</textarea></label>`).join('')}
                          </div>
                        </div>
                      ` : ''}
                      <div class="snap-inline-foot">
                        <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" data-cv-del="${vid}" data-cv-char="${cid}" style="margin-right:auto;">${delArmed ? '确认删除' : '删除版本'}</button>
                        <button type="button" class="snap-btn compact soft" data-cv-save="${vid}" data-cv-char="${cid}">${isActiveVer ? '保存并同步' : '静默保存'}</button>
                      </div>
                    </div>
                  `;
                  })() : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    </div>

    ${(() => {
      const charMeta = state.store?.charMeta || {};
      const curSeries = String(c.series || '').trim();
      const linkedPeers = curSeries
        ? (state.characters || []).filter(other => other && other.id !== c.id && String(charMeta[other.id]?.series || '').trim() === curSeries)
        : [];
      const ignoredSet = state.ignoredSeriesHints?.[c.id] instanceof Set ? state.ignoredSeriesHints[c.id] : new Set();
      const autoCandidates = findRelatedCandidatesForChar(c.id, state.characters || [], charMeta)
        .filter(cand => !ignoredSet.has(cand.id));
      const seriesOpen = isCharSectionOpen(state, c.id, 'series_links') || linkedPeers.length > 0 || autoCandidates.length > 0;
      const firstCand = autoCandidates[0] || null;
      return `
        <div class="snap-char-section snap-char-fold ${seriesOpen ? 'is-open' : ''}" data-char-fold="${cid}::series_links" data-anchor-id="char-fold:${cid}::series_links">
          <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::series_links" aria-expanded="${seriesOpen}">
            <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
            <span>同系列角色卡${linkedPeers.length ? ` (${linkedPeers.length})` : ''}</span>
          </button>
          <div class="snap-char-fold-body">
            ${autoCandidates.length ? `
              <div class="snap-strip" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;" data-char-series-hint="${cid}">
                <span class="snap-note" style="flex:1;min-width:0;">发现 ${autoCandidates.length} 张疑似同系列卡（如：${escapeHtml(firstCand.name)}${firstCand.suggestedLabel ? ` [${escapeHtml(firstCand.suggestedLabel)}]` : ''}）</span>
                <div class="snap-row" style="gap:5px;flex-shrink:0;">
                  <button type="button" class="snap-btn compact soft" data-char-quick-link="${cid}">一键关联</button>
                  <button type="button" class="snap-btn compact" data-char-ignore-link="${cid}">忽略</button>
                </div>
              </div>
            ` : ''}
            ${linkedPeers.length ? `
              <div class="snap-entry-list" style="margin-bottom:6px;">
                ${linkedPeers.map(peer => {
                  const pid = escapeHtml(peer.id);
                  const pThumb = peer.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(peer.avatar)}` : '';
                  const pVer = String(charMeta[peer.id]?.versionLabel || '').trim();
                  return `
                    <div class="snap-entry-row" data-char-series-peer="${pid}">
                      <button type="button" class="snap-entry-main" data-char-jump-series="${pid}" style="gap:8px;align-items:center;">
                        <span style="width:24px;height:24px;flex-shrink:0;overflow:hidden;border-radius:6px;display:inline-flex;">${renderThumbHtml(pThumb, peer.name)}</span>
                        <span class="snap-entry-name">${escapeHtml(peer.name)}</span>
                        ${pVer ? `<span class="snap-badge accent">${escapeHtml(pVer)}</span>` : ''}
                      </button>
                      <button type="button" class="snap-btn compact" data-char-unlink-series="${pid}" title="将此卡移出当前系列">移出系列</button>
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
    })()}

    <div class="snap-char-section snap-char-fold ${tagsNotesOpen ? 'is-open' : ''}" data-char-fold="${cid}::tags_notes" data-anchor-id="char-fold:${cid}::tags_notes">
      <button type="button" class="snap-char-fold-head" data-char-fold-toggle="${cid}::tags_notes" aria-expanded="${tagsNotesOpen}">
        <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
        <span>标签与备注</span>
      </button>
      <div class="snap-char-fold-body">
        <input type="text" class="snap-input" spellcheck="false" data-char-series="${cid}" value="${escapeHtml(c.series)}" placeholder="同系列归组（填相同名会把多张卡相邻显示，如：方祁洛）" />
        ${(() => {
          const seriesList = Array.from(new Set(
            Object.values(state.store?.charMeta || {})
              .map(m => String(m?.series || '').trim())
              .filter(Boolean),
          )).sort((a, b) => a.localeCompare(b, 'zh-CN'));
          if (!seriesList.length) return '';
          const curSeries = String(c.series || '').trim();
          return `
            <div class="snap-chip-strip snap-micro-strip" role="group" aria-label="已有系列">
              ${seriesList.map(s => `<button type="button" class="snap-chip snap-micro-chip ${curSeries === s ? 'active' : ''}" data-char-pick-series="${escapeHtml(s)}" data-char-id="${cid}">${escapeHtml(s)}</button>`).join('')}
            </div>
          `;
        })()}
        <input type="text" class="snap-input" spellcheck="false" data-char-note="${cid}" value="${escapeHtml(c.note)}" placeholder="添加备注..." />
        ${allTags.length ? `
          <div class="snap-tag-row">
            ${allTags.map(tg => {
              const has = c.tags.includes(tg);
              return `<button type="button" class="snap-chip ${has ? 'active' : ''}" data-char-id="${cid}" data-char-toggle-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`;
            }).join('')}
          </div>
        ` : '<div class="snap-note">点顶部「+ 标签」可新建标签并给角色打标。</div>'}
      </div>
    </div>
  `;
}

export function renderSingleCharCardById(shell, state, charId) {
  const activeCharId = state.charInfo?.id || '';
  const view = groupCharactersForView(
    state.characters || [],
    state.store?.charMeta || {},
    state.store?.bindings || {},
    state.store?.snapshots || [],
    { activeCharId, filterTag: '', search: '', charTags: state.store?.charTags || [] },
  );
  const cObj = view.items.find(item => item.id === charId);
  if (!cObj) return null;
  if (typeof state.getCharacterDetails === 'function') {
    cObj.details = state.getCharacterDetails(cObj.id);
  }
  return renderCharCardHtml(shell, state, cObj, { inlineExpand: true });
}

export function renderSinglePersonaCardById(shell, state, avatarId) {
  const items = filterAndSortPersonas(
    state.personas || [],
    state.store?.personaMeta || {},
    {
      activeAvatarId: state.currentPersona?.avatar_id || '',
      tagFilter: '',
      search: '',
      personaVersions: state.store?.personaVersions || {},
    },
  );
  const pObj = items.find(item => item.avatar_id === avatarId);
  if (!pObj) return null;
  return renderPersonaCardHtml(shell, state, pObj);
}

export function renderCharCardHtml(shell, state, c, { inlineExpand = true } = {}) {
  const cid = escapeHtml(c.id);
  const batchMode = !!state.charBatchMode;
  const checked = batchMode && !!state.charSelectedIds?.has(c.id);
  const selected = !batchMode && state.selectedCharId === c.id;
  const thumb = c.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}` : '';

  return `
    <div class="snap-item-card ${c.isActive ? 'is-host-active' : ''} ${selected ? 'is-browsing' : ''} ${checked ? 'is-selected' : ''}" data-entry-id="char:${cid}" data-anchor-id="char:${cid}">
      <div class="snap-item-head">
        ${batchMode ? `<input type="checkbox" class="snap-batch-card-check" data-char-batch-check="${cid}" ${checked ? 'checked' : ''} aria-label="选择 ${escapeHtml(c.name)}" />` : ''}
        <button type="button" class="snap-item-trigger" data-char-select="${cid}" title="${batchMode ? '点击勾选或取消勾选' : (selected && inlineExpand ? '点击收起详情' : '仅切换插件浏览目标，不会切换酒馆当前角色')}">
          ${renderThumbHtml(thumb, c.name)}
          <div class="snap-item-info">
            <div class="snap-item-title-row">
              <span class="snap-item-name">${escapeHtml(c.name)}</span>
              ${c.versionLabel ? `<span class="snap-badge accent">${escapeHtml(c.versionLabel)}</span>` : ''}
              ${c.isActive ? '<span class="snap-badge ok">当前对话</span>' : ''}
            </div>
            ${c.note ? `<div class="snap-clamp-2">${escapeHtml(c.note)}</div>` : ''}
            <div class="snap-tag-row">
              ${c.boundCount >= 1 ? `<span class="snap-badge">方案 ${c.boundCount}</span>` : ''}
              ${c.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}
            </div>
          </div>
        </button>
        ${!batchMode ? `
          <div class="snap-item-tools snap-char-head-tools">
            ${selected && inlineExpand && !c.isActive ? `<button type="button" class="snap-btn compact primary" data-char-enter="${cid}">${ICONS.enterChat}<span>进入聊天</span></button>` : ''}
            ${inlineExpand ? `<span class="snap-char-card-chev ${selected ? 'is-open' : ''}" aria-hidden="true">${ICONS.chevron}</span>` : ''}
          </div>
        ` : ''}
      </div>
      ${selected && inlineExpand ? `
        <div class="snap-card-expand snap-char-expand">
          ${renderCharDetailSectionsHtml(shell, state, c)}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderCharBody(shell, state) {
  withPreservedScroll(shell.elBody, () => renderCharBodyInner(shell, state));
  if (shell.elFooter) renderCardFooter(shell, state, 'char');
}

function renderCharBodyInner(shell, state) {
  const activeCharId = state.charInfo?.id || '';
  const view = groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    {
      activeCharId,
      filterTag: state.charTagFilter,
      search: state.charSearch,
      charTags: state.store.charTags,
    },
  );
  const activeView = activeCharId ? groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    { activeCharId, charTags: state.store.charTags },
  ) : null;
  const activeCharacter = activeView?.items.find(character => character.isActive) || null;
  const listSections = view.sections.map(section => ({
    ...section,
    items: section.items.filter(character => !character.isActive),
  })).filter(section => section.items.length);
  if (activeCharacter) listSections.unshift({ type: 'current', series: '', items: [activeCharacter] });

  if (!listSections.length) {
    state.charPagination = null;
    shell.elBody.innerHTML = `<div class="snap-empty">${state.characters.length ? '没有匹配的角色卡' : '未读取到酒馆角色卡'}</div>`;
    return;
  }

  const flatRows = [];
  for (const sec of listSections) {
    for (const item of sec.items) flatRows.push({ sec, item });
  }
  const pageSize = normalizePageSize(state.store?.settings?.pageSize);
  const paged = paginateList(flatRows, state.charPage || 1, pageSize);
  state.charPage = paged.page;
  state.charPagination = {
    page: paged.page,
    totalPages: paged.totalPages,
    totalItems: paged.totalItems,
    pageSize,
  };

  const isWideSplit = !state.charBatchMode && !!state.charWideSplit;
  if (isWideSplit) {
    const allItems = [...(activeCharacter ? [activeCharacter] : []), ...view.items.filter(c => !c.isActive)];
    const selectedChar = (state.selectedCharId ? allItems.find(c => c.id === state.selectedCharId) : null) || activeCharacter || null;
    const listHtml = paged.items.map(r => renderCharCardHtml(shell, state, r.item, { inlineExpand: false })).join('');
    const detailThumb = selectedChar?.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(selectedChar.avatar)}` : '';
    const detailHtml = selectedChar ? `
      <aside class="snap-char-detail-pane" aria-label="角色详情">
        <div class="snap-char-detail-head">
          ${renderThumbHtml(detailThumb, selectedChar.name)}
          <div class="snap-item-info">
            <div class="snap-item-title-row">
              <span class="snap-item-name">${escapeHtml(selectedChar.name)}</span>
              ${selectedChar.versionLabel ? `<span class="snap-badge accent">${escapeHtml(selectedChar.versionLabel)}</span>` : ''}
              ${selectedChar.isActive ? '<span class="snap-badge ok">当前对话</span>' : ''}
            </div>
            ${selectedChar.series ? `<div class="snap-note">${escapeHtml(selectedChar.series)}</div>` : ''}
          </div>
          ${!selectedChar.isActive ? `<button type="button" class="snap-btn compact primary" data-char-enter="${escapeHtml(selectedChar.id)}">${ICONS.enterChat}<span>进入聊天</span></button>` : ''}
        </div>
        ${renderCharDetailSectionsHtml(shell, state, selectedChar)}
      </aside>
    ` : '<aside class="snap-char-detail-pane"><div class="snap-empty">点选左侧角色查看详情</div></aside>';
    shell.elBody.innerHTML = `<div class="snap-char-layout is-wide-split"><div class="snap-char-list-pane"><div class="snap-char-shelf-grid">${listHtml}</div></div>${detailHtml}</div>`;
    return;
  }

  const groupedPage = [];
  for (const row of paged.items) {
    let last = groupedPage[groupedPage.length - 1];
    if (!last || last.type !== row.sec.type || last.series !== row.sec.series) {
      last = { type: row.sec.type, series: row.sec.series, totalCount: row.sec.items.length, items: [] };
      groupedPage.push(last);
    }
    last.items.push(row.item);
  }

  shell.elBody.innerHTML = groupedPage.map(sec => {
    if (sec.type === 'current') {
      return sec.items.map(c => renderCharCardHtml(shell, state, c)).join('');
    }
    if (sec.type === 'series') {
      return `
        <div class="snap-series-head">
          <span>${ICONS.layers} ${escapeHtml(sec.series)}</span>
          <span class="snap-badge">${sec.totalCount}</span>
        </div>
        ${sec.items.map(c => renderCharCardHtml(shell, state, c)).join('')}
      `;
    }
    return sec.items.map(c => renderCharCardHtml(shell, state, c)).join('');
  }).join('');
}

export function renderCharTab(shell, state) {
  const activeCharId = state.charInfo?.id || '';
  const view = groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    {
      activeCharId,
      filterTag: state.charTagFilter,
      search: state.charSearch,
      charTags: state.store.charTags,
    },
  );
  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = `
    <div class="snap-tb-row snap-char-tb-row snap-tb-search-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-char-search" spellcheck="false" placeholder="搜索角色、系列或备注…" value="${escapeHtml(state.charSearch)}" />
      </div>
      ${renderTagTools(state, 'char')}
      <details class="snap-more snap-char-tool-menu">
        <summary aria-label="角色工具">${ICONS.more}</summary>
        <div class="snap-more-menu">${renderTagToolMenu(state, 'char')}</div>
      </details>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.charTagFilter === '' ? 'active' : ''}" data-char-filter="">全部 ${view.totalCount}</button>
      <button type="button" class="snap-chip ${state.charTagFilter === '__ungrouped__' ? 'active' : ''}" data-char-filter="__ungrouped__">未分组 ${view.ungroupedCount}</button>
      ${view.allFilterTags.map(tg => `<button type="button" class="snap-chip ${state.charTagFilter === tg ? 'active' : ''}" data-char-filter="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    </div>
  `;
  });

  renderCharBody(shell, state);
}

// =========================
// Tab 3: User Personas (Card List + Multi-Tags + Lock + Undo + Recycle Bin)
// =========================

export function renderPersonaMergeCandidateList(shell, state) {
  const listEl = shell.shadow.getElementById('snap-merge-cand-list');
  if (!listEl) return;
  const m = state.userMerge;
  const q = normalizeText(m.query);
  const pMeta = state.store.personaMeta || {};
  const activeGroupIds = new Set(Array.isArray(m.activeGroupIds) && m.activeGroupIds.includes(m.keepId) ? m.activeGroupIds : []);
  const hitById = computeMergeHitsForKeeper(state.personas, m.keepId);
  const absorbSet = new Set(Array.isArray(m.absorbIds) ? m.absorbIds : []);
  const curId = state.currentPersona?.avatar_id || '';

  const filtered = state.personas.filter(p => {
    if (p.avatar_id === m.keepId) return false;
    if (!q) return true;
    return normalizeText(`${p.name} ${p.title || ''} ${p.description}`).includes(q);
  });
  if (!filtered.length) {
    listEl.innerHTML = '<div class="snap-note">没有匹配的其他分身</div>';
    return;
  }

  const cands = filtered.map((p, idx) => {
    const locked = !!pMeta[p.avatar_id]?.locked;
    const protectedCurrent = p.avatar_id === curId;
    const protectedItem = locked || protectedCurrent;
    const checked = !protectedItem && absorbSet.has(p.avatar_id);
    const inActiveGroup = activeGroupIds.has(p.avatar_id) || !!hitById[p.avatar_id];
    const rank = checked ? 0 : (inActiveGroup ? 1 : 2);
    return { p, idx, locked, protectedCurrent, protectedItem, checked, inActiveGroup, rank };
  }).sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx));

  listEl.innerHTML = cands.map(({ p, locked, protectedCurrent, protectedItem, checked, inActiveGroup }) => {
    const aid = escapeHtml(p.avatar_id);
    const hit = hitById[p.avatar_id] || null;
    const thumb = userAvatarUrl(state, p.avatar_id);
    return `
      <label class="snap-merge-cand-row snap-item-card ${inActiveGroup || checked ? 'is-rec-hit' : ''}" style="${protectedItem ? 'opacity:0.68;' : ''}">
        <input type="checkbox" class="snap-merge-cand-check" data-merge-cand="${aid}" ${checked ? 'checked' : ''} ${protectedItem ? 'disabled' : ''} />
        ${renderThumbHtml(thumb, p.name)}
        <div class="snap-merge-cand-copy">
          <div class="snap-item-title-row">
            <span class="snap-item-name">${escapeHtml(p.name)}</span>
            <span class="snap-badge">${String(p.description || '').length} 字</span>
            ${hit?.label ? `<span class="snap-badge accent">${escapeHtml(hit.label)}</span>` : ''}
            ${locked ? `<span class="snap-badge warn">${ICONS.lock} 已锁定</span>` : ''}
            ${protectedCurrent ? '<span class="snap-badge warn">当前生效</span>' : ''}
          </div>
          <div class="snap-merge-cand-desc">${escapeHtml(makeSnippet(p.description, m.query, 68))}</div>
        </div>
      </label>
    `;
  }).join('');
}

export function renderPersonaCardHtml(shell, state, p) {
  const aid = escapeHtml(p.avatar_id);
  const batchMode = !!state.userBatchMode;
  const checked = batchMode && !!state.userSelectedIds?.has(p.avatar_id);
  const selected = !batchMode && state.selectedPersonaId === p.avatar_id;
  const thumb = userAvatarUrl(state, p.avatar_id);
  const allTags = Array.isArray(state.store.personaTags) ? state.store.personaTags : [];
  const pVersions = state.store.personaVersions[p.avatar_id] || [];
  const deletePromptOpen = state.userConfirmDeleteId === p.avatar_id;

  return `
    <div class="snap-item-card ${p.isActive ? 'is-host-active' : ''} ${p.locked ? 'is-locked' : ''} ${selected ? 'is-browsing' : ''} ${checked ? 'is-selected' : ''}" data-entry-id="user:${aid}" data-anchor-id="user:${aid}">
      <div class="snap-item-head">
        ${batchMode ? `<input type="checkbox" class="snap-batch-card-check" data-user-batch-check="${aid}" ${checked ? 'checked' : ''} aria-label="选择 ${escapeHtml(p.name)}" />` : ''}
        <button type="button" class="snap-item-trigger" data-p-select="${aid}" title="${batchMode ? '点击勾选或取消勾选' : '点击仅预览，不会直接切换酒馆当前 User'}">
          ${renderThumbHtml(thumb, p.name)}
          <div class="snap-item-info">
            <div class="snap-item-title-row">
              <span class="snap-item-name">${escapeHtml(p.name)}</span>
              ${p.title ? `<span class="snap-persona-native-title" title="酒馆原生备注标题：${escapeHtml(p.title)}">· ${escapeHtml(p.title)}</span>` : ''}
              ${p.isActive ? '<span class="snap-badge ok">酒馆当前</span>' : ''}
              ${p.isDefault ? '<span class="snap-badge accent">默认</span>' : ''}
              ${p.isBoundToCurrentChar ? '<span class="snap-badge">绑角色</span>' : ''}
              ${p.isBoundToCurrentChat ? '<span class="snap-badge">绑对话</span>' : ''}
              ${selected && !p.isActive ? '<span class="snap-badge">预览中</span>' : ''}
              ${p.versionCount ? `<span class="snap-badge accent">${p.versionCount} 版</span>` : ''}
            </div>
            ${selected ? '' : `<div class="snap-clamp-2">${escapeHtml(makeSnippet(p.description, state.userSearch, 88))}</div>`}
            ${!selected && p.tags.length ? `
              <div class="snap-tag-row">
                ${p.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}
              </div>
            ` : ''}
          </div>
        </button>
        ${batchMode ? '' : `<div class="snap-item-tools">
          ${selected && !p.isActive ? `<button type="button" class="snap-btn compact primary" data-p-activate="${aid}">${ICONS.check}<span>设为当前</span></button>` : ''}
          <button type="button" class="snap-lock-button ${p.isBoundToCurrentChat ? 'is-locked' : ''}" data-p-lock="${aid}" title="${p.isBoundToCurrentChat ? '取消聊天锁定' : '锁定到当前聊天'}" aria-label="${p.isBoundToCurrentChat ? '取消聊天锁定' : '锁定到当前聊天'}">
            ${p.isBoundToCurrentChat ? ICONS.lock : ICONS.unlock}
          </button>
          ${selected ? `<details class="snap-more">
            <summary aria-label="${escapeHtml(p.name)} 更多操作">${ICONS.more}</summary>
            <div class="snap-more-menu">
              <button type="button" data-p-full-edit="${aid}"><span class="snap-menu-ico" aria-hidden="true">${ICONS.edit}</span><span>完整编辑</span></button>
              ${p.isActive ? `
                <button type="button" id="snap-p-rename-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.edit}</span><span>快速改名</span></button>
                <button type="button" id="snap-p-edit-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.code}</span><span>编辑正文</span></button>
                <button type="button" id="snap-p-savever-btn"><span class="snap-menu-ico" aria-hidden="true">${ICONS.save}</span><span>存为版本</span></button>
                <button type="button" id="snap-p-diff-btn" ${pVersions.length ? '' : 'disabled'}><span class="snap-menu-ico" aria-hidden="true">${ICONS.diff}</span><span>对比版本</span></button>
              ` : `
                <div class="snap-more-sep" role="separator"></div>
                <button type="button" class="danger" data-p-trash-prompt="${aid}" ${p.locked ? 'disabled title="已锁定，请先解锁后再删除"' : ''}>
                  <span class="snap-menu-ico" aria-hidden="true">${ICONS.trash}</span><span>删除此人设</span>
                </button>
              `}
              <div class="snap-more-sep" role="separator"></div>
              <button type="button" data-user-view="merge"><span class="snap-menu-ico" aria-hidden="true">${ICONS.merge}</span><span>整理分身</span></button>
              <button type="button" data-user-view="trash"><span class="snap-menu-ico" aria-hidden="true">${ICONS.archive}</span><span>回收站</span></button>
            </div>
          </details>` : ''}
        </div>`}
      </div>
      ${selected ? `
        <div class="snap-card-expand snap-user-expand">
          <div class="snap-user-meta-bar">
            <span class="snap-user-char-count">${p.title ? `标题: ${escapeHtml(p.title)} · ` : ''}${String(p.description || '').length} 字${p.lorebook ? ` · 世界书: ${escapeHtml(p.lorebook)}` : ''}</span>
            <div class="snap-user-meta-actions">
              <button type="button" class="snap-btn compact snap-user-tool-btn ${state.store?.settings?.tempAvatars?.user?.[p.avatar_id]?.blobKey ? 'active' : ''}" data-p-temp-avatar="${aid}" title="设置或还原当前人设的临时头像（不覆盖原图）">${ICONS.camera}<span>临时头像</span></button>
              <button type="button" class="snap-btn compact soft snap-user-tool-btn" data-p-full-edit="${aid}">${ICONS.edit}<span>完整编辑</span></button>
            </div>
          </div>
          ${deletePromptOpen ? `
            <div class="snap-strip is-danger snap-confirm-box">
              <span>确定要从酒馆删除人设「<strong>${escapeHtml(p.name)}</strong>」吗？删除后会先备份至插件回收站，再从酒馆原生列表移除。</span>
              <div class="snap-row-nowrap">
                <button type="button" class="snap-btn compact" data-p-trash-cancel="${aid}">取消</button>
                <button type="button" class="snap-btn compact danger armed" data-p-trash="${aid}">确认从酒馆删除</button>
              </div>
            </div>
          ` : ''}
          ${!(p.isActive && state.userInlineEditor === 'body') ? `<pre class="snap-pre snap-user-preview-pre">${escapeHtml(p.description || '这个 User 还没有正文')}</pre>` : ''}

          ${p.isActive && state.userInlineEditor === 'rename' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <input type="text" class="snap-input" id="snap-p-rename-input" spellcheck="false" value="${escapeHtml(p.name)}" placeholder="输入新名字…" />
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-p-rename-save">保存名字</button>
              </div>
            </div>
          ` : p.isActive && state.userInlineEditor === 'body' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <textarea class="snap-textarea" id="snap-p-body-input" spellcheck="false">${escapeHtml(p.description || '')}</textarea>
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-p-body-save">保存正文</button>
              </div>
            </div>
          ` : p.isActive && state.userInlineEditor === 'savever' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <input type="text" class="snap-input" id="snap-pv-new-name" spellcheck="false" placeholder="版本名（选填，留空自动命名）" />
              <input type="text" class="snap-input" id="snap-pv-new-dn" spellcheck="false" value="${escapeHtml(p.name)}" placeholder="切换时 User 名（可选）" />
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-pv-create-save">存为版本</button>
              </div>
            </div>
          ` : ''}

          ${allTags.length ? `
            <div class="snap-tag-row">
              <span class="snap-note">标签：</span>
              ${allTags.map(tg => {
                const has = p.tags.includes(tg);
                return `<button type="button" class="snap-chip ${has ? 'active' : ''}" data-p-id="${aid}" data-p-toggle-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`;
              }).join('')}
            </div>
          ` : ''}

          ${p.isActive && (pVersions.length || state.lastPersonaOverwriteUndo?.avatarId === p.avatar_id) ? `
            <details class="snap-details" ${state.expandedPvIds.size || state.lastPersonaOverwriteUndo?.avatarId === p.avatar_id ? 'open' : ''}>
              <summary class="snap-pv-summary">
                <span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span>
                <span>内部版本 (${pVersions.length})</span>
                ${state.lastPersonaOverwriteUndo?.avatarId === p.avatar_id ? `<button type="button" class="snap-btn compact soft" data-p-undo-overwrite="${aid}" style="margin-left:auto;" title="撤销上次内部版本覆盖">${ICONS.undo}<span>撤销上次覆盖</span></button>` : ''}
              </summary>
              <div class="snap-entry-list">
                ${pVersions.map(v => {
                  const vid = escapeHtml(v.id);
                  const isCurVer = String(v.description || '') === String(p.description || '') && (!v.displayName || v.displayName === p.name);
                  const expanded = state.expandedPvIds.has(v.id);
                  const delArmed = shell.isConfirmArmed(`pv-del:${v.id}`);
                  return `
                    <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}">
                      <div class="snap-entry-row ${isCurVer ? 'is-on' : ''}">
                        <button type="button" class="snap-entry-main" data-pv-toggle-open="${vid}">
                          <span class="snap-entry-chev">${ICONS.chevron}</span>
                          <div class="snap-entry-text">
                            <div class="snap-entry-name">${escapeHtml(v.name)} ${isCurVer ? '<span class="snap-badge accent">使用中</span>' : ''}</div>
                            <div class="snap-entry-preview">${escapeHtml(makeSnippet(v.description, '', 52))}</div>
                          </div>
                        </button>
                        <button type="button" class="snap-btn compact ${isCurVer ? '' : 'soft'}" data-pv-apply="${vid}" ${isCurVer ? 'disabled' : ''}>${isCurVer ? '当前' : '切换'}</button>
                      </div>
                      ${expanded ? `
                        <div class="snap-inline-panel">
                          <input type="text" class="snap-input" spellcheck="false" data-pv-name="${vid}" value="${escapeHtml(v.name)}" placeholder="版本名" />
                          <input type="text" class="snap-input" spellcheck="false" data-pv-dn="${vid}" value="${escapeHtml(v.displayName || '')}" placeholder="切换时 User 名字" />
                          <textarea class="snap-textarea" spellcheck="false" data-pv-desc="${vid}">${escapeHtml(v.description || '')}</textarea>
                          <div class="snap-inline-foot">
                            <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" data-pv-del="${vid}" style="margin-right:auto;">${delArmed ? '确认删除' : '删除版本'}</button>
                            <button type="button" class="snap-btn compact" data-pv-release="${vid}">应用到酒馆</button>
                            <button type="button" class="snap-btn compact soft" data-pv-save="${vid}">保存</button>
                          </div>
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </details>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderUserBody(shell, state) {
  withPreservedScroll(shell.elBody, () => renderUserBodyInner(shell, state));
  if (shell.elFooter) renderCardFooter(shell, state, 'user');
}

function renderUserBodyInner(shell, state) {
  const curP = state.currentPersona;
  const activeId = curP?.avatar_id || '';
  const pMeta = state.store.personaMeta || {};
  const trash = Array.isArray(state.store.personaTrash) ? state.store.personaTrash : [];
  const dupGroups = getPersonaDuplicateGroups(state.personas);
  const items = filterAndSortPersonas(state.personas, pMeta, {
    activeAvatarId: activeId,
    tag: state.userTagFilter,
    search: state.userSearch,
    personaVersions: state.store.personaVersions,
  });

  let html = '';

  // Recycle Bin view
  if (state.userView === 'trash') {
    if (!trash.length) {
      html += '<div class="snap-empty">回收站为空。移出或清理未锁定的 User 会先存放在这里，随时可恢复。</div>';
    } else {
      html += trash.map(it => {
        const tid = escapeHtml(it.id);
        const purgeArmed = shell.isConfirmArmed(`trash-purge:${it.id}`);
        return `
          <div class="snap-item-card">
            <div class="snap-item-head">
              ${renderThumbHtml('', it.name)}
              <div class="snap-item-info">
                <div class="snap-item-title-row">
                  <span class="snap-item-name">${escapeHtml(it.name)}</span>
                  <span class="snap-badge">${formatTimeShort(it.deletedAt)}</span>
                </div>
                <div class="snap-clamp-2">${escapeHtml(makeSnippet(it.description, '', 76))}</div>
                ${it.tags?.length ? `<div class="snap-tag-row">${it.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}</div>` : ''}
              </div>
            </div>
            <div class="snap-row">
              <button type="button" class="snap-btn compact soft" data-trash-restore="${tid}">${ICONS.undo}<span>还原到酒馆</span></button>
              <button type="button" class="snap-btn compact danger ${purgeArmed ? 'armed' : ''}" data-trash-purge="${tid}">${purgeArmed ? '确认永久删除' : '永久删除'}</button>
            </div>
          </div>
        `;
      }).join('');
    }
    shell.elBody.innerHTML = html;
    return;
  }

  // Merge proliferated personas view (respects locked personas & deletes to Recycle Bin)
  if (state.userView === 'merge' && curP) {
    const m = state.userMerge;
    const keepId = m.keepId || state.selectedPersonaId || curP.avatar_id;
    m.keepId = keepId;
    const keepObj = state.personas.find(p => p.avatar_id === keepId);
    const activeGroup = dupGroups.find(g => g.key === m.activeGroupKey && (g.items || []).some(it => it.avatar_id === keepId)) || null;
    if (!activeGroup) {
      m.activeGroupKey = '';
      m.activeGroupIds = [];
      m.activeGroupHits = {};
    }
    const existing = keepObj ? (state.store.personaVersions[keepObj.avatar_id] || []) : [];
    const safeAbsorbIds = m.absorbIds.filter(id => !pMeta[id]?.locked && id !== curP.avatar_id && id !== keepId);
    m.absorbIds = safeAbsorbIds;
    const plan = buildPersonaMergePlan(state.personas, keepId, safeAbsorbIds, existing);
    const orphans = Array.isArray(m.orphanAvatars) ? m.orphanAvatars : [];
    const cleanArmed = shell.isConfirmArmed('clean-orphans');
    const mergeArmed = shell.isConfirmArmed('persona-merge-run');

    html += `
      ${state.lastPersonaMergeUndo ? '<div class="snap-strip"><button type="button" class="snap-btn compact soft" id="snap-merge-undo-btn">撤销上次整理</button></div>' : ''}
      ${orphans.length ? `
        <div class="snap-strip is-warn">
          <span>检测到 ${orphans.length} 个未命名残留头像</span>
          <button type="button" class="snap-btn compact danger ${cleanArmed ? 'armed' : ''}" id="snap-clean-orphans-btn">${cleanArmed ? '确认清理' : '清理'}</button>
        </div>
      ` : ''}
      ${dupGroups.length ? `
        <div class="snap-card">
          <div class="snap-section-title">快捷发现：全库疑似分身组</div>
          <div class="snap-note" style="margin-top:-2px;">点选任意一组，自动切到该主人设并勾选同组分身</div>
          <div class="snap-chip-strip">
            ${dupGroups.map((g, i) => `<button type="button" class="snap-chip ${activeGroup?.key === g.key ? 'active' : ''}" data-merge-group="${i}">${escapeHtml(g.chipLabel || g.baseName)} (${g.items.length})</button>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="snap-card">
        <div class="snap-section-title">1. 选择保留的主人设</div>
        ${renderGlassSelectTrigger({
          id: 'snap-merge-keep-btn',
          valueLabel: keepObj?.name || '',
          subtitle: keepObj ? `${String(keepObj.description || '').length} 字` : '',
          avatarUrl: keepObj ? userAvatarUrl(state, keepObj.avatar_id) : '',
          initial: keepObj ? avatarInitial(keepObj.name) : '',
          placeholder: '选择保留的主人设…',
        })}
      </div>
      <div class="snap-card">
        <div class="snap-section-title">2. 勾选要合并进版本库的人设</div>
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-merge-search" spellcheck="false" placeholder="筛选人设…" value="${escapeHtml(m.query || '')}" />
        </div>
        <div class="snap-scroll-list" id="snap-merge-cand-list"></div>
      </div>
      <div class="snap-card">
        <div class="snap-section-title">3. 确认整理方案</div>
        <div id="snap-merge-plan-list">${plan.candidates.length
          ? `<div class="snap-note" style="font-weight:500;color:var(--snap-ink);">将以下 ${plan.candidates.length} 个分身收纳进「${escapeHtml(keepObj?.name || '当前主人设')}」的版本库：</div>`
            + plan.candidates.map(c => `<div class="snap-note">• 「${escapeHtml(c.name)}」→ 内部版本「${escapeHtml(c.versionName)}」</div>`).join('')
          : '<div class="snap-note">请先勾选至少 1 个待合并人设（已锁定到聊天的人设暂不可合并）</div>'}</div>
        <label class="snap-check-item">
          <input type="checkbox" id="snap-merge-del-old" ${m.deleteOld ? 'checked' : ''} />
          <span>收纳后移入回收站</span>
        </label>
        <button type="button" class="snap-btn ${mergeArmed ? 'danger armed' : 'primary'}" id="snap-merge-run-btn" ${plan.candidates.length ? '' : 'disabled'}>
          ${mergeArmed ? `再点确认收纳 ${plan.candidates.length} 个分身` : `收纳 ${plan.candidates.length} 个分身`}
        </button>
      </div>
    `;
    shell.elBody.innerHTML = html;
    renderPersonaMergeCandidateList(shell, state);
    return;
  }

  // Main Card List View
  if (!items.length) {
    state.userPagination = null;
    shell.elBody.innerHTML = `<div class="snap-empty">${state.personas.length ? '没有匹配的 User 人设' : '未读取到酒馆 User 人设'}</div>`;
    return;
  }

  const pageSize = normalizePageSize(state.store?.settings?.userPageSize ?? 10, 10);
  const paged = paginateList(items, state.userPage || 1, pageSize);
  state.userPage = paged.page;
  state.userPagination = {
    page: paged.page,
    totalPages: paged.totalPages,
    totalItems: paged.totalItems,
    pageSize,
  };
  shell.elBody.innerHTML = paged.items.map(p => renderPersonaCardHtml(shell, state, p)).join('');
}

export function renderUserTab(shell, state) {
  const curP = state.currentPersona;
  const activeId = curP?.avatar_id || '';
  const allTags = Array.isArray(state.store.personaTags) ? state.store.personaTags : [];
  const pMeta = state.store.personaMeta || {};
  const trash = Array.isArray(state.store.personaTrash) ? state.store.personaTrash : [];
  const trashEmptyArmed = shell.isConfirmArmed('trash-empty-all');
  const dupGroups = getPersonaDuplicateGroups(state.personas);
  const uncatCount = state.personas.filter(p => !(pMeta[p.avatar_id]?.tags?.length)).length;
  const items = filterAndSortPersonas(state.personas, pMeta, {
    activeAvatarId: activeId,
    tag: state.userTagFilter,
    search: state.userSearch,
    personaVersions: state.store.personaVersions,
  });
  const selectedCardVisible = !state.userBatchMode && state.userView === 'main' && items.some(p => p.avatar_id === state.selectedPersonaId);

  if (shell.elFooter) renderCardBatchFooter(shell, state, 'user');
  const showToolbar = state.userView === 'main' || (state.userView === 'trash' && trash.length > 0);
  if (shell.elToolbar) shell.elToolbar.hidden = !showToolbar;
  withPreservedHorizontalScroll(shell.elToolbar, () => {
    shell.elToolbar.innerHTML = state.userView === 'main' ? `
    <div class="snap-tb-row snap-tb-search-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-user-search" spellcheck="false" placeholder="搜索 User 名称、标签或简介正文…" value="${escapeHtml(state.userSearch)}" />
      </div>
      <button type="button" class="snap-chip snap-card-inline-tool" id="snap-user-create-btn" title="新建酒馆原生 User 人设">${ICONS.plus}<span>新建</span></button>
      ${renderTagTools(state, 'user')}
      <details class="snap-more">
        <summary aria-label="User 更多操作">${ICONS.more}</summary>
        <div class="snap-more-menu">
          ${renderTagToolMenu(state, 'user')}
          <div class="snap-more-sep snap-card-narrow-tools"></div>
          <button type="button" data-user-view="merge"><span class="snap-menu-ico" aria-hidden="true">${ICONS.merge}</span><span>整理分身${dupGroups.length ? ` · ${dupGroups.length}` : ''}</span></button>
          <button type="button" data-user-view="trash"><span class="snap-menu-ico" aria-hidden="true">${ICONS.archive}</span><span>回收站 · ${trash.length}</span></button>
        </div>
      </details>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === '' ? 'active' : ''}" data-user-tag="">全部 ${state.personas.length}</button>
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === '__uncategorized__' ? 'active' : ''}" data-user-tag="__uncategorized__">未分类 ${uncatCount}</button>
      ${allTags.map(tg => {
        const cnt = state.personas.filter(p => Array.isArray(pMeta[p.avatar_id]?.tags) && pMeta[p.avatar_id].tags.includes(tg)).length;
        return `<button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === tg ? 'active' : ''}" data-user-tag="${escapeHtml(tg)}">${escapeHtml(tg)}${cnt ? ` ${cnt}` : ''}</button>`;
      }).join('')}
    </div>
  ` : (state.userView === 'trash' && trash.length ? `
    <div class="snap-tb-row" style="justify-content:flex-end;">
      <button type="button" class="snap-btn compact danger ${trashEmptyArmed ? 'armed' : ''}" id="snap-trash-empty-btn">${trashEmptyArmed ? '确认清空回收站' : '清空回收站'}</button>
    </div>
  ` : '');
  });

  renderUserBody(shell, state);
}

// =========================
