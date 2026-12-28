import { syncLiquidSegThumbs } from './liquid-segments.js';
import { createFrameScheduler } from './frame-scheduler.js';
// Unified「迷你速切小面板（Quick Switcher）」component shared by all entries:
// edge side-bar, floating orb, and #extensionsMenu.
// Renders inside the extension Shadow DOM to inherit Liquid Glass theme & dark mode cleanly.

import { escapeHtml, formatUserError } from './core.js';
import { getVisualViewport } from './floating-panel.js';
import { preserveScrollPosition } from './scroll-preserve.js';
import { ICONS } from './drawer.js';
import {
  OPEN_MODE_LABELS,
  QS_MAX_HEIGHT,
  QS_MIN_HEIGHT,
  QS_WIDTH,
  buildEntryGuideBarHtml,
  buildQuickSwitcherItems,
  clampQuickSwitcherPos,
  clampQuickSwitcherSize,
  commitQuickSwitcherSelection,
  computeQuickSwitcherPosition,
  normalizeDefaultOpenMode,
  normalizeQuickSwitcherPos,
  normalizeQuickSwitcherSize,
} from './quick-switcher-model.js';
import {
  applyBrandIconToUi,
  getCachedBrandIconSrc,
  getCustomBrandIconVersion,
  normalizeBrandIconId,
  resolveEffectiveBrandIconId,
} from './brand-icon.js';
import { normalizeTintHex } from './chrono-cat-tint.js';

const QS_DRAG_IGNORE_SELECTOR = '.snap-qs-head-actions, button, a, input, select, textarea, summary, label, [role="button"]';
const QS_EYE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg>';
const QS_UNDO_BAR_MS = 4500;
const QS_PAGE_SIZE = 40;

function historyHeadKey(store) {
  const head = store?.historyStack?.[0];
  return head?.id ? JSON.stringify([head.id, head.createdAt]) : '';
}

function compactHistoryHtml(history, busy) {
  const stack = Array.isArray(history) ? history.filter(e => e?.id) : [];
  const button = (id, label) => `<button type="button" class="snap-btn" data-qs-history-id="${escapeHtml(id)}" ${busy ? 'disabled' : ''}>${escapeHtml(label)}</button>`;
  const rows = stack.map(entry => {
    const title = entry.fromSnapshotName || entry.state?.presetName || entry.state?.bookName || entry.label;
    return `<div class="snap-qs-preview-box">
      <strong>${escapeHtml(title)}</strong>
      <time>${escapeHtml(new Date(entry.createdAt).toLocaleString())}</time>
      ${button(entry.id, '回到此步')}
    </div>`;
  });
  return `<div class="snap-qs-body">${rows.join('') || '暂无操作历史'}</div>
    <div class="snap-qs-head-actions">
      ${stack.length > 1 ? button(stack.at(-1).id, '回到最早') : ''}
      <button type="button" class="snap-btn" data-qs-action="history-back">返回列表</button>
    </div>`;
}

function stopBubble(el, signal) {
  ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(evtName => {
    el.addEventListener(evtName, ev => ev.stopPropagation(), { signal });
  });
}

