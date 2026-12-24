export const DRAWER_DESKTOP_STYLE = `
@media (min-width: 1024px) {
  .snap-drawer { width: 440px; max-width: 440px; }
  .snap-root :not(svg) { font-size: max(12px, 1em); }
  .snap-title { font-size: 17px !important; line-height: 1.6; }
  .snap-tab, .snap-group-name, .snap-dashboard-heading, .snap-bp-section-title { font-size: 14.5px !important; font-weight: 650; }
  .snap-entry-name, .snap-item-name, .snap-item-trigger, .snap-input, .snap-textarea, .snap-select, .snap-dashboard-row { font-size: 14px !important; }
  .snap-entry-preview, .snap-item-preview, .snap-clamp-2, .snap-badge, .snap-note, .snap-dashboard-copy small, .snap-dashboard-label, .snap-foot-meta, .snap-bp-count { font-size: 12.5px !important; }
  .snap-root { font-size: 14px; line-height: 1.6; }
  .snap-lock-button { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 30px; padding: 0; }
  .snap-item-card:not(.is-locked) .snap-lock-button { opacity: .34; }
  .snap-item-card:not(.is-locked):hover .snap-lock-button, .snap-item-card:not(.is-locked):focus-within .snap-lock-button { opacity: 1; }
  .snap-item-card.is-locked .snap-lock-button { opacity: 1; }
  .snap-bp-fixed { flex: 0 0 auto; min-height: 0; }
}

.snap-dashboard { margin: 4px 0 12px; padding: 9px 10px; border-bottom: 1px solid var(--snap-line); }
.snap-preset-group-box { border: 0; border-radius: 0; background: transparent; overflow: visible; margin: 8px 0 14px; }
.snap-preset-group-head { padding: 7px 4px; background: color-mix(in srgb, var(--snap-accent) 6%, transparent); border-radius: 8px; }
.snap-preset-group-items { position: relative; margin: 5px 0 0 14px; padding: 3px 0 3px 10px; border-left: 1px solid var(--snap-line); }
.snap-preset-member { margin-left: 0; }
.snap-dashboard-back { display: inline-flex; align-items: center; gap: 3px; flex: 0 0 auto; padding: 6px 4px; border: 0; background: transparent; color: var(--snap-ink); font: inherit; cursor: pointer; }
.snap-tabs[hidden] { display: none !important; }
.snap-dashboard-heading { padding: 0 3px 4px; color: var(--snap-ink); }
.snap-dashboard-row { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 43px; padding: 6px 4px; text-align: left; border: 0; border-bottom: 1px solid var(--snap-line); background: transparent; color: var(--snap-ink); cursor: pointer; }
.snap-dashboard-row:last-child { border-bottom: 0; }
.snap-dashboard-row:hover { background: var(--snap-accent-soft); border-radius: 7px; }
.snap-dashboard-label { flex: 0 0 54px; color: var(--snap-muted); }
.snap-dashboard-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; line-height: 1.4; }
.snap-dashboard-copy strong, .snap-dashboard-copy small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.snap-dashboard-copy strong { font-weight: 650; }
.snap-dashboard-copy small { color: var(--snap-muted); }
.snap-dashboard-arrow { color: var(--snap-muted); font-size: 20px; }
.snap-bp-fixed { display: flex; flex-direction: column; gap: 6px; padding: 2px 2px 7px; }
.snap-bp-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.snap-bp-filters { flex-wrap: nowrap; overflow-x: auto; }
.snap-bp-count { color: var(--snap-muted); padding: 0 3px; }
.snap-bp-section { margin: 0 0 10px; }
.snap-bp-section-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 3px; font-weight: 650; }
.snap-bp-section-items { display: flex; flex-direction: column; gap: 3px; }
.snap-bp-item { display: flex; align-items: center; gap: 5px; min-height: 39px; border-bottom: 1px solid var(--snap-line); }
.snap-bp-pick { min-width: 0; flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 5px; border: 0; background: transparent; color: var(--snap-ink); text-align: left; cursor: pointer; }
.snap-bp-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.snap-bp-name small { display: block; color: var(--snap-muted); font-size: 12px; }
.snap-bp-favorite { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 30px; border: 0; border-radius: 8px; background: transparent; color: var(--snap-muted); cursor: pointer; }
.snap-bp-favorite.is-favorite { color: #d49a13; }
.snap-bp-favorite:hover { background: var(--snap-accent-soft); }
.snap-lock-button { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 30px; appearance: none; border: 0; border-radius: 8px; background: transparent; color: var(--snap-muted); cursor: pointer; transition: opacity .16s ease, background .16s ease; }
.snap-lock-button:hover, .snap-lock-button:focus-visible { background: var(--snap-accent-soft); color: var(--snap-ink); opacity: 1; }
.snap-item-card:not(.is-locked) .snap-lock-button { opacity: .34; }
.snap-item-card:not(.is-locked):hover .snap-lock-button, .snap-item-card:not(.is-locked):focus-within .snap-lock-button { opacity: 1; }
.snap-item-card.is-locked .snap-lock-button { opacity: 1; }
.snap-root .snap-bp-name small { font-size: 12.5px !important; }
.snap-subpage.is-book-picker .snap-sub-body { display: flex; flex-direction: column; overflow: hidden; }
@media (min-width: 1024px) {
  .snap-root .snap-badge, .snap-root .snap-note, .snap-root .snap-foot-meta, .snap-root .snap-dashboard-label, .snap-root .snap-dashboard-copy small, .snap-root .snap-entry-preview, .snap-root .snap-clamp-2 { font-size: 12.5px !important; }
  .snap-root .snap-entry-name, .snap-root .snap-item-name, .snap-root .snap-input, .snap-root .snap-textarea, .snap-root .snap-select { font-size: 14px !important; }
  .snap-root .snap-role-tag, .snap-root .snap-preset-desc { font-size: 12.5px !important; }
}
@media (min-width: 1024px) {
  .snap-dashboard-back { font-size: 14px !important; }
}
`;
