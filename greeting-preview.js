// Safe greeting renderer for Chrono preview & zoom modal.
// Prefers SillyTavern native getRegexedString + messageFormatting when available,
// with safe HTML sanitization and lightweight Markdown fallback.

import { escapeHtml } from './core.js';

export function sanitizeGreetingHtml(html) {
  let out = String(html || '');
  // Remove dangerous executable blocks
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '');
  out = out.replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '');
  out = out.replace(/<embed\b[^>]*\/?>/gi, '');
  // Strip inline event handlers like onclick="..." / onerror=...
  out = out.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript: URLs
  out = out.replace(/(\b(?:href|src|action)\s*=\s*["']?)\s*javascript:[^"'\s>]*/gi, '$1#');
  return out;
}

export function simpleMarkdownToHtml(raw) {
  const src = String(raw || '').replace(/\r\n/g, '\n');
  // Preserve safe inline HTML blocks like <details>, <div ...>, <style>
  const hasHtmlTags = /<(?:div|span|details|summary|table|tr|td|th|style|p|br|hr|b|i|em|strong|font|section|article|blockquote|ul|ol|li|h[1-6])\b/i.test(src);
  if (hasHtmlTags) {
    return sanitizeGreetingHtml(src).replace(/\n/g, '<br>');
  }
  let out = escapeHtml(src);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  out = out.replace(/\n/g, '<br>');
  return out;
}

export function buildGreetingCacheKey(charId, idx, userName = '') {
  return `${String(charId || '')}::${Number(idx) || 0}::${String(userName || '')}`;
}

export function replaceGreetingMacros(text, { charName = '', userName = '' } = {}) {
  let out = String(text || '');
  if (userName) out = out.replace(/\{\{user\}\}/gi, () => userName);
  if (charName) out = out.replace(/\{\{char\}\}/gi, () => charName);
  return out;
}

export function filterCardRegexScripts(scripts, placement = 2) {
  if (!Array.isArray(scripts)) return [];
  const target = Number(placement);
  return scripts.filter(s => {
    if (!s || typeof s !== 'object') return false;
    if (s.disabled || s.promptOnly) return false;
    if (Array.isArray(s.placement) && s.placement.length > 0) {
      return s.placement.map(Number).includes(target);
    }
    return true;
  });
}

function parseRegexPattern(raw) {
  const src = String(raw || '');
  if (!src) return null;
  const m = src.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
  try {
    if (m) return new RegExp(m[1], m[2]);
    return new RegExp(src, 'g');
  } catch (_) {
    return null;
  }
}

export function applyRegexScriptFallback(script, text, { charName = '', userName = '' } = {}) {
  if (!script || typeof script !== 'object') return String(text || '');
  const re = parseRegexPattern(script.findRegex);
  if (!re) return String(text || '');
  const tpl = String(script.replaceString ?? '');
  try {
    return String(text || '').replace(re, (...args) => {
      const match = args[0] ?? '';
      let out = tpl.replace(/\{\{match\}\}/gi, () => match);
      out = out.replace(/\$(\d+)/g, (_, idx) => {
        const n = Number(idx);
        return n >= 1 && n < args.length - 2 ? String(args[n] ?? '') : '';
      });
      return replaceGreetingMacros(out, { charName, userName });
    });
  } catch (_) {
    return String(text || '');
  }
}

export function formatGreetingPreviewSync(rawText, {
  charName = '',
  userName = '',
  cardRegexScripts = null,
  applyCardRegexFn = null,
  regexFn = null,
  messageFormattingFn = null,
} = {}) {
  let text = String(rawText || '');
  if (!text.trim()) return '<p class="snap-greet-empty">空开场白</p>';
  text = replaceGreetingMacros(text, { charName, userName });
  const scopedScripts = filterCardRegexScripts(cardRegexScripts, 2);
  if (scopedScripts.length) {
    for (const script of scopedScripts) {
      try {
        const next = typeof applyCardRegexFn === 'function'
          ? applyCardRegexFn(script, text)
          : applyRegexScriptFallback(script, text, { charName, userName });
        if (typeof next === 'string') text = next;
      } catch (_) {}
    }
  }
  if (typeof regexFn === 'function') {
    try {
      const processed = regexFn(text, charName);
      if (typeof processed === 'string') text = processed;
    } catch (_) {}
  }
  if (typeof messageFormattingFn === 'function') {
    try {
      const formatted = messageFormattingFn(text, charName, false, true, -1);
      if (typeof formatted === 'string' && formatted.trim()) {
        return sanitizeGreetingHtml(formatted);
      }
    } catch (_) {}
  }
  return simpleMarkdownToHtml(text);
}
