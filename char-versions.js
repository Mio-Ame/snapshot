// Pure single-Character multi-version management helpers for 时匣 · Chrono.
// Strictly manages ONLY the 5 text fields below — NEVER alters greetings, embedded worldbooks, or regexes.

import { computeLineDiff, uid } from './core.js';

export const CHAR_VERSION_TEXT_FIELDS = Object.freeze([
  'description',
  'personality',
  'scenario',
  'system_prompt',
  'post_history_instructions',
]);

export const CHAR_VERSION_FIELD_LABELS = Object.freeze({
  description: '角色描述',
  personality: '性格',
  scenario: '场景',
  system_prompt: '系统提示词',
  post_history_instructions: '历史后指令',
});

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function pickCharVersionFields(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = src.data && typeof src.data === 'object' ? src.data : {};
  return {
    description: String(d.description ?? src.description ?? ''),
    personality: String(d.personality ?? src.personality ?? ''),
    scenario: String(d.scenario ?? src.scenario ?? ''),
    system_prompt: String(d.system_prompt ?? src.system_prompt ?? ''),
    post_history_instructions: String(d.post_history_instructions ?? src.post_history_instructions ?? ''),
  };
}

export function normalizeSnapshotCharVersion(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = String(raw.id || raw.versionId || '').trim().slice(0, 64);
  const nested = raw.fields;
  const entries = CHAR_VERSION_TEXT_FIELDS.flatMap(key => {
    // Older detail editors wrote changes at the top level of an otherwise nested snapshot.
    const value = typeof raw[key] === 'string' ? raw[key] : nested?.[key];
    return typeof value === 'string' ? [[key, value]] : [];
  });
  if (!id && !entries.length) return null;
  const fields = entries.length ? pickCharVersionFields(Object.fromEntries(entries)) : null;
  return {
    id,
    name: String(raw.name || (fields ? '当前设定' : '')).slice(0, 48),
    ...(fields ? { fields } : {}),
  };
}

export function resolveSnapshotCharVersion(raw, libraryVersions = []) {
  const snapshot = normalizeSnapshotCharVersion(raw);
  if (!snapshot) return null;
  const version = snapshot.id ? libraryVersions.find(entry => entry?.id === snapshot.id) : null;
  const libraryFields = version ? pickCharVersionFields(version) : null;
  const fields = snapshot.fields || libraryFields;
  if (!fields) return null;
  const matchesVersion = libraryFields && CHAR_VERSION_TEXT_FIELDS.every(key => fields[key] === libraryFields[key]);
  return { fields, activeVersionId: matchesVersion ? version.id : '' };
}

