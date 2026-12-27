export const DRAWER_CONTROL_STYLE = `/* Buttons & Chips */
.snap-btn,
.snap-chip,
.snap-icon-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 550;
  color: var(--snap-ink);
  background: var(--snap-btn-bg, var(--snap-card));
  border: 1px solid var(--snap-btn-border, var(--snap-line));
  border-radius: 9px;
  padding: 0 9px;
  height: 29px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: none;
  transition: background-color 0.14s ease, border-color 0.14s ease, opacity 0.14s ease, color 0.14s ease;
}
.snap-btn:hover:not(:disabled):not(.primary):not(.active):not(.armed),
.snap-chip:hover:not(:disabled):not(.active),
.snap-icon-btn:hover:not(:disabled):not(.active) {
  background: var(--snap-btn-bg-hover, var(--snap-card-strong));
  border-color: color-mix(in srgb, var(--snap-accent) 36%, var(--snap-btn-border, var(--snap-line)));
}
.snap-btn:disabled,
.snap-chip:disabled,
.snap-icon-btn:disabled {
  opacity: 0.46;
  cursor: not-allowed;
}
.snap-icon-btn {
  width: 29px;
  padding: 0;
}
.snap-chip {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 12px;
  background: var(--snap-card);
  border-color: var(--snap-line);
}
.snap-chip.active,
.snap-btn.active {
  isolation: isolate;
  background: var(--snap-cta-bg);
  color: var(--snap-cta-ink);
  border-color: var(--snap-cta-border);
  box-shadow: none;
}
.snap-btn.primary {
  background: var(--snap-cta-bg);
  color: var(--snap-cta-ink);
  border: 1px solid var(--snap-cta-border);
  backdrop-filter: blur(12px);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(12px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-cta-shadow);
}
.snap-btn.primary:hover:not(:disabled),
.snap-btn.primary:focus-visible,
.snap-btn.primary:active {
  background: var(--snap-cta-bg-hover, var(--snap-cta-bg));
  color: var(--snap-cta-ink);
  border-color: var(--snap-cta-border);
}
.snap-btn.primary:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--snap-accent) 55%, transparent);
  outline-offset: 2px;
}
.snap-btn.soft {
  background: var(--snap-btn-bg, var(--snap-card));
  color: var(--snap-ink);
  border-color: var(--snap-btn-border, var(--snap-line));
}
.snap-btn.danger,
.snap-chip.danger {
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 30%, transparent);
  background: var(--snap-danger-soft);
}
.snap-btn.danger.armed,
.snap-btn.armed,
.snap-btn.danger.armed:hover:not(:disabled),
.snap-btn.armed:hover:not(:disabled) {
  background: rgba(217, 74, 74, 0.90);
  color: #ffffff;
  border-color: rgba(217, 74, 74, 0.95);
}
.snap-btn.warn.armed {
  background: var(--snap-warn);
  color: #fff;
  border-color: transparent;
}
.snap-btn.pinned {
  color: #eab308;
}
.snap-btn.compact {
  height: 27px;
  padding: 0 11px;
  font-size: 12px;
  border-radius: 999px;
}
.snap-icon-btn.compact {
  width: 26px;
  height: 26px;
  border-radius: 999px;
}
.snap-more {
  position: relative;
  z-index: 20;
  isolation: isolate;
  flex-shrink: 0;
}
.snap-more[open] {
  z-index: 55;
}
.snap-more > summary {
  list-style: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  min-height: 30px;
  padding: 0;
  border: 1px solid var(--snap-line);
  border-radius: 9px;
  background: var(--snap-card);
  color: var(--snap-ink);
  font-size: 0;
  line-height: 1;
  cursor: pointer;
}
.snap-more > summary svg {
  display: block;
  flex: 0 0 16px;
}
.snap-more > summary::-webkit-details-marker {
  display: none;
}
.snap-more > summary:hover,
.snap-more[open] > summary {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-more-menu {
  position: absolute;
  top: calc(100% + 5px);
  right: 0;
  z-index: var(--z-popover);
  isolation: isolate;
  contain: layout style;
  min-width: min(168px, var(--snap-more-room, 168px));
  max-width: min(240px, calc(100vw - 32px), var(--snap-more-room, 240px));
  box-sizing: border-box;
  display: none;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border: 1px solid var(--snap-menu-border, rgba(255, 255, 255, 0.92));
  border-radius: 14px;
  background: var(--snap-menu-bg, rgba(255, 255, 255, 0.82));
  backdrop-filter: blur(28px) saturate(185%);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  box-shadow: var(--snap-menu-shadow, 0 14px 36px rgba(15, 23, 42, 0.12), inset 0 1px 0 #ffffff);
}
.snap-more[open] .snap-more-menu {
  display: flex;
}
.snap-more-menu button {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 33px;
  padding: 7px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--snap-ink);
  font: inherit;
  font-size: 12.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
}
.snap-more-menu button:is(:hover, :focus-visible):not(:disabled) {
  background: color-mix(in srgb, var(--snap-accent) 12%, transparent);
}
.snap-more-menu button.danger:is(:hover, :focus-visible):not(:disabled) {
  background: rgba(220, 38, 38, 0.10);
}
.snap-menu-ico {
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 14px;
  opacity: 0.78;
}
.snap-menu-ico svg {
  width: 14px;
  height: 14px;
  display: block;
}
.snap-menu-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-menu-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  color: var(--snap-muted);
  background: var(--snap-inset);
  flex-shrink: 0;
}
.snap-menu-state.is-on {
  color: var(--snap-ok);
  background: var(--snap-ok-soft);
}
.snap-menu-state.is-on::before {
  content: "";
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}
.snap-more-sep {
  height: 1px;
  margin: 4px 6px;
  background: var(--snap-line);
  border: 0;
  flex-shrink: 0;
}
.snap-more-menu button :is(span, strong, small, div) {
  background: transparent;
  box-shadow: none;
  border-color: transparent;
}
.snap-more-menu button.danger {
  color: var(--snap-danger);
}
.snap-more-menu button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.snap-item-tools {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.snap-link-btn {
  appearance: none;
  border: 0;
  padding: 2px 3px;
  background: transparent;
  color: var(--snap-accent);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.snap-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.snap-row-nowrap {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex-wrap: nowrap;
}
.snap-spacer {
  flex: 1;
}

/* Badges */
.snap-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 600;
  background: var(--snap-inset);
  color: var(--snap-muted);
  border: 1px solid var(--snap-line);
  white-space: nowrap;
}
.snap-badge.accent {
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border-color: color-mix(in srgb, var(--snap-accent) 26%, transparent);
}
.snap-badge.ok {
  background: var(--snap-ok-soft);
  color: var(--snap-ok);
  border-color: color-mix(in srgb, var(--snap-ok) 26%, transparent);
}
.snap-badge.warn {
  background: var(--snap-warn-soft);
  color: var(--snap-warn);
  border-color: color-mix(in srgb, var(--snap-warn) 28%, transparent);
}
.snap-badge.danger {
  background: var(--snap-danger-soft);
  color: var(--snap-danger);
  border-color: color-mix(in srgb, var(--snap-danger) 28%, transparent);
}

/* Inputs, selects and textareas */
.snap-input-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  height: 30px;
  border-radius: 9px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  color: var(--snap-muted);
}
.snap-input-wrap:focus-within {
  border-color: var(--snap-accent);
  background: var(--snap-card-strong);
}
.snap-input-wrap input {
  width: 100%;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  padding: 0;
}

.snap-input,
.snap-select,
.snap-textarea {
  font-family: inherit;
  font-size: 12.5px;
  color: var(--snap-ink);
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  border-radius: 9px;
  outline: none;
}
.snap-input,
.snap-select {
  height: 30px;
  padding: 0 8px;
  min-width: 0;
}
.snap-select {
  max-width: 100%;
  padding-inline-end: 25px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' fill='none' stroke='%23738399' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 7px center;
  background-size: 13px 13px;
  cursor: pointer;
}
.snap-select option {
  background: var(--snap-solid);
  color: var(--snap-ink);
}
.snap-textarea {
  width: 100%;
  min-height: 112px;
  padding: 8px;
  line-height: 1.55;
  resize: vertical;
  overscroll-behavior: contain;
}
.snap-textarea.is-tall {
  min-height: 240px;
}
.snap-textarea.is-code {
  font-size: 12px;
  min-height: 150px;
}
.snap-input:focus,
.snap-select:focus,
.snap-textarea:focus {
  border-color: var(--snap-accent);
  background-color: var(--snap-card-strong);
}

.snap-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

/* Switch (refined 36x20 capsule) */
.snap-switch {
  position: relative;
  width: 36px;
  height: 20px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--snap-line);
  background: var(--snap-switch-track);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.snap-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}
.snap-switch[aria-checked="true"] {
  background: var(--snap-cta-bg, var(--snap-switch-on));
  border-color: var(--snap-cta-border, transparent);
}
.snap-root.is-dark .snap-switch[aria-checked="true"]::after {
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
}
.snap-switch[aria-checked="true"]::after {
  transform: translateX(16px);
}

.snap-check-item,
label:has(> input[type="checkbox"]),
.snap-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.snap-check-item {
  font-size: 12px;
  color: var(--snap-ink);
  cursor: pointer;
}
input[type="checkbox"] {
  accent-color: var(--snap-accent);
  margin: 0;
  cursor: pointer;
  flex-shrink: 0;
}

/* Entry List & Inline Expand Panels */
.snap-entry-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.snap-entry-wrap {
  border-radius: 13px;
  background: var(--snap-row-bg);
  border: 1px solid var(--snap-line);
  overflow: hidden;
  transition: border-color 0.15s ease, background-color 0.15s ease, opacity 0.15s ease;
}
.snap-entry-wrap:hover {
  background: var(--snap-tile);
}
.snap-entry-wrap.is-highlighted {
  border-color: var(--snap-warn);
  box-shadow: 0 0 0 2px var(--snap-warn-soft);
}
.snap-entry-wrap.is-expanded {
  background: var(--snap-card-strong);
  border-color: color-mix(in srgb, var(--snap-accent) 36%, var(--snap-line));
}
.snap-entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  min-width: 0;
}
.snap-entry-row:not(.is-on) {
  opacity: 0.72;
}
.snap-entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  text-align: left;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  padding: 0;
  cursor: pointer;
}
.snap-entry-chev {
  display: inline-flex;
  color: var(--snap-muted);
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-entry-wrap.is-expanded .snap-entry-chev {
  transform: rotate(0deg);
}
.snap-entry-text {
  flex: 1;
  min-width: 0;
}
.snap-entry-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.38;
  color: var(--snap-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-entry-preview {
  font-size: 12px;
  line-height: 1.4;
  color: var(--snap-muted);
  opacity: 0.86;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-inline-panel {
  border-top: 1px solid var(--snap-line);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--snap-inset);
}
.snap-inline-panel.is-regex-panel {
  position: relative;
  padding: 8px;
}
.snap-rg-copy-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 24px;
  height: 24px;
  z-index: 2;
  opacity: 0.72;
  background: var(--snap-tile);
  border-color: var(--snap-line);
}
.snap-rg-copy-btn:hover {
  opacity: 1;
}
.snap-rg-pre {
  padding-right: 36px;
}
.snap-inline-meta {
  font-variant-numeric: tabular-nums;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-inline-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  flex-wrap: wrap;
}
.snap-pre {
  margin: 0;
  padding: 8px;
  border-radius: 9px;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  font-family: inherit;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: min(48vh, 360px);
  overflow: auto;
}

/* Strategy Dot & Role Tag (refined muted dots) */
.snap-dot {
  width: 6.5px;
  height: 6.5px;
  border-radius: 50%;
  flex-shrink: 0;
}
.snap-dot.constant { background: #5b7e96; box-shadow: 0 0 0 2.5px rgba(91, 126, 150, 0.16); }
.snap-dot.selective { background: #56856c; box-shadow: 0 0 0 2.5px rgba(86, 133, 108, 0.16); }
.snap-dot.vectorized { background: #8473a3; box-shadow: 0 0 0 2.5px rgba(132, 115, 163, 0.16); }

.snap-role-tag {
  font-size: 9.5px;
  font-weight: 600;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  flex-shrink: 0;
}
.snap-role-tag.placeholder {
  background: var(--snap-inset);
  color: var(--snap-muted);
}

/* Collapsible Group Box (Presets / Worldbook Picker) */
.snap-group-box {
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-card);
  overflow: hidden;
}
.snap-group-box.is-disabled {
  opacity: 0.72;
}
.snap-group-head {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px;
  background: var(--snap-inset);
}
.snap-group-tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.snap-group-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--snap-ink);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 650;
  text-align: left;
  padding: 2px 0;
  cursor: pointer;
}
.snap-group-chev {
  display: inline-flex;
  color: var(--snap-muted);
  transform: rotate(0deg);
  transition: transform 0.16s ease;
  flex-shrink: 0;
}
.snap-group-box.is-collapsed .snap-group-chev {
  transform: rotate(-90deg);
}
.snap-group-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.snap-group-items {
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.snap-group-box.is-collapsed .snap-group-items {
  display: none;
}

/* Diff Lines */
.snap-diff-box {
  border-radius: 9px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  font-size: 12px;
}
.snap-diff-line {
  padding: 2px 7px;
  white-space: pre-wrap;
  word-break: break-word;
}
.snap-diff-line.add { background: var(--snap-ok-soft); color: var(--snap-ok); }
.snap-diff-line.del { background: var(--snap-danger-soft); color: var(--snap-danger); }

/* Skin / DIY Controls */
.snap-preset-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 7px;
}
.snap-preset-card {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 9px;
  border-radius: 12px;
  border: 1px solid var(--snap-line);
  background: var(--snap-card);
  color: var(--snap-ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.12s ease;
}
.snap-preset-card:hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--snap-accent) 45%, var(--snap-line));
}
.snap-preset-card.active {
  border-color: var(--snap-accent);
  background: var(--snap-accent-soft);
  box-shadow: inset 0 0 0 1px var(--snap-accent);
}
.snap-preset-swatch {
  width: 100%;
  height: 18px;
  border-radius: 6px;
  border: 1px solid rgba(128, 128, 128, 0.25);
  margin-bottom: 2px;
}
.snap-preset-name {
  font-size: 12.5px;
  font-weight: 600;
}
.snap-preset-desc {
  font-size: 10.5px;
  color: var(--snap-muted);
}

.snap-color-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.snap-color-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--snap-muted);
}
.snap-color-item input[type="color"] {
  width: 100%;
  height: 30px;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--snap-line);
  background: var(--snap-inset);
  cursor: pointer;
}

.snap-slider-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snap-slider-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--snap-ink);
}
.snap-slider-row input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--chrono-accent, var(--snap-accent)) 0%,
    var(--chrono-accent, var(--snap-accent)) var(--range-pct, 50%),
    var(--snap-slider-track, rgba(15, 23, 42, 0.12)) var(--range-pct, 50%),
    var(--snap-slider-track, rgba(15, 23, 42, 0.12)) 100%
  );
  outline: none;
  cursor: pointer;
  margin: 6px 0;
}
.snap-slider-row input[type="range"]::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 999px;
  background: transparent;
}
.snap-slider-row input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5px;
  border-radius: 50%;
  background: #ffffff;
  border: 1.5px solid var(--chrono-accent, var(--snap-accent));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  transition: transform 0.12s ease;
}
.snap-slider-row input[type="range"]::-webkit-slider-thumb:active {
  transform: scale(1.12);
}
.snap-slider-row input[type="range"]::-moz-range-track {
  height: 4px;
  border-radius: 999px;
  background: var(--snap-slider-track, rgba(15, 23, 42, 0.12));
}
.snap-slider-row input[type="range"]::-moz-range-progress {
  height: 4px;
  border-radius: 999px;
  background: var(--chrono-accent, var(--snap-accent));
}
.snap-slider-row input[type="range"]::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  border: 1.5px solid var(--chrono-accent, var(--snap-accent));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  cursor: pointer;
}

/* Segmented Control (frosted glass capsule) */
.snap-seg {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: 999px;
  box-sizing: border-box;
  background: var(--snap-inset);
  border: 1px solid var(--snap-line);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4);
}
.snap-root.is-dark .snap-seg {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.snap-seg button {
  appearance: none;
  flex: 1 1 0%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  height: 28px;
  line-height: 1;
  padding: 0 12px;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--snap-muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  border-radius: 999px;
  white-space: nowrap;
  box-sizing: border-box;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.snap-seg button.active {
  background: var(--snap-tile);
  color: var(--snap-ink);
  box-shadow: 0 1px 2px rgba(var(--chrono-accent-rgb), 0.12);
}

.snap-seg.is-compact button {
  height: 24px;
  padding-inline: 8px;
}
.snap-option-line + .snap-option-line {
  border-top: 1px solid var(--snap-line);
  padding-top: 7px;
}
.snap-vs-editor-textarea {
  min-height: 200px;
}

/* List box inside subpages */
.snap-scroll-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 250px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.snap-sub-body .snap-scroll-list {
  max-height: none;
  overflow: visible;
}
.snap-sub-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  overflow-x: auto;
  overflow-y: hidden;
  flex-shrink: 0;
  padding: 6px 2px 8px;
  margin: 0;
  box-sizing: border-box;
  scrollbar-width: none !important;
}
.snap-sub-tabs > .snap-chip {
  height: 28px;
  min-height: 28px;
  flex-shrink: 0;
}
.snap-sub-tabs::-webkit-scrollbar {
  display: none !important;
  width: 0;
  height: 0;
}

/* Glass Selector Trigger & Overlay */
.snap-picker-trigger {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  min-height: 36px;
  padding: 5px 9px 5px 10px;
  border-radius: 11px;
  border: 1px solid var(--snap-line);
  background: var(--snap-row-bg);
  color: var(--snap-ink);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  box-shadow: inset 0 1px 0 var(--snap-specular);
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-picker-trigger:hover:not(:disabled) {
  background: var(--snap-tile-hover);
  border-color: color-mix(in srgb, var(--snap-accent) 42%, var(--snap-line));
}
.snap-picker-trigger:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
.snap-picker-trigger.is-empty .snap-picker-main strong {
  color: var(--snap-muted);
  font-weight: 500;
}
.snap-picker-trigger.is-toolbar-picker {
  flex: 1;
  min-height: 34px;
  padding: 4px 8px 4px 9px;
  border-radius: 10px;
}
.snap-picker-trigger.is-flex-picker {
  flex: 1;
}
.snap-picker-thumb {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border: 1px solid var(--snap-line);
  font-size: 12px;
  font-weight: 600;
}
.snap-picker-copy {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  flex-direction: column;
  gap: 1px;
  line-height: 1.28;
}
.snap-picker-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.snap-picker-main strong {
  display: block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--snap-ink);
}
.snap-picker-copy small {
  display: block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--snap-muted);
}
.snap-picker-chev {
  display: inline-flex;
  color: var(--snap-muted);
  flex-shrink: 0;
}

.snap-selector-overlay {
  position: absolute;
  inset: 0;
  z-index: var(--z-modal-selector);
  display: flex;
  flex-direction: column;
  background: transparent;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  padding: 0;
}
.snap-selector-sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: transparent;
  background-image: none;
}
.snap-selector-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-selector-tools {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--snap-line);
  flex-shrink: 0;
}
.snap-selector-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overscroll-behavior: contain;
}
.snap-selector-item {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-width: 0;
  padding: 9px 10px;
  border-radius: 13px;
  border: 1px solid var(--snap-line);
  background: var(--snap-tile);
  color: var(--snap-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  box-shadow: var(--snap-tile-shadow);
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.snap-selector-item:hover {
  background: var(--snap-tile-hover);
  border-color: color-mix(in srgb, var(--snap-accent) 36%, var(--snap-line));
}
.snap-selector-item.is-selected {
  background: var(--snap-accent-soft);
  border-color: color-mix(in srgb, var(--snap-accent) 44%, transparent);
}
.snap-selector-item.is-deleted {
  border-style: dashed;
  opacity: 0.85;
}
.snap-selector-avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--snap-accent-soft);
  color: var(--snap-accent);
  border: 1px solid var(--snap-line);
  font-size: 13.5px;
  font-weight: 600;
  user-select: none;
}
.snap-selector-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}
.snap-selector-title {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  min-width: 0;
}
.snap-selector-title strong {
  font-size: 13.5px;
  font-weight: 620;
  color: var(--snap-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.snap-selector-copy small {
  font-size: 11.5px;
  color: var(--snap-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.snap-selector-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 1px;
}
.snap-selector-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--snap-accent);
  flex-shrink: 0;
}

/* Details disclosure */
.snap-details {
  border-radius: 9px;
  border: 1px solid var(--snap-line);
  padding: 5px 7px;
  background: var(--snap-card);
}
.snap-details summary {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--snap-muted);
  cursor: pointer;
  user-select: none;
  list-style: none;
}
.snap-details summary::-webkit-details-marker,
.snap-details summary::marker {
  display: none;
  content: "";
}
.snap-details-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
  color: var(--snap-fine);
  transform: rotate(-90deg);
  transition: transform 0.16s ease;
}
.snap-details-chev svg {
  width: 14px;
  height: 14px;
  stroke-width: 1.6;
  display: block;
}
.snap-details[open] > summary .snap-details-chev {
  transform: rotate(0deg);
}
.snap-details[open] > summary {
  margin-bottom: 6px;
}

/* Toasts inside Shadow DOM */
.snap-toast-stack {
  position: fixed;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  z-index: 2147483647;
  pointer-events: none;
  width: min(460px, 94vw);
  max-width: min(460px, 94vw);
  max-height: 36vh;
  overflow: hidden;
}
.snap-toast {
  width: fit-content;
  max-width: 100%;
  min-width: min(240px, 82vw);
  box-sizing: border-box;
  max-height: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  line-height: 1.5;
  padding: 10px 16px;
  border-radius: 12px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--snap-ink);
  background: var(--snap-menu-bg, var(--snap-solid));
  border: 1px solid var(--snap-menu-border, var(--snap-line));
  box-shadow: var(--snap-menu-shadow, 0 8px 28px rgba(0, 0, 0, 0.28));
  backdrop-filter: blur(18px);
  backdrop-filter: var(--snap-glass-filter);
  -webkit-backdrop-filter: blur(18px);
  -webkit-backdrop-filter: var(--snap-glass-filter);
  text-align: center;
  word-break: break-word;
  pointer-events: auto;
  cursor: pointer;
  animation: snapToastIn 0.18s ease-out;
}
.snap-toast.is-multiline {
  display: flex;
  max-height: 220px;
  flex-direction: column;
  gap: 3px;
  text-align: left;
  padding: 11px 15px;
  width: min(400px, 90vw);
}
.snap-toast-title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
}
.snap-toast-sub {
  font-size: 11.5px;
  font-weight: 400;
  line-height: 1.48;
  color: var(--snap-ink);
  opacity: 0.86;
}
.snap-toast.success { border-color: color-mix(in srgb, var(--snap-ok) 55%, var(--snap-line)); color: var(--snap-ok); }
.snap-toast.warning { border-color: color-mix(in srgb, var(--snap-warn) 55%, var(--snap-line)); color: var(--snap-warn); }
.snap-toast.error { border-color: color-mix(in srgb, var(--snap-danger) 55%, var(--snap-line)); color: var(--snap-danger); }

@keyframes snapToastIn {
  from { opacity: 0; transform: translateY(-6px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 680px), (pointer: coarse) {
  .snap-input,
  .snap-select,
  .snap-input-wrap input {
    font-size: 13px;
  }
  .snap-textarea {
    font-size: 13.5px;
    line-height: 1.55;
  }
  .snap-btn,
  .snap-icon-btn {
    height: 32px;
  }
  .snap-btn.compact {
    height: 28px;
  }
  .snap-icon-btn {
    width: 32px;
  }
  .snap-chip {
    height: 29px;
  }
}

/* Optical button surfaces never transition the backdrop filter. */
.snap-root.is-solid-texture :is(.snap-btn,.snap-chip):not(.primary):not(.active):not(.danger):not(.warn):not(.armed) {
  background: var(--snap-card); border-color: var(--snap-line); box-shadow: none;
}
.snap-root:not(.is-solid-texture) :is(.snap-btn,.snap-chip):not(.primary):not(.active):not(.danger):not(.warn):not(.armed) {
  background: linear-gradient(180deg, rgba(255,255,255,.68), rgba(255,255,255,.46));
  border: 1px solid rgba(255,255,255,.78);
  box-shadow: 0 1px 4px rgba(15,23,42,.05), inset 0 1px 0 rgba(255,255,255,.88);
}
.snap-root.is-dark:not(.is-solid-texture) :is(.snap-btn,.snap-chip):not(.primary):not(.active):not(.danger):not(.warn):not(.armed) {
  background: linear-gradient(180deg, rgba(255,255,255,.11), rgba(255,255,255,.06));
  border-color: rgba(255,255,255,.16);
  box-shadow: 0 1px 4px rgba(0,0,0,.12), inset 0 1px 0 rgba(255,255,255,.14);
}
.snap-root:not(.is-solid-texture) :is(.snap-btn.primary,.snap-btn.active,.snap-chip.active):not(.armed):not(.danger) {
  background: linear-gradient(180deg, var(--snap-cta-bg), color-mix(in srgb, var(--snap-cta-bg) 94%, #000));
  border-color: color-mix(in srgb, var(--snap-cta-bg) 75%, #fff);
  box-shadow: 0 3px 10px rgba(var(--chrono-accent-rgb),.24), inset 0 1px 0 rgba(255,255,255,.36);
}
.snap-root :is(.snap-btn,.snap-chip,.snap-qs-pill,.snap-seg button,.snap-qs-seg button) {
  transition: transform .22s cubic-bezier(.34,1.56,.64,1), background .18s ease, box-shadow .18s ease, color .18s ease;
}
.snap-root :is(.snap-btn,.snap-chip,.snap-qs-pill,.snap-seg button,.snap-qs-seg button):active:not(:disabled) { transform: scale(.96); }
@media (prefers-reduced-motion: reduce) {
  .snap-root :is(.snap-btn,.snap-chip,.snap-qs-pill,.snap-seg button,.snap-qs-seg button) { transition: none !important; }
  .snap-root :is(.snap-btn,.snap-chip,.snap-qs-pill,.snap-seg button,.snap-qs-seg button):active { transform: none !important; }
}
`;
