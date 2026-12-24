export const DRAWER_CARD_STYLE = `/* Single-layer Glass Item Cards (User / Char) */
.snap-dual-status {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}
.snap-status-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 4px 7px;
  border-radius: 8px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-status-pill strong {
  color: var(--snap-ink);
  font-weight: 650;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-series-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 3px 4px 1px;
  font-size: 12px;
  font-weight: 700;
  color: var(--snap-muted);
  letter-spacing: 0.01em;
}
.snap-item-card {
  background: var(--snap-card);
  border: 1px solid var(--snap-line);
  border-radius: 13px;
  padding: 8px 9px;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.snap-item-card.is-host-active {
  border-color: color-mix(in srgb, var(--snap-accent) 55%, var(--snap-line));
  box-shadow: inset 2px 0 0 var(--snap-accent), inset 0 1px 0 var(--snap-specular);
}
.snap-item-card.is-browsing {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-item-head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.snap-item-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  padding: 0;
  cursor: pointer;
}
.snap-thumb-box {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  font-size: 14px;
  font-weight: 700;
  border: 1px solid var(--snap-line);
  user-select: none;
}
.snap-thumb-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.snap-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-item-title-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  min-width: 0;
}
.snap-item-name {
  font-size: 14px;
  font-weight: 650;
  color: var(--snap-ink);
  word-break: break-word;
}
.snap-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: var(--snap-muted);
  word-break: break-word;
}
.snap-card-expand {
  border-top: 1px solid var(--snap-line);
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.snap-lock-indicator {
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid transparent;
  background: var(--snap-inset);
  color: var(--snap-muted);
  flex-shrink: 0;
}
.snap-lock-indicator.is-locked {
  color: var(--snap-warn);
  background: var(--snap-warn-soft);
  border-color: color-mix(in srgb, var(--snap-warn) 32%, transparent);
}
.snap-tag-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

/* Toolbar (2-row / horizontal scroll chips) */
.snap-toolbar {
  position: relative;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-tb-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.snap-tag-create-wrap {
  position: relative;
  flex-shrink: 0;
}
.snap-tag-create-pop {
  position: absolute;
  top: calc(100% + 5px);
  right: 0;
  z-index: 13;
  display: flex;
  gap: 5px;
  width: min(258px, 78vw);
  padding: 7px;
  border: 1px solid var(--snap-line);
  border-radius: 11px;
  background: var(--snap-solid);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.2), inset 0 1px 0 var(--snap-specular);
}
.snap-tag-create-pop .snap-input {
  flex: 1;
  min-width: 0;
}
.snap-chip-strip {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 1px;
  min-width: 0;
}
.snap-chip-strip::-webkit-scrollbar {
  display: none;
}

/* Scrollable Body */
.snap-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(120, 128, 140, 0.42) transparent;
}

/* Footer */
.snap-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-foot-meta {
  font-size: 12px;
  color: var(--snap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Secondary Slide-Over Subpage */
.snap-subpage {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  background: var(--snap-glass);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  transform: translateX(102%);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.snap-subpage.is-open {
  transform: translateX(0);
  pointer-events: auto;
}
.snap-sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 10px 9px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-sub-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-sub-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(120, 128, 140, 0.42) transparent;
}
.snap-body::-webkit-scrollbar,
.snap-sub-body::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}
.snap-body::-webkit-scrollbar-track,
.snap-sub-body::-webkit-scrollbar-track {
  background: transparent;
}
.snap-body::-webkit-scrollbar-thumb,
.snap-sub-body::-webkit-scrollbar-thumb {
  background: rgba(120, 128, 140, 0.42);
  border-radius: 999px;
}
.snap-body::-webkit-scrollbar-button,
.snap-sub-body::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}
.snap-sub-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--snap-line);
  flex-shrink: 0;
}

/* Layered Cards & Notice Strips */
.snap-card {
  background: var(--snap-card);
  border: 1px solid var(--snap-line);
  border-radius: 13px;
  padding: 9px 10px;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-card.is-selected {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}
.snap-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}
.snap-card-title {
  font-size: 13px;
  font-weight: 650;
  color: var(--snap-ink);
  word-break: break-word;
}
.snap-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-note {
  font-size: 12px;
  color: var(--snap-muted);
  word-break: break-word;
}

.snap-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding: 7px 9px;
  border-radius: 11px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-size: 12px;
  color: var(--snap-ink);
}
.snap-strip.is-warn {
  background: var(--snap-warn-soft);
  border-color: color-mix(in srgb, var(--snap-warn) 36%, transparent);
}
.snap-strip.is-danger {
  background: var(--snap-danger-soft);
  border-color: color-mix(in srgb, var(--snap-danger) 38%, transparent);
}
.snap-strip.is-ok {
  background: var(--snap-ok-soft);
  border-color: color-mix(in srgb, var(--snap-ok) 34%, transparent);
}

.snap-section-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--snap-ink);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0;
}

.snap-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  padding: 28px 16px;
  color: var(--snap-muted);
  font-size: 12.5px;
}

`;