export function createQuickSwitcherController(shell, state, {
  onApplySnapshot,
  onApplyTimeline,
  onApplyGreetingLore,
  onApplyWbCombo,
  onApplyWbScheme,
  onApplyPrScheme,
  onUndo,
  onOpenFull,
  onOpenSave,
  onPositionChange,
  onSizeChange,
  onEntryPrefChange,
  onModeChange,
  onOutsidePointerDown,
  onBindSnapshot,
  refreshContext,
  signal,
} = {}) {
  let panelEl = null;
  let isOpen = false;
  let activeTab = 'schemes'; // 'schemes' | 'entries'
  let activeSchemeFilter = 'auto';
  let activeEntryFilter = '__all__';
  let greetingExpanded = false;
  let expandedPreviewKey = '';
  let previewPinnedPos = null;
  let lastCharId = '';
  let lastTrigger = { source: 'edge' };
  let centered = false;
  let lastActiveSchemeId = '';
  let lastActiveByKind = {};
  let historyView = false;
  let undoBanner = null; // { label: string }
  let undoBannerTimer = null;
  let closeTimer = null;
  let unregisterOverlay;
  let visibleLimit = QS_PAGE_SIZE;
  let busy = false;
  let openRevision = 0;
  let qsDrag = null;
  let qsResize = null;
  let headDragAc = null;

  function clearUndoBanner() {
    if (undoBannerTimer) {
      window.clearTimeout(undoBannerTimer);
      undoBannerTimer = null;
    }
    undoBanner = null;
  }

  function showUndoBanner(label) {
    clearUndoBanner();
    undoBanner = { label: String(label || '新配置'), headKey: historyHeadKey(state.store) };
    undoBannerTimer = window.setTimeout(() => {
      undoBannerTimer = null;
      undoBanner = null;
      if (isOpen) {
        render();
        applyPosition();
      }
    }, QS_UNDO_BAR_MS);
  }

  function persistPos(pos) {
    const clean = normalizeQuickSwitcherPos(pos);
    if (state?.store?.settings) state.store.settings.quickSwitcherPos = clean;
    onPositionChange?.(clean);
  }

  function bindHeaderDrag(panel, head) {
    headDragAc?.abort();
    headDragAc = new AbortController();
    const headSignal = headDragAc.signal;
    const combinedSignal = signal && typeof AbortSignal?.any === 'function'
      ? AbortSignal.any([signal, headSignal])
      : headSignal;

    head.addEventListener('pointerdown', ev => {
      if (qsDrag || qsResize || ev.button !== 0 || ev.isPrimary === false) return;
      if (ev.target?.closest?.(QS_DRAG_IGNORE_SELECTOR)) return;
      const rect = panel.getBoundingClientRect();
      const origLeft = Number.isFinite(rect.left) ? rect.left : (parseFloat(panel.style.left) || 0);
      const origTop = Number.isFinite(rect.top) ? rect.top : (parseFloat(panel.style.top) || 0);
      // Lock position immediately & kill transitions BEFORE any movement to eliminate bounce
      panel.classList.add('is-dragging');
      panel.style.left = `${Math.round(origLeft)}px`;
      panel.style.top = `${Math.round(origTop)}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.transform = 'translate3d(0px, 0px, 0)';
      qsDrag = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        lastDx: 0,
        lastDy: 0,
        origLeft,
        origTop,
        width: rect.width || panel.offsetWidth || QS_WIDTH,
        height: rect.height || panel.offsetHeight || QS_MIN_HEIGHT,
        moved: false,
      };
      try { head.setPointerCapture(ev.pointerId); } catch (_) {}
    }, { signal: combinedSignal });

    window.addEventListener('pointermove', ev => {
      if (!qsDrag || ev.pointerId !== qsDrag.pointerId) return;
      ev.preventDefault();
      const dx = ev.clientX - qsDrag.startX;
      const dy = ev.clientY - qsDrag.startY;
      qsDrag.lastDx = dx;
      qsDrag.lastDy = dy;
      if (!qsDrag.moved && Math.hypot(dx, dy) < 3) return;
      qsDrag.moved = true;
      // Only mutate GPU transform during drag — never left/top
      panel.style.transform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0)`;
    }, { signal: combinedSignal, capture: true, passive: false });

    function finishDrag(ev) {
      if (!qsDrag || ev.pointerId !== qsDrag.pointerId) return;
      const finished = qsDrag;
      qsDrag = null;
      try { head.releasePointerCapture?.(ev.pointerId); } catch (_) {}
      const dx = ev.type !== 'pointerup'
        ? finished.lastDx
        : (Number.isFinite(ev.clientX) ? ev.clientX - finished.startX : finished.lastDx);
      const dy = ev.type !== 'pointerup'
        ? finished.lastDy
        : (Number.isFinite(ev.clientY) ? ev.clientY - finished.startY : finished.lastDy);
      if (finished.moved) {
        const vp = getVisualViewport();
        const clamped = clampQuickSwitcherPos(
          { x: finished.origLeft + dx, y: finished.origTop + dy },
          { viewport: vp, panelWidth: finished.width, panelHeight: finished.height,
            customSize: normalizeQuickSwitcherSize(state.store?.settings?.quickSwitcherSize) },
        );
        panel.style.left = `${clamped.left}px`;
        panel.style.top = `${clamped.top}px`;
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
        panel.style.width = `${clamped.width}px`;
        panel.style.setProperty('--snap-qs-height', `${clamped.maxHeight}px`);
        panel.style.transform = '';
        // Force synchronous layout flush while .is-dragging (transition: none) is still active
        void panel.offsetWidth;
        panel.classList.remove('is-dragging');
        previewPinnedPos = null;
        persistPos({ x: clamped.left, y: clamped.top });
        applyPosition();
      } else {
        panel.style.transform = '';
        void panel.offsetWidth;
        panel.classList.remove('is-dragging');
      }
    }

    window.addEventListener('pointerup', finishDrag, { signal: combinedSignal, capture: true });
    window.addEventListener('pointercancel', finishDrag, { signal: combinedSignal, capture: true });
    window.addEventListener('lostpointercapture', finishDrag, { signal: combinedSignal, capture: true });

    head.addEventListener('dblclick', ev => {
      if (ev.target?.closest?.(QS_DRAG_IGNORE_SELECTOR)) return;
      previewPinnedPos = null;
      persistSize(null);
      persistPos(null);
      applyPosition();
      shell.toast?.('已重置速切面板位置与大小', 'info');
    }, { signal: combinedSignal });
  }

  function persistSize(size) {
    const clean = normalizeQuickSwitcherSize(size);
    if (state?.store?.settings) state.store.settings.quickSwitcherSize = clean;
    onSizeChange?.(clean);
  }

  function bindResize(panel) {
    panel.addEventListener('pointerdown', ev => {
      const handle = ev.target?.closest?.('[data-qs-resize]');
      if (!handle || qsDrag || qsResize || ev.button !== 0 || ev.isPrimary === false) return;
      ev.preventDefault();
      const rect = panel.getBoundingClientRect();
      qsResize = { pointerId: ev.pointerId, handle, edge: handle.dataset.qsResize,
        startX: ev.clientX, startY: ev.clientY, left: rect.left, top: rect.top,
        width: rect.width, height: rect.height, moved: false };
      panel.classList.add('is-resizing');
      try { handle.setPointerCapture(ev.pointerId); } catch (_) {}
    }, { signal });

    function moveResize(ev) {
      if (!qsResize || ev.pointerId !== qsResize.pointerId) return;
      if (ev.cancelable) ev.preventDefault();
      const d = qsResize;
      const dx = ev.clientX - d.startX;
      const dy = ev.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) < 3) return;
      d.moved = true;
      const viewport = getVisualViewport();
      const size = clampQuickSwitcherSize({
        width: d.width + (d.edge.includes('e') ? dx : d.edge.includes('w') ? -dx : 0),
        height: d.height + (d.edge.includes('s') ? dy : d.edge.includes('n') ? -dy : 0),
      }, viewport);
      const clamped = clampQuickSwitcherPos({
        x: d.left + (d.edge.includes('w') ? d.width - size.width : 0),
        y: d.top + (d.edge.includes('n') ? d.height - size.height : 0),
      }, { viewport, customSize: size });
      d.result = { size, left: clamped.left, top: clamped.top };
      panel.style.left = `${clamped.left}px`;
      panel.style.top = `${clamped.top}px`;
      panel.style.width = `${size.width}px`;
      panel.style.height = `${size.height}px`;
      panel.style.minHeight = '0';
      panel.style.setProperty('--snap-qs-height', `${size.height}px`);
    }
    function finishResize(ev) {
      if (!qsResize || ev.pointerId !== qsResize.pointerId) return;
      if (ev.type === 'pointerup') moveResize(ev);
      const finished = qsResize;
      qsResize = null;
      try { finished.handle.releasePointerCapture(ev.pointerId); } catch (_) {}
      panel.classList.remove('is-resizing');
      if (finished.result) {
        persistSize(finished.result.size);
        persistPos({ x: finished.result.left, y: finished.result.top });
      }
      applyPosition();
    }
    window.addEventListener('pointermove', moveResize, { signal, capture: true, passive: false });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      window.addEventListener(event, finishResize, { signal, capture: true });
    }
  }

  function ensurePanel() {
    if (panelEl && panelEl.isConnected) return panelEl;
    const host = shell.elOverlayRoot || shell.root;
    if (!host) return null;
    panelEl = document.createElement('div');
    panelEl.id = 'snap-quick-switcher';
    panelEl.className = 'snap-qs-panel';
    panelEl.setAttribute('role', 'dialog');
    panelEl.setAttribute('aria-label', '时匣速切');
    panelEl.hidden = true;
    panelEl.inert = true;
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(applyPosition);
      observer.observe(panelEl);
      signal?.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    stopBubble(panelEl, signal);
    bindResize(panelEl);
    panelEl.addEventListener('click', handlePanelClick, { signal });
    panelEl.addEventListener('keydown', ev => {
      if ((ev.key !== 'Enter' && ev.key !== ' ') || !ev.target.matches('.snap-qs-item')) return;
      ev.preventDefault();
      if (!ev.repeat) ev.target.click();
    }, { signal });
    host.appendChild(panelEl);
    return panelEl;
  }

  function applyPosition() {
    if (!panelEl || !isOpen || qsDrag || qsResize) return;
    const viewport = getVisualViewport();
    const launcher = shell.getLauncherAnchor?.(lastTrigger.source) ?? {};
    const trigger = { ...lastTrigger, ...launcher };
    const savedSize = normalizeQuickSwitcherSize(state.store?.settings?.quickSwitcherSize);
    const size = savedSize ? clampQuickSwitcherSize(savedSize, viewport) : null;
    panelEl.style.height = size ? `${size.height}px` : '';
    panelEl.style.minHeight = size ? '0' : '';
    const panelHeight = size?.height || panelEl.offsetHeight || QS_MIN_HEIGHT;
    const pos = computeQuickSwitcherPosition({ ...trigger, viewport, panelHeight });
    const savedPos = normalizeQuickSwitcherPos(state.store?.settings?.quickSwitcherPos);
    const initial = { x: pos.left, y: pos.top };
    const placed = savedPos || size
      ? clampQuickSwitcherPos(savedPos || initial, { viewport, panelHeight, customSize: size })
      : pos;
    centered = pos.centered && !savedPos && !size;
    panelEl.style.left = `${placed.left}px`;
    panelEl.style.top = `${placed.top}px`;
    panelEl.style.width = `${placed.width}px`;
    panelEl.style.setProperty('--snap-qs-height', `${placed.maxHeight}px`);
    if (previewPinnedPos && !size) {
      panelEl.style.left = `${previewPinnedPos.x}px`;
      panelEl.style.top = `${previewPinnedPos.y}px`;
      panelEl.style.setProperty('--snap-qs-height', `${Math.max(1, Math.min(placed.maxHeight, viewport.offsetTop + viewport.height - previewPinnedPos.y - 12))}px`);
    }
    panelEl.classList.remove('from-left', 'from-right', 'from-top');
    panelEl.classList.add(savedPos ? 'from-top' : pos.anchorClass);
    panelEl.classList.toggle('is-centered', centered);
    shell.setMiniOpen?.(true, centered);
  }

  function render(triggerEl = null) {
    const el = ensurePanel();
    if (!el) return;
    const charId = state.charInfo?.id || '';
    const charName = state.charInfo?.name || '';
    if (charId !== lastCharId) {
      lastCharId = charId;
      visibleLimit = QS_PAGE_SIZE;
      activeSchemeFilter = 'auto';
      activeEntryFilter = '__all__';
      greetingExpanded = false;
      expandedPreviewKey = '';
    }
    const activeBook = state.charWorldbooks?.primary || state.activeBook || '';
    const activePreset = state.loadedPresetName || '';
    const clickMode = state.store?.settings?.quickSwitcherClickMode === 'preview' ? 'preview' : 'apply';
    const {
      schemeItems,
      schemeFilters,
      activeSchemeFilter: resolvedFilter,
      entryGroups,
      entryFilters,
      hasEntryTab,
    } = buildQuickSwitcherItems({
      store: state.store,
      charId,
      charName,
      activeBook,
      activePreset,
      greetingLoreIndex: state.greetingLoreIndex,
      greetingLoreSwipeId: state.greetingLoreSwipeId,
      schemeFilter: activeSchemeFilter,
    });

    if (!hasEntryTab && activeTab === 'entries') activeTab = 'schemes';
    const validEntryIds = new Set(entryFilters.map(f => f.id));
    if (activeEntryFilter !== '__all__' && !validEntryIds.has(activeEntryFilter)) {
      activeEntryFilter = '__all__';
    }
    const hasHistory = Array.isArray(state.store?.historyStack) && state.store.historyStack.length > 0;
    const skinCfg = state.store?.settings?.skin;
    const brandIconId = normalizeBrandIconId(skinCfg?.brandIconId);
    const effectiveIconId = resolveEffectiveBrandIconId(brandIconId);
    const showCat = !charName && state.store?.settings?.showHeaderCat !== false && effectiveIconId !== 'text-only';
    const isDark = !!shell?.root?.classList?.contains?.('is-dark');
    const liveAccent = shell?.root?.style?.getPropertyValue?.('--snap-accent')?.trim();
    const accentHex = normalizeTintHex(liveAccent || skinCfg?.ambientColor || skinCfg?.accentColor || '#4e6e81');
    const catSrc = showCat ? getCachedBrandIconSrc(effectiveIconId, accentHex, { isDark }) : '';
    const brandKey = `${effectiveIconId}:${accentHex}${isDark ? ':dark' : ''}:v${getCustomBrandIconVersion()}`;
    const title = charName || 'Curio';
    const titleHtml = charName
      ? escapeHtml(charName)
      : `${showCat ? `<img class="snap-header-cat" data-brand-icon-id="${escapeHtml(effectiveIconId)}" data-brand-key="${escapeHtml(brandKey)}" data-cat-accent="${escapeHtml(brandKey)}" src="${escapeHtml(catSrc)}" alt="" aria-hidden="true" draggable="false" />` : ''}<span class="snap-brand-en">Curio</span>`;

    let filterStripHtml = '';
    if (activeTab === 'schemes' && schemeFilters.length > 1) {
      filterStripHtml = `
        <div class="snap-qs-filters" role="tablist" aria-label="方案筛选">
          ${schemeFilters.map(f => {
            const isSel = f.id === resolvedFilter;
            return `<button type="button" role="tab" aria-selected="${isSel}" class="snap-qs-filter-chip ${isSel ? 'active' : ''}" data-qs-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`;
          }).join('')}
        </div>
      `;
    } else if (activeTab === 'entries' && entryFilters.length > 1) {
      filterStripHtml = `
        <div class="snap-qs-filters" role="tablist" aria-label="组合筛选">
          ${entryFilters.map(f => {
            const isSel = f.id === activeEntryFilter;
            return `<button type="button" role="tab" aria-selected="${isSel}" class="snap-qs-filter-chip ${isSel ? 'active' : ''}" data-qs-entry-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`;
          }).join('')}
        </div>
      `;
    }

    const renderPreviewBlock = (it, key, { showApplyBtn }) => {
      const lines = Array.isArray(it.previewLines) ? it.previewLines.filter(Boolean) : [];
      const content = lines.length
        ? lines.map(l => `<div class="snap-qs-preview-line">${escapeHtml(l)}</div>`).join('')
        : '<div class="snap-qs-preview-line">暂无更多配置摘要</div>';
      const applyAttrs = `data-qs-apply-preview="1" data-qs-kind="${escapeHtml(it.kind)}" data-qs-id="${escapeHtml(it.id)}"${it.baseSchemeId ? ` data-qs-base="${escapeHtml(it.baseSchemeId)}"` : ''}${it.swipeIndex != null ? ` data-qs-swipe="${it.swipeIndex}"` : ''}`;
      const canBindChar = it.kind === 'snapshot' && !!(state.charInfo?.id);
      const canBindChat = it.kind === 'snapshot' && !!(state.charInfo?.id && state.chatId);
      const isBoundCurChar = canBindChar && state.store?.bindings?.characters?.[state.charInfo.id] === it.id;
      const isBoundCurChat = canBindChat && state.store?.bindings?.chats?.[state.chatId] === it.id;
      const bindBtnsHtml = (canBindChar || canBindChat) ? `
        ${canBindChar ? `<button type="button" class="snap-btn compact ${isBoundCurChar ? 'soft' : ''}" data-qs-bind-snap="${escapeHtml(it.id)}" data-qs-bind-scope="char">${isBoundCurChar ? '已绑当前角色' : '绑到当前角色'}</button>` : ''}
        ${canBindChat ? `<button type="button" class="snap-btn compact ${isBoundCurChat ? 'soft' : ''}" data-qs-bind-snap="${escapeHtml(it.id)}" data-qs-bind-scope="chat">${isBoundCurChat ? '已绑当前聊天' : '绑到当前聊天'}</button>` : ''}
      ` : '';
      const hasActions = showApplyBtn || !!bindBtnsHtml;
      return `
        <div class="snap-qs-preview-box" data-qs-preview-box="${escapeHtml(key)}">
          ${content}
          ${hasActions ? `<div class="snap-qs-preview-actions">${bindBtnsHtml}${showApplyBtn ? `<button type="button" class="snap-btn compact primary" ${applyAttrs}>应用</button>` : ''}</div>` : ''}
        </div>
      `;
    };

    const renderRow = (it, { active, statusTag, badgeText, key }) => {
      const isExpanded = expandedPreviewKey === key;
      const starIcon = it.starred ? ICONS.star : '';
      const modeAttr = clickMode === 'preview' ? 'data-qs-row-mode="preview"' : 'data-qs-row-mode="apply"';
      const tagHtml = statusTag
        ? `<span class="snap-qs-status ${active ? 'is-primary' : ''}">${escapeHtml(statusTag)}</span>`
        : (badgeText ? `<span class="snap-qs-tag" title="${escapeHtml(badgeText)}">${escapeHtml(badgeText)}</span>` : '');
      const previewBtnHtml = clickMode === 'apply'
        ? `<button type="button" class="snap-qs-eye-btn ${isExpanded ? 'is-open' : ''}" data-qs-preview="${escapeHtml(key)}" aria-expanded="${isExpanded ? 'true' : 'false'}" aria-label="预览配置" title="预览配置">${QS_EYE_SVG}</button>`
        : '';
      return `
        <div class="snap-qs-row-wrap ${isExpanded ? 'is-expanded' : ''}">
          <div class="snap-qs-item ${active ? 'is-active' : ''}" role="button" tabindex="0" ${modeAttr} data-qs-key="${escapeHtml(key)}" data-qs-kind="${escapeHtml(it.kind)}" data-qs-id="${escapeHtml(it.id)}" data-entry-id="qs:${escapeHtml(it.kind)}:${escapeHtml(it.id)}" data-anchor-id="qs:${escapeHtml(it.kind)}:${escapeHtml(it.id)}" ${it.baseSchemeId ? `data-qs-base="${escapeHtml(it.baseSchemeId)}"` : ''} ${it.swipeIndex != null ? `data-qs-swipe="${it.swipeIndex}"` : ''}>
            <span class="snap-qs-dot" aria-hidden="true"></span>
            <span class="snap-qs-copy">
              ${starIcon ? `<span class="snap-qs-star">${starIcon}</span>` : ''}<strong class="snap-qs-name">${escapeHtml(it.name)}</strong>
              ${it.subtitle ? `<small class="snap-qs-sub">${escapeHtml(it.subtitle)}</small>` : ''}
            </span>
            <span class="snap-qs-right">
              ${tagHtml}
              ${previewBtnHtml}
            </span>
          </div>
          ${isExpanded ? renderPreviewBlock(it, key, { showApplyBtn: clickMode === 'preview' }) : ''}
        </div>
      `;
    };

    let bodyHtml = '';
    let remainingCount = 0;
    if (activeTab === 'entries' && hasEntryTab) {
      const visibleGroups = activeEntryFilter === '__all__'
        ? entryGroups
        : entryGroups.filter(g => g.id === activeEntryFilter);
      let available = visibleLimit;
      bodyHtml = visibleGroups.map(group => {
        const appliedKey = lastActiveByKind[group.id] || '';
        const shouldFoldGreeting = activeEntryFilter === '__all__'
          && group.id === 'greeting'
          && group.items.length > 3
          && !greetingExpanded;
        let itemsToRender = group.items;
        if (shouldFoldGreeting) {
          const picked = group.items.find(it => `${it.kind}:${it.id}` === appliedKey)
            || group.items.find(it => it.isActive)
            || group.items[0];
          itemsToRender = picked ? [picked] : [];
        }
        const count = itemsToRender.length;
        itemsToRender = itemsToRender.slice(0, available);
        available -= itemsToRender.length;
        remainingCount += count - itemsToRender.length;
        if (!itemsToRender.length) return '';
        return `
          <div class="snap-qs-section">
            <div class="snap-qs-section-head">${escapeHtml(group.label)}</div>
            <div class="snap-qs-list">${itemsToRender.map(it => {
              const key = `${it.kind}:${it.id}`;
              const isApplied = !!appliedKey && key === appliedKey;
              const isCurrentGreeting = group.id === 'greeting' && !!it.isActive;
              // At most 1 .is-active per category
              const active = appliedKey ? isApplied : isCurrentGreeting;
              const badgeText = it.kind === 'greeting-lore'
                ? '开场'
                : (it.kind === 'wb-combo' ? '多书' : (it.kind === 'wb-scheme' ? '世界书' : '预设'));
              const statusTag = isApplied ? '已应用' : (isCurrentGreeting ? '当前开场' : '');
              return renderRow(it, { active, statusTag, badgeText, key });
            }).join('')}
            ${shouldFoldGreeting ? `<button type="button" class="snap-qs-expand-btn" data-qs-expand-greeting="1">展开全部 ${group.items.length} 条开场配置</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
    } else if (schemeItems.length) {
      const hasAppliedScheme = !!lastActiveSchemeId && schemeItems.some(it => it.id === lastActiveSchemeId);
      remainingCount = Math.max(0, schemeItems.length - visibleLimit);
      bodyHtml = `<div class="snap-qs-list">${schemeItems.slice(0, visibleLimit).map(it => {
        const key = `${it.kind}:${it.id}`;
        const isApplied = hasAppliedScheme && it.id === lastActiveSchemeId;
        const isBound = !!it.isBound;
        // At most 1 .is-active in schemes list
        const active = hasAppliedScheme ? isApplied : isBound;
        const statusTag = isApplied ? '已应用' : (isBound ? '已绑定' : '');
        return renderRow(it, { active, statusTag, badgeText: it.badge, key });
      }).join('')}</div>`;
    } else {
      bodyHtml = `
        <div class="snap-qs-empty">
          <div class="snap-qs-empty-text">暂无可速切的方案</div>
          <button type="button" class="snap-btn compact primary" data-qs-action="save">+ 保存当前方案</button>
        </div>
      `;
    }

    const undoBarHtml = undoBanner ? `
      <div class="snap-qs-undo-bar" role="status">
        <span class="snap-qs-undo-text">已应用「${escapeHtml(undoBanner.label)}」</span>
        <button type="button" class="snap-qs-undo-action" data-qs-action="undo">撤销</button>
        <button type="button" class="snap-qs-undo-close" data-qs-action="dismiss-undo" aria-label="关闭提示">×</button>
      </div>
    ` : '';

    let headEl = el.querySelector('.snap-qs-head');
    let mainEl = el.querySelector('.snap-qs-main');
    if (!headEl || !mainEl) {
      el.innerHTML = '<div class="snap-qs-head" title="拖动移动位置，双击重置"></div><div class="snap-qs-main"></div>' + ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(edge => `<div class="snap-qs-resize is-${edge}" data-qs-resize="${edge}" aria-hidden="true"></div>`).join('');
      headEl = el.querySelector('.snap-qs-head');
      mainEl = el.querySelector('.snap-qs-main');
      bindHeaderDrag(el, headEl);
    }

    const headKey = `${charName}|${showCat ? 1 : 0}|${effectiveIconId}|${isDark ? 1 : 0}|${accentHex}|${getCustomBrandIconVersion()}|${hasHistory ? 1 : 0}`;
    if (headEl.dataset.headKey !== headKey) {
      headEl.dataset.headKey = headKey;
      headEl.innerHTML = `
        <span class="snap-qs-title ${charName ? '' : 'is-brand'}" title="${escapeHtml(title)}">${titleHtml}</span>
        <div class="snap-qs-head-actions">
          ${hasHistory ? `<button type="button" class="snap-qs-undo-pill" data-qs-action="undo-latest" title="直接撤回上一步" aria-label="撤回上一步">${ICONS.undo}<span>撤回</span></button><button type="button" class="snap-qs-history-icon-btn" data-qs-action="history" title="操作历史" aria-label="查看操作历史">${ICONS.history || '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'}</button>` : ''}
          <button type="button" class="snap-qs-save-btn" data-qs-action="save" title="保存当前配置为新方案" aria-label="保存新方案">${ICONS.plus}<span>保存</span></button>
          <button type="button" class="snap-qs-full-btn" data-qs-action="full" title="展开完整时匣面板" aria-label="展开完整时匣面板"><span>完整面板</span><svg class="snap-qs-full-chev" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
          <button type="button" class="snap-qs-close-btn" data-qs-action="close" title="关闭速切面板" aria-label="关闭速切面板">${ICONS.close}</button>
        </div>
      `;
      if (showCat) {
        applyBrandIconToUi([headEl], { brandIconId, showHeaderCat: state.store?.settings?.showHeaderCat !== false }, accentHex);
      }
    }

    if (historyView) {
      mainEl.innerHTML = compactHistoryHtml(state.store?.historyStack, busy);
      return;
    }
    const prevBodyEl = mainEl.querySelector('.snap-qs-body');
    const prevFilterScroll = mainEl.querySelector('.snap-qs-filters')?.scrollLeft || 0;
    preserveScrollPosition(triggerEl || prevBodyEl, () => {
      mainEl.innerHTML = `
        ${buildEntryGuideBarHtml(state.store?.settings, { compact: true })}
        ${hasEntryTab ? `
          <div class="snap-qs-seg" data-seg-id="qs-mode" role="tablist" aria-label="速切分类">
            <button type="button" role="tab" aria-selected="${activeTab === 'schemes'}" class="${activeTab === 'schemes' ? 'active' : ''}" data-qs-tab="schemes">方案</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'entries'}" class="${activeTab === 'entries' ? 'active' : ''}" data-qs-tab="entries">组合</button>
          </div>
        ` : ''}
        ${filterStripHtml}
        <div class="snap-qs-body">${bodyHtml}
          ${remainingCount ? `<button type="button" class="snap-qs-expand-btn" data-qs-load-more>加载更多（剩余 ${remainingCount} 条）</button>` : ''}
        </div>
        ${undoBarHtml}
      `;
    }, { scrollEl: prevBodyEl, root: mainEl });
    if (shell.root) syncLiquidSegThumbs(shell.root);
    const nextFilters = mainEl.querySelector('.snap-qs-filters');
    if (nextFilters && prevFilterScroll > 0) nextFilters.scrollLeft = prevFilterScroll;
  }

  function collapseGuideAndPersist(mode = null) {
    const guideEl = panelEl?.querySelector?.('[data-entry-guide]');
    const nextMode = mode ? normalizeDefaultOpenMode(mode) : null;
    if (state?.store?.settings) {
      if (nextMode) state.store.settings.defaultOpenMode = nextMode;
      state.store.settings.entryPrefGuided = true;
    }
    onEntryPrefChange?.(nextMode);
    if (nextMode) {
      shell.toast?.(`已设为「${OPEN_MODE_LABELS[nextMode]}」（随时可在设置中调整）`, 'success');
    }
    if (guideEl) {
      guideEl.classList.add('is-collapsing');
      window.setTimeout(() => {
        if (isOpen) {
          render();
          applyPosition();
        } else {
          guideEl.remove();
        }
      }, 190);
    } else if (isOpen) {
      render();
      applyPosition();
    }
  }

  async function applyItemFromEl(itemEl) {
    const kind = itemEl.dataset.qsKind;
    const id = itemEl.dataset.qsId || '';
    const itemName = itemEl.closest('.snap-qs-row-wrap')?.querySelector('.snap-qs-name')?.textContent
      || itemEl.querySelector?.('.snap-qs-name')?.textContent
      || '';
    busy = true;
    panelEl?.classList.add('is-busy');
    try {
      if (kind === 'snapshot') await new Promise(resolve => window.setTimeout(resolve, 16));
      let apply;
      let activeKind;
      if (kind === 'snapshot') apply = () => onApplySnapshot?.(id, itemName);
      else if (kind === 'timeline') apply = () => onApplyTimeline?.(id, itemEl.dataset.qsBase || '', itemName);
      else if (kind === 'greeting-lore') {
        activeKind = 'greeting';
        apply = () => onApplyGreetingLore?.(Number(itemEl.dataset.qsSwipe) || 0, itemName);
      } else if (kind === 'wb-combo') {
        activeKind = 'wb-combo';
        apply = () => onApplyWbCombo?.(id, itemName);
      } else if (kind === 'wb-scheme') {
        activeKind = 'worldbook';
        const bookName = state.charWorldbooks?.primary || state.activeBook || '';
        apply = () => onApplyWbScheme?.(bookName, id, itemName);
      } else if (kind === 'pr-scheme') {
        activeKind = 'preset';
        const presetName = state.loadedPresetName || '';
        apply = () => onApplyPrScheme?.(presetName, id, itemName);
      }
      const previousHead = historyHeadKey(state.store);
      const committed = await commitQuickSwitcherSelection(apply, () => {
        if (activeKind) lastActiveByKind[activeKind] = `${kind}:${id}`;
        else lastActiveSchemeId = id;
        const head = historyHeadKey(state.store);
        if (isOpen && head && head !== previousHead) showUndoBanner(itemName || '新配置');
        else clearUndoBanner();
      });
      if (!committed) return;
      if (isOpen) {
        render(itemEl);
        applyPosition();
      }
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast(`切换失败：${formatUserError(err, '请稍后重试')}`, 'error');
    } finally {
      busy = false;
      panelEl?.classList.remove('is-busy');
    }
  }

  async function handlePanelClick(ev) {
    const rawTarget = ev.target;
    const t = rawTarget?.closest ? rawTarget : rawTarget?.parentElement;
    if (!t) return;
    const guideModeBtn = t.closest('[data-entry-guide-mode]');
    if (guideModeBtn) {
      collapseGuideAndPersist(guideModeBtn.dataset.entryGuideMode);
      return;
    }
    if (t.closest('[data-entry-guide-dismiss]')) {
      collapseGuideAndPersist(null);
      return;
    }
    const loadMore = t.closest('[data-qs-load-more]');
    if (loadMore) {
      visibleLimit += QS_PAGE_SIZE;
      render(loadMore);
      applyPosition();
      return;
    }
    const tabBtn = t.closest('[data-qs-tab]');
    if (tabBtn) {
      visibleLimit = QS_PAGE_SIZE;
      activeTab = tabBtn.dataset.qsTab === 'entries' ? 'entries' : 'schemes';
      expandedPreviewKey = '';
      render();
      applyPosition();
      return;
    }
    const filterBtn = t.closest('[data-qs-filter]');
    if (filterBtn) {
      visibleLimit = QS_PAGE_SIZE;
      activeSchemeFilter = filterBtn.dataset.qsFilter || '__all__';
      render();
      applyPosition();
      return;
    }
    const entryFilterBtn = t.closest('[data-qs-entry-filter]');
    if (entryFilterBtn) {
      visibleLimit = QS_PAGE_SIZE;
      activeEntryFilter = entryFilterBtn.dataset.qsEntryFilter || '__all__';
      expandedPreviewKey = '';
      render();
      applyPosition();
      return;
    }
    if (t.closest('[data-qs-expand-greeting]')) {
      greetingExpanded = true;
      render();
      applyPosition();
      return;
    }
    const previewToggleBtn = t.closest('[data-qs-preview]');
    if (previewToggleBtn) {
      ev.stopPropagation();
      previewPinnedPos = { x: parseFloat(panelEl.style.left) || 0, y: parseFloat(panelEl.style.top) || 0 };
      const key = previewToggleBtn.dataset.qsPreview || '';
      expandedPreviewKey = expandedPreviewKey === key ? '' : key;
      render(previewToggleBtn);
      applyPosition();
      return;
    }
    const bindBtn = t.closest('[data-qs-bind-snap]');
    if (bindBtn) {
      ev.stopPropagation();
      if (busy) return;
      busy = true;
      try {
        await onBindSnapshot?.(bindBtn.dataset.qsBindSnap, bindBtn.dataset.qsBindScope);
        if (isOpen) { render(bindBtn); applyPosition(); }
      } catch (err) {
        shell.toast(`绑定失败：${formatUserError(err)}`, 'error');
      } finally { busy = false; }
      return;
    }
    const applyPreviewBtn = t.closest('[data-qs-apply-preview]');
    if (applyPreviewBtn) {
      ev.stopPropagation();
      if (busy) return;
      await applyItemFromEl(applyPreviewBtn);
      return;
    }
    const actionBtn = t.closest('[data-qs-action]');
    if (actionBtn) {
      const act = actionBtn.dataset.qsAction;
      if (act === 'dismiss-undo') { clearUndoBanner(); if (isOpen) { render(); applyPosition(); } return; }
      if (act === 'full') {
        close({ recordMode: false });
        await onOpenFull?.();
        return;
      }
      if (act === 'save') {
        close({ recordMode: false });
        await onOpenSave?.();
        return;
      }
      if (act === 'close') return close({ recordMode: false });
      if (act === 'history' || act === 'history-back') { previewPinnedPos = null; historyView = act === 'history'; render(); return applyPosition(); }
      if (act === 'undo-latest' || act === 'undo') {
        if (busy) return;
        busy = true;
        panelEl?.classList.add('is-busy');
        try {
          if (act === 'undo' && (!undoBanner || undoBanner.headKey !== historyHeadKey(state.store))) {
            shell.toast('历史已变化，请重新选择记录', 'warning');
            return;
          }
          const res = await onUndo?.();
          if (!res?.ok || res.message) shell.toast(res?.message || '撤销未完成，请检查操作历史', 'warning');
          else shell.toast(`已撤销：${res.label || '上一步'}`, 'success');
        } catch (err) {
          shell.toast(`撤销失败：${formatUserError(err)}`, 'error');
        } finally {
          clearUndoBanner();
          busy = false;
          panelEl?.classList.remove('is-busy');
          if (isOpen) { render(); applyPosition(); }
        }
        return;
      }
    }
    const historyBtn = t.closest('[data-qs-history-id]');
    if (historyBtn) {
      if (busy) return;
      busy = true;
      try {
        clearUndoBanner();
        render();
        const res = await onUndo?.(historyBtn.dataset.qsHistoryId);
        shell.toast(res?.message || (res?.ok ? '已回到所选记录' : '恢复失败或正在执行，请稍候'), res?.ok && !res.message ? 'success' : 'warning');
      } catch (err) { shell.toast(`恢复失败：${err.message || '请重试'}`, 'error'); }
      finally { busy = false; if (isOpen) { render(); applyPosition(); } }
      return;
    }
    const itemBtn = t.closest('[data-qs-kind]');
    if (!itemBtn || busy) return;
    if (itemBtn.dataset.qsRowMode === 'preview') {
      const key = itemBtn.dataset.qsKey || `${itemBtn.dataset.qsKind}:${itemBtn.dataset.qsId || ''}`;
      previewPinnedPos = { x: parseFloat(panelEl.style.left) || 0, y: parseFloat(panelEl.style.top) || 0 };
      expandedPreviewKey = expandedPreviewKey === key ? '' : key;
      render(itemBtn);
      applyPosition();
      return;
    }
    await applyItemFromEl(itemBtn);
  }

  async function open({ source = 'edge', anchorRect = null, handleSide } = lastTrigger) {
    const el = ensurePanel();
    if (!el) return;
    const revision = ++openRevision;
    previewPinnedPos = null;
    lastTrigger = {
      source,
      anchorRect,
      handleSide: handleSide || state.store?.settings?.handleSide || 'left',
    };
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }

    isOpen = true;
    visibleLimit = QS_PAGE_SIZE;
    unregisterOverlay?.();
    unregisterOverlay = shell.registerOverlay?.(close);
    onModeChange?.('mini');
    render();
    el.hidden = false;
    el.inert = false;
    applyPosition();
    requestAnimationFrame(() => {
      if (!isOpen || revision !== openRevision) return;
      applyPosition();
      el.classList.add('is-open');
    });

    try { await refreshContext?.(); } catch (_) {}
    if (isOpen && revision === openRevision && !signal?.aborted && !qsDrag && !qsResize) {
      render();
      applyPosition();
    }
  }

  function close({ recordMode = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    historyView = false;
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    if (qsDrag) {
      qsDrag = null;
      panelEl.classList.remove('is-dragging');
      panelEl.style.transform = '';
    }
    qsResize = null;
    panelEl.classList.remove('is-resizing');
    greetingExpanded = false;
    expandedPreviewKey = '';
    clearUndoBanner();
    panelEl.inert = true;
    panelEl.classList.remove('is-open');
    shell.setMiniOpen?.(false);
    if (recordMode) onModeChange?.('mini');
    const targetEl = panelEl;
    closeTimer = window.setTimeout(() => {
      closeTimer = null;
      if (!isOpen) targetEl.hidden = true;
    }, 160);
  }

  document.addEventListener('pointerdown', ev => {
    const path = ev.composedPath();
    if (path.includes(panelEl) || path.includes(shell.host) || path.includes(shell.elLauncher)) return;
    onOutsidePointerDown?.();
    if (isOpen) close();
  }, { capture: true, signal });

  const repositionForViewport = createFrameScheduler(() => { previewPinnedPos = null; applyPosition(); }, signal);
  window.addEventListener('resize', repositionForViewport, { signal });
  window.visualViewport?.addEventListener('resize', repositionForViewport, { signal });
  window.visualViewport?.addEventListener('scroll', repositionForViewport, { signal });

  return {
    open,
    close,
    toggle: opts => (isOpen ? close() : open(opts)),
    isOpen: () => isOpen,
    reposition: applyPosition,
    refresh: () => { if (isOpen) { render(); applyPosition(); } },
  };
}
