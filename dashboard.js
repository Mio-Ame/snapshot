import { escapeHtml, formatApiSourceLabel } from './core.js';
import { ICONS } from './drawer.js';
import { estimateTokensFallback, formatTokenCount, formatTokenPct } from './token-stats.js';

function formatRegexSub(state, totalCount) {
  const b = state.dashboardRegexBreakdown;
  if (b && typeof b === 'object') {
    const parts = [];
    if (Number(b.global) > 0) parts.push(`全局${Number(b.global)}`);
    if (Number(b.character) > 0) parts.push(`角色${Number(b.character)}`);
    if (Number(b.preset) > 0) parts.push(`预设${Number(b.preset)}`);
    if (parts.length) return parts.join(' · ');
    return totalCount > 0 ? `${totalCount} 条` : '全局 0 · 角色 0';
  }
  return totalCount > 0 ? '全局 / 角色 / 预设' : '暂无启用';
}

export function getDashboardRows(state) {
  const mounted = new Set([
    ...(state.globalWorldbooks || []),
    state.charWorldbooks?.primary,
    ...(state.charWorldbooks?.additional || []),
    state.chatWorldbook,
    state.currentPersona?.lorebook,
  ].filter(Boolean));
  const rawNames = [...mounted];
  const displayNames = Array.isArray(state.dashboardWorldbookNames) && state.dashboardWorldbookNames.length
    ? state.dashboardWorldbookNames
    : rawNames;
  const enabledPrompts = ((state.currentPresetNorm || state.livePresetNorm)?.prompts || []).filter(prompt => prompt.enabled).length;
  const regexCount = Math.max(0, Number(state.dashboardRegexCount) || 0);
  const hasConversation = !!(state.charInfo?.name && state.chatId);
  const wbSub = displayNames.length ? displayNames.join('、') : '未挂载';
  const presetSub = state.loadedPresetName || '未选择预设';
  const regexSub = formatRegexSub(state, regexCount);
  return [
    { id: 'char', label: '角色', value: hasConversation ? state.charInfo.name : '未选择角色', detail: hasConversation ? '当前对话' : '点击查看角色卡' },
    { id: 'user', label: 'User', value: state.currentPersona?.name || '未选择 User', detail: state.currentPersona?.name ? '当前人设' : '点击查看人设' },
    { id: 'worldbook', label: '世界书', value: `${rawNames.length} 本`, detail: wbSub, count: rawNames.length },
    { id: 'preset', label: '预设', value: `${enabledPrompts} 条`, detail: presetSub, count: enabledPrompts },
    { id: 'regex', label: '正则', value: `${regexCount} 条`, detail: regexSub, count: regexCount },
  ];
}

function renderStackedBarHtml(stats) {
  const cats = (stats?.categories || []).filter(c => c.tokens > 0);
  const total = Math.max(0, Number(stats?.total) || 0);
  if (!cats.length || total <= 0) {
    return '<div class="snap-tok-stack is-empty" aria-hidden="true"></div>';
  }
  return `
    <div class="snap-tok-stack" role="img" aria-label="Token 构成比例">
      ${cats.map(c => {
        const pct = Math.max(0, Math.min(100, c.exactPct != null ? c.exactPct : c.pct));
        return `<span class="snap-tok-bar-seg" style="flex-grow:${Math.max(0.01, pct).toFixed(3)};background:var(${c.colorVar});min-width:3px;" title="${escapeHtml(c.label)}：${formatTokenCount(c.tokens)} (${escapeHtml(c.pctLabel)})"></span>`;
      }).join('')}
    </div>
  `;
}

