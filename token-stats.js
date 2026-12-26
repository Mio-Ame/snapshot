// Token statistics & formatting for 时匣 · Chrono.
// Pure helpers are directly unit-testable in Node ESM.
// Prefers SillyTavern host token counter async API with content-hash caching,
// falling back cleanly to a CJK/Latin weighted estimate.

const CJK_RE = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef\u3040-\u30ff\uac00-\ud7af]/;

export const TOKEN_CATEGORIES = Object.freeze([
  Object.freeze({ key: 'worldbook', label: '世界书', colorVar: '--snap-tok-wb' }),
  Object.freeze({ key: 'preset', label: '预设', colorVar: '--snap-tok-preset' }),
  Object.freeze({ key: 'character', label: 'Char 描述', colorVar: '--snap-tok-char' }),
  Object.freeze({ key: 'persona', label: 'User 人设', colorVar: '--snap-tok-persona' }),
  Object.freeze({ key: 'chatHistory', label: '聊天历史', colorVar: '--snap-tok-chat' }),
  Object.freeze({ key: 'otherInject', label: '其他注入', colorVar: '--snap-tok-other' }),
]);

export const WB_ROLE_TAGS = Object.freeze({
  primary: '主绑',
  additional: '附加',
  global: '全局',
  chat: '聊天',
  persona: '人设',
});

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

export function formatTokenCount(num, { compact = false, estimated = false } = {}) {
  void estimated; // Estimation is communicated via a lightweight 「估算」 badge, never '~' or 'k'.
  const n = Math.max(0, Math.round(Number(num) || 0));
  if (compact && n >= 10000) {
    const wan = (n / 10000).toFixed(2).replace(/\.?0+$/, '');
    return `${wan}万`;
  }
  return n.toLocaleString('zh-CN');
}

