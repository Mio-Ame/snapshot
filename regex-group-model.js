export function groupRegexScripts(list, definition) {
  if (!Array.isArray(list) || !definition?.groups?.length || !definition?.scripts) return null;
  const grouped = new Map(definition.groups.map(group => [String(group.id), []]));
  const ungrouped = [];
  for (const script of list) {
    const assignment = definition.scripts[String(script.id)];
    const groupId = typeof assignment === 'string' ? assignment : assignment?.groupId;
    if (groupId && grouped.has(String(groupId))) grouped.get(String(groupId)).push(script);
    else ungrouped.push(script);
  }
  const result = definition.groups
    .map(group => ({ ...group, id: String(group.id), name: String(group.name || '未命名分组'), scripts: grouped.get(String(group.id)) || [] }))
    .filter(group => group.scripts.length > 0);
  if (ungrouped.length) result.push({ id: '__ungrouped__', name: String(definition.ungroupedName || '未分组'), scripts: ungrouped, order: Number.MAX_SAFE_INTEGER });
  return result.length ? result : null;
}

export function isRegexScriptInGroup(script, definition, groupId) {
  const assignment = definition?.scripts?.[String(script?.id)];
  const assignedGroupId = typeof assignment === 'string' ? assignment : assignment?.groupId;
  const knownGroupIds = new Set((definition?.groups || []).map(group => String(group.id)));
  const isKnownGroup = !!assignedGroupId && knownGroupIds.has(String(assignedGroupId));
  return groupId === '__ungrouped__' ? !isKnownGroup : isKnownGroup && String(assignedGroupId) === String(groupId);
}
