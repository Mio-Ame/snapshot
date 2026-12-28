// Batch 2 styles: Home compact save CTA (#7), lightweight live-diff highlights (Upgrade 6),
// neutral-default-to-armed history delete triggers (#6), and Quick Switcher upgrades (#40/#42/#43).

export const BATCH2_HOME_POLISH_STYLES = `
/* #7: Compact status segment row with inline 存为方案 CTA (no redundant bottom bar) */
.snap-home-seg-bar.is-with-save {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.snap-home-seg-bar.is-with-save .snap-seg.snap-home-seg {
  flex: 1 1 auto;
  min-width: 0;
}
.snap-home-seg-bar.is-with-save .snap-home-save-btn {
  flex-shrink: 0;
  white-space: nowrap;
}

/* Upgrade 6: Lightweight live-diff highlight on snapshot pills & manifest rows */
.snap-manifest-pill.is-diff {
  border-color: color-mix(in srgb, var(--snap-accent) 44%, transparent);
  background: color-mix(in srgb, var(--snap-accent) 13%, var(--snap-surface-1, transparent));
  color: var(--snap-ink);
}
.snap-manifest-pill.is-diff .snap-manifest-ico {
  color: var(--snap-accent);
}
.snap-vs-manifest-row.is-diff {
  border-color: color-mix(in srgb, var(--snap-accent) 34%, var(--snap-line));
  background: color-mix(in srgb, var(--snap-accent) 7%, transparent);
}
.snap-vs-diff-cue {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: var(--fs-xs, 11px);
  line-height: 1.4;
  flex-shrink: 0;
  white-space: nowrap;
  color: var(--snap-accent);
  background: color-mix(in srgb, var(--snap-accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--snap-accent) 28%, transparent);
}

/* #6: Routine history delete / clear buttons stay neutral at rest; red on hover/focus/active/armed */
.snap-history-toolbar .snap-btn.danger:not(.is-armed):not(.armed),
.snap-history-actions .snap-btn.danger:not(.is-armed):not(.armed) {
  color: var(--snap-ink);
  border-color: var(--snap-line);
  background: var(--snap-surface-1, transparent);
}
.snap-history-toolbar .snap-btn.danger:not(:disabled):hover,
.snap-history-toolbar .snap-btn.danger:not(:disabled):focus-visible,
.snap-history-toolbar .snap-btn.danger:not(:disabled):active,
.snap-history-actions .snap-btn.danger:not(:disabled):hover,
.snap-history-actions .snap-btn.danger:not(:disabled):focus-visible,
.snap-history-actions .snap-btn.danger:not(:disabled):active {
  color: var(--snap-danger, #c94b4b);
  border-color: color-mix(in srgb, var(--snap-danger, #c94b4b) 42%, transparent);
  background: color-mix(in srgb, var(--snap-danger, #c94b4b) 10%, transparent);
}
.snap-history-toolbar .snap-btn.danger.is-armed,
.snap-history-toolbar .snap-btn.danger.armed,
.snap-history-actions .snap-btn.danger.is-armed,
.snap-history-actions .snap-btn.danger.armed {
  color: #fff;
  border-color: var(--snap-danger, #c94b4b);
  background: var(--snap-danger, #c94b4b);
}

/* #40 & #42: Quick Switcher compact Ghost close & history icon buttons */
.snap-qs-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-qs-history-icon-btn,
.snap-qs-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: var(--snap-r-sm, 8px);
  border: 1px solid transparent;
  background: transparent;
  color: var(--snap-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: background .16s ease, color .16s ease;
}
.snap-qs-history-icon-btn:hover,
.snap-qs-history-icon-btn:focus-visible,
.snap-qs-close-btn:hover,
.snap-qs-close-btn:focus-visible {
  background: color-mix(in srgb, var(--snap-ink) 8%, transparent);
  color: var(--snap-ink);
}
@media (pointer: coarse) {
  .snap-qs-history-icon-btn,
  .snap-qs-close-btn {
    width: 32px;
    height: 32px;
  }
}

/* #43: Hide visible bottom-right resize corner graphic while keeping invisible drag hit area */
.snap-qs-resize.is-se::after {
  display: none !important;
  content: none !important;
}
`;
