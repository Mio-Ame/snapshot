// Pure character series auto-detection helpers for Curio (Chrono).
// Operates strictly on character names & existing charMeta { series, versionLabel } (zero schema changes).

const ORIENTATION_TOKENS = ['全性向', '无CP', 'BG', 'BL', 'GL', 'GB', '乙女', '耽美', '百合', '梦女', '性转'];
const EDITION_TOKENS = ['现代版', '古代版', '现代AU', '古代AU', '重制版', '纯净版', '长线版', '现代', '古代', '古风', 'AU', '重制', '改版', '重置', '番外', 'v2', 'v3', '2.0', '3.0'];
const ALL_TOKENS = [...ORIENTATION_TOKENS, ...EDITION_TOKENS];

const CANONICAL_LABEL_MAP = new Map([
  ['bg', 'BG'],
  ['bl', 'BL'],
  ['gl', 'GL'],
  ['gb', 'GB'],
  ['au', 'AU'],
  ['无cp', '无CP'],
  ['现代au', '现代AU'],
  ['古代au', '古代AU'],
  ['v2', 'v2'],
  ['v3', 'v3'],
  ['2.0', '2.0'],
  ['3.0', '3.0'],
]);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const TOKEN_ALT = ALL_TOKENS.map(escapeRegex).join('|');

// Match bracketed token groups like [BG], (BL), （现代版）, 【现代/BG】, 《番外》
const BRACKET_PAIRS = [
  ['\\[', '\\]'],
  ['\\(', '\\)'],
  ['（', '）'],
  ['【', '】'],
  ['《', '》'],
];

const BRACKET_REGEXES = BRACKET_PAIRS.map(([open, close]) =>
  new RegExp(`${open}\\s*((?:${TOKEN_ALT})(?:\\s*[·\\-_/|、,，\\s]+(?:${TOKEN_ALT}))*)\\s*${close}`, 'gi')
);

// Leading or trailing delimiter-separated token (e.g. "曲时秋 BG", "角色B·现代版", "BG-曲时秋", "角色C v2")
const SUFFIX_RE = new RegExp(`(?:[\\s·\\-_/|：:、,，]+)(${TOKEN_ALT})(?=$|[\\s·\\-_/|：:、,，])`, 'i');
const PREFIX_RE = new RegExp(`^(${TOKEN_ALT})(?:[\\s·\\-_/|：:、,，]+)`, 'i');

function canonicalizeLabel(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const low = clean.toLowerCase();
  return CANONICAL_LABEL_MAP.get(low) || clean;
}

