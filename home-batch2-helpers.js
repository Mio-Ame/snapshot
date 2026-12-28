// Modular Batch 2 helpers: snapshot default sort migration protection (#46),
// reasoning format picker fallback, lightweight live-diff highlighting (Upgrade 6),
// and unified history copy helpers (#6).

export const VALID_SNAPSHOT_SORTS = Object.freeze(['lastUsed', 'updatedAt', 'createdAt', 'name', 'tokens']);

// #46: New users & unset stores default to 'createdAt'; legacy users with existing
// snapshots and no explicit sort setting retain 'updatedAt' without silent override.
export function resolveSnapshotSortDefault(raw) {
  const st = raw && typeof raw === 'object' && raw.settings && typeof raw.settings === 'object'
    ? raw.settings
    : {};
  if (VALID_SNAPSHOT_SORTS.includes(st.snapSortBy)) return st.snapSortBy;
  if (VALID_SNAPSHOT_SORTS.includes(st.snapshotSort)) return st.snapshotSort;
  const hasLegacySnapshots = Array.isArray(raw?.snapshots) && raw.snapshots.length > 0;
  return hasLegacySnapshots ? 'updatedAt' : 'createdAt';
}

function formatReasoningAffix(prefix, suffix) {
  const pre = String(prefix ?? '').trim();
  const suf = String(suffix ?? '').trim();
  if (!pre && !suf) return '';
  const clip = s => (s.length > 18 ? `${s.slice(0, 17)}…` : s);
  return `${clip(pre || '无前缀')} / ${clip(suf || '无后缀')}`;
}

// Screenshot 2 fix: merge Host templates + #reasoning_select options + power_user.reasoning + current draft value
export function collectReasoningPickerItems(rawTemplates, {
  currentReasoning = '',
  powerUserReasoning = null,
  selectEl = null,
} = {}) {
  const byName = new Map();
  const addItem = (name, meta = {}) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    const prev = byName.get(clean);
    const prefix = String(meta.prefix ?? prev?.prefix ?? '');
    const suffix = String(meta.suffix ?? prev?.suffix ?? '');
    const affixText = String(meta.affixText || prev?.affixText || formatReasoningAffix(prefix, suffix) || '');
    byName.set(clean, {
      name: clean,
      prefix,
      suffix,
      affixText,
      isLive: Boolean(meta.isLive || prev?.isLive),
      isFallback: Boolean(meta.isFallback && !prev),
    });
  };

  if (Array.isArray(rawTemplates)) {
    for (const tpl of rawTemplates) {
      if (typeof tpl === 'string') addItem(tpl);
      else if (tpl && typeof tpl === 'object') addItem(tpl.name, tpl);
    }
  }

  const selVal = String(selectEl?.value || '').trim();
  if (selectEl?.options) {
    for (const opt of Array.from(selectEl.options)) {
      const val = String(opt?.value || opt?.textContent || '').trim();
      if (!val || /^(\(none\)|none|无|关闭)$/i.test(val)) continue;
      addItem(val, { isLive: !!selVal && val === selVal });
    }
  }

  const puName = String(powerUserReasoning?.name || '').trim();
  if (puName) {
    addItem(puName, {
      prefix: powerUserReasoning?.prefix ?? '',
      suffix: powerUserReasoning?.suffix ?? '',
      isLive: true,
    });
  }

  const hostCount = byName.size;
  const curName = String(typeof currentReasoning === 'string' ? currentReasoning : (currentReasoning?.name || '')).trim();
  if (curName && !byName.has(curName)) {
    addItem(curName, { affixText: '方案已保存模板（酒馆当前未检测到）', isFallback: true });
  }

  const items = Array.from(byName.values()).map(template => ({
    id: template.name,
    name: template.name,
    subtitle: template.affixText || '未设置前后缀',
    badges: [
      ...(template.isLive ? [{ label: '当前', tone: 'ok' }] : []),
      ...(template.isFallback ? [{ label: '当前方案', tone: 'warn' }] : []),
    ],
    initial: 'R',
    searchText: `${template.name} ${template.prefix} ${template.suffix}`.toLowerCase(),
  }));

  return {
    items,
    hostCount,
    usedFallback: hostCount === 0 && items.length > 0,
    isEmpty: items.length === 0,
  };
}

function normStr(v) {
  return String(v || '').trim();
}