function renderBookEntryTokenDrilldown(bookName, bookTokens, entries, showAll = false) {
  const enabledEntries = (Array.isArray(entries) ? entries : [])
    .filter(e => e && (typeof e.enabled === 'boolean' ? e.enabled : !e.disable))
    .map(e => {
      const tok = estimateTokensFallback(e.content || '');
      const isConst = e.constant === true || e.strategyType === 'constant';
      return {
        uid: e.uid,
        name: String(e.name || e.comment || `条目 #${e.uid}`).trim(),
        tokens: tok,
        isConst,
      };
    })
    .sort((a, b) => b.tokens - a.tokens);

  if (!enabledEntries.length) {
    return '<div class="snap-tok-entry-list"><div class="snap-tok-empty-sub">本书当前没有已启用的条目</div></div>';
  }
  const LIMIT = 30;
  const visible = showAll ? enabledEntries : enabledEntries.slice(0, LIMIT);
  const maxTok = Math.max(1, visible[0]?.tokens || 1);
  const totalRef = Math.max(1, enabledEntries.reduce((s, x) => s + x.tokens, 0));
  const bkEsc = escapeHtml(bookName);
  return `
    <div class="snap-tok-entry-list">
      ${visible.map(en => {
        const w = en.tokens > 0 ? Math.max(2, Math.round((en.tokens / maxTok) * 100)) : 0;
        const pct = formatTokenPct(en.tokens, totalRef);
        return `
          <div class="snap-tok-entry-row">
            <div class="snap-tok-entry-main">
              <div class="snap-tok-entry-top">
                <span class="snap-tok-entry-name" title="${escapeHtml(en.name)}">
                  <i class="snap-tok-dot ${en.isConst ? 'is-const' : 'is-trigger'}" aria-hidden="true"></i>
                  <span>${escapeHtml(en.name)}</span>
                </span>
                <span class="snap-tok-num">${formatTokenCount(en.tokens)} <em>${escapeHtml(pct)}</em></span>
              </div>
              <div class="snap-tok-mini-track" aria-hidden="true">
                <div class="snap-tok-mini-fill ${en.isConst ? 'is-const' : 'is-trigger'}" style="width:${w}%;"></div>
              </div>
            </div>
            <label class="snap-tok-entry-switch" title="关闭此条目">
              <input type="checkbox" data-token-entry-toggle="${bkEsc}" data-uid="${escapeHtml(String(en.uid))}" aria-label="关闭 ${escapeHtml(en.name)}" checked />
              <span class="snap-switch-track"></span>
            </label>
          </div>
        `;
      }).join('')}
      ${!showAll && enabledEntries.length > LIMIT ? `
        <button type="button" class="snap-btn compact snap-tok-show-all-btn" data-token-book-show-all="${bkEsc}">展开剩余 ${enabledEntries.length - LIMIT} 条（共 ${enabledEntries.length} 条）</button>
      ` : ''}
    </div>
  `;
}

