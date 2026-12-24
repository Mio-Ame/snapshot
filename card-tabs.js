// User and Char card renderers. Kept separate from the main tab file so their
// interaction-heavy markup stays reviewable.

import {
  buildPersonaMergePlan,
  detectProliferatedPersonas,
  escapeHtml,
  filterAndSortPersonas,
  formatTimeShort,
  groupCharactersForView,
  normalizeText,
} from './core.js';
import { ICONS } from './drawer.js';

function avatarInitial(name) {
  const s = String(name || '?').trim();
  return s ? s.slice(0, 1).toUpperCase() : '?';
}

function renderThumbHtml(src, name) {
  const letter = escapeHtml(avatarInitial(name));
  if (!src) return `<div class="snap-thumb-box" aria-hidden="true">${letter}</div>`;
  return `<div class="snap-thumb-box" aria-hidden="true">${letter}<img class="snap-thumb-img" src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" /></div>`;
}

function makeSnippet(text, rawQuery, maxLen = 78) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '暂无简介';
  const q = normalizeText(rawQuery);
  if (!q) return clean.slice(0, maxLen);
  const idx = normalizeText(clean).indexOf(q);
  if (idx < 0) return clean.slice(0, maxLen);
  const start = Math.max(0, idx - 16);
  return (start > 0 ? '…' : '') + clean.slice(start, start + maxLen) + (start + maxLen < clean.length ? '…' : '');
}

// Tab 2: Char (Lightweight Multi-Version Cards & Non-Invasive Selection)
// =========================