export function computeCharVersionFingerprint(rawFields = {}) {
  const fields = pickCharVersionFields(rawFields);
  const payload = CHAR_VERSION_TEXT_FIELDS.map(k => `${k}:${fields[k]}`).join('\u0000');
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${payload.length}:${(h >>> 0).toString(16)}`;
}

export function createCharVersionEntry(name, rawFields = {}, note = '') {
  const fields = pickCharVersionFields(rawFields);
  const cleanName = String(name || '').trim().slice(0, 48) || '未命名版本';
  return {
    id: uid('cv'),
    name: cleanName,
    ...fields,
    note: String(note || '').trim().slice(0, 120),
    fingerprint: computeCharVersionFingerprint(fields),
    updatedAt: Date.now(),
  };
}

export function sanitizeCharVersionEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = String(raw.id || '').trim().slice(0, 64);
  if (!id) return null;
  const fields = pickCharVersionFields(raw);
  return {
    id,
    name: String(raw.name || '未命名版本').trim().slice(0, 48) || '未命名版本',
    ...fields,
    note: String(raw.note || '').trim().slice(0, 120),
    fingerprint: computeCharVersionFingerprint(fields),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function sanitizeCharVersionsMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [charId, arr] of Object.entries(raw)) {
    if (!charId || UNSAFE_KEYS.has(charId) || !Array.isArray(arr)) continue;
    const seen = new Set();
    const list = [];
    for (const item of arr) {
      const clean = sanitizeCharVersionEntry(item);
      if (!clean || seen.has(clean.id)) continue;
      seen.add(clean.id);
      list.push(clean);
      if (list.length >= 40) break;
    }
    if (list.length) out[charId] = list;
  }
  return out;
}

export function sanitizeActiveCharVersionsMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [charId, vid] of Object.entries(raw)) {
    if (!charId || UNSAFE_KEYS.has(charId) || typeof vid !== 'string') continue;
    const clean = vid.trim().slice(0, 64);
    if (clean) out[charId] = clean;
  }
  return out;
}

export function ensureDefaultCharVersion(store, charId, liveFields) {
  if (!store || !charId) return null;
  if (!store.charVersions || typeof store.charVersions !== 'object') store.charVersions = {};
  if (!store.activeCharVersions || typeof store.activeCharVersions !== 'object') store.activeCharVersions = {};
  const list = Array.isArray(store.charVersions[charId]) ? store.charVersions[charId] : [];
  if (list.length > 0) {
    if (!store.activeCharVersions[charId] || !list.some(v => v.id === store.activeCharVersions[charId])) {
      store.activeCharVersions[charId] = list[0].id;
    }
    return list.find(v => v.id === store.activeCharVersions[charId]) || list[0];
  }
  const base = createCharVersionEntry('默认原版', liveFields, '首次创建新版本时自动留底');
  store.charVersions[charId] = [base];
  store.activeCharVersions[charId] = base.id;
  return base;
}

export function detectCharNativeConflict(store, charId, liveFields) {
  const normalizedLive = pickCharVersionFields(liveFields);
  const list = Array.isArray(store?.charVersions?.[charId]) ? store.charVersions[charId] : [];
  const activeId = store?.activeCharVersions?.[charId] || '';
  const activeVersion = list.find(v => v.id === activeId) || null;
  if (!activeVersion) {
    return { hasConflict: false, activeVersion: null, liveFields: normalizedLive };
  }
  const liveFp = computeCharVersionFingerprint(normalizedLive);
  const activeFp = activeVersion.fingerprint || computeCharVersionFingerprint(activeVersion);
  return {
    hasConflict: liveFp !== activeFp,
    activeVersion,
    liveFields: normalizedLive,
  };
}

export function updateCharVersionEntry(list, versionId, patch = {}) {
  const arr = Array.isArray(list) ? list : [];
  return arr.map(v => {
    if (v.id !== versionId) return v;
    const fields = pickCharVersionFields({
      description: patch.description !== undefined ? patch.description : v.description,
      personality: patch.personality !== undefined ? patch.personality : v.personality,
      scenario: patch.scenario !== undefined ? patch.scenario : v.scenario,
      system_prompt: patch.system_prompt !== undefined ? patch.system_prompt : v.system_prompt,
      post_history_instructions: patch.post_history_instructions !== undefined ? patch.post_history_instructions : v.post_history_instructions,
    });
    return {
      ...v,
      name: patch.name !== undefined ? (String(patch.name).trim().slice(0, 48) || v.name) : v.name,
      note: patch.note !== undefined ? String(patch.note).trim().slice(0, 120) : (v.note || ''),
      ...fields,
      fingerprint: computeCharVersionFingerprint(fields),
      updatedAt: Date.now(),
    };
  });
}

export function deleteCharVersionEntry(list, versionId) {
  return (Array.isArray(list) ? list : []).filter(v => v.id !== versionId);
}

export function diffCharVersionFields(leftRaw = {}, rightRaw = {}) {
  const left = pickCharVersionFields(leftRaw);
  const right = pickCharVersionFields(rightRaw);
  return CHAR_VERSION_TEXT_FIELDS.map(key => {
    const a = left[key];
    const b = right[key];
    const changed = a !== b;
    return {
      key,
      label: CHAR_VERSION_FIELD_LABELS[key] || key,
      changed,
      lines: changed ? computeLineDiff(a, b) : [],
    };
  });
}
