// Unified Batch 1 design foundation for 时匣 · Curio (AGENTS.md v2.3).
// Covers 5-step type scale, Z-Index tokens, L0-L3 liquid glass hierarchy,
// 100% opaque sticky headers with >= specificity, iOS live-blur opt-in,
// split coarse/fine scrollbars, sculpted switches, Ghost header icons,
// sliding segmented controls, @container panel narrow/iPad responsiveness,
// Flex overflow protection, L3 floating pagination pill, scroll-to-top, and Toast undo.

export const DESIGN_FOUNDATION_STYLE = `
/* ── 1. Root Type Scale (5 steps), Z-Index Tokens & L0-L3 Luminance Ladder ── */
:host,
.snap-root {
  --fs-xs: 11px;
  --fs-sm: 12px;
  --fs-base: 13.5px;
  --fs-md: 14.5px;
  --fs-lg: 16px;
  --z-base: 1;
  --z-sticky: 10;
  --z-floating: 30;
  --z-popover: 60;
  --z-modal: 90;
  --z-toast: 120;
  --snap-l0-canvas: #f2f4f8;
  --snap-l1-surface: rgba(255, 255, 255, 0.74);
  --snap-l2-surface: rgba(246, 248, 252, 0.82);
  --snap-l3-glass: rgba(255, 255, 255, 0.85);
  --snap-sticky-solid: #f4f6fa;
}
.snap-root.is-dark {
  --snap-l0-canvas: #161920;
  --snap-l1-surface: rgba(255, 255, 255, 0.055);
  --snap-l2-surface: rgba(255, 255, 255, 0.085);
  --snap-l3-glass: rgba(24, 27, 34, 0.89);
  --snap-sticky-solid: #1b1f27;
}

.snap-badge,
.snap-count,
.snap-page-indicator,
.snap-dashboard-stat-value,
.snap-bento-value,
.snap-plan-time,
.snap-slider-head strong {
  font-variant-numeric: tabular-nums;
}

/* L1/L2 soft luminance ladder & nested card de-boxing (no white-on-white / heavy shadows) */
.snap-root:not(.is-dark) .snap-card .snap-card,
.snap-root:not(.is-dark) .snap-card .snap-group-box,
.snap-root:not(.is-dark) .snap-card .snap-entry-row {
  background: var(--snap-l2-surface);
  border-color: rgba(23, 32, 48, 0.06);
  box-shadow: none;
}

/* Single-layer surface discipline: outer positioning shells stay transparent with zero edge bleed */
.snap-home-seg-bar,
.snap-footer.is-pagination-bar,
.snap-sub-foot.is-pagination-bar,
.snap-selector-foot,
.snap-pagination,
.snap-toast-stack {
  background: transparent !important;
  border-left: none !important;
  border-right: none !important;
  border-bottom: none !important;
  box-shadow: none !important;
}

/* L3 high-readability frosted glass for popovers, menus, tag drawers & floating pagination pill */
.snap-more-menu,
.snap-popover,
.snap-tag-popover,
.snap-diff-dir-popover,
.snap-page-pill {
  background: var(--snap-l3-glass);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  z-index: var(--z-popover);
}
.snap-page-pill {
  z-index: var(--z-floating);
  border: 1px solid var(--snap-line);
  border-radius: 999px;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.08);
}
.snap-root.is-dark .snap-page-pill {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
}

/* List cards must NEVER enable per-card backdrop-filter on any platform */
.snap-card,
.snap-entry-row,
.snap-dashboard-tile,
.snap-bento-card,
.snap-bento-hero-card,
.snap-plan-card {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

/* ── 2. 100% Opaque Sticky Headers & Top Nav (Specificity >= base rules) ── */
.snap-root .snap-head,
.snap-root .snap-sub-head,
.snap-root .snap-tabs,
.snap-root .snap-sub-tabs,
.snap-root .snap-sticky-head,
.snap-root .snap-group-head.is-sticky {
  z-index: var(--z-sticky);
}
.snap-root.is-no-blur .snap-head,
.snap-root.is-no-blur .snap-sub-head,
.snap-root.is-no-blur .snap-tabs,
.snap-root.is-no-blur .snap-sub-tabs,
.snap-root.is-no-blur .snap-sticky-head,
.snap-root.is-solid-texture .snap-head,
.snap-root.is-solid-texture .snap-sub-head,
.snap-root.is-solid-texture .snap-tabs,
.snap-root.is-solid-texture .snap-sub-tabs,
.snap-root.is-solid-texture .snap-sticky-head {
  background: var(--snap-sticky-solid) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
@media (pointer: coarse) {
  .snap-root .snap-head,
  .snap-root .snap-sub-head,
  .snap-root .snap-tabs,
  .snap-root .snap-sub-tabs,
  .snap-root .snap-sticky-head,
  .snap-root.is-dark .snap-head,
  .snap-root.is-dark .snap-sub-head,
  .snap-root.is-dark .snap-tabs,
  .snap-root.is-dark .snap-sub-tabs,
  .snap-root.is-dark .snap-sticky-head {
    background: var(--snap-sticky-solid) !important;
  }
}

/* ── 3. Split Scrollbars (strictly scoped inside .snap-root) ── */
@media (pointer: coarse) {
  .snap-root,
  .snap-root * {
    scrollbar-width: none !important;
    -webkit-overflow-scrolling: touch;
  }
  .snap-root::-webkit-scrollbar,
  .snap-root *::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
}
@media (pointer: fine) {
  .snap-root .snap-body,
  .snap-root .snap-sub-body,
  .snap-root .snap-selector-list,
  .snap-root .snap-content-scroll,
  .snap-root textarea {
    scrollbar-width: thin;
    scrollbar-color: rgba(100, 116, 139, 0.30) transparent;
  }
  .snap-root .snap-body::-webkit-scrollbar,
  .snap-root .snap-sub-body::-webkit-scrollbar,
  .snap-root .snap-selector-list::-webkit-scrollbar,
  .snap-root .snap-content-scroll::-webkit-scrollbar,
  .snap-root textarea::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }
  .snap-root .snap-body::-webkit-scrollbar-thumb,
  .snap-root .snap-sub-body::-webkit-scrollbar-thumb,
  .snap-root .snap-selector-list::-webkit-scrollbar-thumb,
  .snap-root .snap-content-scroll::-webkit-scrollbar-thumb,
  .snap-root textarea::-webkit-scrollbar-thumb {
    background: rgba(100, 116, 139, 0.30);
    border-radius: 999px;
  }
  .snap-root .snap-body::-webkit-scrollbar-thumb:hover,
  .snap-root .snap-sub-body::-webkit-scrollbar-thumb:hover,
  .snap-root .snap-selector-list::-webkit-scrollbar-thumb:hover,
  .snap-root .snap-content-scroll::-webkit-scrollbar-thumb:hover,
  .snap-root textarea::-webkit-scrollbar-thumb:hover {
    background: rgba(100, 116, 139, 0.50);
  }
}

/* ── 4. Sculpted Switch, Settings Hierarchy, Sliders & Ghost Header Buttons ── */
.snap-switch,
.snap-switch.is-compact {
  width: 38px;
  height: 22px;
  border: none !important;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
}
.snap-switch::after,
.snap-switch.is-compact::after {
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22), 0 0 0 0.5px rgba(0, 0, 0, 0.04);
}
.snap-switch[aria-checked="true"]::after,
.snap-switch.is-compact[aria-checked="true"]::after {
  transform: translateX(16px);
  background: #ffffff;
}

.snap-setting-row.is-ios-blur-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--snap-line);
}
.snap-setting-main {
  min-width: 0;
  flex: 1 1 auto;
}
.snap-setting-title {
  font-size: var(--fs-base);
  font-weight: 500;
  color: var(--snap-ink);
}
.snap-card .snap-setting-row + .snap-setting-row,
.snap-card .snap-toggle-row + .snap-toggle-row {
  border-top: 1px solid var(--snap-line);
  padding-top: 10px;
  margin-top: 10px;
}
.snap-setting-desc,
.snap-toggle-desc {
  font-size: var(--fs-sm);
  color: var(--snap-muted);
  line-height: 1.45;
}

.snap-root input[type="range"] {
  accent-color: var(--snap-accent);
}
.snap-root input[type="range"]::-webkit-slider-runnable-track {
  background: linear-gradient(
    to right,
    var(--snap-accent) 0%,
    var(--snap-accent) var(--snap-range-pct, 50%),
    var(--snap-switch-track, rgba(148, 163, 184, 0.28)) var(--snap-range-pct, 50%),
    var(--snap-switch-track, rgba(148, 163, 184, 0.28)) 100%
  );
  border-radius: 999px;
}

/* Standalone Ghost header icon buttons (no fill/border/shadow/divider by default; 1:1 on touch) */
.snap-head .snap-icon-btn,
.snap-sub-head .snap-icon-btn {
  background: transparent;
  border: none;
  box-shadow: none;
  border-radius: 50%;
}
.snap-head .snap-icon-btn:hover,
.snap-sub-head .snap-icon-btn:hover,
.snap-head .snap-icon-btn:focus-visible,
.snap-sub-head .snap-icon-btn:focus-visible,
.snap-head .snap-icon-btn[aria-expanded="true"],
.snap-sub-head .snap-icon-btn[aria-expanded="true"] {
  background: rgba(var(--chrono-accent-rgb, 78, 110, 129), 0.10);
}
@media (pointer: coarse) {
  .snap-head .snap-icon-btn,
  .snap-sub-head .snap-icon-btn {
    width: 36px;
    height: 36px;
    min-width: 36px;
    min-height: 36px;
    aspect-ratio: 1 / 1;
    padding: 0;
  }
}

/* Segmented control & module tab inactive transparency + reduced-motion glide */
.snap-seg > button:not(.active),
.snap-tabs > .snap-tab:not(.active) {
  background: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
}
@media (prefers-reduced-motion: reduce) {
  .snap-seg-thumb,
  .snap-tab-thumb,
  .snap-switch::after {
    transition: none !important;
  }
}

/* Routine delete buttons stay neutral by default; crimson only on hover or armed */
.snap-btn.is-delete-neutral,
.snap-icon-btn.is-delete-neutral {
  color: var(--snap-muted);
}
.snap-btn.is-delete-neutral:hover,
.snap-icon-btn.is-delete-neutral:hover,
.snap-btn.is-armed,
.snap-icon-btn.is-armed {
  color: var(--snap-danger);
}

/* ── 5. @container panel Narrow/iPad Responsiveness & Global Flex Overflow Protection ── */
.snap-drawer {
  container-type: inline-size;
  container-name: panel snap-panel;
  min-width: min(320px, calc(100vw - 16px));
}

.snap-badge,
.snap-count,
.snap-btn,
.snap-chip,
.snap-pill-btn,
.snap-page-btn {
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-title,
.snap-sub-title,
.snap-entry-name,
.snap-item-name,
.snap-plan-name,
.snap-group-name,
.snap-migration-item-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container panel (max-width: 359px) {
  .snap-dashboard-personas,
  .snap-bento-hero {
    grid-template-columns: 1fr !important;
  }
  .snap-seg {
    flex-wrap: wrap;
    row-gap: 4px;
  }
  .snap-seg > button {
    flex: 1 1 auto;
    min-width: 0;
    padding-inline: 8px;
    font-size: var(--fs-sm);
  }
  .snap-scope-grid {
    grid-template-columns: 1fr !important;
  }
  .snap-scope-tile,
  .snap-migration-impact-row {
    min-width: 0;
  }
  .snap-scope-tile .snap-scope-title,
  .snap-migration-impact-row .snap-migration-item-name {
    white-space: normal;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

@container panel (min-width: 640px) {
  .snap-card-grid,
  .snap-char-list.is-wide-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

@media (pointer: coarse) {
  .snap-btn,
  .snap-page-btn,
  .snap-page-size-select,
  .snap-seg > button {
    min-height: 36px;
  }
}

/* ── 6. Scroll-to-Top Micro Button & Toast 5s Undo Action ── */
.snap-scroll-top-btn {
  position: absolute;
  right: 14px;
  bottom: 62px;
  z-index: var(--z-floating);
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-l3-glass);
  color: var(--snap-ink);
  font-size: var(--fs-xs);
  font-weight: 500;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 0.18s ease, transform 0.18s ease;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.10);
}
.snap-scroll-top-btn.is-visible {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}

.snap-toast-stack {
  z-index: var(--z-toast);
  pointer-events: none;
}
.snap-toast {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  pointer-events: none;
}
.snap-toast-undo-btn {
  pointer-events: auto !important;
  flex-shrink: 0;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(var(--chrono-accent-rgb, 78, 110, 129), 0.18);
  color: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  cursor: pointer;
}
.snap-toast-undo-btn:hover {
  background: rgba(var(--chrono-accent-rgb, 78, 110, 129), 0.28);
}

/* ── 7. iOS Safe Default + Opt-In Live Blur + Single Global iOS 16px Input Guard ── */
@supports (-webkit-touch-callout: none) {
  .snap-root:not(.is-ios-live-blur) .snap-drawer,
  .snap-root:not(.is-ios-live-blur) .snap-head,
  .snap-root:not(.is-ios-live-blur) .snap-sub-head,
  .snap-root:not(.is-ios-live-blur) .snap-more-menu,
  .snap-root:not(.is-ios-live-blur) .snap-popover,
  .snap-root:not(.is-ios-live-blur) .snap-page-pill,
  .snap-root:not(.is-ios-live-blur) .snap-qs-panel {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .snap-root .snap-head,
  .snap-root .snap-sub-head,
  .snap-root .snap-tabs,
  .snap-root .snap-sub-tabs,
  .snap-root .snap-sticky-head,
  .snap-root.is-dark .snap-head,
  .snap-root.is-dark .snap-sub-head,
  .snap-root.is-dark .snap-tabs,
  .snap-root.is-dark .snap-sub-tabs,
  .snap-root.is-dark .snap-sticky-head {
    background: var(--snap-sticky-solid) !important;
  }
  .snap-root.is-ios-live-blur .snap-drawer {
    backdrop-filter: blur(var(--snap-blur, 28px)) saturate(175%) !important;
    -webkit-backdrop-filter: blur(var(--snap-blur, 28px)) saturate(175%) !important;
  }
  .snap-root.is-ios-live-blur .snap-more-menu,
  .snap-root.is-ios-live-blur .snap-popover,
  .snap-root.is-ios-live-blur .snap-page-pill,
  .snap-root.is-ios-live-blur .snap-qs-panel {
    backdrop-filter: blur(24px) saturate(175%) !important;
    -webkit-backdrop-filter: blur(24px) saturate(175%) !important;
  }
  /* Single canonical iOS anti-zoom 16px rule for form inputs */
  .snap-root :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, select) {
    font-size: 16px !important;
  }
}

/* ── 8. Batch 3: Worldbook Picker L3 Portal, Opaque Sticky Group Headers & Entry Controls ── */
.snap-wb-picker-dropdown.is-portal {
  position: fixed;
  top: var(--wb-drop-top, 110px);
  left: var(--wb-drop-left, 16px);
  width: var(--wb-drop-width, min(460px, calc(100vw - 32px)));
  right: auto;
  z-index: var(--z-popover);
  background: var(--snap-l3-glass);
}
.snap-root .snap-bp-list .snap-bp-section-title,
.snap-root .snap-ss-wb-list .snap-group-head,
.snap-root.is-dark .snap-bp-list .snap-bp-section-title,
.snap-root.is-dark .snap-ss-wb-list .snap-group-head,
.snap-root.is-no-blur .snap-bp-list .snap-bp-section-title,
.snap-root.is-no-blur .snap-ss-wb-list .snap-group-head {
  background: var(--snap-sticky-solid) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
@media (pointer: coarse) {
  .snap-root .snap-bp-list .snap-bp-section-title,
  .snap-root .snap-ss-wb-list .snap-group-head,
  .snap-root.is-dark .snap-bp-list .snap-bp-section-title,
  .snap-root.is-dark .snap-ss-wb-list .snap-group-head {
    background: var(--snap-sticky-solid) !important;
  }
}
@supports (-webkit-touch-callout: none) {
  .snap-root .snap-bp-list .snap-bp-section-title,
  .snap-root .snap-ss-wb-list .snap-group-head,
  .snap-root.is-dark .snap-bp-list .snap-bp-section-title,
  .snap-root.is-dark .snap-ss-wb-list .snap-group-head {
    background: var(--snap-sticky-solid) !important;
  }
}
.snap-inline-panel.is-new-draft {
  margin-bottom: 10px;
}
.snap-wb-draft-name {
  flex: 1 1 140px;
  min-width: 0;
}
.snap-wb-search-batch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  padding: 6px 10px;
  border-radius: 12px;
  background: var(--snap-l2-surface);
  border: 1px solid var(--snap-line);
}
.snap-wb-search-batch-count {
  font-size: var(--fs-sm);
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
}
.snap-wb-search-batch-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-btn.is-wb-del {
  color: var(--snap-ink);
  border-color: var(--snap-line);
}
.snap-btn.is-wb-del:hover,
.snap-btn.is-wb-del.is-armed {
  color: var(--snap-danger, #b83b3b);
  border-color: color-mix(in srgb, var(--snap-danger, #b83b3b) 42%, transparent);
  background: color-mix(in srgb, var(--snap-danger, #b83b3b) 10%, transparent);
}
`;
