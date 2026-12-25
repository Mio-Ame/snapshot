// Pure helpers for「迷你速切小面板（Quick Switcher）」.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

export const DEFAULT_OPEN_MODES = Object.freeze(['remember', 'full', 'mini']);
export const OPEN_MODE_LABELS = Object.freeze({
  remember: '记住上次',
  full: '完整面板',
  mini: '速切面板',
});
export const QS_WIDTH = 300;
export const QS_MAX_HEIGHT = 420;
export const QS_MIN_HEIGHT = 232;

export function normalizeDefaultOpenMode(raw) {
  if (raw === 'full' || raw === 'mini' || raw === 'remember') return raw;
  return 'remember';
}

export function normalizeLastPanelMode(raw) {
  return raw === 'mini' ? 'mini' : (raw === 'full' ? 'full' : '');
}

export function resolveLauncherTargetMode({
  source = 'edge',
  defaultOpenMode = 'remember',
  lastPanelMode = '',
  doubleTap = false,
} = {}) {
  if (doubleTap || source === 'menu') return 'full';
  const pref = normalizeDefaultOpenMode(defaultOpenMode);
  if (pref === 'full') return 'full';
  if (pref === 'mini') return 'mini';
  return normalizeLastPanelMode(lastPanelMode) || 'full';
}

export function buildEntryGuideBarHtml(settings, { compact = false } = {}) {
  if (settings?.entryPrefGuided === true) return '';
  const cur = normalizeDefaultOpenMode(settings?.defaultOpenMode);
  const pills = DEFAULT_OPEN_MODES.map(mode => {
    const active = cur === mode;
    return `<button type="button" class="snap-entry-guide-pill ${active ? 'active' : ''}" data-entry-guide-mode="${mode}" aria-pressed="${active}">${OPEN_MODE_LABELS[mode]}</button>`;
  }).join('');
  return `
    <div class="snap-entry-guide ${compact ? 'is-compact' : ''}" data-entry-guide="1" role="region" aria-label="入口默认打开引导">
      <div class="snap-entry-guide-top">
        <span class="snap-entry-guide-label">入口默认打开</span>
        <button type="button" class="snap-entry-guide-close" data-entry-guide-dismiss="1" title="不再提示" aria-label="关闭引导">×</button>
      </div>
      <div class="snap-entry-guide-pills">${pills}</div>
    </div>
  `;
}

export function normalizeQuickSwitcherPos(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const x = Number(raw.x);
  const y = Number(raw.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x), y: Math.round(y) };
}

function resolveQsBox(viewport, panelWidth, panelHeight) {
  const vw = Math.max(280, Math.round(Number(viewport?.width) || 1280));
  const vh = Math.max(300, Math.round(Number(viewport?.height) || 800));
  const offsetTop = Math.max(0, Math.round(Number(viewport?.offsetTop) || 0));
  const isMobile = vw < 640;
  const edgePad = isMobile ? 12 : 12;
  const topPad = offsetTop + (isMobile ? 10 : 12);
  const bottomPad = 12;
  const availH = Math.max(QS_MIN_HEIGHT, vh - (topPad - offsetTop) - bottomPad);

  const width = isMobile
    ? Math.min(360, Math.max(280, vw - 24))
    : Math.min(312, Math.max(288, Math.round(panelWidth || QS_WIDTH)), Math.max(288, vw - edgePad * 2));
  const maxHeight = isMobile
    ? Math.min(QS_MAX_HEIGHT, Math.round(vh * 0.56), availH)
    : Math.min(QS_MAX_HEIGHT, availH);
  const estHeight = Math.min(maxHeight, Math.max(QS_MIN_HEIGHT, Math.round(panelHeight || QS_MIN_HEIGHT)));

  return { vw, vh, offsetTop, isMobile, edgePad, topPad, bottomPad, width, maxHeight, estHeight };
}

