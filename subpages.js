import { computeSnapshotLiveDiffKinds, normalizeHistoryLabel, resolveHistoryTitle } from './home-batch2-helpers.js';
import { applyFrozenOrder, buildFrozenSessionOrder, getEntityFavorites, getEntityRecents, renderLiveBgTileHtml, renderLiveThemeCardHtml, renderScriptGroupBatchControlsHtml } from './batch6-picker-helpers.js';
import { getEffectivePageSize } from './core.js';
// Secondary slide-over subpage renderers (Snapshot detail, Remote bind, Preset migration diff,
// Save snapshot, Meta edit, Missing audit, Book picker, Confirmations, Entry editor,
// Appearance / DIY glass skin, and Settings / Backup) for 快照管家.

import {
  SNAPSHOT_ROUTES,
  buildSchemeManifestRows,
  buildSnapshotPresetInspectModel,
  collectQuickSnapshotGroups,
  escapeHtml,
  findCharacterByAvatarOrId,
  formatApiSourceLabel,
  formatSnapshotPersonaSummary,
  formatWorldbookDisplay,
  getBoundTargetsForSnapshot,
  groupWorldbooksByOrganizer,
  inspectSnapshotHealth,
  maskApiEndpoint,
  normalizeMultilineText,
  normalizePersonaVersionName,
  normalizeText,
  resolveWorldbookScopes,
  resolveSnapshotTargetCharId,
  splitSnapshotRoute,
  suggestSnapshotNames,
} from './core.js';
import {
  Host,
  buildCombinedCharNameMap,
  getCurrentHostBackground,
  getCurrentHostTheme,
  getEcosystemDetection,
  getEffectiveOrganizerSettings,
  listInstalledThemes,
} from './api.js';
import { formatApiSourceDisplay, formatBackgroundDisplayName } from './dashboard.js';
import { buildBackgroundThumbUrls, extractBackgroundFilename, filterAndPaginateBackgrounds } from './background-picker.js';
import { ICONS } from './drawer.js';
import { buildSnapshotRegexRows, getSnapshotRegexGroups, SNAPSHOT_REGEX_SCOPES } from './snapshot-regex.js';
import { detectThemeMgrConflict, filterAndPaginateThemes, getCachedThemeMgrData, isThemeMgrInstalled, loadThemeMgrData } from './theme-mgr-bridge.js';
import {
  AMBIENT_SWATCHES,
  APPEARANCE_MODES,
  FONT_STYLES,
  RADIUS_STYLES,
  TEXTURE_PRESETS,
  sanitizeSkinSettings,
} from './skin.js';
import {
  BRAND_ICONS,
  applyBrandIconToUi,
  getCachedBrandIconSrc,
  hasCustomBrandIcon,
  normalizeBrandIconId,
} from './brand-icon.js';
import { normalizeTintHex } from './chrono-cat-tint.js';
import { renderWorldbookPickerSubpage as renderPickerPage } from './worldbook-picker.js';
import { getWorldbookDisplayMode, resolveWorldbookDisplayLabel } from './worldbook-display.js';
import { buildSaveSnapshotWorldbookGroups } from './worldbook-groups.js';
import { BALL_MAX_SIZE, BALL_MIN_SIZE, normalizeBallSize, normalizeLauncherMode } from './floating-panel.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { buildCharacterSelectorItems, filterSelectorItems } from './selector-model.js';
import { renderTokenCardContent } from './dashboard.js';
import { DEFAULT_PAGE_SIZE, paginateList, renderPaginationBar } from './pagination.js';
import { centerActiveHorizontalTab, withPreservedScroll } from './scroll-preserve.js';
import { diffCharVersionFields, normalizeSnapshotCharVersion, resolveSnapshotCharVersion } from './char-versions.js';
import { formatChatTimestampShort } from './chat-preview.js';
import { countHelperScripts, groupHelperScriptsByFolder, resolveHelperScriptDisplayList } from './tavern-helper-scripts.js';
import { pickDefaultNonEmptyScope } from './background-picker.js';
import {
  collectCharacterTokensText,
  collectPresetTokensText,
  collectWorldbookTokensSplit,
  computeTokenBreakdown,
} from './token-stats.js';

function subHeadHtml(title, rightHtml = '', opts = {}) {
  const isEn = /^(Char|User|API)$/.test(String(title || '').trim());
  const backTitle = String(opts?.backTitle || opts?.backLabel || '返回').trim() || '返回';
  const backBtnHtml = `<button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="${escapeHtml(backTitle)}" aria-label="${escapeHtml(backTitle)}">${ICONS.back}</button>`;
  const titleHtml = `<div class="snap-sub-title ${isEn ? 'is-serif-en' : ''}" title="${escapeHtml(title)}">${escapeHtml(title)}</div>`;
  return `
    ${backBtnHtml}
    ${titleHtml}
    ${rightHtml}
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>
  `;
}

function renderAdvancedRoleOption(target, id, value, open = false) {
  if (!target) return '';
  return `
    <div class="snap-group-box snap-vs-adv-card ${open ? '' : 'is-collapsed'}" data-group-id="vs-adv" data-anchor-id="vs-adv">
      <div class="snap-group-head">
        <button type="button" class="snap-group-toggle" data-vs-adv-fold="" aria-expanded="${!!open}">
          <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
          <span class="snap-group-name">高级选项</span>
        </button>
      </div>
      <div class="snap-group-items">
        <div class="snap-option-line" style="padding:2px 4px;">
          <span>应用时同时切换角色至「${escapeHtml(target.name)}」</span>
          <button type="button" class="snap-switch" role="switch" id="${id}" data-apply-role="${escapeHtml(target.id)}" aria-label="同时切换角色" aria-checked="${value === true}"></button>
        </div>
      </div>
    </div>
  `;
}

function healthIssueList(health) {
  const list = [];
  if (health.missingPersona) {
    list.push({
      type: 'persona',
      title: `缺少 User「${health.missingPersona.name}」`,
      detail: '可在下方选择替代 User，或应用时跳过 User 切换。',
    });
  }
  if (health.missingPreset) {
    list.push({
      type: 'preset',
      title: `缺少预设「${health.missingPreset}」`,
      detail: '可在下方选择替代预设，或应用时跳过预设切换。',
    });
  }
  if (health.missingWorldbooks.length) {
    list.push({
      type: 'worldbook',
      title: `缺少 ${health.missingWorldbooks.length} 本世界书`,
      detail: health.missingWorldbooks.join('、'),
    });
  }
  if (health.missingApiProfile) {
    list.push({
      type: 'api',
      title: `缺少连接配置「${health.missingApiProfile.profileName}」`,
      detail: '应用时将跳过不存在的 API 连接配置。',
    });
  }
  return list;
}

// =========================
// 1. Snapshot Detail / Inspect (viewSnapshot)
// =========================

export function buildViewSnapshotPresetInlinePanelHtml(it) {
  const contentText = String(it?.content || '').trim()
    || (it?.marker ? '此条目由酒馆运行时自动填充，无固定正文' : '暂无内容');
  return `
    <div class="snap-inline-panel">
      <pre class="snap-pre snap-vs-pr-content">${escapeHtml(contentText)}</pre>
    </div>
  `;
}

export function buildViewSnapshotWbInlinePanelHtml(e) {
  const isConst = e?.constant === true || e?.strategyType === 'constant';
  const metaLine = [
    isConst ? '常驻生效' : '按词触发',
    Array.isArray(e?.keys) && e.keys.length ? `触发词：${e.keys.join(', ')}` : '',
    Number.isFinite(Number(e?.depth)) ? `深度 ${e.depth}` : '',
    Number.isFinite(Number(e?.order)) ? `顺序 ${e.order}` : '',
  ].filter(Boolean).join(' · ');
  return `
    <div class="snap-inline-panel">
      <div class="snap-note">${escapeHtml(metaLine)}</div>
      <pre class="snap-pre snap-vs-pr-content">${escapeHtml(String(e?.content || '').trim() || '暂无内容')}</pre>
    </div>
  `;
}

function buildViewSnapshotPresetNodesHtml(snap, state, d) {
  const norm = Host.getPresetByNameNormalized(snap.preset.name) || state.livePresetNorm;
  const model = buildSnapshotPresetInspectModel(snap.preset, norm, { search: d.query || '', onlyOn: !!d.presetOnlyOn });
  const expandedSet = d.expandedPrIds instanceof Set ? d.expandedPrIds : new Set();

  const renderPromptRow = (it, wrapped = false) => {
    const pid = escapeHtml(it.id);
    const selfOn = !!it.selfOn;
    const isExp = expandedSet.has(it.id);
    return `
      <div class="snap-entry-wrap ${isExp ? 'is-expanded' : ''}" data-entry-id="vs-pr:${pid}" data-anchor-id="vs-pr:${pid}" ${wrapped ? '' : 'style="border-radius:10px;"'}>
        <div class="snap-entry-row ${selfOn ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-vs-pr-expand="${pid}" aria-expanded="${isExp}">
            <span class="snap-entry-chev" aria-hidden="true">${ICONS.chevron}</span>
            <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(it.name || it.id)}</div></div>
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${selfOn}" data-vs-pr-toggle="${pid}"></button>
        </div>
        ${isExp ? buildViewSnapshotPresetInlinePanelHtml(it) : ''}
      </div>
    `;
  };

  const listHtml = model.nodes.length ? model.nodes.map(node => {
    if (node.type === 'group') {
      const g = node.group;
      const gid = escapeHtml(g.id);
      const folded = d.foldMap[`pr::${g.id}`] !== false;
      return `
        <div class="snap-group-box ${folded ? 'is-collapsed' : ''} ${g.enabled ? '' : 'is-disabled'}" data-group-id="vs-prg:${gid}" data-anchor-id="vs-prg:${gid}">
          <div class="snap-group-head">
            <button type="button" class="snap-group-toggle" data-vs-prg-fold="${gid}" aria-expanded="${!folded}">
              <span class="snap-group-chev">${ICONS.chevron}</span>
              <span class="snap-group-name">${escapeHtml(g.name)}</span>
              <span class="snap-badge ${g.enabled ? 'accent' : ''}" data-vs-prg-count="${gid}">${node.effectiveOnCount}/${node.totalCount}</span>
            </button>
            <button type="button" class="snap-switch" role="switch" aria-checked="${!!g.enabled}" data-vs-prg-toggle="${gid}"></button>
          </div>
          <div class="snap-group-items">
            ${folded ? '' : node.items.map(it => renderPromptRow(it, true)).join('')}
          </div>
        </div>
      `;
    }
    return renderPromptRow(node.prompt, false);
  }).join('') : '<div class="snap-empty">没有匹配的预设条目</div>';
  return { model, listHtml };
}

export function renderViewSnapshotPresetList(shell, state, d) {
  const snap = d.draft || d.snapshot;
  if (!snap?.scope?.preset || !snap.preset) return;
  const listEl = shell.shadow?.getElementById?.('snap-vs-pr-list');
  if (!listEl) return;
  const { listHtml } = buildViewSnapshotPresetNodesHtml(snap, state, d);
  withPreservedScroll(listEl, () => {
    listEl.innerHTML = listHtml;
  });
}

