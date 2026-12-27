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

let greetIframeSeq = 0;

function nextGreetFrameId() {
  greetIframeSeq = (greetIframeSeq + 1) % 1000000;
  return `cgf_${Date.now().toString(36)}_${greetIframeSeq}`;
}

function isFrontendHtmlBlock(raw) {
  const s = String(raw || '');
  if (/<!DOCTYPE\s+html\b|<\s*html\b/i.test(s)) return true;
  if (/<\s*style\b/i.test(s) && /<\s*(?:div|section|table|body|main|details)\b/i.test(s)) return true;
  return false;
}

export function extractFrontendHtmlBlocks(text) {
  let src = String(text || '');
  const blocks = [];
  const pushBlock = rawHtml => {
    const idx = blocks.length;
    blocks.push(String(rawHtml || '').trim());
    return `\n%%CURIO_GREET_IFRAME_${idx}%%\n`;
  };

  // 1. Fenced HTML/status-bar blocks
  src = src.replace(/```(?:html|htm)?[ \t]*\r?\n([\s\S]*?)```/gi, (match, inner) => {
    if (!isFrontendHtmlBlock(inner)) return match;
    return pushBlock(inner);
  });

  // 2. Bare full HTML documents
  src = src.replace(/<!DOCTYPE\s+html\b[\s\S]*?<\/\s*html\s*>/gi, match => pushBlock(match));
  src = src.replace(/<\s*html\b[\s\S]*?<\/\s*html\s*>/gi, match => pushBlock(match));

  return { text: src, blocks };
}

const CURIO_IFRAME_FIT_STYLE = `<style data-curio-fit="1">html,body{margin:0!important;max-width:100%!important;overflow-x:hidden!important;box-sizing:border-box!important;}*,*::before,*::after{box-sizing:border-box;max-width:100%;}img,svg,video,canvas,table{max-width:100%!important;height:auto;}pre,code{white-space:pre-wrap!important;overflow-wrap:anywhere!important;}</style>`;

function buildHeightReporterScript(frameId) {
  const safeJsonId = JSON.stringify(String(frameId || ''));
  return `<script>(function(){var fid=${safeJsonId};function send(){try{var h=Math.max(document.documentElement?document.documentElement.scrollHeight:0,document.body?document.body.scrollHeight:0);window.parent.postMessage({type:'curio-greet-iframe-height',frameId:fid,height:h},'*');}catch(e){}}window.addEventListener('load',send);if(typeof ResizeObserver==='function'){try{new ResizeObserver(send).observe(document.documentElement);}catch(e){}}setTimeout(send,60);})();<\/script>`;
}

function escapeSrcdocAttr(html) {
  return String(html || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
}

function unescapeHtmlEntities(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

export function buildSandboxedFrontendIframe(rawDocHtml, frameId = nextGreetFrameId()) {
  let doc = String(rawDocHtml || '').trim();
  const hasDoctype = /<!DOCTYPE\s+html\b/i.test(doc);
  const hasHtmlTag = /<\s*html\b/i.test(doc);
  if (!hasDoctype && !hasHtmlTag) {
    doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent;">${doc}</body></html>`;
  } else if (!hasDoctype) {
    doc = `<!DOCTYPE html>${doc}`;
  }

  if (/<\s*head\b[^>]*>/i.test(doc)) {
    doc = doc.replace(/<\s*head\b[^>]*>/i, m => `${m}${CURIO_IFRAME_FIT_STYLE}`);
  } else if (/<\s*html\b[^>]*>/i.test(doc)) {
    doc = doc.replace(/<\s*html\b[^>]*>/i, m => `${m}<head>${CURIO_IFRAME_FIT_STYLE}</head>`);
  } else {
    doc = `${CURIO_IFRAME_FIT_STYLE}${doc}`;
  }

  const reporter = buildHeightReporterScript(frameId);
  if (/<\/\s*body\s*>/i.test(doc)) {
    doc = doc.replace(/<\/\s*body\s*>/i, `${reporter}</body>`);
  } else {
    doc = `${doc}${reporter}`;
  }

  const safeId = escapeHtml(String(frameId || ''));
  const srcdoc = escapeSrcdocAttr(doc);
  return `<iframe class="snap-greet-iframe" data-curio-frame-id="${safeId}" sandbox="allow-scripts" loading="lazy" referrerpolicy="no-referrer" srcdoc="${srcdoc}"></iframe>`;
}

function restoreFrontendIframes(html, blocks) {
  let out = String(html || '');
  if (Array.isArray(blocks) && blocks.length) {
    for (let i = 0; i < blocks.length; i++) {
      const iframeHtml = buildSandboxedFrontendIframe(blocks[i], nextGreetFrameId());
      const pWrappedRe = new RegExp(`<p>\s*%%CURIO_GREET_IFRAME_${i}%%\s*</p>`, 'g');
      const bareRe = new RegExp(`%%CURIO_GREET_IFRAME_${i}%%`, 'g');
      out = out.replace(pWrappedRe, () => iframeHtml);
      out = out.replace(bareRe, () => iframeHtml);
    }
  }
  // Fallback upgrade for escaped full HTML documents left inside <pre><code>
  out = out.replace(/<pre\b[^>]*>\s*<code\b[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, (match, inner) => {
    if (!/&lt;!DOCTYPE\s+html\b|&lt;html\b/i.test(inner)) return match;
    const rawDoc = unescapeHtmlEntities(inner);
    return buildSandboxedFrontendIframe(rawDoc, nextGreetFrameId());
  });
  return out;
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

  const { text: strippedText, blocks } = extractFrontendHtmlBlocks(text);
  let outHtml = '';
  if (typeof messageFormattingFn === 'function') {
    try {
      const formatted = messageFormattingFn(strippedText, charName, false, true, -1);
      if (typeof formatted === 'string' && formatted.trim()) {
        outHtml = sanitizeGreetingHtml(formatted);
      }
    } catch (_) {}
  }
  if (!outHtml) {
    outHtml = simpleMarkdownToHtml(strippedText);
  }
  return restoreFrontendIframes(outHtml, blocks);
}
