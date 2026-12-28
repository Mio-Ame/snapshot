// Pure helpers for「回到上一刻（时光回溯栈）」&「同卡平行时间线（基础方案 + 轻量差异微调）」.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

import { areNormalizedValuesEqual } from './core.js';

export const MAX_HISTORY_ENTRIES = 20;
export const VISIBLE_HISTORY_ENTRIES = 5;

export const TIMELINE_SCENE_TAGS = Object.freeze([
  '主线', '日常向', '酸涩向', '包养线', '破镜重圆', '番外/if线', 'NSFW',
]);

export function sanitizeHistoryStack(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter(item => {
      if (!item?.id || !item.state || typeof item.state !== 'object' || Array.isArray(item.state)) return false;
      const id = String(item.id).slice(0, 64);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, MAX_HISTORY_ENTRIES)
    .map(item => ({
      id: String(item.id).slice(0, 64),
      label: String(item.label || '回退前的自动备份').slice(0, 80),
      createdAt: Number(item.createdAt) || Date.now(),
      state: item.state,
      fromSnapshotId: String(item.fromSnapshotId || ''),
      fromSnapshotName: String(item.fromSnapshotName || ''),
      personaName: String(item.personaName || ''),
      bookCount: Number(item.bookCount) || 0,
    }));
}

export function pushHistoryEntry(stack, entry, opts = {}) {
  const clean = sanitizeHistoryStack(stack);
  if (!entry?.state || typeof entry.state !== 'object' || Array.isArray(entry.state)) return clean;
  if (opts && opts.afterState && typeof opts.afterState === 'object'
    && areNormalizedValuesEqual(entry.state, opts.afterState)) {
    return clean;
  }
  const node = {
    id: String(entry.id || `his_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`).slice(0, 64),
    label: String(entry.label || '回退前的自动备份').slice(0, 80),
    createdAt: Number(entry.createdAt) || Date.now(),
    state: entry.state,
    fromSnapshotId: String(entry.fromSnapshotId || ''),
    fromSnapshotName: String(entry.fromSnapshotName || ''),
    personaName: String(entry.personaName || ''),
    bookCount: Number(entry.bookCount) || 0,
  };
  if (clean.length && areNormalizedValuesEqual(clean[0].state, node.state)) {
    clean[0] = { ...node, id: clean[0].id };
    return clean;
  }
  return [node, ...clean.filter(item => item.id !== node.id)].slice(0, MAX_HISTORY_ENTRIES);
}

export function sanitizeBoolDiffMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

export function sanitizeTimelineEntry(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.baseSchemeId) return null;
  const ov = raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : {};
  const wbRaw = ov.worldbookEntries && typeof ov.worldbookEntries === 'object' ? ov.worldbookEntries : {};
  const wbOut = {};
  for (const [bk, map] of Object.entries(wbRaw)) {
    if (bk === '__proto__' || bk === 'constructor' || bk === 'prototype') continue;
    const cleanMap = sanitizeBoolDiffMap(map);
    if (Object.keys(cleanMap).length) wbOut[bk] = cleanMap;
  }
  return {
    id: String(raw.id).slice(0, 64),
    name: String(raw.name || '未命名时间线').trim().slice(0, 48),
    chatFile: typeof raw.chatFile === 'string' ? raw.chatFile.trim().slice(0, 260) : '',
    baseSchemeId: String(raw.baseSchemeId).slice(0, 64),
    overrides: {
      presetEntries: sanitizeBoolDiffMap(ov.presetEntries),
      worldbookEntries: wbOut,
      charVersionId: typeof ov.charVersionId === 'string' ? ov.charVersionId.slice(0, 64) : '',
      userPersonaId: typeof ov.userPersonaId === 'string' ? ov.userPersonaId.slice(0, 120) : '',
    },
    tempAvatar: raw.tempAvatar && typeof raw.tempAvatar === 'object' && raw.tempAvatar.blobKey
      ? {
          blobKey: String(raw.tempAvatar.blobKey).slice(0, 140),
          name: String(raw.tempAvatar.name || '').slice(0, 60),
        }
      : null,
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function sanitizeTimelinesMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [charKey, arr] of Object.entries(raw)) {
    if (charKey === '__proto__' || charKey === 'constructor' || charKey === 'prototype') continue;
    if (!Array.isArray(arr)) continue;
    const clean = arr.map(sanitizeTimelineEntry).filter(Boolean);
    if (clean.length) out[charKey] = clean;
  }
  return out;
}

export function countTimelineOverrides(tl) {
  const ov = tl?.overrides || {};
  const presetCount = Object.keys(ov.presetEntries || {}).length;
  const wbCount = Object.values(ov.worldbookEntries || {}).reduce(
    (sum, m) => sum + Object.keys(m || {}).length,
    0,
  );
  return { presetCount, wbCount, total: presetCount + wbCount };
}

export function diffLiveAgainstBaseScheme(baseSnap, livePresetMap = {}, liveWorldbookMaps = {}) {
  const presetDiff = {};
  const basePreset = baseSnap?.preset?.prompts || {};
  for (const [id, enabled] of Object.entries(livePresetMap || {})) {
    if (typeof enabled !== 'boolean') continue;
    if (Object.prototype.hasOwnProperty.call(basePreset, id) && Boolean(basePreset[id]) !== enabled) {
      presetDiff[id] = enabled;
    }
  }
  const wbDiff = {};
  const baseWbs = baseSnap?.worldbooks?.entries || {};
  for (const [bk, liveEntries] of Object.entries(liveWorldbookMaps || {})) {
    const baseEntries = baseWbs[bk] || {};
    const bookDiff = {};
    for (const [uid, enabled] of Object.entries(liveEntries || {})) {
      if (typeof enabled !== 'boolean') continue;
      if (Object.prototype.hasOwnProperty.call(baseEntries, uid) && Boolean(baseEntries[uid]) !== enabled) {
        bookDiff[uid] = enabled;
      }
    }
    if (Object.keys(bookDiff).length) wbDiff[bk] = bookDiff;
  }
  return { presetEntries: presetDiff, worldbookEntries: wbDiff };
}