export function renderViewSnapshotSubpage(shell, state, d) {
  const snap = d.draft || d.snapshot;
  const health = inspectSnapshotHealth(snap, {
    personas: state.personas,
    worldbooks: state.worldbooks,
    presets: state.presets,
    apiProfiles: Host.listConnectionProfiles(),
  });
  const issues = healthIssueList(health);
  const dirtyBadge = d.dirty ? '<span class="snap-badge warn">未保存</span>' : '';
  const curTab = d.subTab || 'overview';
  const isSecondaryEditor = curTab === 'charver' || curTab === 'persona';
  const pHeaderName = String(snap.persona?.name || '').trim();
  const tabTitleMap = {
    worldbooks: '世界书',
    preset: '预设',
    regex: '正则',
    scripts: '脚本',
    api: 'API',
    theme: '主题与背景',
  };
  const headerTitle = curTab === 'charver'
    ? `角色设定 · ${snap.charName || '未指定'}`
    : curTab === 'persona'
      ? `${pHeaderName || '未指定'}`
      : (curTab !== 'overview' && tabTitleMap[curTab])
        ? tabTitleMap[curTab]
        : snap.name;
  const headOpts = curTab !== 'overview'
    ? { backTitle: '返回方案' }
    : {};
  shell.elSubHead.innerHTML = subHeadHtml(headerTitle, dirtyBadge, headOpts);

  const showScriptsTab = !!(Host.isTavernHelperAvailable?.() || snap.scope?.helperScripts || snap.helperScripts || curTab === 'scripts');
  const subTabs = [
    { id: 'overview', label: '概览' },
    { id: 'worldbooks', label: '世界书' },
    { id: 'preset', label: '预设' },
    { id: 'regex', label: '正则' },
    ...(showScriptsTab ? [{ id: 'scripts', label: '脚本' }] : []),
    { id: 'api', label: 'API' },
    { id: 'theme', label: '主题' },
  ];
  let body = isSecondaryEditor ? '' : `
    <div class="snap-sub-tabs">
      ${subTabs.map(t => `<button type="button" class="snap-chip ${curTab === t.id ? 'active' : ''}" data-vs-tab="${t.id}">${t.label}</button>`).join('')}
    </div>
  `;

  if (issues.length) {
    body += `
      <div class="snap-strip is-warn">
        <span>${ICONS.warn} 检测到 ${issues.length} 项引用缺失</span>
        <button type="button" class="snap-btn compact" id="snap-vs-open-audit">查看弥补</button>
      </div>
    `;
  }

  const targetCharId = resolveSnapshotTargetCharId(snap, state.store.bindings);
  const targetChar = targetCharId && targetCharId !== state.charInfo?.id
    ? (state.characters || []).find(c => c.id === targetCharId)
    : null;

  if (curTab === 'overview') {
    const manifestRows = buildSchemeManifestRows(snap);
    const includedRows = manifestRows.filter(r => r.included);
    const excludedRows = manifestRows.filter(r => !r.included);
    const managingDims = !!d.managingDims;
    const p = snap.scope.persona && snap.persona ? snap.persona : null;
    const snapTokenStats = d.tokenStats || computeTokenBreakdown(buildSnapshotTokenParts(snap, state));
    const { boundChars, boundChats } = getBoundTargetsForSnapshot(state.store?.bindings, snap.id);
    const charNameById = new Map((state.characters || []).map(c => [c.id, c.name || c.id]));
    const boundSummaryParts = [];
    if (boundChars.length === 1) boundSummaryParts.push(charNameById.get(boundChars[0]) || boundChars[0]);
    else if (boundChars.length > 1) boundSummaryParts.push(`${boundChars.length} 个角色`);
    if (boundChats.length === 1) boundSummaryParts.push('1 个聊天档');
    else if (boundChats.length > 1) boundSummaryParts.push(`${boundChats.length} 个聊天档`);
    const boundSummaryText = boundSummaryParts.length ? boundSummaryParts.join(' · ') : '未绑定角色或聊天';
    const tmInstalled = isThemeMgrInstalled();
    const tmConflict = (tmInstalled && snap.scope?.theme && snap.theme)
      ? detectThemeMgrConflict(getCachedThemeMgrData(), {
          snapTheme: snap.theme,
          charId: snap.charId || state.charInfo?.id || '',
          charAvatar: snap.charAvatar || state.charInfo?.avatar || '',
          chatId: state.chatId || '',
        })
      : null;

    const snapDiffKinds = computeSnapshotLiveDiffKinds(snap, state);
    const renderManifestRow = row => {
      const isAvatarRow = row.id === 'avatars';
      const isThemeRow = row.id === 'theme';
      const isBgRow = row.id === 'background';
      const isCharVerRow = row.id === 'charVersion';
      const isPersonaRow = row.id === 'persona';
      const isReasoningRow = row.id === 'reasoning';
      const isInteractive = isAvatarRow || isThemeRow || isBgRow || isCharVerRow || isPersonaRow || isReasoningRow;
      const canJump = isInteractive || (!!row.tab && row.included);
      const jumpAttr = isAvatarRow
        ? 'data-vs-open-avatar-modal="1"'
        : (isThemeRow || isBgRow)
          ? 'data-vs-tab="theme"'
          : isCharVerRow
            ? 'data-vs-tab="charver"'
            : isPersonaRow
              ? 'data-vs-tab="persona"'
              : isReasoningRow
                ? 'data-vs-pick-reasoning="1"'
                : `data-vs-tab="${row.tab}"`;
      const conflictHtml = (isThemeRow && tmConflict)
        ? `<div class="snap-vs-conflict-hint">美化管理器已对该${tmConflict.scope === 'chat' ? '聊天' : '角色'}绑定「${escapeHtml(tmConflict.boundTheme)}」，进卡时可能互相覆盖</div>`
        : '';
      const actionCue = isAvatarRow || isThemeRow || isBgRow || isReasoningRow
        ? '选择'
        : '编辑';
      const isDiffRow = row.included && snapDiffKinds.has(row.id === 'worldbooks' ? 'worldbook' : row.id);
      return `
        <div class="snap-vs-manifest-row ${row.included ? '' : 'is-off'} ${isDiffRow ? 'is-diff' : ''} ${managingDims ? 'is-managing' : ''}" data-vs-manifest-id="${escapeHtml(row.id)}">
          <button type="button" class="snap-vs-manifest-main" ${canJump ? jumpAttr : 'disabled'}>
            <span class="snap-vs-manifest-label">${escapeHtml(row.label)}${isDiffRow ? ' <span class="snap-vs-diff-cue">将变动</span>' : ''}</span>
            <span class="snap-vs-manifest-val" title="${escapeHtml(row.value)}">
              <span>${escapeHtml(row.value)}</span>
              ${!managingDims && canJump ? `<span class="snap-vs-manifest-cue">${actionCue}</span><span class="snap-vs-manifest-chev-slot" aria-hidden="true"><span class="snap-vs-manifest-chev">${ICONS.chevron}</span></span>` : ''}
            </span>
          </button>
          ${managingDims ? `<button type="button" class="snap-switch is-compact" role="switch" aria-checked="${row.included}" data-vs-dim-toggle="${row.id}" aria-label="包含${escapeHtml(row.label)}"></button>` : ''}
        </div>
        ${conflictHtml}
      `;
    };

    const shownRows = managingDims ? manifestRows : includedRows;

    body += `
      <div class="snap-card">
        <div class="snap-section-title">方案信息</div>
        <div class="snap-note">分组：${escapeHtml(snap.group || '无')} · 备注：${escapeHtml(snap.note || '无')}</div>
        <div class="snap-note" style="margin-top:2px;">${boundSummaryParts.length ? '已绑定' : '绑定情况'}：${escapeHtml(boundSummaryText)}</div>
        ${(boundChars.length || boundChats.length) ? `
          <div class="snap-bound-chips">
            ${boundChars.map(cid => {
              const label = charNameById.get(cid) || cid;
              return `<span class="snap-bound-chip" title="角色：${escapeHtml(label)}"><span>角色 · ${escapeHtml(label)}</span><button type="button" data-vs-unbind-char="${escapeHtml(cid)}" aria-label="解除角色绑定">×</button></span>`;
            }).join('')}
            ${boundChats.map(chatId => {
              const clean = String(chatId || '').replace(/\.jsonl$/i, '');
              return `<span class="snap-bound-chip" title="聊天：${escapeHtml(clean)}"><span>聊天 · ${escapeHtml(clean)}</span><button type="button" data-vs-unbind-chat="${escapeHtml(chatId)}" aria-label="解除聊天绑定">×</button></span>`;
            }).join('')}
          </div>
        ` : ''}
        <div class="snap-row">
          <button type="button" class="snap-btn compact" id="snap-vs-edit-meta">${ICONS.edit}<span>编辑信息</span></button>
          <button type="button" class="snap-btn compact" id="snap-vs-bind-btn">${ICONS.link}<span>绑定角色/聊天</span></button>
        </div>
      </div>

      <div class="snap-card snap-vs-manifest-card">
        <div class="snap-section-title">
          <span>方案清单总览</span>
          <button type="button" class="snap-btn compact ${managingDims ? 'soft' : ''}" data-vs-manage-dims="1">${managingDims ? '完成' : '增减项目'}</button>
        </div>
        <div class="snap-vs-manifest-list">
          ${shownRows.length
            ? shownRows.map(renderManifestRow).join('')
            : '<div class="snap-note" style="padding:6px 0;">暂未包含任何模块，点下方胶囊或右上角「增减项目」添加。</div>'}
        </div>
        ${!managingDims && excludedRows.length ? `
          <div class="snap-vs-quick-add">
            <span class="snap-vs-quick-add-label">+ 添加：</span>
            <div class="snap-vs-quick-add-chips">
              ${excludedRows.map(r => `<button type="button" class="snap-vs-add-chip" data-vs-dim-quick-add="${r.id}">${escapeHtml(r.label)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <div class="snap-card" id="snap-vs-token-card">
        <div class="snap-section-title">
          <span>方案 Token 构成</span>
        </div>
        <div class="snap-token-bar-body ${d.tokenStatsStale ? 'is-refreshing' : ''}" style="padding:2px 0 0;border-top:0;">
          ${renderTokenCardContent(snapTokenStats, { mode: 'static', wbExpanded: !!d.tokenWbExpanded, wbToggleAttr: 'data-vs-token-wb-toggle="1"' })}
        </div>
      </div>

      ${renderAdvancedRoleOption(targetChar, 'snap-vs-switch-char', d.switchChar ?? d.draft?.switchCharacter ?? state.store.settings.defaultApply?.switchCharacter, !!d.advOpen)}
    `;
  } else if (curTab === 'charver') {
    const cv = normalizeSnapshotCharVersion(snap.charVersion);
    const charVers = snap.charId ? (state.store?.charVersions?.[snap.charId] || []) : [];
    const fields = resolveSnapshotCharVersion(cv, charVers)?.fields || {};
    const hasExtraFilled = ['personality', 'scenario', 'system_prompt', 'post_history_instructions']
      .some(key => fields[key]?.trim());
    body += `
      <div class="snap-card snap-vs-inline-editor is-fill" id="snap-vs-charver-editor">
        <div class="snap-section-title snap-vs-card-head">
          <span class="snap-vs-card-title" title="角色设定${snap.charName ? ` · ${escapeHtml(snap.charName)}` : ''}">角色设定${snap.charName ? ` · ${escapeHtml(snap.charName)}` : ''}</span>
          <button type="button" class="snap-btn compact" id="snap-vs-pick-char-inline-btn">更换角色</button>
        </div>
        ${charVers.length ? `
          <div class="snap-chip-strip">
            ${charVers.map(v => `<button type="button" class="snap-chip ${cv?.id === v.id ? 'active' : ''}" data-vs-apply-charver="${escapeHtml(v.id)}">${escapeHtml(v.name || '未命名版本')}</button>`).join('')}
          </div>
        ` : ''}
        <label class="snap-field">
          <span>版本名称</span>
          <input type="text" class="snap-input" id="snap-vs-cv-name" spellcheck="false" value="${escapeHtml(cv?.name || '')}" placeholder="如：主线设定 / 现代版" />
        </label>
        <label class="snap-field is-grow">
          <span>角色描述</span>
          <textarea class="snap-textarea snap-vs-editor-textarea" id="snap-vs-cv-desc" data-vs-cv-field="description" spellcheck="false" placeholder="角色设定正文…">${escapeHtml(fields.description || '')}</textarea>
        </label>
        <details class="snap-vs-extra-fields" ${hasExtraFilled ? 'open' : ''}>
          <summary>
            <span>更多角色设定</span>
            ${hasExtraFilled ? '<span class="snap-badge">已填写</span>' : ''}
          </summary>
          <div class="snap-vs-extra-fields-body">
            <label class="snap-field">
              <span>性格特点</span>
              <textarea class="snap-textarea" id="snap-vs-cv-pers" data-vs-cv-field="personality" spellcheck="false" style="min-height:68px;" placeholder="性格…">${escapeHtml(fields.personality || '')}</textarea>
            </label>
            <label class="snap-field">
              <span>场景背景</span>
              <textarea class="snap-textarea" id="snap-vs-cv-scen" data-vs-cv-field="scenario" spellcheck="false" style="min-height:68px;" placeholder="场景…">${escapeHtml(fields.scenario || '')}</textarea>
            </label>
            <label class="snap-field">
              <span>系统提示词</span>
              <textarea class="snap-textarea" data-vs-cv-field="system_prompt" spellcheck="false">${escapeHtml(fields.system_prompt || '')}</textarea>
            </label>
            <label class="snap-field">
              <span>历史后指令</span>
              <textarea class="snap-textarea" data-vs-cv-field="post_history_instructions" spellcheck="false">${escapeHtml(fields.post_history_instructions || '')}</textarea>
            </label>
          </div>
        </details>
      </div>
    `;
  } else if (curTab === 'persona') {
    const curPv = snap.persona && typeof snap.persona === 'object' ? snap.persona : {};
    const pVers = curPv.avatarId ? (state.store?.personaVersions?.[curPv.avatarId] || []) : [];
    const curNormDesc = normalizeMultilineText(curPv.description);
    const curNormName = normalizeMultilineText(curPv.name);
    body += `
      <div class="snap-card snap-vs-inline-editor is-fill" id="snap-vs-persona-editor">
        <div class="snap-section-title snap-vs-card-head">
          <span class="snap-vs-card-title" title="User 人设${curPv.name ? ` · ${escapeHtml(curPv.name)}` : ''}">User 人设${curPv.name ? ` · ${escapeHtml(curPv.name)}` : ''}</span>
          <div class="snap-vs-card-actions">
            <button type="button" class="snap-btn compact" id="snap-vs-persona-save-ver-toggle">另存为新版本</button>
            <button type="button" class="snap-btn compact" id="snap-vs-pick-persona-btn">更换 User</button>
          </div>
        </div>
        ${d.savingPersonaVer ? `
          <div class="snap-vs-save-ver-bar" id="snap-vs-persona-save-ver-bar">
            <input type="text" class="snap-input" id="snap-vs-persona-ver-name" spellcheck="false" value="${escapeHtml(d.personaVerNameDraft || '')}" placeholder="输入新版本名（留空自动编号）…" />
            <button type="button" class="snap-btn compact primary" id="snap-vs-persona-save-ver-confirm">保存版本</button>
            <button type="button" class="snap-btn compact" id="snap-vs-persona-save-ver-cancel">取消</button>
          </div>
        ` : ''}
        ${pVers.length ? `
          <div class="snap-chip-strip">
            ${pVers.map(v => {
              const vLabel = normalizePersonaVersionName(v.name);
              const vDesc = normalizeMultilineText(v.description);
              const vName = normalizeMultilineText(v.displayName);
              const active = curPv.versionName === v.name || (curNormDesc === vDesc && (!vName || vName === curNormName));
              return `<button type="button" class="snap-chip ${active ? 'active' : ''}" data-vs-apply-pv="${escapeHtml(v.id)}">${escapeHtml(vLabel)}</button>`;
            }).join('')}
          </div>
        ` : ''}
        <label class="snap-field">
          <span>User 名称</span>
          <input type="text" class="snap-input" id="snap-vs-persona-name" spellcheck="false" value="${escapeHtml(curPv.name || '')}" placeholder="User 显示名…" />
        </label>
        <label class="snap-field is-grow">
          <span>人设正文</span>
          <textarea class="snap-textarea snap-vs-editor-textarea" id="snap-vs-persona-desc" spellcheck="false" placeholder="用户人设正文…">${escapeHtml(curPv.description || '')}</textarea>
        </label>
      </div>
    `;
  } else if (curTab === 'worldbooks') {
    const wbOn = !!(resolveWorldbookScopes(snap.scope).any && snap.worldbooks);
    const wb = wbOn ? snap.worldbooks : null;
    const books = wb ? Object.keys(wb.entries || {}) : [];
    body += `
      <div class="snap-card ${wbOn ? '' : 'snap-vs-dim-off-card'}">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">
            <span>世界书配置</span>
            ${wbOn ? `<span class="snap-badge accent">${books.length} 本</span>` : ''}
          </div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含世界书</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${wbOn}" data-vs-dim-toggle="worldbooks" aria-label="包含世界书"></button>
          </label>
        </div>
        ${wbOn ? `
          <div class="snap-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <span class="snap-note">主书：${escapeHtml(wb.char?.primary || '无')} · 全局：${(wb.global || []).length} 本</span>
            <div class="snap-row" style="gap:6px;">
              ${books.length ? `<button type="button" class="snap-btn compact" id="snap-vs-wb-fold-all">${books.some(bk => d.foldMap[`wb::${bk}`] === false) ? '全部折叠' : '全部展开'}</button>` : ''}
              <button type="button" class="snap-btn compact soft" id="snap-vs-wb-add-btn">${ICONS.plus}<span>添加世界书</span></button>
            </div>
          </div>
        ` : '<div class="snap-note">当前方案不控制世界书，应用时将保持酒馆现有世界书状态不变。</div>'}
      </div>
    `;
    if (wbOn) {
      if (!books.length) {
        body += '<div class="snap-note" style="padding:8px 4px;">暂未收录具体世界书条目，点击上方「+ 添加世界书」添加。</div>';
      } else {
        body += books.map(bk => {
          const bkEsc = escapeHtml(bk);
          const map = wb.entries[bk] || {};
          const keys = Object.keys(map);
          const onCnt = keys.filter(k => map[k]).length;
          const allOn = keys.length > 0 && onCnt === keys.length;
          const deleted = !state.worldbooks.includes(bk);
          const foldKey = `wb::${bk}`;
          const collapsed = d.foldMap[foldKey] !== false;
          const details = d.wbDetails?.[bk] || [];
          return `
            <div class="snap-group-box ${collapsed ? 'is-collapsed' : ''}" data-group-id="vs-wb:${bkEsc}" data-anchor-id="vs-wb:${bkEsc}">
              <div class="snap-group-head">
                <button type="button" class="snap-group-toggle" data-vs-wb-fold="${bkEsc}" aria-expanded="${!collapsed}">
                  <span class="snap-group-chev">${ICONS.chevron}</span>
                  <span class="snap-group-name" title="${bkEsc}">${escapeHtml(bk)}</span>
                  ${deleted ? '<span class="snap-badge danger">已删</span>' : `<span class="snap-badge accent" data-vs-wb-count="${bkEsc}">${onCnt}/${keys.length}</span>`}
                </button>
                <div class="snap-vs-wb-tools">
                  ${keys.length ? `<button type="button" class="snap-switch" role="switch" aria-checked="${allOn}" data-vs-wb-book-toggle="${bkEsc}" title="整本全开/全关" aria-label="整本开关 ${bkEsc}"></button>` : ''}
                  <button type="button" class="snap-icon-btn compact danger" data-vs-wb-remove="${bkEsc}" title="从方案移除此世界书" aria-label="从方案移除 ${bkEsc}">${ICONS.trash}</button>
                </div>
              </div>
              <div class="snap-group-items">
                ${collapsed ? '' : details.length ? details.map(e => {
                  const uidKey = String(e.uid);
                  const on = Object.prototype.hasOwnProperty.call(map, uidKey) ? !!map[uidKey] : !!e.enabled;
                  const expKey = `wb-entry::${bk}::${uidKey}`;
                  const isExp = !!d.expandedWbEntries?.has?.(expKey);
                  const isConst = e.constant === true || e.strategyType === 'constant';
                  const dotCls = isConst ? 'is-blue' : 'is-green';
                  return `
                    <div class="snap-entry-wrap ${isExp ? 'is-expanded' : ''}" data-entry-id="vs-wbe:${bkEsc}::${escapeHtml(uidKey)}" data-anchor-id="vs-wbe:${bkEsc}::${escapeHtml(uidKey)}">
                      <div class="snap-entry-row ${on ? 'is-on' : ''}">
                        <button type="button" class="snap-entry-main" data-vs-wb-entry-expand="${escapeHtml(expKey)}" aria-expanded="${isExp}">
                          <span class="snap-entry-chev" aria-hidden="true">${ICONS.chevron}</span>
                          <i class="snap-tok-dot ${dotCls}" aria-hidden="true"></i>
                          <div class="snap-entry-text">
                            <div class="snap-entry-name">${escapeHtml(e.name)}</div>
                          </div>
                        </button>
                        <button type="button" class="snap-switch" role="switch" aria-checked="${on}" data-vs-wb-toggle="${bkEsc}::${escapeHtml(uidKey)}"></button>
                      </div>
                      ${isExp ? buildViewSnapshotWbInlinePanelHtml(e) : ''}
                    </div>
                  `;
                }).join('') : keys.map(uidKey => `
                  <div class="snap-entry-row ${map[uidKey] ? 'is-on' : ''}">
                    <div class="snap-entry-text"><div class="snap-entry-name">条目 #${escapeHtml(uidKey)}</div></div>
                    <button type="button" class="snap-switch" role="switch" aria-checked="${!!map[uidKey]}" data-vs-wb-toggle="${bkEsc}::${escapeHtml(uidKey)}"></button>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }).join('');
      }
    }
  } else if (curTab === 'preset') {
    const prOn = !!(snap.scope.preset && snap.preset);
    if (!prOn) {
      body += `
        <div class="snap-card snap-vs-dim-off-card">
          <div class="snap-vs-dim-head">
            <div class="snap-section-title">预设配置</div>
            <label class="snap-vs-dim-toggle-label">
              <span>包含预设</span>
              <button type="button" class="snap-switch" role="switch" aria-checked="false" data-vs-dim-toggle="preset" aria-label="包含预设"></button>
            </label>
          </div>
          <div class="snap-note">当前方案不控制预设，应用时将保持酒馆现有预设不变。</div>
        </div>
      `;
    } else {
      const { model, listHtml } = buildViewSnapshotPresetNodesHtml(snap, state, d);
      body += `
        <div class="snap-card">
          <div class="snap-vs-dim-head">
            <div class="snap-section-title" style="min-width:0;flex:1;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(snap.preset.name || '当前预设')}</span>
              <span class="snap-badge accent" id="snap-vs-pr-total-badge">${model.effectiveOnTotal}/${model.totalPrompts}</span>
              <button type="button" class="snap-btn compact snap-tb-action-btn" id="snap-vs-pr-schemes-btn" data-action="open-preset-schemes" title="当前预设的条目开关方案">条目方案</button>
              <button type="button" class="snap-btn compact snap-tb-action-btn" id="snap-vs-change-preset-btn" title="更换为任意其他预设">更换预设</button>
            </div>
            <label class="snap-vs-dim-toggle-label">
              <span>包含预设</span>
              <button type="button" class="snap-switch" role="switch" aria-checked="true" data-vs-dim-toggle="preset" aria-label="包含预设"></button>
            </label>
          </div>
          <div class="snap-row" style="gap:6px;align-items:center;">
            <div class="snap-input-wrap" style="flex:1;min-width:0;">
              ${ICONS.search}
              <input type="text" id="snap-vs-pr-search" spellcheck="false" placeholder="筛选预设条目…" value="${escapeHtml(d.query || '')}" />
            </div>
            <button type="button" class="snap-chip ${d.presetOnlyOn ? 'active' : ''}" id="snap-vs-pr-only-on" aria-pressed="${!!d.presetOnlyOn}">只看已开</button>
            ${model.nodes.some(n => n.type === 'group') ? `<button type="button" class="snap-btn compact" id="snap-vs-pr-fold-all">${model.nodes.some(n => n.type === 'group' && d.foldMap[`pr::${n.group.id}`] === false) ? '全部折叠' : '全部展开'}</button>` : ''}
          </div>
        </div>
        <div class="snap-entry-list" id="snap-vs-pr-list">${listHtml}</div>
      `;
    }
  } else if (curTab === 'regex') {
    const rgOn = !!(snap.scope.regex && snap.regex);
    body += `
      <div class="snap-card ${rgOn ? '' : 'snap-vs-dim-off-card'}">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">正则开关</div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含正则</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${rgOn}" data-vs-dim-toggle="regex" aria-label="包含正则"></button>
          </label>
        </div>
        ${rgOn ? '' : '<div class="snap-note">当前方案不控制正则，应用时将保持酒馆现有正则开关不变。</div>'}
      </div>
    `;
    if (rgOn) {
      const rgScopes = SNAPSHOT_REGEX_SCOPES;
      const scopeCounts = Object.fromEntries(rgScopes.map(sc => {
        const m = snap.regex[sc] || {};
        const ks = Object.keys(m);
        return [sc, { on: ks.filter(k => m[k]).length, total: ks.length }];
      }));
      if (!rgScopes.includes(d.regexScope)) {
        d.regexScope = rgScopes.find(sc => scopeCounts[sc].total > 0) || 'global';
      }
      const activeSc = d.regexScope;
      const scopeLabels = { global: '全局', character: '角色', preset: '预设' };
      const activeMap = snap.regex[activeSc] || {};
      const liveMap = d.liveRegexNames?.[activeSc] ?? null;
      const charTitle = snap.regex.characterSource?.name || snap.charName || state.charInfo?.name || '';

      const scriptObjs = buildSnapshotRegexRows(snap, activeSc, liveMap);
      const grouped = getSnapshotRegexGroups(snap, activeSc, state.loadedPresetName, scriptObjs);
      const collapsedMap = (d.regexGroupCollapsed && typeof d.regexGroupCollapsed === 'object') ? d.regexGroupCollapsed : {};

      const renderRgRow = item => {
        const id = item.id;
        const tip = item.deleted ? `原 ID: ${id}` : item.script_name;
        return `
          <div class="snap-entry-row ${activeMap[id] ? 'is-on' : ''}" data-entry-id="vs-rg:${activeSc}::${escapeHtml(id)}" data-anchor-id="vs-rg:${activeSc}::${escapeHtml(id)}">
            <div class="snap-entry-text">
              <div class="snap-entry-name snap-rg-resolved-name" title="${escapeHtml(tip)}">
                <span>${escapeHtml(item.script_name)}</span>
                ${item.deleted ? '<span class="snap-removed-mark">已移除</span>' : ''}
              </div>
            </div>
            <button type="button" class="snap-switch" role="switch" aria-checked="${!!activeMap[id]}" data-vs-rg-toggle="${activeSc}::${escapeHtml(id)}"></button>
          </div>
        `;
      };

      body += `
        <div class="snap-card snap-vs-regex-card" data-vs-rg-card="${activeSc}">
          <div class="snap-row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="snap-chip-strip snap-vs-rg-scope-strip" style="margin:0;">
              ${rgScopes.map(sc => {
                const c = scopeCounts[sc];
                const isSel = sc === activeSc;
                return `<button type="button" class="snap-chip ${isSel ? 'active' : ''}" data-vs-rg-scope="${sc}" aria-pressed="${isSel}">${scopeLabels[sc]} <span data-vs-rg-count="${sc}">${c.on}/${c.total}</span></button>`;
              }).join('')}
            </div>
            ${grouped && grouped.length ? `<button type="button" class="snap-btn compact" id="snap-vs-rg-fold-all">${grouped.some(g => {
              const ck = `${activeSc}:${g.id}`;
              const isCol = Object.prototype.hasOwnProperty.call(collapsedMap, ck) ? !!collapsedMap[ck] : !!g.collapsed;
              return !isCol;
            }) ? '全部折叠' : '全部展开'}</button>` : ''}
          </div>
          ${activeSc === 'character' ? `
            <div class="snap-row snap-vs-rg-char-bar">
              <span class="snap-note">角色正则来源：${charTitle ? escapeHtml(charTitle) : '未指定角色'}</span>
              <button type="button" class="snap-btn compact soft" id="snap-vs-rg-pick-char-btn">切换角色正则</button>
            </div>
          ` : ''}
          ${!scriptObjs.length ? `<div class="snap-vs-regex-empty">${activeSc === 'character' ? '当前方案未记录角色正则，可点击上方「切换角色正则」加载任意角色的正则' : '无记录'}</div>` : (
            grouped ? `
              <div class="snap-entry-list snap-regex-groups">
                ${grouped.map(group => {
                  const collapseKey = `${activeSc}:${group.id}`;
                  const collapsed = Object.prototype.hasOwnProperty.call(collapsedMap, collapseKey)
                    ? !!collapsedMap[collapseKey]
                    : !!group.collapsed;
                  const onCount = group.scripts.filter(s => !!activeMap[s.id]).length;
                  const allOn = group.scripts.length > 0 && onCount === group.scripts.length;
                  const partialOn = !allOn && onCount > 0 && onCount < group.scripts.length;
                  const ariaChecked = allOn ? 'true' : (partialOn ? 'mixed' : 'false');
                  const badgeCls = allOn ? 'accent' : (partialOn ? 'is-partial' : '');
                  const gid = escapeHtml(group.id);
                  return `
                    <section class="snap-group-box snap-preset-group-box ${collapsed ? 'is-collapsed' : ''}" data-vs-rg-group="${gid}">
                      <div class="snap-group-head">
                        <button type="button" class="snap-group-toggle" data-vs-rg-group-fold="${gid}" aria-expanded="${!collapsed}">
                          <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
                          <span class="snap-group-name">${escapeHtml(group.name)}</span>
                        </button>
                        <div class="snap-group-tools">
                          <span class="snap-badge ${badgeCls}" data-vs-rg-group-count="${gid}">${onCount}/${group.scripts.length}</span>
                          <button type="button" class="snap-switch ${partialOn ? 'is-partial' : ''}" role="switch" aria-label="${escapeHtml(group.name)}" aria-checked="${ariaChecked}" data-vs-rg-group-toggle="${activeSc}::${gid}"></button>
                        </div>
                      </div>
                      <div class="snap-group-items snap-preset-group-items">${collapsed ? '' : group.scripts.map(renderRgRow).join('')}</div>
                    </section>
                  `;
                }).join('')}
              </div>
            ` : `<div class="snap-entry-list">${scriptObjs.map(renderRgRow).join('')}</div>`
          )}
        </div>
      `;
    }
  } else if (curTab === 'api') {
    const apiOn = !!(snap.scope.api && snap.api);
    const maskedUrl = apiOn && snap.api.customUrl ? maskApiEndpoint(snap.api.customUrl) : '';
    const displayUrl = apiOn && snap.api.customUrl
      ? (d.revealApiUrl ? snap.api.customUrl : maskedUrl)
      : '';
    body += `
      <div class="snap-card snap-vs-api-card ${apiOn ? '' : 'is-dimmed'}">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">API 连接配置</div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含 API</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${apiOn}" data-vs-dim-toggle="api" aria-label="包含 API"></button>
          </label>
        </div>
        ${apiOn ? `
          ${renderApiKvListHtml(snap.api, {
            revealApiUrl: !!d.revealApiUrl,
            profileBtnId: 'snap-vs-api-profile-btn',
            profileTitle: '点击切换已保存的连接配置',
            urlToggleId: 'snap-vs-api-url-toggle',
          })}
        ` : '<div class="snap-note">当前方案不控制 API，应用时将保持酒馆现有连接不变。</div>'}
      </div>
    `;
  } else if (curTab === 'theme') {
    const themeOn = !!(snap.scope?.theme && snap.theme);
    const bgOn = !!(snap.scope?.background && snap.background);
    const themeName = String(snap.theme || '').trim();
    const bgName = extractBackgroundFilename(snap.background);
    const bgClean = bgName ? formatBackgroundDisplayName(bgName) : '';
    const bgUrls = bgName ? buildBackgroundThumbUrls(bgName) : { thumb: '', full: '' };
    const bgSrc = bgUrls.thumb || bgUrls.full;
    const tmInstalled = isThemeMgrInstalled();
    const tmConflict = (tmInstalled && themeOn && themeName)
      ? detectThemeMgrConflict(getCachedThemeMgrData(), {
          snapTheme: themeName,
          charId: snap.charId || state.charInfo?.id || '',
          charAvatar: snap.charAvatar || state.charInfo?.avatar || '',
          chatId: state.chatId || '',
        })
      : null;
    body += `
      <div class="snap-card ${themeOn ? '' : 'snap-vs-dim-off-card'}" id="snap-vs-theme-card">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">酒馆美化主题</div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含主题</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${themeOn}" data-vs-dim-toggle="theme" aria-label="包含主题"></button>
          </label>
        </div>
        <div class="snap-vs-theme-preview">
          <div class="snap-vs-theme-info">
            <div class="snap-vs-theme-name" title="${escapeHtml(themeName || '未设置')}">${escapeHtml(themeName || '未设置')}</div>
            <div class="snap-note">${themeOn ? '应用此方案时将自动切换至该酒馆主题' : '当前方案不控制主题，应用时保持酒馆现有主题不变'}</div>
          </div>
          <button type="button" class="snap-btn compact" data-vs-pick-theme="1">${themeName ? '更换主题' : '选择主题'}</button>
        </div>
        ${tmConflict ? `<div class="snap-vs-conflict-hint">美化管理器已对该${tmConflict.scope === 'chat' ? '聊天' : '角色'}绑定「${escapeHtml(tmConflict.boundTheme)}」，进卡时可能互相覆盖</div>` : ''}
      </div>
      <div class="snap-card ${bgOn ? '' : 'snap-vs-dim-off-card'}" id="snap-vs-bg-card">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">聊天背景</div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含背景</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${bgOn}" data-vs-dim-toggle="background" aria-label="包含背景"></button>
          </label>
        </div>
        <div class="snap-vs-theme-preview">
          ${bgSrc ? `<img class="snap-vs-bg-thumb" src="${escapeHtml(bgSrc)}" data-bg-fallback="${escapeHtml(bgUrls.full || '')}" alt="" loading="eager" decoding="async" />` : ''}
          <div class="snap-vs-theme-info">
            <div class="snap-vs-theme-name" title="${escapeHtml(bgClean || '未设置')}">${escapeHtml(bgClean || '未设置')}</div>
            <div class="snap-note">${bgOn ? '应用此方案时将自动切换至该聊天背景' : '当前方案不控制背景，应用时保持酒馆现有背景不变'}</div>
          </div>
          <button type="button" class="snap-btn compact" data-vs-pick-bg="1">${bgName ? '更换背景' : '选择背景'}</button>
        </div>
      </div>
    `;
  } else if (curTab === 'scripts') {
    const hsOn = !!(snap.scope?.helperScripts && snap.helperScripts);
    const liveCat = Host.isTavernHelperAvailable?.() ? (Host.listTavernHelperScripts?.() || { global: [], local: [] }) : { global: [], local: [] };
    body += `
      <div class="snap-card ${hsOn ? '' : 'snap-vs-dim-off-card'}">
        <div class="snap-vs-dim-head">
          <div class="snap-section-title">酒馆助手脚本</div>
          <label class="snap-vs-dim-toggle-label">
            <span>包含脚本</span>
            <button type="button" class="snap-switch" role="switch" aria-checked="${hsOn}" data-vs-dim-toggle="helperScripts" aria-label="包含酒馆助手脚本"></button>
          </label>
        </div>
        ${hsOn ? '' : '<div class="snap-note">当前方案不控制酒馆助手脚本开关，应用时将保持酒馆现有状态不变。</div>'}
      </div>
    `;
    if (hsOn) {
      const globalList = resolveHelperScriptDisplayList(snap.helperScripts.global || {}, snap.helperScripts.names?.global || {}, liveCat.global || []);
      const localList = resolveHelperScriptDisplayList(snap.helperScripts.local || {}, snap.helperScripts.names?.local || {}, liveCat.local || []);
      const hsCounts = { global: globalList.length, local: localList.length };
      if (!d.scriptScopeManual) {
        d.scriptScope = pickDefaultNonEmptyScope(hsCounts, ['global', 'local']);
      }
      const curHsScope = d.scriptScope === 'local' ? 'local' : 'global';
      const activeList = curHsScope === 'local' ? localList : globalList;
      const activeLabel = curHsScope === 'local' ? '角色 / 预设局部脚本' : '全局脚本';
      const folders = groupHelperScriptsByFolder(activeList);
      const onCnt = activeList.filter(x => x.enabled).length;
      const chip = (sc, lbl) => {
        const cnt = hsCounts[sc];
        const txt = cnt > 0 ? `${lbl} ${cnt}` : `${lbl} <span class="snap-scope-zero">0</span>`;
        return `<button type="button" class="snap-chip ${curHsScope === sc ? 'active' : ''} ${cnt === 0 ? 'is-zero' : ''}" data-vs-hs-scope="${sc}">${txt}</button>`;
      };
      body += `
        <div class="snap-chip-strip">
          ${chip('global', '全局')}
          ${chip('local', '局部')}
        </div>
        <div class="snap-card">
          <div class="snap-section-title"><span>${activeLabel}</span><span class="snap-badge" id="snap-vs-hs-total-badge">${onCnt}/${activeList.length}</span></div>
          ${renderHelperScriptsFolderListHtml(folders, {
            scope: curHsScope,
            foldMap: d.foldMap,
            keyPrefix: 'hs',
            entryPrefix: 'vs-hs',
            foldAttr: 'data-vs-hsg-fold',
            countAttr: 'data-vs-hsg-count',
            toggleAttr: 'data-vs-hs-toggle',
            showDeleted: true,
            emptyText: '无记录',
          })}
        </div>
      `;
    }
  }

  shell.elSubBody.innerHTML = body;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-vs-save-as-btn">${ICONS.copy}<span>另存为新方案</span></button>
    <button type="button" class="snap-btn" id="snap-vs-save-btn" ${d.dirty ? '' : 'disabled'}>${ICONS.save}<span>保存到方案</span></button>
    <button type="button" class="snap-btn primary" id="snap-vs-apply-btn">${ICONS.play}<span>应用方案</span></button>
  `;

  if (typeof requestAnimationFrame === 'function') {
    const instant = !!d._instantTabCenter;
    d._instantTabCenter = false;
    const jumpManifestId = curTab === 'overview' ? String(d._jumpManifestId || '') : '';
    if (jumpManifestId) d._jumpManifestId = '';
    requestAnimationFrame(() => {
      const tabBar = shell.elSubBody?.querySelector?.('.snap-sub-tabs');
      if (tabBar) {
        const activeTab = tabBar.querySelector('.snap-chip.active');
        if (activeTab) centerActiveHorizontalTab(tabBar, activeTab, { instant });
        const syncEnd = () => {
          const maxSc = Math.max(0, (tabBar.scrollWidth || 0) - (tabBar.clientWidth || 0));
          tabBar.classList.toggle('is-at-end', maxSc <= 2 || tabBar.scrollLeft >= maxSc - 2);
        };
        tabBar.addEventListener('scroll', syncEnd, { passive: true });
        syncEnd();
      }
      if (jumpManifestId && shell.elSubBody) {
        const targetRow = shell.elSubBody.querySelector(`[data-vs-manifest-id="${jumpManifestId}"]`);
        if (targetRow) {
          const nextTop = Math.max(0, (targetRow.offsetTop || 0) - 24);
          if (typeof shell.elSubBody.scrollTo === 'function') {
            shell.elSubBody.scrollTo({ top: nextTop, behavior: 'smooth' });
          } else {
            shell.elSubBody.scrollTop = nextTop;
          }
          targetRow.classList.add('is-jump-highlight');
          setTimeout(() => targetRow.classList.remove('is-jump-highlight'), 1000);
        }
      }
    });
  }
}

export function renderCharDiffSubpage(shell, state, d) {
  const saved = Array.isArray(state.store.charVersions?.[d.charId]) ? state.store.charVersions[d.charId] : [];
  const liveDet = (typeof state.getCharacterDetails === 'function' ? state.getCharacterDetails(d.charId) : Host.getCharacterDetails?.(d.charId)) || {};
  const list = [{ id: '__live__', name: '当前生效设定', description: liveDet.description || '', personality: liveDet.personality || '', scenario: liveDet.scenario || '', system_prompt: liveDet.system_prompt || '', post_history_instructions: liveDet.post_history_instructions || '' }, ...saved];
  const left = list.find(v => v.id === d.leftId) || saved[0] || list[0] || null;
  const right = list.find(v => v.id === d.rightId) || list[0] || left;
  shell.elSubHead.innerHTML = subHeadHtml('角色版本对比');
  if (!saved.length || !left || !right) {
    shell.elSubBody.innerHTML = '<div class="snap-empty">至少需要 1 个历史版本才能对比</div>';
    shell.elSubFoot.hidden = true;
    return;
  }
  const fields = diffCharVersionFields(left, right);
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-row">
        <select class="snap-select" id="snap-cd-left" style="flex:1;">${list.map(v => `<option value="${escapeHtml(v.id)}" ${v.id === left.id ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}</select>
        <span style="color:var(--snap-muted);">→</span>
        <select class="snap-select" id="snap-cd-right" style="flex:1;">${list.map(v => `<option value="${escapeHtml(v.id)}" ${v.id === right.id ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}</select>
      </div>
    </div>
    ${fields.map(f => `
      <div class="snap-card">
        <div class="snap-section-title"><span>${escapeHtml(f.label)}</span><span class="snap-badge ${f.changed ? 'warn' : ''}">${f.changed ? '有差异' : '一致'}</span></div>
        ${f.changed ? `
          <div class="snap-diff-box">${f.lines.slice(0, 120).map(ln => `<div class="snap-diff-line is-${ln.type}">${escapeHtml((ln.type === 'add' ? '+ ' : (ln.type === 'del' ? '- ' : '  ')) + ln.text)}</div>`).join('')}</div>
        ` : '<div class="snap-note">两版本此项完全相同</div>'}
      </div>
    `).join('')}
  `;
  shell.elSubFoot.hidden = true;
  shell.elSubFoot.innerHTML = '';
}

// =========================
// 2. Save Snapshot (saveSnapshot)
// =========================

function computeSaveSnapshotWbModel(state, d) {
  const org = getEffectiveOrganizerSettings(state.store?.settings?.ecosystem);
  const displayMode = getWorldbookDisplayMode();
  const charNameMap = buildCombinedCharNameMap(org);
  const mountedBooks = [
    ...(state.globalWorldbooks || []),
    state.charWorldbooks?.primary,
    ...(state.charWorldbooks?.additional || []),
    state.chatWorldbook,
    state.currentPersona?.lorebook,
  ].filter(Boolean);
  return buildSaveSnapshotWorldbookGroups({
    worldbooks: state.worldbooks || [],
    mountedBooks,
    charNameMap,
    globalBooks: state.globalWorldbooks || [],
    pinnedBooks: [...new Set([...(state.store.settings.pinnedWorldbooks || []), ...(Array.isArray(org?.pinnedBooks) ? org.pinnedBooks : [])])],
    organizerSettings: org,
    displayMode,
    search: d.bookQuery || '',
    filter: d.bookFilter || '',
  });
}

function buildSaveSnapshotBookListHtml(state, d) {
  const model = computeSaveSnapshotWbModel(state, d);
  const selected = new Set(d.selectedBooks || []);
  const openMap = d.bookGroupOpen && typeof d.bookGroupOpen === 'object' ? d.bookGroupOpen : (d.bookGroupOpen = { __mounted__: true });
  const groupPages = d.bookGroupPages && typeof d.bookGroupPages === 'object' ? d.bookGroupPages : (d.bookGroupPages = {});
  const expandedBooks = d.expandedWbBooks instanceof Set ? d.expandedWbBooks : new Set();
  const autoExpandAll = !!(d.bookQuery && d.bookQuery.trim()) || !!d.bookFilter;

  if (!model.sections.length) {
    return '<div class="snap-note" style="padding:8px 4px;">没有匹配的世界书</div>';
  }

  const cache = state?.bookEntriesCache;
  return model.sections.map(sec => {
    const gid = escapeHtml(sec.id);
    const hasExplicit = Object.prototype.hasOwnProperty.call(openMap, sec.id);
    const isExpanded = hasExplicit ? !!openMap[sec.id] : (autoExpandAll || sec.id === '__mounted__');
    let itemsHtml = '';
    if (isExpanded) {
      const paged = paginateList(sec.items, groupPages[sec.id] || 1, getEffectivePageSize(state));
      groupPages[sec.id] = paged.page;
      itemsHtml = `
      <div class="snap-group-items">
        ${paged.items.map(item => {
          const bkEsc = escapeHtml(item.name);
          const entries = cache?.get?.(item.name);
          const hasEntries = Array.isArray(entries);
          const bookOv = d.bookEntryOverrides?.[item.name] || null;
          const isEntryOn = e => (bookOv && Object.prototype.hasOwnProperty.call(bookOv, String(e.uid)))
            ? !!bookOv[String(e.uid)]
            : e.enabled !== false;
          const onCount = hasEntries ? entries.filter(isEntryOn).length : 0;
          const totalCount = hasEntries ? entries.length : 0;
          const isBookExp = expandedBooks.has(item.name);
          const countSub = hasEntries ? `已开 ${onCount}/${totalCount}` : '';
          const subLine = [item.display.subtitle, countSub].filter(Boolean).join(' · ');
          const btnLabel = isBookExp ? '收起' : '条目';
          const limitRaw = d.bookEntryLimits?.[item.name];
          const entryLimit = limitRaw === 'all' ? totalCount : (Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 60);
          const visibleEntries = hasEntries ? entries.slice(0, entryLimit) : [];
          const remainingCount = hasEntries ? Math.max(0, totalCount - visibleEntries.length) : 0;
          return `
            <div class="snap-ss-wb-entry-wrap ${isBookExp ? 'is-expanded' : ''}" data-ss-wb-book-wrap="${bkEsc}">
              <div class="snap-ss-wb-row">
                <label class="snap-ss-wb-check" title="勾选收录此世界书">
                  <input type="checkbox" data-ss-book="${bkEsc}" ${selected.has(item.name) ? 'checked' : ''} />
                </label>
                <button type="button" class="snap-ss-wb-copy" data-ss-wb-expand="${bkEsc}" aria-expanded="${isBookExp}" title="点击展开或收起此书条目">
                  <strong title="${escapeHtml(item.display.primary)}">${escapeHtml(item.display.primary)}</strong>
                  ${subLine ? `<small class="snap-ss-wb-sub" title="${escapeHtml(subLine)}">${escapeHtml(subLine)}</small>` : ''}
                </button>
                <button type="button" class="snap-ss-wb-expand ${isBookExp ? 'is-open' : ''}" data-ss-wb-expand="${bkEsc}" aria-expanded="${isBookExp}" title="展开预览或微调此书条目开关">
                  <span class="snap-ss-wb-count">${btnLabel}</span>
                  <span class="snap-ss-wb-expand-chev" aria-hidden="true">${ICONS.chevron}</span>
                </button>
              </div>
              ${isBookExp ? `
                <div class="snap-ss-wb-entries">
                  ${hasEntries ? (entries.length ? `
                    <div class="snap-row" style="justify-content:space-between;align-items:center;padding:4px 2px 6px;gap:6px;">
                      <span class="snap-note">仅调整本次保存草稿，不修改酒馆原书</span>
                      <div class="snap-row" style="gap:6px;">
                        <button type="button" class="snap-btn compact" data-ss-wb-book-batch="on" data-ss-wb-book="${bkEsc}">全开</button>
                        <button type="button" class="snap-btn compact" data-ss-wb-book-batch="off" data-ss-wb-book="${bkEsc}">全关</button>
                      </div>
                    </div>
                    ${visibleEntries.map(e => `
                      <div class="snap-ss-wb-entry">
                        <div class="snap-ss-wb-entry-copy">
                          <strong title="${escapeHtml(e.name || `条目 ${e.uid}`)}">${escapeHtml(e.name || `条目 ${e.uid}`)}</strong>
                          ${e.content ? `<small>${escapeHtml(String(e.content).replace(/\s+/g, ' ').slice(0, 48))}</small>` : ''}
                        </div>
                        <button type="button" class="snap-switch" role="switch" aria-checked="${isEntryOn(e)}" data-ss-wb-entry-book="${bkEsc}" data-ss-wb-entry-uid="${escapeHtml(String(e.uid))}" aria-label="切换 ${escapeHtml(e.name || `条目 ${e.uid}`)}"></button>
                      </div>
                    `).join('')}
                    ${remainingCount > 0 ? `
                      <div class="snap-row" style="justify-content:center;gap:8px;padding:8px 0 4px;">
                        <button type="button" class="snap-btn compact soft" data-ss-wb-more="${bkEsc}">显示更多（剩余 ${remainingCount} 条）</button>
                        <button type="button" class="snap-btn compact" data-ss-wb-more-all="${bkEsc}">全部展开</button>
                      </div>
                    ` : ''}
                  ` : '<div class="snap-note">此世界书暂无条目</div>') : '<div class="snap-note">正在加载条目…</div>'}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
        ${paged.totalPages > 1 ? renderPaginationBar({
          key: `ss-wb-grp::${sec.id}`,
          page: paged.page,
          totalPages: paged.totalPages,
          totalItems: paged.totalItems, showPageSize: true,
        }) : ''}
      </div>
      `;
    }
    return `
      <div class="snap-group-box snap-preset-group-box ${isExpanded ? '' : 'is-collapsed'}" data-ss-wb-group="${gid}">
        <div class="snap-group-head">
          <button type="button" class="snap-group-toggle" data-ss-wb-group-fold="${gid}" aria-expanded="${isExpanded}">
            <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
            <span class="snap-group-name">${escapeHtml(sec.name)}</span>
          </button>
          <span class="snap-badge">${sec.items.length}</span>
        </div>
        ${itemsHtml}
      </div>
    `;
  }).join('');
}

export function renderSaveSnapshotBookList(shell, state, d) {
  const listEl = shell.shadow?.getElementById?.('snap-ss-book-list');
  if (!listEl) return;
  if (d._scrollBookTop) {
    d._scrollBookTop = false;
    listEl.innerHTML = buildSaveSnapshotBookListHtml(state, d);
    listEl.scrollTop = 0;
    return;
  }
  withPreservedScroll(shell.elSubpage, () => {
    listEl.innerHTML = buildSaveSnapshotBookListHtml(state, d);
  });
}

function buildSceneTagStripHtml(state, d) {
  const customTags = Array.isArray(state.store?.settings?.customSceneTags) ? state.store.settings.customSceneTags : [];
  const routeSplit = splitSnapshotRoute(d.name || '', customTags);
  const defaultChips = SNAPSHOT_ROUTES.map(rt => (
    `<button type="button" class="snap-micro-chip ${routeSplit.route === rt ? 'active' : ''}" data-ss-route="${escapeHtml(rt)}">${escapeHtml(rt)}</button>`
  ));
  const customChips = customTags.map(rt => (
    `<span class="snap-micro-chip-wrap ${routeSplit.route === rt ? 'active' : ''}">`
    + `<button type="button" class="snap-micro-chip ${routeSplit.route === rt ? 'active' : ''}" data-ss-route="${escapeHtml(rt)}">${escapeHtml(rt)}</button>`
    + `<button type="button" class="snap-micro-chip-del" data-ss-del-scene-tag="${escapeHtml(rt)}" aria-label="删除标签 ${escapeHtml(rt)}" title="删除自定义标签">×</button>`
    + `</span>`
  ));
  const addHtml = d.addingSceneTag
    ? `<span class="snap-ss-scene-add-box">`
      + `<input type="text" class="snap-input snap-ss-scene-input" id="snap-ss-new-scene-input" maxlength="16" spellcheck="false" placeholder="新标签名…" />`
      + `<button type="button" class="snap-micro-chip active" id="snap-ss-new-scene-ok">添加</button>`
      + `<button type="button" class="snap-micro-chip" id="snap-ss-new-scene-cancel">取消</button>`
      + `</span>`
    : `<button type="button" class="snap-micro-chip snap-micro-add" id="snap-ss-add-scene-btn" title="添加自定义快捷场景标签" aria-label="添加自定义场景标签">+</button>`;
  return [...defaultChips, ...customChips, addHtml].join('');
}

export function renderSaveSnapshotSceneTags(shell, state, d) {
  const stripEl = shell.shadow?.getElementById?.('snap-ss-scene-strip');
  if (!stripEl) return;
  stripEl.innerHTML = buildSceneTagStripHtml(state, d);
}

const SCOPE_ITEMS = [
  ['charVersion', '角色设定', 'edit'],
  ['persona', '用户人设', 'user'],
  ['charWorldbooks', '角色世界书', 'book'],
  ['globalWorldbooks', '全局世界书', 'globe'],
  ['preset', '预设开关', 'layers'],
  ['reasoning', '推理格式', 'spark'],
  ['api', 'API 配置', 'cpu'],
  ['regex', '正则开关', 'code'],
  ['theme', '酒馆主题', 'palette'],
  ['background', '酒馆背景', 'image'],
];

export function buildScopeTileSubtitle(state, d, key) {
  const sc = d?.scope || {};
  const liveThemeName = String(state?.currentHostTheme || '').trim();
  const liveBgName = String(state?.currentBackground?.name || '').trim();
  const selectedArr = Array.isArray(d?.selectedBooks) ? d.selectedBooks : [];
  const charBookSet = new Set([
    state?.charWorldbooks?.primary,
    ...(Array.isArray(state?.charWorldbooks?.additional) ? state.charWorldbooks.additional : []),
    state?.chatWorldbook,
  ].filter(Boolean));
  const globalBookSet = new Set(Array.isArray(state?.globalWorldbooks) ? state.globalWorldbooks.filter(Boolean) : []);

  switch (key) {
    case 'charVersion': {
      const name = String(state?.charInfo?.name || '').trim();
      return { text: name || '未选择角色', title: name || '未选择角色', action: '' };
    }
    case 'persona': {
      const name = String(state?.currentPersona?.name || '').trim();
      if (!name) return { text: '未选择人设', title: '未选择人设', action: '' };
      const hasBook = !!String(state?.currentPersona?.lorebook || '').trim();
      const txt = `${name} · 含描述${hasBook ? '+书' : ''}`;
      return { text: txt, title: txt, action: '' };
    }
    case 'charWorldbooks': {
      const n = selectedArr.filter(bk => charBookSet.has(bk)).length;
      const txt = n > 0 ? `已选 ${n} 本` : '当前未挂载';
      return { text: txt, title: txt, action: '' };
    }
    case 'globalWorldbooks': {
      const n = selectedArr.filter(bk => globalBookSet.has(bk)).length;
      const txt = `已选 ${n} 本`;
      return { text: txt, title: txt, action: '' };
    }
    case 'preset': {
      const name = String(state?.loadedPresetName || '').trim();
      return { text: name || '未加载预设', title: name || '未加载预设', action: '' };
    }
    case 'reasoning': {
      const name = String(state?.reasoningTemplate || state?.currentReasoning?.name || '').trim();
      return { text: name || '默认', title: name || '默认', action: '' };
    }
    case 'api': {
      const label = String(state?.currentApi?.model || state?.currentApi?.profileName || '').trim();
      return { text: label || '默认连接', title: label || '默认连接', action: '' };
    }
    case 'regex': {
      const onCount = Array.isArray(state?.regexList) ? state.regexList.filter(r => r?.enabled).length : 0;
      const txt = `${onCount} 条已开`;
      return { text: txt, title: txt, action: '' };
    }
    case 'theme': {
      if (sc.theme) {
        const name = String(d?.theme || liveThemeName || '当前主题').trim();
        return { text: `${name} · 更换`, title: name, action: 'theme' };
      }
      return { text: '未收录', title: '点击选择酒馆主题并自动勾选', action: 'theme' };
    }
    case 'background': {
      if (sc.background) {
        const name = String(d?.background?.name || liveBgName || '当前背景').trim();
        return { text: `${name} · 更换`, title: name, action: 'background' };
      }
      return { text: '未收录', title: '点击选择酒馆背景并自动勾选', action: 'background' };
    }
    case 'helperScripts': {
      const src = (d?.helperScriptsDraft && typeof d.helperScriptsDraft === 'object')
        ? d.helperScriptsDraft
        : (Host.isTavernHelperAvailable?.() ? (Host.listTavernHelperScripts?.() || { global: [], local: [] }) : { global: [], local: [] });
      const cnt = countHelperScripts(src);
      const baseTxt = cnt.total > 0 ? `${cnt.on}/${cnt.total} 已开` : `${cnt.on} 个已开`;
      if (sc.helperScripts) {
        return { text: `${baseTxt} · 调整`, title: `酒馆助手脚本：${baseTxt}，点击展开微调`, action: 'helperScripts' };
      }
      return { text: baseTxt, title: `酒馆助手脚本：${baseTxt}`, action: '' };
    }
    case 'avatars': {
      const hasChar = !!d?.avatars?.char;
      const hasUser = !!d?.avatars?.user;
      if (hasChar || hasUser) {
        const slots = [hasChar ? '角色' : '', hasUser ? 'User' : ''].filter(Boolean).join('/');
        const txt = `已设${slots} · 修改`;
        return { text: txt, title: txt, action: 'avatars' };
      }
      if (sc.avatars) {
        return { text: '上传头像', title: '点击设置角色或 User 专属头像', action: 'avatars' };
      }
      return { text: '不覆盖原卡面', title: '点击设置专属临时头像', action: 'avatars' };
    }
    default:
      return { text: '', title: '', action: '' };
  }
}

function buildSaveSnapshotHelperScriptsListHtml(d) {
  const draft = (d?.helperScriptsDraft && typeof d.helperScriptsDraft === 'object')
    ? d.helperScriptsDraft
    : { global: [], local: [] };
  const hasGlobal = Array.isArray(draft.global) && draft.global.length > 0;
  const hasLocal = Array.isArray(draft.local) && draft.local.length > 0;
  const activeScope = d.hsScope === 'local' && hasLocal ? 'local' : (hasGlobal ? 'global' : (hasLocal ? 'local' : 'global'));
  const rawList = Array.isArray(draft[activeScope]) ? draft[activeScope] : [];
  const q = String(d.hsQuery || '').trim().toLowerCase();
  const filtered = q
    ? rawList.filter(it => `${it.name || ''} ${it.folderName || ''}`.toLowerCase().includes(q))
    : rawList;
  if (!filtered.length) {
    return `<div class="snap-note" style="padding:8px 4px;">${rawList.length ? '没有匹配的脚本' : '当前分类暂无脚本'}</div>`;
  }
  const folders = groupHelperScriptsByFolder(filtered);
  const showFolderHeaders = folders.length > 1 || (folders.length === 1 && folders[0].id !== '__ungrouped__');
  const renderItem = item => `
    <div class="snap-entry-row ${item.enabled ? 'is-on' : ''}" data-ss-hs-row="${activeScope}::${escapeHtml(item.id)}">
      <div class="snap-entry-text"><div class="snap-entry-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div></div>
      <button type="button" class="snap-switch" role="switch" aria-checked="${!!item.enabled}" data-ss-hs-toggle="${activeScope}::${escapeHtml(item.id)}" aria-label="切换 ${escapeHtml(item.name)}"></button>
    </div>
  `;
  if (!showFolderHeaders) {
    return `<div class="snap-entry-list">${filtered.map(renderItem).join('')}</div>`;
  }
  return folders.map(folder => `
    <div class="snap-group-box" data-ss-hs-folder="${escapeHtml(folder.id)}">
      <div class="snap-group-head">
        <span class="snap-group-name">${escapeHtml(folder.name)}</span>
        <span class="snap-badge">${folder.items.filter(x => x.enabled).length}/${folder.items.length}</span>
      </div>
      <div class="snap-group-items">${folder.items.map(renderItem).join('')}</div>
    </div>
  `).join('');
}

export function renderSaveSnapshotHelperScriptsList(shell, state, d) {
  const listEl = shell.shadow?.getElementById?.('snap-ss-hs-list');
  if (!listEl) return;
  withPreservedScroll(shell.elSubpage, () => {
    listEl.innerHTML = buildSaveSnapshotHelperScriptsListHtml(d);
  });
}

export function renderSaveSnapshotSubpage(shell, state, d) {
  shell.elSubHead.innerHTML = subHeadHtml('保存新方案');
  const customTags = Array.isArray(state.store?.settings?.customSceneTags) ? state.store.settings.customSceneTags : [];
  const routeSplit = splitSnapshotRoute(d.name || '', customTags);
  const suggested = suggestSnapshotNames({
    charName: state.charInfo?.name,
    personaName: state.currentPersona?.name,
    presetName: state.loadedPresetName,
    group: d.group,
    existingNames: state.store.snapshots.map(s => s.name),
  });
  const names = suggested.suggestions.filter(name => normalizeText(name) !== normalizeText(routeSplit.base));
  const quickGroups = collectQuickSnapshotGroups(state.store.snapshots, state.charInfo?.name || '');
  const selected = new Set(d.selectedBooks || []);
  const scopeEntries = [
    ...SCOPE_ITEMS,
    ...(Host.isTavernHelperAvailable?.() ? [['helperScripts', '酒馆助手脚本', 'code']] : []),
    ['avatars', '专属头像', 'camera'],
  ];
  const anyWbScope = !!(d.scope.charWorldbooks || d.scope.globalWorldbooks);
  const wbModel = anyWbScope ? computeSaveSnapshotWbModel(state, d) : null;
  const wbFilter = d.bookFilter || '';
  const wbFilters = wbModel ? [
    ['', `全部 ${wbModel.counts.all}`],
    ['__mounted__', `已挂载 ${wbModel.counts.__mounted__}`],
    ['__character__', `角色 ${wbModel.counts.__character__}`],
    ['__global__', `全局 ${wbModel.counts.__global__}`],
    ['__favorites__', `收藏 ${wbModel.counts.__favorites__}`],
    ['__other__', `其他 ${wbModel.counts.__other__}`],
  ].filter(([id], idx) => idx === 0 || wbModel.counts[id] > 0) : [];
  const inCharChat = !!state.charInfo?.id;
  const bindMode = d.bindMode === 'char' || d.bindMode === 'chat' ? d.bindMode : 'none';
  const charShortName = String(state.charInfo?.name || '').trim();
  const charBtnLabel = charShortName
    ? (charShortName.length > 6 ? `角色(${charShortName.slice(0, 6)}…)` : `角色(${charShortName})`)
    : '当前角色';
  const hasChatId = !!state.chatId;

  const body = `
    <div class="snap-card">
      <label class="snap-field">
        <span>方案名称</span>
        <input type="text" class="snap-input" id="snap-ss-name" spellcheck="false" value="${escapeHtml(d.name || '')}" placeholder="方案名（选填，留空自动命名）" />
      </label>
      ${names.length ? `
        <div class="snap-ss-section">
          <span class="snap-ss-caption">快速组合</span>
          <div class="snap-chip-strip snap-name-suggestions">
            ${names.map(n => `<button type="button" class="snap-chip" title="${escapeHtml(n)}" data-ss-fill-name="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="snap-ss-section">
        <span class="snap-ss-caption">快捷场景标签</span>
        <div class="snap-chip-strip snap-micro-strip" id="snap-ss-scene-strip">
          ${buildSceneTagStripHtml(state, d)}
        </div>
      </div>
      <label class="snap-field">
        <span>分组</span>
        <input type="text" class="snap-input" id="snap-ss-group" spellcheck="false" value="${escapeHtml(d.group || '')}" placeholder="输入或选择分组" />
      </label>
      ${quickGroups.length ? `
        <div class="snap-chip-strip snap-micro-strip snap-ss-group-picks" id="snap-ss-group-picks">
          ${quickGroups.map(g => `<button type="button" class="snap-micro-chip ${d.group === g ? 'active' : ''}" data-ss-pick-group="${escapeHtml(g)}" title="填入分组：${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
        </div>
      ` : ''}
      <label class="snap-field">
        <span>备注</span>
        <input type="text" class="snap-input" id="snap-ss-note" spellcheck="false" value="${escapeHtml(d.note || '')}" placeholder="添加备注..." />
      </label>
    </div>

    ${inCharChat ? `
      <div class="snap-card" id="snap-ss-bind-card">
        <div class="snap-field">
          <span>自动关联</span>
          <div class="snap-seg" data-seg-id="保存后自动关联" role="radiogroup" aria-label="保存后自动关联">
            <button type="button" data-ss-bind-mode="none" class="${bindMode === 'none' ? 'active' : ''}" aria-pressed="${bindMode === 'none'}">不绑定</button>
            <button type="button" data-ss-bind-mode="char" class="${bindMode === 'char' ? 'active' : ''}" aria-pressed="${bindMode === 'char'}" title="关联到当前角色：${escapeHtml(charShortName)}">${escapeHtml(charBtnLabel)}</button>
            <button type="button" data-ss-bind-mode="chat" class="${bindMode === 'chat' ? 'active' : ''}" aria-pressed="${bindMode === 'chat'}" ${hasChatId ? '' : 'disabled'} title="${hasChatId ? '关联到当前聊天档' : '当前无活跃聊天'}">当前聊天</button>
          </div>
        </div>
      </div>
    ` : ''}

    <div class="snap-card">
      <div class="snap-section-title">包含内容</div>
      <div class="snap-scope-grid">
        ${scopeEntries.map(([k, lbl, iconKey]) => {
          const checked = !!d.scope[k];
          const sub = buildScopeTileSubtitle(state, d, k);
          const subHtml = sub.action
            ? `<button type="button" class="snap-scope-sub snap-scope-sub-btn" data-ss-tile-action="${sub.action}" title="${escapeHtml(sub.title)}">${escapeHtml(sub.text)}${ICONS.chevronRight}</button>`
            : `<span class="snap-scope-sub" title="${escapeHtml(sub.title)}">${escapeHtml(sub.text)}</span>`;
          return `
            <label class="snap-scope-tile ${checked ? 'is-checked' : ''}">
              <input type="checkbox" class="snap-sr-only" data-ss-scope="${k}" ${checked ? 'checked' : ''} />
              <span class="snap-scope-icon" aria-hidden="true">${ICONS[iconKey] || ICONS.layers}</span>
              <span class="snap-scope-text">
                <span class="snap-scope-label" title="${escapeHtml(lbl)}">${escapeHtml(lbl)}</span>
                ${subHtml}
              </span>
              <span class="snap-scope-check" aria-hidden="true">${ICONS.check}</span>
            </label>
          `;
        }).join('')}
      </div>
    </div>

    ${anyWbScope ? `
      <div class="snap-card">
        <div class="snap-section-title">
          <span>收录世界书条目开关</span>
          <span class="snap-badge accent" id="snap-ss-book-count">已选 ${selected.size}</span>
        </div>
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-ss-book-search" spellcheck="false" placeholder="筛选世界书或角色名…" value="${escapeHtml(d.bookQuery || '')}" />
        </div>
        <div class="snap-row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <div class="snap-chip-strip snap-bp-filters" style="margin:0;flex:1;min-width:0;">
            ${wbFilters.map(([fid, flbl]) => `<button type="button" class="snap-chip ${wbFilter === fid ? 'active' : ''}" data-ss-book-filter="${escapeHtml(fid)}">${escapeHtml(flbl)}</button>`).join('')}
          </div>
          <button type="button" class="snap-btn compact" id="snap-ss-wb-collapse-all">全部折叠</button>
        </div>
        <div class="snap-ss-wb-list" id="snap-ss-book-list">
          ${buildSaveSnapshotBookListHtml(state, d)}
        </div>
      </div>
    ` : ''}

    ${(d.scope.helperScripts && Host.isTavernHelperAvailable?.()) ? (() => {
      const hsDraft = (d.helperScriptsDraft && typeof d.helperScriptsDraft === 'object')
        ? d.helperScriptsDraft
        : { global: [], local: [] };
      const hsCnt = countHelperScripts(hsDraft);
      const hasBoth = hsCnt.globalTotal > 0 && hsCnt.localTotal > 0;
      const curHsScope = d.hsScope === 'local' && hsCnt.localTotal > 0 ? 'local' : (hsCnt.globalTotal > 0 ? 'global' : (hsCnt.localTotal > 0 ? 'local' : 'global'));
      const isOpen = !!d.hsPanelOpen;
      return `
        <div class="snap-card" id="snap-ss-hs-card">
          <div class="snap-group-head" style="padding:0;">
            <button type="button" class="snap-group-toggle" data-ss-hs-fold="1" aria-expanded="${isOpen}" style="flex:1;min-width:0;">
              <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
              <span class="snap-group-name">酒馆助手脚本开关</span>
              <span class="snap-badge accent" id="snap-ss-hs-count">已开 ${hsCnt.on}/${hsCnt.total}</span>
            </button>
          </div>
          ${isOpen ? `
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
              <div class="snap-note">仅调整本次保存草稿，不修改当前酒馆脚本状态</div>
              ${hasBoth ? `
                <div class="snap-seg" data-seg-id="保存脚本分类" role="radiogroup" aria-label="酒馆助手脚本分类">
                  <button type="button" data-ss-hs-scope="global" class="${curHsScope === 'global' ? 'active' : ''}" aria-pressed="${curHsScope === 'global'}">全局脚本 (${hsCnt.globalOn}/${hsCnt.globalTotal})</button>
                  <button type="button" data-ss-hs-scope="local" class="${curHsScope === 'local' ? 'active' : ''}" aria-pressed="${curHsScope === 'local'}">角色与预设脚本 (${hsCnt.localOn}/${hsCnt.localTotal})</button>
                </div>
              ` : ''}
              <div class="snap-row" style="gap:6px;align-items:center;">
                <div class="snap-input-wrap" style="flex:1;min-width:0;">
                  ${ICONS.search}
                  <input type="text" id="snap-ss-hs-search" spellcheck="false" placeholder="搜索脚本名…" value="${escapeHtml(d.hsQuery || '')}" />
                </div>
                <button type="button" class="snap-btn compact" data-ss-hs-batch="on">全开</button>
                <button type="button" class="snap-btn compact" data-ss-hs-batch="off">全关</button>
              </div>
              <div id="snap-ss-hs-list">${buildSaveSnapshotHelperScriptsListHtml(d)}</div>
            </div>
          ` : ''}
        </div>
      `;
    })() : ''}
  `;

  shell.elSubBody.innerHTML = body;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn primary" id="snap-ss-confirm-btn">${ICONS.save}<span>确认保存</span></button>
  `;
}

// =========================
// 3. Edit Snapshot Metadata (editSnapshotMeta)
// =========================

export function renderEditSnapshotMetaSubpage(shell, state, d) {
  const quickGroups = collectQuickSnapshotGroups(state?.store?.snapshots || [], state?.charInfo?.name || '');
  const curGroup = String(d.group || '').trim();
  shell.elSubHead.innerHTML = subHeadHtml('编辑方案信息');
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <label class="snap-field"><span>方案名称</span><input type="text" class="snap-input" id="snap-em-name" spellcheck="false" value="${escapeHtml(d.name || '')}" /></label>
      <label class="snap-field"><span>分组</span><input type="text" class="snap-input" id="snap-em-group" spellcheck="false" placeholder="输入或选择分组" value="${escapeHtml(d.group || '')}" /></label>
      ${quickGroups.length ? `
        <div class="snap-chip-strip snap-micro-strip snap-ss-group-picks" role="group" aria-label="已有分组">
          ${quickGroups.map(g => `<button type="button" class="snap-chip snap-micro-chip ${curGroup === g ? 'active' : ''}" data-em-pick-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
        </div>
      ` : ''}
      <label class="snap-field"><span>备注</span><input type="text" class="snap-input" id="snap-em-note" spellcheck="false" value="${escapeHtml(d.note || '')}" /></label>
    </div>
    <div class="snap-card">
      <div class="snap-section-title">保留内容</div>
      ${[
        ['persona', 'User 人设', !!d.snapshot.persona],
        ['worldbooks', '世界书', !!d.snapshot.worldbooks],
        ['preset', '预设', !!d.snapshot.preset],
        ['regex', '正则', !!d.snapshot.regex],
        ['api', 'API 配置', !!d.snapshot.api],
        ['reasoning', '推理格式', !!d.snapshot.reasoning],
        ['theme', '酒馆主题美化', !!d.snapshot.theme],
        ['background', '酒馆背景', !!d.snapshot.background],
      ].filter(([, , hasData]) => hasData).map(([k, lbl]) => `
        <label class="snap-check-item">
          <input type="checkbox" data-em-scope="${k}" ${d.scope[k] ? 'checked' : ''} />
          <span>${lbl}</span>
        </label>
      `).join('')}
    </div>
  `;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn primary" id="snap-em-save-btn">保存更改</button>
  `;
}

// =========================
// 4. Remote Binding (bindSnapshot)
// =========================

function getBindCharItems(state) {
  const chars = Host.listAllCharacters();
  return buildCharacterSelectorItems(chars, state.store.charMeta, {
    bindings: state.store.bindings,
    snapshots: state.store.snapshots,
    activeCharId: state.charInfo?.id || '',
  });
}

function buildBindSnapshotCharListHtml(state, d) {
  const snap = d.snapshot;
  const allItems = getBindCharItems(state);
  const filtered = filterSelectorItems(allItems, {
    query: d.charQuery || '',
    tag: d.charTag || '',
  });
  if (!filtered.length) return '<div class="snap-note" style="padding:8px 4px;">未找到匹配的角色</div>';
  const paged = paginateList(filtered, d.charPage || 1, getEffectivePageSize(state));
  d.charPage = paged.page;
  return paged.items.map(c => {
    const isMine = state.store.bindings.characters[c.id] === snap.id;
    const badges = (c.badges || []).map(b => `<span class="snap-badge ${b.tone || ''}">${escapeHtml(b.label)}</span>`).join('');
    const tagBadges = (c.tags || []).slice(0, 2).map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('');
    return `
      <div class="snap-bind-char-row ${isMine ? 'is-bound' : ''}">
        <span class="snap-selector-avatar" aria-hidden="true">
          ${escapeHtml(c.initial)}
          ${c.avatarUrl ? `<img class="snap-thumb-img" src="${escapeHtml(c.avatarUrl)}" alt="" loading="eager" decoding="async" />` : ''}
        </span>
        <div class="snap-bind-char-copy">
          <div class="snap-bind-char-title">
            <strong title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</strong>
            ${badges}
          </div>
          ${c.subtitle ? `<small title="${escapeHtml(c.subtitle)}">${escapeHtml(c.subtitle)}</small>` : ''}
          ${tagBadges ? `<span class="snap-selector-tags">${tagBadges}</span>` : ''}
        </div>
        <button type="button" class="snap-btn compact snap-bind-action-btn ${isMine ? 'soft' : ''}" data-bind-char="${escapeHtml(c.id)}">${isMine ? '已绑定' : '绑定'}</button>
      </div>
    `;
  }).join('');
}

function buildBindSnapshotCharPagerHtml(state, d) {
  const items = buildCharacterSelectorItems(state.characters, state.store.bindings, {
    charTagMap: state.charTagMap,
    activeCharId: state.charInfo?.id || '',
    snapId: d.snapshot?.id || '',
  });
  const filtered = filterSelectorItems(items, { query: d.charQuery || '', tag: d.charTag || '' });
  if (!filtered.length) return '';
  const paged = paginateList(filtered, d.charPage || 1, getEffectivePageSize(state));
  d.charPage = paged.page;
  return paged.totalPages > 1 ? renderPaginationBar({
    key: 'bind-char',
    page: paged.page,
    totalPages: paged.totalPages,
    totalItems: paged.totalItems, showPageSize: true,
    pinned: true,
  }) : '';
}

function buildBindSnapshotChatListHtml(state, d) {
  const snap = d.snapshot;
  if (d.scanning) return '<div class="snap-note" style="padding:10px 4px;">正在加载聊天档…</div>';
  if (!d.selectedCharAvatar) return '<div class="snap-note" style="padding:10px 4px;">先在上方选择角色</div>';
  const chats = Array.isArray(d.chats) ? d.chats : [];
  if (!chats.length) return '<div class="snap-note" style="padding:10px 4px;">该角色暂无聊天档</div>';
  const expandedId = d.expandedChatId || '';
  const previews = d.chatPreviews || {};

  return chats.map(ch => {
    const cidEsc = escapeHtml(ch.chatId);
    const isMine = state.store.bindings.chats[ch.chatId] === snap.id;
    const isOpen = expandedId === ch.chatId;
    const pv = previews[ch.chatId];
    const timeText = formatChatTimestampShort(ch.lastMes);
    const metaRight = [ch.count ? `${ch.count} 条` : '', timeText].filter(Boolean).join(' · ');
    const emptyMsg = (ch.count > 0 || ch.preview)
      ? '未能读取完整对话记录，点击右上刷新重试'
      : '该聊天档暂无对话记录';

    let previewBody = '';
    if (isOpen) {
      if (!pv || pv.loading) {
        previewBody = '<div class="snap-chat-preview-box"><div class="snap-note">正在读取对话预览…</div></div>';
      } else if (pv.error) {
        previewBody = `<div class="snap-chat-preview-box"><div class="snap-note">${escapeHtml(pv.error)}</div></div>`;
      } else {
        const recentList = Array.isArray(pv.recent) ? pv.recent : [];
        const recentHtml = recentList.map((msg, idx) => {
          const floorTag = Number.isFinite(msg.floor) ? `#${msg.floor} · ` : '';
          const prefix = idx === recentList.length - 1 ? `最新 · ${floorTag}` : floorTag;
          return `
          <div class="snap-chat-msg ${msg.isUser ? 'is-user' : 'is-char'}">
            <span class="snap-chat-speaker">${prefix}${escapeHtml(msg.speaker)}</span>
            <p>${escapeHtml(msg.text)}</p>
          </div>
        `;
        }).join('');
        const openingHtml = pv.opening ? `
          <div class="snap-chat-msg ${pv.opening.isUser ? 'is-user' : 'is-char'}">
            <span class="snap-chat-speaker">开场白 · ${escapeHtml(pv.opening.speaker)}</span>
            <p>${escapeHtml(pv.opening.text)}</p>
          </div>
        ` : '';
        previewBody = `<div class="snap-chat-preview-box">${openingHtml}${recentHtml || (!openingHtml ? `<div class="snap-note">${emptyMsg}</div>` : '')}</div>`;
      }
    }

    return `
      <div class="snap-chat-card ${isOpen ? 'is-expanded' : ''} ${isMine ? 'is-bound' : ''}" data-chat-card-id="${cidEsc}">
        <div class="snap-chat-card-head">
          <div class="snap-chat-top-row">
            <button type="button" class="snap-chat-toggle" data-bind-chat-preview="${cidEsc}" aria-expanded="${isOpen}">
              <span class="snap-entry-chev" aria-hidden="true">${ICONS.chevron}</span>
              <strong class="snap-chat-title" title="${cidEsc}">${cidEsc}</strong>
            </button>
            <button type="button" class="snap-btn compact snap-bind-action-btn ${isMine ? 'soft' : ''}" data-bind-chat="${cidEsc}">${isMine ? '已绑定' : '绑定'}</button>
          </div>
          <button type="button" class="snap-chat-summary-btn" data-bind-chat-preview="${cidEsc}" aria-expanded="${isOpen}">
            ${metaRight ? `<span class="snap-chat-meta">${escapeHtml(metaRight)}</span>` : ''}
            <span class="snap-chat-snippet">${escapeHtml(ch.preview || '暂无可显示的纯文本摘要')}</span>
          </button>
        </div>
        ${previewBody}
      </div>
    `;
  }).join('');
}

function renderBindSnapshotCharFooter(shell, state, d) {
  if (!shell?.elSubFoot) return;
  const activeBindTab = d?.activeBindTab === 'chat' ? 'chat' : 'char';
  const pagerHtml = activeBindTab === 'char' ? buildBindSnapshotCharPagerHtml(state, d) : '';
  if (!pagerHtml) {
    shell.elSubFoot.classList?.remove('is-pagination-bar');
    shell.elSubFoot.hidden = true;
    shell.elSubFoot.innerHTML = '';
    return;
  }
  shell.elSubFoot.classList?.add('is-pagination-bar');
  shell.elSubFoot.hidden = false;
  shell.elSubFoot.innerHTML = pagerHtml;
}

export function renderBindSnapshotCharList(shell, state, d) {
  const listEl = shell.shadow?.getElementById?.('snap-bind-char-list');
  if (!listEl) return;
  listEl.innerHTML = buildBindSnapshotCharListHtml(state, d);
  listEl.scrollTop = 0;
  renderBindSnapshotCharFooter(shell, state, d);
}

export function renderBindSnapshotChatList(shell, state, d) {
  const listEl = shell.shadow?.getElementById?.('snap-bind-chat-list');
  if (!listEl) return;
  listEl.innerHTML = buildBindSnapshotChatListHtml(state, d);
}

export function renderBindSnapshotSubpage(shell, state, d) {
  const snap = d.snapshot;
  const activeBindTab = d.activeBindTab === 'chat' ? 'chat' : 'char';
  shell.elSubHead.innerHTML = subHeadHtml(`绑定 · ${snap.name}`);
  const allCharItems = getBindCharItems(state);
  const selectedChar = findCharacterByAvatarOrId(allCharItems, d.selectedCharAvatar);
  const charTags = Array.isArray(state.store.charTags) ? state.store.charTags : [];
  const activeTag = d.charTag || '';
  const { boundChars, boundChats } = getBoundTargetsForSnapshot(state.store?.bindings, snap.id);
  const charNameById = new Map(allCharItems.map(c => [c.id, c.name || c.id]));

  const charCardHtml = `
    <div class="snap-card">
      <div class="snap-section-title">绑定到角色</div>
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-bind-char-search" spellcheck="false" placeholder="搜索角色、版本、标签或世界书…" value="${escapeHtml(d.charQuery || '')}" />
      </div>
      ${charTags.length ? `
        <div class="snap-chip-strip snap-bp-filters">
          <button type="button" class="snap-chip ${activeTag === '' ? 'active' : ''}" data-bind-char-tag="">全部</button>
          <button type="button" class="snap-chip ${activeTag === '__ungrouped__' ? 'active' : ''}" data-bind-char-tag="__ungrouped__">未分组</button>
          ${charTags.map(tg => `<button type="button" class="snap-chip ${activeTag === tg ? 'active' : ''}" data-bind-char-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
        </div>
      ` : ''}
      <div class="snap-scroll-list snap-bind-char-list" id="snap-bind-char-list">
        ${buildBindSnapshotCharListHtml(state, d)}
      </div>
    </div>
  `;

  const chatCardHtml = `
    <div class="snap-card">
      <div class="snap-section-title">
        <span>绑定到聊天档</span>
        ${selectedChar ? `<span class="snap-badge">${(d.chats || []).length} 个</span>` : ''}
      </div>
      <div class="snap-row-nowrap">
        ${renderGlassSelectTrigger({
          id: 'snap-bind-chat-char-btn',
          valueLabel: selectedChar?.name || '',
          subtitle: selectedChar?.subtitle || selectedChar?.disambig || '',
          avatarUrl: selectedChar?.avatarUrl || '',
          initial: selectedChar?.initial || '',
          badge: selectedChar?.versionLabel || '',
          placeholder: '选择角色查看聊天档…',
          className: 'is-flex-picker',
        })}
        <button type="button" class="snap-icon-btn" id="snap-bind-scan-btn" title="刷新聊天档列表" aria-label="刷新聊天档列表" ${d.selectedCharAvatar ? '' : 'disabled'}>${ICONS.refresh}</button>
      </div>
      <div class="snap-scroll-list snap-bind-chat-list" id="snap-bind-chat-list">
        ${buildBindSnapshotChatListHtml(state, d)}
      </div>
    </div>
  `;

  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">
        <span>当前已绑定</span>
        <span class="snap-badge">角色 ${boundChars.length} · 聊天 ${boundChats.length}</span>
      </div>
      ${(boundChars.length || boundChats.length) ? `
        <div class="snap-bound-chips">
          ${boundChars.map(cid => {
            const label = charNameById.get(cid) || cid;
            return `<span class="snap-bound-chip" title="角色：${escapeHtml(label)}"><span>角色 · ${escapeHtml(label)}</span><button type="button" data-bind-unbind-char="${escapeHtml(cid)}" aria-label="解除角色绑定">×</button></span>`;
          }).join('')}
          ${boundChats.map(chatId => {
            const clean = String(chatId || '').replace(/\.jsonl$/i, '');
            return `<span class="snap-bound-chip" title="聊天：${escapeHtml(clean)}"><span>聊天 · ${escapeHtml(clean)}</span><button type="button" data-bind-unbind-chat="${escapeHtml(chatId)}" aria-label="解除聊天绑定">×</button></span>`;
          }).join('')}
        </div>
      ` : '<div class="snap-note">暂未绑定角色或聊天档（优先级：聊天档 > 角色卡）。</div>'}
    </div>

    <div class="snap-seg" data-seg-id="绑定类型" role="tablist" aria-label="绑定类型">
      <button type="button" role="tab" aria-selected="${activeBindTab === 'char'}" class="${activeBindTab === 'char' ? 'active' : ''}" data-bind-tab="char">绑定到角色</button>
      <button type="button" role="tab" aria-selected="${activeBindTab === 'chat'}" class="${activeBindTab === 'chat' ? 'active' : ''}" data-bind-tab="chat">绑定到聊天档${selectedChar && d.chats?.length ? ` (${d.chats.length})` : ''}</button>
    </div>

    ${activeBindTab === 'chat' ? chatCardHtml : charCardHtml}
  `;
  if (activeBindTab === 'chat') {
    shell.elSubFoot.classList?.remove('is-pagination-bar');
    shell.elSubFoot.hidden = true;
    shell.elSubFoot.innerHTML = '';
  } else {
    renderBindSnapshotCharFooter(shell, state, d);
  }
}

// =========================
// 6. Missing Audit (missingAudit)
// =========================

export function renderMissingAuditSubpage(shell, state, d) {
  const snap = d.snapshot;
  const health = inspectSnapshotHealth(snap, {
    personas: state.personas,
    worldbooks: state.worldbooks,
    presets: state.presets,
    apiProfiles: Host.listConnectionProfiles(),
  });
  const issues = healthIssueList(health);
  shell.elSubHead.innerHTML = subHeadHtml(`缺失诊断 · ${snap.name}`);
  const targetCharId = resolveSnapshotTargetCharId(snap, state.store.bindings);
  const targetChar = targetCharId && targetCharId !== state.charInfo?.id
    ? (state.characters || []).find(c => c.id === targetCharId)
    : null;
  const switchCharHtml = renderAdvancedRoleOption(
    targetChar,
    'snap-ma-switch-char',
    d.switchChar ?? snap?.switchCharacter ?? state.store.settings.defaultApply?.switchCharacter,
  );

  const altPersonaObj = d.altPersona ? state.personas.find(p => p.avatar_id === d.altPersona) : null;
  shell.elSubBody.innerHTML = (issues.length ? issues.map(it => `
    <div class="snap-card">
      <div class="snap-card-title">${ICONS.warn} ${escapeHtml(it.title)}</div>
      <div class="snap-note">${escapeHtml(it.detail)}</div>
      ${it.type === 'preset' ? renderGlassSelectTrigger({
        id: 'snap-ma-preset-btn',
        valueLabel: d.altPreset || '',
        placeholder: '跳过或选择替代预设…',
      }) : ''}
      ${it.type === 'persona' ? renderGlassSelectTrigger({
        id: 'snap-ma-persona-btn',
        valueLabel: altPersonaObj?.name || '',
        avatarUrl: altPersonaObj ? `/User Avatars/${encodeURIComponent(altPersonaObj.avatar_id)}` : '',
        initial: altPersonaObj?.name?.slice(0, 1) || '',
        placeholder: '跳过或选择替代 User…',
      }) : ''}
    </div>
  `).join('') : '<div class="snap-strip is-ok"><span>所有引用均完好，可直接应用。</span></div>') + switchCharHtml;

  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn primary" id="snap-ma-apply-btn">跳过缺失并继续应用</button>
  `;
}

// =========================
// 7. Global Books / Bindings Confirm Subpages
// =========================

export function renderGlobalBooksConfirmSubpage(shell, d) {
  shell.elSubHead.innerHTML = subHeadHtml('全局世界书处理确认');
  const diff = d.diff;
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-note">应用「<strong>${escapeHtml(d.snapshot.name)}</strong>」时，发现当前已开启了方案中未记录的全局世界书：</div>
      <div class="snap-card-meta">${(diff.stray || []).map(b => `<span class="snap-badge warn">${escapeHtml(b)}</span>`).join('')}</div>
      <label class="snap-check-item">
        <input type="checkbox" id="snap-gbc-remember" />
        <span>记住我的选择</span>
      </label>
    </div>
  `;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-gbc-cancel">取消</button>
    <button type="button" class="snap-btn soft" id="snap-gbc-merge">保留自挂</button>
    <button type="button" class="snap-btn primary" id="snap-gbc-replace">按方案覆盖</button>
  `;
}

export function renderBindingsConfirmSubpage(shell, d) {
  shell.elSubHead.innerHTML = subHeadHtml('世界书挂载恢复确认');
  const diff = d.diff;
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-note">方案「<strong>${escapeHtml(d.snapshot.name)}</strong>」记录的绑定与当前不同：</div>
      ${diff.changedPrimary ? `<div class="snap-note">• 角色主书：${escapeHtml(diff.curPrimary || '无')} → <strong>${escapeHtml(diff.snapPrimary || '无')}</strong></div>` : ''}
      ${diff.changedAdditional ? `<div class="snap-note">• 角色附加书 → <strong>${escapeHtml((diff.snapAdditional || []).join('、') || '无')}</strong></div>` : ''}
      ${diff.changedChat ? `<div class="snap-note">• 聊天书：${escapeHtml(diff.curChat || '无')} → <strong>${escapeHtml(diff.snapChat || '无')}</strong></div>` : ''}
      ${diff.changedPersona ? `<div class="snap-note">• User 世界书 → <strong>${escapeHtml(diff.snapPersona)}</strong></div>` : ''}
      <label class="snap-check-item">
        <input type="checkbox" id="snap-bc-remember" />
        <span>记住我的选择</span>
      </label>
    </div>
  `;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-bc-cancel">取消</button>
    <button type="button" class="snap-btn soft" id="snap-bc-keep">保持不变</button>
    <button type="button" class="snap-btn primary" id="snap-bc-restore">按方案恢复</button>
  `;
}

// =========================
// 8. Worldbook Picker (bookPicker)
// =========================

export function renderBookPickerSubpage(shell, state, d) {
  renderPickerPage(shell, state, d);
}

// =========================
// 9. Appearance / DIY Liquid Glass Skin Panel (appearance)
// =========================

export function buildSnapshotTokenParts(snap, state) {
  if (!snap) {
    return {
      preset: '',
      character: '',
      persona: '',
      chatHistory: '',
      otherInject: '',
      worldbooks: [],
      mountedBookCount: 0,
      includeChat: false,
    };
  }
  let presetText = '';
  if (snap.scope?.preset && snap.preset?.name) {
    const norm = Host.getPresetByNameNormalized?.(snap.preset.name, { disk: true });
    if (norm?.prompts) {
      const enabledMap = snap.preset.prompts || {};
      const effectivePrompts = norm.prompts.map(p => ({
        ...p,
        enabled: Object.prototype.hasOwnProperty.call(enabledMap, p.id) ? !!enabledMap[p.id] : !!p.enabled,
      }));
      presetText = collectPresetTokensText(effectivePrompts, { groupsById: norm.groupsById, promptGroupMap: norm.promptGroupMap });
    }
  }
  const primaryBook = snap.worldbooks?.char?.primary || '';
  const addSet = new Set(Array.isArray(snap.worldbooks?.char?.additional) ? snap.worldbooks.char.additional : []);
  const globalSet = new Set(Array.isArray(snap.worldbooks?.global) ? snap.worldbooks.global : []);
  const chatBook = snap.worldbooks?.chat || '';
  const personaBook = snap.worldbooks?.persona || snap.persona?.lorebook || '';
  const worldbooks = [];
  let mountedBookCount = 0;

  if (resolveWorldbookScopes(snap.scope).any && snap.worldbooks?.entries) {
    const cache = state?.bookEntriesCache;
    const statusMap = state?.snapshotBookStatusMap || null;
    const org = getEffectiveOrganizerSettings(state.store?.settings?.ecosystem);
    const charNameMap = buildCombinedCharNameMap(org);
    const entryKeys = Object.keys(snap.worldbooks.entries);
    mountedBookCount = entryKeys.length;
    for (const bookName of entryKeys) {
      const states = snap.worldbooks.entries[bookName];
      const liveEntries = cache?.get?.(bookName);
      const mappedStatus = statusMap?.get?.(bookName) || statusMap?.[bookName] || '';
      const role = bookName === primaryBook
        ? 'primary'
        : addSet.has(bookName)
          ? 'additional'
          : globalSet.has(bookName)
            ? 'global'
            : bookName === chatBook
              ? 'chat'
              : bookName === personaBook
                ? 'persona'
                : (charNameMap.has(bookName) ? 'additional' : 'global');
      const displayName = resolveWorldbookDisplayLabel(bookName, charNameMap, 'role', org).primary || bookName;
      if (!Array.isArray(liveEntries)) {
        const status = mappedStatus === 'unreadable' ? 'unreadable' : (mappedStatus === 'loading' ? 'loading' : 'loading');
        worldbooks.push({ name: bookName, displayName, role, constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status });
        continue;
      }
      if (!liveEntries.length) {
        const status = mappedStatus === 'unreadable' ? 'unreadable' : 'ready';
        worldbooks.push({ name: bookName, displayName, role, constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status });
        continue;
      }
      const activeEntries = [];
      for (const e of liveEntries) {
        const uidKey = String(e.uid);
        const st = states?.[uidKey];
        const enabled = st === undefined ? !!e.enabled : (typeof st === 'object' ? st.enabled !== false : !!st);
        if (!enabled) continue;
        const constant = typeof st === 'object' && st && st.strategyType
          ? st.strategyType === 'constant'
          : (e.constant === true || e.strategyType === 'constant');
        activeEntries.push({ enabled: true, constant, content: e.content || '' });
      }
      const split = collectWorldbookTokensSplit(activeEntries);
      worldbooks.push({
        name: bookName,
        displayName,
        role,
        constantText: split.constantText,
        greenText: split.greenText,
        constantCount: split.constantEntryCount,
        greenCount: split.greenEntryCount,
        totalEntries: liveEntries.length,
        status: 'ready',
      });
    }
  }
  const charId = resolveSnapshotTargetCharId(snap, state?.store?.bindings) || '';
  const charDetails = charId && typeof state?.getCharacterDetails === 'function'
    ? state.getCharacterDetails(charId)
    : (charId ? Host.getCharacterDetails?.(charId) : null);
  const characterText = collectCharacterTokensText(charDetails);
  const personaText = snap.scope?.persona && snap.persona?.description ? String(snap.persona.description) : '';
  return {
    preset: presetText,
    character: characterText,
    persona: personaText,
    chatHistory: '',
    otherInject: '',
    worldbooks,
    mountedBookCount,
    includeChat: false,
  };
}

export function renderAppearanceSubpage(shell, state) {
  const st = state.store.settings;
  const skin = sanitizeSkinSettings(st.skin);
  const activeSwatchMatch = AMBIENT_SWATCHES.some(sw => sw.hex === String(skin.ambientColor || '').toLowerCase());

  shell.elSubHead.innerHTML = subHeadHtml('外观 / 氛围玻璃');

  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">明暗外观</div>
      <div class="snap-seg" data-seg-id="明暗外观" role="radiogroup" aria-label="明暗外观">
        ${APPEARANCE_MODES.map(m => `
          <button type="button" data-skin-mode="${m.id}" class="${skin.appearanceMode === m.id ? 'active' : ''}" aria-pressed="${skin.appearanceMode === m.id}">${escapeHtml(m.label)}</button>
        `).join('')}
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">质感预设</div>
      <div class="snap-texture-grid">
        ${TEXTURE_PRESETS.map(t => `
          <button type="button" class="snap-texture-card ${skin.texture === t.id ? 'active' : ''}" data-skin-texture="${t.id}" aria-pressed="${skin.texture === t.id}">
            <div class="snap-texture-preview is-${t.id}" aria-hidden="true"></div>
            <div class="snap-preset-name">${escapeHtml(t.label)}</div>
            <div class="snap-preset-desc">${escapeHtml(t.desc)}</div>
          </button>
        `).join('')}
      </div>
      <div class="snap-setting-row is-ios-blur-row">
        <div class="snap-setting-main">
          <div class="snap-setting-title">iOS 实时液态玻璃模糊（实验）</div>
          <div class="snap-setting-desc">iOS 默认关闭防发热、耗电与白屏；开启仅放行主壳/顶栏/浮层，列表卡片始终零模糊。</div>
        </div>
        <button type="button" role="switch" class="snap-switch" id="snap-skin-ios-live-blur" data-skin-ios-blur="1" aria-checked="${skin.iosLiveBlur ? 'true' : 'false'}" aria-label="iOS 实时液态玻璃模糊（实验）"></button>
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>氛围色调</span>
        <span class="snap-badge" id="snap-skin-ambient-label">${escapeHtml(skin.followHostAccent ? '跟随酒馆强调色' : (AMBIENT_SWATCHES.find(sw => sw.hex === String(skin.ambientColor || '').toLowerCase())?.label || '自定义'))}</span>
      </div>
      <div class="snap-swatch-row" role="radiogroup" aria-label="氛围色调">
        ${AMBIENT_SWATCHES.map(sw => `
          <button type="button" class="snap-swatch-dot ${!skin.followHostAccent && String(skin.ambientColor || '').toLowerCase() === sw.hex ? 'active' : ''}" data-skin-ambient="${sw.hex}" style="--swatch:${sw.hex};--swatch-glow:${sw.glow || sw.hex};" title="${escapeHtml(sw.label)}" aria-label="${escapeHtml(sw.label)}" aria-pressed="${!skin.followHostAccent && String(skin.ambientColor || '').toLowerCase() === sw.hex}"></button>
        `).join('')}
        <label class="snap-swatch-dot snap-swatch-custom ${!skin.followHostAccent && !activeSwatchMatch ? 'active' : ''}" style="--swatch:${escapeHtml(skin.ambientColor || '#4e6e81')};" title="自定义颜色" aria-label="自定义颜色"><input type="color" id="snap-skin-ambient-custom" value="${escapeHtml(skin.ambientColor || '#4e6e81')}" /></label>
        <button type="button" class="snap-chip ${skin.followHostAccent ? 'active' : ''}" data-skin-follow-host-accent="1" aria-pressed="${skin.followHostAccent ? 'true' : 'false'}">跟随酒馆强调色</button>
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>图标样式</span>
        <span class="snap-badge" id="snap-skin-brand-icon-label">${escapeHtml(BRAND_ICONS.find(b => b.id === normalizeBrandIconId(skin.brandIconId))?.label || '沙漏猫')}</span>
      </div>
      <div class="snap-icon-style-grid" role="radiogroup" aria-label="品牌与悬浮球图标">
        ${BRAND_ICONS.map(item => {
          const active = normalizeBrandIconId(skin.brandIconId) === item.id;
          const liveAccent = shell?.root?.style?.getPropertyValue?.('--snap-accent')?.trim();
          const accentHex = normalizeTintHex(liveAccent || skin.ambientColor || skin.accentColor || '#4e6e81');
          const isDark = !!shell?.root?.classList?.contains?.('is-dark');
          const hasCustom = hasCustomBrandIcon();
          let thumbHtml = '';
          if (item.id === 'text-only') {
            thumbHtml = `<div class="snap-icon-style-thumb is-text-only" aria-hidden="true">Curio</div>`;
          } else if (item.id === 'custom') {
            const customSrc = hasCustom ? getCachedBrandIconSrc('custom', accentHex, { isDark }) : '';
            thumbHtml = hasCustom
              ? `<div class="snap-icon-style-thumb" aria-hidden="true"><img data-brand-preview="custom" src="${escapeHtml(customSrc)}" alt="" draggable="false" /></div>`
              : `<div class="snap-icon-style-thumb is-custom-empty" aria-hidden="true">${ICONS.upload}<img data-brand-preview="custom" alt="" draggable="false" hidden /></div>`;
          } else {
            const previewSrc = getCachedBrandIconSrc(item.id, accentHex, { isDark });
            thumbHtml = `<div class="snap-icon-style-thumb" aria-hidden="true"><img data-brand-preview="${escapeHtml(item.id)}" src="${escapeHtml(previewSrc)}" alt="" draggable="false" /></div>`;
          }
          return `
            <button type="button" class="snap-icon-style-card ${active ? 'active' : ''}" data-skin-brand-icon="${escapeHtml(item.id)}" aria-pressed="${active}">
              ${thumbHtml}
              <span class="snap-icon-style-label">${escapeHtml(item.label)}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="snap-icon-style-actions">
        <input type="file" id="snap-brand-icon-file" accept="image/png,image/webp,image/jpeg" hidden />
        <button type="button" class="snap-btn compact" id="snap-brand-icon-upload-btn">${ICONS.upload}<span>${hasCustomBrandIcon() ? '更换自定义图' : '上传自定义图'}</span></button>
        ${hasCustomBrandIcon() ? `<button type="button" class="snap-btn compact" id="snap-brand-icon-clear-btn">${ICONS.trash}<span>移除自定义图</span></button>` : ''}
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>细节微调</span>
        <button type="button" class="snap-btn compact" id="snap-skin-reset-btn">恢复默认</button>
      </div>
      <div class="snap-slider-row">
        <div class="snap-slider-head"><span>通透度</span><strong id="snap-skin-opacity-val">${skin.opacity}%</strong></div>
        <input type="range" id="snap-skin-opacity" min="15" max="100" step="1" value="${skin.opacity}" style="--range-pct:${Math.max(0, Math.min(100, Math.round(((Number(skin.opacity) - 15) / 85) * 100)))}%;" />
      </div>
      <div class="snap-slider-row">
        <div class="snap-slider-head"><span>模糊度</span><strong id="snap-skin-blur-val">${skin.blur}px</strong></div>
        <input type="range" id="snap-skin-blur" min="0" max="40" step="1" value="${skin.blur}" style="--range-pct:${Math.max(0, Math.min(100, Math.round((Number(skin.blur) / 40) * 100)))}%;" />
      </div>
      <div class="snap-field">
        <span>字体风格</span>
        <div class="snap-seg" data-seg-id="字体风格" role="radiogroup" aria-label="字体风格">
          ${FONT_STYLES.map(f => `
            <button type="button" data-skin-font="${f.id}" class="${skin.fontStyle === f.id ? 'active' : ''}" aria-pressed="${skin.fontStyle === f.id}">${escapeHtml(f.label)}</button>
          `).join('')}
        </div>
      </div>
      <div class="snap-field">
        <span>圆角风格</span>
        <div class="snap-seg" data-seg-id="圆角风格" role="radiogroup" aria-label="圆角风格">
          ${RADIUS_STYLES.map(r => `
            <button type="button" data-skin-radius="${r.id}" class="${skin.radiusStyle === r.id ? 'active' : ''}" aria-pressed="${skin.radiusStyle === r.id}">${escapeHtml(r.label)}</button>
          `).join('')}
        </div>
      </div>
      <div class="snap-option-line" style="padding-top:2px;">
        <span>显示顶栏图标</span>
        <button type="button" class="snap-switch" role="switch" id="snap-skin-header-cat" data-skin-header-cat="1" aria-label="显示顶栏图标" aria-checked="${st.showHeaderCat !== false}"></button>
      </div>
    </div>
  `;

  if (shell.root) {
    const liveAccent = shell.root.style?.getPropertyValue?.('--snap-accent')?.trim();
    const accentHex = normalizeTintHex(liveAccent || skin.ambientColor || skin.accentColor || '#4e6e81');
    applyBrandIconToUi([shell.root], { brandIconId: skin.brandIconId, showHeaderCat: st.showHeaderCat !== false }, accentHex);
  }

  shell.elSubFoot.hidden = true;
  shell.elSubFoot.innerHTML = '';
}

// =========================
// 10. Settings & Backup (settings)
// =========================

export function renderSettingsSubpage(shell, state) {
  const st = state.store.settings;
  const ecoPrefs = st.ecosystem && typeof st.ecosystem === 'object' ? st.ecosystem : {};
  const eco = getEcosystemDetection();
  const launcherMode = normalizeLauncherMode(st.launcherMode, st.showHandle !== false);
  const defaultOpenMode = ['remember', 'full', 'mini'].includes(st.defaultOpenMode) ? st.defaultOpenMode : 'remember';
  const ballSize = normalizeBallSize(st.ballSize);
  const ballSizePct = (ballSize - BALL_MIN_SIZE) / (BALL_MAX_SIZE - BALL_MIN_SIZE) * 100;
  const showWbSourcePicker = eco.wbo && eco.stMateWorldbooks;
  const showThemeSourcePicker = eco.themeMgr && eco.stMateThemes;
  shell.elSubHead.innerHTML = subHeadHtml('设置与备份');
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">悬浮面板与收起入口</div>
      <div class="snap-field">
        <span>悬浮球/侧边栏默认打开</span>
        <div class="snap-seg" data-seg-id="settings-1">
          <button type="button" data-default-open-mode="remember" class="${defaultOpenMode === 'remember' ? 'active' : ''}">记住上次</button>
          <button type="button" data-default-open-mode="full" class="${defaultOpenMode === 'full' ? 'active' : ''}">完整面板</button>
          <button type="button" data-default-open-mode="mini" class="${defaultOpenMode === 'mini' ? 'active' : ''}">速切小面板</button>
        </div>
      </div>
      <div class="snap-field">
        <span>速切小面板点击行为</span>
        <div class="snap-seg" data-seg-id="settings-2">
          <button type="button" data-qs-click-mode="apply" class="${st.quickSwitcherClickMode !== 'preview' ? 'active' : ''}">一键应用</button>
          <button type="button" data-qs-click-mode="preview" class="${st.quickSwitcherClickMode === 'preview' ? 'active' : ''}">先看预览</button>
        </div>
      </div>
      <div class="snap-field">
        <span>收起后的唤起入口</span>
        <div class="snap-seg" data-seg-id="settings-3">
          <button type="button" data-launcher-mode="ball" class="${launcherMode === 'ball' ? 'active' : ''}">悬浮球</button>
          <button type="button" data-launcher-mode="edge" class="${launcherMode === 'edge' ? 'active' : ''}">侧边贴边条</button>
          <button type="button" data-launcher-mode="hidden" class="${launcherMode === 'hidden' ? 'active' : ''}">隐藏入口</button>
        </div>
      </div>
      ${launcherMode === 'ball' ? `
        <div class="snap-slider-row">
          <div class="snap-slider-head"><label for="snap-set-ball-size">悬浮球大小</label><output for="snap-set-ball-size">${ballSize}px</output></div>
          <input type="range" id="snap-set-ball-size" min="${BALL_MIN_SIZE}" max="${BALL_MAX_SIZE}" value="${ballSize}" style="--range-pct:${ballSizePct}%">
        </div>
        <div class="snap-option-line">
          <span>悬浮球自动贴边</span>
          <button type="button" class="snap-switch" id="snap-set-ball-snap" role="switch" aria-label="悬浮球自动贴边" aria-checked="${st.ballSnap !== false}"></button>
        </div>
      ` : ''}
      ${launcherMode !== 'hidden' ? `
        <div class="snap-field">
          <span>贴边方向</span>
          <div class="snap-seg" data-seg-id="settings-4">
            <button type="button" data-set-handle-side="left" class="${st.handleSide !== 'right' ? 'active' : ''}">贴左</button>
            <button type="button" data-set-handle-side="right" class="${st.handleSide === 'right' ? 'active' : ''}">贴右</button>
          </div>
        </div>
      ` : ''}
      <div class="snap-row">
        <button type="button" class="snap-btn compact" id="snap-set-reset-panel-btn">复位面板位置与尺寸</button>
        ${launcherMode !== 'hidden' ? `<button type="button" class="snap-btn compact" id="snap-set-reset-handle-y">${launcherMode === 'ball' ? '重置悬浮球位置' : '重置入口高度'}</button>` : ''}
      </div>
      <div class="snap-note">桌面端可拖动顶部标题栏移动面板、拖动边缘/底角缩放，双击标题栏空白处快速复位。快捷键：<strong>Alt + S</strong> 切换面板显隐。</div>
      <div class="snap-option-line">
        <span>在酒馆原生角色列表内联 Curio 分组按钮</span>
        <button type="button" class="snap-switch" id="snap-set-native-char-bar" role="switch" aria-checked="${st.showNativeCharBar !== false}"></button>
      </div>
      <div class="snap-option-line">
        <span>在原生 User 界面显示分类条</span>
        <button type="button" class="snap-switch" id="snap-set-native-user-tag-bar" role="switch" aria-checked="${st.showNativeUserTagBar !== false}"></button>
      </div>
      <div class="snap-option-line">
        <span>在酒馆原生人设面板内联 Curio 版本按钮</span>
        <button type="button" class="snap-switch" id="snap-set-native-bar" role="switch" aria-checked="${st.showNativePersonaBar !== false}"></button>
      </div>
      <div class="snap-option-line">
        <span>显示开场白世界书配置变动提示</span>
        <button type="button" class="snap-switch" id="snap-set-greeting-lore-hint" role="switch" aria-checked="${st.showGreetingLoreHint !== false}"></button>
      </div>
    </div>

    ${eco.detectedAny ? `
      <div class="snap-card" id="snap-ecosystem-card">
        <div class="snap-section-title">外部生态联动</div>
        <div class="snap-tag-row">
          ${eco.detectedList.map(it => `<span class="snap-badge accent">${escapeHtml(it.label)}</span>`).join('')}
        </div>
        ${showWbSourcePicker ? `
          <label class="snap-field">
            <span>世界书分组来源</span>
            <select class="snap-select" id="snap-eco-wb-source">
              <option value="auto" ${(ecoPrefs.wbSource || 'auto') === 'auto' ? 'selected' : ''}>自动（WBO ＞ 砚台 ＞ 默认）</option>
              <option value="wbo" ${ecoPrefs.wbSource === 'wbo' ? 'selected' : ''}>WBO 世界书整理</option>
              <option value="st_mate" ${ecoPrefs.wbSource === 'st_mate' ? 'selected' : ''}>砚台 (st-mate)</option>
              <option value="default" ${ecoPrefs.wbSource === 'default' ? 'selected' : ''}>Curio 默认</option>
            </select>
          </label>
        ` : ''}
        ${showThemeSourcePicker ? `
          <label class="snap-field">
            <span>美化主题分组来源</span>
            <select class="snap-select" id="snap-eco-theme-source">
              <option value="auto" ${(ecoPrefs.themeSource || 'auto') === 'auto' ? 'selected' : ''}>自动（美化管理器 ＞ 砚台 ＞ 原生）</option>
              <option value="theme_mgr" ${ecoPrefs.themeSource === 'theme_mgr' ? 'selected' : ''}>美化管理器</option>
              <option value="st_mate" ${ecoPrefs.themeSource === 'st_mate' ? 'selected' : ''}>砚台 (st-mate)</option>
              <option value="default" ${ecoPrefs.themeSource === 'default' ? 'selected' : ''}>酒馆原生</option>
            </select>
          </label>
        ` : ''}
        ${eco.apiVault ? `
          <div class="snap-option-line">
            <span>启用小钥匙配置引用（只读脱敏）</span>
            <button type="button" class="snap-switch" id="snap-eco-vault-toggle" role="switch" aria-checked="${ecoPrefs.apiVaultEnabled !== false}"></button>
          </div>
        ` : ''}
      </div>
    ` : ''}

    <div class="snap-card">
      <div class="snap-section-title">默认应用行为</div>
      ${[['switchCharacter','应用方案时自动切换角色'], ['worldbookBindings','同步恢复世界书挂载'], ['worldbookStrategies','同时记录常驻/按词触发模式']].map(([key, label]) =>
        `<div class="snap-option-line"><span>${label}</span><button type="button" class="snap-switch" role="switch" data-apply-default="${key}" aria-label="${label}" aria-checked="${st.defaultApply?.[key] === true}"></button></div>`).join('')}
      <div class="snap-option-line">
        <span>切聊天/角色自动应用绑定方案</span>
        <button type="button" class="snap-switch" id="snap-set-auto-apply" role="switch" aria-checked="${st.autoApplyBindings !== false}"></button>
      </div>
      <label class="snap-field">
        <span>应用时若存在自挂全局世界书</span>
        <select class="snap-select" id="snap-set-global-mode">
          <option value="ask" ${st.globalBooksMode === 'ask' ? 'selected' : ''}>每次询问</option>
          <option value="merge" ${st.globalBooksMode === 'merge' ? 'selected' : ''}>保留自挂世界书</option>
          <option value="replace" ${st.globalBooksMode === 'replace' ? 'selected' : ''}>按方案覆盖</option>
        </select>
      </label>
      <label class="snap-field">
        <span>应用时若角色/聊天书绑定不同</span>
        <select class="snap-select" id="snap-set-binding-mode">
          <option value="ask" ${st.bindingRestoreMode === 'ask' ? 'selected' : ''}>每次询问</option>
          <option value="restore" ${st.bindingRestoreMode === 'restore' ? 'selected' : ''}>自动恢复方案绑定</option>
          <option value="keep" ${st.bindingRestoreMode === 'keep' ? 'selected' : ''}>保持当前绑定不变</option>
        </select>
      </label>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">数据备份</div>
      <div class="snap-note">本地独立数据库存储 · 不占用酒馆配置空间 · 绝不含 API 密钥。</div>
      <input type="file" id="snap-import-store-file" accept=".json,application/json" hidden />
      <div class="snap-row">
        <button type="button" class="snap-btn compact soft" id="snap-export-store-btn">${ICONS.backup}<span>导出全部方案</span></button>
        <button type="button" class="snap-btn compact" id="snap-import-store-btn">${ICONS.upload}<span>导入备份</span></button>
      </div>
      ${state.importUndoBackup ? `
      <div class="snap-row" style="margin-top:8px;">
        <button type="button" class="snap-btn compact" id="snap-undo-import-btn">
          <span>撤销上次导入（恢复导入前的 ${state.importUndoBackup.store?.snapshots?.length || 0} 份方案）</span>
        </button>
      </div>` : ''}
    </div>
  `;
  shell.elSubFoot.hidden = true;
  shell.elSubFoot.innerHTML = '';
}

export function renderImportBackupPreviewSubpage(shell, state, d) {
  const meta = d?.meta || {};
  const mode = d?.mode === 'overwrite' ? 'overwrite' : 'merge';
  const exportedText = meta.exportedAt
    ? new Date(meta.exportedAt).toLocaleString('zh-CN', { hour12: false })
    : '未知';
  const curSnapCount = Array.isArray(state.store?.snapshots) ? state.store.snapshots.length : 0;

  shell.elSubHead.innerHTML = subHeadHtml('导入备份预览');
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">${escapeHtml(d?.fileName || '备份文件')}</div>
      <div class="snap-note" style="margin-top:4px; line-height:1.6;">
        方案数：<strong>${meta.snapshotCount || 0}</strong> 份（当前已有 ${curSnapCount} 份）<br />
        人设版本数：<strong>${meta.personaVersionCount || 0}</strong> · 角色版本数：<strong>${meta.charVersionCount || 0}</strong><br />
        导出时间：${escapeHtml(exportedText)}
      </div>
      <div class="snap-note" style="margin-top:8px; opacity:0.85;">
        备份文件不含本地图片缓存（如临时头像、缩略图）。
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">导入方式</div>
      <div class="snap-seg" style="margin-top:8px;">
        <button type="button" class="${mode === 'merge' ? 'active' : ''}" data-import-mode="merge" aria-pressed="${mode === 'merge'}">合并导入（保留双方）</button>
        <button type="button" class="${mode === 'overwrite' ? 'active' : ''}" data-import-mode="overwrite" aria-pressed="${mode === 'overwrite'}">覆盖导入（清空现有）</button>
      </div>
      <div class="snap-note" style="margin-top:8px;">
        ${mode === 'overwrite'
          ? '覆盖导入会替换当前全部方案与版本；本次会话内可在设置页一键撤销恢复。'
          : '合并导入按 ID 去重保留双方数据（同一 ID 保留更新时间较新的版本），保留当前外观设置。'}
      </div>
    </div>
  `;
  shell.elSubFoot.hidden = false;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">取消</button>
    <button type="button" class="snap-btn primary" id="snap-import-confirm-btn">${mode === 'overwrite' ? '确认覆盖导入' : '确认合并导入'}</button>
  `;
}


// ── Live-mode shared module subpages (opened from Home「当前状态」) ──
function renderLiveModuleHeader(title) {
  return `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="返回主面板" aria-label="返回主面板">${ICONS.back}</button>
    <div class="snap-sub-title">${escapeHtml(title)}</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>
  `;
}

export function renderLiveThemeSubpage(shell, state, d = {}) {
  const mode = d.mode === 'pick-theme' || d.mode === 'pick-bg' ? d.mode : 'live';
  const curSeg = mode === 'pick-bg'
    ? 'background'
    : (mode === 'pick-theme' ? 'theme' : (d.subSeg === 'background' ? 'background' : 'theme'));
  d.subSeg = curSeg;
  const hostTheme = String(getCurrentHostTheme?.() || state.liveThemeName || '').trim();
  const activeTheme = mode === 'live' ? hostTheme : String(d.selectedName || '').trim();
  const bg = getCurrentHostBackground?.();
  const bgRaw = mode === 'live'
    ? (extractBackgroundFilename(bg) || extractBackgroundFilename(state.liveBackgroundName))
    : extractBackgroundFilename(d.selectedName);
  const bgDisplay = formatBackgroundDisplayName(bgRaw);
  const query = String(d.query || '').trim();
  const tmInstalled = isThemeMgrInstalled();
  const tmConflict = (mode === 'live' && tmInstalled && hostTheme)
    ? detectThemeMgrConflict(getCachedThemeMgrData(), {
        snapTheme: hostTheme,
        charId: state.charInfo?.id || '',
        charAvatar: state.charInfo?.avatar || '',
        chatId: state.chatId || '',
      })
    : null;

  const title = mode === 'pick-theme'
    ? (d.title || '选择酒馆主题')
    : (mode === 'pick-bg' ? (d.title || '选择酒馆背景') : '美化主题');
  const placeholder = curSeg === 'theme'
    ? (tmInstalled ? '搜索主题名、标签或作者…' : '搜索已安装主题…')
    : `搜索聊天背景${bgRaw ? `（当前：${bgDisplay}）` : ''}…`;
  const clearBtnLabel = mode === 'pick-theme'
    ? (d.emptyLabel || '不收录主题')
    : (d.emptyLabel || '不收录背景');

  shell.elSubHead.innerHTML = renderLiveModuleHeader(title);
  shell.elSubBody.innerHTML = `
    ${mode === 'live' ? `
      <div class="snap-live-seg-wrap">
        <div class="snap-seg snap-home-seg" role="tablist" aria-label="美化主题与背景">
          <button type="button" role="tab" class="snap-seg-btn snap-home-seg-btn ${curSeg === 'theme' ? 'active' : ''}" data-live-theme-seg="theme" aria-selected="${curSeg === 'theme'}">主题</button>
          <button type="button" role="tab" class="snap-seg-btn snap-home-seg-btn ${curSeg === 'background' ? 'active' : ''}" data-live-theme-seg="background" aria-selected="${curSeg === 'background'}">背景</button>
        </div>
      </div>
    ` : `
      <div class="snap-live-pick-bar">
        <button type="button" class="snap-btn compact soft" data-live-pick-clear="1">${escapeHtml(clearBtnLabel)}</button>
        ${mode === 'pick-theme' && tmInstalled ? '<button type="button" class="snap-btn compact" data-live-open-tm="1">美化管理</button>' : ''}
      </div>
    `}
    <div class="snap-input-wrap snap-live-picker-search">
      ${ICONS.search}
      <input type="text" id="snap-live-theme-search" spellcheck="false" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(query)}" />
    </div>
    <div class="snap-chip-strip" id="snap-live-theme-cats" hidden></div>
    ${curSeg === 'theme' && tmConflict ? `<div class="snap-vs-conflict-hint">美化管理器已对该${tmConflict.scope === 'chat' ? '聊天' : '角色'}绑定「${escapeHtml(tmConflict.boundTheme)}」，进卡时可能互相覆盖</div>` : ''}
    ${mode === 'pick-theme' ? '<div class="snap-tp-bg-sync" id="snap-live-theme-bg-sync" hidden></div>' : ''}
    <div id="snap-live-theme-results"></div>
  `;
  shell.elSubFoot.hidden = true;
  shell.elSubFoot.innerHTML = '';
  renderLiveThemeResults(shell, state, d);

  if (curSeg === 'theme' && tmInstalled && !d._tmLoaded) {
    d._tmLoaded = true;
    void loadThemeMgrData().then(data => {
      if (!data || shell.getSubpage() !== d) return;
      d.tmData = data;
      renderLiveThemeResults(shell, state, d);
    });
  }
}

function restoreSubBodyScroll(shell, prevTop, resetScroll) {
  const el = shell?.elSubBody;
  if (!el) return;
  if (resetScroll) {
    el.scrollTop = 0;
    return;
  }
  if (prevTop > 0) {
    el.scrollTop = prevTop;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (el.isConnected !== false && Math.abs(el.scrollTop - prevTop) > 2) {
          el.scrollTop = prevTop;
        }
      });
    }
  }
}

export function renderLiveThemeResults(shell, state, d = {}, opts = {}) {
  const host = shell?.shadow?.getElementById('snap-live-theme-results');
  if (!host) return;
  const prevTop = opts.resetScroll ? 0 : (shell?.elSubBody?.scrollTop || 0);
  const mode = d.mode === 'pick-theme' || d.mode === 'pick-bg' ? d.mode : 'live';
  const curSeg = mode === 'pick-bg'
    ? 'background'
    : (mode === 'pick-theme' ? 'theme' : (d.subSeg === 'background' ? 'background' : 'theme'));
  const hostTheme = String(getCurrentHostTheme?.() || state.liveThemeName || '').trim();
  const selectedTheme = mode === 'live' ? hostTheme : String(d.selectedName || '').trim();
  const bg = getCurrentHostBackground?.();
  const bgRaw = mode === 'live'
    ? (extractBackgroundFilename(bg) || extractBackgroundFilename(state.liveBackgroundName))
    : extractBackgroundFilename(d.selectedName);
  const query = String(d.query || '').trim();

  if (curSeg === 'theme') {
    const adapterSource = d.themeAdapter?.source
      ? d.themeAdapter.source
      : (isThemeMgrInstalled() ? 'theme_mgr' : 'default');
    const isThemeMgr = adapterSource === 'theme_mgr' && isThemeMgrInstalled();
    const isStMate = adapterSource === 'st_mate' && !!d.themeAdapter?.data;
    const hasCategories = isThemeMgr || isStMate;
    const tmData = isThemeMgr ? (d.tmData || getCachedThemeMgrData()) : (isStMate ? d.themeAdapter.data : null);
    const category = String(d.category || '');
    const rawThemes = Array.isArray(d.themes) && d.themes.length ? d.themes : (listInstalledThemes?.() || []);
    const allThemes = rawThemes.map(t => String(typeof t === 'string' ? t : (t?.name || '')).trim()).filter(Boolean);
    const starredSet = new Set(getEntityFavorites('theme', allThemes));
    if (isThemeMgr && tmData?.themeMeta) {
      for (const [k, m] of Object.entries(tmData.themeMeta)) if (m?.starred) starredSet.add(k);
    }
    const catStrip = shell?.shadow?.getElementById('snap-live-theme-cats');
    if (catStrip) {
      const cats = hasCategories && Array.isArray(tmData?.categories) ? tmData.categories : [];
      const starredCount = starredSet.size;
      if (cats.length || starredCount > 0 || category === '__starred__') {
        catStrip.hidden = false;
        catStrip.innerHTML = `<button type="button" class="snap-chip ${category === '' ? 'active' : ''}" data-live-theme-cat="">全部</button>${(starredCount > 0 || category === '__starred__') ? `<button type="button" class="snap-chip ${category === '__starred__' ? 'active' : ''}" data-live-theme-cat="__starred__">${ICONS.star} 已收藏${starredCount ? ` ${starredCount}` : ''}</button>` : ''}${cats.map(c => `<button type="button" class="snap-chip ${category === c ? 'active' : ''}" data-live-theme-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}`;
      } else {
        catStrip.hidden = true;
        catStrip.innerHTML = '';
      }
    }
    const syncBar = shell?.shadow?.getElementById('snap-live-theme-bg-sync');
    if (syncBar) {
      const boundBg = mode === 'pick-theme' && isThemeMgr && selectedTheme && d.onSyncBackground
        ? tmData?.themeMeta?.[selectedTheme]?.backgroundName
        : '';
      if (boundBg) {
        syncBar.hidden = false;
        syncBar.innerHTML = `
          <button type="button" class="snap-btn compact soft snap-tp-sync-btn" data-live-sync-bg="${escapeHtml(boundBg)}">
            同步使用该主题绑定的背景「${escapeHtml(formatBackgroundDisplayName(boundBg))}」
          </button>
        `;
      } else {
        syncBar.hidden = true;
        syncBar.innerHTML = '';
      }
    }
    if (!Array.isArray(d._frozenThemeOrder) || !d._frozenThemeOrder.length) {
      d._frozenThemeOrder = buildFrozenSessionOrder(allThemes, { currentKey: selectedTheme || hostTheme, favoriteSet: starredSet, recentList: getEntityRecents('theme', allThemes) });
    }
    const orderedThemes = applyFrozenOrder(allThemes, d._frozenThemeOrder);
    const filteredBase = category === '__starred__' ? orderedThemes.filter(n => starredSet.has(n)) : orderedThemes;
    const paged = filterAndPaginateThemes(filteredBase, hasCategories ? (tmData?.themeMeta || {}) : {}, {
      query,
      category: hasCategories && category !== '__starred__' ? category : '',
      page: d.themePage || 1,
      pageSize: 24,
    });
    d.themePage = paged.page;
    host.innerHTML = `<div class="snap-live-theme-grid" id="snap-live-theme-grid">${paged.items.length ? paged.items.map(({ name, meta }) => renderLiveThemeCardHtml({ name, meta, isSel: !!(selectedTheme && name === selectedTheme), isHostCur: !!(hostTheme && name === hostTheme), mode, isThemeMgr, hasCategories, starred: starredSet.has(name) })).join('') : '<div class="snap-empty" style="grid-column:1/-1;">没有匹配的酒馆主题</div>'}</div>`;
    const foot = shell?.elSubFoot;
    if (foot) {
      if (paged.totalPages > 1) {
        foot.classList.add('is-pagination-bar');
        foot.hidden = false;
        foot.innerHTML = renderPaginationBar({
          key: 'live-theme',
          page: paged.page,
          totalPages: paged.totalPages,
          totalItems: paged.totalItems,
          pageSize: 24, showPageSize: true,
        });
      } else {
        foot.classList.remove('is-pagination-bar');
        foot.hidden = true;
        foot.innerHTML = '';
      }
    }
    restoreSubBodyScroll(shell, prevTop, !!opts.resetScroll);
    return;
  }

  const rawBgs = Array.isArray(d.backgrounds) ? d.backgrounds : [];
  const bgFavSet = new Set(getEntityFavorites('background'));
  const bgCat = String(d.bgCategory || '');
  const bgCatStrip = shell?.shadow?.getElementById('snap-live-theme-cats');
  if (bgCatStrip) {
    const bgStarCnt = rawBgs.filter(it => bgFavSet.has(extractBackgroundFilename(it))).length;
    if (bgStarCnt > 0 || bgCat === '__starred__') {
      bgCatStrip.hidden = false;
      bgCatStrip.innerHTML = `<button type="button" class="snap-chip ${bgCat === '' ? 'active' : ''}" data-live-bg-cat="">全部</button><button type="button" class="snap-chip ${bgCat === '__starred__' ? 'active' : ''}" data-live-bg-cat="__starred__">${ICONS.star} 已收藏${bgStarCnt ? ` ${bgStarCnt}` : ''}</button>`;
    } else { bgCatStrip.hidden = true; bgCatStrip.innerHTML = ''; }
  }
  if (rawBgs.length && (!Array.isArray(d._frozenBgOrder) || !d._frozenBgOrder.length)) {
    d._frozenBgOrder = buildFrozenSessionOrder(rawBgs, { currentKey: bgRaw, favoriteSet: bgFavSet, recentList: getEntityRecents('background'), getKey: extractBackgroundFilename });
  }
  const orderedBgs = applyFrozenOrder(rawBgs, d._frozenBgOrder, extractBackgroundFilename);
  const bgBase = bgCat === '__starred__' ? orderedBgs.filter(it => bgFavSet.has(extractBackgroundFilename(it))) : orderedBgs;
  const paged = filterAndPaginateBackgrounds(bgBase, query, d.bgPage || 1, 24);
  d.bgPage = paged.page;
  host.innerHTML = `<div class="snap-live-bg-grid" id="snap-live-bg-grid">${d.backgrounds === null ? '<div class="snap-empty" style="grid-column:1/-1;">正在加载背景列表…</div>' : (paged.items.length ? paged.items.map(item => { const file = extractBackgroundFilename(item); return renderLiveBgTileHtml({ item, isCur: !!(bgRaw && file === bgRaw), starred: bgFavSet.has(file), label: formatBackgroundDisplayName(file) }); }).join('') : '<div class="snap-empty" style="grid-column:1/-1;">没有匹配的背景</div>')}</div>`;
  const foot = shell?.elSubFoot;
  if (foot) {
    if (paged.totalPages > 1) {
      foot.classList.add('is-pagination-bar');
      foot.hidden = false;
      foot.innerHTML = renderPaginationBar({
        key: 'live-bg',
        page: paged.page,
        totalPages: paged.totalPages,
        totalItems: paged.totalItems,
        pageSize: 24, showPageSize: true,
      });
    } else {
      foot.classList.remove('is-pagination-bar');
      foot.hidden = true;
      foot.innerHTML = '';
    }
  }
  restoreSubBodyScroll(shell, prevTop, !!opts.resetScroll);
}

function renderApiKvListHtml(api = {}, opts = {}) {
  const maskedUrl = api.customUrl ? maskApiEndpoint(api.customUrl) : '';
  const displayUrl = api.customUrl ? (opts.revealApiUrl ? api.customUrl : maskedUrl) : '';
  const profileLabel = api.vaultProfileId
    ? `${api.vaultProfileName || api.vaultProfileId}（小钥匙）`
    : (api.profileName || '自定义配置');
  const isView = opts.profileBtnId === 'snap-vs-api-profile-btn';
  const profileAttr = isView ? 'id="snap-vs-api-profile-btn"' : 'id="snap-live-api-profile-btn"';
  const urlAttr = isView ? 'id="snap-vs-api-url-toggle"' : 'id="snap-live-api-url-toggle"';
  return `
    <div class="snap-vs-kv-list">
      <div class="snap-vs-kv-row">
        <span class="snap-vs-kv-label">连接配置</span>
        <button type="button" class="snap-vs-kv-picker" ${profileAttr} title="${escapeHtml(opts.profileTitle || '切换连接配置')}">
          <span>${escapeHtml(profileLabel)}</span>
          <span aria-hidden="true">${ICONS.chevron}</span>
        </button>
      </div>
      <div class="snap-vs-kv-row">
        <span class="snap-vs-kv-label">来源</span>
        <span class="snap-vs-kv-value">${escapeHtml(formatApiSourceLabel(api.source))}</span>
      </div>
      <div class="snap-vs-kv-row">
        <span class="snap-vs-kv-label">模型</span>
        <span class="snap-vs-kv-value" title="${escapeHtml(api.model || '')}">${escapeHtml(api.model || '未指定')}</span>
      </div>
      ${api.customUrl ? `
        <div class="snap-vs-kv-row">
          <span class="snap-vs-kv-label">端点</span>
          <span class="snap-vs-url-wrap ${opts.revealApiUrl ? 'is-revealed' : ''}">
            <span class="snap-vs-kv-value" title="${escapeHtml(opts.revealApiUrl ? api.customUrl : maskedUrl)}">${escapeHtml(displayUrl)}</span>
            <button type="button" class="snap-icon-btn compact" ${urlAttr} title="${opts.revealApiUrl ? '隐藏完整地址' : '显示完整地址'}" aria-label="${opts.revealApiUrl ? '隐藏完整地址' : '显示完整地址'}">${ICONS.eye}</button>
          </span>
        </div>
      ` : ''}
    </div>
  `;
}

function renderHelperScriptsFolderListHtml(folders, opts = {}) {
  const {
    scope = 'global',
    foldMap = {},
    keyPrefix = 'live-hs',
    entryPrefix = 'live-hs',
    foldAttr = 'data-live-hsg-fold',
    countAttr = 'data-live-hsg-count',
    toggleAttr = 'data-live-hs-toggle',
    includeNameAttr = false,
    showDeleted = false,
    emptyText = '当前范围暂无脚本',
  } = opts;
  if (!folders.length) return `<div class="snap-vs-regex-empty">${escapeHtml(emptyText)}</div>`;
  return folders.map(folder => {
    const fOn = folder.items.filter(x => x.enabled).length;
    const fKey = `${keyPrefix}::${scope}::${folder.id}`;
    const folded = foldMap[fKey] === true;
    return `
      <div class="snap-group-box ${folded ? 'is-collapsed' : ''}" data-group-id="${escapeHtml(fKey)}" data-anchor-id="${escapeHtml(fKey)}">
        <div class="snap-group-head">
          <button type="button" class="snap-group-toggle" ${foldAttr}="${escapeHtml(fKey)}" aria-expanded="${!folded}">
            <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
            <span class="snap-group-name">${escapeHtml(folder.name)}</span>
            <span class="snap-badge" ${countAttr}="${escapeHtml(fKey)}">${fOn}/${folder.items.length}</span>
          </button>${opts.showBatchControls ? renderScriptGroupBatchControlsHtml(folder, { scope, fKey, armedKey: opts.armedKey || '' }) : ''}
        </div>
        <div class="snap-group-items">
          ${folder.items.map(item => {
            const label = item.name || item.id;
            const nameAttr = includeNameAttr ? ` data-live-hs-name="${escapeHtml(label)}"` : '';
            const delBadge = (showDeleted && item.deleted) ? ' <span class="snap-removed-mark">已删除</span>' : '';
            return `
              <div class="snap-entry-row ${item.enabled ? 'is-on' : ''}" data-entry-id="${entryPrefix}:${scope}::${escapeHtml(item.id)}" data-anchor-id="${entryPrefix}:${scope}::${escapeHtml(item.id)}">
                <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(label)}${delBadge}</div></div>
                <button type="button" class="snap-switch" role="switch" aria-checked="${!!item.enabled}" ${toggleAttr}="${scope}::${escapeHtml(item.id)}"${nameAttr}></button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

const LIVE_SCRIPTS_PAGE_SIZE = 30;

export function renderLiveScriptsResults(shell, state, d = {}, opts = {}) {
  const prevTop = opts.resetScroll ? 0 : (shell?.elSubBody?.scrollTop || 0);
  const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
  const globalList = Array.isArray(liveCat.global) ? liveCat.global : [];
  const localList = Array.isArray(liveCat.local) ? liveCat.local : [];
  const curHsScope = d.scriptScope === 'local' ? 'local' : 'global';
  const activeList = curHsScope === 'local' ? localList : globalList;
  const q = String(d.query || '').trim().toLowerCase();
  const filtered = q
    ? activeList.filter(x => `${x.name || ''} ${x.id || ''} ${x.folderName || x.folder || ''}`.toLowerCase().includes(q))
    : activeList;
  const paged = paginateList(filtered, d.page || 1, LIVE_SCRIPTS_PAGE_SIZE);
  d.page = paged.page;
  const folders = groupHelperScriptsByFolder(paged.items);
  const onCnt = activeList.filter(x => x.enabled).length;
  if (!d.foldMap || typeof d.foldMap !== 'object') d.foldMap = {};

  const badge = shell.elSubBody.querySelector('#snap-live-hs-total-badge');
  if (badge) badge.textContent = `${onCnt}/${activeList.length}`;
  const host = shell.elSubBody.querySelector('#snap-live-scripts-results');
  if (host) {
    host.innerHTML = renderHelperScriptsFolderListHtml(folders, {
      scope: curHsScope,
      foldMap: d.foldMap,
      keyPrefix: 'live-hs',
      entryPrefix: 'live-hs',
      foldAttr: 'data-live-hsg-fold',
      countAttr: 'data-live-hsg-count',
      toggleAttr: 'data-live-hs-toggle',
      includeNameAttr: true,
      showBatchControls: true,
      armedKey: d._armedGroupOff || '',
      emptyText: q ? '未找到匹配脚本' : '当前范围暂无脚本',
    });
  }

  const foot = shell?.elSubFoot;
  if (foot) {
    if (paged.totalPages > 1) {
      foot.classList.add('is-pagination-bar');
      foot.hidden = false;
      foot.innerHTML = renderPaginationBar({
        key: 'live-scripts',
        page: paged.page,
        totalPages: paged.totalPages,
        totalItems: paged.totalItems, showPageSize: true,
        pinned: true,
      });
    } else {
      foot.classList.remove('is-pagination-bar');
      foot.hidden = true;
      foot.innerHTML = '';
    }
  }
  restoreSubBodyScroll(shell, prevTop, !!opts.resetScroll);
}

export function renderLiveScriptsSubpage(shell, state, d = {}) {
  shell.elSubHead.innerHTML = renderLiveModuleHeader('酒馆脚本助手');
  const available = !!Host.isTavernHelperAvailable?.();
  if (!available) {
    shell.elSubBody.innerHTML = `
      <div class="snap-card">
        <div class="snap-section-title">酒馆脚本助手未启用</div>
        <div class="snap-note">当前酒馆未检测到已安装的酒馆助手（TavernHelper），该入口在主面板中会自动隐藏。</div>
      </div>
    `;
    shell.elSubFoot.classList.remove('is-pagination-bar');
    shell.elSubFoot.hidden = true;
    shell.elSubFoot.innerHTML = '';
    return;
  }

  const liveCat = Host.listTavernHelperScripts?.() || { global: [], local: [] };
  const globalList = Array.isArray(liveCat.global) ? liveCat.global : [];
  const localList = Array.isArray(liveCat.local) ? liveCat.local : [];
  const hsCounts = { global: globalList.length, local: localList.length };
  if (!d.scriptScopeManual) {
    d.scriptScope = pickDefaultNonEmptyScope(hsCounts, ['global', 'local']);
  }
  const curHsScope = d.scriptScope === 'local' ? 'local' : 'global';
  const activeList = curHsScope === 'local' ? localList : globalList;
  const activeLabel = curHsScope === 'local' ? '角色 / 预设局部脚本' : '全局脚本';
  const onCnt = activeList.filter(x => x.enabled).length;
  if (!d.foldMap || typeof d.foldMap !== 'object') d.foldMap = {};
  const chip = (sc, lbl) => {
    const cnt = hsCounts[sc];
    const txt = cnt > 0 ? `${lbl} ${cnt}` : `${lbl} <span class="snap-scope-zero">0</span>`;
    return `<button type="button" class="snap-chip ${curHsScope === sc ? 'active' : ''} ${cnt === 0 ? 'is-zero' : ''}" data-live-hs-scope="${sc}">${txt}</button>`;
  };

  shell.elSubBody.innerHTML = `
    <div class="snap-chip-strip">
      ${chip('global', '全局')}
      ${chip('local', '局部')}
    </div>
    <div class="snap-input-wrap snap-live-picker-search">
      ${ICONS.search}
      <input type="text" id="snap-live-scripts-search" spellcheck="false" placeholder="搜索脚本名或文件夹…" value="${escapeHtml(d.query || '')}" />
    </div>
    <div class="snap-card">
      <div class="snap-section-title"><span>${activeLabel}</span><span class="snap-badge" id="snap-live-hs-total-badge">${onCnt}/${activeList.length}</span></div>
      <div id="snap-live-scripts-results"></div>
    </div>
  `;
  renderLiveScriptsResults(shell, state, d);
}

export function renderLiveApiSubpage(shell, state, d = {}) {
  const api = Host.getCurrentApiConfig?.() || {};
  shell.elSubHead.innerHTML = renderLiveModuleHeader('API');
  shell.elSubBody.innerHTML = `
    <div class="snap-card snap-vs-api-card">
      ${renderApiKvListHtml(api, {
        revealApiUrl: !!d.revealApiUrl,
        profileBtnId: 'snap-live-api-profile-btn',
        profileTitle: '切换连接配置',
        urlToggleId: 'snap-live-api-url-toggle',
      })}
    </div>
  `;
  shell.elSubFoot.classList.remove('is-pagination-bar');
  shell.elSubFoot.hidden = true;
  shell.elSubFoot.innerHTML = '';
}


const HISTORY_KIND_LABELS = Object.freeze({
  'live-theme': '主题切换',
  'live-background': '背景切换',
  'live-api': 'API 切换',
  'live-scripts': '脚本调整',
  'wb-scheme': '世界书条目方案',
  'preset-scheme': '预设条目方案',
});

const HISTORY_PAGE_SIZE = 8;

export function renderHistorySubpage(shell, state, d = {}) {
  const history = state.store?.historyStack;
  const stack = Array.isArray(history) ? history.filter(e => e?.id) : [];
  const paged = paginateList(stack, d.page || 1, HISTORY_PAGE_SIZE), oldestId = stack.length ? stack.at(-1).id : '', clearArmed = !!shell.isConfirmArmed?.('history-clear');
  d.page = paged.page;
  shell.elSubHead.innerHTML = subHeadHtml('操作历史');
  shell.elSubBody.innerHTML = `
    <div class="snap-card snap-history-toolbar">
      ${stack.length >= 1 ? `<button type="button" class="snap-btn" data-history-restore="${escapeHtml(stack[0].id)}">撤销上一步</button>` : ''}
      ${stack.length >= 2 ? `<button type="button" class="snap-btn" data-history-restore="${escapeHtml(oldestId)}">回到最早记录</button>` : ''}
      <button type="button" class="snap-btn danger ${clearArmed ? 'is-armed armed' : ''}" data-history-clear ${stack.length ? '' : 'disabled'}>${clearArmed ? '确认清空历史' : '清空历史'}</button>
    </div>
    ${paged.items.map(e => {
      const st = e.state || {};
      const personaLabel = e.personaName || (st.personaId && !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(String(st.personaId)) ? st.personaId : '');
      const kindLabel = st.kind && st.kind !== 'quick-snapshot' ? (HISTORY_KIND_LABELS[st.kind] || '') : '';
      const bgLabel = st.background ? formatBackgroundDisplayName(st.background) : '';
      const details = [
        [ICONS.layers, st.presetName],
        [ICONS.user, personaLabel],
        [ICONS.book, e.bookCount ? `${e.bookCount} 本` : st.bookName],
        [ICONS.palette, st.themeName || (bgLabel && bgLabel !== '无' ? bgLabel : '')],
        [ICONS.edit, kindLabel],
      ].filter(([, v]) => v);
      const isOldest = e.id === oldestId, delArmed = !!shell.isConfirmArmed?.(`history-del:${e.id}`);
      return `
        <article class="snap-card snap-history-card">
          <div class="snap-history-head">
            <div class="snap-card-title">${escapeHtml(resolveHistoryTitle(e))}${isOldest ? ' <small>最早</small>' : ''}</div>
            <time class="snap-history-time">${escapeHtml(new Date(e.createdAt).toLocaleString())}</time>
          </div>
          <p class="snap-history-label">${escapeHtml(normalizeHistoryLabel(e.label))}</p>
          ${details.length ? `<div class="snap-plan-manifest">${details.map(([icon, v]) => `<span class="snap-manifest-pill">${icon || ''}<span>${escapeHtml(String(v))}</span></span>`).join('')}</div>` : ''}
          <div class="snap-history-actions">
            <button type="button" class="snap-btn compact" data-history-restore="${escapeHtml(e.id)}">回到此步</button>
            <button type="button" class="snap-btn compact danger ${delArmed ? 'is-armed armed' : ''}" data-history-delete="${escapeHtml(e.id)}">${delArmed ? '再点确认删除' : '删除'}</button>
          </div>
        </article>
      `;
    }).join('') || '<div class="snap-empty">暂无操作历史</div>'}
  `;

  const foot = shell?.elSubFoot;
  if (foot) {
    if (paged.totalPages > 1) {
      foot.classList.add('is-pagination-bar');
      foot.hidden = false;
      foot.innerHTML = renderPaginationBar({
        key: 'history',
        page: paged.page,
        totalPages: paged.totalPages,
        totalItems: paged.totalItems, showPageSize: true,
        pinned: true,
      });
    } else {
      foot.classList.remove('is-pagination-bar');
      foot.hidden = true;
      foot.innerHTML = '';
    }
  }
}