function cleanBaseName(raw) {
  return String(raw || '')
    .replace(/[\[\]（）()【】《》]/g, ' ')
    .replace(/^[\s·\-_/|：:、,，]+|[\s·\-_/|：:、,，]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function countEffectiveChars(str) {
  return String(str || '').replace(/[\s·\-_/|：:、,，.!！?？~～'"`()（）[\]【】《》]+/g, '').length;
}

function normalizeBaseKey(baseName) {
  return String(baseName || '')
    .toLowerCase()
    .replace(/[\s·\-_/|：:、,，]+/g, '')
    .trim();
}

export function parseCharacterSeriesHint(rawName) {
  const input = String(rawName || '').trim();
  if (!input) return { baseName: '', detectedLabel: '' };

  let work = input;
  const labels = [];

  for (const re of BRACKET_REGEXES) {
    re.lastIndex = 0;
    work = work.replace(re, (_match, inner) => {
      const parts = String(inner || '')
        .split(/[\s·\-_/|、,，]+/)
        .map(canonicalizeLabel)
        .filter(Boolean);
      parts.forEach(p => { if (!labels.includes(p)) labels.push(p); });
      return ' ';
    });
  }

  // Repeatedly strip trailing or leading delimited tokens
  let guard = 0;
  while (guard++ < 4) {
    let matched = false;
    const suf = work.trimEnd().match(new RegExp(`^(.*?)(?:[\\s·\\-_/|：:、,，]+)(${TOKEN_ALT})$`, 'i'));
    if (suf && countEffectiveChars(suf[1]) >= 1) {
      const lbl = canonicalizeLabel(suf[2]);
      if (lbl && !labels.includes(lbl)) labels.push(lbl);
      work = suf[1];
      matched = true;
      continue;
    }
    const pre = work.trimStart().match(PREFIX_RE);
    if (pre && countEffectiveChars(work.trimStart().slice(pre[0].length)) >= 1) {
      const lbl = canonicalizeLabel(pre[1]);
      if (lbl && !labels.includes(lbl)) labels.push(lbl);
      work = work.trimStart().slice(pre[0].length);
      matched = true;
    }
    if (!matched) break;
  }

  const baseName = cleanBaseName(work);
  if (countEffectiveChars(baseName) < 2) {
    return { baseName: '', detectedLabel: '' };
  }
  return {
    baseName,
    detectedLabel: labels.join('·'),
  };
}

function isPrefixSeriesMatch(shortKey, longBase) {
  if (!shortKey || shortKey.length < 2) return false;
  const cleanLong = String(longBase || '').trim().toLowerCase();
  const shortLower = shortKey.toLowerCase();
  if (!cleanLong.startsWith(shortLower) || cleanLong.length <= shortLower.length) return false;
  const nextChar = cleanLong[shortLower.length];
  return /[\s·\-_/|：:、,，()（）[\]【】]/.test(nextChar);
}

export function detectCharacterSeriesCandidates(characters, charMeta = {}) {
  const list = Array.isArray(characters) ? characters : [];
  const meta = charMeta && typeof charMeta === 'object' ? charMeta : {};

  const parsed = list
    .filter(c => c && c.id && c.name)
    .map(c => {
      const hint = parseCharacterSeriesHint(c.name);
      const currentSeries = String(meta[c.id]?.series || '').trim();
      const existingVer = String(meta[c.id]?.versionLabel || '').trim();
      return {
        id: String(c.id),
        name: String(c.name),
        baseName: hint.baseName,
        normKey: normalizeBaseKey(hint.baseName),
        currentSeries,
        suggestedLabel: existingVer || hint.detectedLabel,
      };
    })
    .filter(item => item.normKey.length >= 2);

  // Merge exact normKey groups first
  const groups = new Map();
  for (const item of parsed) {
    if (!groups.has(item.normKey)) groups.set(item.normKey, []);
    groups.get(item.normKey).push(item);
  }

  // Also absorb prefix-delimited variants (e.g., "曲时秋" and "曲时秋·特别篇") into the shorter base key
  const keys = Array.from(groups.keys()).sort((a, b) => a.length - b.length);
  for (let i = 0; i < keys.length; i++) {
    const shortKey = keys[i];
    if (!groups.has(shortKey)) continue;
    for (let j = i + 1; j < keys.length; j++) {
      const longKey = keys[j];
      if (!groups.has(longKey)) continue;
      const longItems = groups.get(longKey);
      if (longItems.some(it => isPrefixSeriesMatch(shortKey, it.baseName))) {
        groups.get(shortKey).push(...longItems);
        groups.delete(longKey);
      }
    }
  }

  const results = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const firstSeries = members[0].currentSeries;
    const allSameSeries = !!firstSeries && members.every(m => m.currentSeries === firstSeries);
    if (allSameSeries) continue;

    const existingSeries = members.find(m => m.currentSeries)?.currentSeries || '';
    const shortestBase = members
      .map(m => m.baseName)
      .filter(Boolean)
      .sort((a, b) => a.length - b.length)[0] || members[0].name;

    results.push({
      seriesName: existingSeries || shortestBase,
      members: members.map(m => ({
        id: m.id,
        name: m.name,
        currentSeries: m.currentSeries,
        suggestedLabel: m.suggestedLabel,
      })),
    });
  }

  results.sort((a, b) => b.members.length - a.members.length || a.seriesName.localeCompare(b.seriesName, 'zh-CN'));
  return results;
}

export function findRelatedCandidatesForChar(charId, characters, charMeta = {}) {
  const list = Array.isArray(characters) ? characters : [];
  const meta = charMeta && typeof charMeta === 'object' ? charMeta : {};
  const target = list.find(c => c && String(c.id) === String(charId));
  if (!target || !target.name) return [];

  const targetHint = parseCharacterSeriesHint(target.name);
  const targetKey = normalizeBaseKey(targetHint.baseName);
  if (targetKey.length < 2) return [];
  const targetSeries = String(meta[target.id]?.series || '').trim();

  const out = [];
  for (const c of list) {
    if (!c || !c.id || !c.name || String(c.id) === String(charId)) continue;
    const otherSeries = String(meta[c.id]?.series || '').trim();
    if (targetSeries && otherSeries === targetSeries) continue;

    const hint = parseCharacterSeriesHint(c.name);
    const key = normalizeBaseKey(hint.baseName);
    if (key.length < 2) continue;
    const matched = key === targetKey
      || isPrefixSeriesMatch(targetKey, hint.baseName)
      || isPrefixSeriesMatch(key, targetHint.baseName);
    if (!matched) continue;

    out.push({
      id: String(c.id),
      name: String(c.name),
      currentSeries: otherSeries,
      suggestedLabel: String(meta[c.id]?.versionLabel || '').trim() || hint.detectedLabel,
      baseName: hint.baseName,
    });
  }
  return out;
}
