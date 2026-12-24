import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';

export function getDashboardRows(state) {
  const mounted = new Set([
    ...(state.globalWorldbooks || []),
    state.charWorldbooks?.primary,
    ...(state.charWorldbooks?.additional || []),
    state.chatWorldbook,
    state.currentPersona?.lorebook,
  ].filter(Boolean));
  const names = [...mounted];
  const enabledPrompts = ((state.currentPresetNorm || state.livePresetNorm)?.prompts || []).filter(prompt => prompt.enabled).length;
  const regexCount = Math.max(0, Number(state.dashboardRegexCount) || 0);
  const hasConversation = !!(state.charInfo?.name && state.chatId);
  return [
    { id: 'char', label: '角色', value: hasConversation ? state.charInfo.name : '未选择角色', detail: hasConversation ? '当前对话' : '点击查看角色卡' },
    { id: 'user', label: 'User', value: state.currentPersona?.name || '未选择 User', detail: state.currentPersona?.name ? '酒馆当前生效人设' : '点击查看人设' },
    { id: 'worldbook', label: '世界书', value: `${names.length} 本`, detail: names.length ? `已启用 · ${names.slice(0, 2).join('、')}` : '当前没有挂载世界书' },
    { id: 'preset', label: '预设', value: state.loadedPresetName || '未读取预设', detail: `已启用 ${enabledPrompts} 个条目`, count: enabledPrompts },
    { id: 'regex', label: '正则', value: `${regexCount} 个已启用`, detail: '全局、当前角色与当前预设范围', count: regexCount },
  ];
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
      <span class="snap-dashboard-persona-copy"><strong>${escapeHtml(title)}</strong><small class="${current ? 'is-current' : ''}">${current && showDot ? '<i aria-hidden="true"></i>' : ''}${escapeHtml(status)}</small></span>
    </button>`;
  const statTile = (id, title, main, detail, icon) => `
    <button type="button" class="snap-dashboard-stat snap-dashboard-tile" data-dashboard-tab="${id}" aria-label="查看${escapeHtml(title)}">
      <span class="snap-dashboard-stat-icon">${icon}</span>
      <strong>${escapeHtml(main)}</strong>
      <span class="snap-dashboard-stat-title">${escapeHtml(title)}</span>
      <small>${escapeHtml(detail)}</small>
    </button>`;
  return `
    <section class="snap-dashboard" aria-label="当前生效状态">
      <div class="snap-dashboard-personas">
        ${avatarTile('char', '角色', char.value, char.detail, charAvatar, ICONS.user, !!(state.charInfo?.name && state.chatId))}
        ${avatarTile('user', 'User', user.value, state.currentPersona ? '当前人设' : user.detail, userAvatar, ICONS.user, !!state.currentPersona, false)}
      </div>
      <div class="snap-dashboard-stats">
        ${statTile('worldbook', '世界书', worldbook.value, worldbook.detail, ICONS.book)}
        ${statTile('preset', '预设', preset.value, `已开 ${preset.count} 条`, ICONS.layers)}
        ${statTile('regex', '正则', `${regex.count} 条启用`, '当前范围', ICONS.code)}
      </div>
    </section>
  `;
}