function renderWorldbookDrilldownHtml(wb, {
  interactive = false,
  expandedTokenBooks = null,
  tokenShowAllEntries = null,
  bookEntriesMap = null,
} = {}) {
  if (!wb) return '';
  const totalWb = wb.constantTokens + wb.greenTokens;
  const constBarW = totalWb > 0 ? Math.max(wb.constantTokens > 0 ? 2 : 0, Math.round((wb.constantTokens / totalWb) * 100)) : 0;
  const greenBarW = totalWb > 0 ? Math.max(wb.greenTokens > 0 ? 2 : 0, Math.round((wb.greenTokens / totalWb) * 100)) : 0;
  const books = Array.isArray(wb.books) ? wb.books : [];
  const maxBookTok = books.reduce((m, b) => Math.max(m, b.tokens), 0);

  return `
    <div class="snap-tok-wb-drill">
      <div class="snap-tok-wb-split">
        <div class="snap-tok-wb-metric">
          <div class="snap-tok-wb-metric-head">
            <span class="snap-tok-wb-metric-label"><i class="snap-tok-dot is-const" aria-hidden="true"></i>常驻 · ${wb.constantCount} 条</span>
            <span class="snap-tok-num">${formatTokenCount(wb.constantTokens)} <em>${escapeHtml(wb.constantPctLabel)}</em></span>
          </div>
          <div class="snap-tok-mini-track" aria-hidden="true">
            <div class="snap-tok-mini-fill is-const" style="width:${constBarW}%;"></div>
          </div>
        </div>
        <div class="snap-tok-wb-metric">
          <div class="snap-tok-wb-metric-head">
            <span class="snap-tok-wb-metric-label"><i class="snap-tok-dot is-trigger" aria-hidden="true"></i>按词触发 · ${wb.greenCount} 条</span>
            <span class="snap-tok-num">${formatTokenCount(wb.greenTokens)} <em>${escapeHtml(wb.greenPctLabel)}</em></span>
          </div>
          <div class="snap-tok-mini-track" aria-hidden="true">
            <div class="snap-tok-mini-fill is-trigger" style="width:${greenBarW}%;"></div>
          </div>
        </div>
      </div>
      ${books.length ? `
        <div class="snap-tok-wb-books">
          ${books.map(b => {
            const relW = maxBookTok > 0 && b.tokens > 0 ? Math.max(2, Math.round((b.tokens / maxBookTok) * 100)) : 0;
            const status = b.status || 'ready';
            let rightHtml = `<span class="snap-tok-num">${formatTokenCount(b.tokens)} <em>${escapeHtml(b.pctLabel)}</em></span>`;
            let subMetaHtml = `<div class="snap-tok-book-meta">常驻 ${b.constantCount || 0} / 按词 ${b.greenCount || 0}</div>`;
            if (status === 'loading') {
              rightHtml = '<span class="snap-tok-num is-status">统计中…</span>';
              subMetaHtml = '';
            } else if (status === 'unreadable') {
              rightHtml = '<span class="snap-tok-num is-status is-warn">无法读取</span>';
              subMetaHtml = '';
            }
            const bkEsc = escapeHtml(b.name);
            const isBookExp = interactive && expandedTokenBooks instanceof Set && expandedTokenBooks.has(b.name);
            const canUnmount = interactive && (b.role === 'global' || b.role === 'primary' || b.role === 'additional' || b.role === 'chat');
            const unmountLabel = b.role === 'global' ? '关闭' : '解绑';
            const cachedEntries = isBookExp && bookEntriesMap?.get ? bookEntriesMap.get(b.name) : null;
            const entriesHtml = isBookExp
              ? (Array.isArray(cachedEntries)
                ? renderBookEntryTokenDrilldown(b.name, b.tokens, cachedEntries, tokenShowAllEntries instanceof Set && tokenShowAllEntries.has(b.name))
                : '<div class="snap-tok-entry-list"><div class="snap-tok-empty-sub">正在读取条目明细…</div></div>')
              : '';
            return `
              <div class="snap-tok-book-row ${status !== 'ready' ? `is-${status}` : ''} ${isBookExp ? 'is-expanded' : ''}">
                <div class="snap-tok-book-head">
                  ${interactive ? `
                    <button type="button" class="snap-tok-book-name is-clickable" data-token-book-expand="${bkEsc}" aria-expanded="${isBookExp ? 'true' : 'false'}" title="点击展开查看各条目 Token 占用">
                      <span class="snap-tok-book-chev ${isBookExp ? 'is-open' : ''}" aria-hidden="true">${ICONS.chevron}</span>
                      <span class="snap-tok-role-tag">${escapeHtml(b.roleTag || '附加')}</span>
                      <span class="snap-tok-book-title">${escapeHtml(b.displayName || b.name)}</span>
                    </button>
                  ` : `
                    <span class="snap-tok-book-name" title="${escapeHtml(b.name)}">
                      <span class="snap-tok-role-tag">${escapeHtml(b.roleTag || '附加')}</span>
                      <span class="snap-tok-book-title">${escapeHtml(b.displayName || b.name)}</span>
                    </span>
                  `}
                  <div class="snap-tok-book-right">
                    ${rightHtml}
                    ${canUnmount ? `<button type="button" class="snap-tok-book-unmount" data-token-book-unmount="${bkEsc}" data-token-book-role="${escapeHtml(b.role || 'global')}" title="直接${unmountLabel}此世界书">${unmountLabel}</button>` : ''}
                  </div>
                </div>
                ${subMetaHtml}
                <div class="snap-tok-mini-track" aria-hidden="true">
                  <div class="snap-tok-mini-fill is-wb" style="width:${status === 'ready' ? relW : 0}%;"></div>
                </div>
                ${entriesHtml}
              </div>
            `;
          }).join('')}
        </div>
      ` : '<div class="snap-tok-empty-sub">当前暂无启用世界书条目</div>'}
    </div>
  `;
}