export function clampQuickSwitcherPos(pos, {
  viewport = { width: 1280, height: 800, offsetTop: 0 },
  panelWidth = QS_WIDTH,
  panelHeight = QS_MAX_HEIGHT,
} = {}) {
  const { vw, vh, offsetTop, edgePad, topPad, bottomPad, width, maxHeight, estHeight } = resolveQsBox(
    viewport,
    panelWidth,
    panelHeight,
  );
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
  const { vw, vh, offsetTop, isMobile, edgePad, topPad, bottomPad, width, maxHeight, estHeight } = resolveQsBox(
    viewport,
    panelWidth,
    panelHeight,
  );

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

    if (isMobile) {
      const gap = 10;
      const left = Math.round((vw - width) / 2);
      const belowTop = bTop + bH + gap;
      const spaceBelow = offsetTop + vh - belowTop;
      const spaceAbove = bTop - gap - topPad;
      const placeAbove = spaceBelow < estHeight + bottomPad && spaceAbove > spaceBelow;
      const rawTop = placeAbove ? (bTop - estHeight - gap) : belowTop;
      return {
        left,
        top: clampY(rawTop),
        width,
        maxHeight,
        anchorClass: 'from-top',
      };
    }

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
  schemeFilter = '__all__',
  maxSchemes = 30,
} = {}) {
  const snapshots = Array.isArray(store?.snapshots) ? store.snapshots : [];
  const snapById = new Map(snapshots.map(s => [s.id, s]));
  const boundCharSnapId = charId ? String(store?.bindings?.characters?.[charId] || '') : '';
  const curCharTimelines = (charId && Array.isArray(store?.timelines?.[charId])) ? store.timelines[charId] : [];

  const allSchemeItems = [];
  const charKeys = new Set();
  const presetKeys = new Set();
  const groupCounts = new Map();
  const seenKeys = new Set();

  const matchesChar = snap => {
    if (!snap) return false;
    if (boundCharSnapId && snap.id === boundCharSnapId) return true;
    if (charId && snap.charId === charId) return true;
    if (charName && snap.group && snap.group === charName) return true;
    if (charName && snap.charName && snap.charName === charName) return true;
    return false;
  };

  const matchesPreset = snap => {
    if (!activePreset || !snap?.preset?.name) return false;
    return normalizeSimple(snap.preset.name) === normalizeSimple(activePreset);
  };

  const getValidGroup = snap => {
    const g = String(snap?.group || '').trim();
    return g && g !== '未分组' && g !== '无' ? g : '';
  };

  const buildSchemePreviewLines = snap => {
    if (!snap || typeof snap !== 'object') return [];
    const lines = [];
    if (snap.preset?.name) lines.push(`预设：${snap.preset.name}`);
    const wbCount = [
      ...(Array.isArray(snap.worldbooks?.globalBooks) ? snap.worldbooks.globalBooks : []),
      ...(snap.worldbooks?.charPrimary ? [snap.worldbooks.charPrimary] : []),
      ...(Array.isArray(snap.worldbooks?.charAdditional) ? snap.worldbooks.charAdditional : []),
      ...Object.keys(snap.worldbooks?.entries && typeof snap.worldbooks.entries === 'object' ? snap.worldbooks.entries : {}),
    ].filter(Boolean);
    const uniqueWb = new Set(wbCount).size;
    const rgCount = Array.isArray(snap.regex?.enabledIds)
      ? snap.regex.enabledIds.length
      : (Array.isArray(snap.regex?.scripts) ? snap.regex.scripts.length : Object.keys(snap.regex?.states || {}).length);
    const parts = [];
    if (uniqueWb > 0) parts.push(`世界书 ${uniqueWb} 本`);
    if (rgCount > 0) parts.push(`正则 ${rgCount} 条`);
    if (parts.length) lines.push(parts.join(' · '));
    if (snap.theme?.name || snap.themeName) lines.push(`主题：${snap.theme?.name || snap.themeName}`);
    if (snap.note) lines.push(`备注：${String(snap.note).trim()}`);
    if (!lines.length) lines.push('完整配置方案');
    return lines;
  };

  const pushScheme = (snap, section, { isActive = false, tag = '' } = {}) => {
    if (!snap || !snap.id) return;
    const key = `snap:${snap.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const { badge, subtitle } = buildSchemeBadgeAndSubtitle(snap, { isActive, tag });
    const grp = getValidGroup(snap);
    const isCharMatch = matchesChar(snap);
    const isPresetMatch = matchesPreset(snap);
    if (isCharMatch) charKeys.add(key);
    if (isPresetMatch) presetKeys.add(key);
    if (grp) groupCounts.set(grp, (groupCounts.get(grp) || 0) + 1);
    allSchemeItems.push({
      kind: 'snapshot',
      id: snap.id,
      name: String(snap.name || '未命名方案'),
      badge,
      subtitle,
      group: grp,
      isCharMatch,
      isPresetMatch,
      section,
      starred: !!snap.starred,
      isActive,
      isBound: isActive,
      previewLines: buildSchemePreviewLines(snap),
    });
  };

  // 1a. Current character parallel timelines
  curCharTimelines.forEach(tl => {
    const base = snapById.get(tl.baseSchemeId);
    if (!base) return;
    const key = `tl:${tl.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    charKeys.add(key);
    const grp = getValidGroup(base);
    if (grp) groupCounts.set(grp, (groupCounts.get(grp) || 0) + 1);
    const ovPr = Object.keys(tl.overrides?.presetEntries || {}).length;
    const ovWb = Object.keys(tl.overrides?.worldbookEntries || {}).length;
    allSchemeItems.push({
      kind: 'timeline',
      id: tl.id,
      baseSchemeId: base.id,
      name: String(tl.name || '未命名时间线'),
      badge: charName || base.group || '时间线',
      subtitle: `时间线 · ${base.name}`,
      group: grp,
      isCharMatch: true,
      isPresetMatch: matchesPreset(base),
      section: 'char',
      starred: false,
      isActive: false,
      isBound: false,
      previewLines: [
        `基于方案：${base.name}`,
        ...(ovPr || ovWb ? [`覆盖：预设 ${ovPr} 项 · 世界书 ${ovWb} 本`] : ['继承基础方案配置']),
      ],
    });
  });

  // 1b. Current character default bound scheme + schemes matching charId / group
  if (boundCharSnapId && snapById.has(boundCharSnapId)) {
    pushScheme(snapById.get(boundCharSnapId), 'char', { isActive: true, tag: '当前角色绑定' });
  }
  if (charId || charName) {
    snapshots
      .filter(s => matchesChar(s))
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

  // Build horizontal filter chips: 当前角色 (if any) -> 当前预设 (if any) -> 全部 -> 分组
  const schemeFilters = [];
  if ((charId || charName) && charKeys.size > 0) {
    schemeFilters.push({ id: '__char__', label: '当前角色', count: charKeys.size });
  }
  if (activePreset && presetKeys.size > 0) {
    schemeFilters.push({ id: '__preset__', label: '当前预设', count: presetKeys.size });
  }
  schemeFilters.push({ id: '__all__', label: '全部', count: allSchemeItems.length });
  Array.from(groupCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hans-CN'))
    .forEach(([grp, count]) => {
      schemeFilters.push({ id: `group:${grp}`, label: grp, count });
    });

  const validFilterIds = new Set(schemeFilters.map(f => f.id));
  let activeSchemeFilter = schemeFilter;
  if (activeSchemeFilter === 'auto') {
    activeSchemeFilter = validFilterIds.has('__char__') ? '__char__' : '__all__';
  } else if (!validFilterIds.has(activeSchemeFilter)) {
    activeSchemeFilter = '__all__';
  }

  const filteredSchemes = allSchemeItems.filter(it => {
    if (activeSchemeFilter === '__char__') return !!it.isCharMatch;
    if (activeSchemeFilter === '__preset__') return !!it.isPresetMatch;
    if (activeSchemeFilter.startsWith('group:')) {
      return it.group === activeSchemeFilter.slice('group:'.length);
    }
    return true;
  });

  // Entry schemes grouped in high-frequency order: preset -> worldbook -> wb-combo -> greeting
  const prSchemes = activePreset && Array.isArray(store?.presetSchemes?.[activePreset])
    ? store.presetSchemes[activePreset]
    : [];
  const prItems = prSchemes.map(sc => {
    const map = sc?.prompts && typeof sc.prompts === 'object' ? sc.prompts : (sc?.entries && typeof sc.entries === 'object' ? sc.entries : {});
    const keys = Object.keys(map);
    const onCount = keys.filter(k => map[k] === true || map[k]?.enabled === true).length;
    const previewLines = [
      `预设：${activePreset}`,
      keys.length ? `记录 ${keys.length} 条开关（开启 ${onCount} 条）` : '开关配置方案',
      ...(keys.slice(0, 4).length ? [`条目：${keys.slice(0, 4).map(k => String(map[k]?.name || k)).join('、')}${keys.length > 4 ? '…' : ''}`] : []),
    ];
    return {
      kind: 'pr-scheme',
      id: sc.id,
      presetName: activePreset,
      name: String(sc.name || '未命名方案'),
      subtitle: `预设 · ${activePreset}`,
      section: 'preset',
      isActive: false,
      previewLines,
    };
  });

  const wbSchemes = activeBook && Array.isArray(store?.worldbookSchemes?.[activeBook])
    ? store.worldbookSchemes[activeBook]
    : [];
  const wbItems = wbSchemes.map(sc => {
    const map = sc?.entries && typeof sc.entries === 'object' ? sc.entries : {};
    const keys = Object.keys(map);
    const onCount = keys.filter(k => map[k] === false || map[k]?.disable === false || map[k]?.enabled === true).length;
    const previewLines = [
      `世界书：${activeBook}`,
      keys.length ? `记录 ${keys.length} 条开关（开启 ${onCount} 条）` : '局部条目方案',
    ];
    return {
      kind: 'wb-scheme',
      id: sc.id,
      bookName: activeBook,
      name: String(sc.name || '未命名方案'),
      subtitle: `世界书 · ${activeBook}`,
      section: 'worldbook',
      isActive: false,
      previewLines,
    };
  });

  const wbCombos = Array.isArray(store?.worldbookCombos) ? store.worldbookCombos : [];
  const wbComboItems = wbCombos.map(cb => {
    const bookList = Array.from(new Set([
      ...(Array.isArray(cb?.globalBooks) ? cb.globalBooks : []),
      ...(cb?.charPrimary ? [cb.charPrimary] : []),
      ...(Array.isArray(cb?.charAdditional) ? cb.charAdditional : []),
      ...Object.keys(cb?.books && typeof cb.books === 'object' ? cb.books : {}),
    ].filter(Boolean)));
    const previewLines = [
      `包含 ${bookList.length} 本世界书`,
      ...(bookList.length ? [`书目：${bookList.slice(0, 4).join('、')}${bookList.length > 4 ? '…' : ''}`] : []),
    ];
    return {
      kind: 'wb-combo',
      id: cb.id,
      name: String(cb.name || '未命名组合'),
      subtitle: `${bookList.length} 本世界书组合`,
      section: 'wb-combo',
      isActive: false,
      previewLines,
    };
  });

  const greetingItems = [];
  if (greetingLoreIndex?.hasAnyScheme && Array.isArray(greetingLoreIndex.items)) {
    greetingLoreIndex.items
      .filter(it => it?.hasLoreScheme)
      .forEach(it => {
        const isCur = Number(it.swipeIndex) === Number(greetingLoreSwipeId);
        const uidCount = it.loreUids?.length || 0;
        const previewLines = [
          `对应开场白 #${Number(it.swipeIndex) + 1}`,
          activeBook ? `主世界书：${activeBook}` : '未检测到主世界书',
          uidCount ? `联动条目：+${uidCount} 条` : '无额外世界书条目',
          ...(it.desc ? [`说明：${String(it.desc).trim()}`] : []),
        ];
        greetingItems.push({
          kind: 'greeting-lore',
          id: `gl:${it.swipeIndex}`,
          swipeIndex: Number(it.swipeIndex) || 0,
          name: String(it.label || `开场白 ${Number(it.swipeIndex) + 1}`),
          subtitle: it.desc ? `作者配置 · ${it.desc}` : `作者开场配置 · +${uidCount}`,
          section: 'greeting',
          isActive: isCur,
          previewLines,
        });
      });
  }

  const entryGroups = [
    ...(prItems.length ? [{ id: 'preset', label: '当前预设条目方案', items: prItems }] : []),
    ...(wbItems.length ? [{ id: 'worldbook', label: '当前世界书条目方案', items: wbItems }] : []),
    ...(wbComboItems.length ? [{ id: 'wb-combo', label: '多书组合方案', items: wbComboItems }] : []),
    ...(greetingItems.length ? [{ id: 'greeting', label: '作者开场白配置', items: greetingItems }] : []),
  ];
  const shortLabelMap = {
    preset: '预设',
    worldbook: '世界书',
    'wb-combo': '多书',
    greeting: '开场',
  };
  const entryFilters = entryGroups.length > 1
    ? [
        { id: '__all__', label: '全部' },
        ...entryGroups.map(g => ({ id: g.id, label: `${shortLabelMap[g.id] || g.label} ${g.items.length}` })),
      ]
    : [];
  const entryItems = [...prItems, ...wbItems, ...wbComboItems, ...greetingItems];

  return {
    schemeItems: activeSchemeFilter === '__all__' ? filteredSchemes.slice(0, maxSchemes) : filteredSchemes,
    schemeFilters,
    activeSchemeFilter,
    entryItems,
    entryGroups,
    entryFilters,
    hasEntryTab: entryItems.length > 0,
  };
}
