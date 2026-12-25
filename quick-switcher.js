// Unified「迷你速切小面板（Quick Switcher）」component shared by all entries:
// edge side-bar, floating orb, and #extensionsMenu.
// Renders inside the extension Shadow DOM to inherit Liquid Glass theme & dark mode cleanly.

import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';
import {
  buildQuickSwitcherItems,
  clampQuickSwitcherPos,
  computeQuickSwitcherPosition,
  normalizeQuickSwitcherPos,
} from './quick-switcher-model.js';

const QS_DRAG_IGNORE_SELECTOR = '.snap-qs-head-actions, button, a, input, select, textarea, summary, label, [role="button"]';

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
  onApplyWbScheme,
  onApplyPrScheme,
  onUndo,
  onOpenFull,
  onOpenSave,
  onPositionChange,
  refreshContext,
  signal,
} = {}) {
  let panelEl = null;
  let isOpen = false;
  let activeTab = 'schemes'; // 'schemes' | 'entries'
  let lastTrigger = { source: 'edge', anchorRect: null, handleSide: 'left' };
  let lastActiveSchemeId = '';
  let lastActiveEntryKey = '';
  let busy = false;
  let openedAt = 0;
  let qsDrag = null;

  function persistPos(pos) {
    const clean = normalizeQuickSwitcherPos(pos);
    if (state?.store?.settings) state.store.settings.quickSwitcherPos = clean;
    onPositionChange?.(clean);
  }

  function bindHeaderDrag(el) {
    el.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      const head = ev.target?.closest?.('.snap-qs-head');
      if (!head || !el.contains(head)) return;
      if (ev.target?.closest?.(QS_DRAG_IGNORE_SELECTOR)) return;
      const rect = el.getBoundingClientRect();
      const origLeft = Number.isFinite(rect.left) ? rect.left : (parseFloat(el.style.left) || 0);
      const origTop = Number.isFinite(rect.top) ? rect.top : (parseFloat(el.style.top) || 0);
      // Lock position immediately & kill transitions BEFORE any movement to eliminate bounce
      el.classList.add('is-dragging');
      el.style.left = `${Math.round(origLeft)}px`;
      el.style.top = `${Math.round(origTop)}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'translate3d(0px, 0px, 0)';
      qsDrag = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        lastDx: 0,
        lastDy: 0,
        origLeft,
        origTop,
        width: rect.width || el.offsetWidth || 258,
        height: rect.height || el.offsetHeight || 300,
        moved: false,
      };
      try { el.setPointerCapture(ev.pointerId); } catch (_) {}
    }, { signal });

    el.addEventListener('pointermove', ev => {
      if (!qsDrag || ev.pointerId !== qsDrag.pointerId) return;
      ev.preventDefault();
      const dx = ev.clientX - qsDrag.startX;
      const dy = ev.clientY - qsDrag.startY;
      qsDrag.lastDx = dx;
      qsDrag.lastDy = dy;
      if (!qsDrag.moved && Math.hypot(dx, dy) < 3) return;
      qsDrag.moved = true;
      // Only mutate GPU transform during drag — never left/top
      el.style.transform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0)`;
    }, { signal });

    function finishDrag(ev) {
      if (!qsDrag || ev.pointerId !== qsDrag.pointerId) return;
      const finished = qsDrag;
      qsDrag = null;
      try { el.releasePointerCapture?.(ev.pointerId); } catch (_) {}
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
        el.style.left = `${clamped.left}px`;
        el.style.top = `${clamped.top}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.width = `${clamped.width}px`;
        el.style.maxHeight = `${clamped.maxHeight}px`;
        el.style.transform = '';
        // Force synchronous layout flush while .is-dragging (transition: none) is still active
        void el.offsetWidth;
        el.classList.remove('is-dragging');
        persistPos({ x: clamped.left, y: clamped.top });
      } else {
        el.style.transform = '';
        void el.offsetWidth;
        el.classList.remove('is-dragging');
      }
    }

    el.addEventListener('pointerup', finishDrag, { signal });
    el.addEventListener('pointercancel', finishDrag, { signal });

    el.addEventListener('dblclick', ev => {
      const head = ev.target?.closest?.('.snap-qs-head');
      if (!head || !el.contains(head)) return;
      if (ev.target?.closest?.(QS_DRAG_IGNORE_SELECTOR)) return;
      persistPos(null);
      applyPosition();
      shell.toast?.('已重置速切面板位置', 'info');
    }, { signal });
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
    bindHeaderDrag(panelEl);
    panelEl.addEventListener('click', handlePanelClick, { signal });
    host.appendChild(panelEl);
    return panelEl;
  }

  function applyPosition() {
    if (!panelEl || !isOpen) return;
    const vp = getViewportMetrics();
    const measuredH = panelEl.offsetHeight > 40 ? panelEl.offsetHeight : 300;
    const savedPos = normalizeQuickSwitcherPos(state.store?.settings?.quickSwitcherPos);
    if (savedPos) {
      const pos = clampQuickSwitcherPos(savedPos, {
        viewport: vp,
        panelHeight: Math.min(360, measuredH),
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
      panelHeight: Math.min(360, measuredH),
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

  function render() {
    const el = ensurePanel();
    if (!el) return;
    const charId = state.charInfo?.id || '';
    const charName = state.charInfo?.name || '';
    const activeBook = state.charWorldbooks?.primary || state.activeBook || '';
    const activePreset = state.loadedPresetName || '';
    const { schemeItems, entryItems, hasEntryTab } = buildQuickSwitcherItems({
      store: state.store,
      charId,
      charName,
      activeBook,
      activePreset,
      greetingLoreIndex: state.greetingLoreIndex,
      greetingLoreSwipeId: state.greetingLoreSwipeId,
    });

    if (!hasEntryTab && activeTab === 'entries') activeTab = 'schemes';
    const hasHistory = Array.isArray(state.store?.historyStack) && state.store.historyStack.length > 0;
    const title = charName || '时匣 Chrono';
    const titleHtml = charName
      ? escapeHtml(charName)
      : '<span class="snap-brand-name">时匣</span><span class="snap-brand-en">Chrono</span>';

    let bodyHtml = '';
    if (activeTab === 'entries' && hasEntryTab) {
      bodyHtml = `<div class="snap-qs-list">${entryItems.map(it => {
        const key = `${it.kind}:${it.id}`;
        const active = it.isActive || key === lastActiveEntryKey;
        const badgeText = it.kind === 'greeting-lore' ? '开场' : (it.kind === 'wb-scheme' ? '世界书' : '预设');
        return `
          <button type="button" class="snap-qs-item ${active ? 'is-active' : ''}" data-qs-kind="${escapeHtml(it.kind)}" data-qs-id="${escapeHtml(it.id)}" ${it.swipeIndex != null ? `data-qs-swipe="${it.swipeIndex}"` : ''}>
            <span class="snap-qs-dot" aria-hidden="true"></span>
            <span class="snap-qs-copy">
              <strong class="snap-qs-name">${escapeHtml(it.name)}</strong>
              <small class="snap-qs-sub">${escapeHtml(it.subtitle || badgeText)}</small>
            </span>
            <span class="snap-qs-tag">${badgeText}</span>
          </button>
        `;
      }).join('')}</div>`;
    } else if (schemeItems.length) {
      bodyHtml = `<div class="snap-qs-list">${schemeItems.map(it => {
        const active = it.isActive || it.id === lastActiveSchemeId;
        const iconPrefix = it.starred ? '★ ' : '';
        return `
          <button type="button" class="snap-qs-item ${active ? 'is-active' : ''}" data-qs-kind="${escapeHtml(it.kind)}" data-qs-id="${escapeHtml(it.id)}" ${it.baseSchemeId ? `data-qs-base="${escapeHtml(it.baseSchemeId)}"` : ''}>
            <span class="snap-qs-dot" aria-hidden="true"></span>
            <span class="snap-qs-copy">
              <strong class="snap-qs-name">${iconPrefix}${escapeHtml(it.name)}</strong>
              ${it.subtitle ? `<small class="snap-qs-sub">${escapeHtml(it.subtitle)}</small>` : ''}
            </span>
            ${it.badge ? `<span class="snap-qs-tag" title="${escapeHtml(it.badge)}">${escapeHtml(it.badge)}</span>` : ''}
          </button>
        `;
      }).join('')}</div>`;
    } else {
      bodyHtml = `
        <div class="snap-qs-empty">
          <div class="snap-qs-empty-text">暂无可速切的方案</div>
          <button type="button" class="snap-btn compact primary" data-qs-action="save">+ 保存当前方案</button>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="snap-qs-head" title="拖动移动位置，双击重置">
        <span class="snap-qs-title ${charName ? '' : 'is-brand'}" title="${escapeHtml(title)}">${titleHtml}</span>
        <div class="snap-qs-head-actions">
          ${hasHistory ? `<button type="button" class="snap-qs-icon-btn" data-qs-action="undo" title="撤销上一步" aria-label="撤销上一步">${ICONS.undo}</button>` : ''}
          <button type="button" class="snap-qs-full-btn" data-qs-action="full" title="展开完整时匣面板" aria-label="展开完整时匣面板">${ICONS.maximize}<span>完整面板</span></button>
        </div>
      </div>
      <div class="snap-qs-main">
        ${hasEntryTab ? `
          <div class="snap-qs-seg" role="tablist" aria-label="速切分类">
            <button type="button" role="tab" aria-selected="${activeTab === 'schemes'}" class="${activeTab === 'schemes' ? 'active' : ''}" data-qs-tab="schemes">方案</button>
            <button type="button" role="tab" aria-selected="${activeTab === 'entries'}" class="${activeTab === 'entries' ? 'active' : ''}" data-qs-tab="entries">条目</button>
          </div>
        ` : ''}
        <div class="snap-qs-body">${bodyHtml}</div>
      </div>
    `;
  }

  async function handlePanelClick(ev) {
    const t = ev.target;
    const tabBtn = t.closest('[data-qs-tab]');
    if (tabBtn) {
      activeTab = tabBtn.dataset.qsTab === 'entries' ? 'entries' : 'schemes';
      render();
      applyPosition();
      return;
    }
    const actionBtn = t.closest('[data-qs-action]');
    if (actionBtn) {
      const act = actionBtn.dataset.qsAction;
      if (act === 'full') {
        close();
        await onOpenFull?.();
        return;
      }
      if (act === 'save') {
        close();
        await onOpenSave?.();
        return;
      }
      if (act === 'undo') {
        if (busy) return;
        busy = true;
        try {
          const res = await onUndo?.();
          if (res?.ok) shell.toast(`已撤销：${res.label || '上一步'}`, 'success');
          if (isOpen) {
            render();
            applyPosition();
          }
        } finally {
          busy = false;
        }
        return;
      }
    }
    const itemBtn = t.closest('[data-qs-kind]');
    if (!itemBtn || busy) return;
    const kind = itemBtn.dataset.qsKind;
    const id = itemBtn.dataset.qsId || '';
    const itemName = itemBtn.querySelector('.snap-qs-name')?.textContent?.replace(/^★\s*/, '') || '';
    busy = true;
    try {
      if (kind === 'snapshot') {
        lastActiveSchemeId = id;
        await onApplySnapshot?.(id, itemName);
      } else if (kind === 'timeline') {
        lastActiveSchemeId = id;
        const baseId = itemBtn.dataset.qsBase || '';
        await onApplyTimeline?.(id, baseId, itemName);
      } else if (kind === 'greeting-lore') {
        lastActiveEntryKey = `${kind}:${id}`;
        const swipeIdx = Number(itemBtn.dataset.qsSwipe) || 0;
        await onApplyGreetingLore?.(swipeIdx, itemName);
      } else if (kind === 'wb-scheme') {
        lastActiveEntryKey = `${kind}:${id}`;
        const bookName = state.charWorldbooks?.primary || state.activeBook || '';
        await onApplyWbScheme?.(bookName, id, itemName);
      } else if (kind === 'pr-scheme') {
        lastActiveEntryKey = `${kind}:${id}`;
        const presetName = state.loadedPresetName || '';
        await onApplyPrScheme?.(presetName, id, itemName);
      }
      if (isOpen) {
        render();
        applyPosition();
      }
    } catch (err) {
      shell.toast(`切换失败：${err?.message || err}`, 'error');
    } finally {
      busy = false;
    }
  }

  async function open({ source = 'edge', anchorRect = null, handleSide } = {}) {
    lastTrigger = {
      source: source || 'edge',
      anchorRect: anchorRect || null,
      handleSide: handleSide || state.store?.settings?.handleSide || 'left',
    };
    const el = ensurePanel();
    if (!el) return;
    try { await refreshContext?.(); } catch (_) {}
    isOpen = true;
    openedAt = Date.now();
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

  function close() {
    if (!isOpen && (!panelEl || panelEl.hidden)) return;
    isOpen = false;
    if (panelEl) {
      panelEl.classList.remove('is-open');
      panelEl.hidden = true;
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
