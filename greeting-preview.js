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

export function formatGreetingPreviewSync(rawText, {
  charName = '',
  regexFn = null,
  messageFormattingFn = null,
} = {}) {
  let text = String(rawText || '');
  if (!text.trim()) return '<p class="snap-greet-empty">空开场白</p>';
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