export function renderTokenBreakdownRows(stats, {
  wbExpanded = false,
  wbToggleAttr = 'data-token-wb-toggle="1"',
  interactive = false,
  expandedTokenBooks = null,
  tokenShowAllEntries = null,
  bookEntriesMap = null,
} = {}) {
  if (!stats || !Array.isArray(stats.categories)) return '';
  const hasWbDrill = !!(stats.wbBreakdown && (stats.wbBreakdown.mountedCount > 0 || stats.wbBreakdown.enabledCount > 0));
  return `
    ${renderStackedBarHtml(stats)}
    <div class="snap-tok-cat-list">
      ${stats.categories.map(c => {
        const isWb = c.key === 'worldbook' && hasWbDrill;
        const valText = formatTokenCount(c.tokens);
        if (isWb) {
          return `
            <div class="snap-tok-wb-wrap ${wbExpanded ? 'is-open' : ''}">
              <button type="button" class="snap-tok-cat-row is-clickable" ${wbToggleAttr} aria-expanded="${wbExpanded ? 'true' : 'false'}">
                <span class="snap-tok-cat-left">
                  <i class="snap-tok-dot" style="background:var(${c.colorVar});" aria-hidden="true"></i>
                  <span class="snap-tok-cat-name">${escapeHtml(c.label)}</span>
                  <span class="snap-tok-wb-chev" aria-hidden="true">${ICONS.chevron}</span>
                </span>
                <span class="snap-tok-num"><strong>${escapeHtml(valText)}</strong><em>${escapeHtml(c.pctLabel)}</em></span>
              </button>
              ${wbExpanded ? renderWorldbookDrilldownHtml(stats.wbBreakdown, { interactive, expandedTokenBooks, tokenShowAllEntries, bookEntriesMap }) : ''}
            </div>
          `;
        }
        return `
          <div class="snap-tok-cat-row">
            <span class="snap-tok-cat-left">
              <i class="snap-tok-dot" style="background:var(${c.colorVar});" aria-hidden="true"></i>
              <span class="snap-tok-cat-name">${escapeHtml(c.label)}</span>
            </span>
            <span class="snap-tok-num"><strong>${escapeHtml(valText)}</strong><em>${escapeHtml(c.pctLabel)}</em></span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function renderTokenCardContent(stats, {
  mode = 'static',
  wbExpanded = false,
  wbToggleAttr = 'data-vs-token-wb-toggle="1"',
  interactive = false,
  expandedTokenBooks = null,
  tokenShowAllEntries = null,
  bookEntriesMap = null,
} = {}) {
  if (!stats) {
    return '<div class="snap-tok-empty">暂无 Token 统计数据</div>';
  }
  const totalStr = formatTokenCount(stats.total);
  const estBadge = stats.approx ? '<span class="snap-tok-est-badge">估算</span>' : '';
  const subParts = [];
  if (stats.isActual) {
    if (stats.replyTokens > 0) subParts.push(`含回复 ${formatTokenCount(stats.replyTokens)} Token`);
    else subParts.push('最近一次生成实际提示词构成');
  } else {
    const verb = mode === 'static' ? '已收录' : '已挂载';
    if (stats.mountedBookCount > 0 || stats.enabledEntryCount > 0) {
      subParts.push(`${verb} ${stats.mountedBookCount} 本世界书 · 启用 ${stats.enabledEntryCount} 条`);
    } else {
      subParts.push(mode === 'static' ? '静态配置 Token 构成（不含聊天历史）' : '未挂载世界书');
    }
  }
  return `
    <div class="snap-tok-hero">
      <div class="snap-tok-hero-main">
        <strong class="snap-tok-total">${escapeHtml(totalStr)}</strong>
        ${estBadge}
      </div>
      <div class="snap-tok-sub">${escapeHtml(subParts.join(' · '))}</div>
    </div>
    ${renderTokenBreakdownRows(stats, { wbExpanded, wbToggleAttr, interactive, expandedTokenBooks, tokenShowAllEntries, bookEntriesMap })}
  `;
}

export function renderTokenMicroBar(stats, expanded = false, {
  viewMode = 'estimate',
  actualStats = null,
  wbExpanded = false,
  expandedTokenBooks = null,
  tokenShowAllEntries = null,
  bookEntriesMap = null,
} = {}) {
  if (!stats) return '';
  const activeMode = viewMode === 'actual' ? 'actual' : 'estimate';
  const hasActual = !!(actualStats && actualStats.total >= 0 && actualStats.isActual);
  const activeStats = activeMode === 'actual' ? actualStats : stats;
  const compactTotal = formatTokenCount(stats.total, { compact: true });
  const estTag = stats.approx ? ' · 估算' : '';
  const summary = `当前上下文 ${compactTotal}${estTag}`;

  let bodyHtml = '';
  if (expanded) {
    const segHtml = `
      <div class="snap-tok-head-row">
        <span class="snap-tok-head-title">Token 结构</span>
        <div class="snap-tok-seg" role="tablist" aria-label="Token 统计视角">
          <button type="button" role="tab" aria-selected="${activeMode === 'estimate'}" class="${activeMode === 'estimate' ? 'active' : ''}" data-token-view="estimate">当前预估</button>
          <button type="button" role="tab" aria-selected="${activeMode === 'actual'}" class="${activeMode === 'actual' ? 'active' : ''} ${hasActual ? '' : 'is-muted'}" data-token-view="actual">上轮实际</button>
        </div>
      </div>
    `;
    const innerHtml = (activeMode === 'actual' && !hasActual)
      ? '<div class="snap-tok-empty">发送一轮对话后可查看上轮实际构成</div>'
      : renderTokenCardContent(activeStats, {
          mode: activeMode,
          wbExpanded,
          wbToggleAttr: 'data-token-wb-toggle="1"',
          interactive: activeMode === 'estimate',
          expandedTokenBooks,
          tokenShowAllEntries,
          bookEntriesMap,
        });
    bodyHtml = `<div class="snap-token-bar-body">${segHtml}${innerHtml}</div>`;
  }

  return `
    <div class="snap-token-bar ${expanded ? 'is-open' : ''}" id="snap-token-bar">
      <button type="button" class="snap-token-bar-toggle" id="snap-token-bar-toggle" aria-expanded="${expanded ? 'true' : 'false'}">
        <span class="snap-token-bar-label">
          <span class="snap-tok-summary-text">${escapeHtml(summary)}</span>
          ${stats.mountedBookCount > 0 ? `<span class="snap-tok-summary-sub">· ${stats.mountedBookCount} 本书</span>` : ''}
        </span>
        <span class="snap-token-bar-chev" aria-hidden="true">${ICONS.chevron}</span>
      </button>
      ${bodyHtml}
    </div>
  `;
}

export function renderDashboard(state) {
  const rows = getDashboardRows(state);
  const char = rows.find(row => row.id === 'char');
  const user = rows.find(row => row.id === 'user');
  const worldbook = rows.find(row => row.id === 'worldbook');
  const preset = rows.find(row => row.id === 'preset');
  const regex = rows.find(row => row.id === 'regex');
  const charAvatar = state.chatId && state.charInfo?.avatar
    ? `/thumbnail?type=avatar&file=${encodeURIComponent(state.charInfo.avatar)}`
    : '';
  const bust = state.currentPersona?.avatar_id ? state.avatarCacheBust?.[state.currentPersona.avatar_id] : '';
  const userAvatar = state.currentPersona?.avatar_id
    ? `/User Avatars/${encodeURIComponent(state.currentPersona.avatar_id)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`
    : '';
  const avatarTile = (id, label, title, status, avatar, icon, current, showDot = current) => `
    <button type="button" class="snap-dashboard-persona snap-dashboard-tile" data-dashboard-tab="${id}" aria-label="查看${escapeHtml(label)}：${escapeHtml(title)}">
      <span class="snap-dashboard-avatar">${avatar ? `<img class="snap-thumb-img" src="${escapeHtml(avatar)}" alt="" loading="eager" decoding="async" />` : icon}</span>
      <span class="snap-dashboard-persona-copy"><strong title="${escapeHtml(title)}">${escapeHtml(title)}</strong><small>${current && showDot ? '<i aria-hidden="true"></i>' : ''}<span class="snap-dashboard-status-text">${escapeHtml(status)}</span></small></span>
    </button>`;
  const statTile = (id, title, count, unit, sub, icon) => `
    <button type="button" class="snap-dashboard-stat snap-dashboard-tile" data-dashboard-tab="${id}" aria-label="查看${escapeHtml(title)}">
      <span class="snap-dashboard-stat-eyebrow">${icon}<span>${escapeHtml(title)}</span></span>
      <span class="snap-dashboard-stat-value"><strong>${count}</strong><span>${unit}</span></span>
      <small class="snap-dashboard-stat-sub" title="${escapeHtml(sub)}">${escapeHtml(sub)}</small>
    </button>`;
  return `
    <section class="snap-dashboard" aria-label="当前生效状态">
      <div class="snap-dashboard-personas">
        ${avatarTile('char', '角色', char.value, char.detail, charAvatar, ICONS.user, !!(state.charInfo?.name && state.chatId))}
        ${avatarTile('user', 'User', user.value, state.currentPersona ? '当前人设' : user.detail, userAvatar, ICONS.user, !!state.currentPersona, false)}
      </div>
      <div class="snap-dashboard-stats">
        ${statTile('worldbook', '世界书', worldbook.count, '本', worldbook.detail, ICONS.book)}
        ${statTile('preset', '预设', preset.count, '条', preset.detail, ICONS.layers)}
        ${statTile('regex', '正则', regex.count, '条', regex.detail, ICONS.code)}
      </div>
      ${state.liveTokenStats ? renderTokenMicroBar(state.liveTokenStats, !!state.tokenBarExpanded, {
        viewMode: state.tokenViewMode || 'estimate',
        actualStats: state.lastActualTokenStats || null,
        wbExpanded: !!state.tokenWbExpanded,
        expandedTokenBooks: state.tokenExpandedBooks,
        tokenShowAllEntries: state.tokenShowAllEntries,
        bookEntriesMap: state.bookEntriesCache,
      }) : ''}
    </section>
  `;
}

const INTERNAL_BG_LABELS = {
  __transparent: '透明',
  transparent: '透明',
  __none: '无',
  none: '无',
  __default: '默认',
  default: '默认',
};

const EXTRA_API_SOURCE_LABELS = {
  custom: '自定义反代',
  openai: 'OpenAI',
  claude: 'Claude',
  makersuite: 'Google AI Studio',
  vertexai: 'Vertex AI',
  openrouter: 'OpenRouter',
  deepseek: 'DeepSeek',
  mistralai: 'Mistral',
  cohere: 'Cohere',
  perplexity: 'Perplexity',
  groq: 'Groq',
  xai: 'xAI',
};

export function formatBackgroundDisplayName(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '无';
  const low = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(INTERNAL_BG_LABELS, low)) {
    return INTERNAL_BG_LABELS[low];
  }
  const stripped = trimmed.replace(/\.(?:png|jpe?g|gif|webp|avif|svg|bmp)$/i, '').trim();
  const strippedLow = stripped.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(INTERNAL_BG_LABELS, strippedLow)) {
    return INTERNAL_BG_LABELS[strippedLow];
  }
  return stripped || '无';
}

