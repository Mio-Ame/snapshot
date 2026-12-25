const LOCK_KEY = 'custom_background';
const LIST_KEY = 'chat_backgrounds';

export function parseBackgroundUrl(value, origin = globalThis.location?.origin) {
  const raw = String(value || '').match(/^url\(\s*(['"]?)(.*?)\1\s*\)$/i)?.[2];
  if (!raw || !origin) return '';
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin || !/\.(?:png|jpe?g|webp|gif|avif|bmp|apng|mp4)(?:$)/i.test(url.pathname)) return '';
    return url.pathname;
  } catch (_) { return ''; }
}

export async function captureTavernBackground(metadata) {
  const lock = metadata?.[LOCK_KEY];
  if (lock) {
    const path = parseBackgroundUrl(lock);
    if (!path) return null;
    let name = path.split('/').pop();
    try { name = decodeURIComponent(name); } catch (_) {}
    return { kind: 'chat', name, path };
  }
  try {
    const native = await import('../../../backgrounds.js');
    const name = native.background_settings?.name;
    return name ? { kind: 'global', name } : null;
  } catch (_) { return null; }
}

export async function applyTavernBackground(record, { currentChat, getMetadata, saveMetadata, eventSource, eventTypes }) {
  if (!record?.name) return false;
  const chatId = currentChat();
  const metadata = getMetadata();
  const path = record.kind === 'global'
    ? `/backgrounds/${encodeURIComponent(record.name)}`
    : parseBackgroundUrl(`url("${record.path || ''}")`);
  if (!path || (record.kind === 'chat' && !chatId)) return false;
  try {
    const file = await fetch(path, { method: 'HEAD', cache: 'no-cache' });
    if (!file.ok || !/^(image\/|video\/)/i.test(file.headers.get('content-type') || '')) return false;
    if (currentChat() !== chatId || getMetadata() !== metadata) return false;
    const css = `url("${path.replace(/"/g, '%22')}")`;
    if (record.kind === 'global') {
      const native = await import('../../../backgrounds.js');
      if (currentChat() !== chatId || getMetadata() !== metadata
        || typeof native.loadBackgroundSettings !== 'function' || !native.background_settings) return false;
      const hadLock = !!(chatId && metadata?.[LOCK_KEY]);
      if (hadLock) delete metadata[LOCK_KEY];
      native.loadBackgroundSettings({ background: { ...native.background_settings, name: record.name, url: css } });
      if (hadLock) await saveMetadata();
    } else {
      if (!metadata) return false;
      const list = Array.isArray(metadata[LIST_KEY]) ? metadata[LIST_KEY] : [];
      // Reuse the native chat-background event without adding duplicate assets to the chat.
      if (!list.includes(path) && !list.includes(path.replace(/^\//, '')) && eventTypes.FORCE_SET_BACKGROUND) {
        await eventSource.emit(eventTypes.FORCE_SET_BACKGROUND, { path, url: css });
      } else {
        metadata[LOCK_KEY] = css;
        const background = document.getElementById('bg1');
        if (background) background.style.backgroundImage = css;
        if (eventTypes.BACKGROUND_CHANGED) await eventSource.emit(eventTypes.BACKGROUND_CHANGED, css);
        await saveMetadata();
      }
    }
    return true;
  } catch (_) { return false; }
}
