function hasTemplate(select, name) {
  return !!name && !!select && !select.disabled
    && Array.from(select.options || []).some(option => option.value === name && !option.disabled);
}

export function getActiveReasoningTemplate(reasoning, select) {
  if (!reasoning || reasoning.enabled === false || !(reasoning.auto_parse || reasoning.add_to_prompts)) return '';
  const name = typeof reasoning.name === 'string' ? reasoning.name : '';
  return hasTemplate(select, name) ? name : '';
}

export function listAvailableReasoningTemplates(select) {
  if (!select || !select.options) return [];
  const out = [];
  const seen = new Set();
  for (const opt of Array.from(select.options)) {
    const val = String(opt?.value || '').trim();
    if (!val || opt?.disabled || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out;
}

function formatAffixPreview(raw, maxLen = 28) {
  const s = String(raw ?? '').replace(/\r\n/g, '\n').replace(/\n/g, '↵').trim();
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

export function formatReasoningAffixes(prefix, suffix) {
  const pre = formatAffixPreview(prefix);
  const suf = formatAffixPreview(suffix);
  if (pre && suf) return `前缀：${pre} · 后缀：${suf}`;
  if (pre) return `前缀：${pre}`;
  if (suf) return `后缀：${suf}`;
  return '';
}

export function restoreReasoningTemplate(name, reasoning, select) {
  if (!reasoning || reasoning.enabled === false || !(reasoning.auto_parse || reasoning.add_to_prompts)) return false;
  if (!hasTemplate(select, name)) return false;
  // WHY: the native change handler also restores the template delimiters and saves settings.
  select.value = name;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
