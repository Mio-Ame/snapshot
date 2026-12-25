// Pure parser & exact minimal patch engine for author greeting worldbook schemes (WBO-compatible).
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

export const TITLE_TAG_REGEX = /<!---?[\s\u3000]*title[\s\u3000]*[:：][\s\u3000]*(.*?)[\s\u3000]*-?-->/i;
export const DESC_TAG_REGEX = /<!---?[\s\u3000]*desc[\s\u3000]*[:：][\s\u3000]*(.*?)[\s\u3000]*-?-->/i;
export const LORE_TAG_REGEX = /<!---?[\s\u3000]*lore[\s\u3000]*[:：][\s\u3000]*([\d,\s\u3000，]+)[\s\u3000]*-?-->/i;
export const EXCLUDE_TAG_REGEX = /<!---?[\s\u3000]*exclude[\s\u3000]*[:：][\s\u3000]*([\d,\s\u3000，]+)[\s\u3000]*-?-->/i;
export const ROUTE_INDEX_TAG_REGEX = /<!---?[\s\u3000]*route[\s\u3000]*[:：][\s\u3000]*(\d+)[\s\u3000]*-?-->/i;

const HEAD_SCAN_LIMIT = 1200;

function parseUidList(raw) {
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  for (const part of String(raw).split(/[,\s\u3000，]+/)) {
    const clean = part.trim();
    if (!/^\d+$/.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function parseGreetingLoreTags(rawText, fallbackIndex = 0) {
  const head = String(rawText || '').slice(0, HEAD_SCAN_LIMIT);
  const titleMatch = head.match(TITLE_TAG_REGEX);
  const descMatch = head.match(DESC_TAG_REGEX);
  const loreMatch = head.match(LORE_TAG_REGEX);
  const excludeMatch = head.match(EXCLUDE_TAG_REGEX);
  const routeMatch = head.match(ROUTE_INDEX_TAG_REGEX);

  const title = titleMatch ? String(titleMatch[1] || '').trim() : '';
  const desc = descMatch ? String(descMatch[1] || '').trim() : '';
  const loreUids = loreMatch ? parseUidList(loreMatch[1]) : [];
  const excludeUids = excludeMatch ? parseUidList(excludeMatch[1]) : [];
  const routeIndex = routeMatch ? Number(routeMatch[1]) : null;
  const hasLoreScheme = loreUids.length > 0 || excludeUids.length > 0;
  const swipeIndex = Math.max(0, Math.round(Number(fallbackIndex) || 0));
  const label = title ? `第 ${swipeIndex + 1} 条 · ${title}` : `第 ${swipeIndex + 1} 条`;

  return {
    swipeIndex,
    routeIndex: Number.isFinite(routeIndex) ? routeIndex : null,
    label,
    title,
    desc,
    loreUids,
    excludeUids,
    hasLoreScheme,
  };
}

export function buildGreetingLoreIndex({ firstMes = '', alternateGreetings = [], chatSwipes = [] } = {}) {
  const cardList = [firstMes, ...(Array.isArray(alternateGreetings) ? alternateGreetings : [])];
  const swipeList = Array.isArray(chatSwipes) ? chatSwipes : [];
  const total = Math.max(cardList.length, swipeList.length);
  const items = [];
  const managedUidSet = new Set();

  for (let i = 0; i < total; i++) {
    const cardText = String(cardList[i] ?? '');
    const swipeText = String(swipeList[i] ?? '');
    const cardParsed = parseGreetingLoreTags(cardText, i);
    const swipeParsed = swipeText ? parseGreetingLoreTags(swipeText, i) : null;
    // Prefer chat swipe tags when present with lore/exclude/title, otherwise card greeting
    const chosen = (swipeParsed && (swipeParsed.hasLoreScheme || swipeParsed.title || !cardParsed.hasLoreScheme))
      ? swipeParsed
      : cardParsed;
    for (const uid of chosen.loreUids) managedUidSet.add(uid);
    items.push(chosen);
  }

  return {
    items,
    managedUidSet,
    hasAnyScheme: items.some(it => it.hasLoreScheme),
  };
}

export function computeGreetingLorePatch(index, targetSwipeIndex, existingEntries) {
  if (!index || !Array.isArray(index.items) || !index.items.length) return null;
  const idx = Math.max(0, Math.min(index.items.length - 1, Math.round(Number(targetSwipeIndex) || 0)));
  const target = index.items[idx];
  if (!target || !target.hasLoreScheme) return null;

  // Build lookup of current book entries: uid(string) -> boolean(enabled)
  const currentMap = new Map();
  if (Array.isArray(existingEntries)) {
    for (const e of existingEntries) {
      if (e == null || e.uid == null) continue;
      currentMap.set(String(e.uid), e.enabled !== false);
    }
  } else if (existingEntries && typeof existingEntries === 'object') {
    for (const [k, v] of Object.entries(existingEntries)) {
      currentMap.set(String(k), v !== false);
    }
  }

  const excludeSet = new Set(target.excludeUids || []);
  const targetLoreSet = new Set(target.loreUids || []);
  const managedSet = index.managedUidSet instanceof Set ? index.managedUidSet : new Set();

  // Union of managed UIDs + target lore + target exclude, intersected with real entries in this worldbook
  const affectedUids = new Set([...managedSet, ...targetLoreSet, ...excludeSet]);
  const changes = [];
  const uidMap = {};
  let enabledCount = 0;
  let disabledCount = 0;

  for (const uid of affectedUids) {
    if (!currentMap.has(uid)) continue;
    const prevOn = currentMap.get(uid);
    let nextOn = false;
    if (excludeSet.has(uid)) nextOn = false;
    else if (targetLoreSet.has(uid)) nextOn = true;
    else nextOn = false;

    if (prevOn !== nextOn) {
      changes.push({ uid, nextEnabled: nextOn });
      uidMap[uid] = nextOn;
      if (nextOn) enabledCount += 1;
      else disabledCount += 1;
    }
  }

  return {
    target,
    changes,
    uidMap,
    enabledCount,
    disabledCount,
    diffCount: changes.length,
  };
}
