// Batch 5 CSS: Flat Fullscreen Text Editor (no box-in-box, visualViewport safe),
// Greeting Zoom height fix (#21/#22), Char desc inline header (#23),
// Series link modal & narrow hint (#25/#29/#30), Split Tags/Notes (#28/#31),
// and Snapshot Manifest selector badges (#24).

export const BATCH5_EDITOR_CARD_POLISH_CSS = `
  /* =========================================================
     1. Fullscreen Text Editor (.snap-fte-*) — Flat, No Box-in-Box
     ========================================================= */
  .snap-fte-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal, 90);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px;
    background: transparent;
    pointer-events: auto;
  }
  .snap-fte-sheet {
    width: min(760px, calc(100vw - 20px));
    height: min(86vh, calc(var(--vh-visual, 100dvh) - 20px));
    max-height: calc(var(--vh-visual, 100dvh) - 20px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: var(--snap-radius, 18px);
    background: var(--snap-popover-bg, rgba(255, 255, 255, 0.88));
    backdrop-filter: blur(22px) saturate(160%);
    -webkit-backdrop-filter: blur(22px) saturate(160%);
    border: 1px solid var(--snap-border-strong, rgba(15, 23, 42, 0.12));
    box-shadow: 0 20px 52px rgba(15, 23, 42, 0.22);
    color: var(--snap-text);
  }
  .snap-root.is-dark .snap-fte-sheet {
    background: var(--snap-popover-bg, rgba(22, 26, 36, 0.92));
    border-color: rgba(255, 255, 255, 0.14);
    box-shadow: 0 22px 56px rgba(0, 0, 0, 0.48);
  }
  .snap-fte-head {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 46px;
    padding: 8px 12px 8px 16px;
    border-bottom: 1px solid var(--snap-line, rgba(15, 23, 42, 0.08));
    background: transparent;
  }
  .snap-fte-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--fs-md, 14px);
    font-weight: 600;
    color: var(--snap-text);
  }
  .snap-fte-head-tools {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: nowrap;
  }
  .snap-fte-counter {
    flex-shrink: 0;
    white-space: nowrap;
    font-size: var(--fs-xs, 11px);
    color: var(--snap-muted);
    font-variant-numeric: tabular-nums;
  }
  .snap-fte-save-btn {
    flex-shrink: 0;
    white-space: nowrap;
  }
  .snap-fte-confirm-bar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 8px 14px;
    border-bottom: 1px solid rgba(220, 38, 38, 0.18);
    background: rgba(220, 38, 38, 0.08);
    font-size: var(--fs-sm, 12px);
  }
  .snap-fte-confirm-bar[hidden] { display: none !important; }
  .snap-fte-confirm-acts {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .snap-fte-body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 0;
    margin: 0;
    background: transparent;
    border: none;
    box-shadow: none;
  }
  .snap-fte-textarea {
    flex: 1 1 auto;
    width: 100%;
    height: 100%;
    min-height: 0;
    margin: 0;
    padding: 14px 16px 20px;
    border: none !important;
    border-radius: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    outline: none !important;
    resize: none;
    color: var(--snap-text);
    font-family: inherit;
    font-size: var(--fs-base, 13.5px);
    line-height: 1.65;
    box-sizing: border-box;
    -webkit-overflow-scrolling: touch;
  }

  /* =========================================================
     2. Greeting Zoom Height Fix (#21/#22) — Eliminate Bottom Blank
     ========================================================= */
  .snap-greet-zoom-sheet {
    height: min(86vh, calc(var(--vh-visual, 100dvh) - 24px));
    max-height: calc(var(--vh-visual, 100dvh) - 24px);
    display: flex;
    flex-direction: column;
  }
  .snap-greet-zoom-body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
  .snap-greet-zoom-body > .snap-greet-zoom-pre,
  .snap-greet-zoom-body > .snap-char-greet-rendered {
    flex: 1 0 auto;
    min-height: 0;
  }

  /* =========================================================
     3. Pure-Icon Expand Trigger & Inline Char Desc Header (#23/#33)
     ========================================================= */
  .snap-expand-icon-btn {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    min-width: 28px;
    min-height: 28px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    box-shadow: none;
    border-radius: 8px;
    color: var(--snap-muted);
    cursor: pointer;
    transition: background-color 0.14s ease, color 0.14s ease;
  }
  @media (hover: hover) and (pointer: fine) {
    .snap-expand-icon-btn:hover {
      background: rgba(var(--snap-accent-rgb, 78, 110, 129), 0.12);
      color: var(--snap-text);
    }
  }
  @media (pointer: coarse) {
    .snap-expand-icon-btn {
      width: 36px;
      height: 36px;
      min-width: 36px;
      min-height: 36px;
    }
  }
  .snap-field-head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
  }

  /* =========================================================
     4. Series Link Modal (#25), Narrow Hint (#29) & Peers (#30)
     ========================================================= */
  .snap-sl-sheet {
    width: min(520px, calc(100vw - 24px));
    height: min(82vh, calc(var(--vh-visual, 100dvh) - 24px));
    max-height: calc(var(--vh-visual, 100dvh) - 24px);
    display: flex;
    flex-direction: column;
  }
  .snap-sl-body {
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow: hidden;
    flex: 1 1 auto;
    min-height: 0;
  }
  .snap-sl-field,
  .snap-sl-search-wrap,
  .snap-sl-group-strip,
  .snap-sl-subbar,
  .snap-sl-pager,
  .snap-sl-foot {
    flex: 0 0 auto;
  }
  .snap-sl-subbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .snap-sl-list {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-right: 2px;
    -webkit-overflow-scrolling: touch;
  }
  .snap-sl-item {
    cursor: pointer;
    gap: 8px;
    align-items: center;
  }
  .snap-sl-avatar,
  .snap-series-peer-avatar {
    position: relative;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(var(--snap-accent-rgb, 78, 110, 129), 0.14);
    color: var(--snap-accent);
    font-weight: 600;
    font-size: var(--fs-sm, 12px);
  }
  .snap-sl-avatar { width: 32px; height: 32px; }
  .snap-series-peer-avatar { width: 36px; height: 36px; }
  .snap-sl-avatar .snap-thumb-img,
  .snap-series-peer-avatar .snap-thumb-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .snap-sl-foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 4px;
  }
  .snap-series-hint-strip {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .snap-series-hint-text {
    display: block;
    min-width: 0;
    line-height: 1.45;
    word-break: break-word;
  }
  .snap-series-hint-acts {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    flex-wrap: nowrap;
  }
  .snap-series-peer-list { margin-bottom: 6px; }
  .snap-series-peer-row { gap: 8px; align-items: center; }
  .snap-series-peer-main { gap: 10px; align-items: center; min-width: 0; flex: 1; }
  .snap-series-peer-acts {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .snap-series-peer-acts .snap-btn {
    flex-shrink: 0;
    white-space: nowrap;
  }

  /* =========================================================
     5. Split Tags / Notes (#28/#31) & Tag Popover Clamping
     ========================================================= */
  .snap-inline-tag-add-row {
    gap: 6px;
    margin-bottom: 8px;
  }
  .snap-inline-tag-add-row .snap-input {
    flex: 1;
    min-width: 0;
  }
  .snap-tag-pill.is-bound {
    background: var(--snap-accent);
    color: var(--snap-accent-fg, #fff);
    border-color: transparent;
  }
  .snap-tag-pill.is-unbound {
    background: transparent;
    color: var(--snap-text);
    border: 1px dashed var(--snap-border-strong, rgba(15, 23, 42, 0.22));
  }
  .snap-root.is-dark .snap-tag-pill.is-unbound {
    border-color: rgba(255, 255, 255, 0.22);
  }
  .snap-tag-create-pop {
    right: 0;
    left: auto;
    max-width: min(260px, calc(100vw - 24px));
    box-sizing: border-box;
  }

  /* =========================================================
     6. Snapshot Selector Manifest Pills (#24)
     ========================================================= */
  .snap-selector-manifest {
    margin-top: 4px;
    gap: 4px;
  }
  .snap-selector-manifest .snap-manifest-pill {
    pointer-events: none;
  }

  /* =========================================================
     7. iOS & Degraded Solid Fallback for Fullscreen Editor
     ========================================================= */
  @supports (-webkit-touch-callout: none) {
    .snap-root:not(.is-ios-blur-enabled) .snap-fte-sheet {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      background: rgba(246, 248, 251, 0.99);
    }
    .snap-root.is-dark:not(.is-ios-blur-enabled) .snap-fte-sheet {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      background: rgba(24, 28, 38, 0.99);
    }
  }
`;