export function formatApiSourceDisplay(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '自定义配置';
  const low = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(EXTRA_API_SOURCE_LABELS, low)) {
    return EXTRA_API_SOURCE_LABELS[low];
  }
  const coreLabel = formatApiSourceLabel(trimmed);
  if (coreLabel && coreLabel.toLowerCase() !== low) return coreLabel;
  return trimmed;
}

function formatHelperScriptsSub(hs) {
  const on = Math.max(0, Number(hs?.on) || 0);
  const total = Math.max(0, Number(hs?.total) || 0);
  if (total <= 0) return '暂无脚本';
  const gOn = Number(hs?.globalOn);
  const lOn = Number(hs?.localOn);
  if (Number.isFinite(gOn) && Number.isFinite(lOn)) {
    const parts = [];
    if (gOn > 0) parts.push(`全局 ${gOn}`);
    if (lOn > 0) parts.push(`角色 ${lOn}`);
    if (parts.length) return parts.join(' · ');
  }
  if (Array.isArray(hs?.enabledNames) && hs.enabledNames.length) {
    return hs.enabledNames.slice(0, 2).join('、');
  }
  return on > 0 ? '全局 / 局部' : '全部关闭';
}

export function getDashboardExtensionItems(state) {
  const apiName = String(state?.liveApiSummary || '').trim() || '未配置';
  const apiSub = formatApiSourceDisplay(state?.liveApiSource);
  const themeName = String(state?.liveThemeName || '').trim() || '默认主题';
  const bgDisplay = formatBackgroundDisplayName(state?.liveBackgroundName);
  const items = [
    {
      id: 'api',
      label: 'API',
      value: apiName,
      sub: apiSub,
      icon: 'cpu',
    },
    {
      id: 'theme',
      label: '美化主题',
      value: themeName,
      sub: `背景 · ${bgDisplay}`,
      icon: 'palette',
    },
  ];
  if (state?.tavernHelperAvailable) {
    const hs = state.liveHelperScriptStats || { on: 0, total: 0 };
    const on = Math.max(0, Number(hs.on) || 0);
    const total = Math.max(0, Number(hs.total) || 0);
    items.push({
      id: 'scripts',
      label: '酒馆脚本助手',
      value: `${on}/${total}`,
      sub: formatHelperScriptsSub(hs),
      icon: 'shield',
    });
  }
  return items;
}