function renderCharCardHtml(shell, state, c) {
  const cid = escapeHtml(c.id);
  const selected = state.selectedCharId === c.id;
  const thumb = c.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}` : '';
  const defaultSnap = c.defaultSnapshotId
    ? state.store.snapshots.find(s => s.id === c.defaultSnapshotId)
    : null;
  const allTags = Array.isArray(state.store.charTags) ? state.store.charTags : [];

  return `
    <div class="snap-item-card ${c.isActive ? 'is-host-active' : ''} ${selected ? 'is-browsing' : ''}">
      <div class="snap-item-head">
        <button type="button" class="snap-item-trigger" data-char-select="${cid}" title="仅切换插件浏览目标，不会切换酒馆当前角色">
          ${renderThumbHtml(thumb, c.name)}
          <div class="snap-item-info">
            <div class="snap-item-title-row">
              <span class="snap-item-name">${escapeHtml(c.name)}</span>
              ${c.versionLabel ? `<span class="snap-badge accent">${escapeHtml(c.versionLabel)}</span>` : ''}
              ${c.isActive ? '<span class="snap-badge ok">当前对话</span>' : ''}
              ${selected ? '<span class="snap-badge">插件选中</span>' : ''}
            </div>
            ${c.note ? `<div class="snap-clamp-2">${escapeHtml(c.note)}</div>` : ''}
            <div class="snap-tag-row">
              <span class="snap-badge">快照 ${c.boundCount}</span>
              ${c.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}
            </div>
          </div>
        </button>
      </div>
      ${selected ? `
        <div class="snap-card-expand">
          ${!c.isActive ? `
            <div class="snap-note">点击卡片仅在插件内查看；下方按钮才会切换酒馆原生角色与聊天上下文。</div>
            ${defaultSnap ? `
              <label class="snap-check-item">
                <input type="checkbox" id="snap-char-apply-snap-chk" ${state.charSwitchApplySnap ? 'checked' : ''} />
                <span>同时应用默认快照「<strong>${escapeHtml(defaultSnap.name)}</strong>」</span>
              </label>
            ` : ''}
            <div class="snap-row">
              <button type="button" class="snap-btn compact primary" data-char-enter="${cid}">
                ${ICONS.enterChat}<span>进入聊天 / 切换原生角色</span>
              </button>
            </div>
          ` : '<div class="snap-note">这是酒馆当前正在使用的角色卡。</div>'}
          <label class="snap-field">
            <span>绑定默认快照</span>
            <select class="snap-select" data-char-bind-snap="${cid}">
              <option value="">未绑定默认快照</option>
              ${state.store.snapshots.map(s => `<option value="${escapeHtml(s.id)}" ${c.defaultSnapshotId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </label>
          <details class="snap-details">
            <summary>版本分组、备注与标签</summary>
            <div class="snap-field" style="gap:6px;">
              <div class="snap-row">
                <input type="text" class="snap-input" style="flex:1.2;" spellcheck="false" data-char-series="${cid}" value="${escapeHtml(c.series)}" placeholder="系列名（同系列归组）" />
                <input type="text" class="snap-input" style="flex:0.8;" spellcheck="false" data-char-ver="${cid}" value="${escapeHtml(c.versionLabel)}" placeholder="版本如 v2/AU" />
              </div>
              <input type="text" class="snap-input" spellcheck="false" data-char-note="${cid}" value="${escapeHtml(c.note)}" placeholder="简短备注（1~2 行展示）" />
              ${allTags.length ? `
                <div class="snap-tag-row">
                  ${allTags.map(tg => {
                    const has = c.tags.includes(tg);
                    return `<button type="button" class="snap-chip ${has ? 'active' : ''}" data-char-id="${cid}" data-char-toggle-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`;
                  }).join('')}
                </div>
              ` : '<div class="snap-note">可在顶部点「+ 标签」创建自定义角色标签</div>'}
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact soft" data-char-meta-save="${cid}">保存标注</button>
              </div>
            </div>
          </details>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderCharTab(shell, state) {
  const activeCharId = state.charInfo?.id || '';
  const view = groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    {
      activeCharId,
      filterTag: state.charTagFilter,
      search: state.charSearch,
      charTags: state.store.charTags,
    },
  );
  const activeView = activeCharId ? groupCharactersForView(
    state.characters,
    state.store.charMeta,
    state.store.bindings,
    state.store.snapshots,
    { activeCharId, charTags: state.store.charTags },
  ) : null;
  const activeCharacter = activeView?.items.find(character => character.isActive) || null;
  const listSections = view.sections.map(section => ({
    ...section,
    items: section.items.filter(character => !character.isActive),
  })).filter(section => section.items.length);
  if (activeCharacter) listSections.unshift({ type: 'current', series: '', items: [activeCharacter] });
  shell.elToolbar.innerHTML = `
    <div class="snap-tb-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-char-search" spellcheck="false" placeholder="搜索角色、系列、版本或备注…" value="${escapeHtml(state.charSearch)}" />
      </div>
      <div class="snap-tag-create-wrap">
        <button type="button" class="snap-chip ${state.charCreatingTag ? 'active' : ''}" id="snap-char-new-tag-btn">${ICONS.tag}<span>+ 标签</span></button>
        ${state.charCreatingTag ? `
          <div class="snap-tag-create-pop">
            <input type="text" class="snap-input" id="snap-char-new-tag-input" spellcheck="false" placeholder="新角色标签…" />
            <button type="button" class="snap-btn compact soft" id="snap-char-add-tag-confirm">添加</button>
            <button type="button" class="snap-btn compact" id="snap-char-add-tag-cancel">取消</button>
          </div>
        ` : ''}
      </div>
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.charTagFilter === '' ? 'active' : ''}" data-char-filter="">全部 ${view.totalCount}</button>
      <button type="button" class="snap-chip ${state.charTagFilter === '__ungrouped__' ? 'active' : ''}" data-char-filter="__ungrouped__">未分组 ${view.ungroupedCount}</button>
      ${view.allFilterTags.map(tg => `<button type="button" class="snap-chip ${state.charTagFilter === tg ? 'active' : ''}" data-char-filter="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    </div>
  `;

  let html = '';
  if (!listSections.length) {
    html += `<div class="snap-empty">${state.characters.length ? '没有匹配的角色卡' : '未读取到酒馆角色卡'}</div>`;
    shell.elBody.innerHTML = html;
    return;
  }

  html += listSections.map(sec => {
    if (sec.type === 'current') {
      return `<div class="snap-current-char-heading"><span class="snap-current-char-dot"></span>当前对话</div>${sec.items.map(c => renderCharCardHtml(shell, state, c)).join('')}`;
    }
    if (sec.type === 'series') {
      return `
        <div class="snap-series-head">
          <span>${ICONS.layers} ${escapeHtml(sec.series)}</span>
          <span class="snap-badge">${sec.items.length}</span>
        </div>
        ${sec.items.map(c => renderCharCardHtml(shell, state, c)).join('')}
      `;
    }
    return sec.items.map(c => renderCharCardHtml(shell, state, c)).join('');
  }).join('');

  shell.elBody.innerHTML = html;
}

// =========================
// Tab 3: User Personas (Card List + Multi-Tags + Lock + Undo + Recycle Bin)
// =========================

function renderPersonaMergeCandidateList(shell, state) {
  const listEl = shell.shadow.getElementById('snap-merge-cand-list');
  if (!listEl) return;
  const m = state.userMerge;
  const q = normalizeText(m.query);
  const pMeta = state.store.personaMeta || {};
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
    const locked = !!pMeta[p.avatar_id]?.locked;
    const protectedCurrent = p.avatar_id === state.currentPersona?.avatar_id;
    const protectedItem = locked || protectedCurrent;
    const checked = !protectedItem && m.absorbIds.includes(p.avatar_id);
    return `
      <label class="snap-check-item snap-item-card" style="padding:6px 8px;${protectedItem ? 'opacity:0.65;' : ''}">
        <input type="checkbox" data-merge-cand="${aid}" ${checked ? 'checked' : ''} ${protectedItem ? 'disabled' : ''} />
        <div style="min-width:0;flex:1;">
          <div class="snap-item-name">${escapeHtml(p.name)} <span class="snap-badge">${String(p.description || '').length} 字</span> ${locked ? `<span class="snap-badge warn">${ICONS.lock} 已锁定</span>` : ''}${protectedCurrent ? '<span class="snap-badge warn">当前生效</span>' : ''}</div>
          <div class="snap-clamp-2">${escapeHtml(makeSnippet(p.description, m.query, 68))}</div>
        </div>
      </label>
    `;
  }).join('');
}

function renderPersonaCardHtml(shell, state, p) {
  const aid = escapeHtml(p.avatar_id);
  const selected = state.selectedPersonaId === p.avatar_id;
  const thumb = `/User Avatars/${encodeURIComponent(p.avatar_id)}`;
  const allTags = Array.isArray(state.store.personaTags) ? state.store.personaTags : [];
  const pVersions = state.store.personaVersions[p.avatar_id] || [];
  const trashArmed = shell.isConfirmArmed(`p-trash:${p.avatar_id}`);

  return `
    <div class="snap-item-card ${p.isActive ? 'is-host-active' : ''} ${p.locked ? 'is-locked' : ''} ${selected ? 'is-browsing' : ''}">
      <div class="snap-item-head">
        <button type="button" class="snap-item-trigger" data-p-select="${aid}" title="点击仅预览，不会直接切换酒馆当前 User">
          ${renderThumbHtml(thumb, p.name)}
          <div class="snap-item-info">
            <div class="snap-item-title-row">
              <span class="snap-item-name">${escapeHtml(p.name)}</span>
              ${p.isActive ? '<span class="snap-badge ok">酒馆当前</span>' : ''}
              ${selected && !p.isActive ? '<span class="snap-badge">预览中</span>' : ''}
              ${p.versionCount ? `<span class="snap-badge accent">${p.versionCount} 版</span>` : ''}
            </div>
            <div class="snap-clamp-2">${escapeHtml(makeSnippet(p.description, state.userSearch, 88))}</div>
            ${p.tags.length ? `
              <div class="snap-tag-row">
                ${p.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}
              </div>
            ` : ''}
          </div>
        </button>
        <div class="snap-item-tools">
          ${selected && !p.isActive ? `<button type="button" class="snap-btn compact primary" data-p-activate="${aid}">${ICONS.check}<span>设为当前</span></button>` : ''}
          ${p.isActive && state.lastPersonaSwitchUndo ? `<button type="button" class="snap-btn compact soft" id="snap-p-undo-switch-btn" title="切回上一个 User 并保留切换前备份">${ICONS.undo}<span>还原上一步</span></button>` : ''}
          <button type="button" class="snap-lock-button ${p.locked ? 'is-locked' : ''}" data-p-lock="${aid}" title="${p.locked ? '已锁定：防误删与防覆盖保护（仍可正常切换使用）' : '未锁定：点击加锁保护'}" aria-label="${p.locked ? '已锁定：防误删与防覆盖保护（仍可正常切换使用）' : '未锁定：点击加锁保护'}">
            ${p.locked ? ICONS.lock : ICONS.unlock}
          </button>
          ${selected ? `<details class="snap-more">
            <summary aria-label="${escapeHtml(p.name)} 更多操作">${ICONS.more}</summary>
            <div class="snap-more-menu">
              ${p.isActive ? `
                <button type="button" id="snap-p-rename-btn">改名</button>
                <button type="button" id="snap-p-edit-btn">编辑正文</button>
                <button type="button" id="snap-p-savever-btn">存为版本</button>
                <button type="button" id="snap-p-diff-btn" ${pVersions.length ? '' : 'disabled'}>对比</button>
              ` : `
                <button type="button" class="danger ${trashArmed ? 'armed' : ''}" data-p-trash="${aid}" ${p.locked ? 'disabled title="已锁定，请先解锁后再清理"' : ''}>
                  ${trashArmed ? '确认移入回收站' : '移入回收站'}
                </button>
              `}
              <button type="button" data-user-view="merge">整理分身</button>
              <button type="button" data-user-view="trash">回收站</button>
            </div>
          </details>` : ''}
        </div>
      </div>
      ${selected ? `
        <div class="snap-card-expand">
          <div class="snap-row">
            ${p.lorebook ? `<span class="snap-badge">世界书: ${escapeHtml(p.lorebook)}</span>` : ''}
            <span class="snap-badge">${String(p.description || '').length} 字</span>
          </div>
          ${!(p.isActive && state.userInlineEditor === 'body') ? `<pre class="snap-pre" style="max-height:190px;">${escapeHtml(p.description || '这个 User 还没有正文')}</pre>` : ''}

          ${p.isActive && state.lastPersonaSwitchUndo ? `<div class="snap-note">切换前已备份「${escapeHtml(state.lastPersonaSwitchUndo.name)}」，可在卡片操作区还原上一步。</div>` : ''}

          ${p.isActive && state.userInlineEditor === 'rename' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <input type="text" class="snap-input" id="snap-p-rename-input" spellcheck="false" value="${escapeHtml(p.name)}" placeholder="输入新名字…" />
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-p-rename-save">保存名字</button>
              </div>
            </div>
          ` : p.isActive && state.userInlineEditor === 'body' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <textarea class="snap-textarea" id="snap-p-body-input" spellcheck="false">${escapeHtml(p.description || '')}</textarea>
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-p-body-save">保存正文</button>
              </div>
            </div>
          ` : p.isActive && state.userInlineEditor === 'savever' ? `
            <div class="snap-inline-panel" style="border-radius:9px;border:1px solid var(--snap-line);">
              <input type="text" class="snap-input" id="snap-pv-new-name" spellcheck="false" placeholder="版本名称（如：古风版）" />
              <input type="text" class="snap-input" id="snap-pv-new-dn" spellcheck="false" value="${escapeHtml(p.name)}" placeholder="切换时 User 名字（留空沿用当前）" />
              <div class="snap-inline-foot">
                <button type="button" class="snap-btn compact" id="snap-p-inline-cancel">取消</button>
                <button type="button" class="snap-btn compact primary" id="snap-pv-create-save">存为版本</button>
              </div>
            </div>
          ` : ''}

          ${allTags.length ? `
            <div class="snap-tag-row">
              <span class="snap-note">标签：</span>
              ${allTags.map(tg => {
                const has = p.tags.includes(tg);
                return `<button type="button" class="snap-chip ${has ? 'active' : ''}" data-p-id="${aid}" data-p-toggle-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`;
              }).join('')}
            </div>
          ` : '<div class="snap-note">点顶部「+ 标签」可新建标签并给 User 打多个标签。</div>'}

          ${p.isActive && pVersions.length ? `
            <details class="snap-details" ${state.expandedPvIds.size ? 'open' : ''}>
              <summary>内部版本 (${pVersions.length})</summary>
              <div class="snap-entry-list">
                ${pVersions.map(v => {
                  const vid = escapeHtml(v.id);
                  const isCurVer = String(v.description || '') === String(p.description || '') && (!v.displayName || v.displayName === p.name);
                  const expanded = state.expandedPvIds.has(v.id);
                  const delArmed = shell.isConfirmArmed(`pv-del:${v.id}`);
                  return `
                    <div class="snap-entry-wrap ${expanded ? 'is-expanded' : ''}">
                      <div class="snap-entry-row ${isCurVer ? 'is-on' : ''}">
                        <button type="button" class="snap-entry-main" data-pv-toggle-open="${vid}">
                          <span class="snap-entry-chev">${ICONS.chevron}</span>
                          <div class="snap-entry-text">
                            <div class="snap-entry-name">${escapeHtml(v.name)} ${isCurVer ? '<span class="snap-badge accent">使用中</span>' : ''}</div>
                            <div class="snap-entry-preview">${escapeHtml(makeSnippet(v.description, '', 52))}</div>
                          </div>
                        </button>
                        <button type="button" class="snap-btn compact ${isCurVer ? '' : 'soft'}" data-pv-apply="${vid}" ${isCurVer ? 'disabled' : ''}>${isCurVer ? '当前' : '切换'}</button>
                        <button type="button" class="snap-btn compact danger ${delArmed ? 'armed' : ''}" data-pv-del="${vid}">${delArmed ? '确认' : ICONS.trash}</button>
                      </div>
                      ${expanded ? `
                        <div class="snap-inline-panel">
                          <input type="text" class="snap-input" spellcheck="false" data-pv-name="${vid}" value="${escapeHtml(v.name)}" placeholder="版本名" />
                          <input type="text" class="snap-input" spellcheck="false" data-pv-dn="${vid}" value="${escapeHtml(v.displayName || '')}" placeholder="切换时 User 名字" />
                          <textarea class="snap-textarea" spellcheck="false" data-pv-desc="${vid}">${escapeHtml(v.description || '')}</textarea>
                          <div class="snap-inline-foot">
                            <button type="button" class="snap-btn compact" data-pv-release="${vid}">放回原生</button>
                            <button type="button" class="snap-btn compact" data-pv-close="${vid}">收起</button>
                            <button type="button" class="snap-btn compact soft" data-pv-save="${vid}">保存</button>
                          </div>
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </details>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderUserTab(shell, state) {
  const curP = state.currentPersona;
  const activeId = curP?.avatar_id || '';
  const allTags = Array.isArray(state.store.personaTags) ? state.store.personaTags : [];
  const pMeta = state.store.personaMeta || {};
  const trash = Array.isArray(state.store.personaTrash) ? state.store.personaTrash : [];
  const trashEmptyArmed = shell.isConfirmArmed('trash-empty-all');
  const dupGroups = detectProliferatedPersonas(state.personas);
  const uncatCount = state.personas.filter(p => !(pMeta[p.avatar_id]?.tags?.length)).length;
  const items = filterAndSortPersonas(state.personas, pMeta, {
    activeAvatarId: activeId,
    tag: state.userTagFilter,
    search: state.userSearch,
    personaVersions: state.store.personaVersions,
  });
  const selectedCardVisible = state.userView === 'main' && items.some(p => p.avatar_id === state.selectedPersonaId);

  shell.elFooter.hidden = state.userView !== 'main';
  if (state.userView === 'main') {
    shell.elFooter.innerHTML = `<span class="snap-foot-meta" title="共 ${state.personas.length} 个 User">共 ${state.personas.length} 个 User</span>`;
  }
  shell.elToolbar.innerHTML = state.userView === 'main' ? `
    <div class="snap-tb-row">
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-user-search" spellcheck="false" placeholder="搜索 User 名称、标签或简介正文…" value="${escapeHtml(state.userSearch)}" />
      </div>
      <div class="snap-tag-create-wrap">
        <button type="button" class="snap-chip ${state.userCreatingTag ? 'active' : ''}" id="snap-user-new-tag-btn" ${state.userView === 'main' ? '' : 'disabled'}>${ICONS.tag}<span>+ 标签</span></button>
        ${state.userCreatingTag ? `
          <div class="snap-tag-create-pop">
            <input type="text" class="snap-input" id="snap-user-new-tag-input" spellcheck="false" placeholder="新 User 标签…" />
            <button type="button" class="snap-btn compact soft" id="snap-user-add-tag-confirm">添加</button>
            <button type="button" class="snap-btn compact" id="snap-user-add-tag-cancel">取消</button>
          </div>
        ` : ''}
      </div>
      ${selectedCardVisible ? '' : `<details class="snap-more">
        <summary aria-label="User 更多操作">${ICONS.more}</summary>
        <div class="snap-more-menu">
          <button type="button" data-user-view="merge">整理分身${dupGroups.length ? ` · ${dupGroups.length}` : ''}</button>
          <button type="button" data-user-view="trash">回收站 · ${trash.length}</button>
        </div>
      </details>`}
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === '' ? 'active' : ''}" data-user-tag="">全部 ${state.personas.length}</button>
      <button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === '__uncategorized__' ? 'active' : ''}" data-user-tag="__uncategorized__">未分类 ${uncatCount}</button>
      ${allTags.map(tg => `<button type="button" class="snap-chip ${state.userView === 'main' && state.userTagFilter === tg ? 'active' : ''}" data-user-tag="${escapeHtml(tg)}">${escapeHtml(tg)}</button>`).join('')}
    </div>
  ` : `
    <div class="snap-tb-row">
      <button type="button" class="snap-btn soft" data-user-view="main">${ICONS.back}<span>返回 User 列表</span></button>
      <strong>${state.userView === 'merge' ? '整理分身' : '回收站'}</strong>
      ${state.userView === 'trash' && trash.length ? `<button type="button" class="snap-btn compact danger ${trashEmptyArmed ? 'armed' : ''}" id="snap-trash-empty-btn">${trashEmptyArmed ? '确认清空回收站' : '清空回收站'}</button>` : ''}
    </div>
  `;

  let html = '';

  // Recycle Bin view
  if (state.userView === 'trash') {
    if (!trash.length) {
      html += '<div class="snap-empty">回收站为空。移出或清理未锁定的 User 会先存放在这里，随时可恢复。</div>';
    } else {
      html += trash.map(it => {
        const tid = escapeHtml(it.id);
        const purgeArmed = shell.isConfirmArmed(`trash-purge:${it.id}`);
        return `
          <div class="snap-item-card">
            <div class="snap-item-head">
              ${renderThumbHtml('', it.name)}
              <div class="snap-item-info">
                <div class="snap-item-title-row">
                  <span class="snap-item-name">${escapeHtml(it.name)}</span>
                  <span class="snap-badge">${formatTimeShort(it.deletedAt)}</span>
                </div>
                <div class="snap-clamp-2">${escapeHtml(makeSnippet(it.description, '', 76))}</div>
                ${it.tags?.length ? `<div class="snap-tag-row">${it.tags.map(tg => `<span class="snap-badge">${escapeHtml(tg)}</span>`).join('')}</div>` : ''}
              </div>
            </div>
            <div class="snap-row">
              <button type="button" class="snap-btn compact soft" data-trash-restore="${tid}">${ICONS.undo}<span>还原到酒馆</span></button>
              <button type="button" class="snap-btn compact danger ${purgeArmed ? 'armed' : ''}" data-trash-purge="${tid}">${purgeArmed ? '确认永久删除' : '永久删除'}</button>
            </div>
          </div>
        `;
      }).join('');
    }
    shell.elBody.innerHTML = html;
    return;
  }

  // Merge proliferated personas view (respects locked personas & deletes to Recycle Bin)
  if (state.userView === 'merge' && curP) {
    const m = state.userMerge;
    const keepId = m.keepId || curP.avatar_id;
    m.keepId = keepId;
    const keepObj = state.personas.find(p => p.avatar_id === keepId);
    const existing = keepObj ? (state.store.personaVersions[keepObj.avatar_id] || []) : [];
    const safeAbsorbIds = m.absorbIds.filter(id => !pMeta[id]?.locked && id !== curP.avatar_id);
    m.absorbIds = safeAbsorbIds;
    const plan = buildPersonaMergePlan(state.personas, keepId, safeAbsorbIds, existing);
    const orphans = Array.isArray(m.orphanAvatars) ? m.orphanAvatars : [];
    const cleanArmed = shell.isConfirmArmed('clean-orphans');
    const mergeArmed = shell.isConfirmArmed('persona-merge-run');

    html += `
      ${state.lastPersonaMergeUndo ? '<div class="snap-strip"><button type="button" class="snap-btn compact soft" id="snap-merge-undo-btn">撤销上次整理</button></div>' : ''}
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
        ${plan.candidates.length ? plan.candidates.map(c => `<div class="snap-note">• 「${escapeHtml(c.name)}」→ 内部版本「${escapeHtml(c.versionName)}」</div>`).join('') : '<div class="snap-note">请先勾选至少一个未锁定分身</div>'}
        <label class="snap-check-item">
          <input type="checkbox" id="snap-merge-del-old" ${m.deleteOld ? 'checked' : ''} />
          <span>收纳后移入回收站（默认不直接硬删，可随时还原）</span>
        </label>
        <button type="button" class="snap-btn ${mergeArmed ? 'danger armed' : 'primary'}" id="snap-merge-run-btn" ${plan.candidates.length ? '' : 'disabled'}>
          ${mergeArmed ? `再点确认收纳 ${plan.candidates.length} 个分身` : `收纳 ${plan.candidates.length} 个分身`}
        </button>
      </div>
    `;
    shell.elBody.innerHTML = html;
    renderPersonaMergeCandidateList(shell, state);
    return;
  }

  // Main Card List View
  if (!items.length) {
    html += `<div class="snap-empty">${state.personas.length ? '没有匹配的 User 人设' : '未读取到酒馆 User 人设'}</div>`;
    shell.elBody.innerHTML = html;
    return;
  }

  html += items.map(p => renderPersonaCardHtml(shell, state, p)).join('');
  shell.elBody.innerHTML = html;
}

// =========================