export function formatTokenPct(value, total) {
  const v = Math.max(0, Number(value) || 0);
  const t = Math.max(0, Number(total) || 0);
  if (v <= 0 || t <= 0) return '0%';
  const pct = (v / t) * 100;
  if (pct < 1) return '<1%';
  if (pct > 99 && v < t) return '99%';
  return `${Math.round(pct)}%`;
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

export function createCachedTokenCounter(hostCountFn = null, maxEntries = 256) {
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

const ST_COMMENT_MACRO_RE = /\{\{\s*\/\/[\s\S]*?\}\}/g;

export function stripCommentMacros(text) {
  if (!text) return '';
  return String(text).replace(ST_COMMENT_MACRO_RE, '');
}

export const stripPresetCommentMacros = stripCommentMacros;

export function collectPresetTokensText(prompts, opts = null) {
  if (!Array.isArray(prompts) || !prompts.length) return '';
  const groupsById = opts?.groupsById && typeof opts.groupsById === 'object' ? opts.groupsById : null;
  const promptGroupMap = opts?.promptGroupMap && typeof opts.promptGroupMap === 'object' ? opts.promptGroupMap : null;
  const parts = [];
  for (const p of prompts) {
    if (!p || !p.enabled || p.marker) continue;
    if (groupsById && promptGroupMap) {
      const pid = p.id || p.identifier;
      const gid = pid ? promptGroupMap[pid] : '';
      const grp = gid ? groupsById[gid] : null;
      if (grp && grp.enabled === false) continue;
    }
    const text = stripCommentMacros(p.content || '').trim();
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
    if (!e) continue;
    const isEnabled = typeof e.enabled === 'boolean' ? e.enabled : !e.disable;
    if (!isEnabled) continue;
    const text = String(e.content || '').trim();
    if (!text) continue;
    const isConstant = e.constant === true || e.strategyType === 'constant';
    if (isConstant) {
      constantEntryCount += 1;
      constantParts.push(text);
    } else {
      greenEntryCount += 1;
      greenParts.push(text);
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

function normalizeParts(parts = {}) {
  const hasExplicitBooks = Array.isArray(parts.worldbooks) && parts.worldbooks.length > 0;
  const worldbooks = hasExplicitBooks
    ? parts.worldbooks
      .filter(b => b && b.name)
      .map(b => ({
        name: String(b.name),
        displayName: String(b.displayName || b.name),
        role: b.role || 'global',
        roleTag: WB_ROLE_TAGS[b.role] || String(b.roleTag || '附加'),
        constantText: String(b.constantText || ''),
        greenText: String(b.greenText || ''),
        constantCount: Math.max(0, Number(b.constantCount) || 0),
        greenCount: Math.max(0, Number(b.greenCount) || 0),
        totalEntries: Math.max(0, Number(b.totalEntries) || 0),
        status: b.status === 'loading' || b.status === 'unreadable' ? b.status : 'ready',
      }))
    : [];

  if (!hasExplicitBooks) {
    const charConst = String(parts.charWorldbook || '');
    const otherConst = String(parts.otherWorldbook || parts.worldbook || '');
    const charGreen = String(parts.charWorldbookGreen || '');
    const otherGreen = String(parts.otherWorldbookGreen || '');
    const charGreenCnt = Math.max(0, Number(parts.charGreenCount) || 0);
    const otherGreenCnt = Math.max(0, Number(parts.otherGreenCount ?? parts.greenEntryCount) || 0);
    const charConstCnt = Math.max(0, Number(parts.charConstCount) || (charConst ? 1 : 0));
    const otherConstCnt = Math.max(0, Number(parts.otherConstCount) || (otherConst ? 1 : 0));
    if (charConst || charGreen || charGreenCnt) {
      worldbooks.push({
        name: '角色世界书',
        displayName: '角色世界书',
        role: 'primary',
        roleTag: '主绑',
        constantText: charConst,
        greenText: charGreen,
        constantCount: charConstCnt,
        greenCount: charGreenCnt,
        totalEntries: charConstCnt + charGreenCnt,
      });
    }
    if (otherConst || otherGreen || otherGreenCnt) {
      worldbooks.push({
        name: '其他世界书',
        displayName: '其他世界书',
        role: 'additional',
        roleTag: '附加',
        constantText: otherConst,
        greenText: otherGreen,
        constantCount: otherConstCnt,
        greenCount: otherGreenCnt,
        totalEntries: otherConstCnt + otherGreenCnt,
      });
    }
  }

  return {
    preset: String(parts.preset || ''),
    character: String(parts.character || ''),
    persona: String(parts.persona || ''),
    chatHistory: String(parts.chatHistory || ''),
    otherInject: String(parts.otherInject || ''),
    worldbooks,
    mountedBookCount: parts.mountedBookCount != null
      ? Math.max(0, Number(parts.mountedBookCount) || 0)
      : worldbooks.length,
    includeChat: parts.includeChat !== false,
  };
}

function finalizeStructuredBreakdown({
  norm,
  presetTokens,
  characterTokens,
  personaTokens,
  chatHistoryTokens,
  otherInjectTokens,
  bookResults,
  approx,
}) {
  const constantTokens = bookResults.reduce((s, b) => s + b.constantTokens, 0);
  const greenTokens = bookResults.reduce((s, b) => s + b.greenTokens, 0);
  const constantCount = bookResults.reduce((s, b) => s + b.constantCount, 0);
  const greenCount = bookResults.reduce((s, b) => s + b.greenCount, 0);
  const worldbookTokens = constantTokens + greenTokens;
  const enabledCount = constantCount + greenCount;

  const rawByKey = {
    worldbook: worldbookTokens,
    preset: presetTokens,
    character: characterTokens,
    persona: personaTokens,
    chatHistory: norm.includeChat ? chatHistoryTokens : 0,
    otherInject: otherInjectTokens,
  };

  const total = Object.values(rawByKey).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0);

  const categories = TOKEN_CATEGORIES
    .filter(cat => {
      if (cat.key === 'chatHistory' && !norm.includeChat) return false;
      if (cat.key === 'otherInject' && rawByKey.otherInject <= 0) return false;
      return true;
    })
    .map(cat => {
      const tokens = Math.max(0, Number(rawByKey[cat.key]) || 0);
      const rawPct = total > 0 ? (tokens / total) * 100 : 0;
      return {
        key: cat.key,
        label: cat.label,
        colorVar: cat.colorVar,
        tokens,
        pct: total > 0 ? Math.round(rawPct) : 0,
        exactPct: rawPct,
        pctLabel: formatTokenPct(tokens, total),
      };
    });

  const books = bookResults
    .map(b => {
      const tokens = b.constantTokens + b.greenTokens;
      return {
        ...b,
        tokens,
        enabledCount: b.constantCount + b.greenCount,
        pct: worldbookTokens > 0 ? Math.round((tokens / worldbookTokens) * 100) : 0,
        pctLabel: formatTokenPct(tokens, worldbookTokens),
      };
    })
    .sort((a, b) => b.tokens - a.tokens || a.displayName.localeCompare(b.displayName, 'zh-CN'));

  const wbBreakdown = {
    mountedCount: norm.mountedBookCount,
    enabledCount,
    constantCount,
    greenCount,
    constantTokens,
    greenTokens,
    constantPct: worldbookTokens > 0 ? Math.round((constantTokens / worldbookTokens) * 100) : 0,
    greenPct: worldbookTokens > 0 ? Math.round((greenTokens / worldbookTokens) * 100) : 0,
    constantPctLabel: formatTokenPct(constantTokens, worldbookTokens),
    greenPctLabel: formatTokenPct(greenTokens, worldbookTokens),
    books,
  };

  return {
    total,
    approx: !!approx,
    includeChat: norm.includeChat,
    mountedBookCount: norm.mountedBookCount,
    enabledEntryCount: enabledCount,
    constantTotalTokens: constantTokens,
    greenTotalTokens: greenTokens,
    greenEntryCount: greenCount,
    categories,
    wbBreakdown,
  };
}

export function computeTokenBreakdown(parts = {}) {
  const norm = normalizeParts(parts);
  const presetTokens = estimateTokensFallback(norm.preset);
  const characterTokens = estimateTokensFallback(norm.character);
  const personaTokens = estimateTokensFallback(norm.persona);
  const chatHistoryTokens = norm.includeChat ? estimateTokensFallback(norm.chatHistory) : 0;
  const otherInjectTokens = estimateTokensFallback(norm.otherInject);
  const bookResults = norm.worldbooks.map(b => ({
    name: b.name,
    displayName: b.displayName,
    role: b.role,
    roleTag: b.roleTag,
    constantCount: b.constantCount,
    greenCount: b.greenCount,
    totalEntries: b.totalEntries,
    status: b.status || 'ready',
    constantTokens: estimateTokensFallback(b.constantText),
    greenTokens: estimateTokensFallback(b.greenText),
  }));
  return finalizeStructuredBreakdown({
    norm,
    presetTokens,
    characterTokens,
    personaTokens,
    chatHistoryTokens,
    otherInjectTokens,
    bookResults,
    approx: true,
  });
}

export async function computeTokenBreakdownAsync(parts = {}, cachedCounter = null) {
  const norm = normalizeParts(parts);
  const counter = cachedCounter || createCachedTokenCounter();
  let approx = false;
  const countOne = async text => {
    const res = await counter.count(text);
    if (res.approx) approx = true;
    return res.tokens;
  };
  const [presetTokens, characterTokens, personaTokens, chatHistoryTokens, otherInjectTokens] = await Promise.all([
    countOne(norm.preset),
    countOne(norm.character),
    countOne(norm.persona),
    norm.includeChat ? countOne(norm.chatHistory) : Promise.resolve(0),
    countOne(norm.otherInject),
  ]);
  const bookResults = new Array(norm.worldbooks.length);
  const maxConc = Math.min(4, Math.max(1, norm.worldbooks.length));
  let nextBookIdx = 0;
  const runWorker = async () => {
    while (nextBookIdx < norm.worldbooks.length) {
      const idx = nextBookIdx++;
      const b = norm.worldbooks[idx];
      const [constantTokens, greenTokens] = await Promise.all([
        countOne(b.constantText),
        countOne(b.greenText),
      ]);
      bookResults[idx] = {
        name: b.name,
        displayName: b.displayName,
        role: b.role,
        roleTag: b.roleTag,
        constantCount: b.constantCount,
        greenCount: b.greenCount,
        totalEntries: b.totalEntries,
        status: b.status || 'ready',
        constantTokens,
        greenTokens,
      };
    }
  };
  if (norm.worldbooks.length) {
    await Promise.all(Array.from({ length: maxConc }, runWorker));
  }
  return finalizeStructuredBreakdown({
    norm,
    presetTokens,
    characterTokens,
    personaTokens,
    chatHistoryTokens,
    otherInjectTokens,
    bookResults,
    approx,
  });
}

export function buildActualPromptBreakdown({
  messages = null,
  promptString = '',
  replyText = '',
  presetText = '',
  characterText = '',
  personaText = '',
  counter = null,
  timestamp = Date.now(),
} = {}) {
  const countSync = text => {
    if (!text) return { tokens: 0, approx: false };
    if (counter?.countSync) return counter.countSync(text);
    return { tokens: estimateTokensFallback(text), approx: true };
  };

  let worldbookText = '';
  let chatText = '';
  let otherText = '';
  let presetHit = '';
  let charHit = '';
  let personaHit = '';
  let approx = false;

  const pNorm = presetText.trim();
  const cNorm = characterText.trim();
  const uNorm = personaText.trim();

  if (Array.isArray(messages) && messages.length) {
    for (const msg of messages) {
      if (!msg) continue;
      const role = String(msg.role || '').toLowerCase();
      const content = typeof msg.content === 'string'
        ? msg.content
        : (Array.isArray(msg.content) ? msg.content.map(c => (c?.type === 'text' ? c.text : '')).join('\n') : '');
      const text = String(content || '').trim();
      if (!text) continue;
      const name = String(msg.name || '').toLowerCase();
      const ident = String(msg.identifier || '').toLowerCase();
      if (ident.includes('worldinfo') || ident.includes('lore') || name.includes('world')) {
        worldbookText += `\n${text}`;
      } else if (role === 'system') {
        if (uNorm && text.includes(uNorm.slice(0, Math.min(24, uNorm.length)))) personaHit += `\n${text}`;
        else if (cNorm && text.includes(cNorm.slice(0, Math.min(24, cNorm.length)))) charHit += `\n${text}`;
        else if (pNorm && text.includes(pNorm.slice(0, Math.min(24, pNorm.length)))) presetHit += `\n${text}`;
        else otherText += `\n${text}`;
      } else if (role === 'user' || role === 'assistant') {
        chatText += `\n${text}`;
      } else {
        otherText += `\n${text}`;
      }
    }
  } else if (promptString) {
    chatText = String(promptString);
  }

  const measure = txt => {
    const r = countSync(txt.trim());
    if (r.approx) approx = true;
    return r.tokens;
  };

  const wbTok = measure(worldbookText);
  const prTok = measure(presetHit);
  const chTok = measure(charHit);
  const peTok = measure(personaHit);
  const ctTok = measure(chatText);
  const otTok = measure(otherText);
  const replyTok = measure(String(replyText || ''));

  const rawByKey = {
    worldbook: wbTok,
    preset: prTok,
    character: chTok,
    persona: peTok,
    chatHistory: ctTok,
    otherInject: otTok,
  };
  const total = Object.values(rawByKey).reduce((s, n) => s + n, 0);
  const categories = TOKEN_CATEGORIES
    .filter(cat => cat.key !== 'otherInject' || rawByKey.otherInject > 0)
    .map(cat => {
      const tokens = rawByKey[cat.key];
      const rawPct = total > 0 ? (tokens / total) * 100 : 0;
      return {
        key: cat.key,
        label: cat.label,
        colorVar: cat.colorVar,
        tokens,
        pct: total > 0 ? Math.round(rawPct) : 0,
        exactPct: rawPct,
        pctLabel: formatTokenPct(tokens, total),
      };
    });

  return {
    total,
    replyTokens: replyTok,
    approx,
    isActual: true,
    timestamp,
    includeChat: true,
    mountedBookCount: 0,
    enabledEntryCount: 0,
    constantTotalTokens: 0,
    greenTotalTokens: 0,
    greenEntryCount: 0,
    categories,
    wbBreakdown: null,
  };
}
