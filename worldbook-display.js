import { escapeHtml, formatWorldbookDisplay, normalizeText } from './core.js';
import { sortWorldbookEntries } from './local-entry-schemes.js';

const DISPLAY_MODE_KEY = 'snapshot.worldbook-picker.display-mode.v1';
const INTERNAL_WORLDBOOK_NAMES = new Set(['wbo_favorites_store', '__wbo_favorites_store__']);

export function isInternalWorldbookName(name) {
  const clean = String(name || '').trim();
  if (!clean) return false;
  if (INTERNAL_WORLDBOOK_NAMES.has(clean.toLowerCase())) return true;
  return /^__.+__$/.test(clean);
}

export function filterVisibleWorldbooks(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(name => {
    const clean = String(name || '').trim();
    return Boolean(clean) && !isInternalWorldbookName(clean);
  });
}

export function resolveWorldbookDisplayLabel(bookName, charNameMap, mode = 'role', organizerSettings = null) {
  const name = String(bookName || '');
  const charNames = charNameMap instanceof Map ? charNameMap.get(name) : null;
  if (mode === 'role' && Array.isArray(charNames) && charNames.length) {
    return { primary: charNames.join(' / '), subtitle: name, isCharLabel: true };
  }
  if (mode === 'original') return { primary: name, subtitle: '', isCharLabel: false };
  return formatWorldbookDisplay(name, organizerSettings, charNameMap);
}

export function normalizeWorldbookDisplayMode(mode) {
  return mode === 'original' ? 'original' : 'role';
}

export function getWorldbookDisplayMode() {
  try { return normalizeWorldbookDisplayMode(localStorage.getItem(DISPLAY_MODE_KEY)); } catch (_) { return 'role'; }
}

export function setWorldbookDisplayMode(mode) {
  const normalized = normalizeWorldbookDisplayMode(mode);
  try { localStorage.setItem(DISPLAY_MODE_KEY, normalized); } catch (_) {}
  return normalized;
}

export function filterWorldbookEntries(entries, { query = '', onlyOn = false, sort = 'custom' } = {}) {
  const q = normalizeText(query);
  return sortWorldbookEntries((entries || []).filter(e => {
    if (onlyOn && !e.enabled) return false;
    if (q && !normalizeText(`${e.name} ${e.content}`).includes(q)) return false;
    return true;
  }), sort);
}

export function findWorldbookEntryPage(entries, uidKey, { query = '', onlyOn = false, sort = 'custom', pageSize = 50 } = {}) {
  const list = filterWorldbookEntries(entries, { query, onlyOn, sort });
  const idx = list.findIndex(e => String(e.uid) === String(uidKey));
  if (idx < 0) return 1;
  return Math.floor(idx / Math.max(1, Number(pageSize) || 50)) + 1;
}

export function buildNewWorldbookDraftHtml(draft) {
  if (!draft) return '';
  const strategy = draft.strategyType || 'constant';
  return `
    <div class="snap-inline-panel is-new-draft" data-wb-new-draft>
      <div class="snap-inline-meta"><span>新建世界书条目</span></div>
      <div class="snap-row">
        <input type="text" class="snap-input snap-wb-draft-name" spellcheck="false" data-wb-new-name value="${escapeHtml(draft.name || '')}" placeholder="条目名称（留空默认「新条目」）" />
        <select class="snap-select" data-wb-new-strategy>
          <option value="constant" ${strategy === 'constant' ? 'selected' : ''}>常驻生效</option>
          <option value="selective" ${strategy === 'selective' ? 'selected' : ''}>按词触发</option>
          <option value="vectorized" ${strategy === 'vectorized' ? 'selected' : ''}>向量</option>
        </select>
      </div>
      <textarea class="snap-textarea" spellcheck="false" data-wb-new-content placeholder="输入条目正文…">${escapeHtml(draft.content || '')}</textarea>
      <div class="snap-inline-foot">
        <button type="button" class="snap-btn compact" data-wb-new-cancel>取消</button>
        <button type="button" class="snap-btn compact primary" data-wb-new-confirm>确认新建</button>
      </div>
    </div>
  `;
}
