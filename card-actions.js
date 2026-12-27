import { generateAutoSchemeName } from './local-entry-schemes.js';
import { createActionGate } from './action-gate.js';
import { applyGreetingLoreSchemeLive, formatGreetingForPreview } from './api.js';
import { buildGreetingLoreIndex, computeGreetingLorePatch } from './greeting-lore-scheme.js';
import { applyBatchTagsToMeta, escapeHtml, formatUserError, needsLazyCharacterFetch, resolveCharacterDescriptionText, resolveMergeGroupForKeeper, sanitizeTagList, uid } from './core.js';
import { formatGreetingPreviewSync, buildGreetingCacheKey } from './greeting-preview.js';
import {
  createCharVersionEntry,
  deleteCharVersionEntry,
  detectCharNativeConflict,
  ensureDefaultCharVersion,
  updateCharVersionEntry,
} from './char-versions.js';
import {
  getVisibleCharIds,
  getVisiblePersonaIds,
  renderCardBatchFooter,
  renderCharBody,
  renderCharPreviewZoneHtml,
  renderCharTab,
  renderPersonaMergeCandidateList,
  renderSingleCharCardById,
  renderSinglePersonaCardById,
  renderUserBody,
  renderUserTab,
} from './card-tabs.js';
import { renderHeader } from './tabs.js';
import { ICONS } from './drawer.js';
import { createPersonaEditorSubpageData } from './persona-editor-subpage.js';
import { createPersonaSubpageData } from './persona-create-subpage.js';
import { deleteTrashAvatar, loadTrashAvatar, saveTrashAvatar } from './persona-trash-assets.js';
import { togglePersonaCardSelection } from './persona-card-selection.js';
import { bindImeSearchRoot } from './ime-search.js';
import { preserveAboveViewportHeight, preserveScrollPosition } from './scroll-preserve.js';
import { buildPersonaSelectorItems, buildSnapshotSelectorItems } from './selector-model.js';
import {
  detectCharacterSeriesCandidates,
  findRelatedCandidatesForChar,
  parseCharacterSeriesHint,
} from './char-series-detect.js';

export function createCardTabState() {
  return {
    selectedCharId: '',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charSwitchApplySnap: false,
    charGreetingIdx: {},
    charGreetingMode: {},
    charGreetingRenderedCache: {},
    charDescEditingId: '',
    charDescDraft: '',
    charDescSaveNewOpen: false,
    charSectionOpen: {},
    charDetailsLoading: new Set(),
    charDetailsLoaded: new Set(),
    charWideSplit: false,
    charPagination: null,
    userPagination: null,
    expandedCharVerIds: new Set(),
    charVerCreatingId: '',
    charVerConflict: null,
    charBatchMode: false,
    charSelectedIds: new Set(),
    charBatchPopover: '',
    charBatchDraftTags: new Set(),

    selectedPersonaId: '',
    userTagFilter: '',
    userCreatingTag: false,
    userView: 'main',
    userInlineEditor: '',
    userConfirmDeleteId: '',
    userSearch: '',
    userBatchMode: false,
    userSelectedIds: new Set(),
    userBatchPopover: '',
    userBatchDraftTags: new Set(),

    avatarCacheBust: {},
    expandedPvIds: new Set(),
    userDiff: { leftId: '', rightId: '' },
    userMerge: { keepId: '', absorbIds: [], query: '', deleteOld: true, orphanAvatars: [] },
    lastPersonaMergeUndo: null,
    lastPersonaOverwriteUndo: null,
    lastCharOverwriteUndo: null,
    charAutoExpandedOnce: false,
    userAutoExpandedOnce: false,
    ignoredSeriesHints: {},
  };
}

function toggleTag(list, tag) {
  const tags = Array.isArray(list) ? list : [];
  return tags.includes(tag) ? tags.filter(item => item !== tag) : sanitizeTagList([...tags, tag], 20, 24);
}

function setPersonaTags(state, avatarId, tags) {
  const old = state.store.personaMeta[avatarId] || {};
  const clean = sanitizeTagList(tags, 20, 24);
  if (!clean.length && !old.locked) delete state.store.personaMeta[avatarId];
  else state.store.personaMeta[avatarId] = { ...old, tags: clean };
}

export async function movePersonaToTrash(state, persona, services) {
  const avatarId = String(persona?.avatar_id || '');
  if (!avatarId) throw new Error('找不到该 User');
  if (state.store.personaMeta[avatarId]?.locked) throw new Error('这个 User 已锁定，请先解锁');
  if (avatarId === state.currentPersona?.avatar_id) throw new Error('当前生效的 User 暂不能移入回收站');

  const avatarBlob = await services.Host.fetchPersonaAvatarBlob(avatarId);
  if (!avatarBlob) throw new Error('无法读取头像，已取消清理以保留可恢复性');
  await saveTrashAvatar(avatarId, avatarBlob);

  const entry = {
    id: uid('ptrash'),
    avatarId,
    name: String(persona.name || '未命名 User'),
    description: String(persona.description || ''),
    lorebook: String(persona.lorebook || ''),
    tags: [...(state.store.personaMeta[avatarId]?.tags || [])],
    deletedAt: Date.now(),
  };
  state.store.personaTrash.unshift(entry);
  services.persistStore(state.store);
  try {
    await services.Host.deletePersonaById(avatarId);
  } catch (error) {
    state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== entry.id);
    services.persistStore(state.store);
    await deleteTrashAvatar(avatarId).catch(err => console.warn('[Chrono] 回滚头像失败', err));
    throw error;
  }
  if (state.userMerge) {
    if (state.userMerge.keepId === avatarId) state.userMerge.keepId = '';
    state.userMerge.absorbIds = (state.userMerge.absorbIds || []).filter(id => id !== avatarId);
  }
  return { entry, avatarBlob };
}

export async function restorePersonaFromTrash(state, entry, services) {
  const avatarBlob = await loadTrashAvatar(entry.avatarId);
  if (!avatarBlob) throw new Error('回收站头像备份缺失，未执行恢复');
  const restoredId = await services.Host.createNativePersona({
    name: entry.name,
    description: entry.description,
    lorebook: entry.lorebook,
    avatarBlob,
    suggestedAvatarId: entry.avatarId,
  });
  if (restoredId && restoredId !== entry.avatarId) {
    const meta = state.store.personaMeta[entry.avatarId];
    const versions = state.store.personaVersions[entry.avatarId];
    if (meta) state.store.personaMeta[restoredId] = meta;
    else if (entry.tags.length) state.store.personaMeta[restoredId] = { tags: [...entry.tags], locked: false };
    if (versions) state.store.personaVersions[restoredId] = versions;
    delete state.store.personaMeta[entry.avatarId];
    delete state.store.personaVersions[entry.avatarId];
  } else if (entry.tags.length && !state.store.personaMeta[entry.avatarId]) {
    state.store.personaMeta[entry.avatarId] = { tags: [...entry.tags], locked: false };
  }
  state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== entry.id);
  services.persistStore(state.store);
  await deleteTrashAvatar(entry.avatarId);
  return restoredId || entry.avatarId;
}

function getSelectedPersona(state, avatarId) {
  return state.personas.find(persona => persona.avatar_id === avatarId) || null;
}

function activeBatchMode(state) {
  if (state.tab === 'char' && state.charBatchMode) return 'char';
  if (state.tab === 'user' && state.userView === 'main' && state.userBatchMode) return 'user';
  return '';
}

function syncBatchSelectionInPlace(shell, state, mode, changedId = null) {
  const isChar = mode === 'char';
  const selected = isChar ? state.charSelectedIds : state.userSelectedIds;
  const checkAttr = isChar ? 'data-char-batch-check' : 'data-user-batch-check';
  const barRow = shell.elFooter?.querySelector?.('.snap-batch-bar-row');
  if (!barRow) return false;

  const updateCheckbox = cb => {
    const id = cb.getAttribute(checkAttr);
    const isChecked = selected.has(id);
    if (cb.checked !== isChecked) cb.checked = isChecked;
    const card = cb.closest?.('.snap-item-card');
    if (card) card.classList.toggle('is-selected', isChecked);
  };

  if (changedId !== null) {
    for (const cb of shell.elBody.querySelectorAll(`input[${checkAttr}]`)) {
      if (cb.getAttribute(checkAttr) === changedId) {
        updateCheckbox(cb);
        break;
      }
    }
  } else {
    shell.elBody.querySelectorAll(`input[${checkAttr}]`).forEach(updateCheckbox);
  }

  const selCount = selected.size;
  const countEl = barRow.querySelector('.snap-batch-count strong');
  if (countEl) countEl.textContent = String(selCount);
  const visible = isChar ? getVisibleCharIds(state) : getVisiblePersonaIds(state);
  const allSel = visible.length > 0 && visible.every(id => selected.has(id));
  const selAllBtn = barRow.querySelector('#snap-batch-select-all');
  if (selAllBtn) selAllBtn.textContent = allSel ? '取消全选' : '全选';
  const addBtn = barRow.querySelector('#snap-batch-open-add');
  const remBtn = barRow.querySelector('#snap-batch-open-remove');
  if (addBtn) addBtn.disabled = !selCount;
  if (remBtn) remBtn.disabled = !selCount;

  const pop = isChar ? (state.charBatchPopover || '') : (state.userBatchPopover || '');
  if (pop) renderCardBatchFooter(shell, state, mode);
  return true;
}

