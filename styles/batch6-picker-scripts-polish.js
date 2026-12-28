// Batch 6 CSS: smart middle-ellipsis theme names, active dot without [当前] pill,
// star favorite buttons, and tavern-helper script group spacing & batch controls.

export const BATCH6_PICKER_SCRIPTS_POLISH_CSS = `
/* Theme cards: wrapper + hit button + compact star button (keeps 2-col height & symmetry) */
.snap-live-theme-card,
.snap-tp-card {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  padding: 0;
  min-width: 0;
}
.snap-live-theme-card.has-thumb,
.snap-tp-card.has-thumb {
  flex-direction: column;
  align-items: stretch;
}
.snap-live-theme-pick-hit {
  appearance: none;
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 4px;
  padding: 10px 6px 10px 11px;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.snap-live-theme-card.has-thumb .snap-live-theme-pick-hit,
.snap-tp-card.has-thumb .snap-live-theme-pick-hit {
  padding: 8px 10px 10px;
}
.snap-live-theme-card.active,
.snap-tp-card.active {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 62%, var(--snap-line));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--snap-accent) 34%, transparent), var(--snap-tile-shadow);
}
.snap-live-theme-card.is-host-cur,
.snap-tp-card.is-host-cur {
  border-color: color-mix(in srgb, var(--snap-ok, #16a34a) 42%, var(--snap-line));
}
.snap-theme-active-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--snap-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--snap-accent) 22%, transparent);
  flex: 0 0 auto;
}

/* Smart middle-ellipsis for theme names */
.snap-theme-smart-name {
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  line-height: 1.3;
}
.snap-theme-name-track {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
}
.snap-theme-name-head {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-theme-name-tail {
  flex: 0 0 auto;
  white-space: nowrap;
  color: var(--snap-ink-2);
  font-size: 0.94em;
}
.snap-live-theme-card.active .snap-theme-name-tail,
.snap-tp-card.active .snap-theme-name-tail {
  color: var(--snap-ink);
}

@media (prefers-reduced-motion: no-preference) {
  .snap-live-theme-card:hover .snap-theme-smart-name.is-long .snap-theme-name-track,
  .snap-tp-card:hover .snap-theme-smart-name.is-long .snap-theme-name-track {
    width: max-content;
    animation: snap-theme-marquee 6.5s linear 0.35s infinite alternate;
  }
  .snap-live-theme-card:hover .snap-theme-smart-name.is-long .snap-theme-name-head,
  .snap-tp-card:hover .snap-theme-smart-name.is-long .snap-theme-name-head {
    overflow: visible;
    text-overflow: clip;
    flex-shrink: 0;
  }
}
@keyframes snap-theme-marquee {
  0%, 18% { transform: translateX(0); }
  82%, 100% { transform: translateX(min(0px, calc(-100% + 148px))); }
}

/* Background tiles: hit area + active dot + corner star button */
.snap-live-bg-tile,
.snap-bg-tile {
  position: relative;
  padding: 0;
  min-width: 0;
}
.snap-live-bg-hit {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  padding: 6px;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
.snap-bg-tile-img {
  position: relative;
}
.snap-bg-active-dot {
  position: absolute;
  top: 6px;
  left: 6px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--snap-accent);
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.88);
}

/* Unified star favorite toggle button */
.snap-tile-star-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin-right: 5px;
  padding: 0;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--snap-muted);
  cursor: pointer;
  flex: 0 0 auto;
  transition: color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
}
.snap-tile-star-btn svg {
  width: 14px;
  height: 14px;
}
.snap-tile-star-btn:hover {
  color: var(--snap-ink);
  background: color-mix(in srgb, var(--snap-ink) 7%, transparent);
}
.snap-tile-star-btn.is-starred {
  color: var(--snap-warn, #d97706);
}
.snap-live-theme-card.has-thumb .snap-tile-star-btn,
.snap-tp-card.has-thumb .snap-tile-star-btn,
.snap-tile-star-btn.is-overlay {
  position: absolute;
  top: 7px;
  right: 7px;
  margin-right: 0;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--snap-card-strong) 84%, transparent);
  border: 1px solid var(--snap-line);
}

/* Tavern Helper Scripts: group spacing (10px) & right-side batch on/off controls */
#snap-live-scripts-results,
.snap-hs-group-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
#snap-live-scripts-results .snap-group-box + .snap-group-box,
.snap-hs-group-list .snap-group-box + .snap-group-box,
.snap-group + .snap-group {
  margin-top: 10px;
}
#snap-live-scripts-results .snap-group-box,
.snap-hs-group-list .snap-group-box {
  margin-bottom: 0;
}
.snap-group-batch-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  padding-right: 8px;
}
.snap-hs-group-btn {
  min-height: 24px;
  padding: 2px 8px;
  font-size: var(--fs-xs, 11px);
  line-height: 1.2;
  white-space: nowrap;
}
.snap-hs-group-off {
  background: transparent;
  border: 1px solid var(--snap-line);
  color: var(--snap-ink-2);
}
.snap-hs-group-off:hover,
.snap-hs-group-off:focus-visible,
.snap-hs-group-off:active {
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 48%, var(--snap-line));
  background: color-mix(in srgb, var(--snap-danger) 8%, transparent);
}
.snap-hs-group-off.armed,
.snap-hs-group-off.is-armed {
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 70%, var(--snap-line));
  background: color-mix(in srgb, var(--snap-danger) 14%, transparent);
  font-weight: 600;
}
`;