export function renderStatusHeroSection(state, { heroTheme = 'minimal' } = {}) {
  const rows = getDashboardRows(state || {});
  const char = rows.find(r => r.id === 'char') || { value: '未选择角色', detail: '轻点选择角色卡' };
  const user = rows.find(r => r.id === 'user') || { value: '未选择 User', detail: '轻点选择人设' };
  const hasChar = !!(state?.charInfo?.name && state?.chatId);
  const charAvatar = hasChar && state?.charInfo?.avatar
    ? `/thumbnail?type=avatar&file=${encodeURIComponent(state.charInfo.avatar)}`
    : '';
  const curPersona = state?.currentPersona || null;
  const bust = curPersona?.avatar_id ? state?.avatarCacheBust?.[curPersona.avatar_id] : '';
  const userAvatar = curPersona?.avatar_id
    ? `/User Avatars/${encodeURIComponent(curPersona.avatar_id)}${bust ? `?t=${encodeURIComponent(bust)}` : ''}`
    : '';

  const activeSnap = state?.store?.activeSnapshotId
    ? (state.store?.snapshots || []).find(s => s?.id === state.store.activeSnapshotId)
    : null;
  const charSub = hasChar
    ? (String(activeSnap?.charVersionName || '').trim() || '当前对话')
    : '轻点选择角色卡';
  const userVersion = curPersona
    ? (String(curPersona.title || curPersona.versionName || '').trim() || '默认原版')
    : '';

  return `
    <section class="snap-bento-hero" data-hero-theme="${escapeHtml(heroTheme)}" aria-label="角色与人设">
      <button type="button" class="snap-bento-hero-card snap-dashboard-tile" data-dashboard-tab="char" aria-label="查看角色：${escapeHtml(char.value)}">
        <span class="snap-bento-avatar ${charAvatar ? '' : 'is-placeholder'}">
          ${charAvatar ? `<img class="snap-thumb-img" src="${escapeHtml(charAvatar)}" alt="" loading="eager" decoding="async" />` : ICONS.user}
        </span>
        <span class="snap-bento-hero-body">
          <span class="snap-bento-hero-eyebrow">角色</span>
          <strong class="snap-bento-hero-name" title="${escapeHtml(char.value)}">${escapeHtml(char.value)}</strong>
          <span class="snap-bento-hero-meta" title="${escapeHtml(charSub)}">${hasChar ? '<i class="snap-bento-live-dot" aria-hidden="true"></i>' : ''}<span>${escapeHtml(charSub)}</span></span>
        </span>
      </button>
      <button type="button" class="snap-bento-hero-card snap-dashboard-tile" data-dashboard-tab="user" aria-label="查看 User：${escapeHtml(user.value)}">
        <span class="snap-bento-avatar ${userAvatar ? '' : 'is-placeholder'}">
          ${userAvatar ? `<img class="snap-thumb-img" src="${escapeHtml(userAvatar)}" alt="" loading="eager" decoding="async" />` : ICONS.user}
        </span>
        <span class="snap-bento-hero-body">
          <span class="snap-bento-hero-eyebrow">User 人设</span>
          <strong class="snap-bento-hero-name" title="${escapeHtml(user.value)}">${escapeHtml(user.value)}</strong>
          ${userVersion
            ? `<span class="snap-bento-ver-pill" title="${escapeHtml(userVersion)}">${escapeHtml(userVersion)}</span>`
            : '<span class="snap-bento-hero-meta"><span>轻点选择人设</span></span>'}
        </span>
      </button>
    </section>
  `;
}

