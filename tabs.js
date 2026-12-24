// Main header, 5 tab renderers (Snapshots, User, Worldbook, Preset, Regex), and footer
// adapted for the 340–380px liquid-glass drawer in Snapshot · 快照管家.

import {
  buildPersonaMergePlan,
  buildPresetRenderNodes,
  computeLineDiff,
  detectProliferatedPersonas,
  escapeHtml,
  formatTimeShort,
  formatWorldbookDisplay,
  inspectTagHygiene,
  normalizeText,
  resolveBindingForContext,
} from './core.js';
import {
  Host,
  buildCombinedCharNameMap,
  getOrganizerSettings,
  getRegexEngineState,
  hasActiveOrganizer,
  isRegexModuleEnabled,
} from './api.js';
import { ICONS } from './drawer.js';

export const MAIN_TABS = Object.freeze([
  { id: 'snapshots', label: '快照' },
  { id: 'user', label: 'User' },
  { id: 'worldbook', label: '世界书' },
  { id: 'preset', label: '预设' },
  { id: 'regex', label: '正则' },
]);

export function viewingPersona(state) {
  const cur = state.currentPersona;
  if (!state.viewPersonaId) return cur;
  if (cur && state.viewPersonaId === cur.avatar_id) return cur;
  return state.personas.find(p => p.avatar_id === state.viewPersonaId) || cur;
}

export function isViewingForeignPersona(state) {
  return !!(state.currentPersona && state.viewPersonaId
    && state.viewPersonaId !== state.currentPersona.avatar_id
    && state.personas.some(p => p.avatar_id === state.viewPersonaId));
}

export function viewingPresetName(state) {
  return state.viewPresetName || state.loadedPresetName;
}

export function isViewingForeignPreset(state) {
  return !!state.viewPresetName && state.viewPresetName !== state.loadedPresetName;
}

export function presetFoldKey(state, id) {
  return `${viewingPresetName(state)}::${id}`;
}

export function isPresetGroupCollapsed(state, group, { autoExpand = false } = {}) {
  const key = presetFoldKey(state, group.id);
  if (Object.prototype.hasOwnProperty.call(state.presetFoldState, key)) {
    return !!state.presetFoldState[key];
  }
  if (autoExpand) return false;
  if (state.store.settings.presetGroupsDefaultCollapsed !== false) return true;
  return !!group.collapsed;
}

export function visiblePresetGroupNodes(state) {
  const { nodes } = buildPresetRenderNodes(state.livePresetNorm, {
    search: state.presetSearch,
    onlyOn: state.presetOnlyOn,
  });
  return nodes.filter(n => n.type === 'group');
}

export function presetNodeCollapsed(state, node) {
  return isPresetGroupCollapsed(state, node.group, { autoExpand: !state.presetOnlyOn && !!node.forceExpand });
}

export function renderHeader(shell, state) {
  const parts = [];
  if (state.charInfo?.name) parts.push(`角色: ${state.charInfo.name}`);
  if (state.currentPersona?.name) parts.push(`User: ${state.currentPersona.name}`);
  const subtitle = parts.length ? parts.join(' · ') : '未选择角色 · 独立管理中';

  shell.elHeader.innerHTML = `
    <div class="snap-brand">
      <div class="snap-title">Snapshot · 快照管家</div>
      <div class="snap-subtitle" title="${escapeHtml(subtitle)}">${escapeHtml(subtitle)}</div>
    </div>
    <div class="snap-head-actions">
      <button type="button" class="snap-icon-btn" id="snap-open-skin-btn" title="外观 / DIY 皮肤">${ICONS.palette}</button>
      <button type="button" class="snap-icon-btn" id="snap-open-settings-btn" title="设置与备份">${ICONS.settings}</button>
      <button type="button" class="snap-icon-btn" id="snap-refresh-btn" title="刷新实时状态">${ICONS.refresh}</button>
      <button type="button" class="snap-icon-btn" id="snap-close-btn" title="收起抽屉">${ICONS.close}</button>
    </div>
  `;
}

export function renderTabs(shell, state) {
  shell.elTabs.innerHTML = MAIN_TABS.map(t => `
    <button type="button" class="snap-tab ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}" aria-selected="${state.tab === t.id}">
      ${escapeHtml(t.label)}
    </button>
  `).join('');
}

export function renderFooter(shell, state) {
  let meta = '';
  if (state.tab === 'snapshots') meta = `共 ${state.store.snapshots.length} 份快照`;
  else if (state.tab === 'user') meta = `共 ${state.personas.length} 个 User`;
  else if (state.tab === 'worldbook') meta = state.activeBook ? `当前: ${state.activeBook}` : '暂无世界书';
  else if (state.tab === 'preset') meta = viewingPresetName(state) ? `预设: ${viewingPresetName(state)}` : '暂无预设';
  else meta = `范围: ${state.regexScope === 'character' ? '角色' : state.regexScope === 'preset' ? '预设' : '全局'}`;

  shell.elFooter.innerHTML = `
    <span class="snap-foot-meta" title="${escapeHtml(meta)}">${escapeHtml(meta)}</span>
    <button type="button" class="snap-btn primary" id="snap-save-new-btn">${ICONS.camera}<span>保存快照</span></button>
  `;
}

// =========================
// Tab 1: Snapshots
// =========================

