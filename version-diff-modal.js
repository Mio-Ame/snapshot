import { finishCleanup } from './cleanup.js';
// Independent full-viewport WBO-style Version Diff Modal (desktop side-by-side / mobile draggable split).
// Renders inside Chrono's Shadow DOM (.snap-root) to inherit Liquid Glass & light/dark mode tokens.

import { escapeHtml, normalizeText } from './core.js';
import { ICONS } from './drawer.js';
import { bindImeSearchRoot } from './ime-search.js';
import { computeLineDiff } from './version-diff.js';

const FILTER_DEFS = [
  ['changed', '全部变动'],
  ['diff', '有修改'],
  ['added', '新版新增'],
  ['removed', '旧版移除'],
  ['carried', '无变动'],
  ['all', '全部'],
];

const STATUS_ORDER = { diff: 0, added: 1, removed: 2, carried: 3 };

const UNIFIED_CHUNK_SIZE = 260;

const ICON_NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

function renderSegsHtml(segs, fallbackText, highlight) {
  if (!highlight || !Array.isArray(segs) || !segs.length) return escapeHtml(fallbackText ?? '');
  return segs.map(seg => {
    const t = escapeHtml(seg.text);
    if (seg.type === 'del') return `<mark class="snap-vd-hl-del">${t}</mark>`;
    if (seg.type === 'add') return `<mark class="snap-vd-hl-add">${t}</mark>`;
    return t;
  }).join('');
}

function getNormalizedCounts(model) {
  const c = model?.counts || {};
  const diff = Number(c.diff) || 0;
  const added = Number(c.added) || 0;
  const removed = Number(c.removed) || 0;
  const carried = Number(c.carried) || 0;
  const all = Number.isFinite(Number(c.all)) ? Number(c.all) : (Array.isArray(model?.items) ? model.items.length : 0);
  const changed = Number.isFinite(Number(c.changed)) ? Number(c.changed) : (diff + added + removed);
  return { ...c, all, changed, diff, added, removed, carried };
}

function pickInitialFilter(model) {
  const counts = getNormalizedCounts(model);
  if (counts.changed > 0) return 'changed';
  return 'all';
}

function sortByNaturalStatus(items) {
  return [...items].sort((a, b) => (STATUS_ORDER[a?.status] ?? 9) - (STATUS_ORDER[b?.status] ?? 9));
}

function matchesFilter(it, filterMode) {
  if (filterMode === 'all') return true;
  if (filterMode === 'changed') return it.status === 'diff' || it.status === 'added' || it.status === 'removed';
  return it.status === filterMode;
}

function filterItems(items, filterMode) {
  const matched = items.filter(it => matchesFilter(it, filterMode));
  return (filterMode === 'changed' || filterMode === 'all') ? sortByNaturalStatus(matched) : matched;
}

function sideStatusBadge(side) {
  if (!side || typeof side.enabled !== 'boolean') return '';
  return `<span class="snap-vd-badge ${side.enabled ? 'is-ok' : 'is-muted'}">${side.enabled ? '已开' : '已关'}</span>`;
}

function buildCompactSummary(item) {
  if (!item) return '';
  const oldLen = String(item.oldText ?? '').length;
  const newLen = String(item.newText ?? '').length;
  if (item.marker && oldLen === 0 && newLen === 0) return '系统占位符';
  if (item.status === 'added') return `新增 · ${newLen}字`;
  if (item.status === 'removed') return `移除 · ${oldLen}字`;
  if (item.oldText !== item.newText) return `正文修改 · ${oldLen}→${newLen}字`;
  if (item.metaChanges?.length) {
    const realMeta = item.metaChanges.filter(m => !String(m).startsWith('继承开关：'));
    if (realMeta.length) return realMeta[0];
  }
  return item.status === 'carried' ? '无变动' : (item.statusLabel || '');
}

function isEmptySystemMarker(item) {
  return !!item?.marker && !String(item.oldText ?? '').length && !String(item.newText ?? '').length;
}

let activeDiffModalDestroy = null;