export function getBentoModuleItems(state) {
  const rows = getDashboardRows(state || {});
  const wb = rows.find(r => r.id === 'worldbook') || { count: 0, detail: '未挂载' };
  const pr = rows.find(r => r.id === 'preset') || { count: 0, detail: '未选择预设' };
  const rg = rows.find(r => r.id === 'regex') || { count: 0, detail: '暂无启用' };
  const extItems = getDashboardExtensionItems(state || {});
  const coreItems = [
    {
      id: 'worldbook',
      routeType: 'tab',
      label: '世界书',
      metric: `${wb.count}`,
      unit: '本',
      sub: wb.detail,
      icon: 'book',
    },
    {
      id: 'preset',
      routeType: 'tab',
      label: '预设',
      metric: `${pr.count}`,
      unit: '条',
      sub: pr.detail,
      icon: 'layers',
    },
    {
      id: 'regex',
      routeType: 'tab',
      label: '正则',
      metric: `${rg.count}`,
      unit: '条',
      sub: rg.detail,
      icon: 'code',
    },
  ];
  const liveItems = extItems.map(item => ({
    id: item.id,
    routeType: 'live',
    label: item.label,
    metric: item.value,
    unit: '',
    sub: item.sub,
    icon: item.icon,
  }));
  return [...coreItems, ...liveItems];
}

