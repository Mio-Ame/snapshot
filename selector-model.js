// Pure selector item builders & filter helpers for the unified Glass Selector.
// Zero SillyTavern host dependencies — unit-testable in Node ESM.

import { formatTimeShort, normalizeText } from './core.js';
import { resolveWorldbookDisplayLabel } from './worldbook-display.js';

function formatDateHint(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  const ms = n < 1e12 ? n * 1000 : n;
  return formatTimeShort(ms);
}

export function buildCharacterSelectorItems(characters, charMeta = {}, {
  bindings = null,
  snapshots = [],
  activeCharId = '',
  extraSources = null,
  sourceCounts = null,
  cachedThumbUrls = null,
  sameIdTarget = '',
} = {}) {
  const list = Array.isArray(characters) ? characters : [];
  const metaMap = charMeta && typeof charMeta === 'object' ? charMeta : {};
  const charBindings = bindings?.characters && typeof bindings.characters === 'object' ? bindings.characters : {};
  const snapList = Array.isArray(snapshots) ? snapshots : [];

  const nameCounts = new Map();
  list.forEach(c => {
    if (!c) return;
    const key = normalizeText(c.name || c.id);
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  const seenIds = new Set();
  const items = list.filter(c => c && c.id).map(c => {
    seenIds.add(c.id);
    const meta = metaMap[c.id] && typeof metaMap[c.id] === 'object' ? metaMap[c.id] : {};
    const name = String(c.name || c.id);
    const isDuplicateName = (nameCounts.get(normalizeText(name)) || 0) > 1;
    const primaryWorldbook = String(c.primaryWorldbook || '').trim();
    const fileName = String(c.fileName || String(c.avatar || '').replace(/\.[^/.]+$/, '')).trim();
    const dateLabel = formatDateHint(c.dateLastChat || c.dateAdded);
    const series = String(meta.series || '').trim();
    const versionLabel = String(meta.versionLabel || '').trim();
    const note = String(meta.note || '').trim();
    const tags = Array.isArray(meta.tags) ? meta.tags.filter(Boolean).map(String) : [];

    const badges = [];
    if (sameIdTarget && c.id === sameIdTarget) badges.push({ label: '原地校准', tone: 'accent' });
    if (c.id === activeCharId) badges.push({ label: '当前对话', tone: 'ok' });
    if (versionLabel) badges.push({ label: versionLabel, tone: 'accent' });
    if (series) badges.push({ label: series, tone: '' });

    const isBoundHere = !!charBindings[c.id] && snapList.some(s => s && s.id === charBindings[c.id]);
    const disambigParts = [];
    if (isDuplicateName && !versionLabel && !note) {
      if (primaryWorldbook) disambigParts.push(`主书: ${primaryWorldbook}`);
      if (fileName && fileName !== name) disambigParts.push(`文件: ${fileName}`);
      if (dateLabel) disambigParts.push(dateLabel);
      if (!disambigParts.length && c.avatar) disambigParts.push(c.avatar);
    } else if (isDuplicateName && primaryWorldbook && !note.includes(primaryWorldbook)) {
      disambigParts.push(`主书: ${primaryWorldbook}`);
    }
    const subtitleParts = [];
    if (note) subtitleParts.push(note);
    if (disambigParts.length) subtitleParts.push(disambigParts.join(' · '));
    const subtitle = subtitleParts.join(' · ');

    const avatarUrl = c.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}` : '';
    const filterTags = [...tags];
    if (series && !filterTags.includes(series)) filterTags.push(series);

    return {
      id: c.id,
      avatar: c.avatar || '',
      name,
      avatarUrl,
      initial: name.trim().slice(0, 1).toUpperCase() || '?',
      series,
      versionLabel,
      note,
      tags,
      filterTags,
      badges,
      subtitle,
      disambig: disambigParts.join(' · '),
      isDuplicateName,
      isActive: c.id === activeCharId,
      isBound: isBoundHere,
      primaryWorldbook,
      fileName,
      dateLabel,
      deleted: false,
      searchText: normalizeText(`${name} ${series} ${versionLabel} ${note} ${tags.join(' ')} ${primaryWorldbook} ${fileName}`),
    };
  });

  if (extraSources instanceof Map) {
    const deletedItems = [];
    for (const [id, label] of extraSources.entries()) {
      if (!id || seenIds.has(id)) continue;
      const cleanLabel = String(label || id);
      const count = sourceCounts instanceof Map ? (sourceCounts.get(id) || 0) : 0;
      const thumbUrl = cachedThumbUrls instanceof Map ? (cachedThumbUrls.get(id) || '') : '';
      const subText = count > 0 ? `酒馆已删除 · 关联 ${count} 份方案` : '酒馆已删除';
      deletedItems.push({
        id,
        avatar: '',
        name: cleanLabel,
        avatarUrl: thumbUrl,
        initial: cleanLabel.slice(0, 1).toUpperCase() || '?',
        series: '',
        versionLabel: '',
        note: '',
        tags: [],
        filterTags: [],
        badges: [{ label: '酒馆已删除', tone: 'warn' }],
        subtitle: subText,
        disambig: subText,
        refCount: count,
        isDuplicateName: false,
        isActive: false,
        isBound: false,
        deleted: true,
        searchText: normalizeText(`${cleanLabel} ${id} 酒馆已删除 已失效`),
      });
    }
    if (deletedItems.length) {
      items.unshift(...deletedItems);
    }
  }

  return items;
}

export function buildPersonaSelectorItems(personas, personaMeta = {}, {
  activePersonaId = '',
  avatarCacheBust = {},
} = {}) {
  const list = Array.isArray(personas) ? personas : [];
  const metaMap = personaMeta && typeof personaMeta === 'object' ? personaMeta : {};
  return list.filter(p => p && p.avatar_id).map(p => {
    const meta = metaMap[p.avatar_id] && typeof metaMap[p.avatar_id] === 'object' ? metaMap[p.avatar_id] : {};
    const tags = Array.isArray(meta.tags) ? meta.tags.filter(Boolean).map(String) : [];
    const name = String(p.name || p.avatar_id);
    const bust = avatarCacheBust?.[p.avatar_id];
    const badges = [];
    if (p.avatar_id === activePersonaId) badges.push({ label: '当前', tone: 'ok' });
    if (p.isDefault) badges.push({ label: '默认', tone: 'accent' });
    const snippet = String(p.description || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return {
      id: p.avatar_id,
      name,
      avatarUrl: `/User Avatars/${encodeURIComponent(p.avatar_id)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`,
      initial: name.trim().slice(0, 1).toUpperCase() || '?',
      tags,
      filterTags: [...tags],
      badges,
      subtitle: p.lorebook ? `世界书: ${p.lorebook}${snippet ? ` · ${snippet}` : ''}` : snippet,
      isActive: p.avatar_id === activePersonaId,
      isDefault: !!p.isDefault,
      deleted: false,
      searchText: normalizeText(`${name} ${p.title || ''} ${snippet} ${p.lorebook || ''} ${tags.join(' ')}`),
    };
  });
}

export function buildPresetSelectorItems(presets, {
  loadedPresetName = '',
  extraSources = null,
  sourceCounts = null,
} = {}) {
  const list = Array.isArray(presets) ? presets : [];
  const seen = new Set();
  const items = list.filter(Boolean).map(name => {
    const str = String(name);
    seen.add(str);
    const isCurrent = str === loadedPresetName;
    return {
      id: str,
      name: str,
      avatarUrl: '',
      initial: 'P',
      tags: isCurrent ? ['当前使用'] : [],
      filterTags: isCurrent ? ['当前使用'] : [],
      badges: isCurrent ? [{ label: '当前', tone: 'ok' }] : [],
      subtitle: '',
      isActive: isCurrent,
      deleted: false,
      searchText: normalizeText(str),
    };
  });

  if (extraSources instanceof Map) {
    const deletedItems = [];
    for (const [id, label] of extraSources.entries()) {
      if (!id || seen.has(id)) continue;
      const cleanLabel = String(label || id);
      const count = sourceCounts instanceof Map ? (sourceCounts.get(id) || 0) : 0;
      const subText = count > 0 ? `酒馆已删除 · 关联 ${count} 份方案` : '酒馆中已找不到该预设';
      deletedItems.push({
        id,
        name: cleanLabel,
        avatarUrl: '',
        initial: '!',
        tags: ['酒馆已删除'],
        filterTags: ['酒馆已删除'],
        badges: [{ label: '酒馆已删除', tone: 'warn' }],
        subtitle: subText,
        refCount: count,
        isActive: false,
        deleted: true,
        searchText: normalizeText(`${cleanLabel} ${id} 酒馆已删除 已失效`),
      });
    }
    if (deletedItems.length) items.unshift(...deletedItems);
  }

  return items;
}

export function buildWorldbookSelectorItems(worldbooks, {
  charNameMap = new Map(),
  mountedSet = new Set(),
  globalSet = new Set(),
  pinnedSet = new Set(),
  organizerSettings = null,
} = {}) {
  const unique = Array.from(new Set((Array.isArray(worldbooks) ? worldbooks : []).filter(Boolean).map(String)));
  const safeCharMap = charNameMap instanceof Map ? charNameMap : new Map();
  const mounted = mountedSet instanceof Set ? mountedSet : new Set(mountedSet || []);
  const globals = globalSet instanceof Set ? globalSet : new Set(globalSet || []);
  const pinned = pinnedSet instanceof Set ? pinnedSet : new Set(pinnedSet || []);

  return unique.map(name => {
    const display = resolveWorldbookDisplayLabel(name, safeCharMap, 'role', organizerSettings);
    const filterTags = [];
    const badges = [];
    if (mounted.has(name)) {
      filterTags.push('已挂载');
      badges.push({ label: '已挂载', tone: 'ok' });
    }
    if (safeCharMap.has(name)) {
      filterTags.push('角色世界书');
      badges.push({ label: '角色', tone: 'accent' });
    }
    if (globals.has(name)) filterTags.push('全局');
    if (pinned.has(name)) filterTags.push('收藏');
    return {
      id: name,
      name: display.primary || name,
      rawName: name,
      avatarUrl: '',
      initial: '书',
      tags: filterTags,
      filterTags,
      badges,
      subtitle: display.subtitle || '',
      isActive: mounted.has(name),
      deleted: false,
      searchText: normalizeText(`${name} ${display.primary} ${display.subtitle} ${filterTags.join(' ')}`),
    };
  });
}

export function buildSnapshotSelectorItems(snapshots) {
  const list = Array.isArray(snapshots) ? snapshots : [];
  return list.filter(s => s && s.id).map(s => {
    const group = String(s.group || '').trim();
    const charName = String(s.charName || '').trim();
    const note = String(s.note || '').trim();
    const summaryParts = [];
    if (charName && normalizeText(charName) !== normalizeText(group)) {
      summaryParts.push(charName);
    }
    if (s.scope?.preset && s.preset?.name) summaryParts.push(String(s.preset.name).trim());
    if (s.scope?.worldbooks && s.worldbooks) {
      const wbCount = Object.keys(s.worldbooks.entries || {}).length;
      if (wbCount > 0) summaryParts.push(`${wbCount} 本书`);
    }
    if (!summaryParts.length && note) summaryParts.push(note);
    return {
      id: s.id,
      name: String(s.name || '未命名方案'),
      avatarUrl: '',
      initial: '档',
      timeLabel: formatTimeShort(s.updatedAt),
      groupLabel: group,
      tags: [],
      filterTags: group ? [group] : [],
      badges: [],
      subtitle: summaryParts.join(' · '),
      isActive: false,
      deleted: false,
      searchText: normalizeText(`${s.name || ''} ${group} ${charName} ${s.preset?.name || ''} ${note}`),
    };
  });
}

export function filterSelectorItems(items, { query = '', tag = '' } = {}) {
  const list = Array.isArray(items) ? items : [];
  const q = normalizeText(query);
  const t = String(tag || '');
  return list.filter(item => {
    if (!item) return false;
    const itemTags = Array.isArray(item.filterTags) ? item.filterTags : (Array.isArray(item.tags) ? item.tags : []);
    if (t === '__ungrouped__' && itemTags.length > 0) return false;
    if (t && t !== '__ungrouped__' && !itemTags.includes(t)) return false;
    if (q && !normalizeText(item.searchText || `${item.name || ''} ${item.subtitle || ''}`).includes(q)) return false;
    return true;
  });
}
