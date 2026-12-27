// Pure helpers for「迷你速切小面板（Quick Switcher）」.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

import { buildHomeSnapshotManifestItems, formatApiSourceLabel, formatBackgroundDisplayName, formatSnapshotPersonaSummary, resolveWorldbookScopes } from './core.js';
import { BALL_DEFAULT_SIZE, LAUNCHER_MARGIN } from './floating-panel.js';

export const DEFAULT_OPEN_MODES = Object.freeze(['remember', 'full', 'mini']);
export const OPEN_MODE_LABELS = Object.freeze({
  remember: '记住上次',
  full: '完整面板',
  mini: '速切面板',
});
export const QS_WIDTH = 300;
export const QS_MAX_HEIGHT = 420;
export const QS_MIN_HEIGHT = 232;

export async function commitQuickSwitcherSelection(apply, onSuccess) {
  const result = await apply?.();
  if (result !== true && (result?.ok !== true || result.cancelled)) return false;
  onSuccess();
  return true;
}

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

export function normalizeQuickSwitcherSize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return { width: Math.round(width), height: Math.round(height) };
}

export function clampQuickSwitcherSize(size, viewport) {
  const maxWidth = Math.max(1, (Number(viewport?.width) || 1280) - 16);
  const maxHeight = Math.max(1, (Number(viewport?.height) || 800) - 24);
  return {
    width: Math.min(maxWidth, Math.max(240, size.width)),
    height: Math.min(maxHeight, Math.max(200, size.height)),
  };
}

function resolveQsBox(viewport, panelWidth, panelHeight) {
  const vw = Math.max(1, Number(viewport?.width) || 1280);
  const vh = Math.max(1, Number(viewport?.height) || 800);
  const offsetLeft = Number(viewport?.offsetLeft) || 0;
  const offsetTop = Number(viewport?.offsetTop) || 0;
  const isMobile = vw < 640;
  const edgePad = isMobile ? 10 : 12;
  const topPad = offsetTop + (isMobile ? 10 : 12);
  const bottomPad = isMobile ? 10 : 12;
  const availH = Math.max(1, vh - (topPad - offsetTop) - bottomPad);

  const preferredWidth = isMobile ? Math.max(1, Math.min(352, vw - 20)) : Math.min(312, Math.max(288, panelWidth || QS_WIDTH));
  const width = Math.min(preferredWidth, Math.max(1, vw - edgePad * 2));
  const maxHeight = Math.min(isMobile ? 480 : QS_MAX_HEIGHT, isMobile ? Math.max(1, Math.round(vh * 0.62)) : availH, availH);
  const estHeight = Math.min(maxHeight, Math.max(isMobile ? 340 : QS_MIN_HEIGHT, panelHeight || QS_MIN_HEIGHT));
  const clampX = x => Math.max(offsetLeft + edgePad, Math.min(offsetLeft + vw - width - edgePad, x));
  const clampY = y => Math.max(topPad, Math.min(offsetTop + vh - estHeight - bottomPad, y));

  return { vw, vh, offsetLeft, offsetTop, isMobile, width, maxHeight, estHeight, clampX, clampY };
}

export function clampQuickSwitcherPos(pos, {
  viewport,
  panelWidth = QS_WIDTH,
  panelHeight = QS_MAX_HEIGHT,
  customSize = null,
} = {}) {
  if (customSize) {
    const size = clampQuickSwitcherSize(customSize, viewport);
    const ox = Number(viewport?.offsetLeft) || 0;
    const oy = Number(viewport?.offsetTop) || 0;
    const vw = Number(viewport?.width) || 1280;
    const vh = Number(viewport?.height) || 800;
    return {
      left: Math.max(ox + 8, Math.min(ox + vw - size.width - 8, Number(pos?.x) || 0)),
      top: Math.max(oy + 12, Math.min(oy + vh - size.height - 12, Number(pos?.y) || 0)),
      width: size.width,
      maxHeight: size.height,
    };
  }
  const { width, maxHeight, clampX, clampY } = resolveQsBox(viewport, panelWidth, panelHeight);
  const x = Number(pos?.x);
  const y = Number(pos?.y);
  return { left: clampX(Number.isFinite(x) ? x : 0), top: clampY(Number.isFinite(y) ? y : 0), width, maxHeight };
}

