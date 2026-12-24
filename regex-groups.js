import { getContext } from './api.js';
import { extension_settings } from '../../../extensions.js';
import { characters, this_chid } from '../../../../script.js';
import { getPresetManager } from '../../../preset-manager.js';
import { groupRegexScripts, isRegexScriptInGroup } from './regex-group-model.js';

export { groupRegexScripts, isRegexScriptInGroup };

function activeRegexExtensionData() {
  const ctx = getContext();
  return ctx?.extensionSettings?.baiBaiToolkit || extension_settings?.baiBaiToolkit || null;
}

export function getCurrentRegexScopeKey(scope, presetName = '') {
  if (scope === 'character') {
    const avatar = characters?.[this_chid]?.avatar || 'none';
    return `scoped:${avatar}`;
  }
  if (scope === 'preset') {
    const apiId = getContext()?.mainApi || 'unknown';
    return `preset:${apiId}:${presetName || 'unknown'}`;
  }
  return 'global';
}

export function getRegexGroupDefinition(scope, presetName = '') {
  const scopes = activeRegexExtensionData()?.regexListGroups?.scopes;
  const scopeKey = getCurrentRegexScopeKey(scope, presetName);
  let candidate = scopes && typeof scopes === 'object' ? (scopes[scopeKey] || scopes[scope]) : null;
  if (!candidate && scope === 'preset' && presetName) {
    try {
      const manager = getPresetManager(getContext()?.mainApi || 'openai');
      const preset = manager?.getCompletionPresetByName?.(presetName);
      const portable = preset?.extensions?.baibaiToolkit?.regexGroups;
      candidate = portable?.scopes?.[scopeKey]
        || portable?.scopes?.[scope]
        || portable?.[scopeKey]
        || portable;
    } catch (_) {}
  }
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.groups)) return null;
  const groups = candidate.groups
    .filter(group => group && group.id)
    .map(group => ({ id: String(group.id), name: String(group.name || '未命名分组'), order: Number(group.order) || 0, collapsed: !!group.collapsed }))
    .sort((a, b) => a.order - b.order);
  const scripts = candidate.scripts && typeof candidate.scripts === 'object' ? candidate.scripts : {};
  if (!groups.length || !Object.keys(scripts).length) return null;
  return { groups, scripts, ungroupedName: String(candidate.ungrouped?.name || '未分组') };
}