function sameStringSet(a, b) {
  const sa = new Set((Array.isArray(a) ? a : []).map(normStr).filter(Boolean));
  const sb = new Set((Array.isArray(b) ? b : []).map(normStr).filter(Boolean));
  if (sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
}

// Upgrade 6: lightweight diff highlight kinds between a snapshot and current live tavern state
export function computeSnapshotLiveDiffKinds(snap, state) {
  const diffs = new Set();
  if (!snap || typeof snap !== 'object' || !state || typeof state !== 'object') return diffs;
  const scope = snap.scope && typeof snap.scope === 'object' ? snap.scope : {};

  if (scope.preset !== false && snap.preset?.name) {
    const livePreset = normStr(state.loadedPresetName);
    if (livePreset && normStr(snap.preset.name) !== livePreset) {
      diffs.add('preset');
    }
  }

  if (scope.persona && (snap.persona?.id || snap.persona?.name)) {
    const livePersona = (state.personas || []).find(p => p?.isCurrent);
    const liveId = normStr(livePersona?.id || state.activePersonaId);
    const liveName = normStr(livePersona?.name || state.activePersonaName);
    const snapId = normStr(snap.persona?.id);
    const snapName = normStr(snap.persona?.name);
    const sameById = snapId && liveId && snapId === liveId;
    const sameByName = snapName && liveName && snapName === liveName;
    if ((liveId || liveName) && !sameById && !sameByName) {
      diffs.add('persona');
    }
  }

  const wbIncluded = scope.worldbooks !== false || scope.globalWorldbooks || scope.charWorldbooks;
  if (wbIncluded && snap.worldbooks) {
    const snapGlobal = Array.isArray(snap.worldbooks.global) ? snap.worldbooks.global : null;
    const liveGlobal = Array.isArray(state.globalWorldbooks) ? state.globalWorldbooks : null;
    if (snapGlobal && liveGlobal && !sameStringSet(snapGlobal, liveGlobal)) {
      diffs.add('worldbook');
    }
    const snapPrimary = normStr(snap.worldbooks.charPrimary);
    const livePrimary = normStr(state.charWorldbooks?.primary);
    if (snapPrimary && livePrimary && snapPrimary !== livePrimary) {
      diffs.add('worldbook');
    }
  }

  if (scope.theme && snap.theme) {
    const snapTheme = normStr(typeof snap.theme === 'string' ? snap.theme : snap.theme?.name);
    const liveTheme = normStr(state.liveTheme || state.currentTheme);
    if (snapTheme && liveTheme && snapTheme !== liveTheme) {
      diffs.add('theme');
    }
  }

  if (scope.background && snap.background) {
    const snapBg = normStr(typeof snap.background === 'string' ? snap.background : snap.background?.name);
    const liveBg = normStr(state.liveBackground || state.currentBackground);
    if (snapBg && liveBg && snapBg !== liveBg) {
      diffs.add('background');
    }
  }

  if (scope.api && snap.api?.profile) {
    const liveApi = normStr(state.liveApiProfile || state.currentApiProfile);
    if (liveApi && normStr(snap.api.profile) !== liveApi) {
      diffs.add('api');
    }
  }

  if (scope.reasoning && snap.reasoning) {
    const snapR = normStr(typeof snap.reasoning === 'string' ? snap.reasoning : snap.reasoning?.name);
    const liveR = normStr(state.liveReasoning || state.currentReasoning);
    if (snapR && liveR && snapR !== liveR) {
      diffs.add('reasoning');
    }
  }

  if (scope.charVersion && snap.charId) {
    const liveCharId = normStr(state.charInfo?.id);
    if (liveCharId && normStr(snap.charId) !== liveCharId) {
      diffs.add('charVersion');
    }
  }

  return diffs;
}

// #6: Unified history copy helpers
export const HISTORY_BACKUP_FALLBACK_LABEL = '回退前的自动备份';

export function normalizeHistoryLabel(label) {
  const clean = String(label || '').trim();
  if (!clean || clean === '历史跳转前' || clean === '操作前状态') {
    return HISTORY_BACKUP_FALLBACK_LABEL;
  }
  return clean;
}

export function resolveHistoryTitle(entry) {
  const st = entry?.state && typeof entry.state === 'object' ? entry.state : {};
  return String(
    entry?.fromSnapshotName
    || st.snapshotName
    || st.presetName
    || st.bookName
    || HISTORY_BACKUP_FALLBACK_LABEL,
  ).trim() || HISTORY_BACKUP_FALLBACK_LABEL;
}

export function armHistoryButtonAction(shell, btn) {
  if (!shell || !btn) return true;
  if (btn.hasAttribute('data-history-clear')) {
    if (!shell.isConfirmArmed('history-clear')) {
      shell.armConfirm('history-clear');
      btn.classList.add('is-armed', 'armed');
      btn.textContent = '确认清空历史';
      return false;
    }
    return true;
  }
  if (btn.hasAttribute('data-history-delete')) {
    const key = `history-del:${btn.dataset.historyDelete}`;
    if (!shell.isConfirmArmed(key)) {
      shell.armConfirm(key);
      btn.classList.add('is-armed', 'armed');
      btn.textContent = '再点确认删除';
      return false;
    }
    shell.clearConfirm(key);
  }
  return true;
}
