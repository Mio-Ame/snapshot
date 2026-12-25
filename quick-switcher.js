// Unified「迷你速切小面板（Quick Switcher）」component shared by all entries:
// edge side-bar, floating orb, and #extensionsMenu.
// Renders inside the extension Shadow DOM to inherit Liquid Glass theme & dark mode cleanly.

import { escapeHtml, formatUserError } from './core.js';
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
  computeQuickSwitcherPosition,
  normalizeDefaultOpenMode,
  normalizeQuickSwitcherPos,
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

function getViewportMetrics() {
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width || window.innerWidth || 1280),
    height: Math.round(vv?.height || window.innerHeight || 800),
    offsetTop: Math.round(vv?.offsetTop || 0),
  };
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
  onEntryPrefChange,
  onModeChange,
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
  let lastCharId = '';
  let lastTrigger = { source: 'edge', anchorRect: null, handleSide: 'left' };
  let lastActiveSchemeId = '';
  let lastActiveByKind = {};
  let undoBanner = null; // { label: string }
  let undoBannerTimer = null;
  let closeTimer = null;
  let busy = false;
  let openedAt = 0;
  let qsDrag = null;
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
    undoBanner = { label: String(label || '新配置') };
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
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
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

    head.addEventListener('pointermove', ev => {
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
    }, { signal: combinedSignal });

    function finishDrag(ev) {
      if (!qsDrag || ev.pointerId !== qsDrag.pointerId) return;
      const finished = qsDrag;
      qsDrag = null;
      try { head.releasePointerCapture?.(ev.pointerId); } catch (_) {}
      const dx = ev.type === 'pointercancel'
        ? finished.lastDx
        : (Number.isFinite(ev.clientX) ? ev.clientX - finished.startX : finished.lastDx);
      const dy = ev.type === 'pointercancel'
        ? finished.lastDy
        : (Number.isFinite(ev.clientY) ? ev.clientY - finished.startY : finished.lastDy);
      if (finished.moved) {
        const vp = getViewportMetrics();
        const clamped = clampQuickSwitcherPos(
          { x: finished.origLeft + dx, y: finished.origTop + dy },
          { viewport: vp, panelWidth: finished.width, panelHeight: finished.height },
        );
        panel.style.left = `${clamped.left}px`;
        panel.style.top = `${clamped.top}px`;
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
        panel.style.width = `${clamped.width}px`;
        panel.style.maxHeight = `${clamped.maxHeight}px`;
        panel.style.transform = '';
        // Force synchronous layout flush while .is-dragging (transition: none) is still active
        void panel.offsetWidth;
        panel.classList.remove('is-dragging');
        persistPos({ x: clamped.left, y: clamped.top });
      } else {
        panel.style.transform = '';
        void panel.offsetWidth;
        panel.classList.remove('is-dragging');
      }
    }

    head.addEventListener('pointerup', finishDrag, { signal: combinedSignal });
    head.addEventListener('pointercancel', finishDrag, { signal: combinedSignal });

    head.addEventListener('dblclick', ev => {
      if (ev.target?.closest?.(QS_DRAG_IGNORE_SELECTOR)) return;
      persistPos(null);
      applyPosition();
      shell.toast?.('已重置速切面板位置', 'info');
    }, { signal: combinedSignal });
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
    stopBubble(panelEl, signal);
    panelEl.addEventListener('click', handlePanelClick, { signal });
    host.appendChild(panelEl);
    return panelEl;
  }

  function applyPosition() {
    if (!panelEl || !isOpen || qsDrag) return;
    const vp = getViewportMetrics();
    const isMobile = vp.width < 640;
    const measuredH = panelEl.offsetHeight > 40 ? panelEl.offsetHeight : QS_MIN_HEIGHT;
    const estH = Math.min(QS_MAX_HEIGHT, Math.max(QS_MIN_HEIGHT, measuredH));
    const savedPos = normalizeQuickSwitcherPos(state.store?.settings?.quickSwitcherPos);
    const ignoreSaved = isMobile && (lastTrigger.source === 'ball' || lastTrigger.source === 'edge');
    if (savedPos && !ignoreSaved) {
      const pos = clampQuickSwitcherPos(savedPos, {
        viewport: vp,
        panelHeight: estH,
      });
      panelEl.style.left = `${pos.left}px`;
      panelEl.style.top = `${pos.top}px`;
      panelEl.style.right = 'auto';
      panelEl.style.bottom = 'auto';
      panelEl.style.width = `${pos.width}px`;
      panelEl.style.maxHeight = `${pos.maxHeight}px`;
      panelEl.classList.remove('from-left', 'from-right', 'from-top');
      panelEl.classList.add('from-top');
      return;
    }
    const pos = computeQuickSwitcherPosition({
      source: lastTrigger.source,
      anchorRect: lastTrigger.anchorRect,
      handleSide: lastTrigger.handleSide || state.store?.settings?.handleSide || 'left',
      viewport: vp,
      panelHeight: estH,
    });
    panelEl.style.left = `${pos.left}px`;
    panelEl.style.top = `${pos.top}px`;
    panelEl.style.right = 'auto';
    panelEl.style.bottom = 'auto';
    panelEl.style.width = `${pos.width}px`;
    panelEl.style.maxHeight = `${pos.maxHeight}px`;
    panelEl.classList.remove('from-left', 'from-right', 'from-top');
    panelEl.classList.add(pos.anchorClass);
  }

  function render(triggerEl = null) {
    const el = ensurePanel();
    if (!el) return;
    const charId = state.charInfo?.id || '';
    const charName = state.charInfo?.name || '';
    if (charId !== lastCharId) {
      lastCharId = charId;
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
      return `
        <div class="snap-qs-preview-box" data-qs-preview-box="${escapeHtml(key)}">
          ${content}
          ${showApplyBtn ? `<div class="snap-qs-preview-actions"><button type="button" class="snap-btn compact primary" ${applyAttrs}>应用</button></div>` : ''}
        </div>
      `;
    };

    const renderRow = (it, { active, statusTag, badgeText, key }) => {
      const isExpanded = expandedPreviewKey === key;
      const iconPrefix = it.starred ? '★ ' : '';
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
              <strong class="snap-qs-name">${iconPrefix}${escapeHtml(it.name)}</strong>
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
    if (activeTab === 'entries' && hasEntryTab) {
      const visibleGroups = activeEntryFilter === '__all__'
        ? entryGroups
        : entryGroups.filter(g => g.id === activeEntryFilter);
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
      bodyHtml = `<div class="snap-qs-list">${schemeItems.map(it => {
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
      el.innerHTML = '<div class="snap-qs-head" title="拖动移动位置，双击重置"></div><div class="snap-qs-main"></div>';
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
          ${hasHistory ? `<button type="button" class="snap-qs-undo-pill" data-qs-action="undo" title="撤销上一步" aria-label="撤销上一步">${ICONS.undo}<span>撤销</span></button>` : ''}
          <button type="button" class="snap-qs-save-btn" data-qs-action="save" title="保存当前配置为新方案" aria-label="保存新方案">${ICONS.plus}<span>保存</span></button>
          <button type="button" class="snap-qs-full-btn" data-qs-action="full" title="展开完整时匣面板" aria-label="展开完整时匣面板"><span>完整面板</span><svg class="snap-qs-full-chev" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
        </div>
      `;
      if (showCat) {
        applyBrandIconToUi([headEl], { brandIconId, showHeaderCat: state.store?.settings?.showHeaderCat !== false }, accentHex);
      }
    }

    const prevBodyEl = mainEl.querySelector('.snap-qs-body');
    const prevFilterScroll = mainEl.querySelector('.snap-qs-filters')?.scrollLeft || 0;
    preserveScrollPosition(triggerEl || prevBodyEl, () => {
      mainEl.innerHTML = `
        ${buildEntryGuideBarHtml(state.store?.settings, { compact: true })}
        ${hasEntryTab ? `
          <div class="snap-qs-seg" role="tablist" aria-label="速切分类">
            <button type="button" role="tab" aria-selected="${activeTab === 'schemes'}" class="${activeTab === 'schemes' ? 'active' : ''}" data-qs-tab="schemes">方案</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'entries'}" class="${activeTab === 'entries' ? 'active' : ''}" data-qs-tab="entries">组合</button>
          </div>
        ` : ''}
        ${filterStripHtml}
        <div class="snap-qs-body">${bodyHtml}</div>
        ${undoBarHtml}
      `;
    }, { scrollEl: prevBodyEl, root: mainEl });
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
    const itemName = itemEl.closest('.snap-qs-row-wrap')?.querySelector('.snap-qs-name')?.textContent?.replace(/^★\s*/, '')
      || itemEl.querySelector?.('.snap-qs-name')?.textContent?.replace(/^★\s*/, '')
      || '';
    busy = true;
    panelEl?.classList.add('is-busy');
    try {
      if (kind === 'snapshot') {
        lastActiveSchemeId = id;
        await onApplySnapshot?.(id, itemName);
      } else if (kind === 'timeline') {
        lastActiveSchemeId = id;
        const baseId = itemEl.dataset.qsBase || '';
        await onApplyTimeline?.(id, baseId, itemName);
      } else if (kind === 'greeting-lore') {
        lastActiveByKind.greeting = `${kind}:${id}`;
        const swipeIdx = Number(itemEl.dataset.qsSwipe) || 0;
        await onApplyGreetingLore?.(swipeIdx, itemName);
      } else if (kind === 'wb-combo') {
        lastActiveByKind['wb-combo'] = `${kind}:${id}`;
        await onApplyWbCombo?.(id, itemName);
      } else if (kind === 'wb-scheme') {
        lastActiveByKind.worldbook = `${kind}:${id}`;
        const bookName = state.charWorldbooks?.primary || state.activeBook || '';
        await onApplyWbScheme?.(bookName, id, itemName);
      } else if (kind === 'pr-scheme') {
        lastActiveByKind.preset = `${kind}:${id}`;
        const presetName = state.loadedPresetName || '';
        await onApplyPrScheme?.(presetName, id, itemName);
      }
      showUndoBanner(itemName || '新配置');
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
    const tabBtn = t.closest('[data-qs-tab]');
    if (tabBtn) {
      activeTab = tabBtn.dataset.qsTab === 'entries' ? 'entries' : 'schemes';
      expandedPreviewKey = '';
      render();
      applyPosition();
      return;
    }
    const filterBtn = t.closest('[data-qs-filter]');
    if (filterBtn) {
      activeSchemeFilter = filterBtn.dataset.qsFilter || '__all__';
      render();
      applyPosition();
      return;
    }
    const entryFilterBtn = t.closest('[data-qs-entry-filter]');
    if (entryFilterBtn) {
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
      const key = previewToggleBtn.dataset.qsPreview || '';
      expandedPreviewKey = expandedPreviewKey === key ? '' : key;
      render(previewToggleBtn);
      applyPosition();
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
      if (act === 'dismiss-undo') {
        clearUndoBanner();
        if (isOpen) { render(); applyPosition(); }
        return;
      }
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
      if (act === 'undo') {
        if (busy) return;
        busy = true;
        panelEl?.classList.add('is-busy');
        try {
          const res = await onUndo?.();
          clearUndoBanner();
          if (res?.ok) shell.toast(`已撤销：${res.label || '上一步'}`, 'success');
          if (isOpen) {
            render();
            applyPosition();
          }
        } finally {
          busy = false;
          panelEl?.classList.remove('is-busy');
        }
        return;
      }
    }
    const itemBtn = t.closest('[data-qs-kind]');
    if (!itemBtn || busy) return;
    if (itemBtn.dataset.qsRowMode === 'preview') {
      const key = itemBtn.dataset.qsKey || `${itemBtn.dataset.qsKind}:${itemBtn.dataset.qsId || ''}`;
      expandedPreviewKey = expandedPreviewKey === key ? '' : key;
      render(itemBtn);
      applyPosition();
      return;
    }
    await applyItemFromEl(itemBtn);
  }

  async function open({ source = 'edge', anchorRect = null, handleSide } = {}) {
    lastTrigger = {
      source: source || 'edge',
      anchorRect: anchorRect || null,
      handleSide: handleSide || state.store?.settings?.handleSide || 'left',
    };
    const el = ensurePanel();
    if (!el) return;
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    try { await refreshContext?.(); } catch (_) {}
    isOpen = true;
    openedAt = Date.now();
    onModeChange?.('mini');
    render();
    el.hidden = false;
    applyPosition();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!isOpen) return;
        applyPosition();
        el.classList.add('is-open');
      });
    } else {
      el.classList.add('is-open');
    }
  }

  function close({ recordMode = true } = {}) {
    if (!isOpen && (!panelEl || panelEl.hidden)) return;
    isOpen = false;
    greetingExpanded = false;
    expandedPreviewKey = '';
    clearUndoBanner();
    if (recordMode) onModeChange?.('mini');
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (panelEl) {
      panelEl.classList.remove('is-open');
      const targetEl = panelEl;
      closeTimer = window.setTimeout(() => {
        closeTimer = null;
        if (!isOpen && targetEl) targetEl.hidden = true;
      }, 160);
    }
  }

  // Close when clicking outside Quick Switcher (ignore the opening click window & launcher ear itself)
  document.addEventListener('pointerdown', ev => {
    if (!isOpen) return;
    if (Date.now() - openedAt < 120) return;
    const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
    if (panelEl && path.includes(panelEl)) return;
    if (shell.elEar && path.includes(shell.elEar)) return;
    close();
  }, { capture: true, signal });

  document.addEventListener('keydown', ev => {
    if (isOpen && ev.key === 'Escape') {
      ev.stopPropagation();
      close();
    }
  }, { capture: true, signal });

  window.addEventListener('resize', () => {
    if (isOpen) applyPosition();
  }, { signal });
  window.visualViewport?.addEventListener('resize', () => {
    if (isOpen) applyPosition();
  }, { signal });

  return {
    open,
    close,
    toggle: opts => (isOpen ? close() : open(opts)),
    isOpen: () => isOpen,
    refresh: () => { if (isOpen) { render(); applyPosition(); } },
  };
}
