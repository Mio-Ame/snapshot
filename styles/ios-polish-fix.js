// Unified iOS & Cross-Platform Liquid Glass, Sticky Header, Overlay, Toast,
// Toolbar, Pagination, and Character Card Polish for 时匣 · Curio.
// Loaded at the end of CHRONO_POLISH_STYLE to guarantee clean cascade precedence.

export const IOS_POLISH_FIX_STYLE = `
/* =========================================================
   1. L3 Frosted Glass Tokens & Texture Isolation (#1, #2, #10, #15, #16)
   ========================================================= */
:host,
.snap-root {
  --snap-l3-sticky: rgba(246, 248, 252, 0.82);
  --snap-l3-surface: rgba(246, 248, 252, 0.84);
  --snap-l3-border: rgba(255, 255, 255, 0.68);
  --snap-l3-shadow: 0 16px 42px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.55);
  --snap-l3-blur: blur(24px) saturate(185%);
}
.snap-root.is-dark {
  --snap-l3-sticky: rgba(24, 28, 38, 0.86);
  --snap-l3-surface: rgba(24, 28, 38, 0.88);
  --snap-l3-border: rgba(255, 255, 255, 0.16);
  --snap-l3-shadow: 0 18px 46px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.10);
}

/* Texture hint under texture presets */
.snap-texture-hint {
  margin: 8px 2px 0;
  font-size: var(--fs-xs, 11px);
  color: var(--snap-muted);
  line-height: 1.4;
}

/* Main shell & L3 overlays enable backdrop-filter via @supports whenever NOT solid texture */
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-drawer,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-qs-panel {
    backdrop-filter: var(--snap-glass-filter, blur(28px) saturate(180%)) !important;
    -webkit-backdrop-filter: var(--snap-glass-filter, blur(28px) saturate(180%)) !important;
  }

  /* L3 High-Readability Frosted Sticky Headers & Subpage Headers (#10) */
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-header,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-head,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-sub-head,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-sticky-head,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-bp-list .snap-bp-section-title,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-ss-wb-list .snap-group-head,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-ls-combo-book .snap-group-head,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-group-head.is-sticky,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-live-script-group > .snap-group-head {
    background: var(--snap-l3-sticky) !important;
    backdrop-filter: blur(24px) saturate(185%) !important;
    -webkit-backdrop-filter: blur(24px) saturate(185%) !important;
    border-bottom: 1px solid var(--snap-l3-border);
  }

  /* L3 Frosted Glass for ALL Secondary Modals, Pickers, Menus, Popovers & Pagination Pill (#15, #16) */
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-local-schemes-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-bg-picker-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-vd-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-greet-zoom-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-sl-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-tp-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-selector-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-temp-avatar-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-vm-inspector-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-ss-avatar-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-cropper-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-fte-sheet,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-wb-picker-dropdown,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-pr-picker-dropdown,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-more-menu,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-popover,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-group-popover,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-tag-create-pop,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-batch-tag-pop,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-vd-dir-pop,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-page-pill,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-toast,
  .snap-root:not(.is-solid-texture):not(.is-no-blur) .snap-glass-menu {
    background: var(--snap-l3-surface) !important;
    background-image: none !important;
    backdrop-filter: blur(26px) saturate(185%) !important;
    -webkit-backdrop-filter: blur(26px) saturate(185%) !important;
    border-color: var(--snap-l3-border) !important;
    box-shadow: var(--snap-l3-shadow);
  }
}

/* Solid Texture & Fallback Mode: 100% Opaque Solid with Full Styling Intact (No Collapse) */
.snap-root.is-solid-texture .snap-header,
.snap-root.is-solid-texture .snap-head,
.snap-root.is-solid-texture .snap-sub-head,
.snap-root.is-solid-texture .snap-sticky-head,
.snap-root.is-solid-texture .snap-bp-list .snap-bp-section-title,
.snap-root.is-solid-texture .snap-ss-wb-list .snap-group-head,
.snap-root.is-solid-texture .snap-ls-combo-book .snap-group-head,
.snap-root.is-solid-texture .snap-group-head.is-sticky,
.snap-root.is-solid-texture .snap-live-script-group > .snap-group-head,
.snap-root.is-no-blur .snap-header,
.snap-root.is-no-blur .snap-head,
.snap-root.is-no-blur .snap-sub-head,
.snap-root.is-no-blur .snap-sticky-head,
.snap-root.is-no-blur .snap-bp-list .snap-bp-section-title,
.snap-root.is-no-blur .snap-ss-wb-list .snap-group-head {
  background: var(--snap-sticky-solid) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.snap-root.is-solid-texture .snap-local-schemes-sheet,
.snap-root.is-solid-texture .snap-bg-picker-sheet,
.snap-root.is-solid-texture .snap-vd-sheet,
.snap-root.is-solid-texture .snap-greet-zoom-sheet,
.snap-root.is-solid-texture .snap-sl-sheet,
.snap-root.is-solid-texture .snap-tp-sheet,
.snap-root.is-solid-texture .snap-selector-sheet,
.snap-root.is-solid-texture .snap-temp-avatar-sheet,
.snap-root.is-solid-texture .snap-vm-inspector-sheet,
.snap-root.is-solid-texture .snap-ss-avatar-sheet,
.snap-root.is-solid-texture .snap-cropper-sheet,
.snap-root.is-solid-texture .snap-fte-sheet,
.snap-root.is-solid-texture .snap-wb-picker-dropdown,
.snap-root.is-solid-texture .snap-pr-picker-dropdown,
.snap-root.is-solid-texture .snap-more-menu,
.snap-root.is-solid-texture .snap-popover,
.snap-root.is-solid-texture .snap-group-popover,
.snap-root.is-solid-texture .snap-tag-create-pop,
.snap-root.is-solid-texture .snap-batch-tag-pop,
.snap-root.is-solid-texture .snap-vd-dir-pop,
.snap-root.is-solid-texture .snap-page-pill,
.snap-root.is-solid-texture .snap-toast,
.snap-root.is-solid-texture .snap-glass-menu {
  background: var(--snap-solid) !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-color: var(--snap-line) !important;
}

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .snap-root .snap-header,
  .snap-root .snap-head,
  .snap-root .snap-sub-head,
  .snap-root .snap-sticky-head,
  .snap-root .snap-bp-list .snap-bp-section-title,
  .snap-root .snap-ss-wb-list .snap-group-head {
    background: var(--snap-sticky-solid) !important;
  }
  .snap-root .snap-local-schemes-sheet,
  .snap-root .snap-bg-picker-sheet,
  .snap-root .snap-vd-sheet,
  .snap-root .snap-greet-zoom-sheet,
  .snap-root .snap-sl-sheet,
  .snap-root .snap-tp-sheet,
  .snap-root .snap-selector-sheet,
  .snap-root .snap-fte-sheet,
  .snap-root .snap-wb-picker-dropdown,
  .snap-root .snap-pr-picker-dropdown,
  .snap-root .snap-more-menu,
  .snap-root .snap-popover,
  .snap-root .snap-page-pill,
  .snap-root .snap-toast,
  .snap-root .snap-glass-menu {
    background: var(--snap-solid) !important;
  }
}

/* =========================================================
   2. Single-Layer Toast Discipline — Zero Outer Box Bleed (#6)
   ========================================================= */
.snap-root .snap-toast-stack {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  overflow: visible !important;
  padding: 0 !important;
  margin: 0 !important;
}
.snap-root .snap-toast {
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px !important;
  border: 1px solid var(--snap-l3-border);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16) !important;
  overflow: hidden;
}
.snap-root.is-dark .snap-toast {
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.44) !important;
}

/* =========================================================
   3. Pure '<' Back Icon Button in Top Header (#15)
   ========================================================= */
.snap-header .snap-dashboard-back {
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--snap-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.snap-header .snap-dashboard-back:hover {
  background: var(--snap-head-hover-bg, rgba(15, 23, 42, 0.06));
}
@media (pointer: coarse) {
  .snap-header .snap-dashboard-back {
    width: 36px;
    height: 36px;
    min-width: 36px;
    min-height: 36px;
    aspect-ratio: 1 / 1;
  }
}

/* =========================================================
   4. Custom L3 Glass Select Menu & Compact Triggers (#8, #9, #11, #16)
   ========================================================= */
.snap-glass-menu {
  position: fixed;
  z-index: calc(var(--z-modal, 90) + 15);
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px;
  max-height: 260px;
  overflow-y: auto;
  border-radius: 14px;
  border: 1px solid var(--snap-l3-border);
  pointer-events: auto;
  box-sizing: border-box;
}
.snap-glass-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 32px;
  padding: 5px 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: var(--fs-sm, 12.5px);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}
.snap-glass-menu-item:hover,
.snap-glass-menu-item:focus-visible {
  background: rgba(var(--chrono-accent-rgb, 78, 110, 129), 0.12);
  outline: none;
}
.snap-glass-menu-item.is-selected {
  color: var(--snap-accent);
  background: rgba(var(--chrono-accent-rgb, 78, 110, 129), 0.14);
  font-weight: 600;
}
.snap-glass-menu-check {
  font-size: 12px;
  flex-shrink: 0;
}

.snap-page-size-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 32px;
  min-height: 32px;
  padding: 0 8px 0 6px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.snap-page-size-btn:hover,
.snap-page-size-btn.is-open {
  background: var(--snap-head-hover-bg, rgba(15, 23, 42, 0.06));
}
.snap-page-pill .snap-page-indicator {
  font-size: 12.5px !important;
  line-height: 1;
}

.snap-wb-sort-btn {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  height: 34px;
  min-height: 34px;
  padding: 0 10px 0 12px;
  border-radius: 999px;
  border: 1px solid var(--snap-btn-border, rgba(15, 23, 42, 0.11));
  background: var(--snap-btn-bg, rgba(255, 255, 255, 0.56));
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-wb-sort-btn:hover,
.snap-wb-sort-btn.is-open {
  background: var(--snap-btn-bg-hover);
}
.snap-wb-sort-chev {
  display: inline-flex;
  align-items: center;
  opacity: 0.72;
  transition: transform 0.16s ease;
}
.snap-wb-sort-btn.is-open .snap-wb-sort-chev {
  transform: rotate(180deg);
}

/* =========================================================
   5. Worldbook & Shared Toolbar Flex Layout (#8, #9)
   ========================================================= */
.snap-wb-head-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-wb-head-row .snap-wb-selector-btn {
  flex: 1 1 0;
  min-width: 0;
  justify-content: space-between !important;
  text-align: left;
}
.snap-wb-active-label {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  overflow: hidden;
}
.snap-wb-active-label strong,
.snap-wb-active-label small {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}
.snap-wb-head-row .snap-wb-schemes-btn,
.snap-wb-head-row .snap-more {
  flex-shrink: 0;
}
.snap-tb-row.snap-tb-search-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-tb-row.snap-tb-search-row .snap-input-wrap {
  flex: 1 1 120px;
  min-width: 0;
}
.snap-tb-row.snap-tb-search-row .snap-input-wrap input {
  font-size: 13.5px !important;
  min-width: 0;
  width: 100%;
}
.snap-tb-filter-chip {
  font-size: 12.5px !important;
}
@container panel (max-width: 359px) {
  .snap-tb-row.snap-tb-search-row {
    flex-wrap: wrap;
  }
  .snap-tb-row.snap-tb-search-row .snap-input-wrap {
    flex: 1 1 100%;
  }
}

/* =========================================================
   6. Pagination Clickability & Touch Targets (#11, #14)
   ========================================================= */
.snap-footer.is-pagination-bar,
.snap-sub-foot.is-pagination-bar,
.snap-sl-pager,
.snap-bp-section-pager {
  position: relative;
  z-index: var(--z-floating, 30);
  pointer-events: auto;
}
.snap-pagination {
  pointer-events: none;
}
.snap-page-pill {
  pointer-events: auto !important;
  position: relative;
  z-index: var(--z-floating, 30);
}
@media (pointer: coarse) {
  .snap-page-pill .snap-page-btn.is-round,
  .snap-page-pill .snap-page-indicator,
  .snap-page-pill .snap-page-size-btn,
  .snap-wb-sort-btn,
  .snap-tb-filter-chip {
    min-height: 36px !important;
    height: 36px !important;
  }
  .snap-page-pill .snap-page-btn.is-round {
    min-width: 36px !important;
    width: 36px !important;
  }
  .snap-glass-menu-item {
    min-height: 38px;
  }
}

/* =========================================================
   7. Home Status Seg Bar Alignment (#7)
   ========================================================= */
.snap-home-seg-bar.is-with-save {
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  width: 100%;
  box-sizing: border-box;
}
.snap-home-seg-bar.is-with-save .snap-seg.snap-home-seg {
  flex: 1 1 0 !important;
  min-width: 0 !important;
}
.snap-home-seg-bar.is-with-save .snap-home-save-btn {
  flex: 0 0 auto !important;
  flex-shrink: 0 !important;
  white-space: nowrap !important;
  height: 34px;
}

/* =========================================================
   8. Left-Align Book Capsules, Unified Expand Buttons & Char Desc Edit (#12, #13, #17)
   ========================================================= */
.snap-btn.snap-char-book-name {
  justify-content: space-between !important;
  text-align: left !important;
  gap: 6px;
  min-width: 0;
  flex: 1 1 0;
  padding-inline: 10px 8px;
}
.snap-char-book-name-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}
.snap-char-book-jump-ico {
  flex-shrink: 0;
  opacity: 0.62;
  display: inline-flex;
  align-items: center;
}

/* Unified Fullscreen Expand Icon Button (#13) */
.snap-expand-icon-btn {
  width: 32px !important;
  height: 32px !important;
  min-width: 32px !important;
  min-height: 32px !important;
  padding: 0 !important;
  border-radius: 10px !important;
  border: 1px solid var(--snap-btn-border, rgba(15, 23, 42, 0.11)) !important;
  background: var(--snap-btn-bg, rgba(255, 255, 255, 0.56)) !important;
  color: var(--snap-ink) !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0;
  vertical-align: middle;
}
.snap-expand-icon-btn:hover,
.snap-expand-icon-btn:focus-visible {
  background: var(--snap-btn-bg-hover, rgba(15, 23, 42, 0.08)) !important;
  border-color: var(--snap-line-strong, rgba(15, 23, 42, 0.18)) !important;
}
@media (pointer: coarse) {
  .snap-expand-icon-btn {
    width: 36px !important;
    height: 36px !important;
    min-width: 36px !important;
    min-height: 36px !important;
    aspect-ratio: 1 / 1;
  }
}

/* Char Description Edit Mode Cancel Button Emphasis (#17) */
.snap-char-desc-cancel-btn {
  border: 1px solid var(--snap-line-strong, rgba(15, 23, 42, 0.18)) !important;
  background: var(--snap-btn-bg, rgba(255, 255, 255, 0.66)) !important;
  color: var(--snap-ink) !important;
  font-weight: 500;
}
.snap-root.is-dark .snap-char-desc-cancel-btn {
  border-color: rgba(255, 255, 255, 0.20) !important;
  background: rgba(255, 255, 255, 0.10) !important;
}
`;
