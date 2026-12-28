// Batch 4 styles: Preset toolbar responsive fit, L3 portal preset picker, role pills, and Entry Schemes modal upgrades (#14, #16-#20, #35).
export const PRESET_SCHEMES_POLISH_CSS = `
/* 1. Preset toolbar responsive layout (#14, #35) */
.snap-pr-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.snap-pr-head-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-pr-head-row #snap-preset-picker-btn {
  flex: 1 1 0;
  min-width: 0;
  justify-content: space-between;
}
.snap-pr-head-row .snap-wb-active-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-pr-head-row .snap-pr-trigger-meta,
.snap-pr-head-row .snap-more,
.snap-pr-action-row .snap-btn,
.snap-pr-head-row #snap-pr-schemes-btn,
.snap-pr-head-row #snap-pr-save-as-btn {
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-pr-action-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
}
@container panel (max-width: 420px) {
  .snap-pr-controls { flex-direction: column; }
  .snap-pr-head-row { flex: 1 1 auto; min-width: 0; }
  .snap-pr-controls .snap-pr-action-row {
    display: flex;
    flex-wrap: nowrap;
    gap: 5px;
  }
  .snap-pr-controls .snap-pr-action-spacer { display: block; flex: 1 1 auto; }
  .snap-pr-controls #snap-pr-save-as-btn { display: inline-flex; }
  .snap-pr-controls .snap-pr-action-row .snap-btn {
    padding-inline: 9px;
    flex-shrink: 0;
    white-space: nowrap;
  }
}

/* 2. Top-level L3 portal Preset Picker dropdown with min-width protection & favorites */
#chrono-overlay-root #snap-pr-picker-dropdown {
  min-width: min(260px, calc(100% - 16px));
  z-index: var(--z-popover, 60);
  background: var(--snap-l3-surface);
  backdrop-filter: var(--snap-l3-blur);
  -webkit-backdrop-filter: var(--snap-l3-blur);
  border: 1px solid var(--snap-l3-border);
  box-shadow: var(--snap-l3-shadow);
  pointer-events: auto;
}
.snap-pr-picker-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  border-radius: 10px;
}
.snap-pr-picker-row.is-selected {
  background: color-mix(in srgb, var(--snap-accent) 12%, transparent);
}
.snap-pr-fav-btn {
  width: 28px;
  height: 28px;
  min-width: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--snap-muted);
  border-radius: 999px;
  cursor: pointer;
  padding: 0;
}
.snap-pr-fav-btn.is-pinned {
  color: var(--snap-warn, #c27b3a);
}
.snap-pr-picker-row .snap-pr-picker-item {
  flex: 1 1 0;
  min-width: 0;
  background: transparent;
}
.snap-preset-recent-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: var(--fs-xs, 11px);
  color: var(--snap-muted);
  background: color-mix(in srgb, var(--snap-ink) 7%, transparent);
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-pr-picker-empty {
  padding: 12px 6px;
  text-align: center;
}

/* 3. Non-default role badge pill (#16) */
.snap-role-tag.is-non-default {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: var(--fs-xs, 11px);
  font-weight: 500;
  color: var(--snap-accent);
  background: color-mix(in srgb, var(--snap-accent) 11%, transparent);
}
.snap-role-tag.placeholder {
  flex-shrink: 0;
  white-space: nowrap;
}

/* 4. Entry Schemes modal upgrades (#17-#20) */
.snap-root .snap-local-schemes-sheet.is-tall {
  height: min(80vh, calc(var(--vh-visual, 100dvh) - 24px));
  max-height: min(82vh, calc(var(--vh-visual, 100dvh) - 20px));
}
.snap-ls-filter-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.snap-ls-filter-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.snap-ls-type-seg {
  flex: 1 1 0;
  min-width: 0;
}
.snap-ls-batch-toggle {
  flex-shrink: 0;
  white-space: nowrap;
}
.snap-ls-group-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.snap-ls-batch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 12px;
  background: var(--snap-l2-surface);
  border: 1px solid var(--snap-line);
}
.snap-ls-batch-count {
  font-size: var(--fs-sm, 12px);
  color: var(--snap-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.snap-ls-batch-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-btn.snap-ls-batch-del {
  color: var(--snap-ink);
  border-color: var(--snap-line);
}
.snap-btn.snap-ls-batch-del:hover:not(:disabled),
.snap-btn.snap-ls-batch-del.is-armed {
  color: var(--snap-danger, #b83b3b);
  border-color: color-mix(in srgb, var(--snap-danger, #b83b3b) 42%, transparent);
  background: color-mix(in srgb, var(--snap-danger, #b83b3b) 10%, transparent);
}
.snap-ls-group-assign {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 12px;
  background: var(--snap-l2-surface);
  border: 1px solid var(--snap-line);
}
.snap-ls-group-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.snap-ls-group-assign-acts {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
.snap-ls-batch-check {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0 2px 0 0;
  accent-color: var(--snap-accent);
  cursor: pointer;
}
.snap-ls-group-badge {
  flex-shrink: 0;
  white-space: nowrap;
  font-size: var(--fs-xs, 11px);
  padding: 1px 6px;
  border-radius: 999px;
  color: var(--snap-muted);
  background: color-mix(in srgb, var(--snap-ink) 7%, transparent);
}
/* Exact timestamp never truncated (#18) */
.snap-ls-item-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.snap-ls-item-summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-ls-item-time {
  flex-shrink: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  opacity: 0.84;
}
/* Neutral routine delete in scheme more-menu (red on hover / armed) */
.snap-ls-item-actions .snap-more-menu button.danger:not(.armed) {
  color: var(--snap-ink);
}
.snap-ls-item-actions .snap-more-menu button.danger:hover,
.snap-ls-item-actions .snap-more-menu button.danger.armed {
  color: var(--snap-danger, #b83b3b);
}
`;
