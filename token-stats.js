// Lightweight Token statistics for 时匣 · Chrono.
// Pure helpers are directly unit-testable in Node ESM.
// Prefers SillyTavern host token counter async API with content-hash caching,
// falling back cleanly to a CJK/Latin weighted estimate.

const CJK_RE = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef\u3040-\u30ff\uac00-\ud7af]/;

export function estimateTokensFallback(text) {
  const s = String(text || '');
  if (!s) return 0;
  let cjk = 0;
  let other = 0;
  let ws = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch <= ' ' || ch === '\u3000') {
      ws += 1;
    } else if (CJK_RE.test(ch)) {
      cjk += 1;
    } else {
      other += 1;
    }
  }
  return Math.max(0, Math.round(cjk * 0.68 + other * 0.28 + ws * 0.15));
}

export function formatTokenCompact(tokens, { approx = true } = {}) {
  const n = Math.max(0, Math.round(Number(tokens) || 0));
  const prefix = approx ? '约 ' : '';
  if (n >= 1000) return `${prefix}${(n / 1000).toFixed(1)}k`;
  return `${prefix}${n}`;
}

export function hashTextKey(text) {
  const s = String(text || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${s.length}:${(h >>> 0).toString(16)}`;
}

export function createCachedTokenCounter(hostCountFn = null, maxEntries = 128) {
  const cache = new Map();

  function remember(key, entry) {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, entry);
    while (cache.size > maxEntries) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  }

  return {
    countSync(text) {
      const s = String(text || '');
      if (!s) return { tokens: 0, approx: false };
      const key = hashTextKey(s);
      if (cache.has(key)) return cache.get(key);
      return { tokens: estimateTokensFallback(s), approx: true };
    },
    async count(text) {
      const s = String(text || '');
      if (!s) return { tokens: 0, approx: false };
      const key = hashTextKey(s);
      if (cache.has(key)) return cache.get(key);
      if (typeof hostCountFn === 'function') {
        try {
          const val = await hostCountFn(s);
          if (Number.isFinite(val) && val >= 0) {
            const entry = { tokens: Math.round(val), approx: false };
            remember(key, entry);
            return entry;
          }
        } catch (_) {
          // Fall through to local estimate.
        }
      }
      const entry = { tokens: estimateTokensFallback(s), approx: true };
      remember(key, entry);
      return entry;
    },
    clear() {
      cache.clear();
    },
  };
}

export function collectPresetTokensText(prompts) {
  if (!Array.isArray(prompts) || !prompts.length) return '';
  const parts = [];
  for (const p of prompts) {
    if (!p || !p.enabled || p.marker) continue;
    const text = String(p.content || '').trim();
    if (text) parts.push(text);
  }
  return parts.join('\n');
}

export function collectWorldbookTokensSplit(entries) {
  if (!Array.isArray(entries) || !entries.length) {
    return { constantText: '', greenText: '', constantEntryCount: 0, greenEntryCount: 0 };
  }
  const constantParts = [];
  const greenParts = [];
  let constantEntryCount = 0;
  let greenEntryCount = 0;
  for (const e of entries) {
    if (!e || e.enabled === false) continue;
    const isConstant = e.constant === true || e.strategyType === 'constant';
    const text = String(e.content || '').trim();
    if (isConstant) {
      constantEntryCount += 1;
      if (text) constantParts.push(text);
    } else {
      greenEntryCount += 1;
      if (text) greenParts.push(text);
    }
  }
  return {
    constantText: constantParts.join('\n'),
    greenText: greenParts.join('\n'),
    constantEntryCount,
    greenEntryCount,
  };
}

export function collectCharacterTokensText(details) {
  if (!details || typeof details !== 'object') return '';
  const parts = [
    details.description,
    details.personality,
    details.scenario,
    details.firstMes,
  ]
    .map(v => String(v || '').trim())
    .filter(Boolean);
  return parts.join('\n');
}

function finalizeBreakdown(rows, greenItems, approx) {
  const total = rows.reduce((sum, r) => sum + r.tokens, 0);
  const items = rows.map(r => ({
    ...r,
    pct: total > 0 ? Math.max(0, Math.min(100, Math.round((r.tokens / total) * 100))) : 0,
  }));
  const greenEntryCount = greenItems.reduce((sum, g) => sum + Math.max(0, Number(g.count) || 0), 0);
  const greenTotalTokens = greenItems.reduce((sum, g) => sum + Math.max(0, Number(g.tokens) || 0), 0);
  return { total, approx, greenEntryCount, greenTotalTokens, items, greenItems };
}

const TOKEN_FIELDS = Object.freeze([
  Object.freeze({ key: 'preset', label: '预设提示词' }),
  Object.freeze({ key: 'charWorldbook', label: '角色世界书 · 蓝灯', dot: 'blue' }),
  Object.freeze({ key: 'otherWorldbook', label: '其他世界书 · 蓝灯', dot: 'blue' }),
  Object.freeze({ key: 'character', label: '角色设定' }),
  Object.freeze({ key: 'persona', label: '用户人设' }),
]);

function normalizeParts(parts = {}) {
  const hasSplitWb = Object.prototype.hasOwnProperty.call(parts, 'charWorldbook')
    || Object.prototype.hasOwnProperty.call(parts, 'otherWorldbook');
  const charWorldbook = hasSplitWb ? String(parts.charWorldbook || '') : '';
  const otherWorldbook = hasSplitWb ? String(parts.otherWorldbook || '') : String(parts.worldbook || '');
  const hasSplitGreen = Object.prototype.hasOwnProperty.call(parts, 'charGreenCount')
    || Object.prototype.hasOwnProperty.call(parts, 'otherGreenCount');
  return {
    preset: String(parts.preset || ''),
    charWorldbook,
    otherWorldbook,
    character: String(parts.character || ''),
    persona: String(parts.persona || ''),
    charWorldbookGreen: String(parts.charWorldbookGreen || ''),
    otherWorldbookGreen: String(parts.otherWorldbookGreen || ''),
    charGreenCount: hasSplitGreen ? Math.max(0, Number(parts.charGreenCount) || 0) : 0,
    otherGreenCount: hasSplitGreen ? Math.max(0, Number(parts.otherGreenCount) || 0) : Math.max(0, Number(parts.greenEntryCount) || 0),
  };
}

export function computeTokenBreakdown(parts = {}) {
  const norm = normalizeParts(parts);
  const rows = TOKEN_FIELDS.map(f => ({
    key: f.key,
    label: f.label,
    ...(f.dot ? { dot: f.dot } : {}),
    tokens: estimateTokensFallback(norm[f.key]),
  }));
  const greenItems = [
    { key: 'charWorldbookGreen', label: '角色世界书 · 绿灯', dot: 'green', count: norm.charGreenCount, tokens: estimateTokensFallback(norm.charWorldbookGreen) },
    { key: 'otherWorldbookGreen', label: '其他世界书 · 绿灯', dot: 'green', count: norm.otherGreenCount, tokens: estimateTokensFallback(norm.otherWorldbookGreen) },
  ];
  return finalizeBreakdown(rows, greenItems, true);
}

export async function computeTokenBreakdownAsync(parts = {}, cachedCounter = null) {
  const norm = normalizeParts(parts);
  const counter = cachedCounter || createCachedTokenCounter();
  let approx = false;
  const rows = [];
  for (const f of TOKEN_FIELDS) {
    const res = await counter.count(norm[f.key]);
    if (res.approx) approx = true;
    rows.push({ key: f.key, label: f.label, ...(f.dot ? { dot: f.dot } : {}), tokens: res.tokens });
  }
  const [cgRes, ogRes] = await Promise.all([
    counter.count(norm.charWorldbookGreen),
    counter.count(norm.otherWorldbookGreen),
  ]);
  if (cgRes.approx || ogRes.approx) approx = true;
  const greenItems = [
    { key: 'charWorldbookGreen', label: '角色世界书 · 绿灯', dot: 'green', count: norm.charGreenCount, tokens: cgRes.tokens },
    { key: 'otherWorldbookGreen', label: '其他世界书 · 绿灯', dot: 'green', count: norm.otherGreenCount, tokens: ogRes.tokens },
  ];
  return finalizeBreakdown(rows, greenItems, approx);
}
