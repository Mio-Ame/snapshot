// Pure helpers for「迷你速切小面板（Quick Switcher）」.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

export const DEFAULT_OPEN_MODES = Object.freeze(['mini', 'full']);
export const QS_WIDTH = 258;
export const QS_MAX_HEIGHT = 360;

export function normalizeDefaultOpenMode(raw) {
  return raw === 'full' ? 'full' : 'mini';
}

export function normalizeQuickSwitcherPos(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const x = Number(raw.x);
  const y = Number(raw.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x), y: Math.round(y) };
}

export function clampQuickSwitcherPos(pos, {
  viewport = { width: 1280, height: 800, offsetTop: 0 },
  panelWidth = QS_WIDTH,
  panelHeight = QS_MAX_HEIGHT,
} = {}) {
  const vw = Math.max(280, Math.round(Number(viewport?.width) || 1280));
  const vh = Math.max(300, Math.round(Number(viewport?.height) || 800));
  const offsetTop = Math.max(0, Math.round(Number(viewport?.offsetTop) || 0));
  const isMobile = vw < 640;
  const edgePad = isMobile ? 8 : 12;
  const topPad = offsetTop + (isMobile ? 10 : 12);
  const bottomPad = 12;

  const width = Math.min(Math.max(248, Math.round(panelWidth || QS_WIDTH)), 268, Math.max(220, vw - edgePad * 2));
  const maxHeight = Math.min(QS_MAX_HEIGHT, Math.max(180, vh - (topPad - offsetTop) - bottomPad));
  const estHeight = Math.min(maxHeight, Math.max(120, Math.round(panelHeight || QS_MAX_HEIGHT)));

  const left = Math.round(Math.max(edgePad, Math.min(vw - width - edgePad, Number(pos?.x) || edgePad)));
  const top = Math.round(Math.max(topPad, Math.min(offsetTop + vh - estHeight - bottomPad, Number(pos?.y) || topPad)));
  return { left, top, width, maxHeight };
}

export function computeQuickSwitcherPosition({
  source = 'edge',
  anchorRect = null,
  handleSide = 'left',
  viewport = { width: 1280, height: 800, offsetTop: 0 },
  panelWidth = QS_WIDTH,
  panelHeight = QS_MAX_HEIGHT,
} = {}) {
  const vw = Math.max(280, Math.round(Number(viewport?.width) || 1280));
  const vh = Math.max(300, Math.round(Number(viewport?.height) || 800));
  const offsetTop = Math.max(0, Math.round(Number(viewport?.offsetTop) || 0));
  const isMobile = vw < 640;
  const edgePad = isMobile ? 8 : 12;
  const topPad = offsetTop + (isMobile ? 10 : 12);
  const bottomPad = 12;

  const width = Math.min(Math.max(248, Math.round(panelWidth || QS_WIDTH)), 268, Math.max(220, vw - edgePad * 2));
  const maxHeight = Math.min(QS_MAX_HEIGHT, Math.max(180, vh - (topPad - offsetTop) - bottomPad));
  const estHeight = Math.min(maxHeight, Math.max(140, Math.round(panelHeight || QS_MAX_HEIGHT)));

  const clampX = x => Math.round(Math.max(edgePad, Math.min(vw - width - edgePad, x)));
  const clampY = y => Math.round(Math.max(topPad, Math.min(offsetTop + vh - estHeight - bottomPad, y)));

  if (source === 'edge') {
    const side = handleSide === 'right' ? 'right' : 'left';
    const left = side === 'right' ? vw - width - 6 : 6;
    const anchorCenterY = anchorRect && Number.isFinite(anchorRect.top)
      ? anchorRect.top + (Number(anchorRect.height) || 44) / 2
      : offsetTop + vh * 0.38;
    const top = clampY(anchorCenterY - estHeight / 2);
    return {
      left: Math.round(Math.max(4, Math.min(vw - width - 4, left))),
      top,
      width,
      maxHeight,
      anchorClass: side === 'right' ? 'from-right' : 'from-left',
    };
  }

  if (source === 'ball') {
    const hasRect = anchorRect && Number.isFinite(anchorRect.left) && Number.isFinite(anchorRect.top);
    const bLeft = hasRect ? Number(anchorRect.left) : (handleSide === 'right' ? vw - 52 : 8);
    const bTop = hasRect ? Number(anchorRect.top) : offsetTop + vh * 0.38;
    const bW = hasRect ? (Number(anchorRect.width) || 44) : 44;
    const bH = hasRect ? (Number(anchorRect.height) || 44) : 44;
    const centerX = bLeft + bW / 2;
    const placeRight = centerX <= vw / 2;
    const rawLeft = placeRight ? (bLeft + bW + 8) : (bLeft - width - 8);
    const left = clampX(rawLeft);
    const top = clampY(bTop + bH / 2 - estHeight / 2);
    return {
      left,
      top,
      width,
      maxHeight,
      anchorClass: placeRight ? 'from-left' : 'from-right',
    };
  }

  // source === 'menu' (extensions menu)
  const left = isMobile
    ? clampX((vw - width) / 2)
    : clampX(vw - width - 16);
  const top = clampY(offsetTop + (isMobile ? 54 : 52));
  return {
    left,
    top,
    width,
    maxHeight,
    anchorClass: 'from-top',
  };
}