export function bindCardTabEvents(shell, state, services, signal) {
  const cardGate = createActionGate();
  const bindingGate = createActionGate();
  const { Host, applySnapshotLive, persistStore, refreshAll, syncNativePersonaBar, glassSelector } = services;

  // Global sandboxed greeting iframe height sync (verified by ev.source === iframe.contentWindow).
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', ev => {
      const data = ev?.data;
      if (!data || data.type !== 'curio-greet-iframe-height') return;
      if (typeof data.frameId !== 'string' || !data.frameId || !Number.isFinite(data.height)) return;
      const safeId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(data.frameId)
        : data.frameId.replace(/"/g, '\"');
      const iframe = shell.shadow?.querySelector?.(`iframe.snap-greet-iframe[data-curio-frame-id="${safeId}"]`);
      if (!iframe || ev.source !== iframe.contentWindow) return;
      const nextH = Math.max(80, Math.min(2400, Math.ceil(data.height) + 4));
      iframe.style.height = `${nextH}px`;
    }, { signal });
  }

  // IME-safe non-destructive search binding: updates ONLY the list body, never the toolbar/<input>.
  const toolbarSearchCtrl = bindImeSearchRoot(shell.elToolbar, {
    debounceMs: 120,
    signal,
    matchInput: el => el?.id === 'snap-user-search' || el?.id === 'snap-char-search',
    onFilter: (el, val) => {
      if (el.id === 'snap-user-search') {
        state.userSearch = val;
        state.userPage = 1;
        renderUserBody(shell, state);
        if (state.userBatchMode) renderCardBatchFooter(shell, state, 'user');
      } else if (el.id === 'snap-char-search') {
        state.charSearch = val;
        state.charPage = 1;
        renderCharBody(shell, state);
        if (state.charBatchMode) renderCardBatchFooter(shell, state, 'char');
      }
    },
  });

  bindImeSearchRoot(shell.elBody, {
    debounceMs: 120,
    signal,
    matchInput: el => el?.id === 'snap-merge-search',
    onFilter: (_el, val) => {
      state.userMerge.query = val;
      renderPersonaMergeCandidateList(shell, state);
    },
  });

  function ensureCharSectionOpen(charId, section) {
    if (!charId || !section) return;
    if (!state.charSectionOpen || typeof state.charSectionOpen !== 'object') state.charSectionOpen = {};
    state.charSectionOpen[`${charId}:${section}`] = true;
  }

  function renderCharBodyPreservingScroll(triggerEl = null) {
    preserveScrollPosition(triggerEl || shell.elBody, () => renderCharBody(shell, state), {
      root: shell.shadow || shell.elBody,
    });
    const body = shell.elBody;
    const lockedTop = body?.scrollTop ?? 0;
    if (body && lockedTop > 0 && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (body.scrollTop === 0 && lockedTop > 0) body.scrollTop = lockedTop;
      });
    }
  }

  function resolveGreetingUserName() {
    return String(state.currentPersona?.name || Host.getCurrentPersona?.()?.name || '').trim();
  }

  async function ensureGreetingRendered(charId, idx, rawText, charName) {
    const userName = resolveGreetingUserName();
    const key = buildGreetingCacheKey(charId, idx, userName);
    if (state.charGreetingRenderedCache?.[key]) return state.charGreetingRenderedCache[key];
    const html = await formatGreetingForPreview(rawText, charName, { charId, userName });
    state.charGreetingRenderedCache = { ...(state.charGreetingRenderedCache || {}), [key]: html };
    return html;
  }

  function openGreetingZoomModal(charId) {
    const c = (state.characters || []).find(item => item.id === charId);
    const details = (typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(charId) : Host.getCharacterDetails?.(charId)) || c?.details;
    if (!details) return;
    const greetings = [details.firstMes, ...(Array.isArray(details.alternateGreetings) ? details.alternateGreetings : [])]
      .filter((g, i) => i === 0 ? true : String(g || '').trim().length > 0);
    if (!greetings.length) return;
    let curIdx = Math.min(Math.max(0, Number(state.charGreetingIdx?.[charId]) || 0), greetings.length - 1);
    let mode = state.charGreetingMode?.[charId] === 'rendered' ? 'rendered' : 'raw';

    state.closeZoom?.();
    const overlay = document.createElement('div');
    overlay.className = 'snap-greet-zoom-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', '开场白放大阅读');

    let drawing = false;
    let renderSeq = 0;
    let unregister;
    const dismiss = () => {
      if (state.closeZoom !== dismiss) return;
      state.closeZoom = undefined;
      renderSeq++;
      try { unregister?.(); } finally { overlay.remove(); }
    };
    state.closeZoom = dismiss;
    unregister = shell.registerOverlay?.(dismiss);
    const draw = async () => {
      const seq = ++renderSeq;
      const drawIdx = curIdx;
      const drawMode = mode;
      const raw = greetings[drawIdx] || '';
      const userName = resolveGreetingUserName();
      const cacheKey = buildGreetingCacheKey(charId, drawIdx, userName);
      const rendered = drawMode === 'rendered'
        ? (state.charGreetingRenderedCache?.[cacheKey] || formatGreetingPreviewSync(raw, { charName: c?.name || '', userName }))
        : '';
      overlay.innerHTML = `
        <div class="snap-greet-zoom-sheet">
          <div class="snap-greet-zoom-head">
            <strong class="snap-greet-zoom-title" title="${escapeHtml(c?.name || '')}">开场白 ${drawIdx + 1}/${greetings.length}</strong>
            <div class="snap-row" style="gap:5px;flex-wrap:nowrap;">
              <div class="snap-seg" data-seg-id="greet-mode" role="group" aria-label="预览模式">
                <button type="button" class="snap-seg-btn ${drawMode === 'raw' ? 'active' : ''}" data-gz-mode="raw" aria-pressed="${drawMode === 'raw' ? 'true' : 'false'}">原文</button>
                <button type="button" class="snap-seg-btn ${drawMode === 'rendered' ? 'active' : ''}" data-gz-mode="rendered" aria-pressed="${drawMode === 'rendered' ? 'true' : 'false'}">渲染</button>
              </div>
              <button type="button" class="snap-btn compact" data-gz-copy="1">复制</button>
              <button type="button" class="snap-icon-btn" data-gz-close="1" aria-label="关闭">${ICONS.close}</button>
            </div>
          </div>
          ${greetings.length > 1 ? `
            <div class="snap-char-greet-tabs snap-greet-zoom-tabs">
              ${greetings.map((_, i) => `<button type="button" class="snap-chip snap-char-greet-pill ${i === drawIdx ? 'active' : ''}" data-gz-idx="${i}">${i + 1}</button>`).join('')}
            </div>
          ` : ''}
          <div class="snap-greet-zoom-body">
            ${drawMode === 'rendered'
              ? `<div class="snap-char-greet-rendered is-zoom">${rendered}</div>`
              : `<pre class="snap-pre snap-greet-zoom-pre">${escapeHtml(raw || '空开场白')}</pre>`}
          </div>
        </div>
      `;
      if (drawMode === 'rendered' && !state.charGreetingRenderedCache?.[cacheKey]) {
        const html = await ensureGreetingRendered(charId, drawIdx, raw, c?.name || '');
        if (seq !== renderSeq || mode !== drawMode || curIdx !== drawIdx || !overlay.isConnected) return;
        const bodyEl = overlay.querySelector('.snap-char-greet-rendered');
        if (bodyEl) bodyEl.innerHTML = html;
      }
    };

    const safeDraw = async () => {
      try {
        await draw();
      } catch (err) {
        renderSeq++;
        dismiss();
        console.error('[Chrono] greeting zoom render failed:', err);
        shell.toast('开场白渲染失败', 'error');
      }
    };

    overlay.addEventListener('click', async ev => {
      ev.stopPropagation();
      if (drawing) {
        if (ev.target === overlay || ev.target.closest('[data-gz-close]')) dismiss();
        return;
      }
      drawing = true;
      try {
        const t = ev.target;
        if (t === overlay || t.closest('[data-gz-close]')) {
          dismiss();
          updateCharPreviewZoneInPlace(charId);
          return;
        }
        const modeBtn = t.closest('[data-gz-mode]');
        if (modeBtn) {
          const nextMode = modeBtn.dataset.gzMode === 'rendered' ? 'rendered' : 'raw';
          if (nextMode !== mode) {
            mode = nextMode;
            state.charGreetingMode = { ...(state.charGreetingMode || {}), [charId]: mode };
            await safeDraw();
          }
          return;
        }
        if (t.closest('[data-gz-copy]')) {
          const text = greetings[curIdx] || '';
          try {
            await navigator.clipboard.writeText(text);
            shell.toast('已复制开场白原文', 'success');
          } catch (_) {
            shell.toast('复制失败，请手动选中复制', 'error');
          }
          return;
        }
        const idxBtn = t.closest('[data-gz-idx]');
        if (idxBtn) {
          curIdx = Number(idxBtn.dataset.gzIdx) || 0;
          state.charGreetingIdx = { ...(state.charGreetingIdx || {}), [charId]: curIdx };
          await safeDraw();
        }
      } catch (err) {
        console.error('[Chrono]', err);
        shell.toast?.(`预览开场白失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally { drawing = false; }
    }, { signal });

    shell.elDrawer?.appendChild?.(overlay);
    void safeDraw();
  }

  function updateCharPreviewZoneInPlace(charId) {
    if (state.open === false || state.tab !== 'char' || state.selectedCharId !== charId) return;
    const zone = shell.elBody?.querySelector?.(`[data-char-preview-zone="${CSS.escape ? CSS.escape(charId) : charId}"]`);
    const ch = state.characters.find(c => c.id === charId);
    if (!zone || !ch) return;
    preserveAboveViewportHeight(zone, () => {
      zone.innerHTML = renderCharPreviewZoneHtml(state, ch);
    }, { scrollEl: zone.closest?.('.snap-char-detail-pane') || shell.elBody });
  }

  function maybeFetchCharDetails(charId) {
    if (!charId || typeof Host.fetchFullCharacterDetails !== 'function') return;
    const cur = typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(charId) : Host.getCharacterDetails?.(charId);
    if (!needsLazyCharacterFetch(cur)) return;
    if (state.charDetailsLoaded.has(charId) || state.charDetailsLoading.has(charId)) return;
    state.charDetailsLoading.add(charId);
    Host.fetchFullCharacterDetails(charId)
      .then(() => {
        state.charDetailsLoading.delete(charId);
        state.charDetailsLoaded.add(charId);
        updateCharPreviewZoneInPlace(charId);
      })
      .catch(err => {
        state.charDetailsLoading.delete(charId);
        if (state.open && state.selectedCharId === charId) shell.toast(formatUserError(err, '角色详情加载失败'), 'warning');
      });
  }

  function applySeriesLinkToChars(charIds, seriesName) {
    const cleanSeries = String(seriesName || '').trim().slice(0, 40);
    if (!cleanSeries) return 0;
    let updated = 0;
    for (const id of charIds) {
      const ch = (state.characters || []).find(c => c && c.id === id);
      if (!ch) continue;
      const old = state.store.charMeta[id] || {};
      const existingVer = String(old.versionLabel || '').trim();
      const detectedVer = existingVer || parseCharacterSeriesHint(ch.name).detectedLabel;
      state.store.charMeta[id] = {
        ...old,
        series: cleanSeries,
        ...(detectedVer ? { versionLabel: detectedVer.slice(0, 24) } : {}),
      };
      updated++;
    }
    if (updated > 0) {
      persistStore(state.store);
      syncNativePersonaBar?.();
    }
    return updated;
  }

  function openCharSeriesLinkModal(charId) {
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

    overlay.innerHTML = `
      <div class="snap-greet-zoom-sheet" style="max-height:82vh;display:flex;flex-direction:column;">
        <div class="snap-greet-zoom-head">
          <strong class="snap-greet-zoom-title">关联同系列角色卡</strong>
          <button type="button" class="snap-icon-btn" data-sl-close="1" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div style="padding:10px 14px;display:flex;flex-direction:column;gap:8px;overflow:hidden;flex:1;">
          <label class="snap-field">
            <span>系列名称</span>
            <input type="text" class="snap-input" id="snap-sl-series-name" style="font-size:16px;" spellcheck="false" value="${escapeHtml(defaultSeries)}" placeholder="留空自动使用「${escapeHtml(defaultSeries)}」" />
          </label>
          <div class="snap-input-wrap">
            ${ICONS.search}
            <input type="text" id="snap-sl-search" style="font-size:16px;" spellcheck="false" placeholder="搜索角色名…" />
          </div>
          <div id="snap-sl-list" style="overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:6px;padding-right:2px;"></div>
          <div class="snap-row" style="justify-content:flex-end;gap:8px;padding-top:6px;">
            <button type="button" class="snap-btn compact" data-sl-close="1">取消</button>
            <button type="button" class="snap-btn compact primary" id="snap-sl-confirm">确认关联</button>
          </div>
        </div>
      </div>
    `;

    const listEl = overlay.querySelector('#snap-sl-list');
    let query = '';
    const renderList = () => {
      const q = query.trim().toLowerCase();
      const filtered = q ? others.filter(c => String(c.name || '').toLowerCase().includes(q)) : others;
      listEl.innerHTML = filtered.length ? filtered.map(c => {
        const cidEsc = escapeHtml(c.id);
        const hint = parseCharacterSeriesHint(c.name);
        const curSer = String(state.store.charMeta?.[c.id]?.series || '').trim();
        const isRel = relatedIds.has(c.id);
        return `
          <label class="snap-entry-row" style="cursor:pointer;gap:8px;">
            <input type="checkbox" data-sl-check="${cidEsc}" ${selectedIds.has(c.id) ? 'checked' : ''} />
            <div class="snap-entry-text" style="min-width:0;flex:1;">
              <div class="snap-entry-name">
                <span>${escapeHtml(c.name)}</span>
                ${isRel ? '<span class="snap-badge accent">疑似同系列</span>' : ''}
                ${hint.detectedLabel ? `<span class="snap-badge">${escapeHtml(hint.detectedLabel)}</span>` : ''}
                ${curSer ? `<span class="snap-badge">${escapeHtml(curSer)}</span>` : ''}
              </div>
            </div>
          </label>
        `;
      }).join('') : '<div class="snap-note" style="padding:8px 4px;">没有匹配的角色卡</div>';
    };
    renderList();

    let composing = false;
    const searchInp = overlay.querySelector('#snap-sl-search');
    searchInp?.addEventListener('compositionstart', () => { composing = true; }, { signal });
    searchInp?.addEventListener('compositionend', () => { composing = false; query = searchInp.value || ''; renderList(); }, { signal });
    searchInp?.addEventListener('input', () => { if (!composing) { query = searchInp.value || ''; renderList(); } }, { signal });

    overlay.addEventListener('change', ev => {
      const cb = ev.target?.closest?.('[data-sl-check]');
      if (!cb) return;
      const id = cb.dataset.slCheck;
      if (cb.checked) selectedIds.add(id);
      else selectedIds.delete(id);
    }, { signal });

    overlay.addEventListener('click', ev => {
      ev.stopPropagation();
      const t = ev.target;
      if (t === overlay || t.closest('[data-sl-close]')) {
        dismiss();
        return;
      }
      if (t.closest('#snap-sl-confirm')) {
        const seriesVal = (overlay.querySelector('#snap-sl-series-name')?.value || '').trim() || defaultSeries;
        const targets = [charId, ...Array.from(selectedIds)];
        const cnt = applySeriesLinkToChars(targets, seriesVal);
        dismiss();
        renderCharTab(shell, state);
        shell.toast(`已将 ${cnt} 张角色卡归入系列「${seriesVal}」`, 'success');
      }
    }, { signal });

    shell.elDrawer?.appendChild?.(overlay);
  }

  function openBatchSeriesDetectModal(candidates) {
    state.closeSeriesModal?.();
    const overlay = document.createElement('div');
    overlay.className = 'snap-greet-zoom-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', '批量识别同系列角色卡');

    let unregister;
    const dismiss = () => {
      if (state.closeSeriesModal !== dismiss) return;
      state.closeSeriesModal = undefined;
      try { unregister?.(); } finally { overlay.remove(); }
    };
    state.closeSeriesModal = dismiss;
    unregister = shell.registerOverlay?.(dismiss);

    const groupState = candidates.map((g, idx) => ({
      idx,
      seriesName: g.seriesName,
      enabled: true,
      members: g.members.map(m => ({ ...m, checked: true })),
    }));

    overlay.innerHTML = `
      <div class="snap-greet-zoom-sheet" style="max-height:82vh;display:flex;flex-direction:column;">
        <div class="snap-greet-zoom-head">
          <strong class="snap-greet-zoom-title">识别同系列角色卡（${groupState.length} 组）</strong>
          <button type="button" class="snap-icon-btn" data-bsd-close="1" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div style="padding:10px 14px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;flex:1;">
          ${groupState.map(g => `
            <div class="snap-card" data-bsd-group="${g.idx}" style="margin:0;display:flex;flex-direction:column;gap:6px;">
              <div class="snap-row" style="gap:8px;align-items:center;">
                <input type="checkbox" data-bsd-group-check="${g.idx}" checked aria-label="启用此系列分组" />
                <input type="text" class="snap-input" data-bsd-group-name="${g.idx}" style="font-size:16px;flex:1;" spellcheck="false" value="${escapeHtml(g.seriesName)}" placeholder="系列名" />
              </div>
              <div class="snap-entry-list">
                ${g.members.map(m => `
                  <label class="snap-entry-row" style="cursor:pointer;gap:8px;">
                    <input type="checkbox" data-bsd-member-check="${g.idx}::${escapeHtml(m.id)}" checked />
                    <div class="snap-entry-text">
                      <div class="snap-entry-name">
                        <span>${escapeHtml(m.name)}</span>
                        ${m.suggestedLabel ? `<span class="snap-badge accent">${escapeHtml(m.suggestedLabel)}</span>` : ''}
                      </div>
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
        <div class="snap-row" style="justify-content:flex-end;gap:8px;padding:10px 14px;">
          <button type="button" class="snap-btn compact" data-bsd-close="1">取消</button>
          <button type="button" class="snap-btn compact primary" id="snap-bsd-confirm">一键归组</button>
        </div>
      </div>
    `;

    overlay.addEventListener('change', ev => {
      const grpChk = ev.target?.closest?.('[data-bsd-group-check]');
      if (grpChk) {
        const gIdx = Number(grpChk.dataset.bsdGroupCheck);
        const g = groupState[gIdx];
        if (g) {
          g.enabled = !!grpChk.checked;
          g.members.forEach(m => { m.checked = g.enabled; });
          overlay.querySelectorAll(`[data-bsd-member-check^="${gIdx}::"]`).forEach(cb => { cb.checked = g.enabled; });
        }
        return;
      }
      const memChk = ev.target?.closest?.('[data-bsd-member-check]');
      if (memChk) {
        const [gIdxStr, ...idParts] = memChk.dataset.bsdMemberCheck.split('::');
        const g = groupState[Number(gIdxStr)];
        const m = g?.members.find(x => x.id === idParts.join('::'));
        if (m) m.checked = !!memChk.checked;
      }
    }, { signal });

    overlay.addEventListener('input', ev => {
      const inp = ev.target?.closest?.('[data-bsd-group-name]');
      if (!inp) return;
      const g = groupState[Number(inp.dataset.bsdGroupName)];
      if (g) g.seriesName = inp.value;
    }, { signal });

    overlay.addEventListener('click', ev => {
      ev.stopPropagation();
      const t = ev.target;
      if (t === overlay || t.closest('[data-bsd-close]')) {
        dismiss();
        return;
      }
      if (t.closest('#snap-bsd-confirm')) {
        let totalCards = 0;
        let totalGroups = 0;
        for (const g of groupState) {
          const pickedIds = g.members.filter(m => m.checked).map(m => m.id);
          const sName = String(g.seriesName || '').trim();
          if (pickedIds.length >= 2 && sName) {
            totalCards += applySeriesLinkToChars(pickedIds, sName);
            totalGroups++;
          }
        }
        dismiss();
        if (totalGroups > 0) {
          renderCharTab(shell, state);
          shell.toast(`已归组 ${totalGroups} 个系列（共 ${totalCards} 张角色卡）`, 'success');
        } else {
          shell.toast('未勾选任何有效的同系列分组', 'info');
        }
      }
    }, { signal });

    shell.elDrawer?.appendChild?.(overlay);
  }


  shell.elBody.addEventListener('focusout', event => {
    const el = event.target;
    if (!el || el.tagName !== 'INPUT') return;
    if (el.dataset?.charSeries !== undefined || el.dataset?.charNote !== undefined) {
      const charId = el.dataset.charSeries ?? el.dataset.charNote;
      if (!charId) return;
      const old = state.store.charMeta[charId] || {};
      const nextSeries = el.dataset.charSeries !== undefined ? String(el.value || '').trim().slice(0, 40) : (old.series || '');
      const nextNote = el.dataset.charNote !== undefined ? String(el.value || '').trim().slice(0, 100) : (old.note || '');
      if (nextSeries !== (old.series || '') || nextNote !== (old.note || '')) {
        state.store.charMeta[charId] = { ...old, series: nextSeries, note: nextNote };
        persistStore(state.store);
      }
    }
  }, { signal });

  // Footer batch-tagging events (shared by Char & User).
  shell.elFooter.addEventListener('change', event => {
    const mode = activeBatchMode(state);
    if (!mode) return;
    const el = event.target;
    if (el.dataset?.batchTagChoice !== undefined) {
      const tag = el.dataset.batchTagChoice;
      const draft = mode === 'char' ? state.charBatchDraftTags : state.userBatchDraftTags;
      if (el.checked) draft.add(tag);
      else draft.delete(tag);
      const applyBtn = shell.shadow.getElementById('snap-batch-pop-apply');
      const selCount = mode === 'char' ? state.charSelectedIds.size : state.userSelectedIds.size;
      if (applyBtn) applyBtn.disabled = !(draft.size && selCount);
    }
  }, { signal });

  shell.elFooter.addEventListener('click', event => {
    const mode = activeBatchMode(state);
    if (!mode) return;
    const isChar = mode === 'char';
    const target = event.target;
    const selected = isChar ? state.charSelectedIds : state.userSelectedIds;
    const draft = isChar ? state.charBatchDraftTags : state.userBatchDraftTags;

    if (target.closest('#snap-batch-done')) {
      if (isChar) {
        state.charBatchMode = false;
        state.charSelectedIds.clear();
        state.charBatchPopover = '';
        state.charBatchDraftTags.clear();
        renderCharTab(shell, state);
      } else {
        state.userBatchMode = false;
        state.userSelectedIds.clear();
        state.userBatchPopover = '';
        state.userBatchDraftTags.clear();
        renderUserTab(shell, state);
      }
      return;
    }
    if (target.closest('#snap-batch-select-all')) {
      const visible = isChar ? getVisibleCharIds(state) : getVisiblePersonaIds(state);
      const allSel = visible.length > 0 && visible.every(id => selected.has(id));
      if (allSel) visible.forEach(id => selected.delete(id));
      else visible.forEach(id => selected.add(id));
      if (!syncBatchSelectionInPlace(shell, state, mode)) {
        if (isChar) { renderCharBody(shell, state); renderCardBatchFooter(shell, state, 'char'); }
        else { renderUserBody(shell, state); renderCardBatchFooter(shell, state, 'user'); }
      }
      return;
    }
    if (target.closest('#snap-batch-open-add')) {
      const nextPop = (isChar ? state.charBatchPopover : state.userBatchPopover) === 'add' ? '' : 'add';
      draft.clear();
      if (isChar) state.charBatchPopover = nextPop;
      else state.userBatchPopover = nextPop;
      renderCardBatchFooter(shell, state, mode);
      if (nextPop === 'add' && window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-batch-new-tag-input')?.focus({ preventScroll: true });
      return;
    }
    if (target.closest('#snap-batch-open-remove')) {
      const nextPop = (isChar ? state.charBatchPopover : state.userBatchPopover) === 'remove' ? '' : 'remove';
      draft.clear();
      if (isChar) state.charBatchPopover = nextPop;
      else state.userBatchPopover = nextPop;
      renderCardBatchFooter(shell, state, mode);
      return;
    }
    if (target.closest('#snap-batch-pop-close') || target.closest('#snap-batch-pop-cancel')) {
      draft.clear();
      if (isChar) state.charBatchPopover = '';
      else state.userBatchPopover = '';
      renderCardBatchFooter(shell, state, mode);
      return;
    }
    if (target.closest('#snap-batch-create-tag-btn')) {
      const input = shell.shadow.getElementById('snap-batch-new-tag-input');
      const tag = input?.value?.trim().slice(0, 24);
      if (!tag) return;
      if (isChar) state.store.charTags = sanitizeTagList([...state.store.charTags, tag], 40, 24);
      else state.store.personaTags = sanitizeTagList([...state.store.personaTags, tag], 40, 24);
      draft.add(tag);
      persistStore(state.store);
      syncNativePersonaBar?.();
      renderCardBatchFooter(shell, state, mode);
      shell.toast(`已创建标签「${tag}」`, 'info');
      return;
    }
    if (target.closest('#snap-batch-pop-apply')) {
      const pop = isChar ? state.charBatchPopover : state.userBatchPopover;
      const tags = Array.from(draft);
      if (!tags.length || !selected.size) return;
      const res = applyBatchTagsToMeta(
        isChar ? state.store.charMeta : state.store.personaMeta,
        isChar ? state.store.charTags : state.store.personaTags,
        Array.from(selected),
        {
          addTags: pop === 'add' ? tags : [],
          removeTags: pop === 'remove' ? tags : [],
          mode: isChar ? 'char' : 'persona',
        },
      );
      if (isChar) {
        state.store.charTags = res.globalTags;
        state.charBatchPopover = '';
      } else {
        state.store.personaTags = res.globalTags;
        state.userBatchPopover = '';
      }
      draft.clear();
      persistStore(state.store);
      syncNativePersonaBar?.();
      if (isChar) renderCharTab(shell, state);
      else renderUserTab(shell, state);
      shell.toast(
        pop === 'add'
          ? `已为 ${selected.size} 项添加标签（更新 ${res.changedCount} 项）`
          : `已从 ${selected.size} 项移除标签（更新 ${res.changedCount} 项）`,
        'success',
      );
    }
  }, { signal });

  async function refreshOrphanAvatars() {
    const revision = state.orphanRevision = (state.orphanRevision || 0) + 1;
    const current = () => state.open && state.tab === 'user' && state.userView === 'merge'
      && state.orphanRevision === revision;
    try {
      const ids = await Host.listOrphanAvatars();
      if (!current()) return;
      state.userMerge.orphanAvatars = ids;
      preserveScrollPosition(shell.elBody, () => renderUserTab(shell, state), { root: shell.shadow });
    } catch (err) {
      if (current()) shell.toast(formatUserError(err, '头像列表读取失败'), 'warning');
    }
  }

  async function handleToolbarClick(event) {
    const target = event.target;
    if (target.closest('#snap-char-detect-series-btn')) {
      target.closest('details')?.removeAttribute?.('open');
      const candidates = detectCharacterSeriesCandidates(state.characters || [], state.store?.charMeta || {});
      if (!candidates.length) {
        shell.toast('暂未发现待归组的疑似同系列角色卡', 'info');
        return;
      }
      openBatchSeriesDetectModal(candidates);
      return;
    }
    if (target.closest('#snap-char-batch-btn, [data-tag-batch="char"]') || (state.charBatchMode && target.closest('#snap-char-new-tag-btn'))) {
      state.charBatchMode = !state.charBatchMode;
      state.charSelectedIds.clear();
      state.charBatchPopover = '';
      state.charBatchDraftTags.clear();
      state.charCreatingTag = false;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-user-create-btn, [data-user-create]')) {
      state.userCreatingTag = false;
      state.userBatchMode = false;
      state.userConfirmDeleteId = '';
      shell.openSubpage(createPersonaSubpageData());
      return;
    }
    if (target.closest('#snap-user-batch-btn, [data-tag-batch="user"]') || (state.userBatchMode && target.closest('#snap-user-new-tag-btn'))) {
      state.userBatchMode = !state.userBatchMode;
      state.userSelectedIds.clear();
      state.userBatchPopover = '';
      state.userBatchDraftTags.clear();
      state.userCreatingTag = false;
      state.userConfirmDeleteId = '';
      renderUserTab(shell, state);
      return;
    }
    const userFilter = target.closest('[data-user-tag]');
    if (userFilter) {
      state.userTagFilter = userFilter.dataset.userTag || '';
      state.userPage = 1;
      state.userView = 'main';
      renderUserTab(shell, state);
      return;
    }
    const charFilter = target.closest('[data-char-filter]');
    if (charFilter) {
      state.charTagFilter = charFilter.dataset.charFilter || '';
      state.charPage = 1;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-user-new-tag-btn, [data-tag-tools="user"]')) {
      state.userCreatingTag = !state.userCreatingTag;
      renderUserTab(shell, state);
      if (state.userCreatingTag && window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-user-new-tag-input')?.focus({ preventScroll: true });
      return;
    }
    if (target.closest('#snap-char-new-tag-btn, [data-tag-tools="char"]')) {
      state.charCreatingTag = !state.charCreatingTag;
      renderCharTab(shell, state);
      if (state.charCreatingTag && window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-char-new-tag-input')?.focus({ preventScroll: true });
      return;
    }
    if (target.closest('#snap-user-add-tag-cancel')) {
      state.userCreatingTag = false;
      renderUserTab(shell, state);
      return;
    }
    if (target.closest('#snap-user-add-tag-confirm')) {
      const tag = shell.shadow.getElementById('snap-user-new-tag-input')?.value?.trim().slice(0, 24);
      if (!tag) return;
      state.store.personaTags = sanitizeTagList([...state.store.personaTags, tag], 40, 24);
      if (state.selectedPersonaId && !state.userBatchMode) {
        const old = state.store.personaMeta[state.selectedPersonaId] || {};
        setPersonaTags(state, state.selectedPersonaId, [...(old.tags || []), tag]);
      }
      persistStore(state.store);
      syncNativePersonaBar?.();
      state.userCreatingTag = false;
      renderUserTab(shell, state);
      return;
    }
    if (target.closest('#snap-char-add-tag-cancel')) {
      state.charCreatingTag = false;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-char-add-tag-confirm')) {
      const tag = shell.shadow.getElementById('snap-char-new-tag-input')?.value?.trim().slice(0, 24);
      if (!tag) return;
      state.store.charTags = sanitizeTagList([...state.store.charTags, tag], 40, 24);
      persistStore(state.store);
      syncNativePersonaBar?.();
      state.charCreatingTag = false;
      renderCharTab(shell, state);
      return;
    }
    if (target.closest('#snap-trash-empty-btn')) {
      if (!shell.isConfirmArmed('trash-empty-all')) {
        shell.armConfirm('trash-empty-all');
        renderUserTab(shell, state);
        return;
      }
      shell.clearConfirm('trash-empty-all');
      const removed = new Set();
      try {
        for (const entry of [...state.store.personaTrash]) {
          await deleteTrashAvatar(entry.avatarId);
          removed.add(entry.id);
          delete state.store.personaMeta[entry.avatarId];
          delete state.store.personaVersions[entry.avatarId];
        }
      } finally {
        state.store.personaTrash = state.store.personaTrash.filter(entry => !removed.has(entry.id));
        persistStore(state.store);
        if (state.open && state.tab === 'user') renderUserTab(shell, state);
      }
      return;
    }
    const userView = target.closest('[data-user-view]');
    if (userView) {
      state.userView = userView.dataset.userView || 'main';
      state.userCreatingTag = false;
      state.userInlineEditor = '';
      state.userConfirmDeleteId = '';
      state.userBatchMode = false;
      state.userBatchPopover = '';
      if (state.userView === 'merge') {
        const initKeepId = state.selectedPersonaId || state.currentPersona?.avatar_id || '';
        const synced = resolveMergeGroupForKeeper(state.personas, initKeepId);
        state.userMerge.keepId = initKeepId;
        state.userMerge.absorbIds = [];
        state.userMerge.activeGroupKey = synced.activeGroupKey;
        state.userMerge.activeGroupIds = synced.activeGroupIds;
        state.userMerge.activeGroupHits = synced.activeGroupHits;
        void refreshOrphanAvatars();
      }
      renderHeader(shell, state);
      renderUserTab(shell, state);
    }
  }

  shell.elToolbar.addEventListener('click', event => {
    if (!['char', 'user'].includes(state.tab) || !cardGate.acquire(event)) return;
    void handleToolbarClick(event).catch(error => {
      console.error('[Chrono]', error);
      shell.toast(formatUserError(error, '请稍后重试'), 'error');
    }).finally(() => cardGate.release(event));
  }, { signal });

  shell.elBody.addEventListener('change', event => {
    const input = event.target;
    if (input.dataset?.charBatchCheck) {
      const id = input.dataset.charBatchCheck;
      if (input.checked) state.charSelectedIds.add(id);
      else state.charSelectedIds.delete(id);
      if (!syncBatchSelectionInPlace(shell, state, 'char', id)) {
        renderCharBody(shell, state);
        renderCardBatchFooter(shell, state, 'char');
      }
      return;
    }
    if (input.dataset?.userBatchCheck) {
      const id = input.dataset.userBatchCheck;
      if (input.checked) state.userSelectedIds.add(id);
      else state.userSelectedIds.delete(id);
      if (!syncBatchSelectionInPlace(shell, state, 'user', id)) {
        renderUserBody(shell, state);
        renderCardBatchFooter(shell, state, 'user');
      }
      return;
    }
    if (input.matches('[data-char-bind-snap]')) {
      const charId = input.dataset.charBindSnap;
      const snapshotId = input.value;
      if (snapshotId) state.store.bindings.characters[charId] = snapshotId;
      else delete state.store.bindings.characters[charId];
      persistStore(state.store);
      renderCharTab(shell, state);
      return;
    }
    if (input.id === 'snap-char-apply-snap-chk') {
      state.charSwitchApplySnap = !!input.checked;
      return;
    }
    const charMetaId = input.dataset?.charSeries || input.dataset?.charVer || input.dataset?.charNote;
    if (charMetaId) {
      if (input.dataset?.charSeries) {
        const val = input.value.trim();
        shell.elBody.querySelectorAll(`[data-char-pick-series][data-char-id="${CSS.escape(charMetaId)}"]`).forEach(btn => {
          btn.classList.toggle('active', !!val && btn.dataset.charPickSeries === val);
        });
      }
      saveCharMetaFields(charMetaId, false);
    }
  }, { signal });

  function saveCharMetaFields(charId, notify = false) {
    const fields = [...shell.elBody.querySelectorAll('[data-char-series], [data-char-ver], [data-char-note]')];
    const findInput = key => fields.find(input => input.dataset[key] === charId);
    const series = (findInput('charSeries')?.value?.trim() || '').slice(0, 40);
    const versionLabel = (findInput('charVer')?.value?.trim() || '').slice(0, 24);
    const note = (findInput('charNote')?.value?.trim() || '').slice(0, 100);
    const old = state.store.charMeta[charId] || {};
    if (old.series === series && old.versionLabel === versionLabel && old.note === note) return false;
    state.store.charMeta[charId] = { ...old, series, versionLabel, note };
    persistStore(state.store);
    if (notify) shell.toast('已保存角色卡标注', 'success');
    return true;
  }

  shell.elBody.addEventListener('focusout', event => {
    const input = event.target;
    const charMetaId = input?.dataset?.charSeries || input?.dataset?.charVer || input?.dataset?.charNote;
    if (!charMetaId) return;
    if (saveCharMetaFields(charMetaId, false)) {
      shell.toast('备注已保存', 'info', 1400);
    }
  }, { signal });

  shell.elBody.addEventListener('click', async event => {
    const target = event.target;
    try {
      if (!['char', 'user'].includes(state.tab) || !cardGate.acquire(event)) return;
      const pRenameBtn = target.closest('#snap-p-rename-btn');
      if (pRenameBtn) {
        state.userInlineEditor = state.userInlineEditor === 'rename' ? '' : 'rename';
        preserveScrollPosition(pRenameBtn, () => renderUserBody(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      const pEditBtn = target.closest('#snap-p-edit-btn');
      if (pEditBtn) {
        state.userInlineEditor = state.userInlineEditor === 'body' ? '' : 'body';
        preserveScrollPosition(pEditBtn, () => renderUserBody(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      const pSaveVerBtn = target.closest('#snap-p-savever-btn');
      if (pSaveVerBtn) {
        state.userInlineEditor = state.userInlineEditor === 'savever' ? '' : 'savever';
        preserveScrollPosition(pSaveVerBtn, () => renderUserBody(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      if (target.closest('#snap-p-diff-btn')) {
        const persona = state.currentPersona;
        const versions = persona ? (state.store.personaVersions[persona.avatar_id] || []) : [];
        shell.openSubpage({
          type: 'personaDiff',
          leftId: state.userDiff.leftId || versions[0]?.id || '__live__',
          rightId: state.userDiff.rightId || '__live__',
        });
        return;
      }
      const fullEditBtn = target.closest('[data-p-full-edit]');
      if (fullEditBtn) {
        const persona = getSelectedPersona(state, fullEditBtn.dataset.pFullEdit);
        if (!persona) return;
        shell.openSubpage(createPersonaEditorSubpageData(state, persona));
        return;
      }
      const userView = target.closest('[data-user-view]');
      if (userView) {
        state.userView = userView.dataset.userView || 'main';
        state.userCreatingTag = false;
        state.userInlineEditor = '';
        state.userConfirmDeleteId = '';
        state.userBatchMode = false;
        state.userBatchPopover = '';
        if (state.userView === 'merge') {
          const initKeepId = state.selectedPersonaId || state.currentPersona?.avatar_id || '';
          const synced = resolveMergeGroupForKeeper(state.personas, initKeepId);
          state.userMerge.keepId = initKeepId;
          state.userMerge.absorbIds = [];
          state.userMerge.activeGroupKey = synced.activeGroupKey;
          state.userMerge.activeGroupIds = synced.activeGroupIds;
          state.userMerge.activeGroupHits = synced.activeGroupHits;
          void refreshOrphanAvatars();
        }
        renderHeader(shell, state);
        renderUserTab(shell, state);
        return;
      }
      const charSelect = target.closest('[data-char-select]');
      if (charSelect) {
        const cid = charSelect.dataset.charSelect;
        if (state.charBatchMode) {
          if (state.charSelectedIds.has(cid)) state.charSelectedIds.delete(cid);
          else state.charSelectedIds.add(cid);
          if (!syncBatchSelectionInPlace(shell, state, 'char', cid)) {
            renderCharBody(shell, state);
            renderCardBatchFooter(shell, state, 'char');
          }
          return;
        }
        const prevCid = state.selectedCharId || '';
        const clickedCard = charSelect.closest('.snap-item-card');
        const previousCard = prevCid ? shell.elBody.querySelector(`[data-anchor-id="char:${CSS.escape(prevCid)}"]`) : null;
        const changedAbove = previousCard && previousCard !== clickedCard
          && previousCard.getBoundingClientRect().top < clickedCard.getBoundingClientRect().top;
        const keepAtStart = shell.elBody.scrollTop === 0 && !changedAbove;
        const nextCid = (!state.charWideSplit && prevCid === cid) ? '' : cid;
        if (prevCid !== nextCid) {
          state.charVerConflict = null;
          shell.clearConfirm();
          state.closeZoom?.();
        }
        state.selectedCharId = nextCid;
        state.charSwitchApplySnap = false;
        if (!state.charWideSplit && typeof shell.elBody?.querySelector === 'function') {
          const replaceCharCardInPlace = targetId => {
            if (!targetId) return true;
            const esc = CSS.escape ? CSS.escape(targetId) : targetId;
            const trig = shell.elBody.querySelector(`[data-char-select="${esc}"]`);
            const cardEl = trig?.closest?.('.snap-item-card');
            if (!cardEl) return false;
            const nextHtml = renderSingleCharCardById(shell, state, targetId);
            if (!nextHtml) return false;
            cardEl.outerHTML = nextHtml;
            return true;
          };
          let okAll = false;
          preserveScrollPosition(charSelect, () => {
            const okPrev = prevCid && prevCid !== cid ? replaceCharCardInPlace(prevCid) : true;
            const okNext = replaceCharCardInPlace(cid);
            okAll = okPrev && okNext;
          }, { root: shell.shadow || shell.elBody, scrollEl: shell.elBody, anchorEl: clickedCard, keepAtStart });
          if (okAll) {
            if (state.selectedCharId) maybeFetchCharDetails(state.selectedCharId);
            return;
          }
        }
        preserveScrollPosition(charSelect, () => renderCharTab(shell, state), {
          root: shell.shadow || shell.elBody, keepAtStart,
          scrollEl: state.charWideSplit ? charSelect.closest('.snap-char-list-pane') || shell.elBody : shell.elBody,
        });
        if (state.selectedCharId) maybeFetchCharDetails(state.selectedCharId);
        return;
      }
      const foldToggle = target.closest('[data-char-fold-toggle]');
      if (foldToggle) {
        event.stopPropagation();
        const raw = foldToggle.dataset.charFoldToggle || '';
        const sepIdx = raw.indexOf('::');
        if (sepIdx < 0) return;
        const charId = raw.slice(0, sepIdx);
        const section = raw.slice(sepIdx + 2);
        if (!state.charSectionOpen || typeof state.charSectionOpen !== 'object') state.charSectionOpen = {};
        const key = `${charId}:${section}`;
        const nextOpen = !state.charSectionOpen[key];
        state.charSectionOpen[key] = nextOpen;
        const wrap = foldToggle.closest('.snap-char-fold');
        preserveScrollPosition(foldToggle, () => {
          if (wrap) wrap.classList.toggle('is-open', nextOpen);
          foldToggle.setAttribute('aria-expanded', String(nextOpen));
        }, { root: shell.elBody });
        return;
      }
      if (target.closest('.snap-char-fold-body') && (target.closest('button') || target.closest('input') || target.closest('textarea'))) {
        event.stopPropagation();
      }
      const jumpSeriesBtn = target.closest('[data-char-jump-series]');
      if (jumpSeriesBtn) {
        const targetId = jumpSeriesBtn.dataset.charJumpSeries;
        if (targetId) {
          state.selectedCharId = targetId;
          if (state.charTagFilter) state.charTagFilter = '';
          renderCharTab(shell, state);
          maybeFetchCharDetails(targetId);
          requestAnimationFrame(() => {
            const card = shell.elBody.querySelector(`[data-entry-id="char:${CSS.escape ? CSS.escape(targetId) : targetId}"]`);
            card?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
          });
        }
        return;
      }
      const unlinkSeriesBtn = target.closest('[data-char-unlink-series]');
      if (unlinkSeriesBtn) {
        const targetId = unlinkSeriesBtn.dataset.charUnlinkSeries;
        if (targetId && state.store.charMeta[targetId]) {
          state.store.charMeta[targetId] = { ...state.store.charMeta[targetId], series: '' };
          persistStore(state.store);
          syncNativePersonaBar?.();
          renderCharTab(shell, state);
          shell.toast('已移出同系列分组', 'info');
        }
        return;
      }
      const quickLinkBtn = target.closest('[data-char-quick-link]');
      if (quickLinkBtn) {
        const cid = quickLinkBtn.dataset.charQuickLink;
        const curChar = (state.characters || []).find(c => c && c.id === cid);
        if (curChar) {
          const ignored = state.ignoredSeriesHints?.[cid] instanceof Set ? state.ignoredSeriesHints[cid] : new Set();
          const cands = findRelatedCandidatesForChar(cid, state.characters || [], state.store.charMeta || [])
            .filter(item => !ignored.has(item.id));
          if (cands.length) {
            const seriesName = String(state.store.charMeta?.[cid]?.series || '').trim()
              || parseCharacterSeriesHint(curChar.name).baseName
              || curChar.name;
            const cnt = applySeriesLinkToChars([cid, ...cands.map(x => x.id)], seriesName);
            renderCharTab(shell, state);
            shell.toast(`已一键关联 ${cnt} 张卡到系列「${seriesName}」`, 'success');
          }
        }
        return;
      }
      const ignoreLinkBtn = target.closest('[data-char-ignore-link]');
      if (ignoreLinkBtn) {
        const cid = ignoreLinkBtn.dataset.charIgnoreLink;
        if (cid) {
          const cands = findRelatedCandidatesForChar(cid, state.characters || [], state.store.charMeta || []);
          if (!state.ignoredSeriesHints || typeof state.ignoredSeriesHints !== 'object') state.ignoredSeriesHints = {};
          if (!(state.ignoredSeriesHints[cid] instanceof Set)) state.ignoredSeriesHints[cid] = new Set();
          cands.forEach(item => state.ignoredSeriesHints[cid].add(item.id));
          renderCharBodyPreservingScroll(ignoreLinkBtn);
        }
        return;
      }
      const openSeriesLinkBtn = target.closest('[data-char-open-series-link]');
      if (openSeriesLinkBtn) {
        openCharSeriesLinkModal(openSeriesLinkBtn.dataset.charOpenSeriesLink);
        return;
      }
      const pickSeriesBtn = target.closest('[data-char-pick-series]');
      if (pickSeriesBtn) {
        event.stopPropagation();
        const charId = pickSeriesBtn.dataset.charId || '';
        const picked = pickSeriesBtn.dataset.charPickSeries || '';
        if (!charId) return;
        const old = state.store.charMeta[charId] || {};
        const nextSeries = String(old.series || '').trim() === picked ? '' : picked;
        state.store.charMeta[charId] = { ...old, series: nextSeries };
        const inp = [...shell.elBody.querySelectorAll('[data-char-series]')].find(el => el.dataset.charSeries === charId);
        if (inp) inp.value = nextSeries;
        shell.elBody.querySelectorAll(`[data-char-pick-series][data-char-id="${CSS.escape(charId)}"]`).forEach(btn => {
          btn.classList.toggle('active', !!nextSeries && btn.dataset.charPickSeries === nextSeries);
        });
        persistStore(state.store);
        return;
      }
      const charTag = target.closest('[data-char-toggle-tag]');
      if (charTag) {
        event.stopPropagation();
        const charId = charTag.dataset.charId;
        const tag = charTag.dataset.charToggleTag;
        const old = state.store.charMeta[charId] || {};
        const nextTags = toggleTag(old.tags, tag);
        state.store.charMeta[charId] = { ...old, tags: nextTags };
        ensureCharSectionOpen(charId, 'tags_notes');
        persistStore(state.store);
        syncNativePersonaBar?.();
        if (!state.charTagFilter) {
          charTag.classList.toggle('active', nextTags.includes(tag));
        } else {
          preserveScrollPosition(charTag, () => renderCharTab(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const saveCharMeta = target.closest('[data-char-meta-save]');
      if (saveCharMeta) {
        const charId = saveCharMeta.dataset.charMetaSave;
        const fields = [...shell.elBody.querySelectorAll('[data-char-series], [data-char-ver], [data-char-note]')];
        const findInput = key => fields.find(input => input.dataset[key] === charId);
        const series = findInput('charSeries')?.value?.trim() || '';
        const versionLabel = findInput('charVer')?.value?.trim() || '';
        const note = findInput('charNote')?.value?.trim() || '';
        const old = state.store.charMeta[charId] || {};
        state.store.charMeta[charId] = { ...old, series: series.slice(0, 40), versionLabel: versionLabel.slice(0, 24), note: note.slice(0, 100) };
        persistStore(state.store);
        syncNativePersonaBar?.();
        renderCharTab(shell, state);
        shell.toast('已保存角色卡标注', 'success');
        return;
      }
      const charTempBtn = target.closest('[data-char-temp-avatar]');
      if (charTempBtn && typeof services.openTempAvatarModal === 'function') {
        event.stopPropagation();
        const charId = charTempBtn.dataset.charTempAvatar;
        const ch = state.characters.find(c => c.id === charId);
        services.openTempAvatarModal({
          mode: 'standalone',
          slot: 'char',
          targetId: charId,
          targetName: ch?.name || charId,
          nativeSrc: ch?.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(ch.avatar)}` : '',
        });
        return;
      }
      const userTempBtn = target.closest('[data-p-temp-avatar]');
      if (userTempBtn && typeof services.openTempAvatarModal === 'function') {
        event.stopPropagation();
        const avatarId = userTempBtn.dataset.pTempAvatar;
        const p = getSelectedPersona(state, avatarId);
        const bust = state.avatarCacheBust?.[avatarId];
        services.openTempAvatarModal({
          mode: 'standalone',
          slot: 'user',
          targetId: avatarId,
          targetName: p?.name || avatarId,
          nativeSrc: `/User Avatars/${encodeURIComponent(avatarId)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`,
        });
        return;
      }
      const wbBindingBtn = target.closest('[data-char-wb-primary], [data-char-wb-unbind], [data-char-wb-add], [data-char-wb-remove]');
      if (wbBindingBtn) {
        event.stopPropagation();
        const cid = wbBindingBtn.dataset.charWbPrimary || wbBindingBtn.dataset.charWbUnbind || wbBindingBtn.dataset.charWbAdd || wbBindingBtn.dataset.charWbRemove;
        const current = Host.getCharWorldbooksById(cid);
        const saveBinding = async (kind, book) => {
          const request = {};
          if (!bindingGate.acquire(request)) return;
          try {
            if (kind === 'primary') await Host.setCharPrimaryWorldbookById(cid, book);
            else {
              const latest = Host.getCharWorldbooksById(cid);
              const books = kind === 'remove' ? latest.additional.filter(name => name !== book) : [...latest.additional, book];
              await Host.setCharAdditionalWorldbooksById(cid, books);
            }
            const live = Host.getCharacterDetails(cid);
            const card = state.characters.find(item => item.id === cid);
            if (card?.details && live) card.details = live;
            if (state.charInfo?.id === cid) state.charWorldbooks = Host.getCharWorldbooksById(cid);
            updateCharPreviewZoneInPlace(cid);
            shell.toast('已更新角色世界书绑定', 'success');
          } catch (err) {
            shell.toast(`世界书绑定失败：${formatUserError(err)}`, 'error');
          } finally { bindingGate.release(request); }
        };
        if (wbBindingBtn.dataset.charWbUnbind) await saveBinding('primary', null);
        else if (wbBindingBtn.dataset.charWbRemove) await saveBinding('remove', wbBindingBtn.dataset.book);
        else if (glassSelector) {
          const primary = !!wbBindingBtn.dataset.charWbPrimary;
          const names = Host.listWorldbooks().filter(book => primary || (book !== current.primary && !current.additional.includes(book)));
          glassSelector.open({
            title: primary ? '更换角色主世界书' : '添加角色附加世界书',
            items: names.map(name => ({ id: name, name, title: name })),
            selectedId: primary ? current.primary || '' : '', showAvatar: false, alwaysSearch: true,
            onSelect: item => { if (item?.id) return saveBinding(primary ? 'primary' : 'add', item.id); },
          });
        }
        return;
      }
      const openWbBtn = target.closest('[data-char-open-wb]');
      if (openWbBtn) {
        const bookName = openWbBtn.dataset.charOpenWb;
        if (bookName && typeof services.openWorldbook === 'function') {
          await services.openWorldbook(bookName);
        }
        return;
      }
      const descEditBtn = target.closest('[data-char-desc-edit]');
      if (descEditBtn) {
        event.stopPropagation();
        const cid = descEditBtn.dataset.charDescEdit;
        let live = Host.getCharacterDetails?.(cid);
        if (needsLazyCharacterFetch(live) && typeof Host.fetchFullCharacterDetails === 'function') {
          live = await Host.fetchFullCharacterDetails(cid);
        }
        state.charDescEditingId = cid;
        const initialDesc = resolveCharacterDescriptionText(live);
        state.charDescBaseline = initialDesc;
        state.charDescDraft = initialDesc;
        state.charDescSaveNewOpen = false;
        updateCharPreviewZoneInPlace(cid);
        if (window.matchMedia?.('(pointer: fine)').matches) shell.elBody.querySelector(`[data-char-desc-textarea="${CSS.escape(cid)}"]`)?.focus({ preventScroll: true });
        return;
      }
      const descCancelBtn = target.closest('[data-char-desc-cancel]');
      if (descCancelBtn) {
        event.stopPropagation();
        const cid = descCancelBtn.dataset.charDescCancel;
        state.charDescEditingId = '';
        state.charDescBaseline = '';
        state.charDescDraft = '';
        state.charDescSaveNewOpen = false;
        updateCharPreviewZoneInPlace(cid);
        return;
      }
      const descSaveBtn = target.closest('[data-char-desc-save]');
      if (descSaveBtn) {
        event.stopPropagation();
        const cid = descSaveBtn.dataset.charDescSave;
        const nextDesc = shell.elBody.querySelector(`[data-char-desc-textarea="${CSS.escape(cid)}"]`)?.value ?? '';
        let live = Host.getCharacterDetails?.(cid);
        if (needsLazyCharacterFetch(live) && typeof Host.fetchFullCharacterDetails === 'function') {
          live = await Host.fetchFullCharacterDetails(cid);
        }
        if (!live) { shell.toast('未读取到角色卡设定', 'error'); return; }
        await Host.updateCharacterTextFieldsInPlace(cid, {
          description: nextDesc,
          personality: live.personality || '',
          scenario: live.scenario || '',
          system_prompt: live.system_prompt || '',
          post_history_instructions: live.post_history_instructions || '',
        });
        const activeVid = state.store.activeCharVersions?.[cid];
        const verList = state.store.charVersions?.[cid];
        if (activeVid && Array.isArray(verList)) {
          state.store.charVersions[cid] = updateCharVersionEntry(verList, activeVid, { description: nextDesc });
          persistStore(state.store);
        }
        state.charDescEditingId = '';
        state.charDescBaseline = '';
        state.charDescDraft = '';
        state.charDescSaveNewOpen = false;
        renderCharBodyPreservingScroll();
        shell.toast('已保存角色描述并同步到酒馆', 'success');
        return;
      }
      const descSaveNewBtn = target.closest('[data-char-desc-save-new]');
      if (descSaveNewBtn) {
        event.stopPropagation();
        const cid = descSaveNewBtn.dataset.charDescSaveNew;
        state.charDescDraft = shell.elBody.querySelector(`[data-char-desc-textarea="${CSS.escape(cid)}"]`)?.value ?? state.charDescDraft;
        state.charDescSaveNewOpen = true;
        updateCharPreviewZoneInPlace(cid);
        if (window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-char-desc-newver-name')?.focus({ preventScroll: true });
        return;
      }
      const descNewVerCancel = target.closest('[data-char-desc-newver-cancel]');
      if (descNewVerCancel) {
        event.stopPropagation();
        state.charDescSaveNewOpen = false;
        updateCharPreviewZoneInPlace(descNewVerCancel.dataset.charDescNewverCancel);
        return;
      }
      const descNewVerConfirm = target.closest('[data-char-desc-newver-confirm]');
      if (descNewVerConfirm) {
        event.stopPropagation();
        const cid = descNewVerConfirm.dataset.charDescNewverConfirm;
        const verName = (shell.shadow.getElementById('snap-char-desc-newver-name')?.value || '').trim();
        const effectiveName = verName || generateAutoSchemeName((state.store.charVersions[cid] || []).map(v=>v.name),{kind:'version'});
        const nextDesc = shell.elBody.querySelector(`[data-char-desc-textarea="${CSS.escape(cid)}"]`)?.value ?? state.charDescDraft ?? '';
        let live = Host.getCharacterDetails?.(cid);
        if (needsLazyCharacterFetch(live) && typeof Host.fetchFullCharacterDetails === 'function') {
          live = await Host.fetchFullCharacterDetails(cid);
        }
        if (!live) { shell.toast('未读取到角色卡设定', 'error'); return; }
        ensureDefaultCharVersion(state.store, cid, live);
        const newFields = {
          description: nextDesc,
          personality: live.personality || '',
          scenario: live.scenario || '',
          system_prompt: live.system_prompt || '',
          post_history_instructions: live.post_history_instructions || '',
        };
        const entry = createCharVersionEntry(effectiveName, newFields, '由角色描述编辑另存');
        state.store.charVersions[cid].unshift(entry);
        state.store.activeCharVersions[cid] = entry.id;
        await Host.updateCharacterTextFieldsInPlace(cid, newFields);
        state.charDescEditingId = '';
        state.charDescDraft = '';
        state.charDescSaveNewOpen = false;
        ensureCharSectionOpen(cid, 'versions');
        persistStore(state.store);
        renderCharBodyPreservingScroll();
        shell.toast(`已另存为新版本「${entry.name}」`, 'success');
        return;
      }
      const greetModeBtn = target.closest('[data-char-greet-mode]');
      if (greetModeBtn) {
        event.stopPropagation();
        const cid = greetModeBtn.dataset.charGreetMode;
        const explicitMode = greetModeBtn.dataset.charGreetModeVal;
        const nextMode = (explicitMode === 'raw' || explicitMode === 'rendered')
          ? explicitMode
          : (state.charGreetingMode?.[cid] === 'rendered' ? 'raw' : 'rendered');
        if (state.charGreetingMode?.[cid] === nextMode) return;
        state.charGreetingMode = { ...(state.charGreetingMode || {}), [cid]: nextMode };
        updateCharPreviewZoneInPlace(cid);
        if (nextMode === 'rendered') {
          const c = (state.characters || []).find(item => item.id === cid);
          const details = typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(cid) : Host.getCharacterDetails?.(cid);
          const greetings = details ? [details.firstMes, ...(Array.isArray(details.alternateGreetings) ? details.alternateGreetings : [])]
            .filter((g, i) => i === 0 ? true : String(g || '').trim().length > 0) : [];
          const idx = Math.min(Math.max(0, Number(state.charGreetingIdx?.[cid]) || 0), Math.max(0, greetings.length - 1));
          const raw = greetings[idx] || '';
          const html = await ensureGreetingRendered(cid, idx, raw, c?.name || '');
          const bodyEl = shell.elBody.querySelector(`[data-char-greet-body="${CSS.escape(cid)}"]`);
          if (bodyEl && state.charGreetingMode?.[cid] === 'rendered') preserveAboveViewportHeight(bodyEl, () => { bodyEl.innerHTML = html; }, { scrollEl: bodyEl.closest?.('.snap-char-detail-pane') || shell.elBody });
        }
        return;
      }
      const applyGlBtn = target.closest('[data-char-apply-gl]');
      if (applyGlBtn) {
        event.stopPropagation();
        const cid = applyGlBtn.dataset.charApplyGl;
        const gIdx = Math.max(0, Number(applyGlBtn.dataset.charApplyGlIdx) || 0);
        let details = typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(cid) : Host.getCharacterDetails?.(cid);
        if (needsLazyCharacterFetch(details) && typeof Host.fetchFullCharacterDetails === 'function') {
          details = await Host.fetchFullCharacterDetails(cid);
        }
        const primaryBook = details?.primaryWorldbook || '';
        if (!primaryBook) { shell.toast('该角色未绑定主世界书', 'warning'); return; }
        const glIndex = buildGreetingLoreIndex({
          firstMes: details?.firstMes || '',
          alternateGreetings: details?.alternateGreetings || [],
        });
        const entries = await Host.getWorldbookEntries(primaryBook);
        const patch = computeGreetingLorePatch(glIndex, gIdx, entries);
        if (!patch) { shell.toast('此开场白未包含作者世界书标记', 'warning'); return; }
        if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」配置完全一致`, 'info'); return; }
        const res = await applyGreetingLoreSchemeLive(primaryBook, patch, state.store);
        shell.toast(`已切换「${patch.target.label}」：开启 ${res.enabledCount} 条 · 关闭 ${res.disabledCount} 条`, 'success');
        return;
      }
      const greetZoomBtn = target.closest('[data-char-greet-zoom]');
      if (greetZoomBtn) {
        event.stopPropagation();
        openGreetingZoomModal(greetZoomBtn.dataset.charGreetZoom);
        return;
      }
      const greetBtn = target.closest('[data-char-greet-idx]');
      if (greetBtn) {
        event.stopPropagation();
        const cid = greetBtn.dataset.charGreetChar;
        const idx = Math.max(0, Number(greetBtn.dataset.charGreetIdx) || 0);
        state.charGreetingIdx = { ...(state.charGreetingIdx || {}), [cid]: idx };
        updateCharPreviewZoneInPlace(cid);
        const mode = state.charGreetingMode?.[cid] === 'rendered' ? 'rendered' : 'raw';
        if (mode === 'rendered') {
          const details = typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(cid) : Host.getCharacterDetails?.(cid);
          const greetings = details ? [details.firstMes, ...(Array.isArray(details.alternateGreetings) ? details.alternateGreetings : [])]
            .filter((g, i) => i === 0 ? true : String(g || '').trim().length > 0) : [];
          if (greetings[idx] !== undefined) {
            const c = (state.characters || []).find(item => item.id === cid);
            ensureGreetingRendered(cid, idx, greetings[idx] || '', c?.name || '').then(html => {
              const bodyEl = shell.elBody?.querySelector?.(`[data-char-greet-body="${CSS.escape(cid)}"]`);
              if (bodyEl && state.charGreetingMode?.[cid] === 'rendered' && Number(state.charGreetingIdx?.[cid]) === idx) {
                preserveAboveViewportHeight(bodyEl, () => { bodyEl.innerHTML = html; }, { scrollEl: bodyEl.closest?.('.snap-char-detail-pane') || shell.elBody });
              }
            }).catch(err => shell.toast(formatUserError(err, '开场白加载失败'), 'error'));
          }
        }
        return;
      }
      const cvNew = target.closest('[data-cv-new]');
      if (cvNew) {
        event.stopPropagation();
        const charId = cvNew.dataset.cvNew;
        ensureCharSectionOpen(charId, 'versions');
        state.charVerCreatingId = charId;
        renderCharBodyPreservingScroll();
        if (window.matchMedia?.('(pointer: fine)').matches) shell.shadow.getElementById('snap-cv-new-name')?.focus({ preventScroll: true });
        return;
      }
      if (target.closest('[data-cv-new-cancel]')) {
        event.stopPropagation();
        const charId = target.closest('[data-cv-new-cancel]').dataset.cvNewCancel;
        ensureCharSectionOpen(charId, 'versions');
        state.charVerCreatingId = '';
        renderCharBodyPreservingScroll();
        return;
      }
      const cvNewSave = target.closest('[data-cv-new-save]');
      if (cvNewSave) {
        event.stopPropagation();
        const charId = cvNewSave.dataset.cvNewSave;
        const name = (shell.shadow.getElementById('snap-cv-new-name')?.value || '').trim();
        const note = (shell.shadow.getElementById('snap-cv-new-note')?.value || '').trim();
        const effectiveName = name || generateAutoSchemeName((state.store.charVersions[charId] || []).map(v=>v.name),{kind:'version'});
        let live = Host.getCharacterDetails(charId);
        if (needsLazyCharacterFetch(live) && typeof Host.fetchFullCharacterDetails === 'function') {
          live = await Host.fetchFullCharacterDetails(charId);
        }
        if (!live) { shell.toast('未读取到角色卡设定', 'error'); return; }
        ensureDefaultCharVersion(state.store, charId, live);
        const entry = createCharVersionEntry(effectiveName, live, note);
        state.store.charVersions[charId].unshift(entry);
        state.store.activeCharVersions[charId] = entry.id;
        state.charVerCreatingId = '';
        state.charVerConflict = null;
        ensureCharSectionOpen(charId, 'versions');
        persistStore(state.store);
        renderCharBodyPreservingScroll();
        shell.toast(`已创建角色版本「${entry.name}」`, 'success');
        return;
      }
      const cvToggle = target.closest('[data-cv-toggle]');
      if (cvToggle) {
        event.stopPropagation();
        const charId = cvToggle.dataset.cvChar;
        const vid = cvToggle.dataset.cvToggle;
        ensureCharSectionOpen(charId, 'versions');
        if (!(state.expandedCharVerIds instanceof Set)) state.expandedCharVerIds = new Set();
        if (state.expandedCharVerIds.has(vid)) state.expandedCharVerIds.delete(vid);
        else state.expandedCharVerIds.add(vid);
        renderCharBodyPreservingScroll(cvToggle);
        return;
      }
      const cvApply = target.closest('[data-cv-apply]');
      if (cvApply) {
        event.stopPropagation();
        const charId = cvApply.dataset.cvChar;
        ensureCharSectionOpen(charId, 'versions');
        const vid = cvApply.dataset.cvApply;
        const list = state.store.charVersions?.[charId] || [];
        const ver = list.find(v => v.id === vid);
        if (!ver) return;
        const live = Host.getCharacterDetails(charId);
        const check = detectCharNativeConflict(state.store, charId, live || {});
        if (check.hasConflict) {
          state.charVerConflict = { charId, targetVersionId: vid, activeVersionId: check.activeVersion.id, liveFields: check.liveFields };
          renderCharBodyPreservingScroll();
          return;
        }
        const prevActiveVerId = state.store.activeCharVersions?.[charId] || '';
        state.lastCharOverwriteUndo = {
          charId,
          name: live?.name || charId,
          activeVersionId: prevActiveVerId,
          fields: {
            description: String(live?.description ?? ''),
            personality: String(live?.personality ?? ''),
            scenario: String(live?.scenario ?? ''),
            firstMes: String(live?.firstMes ?? live?.first_mes ?? ''),
            alternateGreetings: Array.isArray(live?.alternateGreetings) ? [...live.alternateGreetings] : undefined,
          },
        };
        await Host.updateCharacterTextFieldsInPlace(charId, ver);
        if (!state.store.activeCharVersions) state.store.activeCharVersions = {};
        state.store.activeCharVersions[charId] = ver.id;
        persistStore(state.store);
        renderCharBodyPreservingScroll();
        shell.toast(`已切换到角色版本「${ver.name}」`, 'success');
        return;
      }
      const cvUndo = target.closest('[data-cv-undo-overwrite]');
      if (cvUndo && state.lastCharOverwriteUndo) {
        event.stopPropagation();
        const charId = cvUndo.dataset.cvUndoOverwrite;
        const undo = state.lastCharOverwriteUndo;
        if (undo.charId !== charId) return;
        await Host.updateCharacterTextFieldsInPlace(charId, undo.fields);
        if (!state.store.activeCharVersions) state.store.activeCharVersions = {};
        if (undo.activeVersionId) state.store.activeCharVersions[charId] = undo.activeVersionId;
        else delete state.store.activeCharVersions[charId];
        state.lastCharOverwriteUndo = null;
        persistStore(state.store);
        renderCharBodyPreservingScroll();
        shell.toast('已撤销上次角色版本覆盖', 'success');
        return;
      }
      const cvConflict = target.closest('[data-cv-conflict]');
      if (cvConflict && state.charVerConflict) {
        event.stopPropagation();
        const action = cvConflict.dataset.cvConflict;
        const { charId, targetVersionId, activeVersionId, liveFields } = state.charVerConflict;
        ensureCharSectionOpen(charId, 'versions');
        const list = state.store.charVersions?.[charId] || [];
        const targetVer = list.find(v => v.id === targetVersionId);
        if (targetVer) {
          state.lastCharOverwriteUndo = {
            charId,
            name: charId,
            activeVersionId,
            fields: { ...(liveFields || {}) },
          };
        }
        if (action === 'update') {
          state.store.charVersions[charId] = updateCharVersionEntry(list, activeVersionId, liveFields);
          if (targetVer) {
            await Host.updateCharacterTextFieldsInPlace(charId, targetVer);
            state.store.activeCharVersions[charId] = targetVer.id;
          }
          shell.toast('已将原生改动更新到原版本并完成切换', 'success');
        } else if (action === 'save-new') {
          const saved = createCharVersionEntry(`原生改动 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`, liveFields, '切换前自动另存');
          state.store.charVersions[charId] = [saved, ...list];
          if (targetVer) {
            await Host.updateCharacterTextFieldsInPlace(charId, targetVer);
            state.store.activeCharVersions[charId] = targetVer.id;
          }
          shell.toast(`已另存为「${saved.name}」并完成切换`, 'success');
        } else if (action === 'discard' && targetVer) {
          await Host.updateCharacterTextFieldsInPlace(charId, targetVer);
          state.store.activeCharVersions[charId] = targetVer.id;
          shell.toast(`已放弃原生改动并切换至「${targetVer.name}」`, 'info');
        }
        state.charVerConflict = null;
        persistStore(state.store);
        renderCharBodyPreservingScroll();
        return;
      }
      const cvSave = target.closest('[data-cv-save]');
      if (cvSave) {
        event.stopPropagation();
        const charId = cvSave.dataset.cvChar;
        ensureCharSectionOpen(charId, 'versions');
        const vid = cvSave.dataset.cvSave;
        const list = state.store.charVersions?.[charId] || [];
        const patch = {};
        shell.elBody.querySelectorAll(`[data-cv-ver="${vid}"][data-cv-field]`).forEach(el => {
          patch[el.dataset.cvField] = el.value;
        });
        const nextList = updateCharVersionEntry(list, vid, patch);
        state.store.charVersions[charId] = nextList;
        persistStore(state.store);
        const isActiveVer = state.store.activeCharVersions?.[charId] === vid;
        if (isActiveVer) {
          const updated = nextList.find(v => v.id === vid);
          if (updated) await Host.updateCharacterTextFieldsInPlace(charId, updated);
          shell.toast('已保存并同步到酒馆当前角色', 'success');
        } else {
          // Silent update for non-active versions — never disturbs active chat.
          shell.toast('已静默保存该版本（不影响当前对话）', 'success');
        }
        renderCharBodyPreservingScroll();
        return;
      }
      const cvDel = target.closest('[data-cv-del]');
      if (cvDel) {
        event.stopPropagation();
        const charId = cvDel.dataset.cvChar;
        ensureCharSectionOpen(charId, 'versions');
        const vid = cvDel.dataset.cvDel;
        const key = `cv-del:${charId}:${vid}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderCharBodyPreservingScroll();
          return;
        }
        shell.clearConfirm(key);
        const nextList = deleteCharVersionEntry(state.store.charVersions?.[charId] || [], vid);
        state.store.charVersions[charId] = nextList;
        if (state.store.activeCharVersions?.[charId] === vid) {
          if (nextList[0]) state.store.activeCharVersions[charId] = nextList[0].id;
          else delete state.store.activeCharVersions[charId];
        }
        state.expandedCharVerIds?.delete?.(vid);
        persistStore(state.store);
        renderCharBodyPreservingScroll(cvDel);
        shell.toast('已删除角色版本', 'success');
        return;
      }
      const cvDiff = target.closest('[data-cv-diff]');
      if (cvDiff) {
        const charId = cvDiff.dataset.cvDiff;
        const list = state.store.charVersions?.[charId] || [];
        if (list.length >= 2 && typeof services.openCharDiff === 'function') {
          services.openCharDiff(charId, list[0].id, list[1].id);
        }
        return;
      }
      const bindSnapBtn = target.closest('[data-char-bind-snap-btn]');
      if (bindSnapBtn && glassSelector) {
        const charId = bindSnapBtn.dataset.charBindSnapBtn;
        const currentSnapId = state.store.bindings.characters[charId] || '';
        glassSelector.open({
          title: '选择进卡默认方案',
          items: buildSnapshotSelectorItems(state.store.snapshots),
          selectedId: currentSnapId,
          showAvatar: false,
          alwaysSearch: state.store.snapshots.length > 6,
          allowEmpty: true,
          emptyLabel: '未绑定默认方案',
          placeholder: '搜索方案名称、分组或备注…',
          onSelect: item => {
            if (item?.id) state.store.bindings.characters[charId] = item.id;
            else delete state.store.bindings.characters[charId];
            persistStore(state.store);
            renderCharTab(shell, state);
          },
        });
        return;
      }
      if (target.closest('#snap-merge-keep-btn') && glassSelector) {
        glassSelector.open({
          title: '选择保留的主 User',
          items: buildPersonaSelectorItems(state.personas, state.store.personaMeta, {
            activePersonaId: state.currentPersona?.avatar_id || '',
            avatarCacheBust: state.avatarCacheBust,
          }),
          tags: state.store.personaTags,
          includeUngrouped: true,
          selectedId: state.userMerge.keepId,
          showAvatar: true,
          alwaysSearch: true,
          allowEmpty: false,
          placeholder: '搜索 User 名称、标签或简介…',
          onSelect: item => {
            if (!item) return;
            const synced = resolveMergeGroupForKeeper(state.personas, item.id);
            state.userMerge.keepId = item.id;
            state.userMerge.absorbIds = [];
            state.userMerge.activeGroupKey = synced.activeGroupKey;
            state.userMerge.activeGroupIds = synced.activeGroupIds;
            state.userMerge.activeGroupHits = synced.activeGroupHits;
            renderUserTab(shell, state);
          },
        });
        return;
      }
      const charEnter = target.closest('[data-char-enter]');
      if (charEnter) {
        const charId = charEnter.dataset.charEnter;
        const selected = state.characters.find(character => character.id === charId);
        const snapshot = selected?.defaultSnapshotId
          ? state.store.snapshots.find(item => item.id === selected.defaultSnapshotId)
          : null;
        const applyDefaultSnapshot = !!(state.charSwitchApplySnap && snapshot);
        if (applyDefaultSnapshot) {
          const result = await applySnapshotLive(snapshot, state.store, '已进入角色并应用默认方案', {
            interactive: true,
            switchCharacterId: charId,
          });
          if (!result?.ok) return;
        } else {
          const switched = await Host.selectCharacterById(charId);
          if (!switched) throw new Error('角色切换未完成');
        }
        state.charSwitchApplySnap = false;
        await refreshAll(true);
        shell.toast(applyDefaultSnapshot ? '已进入角色并应用默认方案' : '已切换酒馆当前角色', 'success');
        return;
      }

      const personaSelect = target.closest('[data-p-select]');
      if (personaSelect) {
        const aid = personaSelect.dataset.pSelect;
        if (state.userBatchMode) {
          if (state.userSelectedIds.has(aid)) state.userSelectedIds.delete(aid);
          else state.userSelectedIds.add(aid);
          if (!syncBatchSelectionInPlace(shell, state, 'user', aid)) {
            renderUserBody(shell, state);
            renderCardBatchFooter(shell, state, 'user');
          }
          return;
        }
        // WHY: clicking the already-open card must collapse its preview without changing the active host persona.
        const prevAid = state.selectedPersonaId || '';
        state.selectedPersonaId = togglePersonaCardSelection(prevAid, aid);
        state.userView = 'main';
        state.userInlineEditor = '';
        state.userConfirmDeleteId = '';
        if (typeof shell.elBody?.querySelector === 'function') {
          const replacePersonaCardInPlace = targetId => {
            if (!targetId) return true;
            const esc = CSS.escape ? CSS.escape(targetId) : targetId;
            const trig = shell.elBody.querySelector(`[data-p-select="${esc}"]`);
            const cardEl = trig?.closest?.('.snap-item-card');
            if (!cardEl) return false;
            const nextHtml = renderSinglePersonaCardById(shell, state, targetId);
            if (!nextHtml) return false;
            cardEl.outerHTML = nextHtml;
            return true;
          };
          let okAll = false;
          preserveScrollPosition(personaSelect, () => {
            const okPrev = prevAid && prevAid !== aid ? replacePersonaCardInPlace(prevAid) : true;
            const okNext = replacePersonaCardInPlace(aid);
            okAll = okPrev && okNext;
          }, { root: shell.shadow || shell.elBody, scrollEl: shell.elContentScroll || null });
          if (okAll) return;
        }
        preserveScrollPosition(personaSelect, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody, scrollEl: shell.elContentScroll || null });
        return;
      }
      const personaTag = target.closest('[data-p-toggle-tag]');
      if (personaTag) {
        const avatarId = personaTag.dataset.pId;
        const tag = personaTag.dataset.pToggleTag;
        const meta = state.store.personaMeta[avatarId] || {};
        const nextTags = toggleTag(meta.tags, tag);
        setPersonaTags(state, avatarId, nextTags);
        persistStore(state.store);
        syncNativePersonaBar?.();
        if (!state.userTagFilter) {
          personaTag.classList.toggle('active', nextTags.includes(tag));
        } else {
          preserveScrollPosition(personaTag, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const personaLock = target.closest('[data-p-lock]');
      if (personaLock) {
        event.stopPropagation();
        const avatarId = personaLock.dataset.pLock;
        const nowLocked = await Host.togglePersonaChatLock(avatarId);
        await refreshAll(false);
        shell.toast(nowLocked ? '已将该 User 锁定到当前聊天' : '已取消当前聊天锁定', 'success');
        return;
      }
      const activate = target.closest('[data-p-activate]');
      if (activate) {
        const avatarId = activate.dataset.pActivate;
        if (!state.personas.some(persona => persona.avatar_id === avatarId)) return;
        const switched = await Host.switchPersona(avatarId);
        if (!switched) throw new Error('User 切换未完成');
        state.selectedPersonaId = avatarId;
        state.userConfirmDeleteId = '';
        await refreshAll(false);
        shell.toast('已切换当前 User', 'success');
        return;
      }
      const pUndoOverwrite = target.closest('[data-p-undo-overwrite]');
      if (pUndoOverwrite && state.lastPersonaOverwriteUndo) {
        event.preventDefault();
        event.stopPropagation();
        const undo = state.lastPersonaOverwriteUndo;
        const targetId = pUndoOverwrite.dataset.pUndoOverwrite;
        if (undo.avatarId !== targetId) return;
        const curP = state.personas.find(p => p.avatar_id === targetId);
        if (!curP) {
          shell.toast('目标 User 已不存在，无法撤销', 'error');
          return;
        }
        if (undo.name && undo.name !== curP.name) {
          await Host.renamePersonaInPlace(targetId, undo.name);
        }
        await Host.updatePersonaInPlace(targetId, undo.description, undo.lorebook || undefined);
        state.lastPersonaOverwriteUndo = null;
        await refreshAll(false);
        shell.toast('已撤销上次内部版本覆盖', 'success');
        return;
      }
      const trashPromptBtn = target.closest('[data-p-trash-prompt]');
      if (trashPromptBtn) {
        const avatarId = trashPromptBtn.dataset.pTrashPrompt;
        state.selectedPersonaId = avatarId;
        state.userConfirmDeleteId = avatarId;
        renderUserTab(shell, state);
        return;
      }
      const trashCancelBtn = target.closest('[data-p-trash-cancel]');
      if (trashCancelBtn) {
        state.userConfirmDeleteId = '';
        renderUserTab(shell, state);
        return;
      }
      const trashButton = target.closest('[data-p-trash]');
      if (trashButton) {
        const avatarId = trashButton.dataset.pTrash;
        const persona = getSelectedPersona(state, avatarId);
        if (!persona) return;
        await movePersonaToTrash(state, persona, { Host, persistStore });
        state.userConfirmDeleteId = '';
        if (state.selectedPersonaId === avatarId) state.selectedPersonaId = state.currentPersona?.avatar_id || '';
        await refreshAll(false);
        shell.toast(`已从酒馆删除人设「${persona.name}」（可在回收站还原）`, 'success');
        return;
      }
      const restoreButton = target.closest('[data-trash-restore]');
      if (restoreButton) {
        const entry = state.store.personaTrash.find(item => item.id === restoreButton.dataset.trashRestore);
        if (!entry) return;
        state.selectedPersonaId = await restorePersonaFromTrash(state, entry, { Host, persistStore });
        await refreshAll(false);
        shell.toast(`已还原 User「${entry.name}」`, 'success');
        return;
      }
      const purgeButton = target.closest('[data-trash-purge]');
      if (purgeButton) {
        const trashId = purgeButton.dataset.trashPurge;
        const key = `trash-purge:${trashId}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        const entry = state.store.personaTrash.find(item => item.id === trashId);
        if (entry) {
          await deleteTrashAvatar(entry.avatarId);
          state.store.personaTrash = state.store.personaTrash.filter(item => item.id !== trashId);
          delete state.store.personaMeta[entry.avatarId];
          delete state.store.personaVersions[entry.avatarId];
          persistStore(state.store);
        }
        renderUserTab(shell, state);
        return;
      }
    } catch (error) {
      shell.toast(formatUserError(error, '操作失败，请稍后重试'), 'error');
    } finally { cardGate.release(event); }
  }, { signal });

  shell.elBody.addEventListener('input', event => {
    const ta = event.target?.closest?.('[data-char-desc-textarea]');
    if (!ta) return;
    const cid = ta.dataset.charDescTextarea;
    state.charDescDraft = ta.value;
    const wrap = ta.closest('.snap-char-desc-edit-wrap');
    if (!wrap) return;
    const base = state.charDescBaseline ?? '';
    const dirty = String(ta.value ?? '') !== String(base ?? '');
    const esc = CSS.escape ? CSS.escape(cid) : cid;
    const saveBtn = wrap.querySelector(`[data-char-desc-save="${esc}"]`);
    const saveNewBtn = wrap.querySelector(`[data-char-desc-save-new="${esc}"]`);
    if (saveBtn) saveBtn.hidden = !dirty;
    if (saveNewBtn) saveNewBtn.hidden = !dirty;
  }, { signal });

  return () => {
    toolbarSearchCtrl.cancelAll();
    signal?.abort?.();
  };
}
