export const DRAWER_DESKTOP_STYLE = `
@media (min-width: 1024px) {
  .snap-title { font-size: var(--chrono-fs-page-title); line-height: 1.45; }
  .snap-tab, .snap-group-name, .snap-dashboard-heading, .snap-bp-section-title { font-size: var(--chrono-fs-section); font-weight: 600; }
  .snap-entry-name, .snap-item-name, .snap-item-trigger, .snap-dashboard-row { font-size: var(--chrono-fs-item); }
  .snap-input, .snap-textarea, .snap-select { font-size: var(--chrono-fs-control); }
  .snap-entry-preview, .snap-item-preview, .snap-clamp-2, .snap-note, .snap-dashboard-copy small, .snap-dashboard-label, .snap-foot-meta, .snap-bp-count { font-size: var(--chrono-fs-meta); }
  .snap-badge { font-size: var(--chrono-fs-micro); }
  .snap-root { font-size: var(--chrono-fs-body); line-height: 1.55; }
  .snap-lock-button { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 30px; padding: 0; }
  .snap-bp-fixed { flex: 0 0 auto; min-height: 0; }
}

.snap-dashboard { display: flex; flex-direction: column; gap: 9px; margin: 4px 0 12px; padding: 0 2px; border: 0; }
.snap-dashboard-personas, .snap-dashboard-stats { display: grid; min-width: 0; gap: 8px; }
.snap-dashboard-personas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.snap-dashboard-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.snap-dashboard-tile {
  appearance: none;
  min-width: 0;
  border: 1px solid var(--snap-tile-border);
  border-radius: 18px;
  background: var(--snap-tile);
  color: var(--snap-ink);
  box-shadow: var(--snap-tile-shadow);
  font: inherit;
  cursor: pointer;
  transition: transform .16s ease, filter .16s ease, box-shadow .16s ease;
}
.snap-dashboard-tile:hover, .snap-dashboard-tile:focus-visible { transform: translateY(-1px); background: var(--snap-tile-hover); box-shadow: 0 6px 18px rgba(24, 34, 42, .08); }
.snap-dashboard-tile:active { transform: translateY(0); }
.snap-dashboard-persona { display: flex; align-items: center; gap: 10px; min-height: 74px; padding: 12px; text-align: left; }
.snap-dashboard-avatar { position: relative; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 42px; width: 42px; height: 42px; overflow: hidden; border: 1px solid var(--snap-line); border-radius: 14px; background: var(--snap-card-strong); color: var(--snap-muted); }
.snap-dashboard-avatar > svg { width: 19px; height: 19px; }
.snap-dashboard-avatar .snap-thumb-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.snap-dashboard-persona-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 2px; }
.snap-dashboard-persona-copy strong { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; line-height: 1.32; font-weight: 650; }
.snap-dashboard-persona-copy small { display: flex; align-items: center; gap: 5px; min-width: 0; color: var(--snap-muted); font-size: 12px; line-height: 1.3; overflow: visible; }
.snap-dashboard-persona-copy small > span { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.snap-dashboard-persona-copy small.is-current { color: var(--snap-ok); }
.snap-dashboard-persona-copy small i { width: 6px; height: 6px; flex: 0 0 6px; flex-shrink: 0; margin-left: 2px; border-radius: 50%; background: var(--snap-ok); box-shadow: 0 0 0 2px var(--snap-ok-soft); }
.snap-dashboard-stat {
  display: grid;
  grid-template-rows: auto 1fr auto;
  align-items: start;
  gap: 4px;
  min-height: 92px;
  padding: 11px 12px 10px;
  text-align: left;
}
.snap-dashboard-stat-eyebrow {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--snap-muted);
  font-size: 12px;
  line-height: 1.25;
  white-space: nowrap;
}
.snap-dashboard-stat-eyebrow svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.snap-dashboard-stat-value {
  align-self: center;
  width: 100%;
  overflow: hidden;
  color: var(--snap-ink);
  font-size: 18px;
  line-height: 1.2;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-dashboard-stat-sub {
  display: block;
  width: 100%;
  overflow: hidden;
  color: var(--snap-meta-ink, #64748B);
  font-size: var(--chrono-fs-meta, 11.5px);
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
}

@container snap-panel (min-width: 580px) {
  .snap-scope-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .snap-dashboard-stat-value {
    font-size: 20px;
  }
}
@container snap-panel (max-width: 390px) {
  .snap-dashboard-stat {
    padding: 10px 9px 9px;
  }
  .snap-dashboard-stat-value {
    font-size: 15.5px;
  }
  .snap-dashboard-persona {
    padding: 10px;
    gap: 8px;
  }
  .snap-dashboard-avatar {
    flex: 0 0 36px;
    width: 36px;
    height: 36px;
  }
}
.snap-entry-list:has(> .snap-preset-group-box) { gap: 7px; }
.snap-preset-group-box { border: 0; border-radius: 0; background: transparent; overflow: visible; }
.snap-preset-group-box > .snap-group-head { padding: 7px 10px; background: var(--snap-inset); border: 1px solid var(--snap-line); border-radius: 11px; }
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
.snap-bp-mode { display: flex; align-items: center; gap: 5px; min-width: 0; padding: 1px 2px; color: var(--snap-muted); font-size: 12px; }
.snap-bp-mode > span { flex: 0 0 auto; }
.snap-bp-mode button { min-width: 0; padding: 4px 7px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--snap-muted); font: inherit; font-size: 12px; cursor: pointer; }
.snap-bp-mode button.active { border-color: var(--snap-tile-border); background: var(--snap-tile); color: var(--snap-ink); font-weight: 650; }
.snap-bp-mode button:hover { background: var(--snap-accent-soft); color: var(--snap-ink); }
.snap-bp-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.snap-bp-filters { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none !important; }
.snap-bp-filters::-webkit-scrollbar { display: none !important; width: 0; height: 0; }
.snap-bp-count { color: var(--snap-muted); padding: 0 3px; }
.snap-bp-section { margin: 0 0 10px; }
.snap-bp-section-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 3px; font-weight: 650; }
.snap-bp-section-items { display: flex; flex-direction: column; gap: 3px; }
.snap-bp-item { display: flex; align-items: center; gap: 5px; min-height: 39px; border-bottom: 1px solid var(--snap-line); }
.snap-bp-pick { min-width: 0; flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 5px; border: 0; background: transparent; color: var(--snap-ink); text-align: left; cursor: pointer; }
.snap-bp-name { display: flex; min-width: 0; flex-direction: column; overflow: hidden; text-overflow: ellipsis; white-space: normal; }
.snap-bp-primary { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.snap-bp-name small { display: block; overflow: hidden; color: var(--snap-muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.snap-wb-active-label { display: flex; min-width: 0; flex: 1; flex-direction: column; overflow: hidden; text-align: left; line-height: 1.25; }
.snap-wb-active-label strong, .snap-wb-active-label small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.snap-wb-active-label strong { font-size: 14px; font-weight: 650; }
.snap-wb-active-label small { color: var(--snap-muted); font-size: 12px; }
.snap-bp-favorite { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 30px; border: 0; border-radius: 8px; background: transparent; color: var(--snap-muted); cursor: pointer; }
.snap-bp-favorite.is-favorite { color: #d49a13; }
.snap-bp-favorite:hover { background: var(--snap-accent-soft); }
.snap-lock-button {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 30px;
  padding: 0;
  appearance: none;
  border: 1px solid var(--snap-line);
  border-radius: 50%;
  background: var(--snap-card);
  color: var(--snap-muted);
  cursor: pointer;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  transition: background-color .16s ease, border-color .16s ease, color .16s ease;
}
.snap-lock-button:hover,
.snap-lock-button:focus-visible {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
  color: var(--snap-ink);
}
.snap-lock-button.is-locked {
  background: var(--snap-accent-soft);
  border-color: color-mix(in srgb, var(--snap-accent) 38%, transparent);
  color: var(--snap-accent);
}
.snap-subpage.is-book-picker .snap-sub-body { display: flex; flex-direction: column; overflow: hidden; }
.snap-chip-strip.snap-name-suggestions { flex-wrap: wrap; overflow: visible; }
.snap-name-suggestions > .snap-chip { display: block; min-width: 0; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.snap-btn.snap-migration-open,
.snap-footer #snap-save-new-btn {
  height: 36px;
  padding: 0 15px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.snap-btn.snap-migration-open {
  background: var(--snap-btn-bg);
  color: var(--snap-ink);
  border-color: var(--snap-btn-border);
  box-shadow: none;
}
.snap-btn.snap-migration-open:hover:not(:disabled) {
  background: var(--snap-btn-bg-hover);
}
.snap-wb-mount-chip {
  height: 29px;
  padding: 0 10px;
}
.snap-migration-notice { color: var(--snap-warn); text-align: left; cursor: pointer; }
.snap-migration-notice > span:last-child { flex-shrink: 0; }
.snap-migration-notice > span:last-child svg { transform: rotate(-90deg); }
.snap-migration-reference { display: inline-flex; align-items: center; gap: 5px; padding: 3px 0; background: transparent; color: var(--snap-warn); cursor: pointer; text-align: left; font-size: 12.5px; }
.snap-migration-reference:hover { text-decoration: underline; }
.snap-batch-strip { flex-wrap: wrap; }
.snap-batch-strip > .snap-row-nowrap { margin-inline-start: auto; }
.snap-migration-step { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; min-width: 0; overflow: hidden; }
.snap-migration-step h3 { display: flex; align-items: center; justify-content: space-between; margin: 0; font-size: 14.5px; font-weight: 650; min-width: 0; }
.snap-migration-step p { margin: 0; font-size: 12.5px; }
.snap-migration-step .snap-field { width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; }
.snap-migration-versions { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 7px; align-items: end; }
.snap-migration-versions > span { align-self: end; padding-bottom: 4px; color: var(--snap-muted); }
.snap-migration-versions select { width: 100%; }
.snap-migration-list { display: grid; gap: 3px; }
.snap-migration-list .snap-check-item { padding: 7px 4px; border-bottom: 1px solid var(--snap-line); }
.snap-migration-list .snap-check-item:last-child { border-bottom: 0; }
.snap-sub-foot #snap-vm-apply,
.snap-sub-foot #snap-vm-undo {
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.snap-migration-list label > span { min-width: 0; overflow-wrap: anywhere; }
.snap-migration-list strong { display: block; font-size: 14px; font-weight: 600; }
.snap-migration-list small { display: block; color: var(--snap-muted); font-size: 12.5px; }
@media (min-width: 1024px) {
  .snap-root .snap-badge, .snap-root .snap-note, .snap-root .snap-foot-meta, .snap-root .snap-dashboard-label, .snap-root .snap-dashboard-copy small, .snap-root .snap-entry-preview, .snap-root .snap-clamp-2 { font-size: 12.5px !important; }
  .snap-root .snap-entry-name, .snap-root .snap-item-name { font-size: 14px !important; }
  .snap-root .snap-role-tag, .snap-root .snap-preset-desc { font-size: 12.5px !important; }
}
@media (min-width: 1024px) and (pointer: fine) {
  .snap-root .snap-input, .snap-root .snap-textarea, .snap-root .snap-select { font-size: 14px !important; }
}
@media (min-width: 1024px) {
  .snap-dashboard-back { font-size: 14px !important; }
}
`;
