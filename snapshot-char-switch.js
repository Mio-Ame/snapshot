import { escapeHtml } from './core.js';

export function renderSnapshotCharSwitchOption(targetChar, inputId, checked = false) {
  if (!targetChar?.id || !inputId) return '';
  return `
    <div class="snap-strip">
      <label class="snap-check-item">
        <input type="checkbox" id="${escapeHtml(inputId)}" data-char-id="${escapeHtml(targetChar.id)}" ${checked ? 'checked' : ''} />
        <span>应用时同时切换酒馆原生角色至「<strong>${escapeHtml(targetChar.name)}</strong>」</span>
      </label>
    </div>
  `;
}
