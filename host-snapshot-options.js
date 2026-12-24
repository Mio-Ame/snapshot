export function restoreHostTheme(name, powerUser, doc, saveSettings) {
  const select = doc.getElementById('themes');
  if (!name || !powerUser || !select || select.disabled || !Array.from(select.options || []).some(option => option.value === name && !option.disabled)) return false;
  if (powerUser.theme === name) return true;
  const cssInput = doc.getElementById('customCSS');
  const cssEnabled = doc.getElementById('customCSSEnabled');
  const customStyle = doc.getElementById('custom-style');
  const custom = { css: powerUser.custom_css, enabled: powerUser.custom_css_enabled };
  const styleText = customStyle?.textContent ?? (custom.enabled === false ? '' : custom.css || '');
  const inputText = cssInput?.value;
  const inputEnabled = cssEnabled?.checked;

  try {
    select.value = name;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  } finally {
    // WHY: SillyTavern's theme selector can load the theme's bundled custom CSS.
    powerUser.custom_css = custom.css;
    powerUser.custom_css_enabled = custom.enabled;
    const appliedStyle = doc.getElementById('custom-style');
    if (appliedStyle) appliedStyle.textContent = styleText;
    if (cssInput) cssInput.value = inputText;
    if (cssEnabled) cssEnabled.checked = inputEnabled;
    saveSettings();
  }
  return powerUser.theme === name;
}

function greetingBounds(character) {
  const primary = character?.first_mes || character?.data?.first_mes || '';
  const alternates = character?.data?.alternate_greetings;
  return { start: primary ? 0 : 1, end: Array.isArray(alternates) ? alternates.length : 0 };
}

export function hasGreetingIndex(character, index) {
  const { start, end } = greetingBounds(character);
  return !!character && Number.isInteger(index) && index >= start && index <= end;
}

export function readGreetingIndex(character, firstMessage) {
  const { start, end } = greetingBounds(character);
  const swipe = firstMessage?.swipe_id ?? 0;
  if (!character || firstMessage?.is_user || firstMessage?.is_system || firstMessage?.gen_started || firstMessage?.gen_finished) return null;
  if (firstMessage?.swipe_info?.[swipe]?.gen_started || firstMessage?.swipe_info?.[swipe]?.gen_finished) return null;
  if (!Number.isInteger(swipe) || swipe < 0 || swipe + start > end) return null;
  return swipe + start;
}

export function getGreetingSwipe(character, messages, index) {
  // WHY: switching an opener after the conversation has begun changes the context of existing replies.
  if (messages?.length !== 1 || readGreetingIndex(character, messages[0]) === null) return null;
  const { start, end } = greetingBounds(character);
  if (!Number.isInteger(index) || index < start || index > end) return null;
  const first = messages[0];
  const swipe = index - start;
  if (swipe === 0 && !Array.isArray(first.swipes)) return 0;
  const targetInfo = first.swipe_info?.[swipe];
  if (targetInfo?.gen_started || targetInfo?.gen_finished || typeof first.swipes?.[swipe] !== 'string') return null;
  return swipe;
}
