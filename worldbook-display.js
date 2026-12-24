import { formatWorldbookDisplay } from './core.js';

const DISPLAY_MODE_KEY = 'snapshot.worldbook-picker.display-mode.v1';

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
