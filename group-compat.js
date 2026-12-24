export function groupEntries(value) {
  if (Array.isArray(value)) return value;
  return ['groups', 'entries', 'entryGroups', 'items'].map(key => value?.[key]).find(Array.isArray) || [];
}

// The portable entryGrouping format supports member lists and inclusive or exclusive ID ranges.
export function normalizeEntryGrouping(value, orderedIds) {
  const ids = orderedIds.map(String);
  const valid = new Set(ids);
  const assigned = new Map();
  const groups = [];
  const seenGroups = new Set();
  for (const [order, entry] of groupEntries(value).entries()) {
    if (!entry || typeof entry !== 'object') continue;
    let members = entry.memberIdentifiers;
    if (!Array.isArray(members)) {
      if (entry.startIdentifier == null || entry.endIdentifier == null) continue;
      const start = ids.indexOf(String(entry.startIdentifier));
      const end = ids.indexOf(String(entry.endIdentifier));
      if (start < 0 || end < 0) continue;
      const offset = String(entry.mode).toLowerCase() === 'exclusive' ? 1 : 0;
      members = ids.slice(Math.min(start, end) + offset, Math.max(start, end) + 1 - offset);
    }
    const groupId = String(entry.id || `pt-group-${order}`);
    if (seenGroups.has(groupId)) continue;
    const known = members.map(String).filter(id => valid.has(id) && !assigned.has(id));
    if (!known.length) continue;
    seenGroups.add(groupId);
    groups.push({ id: groupId, name: entry.name || '未命名分组', order, collapsed: entry.collapsed !== false, managedByMembers: true });
    for (const id of known) assigned.set(id, { groupId });
  }
  return { groups, assignments: Object.fromEntries(assigned) };
}

export function presetGroupLayout(preset, orderedIds) {
  if (!preset || typeof preset !== 'object') return null;
  const extensions = preset.extensions || {};
  const sources = [preset, extensions, ...Object.values(extensions)];
  for (const source of sources) {
    const native = source?.presetPromptGroups;
    if (Array.isArray(native?.groups) && native.groups.length) return native;
  }
  for (const source of sources) {
    for (const layout of [source?.entryGrouping, source?.promptGroups, source?.prompt_groups]) {
      const { groups, assignments } = normalizeEntryGrouping(layout, orderedIds);
      if (groups.length) return { groups, prompts: assignments };
    }
  }
  return null;
}

export function scopedGroupLayout(root, scopeKey, scope, allowDirect = false) {
  return root?.scopes?.[scopeKey] ?? root?.scopes?.[scope]
    ?? root?.[scopeKey] ?? root?.[scope] ?? (allowDirect ? root : null);
}

export function normalizeRegexGrouping(layout, orderedIds) {
  if (!layout) return null;
  const groups = Array.isArray(layout.groups) ? layout.groups : [];
  const scripts = layout.scripts || layout.assignments;
  const knownGroupIds = new Set(groups.map(group => String(group?.id || '')));
  if (orderedIds.some(id => {
    const assignment = Object.hasOwn(scripts || {}, id) ? scripts[id] : null;
    const key = typeof assignment === 'string' ? assignment : assignment?.groupId;
    return !!key && knownGroupIds.has(String(key));
  })) {
    return {
      groups: groups.filter(group => group?.id).map((group, order) => ({
        id: String(group.id), name: String(group.name || '未命名分组'),
        order: Number(group.order ?? order) || 0, collapsed: !!group.collapsed,
      })).sort((a, b) => a.order - b.order),
      scripts,
      ungroupedName: String(layout.ungrouped?.name || '未分组'),
    };
  }
  const compatible = normalizeEntryGrouping(layout.entryGrouping ?? layout, orderedIds);
  return compatible.groups.length ? { groups: compatible.groups, scripts: compatible.assignments } : null;
}