export function openVersionDiffModal(shell, model, { onClose = null } = {}) {
  const mountRoot = shell?.root || shell?.elDrawer?.parentNode || shell?.elDrawer;
  if (!mountRoot || !model) return null;

  // Destroy previous instance cleanly so window keydown listeners never leak.
  if (typeof activeDiffModalDestroy === 'function') {
    const prevDestroy = activeDiffModalDestroy;
    activeDiffModalDestroy = null;
    try { prevDestroy(); } catch (_) {}
  }
  mountRoot.querySelector?.('.snap-vd-overlay')?.remove?.();

  const overlay = document.createElement('div');
  overlay.className = 'snap-vd-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', model.title || '版本对比');

  const diffCache = new Map();
  const getDiff = item => {
    if (!diffCache.has(item.id)) {
      diffCache.set(item.id, computeLineDiff(item.oldText, item.newText));
    }
    return diffCache.get(item.id);
  };

  let filterMode = pickInitialFilter(model);
  let viewMode = 'side'; // 'side' | 'unified'
  let highlight = true;
  let dirOpen = false;
  let dirQuery = '';
  let carriedExpanded = false;
  let splitPct = 50; // Mobile top/bottom split percentage (15–85)
  let unifiedLimit = UNIFIED_CHUNK_SIZE;
  let visibleList = filterItems(model.items, filterMode);
  let curIndex = 0;
  let destroyed = false;

  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const sig = ac?.signal;

  const isNarrow = () => (typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  let searchCtrl;
  let unregisterOverlay = () => {};
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (activeDiffModalDestroy === destroy) activeDiffModalDestroy = null;
    finishCleanup([
      unregisterOverlay,
      () => searchCtrl?.cancelAll(),
      () => ac?.abort(),
      () => overlay.remove(),
      () => onClose?.(),
    ], () => diffCache.clear());
  };
  activeDiffModalDestroy = destroy;
  unregisterOverlay = shell?.registerOverlay?.(destroy) || (() => {});

  const renderDirBody = () => {
    const dirListEl = overlay.querySelector('#snap-vd-dir-list');
    if (!dirListEl) return;
    const q = normalizeText(dirQuery);
    const activeId = visibleList[curIndex]?.id || '';
    const groupsToShow = model.mode === 'preset'
      ? [
          { id: 'diff', label: '有修改', items: model.items.filter(it => it.status === 'diff') },
          { id: 'added', label: '新版新增', items: model.items.filter(it => it.status === 'added') },
          { id: 'removed', label: '旧版移除', items: model.items.filter(it => it.status === 'removed') },
          { id: 'carried', label: '无变动', items: model.items.filter(it => it.status === 'carried') },
        ].filter(g => g.items.length > 0)
      : model.groups;
    const html = groupsToShow.map(group => {
      const matched = sortByNaturalStatus(group.items.filter(it => {
        if (!matchesFilter(it, filterMode)) return false;
        return !q || normalizeText(`${it.name} ${it.statusLabel}`).includes(q);
      }));
      if (!matched.length) return '';
      const canFold = group.id === 'carried';
      const expanded = carriedExpanded || !!q;
      return `
        <div class="snap-vd-dir-group">
          ${canFold ? `<button type="button" class="snap-vd-dir-group-head" data-vd-carried aria-expanded="${expanded}">
            ${ICONS.chevron}<span>${escapeHtml(group.label)}</span><span class="snap-vd-dir-count">${matched.length}</span>
          </button>` : `<div class="snap-vd-dir-group-head">
            <span>${escapeHtml(group.label)}</span><span class="snap-vd-dir-count">${matched.length}</span>
          </div>`}
          ${(canFold && !expanded ? [] : matched).map(it => {
            const isSel = it.id === activeId;
            return `
              <button type="button" class="snap-vd-dir-item ${isSel ? 'is-active' : ''}" data-vd-jump="${escapeHtml(it.id)}">
                <span class="snap-vd-dir-name">${escapeHtml(it.name)}</span>
                <span class="snap-vd-badge is-${it.status === 'added' ? 'ok' : (it.status === 'removed' ? 'danger' : (it.status === 'diff' ? 'warn' : 'muted'))}">${escapeHtml(it.statusLabel)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }).filter(Boolean).join('');
    dirListEl.innerHTML = html || '<div class="snap-vd-empty-inline">没有匹配的条目</div>';
  };

  const renderSideBody = item => {
    const diff = getDiff(item);
    const oldMissing = !item.oldSide;
    const newMissing = !item.newSide;
    const markerEmpty = isEmptySystemMarker(item);

    const sideSlice = diff.sideRows.slice(0, unifiedLimit);
    const sideRemain = diff.sideRows.length - sideSlice.length;
    const buildPaneLines = sideKey => {
      if (sideKey === 'old' && oldMissing) {
        return '<div class="snap-vd-empty-side">旧版无此条目</div>';
      }
      if (sideKey === 'new' && newMissing) {
        return '<div class="snap-vd-empty-side">新版已移除</div>';
      }
      if (!sideSlice.length) {
        return markerEmpty
          ? '<div class="snap-vd-empty-side is-marker">系统占位符（无静态正文）· 仅名称/开关或排序位置发生变化</div>'
          : '<div class="snap-vd-empty-side">（空内容）</div>';
      }
      return sideSlice.map(r => {
        const cell = sideKey === 'old' ? r.left : r.right;
        if (!cell) return '<div class="snap-vd-line is-pad"><span class="snap-vd-code">&nbsp;</span></div>';
        const lineCls = highlight && cell.type !== 'eq' ? `is-${cell.type}` : 'is-eq';
        return `<div class="snap-vd-line ${lineCls}"><span class="snap-vd-code">${renderSegsHtml(cell.segs, cell.text, highlight)}</span></div>`;
      }).join('');
    };

    const truncatedNote = diff.truncated
      ? '<div class="snap-vd-trunc-note">内容变更较长，已切换为按行快速对齐对比以保证流畅度。</div>'
      : '';

    const styleSplit = isNarrow()
      ? `style="grid-template-rows: ${splitPct}fr 22px ${100 - splitPct}fr;"`
      : '';

    const oldLen = String(item.oldText ?? '').length;
    const newLen = String(item.newText ?? '').length;

    return `
      ${truncatedNote}
      <div class="snap-vd-split ${isNarrow() ? 'is-vertical' : ''}" ${styleSplit}>
        <section class="snap-vd-pane is-old">
          <div class="snap-vd-pane-head">
            <span class="snap-vd-pane-label" title="${escapeHtml(model.oldLabel)}">旧版 · ${escapeHtml(item.oldSide?.label || model.oldLabel)}</span>
            <div class="snap-vd-pane-tags">
              ${!oldMissing ? `<span class="snap-vd-pane-meta">${oldLen} 字</span>` : ''}
              ${sideStatusBadge(item.oldSide)}
            </div>
          </div>
          <div class="snap-vd-pane-scroll" data-vd-pane="old">${buildPaneLines('old')}</div>
        </section>
        <div class="snap-vd-resizer" data-vd-resizer="1" role="separator" aria-label="拖动调整上下分屏比例" title="上下拖动调整比例"><span></span></div>
        <section class="snap-vd-pane is-new">
          <div class="snap-vd-pane-head">
            <span class="snap-vd-pane-label" title="${escapeHtml(model.newLabel)}">新版 · ${escapeHtml(item.newSide?.label || model.newLabel)}</span>
            <div class="snap-vd-pane-tags">
              ${!newMissing ? `<span class="snap-vd-pane-meta">${newLen} 字</span>` : ''}
              ${sideStatusBadge(item.newSide)}
            </div>
          </div>
          <div class="snap-vd-pane-scroll" data-vd-pane="new">${buildPaneLines('new')}</div>
        </section>
      </div>
      ${sideRemain > 0 ? `<button type="button" class="snap-btn compact soft snap-vd-more-btn" data-vd-more="1">继续显示其余 ${sideRemain} 行</button>` : ''}
    `;
  };

  const renderUnifiedBody = item => {
    const diff = getDiff(item);
    const markerEmpty = isEmptySystemMarker(item);
    const slice = diff.rows.slice(0, unifiedLimit);
    const remain = diff.rows.length - slice.length;
    const rowsHtml = slice.length
      ? slice.map(r => {
          const mark = r.type === 'del' ? '-' : (r.type === 'add' ? '+' : ' ');
          const cls = highlight && r.type !== 'eq' ? `is-${r.type}` : 'is-eq';
          return `<div class="snap-vd-uline ${cls}"><span class="snap-vd-ln">${r.oldNo ?? ''}</span><span class="snap-vd-ln">${r.newNo ?? ''}</span><span class="snap-vd-sign">${mark}</span><span class="snap-vd-code">${renderSegsHtml(r.segs, r.text, highlight)}</span></div>`;
        }).join('')
      : (markerEmpty
          ? '<div class="snap-vd-empty-side is-marker">系统占位符（无静态正文）· 仅名称/开关或排序位置发生变化</div>'
          : '<div class="snap-vd-empty-side">（空内容）</div>');

    return `
      <div class="snap-vd-unified-scroll">
        <div class="snap-vd-unified-head">
          <span class="snap-vd-pane-label">行级对比：${escapeHtml(model.oldLabel)} → ${escapeHtml(model.newLabel)}</span>
          <span class="snap-vd-pane-meta">+${diff.addedLines} / -${diff.removedLines}</span>
        </div>
        <div class="snap-vd-unified-body">${rowsHtml}</div>
        ${remain > 0 ? `<button type="button" class="snap-btn compact soft snap-vd-more-btn" data-vd-more="1">继续显示其余 ${remain} 行</button>` : ''}
      </div>
    `;
  };

  const bindResizer = () => {
    const handle = overlay.querySelector('[data-vd-resizer]');
    const splitEl = overlay.querySelector('.snap-vd-split');
    if (!handle || !splitEl) return;
    handle.addEventListener('pointerdown', ev => {
      if (!isNarrow()) return;
      ev.preventDefault();
      ev.stopPropagation();
      const rect = splitEl.getBoundingClientRect();
      if (!rect.height) return;
      handle.setPointerCapture?.(ev.pointerId);
      handle.classList.add('is-dragging');
      const onMove = me => {
        me.preventDefault();
        const pct = ((me.clientY - rect.top) / rect.height) * 100;
        splitPct = Math.min(85, Math.max(15, Math.round(pct * 10) / 10));
        splitEl.style.gridTemplateRows = `${splitPct}fr 22px ${100 - splitPct}fr`;
      };
      const onUp = upEv => {
        try { handle.releasePointerCapture?.(upEv?.pointerId ?? ev.pointerId); } catch (_) {}
        handle.classList.remove('is-dragging');
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        handle.removeEventListener('lostpointercapture', onUp);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
      handle.addEventListener('lostpointercapture', onUp);
    }, { signal: sig });
  };

  const bindScrollSync = () => {
    const oldPane = overlay.querySelector('[data-vd-pane="old"]');
    const newPane = overlay.querySelector('[data-vd-pane="new"]');
    if (!oldPane || !newPane) return;
    let syncing = false;
    const sync = (src, dst) => () => {
      if (syncing) return;
      syncing = true;
      dst.scrollTop = src.scrollTop;
      syncing = false;
    };
    oldPane.addEventListener('scroll', sync(oldPane, newPane), { passive: true, signal: sig });
    newPane.addEventListener('scroll', sync(newPane, oldPane), { passive: true, signal: sig });
  };

  const syncDirTopOffset = () => {
    const sheetEl = overlay.querySelector('.snap-vd-sheet');
    const headEl = overlay.querySelector('.snap-vd-head');
    if (sheetEl && headEl) {
      const h = Math.round(headEl.getBoundingClientRect?.().height || 0);
      if (h > 0) sheetEl.style.setProperty('--vd-head-h', `${h}px`);
    }
  };

  const render = () => {
    const counts = getNormalizedCounts(model);
    visibleList = filterItems(model.items, filterMode);
    if (curIndex >= visibleList.length) curIndex = Math.max(0, visibleList.length - 1);
    const curItem = visibleList[curIndex] || null;
    const counterText = visibleList.length ? `${curIndex + 1}/${visibleList.length}` : '0/0';
    const filterLabel = FILTER_DEFS.find(([k]) => k === filterMode)?.[1] || '';
    const rawSummary = buildCompactSummary(curItem);
    const row2Summary = (filterMode !== 'changed' && filterLabel)
      ? (rawSummary ? `${filterLabel} · ${rawSummary}` : filterLabel)
      : rawSummary;

    overlay.innerHTML = `
      <div class="snap-vd-sheet">
        <header class="snap-vd-head">
          <div class="snap-vd-head-row1">
            <button type="button" class="snap-icon-btn snap-vd-close" data-vd-close="1" aria-label="关闭对比弹窗" title="关闭">${ICONS.back}</button>
            <div class="snap-vd-center">
              <button type="button" class="snap-vd-dir-trigger ${dirOpen ? 'is-open' : ''}" data-vd-dir-toggle="1" aria-expanded="${dirOpen}">
                <span class="snap-vd-entry-title">${escapeHtml(curItem ? curItem.name : (model.title || '无匹配条目'))}</span>
                <span class="snap-vd-counter">${escapeHtml(counterText)}</span>
                <span class="snap-vd-chev" aria-hidden="true">${ICONS.chevron}</span>
              </button>
            </div>
            <div class="snap-vd-nav-btns">
              <button type="button" class="snap-icon-btn snap-vd-page-btn" data-vd-prev="1" aria-label="上一条" title="上一条" ${curIndex <= 0 ? 'disabled' : ''}>${ICONS.back}</button>
              <button type="button" class="snap-icon-btn snap-vd-page-btn" data-vd-next="1" aria-label="下一条" title="下一条" ${curIndex >= visibleList.length - 1 ? 'disabled' : ''}>${ICON_NEXT}</button>
            </div>
          </div>
          <div class="snap-vd-head-row2">
            <div class="snap-vd-tools">
              <div class="snap-seg snap-vd-view-seg" role="tablist" aria-label="对比视图">
                <button type="button" role="tab" aria-selected="${viewMode === 'side'}" class="${viewMode === 'side' ? 'active' : ''}" data-vd-view="side">并排</button>
                <button type="button" role="tab" aria-selected="${viewMode === 'unified'}" class="${viewMode === 'unified' ? 'active' : ''}" data-vd-view="unified">行级</button>
              </div>
              <label class="snap-vd-hl-toggle">
                <input type="checkbox" data-vd-highlight="1" ${highlight ? 'checked' : ''} />
                <span>高亮</span>
              </label>
            </div>
            <span class="snap-vd-summary" title="${escapeHtml(row2Summary)}">${escapeHtml(row2Summary)}</span>
          </div>
        </header>
        ${dirOpen ? `
          <div class="snap-vd-dir-pop" role="listbox" aria-label="条目目录">
            <div class="snap-vd-filters" role="tablist" aria-label="差异筛选">
              ${FILTER_DEFS.map(([k, lbl]) => {
                const cnt = counts[k] ?? 0;
                return `<button type="button" role="tab" aria-selected="${filterMode === k}" class="snap-chip snap-vd-filter-chip ${filterMode === k ? 'active' : ''}" data-vd-filter="${k}">${lbl} <span>${cnt}</span></button>`;
              }).join('')}
            </div>
            <div class="snap-input-wrap snap-vd-dir-search-wrap">
              ${ICONS.search}
              <input type="text" id="snap-vd-dir-search" spellcheck="false" placeholder="搜索条目名…" value="${escapeHtml(dirQuery)}" />
            </div>
            <div class="snap-vd-dir-list" id="snap-vd-dir-list"></div>
          </div>
        ` : ''}
        <main class="snap-vd-body">
          ${curItem
            ? (viewMode === 'unified' ? renderUnifiedBody(curItem) : renderSideBody(curItem))
            : '<div class="snap-vd-empty-full">当前筛选条件下没有条目，请打开目录切换筛选。</div>'}
        </main>
      </div>
    `;

    syncDirTopOffset();
    if (dirOpen) renderDirBody();
    bindResizer();
    if (viewMode === 'side') bindScrollSync();
  };

  searchCtrl = bindImeSearchRoot(overlay, {
    debounceMs: 120,
    signal: sig,
    matchInput: el => el?.id === 'snap-vd-dir-search',
    onFilter: (_el, val) => {
      dirQuery = val;
      renderDirBody();
    },
  });

  overlay.addEventListener('change', ev => {
    const t = ev.target;
    if (t?.matches?.('[data-vd-highlight]')) {
      highlight = !!t.checked;
      render();
    }
  }, { signal: sig });

  overlay.addEventListener('click', ev => {
    const t = ev.target;
    if (t === overlay || t.closest('[data-vd-close]')) {
      ev.stopPropagation();
      destroy();
      return;
    }
    if (t.closest('[data-vd-dir-toggle]')) {
      ev.stopPropagation();
      dirOpen = !dirOpen;
      render();
      return;
    }
    const filterBtn = t.closest('[data-vd-filter]');
    if (filterBtn) {
      ev.stopPropagation();
      filterMode = filterBtn.dataset.vdFilter || 'all';
      curIndex = 0;
      unifiedLimit = UNIFIED_CHUNK_SIZE;
      render();
      return;
    }
    if (t.closest('[data-vd-carried]')) {
      carriedExpanded = !carriedExpanded;
      renderDirBody();
      return;
    }
    const jumpBtn = t.closest('[data-vd-jump]');
    if (jumpBtn) {
      ev.stopPropagation();
      const targetId = jumpBtn.dataset.vdJump;
      const inCurrent = visibleList.findIndex(it => it.id === targetId);
      if (inCurrent >= 0) {
        curIndex = inCurrent;
      } else {
        filterMode = 'all';
        visibleList = filterItems(model.items, 'all');
        const idxAll = visibleList.findIndex(it => it.id === targetId);
        curIndex = idxAll >= 0 ? idxAll : 0;
      }
      dirOpen = false;
      unifiedLimit = UNIFIED_CHUNK_SIZE;
      render();
      return;
    }
    if (dirOpen && !t.closest('.snap-vd-dir-pop')) {
      dirOpen = false;
      render();
      return;
    }
    if (t.closest('[data-vd-prev]')) {
      if (curIndex > 0) {
        curIndex -= 1;
        unifiedLimit = UNIFIED_CHUNK_SIZE;
        render();
      }
      return;
    }
    if (t.closest('[data-vd-next]')) {
      if (curIndex < visibleList.length - 1) {
        curIndex += 1;
        unifiedLimit = UNIFIED_CHUNK_SIZE;
        render();
      }
      return;
    }
    const viewBtn = t.closest('[data-vd-view]');
    if (viewBtn) {
      viewMode = viewBtn.dataset.vdView === 'unified' ? 'unified' : 'side';
      unifiedLimit = UNIFIED_CHUNK_SIZE;
      render();
      return;
    }
    if (t.closest('[data-vd-more]')) {
      unifiedLimit += UNIFIED_CHUNK_SIZE;
      render();
    }
  }, { signal: sig });

  const onKeyDown = ev => {
    const active = mountRoot.activeElement || document.activeElement;
    const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      if (dirOpen) {
        dirOpen = false;
        render();
      } else {
        destroy();
      }
      return;
    }
    if (isTyping) return;
    if (ev.key === 'ArrowLeft' && curIndex > 0) {
      curIndex -= 1;
      unifiedLimit = UNIFIED_CHUNK_SIZE;
      render();
    } else if (ev.key === 'ArrowRight' && curIndex < visibleList.length - 1) {
      curIndex += 1;
      unifiedLimit = UNIFIED_CHUNK_SIZE;
      render();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, { signal: sig });
  }

  try {
    mountRoot.appendChild(overlay);
    render();
  } catch (err) {
    destroy();
    throw err;
  }
  return { destroy, overlay };
}