export function renderSnapshotsTab(shell, state) {
  const snaps = state.store.snapshots;
  const groups = Array.from(new Set(snaps.map(s => s.group).filter(Boolean)));
  if (state.snapGroup && !groups.includes(state.snapGroup)) state.snapGroup = '';
  const autoOn = !!state.store.settings.autoApplyBindings;

  shell.elToolbar.innerHTML = `
    <div class="snap-tb-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-search-input" spellcheck="false" placeholder="搜索快照名称、分组或备注…" value="${escapeHtml(state.snapSearch)}" />
      </div>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${autoOn ? 'active' : ''}" id="snap-auto-bind-chip" title="切聊天或角色时自动切回绑定快照">自动切换: ${autoOn ? '开' : '关'}</button>
      <button type="button" class="snap-chip ${state.snapBatchMode ? 'active' : ''}" id="snap-batch-btn">${state.snapBatchMode ? '退出批量' : '批量管理'}</button>
      <button type="button" class="snap-chip" id="snap-preset-sync-open-btn">预设迁移</button>
      <button type="button" class="snap-chip ${state.snapGroup === '' ? 'active' : ''}" data-snap-group="">全部 ${snaps.length}</button>
      ${groups.map(g => `<button type="button" class="snap-chip ${state.snapGroup === g ? 'active' : ''}" data-snap-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
    </div>
  `;

  const q = normalizeText(state.snapSearch);
  const filtered = snaps.filter(s => {
    if (state.snapGroup && s.group !== state.snapGroup) return false;
    if (q && !normalizeText(`${s.name} ${s.group} ${s.note}`).includes(q)) return false;
    return true;
  });

  const bound = resolveBindingForContext(state.store.bindings, state.chatId, state.charInfo.id);
  const boundSnap = bound ? snaps.find(s => s.id === bound.snapshotId) : null;

  let html = '';
  if (state.snapBatchMode) {
    const shownIds = filtered.map(s => s.id);
    const allSelected = shownIds.length > 0 && shownIds.every(id => state.snapSelectedIds.has(id));
    const selCount = state.snapSelectedIds.size;
    const delArmed = shell.isConfirmArmed('snap-batch-del');
    html += `
      <div class="snap-strip ${delArmed ? 'is-danger' : ''}">
        <span>批量已选 <strong>${selCount}</strong> / ${filtered.length}</span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact" id="snap-batch-all-btn">${allSelected ? '取消全选' : '全选'}</button>
          <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" id="snap-batch-del-btn" ${selCount ? '' : 'disabled'}>${delArmed ? '再点确认删除' : `删除(${selCount})`}</button>
        </div>
      </div>
    `;
  } else if (boundSnap) {
    const srcText = bound.source === 'chat' ? '本聊天' : '本角色';
    const unbindArmed = shell.isConfirmArmed(`unbind:${bound.source}`);
    html += `
      <div class="snap-strip is-ok">
        <span>${srcText}绑定：<strong>${escapeHtml(boundSnap.name)}</strong></span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact primary" data-snap-apply="${escapeHtml(boundSnap.id)}">应用</button>
          <button type="button" class="snap-btn compact ${unbindArmed ? 'danger armed' : ''}" data-unbind-src="${bound.source}">${unbindArmed ? '确认解绑' : '解绑'}</button>
        </div>
      </div>
    `;
  }

  if (!filtered.length) {
    html += `
      <div class="snap-empty">
        <span>${snaps.length ? '没有匹配的快照' : '在各 Tab 调好状态后，点击右下角「保存快照」即可记录'}</span>
        ${!snaps.length ? `<button type="button" class="snap-btn primary" data-open-save-snap>${ICONS.camera}<span>保存第一份快照</span></button>` : ''}
      </div>
    `;
    shell.elBody.innerHTML = html;
    return;
  }

  html += filtered.map(s => {
    const badges = [];
    if (s.scope.persona && s.persona) {
      const pv = s.persona.versionName ? `${s.persona.name}·${s.persona.versionName}` : s.persona.name;
      badges.push(`<span class="snap-badge accent">User: ${escapeHtml(pv)}</span>`);
    }
    if (s.scope.worldbooks && s.worldbooks) {
      const n = Object.keys(s.worldbooks.entries || {}).length;
      badges.push(`<span class="snap-badge">世界书 ${n}</span>`);
      if (Array.isArray(s.worldbooks.deletedBooks) && s.worldbooks.deletedBooks.length) {
        badges.push(`<span class="snap-badge warn">已删书 ${s.worldbooks.deletedBooks.length}</span>`);
      }
    }
    if (s.scope.preset && s.preset) badges.push(`<span class="snap-badge">预设: ${escapeHtml(s.preset.name || '当前')}</span>`);
    if (s.scope.api && s.api) badges.push(`<span class="snap-badge">API: ${escapeHtml(s.api.profileName || s.api.model || s.api.source || 'API')}</span>`);
    if (s.scope.regex && s.regex) badges.push('<span class="snap-badge">正则</span>');

    const isChatBound = state.chatId && state.store.bindings.chats[state.chatId] === s.id;
    const isCharBound = state.charInfo.id && state.store.bindings.characters[state.charInfo.id] === s.id;
    const checked = state.snapSelectedIds.has(s.id);
    const delArmed = shell.isConfirmArmed(`snap-del:${s.id}`);
    const ovArmed = shell.isConfirmArmed(`snap-ov:${s.id}`);
    const sid = escapeHtml(s.id);

    return `
      <div class="snap-card ${state.snapBatchMode && checked ? 'is-selected' : ''}">
        <div class="snap-card-head">
          <div class="snap-row" style="gap:4px;">
            ${state.snapBatchMode ? `<input type="checkbox" data-snap-check="${sid}" ${checked ? 'checked' : ''} style="accent-color:var(--snap-accent);cursor:pointer;" />` : ''}
            <span class="snap-card-title">${escapeHtml(s.name)}</span>
            ${s.group ? `<span class="snap-badge">${escapeHtml(s.group)}</span>` : ''}
            ${isChatBound ? '<span class="snap-badge ok">聊天</span>' : ''}
            ${isCharBound ? '<span class="snap-badge ok">角色</span>' : ''}
          </div>
          <span class="snap-badge">${formatTimeShort(s.updatedAt)}</span>
        </div>
        <div class="snap-card-meta">${badges.join('')}</div>
        ${s.note ? `<div class="snap-note">${escapeHtml(s.note)}</div>` : ''}
        ${state.snapBatchMode ? '' : `
          <div class="snap-chip-strip">
            <button type="button" class="snap-btn compact primary" data-snap-apply="${sid}">${ICONS.play}<span>应用</span></button>
            <button type="button" class="snap-btn compact soft" data-snap-view="${sid}">${ICONS.eye}<span>详情</span></button>
            <button type="button" class="snap-btn compact" data-snap-edit="${sid}">${ICONS.edit}<span>改名</span></button>
            <button type="button" class="snap-btn compact ${ovArmed ? 'warn armed' : ''}" data-snap-overwrite="${sid}">${ovArmed ? '确认覆盖' : '覆盖'}</button>
            <button type="button" class="snap-btn compact" data-snap-bind="${sid}">${ICONS.link}<span>绑定</span></button>
            <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" data-snap-del="${sid}">${delArmed ? '确认删' : ICONS.trash}</button>
          </div>
        `}
      </div>
    `;
  }).join('');

  shell.elBody.innerHTML = html;
}

// =========================
// Tab 2: User Personas
// =========================

function makeSnippet(text, rawQuery) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '空描述';
  const q = normalizeText(rawQuery);
  if (!q) return clean.slice(0, 68);
  const idx = normalizeText(clean).indexOf(q);
  if (idx < 0) return clean.slice(0, 68);
  const start = Math.max(0, idx - 16);
  return (start > 0 ? '…' : '') + clean.slice(start, start + 68) + (start + 68 < clean.length ? '…' : '');
}

function renderPersonaMergeCandidateList(shell, state) {
  const listEl = shell.shadow.getElementById('snap-merge-cand-list');
  if (!listEl) return;
  const m = state.userMerge;
  const q = normalizeText(m.query);
  const cands = state.personas.filter(p => {
    if (p.avatar_id === m.keepId) return false;
    if (!q) return true;
    return normalizeText(`${p.name} ${p.description}`).includes(q);
  });
  if (!cands.length) {
    listEl.innerHTML = '<div class="snap-note">没有匹配的其他分身</div>';
    return;
  }
  listEl.innerHTML = cands.map(p => {
    const aid = escapeHtml(p.avatar_id);
    const checked = m.absorbIds.includes(p.avatar_id);
    return `
      <label class="snap-check-item snap-card" style="padding:6px 8px;">
        <input type="checkbox" data-merge-cand="${aid}" ${checked ? 'checked' : ''} />
        <div style="min-width:0;flex:1;">
          <div class="snap-entry-name">${escapeHtml(p.name)} <span class="snap-badge">${String(p.description || '').length} 字</span></div>
          <div class="snap-entry-preview">${escapeHtml(makeSnippet(p.description, m.query))}</div>
        </div>
      </label>
    `;
  }).join('');
}

export function renderUserTab(shell, state) {
  const curP = state.currentPersona;
  const viewP = viewingPersona(state);
  const foreign = isViewingForeignPersona(state);
  const pVersions = curP ? (state.store.personaVersions[curP.avatar_id] || []) : [];
  const dupGroups = detectProliferatedPersonas(state.personas);

  const opts = state.personas.map(p =>
    `<option value="${escapeHtml(p.avatar_id)}" ${viewP && p.avatar_id === viewP.avatar_id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  ).join('');

  shell.elToolbar.innerHTML = `
    <div class="snap-tb-row">
      <select class="snap-select" id="snap-persona-select" style="flex:1;" title="浏览不会切换酒馆当前 User">${opts || '<option value="">无可用 User</option>'}</select>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userInlineEditor === 'rename' ? 'active' : ''}" id="snap-p-rename-btn" ${curP && !foreign ? '' : 'disabled'}>改名</button>
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userInlineEditor === 'body' ? 'active' : ''}" id="snap-p-edit-btn" ${curP && !foreign ? '' : 'disabled'}>编辑正文</button>
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userInlineEditor === 'savever' ? 'active' : ''}" id="snap-p-savever-btn" ${curP && !foreign ? '' : 'disabled'}>存为版本</button>
      <button type="button" class="snap-chip ${state.userView === 'diff' ? 'active' : ''}" id="snap-p-diff-btn" ${curP && !foreign && pVersions.length ? '' : 'disabled'}>对比</button>
      <button type="button" class="snap-chip ${state.userView === 'merge' ? 'active' : ''}" id="snap-p-merge-btn" ${foreign ? 'disabled' : ''}>整理分身${dupGroups.length ? ` (${dupGroups.length})` : ''}</button>
    </div>
  `;

  if (!viewP) {
    shell.elBody.innerHTML = '<div class="snap-empty">未读取到酒馆 User 人设</div>';
    return;
  }

  // Foreign persona read-only preview (never silently switches host!)
  if (foreign) {
    const switchArmed = shell.isConfirmArmed('persona-switch');
    const desc = String(viewP.description || '');
    const vCount = (state.store.personaVersions[viewP.avatar_id] || []).length;
    shell.elBody.innerHTML = `
      <div class="snap-strip ${switchArmed ? 'is-warn' : ''}">
        <span>${switchArmed ? `确认把酒馆当前 User 切换为「${escapeHtml(viewP.name)}」？` : `查看中「${escapeHtml(viewP.name)}」· 未切换`}</span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact ${switchArmed ? 'warn armed' : 'primary'}" id="snap-p-use-btn">${switchArmed ? '确认切换' : '设为当前'}</button>
          <button type="button" class="snap-btn compact" id="snap-p-back-cur-btn">看回当前</button>
        </div>
      </div>
      <div class="snap-card">
        <div class="snap-card-head">
          <span class="snap-card-title">${escapeHtml(viewP.name)}</span>
          <span class="snap-badge">${desc.length} 字 · 版本 ${vCount}</span>
        </div>
        ${viewP.lorebook ? `<div class="snap-card-meta"><span class="snap-badge">绑定世界书: ${escapeHtml(viewP.lorebook)}</span></div>` : ''}
        <pre class="snap-pre" style="max-height:360px;">${escapeHtml(desc || '暂无正文')}</pre>
      </div>
    `;
    return;
  }

  // Diff view
  if (state.userView === 'diff') {
    const choices = [{ id: '__live__', name: '当前实时正文', description: curP.description }, ...pVersions];
    const leftId = state.userDiff.leftId || (pVersions[0]?.id || '__live__');
    const rightId = state.userDiff.rightId || '__live__';
    const leftItem = choices.find(c => c.id === leftId) || choices[0];
    const rightItem = choices.find(c => c.id === rightId) || choices[0];
    const diffLines = computeLineDiff(leftItem?.description || '', rightItem?.description || '');
    shell.elBody.innerHTML = `
      <div class="snap-strip">
        <strong>版本差异对比</strong>
        <button type="button" class="snap-btn compact" id="snap-p-subview-back">${ICONS.back}<span>返回</span></button>
      </div>
      <div class="snap-card">
        <div class="snap-row">
          <select class="snap-select" id="snap-diff-left" style="flex:1;">
            ${choices.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === leftId ? 'selected' : ''}>旧: ${escapeHtml(c.name)}</option>`).join('')}
          </select>
          <select class="snap-select" id="snap-diff-right" style="flex:1;">
            ${choices.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === rightId ? 'selected' : ''}>新: ${escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="snap-diff-box">
          ${diffLines.length ? diffLines.map(ln => {
            const prefix = ln.type === 'del' ? '- ' : ln.type === 'add' ? '+ ' : '  ';
            return `<div class="snap-diff-line ${ln.type}">${escapeHtml(prefix + ln.text)}</div>`;
          }).join('') : '<div class="snap-note" style="padding:8px;">两版正文完全一致</div>'}
        </div>
      </div>
    `;
    return;
  }

  // Merge proliferated personas view
  if (state.userView === 'merge') {
    const m = state.userMerge;
    const keepId = m.keepId || curP.avatar_id;
    m.keepId = keepId;
    const keepObj = state.personas.find(p => p.avatar_id === keepId);
    const existing = keepObj ? (state.store.personaVersions[keepObj.avatar_id] || []) : [];
    const plan = buildPersonaMergePlan(state.personas, keepId, m.absorbIds, existing);
    const orphans = Array.isArray(m.orphanAvatars) ? m.orphanAvatars : [];
    const cleanArmed = shell.isConfirmArmed('clean-orphans');
    const mergeArmed = shell.isConfirmArmed('persona-merge-run');

    shell.elBody.innerHTML = `
      <div class="snap-strip">
        <strong>整理分身</strong>
        <div class="snap-row-nowrap">
          ${state.lastPersonaMergeUndo ? '<button type="button" class="snap-btn compact soft" id="snap-merge-undo-btn">撤销上次</button>' : ''}
          <button type="button" class="snap-btn compact" id="snap-p-subview-back">${ICONS.back}<span>返回</span></button>
        </div>
      </div>
      ${orphans.length ? `
        <div class="snap-strip is-warn">
          <span>检测到 ${orphans.length} 个未命名残留头像</span>
          <button type="button" class="snap-btn compact danger ${cleanArmed ? 'armed' : ''}" id="snap-clean-orphans-btn">${cleanArmed ? '确认清理' : '清理'}</button>
        </div>
      ` : ''}
      <div class="snap-card">
        <div class="snap-section-title">1. 保留的主 User 槽位</div>
        ${dupGroups.length ? `
          <div class="snap-chip-strip">
            ${dupGroups.map((g, i) => `<button type="button" class="snap-chip" data-merge-group="${i}">${escapeHtml(g.baseName)} (${g.items.length})</button>`).join('')}
          </div>
        ` : ''}
        <select class="snap-select" id="snap-merge-keep" style="width:100%;">
          ${state.personas.map(p => `<option value="${escapeHtml(p.avatar_id)}" ${p.avatar_id === keepId ? 'selected' : ''}>${escapeHtml(p.name)} (${String(p.description || '').length} 字)</option>`).join('')}
        </select>
      </div>
      <div class="snap-card">
        <div class="snap-section-title">2. 勾选待收纳分身</div>
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-merge-search" spellcheck="false" placeholder="筛选分身…" value="${escapeHtml(m.query || '')}" />
        </div>
        <div class="snap-scroll-list" id="snap-merge-cand-list"></div>
      </div>
      <div class="snap-card">
        <div class="snap-section-title">3. 确认整理方案</div>
        ${plan.candidates.length ? plan.candidates.map(c => `<div class="snap-note">• 「${escapeHtml(c.name)}」→ 内部版本「${escapeHtml(c.versionName)}」</div>`).join('') : '<div class="snap-note">请先勾选至少一个分身</div>'}
        <label class="snap-check-item">
          <input type="checkbox" id="snap-merge-del-old" ${m.deleteOld ? 'checked' : ''} />
          <span>收纳后移出酒馆原生列表（可撤销/放回）</span>
        </label>
        <button type="button" class="snap-btn ${mergeArmed ? 'danger armed' : 'primary'}" id="snap-merge-run-btn" ${plan.candidates.length ? '' : 'disabled'}>
          ${mergeArmed ? `再点确认收纳 ${plan.candidates.length} 个分身` : `收纳 ${plan.candidates.length} 个分身`}
        </button>
      </div>
    `;
    renderPersonaMergeCandidateList(shell, state);
    return;
  }

  // Main User view
  const q = normalizeText(state.userSearch);
  const matchingVer = pVersions.find(v => String(v.description || '') === String(curP.description || '') && (!v.displayName || v.displayName === curP.name));
  const filteredVersions = pVersions.filter(v => !q || normalizeText(`${v.name} ${v.displayName} ${v.description}`).includes(q));

  let html = `
    <div class="snap-card">
      <div class="snap-card-head">
        <div class="snap-row" style="gap:5px;">
          <span class="snap-card-title">${escapeHtml(curP.name)}</span>
          <span class="snap-badge accent">当前使用</span>
        </div>
        <span class="snap-badge">${String(curP.description || '').length} 字</span>
      </div>
      ${curP.lorebook ? `<div class="snap-card-meta"><span class="snap-badge">绑定世界书: ${escapeHtml(curP.lorebook)}</span></div>` : ''}
      ${state.userInlineEditor === 'rename' ? `
        <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
          <input type="text" class="snap-input" id="snap-p-rename-input" spellcheck="false" value="${escapeHtml(curP.name)}" placeholder="输入新名字…" />
          <div class="snap-inline-foot">
            <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
            <button type="button" class="snap-btn compact primary" id="snap-p-rename-save">保存名字</button>
          </div>
        </div>
      ` : state.userInlineEditor === 'body' ? `
        <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
          <textarea class="snap-textarea" id="snap-p-body-input" spellcheck="false">${escapeHtml(curP.description || '')}</textarea>
          <div class="snap-inline-foot">
            <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
            <button type="button" class="snap-btn compact primary" id="snap-p-body-save">保存正文</button>
          </div>
        </div>
      ` : state.userInlineEditor === 'savever' ? `
        <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
          <input type="text" class="snap-input" id="snap-pv-new-name" spellcheck="false" placeholder="版本名称（如：古风版）" />
          <input type="text" class="snap-input" id="snap-pv-new-dn" spellcheck="false" value="${escapeHtml(curP.name)}" placeholder="切换时 User 名字（留空沿用当前）" />
          <div class="snap-inline-foot">
            <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
            <button type="button" class="snap-btn compact primary" id="snap-pv-create-save">存为版本</button>
          </div>
        </div>
      ` : `<div class="snap-note">${escapeHtml(makeSnippet(curP.description, state.userSearch))}</div>`}
    </div>
    <div class="snap-tb-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-user-search" spellcheck="false" placeholder="搜索内部版本名称或正文…" value="${escapeHtml(state.userSearch)}" />
      </div>
      ${state.userSearch ? '<button type="button" class="snap-btn compact" id="snap-user-search-clear">清空</button>' : ''}
    </div>
  `;

  if (!filteredVersions.length) {
    html += `<div class="snap-empty"><span>${pVersions.length ? '没有匹配的内部版本' : '暂无内部版本。点上方「存为版本」或「整理分身」统一管理一槽多版。'}</span></div>`;
  } else {
    html += `<div class="snap-entry-list">` + filteredVersions.map(v => {
      const vid = escapeHtml(v.id);
      const isCur = matchingVer && matchingVer.id === v.id;
      const expanded = state.expandedPvIds.has(v.id);
      const delArmed = shell.isConfirmArmed(`pv-del:${v.id}`);
      return `
        <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}">
          <div class="snap-entry-row ${isCur ? 'is-on' : ''}">
            <button type="button" class="snap-entry-main" data-pv-toggle-open="${vid}">
              <span class="snap-entry-chev">${ICONS.chevron}</span>
              <div class="snap-entry-text">
                <div class="snap-entry-name">${escapeHtml(v.name)} ${isCur ? '<span class="snap-badge accent">使用中</span>' : ''}</div>
                <div class="snap-entry-preview">${escapeHtml(makeSnippet(v.description, state.userSearch))}</div>
              </div>
            </button>
            <button type="button" class="snap-btn compact ${isCur ? '' : 'primary'}" data-pv-apply="${vid}" ${isCur ? 'disabled' : ''}>${isCur ? '当前' : '切换'}</button>
            <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" data-pv-del="${vid}">${delArmed ? '确认' : ICONS.trash}</button>
          </div>
          ${expanded ? `
            <div class="snap-inline-panel">
              <input type="text" class="snap-input" spellcheck="false" data-pv-name="${vid}" value="${escapeHtml(v.name)}" placeholder="版本名" />
              <input type="text" class="snap-input" spellcheck="false" data-pv-dn="${vid}" value="${escapeHtml(v.displayName || '')}" placeholder="切换时 User 名字（留空沿用当前）" />
              <textarea class="snap-textarea" spellcheck="false" data-pv-desc="${vid}">${escapeHtml(v.description || '')}</textarea>
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" data-pv-release="${vid}">放回原生</button>
                <button type="button" class="snap-btn compact" data-pv-close="${vid}">收起</button>
                <button type="button" class="snap-btn compact primary" data-pv-save="${vid}">保存</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('') + `</div>`;
  }

  shell.elBody.innerHTML = html;
}

// =========================
// Tab 3: Worldbook
// =========================

export function buildWorldbookInlinePanelHtml(e, warnList, uidKey) {
  const tokens = Math.ceil(String(e.content || '').replace(/[\x00-\x7f]+/g, t => 'x'.repeat(Math.ceil(t.length / 4))).length);
  const k = escapeHtml(uidKey);
  return `
    <div class="snap-inline-panel" data-wb-panel="${k}">
      <div class="snap-inline-meta">
        <span>顺序 ${e.order} · 约 ${tokens} tok</span>
        ${warnList.length ? `<span class="snap-badge warn">${ICONS.warn} ${escapeHtml(warnList.join('；'))}</span>` : ''}
      </div>
      <div class="snap-row">
        <input type="text" class="snap-input" style="flex:1;min-width:120px;" spellcheck="false" data-wb-name="${k}" value="${escapeHtml(e.name || '')}" placeholder="条目名称" />
        <select class="snap-select" data-wb-strategy="${k}">
          <option value="constant" ${e.strategyType === 'constant' ? 'selected' : ''}>蓝灯常驻</option>
          <option value="selective" ${e.strategyType === 'selective' ? 'selected' : ''}>绿灯触发</option>
          <option value="vectorized" ${e.strategyType === 'vectorized' ? 'selected' : ''}>向量</option>
        </select>
      </div>
      <textarea class="snap-textarea" spellcheck="false" data-wb-content="${k}">${escapeHtml(e.content || '')}</textarea>
      <details class="snap-details">
        <summary>触发词 / 位置 / 深度</summary>
        <div class="snap-field">
          <label>触发词（逗号分隔）<input type="text" class="snap-input" spellcheck="false" data-wb-keys="${k}" value="${escapeHtml((e.keys || []).join(', '))}" /></label>
          <div class="snap-row">
            <label style="flex:1;">位置<select class="snap-select" style="width:100%;" data-wb-pos="${k}">
              ${['角色前', '角色后', '作者注释前', '作者注释后', '聊天深度', '示例对话前', '示例对话后', 'Outlet'].map((nm, pos) => `<option value="${pos}" ${e.position === pos ? 'selected' : ''}>${nm}</option>`).join('')}
              ${e.position > 7 ? `<option value="${e.position}" selected>位置 ${e.position}</option>` : ''}
            </select></label>
            <label style="width:76px;">深度<input type="number" min="0" step="1" class="snap-input" style="width:100%;" data-wb-depth="${k}" value="${e.depth}" /></label>
          </div>
        </div>
      </details>
      <div class="snap-inline-foot">
        <button type="button" class="snap-btn compact" data-wb-tall="${k}" aria-pressed="false">加高</button>
        <button type="button" class="snap-btn compact" data-wb-copy="${k}">${ICONS.copy}</button>
        <button type="button" class="snap-btn compact" data-wb-close="${k}">收起</button>
        <button type="button" class="snap-btn compact primary" data-wb-save="${k}">保存</button>
      </div>
    </div>
  `;
}

export function renderWorldbookTab(shell, state, entries = []) {
  const activeBook = state.activeBook;
  const isPinned = activeBook && state.store.settings.pinnedWorldbooks.includes(activeBook);
  const isGlobal = activeBook && state.globalWorldbooks.includes(activeBook);
  const org = getOrganizerSettings();
  const hasOrg = hasActiveOrganizer();
  const fmt = activeBook ? formatWorldbookDisplay(activeBook, org, buildCombinedCharNameMap(org)) : null;
  const label = fmt ? fmt.primary : '选择世界书';
  const allOffArmed = shell.isConfirmArmed('wb-all-off');

  shell.elToolbar.innerHTML = `
    <div class="snap-tb-row">
      <button type="button" class="snap-btn" id="snap-book-picker-btn" style="flex:1;justify-content:space-between;min-width:0;">
        <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(label)}</span>
        ${ICONS.chevron}
      </button>
      <button type="button" class="snap-icon-btn ${isPinned ? 'pinned' : ''}" id="snap-pin-book-btn" title="${isPinned ? '取消置顶' : '置顶常用'}" ${activeBook ? '' : 'disabled'}>${isPinned ? ICONS.starFill : ICONS.star}</button>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${isGlobal ? 'active' : ''}" id="snap-wb-global-btn" ${activeBook ? '' : 'disabled'}>${isGlobal ? '已全局启用' : '全局启用'}</button>
      ${hasOrg ? '<button type="button" class="snap-chip" id="snap-open-wbo-btn">整理分组</button>' : ''}
      <button type="button" class="snap-chip" id="snap-wb-new-btn" ${activeBook ? '' : 'disabled'}>${ICONS.plus}新建</button>
      <button type="button" class="snap-chip" id="snap-wb-copy-btn" ${activeBook ? '' : 'disabled'}>${ICONS.copy}复制已开</button>
      <button type="button" class="snap-chip ${state.wbOnlyOn ? 'active' : ''}" id="snap-wb-onlyon-btn">只看已开</button>
      <button type="button" class="snap-chip danger ${allOffArmed ? 'armed' : ''}" id="snap-wb-alloff-btn" ${activeBook ? '' : 'disabled'}>${allOffArmed ? '确认全关' : '全关'}</button>
    </div>
  `;

  if (!activeBook) {
    shell.elBody.innerHTML = '<div class="snap-empty">酒馆中暂无世界书</div>';
    return;
  }

  const hygiene = inspectTagHygiene(entries);
  const q = normalizeText(state.wbEntrySearch);
  const filtered = entries.filter(e => {
    if (state.wbOnlyOn && !e.enabled) return false;
    if (q && !normalizeText(`${e.name} ${e.content}`).includes(q)) return false;
    return true;
  });

  let html = `
    <div class="snap-input-wrap" style="flex:0 0 auto;">
      ${ICONS.search}
      <input type="text" id="snap-wb-search" spellcheck="false" placeholder="搜索条目标题或正文…" value="${escapeHtml(state.wbEntrySearch)}" />
    </div>
  `;

  if (hygiene.unclosedCount > 0 || hygiene.duplicateTags.length > 0) {
    const notes = [];
    if (hygiene.unclosedCount > 0) notes.push(`${hygiene.unclosedCount} 条未闭合标签`);
    if (hygiene.duplicateTags.length > 0) notes.push(`重复标签 ${hygiene.duplicateTags.map(d => `<${d.tag}>`).join(' ')}`);
    html += `
      <button type="button" class="snap-strip is-warn" id="snap-wb-jump-hygiene" style="cursor:pointer;text-align:left;">
        <span>${ICONS.warn} ${escapeHtml(notes.join(' · '))}</span>
        <span class="snap-badge warn">定位</span>
      </button>
    `;
  }

  if (!filtered.length) {
    html += `<div class="snap-empty">${entries.length ? '没有匹配的条目' : '当前世界书暂无条目'}</div>`;
    shell.elBody.innerHTML = html;
    return;
  }

  html += `<div class="snap-entry-list">` + filtered.map(e => {
    const uidKey = String(e.uid);
    const k = escapeHtml(uidKey);
    const h = hygiene.byUid[uidKey];
    const warnList = h ? [
      h.unclosed.length ? `未闭合: ${h.unclosed.join(', ')}` : '',
      h.duplicateTags.length ? `重复: ${h.duplicateTags.join(', ')}` : '',
    ].filter(Boolean) : [];
    const expanded = state.expandedWbUids.has(uidKey);
    const snippet = String(e.content || '').replace(/\s+/g, ' ').trim().slice(0, 62);
    return `
      <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}" data-wb-wrap="${k}">
        <div class="snap-entry-row ${e.enabled ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-wb-open="${k}">
            <span class="snap-entry-chev">${ICONS.chevron}</span>
            <span class="snap-dot ${e.strategyType}"></span>
            <div class="snap-entry-text">
              <div class="snap-entry-name">${escapeHtml(e.name)}</div>
              <div class="snap-entry-preview">${escapeHtml(snippet || '空正文')}</div>
            </div>
            ${warnList.length ? `<span class="snap-badge warn" title="${escapeHtml(warnList.join('；'))}">${ICONS.warn}</span>` : ''}
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!e.enabled}" data-wb-toggle="${k}"></button>
        </div>
        ${expanded ? buildWorldbookInlinePanelHtml(e, warnList, uidKey) : ''}
      </div>
    `;
  }).join('') + `</div>`;

  shell.elBody.innerHTML = html;
}

// =========================
// Tab 4: Preset
// =========================

function renderPresetPromptRowHtml(state, p) {
  const isPh = p.marker || typeof p.content !== 'string';
  const roleShort = isPh ? '占位' : (p.role === 'user' ? 'USR' : p.role === 'assistant' ? 'AST' : 'SYS');
  const snippet = isPh ? '酒馆原生占位槽位' : String(p.content || '').replace(/\s+/g, ' ').trim().slice(0, 62);
  const expanded = !isPh && state.expandedPresetIds.has(p.id);
  const pid = escapeHtml(p.id);
  const foreign = isViewingForeignPreset(state);

  return `
    <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}" data-pr-wrap="${pid}">
      <div class="snap-entry-row ${p.enabled ? 'is-on' : ''}">
        <button type="button" class="snap-entry-main" data-pr-open="${pid}">
          ${!isPh ? `<span class="snap-entry-chev">${ICONS.chevron}</span>` : ''}
          <span class="snap-role-tag ${isPh ? 'placeholder' : ''}">${roleShort}</span>
          <div class="snap-entry-text">
            <div class="snap-entry-name">${escapeHtml(p.name || p.id)}</div>
            <div class="snap-entry-preview">${escapeHtml(snippet || '空正文')}</div>
          </div>
        </button>
        <button type="button" class="snap-switch" role="switch" aria-checked="${!!p.enabled}" data-pr-toggle="${pid}" ${foreign ? 'disabled' : ''}></button>
      </div>
      ${expanded ? `
        <div class="snap-inline-panel">
          <div class="snap-inline-meta">
            <span>${foreign ? '只读查看' : '原地编辑'}</span>
            <span>${String(p.content || '').length} 字</span>
          </div>
          <input type="text" class="snap-input" spellcheck="false" data-pr-name="${pid}" value="${escapeHtml(p.name || '')}" ${foreign ? 'readonly' : ''} />
          <textarea class="snap-textarea" spellcheck="false" data-pr-content="${pid}" ${foreign ? 'readonly' : ''}>${escapeHtml(p.content || '')}</textarea>
          <div class="snap-inline-foot">
            <button type="button" class="snap-btn compact" data-pr-copy="${pid}">${ICONS.copy}</button>
            <button type="button" class="snap-btn compact" data-pr-close="${pid}">收起</button>
            ${foreign ? '' : `<button type="button" class="snap-btn compact primary" data-pr-save="${pid}">保存</button>`}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderPresetTab(shell, state) {
  const viewName = viewingPresetName(state);
  const foreign = isViewingForeignPreset(state);
  const presetOpts = state.presets.map(name =>
    `<option value="${escapeHtml(name)}" ${name === viewName ? 'selected' : ''}>${escapeHtml(name)}</option>`
  ).join('');
  const groupNodes = visiblePresetGroupNodes(state);
  const anyExpanded = groupNodes.some(n => !presetNodeCollapsed(state, n));
  const defFoldOn = state.store.settings.presetGroupsDefaultCollapsed !== false;
  const onCount = (state.livePresetNorm.prompts || []).filter(p => p.enabled).length;
  const saveArmed = shell.isConfirmArmed('preset-save-disk');

  shell.elToolbar.innerHTML = `
    <div class="snap-tb-row">
      <select class="snap-select" id="snap-preset-select" style="flex:1;" title="浏览不会切换酒馆当前预设">${presetOpts || '<option value="">无可用预设</option>'}</select>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip" id="snap-pr-sync-btn" ${foreign ? 'disabled' : ''}>同步到快照</button>
      <button type="button" class="snap-chip ${saveArmed ? 'danger armed' : ''}" id="snap-pr-save-disk-btn" ${foreign ? 'disabled' : ''}>${saveArmed ? '确认写入文件' : '保存预设'}</button>
      ${groupNodes.length ? `<button type="button" class="snap-chip" id="snap-pr-fold-all-btn">${anyExpanded ? '全部折叠' : '全部展开'}</button>` : ''}
      ${groupNodes.length ? `<button type="button" class="snap-chip ${defFoldOn ? 'active' : ''}" id="snap-pr-def-fold-btn">默认折叠: ${defFoldOn ? '开' : '关'}</button>` : ''}
      <button type="button" class="snap-chip ${state.presetOnlyOn ? 'active' : ''}" id="snap-pr-onlyon-btn">${state.presetOnlyOn ? `只看已开 · ${onCount}` : '只看已开'}</button>
    </div>
  `;

  let html = `
    <div class="snap-input-wrap" style="flex:0 0 auto;">
      ${ICONS.search}
      <input type="text" id="snap-pr-search" spellcheck="false" placeholder="搜索分组、提示词标题或正文…" value="${escapeHtml(state.presetSearch)}" />
    </div>
  `;

  if (foreign) {
    const useArmed = shell.isConfirmArmed('preset-switch');
    html += `
      <div class="snap-strip ${useArmed ? 'is-warn' : ''}">
        <span>${useArmed ? `确认切换预设为「${escapeHtml(state.viewPresetName)}」？` : `查看中「${escapeHtml(state.viewPresetName)}」· 未切换`}</span>
        <div class="snap-row-nowrap">
          <button type="button" class="snap-btn compact ${useArmed ? 'warn armed' : 'primary'}" id="snap-pr-use-btn">${useArmed ? '确认切换' : '设为当前'}</button>
          <button type="button" class="snap-btn compact" id="snap-pr-back-cur-btn">看回当前</button>
        </div>
      </div>
    `;
  }

  const { nodes } = buildPresetRenderNodes(state.livePresetNorm, {
    search: state.presetSearch,
    onlyOn: state.presetOnlyOn,
  });

  if (!nodes.length) {
    html += `<div class="snap-empty">${state.livePresetNorm.prompts.length ? '没有匹配的提示词' : '未能读取当前预设条目'}</div>`;
    shell.elBody.innerHTML = html;
    return;
  }

  html += `<div class="snap-entry-list">` + nodes.map(node => {
    if (node.type === 'prompt') return renderPresetPromptRowHtml(state, node.prompt);
    const g = node.group;
    const collapsed = presetNodeCollapsed(state, node);
    const gid = escapeHtml(g.id);
    return `
      <div class="snap-group-box ${collapsed ? 'is-collapsed' : ''} ${g.enabled ? '' : 'is-disabled'}">
        <div class="snap-group-head">
          <button type="button" class="snap-group-toggle" data-prg-fold="${gid}">
            <span class="snap-group-chev">${ICONS.chevron}</span>
            <span class="snap-group-name">${escapeHtml(g.name)}</span>
            <span class="snap-badge ${g.enabled ? 'accent' : ''}">${node.enabledCount}/${node.totalCount}</span>
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!g.enabled}" data-prg-toggle="${gid}" ${foreign ? 'disabled' : ''}></button>
        </div>
        <div class="snap-group-items">
          ${node.items.map(item => renderPresetPromptRowHtml(state, item)).join('')}
        </div>
      </div>
    `;
  }).join('') + `</div>`;

  shell.elBody.innerHTML = html;
}

// =========================
// Tab 5: Regex
// =========================

export function renderRegexTab(shell, state) {
  const rgEnabled = isRegexModuleEnabled();
  const rgEngine = getRegexEngineState();
  const list = state.regexList || [];
  const onCount = list.filter(r => r.enabled).length;

  shell.elToolbar.innerHTML = `
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.regexScope === 'global' ? 'active' : ''}" data-rg-scope="global">全局</button>
      <button type="button" class="snap-chip ${state.regexScope === 'character' ? 'active' : ''}" data-rg-scope="character">当前角色</button>
      <button type="button" class="snap-chip ${state.regexScope === 'preset' ? 'active' : ''}" data-rg-scope="preset">当前预设</button>
      <button type="button" class="snap-chip ${state.regexOnlyOn ? 'active' : ''}" id="snap-rg-onlyon-btn">只看已开</button>
      <span class="snap-badge" style="margin-left:auto;">${rgEnabled && rgEngine !== false ? `${onCount}/${list.length}` : '不可用'}</span>
    </div>
    <div class="snap-tb-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-rg-search" spellcheck="false" placeholder="搜索正则名称或规则…" value="${escapeHtml(state.regexSearch)}" />
      </div>
    </div>
  `;

  if (!rgEnabled) {
    shell.elBody.innerHTML = '<div class="snap-empty">酒馆内置正则模块已禁用，其余功能不受影响。</div>';
    return;
  }
  if (rgEngine === false) {
    shell.elBody.innerHTML = '<div class="snap-empty">未检测到酒馆内置正则模块，当前不可用。</div>';
    return;
  }

  const q = normalizeText(state.regexSearch);
  const filtered = list.filter(r => {
    if (state.regexOnlyOn && !r.enabled) return false;
    if (q && !normalizeText(`${r.script_name} ${r.find_regex}`).includes(q)) return false;
    return true;
  });

  if (!filtered.length) {
    shell.elBody.innerHTML = `<div class="snap-empty">${list.length ? '没有匹配的正则' : '当前范围暂无正则脚本'}</div>`;
    return;
  }

  shell.elBody.innerHTML = `<div class="snap-entry-list">` + filtered.map(r => {
    const rid = escapeHtml(r.id);
    const dest = [r.destination?.display ? '显示' : '', r.destination?.prompt ? '提示词' : ''].filter(Boolean).join('/');
    const expanded = state.expandedRegexIds.has(r.id);
    const detailText = `【查找正则】\n${r.find_regex || '（空）'}\n\n【替换为】\n${r.replace_string || '（空）'}`;
    return `
      <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}">
        <div class="snap-entry-row ${r.enabled ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-rg-open="${rid}">
            <span class="snap-entry-chev">${ICONS.chevron}</span>
            <div class="snap-entry-text">
              <div class="snap-entry-name">${escapeHtml(r.script_name)}</div>
              <div class="snap-entry-preview">${escapeHtml(r.find_regex)}</div>
            </div>
            ${dest ? `<span class="snap-badge">${dest}</span>` : ''}
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!r.enabled}" data-rg-toggle="${rid}"></button>
        </div>
        ${expanded ? `
          <div class="snap-inline-panel">
            <pre class="snap-pre">${escapeHtml(detailText)}</pre>
            <div class="snap-inline-foot">
              <button type="button" class="snap-btn compact" data-rg-copy="${rid}">${ICONS.copy}<span>复制</span></button>
              <button type="button" class="snap-btn compact" data-rg-close="${rid}">收起</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('') + `</div>`;
}