export function renderCurrentStatusDashboard(state) {
  const modules = getBentoModuleItems(state || {});
  const bentoHtml = modules.map(item => {
    const routeAttr = item.routeType === 'live'
      ? `data-live-module="${escapeHtml(item.id)}"`
      : `data-dashboard-tab="${escapeHtml(item.id)}"`;
    const isNumeric = !!item.unit || /^\d+(?:\/\d+)?$/.test(String(item.metric || ''));
    return `
      <button type="button" class="snap-bento-card snap-dashboard-tile" ${routeAttr} aria-label="查看${escapeHtml(item.label)}：${escapeHtml(item.metric)}${escapeHtml(item.unit)}">
        <span class="snap-bento-card-head">
          <span class="snap-bento-card-ico" aria-hidden="true">${ICONS[item.icon] || ''}</span>
          <span class="snap-bento-card-title">${escapeHtml(item.label)}</span>
        </span>
        <span class="snap-bento-card-metric ${isNumeric ? 'is-num' : 'is-text'}" title="${escapeHtml(item.metric)}${escapeHtml(item.unit)}">
          <strong>${escapeHtml(item.metric)}</strong>${item.unit ? `<em>${escapeHtml(item.unit)}</em>` : ''}
        </span>
        <span class="snap-bento-card-sub" title="${escapeHtml(item.sub)}">${escapeHtml(item.sub)}</span>
      </button>
    `;
  }).join('');

  const tokenBarHtml = state?.liveTokenStats
    ? renderTokenMicroBar(state.liveTokenStats, !!state.tokenBarExpanded, {
        viewMode: state.tokenViewMode || 'estimate',
        actualStats: state.lastActualTokenStats || null,
        wbExpanded: !!state.tokenWbExpanded,
        expandedTokenBooks: state.tokenExpandedBooks,
        tokenShowAllEntries: state.tokenShowAllEntries,
        bookEntriesMap: state.bookEntriesCache,
      })
    : '';

  return `
    <div class="snap-status-view" id="snap-status-view">
      ${renderStatusHeroSection(state)}
      <section class="snap-bento-section" aria-label="核心模块与外观">
        <div class="snap-bento-grid">
          ${bentoHtml}
        </div>
      </section>
      ${tokenBarHtml ? `<section class="snap-bento-token-wrap" aria-label="当前上下文 Token 分布">${tokenBarHtml}</section>` : ''}
    </div>
  `;
}
