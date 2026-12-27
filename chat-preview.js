// Chat filename cleaner, HTML/thinking/status tag stripper, and preview extractor.
// Zero SillyTavern host or DOM dependencies — unit-testable in Node ESM.

export function cleanChatDisplayName(fileNameOrId) {
  return String(fileNameOrId || '').trim().replace(/\.jsonl$/i, '').trim();
}

export function formatChatTimestampShort(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d{2}-\d{2}\s+\d{2}:\d{2}$/.test(s)) return s;
  let date = null;
  if (/^\d{10,14}$/.test(s)) {
    const num = Number(s);
    date = new Date(s.length === 10 ? num * 1000 : num);
  } else {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return s;
  const pad = n => String(n).padStart(2, '0');
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const HIDDEN_BLOCK_PATTERNS = [
  /<!--[\s\S]*?-->/g,
  /<(think|thinking|cot|thought|reasoning|bbs_start|bbs|UpdateVariable|VariableEdit|style|script)\b[^>]*>[\s\S]*?<\/\1>/gi,
  /<(status|status_[a-z0-9_-]*|stat|stats|memory|summary|details|variable|variables|meta|state|info_box)\b[^>]*>[\s\S]*?<\/\1>/gi,
  /<(think|thinking|cot|thought|reasoning|bbs_start|UpdateVariable|VariableEdit|status(?:_[a-z0-9_-]*)?)\b[^>]*>[\s\S]*$/gi,
];

export function cleanChatSnippetText(rawText, maxLen = 140) {
  let text = String(rawText ?? '');
  if (!text) return '';
  for (const re of HIDDEN_BLOCK_PATTERNS) {
    text = text.replace(re, ' ');
  }
  // Remove any remaining bare XML/HTML angle-bracket tags (<content>, </content>, <br>, <div ...>, etc.)
  text = text.replace(/<\/?[a-zA-Z\u4e00-\u9fa5_][a-zA-Z0-9_\u4e00-\u9fa5:-]*(?:\s+[^<>\n]{0,80})?\/?>/g, ' ');
  // Normalize whitespace & collapse repeated spaces/newlines
  text = text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!maxLen || text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

export function parseChatMessagesPayload(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.chat)) return raw.chat;
    if (Array.isArray(raw.messages)) return raw.messages;
    return [];
  }
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];
    // Try whole JSON first (array or wrapped object)
    if (text.startsWith('[') || (text.startsWith('{') && !text.includes('\n'))) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') return parseChatMessagesPayload(parsed);
      } catch (_) {}
    }
    // Fallback to JSONL line-by-line parsing
    const out = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        if (obj && typeof obj === 'object') out.push(obj);
      } catch (_) {}
    }
    return out;
  }
  return [];
}

export function extractChatPreviewData(rawMessages, { charName = '角色', userName = 'User' } = {}) {
  const list = parseChatMessagesPayload(rawMessages);
  const realMessages = list.filter(item =>
    item
    && typeof item === 'object'
    && typeof item.mes === 'string'
    && item.is_system !== true,
  );
  const toEntry = (item, floor) => {
    const isUser = !!item.is_user;
    const speaker = String(item.name || (isUser ? userName : charName) || (isUser ? 'User' : '角色')).trim();
    const cleaned = cleanChatSnippetText(item.mes, isUser ? 160 : 180);
    return {
      speaker,
      isUser,
      floor,
      text: cleaned || '（无可显示的纯文本内容）',
    };
  };

  if (!realMessages.length) {
    return { totalMessages: 0, opening: null, recent: [] };
  }

  const opening = toEntry(realMessages[0], 1);
  const recentStart = Math.max(1, realMessages.length - 3);
  const recentSlice = realMessages.length > 1
    ? realMessages.slice(recentStart)
    : [];
  const recent = recentSlice.map((item, idx) => toEntry(item, recentStart + idx + 1));

  return {
    totalMessages: realMessages.length,
    opening,
    recent,
  };
}