export function computeQuickSwitcherPosition({
  source = 'edge',
  anchorRect = null,
  handleSide = 'left',
  captured = false,
  viewport,
  panelWidth = QS_WIDTH,
  panelHeight = QS_MAX_HEIGHT,
} = {}) {
  const {
    vw, vh, offsetLeft, offsetTop, isMobile, width, maxHeight, estHeight, clampX, clampY,
  } = resolveQsBox(viewport, panelWidth, panelHeight);

  const centeredWidth = Math.max(1, Math.min(vw - 24, 340));
  const centered = () => ({
    left: Math.round(offsetLeft + (vw - centeredWidth) / 2),
    top: clampY(offsetTop + (vh - estHeight) / 2),
    width: centeredWidth,
    maxHeight,
    anchorClass: 'from-top',
    centered: true,
  });
  if (captured) return centered();
  if (isMobile) return { left: Math.round(offsetLeft + (vw - width) / 2),
    top: clampY(Math.min(Number.isFinite(anchorRect?.top) ? anchorRect.top : offsetTop + 54, offsetTop + vh * 0.3)),
    width, maxHeight, anchorClass: 'from-top', centered: false };

  if (source === 'ball' || source === 'edge') {
    const size = source === 'ball' ? BALL_DEFAULT_SIZE : 16;
    const anchorLeft = anchorRect?.left ?? offsetLeft + (handleSide === 'right' ? vw - size - LAUNCHER_MARGIN : LAUNCHER_MARGIN);
    const anchorTop = anchorRect?.top ?? offsetTop + vh * 0.38;
    const anchorWidth = anchorRect?.width ?? size;
    const anchorHeight = anchorRect?.height ?? BALL_DEFAULT_SIZE;
    const leftOfAnchor = anchorLeft - width - LAUNCHER_MARGIN;
    const rightOfAnchor = anchorLeft + anchorWidth + LAUNCHER_MARGIN;
    const fitsLeft = clampX(leftOfAnchor) === leftOfAnchor;
    const fitsRight = clampX(rightOfAnchor) === rightOfAnchor;
    if (!fitsLeft && !fitsRight) return centered();
    const placeRight = fitsRight && (!fitsLeft || anchorLeft + anchorWidth / 2 <= offsetLeft + vw / 2);
    return {
      left: placeRight ? rightOfAnchor : leftOfAnchor,
      top: clampY(anchorTop + (anchorHeight - estHeight) / 2),
      width,
      maxHeight,
      anchorClass: placeRight ? 'from-left' : 'from-right',
      centered: false,
    };
  }

  return {
    left: clampX(isMobile ? Math.round(offsetLeft + (vw - width) / 2) : offsetLeft + vw - width - 16),
    top: clampY(offsetTop + (isMobile ? 54 : 52)),
    width,
    maxHeight,
    anchorClass: 'from-top',
    centered: false,
  };
}

function getSchemeRecency(snap) {
  return Math.max(Number(snap?.lastUsedAt) || 0, Number(snap?.updatedAt) || 0, Number(snap?.createdAt) || 0);
}

function normalizeSimple(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, '');
}

function buildSchemeBadgeAndSubtitle(snap, { isActive = false, tag = '' } = {}) {
  const groupStr = String(snap?.group || '').trim();
  const charStr = String(snap?.charName || '').trim();
  const validGroup = groupStr && groupStr !== '未分组' && groupStr !== '无' ? groupStr : '';
  const badge = validGroup || charStr || (tag && tag !== '当前角色绑定' && tag !== '收藏' ? tag : '');

  const noteStr = String(snap?.note || '').trim();
  const { items: manifestItems } = buildHomeSnapshotManifestItems(snap);
  const manifestTexts = manifestItems.map(it => {
    if (it.value) {
      const shortVal = it.value.length > 14 ? `${it.value.slice(0, 14)}…` : it.value;
      return `${it.label} · ${shortVal}`;
    }
    return it.warn ? `${it.label} (${it.warn})` : it.label;
  });

  const parts = [];
  if (isActive || tag === '当前角色绑定') parts.push('当前绑定');
  if (manifestTexts.length) {
    parts.push(...manifestTexts);
  } else if (noteStr) {
    parts.push(noteStr);
  } else if (tag === '收藏') {
    parts.push('收藏');
  }

  return {
    badge,
    subtitle: parts.join(' · '),
    manifestItems,
  };
}

