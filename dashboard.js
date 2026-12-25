import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';
import { formatTokenCompact } from './token-stats.js';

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

export function renderTokenBreakdownRows(stats) {
  if (!stats || !Array.isArray(stats.items)) return '';
  const greenItems = Array.isArray(stats.greenItems) ? stats.greenItems : [];
  const baseKeys = new Set(['preset', 'character', 'persona']);
  const baseRows = stats.items.filter(it => baseKeys.has(it.key));
  const charWbBlue = stats.items.find(it => it.key === 'charWorldbook');
  const otherWbBlue = stats.items.find(it => it.key === 'otherWorldbook');
  const charWbGreen = greenItems.find(g => g.key === 'charWorldbookGreen');
  const otherWbGreen = greenItems.find(g => g.key === 'otherWorldbookGreen');

  const renderBarRow = (label, item, dot = '') => {
    if (!item) return '';
    return `
      <div class="snap-token-row">
        <div class="snap-token-row-head">
          <span class="snap-token-row-label">${dot ? `<i class="snap-tok-dot is-${dot}" aria-hidden="true"></i>` : ''}${escapeHtml(label)}</span>
          <strong>${escapeHtml(formatTokenCompact(item.tokens, { approx: stats.approx }))} (${item.pct}%)</strong>
        </div>
        <div class="snap-token-track" aria-hidden="true">
          <div class="snap-token-fill" style="width:${item.pct}%;"></div>
        </div>
      </div>
    `;
  };
  const renderGreenRow = (label, g) => {
    if (!g) return '';
    return `
      <div class="snap-token-green-row">
        <span class="snap-token-row-label"><i class="snap-tok-dot is-green" aria-hidden="true"></i>${escapeHtml(label)}</span>
        <strong>${g.count} 条 · ${escapeHtml(formatTokenCompact(g.tokens, { approx: stats.approx }))} Token</strong>
      </div>
    `;
  };

  const greenCount = Math.max(0, Number(stats.greenEntryCount) || 0);
  const greenTotal = Math.max(0, Number(stats.greenTotalTokens) || 0);

  return `
    ${baseRows.map(it => renderBarRow(it.label, it)).join('')}
    ${(charWbBlue || otherWbBlue || charWbGreen || otherWbGreen) ? `
      <div class="snap-token-wb-section">
        ${(charWbBlue || charWbGreen) ? `
          <div class="snap-token-wb-pair">
            <div class="snap-token-wb-group-title">角色世界书</div>
            ${renderBarRow('蓝灯常驻', charWbBlue, 'blue')}
            ${renderGreenRow('绿灯按词', charWbGreen)}
          </div>
        ` : ''}
        ${(otherWbBlue || otherWbGreen) ? `
          <div class="snap-token-wb-pair">
            <div class="snap-token-wb-group-title">其他世界书</div>
            ${renderBarRow('蓝灯常驻', otherWbBlue, 'blue')}
            ${renderGreenRow('绿灯按词', otherWbGreen)}
          </div>
        ` : ''}
      </div>
    ` : ''}
    <div class="snap-token-foot">
      <span>常驻总计 ${escapeHtml(formatTokenCompact(stats.total, { approx: stats.approx }))} Token</span>
      <span>绿灯池 ${greenCount} 条 · ${escapeHtml(formatTokenCompact(greenTotal, { approx: stats.approx }))} Token</span>
    </div>
  `;
}

export function renderTokenMicroBar(stats, expanded = false) {
  if (!stats) return '';
  const greenTotal = Math.max(0, Number(stats.greenTotalTokens) || 0);
  const summary = greenTotal > 0
    ? `常驻 ${formatTokenCompact(stats.total, { approx: stats.approx })} · 绿灯 +${formatTokenCompact(greenTotal, { approx: stats.approx })} Token`
    : `常驻 ${formatTokenCompact(stats.total, { approx: stats.approx })} Token`;
  return `
    <div class="snap-token-bar ${expanded ? 'is-open' : ''}" id="snap-token-bar">
      <button type="button" class="snap-token-bar-toggle" id="snap-token-bar-toggle" aria-expanded="${expanded ? 'true' : 'false'}">
        <span class="snap-token-bar-label">${escapeHtml(summary)}</span>
        <span class="snap-token-bar-chev" aria-hidden="true">${ICONS.chevron}</span>
      </button>
      ${expanded ? `<div class="snap-token-bar-body">${renderTokenBreakdownRows(stats)}</div>` : ''}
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
      <span class="snap-dashboard-avatar">${avatar ? `<img class="snap-thumb-img" src="${escapeHtml(avatar)}" alt="" loading="lazy" decoding="async" />` : icon}</span>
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
      ${state.liveTokenStats ? renderTokenMicroBar(state.liveTokenStats, !!state.tokenBarExpanded) : ''}
    </section>
  `;
}
