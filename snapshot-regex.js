import { resolveSnapshotRegexDisplay } from './core.js';
import { getRegexGroupDefinition, groupRegexScripts } from './regex-groups.js';

export const SNAPSHOT_REGEX_SCOPES = Object.freeze(['global', 'character', 'preset']);

export function buildSnapshotRegexRows(snap, scope, liveNames) {
  const cachedNames = snap.regex?.names?.[scope];
  return Object.entries(snap.regex?.[scope] || {}).map(([id, enabled]) => {
    const { name, deleted } = resolveSnapshotRegexDisplay(id, liveNames, cachedNames);
    return { id, script_name: name, enabled: !!enabled, deleted };
  });
}

export function getSnapshotRegexGroups(snap, scope, presetName, rows) {
  if (!rows.length) return null;
  const characterId = snap.regex?.characterSource?.id || snap.charId || snap.charAvatar || '';
  const definition = getRegexGroupDefinition(scope, snap.preset?.name || presetName, rows, { characterId });
  return definition ? groupRegexScripts(rows, definition) : null;
}
