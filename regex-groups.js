import { getContext } from './api.js';
import { findCharacterByAvatarOrId } from './core.js';
import { extension_settings } from '../../../extensions.js';
import { characters, this_chid } from '../../../../script.js';
import { getPresetManager } from '../../../preset-manager.js';
import { groupRegexScripts, isRegexScriptInGroup } from './regex-group-model.js';
import { normalizeRegexGrouping, scopedGroupLayout } from './group-compat.js';

export { groupRegexScripts, isRegexScriptInGroup };

export function getCurrentRegexScopeKey(scope, presetName = '', characterId = '') {
  if (scope === 'character') {
    const avatar = characterId || characters?.[this_chid]?.avatar || 'none';
    return `scoped:${avatar}`;
  }
  if (scope === 'preset') {
    const apiId = getContext()?.mainApi || 'unknown';
    return `preset:${apiId}:${presetName || 'unknown'}`;
  }
  return 'global';
}

export function getRegexGroupDefinition(scope, presetName = '', scripts = [], { characterId = '' } = {}) {
  const settings = getContext()?.extensionSettings || extension_settings || {};
  const ids = scripts.map(script => String(script.id));
  const scopeKey = getCurrentRegexScopeKey(scope, presetName, characterId);
  const baiRuntime = scopedGroupLayout(settings.baiBaiToolkit?.regexListGroups, scopeKey, scope);
  const nativeRuntime = normalizeRegexGrouping(baiRuntime, ids);
  if (nativeRuntime) return nativeRuntime;
  let preset;
  if (scope === 'preset' && presetName) {
    try {
      const manager = getPresetManager(getContext()?.mainApi || 'openai');
      preset = manager?.getCompletionPresetByName?.(presetName);
    } catch (_) {}
  }
  const portable = preset?.extensions?.baibaiToolkit?.regexGroups;
  const nativePortable = normalizeRegexGrouping(scopedGroupLayout(portable, scopeKey, scope, true), ids);
  if (nativePortable) return nativePortable;

  const character = scope === 'character' && (characterId ? findCharacterByAvatarOrId(characters, characterId) : characters?.[this_chid]);
  const characterExtensions = character?.data?.extensions;
  const sources = [
    ...Object.values(settings).map(data => [data, scope === 'global']),
    ...[preset?.extensions, characterExtensions].filter(Boolean)
      .flatMap(data => [data, ...Object.values(data)].map(bucket => [bucket, true])),
  ];
  for (const [source, allowDirect] of sources) {
    for (const root of [
      source?.regexListGroups, source?.regexGroups, source?.regexEntryGrouping, source?.regexGrouping,
      source?.entryGrouping,
    ]) {
      const definition = normalizeRegexGrouping(scopedGroupLayout(root, scopeKey, scope, allowDirect), ids);
      if (definition) return definition;
    }
  }
  return null;
}