function getSchemeRecency(snap) {
  return Math.max(Number(snap?.lastUsedAt) || 0, Number(snap?.updatedAt) || 0, Number(snap?.createdAt) || 0);
}

function normalizeSimple(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, '');
}

function buildSchemeBadgeAndSubtitle(snap, { isActive = false, tag = '' } = {}) {
  const nameStr = String(snap?.name || '').trim();
  const groupStr = String(snap?.group || '').trim();
  const charStr = String(snap?.charName || '').trim();
  const validGroup = groupStr && groupStr !== '未分组' && groupStr !== '无' ? groupStr : '';
  const badge = validGroup || charStr || (tag && tag !== '当前角色绑定' && tag !== '收藏' ? tag : '');

  const noteStr = String(snap?.note || '').trim();
  const sc = snap?.scope && typeof snap.scope === 'object' ? snap.scope : {};

  let wbCount = 0;
  if (sc.worldbooks !== false && snap?.worldbooks?.entries && typeof snap.worldbooks.entries === 'object') {
    wbCount = Object.keys(snap.worldbooks.entries).length;
  }

  let rgOnCount = 0;
  if (sc.regex !== false && snap?.regex && typeof snap.regex === 'object') {
    for (const k of ['global', 'character', 'preset']) {
      const map = snap.regex[k];
      if (map && typeof map === 'object') {
        rgOnCount += Object.values(map).filter(Boolean).length;
      }
    }
  }

  const presetName = String(snap?.preset?.name || '').trim();
  const presetAlreadyInName = presetName && normalizeSimple(nameStr).includes(normalizeSimple(presetName));

  const parts = [];
  if (isActive || tag === '当前角色绑定') parts.push('当前绑定');
  if (noteStr) {
    parts.push(noteStr);
  } else {
    if (charStr && charStr !== badge) parts.push(charStr);
    if (wbCount > 0) parts.push(`${wbCount} 本书`);
    if (rgOnCount > 0) parts.push(`${rgOnCount} 正则`);
    if (!wbCount && !rgOnCount && presetName && !presetAlreadyInName) {
      parts.push(presetName);
    }
    if (!parts.length && tag === '收藏') parts.push('收藏');
  }

  return {
    badge,
    subtitle: parts.join(' · '),
  };
}

