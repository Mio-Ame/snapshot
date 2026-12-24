import { escapeHtml } from './core.js';

export function getDashboardRows(state) {
  const mounted = new Set([
    ...(state.globalWorldbooks || []),
    state.charWorldbooks?.primary,
    ...(state.charWorldbooks?.additional || []),
    state.chatWorldbook,
    state.currentPersona?.lorebook,
  ].filter(Boolean));
  const names = [...mounted];
  const enabledPrompts = (state.livePresetNorm?.prompts || []).filter(prompt => prompt.enabled).length;
  const regexCount = Math.max(0, Number(state.dashboardRegexCount) || 0);
  return [
    { id: 'char', label: '角色', value: state.charInfo?.name || '未选择角色', detail: state.charInfo?.name ? '酒馆当前角色' : '点击查看角色卡' },
    { id: 'user', label: 'User', value: state.currentPersona?.name || '未选择 User', detail: state.currentPersona?.name ? '酒馆当前生效人设' : '点击查看人设' },
    { id: 'worldbook', label: '世界书', value: `${names.length} 本`, detail: names.length ? `已启用 · ${names.slice(0, 2).join('、')}` : '当前没有挂载世界书' },
    { id: 'preset', label: '预设', value: state.loadedPresetName || '未读取预设', detail: `已启用 ${enabledPrompts} 个条目` },
    { id: 'regex', label: '正则', value: `${regexCount} 个已启用`, detail: '全局、当前角色与当前预设范围' },
  ];
}

export function renderDashboard(state) {
  return `
    <section class="snap-dashboard" aria-label="当前生效状态总览">
      <div class="snap-dashboard-heading">当前生效状态</div>
      ${getDashboardRows(state).map(row => `
        <button type="button" class="snap-dashboard-row" data-dashboard-tab="${row.id}" aria-label="查看${escapeHtml(row.label)}">
          <span class="snap-dashboard-label">${escapeHtml(row.label)}</span>
          <span class="snap-dashboard-copy">
            <strong>${escapeHtml(row.value)}</strong>
            <small>${escapeHtml(row.detail)}</small>
          </span>
          <span class="snap-dashboard-arrow" aria-hidden="true">›</span>
        </button>
      `).join('')}
    </section>
  `;
}