function formatWorldbookPreview(worldbooks) {
  if (!worldbooks || typeof worldbooks !== 'object') return '';
  const list = value => Array.isArray(value) ? value : [];
  const names = new Set([
    ...list(worldbooks.global),
    ...list(worldbooks.globalBooks),
    worldbooks.char?.primary,
    worldbooks.charPrimary,
    ...list(worldbooks.char?.additional),
    ...list(worldbooks.charAdditional),
    worldbooks.chat,
    worldbooks.persona?.book,
    ...Object.keys(worldbooks.entries || {}),
  ].filter(Boolean));
  return names.size ? `世界书 ${names.size} 本` : '';
}

function formatRegexPreview(regex) {
  if (!regex || typeof regex !== 'object') return '';
  const scopes = ['global', 'character', 'preset'];
  const maps = scopes.map(key => regex[key]).filter(map => map && typeof map === 'object' && !Array.isArray(map));
  if (maps.length) {
    const states = maps.flatMap(map => Object.values(map));
    if (!states.length) return '';
    const enabled = states.filter(Boolean).length;
    return enabled === states.length ? `正则 ${enabled} 条` : `正则 ${enabled}/${states.length} 条`;
  }
  const count = Array.isArray(regex.enabledIds)
    ? regex.enabledIds.length
    : (Array.isArray(regex.scripts) ? regex.scripts.length : Object.keys(regex.states || {}).length);
  return count ? `正则 ${count} 条` : '';
}

function buildSchemePreviewLines(snap) {
  const scope = snap.scope && typeof snap.scope === 'object' ? snap.scope : null;
  const inScope = key => !scope || scope[key] === true;
  const lines = [];
  const text = value => String(value ?? '').trim();
  const named = value => typeof value === 'string' ? text(value) : text(value?.name);
  function add(label, value) {
    if (value) lines.push(`${label}：${value}`);
  }

  if (inScope('persona')) add('人设', formatSnapshotPersonaSummary(snap.persona) || text(snap.persona?.avatarId));
  if (inScope('preset')) add('预设', text(snap.preset?.name));
  if (inScope('reasoning') && snap.reasoning) add('推理', named(snap.reasoning) || '已配置');
  if (inScope('api') && snap.api) {
    const model = text(snap.api.model).replace(/^(?:models|openai|anthropic|google|openrouter|custom)\//i, '').replace(/^[^/]+\//, '');
    const label = text(snap.api.profileName) || model || formatApiSourceLabel(snap.api.source);
    if (label !== '未指定') add('API', label);
  }

  const counts = [
    !scope || resolveWorldbookScopes(scope).any ? formatWorldbookPreview(snap.worldbooks) : '',
    inScope('regex') ? formatRegexPreview(snap.regex) : '',
  ].filter(Boolean);
  if (counts.length) lines.push(counts.join(' · '));
  if (inScope('theme')) add('主题', named(snap.theme) || text(snap.themeName));
  if (inScope('background') && snap.background) add('背景', formatBackgroundDisplayName(snap.background));

  const extras = [];
  if (inScope('helperScripts') && snap.helperScripts) extras.push('助手脚本');
  if (inScope('avatars')) {
    const slots = [snap.avatars?.char && '角色', snap.avatars?.user && '用户'].filter(Boolean);
    if (slots.length) extras.push(`专属头像(${slots.join('/')})`);
  }
  if (inScope('charVersion') && snap.charVersion) extras.push('角色设定');
  if (inScope('greeting') && Number.isInteger(snap.greeting) && snap.greeting >= 0) extras.push('开场白');
  add('附带', extras.join(' · '));
  add('备注', text(snap.note));
  return lines.length ? lines : ['完整配置方案'];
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

  const pushScheme = (snap, section, { isActive = false, tag = '' } = {}) => {
    if (!snap || !snap.id) return;
    const key = `snap:${snap.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const { badge, subtitle, manifestItems } = buildSchemeBadgeAndSubtitle(snap, { isActive, tag });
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
      manifestItems,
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
