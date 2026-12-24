function hasTemplate(select, name) {
  return !!name && !!select && !select.disabled
    && Array.from(select.options || []).some(option => option.value === name && !option.disabled);
}

export function getActiveReasoningTemplate(reasoning, select) {
  if (!reasoning || reasoning.enabled === false || !(reasoning.auto_parse || reasoning.add_to_prompts)) return '';
  const name = typeof reasoning.name === 'string' ? reasoning.name : '';
  return hasTemplate(select, name) ? name : '';
}

export function restoreReasoningTemplate(name, reasoning, select) {
  if (!reasoning || reasoning.enabled === false || !(reasoning.auto_parse || reasoning.add_to_prompts)) return false;
  if (!hasTemplate(select, name)) return false;
  // WHY: the native change handler also restores the template delimiters and saves settings.
  select.value = name;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