export function buildQuickSwitcherItems({
  store = {},
  charId = '',
  charName = '',
  activeBook = '',
  activePreset = '',
  greetingLoreIndex = null,
  greetingLoreSwipeId = 0,
  maxSchemes = 16,
} = {}) {
  const snapshots = Array.isArray(store?.snapshots) ? store.snapshots : [];
  const snapById = new Map(snapshots.map(s => [s.id, s]));
  const boundCharSnapId = charId ? String(store?.bindings?.characters?.[charId] || '') : '';
  const curCharTimelines = (charId && Array.isArray(store?.timelines?.[charId])) ? store.timelines[charId] : [];

  const schemeItems = [];
  const seenKeys = new Set();

  const pushScheme = (snap, section, { isActive = false, tag = '' } = {}) => {
    if (!snap || !snap.id) return;
    const key = `snap:${snap.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const { badge, subtitle } = buildSchemeBadgeAndSubtitle(snap, { isActive, tag });
    schemeItems.push({
      kind: 'snapshot',
      id: snap.id,
      name: String(snap.name || '未命名方案'),
      badge,
      subtitle,
      section,
      starred: !!snap.starred,
      isActive,
    });
  };

  // 1a. Current character parallel timelines
  curCharTimelines.forEach(tl => {
    const base = snapById.get(tl.baseSchemeId);
    if (!base) return;
    const key = `tl:${tl.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    schemeItems.push({
      kind: 'timeline',
      id: tl.id,
      baseSchemeId: base.id,
      name: String(tl.name || '未命名时间线'),
      badge: charName || base.group || '时间线',
      subtitle: `时间线 · ${base.name}`,
      section: 'char',
      starred: false,
      isActive: false,
    });
  });

  // 1b. Current character default bound scheme + schemes matching charId / group
  if (boundCharSnapId && snapById.has(boundCharSnapId)) {
    pushScheme(snapById.get(boundCharSnapId), 'char', { isActive: true, tag: '当前角色绑定' });
  }
  if (charId || charName) {
    snapshots
      .filter(s => (charId && s.charId === charId) || (charName && s.group && s.group === charName))
      .sort((a, b) => getSchemeRecency(b) - getSchemeRecency(a))
      .forEach(s => pushScheme(s, 'char', { tag: s.group || '当前角色' }));
  }

  // 2. Starred favorites
  snapshots
    .filter(s => !!s.starred)
    .sort((a, b) => getSchemeRecency(b) - getSchemeRecency(a))
    .forEach(s => pushScheme(s, 'starred', { tag: '收藏' }));

  // 3. Recently used schemes
  snapshots
    .slice()
    .sort((a, b) => getSchemeRecency(b) - getSchemeRecency(a))
    .forEach(s => pushScheme(s, 'recent'));

  // Entry schemes (author greeting lore + WB local schemes + Preset local schemes)
  const entryItems = [];
  if (greetingLoreIndex?.hasAnyScheme && Array.isArray(greetingLoreIndex.items)) {
    greetingLoreIndex.items
      .filter(it => it?.hasLoreScheme)
      .forEach(it => {
        const isCur = Number(it.swipeIndex) === Number(greetingLoreSwipeId);
        entryItems.push({
          kind: 'greeting-lore',
          id: `gl:${it.swipeIndex}`,
          swipeIndex: Number(it.swipeIndex) || 0,
          name: String(it.label || `开场白 ${Number(it.swipeIndex) + 1}`),
          subtitle: it.desc ? `作者配置 · ${it.desc}` : `作者开场配置 · +${it.loreUids?.length || 0}`,
          section: 'greeting',
          isActive: isCur,
        });
      });
  }
  const wbSchemes = activeBook && Array.isArray(store?.worldbookSchemes?.[activeBook])
    ? store.worldbookSchemes[activeBook]
    : [];
  wbSchemes.forEach(sc => {
    entryItems.push({
      kind: 'wb-scheme',
      id: sc.id,
      bookName: activeBook,
      name: String(sc.name || '未命名方案'),
      subtitle: `世界书 · ${activeBook}`,
      section: 'worldbook',
      isActive: false,
    });
  });
  const prSchemes = activePreset && Array.isArray(store?.presetSchemes?.[activePreset])
    ? store.presetSchemes[activePreset]
    : [];
  prSchemes.forEach(sc => {
    entryItems.push({
      kind: 'pr-scheme',
      id: sc.id,
      presetName: activePreset,
      name: String(sc.name || '未命名方案'),
      subtitle: `预设 · ${activePreset}`,
      section: 'preset',
      isActive: false,
    });
  });

  return {
    schemeItems: schemeItems.slice(0, maxSchemes),
    entryItems,
    hasEntryTab: entryItems.length > 0,
  };
}
